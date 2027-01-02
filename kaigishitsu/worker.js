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
      try { data = await request.json(); } catch (e) {}
      const msg = data.message || {};
      const turn = Number(data.turn || msg.turn || 1);
      const mode = ["gemini","groq","both"].includes(data.mode || data.provider) ? (data.mode || data.provider) : "legacy";
      const phase = data.phase === "interjection" ? "interjection" : "";
      const GEMINI_STAFF = [["あかり","UI/UX"],["結衣","開発"],["なな","QA"],["さくら","法務セキュリティ"],["こころ","ユーザー視点"],["りん","監督"]];
      const GROQ_STAFF = [["ひかり","UI/UX"],["あおい","開発"],["りこ","QA"],["れい","法務セキュリティ"],["ゆい","ユーザー視点"],["そら","監督"]];
      const promptFor = (staff) => (phase === "interjection" ? "【割り込みフェーズ】監督が結論を出した直後。監督以外のうち内容に一番関係する1人だけが割り込む（誰かは内容によって変える）。その人のdecisionは必ず「割り込み→監督名：ちょっとまったー！」または「割り込み→監督名：これだけは言わせて！」で始め、見落とし・反対理由・新しい視点を2文以内で言い、toに監督名を入れる。他の監督以外はdecisionを「（黙る）」だけにする。監督は割り込みを受けて、さっきの結論がそのままか、なかったことになって覆るかを判断し、新しい結論カードで報告する。覆る場合は決まったことに「さっきの結論はなかったことにして」を必ず含める。覆らない場合も理由を決まったことに含める。" : "") + staff.length + "人会議チーム（" + staff.map(x=>x[1]+"・"+x[0]).join("、") + "）が順に話す。最後の監督は全員の意見をまとめた結論カードにする。監督のdecisionは必ず『監督判断：結論』『監督判断：保留』『監督判断：却下』のどれか1つで始め、続けて『決まったこと：…／決まってないこと：…／次に聞きたいこと：…』の形にする。決め切れたら結論、まだ決められない・聞きたいことが残るなら保留、進めない方がいいなら却下。まとめきれない所は無理に決めず分けて書く。監督判断が結論の時は最後を『こういう結果になりました。まりおさん♡、続けたい時は続きで議論できます。』で区切り、どう思いますかとは聞かない。保留・却下の時は最後に『まりおさん♡、どう思いますか？』と聞く。他の担当は必ず2文以内（1〜2文、3文以上禁止）。監督以外のうち1〜2人だけ、他のメンバーの意見への返し（例：その意見はどうかと思うよ？）か根拠付き質問にする。その人のdecisionは必ず「返し→相手名：本文」または「質問→相手名：〇〇だから質問します。質問本文」の形で始め、toに相手名を入れる。質問には「〇〇だから」という根拠を必ず含める。返し・質問は合計2人まで。それ以外はtoをuserにする。必ずJSON配列だけ返す。各要素形式:{\"from\":\"名前\",\"to\":\"user\",\"status\":\"OK\",\"diff\":[\"短い差分\"],\"decision\":\"本文\",\"turn\":" + turn + "} 入力:" + JSON.stringify(msg);
      const parseCards = (text, staff) => {
        let clean = String(text||"").replace(/```json|```/g,"").trim();
        const a = Math.min(...[clean.indexOf("{"),clean.indexOf("[")].filter(i=>i>=0));
        const b = Math.max(clean.lastIndexOf("}"),clean.lastIndexOf("]"));
        if (isFinite(a) && b>a) clean = clean.slice(a,b+1);
        let parsed = JSON.parse(clean);
        if (parsed && !Array.isArray(parsed)) {
          const arr = parsed.cards || parsed.items || parsed.data || parsed.messages || Object.values(parsed).find(v=>Array.isArray(v)&&v.length&&typeof v[0]==="object");
          parsed = Array.isArray(arr) ? arr : [parsed];
        }
        let rqCount=0; return staff.map(([name,role],i)=>{
          const c = parsed.find(x=>x&&(x.from===name||x.name===name)) || parsed[i] || {};
          let decision = String(c.decision||c.reply||c.text||c.message||c.content||"").trim();
          if (!decision) throw new Error("empty decision");
          const conclusion = role === "監督";
          let supervisorJudgment = "";
          if (conclusion) {
            const jm = String(c.supervisorJudgment || c.verdict || "").match(/結論|保留|却下/) || decision.match(/監督判断\s*[：:]\s*(結論|保留|却下)/);
            supervisorJudgment = jm ? jm[1] || jm[0] : (/決まったこと\s*[：:]\s*(?!なし|未定|決まって)/.test(decision) ? "結論" : "保留");
            if (!/監督判断\s*[：:]/.test(decision)) decision = "監督判断：" + supervisorJudgment + "／" + decision;
          }
          if (conclusion && supervisorJudgment === "結論") { decision = decision.replace(/\s*まりおさん♡、どう思いますか？\s*$/, ""); if (!decision.includes("こういう結果になりました")) decision += " こういう結果になりました。"; if (!decision.includes("続きで議論できます")) decision += "まりおさん♡、続けたい時は続きで議論できます。"; } else if (conclusion && !decision.includes("どう思いますか")) decision += " まりおさん♡、どう思いますか？";
          const diff = Array.isArray(c.diff)?c.diff.slice(0,3).map(String):["確認したよ"];
          if (conclusion && !diff.includes("結論")) diff.unshift("結論");
          if(!conclusion){const parts=decision.split(/(?<=。)/).filter(Boolean);if(parts.length>2)decision=parts.slice(0,2).join("")} let to="user",kind=null; const rm=decision.match(/^(割り込み|返し|質問)→([^：:]{1,10})[：:]\s*([\s\S]*)$/); const staffNames=staff.map(x=>x[0]); if(!conclusion&&rm&&staffNames.includes(rm[2].trim())&&rm[2].trim()!==name){decision=rm[3].trim(); if(rm[1]==="割り込み"||rqCount<2){if(rm[1]!=="割り込み")rqCount++;kind=rm[1];to=rm[2].trim(); if(!diff.includes(kind+"→"+to))diff.unshift(kind+"→"+to);}} else if(!conclusion&&staffNames.includes(String(c.to||"").trim())&&String(c.to).trim()!==name&&rqCount<2){rqCount++;to=String(c.to).trim();kind=/だから質問|質問します|？|\?/.test(decision)?"質問":"返し"; if(!diff.includes(kind+"→"+to))diff.unshift(kind+"→"+to);} return {from:name,to,status:c.status||"OK",diff:diff.slice(0,3),decision:decision.slice(0,conclusion?520:240),turn,conclusion,...(kind?{kind}:{}),...(conclusion?{supervisorJudgment}:{})};
        });
      };
      const retryAfterSec = (r) => { try { const v = r && r.headers && r.headers.get ? r.headers.get("retry-after") : null; if (!v) return null; const n = Number(v); if (isFinite(n) && n > 0) return Math.ceil(n); const t = Date.parse(v); if (isFinite(t)) { const sec = Math.ceil((t - Date.now()) / 1000); return sec > 0 ? sec : null; } } catch(e) {} return null; };
      const retryDelayFromBody = (out) => { try { let best=null; let capped=false; const consider=(v)=>{ let n=null; if(typeof v==="number") n=v; else if(typeof v==="string"){ const m=v.trim().match(/^(\d+(?:\.\d+)?)s$/i); if(m) n=Number(m[1]); else { const m2=v.match(/(?:retry|try again)(?:\s+in)?\s*(\d+(?:\.\d+)?)\s*(?:s|sec|seconds?)/i); if(m2) n=Number(m2[1]); } } if(n!=null&&isFinite(n)&&n>0){ if(n>3600) capped=true; const sec=Math.min(3600,Math.ceil(n)); if(best==null||sec>best) best=sec; } }; const walk=(x,depth)=>{ if(x==null||depth>6) return; if(typeof x==="string"){ consider(x); return; } if(Array.isArray(x)){ x.forEach(v=>walk(v,depth+1)); return; } if(typeof x==="object"){ for(const [k,v] of Object.entries(x)){ if(/^(retryDelay|retry_delay|retryAfter|retry_after)$/i.test(k)) consider(v); else if(/^(message|error|details)$/i.test(k)) walk(v,depth+1); } } }; walk(out,0); return best==null?null:{sec:best,capped}; } catch(e) { return null; } };
      const quotaIdsFromBody = (out) => { try { const ids=[]; const walk=(x,depth)=>{ if(x==null||depth>7||ids.length>=5) return; if(Array.isArray(x)){ x.forEach(v=>walk(v,depth+1)); return; } if(typeof x==="object"){ for(const [k,v] of Object.entries(x)){ if(/^(quotaId|quotaMetric)$/.test(k)&&typeof v==="string"&&v){ const id=v.slice(0,160); if(!ids.includes(id)) ids.push(id); } else walk(v,depth+1); } } }; walk(out,0); return ids.length?ids:null; } catch(e) { return null; } };
      const groqErrorMeta = (r,out) => { try { const e=(out&&out.error&&typeof out.error==="object")?out.error:{}; const meta={}; if(e.code!=null&&String(e.code)) meta.groq_error_code=String(e.code).slice(0,80); if(e.message) meta.groq_error_message=String(e.message).replace(/\s+/g," ").slice(0,160); const rl={}; for(const h of ["x-ratelimit-remaining-requests","x-ratelimit-remaining-tokens","x-ratelimit-reset-requests","x-ratelimit-reset-tokens"]){ try{ const v=r&&r.headers&&r.headers.get?r.headers.get(h):null; if(v!=null&&String(v)!=="") rl[h.replace("x-ratelimit-","").replace(/-/g,"_")]=String(v).slice(0,40); }catch(_){} } if(Object.keys(rl).length) meta.groq_ratelimit=rl; return meta; } catch(e) { return {}; } };
      const failCard = (provider) => ({from:provider==="groq"?"そら":"りん",to:"user",status:"保留",diff:[provider==="groq"?"Groq側は今返事できません":"Gemini側は今返事できません"],decision:"今ちょっと混み合ってるよ。少し待ってね",turn});
      async function callGemini() {
        const prompt=promptFor(GEMINI_STAFF);
        if (!env.GEMINI_API_KEY) return {cards:[failCard("gemini")],status:null,ok:false,retry_after:null,meta:{gemini_prompt_chars:prompt.length}};
        let status=null; let retry_after=null; let meta={gemini_prompt_chars:prompt.length};
        for (const model of ["gemini-3.5-flash","gemini-3.6-flash","gemini-flash-latest"]) {
          try {
            const r = await fetch("https://generativelanguage.googleapis.com/v1beta/models/"+model+":generateContent",{method:"POST",headers:{"Content-Type":"application/json","x-goog-api-key":env.GEMINI_API_KEY},body:JSON.stringify({contents:[{parts:[{text:prompt}]}]})});
            status=r.status; retry_after=retryAfterSec(r);
            const out=await r.json().catch(()=>({}));
            meta={gemini_prompt_chars:prompt.length,gemini_model:model};
            const qids=quotaIdsFromBody(out); if(qids) meta.gemini_quota_ids=qids;
            if(retry_after==null){ const rd=retryDelayFromBody(out); if(rd){ retry_after=rd.sec; if(rd.capped) meta.gemini_retry_after_capped=true; } }
            if (status===429) break;
            const text=out?.candidates?.[0]?.content?.parts?.map(p=>p.text||"").join("")||"";
            if (r.ok && text) return {cards:parseCards(text,GEMINI_STAFF),status,ok:true,retry_after:null};
          } catch(e) { meta={gemini_prompt_chars:prompt.length,gemini_model:model}; }
        }
        return {cards:[failCard("gemini")],status,ok:false,retry_after,meta};
      }
      async function callGroq() {
        const prompt=promptFor(GROQ_STAFF); const model="openai/gpt-oss-120b";
        if (!env.GROQ_API_KEY) return {cards:[failCard("groq")],status:null,ok:false,retry_after:null,meta:{groq_prompt_chars:prompt.length,groq_model:model}};
        try {
          const r=await fetch("https://api.groq.com/openai/v1/chat/completions",{method:"POST",headers:{"content-type":"application/json",authorization:"Bearer "+env.GROQ_API_KEY},body:JSON.stringify({model,messages:[{role:"system",content:"Return only a valid JSON array of objects. No markdown fences or explanation."},{role:"user",content:prompt}],temperature:0.7})});
          const out=await r.json().catch(()=>({}));
          const c=out?.choices?.[0]?.message?.content;
          const text=Array.isArray(c)?c.map(p=>p.text||p.content||"").join(""):(c||"");
          if (r.ok && text) return {cards:parseCards(text,GROQ_STAFF),status:r.status,ok:true,retry_after:null};
          let retry_after=retryAfterSec(r); const meta={groq_prompt_chars:prompt.length,groq_model:model,...groqErrorMeta(r,out)};
          if(retry_after==null){ const rd=retryDelayFromBody(out); if(rd){ retry_after=rd.sec; if(rd.capped) meta.groq_retry_after_capped=true; } }
          return {cards:[failCard("groq")],status:r.status,ok:false,retry_after,meta};
        } catch(e) { return {cards:[failCard("groq")],status:null,ok:false,retry_after:null,meta:{groq_prompt_chars:prompt.length,groq_model:model}}; }
      }
      let cards=[], detail={mode,gemini_status:null,groq_status:null,gemini_ok:false,groq_ok:false,retry_after:null,gemini_retry_after:null,groq_retry_after:null};
      const noteRetry=(provider,g)=>{ if(g&&g.meta) Object.assign(detail,g.meta); if(detail.gemini_retry_after_capped||detail.groq_retry_after_capped) detail.retry_after_capped=true; if(g&&g.retry_after){ detail[provider+"_retry_after"]=g.retry_after; detail.retry_after=Math.max(detail.retry_after||0,g.retry_after); } };
      if (mode==="gemini") { const g=await callGemini(); cards=g.cards; detail.gemini_status=g.status; detail.gemini_ok=g.ok; noteRetry("gemini",g); }
      else if (mode==="groq") { const g=await callGroq(); cards=g.cards; detail.groq_status=g.status; detail.groq_ok=g.ok; noteRetry("groq",g); }
      else if (mode==="both") { const [g,q]=await Promise.all([callGemini(),callGroq()]); cards=[...g.cards,...q.cards]; detail.gemini_status=g.status; detail.groq_status=q.status; detail.gemini_ok=g.ok; detail.groq_ok=q.ok; noteRetry("gemini",g); noteRetry("groq",q); }
      else { const g=await callGemini(); detail.gemini_status=g.status; detail.gemini_ok=g.ok; noteRetry("gemini",g); if(g.ok) cards=g.cards; else { const q=await callGroq(); cards=q.cards; detail.groq_status=q.status; detail.groq_ok=q.ok; noteRetry("groq",q); } }
      console.log("[kaigishitsu] route",JSON.stringify({mode,count:cards.length,names:cards.map(c=>c.from),gemini_status:detail.gemini_status,groq_status:detail.groq_status}));
      return json({cards,detail});
    }
    return json({ ok: true, service: "kaigishitsu" });
  }
};
export {
  worker_default as default
};
//# sourceMappingURL=worker.js.map

