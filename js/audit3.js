function checkUpdateResult(){
 let pending=null;
 try{pending=JSON.parse(localStorage.getItem(UPDATE_PENDING_KEY)||"null")}catch(e){}
 if(!pending||!pending.from)return;if(pending.tab){tab=pending.tab;render()}
 try{localStorage.removeItem(UPDATE_PENDING_KEY);sessionStorage.removeItem(UPDATE_PENDING_KEY)}catch(e){}
 fetch(location.pathname+"?vcheck="+Date.now(),{cache:"no-store"}).then(r=>{if(!r.ok)throw new Error("fetch");return r.text()}).then(t=>{
  const m=t.match(/APP_VERSION="(v[0-9.]+)"/);
  if(!m)throw new Error("parse");
  if(m[1]!==APP_VERSION){ui._newVer=m[1];showUpdatePopup("最新版（"+m[1]+"）があります。さらに更新してください","いまは "+APP_VERSION+" です。",false)}
  else if(pending.from!==APP_VERSION)showUpdatePopup("更新完了",APP_VERSION,false);
  else showUpdatePopup("最新版です","バージョン "+APP_VERSION+" です。",false);
 }).catch(()=>showUpdatePopup("更新の確認ができませんでした","通信を確認して、もう一度更新を押してください。いまは "+APP_VERSION+" です。",false));
}
function errorLogText(){
 const list=errorLogRead();
 const lines=["MY LIFE "+APP_VERSION+"（ビルド "+APP_BUILD+"）エラーの記録 "+list.length+"件"];
 for(const e of list)
  lines.push(fmtErrWhen(e.at)+"（"+e.kind+"）"+(e.count>1?" ×"+e.count:"")+"\n"+e.msg+(e.src?"\n"+e.src:""));
 return lines.join("\n\n");
}
function copyErrorLog(){copyText(errorLogText())}
function clearErrorLog(){
 if(!cfm("エラーの記録 "+errorLogRead().length+"件を消しますか？",()=>clearErrorLog()))return;
 errorLogWrite([]);toast("エラーの記録を消しました");render();
}
function aboutAppHTML(){
 const ok=storageProbe();
 const bytes=dataBytes()+errorLogBytes();
 const pct=Math.min(100,Math.round(bytes/(5*1048576)*100));
 let h='<details class="acc"><summary>このアプリについて'+helpBtn("aboutApp")+'</summary><div class="inner">'+helpBox("aboutApp");
 h+='<div class="about-row"><span class="about-k">バージョン</span><span class="about-v">'+APP_VERSION+'</span></div>';
 h+='<div class="about-row"><span class="about-k">ビルド</span><span class="about-v">'+APP_BUILD+'</span></div>';
 h+='<div class="about-row"><span class="about-k">保存状態</span><span class="about-v '+(ok&&!saveFailed?"ok":"ng")+'">'+esc(saveStateLabel())+'</span></div>';
 h+='<div class="about-row"><span class="about-k">データの保護</span><span class="about-v '+(ok?"ok":"ng")+'">'
  +(ok?"保護されています":"保存できていません")+'</span></div>';
 if(normalizeExcludedCount>0)h+='<div class="about-row"><span class="about-k">読み込み時の修復</span><span class="about-v ng">壊れた項目を'+normalizeExcludedCount+'件除外しました</span></div>';
 h+='<div class="about-row"><span class="about-k">保存容量</span><span class="about-v">'
  +fmtBytes(bytes)+' 使用中（目安 約5MBの'+pct+'%）</span></div>';
 if(!ok)h+='<p class="muted">この開き方では記録が保存できません。Safariで開いてホーム画面に追加し、アイコンから使ってください。</p>';
 h+='<button type="button" class="btn full" onclick="reloadFresh(this)">更新を確認して再読み込み</button>';
 h+='<p class="muted">バージョン切替・HTML差し替え・復元テストの前には、この設定画面からJSONバックアップを保存して退避してください。'
  +'「更新」はキャッシュを消して最新HTMLを読み直しますが、記録（IndexedDB）は消しません。'
  +'ただし別のURL・別ファイル名で開くと保存領域が分かれて「記録が消えたように見える」ことがあります。その場合は元のURLで開き直してください。</p>';
 return h+"</div></details>";
}

/* ---------- v8.3.0: アップデート記録 ----------
   新しい版では、この配列の先頭に [日付, バージョン, 内容] を1行追加する。
   日付は西暦（例: "2026年12月16日"）。表示は新しい順。 */
/* UPDATE_HISTORY は js/history.js */
function updateHistoryText(){
 const lines=["📜 MY LIFE アップデート記録（"+APP_VERSION+"）","",
  "過去にこんな作業をしました。新しい順です。",
  "作業開始は2026年12月16日未明（0時ごろの依頼から）で、同日19時台までにv8.7.2まで来ています。今日一日でここまで進みました。"];
 let lastDate="";
 for(const [date,ver,text] of UPDATE_HISTORY){
  if(date!==lastDate){lines.push("",date);lastDate=date}
  lines.push(ver+"　"+text);
 }
 return lines.join("\n");
}
function copyUpdateHistory(){copyText(updateHistoryText())}
function copyUpdateHistoryDate(date){
 const rows=UPDATE_HISTORY.filter(r=>r[0]===date);
 copyText("📜 MY LIFE アップデート記録\n\n"+date+"（"+rows.length+"件）\n"+rows.map(r=>r[1]+"　"+r[2]).join("\n"));
 toast(date+"の記録をコピーしました");
}
function histRelativeLabel(date){
 const m=String(date).match(/(\d+)年(\d+)月(\d+)日/);if(!m)return "";
 const d=new Date(+m[1],+m[2]-1,+m[3]),now=new Date();now.setHours(0,0,0,0);
 const diff=Math.round((now-d)/86400000);
 return diff===0?"今日":diff===1?"昨日":diff===2?"一昨日":diff>2?diff+"日前":"";
}
function histDateLabel(date){
 const r=histRelativeLabel(date);
 return r==="今日"?"今日をコピー":r==="昨日"?"昨日をコピー":r==="一昨日"?"一昨日をコピー":"この日をコピー";
}
function scrollHistDate(id){const e=document.getElementById(id);if(e)e.scrollIntoView({behavior:"smooth",block:"start"})}
function diaryURL(){try{return location.origin+location.pathname.replace(/[^/]*$/,"diary.html")}catch(e){return ""}}
function updateHistoryHTML(){
 let h='<details class="acc"><summary>アップデート記録'+helpBtn("updateHistory")+'</summary><div class="inner">'+helpBox("updateHistory");
 h+='<p class="muted">過去にこんな作業をしました。新しい順です。<br>作業開始は2026年12月16日未明（0時ごろの依頼から）で、同日19時台までにv8.7.2まで来ています。今日一日でここまで進みました。</p>';
 h+='<div class="btns margin-10"><button type="button" class="btn" onclick="copyUpdateHistory()">コピーする</button></div>';
 const histDates=[];for(const r of UPDATE_HISTORY){if(!histDates.includes(r[0]))histDates.push(r[0])}
 h+='<div class="chips">'+histDates.map(d=>{const c=UPDATE_HISTORY.filter(r=>r[0]===d).length;const rel=histRelativeLabel(d);const hid='hist-'+d.replace(/[^0-9]/g,"");return '<button type="button" class="chip" onclick="scrollHistDate(\''+hid+'\')">'+esc(rel?rel+'・'+d:d)+'（'+c+'件）</button>'}).join("")+'</div>';
 let lastDate="",histIndex=0;
 for(const [date,ver,text] of UPDATE_HISTORY){
  if(date!==lastDate){h+='<div class="hist-date row-wrap-10" id="hist-'+date.replace(/[^0-9]/g,"")+'"><span>'+(histRelativeLabel(date)?esc(histRelativeLabel(date))+'・':"")+esc(date)+'</span><button type="button" class="btn" onclick="copyUpdateHistoryDate(\''+esc(date)+'\')">'+histDateLabel(date)+'</button></div>';lastDate=date;histIndex=0}
  h+='<div class="hist-item'+(histIndex%2?" alt":"")+'"><span class="hist-ver">'+esc(ver)
   +'</span><span class="hist-text">'+readableLineHTML(text)+'</span></div>';
  histIndex++;
 }
 return h+"</div></details>";
}
function errorLogHTML(){
 const list=errorLogRead();
 let h='<details class="acc"><summary>エラーの記録（'+list.length+'件）'+helpBtn("errorLog")+'</summary><div class="inner">'+helpBox("errorLog");
 if(!list.length)h+='<p class="muted">エラーは記録されていません。</p>';
 else{
  h+=list.map(e=>'<div class="err-item"><div class="err-when">'+esc(fmtErrWhen(e.at))
   +'（'+esc(e.kind)+'）'+(e.count>1?" ×"+e.count:"")+'</div>'
   +'<div class="err-msg">'+esc(e.msg)+(e.src?'<br><span class="muted">'+esc(e.src)+'</span>':"")+'</div></div>').join("");
  h+='<div class="btns u-mt10" ><button type="button" class="btn" onclick="copyErrorLog()">コピーする</button>'
   +'<button type="button" class="btn" onclick="clearErrorLog()">記録を消す</button></div>';
 }
 return h+"</div></details>";
}
/* museの週間リセット：appは2026年12月30日0:45、webは12月28日22:36を基準に自動で進む */
function weeklyResetBase(kind){try{if(kind!=="web"&&!localStorage.getItem(KEY+"-weekly-app-v2")){localStorage.setItem(KEY+"-weekly-app",new Date(2026,11,30,0,45,0).toISOString());localStorage.setItem(KEY+"-weekly-app-v2","1")}const v=localStorage.getItem(KEY+"-weekly-"+kind);if(v)return new Date(v).getTime()}catch(e){}return kind==="web"?new Date(2026,11,28,22,36,0).getTime():new Date(2026,11,30,0,45,0).getTime()}
function editWeeklyReset(kind){const cur=new Date(weeklyResetBase(kind));const v=prompt((kind==="web"?"web版":"アプリ版")+"の週間リセット日時（例 2026-12-28 22:36）",cur.getFullYear()+"-"+String(cur.getMonth()+1).padStart(2,"0")+"-"+String(cur.getDate()).padStart(2,"0")+" "+String(cur.getHours()).padStart(2,"0")+":"+String(cur.getMinutes()).padStart(2,"0"));if(!v)return;const d=new Date(v.replace(" ","T"));if(isNaN(d)){alert("日時を確認してください");return}try{localStorage.setItem(KEY+"-weekly-"+kind,d.toISOString())}catch(e){}render()}
function pasteWeeklyReset(kind){const v=prompt("週間リセットの文を貼ってね");if(!v)return;const m=v.match(/(\d{1,2})月(\d{1,2})日\s*(\d{1,2}):(\d{2})/);if(!m){alert("日時が見つかりません");return}const d=new Date(new Date().getFullYear(),Number(m[1])-1,Number(m[2]),Number(m[3]),Number(m[4]));try{localStorage.setItem(KEY+"-weekly-"+kind,d.toISOString());const pm=v.match(/(\d+)%使用/);if(pm)localStorage.setItem(KEY+"-weekly-"+kind+"-used",pm[1])}catch(e){}render()}
function weeklyResetNext(nowMs,kind){
 const base=weeklyResetBase(kind||"app");
 const week=7*24*60*60*1000;
 let t=base;const now=typeof nowMs==="number"?nowMs:Date.now();
 if(t<=now)t+=Math.ceil((now-t+1)/week)*week;
 return new Date(t);
}
function weeklyResetLabel(nowMs,kind){
 const d=weeklyResetNext(nowMs,kind);
 const youbi="日月火水木金土"[d.getDay()];
 const diff=d.getTime()-(typeof nowMs==="number"?nowMs:Date.now());
 const days=Math.floor(diff/(24*60*60*1000));
 const hours=Math.floor((diff%(24*60*60*1000))/(60*60*1000));
 const mins=Math.floor((diff%(60*60*1000))/(60*1000));
 const remain=days>0?"あと"+days+"日"+hours+"時間":hours>0?"あと"+hours+"時間"+mins+"分":"あと"+mins+"分";
 return (d.getMonth()+1)+"月"+d.getDate()+"日（"+youbi+"）"
  +d.getHours()+":"+String(d.getMinutes()).padStart(2,"0")
  +"（"+remain+"）";
}
const csvTestFiles={bank:null,paypay:null};
function csvTestParse(text){
 const rows=[];let row=[],cell="",quoted=false;
 for(let i=0;i<text.length;i++){const c=text[i],n=text[i+1];
  if(c==='"'&&quoted&&n==='"'){cell+='"';i++;continue}
  if(c==='"'){quoted=!quoted;continue}
  if(c===','&&!quoted){row.push(cell);cell="";continue}
  if((c==='\n'||c==='\r')&&!quoted){if(c==='\r'&&n==='\n')i++;row.push(cell);if(row.some(v=>v!=='')){rows.push(row)}row=[];cell="";continue}
  cell+=c;
 }
 if(cell!==''||row.length){row.push(cell);if(row.some(v=>v!==''))rows.push(row)}
 if(!rows.length)return [];
 const heads=rows.shift().map(x=>String(x).replace(/^\uFEFF/,"").trim());
 return rows.map(a=>Object.fromEntries(heads.map((h,i)=>[h,String(a[i]??"").trim()])));
}
function csvTestNum(v){const n=Number(String(v??"").replace(/[,\s円]/g,""));return Number.isFinite(n)?Math.round(n):0}
function csvTestRead(input,type){const f=input&&input.files&&input.files[0];if(!f)return;f.text().then(text=>{const rows=csvTestParse(text);if(!rows.length){alert("CSVを読み込めませんでした");return}csvTestFiles[type]={name:f.name,rows};csvTestFiles.result=null;toast((type==="bank"?"銀行":"PayPay")+"CSVを読み込みました（MY LIFEには登録していません）");render()}).catch(()=>alert("CSVの読み込みに失敗しました"))}
function clearCsvTest(type){csvTestFiles[type]=null;csvTestFiles.result=null;toast("読み込んだCSVを画面から消しました");render()}
function clearImageAudit(type){imageAudit[type]=null;imageAudit.candidates=[];imageAudit.busy=false;imageAudit.status="";toast("読み込んだ画像を画面から消しました");render()}
function csvTestSummary(type){const pack=csvTestFiles[type];if(!pack)return "";const rows=pack.rows;const dateKey=type==="bank"?"日付":"取引日";const dates=rows.map(r=>r[dateKey]).filter(Boolean).sort();const out=rows.reduce((s,r)=>s+csvTestNum(r["出金金額"]),0);const inc=rows.reduce((s,r)=>s+csvTestNum(r["入金金額"]),0);const dup=rows.length-new Set(rows.map(r=>JSON.stringify(r))).size;let extra="";
 if(type==="bank"&&rows.every(r=>r["残高"]!==undefined)){let bad=0;for(let i=0;i<rows.length-1;i++){const cur=csvTestNum(rows[i]["残高"]),older=csvTestNum(rows[i+1]["残高"]);if(cur!==older+csvTestNum(rows[i]["入金金額"])-csvTestNum(rows[i]["出金金額"]))bad++}extra="／残高連続性："+(bad?bad+"件不一致":"一致")}
 if(type==="paypay"){const charge=rows.filter(r=>r["取引内容"]==="チャージ").reduce((s,r)=>s+csvTestNum(r["入金金額"]),0);const send=rows.filter(r=>r["取引内容"]==="送った金額").reduce((s,r)=>s+csvTestNum(r["出金金額"]),0);extra="／チャージ "+yen(charge)+"／送金 "+yen(send)}
 return '<div class="csvtest-result"><b>'+esc(pack.name)+'</b><br>'+rows.length+'件／期間 '+esc(dates[dates.length-1]||"不明")+'〜'+esc(dates[0]||"不明")+'<br>入金 '+yen(inc)+'／出金 '+yen(out)+'／差引 '+yen(inc-out)+'<br>重複候補 '+dup+'件'+extra+'</div>'}
function csvTestHTML(){let h='<details class="acc"><summary>CSV照合テスト（本番データには登録しない）</summary><div class="inner">';h+='<p class="muted">銀行CSVとPayPay CSVを読み込み、件数・入出金・重複候補・残高の連続性を確認します。読み込んだ内容はMY LIFEの口座・IndexedDB・バックアップには保存しません。</p>';
 h+='<label class="field"><span>銀行CSV</span><input type="file" accept=".csv,text/csv" onchange="csvTestRead(this,\'bank\')"></label><label class="field"><span>PayPay CSV</span><input type="file" accept=".csv,text/csv" onchange="csvTestRead(this,\'paypay\')"></label>';
 if(csvTestFiles.bank)h+=csvTestSummary("bank")+'<button type="button" class="btn full" onclick="clearCsvTest(\'bank\')">銀行CSVを消す</button>';if(csvTestFiles.paypay)h+=csvTestSummary("paypay")+'<button type="button" class="btn full" onclick="clearCsvTest(\'paypay\')">PayPay CSVを消す</button>';
 if(csvTestFiles.bank&&csvTestFiles.paypay)h+='<p class="muted">この結果は照合の参考値です。銀行のPayPay振替とPayPayのチャージを、金額・日付だけで自動結合しません。</p>';
 return h+'</div></details>'}
const imageAudit={bank:null,paypay:null,candidates:[],busy:false,status:""};
function imageAuditLoad(input,type){const f=input&&input.files&&input.files[0];if(!f)return;const reader=new FileReader();reader.onload=()=>{imageAudit[type]={name:f.name,url:reader.result};imageAudit.candidates=[];imageAudit.status="画像を受け取りました。認識準備中です。";render()};reader.readAsDataURL(f)}
function imageAuditEnsureOCR(){return new Promise((resolve,reject)=>{if(window.Tesseract)return resolve();const sc=document.createElement("script");sc.src="https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js";sc.onload=()=>resolve();sc.onerror=()=>reject(new Error("OCRエンジンを読み込めませんでした"));document.head.appendChild(sc)})}
function imageAuditRun(type){const pack=imageAudit[type];if(!pack||imageAudit.busy)return;imageAudit.busy=true;imageAudit.status="画像を認識しています。少しお待ちください。";render();imageAuditEnsureOCR().then(()=>Tesseract.recognize(pack.url,"jpn+eng",{logger:m=>{if(m.status)imageAudit.status=m.status+(m.progress?" "+Math.round(m.progress*100)+"%":"")}})).then(({data})=>{const lines=String(data.text||"").split(/\n/).map(x=>x.trim()).filter(Boolean);const out=[];for(const line of lines){const dm=line.match(/(20\d{2}[\/\-.年]\d{1,2}[\/\-.月]\d{1,2}|\d{1,2}[\/\-.月]\d{1,2})/);const am=[...line.matchAll(/[¥￥]?\s*([0-9０-９][0-9０-９,，]*)\s*円?/g)];if(!dm||!am.length)continue;let ds=dm[1].replace(/[年月]/g,"/").replace(/日/g,"").replace(/\./g,"/");if(/^\d{1,2}[\/\-]/.test(ds))ds=new Date().getFullYear()+"/"+ds;ds=ds.replace(/-/g,"/").replace(/\//g,"-");const amount=Number(am[am.length-1][1].replace(/[０-９]/g,c=>String.fromCharCode(c.charCodeAt(0)-65248)).replace(/[，,]/g,""));if(!amount)continue;const lower=line.toLowerCase();const kind=type==="paypay"&&(lower.includes("受け取")||lower.includes("入金"))?"income":type==="bank"&&(lower.includes("paypay")||lower.includes("フリカエ"))?"transfer":"expense";out.push({date:ds,amount,kind,memo:line,source:type})}imageAudit.candidates=out;imageAudit.busy=false;imageAudit.status="画像を確認しました。候補を確認してください。";render()}).catch(e=>{imageAudit.busy=false;imageAudit.status="認識できませんでした。画像を確認するか手入力してください。";render()})}
function isDuplicateTx(rec){return alive(data.transactions).some(t=>t.date===rec.date&&Number(t.amount)===Number(rec.amount)&&t.accountId===rec.accountId&&t.type===rec.type)}
function imageAuditAdd(i){const c=imageAudit.candidates[i];if(!c)return;const date=document.getElementById("ia-date-"+i)?.value||c.date;const amount=parseAmt(document.getElementById("ia-amt-"+i)?.value||c.amount);const kind=document.getElementById("ia-kind-"+i)?.value||c.kind;const source=c.source;if(!amount||amount<0){alert("金額を確認してください");return}const sourceId=source==="bank"?"bank":"paypay";let rec;if(kind==="transfer"){rec={type:"transfer",date,amount,categoryId:"",accountId:source==="bank"?"bank":"paypay",toAccountId:source==="bank"?"paypay":"bank",memo:c.memo||"画像確認による振替",split:null,deletedAt:null}}else{rec={type:kind,date,amount,categoryId:kind==="income"?(data.incomeCats[0]?.id||""):(data.expenseCats[0]?.id||""),accountId:source==="bank"?"bank":"paypay",toAccountId:"",memo:c.memo||"画像確認による取引",split:null,deletedAt:null}};if(!validateTxBalance(rec,"",{ctx:"image"}))return;const exists=isDuplicateTx(rec);if(exists){alert("同じ日付・金額・口座・種別の取引が既にあります。二重登録を防止しました。");return}data.transactions.push({id:uid(),...rec});save();imageAudit.candidates.splice(i,1);imageAudit.status="MY LIFEへ反映しました。";toast("画像確認の取引を登録しました");render()}
function imageAuditHTML(){let h='<details class="acc"><summary>画像で確認（CSV不要・MY LIFE内照合）</summary><div class="inner"><p class="muted">銀行・PayPayのスクリーンショットを選び、MY LIFEにない取引だけ候補表示します。画像は一時利用で保存せず、登録前に必ず確認します。</p>';h+='<label class="field"><span>銀行のスクリーンショット</span><input type="file" accept="image/*" onchange="imageAuditLoad(this,\'bank\')"></label>';h+=imageAudit.bank?'<img class="image-audit-preview" src="'+imageAudit.bank.url+'" alt="銀行画像プレビュー"><button type="button" class="btn full" onclick="clearImageAudit(\'bank\')">銀行画像を消す</button>':'';h+='<label class="field"><span>PayPayのスクリーンショット</span><input type="file" accept="image/*" onchange="imageAuditLoad(this,\'paypay\')"></label>';h+=imageAudit.paypay?'<img class="image-audit-preview" src="'+imageAudit.paypay.url+'" alt="PayPay画像プレビュー"><button type="button" class="btn full" onclick="clearImageAudit(\'paypay\')">PayPay画像を消す</button>':'';if(imageAudit.bank)h+='<button class="btn full" onclick="imageAuditRun(\'bank\')">銀行画像を認識</button>';if(imageAudit.paypay)h+='<button class="btn full" onclick="imageAuditRun(\'paypay\')">PayPay画像を認識</button>';if(imageAudit.status)h+='<p class="csvtest-result">'+esc(imageAudit.status)+'</p>';if(imageAudit.candidates.length){h+='<p class="muted">認識候補 '+imageAudit.candidates.length+'件。内容を確認してから登録してください。</p>';h+=imageAudit.candidates.map((c,i)=>'<div class="csvtest-result"><label class="field"><span>日付</span><input type="date" id="ia-date-'+i+'" value="'+esc(c.date)+'"></label><label class="field"><span>金額</span><input type="number" id="ia-amt-'+i+'" value="'+c.amount+'"></label><label class="field"><span>種別</span><select id="ia-kind-'+i+'"><option value="expense"'+(c.kind==="expense"?" selected":"")+'>支出</option><option value="income"'+(c.kind==="income"?" selected":"")+'>収入</option><option value="transfer"'+(c.kind==="transfer"?" selected":"")+'>振替</option></select></label><small>'+esc(c.memo)+'</small><button class="btn primary full" onclick="imageAuditAdd('+i+')">確認してMY LIFEへ反映</button></div>').join("")}return h+'</div></details>'}

function plusSettingsHTML(){
 const st=plusStyle();
 let h='<div class="card"><p class="title-18-strong">＋ボタン</p><p class="muted">プレビュー</p><div class="preview-center"><button type="button" class="todo-addbtn" aria-label="プレビュー">＋</button></div>';
 if(st.bg===st.fg)h+='<p class="muted">背景と＋が同じ色で見えなくなっています</p>';
 h+='<p class="muted">背景色</p><select onchange="setPlusStyle(\'plusBg\',this.value)">'+[["#0a84ff","青"],["#30d158","緑"],["#ff9500","オレンジ"],["#af52de","紫"],["#ffffff","白"]].map(([v,n])=>'<option value="'+v+'"'+(st.bg===v?" selected":"")+">"+n+"</option>").join("")+"</select>";
 h+='<p class="muted">＋の色</p><select onchange="setPlusStyle(\'plusFg\',this.value)">'+[["#ffffff","白"],["#0a84ff","青"],["#000000","黒"]].map(([v,n])=>'<option value="'+v+'"'+(st.fg===v?" selected":"")+">"+n+"</option>").join("")+"</select>";
 h+='<p class="muted">大きさ</p><select onchange="setPlusStyle(\'plusSize\',this.value)">'+[[48,"小さい"],[60,"普通"],[72,"大きい"]].map(([v,n])=>'<option value="'+v+'"'+(st.size===v?" selected":"")+">"+n+"</option>").join("")+"</select>";
 h+='<p class="muted">濃さ</p><select onchange="setPlusStyle(\'plusOpacity\',this.value)">'+[[0.5,"薄い"],[0.75,"普通"],[1,"濃い"]].map(([v,n])=>'<option value="'+v+'"'+(st.opacity===v?" selected":"")+">"+n+"</option>").join("")+"</select>";
 return h+'</div>';
}
function backSettingsHTML(){
 const st=backStyle();
 let h='<div class="card"><p class="title-18-strong">戻る浮遊ボタン</p><p class="muted">プレビュー</p><div class="preview-center"><button type="button" class="back-fab back-fab-static" aria-label="プレビュー">←</button></div>';
 if(st.bg===st.fg)h+='<p class="muted">背景と←が同じ色で見えなくなっています</p>';
 h+='<p class="muted">背景色</p><select onchange="setBackStyle(\'backBg\',this.value)">'+[["#ffffff","白"],["#0a84ff","青"],["#30d158","緑"],["#ff9500","オレンジ"]].map(([v,n])=>'<option value="'+v+'"'+(st.bg===v?" selected":"")+">"+n+"</option>").join("")+"</select>";
 h+='<p class="muted">←の色</p><select onchange="setBackStyle(\'backFg\',this.value)">'+[["#000000","黒"],["#ffffff","白"],["#0a84ff","青"]].map(([v,n])=>'<option value="'+v+'"'+(st.fg===v?" selected":"")+">"+n+"</option>").join("")+"</select>";
 h+='<p class="muted">大きさ</p><select onchange="setBackStyle(\'backSize\',this.value)">'+[[36,"小さい"],[44,"普通"],[56,"大きい"]].map(([v,n])=>'<option value="'+v+'"'+(st.size===v?" selected":"")+">"+n+"</option>").join("")+"</select>";
 h+='<p class="muted">濃さ</p><select onchange="setBackStyle(\'backOpacity\',this.value)">'+[[0.5,"薄い"],[0.75,"普通"],[1,"濃い"]].map(([v,n])=>'<option value="'+v+'"'+(st.opacity===v?" selected":"")+">"+n+"</option>").join("")+"</select>";
 return h+'</div>';
}
function buttonSettingsHTML(){
 return '<div class="btns"><button type="button" class="btn" onclick="ui.buttonPage=false;render()">‹ 戻る</button></div>'+plusSettingsHTML()+backSettingsHTML();
}
const NOTIFY_CATS=[["schedule","予定"],["meal","食事"],["water","水"],["weight","体重"],["exercise","運動"],["money","お金"],["memo","メモ"],["contacts","連絡帳"]];
function notifyPrefs(){if(!data.notify)data.notify={};["schedule","meal","water","weight","exercise","money","memo","contacts"].forEach(k=>{if(data.notify[k]===undefined)data.notify[k]=true});return data.notify}
function setNotifyPref(id,on){notifyPrefs()[id]=!!on;save();render();if(id==="schedule")syncAllScheduleNotify();if(id==="water")syncWaterNotify();if(id==="weight"||id==="meal"||id==="exercise"||id==="memo"||id==="contacts")syncDailyNotify();if(id==="money")syncMoneyNotify()}
async function syncAllScheduleNotify(){for(const x of (data.schedules||[]))if(!x.deletedAt||(x.notifyIds||[]).length)await syncScheduleNotify(x)}
async function requestNotifyPermission(btn){
 if(window._notifyBusy)return;window._notifyBusy=true;
 if(btn){btn.disabled=true;btn.textContent="登録し直しています…"}
 try{
  let _perm="";
  if(window.OneSignal&&OneSignal.Notifications){const _r=await OneSignal.Notifications.requestPermission();_perm=_r===true?"granted":(("Notification" in window)?Notification.permission:"");try{await OneSignal.User.PushSubscription.optIn()}catch(e2){}}
  else if("Notification" in window){_perm=await Notification.requestPermission()}
  if(_perm==="denied"){toast("通知が許可されていません。設定で許可してください");window._notifyBusy=false;render();return}
  for(const x of alive(data.schedules))await syncScheduleNotify(x);
  await syncWaterNotify();await syncDailyNotify();await syncMoneyNotify();
  toast("通知を登録し直しました");
 }catch(e){toast("通知の許可でエラーになりました")}
 window._notifyBusy=false;render();
}
async function autoNotifyOnLaunch(){
 try{
  if(window._notifyBusy)return;
  if(!("Notification" in window)||Notification.permission!=="granted")return;
  if(!data.notifyKey){try{data.notifyKey=localStorage.getItem("mylife-notify-key")||""}catch(e){}}
  if(!data.notifyKey)return;
  if(typeof navigator!=="undefined"&&navigator.onLine===false)return;
  try{if(localStorage.getItem(KEY+"-notify-auto")===today())return}catch(e){}
  window._notifyBusy=true;
  if(window.OneSignal&&OneSignal.User&&OneSignal.User.PushSubscription){try{await OneSignal.User.PushSubscription.optIn()}catch(e){}}
  for(const x of alive(data.schedules))await syncScheduleNotify(x);
  await syncWaterNotify();await syncDailyNotify();await syncMoneyNotify();
  try{localStorage.setItem(KEY+"-notify-auto",today())}catch(e){}
 }catch(e){}
 window._notifyBusy=false;
}
setTimeout(autoNotifyOnLaunch,4000);
/* 鍵の保存: 保存済みと違う値（空欄含む）は確認ダイアログでOKした時だけ上書き・消去する。
   キャンセル時はrenderせず、貼った鍵を入力欄に残す。 */
function saveKeyField(inputId,field,lsKey,label,after){
 const el=$(inputId);if(!el)return;
 const next=el.value.trim(),cur=(data[field]||"").trim();
 if(cur&&next!==cur){
  const msg=next?"保存済みの"+label+"を新しい鍵に上書きしますか？":"保存済みの"+label+"を消しますか？";
  if(!cfm(msg,()=>saveKeyField(inputId,field,lsKey,label,after)))return;
 }
 data[field]=next;
 try{if(next)localStorage.setItem(lsKey,next);else localStorage.removeItem(lsKey)}catch(e){}
 save();if(after)after(next);
 toast(next?"鍵を保存しました":cur?"鍵を消しました":"鍵が入っていません");render();
}
function clearKeyField(field,lsKey,label){
 if(!(data[field]||"").trim()){toast("保存済みの鍵はありません");return}
 if(!cfm("保存済みの"+label+"を消しますか？",()=>clearKeyField(field,lsKey,label)))return;
 data[field]="";try{localStorage.removeItem(lsKey)}catch(e){}save();toast("鍵を消しました");render();
}
function saveNotifyKey(){saveKeyField("notify-key","notifyKey","mylife-notify-key","予定の自動通知の鍵",v=>{if(v){syncAllScheduleNotify();syncWaterNotify();syncDailyNotify();syncMoneyNotify()}})}
function clearNotifyKey(){clearKeyField("notifyKey","mylife-notify-key","予定の自動通知の鍵")}
async function osApi(method,path,payload){
 if(!data.notifyKey){try{data.notifyKey=localStorage.getItem("mylife-notify-key")||""}catch(e){}}const key=(data.notifyKey||"").trim();if(!key)return null;
 const auth=key.startsWith("Key ")?key:"Key "+key;
 const r=await fetch("https://api.onesignal.com"+path,{method,headers:{"Content-Type":"application/json","Authorization":auth},body:payload?JSON.stringify(payload):undefined});
 if(!r.ok)return null;
 return r.json().catch(()=>null);
}
/* 通知同期は直列化する。並行実行すると古い予約の削除と新規予約が交錯して二重予約になり、
   予約IDも上書きされて消せなくなるため。 */
let _notifyQueue=Promise.resolve();
function notifyQueued(fn){const run=_notifyQueue.then(fn,fn);_notifyQueue=run.catch(()=>{});return run}
function syncScheduleNotify(s){return notifyQueued(()=>syncScheduleNotifyInner(s))}
async function cancelNotifyIds(ids){
 const failed=[];
 for(const id of (ids||[])){
  try{await osApi("DELETE","/notifications/"+id+"?app_id=946d77b9-5ad9-4314-823c-bd677681be8a")}
  catch(e){failed.push(id)} /* 通信失敗分はIDを残し、次回同期で消し直す */
 }
 return failed;
}
async function syncScheduleNotifyInner(s){
 if(!data.notifyKey){try{data.notifyKey=localStorage.getItem("mylife-notify-key")||""}catch(e){}}if(!s||!data.notifyKey)return;
 const old=s.notifyIds||[];s.notifyIds=[];
 s.notifyIds.push(...await cancelNotifyIds(old));
 /* OFF・削除済みでも、既存の予約は上で消してから終わる */
 if(s.deletedAt||notifyPrefs().schedule===false){save();return}
 const _np=notifyPrefs();
 const now=Date.now(),horizon=now+8*86400e3;
 /* 繰り返しは直近7日分の回を予約する（起動時の再同期で先へ延びる）。完了した回は除く */
 const dates=[];let d=nextOccurrence(s,addDays(today(),-1));
 for(let i=0;i<40&&d;i++){
  if(new Date(d+"T00:00:00+09:00").getTime()>horizon)break;
  if(!(s.doneDates||[]).includes(d))dates.push(d);
  if(!s.repeat||s.repeat==="none")break;
  d=stepOccurrence(s,d);
 }
 for(const date of dates){
  const base=new Date(date+"T"+(s.time||"09:00")+":00+09:00");
  const prev=new Date(date+"T20:00:00+09:00");prev.setDate(prev.getDate()-1);
  const points=[[_np.schedPrev!==false?prev:null,"明日 "+(s.time||"")+" "+s.title],[_np.sched60!==false?new Date(base-3600e3):null,"1時間後 "+s.title],[_np.sched30!==false?new Date(base-1800e3):null,"30分後 "+s.title],[_np.sched10!==false?new Date(base-600e3):null,"10分後 "+s.title]].filter(x=>x[0]);
  for(const [when,text] of points){
   if(when.getTime()<=now||when.getTime()>horizon)continue;
   try{
    const r=await osApi("POST","/notifications",{app_id:"946d77b9-5ad9-4314-823c-bd677681be8a",included_segments:["All"],headings:{en:"MY LIFE",ja:"MY LIFE"},contents:{en:text,ja:text},isAnyWeb:true,url:"https://mylifefreenow-web.github.io/my-app/",chrome_web_icon:"https://mylifefreenow-web.github.io/my-app/icon-m-180.png",chrome_web_badge:"https://mylifefreenow-web.github.io/my-app/icon-m-180.png",send_after:when.toISOString()});
    if(r&&r.id)s.notifyIds.push(r.id);
   }catch(e){}
  }
 }
 save();
}
function syncWaterNotify(){return notifyQueued(()=>syncWaterNotifyInner())}
async function syncWaterNotifyInner(){
 if(!data.notifyKey){try{data.notifyKey=localStorage.getItem("mylife-notify-key")||""}catch(e){}}
 if(!data.notifyKey)return;
 const old=data.waterNotifyIds||[];data.waterNotifyIds=[];
 data.waterNotifyIds.push(...await cancelNotifyIds(old));
 if(notifyPrefs().water){const now=Date.now();
  const _ws=notifyPrefs().waterStart??9,_we=notifyPrefs().waterEnd??21,_wi=notifyPrefs().waterEvery??2;for(let d=0;d<7;d++)for(let hh=_ws;hh<=_we;hh+=_wi){
   const when=new Date();when.setDate(when.getDate()+d);when.setHours(hh,0,0,0);
   if(when.getTime()<=now)continue;
   try{const r=await osApi("POST","/notifications",{app_id:"946d77b9-5ad9-4314-823c-bd677681be8a",included_segments:["All"],headings:{en:"MY LIFE",ja:"MY LIFE"},contents:{en:"水を飲もう",ja:"水を飲もう"},isAnyWeb:true,url:"https://mylifefreenow-web.github.io/my-app/",send_after:when.toISOString()});
   if(r&&r.id)data.waterNotifyIds.push(r.id)}catch(e){}
  }}
 save();
}
function syncDailyNotify(){return notifyQueued(()=>syncDailyNotifyInner())}
async function syncDailyNotifyInner(){
 if(!data.notifyKey){try{data.notifyKey=localStorage.getItem("mylife-notify-key")||""}catch(e){}}
 if(!data.notifyKey)return;
 const old=data.dailyNotifyIds||[];data.dailyNotifyIds=[];
 data.dailyNotifyIds.push(...await cancelNotifyIds(old));
 const now=Date.now(),pts=[];
 if(notifyPrefs().weight)pts.push([notifyPrefs().weightHour??9,"体重を記録しよう"]);
 if(notifyPrefs().meal){pts.push([notifyPrefs().mealHour0??8,"食事を記録しよう"]);pts.push([notifyPrefs().mealHour1??12,"食事を記録しよう"]);pts.push([notifyPrefs().mealHour2??18,"食事を記録しよう"])}
 if(notifyPrefs().exercise)pts.push([notifyPrefs().exerciseHour??17,"運動を記録しよう"]);
 if(notifyPrefs().memo&&notifyPrefs().memoPrev!==false)pts.push([notifyPrefs().memoHour??20,"メモを見直そう"]);
 if(notifyPrefs().contacts)pts.push([notifyPrefs().contactsHour??19,"連絡帳を見直そう"]);
 for(let d=0;d<7;d++)for(const [hh,text] of pts){
  const when=new Date();when.setDate(when.getDate()+d);when.setHours(hh,0,0,0);
  if(when.getTime()<=now)continue;
  try{const r=await osApi("POST","/notifications",{app_id:"946d77b9-5ad9-4314-823c-bd677681be8a",included_segments:["All"],headings:{en:"MY LIFE",ja:"MY LIFE"},contents:{en:text,ja:text},isAnyWeb:true,url:"https://mylifefreenow-web.github.io/my-app/",send_after:when.toISOString()});
  if(r&&r.id)data.dailyNotifyIds.push(r.id)}catch(e){}
 }
 save();
}
function syncMoneyNotify(){return notifyQueued(()=>syncMoneyNotifyInner())}
async function syncMoneyNotifyInner(){
 if(!data.notifyKey){try{data.notifyKey=localStorage.getItem("mylife-notify-key")||""}catch(e){}}
 if(!data.notifyKey)return;
 const old=data.moneyNotifyIds||[];data.moneyNotifyIds=[];
 data.moneyNotifyIds.push(...await cancelNotifyIds(old));
 if(!notifyPrefs().money){save();return}
 const now=Date.now();
 for(const d of (data.debits||[])){
  for(let m=0;m<2;m++){
   const base=new Date();base.setMonth(base.getMonth()+m);
   const ym=base.getFullYear()+"-"+String(base.getMonth()+1).padStart(2,"0");
   const ds=debitDateInMonth(d,ym);const when=new Date(ds+"T20:00:00");when.setDate(when.getDate()-1);
   if(when.getTime()<=now)continue;
   const text="明日 "+(d.name||"引き落とし")+(d.amount?" "+num(d.amount)+"円":"");
   try{const r=await osApi("POST","/notifications",{app_id:"946d77b9-5ad9-4314-823c-bd677681be8a",included_segments:["All"],headings:{en:"MY LIFE",ja:"MY LIFE"},contents:{en:text,ja:text},isAnyWeb:true,url:"https://mylifefreenow-web.github.io/my-app/",send_after:when.toISOString()});
   if(r&&r.id)data.moneyNotifyIds.push(r.id)}catch(e){}
  }
 }
 save();
}
/* 買い物メモ連携: 非公開repo my-data の link/queue.json と link/balances.json */
function saveLinkKey(){saveKeyField("link-key","linkKey","mylife-link-key","連携の鍵")}
function clearLinkKey(){clearKeyField("linkKey","mylife-link-key","連携の鍵")}
async function ghLink(method,path,obj){
 if(!data.linkKey){try{data.linkKey=localStorage.getItem("mylife-link-key")||""}catch(e){}}const key=(data.linkKey||"").trim();if(!key)return null;
 const r=await fetch("https://api.github.com/repos/mylifefreenow-web/my-data/contents/"+path,{method,headers:{Authorization:"Bearer "+key,Accept:"application/vnd.github+json","Content-Type":"application/json"},body:obj?JSON.stringify(obj):undefined});
 if(r.status===404)return{missing:true};
 const j=await r.json().catch(()=>null);if(!r.ok)throw new Error((j&&j.message)||r.status);return j;
}
function b64enc(t){return btoa(unescape(encodeURIComponent(t)))}
function b64dec(t){return decodeURIComponent(escape(atob(String(t||"").replace(/\n/g,""))))}
async function ghGetJSON(path){const j=await ghLink("GET",path);if(!j||j.missing)return{data:null,sha:null};return{data:JSON.parse(b64dec(j.content)),sha:j.sha}}
async function ghPutJSON(path,obj,sha,msg){const body={message:msg,content:b64enc(JSON.stringify(obj,null,2))};if(sha)body.sha=sha;return ghLink("PUT",path,body)}
async function testLink(){try{const j=await ghLink("GET","link/queue.json");toast(j?"接続できました":"鍵がありません")}catch(e){toast("接続できません: "+e.message)}}
let _linkBalTimer=null;
function scheduleLinkBalances(){if(!data||!data.linkKey)return;clearTimeout(_linkBalTimer);_linkBalTimer=setTimeout(()=>{writeLinkBalances().catch(()=>{})},4000)}
async function writeLinkBalances(){
 if(!data.linkKey)return;
 const balances={};for(const a of data.accounts.filter(a=>!a.archived))balances[a.id]=balanceOf(a.id);
 const cur=await ghGetJSON("link/balances.json");
 await ghPutJSON("link/balances.json",{updatedAt:new Date().toISOString(),balances},cur.sha,"balances");
}
let _linkImporting=false;
async function importShoppingQueue(manual){
 if(!data.linkKey||_linkImporting)return;_linkImporting=true;
 try{
  const q=await ghGetJSON("link/queue.json");
  const list=Array.isArray(q.data)?q.data:[];
  if(!list.length){if(manual)toast("取り込む買い物はありません");await writeLinkBalances();return}
  const keep=[];let done=0;const reasons=[];
  for(const b of list){
   if(!b||typeof b!=="object"||Array.isArray(b)||typeof b.batchId!=="string"||!b.batchId.trim()){keep.push(b);reasons.push("買い物データの形式が不正です");continue}
   if(alive(data.transactions).some(t=>t.source==="shopping-memo"&&t.sourceId===b.batchId))continue;
   const acc=data.accounts.find(a=>a.id===b.payment&&!a.archived);
   if(!acc){keep.push(b);reasons.push("口座が見つかりません: "+b.payment);continue}
   if(!Array.isArray(b.recs)||!b.recs.length){keep.push(b);reasons.push("買い物の明細がありません");continue}
   const dm=/^(\d{4})-(\d{2})-(\d{2})$/.exec(typeof b.date==="string"?b.date:"");
   const dt=dm?new Date(Date.UTC(+dm[1],+dm[2]-1,+dm[3])):null;
   if(!dt||dt.getUTCFullYear()!==+dm[1]||dt.getUTCMonth()!==+dm[2]-1||dt.getUTCDate()!==+dm[3]){keep.push(b);reasons.push("日付が不正です");continue}
   const recs=[];let bad="";
   for(const r of b.recs){
    if(!r||typeof r!=="object"){bad="買い物の明細が不正です";break}
    const cat=data.expenseCats.find(c=>c.name===r.catName&&!c.archived);
    if(!cat){bad="カテゴリが見つかりません: "+(typeof r.catName==="string"?r.catName:"");break}
    const amt=typeof r.amount==="number"?r.amount:(typeof r.amount==="string"&&/^\d+$/.test(r.amount.trim())?Number(r.amount.trim()):NaN);
    if(!Number.isInteger(amt)||amt<=0){bad="金額が不正です"+(typeof r.amount==="number"||typeof r.amount==="string"?": "+r.amount:"");break}
    recs.push({id:uid(),type:"expense",date:b.date,amount:amt,categoryId:cat.id,accountId:b.payment,toAccountId:"",memo:typeof r.memo==="string"?r.memo:"",split:null,deletedAt:null,source:"shopping-memo",sourceId:b.batchId});
   }
   if(bad){keep.push(b);reasons.push(bad);continue}
   const total=recs.reduce((x,r)=>x+r.amount,0);
   if(b.payment!=="credit"&&balanceOf(b.payment)<total){keep.push(b);reasons.push(acc.name+"の残高が足りません");continue}
   data.transactions.push(...recs);done++;
  }
  if(done){save();toast("買い物メモから"+done+"件取り込みました");render()}
  if(keep.length!==list.length)await ghPutJSON("link/queue.json",keep,q.sha,"imported");
  if(reasons.length)toast("取り込めない分があります: "+reasons[0]);
  else if(manual&&!done)toast("取り込む買い物はありません");
  await writeLinkBalances();
 }catch(e){if(manual)toast("連携エラー: "+e.message)}
 finally{_linkImporting=false}
}
setTimeout(()=>{try{importShoppingQueue(false)}catch(e){}},3000);
/* my-data自動フルバックアップ: 非公開repo my-data の backup/mylife/latest.json へ上書き保存する。
   過去分はGitHub側の履歴に残る。鍵は端末内だけに保存し、バックアップ本体には含めない。
   鍵が未設定の端末では期限判定・自動送信・手動送信・復元のいずれも動かない。
   この端末に連携の鍵を保存した人だけが使える。失敗しても本体データは壊さない。 */
const CLOUD_BACKUP_PATH="backup/mylife/latest.json";
/* 周期は data.cloudBackupCycleDays（1=毎日/3=3日ごと/7=毎週/0=手動のみ、既定1）、
   時刻は data.cloudBackupHour（0〜23時、既定9時）。設定はバックアップにも含まれる */
function cloudBackupCycleDays(){const v=Number(data.cloudBackupCycleDays);return [0,1,3,7].includes(v)?v:1}
function cloudBackupHour(){const v=Number(data.cloudBackupHour);return Number.isInteger(v)&&v>=0&&v<=23?v:9}
function cloudBackupBytes(text){try{return new TextEncoder().encode(text).length}catch(e){return unescape(encodeURIComponent(text)).length}}
function cloudBackupSizeLabel(bytes){const n=Number(bytes);if(!isFinite(n)||n<=0)return"";if(n<1024)return Math.round(n)+"B";if(n<1024*1024)return"約"+Math.round(n/1024)+"KB";return"約"+(n/1024/1024).toFixed(1)+"MB"}
let _cloudBackupBusy=false;
function cloudBackupKey(){if(!data.linkKey){try{data.linkKey=localStorage.getItem("mylife-link-key")||""}catch(e){}}return (data.linkKey||"").trim()}
function cloudBackupDue(now){
 if(!cloudBackupKey())return false; /* 鍵が未設定の端末では期限にならない */
 const cycle=cloudBackupCycleDays();if(!cycle)return false;
 const t=new Date(now||Date.now());const hour=cloudBackupHour();
 const last=Date.parse(data.lastCloudBackupAt||"");
 if(!last||isNaN(last)){const at=new Date(t);at.setHours(hour,0,0,0);return t>=at}
 const next=new Date(last);next.setDate(next.getDate()+cycle);next.setHours(hour,0,0,0);
 return t>=next;
}
function setCloudBackupCycle(v){if(!cloudBackupKey()){toast("連携の鍵が未設定のため自動バックアップは動きません");render();return}data.cloudBackupCycleDays=[0,1,3,7].includes(Number(v))?Number(v):1;save();toast(data.cloudBackupCycleDays?"自動バックアップの周期を保存しました":"自動バックアップは手動のみにしました");render();if(cloudBackupKey()&&cloudBackupDue())cloudBackupNow(false)}
function setCloudBackupHour(v){if(!cloudBackupKey()){toast("連携の鍵が未設定のため自動バックアップは動きません");render();return}const n=Number(v);data.cloudBackupHour=Number.isInteger(n)&&n>=0&&n<=23?n:9;save();toast("自動バックアップの時刻を保存しました");render();if(cloudBackupKey()&&cloudBackupDue())cloudBackupNow(false)}
async function cloudBackupNow(manual){
 if(_cloudBackupBusy)return false;
 if(window.__TEMP_MODE||window.__LOAD_FAILED){if(manual)toast("この表示ではバックアップできません");return false}
 const key=cloudBackupKey();
 if(!key){if(manual)toast("連携の鍵が未設定のため自動バックアップは動きません。バックアップと復元ページの「連携の鍵」で保存してください");return false}
 _cloudBackupBusy=true;
 try{
  const text=backupJSON();const bytes=cloudBackupBytes(text);
  if(text.includes(key))throw new Error("鍵が含まれているため中止しました");
  const put=async()=>{const cur=await ghLink("GET",CLOUD_BACKUP_PATH);const body={message:"MY LIFE backup "+new Date().toISOString(),content:b64enc(text)};if(cur&&!cur.missing&&cur.sha)body.sha=cur.sha;return ghLink("PUT",CLOUD_BACKUP_PATH,body)};
  try{await put()}catch(e){await put()} /* sha競合などの時は取り直して1回だけ再試行 */
  data.lastCloudBackupAt=new Date().toISOString();data.lastBackupAt=data.lastCloudBackupAt;data.lastCloudBackupBytes=bytes;save();
  toast("my-dataへバックアップしました（"+cloudBackupSizeLabel(bytes)+"）");
  if(manual)render()
  return true;
 }catch(e){
  try{localStorage.setItem("mylife-cloud-backup-error",new Date().toISOString()+" "+(e&&e.message||e))}catch(_){}
  if(manual)toast("バックアップできませんでした: "+(e&&e.message||e));
  return false;
 }finally{_cloudBackupBusy=false}
}
async function cloudRestore(){
 if(_cloudBackupBusy)return;
 if(!cloudBackupKey()){toast("連携の鍵が未設定のためmy-dataから復元できません。バックアップと復元ページの「連携の鍵」で保存してください");return}
 _cloudBackupBusy=true;
 try{
  const j=await ghLink("GET",CLOUD_BACKUP_PATH);
  if(!j||j.missing){toast("my-dataにバックアップがありません");return}
  const text=b64dec(j.content);
  _cloudBackupBusy=false;
  await applyImport(text); /* 件数・照合番号の検査と確認は通常の復元経路を通す */
 }catch(e){toast("復元できませんでした: "+(e&&e.message||e))}
 finally{_cloudBackupBusy=false}
}
function linkKeyHTML(){
 try{if(!data.linkKey)data.linkKey=localStorage.getItem("mylife-link-key")||""}catch(e){}
 return '<div class="card"><h3>連携の鍵</h3>'
 +'<p class="muted">買い物メモ・my-data自動バックアップ用（スマホの中だけ）。保存済みの鍵は、確認してから上書き・消去できます。</p>'
 +'<div class="row key-row"><input id="link-key" aria-label="連携キー" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" class="secret-input" placeholder="github_pat_…" value="'+esc(data.linkKey||"")+'"><button type="button" class="btn" onclick="saveLinkKey()">保存</button>'+(data.linkKey?'<button type="button" class="btn danger" onclick="clearLinkKey()">消す</button>':"")+'</div>'
 +'<button type="button" class="btn full u-mt10" onclick="testLink()">接続テスト</button><button type="button" class="btn full u-mt8" onclick="importShoppingQueue(true)">買い物を取り込む</button></div>';
}
function cloudBackupHTML(){
 const last=data.lastCloudBackupAt?dateTimeLabel(data.lastCloudBackupAt):"まだありません";
 const sizeLabel=cloudBackupSizeLabel(data.lastCloudBackupBytes);const lastLine="最終送信："+last+(sizeLabel?"（"+sizeLabel+"）":"");
 const hasKey=!!cloudBackupKey();
 if(!hasKey)return '<p class="muted u-mt12">my-data自動バックアップは鍵が未設定のため動きません（この端末に連携の鍵を保存した人だけが使えます。下の「連携の鍵」で保存してください）<br>'+esc(lastLine)+'</p>';
 const cycle=cloudBackupCycleDays(),hour=cloudBackupHour();
 const cycleOpt=(v,label)=>'<option value="'+v+'"'+(cycle===v?' selected':'')+'>'+label+'</option>';
 let hourOpts="";for(let i=0;i<24;i++)hourOpts+='<option value="'+i+'"'+(hour===i?' selected':'')+'>'+i+'時</option>';
 return '<p class="muted u-mt12">my-data自動バックアップ（この端末に保存した鍵で、非公開リポジトリへ選んだ周期と時刻に自動で送ります。鍵は端末の中だけです）<br>'+esc(lastLine)+'</p>'
 +'<div class="row"><label class="field grow"><span>周期</span><select aria-label="自動バックアップの周期" onchange="setCloudBackupCycle(this.value)">'+cycleOpt(1,"毎日")+cycleOpt(3,"3日ごと")+cycleOpt(7,"毎週")+cycleOpt(0,"手動のみ")+'</select></label>'
 +'<label class="field grow"><span>時刻</span><select aria-label="自動バックアップの時刻" onchange="setCloudBackupHour(this.value)">'+hourOpts+'</select></label></div>'
 +'<button class="btn full" onclick="cloudBackupNow(true)">my-dataへ今すぐバックアップ</button>'
 +'<button class="btn full" onclick="cloudRestore()">my-dataから復元</button>';
}
setTimeout(()=>{try{if(!ui._auditRunning&&cloudBackupKey()&&cloudBackupDue())cloudBackupNow(false)}catch(e){}},8000);
setInterval(()=>{try{if(!ui._auditRunning&&cloudBackupKey()&&cloudBackupDue())cloudBackupNow(false)}catch(e){}},60000); /* 開いたまま時刻が来ても送る */

function notifySettingsHTML(){
 const p=notifyPrefs();
 const perm=("Notification" in window)?Notification.permission:"unsupported";
 try{if(!data.notifyKey)data.notifyKey=localStorage.getItem("mylife-notify-key")||"";if(!data.linkKey)data.linkKey=localStorage.getItem("mylife-link-key")||""}catch(e){}
 const sw=(on,fn)=>'<label class="switch"><input type="checkbox" '+(on?"checked":"")+' onchange="'+fn+'"><span class="track"></span></label>';
 const row=(name,on,fn)=>'<div class="switchrow switchrow-compact"><span class="flex-1">'+name+'</span>'+sw(on,fn)+'</div>';
 let h='<div class="card card-pad-sm">';
 h+='<p class="muted">いまの許可：'+(perm==="granted"?"許可済み":perm==="denied"?"拒否されています":"まだ許可していません")+'</p>';
 if(perm!=="granted")h+='<button type="button" class="btn primary full" onclick="requestNotifyPermission(this)">通知を許可する</button>';
 NOTIFY_CATS.forEach(([id,name])=>{
  const on=p[id]!==false;
  h+=row(name,on,"setNotifyPref('"+id+"',this.checked)");
  if(!on)return;
  if(id==="schedule")h+=[['schedPrev','前日20時'],['sched60','1時間前'],['sched30','30分前'],['sched10','10分前']].map(([k,n])=>row('　'+n,p[k]!==false,"notifyPrefs()['"+k+"']=this.checked;save();syncAllScheduleNotify();render()")).join('');
  if(id==="memo")h+=row('　毎日',p.memoPrev!==false,"notifyPrefs().memoPrev=this.checked;save();syncDailyNotify();render()")+'<select onchange="notifyPrefs().memoHour=+this.value;save();syncDailyNotify();render()">'+[12,19,20,21].map(x=>'<option value="'+x+'"'+((p.memoHour??20)===x?' selected':'')+'>'+x+'時</option>').join('')+'</select>';
  if(id==="weight")h+='<select onchange="notifyPrefs().weightHour=+this.value;save();syncDailyNotify();render()">'+[7,8,9,10,21].map(x=>'<option value="'+x+'"'+((p.weightHour??9)===x?' selected':'')+'>'+x+'時</option>').join('')+'</select>';
  if(id==="meal")h+='<div class="row"><select onchange="notifyPrefs().mealHour0=+this.value;save();syncDailyNotify();render()">'+[7,8,9].map(x=>'<option value="'+x+'"'+((p.mealHour0??8)===x?' selected':'')+'>朝 '+x+'時</option>').join('')+'</select><select onchange="notifyPrefs().mealHour1=+this.value;save();syncDailyNotify();render()">'+[11,12,13,14].map(x=>'<option value="'+x+'"'+((p.mealHour1??12)===x?' selected':'')+'>昼 '+x+'時</option>').join('')+'</select></div><select onchange="notifyPrefs().mealHour2=+this.value;save();syncDailyNotify();render()">'+[18,19,20].map(x=>'<option value="'+x+'"'+((p.mealHour2??18)===x?' selected':'')+'>夜 '+x+'時</option>').join('')+'</select>';
  if(id==="contacts")h+='<select onchange="notifyPrefs().contactsHour=+this.value;save();syncDailyNotify();render()">'+[12,19,20].map(x=>'<option value="'+x+'"'+((p.contactsHour??19)===x?' selected':'')+'>'+x+'時</option>').join('')+'</select>';
  if(id==="money")h+='<p class="muted">引き落としの前日20時</p>';
  if(id==="exercise")h+='<select onchange="notifyPrefs().exerciseHour=+this.value;save();syncDailyNotify();render()">'+[10,15,17,19].map(x=>'<option value="'+x+'"'+((p.exerciseHour??17)===x?' selected':'')+'>'+x+'時</option>').join('')+'</select>';
  if(id==="water")h+='<div class="row"><select onchange="notifyPrefs().waterStart=+this.value;save();syncWaterNotify();render()">'+[7,8,9,10].map(x=>'<option value="'+x+'"'+((p.waterStart??9)===x?' selected':'')+'>'+x+'時から</option>').join('')+'</select><select onchange="notifyPrefs().waterEnd=+this.value;save();syncWaterNotify();render()">'+[19,20,21,22].map(x=>'<option value="'+x+'"'+((p.waterEnd??21)===x?' selected':'')+'>'+x+'時まで</option>').join('')+'</select></div><select onchange="notifyPrefs().waterEvery=+this.value;save();syncWaterNotify();render()">'+[1,2,3].map(x=>'<option value="'+x+'"'+((p.waterEvery??2)===x?' selected':'')+'>'+x+'時間ごと</option>').join('')+'</select>';
 });
 h+='<details class="acc"><summary>詳細設定（通知の鍵）</summary><div class="inner">';
 h+='<button type="button" class="btn primary full" onclick="requestNotifyPermission(this)">通知を登録し直す</button>';
 h+='<p class="muted">予定の自動通知の鍵（スマホの中だけ）</p><div class="row key-row"><input id="notify-key" aria-label="通知キー" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" class="secret-input" placeholder="os_v2_app_…" value="'+esc(data.notifyKey||"")+'"><button type="button" class="btn" onclick="saveNotifyKey()">保存</button>'+(data.notifyKey?'<button type="button" class="btn danger" onclick="clearNotifyKey()">消す</button>':"")+'</div>';
 h+='</div></details>';
 return h+'</div>';
}
function settingsHTML(){
 let h=headerHTML(ui.buttonPage?"ボタンの設定":ui.notifyPage?"通知設定":ui.profilePage?"プロフィール":"設定");
 if(ui.buttonPage)return h+buttonSettingsHTML();
 if(ui.notifyPage)return h+'<div class="btns"><button type="button" class="btn" onclick="ui.notifyPage=false;render()">‹ 戻る</button></div>'+notifySettingsHTML();
 if(!ui.profilePage)h+='<div class="card"><p class="title-18-strong">モコ（app）<br>'+esc(weeklyResetLabel())+'</p>'
  +'<p class="title-18-strong">モコ（web）<br>'+esc(weeklyResetLabel(null,"web"))+'</p><div class="btns"><button type="button" class="btn" onclick="editWeeklyReset(\'app\')">編集</button><button type="button" class="btn" onclick="pasteWeeklyReset(\'app\')">コピペ</button><button type="button" class="btn" onclick="editWeeklyReset(\'web\')">編集</button><button type="button" class="btn" onclick="pasteWeeklyReset(\'web\')">コピペ</button></div>'
  +'<p class="muted note-top">週間リセットです。時刻はずれることがあります。</p></div>';
 const p=data.profile;

 if(ui.profilePage)h+='<details class="acc" open><summary>プロフィールと体重'+helpBtn("settingsProfile")+'</summary><div class="inner">'+helpBox("settingsProfile")
  +'<div class="grid2"><label class="field"><span>生まれ年</span><input type="number" inputmode="numeric" id="pf-birth" value="'+esc(p.birthYear)+'" placeholder="例：1976"></label>'
  +'<label class="field"><span>身長 cm</span><input type="number" inputmode="decimal" id="pf-height" value="'+esc(p.height)+'"></label></div>'
  +'<label class="field"><span>性別</span><select onchange="syncProfileInputs();data.profile.sex=this.value;save();render()">'
  +[["male","男性"],["female","女性"],["","回答しない"]].map(([id,name])=>'<option value="'+id+'"'+(p.sex===id?" selected":"")+">"+name+"</option>").join("")+"</select></label>"
  +'<div class="grid2"><label class="field"><span>体重 kg</span><input type="text" inputmode="decimal" id="pf-weight" oninput="formatWeightInput(this)" value="'+esc(latestWeight()||"")+'" placeholder="例：65.5"></label>'
  +'<label class="field"><span>目標体重 kg</span><input type="text" inputmode="decimal" id="pf-goal" oninput="formatWeightInput(this)" value="'+esc(p.goalWeight)+'"></label></div>'
  +'<div class="grid2"><label class="field"><span>都道府県</span><input type="text" id="pf-pref" value="'+esc(p.prefecture||"")+'" placeholder="例：○○県"></label>'
  +'<label class="field"><span>市区町村</span><input type="text" id="pf-city" value="'+esc(p.city||"")+'" placeholder="例：○○市"></label></div>'
  +'<p class="muted">県・市を入れると、ホームに今日の天気が出ます。番地までは入れないでください。</p>'
  +'<label class="field"><span>体重の日付</span><input type="date" id="pf-weight-date" value="'+today()+'" max="'+today()+'"></label>'
  +'<p class="muted">日付を変えると、過去の体重も記録できます。</p>'
  +'<button class="btn primary full" onclick="saveProfileAndWeight()">体重とプロフィールを保存</button>'
  +(bmr()?'<p class="muted">基礎代謝 約'+num(bmr())+'kcal'+(intakeTarget()!==null?'／摂取の目安 '+num(intakeTarget())+'kcal':"")+"</p>":"")
  +weightChart()
  +'<details class="acc card-outline"><summary>体重の記録一覧（編集・削除）</summary><div class="inner">'+weightListHTML(30)+"</div></details></div></details>";
 if(ui.profilePage)return h;
 h+='<div class="set-group">通知・バックアップ</div>';
 h+='<details class="acc"><summary onclick="event.preventDefault();ui.notifyPage=true;render()">通知設定</summary></details>';
 h+='<details class="acc" id="backup-section"><summary onclick="event.preventDefault();go(\'backup\')">バックアップと復元</summary></details>';
 h+='<div class="set-group">表示・操作</div>';
 h+='<details class="acc"><summary>文字の大きさ'+helpBtn("fontSize")+'</summary><div class="inner">'+helpBox("fontSize")
  +pulldownHTML("文字の大きさ",normalizeFontScale(data.display&&data.display.fontScale),FONT_SCALE_OPTIONS,"setFontScale(this.value)")
  +'<p class="muted">「普通」を真ん中に5段階です。全ページの文字に反映され、次に開いたときもそのままです。</p></div></details>';
 h+='<details class="acc"><summary>背景色（外観テーマ）</summary><div class="inner">'
  +'<select onchange="setBgTheme(this.value)">'+BG_THEMES.map(([id,name])=>'<option value="'+id+'"'+(bgTheme()===id?" selected":"")+">"+name+"</option>").join("")+"</select>"
  +'<p class="muted">標準ライトはiOS標準のグレー背景＋白カードです。選んだ背景は保存され、次に開いたときもそのままです。</p></div></details>';
 h+='<details class="acc"><summary onclick="event.preventDefault();ui.buttonPage=true;render()">＋と戻るボタンの色・大きさ</summary></details>';
 h+='<details class="acc"><summary>夜の表示（自動で暗く）'+helpBtn("nightDark")+'</summary><div class="inner">'+helpBox("nightDark")
  +'<div class="switchrow"><label class="switch"><input type="checkbox" '+((!data.display||data.display.autoNightDark!==false)?"checked":"")+' onchange="setAutoNightDark(this.checked)"><span class="track"></span></label>'
  +'<span>22時〜朝6時は自動で暗くする</span><span class="switch-state">'+((!data.display||data.display.autoNightDark!==false)?"ON":"OFF")+'</span></div>'
  +'<p class="muted">深夜の入力で目が疲れにくくなります。朝6時になると元の表示に戻ります。</p></div></details>';
 h+='<details class="acc"><summary>片手モード・動き・お気に入り</summary><div class="inner">'
  +'<p class="muted u-mb6" >片手モード：＋ボタンと登録ボタンを、親指が届く側に寄せます。</p>'
  +'<select onchange="setHandMode(this.value)">'+[["left","左利き"],["right","右利き"],["normal","通常"]].map(([id,name])=>'<option value="'+id+'"'+(handMode()===id?" selected":"")+">"+name+"</option>").join("")+"</select>"
  +'<div class="switchrow u-mt12" ><label class="switch"><input type="checkbox" '+(reduceMotionOn()?"checked":"")+' onchange="setReduceMotion(this.checked)"><span class="track"></span></label>'
  +'<span>動きを減らす（アニメーションを止める）</span><span class="switch-state">'+(reduceMotionOn()?"ON":"OFF")+'</span></div>'
  +'<div class="switchrow u-mt12" ><label class="switch"><input type="checkbox" '+(swipeNavOn()?"checked":"")+' onchange="setSwipeNav(this.checked)"><span class="track"></span></label>'
  +'<span>横スライドでページ切替（右で次・左で前）</span><span class="switch-state">'+(swipeNavOn()?"ON":"OFF")+'</span></div>'
  +'<p class="muted">画面の左右のはしの方から軽く横にスライドすると、下のメニューと同じ順番でページが変わります。入力シートの中でも切り替わります。横にスクロールするチップやカレンダーの上では切り替わりません。</p>'
  +'<details class="acc"><summary>お気に入りピン</summary><div class="inner"><p class="muted">選んだ項目がホームの上に固定されます。</p><div class="chips">'+PIN_ITEMS.map(([id,icon,name])=>'<button type="button" class="chip'+(homePins().includes(id)?" on":"")+' chip-orange" onclick="togglePin(\''+id+'\')">'+name+"</button>").join("")+"</div>"
  +'<div class="btns u-mt12" ><button type="button" class="btn" onclick="speakToday()">今日を読み上げ</button>'
  +'<button type="button" class="btn" onclick="stopSpeech()">止める</button></div>'
  +"</div></details></div></details>";
 h+='<div class="set-group">お金の照合</div>';
 h+=csvTestHTML();
 h+=imageAuditHTML();
 const hg=hogoSettings();
 h+='<div class="set-group">カテゴリ管理</div>';
 h+='<details class="acc"><summary>カテゴリ・食品・運動の管理</summary><div class="inner">'
  +manageListHTML("収入カテゴリ",data.incomeCats,"incomeCats",true)
  +manageListHTML("支出カテゴリ",data.expenseCats,"expenseCats",true)
  +manageListHTML("予定の種類",data.schedCats,"schedCats",true)
  +manageListHTML("食品",data.foods,"foods",true)
  +manageListHTML("食事セット",data.mealSets.map(s=>({id:s.id,name:s.name,icon:"⭐"})),"mealSets",true)
  +manageListHTML("運動の種目",data.exTypes,"exTypes",true)
  +'</div></details>';
 h+='<div class="set-group">予定・祝日</div>';
 h+=customHolidayHTML();
 h+='<div class="set-group">使い方・確認</div>';
 h+=tutorialSettingsHTML();
 /* v10.28.201: 設定の中の初期設定ガイドを削除 */
 h+=manualHTML();
 h+=exportHTML();
 /* 実機確認チェックリストは通常利用から外しました。保存データは互換性のため保持します。 */
 h+=deepLinksHTML();
  h+=accessCounterHTML();
 /* ChatGPT相談 */
 h+='<details class="acc"><summary>ChatGPTに相談'+helpBtn("chatgpt")+'</summary><div class="inner">'+helpBox("chatgpt")
  +'<p class="muted">貼り付けると外部に送られます。送る前に確認してください。</p>'
  +'<textarea id="chatgpt-text" readonly>'+esc(chatgptSummary())+'</textarea>'
  +'<div class="btns"><button class="btn" onclick="copyText(document.getElementById(\'chatgpt-text\').value)">コピーする</button>'
  +'<a class="btn link-center-text" href="https://chatgpt.com/" target="_blank" rel="noopener">ChatGPTを開く</a></div></div></details>';
 h+='<div class="set-group">データ</div>';
 /* ゴミ箱 */
 const trash=[];
 for(const[kind,label]of[["transactions","お金"],["meals","食事"],["exLogs","運動"],["schedules","予定"],["notes","メモ"],["todos","Todo"],["contacts","連絡帳"],["folders","フォルダ"]])
  for(const x of data[kind]||[])if(x.deletedAt)trash.push({kind,label,x});
 h+='<details class="acc"><summary>ゴミ箱（'+trash.length+'件）'+helpBtn("trash")+'</summary><div class="inner">'+helpBox("trash")+'<p class="muted">削除した記録はゴミ箱へ移動します。30日後に自動削除されます。今すぐ完全削除すると元に戻せません。</p>'
  +(trash.length?'<button class="btn full" onclick="purgeAllTrash()">全部削除（'+trash.length+'件）</button>':"")
  +(trash.length?trash.map(({kind,label,x})=>'<div class="row"><span class="grow u-tal" ><b>'+label+'</b><small>'+esc(x.title||x.name||x.text||x.memo||x.date||"")+"／"+String(x.deletedAt).slice(0,10)+'に削除</small></span>'
    +'<button class="btn" onclick="restoreTrash(\''+kind+"','"+x.id+'\')">元に戻す</button>'
    +'<button class="btn" onclick="purgeTrash(\''+kind+"','"+x.id+'\')">完全に削除</button></div>').join("")
   :'<p class="muted">ゴミ箱は空です。</p>')
  +"</div></details>";
 /* v10.3.16: 誤タップ防止のため、初期化の項目の中に格納 */
 h+='<details class="acc"><summary>初期化</summary><div class="inner">'
  +'<p class="muted">すべての記録を削除して、最初の状態に戻します。ゴミ箱にも残らず、元に戻せません。する前にバックアップをおすすめします。</p>'
  +'<button class="btn full" onclick="restoreFromIDB()">IndexedDBから復旧する</button><button class="btn full" onclick="deleteAll()">すべての記録を削除</button>'
  +"</div></details>";
 h+='<div class="set-group">このアプリについて</div>';
 h+=aboutAppHTML();
 h+=updateHistoryHTML();
 h+=errorLogHTML();
 return h;
}
function syncProfileInputs(){const g=id=>document.getElementById(id);
 if(g("pf-birth"))data.profile.birthYear=g("pf-birth").value;
 if(g("pf-height"))data.profile.height=g("pf-height").value;
 if(g("pf-goal"))data.profile.goalWeight=g("pf-goal").value;
 if(g("pf-pref"))data.profile.prefecture=g("pf-pref").value;
 if(g("pf-city"))data.profile.city=g("pf-city").value}
function saveProfileAndWeight(){
 const wEl=$("pf-weight");
 if(wEl&&String(wEl.value).trim()!==""){
  const v=parseWeightValue(wEl.value);
  if(!v||v<20||v>300){alert("体重を正しく入力してください");return}
  const dateEl=$("pf-weight-date");const date=dateEl?dateEl.value:today();
  if(!validWeightDate(date)){alert("日付を正しく選んでください。未来の日付は記録できません。");return}
  const ex=data.weights.find(x=>x.date===date);
  if(ex)ex.kg=v;else data.weights.push({id:uid(),date,kg:v});
  data.weights.sort((a,b)=>a.date.localeCompare(b.date));
  markStage(2,44);
 }
 saveProfile();
}
function saveProfile(){
 data.profile.birthYear=$("pf-birth").value;data.profile.height=$("pf-height").value;data.profile.goalWeight=$("pf-goal").value?String(parseWeightValue($("pf-goal").value)):"";
 const prefEl=$("pf-pref"),cityEl=$("pf-city");
 const newPref=prefEl?prefEl.value.trim():"",newCity=cityEl?cityEl.value.trim():"";
 if(newPref!==(data.profile.prefecture||"")||newCity!==(data.profile.city||"")){
  data.profile.prefecture=newPref;data.profile.city=newCity;
  data.weatherCache=null;weatherState={status:"idle",key:"",failedAt:0};
 }
 markStage(1);save();toast("プロフィールを保存しました");render();
}
function restoreTrash(kind,id){
 const x=byId(data[kind],id);x.deletedAt=null;
 if(kind==="notes"&&!validFolderId(x.folderId,"memo"))x.folderId=ensureMemoFolder();
 if(kind==="contacts"&&!validFolderId(x.folderId,"contacts"))x.folderId=ensureContactFolder();
 save();toast("元に戻しました");render();
}
function purgeTrash(kind,id){const x=byId(data[kind],id);if(!cfm("「"+((x&&(x.title||x.name||x.text||x.memo||x.date))||"記録")+"」を完全に削除しますか？元に戻せません。",()=>purgeTrash(kind,id)))return;data[kind]=data[kind].filter(x=>x.id!==id);save();render()}
/* v10.3.10: ゴミ箱の一括削除（確認してから全件完全に削除） */
function purgeAllTrash(){
 const kinds=["transactions","meals","exLogs","schedules","notes","todos","contacts","folders"];
 const n=kinds.reduce((a,k)=>a+(data[k]||[]).filter(x=>x.deletedAt).length,0);
 if(!n){toast("ゴミ箱は空です");return}
 if(!cfm("ゴミ箱の中身 "+n+"件を全部完全に削除しますか？\n元に戻せません。",()=>purgeAllTrash()))return;
 for(const k of kinds)data[k]=(data[k]||[]).filter(x=>!x.deletedAt);
 save();toast("ゴミ箱を全部削除しました");render();
}
async function restoreFromIDB(){
 if(!cfm("IndexedDBから復旧しますか？現在のデータを上書きします",()=>restoreFromIDB()))return;
 try{
  const all=await idbAll();
  const t=all["__data__"];
  if(typeof t==="string"&&t){
   data=normalizeData(JSON.parse(t));ensureFields();
   if(save()===false){alert("復旧後の保存に失敗しました");return}
   render();toast("IndexedDBから復旧しました");
  }else alert("復旧データがありません");
 }catch(e){
  const msg=((e&&e.message)||e||"不明なエラー");
  try{logAppError("復旧","IndexedDBからの復旧に失敗しました："+msg)}catch(_){}
  alert("IndexedDBからの復旧に失敗しました\n"+msg+"\n現在のデータはそのままです。");
 }
}
async function deleteAll(){const n=alive(data.transactions).length+alive(data.meals).length+alive(data.exLogs).length+alive(data.schedules).length+alive(data.notes).length+alive(data.todos).length+alive(data.contacts).length+alive(data.weights).length+Object.keys(data.water||{}).length+alive(data.sleepLogs).length+alive(data.debt.payments).length+alive(data.savings.items).length+alive(data.debits).length;if(!cfm("すべての記録（約"+n+"件）を完全に削除しますか？元に戻せません。",()=>deleteAll()))return;
 if(!cfm("最終確認です。本当に削除してよいですか？\nこの操作は取り消せません。",()=>deleteAll()))return;
 const keep={display:data.display,notifyKey:data.notifyKey||"",linkKey:data.linkKey||""};try{if(!keep.notifyKey)keep.notifyKey=localStorage.getItem("mylife-notify-key")||"";if(!keep.linkKey)keep.linkKey=localStorage.getItem("mylife-link-key")||""}catch(e){}
 /* 初期化で記録が消えても予約が残って届かないよう、先に全予約を消す */
 const _allIds=[...(data.schedules||[]).flatMap(x=>x.notifyIds||[]),...(data.waterNotifyIds||[]),...(data.dailyNotifyIds||[]),...(data.moneyNotifyIds||[])];
 if(keep.notifyKey&&_allIds.length){data.notifyKey=keep.notifyKey;await notifyQueued(()=>cancelNotifyIds(_allIds))}
 data=seed();if(keep.display)data.display=keep.display;if(keep.notifyKey)data.notifyKey=keep.notifyKey;if(keep.linkKey)data.linkKey=keep.linkKey;ensureFields();ui._emptyGuideOff=false;
 if(save()===false){render();return}
 try{
  /* 保存中の二重保存が終わってから消す。同じ列に並べるので、
     削除のあとに古い保存が書き戻すこともない。 */
  const clearTask=dualSaveQueue.then(()=>idbClear());
  dualSaveQueue=clearTask.catch(()=>{});
  await clearTask;
 }catch(e){
  const msg=((e&&e.message)||e||"不明なエラー");
  try{logAppError("初期化","IndexedDBの削除に失敗しました："+msg)}catch(_){}
  render();
  alert("IndexedDBの削除に失敗しました\n"+msg+"\n本体の記録は削除しましたが、IndexedDBに古いデータが残っている可能性があります。復旧ボタンは押さず、もう一度初期化を試してください。");
  return;
 }
 toast("すべて削除しました");render()}
function chatgptSummary(){
 const b=balanceToday(),ms=monthSummary(today().slice(0,7));
 const lines=["私の直近の記録です。生活の目安として、短く分かりやすくアドバイスしてください。医療の診断や指示ではなく、生活の提案にしてください。",""];
 lines.push("■ 今日のバランス");
 lines.push("摂取 "+num(b.intake)+"kcal／消費 "+(b.consumption===null?"不明":num(b.consumption)+"kcal")+"／摂取の目安 "+(b.target===null?"不明":num(b.target)+"kcal"));
 lines.push(...explainBalance());
 const w=latestWeight();
 if(w)lines.push("","■ 体重","最新 "+w+"kg"+(data.profile.goalWeight?"／目標 "+data.profile.goalWeight+"kg":""));
 lines.push("","■ 今月のお金","収入 "+yen(ms.income)+"／支出 "+yen(ms.expense)+"／収支 "+yen(ms.balance));
 const cats=Object.entries(ms.byCat).sort((a,b2)=>b2[1]-a[1]).slice(0,5)
  .map(([cid,amt])=>((byId(data.expenseCats,cid)||{}).name||"その他")+" "+yen(amt));
 if(cats.length)lines.push("支出のカテゴリ別："+cats.join("、"));
 lines.push("","カロリーはアプリの推定値です。日本語で、スマートフォンで読みやすいように短くまとめてください。");
 return lines.join("\n");
}
function copyText(text,onSuccess){
 const done=()=>{if(typeof onSuccess==="function")onSuccess();else toast("コピーしました")};
 const fallback=()=>{
  try{
   const ta=document.createElement("textarea");ta.value=text;document.body.appendChild(ta);ta.select();
   const ok=document.execCommand("copy");ta.remove();
   if(ok===false)throw new Error("copy failed");
   done();
  }catch(e){toast("コピーできませんでした。もう一度押してください")}
 };
 if(navigator.clipboard?.writeText)navigator.clipboard.writeText(text).then(done).catch(fallback);
 else fallback();
}
/* v3.2.1: バックアップ復元の構造検証。不正なら理由を返し、現在データは触らない。 */
function validateBackupData(d){
 const isObj=x=>!!x&&typeof x==="object"&&!Array.isArray(x);
 if(!isObj(d))return"データ本体がオブジェクトではありません";
 if(!isObj(d.profile))return"プロフィール（profile）がありません";
 const arrays=["accounts","incomeCats","expenseCats","transactions","foods","mealSets","meals",
  "exTypes","exLogs","schedCats","schedules","weights","folders","notes","todos","contacts"];
 for(const k of arrays){
  if(!Array.isArray(d[k]))return"「"+k+"」が配列ではありません";
  for(const x of d[k])if(!isObj(x))return"「"+k+"」の中身が不正です";
 }
 for(const k of["memoCats","memoTpls"])
  if(d[k]!==undefined&&!Array.isArray(d[k]))return"「"+k+"」が配列ではありません";
 for(const a of d.accounts){
  if(typeof a.id!=="string"||!a.id||typeof a.name!=="string")return"口座データが不正です";
  if(a.initial!==undefined&&!Number.isFinite(Number(a.initial)))return"口座の初期残高が不正です";
 }
 for(const t of d.transactions){
  if(!["income","expense","transfer"].includes(t.type))return"お金データの種類が不正です";
  if(!Number.isFinite(Number(t.amount))||Number(t.amount)<=0)return"お金データの金額が不正です";
  if(!isValidDateString(t.date)||typeof t.accountId!=="string")return"お金データが不正です";
 }
 for(const s of d.mealSets)if(!Array.isArray(s.items))return"食事セットのデータが不正です";
 for(const sc of d.schedules){
  if(!isValidDateString(sc.date))return"予定データの日付が不正です";
  if(sc.endDate!==undefined&&sc.endDate!==""&&!isValidDateString(sc.endDate))return"予定データの日付が不正です";
 }
 for(const x of d.exLogs)if(x.date!==undefined&&!isValidDateString(x.date))return"運動データの日付が不正です";
 for(const x of d.weights)if(x.date!==undefined&&!isValidDateString(x.date))return"体重データの日付が不正です";
 for(const m of d.meals){if(m.date!==undefined&&!isValidDateString(m.date))return"食事データの日付が不正です";
  if(!Array.isArray(m.items))return"食事データが不正です";
  if(m.photo!==undefined&&m.photo!==""&&(typeof m.photo!=="string"||!(m.photo.indexOf("data:image/")===0||m.photo.indexOf("idb:")===0)||m.photo.length>2000000))return"食事の写真データが不正です"}
 for(const k of["folders","notes","todos","contacts"])
  for(const x of d[k])if(typeof x.id!=="string"||!x.id)return"「"+k+"」のIDが不正です";
 for(const f of d.folders)if(f.scope!==undefined&&!["memo","contacts"].includes(f.scope))return"フォルダの用途データが不正です";
 for(const t of d.todos){
  if(t.due!==undefined&&t.due!==""&&!isValidDateString(t.due))return"Todoの期限データが不正です";
  if(t.dueTime!==undefined&&t.dueTime!==""&&(typeof t.dueTime!=="string"||!/^\d{2}:\d{2}$/.test(t.dueTime)))return"Todoの期限データが不正です";
 }
 for(const n of d.notes){
  if(n.due!==undefined&&n.due!==""&&!isValidDateString(n.due))return"メモの期限データが不正です";
  if(n.dueTime!==undefined&&n.dueTime!==""&&(typeof n.dueTime!=="string"||!/^\d{2}:\d{2}$/.test(n.dueTime)))return"メモの期限データが不正です";
  if(n.todoDone!==undefined&&typeof n.todoDone!=="boolean")return"メモの完了データが不正です";
  if(n.url!==undefined&&(typeof n.url!=="string"||(n.url&&!normalizeUrl(n.url))))return"メモのURLデータが不正です";
 }
 if(d.profile.prefecture!==undefined&&typeof d.profile.prefecture!=="string")return"プロフィールの都道府県が不正です";
 if(d.profile.city!==undefined&&typeof d.profile.city!=="string")return"プロフィールの市区町村が不正です";
 if(d.weatherCache!==undefined&&d.weatherCache!==null){
  const wc=d.weatherCache;
  if(!isObj(wc)||typeof wc.key!=="string"||!isValidDateString(wc.date)
   ||!Number.isFinite(Number(wc.fetchedAt))||!Number.isFinite(Number(wc.code)))return"天気データが不正です";
  for(const k of["currentTemp","currentCode","currentWind","currentWindDir","tempMax","tempMin","precipProb","lat","lon"])
   if(wc[k]!==undefined&&wc[k]!==null&&!Number.isFinite(Number(wc[k])))return"天気データが不正です";
  if(wc.hourlyChecked!==undefined&&typeof wc.hourlyChecked!=="boolean")return"天気データが不正です";
  if(wc.hourly!==undefined){
   if(!Array.isArray(wc.hourly)||wc.hourly.length>72)return"天気データが不正です";
   for(const x of wc.hourly){
    if(!isObj(x)||typeof x.time!=="string"||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(x.time))return"天気データが不正です";
    for(const k of["code","temp","precip","precipProb","wind","windDir"])
     if(x[k]!==undefined&&x[k]!==null&&!Number.isFinite(Number(x[k])))return"天気データが不正です";
   }
  }
 }
 if(d.budgetFood!==undefined&&!Number.isFinite(Number(d.budgetFood)))return"食費予算が不正です";
 if(d.hogo!==undefined){
  if(!isObj(d.hogo))return"生活保護費の内訳データが不正です";
  for(const k of["rentAid","livingAid","kanriEstimate"])
   if(d.hogo[k]!==undefined&&(!Number.isFinite(Number(d.hogo[k]))||Number(d.hogo[k])<0))return"生活保護費の内訳データが不正です";
 }
 if(d.debt!==undefined){
  if(!isObj(d.debt))return"返済データが不正です";
  if(d.debt.principal!==undefined&&(!Number.isFinite(Number(d.debt.principal))||Number(d.debt.principal)<0))return"返済の元金が不正です";
  if(d.debt.payments!==undefined){
   if(!Array.isArray(d.debt.payments))return"返済履歴が不正です";
   for(const x of d.debt.payments)
    if(!isObj(x)||typeof x.id!=="string"||!x.id||!isValidDateString(x.date)
     ||!Number.isFinite(Number(x.amount))||Number(x.amount)<=0)return"返済履歴が不正です";
  }
 }
 if(d.savings!==undefined){
  if(!isObj(d.savings))return"貯金データが不正です";
  if(d.savings.items!==undefined){
   if(!Array.isArray(d.savings.items))return"貯金項目が不正です";
   for(const x of d.savings.items)
    if(!isObj(x)||typeof x.id!=="string"||!x.id||typeof x.name!=="string"||!x.name.trim()
     ||!Number.isFinite(Number(x.amount))||Number(x.amount)<0
     ||(x.monthly!==undefined&&(!Number.isFinite(Number(x.monthly))||Number(x.monthly)<0))
     ||(x.memo!==undefined&&typeof x.memo!=="string")
     ||(x.updatedAt!==undefined&&!isValidDateString(x.updatedAt)))return"貯金項目が不正です";
  }
  if(d.savings.goal!==undefined&&(!Number.isFinite(Number(d.savings.goal))||Number(d.savings.goal)<0))return"貯金の目標額が不正です";
  if(d.savings.sort!==undefined&&!["updated","amount"].includes(d.savings.sort))return"貯金の並び順が不正です";
  if(d.savings.records!==undefined&&!Array.isArray(d.savings.records))return"旧貯金データが不正です";
 }
 if(d.balanceGuideDone!==undefined&&typeof d.balanceGuideDone!=="boolean")return"残高案内の記録が不正です";
 if(d.defaultListsDone!==undefined&&typeof d.defaultListsDone!=="boolean")return"デフォルトリストの記録が不正です";
 if(d.defaultContactFoldersDone!==undefined&&typeof d.defaultContactFoldersDone!=="boolean")return"連絡帳フォルダの記録が不正です";
 for(const c of d.contacts)for(const k of["address","hours","person","url"])
  if(c[k]!==undefined&&typeof c[k]!=="string")return"連絡先データが不正です";
 for(const c of d.contacts)if(c.fareOneWay!==undefined&&c.fareOneWay!==null&&(!Number.isFinite(Number(c.fareOneWay))||Number(c.fareOneWay)<0))return"連絡先の運賃データが不正です";
 if(d.bentoDismissed!==undefined){
  if(!isObj(d.bentoDismissed))return"弁当提案の見送りデータが不正です";
  for(const k in d.bentoDismissed)if(typeof d.bentoDismissed[k]!=="boolean")return"弁当提案の見送りデータが不正です";
 }
 if(d.debits!==undefined){
  if(!Array.isArray(d.debits))return"引き落とし日のデータが不正です";
  for(const x of d.debits)
   if(!isObj(x)||typeof x.id!=="string"||!x.id||typeof x.name!=="string"||!x.name
    ||!Number.isFinite(Number(x.day))||Number(x.day)<1||Number(x.day)>31
    ||!Number.isFinite(Number(x.amount))||Number(x.amount)<=0
    ||typeof x.accountId!=="string"||!x.accountId)return"引き落とし日のデータが不正です";
 }
 if(d.sleepLogs!==undefined){
  if(!Array.isArray(d.sleepLogs))return"睡眠データが不正です";
  for(const x of d.sleepLogs)
   if(!isObj(x)||typeof x.id!=="string"||!x.id
    ||!isValidDateString(x.sleepDate)||typeof x.sleepTime!=="string"
    ||!isValidDateString(x.wakeDate)||typeof x.wakeTime!=="string"
    ||!Number.isFinite(Number(x.minutes))||Number(x.minutes)<=0||Number(x.minutes)>1440)return"睡眠データが不正です";
 }
 if(d.sleepPending!==undefined&&d.sleepPending!==null
  &&(!isObj(d.sleepPending)||!isValidDateString(d.sleepPending.sleepDate)||typeof d.sleepPending.sleepTime!=="string"))
  return"睡眠データが不正です";
 if(d.shoppingCart!==undefined&&(!isObj(d.shoppingCart)||!Array.isArray(d.shoppingCart.items)))
  return"買い物カートのデータが不正です";
 if(d.lastBackupAt!==undefined&&typeof d.lastBackupAt!=="string")return"最終バックアップ日時が不正です";
 if(d.quickRecords!==undefined&&!Array.isArray(d.quickRecords))return"いつもの記録のデータが不正です";
 if(d.display!==undefined&&!isObj(d.display))return"表示設定のデータが不正です";
 if(d.display!==undefined&&d.display.fontScale!==undefined&&!FONT_SCALE_OPTIONS.some(o=>o[0]===d.display.fontScale))return"文字の大きさ設定のデータが不正です";
 if(d.display!==undefined&&d.display.bgTheme!==undefined&&!["standard","dark","warm","mint","blue"].includes(d.display.bgTheme))return"背景テーマ設定のデータが不正です";
 if(d.display!==undefined&&d.display.autoNightDark!==undefined&&typeof d.display.autoNightDark!=="boolean")return"夜の表示設定のデータが不正です";
 if(d.display!==undefined&&d.display.handMode!==undefined&&!["left","right","normal"].includes(d.display.handMode))return"片手モード設定のデータが不正です";
 if(d.display!==undefined&&d.display.reduceMotion!==undefined&&typeof d.display.reduceMotion!=="boolean")return"動きの設定のデータが不正です";
 if(d.display!==undefined&&d.display.memoTodoSide!==undefined&&!["memo","list","todo"].includes(d.display.memoTodoSide))return"メモ・Todo表示の設定データが不正です";
 if(d.display!==undefined&&d.display.swipeNav!==undefined&&typeof d.display.swipeNav!=="boolean")return"スライド切替の設定データが不正です";
 if(d.homePins!==undefined&&(!Array.isArray(d.homePins)||d.homePins.some(x=>typeof x!=="string")))return"お気に入りピンのデータが不正です";
 if(d.homeLayout!==undefined&&(!d.homeLayout||typeof d.homeLayout!=="object"||Array.isArray(d.homeLayout)))return"ホーム表示設定のデータが不正です";
 if(d.usage!==undefined){
  if(!isObj(d.usage))return"よく使う順のデータが不正です";
  for(const k in d.usage){
   if(!isObj(d.usage[k]))return"よく使う順のデータが不正です";
   for(const id in d.usage[k]){
    const u=d.usage[k][id];
    if(!isObj(u)||!Number.isFinite(Number(u.n))||Number(u.n)<0)return"よく使う順のデータが不正です";
   }
  }
 }
 if(d.drafts!==undefined){
  if(!isObj(d.drafts))return"下書きデータが不正です";
  for(const k in d.drafts)if(!isObj(d.drafts[k])||!isObj(d.drafts[k].form))return"下書きデータが不正です";
 }
 if(d.water!==undefined){
  if(!isObj(d.water))return"水分データが不正です";
  for(const k in d.water)if(!Number.isFinite(Number(d.water[k]))||Number(d.water[k])<0)return"水分データが不正です";
 }
 if(d.fixedDismissed!==undefined){
  if(!isObj(d.fixedDismissed))return"固定費の見送りデータが不正です";
  for(const k in d.fixedDismissed)if(typeof d.fixedDismissed[k]!=="string")return"固定費の見送りデータが不正です";
 }
 if(d.setupGuide!==undefined&&(!isObj(d.setupGuide)
||(d.setupGuide.skipped!==undefined&&!isObj(d.setupGuide.skipped))
||(d.setupGuide.doneSteps!==undefined&&!Array.isArray(d.setupGuide.doneSteps))))return"初期設定ガイドのデータが不正です";
if(d.deviceChecks!==undefined){
if(!isObj(d.deviceChecks))return"実機確認のデータが不正です";
for(const k in d.deviceChecks)if(typeof d.deviceChecks[k]!=="boolean"&&typeof d.deviceChecks[k]!=="number")return"実機確認のデータが不正です";
}
if(d.morningChecks!==undefined){
if(!isObj(d.morningChecks))return"朝の確認のデータが不正です";
for(const k in d.morningChecks){
if(!isObj(d.morningChecks[k]))return"朝の確認のデータが不正です";
for(const j in d.morningChecks[k])if(typeof d.morningChecks[k][j]!=="boolean")return"朝の確認のデータが不正です";
}
}
return null;
}
/* v10.4.1: バックアップ名に時刻まで入れ、同じ日に何度保存しても上書きしにくくする */
function backupFileStamp(){
 const d=new Date(),pad=x=>String(x).padStart(2,"0");
 return d.getFullYear()+pad(d.getMonth()+1)+pad(d.getDate())
  +"-"+pad(d.getHours())+pad(d.getMinutes())+pad(d.getSeconds());
}
/* v10.14.0: バックアップ時に種類ごとの件数と中身の照合番号を一緒に入れ、
    復元したときに「本当に全部戻ったか」を件数と照合番号で確かめられるようにする。 */
const BACKUP_COUNT_LABELS={schedules:"予定",meals:"食事",mealItems:"食事の品目",exLogs:"運動",transactions:"お金",weights:"体重",waterDays:"水（日数）",waterCups:"水（杯）",notes:"メモ",lists:"リスト",todos:"Todo",contacts:"連絡帳",folders:"フォルダ",debits:"引き落とし",debtPayments:"返済",savingsItems:"貯金",sleepLogs:"睡眠",photos:"写真",trash:"ゴミ箱"};
function backupCounts(d){
 d=d&&typeof d==="object"?d:{};
 const arr=k=>Array.isArray(d[k])?d[k].filter(x=>x&&typeof x==="object"):[];
 const alive=k=>arr(k).filter(x=>!x.deletedAt);
 const notes=alive("notes");
 const meals=alive("meals");
 const water=d.water&&typeof d.water==="object"&&!Array.isArray(d.water)?d.water:{};
 const waterValues=Object.values(water).map(v=>Number(v)||0).filter(v=>v>0);
 const trashKeys=["transactions","meals","exLogs","schedules","notes","todos","contacts","folders"];
 return {
  schedules:alive("schedules").length,
  meals:meals.length,
  mealItems:meals.reduce((n,m)=>n+(Array.isArray(m.items)?m.items.length:0),0),
  exLogs:alive("exLogs").length,
  transactions:alive("transactions").length,
  weights:alive("weights").length,
  waterDays:waterValues.length,
  waterCups:waterValues.reduce((n,v)=>n+v,0),
  notes:notes.filter(x=>x.kind!=="list").length,
  lists:notes.filter(x=>x.kind==="list").length,
  todos:alive("todos").length,
  contacts:alive("contacts").length,
  folders:alive("folders").length,
  debits:alive("debits").length,
  debtPayments:d.debt&&Array.isArray(d.debt.payments)?d.debt.payments.length:0,
  savingsItems:d.savings&&Array.isArray(d.savings.items)?d.savings.items.length:(d.savings&&Array.isArray(d.savings.records)&&d.savings.records.length?1:0),
  sleepLogs:alive("sleepLogs").length,
  photos:meals.filter(m=>typeof m.photo==="string"&&(m.photo.indexOf("data:image/")===0||m.photo.indexOf("idb:")===0)).length,
  trash:trashKeys.reduce((n,k)=>n+arr(k).filter(x=>x.deletedAt).length,0)
 };
}
function backupCountsTotal(c){
 return ["schedules","meals","exLogs","transactions","weights","notes","lists","todos","contacts","debits","debtPayments","savingsItems","sleepLogs"]
  .reduce((n,k)=>n+(Number(c&&c[k])||0),0);
}
function backupCountsText(c){
 c=c||{};
 const n=k=>Number(c[k])||0;
 return "予定 "+n("schedules")+"件・食事 "+n("meals")+"件（品目 "+n("mealItems")+"）\n"
  +"運動 "+n("exLogs")+"件・お金 "+n("transactions")+"件\n"
  +"体重 "+n("weights")+"件・水 "+n("waterDays")+"日分（"+n("waterCups")+"杯）\n"
  +"メモ "+n("notes")+"件・リスト "+n("lists")+"件・Todo "+n("todos")+"件\n"
  +"連絡帳 "+n("contacts")+"件・フォルダ "+n("folders")+"件\n"
  +"引き落とし "+n("debits")+"件・返済 "+n("debtPayments")+"件・貯金 "+n("savingsItems")+"件・睡眠 "+n("sleepLogs")+"件\n"
  +"写真 "+n("photos")+"枚・ゴミ箱 "+n("trash")+"件\n"
  +"記録の合計 "+backupCountsTotal(c)+"件";
}
function backupHash(d){
 const text=JSON.stringify(d||{});
 let h1=0xdeadbeef,h2=0x41c6ce57;
 for(let i=0;i<text.length;i++){
  const ch=text.charCodeAt(i);
  h1=Math.imul(h1^ch,2654435761);
  h2=Math.imul(h2^ch,1597334677);
 }
 h1=Math.imul(h1^(h1>>>16),2246822507)^Math.imul(h2^(h2>>>13),3266489909);
 h2=Math.imul(h2^(h2>>>16),2246822507)^Math.imul(h1^(h1>>>13),3266489909);
 return (h2>>>0).toString(16).padStart(8,"0")+(h1>>>0).toString(16).padStart(8,"0");
}
function applyCustomHolidays(){for(const c of data.customHolidays||[]){
 if(c.repeat){for(let y=2026;y<=2099;y++)HOLIDAYS[y+"-"+c.date.slice(5)]=c.name}
 else HOLIDAYS[c.date]=c.name}}
function addCustomHoliday(){const d=document.getElementById("ch-date").value;const n=document.getElementById("ch-name").value.trim();
 const r=document.getElementById("ch-repeat").checked;if(!d||!n){alert("日付と祝日名を入れてください");return}
 (data.customHolidays=data.customHolidays||[]).push({date:d,name:n,repeat:r});applyCustomHolidays();save();toast("カスタム祝日を追加しました");render()}
function delCustomHoliday(i){data.customHolidays.splice(i,1);save();toast("削除しました（再起動で反映）");render()}
function customHolidayHTML(){const dec=new Date().getMonth()===11;
 return '<div class="card"><h3>カスタム祝日</h3>'
 +(dec?'<p class="banner">来年の祝日に変更がないか確認してください（変更がある場合はカスタム祝日から追加できます）</p>':"")
 +'<label class="field"><span>日付</span><input type="date" id="ch-date"></label>'
 +'<label class="field"><span>祝日名</span><input id="ch-name"></label>'
 +'<label><input type="checkbox" id="ch-repeat"> 毎年同じ日</label>'
 +'<button class="btn full" onclick="addCustomHoliday()">追加</button>'
 +(data.customHolidays||[]).map((c,i)=>'<div class="row"><span class="grow">'+esc(c.date)+' '+esc(c.name)+(c.repeat?"（毎年）":"")+'</span><button class="btn" onclick="delCustomHoliday('+i+')">削除</button></div>').join("")
 +'</div>'}
function fillStorageEstimate(){
 const el=document.getElementById("storage-estimate");if(!el)return;
 if(!(navigator.storage&&navigator.storage.estimate)){el.textContent="この環境では取得できません";return}
 navigator.storage.estimate().then(est=>{
  const e2=document.getElementById("storage-estimate");if(!e2)return;
  const usage=Number(est&&est.usage)||0,quota=Number(est&&est.quota)||0;
  if(!quota){e2.textContent="取得できませんでした";return}
  const pct=Math.round(usage/quota*1000)/10;
  e2.innerHTML="使用 約 "+(usage/1048576).toFixed(2)+"MB ／ 上限 約 "+(quota/1048576).toFixed(0)+"MB（"+pct+"%）"
   +(pct>=80?' <b class="error-text">⚠ 80%を超えています。バックアップを保存してください</b>':"");
 }).catch(()=>{const e2=document.getElementById("storage-estimate");if(e2)e2.textContent="取得できませんでした"});
}
function backupPageHTML(){const bytes=new Blob([JSON.stringify(data)]).size;const c=backupCounts(data);
setTimeout(fillStorageEstimate,0);
return '<h2>バックアップと復元</h2>'
+'<div class="card"><h3>健康状態</h3><p>IndexedDB：'+(window.__LOAD_FAILED?"エラー":"正常")+'<br>データ容量：約 '+(bytes/1048576).toFixed(2)+'MB<br>ストレージ：<span id="storage-estimate">確認中…</span><br>記録合計：'+backupCountsTotal(c)+'件</p><p class="muted pre-line-text">'+esc(backupCountsText(c))+'</p></div>'
+linkKeyHTML()
+'<div class="card"><h3>自動バックアップ（my-data）</h3>'+cloudBackupHTML()+'</div>'
+'<div class="card"><h3>手動バックアップ・復元</h3>'
+'<p class="muted">最終バックアップ：'+(data.lastBackupAt?dateTimeLabel(data.lastBackupAt):"まだありません")
+'／自動バックアップ：'+(data.lastAutoBackupAt?dateTimeLabel(data.lastAutoBackupAt):"まだありません")
+'／復元確認：'+(data.lastRestoreAt?dateTimeLabel(data.lastRestoreAt):"まだありません")+'</p>'
+'<button class="btn full" onclick="checkBackup()">バックアップ確認チェック</button>'
+'<button class="btn primary full" onclick="exportBackup()">バックアップを保存</button>'
+'<label class="field restore-file u-mt14" ><span>バックアップファイルから復元</span><input type="file" accept=".json,application/json" onchange="importBackup(this)"></label>'
+'<button class="btn full" onclick="copyBackup()">バックアップをコピー</button>'
+'<label class="field u-mt10" ><span>貼り付けて復元</span><textarea id="paste-backup-page" placeholder="コピーしたバックアップを貼り付け"></textarea></label>'
+'<button class="btn full" onclick="pasteImport(\'paste-backup-page\')">貼り付けから復元</button>'
+beforeRestoreHTML()+'</div>'
+backupManualHTML()
+'<button class="btn full" onclick="go(\'settings\')">‹ 戻る</button>'}
function backupManualHTML(){return '<div class="card"><h3>手動バックアップの手順</h3>'
+'<p>端末のファイルに残すには手動保存が必要です。自動バックアップは、連携の鍵をこの端末に保存した人だけが使えます。</p>'
+'<p>1. 設定を開く<br>2. バックアップと復元を開く<br>3. バックアップを保存を押す<br>4. 共有画面で「ファイルに保存」を選ぶ<br>5. 保存先を選んで保存</p>'
+'<p>自動バックアップ日時も同じ場所で確認できます。</p></div>'}
