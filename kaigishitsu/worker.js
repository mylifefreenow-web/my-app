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
      const mode = ["gemini","groq","both","mixed"].includes(data.mode || data.provider) ? (data.mode || data.provider) : "legacy";
      const phase = data.phase === "interjection" ? "interjection" : "";
      const GEMINI_STAFF = [["こころ","ユーザー視点"],["あかり","UI/UX"],["結衣","開発"],["なな","QA"],["さくら","法務セキュリティ"],["りん","監督"]];
      const GROQ_STAFF = [["ゆい","ユーザー視点"],["ひかり","UI/UX"],["あおい","開発"],["りこ","QA"],["れい","法務セキュリティ"],["そら","監督"]];
      const promptFor = (staff) => (phase === "interjection" ? "【割り込みフェーズ】監督が結論を出した直後。監督以外のうち内容に一番関係する1人だけが割り込む（誰かは内容によって変える）。その人のdecisionは必ず「割り込み→監督名：ちょっとまったー！」または「割り込み→監督名：これだけは言わせて！」で始め、見落とし・反対理由・新しい視点を2文以内で言い、toに監督名を入れる。他の監督以外はdecisionを「（黙る）」だけにする。監督は割り込みを受けて、さっきの結論がそのままか、なかったことになって覆るかを判断し、新しい結論カードで報告する。覆る場合は決まったことに「さっきの結論はなかったことにして」を必ず含める。覆らない場合も理由を決まったことに含める。" : "") + staff.length + "人会議チーム（" + staff.map(x=>x[1]+"・"+x[0]).join("、") + "）がこの順（ユーザー視点→UI/UX→開発→QA→法務セキュリティ→監督）に話す。監督以外は、同じ担当の中で前の人の意見があれば冒頭で一言受けてから自分の意見を出す（自由な発言・雑談・質問・反論はそのまま）。専門が合わない時は「パス：理由を一言」でスキップしてよく、パスした人の発言は待ったり受けたりせず次の人へ進む。ただし法務セキュリティとQAは、個人情報・お金・データ削除が絡む議題ではスキップしない。最後の監督は全員の意見をまとめた結論カードにする。監督のdecisionは必ず『監督判断：結論』『監督判断：保留』『監督判断：却下』のどれか1つで始め、続けて『決まったこと：…／残ったこと：…／次の一手：…』の形にする。決め切れたら結論、まだ決められない・聞きたいことが残るなら保留、進めない方がいいなら却下。まとめきれない所は無理に決めず分けて書く。監督判断が結論の時は最後を『こういう結果になりました。まりおさん♡、続けたい時は続きで議論できます。』で区切り、どう思いますかとは聞かない。保留・却下の時は最後に『まりおさん♡、どう思いますか？』と聞く。他の担当は必ず2文以内（1〜2文、3文以上禁止）。監督以外のうち1〜2人だけ、他のメンバーの意見への返し（例：その意見はどうかと思うよ？）か根拠付き質問にする。その人のdecisionは必ず「返し→相手名：本文」または「質問→相手名：〇〇だから質問します。質問本文」の形で始め、toに相手名を入れる。質問には「〇〇だから」という根拠を必ず含める。返し・質問は合計2人まで。それ以外はtoをuserにする。必ずJSON配列だけ返す。各要素形式:{\"from\":\"名前\",\"to\":\"user\",\"status\":\"OK\",\"diff\":[\"短い差分\"],\"decision\":\"本文\",\"turn\":" + turn + "} 入力:" + JSON.stringify(msg);
      const promptMixedNominators = (staff) => staff.length + "人（" + staff.map(x=>x[1]+"・"+x[0]).join("、") + "）がこの順（ユーザー視点→UI/UX→開発→QA→法務セキュリティのうちこの担当の分）に話す。同じ担当の中で前の人の意見があれば冒頭で一言受けてから自分の意見を出す（自由な発言・雑談・質問・反論はそのまま。相手担当とは並行のため受けなくてよい）。専門が合わない時は「パス：理由を一言」でスキップしてよく、パスした人の発言は待ったり受けたりせず次の人へ進む。ただし法務セキュリティとQAは、個人情報・お金・データ削除が絡む議題ではスキップしない。これは混合3+3モードで、監督はまだ決まっていない。各担当は必ず2文以内で意見を言い、同じJSON要素の中で、りん（Gemini監督）とそら（Groq監督）のどちらにまとめてもらいたいかを supervisorVote に必ず入れる。監督結論は出さない。監督以外のうち1〜2人だけ返し・根拠付き質問にできる（合計2人まで）。必ずJSON配列だけ返す。各要素形式:{\"from\":\"名前\",\"to\":\"user\",\"status\":\"OK\",\"diff\":[\"短い差分\"],\"decision\":\"本文\",\"supervisorVote\":\"りん\",\"turn\":" + turn + "} 入力:" + JSON.stringify(msg);
      const promptMixedSupervisor = (staff, opinions) => "あなたは監督" + staff[0][0] + "。混合3+3モードで、女の子達の指名多数決で監督に選ばれた。以下の意見全員分（Gemini側：こころ・あかり・結衣・なな・さくら／Groq側：ゆい・ひかり・あおい・りこ・れい）を、GeminiとGroqの意見をつないでまとめた結論カード1枚だけを出す。decisionは必ず『監督判断：結論』『監督判断：保留』『監督判断：却下』のどれか1つで始め、続けて『決まったこと：…／残ったこと：…／次の一手：…』の形にする。結論カードに必ず『採用した意見：名前（複数可）』を入れ、ひいきせず採用回数と出勤数で平等に判断する。決め切れたら結論、まだ決められない・聞きたいことが残るなら保留、進めない方がいいなら却下。監督判断が結論の時は最後を『こういう結果になりました。まりおさん♡、続けたい時は続きで議論できます。』で区切り、どう思いますかとは聞かない。保留・却下の時は最後に『まりおさん♡、どう思いますか？』と聞く。必ずJSON配列だけ返す。各要素形式:{\"from\":\"" + staff[0][0] + "\",\"to\":\"user\",\"status\":\"OK\",\"diff\":[\"結論\"],\"decision\":\"本文\",\"turn\":" + turn + "} 意見:" + JSON.stringify(opinions) + " 入力:" + JSON.stringify(msg);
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
          if(!conclusion){const parts=decision.split(/(?<=。)/).filter(Boolean);if(parts.length>2)decision=parts.slice(0,2).join("")} let to="user",kind=null; const rm=decision.match(/^(割り込み|返し|質問)→([^：:]{1,10})[：:]\s*([\s\S]*)$/); const staffNames=staff.map(x=>x[0]); if(!conclusion&&rm&&staffNames.includes(rm[2].trim())&&rm[2].trim()!==name){decision=rm[3].trim(); if(rm[1]==="割り込み"||rqCount<2){if(rm[1]!=="割り込み")rqCount++;kind=rm[1];to=rm[2].trim(); if(!diff.includes(kind+"→"+to))diff.unshift(kind+"→"+to);}} else if(!conclusion&&staffNames.includes(String(c.to||"").trim())&&String(c.to).trim()!==name&&rqCount<2){rqCount++;to=String(c.to).trim();kind=/だから質問|質問します|？|\?/.test(decision)?"質問":"返し"; if(!diff.includes(kind+"→"+to))diff.unshift(kind+"→"+to);} const supervisorVote=["りん","そら"].includes(String(c.supervisorVote||"").trim())?String(c.supervisorVote).trim():null; if(supervisorVote&&!diff.includes("監督指名→"+supervisorVote))diff.push("監督指名→"+supervisorVote); return {from:name,to,status:c.status||"OK",diff:diff.slice(0,4),decision:decision.slice(0,conclusion?520:240),turn,conclusion,...(kind?{kind}:{}),...(conclusion?{supervisorJudgment}:{}),...(supervisorVote?{supervisorVote}:{})};
        });
      };
      const retryAfterSec = (r) => { try { const v = r && r.headers && r.headers.get ? r.headers.get("retry-after") : null; if (!v) return null; const n = Number(v); if (isFinite(n) && n > 0) return Math.ceil(n); const t = Date.parse(v); if (isFinite(t)) { const sec = Math.ceil((t - Date.now()) / 1000); return sec > 0 ? sec : null; } } catch(e) {} return null; };
      const retryDelayFromBody = (out) => { try { let best=null; let capped=false; const consider=(v)=>{ let n=null; if(typeof v==="number") n=v; else if(typeof v==="string"){ const m=v.trim().match(/^(\d+(?:\.\d+)?)s$/i); if(m) n=Number(m[1]); else { const m2=v.match(/(?:retry|try again)(?:\s+in)?\s*(\d+(?:\.\d+)?)\s*(?:s|sec|seconds?)/i); if(m2) n=Number(m2[1]); } } if(n!=null&&isFinite(n)&&n>0){ if(n>3600) capped=true; const sec=Math.min(3600,Math.ceil(n)); if(best==null||sec>best) best=sec; } }; const walk=(x,depth)=>{ if(x==null||depth>6) return; if(typeof x==="string"){ consider(x); return; } if(Array.isArray(x)){ x.forEach(v=>walk(v,depth+1)); return; } if(typeof x==="object"){ for(const [k,v] of Object.entries(x)){ if(/^(retryDelay|retry_delay|retryAfter|retry_after)$/i.test(k)) consider(v); else if(/^(message|error|details)$/i.test(k)) walk(v,depth+1); } } }; walk(out,0); return best==null?null:{sec:best,capped}; } catch(e) { return null; } };
      const quotaIdsFromBody = (out) => { try { const ids=[]; const walk=(x,depth)=>{ if(x==null||depth>7||ids.length>=5) return; if(Array.isArray(x)){ x.forEach(v=>walk(v,depth+1)); return; } if(typeof x==="object"){ for(const [k,v] of Object.entries(x)){ if(/^(quotaId|quotaMetric)$/.test(k)&&typeof v==="string"&&v){ const id=v.slice(0,160); if(!ids.includes(id)) ids.push(id); } else walk(v,depth+1); } } }; walk(out,0); return ids.length?ids:null; } catch(e) { return null; } };
      const groqErrorMeta = (r,out) => { try { const e=(out&&out.error&&typeof out.error==="object")?out.error:{}; const meta={}; if(e.code!=null&&String(e.code)) meta.groq_error_code=String(e.code).slice(0,80); if(e.message) meta.groq_error_message=String(e.message).replace(/\s+/g," ").slice(0,160); const rl={}; for(const h of ["x-ratelimit-remaining-requests","x-ratelimit-remaining-tokens","x-ratelimit-reset-requests","x-ratelimit-reset-tokens"]){ try{ const v=r&&r.headers&&r.headers.get?r.headers.get(h):null; if(v!=null&&String(v)!=="") rl[h.replace("x-ratelimit-","").replace(/-/g,"_")]=String(v).slice(0,40); }catch(_){} } if(Object.keys(rl).length) meta.groq_ratelimit=rl; return meta; } catch(e) { return {}; } };
      const fetchTimed = async (url, opts, ms) => { const ctrl = new AbortController(); const timer = setTimeout(() => { try { const e = new Error("provider timeout"); e.name = "TimeoutError"; ctrl.abort(e); } catch (_) { try { ctrl.abort(); } catch (__) {} } }, Math.max(1, ms)); try { return await fetch(url, { ...opts, signal: ctrl.signal }); } finally { clearTimeout(timer); } };
      const _budget=(def)=>{ const v=Number(env.PROVIDER_TIMEOUT_MS); return isFinite(v)&&v>0?Math.min(def,v):def; };
      const isTimeoutErr = (e) => !!e && (e.name === "TimeoutError" || e.name === "AbortError" || /timeout|aborted/i.test(String(e.message || "")));
      const failCard = (provider) => ({from:provider==="groq"?"そら":"りん",to:"user",status:"保留",diff:[provider==="groq"?"Groq側は今返事できません":"Gemini側は今返事できません"],decision:"今ちょっと混み合ってるよ。少し待ってね",turn});
      async function callGemini(staff, promptOverride, budgetMs) {
        staff=staff||GEMINI_STAFF; const prompt=promptOverride||promptFor(staff);
        if (!env.GEMINI_API_KEY) return {cards:[failCard("gemini")],status:null,ok:false,retry_after:null,meta:{gemini_prompt_chars:prompt.length}};
        let status=null; let retry_after=null; let meta={gemini_prompt_chars:prompt.length};
        budgetMs=_budget(budgetMs||45000); const deadline=Date.now()+budgetMs;
        for (const model of ["gemini-3.5-flash","gemini-3.6-flash","gemini-flash-latest"]) {
          const remain=deadline-Date.now(); if(remain<=50){ meta.gemini_timeout=true; meta.gemini_timeout_ms=budgetMs; break; }
          try {
            const r = await fetchTimed("https://generativelanguage.googleapis.com/v1beta/models/"+model+":generateContent",{method:"POST",headers:{"Content-Type":"application/json","x-goog-api-key":env.GEMINI_API_KEY},body:JSON.stringify({contents:[{parts:[{text:prompt}]}]})},Math.min(20000,remain));
            status=r.status; retry_after=retryAfterSec(r);
            const out=await r.json().catch(()=>({}));
            meta={gemini_prompt_chars:prompt.length,gemini_model:model};
            const qids=quotaIdsFromBody(out); if(qids) meta.gemini_quota_ids=qids;
            if(retry_after!=null) meta.gemini_retry_source="header"; else { const rd=retryDelayFromBody(out); if(rd){ retry_after=rd.sec; meta.gemini_retry_source="body"; if(rd.capped) meta.gemini_retry_after_capped=true; } }
            if (status===429) break;
            const text=out?.candidates?.[0]?.content?.parts?.map(p=>p.text||"").join("")||"";
            if (r.ok && text) return {cards:parseCards(text,staff),status,ok:true,retry_after:null,meta};
          } catch(e) { meta={gemini_prompt_chars:prompt.length,gemini_model:model}; if(isTimeoutErr(e)){ meta.gemini_timeout=true; meta.gemini_timeout_ms=budgetMs; } }
        }
        return {cards:[failCard("gemini")],status,ok:false,retry_after,meta};
      }
      async function callGroq(staff, promptOverride, budgetMs) {
        staff=staff||GROQ_STAFF; const prompt=promptOverride||promptFor(staff); const model="openai/gpt-oss-120b";
        if (!env.GROQ_API_KEY) return {cards:[failCard("groq")],status:null,ok:false,retry_after:null,meta:{groq_prompt_chars:prompt.length,groq_model:model}};
        try {
          const r=await fetchTimed("https://api.groq.com/openai/v1/chat/completions",{method:"POST",headers:{"content-type":"application/json",authorization:"Bearer "+env.GROQ_API_KEY},body:JSON.stringify({model,messages:[{role:"system",content:"Return only a valid JSON array of objects. No markdown fences or explanation."},{role:"user",content:prompt}],temperature:0.7})},_budget(budgetMs||45000));
          const out=await r.json().catch(()=>({}));
          const c=out?.choices?.[0]?.message?.content;
          const text=Array.isArray(c)?c.map(p=>p.text||p.content||"").join(""):(c||"");
          if (r.ok && text) return {cards:parseCards(text,staff),status:r.status,ok:true,retry_after:null,meta:{groq_prompt_chars:prompt.length,groq_model:model}};
          let retry_after=retryAfterSec(r); const meta={groq_prompt_chars:prompt.length,groq_model:model,...groqErrorMeta(r,out)};
          if(retry_after!=null) meta.groq_retry_source="header"; else { const rd=retryDelayFromBody(out); if(rd){ retry_after=rd.sec; meta.groq_retry_source="body"; if(rd.capped) meta.groq_retry_after_capped=true; } }
          return {cards:[failCard("groq")],status:r.status,ok:false,retry_after,meta};
        } catch(e) { const meta={groq_prompt_chars:prompt.length,groq_model:model}; if(isTimeoutErr(e)){ meta.groq_timeout=true; meta.groq_timeout_ms=_budget(budgetMs||45000); } return {cards:[failCard("groq")],status:null,ok:false,retry_after:null,meta}; }
      }
      let cards=[], detail={mode,gemini_status:null,groq_status:null,gemini_ok:false,groq_ok:false,retry_after:null,gemini_retry_after:null,groq_retry_after:null};
      const noteRetry=(provider,g)=>{ if(g&&g.meta) Object.assign(detail,g.meta); if(detail.gemini_retry_after_capped||detail.groq_retry_after_capped) detail.retry_after_capped=true; if(g&&g.retry_after){ detail[provider+"_retry_after"]=g.retry_after; detail.retry_after=Math.max(detail.retry_after||0,g.retry_after); } };
      /* 段階の記録: どの段階・担当で何秒かかり、成功/429/時間切れ/失敗かだけを残す（本文・秘密は入れない） */
      detail.stages=[];
      /* 先行表示: stream指定時は段階ごとに返った分をNDJSONで先に送る（最終doneに全件+detail） */
      const wantStream=data.stream===true; let _emit=()=>{}; let _streamResp=null; let _streamWriter=null;
      if(wantStream){ const _ts=new TransformStream(); _streamWriter=_ts.writable.getWriter(); const _enc=new TextEncoder(); _emit=(obj)=>{ try{ _streamWriter.write(_enc.encode(JSON.stringify(obj)+"\n")).catch(()=>{}); }catch(e){} }; _streamResp=new Response(_ts.readable,{headers:{...CORS,"Content-Type":"application/x-ndjson; charset=utf-8","Cache-Control":"no-cache"}}); }
      const stageCall=async(stage,provider,fn)=>{ const t0=Date.now(); const g=await fn(); const result=g&&g.ok?"ok":(g&&g.meta&&g.meta[provider+"_timeout"]?"timeout":(g&&Number(g.status)===429?"429":"error")); detail.stages.push({stage,provider,ms:Date.now()-t0,result,status:g?g.status:null}); if(wantStream&&g&&g.ok&&Array.isArray(g.cards)&&g.cards.length)_emit({type:"cards",stage,provider,cards:g.cards}); return g; };
      const _runRoute=async()=>{
      if (mode==="gemini") { const g=await stageCall("main","gemini",()=>callGemini()); cards=g.cards; detail.gemini_status=g.status; detail.gemini_ok=g.ok; noteRetry("gemini",g); }
      else if (mode==="groq") { const g=await stageCall("main","groq",()=>callGroq()); cards=g.cards; detail.groq_status=g.status; detail.groq_ok=g.ok; noteRetry("groq",g); }
      else if (mode==="both") { const [g,q]=await Promise.all([stageCall("main","gemini",()=>callGemini()),stageCall("main","groq",()=>callGroq())]); cards=[...g.cards,...q.cards]; detail.gemini_status=g.status; detail.groq_status=q.status; detail.gemini_ok=g.ok; detail.groq_ok=q.ok; noteRetry("gemini",g); noteRetry("groq",q); }
      else if (mode==="mixed" && phase==="interjection") {
        const prevSup=["りん","そら"].includes(data.mixed_prev_supervisor)?data.mixed_prev_supervisor:"そら";
        const _waitsI=data.mixed_waits||{}; const _lateI=(p)=>Number(_waitsI[p])>120;
        let primary=prevSup==="りん"?"gemini":"groq";
        /* 遅刻（長い待ち）の担当は呼ばない。次に控えてる子が代わる */
        if(_lateI(primary)&&!_lateI(primary==="gemini"?"groq":"gemini"))primary=primary==="gemini"?"groq":"gemini";
        let g=await stageCall("interjection",primary,()=>primary==="gemini"?callGemini():callGroq());
        detail[primary+"_status"]=g.status; detail[primary+"_ok"]=g.ok; noteRetry(primary,g);
        if(!g.ok&&!_lateI(primary==="gemini"?"groq":"gemini")){ const other=primary==="gemini"?"groq":"gemini"; const q=await stageCall("fallback",other,()=>other==="gemini"?callGemini():callGroq()); detail[other+"_status"]=q.status; detail[other+"_ok"]=q.ok; noteRetry(other,q); detail.mixed_interjection_fallback=other; g=q; }
        cards=g.cards; detail.mixed=true;
      }
      else if (mode==="mixed") {
        /* 混合3+3: 監督以外の5役職をGemini/Groqで分担（回ごとに担当を回して出勤を偏らせない）。
           女の子達が同じ応答内で監督を指名し、多数決で選ばれた監督だけが結論を出す。
           合計6人（指名する5人＋監督1人）。フロントからの送信は1回だけ。 */
        const ROLES=["ユーザー視点","UI/UX","開発","QA","法務セキュリティ"];
        const BY_ROLE={gemini:{"ユーザー視点":"こころ","UI/UX":"あかり","開発":"結衣","QA":"なな","法務セキュリティ":"さくら"},groq:{"ユーザー視点":"ゆい","UI/UX":"ひかり","開発":"あおい","QA":"りこ","法務セキュリティ":"れい"}};
        const rotation=Math.abs(Number(data.mixed_rotation||turn)||1);
        const geminiCount=(rotation%2===1)?3:2;
        const offset=(rotation-1)%ROLES.length;
        const rotated=ROLES.map((_,i)=>ROLES[(offset+i)%ROLES.length]);
        const gemRoles=rotated.slice(0,geminiCount), groqRoles=rotated.slice(geminiCount);
        /* 遅刻（長い待ち120秒超）の担当は呼ばない。次に控えてる子が5役職すべてを代わり、
           遅刻側の役職は順番の最後に回す。全員遅刻なら誰も呼ばない（フロント側で停止・残り保存が正） */
        const _waits0=data.mixed_waits||{}; const _late=(p)=>Number(_waits0[p])>120;
        const lateGem=_late("gemini"), lateGroq=_late("groq");
        detail.mixed_late=[...(lateGem?["gemini"]:[]),...(lateGroq?["groq"]:[])];
        let gemStaff=gemRoles.map(r=>[BY_ROLE.gemini[r],r]);
        let groqStaff=groqRoles.map(r=>[BY_ROLE.groq[r],r]);
        if(lateGem&&!lateGroq){ groqStaff=[...groqRoles.map(r=>[BY_ROLE.groq[r],r]),...gemRoles.map(r=>[BY_ROLE.groq[r],r])]; gemStaff=[]; }
        else if(lateGroq&&!lateGem){ gemStaff=[...gemRoles.map(r=>[BY_ROLE.gemini[r],r]),...groqRoles.map(r=>[BY_ROLE.gemini[r],r])]; groqStaff=[]; }
        else { const _ord=(a,b)=>ROLES.indexOf(a[1])-ROLES.indexOf(b[1]); gemStaff.sort(_ord); groqStaff.sort(_ord); }
        /* 遅刻は成績に入れず欠席として記録する（名前だけ残す。次の議題では順番は元に戻る） */
        detail.mixed_absent=[...(lateGem?[...gemRoles.map(r=>BY_ROLE.gemini[r]),"りん"]:[]),...(lateGroq?[...groqRoles.map(r=>BY_ROLE.groq[r]),"そら"]:[])];
        const _empty={cards:[],status:null,ok:false,retry_after:null,meta:{}};
        const [g,q]=await Promise.all([
          lateGem?Promise.resolve(_empty):stageCall("nominate","gemini",()=>callGemini(gemStaff,promptMixedNominators(gemStaff),30000)),
          lateGroq?Promise.resolve(_empty):stageCall("nominate","groq",()=>callGroq(groqStaff,promptMixedNominators(groqStaff),30000))]);
        detail.gemini_status=lateGem?null:g.status; detail.groq_status=lateGroq?null:q.status; detail.gemini_ok=!lateGem&&g.ok; detail.groq_ok=!lateGroq&&q.ok; if(!lateGem)noteRetry("gemini",g); if(!lateGroq)noteRetry("groq",q);
        const nominators=[...(g.ok?g.cards:[]),...(q.ok?q.cards:[])];
        const votes={"りん":0,"そら":0};
        nominators.forEach(c=>{ if(c.supervisorVote&&votes[c.supervisorVote]!=null)votes[c.supervisorVote]++; });
        const prevSup=["りん","そら"].includes(data.mixed_prev_supervisor)?data.mixed_prev_supervisor:null;
        const waits=data.mixed_waits||{};
        const waitOf=(prov)=>{ const w=Number(waits[prov]); return isFinite(w)&&w>0?w:0; };
        let supName=null, tieReason="";
        if(votes["りん"]>votes["そら"])supName="りん";
        else if(votes["そら"]>votes["りん"])supName="そら";
        else {
          /* 同数（3対3、欠け・棄権で2対2等も同じ規則）: 混雑してない方→前回と違う方→前回監督 */
          const gw=waitOf("gemini")||(g.ok?0:(g.retry_after||9999));
          const qw=waitOf("groq")||(q.ok?0:(q.retry_after||9999));
          if(gw!==qw){ supName=gw<qw?"りん":"そら"; tieReason="同数のため混雑していない方"; }
          else if(prevSup){ supName=prevSup==="りん"?"そら":"りん"; tieReason="同数のため前回と違う方"; }
          else { supName="そら"; tieReason="同数のため既定"; }
        }
        let supProv=supName==="りん"?"gemini":"groq";
        /* 片方しか返らなかった時は、返った方の監督で結論まで進める（欠けは未確認として残す） */
        if(supProv==="gemini"&&!g.ok&&q.ok){ supName="そら"; supProv="groq"; tieReason=(tieReason?tieReason+"／":"")+"Gemini側が返らなかったためGroq側の監督"; }
        if(supProv==="groq"&&!q.ok&&g.ok){ supName="りん"; supProv="gemini"; tieReason=(tieReason?tieReason+"／":"")+"Groq側が返らなかったためGemini側の監督"; }
        detail.mixed=true; detail.mixed_votes=votes; detail.mixed_supervisor=supName;
        if(tieReason)detail.mixed_tie_reason=tieReason;
        detail.mixed_staff=[...gemStaff.map(x=>x[0]),...groqStaff.map(x=>x[0])];
        const missing=[...(!g.ok?gemStaff.map(x=>x[0]):[]),...(!q.ok?groqStaff.map(x=>x[0]):[])];
        if(!nominators.length){
          cards=[failCard("gemini"),failCard("groq")];
          detail.mixed_expected=[...detail.mixed_staff,supName]; detail.mixed_missing=[...missing,supName];
        } else {
          const opinions=nominators.map(c=>({from:c.from,decision:c.decision,supervisorVote:c.supervisorVote||null}));
          let supStaff=[[supName,"監督"]];
          let s=await stageCall("supervisor",supProv,()=>supProv==="gemini"?callGemini(supStaff,promptMixedSupervisor(supStaff,opinions),30000):callGroq(supStaff,promptMixedSupervisor(supStaff,opinions),30000));
          detail[supProv+"_status"]=s.status; noteRetry(supProv,s);
          if(!s.ok&&!_late(supProv==="gemini"?"groq":"gemini")){
            const other=supProv==="gemini"?"groq":"gemini";
            const otherName=other==="gemini"?"りん":"そら";
            const otherStaff=[[otherName,"監督"]];
            const s2=await stageCall("fallback",other,()=>other==="gemini"?callGemini(otherStaff,promptMixedSupervisor(otherStaff,opinions),30000):callGroq(otherStaff,promptMixedSupervisor(otherStaff,opinions),30000));
            detail[other+"_status"]=s2.status; noteRetry(other,s2);
            if(s2.ok){ detail.mixed_supervisor_fallback=otherName; supName=otherName; supProv=other; supStaff=otherStaff; detail.mixed_supervisor=supName; s=s2; }
          }
          detail[supProv+"_ok"]=!!s.ok||detail[supProv+"_ok"];
          if(s.ok){
            const supCard=s.cards.find(c=>c.conclusion)||s.cards[0];
            supCard.diff=[...(Array.isArray(supCard.diff)?supCard.diff:[]),...(detail.mixed_late.length?["遅刻："+detail.mixed_late.map(p=>p==="gemini"?"Gemini":"Groq").join("・")+"は呼ばず、次に控えてる子が代わりました（遅刻分は最後）","欠席（遅刻・成績に入れません）："+detail.mixed_absent.join("・")]:[]),"監督指名："+supName+"（りん"+votes["りん"]+"票・そら"+votes["そら"]+"票"+(tieReason?"／"+tieReason:"")+"）"];
            cards=[...nominators,supCard];
            detail.mixed_expected=[...detail.mixed_staff,supName]; detail.mixed_missing=missing;
          } else {
            cards=nominators;
            detail.mixed_expected=[...detail.mixed_staff,supName]; detail.mixed_missing=[...missing,supName];
          }
        }
      }
      else { const g=await stageCall("main","gemini",()=>callGemini()); detail.gemini_status=g.status; detail.gemini_ok=g.ok; noteRetry("gemini",g); if(g.ok) cards=g.cards; else { const q=await stageCall("fallback","groq",()=>callGroq()); cards=q.cards; detail.groq_status=q.status; detail.groq_ok=q.ok; noteRetry("groq",q); } }
      console.log("[kaigishitsu] route",JSON.stringify({mode,count:cards.length,names:cards.map(c=>c.from),gemini_status:detail.gemini_status,groq_status:detail.groq_status}));
      };
      if(wantStream){ (async()=>{ try{ await _runRoute(); _emit({type:"done",cards,detail}); }catch(e){ _emit({type:"error",error_name:String((e&&e.name)||"Error")}); } try{ await _streamWriter.close(); }catch(e){} })(); return _streamResp; }
      await _runRoute();
      return json({cards,detail});
    }
    return json({ ok: true, service: "kaigishitsu", version: "mixed-v2.80" });
  }
};
export {
  worker_default as default
};
//# sourceMappingURL=worker.js.map

