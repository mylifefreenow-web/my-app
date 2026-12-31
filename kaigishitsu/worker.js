var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// kaigishitsu/worker.js
var DEFAULT_PASSCODE = "wakuwaku";
var MAX_ENTRIES = 500;
var CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type"
};
function json(obj, status) {
  return new Response(JSON.stringify(obj), {
    status: status || 200,
    headers: { "Content-Type": "application/json; charset=utf-8", ...CORS }
  });
}
__name(json, "json");
async function loadEntries(env) {
  const raw = await env.ENTRIES.get("entries");
  try {
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
}
__name(loadEntries, "loadEntries");
async function addEntry(env, name, body) {
  name = String(name || "名無し").slice(0, 40).trim() || "名無し";
  body = String(body || "").slice(0, 4e3).trim();
  if (!body) return { error: "本文が空です" };
  const list = await loadEntries(env);
  const entry = { id: Date.now().toString(36), name, body, at: (/* @__PURE__ */ new Date()).toISOString() };
  list.push(entry);
  await env.ENTRIES.put("entries", JSON.stringify(list.slice(-MAX_ENTRIES)));
  return { ok: true, entry };
}
__name(addEntry, "addEntry");
var worker_default = {
  async fetch(request, env) {
    const url = new URL(request.url);
    const passcode = env.PASSCODE || DEFAULT_PASSCODE;
    if (request.method === "OPTIONS") return new Response(null, { headers: CORS });
    if (url.pathname === "/entries" && request.method === "GET") {
      return json({ entries: await loadEntries(env) });
    }
    if (url.pathname === "/entries" && request.method === "POST") {
      let data = {};
      try {
        data = await request.json();
      } catch (e) {
      }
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
      const names = (out.models || []).map((m) => m.name).filter((n) => String(n).includes("flash"));
      return json({ status: r.status, models: names });
    }
    if (url.pathname === "/api/log" && request.method === "GET") {
      const raw = await env.ENTRIES.get("chatlog");
      return json({ log: raw ? JSON.parse(raw) : [] });
    }
    if (url.pathname === "/api/route" && request.method === "POST") {
      let data = {};
      try {
        data = await request.json();
      } catch (e) {
      }
      const msg = data.message || {};
      const turn = Number(data.turn || msg.turn || 1);
      if (!env.GEMINI_API_KEY) {
        return json({ from: "Gemini", to: "user", status: "保留", diff: ["GEMINI_API_KEY未設定"], decision: "鍵を設定してください", turn });
      }
      const prompt = data.batch === 6 ? '6人監査チーム（こころ・あかり・結衣・なな・さくら・りん）が順に1言ずつ話す。必ずJSON配列だけ返す。各要素形式:{"from":"名前","to":"user","status":"OK","diff":["短い差分"],"decision":"1行","turn":1} 入力:' + JSON.stringify(msg) : 'あなたは開発会議室のGeminiです。次のカードに短く返事してください。必ずJSONだけ返してください。形式: {"from":"Gemini","to":"モコweb","status":"OK|要確認|保留|完了","diff":["短い差分"],"decision":"1行の結論","turn":' + turn + "}\n入力: " + JSON.stringify(msg);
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
      let text = out?.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || ""; let groqUsed = false; let groqStatus = null; let groqError = ""; console.log("[kaigishitsu] gemini done", JSON.stringify({ gemini_status: r.status, text_len: text.length, has_groq_key: !!env.GROQ_API_KEY })); if (!text && env.GROQ_API_KEY) { console.log("[kaigishitsu] groq fallback start"); try { const gr = await fetch("https://api.groq.com/openai/v1/chat/completions", { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + env.GROQ_API_KEY }, body: JSON.stringify({ model: "openai/gpt-oss-120b", messages: [{ role: "system", content: "Return only valid JSON in exactly the shape requested. If a JSON array is requested, the top level must be a JSON array of objects, not a single object and not an object wrapping the array. No markdown fences, no explanation, no reasoning text." }, { role: "user", content: data.batch === 6 ? "あなたは監督のりんです。入力に対して1〜2文で短く返してください。JSONオブジェクト1つだけを返してください。形は {\"from\":\"りん\",\"decision\":\"返事\"} です。入力: " + JSON.stringify(msg) : prompt }], temperature: 0.7 }) }); const gout = await gr.json().catch(() => ({})); groqStatus = gr.status; if (!gr.ok) groqError = String(gout?.error?.message || gout?.error || ("http_" + gr.status)).slice(0, 300); console.log("[kaigishitsu] groq response", JSON.stringify({ groq_status: groqStatus, groq_error: groqError })); const _gc = gout?.choices?.[0]?.message?.content; const gtext = Array.isArray(_gc) ? _gc.map((p) => p.text || p.content || "").join("") : (_gc || ""); if (gtext) { text = gtext; groqUsed = true; } console.log("[kaigishitsu] groq done", JSON.stringify({ groq_used: groqUsed, text_len: text.length })); } catch (e) { groqError = String(e && e.message || e).slice(0, 300); console.log("[kaigishitsu] groq error", groqError); } if (!text) { text = JSON.stringify({ from: "りん", decision: "今は返事ができないよ。少し待ってね" }); groqUsed = true; } }
      try {
        let clean = text.replace(/```json|```/g, "").trim(); const _s = Math.min(...[clean.indexOf("{"), clean.indexOf("[")].filter((i) => i >= 0)); const _e = Math.max(clean.lastIndexOf("}"), clean.lastIndexOf("]")); if (isFinite(_s) && _e > _s) clean = clean.slice(_s, _e + 1);
        let parsed0 = JSON.parse(clean); console.log("[kaigishitsu] parse ok", JSON.stringify({ top_type: Array.isArray(parsed0) ? "array" : typeof parsed0, top_len: Array.isArray(parsed0) ? parsed0.length : null, top_keys: parsed0 && typeof parsed0 === "object" && !Array.isArray(parsed0) ? Object.keys(parsed0).slice(0, 20) : [], cards_type: Array.isArray(parsed0?.cards) ? "array:" + parsed0.cards.length : typeof parsed0?.cards, reply_type: typeof parsed0?.reply })); if (parsed0 && !Array.isArray(parsed0)) { const _arr = parsed0.cards || parsed0.items || parsed0.data || parsed0.messages || Object.values(parsed0).find((v) => Array.isArray(v) && v.length && typeof v[0] === "object"); if (Array.isArray(_arr)) parsed0 = _arr; else if (parsed0.reply && typeof parsed0.reply === "object") parsed0 = { ...parsed0, reply: String(parsed0.reply.text || parsed0.reply.content || "") }; } if (data.batch === 6 && groqUsed) { const src = Array.isArray(parsed0) ? parsed0 : [parsed0]; const c = src.find((x) => x && (x.from === "りん" || x.name === "りん")) || src[0] || {}; parsed0 = [{ ...c, from: "りん", to: "user", decision: String(c.decision || c.reply || c.text || c.message || c.content || "確認したよ") }]; console.log("[kaigishitsu] cards diag", JSON.stringify({ count: 1, names: ["りん"], decision_nonempty: 1 })); } else if (data.batch === 6) { const NAMES = ["あかり", "結衣", "なな", "さくら", "こころ", "りん"]; const src = Array.isArray(parsed0) ? parsed0 : [parsed0]; parsed0 = NAMES.map((name, i) => { const c = src.find((x) => x && (x.from === name || x.name === name)) || src[i] || {}; return { ...c, from: name, decision: String(c.decision || c.reply || c.text || c.message || c.content || "") }; }); console.log("[kaigishitsu] cards diag", JSON.stringify({ count: parsed0.length, names: parsed0.map((c) => c.from), decision_nonempty: parsed0.filter((c) => c.decision).length })); }
        if (Array.isArray(parsed0)) {
          const cards = parsed0.slice(0, 6).map((c) => ({ from: String(c.from || "Gemini"), to: "user", status: c.status || "OK", diff: Array.isArray(c.diff) ? c.diff.slice(0, 3) : ["確認したよ"], decision: String(c.decision || "確認したよ").slice(0, 120), turn }));
          if (cards.length) cards[cards.length - 1].to = "user"; return json({ cards,detail: { provider: groqUsed ? "groq" : text ? "gemini" : "none", gemini_status: r.status, groq_status: groqStatus, groq_error: groqError, groq_used: groqUsed, has_groq_key: !!env.GROQ_API_KEY, raw: String(text).slice(0, 300) } });
        }
        const parsed = parsed0;
        const reply = { from: "Gemini", to: parsed.to || "モコweb", status: parsed.status || "要確認", diff: Array.isArray(parsed.diff) ? parsed.diff.slice(0, 5) : [String(parsed.diff || "")], decision: String(parsed.decision || "返事なし"), turn };
        try {
          const raw = await env.ENTRIES.get("chatlog");
          const log = raw ? JSON.parse(raw) : [];
          log.push({ at: (/* @__PURE__ */ new Date()).toISOString(), room: data.room || "", message: msg, reply });
          await env.ENTRIES.put("chatlog", JSON.stringify(log.slice(-100)));
        } catch (e) {
        }
        return json(reply);
      } catch (e) {
        return json({ from: "Gemini", to: "user", status: "保留", diff: ["Gemini返事をJSONとして読めませんでした", "HTTP " + r.status, JSON.stringify(out).slice(0, 200)], decision: text.slice(0, 120) || "返事なし", turn });
      }
    }
    return json({ ok: true, service: "kaigishitsu" });
  }
};
export {
  worker_default as default
};
//# sourceMappingURL=worker.js.map

