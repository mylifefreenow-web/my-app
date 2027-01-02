const SWIPE_W=164;
"use strict";
/* MY LIFE 作り直し版 — 単一ファイル / 基本データはlocalStorageに保存。
   天気機能を使う場合のみ、設定した都道府県・市区町村を外部の天気サービス（Open-Meteo）へ送る。 */
const KEY="mylife-rebuild-v1";
/* 保存キー正本（値は従来と完全一致・移行なし） */
const STORAGE_KEYS=Object.freeze({main:KEY,linkKey:"mylife-link-key",notifyKey:"mylife-notify-key",tapLog:"mylife-taplog",arrangeLab:"mylife-arrange-lab",cloudBackupError:"mylife-cloud-backup-error",beforeUpdate:KEY+"-before-update",beforeRestore:KEY+"-before-restore",auditPrevSource:KEY+"-audit-prev-source",auditState:KEY+"-audit-state",auditEvidence:KEY+"-audit-evidence",morningAudit:KEY+"-morning-audit",trialLock:KEY+"-trial-lock",linkKeyVerified:KEY+"-link-key-verified",vaultDeviceKey:KEY+"-vault-device-key",quarantine:KEY+"-quarantine",backupGenerations:KEY+"-backup-generations"});
/* データ形式の版。アプリの版とは分けて管理し、通常データとバックアップの両方に記録する。
   復元時はこの値が無くても（旧バックアップ）そのまま読み込める。 */
/* 利用期間の管理。期間終了時も記録データは削除・初期化しない。 */
const TRIAL_LOCK_DAYS=7;
/* 管理用表示は通常は控えめにし、表示状態は保存しない。 */
let _keyEntryTapCount=0,_keyEntryTapAt=0,_keyEntryRevealed=false;
function keyEntryRevealed(){return _keyEntryRevealed}
function keyEntryUpdateTap(){
 const now=Date.now();
 if(now-_keyEntryTapAt>3000)_keyEntryTapCount=0;
 _keyEntryTapAt=now;_keyEntryTapCount++;
 const locked=trialLockState().locked;
 if(_keyEntryTapCount>=7){
  _keyEntryTapCount=0;_keyEntryRevealed=true;
  if(locked){if(typeof render==="function")render()}
  else if(typeof go==="function")go("backup");
 }else if(!locked&&typeof go==="function")go("version");
 return _keyEntryRevealed;
}
/* v006 鍵保護: 本体データ側に鍵が無い形（復旧・置換直後）でも、端末内に別保存した鍵を表示・利用へ戻す。値はここでも出さない */
function fillSavedKeys(){
 try{
  if(typeof data==="undefined"||!data)return;
  if(!data.notifyKey)data.notifyKey=localStorage.getItem(STORAGE_KEYS.notifyKey)||"";
  if(!data.linkKey)data.linkKey=localStorage.getItem(STORAGE_KEYS.linkKey)||"";
 }catch(e){}
}
function currentLinkKey(){
 try{return String((typeof data!=="undefined"&&data&&data.linkKey)||localStorage.getItem(STORAGE_KEYS.linkKey)||"").trim()}catch(e){return ""}
}
function linkKeyDigest(v){
 const s=String(v||"");let h1=0x811c9dc5,h2=0x01000193;
 for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);h1=Math.imul(h1^c,0x01000193)>>>0;h2=Math.imul(h2+c,0x85ebca6b)>>>0}
 return ("00000000"+h1.toString(16)).slice(-8)+("00000000"+h2.toString(16)).slice(-8)+":"+s.length;
}
function linkKeyVerifiedRecord(){
 try{const o=JSON.parse(localStorage.getItem(STORAGE_KEYS.linkKeyVerified)||"null");return o&&typeof o==="object"?o:null}catch(e){return null}
}
function ensureLinkKeyVerificationMigration(){
 /* 初回だけ既存状態を移行判定する。 */
 let rec=linkKeyVerifiedRecord();if(rec)return rec;
 const key=currentLinkKey();const now=Date.now();
 rec={schema:1,migratedAt:now,digest:key?linkKeyDigest(key):"",verifiedAt:key?now:0,method:key?"legacy":""};
 try{localStorage.setItem(STORAGE_KEYS.linkKeyVerified,JSON.stringify(rec))}catch(e){}
 return rec;
}
function markLinkKeyVerified(method){
 const key=currentLinkKey();if(!key)return false;
 const rec=ensureLinkKeyVerificationMigration();
 const next={schema:1,migratedAt:rec.migratedAt||Date.now(),digest:linkKeyDigest(key),verifiedAt:Date.now(),method:String(method||"my-data")};
 try{localStorage.setItem(STORAGE_KEYS.linkKeyVerified,JSON.stringify(next))}catch(e){return false}
 return true;
}
function clearLinkKeyVerified(){
 const rec=ensureLinkKeyVerificationMigration();
 const next={schema:1,migratedAt:rec.migratedAt||Date.now(),digest:"",verifiedAt:0,method:""};
 try{localStorage.setItem(STORAGE_KEYS.linkKeyVerified,JSON.stringify(next))}catch(e){}
}
function linkKeyOwnerVerified(){
 const key=currentLinkKey();if(!key)return false;
 const rec=ensureLinkKeyVerificationMigration();
 return !!rec.digest&&rec.digest===linkKeyDigest(key);
}
function trialOwnerDevice(){return linkKeyOwnerVerified()}
function trialLockState(nowMs){
 ensureLinkKeyVerificationMigration();
 const now=Number.isFinite(Number(nowMs))?Number(nowMs):Date.now();
 let rec=null;try{rec=JSON.parse(localStorage.getItem(STORAGE_KEYS.trialLock)||"null")}catch(e){}
 let first=rec&&Number(rec.firstSeenAt),last=rec&&Number(rec.lastSeenAt);
 if(!Number.isFinite(first)||first<=0){first=now;last=now}
 if(!Number.isFinite(last)||last<first)last=first;
 const effective=Math.max(now,last);
 const expires=first+TRIAL_LOCK_DAYS*24*60*60*1000;
 if(!rec||rec.firstSeenAt!==first||effective-last>=60000){
  try{localStorage.setItem(STORAGE_KEYS.trialLock,JSON.stringify({schema:1,firstSeenAt:first,lastSeenAt:effective}))}catch(e){}
 }
 const owner=trialOwnerDevice();
 return{owner,firstSeenAt:first,lastSeenAt:effective,expiresAt:expires,remainingMs:Math.max(0,expires-effective),locked:!owner&&effective>=expires};
}
function trialLockDateLabel(ms){
 const d=new Date(ms);return d.getFullYear()+"年"+(d.getMonth()+1)+"月"+d.getDate()+"日 "+String(d.getHours()).padStart(2,"0")+":"+String(d.getMinutes()).padStart(2,"0");
}
function trialLockHTML(state){
 const st=state||trialLockState();
 return '<div class="card"><h1 class="h2">利用期限が終了しました</h1>'
  +'<p class="muted">この端末では利用期間が終了したため、MY LIFEを開けません。期限は'+esc(trialLockDateLabel(st.expiresAt))+'でした。</p>'
  +'<p class="muted">記録データは削除していません。</p>'
  +(keyEntryRevealed()?'<div class="row key-row"><input id="trial-link-key" aria-label="連携キー" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" class="secret-input" placeholder="入力"><button type="button" class="btn" onclick="trialSaveOwnerKey()">確認して開く</button></div>':"")
  +'<div class="head-menu-row"><button type="button" class="head-menu-btn'+((typeof ui!=="undefined"&&ui._newVer)?' update-ready':'')+'" aria-label="バージョンと更新" onclick="keyEntryUpdateTap()">'+esc((typeof ui!=="undefined"&&ui._newVer)?"更新":"v"+String(typeof APP_VERSION!=="undefined"?APP_VERSION:"").split(".").pop())+'</button></div>'
  +'<button type="button" class="btn full u-mt12" onclick="render()">再確認</button></div>';
}
async function verifyLinkKeyConnection(candidate){
 const key=String(candidate==null?currentLinkKey():candidate).trim();if(!key)return false;
 try{
  const r=await fetchWithTimeout("https://api.github.com/repos/mylifefreenow-web/my-data",{method:"GET",headers:{Authorization:"Bearer "+key,Accept:"application/vnd.github+json"}},15000);
  if(!r||!r.ok)return false;
  const j=await r.json().catch(()=>null);
  if(!j||j.full_name!=="mylifefreenow-web/my-data")return false;
  if(candidate!=null&&key!==currentLinkKey())return true; /* 上書き前の候補確認では、保存済みの鍵と確認済み印を触らない */
  return markLinkKeyVerified("my-data");
 }catch(e){return false}
}
async function trialSaveOwnerKey(){
 const el=document.getElementById("trial-link-key");const v=el?el.value.trim():"";
 if(!v){if(typeof warnToast==="function")warnToast("入力されていません");return}
 const prev=currentLinkKey();
 if(prev&&v!==prev){
  /* v006 鍵保護: 保存済みの鍵は、確認ダイアログと接続確認の両方を通った時だけ上書きする。確認できなければ保存済みをそのまま残す */
  if(typeof cfm==="function"&&!cfm("保存済みの連携の鍵を新しい鍵に上書きしますか？",()=>trialSaveOwnerKey()))return false;
  const okPrev=await verifyLinkKeyConnection(v);
  if(!okPrev){if(typeof toast==="function")toast("確認できませんでした（保存済みの鍵はそのままです）");return false}
  data.linkKey=v;try{localStorage.setItem(STORAGE_KEYS.linkKey,v)}catch(e){}
  clearLinkKeyVerified();
  if(typeof save==="function")save();
  markLinkKeyVerified("my-data");
  if(typeof toast==="function")toast("確認できました");
  if(typeof render==="function")render();
  return true;
 }
 data.linkKey=v;try{localStorage.setItem(STORAGE_KEYS.linkKey,v)}catch(e){}
 clearLinkKeyVerified();
 if(typeof save==="function")save();
 const ok=await verifyLinkKeyConnection();
 if(typeof toast==="function")toast(ok?"確認できました":"確認できませんでした");
 if(typeof render==="function")render();
 return ok;
}
const DATA_SCHEMA_VERSION=6;
/* v923 工程6: 壊れたデータは削除・初期化・空置換せず、元内容を隔離保存する（日時・版・エラー付き） */
function quarantineBrokenData(raw,error,source){
 try{
  if(raw===null||raw===undefined||raw==="")return false;
  const text=typeof raw==="string"?raw:JSON.stringify(raw);
  let list=[];try{const a=JSON.parse(localStorage.getItem(STORAGE_KEYS.quarantine)||"[]");if(Array.isArray(a))list=a}catch(e){}
  if(list[0]&&list[0].raw===text&&list[0].source===String(source||""))return true;
  list.unshift({at:new Date().toISOString(),appVersion:(typeof APP_VERSION!=="undefined"?APP_VERSION:""),source:String(source||""),error:String((error&&error.message)||error||"読み込み失敗").slice(0,300),raw:text});
  localStorage.setItem(STORAGE_KEYS.quarantine,JSON.stringify(list.slice(0,5)));
  return true;
 }catch(e){return false}
}
function quarantineList(){try{const a=JSON.parse(localStorage.getItem(STORAGE_KEYS.quarantine)||"[]");return Array.isArray(a)?a.filter(x=>x&&typeof x==="object"):[]}catch(e){return[]}}
/* 文字の大きさ4段階。かなり大きい（large2）は削除し、旧設定は大きいへ引き継ぐ */
const FONT_SCALE_OPTIONS=[["small2","かなり小さい"],["small","小さい"],["normal","普通"],["large","大きい"]];
function normalizeFontScale(v){if(v==="large2")return "large";return FONT_SCALE_OPTIONS.some(o=>o[0]===v)?v:"normal"}
function fontScaleLabel(v){const o=FONT_SCALE_OPTIONS.find(o=>o[0]===normalizeFontScale(v));return o?o[1]:"普通"}
/* v8.2.4: 更新完了ポップアップ用。起動時点で既存データがあったか */
let hadStoredDataAtLoad=false;
try{hadStoredDataAtLoad=!!localStorage.getItem(KEY)}catch(e){}
const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
/* v10.3.1: メモ・連絡帳のURL。仕様は「外部URLのみ」:
   http/httpsで、ホスト名にドットを含むものだけを開ける形にそろえる。
   localhost・家庭内サーバー等のローカルURLは安全のため登録できない。 */
function normalizeUrl(v){
 const raw=String(v||"").trim();
 if(!raw)return "";
 if(/\s/.test(raw))return null;
 const withScheme=/^https?:\/\//i.test(raw)?raw:"https://"+raw;
 try{
  const u=new URL(withScheme);
  if(!/^https?:$/.test(u.protocol)||!u.hostname||!u.hostname.includes("."))return null;
  return u.href;
 }catch(e){return null}
}
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
/* v10.31.0: ID等をインラインハンドラへ埋め込むときは必ず文字列リテラル化する
   （引用符を含むIDでハンドラが壊れてReferenceErrorになるのを防ぐ） */
const jsArg=v=>esc(JSON.stringify(String(v==null?"":v)));
/* ---------- v7.4.0: エラーの記録（実機のエラーを設定で見られるように） ----------
   本体データとは別のキーに保存するので、バックアップには含まれません。
   個人情報が入らないよう、URLはファイル名だけにし、長い数字列は伏せます。 */
const ERR_KEY=KEY+"-errors";
const ERR_MAX=50;
function sanitizeErrorText(t){
 let x=String(t??"");
 x=x.replace(/https?:\/\/[^\s"'<>]+/g,m=>{
  const path=m.split(/[?#]/)[0].replace(/\/+$/,"");
  const base=path.split("/").pop();
  return base||"(URL)";
 });
 x=x.replace(/\d{7,}/g,"◯◯◯");
 return x.slice(0,300);
}
function errorLogRead(){
 try{const raw=localStorage.getItem(ERR_KEY);const a=raw?JSON.parse(raw):[];
  return Array.isArray(a)?a.filter(e=>e&&typeof e==="object"&&typeof e.at==="string"&&typeof e.msg==="string"):[];
 }catch(e){return[]}
}
function errorLogWrite(list){
 try{localStorage.setItem(ERR_KEY,JSON.stringify(list.slice(0,ERR_MAX)))}catch(e){}
}
function logAppError(kind,msg,src,line){
 try{
  const entry={at:new Date().toISOString(),kind:String(kind||"error").slice(0,20),
   msg:sanitizeErrorText(msg||"不明なエラー")};
  const file=src?sanitizeErrorText(src):"";
  if(file)entry.src=file+(line?":"+line:"");
  const list=errorLogRead();
  const last=list[0];
  if(last&&last.kind===entry.kind&&last.msg===entry.msg){
   last.count=(last.count||1)+1;last.at=entry.at;
  }else list.unshift(entry);
  errorLogWrite(list);
 }catch(e){}
}
if(window.addEventListener){
 window.addEventListener("error",e=>{
  try{
   const t=e&&e.target;
   if(t&&t!==window&&(t.tagName==="SCRIPT"||t.tagName==="LINK"||t.tagName==="IMG")){
    logAppError("読み込み","読み込めませんでした："+(t.src||t.href||t.tagName));
    return;
   }
   const msg=(e&&e.message)||"不明なエラー";
   const masked=/^Script error\.?$/.test(String(msg).trim())&&!(e&&e.filename)&&!(e&&e.lineno)&&!(e&&e.error&&e.error.stack);
   if(masked){
    /* v10.33.2: Safari共有シート等で発生する詳細マスク済み外部エラー。
       アプリ側で対処できないため、トーストは出さず記録だけ残す */
    logAppError("外部","Script error.（詳細マスク・発生元不明）");
    return;
   }
   logAppError("error",msg+" col:"+(e&&e.colno)+" stack:"+((e&&e.error&&e.error.stack)||""),e&&e.filename,e&&e.lineno);
   try{toast("エラーが出ました："+msg)}catch(_){}
  }catch(_){}
 },true);
 window.addEventListener("unhandledrejection",e=>{
  try{
   const r=e&&e.reason;
   logAppError("非同期",((r&&r.message)||String(r||"不明なエラー"))+" stack:"+((r&&r.stack)||""));
  }catch(_){}
 });
}
const yen=n=>Math.round(n).toLocaleString("ja-JP")+"円";
const yenHTML=n=>num(n)+'<span class="unit">円</span>';
const kcalHTML=n=>num(n)+'<span class="unit">kcal</span>';
const emptyHTML=(msg,btn)=>'<div class="empty"><p>'+String(msg).replace(/。(?=.)/g,"。<br>")+"</p>"+(btn||"")+"</div>";
const num=n=>Math.round(n).toLocaleString("ja-JP");
/* 金額入力の桁区切り（v5.2.2）: 表示はカンマ付き、値はカンマなしで扱う */
function parseMoneyInput(v){
 if(typeof v==="number")return Number.isInteger(v)&&v>=1&&v<=999999999?v:0;
 const t=String(v??"").replace(/[０-９]/g,c=>String.fromCharCode(c.charCodeAt(0)-0xFEE0)).trim().replace(/[,，、\s　]/g,"").replace(/円$/,"");
 if(!/^\+?\d+$/.test(t))return 0;
 const n=Number(t);return Number.isSafeInteger(n)&&n>=1&&n<=999999999?n:0;
}
function validAmount(v){return parseMoneyInput(v)>0}
const parseAmt=v=>{const t=String(v??"").replace(/[,，、\s　]/g,"");return t===""||t==="-"?NaN:Number(t)};
const fmtAmt=v=>{const t=String(v??"").replace(/[^0-9-]/g,"");if(t===""||t==="-")return t;const neg=t.startsWith("-");const d=t.replace(/-/g,"").replace(/^0+(?=\d)/,"");return(neg?"-":"")+Number(d||"0").toLocaleString("ja-JP")};
function fmtMoney(el){const caret=el.selectionStart==null?el.value.length:el.selectionStart;
 const before=el.value.slice(0,caret).replace(/[^0-9-]/g,"").length;
 const raw=String(el.value).replace(/[^0-9-]/g,"");
 const formatted=fmtAmt(raw);
 if(el.value!==formatted){el.value=formatted;let pos=0,count=0;
  while(pos<formatted.length&&count<before){if(/[0-9-]/.test(formatted[pos]))count++;pos++}
  try{el.setSelectionRange(pos,pos)}catch(e){}}
 return raw}
function dstr(d){return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")}
const today=()=>dstr(new Date());
/* ---------- 画面状態 ---------- */
let tab="home";
let ui={finMonth:today().slice(0,7),mealDate:today(),exDate:today(),schedRange:"today",
 finForm:null,mealForm:null,exForm:null,schedForm:null,schedFormOpen:false,schedDetail:null,schedMenuOpen:false,schedEditList:false,schedView:"list",finFormOpen:false,exFormOpen:false,exAddOpen:false,mealAddOpen:false,memoAddOpen:false,contactAddOpen:false,calMonth:today().slice(0,7),draft:null,trendDays:7,noteFolderId:"",contactQuery:"",noteForm:null,contactForm:null,
 drawerOpen:false,weightPeriod:"month",weightOpen:false,
 contactFolderId:"",contactSort:"pri",folderEdit:null,exportMonth:today().slice(0,7),setupGuide:null,homeOpen:"",weatherOpen:false};
const TABS=[["home","🏠","ホーム"],["schedule","📅","予定"],["meal","🍚","食事"],["exercise","🏃","運動"],["finance","👛","お金"],["memoTab","📝","メモ帳"],["contacts","📇","連絡帳"],["settings","⚙️","プロフィール"],["settings2","⚙️","設定"]];
/* v913: Todo削除。メモ帳はフォルダ／メモの2面だけ。旧保存値 memoTodoSide は互換のため読み、todo は memo へ寄せる */
function memoSide(){const v=data.display&&data.display.memoTodoSide;return v==="list"?"list":"memo"}
function rememberMemoSide(side){
 if(side!=="memo"&&side!=="list")return;
 if(!data.display||typeof data.display!=="object")data.display={};
 if(data.display.memoTodoSide!==side){data.display.memoTodoSide=side;save()}
}
function setMemoSeg(v){
 ui.memoSeg=v;ui.noteFolderId="";ui.memoQuery="";
 if(tab!=="memo"){go("memo");ui.memoSeg=v;render();return}
 render();window.scrollTo(0,0);
}
function memoSegHTML(){
 const seg=ui.memoSeg==="memo"?"memo":"folder";
 return '<div class="seg memo-seg" role="tablist" aria-label="フォルダとメモの切り替え">'
  +'<button type="button" role="tab" aria-selected="'+(seg==="folder")+'" class="seg-btn'+(seg==="folder"?" on":"")+'" onclick="setMemoSeg(\'folder\')">フォルダ</button>'
  +'<button type="button" role="tab" aria-selected="'+(seg==="memo")+'" class="seg-btn'+(seg==="memo"?" on":"")+'" onclick="setMemoSeg(\'memo\')">メモ</button>'
  +'</div>';
}
/* 下部メニュー用（設定は右上の⚙️ボタンと左ドロワーへ。ホームは左端固定） */
const NAV_TABS=TABS.filter(t=>t[0]!=="settings");
function parseD(s){const[a,b,c]=String(s||"").split("-").map(Number);return new Date(a,b-1,c)}
/* v10.4.0: 2026-02-31のような存在しない日付を弾く共通チェック */
function isValidDateString(v){
 if(typeof v!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;
 const[y,m,d]=v.split("-").map(Number);
 const dt=new Date(y,m-1,d);
 return dt.getFullYear()===y&&dt.getMonth()===m-1&&dt.getDate()===d;
}
function addDays(s,n){const d=parseD(s);d.setDate(d.getDate()+n);return dstr(d)}
function diffDays(a,b){return Math.round((parseD(b)-parseD(a))/864e5)}
const DOW="日月火水木金土";
function dateLabel(s){if(!s||!/^\d{4}-\d{2}-\d{2}$/.test(String(s)))return "";const d=parseD(s);if(isNaN(d))return "";return (d.getMonth()+1)+"月"+d.getDate()+"日（"+DOW[d.getDay()]+"）"}
function dateTimeLabel(v){const m=String(v||"").match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/);if(!m)return "";return m[1]+"年"+(+m[2])+"月"+(+m[3])+"日"+(m[4]?" "+m[4]+":"+m[5]:"")}
/* 祝日データ（2030年まで）。2031年以降は年ごとのブロックを追加するだけでよい。 */
const HOLIDAYS_BY_YEAR={
 "2026":{"2026-01-01":"元日","2026-01-12":"成人の日","2026-02-11":"建国記念の日","2026-02-23":"天皇誕生日","2026-03-20":"春分の日","2026-04-29":"昭和の日","2026-05-03":"憲法記念日","2026-05-04":"みどりの日","2026-05-05":"こどもの日","2026-05-06":"振替休日","2026-07-20":"海の日","2026-08-11":"山の日","2026-09-21":"敬老の日","2026-09-22":"国民の休日","2026-09-23":"秋分の日","2026-10-12":"スポーツの日","2026-11-03":"文化の日","2026-11-23":"勤労感謝の日"},
 "2027":{"2027-01-01":"元日","2027-01-11":"成人の日","2027-02-11":"建国記念の日","2027-02-23":"天皇誕生日","2027-03-20":"春分の日","2027-04-29":"昭和の日","2027-05-03":"憲法記念日","2027-05-04":"みどりの日","2027-05-05":"こどもの日","2027-07-19":"海の日","2027-08-11":"山の日","2027-09-20":"敬老の日","2027-09-23":"秋分の日","2027-10-11":"スポーツの日","2027-11-03":"文化の日","2027-11-23":"勤労感謝の日"},
 "2028":{"2028-01-01":"元日","2028-01-10":"成人の日","2028-02-11":"建国記念の日","2028-02-23":"天皇誕生日","2028-03-20":"春分の日","2028-04-29":"昭和の日","2028-05-03":"憲法記念日","2028-05-04":"みどりの日","2028-05-05":"こどもの日","2028-07-17":"海の日","2028-08-11":"山の日","2028-09-18":"敬老の日","2028-09-22":"秋分の日","2028-10-09":"スポーツの日","2028-11-03":"文化の日","2028-11-23":"勤労感謝の日"},
 "2029":{"2029-01-01":"元日","2029-01-08":"成人の日","2029-02-11":"建国記念の日","2029-02-12":"振替休日","2029-02-23":"天皇誕生日","2029-03-20":"春分の日","2029-04-29":"昭和の日","2029-04-30":"振替休日","2029-05-03":"憲法記念日","2029-05-04":"みどりの日","2029-05-05":"こどもの日","2029-07-16":"海の日","2029-08-11":"山の日","2029-09-17":"敬老の日","2029-09-23":"秋分の日","2029-09-24":"振替休日","2029-10-08":"スポーツの日","2029-11-03":"文化の日","2029-11-23":"勤労感謝の日"},
 "2030":{"2030-01-01":"元日","2030-01-14":"成人の日","2030-02-11":"建国記念の日","2030-02-23":"天皇誕生日","2030-03-20":"春分の日","2030-04-29":"昭和の日","2030-05-03":"憲法記念日","2030-05-04":"みどりの日","2030-05-05":"こどもの日","2030-05-06":"振替休日","2030-07-15":"海の日","2030-08-11":"山の日","2030-08-12":"振替休日","2030-09-16":"敬老の日","2030-09-23":"秋分の日","2030-10-14":"スポーツの日","2030-11-03":"文化の日","2030-11-04":"振替休日","2030-11-23":"勤労感謝の日"},
};
const HOLIDAYS=Object.assign({},...Object.values(HOLIDAYS_BY_YEAR));
/* 祝日ルール計算（2099年まで） */
(function(){const pad=n=>String(n).padStart(2,"0");const ds=(y,m,d)=>y+"-"+pad(m)+"-"+pad(d);
const nthMon=(y,m,n)=>{const d=new Date(y,m-1,1);let off=(8-d.getDay())%7;return 1+off+(n-1)*7};
const equinox=(y,spring)=>Math.floor((spring?20.8431:23.2488)+0.242194*(y-1980)-Math.floor((y-1980)/4));
for(let y=2031;y<=2099;y++){const h={};
h[ds(y,1,1)]="元日";h[ds(y,1,nthMon(y,1,2))]="成人の日";h[ds(y,2,11)]="建国記念の日";h[ds(y,2,23)]="天皇誕生日";
h[ds(y,3,equinox(y,true))]="春分の日";h[ds(y,4,29)]="昭和の日";h[ds(y,5,3)]="憲法記念日";h[ds(y,5,4)]="みどりの日";h[ds(y,5,5)]="こどもの日";
h[ds(y,7,nthMon(y,7,3))]="海の日";h[ds(y,8,11)]="山の日";h[ds(y,9,nthMon(y,9,3))]="敬老の日";h[ds(y,9,equinox(y,false))]="秋分の日";
h[ds(y,10,nthMon(y,10,2))]="スポーツの日";h[ds(y,11,3)]="文化の日";h[ds(y,11,23)]="勤労感謝の日";
Object.keys(h).sort().forEach(k=>{const d=new Date(k+"T00:00:00");if(d.getDay()===0){let n=new Date(d);do{n.setDate(n.getDate()+1)}while(h[ds(n.getFullYear(),n.getMonth()+1,n.getDate())]);h[ds(n.getFullYear(),n.getMonth()+1,n.getDate())]="振替休日"}});
for(let m=1;m<=12;m++)for(let dd=1;dd<=31;dd++){const d=new Date(y,m-1,dd);if(d.getMonth()!==m-1)continue;const k=ds(y,m,dd);
if(h[k]||d.getDay()===0)continue;const prev=new Date(d);prev.setDate(prev.getDate()-1);const next=new Date(d);next.setDate(next.getDate()+1);
const pk=ds(prev.getFullYear(),prev.getMonth()+1,prev.getDate()),nk=ds(next.getFullYear(),next.getMonth()+1,next.getDate());
if(h[pk]&&h[nk])h[k]="国民の休日"}
Object.assign(HOLIDAYS,h)}})();
/* v883: カスタム祝日の反映は起動時（boot）にも使うため、監査ファイルでなくcoreに置く */
function applyCustomHolidays(){for(const c of data.customHolidays||[]){
 if(c.repeat){for(let y=2026;y<=2099;y++)HOLIDAYS[y+"-"+c.date.slice(5)]=c.name}
 else HOLIDAYS[c.date]=c.name}}

function seed(){return{
 schemaVersion:0,
 profile:{birthYear:"",sex:"",height:"",goalWeight:"",prefecture:"",city:""},
 accounts:[
  {id:"cash",name:"現金",icon:"👛",color:"#3da97c",initial:0,archived:false},
  {id:"bank",name:"銀行口座",icon:"🏦",color:"#3d9dbd",initial:0,archived:false},
  {id:"paypay",name:"PayPay",icon:"📱",color:"#c05a55",initial:0,archived:false},
  {id:"gyomu",name:"業務スーパー",icon:"🏪",color:"#3da97c",initial:0,archived:false},
  {id:"ecos",name:"エコス",icon:"🛒",color:"#3d9dbd",initial:0,archived:false},
  {id:"pasmo",name:"PASMO",icon:"🚃",color:"#3da97c",initial:0,archived:false},
  {id:"credit",name:"クレジットカード",icon:"💳",color:"#8a76d6",initial:0,archived:false}],
 incomeCats:[["生活保護費","🏠","#3da97c"],["作業所B工賃","🛠️","#3d9dbd"],["障害年金","🌷","#d97bb5"],["その他","📦","#8a99b0"]].map(([name,icon,color],i)=>({id:"inc"+i,name,icon,color,archived:false})),
 expenseCats:[["家賃","🏠","#c05a55"],["管理費","🧹","#d3ae4e"],["電気","💡","#d3ae4e"],["ガス","🔥","#d3ae4e"],["水道","💧","#3d9dbd"],["食費","🍚","#3da97c"],["通信費","📶","#8a76d6"],["サブスク","🎬","#d97bb5"],["交通費","🚃","#3da97c"],["雑費","🧺","#71809a"],["返済","💸","#8a76d6"],["その他","📦","#8a99b0"],["タバコ","🚬","#71809a"],["Amazon","🛒","#3d9dbd"]].map(([name,icon,color],i)=>({id:"exp"+i,name,icon,color,archived:false})),
 transactions:[],budgetFood:0,shoppingCart:{items:[],accountId:"paypay",store:""},
 foods:[["白米100g",156,"100g","食べ物","food0"],["白米150g",234,"150g","食べ物","food1"],["食パン6枚切り1枚",158,"1枚","食べ物","food2"],["食パン8枚切り1枚",119,"1枚","食べ物","food11"],["卵",91,"1個","食べ物","food3"],["目玉焼き",90,"1個","食べ物","food10"],["ハム1枚",25,"1枚","食べ物","food16"],["バナナ",93,"1本","食べ物","food4"],["おにぎり",180,"1個","食べ物","food5"],["味噌汁",40,"1杯","食べ物","food6"],["茹でたラーメン",340,"麺1玉（約230g）","食べ物","food9"],["カップ麺",350,"1食","食べ物","food7"],["むね肉100g",108,"皮なし","食べ物","food12"],["牛乳",134,"コップ1杯","飲み物","food8"],["缶コーヒー",60,"1本","飲み物","food13"],["Bブラックコーヒー",7,"紙コップ1杯（約180ml）","飲み物","food14"],["Bカフェオレ",70,"紙コップ1杯（約180ml）","飲み物","food15"]].map(([name,kcal,unit,group,id])=>({id,name,kcal,unit,group,per100:name==="白米100g",archived:false})),
 mealSets:[
  {id:"set-asagohan",name:"朝ごはん",items:[{foodId:"food0",name:"白米100g",kcal:156,qty:1},{foodId:"food10",name:"目玉焼き",kcal:90,qty:1},{foodId:"food16",name:"ハム1枚",kcal:25,qty:1}]},
  {id:"set-bangohan",name:"晩ごはん",items:[{foodId:"",name:"晩ごはん",kcal:500,qty:1}]},
  {id:"set-sagyosho-bento",name:"作業所B弁当",items:[{foodId:"",name:"お弁当",kcal:500,qty:1},{foodId:"food1",name:"白米150g",kcal:234,qty:1},{foodId:"food6",name:"味噌汁",kcal:40,qty:1}]}],
 meals:[],
 exTypes:[
  {id:"walk",name:"散歩",kind:"cardio",met:3,part:"",archived:false},
  {id:"treadmill",name:"トレッドミル",kind:"cardio",met:3,part:"",archived:false},
  {id:"yoga",name:"ヨガ",kind:"cardio",met:2.5,part:"",archived:false},
  {id:"boxercise",name:"ボクササイズ",kind:"cardio",met:6.5,part:"",archived:false},
  {id:"light_work",name:"軽作業",kind:"cardio",met:1.5,part:"座っての軽い作業",archived:false},
  {id:"chest_press",name:"チェストプレス",kind:"strength",met:6,part:"腕",archived:false},
  {id:"lat_pulldown",name:"ラットプルダウン",kind:"strength",met:6,part:"肩・背中",archived:false},
  {id:"leg_press",name:"レッグプレス",kind:"strength",met:6,part:"太もも",archived:false}],
 exLogs:[],
 schedCats:[["ふつう","📌","#8a99b0",false],["イベント","🎉","#d97bb5",true],["病院","🏥","#c05a55",true],["注射","💉","#3d9dbd",true],["更新","📋","#d3ae4e",true],["作業所","🛠️","#3d9dbd",false],["その他","📦","#8a99b0",false]].map(([name,icon,color,countdown],i)=>({id:"sc"+i,name,icon,color,countdown,archived:false})),
 schedules:[],weights:[],
 quickRecords:[
  {id:"quick-bento",kind:"mealSet",setId:"set-sagyosho-bento",setName:"作業所B弁当",mealType:"lunch",label:"作業所B弁当",icon:"🍱"},
  {id:"quick-asagohan",kind:"mealSet",setId:"set-asagohan",setName:"朝ごはん",mealType:"breakfast",label:"朝ごはん",icon:"🌅"},
  {id:"quick-bangohan",kind:"mealSet",setId:"set-bangohan",setName:"晩ごはん",mealType:"dinner",label:"晩ごはん",icon:"🌙"},
  {id:"quick-walk30",kind:"exercise",exTypeId:"walk",minutes:30,label:"散歩30分",icon:"🏃"}],
 water:{},display:{fontScale:"normal",autoNightDark:true,handMode:"left",reduceMotion:false,memoTodoSide:"memo",swipeNav:true},homePins:[],homeLayout:{maxRows:3,widgets:[{id:"weather",visible:false},{id:"progress",visible:false},{id:"quickmemo",visible:false}],apps:[{id:"schedule",visible:false,size:"1x1"},{id:"meal",visible:false},{id:"exercise",visible:false},{id:"memo",visible:false},{id:"trend",visible:false},{id:"finance",visible:false},{id:"budget",visible:false},{id:"contacts",visible:false},{id:"quickinput",visible:false},{id:"settings",visible:false}]},
 fixedDismissed:{},hogo:{rentAid:0,livingAid:0,kanriEstimate:0},debt:{principal:0,payments:[]},savings:{items:[],goal:0,sort:"updated"},setupGuide:{skipped:{},doneSteps:[]},morningChecks:{},bentoDismissed:{},debits:[],usage:{},drafts:{},weatherCache:null,lastBackupAt:"",backupSkipUntil:"",simpleBudget:{items:[]},lightWorkKcalDone:false,defaultListsDone:true,defaultContactFoldersDone:true,folders:[],notes:[],contacts:[],contactCats:[],contactCatsSeeded:false,memoCats:[],memoTpls:[],pendingSends:[]
}}
let storageOK=true;
/* v10.4.0: 保存データの一部が壊れていても（null・文字列など）起動できるよう、
   読み込み時に型を正規化する。壊れた項目だけ初期値・空に戻し、正常な記録はそのまま残す。 */
let normalizeExcludedCount=0;
let normalizeExcludedByKey={};
function normalizeData(d,quiet){
 const isObj=x=>!!x&&typeof x==="object"&&!Array.isArray(x);
 const excluded={};
 const drop=(k,n)=>{if(n>0)excluded[k]=(excluded[k]||0)+n};
 if(!isObj(d)){normalizeExcludedCount=Math.max(normalizeExcludedCount,1);if(!quiet){try{quarantineBrokenData(d,"記録の形が正しくない","読み込み")}catch(e){}window.__LOAD_FAILED=true;storageOK=false;try{logAppError("読み込み","記録の形が正しくないため、保存を止めて起動しました（上書きしません）")}catch(e){}}return seed()}
 const s=seed();
 for(const k in s){
  if(d[k]===undefined){d[k]=s[k];continue}
  if(Array.isArray(s[k])&&!Array.isArray(d[k])){drop(k,1);d[k]=s[k]}
  else if(isObj(s[k])&&!isObj(d[k])){drop(k,1);d[k]=s[k]}
 }
 for(const k of["folders","notes","contacts","memoCats","memoTpls"])
  if(!Array.isArray(d[k])){drop(k,1);d[k]=[]}
 /* 配列の中にnull等が混ざっていると移行処理で落ちるため、オブジェクト以外を取り除く */
 for(const k of["accounts","incomeCats","expenseCats","transactions","foods","mealSets","meals",
  "exTypes","exLogs","schedCats","schedules","weights","quickRecords",
  "debits","folders","notes","contacts","memoCats","memoTpls"])
  if(Array.isArray(d[k])){const before=d[k].length;d[k]=d[k].filter(isObj);drop(k,before-d[k].length)}
 for(const x of d.mealSets)if(!Array.isArray(x.items))x.items=[];for(const x of d.meals)if(!Array.isArray(x.items)){drop("meals.items",1);x.items=[]}
 if(!isObj(d.shoppingCart)||!Array.isArray(d.shoppingCart.items)){drop("shoppingCart",1);d.shoppingCart=s.shoppingCart}
 delete d.sleepLogs;delete d.sleepPending;delete d.conditionLogs;
 /* v914: 旧Todoはテストデータのため完全削除。メモの期限フィールドも除去し、他の記録は触らない */
 delete d.todos;for(const n of d.notes){delete n.due;delete n.dueTime;delete n.todoDone}
 if(!Array.isArray(d.debt.payments)){drop("debt.payments",1);d.debt.payments=[]}
 if(!isObj(d.savings)||(!Array.isArray(d.savings.items)&&!Array.isArray(d.savings.records))){drop("savings.items",1);d.savings={items:[]}}
 if(!isObj(d.setupGuide.skipped)){drop("setupGuide.skipped",1);d.setupGuide.skipped={}}
 if(!Array.isArray(d.setupGuide.doneSteps)){drop("setupGuide.doneSteps",1);d.setupGuide.doneSteps=[]}
 if(d.weatherCache!==null&&!isObj(d.weatherCache)){drop("weatherCache",1);d.weatherCache=null}
 if(!Number.isFinite(Number(d.budgetFood))){drop("budgetFood",1);d.budgetFood=0}
 if(typeof d.lastBackupAt!=="string")d.lastBackupAt="";
 if(!Number.isFinite(Number(d.schemaVersion))||Number(d.schemaVersion)<0)d.schemaVersion=0;
 const total=Object.values(excluded).reduce((a,b)=>a+b,0);
 if(total>0&&!quiet){
  normalizeExcludedCount=total;normalizeExcludedByKey=excluded;
  try{logAppError("読み込み","壊れた項目を"+total+"件除外して起動しました（"+Object.keys(excluded).join("・")+"）")}catch(e){}
 }
 return d;
}
function load(){let raw=null;try{raw=localStorage.getItem(KEY);window.__BOOT_LOCAL_RAW=raw;if(!raw)return seed();const parsed=JSON.parse(raw);window.__BOOT_LOCAL_VALID=!!parsed&&typeof parsed==="object"&&!Array.isArray(parsed);return normalizeData(parsed)}catch(e){try{quarantineBrokenData(raw,e,"読み込み")}catch(_){}storageOK=false;window.__LOAD_FAILED=true;window.__BOOT_LOCAL_VALID=false;return seed()}}
let data=load();
/* v3.2.1: ゴミ箱の自動削除（削除から30日経過で完全削除）。
   対象はお金・食事・運動・予定・メモ・リスト・連絡帳・フォルダ。
   旧Todoデータはv914で完全削除済み（移行時に除去）。 */
function purgeOldTrash(){
 const limit=addDays(today(),-30);
 const expired=x=>!!(x&&x.deletedAt&&String(x.deletedAt).slice(0,10)<limit);
 for(const k of["transactions","meals","exLogs","schedules","notes","contacts"])
  if(Array.isArray(data[k]))data[k]=data[k].filter(x=>!expired(x));
 if(Array.isArray(data.folders)){
  const folderIds=new Set(data.folders.filter(expired).map(f=>f.id));
  if(folderIds.size){
   let changed=true;
   while(changed){changed=false;
    for(const f of data.folders)if(!folderIds.has(f.id)&&folderIds.has(f.parentId)){folderIds.add(f.id);changed=true}}
   data.folders=data.folders.filter(f=>!folderIds.has(f.id));
   for(const k of["notes","contacts"])
    if(Array.isArray(data[k]))data[k]=data[k].filter(x=>!folderIds.has(x.folderId));
  }
 }
}
purgeOldTrash();
/* v7.5.1: 保存失敗を全経路で共通に扱う。
   お金・予定・運動・食事・メモ・連絡帳・設定・記録等は
   すべてこの save() を通る。失敗時は成否を返し、警告バナーを出し続け、
   成功トースト／お祝い表示を出さない（toast/celebrate 側で抑止）。
   保存方式は localStorage のまま変更しない。 */
let saveFailed=false;
/* v10.5.0: 保存失敗時のロールバック用。最後に保存できた内容を保持し、
   保存に失敗したら変更を破棄してこの状態に戻す（画面だけ成功に見せない）。 */
let lastPersistedText=null;
try{lastPersistedText=localStorage.getItem(KEY)}catch(e){}
function rollbackToPersisted(){
 try{
  /* 保存不可の環境でensureFields()を呼ぶと、復旧→保存失敗→復旧の再帰になるため、
     ここでは正規化したデータを戻すだけにする。既存データは削除しない。 */
  data=lastPersistedText?normalizeData(JSON.parse(lastPersistedText)):seed();
 }catch(e){try{data=seed()}catch(_){}
 }
 fillSavedKeys(); /* v006: 巻き戻し先に鍵が無くても、別保存の鍵を表示・利用へ戻す（消さない） */
}
/* v10.4.1: 最後に保存できた時刻。データ本体には入れず、別キーで保持する
   （保存のたびに記録データ自体を書き換えないため）。 */
const LAST_SAVED_KEY=KEY+"-last-saved-at";
let lastSavedAt="";
try{const v=localStorage.getItem(LAST_SAVED_KEY);if(v&&!Number.isNaN(Date.parse(v)))lastSavedAt=v}catch(e){}
function fmtSavedAt(v){
 const d=new Date(v);if(Number.isNaN(d.getTime()))return "";
 const pad=x=>String(x).padStart(2,"0");
 return d.getFullYear()+"年"+(d.getMonth()+1)+"月"+d.getDate()+"日 "+pad(d.getHours())+":"+pad(d.getMinutes());
}
function saveStateLabel(){
 if(saveFailed||!storageOK)return "保存できていません";
 if(!lastSavedAt)return "まだ保存されていません";
 return "✓ 保存済み（"+fmtSavedAt(lastSavedAt)+"）";
}
const SAVE_FAIL_TEXT="⚠️ 保存できなかったため、今の変更は取り消しました。";
function manualHTML(){
let h='<details class="acc"><summary>取説（使い方）'+helpBtn("manual")+'</summary><div class="inner">'+helpBox("manual");
h+=MANUAL_SECTIONS.map(([title,body])=>
'<details class="acc manual-section card-outline-2"><summary>'+esc(title)+'</summary>'
+'<div class="inner">'+readableHTML(body,"manual-readable")+'</div></details>').join("");
return h+"</div></details>";
}
function morningChecksData(){
if(!data.morningChecks||typeof data.morningChecks!=="object"||Array.isArray(data.morningChecks))data.morningChecks={};
return data.morningChecks;
}
function morningItems(now){
now=now||new Date();
const t=dstr(now);
const checks=morningChecksData()[t]||{};
const todays=occurrencesOn(t);
const w=data.weights.find(x=>x.date===t);
const eve=eveNotices(t);
const items=[
{id:"weight",icon:"⚖️",name:"体重",done:!!w,detail:w?w.kg+"kg 記録済み":"まだ記録していません"},
{id:"water",icon:"💧",name:"水",done:waterCupsOn(t)>=1,
detail:waterCupsOn(t)+"杯／目安"+waterTarget().cups+"杯"},
{id:"schedule",icon:"📅",name:"今日の予定",done:todays.length===0||!!checks.schedule,
detail:todays.length?"今日の予定 "+todays.length+"件":"今日の予定はありません",list:todays}
];
if(eve.length)items.push({id:"eve",icon:"",
name:"明日は"+eve.map(n=>n.kind).join("・")+"の日",done:!!checks.eve,
detail:eve.map(n=>n.occ.sched.title+(n.occ.sched.time?"（"+n.occ.sched.time+"〜）":"")).join("、"),list:eve});
return items;
}
function morningRemaining(now){return morningItems(now).filter(i=>!i.done).length}
function morningVisible(now){
now=now||new Date();
return now.getHours()<12&&morningRemaining(now)>0;
}
function morningCheck(kind){
const t=today(),all=morningChecksData();
if(!all[t]||typeof all[t]!=="object"||Array.isArray(all[t]))all[t]={};
all[t][kind]=true;save();
if(morningRemaining()===0)celebrate("朝の確認が全部終わったよ⭐ 今日もいい1日にしよう");
render();
}
function morningListHTML(now,inSheet){
const items=morningItems(now);
let h='<div class="card">'+(inSheet?"":'<h2 class="h2">朝の確認リスト'+helpBtn("morning")+'</h2>'+helpBox("morning"));
for(const it of items){
h+='<div class="row wrap"><span class="grow u-tal" ><b>'
+(it.done?"✓ ":"")+esc(it.name)+'</b><small>'+esc(it.detail)+'</small></span>';
if(it.id==="weight"&&!it.done)
h+='<input type="text" inputmode="decimal" id="morning-weight" placeholder="kg" oninput="formatWeightInput(this)" class="width-96" aria-label="今日の体重">'
+'<button type="button" class="btn" onclick="addWeight(\'morning-weight\')">記録</button>';
else if(it.id==="water"&&!it.done)
h+='<button type="button" class="btn" onclick="addWater(1)">＋1杯</button>';
else if(it.id==="schedule"&&!it.done)
h+='<button type="button" class="btn" onclick="go(\'schedule\')">見る</button>'
+'<button type="button" class="btn" onclick="morningCheck(\'schedule\')">確認した</button>';
else if(it.id==="eve"&&!it.done)
h+='<button type="button" class="btn" onclick="go(\'schedule\')">見る</button>'
+'<button type="button" class="btn" onclick="morningCheck(\'eve\')">確認した</button>';
h+="</div>";
if(it.id==="schedule"&&it.list.length)
h+=it.list.map(o=>{const done=(o.sched.doneDates||[]).includes(today());
return '<button type="button" class="schedtap indent-block" aria-label="予定の詳細を開く" onclick="openSchedDetail(\''+o.sched.id+"','"+today()+"')\">"+'<span class="tagchip sched">予定</span> <small class="inline">'+esc(schedTimeText(o))+'</small> <b class="sched-inline-title'+(done?" done-title":"")+'">'+(done?"✓ ":"")+esc(o.sched.title)+(done?' <span class="scheddone-label">✓ 完了</span>':"")+'</b></button>' }).join("");
}
if(items.every(i=>i.done))h+='<p class="okline">全部済んでいます⭐</p>';
return h+"</div>";
}
function exportHTML(){return ''}
/* ---------- v7.4.0: このアプリについて・エラーの記録 ---------- */
function storageProbe(){
 try{
  const k=KEY+"-probe";
  localStorage.setItem(k,"1");localStorage.removeItem(k);
  return storageOK&&!saveFailed;
 }catch(e){return false}
}
function fmtBytes(bytes){
 if(bytes>=1048576)return (bytes/1048576).toFixed(2)+"MB";
 return Math.max(1,Math.round(bytes/1024))+"KB";
}
function dataBytes(){
 try{return new Blob([JSON.stringify(data)]).size}
 catch(e){return JSON.stringify(data).length}
}
function errorLogBytes(){
 try{return new Blob([localStorage.getItem(ERR_KEY)||""]).size}catch(e){return 0}
}
function fmtErrWhen(iso){
 const d=new Date(iso);
 if(isNaN(d))return String(iso).slice(0,16).replace("T"," ");
 const p=n=>String(n).padStart(2,"0");
 return d.getFullYear()+"年"+(d.getMonth()+1)+"月"+d.getDate()+"日 "+p(d.getHours())+":"+p(d.getMinutes());
}
/* v8.2.4: 更新ボタン。押したら「しばらくお待ちください」を出し、
   読み直したあとに「更新完了（バージョン）」を表示する。
   バージョンが変わっていない場合も、そのことが分かる表示にする。 */
const UPDATE_PENDING_KEY=KEY+"-update-pending";
function showUpdatePopup(title,msg,waiting){
 /* 監査中は画面に出さない。監査が実際の復元経路を通ると
    「復元しましたが、件数が違います」等の結果ポップアップが実機に残ってしまうため */
 if(typeof __auditSuppressDialogs!=="undefined"&&__auditSuppressDialogs>0){__auditDialogSeen.push("updatePopup:"+String(title));return}
 try{
  let wrap=document.getElementById("update-popup");
  if(!wrap){wrap=document.createElement("div");wrap.id="update-popup";document.body.appendChild(wrap)}
  wrap.innerHTML='<div class="update-popup-wrap'+(!waiting&&!msg?" version-only-wrap":"")+'" role="alertdialog" aria-label="'+esc(title)+'">'
      +'<div class="update-popup'+(!waiting&&!msg?" version-only":"")+'">' 
   
   +'<b>'+esc(title)+'</b><p>'+esc(msg)+'</p>'
   
   +'</div></div>';
  if(!waiting)setTimeout(closeUpdatePopup,2000);
 }catch(e){}
}
function closeUpdatePopup(){
 const wrap=document.getElementById("update-popup");
 if(wrap)wrap.innerHTML="";
}

function isTextEntryEl(el){
 if(!el||typeof el!=="object")return false;
 if(el.isContentEditable)return true;
 const tag=String(el.tagName||"").toUpperCase();
 if(tag==="TEXTAREA"||tag==="SELECT")return true;
 if(tag!=="INPUT")return false;
 const type=String(el.type||"text").toLowerCase();
 return !["checkbox","radio","button","submit","reset","file","range","color","hidden","image"].includes(type);
}
function syncVisualViewportVars(){
 try{
  if(typeof window==="undefined"||!window.visualViewport||typeof document==="undefined"||!document.documentElement)return;
  const vv=window.visualViewport,st=document.documentElement.style;
  /* v832: iOSではキーボード表示でinnerHeight自体が縮む場合があり、
     innerHeight基準だと--kb-hが小さくなってツールバーが
     キーボード／アクセサリバーの後ろに隠れる。レイアウト高さの
     最大値（キーボードを閉じた時の高さ）を基準にする（回転時は幅でリセット） */
  const _w=window.innerWidth||0;
  if(window._layoutW&&_w&&window._layoutW!==_w)window._layoutH=window.innerHeight||0;
  window._layoutW=_w;
  window._layoutH=Math.max(window._layoutH||0,window.innerHeight||0);
  if(st&&st.setProperty){st.setProperty("--vv-h",Math.round(vv.height)+"px");st.setProperty("--vv-top",Math.round(vv.offsetTop||0)+"px");st.setProperty("--kb-h",Math.max(0,Math.round((window._layoutH||window.innerHeight||0)-(vv.offsetTop||0)-vv.height))+"px")}
 }catch(e){}
}
function setKeyboardOpen(open){
 if(typeof document!=="undefined"&&document.documentElement&&document.documentElement.classList)
  document.documentElement.classList.toggle("kb-open",!!open);
 syncVisualViewportVars();
}
let kbCloseTimer=null;
function keyboardFocusIn(e){
 if(!isTextEntryEl(e&&e.target))return;
 if(kbCloseTimer){clearTimeout(kbCloseTimer);kbCloseTimer=null}
 setKeyboardOpen(true);
}
function keyboardFocusOut(){
 if(kbCloseTimer)clearTimeout(kbCloseTimer);
 /* ボタンへタップが移る間に欄が跳ねないよう、少し待ってから戻す */
 kbCloseTimer=setTimeout(()=>{
  kbCloseTimer=null;
  const ae=(typeof document!=="undefined")?document.activeElement:null;
  if(!isTextEntryEl(ae))setKeyboardOpen(false);
 },300);
}
function keyboardViewportChanged(){
 syncVisualViewportVars();
 if(typeof window==="undefined"||!window.visualViewport||!window.innerHeight)return;
 const vv=window.visualViewport;
 if(vv.height<window.innerHeight*0.75)setKeyboardOpen(true);
 else if(!isTextEntryEl(typeof document!=="undefined"?document.activeElement:null))setKeyboardOpen(false);
}
/* v10.4.0: 起動時に例外が出ても真っ白にせず、復旧の案内を出す */
function recoverToHome(){
 try{tab="home";if(typeof _lastAppHTML!=="undefined")_lastAppHTML=null;render()}catch(e){showBootRecovery(e)}
}
function showBootRecovery(e){
 try{logAppError("起動","起動に失敗しました："+((e&&e.message)||e))}catch(_){}
 try{if(typeof _lastAppHTML!=="undefined")_lastAppHTML=null;if(typeof _lastNavHTML!=="undefined")_lastNavHTML=null}catch(_){}
 try{
  const app=$("app");
  if(!app)return;
  const detail=String((e&&e.message)||e||"不明なエラー").slice(0,200);
  app.innerHTML='<div class="card margin-16"><h2>⚠️ データの読み込みに失敗しました</h2>'
   +'<p>保存データが壊れている可能性があります。記録はまだ消えていません。</p>'
   +'<p class="muted">原因の記録：'+esc(detail)+'</p>'
   +'<p class="muted">まず再読み込みを試してください。直らない場合は、バックアップファイルから復元できます。'
   +'念のため、今の保存データをコピーして残すこともできます。</p>'
   +'<button type="button" class="btn full primary" onclick="recoverToHome()">ホームへ戻る</button>'
   +'<button type="button" class="btn full u-mt10" onclick="location.reload()">再読み込みする</button>'
   +'<label class="btn full update-now-btn">バックアップから復元する'
   +'<input type="file" accept=".json,application/json" class="hidden" onchange="importBackup(this)"></label>'
   +'<button type="button" class="btn full u-mt10"  onclick="copyStoredRawData()">今の保存データをコピーする</button>'
   +'</div>';
 }catch(_){}
}
function copyStoredRawData(){
 let raw="";
 try{raw=localStorage.getItem(KEY)||""}catch(e){}
 copyText(raw||"（保存データがありません）");
}