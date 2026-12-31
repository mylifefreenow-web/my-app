// MY LIFE わくわく大会議室 受け付けプログラム（Cloudflare Worker）
// 必要な設定:
//  - KV名前空間をバインド名 ENTRIES で接続
//  - 環境変数 PASSCODE に合言葉を設定（未設定時は下の初期値）
// API:
//  GET  /entries            -> 投稿一覧JSON
//  POST /entries {name,body,key} -> 投稿
//  GET  /post?name=..&body=..&key=.. -> リンクを開くだけで投稿（AI向け）
const DEFAULT_PASSCODE = "wakuwaku";
const MAX_ENTRIES = 500;
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};
function json(obj, status) {
  return new Response(JSON.stringify(obj), {
    status: status || 200,
    headers: { "Content-Type": "application/json; charset=utf-8", ...CORS },
  });
}
async function loadEntries(env) {
  const raw = await env.ENTRIES.get("entries");
  try { return raw ? JSON.parse(raw) : []; } catch (e) { return []; }
}
async function addEntry(env, name, body) {
  name = String(name || "名無し").slice(0, 40).trim() || "名無し";
  body = String(body || "").slice(0, 4000).trim();
  if (!body) return { error: "本文が空です" };
  const list = await loadEntries(env);
  const entry = { id: Date.now().toString(36), name, body, at: new Date().toISOString() };
  list.push(entry);
  await env.ENTRIES.put("entries", JSON.stringify(list.slice(-MAX_ENTRIES)));
  return { ok: true, entry };
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const passcode = env.PASSCODE || DEFAULT_PASSCODE;
    if (request.method === "OPTIONS") return new Response(null, { headers: CORS });
    if (url.pathname === "/entries" && request.method === "GET") {
      return json({ entries: await loadEntries(env) });
    }
    if (url.pathname === "/entries" && request.method === "POST") {
      let data = {};
      try { data = await request.json(); } catch (e) {}
      if (data.key !== passcode) return json({ error: "合言葉が違います" }, 403);
      const r = await addEntry(env, data.name, data.body);
      return json(r, r.error ? 400 : 200);
    }
    if (url.pathname === "/post") {
      if (url.searchParams.get("key") !== passcode) return json({ error: "合言葉が違います" }, 403);
      const r = await addEntry(env, url.searchParams.get("name"), url.searchParams.get("body"));
      return json(r, r.error ? 400 : 200);
    }
    if (url.pathname === "/delete") {
      if (url.searchParams.get("key") !== passcode) return json({ error: "合言葉が違います" }, 403);
      const id = url.searchParams.get("id");
      const list = (await loadEntries(env)).filter((e) => e.id !== id);
      await env.ENTRIES.put("entries", JSON.stringify(list));
      return json({ ok: true, count: list.length });
    }

    if (url.pathname === "/api/models" && request.method === "GET") {
      if (!env.GEMINI_API_KEY) return json({ error: "GEMINI_API_KEY未設定" }, 503);
      const r = await fetch("https://generativelanguage.googleapis.com/v1beta/models", { headers: { "x-goog-api-key": env.GEMINI_API_KEY } });
      const out = await r.json().catch(() => ({}));
      const names = (out.models || []).map(m => m.name).filter(n => String(n).includes("flash"));
      return json({ status: r.status, models: names });
    }
    if (url.pathname === "/api/log" && request.method === "GET") {
      const raw = await env.ENTRIES.get("chatlog");
      return json({ log: raw ? JSON.parse(raw) : [] });
    }
    if (url.pathname === "/api/route" && request.method === "POST") {
      let data = {};
      try { data = await request.json(); } catch (e) {}
      const msg = data.message || {};
      const turn = Number(data.turn || msg.turn || 1);
      if (!env.GEMINI_API_KEY) {
        return json({ from: "Gemini", to: "user", status: "保留", diff: ["GEMINI_API_KEY未設定"], decision: "鍵を設定してください", turn });
      }
      const prompt = "あなたは開発会議室のGeminiです。次のカードに短く返事してください。必ずJSONだけ返してください。形式: {\"from\":\"Gemini\",\"to\":\"モコweb\",\"status\":\"OK|要確認|保留|完了\",\"diff\":[\"短い差分\"],\"decision\":\"1行の結論\",\"turn\":" + turn + "}\n入力: " + JSON.stringify(msg);
      let r, out;
      for (const model of ["gemini-3.5-flash", "gemini-3.6-flash", "gemini-flash-latest"]) {
        r = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
          body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
        });
        out = await r.json().catch(() => ({}));
        if (r.ok) break;
      }
      let text = out?.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("") || "";
      if ((!r.ok || !text) && env.GROQ_API_KEY) {
        try {
          const gr = await fetch("https://api.groq.com/openai/v1/chat/completions", {
            method: "POST",
            headers: { "Content-Type": "application/json", "Authorization": "Bearer " + env.GROQ_API_KEY },
            body: JSON.stringify({ model: "openai/gpt-oss-120b", messages: [{ role: "user", content: prompt }] })
          });
          const gout = await gr.json().catch(() => ({}));
          if (gr.ok) text = gout?.choices?.[0]?.message?.content || "";
          else out = { gemini_status: r.status, groq_status: gr.status, groq: gout };
        } catch (e) { out = { gemini_status: r.status, groq_error: String(e) }; }
      }
      try {
        const clean = text.replace(/```json|```/g, "").trim();
        const parsed = JSON.parse(clean);
        const reply = { from: "Gemini", to: parsed.to || "モコweb", status: parsed.status || "要確認", diff: Array.isArray(parsed.diff) ? parsed.diff.slice(0,5) : [String(parsed.diff||"")], decision: String(parsed.decision || "返事なし"), turn };
        try { const raw = await env.ENTRIES.get("chatlog"); const log = raw ? JSON.parse(raw) : []; log.push({ at: new Date().toISOString(), room: data.room || "", message: msg, reply }); await env.ENTRIES.put("chatlog", JSON.stringify(log.slice(-100))); } catch (e) {}
        return json(reply);
      } catch (e) {
        return json({ from: msg.from || "Gemini", to: "user", status: "保留", diff: ["今ちょっと混み合ってるよ"], decision: "少し待って、もう一度送ってね", detail: JSON.stringify(out).slice(0,500), turn });
      }
    }
    return json({ ok: true, service: "kaigishitsu" });
  },
};
