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
    return json({ ok: true, service: "kaigishitsu" });
  },
};
