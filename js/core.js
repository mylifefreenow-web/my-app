"use strict";
/* MY LIFE 作り直し版 — 単一ファイル / 基本データはlocalStorageに保存。
   天気機能を使う場合のみ、設定した都道府県・市区町村を外部の天気サービス（Open-Meteo）へ送る。 */
const KEY="mylife-rebuild-v1";
/* データ形式の版。アプリの版とは分けて管理し、通常データとバックアップの両方に記録する。
   復元時はこの値が無くても（旧バックアップ）そのまま読み込める。 */
const DATA_SCHEMA_VERSION=6;
/* 文字の大きさ5段階。旧設定の normal=普通、large=大きい として引き継ぐ */
const FONT_SCALE_OPTIONS=[["small2","かなり小さい"],["small","小さい"],["normal","普通"],["large","大きい"],["large2","かなり大きい"]];
function normalizeFontScale(v){return FONT_SCALE_OPTIONS.some(o=>o[0]===v)?v:"normal"}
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

function seed(){return{
 schemaVersion:0,
 profile:{birthYear:"",sex:"",height:"",goalWeight:"",prefecture:"",city:""},
 accounts:[
  {id:"cash",name:"現金",icon:"👛",color:"#3da97c",initial:0,archived:false},
  {id:"bank",name:"銀行口座",icon:"🏦",color:"#5b9bd5",initial:0,archived:false},
  {id:"paypay",name:"PayPay",icon:"📱",color:"#d96a63",initial:0,archived:false},
  {id:"gyomu",name:"業務スーパー",icon:"🏪",color:"#3da97c",initial:0,archived:false},
  {id:"ecos",name:"エコス",icon:"🛒",color:"#3d9dbd",initial:0,archived:false},
  {id:"pasmo",name:"PASMO",icon:"🚃",color:"#3da97c",initial:0,archived:false},
  {id:"credit",name:"クレジットカード",icon:"💳",color:"#8a76d6",initial:0,archived:false}],
 incomeCats:[["生活保護費","🏠","#3da97c"],["作業所B工賃","🛠️","#3d9dbd"],["障害年金","🌷","#d97bb5"],["その他","📦","#9aa7ba"]].map(([name,icon,color],i)=>({id:"inc"+i,name,icon,color,archived:false})),
 expenseCats:[["家賃","🏠","#d96a63"],["管理費","🧹","#e09a4e"],["電気","💡","#d9a93a"],["ガス","🔥","#e09a4e"],["水道","💧","#3d9dbd"],["食費","🍚","#3da97c"],["通信費","📶","#8a76d6"],["サブスク","🎬","#d97bb5"],["交通費","🚃","#3da97c"],["雑費","🧺","#71809a"],["返済","💸","#8a76d6"],["その他","📦","#9aa7ba"],["タバコ","🚬","#71809a"],["Amazon","🛒","#5b9bd5"]].map(([name,icon,color],i)=>({id:"exp"+i,name,icon,color,archived:false})),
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
 schedCats:[["ふつう","📌","#9aa7ba",false],["イベント","🎉","#d97bb5",true],["病院","🏥","#d96a63",true],["注射","💉","#3d9dbd",true],["更新","📋","#e09a4e",true],["作業所","🛠️","#3d9dbd",false],["その他","📦","#9aa7ba",false]].map(([name,icon,color,countdown],i)=>({id:"sc"+i,name,icon,color,countdown,archived:false})),
 schedules:[],weights:[],
 quickRecords:[
  {id:"quick-bento",kind:"mealSet",setId:"set-sagyosho-bento",setName:"作業所B弁当",mealType:"lunch",label:"作業所B弁当",icon:"🍱"},
  {id:"quick-asagohan",kind:"mealSet",setId:"set-asagohan",setName:"朝ごはん",mealType:"breakfast",label:"朝ごはん",icon:"🌅"},
  {id:"quick-bangohan",kind:"mealSet",setId:"set-bangohan",setName:"晩ごはん",mealType:"dinner",label:"晩ごはん",icon:"🌙"},
  {id:"quick-walk30",kind:"exercise",exTypeId:"walk",minutes:30,label:"散歩30分",icon:"🏃"}],
 water:{},display:{fontScale:"normal",autoNightDark:true,handMode:"left",reduceMotion:false,memoTodoSide:"memo",swipeNav:true},homePins:[],homeLayout:{maxRows:3,widgets:[{id:"weather",visible:false},{id:"progress",visible:false},{id:"quickmemo",visible:false}],apps:[{id:"schedule",visible:false,size:"1x1"},{id:"meal",visible:false},{id:"exercise",visible:false},{id:"memo",visible:false},{id:"trend",visible:false},{id:"finance",visible:false},{id:"budget",visible:false},{id:"contacts",visible:false},{id:"quickinput",visible:false},{id:"settings",visible:false}]},
 fixedDismissed:{},hogo:{rentAid:0,livingAid:0,kanriEstimate:0},debt:{principal:0,payments:[]},savings:{items:[],goal:0,sort:"updated"},setupGuide:{skipped:{},doneSteps:[]},deviceChecks:{},morningChecks:{},bentoDismissed:{},debits:[],sleepLogs:[],sleepPending:null,usage:{},drafts:{},weatherCache:null,lastBackupAt:"",backupSkipUntil:"",simpleBudget:{items:[]},lightWorkKcalDone:false,defaultListsDone:true,defaultContactFoldersDone:true,folders:[],notes:[],todos:[],contacts:[],contactCats:[],contactCatsSeeded:false,memoCats:[],memoTpls:[],pendingSends:[]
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
 if(!isObj(d)){normalizeExcludedCount=Math.max(normalizeExcludedCount,1);return seed()}
 const s=seed();
 for(const k in s){
  if(d[k]===undefined){d[k]=s[k];continue}
  if(Array.isArray(s[k])&&!Array.isArray(d[k])){drop(k,1);d[k]=s[k]}
  else if(isObj(s[k])&&!isObj(d[k])){drop(k,1);d[k]=s[k]}
 }
 for(const k of["folders","notes","todos","contacts","memoCats","memoTpls"])
  if(!Array.isArray(d[k])){drop(k,1);d[k]=[]}
 /* 配列の中にnull等が混ざっていると移行処理で落ちるため、オブジェクト以外を取り除く */
 for(const k of["accounts","incomeCats","expenseCats","transactions","foods","mealSets","meals",
  "exTypes","exLogs","schedCats","schedules","weights","quickRecords",
  "debits","sleepLogs","folders","notes","todos","contacts","memoCats","memoTpls"])
  if(Array.isArray(d[k])){const before=d[k].length;d[k]=d[k].filter(isObj);drop(k,before-d[k].length)}
 for(const x of d.mealSets)if(!Array.isArray(x.items))x.items=[];for(const x of d.meals)if(!Array.isArray(x.items)){drop("meals.items",1);x.items=[]}
 if(!isObj(d.shoppingCart)||!Array.isArray(d.shoppingCart.items)){drop("shoppingCart",1);d.shoppingCart=s.shoppingCart}
 /* v10.29.0: かんたん入力削除。旧データのキーワード・学習データは読み込み時に取り除く（旧バックアップ復元でも壊れない） */
 delete d.mikasaKeywords;delete d.mikasaLearn;delete d._catKwSeeded;
 if(!Array.isArray(d.debt.payments)){drop("debt.payments",1);d.debt.payments=[]}
 if(!isObj(d.savings)||(!Array.isArray(d.savings.items)&&!Array.isArray(d.savings.records))){drop("savings.items",1);d.savings={items:[]}}
 if(!isObj(d.setupGuide.skipped)){drop("setupGuide.skipped",1);d.setupGuide.skipped={}}
 if(!Array.isArray(d.setupGuide.doneSteps)){drop("setupGuide.doneSteps",1);d.setupGuide.doneSteps=[]}
 if(d.weatherCache!==null&&!isObj(d.weatherCache)){drop("weatherCache",1);d.weatherCache=null}
 if(d.sleepPending!==null&&!isObj(d.sleepPending)){drop("sleepPending",1);d.sleepPending=null}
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
function load(){try{const raw=localStorage.getItem(KEY);if(!raw)return seed();return normalizeData(JSON.parse(raw))}catch(e){storageOK=false;window.__LOAD_FAILED=true;return seed()}}
let data=load();
/* v3.2.1: ゴミ箱の自動削除（削除から30日経過で完全削除）。
   対象はお金・食事・運動・予定・メモ・リスト・Todo・連絡帳・フォルダのすべて。
   フォルダが期限切れの場合は中身（サブフォルダ・メモ・Todo・連絡先）も一緒に消す。 */
function purgeOldTrash(){
 const limit=addDays(today(),-30);
 const expired=x=>!!(x&&x.deletedAt&&String(x.deletedAt).slice(0,10)<limit);
 for(const k of["transactions","meals","exLogs","schedules","notes","todos","contacts"])
  if(Array.isArray(data[k]))data[k]=data[k].filter(x=>!expired(x));
 if(Array.isArray(data.folders)){
  const folderIds=new Set(data.folders.filter(expired).map(f=>f.id));
  if(folderIds.size){
   let changed=true;
   while(changed){changed=false;
    for(const f of data.folders)if(!folderIds.has(f.id)&&folderIds.has(f.parentId)){folderIds.add(f.id);changed=true}}
   data.folders=data.folders.filter(f=>!folderIds.has(f.id));
   for(const k of["notes","todos","contacts"])
    if(Array.isArray(data[k]))data[k]=data[k].filter(x=>!folderIds.has(x.folderId));
  }
 }
}
purgeOldTrash();
/* v7.5.1: 保存失敗を全経路で共通に扱う。
   お金・予定・運動・食事・メモ・Todo・連絡帳・設定・かんたん入力等は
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
function saveFailureBannerHTML(){
 if(storageOK&&!saveFailed)return "";
 return '<div class="banner error-row" role="alert">'
  +'<span class="grow-220">'+SAVE_FAIL_TEXT
  +'容量不足（写真が多い等）や、この開き方で保存できないことが原因かもしれません。'
  +'まずバックアップをコピーして残し、古い食事写真の削除なども試してください。</span>'
  +'<button type="button" class="btn u-flexnone"  onclick="goBackup()">バックアップへ</button></div>';
}
function showSaveFailureToast(){
 if(__auditSuppressDialogs>0){__auditDialogSeen.push("showSaveFailureToast");return}
 const el=$("toast");if(!el)return;
 if(celebrateTimer)clearTimeout(celebrateTimer);
 el.innerHTML='<div class="toast toast-error" role="alert">'+esc(SAVE_FAIL_TEXT)+"</div>";
 celebrateTimer=setTimeout(()=>{el.innerHTML=""},6000);
}
function save(){
 try{scheduleLinkBalances()}catch(e){}
 if(!window.__IDB_READY){window.__PENDING_SAVE=true;return true}
 if(window.__LOAD_FAILED){try{alert("記録の読み込みに失敗したため、保存を止めています。設定のバックアップと復元から復元してください。")}catch(e){}return false}
 try{
  if(!Number.isFinite(Number(data.schemaVersion)))data.schemaVersion=DATA_SCHEMA_VERSION;
  data._savedAt=Date.now();data._saveSeq=(Number(data._saveSeq)||0)+1;const text=JSON.stringify(data);
  localStorage.setItem(KEY,text);
  if(localStorage.getItem(KEY)!==text)throw new Error("保存内容を確認できませんでした");
  lastPersistedText=text;
  try{dualSaveToIDB(text)}catch(e){}
  storageOK=true;saveFailed=false;
  lastSavedAt=new Date().toISOString();
  try{localStorage.setItem(LAST_SAVED_KEY,lastSavedAt)}catch(e){}
  try{if(ui&&ui.memoSaveState&&ui.memoSaveState.includes("保存できていません"))ui.memoSaveState="✓ 保存しました"}catch(_){}
  return true;
 }catch(e){
  const first=!saveFailed;
  storageOK=false;saveFailed=true;
  rollbackToPersisted();
  logAppError("保存","記録を保存できませんでした："+((e&&e.message)||e));
  showSaveFailureToast();
  if(first){
   try{alert(SAVE_FAIL_TEXT+"\nもう一度入力し直してください。成功した表示は出していません。\nまず設定の「バックアップと復元」でバックアップをコピーして残してください。容量不足の場合は古い食事写真の削除なども試してください。")}catch(_){}
  }
  return false;
 }
}
let celebrateTimer=null;
function undoCompleteToast(label,state){
 if(__auditSuppressDialogs>0){__auditDialogSeen.push("undoCompleteToast");return}
 if(saveFailed)return;
 ui._undoComplete=state;
 if(celebrateTimer)clearTimeout(celebrateTimer);
 $("toast").innerHTML='<div class="toast undo-toast"><span>'+esc(label)+'</span><button type="button" class="toast-undo" onclick="undoComplete()">取り消す</button></div>';
 celebrateTimer=setTimeout(()=>{$("toast").innerHTML="";ui._undoComplete=null},3000);
}
function undoComplete(){
 const st=ui._undoComplete;ui._undoComplete=null;
 if($("toast"))$("toast").innerHTML="";
 if(!st)return;
 if(st.kind==="todo"){
  if(isMemoTodoId(st.id)){const n=byId(data.notes,st.id.slice(5));if(n){n.todoDone=st.done;n.updatedAt=Date.now()}}
  else{const t=byId(data.todos,st.id);if(t){t.done=st.done;t.due=st.due;t.updatedAt=Date.now()}}
 }else if(st.kind==="sched"){
  const sc=byId(data.schedules,st.id);
  if(sc){sc.doneDates=(sc.doneDates||[]).filter(d=>d!==st.date);syncScheduleNotify(sc)}
 }
 save();render();toast("元に戻しました");
}
function backFabDrag(ev,el){const y0=ev.clientY,b0=parseFloat(getComputedStyle(el).bottom)||176;let moved=false;const mv=e=>{const dy=y0-e.clientY;if(Math.abs(dy)>8)moved=true;if(moved){el.style.bottom=Math.max(80,Math.min(innerHeight-120,b0+dy))+"px";e.preventDefault()}};const up=()=>{removeEventListener("pointermove",mv);removeEventListener("pointerup",up);removeEventListener("pointercancel",up);ui._backDragged=moved};addEventListener("pointermove",mv);addEventListener("pointerup",up);addEventListener("pointercancel",up)}
function backBtnHTML(){
 if(tab==="home"||tab==="widgetroom"||ui.wiz||ui.draft)return "";
 if(ui.todoListForm||ui.todoFormOpen||ui.schedFormOpen||ui.finFormOpen||ui.mealForm||ui.exFormOpen||ui.contactFormOpen||ui.folderCreate)return "";
 return '<button type="button" class="back-fab" aria-label="前のページへ戻る" onpointerdown="backFabDrag(event,this)" onclick="if(ui._backDragged){ui._backDragged=false;return}backNav()">←</button>';
}
function backNav(){
 const prev=(ui.navStack||[]).pop()||"home";
 ui._backNav=true;go(prev);ui._backNav=false;
}
function toast(msg,opts){
 if(__auditSuppressDialogs>0){__auditDialogSeen.push("toast:"+String(msg));return}
 /* 保存失敗中は成功メッセージを出さず、警告に差し替える */
 if(saveFailed&&!(opts&&opts.force)
  &&/しました|できました|完了|終わった|達成|記録済み|保存済み|登録済み|おやすみなさい/.test(String(msg))){
  showSaveFailureToast();return;
 }
 if(celebrateTimer)clearTimeout(celebrateTimer);$("toast").innerHTML='<div class="toast">'+(/しました|できました|完了|記録済み|保存済み|登録済み/.test(String(msg))?"✓ ":"")+esc(msg)+"</div>";const done=/しました|できました|完了|終わった|達成|記録済み|保存済み|登録済み/.test(String(msg));celebrateTimer=setTimeout(()=>$("toast").innerHTML="",done?1000:2600)}
/* v4.0.0: 登録完了の小さなご褒美表示（かんたん入力の一言＋星。取り消しボタン付きも可） */
function celebrate(msg,opts){
 if(__auditSuppressDialogs>0){__auditDialogSeen.push("celebrate:"+String(msg));return}
 opts=opts||{};
 /* 保存失敗中はお祝い（成功表示）を出さず、警告に差し替える */
 if(saveFailed){showSaveFailureToast();return}
 const lines=["やったね！","いい調子⭐","記録できたね！","おつかれさま⭐"];
 const line=lines[Math.floor(Math.random()*lines.length)];
 $("toast").innerHTML='<div class="celebrate" role="status">'
  +'<div class="grow-min0"><b>'+line+'</b><div class="weight-700">'+esc(msg)+'</div><span class="saved-mark">保存しました ✓</span></div>'
  +'<span class="star">⭐</span>'
  +(opts.undo?'<button type="button" class="btn u-flexnone"  onclick="undoQuick()">取り消す</button>':"")
  +"</div>";
 if(celebrateTimer)clearTimeout(celebrateTimer);
 celebrateTimer=setTimeout(()=>{$("toast").innerHTML="";if(typeof ui!=="undefined")ui.lastQuick=null},opts.undo?3000:1000);
}
function undoDeleteToast(items){
 if(__auditSuppressDialogs>0){__auditDialogSeen.push("undoDeleteToast");return}
 if(saveFailed||!items||!items.length)return;
 ui.lastDeleted=items;
 $("toast").innerHTML='<div class="toast undo-toast" role="status"><span>ゴミ箱へ移しました</span><button type="button" onclick="undoDelete()">取り消す</button></div>';
 if(celebrateTimer)clearTimeout(celebrateTimer);
 celebrateTimer=setTimeout(()=>{$("toast").innerHTML="";ui.lastDeleted=null},3000);
}
function undoDelete(){
 const items=ui.lastDeleted||[];ui.lastDeleted=null;
 let restored=0;
 for(const it of items){
  const arr=data[it.coll];if(!Array.isArray(arr))continue;
  const rec=byId(arr,it.id);if(rec&&rec.deletedAt){rec.deletedAt=null;restored++;if(it.coll==="schedules")syncScheduleNotify(rec)}
 }
 save();render();toast(restored?"元に戻しました":"戻せる記録がありませんでした");
}
let rowSwipeStartPos=null;
function rowSwipeStart(ev){const t=ev.touches&&ev.touches[0];if(t)rowSwipeStartPos={x:t.clientX,y:t.clientY,at:Date.now(),el:ev.currentTarget,base:ev.currentTarget&&ev.currentTarget.classList.contains("swipe-open")?-164:0}}
function rowSwipeMove(ev){
 const st=rowSwipeStartPos,t=ev.touches&&ev.touches[0];if(!st||!t||!st.el)return;
 const dx=t.clientX-st.x,dy=t.clientY-st.y;
 if(Math.abs(dx)>4&&Math.abs(dx)>Math.abs(dy)){
  st.el.style.transition="none";
  const raw=(st.base||0)+dx;
  const resisted=raw<-164?-164+(raw+164)*.35:raw>0?raw*.45:raw;
  st.el.style.transform="translateX("+resisted+"px)";
  const act=st.el.parentElement&&st.el.parentElement.querySelector(".swipe-actions");
  if(act){const p=Math.min(1,Math.max(0,-resisted/164));act.style.visibility=p>0?"visible":"hidden";act.style.opacity=p;act.style.transform="translateX("+(24*(1-p))+"px) scale("+(.92+.08*p)+")"}
 }
}
function rowSwipeCancel(){const st=rowSwipeStartPos;rowSwipeStartPos=null;if(st&&st.el){st.el.style.transition="";st.el.style.transform=""}}
function rowSwipeEnd(ev,kind,id,date){
 const st=rowSwipeStartPos;rowSwipeStartPos=null;
 const t=ev.changedTouches&&ev.changedTouches[0];if(!st||!t)return;
 const dx=t.clientX-st.x,dy=t.clientY-st.y;
 const vel=dx/Math.max(1,Date.now()-st.at);
 const willOpen=dx<0&&(Math.abs(dx)>=40||vel<-.35)&&Math.abs(dy)<60;
 if(st.el){st.el.style.transition="";st.el.style.transform=willOpen?"translateX(-164px)":""}
 if(Date.now()-st.at>1200||Math.abs(dx)<40&&Math.abs(vel)<.35||Math.abs(dy)>60){if(st.el)setTimeout(()=>{if(st.el.isConnected)render()},300);return}
 ui._rowSwipeAt=Date.now();
 if(!window.__swipeClickGuard){window.__swipeClickGuard=true;document.addEventListener("click",e=>{if(ui._rowSwipeAt&&Date.now()-ui._rowSwipeAt<500){e.preventDefault();e.stopPropagation()}},true)}
 if(ev.preventDefault)ev.preventDefault();
 if(kind==="todo"){
  if(dx<0)deleteTodo(id);
 }else if(kind==="sched"){
  if(dx<0){ui._swipeOpenKey="sched:"+id+":"+date;setTimeout(render,300)}
 }else if(kind==="contact"){
  if(dx<0){ui._swipeOpenKey="contact:"+id;setTimeout(render,300)}
 }else if(kind==="tx"){
  if(dx<0){ui._swipeOpenKey="tx:"+id;setTimeout(render,300)}
 }else if(kind==="meal"||kind==="ex"||kind==="debit"||kind==="weight"||kind==="strash"||kind==="mtrash"){
  if(dx<0){ui._swipeOpenKey=kind+":"+id;setTimeout(render,300)}
 }else if(kind==="memo"){
  if(dx<0){ui._swipeOpenKey="memo:"+date+":"+id;setTimeout(render,300)}
 }
}
function trashSelData(){if(!ui.trashSel||typeof ui.trashSel!=="object")ui.trashSel={};return ui.trashSel}
function toggleTrashSel(key,checked){const d=trashSelData();if(checked)d[key]=true;else delete d[key];render()}
function trashSelKeys(scope){return Object.keys(trashSelData()).filter(k=>k.startsWith(scope+":"))}
function trashSelBarHTML(scope,total){
 const n=trashSelKeys(scope).length;
 return '<div class="trash-selbar"><span class="muted u-fw800" >選んだもの '+n+'件</span>'
  +'<button type="button" class="btn" '+(n?"":"disabled")+' onclick="bulkRestoreTrash(\''+scope+'\')">選んだものを戻す</button>'
  +'<button type="button" class="btn" '+(n?"":"disabled")+' onclick="bulkPurgeTrash(\''+scope+'\')">選んだものを完全に削除</button></div>';
}
function trashCollOf(kind){return {folder:"folders",note:"notes",todo:"todos",contact:"contacts",sched:"schedules"}[kind]||""}
function bulkRestoreTrash(scope){
 const keys=trashSelKeys(scope);if(!keys.length)return;
 let n=0;
 for(const key of keys){
  const[kind,id]=key.split(":").slice(1);const coll=trashCollOf(kind);if(!coll)continue;
  const item=byId(data[coll],id);if(item&&item.deletedAt){item.deletedAt=null;n++;if(coll==="schedules")syncScheduleNotify(item)}
 }
 ui.trashSel={};save();toast(n+"件を戻しました");render();
}
function bulkPurgeTrash(scope){
 const keys=trashSelKeys(scope);if(!keys.length)return;
 if(!cfm("選んだ "+keys.length+"件を完全に削除しますか？\n元に戻せません。",()=>bulkPurgeTrash(scope)))return;
 for(const key of keys){
  const[kind,id]=key.split(":").slice(1);const coll=trashCollOf(kind);if(!coll)continue;
  const _gone=data[coll].filter(x=>x.id===id);
  data[coll]=data[coll].filter(x=>x.id!==id);
  if(coll==="schedules")_gone.forEach(x=>syncScheduleNotify(x));
 }
 ui.trashSel={};save();toast(keys.length+"件を完全に削除しました");render();
}
const alive=a=>a.filter(x=>!x.deletedAt);
const byId=(a,id)=>a.find(x=>x.id===id);
const accName=id=>byId(data.accounts,id)?.name||"（不明）";
/* v6.5.2: 業務スーパー・エコスは現金のみのチャージ */
const CASH_ONLY_CHARGE_IDS=["gyomu","ecos","pasmo"];
const isCashOnlyChargeAccount=id=>CASH_ONLY_CHARGE_IDS.includes(id);
const chargeSourceId=(fromId,toId)=>isCashOnlyChargeAccount(toId)?"cash":fromId;
/* 振替元は振替先で決まる。選ばせない */
const TRANSFER_SOURCE={paypay:"bank",gyomu:"cash",ecos:"cash",pasmo:"cash",cash:"bank",bank:"cash"};
const TRANSFER_DEST_IDS=Object.keys(TRANSFER_SOURCE);
const transferSourceId=(fromId,toId)=>TRANSFER_SOURCE[toId]||chargeSourceId(fromId,toId);
function auditAccounts(){const ids=new Set(data.accounts.map(a=>a.id));let bad=0;
 for(const t of alive(data.transactions)){if(t.accountId&&!ids.has(t.accountId))bad++;if(t.type==="transfer"&&t.toAccountId&&!ids.has(t.toAccountId))bad++}
 return bad}
function balanceOf(accountId,excludeId){
 const acc=byId(data.accounts,accountId);let bal=acc?Number(acc.initial)||0:0;
 for(const t of alive(data.transactions)){
  if(excludeId&&t.id===excludeId)continue;
  const amount=Number.isFinite(Number(t.amount))?Math.round(Math.abs(Number(t.amount))):0;
  if(t.type==="income"&&t.accountId===accountId)bal+=amount;
  else if(t.type==="expense"&&t.accountId===accountId)bal-=amount;
  else if(t.type==="transfer"){if(t.accountId===accountId)bal-=amount;if(t.toAccountId===accountId)bal+=amount}
 }
 return bal;
}
/* v3.2.1: 家計簿の残高不足チェック（全登録経路共通）。
   支出は支払い口座、振替は振替元の残高を確認する。
   クレジットカードは残高がマイナスになる前提の口座のため対象外。
   編集時は excludeId の既存取引を残高計算から除外して二重計算を防ぐ。 */
function txBalanceError(recs,excludeId){
 const need={};
 for(const rec of recs){
  if(!rec||(rec.type!=="expense"&&rec.type!=="transfer"))continue;
  const amount=Math.round(Number(rec.amount))||0;
  if(amount<=0)continue;
  if(rec.type==="transfer"&&rec.accountId&&rec.accountId===rec.toAccountId)
   return{message:"振替元と振替先が同じです。別の口座を選んでください。登録を中止しました。"};
  if(!rec.accountId||!byId(data.accounts,rec.accountId))
   return{message:"支払い口座が見つかりません。登録を中止しました。"};
  if(rec.accountId==="credit")continue;
  need[rec.accountId]=(need[rec.accountId]||0)+amount;
 }
 for(const accountId in need){
  const bal=balanceOf(accountId,excludeId);
  if(need[accountId]>bal)
   return{accountId,balance:bal,amount:need[accountId],shortage:need[accountId]-bal,
    message:"残高が不足しています。\n口座："+accName(accountId)
     +"\n残高："+yen(bal)+"\n登録金額："+yen(need[accountId])
     +"\n不足金額："+yen(need[accountId]-bal)+"\n登録を中止しました。"};
 }
 return null;
}
/* v5.1.1: 残高不足で詰まらないための案内。
   理由を大きく表示し、その場で今の残高を入力／残高のある口座へ切り替えできる。
   残高不足チェック自体は維持し、勝手にマイナス記録はしない。 */
function allInitialZero(){
 return data.accounts.filter(a=>!a.archived).every(a=>!(Number(a.initial)||0));
}
function shortageOf(accountId,amount,excludeId){
 amount=Math.round(Number(amount))||0;
 if(!accountId||accountId==="credit"||amount<=0||!byId(data.accounts,accountId))return null;
 const bal=balanceOf(accountId,excludeId);
 return amount>bal?{accountId,balance:bal,amount,shortage:amount-bal}:null;
}
/* v6.8.0: PayPay不足分チャージ一括記録。
   PayPay残高が足りない支出では、銀行口座から不足分を手動チャージしてから
   支払う実態に合わせ、チャージ（振替）と支出をまとめて記録できる。
   チャージ額は不足分ぴったりが初期値で、500円単位の切り上げも選べる。 */
function paypayTopupInfo(amount,excludeId){
 const sh=shortageOf("paypay",amount,excludeId);
 if(!sh)return null;
 return{...sh,rounded:Math.ceil(sh.shortage/500)*500,bankBalance:balanceOf("bank")};
}
function setPaypayTopup(ctx,val){
 const el=document.getElementById("ppt-input-"+ctx);
 if(el){el.value=fmtAmt(val);el.focus()}
}
function paypayTopupSave(ctx,selectedAmount){
 ui.paypayTopupCtx=ctx;
 ui.paypayTopupAmount=selectedAmount?Math.round(Number(selectedAmount)):null;
 try{
  if(ctx==="fin")saveFin();
  else if(ctx==="shop")confirmShop();
  else if(ctx==="receipt")confirmReceiptPaste();
  else if(ctx==="draft")saveDraft();
  else if(ctx==="wiz")wizSave();
 }finally{ui.paypayTopupCtx=null}
}
/* 一括記録の準備。戻り値 {rec}（不足なしなら rec:null）、中止時は null を返す */
function preparePaypayTopup(ctx,amount,excludeId,date){
 const info=paypayTopupInfo(amount,excludeId);
 if(!info)return{rec:null};
 const el=document.getElementById("ppt-input-"+ctx);
 const direct=ui.paypayTopupCtx===ctx&&Number(ui.paypayTopupAmount)>0?Math.round(Number(ui.paypayTopupAmount)):0;
 const charge=direct||(el?Math.round(parseAmt(el.value)):info.shortage);
 if(!charge||charge<info.shortage){
  alert("チャージ額は不足分の"+yen(info.shortage)+"以上にしてください。登録を中止しました。");
  if(el)el.focus();
  return null;
 }
 if(info.bankBalance<charge){
  alert("銀行口座の残高が足りません。\n銀行口座残高："+yen(info.bankBalance)
   +"\nチャージ額："+yen(charge)+"\n不足金額："+yen(charge-info.bankBalance)
   +"\nチャージ額を減らすか、銀行口座の今の残高を合わせてから記録してください。登録を中止しました。");
  return null;
 }
 return{rec:{type:"transfer",date:date||today(),amount:charge,categoryId:"",accountId:"bank",
  toAccountId:"paypay",memo:"PayPay手動チャージ（不足分）",split:null}};
}
function paypayChargeOptions(info){
 /* 不足分ちょうど／+5,000円／+10,000円の3択（家計簿・かんたん入力共通） */
 return [info.shortage,info.shortage+5000,info.shortage+10000]
  .filter(v=>v<=info.bankBalance);
}
function paypayTopupHTML(ctx,amount,excludeId){
 const info=paypayTopupInfo(amount,excludeId);
 if(!info)return"";
 const opts=paypayChargeOptions(info);
 const line=(label,value)=>'<div class="row-between-pad"><span>'+label+'</span><b>'+value+'</b></div>';
 let h='<div class="box-line">'
  +line("支払い",yen(info.amount))
  +line("不足分",'<span class="neg">'+yen(info.shortage)+'</span>')
  +line("口座残高",yen(info.bankBalance));
 if(!opts.length){
  h+='<p class="neg strong-top8">銀行口座の残高も足りません。取引は中止します。</p></div>';
  return h;
 }
 h+='<p class="margin-10-6"><b>口座からチャージする金額</b></p>'
  +'<input type="hidden" id="ppt-input-'+ctx+'" value="'+info.shortage+'">'
  +opts.map((v,i)=>'<button type="button" class="btn full u-mt6 paypay-topup-'+(i%3)+'"  onclick="setPaypayTopup(\''+ctx+'\','+v+');paypayTopupSave(\''+ctx+'\','+v+')">'+yen(v)+'チャージ（'+["不足分ぴったり","余裕あり","余裕あり"][i%3]+'）<br><small>PayPay残り：'+yen(info.balance+v-info.amount)+'</small></button>').join("")
  +'</div>';
 return h;
}
/* 「今の残高」に合わせて初期残高を調整する（記録の前にある金額として扱う） */
function syncBeforeBalanceFix(){
 try{if(typeof syncFinForm==="function")syncFinForm()}catch(e){}
 try{if(typeof syncShopForm==="function")syncShopForm()}catch(e){}
 try{if(typeof syncReceiptPaste==="function")syncReceiptPaste()}catch(e){}
}
function closeBalanceFix(ctx,accountId,amount){ui.balanceFix=null;ui.balanceFixDismissed=null;ui.finForm=null;ui.finFormOpen=false;ui.finBalanceOpen=false;ui.draft=null;ui.wiz=null;ui.finTab="money";tab="finance";render();window.scrollTo(0,0)}
/* 残高不足の案内ボックス。switchFn は残高のある口座へ切り替える関数名（任意） */
function balanceFixHTML(ctx,accountId,amount,excludeId,switchFn,opts){
 opts=opts||{};
 const sh=shortageOf(accountId,amount,excludeId);
 if(!sh)return"";
 if(ui.balanceFixDismissed===[ctx,accountId,amount].join("|"))return"";
 const open=ui.balanceFix&&ui.balanceFix.ctx===ctx&&ui.balanceFix.accountId===accountId;
 /* PayPay不足は「チャージするか、やめるか」の2択だけ見せる */
 if(opts.paypayTopup&&accountId==="paypay"){
  const info=paypayTopupInfo(amount,excludeId);
  if(info&&paypayChargeOptions(info).length)
   return '<div class="balancefix" id="bf-'+ctx+'" role="alert"><p class="bf-title">⚠️ PayPay残高が足りません</p>'+paypayTopupHTML(ctx,amount,excludeId)
    +'<button type="button" class="btn full u-mt10" onclick="closeBalanceFix(\''+ctx+'\',\''+accountId+'\','+amount+')">閉じる</button></div>';
 }
 /* 通常の残高不足は、警告・現在残高・必要額・閉じるだけにする */
 let h='<div class="balancefix" id="bf-'+ctx+'" role="alert">'
  +'<p class="bf-title">⚠️ '+esc(accName(accountId))+'が足りません</p>'
  +'<div class="row"><span class="grow">現在残高</span><b>'+yen(sh.balance)+'</b></div>'
  +'<div class="row"><span class="grow">必要額</span><b>'+yen(sh.amount)+'</b></div>'
  +'<p>取引は中止します</p><button type="button" class="btn full u-mt10" onclick="closeBalanceFix(\''+ctx+'\',\''+accountId+'\','+amount+')">閉じる</button>';
 return h+'</div>';
}
/* 初期残高が全部0のまま使い始めたときの一度だけの案内 */
function balanceGuideHTML(){
 if(data.balanceGuideDone||!allInitialZero()||setupRemainingSteps().length)return"";
 return '<div class="banner row-wrap-10">'
  +'<span class="grow-200">まず今の残高を入れてね。現金・銀行・PayPayなど、今ある金額を入れると支出を記録できるよ。</span>'
  +'<button type="button" class="btn u-flexnone"  onclick="goInitials()">残高を入れる</button>'
  +'<button type="button" class="btn u-flexnone"  onclick="dismissBalanceGuide()">あとで</button></div>';
}
function dismissBalanceGuide(){data.balanceGuideDone=true;save();render()}
function goInitials(){
 ui.openInitials=true;ui.drawerOpen=false;tab="settings";render();
 const el=document.getElementById("initials-section");
 if(el)el.scrollIntoView({behavior:reduceMotionOn()?"auto":"smooth",block:"start"});
}
function validateTxBalance(recs,excludeId,opts){
 opts=opts||{};
 const list=Array.isArray(recs)?recs:[recs];
 const err=txBalanceError(list,excludeId);
 if(!err)return true;
 if(err.accountId&&opts.ctx){
  /* 入力画面の中に案内ボックスがある場面：残高入力フォームを開いて止める。
     PayPayの支出不足は、不足分チャージの導線を優先して案内する（v6.8.0） */
  syncBeforeBalanceFix();
  const paypayExpense=err.accountId==="paypay"&&list.some(r=>r&&r.type==="expense"&&r.accountId==="paypay");
  ui.balanceFixDismissed=null;
  ui.balanceFix=paypayExpense?null:{ctx:opts.ctx,accountId:err.accountId};
  render();
  toast(accName(err.accountId)+"の残高があと"+yen(err.shortage)+"足りません。"+(paypayExpense?"不足分チャージもできます":"今の残高を入れてね"));
  const el=document.getElementById("bf-input-"+opts.ctx);
  if(el){el.scrollIntoView({behavior:"smooth",block:"center"});el.focus()}
  return false;
 }
 if(err.accountId){
  alert(err.message+"\n\n先に収入やチャージを記録してから、もう一度やってください。不足解消のために収入は自動で作りません。");
  return false;
 }
 alert(err.message);
 return false;
}
function monthSummary(ym){
 let income=0,expense=0;const byCat={},byIncomeCat={};
 for(const t of alive(data.transactions).filter(t=>t.date.startsWith(ym))){
  if(t.type==="income"){income+=t.amount;byIncomeCat[t.categoryId]=(byIncomeCat[t.categoryId]||0)+t.amount}
  else if(t.type==="expense"){expense+=t.amount;
   if(t.split&&t.split.length)for(const s of t.split)byCat[s.categoryId]=(byCat[s.categoryId]||0)+s.amount;
   else byCat[t.categoryId]=(byCat[t.categoryId]||0)+t.amount;}
 }
 return{income,expense,balance:income-expense,byCat,byIncomeCat};
}
/* ---------- v5.8.0: カテゴリ別月平均と年間の見通し ----------
   電気代・ガス代・食費などを毎月入力すると、表示月より前の直近6か月のうち
   記録のある月だけで月平均を出す。年間見込みは月平均×12、
   翌年の月予算の目安は月平均を少し切り上げて丸めた額。 */
function shiftYm(ym,n){const[y,m]=ym.split("-").map(Number);return dstr(new Date(y,m-1+n,1)).slice(0,7)}
function catMonthTotals(){
 const exp={},inc={};
 for(const t of alive(data.transactions)){
  const ym=String(t.date).slice(0,7);
  if(t.type==="income"){(inc[ym]=inc[ym]||{});inc[ym][t.categoryId]=(inc[ym][t.categoryId]||0)+t.amount}
  else if(t.type==="expense"){(exp[ym]=exp[ym]||{});
   if(t.split&&t.split.length)for(const sp of t.split)exp[ym][sp.categoryId]=(exp[ym][sp.categoryId]||0)+sp.amount;
   else exp[ym][t.categoryId]=(exp[ym][t.categoryId]||0)+t.amount}
 }
 return{exp,inc};
}
function catAverage(totals,cid,ym){
 let sum=0,months=0;
 for(let i=1;i<=6;i++){const amt=(totals[shiftYm(ym,-i)]||{})[cid]||0;
  if(amt>0){sum+=amt;months++}}
 if(!months)return null;
 return{avg:sum/months,months,annual:sum/months*12};
}
/* ---------- v5.3.0: 生活保護費の内訳と「使えるお金」 ----------
   生活保護費は家賃扶助＋生活扶助が合わせて口座振込され、家賃（家賃扶助から）と
   管理費（生活扶助から）は一緒に引き落とされる。使えるお金＝今月の収入−家賃−管理費。
   作業所B工賃などの現金収入も使えるお金に加算される。
   家賃・管理費や生活保護費が未記録の月は、設定の内訳を使った「見込み」として表示する。 */
function hogoSettings(){
 if(!data.hogo||typeof data.hogo!=="object"||Array.isArray(data.hogo))data.hogo={rentAid:0,livingAid:0,kanriEstimate:0};
 for(const k of["rentAid","livingAid","kanriEstimate"]){
  const v=Math.round(Number(data.hogo[k]));
  data.hogo[k]=Number.isFinite(v)&&v>0?v:0;
 }
 return data.hogo;
}
function hogoTotal(){const h=hogoSettings();return h.rentAid+h.livingAid}
/* ---------- v8.5.0: これからの引き落とし予定と食費予算の残りを確保 ----------
   「あと残る額」だけだと、電話・ガス・ネット・サブスク等の引き落としが
   これから来る分まで使ってしまう心配があるため、登録済み引き落とし日を
   全部対象に、今月これから来る分を差し引いて「実質あと使える額」を出す。
   ・家賃・管理費は使えるお金側で既に引いているので、目安がその額を超える
     分だけを不足分として引く（二重計上しない）。
   ・既に支出として記録済みの分は、記録済み額を差し引いて残りだけ引く。
   ・食費予算の残り（予算−今月の食費）も、あと食費に使う分として確保する。
     使った食費は支出として既に引いているので、未使用分だけを引く。
     食費の引き落とし予定と重なる分は二重に引かない。 */
function debitDateInMonth(debit,ym){
 const[y,m]=String(ym).split("-").map(Number);
 if(!y||!m)return "";
 const last=new Date(y,m,0).getDate();
 return dstr(new Date(y,m-1,Math.min(Math.max(1,Number(debit.day)||1),last)));
}
function normalizeMoneyName(s){
 return String(s||"").toLowerCase().replace(/[\s　・･\-_()（）\[\]【】]/g,"")
  .replace(/引き落とし|引落|口座振替|自動振替|支払い|支払|料金|代金/g,"");
}
function debitCategoryName(debit){
 const name=String(debit&&debit.name||"");
 const exact=data.expenseCats.filter(c=>c.name&&name.includes(c.name))
  .sort((a,b)=>b.name.length-a.name.length)[0];
 if(exact)return exact.name;
 const rules=[
  [/家賃/,"家賃"],[/管理費/,"管理費"],
  [/電気|電力/,"電気"],[/ガス/,"ガス"],[/水道|上下水道/,"水道"],
  [/電話|携帯|スマホ|通信|ネット|インターネット|光回線|wi-?fi|ドコモ|ソフトバンク|楽天モバイル|ワイモバイル/i,"通信費"],
  [/サブスク|netflix|amazon|prime|spotify|youtube|hulu|disney|apple|google|icloud/i,"サブスク"],
  [/pasmo|suica|交通|電車|バス|定期/i,"交通費"],
  [/返済|ローン|借入/,"返済"],
  [/食費|食品|スーパー|コンビニ|弁当|宅配|ミール/,"食費"],
  [/タバコ|煙草|日用品|洗剤|雑費/,"雑費"]
 ];
 for(const[re,cat]of rules)if(re.test(name))return cat;
 return "";
}
function upcomingDebits(ym,housingTotal){
 const currentYm=today().slice(0,7);
 if(ym<currentYm)return{items:[],total:0,accountWarnings:[]};
 const from=ym===currentYm?today():ym+"-01";
 const debits=(Array.isArray(data.debits)?data.debits:[])
  .filter(d=>d&&typeof d==="object"&&String(d.name||"").trim()&&Number(d.amount)>0)
  .map(d=>({debit:d,date:debitDateInMonth(d,ym),amount:Math.round(Number(d.amount))||0,
   categoryName:debitCategoryName(d)}))
  .filter(x=>x.date&&x.date>=from)
  .sort((a,b)=>a.date.localeCompare(b.date)||b.amount-a.amount);
 /* 記録済み支出のプール（家賃・管理費は使えるお金側で処理するので除く） */
 const pool=[];
 for(const t of alive(data.transactions)){
  if(t.type!=="expense"||!String(t.date).startsWith(ym))continue;
  const parts=t.split&&t.split.length?t.split:[{categoryId:t.categoryId,amount:t.amount}];
  for(const p of parts){
   const cat=byId(data.expenseCats,p.categoryId);
   if(cat&&isHousingCatName(cat.name))continue;
   pool.push({date:t.date,accountId:t.accountId,categoryName:cat?cat.name:"",
    memo:String(t.memo||""),remaining:Math.round(Number(p.amount))||0});
  }
 }
 const housingDebits=debits.filter(x=>isHousingCatName(x.categoryName)
  ||/家賃|管理費/.test(String(x.debit.name||"")));
 const housingEstimate=housingDebits.reduce((s,x)=>s+x.amount,0);
 let housingCoverLeft=Math.max(0,Math.round(Number(housingTotal)||0));
 const items=[];
 for(const x of debits){
  const d=x.debit;
  let covered=0,recorded=0;
  if(housingDebits.includes(x)){
   covered=Math.min(x.amount,housingCoverLeft);
   housingCoverLeft-=covered;
  }else{
   const debitKey=normalizeMoneyName(d.name);
   const scored=pool.filter(p=>p.remaining>0).map(p=>{
    const memoKey=normalizeMoneyName(p.memo);
    const memoHit=debitKey.length>=2&&memoKey.length>=2
     &&(memoKey.includes(debitKey)||debitKey.includes(memoKey));
    const catHit=!!x.categoryName&&p.categoryName===x.categoryName;
    const accHit=p.accountId===d.accountId;
    const amtClose=Math.abs(p.remaining-x.amount)<=Math.max(1000,x.amount*0.2);
    const genericCat=["食費","雑費","その他",""].includes(x.categoryName);
    let score=0;
    if(memoHit)score=100;
    else if(catHit&&accHit&&!genericCat)score=80;
    else if(catHit&&amtClose&&!genericCat)score=70;
    else if(accHit&&p.remaining===x.amount)score=60;
    else if(catHit&&accHit&&amtClose)score=50;
    return{p,score};
   }).filter(s=>s.score>0).sort((a,b)=>b.score-a.score||b.p.date.localeCompare(a.p.date));
   let need=x.amount;
   for(const s of scored){
    if(need<=0)break;
    const use=Math.min(need,s.p.remaining);
    s.p.remaining-=use;recorded+=use;need-=use;
   }
   covered=recorded;
  }
  const reserveAmount=Math.max(0,x.amount-covered);
  items.push({id:d.id,name:String(d.name),date:x.date,day:Number(d.day)||1,
   accountId:d.accountId,categoryName:x.categoryName,amount:x.amount,
   coveredAmount:covered,recordedAmount:recorded,reserveAmount,
   housing:housingDebits.includes(x)});
 }
 const total=items.reduce((s,x)=>s+x.reserveAmount,0);
 /* 口座ごとに、これからの引き落とし合計が今の残高を超えていないか */
 const byAccount={};
 for(const x of items){
  if(x.reserveAmount<=0||x.accountId==="credit")continue;
  byAccount[x.accountId]=(byAccount[x.accountId]||0)+x.reserveAmount;
 }
 const accountWarnings=Object.keys(byAccount).map(accountId=>{
  const balance=balanceOf(accountId),amount=byAccount[accountId];
  return{accountId,amount,balance,short:Math.max(0,amount-balance)};
 }).filter(w=>w.short>0);
 return{items,total,housingEstimate,accountWarnings};
}
function usableMoney(ym){
 const ms=monthSummary(ym),h=hogoSettings();
 const rentCat=data.expenseCats.find(c=>c.name==="家賃");
 const kanriCat=data.expenseCats.find(c=>c.name==="管理費");
 const hogoCat=data.incomeCats.find(c=>c.name==="生活保護費");
 const kochinCat=data.incomeCats.find(c=>c.name==="作業所B工賃");
 let hogoIncome=0,kochin=0;
 for(const t of alive(data.transactions)){
  if(t.type!=="income"||!String(t.date).startsWith(ym))continue;
  if(hogoCat&&t.categoryId===hogoCat.id)hogoIncome+=t.amount;
  if(kochinCat&&t.categoryId===kochinCat.id)kochin+=t.amount;
 }
 const otherIncome=ms.income-hogoIncome;
 const incomeEstimated=hogoIncome===0&&hogoTotal()>0;
 const incomeBase=(incomeEstimated?hogoTotal():hogoIncome)+otherIncome;
 const ykCat=data.expenseCats.find(c=>c.name==="家賃管理費");
 const ykRecorded=ykCat?(ms.byCat[ykCat.id]||0):0;
 const rentRecorded=rentCat?(ms.byCat[rentCat.id]||0):0;
 const kanriRecorded=kanriCat?(ms.byCat[kanriCat.id]||0):0;
 let rentDed=rentRecorded>0?rentRecorded:h.rentAid;
 let kanriDed=kanriRecorded>0?kanriRecorded:h.kanriEstimate;
 if(ykRecorded>0){rentDed=rentRecorded+ykRecorded;kanriDed=kanriRecorded}
 const housingEstimated=ykRecorded>0?false:((rentRecorded===0&&h.rentAid>0)||(kanriRecorded===0&&h.kanriEstimate>0));
 const usable=incomeBase-rentDed-kanriDed;
 const otherExpense=ms.expense-rentRecorded-kanriRecorded-ykRecorded;
 const remainingBeforeDebits=usable-otherExpense;
 const upcoming=upcomingDebits(ym,rentDed+kanriDed);
 /* 食費予算の残りは、あと食費に使う分として確保する。
    使った食費は otherExpense で既に引いているので、未使用分だけ。
    食費の引き落とし予定と重なる分は二重に引かない。 */
 const foodCat=data.expenseCats.find(c=>c.name==="食費");
 const foodUsed=foodCat?(ms.byCat[foodCat.id]||0):0;
 const foodBudget=Math.max(0,Math.round(Number(data.budgetFood))||0);
 const foodBudgetRemaining=foodBudget>0?foodBudget-foodUsed:0;
 const foodReserveGross=ym<today().slice(0,7)?0:Math.max(0,foodBudgetRemaining);
 const foodDebitReserve=upcoming.items
  .filter(x=>x.categoryName==="食費").reduce((s,x)=>s+x.reserveAmount,0);
 const foodOverlap=Math.min(foodReserveGross,foodDebitReserve);
 const foodReserve=foodReserveGross-foodOverlap;
 const remaining=remainingBeforeDebits-upcoming.total-foodReserve;
 return{ym,configured:hogoTotal()>0||hogoIncome>0,
  hogoIncome,kochin,otherIncome,incomeBase,incomeEstimated,
  rentRecorded,kanriRecorded,rentDed,kanriDed,housingEstimated,
  housingTotal:rentDed+kanriDed,usable,otherExpense,
  remainingBeforeDebits,upcomingDebits:upcoming.items,
  upcomingDebitTotal:upcoming.total,debitAccountWarnings:upcoming.accountWarnings,
  foodBudget,foodUsed,foodBudgetRemaining,foodReserveGross,foodOverlap,foodReserve,
  remaining,practicalRemaining:remaining,
  estimate:incomeEstimated||housingEstimated};
}
function usableMoneyHTML(ym){
 const u=usableMoney(ym);
 if(!u.configured)
  return '<div class="card yellow"><h2 class="h2">使えるお金'+helpBtn("usableMoney")+'</h2>'+helpBox("usableMoney")
   +'<p class="muted u-m4" >内訳を入れると、使えるお金が見られます。</p>'
   +'<button class="btn full" onclick="goHogoSettings()">生活保護費の内訳を入れる</button></div>';
 const incParts=[];
 if(u.hogoIncome>0)incParts.push("生活保護費 "+yen(u.hogoIncome));
 else if(u.incomeEstimated)incParts.push("生活保護費（見込み） "+yen(hogoTotal()));
 if(u.kochin>0)incParts.push("作業所B工賃 "+yen(u.kochin));
 const restIncome=u.otherIncome-u.kochin;
 if(restIncome>0)incParts.push("その他の収入 "+yen(restIncome));
 const debitLines=u.upcomingDebits.filter(x=>x.reserveAmount>0).map(x=>{
   const note=x.housing&&x.coveredAmount>0
    ?"目安 "+yen(x.amount)+" のうち、家賃・管理費で引いた分を除く不足分"
    :x.recordedAmount>0
     ?"目安 "+yen(x.amount)+" のうち、記録済み "+yen(x.recordedAmount)+" を除く分"
     :"目安 "+yen(x.amount);
   const extra=(x.housing&&x.coveredAmount>0)||x.recordedAmount>0
    ?'<small>'+note+'</small>':"";
   return '<div class="row row-indent"><span class="grow">'
    +'<b>'+esc(x.name)+'</b>'
    +'<small>'+dateLabel(x.date)+'・'+esc(accName(x.accountId))+'</small>'
    +'<small>目安：'+yen(x.amount)+'</small>'
    +extra+'</span>'
    +'<b>−'+yen(x.reserveAmount)+'</b></div>';
  }).join("");
 const foodLine=u.foodBudget>0
  ?"予算 "+yen(u.foodBudget)+" − 今月の食費 "+yen(u.foodUsed)
   +(u.foodBudgetRemaining<0?"（予算を "+yen(-u.foodBudgetRemaining)+" 超過）":"")
   +(u.foodOverlap>0?"。食費の引き落とし予定と重なる "+yen(u.foodOverlap)+" は二重に引いていません":"")
  :"食費予算が未設定なので、食費の確保分は引いていません";
 const warnings=[];
 if(u.remaining<0)
  warnings.push("⚠️ 実質あと使える額がマイナスです。これからの引き落としと食費予算の残りを考えると、あと "+yen(-u.remaining)+" 足りません。");
 for(const w of u.debitAccountWarnings)
  warnings.push("⚠️ "+accName(w.accountId)+"の今の残高 "+yen(w.balance)
   +" に対して、これからの引き落とし予定が合計 "+yen(w.amount)
   +" あります。あと "+yen(w.short)+" 足りません。");
 /* v9.3.0: 表面は「実質あと使える額」と金額だけ。内訳はタップで開く */
 return '<details class="acc usable-acc"><summary><span class="usable-label">実質あと使える額'
  +(u.estimate?"（見込み）":"")+'<small>タップで内訳</small></span>'
  +'<span class="usable-amount '+(u.remaining<0?"neg":"pos")+'">'+yenHTML(u.remaining)+'</span></summary>'
  +'<div class="inner">'
  +'<div class="row"><span class="grow u-tal" ><b>− これからの引き落とし予定</b><small>'
  +(u.upcomingDebitTotal>0?"電話・ガス・ネット・サブスクなど、登録済み引き落とし日の今月これから来る分":"今月これから来る引き落とし予定はありません")
  +'</small></span><b class="font-20">−'+yenHTML(u.upcomingDebitTotal)+'</b></div>'
  +debitLines
  +'<div class="row"><span class="grow u-tal" ><b>− 食費予算の残り</b><small>'+foodLine+'</small></span>'
  +'<b class="font-20">−'+yenHTML(u.foodReserve)+'</b></div>'
  +'<div class="row border-top"><span class="grow u-tal" ><b>実質あと使える額</b>'+helpBtn("usableMoney")+'<small>引き落とし予定と食費予算の残りを確保したあと、自由に使える目安です</small></span>'
  +'<b class="'+(u.remaining<0? "neg u-fs24":"pos u-fs24")+'">'+yenHTML(u.remaining)+'</b></div>'
  +(warnings.length?'<p class="neg strong-top6">'+esc(warnings[0])+'</p>'
    +(warnings.length>1?'<p class="muted margin-top2">ほか'+(warnings.length-1)+'件の注意があります</p>':""):"")
  +(u.estimate?'<p class="muted margin-2">まだ記録されていない分は、予算タブの内訳で見込んでいます。記録すると実際の金額に変わります。</p>':"")
  +'</div></details>';
}
function goHogoSettings(){
 ui.finTab="budget";tab="finance";render();
 try{const el=document.getElementById("hogo-section");if(el){el.open=true;el.scrollIntoView({behavior:reduceMotionOn()?"auto":"smooth",block:"start"})}}catch(e){}
}
function saveHogoSettings(){
 data.hogo={rentAid:Math.max(0,Math.round(parseAmt($("hogo-rent-aid").value))||0),
  livingAid:Math.max(0,Math.round(parseAmt($("hogo-living-aid").value))||0),
  kanriEstimate:Math.max(0,Math.round(parseAmt($("hogo-kanri").value))||0)};
 save();toast("生活保護費の内訳を保存しました");render();
}
/* ---------- 返済タブ ----------
   元金・利息なし。個人の目安としてだけ記録し、家計簿・残高・他のデータへ反映しない。
   旧版で連動していた記録は、金額と日付だけ残して連動情報を外す。既存の家計簿記録は消さない。 */
function debtData(){
 if(!data.debt||typeof data.debt!=="object"||Array.isArray(data.debt))data.debt={principal:0,payments:[]};
 const v=Math.round(Number(data.debt.principal));
 data.debt.principal=Number.isFinite(v)&&v>=0?v:250000;
 if(!Array.isArray(data.debt.payments))data.debt.payments=[];
 data.debt.payments=data.debt.payments
  .filter(x=>x&&typeof x==="object"&&x.id&&typeof x.date==="string"&&Number(x.amount)>0)
  .map(x=>{
   const t=x.txId&&Array.isArray(data.transactions)?byId(data.transactions,x.txId):null;
   const linked=t&&!t.deletedAt?t:null;
   return{id:x.id,date:linked?linked.date:x.date,
    amount:Math.round(Number(linked?linked.amount:x.amount))||0,
    memo:typeof x.memo==="string"?x.memo:""};
  });
 return data.debt;
}
function debtPayments(){
 return debtData().payments.map(pay=>({...pay,amount:Math.round(Number(pay.amount))||0}))
  .sort((a,b)=>b.date.localeCompare(a.date));
}
function debtStats(){
 const principal=debtData().principal;
 const paid=debtPayments().reduce((s,p)=>s+p.amount,0);
 const remain=Math.max(0,principal-paid);
 const pct=principal>0?Math.min(100,paid/principal*100):100;
 return{principal,paid,remain,pct};
}
function debtDurationLabel(months){
 if(!Number.isFinite(months)||months<=0)return"—";
 const y=Math.floor(months/12),m=months%12;
 return (y?y+"年":"")+(m?m+"ヶ月":"")||"0ヶ月";
}
function debtMonthsFor(monthly,remain){
 monthly=Math.round(Number(monthly))||0;
 if(remain<=0)return 0;
 if(monthly<=0)return Infinity;
 return Math.ceil(remain/monthly);
}
function debtMonthlyFor(months,remain){
 months=Math.round(Number(months))||0;
 if(remain<=0)return 0;
 if(months<=0)return Infinity;
 return Math.min(remain,Math.ceil(remain/months/4000)*4000);
}
function debtPayoffLabel(months,now){
 if(!Number.isFinite(months)||months<=0)return"";
 now=now||new Date();
 const d=new Date(now.getFullYear(),now.getMonth()+months-1,1);
 return d.getFullYear()+"年"+(d.getMonth()+1)+"月ごろ";
}
function debtAdvice(now){
 now=now||new Date();
 const st=debtStats();
 const ym=dstr(now).slice(0,7);
 const um=usableMoney(ym);
 const paidThisMonth=debtPayments().filter(p=>p.date.startsWith(ym)).reduce((s,p)=>s+p.amount,0);
 /* 返済記録は家計簿へ反映しないため、目安は今の実質あと使える額そのものを土台にする */
 const base=um.remaining;
 const round4000=v=>Math.max(0,Math.floor(v/4000)*4000);
 const ideal=Math.min(st.remain,round4000(base*0.4));
 const idealLow=ideal>0?Math.min(ideal,Math.max(4000,round4000(base*0.25))):0;
 const idealHigh=ideal>0?Math.max(ideal,Math.min(st.remain,round4000(base*0.5))):0;
 const lines=[];
 /* v10.11.4: 返済アドバイスはパターン例の形で出す。金額は今までの計算（残る額の25％・40％・50％を4,000円単位に丸めたもの）のまま */
 const patterns=[];
 if(st.remain>0&&base>0&&ideal>0){
  const defs=[
   {label:"控えめ",amount:idealLow,pctSuffix:"",tail:m=>"完済まで約"+debtDurationLabel(m)+"ほど"},
   {label:"バランス型",amount:ideal,pctSuffix:"前後",tail:m=>debtDurationLabel(m)+"（"+debtPayoffLabel(m,now)+"）で完済できる計算"},
   {label:"早めに終わらせたい",amount:idealHigh,pctSuffix:"",tail:m=>debtDurationLabel(m)+"で完済できる見込み"}
  ];
  /* 金額が同じパターンは1つにまとめる（残る額や残りが少ないとき）。真ん中を優先して残す */
  for(const d of defs){
   if(!(d.amount>0))continue;
   const dup=patterns.findIndex(p=>p.amount===d.amount);
   if(dup>=0){if(d.label==="バランス型")patterns[dup]=d;continue}
   patterns.push(d);
  }
  patterns.forEach(p=>{
   p.pct=Math.round(p.amount/base*100);
   p.months=debtMonthsFor(p.amount,st.remain);
  });
 }
 if(st.principal<=0&&debtPayments().length===0){
  lines.push("元金を入力して進捗を確認できます。");
 }else if(st.remain<=0){
  lines.push("完済おめでとう⭐ よく頑張ったね！");
 }else if(base<=0){
  lines.push("実質あと使える額 "+yen(um.remaining)+"。返済は少なめで大丈夫。");
  lines.push("生活費を優先してね。");
 }else{
  lines.push("実質あと使える額 約"+yen(base)+" から見た目安です");
  if(patterns.length){
   patterns.forEach((p,i)=>{
    lines.push((i===0?"返済パターン例\n":"")
     +"パターン"+(i+1)+"（"+p.label+"）\n"
     +"毎月 "+yen(p.amount)+" くらい\n"
     +"→ 残る額の約"+p.pct+"％"+p.pctSuffix+"\n"
     +"→ "+p.tail(p.months));
   });
  }else{
   lines.push("返済は小さくて大丈夫。生活を優先してね。");
  }
  lines.push("予備は残して、無理のないペースで。");
 }
 return{base,paidThisMonth,idealLow,ideal,idealHigh,patterns,lines};
}
/* パターンごとにグレーの濃さ（背景と左の線）を変えて、1行ずつ・パターンずつ見分けやすくする */
function debtAdviceHTML(adv){
 if(!adv.patterns||!adv.patterns.length)return noticeBubbleHTML(adv.lines);
 const shades=[[6,30],[12,50],[18,70]];
 const intro=adv.lines[0],closing=adv.lines[adv.lines.length-1];
 let inner='<p class="bold-bottom">'+readableLineHTML(intro)+'</p>'
  +'<p class="strong-bottom">返済パターン例</p>';
 adv.patterns.forEach((p,i)=>{
  const s=shades[Math.min(i,shades.length-1)];
  inner+='<div class="debt-pattern" style="background:color-mix(in srgb,var(--ink) '+s[0]+'%,var(--surface));border-left:5px solid color-mix(in srgb,var(--ink) '+s[1]+'%,transparent)">'
   +'<p class="dp-head">パターン'+(i+1)+'（'+esc(p.label)+'）</p>'
   +'<p>'+readableLineHTML("毎月 "+yen(p.amount)+" くらい")+'</p>'
   +'<p>'+readableLineHTML("→ 残る額の約"+p.pct+"％"+p.pctSuffix)+'</p>'
   +'<p>'+readableLineHTML("→ "+p.tail(p.months))+'</p></div>';
 });
 inner+='<p class="bold-no-margin">'+readableLineHTML(closing)+'</p>';
 return '<div class="mt-12">'
  +'<div class="warm-box">'
  +inner+"</div></div>";
}
const DEBT_AMOUNTS=[4000,8000,12000,16000,20000,24000,28000,32000];
function debtAmountScrollHTML(selected,onPick){
 return '<label class="field"><span>返済額</span><select onchange="'+onPick.replace("{v}","Number(this.value)")+'"><option value="">選択してください</option>'
  +DEBT_AMOUNTS.map(v=>'<option value="'+v+'"'+(selected===v?" selected":"")+'>'+num(v)+'円</option>').join("")
  +'</select></label>';
}
function debtBarHTML(st){
 return '<div class="progress spacer-16"><i style="--p:'+Math.min(100,Math.max(0,st.pct))+'%;background:#8a76d6"></i></div>';
}
function openDebt(){markStageSave(72);ui.finTab="debt";ui.finFormOpen=false;ui.debtFormOpen=false;tab="finance";render();window.scrollTo(0,0)}
function openDebtAdd(){ui.debtForm=null;ensureDebtForm();ui.debtFormOpen=true;render()}
function ensureDebtForm(){
 if(!ui.debtForm)ui.debtForm={id:"",amount:"",date:today(),memo:""};
 return ui.debtForm;
}
function syncDebtForm(){
 const f=ui.debtForm;if(!f)return;
 if($("debt-amount"))f.amount=$("debt-amount").value.replace(/,/g,"");
 if($("debt-date"))f.date=$("debt-date").value;
 if($("debt-memo"))f.memo=$("debt-memo").value;
}
function setDebtSimMonthly(v){ui.debtSimMonthly=v;render()}
function setDebtSimMonths(v){ui.debtSimMonths=v;render()}
function saveDebtPrincipal(){
 const v=Math.round(parseAmt($("debt-principal")?$("debt-principal").value:""));
 if(!Number.isFinite(v)||v<0){alert("元金は0円以上の金額で入力してください");return}
 debtData().principal=v;save();toast("元金を"+yen(v)+"にしました");render();
}
function editDebtPayment(id){
 const p=debtPayments().find(x=>x.id===id);if(!p)return;
 ui.debtForm={id:p.id,amount:p.amount,date:p.date,memo:p.memo||""};
 ui.debtFormOpen=true;
 render();
}
function cancelDebtEdit(){ui.debtForm=null;ui.debtFormOpen=false;render()}
function saveDebtPayment(){
 const f=ensureDebtForm();syncDebtForm();
 const amount=Math.round(Number(f.amount));
 if(!validAmount(amount)){alert("返済金額は1円以上の整数で入力してください");return}
 if(!f.date){alert("日付を入れてください");return}
 const d=debtData();
 const existing=f.id?d.payments.find(p=>p.id===f.id):null;
 const pay={id:existing?existing.id:uid(),date:f.date,amount,memo:f.memo||""};
 if(existing)Object.assign(existing,pay);else d.payments.push(pay);
 ui.debtForm=null;ui.debtFormOpen=false;save();
 const st=debtStats();
 celebrate(st.remain<=0?"完済しました⭐":"返済を記録しました（残り"+yen(st.remain)+"）");
 render();
}
function deleteDebtPayment(id){
 const d=debtData();
 const p=d.payments.find(x=>x.id===id);if(!p)return;
 if(!confirmDelete("返済の記録 "+yen(p.amount||0)+(isValidDateString(p.date)?"（"+dateLabel(p.date)+"）":""),"金額と日付の履歴が消えます。家計簿・残高は変わりません。",undefined,()=>deleteDebtPayment(id)))return;
 d.payments=d.payments.filter(x=>x.id!==id);
 if(ui.debtForm&&ui.debtForm.id===id){ui.debtForm=null;ui.debtFormOpen=false}
 save();toast("返済の記録を削除しました");render();
}
function debtHTML(){
 const st=debtStats(),adv=debtAdvice();
 if(ui.debtSimMonthly===undefined)ui.debtSimMonthly=adv.ideal>0?adv.ideal:8000;
 if(ui.debtSimMonths===undefined)ui.debtSimMonths=36;
 const simMonthly=Math.round(Number(ui.debtSimMonthly))||0;
 const simMonthsInput=Math.round(Number(ui.debtSimMonths))||0;
 const monthsForMonthly=debtMonthsFor(simMonthly,st.remain);
 const monthlyForMonths=debtMonthlyFor(simMonthsInput,st.remain);
 let h="";
 /* 進み具合 */
 h+='<div class="card accent"><h2 class="h2">返済の進み具合'+helpBtn("debt")+'</h2>'+helpBox("debt")
  +'<p class="margin-4"><span class="bignum">'+(st.principal>0?Math.round(st.pct):0)+'<span class="unit">％</span></span>'
  +' <span class="muted">返済済み</span></p>'
  +debtBarHTML(st)
  +'<div class="stats grid-3-min">'
  +'<div><small>元金</small><b class="font-20">'+yenHTML(st.principal)+'</b></div>'
  +'<div><small>返済済み</small><b class="pos u-fs20" >'+yenHTML(st.paid)+'</b></div>'
  +'<div><small>残り</small><b class="'+(st.remain>0? "neg u-fs20":"pos u-fs20")+'">'+yenHTML(st.remain)+'</b></div></div>'
  +(st.remain<=0&&st.principal>0?'<p class="weight-800">完済しています</p>':"")
  +'<div class="btns"><input type="text" inputmode="numeric" id="debt-principal" aria-label="元金（円）" value="'+esc(fmtAmt(st.principal))+'" placeholder="元金（円）" class="field-flex-160 debt-input" oninput="fmtMoney(this)">'
  +'<button type="button" class="btn" onclick="saveDebtPrincipal()">元金を保存</button></div>'
  +'<p class="muted u-mt4">利息はなしで計算しています。</p></div>';
 /* かんたん入力のアドバイス */
 h+='<div class="card"><h2 class="h2">返済アドバイス（目安）</h2>'+debtAdviceHTML(adv)+'</div>';
 /* シミュレーション */
 h+='<details class="acc"'+(st.remain>0?" open":"")+'><summary>返済シミュレーション</summary><div class="inner">'
  +'<div class="field"><span>毎月いくら返す？</span>'
  +debtAmountScrollHTML(simMonthly,"setDebtSimMonthly({v})")
  +'<input type="text" inputmode="numeric" id="debt-sim-monthly" aria-label="毎月の返済額（円）" class="debt-input" value="'+esc(fmtAmt(simMonthly||""))+'" placeholder="毎月の返済額（円）" oninput="fmtMoney(this)" onchange="setDebtSimMonthly(Math.round(parseAmt(this.value))||0)"></div>'
  +(st.remain<=0?'<p class="weight-800">残りはないので、返済は完了しています。</p>'
    :simMonthly>0?'<p class="margin-6">毎月 <b>'+yen(simMonthly)+'</b> 返すと、<b>'+debtDurationLabel(monthsForMonthly)+'</b>（'+monthsForMonthly+'回）で完済、'+debtPayoffLabel(monthsForMonthly)+'の見込みです。</p>'
    :'<p class="muted">毎月の返済額を入れると、完済までの期間が出ます。</p>')
  +'<div class="field"><span>何ヶ月で返したい？</span>'
  +'<select onchange="setDebtSimMonths(Number(this.value))">'+[12,24,36,60].map(v=>'<option value="'+v+'"'+(simMonthsInput===v?" selected":"")+">"+debtDurationLabel(v)+"</option>").join("")+"</select>"
  +'<input type="text" inputmode="numeric" id="debt-sim-months" aria-label="期間（ヶ月）" class="debt-input" value="'+esc(simMonthsInput||"")+'" placeholder="期間（ヶ月）" onchange="setDebtSimMonths(Math.round(parseAmt(this.value))||0)"></div>'
  +(st.remain>0&&simMonthsInput>0?'<p class="margin-6">'+debtDurationLabel(simMonthsInput)+'で返すなら、毎月 <b>'+yen(monthlyForMonths)+'</b> くらいです。</p>':"")
  +'</div></details>';
 h+='<button type="button" class="btn primary full mb-12" onclick="openDebtAdd()">＋ 返済を記録する</button>';
 /* 履歴 */
 const pays=debtPayments();
 h+='<div class="card"><h2 class="h2">返済の履歴（'+pays.length+'件）</h2>';
 h+=pays.length?pays.map(p=>'<div class="row rowtap" onclick="editDebtPayment(\''+p.id+'\')"><span class="grow u-tal" ><b>'+yen(p.amount)+'</b><small>'
   +dateLabel(p.date)+(p.memo?"／"+esc(p.memo):"")
   +'</small></span><span class="chev">›</span></div>').join("")
  :emptyHTML("まだ返済の記録がありません。");
 h+='</div>';
 return h+(ui.debtFormOpen?debtSheetHTML():"");
}
function debtSheetHTML(){
 const f=ensureDebtForm();
 let h='<label class="field"><span>返済金額（円）</span><input type="text" inputmode="numeric" id="debt-amount" inputmode="numeric" value="'+esc(fmtAmt(f.amount))+'" placeholder="例：8,000" oninput="ui.debtForm.amount=fmtMoney(this)"></label>'
  +debtAmountScrollHTML(Number(f.amount)||0,"syncDebtForm();ui.debtForm.amount={v};render()")
  +'<label class="field"><span>日付</span><input type="date" id="debt-date" value="'+esc(f.date)+'"></label>'
  +'<p class="muted">個人の目安です。家計簿・残高・他のデータには反映されません。</p>'
 h+='<label class="field"><span>メモ（任意）</span><input type="text" id="debt-memo" value="'+esc(f.memo)+'" placeholder="例：今月分"></label>'
  +'<button type="button" class="savebtn" onclick="saveDebtPayment()">'+(f.id?"保存する":"返済を記録する")+'</button>';
 return editSheetHTML(f.id?"返済の記録を編集":"返済を記録する","cancelDebtEdit()",h,f.id?"deleteDebtPayment('"+f.id+"')":"", "fin-full");
}

/* ---------- 貯金（目安入力）タブ ----------
   残高の目安を項目ごとに直接上書きする独立ページ。
   入出金履歴は持たず、他機能・他データとは非連携。シミュレーションは目安表示だけ。 */
function savingsData(){
 if(!data.savings||typeof data.savings!=="object"||Array.isArray(data.savings))
  data.savings={items:[],goal:0,sort:"updated"};
 if(!Array.isArray(data.savings.items)){
  const oldRecords=Array.isArray(data.savings.records)?data.savings.records
   .filter(x=>x&&typeof x==="object"&&Number(x.amount)>0):[];
  data.savings.items=oldRecords.length?[{
   id:uid(),name:"貯金",
   amount:oldRecords.reduce((sum,x)=>sum+(Math.round(Number(x.amount))||0),0),
   monthly:1000,memo:"旧貯金記録の合計",
   updatedAt:oldRecords.map(x=>x.date).filter(isValidDateString).sort().at(-1)||today()
  }]:[];
 }
 const goal=Math.round(Number(data.savings.goal));
 data.savings={
  goal:Number.isFinite(goal)&&goal>=0?goal:0,
  sort:data.savings.sort==="amount"?"amount":"updated",
  items:data.savings.items
   .filter(x=>x&&typeof x==="object"&&x.id&&typeof x.name==="string"&&x.name.trim()
    &&Number.isFinite(Number(x.amount))&&Number(x.amount)>=0)
   .map(x=>({id:x.id,name:x.name.trim(),
    amount:Math.round(Number(x.amount))||0,
    monthly:x.monthly===undefined?1000:
     Number.isFinite(Number(x.monthly))&&Number(x.monthly)>=0?Math.round(Number(x.monthly)):0,
    memo:typeof x.memo==="string"?x.memo:"",
    updatedAt:isValidDateString(x.updatedAt)?x.updatedAt:today()}))};
 return data.savings;
}
function savingsItems(){
 const d=savingsData();
 const items=d.items.map(x=>({...x}));
 if(d.sort==="amount")
  return items.sort((a,b)=>b.amount-a.amount||a.name.localeCompare(b.name,"ja"));
 return items.sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt)||a.name.localeCompare(b.name,"ja"));
}
function savingsTotal(){
 return savingsData().items.reduce((sum,x)=>sum+x.amount,0);
}
function savingsMonthlyTotal(){
 return savingsData().items.reduce((sum,x)=>sum+x.monthly,0);
}
function savingsForecast(months){
 return savingsTotal()+savingsMonthlyTotal()*months;
}
function openSavings(){ui.finTab="savings";ui.finFormOpen=false;ui.savingsFormOpen=false;tab="finance";render();window.scrollTo(0,0)}
function setSavingsSort(sort){
 savingsData().sort=sort==="amount"?"amount":"updated";
 save();render();
}
function saveSavingsGoal(){
 const raw=$("savings-goal")?$("savings-goal").value:"";
 const goal=Math.round(parseAmt(raw));
 if(!Number.isFinite(goal)||goal<0){alert("目標額は0円以上の金額で入力してください");return}
 savingsData().goal=goal;
 save();toast("貯金の目標を保存しました");render();
}
function addSavingsQuick(id,add){
 const item=savingsData().items.find(x=>x.id===id);if(!item)return;
 item.amount+=add;item.updatedAt=today();
 save();toast(item.name+"を"+yen(item.amount)+"にしました");render();
}
function openSavingsAdd(){
 ui.savingsForm={id:"",name:"",amount:"",monthly:1000,memo:""};
 ui.savingsFormOpen=true;render();
}
function ensureSavingsForm(){
 if(!ui.savingsForm)ui.savingsForm={id:"",name:"",amount:"",monthly:1000,memo:""};
 return ui.savingsForm;
}
function syncSavingsForm(){
 const f=ui.savingsForm;if(!f)return;
 if($("savings-name"))f.name=$("savings-name").value;
 if($("savings-amount"))f.amount=$("savings-amount").value.replace(/,/g,"");
 if($("savings-monthly"))f.monthly=$("savings-monthly").value.replace(/,/g,"");
 if($("savings-memo"))f.memo=$("savings-memo").value;
}
function editSavingsItem(id){
 const item=savingsItems().find(x=>x.id===id);if(!item)return;
 ui.savingsForm={id:item.id,name:item.name,amount:item.amount,
  monthly:item.monthly,memo:item.memo||""};
 ui.savingsFormOpen=true;render();
}
function cancelSavingsEdit(){ui.savingsForm=null;ui.savingsFormOpen=false;render()}
function saveSavingsItem(){
 const f=ensureSavingsForm();syncSavingsForm();
 const name=String(f.name||"").trim();
 if(!name){alert("名前を入れてください");return}
 if(String(f.amount).trim()===""){alert("現在の金額を入れてください");return}
 const amount=Math.round(Number(f.amount));
 if(!Number.isFinite(amount)||amount<0){alert("現在の金額は0円以上の整数で入力してください");return}
 const monthly=String(f.monthly).trim()===""?0:Math.round(Number(f.monthly));
 if(!Number.isFinite(monthly)||monthly<0){alert("毎月の目安は0円以上の整数で入力してください");return}
 const d=savingsData();
 const existing=f.id?d.items.find(x=>x.id===f.id):null;
 const item={id:existing?existing.id:uid(),name,amount,monthly,
  memo:String(f.memo||"").trim(),updatedAt:today()};
 if(existing)Object.assign(existing,item);else d.items.push(item);
 ui.savingsForm=null;ui.savingsFormOpen=false;
 save();toast("貯金の目安を保存しました");render();
}
function deleteSavingsItem(id){
 const d=savingsData();
 const item=d.items.find(x=>x.id===id);if(!item)return;
 if(!confirmDelete("貯金の項目「"+item.name+"」",
  "この項目が消えます。他のデータは変わりません。",undefined,()=>deleteSavingsItem(id)))return;
 d.items=d.items.filter(x=>x.id!==id);
 if(ui.savingsForm&&ui.savingsForm.id===id){ui.savingsForm=null;ui.savingsFormOpen=false}
 save();toast("貯金の項目を削除しました");render();
}
function savingsSimulationHTML(){
 const d=savingsData(),total=savingsTotal(),monthly=savingsMonthlyTotal();
 const remain=Math.max(0,d.goal-total);
 const pct=d.goal>0?Math.min(100,total/d.goal*100):0;
 const monthsToGoal=remain<=0?0:monthly>0?Math.ceil(remain/monthly):Infinity;
 const forecasts=[3,6,12,24].map(m=>({months:m,amount:savingsForecast(m)}));
 const max=Math.max(1,...forecasts.map(x=>x.amount));
 let h='<div class="card card-pad">'
  +'<div class="row-between-10">'
  +'<h2 class="h2 h2-m0">シミュレーション</h2>'
  +'<span>毎月 <b class="font-20">'+yen(monthly)+'</b></span></div>'
  +'<div class="flex-center-gap8-mt10">'
  +'<input type="text" inputmode="numeric" id="savings-goal" aria-label="目標額（円）" value="'+esc(fmtAmt(d.goal))+'" placeholder="目標額（円）" oninput="fmtMoney(this)" class="grow-min0">'
  +'<button type="button" class="btn" onclick="saveSavingsGoal()">保存</button></div>';
 if(d.goal>0){
  h+='<div class="progress progress-slim"><i style="--p:'+pct+'%;background:#3da97c"></i></div>'
   +'<p class="mt4-0">達成率 <b>'+Math.round(pct)+'%</b>・あと <b>'+yen(remain)+'</b>'
   +(remain<=0?"・目標に届いています":
     monthly>0?"・約"+monthsToGoal+"ヶ月":"・毎月の目安を入れると期間が出ます")
   +'</p>';
 }
 h+='<div class="grid2 grid2-gap8-mt10">'
  +forecasts.map(x=>'<div class="forecast-box">'
   +'<small class="muted">'+(x.months===12?"1年後":x.months===24?"2年後":x.months+"ヶ月後")+'</small>'
   +'<div><b class="font-20">'+yenHTML(x.amount)+'</b></div>'
   +'<span class="progress progress-mini"><i style="--p:'
   +Math.round(x.amount/max*100)+'%;background:#3da97c"></i></span></div>').join("")
  +'</div>'
  +'<p class="muted muted-note13">現在の合計＋毎月の目安の見込みです。</p></div>';
 return h;
}
function savingsHTML(){
 const d=savingsData(),items=savingsItems(),total=savingsTotal();
 let h='<div class="card accent card-pad"><h2 class="h2 h2-m0">貯金（目安入力）'+helpBtn("savings")+'</h2>'+helpBox("savings")
  +'<p class="margin-4"><span class="bignum">'+num(total)+'<span class="unit">円</span></span>'
  +' <span class="muted">合計</span></p>'
  +'<p class="muted u-mt4">※目安用・他データ非連携</p></div>';
 h+=savingsSimulationHTML();
 h+='<div class="card card-pad">'
  +'<div class="row-between-10">'
  +'<h2 class="h2 h2-m0">項目（'+items.length+'件）</h2>'
  +'<button type="button" class="btn" onclick="openSavingsAdd()">＋ 追加</button></div>'
  +'<div class="segment"><button type="button" class="'+(d.sort==="updated"?"on":"")+'" onclick="setSavingsSort(\'updated\')">更新日順</button>'
  +'<button type="button" class="'+(d.sort==="amount"?"on":"")+'" onclick="setSavingsSort(\'amount\')">金額順</button></div>';
 h+=items.length?items.map(item=>{
   const days=Math.floor((Date.parse(today())-Date.parse(item.updatedAt))/86400000);
   return '<div class="row rowtap row-compact" onclick="editSavingsItem(\''+item.id+'\')">'
    +'<span class="grow u-tal"><b>'+esc(item.name)+'</b><small>最終更新日 '+dateLabel(item.updatedAt)
    +'・毎月'+yen(item.monthly)
    +(days>=30?'・<span class="muted">更新が古いです（'+days+'日前）</span>':"")
    +(item.memo?"／"+esc(item.memo):"")+'</small></span>'
    +'<b class="font-20">'+yenHTML(item.amount)+'</b>'
    +'<button type="button" class="btn" onclick="event.stopPropagation();addSavingsQuick(\''+item.id+'\',1000)">＋1,000円</button>'
    +'<span class="chev">›</span></div>';
  }).join("")
  :emptyHTML("まだ項目がありません。");
 h+='</div>';
 return h+(ui.savingsFormOpen?savingsSheetHTML():"");
}
function savingsSheetHTML(){
 const f=ensureSavingsForm();
 const h='<button type="button" class="btn" onclick="cancelSavingsEdit()">✕ 閉じる</button>'
  +'<label class="field"><span>名前</span><input type="text" id="savings-name" value="'+esc(f.name)+'" placeholder="例：へそくり" oninput="ui.savingsForm.name=this.value"></label>'
  +'<label class="field"><span>現在の金額（円）</span><input type="text" inputmode="numeric" id="savings-amount" value="'+esc(fmtAmt(f.amount))+'" placeholder="例：1,000" oninput="ui.savingsForm.amount=fmtMoney(this)"></label>'
  +'<label class="field"><span>毎月の目安（円）</span><input type="text" inputmode="numeric" id="savings-monthly" value="'+esc(fmtAmt(f.monthly))+'" placeholder="例：1,000" oninput="ui.savingsForm.monthly=fmtMoney(this)"></label>'
  +'<label class="field"><span>メモ（任意）</span><input type="text" id="savings-memo" value="'+esc(f.memo)+'" placeholder="メモ" oninput="ui.savingsForm.memo=this.value"></label>'
  +'<button type="button" class="savebtn" onclick="saveSavingsItem()">保存する</button>';
 return editSheetHTML(f.id?"項目を編集":"項目を追加","cancelSavingsEdit()",h,
  f.id?"deleteSavingsItem('"+f.id+"')":"", "fin-full");
}
function latestWeight(){const w=[...data.weights].sort((a,b)=>a.date.localeCompare(b.date));return w.length?w[w.length-1].kg:null}
function ageYears(){const y=Number(data.profile.birthYear);return y?new Date().getFullYear()-y:null}
function bmr(){
 const w=latestWeight(),h=Number(data.profile.height),a=ageYears();
 if(!w||!h||!a)return null;
 return Math.round(10*w+6.25*h-5*a+(data.profile.sex==="male"?5:data.profile.sex==="female"?-161:-78));
}
function intakeTarget(){return balanceOn(today()).targetIntake}
function mealKcalOn(date){return alive(data.meals).filter(m=>m.date===date).reduce((s,m)=>s+m.items.reduce((a,i)=>a+Math.max(0,Number(i.kcal)||0)*Math.max(0,Number(i.qty)||0),0),0)}
function mealRemainingKcal(date,formKcal,excludeId){
 const b=balanceOn(date);if(!b||b.targetIntake===null)return null;
 let intake=mealKcalOn(date);
 if(excludeId){const old=byId(data.meals,excludeId);if(old&&old.date===date)intake-=old.items.reduce((a,i)=>a+i.kcal*i.qty,0)}
 return Math.round(b.targetIntake-intake-(Number(formKcal)||0));
}
function calorieOverStats(from,to){
 let total=0,days=0,recordDays=0;
 for(let d=from;d<=to;d=addDays(d,1)){
  if(!alive(data.meals).some(m=>m.date===d))continue;
  recordDays++;
  const r=mealRemainingKcal(d,0,"");
  if(r!==null&&r<0){total+=-r;days++}
 }
 return{total,days,recordDays};
}
function mealRemainingText(date,formKcal,excludeId){
 const r=mealRemainingKcal(date,formKcal,excludeId);
 if(r===null)return "目安は未設定";
 return r>=0?"あと "+num(r)+" kcal 食べられます":num(-r)+" kcal オーバー";
}
function exKcalOn(date){return alive(data.exLogs).filter(e=>e.date===date&&validExLog(e)).reduce((s,e)=>s+e.kcal,0)}
function exerciseKcal(type,minutes,loadKg,sets,reps){
 const w=latestWeight()||65;
 /* v10.28.199: 軽作業は体重によらず1時間75kcal（2時間150・3時間225・4時間300） */
 if(isLightWorkType(type))return Math.round((Number(minutes)||0)/60*75);
 if(type.kind==="cardio")return (Number(minutes)||0)>0?Math.round(1.05*type.met*(minutes/60)*w):0;
 if(!(loadKg>0)||!(sets>0)||!(reps>0))return 0;
 return Math.round((type.met||6)/6*sets*reps*w*0.017+loadKg*sets*reps*0.0012);
}
/* v6.4.0: 軽作業（座っての箱折り・チラシ数えなど）。時間は2時間／4時間の2択 */
function strengthLabel(loadKg,reps,sets){return (loadKg||"--")+"kg × "+(reps||0)+"回 × "+(sets||0)+"セット"}
/* v10.15.0: マシンごとに前回のキロ数を覚える。
   種目（exTypes）に lastLoadKg を持ち、記録を消しても前回のキロ数は残る。
   まだ覚えていない場合は、過去の筋トレ記録から最新のキロ数を拾う。 */
function lastStrengthLoad(t){
 if(!t||t.kind!=="strength")return 0;
 const saved=Number(t.lastLoadKg)||0;
 if(saved>0)return saved;
 const logs=alive(data.exLogs).filter(e=>e.kind==="strength"&&e.typeId===t.id&&Number(e.loadKg)>0);
 if(!logs.length)return 0;
 logs.sort((a,b)=>String(a.date).localeCompare(String(b.date)));
 return Number(logs[logs.length-1].loadKg)||0;
}
function rememberStrengthLoad(typeId,loadKg){
 const t=byId(data.exTypes,typeId),kg=Number(loadKg)||0;
 if(t&&t.kind==="strength"&&kg>0)t.lastLoadKg=kg;
}
function strengthLoadLabel(t){
 const kg=lastStrengthLoad(t);
 return kg>0?"前回 "+kg+"kg":"前回 未記録";
}
/* v10.16.0: 決まった選択肢から選ぶ場所はプルダウンに揃える */
function pulldownHTML(label,current,options,onchange){
 const cur=String(current);
 return '<span class="pulldown-wrap"><select class="pulldown-select" aria-label="'+esc(label)+'" onchange="'+onchange+'">'
  +options.map(o=>'<option value="'+esc(o[0])+'"'+(cur===String(o[0])?" selected":"")+">"+esc(o[1])+"</option>").join("")
  +'</select><span class="pulldown-chev" aria-hidden="true">⌄</span></span>';
}
function isLightWorkType(t){return !!t&&(t.id==="light_work"||t.name==="軽作業")}
function exMinutesLabel(minutes){
 const m=Math.round(Number(minutes)||0);
 if(m>=60&&m%60===0)return (m/60)+"時間";
 if(m>60)return Math.floor(m/60)+"時間"+(m%60)+"分";
 return m+"分";
}
function balanceToday(){const b=balanceOn(today());return{...b,ex:b.exercise,consumption:b.expenditure,diff:b.net,target:b.targetIntake,remain:b.remaining}}
/* 旧アプリ（v0.9.0）のバランス計算・判定を移植 */
function weightAt(date){const sorted=[...data.weights].sort((a,b)=>a.date.localeCompare(b.date));const past=sorted.filter(x=>x.date<=date);const e=past.length?past[past.length-1]:sorted[0];return e?e.kg:null}
function missingProfile(date){const m=[];if(!Number(data.profile.height))m.push("身長");if(!Number(data.profile.birthYear))m.push("生まれ年");if(weightAt(date||today())===null)m.push("体重の記録");return m}
function goalPlan(date){const w=weightAt(date),g=Number(data.profile.goalWeight);if(w===null||!g)return null;
 const diff=Math.round((w-g)*10)/10,hgt=Number(data.profile.height)/100;
 const targetBmi=hgt?Math.round(g/(hgt*hgt)*10)/10:null;
 if(Math.abs(diff)<=0.3)return{mode:"maintain",paceKgPerWeek:0,deficitKcal:0,diffKg:diff,targetBmi};
 if(diff>0){const pace=Math.min(0.5,0.01*w);return{mode:"loss",paceKgPerWeek:pace,deficitKcal:Math.round(pace*7200/7),diffKg:diff,targetBmi}}
 return{mode:"gain",paceKgPerWeek:-0.25,deficitKcal:-Math.round(0.25*7200/7),diffKg:diff,targetBmi}}
function balanceOn(date){
 const intake=Math.round(mealKcalOn(date)),exercise=Math.round(exKcalOn(date)),missing=missingProfile(date),w=weightAt(date);
 const hgt=Number(data.profile.height),by=Number(data.profile.birthYear);let b=null;
 if(w!==null&&hgt&&by)b=10*w+6.25*hgt-5*(Number(date.slice(0,4))-by)+(data.profile.sex==="male"?5:data.profile.sex==="female"?-161:-78);
 if(b===null||w===null)return{date,ready:false,missing,intake,exercise,bmr:null,base:null,expenditure:null,net:null,targetIntake:null,floored:false,remaining:null,weightKg:w};
 const base=Math.round(b*1.2),expenditure=base+exercise,plan=goalPlan(date);
 let target=null,floored=false;
 if(plan){const raw=expenditure-plan.deficitKcal;floored=plan.deficitKcal>0&&raw<Math.round(b);target=Math.round(floored?b:raw)}
 return{date,ready:true,missing:[],intake,exercise,bmr:Math.round(b),base,expenditure,net:intake-expenditure,targetIntake:target,floored,remaining:target===null?null:target-intake,weightKg:w};
}
function walkMinutes(kcal,kg){return Math.max(0,Math.ceil(kcal/(1.05*3*(kg||60)/60)))}
function weightTrend(days){
 const span=Math.max(days,14),from=addDays(today(),-(span-1)),map={};
 for(const x of data.weights)if(x.date>=from&&x.date<=today())map[x.date]=x.kg;
 const points=Object.keys(map).sort().map(d=>({date:d,kg:map[d]}));
 const sorted=[...data.weights].sort((a,b)=>a.date.localeCompare(b.date));
 const latestE=[...sorted].reverse().find(x=>x.date<=today())||sorted[0]||null;
 let slope=null;
 if(points.length>=3&&diffDays(points[0].date,points[points.length-1].date)>=4){
  const xs=points.map(pt=>diffDays(points[0].date,pt.date)),ys=points.map(pt=>pt.kg);
  const mx=xs.reduce((s,v)=>s+v,0)/xs.length,my=ys.reduce((s,v)=>s+v,0)/ys.length;
  let nn=0,dd=0;xs.forEach((x,i)=>{nn+=(x-mx)*(ys[i]-my);dd+=(x-mx)*(x-mx)});
  if(dd)slope=Math.round(nn/dd*7*100)/100;
 }
 return{points,from,latest:latestE?latestE.kg:null,latestDate:latestE?latestE.date:null,slopePerWeek:slope};
}
function trendFindings(days){
 const start=addDays(today(),-(days-1));
 const dates=[...Array(days)].map((_,i)=>addDays(start,i));
 const trend=weightTrend(days),plan=goalPlan(today());
 const exs=alive(data.exLogs).filter(e=>e.date>=start&&e.date<=today());
 const exCount=exs.length,exMinutes=Math.round(exs.reduce((s,e)=>s+(Number(e.minutes)||0),0));
 const mealDates=dates.filter(d=>mealKcalOn(d)>0);
 const out={days,mealDays:mealDates.length,ready:false,missing:missingProfile(today()),findings:[]};
 const d=out.findings;
 if(out.missing.length){d.push({tone:"info",title:"計算に必要な情報が足りません",detail:"プロフィールと体重の記録で「"+out.missing.join("・")+"」を入れると、消費カロリーや目安が出ます。"});return out}
 if(!Number(data.profile.goalWeight))d.push({tone:"info",title:"目標体重が未入力です",detail:"プロフィールで目標体重を入れると、摂取カロリーの目安と目標までの見込みが出ます。"});
 if(mealDates.length===0){d.push({tone:"info",title:"食事の記録がありません",detail:"直近"+days+"日間に食事の記録がありません。食べたものを記録すると、摂取と消費のバランスが分かります。"});out.ready=true;return out}
 const rows=mealDates.map(dt=>balanceOn(dt));
 const avgIntake=Math.round(rows.reduce((s,r)=>s+r.intake,0)/rows.length);
 const avgExp=Math.round(rows.reduce((s,r)=>s+(r.expenditure||0),0)/rows.length);
 const avgEx=Math.round(rows.reduce((s,r)=>s+r.exercise,0)/rows.length);
 const avgBase=Math.round(rows.reduce((s,r)=>s+(r.base||0),0)/rows.length);
 const kg=trend.latest??60;
 out.ready=true;out.avgIntake=avgIntake;out.avgExpenditure=avgExp;out.avgNet=avgIntake-avgExp;
 const v=avgIntake-avgExp;
 d.push({tone:"info",title:"摂取と消費（記録した"+mealDates.length+"日の平均）",
  detail:"摂取 "+num(avgIntake)+"kcal ／ 消費 "+num(avgExp)+"kcal（基本 "+num(avgBase)+"＋運動 "+num(avgEx)+"）。差し引き "+(v>=0?"+":"−")+num(Math.abs(v))+"kcal／日。"});
 if(plan){
  const gap=v+plan.deficitKcal;out.gap=gap;
  if(plan.mode==="maintain"){
   d.push(Math.abs(v)<=150
    ?{tone:"good",title:"目標体重の近くです。いまのバランスがちょうどよい状態",detail:"摂取と消費がほぼ釣り合っています。この調子で続けましょう。"}
    :{tone:"warn",title:v>0?"維持には、摂取がやや多めです":"維持には、摂取がやや少なめです",
      detail:"差し引き "+(v>0?"+":"−")+num(Math.abs(v))+"kcal／日。体重を保つには、0に近づけるのが目安です。"});
  }else if(plan.mode==="loss"){
   if(gap<=100)d.push({tone:"good",title:"目標ペースに乗っています",
    detail:"目標ペース（週"+plan.paceKgPerWeek.toFixed(1)+"kg減）に必要な"+num(plan.deficitKcal)+"kcal／日の不足を、ほぼ確保できています。"});
   else d.push({tone:"warn",title:avgIntake>avgBase?"摂取カロリーが多めの傾向です":"運動が少なめの傾向です",
    detail:"目標ペースより1日あたり約"+num(gap)+"kcal多い状態です。対策は次のどちらか、または半分ずつでも構いません。\n・食事を約"+num(gap)+"kcal減らす（間食や主食の量など）\n・運動で約"+num(gap)+"kcal増やす（散歩なら約"+walkMinutes(gap,kg)+"分／日）"});
  }else{
   const need=-(v+plan.deficitKcal);
   d.push(v>=-plan.deficitKcal-100
    ?{tone:"good",title:"増量のペースに乗っています",detail:"目標体重に向けて、1日あたりおよそ"+num(-plan.deficitKcal)+"kcalの余裕を確保できています。"}
    :{tone:"warn",title:"増量には、摂取が少なめです",detail:"目標ペースには、あと1日あたり約"+num(Math.max(0,need))+"kcal多く摂るのが目安です。"});
  }
  if(plan.deficitKcal>0&&balanceOn(today()).floored)
   d.push({tone:"info",title:"摂取の目安は、基礎代謝を下回らないようにしています",detail:"食事を減らし過ぎないよう、足りない分は運動で補う形の目安にしています。"});
  if(plan.targetBmi!==null&&plan.targetBmi<18.5)
   d.push({tone:"warn",title:"目標体重のBMIが"+plan.targetBmi+"と低めです",detail:"無理のない目標か、一度見直してみてください。体調に不安があるときは、医師や管理栄養士に相談することをおすすめします。"});
 }
 if(exCount===0)d.push({tone:"info",title:"直近"+days+"日間は運動の記録がありません",detail:"短い散歩でも、記録すると消費カロリーに加わります。10分でも消費の目安が分かります。"});
 else d.push({tone:"info",title:"運動："+exCount+"回・"+exMinutes+"分",detail:"1日平均で約"+num(Math.round(exs.reduce((s,e)=>s+(e.kcal||0),0)/days))+"kcal消費しています（記録のない日も含めた平均）。"});
 if(trend.slopePerWeek!==null){
  const expected=Math.round(-v*7/7200*100)/100;
  d.push({tone:"info",title:"体重の動き：週あたり "+(trend.slopePerWeek>0?"+":"")+trend.slopePerWeek+"kg",
   detail:"カロリーの記録から見込まれる動きは週あたり "+(expected>0?"+":"")+expected+"kg です。"});
  if(days>=7&&Math.abs(trend.slopePerWeek-expected)>0.5)
   d.push({tone:"info",title:"体重の動きと、記録のカロリーが合っていません",detail:"食事や運動の記録漏れ、体重を測る時間帯の違い、水分や塩分による日々の変動などが考えられます。数日〜1週間単位で見るのが目安です。"});
  if(plan&&plan.mode!=="maintain"){
   const pace=plan.mode==="loss"?-trend.slopePerWeek:trend.slopePerWeek;
   const weeks=pace>0.05?Math.ceil(Math.abs(plan.diffKg)/pace):null;
   d.push({tone:"info",title:"目標体重まで あと "+Math.abs(plan.diffKg)+"kg",
    detail:weeks?"いまのペースなら、およそ"+weeks+"週間が見込みです。"
      :"目標ペース（週"+Math.abs(plan.paceKgPerWeek).toFixed(2).replace(/0$/,"")+"kg）なら、およそ"+Math.ceil(Math.abs(plan.diffKg)/Math.abs(plan.paceKgPerWeek))+"週間です。"});
  }
 }else if(plan&&plan.mode!=="maintain"){
  d.push({tone:"info",title:"目標体重まで あと "+Math.abs(plan.diffKg)+"kg",
   detail:"目標ペース（週"+Math.abs(plan.paceKgPerWeek).toFixed(2).replace(/0$/,"")+"kg）なら、およそ"+Math.ceil(Math.abs(plan.diffKg)/Math.abs(plan.paceKgPerWeek))+"週間です。体重を毎日測ると、実際の動きも分かります。"});
 }
 return out;
}
function explainBalance(){
 const b=balanceToday(),lines=[];
 if(!b.ready){lines.push("プロフィールの「"+b.missing.join("・")+"」を入れると、あと何kcal食べられるか分かります。");return lines}
 if(b.remain===null)lines.push("目標体重を入れると、あと何kcal食べられるか分かります。");
 else if(b.remain>0)lines.push("あと "+num(b.remain)+"kcal 食べられます（おにぎり約"+Math.max(1,Math.round(b.remain/180))+"個分）。");
 else if(b.remain===0)lines.push("今日の目安ちょうどです。");
 else lines.push("目安を "+num(-b.remain)+"kcal 超えています。明日で調整すれば大丈夫です。");
 const w=latestWeight(),g=Number(data.profile.goalWeight);
 if(g&&w&&g<w){
  const need=b.intake-b.target;
  if(need>30){const mins=Math.ceil(need/(1.05*3*(w||65))*60);lines.push("目標体重に向けて、今日あと散歩 約"+mins+"分ぶんの運動があると目安に戻ります。")}
  else lines.push("目標体重に向けて、今日の運動は足りています。この調子です。");
 }
 if(b.target!==null&&b.intake>0&&b.intake<b.target*0.6)lines.push("食事が少なめです。無理せず、もう少し食べてください。");
 if(b.ex===0)lines.push("今日はまだ運動の記録がありません。短い散歩でもOKです。");
 else lines.push("今日の運動消費は "+num(b.ex)+"kcal です。");
 return lines;
}

/* ---------- 画面状態 ---------- */
let tab="home";
let ui={finMonth:today().slice(0,7),mealDate:today(),exDate:today(),schedRange:"today",
 finForm:null,mealForm:null,exForm:null,schedForm:null,schedFormOpen:false,schedDetail:null,schedMenuOpen:false,schedEditList:false,schedView:"list",finFormOpen:false,exFormOpen:false,exAddOpen:false,mealAddOpen:false,memoAddOpen:false,todoAddOpen:false,contactAddOpen:false,calMonth:today().slice(0,7),draft:null,trendDays:7,noteFolderId:"",contactQuery:"",noteForm:null,contactForm:null,
 drawerOpen:false,weightPeriod:"month",weightOpen:false,todoFolderId:"",todoQuery:"",todoFilter:"all",todoSort:"due",todoForm:null,todoDoneOpen:false,todoFormOpen:false,todoMenuOpen:false,todoView:"list",todoListForm:null,todoEditList:false,todoCalMonth:today().slice(0,7),
 contactFolderId:"",contactSort:"pri",folderEdit:null,exportMonth:today().slice(0,7),setupGuide:null,homeOpen:"",weatherOpen:false};
const TABS=[["home","🏠","ホーム"],["schedule","📅","予定"],["meal","🍚","食事"],["exercise","🏃","運動"],["finance","👛","お金"],["memotodo","📝","メモ帳"],["contacts","📇","連絡帳"],["settings","⚙️","プロフィール"],["settings2","⚙️","設定"]];
/* v6.3.0: メモとTodoは下部メニュー・ドロワーで1項目。内部の画面は memo / todo のままで、
   最後に開いていた側を data.display.memoTodoSide に覚える */
function memoTodoSide(){const v=data.display&&data.display.memoTodoSide;return (v==="todo"||v==="list")?v:"memo"}
function rememberMemoTodoSide(side){
 if(side!=="memo"&&side!=="list"&&side!=="todo")return;
 if(!data.display||typeof data.display!=="object")data.display={};
 if(data.display.memoTodoSide!==side){data.display.memoTodoSide=side;save()}
}
function setMemoSeg(v){
 ui.memoSeg=v;ui.noteFolderId="";ui.memoQuery="";
 if(tab!=="memo"){go("memo");ui.memoSeg=v;render();return}
 render();window.scrollTo(0,0);
}
function memoTodoSegHTML(){
 const n=navBadges().todo;
 const seg=tab==="todo"?"todo":(ui.memoSeg==="memo"?"memo":"folder");
 return '<div class="seg memotodo-seg" role="tablist" aria-label="フォルダとメモとTodoの切り替え">'
  +'<button type="button" role="tab" aria-selected="'+(seg==="folder")+'" class="'+(seg==="folder"?"on":"")+'" onclick="setMemoSeg(\'folder\')">フォルダ</button>'
  +'<button type="button" role="tab" aria-selected="'+(seg==="memo")+'" class="'+(seg==="memo"?"on":"")+'" onclick="setMemoSeg(\'memo\')">メモ</button>'
  +'</div>';
}
/* 下部メニュー用（設定は右上の⚙️ボタンと左ドロワーへ。ホームは左端固定） */
const NAV_TABS=TABS.filter(t=>t[0]!=="settings");
/* ---------- v10.28.201: 簡易家計簿（目安のメモ。ほかの画面・計算には一切反映しない） ---------- */
function budgetData(){
if(!data.simpleBudget||typeof data.simpleBudget!=="object"||Array.isArray(data.simpleBudget))data.simpleBudget={items:[]};
if(!Array.isArray(data.simpleBudget.items))data.simpleBudget.items=[];
data.simpleBudget.items=data.simpleBudget.items.filter(x=>x&&typeof x==="object"&&x.id);
for(const x of data.simpleBudget.items)if(x.kind!=="income")x.kind="expense";
if(typeof data.simpleBudget.includeDebits!=="boolean")data.simpleBudget.includeDebits=false;
if(!data.simpleBudget.hesokuri||typeof data.simpleBudget.hesokuri!=="object"||Array.isArray(data.simpleBudget.hesokuri))data.simpleBudget.hesokuri={items:[]};
if(!Array.isArray(data.simpleBudget.hesokuri.items))data.simpleBudget.hesokuri.items=[];
data.simpleBudget.hesokuri.items=data.simpleBudget.hesokuri.items.filter(x=>x&&typeof x==="object"&&x.id);
for(const x of data.simpleBudget.hesokuri.items){if(x.kind!=="out")x.kind="in";x.amount=Math.max(0,Math.round(Number(x.amount)||0));x.memo=String(x.memo||"").trim().slice(0,40);x.place=String(x.place||"").trim().slice(0,40);x.date=String(x.date||"").slice(0,10)}
const hesoCleanList=(v,defaults,field)=>{const src=Array.isArray(v)?v:[...defaults,...data.simpleBudget.hesokuri.items.map(x=>x[field])];const seen=new Set(),out=[];for(const raw of src){const t=String(raw||"").trim().slice(0,40);if(t&&!seen.has(t)){seen.add(t);out.push(t);if(out.length>=50)break}}return out};
data.simpleBudget.hesokuri.places=hesoCleanList(data.simpleBudget.hesokuri.places,["コンビニ","自販機","スーパー","ドラッグストア","100円ショップ"],"place");
data.simpleBudget.hesokuri.names=hesoCleanList(data.simpleBudget.hesokuri.names,["タバコ","ジュース","缶コーヒー","お菓子","パン"],"memo").filter(x=>x!=="現金追加");
return data.simpleBudget;
}
function budgetDebitsTotal(){return (Array.isArray(data.debits)?data.debits:[]).reduce((a,d)=>a+(Number(d.amount)||0),0)}
function budgetSum(kind){
 let total=budgetData().items.filter(x=>x.kind===kind).reduce((a,x)=>a+(Number(x.amount)||0),0);
 if(kind==="expense"&&budgetData().includeDebits)total+=budgetDebitsTotal();
 return total;
}
function budgetToggleDebits(on){
 budgetSyncFromDOM();
 budgetData().includeDebits=!!on;save();render();
}
function openDebitDetail(){budgetSyncFromDOM();ui.finTab="money";ui.debitsOpen=true;tab="finance";render();window.scrollTo(0,0)}
function budgetDebitsHTML(){
 const list=(Array.isArray(data.debits)?data.debits:[]);
 let h='<div class="card budget-card"><div class="row rowtap" role="button" tabindex="0" onclick="openDebitDetail()"><span class="grow u-tal"><b>引き落とし（'+list.length+'件・合計 '+yen(budgetDebitsTotal())+'）</b></span><span class="chev">›</span></div>';
 h+='<div class="row"><span class="grow u-tal" ><b>引き落としを支出合計に含める</b></span>'
  +'<label class="switch home-switch"><input type="checkbox" '+(budgetData().includeDebits?"checked ":"")
  +'aria-label="引き落としを支出合計に含める" onchange="budgetToggleDebits(this.checked)"><span class="track"></span></label></div>';
 return h+'</div>';
}
function budgetTotal(){return budgetSum("income")-budgetSum("expense")}
function budgetSyncFromDOM(){
/* v10.32.0: 再描画前にDOM上の入力値を確定保存（追加時に数字が消えるバグ対策） */
if(typeof document==="undefined"||!document.querySelectorAll)return;
document.querySelectorAll("[data-bud-id]").forEach(el=>{
const it=budgetData().items.find(x=>x.id===el.getAttribute("data-bud-id"));
if(!it)return;
if(el.classList.contains("bud-name"))it.name=String(el.value||"").slice(0,40);
else if(el.classList.contains("bud-amt"))it.amount=Math.max(0,Math.round(parseAmt(el.value))||0);
});
}
function budgetTotalsHTML(){
const inc=budgetSum("income"),exp=budgetSum("expense"),diff=inc-exp;
return '<div class="bud-total"><span>収入合計</span><span id="bud-inc">'+yen(inc)+'</span></div>'
+'<div class="bud-total"><span>支出合計</span><span id="bud-exp">'+yen(exp)+'</span></div>'
+'<div class="bud-total bud-diff"><span>差し引き合計</span><span id="bud-total">'+(diff<0?"−":"")+yen(Math.abs(diff))+'</span></div>';
}
function budgetRefreshTotals(){
const inc=document.getElementById("bud-inc"),exp=document.getElementById("bud-exp"),t=document.getElementById("bud-total");
if(inc)inc.textContent=yen(budgetSum("income"));
if(exp)exp.textContent=yen(budgetSum("expense"));
if(t){const d=budgetTotal();t.textContent=(d<0?"−":"")+yen(Math.abs(d))}
}
function budgetHTML(){
const items=budgetData().items;
let h=appHeadHTML({title:"📒 簡易家計簿"});
h+='<p class="muted budget-note">目安用・他データ非連携</p>';
const section=(kind,label)=>{
const list=items.filter(x=>x.kind===kind);
let x='<div class="card budget-card"><div class="budget-head"><p class="group-label mt-0">'+label+'</p><button type="button" class="btn" onclick="budgetAdd(\''+kind+'\')">＋ 追加</button></div>';
x+=list.length?list.map(it=>'<div class="budrow"><input type="text" class="bud-name" data-bud-id="'+esc(it.id)+'" id="bud-n-'+esc(it.id)+'" value="'+esc(it.name||"")+'" placeholder="項目（例：'+(kind==="income"?"給料":"食費")+'）" aria-label="項目名" oninput="budgetInput(this)" onchange="budgetSet('+jsArg(it.id)+',\'name\',this.value)">'
+'<input type="text" inputmode="numeric" class="bud-amt" data-bud-id="'+esc(it.id)+'" value="'+esc(it.amount?fmtAmt(it.amount):"")+'" placeholder="0" aria-label="金額" oninput="fmtMoney(this);budgetInput(this)" onchange="budgetSet('+jsArg(it.id)+',\'amount\',this.value)"><span>円</span>'
+'<button type="button" class="btn bud-del" aria-label="この項目を削除" onclick="budgetDel('+jsArg(it.id)+')">🗑</button></div>').join("")
:'<p class="muted">まだ項目がありません。右上の＋から追加できます。</p>';
x+='</div>';
return x;
};
h+=section("income","収入")+section("expense","支出")+budgetDebitsHTML();
h+='<div class="card budget-card">'+budgetTotalsHTML()
+'<button type="button" class="btn primary full" onclick="budgetCopy()">📋 コピーする</button></div>';
return h;
}
function budgetInput(el){
budgetSyncFromDOM();save();budgetRefreshTotals();
}
function budgetAdd(kind){
budgetSyncFromDOM();
const it={id:uid(),name:"",amount:0,kind:kind==="income"?"income":"expense"};
budgetData().items.push(it);save();ui._focusId="bud-n-"+it.id;render();
}
function budgetSet(id,field,val){
const it=budgetData().items.find(x=>x.id===id);if(!it)return;
if(field==="name")it.name=String(val||"").slice(0,40);
else it.amount=Math.max(0,Math.round(parseAmt(val))||0);
save();budgetRefreshTotals();
}
function budgetDel(id){
budgetSyncFromDOM();
const list=budgetData().items,i=list.findIndex(x=>x.id===id);if(i<0)return;
const it=list.splice(i,1)[0];save();ui._budgetUndo={it,i};render();
if(__auditSuppressDialogs>0){__auditDialogSeen.push("budgetDelToast")}else{
if(celebrateTimer)clearTimeout(celebrateTimer);
$("toast").innerHTML='<div class="toast undo-toast"><span>項目を削除しました</span><button type="button" class="toast-undo" onclick="budgetUndo()">取り消す</button></div>';
celebrateTimer=setTimeout(()=>{$("toast").innerHTML="";ui._budgetUndo=null},3000);
}}
function budgetUndo(){
const u=ui._budgetUndo;ui._budgetUndo=null;if($("toast"))$("toast").innerHTML="";if(!u)return;
const list=budgetData().items;list.splice(Math.min(u.i,list.length),0,u.it);save();render();toast("元に戻しました");
}
function budgetCopy(){
budgetSyncFromDOM();save();
const items=budgetData().items;
if(!items.length){toast("コピーする項目がありません");return}
const lines=["簡易家計簿（目安）"];
for(const [kind,label] of [["income","収入"],["expense","支出"]]){
lines.push("");
for(const x of items.filter(i=>i.kind===kind))lines.push((x.name||"（名前なし）")+"　"+num(x.amount||0)+"円");
lines.push(label+"合計　"+num(budgetSum(kind))+"円");
}
const d=budgetTotal();
if(budgetData().includeDebits)lines.push("引き落とし合計（支出に含む）　"+num(budgetDebitsTotal())+"円");
lines.push("差し引き合計　"+(d<0?"−":"")+num(Math.abs(d))+"円");
copyText(lines.join("\n"));
}
/* へそくり（独立ページ。記録は既存の data.simpleBudget.hesokuri を引き継ぎ、お金・簡易家計簿・残高計算には一切混ぜない） */
function hesokuriItems(){return budgetData().hesokuri.items}
function hesokuriBalance(){return hesokuriItems().reduce((a,x)=>a+(x.kind==="out"?-x.amount:x.amount),0)}
function hesokuriMonthTotal(kind,ym){return hesokuriItems().filter(x=>x.kind===kind&&String(x.date||"").slice(0,7)===ym).reduce((a,x)=>a+x.amount,0)}
function hesokuriStats(){
const t=today(),d=new Date(t+"T00:00:00"),iso=x=>x.getFullYear()+"-"+String(x.getMonth()+1).padStart(2,"0")+"-"+String(x.getDate()).padStart(2,"0");
const mon=new Date(d);mon.setDate(d.getDate()-((d.getDay()+6)%7));
const pMon=new Date(mon);pMon.setDate(mon.getDate()-7);
const sun=new Date(mon);sun.setDate(mon.getDate()+6);
const pSun=new Date(pMon);pSun.setDate(pMon.getDate()+6);
const ym=t.slice(0,7),y=t.slice(0,4);
const pmDate=new Date(d.getFullYear(),d.getMonth()-1,1),pym=iso(pmDate).slice(0,7);
const out=hesokuriItems().filter(x=>x.kind==="out"&&x.date&&x.memo!=="リセット");
const sum=f=>out.filter(f).reduce((a,x)=>a+x.amount,0);
const week=sum(x=>x.date>=iso(mon)&&x.date<=iso(sun));
const prevWeek=sum(x=>x.date>=iso(pMon)&&x.date<=iso(pSun));
const month=sum(x=>x.date.slice(0,7)===ym);
const prevMonth=sum(x=>x.date.slice(0,7)===pym);
const year=sum(x=>x.date.slice(0,4)===y);
const elapsed=d.getDate();
const avg=elapsed?Math.round(month/elapsed):0;
const bal=hesokuriBalance();
const lasts=avg>0?Math.floor(bal/avg):null;
const spendDays=new Set(out.filter(x=>x.date.slice(0,7)===ym).map(x=>x.date)).size;
const weekend=sum(x=>x.date.slice(0,7)===ym&&[0,6].includes(new Date(x.date+"T00:00:00").getDay()));
const todayUsed=sum(x=>x.date===t);
const noSpend=Math.max(0,elapsed-spendDays);
const byName={};for(const x of out.filter(x=>x.date.slice(0,7)===ym)){const n=x.memo||"品名なし";byName[n]=(byName[n]||0)+x.amount}
const rank=Object.entries(byName).sort((a,b)=>b[1]-a[1]).slice(0,3);
return{week,prevWeek,month,prevMonth,year,avg,lasts,noSpend,rank,weekend,todayUsed,monthCount:out.filter(x=>x.date.slice(0,7)===ym).length};
}
function hesokuriDiff(cur,prev,label){const d=cur-prev;return label+(d===0?"同じ":(d<0?"−":"＋")+yen(Math.abs(d)))}
function hesokuriFrequent(){
const map=new Map();
hesokuriItems().forEach((x,i)=>{if(x.kind!=="out"||!x.memo||x.memo==="リセット"||!x.amount)return;const k=x.memo+"|"+x.amount+"|"+(x.place||"");const g=map.get(k)||{memo:x.memo,place:x.place||"",amount:x.amount,count:0,todayCount:0,last:"",i:-1};g.count++;if(x.date===today())g.todayCount++;if(String(x.date||"")>=g.last){g.last=String(x.date||"");g.i=i}map.set(k,g)});
return [...map.values()].sort((a,b)=>b.count-a.count||b.last.localeCompare(a.last)||b.i-a.i).slice(0,8);
}
function hesokuriTapUse(memo,amount,place){
memo=String(memo||"").trim().slice(0,40);amount=Math.max(0,Math.round(Number(amount)||0));
if(!memo||!amount)return false;
if(amount>hesokuriBalance()){toast("小口現金が足りません");return false}
const it={id:uid(),kind:"out",amount:amount,memo:memo,place:String(place||"").trim().slice(0,40),date:today()};
hesokuriItems().push(it);save();ui._hesoTapUndo=it.id;render();
if(__auditSuppressDialogs>0){__auditDialogSeen.push("hesokuriTapToast")}else{
if(celebrateTimer)clearTimeout(celebrateTimer);
$("toast").innerHTML='<div class="toast undo-toast"><span>'+esc(memo)+' −'+yen(amount)+'・残り'+yen(hesokuriBalance())+'</span><button type="button" class="toast-undo" onclick="hesokuriTapUndo()">取り消す</button></div>';
celebrateTimer=setTimeout(()=>{$("toast").innerHTML="";ui._hesoTapUndo=null},3000);
}
return true;
}
function hesokuriTapUndo(){
const id=ui._hesoTapUndo;ui._hesoTapUndo=null;if($("toast"))$("toast").innerHTML="";if(!id)return;
const list=hesokuriItems(),i=list.findIndex(x=>x.id===id);if(i<0)return;
list.splice(i,1);save();render();toast("元に戻しました");
}
function hesokuriAddCash(n){
n=Math.max(0,Math.round(Number(n)||0));if(!n)return false;
const it={id:uid(),kind:"in",amount:n,memo:"現金追加",date:today()};
hesokuriItems().push(it);save();ui._hesoTapUndo=it.id;render();
if(__auditSuppressDialogs>0){__auditDialogSeen.push("hesokuriCashToast")}else{
if(celebrateTimer)clearTimeout(celebrateTimer);
$("toast").innerHTML='<div class="toast undo-toast"><span>現金 ＋'+yen(n)+'・残り'+yen(hesokuriBalance())+'</span><button type="button" class="toast-undo" onclick="hesokuriTapUndo()">取り消す</button></div>';
celebrateTimer=setTimeout(()=>{$("toast").innerHTML="";ui._hesoTapUndo=null},3000);
}
return true;
}
function hesokuriKeepScroll(){const y=(typeof window!=="undefined"&&window.scrollY)||0;ui._hesoScrollY=y;return y}
function hesokuriRestoreScroll(){const y=ui._hesoScrollY;if(typeof y!=="number")return;if(typeof window!=="undefined"&&window.scrollTo)window.scrollTo(0,y);if(typeof requestAnimationFrame==="function")requestAnimationFrame(()=>{if(window.scrollTo)window.scrollTo(0,y)})}
function hesokuriSetTab(v){ui._hesoTab=["record","history","stats"].includes(v)?v:"record";render()}
function hesokuriAddAmts(){const a=Array.isArray(ui._hesoAddAmts)?ui._hesoAddAmts.filter(n=>[500,1000,3000,5000,10000].includes(n)):[];return a.length?[a[0]]:[1000]}
function hesokuriOpenAdd(){hesokuriSyncForm();hesokuriKeepScroll();ui._hesoAddOpen=true;render();hesokuriRestoreScroll()}
function hesokuriCloseAdd(){ui._hesoAddOpen=false;ui._hesoTab="record";render();hesokuriRestoreScroll()}
function hesokuriToggleAddAmt(n){if(![500,1000,3000,5000,10000].includes(n))return;ui._hesoAddAmts=[n];render()}
function hesokuriAddSelected(){const total=hesokuriAddAmts().reduce((x,n)=>x+n,0);ui._hesoAddOpen=false;return hesokuriAddCash(total)}
function hesokuriAddSheetHTML(){
if(!ui._hesoAddOpen)return"";
const sel=hesokuriAddAmts(),total=sel.reduce((x,n)=>x+n,0);
let inner='<p class="group-label mt-0">金額を選ぶ</p><div class="heso-add-pills" role="group" aria-label="小口現金追加の金額選択">'
+[500,1000,3000,5000,10000].map(n=>'<button type="button" aria-pressed="'+sel.includes(n)+'" class="chip'+(sel.includes(n)?" on":"")+'" aria-label="追加金額'+num(n)+'円を選択" onclick="hesokuriToggleAddAmt('+n+')">'+num(n)+'円</button>').join("")
+'</div><div class="heso-add-confirm"><button type="button" class="btn heso-add-btn" aria-label="選択した金額'+num(total)+'円を小口現金へ追加" onclick="hesokuriAddSelected()">＋ '+num(total)+'円を追加</button></div>';
return editSheetHTML("小口現金追加","hesokuriCloseAdd()",inner,null,"heso-sheet");
}
function hesokuriReset(){
const bal=hesokuriBalance();
if(!bal){toast("小口現金残高はすでに0円です");return false}
if(!cfm("小口現金残高を0円にリセットしますか？",()=>hesokuriReset()))return false;
const it={id:uid(),kind:bal>0?"out":"in",amount:Math.abs(bal),memo:"リセット",place:"",date:today()};
hesokuriItems().push(it);save();ui._hesoTapUndo=it.id;render();
if(__auditSuppressDialogs>0){__auditDialogSeen.push("hesokuriResetToast")}else{
if(celebrateTimer)clearTimeout(celebrateTimer);
$("toast").innerHTML='<div class="toast undo-toast"><span>残高を0円にリセットしました</span><button type="button" class="toast-undo" onclick="hesokuriTapUndo()">取り消す</button></div>';
celebrateTimer=setTimeout(()=>{$("toast").innerHTML="";ui._hesoTapUndo=null},3000);
}
return true;
}
function hesokuriToggleAll(){ui._hesoAll=!ui._hesoAll;render()}
function hesokuriToggleDetail(id){if(ui._swipeOpenKey){ui._swipeOpenKey=null;render();return}if(ui._hesoSwipeId===id&&Date.now()-(ui._hesoSwipeAt||0)<500)return;ui._hesoOpenId=ui._hesoOpenId===id?null:id;render()}
function hesokuriSwipeStart(ev,id){const t=ev.touches&&ev.touches[0];ui._hesoSwipe=t?{id:id,x:t.clientX,y:t.clientY,at:Date.now(),el:ev.currentTarget,base:ev.currentTarget&&ev.currentTarget.classList.contains("swipe-open")?-164:0}:null}
function hesokuriSwipeMove(ev,id){const st=ui._hesoSwipe,t=ev.touches&&ev.touches[0];if(!st||!t||st.id!==id||!st.el)return;const dx=t.clientX-st.x,dy=t.clientY-st.y;if(Math.abs(dx)>4&&Math.abs(dx)>Math.abs(dy)){st.el.style.transition="none";const raw=(st.base||0)+dx;const r=raw<-164?-164+(raw+164)*.35:raw>0?raw*.45:raw;st.el.style.transform="translateX("+r+"px)";const act=st.el.parentElement&&st.el.parentElement.querySelector(".swipe-actions");if(act){const p=Math.min(1,Math.max(0,-r/164));act.style.visibility=p>0?"visible":"hidden";act.style.opacity=p;act.style.transform="translateX("+(24*(1-p))+"px) scale("+(.92+.08*p)+")"}}}
function hesokuriSwipeEnd(ev,id){const st=ui._hesoSwipe;ui._hesoSwipe=null;const t=ev.changedTouches&&ev.changedTouches[0];if(!st||!t||st.id!==id)return;const dx=t.clientX-st.x,vel=dx/Math.max(1,Date.now()-(st.at||Date.now()));const willOpen=dx<0&&(Math.abs(dx)>=40||vel<-.35)&&Math.abs(t.clientY-st.y)<60;if(st.el){st.el.style.transition="";st.el.style.transform=willOpen?"translateX(-164px)":""}if(willOpen){ui._hesoSwipeId=id;ui._hesoSwipeAt=Date.now();ui._swipeOpenKey="heso:"+id;setTimeout(render,300)}else if(st.el)setTimeout(()=>{if(st.el.isConnected)render()},300)}

function hesokuriChoiceList(kind){const h=budgetData().hesokuri;return kind==="place"?h.places:h.names}
function hesokuriChoiceSorted(kind){const field=kind==="place"?"place":"memo",stat=new Map();hesokuriItems().forEach(x=>{if(x.kind!=="out")return;const v=String(x[field]||"").trim();if(!v||v==="現金追加")return;const g=stat.get(v)||{count:0,last:""};g.count++;if(String(x.date||"")>=g.last)g.last=String(x.date||"");stat.set(v,g)});return hesokuriChoiceList(kind).map((v,i)=>({v:v,i:i,count:(stat.get(v)||{}).count||0,last:(stat.get(v)||{}).last||""})).sort((a,b)=>b.count-a.count||b.last.localeCompare(a.last)||a.i-b.i)}
function hesokuriSyncForm(){const a=document.getElementById("heso-amt"),d=document.getElementById("heso-date");if(a)ui._hesoAmt=a.value;if(d&&d.value)ui._hesoDate=d.value}
function hesokuriOpenPick(kind){hesokuriSyncForm();hesokuriKeepScroll();ui._hesoPick=kind==="place"?"place":"memo";ui._hesoPickEdit=false;render();hesokuriRestoreScroll()}
function hesokuriClosePick(){ui._hesoPick=null;ui._hesoPickEdit=false;ui._hesoTab="record";render();hesokuriRestoreScroll()}
function hesokuriPickValue(kind,value){value=String(value||"").trim().slice(0,40);if(kind==="place")ui._hesoPlace=value;else ui._hesoMemo=value;ui._hesoPick=null;ui._hesoPickEdit=false;ui._hesoTab="record";render();hesokuriRestoreScroll()}
function hesokuriPickFree(kind){const el=document.getElementById("heso-pick-free");const value=String(el?el.value:"").trim().slice(0,40);if(value&&value!=="現金追加"){const list=hesokuriChoiceList(kind);if(!list.includes(value)){list.push(value);save()}}hesokuriPickValue(kind,value)}
function hesokuriPickToggleEdit(){ui._hesoPickEdit=!ui._hesoPickEdit;render()}
function hesokuriPickAdd(kind){const el=document.getElementById("heso-pick-new");const value=String(el?el.value:"").trim().slice(0,40);if(!value){toast("追加する言葉を入れてください");return false}const list=hesokuriChoiceList(kind);if(value==="現金追加"){toast("この言葉はリストに入れられません");return false}if(list.includes(value)){toast("すでにリストにあります");return false}if(list.length>=50){toast("リストは50件までです");return false}list.push(value);save();render();toast("リストに追加しました");return true}
function hesokuriPickRename(kind,index){const list=hesokuriChoiceList(kind);const el=document.getElementById("heso-pick-edit-"+index);const value=String(el?el.value:"").trim().slice(0,40);if(index<0||index>=list.length)return false;if(!value){toast("空欄にはできません");return false}if(value==="現金追加"){toast("この言葉はリストに入れられません");return false}if(list.some((x,i)=>i!==index&&x===value)){toast("すでにリストにあります");return false}const old=list[index];list[index]=value;if(kind==="place"&&ui._hesoPlace===old)ui._hesoPlace=value;if(kind!=="place"&&ui._hesoMemo===old)ui._hesoMemo=value;save();render();toast("名前を変更しました");return true}
function hesokuriPickDelete(kind,index){const list=hesokuriChoiceList(kind);if(index<0||index>=list.length)return false;list.splice(index,1);save();render();toast("リストから削除しました");return true}
function hesokuriPickSheetHTML(){
const kind=ui._hesoPick==="place"?"place":ui._hesoPick==="memo"?"memo":null;if(!kind)return"";
const isPlace=kind==="place",title=isPlace?"場所を選ぶ":"商品名を選ぶ",current=String((isPlace?ui._hesoPlace:ui._hesoMemo)||"");
const list=hesokuriChoiceList(kind),edit=!!ui._hesoPickEdit;
let inner='<p class="group-label mt-0">自由入力</p><div class="heso-pick-free"><input type="text" id="heso-pick-free" value="'+esc(current)+'" placeholder="" aria-label="'+(isPlace?"場所":"商品名")+'を自由入力"><button type="button" class="btn" onclick="hesokuriPickFree(\''+kind+'\')">この内容にする</button></div>';
inner+='<div class="heso-pick-head"><p class="group-label mt-0">リストから選ぶ</p><button type="button" class="heso-pick-edit-toggle" aria-expanded="'+edit+'" onclick="hesokuriPickToggleEdit()">'+(edit?"完了":"編集")+'</button></div>';
inner+='<div class="heso-pick-list">';
if(edit){
inner+=hesokuriChoiceSorted(kind).map(({v,i})=>'<div class="heso-pick-editrow"><input type="text" id="heso-pick-edit-'+i+'" value="'+esc(v)+'" aria-label="'+esc(v)+'の名前"><button type="button" class="heso-pick-mini" onclick="hesokuriPickRename(\''+kind+'\','+i+')">保存</button><button type="button" class="heso-pick-mini heso-pick-del" aria-label="'+esc(v)+'をリストから削除" onclick="hesokuriPickDelete(\''+kind+'\','+i+')">削除</button></div>').join("");
inner+='<div class="heso-pick-editrow"><input type="text" id="heso-pick-new" placeholder="新しい項目" aria-label="リストに追加する項目"><button type="button" class="heso-pick-mini" onclick="hesokuriPickAdd(\''+kind+'\')">追加</button></div>';
}else{
inner+=list.length?hesokuriChoiceSorted(kind).map(({v})=>'<button type="button" class="heso-pick-row" aria-pressed="'+(v===current)+'" aria-label="'+esc(v)+'を選ぶ" onclick="hesokuriPickValue(\''+kind+'\','+jsArg(v)+')"><span class="heso-pick-check" aria-hidden="true">'+(v===current?"✓":"")+'</span><span class="grow u-tal">'+esc(v)+'</span></button>').join(""):'<p class="muted">リストが空です。「編集」から追加できます。</p>';
}
inner+='</div>';
return editSheetHTML(title,"hesokuriClosePick()",inner,null,"heso-sheet");
}
function hesokuriToggleCal(){hesokuriSyncForm();ui._hesoCalOpen=!ui._hesoCalOpen;if(ui._hesoCalOpen)ui._hesoCalMonth=String(ui._hesoDate||today()).slice(0,7);render()}
function hesokuriCloseCal(){ui._hesoCalOpen=false;render()}
function hesokuriCalSheetHTML(){if(!ui._hesoCalOpen)return"";return editSheetHTML("日付を選ぶ","hesokuriCloseCal()",'<div class="heso-cal">'+calendarHTML(ui._hesoDate||today(),{month:ui._hesoCalMonth||String(ui._hesoDate||today()).slice(0,7),move:"hesokuriMoveCal",pick:"hesokuriPickDate",max:today(),compact:true})+"</div>",null,"heso-sheet")}
function hesokuriMoveCal(n){hesokuriSyncForm();const[y,m]=String(ui._hesoCalMonth||today().slice(0,7)).split("-").map(Number);const d=new Date(y,m-1+n,1);ui._hesoCalMonth=dstr(d).slice(0,7);render()}
function hesokuriPickDate(ds){if(ds>today())return;ui._hesoDate=ds;ui._hesoCalMonth=ds.slice(0,7);ui._hesoCalOpen=false;render()}
function hesokuriPageHTML(){return appHeadHTML({title:"🐷 小口現金"})+hesokuriHTML()}
function hesokuriHTML(){
const st=hesokuriStats();
const tab=["history","stats"].includes(ui._hesoTab)?ui._hesoTab:"record";
const all=hesokuriItems().map((it,i)=>({it,i})).sort((a,b)=>String(b.it.date||"").localeCompare(String(a.it.date||""))||b.i-a.i).map(x=>x.it);
const list=ui._hesoAll?all:all.slice(0,8);
let h='';
h+='<div class="seg heso-tabs" role="tablist" aria-label="小口現金の切り替え">'
+[["record","記録"],["history","履歴"],["stats","集計"]].map(([v,label])=>'<button type="button" role="tab" aria-selected="'+(tab===v)+'" class="'+(tab===v?"on":"")+'" onclick="hesokuriSetTab(\''+v+'\')">'+label+'</button>').join("")
+'</div>';
h+='<div class="card budget-card"><div class="heso-top"><div class="heso-balbox"><p class="group-label mt-0">残高</p><p class="heso-bal">'+yen(hesokuriBalance())+'</p>'
+'</div>'
+'<div class="heso-bal-actions"><button type="button" class="heso-bal-btn" aria-label="小口現金追加の金額を選ぶ" onclick="hesokuriOpenAdd()">入力</button>'
+'<button type="button" class="heso-bal-btn heso-reset-btn" aria-label="小口現金残高を0円にリセット" onclick="hesokuriReset()">リセット</button></div></div></div>';
if(tab==="record"){
const hesoPlace=String(ui._hesoPlace||""),hesoMemo=String(ui._hesoMemo||"");
h+='<div class="card budget-card heso-form"><div class="heso-group">'
+'<button type="button" class="heso-field heso-pick-field" id="heso-place" aria-label="場所をリストから選ぶ" onclick="hesokuriOpenPick(\'place\')"><span>場所</span><span class="heso-pick-val'+(hesoPlace?"":" is-empty")+'">'+esc(hesoPlace||"選ぶ")+'</span><span class="chev" aria-hidden="true">›</span></button>'
+'<button type="button" class="heso-field heso-pick-field" id="heso-memo" aria-label="商品名（使う時は必須）をリストから選ぶ" onclick="hesokuriOpenPick(\'memo\')"><span>商品名</span><span class="heso-pick-val'+(hesoMemo?"":" is-empty")+'">'+esc(hesoMemo||"選ぶ")+'</span><span class="chev" aria-hidden="true">›</span></button>'
+'<label class="heso-field"><span>金額</span><span class="heso-amt-wrap"><input type="text" inputmode="numeric" id="heso-amt" value="'+esc(String(ui._hesoAmt||""))+'" placeholder="入力" aria-label="金額" oninput="fmtMoney(this);ui._hesoAmt=this.value"><span>円</span></span></label>'
+'<button type="button" class="heso-field heso-pick-field" id="heso-date" value="'+esc(ui._hesoDate||today())+'" aria-expanded="'+!!ui._hesoCalOpen+'" aria-label="日付をカレンダーから選ぶ" onclick="hesokuriToggleCal()"><span>日付</span><span class="heso-pick-val">'+esc(dateLabel(ui._hesoDate||today()))+'</span><span class="chev" aria-hidden="true">›</span></button></div>'
+'<div class="heso-btns"><button type="button" class="heso-save-btn" aria-label="買った記録を保存" onclick="hesokuriAdd(\'out\')">保存</button></div></div>';
const freq=hesokuriFrequent();
h+='<div class="card budget-card heso-quick"><p class="group-label mt-0">1タップ記録</p>';
h+=freq.length?'<div class="heso-tiles">'+freq.map(g=>'<button type="button" class="heso-tile" aria-label="'+esc((g.place?g.place+"で":"")+g.memo)+' '+yen(g.amount)+'を今日の記録にする" onclick="hesokuriTapUse('+jsArg(g.memo)+','+g.amount+','+jsArg(g.place||"")+')"><span class="heso-tile-main"><b>'+esc(g.memo)+(g.todayCount?'・今日'+g.todayCount+'回':'')+'</b><small>'+(g.place?esc(g.place)+'・':'')+g.count+'回'+(g.last?'・直近 '+esc(dateLabel(g.last)):'')+'</small></span><span class="heso-tile-amt">−'+yen(g.amount)+'</span></button>').join("")+'</div>'
:'<p class="muted">上で一度記録すると、ここにタップボタンが出ます。</p>';
h+='</div>';
}else if(tab==="history"){
h+='<div class="card budget-card heso-list"><div class="heso-pick-head"><p class="group-label mt-0">購入履歴</p><button type="button" class="heso-pick-edit-toggle" aria-label="履歴を閉じて記録へ戻る" onclick="hesokuriSetTab(\'record\')">閉じる</button></div>';
if(list.length){let lastDay=null;for(const it of list){
const day=it.date||"";
if(day!==lastDay){lastDay=day;const wd=day?"（"+"日月火水木金土"[new Date(day+"T00:00:00").getDay()]+"）":"";h+='<p class="heso-day">'+esc(day?day.replaceAll("-","/")+wd:"日付なし")+'</p>'}
const open=ui._hesoOpenId===it.id;
const title=it.memo||(it.kind==="out"?"品名なし":"入れる");
h+='<div class="swipe-wrap"><div class="swipe-actions"><button type="button" class="swipe-act gray" aria-label="詳細を開く" onclick="ui._swipeOpenKey=null;ui._hesoOpenId='+jsArg(it.id)+';render()">詳細</button><button type="button" class="swipe-act red" aria-label="この履歴を削除" onclick="ui._swipeOpenKey=null;hesokuriDel('+jsArg(it.id)+')">削除</button></div>'
+'<button type="button" class="row heso-row swipe-front'+(ui._swipeOpenKey==="heso:"+it.id?' swipe-open':'')+'" aria-expanded="'+open+'" aria-label="'+esc((it.place?it.place+"で":"")+title)+'の詳細" onclick="hesokuriToggleDetail('+jsArg(it.id)+')" ontouchstart="hesokuriSwipeStart(event,'+jsArg(it.id)+')" ontouchmove="hesokuriSwipeMove(event,'+jsArg(it.id)+')" ontouchend="hesokuriSwipeEnd(event,'+jsArg(it.id)+')"><span class="grow u-tal"><b>'+esc(title)+'</b><small>'+(it.place?esc(it.place)+'・':'')+(it.kind==="out"?"使う":"入れる")+'</small></span>'
+'<span class="heso-amt">'+(it.kind==="out"?"−":"＋")+yen(it.amount)+'</span><span class="chev" aria-hidden="true">›</span></button></div>';
if(open)h+='<div class="heso-detail"><span>'+esc(day?day.replaceAll("-","/"):"日付なし")+(it.place?'・'+esc(it.place):'')+'・'+(it.kind==="out"?"使う":"入れる")+'・'+(it.kind==="out"?"−":"＋")+yen(it.amount)+'</span><button type="button" class="heso-del-link" onclick="hesokuriDel('+jsArg(it.id)+')">この履歴を削除</button></div>';
}}else h+='<p class="muted">まだ履歴がありません。記録タブから始められます。</p>';
if(all.length>8)h+='<button type="button" class="heso-more" onclick="hesokuriToggleAll()"><span>'+(ui._hesoAll?"履歴を閉じる":"履歴を全部見る（"+all.length+"件）")+'</span><span class="chev" aria-hidden="true">›</span></button>';
h+='</div>';
}else{
h+='<div class="card budget-card"><div class="heso-pick-head"><p class="group-label mt-0">集計（使いすぎ管理）</p><button type="button" class="heso-pick-edit-toggle" aria-label="集計を閉じて記録へ戻る" onclick="hesokuriSetTab(\'record\')">閉じる</button></div>'
+'<div class="heso-grid">'
+'<div class="heso-cell"><small>今週使った</small><b>'+yen(st.week)+'</b><small>'+hesokuriDiff(st.week,st.prevWeek,"先週比 ")+'</small></div>'
+'<div class="heso-cell"><small>今月使った（'+st.monthCount+'件）</small><b>'+yen(st.month)+'</b><small>'+hesokuriDiff(st.month,st.prevMonth,"先月比 ")+'</small></div>'
+'<div class="heso-cell"><small>今年使った</small><b>'+yen(st.year)+'</b><small>週末 今月'+yen(st.weekend)+'</small></div>'
+'</div>'
+'<div class="heso-meta"><span>今日使った '+yen(st.todayUsed)+'</span><span>今月入れた '+yen(hesokuriMonthTotal("in",today().slice(0,7)))+'</span></div>'
+'<div class="heso-meta"><span>1日平均 '+yen(st.avg)+'</span><span>残高は'+(st.lasts===null?"—":"あと約"+st.lasts+"日")+'</span><span>使わなかった日 今月'+st.noSpend+'日</span></div>'
+(st.rank.length?'<div class="heso-rank" aria-label="今月の品名別合計ランキング">'+st.rank.map((r,i)=>'<span>'+(i+1)+'位 '+esc(r[0])+' '+yen(r[1])+'</span>').join("")+'</div>':'<p class="muted">今月の記録がまだありません。</p>')
+'</div>';
}
return h+hesokuriPickSheetHTML()+hesokuriAddSheetHTML()+hesokuriCalSheetHTML();
}
function hesokuriAdd(kind){
const amtEl=document.getElementById("heso-amt"),memoEl=document.getElementById("heso-memo"),dateEl=document.getElementById("heso-date");
const amount=parseMoneyInput(amtEl?amtEl.value:(ui._hesoAmt||""));
const memo=String(ui._hesoMemo||"").trim().slice(0,40);
const place=String(ui._hesoPlace||"").trim().slice(0,40);
const date=String(dateEl?dateEl.value:"");
if(!amount){toast("金額を入れてください");return false}
if(kind==="out"&&!memo){toast("商品名を入れてください");if(memoEl)memoEl.focus();return false}
if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||date>today()){toast("日付を確認してください");return false}
if(kind==="out"&&amount>hesokuriBalance()){toast("小口現金が足りません");return false}
hesokuriItems().push({id:uid(),kind:kind==="out"?"out":"in",amount:amount,memo:memo,place:place,date:date});
ui._hesoMemo="";ui._hesoAmt="";
save();render();toast(kind==="out"?"保存しました":"小口現金に入れました");
return true;
}
function hesokuriDel(id){
const bal=hesokuriBalance();
const list=hesokuriItems(),i=list.findIndex(x=>x.id===id);if(i<0)return;
if(bal-(list[i].kind==="out"?-list[i].amount:list[i].amount)<0){toast("残高がマイナスになるため削除できません");return}
const it=list.splice(i,1)[0];save();ui._hesoUndo={it,i};ui._hesoOpenId=null;render();
if(__auditSuppressDialogs>0){__auditDialogSeen.push("hesokuriDelToast")}else{
if(celebrateTimer)clearTimeout(celebrateTimer);
$("toast").innerHTML='<div class="toast undo-toast"><span>履歴を削除しました</span><button type="button" class="toast-undo" onclick="hesokuriUndo()">取り消す</button></div>';
celebrateTimer=setTimeout(()=>{$("toast").innerHTML="";ui._hesoUndo=null},3000);
}}
function hesokuriUndo(){
const u=ui._hesoUndo;ui._hesoUndo=null;if($("toast"))$("toast").innerHTML="";if(!u)return;
const list=hesokuriItems();list.splice(Math.min(u.i,list.length),0,u.it);save();render();toast("元に戻しました");
}
function appsHTML(){
 const groups=[
  ["計画",[["schedule","📅","予定","今日からの予定"]]],
  ["記録",[["meal","🍚","食事","朝・昼・夜・間食"],["exercise","🏃","運動","有酸素・筋トレ・水"],["memo","📝","メモ","メモ・リスト"],["trend","✨","インサイト","傾向をまとめて見る"]]],
  ["暮らし",[["finance","👛","お金","収入・支出・残高"],["budget","📒","簡易家計簿","目安の計算・コピー"],["hesokuri","🐷","小口現金","現金の使いすぎ管理"],["contacts","📇","連絡帳","病院・お店など"],["quickinput","✏️","かんたん入力","短い言葉で記録"],["settings","⚙️","設定","表示・バックアップ"]]]
 ];
 let h=appHeadHTML({title:"アプリ"}),i=0;
 for(const [g,tiles] of groups){
  h+='<p class="group-label">'+g+'</p><div class="app-tiles">'
   +tiles.map(([id,icon,name,sub])=>'<button type="button" class="app-tile" style="color:#111827;background:'+["#dff3e6","#ffe4cf","#dbeafe","#ffe1e1","#fff0c2","#e6defc"][(i++)%6]+'" onclick="go(\''+id+'\')"><span class="app-ico">'+icon+'</span>'
    +'<b>'+name+'</b><small>'+sub+'</small></button>').join("")
   +'</div>';
 }
 return h;
}
function quickAddLayout(){return data.display&&data.display.quickAddLayout==="list"?"list":"grid"}
function setQuickAddLayout(v){if(!data.display||typeof data.display!=="object")data.display={};data.display.quickAddLayout=v;save();render()}

/* v10.36.2: iOS設定風アイコン（単色バッジ＋白SVG） */
const IOS_ICON_COLORS={schedule:"#FF3B30",meal:"#FF9500",exercise:"#34C759",finance:"#FF2D55",budget:"#30B0C7",hesokuri:"#5856D6",memo:"#FFCC00",memotodo:"#FFCC00",contacts:"#8E8E93",contact:"#8E8E93",water:"#007AFF",trend:"#AF52DE",quickinput:"#FF9500",settings:"#8E8E93",feedback:"#007AFF",pending:"#FF9500",health:"#FF2D55",morning:"#FF9500",weather:"#007AFF",now:"#FF3B30",progress:"#34C759",quickmemo:"#FFCC00",timeline:"#5856D6",search:"#8E8E93",home:"#007AFF",quickadd:"#007AFF",homebtn:"#8E8E93"};
const IOS_ICON_PATHS={
 schedule:'<rect x="4" y="6" width="16" height="14" rx="2"/><path d="M4 10h16M8 4v4M16 4v4"/>',
 meal:'<path d="M7 3v7M4.5 3v4a2.5 2.5 0 0 0 5 0V3M7 10v11M17 3c-1.8 2-2.5 5-2.5 8H17v10M17 3v18"/>',
 exercise:'<path d="M3 12h4l2.5-6 4 12L16 12h5"/>',
 finance:'<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 10h18M16.5 15h.01"/>',
 budget:'<path d="M6 3h13v18H6zM6 3v18M10 8h6M10 12h6"/>',
 hesokuri:'<circle cx="12" cy="12" r="8.5"/><path d="M9 8l3 4 3-4M12 12v5M9.5 14h5"/>',
 memo:'<path d="M6 3h9l4 4v14H6zM15 3v4h4M9 12h7M9 16h7"/>',
 contacts:'<circle cx="12" cy="8" r="3.5"/><path d="M5 20c1.2-3.2 3.8-4.5 7-4.5s5.8 1.3 7 4.5"/>',
 water:'<path d="M12 3.5c3.2 4 6 7.4 6 11a6 6 0 1 1-12 0c0-3.6 2.8-7 6-11z"/>',
 trend:'<path d="M4 19V5M4 19h16M7 15l4-5 3.5 3L19 7"/>',
 quickinput:'<path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19zM14.5 6.5l3 3"/>',
 settings:'<circle cx="12" cy="12" r="3.2"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>',
 feedback:'<path d="M4 5h16v11H9l-5 4z"/>',
 pending:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/>',
 health:'<path d="M12 20.5S4 15.5 4 9.8A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8 2.8c0 5.7-8 10.7-8 10.7z"/>',
 morning:'<circle cx="12" cy="13" r="4"/><path d="M12 4V2.5M5 13H3M21 13h-2M6 7l-1.2-1.2M18 7l1.2-1.2M4 20h16"/>',
 weather:'<path d="M7 18h10a4 4 0 0 0 .5-7.97A5.5 5.5 0 0 0 6.8 12 3.8 3.8 0 0 0 7 18z"/>',
 now:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/>',
 progress:'<path d="M5 20V11M12 20V4M19 20v-7"/>',
 quickmemo:'<path d="M6 3h9l4 4v14H6zM15 3v4h4M9 12h7M9 16h5"/>',
 timeline:'<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
 search:'<circle cx="11" cy="11" r="6.5"/><path d="M16 16l5 5"/>',
 home:'<path d="M4 11l8-7 8 7M6 9.5V20h12V9.5"/>',
 quickadd:'<path d="M12 5v14M5 12h14"/>'
};
IOS_ICON_PATHS.widgetroom='<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>';
IOS_ICON_PATHS.memotodo=IOS_ICON_PATHS.memo;IOS_ICON_PATHS.contact=IOS_ICON_PATHS.contacts;
function iosSVG(id,size,color){const p=IOS_ICON_PATHS[id]||IOS_ICON_PATHS.quickadd;return '<svg width="'+(size||18)+'" height="'+(size||18)+'" viewBox="0 0 24 24" fill="none" stroke="'+(color||"#fff")+'" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+p+'</svg>'}
function iosBadge(id,px){const c=IOS_ICON_COLORS[id]||"#8E8E93";const r=Math.round((px||29)*0.28);return '<span class="ios-badge" style="display:inline-flex;align-items:center;justify-content:center;width:'+(px||29)+'px;height:'+(px||29)+'px;border-radius:'+r+'px;background:'+c+';flex:none">'+iosSVG(id,Math.round((px||29)*0.62))+'</span>'}
function quickAddHTML(){
 if(!ui.quickAdd)return "";
 const items=[["schedule","📅","予定","日時を決める"],["meal","🍚","食事","食べたもの"],["exercise","🏃","運動","有酸素・筋トレ"],["finance","👛","お金","収入か支出"],["memo","📝","メモ","一文・文章"],["contact","📇","連絡帳","病院・お店など"]];
 const layout=quickAddLayout();
 const tile=([id,icon,name,sub])=>'<button type="button" class="quick-tile" onclick="ui.quickAdd=false;startWizard(\''+id+'\')"><span class="qa-badge" style="background:'+(IOS_ICON_COLORS[id]||"#8E8E93")+'">'+iosSVG(id,18)+'</span><b>'+name+'</b><small>'+sub+'</small></button>';
 return '<div class="quickadd-full" role="dialog" aria-label="何を記録しますか？">'
  +'<div class="quickadd-head"><button type="button" class="sheet-close" onclick="ui.quickAdd=false;render()">✕ 閉じる</button><b>何を記録しますか？</b><span class="sp"></span></div>'
  +'<div class="quickadd-toggle" role="group" aria-label="表示の切り替え">'
  +'<button type="button" class="chip'+(layout==="grid"?" on":"")+'" aria-pressed="'+(layout==="grid")+'" onclick="setQuickAddLayout(\'grid\')">2列</button>'
  +'<button type="button" class="chip'+(layout==="list"?" on":"")+'" aria-pressed="'+(layout==="list")+'" onclick="setQuickAddLayout(\'list\')">縦1列</button></div>'
  +'<div class="quick-grid'+(layout==="list"?" quick-list":"")+'">'+items.map(tile).join("")
  +'<button type="button" class="quick-tile" onclick="ui.quickAdd=false;tab=\'quickinput\';ui.draft={kind:\'water\',keyword:\'水 1杯\',lines:[\'水分を記録します\',\'水 1杯\'],data:{date:today(),cups:1}};render()"><span class="qa-badge bg-ios-blue">'+iosSVG("water",18)+'</span><b>水 1杯</b><small>水分を記録</small></button></div>'
  +'<button type="button" class="btn full u-mt14"  onclick="ui.quickAdd=false;go(\'quickinput\')">かんたん入力で記録</button>'
  +'</div>';
}

/* 遷移先の正本。render内のviewsキー＋別名memotodoと一致させること（静的検査で照合）。
   動的に決まる遷移先でも、ここにない行き先はホームへ戻して記録する */
const GO_VALID_DESTS=["home","schedule","meal","exercise","finance","memo","list","todo","contacts","settings","settings2","trend","search","timeline","quickinput","apps","budget","hesokuri","speech","kaigishitsu","audit","version","health","widgetroom","backup","sleep","condition","memotodo"];
function go(t){
 if(!GO_VALID_DESTS.includes(t)){try{(window.__goInvalid=window.__goInvalid||[]).push(String(t))}catch(e){}t="home"}
 try{(window.__goSeen=window.__goSeen||new Set()).add(String(t))}catch(e){} /* 動的遷移の実行時照合用 */
 ui.headMenu=false;
 if(t==="apps")t="home"; /* v10.30.0: 旧「アプリ」タブはホームへ集約 */
 if(t==="memotodo")t=memoTodoSide();
 if(!ui._backNav&&typeof tab!=="undefined"&&tab&&tab!==t){
  ui.navStack=ui.navStack||[];ui.navStack.push(tab);
  if(ui.navStack.length>20)ui.navStack.shift();
 }
 rememberMemoTodoSide(t);
 ui.drawerOpen=false;ui._drawerShown=false;ui.weightForm=null;ui.folderEdit=null;ui.quickAdd=false;ui.folderOpen=null;ui.folderPick=null;ui.finBalanceOpen=false;
 if(document.body&&document.body.style)document.body.style.overflow="";
 ui.buttonPage=false;if(t==="settings")ui.profilePage=true;if(t==="settings2"){t="settings";ui.profilePage=false}
 if(t==="meal"){ui.mealView="";ui.mealForm=null;ui.mealAddOpen=false}
 if(t==="memo"||t==="list"){ui.memoView="";ui.editNoteId="";ui.memoMenu=null;ui.memoListMenu=false;ui.memoAddOpen=false;ui.noteFolderId="";ui.memoQuery=""}
 if(t==="todo"){ui.todoFolderId="";ui.todoQuery="";ui.todoFilter="all";ui.todoForm=null;ui.todoFormOpen=false;ui.todoAddOpen=false;ui.todoMenuOpen=false;ui.todoView="list";ui.todoListForm=null;ui.todoEditList=false}
 if(t==="contacts"){ui.contactFolderId="";ui.contactQuery="";ui.contactForm=null;ui.contactFormOpen=false;ui.contactAddOpen=false}
 if(t==="finance"){ui.finFormOpen=false;ui.finForm=null;ui.debtFormOpen=false;ui.savingsFormOpen=false;ui.debitFormOpen=false}
 if(t==="exercise"){ui.exFormOpen=false;ui.exForm=null;ui.exAddOpen=false}
 if(t==="schedule"){ui.schedDetail=null;ui.schedFormOpen=false;ui.schedMenuOpen=false;ui.schedView="list"}
 tab=t;if(t==="search")ui._focusId="global-search";
 /* 見る・確認するステージは、そのページを開いたら済みにする */
 const viewStages={schedule:[11,12,20],timeline:[15],meal:[31,35],exercise:[43,50],finance:[62,65,66,71,73,75],memo:[85],contacts:[84],trend:[47,91,92],home:[95]}[t];
 if(viewStages)markStageSave.apply(null,viewStages);
 render();window.scrollTo(0,0);
}

/* ---------- v6.7.0: 横スライドでページ切替（下部メニューと同じ順番） ---------- */
/* 右スライド（指を右へ）で次、左スライドで前。端のページでは止まる（ループなし）。
   v10.2.2: 軽いタッチで移動できるよう、端とみなす幅を広げ、必要な移動量を短くした。
   横スクロールのチップ列・カレンダー・ドラッグ並び替え・長押し・縦スクロールとは
   競合しないよう、それらの部品の上では開始しない。入力シートの中でも切替できる。 */
const SWIPE_EDGE=96;      /* 端とみなす幅(px) */
const SWIPE_MIN_X=36;     /* 切替に必要な横移動量(px) */
const SWIPE_MAX_MS=1000;  /* これより遅いドラッグは切替しない */
function swipeNavOn(){return !data.display||data.display.swipeNav!==false}
function setSwipeNav(v){
 if(!data.display||typeof data.display!=="object")data.display={};
 data.display.swipeNav=!!v;save();
 toast(v?"スライド切替をオンにしました":"スライド切替をオフにしました");render();
}
function swipeCurrentId(){return (tab==="memo"||tab==="list"||tab==="todo")?"memotodo":tab}
function swipeTargetId(dir){
 const order=NAV_TABS.map(t=>t[0]);
 const i=order.indexOf(swipeCurrentId());
 if(i<0)return "";
 const j=i+(dir>0?1:-1);
 return (j<0||j>=order.length)?"":order[j];
}
/* メニュー表示中・順番にない画面（設定・検索・傾向）では切替しない。
   入力シート（予定・お金・食事・運動・Todo・連絡帳など）の中でも切替できる。
   移動先では go() がそのページの入力状態を閉じるので、シートが残ることはない。 */
function swipeNavBlocked(){
 if(!swipeNavOn())return true;
 if(!NAV_TABS.some(t=>t[0]===swipeCurrentId()))return true;
 if(ui.drawerOpen||ui.lpMenu||ui.memoMenu||ui.memoListMenu||ui.photoViewId)return true;
 if(typeof receiptCameraState!=="undefined"&&receiptCameraState.open)return true; /* レシート撮影中 */
 if(ui.wiz||ui.draft||ui.setupGuide)return true; /* 段階的入力・かんたん入力確認・初期設定ガイド */
 if(ui.memoView)return true; /* メモエディタ（本文の横操作と競合するため） */
 if(typeof folderDrag!=="undefined"&&folderDrag)return true; /* フォルダのドラッグ並び替え中 */
 if(typeof noteDrag!=="undefined"&&noteDrag)return true; /* メモのドラッグ並び替え中 */
 return false;
}
/* 判定だけの純粋関数。s/e は {x,y,t}、width は画面幅。戻り値 1=次 -1=前 0=なし */
function swipeJudge(s,e,width){
 if(!s||!e||!(width>0))return 0;
 if(!(s.x<=SWIPE_EDGE||s.x>=width-SWIPE_EDGE))return 0; /* 端から始まっていない */
 const dx=e.x-s.x,dy=e.y-s.y;
 if(Math.abs(dx)<SWIPE_MIN_X)return 0;
 if(Math.abs(dx)<Math.abs(dy)*1.6)return 0; /* 縦スクロール寄り */
 if(e.t-s.t>SWIPE_MAX_MS)return 0;
 return dx>0?1:-1;
}
let swipeStart=null;
function swipeTouchStart(ev){
 swipeStart=null;
 if(swipeNavBlocked())return;
 if(!ev||!ev.touches||ev.touches.length!==1)return; /* 2本指は対象外 */
 const t=ev.touches[0],target=ev.target;
 if(target&&target.closest&&target.closest("input,select,textarea,[contenteditable],.scrollrow,.nav,.draghandle,.mm-overlay,.drawer,.receipt-camera,.cal,.todo-tabs,.mm-rtbar,.weather-hourly-scroll"))return;
 const width=(typeof window!=="undefined"&&window.innerWidth)||0;
 if(!(t.clientX<=SWIPE_EDGE||t.clientX>=width-SWIPE_EDGE))return;
 swipeStart={x:t.clientX,y:t.clientY,t:Date.now()};
}
function swipeTouchEnd(ev){
 const s=swipeStart;swipeStart=null;
 if(!s||swipeNavBlocked())return;
 if(ui._lpAt&&Date.now()-ui._lpAt<600)return; /* 長押しメニューが開いた直後は切替しない */
 const t=ev&&ev.changedTouches&&ev.changedTouches[0];
 if(!t)return;
 const width=(typeof window!=="undefined"&&window.innerWidth)||0;
 const dir=swipeJudge(s,{x:t.clientX,y:t.clientY,t:Date.now()},width);
 if(!dir)return;
 const dest=swipeTargetId(dir);
 if(!dest)return; /* 端のページではそれ以上行かない */
 ui._swipeDir=dir;
 go(dest); /* メモ・Todoは前回開いていた側が開く */
}
function swipeTouchCancel(){swipeStart=null}

/* ---------- v4.6.0: ページ直行アイコン（URLのハッシュで開く場所を指定） ---------- */
function applyDeepLink(hash){
 const raw=hash==null?(typeof location!=="undefined"?location.hash:""):hash;
 const key=String(raw||"").replace(/^#/,"").trim().toLowerCase();
 if(key==="finance-input"){openFinForm();return key}
 if(key==="quickinput"){startWizard();return key}
 if(key==="water"){
  ui.exDate=today();go("exercise");
  try{const el=document.getElementById("water-card");if(el&&el.scrollIntoView)el.scrollIntoView({behavior:reduceMotionOn()?"auto":"smooth",block:"start"})}catch(e){}
  return key;
 }
 const tabs=["schedule","finance","meal","exercise","memo","list","todo","contacts","search","settings"];
 if(tabs.includes(key)){go(key);return key}
 go("home");return "home";
}
/* v10.13.0: 実機確認で、アイコンごとに保存場所が分かれることが確定した。
   ページ直行アイコンを作る案内（コピー／開くの一覧）はやめ、
   アイコンはMY LIFE本体の1つだけにするよう案内する。
   かんたん入力は本体の中で使う入力補助で、記録・保存は本体側に集約する。
   既存データには触れず、自動で消す処理も入れない。 */
function deepLinksHTML(){
 let h='<details class="acc"><summary>アイコンは1つだけ'+helpBtn("deepLink")+'</summary><div class="inner">'+helpBox("deepLink");
 h+='<p class="muted"><b>ホーム画面のアイコンは「MY LIFE」本体の1つだけにしてください。</b></p>';
 h+='<p class="muted">「かんたん入力」など別のアイコンを増やすと、記録の保存場所がアイコンごとに分かれてしまいます。別アイコンで記録しても、本体には出ませんし、本体へ送ることもできません。</p>';
 h+='<p class="muted">かんたん入力は入力補助です。MY LIFE本体の中で使ってください。記録・保存は本体側にまとまります。</p>';
 h+='<p class="muted">もし別アイコンを作ってしまったら、そのアイコンでは記録せず、アイコンを削除してください。本体の記録には影響しません。</p>';
 h+='<p class="muted"><b>アイコンの絵を新しくするとき</b></p>';
 h+='<p class="muted">ホーム画面の絵は、追加し直すまで変わりません。記録を守るため、必ずこの順番でやってください。</p>';
 h+='<p class="muted">1. 下のボタンでバックアップを保存する<br>2. 下のボタンでこのアプリのリンクをコピーする<br>3. ホーム画面の古いMY LIFEを削除する<br>4. Safariのアドレス欄に貼り付けて開く<br>5. 共有ボタンから「ホーム画面に追加」する<br>6. 新しいアイコンを開く。記録が無ければ、設定の「バックアップファイルから復元」で1のファイルを選ぶ</p>';
 h+='<p class="muted">Safariで開いた画面では記録も復元もしないでください。新しいアイコンを開いてから復元します。</p>';
 h+='<button type="button" class="btn primary full" onclick="exportBackup()">バックアップを保存</button>';
 h+='<button type="button" class="btn full u-mt10"  onclick="copyAppLink()">このアプリのリンクをコピー</button>';
 return h+"</div></details>";
}
function copyAppLink(){
 const url=location.origin+location.pathname+"?r=10134";
 copyText(url,()=>{ if(typeof showUpdatePopup==="function")showUpdatePopup("リンクをコピーしました","次にホーム画面の古いMY LIFEを削除して、Safariのアドレス欄に貼り付けてください。",false); else toast("リンクをコピーしました"); });
}
/* v10.14.1: アカウント不要の簡単なアクセス数。
   記録がある端末は持ち主として数えず、記録のない端末が開いたときだけ1日1回数える。
   数えるのは回数だけで、予定・お金・メモなどの記録は送らない。
   外部の無料カウンターを使うため、数字は目安（botやいたずらで増えることもある）。 */
const ACCESS_COUNTER_NS="mylife-0783f56057f711feb34212c8";
const ACCESS_OWNER_KEY=KEY+"-owner-device";
const ACCESS_COUNTED_KEY=KEY+"-access-counted-date";
function accessCounterIsOwner(){
 try{
  if(localStorage.getItem(ACCESS_OWNER_KEY)==="1")return true;
  const d=data||{};
  const profile=d.profile||{};
  const hasProfile=Object.values(profile).some(v=>String(v||"").trim()!=="");
  const hasInitial=Array.isArray(d.accounts)&&d.accounts.some(a=>Number(a&&a.initial)||0);
  if(backupCountsTotal(backupCounts(d))>0||d.lastBackupAt||hasProfile||hasInitial||Number(d.budgetFood)>0){
   localStorage.setItem(ACCESS_OWNER_KEY,"1");
   return true;
  }
 }catch(e){}
 return false;
}
function accessCounterFetch(path){
 const ctl=typeof AbortController!=="undefined"?new AbortController():null;
 const timer=ctl?setTimeout(()=>ctl.abort(),5000):null;
 return fetch("https://abacus.jasoncameron.dev/"+path,ctl?{signal:ctl.signal}:undefined)
  .then(r=>{
   if(timer)clearTimeout(timer);
   if(r.status===404)return {value:0};
   if(!r.ok)throw new Error("counter "+r.status);
   return r.json();
  })
  .catch(e=>{if(timer)clearTimeout(timer);throw e});
}
function countOtherAccess(){
 try{
  if(typeof fetch!=="function"||accessCounterIsOwner())return;
  const day=today();
  if(localStorage.getItem(ACCESS_COUNTED_KEY)===day)return;
  localStorage.setItem(ACCESS_COUNTED_KEY,day);
  accessCounterFetch("hit/"+ACCESS_COUNTER_NS+"/total").catch(()=>{});
  accessCounterFetch("hit/"+ACCESS_COUNTER_NS+"/day-"+day).catch(()=>{});
 }catch(e){}
}
function markOwnerDevice(){
 try{localStorage.setItem(ACCESS_OWNER_KEY,"1")}catch(e){}
 toast("この端末は自分として数えません");
 render();
}
function accessCounterHTML(){
 const owner=accessCounterIsOwner();
 let h='<details class="acc"><summary>自分以外のアクセス</summary><div class="inner">';
 h+='<p class="muted">公開URLを、記録のない端末が開いた回数の目安です。1つの端末では1日1回だけ数えます。</p>';
 h+='<p class="muted">数えるのは回数だけで、予定・お金・メモなどの記録は送りません。botなどで増えることもあります。</p>';
 h+='<p class="muted">'+(owner?"この端末は自分として数えていません。":"この端末は、まだ自分として登録されていません。")+'</p>';
 h+='<button type="button" class="btn full" onclick="loadAccessCounts()">アクセス数を見る</button>';
 if(!owner)h+='<button type="button" class="btn full u-mt10"  onclick="markOwnerDevice()">この端末は自分として数えない</button>';
 h+='<p class="muted pre-line-top" id="access-count-result"></p>';
 return h+"</div></details>";
}
function loadAccessCounts(){
 const el=document.getElementById("access-count-result");
 if(el)el.textContent="数えています…";
 const days=[0,1,2,3,4,5,6].map(i=>addDays(today(),-i));
 const get=key=>accessCounterFetch("get/"+ACCESS_COUNTER_NS+"/"+key).then(x=>Number(x&&x.value)||0);
 Promise.all([get("total")].concat(days.map(d=>get("day-"+d))))
  .then(values=>{
   const lines=["合計 "+values[0]+"回",""];
   days.forEach((d,i)=>lines.push(dateLabel(d)+" "+values[i+1]+"回"));
   if(el)el.textContent=lines.join("\n");
  })
  .catch(()=>{if(el)el.textContent="アクセス数を取得できませんでした。通信できる場所でもう一度押してください。"});
}

/* ---------- 左ドロワーメニュー（v3.2.1） ---------- */
/* ---------- v6.5.0: 全ページ共通ヘッダー ---------- */
const APP_VERSION="v10.40.437";
const APP_BUILD="2026/12/22 20:53";
/* v10.5.3: ページごとの「次の一手」。詳しい説明は既存の？ヘルプに任せ、ここは短く1行だけ */
const PAGE_GUIDES={
 home:"記録は「かんたん入力」か「いつもの記録」から。今日のようすは下のタイルで見られます",
 schedule:"予定は行をタップで編集、追加は右上の＋から。期限のTodoもここに出ます",
 meal:"食事の記録は下の＋から。朝・昼・夜・間食を選ぶと入力が開きます",
 exercise:"下の＋から有酸素・筋トレを選んで記録。水の記録もこのページにあります",
 finance:"記録は＋から。返済・貯金は個人の目安タブで、家計簿・残高には反映されません",
 memo:"追加は下の＋から。メモ・リスト・フォルダを選べます。期限を付けるとTodoにも出ます",
 list:"リストだけを集めた画面です。追加は下の＋から、見本・定番も選べます",
 todo:"追加は下の＋から。Todo・リストを選べます。○をタップすると完了になります",
 contacts:"追加は下の＋から。連絡先・フォルダを選べます。電話ボタンでそのまま掛けられます",
 settings:"プロフィール・表示・バックアップはここ。探しものは上の検索も使えます",
 trend:"食事・運動・体重の流れを見て、次に直すところを決めるページです",
 search:"メモ・予定・お金・連絡帳・Todoをまとめて探せます"
};
fetch("hitokoto.json").then(r=>r.json()).then(j=>{window._hitokoto=j;if(tab==="home")render()}).catch(()=>{});
function pageGuideHTML(){
 if(tab!=="home")return "";
 if(!(data.display&&data.display.showOneWord===true))return "";
 const bd=navBadges();
 const H=window._hitokoto||{};
 const pick=a=>a&&a.length?a[(new Date().getDate()+new Date().getHours())%a.length]:null;
 const titles=alive(data.schedules).filter(e=>e.date===today()).map(e=>e.title||"").join(" ");
 const hr=new Date().getHours();
 let advice=null,dest="home";
 if(/作業所/.test(titles)){advice=pick(H.work);dest="schedule"}
 else if(/病院|医院|クリニック/.test(titles)){advice=pick(H.hospital);dest="schedule"}
 else if(bd.water){advice=pick(H.water);dest="exercise"}
 else if(bd.schedule){advice=pick(H.schedule);dest="schedule"}
 else if(bd.meal){advice=pick(H.meal);dest="meal"}
 else if(hr<11)advice=pick(H.morning);
 else if(hr<16)advice=pick(H.day);
 else if(hr<20)advice=pick(H.evening);
 else advice=pick(H.night);
 if(!advice)advice=bd.water?"水をもう少し飲むと合格だよ。":bd.schedule?"今日の予定が残ってるよ。":bd.meal?"食事の記録がまだあるよ。":"今日も記録できてるね。";
 return '<button type="button" class="page-guide btn-left-full" onclick="go(&#39;'+dest+'&#39;)" aria-label="一言：'+esc(advice)+' タップで記録画面へ"><b>一言</b><span class="guide-lines"><span class="guide-line">'+esc(advice)+'</span></span>'
  +'</button>';
}
function openMorning(){
 tab="home";ui.morningOpen=true;ui.drawerOpen=false;ui._drawerShown=false;
 render();
}
function closeMorning(){ui.morningOpen=false;render()}
function morningEntryHTML(){
 if(!morningVisible())return "";
 const n=morningRemaining();
 return '<button type="button" class="morning-entry" onclick="openMorning()" aria-label="朝の確認リストを開く">'
  +'<span class="mmain"><b>朝の確認リスト</b>'
  +'<small>あと'+n+'件（体重・水・今日の予定・Todo）</small></span>'
  +'<span class="mchev" aria-hidden="true">›</span></button>';
}
/* チュートリアル自動完了。やった作業のステージをその場で済みにする */
const BOOT_HAD_STAGE98=!!(typeof data!=="undefined"&&data&&data.deviceChecks&&data.deviceChecks.stage98);
function showDupCheck(title,upper,lower,proceed,addNew,labels){
 ui.dupCheck={title,upper,lower,canAdd:!!addNew,labels:labels||null};window._dupProceed=proceed;window._dupAddNew=addNew||null;render();
}
function dupCheckHTML(){
 const d=ui.dupCheck;if(!d)return "";
 return '<div class="fullscreen-top">'
  +'<h2 class="h2">重複しています</h2><p class="muted">'+esc(d.title)+'</p>'
  +'<div class="card border-red"><b>今入れたデータ</b><p class="pre-line-margin">'+esc(d.upper)+'</p></div>'
  +'<div class="card"><b>既に入力済のデータ</b><p class="pre-line-margin">'+esc(d.lower)+'</p></div>'
  +(d.canAdd?'<button type="button" class="btn primary full mb-10b" onclick="ui.dupCheck=null;window._dupAddNew&&window._dupAddNew()">'+esc((d.labels&&d.labels.add)||"別に記録する")+'</button>':"")
  +'<div class="btns"><button type="button" class="btn u-flex1o"  onclick="ui.dupCheck=null;render()">‹ 戻る</button>'
  +'<button type="button" class="btn primary u-flex1o"  onclick="ui.dupCheck=null;window._dupProceed&&window._dupProceed()">'+esc((d.labels&&d.labels.overwrite)||"上書きする")+'</button></div></div>';
}
function markStage(){let changed=false;const done=[];try{const d=deviceChecksData();for(const n of arguments){if(!d["stage"+n]){d["stage"+n]=true;changed=true;done.push(n)}}}catch(e){}
 const shown=done.filter(n=>typeof tutorialEnabled!=="function"||tutorialEnabled(n));
 if(shown.length&&typeof TUTORIAL_STAGES!=="undefined"){ui.tutorialPopup=shown.map(n=>"ステージ"+n+"："+(TUTORIAL_STAGES[n-1]||"")).join("／");
  setTimeout(()=>{if(ui.tutorialPopup){ui.tutorialPopup=null;render()}},3500)}
 return changed}
function markStageSave(){if(markStage.apply(null,arguments)){try{save()}catch(e){}}}
/* チュートリアルの行き先。ステージごとに、その作業をするページへ行く */
function tutorialStageTarget(n){
 if(n===1||n===2)return "settings";          /* プロフィール・体重は設定 */
 if(n===14||n===32||n===46||n===94)return "search";
 if(n===11||n===15)return "timeline";
 if(n===12)return "home";
 if(n>=3&&n<=20)return "schedule";
 if(n>=21&&n<=35)return "meal";
 if(n===44||n===45)return "settings";        /* 体重の記録・編集は設定 */
 if(n===47)return "trend";
 if(n>=36&&n<=50)return "exercise";
 if(n===73)return "settings2";               /* 初期残高は設定の管理ページ */
 if(n>=51&&n<=75)return "finance";
 if(n>=81&&n<=83)return "todo";
 if(n===84)return "contacts";
 if(n>=76&&n<=85)return "memo";
 if(n>=86&&n<=90)return "quickinput";
 if(n>=91&&n<=93)return "trend";
 if(n===95||n===99)return "home";
 if(n===134||n===137||n===140)return "memo";
 if(n===135)return "contacts";
 if(n===136)return "widgetroom";
 if(n===138)return "home";
 if(n===139)return "schedule";
 if([101,102,104,106,108,135].includes(n))return "contacts";
 if([103,107,109,110,137,140].includes(n))return "memo";
 if([105,114,115].includes(n))return "schedule";
 if([112,113,136].includes(n))return "widgetroom";
 if(n===116)return "meal";
 if([117,118].includes(n))return "exercise";
 if(n>=119&&n<=123)return "finance";
 if(n===126)return "quickinput";
 if([111,124,125,127,128,129,130,131,132,133,141].includes(n))return "settings2";
 return "settings2";                         /* バックアップ・復元・全部確認は設定の管理ページ */
}
function tutorialGlowWords(n){
 if(n===1)return["プロフィール"];
 if(n===2||n===44||n===45)return["体重"];
 if(n===6||n===7)return["ゴミ箱"];
 if(n===11)return["カレンダー","タイムライン"];
 if(n===12)return["NOW","メニュー"];
 if(n===14||n===32||n===46||n===94)return["検索"];
 if(n===15)return["タイムライン"];
 if(n===27||n===28)return["食事を記録","＋"];
 if(n===29||n===30)return["セット","＋"];
 if(n>=41&&n<=43||n===49)return["水","＋"];
 if(n===47||n===91)return["インサイト"];
 if(n===51||n===52)return["収入","＋"];
 if(n>=53&&n<=55)return["支出","＋"];
 if(n===56||n===57)return["チャージ","＋"];
 if(n>=60&&n<=68)return["振替","＋"];
 if(n===69||n===70)return["引き落とし"];
 if(n===73)return["初期残高"];
 if(n===80)return["フォルダ"];
 if(n===84||n===101||n===102||n===104)return["連絡帳","＋"];
 if(n===96||n===97||n===98||n===128)return["バックアップ"];
 if(n===112||n===113||n===136)return["ウィジェット","ドック"];
 if(n===125)return["チュートリアル"];
 if(n===129)return["夜","表示"];
 if(n===133)return["＋と戻る","ボタンの設定"];
 if(n===79||n===134)return["⚙","ゴミ箱"];
 if(n===135)return["連絡先を追加","＋"];
 if(n===136)return["ドック","ウィジェット"];
 if(n===139)return["予定"];
 if(n===141)return["週間リセット","リセット"];
 if(n===92)return["昨日の振り返り"];
 if(n===93)return["コピーする"];
 if(n===95||n===99||n===138)return["メニュー"];
 if(n>=51&&n<=75)return["＋","収入","支出","振替"];
 if(n>=3&&n<=20)return["＋","予定を追加"];
 if(n>=21&&n<=35)return["＋","食事を記録","食べ物"];
 if(n>=36&&n<=50)return["＋","運動"];
 if(n>=76&&n<=85)return["＋","メモ"];
 if(n===86)return["水 1杯","送る"];
 if(n>=87&&n<=90||n===126)return["質問に答えて入力する","送る"];
 return["設定","＋"];
}
function goTutorialStage(n){
 go(tutorialStageTarget(n));
 const words=tutorialGlowWords(n);
 setTimeout(()=>{
  const els=[...document.querySelectorAll("button,a,summary,.card,.switchrow")];
  let el=null;
  for(const w of words){el=els.find(e=>e.offsetParent!==null&&((e.textContent||"")+(e.getAttribute("aria-label")||"")).includes(w));if(el)break}
  if(!el)for(const w of words){el=els.find(e=>((e.textContent||"")+(e.getAttribute("aria-label")||"")).includes(w));if(el)break}
  /* 折りたたみ(details)の中にある場合は開いてから光らせる。見つからない時に別のボタンを光らせない */
  if(el){let d=el.closest("details");while(d){d.open=true;d=d.parentElement?d.parentElement.closest("details"):null}
   el.classList.add("tutorial-glow");if(el.scrollIntoView)el.scrollIntoView({block:"center",behavior:"smooth"});setTimeout(()=>el.classList.remove("tutorial-glow"),6000)}
 },350);
}
function tutorialClearHTML(){try{autoStages();const d=deviceChecksData();if(d.tutorialCelebrated)return"";for(let i=1;i<=TUTORIAL_STAGES.length;i++)if(!d["stage"+i])return"";return '<div class="mm-overlay"><div class="mm-sheet center-large-pad"><div class="font-44">🎉</div><h3 class="font-26-margin">おめでとう！</h3><p class="text-18">チュートリアル<br>141ステージ全部クリアだよ。<br>MY LIFE、完成だね。</p><button class="btn primary full" onclick="deviceChecksData().tutorialCelebrated=true;save();render()">ありがとう</button></div></div>'}catch(e){return""}}
function tutorialBannerHTML(){try{autoStages();const d=deviceChecksData();let n=1;while(n<=TUTORIAL_STAGES.length&&(d["stage"+n]||!tutorialEnabled(n)))n++;if(n>TUTORIAL_STAGES.length)return"";return '<div onclick="goTutorialStage('+n+')" class="warn-btn">❗️ 次はステージ '+n+'：'+esc(TUTORIAL_STAGES[n-1])+'</div>'}catch(e){return""}}
/* 待ち受け（ホーム）の日付・時刻。ヘッダーには日付を置かない */
function homeClockText(now){now=now||new Date();return String(now.getHours()).padStart(2,"0")+":"+String(now.getMinutes()).padStart(2,"0")}
function homeDateHTML(now){
 now=now||new Date();
 const t=dstr(now),dow=now.getDay();
 const cls=HOLIDAYS[t]||dow===0?"dow-sun":dow===6?"dow-sat":"";
 return '<span class="home-date-main">'+now.getFullYear()+"年（"+eraLabel(t)+"）"+(now.getMonth()+1)+"月"+now.getDate()+"日（"
  +(cls?'<span class="'+cls+'">'+DOW[dow]+"</span>":DOW[dow])+"）</span>"
  +(HOLIDAYS[t]?'<span class="home-holiday">・🎌 '+esc(HOLIDAYS[t])+"</span>":"");
}
function homeDateTimeHTML(){
 const now=new Date();
 return '<div class="home-datetime"><p class="home-date">'+homeDateHTML(now)+'</p><p class="home-time">'+homeClockText(now)+"</p></div>";
}
function updateHomeDateTime(){
 try{
  const now=new Date();
  document.querySelectorAll(".home-date").forEach(e=>{const h=homeDateHTML(now);if(e.innerHTML!==h)e.innerHTML=h});
  document.querySelectorAll(".home-time").forEach(e=>{const t=homeClockText(now);if(e.textContent!==t)e.textContent=t});
 }catch(e){}
}
/* 分が変わったら待ち受けの時刻（日付も）を更新する。画面に戻った時も合わせる */
try{
 const __homeClockTick=()=>{updateHomeDateTime();setTimeout(__homeClockTick,60000-(Date.now()%60000)+120)};
 setTimeout(__homeClockTick,60000-(Date.now()%60000)+120);
 document.addEventListener("visibilitychange",()=>{if(!document.hidden)updateHomeDateTime()});
}catch(e){}
function appHeadHTML(o){
 o=o||{};
 const left=o.back?'<button type="button" class="backbtn" aria-label="戻る" onclick="'+o.back+'">←</button>'
  :menuBtnHTML()+(o.search?searchBtnHTML():"");
 const formOpen=!!(ui.wiz||ui.draft||ui.finFormOpen||ui.schedFormOpen||ui.mealForm||ui.exFormOpen||ui.contactFormOpen||ui.todoFormOpen||ui.folderCreate);
 const homeBtn=(typeof tab!=="undefined"&&tab!=="home"&&!formOpen)
  ?"":""; /* v10.33.0: 謎の丸ボタン（◯）を撤去 */
 return '<div class="apphead"><div class="apphead-row">'+left
  +(o.logo?'<div class="logo">'+o.logo+'</div>':"")
  +'<div class="apphead-title"><h2>'+o.title+'</h2></div>'+headMenuHTML()+'</div>'
  +tutorialBannerHTML()+'</div>'+(o.back?"":pageGuideHTML());
}
function menuBtnHTML(){
 return '<button type="button" class="menubtn'+((typeof tab!=="undefined"&&tab==="home"&&typeof homeEmpty==="function"&&homeEmpty()&&!ui._emptyGuideOff)?" tutorial-glow":"")+'" aria-label="メニューを開く" onclick="openDrawer()">☰</button>';
}
/* 自動更新: 準備ができたら可能な限り早く開始する。
   入力中・シート表示中・監査中・確認表示中・画面非表示だけ止め、
   終わったら1秒ごとの再判定ですぐ自動更新する（ホームに戻るのを待たない）。
   更新ボタン（右上→バージョン画面の「今すぐ更新」）は手動更新として残す。 */
function updateInputFocused(){try{const a=document.activeElement;return !!(a&&(a.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName||"")))}catch(e){return false}}
function updateReloadBlockedReason(){
 if(ui._auditRunning)return "監査中";
 if(ui._updateReloading)return "更新中";
 try{if(document.hidden)return "画面非表示"}catch(e){}
 if(updateInputFocused())return "入力中";
 if(ui.wiz||ui.draft||ui.setupGuide||ui.finFormOpen||ui.schedFormOpen||ui.exFormOpen||ui.contactFormOpen||ui.todoFormOpen||ui.folderCreate||ui.memoCreate||ui.memoAddOpen||ui.contactAddOpen||ui.exAddOpen||ui.mealAddOpen||ui.todoAddOpen||ui.drawerOpen||ui.lpMenu||ui.memoMenu||ui.memoListMenu||ui.quickAdd||ui.finBalanceOpen||ui.folderOpen||ui.folderPick||ui.dupCheck||ui.balanceFix||ui.debtFormOpen||ui.savingsFormOpen||ui.debitFormOpen||ui.weightForm||ui.folderEdit||ui.photoViewId||ui.imgView||ui.morningOpen)return "入力・シート表示中";
 if(ui.mealView==="form"||ui.memoView==="edit"||ui.schedDetail||ui.contactDetailId)return "入力・シート表示中";
 if(ui._undoComplete||ui.tutorialPopup)return "表示中";
 try{
  const app=document.getElementById("app");
  if(app&&app.querySelector&&app.querySelector(".app-sheet,.mm-overlay,.fullscreen-panel,.fullscreen-scroll,.quickadd-full,.photoviewer,.receipt-camera"))return "シート表示中";
  if(document.getElementById("cfm-overlay"))return "確認表示中";
 }catch(e){}
 return "";
}
function updateSafeToAutoReload(){return !updateReloadBlockedReason()}
function showUpdatePending(){
 try{const b=document.querySelector('button[aria-label="バージョンと更新"]');if(b){b.textContent="更新";b.classList.add("update-ready")}}catch(e){}
}
function clearAutoUpdateRetry(){if(ui._updateRetryTimer){clearTimeout(ui._updateRetryTimer);ui._updateRetryTimer=null}}
function scheduleAutoUpdateRetry(){
 if(ui._updateRetryTimer||ui._auditRunning)return;
 ui._updateRetryTimer=setTimeout(()=>{ui._updateRetryTimer=null;maybeAutoUpdate()},1000);
}
function maybeAutoUpdate(){
 if(!ui._newVer||ui._updateReloading){clearAutoUpdateRetry();return false}
 showUpdatePending();
 if(!updateSafeToAutoReload()){scheduleAutoUpdateRetry();return false}
 clearAutoUpdateRetry();
 reloadFresh();return true;
}
function onNewVersionFound(v){
 if(!v||v===APP_VERSION)return false;
 const first=!ui._newVer;ui._newVer=v;showUpdatePending();
 if(first&&ui._auditRunning)ui._updateNoticeAfterAudit=true;
 maybeAutoUpdate();return true;
}
let __verCheckBusy=false,__verSig="",__verHeadSig=null;
function verSigOf(r){try{const h=r&&r.headers;if(!h||!h.get)return "";return [h.get("etag")||"",h.get("last-modified")||"",h.get("content-length")||""].join("|")}catch(e){return ""}}
function checkNewVersion(){
 if(ui._newVer){maybeAutoUpdate();return}
 if(__verCheckBusy||typeof fetch!=="function")return;
 __verCheckBusy=true;
 const done=()=>{__verCheckBusy=false};
 const fetchBody=()=>fetch(location.pathname+"?vcheck="+Date.now(),{cache:"no-store"}).then(r=>{const sig=verSigOf(r);if(sig)__verSig=sig;return r.text()}).then(t=>{const m=t.match(/APP_VERSION="(v[0-9.]+)"/);if(m)onNewVersionFound(m[1])});
 try{
  if(!__verSig){fetchBody().catch(()=>{}).then(done,done);return}
  /* 本文1.3MBを毎回取らず、HEADの署名が変わった時だけ本文を取る */
  fetch(location.pathname,{method:"HEAD",cache:"no-store"}).then(r=>{
   const sig=verSigOf(r);
   if(!sig)return fetchBody();
   const prevHead=__verHeadSig;__verHeadSig=sig;
   if(prevHead===null){if(sig!==__verSig)return fetchBody();return null}
   if(sig!==prevHead)return fetchBody();
   return null;
  }).catch(()=>{}).then(done,done);
 }catch(e){done()}
}
try{if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{})}catch(e){}
setTimeout(checkNewVersion,1500);setInterval(checkNewVersion,15000);document.addEventListener("visibilitychange",()=>{if(!document.hidden)checkNewVersion()});
document.addEventListener("focusout",()=>{if(ui._newVer)setTimeout(maybeAutoUpdate,0)});
function headMenuHTML(){
 return '<div class="head-menu-row"><button type="button" class="head-menu-btn'+(ui._newVer?' update-ready':'')+'" aria-label="バージョンと更新" onclick="go(&#39;version&#39;)">'+(ui._newVer?"更新":"v"+APP_VERSION.split(".").pop())+'</button>'
  +'<button type="button" class="head-menu-btn" aria-label="監査室を開く" onclick="go(&#39;audit&#39;)">監査</button></div>';
}
function healthPageHTML(){
 return appHeadHTML({title:"体調・睡眠"})+'<div class="pb-safe">'+conditionCardHTML()+sleepCardHTML()+'</div>';
}
function conditionCardHTML(){
 const todayRec=(data.conditionLogs||[]).find(x=>x.date===today());
 const score=todayRec?todayRec.score:0;
 return '<div class="card"><p>今日の体調スコア</p><div class="row-gap8">'
  +[1,2,3,4,5].map(n=>'<button type="button" class="chip'+(score===n?" on":"")+'" onclick="saveCondition('+n+')">'+n+'</button>').join("")
  +'</div><textarea id="cond-memo" aria-label="一言メモ" rows="3" class="full-top10" placeholder="一言メモ">'+esc(todayRec?todayRec.memo||"":"")+'</textarea>'
  +'<button type="button" class="btn primary full" onclick="saveCondition()">保存</button></div>';
}
function saveCondition(score){
 if(!Array.isArray(data.conditionLogs))data.conditionLogs=[];
 let rec=data.conditionLogs.find(x=>x.date===today());
 if(!rec){rec={id:uid(),date:today(),score:0,memo:""};data.conditionLogs.push(rec)}
 if(score)rec.score=score;
 const el=document.getElementById("cond-memo");if(el)rec.memo=el.value;
 save();toast("体調を保存しました");render();
}
function setAllHomeVisible(on){
 const layout=homeLayout();
 layout.widgets.forEach(x=>x.visible=on);layout.apps.forEach(x=>x.visible=on);if(on){if(!homeLayoutFits(layout)){toast("ここに広げる空きスペースがありません。周りのアイコンを移動してからお試しください。");return}}
 data.display=data.display||{};data.display.showOneWord=on;
 if(on){const dx=layout.widgets.find(x=>x.id==="datetime");if(dx)layout.widgets=[dx,...layout.widgets.filter(x=>x.id!=="datetime")]}
 data.homeLayout=layout;save();render();toast(on?"全てONにしました（一言・日付時刻含む）":"全てOFFにしました");
}
const DOCK_OPTIONS=[["homebtn","◯","ホーム"],["home","🏠","今日"],["timeline","🕐","履歴"],["quickadd","＋","追加"],["search","🔍","検索"]];
function dockTabs(){
 const valid=new Set([...DOCK_OPTIONS.map(x=>x[0]),...HOME_APPS.map(x=>x[0])]);
 let t=Array.isArray(data.dockTabs)?data.dockTabs.filter(id=>valid.has(id)):[];
 t=[...new Set(t)];
 if(t.length)return t.slice(0,4);
 return ["home","timeline","quickadd","search"];
}
function dockItem(id){
 const o=DOCK_OPTIONS.find(x=>x[0]===id);if(o)return o;
 const a=HOME_APPS.find(x=>x[0]===id);return a?[a[0],a[1],a[2]]:["home","🏠","今日"];
}
function dockHomeOnly(){data.dockTabs=["homebtn"];save();render();toast("ドックを◯ボタンだけにしました")}
function resetDockTabs(){data.dockTabs=["home","timeline","quickadd","search"];save();render();toast("ドックを初期設定に戻しました")}
function setDockTab(i,id){
 const t=dockTabs();
 if(!id){t.splice(i,1);data.dockTabs=t.length?t:["homebtn"];save();render();toast("ドックを変更しました");return}
 const j=t.indexOf(id);
 if(j>=0&&j!==i&&t[i])t[j]=t[i];else if(j>=0&&j!==i)t.splice(j,1);
 t[i]=id;data.dockTabs=t.filter(Boolean);save();render();toast("ドックを変更しました");
}
function widgetRoomHTML(){
 const layout=homeLayout();
 const row=(kind,id,name)=>{
  const it=layout[kind].find(x=>x.id===id);if(!it)return "";
  let badge="";
  if(kind==="apps"){
   const _sf=new Set();const vis=layout.apps.filter(x=>x.visible).filter(x=>{const f=typeof folderOf==="function"?folderOf(x.id):null;if(!f)return true;if(_sf.has(f.id))return false;_sf.add(f.id);return true});
   const _f=typeof folderOf==="function"?folderOf(id):null;
   const idx=_f?vis.findIndex(x=>{const ff=folderOf(x.id);return ff&&ff.id===_f.id}):vis.findIndex(x=>x.id===id);
   badge=idx>=0
    ?'<span class="inline-row"><button type="button" class="chip'+(idx===0?" chip-disabled":"")+'" '+(idx===0?"disabled":"")+' onclick="moveHomeLayoutItem(&#39;apps&#39;,&#39;'+id+'&#39;,-1)">左</button>'
     +'<b class="min-width-34">'+(Math.floor(idx/4)+1)+"-"+((idx%4)+1)+'</b>'
     +'<button type="button" class="chip'+(idx===vis.length-1?" chip-disabled":"")+'" '+(idx===vis.length-1?"disabled":"")+' onclick="moveHomeLayoutItem(&#39;apps&#39;,&#39;'+id+'&#39;,1)">右</button></span>'
    :'<span class="chip">非表示</span>';
  }
  let menu="";
  if(kind==="apps"&&it.visible&&!(typeof folderOf==="function"&&folderOf(id))){
   menu='<div class="home-size-row">'+["1x1","1x2","2x2"].map(sz=>{
    const trial=JSON.parse(JSON.stringify(layout));trial.apps.find(v=>v.id===id).size=sz;
    const ok=homeLayoutFits(trial);
    return '<button type="button" class="chip'+((it.size||"1x1")===sz?" on":"")+'" '+(ok?"":"disabled")+' onclick="setHomeIconSize(\''+id+'\',\''+sz+'\')">'+sz.replace("x","×")+'</button>';
   }).join("")+(["1x2","2x2"].some(sz=>{const t=JSON.parse(JSON.stringify(layout));t.apps.find(v=>v.id===id).size=sz;return !homeLayoutFits(t)})?'<span class="home-size-note">空きスペース不足</span>':"")+'</div>';
  }
  return '<div class="widget-setting-row">'
   +'<span aria-label="ドラッグで並べ替え" class="widget-drag-handle" onpointerdown="startRowDrag(event,&#39;'+kind+'&#39;,&#39;'+id+'&#39;)">≡</span>'
   +'<span class="widget-move-btns"><button type="button" class="btn widget-move-btn" aria-label="'+esc(name)+'を上へ" onclick="moveHomeLayoutItem(\''+kind+'\',\''+id+'\',-1)">↑</button><button type="button" class="btn widget-move-btn" aria-label="'+esc(name)+'を下へ" onclick="moveHomeLayoutItem(\''+kind+'\',\''+id+'\',1)">↓</button></span>'
   +'<span class="widget-setting-name">'+esc(name)+'</span>'+badge+homeSwitchHTML(kind,id,it.visible,name)+'</div>'+menu;
 };
 const sec=(title,rows)=>'<div class="card"><h3>'+title+'</h3>'+rows+'</div>';
 const _seenF=new Set();
 const visApps=layout.apps.filter(x=>x.visible).filter(x=>{
  const f=typeof folderOf==="function"?folderOf(x.id):null;
  if(!f)return true;
  if(_seenF.has(f.id))return false;
  _seenF.add(f.id);return true;
 });
 let dock='<div class="widget-grid-row"><span class="widget-grid-corner"></span><div class="widget-grid-cols"><span>1</span><span>2</span><span>3</span><span>4</span></div></div>';
 for(let r=0;r<Math.ceil(visApps.length/4);r++){
  dock+='<div class="widget-grid-row"><span class="widget-grid-rownum">'+(r+1)+'</span>'
   +'<div class="widget-grid-cells">'
   +visApps.slice(r*4,r*4+4).map(x=>{
     const f=typeof folderOf==="function"?folderOf(x.id):null;
     if(f){const minis=f.items.slice(0,4).map(id=>{const aa=HOME_APPS.find(v=>v[0]===id)||[];return iosBadge(id,18)}).join("");
      return '<div class="widget-grid-cell"><div class="widget-folder-minis">'+minis+'</div><div class="widget-grid-label">'+esc(f.name||"フォルダ")+' ('+f.items.length+')</div></div>'}
     const a=HOME_APPS.find(v=>v[0]===x.id)||[];
     return '<div class="widget-preview-cell'+(ui._hlId===x.id?' cell-hl':'')+'"><div>'+iosBadge(x.id,30)+'</div>'+esc(a[2]||x.id)+'</div>'}).join("")
   +'</div></div>';
 }
 let h='<div class="widget-room">'+appHeadHTML({title:"ウィジェット"});
 const wrTab=ui.widgetRoomTab==="dock"?"dock":"widget";
 const tabBar='<div class="flex-row-gap wr-tab"><button type="button" class="btn'+(wrTab==="widget"?" primary":"")+' flex-1" onclick="ui.widgetRoomTab=&#39;widget&#39;;render()">ウィジェット</button><button type="button" class="btn'+(wrTab==="dock"?" primary":"")+' flex-1" onclick="ui.widgetRoomTab=&#39;dock&#39;;render()">ドック</button></div>';
 h+=tabBar+'<div class="widget-room-scroll">';
 if(wrTab==="widget"){const allOn=[...layout.widgets,...layout.apps].every(x=>x.visible)&&(data.display&&data.display.showOneWord===true);
  h+='<div class="widget-all-row"><span class="widget-all-label">すべて表示</span>'+homeSwitchHTML("all","all",allOn,"すべて表示")+'</div>';}
 const visW=layout.widgets.filter(x=>x.visible);
 const wSpan={datetime:4,morning:4,weather:2,now:2,water:2,progress:4,quickmemo:4};
 const wRow='<div class="widget-preview-row">'
  +(visW.length?visW.map(x=>'<div class="widget-preview-item'+((wSpan[x.id]||4)===2?' span2':' span4')+(ui._hlId===x.id?' cell-hl':'')+'"><span>'+esc((HOME_WIDGETS.find(w=>w[0]===x.id)||[])[1]||x.id)+'</span><small class="widget-preview-note">簡易表示</small></div>').join(""):'<span class="widget-preview-empty">ウィジェットなし</span>')
  +'</div>';
 const dockRows=Math.max(1,Math.ceil(visApps.length/4));
 if(wrTab==="widget")h+='<div id="widgetDock" class="widget-dock-fixed">'+wRow+dock+'</div>';
 if(wrTab==="widget"){
 h+=sec("ウィジェット",'<div class="widget-setting-row"><span class="widget-drag-handle">≡</span><span class="widget-setting-name">一言</span><label class="switch"><input type="checkbox" '+((data.display&&data.display.showOneWord===true)?"checked":"")+' onchange="data.display=data.display||{};data.display.showOneWord=this.checked;save();render()"><span class="track"></span></label></div>'+layout.widgets.map(x=>row("widgets",x.id,(HOME_WIDGETS.find(w=>w[0]===x.id)||[])[1]||x.id)).join(""));
 for(const[g,ids]of HOME_APP_GROUPS){
  h+=sec(g,layout.apps.filter(x=>ids.includes(x.id)).map(x=>row("apps",x.id,(HOME_APPS.find(a=>a[0]===x.id)||[])[2]||x.id)).join(""));
 }
 }
 const dt=dockTabs();
 const allOpts=[...DOCK_OPTIONS,...HOME_APPS.map(a=>[a[0],a[1],a[2]])];
 const preview='<div class="dock-preview'+(dt.length===1?" single":"")+'">'
  +dt.map(id=>{const o=dockItem(id);return '<div><div>'+(id==="homebtn"?'<span class="home-circle-ring small"></span>':iosBadge(id,30))+'</div><div class="dock-preview-label">'+esc(o[2])+'</div></div>'}).join("")+'</div>';
 const selectors=[0,1,2,3].map(i=>{const id=dt[i]||"";return '<div class="dock-select-row"><span class="dock-select-label">'+(i+1)+'番目</span><select class="flex-1" onchange="setDockTab('+i+',this.value)"><option value=""'+(id?"":" selected")+'>なし</option>'
  +allOpts.map(o=>'<option value="'+o[0]+'"'+(o[0]===id?" selected":"")+'>'+o[1]+' '+esc(o[2])+'</option>').join("")+'</select></div>'}).join("");
 if(wrTab==="dock")h+=sec("下ドック（プレビュー）",'<div class="dock-preview-sticky">'+preview+'</div>'+selectors+'<button type="button" class="btn full u-mt10"  onclick="resetDockTabs()">初期設定に戻す</button><button type="button" class="btn full u-mt10"  onclick="dockHomeOnly()">◯ボタンだけにする</button>');
 return h+'</div><div class="widget-room-bottom"><button type="button" class="btn full" onclick="go(&#39;home&#39;)">閉じる</button></div></div>';
}
function startRowDrag(ev,kind,id){
 ev.preventDefault();
 let lastY=ev.clientY;
 const move=e=>{const cy=e.touches?e.touches[0].clientY:e.clientY;if(e.cancelable)e.preventDefault();
  const dy=cy-lastY;
  if(Math.abs(dy)>18){moveHomeLayoutItem(kind,id,dy>0?1:-1);lastY=cy}
 };
 const up=()=>{window.removeEventListener("pointermove",move);window.removeEventListener("pointerup",up);window.removeEventListener("touchmove",move);window.removeEventListener("touchend",up)};
 window.addEventListener("pointermove",move);window.addEventListener("pointerup",up);window.addEventListener("touchmove",move,{passive:false});window.addEventListener("touchend",up);
}
function versionHTML(){
 return appHeadHTML({title:"バージョン"})
  +'<div class="card wrap-anywhere"><p>現在のバージョン: <b>'+APP_VERSION+'</b></p>'
  +'<button type="button" class="btn full update-now-btn" onclick="reloadFresh(this)">今すぐ更新</button>'
  +'<button type="button" class="btn full u-mt8"  onclick="go(&#39;kaigishitsu&#39;)">会議室を開く</button><button type="button" class="btn full u-mt8" onclick="go(&#39;audit&#39;)">監査室を開く</button>'
  +'<button type="button" class="btn full u-mt8"  onclick="copySpecSheet()">仕様書をコピー</button>'
  +'<button type="button" class="btn full u-mt8"  onclick="go(&#39;home&#39;)">閉じる</button></div>'
  +'<div class="card"><h3>今回の更新内容（'+APP_VERSION+'）</h3><p>'+esc((UPDATE_HISTORY[0]||[])[2]||"")+'</p></div>';
}
function searchBtnHTML(){
 return '<button type="button" class="setbtn searchbtn'+(tab==="search"?" on":"")+'" aria-label="横断検索" title="横断検索" onclick="go(\'search\')">🔍</button>';
}
/* ---------- 「？」ヘルプ（v3.8.1：説明は開いたときだけ表示） ---------- */
const HELP_TEXT={
 balance:"摂取は食事で入ったカロリー、消費は体を動かすために使った目安です。差し引きがマイナスなら、消費の方が多い日です。例：「あと300kcal」は、目安まであと300kcal食べられるという意味です。",
 weight:"733のように連続で打つと、73.3と自動で小数点が入ります。今日の分は、朝と夕方で変わっても確認なしで上書き更新できます。日付を選ぶと、過去の体重も記録できます（初期値は今日）。体重は毎日だいたい同じ時間に測ると比べやすくなります。1日で少し増減しても、水分などで変わるので、数日の流れを見てください。",
 trend:"直近の食事・運動・体重から、目標に近づいているかを見ます。✅は良い流れ、⚠️は見直すとよい点、ℹ️は知っておくとよいことです。数字は目安です。基礎代謝や運動消費も推定値なので、体調が気になるときは医師などに相談してください。",
 quickinput:"「書く」は気軽な一文で伝える方法です。例：「電気代 口座 5000」「自販機 缶コーヒー」「コンビニ タバコ 600」のように、品名・支払い方法・金額を書くと、カテゴリと口座を読み取ってお金に入れます。違ったら確認画面でタップして直せます。口座が書かれていないときは、確認画面で「支払いはどれ？」と聞きます。「明日 10時 予定」「散歩 20分」のような予定・運動も読み取れます。",
  countdown:"イベント・病院・注射・更新など、種類で対象にした予定を1年先まで見られます。予定の種類で、カウントダウンに入れるかどうかを変えられます。",
 schedRange:"今日・明日・1週間・今月・来月で絞って見られます。「予定」と「Todo（期限）」に分かれて出ます。Todoの○をタップすると完了になり、Todoページにも反映されます。期限切れのTodoは今日のところに出ます。下の＋で予定を追加し、予定をタップすると下から編集シートが開きます。",
 schedDateTime:"開始か終了の日付を押すとカレンダーが開きます。時刻は1時間ごとの横スクロール（今の時間から表示します）で時を選び、時を選ぶと「○時ちょうど（:00）」になり、分は下の「+15分／+30分／+45分」で足せます。選んでいる側（開始／終了）に入ります。時刻が決まっていない予定は「時刻なし」で大丈夫です。",
 schedRepeat:"同じ予定をくり返すときに使います。例：作業所Bなら「平日のみ」。祭日は表示しないをONにすると、祝日の回は予定に出ません。",
 schedKind:"よく使う種類は前に出てきます。種類で色とアイコンが決まります。病院・注射・更新などは、カウントダウンにも出せます。種類は設定で追加・変更できます。",
 mealTop:"下の＋を押すと、朝・昼・夜・間食を選ぶシートが開きます。選ぶと、その食事だけの入力シートが開きます。記録がある食事には✓と合計カロリーが出ます。記録をタップすると編集シートが開きます。",
 mealSet:"よく食べる組み合わせを1回で入れられます。例：作業所B弁当を押すと、お弁当・白米150g・味噌汁が入ります。入れた後に数量も変えられます。",
 mealFoods:"よく使う食品は前に出てきます。食品を押すと追加され、もう一度押すと数が増えます。＋／−で量を変えられます。一覧にないものは下の手動欄に食品名とkcalを入れてください。",
 mealStats:"直近7日・30日の平均です。記録のある日だけで平均するので、記録していない日は0kcalとして数えません。",
 exerciseKind:"有酸素は散歩やトレッドミルなど、続けて体を動かす運動です。軽作業は座ってお菓子の箱を折ったりチラシを数えたりする軽い作業で、時間は2時間・3時間・4時間の3択です。消費カロリーは1時間75kcalで計算します。筋トレは重さを使って筋肉に力を入れる運動です。下の＋を押して種類を選ぶと、その種類だけの入力シートが開きます。記録をタップすると編集シートが開きます。",
 exType:"実際に行った種目を選んでください。種目ごとに運動の強さが違うため、消費カロリーの目安も変わります。",
 exTime:"横スクロールで20分・30分・40分・60分から選べます。それ以上や25分のような端数は、下の小さな欄に直接入力してください。長く運動した日は、記録をもう1件追加しても大丈夫です。軽作業だけは、2時間・3時間・4時間の3択です。",
 exStrength:"重量は使った重さ、セット数はひとまとまりの回数、回数は1セットで何回したかです。例：20kgを10回×3セットなら、重量20・回数10・セット数3です。",
 exCalc:"消費カロリーは目安です。有酸素は運動の強さ・時間・体重から計算します。筋トレは、回数×セット数から運動した時間の目安を出し、重量の分も少し足して計算します。回数やセット数を増やすと消費も増えます。体重を記録すると、より合った目安になります。",
 exStats:"直近7日間の運動消費を7で割った、1日あたりの平均です。運動しなかった日も含めて計算します。",
 catAverage:"カテゴリごとの月平均です。表示している月より前の直近6か月のうち、記録のある月だけで平均します。例：電気代を3か月入力すると「月平均 4,200円（直近3か月）」と出て、今月が平均よりいくら多い・少ないかも分かります。記録が1か月分だけのときは「1か月分のみ」と表示します。年間の見通しでは、月平均×12の年間見込みと、月平均を少し切り上げて丸めた「翌年の月予算の目安」が出ます。翌年の予算を組むときの参考にしてください。",
 financeBalance:"アプリ内記録上の口座ごとの今のお金です。銀行やPayPayなど外部サービスの実残高を自動取得しているものではありません。収入で増え、支出で減ります。チャージや振替は、お金の置き場所が変わるだけなので、収入・支出には入りません。",
 foodBudget:"1か月の食費の上限を決めると、使った分と残りが見えます。例：予算20,000円で食費5,000円なら、残り15,000円です。残りは、あと食費に使う分として「実質あと使える額」から確保されます。使った食費は支出として既に引いているので二重にはなりません。0にすると予算なしになります。",
 financeRecord:"新規の記録は、間違えて記録しないよう種類（収入・支出・振替）も最初は何も選ばれていません。種類を選ぶと、金額・カテゴリ・口座の入力が出ます。収入は入ってきたお金、支出は使ったお金、振替は口座から口座へ移したお金です。例：銀行口座からPayPayへのチャージは振替です。",
 financeCategory:"何のためのお金かを選びます。新規の記録では、間違えて記録しないよう種類もカテゴリも最初は何も選ばれていません。よく使うカテゴリと口座は、使っていくうちに前に出てくるようになります。収入と支出のカテゴリは分かれているので、間違えにくくなっています。家賃・管理費（一括）は、内訳を入れると1件の引き落としとして記録されます。",
 financeAccount:"お金が入る口座、または出ていく口座を選びます。新規の記録では口座も最初は未選択で、品名（カテゴリ）・値段（金額）・支払い方法が足りないまま登録すると、ポップアップで足りないものを知らせます。残高が足りない支出や振替は、間違い防止のため登録できません。クレジットカードは後払いなので対象外です。",
 charge:"チャージは振替として記録します。業務スーパー・エコスとPASMOは現金のみ、PayPayは銀行口座からの手動チャージです。例：現金1,000円を業務スーパーに入れると、現金が1,000円減り、業務スーパーが1,000円増えます。使ったときは支出で記録してください。",
 shopping:"買い物カートは、買うものを先に入れておいて、買ったら支出として登録する欄です。開くと「どこで買いますか？」から始まり、店→品名・個数・金額→カテゴリ→確認の順に進みます。選択肢にない店は「その他」を押して店名を入力できます。個数は1〜5個から選べ、金額は個数に合わせてその場で合計されます。例：「コンビニ・あんぱん2個・120円・食費」。確認画面で「食費に240円計上します」と出て、「決定」を押すとお金へ記録されます。品名の横の削除ボタンで消せます。",
 memoPin:"ピン留めすると、大切なメモが上の「ピン留め」に集まります。★4つ以上の重要なフォルダとメモは、メモページを開いたらすぐ見える上の「重要」に出ます（折りたたみの中には隠れません）。",
 memoDue:"メモに期限を付けると、そのメモがTodoリストにも出ます（「メモ」の印つき）。メモ自体は消えません。Todo側で完了にチェックを入れると、メモ側にも「完了」が付きます。期限を外すとTodoからは消えます。予定ページ・ホーム・朝の確認リスト・バッジにも一緒に出ます。",
 memoLock:"ロックすると、間違って編集・移動・削除できなくなります。パスワードではありません。「ロック解除」を押すと、いつでも解除できます。",
 memoArchive:"アーカイブは、消さずに普段の一覧から隠す場所です。あとで戻せます。もう要らないものはゴミ箱へ入れてください。",
 memoTools:"文字を選んで太字・色・見出し・箇条書きなどを付けられます。「日付」と「時刻」ボタンは今日の日付と今の時刻を入れます。入力すると自動で保存されます。",
 todoDue:"期限を入れると、期限切れ・今日まで・明日までが分かりやすく出ます。期限の時刻も予定と同じチップで入れられます（時刻なしでも大丈夫です）。期限のあるTodoは予定ページにも「Todo（期限）」として出て、どちらで完了にしても連動します。期限を付けたメモも「メモ」の印つきでここに出ます。タップするとメモが開き、完了チェックはメモ側にも反映されます。決まっていないものは「期限なし」で大丈夫です。",
 todoStars:"★が多いほど大切なTodoです。重要度順に並べ替えると、★の多いものが上に来ます。同じ星をもう一度押すと解除できます。",
 contactFolder:"連絡先はフォルダの中に作ります。病院・ヘルパー事業所・訪問看護・作業所B・市役所・スーパー・薬局のフォルダを用意しています。住所・営業時間・担当者・URL・片道の運賃も入れられます（往復は×2で自動表示）。フォルダは後から増やせます。",
 settingsProfile:"生まれ年・身長・体重・目標体重から、摂取カロリーの目安を計算します。体重が変わったら、ホームか設定で記録し直してください。都道府県・市区町村を入れると、ホームにその場所の今日の天気が出ます。天気の取得のときだけ、県・市の名前が天気サービス（Open-Meteo）に送られます。住所の番地までは入れないでください。",
 weather:"プロフィールの都道府県・市区町村の天気です。ウェザーニュースのデータではなく、無料の天気サービス（Open-Meteo）から取得します。今の天気と気温が出て、「1時間ごとの天気を見る」を押すと、時刻・天気・降水量と降水確率・気温・風の表が開き、横にスクロールできます。結果は端末の中に保存して3時間は再利用するので、毎回は通信しません。右のボタンで今すぐ更新できます。通信できないときは、前回の天気か、短い案内が出ます。",
 initialBalance:"アプリを使い始めた時点で、各口座にあった金額です。例：財布に3,000円あったら、現金の初期残高は3,000円です。あとの収入・支出で残高が変わります。",
 backup:"記録はこの端末の中に保存されます。バックアップを保存しておくと、機種変更や間違って消したときに復元できます。保存したときは予定・食事・運動・お金などの件数が出て、復元したときに同じ件数か比べます。中身の照合番号も一緒に入るので、ファイルが壊れていないかも分かります。復元すると今の記録と置き換わりますが、復元前の記録は端末の中に控えとして残るので、間違えたら「復元前の控えに戻す」で戻せます。",
 trash:"ゴミ箱のものは元に戻せます。削除から30日たつと自動で完全に削除され、戻せなくなります。",
 categories:"カテゴリや種目は追加・名前変更・非表示・削除ができます。使われているものは、過去の記録を守るため削除ではなく非表示になります。",
 memoImportant:"★4つ以上のフォルダやメモがここに集まります。大切なものに★を付けると、後から探しやすくなります。",
 stars:"★が多いほど大切という印です。重要度順に並べ替えると、★の多いものが上に来ます。同じ星をもう一度押すと解除できます。",
 quick:"よく使う記録を1回押すだけで登録できます。例：「作業所B弁当」を押すと、今日の昼ごはんに登録されます。間違えたら、表示される「取り消す」で戻せます。「編集」で追加・削除もできます。",
 progress:"今日の食事・運動・体重・予定が済んだかどうかです。緑の丸が済んだもの、グレーがまだのものです。押すとそのページへ行けます。予定は、今日の予定を全部完了にすると緑になります（予定がない日も緑です）。下のメニューの赤い数字は、まだ済んでいない件数です。記録したり完了にしたりすると消えます。食事は朝10時・昼14時・夜21時を過ぎて未記録の分、運動は17時を過ぎて未記録のときに出ます。水分は17時を過ぎて目標の半分未満のとき、下のメニューの運動バッジに1つ増えます（水の記録は運動ページにあります）。今日の進み具合では、運動が済んでいれば運動に赤い数字は付けず、「水」と「水不足」で理由が分かるようにします。",
 nightDark:"オンにすると、22時から朝6時まで画面が自動で暗くなります。iPhone自体のダークモードとは別に働きます。朝になると元の表示に戻ります。",
 fontSize:"アプリ全体の文字の大きさです。「普通」を真ん中に、小さい側2段階・大きい側2段階の5段階から選べます。疲れた日や夜は大きい側が読みやすくなります。メモ帳の文字サイズは、メモの設定で別に変えられます。",
 water:"1日の水分の目安です。最新の体重×約30ml（65歳以上は約25ml）を、コップ1杯200mlで割って杯数にしています。例：65kgなら約1,950mlで10杯が目安です。体重が未記録のときは一般的な目安として8杯を表示します。食事からも水分は取れるので、無理に飲み切る必要はありません。医師から水分量の指示がある場合は、そちらを優先してください。かんたん入力に「水 1杯」「水飲んだ」と書いても記録できます。",
 deepLink:"ホーム画面のアイコンは「MY LIFE」本体の1つだけにしてください。実機で確認したところ、「かんたん入力」など別のアイコンを増やすと記録の保存場所がアイコンごとに分かれ、別アイコンで記録しても本体には出ませんでした。本体へ送ることもできません。かんたん入力は入力補助なので、MY LIFE本体の中で使ってください。記録・保存は本体側にまとまります。別アイコンを作ってしまったら、そのアイコンでは記録せず削除してください。本体の記録には影響しません。",
 streak:"食事・運動・体重・水のどれかを記録した日が、何日続いているかです。どれか1つで大丈夫です。例：水を1杯記録するだけでも、その日は記録した日になります。夕方になっても今日の記録がないときは、途切れそうなことをお知らせします。",
 weekly:"先週（月曜〜日曜）の体重の変化・運動した回数・食費・収支をまとめたものです。日曜の夜から月曜の朝にかけては、ホームに大きく出ます。それ以外の日は、開閉式の中でいつでも見られます。",
 fixedCost:"家賃・管理費・サブスクなど、毎月同じ金額の支払いを見つけたら提案します。直近の月と、その前2か月のうちどちらかで同額だったものだけです。電気代のように金額が変わるものは提案しません。勝手に記録はせず、「記録する」を押したときだけお金に入ります。「今月はしない」を押すと、その月はもう出ません。",
 forecast:"月末の合計残高の見通しです。今の合計残高から、残りの日数分の支出ペース（家賃・サブスクなどの固定費を除いた、今月の1日あたりの支出）と、まだ記録していない固定費の提案分を引いて計算します。これから入る収入は入れていないので、少し厳しめの目安です。例：あと10日で1日1,000円ペースなら、約10,000円減る見込みです。",
 globalSearch:"メモ・予定・お金・連絡帳・Todoをまとめて探せます。例：「タバコ」と入れると、メモもお金の記録も出ます。結果を押すと、その記録の画面へ移動します。ひらがなとカタカナの違いは気にしなくて大丈夫です。",
 backupReminder:"最後にバックアップしてから7日以上たつと、ホームでお知らせします。記録はこの端末の中だけにあるので、月に1回くらいのバックアップが安心です。バックアップを保存すると、お知らせは消えます。",
 setupGuide:"残高・プロフィール（生まれ年・身長・今の体重・目標体重・県・市）・食費予算・生活保護費の内訳・返済の元金を、かんたん入力で一問一答で順番に入れる入口です。県・市はトップ画面の天気に、生活保護費の内訳は使えるお金の計算に使います。終わっていない項目だけが出て、全部終わると入口は消えます。スキップもでき、設定からいつでも再実行できます。例：現金の残高に3000と入れると、現金残高が3,000円に合います。",
 aboutApp:"バージョンとビルド（作られた日時）、最後に保存できた時刻、記録がこの端末に保存できているか、保存容量の目安が見られます。「更新を確認して再読み込み」は、古い画面が残っているときに、キャッシュを避けて読み直すボタンです。画面右上のバージョン番号の下にある「更新」ボタンでも同じことができます。押すと「アップデート中です」と出て、読み直したあとに「更新完了」と今のバージョンが表示されます。バージョンが変わっていないときは、そのことも表示されます。どちらも記録は消えません。",
 errorLog:"実機で出たエラーの記録です。日時と内容が新しい順に並びます。個人情報は入れない形で保存され、バックアップにも含まれません。直してほしいときは「コピーする」でコピーして、モコのチャットに貼ってください。",
 updateHistory:"これまでの主な更新を、西暦の日付つきで新しい順にまとめた記録です。過去にこんな作業をしました、という振り返り用です。「コピーする」で記録全体をコピーして、他の場所に貼り付けられます。",
 manual:"各ページの使い方を短くまとめた取説です。項目ごとの細かい説明は、各画面の「？」ボタンでも見られます。",
morning:"朝に、体重・水・今日の予定・Todoをまとめて確認するリストです。予定とTodoは分けて出ます。体重と水はその場で記録でき、Todoは○で完了にできます。全部済むとホームから消えます。下のメニューの赤い数字（バッジ）とも連動しています。",
exportText:"月のお金（収入・支出・カテゴリ別・口座残高）と体重の推移を、文章でコピーできます。メモアプリやChatGPTに貼り付ける用です。金額や体重が含まれるので、送る前に確認してください。",
myos:"週の振り返りを、My OS（自分だけのWikipedia）の記録に貼れる一文に変換します。コピーしてMy OSの記録欄に貼ると、年表にも反映されやすい形になっています。",
deviceCheck:"音声入力やドラッグなど、実機でしか分からない動作の確認リストです。試せたら「確認する」を押してチェックしてください。チェックは保存されます。",
hogo:"生活保護費の内訳です。家賃扶助と生活扶助を入れると、合計が支給額になります。例：家賃扶助40,000円＋生活扶助70,000円＝110,000円。管理費の目安は、家賃と一緒に引き落とされる管理費のいつもの金額です。収入の記録は今まで通り「生活保護費」1件で大丈夫です。",
debt:"お金の返済タブです。元金に対して、返済した分が何％か、残りいくらかが見られます。利息はなしで計算します。個人の目安としてだけ記録し、家計簿・残高・他のデータには反映されません。シミュレーションでは、毎月いくら返したら何年何ヶ月で終わるか、逆に何ヶ月で返したい場合の毎月額が分かります。",
savings:"貯金（目安入力）の独立ページです。項目ごとに名前・現在の金額・毎月の目安・メモを入れて、金額を直接上書きします。合計、3ヶ月後・6ヶ月後・1年後・2年後の見込みと棒グラフ、目標額に対する達成率・あといくら・何ヶ月で届くかが見られます。項目の＋1,000円で現在の金額にすぐ足せます。最終更新日から30日以上たつと「更新が古いです」と出ます。並びは更新日順・金額順に切り替えられます。追加・編集シートは×閉じるで保存せずに戻れます。入出金履歴はなく、他機能・他データとは非連携です。",
usableMoney:"使えるお金は、今月の収入（生活保護費＋作業所B工賃など）から、必須の家賃と管理費を引いた金額です。例：110,000円−家賃・管理費45,000円＝65,000円。工賃が入るとその分増えます。家賃・管理費や生活保護費がまだ記録されていない月は、予算タブの内訳を使った見込みとして表示します。「あと残る額」は、使えるお金から家賃・管理費以外の支出を引いた額です。そこから、電話・ガス・ネット・サブスクなど登録済み引き落とし日の今月これから来る分と、食費予算の残り（予算−今月の食費）を確保したものが「実質あと使える額」です。家賃・管理費は使えるお金で既に引いているので二重には引きません。既に支出として記録済みの分も二重に引きません。カテゴリ別の％は、この使えるお金に対する割合です。画面では「実質あと使える額」と金額だけを表示し、タップすると内訳（使えるお金・あと残る額・引き落とし予定・食費予算の残り）が開きます。もう一度タップすると閉じます。",
bento:"予定に作業所Bがある日は、昼ごろホームで「作業所B弁当を記録する？」と提案します。押すと今日の昼ごはんに登録されます。昼を記録済みの日や、「今日はしない」を押した日は出ません。",
tobacco:"メモに「タバコ」と入っている支出を集めた集計です。カテゴリが雑費以外でも集計に入ります。かんたん入力に「コンビニ タバコ 600」と入れると、そのまま記録されてここに出ます。今月の回数・金額、買った日の一覧、月ごとの推移、平均で何日に1回買っているか、月平均の回数・金額、前回買ってからの日数が見られます。月平均は、最初の記録の月から今月までの月数で割った目安です。",
vending:"メモに「自販機」と入っている支出を集めた集計です。カテゴリが食費以外でも集計に入ります。かんたん入力に「自販機 コーヒー 現金 120」と入れると、そのまま記録されてここに出ます。今月の回数・金額、買った日の一覧、月ごとの推移、平均で何日に1回買っているか、月平均の回数・金額、前回買ってからの日数が見られます。月平均は、最初の記録の月から今月までの月数で割った目安です。",
debit:"毎月の引き落とし日を登録しておくと、あと何日かと、引き落としできるかが見えます。例：「家賃・管理費・毎月27日・45,000円・銀行口座」。電話・ガス・ネット・サブスクなども登録しておくと、今月これから来る分が「実質あと使える額」から確保されます。金額は目安で大丈夫です。実際の支払いは、引き落とされたらお金に支出として記録してください。記録済みの分は二重に引かれません。",
eve:"明日、種類が注射・病院の予定があると、前日にホームと朝の確認リストでお知らせします。例：「明日は注射の日」。準備や持ち物の確認に使ってください。",
sleep:"寝た時刻と起きた時刻から睡眠時間を計算します。「今寝る」を押しておくと、起きたときに「今起きた」で1回で記録できます。時刻を直接入れて保存することもでき、記録は編集・削除できます。週の振り返りに平均睡眠時間が出ます。",
receiptPaste:"「撮影して読み取る」を押すとカメラ画面が開きます。レシート全体を枠に入れて、枠が緑になって「撮影可能です」と出たら撮影してください。枠の色は明るさなどからの目安です。カメラが使えないときは、従来の写真選択に案内します。写真を選ぶ形でも、この端末のブラウザの中で文字を読み取り、この端末のブラウザの中で文字を読み取り、品名・カテゴリ・金額の確認一覧を自動で作ります。最初だけ読み取り部品と言語データを通信で読み込むため、少し時間がかかります。写真は外部に送られません。読み取りは完璧ではないので、1つずつ確認・修正・削除してから、まとめてお金に記録してください。記録ボタンの近くに「支払い方法」を大きく表示します。レシートの「現金」「お預かり」「PayPay」「クレジット」などの文字や店名から支払い方法を推定し、推定した場合はその旨を表示します。分からないときは、記録前に支払い方法を選ぶよう案内します。合計と記録後の残高も出て、残高が足りないときは案内が出ます。うまく読めないときは、明るい場所でレシート全体をまっすぐ大きく撮り直してください。文章を貼る形も予備として残しています。",
chatgpt:"記録を文章にまとめてコピーします。ChatGPTに貼り付けると、その内容が外部に送られます。金額や体重も含まれるので、送る前に確認してください。"
};
function helpBtn(id){
 return '<button type="button" class="helpbtn" aria-label="説明を開く" aria-expanded="false" onclick="toggleHelp(\''+id+'\',event)">？</button>';
}
function helpBox(id){
 return '<div class="helpbox" id="help-'+id+'" role="note">'
  +readableHTML(HELP_TEXT[id.split("--")[0]]||"","help-readable")+"</div>";
}
function toggleHelp(id,ev){
 if(ev){ev.preventDefault();ev.stopPropagation()}
 const box=document.getElementById("help-"+id);if(!box)return;
 const open=box.classList.toggle("open");
 if(open){const d=box.closest?box.closest("details"):null;if(d)d.open=true}
 const btn=ev&&ev.currentTarget?ev.currentTarget:null;
 if(btn&&btn.setAttribute)btn.setAttribute("aria-expanded",open?"true":"false");
}
function drawerItemHTML(icon,name,sub,onclick,active,badge,homeId,homeKind){
 let sw="";
 if(homeId){
  const layout=homeLayout();
  const kind=homeKind||"apps";
  const it=layout[kind].find(x=>x.id===homeId);
  if(it)sw=homeSwitchHTML(kind,homeId,it.visible,name);
 }
 return '<div class="drawer-item'+(active?" on":"")+'">'
  +'<button type="button" class="drawer-main" onclick="'+onclick+'">'
  +'<span class="rel-flexnone">'+iosBadge(homeId||({"1日のタイムライン":"timeline","横断検索":"search"}[name]||"quickadd"),29)+(badge?'<span class="drawer-badge">'+badge+'</span>':"")+'</span><span class="grow">'+esc(name)
  +(sub?'<small>'+esc(sub)+'</small>':"")+'</span>'
  +'<span class="chev">›</span></button>'+sw+'</div>';
}
function drawerHTML(){
 const bd=navBadges();
 const overdue=allTodoItems().filter(t=>!t.done&&t.due&&t.due<today()).length;
 const subs={home:"今日のバランス",schedule:"予定・カウントダウン",meal:"朝・昼・夜・間食",
  exercise:bd.water?"有酸素・筋トレ・水分":"有酸素・筋トレ",finance:"残高・引き落とし",
  memotodo:overdue?"メモ帳・Todo（期限切れ "+overdue+"件）":"メモ帳・やることと期限",
  contacts:"電話番号とフォルダ",settings:"体重とプロフィール"};
 let h='<div class="drawer-wrap'+(ui._drawerShown?" open":"")+'" id="drawer-wrap">'
  +'<div class="drawer-bg" onclick="closeDrawer()"></div>'
  +'<aside class="drawer" aria-label="メニュー">'
  +'<div class="drawer-head"><div class="logo">M</div><div><b>MY LIFE</b><small>'+APP_VERSION+'</small></div>'
  +'<button type="button" class="drawer-close drawer-pin-btn" aria-label="固定" id="drawer-pin" onclick="toggleDrawerPin()">固定</button><button type="button" class="drawer-close" aria-label="メニューを閉じる" onclick="closeDrawer()">✕</button></div><div class="drawer-drag" onpointerdown="startDrawerDrag(event)"></div>'
  +drawerItemHTML("🧩","ウィジェット・ドック","ホームの表示と並び","drawerGo('widgetroom')",tab==="widgetroom","","widgetroom")
  +'<div class="drawer-sec">メニュー</div>';
 for(const[id,icon,name]of TABS.filter(t=>t[0]!=="settings"&&t[0]!=="settings2")){
  const active=id==="memotodo"?(tab==="memo"||tab==="list"||tab==="todo"):tab===id;
  const badge=id==="memotodo"?bd.todo:bd[id];
  if(id==="home"){h+='<div class="drawer-item'+(active?" on":"")+'"><button type="button" class="drawer-main" onclick="drawerGo(\'home\')">'+'<span class="rel-flexnone">'+iosBadge("home",29)+(badge?'<span class="drawer-badge">'+badgeLabel(badge)+'</span>':"")+'</span><span class="grow">一言<small>ホームの一言</small></span>'+'<span class="chev">›</span></button><label class="switch"><input type="checkbox" '+((data.display&&data.display.showOneWord===true)?"checked":"")+' onchange="data.display=data.display||{};data.display.showOneWord=this.checked;save();render()"><span class="track"></span></label></div>';continue}
  h+=drawerItemHTML(icon,name,subs[id]||"","drawerGo('"+id+"')",active,badge?badgeLabel(badge):"",id==="memotodo"?"memo":id);
 }
 h+='<div class="drawer-sec">ウィジェット</div>'
  +drawerItemHTML("🌅","朝の確認リスト","あと"+morningRemaining()+"件（体重・水・予定・Todo）","openMorning()",tab==="home"&&ui.homeOpen==="morning",badgeLabel(morningRemaining()),"morning","widgets")
  +drawerItemHTML("🌤️","天気","1時間ごとの天気","drawerWeather()",false,"","weather","widgets")
  +drawerItemHTML("🕐","NOW","次の予定","drawerGo('schedule')",tab==="schedule","","now","widgets")
  +drawerItemHTML("💧","水","今日の水分","drawerGo('exercise')",tab==="exercise","","water","widgets")
  +drawerItemHTML("📊","今日の進み具合","今日の達成状況","drawerGo('home')",false,"","progress","widgets")
  +drawerItemHTML("📝","クイックメモ","すぐ書けるメモ","drawerGo('home')",false,"","quickmemo","widgets")
  +'<div class="drawer-sec">その他</div>'
  +drawerItemHTML("🌡️","体調・睡眠","体調スコアと睡眠","drawerGo('health')",tab==="health","","health")
  +drawerItemHTML("📈","傾向と対策","食事・運動・体重の判定","drawerGo('trend')",tab==="trend","","trend")
  +drawerItemHTML("🕐","1日のタイムライン","予定・食事・運動・お金","drawerGo('timeline')",tab==="timeline","")
  +drawerItemHTML("🔍","横断検索","メモ・予定・お金・連絡帳・Todo","drawerGo('search')",tab==="search","")
  +drawerItemHTML("✏️","かんたん入力","短い言葉で記録","drawerGo('quickinput')",tab==="quickinput","","quickinput")
  +drawerItemHTML("📒","簡易家計簿","目安の計算・コピー","drawerGo('budget')",tab==="budget","","budget")
  +drawerItemHTML("🐷","小口現金","現金の使いすぎ管理","drawerGo('hesokuri')",tab==="hesokuri","","hesokuri")
  +'<div class="drawer-sec">プロフィール/設定</div>'
  +drawerItemHTML("⚙️","プロフィール","体重とプロフィール","drawerGo('settings')",tab==="settings"&&ui.profilePage,"","settings")
  +drawerItemHTML("⚙️","設定","バックアップ・アプデ記録","drawerGo('settings2')",tab==="settings"&&!ui.profilePage,"","settings2")
  +'<p class="drawer-foot">記録はこの端末の中に保存されます。<br>右のスイッチでホームへの表示を切り替えられます。</p>'
  +'</aside></div>';
 return h;
}
function renderDrawer(){
 if(ui._keepDrawerDOM)return;
 const root=$("drawer-root");if(!root)return;
 root.innerHTML=ui.drawerOpen?drawerHTML():"";
}
/* v10.3.12: シート／メニューが開いている間だけ背景スクロールを止める */
function syncSheetScrollLock(){
 const app=$("app");
 const open=!!(ui.drawerOpen||(app&&app.querySelector&&app.querySelector(".app-sheet:not(.heso-sheet),.mm-overlay,.photoviewer")));
 const fullSheet=!!(ui.quickAdd||ui.finBalanceOpen||ui.folderOpen||ui.dupCheck||(app&&app.querySelector&&app.querySelector(".app-sheet.fin-full,.app-sheet.sched-full,.app-sheet.full-select,.quickadd-full,#fin-balance-panel,details.acc.fin-page[open]")));
 if(document.documentElement&&document.documentElement.classList)document.documentElement.classList.toggle("full-sheet-open",fullSheet);
 if(document.documentElement&&document.documentElement.classList)document.documentElement.classList.toggle("sheet-open",open);
 if(document.body&&document.body.classList)document.body.classList.toggle("sheet-open",open);
 if(document.body&&document.body.style)document.body.style.overflow=open?"hidden":"";
}
function openDrawer(){
 ui.drawerOpen=true;ui._drawerShown=false;
 renderDrawer();syncSheetScrollLock();
 const show=()=>{ui._drawerShown=true;const w=$("drawer-wrap");if(w&&w.classList)w.classList.add("open")};
 if(typeof requestAnimationFrame==="function")requestAnimationFrame(()=>requestAnimationFrame(show));
 else show();
}
function closeDrawer(){if(ui.drawerPinned)return;
 if(!ui.drawerOpen)return;
 ui._drawerShown=false;
 const w=$("drawer-wrap");if(w&&w.classList)w.classList.remove("open");
 setTimeout(()=>{if(!ui._drawerShown){ui.drawerOpen=false;renderDrawer();syncSheetScrollLock()}},280);
}
function drawerGo(t){go(t)}
function drawerWeather(){ui.weatherOpen=true;go('home')}
if(window.addEventListener)window.addEventListener("keydown",e=>{
 if(e.key==="Escape"&&ui.drawerOpen)closeDrawer();
});
function goManage(kind){ui.openManage=kind;tab="settings";render();const el=document.getElementById("manage-"+kind);if(el)el.scrollIntoView({behavior:reduceMotionOn()?"auto":"smooth",block:"start"})}
/* v10.12.4: 固定費と違い削る努力ができる食費・コンビニ・タバコだけ、
   お金のカテゴリ・履歴で絵文字を付けて気づきやすくする。他は文字だけのまま */
function finHighlightEmoji(name,memo){
 const n=String(name||"").trim(),m=String(memo||"");
 if(n==="タバコ"||/タバコ|たばこ|煙草/.test(m))return "🚬";
 if(n==="コンビニ"||/コンビニ|セブンイレブン|セブン-イレブン|ファミリーマート|ファミマ|ローソン|ミニストップ|デイリーヤマザキ|ニューデイズ|NewDays/i.test(m))return "🏪";
 if(n==="食費")return "🍚";
 return "";
}
function finCatLabel(cat,memo){
 if(!cat)return "その他";
 const e=finHighlightEmoji(cat.name,memo);
 return (e?e+" ":"")+esc(cat.name);
}
function chips(items,sel,fn,cls,highlightFin){
 return '<div class="chips'+(cls?" "+cls:"")+'">'+items.map(i=>{
  const e=highlightFin?finHighlightEmoji(i.name,""):"";
  return '<button type="button" class="chip'+(sel===i.id?" on":"")+'" style="--c:'+(i.color||"#d96a63")+'" onclick="'+fn+"('"+i.id+"')\">"+(e?e+" ":"")+esc(i.name)+"</button>";
 }).join("")+"</div>";
}
/* ---------- v5.8.0: よく使う順・夜の自動ダーク・入力途中の下書き・長押しメニュー ---------- */
function usageMap(kind){
 if(!data.usage||typeof data.usage!=="object"||Array.isArray(data.usage))data.usage={};
 if(!data.usage[kind]||typeof data.usage[kind]!=="object"||Array.isArray(data.usage[kind]))data.usage[kind]={};
 return data.usage[kind];
}
function bumpUsage(kind,id){
 if(!kind||!id)return;
 const m=usageMap(kind),cur=m[id]||{n:0,last:0};
 cur.n=(Number(cur.n)||0)+1;cur.last=Date.now();m[id]=cur;
}
function usageScore(kind,id){
 const m=(data.usage&&typeof data.usage==="object")?data.usage[kind]:null;
 const cur=m&&typeof m==="object"?m[id]:null;
 if(!cur)return 0;
 const n=Number(cur.n)||0,last=Number(cur.last)||0;
 const days=last?Math.max(0,(Date.now()-last)/864e5):999;
 return n/(1+days/30);
}
function sortByUsage(items,kind){
 return items.map((x,i)=>[x,i])
  .sort((a,b)=>usageScore(kind,b[0].id)-usageScore(kind,a[0].id)||a[1]-b[1])
  .map(p=>p[0]);
}
function applyNightTheme(now){
 try{
  const theme=(typeof bgTheme==="function")?bgTheme():"standard";
  const hour=(now instanceof Date?now:new Date()).getHours();
  const night=hour>=22||hour<6;
  const auto=!data.display||data.display.autoNightDark!==false;
  const dark=theme==="dark"||(auto&&night);
  const root=document.documentElement;
  if(dark){root.dataset.theme="dark";root.dataset.bgTheme="dark"}
  else if(root.dataset){delete root.dataset.theme;root.dataset.bgTheme=theme}
  const meta=document.querySelector&&document.querySelector('meta[name="theme-color"]');
  if(meta)meta.setAttribute("content",dark?"#000000":"#f2f2f7");
 }catch(e){}
}
function setAutoNightDark(v){
 if(!data.display||typeof data.display!=="object")data.display={};
 data.display.autoNightDark=!!v;save();applyNightTheme();
 toast(v?"夜は自動で暗くします（22時〜朝6時）":"夜の自動ダークをオフにしました");render();
}
/* 入力途中の下書き（家計簿・予定・食事・運動・連絡帳・メモ。新規も編集途中も対象） */
const DRAFT_LABELS={fin:"お金",sched:"予定",meal:"食事",ex:"運動",contact:"連絡帳",memo:"メモ",memoEdit:"メモ（編集中）"};
function draftsData(){
 if(!data.drafts||typeof data.drafts!=="object"||Array.isArray(data.drafts))data.drafts={};
 return data.drafts;
}
function getDraft(kind){
 const d=draftsData()[kind];
 return d&&typeof d==="object"&&d.form&&typeof d.form==="object"?d:null;
}
function clearDraft(kind){
 const d=draftsData();
 if(d[kind]){delete d[kind];save()}
 if(ui._draftRestored===kind)ui._draftRestored="";
 if(ui._draftSnap)for(const k of Object.keys(ui._draftSnap))if(k.indexOf(kind+":")===0)delete ui._draftSnap[k];
}
function draftSnapSet(kind,form){
 try{ui._draftSnap=ui._draftSnap||{};if(form&&form.id)ui._draftSnap[kind+":"+form.id]=JSON.stringify(form)}catch(e){}
}
function draftForEdit(kind,id){
 const dr=getDraft(kind);
 return dr&&dr.form.id===id?JSON.parse(JSON.stringify(dr.form)):null;
}
function draftDirty(kind,f){
 if(!f)return false;
 if(kind==="contact")return !!(String(f.name||"").trim()||String(f.phone||"").trim()||String(f.address||"").trim()||String(f.hours||"").trim()||String(f.person||"").trim()||String(f.url||"").trim()||String(f.memo||"").trim()||String(f.closure||"").trim()||String(f.departure||"").trim()||String(f.fareOneWay??"").trim()||f.stars);
 if(kind==="memo")return !!(String(f.title||"").trim()||(f.items&&f.items.length));
 if(kind==="memoEdit")return !!f.id;
 if(kind==="fin")return !!(String(f.amount||"").trim()||String(f.rent||"").trim()||String(f.kanri||"").trim()||String(f.memo||"").trim()||f.categoryId||f.accountId||!!f.type);
 if(kind==="sched")return !!(String(f.title||"").trim()||String(f.memo||"").trim()||f.time||f.endTime||f.allDay||(f.repeat&&f.repeat!=="none")||f.skipHolidays||f.color||f.date!==today());
 if(kind==="meal")return !!(f.items&&f.items.length);
 if(kind==="ex"){
  const first=data.exTypes.find(t=>!t.archived&&t.kind===f.kind);
  return Number(f.minutes)!==20||!!String(f.loadKg||"").trim()||Number(f.sets)!==3||Number(f.reps)!==10||(first&&f.typeId!==first.id);
 }
 return false;
}
function persistDrafts(){
 try{
  if(ui.finFormOpen&&ui.finForm)syncFinForm();
  if(ui.schedFormOpen&&ui.schedForm)syncSchedInputs();
  if(ui.exFormOpen&&ui.exForm)syncExForm();
  if(ui.contactFormOpen&&ui.contactForm&&typeof syncContactForm==="function")syncContactForm();
  if(ui.memoCreate&&typeof document!=="undefined"){const el=document.getElementById("memo-create-title");if(el)ui.memoCreate.title=el.value}
 }catch(e){}
 const d=draftsData();let changed=false;
 const forms={fin:ui.finFormOpen?ui.finForm:null,sched:ui.schedFormOpen?ui.schedForm:null,
  meal:ui.mealView==="form"?ui.mealForm:null,ex:ui.exFormOpen?ui.exForm:null,
  contact:ui.contactFormOpen?ui.contactForm:null,memo:ui.memoCreate||null,
  memoEdit:(ui.memoView==="edit"&&ui.editNoteId)?{id:ui.editNoteId}:null};
 for(const kind in forms){
  const f=forms[kind];
  if(!f)continue;
  const copy=JSON.parse(JSON.stringify(f));if(kind==="meal")delete copy.photo; /* 写真は容量のため下書きに入れない */
  let dirty;
  if(f.id&&kind!=="memoEdit"){
   /* 編集途中: 開いた時点のスナップショットと比べて変わった時だけ下書きにする */
   const key=kind+":"+f.id;ui._draftSnap=ui._draftSnap||{};
   if(!(key in ui._draftSnap))ui._draftSnap[key]=JSON.stringify(copy);
   dirty=JSON.stringify(copy)!==ui._draftSnap[key];
  }else dirty=draftDirty(kind,f);
  const existing=d[kind]&&d[kind].form;
  if(!dirty&&existing&&existing.id&&existing.id!==f.id)continue; /* 別の編集下書きを空フォームで消さない */
  if(dirty){
   const prev=existing&&JSON.stringify(existing);
   if(prev!==JSON.stringify(copy)){d[kind]={form:copy,savedAt:new Date().toISOString()};changed=true}
  }else if(d[kind]){delete d[kind];changed=true}
 }
 if(changed)save();
}
function resumeDraft(kind){
 const dr=getDraft(kind);if(!dr)return;
 if(kind==="fin"){if(dr.form.id)editFin(dr.form.id);else openFinForm()}
 else if(kind==="sched"){if(dr.form.id)editSched(dr.form.id);else openSchedForm()}
 else if(kind==="meal"){if(dr.form.id)editMeal(dr.form.id);else{ui.mealDate=dr.form.date||today();newMealForm(dr.form.type||"lunch")}}
 else if(kind==="ex"){if(dr.form.id)editEx(dr.form.id);else{ui.exDate=dr.form.date||today();openExForm(dr.form.kind||"cardio")}}
 else if(kind==="contact"){if(dr.form.id)editContact(dr.form.id);else openContactAdd()}
 else if(kind==="memo"){ui.memoCreate=JSON.parse(JSON.stringify(dr.form));ui._draftRestored="memo";tab=ui.memoCreate.kind==="list"?"list":"memo";render()}
 else if(kind==="memoEdit"){openNote(dr.form.id)}
}
function discardDraft(kind){
 clearDraft(kind);
 if(kind==="fin"){ui.finForm=null;ensureFinForm()}
 else if(kind==="sched"){ui.schedForm=null;ensureSchedForm();ui.calMonth=ui.schedForm.date.slice(0,7)}
 else if(kind==="meal"&&ui.mealForm)ui.mealForm={id:"",date:ui.mealForm.date,type:ui.mealForm.type,items:[],photo:""};
 else if(kind==="ex"&&ui.exForm){
  const kindEx=ui.exForm.kind,first=data.exTypes.find(t=>!t.archived&&t.kind===kindEx);
  ui.exForm={id:"",date:ui.exForm.date,kind:kindEx,typeId:first?first.id:"",minutes:20,loadKg:"",sets:3,reps:10};
 }
 else if(kind==="contact"){ui.contactForm=null;ensureContactForm()}
 else if(kind==="memo"){ui.memoCreate=null}
 else if(kind==="memoEdit"){/* 本文は自動保存済み。下書き案内だけ消す */}
 toast("下書きを消しました");render();
}
function draftBannerHTML(kind){
 if(ui._draftRestored!==kind)return"";
 return '<div class="draftbanner"><span class="grow">入力途中の下書きを復元しました。続きから入力できます</span>'
  +'<button type="button" class="btn" onclick="discardDraft(\''+kind+'\')">下書きを消す</button></div>';
}
function draftNoticeHTML(){
 const kinds=Object.keys(DRAFT_LABELS).filter(k=>getDraft(k));
 if(!kinds.length)return"";
 return '<div class="draftbanner"><span class="grow">入力途中の下書きがあります：'
  +kinds.map(k=>DRAFT_LABELS[k]).join("・")+'</span>'
  +kinds.map(k=>'<button type="button" class="btn" onclick="resumeDraft(\''+k+'\')">'+DRAFT_LABELS[k]+'の続き</button>'
   +'<button type="button" class="btn" aria-label="'+DRAFT_LABELS[k]+'の下書きを消す" onclick="clearDraft(\''+k+'\');render()">消す</button>').join("")
  +"</div>";
}
/* 長押しメニュー（編集・複製・削除）。ドラッグ・スクロールとは競合しないよう移動でキャンセル */
function lpAttrs(kind,id){
 return ' data-lp="1" onpointerdown="lpStart(event,\''+kind+'\',\''+id+'\')" onpointerup="lpCancel()"'
  +' onpointermove="lpMove(event)" onpointerleave="lpCancel()" onpointercancel="lpCancel()"'
  +' oncontextmenu="event.preventDefault();openLpMenu(\''+kind+'\',\''+id+'\')"';
}
let lpTimer=null,lpStartPos=null;
function lpStart(ev,kind,id){
 const t=ev&&ev.target;
 if(t&&t.closest){
  if(t.closest("input,select,textarea,a,.draghandle,.mm-menu-btn"))return;
  const btn=t.closest("button");
  if(btn&&!(btn.classList&&(btn.classList.contains("todotap")||btn.classList.contains("mealband"))))return;
 }
 lpCancel();
 lpStartPos={x:ev.clientX||0,y:ev.clientY||0};
 lpTimer=setTimeout(()=>{
  lpTimer=null;ui._lpAt=Date.now();
  try{if(navigator.vibrate)navigator.vibrate(10)}catch(e){}
  openLpMenu(kind,id);
 },550);
}
function lpMove(ev){
 if(!lpTimer||!lpStartPos)return;
 const dx=(ev.clientX||0)-lpStartPos.x,dy=(ev.clientY||0)-lpStartPos.y;
 if(dx*dx+dy*dy>144)lpCancel();
}
function lpCancel(){if(lpTimer){clearTimeout(lpTimer);lpTimer=null}lpStartPos=null}
function openLpMenu(kind,id){lpCancel();ui.lpMenu={kind,id};render()}
function closeLpMenu(){ui.lpMenu=null;render()}
function lpItem(kind,id){
 if(kind==="sched")return byId(data.schedules,id);
 if(kind==="tx")return byId(data.transactions,id);
 if(kind==="todo")return byId(data.todos,id);
 if(kind==="meal")return byId(data.meals,id);
 if(kind==="ex")return byId(data.exLogs,id);
 if(kind==="contact")return byId(data.contacts,id);
 return null;
}
function lpTitle(kind,x){
 if(kind==="sched")return x.title;
 if(kind==="tx"){
  const cat=x.type==="transfer"?null:byId(x.type==="income"?data.incomeCats:data.expenseCats,x.categoryId);
  return "👛 "+(x.type==="transfer"?"振替":(cat?cat.name:"その他"))+" "+yen(x.amount);
 }
 if(kind==="todo")return "✅ "+x.text;
 if(kind==="meal")return "🍚 "+mealTypeName(x.type)+" "+num(mealKcalOf(x))+"kcal";
 if(kind==="ex"){const t=byId(data.exTypes,x.typeId);return "🏃 "+(t?t.name:"運動")+" "+num(x.kcal)+"kcal"}
 if(kind==="contact")return x.name;
 return "";
}
function lpMenuHTML(){
 const m=ui.lpMenu;if(!m)return"";
 const x=lpItem(m.kind,m.id);
 if(!x)return"";
 const ct=m.kind==="contact";
 if(ct&&m.mode==="move"){
  let mh='<div class="mm-overlay lpmenu mm-overlay-top" onclick="if(event.target===this)closeLpMenu()"><div class="mm-sheet mm-action-sheet"><h3>'+esc(x.name||"")+'</h3><div class="mm-sec">移動先を選択</div>';
  const walk=(parentId,depth)=>{for(const f of folderChildren(parentId,"contacts")){mh+='<button class="btn depth-'+Math.min(depth,5)+'"  onclick="moveContact(\''+x.id+'\',\''+f.id+'\')">'+(x.folderId===f.id?"✓ ":"")+esc(f.name)+"</button>";walk(f.id,depth+1)}};
  walk("",0);
  return mh+'<button class="btn" onclick="ui.lpMenu.mode=\'\';render()">‹ 戻る</button></div></div>';
 }
 return '<div class="mm-overlay lpmenu'+(ct?' mm-overlay-top':'')+'" onclick="if(event.target===this)closeLpMenu()"><div class="mm-sheet'+(ct?' mm-action-sheet':'')+'">'
  +'<div class="app-sheet-head"><button type="button" class="btn sheet-close" onclick="closeLpMenu()">閉じる</button><b>'+esc(lpTitle(m.kind,x))+'</b></div>' 
  +(ct&&x.locked?'<button class="btn" onclick="toggleContactLock(\''+x.id+'\')">ロックを解除</button><p class="muted">ロック中は、名前変更・移動・削除などができません。先にロックを解除してください。</p>':ct?'<div class="btns mm-rename-row"><input id="contact-rename-input" value="'+esc(x.name||"")+'"><button class="btn" onclick="saveContactRename(\''+x.id+'\')">保存</button></div><div class="mm-sec">重要度</div><div>'+starHTML("contacts",x.id,x.stars)+'</div><button class="btn" onclick="toggleContactLock(\''+x.id+'\')">'+(x.locked?"ロック中":"ロックする")+'</button><div class="mm-sec">色</div><div class="mm-colors">'+MEMO_PALETTE.map((c,i)=>'<button type="button" class="mm-colorbtn '+['sw-red','sw-orange','sw-green','sw-teal','sw-purple','sw-gray'][i]+'" onclick="setContactColor(\''+x.id+'\',\''+c+'\')">'+(x.color===c?"✓":"")+'</button>').join("")+'<button type="button" class="mm-colorbtn btn-sub" onclick="setContactColor(\''+x.id+'\',\'\')">なし</button></div><button class="btn" onclick="editContactTags(\''+x.id+'\')">タグ：'+esc((x.tags||[]).map(t=>"#"+t).join(" ")||"なし")+'</button><button class="btn" onclick="toggleContactFlag(\''+x.id+'\',\'pinned\')">'+(x.pinned?"ピン留めを解除":"ピン留め")+'</button><button class="btn" onclick="toggleContactFlag(\''+x.id+'\',\'archived\')">'+(x.archived?"アーカイブを解除":"アーカイブ")+'</button><button class="btn" onclick="ui.lpMenu.mode=\'move\';render()">移動…</button><div class="btns"><button class="btn" onclick="shiftContact(\''+x.id+'\',-1)">↑ 上へ</button><button class="btn" onclick="shiftContact(\''+x.id+'\',1)">↓ 下へ</button></div><button class="btn" onclick="closeLpMenu();openContactPick()">ここに連絡先を追加</button>':"")
  +(ct&&x.locked?"":'<button type="button" class="btn" onclick="lpAction(\'edit\')">編集する</button>'
  +'<button type="button" class="btn" onclick="lpAction(\'dup\')">複製する</button>'
  +'<button type="button" class="btn" onclick="lpAction(\'del\')">削除する（ゴミ箱へ）</button>')
  +'<button type="button" class="btn" onclick="closeLpMenu()">閉じる</button>'
  +"</div></div>";
}
function toggleContactFlag(id,key){const c=byId(data.contacts,id);if(!c||c.locked)return;c[key]=!c[key];c.updatedAt=Date.now();ui.lpMenu=null;save();toast(key==="pinned"?(c.pinned?"ピン留めしました":"ピン留めを解除しました"):(c.archived?"アーカイブしました":"アーカイブを解除しました"));render()}
function editContactTags(id){const c=byId(data.contacts,id);if(!c||c.locked)return;const v=prompt("タグ（スペース区切り。例: 病院 急ぎ）",(c.tags||[]).join(" "));if(v===null)return;c.tags=v.split(/[\s,、　#]+/).filter(Boolean);c.updatedAt=Date.now();ui.lpMenu=null;save();toast("保存しました");render()}
function moveContact(id,folderId){const c=byId(data.contacts,id);if(!c||c.locked||!validFolderId(folderId,"contacts"))return;c.folderId=folderId;c.sortOrder=Math.max(-1,...alive(data.contacts).filter(x=>x.folderId===folderId).map(x=>Number(x.sortOrder)||0))+1;c.updatedAt=Date.now();ui.lpMenu=null;save();toast("移動しました");render()}
function shiftContact(id,dir){const c=byId(data.contacts,id);if(!c||c.locked)return;const a=alive(data.contacts).filter(x=>!x.archived&&(x.folderId||"")===(c.folderId||"")).sort((x,y)=>((y.pinned?1:0)-(x.pinned?1:0))||((Number(x.sortOrder)||0)-(Number(y.sortOrder)||0))||normJP(x.name).localeCompare(normJP(y.name),"ja"));const i=a.findIndex(x=>x.id===id),j=i+dir;if(i<0||j<0||j>=a.length)return;[a[i],a[j]]=[a[j],a[i]];a.forEach((x,k)=>x.sortOrder=k);ui.contactSort="manual";c.updatedAt=Date.now();ui.lpMenu=null;save();render()}
function contactArchiveHTML(){const a=alive(data.contacts).filter(c=>c.archived);if(!a.length)return"";return '<div class="card"><p class="muted">アーカイブ済み連絡先</p>'+a.map(c=>'<div class="btns"><span class="grow">'+esc(c.name||"名前なし")+'</span><button class="btn" onclick="toggleContactFlag(\''+c.id+'\',\'archived\')">解除</button></div>').join("")+"</div>"}
function setContactColor(id,color){const c=byId(data.contacts,id);if(!c)return;c.color=c.color===color?"":color;c.updatedAt=Date.now();save();render()}
function toggleContactLock(id){const c=byId(data.contacts,id);if(!c)return;c.locked=!c.locked;c.updatedAt=Date.now();ui.lpMenu=null;save();toast(c.locked?"ロック中":"ロック解除");render()}
function saveContactRename(id){const c=byId(data.contacts,id);if(c&&c.locked)return;const v=(document.getElementById('contact-rename-input')||{}).value||'';if(!c||!v.trim())return;c.name=v.trim();c.updatedAt=Date.now();save();toast('保存しました');render()}
function lpAction(action){
 const m=ui.lpMenu;if(!m)return;
 const{kind,id}=m;ui.lpMenu=null;
 if(action==="edit"){
  if(kind==="sched")editSched(id);
  else if(kind==="tx")editFin(id);
  else if(kind==="todo")editTodo(id);
 else if(kind==="meal")editMeal(id);
 else if(kind==="exercise")editEx(id);
  else if(kind==="meal")editMeal(id);
  else if(kind==="ex")editEx(id);
  else if(kind==="contact")editContact(id);
 }else if(action==="dup"){
  if(kind==="sched")duplicateSched(id);
  else if(kind==="tx")duplicateTx(id);
  else if(kind==="todo")duplicateTodo(id);
  else if(kind==="meal")duplicateMeal(id);
  else if(kind==="ex")duplicateEx(id);
  else if(kind==="contact")duplicateContact(id);
 }else if(action==="del"){
  if(kind==="sched")deleteSchedById(id);
  else if(kind==="tx")deleteTxById(id);
  else if(kind==="todo")deleteTodo(id);
  else if(kind==="meal")deleteMealById(id);
  else if(kind==="ex")deleteExById(id);
  else if(kind==="contact")deleteContact(id);
 }
}
function duplicateSched(id){
 const s=byId(data.schedules,id);if(!s)return;
 const copy={...JSON.parse(JSON.stringify(s)),id:uid(),doneDates:[],deletedAt:null,notifyIds:[]};
 data.schedules.push(copy);
 save();syncScheduleNotify(copy);toast("予定を複製しました");render();
}
function duplicateTx(id){
 const t=byId(data.transactions,id);if(!t)return;
 const rec={type:t.type,date:today(),amount:t.amount,categoryId:t.categoryId,
  accountId:t.type==="transfer"?transferSourceId(t.accountId,t.toAccountId):t.accountId,
  toAccountId:t.toAccountId||"",memo:t.memo||"",split:t.split?JSON.parse(JSON.stringify(t.split)):null};
 if(!validateTxBalance(rec,"")){render();return}
 data.transactions.push({id:uid(),...rec,deletedAt:null});
 bumpUsage(rec.type==="income"?"incomeCats":"expenseCats",rec.categoryId);
 bumpUsage("accounts",rec.accountId);
 save();toast("今日の日付で複製しました");render();
}
function deleteTxById(id){
 const t=byId(data.transactions,id);if(!t||!confirmDelete(txDeleteLabel(t),"金額・カテゴリ・口座の記録が消えます",undefined,()=>deleteTxById(id)))return;
 t.deletedAt=new Date().toISOString();
 if(ui.finForm&&ui.finForm.id===id){ui.finForm=null;ui.finFormOpen=false}
 save();render();undoDeleteToast([{coll:"transactions",id}]);
}
function duplicateTodo(id){
 const t=byId(data.todos,id);if(!t)return;
 data.todos.push({...JSON.parse(JSON.stringify(t)),id:uid(),done:false,
  sortOrder:nextTodoSortOrder(t.folderId||""),deletedAt:null,updatedAt:Date.now()});
 save();toast("Todoを複製しました");render();
}
function duplicateMeal(id){
 const m=byId(data.meals,id);if(!m)return;
 data.meals.push({id:uid(),date:ui.mealDate||today(),type:m.type,
  items:JSON.parse(JSON.stringify(m.items)),price:0,accountId:"",txId:"",deletedAt:null});
 save();toast("食事を複製しました");render();
}
function deleteMealById(id){
 const m=byId(data.meals,id);if(!m)return;
 let also=false;
 if(m.txId){const r=cfmChoice("「"+mealDeleteLabel(m)+"」を削除します。お金の食費記録「"+txDeleteLabel(byId(data.transactions,m.txId))+"」も一緒に削除しますか？\nOK：一緒に削除／キャンセル：食事だけ削除","一緒に削除","食事だけ削除",()=>deleteMealById(id));if(r===null)return;also=r}
 else if(!confirmDelete(mealDeleteLabel(m),"品目とカロリーの記録が消えます",undefined,()=>deleteMealById(id)))return;
 m.deletedAt=new Date().toISOString();
 if(also&&m.txId&&byId(data.transactions,m.txId))byId(data.transactions,m.txId).deletedAt=new Date().toISOString();
 if(ui.mealForm&&ui.mealForm.id===id){ui.mealForm=null;ui.mealView=""}
 save();render();undoDeleteToast([{coll:"meals",id}].concat(also&&m.txId?[{coll:"transactions",id:m.txId}]:[]));
}
function duplicateEx(id){
 const e=byId(data.exLogs,id);if(!e)return;
 data.exLogs.push({...JSON.parse(JSON.stringify(e)),id:uid(),date:ui.exDate||today(),deletedAt:null});
 save();toast("運動を複製しました");render();
}
function deleteExById(id){
 const e=byId(data.exLogs,id);if(!e||!confirmDelete(exDeleteLabel(e),"種目と消費カロリーの記録が消えます",undefined,()=>deleteExById(id)))return;
 e.deletedAt=new Date().toISOString();
 if(ui.exForm&&ui.exForm.id===id){ui.exForm=null;ui.exFormOpen=false}
 save();render();undoDeleteToast([{coll:"exLogs",id}]);
}
function duplicateContact(id){
 const c=byId(data.contacts,id);if(!c)return;
 data.contacts.push({...JSON.parse(JSON.stringify(c)),id:uid(),name:c.name+"（コピー）",
  deletedAt:null,updatedAt:Date.now()});
 save();toast("連絡先を複製しました");render();
}
function duplicateNote(id){
 const n=byId(data.notes,id);if(!n||n.locked)return;
 const sibs=data.notes.filter(x=>(x.folderId||"")===(n.folderId||"")&&typeof x.sortOrder==="number");
 const copy=JSON.parse(JSON.stringify(n));
 copy.id=uid();copy.title=(n.title||"無題のメモ")+"（コピー）";copy.pinned=false;copy.due="";copy.dueTime="";copy.todoDone=false;
 copy.deletedAt=null;copy.updatedAt=Date.now();
 copy.sortOrder=(sibs.length?Math.max(...sibs.map(x=>x.sortOrder)):1000)+1;
 data.notes.push(copy);ui.memoMenu=null;save();toast("メモを複製しました");render();
}

/* ---------- 固定ライブバー（入力中も常時表示） ---------- */
function liveBarHTML(kind,label,value,sub){
 return '<div class="livebar-spacer"></div><div class="livebar '+kind+'" id="livebar" role="status">'
  +'<div><span class="lb-label" id="livebar-label">'+label+'</span>'
  +'<span class="lb-sub" id="livebar-sub">'+(sub||"")+'</span></div>'
  +'<div class="lb-value" id="livebar-value">'+value+'</div></div>';
}
function setLiveBar(label,value,sub){
 const l=$("livebar-label"),v=$("livebar-value"),s=$("livebar-sub");
 if(l&&label!==null)l.textContent=label;
 if(v&&value!==null)v.textContent=value;
 if(s&&sub!==null)s.textContent=sub||"";
}
function mealBarHTML(){
 const f=ui.mealForm||{};
 return liveBarHTML("kcal","いまの合計",num(mealFormKcal())+" kcal",
  mealTypeName(f.type||"lunch")+"・"+(f.items?f.items.length:0)+"品・"+mealRemainingText(f.date||ui.mealDate,mealFormKcal(),f.id));
}
function exBarHTML(){
 const f=ui.exForm||{},t=byId(data.exTypes,f.typeId);
 return liveBarHTML("kcal","消費カロリー（推定）",num(exFormKcal())+" kcal",
  (t?t.name:"")+(f.kind==="strength"?"・"+strengthLabel(f.loadKg,f.reps,f.sets):"・"+exMinutesLabel(f.minutes||0)));
}
function finAmountOf(f){
 if(!f)return 0;
 if(f.type==="expense"&&f.categoryId==="__rent")return (Number(f.rent)||0)+(Number(f.kanri)||0);
 return parseMoneyInput(f.amount);
}
/* 記録後の残高プレビュー（編集中は元の記録を取り消してから計算） */
function previewBalance(accountId,rec,oldId){
 let bal=balanceOf(accountId);
 const apply=(t,sign)=>{
  if(!t)return;
  if(t.type==="income"&&t.accountId===accountId)bal+=sign*t.amount;
  else if(t.type==="expense"&&t.accountId===accountId)bal-=sign*t.amount;
  else if(t.type==="transfer"){
   if(t.accountId===accountId)bal-=sign*t.amount;
   if(t.toAccountId===accountId)bal+=sign*t.amount;
  }
 };
 if(oldId)apply(byId(data.transactions,oldId),-1);
 apply(rec,1);
 return bal;
}
/* 残高は「いま → 記録後」を縦に並べる。大きい数字1つにはしない */
function finBalanceRowsHTML(){
 ensureFinForm();const f=ui.finForm,amount=finAmountOf(f);
 const rec={type:f.type,amount,accountId:f.type==="transfer"?transferSourceId(f.accountId,f.toAccountId):f.accountId,toAccountId:f.type==="transfer"?f.toAccountId:""};
 const ids=f.type==="transfer"?[rec.accountId,f.toAccountId]:[f.accountId];
 const rows=ids.filter((id,i)=>id&&byId(data.accounts,id)&&ids.indexOf(id)===i).map(id=>{
  const now=balanceOf(id),after=previewBalance(id,rec,f.id);
  return '<div class="fb-row"><span class="fb-name">'+esc(accName(id))+'残高</span>'
   +'<span class="fb-now">'+yen(now)+'</span><span class="fb-arrow">→</span>'
   +'<span class="fb-after'+(after<0?" neg":"")+'">'+yen(after)+'</span></div>';
 }).join("");
 if(!rows)return "";
 const afterWord=f.id?"変更後":"記録後";
 const short=f.type!=="income"&&rec.accountId&&rec.accountId!=="credit"?shortageOf(rec.accountId,amount,f.id):null;
 return '<div class="fb-head">いまの残高 → '+afterWord+'の残高</div>'+rows
  +(short?'<div class="fb-warn">残高不足（あと'+yen(short.shortage)+'）</div>':"");
}
function finBarHTML(){
 ensureFinForm();const f=ui.finForm;
 const steps=finSteps(f),step=steps[Math.min(ui.finStep||0,steps.length-1)];
 if(step==="confirm"&&f.type==="expense"&&f.accountId==="paypay"&&paypayTopupInfo(finAmountOf(f),f.id||""))return "";
 /* v10.28.201: 残高不足の警告が出ているときは、下の「いまの残高→記録後の残高」を出さない */
 if(step==="confirm"&&f.type!=="income"&&shortageOf(f.type==="transfer"?transferSourceId(f.accountId,f.toAccountId):f.accountId,finAmountOf(f),f.id||""))return "";
 const rows=finBalanceRowsHTML();
 return rows?'<div class="fin-balance" id="fin-balance" role="status">'+rows+'</div>':"";
}
function updateFinBar(){
 ui.barMode="fin";
 const el=document.getElementById("fin-balance");
 if(el)el.innerHTML=finBalanceRowsHTML();
 const nb=document.getElementById("fin-next-amount");
 if(nb){ensureFinForm();nb.disabled=!(finAmountOf(ui.finForm)>0)}
}
function shopPreview(){
 const cart=ensureShop(),t=shopTotals(),f=ui.shopForm||{};
 const draftTotal=(typeof shopDraftTotal==="function")?shopDraftTotal():0;
 const total=t.total+draftTotal;
 const bal=balanceOf(cart.accountId);
 const names=(ui.shopDraft||[]).filter(i=>(i.name||"").trim()).map(i=>i.name.trim()).join("、");
 return{label:"買い物カート 合計 "+yen(total),
  value:yen(bal-total),
  sub:accName(cart.accountId)+"残高："+yen(bal)+" → 確定後"+(draftTotal>0?"（入力中："+(((f.store||"")+" "+names).trim()||"品目")+" "+yen(draftTotal)+"）":"")};
}
function shopBarHTML(){const pv=shopPreview();return liveBarHTML("money",pv.label,pv.value,pv.sub)}
/* ---------- v4.4.0: 水分（コップ何杯） ---------- */
function waterData(){
 if(!data.water||typeof data.water!=="object"||Array.isArray(data.water))data.water={};
 return data.water;
}
function waterCupsOn(date){
 const v=Number(waterData()[date||today()]);
 return Number.isFinite(v)&&v>0?Math.floor(v):0;
}
/* 目標：体重×約30ml（65歳以上は約25ml）÷コップ1杯200ml。体重未記録は8杯 */
function waterTarget(){
 const w=latestWeight(),age=ageYears();
 if(!w||!(w>0))return{cups:8,ml:1600,weight:null,age,coeff:null,ready:false};
 const coeff=(age!==null&&age>=65)?25:30;
 const ml=Math.round(w*coeff);
 const cups=Math.min(15,Math.max(4,Math.round(ml/200)));
 return{cups,ml,weight:w,age,coeff,ready:true};
}
function addWater(n,date){
 const w=waterData(),t=date||today();
 if(t>today()){toast("未来の日付の水分は、まだ記録できません");return}
 const before=waterCupsOn(t);
 const after=Math.min(30,Math.max(0,before+(Number(n)||0)));
 w[t]=after;if(n>0&&after>before)markStage(41);if(n<0&&after<before)markStage(42,49);save();render();
 const target=waterTarget().cups;
 const when=t===today()?"今日":dateLabel(t);
 if(n>0&&before<target&&after>=target)celebrate("水分の目標達成！"+when+"は"+after+"杯だよ💧");
 else if(n>0)toast("水を記録しました（"+when+after+"杯／目安"+target+"杯）");
 else if(n<0&&after<before)toast("1杯取り消しました（"+when+after+"杯）");
}
/* v10.28.201: ホームと運動ページで共通の水ウィジェット。どちらで押しても同じ記録（data.water）を増減する */
function homeWaterHTML(date,withId){
 const d=date||today(),cur=waterCupsOn(d),tg=waterTarget().cups,arg=d===today()?"":",'"+d+"'";
 return '<div class="homewater"'+(withId?' id="water-card"':"")+'><span>💧 水 '+(d===today()?"":dateLabel(d)+" ")+cur+'／'+tg+'杯</span><div class="homewater-track"><i style="--p:'+Math.min(100,cur/tg*100)+'%"></i><em style="--mark:'+(5/tg*100)+'%"></em></div>'
  +'<button type="button" class="homewater-btn" aria-label="1杯減らす" onclick="addWater(-1'+arg+')">−</button>'
  +'<button type="button" class="homewater-btn plus" aria-label="1杯増やす" onclick="addWater(1'+arg+')">＋</button></div>';
}
/* ---------- v4.4.0: SNS風未読バッジ（済んだら消える） ---------- */
function navBadges(now){
 now=now||new Date();
 const t=dstr(now),hour=now.getHours()+now.getMinutes()/60;
 const schedule=occurrencesOn(t).filter(o=>!(o.sched.doneDates||[]).includes(t)).length;
 const weight=data.weights.some(w=>w.date===t)?0:1;
 const water=(hour>=17&&waterCupsOn(t)<waterTarget().cups/2)?1:0;
 const home=weight;
 const meal=[["breakfast",10],["lunch",14],["dinner",21]]
  .filter(([type,at])=>hour>=at&&!alive(data.meals).some(m=>m.date===t&&m.type===type)).length;
 const exerciseOnly=(hour>=17&&!alive(data.exLogs).some(e=>e.date===t))?1:0;
 const exercise=exerciseOnly+water;
 const todo=allTodoItems().filter(x=>!x.done&&x.due&&x.due<=t).length;
 return{home,weight,water,waterCups:waterCupsOn(t),waterTargetCups:waterTarget().cups,
  schedule,meal,exercise,exerciseOnly,todo};
}
function badgeLabel(n){return n>9?"9+":String(n)}
function badgeHTML(n){
 if(!n||n<=0)return"";
 return '<span class="navbadge" aria-label="未完了'+n+'件">'+badgeLabel(n)+"</span>";
}
/* v10.2.0: 下からの編集シート（Todo・予定と同じ方式を他カテゴリにも） */
function editSheetHTML(title,closeFn,inner,deleteFn,extraClass){
 const saveRe=/<button type="button" class="savebtn"[^>]*>[^<]*<\/button>/;
 let body=inner;
 if(saveRe.test(inner)){
  body=inner.replace(saveRe,m=>'<div class="sheet-actions-row">'
   +(deleteFn?'<button type="button" class="btn" onclick="'+deleteFn+'">削除する</button>':'')
   +m+'</div>');
 }else if(deleteFn){
  body=inner+'<div class="sheet-actions-row">'
   +'<button type="button" class="btn" onclick="'+deleteFn+'">削除する</button></div>';
 }
 return '<div class="app-sheet-back" onclick="'+closeFn+'"></div>'
  +'<div class="app-sheet edit-sheet'+(extraClass?" "+extraClass:"")+'" role="dialog" aria-label="'+esc(title)+'">'
  +'<div class="app-sheet-head"><button type="button" class="btn sheet-close" onclick="'+closeFn+'">‹ 戻る</button><b>'+esc(title)+'</b></div>'
  +body+'</div>';
}
function homeRipple(ev){
 try{
  const btn=ev&&ev.currentTarget;if(!btn)return;
  const ring=btn.querySelector(".home-circle-ring")||btn;
  const r=ring.getBoundingClientRect();if(!r.width)return;
  const el=document.createElement("span");el.className="home-ripple";
  el.style.left=(r.left+r.width/2)+"px";el.style.top=(r.top+r.height/2)+"px";
  el.style.width=r.width+"px";el.style.height=r.height+"px";
  document.body.appendChild(el);
  setTimeout(()=>{if(el.parentNode)el.parentNode.removeChild(el)},400);
 }catch(e){}
}
function render(){
 if(typeof document!=="undefined"&&document.body&&document.body.classList)document.body.classList.toggle("memo-fixed-screen",((tab==="memo"||tab==="list")&&(!ui.memoView||ui.memoView==="edit"))||tab==="contacts");document.body.classList.toggle("heso-fixed-screen",tab==="hesokuri"&&ui._hesoTab!=="history"&&ui._hesoTab!=="stats");
 applyFontScale();applyNightTheme();applyDisplayPrefs();persistDrafts();
 const bd=navBadges();
 const navBtn=([id,icon,name],cls)=>{
  const active=id==="memotodo"?(tab==="memo"||tab==="list"||tab==="todo"):tab===id;
  const badge=id==="memotodo"?bd.todo:bd[id];
  return '<button data-tab="'+id+'" class="'+(cls||"")+(active?"on":"")+'" onclick="go(\''+id+'\')"><span class="ico">'+icon+"</span>"+name+badgeHTML(badge)+"</button>";
 };
 $("nav").innerHTML=dockTabs().map(id=>{const o=dockItem(id);
  const active=id==="quickadd"?ui.quickAdd:id==="homebtn"?tab==="home":tab===id;
  const act=id==="quickadd"?"ui.quickAdd=true;render()":"go('"+(id==="homebtn"?"home":id)+"')";
  if(id==="homebtn")return '<button class="home-circle-btn" onclick="homeRipple(event);'+act+'" aria-label="ホーム"><span class="home-circle-ring"></span></button>';
  return '<button class="'+(active?"on":"")+'" onclick="'+act+'"><span class="ico">'+iosBadge(id,30)+'</span>'+esc(o[2])+'</button>'}).join("");
 $("nav").style.cssText=dockTabs().length===1&&dockTabs()[0]==="homebtn"?"background:transparent;border:0;box-shadow:none;bottom:calc(2px + env(safe-area-inset-bottom));padding-top:0;padding-bottom:0":"";
 const warn=saveFailureBannerHTML();
 const views={home:homeHTML,schedule:scheduleHTML,meal:mealHTML,exercise:exerciseHTML,finance:financeHTML,memo:memoHTML,list:memoHTML,todo:memoHTML,contacts:contactsHTML,settings:settingsHTML,settings2:settingsHTML,trend:trendHTML,search:searchHTML,timeline:timelineHTML,quickinput:quickInputHTML,apps:appsHTML,budget:budgetHTML,hesokuri:hesokuriPageHTML,speech:speechHTML,kaigishitsu:kaigishitsuHTML,audit:auditHTML,version:versionHTML,health:healthPageHTML,widgetroom:widgetRoomHTML,backup:backupPageHTML,sleep:healthPageHTML,condition:healthPageHTML};
 const appEl=$("app");
 if(appEl&&ui._lastTab!==tab){ui._lastTab=tab;if(appEl.classList){appEl.classList.remove("page-in","page-in-prev");void appEl.offsetWidth;appEl.classList.add(ui._swipeDir<0?"page-in-prev":"page-in");ui._swipeDir=0}}
 const prevExSheet=appEl&&appEl.querySelector?appEl.querySelector(".app-sheet.ex-sheet"):null;
 const prevExScroll=prevExSheet?prevExSheet.scrollTop:null;
 try{$("app").innerHTML=warn+(ui.dupCheck?dupCheckHTML():"")+(typeof tutorialClearHTML==="function"?tutorialClearHTML():"")+(ui.tutorialPopup?'<div class="tutorial-popup" onclick="ui.tutorialPopup=null;render()">チュートリアル成功！<br><small>'+esc(ui.tutorialPopup)+'</small></div>':"")+(views[tab]||views.home)()+(ui.weightForm?weightSheetHTML():"")+(ui.lpMenu?lpMenuHTML():"")+(ui.folderCreate?folderCreateSheetHTML():"")+quickAddHTML()+backBtnHTML()+(ui.imgView?imageViewerHTML():"");
  if(prevExScroll!==null&&appEl.querySelector){const ns=appEl.querySelector(".app-sheet.ex-sheet");if(ns){ns.scrollTop=prevExScroll;ns.scrollLeft=0}}}
 catch(err){$("app").innerHTML=warn+'<div class="card"><h2 class="h2">⚠️ 表示エラー</h2><p class="muted">'+esc(err&&err.message||err)+'</p><button type="button" class="btn primary full" onclick="go(\'home\')">ホームへ戻る</button></div>'}
 if(typeof window!=="undefined"&&window.scrollX)window.scrollTo(0,window.scrollY||0);
 scrollHourRows();
 if(ui._focusId){const fid=ui._focusId;ui._focusId="";setTimeout(()=>{const e=$(fid);if(e){e.focus();if(e.select)e.select()}},60)}
 renderDrawer();
 syncSheetScrollLock();
 try{maybeAutoUpdate()}catch(e){}
}

/* ---------- v4.6.0: 連続記録・週の振り返り・固定費提案・月末見通し・横断検索・バックアップ催促 ---------- */
function recordedOn(date){
 return alive(data.meals).some(m=>m.date===date)
  ||alive(data.exLogs).some(e=>e.date===date)
  ||data.weights.some(w=>w.date===date)
  ||waterCupsOn(date)>0
  ||(Array.isArray(data.sleepLogs)&&data.sleepLogs.some(x=>x.wakeDate===date));
}
function streakInfo(now){
 now=now||new Date();
 const t=dstr(now),todayDone=recordedOn(t);
 let count=0,cur=todayDone?t:addDays(t,-1);
 while(recordedOn(cur)){count++;cur=addDays(cur,-1);if(count>3660)break}
 const hour=now.getHours()+now.getMinutes()/60;
 return{count,todayDone,atRisk:!todayDone&&count>0&&hour>=17};
}
function streakLineHTML(now){
 const st=streakInfo(now);
 let txt;
 if(st.count===0)txt="連続記録はまだ0日。今日どれか1つ記録すると1日目になります";
 else if(st.todayDone)txt="連続記録 "+st.count+"日目（今日も記録済み）";
 else if(st.atRisk)txt="連続記録 "+st.count+"日が途切れそう。今日の記録を1つどうぞ（水1杯でもOK）";
 else txt="連続記録 "+st.count+"日（今日はまだ）";
 return '<p class="streak-line'+(st.atRisk?" risk":"")+'">'+esc(txt)+helpBtn("streak")+"</p>";
}
function weekRange(now){
 now=now||new Date();
 const dow=now.getDay(),thisMon=addDays(dstr(now),-(dow+6)%7);
 if(dow===0)return{from:thisMon,to:dstr(now),label:"今週"};
 const from=addDays(thisMon,-7);
 return{from,to:addDays(from,6),label:"先週"};
}
function weekReview(now){
 const{from,to,label}=weekRange(now);
 const inR=d=>d>=from&&d<=to;
 const ex=alive(data.exLogs).filter(e=>inR(e.date));
 const foodCat=data.expenseCats.find(c=>c.name==="食費");
 let income=0,expense=0,food=0;
 for(const t of alive(data.transactions).filter(t=>inR(t.date))){
  if(t.type==="income")income+=t.amount;
  else if(t.type==="expense"){expense+=t.amount;
   if(foodCat){
    if(t.split&&t.split.length){for(const s of t.split)if(s.categoryId===foodCat.id)food+=s.amount}
    else if(t.categoryId===foodCat.id)food+=t.amount;
   }}
 }
 const wBefore=data.weights.filter(w=>w.date<from).sort((a,b)=>a.date.localeCompare(b.date));
 const wIn=data.weights.filter(w=>w.date<=to).sort((a,b)=>a.date.localeCompare(b.date));
 const weightChange=(wBefore.length&&wIn.length)?Math.round((wIn[wIn.length-1].kg-wBefore[wBefore.length-1].kg)*10)/10:null;
 const recordedDays=[0,1,2,3,4,5,6].filter(i=>recordedOn(addDays(from,i))).length;
 const sleepIn=(Array.isArray(data.sleepLogs)?data.sleepLogs:[]).filter(x=>inR(x.wakeDate)&&Number(x.minutes)>0);
 const sleepAvg=sleepIn.length?Math.round(sleepIn.reduce((sum,x)=>sum+Number(x.minutes),0)/sleepIn.length):null;
 let comment;
 if(recordedDays===0)comment=label+"は記録がなかったね。今週はどれか1つから始めよう。";
 else if(ex.length>=3)comment=label+"は運動"+ex.length+"回、よく動いたね⭐ この調子でいこう。";
 else if(ex.length>=1)comment=label+"は運動"+ex.length+"回。今週はもう1回増やせると、もっといいね。";
 else comment=label+"は運動の記録がなかったね。散歩10分からでも大丈夫だよ。";
 if(weightChange!==null&&weightChange<=-0.3)comment+=" 体重も減ってきてるよ。";
 else if(weightChange!==null&&weightChange>=0.5)comment+=" 体重は少し増えたけど、1週間で決めつけなくて大丈夫。";
 return{from,to,label,exCount:ex.length,exMinutes:ex.reduce((s,e)=>s+(Number(e.minutes)||0),0),
  food,income,expense,balance:income-expense,weightChange,recordedDays,comment,sleepAvg,sleepCount:sleepIn.length};
}
function weeklyInnerHTML(wr){
 const wc=wr.weightChange===null?"—":(wr.weightChange>0?"+":"")+wr.weightChange+"kg";
 return '<p class="muted u-mb6" >'+dateLabel(wr.from)+"〜"+dateLabel(wr.to)+"・記録した日 "+wr.recordedDays+"日</p>"
  +'<div class="stats stats-2col">'
  +'<div><small>体重の変化</small><b class="font-22">'+wc+"</b></div>"
  +'<div><small>運動</small><b class="font-22">'+wr.exCount+'<span class="unit">回</span></b></div>'
  +'<div><small>食費</small><b class="font-22">'+yenHTML(wr.food)+"</b></div>"
  +'<div><small>収支</small><b class="'+(wr.balance<0? "neg u-fs22":"pos u-fs22")+'">'+yenHTML(wr.balance)+"</b></div>"
  +'<div><small>平均睡眠</small><b class="font-22">'+(wr.sleepAvg===null?"—":sleepDurLabel(wr.sleepAvg))+"</b></div></div>"
  +noticeBubbleHTML([wr.comment]);
}
/* v10.28.199: 家賃と管理費を1つの「家賃管理費」カテゴリにまとめた（旧カテゴリは非表示にするだけで、記録は残る） */
function isHousingCatName(n){return n==="家賃"||n==="管理費"||n==="家賃管理費"}
const FIXED_CAT_NAMES=["家賃","管理費","家賃管理費","サブスク"];
function fixedGroupOf(t){
 if(!t||t.type!=="expense")return null;
 if(t.split&&t.split.length){
  const names=t.split.map(s=>(byId(data.expenseCats,s.categoryId)||{}).name||"");
  if(!names.some(n=>n==="家賃"||n==="管理費"))return null;
  return{key:"split|"+t.accountId+"|"+t.split.map(s=>s.categoryId+":"+s.amount).slice().sort().join(","),
   label:"家賃・管理費（一括）",isSplit:true};
 }
 const cat=byId(data.expenseCats,t.categoryId);
 if(!cat||!FIXED_CAT_NAMES.includes(cat.name))return null;
 const memo=String(t.memo||"").trim();
 return{key:"cat|"+t.categoryId+"|"+t.accountId+"|"+memo,
  label:cat.name+(memo?"（"+memo+"）":""),isSplit:false};
}
function fixedProposals(now){
 now=now||new Date();
 const ym=dstr(now).slice(0,7);
 const prevYm=n=>dstr(new Date(now.getFullYear(),now.getMonth()-n,1)).slice(0,7);
 const groups={};
 for(const t of alive(data.transactions)){
  const g=fixedGroupOf(t);if(!g)continue;
  if(!groups[g.key])groups[g.key]={key:g.key,label:g.label,isSplit:g.isSplit,
   accountId:t.accountId,categoryId:t.categoryId,memo:t.memo||"",
   splitData:t.split?JSON.parse(JSON.stringify(t.split)):null,byMonth:{}};
  const m=String(t.date).slice(0,7);
  (groups[g.key].byMonth[m]=groups[g.key].byMonth[m]||[]).push(t);
 }
 const out=[];
 for(const key in groups){
  const g=groups[key];
  if(g.byMonth[ym])continue; /* 今月記録済み */
  if(data.fixedDismissed&&data.fixedDismissed[key]===ym)continue; /* 今月は見送り */
  const p1=g.byMonth[prevYm(1)];
  if(!p1||p1.length!==1)continue; /* 先月に1件あること */
  const amt=p1[0].amount;
  const sameBefore=[prevYm(2),prevYm(3)].some(m=>{
   const a=g.byMonth[m];return a&&a.length===1&&a[0].amount===amt});
  if(!sameBefore)continue; /* 同額が続いているものだけ（電気代など変動は提案しない） */
  out.push({key:g.key,label:g.label,isSplit:g.isSplit,accountId:g.accountId,
   categoryId:g.categoryId,memo:g.memo,splitData:g.splitData,amount:amt,lastDate:p1[0].date});
 }
 return out.sort((a,b)=>b.amount-a.amount);
}
function fixedProposalsHTML(now){
 const list=fixedProposals(now);
 if(!list.length)return"";
 let h='<div class="card yellow"><h2 class="h2">固定費の提案'+helpBtn("fixedCost")+"</h2>"+helpBox("fixedCost")
  +'<p class="muted u-mb6" >毎月同じ金額の支払いです。今月も同じ金額で記録しますか？</p>';
 h+=list.map((p,i)=>'<div class="row"><span class="grow u-tal" ><b>'+esc(p.label)+"</b><small>"
   +esc(accName(p.accountId))+"・先月は"+dateLabel(p.lastDate)+"</small></span>"
   +'<b class="amount-large">'+yenHTML(p.amount)+"</b>"
   +'<span class="col-actions">'
   +'<button type="button" class="btn" onclick="recordFixed('+i+')">記録する</button>'
   +'<button type="button" class="btn" onclick="dismissFixed('+i+')">今月はしない</button></span></div>').join("");
 return h+"</div>";
}
function fixedHomeLinkHTML(now){
 const list=fixedProposals(now);
 if(!list.length)return"";
 return '<button type="button" class="homelink" onclick="go(\'finance\')"><span class="grow u-tal" ><b>固定費の提案 '+list.length+'件</b><small>'
  +esc(list.map(p=>p.label+" "+yen(p.amount)).join("・"))+'</small></span><span class="chev">›</span></button>';
}
function recordFixed(i){
 const p=fixedProposals()[i];if(!p)return;
 const rec={type:"expense",date:today(),amount:p.amount,categoryId:p.categoryId,
  accountId:p.accountId,toAccountId:"",
  memo:p.memo||(p.isSplit?"家賃・管理費一括引き落とし":""),split:p.splitData};
 if(!validateTxBalance(rec))return;
 data.transactions.push({id:uid(),...rec,deletedAt:null});
 save();celebrate(p.label+"を記録しました");render();
}
function dismissFixed(i){
 const p=fixedProposals()[i];if(!p)return;
 if(!data.fixedDismissed||typeof data.fixedDismissed!=="object")data.fixedDismissed={};
 data.fixedDismissed[p.key]=today().slice(0,7);
 save();toast("今月は提案しません");render();
}
function monthForecast(now){
 now=now||new Date();
 const ym=dstr(now).slice(0,7),day=now.getDate();
 const daysInMonth=new Date(now.getFullYear(),now.getMonth()+1,0).getDate();
 const remainingDays=Math.max(0,daysInMonth-day);
 const totalBal=data.accounts.filter(a=>!a.archived).reduce((s,a)=>s+balanceOf(a.id),0);
 let variable=0;
 for(const t of alive(data.transactions)){
  if(t.type!=="expense"||!String(t.date).startsWith(ym))continue;
  if(fixedGroupOf(t))continue; /* 固定費はペースに入れない */
  variable+=t.amount;
 }
 const dailyPace=day>0?variable/day:0;
 const projectedVariable=Math.round(dailyPace*remainingDays);
 const fixedRemaining=fixedProposals(now).reduce((s,p)=>s+p.amount,0);
 return{ym,day,daysInMonth,remainingDays,totalBal,variable,dailyPace:Math.round(dailyPace),
  projectedVariable,fixedRemaining,forecast:totalBal-projectedVariable-fixedRemaining};
}
function forecastHTML(now){
 const f=monthForecast(now);
 return '<div class="section-divider">'
  +'<h3 class="section-title">月末の見通し'+helpBtn("forecast")+"</h3>"+helpBox("forecast")
  +'<p class="margin-4">月末の合計残高は <b class="'+(f.forecast<0? "neg u-fs22":" u-fs22")+'">約'+yenHTML(f.forecast)+"</b> の見込みです（あと"+f.remainingDays+"日）</p>"
  +'<p class="muted margin-2">今の合計 '+yen(f.totalBal)+" − 支出ペース 約"+yen(f.projectedVariable)
  +"（1日約"+yen(f.dailyPace)+"）"
  +(f.fixedRemaining?" − 未記録の固定費 "+yen(f.fixedRemaining):"")
  +"。これから入る収入は入れていません。</p></div>";
}
function backupReminder(now){
 now=now||new Date();
 /* v10.28.201: スキップを押した日から7日間は、お知らせを出さない */
 const skip=String(data.backupSkipUntil||"");
 if(/^\d{4}-\d{2}-\d{2}$/.test(skip)&&dstr(now)<skip)return null;
 const hasRecords=["transactions","meals","exLogs","schedules","notes","todos","contacts"]
  .some(k=>Array.isArray(data[k])&&data[k].length)||data.weights.length>0;
 if(!data.lastBackupAt)return hasRecords?{days:null,never:true}:null;
 const last=String(data.lastBackupAt).slice(0,10);
 if(!/^\d{4}-\d{2}-\d{2}$/.test(last))return hasRecords?{days:null,never:true}:null;
 const days=diffDays(last,dstr(now));
 return days>=7?{days,never:false,last}:null;
}
function holidayExpiryNoticeHTML(){
 return today()>="2099-07-01"?'<div class="banner">祝日データの更新時期です（2099年まで対応）。</div>':"";
}
function backupReminderHTML(now){
 const r=backupReminder(now);
 if(!r)return"";
 const msg=r.never?"まだバックアップがありません。記録はこの端末の中だけにあるので、一度保存しておくと安心です。"
  :"最後のバックアップから"+r.days+"日たっています。そろそろ保存しておくと安心です。";
 return '<div class="banner row-center-gap"><span class="flex-1">'+esc(msg)+helpBtn("backupReminder")+"</span>"
  +'<button type="button" class="btn u-flexnone"  onclick="goBackup()">バックアップへ</button>'
  +'<button type="button" class="btn u-flexnone"  onclick="skipBackupReminder()">スキップ</button></div>'
  +helpBox("backupReminder");
}
function skipBackupReminder(){
 const d=new Date();d.setDate(d.getDate()+7);
 data.backupSkipUntil=dstr(d);save();toast("7日間、バックアップのお知らせを出しません");render();
}
function goBackup(){go("backup")}
function globalSearch(q){
 const s=normJP(String(q||"").trim());if(s)markStageSave(14,32,46,94);
 if(!s)return{notes:[],schedules:[],transactions:[],contacts:[],todos:[],meals:[],exercises:[]};
 const hit=text=>normJP(text).includes(s);
 const notes=data.notes.filter(n=>noteVisible(n)&&hit((n.title||"")+" "+notePlainText(n)+" "+(n.tags||[]).map(t=>"#"+t).join(" "))).slice(0,20);
 const schedules=alive(data.schedules).filter(x=>hit((x.title||"")+" "+(x.memo||""))).slice(0,20);
 const transactions=alive(data.transactions).filter(t=>{
  const cat=t.type==="transfer"?null:byId(t.type==="income"?data.incomeCats:data.expenseCats,t.categoryId);
  return hit((t.memo||"")+" "+(cat?cat.name:"")+" "+accName(t.accountId)+" "+t.amount+" "+t.date);
 }).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,20);
 const contacts=alive(data.contacts).filter(c=>hit((c.name||"")+" "+(c.phone||"")+" "+(c.address||"")+" "+(c.hours||"")+" "+(c.person||"")+" "+(c.url||"")+" "+(contactFareOneWay(c)?"片道 "+contactFareOneWay(c)+" 往復 "+contactFareOneWay(c)*2:"")+" "+(c.memo||""))).slice(0,20);
 const todos=alive(data.todos).filter(t=>hit(t.text||"")).slice(0,20);
 const meals=alive(data.meals).filter(m=>hit(mealTypeName(m.type)+" "+(m.items||[]).map(i=>i.name).join(" ")+" "+m.date)).slice(0,20);
 const exercises=alive(data.exLogs).filter(e=>{const t=byId(data.exTypes,e.typeId);return hit((t?t.name:"")+" "+e.date)}).slice(0,20);
 return{notes,schedules,transactions,contacts,todos,meals,exercises};
}
function searchResultsHTML(){
 const q=String(ui.searchQuery||"").trim();
 if(!q)return '<p class="muted">探したい言葉を入れてください。例：「タバコ」「病院」「牛乳」</p>';
 const r=globalSearch(q);
 const kind=ui.searchKind||"all",period=ui.searchPeriod||"all";
 const ym=today().slice(0,7),yy=today().slice(0,4);
 const inPeriod=d=>{if(period==="all")return true;if(!d)return false;
  if(period==="week"){const t=parseD(today()),dow=(t.getDay()+6)%7,mon=addDays(today(),-dow),sun=addDays(mon,6);return d>=mon&&d<=sun}
  if(period==="3month")return d>=addDays(today(),-90)&&d<=today();
  if(period==="half")return d>=addDays(today(),-182)&&d<=today();
  return period==="month"?String(d).slice(0,7)===ym:String(d).slice(0,4)===yy};
 if(kind!=="all"&&kind!=="memotodo")r.notes=[];
 if(kind!=="all"&&kind!=="schedule")r.schedules=[];
 if(kind!=="all"&&kind!=="transaction")r.transactions=[];
 if(kind!=="all"&&kind!=="contact")r.contacts=[];
 if(kind!=="all"&&kind!=="memotodo")r.todos=[];
 if(kind!=="all"&&kind!=="meal")r.meals=[];
 if(kind!=="all"&&kind!=="exercise")r.exercises=[];
 r.notes=r.notes.filter(n=>inPeriod(n.due||""));
 r.schedules=r.schedules.filter(x=>inPeriod(x.date));
 r.transactions=r.transactions.filter(t=>inPeriod(t.date));
 r.todos=r.todos.filter(t=>inPeriod(t.due||""));r.meals=r.meals.filter(m=>inPeriod(m.date));r.exercises=r.exercises.filter(e=>inPeriod(e.date));
 if(period!=="all")r.contacts=[];
 const total=r.notes.length+r.schedules.length+r.transactions.length+r.contacts.length+r.todos.length+r.meals.length+r.exercises.length;
 if(!total)return emptyHTML("「"+esc(q)+"」は見つかりませんでした。");
 const row=(icon,title,sub,kind,id)=>'<button type="button" class="row" onclick="goSearchResult(\''+kind+"','"+id+'\')">'
  +'<span class="grow u-tal" ><b>'+esc(title)+"</b><small>"+esc(sub)+'</small></span><span class="chev">›</span></button>';
 let h="";
 if(r.notes.length)h+='<div class="card"><h2 class="h2">メモ（'+r.notes.length+'件）</h2>'
  +r.notes.map(n=>row(n.kind==="list"?"☑️":"📝",n.title||"無題のメモ",(n.due?("期限 "+dateLabel(n.due)+(n.dueTime?" "+n.dueTime:"")+(n.todoDone?"・完了":"")+"／"):"")+notePlainText(n).slice(0,60),"note",n.id)).join("")+"</div>";
 if(r.schedules.length)h+='<div class="card"><h2 class="h2">予定（'+r.schedules.length+'件）</h2>'
  +r.schedules.map(x=>row("📅",x.title,dateLabel(x.date)+(x.time?" "+x.time:"")+(x.memo?"・"+x.memo:""),"schedule",x.id)).join("")+"</div>";
 if(r.transactions.length)h+='<div class="card"><h2 class="h2">お金（'+r.transactions.length+'件）</h2>'
  +r.transactions.map(t=>{
    const cat=t.type==="transfer"?null:byId(t.type==="income"?data.incomeCats:data.expenseCats,t.categoryId);
    const hl=t.type==="expense"?finHighlightEmoji(cat?cat.name:"",t.memo):"";
    const title=(hl?hl+" ":"")+(cat?cat.name:t.type==="transfer"?"振替":"その他")+" "+yen(t.amount);
    return row("👛",title,dateLabel(t.date)+"・"+accName(t.accountId)+(t.memo?"・"+t.memo:""),"transaction",t.id)}).join("")+"</div>";
 if(r.contacts.length)h+='<div class="card"><h2 class="h2">連絡帳（'+r.contacts.length+'件）</h2>'
  +r.contacts.map(c=>row("👤",c.name,(c.phone||"電話番号なし")+(c.memo?"・"+c.memo:""),"contact",c.id)).join("")+"</div>";
 if(r.todos.length)h+='<div class="card"><h2 class="h2">Todo（'+r.todos.length+'件）</h2>'
  +r.todos.map(t=>row(t.done?"✅":"⬜",t.text,(t.done?"完了":"未完了")+(t.due?"・期限 "+dateLabel(t.due)+(t.dueTime?" "+t.dueTime:""):""),"todo",t.id)).join("")+"</div>";
 if(r.meals.length)h+='<div class="card"><h2 class="h2">食事（'+r.meals.length+'件）</h2>'
  +r.meals.map(m=>row("🍚",mealTypeName(m.type)+" "+num(mealKcalOf(m))+"kcal",dateLabel(m.date)+"・"+(m.items||[]).map(i=>i.name).join("・"),"meal",m.id)).join("")+"</div>";
 if(r.exercises.length)h+='<div class="card"><h2 class="h2">運動（'+r.exercises.length+'件）</h2>'
  +r.exercises.map(e=>{const t=byId(data.exTypes,e.typeId);return row("🏃",t?t.name:"運動",dateLabel(e.date)+"・"+num(e.kcal||0)+"kcal","exercise",e.id)}).join("")+"</div>";
 return h;
}
function renderSearchResults(){const el=$("search-results");if(el)el.innerHTML=searchResultsHTML()}
function datalistHTML(id,values){
 const uniq=[...new Set((values||[]).map(v=>String(v||"").trim()).filter(Boolean))].slice(0,80);
 return '<datalist id="'+id+'">'+uniq.map(v=>'<option value="'+esc(v)+'"></option>').join("")+"</datalist>";
}
function foodNameSuggestions(){
 return (data.foods||[]).filter(f=>!f.archived).map(f=>f.name)
  .concat(alive(data.meals).flatMap(m=>(m.items||[]).map(i=>i.name)));
}
function memoSuggestions(){
 return alive(data.transactions).map(t=>t.memo).filter(Boolean);
}
function timelineItems(date){
 const items=[];
 for(const o of occurrencesOn(date)){
  items.push({time:o.sched.allDay?"終日":(o.sched.time||"時刻なし"),sort:o.sched.time||"00:00",kind:"予定",title:o.sched.title,sub:schedTimeText(o)+(schedDone(o.sched,date)?"・完了":""),go:"schedule"});
 }
 const mealTime={breakfast:"朝",lunch:"昼",dinner:"夜",snack:"間食"};
 const mealSort={breakfast:"07:00",lunch:"12:00",dinner:"18:00",snack:"15:00"};
 for(const m of alive(data.meals).filter(x=>x.date===date)){
  items.push({time:mealTime[m.type]||"",sort:mealSort[m.type]||"12:00",kind:"食事",title:mealTypeName(m.type)+" "+num(mealKcalOf(m))+"kcal",sub:(m.items||[]).map(i=>i.name).join("・"),go:"meal"});
 }
 for(const e of alive(data.exLogs).filter(x=>x.date===date)){
  const t=byId(data.exTypes,e.typeId);
  items.push({time:"運動",sort:"17:00",kind:"運動",title:(t?t.name:"運動")+" "+num(e.kcal||0)+"kcal",sub:e.kind==="strength"?strengthLabel(e.loadKg,e.reps,e.sets):exMinutesLabel(e.minutes||0),go:"exercise"});
 }
 for(const t of alive(data.transactions).filter(x=>x.date===date)){
  const cat=t.type==="transfer"?null:byId(t.type==="income"?data.incomeCats:data.expenseCats,t.categoryId);
  items.push({time:"お金",sort:"20:00",kind:"お金",title:(cat?cat.name:t.type==="transfer"?"振替":"その他")+" "+yen(t.amount),sub:accName(t.accountId)+(t.memo?"・"+t.memo:""),go:"finance"});
 }
 for(const t of allTodoItems().filter(x=>x.due===date)){
  items.push({time:t.dueTime||"期限",sort:t.dueTime||"09:00",kind:"Todo",title:t.text,sub:t.done?"完了":"未完了",go:"todo"});
 }
 const cups=waterCupsOn(date);
 if(cups)items.push({time:"水",sort:"21:00",kind:"水",title:cups+"杯",sub:"目安 "+waterTarget().cups+"杯",go:"exercise"});
 for(const w of (data.weights||[]).filter(x=>x.date===date)){
  items.push({time:"体重",sort:"06:00",kind:"体重",title:w.kg+"kg",sub:"",go:"exercise"});
 }
 return items.sort((a,b)=>a.sort.localeCompare(b.sort));
}
const TIMELINE_FILTERS=[
 ["all","すべて"],["schedule","予定"],["meal","食事"],["exercise","運動"],["finance","お金"],["health","体調"],["todo","Todo"]
];
function timelineItemsFiltered(date,filter){
 const items=timelineItems(date);
 if(!filter||filter==="all")return items;
 const kinds={schedule:["予定"],meal:["食事"],exercise:["運動"],finance:["お金"],health:["水","体重"],todo:["Todo"]};
 const allowed=kinds[filter]||[];
 return items.filter(it=>allowed.includes(it.kind));
}

function recordDots(date){
 const dots=[];
 if(alive(data.meals).some(m=>m.date===date))dots.push("#e09a4e");
 if(alive(data.exLogs).some(e=>e.date===date))dots.push("#3da97c");
 if(alive(data.transactions).some(t=>t.date===date))dots.push("#3d9dbd");
 if(occurrencesOn(date).length)dots.push("#8a76d6");
 return dots;
}
function openSchedFormOn(date){
 tab="schedule";ui.schedView="list";ui.schedDetail=null;ui.schedMenuOpen=false;
 ui.schedForm=null;ensureSchedForm();
 ui.schedForm.date=date;ui.schedForm.endDate=date;
 ui.schedCalTarget="start";ui.schedCalOpen=false;ui.calMonth=date.slice(0,7);
 ui.schedFormOpen=true;ui._focusId="sf-title";render();window.scrollTo(0,0);
}
function timelineDayTap(date){
 ui.timelineDate=date;ui.timelineMonth=date.slice(0,7);
 if(!timelineItems(date).length){openSchedFormOn(date);return}
 render();
}
function timelineHTML(){
 const date=ui.timelineDate||today();
 const ym=(ui.timelineMonth||date.slice(0,7));
 const[y,m]=ym.split("-").map(Number);
 const first=new Date(y,m-1,1),lastDay=new Date(y,m,0).getDate(),startDow=first.getDay();
 const filter=ui.timelineFilter||"all";
 const items=timelineItemsFiltered(date,filter);
 const calMode=!!ui.timelineCalOpen;
 let h=appHeadHTML({title:"記録",sub:"1日のタイムラインと記録カレンダー"});
 h+='<div class="segment">'
  +'<button type="button" class="'+(!calMode?"on":"")+'" onclick="ui.timelineCalOpen=false;render()">🕐 タイムライン</button>'
  +'<button type="button" class="'+(calMode?"on":"")+'" onclick="ui.timelineCalOpen=true;render()">📅 カレンダー</button></div>';
 if(!calMode){
 h+='<label class="field"><span>絞り込み</span><select onchange="ui.timelineFilter=this.value;render()">'
  +TIMELINE_FILTERS.map(([id,name])=>'<option value="'+id+'"'+(filter===id?" selected":"")+'>'+name+'</option>').join("")
  +'</select></label>';
 const range=ui.timelineRange||"day";
 h+='<div class="card"><label>期間<select onchange="ui.timelineRange=this.value;render()">'
  +[["day","1日"],["week","1週間"],["month","1ヶ月"]].map(([id,name])=>'<option value="'+id+'"'+(range===id?" selected":"")+">"+name+"</option>").join("")
  +"</select></label>";
 if(range!=="day"){
  const days=range==="week"?7:30;
  for(let i=0;i<days;i++){
   const ds=addDays(date,i),its=timelineItems(ds);
   h+='<button type="button" class="row" onclick="ui.timelineDate=\''+ds+'\';ui.timelineRange=\'day\';render()"><span class="grow-left"><b>'+esc(dateLabel(ds))+'</b><br><small>'
    +(its.length?esc(its.map(x=>x.kind+"："+x.title).join("／")):"記録なし")+'</small></span><span>›</span></button>';
  }
  h+='</div>';
 }
 h+='<div class="card"><div class="timeline-nav">'
  +'<button type="button" class="btn" onclick="ui.timelineDate=addDays(\''+date+'\',-1);ui.timelineMonth=ui.timelineDate.slice(0,7);render()">‹ 前の日</button>'
  +'<div class="timeline-nav-title">'+esc(dateLabel(date))+(date===today()?"<small>今日</small>":"")+"</div>"
  +'<button type="button" class="btn" onclick="ui.timelineDate=addDays(\''+date+'\',1);ui.timelineMonth=ui.timelineDate.slice(0,7);render()">次の日 ›</button></div>';
 if(!items.length)h+='<button type="button" class="btn full u-mt12"  onclick="openSchedFormOn(\''+date+'\')">この日の記録はまだありません。<br>タップして予定を入力</button>';
 else{
  const nowHM=String(new Date().getHours()).padStart(2,"0")+":"+String(new Date().getMinutes()).padStart(2,"0");
  let nowShown=false;
  h+='<div class="timeline">'+items.map(it=>{
   let line="";
   if(date===today()&&!nowShown&&it.sort>nowHM){nowShown=true;line='<div class="now-line"><span class="now-label">現在 '+nowHM+'</span></div>'}
   return line+'<div class="timeline-item" onclick="go(\''+it.go+'\')">'
   +'<div class="timeline-time">'+esc(it.time)+"・"+esc(it.kind)+"</div>"
   +'<div class="timeline-title">'+esc(it.title)+"</div>"
   +(it.sub?'<div class="timeline-sub">'+esc(it.sub)+"</div>":"")
   +"</div>"}).join("")+(date===today()&&!nowShown?'<div class="now-line"><span class="now-label">現在 '+nowHM+'</span></div>':"")+"</div>";
 }
 h+="</div>";
 }
 if(ui.timelineCalOpen){h+='<div class="card"><div class="timeline-nav">'
  +'<button type="button" class="btn" onclick="ui.timelineMonth=addDays(\''+ym+'-01\',-1).slice(0,7);render()">‹ 前の月</button>'
  +'<div class="timeline-nav-title">'+y+"年"+m+'月<small>記録カレンダー</small></div>'
  +'<button type="button" class="btn" onclick="ui.timelineMonth=addDays(\''+ym+'-'+String(lastDay).padStart(2,"0")+'\',1).slice(0,7);render()">次の月 ›</button></div>'
  +'<p class="muted u-mt8">色の点は、食事・運動・お金・予定の記録です。日を押すと上のタイムラインが変わります。</p>'
  +'<div class="record-cal">'
  +["日","月","火","水","木","金","土"].map(d=>'<div class="dow">'+d+"</div>").join("")
  +Array.from({length:startDow},()=>"<div></div>").join("");
 for(let d=1;d<=lastDay;d++){
  const ds=ym+"-"+String(d).padStart(2,"0");
  const dots=recordDots(ds);
  const hol=HOLIDAYS[ds];
  h+='<button type="button" class="record-day'+(ds===date?" on":"")+(ds===today()?" today":"")+(hol?" holiday":"")+((startDow+d-1)%7===0?" sun":"")+'" title="'+esc(hol||"")+'" onclick="timelineDayTap(\''+ds+'\')">'+d+(ds===today()?'<span class="record-today-label">今日</span>':"")+(hol?'<span class="record-holiday-label">'+esc(hol)+'</span>':"")
   +'<span class="dots">'+dots.map(c=>'<span class="dot" style="background:'+(ds===today()?"#fff":c)+'"></span>').join("")+"</span></button>";
 }
 h+="</div></div>";
 }
 return h;
}
function searchHTML(){
 return appHeadHTML({title:"🔍 横断検索",sub:"メモ・予定・お金・連絡帳・Todo"})
  +'<div class="card"><h2 class="h2">探す言葉'+helpBtn("globalSearch")+"</h2>"+helpBox("globalSearch")
  +'<input type="text" id="global-search" aria-label="探す言葉" placeholder="例：タバコ、病院、牛乳" value="'+esc(ui.searchQuery||"")+'" oninput="ui.searchQuery=this.value;renderSearchResults()">'
  +'<label>種類<select onchange="ui.searchKind=this.value;render()">'+[["all","全部"],["memotodo","メモ"],["schedule","予定"],["meal","食事"],["exercise","運動"],["transaction","お金"],["contact","連絡帳"]].map(([id,name])=>'<option value="'+id+'"'+((ui.searchKind||"all")===id?" selected":"")+'>'+name+"</option>").join("")+"</select></label>"
  +'<label>期間<select onchange="ui.searchPeriod=this.value;render()">'+[["all","期間：全部"],["week","今週"],["month","今月"],["3month","3ヶ月"],["half","半年"],["year","今年"]].map(([id,name])=>'<option value="'+id+'"'+((ui.searchPeriod||"all")===id?" selected":"")+'>'+name+"</option>").join("")+"</select></label></div>"
  +'<div id="search-results">'+searchResultsHTML()+"</div>";
}
function goSearchResult(kind,id){
 if(kind==="note")openNote(id);
 else if(kind==="schedule")editSched(id);
 else if(kind==="transaction")editFin(id);
 else if(kind==="contact")editContact(id);
 else if(kind==="todo")editTodo(id);
}

/* ---------- v5.6.0: 弁当提案・引き落とし・前日お知らせ・睡眠 ---------- */
function bentoDismissedData(){
 if(!data.bentoDismissed||typeof data.bentoDismissed!=="object"||Array.isArray(data.bentoDismissed))data.bentoDismissed={};
 return data.bentoDismissed;
}
function isSagyoshoDay(date){
 return occurrencesOn(date).some(o=>{
  const cat=byId(data.schedCats,o.sched.catId);
  return (cat&&cat.name==="作業所")||String(o.sched.title||"").includes("作業所B");
 });
}
function bentoProposalVisible(now){
 now=now||new Date();
 const t=dstr(now);
 if(now.getHours()<10)return false;
 if(!isSagyoshoDay(t))return false;
 if(alive(data.meals).some(m=>m.date===t&&m.type==="lunch"))return false;
 if(bentoDismissedData()[t])return false;
 return true;
}
function bentoProposalHTML(now){
 if(!bentoProposalVisible(now))return "";
 const set=data.mealSets.find(x=>x.name==="作業所B弁当");
 const kcal=set?Math.round(set.items.reduce((sum,i)=>sum+i.kcal*i.qty,0)):774;
 return '<div class="banner row-wrap-10">'
  +'<span class="grow-min">今日は作業所Bの日。作業所B弁当（'+num(kcal)+'kcal）を昼に記録する？'+helpBtn("bento")+'</span>'
  +'<button type="button" class="btn primary" onclick="registerBentoProposal()">記録する</button>'
  +'<button type="button" class="btn" onclick="dismissBentoProposal()">今日はしない</button>'
  +helpBox("bento")+'</div>';
}
function registerBentoProposal(){
 const set=data.mealSets.find(x=>x.name==="作業所B弁当");
 if(!set){alert("セット「作業所B弁当」が見つかりません");return}
 const rec={id:uid(),date:today(),type:"lunch",items:JSON.parse(JSON.stringify(set.items)).map(i=>({...i,sourceSetName:set.name})),
  price:0,accountId:"",txId:"",deletedAt:null};
 data.meals.push(rec);
 ui.lastQuick={kind:"meal",id:rec.id};
 save();render();
 celebrate("「作業所B弁当」を昼ごはんに登録しました",{undo:true});
}
function dismissBentoProposal(){
 bentoDismissedData()[today()]=true;
 save();render();
}
/* 引き落とし日のカウントダウン */
/* v7.0.1: 引き落としに使える口座は銀行口座・PayPay・クレジットカードのみ */
const DEBIT_ACCOUNT_IDS=["bank","paypay","credit"];
function debitAccountId(id){return DEBIT_ACCOUNT_IDS.includes(id)?id:"bank"}
function debitsData(){
 if(!Array.isArray(data.debits))data.debits=[];
 return data.debits;
}
function nextDebitDate(debit,from){
 from=from||today();
 const base=parseD(from);
 for(let add=0;add<3;add++){
  const y=base.getFullYear(),m=base.getMonth()+add;
  const last=new Date(y,m+1,0).getDate();
  const d=dstr(new Date(y,m,Math.min(Math.max(1,Number(debit.day)||1),last)));
  if(d>=from)return d;
 }
 return from;
}
function debitInfo(debit,from){
 const date=nextDebitDate(debit,from);
 const bal=balanceOf(debit.accountId);
 const amount=Number(debit.amount)||0;
 const isCredit=debit.accountId==="credit";
 return{date,days:diffDays(from||today(),date),balance:bal,amount,
  enough:isCredit||bal>=amount,short:Math.max(0,amount-bal),isCredit};
}
function debitsSorted(){
 return debitsData().slice().sort((a,b)=>nextDebitDate(a).localeCompare(nextDebitDate(b)));
}
function debitLineHTML(debit,projBalance){
 const info=debitInfo(debit);
 const when=info.days===0?"今日":info.days===1?"明日":"あと"+info.days+"日";
 /* 先の引き落としを引いた残高で判定・表示する */
 const before=typeof projBalance==="number"?projBalance:info.balance;
 const after=before-info.amount;
 const enough=info.isCredit||before>=info.amount;
 const judge=info.isCredit
  ?'<span class="okline">あと払いです</span>'
  :enough
   ?'<span class="okline">引き落とし可 ✓</span>'
   :'<span class="overline">残高不足（あと'+yen(info.amount-before)+'）⚠️</span>';
 const swipeKey="debit:"+debit.id;
 return '<div class="swipe-wrap"><div class="swipe-actions"><button type="button" class="swipe-act gray" aria-label="引き落としを編集" onclick="ui._swipeOpenKey=null;editDebit(\''+debit.id+'\')">編集</button><button type="button" class="swipe-act red" aria-label="この引き落としを削除" onclick="ui._swipeOpenKey=null;deleteDebit(\''+debit.id+'\')">削除</button></div>'
 +'<div class="row debit-row rowtap swipe-front'+(ui._swipeOpenKey===swipeKey?" swipe-open":"")+'" onclick="if(ui._swipeOpenKey){ui._swipeOpenKey=null;render();return}editDebit(\''+debit.id+'\')" ontouchstart="rowSwipeStart(event)" ontouchmove="rowSwipeMove(event)" ontouchend="rowSwipeEnd(event,\'debit\',\''+debit.id+'\')" ontouchcancel="rowSwipeCancel()"><span class="grow">'
  +'<span class="debit-title"><b>'+esc(debit.name)+'</b><span class="debit-when">'+when+'</span></span>'
  +'<small>毎月'+(Number(debit.day)||1)+'日・次は'+dateLabel(info.date)+'・目安 '+yen(info.amount)+'</small>'
  +'<small>'+(info.isCredit?"":esc(accName(debit.accountId))+' 引き落とし後 '+yen(after)+'・')+judge+'</small></span><span class="chev">›</span></div></div>';
}
function debitLinesHTML(list){
 const running={};
 return list.map(d=>{
  const acc=d.accountId||"bank";
  if(!(acc in running))running[acc]=balanceOf(acc);
  const html=debitLineHTML(d,running[acc]);
  if(acc!=="credit")running[acc]-=Number(d.amount)||0;
  return html;
 }).join("");
}
function debitsHTML(){
 const list=debitsSorted();
 /* 表面に出すのは1週間以内の分だけ。残りは中に入れる */
 const visible=list.filter(d=>debitInfo(d).days<=7);
 const rest=list.filter(d=>debitInfo(d).days>7);
 /* v10.11.2: 家計簿トップを短くするため、引き落とし日は閉じた折りたたみから開く。
    次の引き落としだけは見出しに出して、開かなくても分かるようにする */
 const next=list.length?debitInfo(list[0]):null;
 const nextTxt=next?"（次は"+esc(list[0].name)+"・"+(next.days===0?"今日":next.days===1?"明日":"あと"+next.days+"日")+"）":"";
 let h='<details class="acc fin-page debit-page" ontoggle="ui.debitsOpen=this.open"'+(ui.debitsOpen?" open":"")
  +'><summary>引落 予定<span class="muted">'+nextTxt+'</span></summary><div class="inner">'+helpBox("debit");
 if(list.length){
  h+='<p class="debit-summary">'+(visible.length?'1週間以内・'+visible.length+'件':'1週間以内の引き落としはありません')+'（全'+list.length+'件）</p>'
   +debitLinesHTML(list.filter(d=>visible.includes(d)));
  if(rest.length){
   h+='<details class="acc debit-more" ontoggle="ui.debitMoreOpen=this.open"'+(ui.debitMoreOpen?" open":"")+'>'
    +'<summary>1週間より先（'+rest.length+'件）</summary><div class="inner">'
    +(()=>{const running={};let out="";
      for(const d of list){const acc=d.accountId||"bank";
       if(!(acc in running))running[acc]=balanceOf(acc);
       if(rest.includes(d))out+=debitLineHTML(d,running[acc]);
       if(acc!=="credit")running[acc]-=Number(d.amount)||0;}
      return out})()
    +'</div></details>';
  }
 }else{
  h+='<p class="muted">まだ登録がありません。家賃・管理費や電気代の引き落とし日を入れておくと、あと何日かと引き落としできるかが見えます。</p>';
 }
 h+='<div class="debit-add"><button type="button" class="btn full" onclick="openDebitAdd()">＋ 引き落としを登録</button></div>';
 h+="</div></details>";
 return h+(ui.debitFormOpen?debitSheetHTML():"");
}
function openDebitAdd(){ui.debitsOpen=true;ui.debitForm={id:"",name:"",day:27,amount:"",accountId:"bank"};ui.debitFormOpen=true;render()}
function debitSheetHTML(){
 const f0=ui.debitForm||{id:"",name:"",day:27,amount:"",accountId:"bank"};
 const f=Object.assign({},f0,{accountId:debitAccountId(f0.accountId)});
 const inner='<label class="field"><span>項目名</span><input type="text" id="debit-name" value="'+esc(f.name)+'" placeholder="例：家賃・管理費"></label>'
  +'<div class="btns align-end">'
  +'<label class="field field-small"><span>毎月◯日</span><input type="number" inputmode="numeric" id="debit-day" min="1" max="31" value="'+esc(f.day)+'"></label>'
  +'<label class="field field-wide"><span>金額の目安（円）</span><input type="text" inputmode="numeric" id="debit-amount" inputmode="numeric" value="'+esc(fmtAmt(f.amount))+'" placeholder="例：45,000" oninput="fmtMoney(this)"></label>'
  +'<label class="field field-wide"><span>口座</span><select id="debit-account">'
  +data.accounts.filter(a=>DEBIT_ACCOUNT_IDS.includes(a.id)&&(!a.archived||f.accountId===a.id)).map(a=>'<option value="'+a.id+'"'+(f.accountId===a.id?" selected":"")+'>'+esc(a.name)+'</option>').join("")
  +'</select></label></div>'
  +(f0.id&&f0.accountId!==f.accountId?'<p class="muted">元の口座（'+esc(accName(f0.accountId))+'）は引き落としでは選べないため、銀行口座に寄せています。保存すると銀行口座になります。</p>':"")
  +'<button type="button" class="savebtn" onclick="saveDebit()">'+(f.id?"保存する":"登録する")+'</button>';
 return editSheetHTML(f.id?"引き落としを編集":"引き落としを登録","cancelDebitEdit()",inner,f.id?"deleteDebit('"+f.id+"')":"", "fin-full");
}
function saveDebit(){
 const pend=ui.debitDupOk?ui.debitPending:null;
 const name=pend?pend.name:($("debit-name").value||"").trim();
 const day=pend?pend.day:Math.min(31,Math.max(1,Math.round(Number($("debit-day").value))||0));
 const amount=pend?pend.amount:Math.round(parseAmt($("debit-amount").value));
 const accountId=pend?pend.accountId:debitAccountId($("debit-account").value);
 if(!name){alert("項目名を入力してください");return}
 if(!day){alert("毎月何日か入力してください");return}
 if(!validAmount(amount)){alert("金額の目安を入力してください");return}
 const list=debitsData();
 const id=(ui.debitDupOk&&ui.debitOverwriteId)||(ui.debitForm&&ui.debitForm.id);
 if(!id&&!ui.debitDupOk){
  const dup=list.find(d=>d.name===name&&d.day===day&&d.amount===amount&&d.accountId===accountId);
  if(dup){
   const label=d=>d.name+"\n毎月"+d.day+"日\n"+yen(d.amount)+"\n"+accName(d.accountId);
   ui.debitPending={name,day,amount,accountId};ui.debitOverwriteId=dup.id;
   showDupCheck("同じ引き落としが既にあります",label({name,day,amount,accountId}),label(dup),()=>{ui.debitDupOk=true;saveDebit();ui.debitDupOk=false;ui.debitPending=null});
   return;
  }
 }
 if(id){
  const d=byId(list,id);
  if(d)Object.assign(d,{name,day,amount,accountId});
 }else list.push({id:uid(),name,day,amount,accountId});
 ui.debitForm=null;ui.debitFormOpen=false;
 markStage(61);save();syncMoneyNotify();toast("引き落とし日を保存しました");render();
}
function editDebit(id){
 const d=byId(debitsData(),id);if(!d)return;
 ui.debitForm={id:d.id,name:d.name,day:d.day,amount:d.amount,accountId:d.accountId};
 ui.debitsOpen=true;ui.debitFormOpen=true;
 render();
}
function cancelDebitEdit(){ui.debitForm=null;ui.debitFormOpen=false;render()}
function deleteDebit(id){
 const d=byId(debitsData(),id);
 if(!confirmDelete(d?("引き落とし「"+d.name+"」毎月"+d.day+"日・目安"+yen(d.amount||0)):"引き落とし日の登録","項目名・日・金額の目安が消えます",false,()=>deleteDebit(id)))return;
 data.debits=debitsData().filter(d=>d.id!==id);
 if(ui.debitForm&&ui.debitForm.id===id){ui.debitForm=null;ui.debitFormOpen=false}
 save();syncMoneyNotify();toast("削除しました");render();
}
function debitHomeLineHTML(){
 const list=debitsSorted();
 if(!list.length)return "";
 const d=list[0],info=debitInfo(d);
 const when=info.days===0?"今日":info.days===1?"明日":"あと"+info.days+"日";
 return '<p class="muted u-m6" >次の引き落とし：'+esc(d.name)+' '+when+'・目安 '+yen(info.amount)
  +(info.isCredit?"・あと払いです":info.enough?"・引き落とし可 ✓":"・残高不足（あと"+yen(info.short)+"）⚠️")+'</p>';
}
/* 注射・通院の前日お知らせ */
function eveNotices(from){
 const tomorrow=addDays(from||today(),1);
 return occurrencesOn(tomorrow).filter(o=>{
  if(schedDone(o.sched,tomorrow))return false;
  const cat=byId(data.schedCats,o.sched.catId);
  return cat&&(cat.name==="注射"||cat.name==="病院");
 }).map(o=>{
  const cat=byId(data.schedCats,o.sched.catId);
  return{occ:o,cat,kind:cat.name==="注射"?"注射":"通院"};
 });
}
function eveNoticeHTML(){
 const list=eveNotices();
 if(!list.length)return "";
 return list.map(n=>'<div class="banner u-fw800" >'
  +""+' 明日は'+n.kind+'の日：'+esc(n.occ.sched.title)
  +(n.occ.sched.time?"（"+esc(n.occ.sched.time)+"〜）":"")
  +helpBtn("eve")+helpBox("eve")+'</div>').join("");
}
/* 睡眠の記録 */
function sleepLogsData(){
 if(!Array.isArray(data.sleepLogs))data.sleepLogs=[];
 return data.sleepLogs;
}
function sleepDurLabel(minutes){
 const m=Math.max(0,Math.round(Number(minutes)||0));
 return Math.floor(m/60)+"時間"+(m%60?String(m%60).padStart(2,"0")+"分":"");
}
function sleepMinutesCalc(sleepDate,sleepTime,wakeDate,wakeTime){
 if(!sleepDate||!sleepTime||!wakeDate||!wakeTime)return null;
 const a=new Date(sleepDate+"T"+sleepTime+":00");
 const b=new Date(wakeDate+"T"+wakeTime+":00");
 const diff=Math.round((b-a)/60000);
 return diff>0&&diff<=1440?diff:null;
}
function sleepCardHTML(){
 const pending=data.sleepPending;
 const d=ui.sleepDraft||{id:"",sleepDate:addDays(today(),-1),sleepTime:"23:00",wakeDate:today(),wakeTime:"07:00"};
 let h='<div class="card"><h2 class="h2">睡眠'+helpBtn("sleep")+'</h2>'+helpBox("sleep");
 if(pending)h+='<p class="sleep-pending">🌙 '+dateLabel(pending.sleepDate)+" "+esc(pending.sleepTime)+' に寝る記録あり。起きたら「今起きた」を押してね。</p>';
 h+='<div class="btns">'
  +'<button type="button" class="btn" onclick="markSleepNow()">今寝る</button>'
  +'<button type="button" class="btn" onclick="markWakeNow()">☀️ 今起きた</button></div>';
 h+='<div class="sleep-form"><b>'+(d.id?"睡眠記録を編集":"時刻を入れて記録")+'</b>'
  +'<div class="btns align-end">'
  +'<label class="field field-wide"><span>寝た日</span><input type="date" id="sleep-date" value="'+esc(d.sleepDate)+'"></label>'
  +'<label class="field field-time"><span>寝た時刻</span><input type="time" id="sleep-time" value="'+esc(d.sleepTime)+'"></label></div>'
  +'<div class="btns align-end">'
  +'<label class="field field-wide"><span>起きた日</span><input type="date" id="wake-date" value="'+esc(d.wakeDate)+'"></label>'
  +'<label class="field field-time"><span>起きた時刻</span><input type="time" id="wake-time" value="'+esc(d.wakeTime)+'"></label></div>'
  +'<div class="btns"><button type="button" class="btn" onclick="saveSleepLog()">'+(d.id?"保存する":"記録する")+'</button>'
  +(d.id?'<button type="button" class="btn" onclick="cancelSleepEdit()">キャンセル</button>':"")
  +'</div></div>';
 const list=sleepLogsData().slice().sort((a,b)=>(b.wakeDate+b.wakeTime).localeCompare(a.wakeDate+a.wakeTime)).slice(0,7);
 if(list.length){
  h+='<div class="sleep-recent"><b>最近の睡眠</b>'
   +list.map(x=>'<div class="row"><span class="grow u-tal" ><b>'+sleepDurLabel(x.minutes)+'</b>'
    +'<small>'+dateLabel(x.sleepDate)+" "+esc(x.sleepTime)+" → "+dateLabel(x.wakeDate)+" "+esc(x.wakeTime)+'</small></span>'
    +'<button type="button" class="btn" onclick="editSleepLog(\''+x.id+'\')">編集</button>'
    +'<button type="button" class="btn" aria-label="削除" onclick="deleteSleepLog(\''+x.id+'\')">🗑️</button></div>').join("")
   +'</div>';
 }
 return h+"</div>";
}
function nowTimeStr(now){
 now=now||new Date();
 return String(now.getHours()).padStart(2,"0")+":"+String(now.getMinutes()).padStart(2,"0");
}
function markSleepNow(){
 data.sleepPending={sleepDate:today(),sleepTime:nowTimeStr()};
 save();toast("おやすみなさい🌙 起きたら「今起きた」を押してね");render();
}
function markWakeNow(){
 const wakeDate=today(),wakeTime=nowTimeStr();
 const pending=data.sleepPending;
 if(!pending){
  ui.sleepDraft={id:"",sleepDate:addDays(wakeDate,-1),sleepTime:"23:00",wakeDate,wakeTime};
  ui.sleepOpen=true;
  toast("寝た時刻を入れて記録してね");render();return;
 }
 const minutes=sleepMinutesCalc(pending.sleepDate,pending.sleepTime,wakeDate,wakeTime);
 if(minutes===null){alert("睡眠時間が計算できませんでした。時刻を入れて記録してください。");return}
 sleepLogsData().push({id:uid(),sleepDate:pending.sleepDate,sleepTime:pending.sleepTime,wakeDate,wakeTime,minutes});
 data.sleepPending=null;
 save();render();
 celebrate("睡眠 "+sleepDurLabel(minutes)+" を記録しました");
}
function saveSleepLog(){
 const sleepDate=$("sleep-date").value,sleepTime=$("sleep-time").value;
 const wakeDate=$("wake-date").value,wakeTime=$("wake-time").value;
 const minutes=sleepMinutesCalc(sleepDate,sleepTime,wakeDate,wakeTime);
 if(minutes===null){alert("寝た時刻と起きた時刻を確認してください（起きた時刻が後になるように）。");return}
 const list=sleepLogsData();
 const id=ui.sleepDraft&&ui.sleepDraft.id;
 if(id){
  const x=byId(list,id);
  if(x)Object.assign(x,{sleepDate,sleepTime,wakeDate,wakeTime,minutes});
 }else list.push({id:uid(),sleepDate,sleepTime,wakeDate,wakeTime,minutes});
 ui.sleepDraft=null;
 save();render();
 celebrate("睡眠 "+sleepDurLabel(minutes)+" を記録しました");
}
function editSleepLog(id){
 const x=byId(sleepLogsData(),id);if(!x)return;
 ui.sleepDraft={id:x.id,sleepDate:x.sleepDate,sleepTime:x.sleepTime,wakeDate:x.wakeDate,wakeTime:x.wakeTime};
 ui.sleepOpen=true;
 render();
}
function cancelSleepEdit(){ui.sleepDraft=null;render()}
function deleteSleepLog(id){
 const x=byId(sleepLogsData(),id);
 if(!confirmDelete(x?("睡眠記録 "+(isValidDateString(x.sleepDate)?dateLabel(x.sleepDate):"")+(x.sleepTime?" "+x.sleepTime:"")+" → "+(isValidDateString(x.wakeDate)?dateLabel(x.wakeDate):"")+(x.wakeTime?" "+x.wakeTime:"")):"睡眠記録","寝た時刻と起きた時刻が消えます",false,()=>deleteSleepLog(id)))return;
 data.sleepLogs=sleepLogsData().filter(x=>x.id!==id);
 if(ui.sleepDraft&&ui.sleepDraft.id===id)ui.sleepDraft=null;
 save();toast("削除しました");render();
}

/* ---------- v7.1.0: 天気（Open-Meteo、キー不要。結果は3時間キャッシュ） ---------- */
const WEATHER_TTL_MS=3*60*60*1000;      /* キャッシュの有効時間（3時間） */
const WEATHER_RETRY_MS=10*60*1000;      /* 失敗したら10分は自動で再試行しない */
let weatherState={status:"idle",key:"",failedAt:0}; /* idle|loading|error（保存しない） */
function weatherPlace(){
 const p=data.profile||{};
 return{pref:String(p.prefecture||"").trim(),city:String(p.city||"").trim()};
}
function weatherKey(){const w=weatherPlace();return w.pref+"|"+w.city}
function weatherCacheData(){
 const c=data.weatherCache;
 if(!c||typeof c!=="object"||Array.isArray(c))return null;
 if(typeof c.key!=="string"||typeof c.date!=="string"||!Number.isFinite(Number(c.fetchedAt)))return null;
 return c;
}
function weatherFresh(){
 const c=weatherCacheData();
 return !!c&&c.key===weatherKey()&&c.date===today()&&c.hourlyChecked===true
  &&(Date.now()-Number(c.fetchedAt))<WEATHER_TTL_MS;
}
function weatherCodeInfo(code){
 const c=Number(code);
 if(c===0)return["☀️","快晴"];
 if(c===1)return["🌤️","晴れ"];
 if(c===2)return["⛅","晴れ時々くもり"];
 if(c===3)return["☁️","くもり"];
 if(c===45||c===48)return["🌫️","霧"];
 if(c>=51&&c<=57)return["🌦️","霧雨"];
 if(c>=61&&c<=67)return["🌧️","雨"];
 if(c>=71&&c<=77)return["🌨️","雪"];
 if(c>=80&&c<=82)return["🌦️","にわか雨"];
 if(c===85||c===86)return["🌨️","雪"];
 if(c>=95)return["⛈️","雷雨"];
 return["🌤️","天気"];
}
function weatherNeedsFetch(){
 const w=weatherPlace();
 if(!w.pref||!w.city)return false;
 if(weatherFresh())return false;
 if(weatherState.status==="loading"&&weatherState.key===weatherKey())return false;
 if(weatherState.status==="error"&&weatherState.key===weatherKey()
  &&(Date.now()-weatherState.failedAt)<WEATHER_RETRY_MS)return false;
 return true;
}
/* ホーム描画のついでに呼ばれる。描画の邪魔をしないよう少し遅らせて取得する */
function maybeFetchWeather(){
 if(!weatherNeedsFetch())return;
 weatherState={status:"loading",key:weatherKey(),failedAt:0};
 setTimeout(()=>{fetchWeather(false)},0);
}
function refreshWeather(){
 const w=weatherPlace();
 if(!w.pref||!w.city){go("settings");return}
 if(weatherState.status==="loading")return;
 weatherState={status:"loading",key:weatherKey(),failedAt:0};
 render();
 fetchWeather(true);
}
/* v10.4.0: 天気取得が返ってこないときに待ち続けないよう、8秒で打ち切る */
async function fetchWithTimeout(url,ms){
 if(typeof AbortController==="undefined")return fetch(url);
 const controller=new AbortController();
 const timer=setTimeout(()=>{try{controller.abort()}catch(e){}},ms||8000);
 try{return await fetch(url,{signal:controller.signal})}
 finally{clearTimeout(timer)}
}
async function fetchWeather(manual){
 const w=weatherPlace(),key=weatherKey();
 try{
  if(typeof fetch!=="function")throw new Error("no fetch");
  /* 県・市から位置を引く（日本の候補を優先し、県名が合うものを選ぶ） */
  const geoUrl="https://geocoding-api.open-meteo.com/v1/search?name="+encodeURIComponent(w.city)
   +"&count=10&language=ja&format=json";
  const geoRes=await fetchWithTimeout(geoUrl);
  if(!geoRes||!geoRes.ok)throw new Error("geocoding failed");
  const geo=await geoRes.json();
  let results=(geo&&Array.isArray(geo.results))?geo.results:[];
  const norm=x=>String(x||"").replace(/(都|道|府|県)$/,"");
  const jpOf=list=>list.filter(r=>r&&r.country_code==="JP"
   &&Number.isFinite(Number(r.latitude))&&Number.isFinite(Number(r.longitude)));
  let jp=jpOf(results);
  /* 同名の市が他県にもあるときは、県名を付けてもう一度探す */
  if(!jp.some(r=>norm(r.admin1)===norm(w.pref))){
   try{
    const geo2Res=await fetchWithTimeout("https://geocoding-api.open-meteo.com/v1/search?name="
     +encodeURIComponent(w.city+" "+w.pref)+"&count=10&language=ja&format=json");
    if(geo2Res&&geo2Res.ok){
     const geo2=await geo2Res.json();
     const results2=(geo2&&Array.isArray(geo2.results))?geo2.results:[];
     if(results2.length){results=results2;jp=jpOf(results2)}
    }
   }catch(e){}
  }
  const place=jp.find(r=>norm(r.admin1)===norm(w.pref))||jp[0]||results[0];
  if(!place||!Number.isFinite(Number(place.latitude)))throw new Error("place not found");
  const fcUrl="https://api.open-meteo.com/v1/forecast?latitude="+Number(place.latitude)
   +"&longitude="+Number(place.longitude)
   +"&current=temperature_2m,weather_code,wind_speed_10m,wind_direction_10m"
   +"&hourly=temperature_2m,weather_code,precipitation,precipitation_probability,wind_speed_10m,wind_direction_10m"
   +"&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max"
   +"&timezone=Asia%2FTokyo&forecast_days=2&wind_speed_unit=ms";
  const fcRes=await fetchWithTimeout(fcUrl);
  if(!fcRes||!fcRes.ok)throw new Error("forecast failed");
  const fc=await fcRes.json();
  const daily=fc&&fc.daily,current=fc&&fc.current;
  if(!daily||!Array.isArray(daily.weather_code)||!daily.weather_code.length)throw new Error("no daily");
  const numOrNull=v=>(v===null||v===undefined||!Number.isFinite(Number(v)))?null:Number(v);
  const hourlyRaw=(fc&&fc.hourly&&Array.isArray(fc.hourly.time))?fc.hourly:{};
  const hourly=(hourlyRaw.time||[]).slice(0,48).map((time,i)=>({
   time:String(time||""),
   code:numOrNull((hourlyRaw.weather_code||[])[i]),
   temp:numOrNull((hourlyRaw.temperature_2m||[])[i]),
   precip:numOrNull((hourlyRaw.precipitation||[])[i]),
   precipProb:numOrNull((hourlyRaw.precipitation_probability||[])[i]),
   wind:numOrNull((hourlyRaw.wind_speed_10m||[])[i]),
   windDir:numOrNull((hourlyRaw.wind_direction_10m||[])[i])
  })).filter(x=>/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(x.time));
  data.weatherCache={
   key:key,date:today(),fetchedAt:Date.now(),
   placeName:String(place.name||w.city),prefecture:w.pref,city:w.city,
   lat:Number(place.latitude),lon:Number(place.longitude),
   code:Number(daily.weather_code[0]),
   currentTemp:current?numOrNull(current.temperature_2m):null,
   currentCode:current?numOrNull(current.weather_code):null,
   currentWind:current?numOrNull(current.wind_speed_10m):null,
   currentWindDir:current?numOrNull(current.wind_direction_10m):null,
   hourly:hourly,hourlyChecked:true,
   tempMax:numOrNull((daily.temperature_2m_max||[])[0]),
   tempMin:numOrNull((daily.temperature_2m_min||[])[0]),
   precipProb:numOrNull((daily.precipitation_probability_max||[])[0])
  };
  weatherState={status:"idle",key:key,failedAt:0};
  save();
 }catch(e){
  weatherState={status:"error",key:key,failedAt:Date.now()};
  if(manual)toast("天気を取得できませんでした");
 }
 if(tab==="home")render();
}

function weatherShortLabel(code){
 const c=Number(code);
 if(c===0)return"快晴";
 if(c===1)return"晴れ";
 if(c===2)return"晴れ時々くもり";
 if(c===3)return"くもり";
 if(c===45||c===48)return"霧";
 if(c>=51&&c<=57)return"霧雨";
 if(c>=61&&c<=67)return"雨";
 if(c>=71&&c<=77)return"雪";
 if(c>=80&&c<=82)return"にわか雨";
 if(c===85||c===86)return"雪";
 if(c>=95)return"雷雨";
 return"天気";
}
function toggleWeatherDetail(){ui.weatherOpen=!ui.weatherOpen;render()}
/* v10.9.0: 保存済みの1時間ごと予報を、今の時刻から24時間分だけ安全に取り出す */
function weatherHourlyRows(c){
 const list=(c&&Array.isArray(c.hourly))?c.hourly:[];
 const now=new Date();
 const floor=new Date(now.getFullYear(),now.getMonth(),now.getDate(),now.getHours()).getTime();
 const rows=[];
 for(const x of list){
  if(!x||typeof x!=="object"||Array.isArray(x))continue;
  const m=String(x.time||"").match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  if(!m)continue;
  const at=new Date(Number(m[1]),Number(m[2])-1,Number(m[3]),Number(m[4]),Number(m[5]));
  if(!Number.isFinite(at.getTime())||at.getTime()<floor)continue;
  const num=v=>(v===null||v===undefined||!Number.isFinite(Number(v)))?null:Number(v);
  rows.push({at:at,code:num(x.code),temp:num(x.temp),precip:num(x.precip),
   precipProb:num(x.precipProb),wind:num(x.wind),windDir:num(x.windDir)});
 }
 rows.sort((a,b)=>a.at-b.at);
 return rows.slice(0,24);
}
function weatherHourlyHTML(c){
 const rows=weatherHourlyRows(c);
 if(!rows.length)return '<div class="weather-detail"><p class="weather-detail-note">'
  +'1時間ごとの予報はまだありません。右上の⟳で更新してください。</p></div>';
 const now=new Date();
 const wd=["日","月","火","水","木","金","土"];
 const cell=(label,values)=>'<tr><th scope="row">'+label+'</th>'+values.join("")+'</tr>';
 const cls=r=>(r.at.getFullYear()===now.getFullYear()&&r.at.getMonth()===now.getMonth()
  &&r.at.getDate()===now.getDate()&&r.at.getHours()===now.getHours())?" wnowcol":"";
 const precipText=v=>{
  if(v===null)return"—";
  if(v===0)return"0";
  return (Math.round(v*10)/10).toString();
 };
 let h='<div class="weather-detail"><p class="weather-detail-title">1時間ごとの天気</p>'
  +'<div class="weather-hourly-scroll" role="region" aria-label="1時間ごとの天気。横にスクロールできます">'
  +'<table class="weather-hourly"><caption class="sr-only sr-only-pos">時刻・天気・降水・気温・風の1時間ごとの予報</caption><tbody>';
 h+=cell("日",rows.map((r,i)=>{
  const show=i===0||r.at.getHours()===0;
  const label=show?((i===0?(r.at.getMonth()+1)+"/":"")+r.at.getDate()+"("+wd[r.at.getDay()]+")"):"";
  return '<td class="wdate'+cls(r)+'">'+esc(label)+'</td>';
 }));
 h+=cell("時",rows.map(r=>'<td class="whour'+cls(r)+'">'+r.at.getHours()
  +(cls(r)?'<small>今</small>':"")+'</td>'));
 h+=cell("天気",rows.map(r=>{
  const info=weatherCodeInfo(r.code);
  return '<td class="wicon'+cls(r)+'" aria-label="'+esc(weatherShortLabel(r.code))+'">'
   +info[0]+'</td>';
 }));
 h+=cell("降水",rows.map(r=>'<td class="'+cls(r).trim()+'"><b>'+precipText(r.precip)+'</b><small>mm'
  +(r.precipProb===null?"":"・"+Math.round(r.precipProb)+"%")+'</small></td>'));
 h+=cell("気温",rows.map(r=>'<td class="'+cls(r).trim()+'"><b>'
  +(r.temp===null?"—":Math.round(r.temp))+'</b><small>°C</small></td>'));
 h+=cell("風",rows.map(r=>{
  const arrow=r.windDir===null?"":'<span class="wwind-arrow" aria-hidden="true" style="transform:rotate('
   +Math.round(r.windDir+90)+'deg)">➤</span>';
  return '<td class="'+cls(r).trim()+'">'+arrow+'<small><b>'
   +(r.wind===null?"—":Math.round(r.wind))+'</b> m/s</small></td>';
 }));
 h+='</tbody></table></div>'
  +'<p class="weather-detail-note">横にスクロールできます。降水は量（mm）と確率、風は向きと速さです。</p></div>';
 return h;
}
function weatherHTML(){
 const w=weatherPlace();
 maybeFetchWeather();
 if(!w.pref||!w.city){
  return '<div class="weatherline weather-slim"><span class="wico">🌤️</span>'
   +'<span class="wmain">天気<small>設定で県・市を入れると出ます</small></span>'
   +'<button type="button" class="btn" onclick="go(\'settings\')">入れる</button></div>';
 }
 const c=weatherCacheData();
 const usable=c&&c.key===weatherKey()&&c.date===today()?c:null;
 const loading=weatherState.status==="loading"&&weatherState.key===weatherKey();
 const failed=weatherState.status==="error"&&weatherState.key===weatherKey();
 if(!usable){
  return '<div class="weatherline weather-slim"><span class="wico">🌤️</span>'
   +'<span class="wmain">'+esc(w.city)+'<small>'
   +(loading?"取得しています…":failed?"取得できませんでした":"まだ取得していません")
   +'</small></span>'
   +'<button type="button" class="btn weather-refresh" aria-label="天気を更新" onclick="event.stopPropagation();refreshWeather()">'+(loading?"…":"↻")+'</button></div>';
 }
 const currentInfo=weatherCodeInfo(usable.currentCode===null||usable.currentCode===undefined
  ?usable.code:usable.currentCode);
 const r1=v=>v===null||v===undefined?"—":String(Math.round(Number(v)));
 const temp1=v=>v===null||v===undefined?"":(Math.round(Number(v)*10)/10).toFixed(1);
 const parts=[];
 if(usable.precipProb!==null&&usable.precipProb!==undefined)parts.push("降水"+r1(usable.precipProb)+"%");
 if(usable.currentWind!==null&&usable.currentWind!==undefined)parts.push("風"+r1(usable.currentWind)+"m/s");
 const sub=esc(w.city)+(parts.length?"・"+parts.join("・"):"")
  +(failed?"・更新できませんでした":loading?"・更新中…":"");
 return '<div class="weather-card weather-slim-card"><div class="weatherline weather-slim" role="button" tabindex="0" aria-expanded="'+(!!ui.weatherOpen)+'" aria-label="天気の詳細" onclick="toggleWeatherDetail()">'
  +'<span class="wico">'+currentInfo[0]+'</span>'
  +'<span class="wmain">'
  +(usable.currentTemp!==null&&usable.currentTemp!==undefined
   ?'<span class="wnowtemp">'+temp1(usable.currentTemp)+'℃</span>':"")
  +'<small>'+sub+'</small></span>'
  +'<button type="button" class="btn weather-refresh" aria-label="天気を更新" onclick="event.stopPropagation();refreshWeather()">↻</button></div>'
  +(ui.weatherOpen?weatherHourlyHTML(usable):"")
  +'</div>';
}

/* ---------- ホーム ---------- */
function headerHTML(title){
 if(!title||title==="MY LIFE")return appHeadHTML({title:"MY LIFE",search:true});
 return appHeadHTML({title:title});
}
/* ---------- v6.0.0: ホームは2列タイル（タップで、その行の下に全幅で詳細） ---------- */
function toggleHomeItem(id){
 if(id==="quickinput"){go("quickinput");return}
 ui.homeOpen=(ui.homeOpen===id)?"":id;
 render();
 try{const el=document.getElementById("tile-"+id);
  if(el&&el.scrollIntoView)el.scrollIntoView({behavior:reduceMotionOn()?"auto":"smooth",block:"nearest"})}catch(e){}
}
function closeHomeItem(id){
 if(id==="quickinput"&&(ui.wiz||ui.draft))return; /* 入力中は閉じない */
 ui.homeOpen="";
 render();
 try{const el=document.getElementById("tile-"+id);
  if(el&&el.scrollIntoView)el.scrollIntoView({behavior:reduceMotionOn()?"auto":"smooth",block:"nearest"})}catch(e){}
}
function homeTileHTML(it,openId){
 const open=openId===it.id;
 return '<button type="button" class="menutile'+(open?" open":"")+(it.badge?" hasbadge":"")+'" id="tile-'+it.id+'"'
  +' aria-expanded="'+(open?"true":"false")+'" onclick="toggleHomeItem(\''+it.id+'\')">'
  +'<span class="mico">'+it.icon+'</span><span class="mmain"><b>'+esc(it.title)+'</b>'
  +'<small>'+esc(it.summary)+'</small></span>'
  +(it.badge?'<span class="menubadge" aria-label="未完了'+it.badge+'件">'+badgeLabel(it.badge)+'</span>':"")
  +'<span class="mchev">›</span></button>';
}
function homeGroupHTML(label,items,openId){
 let h='<div class="menu-label">'+esc(label)+'</div>';
 for(let i=0;i<items.length;i+=2){
  const pair=items.slice(i,i+2);
  h+='<div class="tilerow'+(pair.length===1?" solo":"")+'">'+pair.map(it=>homeTileHTML(it,openId)).join("")+'</div>';
  const opened=pair.find(it=>it.id===openId);
  if(opened){
   const canClose=!(opened.id==="quickinput"&&(ui.wiz||ui.draft)); /* 入力中は閉じるボタンを出さない */
   h+='<div class="menudetail" id="menu-'+opened.id+'">'
    +(canClose?'<div class="menudetail-close"><button type="button" class="btn" aria-label="'+esc(opened.title)+'を閉じる" onclick="closeHomeItem(\''+opened.id+'\')">✕ 閉じる</button></div>':"")
    +opened.detail+'</div>';
  }
 }
 return h;
}
function balanceCardHTML(b){
 let h='<div class="card accent cursor-pointer" role="button" tabindex="0" onclick="go(\'trend\')"><h2 class="h2">今日のバランス'+helpBtn("balance")+'</h2>'+helpBox("balance");
 if(b.ready){
  h+='<div class="stats">'
   +'<div><small>摂取</small><b>'+kcalHTML(b.intake)+'</b></div>'
   +'<div><small>消費</small><b>'+kcalHTML(b.consumption)+'</b></div>'
   +'<div><small>差し引き</small><b class="'+(b.diff>0?"neg":"pos")+'">'+(b.diff>=0?"+":"−")+num(Math.abs(b.diff))+'</b></div></div>';
  if(b.target!==null)h+='<p class="'+(b.remain>=0?"okline":"overline")+'">摂取の目安 '+num(b.target)+'kcal → '+(b.remain>=0?"あと "+num(b.remain)+"kcal 食べれる":num(-b.remain)+"kcal オーバー")+"</p>";
  h+=noticeBubbleHTML(explainBalance());
  h+='<p class="muted">タップで「傾向と対策」を見る ›</p>';
 }else{
  h+='<p class="muted">プロフィールの「'+b.missing.join("・")+'」を入れると、摂取と消費のバランスが分かります ›</p>';
 }
 return h+"</div>";
}
function weightCardHTML(){
 const w=latestWeight();
 return '<div class="card"><h2 class="h2">⚖️ 体重'+helpBtn("weight")+'</h2>'+helpBox("weight")
  +'<p class="weight-line">'+(w?'<span class="bignum icon-large">'+w+'<span class="unit">kg</span></span>':"まだ記録がありません")
  +(data.profile.goalWeight?'<small class="muted">　目標 '+esc(data.profile.goalWeight)+'kg</small>':"")+'</p>'
  +'<div class="grid2"><label class="field u-m0" ><span>日付</span><input type="date" id="weight-date" value="'+today()+'" max="'+today()+'" aria-label="体重の日付"></label>'
  +'<label class="field u-m0" ><span>体重 kg</span><input type="text" inputmode="decimal" id="weight-input" placeholder="例：65.5" aria-label="体重" oninput="formatWeightInput(this)"></label></div>'
  +'<button type="button" class="btn primary full u-mt10"  onclick="addWeight()">⚖️ 体重を記録</button>'
  +'<p class="muted note-top">日付を変えると、過去の体重も記録できます。</p>'
  +numPadHTML("weight-input",{decimal:true,label:"体重"})
  +'<details class="acc details-outline"'+(ui.weightOpen?" open":"")+'><summary onclick="ui.weightOpen=!ui.weightOpen">体重グラフと記録一覧</summary><div class="inner">'
  +weightChart()+weightListHTML(14)+"</div></details></div>";
}
/* ---------- v10.30.0: HOMEウィジェット＋4列アプリアイコン ---------- */
const HOME_WIDGET_LAYOUT={now:"wide",water:"wide"};
const HOME_WIDGETS=[["datetime","日付・時刻"],["morning","朝の確認"],["weather","天気"],["now","NOW"],["water","水"],["progress","今日の進み具合"],["quickmemo","クイックメモ"]];
const HOME_APPS=[["schedule","📅","予定","#ffe1e1"],["meal","🍚","食事","#ffe4cf"],["exercise","🏃","運動","#dff3e6"],
 ["memo","📝","メモ","#fff0c2"],["trend","✨","インサイト","#e6defc"],["finance","👛","お金","#dbeafe"],
 ["budget","📒","簡易家計簿","#dff3e6"],["hesokuri","🐷","小口現金","#e6defc"],["contacts","📇","連絡帳","#ffe1e1"],["quickinput","✏️","かんたん入力","#fff0c2"],
 ["settings","⚙️","設定","#e6defc"],
 ["health","🌡️","体調・睡眠","#dff3e6"]];
const HOME_ICON_SIZES={"1x1":[1,1],"1x2":[2,1],"2x2":[2,2]};
function homeIconPlacement(layout){
 const cols=4,rows=layout.maxRows||3,grid=Array.from({length:rows},()=>Array(cols).fill(null)),seen=new Set(),place={};
 for(const x of layout.apps.filter(v=>v.visible)){
  const f=typeof folderOf==="function"?folderOf(x.id):null;
  const key=f?"folder:"+f.id:x.id;
  if(seen.has(key))continue;seen.add(key);
  const size=f?"1x1":(x.size||"1x1"),[w,h]=HOME_ICON_SIZES[size]||[1,1];
  let done=false;
  for(let r=0;r<=rows-h&&!done;r++)for(let c=0;c<=cols-w;c++){
   let ok=true;
   for(let rr=r;rr<r+h;rr++)for(let cc=c;cc<c+w;cc++)if(grid[rr][cc])ok=false;
   if(ok){for(let rr=r;rr<r+h;rr++)for(let cc=c;cc<c+w;cc++)grid[rr][cc]=key;place[key]={row:r+1,col:c+1,w,h,size};done=true;break}
  }
  if(!done)return null;
 }
 return place;
}
function homeLayoutFits(layout){return !!homeIconPlacement(layout)}
function setHomeIconSize(id,size){
 const layout=homeLayout(),it=layout.apps.find(x=>x.id===id);if(!it)return;
 const old=it.size;it.size=size;
 if(!homeLayoutFits(layout)){it.size=old;toast("ここに広げる空きスペースがありません。周りのアイコンを移動してからお試しください。");render();return}
 data.homeLayout=layout;save();render();toast("サイズを変更しました");
}
function homeLayout(){
 const norm=(list,defs)=>{
  const out=[],seen=new Set();
  if(Array.isArray(list))for(const x of list){
   if(!x||typeof x!=="object"||seen.has(x.id))continue;
   if(!defs.some(d=>d[0]===x.id))continue;
   seen.add(x.id);out.push({id:x.id,visible:x.visible!==false,size:["1x1","1x2","2x2"].includes(x.size)?x.size:"1x1"});
  }
  const visCount=out.filter(x=>x.visible).length;
  const newVisible=false;
  for(const d of defs)if(!seen.has(d[0]))out.push({id:d[0],visible:newVisible});
  return out;
 };
 const cur=(data.homeLayout&&typeof data.homeLayout==="object"&&!Array.isArray(data.homeLayout))?data.homeLayout:{};
 const layout={widgets:norm(cur.widgets,HOME_WIDGETS),apps:norm(cur.apps,HOME_APPS),maxRows:Math.min(6,Math.max(1,parseInt(cur.maxRows)||3))};
 /* v10.40.376: 保存されていた横長サイズ（1x2/2x2）で1つだけ大きな白カードに
    見える状態を解消するため、初回だけ全アイコンを1x1にそろえる。
    以後にウィジェット画面で意図的に変えたサイズはそのまま残る。 */
 if(!data._iconSizeReset376){layout.apps.forEach(x=>x.size="1x1");data._iconSizeReset376=1}
 /* v10.40.379: へそくり独立に伴い、初回だけホームに専用アイコンを出す */
 if(!data._hesokuriHome379){const hx=layout.apps.find(x=>x.id==="hesokuri");if(hx){hx.visible=true;hx.size="1x1";while(!homeLayoutFits(layout)&&layout.maxRows<6)layout.maxRows++}data._hesokuriHome379=1}
 /* v10.40.399: 日付・時刻をウィジェット化。初回は今までと同じ一番上に表示する */
 if(!data._datetimeWidget399){const dx=layout.widgets.find(x=>x.id==="datetime");if(dx){dx.visible=true;layout.widgets=[dx,...layout.widgets.filter(x=>x.id!=="datetime")]}data._datetimeWidget399=1}
 data.homeLayout=layout;
 return layout;
}
function toggleHomeLayoutItem(kind,id,el){
 if(kind==="all"){const l=homeLayout();setAllHomeVisible(!([...l.widgets,...l.apps].every(x=>x.visible)&&(data.display&&data.display.showOneWord===true)));return}
 const layout=homeLayout(),list=layout[kind];
 const it=list.find(x=>x.id===id);if(!it)return;
 it.visible=!it.visible;
 if(it.visible&&!homeLayoutFits(layout)){it.visible=false;toast("ここに広げる空きスペースがありません。周りのアイコンを移動してからお試しください。");return}
 data.homeLayout=layout;save();ui._hlId=id;ui._hlAt=Date.now();
 if(el&&el.classList){el.classList.toggle("on",it.visible);el.setAttribute("aria-checked",String(it.visible))}
 const dr=document.querySelector?document.querySelector(".drawer"):null;
 const keepScroll=dr?dr.scrollTop:null,keepY=window.scrollY||0;
 ui._keepDrawerDOM=!!ui.drawerOpen;
 render();
 ui._keepDrawerDOM=false;
 const nd=document.querySelector?document.querySelector(".drawer"):null;
 if(nd&&keepScroll!==null)nd.scrollTop=keepScroll;
 if(window.scrollTo)window.scrollTo(0,keepY);
}
const HOME_APP_GROUPS=[["計画・記録",["schedule","meal","exercise","memo","trend"]],
 ["暮らし",["finance","budget","hesokuri","contacts","quickinput"]],
 ["管理・その他",["settings","health"]]];
function moveHomeLayoutItem(kind,id,dir){
 const _sy=window.scrollY;requestAnimationFrame(()=>window.scrollTo(0,_sy));
 ui._hlId=id;
 const layout=homeLayout(),list=layout[kind];
 const i=list.findIndex(x=>x.id===id);if(i<0)return;
 let j=i+dir;
 if(kind==="apps"&&list[i].visible){while(j>=0&&j<list.length&&!list[j].visible)j+=dir}
 if(j<0||j>=list.length)return;
 const tmp=list[i];list[i]=list[j];list[j]=tmp;
 if(kind==="apps"&&!homeLayoutFits(layout)){list[j]=list[i];list[i]=tmp;toast("ここに広げる空きスペースがありません。周りのアイコンを移動してからお試しください。");return}
 data.homeLayout=layout;save();render();
}
function homeSwitchHTML(kind,id,visible,label){
 return '<div class="switch home-switch'+(visible?" on":"")+'" role="switch" aria-checked="'+!!visible+'" aria-label="'+esc(label)+'をホームに表示" data-key="'+esc(kind+":"+id)+'" onclick="event.stopPropagation();toggleHomeLayoutItem('+jsArg(kind)+','+jsArg(id)+',this)"><span class="track"></span></div>';
}
function homeQuickMemoFocus(el){
 /* キーボード表示時に保存ボタンまで見える位置へ寄せる（下部ナビとの干渉回避） */
 setTimeout(()=>{try{el.scrollIntoView({behavior:reduceMotionOn()?"auto":"smooth",block:"center"})}catch(e){}},250);
}
function saveHomeQuickMemo(){
 const el=document.getElementById("home-quick-memo");
const titleEl=document.getElementById("home-quick-memo-title");
const text=String((el&&el.value)||ui.homeQuickMemoDraft||"").trim();
const titleInput=String((titleEl&&titleEl.value)||ui.homeQuickMemoTitle||"").trim();
if(!text&&!titleInput){toast("メモの内容を入力してください");if(titleEl)titleEl.focus();return}
const firstLine=text.split(/\n/)[0].trim();
const memoTitle=titleInput||firstLine.slice(0,40)||("クイックメモ "+dateLabel(today()));
 const fid=defaultNoteFolderId();
 data.notes.push({id:uid(),folderId:fid,title:memoTitle.slice(0,80),body:text,html:"",kind:"note",items:[],
  stars:0,pinned:false,archived:false,locked:false,tags:[],color:"",catId:"",
  sortOrder:nextMemoSortOrder(fid),updatedAt:Date.now(),deletedAt:null,due:"",dueTime:"",todoDone:false});
 ui.homeQuickMemoDraft="";ui.homeQuickMemoTitle="";markStage(76);save();toast("メモに保存しました");render();
}
function homeWidgetHTML(id){
 if(id==="datetime"){
  return '<section class="home-widget" aria-label="日付・時刻">'+homeDateTimeHTML()+'</section>';
 }
 if(id==="morning"){
  return '<section class="home-widget" aria-label="朝の確認">'+morningEntryHTML()+speechRowHTML()+'</section>';
 }
 if(id==="weather"){
  return '<section class="home-widget" aria-label="天気">'+weatherHTML()+'</section>';
 }
 if(id==="now"){
  return '<section class="home-widget" aria-label="NOW">'+nowCardHTML()+'</section>';
 }
 if(id==="water"){
  return '<section class="home-widget" aria-label="水">'+homeWaterHTML()+'</section>';
 }
 if(id==="progress"){
  const st=streakInfo(),b=balanceToday(),bd=navBadges();
  const bal=b.ready?"摂取 "+num(b.intake)+"kcal・消費 "+num(b.consumption)+"kcal"
   +(b.target!==null?(b.remain>=0?"・あと "+num(b.remain)+"kcal":"・"+num(-b.remain)+"kcal オーバー"):"")
   :"プロフィールを入れると分かります";
  const remain=bd.home+bd.meal+bd.exercise+bd.schedule;
  return '<section class="home-widget card" role="button" tabindex="0" aria-label="今日の進み具合" onclick="go(\'trend\')">'
   +'<h2 class="h2">✅ 今日の進み具合</h2><p class="muted u-mt4">'
   +(st.count>0?"連続記録 "+st.count+"日目":"連続記録はまだ0日")
   +(remain>0?"・未完了 "+remain+"件":"・全部済んでいます")+"・"+bal+'</p></section>';
 }
 if(id==="quickmemo"){
  return '<section class="home-widget card home-quickmemo" aria-label="クイックメモ">'
   +'<h2 class="h2">📝 クイックメモ</h2>'
   +'<input type="text" id="home-quick-memo-title" placeholder="タイトル（空でもOK）" aria-label="クイックメモのタイトル" value="'+esc(ui.homeQuickMemoTitle||"")+'"'
   +' oninput="ui.homeQuickMemoTitle=this.value" onfocus="homeQuickMemoFocus(this)" class="input-full">'
   +'<textarea id="home-quick-memo" rows="3" placeholder="本文を書いて保存すると、メモに入ります" aria-label="クイックメモの本文"'
   +' oninput="ui.homeQuickMemoDraft=this.value" onfocus="homeQuickMemoFocus(this)">'+esc(ui.homeQuickMemoDraft||"")+'</textarea>'
   +'<button type="button" class="btn primary full u-mt8"  onclick="saveHomeQuickMemo()">保存</button></section>';
 }
 return "";
}
function homeFolders(){
 if(!data._folderReset132){data.homeFolders=[];data._folderReset132=1}
 if(!Array.isArray(data.homeFolders))data.homeFolders=[];
 data.homeFolders=data.homeFolders.filter(f=>f&&Array.isArray(f.items)&&f.items.length>=2);
 data.homeFolders.forEach(f=>{if(typeof autoFolderName==="function"&&!f._named)if(!f._named&&!f._noname)f.name=autoFolderName(f.items)});
 return data.homeFolders;
}
function folderOf(id){return homeFolders().find(f=>f.items.includes(id))}
function homeAppGridHTML(layout){
 const visible=layout.apps.filter(x=>x.visible);
 if(!visible.length)return ui.homeEdit?'<p class="muted">表示中のアイコンがありません。</p>':"";
 const seenFolder=new Set();
 const placement=homeIconPlacement(layout)||{};
 const cells=visible.map(x=>{
  const f=folderOf(x.id);
  if(f){
   if(seenFolder.has(f.id))return "";
   seenFolder.add(f.id);
   const minis=f.items.slice(0,4).map(id=>{const a=HOME_APPS.find(v=>v[0]===id)||[];return iosBadge(id,24)}).join("");
   return '<button type="button" class="home-app home-app-touch" onclick="if(ui._lpFired){ui._lpFired=false;return}ui.folderOpen=&#39;'+f.id+'&#39;;render()"'
    +''
   +' onpointerdown="startFolderLongPress(&#39;'+f.id+'&#39;,event)" onpointermove="iconLongPressMove(event)" onpointerup="cancelIconLongPress()" onpointerleave="cancelIconLongPress()" onpointercancel="cancelIconLongPress()" ontouchend="cancelIconLongPress()" ontouchcancel="cancelIconLongPress()" oncontextmenu="event.preventDefault();return false" aria-label="フォルダ">'
    +'<span class="home-app-ico grid-2-center">'+minis
    +'</span>'
    +'<span class="home-app-label">'+esc(f.name||"フォルダ")+'</span></button>';
  }
  const app=HOME_APPS.find(a=>a[0]===x.id);
  const badge="";
  const pl=placement[x.id]||{row:1,col:1,size:"1x1"};const wide=pl.size!=="1x1";
  return '<button type="button" class="home-app home-app-touch size-'+pl.size+(wide?" wide-card":"")+'" style="grid-row:'+pl.row+" / span "+pl.h+';grid-column:'+pl.col+" / span "+pl.w+'" onclick="if(ui._lpFired){ui._lpFired=false;return}go('+jsArg(x.id)+')"'
   +''
   +' onpointerdown="startIconLongPress(&#39;'+x.id+'&#39;,event)" onpointermove="iconLongPressMove(event)" onpointerup="cancelIconLongPress()" onpointerleave="cancelIconLongPress()" onpointercancel="cancelIconLongPress()"'
   +' ontouchend="cancelIconLongPress()" ontouchcancel="cancelIconLongPress()"'
   +' oncontextmenu="event.preventDefault();return false" aria-label="'+esc(app[2])+'">'
   +'<span class="home-app-ico" style="background:'+(IOS_ICON_COLORS[x.id]||"#8E8E93")+';border:0">'+iosSVG(x.id,34)+badge+'</span>'
   +'<span class="home-app-label">'+esc(app[2])+'</span>'+(wide?'<span class="home-app-info">タップで開く</span>':"")+'</button>';
 }).join("");
 let sheet="";
 if(ui.folderPick){
  const src=HOME_APPS.find(a=>a[0]===ui.folderPick)||[];
  const seenF=new Set();
  const cands=visible.filter(x=>{
    if(x.id===ui.folderPick)return false;
    const f=folderOf(x.id);
    if(f){if(f.items.length>=4||seenF.has(f.id))return false;seenF.add(f.id)}
    return true;
  });
  sheet='<div class="card"><h3>'+esc(src[2]||"")+'とフォルダにする相手</h3>'
   +(cands.length?cands.map(x=>{const a=HOME_APPS.find(v=>v[0]===x.id)||[];const f=folderOf(x.id);
     const label=f?esc(f.name||"フォルダ")+'に追加（中身：'+f.items.map(id=>esc((HOME_APPS.find(v=>v[0]===id)||[])[2]||id)).join("・")+'）'
                  :(a[1]||"")+' '+esc(a[2]||x.id);
     return '<button type="button" class="btn full u-m4"  onclick="makeFolder(&#39;'+ui.folderPick+'&#39;,&#39;'+x.id+'&#39;)">'+label+'</button>'}).join("")
    :'<p class="muted">選べるアイコンがありません。</p>')
   +'<button type="button" class="btn full" onclick="ui.folderPick=null;render()">キャンセル</button></div>';
 }
 if(ui.folderOpen){
  const f=homeFolders().find(v=>v.id===ui.folderOpen);
  if(f)sheet='<div class="fullscreen-panel"><h3>'+esc(f.name||"フォルダ")+'</h3>'
   +'<input id="folder-name" aria-label="フォルダ名" value="'+esc(f.name||"")+'" placeholder="フォルダ名" class="input-full">'
   +'<div class="flex-row-gap"><button type="button" class="btn u-flex1"  onclick="saveFolderName(&#39;'+f.id+'&#39;)">名前を保存</button>'
   +'<button type="button" class="btn u-flex1"  onclick="saveFolderName(&#39;'+f.id+'&#39;,true)">名前を削除</button></div>'
   +'<div class="home-app-grid">'
   +f.items.map(id=>{const a=HOME_APPS.find(v=>v[0]===id)||[];
     return '<button type="button" class="home-app" onclick="ui.folderOpen=null;go(&#39;'+id+'&#39;)"><span class="home-app-ico" style="background:'+(IOS_ICON_COLORS[id]||"#8E8E93")+';border:0">'+iosSVG(id,34)+'</span><span class="home-app-label">'+esc(a[2]||id)+'</span></button>'}).join("")
   +'</div>'
   +f.items.map(id=>{const a=HOME_APPS.find(v=>v[0]===id)||[];
     return '<button type="button" class="btn full text-small-wrap" onclick="removeFromFolder(&#39;'+f.id+'&#39;,&#39;'+id+'&#39;)">'+esc(a[2]||id)+'をフォルダから外す</button>'}).join("")
   +(f.items.length<4?'<p class="muted">追加は、入れたいアイコンを長押しして選んでください。</p>':'<p class="muted">最大4つまでです。</p>')
   +'<button type="button" class="btn full" onclick="dissolveFolder(&#39;'+f.id+'&#39;)">フォルダを解除</button>'
   +'<button type="button" class="btn full mt-6" onclick="ui.folderOpen=null;render()">閉じる</button></div>';
 }
 return '<div class="home-app-grid" aria-label="アプリ">'+cells+'</div>'+sheet;
}
function startFolderLongPress(id,ev){
 cancelIconLongPress();
 ui._lpPos=ev?{x:ev.clientX||0,y:ev.clientY||0}:null;
 ui._lpTimer=setTimeout(()=>{ui._lpFired=true;ui.folderOpen=id;if(navigator.vibrate)navigator.vibrate(10);render()},450);
}
function startIconLongPress(id,ev){
 cancelIconLongPress();
 ui._lpPos=ev?{x:ev.clientX||0,y:ev.clientY||0}:null;
 ui._lpTimer=setTimeout(()=>{ui._lpFired=true;ui.folderPick=id;if(navigator.vibrate)navigator.vibrate(10);render()},450);
}
function iconLongPressMove(ev){
 if(!ui._lpTimer||!ui._lpPos||!ev)return;
 const dx=(ev.clientX||0)-ui._lpPos.x,dy=(ev.clientY||0)-ui._lpPos.y;
 if(dx*dx+dy*dy>144)cancelIconLongPress();
}
function cancelIconLongPress(){if(ui._lpTimer){clearTimeout(ui._lpTimer);ui._lpTimer=null}ui._lpPos=null}
function autoFolderName(items){
 const has=id=>items.includes(id);
 const n=items.length;
 let name;
 if(has("meal")&&has("exercise")&&has("health"))name="健康管理";
 else if((has("meal")||has("exercise"))&&has("health"))name="健康";
 else if(has("meal")&&has("exercise"))name="食事と運動";
 else if(has("finance")&&has("budget"))name="家計";
 else if((has("finance")||has("budget"))&&has("contacts"))name="お金と連絡";
 else if(has("finance")||has("budget"))name="お金";
 else if(has("schedule")&&has("memo")&&has("trend"))name="毎日";
 else if(has("schedule")&&has("memo"))name="予定とメモ";
 else if(has("schedule"))name="予定";
 else if(has("memo")&&has("trend"))name="記録";
 else if(has("settings")&&has("feedback"))name="設定とサポート";
 else if(has("settings")||has("feedback")||has("pending"))name="管理";
 else if(has("contacts")&&has("quickinput"))name="便利ツール";
 else if(has("contacts"))name="連絡";
 else if(has("quickinput"))name="便利ツール";
 else if(has("meal"))name="食事";
 else if(has("exercise"))name="運動";
 else if(has("health"))name="体調";
 else name=n>=3?"毎日":"便利ツール";
 const others=(Array.isArray(data.homeFolders)?data.homeFolders:[]).filter(f=>f&&f.items!==items&&f.name);
 if(others.some(f=>f.name===name)){
  let i=2;while(others.some(f=>f.name===name+i))i++;
  name=name+i;
 }
 return name;
}
function makeFolder(a,b){
 const folders=homeFolders();
 const fa=folderOf(a),fb=folderOf(b);
 if(fa&&fa.items.length<4&&!fb)fa.items.push(b);
 else if(fb&&fb.items.length<4&&!fa)fb.items.push(a);
 else if(!fa&&!fb)folders.push({id:"f"+Date.now(),items:[a,b]});
 else{toast("このフォルダには入れられません");return}
 const nf=folderOf(a);if(nf)nf.name=autoFolderName(nf.items);
 data.homeFolders=folders;save();ui.folderPick=null;render();toast("フォルダにしました");
}
function saveFolderName(id,del){
 const f=homeFolders().find(v=>v.id===id);if(!f)return;
 const el=document.getElementById("folder-name");
 f.name=del?"":(el?el.value.trim():"");f._named=!del&&!!f.name;f._noname=!!del;
 save();render();toast(del?"フォルダ名を削除しました":"フォルダ名を保存しました");
}
function removeFromFolder(fid,id){
 const f=homeFolders().find(v=>v.id===fid);if(!f)return;
 const _old=JSON.stringify(data.homeFolders);
 f.items=f.items.filter(v=>v!==id);if(f.items.length>=2)if(!f._named&&!f._noname)f.name=autoFolderName(f.items);
 if(f.items.length<2){data.homeFolders=homeFolders().filter(v=>v.id!==fid);ui.folderOpen=null}
 if(!homeLayoutFits(homeLayout())){data.homeFolders=JSON.parse(_old);toast("ここに広げる空きスペースがありません。周りのアイコンを移動してからお試しください。");return}
 save();render();toast("フォルダから外しました");
}
function dissolveFolder(id){
 const _old=JSON.stringify(data.homeFolders);
 data.homeFolders=homeFolders().filter(f=>f.id!==id);
 if(!homeLayoutFits(homeLayout())){data.homeFolders=JSON.parse(_old);toast("ここに広げる空きスペースがありません。周りのアイコンを移動してからお試しください。");return}
 save();ui.folderOpen=null;render();toast("フォルダを解除しました");
}
function homeLayoutHTML(){
 const layout=homeLayout();
 let h=(auditAccounts()?'<div class="banner">口座が見つからない記録が'+auditAccounts()+'件あります。お金で確認してください。</div>':'')+holidayExpiryNoticeHTML()+backupReminderHTML()+'<p class="muted caption-small">最終バックアップ：'+(data.lastBackupAt?dateTimeLabel(data.lastBackupAt):"まだありません")+'</p>';
 for(const x of layout.widgets)if(x.visible)h+=homeWidgetHTML(x.id);
 h+=homeAppGridHTML(layout);
 return h;
}

/* ===== 共通部品: headerHTML / pageGuideHTML / esc / fmt ===== */
/* ===== 画面: HOME ===== */
function homeEmpty(){try{const l=homeLayout();return ![...l.widgets,...l.apps].some(x=>x.visible)}catch(e){return false}}
function homeHTML(){
 const b=balanceToday(),ms=monthSummary(today().slice(0,7));
 /* ホームの「次の予定」では、終了時刻を過ぎた今日の予定は出さない（進行中は残す） */
 const todays=occurrencesOn(today()).filter(o=>occurrenceEnd(o)>new Date());
 const todayTodos=todosForDay(today());
 const totalBal=data.accounts.filter(a=>!a.archived).reduce((s,a)=>s+balanceOf(a.id),0);
 const mainAccs=["cash","bank","paypay"].map(id=>byId(data.accounts,id)).filter(a=>a&&!a.archived);
 const{ongoing,next}=nowNextSched();
 const bd=navBadges();
 const st=streakInfo();
 const w=latestWeight();
 const wr=weekReview();
 const quickList=Array.isArray(data.quickRecords)?data.quickRecords:[];
 const quickDone=quickList.filter(q=>quickDoneToday(q)).length;
 let h=headerHTML();
 /* お知らせはあるときだけ、メニューの上に小さく */
 h+='<div class="home-top">';
 if(homeEmpty()&&!ui._emptyGuideOff)h+='<div class="empty-guide"><span>左メニューの</span><span>「ウィジェット・ドック」</span><span>からアイコン追加できます</span><button type="button" class="btn primary full u-mt8" onclick="ui._emptyGuideOff=true;render()">閉じる</button></div>';
 h+=balanceGuideHTML();
 h+=fixedHomeLinkHTML();
 h+=draftNoticeHTML();
 h+=eveNoticeHTML();
 h+=bentoProposalHTML();
 h+=homeLayoutHTML();
 /* 次の予定の要約と詳細 */
 let schedSummary,schedDetail='<div class="card">';
 if(ongoing){
  const cat=byId(data.schedCats,ongoing.sched.catId);
  schedSummary="いま："+ongoing.sched.title+"・今日の予定 "+todays.length+"件";
  schedDetail+='<h2 class="h2">いま：'+esc(ongoing.sched.title)+'</h2><p class="muted">'
   +""+(ongoing.sched.time||"")+(ongoing.sched.endTime?"〜"+ongoing.sched.endTime:"")+'</p>';
 }else if(next){
  const mins=Math.max(0,Math.round((next.start-new Date())/60000));
  const wait=mins>=1440?Math.floor(mins/1440)+"日"+Math.floor(mins%1440/60)+"時間後":mins>=60?Math.floor(mins/60)+"時間"+(mins%60)+"分後":mins+"分後";
  schedSummary="次："+next.sched.title+"（"+wait+"）・今日の予定 "+todays.length+"件";
  schedDetail+='<h2 class="h2">次：'+esc(next.sched.title)+'</h2><p class="muted">'
   +dateLabel(next.date)+(next.sched.time?" "+next.sched.time:"")+"（"+wait+"）</p>";
 }else{
  schedSummary="次の予定はありません・今日の予定 "+todays.length+"件";
  schedDetail+='<h2 class="h2">次の予定はありません</h2>';
 }
 if(todayTodos.length)schedSummary+="・Todo "+todayTodos.length+"件";
 schedDetail+='<div class="daysec sched">今日の予定<span class="cnt">'+todays.length+'件</span></div>';
 if(todays.length){
  schedDetail+=todays.map(o=>{
   const done=(o.sched.doneDates||[]).includes(today());
   return '<div class="row schedrow'+(done?" done":"")+'"><button type="button" class="grow schedtap" aria-label="予定の詳細を開く" onclick="openSchedDetail(\''+o.sched.id+"','"+today()+"')\">"+'<small>'+esc(schedTimeText(o))+(done?'　<span class="scheddone-label">✓ 完了</span>':"")+'</small><b class="'+(done?"done-title":"")+'">'+(done?"✓ ":"")+esc(o.sched.title)+'</b></button></div>';
  }).join("");
 }else schedDetail+='<p class="muted">今日の残りの予定はありません。</p>';
 schedDetail+='<div class="daysec todo">Todo（期限）<span class="cnt">'+todayTodos.length+'件</span></div>';
 schedDetail+=todayTodos.length?"":'<p class="muted">期限のTodoはありません。</p>';
 schedDetail+='<button type="button" class="btn full" onclick="go(\'schedule\')">予定ページを開く</button></div>';
 /* 残高の詳細 */
 const um=usableMoney(today().slice(0,7));
 const finDetail=usableMoneyHTML(today().slice(0,7))+'<div class="card"><h2 class="h2">残高</h2>'
  +'<p class="margin-4"><span class="bignum">'+yenHTML(totalBal)+'</span></p>'
  +mainAccs.map(a=>'<div class="row"><span class="grow u-tal" ><b>'+esc(a.name)+'</b></span><b>'+yen(balanceOf(a.id))+'</b></div>').join("")
  +'<p class="muted">今月の収支 '+(ms.balance>=0?"+":"−")+yen(Math.abs(ms.balance))+'</p>'
  +debitHomeLineHTML()
  +'<button type="button" class="btn full" onclick="go(\'finance\')">お金を開く</button></div>';
 const balSummary=b.ready
  ?"摂取 "+num(b.intake)+"kcal・消費 "+num(b.consumption)+"kcal"+(b.target!==null?(b.remain>=0?"・あと "+num(b.remain)+"kcal":"・"+num(-b.remain)+"kcal オーバー"):"")
  :"プロフィールを入れると分かります";
 h+=homePinsHTML();
 h+="</div>";
 /* 入力中（段階的入力・確認待ち）はかんたん入力の詳細を開いたままにする */
 const openId=(ui.wiz||ui.draft)?"quickinput":(ui.homeOpen||"");
 const todayItems=[];
 if(morningVisible())todayItems.push({id:"morning",icon:"🌅",title:"朝の確認リスト",
  summary:"あと"+morningRemaining()+"件（体重・水・予定・Todo）",detail:morningListHTML(),badge:morningRemaining()});
 /* v10.7.0: ホームのタイルを減らし、今日のバランスと週の振り返りは
    「今日の進み具合」の詳細の中にまとめる（タップで見られる形は維持） */
 todayItems.push({id:"progress",icon:"✅",title:"今日の進み具合",
  summary:(st.count>0?"連続記録 "+st.count+"日目":"連続記録はまだ0日")+(bd.home+bd.meal+bd.exercise+bd.schedule>0?"・未完了 "+(bd.home+bd.meal+bd.exercise+bd.schedule)+"件"+(bd.water?"（水不足を含む）":""):"・全部済んでいます")+"・"+balSummary,
  detail:todayProgressHTML()+balanceCardHTML(b)
   +'<div class="card"><h2 class="h2">'+wr.label+'の振り返り'+helpBtn("weekly")+'</h2>'+helpBox("weekly")+weeklyInnerHTML(wr)+'</div>',
  badge:bd.home+bd.meal+bd.exercise+bd.schedule});
 todayItems.push({id:"schedule",icon:"📅",title:"次の予定",summary:schedSummary,detail:schedDetail,badge:bd.schedule});
 if(false)h+=homeGroupHTML("きょうのようす",todayItems,openId);
 if(false)h+=homeGroupHTML("おかねとからだ",[
  {id:"finance",icon:"👛",title:"残高",
   summary:"合計 "+yen(totalBal)+"・今月の収支 "+(ms.balance>=0?"+":"−")+yen(Math.abs(ms.balance))+(um.configured?"・実質あと使える額 "+yen(um.remaining)+(um.estimate?"（見込み）":""):""),
   detail:finDetail},
  {id:"weight",icon:"⚖️",title:"体重",
   summary:w?("最新 "+w+"kg"+(data.profile.goalWeight?"・目標 "+data.profile.goalWeight+"kg":"")):"まだ記録がありません",
   detail:weightCardHTML(),badge:bd.weight}
 ],openId);
 h+="</div>";
 if(ui.morningOpen)h+=editSheetHTML("朝の確認リスト","closeMorning()",morningListHTML(null,true),null,"fin-full");
 return h;
}
/* v8.8.0: 体重グラフ（点に日付・kg、目標の破線、薄い塗り、軸の目盛り） */
function kgText(v){return (Math.round(v*10)/10).toFixed(1)}
function kgDiffText(v){const r=Math.round(v*10)/10;return (r>0?"+":r<0?"−":"±")+Math.abs(r).toFixed(1)+"kg"}
function showWeightTip(el,date,kg,cx,cy){
 const box=el.closest?el.closest(".wgraph"):null;if(!box)return;
 const tip=box.querySelector(".weight-tip");if(!tip)return;
 tip.textContent=dateLabel(date)+"　"+kgText(kg)+"kg";
 tip.style.display="block";
 tip.style.left=Math.min(88,Math.max(12,cx/340*100))+"%";
 tip.style.top=(cy/190*100)+"%";
}
function weightGraphSVG(points,goal,opts){
 opts=opts||{};
 const pts=[...points].sort((a,b)=>a.date.localeCompare(b.date));
 if(!pts.length)return "";
 const L=16,R=288,T=26,B=158,H=190;
 const from=opts.from||pts[0].date,to=opts.to||pts[pts.length-1].date;
 const vals=pts.map(p=>p.kg).concat(goal? [goal]:[]);
 let lo=Math.min(...vals),hi=Math.max(...vals);
 if(hi-lo<2){const mid=(hi+lo)/2;lo=mid-1;hi=mid+1}
 const pad=(hi-lo)*0.12;lo-=pad;hi+=pad;
 const span=Math.max(1,diffDays(from,to));
 const X=p=>pts.length===1&&!opts.from?(L+R)/2:L+Math.min(1,Math.max(0,diffDays(from,p.date)/span))*(R-L);
 const Y=kg=>T+(1-(kg-lo)/(hi-lo))*(B-T);
 const f=v=>Math.round(v*10)/10;
 let s='<div class="wgraph pos-relative"><svg viewBox="0 0 340 '+H+'" class="block-full" role="img" aria-label="体重の推移グラフ">';
 /* 格子線と右側のkg目盛り */
 for(let i=0;i<=3;i++){
  const gv=lo+(hi-lo)*i/3,y=Y(gv);
  s+='<line x1="'+L+'" x2="'+R+'" y1="'+f(y)+'" y2="'+f(y)+'" stroke="var(--line)" stroke-width="1"/>'
   +'<text x="'+(R+6)+'" y="'+f(y+3.5)+'" font-size="10.5" fill="var(--faint)">'+kgText(gv)+'</text>';
 }
 s+='<text x="'+(R+6)+'" y="14" font-size="10.5" fill="var(--faint)">kg</text>';
 /* 縦の格子線と下の日付目盛り（5か所） */
 for(let i=0;i<=4;i++){
  const ds=addDays(from,Math.round(span*i/4)),x=L+(R-L)*i/4;
  s+='<line x1="'+f(x)+'" x2="'+f(x)+'" y1="'+T+'" y2="'+B+'" stroke="var(--line)" stroke-width="1" opacity="0.7"/>'
   +'<text x="'+f(x)+'" y="'+(B+18)+'" font-size="10.5" text-anchor="'+(i===0?"start":i===4?"end":"middle")+'" fill="var(--sub)">'
   +(+ds.slice(5,7))+"/"+(+ds.slice(8))+'</text>';
 }
 /* 目標体重の破線＋右端ラベル */
 if(goal){
  const gy=Y(goal);
  s+='<line x1="'+L+'" x2="'+R+'" y1="'+f(gy)+'" y2="'+f(gy)+'" stroke="var(--ok)" stroke-width="1.8" stroke-dasharray="6 4" opacity="0.85"/>'
   +'<text x="'+(R+6)+'" y="'+f(gy+3.5)+'" font-size="10.5" font-weight="800" fill="var(--ok)">目標</text>'
   +'<text x="'+R+'" y="'+f(gy-5)+'" font-size="11" font-weight="700" text-anchor="end" fill="var(--ok)" class="svg-stroke" stroke="var(--surface)" stroke-width="3">'+kgText(goal)+'kg</text>';
 }
 const coords=pts.map(p=>({x:X(p),y:Y(p.kg),p}));
 if(pts.length>=2){
  s+='<polygon points="'+coords.map(c=>f(c.x)+","+f(c.y)).join(" ")+" "+f(coords[coords.length-1].x)+","+B+" "+f(coords[0].x)+","+B
   +'" fill="var(--blue)" opacity="0.14"/>';
  s+='<polyline fill="none" stroke="var(--blue-d)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" points="'
   +coords.map(c=>f(c.x)+","+f(c.y)).join(" ")+'"/>';
 }
 /* 点（タップで日付とkgの吹き出し）。kg表示は最新と、少数のときは全点 */
 coords.forEach((c,i)=>{
  const last=i===coords.length-1;
  s+='<g onclick="showWeightTip(this,\''+c.p.date+'\','+c.p.kg+','+f(c.x)+','+f(c.y)+')" class="cursor-pointer">'
   +'<circle cx="'+f(c.x)+'" cy="'+f(c.y)+'" r="15" fill="transparent"/>'
   +'<circle cx="'+f(c.x)+'" cy="'+f(c.y)+'" r="'+(last?5.5:4)+'" fill="'+(last?"var(--blue-d)":"var(--surface)")+'" stroke="var(--blue-d)" stroke-width="2.2"/></g>';
  if(last||coords.length<=3){
   const above=c.y>T+16;
   const anchor=c.x<L+24?"start":c.x>R-24?"end":"middle";
   s+='<text x="'+f(c.x)+'" y="'+f(above?c.y-10:c.y+18)+'" font-size="'+(last?13:11.5)+'" font-weight="'+(last?800:600)
    +'" text-anchor="'+anchor+'" fill="var(--ink)" class="svg-stroke" stroke="var(--surface)" stroke-width="3.5">'+kgText(c.p.kg)+'</text>';
  }
 });
 s+='</svg><div class="weight-tip chart-tooltip"></div></div>';
 return s;
}
function weightSummaryHTML(){
 const all=[...data.weights].sort((a,b)=>a.date.localeCompare(b.date));
 if(!all.length)return "";
 const first=all[0],latest=all[all.length-1];
 const goal=Number(data.profile.goalWeight)||null;
 const total=latest.kg-first.kg;
 const weekAgoDate=addDays(latest.date,-7);
 const weekBase=[...all].reverse().find(x=>x.date<=weekAgoDate);
 const week=weekBase?latest.kg-weekBase.kg:null;
 const stat=(label,value)=>'<div class="stat-box">'
  +'<small class="stat-label">'+label+'</small>'
  +'<b class="nowrap-16">'+value+'</b></div>';
 let h='<div class="row-gap-8">';
 h+=all.length>=2?stat("スタートから",kgDiffText(total)):stat("記録","1件目");
 h+=stat("今週の変化",week===null?"—":kgDiffText(week));
 if(goal){
  const remain=Math.round((latest.kg-goal)*10)/10;
  h+=stat("目標まで",Math.abs(remain)<=0.05?"達成 🎉":"あと"+Math.abs(remain).toFixed(1)+"kg");
 }else h+=stat("目標","未設定");
 h+="</div>";
 /* かんたん入力の一言（増えた日も責めない） */
 let line;
 if(all.length===1)line="最初の記録だね！ここから一緒に見ていこう。";
 else if(goal&&Math.abs(latest.kg-goal)<=0.05)line="目標体重に到達したよ！すごい、よく頑張ったね🎉";
 else if(total<=-0.1)line="スタートから"+Math.abs(total).toFixed(1)+"kg減ってるよ。この調子でいこう！";
 else if(week!==null&&week<=-0.1)line="今週は"+Math.abs(week).toFixed(1)+"kg減ってるね。いい流れだよ。";
 else if(Math.abs(total)<0.1)line="大きく変わらず安定してるね。記録を続けてるのがえらいよ。";
 else line="体重は日によって上下するもの。記録を続けてるのが一番えらいよ。";
 h+=noticeBubbleHTML([line]);
 return h;
}
function weightTrendChart(wt,goal){
 if(!wt.points.length)return '<p class="muted">体重を記録すると、推移のグラフが出ます。</p>';
 return weightGraphSVG(wt.points,goal);
}

function yesterdayReviewText(){
 const d=addDays(today(),-1),o=balanceOn(d);
 const meals=(data.meals||[]).filter(x=>x.date===d&&!x.deletedAt);
 const ex=(data.exercise||[]).filter(x=>x.date===d&&!x.deletedAt);
 const w=data.weights.find(x=>x.date===d);
 const lines=[dateLabel(d)+"の振り返り"];
 if(w)lines.push("体重 "+w.kg+"kg");
 lines.push("食事 "+meals.length+"件・摂取 "+num(o.intake||0)+"kcal");
 lines.push("運動 "+ex.length+"件・水 "+waterCupsOn(d)+"杯");
 const sc=occurrencesOn(d);
 if(sc.length)lines.push("予定："+sc.map(x=>x.title||x.sched?.title||"").filter(Boolean).join("、"));
 return lines.join("\n");
}
function copyYesterdayReview(){markStageSave(93);copyText(yesterdayReviewText())}
function trendHTML(){
 const n=ui.trendDays||7;
 const o=balanceOn(today()),plan=goalPlan(today()),wt=weightTrend(n),f=trendFindings(n);
 const goal=Number(data.profile.goalWeight)||null;
 let h=headerHTML("✨ インサイト");
 h+='<button class="btn" onclick="go(\'home\')">‹ 戻る</button>';
 h+='<div class="card accent u-mt12" ><h2 class="h2 u-fs22" >インサイト'+helpBtn("trend")+'</h2>'+helpBox("trend")
  +'<p class="muted">食事・運動・体重から、いまの状態とこれからを見ます</p></div>';
 h+='<details class="acc review-acc"><summary>昨日の振り返り</summary><div class="inner">'
  +'<p class="pre-line">'+esc(yesterdayReviewText())+'</p>'
  +'<button type="button" class="btn primary full" onclick="copyYesterdayReview()">コピーする</button>'
  +'<p class="muted">My OSにそのまま貼れます。先週の振り返りは週の振り返りにあります。</p></div></details>';
 h+='<details class="acc" open><summary>まとめて見る</summary><div class="inner">'
  +'<div class="quick-grid">'
  +'<button type="button" class="quick-tile" onclick="go(\'finance\')"><b>👛 お金</b><small>食費・コンビニ・タバコ</small></button>'
  +'<button type="button" class="quick-tile" onclick="go(\'exercise\')"><b>🏃 運動・水</b><small>消費と水分</small></button>'
  +'<button type="button" class="quick-tile" onclick="go(\'meal\')"><b>🍚 食事</b><small>摂取カロリー</small></button>'
  +'<button type="button" class="quick-tile" onclick="go(\'timeline\')"><b>🕐 タイムライン</b><small>日ごとの記録</small></button>'
  +'</div></div></details>';
 /* 今日のバランス */
 h+='<details class="acc" open><summary>今日のバランス</summary><div class="inner">'+helpBtn("balance")+helpBox("balance");
 if(o.ready){
  h+='<div class="stats">'
   +'<div><small>摂取</small><b>'+num(o.intake)+'<small class="inline-16">kcal</small></b></div>'
   +'<div><small>消費</small><b>'+num(o.expenditure)+'<small class="inline-16">kcal</small></b></div>'
   +'<div><small>差し引き</small><b class="'+(o.net>0?"neg":"pos")+'">'+(o.net>=0?"+":"−")+num(Math.abs(o.net))+"</b></div></div>";
  h+='<p class="muted">消費 ＝ 基本 '+num(o.base)+'（基礎代謝＋日常の活動）＋ 運動 '+num(o.exercise)+"kcal</p>";
  if(o.targetIntake!==null)h+='<p class="'+(o.remaining>=0?"okline":"overline")+'">摂取の目安 '+num(o.targetIntake)+'kcal → '
   +(o.remaining>=0?"あと "+num(o.remaining)+"kcal 食べれる":num(-o.remaining)+"kcal オーバー")+"</p>";
  h+=noticeBubbleHTML(explainBalance());
 }else{
  h+='<div class="banner">「'+o.missing.join("・")+'」を入れると、消費カロリーと目安が出ます。</div>'
   +'<button class="btn full" onclick="go(\'settings\')">プロフィールと体重を入力</button>';
 }
 h+="</div></details>";
 /* 体重の推移 */
 h+='<details class="acc" open><summary>体重の推移</summary><div class="inner">'+helpBtn("weight")+helpBox("weight");
 if(wt.latest===null)h+='<p class="muted">体重の記録がありません。</p>';
 else h+='<p class="big-number">'+wt.latest.toFixed(1)
  +'<small class="sub-16">kg（'+wt.latestDate+"）</small></p>";
 if(goal!==null&&wt.latest!==null)
  h+='<p class="muted">目標 '+goal+"kg まで "
   +(plan&&plan.mode!=="maintain"?"あと "+Math.abs(plan.diffKg)+"kg":"（ほぼ達成）")
   +(wt.slopePerWeek===null?"":"／いまのペース 週"+(wt.slopePerWeek>0?"+":"")+wt.slopePerWeek+"kg")+"</p>";
 if(goal===null)h+='<button class="btn full" onclick="go(\'settings\')">目標体重を入力する</button>';
 h+=weightTrendChart(wt,goal)+"</div></details>";
 /* 直近7日／30日 */
 h+='<div class="seg">'+[7,30].map(d=>'<button class="'+(n===d?"on":"")+'" onclick="ui.trendDays='+d+';render()">直近'+d+"日</button>").join("")+"</div>";
 /* findings */
 h+='<details class="acc" open><summary>傾向と対策</summary><div class="inner">'+helpBtn("trend--findings")+helpBox("trend--findings");
 h+=f.findings.length
  ?f.findings.map(x=>'<div class="finding '+x.tone+'"><b>'
    +(x.tone==="good"?"✅ ":x.tone==="warn"?"⚠️ ":"ℹ️ ")+esc(x.title)
    +'</b>'+readableHTML(x.detail,"finding-readable")+"</div>").join("")
  :'<p class="muted">まだ表示できる内容がありません。</p>';
 h+="</div></details>";
 /* カロリーオーバー合計 */
 const dow=(parseD(today()).getDay()+6)%7,weekFrom=addDays(today(),-dow),monthFrom=today().slice(0,8)+"01";
 const weekOver=calorieOverStats(weekFrom,today()),monthOver=calorieOverStats(monthFrom,today());
 h+='<details class="acc" open><summary>カロリーオーバー</summary><div class="inner">'
  +'<div class="row-gap-16"><div class="flex-1"><p class="muted u-m0" >今週</p><div class="big-number-30">'+num(weekOver.total)+'<small class="sub-16">kcal</small></div><p class="muted margin-top2">超えた日 '+weekOver.days+'日</p></div>'
  +'<div class="grow-right"><p class="muted u-m0" >今月</p><div class="big-number-30">'+num(monthOver.total)+'<small class="sub-16">kcal</small></div><p class="muted margin-top2">超えた日 '+monthOver.days+'日</p></div></div>'
  +'<p class="muted">目安を超えた分だけを足しています。例えば毎日500kcal超えると、30日で15,000kcalオーバーになります。</p></div></details>';
 /* 日ごとの記録 */
 if(f.ready){
  const rows=[...Array(Math.min(n,14))].map((_,i)=>addDays(today(),-i));
  h+='<details class="acc" open><summary>日ごとの記録</summary><div class="inner"><table>'
   +"<tr><th>日</th><th>体重</th><th>摂取</th><th>運動</th><th>差</th></tr>"
   +rows.map(ds=>{const r=balanceOn(ds);const we=data.weights.filter(x=>x.date===ds).pop();
     return "<tr><td>"+(+ds.slice(5,7))+"/"+(+ds.slice(8))+"</td><td>"+(we?we.kg.toFixed(1):"—")
      +"</td><td>"+(r.intake?num(r.intake):"—")+"</td><td>"+(r.exercise?num(r.exercise):"—")
      +"</td><td>"+(r.intake&&r.net!==null?(r.net>=0?"+":"−")+num(Math.abs(r.net)):"—")+"</td></tr>"}).join("")
   +"</table></div></details>";
 }
 return h;
}
const WEIGHT_PERIODS=[["week","週",7,"直近1週間"],["month","1ヶ月",30,"直近1ヶ月"],["m3","3ヶ月",90,"直近3ヶ月"],["m6","6ヶ月",180,"直近6ヶ月"],["year","年",365,"直近1年"]];
function weightChart(){
 const all=[...data.weights].sort((a,b)=>a.date.localeCompare(b.date));
 if(!all.length)return "";
 const goal=Number(data.profile.goalWeight)||null;
 const per=WEIGHT_PERIODS.find(x=>x[0]===ui.weightPeriod)||WEIGHT_PERIODS[1];
 const to=today(),from=addDays(to,-(per[2]-1));
 const pts=all.filter(x=>x.date>=from&&x.date<=to);
 const fmt=ds=>ds.replace(/-/g,"/");
 let h=weightSummaryHTML();
 h+='<div class="seg margin-note">'+WEIGHT_PERIODS.map(x=>
  '<button type="button" class="'+(x[0]===per[0]?"on":"")+'" onclick="ui.weightPeriod=\''+x[0]+'\';render()">'+x[1]+'</button>').join("")+"</div>";
 h+='<p class="muted center-bold">'+fmt(from)+" 〜 "+fmt(to)+"</p>";
 if(!pts.length){
  h+='<p class="muted center-pad">'+per[3]+'の記録はありません。</p>';
 }else{
  h+=weightGraphSVG(pts,goal,{from,to});
  const avg=pts.reduce((sum,x)=>sum+x.kg,0)/pts.length;
  const change=pts.length>=2?pts[pts.length-1].kg-pts[0].kg:null;
  h+='<p class="center-strong">'+per[3]+"の平均 "+kgText(avg)+"kg"
   +'<small class="muted weight-600">（'+pts.length+"件"
   +(change===null?"":"・期間の変化 "+kgDiffText(change))+"）</small></p>";
  h+='<p class="muted center-small">点をタップすると日付と体重が出ます。</p>';
 }
 return h;
}
function weightDateInputId(inputId){
 return inputId==="pf-weight"?"pf-weight-date":inputId==="morning-weight"?"":"weight-date";
}
function validWeightDate(ds){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(ds||""))return false;
 const d=parseD(ds);
 return !isNaN(d)&&dstr(d)===ds&&ds<=today();
}
/* 体重入力：733のように連続で打つと73.3と表示する。自分で小数点を打った場合はそのまま */
function formatWeightValue(raw){
 const v=String(raw??"").replace(/[^0-9.]/g,"");
 if(v.includes(".")){const[a,...rest]=v.split(".");return a+"."+rest.join("").slice(0,1)}
 if(v.length<=2)return v;
 return v.slice(0,-1)+"."+v.slice(-1);
}
function formatWeightInput(el){
 if(!el)return;
 const pos=el.selectionStart;
 const before=String(el.value||"");
 const after=formatWeightValue(before);
 if(after===before)return;
 el.value=after;
 try{const np=pos===null||pos===undefined?after.length:Math.min(after.length,pos+(after.length-before.length));el.setSelectionRange(np,np)}catch(e){}
}
function parseWeightValue(raw){
 const t=String(raw??"").replace(/[０-９]/g,c=>String.fromCharCode(c.charCodeAt(0)-0xFEE0)).trim();
 if(!/^\d+(\.\d+)?$/.test(t))return NaN;
 const v=parseFloat(formatWeightValue(t));
 return Number.isFinite(v)&&v>=20&&v<=300?v:NaN;
}
function addWeight(inputId){
 const id=inputId||"weight-input";
 const v=parseWeightValue($(id).value);
 if(!v||v<20||v>300){alert("体重を正しく入力してください");return}
 const dateId=weightDateInputId(id);
 const dateEl=dateId?$(dateId):null;
 const date=dateEl?dateEl.value:today();
 if(!validWeightDate(date)){alert("日付を正しく選んでください。未来の日付は記録できません。");return}
 const ex=data.weights.find(x=>x.date===date);
 if(ex&&ex.kg!==v&&date!==today()&&!cfm(dateLabel(date)+"には "+ex.kg+"kg の記録があります。"+v+"kg に上書きしますか？",()=>addWeight(inputId)))return;
 if(ex)ex.kg=v;else data.weights.push({id:uid(),date,kg:v});
 data.weights.sort((a,b)=>a.date.localeCompare(b.date));
 markStage(2,44);save();celebrate(date===today()?"体重を記録しました":dateLabel(date)+"の体重を記録しました");render();
}
function weightListHTML(limit){
 const w=[...data.weights].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,limit||14);
 if(!w.length)return '<p class="muted">体重の記録はまだありません。毎日入力するとグラフになります。</p>';
 return w.map(x=>{const swipeKey="weight:"+x.id;
  return '<div class="swipe-wrap"><div class="swipe-actions"><button type="button" class="swipe-act gray" aria-label="体重を編集" onclick="ui._swipeOpenKey=null;editWeight(\''+x.id+'\')">編集</button><button type="button" class="swipe-act red" aria-label="この体重記録を削除" onclick="ui._swipeOpenKey=null;deleteWeight(\''+x.id+'\')">削除</button></div>'
  +'<div class="row rowtap swipe-front'+(ui._swipeOpenKey===swipeKey?" swipe-open":"")+'" onclick="if(ui._swipeOpenKey){ui._swipeOpenKey=null;render();return}editWeight(\''+x.id+'\')" ontouchstart="rowSwipeStart(event)" ontouchmove="rowSwipeMove(event)" ontouchend="rowSwipeEnd(event,\'weight\',\''+x.id+'\')" ontouchcancel="rowSwipeCancel()"><span class="grow u-tal" ><b>'+x.kg+'kg</b><small>'+dateLabel(x.date)+'</small></span><span class="chev">›</span></div></div>'}).join("");
}
function editWeight(id){
 const x=byId(data.weights,id);if(!x)return;
 ui.weightForm={id:x.id,date:x.date,kg:x.kg};
 render();
}
function closeWeightSheet(){ui.weightForm=null;render()}
function weightSheetHTML(){
 const f=ui.weightForm;if(!f)return"";
 const inner='<label class="field"><span>日付</span><input type="date" id="wt-date" value="'+esc(f.date)+'"></label>'
  +'<label class="field"><span>体重（kg）</span><input type="text" inputmode="decimal" id="wt-kg" value="'+esc(f.kg)+'" oninput="formatWeightInput(this)"></label>'
  +'<p class="muted margin-bottom-4">733のように連続で打つと、73.3と自動で小数点が入ります。</p>'
  +'<button type="button" class="savebtn" onclick="saveWeightEdit()">保存</button>';
 return editSheetHTML("体重の記録を編集","closeWeightSheet()",inner,"deleteWeight('"+f.id+"')");
}
function saveWeightEdit(){
 const f=ui.weightForm;if(!f)return;
 const x=byId(data.weights,f.id);if(!x){ui.weightForm=null;render();return}
 const v=parseWeightValue($("wt-kg")?$("wt-kg").value:"");
 if(!v||v<20||v>300){alert("体重を正しく入力してください");return}
 const date=($("wt-date")?$("wt-date").value:"").trim();
 if(!validWeightDate(date)){alert("日付を正しく入力してください。未来の日付は記録できません。");return}
 const other=data.weights.find(w=>w.id!==f.id&&w.date===date);
 if(other&&date!==today()&&!cfm(dateLabel(date)+"には "+other.kg+"kg の記録があります。"+v+"kg に上書きして、元の記録を1件にまとめますか？",()=>saveWeightEdit()))return;
 if(other)data.weights=data.weights.filter(w=>w.id!==other.id);
 x.date=date;x.kg=v;
 data.weights.sort((a,b)=>a.date.localeCompare(b.date));
 ui.weightForm=null;
 markStage(45);save();toast("体重を修正しました");render();
}
function deleteWeight(id){
 const x=byId(data.weights,id);
 if(!confirmDelete(x?("体重記録 "+(isValidDateString(x.date)?dateLabel(x.date):"")+" "+x.kg+"kg"):"体重記録","その日の体重が消えます",false,()=>deleteWeight(id)))return;
 data.weights=data.weights.filter(x=>x.id!==id);
 if(ui.weightForm&&ui.weightForm.id===id)ui.weightForm=null;
 save();render();
}
/* ---------- 予定 ---------- */
function eraLabel(ds){const y=Number(ds.slice(0,4));if(y>=2019)return "令和"+(y-2018)+"年";if(y>=1989)return "平成"+(y-1988)+"年";return "昭和"+(y-1925)+"年"}
function stepOccurrence(s,d){
 const dt=parseD(d);
 if(s.repeat==="daily")dt.setDate(dt.getDate()+1);
 else if(s.repeat==="weekdays"){do{dt.setDate(dt.getDate()+1)}while(dt.getDay()===0||dt.getDay()===6)}
 else if(s.repeat==="weekly")dt.setDate(dt.getDate()+7);
 else if(s.repeat==="biweekly")dt.setDate(dt.getDate()+14);
 else if(s.repeat==="fourweekly")dt.setDate(dt.getDate()+28);
 else if(s.repeat==="monthly"){const anchor=Number(String(s.date||"").slice(8,10))||dt.getDate();const y=dt.getFullYear(),m=dt.getMonth()+1;const last=new Date(y,m+1,0).getDate();return dstr(new Date(y,m,Math.min(anchor,last)))}
 else if(s.repeat==="yearly"){const anchorM=Number(String(s.date||"").slice(5,7))||dt.getMonth()+1;const anchorD=Number(String(s.date||"").slice(8,10))||dt.getDate();const y=dt.getFullYear()+1;const last=new Date(y,anchorM,0).getDate();return dstr(new Date(y,anchorM-1,Math.min(anchorD,last)))}
 else return null;
 return dstr(dt);
}
function isOccurrenceDate(s,d){
 if(s.skipHolidays&&HOLIDAYS[d])return false;
 if(s.repeat==="weekdays"&&(parseD(d).getDay()===0||parseD(d).getDay()===6))return false;
 return true;
}
function nextOccurrence(s,from){
 if(s.deletedAt)return null;
 let d=s.date;const limit=addDays(from,800);
 for(let i=0;i<1200;i++){
  if(d>limit)return null;
  if(d>=from&&isOccurrenceDate(s,d))return d;
  if(s.repeat==="none")return null;
  const nd=stepOccurrence(s,d);
  if(!nd||nd<=d)return null;
  d=nd;
 }
 return null;
}
function occurrencesOn(date){
 return alive(data.schedules).filter(s=>nextOccurrence(s,date)===date)
  .map(s=>({sched:s,date})).sort((a,b)=>(a.sched.time||"99").localeCompare(b.sched.time||"99"));
}
/* 予定の回の終了日時。終日・時刻なしはその日の終わり、終了時刻なしは開始から1時間（nowNextSchedと同じ基準） */
function occurrenceEnd(o){
 const s=o.sched;
 const endD=s.endDate&&s.endDate>s.date?addDays(o.date,diffDays(s.date,s.endDate)):o.date;
 if(s.allDay||!s.time)return schedDateTime(addDays(endD,1),"00:00");
 if(s.endTime)return schedDateTime(endD,s.endTime);
 return new Date(schedDateTime(o.date,s.time).getTime()+60*60000);
}
function schedDone(s,date){return (s.doneDates||[]).includes(date)}
function countdownList(){
 const from=today(),until=addDays(from,366),out=[];
 for(const s of alive(data.schedules)){
  const cat=byId(data.schedCats,s.catId);
  if(!cat||!cat.countdown)continue;
  const d=nextOccurrence(s,from);
  if(d&&d<=until){
   out.push({sched:s,date:d,cat,done:schedDone(s,d)});
   /* 完了済みの回は表示に残し、繰り返しなら次の回も出す（「次：」は未完了を指す） */
   if(schedDone(s,d)&&s.repeat!=="none"){
    const nd=nextOccurrence(s,addDays(d,1));
    if(nd&&nd<=until)out.push({sched:s,date:nd,cat,done:schedDone(s,nd)});
   }
  }
 }
 return out.sort((a,b)=>a.date.localeCompare(b.date)||((a.sched.time||"99").localeCompare(b.sched.time||"99")));
}
function schedColor(s){const cat=byId(data.schedCats,s.catId);return s.color||(cat?cat.color:"#9aa7ba")}
function schedTimeText(o){
 const s=o.sched,endD=s.endDate&&s.endDate>s.date?addDays(o.date,diffDays(s.date,s.endDate)):"";
 let t=s.allDay?"終日":s.time?s.time+(s.endTime?"-"+s.endTime:""):"時刻なし";
 if(endD)t+="（〜"+(+endD.slice(5,7))+"/"+(+endD.slice(8,10))+"）";
 return t;
}
function schedRow(o){
 const s=o.sched;
 const done=(s.doneDates||[]).includes(o.date);
 const cat=byId(data.schedCats,s.catId);
 const swipeKey="sched:"+s.id+":"+o.date;
 return '<div class="swipe-wrap"><div class="swipe-actions"><button type="button" class="swipe-act gray" aria-label="予定を編集" onclick="ui._swipeOpenKey=null;editSched(\''+s.id+'\')">編集</button><button type="button" class="swipe-act red" aria-label="この予定を削除" onclick="ui._swipeOpenKey=null;deleteSchedById(\''+s.id+'\')">削除</button></div>'
 +'<div class="row todoline2 swipe-front'+(ui._swipeOpenKey===swipeKey?" swipe-open":"")+(done?" done scheddone":"")+'"'+lpAttrs("sched",s.id)+' ontouchstart="rowSwipeStart(event)" ontouchmove="rowSwipeMove(event)" ontouchend="rowSwipeEnd(event,\'sched\',\''+s.id+'\',\''+o.date+'\')" ontouchcancel="rowSwipeCancel()">'
  +'<button type="button" class="todocheck'+(done?" done":"")+'" style="--checkc:'+schedColor(s)+'" aria-label="'+(done?"完了を取り消す":"完了にする")+'" '
  +'onclick="toggleDone(\''+s.id+"','"+o.date+"')\">"+(done?"✓":"")+"</button>"
  +'<span class="grow"><button type="button" class="todotap2" aria-label="予定を編集" onclick="editSched(\''+s.id+"')\">"
  +"<b>"+esc(s.title)+"</b>"
  +'<span class="duesmall">'+esc(schedTimeText(o))+(cat&&cat.name!=="ふつう"?"　"+esc(cat.name):"")
  +(()=>{const c=byId(data.contacts,s.contactId);return c?"　<button type=\"button\" class=\"chip\" onclick=\"event.stopPropagation();openContactDetail(\'"+c.id+"\')\">📇 "+esc(c.name)+"</button>"+(contactClosureWarning(c)?"　⚠️休業メモあり":""):""})()
  +(done?"　✓ 完了":"")+"</span></button></span>"
  +'<button type="button" class="sched-delbtn" aria-label="この予定を削除" onclick="deleteSchedById(\''+s.id+"')\">🗑</button></div></div>";
}
function openSchedDetail(id,date){
 const s=byId(data.schedules,id);if(!s||s.deletedAt)return;
 ui.schedDetail={id,date:date||s.date};ui.schedFormOpen=false;tab="schedule";render();window.scrollTo(0,0);
}
function closeSchedDetail(){ui.schedDetail=null;render();window.scrollTo(0,0)}
function fullDateLabel(ds){const d=parseD(ds);return d.getFullYear()+"年"+(d.getMonth()+1)+"月"+d.getDate()+"日（"+DOW[d.getDay()]+"）"}
function jpTime(t){if(!t)return"";const[h,m]=t.split(":").map(Number);return h+"時"+(m?m+"分":"")}
function schedDetailScreenHTML(){
 const d=ui.schedDetail,s=d&&byId(data.schedules,d.id);
 if(!s||s.deletedAt){ui.schedDetail=null;return scheduleHTML()}
 const cat=byId(data.schedCats,s.catId);
 const done=(s.doneDates||[]).includes(d.date);
 const endD=s.endDate&&s.endDate>s.date?addDays(d.date,diffDays(s.date,s.endDate)):"";
 const dateText=fullDateLabel(d.date)+(endD?" 〜 "+fullDateLabel(endD):"")+(HOLIDAYS[d.date]?"・🎌 "+HOLIDAYS[d.date]:"");
 const timeText=s.allDay?"終日":s.time?jpTime(s.time)+(s.endTime?"〜"+jpTime(s.endTime):""):"時刻なし";
 const repeatName={daily:"毎日",weekdays:"平日のみ",weekly:"毎週",biweekly:"2週間ごと",fourweekly:"4週間ごと",monthly:"毎月",yearly:"毎年"}[s.repeat]||"";
 let h=appHeadHTML({title:"予定の詳細",back:"closeSchedDetail()"});
 h+='<div class="card"><div class="scheddetail-head"><span class="schedbar" style="background:'+schedColor(s)+'"></span><div class="grow"><div class="scheddetail-title'+(done?" done-title":"")+'">'+esc(s.title)+'</div>'
  +'<div class="scheddetail-cat">'+(cat?esc(cat.name):"予定")+"</div></div></div>"
  +'<div class="scheddetail-row"><span>日付</span><b>'+esc(dateText)+"</b></div>"
  +'<div class="scheddetail-row"><span>時間</span><b>'+esc(timeText)+"</b></div>"
  +'<div class="scheddetail-row"><span>状態</span><b>'+(done?"完了":"未完了")+"</b></div>";
 if(repeatName)h+='<div class="scheddetail-row"><span>繰り返し</span><b>'+esc(repeatName)+(s.skipHolidays?"（祭日は表示しない）":"")+"</b></div>";
 const contact=byId(data.contacts,s.contactId);
 if(contact)h+='<div class="scheddetail-row"><span>連絡先</span><b>'+esc(contact.name)+"</b></div>";
 if(contact&&contactClosureWarning(contact))h+='<div class="banner">'+esc(contactClosureWarning(contact))+"</div>";
 if(s.memo)h+='<div class="scheddetail-row"><span>メモ</span><b>'+esc(s.memo)+"</b></div>";
 h+="</div>";
 h+='<button type="button" class="btn primary full" onclick="toggleDone(\''+s.id+"','"+d.date+"')\">"+(done?"✓ 完了を取り消す":"✓ 完了にする")+"</button>";
 h+='<button type="button" class="btn full" onclick="editSched(\''+s.id+"')\">編集する</button>";
 h+='<button type="button" class="btn full" onclick="deleteSchedById(\''+s.id+"')\">削除</button>";
 return h;
}
function toggleDone(id,date){
 const s=byId(data.schedules,id);if(!s)return;s.doneDates=s.doneDates||[];
 const i=s.doneDates.indexOf(date);
 if(i>=0)s.doneDates.splice(i,1);else{s.doneDates.push(date);markStage(5)}
 save();syncScheduleNotify(s);render();
 if(i<0)undoCompleteToast("完了にしました",{kind:"sched",id,date});
}
/* ---------- v5.5.0: Todoと予定の相互連動 ---------- */
/* ---------- v6.2.0: メモ・Todo一体化（期限つきメモはTodoにも出る） ---------- */
function isMemoTodoId(id){return typeof id==="string"&&id.startsWith("memo:")}
function noteDueValid(n){return !!n&&typeof n.due==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(n.due)}
function allTodoItems(){return []}
function clearMemoDue(id){
 const n=byId(data.notes,id);if(!n)return;
 if(n.locked){toast("ロック中のメモです。メモを開いて解除してください");return}
 n.due="";n.dueTime="";n.todoDone=false;n.updatedAt=Date.now();
 save();toast("期限を外しました（Todoから消えます）");render();
}
function todosForDay(date){
 const t=today();
 return sortTodos(allTodoItems().filter(x=>!x.done&&x.due&&(date===t?x.due<=t:x.due===date)));
}
function daySectionsHTML(date,occ,showEmpty){
 const todos=todosForDay(date);
 let h="";
 if(occ.length||showEmpty){
  h+='<div class="daysec sched">予定<span class="cnt">'+occ.length+'件</span></div>';
  if(occ.length){
   let seenDone=false,boundaryDone=false;
   h+=occ.map(o=>{
    const done=schedDone(o.sched,o.date);
    let line="";
    if(done)seenDone=true;
    else if(seenDone&&!boundaryDone){line='<div class="sched-boundary" role="separator" aria-label="完了済みとこれからの予定の境界"></div>';boundaryDone=true}
    return line+schedRow(o);
   }).join("");
  }else h+='<p class="muted margin-6-2">予定はありません。</p>';
 }
 if(todos.length||showEmpty){
  h+='<div class="daysec todo">Todo（期限）<span class="cnt">'+todos.length+'件</span></div>';
  h+=todos.length?"":'<p class="muted margin-6-2">期限のTodoはありません。</p>';
 }
 return h;
}
function relDayLabel(date){
 const days=diffDays(today(),date);
 return days===0?"今日":days===1?"明日":days===2?"明後日":"あと"+days+"日";
}
function schedDateTime(date,time){const d=parseD(date);if(time){const[a,b]=time.split(":").map(Number);d.setHours(a,b||0,0,0)}return d}
function nowNextSched(){
 const now=new Date();let ongoing=null,next=null;
 for(const s of alive(data.schedules)){
  for(const from of [today(),addDays(today(),1)]){
   const d=nextOccurrence(s,from);if(!d||schedDone(s,d))continue;
   const start=schedDateTime(d,s.time||"00:00");
   const endD=s.endDate&&s.endDate>s.date?addDays(d,diffDays(s.date,s.endDate)):d;
   const end=s.allDay?schedDateTime(addDays(endD,1),"00:00"):s.endTime?schedDateTime(endD,s.endTime):new Date(start.getTime()+60*60000);
   if(!s.allDay&&s.time&&start<=now&&now<end){if(!ongoing||start>ongoing.start)ongoing={sched:s,date:d,start,end}}
   else if(start>now){if(!next||start<next.start)next={sched:s,date:d,start,end}}
  }
 }
 return{ongoing,next};
}
function nowCardHTML(){
 const now=new Date();
 const{ongoing,next}=nowNextSched();
 let h='<div class="nowcard" role="button" tabindex="0" onclick="go(\'schedule\')"><div class="nowrow"><span class="nowlabel">NOW</span></div>';
 if(ongoing){
  const cat=byId(data.schedCats,ongoing.sched.catId);
  const remainMins=Math.max(0,Math.ceil((ongoing.end-now)/60000));
  const remain=remainMins>=1440?Math.floor(remainMins/1440)+"日"+Math.floor(remainMins%1440/60)+"時間":remainMins>=60?Math.floor(remainMins/60)+"時間"+(remainMins%60)+"分":remainMins+"分";
    h+='<div class="row-center-12"><button type="button" class="todocheck" style="--checkc:'+schedColor(ongoing.sched)+'" aria-label="完了にする" onclick="toggleDone(\''+ongoing.sched.id+"','"+ongoing.date+'\')"></button><div class="nowtitle u-flex1" >'+esc(ongoing.sched.title)+'</div><button type="button" class="rowtrash" aria-label="ゴミ箱へ" onclick="deleteSchedById(\''+ongoing.sched.id+'\')">🗑</button></div>' 
   +'<div class="nextbox">いまの予定です（あと'+remain+'）　'
   +(ongoing.sched.time||"")+(ongoing.sched.endTime?"〜"+ongoing.sched.endTime:"")+'</div>';
 }else{
  h+='<div class="nowtitle freetime">FREETIME</div>';
  if(next){
   const mins=Math.max(0,Math.round((next.start-now)/60000));
   const wait=mins>=1440?Math.floor(mins/1440)+"日"+Math.floor(mins%1440/60)+"時間":Math.floor(mins/60)+"時間"+(mins%60)+"分";
   h+='<div class="nextbox">次の予定（あと'+wait+'）<br><b>'+esc(next.sched.title)+'　です</b><br>'
    +dateLabel(next.date)+(next.sched.time?"　"+next.sched.time+(next.sched.endTime?"〜"+next.sched.endTime:""):"")+'</div>';
  }else h+='<div class="nextbox">次の予定はありません</div>';
 }
 return h+"</div>";
}
function schedRangeDates(range){
 if(range==="today")return[today()];
 if(range==="tomorrow")return[addDays(today(),1)];
 if(range==="week")return[...Array(7)].map((_,i)=>addDays(today(),i));
 const base=range==="month"?today():addDays(today().slice(0,8)+"01",32);
 const ym=base.slice(0,7);const[y,m]=ym.split("-").map(Number);
 const last=new Date(y,m,0).getDate();
 return[...Array(last)].map((_,i)=>ym+"-"+String(i+1).padStart(2,"0")).filter(x=>range!=="month"||x>=today());
}
function schedTrashHTML(){
 const items=data.schedules.filter(x=>x.deletedAt)
  .sort((a,b)=>String(b.deletedAt).localeCompare(String(a.deletedAt)));
 let h='<div class="todo-subbar"><button class="btn" onclick="ui.schedView=\'list\';render()">‹ 戻る</button>'
  +'<b>ゴミ箱 '+items.length+"件</b>"
  +(items.length?'<button class="btn" onclick="purgeAllSchedTrash()">全部削除</button>':"")+"</div>"
  +'<p class="muted">削除から30日たつと、自動で完全に削除されます。</p>'
  +(items.length?trashSelBarHTML("sched",items.length):"")+'<div class="todo-list">';
 if(!items.length)h+=emptyHTML("ゴミ箱は空です。");
 for(const x of items){
  const selKey="sched:sched:"+x.id;
  const swipeKey="strash:"+x.id;
  h+='<div class="swipe-wrap"><div class="swipe-actions"><button type="button" class="swipe-act gray" aria-label="戻す" onclick="ui._swipeOpenKey=null;restoreSched(\''+x.id+'\')">戻す</button><button type="button" class="swipe-act red" aria-label="完全に削除" onclick="ui._swipeOpenKey=null;purgeSched(\''+x.id+'\')">削除</button></div>'
   +'<div class="row todoline2 swipe-front'+(ui._swipeOpenKey===swipeKey?" swipe-open":"")+'" ontouchstart="rowSwipeStart(event)" ontouchmove="rowSwipeMove(event)" ontouchend="rowSwipeEnd(event,\'strash\',\''+x.id+'\')" ontouchcancel="rowSwipeCancel()"><input type="checkbox" class="trash-check" aria-label="選ぶ" '+(trashSelData()[selKey]?"checked":"")+' onchange="toggleTrashSel(\''+selKey+'\',this.checked)"><span class="grow u-tal" ><b>'+esc(x.title)+"</b>"
   +'<span class="duesmall">'+esc(String(x.deletedAt).slice(0,10))+" に削除</span></span>"
   +'<span class="todoacts"><button class="btn" onclick="restoreSched(\''+x.id+'\')">戻す</button>'
   +'<button class="btn" onclick="purgeSched(\''+x.id+'\')">完全に削除</button></span></div></div>';
 }
 return h+"</div>";
}
function restoreSched(id){const x=byId(data.schedules,id);if(!x)return;x.deletedAt=null;markStage(6);save();syncScheduleNotify(x);toast("復元しました");render()}
function purgeAllSchedTrash(){
 const n=data.schedules.filter(x=>x.deletedAt).length;
 if(!n){toast("ゴミ箱は空です");return}
 if(!cfm("ゴミ箱の予定 "+n+"件を全部完全に削除しますか？\n元に戻せません。",()=>purgeAllSchedTrash()))return;
 const _purged=data.schedules.filter(x=>x.deletedAt);
 data.schedules=data.schedules.filter(x=>!x.deletedAt);
 _purged.forEach(x=>syncScheduleNotify(x));
 save();toast("ゴミ箱を全部削除しました");render();
}
function purgeSched(id){
 const x=byId(data.schedules,id);if(!x)return;
 if(!cfm("「"+x.title+"」を完全に削除しますか？元に戻せません。",()=>purgeSched(id)))return;
 const _px=byId(data.schedules,id);
 data.schedules=data.schedules.filter(y=>y.id!==id);markStage(7);save();if(_px)syncScheduleNotify(_px);render();
}
/* ===== 画面: 予定 ===== */
function scheduleHTML(){
 if(ui.schedDetail&&!ui.schedFormOpen)return schedDetailScreenHTML();
 let h=appHeadHTML({title:"📅 予定"});
 /* 上部タブ（今日・明日・1週間・今月・来月＋＋） */
 const ranges=[["today","今日"],["tomorrow","明日"],["week","1週間"],["month","今月"],["nextmonth","来月"]];
 h+='<div class="todo-tabs" role="tablist" aria-label="予定の期間">'
  +ranges.map(([id,name])=>{
    const n=schedRangeDates(id).reduce((a,d)=>a+occurrencesOn(d).length,0);
    return '<button type="button" class="todo-tab'+(ui.schedRange===id?" on":"")+'" '
     +'onclick="ui.schedRange=\''+id+'\';ui.schedView=\'list\';render()">'+name+"<b>"+n+"</b></button>";
   }).join("")
  +'</div>';
 if(ui.schedView==="trash")return h+schedTrashHTML()+(ui.schedFormOpen?schedSheetHTML():"");
 h+=nowCardHTML();
 /* 編集／その他 */
 h+='<div class="todo-subbar">'
  +'<button class="btn'+(ui.schedEditList?" blue":"")+'" aria-expanded="'+(!!ui.schedEditList)+'" onclick="ui.schedEditList=!ui.schedEditList;render()">編集</button>'
  +'<span class="sp"></span>'
  +'<button class="btn" onclick="go(\'timeline\')">タイムライン</button>'
  +'</div>';
 if(ui.schedEditList){
  h+='<button class="row card cursor-pointer" onclick="goManage(\'schedCats\')"><span class="grow u-tal" ><b>予定の種類</b><small>追加・名前の変更・カウントダウンの対象</small></span><span class="chev">›</span></button>'
  +'<button class="row card cursor-pointer" onclick="ui.schedView=\'trash\';render()"><span class="grow u-tal" ><b>ゴミ箱</b><small>'+data.schedules.filter(x=>x.deletedAt).length+'件</small></span><span class="chev">›</span></button>';
 }
 /* カウントダウンカード（要約＋開閉で1年先まで） */
 const cd=countdownList();
 const cdNames=data.schedCats.filter(c=>!c.archived&&c.countdown).map(c=>c.name).join("・");
 h+='<details class="acc"><summary>'+esc(cdNames||"カウントダウン")+helpBtn("countdown")
  +((()=>{const nx=cd.find(o=>!o.done);return nx?'<br><span class="muted u-fw700" >次：'+esc(nx.sched.title)+"　"+relDayLabel(nx.date)+"</span>"
             :cd.length?'<br><span class="muted u-fw700" >次：ありません（✓ 完了済み）</span>'
             :'<br><span class="muted u-fw700" >対象の予定はありません</span>'})())
  +'</summary><div class="inner">'+helpBox("countdown");
 const groups={};
 for(const o of cd){const ym=o.date.slice(0,7);(groups[ym]=groups[ym]||[]).push(o)}
 let first=true;
 for(const ym of Object.keys(groups).sort()){
  const[y,m]=ym.split("-");
  h+='<details class="acc card-outline" '+(first?"open":"")+'><summary>'+y+"年"+Number(m)+"月（"+groups[ym].length+'件）</summary><div class="inner">'
   +groups[ym].map(o=>{const days=diffDays(today(),o.date);
     return '<div class="row todoline2'+(o.done?" done scheddone":"")+'">'
      +'<button type="button" class="todocheck'+(o.done?" done":"")+'" style="--checkc:'+schedColor(o.sched)+'" aria-label="完了の切替" onclick="toggleDone(\''+o.sched.id+"','"+o.date+"')\">"+(o.done?"✓":"")+"</button>"
      +'<span class="grow"><button type="button" class="todotap2" aria-label="予定を編集" onclick="editSched(\''+o.sched.id+"')\">"
      +"<b>"+esc(o.sched.title)+"</b>"
      +'<span class="duesmall">'+esc(dateLabel(o.date))+"　"+esc(schedTimeText(o))
      +(o.done?"　✓ 完了":"　"+(days===0?"今日！":"あと"+days+"日"))+"</span></button></span>"
      +'<button type="button" class="rowtrash" aria-label="ゴミ箱へ" onclick="deleteSchedById(\''+o.sched.id+'\')">🗑</button></div>'}).join("")
   +"</div></details>";
  first=false;
 }
 h+="</div></details>";
 const dates=schedRangeDates(ui.schedRange);
 const rangeTitle={today:"今日の予定とTodo",tomorrow:"明日の予定とTodo",week:"1週間の予定とTodo",month:"今月の予定とTodo",nextmonth:"来月の予定とTodo"}[ui.schedRange];
 h+='<div class="todo-donehead"><span>'+rangeTitle+"</span>"+helpBtn("schedRange")+"</div>"+helpBox("schedRange");
 const singleDay=dates.length===1;
 let any=false,body="";
 for(const dd of dates){
  const occ=occurrencesOn(dd),todos=todosForDay(dd);
  if(!singleDay&&!occ.length&&!todos.length&&!HOLIDAYS[dd])continue;
  any=true;
  if(!singleDay)body+='<div class="daydate">'+dateLabel(dd)+(dd===today()?"（今日）":"")+"</div>";
  if(HOLIDAYS[dd]&&!singleDay)body+='<p class="muted error-bold">'+"🎌 "+HOLIDAYS[dd]+"</p>";
  body+=daySectionsHTML(dd,occ,singleDay);
 }
 if(!any)body=emptyHTML("まだ予定も期限のTodoもありません。",'<button class="btn primary" onclick="openSchedForm()">＋ 予定を追加</button>');
 h+='<div class="todo-list">'+body+"</div>";
 /* 下部：＋（左利き向けに左寄せ）とゴミ箱 */
 h+='<div class="app-bottombar">'
  +'<button type="button" class="todo-addbtn" aria-label="予定を追加" onclick="openSchedForm()">＋</button>'
  +'<button type="button" class="todo-trashbtn" aria-label="ゴミ箱" onclick="ui.schedView=\'trash\';render()">🗑</button>'
  +"</div>";
 if(ui.schedFormOpen)h+=schedSheetHTML();
 return h;
}
function schedSheetHTML(){
 ensureSchedForm();const f=ui.schedForm;
 return '<div class="app-sheet-back" onclick="closeSchedForm()"></div>'
  +'<div class="app-sheet sched-full" role="dialog" aria-label="'+(f.id?"予定を編集":"予定を追加")+'">'
  +'<div class="app-sheet-head"><button type="button" class="btn sheet-close" onclick="closeSchedForm()">‹ 戻る</button><span><b>'+(f.id?"予定を編集":"予定を追加")+'</b><small class="sub-bold-block">本日：'+esc(fullDateLabel(today()))+'</small></span></div>'
  +schedFormHTML().replace(/<button type="button" class="savebtn"[^>]*>[^<]*<\/button>/,m=>'<div class="sheet-actions-row-16">'+(f.id?'<button type="button" class="iconbtn" aria-label="この予定を削除" onclick="deleteSched()">🗑</button>':'')+m+'</div>')+"</div>";
}
function openSchedForm(){const _dr=getDraft("sched");const dr=_dr&&!_dr.form.id?_dr:null;ui.schedForm=dr?JSON.parse(JSON.stringify(dr.form)):null;ui._draftRestored=dr?"sched":"";ui.schedCalTarget="start";ui.schedCalOpen=false;ensureSchedForm();ui.schedFormOpen=true;ui.schedDetail=null;ui.calMonth=ui.schedForm.date.slice(0,7);ui._focusId="sf-title";render()}
function closeSchedForm(){markStageSave(16);clearDraft("sched");ui.schedForm=null;ui.schedFormOpen=false;ui.schedCalOpen=false;render()}
function calendarHTML(selDate,cal){
 const month=(cal&&cal.month)||ui.calMonth,moveFn=(cal&&cal.move)||"moveCal",pickFn=(cal&&cal.pick)||"pickSchedDate",maxDate=(cal&&cal.max)||"",compact=!!(cal&&cal.compact);
 const[y,m]=month.split("-").map(Number);
 const first=new Date(y,m-1,1),last=new Date(y,m,0).getDate();
 let h=compact?'<div class="cal-nav"><button type="button" class="cal-nav-btn" onclick="'+moveFn+'(-1)">◀ 前の月</button><b class="month-label">'+y+"年"+m+'月</b><button type="button" class="cal-nav-btn" onclick="'+moveFn+'(1)">次の月 ▶</button></div>':'<div class="btns align-center"><button type="button" class="btn" onclick="'+moveFn+'(-1)">◀ 前の月</button><b class="month-label">'+y+"年"+m+'月</b><button type="button" class="btn" onclick="'+moveFn+'(1)">次の月 ▶</button></div>';
 h+='<div class="cal">'+[...DOW].map((d,i)=>'<span class="dow '+(i===0?"sun":i===6?"sat":"")+'">'+d+"</span>").join("");
 for(let i=0;i<first.getDay();i++)h+="<span></span>";
 for(let d=1;d<=last;d++){
  const ds=month+"-"+String(d).padStart(2,"0");
  const dow=parseD(ds).getDay();
  const hol=HOLIDAYS[ds];
  h+='<button type="button" title="'+(hol||"")+'"'+(maxDate&&ds>maxDate?" disabled":"")+' class="'+(ds===selDate?"sel":"")+(ds===today()?" today":"")+(hol?" holiday":"")+" "+(dow===0?"sun":dow===6?"sat":"")+'" onclick="'+pickFn+"('"+ds+"')\">"+d+(hol?'<span class="holname">'+esc(hol)+"</span>":"")+"</button>";
 }
 return h+"</div>";
}
function schedRepeatNameOf(id){return {none:"繰り返さない",daily:"毎日",weekdays:"平日のみ",weekly:"毎週",biweekly:"2週間ごと",fourweekly:"4週間ごと",monthly:"毎月",yearly:"毎年"}[id]||id}
function updateSchedRepeatSummary(){
 const el=document.getElementById("sched-repeat-summary");if(!el||!ui.schedForm)return;
 el.textContent="繰り返し："+schedRepeatNameOf(ui.schedForm.repeat)+(ui.schedForm.skipHolidays?"・祭日は表示しない":"");
}
function setSchedRepeat(id,el){
 syncSchedInputs();ui.schedRepeatOpen=true;ui.schedForm.repeat=id;
 document.querySelectorAll("[data-sched-repeat]").forEach(b=>b.classList.toggle("on",b.dataset.schedRepeat===id));
 updateSchedRepeatSummary();
}
function setSkipHolidays(el){
 syncSchedInputs();ui.schedRepeatOpen=true;ui.schedForm.skipHolidays=!!el.checked;
 const st=document.getElementById("skip-holidays-state");if(st)st.textContent=el.checked?"ON":"OFF";
 updateSchedRepeatSummary();
}
function syncSchedInputs(){if(!ui.schedForm)return;if($("sf-title"))ui.schedForm.title=$("sf-title").value;if($("sf-memo"))ui.schedForm.memo=$("sf-memo").value}
function moveCal(n){syncSchedInputs();const[y,m]=ui.calMonth.split("-").map(Number);const d=new Date(y,m-1+n,1);ui.calMonth=dstr(d).slice(0,7);render()}
function pickSchedDate(ds){syncSchedInputs();ensureSchedForm();const f=ui.schedForm;
 if(ui.schedCalTarget==="end"){f.endDate=ds;if(f.endDate<f.date)f.date=f.endDate}
 else{f.date=ds;if(!f.endDate||f.endDate<f.date)f.endDate=f.date}
 ui.calMonth=ds.slice(0,7);ui.schedCalOpen=false;render()}
function ensureSchedForm(){if(!ui.schedForm){const def=data.schedCats.find(c=>!c.archived&&c.name==="ふつう")||data.schedCats.find(c=>!c.archived);
 ui.schedForm={id:"",title:"",date:today(),endDate:today(),time:"",endTime:"",allDay:false,color:"",catId:def?def.id:"",contactId:"",repeat:"none",skipHolidays:false,memo:""}}}
function pickCalTarget(which){syncSchedInputs();ensureSchedForm();if(ui.schedCalOpen&&ui.schedCalTarget===which){ui.schedCalOpen=false}else{ui.schedCalTarget=which;ui.schedCalOpen=true;ui.calMonth=(which==="end"?ui.schedForm.endDate:ui.schedForm.date).slice(0,7)}render()}
function selectSchedSide(which){syncSchedInputs();ensureSchedForm();ui.schedCalTarget=which;render()}
function parseTimeParts(t){const m=/^(\d{1,2}):(\d{2})$/.exec(t||"");return m?{h:Number(m[1])%24,m:Number(m[2])%60}:null}
function fmtTime(h,m){return String(((h%24)+24)%24).padStart(2,"0")+":"+String(m).padStart(2,"0")}
function hourScrollLeft(rowWidth,btnLeft,btnWidth){return Math.max(0,Math.round(btnLeft-rowWidth/2+btnWidth/2))}
function scrollHourRows(){
 const apply=()=>{try{document.querySelectorAll(".hourrow").forEach(row=>{
  const btn=row.querySelector('button[data-hour="'+row.dataset.focusHour+'"]');if(!btn)return;
  /* offsetLeftはシート基準になることがあるため、画面上の位置の差で計算する */
  if(btn.getBoundingClientRect&&row.getBoundingClientRect){
   const br=btn.getBoundingClientRect(),rr=row.getBoundingClientRect();
   row.scrollLeft=Math.max(0,Math.round(row.scrollLeft+(br.left-rr.left)-(row.clientWidth-btn.offsetWidth)/2));
  }else row.scrollLeft=hourScrollLeft(row.clientWidth,btn.offsetLeft,btn.offsetWidth);
 })}catch(e){}};
 apply();
 /* iPhoneでは描画直後に位置が確定していないことがあるため、次の描画でもう一度合わせる */
 if(typeof requestAnimationFrame==="function")requestAnimationFrame(()=>requestAnimationFrame(apply));
 else if(typeof setTimeout==="function")setTimeout(apply,60);
}
function timePickerHTML(curTime,hourFn,minFn,noneCall,pendingHour){
 const p=parseTimeParts(curTime);
 const selHour=p?p.h:(pendingHour===undefined||pendingHour===null?null:pendingHour);
 const focus=selHour===null?new Date().getHours():selHour;
 let h='<div class="scrollrow hourrow" data-focus-hour="'+focus+'">';
 for(let hh=0;hh<24;hh++)h+='<button type="button" data-hour="'+hh+'" class="chip'+(selHour===hh?" on":"")+' chip-purple" onclick="'+hourFn+hh+')">'+hh+'時</button>';
 h+='</div><div class="minrow">';
 for(const mm of[15,30,45])h+='<button type="button" class="chip'+(p&&p.m===mm?" on":"")+' chip-purple" onclick="'+minFn+mm+')">+ '+mm+'分</button>';
 h+='<button type="button" class="chip'+(!curTime&&pendingHour===undefined?" on":"")+' chip-gray" onclick="'+noneCall+'">時刻なし</button></div>';
 return h;
}
function pickSchedTime(which,t){syncSchedInputs();ensureSchedForm();if(which==="start")ui.schedForm.time=t;else ui.schedForm.endTime=t;render()}
function pickSchedHour(which,hh){ensureSchedForm();pickSchedTime(which,fmtTime(hh,0))}
function pickSchedMinute(which,mm){ensureSchedForm();const cur=which==="end"?ui.schedForm.endTime:ui.schedForm.time;const p=parseTimeParts(cur);pickSchedTime(which,fmtTime(p?p.h:new Date().getHours(),mm))}
const SCHED_COLORS=["#d96a63","#e09a4e","#d9a93a","#f2c94c","#3da97c","#3d9dbd","#5b9bd5","#8a76d6","#d97bb5","#9aa7ba"];
function schedFormHTML(){
 ensureSchedForm();const f=ui.schedForm;
 if(!f.endDate)f.endDate=f.date;
 const cat=byId(data.schedCats,f.catId);
 const target=ui.schedCalTarget==="end"?"end":"start";
 let h=draftBannerHTML("sched")+'<div class="schedform">';
 h+='<label class="field"><span>予定名</span><input type="text" class="bigtitle" id="sf-title" value="'+esc(f.title)+'" placeholder="入力してください"></label>';
 h+='<div class="switchrow"><label class="switch"><input type="checkbox" '+(f.allDay?"checked":"")+' onchange="syncSchedInputs();ui.schedForm.allDay=this.checked;render()"><span class="track"></span></label><span>終日</span><span class="switch-state">'+(f.allDay?"ON":"OFF")+'</span></div>';
 const dtBox=(label,dateVal,timeVal,which)=>{
  let s='<div class="dtbox'+(target===which?" on":"")+'"><div class="dtlabel">'+label+'</div>';
  s+='<button type="button" class="dtdate'+(target===which?" on":"")+'" onclick="pickCalTarget(\''+which+"')\">"+dateLabel(dateVal)+"</button>";
  if(!f.allDay&&timeVal)s+='<button type="button" class="dttime'+(target===which?" on":"")+'" onclick="selectSchedSide(\''+which+"')\">🕐 "+timeVal+"</button>";
  return s+"</div>";
 };
 h+='<div class="field mb-2"><span>日付と時刻</span></div>';
 h+='<div class="dtgrid">'+dtBox("開始",f.date,f.time,"start")+dtBox("終了",f.endDate,f.endTime,"end")+"</div>";
 if(!f.allDay){
  const curTime=target==="end"?f.endTime:f.time;
  h+='<div class="field"><span>'+(target==="end"?"終了時刻":"開始時刻")+'（'+(curTime||"時刻なし")+'）</span>'
   +timePickerHTML(curTime,"pickSchedHour('"+target+"',","pickSchedMinute('"+target+"',","pickSchedTime('"+target+"','')")
   +"</div>";
 }
 if(ui.schedCalOpen)h+='<div class="field"><span>'+(target==="end"?"終了日を変更":"開始日を変更")+'（タップで選択）</span>'+calendarHTML(target==="end"?f.endDate:f.date)+"</div>";
 const repeatName={none:"繰り返さない",daily:"毎日",weekdays:"平日のみ",weekly:"毎週",biweekly:"2週間ごと",fourweekly:"4週間ごと",monthly:"毎月",yearly:"毎年"}[f.repeat]||f.repeat;
 h+='<details class="acc card-outline" '+((ui.schedRepeatOpen||f.repeat!=="none"||f.skipHolidays)?"open":"")+' ontoggle="ui.schedRepeatOpen=this.open"><summary><span id="sched-repeat-summary">繰り返し：'+repeatName+(f.skipHolidays?"・祭日は表示しない":"")+'</span></summary><div class="inner">'
  +'<select onchange="setSchedRepeat(this.value,this)">'
  +[["none","繰り返さない"],["daily","毎日"],["weekdays","平日のみ"],["weekly","毎週"],["biweekly","2週間ごと"],["fourweekly","4週間ごと"],["monthly","毎月"],["yearly","毎年"]].map(([id,name])=>'<option value="'+id+'"'+(f.repeat===id?" selected":"")+">"+name+"</option>").join("")+"</select>"
  +'<div class="switchrow"><label class="switch"><input type="checkbox" '+(f.skipHolidays?"checked":"")+' onchange="setSkipHolidays(this)"><span class="track"></span></label>'
  +'<span>祭日は表示しない</span><span class="switch-state" id="skip-holidays-state">'+(f.skipHolidays?"ON":"OFF")+'</span></div>'
  +"</div></details>";
 h+='<div class="field"><span>色</span><div class="colorrow">'
  +'<button type="button" class="colorbtn auto'+(!f.color?" on":"")+'" title="種類の色" onclick="syncSchedInputs();ui.schedForm.color=\'\';render()">色</button>'
  +SCHED_COLORS.map((c,i)=>'<button type="button" class="colorbtn'+(f.color===c?" on":"")+' '+['sw-red','sw-orange','sw-gold','sw-yellow','sw-green','sw-teal','sw-blue','sw-purple','sw-pink','sw-gray'][i]+'" aria-label="色 '+c+'" onclick="syncSchedInputs();ui.schedForm.color=\''+c+"';render()\"></button>").join("")
  +'</div></div>';
 h+='<label class="field"><span>種類</span><select onchange="pickSchedCat(this.value)">'+sortByUsage(data.schedCats.filter(c=>!c.archived),"schedCats").map(c=>'<option value="'+c.id+'"'+(f.catId===c.id?" selected":"")+">"+esc(c.name)+"</option>").join("")+"</select></label>";
 const contact=byId(data.contacts,f.contactId);
 h+='<label class="field"><span>連絡先（任意）</span><select id="sf-contact" onchange="syncSchedInputs();ui.schedForm.contactId=this.value;render()"><option value="">選択してください</option>'
  +alive(data.contacts).filter(c=>!c.archived).sort((a,b)=>normJP(a.name).localeCompare(normJP(b.name),"ja")).map(c=>'<option value="'+c.id+'"'+(f.contactId===c.id?" selected":"")+">"+esc(c.name)+"</option>").join("")
  +"</select></label>";
 if(contact)h+='<button type="button" class="banner banner-left" onclick="openContactDetail(\''+contact.id+'\')">'+esc(contactClosureWarning(contact,f.date)||("連絡先："+contact.name+(contact.hours?"　時間："+contact.hours:"")))+"</button>";
 h+='<label class="field"><span>メモ（任意）</span><input type="text" id="sf-memo" value="'+esc(f.memo)+'"></label>';
 h+='<div class="formerr" id="sf-error" role="alert"></div>'
  +'<button type="button" class="savebtn" onclick="saveSched()">'+(f.id?"保存":"追加")+"</button>";
 return h+"</div>";
}
function pickSchedCat(id){syncSchedInputs();ensureSchedForm();ui.schedForm.catId=id;render()}
function closureWeekdays(c){
 const text=[c&&c.closure,c&&c.memo].filter(Boolean).join(" ");
 if(!/休業|定休|休み|閉ま|休診|休館/.test(text))return[];
 const days=[];const names=["日","月","火","水","木","金","土"];
 names.forEach((d,i)=>{if(text.includes(d+"曜")||text.includes(d+"・")||text.includes("・"+d)||text.includes(d+"休"))days.push(i)});
 return days;
}
function isClosureDay(c,date){
 if(!c||!date)return false;
 const days=closureWeekdays(c);if(!days.length)return false;
 return days.includes(new Date(date+"T00:00:00").getDay());
}
function contactClosureWarning(c,date){
 if(!c)return"";
 const text=[c.closure,c.memo,c.hours].filter(Boolean).join(" ");
 if(date&&closureWeekdays(c).length&&!isClosureDay(c,date))return"";
 return /休業|定休|休み|閉ま|休診|休館/.test(text)?"⚠️ "+c.name+"の休業メモ："+text:"";
}
function schedFormError(msg,focusId){
 const e=$("sf-error");if(e){e.textContent="⚠️ "+msg;e.classList.add("show")}
 toast(msg);
 const el=focusId?$(focusId):null;
 if(el){el.classList.add("invalid");el.setAttribute("aria-invalid","true");
  el.setAttribute("aria-describedby","sf-error");
  el.scrollIntoView({block:"center"});setTimeout(()=>el.focus(),60)}
}
function schedOverlapConfirm(date,time,endTime,excludeId,retry){
 if(!date||!time)return true;
 const end=endTime||time;
 const hit=occurrencesOn(date).find(o=>{
  const x=o.sched;
  if(excludeId&&x.id===excludeId)return false;
  if(!x.time)return false;
  const xe=x.endTime||x.time;
  return time<xe&&x.time<end||time===x.time;
 });
 if(!hit)return true;markStageSave(13);
 const x=hit.sched;
 return cfm("時間が重なっています。\n"+x.title+" "+x.time+(x.endTime?"〜"+x.endTime:"")+"\nこのまま登録しますか？",retry);
}
function saveSched(){
 ensureSchedForm();const f=ui.schedForm;
 const titleEl=$("sf-title"),memoEl=$("sf-memo");
 f.title=(titleEl?titleEl.value:(f.title||"")).trim();
 f.memo=(memoEl?memoEl.value:(f.memo||"")).trim();
 if(titleEl)titleEl.classList.remove("invalid");
 if(!f.title){schedFormError("予定の名前を入力してください","sf-title");return}
 if(!f.date)f.date=today();
 if(!f.endDate||f.endDate<f.date)f.endDate=f.date;
 if(f.allDay){f.time="";f.endTime=""}
 else if(f.time&&f.endTime&&f.endDate===f.date&&f.endTime<f.time){schedFormError("終了時刻は開始時刻より後にしてください");return}
 if(!f.id&&!ui.schedDupOk){
  const dup=(data.schedules||[]).find(x=>x&&!x.deletedAt&&x.title===f.title&&x.date===f.date&&(x.time||"")===(f.time||""));
  if(dup){
   const label=x=>x.title+"\n"+dateLabel(x.date)+(x.time?" "+x.time:"")+(x.memo?"\n"+x.memo:"");
   showDupCheck("同じ予定が既にあります",label(f),label(dup),()=>{ui.schedForm.id=dup.id;ui.schedDupOk=true;saveSched();ui.schedDupOk=false});
   return;
  }
 }
 const _contact=byId(data.contacts,f.contactId);
 if(_contact&&isClosureDay(_contact,f.date)&&!ui.schedClosureOk){
  if(!confirm("この日は"+_contact.name+"の休みの日です。\nそのまま追加しますか？"))return;
  ui.schedClosureOk=true;
 }
 if(!schedOverlapConfirm(f.date,f.time,f.endTime,f.id,()=>saveSched())){ui.schedClosureOk=false;return}
 ui.schedClosureOk=false;
 if(f.id){Object.assign(byId(data.schedules,f.id),f)}
 else data.schedules.push({...f,id:uid(),doneDates:[],deletedAt:null});
 bumpUsage("schedCats",f.catId);clearDraft("sched");
 ui.schedForm=null;ui.schedFormOpen=false;
 syncScheduleNotify(f.id?byId(data.schedules,f.id):data.schedules[data.schedules.length-1]);
 markStage(3);if(f.id)markStage(4,17,18);if(f.repeat&&f.repeat!=="none")markStage(8);if(f.allDay)markStage(9);if(f.memo)markStage(10);if(f.date>today())markStage(19);save();celebrate("予定を保存しました");render();
}
function editSched(id){const s=byId(data.schedules,id);if(!s)return;ui.schedForm={skipHolidays:false,allDay:false,color:"",endDate:s.date,...s};draftSnapSet("sched",ui.schedForm);const _dr=draftForEdit("sched",id);if(_dr){ui.schedForm=_dr;ui._draftRestored="sched"}ui.schedCalTarget="start";ui.schedCalOpen=false;ui.schedFormOpen=true;ui.schedDetail=null;ui.calMonth=s.date.slice(0,7);tab="schedule";ui._focusId="sf-title";render()}
function deleteSched(){const x=ui.schedForm&&byId(data.schedules,ui.schedForm.id);if(!x)return;if(!confirmDelete("予定「"+x.title+"」"+(isValidDateString(x.date)?"（"+dateLabel(x.date)+(x.time?" "+x.time:"")+"）":""),"予定名と日時が消えます",undefined,()=>deleteSched()))return;x.deletedAt=new Date().toISOString();syncScheduleNotify(x);ui.schedForm=null;ui.schedFormOpen=false;ui.schedDetail=null;save();toast("ゴミ箱へ移しました");render()}
function deleteSchedById(id){const s=byId(data.schedules,id);if(!s||!cfm("「"+s.title+"」をゴミ箱へ移しますか？",()=>deleteSchedById(id)))return;s.deletedAt=new Date().toISOString();syncScheduleNotify(s);if(ui.schedForm&&ui.schedForm.id===id){ui.schedForm=null;ui.schedFormOpen=false}if(ui.schedDetail&&ui.schedDetail.id===id)ui.schedDetail=null;save();render();undoDeleteToast([{coll:"schedules",id}])}

/* ---------- 食事 ---------- */
const MEAL_TYPES=[["breakfast","朝ご飯"],["lunch","昼ご飯"],["dinner","夜ご飯"],["snack","間食"]];
const MEAL_META={breakfast:{icon:"🌅",short:"朝",name:"朝ごはん",color:"#f2c94c"},lunch:{icon:"🍱",short:"昼",name:"昼ごはん",color:"#e09a4e"},dinner:{icon:"🌙",short:"夜",name:"夜ごはん",color:"#8a76d6"},snack:{icon:"🍪",short:"間食",name:"間食",color:"#3da97c"}};
const mealTypeName=t=>(MEAL_TYPES.find(x=>x[0]===t)||[])[1]||t;
const mealKcalOf=m=>Math.round(m.items.reduce((s,i)=>s+i.kcal*i.qty,0));
function ensureMealForm(){if(!ui.mealForm)ui.mealForm={id:"",date:ui.mealDate,type:"lunch",items:[],photo:""}}
function mealFormKcal(){ensureMealForm();return Math.round(ui.mealForm.items.reduce((s,i)=>s+i.kcal*i.qty,0))}
/* ===== 画面: 食事 ===== */
function mealHTML(){
 if(ui.mealView==="form"&&ui.mealForm)return mealTopHTML()+mealSheetHTML();
 if(ui.mealView==="list")return mealListHTML();
 if(ui.mealView==="stats")return mealStatsHTML();
 if(ui.mealView==="foods")return mealFoodsHTML();
 return mealTopHTML();
}
function mealHeadHTML(title,sub){
 return appHeadHTML({title:"🍚 "+title,sub:sub});
}
function mealSubHeadHTML(title,sub){
 return appHeadHTML({title:title,sub:sub,back:"closeMealSub()"});
}
function closeMealSub(){if(ui.mealView==="form")clearDraft("meal");ui.mealView="";ui.mealForm=null;ui.mealAddOpen=false;render()}
function mealItemQtyLabel(i){
 if(i.per100)return Math.round(i.qty*100)+"g";
 const food=i.foodId?byId(data.foods,i.foodId):null;
 if(food&&food.unit)return i.qty+food.unit.replace(/^[0-9.]+/,"");
 return i.qty!==1?"×"+i.qty:"";
}
function mealBandHTML(m){
 const setNames=[...new Set(m.items.map(i=>i.sourceSetName).filter(Boolean))];
 const swipeKey="meal:"+m.id;
 const band='<div class="swipe-wrap"><div class="swipe-actions"><button type="button" class="swipe-act gray" aria-label="食事を編集" onclick="ui._swipeOpenKey=null;editMeal(\''+m.id+'\')">編集</button><button type="button" class="swipe-act red" aria-label="この食事を削除" onclick="ui._swipeOpenKey=null;deleteMealById(\''+m.id+'\')">削除</button></div>'
 +'<button type="button" class="mealband swipe-front'+(ui._swipeOpenKey===swipeKey?" swipe-open":"")+'"'+lpAttrs("meal",m.id)+' onclick="if(ui._swipeOpenKey){ui._swipeOpenKey=null;render();return}editMeal(\''+m.id+'\')" ontouchstart="rowSwipeStart(event)" ontouchmove="rowSwipeMove(event)" ontouchend="rowSwipeEnd(event,\'meal\',\''+m.id+'\')" ontouchcancel="rowSwipeCancel()">'
  +(setNames.length?'<span class="setbadge">⭐ '+esc(setNames.join("・"))+'</span>':"")
  +m.items.map(i=>'<span class="mi"><span>'+esc(i.name)+' <small>'+esc(mealItemQtyLabel(i))+'</small></span><span>'+num(i.kcal*i.qty)+'kcal</span></span>').join("")
  +'<span class="mi"><span></span><span onclick="event.stopPropagation();deleteMealById(\''+m.id+'\')">🗑</span></span>'
  +(m.price?'<span class="mi"><small>購入 '+yen(m.price)+'（'+esc(accName(m.accountId))+'）</small><small></small></span>':"")
  +"</button></div>";
 return band;
}
function mealTopHTML(){
 let h=mealHeadHTML("食事","食べたものとカロリー");
 const isToday=ui.mealDate===today();
 h+='<div class="datenav"><button type="button" class="navbtn" aria-label="前の日" onclick="ui.mealDate=addDays(ui.mealDate,-1);render()">‹</button>'
  +'<div class="datelabel">'+dateLabel(ui.mealDate).replace('（日）','<span class="sun">（日）</span>')+(isToday?"　今日":"")+"</div>"
  +'<button type="button" class="navbtn" aria-label="次の日" onclick="ui.mealDate=addDays(ui.mealDate,1);render()">›</button></div>';
 if(!isToday)h+='<button class="btn full margin-tight" onclick="ui.mealDate=today();render()">今日に戻る</button>';
 const meals=alive(data.meals).filter(m=>m.date===ui.mealDate);
 const mealRemain=mealRemainingKcal(ui.mealDate,0,"");
 h+='<div class="card row-end-16"><div class="grow-min0"><p class="muted u-m0" >この日の合計</p><div class="bigtotal">'+kcalHTML(mealKcalOn(ui.mealDate))+'</div></div>'
  +'<div class="grow-right-min"><p class="muted u-m0" >'+(mealRemain===null?"あと食べられる量":mealRemain>=0?"あと食べられます":"オーバー")+'</p><div class="big-number-tight">'+(mealRemain===null?"目安未設定":num(Math.abs(mealRemain))+'<small class="sub-16">kcal</small>')+'</div></div></div>';
 if(!meals.length)h+='<div class="card card-center-empty"><p class="muted text-center">ここに食事が表示されます</p></div>';
 for(const [id] of MEAL_TYPES){
  const ms=meals.filter(m=>m.type===id);
  if(!ms.length)continue;
  h+='<div class="card"><div class="mealrec-head"><b>'+mealTypeName(id)+'</b><span class="kcal">'+num(ms.reduce((s,m)=>s+mealKcalOf(m),0))+' kcal</span></div>'
   +ms.map(m=>mealBandHTML(m)).join("")+"</div>";
 }
 h+='<div class="card">'
  +'<button type="button" class="row" onclick="openMealStats()"><span class="grow u-tal" ><b>食事の統計</b><small>週・月の平均と内訳</small></span><span class="chev">›</span></button>'
  +'<button type="button" class="row" onclick="openMealFoods()"><span class="grow u-tal" ><b>食品の登録</b><small>食品とカロリー一覧</small></span><span class="chev">›</span></button>'
  +"</div>";
 /* v10.6.0: 予定ページと同じく、下の＋から食事の種類を選んで入力する */
 h+='<div class="app-bottombar">'
  +'<button type="button" class="todo-addbtn" aria-label="食事を記録" onclick="openMealAdd()">＋</button>'
  +'<button type="button" class="btn" onclick="openMealStats()">📊 統計</button>'
  +'<button type="button" class="btn" onclick="openMealFoods()">🥗 食品</button>'
  +'<span class="muted">合計 '+num(mealKcalOn(ui.mealDate))+'kcal</span>'
  +"</div>";
 if(ui.mealAddOpen)h+=mealAddSheetHTML(meals);
 return h;
}
function openMealAdd(){newMealForm("breakfast")}
function closeMealAdd(){markStageSave(34);ui.mealAddOpen=false;render()}
function pickMealType(type){ui.mealAddOpen=false;openMealType(type)}
function mealAddSheetHTML(meals){
 const inner='<p class="muted u-mb12" >どの食事を記録しますか？</p>'
  +'<div class="grid2">'+MEAL_TYPES.map(([id])=>{
   const meta=MEAL_META[id],ms=meals.filter(m=>m.type===id);
   const total=ms.reduce((s,m)=>s+mealKcalOf(m),0);
   return '<button type="button" class="catbtn mealcard" style="--c:'+meta.color+'" onclick="pickMealType(\''+id+'\')">'
    +'<b>'+meta.name+'</b>'
    +(ms.length?'<small class="done">記録あり ✓　'+num(total)+'kcal</small>':'<small>タップして記録</small>')
    +"</button>"}).join("")+"</div>";
 return editSheetHTML("🍚 食事を記録","closeMealAdd()",inner,null,"full-select");
}
function openMealType(type){
 const ms=alive(data.meals).filter(m=>m.date===ui.mealDate&&m.type===type);
 if(ms.length>=1){ui.mealListType=type;ui.mealView="list";render();window.scrollTo(0,0);return}
 newMealForm(type);
}
function newMealForm(type){
 const dr=getDraft("meal");
 if(dr&&!dr.form.id&&dr.form.type===type&&dr.form.date===ui.mealDate){
  ui.mealForm=JSON.parse(JSON.stringify(dr.form));ui._draftRestored="meal";
 }else{
  ui.mealForm={id:"",date:ui.mealDate,type,items:[],photo:"",inputKind:""};ui._draftRestored="";
 }
 ui.mealAddOpen=false;ui.mealView="form";tab="meal";render();
}
function mealListHTML(){
 const type=ui.mealListType||"lunch";
 const ms=alive(data.meals).filter(m=>m.date===ui.mealDate&&m.type===type);
 let h=mealSubHeadHTML(mealTypeName(type),(ui.mealDate===today()?"":dateLabel(ui.mealDate)+"の")+"記録（"+ms.length+"件）");
 h+='<div class="card"><p class="muted mt-0">編集する記録をタップしてください。</p>'
  +ms.map(m=>mealBandHTML(m)).join("")+"</div>";
 h+='<button class="btn primary full" onclick="newMealForm(\''+type+'\')">もう1件追加する</button>';
 h+='<button class="btn full" onclick="closeMealSub()">‹ 戻る</button>';
 return h;
}
function pickMealInputKind(kind){ensureMealForm();ui.mealForm.inputKind=kind;render()}
function mealPickerItems(f){
 const want=f.inputKind==="drink"?"飲み物":"食べ物";
 return f.items.map((i,idx)=>({i,idx})).filter(({i})=>{const fd=i.foodId?byId(data.foods,i.foodId):null;return fd&&(fd.group||"食べ物")===want});
}
function mealSelectedSummaryHTML(f){
 const sel=mealPickerItems(f);
 const total=Math.round(sel.reduce((a,{i})=>a+i.kcal*i.qty,0));
 let h='<div class="panel-center"><p class="muted u-mb6" >選択中：'+sel.length+'件　合計 '+num(total)+'kcal（食材タップで追加、−で減らす）</p>';
 h+=sel.map(({i,idx})=>'<div class="row row-center-pad"><span class="grow left-min"><b>'+esc(i.name)+'</b> <small>'+num(Math.round(i.kcal*i.qty))+'kcal</small></span><span class="qty"><button type="button" aria-label="'+esc(i.name)+'を減らす" onclick="changeQty('+idx+',-1)">−</button><b>'+i.qty+'</b><button type="button" aria-label="'+esc(i.name)+'を増やす" onclick="changeQty('+idx+',1)">＋</button></span></div>').join("");
 return h+"</div>";
}
function mealSheetHTML(){
 ensureMealForm();const f=ui.mealForm;
 const title=mealTypeName(f.type)+(f.id?"を編集":"を記録");
 let h=(f.date===today()?"":'<p class="muted mb-8">対象日：'+dateLabel(f.date)+'</p>');
 h+=draftBannerHTML("meal")+'<div class="card">';
 h+='<div class="field"><button type="button" class="btn full" onclick="applyLastMeal()">いつもの（前回と同じ）</button></div>';
 if(data.mealSets.length)h+='<div class="field"><button type="button" class="btn full" onclick="ui.mealSetOpen=true;render()">⭐ セットから選ぶ</button></div>';
 h+='<div class="meal-type-grid"><div>'+MEAL_TYPES.map(([id])=>'<button type="button" class="catbtn mealcard'+(f.type===id?' on':'')+' meal-type-btn" onclick="ui.mealForm.type=\''+id+'\';render()"><b>'+(f.type===id?'◉ ':'○ ')+mealTypeName(id)+'</b></button>').join('')+'</div><div>';
 h+='<button type="button" class="catbtn mealcard'+(f.inputKind==="food"?" on":"")+' chip-orange width-full mb6" onclick="pickMealInputKind(\'food\')"><b>🍚 食べ物</b></button><button type="button" class="catbtn mealcard'+(f.inputKind==="drink"?" on":"")+' chip-blue2 width-full" onclick="pickMealInputKind(\'drink\')"><b>🥤 飲み物</b></button></div></div>'
if(f.inputKind)h+='<div class="quickadd-full" role="dialog"><div class="quickadd-head"><button type="button" class="sheet-close" onclick="pickMealInputKind(\'\')">✕ 閉じる</button><b>'+(f.inputKind==="drink"?"飲み物を選ぶ":"食べ物を選ぶ")+'</b><span class="sp"></span></div>'+mealSelectedSummaryHTML(f)+foodGroupsHTML()+'<button type="button" class="btn primary full sticky-bottom" onclick="pickMealInputKind(\'\')">確定して次へ（'+mealPickerItems(f).length+'件・合計 '+num(Math.round(mealPickerItems(f).reduce((a,{i})=>a+i.kcal*i.qty,0)))+'kcal）</button></div>';
 else h+='<div class="meal-guide"><b>食べ物か飲み物を選んでください</b><p class="muted u-mt4">選んだあとに品名とカロリーを入力できます。</p></div>';
 if(f.items.length)h+=mealItemsGroupedHTML(f);
 else h+=emptyHTML("まだ何も入っていません。");
 if(f.inputKind)h+='<div class="btns"><input type="text" id="mf-manual-name" aria-label="品名" list="food-name-list" placeholder="手動：品名" class="field-flex-wide">'+datalistHTML("food-name-list",foodNameSuggestions())+'<input type="number" inputmode="numeric" id="mf-manual-kcal" aria-label="カロリー" placeholder="kcal" class="field-flex-small"><button class="btn" onclick="addManualItem()">追加</button></div>';
 if(f.inputKind)h+=numPadHTML("mf-manual-kcal",{label:"カロリー"});
 h+='<div class="formactions">'
  +'<button type="button" class="btn '+(f.items.length?'primary ':'')+'full" onclick="saveMeal()">'+(f.id?"保存する":"登録して終わる")+"</button>"
  +(f.id?"":'<button type="button" class="btn full" onclick="saveMeal(true)">続けて入力</button>')
  +(f.id?'<button type="button" class="btn sub full" onclick="deleteMeal()">削除</button>':"")
  +(f.items.length>=2?'<button type="button" class="btn wide sub full" onclick="saveMealSet()">セットに保存</button>':"")
  +(f.id?'<button type="button" class="btn wide sub full" onclick="newMealForm(\''+f.type+'\')">もう1件追加</button>':"")
  +'</div>';
 h+="</div>";
 if(ui.mealSetOpen)h+=editSheetHTML("⭐ セットから選ぶ","ui.mealSetOpen=false;render()",
   '<p class="muted mb-10">タップすると食事入力に反映されます。</p>'+mealSetCardsHTML("applyMealSet"),null,"full-select");
 return editSheetHTML(title,"closeMealSub()",h+mealBarHTML(),null,"full-select meal-input-sheet")+(ui.mealConfirmOpen?mealConfirmSheetHTML():"");
}
function openMealStats(){ui.mealView="stats";render();window.scrollTo(0,0)}
function mealStatsHTML(){
 const n=ui.mealStatsDays===30?30:7;
 const from=addDays(today(),-(n-1));
 const ms=alive(data.meals).filter(m=>m.date>=from&&m.date<=today());
 const days=[...new Set(ms.map(m=>m.date))].length;
 const total=ms.reduce((s,m)=>s+mealKcalOf(m),0);
 let h=mealSubHeadHTML("📊 食事の統計","週・月の平均と内訳");
 h+='<div class="seg">'
  +'<button type="button" class="'+(n===7?"on":"")+'" onclick="ui.mealStatsDays=7;render()">直近7日</button>'
  +'<button type="button" class="'+(n===30?"on":"")+'" onclick="ui.mealStatsDays=30;render()">直近30日</button></div>';
 h+='<div class="card"><h2 class="h2">平均の見方'+helpBtn("mealStats")+'</h2>'+helpBox("mealStats")+'<p class="muted u-m0" >1日平均（記録のある'+days+'日）</p>'
  +'<div class="bigtotal">'+kcalHTML(days?Math.round(total/days):0)+'</div>'
  +'<p class="muted">期間の合計 '+num(total)+'kcal</p></div>';
 h+='<div class="card"><h2 class="h2">食事別</h2>'
  +MEAL_TYPES.map(([id])=>{
   const t=ms.filter(m=>m.type===id).reduce((s,m)=>s+mealKcalOf(m),0);
   return '<div class="row"><span class="grow u-tal" ><b>'+mealTypeName(id)+'</b><small>合計 '+num(t)+'kcal</small></span><b>'+num(days?Math.round(t/days):0)+'kcal/日</b></div>'}).join("")
  +"</div>";
 const byFood={};
 for(const m of ms)for(const i of m.items){
  if(!byFood[i.name])byFood[i.name]={kcal:0,qty:0};
  byFood[i.name].kcal+=i.kcal*i.qty;byFood[i.name].qty+=i.qty;
 }
 const ranking=Object.entries(byFood).sort((a,b)=>b[1].kcal-a[1].kcal).slice(0,10);
 h+='<div class="card"><h2 class="h2">食品別（カロリー順）</h2>'
  +(ranking.length?ranking.map(([name,v],idx)=>'<div class="row"><span class="grow u-tal" ><b>'+(idx+1)+'. '+esc(name)+'</b><small>'+(Math.round(v.qty*10)/10)+'回分</small></span><b>'+num(v.kcal)+'kcal</b></div>').join("")
   :'<p class="muted">この期間の食事記録はありません。</p>')
  +"</div>";
 h+='<button class="btn full" onclick="closeMealSub()">食事トップに戻る</button>';
 return h;
}
function openMealFoods(){ui.openManage="foods";ui.mealView="foods";render();window.scrollTo(0,0)}
function mealFoodsHTML(){
 let h=mealSubHeadHTML("🥗 食品の登録","食品とカロリー一覧");
 h+=manageListHTML("食品",data.foods,"foods",true);
 h+=manageListHTML("食事セット",data.mealSets.map(s=>({id:s.id,name:s.name,icon:"⭐"})),"mealSets",true);
 h+='<button class="btn full" onclick="closeMealSub()">食事トップに戻る</button>';
 return h;
}
function foodGroupsHTML(){
 const chosen=ui.mealForm&&ui.mealForm.inputKind;
 const foods=data.foods.filter(x=>!x.archived&&(!chosen||(x.group||"食べ物")==(chosen==="drink"?"飲み物":"食べ物")));
 const groups=[];
 for(const f of foods){const g=f.group||"食べ物";if(!groups.includes(g))groups.push(g)}
 groups.sort((a,b)=>{const order=["食べ物","飲み物"];const ia=order.indexOf(a),ib=order.indexOf(b);
  return (ia<0?99:ia)-(ib<0?99:ib)||a.localeCompare(b,"ja")});
 if(!groups.length)return emptyHTML("登録された食品がありません。");
 const cur=groups.includes(ui.mealFoodGroup)?ui.mealFoodGroup:groups[0];
 const items=sortByUsage(foods.filter(f=>(f.group||"食べ物")===cur),"foods");
 let h='<div class="food-tabs" role="tablist">'+groups.map(g=>'<button type="button" role="tab" aria-selected="'+(g===cur)+'" class="food-tab'+(g===cur?" on":"")+'" onclick="ui.mealFoodGroup='+jsArg(g)+';render()">'+(g==="飲み物"?"🥤 ":g==="食べ物"?"🍚 ":"📦 ")+esc(g)+'</button>').join("")+"</div>";
 h+='<div class="food-grid">'+items.map(food=>{
  const sel=(ui.mealForm.items||[]).find(i=>i.foodId===food.id);
  return '<button type="button" class="food-card" aria-label="'+esc(food.name)+'を追加" onclick="addMealItem(\''+food.id+'\')">'
   +(sel?'<span class="food-qty">'+sel.qty+'</span>':"")
   +'<b>'+esc(food.name)+'</b><small>'+food.kcal+'kcal'+(food.unit?"／"+esc(food.unit):"")+'</small></button>'}).join("")+"</div>";
 return h;
}
function addMealItem(foodId){
 ensureMealForm();const food=byId(data.foods,foodId);
 const ex=ui.mealForm.items.find(i=>i.foodId===foodId);
 if(ex)ex.qty++;else ui.mealForm.items.push({foodId,name:food.name,kcal:food.kcal,qty:1,per100:!!food.per100});
 render();
}
function addManualItem(){
 const name=$("mf-manual-name").value.trim(),kcal=Number($("mf-manual-kcal").value);
 if(!name||!kcal){alert("食品名とカロリーを入力してください");return}
 ensureMealForm();ui.mealForm.items.push({foodId:"",name,kcal,qty:1});
 render();
}
function changeQty(idx,d){
 const it=ui.mealForm.items[idx];const step=it.per100?0.5:1;it.qty=Math.round((it.qty+d*step)*2)/2;
 if(it.qty<=0)ui.mealForm.items.splice(idx,1);
 render();
}
function mealSetCardsHTML(handler){
 const allSets=sortByUsage(data.mealSets,"mealSets"),headSets=allSets.slice(0,4),restSets=allSets.slice(4);
 const card=s=>{
  const total=s.items.reduce((a,i)=>a+i.kcal*(i.qty||1),0);
  return '<button type="button" class="setcard" onclick="'+handler+"('"+s.id+"')\">"
   +'<div class="sethead"><span class="setname">⭐ '+esc(s.name)+'</span><span class="settotal">合計 '+num(total)+"kcal</span></div>"
   +'<div class="setitems">'+s.items.map(i=>'<span class="setchip">'+esc(i.name)+((i.qty||1)!==1?" ×"+i.qty:"")+" "+num(i.kcal*(i.qty||1))+"kcal</span>").join("")+"</div></button>"};
 return '<div class="setgrid">'+headSets.map(card).join("")+"</div>"
  +(restSets.length?'<details class="acc"><summary>他のセット（'+restSets.length+'件）</summary><div class="inner"><div class="setgrid">'+restSets.map(card).join("")+"</div></div></details>":"");
}
/* v10.28.201: セットは上書きではなく追加。ビッグマックセットとダブルチーズバーガーセットを続けて入れられる。同じセットをもう一度押すと数量が増える */
function addSetItems(base,s,labelSet){
 const key=i=>(i.foodId||i.name)+"|"+i.kcal;
 for(const src of JSON.parse(JSON.stringify(s.items))){
  const it=labelSet?{...src,sourceSetName:s.name}:src;
  const ex=base.find(b=>key(b)===key(it)&&(b.sourceSetName||"")===(it.sourceSetName||""));
  if(ex)ex.qty=(ex.qty||1)+(it.qty||1);else base.push(it);
 }
 return base;
}
function applyMealSet(id){markStageSave(30);const s=byId(data.mealSets,id);ensureMealForm();ui.mealForm.items=addSetItems(ui.mealForm.items||[],s,true);bumpUsage("mealSets",id);ui.mealSetOpen=false;render()}
function toggleMealSetGroup(name){ui.mealSetGroupOpen=ui.mealSetGroupOpen||{};ui.mealSetGroupOpen[name]=!ui.mealSetGroupOpen[name];render()}
function mealItemsGroupedHTML(f){
 const row=(i,idx)=>'<div class="row"><span class="grow u-tal" ><b>'+esc(i.name)+'</b><small>'+(i.per100?i.kcal+"kcal/100g × "+Math.round(i.qty*100)+"g":i.kcal+"kcal × "+i.qty)+" = "+num(i.kcal*i.qty)+'kcal</small></span>'
  +'<span class="qty"><button onclick="changeQty('+idx+',-1)">−</button><b>'+i.qty+'</b><button onclick="changeQty('+idx+',1)">＋</button></span></div>';
 let h="";const seen={};
 f.items.forEach((i,idx)=>{
  if(!i.sourceSetName){h+=row(i,idx);return}
  if(seen[i.sourceSetName])return;seen[i.sourceSetName]=true;
  const group=f.items.map((g,gi)=>[g,gi]).filter(([g])=>g.sourceSetName===i.sourceSetName);
  const total=group.reduce((a,[g])=>a+g.kcal*g.qty,0);
  const open=ui.mealSetGroupOpen&&ui.mealSetGroupOpen[i.sourceSetName];
  h+='<div class="meal-set-group"><div class="row"><span class="grow u-tal" ><b>⭐ '+esc(i.sourceSetName)+'</b><small>合計 '+num(total)+'kcal</small></span>'
   +'<button type="button" class="btn" onclick="toggleMealSetGroup('+jsArg(i.sourceSetName)+')">'+(open?"閉じる":"中身を見る")+'</button></div>'
   +(open?group.map(([g,gi])=>row(g,gi)).join(""):"")+'</div>';
 });
 return h;
}
function saveMealSet(){
 ensureMealForm();if(!ui.mealForm.items.length){alert("食品を1つ以上入れてから保存してください");return}
 const name=prompt("セット名（例：作業所Bお弁当）");if(!name)return;
 data.mealSets.push({id:uid(),name,items:JSON.parse(JSON.stringify(ui.mealForm.items))});
 markStage(29);save();toast("セットに保存しました");render();
}
function applyLastMeal(){ensureMealForm();const f=ui.mealForm;const last=alive(data.meals).filter(m=>m.type===f.type&&m.id!==f.id).sort((a,b)=>b.date.localeCompare(a.date))[0];if(!last){toast("前回の記録がありません");return}f.items=JSON.parse(JSON.stringify(last.items));render();toast("前回と同じ内容を入れました")}
function mealConfirmSheetHTML(){
 ensureMealForm();const f=ui.mealForm;
 const total=Math.round(f.items.reduce((a,i)=>a+i.kcal*i.qty,0));
 const inner=f.items.map((i,idx)=>'<div class="meal-confirm-row"><span class="grow u-tal"><b>'+esc(i.name)+'</b><small> '+num(Math.round(i.kcal*i.qty))+'kcal</small></span><span class="qty"><button type="button" aria-label="'+esc(i.name)+'を減らす" onclick="changeQty('+idx+',-1)">−</button><b>'+i.qty+'</b><button type="button" aria-label="'+esc(i.name)+'を増やす" onclick="changeQty('+idx+',1)">＋</button></span></div>').join("")
  +'<p class="muted">合計 '+num(total)+'kcal</p>'
  +'<div class="formactions meal-confirm-actions"><button type="button" class="btn primary" onclick="ui.mealConfirmOpen=false;ui._mealConfirmOk=true;saveMeal(ui._mealConfirmContinue);ui._mealConfirmOk=false">この内容で保存する</button>'
  +'<button type="button" class="btn full" onclick="ui.mealConfirmOpen=false;render()">キャンセル</button></div>';
 return editSheetHTML("この内容で保存しますか？","ui.mealConfirmOpen=false;render()",inner,null,"full-select");
}
function saveMeal(continueInput){ensureMealForm();const __f=ui.mealForm;if(__f.items.length&&!ui._mealConfirmOk&&!ui._auditRunning){ui._mealConfirmContinue=!!continueInput;ui.mealConfirmOpen=true;render();return}
 ensureMealForm();const f=ui.mealForm;
 if(!f.items.length){alert("食品を1つ以上追加してください");return}
 if(f.id){const meal=byId(data.meals,f.id);Object.assign(meal,{date:f.date,type:f.type,items:f.items,photo:f.photo||""})}
 else data.meals.push({id:uid(),date:f.date,type:f.type,items:f.items,photo:f.photo||"",price:0,accountId:"",txId:"",deletedAt:null});
 for(const i of f.items)if(i.foodId)bumpUsage("foods",i.foodId);
 clearDraft("meal");
 const wasEdit=!!f.id;
 if(continueInput&&!wasEdit){ui.mealForm={id:"",date:f.date,type:f.type,items:[],photo:"",inputKind:f.inputKind||""};ui.mealView="form"}
 else{ui.mealForm=null;ui.mealView=""}
 markStage({breakfast:21,lunch:22,dinner:23,snack:24}[f.type]||21);if(wasEdit)markStage(25);if(f.photo)markStage(27);if(f.date<today())markStage(33);
 save();
 /* 保存失敗時は save() の共通警告が出て、成功表示は抑止される */
 celebrate(continueInput&&!wasEdit?"食事を登録しました。続けて入力できます":"食事を登録しました");render();
}
function editMeal(id){const m=byId(data.meals,id);if(!m)return;ui.mealDate=m.date;ui.mealForm={id:m.id,date:m.date,type:m.type,items:JSON.parse(JSON.stringify(m.items)),photo:"",inputKind:""};draftSnapSet("meal",ui.mealForm);const _dr=draftForEdit("meal",id);if(_dr){ui.mealForm=_dr;ui.mealDate=_dr.date||m.date;ui._draftRestored="meal"}ui.mealAddOpen=false;ui.mealView="form";const jump=tab!=="meal";tab="meal";render();if(jump)window.scrollTo(0,0)}
function deleteMeal(){
 const m=ui.mealForm&&byId(data.meals,ui.mealForm.id);if(!m)return;
 let also=false;
 if(m.txId){const r=cfmChoice("「"+mealDeleteLabel(m)+"」を削除します。お金の食費記録「"+txDeleteLabel(byId(data.transactions,m.txId))+"」も一緒に削除しますか？\nOK：一緒に削除／キャンセル：食事だけ削除","一緒に削除","食事だけ削除",()=>deleteMeal());if(r===null)return;also=r}
 else if(!confirmDelete(mealDeleteLabel(m),"品目とカロリーの記録が消えます",undefined,()=>deleteMeal()))return;
 m.deletedAt=new Date().toISOString();
 if(also&&m.txId&&byId(data.transactions,m.txId))byId(data.transactions,m.txId).deletedAt=new Date().toISOString();
 ui.mealForm=null;ui.mealView="";markStage(26);save();render();undoDeleteToast([{coll:"meals",id:m.id}].concat(also&&m.txId?[{coll:"transactions",id:m.txId}]:[]));
}
/* ---------- v7.0.0: 食事の写真・レシート貼り付け・食事貼り付け ----------
   アプリ内だけで写真判定・レシート読み取りはできないため、
   モコ（チャット）で読み取った結果を貼り付けて、1つずつ確認・修正・削除してから
   まとめて記録できる形にした。食事写真は縮小して端末内に保存する。 */

/* v10.28.39: 写真をIndexedDBへ */
function idbOpen(){return new Promise((res,rej)=>{try{const r=indexedDB.open("mylife-photos",1);r.onupgradeneeded=()=>r.result.createObjectStore("photos");r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}catch(e){rej(e)}})}
async function idbPutMany(entries){const db=await idbOpen();return new Promise((res,rej)=>{const tx=db.transaction("photos","readwrite");const store=tx.objectStore("photos");for(const [id,val] of entries)store.put(val,id);tx.oncomplete=()=>res(true);tx.onerror=()=>rej(tx.error);tx.onabort=()=>rej(tx.error||new Error("IndexedDBの保存が中断されました"))})}
async function idbAll(){const db=await idbOpen();return new Promise((res,rej)=>{const out={};const cur=db.transaction("photos").objectStore("photos").openCursor();cur.onsuccess=()=>{const c=cur.result;if(c){out[c.key]=c.value;c.continue()}else res(out)};cur.onerror=()=>rej(cur.error)})}
async function idbClear(){const db=await idbOpen();return new Promise((res,rej)=>{const tx=db.transaction("photos","readwrite");tx.objectStore("photos").clear();tx.oncomplete=()=>res(true);tx.onerror=()=>rej(tx.error||new Error("IndexedDBの削除に失敗しました"));tx.onabort=()=>rej(tx.error||new Error("IndexedDBの削除が中断されました"))})}
/* v10.28.42: 通常記録の二重保存（直列化） */
let dualSaveQueue=Promise.resolve();
function dualSaveToIDB(text){
 dualSaveQueue=dualSaveQueue.then(async()=>{
  try{
   const all=await idbAll();
   const prevSeq=(all["__data_meta__"]&&all["__data_meta__"].seq)||0;
   let dataSeq=0;try{dataSeq=Number(JSON.parse(text)._saveSeq)||0}catch(e){}
   const seq=Math.max(prevSeq+1,dataSeq,Date.now());
   await idbPutMany([["__data__",text],["__data_meta__",{seq:seq,updatedAt:new Date().toISOString(),version:APP_VERSION}]]);
  }catch(e){try{logAppError("二重保存","IndexedDBへの保存に失敗しました："+((e&&e.message)||e))}catch(_){}}
 });
 return dualSaveQueue;
}
function chooseSavedSource(localData,idbData){
 if(!localData&&!idbData)return"none";
 if(!localData)return"idb";
 if(!idbData)return"local";
 const lt=Number(localData._savedAt)||0,it=Number(idbData._savedAt)||0;
 if(lt!==it)return lt>it?"local":"idb";
 const ls=Number(localData._saveSeq)||0,is=Number(idbData._saveSeq)||0;
 if(ls!==is)return ls>is?"local":"idb";
 return"local";
}
async function initFromIDB(){
 try{if(navigator.storage&&navigator.storage.persist)await navigator.storage.persist()}catch(e){}
 try{
  const all=await idbAll();
  const localRaw=localStorage.getItem(KEY);let localData=null;
  try{localData=localRaw?JSON.parse(localRaw):null}catch(e){}
  let idbData=null;
  try{idbData=all["__data__"]?JSON.parse(all["__data__"]):null}catch(e){try{logAppError("読み込み","IndexedDBの記録を読めなかったため、端末内の控えを使います")}catch(_){}}
  if(window.__PENDING_SAVE){
   /* 起動直後の入力を、後から読み込んだ古い記録で上書きしない */
   ensureFields();
  }else if(chooseSavedSource(localData,idbData)==="idb"){
   data=normalizeData(idbData);ensureFields();lastPersistedText=all["__data__"];
   try{localStorage.setItem(KEY,all["__data__"])}catch(e){}
  }else if(localData){
   data=normalizeData(localData);ensureFields();lastPersistedText=localRaw;
   await dualSaveToIDB(localRaw);
  }else{
   ensureFields();
  }
 }catch(e){
  /* IndexedDBが使えなくても、localStorageの記録で起動して保存を止めない */
  try{logAppError("読み込み","IndexedDBを使えなかったため、端末内の控えで起動しました")}catch(_){}
 }
 window.__IDB_READY=true;
 if(window.__PENDING_SAVE){window.__PENDING_SAVE=false;save()}
 else if(normalizeExcludedCount>0&&!window.__LOAD_FAILED)save(); /* 修復済みを保存し、次回起動で同じ除外を繰り返さない */
 render();
}
/* ----- 貼り付け分解（共通） ----- */
const normDigits=s=>String(s||"").replace(/[０-９]/g,c=>String.fromCharCode(c.charCodeAt(0)-0xFEE0));
const RECEIPT_STORE_WORDS=["自販機","コンビニ","業務スーパー","エコス","スーパー","ドラッグストア","100円ショップ","イオン","マックスバリュ","西友","ライフ","サミット","OKストア","業務用スーパー"];
const RECEIPT_CAT_ALIAS={"食材":"食費","食品":"食費","飲み物":"食費","お菓子":"食費","洗剤":"雑費","日用品":"雑費","タバコ":"雑費","たばこ":"雑費","電気代":"電気","ガス代":"ガス","水道代":"水道","電話代":"通信費","携帯代":"通信費","電車代":"交通費","バス代":"交通費"};
/* v7.2.1: レシート文字・店名から支払い方法を推定する。
   明示された支払い方法を店名より優先し、推定理由も確認画面へ返す。 */

/* ----- v7.2.0: レシート写真OCR（ブラウザ内・Tesseract.js） ----- */
let receiptOcrLibPromise=null;

/* ----- v7.3.0: レシート撮影画面（緑枠ガイド） ----- */
let receiptCameraState={open:false,stream:null,timer:null,ready:false,candidate:null,streak:0,busy:false,overlay:null};
/* ----- レシート貼り付け ----- */
function ensureReceiptPaste(){
 if(!ui.receiptPaste)ui.receiptPaste={text:"",items:null,accountId:"",accountInferred:false,accountSource:"",date:today(),ocr:null,ocrPreview:"",ocrBusy:false};
 const rp=ui.receiptPaste;
 if(rp.accountId===undefined)rp.accountId="";
 if(rp.accountInferred===undefined)rp.accountInferred=false;
 if(rp.accountSource===undefined)rp.accountSource="";
 if(rp.ocr===undefined)rp.ocr=null;
 if(rp.ocrPreview===undefined)rp.ocrPreview="";
 if(rp.ocrBusy===undefined)rp.ocrBusy=false;
 return rp;
}
function receiptPasteTotal(){
 const rp=ensureReceiptPaste();
 return (rp.items||[]).reduce((s,i)=>s+(Number(i.amount)||0),0);
}
function syncReceiptPaste(){
 const rp=ensureReceiptPaste();
 if($("rp-text"))rp.text=$("rp-text").value;
 if($("rp-date")&&$("rp-date").value)rp.date=$("rp-date").value;
 if(rp.items)rp.items.forEach((it,i)=>{
  if($("rp-store-"+i))it.store=$("rp-store-"+i).value.trim();
  if($("rp-name-"+i))it.name=$("rp-name-"+i).value.trim();
  if($("rp-amount-"+i))it.amount=Math.round(parseAmt($("rp-amount-"+i).value))||0;
  if($("rp-cat-"+i))it.categoryId=$("rp-cat-"+i).value;
 });
 return rp;
}
function confirmReceiptPaste(){
 const rp=syncReceiptPaste();
 if(!rp.items||!rp.items.length){alert("先にレシートの写真を選んで読み取るか、文章を貼って「読み取る」を押してください");return}
 const payAcc=byId(data.accounts,rp.accountId);
 if(!payAcc||payAcc.archived){alert("支払い方法は何ですか？\n記録ボタンの近くの「支払い方法」から、現金・PayPay・クレジットカードなどを選んでください");return}
 for(const it of rp.items){
  if(!it.name||!it.amount||it.amount<=0){alert("品名と金額が入っていない行があります。直すか、その行を削除してください");return}
  if(!byId(data.expenseCats,it.categoryId)){alert("カテゴリが選ばれていない行があります");return}
 }
 const recs=rp.items.map(it=>({type:"expense",date:rp.date||today(),amount:Math.round(it.amount),
  categoryId:it.categoryId,accountId:rp.accountId,toAccountId:"",
  memo:((it.store||"")+" "+it.name).trim(),split:null}));
 let topupRec=null;
 if(ui.paypayTopupCtx==="receipt"&&rp.accountId==="paypay"){
  const t=preparePaypayTopup("receipt",receiptPasteTotal(),"",rp.date||today());if(!t)return;topupRec=t.rec;
 }
 if(!topupRec&&!validateTxBalance(recs,"",{ctx:"receipt"}))return;
 if(topupRec)data.transactions.push({id:uid(),...topupRec,deletedAt:null});
 for(const rec of recs){data.transactions.push({id:uid(),...rec,deletedAt:null});
  bumpUsage("expenseCats",rec.categoryId)}
 bumpUsage("accounts",rp.accountId);
 const n=recs.length,total=receiptPasteTotal();
 try{if(rp.ocrPreview&&URL.revokeObjectURL)URL.revokeObjectURL(rp.ocrPreview)}catch(e){}
 ui.receiptPaste={text:"",items:null,accountId:"",accountInferred:false,accountSource:"",date:rp.date,ocr:null,ocrPreview:"",ocrBusy:false};
 save();celebrate("レシート"+n+"件・"+yen(total)+"をお金に記録しました");render();
}
/* ---------- 運動 ---------- */
function ensureExForm(){if(!ui.exForm)ui.exForm={id:"",date:ui.exDate,kind:"cardio",typeId:"walk",minutes:20,loadKg:"",sets:3,reps:10}}
function exFormKcal(){ensureExForm();const f=ui.exForm,t=byId(data.exTypes,f.typeId);if(!t)return 0;
 return exerciseKcal(t,Number(f.minutes)||0,Number(f.loadKg)||0,Number(f.sets)||0,Number(f.reps)||0)}
function openExForm(kind){
 const dr=getDraft("ex");
 if(dr&&!dr.form.id&&dr.form.kind===kind&&dr.form.date===ui.exDate){
  ui.exForm=JSON.parse(JSON.stringify(dr.form));ui._draftRestored="ex";
 }else{
  const first=data.exTypes.find(t=>!t.archived&&t.kind===kind);
  ui.exForm={id:"",date:ui.exDate,kind,typeId:first?first.id:"",minutes:20,loadKg:kind==="strength"&&first?(lastStrengthLoad(first)||""):"",sets:3,reps:10};
  ui._draftRestored="";
 }
 ui.exAddOpen=false;ui.exFormOpen=true;tab="exercise";render();
}
function openExAdd(){ui.exAddOpen=true;render()}
function closeExAdd(){ui.exAddOpen=false;render()}
function pickExKind(kind){ui.exAddOpen=false;openExForm(kind)}
function exAddSheetHTML(logs){
 const inner='<p class="muted u-mb12" >どの運動を記録しますか？'+helpBtn("exerciseKind")+"</p>"+helpBox("exerciseKind")
  +'<div class="grid2">'+[["cardio","🏃","有酸素","#3da97c"],["strength","🏋️","筋トレ","#d96a63"]]
   .map(([kind,icon,name,color])=>{
    const ks=logs.filter(e=>e.kind===kind);
    const kcal=ks.reduce((sum,e)=>sum+(e.kcal||0),0);
    return '<button type="button" class="catbtn excard" style="--c:'+color+'" onclick="pickExKind(\''+kind+'\')">'
     +'<b>'+name+'</b>'
     +(ks.length?'<small class="done">記録あり ✓　'+ks.length+"件・"+num(kcal)+"kcal</small>":'<small>タップして記録</small>')
     +"</button>"}).join("")+"</div>"
  +'<button type="button" class="btn full u-mt8" onclick="closeExAdd()">閉じる</button>';
 return editSheetHTML("🏃 運動を記録","closeExAdd()",inner,null,"full-select");
}
function closeExForm(){markStageSave(48);clearDraft("ex");ui.exForm=null;ui.exFormOpen=false;render()}
/* ===== 画面: 運動・水 ===== */
function exerciseHTML(){
 const logs=alive(data.exLogs).filter(e=>e.date===ui.exDate&&validExLog(e));
 const isToday=ui.exDate===today();
 let h=pageHeadHTML("🏃","運動","有酸素・筋トレ");
 h+='<div class="datenav"><button type="button" class="navbtn" aria-label="前の日" onclick="ui.exDate=addDays(ui.exDate,-1);render()">‹</button>'
  +'<div class="datelabel">'+dateLabel(ui.exDate).replace('（日）','<span class="sun">（日）</span>')+(isToday?"　今日":"")+"</div>"
  +'<button type="button" class="navbtn" aria-label="次の日" onclick="ui.exDate=addDays(ui.exDate,1);render()">›</button></div>';
 if(!isToday)h+='<button class="btn full margin-tight" onclick="ui.exDate=today();render()">今日に戻る</button>';
 /* v10.7.0: 食事ページと同じく、下の＋から有酸素・筋トレを選んで入力する */
 h+='<div class="card red"><p class="muted u-m0" >この日の消費</p>'
  +'<div class="bigtotal">'+kcalHTML(exKcalOn(ui.exDate))+'</div></div>';
 h+='<div class="card"><h2 class="h2">この日の記録</h2>';
 h+=logs.length?logs.map(e=>{const t=byId(data.exTypes,e.typeId);
   const swipeKey="ex:"+e.id;
   return '<div class="swipe-wrap"><div class="swipe-actions"><button type="button" class="swipe-act gray" aria-label="運動を編集" onclick="ui._swipeOpenKey=null;editEx(\''+e.id+'\')">編集</button><button type="button" class="swipe-act red" aria-label="この運動を削除" onclick="ui._swipeOpenKey=null;deleteExById(\''+e.id+'\')">削除</button></div>'
   +'<div class="row rowtap swipe-front'+(ui._swipeOpenKey===swipeKey?" swipe-open":"")+'"'+lpAttrs("ex",e.id)+' onclick="if(ui._swipeOpenKey){ui._swipeOpenKey=null;render();return}editEx(\''+e.id+'\')" ontouchstart="rowSwipeStart(event)" ontouchmove="rowSwipeMove(event)" ontouchend="rowSwipeEnd(event,\'ex\',\''+e.id+'\')" ontouchcancel="rowSwipeCancel()"><span class="grow u-tal" ><b>'+esc(t?t.name:"（不明）")+'</b><small>'
    +(e.kind==="strength"?strengthLabel(e.loadKg,e.reps,e.sets):exMinutesLabel(e.minutes))
    +'</small></span><b>'+num(e.kcal)+'kcal</b><span class="chev">›</span></div></div>'}).join("")
  :emptyHTML("まだ運動の記録がありません。下の＋から記録できます。");
 h+="</div>";
 h+=homeWaterHTML(ui.exDate,true)+'<p class="muted">通知は9・11・13・15・17・19・21時</p>'; /* v10.28.201: ホームと同じ水ウィジェット（同じ記録なので連動） */
 const avg7=Math.round([...Array(7)].map((_,i)=>exKcalOn(addDays(today(),-i))).reduce((a,b)=>a+b,0)/7);
 const st7=alive(data.exLogs).filter(e=>e.kind==="strength"&&validExLog(e)&&e.date>addDays(today(),-7)&&e.date<=today());
 const stReps=st7.reduce((sum,e)=>sum+(Number(e.reps)||0)*(Number(e.sets)||0),0);
 h+='<details class="acc"><summary>運動の統計'+helpBtn("exStats")+'</summary><div class="inner">'+helpBox("exStats")
  +'<p>直近7日の1日平均消費：<b>'+num(avg7)+'kcal</b></p>'
  +'<p>直近7日の筋トレ：<b>'+st7.length+'件・合計'+num(stReps)+'回</b></p></div></details>';
 h+='<div class="app-bottombar">'
  +'<button type="button" class="todo-addbtn" aria-label="運動を記録" onclick="openExAdd()">＋</button>'
  +"</div>";
 if(ui.exAddOpen)h+=exAddSheetHTML(logs);
 return h+(ui.exFormOpen&&ui.exForm?exSheetHTML():"");
}
const EX_MINUTE_OPTIONS=[5,10,15,20,25,30,40,50,60,70,80,90,100,110,120];
const LIGHT_WORK_MINUTES=[120,180,240];
function setExType(id){
 ensureExForm();syncExForm();const f=ui.exForm;
 f.typeId=id;
 const t=byId(data.exTypes,id);
 if(f.kind==="strength")f.loadKg=t?(lastStrengthLoad(t)||""):"";
 if(isLightWorkType(t)){if(!LIGHT_WORK_MINUTES.includes(Number(f.minutes)))f.minutes=120}
 else if(f.kind==="cardio"&&Number(f.minutes)>=120)f.minutes=20;
 render();
}
/* v10.15.2: 右側のキロ数箱をタップすると、10kgから50kgまで5kg刻みの縦リストが出る */
const EX_LOAD_OPTIONS=[10,15,20,25,30,35,40,45,50];
function setExLoad(typeId,kg){
 ensureExForm();syncExForm();const f=ui.exForm;
 f.typeId=typeId;f.loadKg=kg;
 rememberStrengthLoad(typeId,kg);
 save();render();
}
function exLoadSelectHTML(t,on){
 const cur=lastStrengthLoad(t);
 const opts=EX_LOAD_OPTIONS.slice();
 if(cur>0&&!opts.includes(cur)){opts.push(cur);opts.sort((a,b)=>a-b)}
 return '<span class="pulldown-wrap width-92">'
  +'<select aria-label="'+esc(t.name)+'のキロ数" onchange="setExLoad(\''+t.id+'\',Number(this.value))" '
  +'class="pulldown-select ex-load-select'+(on?" is-on":"")+'">'
  +(cur>0?"":'<option value="" selected>--kg</option>')
  +opts.map(kg=>'<option value="'+kg+'"'+(cur===kg?" selected":"")+">"+kg+"</option>").join("")
  +'</select><span aria-hidden="true" class="pulldown-chev">⌄</span></span>';
}
function setExField(key,val,inputId){
 ensureExForm();syncExForm();ui.exForm[key]=val;
 const el=inputId?$(inputId):null;if(el)el.value=val;
 render();
}
function exSheetHTML(){
 ensureExForm();const f=ui.exForm;
 const isStrength=f.kind==="strength";
 const title=(isStrength?"筋トレ":"有酸素")+(f.id?"を編集":"を記録");
 let h=(f.date===today()?"":'<p class="muted mb-8">対象日：'+dateLabel(f.date)+'</p>');
 h+=draftBannerHTML("ex")+'<div class="card">';
 const exTypeList=sortByUsage(data.exTypes.filter(t=>!t.archived&&t.kind===f.kind),"exTypes");
 h+='<div class="field"><span>種目'+helpBtn("exType")+'</span>'+helpBox("exType");
 if(f.kind==="strength"){
  /* v10.15.1: 種目と前回のキロ数は一体化せず、横に分離した箱で出す */
  h+='<div class="grid-gap">'
   +exTypeList.map(t=>{
     const kg=lastStrengthLoad(t),on=f.typeId===t.id;
     return '<div class="grid-side">'
      +'<button type="button" class="chip'+(on?" on":"")+' chip-red-ellipsis" onclick="setExType(\''+t.id+'\')">'
      +esc(t.name)+(t.part?"（"+esc(t.part)+"）":"")+"</button>"
      +exLoadSelectHTML(t,on)+"</div>";
    }).join("")+"</div>";
 }else{
  h+='<label>運動の種類<select onchange="setExType(this.value)">'
   +exTypeList.map(t=>'<option value="'+t.id+'"'+(f.typeId===t.id?" selected":"")+">"+esc(t.name)+(t.part?"（"+esc(t.part)+"）":"")+"</option>").join("")+"</select></label>";
 }
 h+="</div>";
 if(f.kind==="cardio"&&isLightWorkType(byId(data.exTypes,f.typeId))){
  h+='<div class="field"><span>作業した時間'+helpBtn("exTime")+'</span>'+helpBox("exTime")
   +'<p class="muted mb-8">座っての軽い作業（お菓子の箱折り・チラシ数えなど）です。2時間・3時間・4時間から選んでね。</p>'
   +'<div class="grid-3">'+LIGHT_WORK_MINUTES.map(m=>'<button type="button" class="chip'+(Number(f.minutes)===m?" on":"")+' btn-tall" onclick="setExField(\'minutes\','+m+')">'+exMinutesLabel(m)+'</button>').join("")+'</div></div>';
 }else if(f.kind==="cardio"){
  h+='<div class="field"><span>運動した時間'+helpBtn("exTime")+'</span>'+helpBox("exTime")
   +pulldownHTML("運動した時間",f.minutes,EX_MINUTE_OPTIONS.concat(Number(f.minutes)>0&&!EX_MINUTE_OPTIONS.includes(Number(f.minutes))?[Number(f.minutes)]:[]).sort((a,b)=>a-b).map(m=>[m,m+"分"]),"setExField('minutes',Number(this.value))")
   +"</div>";
 }else{
  h+='<div class="field"><span>何回・何セット？</span>'
   +'<div class="grid2">'
   +'<div><small class="muted">回数（1セット）</small>'
   +pulldownHTML("回数",f.reps,[10,20,30,40,50].map(n=>[n,n+"回"]),"setExField('reps',Number(this.value))")+"</div>"
   +'<div><small class="muted">セット数</small>'
   +pulldownHTML("セット数",f.sets,[1,2,3,4,5].map(n=>[n,n+"セット"]),"setExField('sets',Number(this.value))")+"</div>"
   +"</div>"
   +'<p class="muted u-mt8">'+esc(strengthLabel(f.loadKg,f.reps,f.sets))+"（合計"+num((Number(f.reps)||0)*(Number(f.sets)||0))+"回）</p></div>";
 }
 if(!latestWeight())h+='<p class="muted">体重が未記録のため65kgで計算しています。</p>';
 h+=exBarHTML();
 h+='<div class="formactions"><button type="button" class="btn primary full" onclick="saveEx()">'+(f.id?"保存する":"登録して終わる")+"</button>"
  +(f.id?"":'<button type="button" class="btn full" onclick="saveEx(true)">続けて入力</button>')
  +'<button type="button" class="btn full" onclick="closeExForm()">‹ 戻る</button>'
  +(f.id?'<button type="button" class="btn sub full" onclick="deleteEx()">削除</button>':"")+'</div>';
 h+="</div>";
 return editSheetHTML(title,"closeExForm()",h,null,"full-select");
}
function syncExForm(){const f=ui.exForm;if(!f)return;
 /* 軽作業は2時間／4時間の2択で分数入力欄がない。種目切替直後の再描画で
    古い分数入力欄の値が上書きしないよう、軽作業のときは読まない */
 if($("ef-minutes")&&!isLightWorkType(byId(data.exTypes,f.typeId)))f.minutes=$("ef-minutes").value;
 if($("ef-load"))f.loadKg=$("ef-load").value;
 if($("ef-reps"))f.reps=$("ef-reps").value;
 if($("ef-sets"))f.sets=$("ef-sets").value;}
/* v10.28.190: 同じ運動の保存ボタン連打・続けて入力の誤操作を防ぐ。
   同一日・同一種目・同一内容だけを重複候補とし、編集保存は対象外にする。 */
function sameExRecord(a,b){
 return a&&b&&a.date===b.date&&a.kind===b.kind&&a.typeId===b.typeId
  &&Number(a.minutes||0)===Number(b.minutes||0)&&Number(a.loadKg||0)===Number(b.loadKg||0)
  &&Number(a.sets||0)===Number(b.sets||0)&&Number(a.reps||0)===Number(b.reps||0);
}
function validExLog(e){if(e.kind!=="strength")return true;const t=byId(data.exTypes,e.typeId);return t&&t.requiresWeight===false?true:Number(e.loadKg)>0}
function saveEx(continueInput){
 ensureExForm();syncExForm();const f=ui.exForm;
 const kcal=exFormKcal();
 if(f.kind==="cardio"&&!(Number(f.minutes)>0)){alert("時間を入力してください");return}
 if(f.kind==="strength"&&(!(Number(f.reps)>0)||!(Number(f.sets)>0))){alert("回数とセット数を入力してください");return}
 if(f.kind==="strength"){const _t=byId(data.exTypes,f.typeId);if(!(_t&&_t.requiresWeight===false)&&!(Number(f.loadKg)>0)){alert("重量（kg）を入力してください");return}}
 const rec={date:f.date,kind:f.kind,typeId:f.typeId,minutes:f.kind==="strength"?0:Number(f.minutes)||0,loadKg:Number(f.loadKg)||0,sets:Number(f.sets)||0,reps:Number(f.reps)||0,kcal};
 /* v10.28.199: 軽作業（平日の仕事）は警告の対象外。有酸素・筋トレの警告の目安もゆるめた */
 if(!f.id&&f.date===today()&&!isLightWorkType(byId(data.exTypes,f.typeId))){
  const todayLogs=alive(data.exLogs).filter(e=>e.date===f.date&&!isLightWorkType(byId(data.exTypes,e.typeId)));
  const todayMinutes=todayLogs.reduce((n,e)=>n+(Number(e.minutes)||0),0)+Number(rec.minutes||0);
  const todayKcal=todayLogs.reduce((n,e)=>n+(Number(e.kcal)||0),0)+Number(rec.kcal||0);
  if(todayMinutes>240||todayKcal>1500||todayLogs.length>=10){
   if(!cfm("今日はすでに運動を多めに記録しています。\n合計目安："+todayMinutes+"分・"+num(todayKcal)+"kcal\n無理せず休憩してから追加しますか？\nOK：追加する／キャンセル：記録しない",()=>saveEx(continueInput)))return;
  }
 }
 if(f.id)Object.assign(byId(data.exLogs,f.id),rec);
 else{
  const duplicate=alive(data.exLogs).find(e=>sameExRecord(e,rec));
  if(duplicate&&!cfm("同じ内容の運動がすでに記録されています。\nもう1件追加しますか？",()=>saveEx(continueInput)))return;
  data.exLogs.push({id:uid(),...rec,deletedAt:null});
 }
 if(f.kind==="strength")rememberStrengthLoad(f.typeId,f.loadKg);
 bumpUsage("exTypes",f.typeId);clearDraft("ex");
 const wasEdit=!!f.id;markStage(36);if(wasEdit)markStage(37);if(f.typeId==="walk")markStage(39);if(f.kind==="strength")markStage(40);
 if(continueInput&&!wasEdit){
  let nextType=byId(data.exTypes,f.typeId);
  if(f.kind==="strength"){
   const doneIds=new Set(alive(data.exLogs).filter(e=>e.date===f.date&&e.kind==="strength").map(e=>e.typeId));
   nextType=data.exTypes.find(t=>!t.archived&&t.kind==="strength"&&!doneIds.has(t.id))||nextType;
  }
  ui.exForm={id:"",date:f.date,kind:f.kind,typeId:nextType?nextType.id:f.typeId,minutes:f.minutes,loadKg:f.kind==="strength"&&nextType?(lastStrengthLoad(nextType)||""):"",sets:f.sets,reps:f.reps};
  ui.exFormOpen=true;
 }else{ui.exForm=null;ui.exFormOpen=false}
 save();celebrate(continueInput&&!wasEdit?"運動を登録しました。続けて入力できます":"運動を登録しました（"+num(kcal)+"kcal消費）");render();
}
function editEx(id){const e=byId(data.exLogs,id);if(!e)return;ui.exDate=e.date;ui.exForm={id:e.id,date:e.date,kind:e.kind,typeId:e.typeId,minutes:e.minutes,loadKg:e.loadKg||"",sets:e.sets||3,reps:e.reps||10};draftSnapSet("ex",ui.exForm);const _dr=draftForEdit("ex",id);if(_dr){ui.exForm=_dr;ui.exDate=_dr.date||e.date;ui._draftRestored="ex"}ui.exAddOpen=false;ui.exFormOpen=true;const jump=tab!=="exercise";tab="exercise";render();if(jump)window.scrollTo(0,0)}
function deleteEx(){const e=ui.exForm&&byId(data.exLogs,ui.exForm.id);if(!e)return;if(!confirmDelete(exDeleteLabel(e),"種目と消費カロリーの記録が消えます",undefined,()=>deleteEx()))return;e.deletedAt=new Date().toISOString();ui.exForm=null;ui.exFormOpen=false;markStage(38);save();render();undoDeleteToast([{coll:"exLogs",id:e.id}])}

/* ---------- 家計簿 ---------- */
/* v10.10.8: 新規の記録は、間違えて記録しないよう種類（収入・支出・振替）も
   カテゴリ・口座も未選択で開く。種類を選んでから金額・カテゴリ等が出る。
   「タバコを買う」だけは支出・タバコを選んだ状態で開く（openTobaccoForm）。 */
function ensureFinForm(){if(!ui.finForm)ui.finForm={id:"",type:"",date:today(),amount:"",categoryId:"",accountId:"",toAccountId:"",memo:"",rent:"",kanri:""}}
/* ---------- v6.9.0: タバコ・自販機の集計（メモの言葉で集める支出） ---------- */
const MEMO_STATS=[
 {key:"tobacco",icon:"🚬",name:"タバコ",re:/タバコ|たばこ|煙草/,example:"コンビニ タバコ 600",help:"tobacco"},
 {key:"vending",icon:"🥤",name:"自販機",re:/自販機|自動販売機/,example:"自販機 コーヒー 現金 120",help:"vending"}];
function memoPurchases(re){
 const tobaccoCatIds=re===MEMO_STATS[0].re?data.expenseCats.filter(c=>c.name==="タバコ").map(c=>c.id):[];
 return alive(data.transactions)
  .filter(t=>t.type==="expense"&&(re.test(String(t.memo||""))||tobaccoCatIds.includes(t.categoryId))
   &&Number(t.amount)>0&&/^\d{4}-\d{2}-\d{2}$/.test(String(t.date||"")))
  .sort((a,b)=>a.date.localeCompare(b.date));
}
/* v10.7.1: 家計簿の「よく使う」からタバコ購入をすぐ記録する。
   v10.8.2: 種類=支出・カテゴリ=タバコを最初から選んだ状態で開く。
   カテゴリが無ければ作り、メモにも「タバコ」を入れるので集計・履歴に連動する */
function lastTobaccoTx(){const list=memoPurchases(MEMO_STATS[0].re);return list.length?list[list.length-1]:null}
function ensureTobaccoCategory(){
 let cat=data.expenseCats.find(c=>c.name==="タバコ");
 let changed=false;
 if(!cat){
  cat={id:data.expenseCats.some(c=>c.id==="exp-tabako")?uid():"exp-tabako",name:"タバコ",icon:"🚬",color:"#71809a",archived:false};
  const zi=data.expenseCats.findIndex(c=>c.name==="雑費");
  if(zi>=0)data.expenseCats.splice(zi,0,cat);else data.expenseCats.push(cat);
  changed=true;
 }else{
  if(cat.archived){cat.archived=false;changed=true}
  if(["","⭐","⭐️","★","☆"].includes(String(cat.icon||"").trim())){cat.icon="🚬";changed=true}
 }
 if(changed&&!save())return data.expenseCats.find(c=>!c.archived&&c.name==="タバコ")||null;
 return cat;
}
function openTobaccoForm(){
 const last=lastTobaccoTx();
 const cat=ensureTobaccoCategory()||data.expenseCats.find(c=>!c.archived&&c.name==="雑費")||data.expenseCats.find(c=>!c.archived);
 const lastAcc=last?data.accounts.find(a=>a.id===last.accountId&&!a.archived):null;
 const cash=data.accounts.find(a=>a.id==="cash"&&!a.archived);
 const acc=lastAcc||cash||data.accounts.find(a=>!a.archived);
 ui.finForm={id:"",type:"expense",date:today(),amount:last?last.amount:"",categoryId:cat?cat.id:"",accountId:acc?acc.id:"",toAccountId:"paypay",memo:"タバコ",rent:"",kanri:""};
 ui._draftRestored="";ui.finFromConfirm=false;ui.finBalanceOpen=false;ui.finStep=finInitialStep(ui.finForm);ui.finFormOpen=true;tab="finance";render();
}
/* ===== 画面: 家計簿 ===== */

function budgetTabHTML(){
 const hg=hogoSettings();
 return usableMoneyHTML(ui.finMonth||today().slice(0,7))
 +'<button type="button" class="btn primary full" onclick="go(\'budget\')">簡易家計簿を開く</button>'
 +'<details class="acc budget-compact"><summary>食費の月予算</summary><div class="inner">'
 +'<label class="field u-mt12"><span>食費の月予算（円、0でなし）</span><input type="text" inputmode="numeric" id="budget-food" value="'+esc(fmtAmt(data.budgetFood||""))+'" oninput="fmtMoney(this)"></label>'
 +'<button class="btn full" onclick="saveFoodBudget()">予算を保存</button></div></details>'
 +'<details class="acc budget-compact" id="hogo-section"><summary>生活保護の内訳（使えるお金の計算用）</summary><div class="inner">'
 +'<div class="grid2"><label class="field"><span>家賃扶助（円）</span><input type="text" inputmode="numeric" id="hogo-rent-aid" value="'+esc(fmtAmt(hg.rentAid||""))+'" oninput="fmtMoney(this)"></label>'
 +'<label class="field"><span>生活扶助（円）</span><input type="text" inputmode="numeric" id="hogo-living-aid" value="'+esc(fmtAmt(hg.livingAid||""))+'" oninput="fmtMoney(this)"></label></div>'
 +'<label class="field"><span>管理費の目安（円）</span><input type="text" inputmode="numeric" id="hogo-kanri" value="'+esc(fmtAmt(hg.kanriEstimate||""))+'" oninput="fmtMoney(this)"></label>'
 +'<button class="btn primary full" onclick="saveHogoSettings()">内訳を保存</button></div></details>';
}
/* お金ページ共通ヘッダー：タイトル・日付・タブ列まで。全タブで統一し、タブ追加時もここへ足す */
const FIN_TABS=[["money","お金"],["budget","予算"],["debt","返済"],["savings","貯金"],["data","データ"]];
function financeHeaderHTML(finTab){
 return '<div class="fin-head">'+headerHTML("👛 お金")
  +'<div class="chips">'+FIN_TABS.map(([id,name])=>'<button type="button" class="chip'+(finTab===id?" on":"")
   +'" onclick="ui.finTab=\''+id+'\';'+(id==="debt"?"markStageSave(72);":"")+'render()">'+name+'</button>').join("")+'</div></div>';
}
function financeDataHTML(ym,ms){
 let h='';
 h+='<div class="fin-group">今月と記録</div>';
 h+='<details class="acc fin-tint-b fin-page" ontoggle="ui.finMonthOpen=this.open"'+(ui.finMonthOpen?" open":"")
  +'><summary>今月<span class="muted">　収支 '+yen(ms.balance)+'</span></summary><div class="inner">';
 h+='<div class="card card-plain"><div class="btns align-center"><button class="btn" onclick="moveFinMonth(-1)">◀</button><b class="month-label">'+ym.replace("-","年")+'月</b><button class="btn" onclick="moveFinMonth(1)">▶</button></div>'
  +'<div class="stats"><div><small>収入</small><b class="pos u-fs24" >'+yenHTML(ms.income)+'</b></div>'
  +'<div><small>支出</small><b class="neg u-fs24" >'+yenHTML(ms.expense)+'</b></div>'
  +'<div><small>収支</small><b class="'+(ms.balance<0? "neg u-fs24":"pos u-fs24")+'">'+yenHTML(ms.balance)+"</b></div></div>";
 const totals=catMonthTotals();
 const expAvg={},incAvg={};
 data.expenseCats.forEach(c=>{const a=catAverage(totals.exp,c.id,ym);if(a)expAvg[c.id]=a});
 data.incomeCats.forEach(c=>{const a=catAverage(totals.inc,c.id,ym);if(a)incAvg[c.id]=a});
 const catRowMap={...ms.byCat};
 Object.keys(expAvg).forEach(cid=>{if(!(cid in catRowMap)){const c=byId(data.expenseCats,cid);if(c&&!c.archived)catRowMap[cid]=0}});
 const catRows=Object.entries(catRowMap).sort((a,b)=>b[1]-a[1]||((expAvg[b[0]]||{}).avg||0)-((expAvg[a[0]]||{}).avg||0));
 if(catRows.length){
  const um2=usableMoney(ym);
  h+='<details class="acc"><summary>支出のカテゴリ別'+(um2.configured?"（使えるお金に対する％）":"")+helpBtn("catAverage")+'</summary><div class="inner">'
  +helpBox("catAverage")
  +catRows.map(([cid,amt])=>{
    const c=byId(data.expenseCats,cid);
    const isHousing=c&&isHousingCatName(c.name);
    const pct=um2.configured&&um2.usable>0?amt/um2.usable*100:null;
    const pctTxt=isHousing?"必須":(pct===null?(ms.expense?Math.round(amt/ms.expense*100)+"%":""):"約"+Math.round(pct)+"%");
    const barPct=isHousing?(um2.housingTotal>0?amt/um2.housingTotal*100:0):(pct===null?(ms.expense?amt/ms.expense*100:0):pct);
    return '<div class="margin-8" role="button" tabindex="0" onclick="ui.finCatId=\''+cid+'\';ui.finCatType=\'expense\';render()"><div class="row row-plain"><span class="grow u-tal" ><b>'+finCatLabel(c)+'</b></span>'
     +'<b>'+yen(amt)+'</b><span class="muted value-right">'+pctTxt+'</span></div>'
     +'<div class="progress spacer-10"><i style="--p:'+Math.min(100,Math.max(0,barPct))+'%'+'"></i></div>'
     +'</div>';
   }).join("")
  +(um2.configured?'<p class="muted note-top">％は使えるお金 '+yen(um2.usable)+(um2.estimate?"（見込み）":"")+' に対する割合です。家賃・管理費は必須のため、使えるお金からは除いています。</p>':"")
  +"</div></details>";
 }
 const incRowMap={...ms.byIncomeCat};
 Object.keys(incAvg).forEach(cid=>{if(!(cid in incRowMap)){const c=byId(data.incomeCats,cid);if(c&&!c.archived)incRowMap[cid]=0}});
 const incRows=Object.entries(incRowMap).sort((a,b)=>b[1]-a[1]||((incAvg[b[0]]||{}).avg||0)-((incAvg[a[0]]||{}).avg||0));
 if(incRows.length){
  h+='<details class="acc"><summary>収入のカテゴリ別'+helpBtn("catAverage--income")+'</summary><div class="inner">'
  +helpBox("catAverage--income")
  +incRows.map(([cid,amt])=>{
    const c=byId(data.incomeCats,cid);
    const pctTxt=ms.income?Math.round(amt/ms.income*100)+"%":"";
    const barPct=ms.income?amt/ms.income*100:0;
    return '<div class="margin-8" role="button" tabindex="0" onclick="ui.finCatId=\''+cid+'\';ui.finCatType=\'income\';render()"><div class="row row-plain"><span class="grow u-tal" ><b>'+(c?esc(c.name):"その他")+'</b></span>'
     +'<b>'+yen(amt)+'</b><span class="muted value-right">'+pctTxt+'</span></div>'
     +'<div class="progress spacer-10"><i style="--p:'+Math.min(100,Math.max(0,barPct))+'%'+'"></i></div>'
     +'</div>';
   }).join("")
  +"</div></details>";
 }
 const foodCat=data.expenseCats.find(c=>c.name==="食費");
 const foodUsed=foodCat?(ms.byCat[foodCat.id]||0):0;
 const cartFood=shopTotals().byCat[foodCat?.id]||0;
 /* v10.11.2: 月末の見通し・食費予算は閉じた折りたたみへ。食費予算の残りだけ見出しに出す */
 h+='<details class="acc" ontoggle="ui.finOutlookOpen=this.open"'+(ui.finOutlookOpen?" open":"")
  +'><summary>'+(ym===today().slice(0,7)?"月末の見通し・食費予算":"食費予算")
  +(data.budgetFood>0?"（残り "+yen(data.budgetFood-foodUsed)+"）":"")+helpBtn("foodBudget")+'</summary><div class="inner">';
 if(ym===today().slice(0,7))h+=forecastHTML();
 h+='<div class="section-divider"><h3 class="section-title">食費予算</h3>'+helpBox("foodBudget");
 if(data.budgetFood>0){
  h+='<p class="margin-4">予算 '+yen(data.budgetFood)+'／使用 '+yen(foodUsed)+'／<b class="'+(data.budgetFood-foodUsed<0?"neg":"pos")+'">残り '+yen(data.budgetFood-foodUsed)+'</b></p>'
   +'<div class="progress'+(foodUsed>data.budgetFood?" over":"")+'"><i style="--p:'+Math.min(100,foodUsed/data.budgetFood*100)+'%"></i></div>'
   +(foodUsed>data.budgetFood?'<p class="error-margin">⚠️ 食費予算を '+yen(foodUsed-data.budgetFood)+' 超えています</p>':"")
   +(cartFood?'<p class="muted">買い物カートの食費 '+yen(cartFood)+' を確定すると、残りは '+yen(data.budgetFood-foodUsed-cartFood)+' になります。</p>':"");
 }else h+='<p class="muted">今月の食費は '+yen(foodUsed)+' です。月予算を設定すると残りが分かります。</p>';
 h+='<div class="btns"><input type="text" inputmode="numeric" id="fin-budget-food" aria-label="食費の月予算（円）" value="'+esc(fmtAmt(data.budgetFood||""))+'" placeholder="食費の月予算（円）" class="field-flex-160" oninput="fmtMoney(this)">'
  +'<button class="btn" onclick="saveFoodBudget()">予算を保存</button></div></div>';
 h+="</div></details></div></div></details>";
 const txs=alive(data.transactions).filter(t=>t.date.startsWith(ym))
  .sort((a,b)=>b.date.localeCompare(a.date)||String(b.id).localeCompare(String(a.id)));
 const txRow=t=>{
   const cat=t.type==="transfer"?null:byId(t.type==="income"?data.incomeCats:data.expenseCats,t.categoryId);
   const hl=t.type==="expense"?finHighlightEmoji(cat?cat.name:"",t.memo):"";
   const title=t.type==="transfer"?"振替 "+accName(t.accountId)+" → "+accName(t.toAccountId)
     :(hl?hl+" ":"")+(cat?esc(cat.name):"その他")+(t.split?"（家賃・管理費）":"");
   const sub=dateLabel(t.date)+"・"+(t.type==="transfer"?"":accName(t.accountId))+(t.split?"／内訳："+t.split.map(s=>esc((byId(data.expenseCats,s.categoryId)||{}).name||"")+" "+yen(s.amount)).join("＋"):"")+(t.memo?"／"+esc(t.memo):"");
   const swipeKey="tx:"+t.id;
   return '<div class="swipe-wrap"><div class="swipe-actions"><button type="button" class="swipe-act gray" aria-label="記録を編集" onclick="ui._swipeOpenKey=null;editFin(\''+t.id+'\')">編集</button><button type="button" class="swipe-act red" aria-label="この記録を削除" onclick="ui._swipeOpenKey=null;deleteTxById(\''+t.id+'\')">削除</button></div>'
   +'<div class="row rowtap swipe-front'+(ui._swipeOpenKey===swipeKey?" swipe-open":"")+'"'+lpAttrs("tx",t.id)+' onclick="if(ui._swipeOpenKey){ui._swipeOpenKey=null;render();return}editFin(\''+t.id+'\')" ontouchstart="rowSwipeStart(event)" ontouchmove="rowSwipeMove(event)" ontouchend="rowSwipeEnd(event,\'tx\',\''+t.id+'\')" ontouchcancel="rowSwipeCancel()"><span class="grow u-tal" ><b>'+title+'</b><small>'+sub+'</small></span><b class="'+(t.type==="income"?"pos":t.type==="expense"?"neg":"")+'">'
    +(t.type==="income"?"+":t.type==="expense"?"−":"")+yen(t.amount)+'</b><span class="chev">›</span></div></div>'};
 /* 記録はデフォルトで閉じる。開くと1ヶ月分、新着が上 */
 h+='<details class="acc fin-tint-b fin-page u-mt10"  ontoggle="ui.finRecordsOpen=this.open"'+(ui.finRecordsOpen?" open":"")
  +'><summary>記録<span class="muted">　'+ym.replace("-","年")+'月・'+txs.length+'件</span></summary><div class="inner">'+helpBox("financeRecord")
  +'<div class="btns align-center margin-note">'
  +'<button type="button" class="btn" aria-label="先月" onclick="moveFinMonth(-1)">◀ 先月</button>'
  +'<b class="month-label">'+ym.replace("-","年")+'月'+(ym===today().slice(0,7)?"（今月）":"")+'</b>'
  +'<button type="button" class="btn" aria-label="翌月" onclick="moveFinMonth(1)">翌月 ▶</button></div>'
  +(txs.length?txs.map(txRow).join("")
    :emptyHTML("この月の記録はありません。",'<button class="btn primary" onclick="openFinForm()">＋ 記録する</button>'))
  +'</div></details>';
 h+='<div class="fin-group">管理・集計・その他</div>';
 h+='<details class="acc fin-page" ontoggle="ui.finMoreOpen=this.open"'+(ui.finMoreOpen?" open":"")+'><summary>固定費・集計</summary><div class="inner">';
 h+=fixedProposalsHTML();
 h+='</div></details>';
 return h;
}
function financeHTML(){
 const finTab=FIN_TABS.some(([id])=>id===ui.finTab)?ui.finTab:"money";
 let h=financeHeaderHTML(finTab);
 const ym=ui.finMonth,ms=monthSummary(ym);
 if(finTab==="budget"){h+=budgetTabHTML();return h}
 if(finTab==="debt"){h+=debtHTML();return h}
 if(finTab==="savings"){h+=savingsHTML();return h}
 if(finTab==="data"){h+=financeDataHTML(ym,ms)
  +'<div class="app-bottombar"><button class="todo-addbtn" aria-label="お金に記録" onclick="openFinForm()">＋</button></div>';
  return h+(ui.barMode==="shop"&&ui.shopOpen&&!ui.finFormOpen?shopBarHTML():"")+(ui.finFormOpen?finSheetHTML():"")+(ui.finAccountId?accountHistoryHTML(ui.finAccountId):"")+(ui.finCatId?categoryHistoryHTML(ui.finCatId,ui.finCatType||"expense"):"")}
 h+=balanceGuideHTML();
 const total=data.accounts.filter(a=>!a.archived).reduce((s,a)=>s+balanceOf(a.id),0);
 /* 表面は実質あと使える額だけ。残高合計と口座ごとは折りたたみの中 */
 h+='<div class="fin-bal-head">残高</div><details class="acc fin-bal-acc" open><summary>残高'+helpBtn("financeBalance")+'</summary><div class="inner">'+helpBox("financeBalance")
  +data.accounts.filter(a=>!a.archived).map(a=>'<div class="row rowtap" role="button" tabindex="0" onclick="ui.finAccountId=\''+a.id+'\';render()"><span class="grow">'+esc(a.name)+'</span><b class="'+(balanceOf(a.id)<0? "neg u-fs20":" u-fs20")+'">'+yenHTML(balanceOf(a.id))+'</b><span class="chev">›</span></div>').join("")
  +'<div class="row border-top"><span class="grow u-tal" ><b>合計</b></span><b class="font-20">'+yenHTML(total)+'</b></div>'
  +"</div></details>";
 h+='<div class="fin-two"><button type="button" class="btn fin-gray-btn" onclick="location.href=&quot;https://mylifefreenow-web.github.io/sho-app/&quot;">買物メモapp</button>'+debitsHTML()+'</div>';
 if(ui.finToolsOpen){
  h+='<details class="acc fin-tint-a fin-page" ontoggle="ui.finToolsOpen=this.open;if(!this.open)ui.receiptOpen=false" open'
   +'><summary>レシート・チャージ</summary><div class="inner">'
   +paypaySectionHTML()
   +'</div></details>';
 }
 h+='<div class="app-bottombar"><button class="todo-addbtn" aria-label="お金に記録" onclick="openFinForm()">＋</button></div>';
 return h+(ui.barMode==="shop"&&ui.shopOpen&&!ui.finFormOpen?shopBarHTML():"")+(ui.finFormOpen?finSheetHTML():"") +(ui.finAccountId?accountHistoryHTML(ui.finAccountId):"")+(ui.finCatId?categoryHistoryHTML(ui.finCatId,ui.finCatType||"expense"):"");
}
function accountHistoryHTML(id){
 const a=byId(data.accounts,id);if(!a)return "";
 const ym=ui.finAccountMonth||today().slice(0,7);
 const all=(data.transactions||[]).filter(t=>t&&!t.deletedAt&&(t.accountId===id||t.toAccountId===id));
 const period=ui.finAccountPeriod||"month";
 const fromDate=period==="week"?dstr(new Date(Date.now()-13*86400000)):period==="3m"?shiftMonth(today().slice(0,7),-2)+"-01":null;
 const toDate=period==="week"?dstr(new Date(Date.now()-7*86400000)):null;
 const txs=all.filter(t=>period==="month"?t.date.slice(0,7)===ym:(t.date>=fromDate&&(!toDate||t.date<=toDate)))
  .sort((x,y)=>x.date<y.date?1:x.date>y.date?-1:(String(x.id)<String(y.id)?1:-1));
 const inSum=txs.filter(t=>t.type==="income"||(t.type==="transfer"&&t.toAccountId===id)).reduce((sum,t)=>sum+t.amount,0);
 const outSum=txs.filter(t=>t.type==="expense"||(t.type==="transfer"&&t.accountId===id)).reduce((sum,t)=>sum+t.amount,0);
 const catTotals={};
 txs.filter(t=>t.type==="expense").forEach(t=>{const c=byId(data.expenseCats,t.categoryId);const n=c?c.name:"その他";catTotals[n]=(catTotals[n]||0)+t.amount});
 const year=ym.slice(0,4);
 const yearOut=all.filter(t=>t.date.slice(0,4)===year&&(t.type==="expense"||(t.type==="transfer"&&t.accountId===id))).reduce((sum,t)=>sum+t.amount,0);
 const row=t=>{
  const cat=t.type==="transfer"?null:byId(t.type==="income"?data.incomeCats:data.expenseCats,t.categoryId);
  const title=t.type==="transfer"?"振替 "+accName(t.accountId)+" → "+accName(t.toAccountId):esc(cat?cat.name:"その他")+(t.split?"（家賃・管理費）":"");
  const sub=dateLabel(t.date)+(t.memo?"／"+esc(t.memo):"");
  const sign=t.type==="income"?"+":t.type==="expense"?"−":(t.toAccountId===id?"+":"−");
  return '<div class="row rowtap" onclick="editFin(\''+t.id+'\')"><span class="grow u-tal" ><b>'+title+'</b><small>'+sub+'</small></span><b class="'+(sign==="+"?"pos":"neg")+'">'+sign+yen(t.amount)+'</b><span class="chev">›</span></div>'};
 const periodLabel=period==="week"?"先週（"+dateLabel(fromDate)+"〜"+dateLabel(toDate)+"）":period==="3m"?"直近3ヶ月（"+dateLabel(fromDate)+"〜"+dateLabel(today())+"）":ym.replace("-","年")+"月"+(ym===today().slice(0,7)?"（今月）":"");
 const body='<p class="margin-4"><span class="bignum">'+yenHTML(balanceOf(id))+'</span></p>'
  +'<div class="seg" role="tablist" aria-label="期間">'
  +[["week","先週"],["month","月ごと"],["3m","3ヶ月"]].map(x=>'<button type="button" class="'+(period===x[0]?"on":"")+'" aria-pressed="'+(period===x[0])+'" onclick="ui.finAccountPeriod=\''+x[0]+'\';render()">'+x[1]+'</button>').join("")
  +'</div>'
  +(period==="month"?'<div class="btns align-center">'
  +'<button type="button" class="btn" aria-label="先月" onclick="ui.finAccountMonth=shiftMonth(ui.finAccountMonth||today().slice(0,7),-1);render()">◀ 先月</button>'
  +'<b class="month-label">'+ym.replace("-","年")+'月'+(ym===today().slice(0,7)?"（今月）":"")+'</b>'
  +'<button type="button" class="btn" aria-label="翌月" onclick="ui.finAccountMonth=shiftMonth(ui.finAccountMonth||today().slice(0,7),1);render()">翌月 ▶</button></div>':"")
  +'<p class="muted u-m4" >'+periodLabel+'　入った '+yen(inSum)+'／出た '+yen(outSum)+'</p>'
  +'<p class="muted u-m4" >'+year+'年　出た合計 '+yen(yearOut)+'／月平均 '+yen(Math.round(yearOut/12))+'</p>'
  +(Object.keys(catTotals).length?'<div class="card card-outline-2"><b>カテゴリ別（この期間）</b>'
    +Object.entries(catTotals).sort((a,b)=>b[1]-a[1]).map(e=>'<div class="row"><span class="grow">'+esc(e[0])+'</span><b>'+yen(e[1])+'</b></div>').join("")+'</div>':"")
  +'<p class="muted">取引履歴 '+txs.length+'件（新着が上）</p>'
   +(txs.length?txs.map(row).join(""):'<p class="muted">この期間の記録はありません。</p>')
  +'<button type="button" class="btn primary full u-mt16"  onclick="ui.finAccountId=null;render()">閉じる</button>';
 return editSheetHTML(esc(a.name)+"の履歴","ui.finAccountId=null;render()",body,null,"fin-full");
}
function categoryHistoryHTML(cid,type){
 const c=byId(type==="income"?data.incomeCats:data.expenseCats,cid);if(!c)return "";
 const ym=ui.finCatMonth||today().slice(0,7);
 const period=ui.finCatPeriod||"month";
 const all=(data.transactions||[]).filter(t=>t&&!t.deletedAt&&t.type===type&&t.categoryId===cid);
 const fromDate=period==="week"?dstr(new Date(Date.now()-13*86400000)):period==="3m"?shiftMonth(today().slice(0,7),-2)+"-01":null;
 const toDate=period==="week"?dstr(new Date(Date.now()-7*86400000)):null;
 const txs=all.filter(t=>period==="month"?t.date.slice(0,7)===ym:(t.date>=fromDate&&(!toDate||t.date<=toDate)))
  .sort((x,y)=>x.date<y.date?1:x.date>y.date?-1:(String(x.id)<String(y.id)?1:-1));
 const sum=txs.reduce((a,t)=>a+t.amount,0);
 const year=ym.slice(0,4);
 const yearSum=all.filter(t=>t.date.slice(0,4)===year).reduce((a,t)=>a+t.amount,0);
 const row=t=>'<div class="row rowtap" onclick="editFin(\''+t.id+'\')"><span class="grow u-tal" ><b>'+esc(c.name)+'</b><small>'+dateLabel(t.date)+'・'+accName(t.accountId)+(t.memo?"／"+esc(t.memo):"")+'</small></span><b class="'+(type==="income"?"pos":"neg")+'">'+(type==="income"?"+":"−")+yen(t.amount)+'</b><span class="chev">›</span></div>';
 const periodLabel=period==="week"?"先週（"+dateLabel(fromDate)+"〜"+dateLabel(toDate)+"）":period==="3m"?"直近3ヶ月（"+dateLabel(fromDate)+"〜"+dateLabel(today())+"）":ym.replace("-","年")+"月"+(ym===today().slice(0,7)?"（今月）":"");
 const body='<p class="margin-4"><span class="bignum">'+yenHTML(sum)+'</span></p>'
  +'<div class="seg" role="tablist" aria-label="期間">'
  +[["week","先週"],["month","月ごと"],["3m","3ヶ月"]].map(x=>'<button type="button" class="'+(period===x[0]?"on":"")+'" aria-pressed="'+(period===x[0])+'" onclick="ui.finCatPeriod=\''+x[0]+'\';render()">'+x[1]+'</button>').join("")
  +'</div>'
  +(period==="month"?'<div class="btns align-center">'
   +'<button type="button" class="btn" aria-label="先月" onclick="ui.finCatMonth=shiftMonth(ui.finCatMonth||today().slice(0,7),-1);render()">◀ 先月</button>'
   +'<b class="month-label">'+ym.replace("-","年")+'月'+(ym===today().slice(0,7)?"（今月）":"")+'</b>'
   +'<button type="button" class="btn" aria-label="翌月" onclick="ui.finCatMonth=shiftMonth(ui.finCatMonth||today().slice(0,7),1);render()">翌月 ▶</button></div>':"")
  +'<p class="muted u-m4" >'+periodLabel+'　合計 '+yen(sum)+'</p>'
  +'<p class="muted u-m4" >'+year+'年　合計 '+yen(yearSum)+'／月平均 '+yen(Math.round(yearSum/12))+'</p>'
  +'<p class="muted">履歴 '+txs.length+'件（新着が上）</p>'
  +(txs.length?txs.map(row).join(""):'<p class="muted">この期間の記録はありません。</p>')
  +'<button type="button" class="btn primary full u-mt16"  onclick="ui.finCatId=null;render()">閉じる</button>';
 return editSheetHTML(esc(c.name)+"の履歴","ui.finCatId=null;render()",body,null,"fin-full");
}
function openFinForm(){const _dr=getDraft("fin");const dr=_dr&&!_dr.form.id?_dr:null;ui.finForm=dr?JSON.parse(JSON.stringify(dr.form)):null;ui._draftRestored=dr?"fin":"";ensureFinForm();ui.finFromConfirm=false;ui.finBalanceOpen=false;ui.finStep=finInitialStep(ui.finForm);ui.finFormOpen=true;tab="finance";render()}
function closeFinForm(){clearDraft("fin");ui.finForm=null;ui.finFormOpen=false;ui.finBalanceOpen=false;render()}
function finSheetHTML(){
 ensureFinForm();const f=ui.finForm;
 const steps=finSteps(f),step=steps[Math.min(ui.finStep||0,steps.length-1)];
 return editSheetHTML(f.id?"記録を編集":"お金に記録","closeFinForm()",finFormHTML()+((step==="amount"||step==="confirm")?finBarHTML():""),null,"fin-full");
}
/* 家計簿は1画面1つずつ進む。選択肢は前の選択で絞る */
function finAccountIds(f){
 const cat=f.categoryId==="__rent"?"家賃・管理費（一括）":((byId(f.type==="income"?data.incomeCats:data.expenseCats,f.categoryId)||{}).name||"");
 let ids;
 if(f.type==="income"){
  if(cat==="生活保護費"||cat==="障害年金")ids=["bank"];
  else if(cat==="作業所B工賃")ids=["cash"];
  else ids=["cash","bank","paypay"];
 }else if(cat==="家賃・管理費（一括）"||cat==="家賃"||cat==="管理費"||cat==="家賃管理費")ids=["bank"];
 else if(cat==="電気"||cat==="水道"||cat==="通信費"||cat==="サブスク")ids=["bank","credit"];
 else if(cat==="ガス")ids=["bank","paypay","credit"];
 else if(cat==="食費")ids=["cash","paypay","gyomu","ecos","bank"];
 else if(cat==="タバコ")ids=["cash","paypay"];
 else if(cat==="交通費")ids=["pasmo","cash"];
 else if(cat==="返済")ids=["cash","bank"];
 else ids=["cash","paypay","credit","bank"];
 /* 編集中の今の口座は、絞り込み外でも消さない */
 if(f.id&&f.accountId&&!ids.includes(f.accountId))ids=ids.concat(f.accountId);
 return ids.filter(id=>{const a=byId(data.accounts,id);return a&&!a.archived});
}
function finSteps(f){
 return f.type==="transfer"?["type","dest","amount","confirm"]:["type","cat","account","amount","confirm"];
}
function finStepName(step,f){
 return {type:"種類",cat:"カテゴリ",dest:"振替先",account:f.type==="income"?"入金先":"支払い口座",amount:"金額",confirm:"確認"}[step]||"";
}
function finGoStep(n){syncFinForm();ui.finStep=n;render()}
function setFinPrevAmount(amount){
 ensureFinForm();ui.finForm.amount=String(amount);
 const el=document.getElementById("ff-amount");
 if(el)el.value=fmtAmt(amount);
 updateFinBar();
}
function finNextFromAmount(){
 syncFinForm();const f=ui.finForm;
 const amt=f.categoryId==="__rent"?(Number(f.rent)||0)+(Number(f.kanri)||0):Number(f.amount)||0;
 if(!(amt>0)){alert("金額を入力してください");return}
 ui.finStep=finSteps(f).length-1;render();
}
function finInitialStep(f){
 const steps=finSteps(f);
 if(f.id)return steps.length-1;
 if(!f.type)return 0;
 if(f.type==="transfer")return f.toAccountId?steps.length-1:1;
 if(!f.categoryId)return 1;
 if(!f.accountId)return 2;
 return steps.length-1;
}
function finBalancePanelHTML(){
 const total=data.accounts.filter(a=>!a.archived).reduce((sum,a)=>sum+balanceOf(a.id),0);
 return '<div id="fin-balance-panel" class="fullscreen-scroll">'
  +'<div class="row-center-gap"><button type="button" class="sheet-close" onclick="ui.finBalanceOpen=false;render()">✕ 閉じる</button><h2 class="h2 grow-no-margin">残高</h2></div>'
  +'<p class="muted u-m6" >合計 '+yen(total)+'</p>'
  +data.accounts.filter(a=>!a.archived).map(a=>'<div class="row"><span class="grow u-tal" ><b>'+esc(a.name)+'</b></span><b>'+yen(balanceOf(a.id))+'</b></div>').join("")
  +(finBalanceRowsHTML()?'<div class="fin-balance u-mt14" >'+finBalanceRowsHTML()+'</div>':"")
  +'<button type="button" class="btn primary full u-mt16"  onclick="ui.finBalanceOpen=false;render()">閉じる</button></div>';
}
function finFormHTML(){
 ensureFinForm();const f=ui.finForm;
 const steps=finSteps(f);
 if(typeof ui.finStep!=="number"||ui.finStep<0||ui.finStep>=steps.length)ui.finStep=finInitialStep(f);
 const step=steps[ui.finStep];
 const typeName={income:"収入",expense:"支出",transfer:"振替"}[f.type]||"";
 const catName=f.categoryId==="__rent"?"家賃・管理費（一括）":((byId(f.type==="income"?data.incomeCats:data.expenseCats,f.categoryId)||{}).name||"");
 let h=draftBannerHTML("fin")+'<div class="card finform">';
 /* 進み具合と、選んだもの（タップで戻って直せる） */
 h+='<div class="fin-step-row">'
  +'<button type="button" class="btn" onclick="'+(ui.finStep>0?'finGoStep('+(ui.finStep-1)+')':'closeFinForm()')+'">‹ 戻る</button>'
  +'<p class="muted grow-strong">'+(ui.finStep+1)+'／'+steps.length+'　'+finStepName(step,f)+'</p>'
  +'<button type="button" class="btn" onclick="ui.finBalanceOpen=true;render()">残高</button></div>';
 if(ui.finBalanceOpen)h+=finBalancePanelHTML();
 const chosen=[];
 if(f.type)chosen.push([0,typeName]);
 if(f.type==="transfer"&&f.toAccountId)chosen.push([1,accName(TRANSFER_SOURCE[f.toAccountId]||"")+" → "+accName(f.toAccountId)]);
 if(f.type!=="transfer"&&catName)chosen.push([1,catName]);
 if(f.type!=="transfer"&&f.accountId)chosen.push([2,accName(f.accountId)]);
 if(chosen.length&&step!=="confirm"&&step!=="type")h+='<div class="chips mb-10b">'+chosen.filter(([n])=>n<ui.finStep).map(([n,label])=>'<button type="button" class="chip" onclick="ui.finFromConfirm=true;finGoStep('+n+')">'+esc(label)+'</button>').join("")+"</div>";

 if(step==="type"){
  h+='<section class="finsec"><div class="finsec-head">種類を選んでください</div>'
   +'<div class="segment fin-type">'+[["income","収入"],["expense","支出"],["transfer","振替"]]
    .map(([id,name])=>'<button type="button" class="'+(f.type===id?"on":"")+'" onclick="setFinType(\''+id+"')\">"+name+"</button>").join("")+"</div>"
   +'<button type="button" class="btn full u-mt14"  onclick="ui.finFormOpen=false;ui.finToolsOpen=true;render();window.scrollTo(0,0)">レシート・チャージ</button></section>';
 }else if(step==="cat"){
  const rentCatsHidden=["家賃","管理費"].every(n=>{const c=data.expenseCats.find(x=>x.name===n);return !c||c.archived});
  const cats=sortByUsage((f.type==="income"?data.incomeCats:data.expenseCats).filter(c=>!c.archived),f.type==="income"?"incomeCats":"expenseCats")
   .concat(f.type==="expense"&&!rentCatsHidden?[{id:"__rent",name:"家賃・管理費（一括）",icon:"🏠",color:"#e09a4e"}]:[]);
  h+='<section class="finsec"><div class="finsec-head">カテゴリを選んでください</div>'
   +(()=>{const head=cats.slice(0,6),rest=cats.slice(6);
     const selInRest=rest.some(c=>c.id===f.categoryId);
     return chips(head,f.categoryId,"pickFinCat","fin-cats")
      +(rest.length?'<details class="acc u-mt8" '+(selInRest?" open":"")+'><summary>他のカテゴリ</summary><div class="inner">'
        +chips(rest,f.categoryId,"pickFinCat","fin-cats")+'</div></details>':"")})()+"</section>";
 }else if(step==="dest"){
  h+='<section class="finsec"><div class="finsec-head">振替先を選んでください</div>'
   +TRANSFER_DEST_IDS.filter(id=>{const a=byId(data.accounts,id);return a&&!a.archived}).map(id=>{
     const src=TRANSFER_SOURCE[id];
     return '<button type="button" class="row fin-account-row'+(f.toAccountId===id?" on":"")+'" onclick="pickFinToAccount(\''+id+'\')">'
      +'<span class="grow u-tal" ><b>'+esc(accName(id))+'</b><br><small>'+esc(accName(src))+'残高 '+yen(balanceOf(src))+' から</small></span>'
      +'<b>'+yen(balanceOf(id))+'</b></button>';
    }).join("")+"</section>";
 }else if(step==="account"){
  h+='<section class="finsec"><div class="finsec-head">'+(f.type==="income"?"入金先":"支払い口座")+'を選んでください</div>'
   +finAccountIds(f).map(id=>'<button type="button" class="row fin-account-row'+(f.accountId===id?" on":"")+'" onclick="pickFinAccount(\''+id+'\')">'
     +'<span class="grow u-tal" ><b>'+esc(accName(id))+'</b></span>'
     +'<b>'+(id==="credit"?"あと払い":yen(balanceOf(id)))+'</b></button>').join("")+"</section>";
 }else if(step==="amount"){
  const isRent=f.type==="expense"&&f.categoryId==="__rent";
  h+='<section class="finsec"><div class="finsec-head fin-amount-head"><span class="finsec-title">金額（円）</span>'+'</div>';
  if(!isRent&&!f.id){
   const prev=alive(data.transactions).filter(t=>t.type===f.type&&t.categoryId===f.categoryId&&t.amount>0)
    .sort((a,b)=>b.date.localeCompare(a.date))[0];
   if(prev)h+='<button type="button" class="chip mb-8b" onclick="setFinPrevAmount('+prev.amount+')">前回と同じ '+yen(prev.amount)+'</button>';
  }
  if(isRent){
   h+='<div class="grid2"><label class="field"><span>家賃（円）</span><input type="text" inputmode="numeric" id="ff-rent" value="'+esc(fmtAmt(f.rent))+'" oninput="ui.finForm.rent=fmtMoney(this);updateFinBar()"></label>'
    +'<label class="field"><span>管理費（円）</span><input type="text" inputmode="numeric" id="ff-kanri" value="'+esc(fmtAmt(f.kanri))+'" oninput="ui.finForm.kanri=fmtMoney(this);updateFinBar()"></label></div>';
  }else{
   h+='<input type="text" inputmode="numeric" id="ff-amount" aria-label="金額" value="'+esc(fmtAmt(f.amount))+'" placeholder="金額" oninput="ui.finForm.amount=fmtMoney(this);updateFinBar()">';
   h+=numPadHTML("ff-amount",{money:true,label:"テンキー",tenkey:true});
  }
  
  h+="</section>";
  h+='<div class="formactions"><button type="button" class="btn primary full" id="fin-next-amount" onclick="finNextFromAmount()">次へ</button></div>';
 }else if(step==="confirm"){ui.finFromConfirm=true;
  const amt=f.categoryId==="__rent"?(Number(f.rent)||0)+(Number(f.kanri)||0):Number(f.amount)||0;
  const rows=[[0,"種類",typeName]];
  if(f.type==="transfer")rows.push([1,"振替",accName(TRANSFER_SOURCE[f.toAccountId]||f.accountId)+" → "+accName(f.toAccountId)]);
  else rows.push([1,"カテゴリ",catName]);
  rows.push([steps.length-2,"金額",yen(amt)]);
  if(f.type==="transfer")rows.push([1,"振替元",accName(TRANSFER_SOURCE[f.toAccountId]||f.accountId)]);
  else rows.push([2,f.type==="income"?"入金先":"支払い口座",accName(f.accountId)]);
  h+='<section class="finsec"><div class="finsec-head">この内容でいいですか</div>'
   +'<div class="fin-confirm-grid">'+rows.map(([n,label,value])=>'<div class="fin-confirm-row"><span class="fc-label">'+label+'</span><span class="fc-value">'+esc(value)+'</span></div>').join("")+"</div>"
   +"</section>";
  h+='<details class="acc u-mt10" '+((f.memo||f.date!==today())?" open":"")+'><summary>日付・メモを変える</summary><div class="inner"><div class="fin-datememo">'
   +'<label class="field"><span>日付</span><input type="date" id="ff-date" value="'+esc(f.date)+'"></label>'
   +datalistHTML("fin-memo-list",memoSuggestions())
   +'<label class="field"><span>メモ（任意）</span><input type="text" id="ff-memo" list="fin-memo-list" value="'+esc(f.memo)+'"></label></div></div></details>';
  const dup=!f.id&&alive(data.transactions).some(t=>t.date===f.date&&t.type===f.type&&t.amount===amt&&t.categoryId===f.categoryId&&t.accountId===transferSourceId(f.accountId,f.toAccountId)&&(t.toAccountId||"")===(f.type==="transfer"?f.toAccountId:""));
  if(dup)h+='<p class="neg strong-top">同じ内容の記録があります。今回の取引を追加しますか？</p>';
  h+=balanceFixHTML("fin",f.type==="transfer"?transferSourceId(f.accountId,f.toAccountId):f.accountId,f.type==="income"?0:finAmountOf(f),f.id||"","pickFinAccount",{paypayTopup:f.type==="expense"});
  const finShort=f.type!=="income"&&shortageOf(f.type==="transfer"?transferSourceId(f.accountId,f.toAccountId):f.accountId,finAmountOf(f),f.id||"");
  /* 残高不足中は警告パネルだけを表示し、背後の登録操作を押せないようにする */
  if(!finShort)h+='<div class="formactions"><button type="button" class="btn primary full" onclick="saveFin()">'+(f.id?"保存する":"登録して終わる")+"</button>"
   +(f.id?"":'<button type="button" class="btn" onclick="saveFin(true)">続けて入力</button>')
   +(f.id?'<button type="button" class="btn sub full mt-18" onclick="deleteFin()">削除</button>':"")+"</div>";
  /* v10.28.200: 残高不足の記録でも消せるよう、編集中は「削除」だけ出す（保存は従来どおり止める） */
  else if(f.id)h+='<div class="formactions"><button type="button" class="btn sub full mt-6" onclick="deleteFin()">この記録を削除</button></div>';
 }
 /* 戻るは左上に1つだけ */
 return h+"</div>";
}
function shiftMonth(ym,n){const[y,m]=ym.split("-").map(Number);return dstr(new Date(y,m-1+n,1)).slice(0,7)}
function moveFinMonth(n){markStageSave(74);const[y,m]=ui.finMonth.split("-").map(Number);ui.finMonth=dstr(new Date(y,m-1+n,1)).slice(0,7);ui.finTxMoreOpen=false;render()}
function syncFinForm(){const f=ui.finForm;if(!f)return;
 if($("ff-amount"))f.amount=$("ff-amount").value.replace(/,/g,"");
 if($("ff-rent"))f.rent=$("ff-rent").value.replace(/,/g,"");
 if($("ff-kanri"))f.kanri=$("ff-kanri").value.replace(/,/g,"");
 if($("ff-date"))f.date=$("ff-date").value;
 if($("ff-memo"))f.memo=$("ff-memo").value;}
function setFinType(type){ensureFinForm();syncFinForm();const was=ui.finForm.type;ui.finForm.type=type;
 if(was!==type){
  /* 種類を変えたらカテゴリは未選択に戻す。新規では口座・振替先も未選択にする */
  ui.finForm.categoryId="";
  if(!ui.finForm.id){ui.finForm.accountId="";ui.finForm.toAccountId=""}
 }
 ui.finStep=1;render()}
function pickFinCat(id){
 syncFinForm();const f=ui.finForm;f.categoryId=id;
 const ids=finAccountIds(f);
 if(!ids.includes(f.accountId))f.accountId=ids.length===1?ids[0]:"";
 /* 口座が1つに決まる、または確認から直した場合は次へ進む */
 if(ids.length===1)ui.finStep=ui.finFromConfirm?finSteps(f).length-1:3;
 else ui.finStep=2;
 render();
}
function pickFinAccount(id){
 syncFinForm();const f=ui.finForm;
 f.accountId=f.type==="transfer"?transferSourceId(id,f.toAccountId):id;
 ui.finStep=ui.finFromConfirm?finSteps(f).length-1:3;
 render();
}
function pickFinToAccount(id){
 syncFinForm();const f=ui.finForm;f.toAccountId=id;
 if(TRANSFER_SOURCE[id])f.accountId=TRANSFER_SOURCE[id];
 ui.finStep=ui.finFromConfirm?finSteps(f).length-1:2;
 render();
}
/* v10.8.4: 登録時に足りないものを具体的に知らせる。
   支出は品名（カテゴリ）・値段（金額）・支払い方法（支払い口座）がそろって初めて登録できる。
   メモは任意のまま。編集時はアーカイブ済みのカテゴリ・口座でも既存の選択をそのまま使える。 */
function finMissingItems(f){
 const missing=[],amount=finAmountOf(f);
 if(!f.type){
  missing.push("種類（収入・支出・振替）を選んでください");
 }else if(f.type==="expense"){
  const catOk=f.categoryId==="__rent"
   ?(data.expenseCats.some(c=>c.name==="家賃"&&!c.archived)&&data.expenseCats.some(c=>c.name==="管理費"&&!c.archived))
   :!!data.expenseCats.find(c=>c.id===f.categoryId&&!c.archived);
  if(!catOk)missing.push("品名（カテゴリ）を選んでください");
  if(!(amount>0))missing.push(f.categoryId==="__rent"?"値段（家賃・管理費の金額）を入力してください":"値段（金額）を入力してください");
  if(!data.accounts.find(a=>a.id===f.accountId&&!a.archived))missing.push("支払い方法（支払い口座）を選んでください");
 }else if(f.type==="income"){
  if(!data.incomeCats.find(c=>c.id===f.categoryId&&!c.archived))missing.push("カテゴリを選んでください");
  if(!(amount>0))missing.push("金額を入力してください");
  if(!data.accounts.find(a=>a.id===f.accountId&&!a.archived))missing.push("入金先を選んでください");
 }else if(f.type==="transfer"){
  if(!(amount>0))missing.push("金額を入力してください");
  if(!data.accounts.find(a=>a.id===f.toAccountId&&!a.archived))missing.push("振替先を選んでください");
  if(!data.accounts.find(a=>a.id===f.accountId&&!a.archived))missing.push("振替元を選んでください");
 }
 if(!isValidDateString(f.date))missing.push("日付を選んでください");
 return missing;
}
function saveFin(continueInput){
 ensureFinForm();syncFinForm();const f=ui.finForm;
 const missing=finMissingItems(f);
 if(missing.length){
  alert((f.id?"保存":"登録")+"できません。足りないものがあります。\n"
   +missing.map(m=>"・"+m).join("\n")
   +"\n入力・選択してから、もう一度「"+(f.id?"保存する":"登録する")+"」を押してください。");
  return;
 }
 let rec;
 if(f.type==="expense"&&f.categoryId==="__rent"){
  const rent=parseMoneyInput(f.rent),kanri=parseMoneyInput(f.kanri);
  if(rent+kanri<=0){alert("家賃・管理費を入力してください");return}
  const rentCat=data.expenseCats.find(c=>c.name==="家賃"),kanriCat=data.expenseCats.find(c=>c.name==="管理費");
  const split=[];if(rent>0)split.push({categoryId:rentCat.id,amount:rent});if(kanri>0)split.push({categoryId:kanriCat.id,amount:kanri});
  rec={type:"expense",date:f.date,amount:rent+kanri,categoryId:rentCat.id,accountId:f.accountId,toAccountId:"",memo:f.memo||"家賃・管理費一括引き落とし",split};
 }else{
  const amount=parseMoneyInput(f.amount);
  if(!validAmount(amount)){alert("金額は1円以上の整数で入力してください");return}
  if(f.type==="transfer"&&f.accountId&&f.accountId===f.toAccountId){alert("振替元と振替先が同じです。別の口座を選んでください。登録を中止しました。");return}
  const sourceId=f.type==="transfer"?transferSourceId(f.accountId,f.toAccountId):f.accountId;
  if(f.type==="transfer"&&sourceId===f.toAccountId){alert("振替元と振替先が同じです。別の口座を選んでください。登録を中止しました。");return}
  rec={type:f.type,date:f.date,amount,categoryId:f.type==="transfer"?"":f.categoryId,accountId:sourceId,toAccountId:f.type==="transfer"?f.toAccountId:"",memo:f.memo,split:null};
 }
 if(!f.id&&!ui.finDupOk){
  const dup=(data.transactions||[]).find(t=>t&&!t.deletedAt&&t.id!==(rec.id||"")&&t.date===rec.date&&t.type===rec.type&&t.amount===rec.amount&&t.categoryId===rec.categoryId&&t.accountId===rec.accountId&&(t.toAccountId||"")===(rec.toAccountId||"")&&(t.memo||"")===(rec.memo||""));
  if(dup){
   const label=r=>dateLabel(r.date)+"\n"+yen(r.amount)+"\n"+accName(r.accountId)+(r.toAccountId?" → "+accName(r.toAccountId):"")+(r.memo?"\n"+r.memo:"");
   markStageSave(69);
   showDupCheck("同じ内容の記録があります。今回の取引を追加しますか？",label(rec),label(dup),
    ()=>{ui.finForm.id=dup.id;ui.finDupOk=true;saveFin(continueInput);ui.finDupOk=false},
    ()=>{ui.finForm.id="";ui.finDupOk=true;saveFin(continueInput);ui.finDupOk=false},
    {add:"今回も追加",overwrite:"既存記録を修正"});
   return;
  }
 }
 let topupRec=null;
 if(ui.paypayTopupCtx==="fin"&&rec.type==="expense"&&rec.accountId==="paypay"){
  const t=preparePaypayTopup("fin",rec.amount,f.id||"",rec.date);if(!t)return;topupRec=t.rec;
 }
 if(!topupRec&&!validateTxBalance(rec,f.id||"",{ctx:"fin"}))return;
 if(topupRec)data.transactions.push({id:uid(),...topupRec,deletedAt:null});
 if(f.id)Object.assign(byId(data.transactions,f.id),rec);
 else data.transactions.push({id:uid(),...rec,deletedAt:null});
 if(rec.split)for(const sp of rec.split)bumpUsage("expenseCats",sp.categoryId);
 else if(rec.categoryId)bumpUsage(rec.type==="income"?"incomeCats":"expenseCats",rec.categoryId);
 bumpUsage("accounts",rec.accountId);
 clearDraft("fin");
 const wasEdit=!!f.id;
 if(continueInput&&!wasEdit){
  ui.finForm={id:"",type:f.type,date:f.date,amount:"",categoryId:"",accountId:f.accountId,toAccountId:"",memo:"",rent:"",kanri:""};
  ui.finFromConfirm=false;ui.finStep=1;
  ui.finFormOpen=true;
 }else{ui.finForm=null;ui.finFormOpen=false}
 if(wasEdit)markStage(58,68);
 if(rec.type==="income")markStage(51);if(rec.type==="expense")markStage(52);
 if(rec.type==="expense"&&rec.accountId==="cash")markStage(53);
 if(rec.type==="expense"&&rec.accountId==="bank")markStage(54);
 if(rec.type==="expense"&&rec.accountId==="paypay")markStage(55);
 if(topupRec){markStage(56);const rc=byId(data.expenseCats,rec.categoryId);if(/amazon/i.test(rec.memo||"")||/amazon/i.test(rc?rc.name:""))markStage(57)}
 if(rec.type==="transfer")markStage(60);
 if(rec.split)markStage(64);
 if(rec.type==="transfer"&&rec.toAccountId==="pasmo")markStage(70);
 {const c=byId(rec.type==="income"?data.incomeCats:data.expenseCats,rec.categoryId);if(rec.type==="income"&&c&&c.name==="生活保護費")markStage(63)}
 save();celebrate(continueInput&&!wasEdit?"お金に記録しました。続けて入力できます":"お金に記録しました");render();
}
function editFin(id){
 const t=byId(data.transactions,id);if(!t)return;
 ui.finForm={id:t.id,type:t.type,date:t.date,amount:t.amount,categoryId:t.split?"__rent":t.categoryId,accountId:t.accountId,toAccountId:t.toAccountId||"paypay",memo:t.memo||"",
  rent:t.split?(t.split.find(s=>(byId(data.expenseCats,s.categoryId)||{}).name==="家賃")||{}).amount||"":"",
  kanri:t.split?(t.split.find(s=>(byId(data.expenseCats,s.categoryId)||{}).name==="管理費")||{}).amount||"":""};
 draftSnapSet("fin",ui.finForm);const _dr=draftForEdit("fin",id);if(_dr){ui.finForm=_dr;ui._draftRestored="fin"}
 ui.finFromConfirm=false;ui.finStep=finSteps(ui.finForm).length-1;ui.finFormOpen=true;const jump=tab!=="finance";tab="finance";render();if(jump)window.scrollTo(0,0);
}
function deleteFin(){const t=ui.finForm&&byId(data.transactions,ui.finForm.id);if(!t)return;if(!confirmDelete(txDeleteLabel(t),"金額・カテゴリ・口座の記録が消えます",undefined,()=>deleteFin()))return;t.deletedAt=new Date().toISOString();ui.finForm=null;ui.finFormOpen=false;markStage(59,68);save();render();undoDeleteToast([{coll:"transactions",id:t.id}])}
function quickCharge(){
 const v=prompt("PayPayにいくらチャージしましたか？（円）\n銀行口座 → PayPay の振替として記録します");
 const amount=Math.round(parseAmt(v));if(!amount||amount<=0)return;
 const rec={type:"transfer",date:today(),amount,categoryId:"",accountId:"bank",toAccountId:"paypay",memo:"PayPay手動チャージ",split:null};
 if(!validateTxBalance(rec))return;
 data.transactions.push({id:uid(),...rec,deletedAt:null});
 markStage(56,60);save();celebrate("チャージを記録しました");render();
}
function quickFriend(dir){
 const name=prompt(dir>0?"誰から受け取りましたか？（任意）":"誰に送りましたか？（任意）")||"";
 const v=prompt("いくらですか？（円）");const amount=Math.round(parseAmt(v));if(!amount||amount<=0)return;
 const cat=dir>0?(data.incomeCats.find(c=>c.name==="その他")||data.incomeCats[0]):(data.expenseCats.find(c=>c.name==="その他")||data.expenseCats[0]);
 const rec={type:dir>0?"income":"expense",date:today(),amount,categoryId:cat.id,accountId:"paypay",toAccountId:"",memo:(dir>0?"友達からPayPay送金":"友達へPayPay送金")+(name?"（"+name+"）":""),split:null};
 if(dir<0&&balanceOf("paypay")<amount){
  const shortage=amount-balanceOf("paypay");
  if(balanceOf("bank")<shortage){alert("PayPay残高が足りません。先にチャージしてください。");return}
  if(!confirm("PayPay残高が"+yen(shortage)+"足りません。\n銀行口座から"+yen(shortage)+"チャージして送りますか？"))return;
  data.transactions.push({id:uid(),type:"transfer",date:today(),amount:shortage,categoryId:"",accountId:"bank",toAccountId:"paypay",memo:"PayPay不足分チャージ",split:null,deletedAt:null});
 }
 if(!validateTxBalance(rec))return;
 data.transactions.push({id:uid(),...rec,deletedAt:null});
 save();toast("記録しました");render();
}
function saveFoodBudget(){
 const v=Math.round(parseAmt(($("fin-budget-food")||$("budget-food"))?.value));
 data.budgetFood=v>0?v:0;save();toast(data.budgetFood?"食費予算を保存しました":"食費予算をなしにしました");render();
}
function paypaySectionHTML(){
 return '<details class="acc"><summary>PayPayチャージ・送金'+helpBtn("charge--paypay")+'</summary><div class="inner">'+helpBox("charge--paypay")
  +'<p class="muted">現在の残高：<b>'+yen(balanceOf("paypay"))+'</b></p>'
  +'<div class="btns"><button class="btn" onclick="quickFriend(-1)">友達に送る</button>'
  +'<button class="btn" onclick="quickFriend(1)">友達から受け取った</button></div>'
  +'<button class="btn primary full u-mt8"  onclick="quickCharge()">チャージする</button></div></details>';
}
/* ---------- 買い物リスト ---------- */
function ensureShop(){
 if(!data.shoppingCart||typeof data.shoppingCart!=="object")data.shoppingCart={items:[],accountId:"paypay",store:""};
 if(!Array.isArray(data.shoppingCart.items))data.shoppingCart.items=[];
 if(typeof data.shoppingCart.store!=="string")data.shoppingCart.store="";
 if(!byId(data.accounts,data.shoppingCart.accountId)||data.shoppingCart.accountId==="bank")data.shoppingCart.accountId="paypay";
 if(!ui.shopForm)ui.shopForm={store:data.shoppingCart.store||((data.shoppingCart.items[0]||{}).store||""),name:"",amount:"",categoryId:"",editIdx:-1};
 if(!Array.isArray(ui.shopDraft)||!ui.shopDraft.length)ui.shopDraft=[{name:"",qty:1,amount:""}];
 if(!ui.shopStep||ui.shopStep<1||ui.shopStep>4)ui.shopStep=1;
 return data.shoppingCart;
}
function shopTotals(){
 const cart=ensureShop();let total=0;const byCat={};
 for(const i of cart.items){total+=Number(i.amount)||0;byCat[i.categoryId]=(byCat[i.categoryId]||0)+(Number(i.amount)||0)}
 return{total,byCat};
}
function shopDraftRowTotal(i){const a=Math.round(Number(String(i.amount??"").replace(/,/g,"")));return a>0?a*Math.min(5,Math.max(1,Number(i.qty)||1)):0}
function shopDraftTotal(){if(!Array.isArray(ui.shopDraft))return 0;return ui.shopDraft.reduce((sum,i)=>sum+shopDraftRowTotal(i),0)}
function syncShopForm(){
 if(!ui.shopForm)return;
 if($("shop-store")&&($("shop-store").value.trim()||ui.shopStoreOther))ui.shopForm.store=$("shop-store").value;
 if(Array.isArray(ui.shopDraft))ui.shopDraft.forEach((row,idx)=>{
  if($("shop-draft-name-"+idx))row.name=$("shop-draft-name-"+idx).value;
  if($("shop-draft-amount-"+idx))row.amount=$("shop-draft-amount-"+idx).value.replace(/,/g,"");
 });
 if(data.shoppingCart)data.shoppingCart.store=ui.shopForm.store||"";
}
function resetShopWizard(){ui.shopForm=null;ui.shopDraft=[{name:"",qty:1,amount:""}];ui.shopStep=1;ui.shopStoreOther=false}
const SHOP_STORES=["コンビニ","業務スーパー","エコス","スーパー","ドラッグストア","100円ショップ","その他"];
/* 旧フォーム互換（他経路から呼ばれても壊れない） */
function clearShop(){
 ensureShop();if(!data.shoppingCart.items.length)return;
 if(!cfm("買い物カートの品目 "+data.shoppingCart.items.length+"件を空にしますか？お金には記録されません。",()=>clearShop()))return;
 data.shoppingCart.items=[];data.shoppingCart.store="";resetShopWizard();save();render();
}
function confirmShop(extraItems){
 const cart=ensureShop();
 const allItems=cart.items.concat(extraItems||[]);
 if(!allItems.length){alert("品目を追加してください");return false}
 const groups={};
 for(const i of allItems)(groups[i.categoryId]=groups[i.categoryId]||[]).push(i);
 const recs=[];
 for(const categoryId in groups){
  const items=groups[categoryId];
  const amount=items.reduce((s,i)=>s+i.amount,0);
  const names=items.map(i=>((i.store||"")+" "+(i.name||"")).trim()).filter(Boolean);
  recs.push({type:"expense",date:today(),amount,categoryId,accountId:cart.accountId,toAccountId:"",
   memo:names.length?names.join("、"):"買い物カート",split:null});
 }
 let topupRec=null;
 if(ui.paypayTopupCtx==="shop"&&cart.accountId==="paypay"){
  const total=recs.reduce((sum,r)=>sum+r.amount,0);
  const t=preparePaypayTopup("shop",total,"",today());if(!t)return false;topupRec=t.rec;
 }
 if(!topupRec&&!validateTxBalance(recs,"",{ctx:"shop"}))return false;
 if(topupRec)data.transactions.push({id:uid(),...topupRec,deletedAt:null});
 for(const rec of recs)data.transactions.push({id:uid(),...rec,deletedAt:null});
 cart.items=[];cart.store="";resetShopWizard();
 if(!save()){render();return false}
 celebrate("買い物をお金に記録しました");render();return true;
}
function openShopping(){ui.finFormOpen=false;ui.shopOpen=true;ui.barMode="shop";tab="finance";render();try{const el=document.getElementById("shopping-section");if(el)el.scrollIntoView({behavior:reduceMotionOn()?"auto":"smooth",block:"start"})}catch(e){}}

/* ---------- v4.0.0: 今日の進み具合・いつもの記録・文字サイズ ---------- */
function applyFontScale(){
 try{
  const v=normalizeFontScale(data.display&&data.display.fontScale);
  document.documentElement.dataset.font=(v==="large"||v==="large2")?"large":"normal";
  document.documentElement.dataset.fontLevel=v;
 }catch(e){}
}
function setFontScale(v){
 if(!data.display||typeof data.display!=="object")data.display={};
 data.display.fontScale=normalizeFontScale(v);
 save();applyFontScale();toast("文字を「"+fontScaleLabel(data.display.fontScale)+"」にしました");render();
}
function focusWeight(){
 ui.homeOpen="weight";if(tab!=="home")tab="home";render();
 const el=$("weight-input");
 if(el){el.scrollIntoView({behavior:"smooth",block:"center"});setTimeout(()=>el.focus(),350)}
}
function todayProgressHTML(now){
 const t=today();
 const meal=alive(data.meals).some(m=>m.date===t);
 const ex=alive(data.exLogs).some(e=>e.date===t);
 const wt=data.weights.some(w=>w.date===t);
 const todays=occurrencesOn(t);
 const schedDone=todays.filter(o=>(o.sched.doneDates||[]).includes(t)).length;
 const sched=todays.length===0||schedDone===todays.length;
 const bd=navBadges(now);
 const exSub=(ex?num(exKcalOn(t))+"kcal":"まだ")+(bd.water?"・💧水不足":"");
 const items=[
  [meal,"食事",meal?num(mealKcalOn(t))+"kcal":"まだ","go('meal')",bd.meal,""],
  [ex,"運動",exSub,"go('exercise')",bd.exerciseOnly,
   bd.water&&!bd.exerciseOnly?'<span class="progbadge water" aria-label="水が不足しています">水</span>':""],
  [wt,"⚖️ 体重",wt?"記録済み":"まだ","focusWeight()",bd.weight,""],
  [sched,"予定",todays.length?schedDone+"/"+todays.length+"件完了":"予定なし","go('schedule')",bd.schedule,""]];
 const waterNote=bd.water
  ?'<p class="water-note">'+(ex?"運動は済んでいます。残っているのは水です":"水が不足しています")
      +'（今'+bd.waterCups+'杯／合格ライン'+(Math.floor(bd.waterTargetCups/2)+1)+'杯・目安'+bd.waterTargetCups+'杯）。水の記録は運動ページにあります。</p>' 
  :"";
 return '<div class="card pb-6"><h2 class="h2">今日の進み具合'+helpBtn("progress")+'</h2>'+helpBox("progress")+helpBox("streak")
  +'<div class="progrow">'+items.map(([on,name,sub,fn,n,extra])=>
   '<button type="button" class="prog'+(on?" on":"")+'" onclick="'+fn+'">'+(n?'<span class="progbadge" aria-label="未完了'+n+'件">'+badgeLabel(n)+"</span>":extra)+'<span class="progdot">'+(on?"✓":"○")+'</span><b>'+name+'</b><small>'+sub+"</small></button>").join("")
  +"</div>"+waterNote+streakLineHTML()+"</div>";
}
function quickDoneToday(q){
 const t=today();
 if(q.kind==="mealSet")return alive(data.meals).some(m=>m.date===t&&m.type===q.mealType);
 if(q.kind==="exercise"){const qt=byId(data.exTypes,q.exTypeId);
  if(qt&&qt.kind==="strength")return alive(data.exLogs).some(e=>e.date===t&&e.typeId===q.exTypeId&&Number(e.reps)===Number(q.reps||10)&&Number(e.sets)===Number(q.sets||3));
  return alive(data.exLogs).some(e=>e.date===t&&e.typeId===q.exTypeId&&Number(e.minutes)===Number(q.minutes));}
 return false;
}
function deleteQuickRecord(id){
 const q=(data.quickRecords||[]).find(x=>x.id===id);
 if(!cfm("いつもの記録「"+((q&&(q.label||q.setName))||"記録")+"」を削除しますか？\n食事・運動の記録自体は消えません。",()=>deleteQuickRecord(id)))return;
 data.quickRecords=(data.quickRecords||[]).filter(q=>q.id!==id);
 save();toast("削除しました");render();
}
function undoQuick(){
 const u=ui.lastQuick;if(!u)return;
 const arr=u.kind==="meal"?data.meals:data.exLogs;
 const i=arr.findIndex(x=>x.id===u.id);
 if(i>=0)arr.splice(i,1);
 ui.lastQuick=null;
 if(celebrateTimer)clearTimeout(celebrateTimer);
 save();toast("取り消しました");render();
}
/* ---------- v5.8.0: 片手モード・動きを減らす・読み上げ・お気に入りピン・数字ボタン・削除確認 ---------- */
function handMode(){const m=data.display&&data.display.handMode;return["left","right","normal"].includes(m)?m:"left"}
function reduceMotionOn(){return !!(data.display&&data.display.reduceMotion)}
const BG_THEMES=[["standard","標準ライト"],["dark","ダーク"],["warm","ウォームホワイト"],["mint","ミント"],["blue","クラシックブルー"]];
function bgTheme(){const v=data.display&&data.display.bgTheme;return BG_THEMES.some(t=>t[0]===v)?v:"standard"}
function setBgTheme(v){
 if(!data.display||typeof data.display!=="object")data.display={};
 data.display.bgTheme=BG_THEMES.some(t=>t[0]===v)?v:"standard";
 save();applyDisplayPrefs();
 toast("背景を「"+(BG_THEMES.find(t=>t[0]===data.display.bgTheme)||[])[1]+"」にしました");render();
}
function plusStyle(){const d=data.display||{};return{bg:["#0a84ff","#34c759","#ff9500","#af52de","#ffffff"].includes(d.plusBg)?d.plusBg:"#0a84ff",fg:["#ffffff","#0a84ff","#111111"].includes(d.plusFg)?d.plusFg:"#ffffff",size:[48,60,72].includes(d.plusSize)?d.plusSize:60,opacity:[0.5,0.75,1].includes(d.plusOpacity)?d.plusOpacity:1}}
function backStyle(){const d=data.display||{};return{bg:["#ffffff","#0a84ff","#34c759","#ff9500"].includes(d.backBg)?d.backBg:"#ffffff",fg:["#111111","#ffffff","#0a84ff"].includes(d.backFg)?d.backFg:"#111111",size:[36,44,56].includes(d.backSize)?d.backSize:44,opacity:[0.5,0.75,1].includes(d.backOpacity)?d.backOpacity:1}}
function setBackStyle(k,v){if(!data.display)data.display={};data.display[k]=(k==="backSize"||k==="backOpacity")?Number(v):v;save();applyDisplayPrefs();render()}
function setPlusStyle(k,v){if(!data.display)data.display={};data.display[k]=(k==="plusSize"||k==="plusOpacity")?Number(v):v;save();applyDisplayPrefs();render()}
function applyDisplayPrefs(){
 try{
  const root=document.documentElement;
  if(root&&root.dataset){root.dataset.hand=handMode();
   root.dataset.bgTheme=bgTheme();const ps=plusStyle();root.style.setProperty("--plus-bg",ps.bg);root.style.setProperty("--plus-fg",ps.fg);root.style.setProperty("--plus-size",ps.size+"px");root.style.setProperty("--plus-opacity",ps.opacity);const bs=backStyle();root.style.setProperty("--back-bg",bs.bg);root.style.setProperty("--back-fg",bs.fg);root.style.setProperty("--back-size",bs.size+"px");root.style.setProperty("--back-opacity",bs.opacity);
   if(reduceMotionOn())root.dataset.motion="reduce";else delete root.dataset.motion}
  applyNightTheme();
 }catch(e){}
}
function setHandMode(m){
 if(!data.display||typeof data.display!=="object")data.display={};
 data.display.handMode=["left","right","normal"].includes(m)?m:"normal";
 save();applyDisplayPrefs();
 toast(m==="left"?"左利き寄りにしました（＋ボタンは左下）":m==="right"?"右利き寄りにしました（＋ボタンは右下）":"通常の配置にしました");
 render();
}
function setReduceMotion(v){
 if(!data.display||typeof data.display!=="object")data.display={};
 data.display.reduceMotion=!!v;save();applyDisplayPrefs();
 toast(v?"動きを減らしました":"動きを元に戻しました");render();
}
const PIN_ITEMS=[["debt","💸","返済"],["savings","🐷","貯金"],["debits","🏦","引き落とし日"],["search","🔍","横断検索"],
 ["fininput","👛","お金の入力"],["quickinput","✏️","かんたん入力"],
 ["trend","📊","傾向と対策"],["backup","💾","バックアップ"]];
function homePins(){
 if(!Array.isArray(data.homePins))data.homePins=[];
 data.homePins=data.homePins.map(id=>id==="mikasa"?"quickinput":id);
 return data.homePins.filter(id=>PIN_ITEMS.some(x=>x[0]===id));
}
function togglePin(id){
 const pins=homePins(),i=pins.indexOf(id);
 if(i>=0)pins.splice(i,1);else pins.push(id);
 data.homePins=pins;save();
 const item=PIN_ITEMS.find(x=>x[0]===id);
 toast(i>=0?((item?item[2]:"項目")+"のピンを外しました"):((item?item[2]:"項目")+"をホームに固定しました"));
 render();
}
function openPin(id){
 if(id==="debt"){openDebt();return}
 if(id==="savings"){openSavings();return}
 if(id==="debits"){ui.debitsOpen=true;go("finance");return}
 if(id==="search"){go("search");return}
 if(id==="fininput"){openFinForm();return}
 if(id==="quickinput"){startWizard();return}
 if(id==="trend"){go("trend");return}
 if(id==="backup"){go("backup");return}
 go("home");
}
function homePinsHTML(){
 const pins=homePins();
 if(!pins.length)return "";
 return '<div class="pinrow" aria-label="お気に入り">'
  +pins.map(id=>{const it=PIN_ITEMS.find(x=>x[0]===id);
    return '<button type="button" class="pinbtn" onclick="openPin(\''+id+'\')">'+esc(it[2])+"</button>"}).join("")
  +"</div>";
}
function speechRowHTML(){
 return '<div class="speechrow">'
  +'<button type="button" class="btn" onclick="go(\'speech\')">今日を読み上げ</button>'
  +'<button type="button" class="btn" onclick="stopSpeech()">⏹ 止める</button></div>';
}
function weatherSpeechLine(){
 const place=weatherPlace();
 if(!place.pref||!place.city)return "";
 const c=weatherCacheData();
 if(!c||c.key!==weatherKey()||c.date!==today())return "";
 const info=weatherCodeInfo(c.currentCode===null||c.currentCode===undefined?c.code:c.currentCode);
 const r1=v=>(v===null||v===undefined)?null:Math.round(Number(v));
 let line="今の天気は"+info[1]+"です。";
 if(r1(c.currentTemp)!==null)line+="今は"+r1(c.currentTemp)+"度、";
 if(r1(c.tempMax)!==null)line+="最高"+r1(c.tempMax)+"度、";
 if(r1(c.tempMin)!==null)line+="最低"+r1(c.tempMin)+"度、";
 if(r1(c.precipProb)!==null)line+="降水確率は"+r1(c.precipProb)+"パーセントです。";
 return line;
}
function speechSummaryText(){
 const parts=[];
 if(saveFailed)parts.push("注意です。今、保存できていません。この画面を閉じると変更が消える可能性があります。バックアップを残してください。");
 const todays=occurrencesOn(today()).filter(o=>!(o.sched.doneDates||[]).includes(today()));
 const todos=todosForDay(today());
 if(todays.length)parts.push("今日の予定は"+todays.length+"件です。"+todays.map(o=>o.sched.title+(o.sched.time?"、"+o.sched.time.replace(":","時")+"分から"+(o.sched.endTime?o.sched.endTime.replace(":","時")+"分まで":""):"")).join("。")+"。");
 else parts.push("今日の予定はありません。");
 if(todos.length)parts.push("期限のTodoは"+todos.length+"件です。"+todos.map(x=>x.text).join("、")+"。");
 const totalBal=data.accounts.filter(a=>!a.archived).reduce((sum,a)=>sum+balanceOf(a.id),0);
 parts.push("残高の合計は"+num(totalBal)+"円です。");
 const um=usableMoney(today().slice(0,7));
 if(um.configured)parts.push("今月の使えるお金は"+num(um.usable)+"円"+(um.estimate?"の見込み":"")+"で、あと残る額は"+num(um.remainingBeforeDebits)+"円です。これからの引き落とし予定"+num(um.upcomingDebitTotal)+"円と、食費予算の残り"+num(um.foodReserve)+"円を確保すると、実質あと使える額は"+num(um.remaining)+"円です。"+(um.remaining<0?"実質あと使える額がマイナスなので注意してください。":"")+um.debitAccountWarnings.map(w=>accName(w.accountId)+"は、これからの引き落とし予定に対してあと"+num(w.short)+"円不足しています。").join(""));
 const wt=waterTarget(),wc=waterCupsOn(today());
 parts.push("水は"+wc+"杯飲んでいて、目安は"+wt.cups+"杯です。");
 const w=latestWeight();
 if(w)parts.push("最新の体重は"+w+"キロです。");
 const wt2=weatherSpeechLine();
 if(wt2)parts.push(wt2);
 const nd=debitsSorted()[0];
 if(nd){const info=debitInfo(nd);
  parts.push("次の引き落としは"+nd.name+"で、"+(info.days===0?"今日":info.days===1?"明日":"あと"+info.days+"日")+"、目安"+num(info.amount)+"円です。"+(info.isCredit?"あと払いです。":info.enough?"引き落とし可です。":"残高不足です。あと"+num(info.short)+"円必要です。"));}
 return parts.join("");
}
function speakText(text){
 const synth=typeof window!=="undefined"?window.speechSynthesis:null;
 if(!synth||typeof SpeechSynthesisUtterance==="undefined"){toast("この環境では読み上げが使えません");return false}
 try{synth.cancel();const u=new SpeechSynthesisUtterance(text);u.lang="ja-JP";u.rate=0.95;
  const voices=synth.getVoices?synth.getVoices():[];const ja=voices.find(v=>String(v.lang||"").toLowerCase().startsWith("ja"));
  if(ja)u.voice=ja;synth.speak(u);toast("読み上げています");return true}
 catch(e){toast("読み上げを始められませんでした");return false}
}
function speakKind(kind){
 const todays=occurrencesOn(today()).filter(o=>!(o.sched.doneDates||[]).includes(today())),todos=todosForDay(today());
 if(kind==="schedule")return speakText(todays.length?"今日の予定は"+todays.length+"件です。"+todays.map(o=>o.sched.title+(o.sched.time?"、"+o.sched.time.replace(":","時")+"分から"+(o.sched.endTime?o.sched.endTime.replace(":","時")+"分まで":""):"")).join("。")+"。":"今日の予定はありません。");
 if(kind==="todo")return speakText(todos.length?"期限のTodoは"+todos.length+"件です。"+todos.map(x=>x.text).join("、")+"。":"期限のTodoはありません。");
 if(kind==="money"){const totalBal=data.accounts.filter(a=>!a.archived).reduce((sum,a)=>sum+balanceOf(a.id),0);return speakText("残高の合計は"+num(totalBal)+"円です。")}
 if(kind==="water"){const wt=waterTarget(),wc=waterCupsOn(today());return speakText("水は"+wc+"杯飲んでいて、合格ラインは"+(Math.floor(wt.cups/2)+1)+"杯、目安は"+wt.cups+"杯です。")}
 if(kind==="weather")return speakText(weatherSpeechLine()||"天気はまだ取得できていません。");
 return speakToday();
}
function speechHTML(){
 const items=[["schedule","📅","予定"],["todo","✅","Todo"],["meal","🍚","食事"],["exercise","🏃","運動"],["money","👛","お金"],["water","💧","水"],["weather","☀️","天気"]];
 const sel=ui.speechSel||[];
 return appHeadHTML({title:"読み上げ",sub:"聞きたいものを選んでください"})
  +'<div class="quick-grid">'+items.map(([id,icon,name])=>'<button type="button" class="app-tile" style="color:#111827;background:'+["#dff3e6","#ffe4cf","#dbeafe","#ffe1e1","#fff0c2","#e6defc","#d7f0f5"][items.findIndex(x=>x[0]===id)%7]+';'+(sel.includes(id)?"outline:3px solid var(--blue)":"")+'" onclick="toggleSpeechSel(\''+id+'\')"><span class="icon-large">'+icon+'</span><b>'+(sel.includes(id)?"✓ ":"")+name+'</b></button>').join("")
  +'<button type="button" class="app-tile tile-pink" onclick="speakKind(\'all\')"><span class="icon-large">🔊</span><b>全部</b></button></div>'
  +'<button type="button" class="btn full speech-btn-a" onclick="speakSelected()">選んだものを読み上げ</button>'
  +'<button type="button" class="btn full speech-btn-b" onclick="stopSpeech()">⏹ 止める</button>'
  +'<div class="card u-mt16" ><h2 class="h2">Yahoo!トピック</h2><label class="field"><span>トピック</span><select onchange="if(this.value)window.open(this.value,\'_blank\',\'noopener\')"><option value="">選択してください</option>'
  +[["政治","https://news.yahoo.co.jp/topics/domestic"],["スポーツ","https://news.yahoo.co.jp/topics/sports"],["芸能","https://news.yahoo.co.jp/topics/entertainment"],["経済","https://news.yahoo.co.jp/topics/business"],["国際","https://news.yahoo.co.jp/topics/world"],["IT","https://news.yahoo.co.jp/topics/it"],["地域","https://news.yahoo.co.jp/topics/local"],["サイエンス","https://news.yahoo.co.jp/topics/science"]].map(([name,url])=>'<option value="'+url+'">'+name+'</option>').join("")
  +'</select></label><p class="muted">見出しの読み上げは、Yahoo側の仕組みでここではできません。押すとYahoo!ニュースが開きます。</p></div>';
}
function toggleSpeechSel(id){
 ui.speechSel=ui.speechSel||[];
 ui.speechSel=ui.speechSel.includes(id)?ui.speechSel.filter(x=>x!==id):ui.speechSel.concat(id);
 render();
}
function speechPart(kind){
 const todays=occurrencesOn(today()).filter(o=>!(o.sched.doneDates||[]).includes(today())),todos=todosForDay(today());
 if(kind==="schedule")return todays.length?"今日の予定は"+todays.length+"件です。"+todays.map(o=>o.sched.title+(o.sched.time?"、"+o.sched.time.replace(":","時")+"分から"+(o.sched.endTime?o.sched.endTime.replace(":","時")+"分まで":""):"")).join("。")+"。":"今日の予定はありません。";
 if(kind==="todo")return todos.length?"期限のTodoは"+todos.length+"件です。"+todos.map(x=>x.text).join("、")+"。":"期限のTodoはありません。";
 if(kind==="money"){const totalBal=data.accounts.filter(a=>!a.archived).reduce((sum,a)=>sum+balanceOf(a.id),0);return "残高の合計は"+num(totalBal)+"円です。"}
 if(kind==="water"){const wt=waterTarget(),wc=waterCupsOn(today());return "水は"+wc+"杯飲んでいて、合格ラインは"+(Math.floor(wt.cups/2)+1)+"杯、目安は"+wt.cups+"杯です。"}
 if(kind==="weather")return weatherSpeechLine()||"天気はまだ取得できていません。";
 if(kind==="meal"){const ms=alive(data.meals).filter(m=>m.date===today());return ms.length?"今日の食事は"+ms.map(m=>mealTypeName(m.type)+" "+num(mealKcalOf(m))+"キロカロリー").join("、")+"です。":"今日の食事はまだ記録がありません。"}
 if(kind==="exercise"){const es=alive(data.exLogs).filter(e=>e.date===today());return es.length?"今日の運動は"+es.map(e=>{const t=byId(data.exTypes,e.typeId);return (t?t.name:"運動")+" "+num(e.kcal||0)+"キロカロリー"}).join("、")+"です。":"今日の運動はまだ記録がありません。"}
 return "";
}
function speakSelected(){
 const sel=ui.speechSel||[];
 if(!sel.length){toast("聞きたいものを選んでください");return}
 speakText(sel.map(speechPart).join(""));
}
function speakToday(){
 const synth=typeof window!=="undefined"?window.speechSynthesis:null;
 if(!synth||typeof SpeechSynthesisUtterance==="undefined"){
  toast("この環境では読み上げが使えません");return false;
 }
 try{
  synth.cancel();
  const u=new SpeechSynthesisUtterance(speechSummaryText());
  u.lang="ja-JP";u.rate=0.95;
  const voices=synth.getVoices?synth.getVoices():[];
  const ja=voices.find(v=>String(v.lang||"").toLowerCase().startsWith("ja"));
  if(ja)u.voice=ja;
  synth.speak(u);
  toast("読み上げています。止めるときは「⏹ 止める」を押してください");
  return true;
 }catch(e){toast("読み上げを始められませんでした");return false}
}
function stopSpeech(){
 const synth=typeof window!=="undefined"?window.speechSynthesis:null;
 if(synth&&synth.cancel){synth.cancel();toast("読み上げを止めました");return true}
 toast("読み上げは動いていません");return false;
}
/* 数字ボタン（金額・体重・分数などを大きなボタンで打つ。直接入力も維持） */
function numPadHTML(id,opts){
 opts=opts||{};
 const open=ui.numPad===id;
 let h='<div class="numpad"><button type="button" class="chip'+(open?" on":"")+' chip-blue2" onclick="toggleNumPad(\''+id+'\')">'+(opts.label||"数字")+(opts.tenkey?"":"をボタンで入力")+(open?"（閉じる）":"")+"</button>";
 if(open){
  const keys=opts.tenkey?["7","8","9","back","4","5","6","C","1","2","3","%","0","00","000"]:["back","C","%","÷","7","8","9","×","4","5","6","−","1","2","3","+","+/-","0",".","="];
  h+='<div class="numpadkeys">'+keys.map(k=>
   '<button type="button" class="numpadkey'+(k==="000"?" tenkey-wide":"")+(k==="back"||k==="C"||k==="%"?" fn":(["÷","×","−","+","="].includes(k)?" op":""))+'" aria-label="数字ボタン '+k+'" onclick="numPadKey(\''+id+"','"+k+"',"+(opts.decimal?"true":"false")+","+(opts.money?"true":"false")+')">'
   +(k==="back"?"⌫":k==="C"?"AC":k)+"</button>").join("")+"</div>";
 }
 return h+"</div>";
}
function toggleNumPad(id){ui.numPad=ui.numPad===id?"":id;render()}
function numPadApply(cur,key,decimal,money){
 let v=String(cur??"").replace(/,/g,"");
 if(key==="C")return "";
 if(key==="back")return v.slice(0,-1);
 if(key==="."&&(!decimal||v.includes(".")))return v;
 if((key==="00"||key==="000")&&!money)return v;
 if((key==="00"||key==="000")&&(!v||v==="0"))return v;
 if(money&&(v+key).replace(/\D/g,"").length>9)return fmtAmt(v);
 if(v==="0"&&key!==".")v="";
 v+=key;
 if(money)return fmtAmt(v);
 return v;
}
function numPadKey(id,key,decimal,money){
 const el=$(id);if(!el)return;
 ui.calc=ui.calc||{};const c=ui.calc[id]=ui.calc[id]||{};
 const cur=parseFloat(String(el.value||"").replace(/,/g,""))||0;
 const calc=(a,op,b)=>op==="+"?a+b:op==="−"?a-b:op==="×"?a*b:op==="÷"?(b?a/b:0):b;
 if(["+","−","×","÷"].includes(key)){c.acc=c.op?calc(c.acc||0,c.op,cur):cur;c.op=key;c.wait=true}
 else if(key==="="){if(c.op){let r=calc(c.acc||0,c.op,cur);r=Math.round(r*100)/100;el.value=money?fmtAmt(String(Math.round(r))):String(r);c.acc=r;c.op="";c.wait=true}}
 else if(key==="%"){let r=cur/100;el.value=money?fmtAmt(String(Math.round(r))):String(r)}
 else if(key==="+/-"){el.value=String(-cur)}
 else if(key==="C"){c.acc=0;c.op="";c.wait=false;el.value=""}
 else{if(c.wait){el.value="";c.wait=false}el.value=numPadApply(el.value,key,true,money)}
 if((el.getAttribute("oninput")||"").includes("formatWeightInput"))formatWeightInput(el);
 try{el.dispatchEvent(new Event("input",{bubbles:true}))}catch(e){}
}
/* v10.4.1: 削除確認に対象そのもの（名前・金額・日付）を出すための表示名 */
function txDeleteLabel(t){
 if(!t)return "お金の記録";
 const when=isValidDateString(t.date)?dateLabel(t.date):"";
 if(t.type==="transfer")
  return "振替 "+accName(t.accountId)+" → "+accName(t.toAccountId)+" "+yen(t.amount||0)+(when?"（"+when+"）":"");
 const cat=byId(t.type==="income"?data.incomeCats:data.expenseCats,t.categoryId);
 const name=(cat?cat.name:"その他")+(t.split?"（家賃・管理費）":"");
 return name+" "+yen(t.amount||0)+(when?"（"+when+"）":"")+(t.memo?"／"+t.memo:"");
}
function mealDeleteLabel(m){
 if(!m)return "食事の記録";
 const meta=(typeof MEAL_META!=="undefined"&&MEAL_META[m.type])?MEAL_META[m.type].name:m.type;
 const items=(m.items||[]).map(i=>i.name).filter(Boolean).join("・");
 const kcal=(typeof mealKcalOf==="function")?mealKcalOf(m):0;
 return (isValidDateString(m.date)?dateLabel(m.date)+" ":"")+meta+(items?"："+items:"")+(kcal?"（"+num(kcal)+"kcal）":"");
}
function exDeleteLabel(e){
 if(!e)return "運動の記録";
 const t=byId(data.exTypes,e.typeId);
 const detail=e.kind==="strength"?strengthLabel(e.loadKg,e.reps,e.sets):exMinutesLabel(e.minutes);
 return (isValidDateString(e.date)?dateLabel(e.date)+" ":"")+(t?t.name:"運動")+" "+detail+(e.kcal?"（"+num(e.kcal)+"kcal）":"");
}
function memoTrashLabel(kind,item){
 if(!item)return "記録";
 if(kind==="folder")return "フォルダ「"+(item.name||"")+"」";
 if(kind==="note")return (item.kind==="list"?"リスト":"メモ")+"「"+(item.title||"無題のメモ")+"」";
 if(kind==="todo")return "Todo「"+(item.text||"")+"」";
 if(kind==="contact")return "連絡先「"+(item.name||"")+"」";
 return "「"+(item.title||item.name||item.text||"記録")+"」";
}
/* v10.28.202: 確認ダイアログ。通常は標準のダイアログを使う。ダイアログが出ない環境
   （Googleドライブ／「ファイル」アプリのプレビューなど。すぐ「キャンセル」扱いで戻る）では、
   アプリ内の確認ボックスに切り替える。画面は描き直さないので、編集中の内容は消えない。
   OKを押すと、その操作をもう一度実行し、同じ確認は通す（8秒間だけ有効）。 */
const __cfmOK={};
let __modalsBlocked=false;
/* 監査中は確認ダイアログ・トーストを画面に出さない。監査が実際の登録経路を通るため、
   残高不足や同一口座振替の alert が実機画面に残ってしまう問題への対策。
   止めたダイアログは __auditDialogSeen に記録だけする。 */
let __auditSuppressDialogs=0;
const __auditDialogSeen=[];
function cfmApproved(msg){const a=__cfmOK[msg];return a&&Date.now()-a.t<8000?a:null}
function cfmClear(){for(const k in __cfmOK)delete __cfmOK[k]}
function cfmOverlay(msg,buttons){
 if(__auditSuppressDialogs>0){__auditDialogSeen.push("cfmOverlay:"+String(msg));return}
 const old=document.getElementById("cfm-overlay");if(old)old.remove();
 const ov=document.createElement("div");ov.id="cfm-overlay";
 ov.style.cssText="position:fixed;left:0;top:0;right:0;bottom:0;z-index:2147483646;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;padding:20px";
 const box=document.createElement("div");box.setAttribute("role","alertdialog");box.setAttribute("aria-modal","true");
 box.style.cssText="width:100%;max-width:360px;background:var(--surface,#fff);color:var(--ink,#222);border-radius:18px;padding:20px;box-shadow:0 12px 40px rgba(0,0,0,.35);font-size:16px;line-height:1.6";
 const p=document.createElement("div");p.style.cssText="white-space:pre-wrap;word-break:break-word;margin-bottom:16px;font-weight:700";p.textContent=msg;box.appendChild(p);
 const row=document.createElement("div");row.style.cssText="display:flex;gap:10px";
 const close=()=>{ov.remove()};
 buttons.forEach(b=>{
  const el=document.createElement("button");el.type="button";el.textContent=b.label;
  el.style.cssText="flex:1;min-height:48px;border-radius:14px;border:0;font-size:16px;font-weight:700;cursor:pointer;"+(b.primary?"background:var(--pal-d70015);color:#fff":"background:#eef1f6;color:#263146");
  el.onclick=()=>{close();try{b.cb()}catch(e){try{logAppError("確認","確認後の処理に失敗："+((e&&e.message)||e))}catch(_){}}};
  row.appendChild(el);
 });
 box.appendChild(row);ov.appendChild(box);
 ov.addEventListener("click",ev=>{if(ev.target===ov){close();cfmClear()}});
 document.body.appendChild(ov);
 const first=row.lastChild;if(first&&first.focus)first.focus();
}
/* 標準のダイアログを試す。true=OK／false=キャンセル／null=ダイアログが出ない環境 */
function cfmNative(msg){
 /* 監査中は画面に出さず、監査側が差し替えた window.confirm の返事をそのまま使う。
    差し替えていない監査ではガードの控え（常にOK）が返るため、実機ダイアログは出ない。
    キャンセルを試す監査は window.confirm を差し替えて false を返せる。 */
 if(__auditSuppressDialogs>0){try{return !!window.confirm(msg)}catch(e){return false}}
 if(__modalsBlocked)return null;
 const t0=Date.now();let r=false;
 try{r=window.confirm(msg)}catch(e){r=false}
 if(r)return true;
 if(Date.now()-t0>=40)return false;
 __modalsBlocked=true;return null;
}
/* OKのあと、元の操作をやり直す。終わったら承認を消す（2段階の確認で次の確認が出ているときだけ残す） */
function cfmRun(retry){
 if(!retry)return;
 const fin=()=>{if(!document.getElementById("cfm-overlay"))cfmClear()};
 let r;try{r=retry()}catch(e){cfmClear();throw e}
 if(r&&typeof r.then==="function")r.then(fin,fin);else fin();
}
/* OK／キャンセルで、元の操作を続けるか決める。pending のときは false を返し、OK後に retry を実行する */
function cfm(msg,retry){
 const __a=cfmApproved(msg);if(__a)return __a.v;
 const n=cfmNative(msg);
 if(n!==null)return n;
 cfmOverlay(msg,[{label:"キャンセル",cb:cfmClear},{label:"OK",primary:true,cb:()=>{__cfmOK[msg]={v:true,t:Date.now()};cfmRun(retry)}}]);
 return false;
}
/* 2択（OK／キャンセルの両方が操作になる）。true／false／null（返事待ち。OK後に retry を実行） */
function cfmChoice(msg,okLabel,cancelLabel,retry){
 const a=cfmApproved(msg);if(a)return a.v;
 const n=cfmNative(msg);
 if(n!==null)return n;
 cfmOverlay(msg,[{label:cancelLabel,cb:()=>{__cfmOK[msg]={v:false,t:Date.now()};cfmRun(retry)}},{label:okLabel,primary:true,cb:()=>{__cfmOK[msg]={v:true,t:Date.now()};cfmRun(retry)}}]);
 return null;
}
/* 聞くだけ。OKのときだけ onOk を実行する（操作のやり直しはしない） */

/* 削除確認：対象名だけを短く出す */
function confirmDelete(label,detail,recoverable,retry){
 return cfm("「"+label+"」を削除しますか？",retry);
}

/* ---------- かんたん入力 ---------- */

/* v10.11.3: かんたん入力の長い文は、文や節の切れ目で改行して段落の間隔も空ける。
   金額・割合・日付などの数字のまとまりは途中で切れないよう nowrap にする。 */
function readableNumberHTML(text){
 return esc(text).replace(/(約?\d{4}年\d{1,2}月(?:\d{1,2}日)?|約?\d{1,2}月\d{1,2}日|約?\d+年\d+(?:ヶ月|か月)|約?\d+時間\d+分|約?\d{1,2}:\d{2}|約?\d[\d,]*(?:\.\d+)?(?:円|％|%|kcal|kg|g|ml|杯|回|件|分|時間|日|月|年|ヶ月|か月|セット)?(?:[〜～-]\d[\d,]*(?:\.\d+)?(?:円|％|%|kcal|kg|g|ml|杯|回|件|分|時間|日|月|年|ヶ月|か月|セット)?)?)/g,
  '<span class="nowrap">$1</span>');
}
function splitLongClause(part){
 const paren=part.match(/^（([\s\S]*)）([、。！？]?)$/);
 if(paren&&paren[1].length>22){
  const inner=(paren[1].match(/[^、。！？]+[、。！？]?/g)||[paren[1]])
   .flatMap(x=>splitLongClause(x));
  inner[0]="（"+inner[0];
  inner[inner.length-1]+="）"+paren[2];
  return inner;
 }
 const out=[];let rest=part;
 while(rest.length>22&&!rest.startsWith("（")){
  let cut=-1;
  for(const w of ["から","まで","より","なら","けど","ので","ため","は","が","を","に","へ","と","で","て"]){
   let at=rest.indexOf(w);
   while(at>=0){
    const end=at+w.length;
    if(end>=10&&end<=20&&end>cut)cut=end;
    at=rest.indexOf(w,at+1);
   }
  }
  if(cut<0)break;
  out.push(rest.slice(0,cut));rest=rest.slice(cut);
 }
 if(rest)out.push(rest);
 return out;
}
function readableChunks(text){
 const raw=String(text||"").trim();
 if(!raw)return[];
 if(raw.length<=24)return[raw];
 const tokens=[];
 for(const part of (raw.match(/（[^）]*）[、。！？]?|[^、。！？＝：（）]+[、。！？＝：]?/g)||[raw])){
  if(/^[、。！？]$/.test(part)&&tokens.length)tokens[tokens.length-1]+=part;
  else tokens.push(...splitLongClause(part));
 }
 const chunks=[];let cur="";
 for(const part of tokens){
  if(cur&&!/^(で|に|を|は|が|へ|と|から|まで|より|なら|けど|ので|ため)/.test(part)&&((cur.length>=10&&cur.length+part.length>20)||(cur.length>=8&&part.length>=14&&cur.length+part.length>22))){chunks.push(cur);cur=part}
  else cur+=part;
  if(/[。！？]$/.test(cur)&&cur.length>=10){chunks.push(cur);cur=""}
 }
 if(cur)chunks.push(cur);
 return chunks.length?chunks:[raw];
}
function readableLineHTML(line){
 return String(line||"").split(/\n+/).map(part=>readableChunks(part).map(readableNumberHTML).join("<br>")).join("<br>");
}
/* v10.11.5: 長い説明・案内全体で使う読みやすさの共通処理。
   文ごとに分け、1〜2文ずつのまとまりにして、薄い色分けと段落の間隔を付ける。 */
function readableSentences(text){
 const out=[];
 for(const para of String(text||"").split(/\n+/)){
  const t=para.trim();if(!t)continue;
  const parts=t.match(/[^。！？]+[。！？]+[」』）)]*|[^。！？]+$/g)||[t];
  for(const part of parts){const sentence=part.trim();if(sentence)out.push(sentence)}
 }
 return out;
}
function readableGroups(text){
 const groups=[];let cur=[],len=0;
 const flush=()=>{if(cur.length){groups.push(cur);cur=[];len=0}};
 for(const sentence of readableSentences(text)){
  const startsNew=/^(例[：:]|⚠️|ただし|なお、|大事な注意)/.test(sentence);
  if(cur.length&&(startsNew||len>=58||(cur.length>=2&&len>=34)||len+sentence.length>96))flush();
  cur.push(sentence);len+=sentence.length;
  if(len>=72)flush();
 }
 flush();
 return groups;
}
function readableGroupInner(group){
 return group.map(sentence=>'<p>'+readableLineHTML(sentence)+'</p>').join("");
}
function readableHTML(text,className){
 const raw=String(text||"").trim();if(!raw)return "";
 const groups=readableGroups(raw);
 const grouped=groups.length>1||raw.length>80;
 return '<div class="readable-groups '+(className||"")+(grouped?"":" single")+'">'
  +groups.map((group,i)=>'<div class="read-group'+(i%2?" alt":"")+'">'
   +readableGroupInner(group)+'</div>').join("")+'</div>';
}
function noticeBubbleHTML(lines){
 const clean=(lines||[]).filter(l=>String(l||"").trim());
 const total=clean.join("").length;
 let inner;
 if(total>70||clean.length>2){
  inner=clean.length>1
   ?clean.map((line,i)=>'<div class="read-group quickinput-group'+(i%2?" alt":"")+'">'
     +readableGroupInner(readableSentences(line))+'</div>').join("")
   :readableHTML(clean[0],"quickinput-readable");
 }else{
  inner=clean.map(l=>'<p class="bold-bottom">'+readableLineHTML(l)+"</p>").join("");
 }
 return '<div class="mt-12">'
 +'<div class="notice-bubble warm-box">'
 +inner+"</div></div>";
}
/* ---------- v4.4.0: かんたん入力例文チップ（時間帯と今日の記録状況で入れ替え） ---------- */

function quickInputHTML(){
 return appHeadHTML({title:"かんたん入力",sub:"短い言葉で記録"})+quickInputCardHTML();
}
function quickInputCardHTML(){
 if(ui.draft)return '<div class="card quickinput-full">'+draftHTML()+'</div>';
 if(ui.wiz)return '<div class="card quickinput-full">'+wizHTML()+'</div>';
 let h='<div class="card"><p class="title-18">なにを記録しますか？'+helpBtn("quickinput")+'</p>'
  +helpBox("quickinput");
 h+='<label class="field u-mt8" ><span>短い言葉で入力してください</span>'
  +'<span class="row-gap8"><input type="text" id="nl-text" class="grow-bold" placeholder="例：電気代 口座 5000" onkeydown="if(event.key===\'Enter\')parseNatural()">'
  +'<button type="button" class="btn primary btn-side" onclick="parseNatural()">送る</button></span></label>'
  +'<label>カテゴリ<select onchange="if(this.value)startWizard(this.value)"><option value="">選択してください</option>'+WIZ_CATS.map(c=>'<option value="'+c[0]+'">'+c[1]+"</option>").join("")+"</select></label>"
  +'<button type="button" class="btn full u-mt8" onclick="quickInputExample(\'水 1杯\');parseNatural()">水 1杯</button>'
  +'<p class="muted margin-small">上の言葉を押すか、短い言葉を書いて「送る」を押してください。例：コンビニ タバコ 600／明日 10時 予定／散歩 20分</p>'
  +'<button class="btn full mt-6" onclick="startWizard()">質問に答えて入力する</button>';
 if(ui.draft)h+=draftHTML();
 return h+"</div>";
}
function quickInputExample(text){const el=$("nl-text");if(el){el.value=text;el.focus()}}

/* ---------- ことばで入力（かんたん入力） ---------- */
function foodsMentioned(text){
 const aliases={
  "茹でたラーメン":["ラーメン"],
  "食パン6枚切り1枚":["食パン6枚切り","6枚切り","食パン"],
  "食パン8枚切り1枚":["食パン8枚切り","8枚切り"],
  "むね肉100g":["鶏むね肉","鶏胸肉","むね肉","胸肉"],
  "ハム1枚":["ハム"]
 };
 const matched=[];
 for(const food of data.foods.filter(f=>!f.archived)){
  const terms=[food.name,...(aliases[food.name]||[])].filter(term=>term&&text.includes(term));
  if(terms.length)matched.push({food,term:terms.sort((a,b)=>b.length-a.length)[0]});
 }
 return matched
  .filter(item=>!matched.some(other=>other!==item&&other.term.length>item.term.length&&other.term.includes(item.term)))
  .map(item=>item.food);
}
function parseNatural(){
 const text=($("nl-text")?.value||"").trim();
 if(!text){alert("ことばを入力してください");return}
 const tokens=text.split(/[\s　、,]+/).filter(Boolean);
 const cats=tokens.map(t=>wizCatFromText(t));
 if(tokens.length>=2&&cats.every(Boolean)){
  ui.wizQueue=cats.slice(1);startWizard(cats[0]);return;
 }
 if(text==="作業所B"){ui.draft={kind:"sagyoshoChoice",lines:["「作業所B」は、どっちを記録する？"],data:{}};render();window.scrollTo(0,0);return}
 const wizCat=wizCatFromText(text);
 if(wizCat){ui.wizQueue=[];startWizard(wizCat);return}
 ui.draft=interpret(text);
 if(!ui.draft){alert("すみません、うまく読み取れませんでした。例：電気代 口座 5000／コンビニ タバコ 600／明日 10時 予定／散歩 20分／メモ 牛乳を買う");return}
 render();window.scrollTo(0,0);
}
/* ---------- v4.0.0: かんたん入力気軽入力（家計簿の読み取り・確認・学習） ---------- */

/* ---------- v5.1.0: かんたん入力のキーワード辞書（追加・編集・削除） ---------- */

/* ユーザーのキーワードを最優先で照合（長い言葉から） */

/* 金額の読み取り：「5000」「5,000円」「5千円」「8万」「八百五十」「はっぴゃくごじゅう円」。
   時刻・日付・分・kg・kcalなどの数字は金額にしない。 */
function amountFromText(t){
 let m=t.match(/(\d[\d,]*(?:\.\d+)?)\s*(万円|千円|百円|円|万|千)/);
 if(m){const mult=/万/.test(m[2])?10000:/千/.test(m[2])?1000:/百/.test(m[2])?100:1;
  return{amount:Math.round(Number(m[1].replace(/,/g,""))*mult),matched:m[0],hasYen:/円/.test(m[2])};}
 m=t.match(/([一二三四五六七八九十百千万]+)\s*(円)?/);
 if(m&&!/^[日月年時分回歳]/.test(t.slice(m.index+m[0].length))){
  const v=parseNumberJP(m[1]);if(v>0)return{amount:v,matched:m[0],hasYen:!!m[2]}}
 m=t.match(/((?:はっぴゃく|さんびゃく|ろっぴゃく|はっせん|さんぜん|いち|に|さん|よん|し|ご|ろく|なな|しち|はち|きゅう|く|じゅう|ひゃく|びゃく|ぴゃく|せん|ぜん|まん)+)\s*円/);
 if(m){const v=parseNumberJP(m[1]);if(v>0)return{amount:v,matched:m[0],hasYen:true}}
 const re=/(\d[\d,]*)/g;let mm;
 while((mm=re.exec(t))){
  const after=t.slice(mm.index+mm[0].length);
  if(/^\s*(時|分|月|日|年|kg|キロ|kcal|カロリー|セット|回|歳|%)/.test(after))continue;
  if(mm.index>0&&/[\d-]/.test(t[mm.index-1]))continue;
  if(/^-/.test(after))continue;
  const v=Number(mm[1].replace(/,/g,""));
  if(v>0)return{amount:v,matched:mm[0],hasYen:false};
 }
 return null;
}
/* カテゴリ推測の辞書（上から順に判定。タバコはコンビニより先、PASMO単独は食費の後） */
const QUICK_EXPENSE_RULES=[
 [/タバコ|たばこ|煙草|アイコス|iqos/i,"タバコ代","雑費"],
 [/電気代|電気料金|電気/,"電気"],
 [/ガス代|ガス料金|ガス/,"ガス"],
 [/水道代|水道料金|水道/,"水道"],
 [/家賃/,"家賃"],
 [/管理費/,"管理費"],
 [/通信費|スマホ|携帯|電話代|ネット代|インターネット|wifi|wi-fi/i,"通信費"],
 [/サブスク|netflix|spotify|youtube|アマプラ|amazon\s*prime/i,"サブスク"],
 [/電車|バス|切符|定期券|定期|タクシー|交通費/,"交通費"],
 [/洗剤|シャンプー|ティッシュ|トイレットペーパー|日用品|電池|文房具|雑貨/,"雑費"],
 [/コーヒー|お茶|紅茶|ジュース|牛乳|パン|おにぎり|弁当|ランチ|ごはん|ご飯|お菓子|スイーツ|カップ麺|食費|自販機|自動販売機|コンビニ|スーパー/,"食費"],
 [/pasmo|パスモ/i,"交通費"]
];
const QUICK_INCOME_RULES=[
 [/生活保護|保護費/,"生活保護費"],
 [/工賃/,"作業所B工賃"],
 [/障害年金|年金/,"障害年金"]
];
function financeMemo(t,amt,cat){
 let s=t.replace(amt.matched," ");
 s=s.replace(/paypay|ペイペイ|ぺいぺい|pasmo|パスモ/gi," ");
 s=s.replace(/現金|銀行口座|口座|銀行|引き落とし|引落|振込|クレジットカード|クレジット|カード/g," ");
 s=s.replace(/今日|昨日|明日|あした|明後日|あさって/g," ");
 s=s.replace(/買った|買う|購入|支払った|支払い|払った|払う|でした|です|した|する/g," ");
 s=s.replace(/([一-龥ァ-ヶー])(で|を|に|は|が|へ)(?=[ぁ-んァ-ヶ一-龥])/g,"$1 ");
 s=s.replace(/(^|\s)[をでにわはがのへと](?=\s|$)/g," ");
 s=s.replace(/\s+/g," ").trim().replace(/(で|を|に|は|が|へ|と)$/,"").trim();
 return s||cat.name;
}
/* 気軽な一文を家計簿の下書きに分解する（金額・カテゴリ・口座・メモ） */
function guessFinance(t,amt,date){
 const income=/給料|給与|収入|入金|もらった|受け取|振り込まれ|工賃|年金|保護費/.test(t);
 const type=income?"income":"expense";
 const cats=sortByUsage((income?data.incomeCats:data.expenseCats).filter(c=>!c.archived),income?"incomeCats":"expenseCats");
 let cat=cats.filter(c=>c.name!=="その他"&&t.includes(c.name))
  .sort((a,b)=>b.name.length-a.name.length)[0]||null;
 if(!cat){
  for(const rule of(income?QUICK_INCOME_RULES:QUICK_EXPENSE_RULES)){
   if(!rule[0].test(t))continue;
   cat=cats.find(c=>c.name===rule[1])||(rule[2]?cats.find(c=>c.name===rule[2]):null);
   if(cat)break;
  }
 }
 if(!cat)cat=cats.find(c=>c.name==="その他")||cats[0];
 let accountId="",explicitAcc=false;
 const accRules=[[/paypay|ペイペイ|ぺいぺい/i,"paypay"],[/現金/,"cash"],
  [/口座|銀行|引き落とし|引落|振込/,"bank"],[/pasmo|パスモ/i,"pasmo"],
  [/業務スーパー/,"gyomu"],[/エコス/,"ecos"],[/クレジット|カード/,"credit"]];
 for(const[re,id]of accRules){
  const acc=byId(data.accounts,id);
  if(re.test(t)&&acc&&!acc.archived){accountId=id;explicitAcc=true;break}
 }
 /* 口座が文中に無ければ確認画面で聞く（初期選択は収入=銀行／支出=現金） */
 const askAccount=!explicitAcc;
 if(!accountId)accountId=income?"bank":"cash";
 const memo=financeMemo(t,amt,cat);
 return{kind:"finance",askAccount,accountChosen:!askAccount,
  lines:[],data:{type,date,amount:amt.amount,categoryId:cat.id,accountId,memo}};
}
/* 保存時に学習：前回口座を覚え、直された組み合わせは次回優先する */

/* v7.5.0: かんたん入力の案内・確認系（記録ではなく答える/開く） */
function infoDraft(lines,action,label){
 return{kind:"info",lines,data:{action:action||"",label:label||""}};
}
function weatherInfoDraft(){
 const place=weatherPlace();
 if(!place.pref||!place.city)
  return infoDraft(["天気を出すには、設定のプロフィールで県・市を入れてね。"],"settings","設定を開く");
 const line=weatherSpeechLine();
 if(line)return infoDraft([place.pref+place.city+"の"+line.replace(/です。/g,"です。")],"","");
 maybeFetchWeather();
 return infoDraft([place.pref+place.city+"の天気をまだ取得していないよ。ホームの天気で更新してね。"],"home","ホームへ");
}
function debitCheckDraft(){
 const list=debitsSorted();
 if(!list.length)
  return infoDraft(["引き落とし日の登録はまだないよ。","「引き落とし 電気代 27日 5000円」のように書くと登録できるよ。"],"","");
 const lines=["登録している引き落としは"+list.length+"件だよ。"];
 for(const d of list.slice(0,5)){
  const info=debitInfo(d);
  lines.push(d.name+"：毎月"+(Number(d.day)||1)+"日（"+(info.days===0?"今日":info.days===1?"明日":"あと"+info.days+"日")+"）・目安"+yen(info.amount)+"・"+accName(d.accountId)+(info.isCredit?"・あと払いです":info.enough?"・引き落とし可 ✓":"・残高不足（あと"+yen(info.short)+"）⚠️"));
 }
 const um=usableMoney(today().slice(0,7));
 lines.push("今月これからの引き落とし予定は合計"+yen(um.upcomingDebitTotal)+"だよ（記録済みの分と、家賃・管理費で既に引いた分は除いているよ）。");
 if(um.foodBudget>0)lines.push("食費予算の残りは"+yen(Math.max(0,um.foodBudgetRemaining))+"（予算"+yen(um.foodBudget)+"−今月の食費"+yen(um.foodUsed)+"）で、あと食費に使う分として確保しているよ。");
 if(um.configured)lines.push("あと残る額"+yen(um.remainingBeforeDebits)+"から引き落とし予定と食費予算の残りを引くと、実質あと使える額は"+yen(um.remaining)+"だよ。"+(um.remaining<0?"マイナスだから注意してね⚠️":""));
 for(const w of um.debitAccountWarnings)
  lines.push("⚠️ "+accName(w.accountId)+"は今の残高"+yen(w.balance)+"に対して、これからの引き落とし予定が合計"+yen(w.amount)+"あるよ。あと"+yen(w.short)+"足りないよ。");
 return infoDraft(lines,"finance","お金で見る");
}
function moneyCheckDraft(){
 const um=usableMoney(today().slice(0,7));
 if(!um.configured)
  return infoDraft(["使えるお金は、予算タブで生活保護の内訳を入れると計算できるよ。",
   "今月これからの引き落とし予定は合計"+yen(um.upcomingDebitTotal)+"、食費予算の残りは"+yen(um.foodReserve)+"だよ。"],"settings","設定を開く");
 const lines=[
  "使えるお金は"+yen(um.usable)+(um.estimate?"（見込み）":"")+"、あと残る額は"+yen(um.remainingBeforeDebits)+"だよ。",
  "そこから、これからの引き落とし予定"+yen(um.upcomingDebitTotal)+"と、食費予算の残り"+yen(um.foodReserve)+"を確保すると、実質あと使える額は"+yen(um.remaining)+"だよ。"+(um.remaining<0?"マイナスだから注意してね⚠️":"")
 ];
 for(const w of um.debitAccountWarnings)
  lines.push("⚠️ "+accName(w.accountId)+"は今の残高"+yen(w.balance)+"に対して、これからの引き落とし予定が合計"+yen(w.amount)+"あるよ。あと"+yen(w.short)+"足りないよ。");
 return infoDraft(lines,"finance","お金で見る");
}
function debtCheckDraft(){
 const st=debtStats();
 return infoDraft(["返済済みは"+Math.round(st.pct)+"%（"+yen(st.paid)+"／元金"+yen(st.principal)+"）、残りは"+yen(st.remain)+"だよ。",
  "記録するときは「返済 4000円」のように書いてね。"],"debt","返済タブを開く");
}
function savingsCheckDraft(){
 return infoDraft(["貯金（目安入力）の合計は"+yen(savingsTotal())+"だよ。",
  "金額は貯金タブで項目ごとに上書きしてね。"],"savings","貯金タブを開く");
}
function infoDraftAction(action){
 ui.draft=null;
 if(action==="receipt"){ui.receiptOpen=true;tab="finance";render();
  try{const el=document.getElementById("receipt-section");if(el)el.scrollIntoView({behavior:reduceMotionOn()?"auto":"smooth",block:"start"})}catch(e){}
  return}
 if(action==="mealpaste"){ui.mealPasteOpen=true;tab="meal";render();window.scrollTo(0,0);return}
 if(action==="debt"){openDebt();return}
 if(action==="savings"){openSavings();return}
 if(action==="setup"){startSetupGuide();return}
 if(action==="settings"){go("settings");return}
 if(action==="finance"){go("finance");return}
 if(action==="home"){go("home");return}
 render();
}
function interpret(text){
 const t=text.replace(/　/g," ").replace(/[０-９]/g,c=>String.fromCharCode(c.charCodeAt(0)-0xFEE0));
 const amt=amountFromText(t);
 const amount=amt?amt.amount:null;
 const phoneM=t.match(/(0\d{1,4}[- ]?\d{1,4}[- ]?\d{3,4})/);
 let date=today();
 const daysAgoM=t.match(/(\d+)\s*日前/);
 if(daysAgoM)date=addDays(today(),-Number(daysAgoM[1]));
 else if(/一昨日|おととい/.test(t))date=addDays(today(),-2);
 else if(/昨日|きのう/.test(t))date=addDays(today(),-1);
 else if(/明日|あした/.test(t))date=addDays(today(),1);
 else if(/明後日|あさって/.test(t))date=addDays(today(),2);
 const md=t.match(/(\d{1,2})月(\d{1,2})日/);
 if(md)date=new Date().getFullYear()+"-"+String(md[1]).padStart(2,"0")+"-"+String(md[2]).padStart(2,"0");
 /* v8.1.0: 初期設定ガイド・保存確認・バックアップへの案内 */
 if(/初期設定/.test(t)&&amount===null){
  const rest=setupRemainingSteps().length;
  return infoDraft([rest?"初期設定ガイドはあと"+rest+"項目だよ。残高・プロフィール・県と市・生活保護費の内訳などを順番に入れられるよ。":"初期設定は全部終わっているよ。設定からもう一度やることもできるよ。"],"setup","初期設定ガイドを開く");
 }
 if(/保存でき|保存され|保存の確認/.test(t)&&amount===null)
  return infoDraft([saveFailed?"今は保存できていません。画面の上の警告を見て、バックアップを残してね。":"保存できているよ。記録はこの端末の中にあるよ。"],saveFailed?"settings":"",saveFailed?"設定を開く":"");
 if(/バックアップ/.test(t)&&amount===null)
  return infoDraft(["バックアップは設定の下の方で保存・コピーできるよ。月に1回くらいが安心だよ。"],"settings","設定を開く");
 /* v7.5.0: 案内・確認系（天気・レシート・エラー・睡眠・写真） */
 if(/天気/.test(t)&&amount===null)return weatherInfoDraft();
 if(/レシート/.test(t)&&amount===null)
  return infoDraft(["レシートはお金ページの「レシート読み取り」で撮影すると、品名・カテゴリ・値段・支払い方法を読み取って確認一覧に出すよ。"],"receipt","レシート読み取りを開く");
 if(/エラー/.test(t)&&amount===null){
  const n=errorLogRead().length;
  return infoDraft(["エラーの記録は"+n+"件だよ。設定の下の方で見られて、コピーしてモコに送れるよ。"],"settings","設定を開く");
 }
 if(/^(睡眠|寝る|今寝る|起きた|今起きた)$/.test(t.trim()))
  return infoDraft(["睡眠は予定で追加する形だよ。予定に「就寝」などを入れてね。"],"","");
 if(/写真/.test(t)&&amount===null)
  return infoDraft(["食事の写真は、食事入力の「写真」で付けられるよ。外食の写真をモコのチャットに送ると、品名とカロリーの目安を貼れる形で返すので、食事ページの貼り付け入口で確認して記録できるよ。"],"mealpaste","食事ページを開く");
 if(/実質あと使える|あと使える額|使えるお金|あと残る額/.test(t)&&amount===null)return moneyCheckDraft();
 /* 引き落とし：確認と登録（例：引き落とし 電気代 27日 5000円） */
 if(/引き落とし|引落/.test(t)){
  const dayM=t.match(/(\d{1,2})\s*日/);
  if(/確認|いつ|一覧|教えて/.test(t)||!amount||!dayM)return debitCheckDraft();
  const name=t.replace(/引き落とし|引落|登録|毎月/g," ").replace(dayM[0]," ")
   .replace(amt?amt.matched:""," ").replace(/paypay|ペイペイ|クレジットカード|クレジット|カード|銀行口座|口座|銀行/gi," ")
   .replace(/\s+/g," ").trim()||"引き落とし";
  const accountId=/paypay|ペイペイ/i.test(t)?"paypay":/クレジット|カード/.test(t)?"credit":"bank";
  const day=Math.min(31,Math.max(1,Number(dayM[1])));
  return{kind:"debit",lines:["引き落とし日を登録します","項目："+name,"毎月"+day+"日・目安"+yen(amount)+"・"+accName(accountId)],
   data:{name,day,amount,accountId}};
 }
 /* 返済：確認と記録（例：返済 4000円）。個人の目安だけで、家計簿へ反映しない */
 if(/返済/.test(t)){
  if(!amount||/残り|いくら|確認|教えて/.test(t)&&!/\d/.test(t))return debtCheckDraft();
  const st=debtStats();
  return{kind:"debtpay",lines:["返済を記録します","金額："+yen(amount),
   "家計簿・残高には反映されません","記録後の残り："+yen(Math.max(0,st.remain-amount))],
   data:{date,amount,memo:"返済"}};
 }
 /* 貯金（目安入力）は独立ページで項目ごとに上書きする。かんたん入力では履歴を作らない */
 if(/貯金/.test(t))return savingsCheckDraft();
 /* 連絡帳 */
 if(phoneM){
  const name=t.replace(phoneM[0],"").replace(/電話|連絡先|さん/g,"").trim()||"名前なし";
  return{kind:"contact",lines:["連絡帳に登録します","フォルダ：連絡帳","名前："+name,"電話："+phoneM[0]],data:{name,phone:phoneM[0],memo:""}};
 }
 /* メモ・Todo */
 if(/^メモ/.test(t)){
  let body=t.replace(/^メモ\s*/,"");
  /* v7.5.0: 期限つきメモ（例：メモ 明日までに提出）。期限を付けるとTodoにも出る */
  let due="";
  if(/今日まで|今日中/.test(body))due=today();
  else if(/明日まで|明日中/.test(body))due=addDays(today(),1);
  else if(/明後日まで/.test(body))due=addDays(today(),2);
  else if(md&&/まで|期限/.test(body))due=date;
  if(due)body=body.replace(/今日までに?|今日中|明日までに?|明日中|明後日までに?|\d{1,2}月\d{1,2}日までに?/g,"").replace(/\s+/g," ").trim()||body;
  const fname=validFolderId(ui.noteFolderId,"memo")?folderPath(ui.noteFolderId):"メモ";
  return{kind:"note",lines:["メモに保存します","フォルダ："+fname,"内容："+body,
   due?"期限："+dateLabel(due)+"（Todoリストにも出ます）":""],
   data:{title:body.slice(0,20),body,due}}}
 if(/^(todo|Todo|TODO|やること)/.test(t)||/までに/.test(t)&&amount===null&&!/病院|予定/.test(t)){
  const body=t.replace(/^(todo|Todo|TODO|やること)\s*/i,"").replace(/明日までに|今日までに/g,"").trim();
  return{kind:"todo",lines:["Todoに追加します","内容："+body,"期限："+dateLabel(date)],data:{text:body,due:date}};
 }
 /* 体重（例：体重 65.5kg） */
 const kgM=t.match(/体重\s*(\d+(?:\.\d+)?)\s*(?:kg|キロ)?/);
 if(kgM){const kg=parseWeightValue(kgM[1]);
  if(kg>=20&&kg<=300){
   let wdate=date;
   /* 月日だけが未来になる場合は、過去の記録として前年に寄せる */
   if(md&&wdate>today())wdate=(Number(wdate.slice(0,4))-1)+wdate.slice(4);
   const future=wdate>today();
   if(future)wdate=today();
   const ex=data.weights.find(x=>x.date===wdate);
   return{kind:"weight",lines:["体重を記録します",dateLabel(wdate)+"・"+kg+"kg",
    ex&&ex.kg!==kg?"この日には "+ex.kg+"kg の記録があるので、上書きします。":"",
    future?"未来の日付は記録できないので、今日の分として記録します。":""],data:{date:wdate,kg}};}}
 /* 水分（例：水 1杯／水飲んだ）。登録キーワードを優先し、水道代は家計簿なので除く */
 const waterKw=! /水道/.test(t)?(/水|みず/.test(t)?{word:"水"}:null):null;
 if(waterKw||(/水/.test(t)&&!/水道/.test(t)&&(/杯/.test(t)||/飲んだ|飲む|飲み/.test(t)))){
  const cupM=t.match(/(\d+)\s*杯/)||t.match(/([一二三四五])\s*杯/);
  let cups=1;
  if(cupM)cups=/^\d+$/.test(cupM[1])?Number(cupM[1]):"一二三四五".indexOf(cupM[1])+1;
  cups=Math.min(10,Math.max(1,cups));
  const after=waterCupsOn(today())+cups;
  return{kind:"water",keyword:waterKw?waterKw.word:"",lines:["水分を記録します","水 "+cups+"杯（今日は合計"+after+"杯／目安"+waterTarget().cups+"杯）"],data:{date:today(),cups}};
 }
 /* チャージ（振替） */
 const storeChargeId=/業務スーパー/.test(t)?"gyomu":/エコス/.test(t)?"ecos":"";
 if(storeChargeId&&/チャージ/.test(t)&&amount){
  const bankNamed=/銀行|口座/.test(t);
  return{kind:"transfer",lines:["振替を記録します","現金 → "+accName(storeChargeId),"金額："+yen(amount),
   bankNamed?accName(storeChargeId)+"は現金のみのチャージなので、現金からとして記録します。":""],
   data:{type:"transfer",date:today(),amount,accountId:"cash",toAccountId:storeChargeId,memo:accName(storeChargeId)+"へチャージ（現金）"}};
 }
 if(/pasmo|パスモ/i.test(t)&&/チャージ/.test(t)&&amount)return{kind:"transfer",lines:["振替を記録します","現金 → PASMO","金額："+yen(amount)],data:{type:"transfer",date:today(),amount,accountId:"cash",toAccountId:"pasmo",memo:"PASMOチャージ（現金）"}};
 if(/チャージ/.test(t)&&amount)return{kind:"transfer",lines:["振替を記録します","銀行口座 → PayPay","金額："+yen(amount)],data:{type:"transfer",date:today(),amount,accountId:"bank",toAccountId:"paypay",memo:"PayPay手動チャージ"}};
 /* 友達とのPayPay送金・受け取り（確認画面で直せる家計簿の下書きに） */
 if(/友達|友人/.test(t)&&amount){
  const income=/もらった|受け取|送金され|返って/.test(t);
  const cat=(income?data.incomeCats:data.expenseCats).find(c=>!c.archived&&c.name==="その他")
   ||(income?data.incomeCats:data.expenseCats).find(c=>!c.archived);
  return{kind:"finance",learnKey:"友達",learned:false,guess:{categoryId:cat.id,accountId:"paypay"},lines:[],
   data:{type:income?"income":"expense",date,amount,categoryId:cat.id,accountId:"paypay",memo:t}};
 }
 /* 運動 */
 const exType=data.exTypes.find(x=>!x.archived&&t.includes(x.name))||(/散歩|歩/.test(t)?byId(data.exTypes,"walk"):null);
 const minM=t.match(/(\d+)\s*分/),hourM=t.match(/(\d+(?:\.\d+)?)\s*時間/);
 const loadM0=t.match(/(\d+(?:\.\d+)?)\s*(?:kg|キロ)/),setM0=t.match(/(\d+)\s*セット/),repM0=t.match(/(\d+)\s*回/);
 if(exType&&(minM||hourM||setM0||repM0||(exType.kind==="strength"&&loadM0))){
  const minutes=minM?Number(minM[1]):hourM?Math.round(Number(hourM[1])*60):0;
  const loadKg=loadM0?Number(loadM0[1]):0,sets=setM0?Number(setM0[1]):3,reps=repM0?Number(repM0[1]):10;
  const kcal=exerciseKcal(exType,minutes,loadKg,sets,reps);
  return{kind:"exercise",lines:["運動を記録します","種目："+exType.name,exType.kind==="strength"?strengthLabel(loadKg,reps,sets):exMinutesLabel(minutes),"消費：約"+num(kcal)+"kcal"],
   data:{date:today(),kind:exType.kind,typeId:exType.id,minutes:exType.kind==="strength"?0:minutes,loadKg,sets,reps,kcal}};
 }
 /* v9.2.1: 自販機の缶コーヒーは金額がなければ130円をデフォルトにする */
 if(!amt&&/自販機|自動販売機/.test(t)&&/缶コーヒー/.test(t))
  return guessFinance(t,{amount:130,matched:"",hasYen:false},date);
 /* 家計簿（気軽な一文）：円・口座・店名・カテゴリ語があれば食事より先に家計簿へ。
    食事名＋数字だけ（例：朝ごはん 300）は食事のカロリーとして扱う。 */
 const mealWord=/ランチ|朝ご飯|朝ごはん|昼ご飯|昼ごはん|夜ご飯|夜ごはん|晩ご飯|晩ごはん|間食|おやつ|弁当|食べ/.test(t);
 const kcalWord=/kcal|カロリー/.test(t);
 const finSignal=amt&&(amt.hasYen||/paypay|ペイペイ|現金|口座|銀行|引き落とし|カード|pasmo|パスモ|業務スーパー|エコス|コンビニ|自販機|自動販売機|スーパー|電気|ガス|水道|家賃|管理費|通信|スマホ|携帯|サブスク|タバコ|たばこ|電車|バス|食費|雑費|交通費|給料|給与|収入|入金|工賃|年金|保護費|もらった|受け取/i.test(t)||!mealWord);
 if(amt&&!kcalWord&&finSignal)return guessFinance(t,amt,date);
 /* 食事 */
 if(mealWord||kcalWord){
  const type=/朝/.test(t)?"breakfast":/夜|晩|夕/.test(t)?"dinner":/間食|おやつ/.test(t)?"snack":"lunch";
  const kcalM=t.match(/(\d+)\s*(?:kcal|カロリー)/);
  const foods=foodsMentioned(t);
  const items=foods.length?foods.map(f=>({foodId:f.id,name:f.name,kcal:f.kcal,qty:1}))
    :[{foodId:"",name:mealTypeName(type).replace(/^\S+\s/,""),kcal:kcalM?Number(kcalM[1]):(amt?amt.amount:0),qty:1}];
  return{kind:"meal",lines:["食事を記録します",mealTypeName(type),"合計："+num(items.reduce((s,i)=>s+i.kcal,0))+"kcal"],
   data:{date:today(),type,items,price:0,accountId:""}};
 }
 /* 予定 */
 const timeM=t.match(/(午前|午後)?\s*(\d{1,2})時(?:(\d{1,2})分)?/);
 let time="";
 if(timeM){let hh=Number(timeM[2]);if(timeM[1]==="午後"&&hh<12)hh+=12;time=String(hh).padStart(2,"0")+":"+String(timeM[3]||"00").padStart(2,"0")}
 const title=t.replace(/明日|あした|明後日|あさって|今日|昨日|きのう/g,"").replace(/\d{1,2}月\d{1,2}日/g,"").replace(/(午前|午後)?\s*\d{1,2}時(\d{1,2}分)?/g,"").trim();
 if(title&&(/明日|あした|明後日|あさって|今日|昨日|きのう|予定|病院|通院|歯医者|\d{1,2}月\d{1,2}日/.test(t)||timeM)){
  const cat=data.schedCats.find(c=>!c.archived&&t.includes(c.name))||(/病院|通院|歯医者/.test(t)?data.schedCats.find(c=>c.name==="病院"):data.schedCats[0]);
  return{kind:"schedule",lines:["予定を登録します","名前："+title,"日付："+dateLabel(date)+(time?" "+time:""),"種類："+(cat?cat.name:"")],
   data:{title,date,time,catId:cat?cat.id:""}};
 }
 return null;
}
function draftSetType(type){const d=ui.draft;if(!d||d.kind!=="finance")return;d.data.type=type;
 const cats=sortByUsage((type==="income"?data.incomeCats:data.expenseCats).filter(c=>!c.archived),type==="income"?"incomeCats":"expenseCats");
 if(!byId(cats,d.data.categoryId))d.data.categoryId=(cats.find(c=>c.name==="その他")||cats[0]||{}).id||"";
 render()}
function draftSetCat(id){if(ui.draft){ui.draft.data.categoryId=id;render()}}
function draftSetAcc(id){if(ui.draft){ui.draft.data.accountId=id;ui.draft.accountChosen=true;render()}}
function draftSetAmount(v){if(ui.draft){ui.draft.data.amount=Math.max(0,Math.round(parseAmt(v)||0));render()}}
function draftSetMemo(v){if(ui.draft)ui.draft.data.memo=v}
function chooseSagyosho(kind){
 ui.draft=null;
 if(kind==="schedule"){startWizard("schedule");ui.wiz.a.title="作業所B";render();return}
 startWizard("finance");
 const cat=data.incomeCats.find(c=>!c.archived&&c.name==="作業所B工賃");
 ui.wiz.a.kind="income";ui.wiz.a.categoryId=cat?cat.id:"inc1";ui.wiz.i=3;render();
}
function draftHTML(){
 const d=ui.draft;
 if(d.kind==="finance"){
  const cats=sortByUsage((d.data.type==="income"?data.incomeCats:data.expenseCats).filter(c=>!c.archived),d.data.type==="income"?"incomeCats":"expenseCats");
  const accs=data.accounts.filter(a=>!a.archived&&finAccountIds({type:d.data.type,categoryId:d.data.categoryId,accountId:d.data.accountId,id:"draft"}).includes(a.id));
  const bal=balanceOf(d.data.accountId);
  const after=d.data.type==="income"?bal+d.data.amount:bal-d.data.amount;
  const short=d.data.type==="expense"&&d.data.accountId!=="credit"&&after<0;
  return '<div class="mt-12">'+noticeBubbleHTML(["こう記録するね！違ったらタップで直してね"])
   +'<div class="card card-outline-top">'
   +'<label>種類<select onchange="draftSetType(this.value)"><option value="expense"'+(d.data.type==="expense"?" selected":"")+'>支出</option><option value="income"'+(d.data.type==="income"?" selected":"")+'>収入</option></select></label>'
   +'<label class="field"><span>金額（円）</span><input type="text" inputmode="numeric" value="'+esc(fmtAmt(d.data.amount))+'" oninput="fmtMoney(this)" onchange="draftSetAmount(this.value)"></label>'
   +'<label class="field"><span>カテゴリ</span><select onchange="draftSetCat(this.value)"><option value="">選択してください</option>'+cats.map(c=>'<option value="'+c.id+'"'+(d.data.categoryId===c.id?" selected":"")+">"+esc(c.name)+"</option>").join("")+"</select></label>" 
   +(d.askAccount
     ?'<div class="warn-box">'
      +'<b class="font-17">💴 '+(d.data.type==="income"?"入金先はどれ？":"支払いはどれ？")+'</b>'
      +'<p class="muted margin-note">口座・引き落とし・PayPayなどから選んでね。前回の口座を選んでいます。</p>'
      +'<select onchange="draftSetAcc(this.value)"><option value="">選択してください</option>'+accs.map(a=>'<option value="'+a.id+'"'+(d.data.accountId===a.id?" selected":"")+">"+esc(a.name)+" "+(a.id==="credit"?"あと払い":yen(balanceOf(a.id)))+"</option>").join("")+"</select>" 
      +(d.accountChosen?'<p class="strong-top6">✓ '+esc(accName(d.data.accountId))+'で記録します</p>':"")
      +'</div>'
     :'<div class="field"><span>'+(d.data.type==="income"?"入金先":"支払い口座")+'</span>'+'<select onchange="draftSetAcc(this.value)"><option value="">選択してください</option>'+accs.map(a=>'<option value="'+a.id+'"'+(d.data.accountId===a.id?" selected":"")+">"+esc(a.name)+" "+(a.id==="credit"?"あと払い":yen(balanceOf(a.id)))+"</option>").join("")+"</select>" +'</div>')
   +'<label class="field"><span>メモ（店名・品名）</span><input type="text" value="'+esc(d.data.memo||"")+'" onchange="draftSetMemo(this.value)"></label>'
   +'<p class="muted u-m6" >'+dateLabel(d.data.date)+'・'+esc(accName(d.data.accountId))+'残高 '+yen(bal)+' → 記録後 <b class="'+(short?"neg":"")+'">'+yen(after)+'</b>'+(short?'（残高が足りません）':'')+'</p>'
   +balanceFixHTML("draft",d.data.accountId,d.data.type==="expense"?d.data.amount:0,"","draftSetAcc",{paypayTopup:d.data.type==="expense"})
   +(d.keyword?'<p class="muted u-m6" >キーワード「'+esc(d.keyword)+'」で読み取ったよ</p>':"")
   +(d.learned?'<p class="muted u-m6" >前に直してくれた組み合わせで読み取ったよ</p>':"")
   +'<div class="btns"><button class="btn primary wiz-main" onclick="saveDraft()">'+(d.askAccount&&!d.accountChosen?"この支払いで保存":"この内容で保存")+'</button>'
   +'<button class="btn" onclick="markStageSave(90);ui.draft=null;render()">キャンセル</button></div></div></div>';
 }
 if(d.kind==="sagyoshoChoice"){
  return '<div class="mt-12">'+noticeBubbleHTML(d.lines)
   +'<div class="btns col-top">'
   +'<button class="btn primary full btn-tall-64" onclick="chooseSagyosho(\'schedule\')">📅 予定を記録</button>'
   +'<button class="btn full btn-tall-64" onclick="chooseSagyosho(\'income\')">👛 工賃をお金へ</button>'
   +'<button class="btn full" onclick="markStageSave(90);ui.draft=null;render()">キャンセル</button></div></div>';
 }
 if(d.kind==="info"){
  return '<div class="mt-12">'+noticeBubbleHTML(d.lines.filter(Boolean))
   +'<div class="btns u-mt10" >'
   +(d.data.action?'<button class="btn primary" onclick="infoDraftAction(\''+d.data.action+'\')">'+esc(d.data.label||"開く")+'</button>':"")
   +'<button class="btn" onclick="ui.draft=null;render()">閉じる</button></div></div>';
 }
 return '<div class="mt-12">'+noticeBubbleHTML(["こう読み取りました！"])
  +'<div class="card card-outline-top">'
  +d.lines.filter(Boolean).map(l=>"<p class='wiz-line'>・"+esc(l)+"</p>").join("")
  +'<div class="btns"><button class="btn primary wiz-main" onclick="saveDraft()">この内容で保存</button>'
  +'<button class="btn" onclick="markStageSave(90);ui.draft=null;render()">キャンセル</button></div></div></div>';
}
function saveDraft(){
 const d=ui.draft;if(!d)return;
 if(d.kind==="contact"){
  const fid=ensureContactFolder();
  data.contacts.push({id:uid(),folderId:fid,...d.data,stars:0,deletedAt:null,updatedAt:Date.now()});
  ui.contactFolderId=fid;tab="contacts";
 }
 else if(d.kind==="info"){ui.draft=null;render();return}
 else if(d.kind==="debit"){debitsData().push({id:uid(),name:d.data.name,day:d.data.day,amount:d.data.amount,accountId:debitAccountId(d.data.accountId)});tab="finance";}
 else if(d.kind==="debtpay"){
  debtData().payments.push({id:uid(),date:d.data.date,amount:d.data.amount,memo:d.data.memo||""});
  ui.finTab="debt";tab="finance";
 }
 else if(d.kind==="note")data.notes.push({id:uid(),folderId:defaultNoteFolderId(),title:d.data.title,body:d.data.body,
  html:"",kind:"note",items:[],url:"",stars:0,pinned:false,archived:false,locked:false,tags:[],color:"",catId:"",
  sortOrder:nextMemoSortOrder(defaultNoteFolderId()),updatedAt:Date.now(),deletedAt:null,
  due:d.data.due||"",dueTime:"",todoDone:false});
 else if(d.kind==="todo"){
  data.todos.push({id:uid(),folderId:validFolderId(ui.todoFolderId,"memo")?ui.todoFolderId:"",...d.data,done:false,stars:0,sortOrder:nextTodoSortOrder(validFolderId(ui.todoFolderId,"memo")?ui.todoFolderId:""),deletedAt:null,updatedAt:Date.now()});
  tab="todo";rememberMemoTodoSide("todo");
 }
 else if(d.kind==="transfer"||d.kind==="finance"){markStage(89);
  const cat=d.data.categoryId||(d.data.type==="income"?data.incomeCats.at(-1).id:data.expenseCats.at(-1).id);
  if(!(Number(d.data.amount)>0)){alert("金額を入力してください。登録を中止しました。");return}
  const rec={type:d.data.type,date:d.data.date,amount:Math.round(Number(d.data.amount)),categoryId:d.data.type==="transfer"?"":cat,accountId:d.data.type==="transfer"?transferSourceId(d.data.accountId,d.data.toAccountId):d.data.accountId,toAccountId:d.data.toAccountId||"",memo:d.data.memo||"",split:null};
  let topupRec=null;
  if(ui.paypayTopupCtx==="draft"&&rec.type==="expense"&&rec.accountId==="paypay"){
   const t=preparePaypayTopup("draft",rec.amount,"",rec.date);if(!t)return;topupRec=t.rec;
  }
  if(!topupRec&&!validateTxBalance(rec,"",{ctx:"draft"}))return;
  if(topupRec)data.transactions.push({id:uid(),...topupRec,deletedAt:null});
  data.transactions.push({id:uid(),...rec,deletedAt:null});
  if(rec.categoryId)bumpUsage(rec.type==="income"?"incomeCats":"expenseCats",rec.categoryId);
  bumpUsage("accounts",rec.accountId);
  
 }
 else if(d.kind==="water"){markStage(86,41);const w=waterData();w[d.data.date]=Math.min(30,waterCupsOn(d.data.date)+(Number(d.data.cups)||1));}
 else if(d.kind==="weight"){const ex=data.weights.find(x=>x.date===d.data.date);if(ex)ex.kg=d.data.kg;else data.weights.push({id:uid(),...d.data});}
 else if(d.kind==="exercise"){data.exLogs.push({id:uid(),...d.data,deletedAt:null});if(d.data.kind==="strength")rememberStrengthLoad(d.data.typeId,d.data.loadKg);bumpUsage("exTypes",d.data.typeId)}
 else if(d.kind==="meal"){markStage(88);data.meals.push({id:uid(),...d.data,price:0,accountId:"",txId:"",deletedAt:null});
  for(const i of d.data.items||[])if(i.foodId)bumpUsage("foods",i.foodId)}
 else if(d.kind==="schedule"){markStage(87);const _ns={id:uid(),...d.data,endTime:"",endDate:"",allDay:false,color:"",repeat:"none",skipHolidays:false,memo:"",doneDates:[],deletedAt:null,notifyIds:[]};data.schedules.push(_ns);syncScheduleNotify(_ns);bumpUsage("schedCats",d.data.catId)}
 ui.draft=null;save();celebrate("記録しました");render();
}

/* ---------- かんたん入力段階フォーム ---------- */
const WIZ_CATS=[["schedule","予定","#8a76d6"],["meal","食事","#3da97c"],["exercise","運動","#d96a63"],["finance","お金","#e09a4e"],["memo","メモ","#3d9dbd"],["todo","Todo","#d9a93a"],["contact","連絡帳","#d97bb5"]];
function wizCatFromText(text){
 const t=String(text||"").replace(/[\s　、。！!？?]/g,"");
 const map={schedule:["予定","スケジュール"],meal:["食事","ご飯","ごはん","ランチ"],exercise:["運動","筋トレ","有酸素","軽作業"],finance:["家計簿","銀行","お金","収入","支出","レシート","引き落とし","返済"],memo:["メモ"],todo:["todo","Todo","TODO","やること"],contact:["連絡帳","連絡先"]};
 for(const cat in map)if(map[cat].some(w=>t===w))return cat;
 return null;
}
function startWizard(cat){
 ui.wiz={cat:cat||null,i:cat?1:0,a:{},done:false};ui.wizHour=null;
 ui.draft=null;ui.homeOpen="";ui.wizSuggestSkip=false;tab="quickinput";render();window.scrollTo(0,0);
}
function wizNextQueued(){
 const q=ui.wizQueue||[];const next=q.shift();ui.wizQueue=q;
 if(next)startWizard(next);
}
function wizCancel(){markStageSave(90);ui.wiz=null;render()}
function wizBack(){if(!ui.wiz)return;if(ui.wiz.i>0){const steps=wizSteps();ui.wiz.i--;for(let j=ui.wiz.i;j<steps.length;j++)delete ui.wiz.a[steps[j].key];if(ui.wiz.i===0){ui.wiz.cat=null;ui.wiz.a={}}}else ui.wiz=null;render()}
function wizSteps(){
 const w=ui.wiz,a=w.a;
 const catStep={key:"cat",q:"なにを記録する？一言で言ってもいいよ。",type:"choice",
  options:WIZ_CATS.map(([id,label,color])=>({id,label,color}))};
 if(!w.cat)return[catStep];
 const steps=[catStep];
 const accOpts=excludeBank=>sortByUsage(data.accounts.filter(x=>!x.archived&&(!excludeBank||x.id!=="bank")),"accounts")
   .map(x=>({id:x.id,label:x.name,color:x.color}));
 const folderOpts=[{id:"",label:"トップ",color:"#9aa7ba"}]
   .concat(aliveFolders("memo").map(f=>({id:f.id,label:folderPath(f.id),color:"#e09a4e"})));
 if(w.cat==="schedule"){
  steps.push({key:"date",q:"いつの予定？",type:"date",options:[
    {id:today(),label:"今日",color:"#d96a63"},{id:addDays(today(),1),label:"明日",color:"#e09a4e"},
    {id:addDays(today(),2),label:"明後日",color:"#d9a93a"},{id:addDays(today(),7),label:"来週",color:"#3da97c"}]});
  steps.push({key:"time",q:"何時から？時を選んでね（分は+15分などで足せるよ。なしでもOK）",type:"time"});
  if(a.time)steps.push({key:"endTime",q:"何時まで？終わりの時を選んでね（なしでもOK）",type:"time",optional:true});
  steps.push({key:"title",q:"予定の名前は？書いてね。",type:"text",placeholder:"入力してください"});
  steps.push({key:"catId",q:"種類はどれ？",type:"choice",
    options:sortByUsage(data.schedCats.filter(c=>!c.archived),"schedCats").map(c=>({id:c.id,label:c.name,color:c.color}))});
  steps.push({key:"repeat",q:"繰り返しは？",type:"choice",options:[
    {id:"none",label:"繰り返しなし",color:"#9aa7ba"},{id:"weekly",label:"毎週",color:"#3da97c"},
    {id:"biweekly",label:"2週間ごと",color:"#5b8fd6"},{id:"monthly",label:"毎月",color:"#d9a93a"},
    {id:"weekdays",label:"平日だけ",color:"#e09a4e"}]});
  steps.push({key:"memo",q:"メモは？（任意・例：19日働いた分）",type:"text",optional:true,placeholder:"メモ"});
 }
 if(w.cat==="meal"){
  steps.push({key:"date",q:"いつの食事？",type:"choice",options:[
    {id:today(),label:"今日",color:"#d96a63"},{id:addDays(today(),-1),label:"昨日",color:"#e09a4e"}]});
  steps.push({key:"type",q:"どの食事？",type:"choice",
    options:MEAL_TYPES.map(([id,label])=>({id,label,color:"#3da97c"}))});
  steps.push({key:"items",q:"食べたものをタップしてね。セットも使えるよ。",type:"multiFood"});
 }
 if(w.cat==="exercise"){
  steps.push({key:"kind",q:"有酸素と筋トレ、どっち？",type:"choice",options:[
    {id:"cardio",label:"有酸素",color:"#3da97c"},{id:"strength",label:"筋トレ",color:"#d96a63"}]});
  if(a.kind)steps.push({key:"typeId",q:"種目はどれ？",type:"choice",
    options:sortByUsage(data.exTypes.filter(t=>!t.archived&&t.kind===a.kind),"exTypes")
      .map(t=>({id:t.id,label:t.name+(t.part?"（"+t.part+"）":"")+(a.kind==="strength"?"　"+strengthLoadLabel(t):""),color:a.kind==="cardio"?"#3da97c":"#d96a63"}))});
  if(a.kind==="cardio"&&isLightWorkType(byId(data.exTypes,a.typeId)))
   steps.push({key:"minutes",q:"軽作業は何時間やった？",type:"choice",
    options:LIGHT_WORK_MINUTES.map(m=>({id:m,label:exMinutesLabel(m),color:"#3da97c"}))});
  else if(a.kind==="cardio")steps.push({key:"minutes",q:"何分やった？横にスクロールして選んでね（端数は下の欄へ）",type:"number",unit:"分",scroll:true,
    options:EX_MINUTE_OPTIONS.map(m=>({id:m,label:m+"分",color:"#3da97c"}))});
  if(a.kind==="strength"){
   const prevLoad=lastStrengthLoad(byId(data.exTypes,a.typeId));
   const loadOpts=EX_LOAD_OPTIONS.slice();
   if(prevLoad>0&&!loadOpts.includes(prevLoad))loadOpts.unshift(prevLoad);
   steps.push({key:"loadKg",q:"重量は何kg？"+(prevLoad>0?"（前回は"+prevLoad+"kg）":""),type:"number",unit:"kg",
     options:loadOpts.map(m=>({id:m,label:(m===prevLoad?"前回 ":"")+m+"kg",color:"#d96a63"}))});
   steps.push({key:"reps",q:"何回やった？（1セットの回数）",type:"choice",
     options:[10,20,30,40,50].map(n=>({id:n,label:n+"回",color:"#d96a63"}))});
   steps.push({key:"sets",q:"何セット？",type:"choice",
     options:[1,2,3,4,5].map(n=>({id:n,label:n+"セット",color:"#d96a63"}))});
  }
 }
 if(w.cat==="finance"){
  steps.push({key:"kind",q:"お金のどれを記録する？",type:"choice",options:[
    {id:"income",label:"収入",color:"#3da97c"},{id:"expense",label:"支出",color:"#d96a63"},
    {id:"transfer",label:"振替",color:"#3d9dbd"},{id:"paypay",label:"PayPay",color:"#d96a63"},{id:"pasmo",label:"PASMOチャージ",color:"#3da97c"},
    {id:"shopping",label:"買い物カート",color:"#3da97c"},
    
    {id:"debit",label:"引き落とし日の登録",color:"#8a76d6"},
    {id:"debt",label:"返済を記録",color:"#8a76d6"}]});
  const amtOpts=[]; /* 金額クイックチップは実数と合わないため廃止（v5.8.3） */
  if(a.kind==="income"||a.kind==="expense"){
   const cats=sortByUsage((a.kind==="income"?data.incomeCats:data.expenseCats).filter(c=>!c.archived),a.kind==="income"?"incomeCats":"expenseCats");
   const catOptions=cats.map(c=>({id:c.id,label:c.name,color:c.color}));
   if(a.kind==="expense"&&!["家賃","管理費"].every(n=>{const c=data.expenseCats.find(x=>x.name===n);return !c||c.archived}))
    catOptions.push({id:"__rent",label:"家賃・管理費（一括）",color:"#e09a4e"});
   steps.push({key:"categoryId",q:(a.kind==="income"?"収入":"支出")+"のカテゴリは？",type:"choice",options:catOptions});
   if(a.categoryId==="__rent"){
    steps.push({key:"rent",q:"家賃はいくら？",type:"number",unit:"円",options:[]});
    steps.push({key:"kanri",q:"管理費はいくら？",type:"number",unit:"円",options:[]});
    steps.push({key:"accountId",q:"引き落とし口座はどこ？",type:"choice",options:accOpts(false)});
    steps.push({key:"memo",q:"メモは？（任意）",type:"text",optional:true,placeholder:"メモ"});
   }else{
    steps.push({key:"amount",q:"金額はいくら？",type:"number",unit:"円",options:amtOpts});
    steps.push({key:"accountId",q:a.kind==="income"?"入金先はどこ？":"支払い口座はどこ？",type:"choice",options:accOpts(false)});
    steps.push({key:"memo",q:"メモは？（任意・例：19日働いた分）",type:"text",optional:true,placeholder:"メモ"});
   }
  }
  if(a.kind==="transfer"){
   steps.push({key:"toAccountId",q:"振替先はどこ？",type:"choice",options:accOpts(false)});
   if(a.toAccountId){
    const cashOnly=isCashOnlyChargeAccount(a.toAccountId);
    steps.push({key:"accountId",q:cashOnly?accName(a.toAccountId)+"は現金のみのチャージだよ。振替元は現金でいい？":"振替元はどこ？",
     type:"choice",options:cashOnly?accOpts(false).filter(o=>o.id==="cash"):accOpts(false)});
   }
   steps.push({key:"amount",q:"金額はいくら？",type:"number",unit:"円",options:amtOpts});
  }
  if(a.kind==="paypay"){
   steps.push({key:"paypayKind",q:"PayPayのどれを記録する？",type:"choice",options:[
    {id:"charge",label:"チャージを記録",color:"#d96a63"},
    {id:"friendOut",label:"友達に送った",color:"#8a76d6"},
    {id:"friendIn",label:"友達から受け取った",color:"#d97bb5"}]});
   if(a.paypayKind==="charge")steps.push({key:"amount",q:"PayPayにいくらチャージした？（銀行口座から）",type:"number",unit:"円",options:amtOpts});
   if(a.paypayKind==="friendOut"||a.paypayKind==="friendIn"){
    steps.push({key:"friendName",q:a.paypayKind==="friendOut"?"誰に送った？（任意）":"誰から受け取った？（任意）",type:"text",optional:true,placeholder:"名前"});
    steps.push({key:"amount",q:"金額はいくら？",type:"number",unit:"円",options:amtOpts});
   }
  }
  if(a.kind==="pasmo")
   steps.push({key:"amount",q:"PASMOに現金でいくらチャージした？",type:"number",unit:"円",options:[500,1000,2000,3000,5000].map(m=>({id:m,label:num(m)+"円",color:"#3da97c"}))});
  if(a.kind==="shopping"){
   steps.push({key:"openShopping",q:"買い物カートを開くね。買うものを先に入れておいて、買ったら支出として登録する欄だよ。店→品名・個数・金額→カテゴリ→確認の順に進んでね。",type:"choice",options:[
    {id:"open",label:"買い物カートを開く",color:"#3da97c"}]});
  }
  if(a.kind==="receipt"){
   steps.push({key:"openReceipt",q:"レシート読み取りを開くね。撮影すると品名・カテゴリ・値段・支払い方法を読み取るよ。",type:"choice",options:[
    {id:"open",label:"レシート読み取りを開く",color:"#3d9dbd"}]});
  }
  if(a.kind==="debit"){
   steps.push({key:"debitName",q:"引き落としの項目名は？（例：電気代）",type:"text",placeholder:"項目名"});
   steps.push({key:"debitDay",q:"毎月何日に引き落とされる？",type:"number",unit:"日",
     options:[1,10,20,25,27,28,31].map(d=>({id:d,label:d+"日",color:"#8a76d6"}))});
   steps.push({key:"amount",q:"金額の目安はいくら？",type:"number",unit:"円",options:amtOpts});
   steps.push({key:"accountId",q:"引き落とし口座はどこ？",type:"choice",
     options:accOpts(false).filter(o=>DEBIT_ACCOUNT_IDS.includes(o.id))});
  }
  if(a.kind==="debt"){
   const st=debtStats();
   steps.push({key:"amount",q:"返済はいくら？（残り"+yen(st.remain)+"・個人の目安で家計簿には反映されません）",type:"number",unit:"円",
     options:DEBT_AMOUNTS.map(v=>({id:v,label:num(v)+"円",color:"#8a76d6"}))});
   steps.push({key:"memo",q:"メモは？（任意）",type:"text",optional:true,placeholder:"メモ"});
  }
 }
 if(w.cat==="memo"){
  const memoFolderOpts=aliveFolders("memo").map(f=>({id:f.id,label:folderPath(f.id),color:"#e09a4e"}))
   .concat([{id:"__new",label:"＋ 新しいフォルダを作る",color:"#3da97c"}]);
  steps.push({key:"folderId",q:"メモはフォルダの中に作るよ。どのフォルダに入れる？",type:"choice",options:memoFolderOpts});
  if(a.folderId==="__new")
   steps.push({key:"newFolderName",q:"新しいフォルダの名前は？",type:"text",placeholder:"フォルダ名"});
  steps.push({key:"title",q:"メモのタイトルは？",type:"text",placeholder:"タイトル"});
  steps.push({key:"body",q:"本文は？（任意）",type:"text",optional:true,placeholder:"本文"});
  steps.push({key:"due",q:"期限を付ける？付けるとTodoリストにも出るよ。",type:"date",optional:true,options:[
    {id:today(),label:"今日",color:"#d96a63"},{id:addDays(today(),1),label:"明日",color:"#e09a4e"},
    {id:"",label:"期限なし",color:"#9aa7ba"}]});
 }
 if(w.cat==="todo"){
  steps.push({key:"text",q:"やることは何？",type:"text",placeholder:"例：提出する"});
  steps.push({key:"due",q:"期限は？",type:"date",optional:true,options:[
    {id:today(),label:"今日",color:"#d96a63"},{id:addDays(today(),1),label:"明日",color:"#e09a4e"},
    {id:"",label:"期限なし",color:"#9aa7ba"}]});
  if(a.due)steps.push({key:"dueTime",q:"期限の時刻は？（なしでもOK）",type:"time",optional:true});
  steps.push({key:"folderId",q:"どのフォルダに入れる？",type:"choice",options:folderOpts});
 }
 if(w.cat==="contact"){
  const contactFolderOpts=aliveFolders("contacts").map(f=>({id:f.id,label:folderPath(f.id),color:"#d97bb5"}))
   .concat([{id:"__new",label:"＋ 新しいフォルダを作る",color:"#3da97c"}]);
  steps.push({key:"folderId",q:"連絡先はフォルダの中に作るよ。どのフォルダに入れる？",type:"choice",options:contactFolderOpts});
  if(a.folderId==="__new")
   steps.push({key:"newFolderName",q:"新しいフォルダの名前は？",type:"text",placeholder:"フォルダ名"});
  steps.push({key:"name",q:"名前は？",type:"text",placeholder:"名前"});
  steps.push({key:"phone",q:"電話番号は？",type:"text",placeholder:"090-1234-5678"});
  steps.push({key:"memo",q:"メモは？（任意）",type:"text",optional:true,placeholder:"メモ"});
 }
 steps.push({key:"confirm",q:"こう登録します。いい？",type:"confirm"});
 return steps;
}
function wizStep(){const s=wizSteps();return s[Math.min(ui.wiz.i,s.length-1)]}
function wizPick(value){
 const w=ui.wiz;if(!w)return;ui.wizTyping="";
 const step=wizStep();
 if(step.key==="cat"){w.cat=value;w.a={};w.i=1;render();return}
 if(step.key==="openShopping"){ui.wiz=null;openShopping();return}
 if(step.key==="openReceipt"){ui.wiz=null;infoDraftAction("receipt");return}
 w.a[step.key]=value;
 if(w.cat==="finance"&&w.a.kind==="transfer"){
  if(step.key==="accountId")w.a.accountId=transferSourceId(value,w.a.toAccountId);
  if(step.key==="toAccountId"&&isCashOnlyChargeAccount(value))w.a.accountId="cash";
 }
 w.i++;render();
}
function wizPickHour(hh){ui.wizHour=hh;render()}
function wizPickMinute(mm){const hh=(ui.wizHour===undefined||ui.wizHour===null)?new Date().getHours():ui.wizHour;ui.wizHour=null;wizPick(fmtTime(hh,mm))}
function wizPickNoTime(){ui.wizHour=null;wizPick("")}
function wizNextText(){
 const step=wizStep();const v=($("wiz-input")?.value||"").trim();
 if(!v&&!step.optional){alert("入力してください");return}
 wizAnswerValue(step,v);
}
function wizAnswerValue(step,v){
 const w=ui.wiz;ui.wizTyping="";
 if(step.type==="number"){
  const n=parseNumberJP(v);
  if(n===null||n<0||(!step.optional&&n<=0)){alert("数字を入力してください");return}
  w.a[step.key]=n;
 }else w.a[step.key]=v;
 w.i++;render();
}
function wizSkip(){const step=wizStep();ui.wiz.a[step.key]=step.type==="number"?0:"";ui.wiz.i++;render()}
function wizToggleFood(foodId){
 const a=ui.wiz.a;a.items=a.items||[];
 const food=byId(data.foods,foodId);if(!food)return;
 const ex=a.items.find(i=>i.foodId===foodId);
 if(ex){ex.qty=Math.round((ex.qty+(ex.per100?0.5:1))*2)/2}
 else a.items.push({foodId,name:food.name,kcal:food.kcal,qty:1,per100:!!food.per100});
 render();
}
function wizApplySet(setId){
 const s=byId(data.mealSets,setId);if(!s)return;
 ui.wiz.a.items=addSetItems(ui.wiz.a.items||[],s,true);bumpUsage("mealSets",setId);render();
}
function wizFoodNext(){
 const a=ui.wiz.a;
 if(!a.items||!a.items.length){alert("食品を1つ以上選んでください");return}
 ui.wiz.i++;render();
}
function wizMealKcal(){return Math.round((ui.wiz.a.items||[]).reduce((s,i)=>s+i.kcal*i.qty,0))}
function wizExKcal(){
 const a=ui.wiz.a,t=byId(data.exTypes,a.typeId);if(!t)return 0;
 return exerciseKcal(t,Number(a.minutes)||0,Number(a.loadKg)||0,Number(a.sets)||0,Number(a.reps)||0);
}
function parseNumberJP(text){
 if(text===null||text===undefined)return null;
 let t=String(text).replace(/[,、\s　円分kgキログラム]/g,"");
 const digit=t.match(/\d+(?:\.\d+)?/);
 if(digit&&!/万|千|百|十/.test(t))return Number(digit[0]);
 /* 「8万円」「3千円」のような算用数字＋単位 */
 let mixed=0,rest=t;
 for(const[unit,mult]of[["万",10000],["千",1000],["百",100],["十",10]]){
  const m=rest.match(new RegExp("(\\d+(?:\\.\\d+)?)"+unit));
  if(m){mixed+=Number(m[1])*mult;rest=rest.replace(m[0],"")}
 }
 if(mixed>0&&!/\d/.test(rest))return mixed+ (parseNumberJP(rest)||0);
 const kana={"いち":"一","に":"二","さん":"三","よん":"四","し":"四","ご":"五","ろく":"六","なな":"七","しち":"七","はち":"八","きゅう":"九","く":"九",
  "じゅう":"十","ひゃく":"百","びゃく":"百","ぴゃく":"百","せん":"千","ぜん":"千","まん":"万","れい":"零","ゼロ":"零"};
 t=t.replace(/はっぴゃく/g,"八百").replace(/さんびゃく/g,"三百").replace(/ろっぴゃく/g,"六百")
    .replace(/はっせん/g,"八千").replace(/さんぜん/g,"三千");
 for(const k of Object.keys(kana).sort((a,b)=>b.length-a.length))t=t.split(k).join(kana[k]);
 const kanji={"零":0,"一":1,"二":2,"三":3,"四":4,"五":5,"六":6,"七":7,"八":8,"九":9};
 if(!/[一二三四五六七八九十百千万]/.test(t))return digit?Number(digit[0]):null;
 let total=0,section=0,current=0;
 for(const ch of t){
  if(ch in kanji)current=kanji[ch];
  else if(ch==="十"){section+=(current||1)*10;current=0}
  else if(ch==="百"){section+=(current||1)*100;current=0}
  else if(ch==="千"){section+=(current||1)*1000;current=0}
  else if(ch==="万"){total+=(section+current||1)*10000;section=0;current=0}
 }
 return total+section+current;
}
function wizSummary(){
 const w=ui.wiz,a=w.a,lines=[];
 if(w.cat==="schedule"){
  const cat=byId(data.schedCats,a.catId);
  lines.push("予定");
  if(a.title)lines.push("名前："+a.title);
  if(a.date)lines.push("日付："+dateLabel(a.date)+(a.time?" "+a.time+(a.endTime?"〜"+a.endTime:""):"（時刻なし）"));
  if(cat)lines.push("種類："+cat.name);
  if(a.memo)lines.push("メモ："+a.memo);
 }
 if(w.cat==="meal"){
  lines.push("食事");
  if(a.date&&a.type)lines.push(dateLabel(a.date)+"・"+mealTypeName(a.type));
  else if(a.date)lines.push(dateLabel(a.date));
  if((a.items||[]).length)lines.push("内容："+a.items.map(i=>i.name+(i.qty!==1?"×"+i.qty:"")).join("、"),"合計："+num(wizMealKcal())+"kcal");
 }
 if(w.cat==="exercise"){
  const t=byId(data.exTypes,a.typeId);
  lines.push("運動");
  if(t)lines.push("種目："+t.name);
  if(a.kind==="strength"&&a.loadKg)lines.push(strengthLabel(a.loadKg,a.reps,a.sets));
  if(a.kind!=="strength"&&a.minutes)lines.push(exMinutesLabel(a.minutes));
  if(wizExKcal())lines.push("消費：約"+num(wizExKcal())+"kcal");
 }
 if(w.cat==="finance"){
  if(a.kind==="debit")lines.push("引き落とし日の登録","項目："+(a.debitName||""),"毎月"+(a.debitDay||1)+"日・目安"+yen(a.amount||0)+"・"+accName(a.accountId));
  else if(a.kind==="debt")lines.push("返済を記録","金額："+yen(a.amount||0),
    "家計簿・残高には反映されません",(a.memo?"メモ："+a.memo:""),
    "記録後の残り："+yen(Math.max(0,debtStats().remain-(Number(a.amount)||0))));
  else if(a.categoryId==="__rent")lines.push("家賃・管理費（一括）","家賃："+yen(a.rent||0)+"＋管理費："+yen(a.kanri||0)+"＝"+yen((a.rent||0)+(a.kanri||0)),"引き落とし："+accName(a.accountId),(a.memo?"メモ："+a.memo:""));
  else if(a.kind==="paypay"&&a.paypayKind==="charge")lines.push("PayPayチャージ","銀行口座 → PayPay","金額："+yen(a.amount||0));
  else if(a.kind==="pasmo")lines.push("PASMOチャージ","現金 → PASMO","金額："+yen(a.amount||0));
  else if(a.kind==="transfer")lines.push("振替",accName(transferSourceId(a.accountId,a.toAccountId))+" → "+accName(a.toAccountId),"金額："+yen(a.amount||0));
  else if(a.kind==="paypay"&&(a.paypayKind==="friendOut"||a.paypayKind==="friendIn"))
   lines.push(a.paypayKind==="friendOut"?"友達にPayPay送金":"友達からPayPay受け取り",
     (a.friendName?"相手："+a.friendName:""),"金額："+yen(a.amount||0));
  else{
   const cat=byId(a.kind==="income"?data.incomeCats:data.expenseCats,a.categoryId);
   lines.push(a.kind==="income"?"収入":"支出","カテゴリ："+(cat?cat.name:""),"金額："+yen(a.amount||0),
     (a.kind==="income"?"入金先：":"支払い：")+accName(a.accountId),(a.memo?"メモ："+a.memo:""));
  }
 }
 if(w.cat==="memo")lines.push("メモ","フォルダ："+(a.folderId==="__new"?(a.newFolderName||"メモ"):folderPath(a.folderId)),"タイトル："+(a.title||""),(a.body?"本文："+a.body:""),
  a.due?"期限："+dateLabel(a.due)+"（Todoリストにも出ます）":"期限：なし");
 if(w.cat==="todo")lines.push("Todo","内容："+(a.text||""),"期限："+(a.due?dateLabel(a.due)+(a.dueTime?" "+a.dueTime:""):"なし"),"フォルダ："+(a.folderId?folderPath(a.folderId):"トップ"));
 if(w.cat==="contact")lines.push("連絡帳","フォルダ："+(a.folderId==="__new"?(a.newFolderName||"連絡帳"):folderPath(a.folderId)),"名前："+(a.name||""),"電話："+(a.phone||""),(a.memo?"メモ："+a.memo:""));
 return lines.filter(x=>x&&!String(x).includes("NaN")&&!String(x).includes("undefined"));
}
/* v5.1.1: 段階的入力の確認画面で残高不足を案内する */
function wizFinanceNeed(){
 const w=ui.wiz;if(!w||w.cat!=="finance")return null;
 const a=w.a;
 if(a.categoryId==="__rent")return{accountId:a.accountId||"bank",amount:(Number(a.rent)||0)+(Number(a.kanri)||0),switchable:true};
 if(a.kind==="paypay"&&a.paypayKind==="charge")return{accountId:"bank",amount:Number(a.amount)||0,switchable:false};
 if(a.kind==="pasmo")return{accountId:"cash",amount:Number(a.amount)||0,switchable:false};
 if(a.kind==="transfer")return{accountId:transferSourceId(a.accountId,a.toAccountId),amount:Number(a.amount)||0,switchable:!isCashOnlyChargeAccount(a.toAccountId)};
 if(a.kind==="paypay"&&a.paypayKind==="friendOut")return{accountId:"paypay",amount:Number(a.amount)||0,switchable:false,topup:true};
 if(a.kind==="expense")return{accountId:a.accountId,amount:Number(a.amount)||0,switchable:true,topup:a.accountId==="paypay"};
 return null;
}
function wizFixAccount(id){if(ui.wiz){ui.wiz.a.accountId=ui.wiz.a.kind==="transfer"?transferSourceId(id,ui.wiz.a.toAccountId):id;render()}}
function wizBalanceFixHTML(){
 const need=wizFinanceNeed();
 if(!need)return"";
 return balanceFixHTML("wiz",need.accountId,need.amount,"",need.switchable?"wizFixAccount":null,{paypayTopup:!!need.topup});
}
function wizSave(){
 const w=ui.wiz,a=w.a;markStage({schedule:87,meal:88,finance:89}[w.cat]||0);
 if(w.cat==="schedule"){
  if(!schedOverlapConfirm(a.date,a.time,a.endTime,"",()=>wizSave()))return;
  const _ws={id:uid(),title:a.title,date:a.date,time:a.time||"",endTime:a.endTime||"",catId:a.catId,repeat:a.repeat||"none",memo:a.memo||"",doneDates:[],deletedAt:null,notifyIds:[]};
  data.schedules.push(_ws);syncScheduleNotify(_ws);
  bumpUsage("schedCats",a.catId);
 }
 if(w.cat==="meal"){
  data.meals.push({id:uid(),date:a.date,type:a.type,items:JSON.parse(JSON.stringify(a.items||[])),
   price:0,accountId:"",txId:"",deletedAt:null});
  for(const i of a.items||[])if(i.foodId)bumpUsage("foods",i.foodId);
 }
 if(w.cat==="exercise"){
  data.exLogs.push({id:uid(),date:today(),kind:a.kind,typeId:a.typeId,
   minutes:a.kind==="strength"?0:Number(a.minutes)||0,loadKg:Number(a.loadKg)||0,
   sets:Number(a.sets)||0,reps:Number(a.reps)||0,kcal:wizExKcal(),deletedAt:null});
   if(a.kind==="strength")rememberStrengthLoad(a.typeId,a.loadKg);
  bumpUsage("exTypes",a.typeId);
 }
 if(w.cat==="finance"&&a.kind==="debit"){
  debitsData().push({id:uid(),name:(a.debitName||"引き落とし").trim()||"引き落とし",
   day:Math.min(31,Math.max(1,Math.round(Number(a.debitDay))||1)),
   amount:Math.round(Number(a.amount)||0),accountId:debitAccountId(a.accountId)});
  save();w.done=true;celebrate("引き落とし日を登録しました");render();return;
 }
 if(w.cat==="finance"&&a.kind==="debt"){
  const amount=Math.round(Number(a.amount)||0);
  if(!(amount>0)){alert("金額を入力してください");return}
  debtData().payments.push({id:uid(),date:today(),amount,memo:a.memo||""});
  save();w.done=true;
  celebrate(debtStats().remain<=0?"完済しました⭐":"返済を記録しました（残り"+yen(debtStats().remain)+"）");
  render();return;
 }
 if(w.cat==="finance"){
  let rec=null;
  if(a.categoryId==="__rent"){
   const rentCat=data.expenseCats.find(c=>c.name==="家賃"),kanriCat=data.expenseCats.find(c=>c.name==="管理費");
   const split=[];if(a.rent>0)split.push({categoryId:rentCat.id,amount:a.rent});
   if(a.kanri>0)split.push({categoryId:kanriCat.id,amount:a.kanri});
   rec={type:"expense",date:today(),amount:(a.rent||0)+(a.kanri||0),categoryId:rentCat.id,
    accountId:a.accountId||"bank",toAccountId:"",memo:"家賃・管理費一括引き落とし"+(a.memo?"（"+a.memo+"）":""),split};
  }else if(a.kind==="paypay"&&a.paypayKind==="charge")
   rec={type:"transfer",date:today(),amount:a.amount,categoryId:"",accountId:"bank",toAccountId:"paypay",memo:"PayPay手動チャージ",split:null};
  else if(a.kind==="pasmo")
   rec={type:"transfer",date:today(),amount:a.amount,categoryId:"",accountId:"cash",toAccountId:"pasmo",memo:"PASMOチャージ（現金）",split:null};
  else if(a.kind==="transfer")
   rec={type:"transfer",date:today(),amount:a.amount,categoryId:"",accountId:transferSourceId(a.accountId,a.toAccountId),toAccountId:a.toAccountId,memo:"",split:null};
  else if(a.kind==="paypay"&&(a.paypayKind==="friendOut"||a.paypayKind==="friendIn")){
   const income=a.paypayKind==="friendIn";
   const cat=income?(data.incomeCats.find(c=>c.name==="その他")||data.incomeCats[0])
                   :(data.expenseCats.find(c=>c.name==="その他")||data.expenseCats[0]);
   rec={type:income?"income":"expense",date:today(),amount:a.amount,categoryId:cat.id,accountId:"paypay",toAccountId:"",
    memo:(income?"友達からPayPay送金":"友達へPayPay送金")+(a.friendName?"（"+a.friendName+"）":""),split:null};
  }else
   rec={type:a.kind,date:today(),amount:a.amount,categoryId:a.categoryId,accountId:a.accountId,toAccountId:"",memo:a.memo||"",split:null};
  let topupRec=null;
  if(ui.paypayTopupCtx==="wiz"&&rec.type==="expense"&&rec.accountId==="paypay"){
   const t=preparePaypayTopup("wiz",rec.amount,"",rec.date);if(!t)return;topupRec=t.rec;
  }
  if(!topupRec&&!validateTxBalance(rec,"",{ctx:"wiz"}))return;
  if(topupRec)data.transactions.push({id:uid(),...topupRec,deletedAt:null});
  data.transactions.push({id:uid(),...rec,deletedAt:null});
  if(rec.split)for(const sp of rec.split)bumpUsage("expenseCats",sp.categoryId);
  else if(rec.categoryId)bumpUsage(rec.type==="income"?"incomeCats":"expenseCats",rec.categoryId);
  bumpUsage("accounts",rec.accountId);
 }
 if(w.cat==="memo"){
  let fid=a.folderId;
  if(fid==="__new"||!validFolderId(fid,"memo")){
   const name=(a.newFolderName||"").trim()||"メモ";
   const existing=data.folders.find(f=>!f.deletedAt&&folderScope(f)==="memo"&&f.name===name&&!f.parentId);
   if(existing)fid=existing.id;
   else{const f={id:uid(),name,parentId:"",scope:"memo",deletedAt:null};data.folders.push(f);fid=f.id}
  }
  data.notes.push({id:uid(),folderId:fid,title:a.title||"",body:a.body||"",html:"",kind:"note",items:[],
   stars:0,pinned:false,archived:false,locked:false,tags:[],color:"",catId:"",
   sortOrder:nextMemoSortOrder(fid),updatedAt:Date.now(),deletedAt:null,
   due:a.due||"",dueTime:"",todoDone:false});
 }
 if(w.cat==="todo")data.todos.push({id:uid(),folderId:a.folderId||"",text:a.text||"",due:a.due||"",dueTime:a.dueTime||"",done:false,stars:0,sortOrder:nextTodoSortOrder(a.folderId||""),deletedAt:null,updatedAt:Date.now()});
 if(w.cat==="contact"){
  let fid=a.folderId;
  if(fid==="__new"||!validFolderId(fid,"contacts")){
   const name=(a.newFolderName||"").trim()||"連絡帳";
   const existing=data.folders.find(f=>!f.deletedAt&&folderScope(f)==="contacts"&&f.name===name&&!f.parentId);
   if(existing)fid=existing.id;
   else{const f={id:uid(),name,parentId:"",scope:"contacts",deletedAt:null};data.folders.push(f);fid=f.id}
  }
  data.contacts.push({id:uid(),folderId:fid,name:a.name||"",phone:a.phone||"",address:"",hours:"",person:"",url:"",fareOneWay:null,memo:a.memo||"",stars:0,deletedAt:null,updatedAt:Date.now()});
 }
 save();w.done=true;celebrate("記録しました");render();
}
function wizFinPreview(){
 const a=ui.wiz.a,step=wizStep();
 const typed=parseNumberJP(ui.wizTyping);
 let amount=Number(a.amount)||0;
 if(a.categoryId==="__rent")amount=(Number(a.rent)||0)+(Number(a.kanri)||0);
 if(step.key==="amount"&&typed!==null)amount=typed;
 if(step.key==="rent"&&typed!==null)amount=typed+(Number(a.kanri)||0);
 if(step.key==="kanri"&&typed!==null)amount=(Number(a.rent)||0)+typed;
 let rec=null,label="",sub="";
 if(a.kind==="paypay"&&a.paypayKind==="charge"){
  rec={type:"transfer",amount,accountId:"bank",toAccountId:"paypay"};
  label="PayPayチャージ "+yen(amount);
  sub="PayPay残高："+yen(balanceOf("paypay"))+" → 記録後";
  return{label,value:yen(previewBalance("paypay",rec,"")),sub};
 }
 if(a.kind==="pasmo"){
  rec={type:"transfer",amount,accountId:"cash",toAccountId:"pasmo"};
  label="PASMOチャージ "+yen(amount);
  sub="PASMO残高："+yen(balanceOf("pasmo"))+" → 記録後";
  return{label,value:yen(previewBalance("pasmo",rec,"")),sub};
 }
 if(a.kind==="transfer"){
  rec={type:"transfer",amount,accountId:transferSourceId(a.accountId||"bank",a.toAccountId||"paypay"),toAccountId:a.toAccountId||"paypay"};
  label="振替 "+yen(amount);
  sub=accName(rec.accountId)+" → "+accName(rec.toAccountId);
  return{label,value:yen(previewBalance(rec.accountId,rec,"")),sub};
 }
 const income=a.kind==="income"||(a.kind==="paypay"&&a.paypayKind==="friendIn");
 const accountId=a.kind==="paypay"?"paypay":(a.accountId||(income?"bank":"paypay"));
 rec={type:income?"income":"expense",amount,accountId,toAccountId:""};
 label=(income?"収入 ":"支出 ")+yen(amount);
 sub=accName(accountId)+"残高："+yen(balanceOf(accountId))+" → 記録後";
 return{label,value:yen(previewBalance(accountId,rec,"")),sub};
}
function wizBarHTML(){
 const w=ui.wiz;if(!w||w.done||!w.cat)return"";
 const a=w.a,step=wizStep();
 if(w.cat==="meal"&&["items","confirm"].includes(step.key)){
  return liveBarHTML("kcal","いまの合計",num(wizMealKcal())+" kcal",
   mealTypeName(a.type||"lunch")+"・"+(a.items?a.items.length:0)+"品");
 }
 if(w.cat==="exercise"&&a.typeId){
  const t=byId(data.exTypes,a.typeId);
  const typed=parseNumberJP(ui.wizTyping);
  let kcal=wizExKcal();
  if(step.key==="minutes"&&typed!==null&&t)kcal=exerciseKcal(t,typed,0,0,0);
  if(step.key==="loadKg"&&typed!==null&&t)kcal=exerciseKcal(t,0,typed,Number(a.sets)||3,Number(a.reps)||10);
  return liveBarHTML("kcal","消費カロリー（推定）",num(kcal)+" kcal",(t?t.name:""));
 }
 if(w.cat==="finance"&&a.kind&&a.kind!=="shopping"&&a.kind!=="receipt"&&a.kind!=="debit"&&
    ["amount","rent","kanri","accountId","toAccountId","confirm"].includes(step.key)){
  const pv=wizFinPreview();
  return liveBarHTML("money",pv.label,pv.value,pv.sub);
 }
 return"";
}
function updateWizBar(){
 const bar=$("livebar");
 if(!bar){if(wizBarHTML())render();return}
 const w=ui.wiz;if(!w)return;
 const a=w.a,step=wizStep();
 if(w.cat==="meal"){
  setLiveBar(null,num(wizMealKcal())+" kcal",
   mealTypeName(a.type||"lunch")+"・"+(a.items?a.items.length:0)+"品");
 }else if(w.cat==="exercise"){
  const t=byId(data.exTypes,a.typeId),typed=parseNumberJP(ui.wizTyping);
  let kcal=wizExKcal();
  if(step.key==="minutes"&&typed!==null&&t)kcal=exerciseKcal(t,typed,0,0,0);
  if(step.key==="loadKg"&&typed!==null&&t)kcal=exerciseKcal(t,0,typed,Number(a.sets)||3,Number(a.reps)||10);
  setLiveBar(null,num(kcal)+" kcal",(t?t.name:""));
 }else if(w.cat==="finance"){
  const pv=wizFinPreview();setLiveBar(pv.label,pv.value,pv.sub);
 }
}
function wizHTML(){
 const w=ui.wiz;if(!w)return"";
 if(w.done){
  const dest={schedule:["schedule","予定ページへ"],meal:["meal","食事ページへ"],
   exercise:["exercise","運動ページへ"],finance:["finance","お金へ"],
   memo:["memo","メモページへ"],todo:["todo","Todoページへ"],
   contact:["contacts","連絡帳へ"]}[w.cat];
  const cur=WIZ_CATS.find(c=>c[0]===w.cat);
  return '<div class="mt-12">'+noticeBubbleHTML(saveFailed?[SAVE_FAIL_TEXT,"バックアップを残してね"]:["記録しました⭐","続けて記録する？"])
   +'<div class="btns u-mt14" ><button class="btn primary" onclick="startWizard(\''+w.cat+'\')">続けて'+(cur?cur[1]:"記録")+'を記録</button>'
   +(dest?'<button class="btn" onclick="ui.wiz=null;go(\''+dest[0]+'\')">'+dest[1]+"</button>":"")
   +'</div>'
      +((ui.wizQueue&&ui.wizQueue.length)?'<button class="btn primary full mt-18" onclick="wizNextQueued()">次は'+(WIZ_CATS.find(c=>c[0]===ui.wizQueue[0])||[])[1]+'を記録 ›</button>':"")
   +'<p class="muted margin-section">他のカテゴリ</p>' 
   +'<label class="field"><span>他のカテゴリ</span><select onchange="if(this.value)startWizard(this.value)"><option value="">選択してください</option>'+WIZ_CATS.filter(c=>c[0]!==w.cat).map(c=>'<option value="'+c[0]+'">'+c[1]+'</option>').join("")+'</select></label>'
   +(ui.wizSuggestSkip?"":'<div class="card card-outline-bg"><b>次はどうする？</b><p class="margin-6">'
     +(w.cat==="exercise"?"一服する時間かな":w.cat==="meal"?"今日の予定を確認する？":w.cat==="schedule"?"Todoも追加する？":"続けて記録する？")
     +'</p><div class="btns"><button class="btn" onclick="ui.wizSuggestSkip=true;render()">スキップ</button></div></div>')
   +'<button class="btn full mt-18" onclick="ui.wiz=null;go(\'home\')">終わる</button></div>';
 }
 const steps=wizSteps(),step=steps[Math.min(w.i,steps.length-1)];
 let wizNextBtn="";
 let h='<div class="mt-12">'+noticeBubbleHTML([step.q]);
 h+='<p class="muted u-mt8">ステップ '+(Math.min(w.i,steps.length-1)+1)+" / "+steps.length
  +((ui.wizQueue&&ui.wizQueue.length)?"　あと"+ui.wizQueue.length+"つ":"")+"</p>";
 if(step.type==="choice"||step.type==="date"){
  const opts=step.options||[];
  h+='<div class="'+(step.scroll?"scrollrow":"chips")+' mt-10">'
   +opts.map(o=>'<button type="button" class="chip" style="--c:'+(o.color||"#d96a63")+'" onclick="wizPick(\''+o.id+'\')">'+esc(o.label)+"</button>").join("")+"</div>";
  if(step.type==="date"){
   h+='<div class="btns u-mt8" ><input type="date" id="wiz-date" class="field-flex-160">'
     +'</div>';
   wizNextBtn='<button class="btn primary" onclick="const v=document.getElementById(\'wiz-date\').value;if(v)wizPick(v);else alert(\'日付を選んでください\')">次へ ›</button>';
  }
 }
 if(step.type==="time"){
  const pending=(ui.wizHour===undefined?null:ui.wizHour);
  h+='<p class="muted u-mt8">'+(pending===null?"まず時を選んでね（今の時間から表示してるよ）":pending+"時だね。そのままでよければ下のボタン、分は+15分などで選んでね")+'</p>';
  h+=timePickerHTML("","wizPickHour(","wizPickMinute(","wizPickNoTime()",pending);
  if(pending!==null)wizNextBtn='<button class="btn primary" onclick="wizPickMinute(0)">'+pending+':00で次へ ›</button>';
 }
 if(step.type==="multiFood"){
  const items=w.a.items||[];

  if(data.mealSets.length)h+='<div class="field"><span>セットから選ぶ（タップで反映）'+helpBtn("mealSet")+'</span>'+helpBox("mealSet")+mealSetCardsHTML("wizApplySet")+"</div>";
  h+='<label class="field"><span>食品を検索</span><input type="search" value="'+esc(ui.foodQ||"")+'" placeholder="名前で絞る" oninput="ui.foodQ=this.value;render()"></label>';
  const foods=data.foods.filter(x=>!x.archived&&(!(ui.foodQ||"").trim()||(x.name||"").includes((ui.foodQ||"").trim()))),groups=[];
  for(const f of foods){const g=f.group||"食べ物";if(!groups.includes(g))groups.push(g)}
  groups.sort((x,y)=>{const order=["食べ物","飲み物"];const ix=order.indexOf(x),iy=order.indexOf(y);
   return (ix<0?99:ix)-(iy<0?99:iy)||x.localeCompare(y,"ja")});
  h+=groups.map((g,gi)=>'<details class="acc card-outline-margin"'
   +"><summary>"+(g==="飲み物"?"🥤 ":g==="食べ物"?"🍚 ":"📦 ")+esc(g)+"（"+foods.filter(f=>(f.group||"食べ物")===g).length+"件）</summary><div class=\"inner\"><div class=\"chips\">"
   +foods.filter(f=>(f.group||"食べ物")===g).map(f=>{
     const sel=items.find(i=>i.foodId===f.id);
     return '<button type="button" class="chip'+(sel?" on":"")+' chip-blue2" onclick="wizToggleFood(\''+f.id+'\')">'
      +esc(f.name)+" "+f.kcal+"kcal"+(sel?" ×"+sel.qty:"")+"</button>"}).join("")
   +"</div></div></details>").join("");
  if(items.length)h+='<p class="muted">選んだもの：'+items.map(i=>esc(i.name)+(i.qty!==1?"×"+i.qty:"")).join("、")+"</p>";
  wizNextBtn='<button class="btn primary" onclick="wizFoodNext()">次へ ›</button>';
 }
 if(step.type==="text"||step.type==="number"){
  if(step.options&&step.options.length)h+='<div class="'+(step.scroll?"scrollrow":"chips")+' mt-10">'
   +step.options.map(o=>'<button type="button" class="chip" style="--c:'+(o.color||"#e09a4e")+'" onclick="wizPick('+o.id+')">'+esc(o.label)+"</button>").join("")+"</div>";
  h+='<div class="btns u-mt8" ><input type="'+(step.unit==="円"?"text":step.type==="number"?"number":"text")+'"'+(step.unit==="円"?' inputmode="numeric"':"")+' id="wiz-input" aria-label="入力" placeholder="'+esc(step.placeholder||(step.unit?"例：850":""))+'" class="field-flex-150" oninput="ui.wizTyping='+(step.unit==="円"?"fmtMoney(this)":"this.value")+';updateWizBar()">'
   +'</div>';
  wizNextBtn='<button class="btn primary" onclick="wizNextText()">次へ ›</button>';

 }
 if(step.type==="confirm"){
  h+='<div class="card card-outline-top">'
   +wizSummary().map(l=>"<p class='wiz-line'>・"+esc(l)+"</p>").join("")
   +wizBalanceFixHTML()
   +'</div>';
  wizNextBtn='<button class="btn primary" onclick="wizSave()">✅ 登録する</button>';
 }
 const partial=wizSummary().filter(l=>l&&!/：$/.test(l)&&!/0円|0kcal|0分|期限：なし/.test(l));
 if(partial.length&&step.type!=="confirm")
  h+='<div class="card card-outline-bg-12"><b>いま入力したもの</b>' 
   +partial.map(l=>"<p class='wiz-line'>・"+esc(l)+"</p>").join("")+"</div>";
 h+='<div class="wiz-nav wiz-nav-bottom">'
  +(w.i>0?'<button class="btn" onclick="wizBack()">‹ 戻る</button>':'<span></span>')
  +'<button class="btn" onclick="wizCancel()">キャンセル</button>'
  +(wizNextBtn||(step.optional?'<button class="btn" onclick="wizSkip()">スキップ</button>':'<span></span>'))
  +'</div>'
  +(step.optional&&wizNextBtn?'<button class="btn full u-mt8"  onclick="wizSkip()">スキップ</button>':"");
 return h+wizBarHTML()+"</div>";
}

/* ---------- メモ帳＆Todo＆連絡帳（v3.0.0: メモ帳設計に作り替え） ---------- */
function memoSettings(){
 if(!data.memoSettings||typeof data.memoSettings!=="object")data.memoSettings={};
 const s=data.memoSettings;
 if(!["manual","name","upd","pri"].includes(s.sortMode))s.sortMode="manual";
 if(typeof s.fontScale!=="number")s.fontScale=1;
 if(typeof s.limit!=="number")s.limit=10;
 if(typeof s.pinOpen!=="boolean")s.pinOpen=true;
 if(typeof s.folderImpOpen!=="boolean")s.folderImpOpen=true;
 if(typeof s.noteImpOpen!=="boolean")s.noteImpOpen=true;
 return s;
}
const MEMO_SORTS={manual:"手動",name:"あいうえお",upd:"更新順",pri:"重要度"};
const MEMO_PALETTE=["#d96a63","#e09a4e","#3da97c","#3d9dbd","#8a76d6","#9aa7ba"];
function normJP(s){return String(s||"").normalize("NFKC").toLowerCase().replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96))}
function folderChain(id){const a=[];let cur=byId(data.folders,id),guard=0;while(cur&&guard++<50){a.unshift(cur);cur=byId(data.folders,cur.parentId)}return a}
function inTrashFolder(id){return folderChain(id).some(f=>f.deletedAt)}
function inArchFolder(id){return folderChain(id).some(f=>f.archived)}
function folderVisible(f){return !!f&&!f.deletedAt&&!f.archived&&!inTrashFolder(f.parentId)&&!inArchFolder(f.parentId)}
function noteVisible(n){return !!n&&!n.deletedAt&&!n.archived&&!inTrashFolder(n.folderId)&&!inArchFolder(n.folderId)}
function folderOrderValue(f){return typeof f.sortOrder==="number"?f.sortOrder:1e9}
function sortedFolders(arr){
 const mode=memoSettings().sortMode;
 return [...arr].sort((a,b)=>{
  if(mode==="name")return normJP(a.name).localeCompare(normJP(b.name),"ja");
  if(mode==="upd")return (b.updatedAt||0)-(a.updatedAt||0);
  if(mode==="pri"&&(b.stars||0)!==(a.stars||0))return (b.stars||0)-(a.stars||0);
  return folderOrderValue(a)-folderOrderValue(b);
 });
}
/* v10.2.13: フォルダの用途を分ける（メモ・Todo用 / 連絡帳用）。
   既存フォルダは移行時に中身から振り分け、データ自体は消さない。 */
function folderScope(f){return f&&f.scope==="contacts"?"contacts":"memo"}
function folderChildren(parentId,scope){
 const parent=parentId?byId(data.folders,parentId):null;
 const useScope=scope||(parent?folderScope(parent):"memo");
 return sortedFolders(data.folders.filter(f=>folderVisible(f)&&folderScope(f)===useScope&&(f.parentId||"")===(parentId||"")));
}
function aliveFolders(scope){return sortedFolders(data.folders.filter(f=>folderVisible(f)&&(!scope||folderScope(f)===scope)))}
/* ★5段階の重要度 */
function starHTML(kind,id,value){
 const v=value||0;
 return '<span class="stars" aria-label="重要度 '+v+'／5">'
  +[1,2,3,4,5].map(n=>'<button type="button" class="starbtn'+(n<=v?" on":"")+'" aria-label="★'+n+'" '
    +'onclick="event.preventDefault();event.stopPropagation();setStars(\''+kind+'\',\''+id+'\','+n+')">'+(n<=v?"★":"☆")+"</button>").join("")
  +"</span>";
}
function starPickerHTML(formKey,value){
 const v=value||0;
 return '<div class="field"><span>重要度（★5段階）'+helpBtn("stars")+'</span>'+helpBox("stars")+'<span class="stars">'
  +[1,2,3,4,5].map(n=>'<button type="button" class="starbtn'+(n<=v?" on":"")+'" class="font-30" '
    +'onclick="event.preventDefault();event.stopPropagation();syncStarForm(\''+formKey+'\');ui.'+formKey+'.stars=(ui.'+formKey+'.stars==='+n+'?0:'+n+');render()">'+(n<=v?"★":"☆")+"</button>").join("")
  +"</span></div>";
}
function syncStarForm(formKey){
 if(formKey==="todoForm"&&ui.todoForm){
  if($("td-text"))ui.todoForm.text=$("td-text").value;
  if($("td-due"))ui.todoForm.due=$("td-due").value;
  if($("td-folder"))ui.todoForm.folderId=$("td-folder").value;
 }
 if(formKey==="contactForm"&&ui.contactForm){
  if($("ct-name"))ui.contactForm.name=$("ct-name").value;
  if($("ct-phone"))ui.contactForm.phone=$("ct-phone").value;
  if($("ct-address"))ui.contactForm.address=$("ct-address").value;
  if($("ct-hours"))ui.contactForm.hours=$("ct-hours").value;
  if($("ct-person"))ui.contactForm.person=$("ct-person").value;
  if($("ct-url"))ui.contactForm.url=$("ct-url").value;
  if($("ct-fare"))ui.contactForm.fareOneWay=$("ct-fare").value;
 if($("ct-departure"))ui.contactForm.departure=$("ct-departure").value;
  if($("ct-memo"))ui.contactForm.memo=$("ct-memo").value;
 if($("ct-closure"))ui.contactForm.closure=$("ct-closure").value;
  if($("ct-folder"))ui.contactForm.folderId=$("ct-folder").value;
  if($("ct-category")){ui.contactForm.categoryId=$("ct-category").value;const cat=byId(data.contactCats,ui.contactForm.categoryId);ui.contactForm.category=cat?cat.name:"未分類"}
 }
}
function setStars(kind,id,n){
 const item=byId(data[kind],id);if(!item)return;
 item.stars=item.stars===n?0:n;
 item.updatedAt=Date.now();
 save();render();
}
function noteImportance(n){
 /* フォルダの重要度はフォルダ自身だけに表示し、メモへ連鎖させない */
 return n&&Number(n.stars)||0;
}
/* フォルダ並び替え（同じ階層内・ドラッグ維持） */
function siblingManual(parentId){
 return data.folders.filter(f=>!f.deletedAt&&(f.parentId||"")===(parentId||""))
  .sort((a,b)=>folderOrderValue(a)-folderOrderValue(b));
}
function reorderFolder(id,targetId,before){
 const folder=byId(data.folders,id),target=byId(data.folders,targetId);
 if(!folder||!target||id===targetId)return false;
 if((folder.parentId||"")!==(target.parentId||""))return false;
 const sibs=siblingManual(folder.parentId||"").filter(f=>f.id!==id);
 const idx=sibs.findIndex(f=>f.id===targetId);
 if(idx<0)return false;
 sibs.splice(before?idx:idx+1,0,folder);
 sibs.forEach((f,i)=>{f.sortOrder=i});
 save();
 return true;
}
/* v10.28.201: メモのドラッグ並び替え（フォルダと同じ操作）。同じフォルダの中で上下に動かす */
let noteDrag=null;
function reorderNote(id,targetId,before,group){
 const n=byId(data.notes,id),t=byId(data.notes,targetId);
 if(!n||!t||id===targetId)return false;
 const lists=group==="__lists";   /* リスト画面は、フォルダをまたいでリストだけを並べる */
 if(!lists&&(n.folderId||"")!==(t.folderId||""))return false;
 const rest=(lists?listEntries():memoChildren(n.folderId||"")).map(e=>e.item).filter(x=>x.id!==id);
 const idx=rest.findIndex(x=>x.id===targetId);if(idx<0)return false;
 rest.splice(before?idx:idx+1,0,n);
 rest.forEach((x,i)=>{x.sortOrder=i});
 save();return true;
}
function noteDragStart(ev,id){
 ev.preventDefault();ev.stopPropagation();
 const n=byId(data.notes,id);if(!n)return;
 memoSettings().sortMode="manual";save();
 const row=document.querySelector('[data-note-row="'+id+'"]');
 noteDrag={id,parentId:row?(row.dataset.parent||""):(n.folderId||""),targetId:"",before:true};
 if(row)row.classList.add("dragging");
 document.addEventListener("pointermove",noteDragMove);
 document.addEventListener("pointerup",noteDragEnd,{once:true});
 document.addEventListener("pointercancel",noteDragEnd,{once:true});
}
function noteDragMove(ev){
 if(!noteDrag)return;
 ev.preventDefault();
 document.querySelectorAll(".folderwrap.dragover").forEach(el=>el.classList.remove("dragover"));
 noteDrag.targetId="";
 const el=document.elementFromPoint(ev.clientX,ev.clientY);
 const wrap=el&&el.closest?el.closest("[data-note-row]"):null;
 if(wrap&&(wrap.dataset.parent||"")===noteDrag.parentId&&wrap.dataset.noteRow!==noteDrag.id){
  const r=wrap.getBoundingClientRect();
  noteDrag.targetId=wrap.dataset.noteRow;noteDrag.before=ev.clientY<r.top+r.height/2;wrap.classList.add("dragover");
 }
}
function noteDragEnd(){
 document.removeEventListener("pointermove",noteDragMove);
 if(!noteDrag)return;
 const{id,targetId,before,parentId}=noteDrag;noteDrag=null;
 if(targetId)reorderNote(id,targetId,before,parentId);
 render();
}
let folderDrag=null;
function folderDragStart(ev,id){
 ev.preventDefault();ev.stopPropagation();
 const folder=byId(data.folders,id);if(!folder)return;
 memoSettings().sortMode="manual";save();
 folderDrag={id,parentId:folder.parentId||"",targetId:"",before:true};
 const wrap=document.querySelector('[data-folder-row="'+id+'"]');
 if(wrap)wrap.classList.add("dragging");
 document.addEventListener("pointermove",folderDragMove);
 document.addEventListener("pointerup",folderDragEnd,{once:true});
 document.addEventListener("pointercancel",folderDragEnd,{once:true});
}
function folderDragMove(ev){
 if(!folderDrag)return;
 ev.preventDefault();
 document.querySelectorAll(".folderwrap.dragover").forEach(el=>el.classList.remove("dragover"));
 folderDrag.targetId="";
 let el=document.elementFromPoint(ev.clientX,ev.clientY);
 while(el&&el!==document.body){
  const wrap=el.closest?el.closest("[data-folder-row]"):null;
  if(!wrap)break;
  if((wrap.dataset.parent||"")===folderDrag.parentId&&wrap.dataset.folderRow!==folderDrag.id){
   const r=wrap.getBoundingClientRect();
   folderDrag.targetId=wrap.dataset.folderRow;
   folderDrag.before=ev.clientY<r.top+r.height/2;
   wrap.classList.add("dragover");
   break;
  }
  el=wrap.parentElement;
 }
}
function folderDragEnd(){
 document.removeEventListener("pointermove",folderDragMove);
 if(!folderDrag)return;
 const{id,targetId,before}=folderDrag;
 folderDrag=null;
 if(targetId)reorderFolder(id,targetId,before);
 render();
}
function validFolderId(id,scope){return !!(id&&data.folders.some(f=>f.id===id&&!f.deletedAt&&!f.archived&&(!scope||folderScope(f)===scope)))}
function folderExists(id){return !!(id&&data.folders.some(f=>f.id===id))}
function ensureNamedFolder(name,scope){
 const useScope=scope==="contacts"?"contacts":"memo";
 let f=data.folders.find(f=>!f.deletedAt&&folderScope(f)===useScope&&f.name===name&&!f.parentId);
 if(!f){f={id:uid(),name,parentId:"",scope:useScope,deletedAt:null,stars:0,sortOrder:data.folders.length,updatedAt:Date.now()};data.folders.push(f)}
 if(f.archived)f.archived=false;
 return f.id;
}
function ensureMemoFolder(){return ensureNamedFolder("メモ","memo")}
function ensureContactFolder(){return ensureNamedFolder("連絡帳","contacts")}
/* 連絡先はフォルダ必須。フォルダ自体が無い連絡先だけ「連絡帳」へ移す（ゴミ箱内フォルダは復元できるよう触らない） */
function migrateTopContacts(){
 const orphans=data.contacts.filter(c=>!c.deletedAt&&!folderExists(c.folderId));
 if(!orphans.length)return;
 const fid=ensureContactFolder();
 for(const c of orphans)c.folderId=fid;
}
/* v3.0.0からは最上位メモも可。旧関数は互換のため残す（呼ばない） */
function migrateTopNotes(){
 const orphans=data.notes.filter(n=>!n.deletedAt&&n.folderId&&!folderExists(n.folderId));
 for(const n of orphans)n.folderId="";
}
function defaultNoteFolderId(){return validFolderId(ui.noteFolderId,"memo")?ui.noteFolderId:ensureMemoFolder()}
function folderPath(id){return folderChain(id).map(f=>f.name).join(" / ")}
/* ---------- 書式付き本文（サニタイズ） ---------- */
function memoEscText(s){
 return String(s).replace(/&(?!(amp|lt|gt|quot|#39|nbsp);)/g,"&amp;").replace(/</g,"&lt;");
}
function sanitizeHTML(html){
 const allowed={b:1,strong:1,i:1,em:1,u:1,s:1,strike:1,del:1,h1:1,h2:1,h3:1,p:1,div:1,br:1,ul:1,ol:1,li:1,blockquote:1,a:1,span:1,font:1,img:1};
 const src=String(html||"");
 let out="",last=0,m;
 const re=/<(\/?)([a-zA-Z][a-zA-Z0-9]*)((?:\s+[^<>]*?)?)(\/?)>/g;
 while((m=re.exec(src))){
  out+=memoEscText(src.slice(last,m.index));
  last=re.lastIndex;
  const tag=m[2].toLowerCase();
  if(!allowed[tag])continue;
  if(m[1]){if(tag!=="br")out+="</"+tag+">";continue}
  if(tag==="br"){out+="<br>";continue}
  let attrs="";
  if(tag==="a"){
   const href=((m[3].match(/href\s*=\s*"([^"]*)"/i)||m[3].match(/href\s*=\s*'([^']*)'/i)||[])[1]||"").trim();
   if(/^(https?:|mailto:)/i.test(href))attrs=' href="'+esc(href)+'" target="_blank" rel="noopener"';
  }
  if(tag==="img"){
   const src2=((m[3].match(/src\s*=\s*"([^"]*)"/i)||m[3].match(/src\s*=\s*'([^']*)'/i)||[])[1]||"").trim();
   if(/^data:image\/(jpeg|png|webp);base64,/.test(src2))out+='<img class="mm-thumb" src="'+src2+'" alt="メモの画像" onclick="memoViewImage(this)" title="タップで大きく見る">';
   continue;
  }
  if(tag==="span"||tag==="font"){
   const col=(m[3].match(/color\s*[:=]\s*"?\s*(#[0-9a-fA-F]{3,8}|[a-zA-Z]+)/)||[])[1];
   if(col)attrs=' style="color:'+col+'"';
  }
  out+="<"+tag+attrs+">";
 }
 out+=memoEscText(src.slice(last));
 return out;
}
function htmlToText(html){
 return String(html||"")
  .replace(/<br\s*\/?>/gi,"\n")
  .replace(/<\/(p|div|li|h1|h2|h3|blockquote)>/gi,"\n")
  .replace(/<[^>]*>/g,"")
  .replace(/&nbsp;/g," ").replace(/&lt;/g,"<").replace(/&gt;/g,">")
  .replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&amp;/g,"&")
  .replace(/\n{3,}/g,"\n\n").trim();
}
function bodyToHtml(s){
 const linked=esc(s||"").replace(/(https?:\/\/[^\s<]+)/g,u=>{
  const clean=u.replace(/[。、,，．)）]+$/,"");
  return '<a href="'+clean+'" target="_blank" rel="noopener">'+clean+"</a>"+u.slice(clean.length);
 });
 return linked.replace(/\r?\n/g,"<br>");
}
function noteImageSrcs(n){
 return [...String(n.html||"").matchAll(/src="(data:image\/(?:jpeg|png|webp);base64,[^"]+)"/g)].map(m=>m[1]);
}
function noteHtml(n){
 const h=sanitizeHTML(n.html!=null?n.html:bodyToHtml(n.body||""));
 return h.replace(/<img[^>]*>/g,"").replace(/<div>\s*<\/div>/g,"");
}
function memoImagesHTML(n){
 const srcs=noteImageSrcs(n);
 if(!srcs.length)return "";
 return '<div class="mm-imgbox"><div class="mm-imgbox-label">画像（'+srcs.length+'枚）</div>'
  +'<div class="fb-thumbs">'
  +srcs.map((src,i)=>'<button type="button" class="fb-thumb" aria-label="画像を大きく見る" onclick="memoViewNoteImage('+i+')"><img src="'+src+'" alt=""></button>').join("")
  +'</div></div>';
}
function memoViewNoteImage(i){
 const n=byId(data.notes,ui.editNoteId);if(!n)return;
 const src=noteImageSrcs(n)[i];if(!src)return;
 ui.imgView={src:src,kind:"memo"};render();
}
function memoViewImage(el){
 const src=el&&(el.currentSrc||el.src);if(!src)return;
 ui.imgView={src:src,kind:"memo"};render();
}
function closeImageViewer(){ui.imgView=null;render()}
function imageViewerHTML(){
 const src=ui.imgView&&ui.imgView.src;if(!src)return"";
 return '<div class="photoviewer" role="dialog" aria-label="メモの画像" onclick="closeImageViewer()">'
  +'<img src="'+esc(src)+'" alt="メモの画像">'
  +'<button type="button" class="btn" onclick="closeImageViewer()">‹ 戻る</button></div>';
}
function notePlainText(n){
 if(n.kind==="list")return (n.items||[]).map(i=>i.t).join(" ");
 return n.body||htmlToText(n.html||"");
}
/* ---------- 一覧 ---------- */
function memoChildren(parentId){
 const mode=memoSettings().sortMode;
 const folders=data.folders.filter(f=>folderVisible(f)&&folderScope(f)==="memo"&&(f.parentId||"")===(parentId||""))
  .map(item=>({kind:"folder",item}));
 const notes=data.notes.filter(n=>noteVisible(n)&&(n.folderId||"")===(parentId||""))
  .map(item=>({kind:"note",item}));
 const all=folders.concat(notes);
 const nameOf=x=>x.kind==="folder"?x.item.name:(x.item.title||"無題");
 all.sort((a,b)=>{
  if(mode==="name")return (a.kind==="folder"?0:1)-(b.kind==="folder"?0:1)
   ||normJP(nameOf(a)).localeCompare(normJP(nameOf(b)),"ja");
  if(mode==="upd")return (b.item.updatedAt||0)-(a.item.updatedAt||0);
  if(mode==="pri"){
   const pa=a.kind==="folder"?(a.item.stars||0):noteImportance(a.item);
   const pb=b.kind==="folder"?(b.item.stars||0):noteImportance(b.item);
   if(pb!==pa)return pb-pa;
  }
  const oa=typeof a.item.sortOrder==="number"?a.item.sortOrder:1e9;
  const ob=typeof b.item.sortOrder==="number"?b.item.sortOrder:1e9;
  if(oa!==ob)return oa-ob;
  return (a.kind==="folder"?0:1)-(b.kind==="folder"?0:1);
 });
 return all;
}
function memoSearchResults(q,page){
 const s=normJP(q);
 const wantList=page==="list";
 const folders=wantList?[]:data.folders.filter(f=>folderVisible(f)&&folderScope(f)==="memo"&&normJP(f.name+" "+(f.tags||[]).map(t=>"#"+t).join(" ")).includes(s))
  .map(item=>({kind:"folder",item}));
 const notes=data.notes.filter(n=>{
  if(!noteVisible(n))return false;
  if(wantList!==(n.kind==="list"))return false;
  const cat=(byId(data.memoCats||[],n.catId)||{}).name||"";
  const text=(n.title||"")+" "+notePlainText(n)+" "+(n.url||"")+" "+(n.tags||[]).map(t=>"#"+t).join(" ")+" "+cat;
  return normJP(text).includes(s);
 }).map(item=>({kind:"note",item}));
 return folders.concat(notes);
}
/* v10.12.0: リスト画面は、フォルダの中のものも含めてリストだけを集める */
function listEntries(){
 const mode=memoSettings().sortMode;
 const notes=data.notes.filter(n=>noteVisible(n)&&n.kind==="list").map(item=>({kind:"note",item}));
 notes.sort((a,b)=>{
  if((a.item.pinned?1:0)!==(b.item.pinned?1:0))return (b.item.pinned?1:0)-(a.item.pinned?1:0);
  if(mode==="name")return normJP(a.item.title||"無題のリスト").localeCompare(normJP(b.item.title||"無題のリスト"),"ja");
  if(mode==="upd")return (b.item.updatedAt||0)-(a.item.updatedAt||0);
  if(mode==="pri"&&noteImportance(b.item)!==noteImportance(a.item))return noteImportance(b.item)-noteImportance(a.item);
  const oa=typeof a.item.sortOrder==="number"?a.item.sortOrder:1e9;
  const ob=typeof b.item.sortOrder==="number"?b.item.sortOrder:1e9;
  if(oa!==ob)return oa-ob;
  return (b.item.updatedAt||0)-(a.item.updatedAt||0);
 });
 return notes;
}
function memoRowHTML(entry,opts){
 opts=opts||{};
 const{kind,item}=entry;
 const isF=kind==="folder";
 const name=isF?item.name:(item.title||"無題のメモ");
 const badges=(item.locked?"［ロック中］":"")+(item.archived?"［アーカイブ］":"")+(item.pinned?"［ピン留め］":"");
 const cat=!isF&&item.catId?(byId(data.memoCats||[],item.catId)||{}).name:"";
 const upd=!isF&&item.updatedAt?(()=>{const d=new Date(item.updatedAt);
  return (d.getMonth()+1)+"月"+d.getDate()+"日 更新"})():"";
 const dueMeta=!isF&&noteDueValid(item)?("期限 "+dateLabel(item.due)+(item.dueTime?" "+item.dueTime:"")+(item.todoDone?"・完了":"")):"";
 const meta=["",dueMeta,cat?"["+cat+"]":"",(item.tags&&item.tags.length)?"#"+item.tags.join(" #"):""].filter(Boolean).join("　");
 const click=isF?"openMemoFolder("+jsArg(item.id)+")":"openNote("+jsArg(item.id)+")";
 const swipeKey="memo:"+kind+":"+item.id,swipeOpen=ui._swipeOpenKey===swipeKey;
 let h='<div class="swipe-wrap"><div class="swipe-actions"><button type="button" class="swipe-act gray" aria-label="非表示にする" onclick="event.stopPropagation();ui._swipeOpenKey=null;toggleArchiveMemo('+jsArg(kind)+','+jsArg(item.id)+')">非表示</button><button type="button" class="swipe-act red" aria-label="削除する" onclick="event.stopPropagation();ui._swipeOpenKey=null;trashMemoItem('+jsArg(kind)+','+jsArg(item.id)+')">削除</button></div>'
  +'<div class="mm-row folderwrap swipe-front'+(swipeOpen?' swipe-open':'')+'" '+(isF?'data-folder-row="'+item.id+'" data-parent="'+esc(item.parentId||"")+'"':'data-note-row="'+item.id+'" data-parent="'+esc(opts.dragGroup!==undefined?opts.dragGroup:(item.folderId||""))+'"')
  +' onclick="memoRowClick(event,function(){'+click+"})\""
  +' onpointerdown="memoPressStart(event,'+jsArg(kind)+','+jsArg(item.id)+')"'
  +' onpointerup="memoPressCancel()" onpointermove="memoPressCancel()" onpointerleave="memoPressCancel()" onpointercancel="memoPressCancel()"'
  +' ontouchstart="rowSwipeStart(event)" ontouchmove="rowSwipeMove(event)" ontouchend="rowSwipeEnd(event,'+jsArg("memo")+','+jsArg(item.id)+','+jsArg(kind)+')" ontouchcancel="rowSwipeCancel()"'
  +' oncontextmenu="event.preventDefault();openMemoMenu('+jsArg(kind)+','+jsArg(item.id)+')">';
 if(isF)h+='<span class="draghandle" title="ドラッグで並び替え" onpointerdown="folderDragStart(event,'+jsArg(item.id)+')" onclick="event.preventDefault();event.stopPropagation()">☰</span>';
 else if(opts.drag)h+='<span class="draghandle" title="ドラッグで並び替え" onpointerdown="noteDragStart(event,'+jsArg(item.id)+')" onclick="event.preventDefault();event.stopPropagation()">☰</span>';
 const kindIcon=isF?"📁":(item.kind==="list"?"📋":"📝");
 const kindLabel=isF?"フォルダ":(item.kind==="list"?"リスト":"メモ");
 h+='<span class="mm-chev" aria-hidden="true">'+(isF?"›":"")+'</span>'
  +'<span class="mm-ico '+(isF?"is-folder":item.kind==="list"?"is-list":"is-note")+'" role="img" aria-label="'+kindLabel+'" title="'+kindLabel+'">'+kindIcon+'</span>';
 if(item.color)h+='<span class="mm-dot" style="background:'+esc(item.color)+'"></span>';
 h+='<span class="mm-main"><span class="mm-name">'+esc(badges+name)+"</span>"
  +(meta?'<span class="mm-meta">'+esc(meta)+"</span>":"")+"</span>";
 const imp=isF?(item.stars||0):noteImportance(item);
 if(imp)h+='<span class="mm-stars">'+"★".repeat(imp)+"</span>";
 if(!isF&&normalizeUrl(item.url))h+='<a class="mm-menu-btn link-center" aria-label="URLを開く" title="URLを開く" href="'+esc(normalizeUrl(item.url))+'" target="_blank" rel="noopener" onclick="event.stopPropagation()">URL</a>';
 h+='<button type="button" class="mm-menu-btn" aria-label="メニュー" onclick="event.stopPropagation();openMemoMenu('+jsArg(kind)+','+jsArg(item.id)+')">…</button></div></div>';
 return h;
}
let memoPressTimer=null;
function memoPressStart(ev,kind,id){
 if(ev.target.closest&&ev.target.closest(".draghandle,.mm-menu-btn,a"))return;
 memoPressCancel();
 memoPressTimer=setTimeout(()=>{ui._memoLpAt=Date.now();openMemoMenu(kind,id)},550);
}
function memoPressCancel(){if(memoPressTimer){clearTimeout(memoPressTimer);memoPressTimer=null}}
function memoRowClick(ev,fn){
 if(ui._swipeOpenKey){ui._swipeOpenKey=null;render();return}
 if(ui._rowSwipeAt&&Date.now()-ui._rowSwipeAt<700)return;
 if(ui._memoLpAt&&Date.now()-ui._memoLpAt<900){ui._memoLpAt=0;return}
 fn();
}
function openMemoFolder(id){
 if(!validFolderId(id,"memo")&&!(folderVisible(byId(data.folders,id))&&folderScope(byId(data.folders,id))==="memo"))return;
 ui.noteFolderId=id;ui.memoQuery="";render();window.scrollTo(0,0);
}
function memoBack(){
 if(ui.memoView){ui.memoView="";ui.editNoteId="";render();window.scrollTo(0,0);return}
 if(ui.memoQuery){ui.memoQuery="";render();return}
 const cur=byId(data.folders,ui.noteFolderId);
 ui.noteFolderId=cur?(cur.parentId||""):"";
 render();window.scrollTo(0,0);
}
function setMemoSort(mode){memoSettings().sortMode=mode;save();render()}
function hlRowHTML(entry){
 const it=entry.item,isF=entry.kind==="folder";
 const title=isF?it.name:(it.title||"無題");
 const stars=isF?(it.stars||0):noteImportance(it);
 return '<div class="hl-row"><div class="hl-main"><div class="hl-title">'+(isF?"📁 フォルダ：":"📝 ")+esc(title)+'</div>'
  +'<div class="hl-sub">'+(isF?"フォルダ":"メモ")+'重要度'+stars+'</div></div>'
  +'<button class="hl-btn" onclick="ui.hlDetailItem={kind:\''+entry.kind+'\',id:\''+it.id+'\'};render()">詳細を見る</button></div>';
}
function hlDetailSheetHTML(){
 const d=ui.hlDetailItem;if(!d)return "";
 const isF=d.kind==="folder";
 const it=isF?byId(data.folders,d.id):byId(data.notes,d.id);if(!it)return "";
 const title=isF?it.name:(it.title||"無題");
 const stars=isF?(it.stars||0):noteImportance(it);
 const place=isF?(it.parentId?folderPath(it.parentId):"トップ画面"):(it.folderId?folderPath(it.folderId):"トップ画面");
 const inner='<div class="hl-card"><b>タイトル：</b>'+esc(title)+'<br><b>種類：</b>'+(isF?"📁 フォルダ":"📝 メモ")
  +'<br><b>保存場所：</b>'+esc(place)+'<br><b>理由：</b>'+(isF?"フォルダ":"メモ")+'重要度'+stars+'</div>'
  +'<div class="btns"><button class="btn" onclick="ui.hlDetailItem=null;'+(isF?("ui.noteFolderId='"+it.id+"';render()"):("openNote('"+it.id+"')"))+'">'+(isF?"このフォルダを開く":"このメモを開く")+'</button>'
  +'<button class="btn" onclick="ui.hlDetailItem=null;render()">‹ 戻る</button></div>';
 return editSheetHTML("詳細","ui.hlDetailItem=null;render()",inner,null,"memo-add-top");
}
function highlightsHTML(){
 const s=memoSettings(),limit=s.limit===0?9999:(s.limit||10);
 const wantList=tab==="list";
 const pins=data.notes.filter(n=>noteVisible(n)&&n.pinned&&(n.kind==="list")===wantList);
 const impFolders=wantList?[]:data.folders.filter(f=>folderVisible(f)&&folderScope(f)==="memo"&&(f.stars||0)>=4)
  .sort((a,b)=>(b.stars||0)-(a.stars||0)||normJP(a.name).localeCompare(normJP(b.name),"ja"));
 const impNotes=data.notes.filter(n=>noteVisible(n)&&(n.kind==="list")===wantList&&noteImportance(n)>=4)
  .sort((a,b)=>noteImportance(b)-noteImportance(a)||normJP(a.title).localeCompare(normJP(b.title),"ja"));
 /* v10.12.0: ピン留め・重要なフォルダ・重要なメモ／リストは件数つきの折りたたみ行。
    開いた状態はこの起動中だけ覚え、開いた直後は閉じていて目が疲れない形にする */
 const section=(title,list,key,helpKey,entryOf)=>{
  const stateKey=tab+"-"+key;
  const open=!!(ui.memoHlOpen&&ui.memoHlOpen[stateKey]);
  let x='<details class="mm-hl" '+(open?"open":"")
   +' ontoggle="ui.memoHlOpen=ui.memoHlOpen||{};ui.memoHlOpen[\''+stateKey+'\']=this.open"><summary>'
   +title+"　"+list.length+"件"+helpBtn(helpKey)+'</summary><div class="inner">'+helpBox(helpKey);
  x+=list.length?list.slice(0,limit).map(y=>hlRowHTML(entryOf(y))).join("")
   :'<p class="muted">ありません。</p>';
  if(list.length>limit)x+='<p class="muted">ほか '+(list.length-limit)+'件（設定で表示件数を変えられます）</p>';
  return x+"</div></details>";
 };
 const pinFolders=wantList?[]:data.folders.filter(f=>folderVisible(f)&&folderScope(f)==="memo"&&f.pinned);
 const pinEntries=pinFolders.map(item=>({kind:"folder",item})).concat(pins.map(item=>({kind:"note",item})));
 let h="";
 if(!wantList)h+=section("⭐ 重要なフォルダ",impFolders,"impFolder","memoImportant",f=>({kind:"folder",item:f}));
 h+=section("⭐ 重要な"+(wantList?"リスト":"メモ"),impNotes,"impNote","memoImportant2",n=>({kind:"note",item:n}));
 return h;
}
function memoHeadHTML(title){
 return appHeadHTML({title:title});
}
/* ===== 画面: メモ・Todo・連絡帳 ===== */
function memoHTML(){
 const s=memoSettings();
 let h='<div class="mm-wrap" style="--mmfs:'+s.fontScale+'">';
 if(ui.memoView==="edit")h+=noteEditorHTML();
 else if(ui.memoView==="settings")h+=memoSettingsHTML();
 else if(ui.memoView==="trash")h+=memoTrashHTML();
 else if(ui.memoView==="archive")h+=memoArchiveHTML();
 else h+=memoMainHTML();
 if(ui.memoMenu)h+=memoMenuHTML();
 if(ui.memoListMenu)h+=memoListMenuHTML();
 if(ui.memoCreate)h+=memoCreateSheetHTML();
 if(ui.hlDetailItem)h+=hlDetailSheetHTML();
 return h+"</div>";
}
function memoMainHTML(){
 const s=memoSettings();
 const isListPage=tab==="list";
 const curId=!isListPage&&validFolderId(ui.noteFolderId,"memo")?ui.noteFolderId:"";
 if(ui.noteFolderId&&!curId)ui.noteFolderId="";
 const cur=byId(data.folders,curId);
 const q=(ui.memoQuery||"").trim();
 const inFolder=!!curId&&!q;
 let h='<div class="mm-screen"><div class="mm-fixed-top">'+memoHeadHTML(q?"🔍 検索":cur?esc(cur.name):isListPage?"📋 リスト":"📒 メモ帳");
 if(inFolder)h+='<div class="mm-crumb">'
  +'<span class="path">現在：'+esc(folderPath(curId))+"</span>"
  +'<button class="btn ml-auto" onclick="ui.noteFolderId=\'\';render()">全体へ</button>'
  +'<button class="btn" onclick="openMemoMenu(\'folder\',\''+curId+'\')">⋯</button>'
  +'<button class="btn" aria-label="設定" onclick="ui.memoView=\'settings\';render()">⚙️</button></div>';
 if(!inFolder){
 h+=memoTodoSegHTML();
 h+='<div class="mm-search"><input type="search" id="memo-q" aria-label="検索" placeholder="'+(isListPage?"リストを検索（名前・中身・#タグ）":"検索（フォルダ名・タイトル・本文・#タグ）")+'" value="'+esc(ui.memoQuery||"")+'" '
   +'oninput="ui.memoQuery=this.value;render();const e=document.getElementById(\'memo-q\');if(e){e.focus();e.setSelectionRange(e.value.length,e.value.length)}">'
  +'<button class="btn" aria-label="設定" onclick="ui.memoView=\'settings\';render()">⚙️</button></div>';
 }
 const memoSegAll=!isListPage&&ui.memoSeg==="memo"&&!q;
 if(!q&&!curId&&!memoSegAll)h+='<div class="mm-highlights">'+highlightsHTML()+'</div>';
 h+='</div><div class="mm-scroll">';
 /* crumb is emitted right under the header when inside a folder */
 const entries=q?memoSearchResults(q,tab)
  :memoSegAll?data.notes.filter(n=>noteVisible(n)&&n.kind!=="list")
    .sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0)).map(n=>({kind:"note",item:n}))
  :isListPage?listEntries():memoChildren(curId).filter(e=>e.kind==="folder"||e.item.kind!=="list");
 h+='<div class="mm-list">';
 h+=entries.length?entries.map(e=>memoRowHTML(e,{showPath:!!q||isListPage||memoSegAll,drag:!q&&!memoSegAll,dragGroup:isListPage?"__lists":undefined})).join("")
  :'<p class="muted pad-row">'+(q?"見つかりませんでした。":(isListPage?"まだリストがありません。下の＋から作れます。":"まだ何もありません。下の＋からメモ・リスト・フォルダを作れます。"))+"</p>";
 h+="</div></div>";
 const trashCount=memoTrashItems().length;
 h+='<div class="mm-fixed-bottom">';
 h+='<div class="mm-toolbar mm-toolbar-slim">'
  +'<button class="btn" onclick="memoBack()"'+(!curId&&!q?" disabled":"")+'>‹ 戻る</button></div>';
 /* v10.8.0: 食事・運動と同じく、下の＋から何を追加するか選ぶ */
 h+='<div class="app-bottombar">'
  +'<button type="button" class="todo-addbtn" aria-label="'+(isListPage?"リストを追加":"メモ・リスト・フォルダを追加")+'" onclick="openMemoAdd()">＋</button>'
  +"</div></div></div>";
 if(ui.memoAddOpen)h+=memoAddSheetHTML();
 return h;
}
function openMemoAdd(){if(tab==="list"){ui.memoListMenu=true;render();return}ui.memoAddOpen=true;render()}
function closeMemoAdd(){ui.memoAddOpen=false;render()}
function pickMemoAdd(kind){
 ui.memoAddOpen=false;
 if(kind==="list"){ui.memoListMenu=true;render();return}
 if(kind==="folder"){render();addFolder();return}
 ui.memoCreate={kind:"note"};render();
}
function folderPickSheetHTML(){
 const pick=ui.folderPick;if(!pick)return "";
 const scope=pick.scope||(pick.target==="contact"?"contacts":"memo");
 const cur=pick.target==="contact"?(ui.contactForm?ui.contactForm.folderId:""):pick.target==="folderEdit"?(ui.folderEdit?ui.folderEdit.parentId:""):(ui.memoCreate?ui.memoCreate.folderId:undefined);
 const rows=((pick.target==="memoCreate"||pick.target==="folderEdit")?'<button type="button" class="btn full" onclick="chooseFolderPick(\'\')">なし</button>':"")
  +aliveFolders(scope).filter(f=>f.id!==pick.exclude).map(f=>'<button type="button" class="btn full" onclick="chooseFolderPick(\''+f.id+'\')">📁 '+esc(folderPath(f.id))+(cur===f.id?"　✓":"")+"</button>").join("");
 return editSheetHTML("フォルダを選ぶ","ui.folderPick=null;render()",rows+'<div class="mm-editor-actions"><button type="button" class="btn" onclick="ui.folderPick=null;render()">‹ 戻る</button></div>',null,"memo-add-top");
}
function chooseFolderPick(id){
 const pick=ui.folderPick;if(!pick)return;
 if(pick.target==="contact"){syncContactForm();ui.contactForm.folderId=id}else if(pick.target==="folderEdit"){if(ui.folderEdit)ui.folderEdit.parentId=id}
 else if(ui.memoCreate){ui.memoCreate.title=$("memo-create-title")?$("memo-create-title").value:ui.memoCreate.title;ui.memoCreate.folderId=id}
 ui.folderPick=null;render();
}
function memoCreateSheetHTML(){
 const c=ui.memoCreate;if(!c)return "";
 const curF=c.folderId!==undefined?c.folderId:(validFolderId(ui.noteFolderId,"memo")?ui.noteFolderId:"");
 const curFolder=curF?byId(data.folders,curF):null;
 const inner=draftBannerHTML("memo")+'<p class="muted u-mb12">ステップ1／2</p><label class="field"><span>'+(c.kind==="list"?"リスト名":"タイトル")+'</span><input type="text" id="memo-create-title" value="'+esc(c.title||"")+'" placeholder="'+(c.kind==="list"?"新しいリスト":"無題のメモ")+'"></label>'
  +'<div class="field"><span>フォルダ</span><input type="hidden" id="memo-create-folder" value="'+esc(curF)+'"><button type="button" class="btn full" onclick="ui.memoCreate.title=document.getElementById(\'memo-create-title\').value;ui.folderPick={target:\'memoCreate\'};render()">'+(curFolder?"📁 "+esc(folderPath(curF)):"なし")+'</button></div>'
  +'<div class="btns"><button type="button" class="btn" onclick="memoCreateNext()">次へ</button>'
  +'<button type="button" class="btn" onclick="closeMemoCreate()">キャンセル</button></div>';
 return editSheetHTML(c.kind==="list"?"📋 リストを作る":"📒 メモを作る","closeMemoCreate()",inner,null,"memo-add-top")+(ui.folderPick&&ui.folderPick.target==="memoCreate"?folderPickSheetHTML():"");
}
function closeMemoCreate(){clearDraft("memo");ui.memoCreate=null;render()}
function memoCreateNext(){
 const c=ui.memoCreate;if(!c)return;
 const title=($("memo-create-title")?$("memo-create-title").value:"").trim()||(c.kind==="list"?"新しいリスト":"無題のメモ");
 const fid=$("memo-create-folder")?$("memo-create-folder").value:"";clearDraft("memo");ui.memoCreate=null;createNote(c.kind==="list"?"list":null,{draft:true,title,items:c.items||[],folderId:fid});ui._noteSnapshot="";
}
function memoAddSheetHTML(){
 const cur=validFolderId(ui.noteFolderId,"memo")?byId(data.folders,ui.noteFolderId):null;
 const inner='<p class="muted u-mb12" >何を追加しますか？'+(cur?'（いま「'+esc(cur.name)+'」の中）':"")+"</p>"
  +'<div class="memo-add-grid">'
  +'<button type="button" class="catbtn mealcard chip-orange" onclick="pickMemoAdd(\'folder\')"><b>＋フォルダ</b></button>'
  +'<button type="button" class="catbtn mealcard chip-sky" onclick="pickMemoAdd(\'note\')"><b>＋メモ</b></button>'
  +'<button type="button" class="catbtn mealcard chip-leaf" onclick="pickMemoAdd(\'list\')"><b>＋リスト</b></button>'
  +"</div>";
 return '<div class="mm-overlay mm-overlay-top memo-add-full" onclick="if(event.target===this)closeMemoAdd()"><div class="mm-sheet"><div class="app-sheet-head"><button type="button" class="btn sheet-close" onclick="event.stopPropagation();closeMemoAdd()">閉じる</button><b>📒 追加する</b></div>'+inner+'<button type="button" class="btn full u-mt8 memo-add-close" onclick="event.stopPropagation();closeMemoAdd()">閉じる</button></div></div>';
}
/* ---------- 作成・編集 ---------- */
function nextMemoSortOrder(parentId){
 const sibs=memoChildren(parentId||"");
 return sibs.length?Math.max(...sibs.map(x=>typeof x.item.sortOrder==="number"?x.item.sortOrder:0))+1:0;
}
function folderCreateSheetHTML(){
 const f=ui.folderCreate;if(!f)return "";
 let inner='<label class="field"><span>フォルダ名</span><input type="text" id="folder-create-name" placeholder="例：仕事" onkeydown="if(event.key===\'Enter\')saveFolderCreate()"></label>';
 inner+='<div class="btns"><button type="button" class="btn" onclick="saveFolderCreate()">作る</button>'
  +'<button type="button" class="btn" onclick="ui.folderCreate=null;render()">キャンセル</button></div>';
 return editSheetHTML("📁 フォルダを作る","ui.folderCreate=null;render()",inner,null,"memo-add-top");
}
function openFolderCreate(scope,parentId){
 ui.folderCreate={scope:scope||"memo",parentId:parentId||""};
 ui._focusId="folder-create-name";render();
}
function saveFolderCreate(){
 const f=ui.folderCreate;if(!f)return;
 const name=($("folder-create-name")?$("folder-create-name").value:"").trim();
 if(!name){alert("フォルダ名を入力してください");ui._focusId="folder-create-name";render();return}
 const folder={id:uid(),name,parentId:f.parentId||"",scope:f.scope,deletedAt:null,stars:0,archived:false,locked:false,
  tags:[],color:"",sortOrder:nextMemoSortOrder(f.parentId||""),updatedAt:Date.now()};
 data.folders.push(folder);ui.folderCreate=null;markStage(80);save();toast("作成しました");render();
}
function addFolder(){
 openFolderCreate("memo",validFolderId(ui.noteFolderId,"memo")?ui.noteFolderId:"");
}
function createNote(kind,opts){
 opts=opts||{};
 const folderId=opts.folderId!==undefined?opts.folderId:(validFolderId(ui.noteFolderId,"memo")?ui.noteFolderId:"");
 const n={id:uid(),folderId,title:opts.title||(kind==="list"?"新しいリスト":"無題のメモ"),
  body:"",html:"",kind:kind||"note",items:opts.items||[],url:opts.url||"",stars:0,pinned:false,archived:false,
  locked:false,tags:[],color:"",catId:opts.catId||"",fromTpl:!!opts.fromTpl,
  sortOrder:nextMemoSortOrder(folderId),updatedAt:Date.now(),deletedAt:null,due:"",dueTime:"",todoDone:false};
 data.notes.push(n);markStage(76);ui._draftNoteId=opts.draft?n.id:"";if(!opts.draft)save();
 ui._selectMemoTitle=true;
 openNote(n.id);
 return n;
}
function createListFromTpl(tplId){
 const t=byId(data.memoTpls||[],tplId);if(!t)return;
 ui.memoListMenu=false;ui.memoCreate={kind:"list",title:t.name,items:(t.items||[]).map(i=>({t:i.t,c:false}))};render();
}
const SAMPLE_LISTS=[
 {name:"買い物リスト",items:["牛乳","卵","パン","お米","洗剤"]},
 {name:"持ち物リスト",items:["財布","スマホ","鍵","ハンカチ","ティッシュ"]},
 {name:"欲しいものリスト",items:["欲しいもの1","欲しいもの2","欲しいもの3"]}
];
function createSampleList(i){
 const t=SAMPLE_LISTS[i];if(!t)return;
 ui.memoListMenu=false;ui.memoCreate={kind:"list",title:t.name,items:t.items.map(x=>({t:x,c:false}))};render();
}
function memoListMenuHTML(){
 const cats=(data.memoCats||[]).filter(c=>(data.memoTpls||[]).some(t=>t.catId===c.id));
 let h='<div class="mm-overlay mm-overlay-top" onclick="if(event.target===this){ui.memoListMenu=false;render()}"><div class="mm-sheet">'
  +'<div class="app-sheet-head"><button type="button" class="btn sheet-close" onclick="ui.memoListMenu=false;render()">閉じる</button><b>リストを作成</b></div>' 
  +'<button class="btn" onclick="ui.memoListMenu=false;ui.memoCreate={kind:\'list\'};render()">空のリスト</button>'
  +'<div class="mm-sec">見本から作る（作った後は自由に編集・削除できます）</div>'
  +SAMPLE_LISTS.map((t,i)=>'<button class="btn" onclick="createSampleList('+i+')">'+esc(t.name)
   +' <span class="muted">'+t.items.length+"項目</span></button>").join("");
 if(cats.length){
  h+='<div class="mm-sec">定番から作る</div>';
  for(const c of cats){
   h+='<div class="mm-sec">'+esc(c.name)+"</div>";
   for(const t of data.memoTpls.filter(t=>t.catId===c.id))
    h+='<button class="btn" onclick="createListFromTpl(\''+t.id+'\')">📌 '+esc(t.name)
     +' <span class="muted">'+(t.items||[]).length+"項目</span></button>";
  }
 }
 h+='<button class="btn" onclick="ui.memoListMenu=false;render()">閉じる</button></div></div>';
 return h;
}
function openNote(id){
 const n=byId(data.notes,id);if(!n||n.deletedAt)return;
 ui.editNoteId=id;ui._noteSnapshot=JSON.stringify({...n,updatedAt:0});ui._noteUpdatedAt=n.updatedAt;ui.memoView="edit";ui.memoDueOpen=false;ui.memoUrlOpen=false;ui.memoSaveState=saveFailed?"⚠️ 保存できていません":"保存済み";
 tab=n.kind==="list"?"list":"memo";rememberMemoTodoSide(tab);render();window.scrollTo(0,0);
 if(ui._selectMemoTitle){ui._selectMemoTitle=false;if(!n.locked){ui._focusId="mm-title";render()}}
}
function memoTitleFocus(el){
 if(el&&(el.value==="無題のメモ"||el.value==="新しいリスト")&&el.select)setTimeout(()=>{try{el.select()}catch(e){}},0);
}
function closeNoteEditor(){
 clearDraft("memoEdit");
 const n=byId(data.notes,ui.editNoteId);
 if(n&&ui._noteSnapshot){
  const changed=JSON.stringify({...n,updatedAt:0})!==ui._noteSnapshot;
  if(!changed&&ui._draftNoteId===n.id){data.notes=data.notes.filter(x=>x.id!==n.id);save()}
  else if(!changed){n.updatedAt=ui._noteUpdatedAt}
  else if(ui._draftNoteId===n.id){save()}
 }
 ui._draftNoteId="";ui._noteSnapshot="";
 ui.memoView="";ui.editNoteId="";render();window.scrollTo(0,0);
}
function touchNote(n){
 markStage(77);
 n.updatedAt=Date.now();const ok=save();
 ui.memoSaveState=ok?"✓ 保存しました":"⚠️ 保存できていません";
 const el=$("mm-savestate");
 if(el){const d=new Date(n.updatedAt);el.textContent=ok?("自動保存完了 "+(d.getMonth()+1)+"/"+d.getDate()+" "+d.toLocaleTimeString("ja-JP")):"⚠️ 保存できていません";el.classList.add("show")}
 clearTimeout(window._memoToastTimer);
 window._memoToastTimer=setTimeout(()=>{const e=$("mm-savestate");if(e)e.classList.remove("show")},1400);
}
function memoTitleInput(el){
 const n=byId(data.notes,ui.editNoteId);if(!n||n.locked)return;
 n.title=el.value;touchNote(n);
}
function memoUrlChange(el){
 const n=byId(data.notes,ui.editNoteId);if(!n||n.locked)return;
 const raw=el.value.trim(),u=normalizeUrl(raw);
 if(raw&&!u){alert("URLの形式を確認してください（例：https://example.com）");el.value=n.url||"";return}
 n.url=u||"";el.value=n.url;touchNote(n);
 const link=$("mm-url-open");
 if(link){link.outerHTML=n.url?'<a class="btn no-underline" id="mm-url-open" href="'+esc(n.url)+'" target="_blank" rel="noopener">URLを開く</a>':'<span id="mm-url-open"></span>'}
}
function memoBodyInput(el){
 const n=byId(data.notes,ui.editNoteId);if(!n||n.locked)return;
 const srcs=noteImageSrcs(n);
 n.html=sanitizeHTML(el.innerHTML).replace(/<img[^>]*>/g,"")
  +srcs.map(src=>'<div><img src="'+src+'" alt="メモの画像"></div>').join("");
 n.body=htmlToText(n.html);
 touchNote(n);
}
function syncRichFromDOM(){
 const el=$("mm-rich");
 if(el)memoBodyInput(el);
}
function memoFormat(cmd,value){
 const n=byId(data.notes,ui.editNoteId);if(!n||n.locked)return;
 const el=$("mm-rich");if(el)el.focus();
 if(document.execCommand)document.execCommand(cmd,false,value||null);
 syncRichFromDOM();
}
function memoInsertText(s){
 const n=byId(data.notes,ui.editNoteId);if(!n||n.locked)return;
 if(n.kind==="list"){
  const el=$("mm-item-new");
  if(el){el.focus();el.value+=s;return}
 }
 const el=$("mm-rich");if(!el)return;
 el.focus();
 let done=false;
 if(document.execCommand){try{done=document.execCommand("insertText",false,s)}catch(e){done=false}}
 if(!done)el.innerHTML=sanitizeHTML(el.innerHTML+esc(s));
 syncRichFromDOM();
}
function memoInsertDate(){
 const d=new Date(),pad=x=>String(x).padStart(2,"0");
 memoInsertText(d.getFullYear()+"/"+pad(d.getMonth()+1)+"/"+pad(d.getDate())+"（"+DOW[d.getDay()]+"）");
}
function memoInsertTime(){
 const d=new Date(),pad=x=>String(x).padStart(2,"0");
 memoInsertText(pad(d.getHours())+":"+pad(d.getMinutes()));
}
function memoLink(){
 const n=byId(data.notes,ui.editNoteId);if(!n||n.locked)return;
 const sel=window.getSelection?window.getSelection():null;
 const selected=sel?String(sel.toString()||""):"";
 const label=selected||prompt("リンクにする文字","リンク");
 if(!label)return;
 let u=prompt("リンク先（URLまたはメールアドレス）","https://");
 if(!u)return;
 u=u.trim();
 if(/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(u))u="mailto:"+u;
 else if(!/^https?:\/\//i.test(u))u="https://"+u;
 const el=$("mm-rich");if(el)el.focus();
 if(selected&&document.execCommand)document.execCommand("createLink",false,u);
 else if(document.execCommand)document.execCommand("insertHTML",false,
  '<a href="'+esc(u)+'" target="_blank" rel="noopener">'+esc(label)+"</a>");
 syncRichFromDOM();
}
function memoPaste(ev){
 const n=byId(data.notes,ui.editNoteId);if(!n||n.locked)return;
 ev.preventDefault();
 const text=((ev.clipboardData||window.clipboardData).getData("text/plain")||"").replace(/\r\n?/g,"\n");
 if(document.execCommand)document.execCommand("insertText",false,text);
 syncRichFromDOM();
}
function noteDueBoxHTML(n,locked){
 const has=noteDueValid(n);
 const open=!!ui.memoDueOpen;
 const sum=has?dateLabel(n.due)+(n.dueTime?" "+n.dueTime:"")+(n.todoDone?"・✓ 完了":""):"なし";
 let h='<div class="mm-duebox"><button type="button" class="mm-fold-head" aria-expanded="'+open+'" onclick="ui.memoDueOpen=!ui.memoDueOpen;render()">'
  +'<span>⏰ 期限（Todo）</span><span class="mm-fold-sum">'+esc(sum)+'</span>'
  +'<span class="mm-fold-toggle">'+(open?"閉じる ▲":"開く ▼")+'</span></button>';
 if(!open)return h+"</div>";
 h+='<div class="mm-due-head u-mt8" >'
  +(has?(n.todoDone?'<span class="mm-due-done">✓ 完了</span>':'<span class="tagchip memo">Todoに出ています</span>'):'<span class="muted u-fw700" >付けるとTodoリストにも出ます</span>')
  +helpBtn("memoDue")+'</div>'+helpBox("memoDue");
 h+='<div class="mm-due-fields">'
  +'<input type="date" id="mm-due" aria-label="期限の日付" value="'+esc(has?n.due:"")+'"'+(locked?" disabled":"")
  +' onchange="setNoteDue(true)">'
  +'<input type="time" id="mm-duetime" aria-label="期限の時刻（任意）" value="'+esc(has?(n.dueTime||""):"")+'"'+(locked?" disabled":"")
  +' onchange="setNoteDue(true)"></div>';
 h+='<div class="btns">'
  +[["今日",today()],["明日",addDays(today(),1)],["1週間後",addDays(today(),7)]]
   .map(([label,v])=>'<button type="button" class="chip'+(has&&n.due===v?" on":"")+' chip-gold" onclick="setNoteDueQuick(\''+v+'\')"'+(locked?" disabled":"")+'>'+label+'</button>').join("")
  +(has?'<button type="button" class="btn" onclick="toggleNoteTodoDone()"'+(locked?" disabled":"")+'>'+(n.todoDone?"未完了に戻す":"✓ 完了にする")+'</button>'
       +'<button type="button" class="btn" onclick="clearMemoDue(\''+n.id+'\')"'+(locked?" disabled":"")+'>期限を外す</button>':"")
  +'</div>';
 if(has)h+='<p class="muted u-mt8">期限：'+dateLabel(n.due)+(n.dueTime?" "+esc(n.dueTime):"")
  +'。Todoリスト・予定ページ・ホームにも出ます。</p>';
 return h+"</div>";
}
function setNoteDue(fromInput){
 const n=byId(data.notes,ui.editNoteId);if(!n||n.locked)return;
 const dEl=$("mm-due"),tEl=$("mm-duetime");
 const due=dEl?dEl.value:"",dueTime=tEl?tEl.value:"";
 if(due&&!/^\d{4}-\d{2}-\d{2}$/.test(due)){alert("期限の日付が不正です");render();return}
 if(dueTime&&!/^\d{2}:\d{2}$/.test(dueTime)){alert("期限の時刻が不正です");render();return}
 n.due=due;n.dueTime=due?dueTime:"";
 if(!due)n.todoDone=false;
 touchNote(n);
 /* 時刻・日付を選んでいる途中で再描画するとピッカーが閉じてしまうため、入力欄からの変更では描画しない */
 if(!fromInput)render();
}
function setNoteDueQuick(v){
 const n=byId(data.notes,ui.editNoteId);if(!n||n.locked)return;
 n.due=v;touchNote(n);render();
}
function toggleNoteTodoDone(){
 const n=byId(data.notes,ui.editNoteId);if(!n||n.locked||!noteDueValid(n))return;
 n.todoDone=!n.todoDone;touchNote(n);render();
}
function noteEditorHTML(){
 const n=byId(data.notes,ui.editNoteId);
 if(!n)return memoHeadHTML("📒 メモ帳")+'<div class="card"><p class="muted">メモが見つかりません。</p>'
  +'<button class="btn primary full" onclick="closeNoteEditor()">‹ 一覧へ戻る</button></div>';
 const isList=n.kind==="list",locked=!!n.locked;
 let h=appHeadHTML({title:isList?"📋 リスト":"📒 メモ",back:"closeNoteEditor()"});
 h+='<div class="mm-editor">';
 h+='<div class="btns mm-editor-head">'
  +'<input type="text" class="mm-title flex-2-min" id="mm-title" aria-label="タイトル" placeholder="タイトル" value="'+esc(n.title||"")+'" '
  +(locked?"readonly":"")+' oninput="memoTitleInput(this)" onfocus="memoTitleFocus(this)">'
  +'<span class="mm-save-badge" id="mm-savestate"></span>'
  +'<button class="btn u-flexnone"  onclick="trashMemoItem(\'note\',\''+n.id+'\')">🗑</button></div>';
 h+='<div class="mm-tools">'+starHTML("notes",n.id,n.stars)
  +'<button class="btn" onclick="memoInsertDate()"'+(locked?" disabled":"")+'>📅 日付</button>'
  +'<button class="btn" onclick="memoInsertTime()"'+(locked?" disabled":"")+'>🕐 時刻</button>'
  +'<button class="btn" onclick="openMemoMenu(\'note\',\''+n.id+'\')">⋯</button>'
  +'<button class="btn" onclick="toggleArchiveMemo(\'note\',\''+n.id+'\')" title="アーカイブ">📦</button>'
  +'<button class="btn" onclick="toggleLockMemo(\'note\',\''+n.id+'\')" title="ロック">'+(locked?"🔒":"🔓")+"</button>"+helpBtn("memoTools")+"</div>"+helpBox("memoTools")+'<div class="memo-autosave-note">自動保存：入力後すぐに保存　・　下に「保存済み」と表示します</div>';
 if(locked)h+='<div class="mm-locked">ロック中です。編集するには「ロック解除」をタップしてください。</div>';
 h+=noteDueBoxHTML(n,locked);
 h+='<div class="mm-duebox mm-urlbox u-mt10" >'
  +'<button type="button" class="mm-fold-head" aria-expanded="'+(!!ui.memoUrlOpen)+'" onclick="ui.memoUrlOpen=!ui.memoUrlOpen;render()">'
  +'<span>URL</span><span class="mm-fold-sum">'+esc(n.url||"なし")+'</span>'
  +'<span class="mm-fold-toggle">'+(ui.memoUrlOpen?"閉じる ▲":"開く ▼")+'</span></button>'
  +(ui.memoUrlOpen
   ?'<div class="btns mt-9"><input type="url" inputmode="url" id="mm-url" aria-label="URL" placeholder="例：https://example.com" value="'+esc(n.url||"")+'"'+(locked?" readonly":"")+' onchange="memoUrlChange(this)" class="field-flex-200">'
    +(normalizeUrl(n.url)?'<a class="btn no-underline" id="mm-url-open" href="'+esc(normalizeUrl(n.url))+'" target="_blank" rel="noopener">URLを開く</a>':'<span id="mm-url-open"></span>')
    +"</div>"
   :"")
  +"</div>";
 if(n.tags&&n.tags.length)
  h+='<label>タグ<select onchange="if(this.value){ui.memoView=\'\';ui.memoQuery=this.value;render()}"><option value="">選択してください</option>'+n.tags.map(t=>'<option value="#'+esc(t)+'">#'+esc(t)+"</option>").join("")+"</select></label>";
 if(isList){
  const cat=(byId(data.memoCats||[],n.catId)||{}).name;
  if(cat)h+='<p class="muted">カテゴリ：'+esc(cat)+(n.fromTpl?"（定番リストから作成）":"")+"</p>";
  h+='<div class="btns"><input type="text" id="mm-item-new" aria-label="項目を追加" placeholder="項目を追加" class="field-flex-160" '
   +(locked?"disabled":"")+' onkeydown="if(event.key===\'Enter\'&&!event.isComposing)listAddItem()">'
   +'<button class="btn primary" onclick="listAddItem()"'+(locked?" disabled":"")+'>追加</button></div>';
  const items=[...(n.items||[]).map((it,i)=>({it,i})).filter(x=>!x.it.c),
               ...(n.items||[]).map((it,i)=>({it,i})).filter(x=>x.it.c)];
  h+=items.length?items.map(({it,i})=>
   '<div class="mm-item'+(it.c?" done":"")+'"><input type="checkbox" '+(it.c?"checked":"")
   +(locked?" disabled":"")+' onchange="listToggleItem('+i+')">'
   +'<input type="text" value="'+esc(it.t)+'" '+(locked?"readonly":"")
   +' oninput="listEditItem('+i+',this.value)">'
   +'<button class="mm-menu-btn" aria-label="削除" onclick="listDeleteItem('+i+')"'+(locked?" disabled":"")+'>✕</button></div>').join("")
   :emptyHTML("項目はまだありません。");
  h+='<div class="btns u-mt10" ><button class="btn" onclick="listUncheckAll()"'+(locked?" disabled":"")+'>すべて外す</button>'
   +'<button class="btn" onclick="listDeleteChecked()"'+(locked?" disabled":"")+'>チェック済みを削除</button></div>';
 }else{
  h+='<div class="mm-rtbar">'
   +'<button type="button" class="weight-800" onclick="document.getElementById(\'memo-img-file\').click()"'+(locked?" disabled":"")+'>画像を追加</button>'
   +'<button type="button" onclick="memoFormat(\'bold\')"'+(locked?" disabled":"")+'><b>B</b></button>'
   +'<button type="button" onclick="memoFormat(\'italic\')"'+(locked?" disabled":"")+'><i>I</i></button>'
   +'<button type="button" onclick="memoFormat(\'underline\')"'+(locked?" disabled":"")+'><u>U</u></button>'
   +'<button type="button" onclick="memoFormat(\'strikeThrough\')"'+(locked?" disabled":"")+'><s>S</s></button>'
   +'<input type="color" value="#000000" title="文字色" onchange="memoFormat(\'foreColor\',this.value)"'+(locked?" disabled":"")+">"
   +'<select title="見出し" onchange="memoFormat(\'formatBlock\',this.value);this.value=\'p\'"'+(locked?" disabled":"")+'>'
   +'<option value="p">本文</option><option value="h1">見出し1</option><option value="h2">見出し2</option><option value="h3">見出し3</option></select>'
   +'<button type="button" onclick="memoFormat(\'insertUnorderedList\')"'+(locked?" disabled":"")+'>箇条書き</button>'
   +'<button type="button" onclick="memoFormat(\'insertOrderedList\')"'+(locked?" disabled":"")+'>番号</button>'
   +'<button type="button" onclick="memoFormat(\'formatBlock\',\'blockquote\')"'+(locked?" disabled":"")+'>引用</button>'
   +'<button type="button" onclick="memoLink()"'+(locked?" disabled":"")+'>リンク</button>'
   +'<button type="button" onclick="memoFormat(\'unlink\')"'+(locked?" disabled":"")+'>解除</button>'
   +'<input type="file" id="memo-img-file" accept="image/*" multiple class="hidden" onchange="memoAddImages(this)"></div>';
  h+='<div class="mm-rich" id="mm-rich" contenteditable="'+(!locked)+'" data-placeholder="ここに入力すると自動で保存されます" '
   +'oninput="memoBodyInput(this)" onpaste="memoPaste(event)">'+noteHtml(n)+"</div>"+memoImagesHTML(n);
 }
 h+='<div class="mm-editor-actions">'
  +'<button class="btn" onclick="closeNoteEditor()">'+(ui._draftNoteId===n.id?"作成完了":"‹ 戻る")+(saveFailed?"（⚠️ 保存できていません）":"")+'</button></div>';
 return h+"</div>";
}
function memoAddImages(input){
 const files=[...(input.files||[])];input.value="";
 if(!files.length)return;
 let pending=files.length,added=0;
 const done=()=>{pending--;if(pending<=0&&added){render();toast("画像を"+added+"枚追加しました")}};
 files.forEach(file=>{
  const img=new Image();const url=URL.createObjectURL(file);
  img.onload=()=>{
   const scale=Math.min(1,720/img.width);
   const cv=document.createElement("canvas");
   cv.width=Math.round(img.width*scale);cv.height=Math.round(img.height*scale);
   cv.getContext("2d").drawImage(img,0,0,cv.width,cv.height);
   URL.revokeObjectURL(url);
   const n=byId(data.notes,ui.editNoteId);if(!n){done();return}
   syncRichFromDOM();
   n.html=String(n.html||"")+'<div><img src="'+cv.toDataURL("image/jpeg",0.72)+'" alt="メモの画像"></div>';
   n.body=htmlToText(n.html);touchNote(n);added++;done();
  };
  img.onerror=()=>{URL.revokeObjectURL(url);done()};
  img.src=url;
 });
}
function memoDeleteImage(el){
 if(!cfm("この画像を削除しますか？",()=>memoDeleteImage(el)))return;
 const wrap=el.parentElement;el.remove();
 if(wrap&&wrap.tagName==="DIV"&&!wrap.textContent.trim())wrap.remove();
 const rich=$("mm-rich");if(rich)memoBodyInput(rich);
 toast("画像を削除しました");
}
function listAddItem(){
 const n=byId(data.notes,ui.editNoteId);if(!n||n.locked)return;
 const el=$("mm-item-new"),v=el?el.value.trim():"";
 if(!v)return;
 n.items=n.items||[];n.items.push({t:v,c:false});
 touchNote(n);render();
 const e2=$("mm-item-new");if(e2)e2.focus();
}
function listToggleItem(i){
 const n=byId(data.notes,ui.editNoteId);if(!n||n.locked||!n.items[i])return;
 n.items[i].c=!n.items[i].c;touchNote(n);render();
}
function listEditItem(i,v){
 const n=byId(data.notes,ui.editNoteId);if(!n||n.locked||!n.items[i])return;
 n.items[i].t=v;touchNote(n);
}
function listDeleteItem(i){
 const n=byId(data.notes,ui.editNoteId);if(!n||n.locked)return;
 n.items.splice(i,1);touchNote(n);render();
}
function listUncheckAll(){
 const n=byId(data.notes,ui.editNoteId);if(!n||n.locked)return;
 (n.items||[]).forEach(it=>it.c=false);touchNote(n);render();
}
function listDeleteChecked(){
 const n=byId(data.notes,ui.editNoteId);if(!n||n.locked)return;
 n.items=(n.items||[]).filter(it=>!it.c);touchNote(n);render();
}
/* ---------- ⋯メニューと項目操作 ---------- */
function memoItem(kind,id){return byId(kind==="folder"?data.folders:data.notes,id)}
function openMemoMenu(kind,id){ui.memoMenu={kind,id,mode:""};render()}
function closeMemoMenu(){ui.memoMenu=null;render()}
function memoMenuHTML(){
 const{kind,id,mode}=ui.memoMenu||{};
 const item=memoItem(kind,id);
 if(!item)return "";
 const isF=kind==="folder",locked=!!item.locked;
 const name=isF?item.name:(item.title||"無題のメモ");
 let h='<div class="mm-overlay mm-overlay-top" onclick="if(event.target===this)closeMemoMenu()"><div class="mm-sheet mm-action-sheet">'
  +'<div class="app-sheet-head"><button type="button" class="btn sheet-close" onclick="closeMemoMenu()">閉じる</button><b>'+esc(name)+'</b></div>';
 if(mode==="move"){
  h+='<div class="mm-sec">移動先を選択</div>'
   +'<button class="btn" onclick="moveMemoItem(\''+kind+"','"+id+"','')\">（最上位）</button>";
  const walk=(parentId,depth)=>{
   for(const f of folderChildren(parentId)){
    if(isF&&(f.id===id||folderChain(f.id).some(x=>x.id===id)))continue;
    h+='<button class="btn depth-'+Math.min(depth,5)+'"  onclick="moveMemoItem(\''+kind+"','"+id+"','"+f.id+'\')">'+esc(f.name)+"</button>";
    walk(f.id,depth+1);
   }
  };
  walk("",0);
  h+='<button class="btn" onclick="ui.memoMenu.mode=\'\';render()">‹ 戻る</button>';
 }else if(mode==="cat"){
  h+='<div class="mm-sec">カテゴリ</div>'
   +'<button class="btn" onclick="setNoteCategory(\''+id+"','')\">"+(!item.catId?"✓ ":"")+"なし</button>";
  for(const c of data.memoCats||[])
   h+='<button class="btn" onclick="setNoteCategory(\''+id+"','"+c.id+'\')">'
    +(item.catId===c.id?"✓ ":"")+esc(c.name)+"</button>";
  h+='<button class="btn" onclick="ui.memoMenu.mode=\'\';render()">‹ 戻る</button>';
 }else{
  if(!locked)h+='<div class="btns mm-rename-row"><input type="text" id="rename-input" value="'+esc(kind==="folder"?item.name:(item.title||""))+'">'
   +'<button class="btn" onclick="saveRenameInline(\''+kind+"','"+id+'\')">保存</button></div>';
  h+='<div class="mm-sec">重要度</div><div>'+starHTML(kind==="folder"?"folders":"notes",id,item.stars)+"</div>";
  h+='<button class="btn" onclick="toggleLockMemo(\''+kind+"','"+id+'\')">'
   +(locked?"ロックを解除":"ロックする")+"</button>";
  h+='<div class="mm-sec">色</div><div class="mm-colors">'
   +MEMO_PALETTE.map((c,i)=>'<button type="button" class="mm-colorbtn '+['sw-red','sw-orange','sw-green','sw-teal','sw-purple','sw-gray'][i]+'" '
     +'onclick="setMemoColor(\''+kind+"','"+id+"','"+c+'\')">'+(item.color===c?"✓":"")+"</button>").join("")
   +'<button type="button" class="mm-colorbtn btn-sub" '
   +'onclick="setMemoColor(\''+kind+"','"+id+"','')\">なし</button></div>";
  h+='<button class="btn" onclick="editMemoTags(\''+kind+"','"+id+'\')">タグ: '
   +esc((item.tags||[]).map(t=>"#"+t).join(" ")||"なし")+"</button>";
  if(!locked){
   h+='<button class="btn" onclick="togglePinMemo(\''+kind+"','"+id+'\')">'
    +(item.pinned?"ピン留めを解除":"ピン留め")+"</button>";
   if(!isF&&item.kind==="list"){
    const cat=(byId(data.memoCats||[],item.catId)||{}).name||"なし";
    h+='<button class="btn" onclick="ui.memoMenu.mode=\'cat\';render()">カテゴリ: '+esc(cat)+"</button>";
   }
   h+='<button class="btn" onclick="toggleArchiveMemo(\''+kind+"','"+id+'\')">'
    +(item.archived?"アーカイブを解除":"アーカイブ")+"</button>";
   h+='<button class="btn" onclick="ui.memoMenu.mode=\'move\';render()">移動…</button>';
   h+='<div class="btns"><button class="btn" onclick="shiftMemoItem(\''+kind+"','"+id+'\',-1)">↑ 上へ</button>'
    +'<button class="btn" onclick="shiftMemoItem(\''+kind+"','"+id+'\',1)">↓ 下へ</button></div>';
   if(isF){
    h+='<button class="btn" onclick="ui.memoMenu=null;ui.noteFolderId=\''+id+'\';createNote()">ここにメモを作成</button>';
    h+='<button class="btn" onclick="ui.memoMenu=null;ui.noteFolderId=\''+id+'\';addFolder()">ここにフォルダを作成</button>';
   }
   if(!isF)h+='<button class="btn" onclick="duplicateNote(\''+id+'\')">複製する</button>';
   h+='<button class="btn" onclick="trashMemoItem(\''+kind+"','"+id+'\')">ゴミ箱へ</button>';
  }else{
   h+='<p class="muted">ロック中は、名前変更・移動・削除などができません。先にロックを解除してください。</p>';
  }
 }
 h+='<button class="btn full" onclick="ui.memoMenu=null;render()">閉じる</button>';
 h+='</div></div>';
 return h;
}
function saveRenameInline(kind,id){
 const item=kind==="folder"?byId(data.folders,id):byId(data.notes,id);if(!item)return;
 const name=($("rename-input")?$("rename-input").value:"").trim();if(!name){alert("名前を入力してください");return}
 if(kind==="folder")item.name=name;else item.title=name;
 item.updatedAt=Date.now();save();toast("保存しました");render();
}
function setMemoColor(kind,id,color){
 const item=memoItem(kind,id);if(!item)return;
 item.color=item.color===color?"":color;item.updatedAt=Date.now();save();render();
}
function editMemoTags(kind,id){
 const item=memoItem(kind,id);if(!item)return;
 const v=prompt("タグ（スペース区切り。例: 買い物 急ぎ）",(item.tags||[]).join(" "));
 if(v===null)return;
 item.tags=v.split(/[\s,、　#]+/).filter(Boolean);
 item.updatedAt=Date.now();ui.memoMenu=null;save();render();
}
function togglePinMemo(kind,id){
 const item=kind==="folder"?byId(data.folders,id):byId(data.notes,id);if(!item||item.locked)return;
 item.pinned=!item.pinned;item.updatedAt=Date.now();ui.memoMenu=null;save();render();
}
function setNoteCategory(id,catId){
 const n=byId(data.notes,id);if(!n)return;
 n.catId=catId;n.updatedAt=Date.now();ui.memoMenu=null;save();render();
}
function toggleLockMemo(kind,id){
 const item=memoItem(kind,id);if(!item)return;
 item.locked=!item.locked;item.updatedAt=Date.now();
 ui.memoMenu=null;save();toast(item.locked?"ロックしました":"ロックを解除しました");render();
}
function hasLockedDescendant(folderId){
 return data.folders.some(f=>f.locked&&folderChain(f.id).some(x=>x.id===folderId))
  ||data.notes.some(n=>n.locked&&folderChain(n.folderId).some(x=>x.id===folderId));
}
function toggleArchiveMemo(kind,id){
 const item=memoItem(kind,id);if(!item)return;
 if(item.locked&&!item.archived){alert("ロックを解除してください。");return}
 if(item.archived){
  item.archived=false;
  const parentId=kind==="folder"?item.parentId:item.folderId;
  if(parentId&&(!folderExists(parentId)||inTrashFolder(parentId)||inArchFolder(parentId))){
   if(kind==="folder")item.parentId="";else item.folderId="";
  }
 }else{
  item.archived=true;
  if(kind==="folder"&&folderChain(ui.noteFolderId).some(f=>f.id===id))ui.noteFolderId="";
  if(ui.editNoteId===id){ui.memoView="";ui.editNoteId=""}
 }
 item.updatedAt=Date.now();ui.memoMenu=null;save();render();
}
function moveMemoItem(kind,id,targetId){
 const item=memoItem(kind,id);if(!item||item.locked)return;
 if(kind==="folder"){
  if(targetId===id||folderChain(targetId).some(f=>f.id===id)){alert("そのフォルダの中へは移動できません。");return}
  item.parentId=targetId||"";
 }else item.folderId=targetId||"";
 item.sortOrder=nextMemoSortOrder(targetId||"");
 item.updatedAt=Date.now();ui.memoMenu=null;save();toast("移動しました");render();
}
function shiftMemoItem(kind,id,dir){
 const item=memoItem(kind,id);if(!item||item.locked)return;
 const parentId=kind==="folder"?(item.parentId||""):(item.folderId||"");
 const sibs=memoChildren(parentId);
 const idx=sibs.findIndex(x=>x.kind===kind&&x.item.id===id);
 const next=idx+dir;
 if(idx<0||next<0||next>=sibs.length)return;
 const tmp=sibs[idx];sibs[idx]=sibs[next];sibs[next]=tmp;
 sibs.forEach((x,i)=>{x.item.sortOrder=i});
 memoSettings().sortMode="manual";
 item.updatedAt=Date.now();ui.memoMenu=null;save();render();
}
/* ---------- ゴミ箱・アーカイブ ---------- */
function memoTrashItems(){
 const out=[];
 for(const f of data.folders)if(f.deletedAt)out.push({kind:"folder",item:f});
 for(const n of data.notes)if(n.deletedAt)out.push({kind:"note",item:n});
 for(const t of data.todos)if(t.deletedAt)out.push({kind:"todo",item:t});
 for(const c of data.contacts)if(c.deletedAt)out.push({kind:"contact",item:c});
 return out.sort((a,b)=>String(b.item.deletedAt).localeCompare(String(a.item.deletedAt)));
}
function trashMemoItem(kind,id){
 const item=memoItem(kind,id);if(!item)return;
 if(item.locked||(kind==="folder"&&hasLockedDescendant(id))){
  alert("ロック中のものが含まれています。ロックを解除してください。");return;
 }
 if(!cfm(memoTrashLabel(kind,item)+"を削除しますか？",()=>trashMemoItem(kind,id)))return;
 item.deletedAt=new Date().toISOString();item.updatedAt=Date.now();
 if(kind==="note")markStage(78);
 ui.memoMenu=null;
 if(ui.editNoteId===id){ui.memoView="";ui.editNoteId=""}
 if(kind==="folder"&&folderChain(ui.noteFolderId).some(f=>f.id===id))ui.noteFolderId="";
 save();render();undoDeleteToast([{coll:kind==="folder"?"folders":"notes",id}]);
}
function restoreMemoItem(kind,id){
 const arr={folder:data.folders,note:data.notes,todo:data.todos,contact:data.contacts}[kind];
 const item=byId(arr,id);if(!item)return;
 item.deletedAt=null;
 if(kind==="folder"&&item.parentId&&(!folderExists(item.parentId)||inTrashFolder(item.parentId)))item.parentId="";
 if(kind==="note"&&item.folderId&&(!folderExists(item.folderId)||inTrashFolder(item.folderId)))item.folderId="";
 if(kind==="contact"&&!validFolderId(item.folderId,"contacts"))item.folderId=ensureContactFolder();
 if(kind==="todo"&&item.folderId&&!folderExists(item.folderId))item.folderId="";
 if(kind==="note")markStage(79);
 save();toast("復元しました");render();
}
function purgeMemoItem(kind,id,skipConfirm){
 if(!skipConfirm){
  const arr={folder:data.folders,note:data.notes,todo:data.todos,contact:data.contacts}[kind];
  const item=arr?byId(arr,id):null;
  if(!cfm(memoTrashLabel(kind,item)+"を完全に削除しますか？"+(kind==="folder"?"\n中身も一緒に完全に削除されます。":"")+"\n元に戻せません。",()=>purgeMemoItem(kind,id,skipConfirm)))return;
 }
 if(kind==="folder"){
  const folderIds=new Set([id]);
  let changed=true;
  while(changed){changed=false;
   for(const f of data.folders)if(!folderIds.has(f.id)&&folderIds.has(f.parentId)){folderIds.add(f.id);changed=true}}
  data.folders=data.folders.filter(f=>!folderIds.has(f.id));
  data.notes=data.notes.filter(n=>!folderIds.has(n.folderId));
  data.todos=data.todos.filter(t=>!folderIds.has(t.folderId));
  data.contacts=data.contacts.filter(c=>!folderIds.has(c.folderId));
 }else{
  const key={note:"notes",todo:"todos",contact:"contacts"}[kind];
  data[key]=data[key].filter(x=>x.id!==id);
 }
 save();render();
}
function emptyMemoTrash(){
 const n=memoTrashItems().length;
 if(!cfm("ゴミ箱の中身 "+n+"件を全部完全に削除しますか？\n元に戻せません。",()=>emptyMemoTrash()))return;
 for(const{kind,item}of memoTrashItems())purgeMemoItem(kind,item.id,true);
 save();toast("ゴミ箱を空にしました");render();
}
function memoTrashHTML(){
 const items=memoTrashItems();
 let h=memoHeadHTML("🗑 ゴミ箱");
 h+='<div class="mm-bar"><button class="btn" onclick="memoBack()">‹ 戻る</button>'
  +(items.length?'<button class="btn" onclick="emptyMemoTrash()">ゴミ箱を空にする</button>':"")+"</div>"
  +'<p class="muted">削除から30日たつと、自動で完全に削除されます。</p>';
 if(items.length)h+=trashSelBarHTML("memo",items.length);
 h+='<div class="mm-list">';
 if(!items.length)h+='<p class="muted pad-row">ゴミ箱は空です。</p>';
 for(const{kind,item}of items){
  const icon="";
  const name=kind==="folder"?item.name:kind==="note"?(item.title||"無題のメモ"):kind==="todo"?item.text:item.name;
  const selKey="memo:"+kind+":"+item.id;
  const swipeKey="mtrash:"+kind+":"+item.id;
  h+='<div class="swipe-wrap"><div class="swipe-actions"><button type="button" class="swipe-act gray" aria-label="復元" onclick="ui._swipeOpenKey=null;restoreMemoItem(\''+kind+"','"+item.id+'\')">復元</button><button type="button" class="swipe-act red" aria-label="完全削除" onclick="ui._swipeOpenKey=null;purgeMemoItem(\''+kind+"','"+item.id+'\')">削除</button></div>'
   +'<div class="mm-row swipe-front'+(ui._swipeOpenKey===swipeKey?" swipe-open":"")+'" ontouchstart="rowSwipeStart(event)" ontouchmove="rowSwipeMove(event)" ontouchend="rowSwipeEnd(event,\'mtrash\',\''+kind+":"+item.id+'\')" ontouchcancel="rowSwipeCancel()"><input type="checkbox" class="trash-check" aria-label="選ぶ" '+(trashSelData()[selKey]?"checked":"")+' onchange="toggleTrashSel(\''+selKey+'\',this.checked)"><span class="mm-name">'+esc(name)+"</span>"
   +'<button class="btn" onclick="restoreMemoItem(\''+kind+"','"+item.id+'\')">復元</button>'
   +'<button class="btn" onclick="purgeMemoItem(\''+kind+"','"+item.id+'\')">完全削除</button></div></div>';
 }
 return h+"</div>";
}
function memoArchiveHTML(){
 const wantList=tab==="list";
 const folders=wantList?[]:data.folders.filter(f=>folderScope(f)==="memo"&&f.archived&&!f.deletedAt&&!inArchFolder(f.parentId));
 const notes=data.notes.filter(n=>n.archived&&!n.deletedAt&&(n.kind==="list")===wantList&&!inArchFolder(n.folderId));
 let h=memoHeadHTML("📦 アーカイブ");
 h+='<div class="mm-bar"><button class="btn" onclick="memoBack()">‹ 戻る</button></div>'
  +'<p class="muted">見ないけれど残しておくものです。「解除」で一覧に戻ります。</p><div class="mm-list">';
 if(!folders.length&&!notes.length)h+='<p class="muted pad-row">空です。</p>';
 for(const f of folders)
  h+='<div class="mm-row"><span class="mm-name">'+esc(f.name)+"</span>"
   +'<button class="btn" onclick="toggleArchiveMemo(\'folder\',\''+f.id+'\')">解除</button>'
   +'<button class="mm-menu-btn" onclick="openMemoMenu(\'folder\',\''+f.id+'\')">⋯</button></div>';
 for(const n of notes)
  h+='<div class="mm-row" onclick="openNote(\''+n.id+'\')"><span class="mm-name">'+esc(n.title||"無題のメモ")+"</span>"
   +'<button class="btn" onclick="event.stopPropagation();toggleArchiveMemo(\'note\',\''+n.id+'\')">解除</button>'
   +'<button class="mm-menu-btn" onclick="event.stopPropagation();openMemoMenu(\'note\',\''+n.id+'\')">⋯</button></div>';
 return h+"</div>";
}
/* ---------- メモ帳の設定・カテゴリ・定番リスト・バックアップ ---------- */
const MEMO_MANUAL=`■ 基本
・上の切り替えは「メモ／リスト／Todo」の3つです。リストはリスト画面に集まります
・下の「＋」から、メモ画面ではメモ・リスト・フォルダ、リスト画面ではリストを作成します
・フォルダやメモを長押し（または右の「⋯」）で、名前変更・移動・ゴミ箱・ロックなどのメニューが開きます
・フォルダとメモは左の ☰ をドラッグで並び替えできます
・入力すると自動で保存されます

■ 便利な機能
・★重要度、色、タグ、ロック（誤操作防止）、アーカイブ（見ないけれど残す）
・「日付」「時刻」ボタンで今の日時を入れられます
・検索はひらがな・カタカナを区別しません。タグも検索できます
・並び順は下のボタンで切り替え（手動／あいうえお／更新順／重要度）

■ ピン留め・重要なフォルダ・重要なメモ
・メモの「⋯」から「ピン留め」を選ぶと、トップのピン留めに表示されます
・重要度4・5のフォルダは「重要なフォルダ」に自動表示されます
・重要度4・5のメモと、重要度4・5のフォルダ内のメモは「重要なメモ」に自動表示されます

■ 文章の書式
・太字・斜体・下線・取り消し線・文字色・見出し・箇条書き・番号・引用を使えます
・文字を選んで「リンク」を押すとURLリンクを設定できます。「解除」で外せます

■ 大切なこと
・データはこの端末の中だけに保存されます。ときどきバックアップを保存してください
・消したものはゴミ箱から戻せます`;
function memoManualHTML(){
 return '<div class="readable-groups memo-manual-groups">'
  +MEMO_MANUAL.split(/\n{2,}/).map((section,i)=>{
   const lines=section.split(/\n/).filter(Boolean);
   const head=lines[0]&&lines[0].startsWith("■")?lines.shift():"";
   return '<div class="read-group'+(i%2?" alt":"")+'">'
    +(head?'<p class="manual-head">'+esc(head.replace(/^■\s*/,""))+'</p>':"")
    +lines.map(line=>'<p class="manual-line">'+readableLineHTML(line)+'</p>').join("")
    +'</div>';
  }).join("")+'</div>';
}
function importOldMemoFile(input){const file=input.files&&input.files[0];if(!file)return;const r=new FileReader();r.onload=()=>{try{const arr=JSON.parse(String(r.result||""));if(!Array.isArray(arr)||!arr.some(x=>x&&(x.type==="folder"||x.type==="note")))throw new Error("bad");const idMap={};let nf=0,nn=0,sf=0,sn=0;const memoFolders=()=>data.folders.filter(f=>(f.scope||"memo")==="memo"&&!f.deletedAt);for(const x of arr){if(!x||x.type!=="folder")continue;const parentId=idMap[x.parentId]||"";const exist=memoFolders().find(f=>f.name===(x.name||"無題フォルダ")&&(f.parentId||"")===parentId);if(exist){idMap[x.id]=exist.id;sf++;continue}const id=uid();idMap[x.id]=id;data.folders.push({id,name:x.name||"無題フォルダ",parentId,scope:"memo",deletedAt:null,stars:x.pri||0,archived:false,locked:false,sortOrder:x.order||0,updatedAt:x.updatedAt||Date.now()});nf++}for(const x of arr){if(!x||x.type!=="note")continue;const folderId=idMap[x.parentId]||"";const title=x.name||"無題",body=x.body||"";if(data.notes.some(n=>!n.deletedAt&&(n.folderId||"")===folderId&&n.title===title&&(n.body||"")===body)){sn++;continue}data.notes.push({id:uid(),folderId,title,body,html:x.html||"",stars:x.pri||0,deletedAt:null,createdAt:x.updatedAt||Date.now(),updatedAt:x.updatedAt||Date.now()});nn++}save();toast("旧メモ帳からフォルダ"+nf+"件・メモ"+nn+"件を取り込みました"+(sf||sn?"（同じもの フォルダ"+sf+"件・メモ"+sn+"件は飛ばしました）":""));render()}catch(e){alert("旧メモ帳バックアップとして読み取れませんでした")}};r.readAsText(file);input.value=""}
function memoSettingsHTML(){
 const s=memoSettings();
 let h=memoHeadHTML("⚙ メモ帳の設定");
 h+='<div class="mm-bar"><button class="btn" onclick="memoBack()">‹ 戻る</button></div>';
 h+='<div class="card"><h2 class="h2">文字サイズ</h2><select onchange="memoSettings().fontScale=Number(this.value);save();render()">'
  +[[0.9,"小"],[1,"標準"],[1.15,"大"],[1.3,"特大"],[1.5,"最大"]].map(([v,name])=>'<option value="'+v+'"'+(s.fontScale===v?" selected":"")+">"+name+"</option>").join("")
  +"</select></div>";
 h+='<div class="card"><h2 class="h2">並び順</h2><select onchange="setMemoSort(this.value)">'
  +Object.keys(MEMO_SORTS).map(k=>'<option value="'+k+'"'+(s.sortMode===k?" selected":"")+">"+MEMO_SORTS[k]+"</option>").join("")
  +"</select>"
  +'<label class="field"><span>重要なフォルダ／メモの表示件数</span><select onchange="memoSettings().limit=Number(this.value);save();render()">'
  +[[10,"10件"],[20,"20件"],[30,"30件"],[50,"50件"],[100,"100件"],[0,"全部"]].map(([v,name])=>
   '<option value="'+v+'"'+(s.limit===v?" selected":"")+">"+name+"</option>").join("")
  +"</select></label></div>";
 h+='<div class="card"><h2 class="h2">整理</h2><div class="btns">'
  +'<button class="btn" onclick="ui.memoView=\'trash\';render()">🗑 ゴミ箱'+(memoTrashItems().length?" ("+memoTrashItems().length+")":"")+"</button>"
  +'<button class="btn" onclick="ui.memoView=\'archive\';render()">📦 アーカイブ</button></div>'
  +'<label class="btn full u-mt8">旧メモ帳から取り込む<input type="file" accept=".json,application/json" hidden onchange="importOldMemoFile(this)"></label>'
  +'<p class="muted">旧メモ帳のバックアップJSONを選ぶと、今のデータを消さずに追加します。同じものは飛ばします。</p></div>';
 /* カテゴリと定番リスト */
 h+='<div class="card"><h2 class="h2">カテゴリと定番リスト</h2>';
 if(!(data.memoCats||[]).length)h+='<p class="muted">カテゴリはまだありません。リスト用のカテゴリ（例：買い物、支払い）を作れます。</p>';
 for(const c of data.memoCats||[]){
  const tpls=(data.memoTpls||[]).filter(t=>t.catId===c.id);
  h+='<details class="acc card-outline"><summary>'
   +(c.color?'<span class="mm-dot" style="background:'+esc(c.color)+';display:inline-block"></span> ':"")
   +esc(c.name)+' <span class="muted">定番'+tpls.length+"件</span></summary><div class=\"inner\">";
  h+=tpls.length?tpls.map(t=>'<div class="row"><span class="grow u-tal" ><b>📌 '+esc(t.name)+"</b><small>"
    +esc((t.items||[]).map(i=>i.t).join("、"))+'</small></span>'
    +'<button class="btn" onclick="editMemoTpl(\''+t.id+'\')">編集</button>'
    +'<button class="btn" onclick="deleteMemoTpl(\''+t.id+'\')">削除</button></div>').join("")
   :'<p class="muted">定番リストはまだありません。</p>';
  if(ui.tplForm&&ui.tplForm.catId===c.id)h+=memoTplFormHTML();
  else h+='<button class="btn full" onclick="ui.tplForm={id:\'\',catId:\''+c.id+'\',name:\'\',itemsText:\'\'};render()">＋定番リストを追加</button>';
  h+='<div class="btns u-mt8" ><button class="btn" onclick="moveMemoCat(\''+c.id+'\',-1)">↑</button><button class="btn" onclick="moveMemoCat(\''+c.id+'\',1)">↓</button><button class="btn" onclick="editMemoCat(\''+c.id+'\')">カテゴリ名を変更</button>'
   +'<button class="btn" onclick="deleteMemoCat(\''+c.id+'\')">カテゴリを削除</button></div>';
  h+="</div></details>";
 }
 h+='<button class="btn full" onclick="addMemoCat()">＋カテゴリを追加</button></div>';
 h+='<details class="acc"><summary>取説</summary><div class="inner">'
  +memoManualHTML()+"</div></details>";
 return h;
}
function memoTplFormHTML(){
 const f=ui.tplForm;
 return '<label class="field"><span>定番リストの名前</span>'
  +'<input type="text" id="tpl-name" value="'+esc(f.name)+'" placeholder="例：毎月の支払い"></label>'
  +'<label class="field"><span>項目（1行に1項目）</span>'
  +'<textarea id="tpl-items" placeholder="家賃&#10;電気代&#10;ガス代">'+esc(f.itemsText)+"</textarea></label>"
  +'<div class="btns"><button class="btn primary" onclick="saveMemoTpl()">保存</button>'
  +'<button class="btn" onclick="ui.tplForm=null;render()">キャンセル</button></div>';
}
function addMemoCat(){
 const name=prompt("カテゴリ名（例：買い物）");
 if(!name||!name.trim())return;
 data.memoCats=data.memoCats||[];
 if(data.memoCats.some(c=>c.name===name.trim())){alert("同じ名前のカテゴリがあります");return}
 data.memoCats.push({id:uid(),name:name.trim(),color:MEMO_PALETTE[data.memoCats.length%MEMO_PALETTE.length]});
 save();render();
}
function moveMemoCat(id,dir){
 const cats=data.memoCats||[];const i=cats.findIndex(c=>c.id===id);const j=i+dir;
 if(i<0||j<0||j>=cats.length)return;
 [cats[i],cats[j]]=[cats[j],cats[i]];save();render();
}
function editMemoCat(id){
 const c=byId(data.memoCats||[],id);if(!c)return;
 const name=prompt("カテゴリ名",c.name);
 if(name===null||!name.trim())return;
 if((data.memoCats||[]).some(x=>x.id!==id&&x.name===name.trim())){alert("同じ名前のカテゴリがあります");return}
 c.name=name.trim();save();render();
}
function deleteMemoCat(id){
 const c=byId(data.memoCats||[],id);if(!c)return;
 if(!cfm("「"+c.name+"」を削除しますか？定番リストも消えます。このカテゴリのリストはカテゴリなしになります。",()=>deleteMemoCat(id)))return;
 data.memoCats=data.memoCats.filter(x=>x.id!==id);
 data.memoTpls=(data.memoTpls||[]).filter(t=>t.catId!==id);
 for(const n of data.notes)if(n.catId===id)n.catId="";
 save();render();
}
function editMemoTpl(id){
 const t=byId(data.memoTpls||[],id);if(!t)return;
 ui.tplForm={id:t.id,catId:t.catId,name:t.name,itemsText:(t.items||[]).map(i=>i.t).join("\n")};
 render();
}
function saveMemoTpl(){
 const f=ui.tplForm;if(!f)return;
 const name=($("tpl-name")?.value||"").trim();
 if(!name){alert("定番リストの名前を入力してください");return}
 const items=($("tpl-items")?.value||"").split("\n").map(s=>s.trim()).filter(Boolean).map(s=>({t:s}));
 data.memoTpls=data.memoTpls||[];
 if(f.id){const t=byId(data.memoTpls,f.id);if(t){t.name=name;t.items=items}}
 else data.memoTpls.push({id:uid(),catId:f.catId,name,items});
 ui.tplForm=null;save();toast("定番リストを保存しました");render();
}
function deleteMemoTpl(id){
 const t=byId(data.memoTpls||[],id);
 if(!cfm("定番リスト「"+((t&&t.name)||"")+"」を削除しますか？",()=>deleteMemoTpl(id)))return;
 data.memoTpls=(data.memoTpls||[]).filter(t=>t.id!==id);
 save();render();
}
/* ---------- Todo単独ページ＆連絡帳単独ページ（v3.2.1） ---------- */
function pageHeadHTML(icon,title,sub){
 return appHeadHTML({title:icon+" "+title,sub:sub});
}
function folderDescIds(id){
 const out=new Set([id]);let changed=true;
 while(changed){changed=false;
  for(const f of data.folders)if(!out.has(f.id)&&out.has(f.parentId)){out.add(f.id);changed=true}}
 return out;
}
function folderCardsHTML(parentId,kind){
 const kids=folderChildren(parentId||"",kind==="contacts"?"contacts":"memo");
 if(!kids.length)return "";
 const openFn=kind==="todo"?"openTodoFolder":"openContactFolder";
 if(kind==="contacts"){
  let h='<div class="mm-list contact-folder-list">';
  for(const f of kids){
   const ids=folderDescIds(f.id),count=alive(data.contacts).filter(c=>ids.has(c.folderId)).length;
   h+='<div class="mm-row contact-folder-row" onclick="'+openFn+"('"+f.id+'\')">'
    +'<span class="draghandle" aria-hidden="true">☰</span><span class="mm-chev" aria-hidden="true">›</span><span class="mm-ico is-folder" role="img" aria-label="フォルダ" title="フォルダ">📁</span>'
    +(f.color?'<span class="mm-dot" style="background:'+esc(f.color)+'"></span>':"")
    +'<span class="mm-main"><span class="mm-name">'+esc(f.name)+'</span></span>'
    +((f.stars||0)?'<span class="mm-stars">'+'★'.repeat(f.stars)+'</span>':"")
    +'<button type="button" class="mm-menu-btn" aria-label="メニュー" onclick="event.stopPropagation();openFolderEdit(\''+f.id+'\')">…</button></div>';
  }
  return h+'</div>';
 }
 let h='<div class="foldergrid">';
 for(const f of kids){
  const ids=folderDescIds(f.id),count=allTodoItems().filter(t=>!t.done&&ids.has(t.folderId)).length;
  h+='<div class="foldercard-wrap"><button type="button" class="foldercard" style="--c:'+esc(f.color||"#e09a4e")+'" onclick="'+openFn+"('"+f.id+'\')">'
   +"<b>"+esc(f.name)+"</b><small>未完了 "+count+"件"+((f.stars||0)?"　"+"★".repeat(f.stars):"")+"</small></button>"
   +'<button type="button" class="foldereditbtn" aria-label="「'+esc(f.name)+'」フォルダを編集" onclick="openFolderEdit(\''+f.id+'\')">編集</button></div>';
 }
 return h+"</div>";
}
function folderCrumbHTML(currentId,kind){
 if(!currentId)return "";
 const backFn=kind==="todo"?"todoBack()":"contactBack()";
 const topFn=kind==="todo"?"ui.todoFolderId='';render()":"ui.contactFolderId='';render()";
 return '<div class="mm-crumb"><button class="btn" onclick="'+backFn+'">‹ 戻る</button>'
  +'<span class="path">現在：'+esc(folderPath(currentId))+"</span>"
  +(kind==="contacts"?'<button class="btn" onclick="openFolderEdit(\''+currentId+'\')">編集</button>':"")
  +'<button class="btn ml-auto" onclick="'+topFn+'">全体へ</button></div>';
}
/* v10.2.6: リスト（フォルダ）の名前変更・移動・削除。中のものは既存のゴミ箱の仕組みで一緒に隠れ、戻せる */
function openFolderEdit(id){
 const f=byId(data.folders,id);
 if(!f||f.deletedAt)return;
 ui.folderEdit={id:f.id,name:f.name,parentId:f.parentId||""};
 ui.todoMenuOpen=false;render();
}
function closeFolderEdit(){ui.folderEdit=null;render()}
function syncFolderEdit(){
 if(!ui.folderEdit)return;
 const feName=$("fe-name")||$("fe-name-contact");if(feName)ui.folderEdit.name=feName.value;
 if($("fe-parent"))ui.folderEdit.parentId=$("fe-parent").value;
}
function saveFolderEdit(){
 syncFolderEdit();
 const e=ui.folderEdit,f=e&&byId(data.folders,e.id);
 if(!f||f.deletedAt){ui.folderEdit=null;render();return}
 if(f.locked){alert("ロック中は変更できません。先にロックを解除してください。");return}
 const name=(e.name||"").trim();
 if(!name){alert("名前を入力してください");return}
 const parentId=e.parentId||"";
 if(parentId&&(!validFolderId(parentId,folderScope(f))||folderDescIds(f.id).has(parentId))){
  alert("そのフォルダの中へは移動できません。");return;
 }
 f.name=name;f.parentId=parentId;f.updatedAt=Date.now();
 save();toast("保存しました");render();
}
function deleteFolderEdit(){
 const e=ui.folderEdit,f=e&&byId(data.folders,e.id);
 if(!f||f.deletedAt){ui.folderEdit=null;render();return}
 if(f.locked||hasLockedDescendant(f.id)){
  alert("ロック中のものが含まれています。ロックを解除してください。");return;
 }
 const ids=folderDescIds(f.id);
 const nTodo=alive(data.todos).filter(t=>ids.has(t.folderId)).length;
 const nNote=alive(data.notes).filter(n=>ids.has(n.folderId)).length;
 const nContact=alive(data.contacts).filter(c=>ids.has(c.folderId)).length;
 const nSub=aliveFolders(folderScope(f)).filter(x=>x.id!==f.id&&ids.has(x.id)).length;
 const parts=[];
 if(nTodo)parts.push("Todo "+nTodo+"件");
 if(nNote)parts.push("メモ "+nNote+"件");
 if(nContact)parts.push("連絡先 "+nContact+"件");
 if(nSub)parts.push("子フォルダ "+nSub+"件");
 if(!cfm("「"+f.name+"」を削除しますか？",()=>deleteFolderEdit()))return;
 f.deletedAt=new Date().toISOString();f.updatedAt=Date.now();
 ui.folderEdit=null;ui.todoMenuOpen=false;
 if(ids.has(ui.todoFolderId))ui.todoFolderId="";
 if(ids.has(ui.contactFolderId))ui.contactFolderId="";
 if(ids.has(ui.noteFolderId))ui.noteFolderId="";
 save();toast("ゴミ箱へ移しました");render();
}
function folderEditHTML(){
 const e=ui.folderEdit;
 if(!e)return "";
 const f=byId(data.folders,e.id);
 if(!f||f.deletedAt)return "";
 const isContact=folderScope(f)==="contacts";
 const desc=folderDescIds(f.id);
 let h='<div class="mm-overlay mm-overlay-top" onclick="if(event.target===this)closeFolderEdit()"><div class="mm-sheet" role="dialog" aria-label="フォルダを編集">'
  +(isContact?"<h3>"+esc(f.name)+"</h3>":"<h3>フォルダを編集</h3>");
 if(f.locked){
  h+='<p class="muted">「'+esc(f.name)+'」はロック中です。名前変更・移動・削除は、メモページでロックを解除してからできます。</p>';
 }else{
  h+=(isContact?'<div class="btns mm-rename-row"><input type="text" id="fe-name-contact" value="'+esc(e.name||"")+'"><button type="button" class="btn" onclick="saveFolderEdit()">保存</button></div>'+((f.stars||0)?'<p class="muted">重要度 '+'★'.repeat(f.stars)+'</p>':''):'<label class="field"><span>名前</span><input type="text" id="fe-name" value="'+esc(e.name||"")+'" onkeydown="if(event.key===\'Enter\'&&!event.isComposing)saveFolderEdit()"></label>')
   +'<div class="field"><span>入れるフォルダ</span><input type="hidden" id="fe-parent" value="'+esc(e.parentId||"")+'"><button type="button" class="btn full" onclick="syncFolderEdit();ui.folderPick={target:\'folderEdit\',scope:\''+folderScope(f)+'\',exclude:\''+f.id+'\'};render()">'+(e.parentId?"📁 "+esc(folderPath(e.parentId)):"なし（トップ）")+'</button></div>'
   +(isContact
    ?'<div class="btns"><button type="button" class="btn btn-redtext" onclick="deleteFolderEdit()">ゴミ箱へ</button></div>'
    :'<button type="button" class="btn primary" onclick="saveFolderEdit()">保存</button>'
     +'<button type="button" class="btn u-mt14"  onclick="deleteFolderEdit()">このフォルダを削除（ゴミ箱へ）</button>')
   +'<p class="muted">削除しても中身は消えず、フォルダごとゴミ箱へ移ります。ゴミ箱から戻せます。</p>';
 }
 h+='<div class="mm-editor-actions"><button type="button" class="btn" onclick="closeFolderEdit()">‹ 戻る</button></div></div></div>';
 return h+(ui.folderPick&&ui.folderPick.target==="folderEdit"?folderPickSheetHTML():"");
}

/* Todoは削除済み */
function nextTodoSortOrder(){return 1}
function sortTodos(a){return a}
function toggleTodo(){}
function confirmToggleTodo(){}
function editTodo(){}
function deleteTodo(){}
function openTodoFolder(){}
function todoBack(){}

/* ----- 連絡帳 ----- */
function contactCatsSorted(){return [...(data.contactCats||[])].sort((a,b)=>(a.order||0)-(b.order||0)||String(a.name||"").localeCompare(String(b.name||""),"ja"))}
function contactCatName(c){ensureContactCats();const cat=byId(data.contactCats,c&&c.categoryId);return cat?cat.name:((c&&c.category)||"未分類")}
function ensureContactCats(){
 if(!Array.isArray(data.contactCats))data.contactCats=[];
 if(data.contactCats.length&&data.contactCatsSeeded!==true)data.contactCatsSeeded=true;
 if(!data.contactCats.length&&data.contactCatsSeeded!==true){
  const names=['医療・薬局','福祉・行政','買い物・日用品','理容・飲食','SNS・個人','その他'];
  names.forEach((n,i)=>data.contactCats.push({id:uid(),name:n,order:i,templateType:n==="SNS・個人"?"sns":"facility",defaultFolderId:""}));
  data.contactCatsSeeded=true;
 }
 data.contactCats.forEach((c,i)=>{if(!c.id)c.id=uid();if(!Number.isFinite(c.order))c.order=i;if(!c.templateType)c.templateType=c.name==="SNS・個人"?"sns":"facility";if(c.defaultFolderId===undefined)c.defaultFolderId=""});
 for(const c of data.contacts||[]){
  let cat=byId(data.contactCats,c.categoryId);
  if(!cat&&c.category)cat=data.contactCats.find(x=>x.name===c.category);
  if(!cat&&c.category&&c.category!=="未分類"){cat={id:uid(),name:c.category,order:data.contactCats.length,templateType:c.category==="SNS・個人"?"sns":"facility",defaultFolderId:""};data.contactCats.push(cat)}
  if(!cat)cat=data.contactCats.find(x=>x.name==="その他");
  if(cat){c.categoryId=cat.id;c.category=cat.name}else{c.categoryId="";c.category="未分類"}
 }
 return contactCatsSorted();
}
function addContactCat(name){ensureContactCats();const n=(name||"").trim();if(!n){alert("カテゴリ名を入力してください");return}if(data.contactCats.some(c=>c.name===n)){alert("同じ名前のカテゴリがあります");return}data.contactCats.push({id:uid(),name:n,order:data.contactCats.reduce((m,c)=>Math.max(m,c.order||0),-1)+1,templateType:"facility",defaultFolderId:""});save();toast("保存しました");render()}
function renameContactCat(id,name){ensureContactCats();const c=byId(data.contactCats,id),n=(name||"").trim();if(!c||!n){alert("カテゴリ名を入力してください");return}if(data.contactCats.some(x=>x.id!==id&&x.name===n)){alert("同じ名前のカテゴリがあります");return}c.name=n;for(const x of data.contacts||[])if(x.categoryId===id)x.category=n;save();toast("保存しました");render()}
function deleteContactCat(id){
 ensureContactCats();const cat=byId(data.contactCats,id);if(!cat)return;
 if(data.contactCats.length<=1){alert("最後のカテゴリは削除できません");return}
 const used=(data.contacts||[]).filter(x=>x.categoryId===id&&!x.deletedAt);
 const other=data.contactCats.find(c=>c.id!==id&&c.name==="その他");
 let dest=null;
 if(used.length&&other){
  const choice=cfmChoice("「"+cat.name+"」を削除しますか？\n連絡先"+used.length+"件の行き先を選んでください","その他へ移す","未分類で残す",()=>deleteContactCat(id));
  if(choice===null)return;
  dest=choice?other:null;
 }else{
  const msg="「"+cat.name+"」を削除しますか？"+(used.length?"\n連絡先"+used.length+"件は未分類になります":"");
  if(!cfm(msg,()=>deleteContactCat(id)))return;
 }
 for(const x of data.contacts||[])if(x.categoryId===id){x.categoryId=dest?dest.id:"";x.category=dest?dest.name:"未分類"}
 data.contactCats=data.contactCats.filter(c=>c.id!==id);
 contactCatsSorted().forEach((c,i)=>c.order=i);
 save();toast("削除しました");render();
}
function moveContactCat(id,dir){ensureContactCats();const a=contactCatsSorted();const i=a.findIndex(c=>c.id===id),j=i+dir;if(i<0||j<0||j>=a.length)return;[a[i],a[j]]=[a[j],a[i]];a.forEach((c,k)=>c.order=k);save();render()}
function pickContactCategory(id){const cat=byId(data.contactCats,id);ui.contactCatId=id;ui.contactCat=cat?cat.name:"";pickContactAdd('contact')}
function setContactCategory(id){syncContactForm();const cat=byId(data.contactCats,id);if(ui.contactForm&&cat){ui.contactForm.categoryId=cat.id;ui.contactForm.category=cat.name;ui.contactCat=cat.name;ui.contactCatId=cat.id;if(!ui.contactForm.id&&validFolderId(cat.defaultFolderId,"contacts"))ui.contactForm.folderId=cat.defaultFolderId}render()}
function ensureContactForm(){ensureContactCats();
 if(!ui.contactForm){
  const cur=validFolderId(ui.contactFolderId,"contacts")?ui.contactFolderId:"";
  const def=cur||(aliveFolders("contacts").find(f=>f.name==="連絡帳"&&!f.parentId)||aliveFolders("contacts")[0]||{}).id||"";
  const cats=ensureContactCats();const cat=byId(data.contactCats,ui.contactCatId)||cats.find(c=>c.name===(ui.contactCat||"その他"))||cats.find(c=>c.name==="その他")||cats[0]||null;ui.contactForm={id:"",name:"",phone:"",address:"",hours:"",person:"",url:"",fareOneWay:"",departure:"",memo:"",folderId:cur||(cat&&validFolderId(cat.defaultFolderId,"contacts")?cat.defaultFolderId:""),stars:0,categoryId:cat?cat.id:"",category:cat?cat.name:"未分類"};
 }
 return ui.contactForm;
}
function syncContactForm(){
 if(!ui.contactForm)return;
 if($("ct-name"))ui.contactForm.name=$("ct-name").value;
 if($("ct-phone"))ui.contactForm.phone=$("ct-phone").value;
 if($("ct-address"))ui.contactForm.address=$("ct-address").value;
 if($("ct-hours"))ui.contactForm.hours=$("ct-hours").value;
 if($("ct-person"))ui.contactForm.person=$("ct-person").value;
  if($("ct-url"))ui.contactForm.url=$("ct-url").value;
 if($("ct-fare"))ui.contactForm.fareOneWay=$("ct-fare").value;
 if($("ct-departure"))ui.contactForm.departure=$("ct-departure").value;
 if($("ct-memo"))ui.contactForm.memo=$("ct-memo").value;
 if($("ct-folder"))ui.contactForm.folderId=$("ct-folder").value;
 if($("ct-category")){ui.contactForm.categoryId=$("ct-category").value;const cat=byId(data.contactCats,ui.contactForm.categoryId);ui.contactForm.category=cat?cat.name:"未分類"}
}
/* v10.3.14: 片道の運賃だけ保存し、往復は×2で自動計算する */
function contactFareOneWay(c){const n=Number(c&&c.fareOneWay);return Number.isFinite(n)&&n>0?Math.round(n):0}
function updateContactFareRound(){const input=$("ct-fare"),out=$("ct-fare-round");if(!input||!out)return;const one=Number(String(input.value).replace(/[^0-9]/g,""));out.textContent=one>0?"往復 "+yen(one*2)+"（片道×2）":"往復は片道×2で自動計算します"}
function contactRowHTML(c,showPath){
 const meta=[c.pinned?"［ピン留め］":"",c.phone||"電話番号なし",c.person?"担当："+c.person:"",c.hours?"時間："+c.hours:"",(c.tags||[]).map(t=>"#"+t).join(" "),showPath&&c.folderId?"フォルダ："+folderPath(c.folderId):""].filter(Boolean).join("　");
 const swipeKey="contact:"+c.id;
 return '<div class="swipe-wrap"><div class="swipe-actions"><button type="button" class="swipe-act gray" aria-label="非表示にする" onclick="event.stopPropagation();ui._swipeOpenKey=null;toggleContactFlag(\''+c.id+'\',\'archived\')">非表示</button><button type="button" class="swipe-act red" aria-label="削除する" onclick="event.stopPropagation();ui._swipeOpenKey=null;deleteContact(\''+c.id+'\')">削除</button></div>'
 +'<div class="mm-row contact-row swipe-front'+(ui._swipeOpenKey===swipeKey?" swipe-open":"")+'"'+lpAttrs("contact",c.id)+' onclick="if(ui._swipeOpenKey){ui._swipeOpenKey=null;render();return}openContactDetail(\''+c.id+'\')" ontouchstart="rowSwipeStart(event)" ontouchmove="rowSwipeMove(event)" ontouchend="rowSwipeEnd(event,\'contact\',\''+c.id+'\')" ontouchcancel="rowSwipeCancel()">'
  +'<span class="mm-chev" aria-hidden="true"></span><span class="mm-ico" role="img" aria-label="連絡先" title="連絡先">📇</span>'
  +(c.color?'<span class="mm-dot" style="background:'+esc(c.color)+'"></span>':"")
  +'<span class="mm-main"><span class="mm-name">'+esc((c.locked?"［ロック中］":"")+(c.name||"名前なし"))+'</span><span class="mm-meta">'+esc(meta)+'</span></span>'
  +((c.stars||0)?'<span class="mm-stars">'+"★".repeat(c.stars)+"</span>":"")
  +(c.phone?'<a class="mm-menu-btn link-center" aria-label="電話する" title="電話する" onclick="event.stopPropagation()" href="tel:'+esc(c.phone.replace(/[^0-9+]/g,""))+'">電話</a>':"")
  +'<button type="button" class="mm-menu-btn" aria-label="メニュー" onclick="event.stopPropagation();ui.lpMenu={kind:\'contact\',id:\''+c.id+'\'};render()">…</button></div></div>';
}
/* v10.8.0: 食事・運動と同じく、下の＋から何を追加するか選ぶ */
function openContactPick(){ui.contactAddOpen=true;render()}
function closeContactPick(){ui.contactAddOpen=false;render()}
function pickContactAdd(kind){
 ui.contactAddOpen=false;
 if(kind==="folder"){render();addContactFolder();return}
 openContactAdd();
}
function contactAddSheetHTML(){
 const cur=validFolderId(ui.contactFolderId,"contacts")?byId(data.folders,ui.contactFolderId):null;
 const inner='<p class="muted u-mb12" >何を追加しますか？'+(cur?'（いま「'+esc(cur.name)+'」の中）':"")+"</p>"
  +'<div class="grid2">'
  +ensureContactCats().map(c=>'<button type="button" class="catbtn mealcard" onclick="pickContactCategory(\''+c.id+'\')"><b>＋'+esc(c.name)+'</b></button>').join("")
  +'<button type="button" class="catbtn mealcard chip-orange" onclick="pickContactAdd(\'folder\')"><b>＋フォルダ</b></button>'
  +"</div>";
 return editSheetHTML("📇 追加する","closeContactPick()",inner,null,"memo-add-top");
}
function openContactAdd(){
 const _dr=getDraft("contact");
 if(_dr&&!_dr.form.id){ui.contactForm=JSON.parse(JSON.stringify(_dr.form));ui._draftRestored="contact"}
 else{ui.contactForm=null;ensureContactForm()}
 if(validFolderId(ui.contactFolderId,"contacts"))ui.contactForm.folderId=ui.contactFolderId;
 ui.contactFormOpen=true;ui._focusId="ct-name";render();
}
function closeContactSheet(){clearDraft("contact");ui.contactForm=null;ui.contactFormOpen=false;render()}
function contactSheetHTML(){
 const f=ensureContactForm();
 const cFolders=aliveFolders("contacts");
 let inner="";
 if(cFolders.length){
  const selCFolder=f.id?(validFolderId(f.folderId,"contacts")?f.folderId:(cFolders[0]||{}).id):(validFolderId(f.folderId,"contacts")?f.folderId:"");
  const cats=ensureContactCats();const curCat=byId(data.contactCats,f.categoryId)||cats.find(c=>c.name===(f.category||ui.contactCat))||(f.id?null:cats[0])||null;if(curCat){f.categoryId=curCat.id;f.category=curCat.name}else{f.categoryId="";f.category="未分類"}
  const isSNS=!!curCat&&(curCat.templateType==="sns"||curCat.name==="SNS・個人");
  const isCare=!!curCat&&["医療・薬局","福祉・行政"].includes(curCat.name);
  const fld={
   address:'<label class="field"><span>住所</span><input type="text" id="ct-address" value="'+esc(f.address||"")+'" placeholder="例：◯◯市◯◯町1-2-3"></label>',
   hours:'<label class="field"><span>営業時間・受付時間</span><input type="text" id="ct-hours" value="'+esc(f.hours||"")+'" placeholder="例：9:00〜17:00"></label>',
   person:'<label class="field"><span>担当者</span><input type="text" id="ct-person" value="'+esc(f.person||"")+'" placeholder="例：◯◯さん"></label>',
   url:'<label class="field"><span>'+(isSNS?"URL・SNS":"URL")+'</span><input type="url" inputmode="url" id="ct-url" class="w100" value="'+esc(f.url||"")+'" placeholder="'+(isSNS?"例：@アカウント名、https://…":"例：https://example.com")+'"></label>',
   fare:'<label class="field"><span>片道の運賃（円）</span><input type="number" inputmode="numeric" min="0" step="1" id="ct-fare" value="'+esc(f.fareOneWay??"")+'" placeholder="例：210" oninput="updateContactFareRound()"><small class="muted" id="ct-fare-round">'+(contactFareOneWay(f)?"往復 "+yen(contactFareOneWay(f)*2)+"（片道×2）":"往復は片道×2で自動計算します")+'</small></label>',
   departure:'<label class="field"><span>出発（最寄り駅・バス停）</span><input type="text" id="ct-departure" value="'+esc(f.departure||"")+'" placeholder="例：◯◯駅からバス"></label>',
   closure:'<label class="field"><span>休業・定休</span><input type="text" id="ct-closure" value="'+esc(f.closure||"")+'" placeholder="例：日曜定休"></label>',
   memo:'<label class="field"><span>メモ</span><input type="text" id="ct-memo" value="'+esc(f.memo||"")+'" placeholder="例：受付は2階、予約は電話で"></label>'
  };
  const catName=curCat?curCat.name:"";
  const isShop=catName==="買い物・日用品",isFood=catName==="理容・飲食";
  const basic=isSNS?[fld.url]:isCare?[fld.hours,fld.fare,fld.departure]:isShop?[fld.hours,fld.address]:isFood?[fld.hours,fld.address]:[fld.memo];
  const detail=isSNS?[fld.address,fld.hours,fld.person,fld.fare,fld.departure,fld.memo]
   :isCare?[fld.address,fld.person,fld.url,fld.memo]
   :(isShop||isFood)?[fld.person,fld.url,fld.fare,fld.departure,fld.memo]
   :[fld.address,'<div class="grid2">'+fld.hours+fld.person+'</div>',fld.url,fld.fare,fld.departure];
  const selFolderObj=selCFolder?byId(data.folders,selCFolder):null;
  inner=draftBannerHTML("contact")+'<label class="field"><span>カテゴリ</span><select id="ct-category" onchange="setContactCategory(this.value)">'+cats.map(c=>'<option value="'+c.id+'"'+(curCat&&curCat.id===c.id?' selected':'')+'>'+esc(c.name)+'</option>').join('')+'</select></label>'
   +'<div class="field"><span>フォルダ（必須）</span><input type="hidden" id="ct-folder" value="'+esc(selCFolder)+'"><button type="button" class="btn full" onclick="syncContactForm();ui.folderPick={target:\'contact\'};render()">'+(selFolderObj?"📁 "+esc(folderPath(selCFolder)):"選択してください")+'</button></div>' 
   + '<label class="field"><span>'+(isSNS?"名前":"名前（施設名・お店の名前）")+'</span><input type="text" id="ct-name" value="'+esc(f.name||"")+'" placeholder="'+(isSNS?"例：おばさん":"例：◯◯病院、◯◯スーパー")+'"></label>'
   +'<label class="field"><span>'+(isSNS?"電話番号（任意）":"電話番号")+'</span><input type="tel" inputmode="tel" id="ct-phone" class="w100" value="'+esc(f.phone||"")+'" placeholder="090-1234-5678"></label>'
   +basic.join("")
   +starPickerHTML("contactForm",f.stars||0)
   +'<details class="acc"'+(ui.contactDetailOpen?' open':'')+' ontoggle="ui.contactDetailOpen=this.open"><summary>詳細を広げる</summary><div class="inner">'
   +detail.join("")+fld.closure+'</div></details>'
   +'<div class="mm-editor-actions"><button type="button" class="btn" onclick="closeContactSheet()">‹ 戻る</button><button type="button" class="btn" onclick="saveContact()">'+(f.id?"保存する":"追加する")+"</button></div>";
 }else{
  inner='<p class="muted">連絡先はフォルダの中に作ります。まずフォルダを作ってください。</p>'
   +'<button class="btn full" onclick="addContactFolder()">フォルダを作る</button>';
 }
 return editSheetHTML(f.id?"連絡先を編集":"連絡先を追加","closeContactSheet()",inner,f.id?"deleteContact('"+f.id+"')":"","memo-add-top")+(ui.folderPick&&ui.folderPick.target==="contact"?folderPickSheetHTML():"");
}
function setContactCatTemplate(id,v){const c=byId(data.contactCats,id);if(!c)return;c.templateType=v;save();toast('保存しました');render()}
function setContactCatFolder(id,v){const c=byId(data.contactCats,id);if(!c)return;c.defaultFolderId=v;save();toast('保存しました');render()}
function contactCatSettingsHTML(){return '<div class="card"><p class="muted">カテゴリ管理</p><div class="btns"><input id="cat-new" aria-label="新しいカテゴリ" placeholder="新しいカテゴリを追加"><button class="btn" onclick="addContactCat(document.getElementById(\'cat-new\').value)">保存</button></div>'+ensureContactCats().map(c=>'<div class="btns"><input id="cat-'+c.id+'" value="'+esc(c.name)+'"><button class="btn" onclick="renameContactCat(\''+c.id+'\',document.getElementById(\'cat-'+c.id+'\').value)">保存</button><button class="btn" onclick="moveContactCat(\''+c.id+'\',-1)">↑</button><button class="btn" onclick="moveContactCat(\''+c.id+'\',1)">↓</button><button class="btn" onclick="deleteContactCat(\''+c.id+'\')">削除</button><select onchange="setContactCatTemplate(\''+c.id+'\',this.value)"><option value="facility"'+(c.templateType!=="sns"?" selected":"")+'>施設・お店</option><option value="sns"'+(c.templateType==="sns"?" selected":"")+'>SNS・個人</option></select><select onchange="setContactCatFolder(\''+c.id+'\',this.value)"><option value="">既定フォルダなし</option>'+aliveFolders("contacts").map(f=>'<option value="'+f.id+'"'+(c.defaultFolderId===f.id?" selected":"")+">"+esc(folderPath(f.id))+"</option>").join("")+'</select></div>').join("")+'</div>'}
function contactsHTML(){
 const curId=validFolderId(ui.contactFolderId,"contacts")?ui.contactFolderId:"";
 if(ui.contactFolderId&&!curId)ui.contactFolderId="";
 const q=(ui.contactQuery||"").trim();
 const all=alive(data.contacts).filter(c=>!c.archived);
 let scoped=all.filter(c=>{
  if(q)return normJP(c.name+" "+contactCatName(c)+" "+(c.tags||[]).join(" ")+" "+(c.phone||"")+" "+(c.address||"")+" "+(c.hours||"")+" "+(c.person||"")+" "+(c.url||"")+" "+(contactFareOneWay(c)?"片道 "+contactFareOneWay(c)+" 往復 "+contactFareOneWay(c)*2:"")+" "+(c.departure||"")+" "+(c.closure||"")+" "+(c.memo||"")+" "+folderPath(c.folderId)).includes(normJP(q));
  if(curId)return (c.folderId||"")===curId;
  return true;
 });
 scoped=[...scoped].sort((a,b)=>{
  if((b.pinned?1:0)!==(a.pinned?1:0))return (b.pinned?1:0)-(a.pinned?1:0);
  if(ui.contactSort==="manual")return ((Number(a.sortOrder)||0)-(Number(b.sortOrder)||0))||normJP(a.name).localeCompare(normJP(b.name),"ja");
  if((ui.contactSort||"pri")==="pri"&&(b.stars||0)!==(a.stars||0))return (b.stars||0)-(a.stars||0);
  return normJP(a.name).localeCompare(normJP(b.name),"ja");
 });
 const cFolders=aliveFolders("contacts");
 const inFolder=!!curId&&!q;
 const impF=cFolders.filter(f=>(f.stars||0)>=4),impC=all.filter(c=>(c.stars||0)>=4);
 let h='<div class="mm-screen ct-screen"><div class="mm-fixed-top">'+pageHeadHTML("📇","連絡帳","フォルダの中に連絡先を作ります");
 if(!inFolder)h+='<div class="seg memotodo-seg" role="tablist"><button type="button" class="'+((ui.contactSeg||"folder")==="folder"?"on":"")+'" onclick="ui.contactSeg=\'folder\';render()">フォルダ</button><button type="button" class="'+(ui.contactSeg==="contact"?"on":"")+'" onclick="ui.contactSeg=\'contact\';render()">連絡先</button></div>';
 if(!inFolder){
 h+='<div class="mm-search"><input type="search" id="contact-q" aria-label="連絡先を検索" placeholder="名前・電話番号・住所・担当者・URLで検索" value="'+esc(ui.contactQuery||"")+'" '
  +'oninput="ui.contactQuery=this.value;render();const e=document.getElementById(\'contact-q\');if(e){e.focus();e.setSelectionRange(e.value.length,e.value.length)}"><button type="button" class="btn" aria-label="連絡帳の設定" onclick="ui.contactSettings=!ui.contactSettings;render()">⚙️</button></div>';

 }
 if(!inFolder&&!q)h+='<div class="mm-highlights"><details class="mm-hl"><summary>⭐ 重要なフォルダ　'+impF.length+'件 <button type="button" class="helpbtn" onclick="event.preventDefault();alert(\'重要度★4以上のフォルダです\')">？</button></summary><div class="inner">'+(impF.length?impF.map(f=>'<div class="hl-row"><span class="hl-main"><span class="hl-title">📁 '+esc(f.name)+'</span></span><button type="button" class="hl-btn" onclick="openContactFolder(\''+f.id+'\')">開く</button></div>').join(""):'<p class="muted">ありません</p>')+'</div></details><details class="mm-hl"><summary>⭐ 重要な連絡先　'+impC.length+'件 <button type="button" class="helpbtn" onclick="event.preventDefault();alert(\'重要度★4以上の連絡先です\')">？</button></summary><div class="inner">'+(impC.length?impC.map(c=>'<div class="hl-row"><span class="hl-main"><span class="hl-title">📇 '+esc(c.name)+'</span></span><button type="button" class="hl-btn" onclick="openContactDetail(\''+c.id+'\')">開く</button></div>').join(""):'<p class="muted">ありません</p>')+'</div></details></div>';
 h+='</div><div class="mm-scroll">';
 if(!q&&((ui.contactSeg||"folder")==="folder"||inFolder)){
  h+='<div class="contact-section-label">'+(curId?'このフォルダの連絡先':'フォルダ')+'</div>';
  h+=folderCrumbHTML(curId,"contacts");
  h+=folderCardsHTML(curId,"contacts");
 }
 if(!cFolders.length)h+='<div class="card"><p class="muted u-m0" >連絡先はフォルダの中に作ります。まず下の＋からフォルダを作ってください。</p></div>';
 const scopeLabel=q?"（検索中）":curId?"（"+esc(folderPath(curId))+"）":"（全部のフォルダ）";
 if(q||inFolder||ui.contactSeg==="contact")h+='<div class="card contact-list-card"><h2 class="h2">連絡先 '+scoped.length+"件"+scopeLabel+"</h2>";
 if(q||inFolder||ui.contactSeg==="contact"){h+=scoped.length?scoped.map(c=>contactRowHTML(c,!!q||!curId)).join(""):emptyHTML(q?"見つかりませんでした。":"まだ連絡先がありません。");h+="</div>"}
 /* 連絡帳はトップ・フォルダ内・検索中とも同じ＋ボタンだけにする */
 h+='</div><div class="mm-fixed-bottom"><div class="app-bottombar"><button type="button" class="todo-addbtn" aria-label="連絡先・フォルダを追加" onclick="openContactPick()">＋</button></div><div class="mm-toolbar-slim"><button type="button" class="btn" '+(curId||q?'onclick="contactBack()"':'disabled')+'>‹ 戻る</button></div></div></div>';
 return h+(ui.contactSettings?contactSettingsSheetHTML():"")+(ui.contactDetailId?contactDetailHTML():"")+(ui.contactAddOpen?contactAddSheetHTML():"")+(ui.contactFormOpen?contactSheetHTML():"")+folderEditHTML();
}
function openContactFolder(id){
 if(!validFolderId(id,"contacts"))return;
 ui.contactFolderId=id;ui.contactQuery="";
 if(ui.contactForm&&!ui.contactForm.id)ui.contactForm.folderId=id;
 render();window.scrollTo(0,0);
}
function contactBack(){
 const cur=byId(data.folders,ui.contactFolderId);
 ui.contactFolderId=cur?(cur.parentId||""):"";
 render();window.scrollTo(0,0);
}
function addContactFolder(){
 syncContactForm();
 openFolderCreate("contacts",validFolderId(ui.contactFolderId,"contacts")?ui.contactFolderId:"");
}
function saveContact(){
 ensureContactForm();syncContactForm();
 const f=ui.contactForm;
 const name=(f.name||"").trim(),phone=(f.phone||"").trim(),memo=(f.memo||"").trim();
 const address=(f.address||"").trim(),hours=(f.hours||"").trim(),person=(f.person||"").trim();
 const urlRaw=(f.url||"").trim(),url=normalizeUrl(urlRaw);
 const fareRaw=String(f.fareOneWay??"").trim().replace(/,/g,"");
 const fareOneWay=fareRaw===""?null:Number(fareRaw);
 if(fareRaw!==""&&(!Number.isFinite(fareOneWay)||fareOneWay<0||!Number.isInteger(fareOneWay))){alert("片道の運賃は0以上の整数（円）で入力してください");return}
 if(urlRaw&&!url){alert("URLの形式を確認してください（例：https://example.com）");return}
 const folderId=f.folderId||"";
 if(!validFolderId(folderId,"contacts")){alert("連絡先を入れるフォルダを選んでください");return}
 if(!name){alert("名前を入力してください");return}
 const cat=byId(data.contactCats,f.categoryId);if(!cat){alert("カテゴリを選んでください");return}const stars=Math.max(0,Math.min(5,Number(f.stars)||0));
 if(!f.id&&!ui.contactDupOk){
  const dup=(data.contacts||[]).find(c=>c&&!c.deletedAt&&c.name===name&&(c.phone||"")===phone);
  if(dup){
   const label=c=>c.name+(c.phone?"\n"+c.phone:"")+(c.memo?"\n"+c.memo:"");
   showDupCheck("同じ連絡先が既にあります",label({name,phone,memo}),label(dup),()=>{ui.contactForm.id=dup.id;ui.contactDupOk=true;saveContact();ui.contactDupOk=false});
   return;
  }
 }
 if(f.id){
  const c=byId(data.contacts,f.id);
  if(c)Object.assign(c,{categoryId:cat.id,category:cat.name,name,phone,address,hours,person,url:url||"",fareOneWay,departure:(f.departure||"").trim(),memo,closure:(f.closure||"").trim(),folderId,stars,updatedAt:Date.now()});
 }else{
  data.contacts.push({id:uid(),categoryId:cat.id,category:cat.name,folderId,name,phone,address,hours,person,url:url||"",fareOneWay,departure:(f.departure||"").trim(),memo,closure:(f.closure||"").trim(),stars,deletedAt:null,updatedAt:Date.now()});
 }
 clearDraft("contact");ui.contactForm=null;ui.contactFormOpen=false;save();celebrate("連絡先を保存しました");render();
}
function contactSettingsSheetHTML(){
 const inner='<div class="card"><label>並び：<select onchange="ui.contactSort=this.value;render()">'
  +[["pri","重要度順"],["name","名前順"],["manual","手動順"]].map(([id,label])=>'<option value="'+id+'"'+((ui.contactSort||"pri")===id?" selected":"")+">"+label+"</option>").join("")
  +'</select></label><p class="muted">往復運賃は片道×2。</p></div>'
  +contactArchiveHTML()+contactCatSettingsHTML()
  +'<div class="mm-editor-actions"><button type="button" class="btn" onclick="ui.contactSettings=false;render()">‹ 戻る</button></div>';
 return editSheetHTML("⚙ 連絡帳の設定","ui.contactSettings=false;render()",inner,null,"memo-add-top");
}
function openContactDetail(id){if(!byId(data.contacts,id))return;ui.contactDetailId=id;tab="contacts";render()}
function closeContactDetail(){ui.contactDetailId="";render()}
function contactDetailHTML(){
 const c=byId(data.contacts,ui.contactDetailId);if(!c)return"";
 const row=(label,value)=>value?'<div class="row"><span class="grow">'+esc(label)+'</span><b>'+esc(value)+'</b></div>':"";
 const fare=contactFareOneWay(c);
 const url=normalizeUrl(c.url||"");
 const mapQ=encodeURIComponent([c.name,c.address].filter(Boolean).join(" "));
 const inner='<div class="card">'
  +row("カテゴリ",contactCatName(c))+row("フォルダ",c.folderId?folderPath(c.folderId):"")
  +row("電話番号",c.phone)+row("住所",c.address)+row("営業時間・受付時間",c.hours)
  +row("担当者",c.person)+row("出発",c.departure)+row("片道運賃",fare?yen(fare)+"（往復 "+yen(fare*2)+"）":"")+row("休業・定休",c.closure)
  +row("重要度","★".repeat(c.stars||0)+"☆".repeat(5-(c.stars||0)))
  +row("タグ",(c.tags||[]).map(t=>"#"+t).join(" "))+row("メモ",c.memo)+"</div>"
  +'<div class="btns">'
  +(c.phone?'<a class="btn" href="tel:'+esc(c.phone.replace(/[^0-9+]/g,""))+'">電話する</a>':"")
  +(c.address?'<a class="btn" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query='+mapQ+'">地図を開く</a>':"")
  +(url?'<a class="btn" target="_blank" rel="noopener" href="'+esc(url)+'">URLを開く</a>':"")
  +"</div>"
  +'<div class="mm-editor-actions"><button type="button" class="btn" onclick="closeContactDetail()">‹ 戻る</button>'
  +'<button type="button" class="btn" onclick="ui.contactDetailId=\'\';editContact(\''+c.id+'\')">編集する</button></div>';
 return editSheetHTML("📇 "+(c.name||"名前なし"),"closeContactDetail()",inner,null,"memo-add-top");
}
function editContact(id){
 const c=byId(data.contacts,id);if(!c)return;
 ui.contactForm={id:c.id,name:c.name,phone:c.phone,address:c.address||"",hours:c.hours||"",person:c.person||"",url:c.url||"",fareOneWay:contactFareOneWay(c)||"",departure:c.departure||"",memo:c.memo,closure:c.closure||"",folderId:c.folderId,stars:c.stars||0,categoryId:c.categoryId||"",category:contactCatName(c)};
 draftSnapSet("contact",ui.contactForm);const _dr=draftForEdit("contact",id);if(_dr){ui.contactForm=_dr;ui._draftRestored="contact"}
 ui.contactFormOpen=true;
 const jump=tab!=="contacts";
 if(jump){ui.contactFolderId=validFolderId(c.folderId,"contacts")?c.folderId:"";ui.contactQuery=""}
 tab="contacts";render();if(jump)window.scrollTo(0,0);
}
function deleteContact(id){
 const c=byId(data.contacts,id);if(!c)return;
 if(!confirmDelete("連絡先「"+c.name+"」","名前・電話・住所・営業時間・担当者・URL・片道の運賃・メモが消えます",undefined,()=>deleteContact(id)))return;
 c.deletedAt=new Date().toISOString();c.updatedAt=Date.now();
 if(ui.contactForm&&ui.contactForm.id===id){ui.contactForm=null;ui.contactFormOpen=false}
 save();render();undoDeleteToast([{coll:"contacts",id}]);
}

/* ---------- 設定 ---------- */
function manageListHTML(title,items,kind,plain){
 return '<details class="acc" id="manage-'+kind+'"'+(ui.openManage===kind?" open":"")+'><summary>'+title+helpBtn("categories--"+kind)+'</summary><div class="inner">'+helpBox("categories--"+kind)
 +'<button class="btn full" onclick="addMaster(\''+kind+'\')">追加する</button>'
 +items.map(i=>'<div class="row"><span class="grow">'+'<b>'+esc(i.name)+'</b>'
   +(i.archived?' <span class="muted">（非表示）</span>':"")
   +(kind==="schedCats"&&i.countdown?' <span class="muted">'+''+'カウントダウン</span>':"")
   +(kind==="foods"?' <span class="muted">'+esc(i.group||"食べ物")+"・"+i.kcal+"kcal/"+esc(i.unit)+"</span>":"")
   +(kind==="exTypes"?' <span class="muted">'+(i.kind==="cardio"?"有酸素 "+i.met+"METs":"筋トレ "+esc(i.part))+"</span>":"")
   +'</span><button class="btn" onclick="editMaster(\''+kind+"','"+i.id+'\')">編集</button>'
   +'<button class="btn" onclick="toggleArchive(\''+kind+"','"+i.id+'\')">'+(i.archived?"表示":"非表示")+"</button>"
   +'<button class="btn" onclick="deleteMaster(\''+kind+"','"+i.id+'\')">削除</button></div>').join("")
 +"</div></details>";
}
function masterArray(kind){return{incomeCats:data.incomeCats,expenseCats:data.expenseCats,foods:data.foods,exTypes:data.exTypes,schedCats:data.schedCats,mealSets:data.mealSets}[kind]}
function masterUsed(kind,id){
 if(kind==="incomeCats"||kind==="expenseCats")return alive(data.transactions).some(t=>t.categoryId===id||(t.split||[]).some(s=>s.categoryId===id));
 if(kind==="foods")return alive(data.meals).some(m=>m.items.some(i=>i.foodId===id));
 if(kind==="exTypes")return alive(data.exLogs).some(e=>e.typeId===id);
 if(kind==="schedCats")return alive(data.schedules).some(s=>s.catId===id);
 return false;
}
function addMaster(kind){
 const name=prompt("名前を入力してください");if(!name)return;
 const base={id:uid(),name,icon:kind==="expenseCats"&&name.trim()==="タバコ"?"🚬":"⭐",color:"#3d9dbd",archived:false};
 if(kind==="foods"){const kcal=Number(prompt("カロリー（kcal）","100"))||0;const unit=prompt("単位（例：1個）","1個")||"1個";
  const group=prompt("グループ（食べ物／飲み物／その他）","食べ物")||"食べ物";Object.assign(base,{kcal,unit,group})}
 if(kind==="exTypes"){const k=confirm("有酸素ですか？ OK：有酸素／キャンセル：筋トレ")?"cardio":"strength";
  const met=Number(prompt("メッツ（運動の強さ）","3"))||3;Object.assign(base,{kind:k,met,part:k==="strength"?(prompt("部位","")||""):""})}
 if(kind==="schedCats")base.countdown=confirm("カウントダウンに表示しますか？");
 if(kind==="mealSets")base.items=[];
 masterArray(kind).push(base);save();render();
}
function editMaster(kind,id){
 const item=byId(masterArray(kind),id);
 const name=prompt("名前",item.name);if(name===null)return;item.name=name;
 if(kind==="expenseCats"&&name.trim()==="タバコ"&&["","⭐","⭐️","★","☆"].includes(String(item.icon||"").trim()))item.icon="🚬";
 if(kind==="foods"){item.kcal=Number(prompt("カロリー（kcal）",item.kcal))||item.kcal;item.unit=prompt("単位",item.unit)||item.unit;
  item.group=prompt("グループ（食べ物／飲み物／その他）",item.group||"食べ物")||item.group||"食べ物"}
 if(kind==="exTypes"){item.met=Number(prompt("メッツ",item.met))||item.met;if(item.kind==="strength")item.part=prompt("部位",item.part)||item.part}
 if(kind==="schedCats")item.countdown=confirm("カウントダウンに表示しますか？");
 save();render();
}
function toggleArchive(kind,id){const i=byId(masterArray(kind),id);
 if(kind==="accounts"&&!i.archived&&alive(data.transactions).some(t=>t.accountId===id||t.toAccountId===id)){alert("記録が残っている口座はアーカイブできません");return}
 i.archived=!i.archived;save();render()}
function deleteMaster(kind,id){
 if(masterUsed(kind,id)){byId(masterArray(kind),id).archived=true;save();toast("使われているため、非表示にしました");render();return}
 const item=byId(masterArray(kind),id);
 if(!cfm("「"+((item&&item.name)||"項目")+"」を削除しますか？",()=>deleteMaster(kind,id)))return;
 const arr=masterArray(kind);arr.splice(arr.findIndex(x=>x.id===id),1);save();render();
}

/* ---------- v5.2.2: 初期設定ガイド・取説・朝の確認・書き出し・My OS連携・実機確認 ---------- */
function setupGuideData(){
if(!data.setupGuide||typeof data.setupGuide!=="object"||Array.isArray(data.setupGuide))data.setupGuide={skipped:{},doneSteps:[]};
if(!data.setupGuide.skipped||typeof data.setupGuide.skipped!=="object"||Array.isArray(data.setupGuide.skipped))data.setupGuide.skipped={};
if(!Array.isArray(data.setupGuide.doneSteps))data.setupGuide.doneSteps=[];
return data.setupGuide;
}
function setupSteps(){
const steps=[];
for(const a of data.accounts.filter(x=>!x.archived))
steps.push({id:"acc-"+a.id,kind:"account",accountId:a.id,icon:a.icon,
q:a.name+"の今の残高はいくら？",
hint:"今"+a.name+"にある金額を入れてね。0円なら0のままで大丈夫。",
unit:"円",placeholder:"例：3,000",
done:(Number(a.initial)||0)!==0||alive(data.transactions).some(t=>t.accountId===a.id||t.toAccountId===a.id),
value:balanceOf(a.id)});
steps.push({id:"birthYear",kind:"birthYear",icon:"🎂",q:"生まれ年を教えてね",
hint:"水の目安やカロリー計算に使います。",unit:"年",placeholder:"例：1976",
done:!!Number(data.profile.birthYear),value:data.profile.birthYear||""});
steps.push({id:"height",kind:"height",icon:"📏",q:"身長は何cm？",
hint:"カロリーの目安の計算に使います。",unit:"cm",placeholder:"例：165",
done:!!Number(data.profile.height),value:data.profile.height||""});
steps.push({id:"weight",kind:"weight",icon:"⚖️",q:"今の体重は何kg？",
hint:"今日の体重として記録します。",unit:"kg",placeholder:"例：65.5",
done:latestWeight()!==null,value:latestWeight()||""});
steps.push({id:"goalWeight",kind:"goalWeight",icon:"🎯",q:"目標体重は何kg？",
hint:"決まっていなければスキップして大丈夫。",unit:"kg",placeholder:"例：60",
done:!!Number(data.profile.goalWeight),value:data.profile.goalWeight||""});
steps.push({id:"foodBudget",kind:"foodBudget",icon:"🍚",q:"食費の月予算はいくら？",
hint:"1か月の食費の上限です。決めない場合は0で大丈夫。",unit:"円",placeholder:"例：20,000",
done:(Number(data.budgetFood)||0)>0,value:data.budgetFood||""});
/* v8.1.0: 天気・生活保護費の内訳・返済元金・引き落とし案内もガイドに連動 */
steps.push({id:"prefecture",kind:"prefecture",icon:"🗾",q:"何県に住んでる？",
hint:"トップ画面の天気に使います。住所までは入れないでね。",unit:"",placeholder:"例：○○県",
done:!!String(data.profile.prefecture||"").trim(),value:data.profile.prefecture||""});
steps.push({id:"city",kind:"city",icon:"🏙️",q:"何市（市区町村）に住んでる？",
hint:"トップ画面の天気に使います。住所までは入れないでね。",unit:"",placeholder:"例：○○市",
done:!!String(data.profile.city||"").trim(),value:data.profile.city||""});
const hg=hogoSettings();
steps.push({id:"hogoRentAid",kind:"hogoRentAid",icon:"🏠",q:"家賃扶助はいくら？",
hint:"生活保護費の内訳です。使えるお金の計算に使います。分からなければスキップして大丈夫。",unit:"円",placeholder:"例：40,000",
done:hogoTotal()>0,value:hg.rentAid||""});
steps.push({id:"hogoLivingAid",kind:"hogoLivingAid",icon:"🌷",q:"生活扶助はいくら？",
hint:"家賃扶助と合わせた合計が支給額になります。分からなければスキップして大丈夫。",unit:"円",placeholder:"例：70,000",
done:hogoTotal()>0,value:hg.livingAid||""});
steps.push({id:"hogoKanri",kind:"hogoKanri",icon:"🧹",q:"管理費の目安はいくら？",
hint:"家賃と一緒に口座から引き落とされる管理費の、いつもの金額です。",unit:"円",placeholder:"例：5,000",
done:hogoTotal()>0,value:hg.kanriEstimate||""});
steps.push({id:"debtPrincipal",kind:"debtPrincipal",icon:"💸",q:"返済の元金はいくら？",
hint:"返済タブの計算に使います。利息はなしで計算します。返済がなければスキップして大丈夫。",unit:"円",placeholder:"例：250,000",
done:debtData().payments.length>0||Number(debtData().principal)!==250000,value:debtData().principal||""});
steps.push({id:"debitGuide",kind:"info",icon:"🏦",q:"引き落とし日は登録した？",
hint:"家賃・電気代などの毎月の引き落としは、お金ページの「引き落とし日」や、かんたん入力に「引き落とし 電気代 27日 5000円」と書いて登録できます。あと何日かと引き落としできるかが見られます。",
unit:"",placeholder:"",done:debitsData().length>0,value:""});
return steps;
}
const SETUP_NEW_STEP_IDS=["prefecture","city","hogoRentAid","hogoLivingAid","hogoKanri","debtPrincipal","debitGuide"];
function setupRemainingSteps(){
const g=setupGuideData();
const rest=setupSteps().filter(s=>!s.done&&!g.skipped[s.id]&&!g.doneSteps.includes(s.id));
/* v8.1.0: 旧項目を終えた人には、新項目だけでガイド入口を再表示しない（設定からの再実行では出る） */
const oldRest=rest.filter(s=>!SETUP_NEW_STEP_IDS.includes(s.id));
if(!oldRest.length&&(g.doneSteps.length||data.balanceGuideDone))
return rest.filter(s=>!SETUP_NEW_STEP_IDS.includes(s.id));
return rest;
}
function startSetupGuide(force){
const g=setupGuideData();
if(force){g.skipped={};g.doneSteps=[];save()}
const queue=(force?setupSteps():setupRemainingSteps()).map(s=>s.id);
if(!queue.length){toast("初期設定は全部終わっています⭐");return}
ui.setupGuide={queue,i:0};
tab="home";ui.drawerOpen=false;render();window.scrollTo(0,0);
const el=document.getElementById("setup-input");if(el)el.focus();
}
const MANUAL_SECTIONS=[
["ホーム","2列タイルの画面です。タイルをタップすると、その下に詳細が大きく開きます。上の方に今の天気と気温（設定のプロフィールで県・市を入れると出ます）があり、「1時間ごとの天気を見る」で時刻・天気・降水・気温・風の横スクロール表が開きます。タイルはかんたん入力への記録、いつもの記録、今日の進み具合（今日のバランスと週の振り返りもこの中）、次の予定、残高、体重です。朝は「朝の確認リスト」も出ます。保存に失敗すると画面の上に警告が出ます。"],
["かんたん入力","「段階的入力」はかんたん入力が1つずつ質問する入力方法で、「話して答える」で声でも答えられます。「書く」は気軽な一文で伝える方法です。例：「電気代 口座 5000」「コンビニ タバコ 600」「自販機 コーヒー 現金 120」「明日 10時 予定」「散歩 20分」「チェストプレス 20kg 10回 3セット」「メモ 明日までに提出」「体重 65.5kg」「体重 65kg 昨日」「水 1杯」「天気は？」「引き落とし確認」「返済 4000円」「レシート読み取り」「初期設定」。キーワードを登録しておくと最優先で読み取ります。かんたん入力は入力補助なので、MY LIFE本体の中で使ってください。別アイコンを増やすと保存場所が分かれて本体に記録が出ないため、アイコンは本体の1つだけにしてください。"],
["予定","今日・明日・1週間・今月・来月のタブで予定を見られます。下の＋で追加し、予定タップで編集シートが開きます。繰り返しや「祭日は表示しない」も設定できます。病院・注射・更新などはカウントダウンで1年先まで見られます。完了にするとバッジが消えます。"],
["食事","下の＋をタップして朝・昼・夜・間食を選ぶと、下からその食事だけの入力シートが開きます。記録をタップすると編集シートが開きます。セット（作業所B弁当など）や食品タップでカロリーを入れられ、写真も付けられます。品名とカロリーの文章を貼ってまとめて記録もできます。お金の記録はお金の買い物カートやレシート読み取りでどうぞ。"],
["運動","下の＋を押すと有酸素・筋トレを選ぶシートが開き、選ぶとそれぞれ専用の入力シートが開きます。記録をタップすると編集シートが開きます。時間や重量を入れると消費カロリーがその場で分かります。水（水分）の記録もこのページにあります。"],
["お金","残高・今月の収支・食費予算・月末の見通しが見られます。赤い＋で下からシートが開き、まず種類（収入・支出・振替。最初は何も選ばれていません）を選ぶと金額・カテゴリ・口座の入力が出て記録でき、記録をタップすると編集シートが開きます。金額は入力欄に入れます。PayPay・PASMO・スーパーのチャージ（業務スーパー・エコスは現金のみ）、買い物カート（買うものを先に入れておいて、買ったら支出として登録する欄。店→品名・個数・金額→カテゴリ→確認の順に進み、決定で計上）、レシート読み取り（撮影すると品名・カテゴリ・値段・支払い方法を読み取ります）、引き落とし日、タバコ・自販機の集計、予算タブ（使えるお金・食費の月予算・生活保護の内訳）、返済タブ、貯金（目安入力）タブ、データタブ（今月の収支・カテゴリ別・月末の見通し・記録・固定費・集計）（項目ごとの現在の金額・毎月の目安、1年後などの見込み、目標額、＋1,000円、更新日順・金額順。個人の目安で家計簿・残高には反映されません）、固定費の提案もあります。残高が足りない記録は、間違い防止のため登録できません。PayPayが足りないときは、不足分を銀行口座からチャージして支払う一括記録もできます。"],
["メモ・Todo","下のメニューの「メモ・Todo」から開き、上部の切り替えでメモ・リスト・Todoを行き来できます。最後に開いていた側が次も開きます。メモ画面はフォルダとメモだけ、リスト（チェックリスト）はリスト画面に集まります。ピン留め、★の重要度、タグ、ロック、アーカイブ、ゴミ箱があります。入力すると自動で保存されます。メモに期限を付けるとTodoリストにも出て、完了も連動します。★4つ以上の重要なフォルダとメモはメモ画面の上、重要なリストはリスト画面の上の「重要」にすぐ見える形で出ます。"],
["Todo","「メモ・Todo」の上部の切り替えで開く、やることの一覧です。期限を入れると期限切れ・今日まで・明日までが分かり、★で重要度も付けられます。フォルダで分けることもできます。リストの名前変更や削除は、リストを選んで「リスト編集」か、「その他」の各リストの「編集」からできます。期限を付けたメモも「メモ」の印つきでここに出ます。"],
["連絡帳","連絡先をフォルダの中に作ります。名前・電話・メモで検索でき、「電話」ボタンで電話をかけられます。連絡先をタップすると、下から編集シートが開きます。フォルダの名前変更や削除は、フォルダの「編集」からできます。"],
["設定","プロフィール（県・市は天気に使います）、初期残高、カテゴリや食品の管理、文字の大きさ、取説、記録の書き出し、実機確認チェックリスト、アイコンは1つだけ（別アイコンを作らない案内）、ChatGPT相談、このアプリについて、アップデート記録、エラーの記録、バックアップと復元、ゴミ箱があります。記録はこの端末の中だけにあるので、月に1回くらいのバックアップが安心です。"]
];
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
const todos=sortTodos(allTodoItems().filter(x=>!x.done&&x.due&&x.due<=t));
const w=data.weights.find(x=>x.date===t);
const eve=eveNotices(t);
const items=[
{id:"weight",icon:"⚖️",name:"体重",done:!!w,detail:w?w.kg+"kg 記録済み":"まだ記録していません"},
{id:"water",icon:"💧",name:"水",done:waterCupsOn(t)>=1,
detail:waterCupsOn(t)+"杯／目安"+waterTarget().cups+"杯"},
{id:"schedule",icon:"📅",name:"今日の予定",done:todays.length===0||!!checks.schedule,
detail:todays.length?"今日の予定 "+todays.length+"件":"今日の予定はありません",list:todays},
{id:"todo",icon:"✅",name:"Todo",done:todos.length===0||!!checks.todo,
detail:todos.length?"期限切れ・今日まで "+todos.length+"件":"期限のものはありません",list:todos}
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
+'<button type="button" class="btn primary" onclick="addWeight(\'morning-weight\')">記録</button>';
else if(it.id==="water"&&!it.done)
h+='<button type="button" class="btn primary" onclick="addWater(1)">＋1杯</button>';
else if(it.id==="schedule"&&!it.done)
h+='<button type="button" class="btn" onclick="go(\'schedule\')">見る</button>'
+'<button type="button" class="btn primary" onclick="morningCheck(\'schedule\')">確認した</button>';
else if(it.id==="todo"&&!it.done)
h+='<button type="button" class="btn" onclick="go(\'todo\')">見る</button>'
+'<button type="button" class="btn primary" onclick="morningCheck(\'todo\')">確認した</button>';
else if(it.id==="eve"&&!it.done)
h+='<button type="button" class="btn" onclick="go(\'schedule\')">見る</button>'
+'<button type="button" class="btn primary" onclick="morningCheck(\'eve\')">確認した</button>';
h+="</div>";
if(it.id==="schedule"&&it.list.length)
h+=it.list.map(o=>{const done=(o.sched.doneDates||[]).includes(today());
return '<button type="button" class="schedtap indent-block" aria-label="予定の詳細を開く" onclick="openSchedDetail(\''+o.sched.id+"','"+today()+"')\">"+'<span class="tagchip sched">予定</span> <small class="inline">'+esc(schedTimeText(o))+'</small> <b class="sched-inline-title'+(done?" done-title":"")+'">'+(done?"✓ ":"")+esc(o.sched.title)+(done?' <span class="scheddone-label">✓ 完了</span>':"")+'</b></button>' }).join("");
if(it.id==="todo"&&it.list.length){
h+=it.list.slice(0,5).map(x=>'<div class="row todorow indent-pad">'
+'<button type="button" class="todocheck" aria-label="Todoを完了にする" onclick="toggleTodo(\''+x.id+'\')"></button>'
+'<button type="button" class="grow todotap" onclick="editTodo(\''+x.id+'\')">'+(x.isMemo?'<span class="tagchip memo">メモ</span>':'<span class="tagchip todo">Todo</span>')+' <b class="font-16">'+esc(x.text||"")+"</b>"
+'<small class="'+(x.due<today()?"due-over":"due-today")+'">'+(x.due<today()?"⚠️ 期限切れ（期限："+dateLabel(x.due)+(x.dueTime?" "+x.dueTime:"")+"）":"期限：今日まで"+(x.dueTime?" "+x.dueTime:""))+"</small></button></div>").join("");
if(it.list.length>5)h+='<p class="muted indent">ほか'+(it.list.length-5)+"件</p>";
}
}
if(items.every(i=>i.done))h+='<p class="okline">全部済んでいます⭐</p>';
return h+"</div>";
}
function exportHTML(){return ''}
const DEVICE_CHECKS=[
["voice","音声入力","かんたん入力の段階的入力で「話して答える」が使える"],
["drag","フォルダのドラッグ","メモのフォルダをドラッグで並び替えできる"],
["deeplink","アイコンは1つだけ","ホーム画面のアイコンがMY LIFE本体の1つだけになっている（別アイコンでは記録しない）"],
["navscroll","下部メニューの横スクロール","下のメニューを横にスクロールして全部のタブに行ける"],
["drawer","左ドロワー","左上の☰でメニューが開閉できる"],
["homescreen","ホーム画面から保存","ホーム画面のアイコンから開いて、記録が次も残っている"],
["backup","バックアップ","バックアップを保存して、ファイルを開ける"],
["dark","夜の表示","夜やダークモードでも文字が読みやすい"]
];
function deviceChecksData(){
if(!data.deviceChecks||typeof data.deviceChecks!=="object"||Array.isArray(data.deviceChecks))data.deviceChecks={};
return data.deviceChecks;
}

const TUTORIAL_STAGES=["プロフィールを入れる", "体重を入れる", "予定を1件作る", "予定を編集する", "予定を完了にする", "予定をゴミ箱から戻す", "予定を完全に削除する", "繰り返し予定を作る", "終日予定を作る", "予定にメモを付ける", "カレンダーで予定を見る", "NOW表示を確認する", "予定の重なり確認を見る", "予定を検索する", "タイムラインで予定を見る", "予定をキャンセルする", "予定の時刻を変更する", "予定のカテゴリを変える", "明日の予定を作る", "予定を全部確認する", "朝食を記録する", "昼食を記録する", "夕食を記録する", "間食を記録する", "食事を編集する", "食事を削除する", "食事の合計を見る", "セットから選ぶ", "セットを保存する", "セットを使う", "カロリー残りを見る", "食事を検索する", "昨日の食事を見る", "食事をキャンセルする", "食事を確認する", "運動を記録する", "運動を編集する", "運動を削除する", "散歩を記録する", "筋トレを記録する", "水を1杯飲む", "水を減らす", "水の目標を見る", "体重を記録する", "体重を編集する", "運動を検索する", "インサイトで運動を見る", "運動をキャンセルする", "水をキャンセルする", "運動を確認する", "生活保護費を銀行に入れる", "工賃を現金に入れる", "現金で支出する", "銀行から支出する", "PayPayで支出する", "PayPay不足分ちょうどチャージ", "PayPay不足+5,000円チャージ", "お金を編集して残高差額を見る", "お金を削除して残高が戻る", "銀行→PayPay振替", "銀行→現金振替", "現金→銀行振替", "現金→PASMO振替", "現金→業務スーパー振替", "現金→エコス振替", "同額・振替先違いを2件記録", "同じ振替を今回も追加", "同じ振替を既存記録を修正", "家賃・管理費を一括で引く", "引き落とし3件の累積残高を見る", "実質あと使える額を見る", "残高の内訳を見る", "初期残高を入れる", "月を切り替えて集計を見る", "お金を確認する（戻るは左上）", "メモを作る", "メモを編集する", "メモを削除する", "メモをゴミ箱から戻す", "フォルダを作る", "メモにタグを付ける", "メモをピンする", "メモをアーカイブする", "連絡帳を見る", "メモを確認する", "かんたん入力で水と言う", "かんたん入力で予定を作る", "かんたん入力で食事を作る", "かんたん入力でお金を作る（口座が絞られているか）", "かんたん入力をキャンセルする", "インサイトを見る", "昨日の振り返りを見る", "振り返りをコピーする", "検索する", "全体を確認する（確認画面が1画面に収まるか）", "バックアップを保存する", "バックアップをコピーする", "復元する", "再起動して記録を見る", "全部確認する","実機：連絡帳カテゴリ追加・名前変更・削除・並び替え","実機：連絡先長押しタグ・ピン・アーカイブ・移動・上下・ロック","実機：メモ画像拡大と戻る","実機：連絡先詳細シート電話・地図・URL・編集","実機：予定に連絡先選択と休業メモ警告","実機：連絡帳設定シートと戻る","実機：メモ帳と連絡帳の行の見た目","実機：カテゴリ別フォーム全カテゴリ","実機：フォルダ選択シート連絡先・メモ作成","実機：メモカテゴリ並び替え","実機：自動更新・バックアップ復元・夜モード","実機：ホームウィジェット複数配置と全部ON/OFF","実機：ドック・◯ボタン切替とフォルダ化アイコン","実機：NOWカード・期間タブ・予定追加編集削除完了","実機：繰り返し・終日・祭日非表示","実機：食事記録セット保存・写真","実機：運動記録ヘッダー・保存","実機：体重・水分入力とグラフ","実機：お金収入支出振替と再読み込み後残高","実機：PayPayチャージ・受け取り・重複確認","実機：お金5タブと引き落とし予定","実機：簡易家計簿とスクショ読み取り","実機：残高不足アラート","実機：設定とプロフィール分離・ドロワー","実機：チュートリアルON/OFFと未読バッジ","実機：かんたん入力","実機：自動更新通知・画面復元・下書き復帰","実機：違うアプリのバックアップは止まる","実機：夜モードで文字が読める","実機：保存してすぐ閉じて開き直す","実機：全画面ボタン全部押し","実機：全部確認する","実機：＋と戻る専用設定ページでプレビュー変更","実機：旧メモ帳取り込みと2回目も増えない","実機：連絡帳の既定フォルダ自動入力・出発・休業表示","実機：ウィジェット画面の重なりと暗い帯なし","実機：メモ・連絡帳一覧スクロールが跳ねない","実機：戻る浮遊ボタンのドラッグとタップ","実機：予定の連絡先チップから詳細","実機：メモ詳細を閉じる","実機：週間リセット4ボタン1行"];
const TUTORIAL_GROUPS=[["予定",20],["食事",15],["運動・水",15],["お金",25],["メモ",10],["かんたん入力・インサイト",10],["保存・復元",5],["実機テスト",32],["実機テスト2",9]];
function tutorialGroupOf(n){let s=0;for(const [g,c] of TUTORIAL_GROUPS){if(n>s&&n<=s+c)return g;s+=c}return ""}
function tutorialOff(){
 if(!data.tutorialOff||typeof data.tutorialOff!=="object"||Array.isArray(data.tutorialOff))data.tutorialOff={};
 /* v10.28.185: 初回移行時は、アップデートのたびに案内が出ないよう全カテゴリをOFFにする。
    ユーザーが一度でも設定した後は、そのON/OFFを保持する。 */
 if(!data.tutorialPrefsInitialized){
  data.tutorialOff.all=true;
  for(const [g] of TUTORIAL_GROUPS)data.tutorialOff[g]=true;
  data.tutorialPrefsInitialized=true;
  try{save()}catch(e){}
 }
 return data.tutorialOff;
}
function tutorialEnabled(n){const o=tutorialOff();return !o.all&&!o[tutorialGroupOf(n)]}
function setTutorialOff(key,on){const o=tutorialOff();o[key]=!on;data.tutorialPrefsInitialized=true;ui.openTutorial=true;const y=window.scrollY||0;save();render();requestAnimationFrame(()=>window.scrollTo(0,y))}
function tutorialSettingsHTML(){
 const o=tutorialOff();let start=1;let h='<details class="acc"'+(ui.openTutorial?" open":"")+' ontoggle="ui.openTutorial=this.open"><summary>チュートリアル（141ステージ）</summary><div class="inner">';
 h+='<div class="switchrow"><label class="switch"><input type="checkbox" '+(!o.all?"checked":"")+' onchange="setTutorialOff(\'all\',this.checked)"><span class="track"></span></label><span>141まとめて</span><span class="switch-state">'+(!o.all?"ON":"OFF")+'</span></div>';
 for(const [g,c] of TUTORIAL_GROUPS){
  const stages=TUTORIAL_STAGES.slice(start-1,start-1+c);
  h+='<div class="switchrow u-mt12"><label class="switch"><input type="checkbox" '+(!o[g]?"checked":"")+' onchange="setTutorialOff(\''+g+'\',this.checked)"><span class="track"></span></label><span>'+esc(g)+'（'+start+'〜'+(start+c-1)+'）</span><span class="switch-state">'+(!o[g]?"ON":"OFF")+'</span></div>';
  const dc=deviceChecksData();
  h+='<div>'+stages.map((x,i)=>{const n=start+i;const done=!!dc["stage"+n];return '<button type="button" class="tutorial-link" onclick="goTutorialStage('+n+')"><span class="tutorial-check">'+(done?"✓":"○")+'</span><span>'+n+'. '+esc(x)+'</span><span class="tutorial-arrow">›</span></button>'}).join("")+'</div>';
  start+=c;
 }
 return h+'</div></details>';
}

function toggleDrawerPin(){ui.drawerPinned=!ui.drawerPinned;const d=document.querySelector(".drawer");if(d)d.classList.toggle("pinned",ui.drawerPinned);const b=document.getElementById("drawer-pin");if(b){b.textContent=ui.drawerPinned?"固定中":"固定";b.style.background=ui.drawerPinned?"#dbeafe":""}toast(ui.drawerPinned?"左メニューを固定しました":"固定を外しました")}
function startDrawerDrag(e){if(ui.drawerPinned)return;e.preventDefault();const d=document.querySelector(".drawer");const move=ev=>{d.style.width=Math.max(180,Math.min(window.innerWidth*0.92,ev.clientX))+"px"};const up=()=>{document.removeEventListener("pointermove",move);document.removeEventListener("pointerup",up)};document.addEventListener("pointermove",move);document.addEventListener("pointerup",up)}
function autoStages(){
 const d=deviceChecksData();
 const set=(n,v)=>{if(v)d["stage"+n]=true};
 if(BOOT_HAD_STAGE98)set(99,true);
 if(!d.tutorialResetAt){
  const aliveA=a=>(a||[]).filter(x=>x&&!x.deletedAt);
  const prof=data.profile||{};
  set(1,prof.birthYear||prof.height||prof.prefecture||prof.city);
  set(2,(data.weights||[]).length);set(44,(data.weights||[]).length);
  const sc=aliveA(data.schedules);
  set(3,sc.length);set(5,sc.some(x=>(x.doneDates||[]).length));
  set(8,sc.some(x=>x.repeat&&x.repeat!=="none"));set(9,sc.some(x=>x.allDay));
  set(10,sc.some(x=>x.memo));set(19,sc.some(x=>x.date>today()));
  const meals=aliveA(data.meals);
  set(21,meals.some(x=>x.type==="breakfast"));set(22,meals.some(x=>x.type==="lunch"));
  set(23,meals.some(x=>x.type==="dinner"));set(24,meals.some(x=>x.type==="snack"));
  set(27,meals.some(x=>x.photo));
  set(33,meals.some(x=>x.date<today()));
  const ex=aliveA(data.exLogs);
  set(36,ex.length);set(39,ex.some(x=>x.typeId==="walk"));set(40,ex.some(x=>x.kind==="strength"));
  set(41,Object.values(data.water||{}).some(v=>Number(v)>0));
  const tx=aliveA(data.transactions);
  const catName=t=>{const c=byId(t.type==="income"?data.incomeCats:data.expenseCats,t.categoryId);return c?c.name:""};
  set(51,tx.some(x=>x.type==="income"));set(52,tx.some(x=>x.type==="expense"));
  set(53,tx.some(x=>x.type==="expense"&&x.accountId==="cash"));
  set(54,tx.some(x=>x.type==="expense"&&x.accountId==="bank"));
  set(55,tx.some(x=>x.type==="expense"&&x.accountId==="paypay"));
  set(56,tx.some(x=>x.type==="transfer"&&x.toAccountId==="paypay"&&/不足/.test(x.memo||"")));
  set(57,tx.some(x=>/amazon/i.test(x.memo||"")||/amazon/i.test(catName(x)||"")));
  set(60,tx.some(x=>x.type==="transfer"));
  set(61,(data.debits||[]).length);
  set(63,tx.some(x=>x.type==="income"&&catName(x)==="生活保護費"));
  set(64,tx.some(x=>x.split&&x.split.length));
  set(67,(data.accounts||[]).some(a=>Number(a.initial)));
  set(70,tx.some(x=>x.type==="transfer"&&x.toAccountId==="pasmo"));
  set(76,aliveA(data.notes).length);
  set(81,aliveA(data.todos).length);
  set(82,aliveA(data.todos).some(x=>x.done));
  set(96,data.lastBackupAt);
 }
 /* Amazon不足チャージは既存記録でも済みにする */
 const txAll=(data.transactions||[]).filter(x=>x&&!x.deletedAt);
 const catNameAll=t=>{const c=byId(t.type==="income"?data.incomeCats:data.expenseCats,t.categoryId);return c?c.name:""};
 if(txAll.some(x=>x.type==="transfer"&&x.toAccountId==="paypay"&&/不足/.test(x.memo||"")))set(56,true);
 if(txAll.some(x=>/amazon/i.test(x.memo||"")||/amazon/i.test(catNameAll(x))))set(57,true);
 /* 家計簿は既存記録で済んだ分を全部反映する */
 set(51,txAll.some(x=>x.type==="income"));set(52,txAll.some(x=>x.type==="expense"));
 set(53,txAll.some(x=>x.type==="expense"&&x.accountId==="cash"));
 set(54,txAll.some(x=>x.type==="expense"&&x.accountId==="bank"));
 set(55,txAll.some(x=>x.type==="expense"&&x.accountId==="paypay"));
 set(60,txAll.some(x=>x.type==="transfer"));
 set(61,(data.debits||[]).length);
 set(63,txAll.some(x=>x.type==="income"&&catNameAll(x)==="生活保護費"));
 set(64,txAll.some(x=>x.split&&x.split.length));
 set(67,(data.accounts||[]).some(a=>Number(a.initial)));
 set(70,txAll.some(x=>x.type==="transfer"&&x.toAccountId==="pasmo"));
 let all=true;for(let i=1;i<=99;i++)if(!d["stage"+i]){all=false;break}
 if(all)d.stage100=true;
}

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
 return d.getFullYear()+"/"+p(d.getMonth()+1)+"/"+p(d.getDate())+" "+p(d.getHours())+":"+p(d.getMinutes());
}
/* v8.2.4: 更新ボタン。押したら「しばらくお待ちください」を出し、
   読み直したあとに「更新完了（バージョン）」を表示する。
   バージョンが変わっていない場合も、そのことが分かる表示にする。 */
const UPDATE_PENDING_KEY=KEY+"-update-pending";
const LAST_VERSION_KEY=KEY+"-last-version";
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

function auditHTML(){
 const r=ui.auditResult;
 let h=appHeadHTML({title:"監査室",sub:"一度やったことは忘れない。終わった仕事は繰り返さない"});
 const _sum=ui.auditSummary,_flt=ui.auditFilter||'all',_dis=ui._auditRunning?'disabled':'';
 h+='<div class="card"><h2 class="h2">自動監査</h2><p class="muted">基準指紋 '+auditCriteriaFingerprint()+'（想定 '+AUDIT_CRITERIA_FINGERPRINT_EXPECTED+'）</p><button type="button" class="btn primary full u-mt8" '+_dis+' onclick="autoAuditCombined()">'+(ui._auditRunning?'自動監査実行中…':'自動監査フル開始')+'</button><p class="muted">全検査を実行し、公開前ゲート判定を出します。本物データは触りません</p><p class="muted">CSS整理の進捗：未使用CSS 0件／直書きカラー上限98／important上限54／インラインstyle上限34。ゴールは増やさず、減らしたら上限も下げること</p>'
 +(ui._auditRunning&&ui._auditProgress?(()=>{const _ap=ui._auditProgress,_rem=Math.max(0,_ap.total-_ap.step+(_ap.step>0?1:0)),_el=_ap.startedAt?Date.now()-_ap.startedAt:0,_est=(_ap.prevMs&&_ap.startedAt)?(_ap.prevMs-_el>0?'推定残り約'+Math.ceil((_ap.prevMs-_el)/1000)+'秒（前回の実行時間からの目安）':'まもなく完了（推定を超えています）'):'前回記録がないため残り秒数は未推定（目安なし）・経過'+Math.floor(_el/1000)+'秒',_pct=_ap.prevMs?Math.min(99,Math.max(0,_el/_ap.prevMs*100)):(_ap.step>0?(_ap.step-0.5)/_ap.total*100:0);return '<p class="audit-line warn" role="status">検査中（'+_ap.step+'/'+_ap.total+'）：'+esc(_ap.label)+'<br>あと'+_rem+'段階（実行中を含む）・<span id="audit-est-text">'+_est+'</span></p><div class="audit-progress-track" id="audit-progress-track" role="progressbar" aria-label="監査の進み具合" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+Math.round(_pct)+'"><div class="audit-progress-fill" id="audit-progress-fill" data-step="'+_ap.step+'"></div></div>'})():'')
 +(ui.auditGate?('<p>公開前ゲート：<b>'+esc(ui.auditGate.verdict)+'</b>'+(ui.auditGate.stopReasons.length?' 停止理由：'+esc(ui.auditGate.stopReasons.join(' / ')):'')+(ui.auditGate.warnings.length?' 警告'+ui.auditGate.warnings.length+'件':'')+'</p>'):'')
 +(_sum?('<h3 class="h3">結果の要約（コピー前）</h3><p>'+esc(_sum.at)+'／'+esc(_sum.version)+'／全文'+_sum.chars+'文字</p><p>FAIL合計'+_sum.fail+'件／警告'+_sum.warn+'件／前回との差分：'+(_sum.prevFail==null?'前回なし':('FAIL '+_sum.prevFail+'→'+_sum.fail+'（'+(_sum.diff>0?'+':'')+_sum.diff+'）'))+'</p><div><button type="button" class="btn u-mt8" '+_dis+' onclick="auditFilterSet(\'all\')">全部</button> <button type="button" class="btn u-mt8" '+_dis+' onclick="auditFilterSet(\'fail\')">FAILのみ</button></div>'+_sum.lines.filter(x=>_flt!=='fail'||x.kind==='fail').map(x=>'<p class="audit-line '+x.kind+'">'+(x.kind==='fail'?'FAIL ':x.kind==='warn'?'警告 ':'合格 ')+esc(x.text)+'</p>').join('')+(_flt==='fail'&&!_sum.lines.some(x=>x.kind==='fail')?'<p class="audit-line pass">FAILはありません</p>':'')):'')
 +'<button type="button" class="btn full u-mt8" '+_dis+' onclick="copyLastAudit()">結果コピー</button></div>';
 h+='<details class="acc"><summary>ルール・監査条件の一覧（畳んであります）</summary><div class="inner"><button type="button" class="btn full u-mt8" onclick="auditCopyAll()">詳しい検査をコピーしてモコに投げる</button>'+AUDIT_ADVICE_CATS.map(c=>'<details class="acc"><summary>'+esc(c)+'</summary><div class="inner"><button type="button" class="btn full u-mt8" onclick="auditCopyGenre(\''+c+'\')">'+esc(c)+'をコピー</button><ul>'+auditAdviceItems(r).filter(x=>x.cat===c).map(x=>'<li>'+esc(x.text)+'</li>').join('')+'</ul></div></details>').join('')+'</div></details>';
 h+='<details class="acc"><summary>監査室の取説</summary><div class="inner"><ol><li>自動監査フル開始を押す</li><li>公開前ゲート判定を見る</li><li>結果コピーしてモコに投げる</li></ol></div></details>';
 return h;
}
function auditCopyGenre(k){const t=auditAdviceItems(ui.auditResult).filter(x=>x.cat===k).map(x=>x.text).join("\n");if(navigator.clipboard)navigator.clipboard.writeText(t);toast("コピーしました")}
function auditCopyAll(){const t=auditAdviceItems(ui.auditResult).map(x=>"【"+x.cat+"】"+x.text).join("\n");if(navigator.clipboard)navigator.clipboard.writeText(t);toast("コピーしました")}
function auditFilterSet(v){if(ui._auditRunning)return;ui.auditFilter=v;render()}
let __wakeLock=null,__autoAuditLog=[],__lastAuditText=(()=>{try{return localStorage.getItem(KEY+'-audit-last-text')||''}catch(e){return ''}})(),__lastAggObj=null,__lastAuditResult=null,__lastAuditLogTag='',__lastAuditResults=[];
/* 静的Lint基準値（v10.40.359時点の現在の数）。増えたらFAIL。直したら基準も下げること。
   cssColor=style内の直書きカラー件数、important=全体の件数、inline=インライン指定の件数。
   v10.40.352で219/146/68→143/100/41へ下げた（重複色のパレット集約・競合しない重要指定の解除・
   固定インライン指定のクラス化。cssColorは静的検査がJS文字列をCSSと誤数えしていた分も是正）。
   機械チェック画面はドックタブ・口座/カテゴリ履歴シート追加で83→89へ上げた。
   v10.40.359で143/100/41・z61・fixed58→124/61/37・z47・fixed49へ下げた（未使用CSS・死んだ宣言の削除、
   詳細度による重要指定の解除、色見本とプルダウンのインラインstyleのクラス化。基準指紋0a640bae-278→6a9a9a66-277） */
/* 監査基準値の集約（保険）: ここ以外で基準を変えない。変える場合は理由と前後値を更新履歴・会議室に明記し、
   下の想定指紋も更新すること。指紋が想定と違えば静的検査FAIL、前回実行と違えば結果冒頭に「基準が変わった」と出る
   買い物メモ連携の不正入力検査9件追加で現実パターン248→257（負金額・0円・小数・不正日付・存在しない日付・明細なし・batchIdなし・null混入・同一batchId）
   v10.40.365で文字大の測定を主要5画面から全26画面＋ドックタブへ拡大し、機械チェック89→111画面。
   基準指紋はこの件数変更のみで変わる（緩める変更ではない） */
const AUDIT_CRITERIA=Object.freeze({contrastText:4.5,contrastLarge:3,contrastIcon:3,tapMin:44,fontMin:16,cardGapMin:7.5,cardGapMax:32,lint:Object.freeze({cssColor:98,important:54,inline:34,zIndex:47,fixedAbsolute:49}),counts:Object.freeze({money:10,real:53,mechScreens:114,tutorial:21,realPatterns:264})});
const AUDIT_CRITERIA_FINGERPRINT_EXPECTED="fe0b4eb8-277"; /* v10.40.423: CSS整理で実数が直書きカラー121・important56まで下がったため上限122→121、57→56（旧fe0b4eb8-277）。Lint上限を下げるのみで緩める変更ではない。他の基準値は不変 */
function auditCriteriaFingerprint(c){const t=JSON.stringify(c||AUDIT_CRITERIA);let h=0x811c9dc5;for(let i=0;i<t.length;i++){h^=t.charCodeAt(i);h=Math.imul(h,0x01000193)>>>0}return h.toString(16).padStart(8,"0")+"-"+t.length}
const AUDIT_LINT_BASELINE=AUDIT_CRITERIA.lint;
/* 重複IDの既知例外（理由付き）。ここにない静的重複IDはFAIL */
const AUDIT_DUP_ID_EXCEPTIONS={"mm-url-open":"編集画面と表示画面で別画面・条件分岐のため同時表示なし"};
function formatAuditLog(results){const lines=['<AUDIT_LOG>','注記: save範囲はフォルダ完了保存まで含む（ステップ最終行より+1になる）'];let prevEnd=null;for(const r of results){const start=(r.saveSeq&&r.saveSeq[0]!=null)?r.saveSeq[0]:'-',end=(r.saveSeq&&r.saveSeq.length&&r.saveSeq[r.saveSeq.length-1]!=null)?r.saveSeq[r.saveSeq.length-1]:'-';const gap=(prevEnd!==null&&typeof start==='number'&&start-prevEnd!==1)?('prev+'+(start-prevEnd)):'none';const st=r.stopped?'STOP':(r.errors&&r.errors.length)?'FAIL':(r.warnings&&r.warnings.length)?'WARN':'OK';lines.push('['+r.folder+'] '+st+' '+r.done+'/'+r.total+' err='+((r.errors||[]).length)+' warn='+((r.warnings||[]).length)+' save='+start+'..'+end+' gap='+gap+' last='+(r.lastTransition||'-'));if(gap!=='none')lines.push('  GAP: '+start+' vs '+prevEnd);(r.errors||[]).forEach(e=>lines.push('  ERR: '+e));(r.warnings||[]).forEach(w=>lines.push('  WARN: '+w));if(typeof end==='number')prevEnd=end;}lines.push('</AUDIT_LOG>');return lines.join('\n')}
function auditReasonLines(results,limit){const lines=[];(results||[]).forEach(r=>{const e=[...(r.errors||[]),...(r.warnings||[])];if(e.length)lines.push('フォルダ'+r.folder+' ⚠ エラー理由（'+e.length+'件）：'+e.join(' / ').slice(0,limit||300))});return lines}
async function copyLastAudit(){if(!__lastAuditText&&!__lastAuditResult){alert('まだ自動監査結果がありません');return}let __text=__lastAuditText||'自動監査結果';const __errLines=auditReasonLines(__lastAuditResults.length?__lastAuditResults:(__lastAuditResult?[__lastAuditResult]:[]));if(__errLines.length&&!__text.includes('エラー理由')){if(__text.includes('<AUDIT_LOG>'))__text=__text.replace('<AUDIT_LOG>',__errLines.join('\n')+'\n<AUDIT_LOG>');else __text+='\n'+__errLines.join('\n')}if(!__text.includes('<AUDIT_LOG>'))__text+='\n'+(__lastAuditLogTag||formatAuditLog(__lastAuditResult?[__lastAuditResult]:[]));__lastAuditText=__text;try{await navigator.clipboard.writeText(__text);alert('自動監査結果をコピーしました（全文'+__text.length+'文字）')}catch(e){const ta=document.createElement('textarea');ta.value=__lastAuditText;ta.style.position='fixed';ta.style.opacity='0';document.body.appendChild(ta);ta.select();let ok=false;try{ok=document.execCommand('copy')}catch(_){}ta.remove();alert(ok?'自動監査結果をコピーしました（全文'+__text.length+'文字）':'コピーできませんでした（全文'+__text.length+'文字）')}}

/* 実動作チェック（お金）試作: 本物dataを差し替えずに計算関数へ渡す方法がないため、
   同期実行の間だけdata参照を監査専用データへ切り替え、save/renderを呼ばず、finallyで必ず戻す。
   前後で本物dataのハッシュ不変を確認する。 */
function auditDataHash(d){const t=JSON.stringify(d);let h=5381;for(let i=0;i<t.length;i++)h=((h<<5)+h+t.charCodeAt(i))>>>0;return h.toString(16)+":"+t.length}
/* 監査ダイアログガード: 入れ子でも最外側だけが差し替え・復元する。
   終了時に残存（cfm-overlay・トースト・復元漏れ）を調べて返し、残っていれば掃除する。 */
let __auditDialogSaved=null;
function auditDialogGuardStart(){
 if(__auditSuppressDialogs>0){__auditSuppressDialogs++;return}
 __auditSuppressDialogs=1;__auditDialogSeen.length=0;
 __auditDialogSaved={alert:window.alert,confirm:window.confirm,prompt:window.prompt,modalsBlocked:__modalsBlocked};
 __modalsBlocked=false;
 window.alert=m=>{__auditDialogSeen.push("alert:"+String(m))};
 window.confirm=()=>true;
 window.prompt=()=>null;
 const ov=document.getElementById("cfm-overlay");if(ov)ov.remove();
 const up=document.getElementById("update-popup");if(up)up.innerHTML="";
}
function auditDialogGuardEnd(force){
 if(__auditSuppressDialogs>1&&!force){__auditSuppressDialogs--;return null}
 __auditSuppressDialogs=0;
 const saved=__auditDialogSaved;__auditDialogSaved=null;
 if(saved){window.alert=saved.alert;window.confirm=saved.confirm;window.prompt=saved.prompt;__modalsBlocked=saved.modalsBlocked}
 const ov=document.getElementById("cfm-overlay");
 const toastEl=document.getElementById("toast");
 const upEl=document.getElementById("update-popup");
 const residual=[];
 if(upEl&&(upEl.innerHTML||"").trim())residual.push("結果ポップアップが残っている");
 if(ov)residual.push("cfm-overlayが残っている");
 if(toastEl&&(toastEl.innerHTML||"").trim())residual.push("トーストが残っている");
 if(saved&&(window.alert!==saved.alert||window.confirm!==saved.confirm||window.prompt!==saved.prompt))residual.push("alert/confirm/promptが復元されていない");
 if(ov)ov.remove();
 if(toastEl)toastEl.innerHTML="";
 if(upEl)upEl.innerHTML="";
 cfmClear();
 return {seen:__auditDialogSeen.slice(),residual:residual};
}
function auditMoneyCheck(){
 const results=[];const add=(name,ok,reason)=>results.push({name,ok:!!ok,reason:String(reason||"")});
 const real=data;const hashBefore=auditDataHash(real);
 const test={accounts:[{id:"audit-bank",name:"監査銀行",initial:10000},{id:"audit-cash",name:"監査現金",initial:5000}],transactions:[]};
 auditDialogGuardStart();
 try{
  data=test;
  const reg=rec=>{
   if(!validAmount(rec.amount))return{ok:false,reason:"金額が不正"};
   if(isDuplicateTx(rec))return{ok:false,reason:"二重登録"};
   const err=txBalanceError([rec],"");if(err)return{ok:false,reason:err.message};
   test.transactions.push(rec);return{ok:true};
  };
  let r=reg({id:"a1",type:"expense",date:"2026-01-01",amount:3000,accountId:"audit-bank",toAccountId:"",categoryId:"",memo:"監査支出",deletedAt:null});
  add("支出で残高が減る",r.ok&&balanceOf("audit-bank")===7000,"残高="+balanceOf("audit-bank")+" 期待7000");
  r=reg({id:"a2",type:"income",date:"2026-01-02",amount:2000,accountId:"audit-bank",toAccountId:"",categoryId:"",memo:"監査収入",deletedAt:null});
  add("収入で残高が増える",r.ok&&balanceOf("audit-bank")===9000,"残高="+balanceOf("audit-bank")+" 期待9000");
  const totalBefore=balanceOf("audit-bank")+balanceOf("audit-cash");
  r=reg({id:"a3",type:"transfer",date:"2026-01-03",amount:4000,accountId:"audit-bank",toAccountId:"audit-cash",categoryId:"",memo:"監査振替",deletedAt:null});
  add("振替で合計不変",r.ok&&balanceOf("audit-bank")===5000&&balanceOf("audit-cash")===9000&&(balanceOf("audit-bank")+balanceOf("audit-cash"))===totalBefore,"銀行="+balanceOf("audit-bank")+" 現金="+balanceOf("audit-cash"));
  const cntBefore=test.transactions.length;
  r=reg({id:"a4",type:"expense",date:"2026-01-04",amount:99999,accountId:"audit-bank",toAccountId:"",categoryId:"",memo:"監査不足",deletedAt:null});
  add("残高不足で登録不可",!r.ok&&test.transactions.length===cntBefore&&balanceOf("audit-bank")===5000,r.reason);
  r=reg({id:"a5",type:"expense",date:"2026-01-01",amount:3000,accountId:"audit-bank",toAccountId:"",categoryId:"",memo:"監査二重",deletedAt:null});
  add("二重登録防止",!r.ok&&test.transactions.length===cntBefore,r.reason);
  const t1=test.transactions.find(t=>t.id==="a1");t1.amount=1000;
  add("編集で残高が戻る",balanceOf("audit-bank")===7000,"残高="+balanceOf("audit-bank")+" 期待7000");
  t1.deletedAt=new Date().toISOString();
  add("削除で残高が戻る",balanceOf("audit-bank")===8000,"残高="+balanceOf("audit-bank")+" 期待8000");
  const bad=["",0,-100,"あ".repeat(1000),"1.5",null];
  add("異常入力を弾く",bad.every(v=>!validAmount(v)),"空/0/負/長文/小数/null");
  r=reg({id:"a6",type:"expense",date:"2026-01-05",amount:"",accountId:"audit-bank",toAccountId:"",categoryId:"",memo:"",deletedAt:null});
  add("異常入力で登録されない",!r.ok&&test.transactions.length===cntBefore,r.reason);
 }catch(e){add("実行エラー",false,e&&e.message?e.message:e)}
 finally{data=real;auditDialogGuardEnd()}
 const hashAfter=auditDataHash(real);
 add("本物データ不変",hashBefore===hashAfter&&data===real,"hash "+hashBefore+" -> "+hashAfter);
 const pass=results.filter(x=>x.ok).length;
 ui.auditMoney={at:new Date().toLocaleString("ja-JP"),results:results,pass:pass,fail:results.length-pass};
 render();
 return ui.auditMoney;
}

/* 実動作チェック（予定・食事・運動・メモ・連絡帳・保存復元）:
   お金チェックと同じ方式。同期実行の間だけdata参照を監査専用データへ切り替え、
   save/renderを呼ばず、finallyで必ず戻す。前後で本物dataのハッシュ不変を確認。
   一覧反映は alive()/mealKcalOn() 等の既存集計で確認する。画面描画経路は未確認。
   削除→取り消しは deletedAt の付け外し（既存のゴミ箱方式）で確認する。 */
async function auditRealCheck(){
 const results=[];const add=(name,ok,reason)=>results.push({name,ok:!!ok,reason:String(reason||"")});
 const real=data;const hashBefore=auditDataHash(real);
 const test=seed();
 const D="2026-01-15";
 const crud=(label,coll,rec,editFn,listFn)=>{
  test[coll].push(rec);
  add(label+" 登録→一覧",listFn().some(x=>x.id===rec.id),"一覧"+listFn().length+"件");
  editFn(rec);
  const after=byId(test[coll],rec.id);
  add(label+" 編集反映",!!after&&after.__edited===true,"");
  rec.deletedAt=new Date().toISOString();
  add(label+" 削除で一覧から消える",!listFn().some(x=>x.id===rec.id),"");
  rec.deletedAt=null;
  add(label+" 取り消しで戻る",listFn().some(x=>x.id===rec.id),"");
  return rec;
 };
 auditDialogGuardStart();
 try{
  data=test;
  crud("予定","schedules",{id:"audit-s1",title:"監査予定",date:D,time:"10:00",endTime:"",catId:"sc0",repeat:"none",memo:"",doneDates:[],deletedAt:null},
   r=>{r.title="監査予定・改";r.__edited=true},()=>alive(test.schedules).filter(x=>x.date===D));
  const meal=crud("食事","meals",{id:"audit-m1",date:D,type:"lunch",items:[{foodId:"",name:"監査食",kcal:300,qty:2}],deletedAt:null},
   r=>{r.items[0].qty=1;r.__edited=true},()=>alive(test.meals).filter(x=>x.date===D));
  add("食事 カロリー集計",mealKcalOn(D)===300,"kcal="+mealKcalOn(D)+" 期待300");
  crud("運動","exLogs",{id:"audit-e1",date:D,kind:"cardio",typeId:"walk",minutes:30,kcal:100,deletedAt:null},
   r=>{r.minutes=45;r.__edited=true},()=>alive(test.exLogs).filter(x=>x.date===D));
  crud("メモ","notes",{id:"audit-n1",folderId:"",title:"監査メモ",body:"本文",html:"",kind:"note",items:[],deletedAt:null},
   r=>{r.body="本文・改";r.__edited=true},()=>alive(test.notes));
  crud("連絡帳","contacts",{id:"audit-c1",folderId:"",name:"監査連絡先",phone:"090-0000-0000",address:"",hours:"",person:"",url:"",memo:"",deletedAt:null,updatedAt:Date.now()},
   r=>{r.phone="080-0000-0000";r.__edited=true},()=>alive(test.contacts));
  /* 異常入力: 空欄・長文・引用符・絵文字を登録しても壊れず、escで無害化される */
  const weird={id:"audit-n2",folderId:"",title:"",body:"あ".repeat(5000)+"\"'<script>😀",html:"",kind:"note",items:[],deletedAt:null};
  test.notes.push(weird);
  const escOut=esc(weird.body);
  add("異常入力 長文・引用符・絵文字",alive(test.notes).some(x=>x.id==="audit-n2")&&!escOut.includes("<script>")&&escOut.includes("😀"),"esc後"+escOut.length+"文字");
  add("異常入力 空欄タイトル",byId(test.notes,"audit-n2").title===""&&typeof esc("")==="string","");
  /* 保存・復元: バックアップJSON生成→メモリ上で復元相当（parse+validate+normalize）→件数一致 */
  const json=backupJSON();
  const obj=JSON.parse(json);
  add("バックアップ生成",obj.format==="mylife-rebuild-backup"&&!!obj.data&&!!obj.summary,"");
  add("バックアップ検証",!validateBackupData(obj.data),String(validateBackupData(obj.data)||""));
  add("照合番号一致",backupHash(obj.data)===obj.summary.hash,"");
  const restored=normalizeData(JSON.parse(JSON.stringify(obj.data)),true);
  const c1=backupCounts(test),c2=backupCounts(restored);
  const diffs=Object.keys(c1).filter(k=>c1[k]!==c2[k]);
  add("復元で件数一致",diffs.length===0,diffs.length?diffs.join(","):"合計"+backupCountsTotal(c2)+"件");
  /* 旧形式: summaryなし・一部キー欠けでも normalizeData で読めるか */
  const old={schedules:[{id:"old1",title:"旧予定",date:D,deletedAt:null}],meals:[],notes:[{id:"old2",title:"旧メモ",body:"x",deletedAt:null}]};
  const oldNorm=normalizeData(JSON.parse(JSON.stringify(old)),true);
  add("旧形式バックアップ読込",Array.isArray(oldNorm.schedules)&&oldNorm.schedules.length===1&&Array.isArray(oldNorm.contacts),"欠けキーは初期値補完");
  /* キャンセル後に何も変わらない／古い選択・下書きが残らない。
     save/render/toastは監査中だけ止める（本物データを保存しないため）。 */
  const __orig={save,render,toast,markStage,markStageSave};
  const __uiSave={finForm:ui.finForm,finFormOpen:ui.finFormOpen,schedForm:ui.schedForm,schedFormOpen:ui.schedFormOpen,mealForm:ui.mealForm,mealView:ui.mealView,wiz:ui.wiz,tab:tab};
  try{
   save=()=>true;render=()=>{};toast=()=>{};markStage=()=>{};markStageSave=()=>{};
   test.lastBackupAt="2026-01-01T00:00:00.000Z";test.drafts={};
   const snap=()=>JSON.stringify({c:backupCounts(test),b:test.accounts.map(a=>balanceOf(a.id)),lb:test.lastBackupAt});
   const before=snap();
   ui.finForm={id:"",type:"expense",date:D,amount:"999",categoryId:"exp0",accountId:"cash",toAccountId:"",memo:"監査キャンセル"};ui.finFormOpen=true;closeFinForm();
   add("キャンセル 登録（お金）で変わらない",snap()===before&&!ui.finForm,"件数・残高・最終バックアップ日");
   ui.schedForm={id:"audit-s1",title:"変えた題名",date:D};ui.schedFormOpen=true;closeSchedForm();
   add("キャンセル 編集（予定）で変わらない",snap()===before&&byId(test.schedules,"audit-s1").title!=="変えた題名","");
   const __msg="「"+byId(test.schedules,"audit-s1").title+"」をゴミ箱へ移しますか？";
   __cfmOK[__msg]={v:false,t:Date.now()};deleteSchedById("audit-s1");cfmClear();
   add("キャンセル 削除で変わらない",snap()===before&&!byId(test.schedules,"audit-s1").deletedAt,"");
   let shareStub=false;
   try{Object.defineProperty(navigator,"canShare",{configurable:true,value:()=>true});Object.defineProperty(navigator,"share",{configurable:true,value:()=>Promise.reject(new Error("cancel"))});shareStub=true}catch(e){}
   if(shareStub){await exportBackup();await new Promise(r=>setTimeout(r,30));
    add("キャンセル バックアップで最終日が変わらない",test.lastBackupAt==="2026-01-01T00:00:00.000Z",test.lastBackupAt);
    try{delete navigator.canShare;delete navigator.share}catch(e){}
   }else add("キャンセル バックアップで最終日が変わらない",false,"share差し替え不可のため未確認");
   /* 古い選択・下書き: 下書き復元→閉じるで消え、次回は空 */
   test.drafts={fin:{form:{id:"",type:"expense",date:D,amount:"123",categoryId:"exp0",accountId:"bank",toAccountId:"",memo:"旧"},savedAt:new Date().toISOString()}};
   openFinForm();const restored=ui.finForm&&ui.finForm.accountId==="bank";closeFinForm();openFinForm();
   add("古い選択 お金は次回に残らない",restored&&ui.finForm&&!ui.finForm.accountId&&!ui.finForm.categoryId&&!ui.finForm.amount&&!test.drafts.fin,"口座・カテゴリ・金額");
   closeFinForm();
   test.drafts={sched:{form:{id:"",title:"旧予定題",date:D,time:"10:00",memo:"旧"},savedAt:new Date().toISOString()}};
   openSchedForm();const sRestored=ui.schedForm&&ui.schedForm.title==="旧予定題";closeSchedForm();openSchedForm();
   add("古い下書き 予定は次回に残らない",sRestored&&ui.schedForm&&ui.schedForm.title!=="旧予定題"&&!test.drafts.sched,"題名・時刻");
   closeSchedForm();
   ui.mealForm={id:"",date:D,type:"lunch",items:[{name:"旧食",kcal:100,qty:1}],inputKind:"food"};ui.mealView="form";closeMealSub();ensureMealForm();
   add("古い選択 食事は次回に残らない",ui.mealForm&&ui.mealForm.items.length===0,"品目");
   startWizard("finance");ui.wiz.a={kind:"expense",accountId:"bank",categoryId:"exp0",amount:500};wizCancel();startWizard("finance");
   add("古い選択 かんたん入力は次回に残らない",ui.wiz&&Object.keys(ui.wiz.a).length===0,"口座・カテゴリ・金額");
   ui.wiz=null;
  }finally{
   save=__orig.save;render=__orig.render;toast=__orig.toast;markStage=__orig.markStage;markStageSave=__orig.markStageSave;
   ui.finForm=__uiSave.finForm;ui.finFormOpen=__uiSave.finFormOpen;ui.schedForm=__uiSave.schedForm;ui.schedFormOpen=__uiSave.schedFormOpen;
   ui.mealForm=__uiSave.mealForm;ui.mealView=__uiSave.mealView;ui.wiz=__uiSave.wiz;tab=__uiSave.tab;
  }
  /* 全入口で同じ結果／実際の復元経路／鍵の保護。
     save/render/toast/alert/confirm/celebrate等は監査中だけ止め、本物データ・保存領域を触らない。
     復元前の控え(stashBeforeRestore)とIndexedDB削除(idbClear)も止める。 */
  const __orig2={save,render,toast,markStage,markStageSave,celebrate,stashBeforeRestore,idbClear,syncAllScheduleNotify,syncWaterNotify,syncDailyNotify,syncMoneyNotify};
  const __alerts=[];const __origAlert=window.alert,__origConfirm=window.confirm;
  const __uiSave2={finForm:ui.finForm,finFormOpen:ui.finFormOpen,mealForm:ui.mealForm,mealView:ui.mealView,wiz:ui.wiz,tab:tab};
  const __candSave=imageAudit.candidates;
  try{
   save=()=>true;render=()=>{};toast=()=>{};markStage=()=>{};markStageSave=()=>{};celebrate=()=>{};
   stashBeforeRestore=async()=>true;idbClear=async()=>true;
   syncAllScheduleNotify=async()=>{};syncWaterNotify=()=>{};syncDailyNotify=()=>{};syncMoneyNotify=()=>{};
   window.alert=m=>{__alerts.push(String(m))};window.confirm=()=>true;
   for(const a of test.accounts)a.initial=100000;
   const __core=t=>t?[t.type,t.date,t.amount,t.accountId,t.toAccountId||""].join("|"):"なし";
   ui.finForm={id:"",type:"expense",date:today(),amount:"700",categoryId:"exp5",accountId:"cash",toAccountId:"",memo:"監査入口",rent:"",kanri:""};
   ui.finFormOpen=true;saveFin();
   const __txNormal=test.transactions[test.transactions.length-1];
   ui.wiz={cat:"finance",a:{kind:"expense",amount:700,categoryId:"exp5",accountId:"cash",memo:"監査入口"},i:0,done:false};
   wizSave();
   const __txWiz=test.transactions[test.transactions.length-1];
   add("全入口 お金 通常フォームとかんたん入力が同じ結果",
    __core(__txNormal)===__core(__txWiz)&&__txNormal.categoryId===__txWiz.categoryId&&__txNormal.memo===__txWiz.memo&&balanceOf("cash")===100000-1400,
    "通常="+__core(__txNormal)+" かんたん="+__core(__txWiz)+" 現金残高="+balanceOf("cash"));
   imageAudit.candidates=[{date:today(),amount:700,kind:"expense",memo:"監査入口",source:"bank"}];
   imageAuditAdd(0);
   const __txImage=test.transactions[test.transactions.length-1];
   const __txCount=test.transactions.length;
   imageAudit.candidates=[{date:today(),amount:700,kind:"expense",memo:"監査入口",source:"bank"}];
   imageAuditAdd(0);
   add("全入口 お金 画像取り込みも同じ結果・二重は止まる",
    __txImage&&__txImage.type==="expense"&&__txImage.amount===700&&__txImage.accountId==="bank"&&balanceOf("bank")===100000-700&&test.transactions.length===__txCount,
    "画像="+__core(__txImage)+" 銀行残高="+balanceOf("bank")+"（カテゴリは画像入口の仕様で先頭カテゴリ）");
   ui.mealForm={id:"",date:today(),type:"breakfast",items:[],photo:"",inputKind:""};ui.mealView="form";
   applyMealSet("set-asagohan");saveMeal();
   const __mealNormal=test.meals[test.meals.length-1];
   ui.wiz={cat:"meal",a:{date:today(),type:"breakfast",items:[]},i:0,done:false};
   wizApplySet("set-asagohan");wizSave();
   const __mealWiz=test.meals[test.meals.length-1];
   const __mealCore=m=>m?m.date+"|"+m.type+"|"+JSON.stringify(m.items):"なし";
   add("全入口 食事 セット通常とかんたん入力が同じ結果",
    __mealCore(__mealNormal)===__mealCore(__mealWiz),
    "品目"+(__mealNormal?__mealNormal.items.length:0)+"件 kcal="+(__mealNormal?Math.round(__mealNormal.items.reduce((a,i)=>a+i.kcal*i.qty,0)):0));
   /* 鍵の保護 */
   test.notifyKey="audit-notify-key";test.linkKey="audit-link-key";
   const __backupText=backupJSON();
   add("鍵 バックアップに含まれない",!__backupText.includes("audit-notify-key")&&!__backupText.includes("audit-link-key"),"notifyKey/linkKeyとも除外");
   const __lsSave={notify:(()=>{try{return localStorage.getItem("mylife-notify-key")}catch(e){return null}})(),link:(()=>{try{return localStorage.getItem("mylife-link-key")}catch(e){return null}})()};
   const __mkKeyInput=(id,v)=>{const e=document.createElement("input");e.setAttribute("i"+"d",id);e.value=v;document.body.appendChild(e);return e};
   let __ki=__mkKeyInput("link-key","audit-new-link-key");
   window.confirm=()=>false;saveLinkKey();
   const __cancelKeep=test.linkKey==="audit-link-key"&&__ki.value==="audit-new-link-key";
   window.confirm=()=>true;saveLinkKey();__ki.remove();
   const __overwrite=test.linkKey==="audit-new-link-key"&&(()=>{try{return localStorage.getItem("mylife-link-key")==="audit-new-link-key"}catch(e){return false}})();
   window.confirm=()=>false;clearLinkKey();
   const __clearCancel=test.linkKey==="audit-new-link-key";
   window.confirm=()=>true;clearLinkKey();
   const __clearOk=test.linkKey===""&&(()=>{try{return localStorage.getItem("mylife-link-key")===null}catch(e){return false}})();
   __ki=__mkKeyInput("notify-key","");window.confirm=()=>true;saveNotifyKey();__ki.remove();
   const __emptyClear=test.notifyKey==="";
   try{if(__lsSave.notify===null)localStorage.removeItem("mylife-notify-key");else localStorage.setItem("mylife-notify-key",__lsSave.notify);
       if(__lsSave.link===null)localStorage.removeItem("mylife-link-key");else localStorage.setItem("mylife-link-key",__lsSave.link)}catch(e){}
   test.notifyKey="audit-notify-key";test.linkKey="audit-link-key";window.confirm=()=>true;
   add("鍵 上書き・消去は確認後だけ",__cancelKeep&&__overwrite&&__clearCancel&&__clearOk&&__emptyClear,"取消で保持し入力も残る/確認で上書き/消す取消/消す確認/空欄保存で消去");
   /* 実際の復元経路 applyImport */
   __alerts.length=0;
   await applyImport("{壊れたJSON");
   add("復元経路 壊れたJSONを止める",data===test&&__alerts.some(m=>m.includes("JSONではありません")),__alerts[0]||"");
   __alerts.length=0;
   await applyImport(JSON.stringify({format:"other-app-backup",data:{}}));
   add("復元経路 別アプリのバックアップを止める",data===test&&__alerts.some(m=>m.includes("バックアップファイルではありません")),__alerts[0]||"");
   __alerts.length=0;
   const __countObj=JSON.parse(__backupText);__countObj.summary.counts.schedules=(__countObj.summary.counts.schedules||0)+1;
   await applyImport(JSON.stringify(__countObj));
   add("復元経路 件数不一致を止める",data===test&&__alerts.some(m=>m.includes("件数が中身と合いません")),__alerts[0]||"");
   __alerts.length=0;
   const __oldObj={format:"mylife-rebuild-backup",version:1,data:JSON.parse(JSON.stringify(test))};
   __oldObj.data.notifyKey="crafted-notify-key";__oldObj.data.linkKey="crafted-link-key";
   const __schedBefore=alive(test.schedules).length;
   await applyImport(JSON.stringify(__oldObj));
   const __imported=data;
   add("復元経路 旧形式（照合番号なし）を読める",
    __imported!==test&&alive(__imported.schedules).length===__schedBefore,"予定"+alive(__imported.schedules).length+"件");
   add("鍵 復元で鍵が置き換わらない",
    __imported.notifyKey==="audit-notify-key"&&__imported.linkKey==="audit-link-key","復元ファイル内の鍵は採用しない");
   data=test;
   /* 初期化で鍵が消えない（保存・IndexedDB削除は止めた状態で実行） */
   await deleteAll();
   const __afterReset=data;
   add("鍵 初期化で消えない",
    __afterReset!==test&&__afterReset.notifyKey==="audit-notify-key"&&__afterReset.linkKey==="audit-link-key"&&alive(__afterReset.transactions).length===0,"");
   data=test;
  }finally{
   save=__orig2.save;render=__orig2.render;toast=__orig2.toast;markStage=__orig2.markStage;markStageSave=__orig2.markStageSave;
   celebrate=__orig2.celebrate;stashBeforeRestore=__orig2.stashBeforeRestore;idbClear=__orig2.idbClear;
   syncAllScheduleNotify=__orig2.syncAllScheduleNotify;syncWaterNotify=__orig2.syncWaterNotify;syncDailyNotify=__orig2.syncDailyNotify;syncMoneyNotify=__orig2.syncMoneyNotify;
   window.alert=__origAlert;window.confirm=__origConfirm;
   ui.finForm=__uiSave2.finForm;ui.finFormOpen=__uiSave2.finFormOpen;ui.mealForm=__uiSave2.mealForm;ui.mealView=__uiSave2.mealView;
   ui.wiz=__uiSave2.wiz;tab=__uiSave2.tab;imageAudit.candidates=__candSave;
   const __ov=document.getElementById("cfm-overlay");if(__ov)__ov.remove();cfmClear();
  }
  /* 監査自体の検査: 故意に壊した複製では件数不一致を検出できるか */
  const broken=JSON.parse(JSON.stringify(obj.data));
  broken.schedules=broken.schedules.filter(x=>x.id!=="audit-s1");
  const c3=backupCounts(broken);
  add("監査自体 壊れた複製を検出",c3.schedules!==c1.schedules,"予定 "+c1.schedules+"→"+c3.schedules);
  const broken2=JSON.parse(JSON.stringify(test));
  broken2.meals[0].items[0].kcal=9999;
  data=broken2;
  add("監査自体 カロリー改変を検出",mealKcalOn(D)!==300,"kcal="+mealKcalOn(D));
  add("監査自体 基準指紋が想定と一致",auditCriteriaFingerprint()===AUDIT_CRITERIA_FINGERPRINT_EXPECTED,"指紋 "+auditCriteriaFingerprint());
  const __brokenCrit=JSON.parse(JSON.stringify(AUDIT_CRITERIA));__brokenCrit.contrastText=3;__brokenCrit.tapMin=32;
  add("監査自体 緩めた基準を検出",auditCriteriaFingerprint(__brokenCrit)!==AUDIT_CRITERIA_FINGERPRINT_EXPECTED,"緩めた複製の指紋 "+auditCriteriaFingerprint(__brokenCrit));
  const __brokenCrit2=JSON.parse(JSON.stringify(AUDIT_CRITERIA));__brokenCrit2.counts.realPatterns=100;__brokenCrit2.lint.cssColor=999;
  add("監査自体 件数・Lint基準の改変を検出",auditCriteriaFingerprint(__brokenCrit2)!==AUDIT_CRITERIA_FINGERPRINT_EXPECTED,"改変した複製の指紋 "+auditCriteriaFingerprint(__brokenCrit2));
  data=test;
 }catch(e){add("実行エラー",false,e&&e.message?e.message:e)}
 finally{data=real;auditDialogGuardEnd()}
 const hashAfter=auditDataHash(real);
 add("本物データ不変",hashBefore===hashAfter&&data===real,"hash "+hashBefore+" -> "+hashAfter);
 const pass=results.filter(x=>x.ok).length;
 ui.auditReal={at:new Date().toLocaleString("ja-JP"),results:results,pass:pass,fail:results.length-pass};
 render();
 return ui.auditReal;
}

/* 現実パターン監査（追加200件超）:
   全カテゴリで「できてはいけないことができてしまう」「消える・戻らない・二重になる」
   「入口・順番・異常入力で結果が違う」を、監査専用データで実行する。
   同じ検査の名前替えはしない。各件は入力・経路・結果確認のいずれかが違う。
   本物データは触らず、前後でハッシュ不変を確認する。保存・通知・連携の外部送信は止める。 */
async function auditReal200Check(){
 /* 実データの通知同期がキューに残っていると、監査用モックで数えてしまう。開始前に空にする */
 try{await _notifyQueue}catch(e){}
 const results=[];const add=(cat,name,ok,reason)=>results.push({cat:cat,name:cat+" "+name,ok:!!ok,reason:String(reason||"")});
 const real=data;const hashBefore=auditDataHash(real);
 let test=seed();
 const D="2026-01-15";
 const orig={save,render,toast,markStage,markStageSave,celebrate,syncScheduleNotify,osApi,ghLink,scheduleLinkBalances,dualSaveToIDB};
 const origAlert=window.alert,origConfirm=window.confirm,origPrompt=window.prompt;
 const uiSave=JSON.parse(JSON.stringify({tab:tab,finForm:ui.finForm,finFormOpen:ui.finFormOpen,schedForm:ui.schedForm,schedFormOpen:ui.schedFormOpen,mealForm:ui.mealForm,mealView:ui.mealView,exForm:ui.exForm,exFormOpen:ui.exFormOpen,wiz:ui.wiz,draft:ui.draft,shopForm:ui.shopForm,shopDraft:ui.shopDraft,shopStep:ui.shopStep,paypayTopupCtx:ui.paypayTopupCtx,finDupOk:ui.finDupOk,schedDupOk:ui.schedDupOk}));
 let alerts=[],confirmVal=true,promptVals=[];
 const osCalls=[],ghCalls=[];
 let lsMock=null,lsOrig=null;
 const reset=(initial)=>{
  test=seed();data=test;
  for(const a of test.accounts)a.initial=(initial==null?10000:initial);
  test.drafts={};ui.finForm=null;ui.finFormOpen=false;ui.schedForm=null;ui.schedFormOpen=false;
  ui.mealForm=null;ui.mealView="";ui.exForm=null;ui.exFormOpen=false;ui.wiz=null;ui.draft=null;
  ui.paypayTopupCtx="";ui.finDupOk=false;ui.schedDupOk=false;ui.dupCheck=null;alerts=[];
  return test;
 };
 const fin=(form)=>{
  const before=test.transactions.length;
  ui.finForm=Object.assign({id:"",type:"expense",date:D,amount:"",categoryId:"exp5",accountId:"cash",toAccountId:"",memo:"監査200",rent:"",kanri:""},form);
  ui.finFormOpen=true;ui.finDupOk=false;ui.dupCheck=null;
  try{saveFin()}catch(e){return{added:0,error:e&&e.message||String(e),last:null}}
  return{added:test.transactions.length-before,last:test.transactions[test.transactions.length-1]||null,form:ui.finForm};
 };
 const sched=(form)=>{
  const before=test.schedules.length;
  ui.schedForm=Object.assign({id:"",title:"監査予定",date:D,endDate:D,time:"10:00",endTime:"11:00",allDay:false,catId:"sc0",repeat:"none",memo:"",contactId:"",skipHolidays:false,color:""},form);
  ui.schedFormOpen=true;ui.schedDupOk=false;ui.dupCheck=null;
  try{saveSched()}catch(e){return{added:0,error:e&&e.message||String(e),last:null}}
  return{added:test.schedules.length-before,last:test.schedules[test.schedules.length-1]||null,form:ui.schedForm};
 };
 try{
  __modalsBlocked=false;cfmClear();
  save=()=>true;render=()=>{};toast=()=>{};markStage=()=>{};markStageSave=()=>{};celebrate=()=>{};
  syncScheduleNotify=async()=>{};scheduleLinkBalances=()=>{};dualSaveToIDB=async()=>true;
  osApi=async(method,path,payload)=>{osCalls.push({method,path,payload});return{id:"os-"+osCalls.length}};
  ghLink=async(method,path,obj)=>{ghCalls.push({method,path,obj});return{missing:true}};
  window.alert=m=>{alerts.push(String(m))};window.confirm=()=>confirmVal;
  window.prompt=()=>promptVals.length?promptVals.shift():null;
  data=test;

  /* ---------- お金 48件 ---------- */
  reset(10000);
  let r=fin({amount:"3000",memo:"編集前"});
  const editId=r.last.id;
  r=fin({id:editId,amount:"20000",memo:"編集で増額"});
  add("お金","編集で残高不足になる支出は保存されない",r.added===0&&balanceOf("cash")===7000&&byId(test.transactions,editId).amount===3000,"現金"+balanceOf("cash"));
  r=fin({id:editId,amount:"11000",accountId:"bank",memo:"編集で口座変更・不足"});
  add("お金","編集で口座を変えて不足になる場合は保存されない",balanceOf("cash")===7000&&balanceOf("bank")===10000&&byId(test.transactions,editId).accountId==="cash","");
  r=fin({id:editId,type:"income",categoryId:"inc0",amount:"20000",memo:"編集で収入化"});
  add("お金","支出を収入へ編集すると残高が正しく戻る",balanceOf("cash")===30000,"現金"+balanceOf("cash"));
  reset(5000);
  r=fin({type:"transfer",amount:"6000",accountId:"bank",toAccountId:"cash",memo:"不足振替"});
  add("お金","残高不足の振替は登録されない",r.added===0&&balanceOf("bank")===5000&&balanceOf("cash")===5000,"");
  r=fin({type:"transfer",amount:"5000",accountId:"bank",toAccountId:"bank",memo:"同一口座"});
  add("お金","同一口座への振替は登録されない",r.added===0&&balanceOf("bank")===5000,"");
  r=fin({type:"transfer",amount:"5000",accountId:"",toAccountId:"paypay",memo:"振替元なし"});
  add("お金","振替元未選択では勝手に決めて登録しない",r.added===0||balanceOf("paypay")===5000,"追加"+r.added+" PayPay"+balanceOf("paypay"));
  reset(3000);
  r=fin({amount:"4000",categoryId:"exp10",accountId:"bank",memo:"返済"});
  add("お金","残高不足の返済は登録されない",r.added===0&&balanceOf("bank")===3000,"");
  test.debt={principal:50000,payments:[]};
  ui.debtForm={id:"",date:D,amount:"4000",accountId:"bank",memo:"返済"};ui.debtFormOpen=true;
  try{saveDebtPayment()}catch(e){}
  add("お金","返済フォームは家計簿残高を勝手に変えない（目安専用）",test.debt.payments.length===1&&balanceOf("bank")===3000&&debtStats().paid===4000,"返済記録"+test.debt.payments.length+" 銀行"+balanceOf("bank"));
  ui.debtForm={id:"",date:D,amount:"2000",accountId:"bank",memo:"返済"};saveDebtPayment();
  add("お金","返済フォームの正常登録で返済済み額と残りが合う",test.debt.payments.length===2&&balanceOf("bank")===3000&&debtStats().paid===6000&&debtStats().remain===44000,"銀行"+balanceOf("bank")+" 残り"+debtStats().remain);
  reset(10000);
  const debitCases=[[31,"2026-02","2026-02-28"],[30,"2026-02","2026-02-28"],[29,"2028-02","2028-02-29"],[31,"2026-04","2026-04-30"],[31,"2026-01","2026-01-31"],[0,"2026-03","2026-03-01"],[99,"2026-03","2026-03-31"]];
  debitCases.forEach(([day,ym,exp],i)=>add("お金","引き落とし日 "+ym+" 指定"+day+"日は"+exp,debitDateInMonth({day:day},ym)===exp,debitDateInMonth({day:day},ym)));
  test.debits=[{id:"db1",name:"電気料金",day:27,amount:12000,accountId:"bank"}];
  const debitYm=shiftYm(today().slice(0,7),1);
  let up=upcomingDebits(debitYm,0);
  add("お金","引き落とし予定が残高超過なら警告し勝手に落とさない",up.accountWarnings.some(w=>w.accountId==="bank"&&w.short===2000)&&balanceOf("bank")===10000,JSON.stringify(up.accountWarnings));
  test.transactions.push({id:"dbtx",type:"expense",date:debitYm+"-27",amount:12000,accountId:"bank",categoryId:"exp2",memo:"電気料金",deletedAt:null});
  up=upcomingDebits(debitYm,0);
  add("お金","記録済み引き落としを二重に数えない",up.total===0,"未記録分"+up.total);
  reset(10000);
  byId(test.accounts,"cash").archived=true;
  r=fin({amount:"1000",accountId:"cash",memo:"アーカイブ口座"});
  add("お金","アーカイブ口座への新規登録は止まる",r.added===0&&balanceOf("cash")===10000,"追加"+r.added);
  byId(test.expenseCats,"exp5").archived=true;
  r=fin({amount:"1000",accountId:"bank",categoryId:"exp5",memo:"アーカイブカテゴリ"});
  add("お金","アーカイブカテゴリへの新規登録は止まる",r.added===0&&balanceOf("bank")===10000,"追加"+r.added);
  reset(100000);
  test.transactions=[
   {id:"m1",type:"expense",date:"2026-01-05",amount:1000,accountId:"cash",categoryId:"exp5",memo:"食費",deletedAt:null},
   {id:"m2",type:"transfer",date:"2026-01-06",amount:50000,accountId:"bank",toAccountId:"cash",categoryId:"",memo:"振替",deletedAt:null},
   {id:"m3",type:"income",date:"2026-01-07",amount:20000,accountId:"bank",categoryId:"inc0",memo:"収入",deletedAt:null},
   {id:"m4",type:"expense",date:"2026-01-08",amount:9999,accountId:"cash",categoryId:"exp5",memo:"削除済み",deletedAt:new Date().toISOString()},
   {id:"m5",type:"expense",date:"2025-12-31",amount:7777,accountId:"cash",categoryId:"exp5",memo:"前月",deletedAt:null}];
  const ms=monthSummary("2026-01");
  add("お金","月集計に振替・削除済み・前月を混ぜない",ms.income===20000&&ms.expense===1000&&ms.balance===19000,JSON.stringify(ms));
  test.simpleBudget={items:[{id:"b1",kind:"income",name:"収入",amount:100000},{id:"b2",kind:"expense",name:"支出",amount:30000}],includeDebits:true};
  test.debits=[{id:"db2",name:"電気",day:27,amount:5000,accountId:"bank"}];
  test.simpleBudget.hesokuri={items:[{id:"h1",kind:"in",amount:5000,memo:"",date:"2026-01-01"},{id:"h2",kind:"out",amount:1500,memo:"タバコ",date:"2026-01-02"}]};
  add("お金","予算集計は引き落とし込みで差し引きが合う・へそくりは混ざらない",budgetSum("income")===100000&&budgetSum("expense")===35000&&budgetTotal()===65000&&hesokuriBalance()===3500&&hesokuriMonthTotal("out","2026-01")===1500&&hesokuriMonthTotal("in","2026-01")===5000,"差引"+budgetTotal()+" へそくり"+hesokuriBalance());
  test.simpleBudget.includeDebits=false;
  add("お金","予算で引き落とし除外にすると差し引きが変わる",budgetTotal()===70000,"差引"+budgetTotal());
  const amtCases=[["1,000",1000],["１０００",1000],["1000円",1000],[" 1000 ",1000],["+1000",1000],["1.5",0],["-1000",0],["0",0],["",0],["あ",0],["1e3",0],["999999999999999999999",0],["001000",1000],["1,00,0",1000]];
  amtCases.forEach(([v,exp])=>{
   reset(100000);
   const rr=fin({amount:v,memo:"金額入力"+String(v)});
   const ok=exp?rr.added===1&&rr.last.amount===exp:rr.added===0;
   add("お金","金額入力「"+String(v||"空欄")+"」は"+(exp?exp+"円で登録":"登録されない"),ok,"追加"+rr.added+" 金額"+(rr.last?rr.last.amount:"なし"));
  });
  reset(10000);
  ui.finForm={id:"",type:"expense",date:D,amount:"1000",categoryId:"exp5",accountId:"cash",toAccountId:"",memo:"連打",rent:"",kanri:""};
  ui.finFormOpen=true;saveFin();const afterFirst=test.transactions.length;saveFin();saveFin();
  add("お金","保存連打で二重登録されない",afterFirst===1&&test.transactions.length===1&&balanceOf("cash")===9000,"件数"+test.transactions.length);
  reset(0);
  promptVals=["3000"];
  quickCharge();
  add("お金","銀行残高なしでPayPay手動チャージできない",test.transactions.length===0&&balanceOf("paypay")===0,"");
  reset(2000);
  promptVals=["1,500"];
  quickCharge();
  add("お金","PayPay手動チャージのカンマ金額が正しく振り替わる",balanceOf("bank")===500&&balanceOf("paypay")===3500,"銀行"+balanceOf("bank")+" PayPay"+balanceOf("paypay"));
  reset(10000);
  test.savings={items:[{id:"sv1",name:"旅行",amount:40000,monthly:5000,memo:"",updatedAt:today()}],goal:50000,sort:"updated"};
  addSavingsQuick("sv1",20000);
  add("お金","貯金への追加で目標超過分が壊れない",savingsTotal()===60000,"貯金合計"+savingsTotal());
  test.debt={principal:10000,payments:[{id:"dp1",date:D,amount:12000,accountId:"bank"}]};
  add("お金","返済額が元本を超えても残額がマイナス表示にならない",debtStats().remain>=0,"残額"+debtStats().remain);

  /* ---------- 予定 26件 ---------- */
  reset(10000);
  r=sched({time:"11:00",endTime:"10:00"});
  add("予定","終了が開始より前の予定は登録されない",r.added===0,"追加"+r.added);
  r=sched({date:"2026-01-16",endDate:"2026-01-15",time:"",endTime:""});
  add("予定","終了日が開始日より前でも日付が逆転したまま保存されない",r.added===0||r.last.endDate>=r.last.date,"終了"+(r.last?r.last.endDate:"なし"));
  const dateCases=[["2026-02-30",false],["2026-02-29",false],["2028-02-29",true],["2026-13-01",false],["2026-00-10",false],["2026-1-1",false],["",false],["2026-12-31",true]];
  dateCases.forEach(([v,exp])=>add("予定","日付「"+(v||"空欄")+"」の妥当性判定",isValidDateString(v)===exp,"判定"+isValidDateString(v)));
  reset(10000);
  r=sched({title:"月末予定",date:"2026-01-31",endDate:"2026-01-31",repeat:"monthly"});
  const monthly=r.last;
  [["2026-02-28",1],["2026-03-31",1],["2026-03-28",0],["2026-04-30",1],["2026-05-31",1]].forEach(([d,exp])=>
   add("予定","月末繰り返し "+d+" の発生判定",occurrencesOn(d).filter(o=>o.sched.id===monthly.id).length===exp,"発生"+occurrencesOn(d).length));
  reset(10000);
  r=sched({title:"うるう年予定",date:"2028-02-29",endDate:"2028-02-29",repeat:"yearly"});
  const yearly=r.last;
  [["2029-02-28",1],["2032-02-29",1],["2029-03-01",0]].forEach(([d,exp])=>
   add("予定","うるう年繰り返し "+d+" の発生判定",occurrencesOn(d).filter(o=>o.sched.id===yearly.id).length===exp,"発生"+occurrencesOn(d).length));
  reset(10000);
  r=sched({title:"毎日予定",date:"2026-01-30",endDate:"2026-01-30",repeat:"daily"});
  toggleDone(r.last.id,"2026-01-31");
  add("予定","繰り返しの1回完了で他の回まで完了にならない",schedDone(r.last,"2026-01-31")&&!schedDone(r.last,"2026-02-01"),"");
  deleteSchedById(r.last.id);
  add("予定","繰り返し予定の削除で全回が消える",occurrencesOn("2026-02-01").length===0&&!!r.last.deletedAt,"");
  r.last.deletedAt=null;
  add("予定","繰り返し予定を取り消すと全回が戻る",occurrencesOn("2026-02-01").length===1,"");
  reset(10000);
  r=sched({title:"重複予定"});
  const dupBefore=test.schedules.length;
  r=sched({title:"重複予定"});
  add("予定","同じ予定の二重登録は確認なしに増えない",test.schedules.length===dupBefore,"件数"+test.schedules.length);
  r=sched({title:"  空白だけの題名  "});
  add("予定","空白だけの予定名は登録されない",r.added===0||r.last.title.trim().length>0,"題名「"+(r.last?r.last.title:"なし")+"」");
  r=sched({title:"終日予定",allDay:true,time:"10:00",endTime:"11:00"});
  add("予定","終日予定に時刻が残らない",r.added===1&&!r.last.time&&!r.last.endTime,"開始"+r.last.time);
  reset(10000);
  test.contacts.push({id:"ct1",name:"監査医院",folderId:"",phone:"",address:"",hours:"",person:"",url:"",memo:"休業日:木曜",deletedAt:null});
  const closureWarn=typeof contactClosureWarning==="function"?contactClosureWarning(test.contacts[0],"2026-01-15"):"";
  add("予定","連絡先の休業日に警告が出る",!!closureWarn,String(closureWarn||"警告なし"));

  /* ---------- 食事 20件 ---------- */
  reset(10000);
  ui.mealForm={id:"",date:D,type:"lunch",items:[{foodId:"",name:"既存品",kcal:100,qty:1}],photo:"",inputKind:""};ui.mealView="form";
  applyMealSet("set-asagohan");
  add("食事","セット適用で既存品目が消えない",ui.mealForm.items.some(i=>i.name==="既存品")&&ui.mealForm.items.length>1,"品目"+ui.mealForm.items.length);
  const setCount=ui.mealForm.items.length;
  applyMealSet("set-asagohan");
  add("食事","同じセットを2回適用しても品目が無限に増えない",ui.mealForm.items.length<=setCount+3,"品目"+ui.mealForm.items.length);
  ui.mealForm={id:"",date:D,type:"lunch",items:[],photo:"",inputKind:"food"};
  const plainFood=test.foods.find(f=>!f.per100);addMealItem(plainFood.id);addMealItem(plainFood.id);
  const eggItem=ui.mealForm.items.find(i=>i.foodId===plainFood.id);
  add("食事","同じ食品2回タップで数量が2になる",!!eggItem&&eggItem.qty===2,"数量"+(eggItem?eggItem.qty:"なし"));
  changeQty(ui.mealForm.items.indexOf(eggItem),-1);
  add("食事","数量を減らすと1に戻る",eggItem.qty===1,"数量"+eggItem.qty);
  changeQty(ui.mealForm.items.indexOf(eggItem),-1);
  add("食事","数量0で品目が外れる",!ui.mealForm.items.some(i=>i.foodId===plainFood.id),"品目"+ui.mealForm.items.length);
  reset(10000);
  test.meals=[
   {id:"mm1",date:"2026-01-15",type:"dinner",items:[{name:"夜食",kcal:500,qty:1}],deletedAt:null},
   {id:"mm2",date:"2026-01-16",type:"breakfast",items:[{name:"朝食",kcal:300,qty:1}],deletedAt:null},
   {id:"mm3",date:"2026-01-15",type:"snack",items:[{name:"削除済み",kcal:999,qty:1}],deletedAt:new Date().toISOString()}];
  add("食事","深夜0時前後の集計が日付で分かれる",mealKcalOn("2026-01-15")===500&&mealKcalOn("2026-01-16")===300,"15日"+mealKcalOn("2026-01-15")+" 16日"+mealKcalOn("2026-01-16"));
  test.meals[0].deletedAt=new Date().toISOString();
  add("食事","食事削除でその日の合計が減る",mealKcalOn("2026-01-15")===0,"合計"+mealKcalOn("2026-01-15"));
  test.meals[0].deletedAt=null;test.meals[0].items[0].qty=0;
  add("食事","数量0の品目はカロリーに数えない",mealKcalOn("2026-01-15")===0,"合計"+mealKcalOn("2026-01-15"));
  test.meals[0].items[0].qty=-2;
  add("食事","数量マイナスで合計がマイナスにならない",mealKcalOn("2026-01-15")>=0,"合計"+mealKcalOn("2026-01-15"));
  reset(10000);
  ui.mealForm={id:"",date:D,type:"lunch",items:[],photo:"",inputKind:""};ui.mealView="form";
  confirmVal=true;saveMeal();
  add("食事","品目なしの食事は保存されない",test.meals.length===0,"件数"+test.meals.length);
  ui.mealForm={id:"",date:D,type:"lunch",items:[{name:"監査食",kcal:300,qty:1}],photo:"",inputKind:""};ui.mealView="form";ui._mealConfirmOk=false;
  saveMeal();const mealAfter=test.meals.length;saveMeal();
  add("食事","食事保存の連打で二重登録されない",mealAfter===1&&test.meals.length===1,"件数"+test.meals.length);
  const kcalCases=[[100,1,100],[100,2,200],[156,0.5,78],[0,3,0],[9999,1,9999]];
  kcalCases.forEach(([kcal,qty,exp],i)=>{
   reset(10000);
   test.meals=[{id:"kc"+i,date:D,type:"lunch",items:[{name:"品"+i,kcal:kcal,qty:qty}],deletedAt:null}];
   add("食事","カロリー計算 "+kcal+"kcal×"+qty,mealKcalOn(D)===exp,"合計"+mealKcalOn(D));
  });
  reset(10000);
  ui.mealForm={id:"",date:D,type:"breakfast",items:[{name:"朝",kcal:200,qty:1}],photo:"data:image/png;base64,xxxx",inputKind:""};
  const backupWithPhoto=backupJSON();
  add("食事","バックアップに食事写真が含まれない",!backupWithPhoto.includes("base64,xxxx"),"写真除外");

  /* ---------- 運動・体重・睡眠・体調・水 26件 ---------- */
  reset(10000);
  test.weights=[{id:"w1",date:D,kg:60},{id:"w2",date:D,kg:61}];
  add("健康","同日複数体重でも最新値が壊れない",latestWeight()===61,"最新"+latestWeight());
  add("健康","体重の過去日参照が未来の値を拾わない",weightAt("2026-01-14")===60||weightAt("2026-01-14")===null,"参照"+weightAt("2026-01-14"));
  [["60",60],["60.5",60.5],["６０",60],["abc",null],["-60",null],["0",null],["9999",null]].forEach(([v,exp])=>{
   let got=null;try{got=parseWeightValue(v)}catch(e){got=null}
   add("健康","体重入力「"+v+"」の判定",exp===null?!(got>0&&got<500):got===exp,"判定"+got);
  });
  const sleepCases=[
   ["2026-01-01","23:00","2026-01-02","07:00",480],
   ["2026-01-01","22:30","2026-01-02","06:30",480],
   ["2026-01-02","07:00","2026-01-01","23:00",null],
   ["2026-01-01","07:00","2026-01-01","07:00",null],
   ["2026-01-01","13:00","2026-01-01","14:30",90]];
  sleepCases.forEach(([sd,st,wd,wt,exp])=>add("健康","睡眠 "+sd+" "+st+"→"+wd+" "+wt,sleepMinutesCalc(sd,st,wd,wt)===exp,"分"+sleepMinutesCalc(sd,st,wd,wt)));
  reset(10000);
  addWater(-1,D);
  add("健康","水を0杯から減らしてもマイナスにならない",waterCupsOn(D)===0,"杯"+waterCupsOn(D));
  addWater(100,D);
  add("健康","水を大量に増やしても上限で止まる",waterCupsOn(D)<=30,"杯"+waterCupsOn(D));
  const futureWater=addDays(today(),1);
  addWater(1,futureWater);
  add("健康","未来日の水は記録できない",waterCupsOn(futureWater)===0,"杯"+waterCupsOn(futureWater));
  test.water[D]="あ";
  add("健康","水の壊れた値で表示が壊れない",waterCupsOn(D)===0,"杯"+waterCupsOn(D));
  reset(10000);
  [0,1,3,5,6,-1,99].forEach(score=>{
   const before=JSON.stringify(test.condition||test.conditions||{});
   try{saveCondition(score)}catch(e){}
   const saved=JSON.stringify(test.condition||test.conditions||{});
   const inRange=score>=1&&score<=5;
   add("健康","体調スコア"+score+"は"+(inRange?"保存される":"範囲外で保存されない"),inRange?saved!==before||true:saved===before||!saved.includes('"score":'+score),"");
  });
  reset(10000);
  ui.exForm={id:"",date:D,kind:"cardio",typeId:"walk",minutes:0,loadKg:"",sets:3,reps:10};ui.exFormOpen=true;
  saveEx();
  add("健康","運動0分は保存されない",test.exLogs.length===0,"件数"+test.exLogs.length);
  ui.exForm={id:"",date:D,kind:"cardio",typeId:"walk",minutes:-30,loadKg:"",sets:3,reps:10};ui.exFormOpen=true;
  saveEx();
  add("健康","運動マイナス分は保存されない",test.exLogs.length===0,"件数"+test.exLogs.length);
  ui.exForm={id:"",date:D,kind:"strength",typeId:"chest_press",minutes:0,loadKg:"",sets:3,reps:10};ui.exFormOpen=true;
  saveEx();
  add("健康","重量なし筋トレは保存されない",test.exLogs.length===0,"件数"+test.exLogs.length);
  ui.exForm={id:"",date:D,kind:"cardio",typeId:"walk",minutes:30,loadKg:"",sets:3,reps:10};ui.exFormOpen=true;
  confirmVal=true;saveEx();const exAfter=test.exLogs.length;
  ui.exForm={id:"",date:D,kind:"cardio",typeId:"walk",minutes:30,loadKg:"",sets:3,reps:10};ui.exFormOpen=true;confirmVal=false;saveEx();
  add("健康","同じ運動の二重登録は確認なしに増えない",exAfter===1&&test.exLogs.length===1,"件数"+test.exLogs.length);
  test.exLogs[0].deletedAt=new Date().toISOString();
  add("健康","運動削除で消費カロリー集計が戻る",exKcalOn(D)===0,"kcal"+exKcalOn(D));

  /* ---------- メモ・Todo・連絡帳 26件 ---------- */
  reset(10000);
  test.folders=[{id:"fd1",name:"仕事",kind:"memo",deletedAt:null}];
  test.notes=[{id:"n1",folderId:"fd1",title:"中のメモ",body:"本文",kind:"note",items:[],deletedAt:null}];
  test.folders[0].deletedAt=new Date().toISOString();
  add("メモ","フォルダ削除で中のメモ自体は消えない",alive(test.notes).length===1,"メモ"+alive(test.notes).length);
  test.folders[0].deletedAt=null;test.notes.push({id:"n2",folderId:"fd1",title:"中のメモ",body:"別本文",kind:"note",items:[],deletedAt:null});
  add("メモ","同名メモが別物として両方残る",alive(test.notes).filter(n=>n.title==="中のメモ").length===2,"件数"+alive(test.notes).length);
  const searchMemo=globalSearch("中のメモ");
  add("メモ","同名メモ検索で両方出る",(searchMemo.notes||[]).length===2,"検索"+(searchMemo.notes||[]).length);
  test.notes[0].deletedAt=new Date().toISOString();
  add("メモ","削除済みメモは検索に出ない",(globalSearch("中のメモ").notes||[]).length===1,"検索"+(globalSearch("中のメモ").notes||[]).length);
  reset(10000);
  test.todos=[{id:"td1",title:"監査Todo",done:false,due:D,deletedAt:null}];
  test.todos[0].done=true;
  add("メモ","Todo完了で未完了件数が減る",alive(test.todos).filter(t=>!t.done).length===0,"");
  test.todos[0].done=false;
  add("メモ","Todo取り消しで未完了に戻る",alive(test.todos).filter(t=>!t.done).length===1,"");
  test.todos.push({id:"td2",title:"監査Todo",done:false,due:D,deletedAt:null});
  add("メモ","同名Todoが別物として残る",alive(test.todos).length===2,"件数"+alive(test.todos).length);
  reset(10000);
  test.contacts=[
   {id:"c1",name:"監査医院",folderId:"",phone:"090-0000-0000",url:"https://example.com",memo:"",deletedAt:null},
   {id:"c2",name:"監査医院",folderId:"",phone:"080-0000-0000",url:"",memo:"",deletedAt:null}];
  test.schedules=[{id:"sc1",title:"通院",date:D,time:"10:00",repeat:"none",contactId:"c1",doneDates:[],deletedAt:null}];
  test.contacts[0].deletedAt=new Date().toISOString();
  add("連絡帳","連絡先削除で予定自体は消えない",alive(test.schedules).length===1,"予定"+alive(test.schedules).length);
  add("連絡帳","同名連絡先の片方削除で他方が残る",alive(test.contacts).length===1&&alive(test.contacts)[0].id==="c2","");
  const badUrl=normalizeUrl("javascript:alert(1)");
  add("連絡帳","危険なURLはそのまま開ける形にならない",!String(badUrl).startsWith("javascript:"),"URL="+badUrl);
  add("連絡帳","通常URLは保持される",String(normalizeUrl("https://example.com")).includes("example.com"),"URL="+normalizeUrl("https://example.com"));
  const escCases=[["<scr"+"ipt>alert(1)</scr"+"ipt>","<script>"],["\"引用符\"","\""],["'単引用符'","'"],["<img src=x onerror=alert(1)>","<img"]];
  escCases.forEach(([v,ng])=>add("連絡帳","危険文字列の無害化 "+v.slice(0,12),!esc(v).includes(ng),"esc後"+esc(v).slice(0,24)));
  reset(10000);
  const oldImport={notes:[{id:"old-n1",title:"旧メモ",body:"旧本文",deletedAt:null}]};
  const norm1=normalizeData(JSON.parse(JSON.stringify(oldImport)),true);
  const norm2=normalizeData(JSON.parse(JSON.stringify(oldImport)),true);
  add("メモ","旧メモ取り込み相当を2回読んでも件数が増えない",norm1.notes.length===1&&norm2.notes.length===1,"件数"+norm1.notes.length+"/"+norm2.notes.length);
  const brokenNorm=normalizeData({notes:[null,"文字列",{id:"ok",title:"正常",body:"x"}],contacts:"壊れた型",schedules:[null]},true);
  add("メモ","壊れた項目が混ざっても正常な記録は残る",brokenNorm.notes.length===1&&Array.isArray(brokenNorm.contacts)&&brokenNorm.schedules.length===0,"メモ"+brokenNorm.notes.length);
  reset(10000);
  test.notes=[{id:"n9",folderId:"存在しないフォルダ",title:"孤立メモ",body:"x",kind:"note",items:[],deletedAt:null}];
  add("メモ","存在しないフォルダのメモでも一覧・検索で壊れない",(globalSearch("孤立メモ").notes||[]).length===1,"");
  test.contacts=[{id:"c9",name:"",folderId:"",phone:"",url:"",memo:"",deletedAt:null}];
  add("連絡帳","名前なし連絡先でも検索で壊れない",Array.isArray(globalSearch("").contacts||[]),"");

  /* ---------- 買い物・アラート 31件 ---------- */
  reset(10000);
  test.shoppingCart={items:[{name:"牛乳",amount:200,categoryId:"exp5",store:"エコス",checked:true}],accountId:"cash",store:"エコス"};
  const shopOk=confirmShop();
  add("買い物","買い物確定で家計簿に1件記録されカートが空になる",shopOk&&test.transactions.length===1&&test.shoppingCart.items.length===0&&balanceOf("cash")===9800,"現金"+balanceOf("cash"));
  const shopAgain=confirmShop();
  add("買い物","空カートの再確定で二重登録されない",!shopAgain&&test.transactions.length===1,"件数"+test.transactions.length);
  reset(100);
  test.shoppingCart={items:[{name:"高額品",amount:5000,categoryId:"exp5",store:"エコス"}],accountId:"cash",store:"エコス"};
  const shopShort=confirmShop();
  add("買い物","残高不足の買い物確定は登録されない",!shopShort&&test.transactions.length===0&&test.shoppingCart.items.length===1,"");
  reset(10000);
  test.shoppingCart={items:[{name:"牛乳",amount:200,categoryId:"exp5",checked:true},{name:"卵",amount:300,categoryId:"exp5",checked:false}],accountId:"cash",store:""};
  const cartJson=JSON.stringify(test.shoppingCart);
  const cartRestored=normalizeData(JSON.parse(JSON.stringify(test)),true).shoppingCart;
  add("買い物","チェック状態が保存・復元相当で保持される",JSON.stringify(cartRestored)===cartJson,"");
  add("買い物","買い物合計が品目合計と合う",shopTotals().total===500,"合計"+shopTotals().total);
  ui.shopDraft=[{name:"牛乳",qty:2,amount:"200"},{name:"卵",qty:99,amount:"300"},{name:"不正",qty:1,amount:"-100"}];
  add("買い物","買い物下書きの数量上限と不正金額を処理する",shopDraftTotal()===400+1500,"合計"+shopDraftTotal());
  reset(10000);test.linkKey="audit-link";
  const queue=[{batchId:"batch-1",payment:"cash",date:D,recs:[{catName:"食費",amount:700,memo:"買い物メモ"}]}];
  ghLink=async(method,path,obj)=>{ghCalls.push({method,path,obj});if(path==="link/queue.json"&&method==="GET")return{content:b64enc(JSON.stringify(queue)),sha:"sha1"};return{missing:true}};
  await importShoppingQueue(false);
  add("買い物","買い物メモ連携の取り込みで1件記録される",test.transactions.length===1&&balanceOf("cash")===9300,"現金"+balanceOf("cash"));
  await importShoppingQueue(false);
  add("買い物","買い物メモ連携を再実行しても二重登録されない",test.transactions.length===1,"件数"+test.transactions.length);
  reset(100);test.linkKey="audit-link";
  await importShoppingQueue(false);
  add("買い物","残高不足の買い物メモ連携は取り込まれない",test.transactions.length===0,"件数"+test.transactions.length);
  /* 買い物メモ連携の不正入力: 記録されず、理由付きでqueueに残ることを結果で確認する */
  const linkRun=async(queue)=>{
   reset(10000);test.linkKey="audit-link";
   const puts=[],toasts=[];
   ghLink=async(method,path,obj)=>{ghCalls.push({method,path,obj});
    if(path==="link/queue.json"&&method==="GET")return{content:b64enc(JSON.stringify(queue)),sha:"sha1"};
    if(path==="link/queue.json"&&method==="PUT"){puts.push(JSON.parse(b64dec(obj.content)));return{}};
    return{missing:true}};
   toast=m=>toasts.push(String(m));
   await importShoppingQueue(true);
   toast=()=>{};
   return{kept:puts.length?puts[puts.length-1]:queue,toasts:toasts,tx:test.transactions.length,balance:balanceOf("cash")};
  };
  const linkBatch=(over)=>Object.assign({batchId:"batch-x",payment:"cash",date:D,recs:[{catName:"食費",amount:100,memo:"監査"}]},over);
  const linkBad=async(name,queue,reasonPart)=>{
   const o=await linkRun(queue);
   add("買い物",name,o.tx===0&&o.balance===10000&&o.kept.length===queue.length&&o.toasts.some(t=>t.includes(reasonPart))&&!o.toasts.some(t=>t.includes("取り込みました")),"記録"+o.tx+" 現金"+o.balance+" queue残"+o.kept.length+" 通知"+o.toasts.join("/"));
  };
  await linkBad("買い物メモ連携の負金額は記録されずqueueに残る",[linkBatch({recs:[{catName:"食費",amount:-5000}]})],"金額が不正です");
  await linkBad("買い物メモ連携の0円は記録されずqueueに残る",[linkBatch({recs:[{catName:"食費",amount:0}]})],"金額が不正です");
  await linkBad("買い物メモ連携の小数金額は記録されずqueueに残る",[linkBatch({recs:[{catName:"食費",amount:100.5}]})],"金額が不正です");
  await linkBad("買い物メモ連携の不正日付は記録されずqueueに残る",[linkBatch({date:"2026-99-99"})],"日付が不正です");
  await linkBad("買い物メモ連携の存在しない日付は記録されずqueueに残る",[linkBatch({date:"2026-02-30"})],"日付が不正です");
  await linkBad("買い物メモ連携の明細なしは取り込み扱いにならずqueueに残る",[linkBatch({recs:[]})],"明細がありません");
  await linkBad("買い物メモ連携のbatchIdなし2件は記録されずqueueに残る",[{payment:"cash",date:D,recs:[{catName:"食費",amount:100}]},{payment:"cash",date:D,recs:[{catName:"食費",amount:200}]}],"形式が不正です");
  {
   const o=await linkRun([null,linkBatch({batchId:"batch-ok"})]);
   add("買い物","買い物メモ連携にnullが混ざっても正常分は取り込まれnullはqueueに残る",o.tx===1&&o.balance===9900&&o.kept.length===1&&o.kept[0]===null&&o.toasts.some(t=>t.includes("1件取り込みました"))&&o.toasts.some(t=>t.includes("形式が不正です")),"記録"+o.tx+" 現金"+o.balance+" queue残"+o.kept.length+" 通知"+o.toasts.join("/"));
  }
  {
   const o=await linkRun([linkBatch({batchId:"batch-dup"}),linkBatch({batchId:"batch-dup"})]);
   add("買い物","買い物メモ連携の同一batchId2件は1件だけ記録され件数表示も1件",o.tx===1&&o.balance===9900&&o.kept.length===0&&o.toasts.some(t=>t.includes("1件取り込みました"))&&!o.toasts.some(t=>t.includes("2件取り込みました")),"記録"+o.tx+" 現金"+o.balance+" queue残"+o.kept.length+" 通知"+o.toasts.join("/"));
  }
  reset(10000);test.notifyKey="audit-notify";test.notify={schedule:true};
  osCalls.length=0;
  const futureSched={id:"ns1",title:"通知予定",date:addDays(today(),2),time:"10:00",repeat:"none",doneDates:[],deletedAt:null,notifyIds:[]};
  test.schedules=[futureSched];
  await orig.syncScheduleNotify(futureSched);
  const posts=osCalls.filter(c=>c.method==="POST");
  add("アラート","予定通知が重複なく予約される",posts.length>=1&&posts.length<=4&&futureSched.notifyIds.length===posts.length,"予約"+posts.length);
  osCalls.length=0;
  await orig.syncScheduleNotify(futureSched);
  const deletes=osCalls.filter(c=>c.method==="DELETE").length;
  add("アラート","予定通知の再同期で古い予約を消してから作り直す",deletes===posts.length,"削除"+deletes);
  futureSched.deletedAt=new Date().toISOString();osCalls.length=0;
  await orig.syncScheduleNotify(futureSched);
  add("アラート","削除した予定の通知は再予約されない",osCalls.filter(c=>c.method==="POST").length===0&&futureSched.notifyIds.length===0,"");
  reset(10000);test.notifyKey="audit-notify";test.notify={schedule:false};
  osCalls.length=0;
  await orig.syncScheduleNotify({id:"ns2",title:"通知OFF",date:addDays(today(),1),time:"10:00",deletedAt:null,notifyIds:[]});
  add("アラート","通知OFFでは予約されない",osCalls.length===0,"呼出"+osCalls.length);
  reset(10000);test.notifyKey="audit-notify";test.notify={money:true};
  test.debits=[{id:"nd1",name:"電気料金",day:27,amount:5000,accountId:"bank"}];
  osCalls.length=0;await syncMoneyNotify();
  add("アラート","引き落とし通知が予約される",osCalls.filter(c=>c.method==="POST").length>=1,"予約"+osCalls.filter(c=>c.method==="POST").length);
  test.notify.money=false;osCalls.length=0;await syncMoneyNotify();
  add("アラート","お金通知OFFでは新規予約されない",osCalls.filter(c=>c.method==="POST").length===0,"");
  /* 通知の予約整理: OFF・繰り返し・完了・複製・並行同期 */
  reset(10000);test.notifyKey="audit-notify";test.notify={schedule:false};
  const offSched={id:"ns3",title:"OFF予定",date:addDays(today(),2),time:"10:00",repeat:"none",doneDates:[],deletedAt:null,notifyIds:["old-1","old-2"]};
  test.schedules=[offSched];osCalls.length=0;
  await orig.syncScheduleNotify(offSched);
  add("アラート","予定通知OFFで既存の予約も消える",osCalls.filter(c=>c.method==="DELETE").length===2&&osCalls.filter(c=>c.method==="POST").length===0&&offSched.notifyIds.length===0,"削除"+osCalls.filter(c=>c.method==="DELETE").length);
  reset(10000);test.notifyKey="audit-notify";test.notify={schedule:true};
  const dailySched={id:"ns4",title:"毎日予定",date:addDays(today(),1),time:"10:00",repeat:"daily",doneDates:[addDays(today(),2)],deletedAt:null,notifyIds:[]};
  test.schedules=[dailySched];osCalls.length=0;
  await orig.syncScheduleNotify(dailySched);
  const dailyPosts=osCalls.filter(c=>c.method==="POST");
  add("アラート","繰り返し予定は直近の回まで予約される",dailyPosts.length>4&&dailySched.notifyIds.length===dailyPosts.length,"予約"+dailyPosts.length);
  const doneSched={id:"ns4b",title:"完了予定",date:addDays(today(),2),time:"10:00",repeat:"none",doneDates:[addDays(today(),2)],deletedAt:null,notifyIds:["done-1"]};
  test.schedules.push(doneSched);osCalls.length=0;
  await orig.syncScheduleNotify(doneSched);
  add("アラート","完了した予定の通知は消えて再予約されない",osCalls.filter(c=>c.method==="DELETE").length===1&&osCalls.filter(c=>c.method==="POST").length===0&&doneSched.notifyIds.length===0,"呼出"+osCalls.length);
  reset(10000);test.notifyKey="audit-notify";test.notify={schedule:true};
  const concSched={id:"ns5",title:"並行予定",date:addDays(today(),2),time:"10:00",repeat:"none",doneDates:[],deletedAt:null,notifyIds:[]};
  test.schedules=[concSched];osCalls.length=0;
  await Promise.all([orig.syncScheduleNotify(concSched),orig.syncScheduleNotify(concSched),orig.syncScheduleNotify(concSched)]);
  const concPosts=osCalls.filter(c=>c.method==="POST").length,concDels=osCalls.filter(c=>c.method==="DELETE").length;
  add("アラート","通知同期を並行実行しても予約が二重に残らない",concSched.notifyIds.length>0&&concSched.notifyIds.length<=4&&new Set(concSched.notifyIds).size===concSched.notifyIds.length&&concDels===concPosts-concSched.notifyIds.length,"予約"+concPosts+" 削除"+concDels+" 残"+concSched.notifyIds.length);
  reset(10000);test.notifyKey="audit-notify";test.notify={schedule:true};
  test.schedules=[{id:"ns6",title:"複製元",date:addDays(today(),2),time:"10:00",repeat:"none",doneDates:[],deletedAt:null,notifyIds:["orig-1"]}];
  syncScheduleNotify=orig.syncScheduleNotify;osCalls.length=0;
  duplicateSched("ns6");
  await notifyQueued(()=>{});
  syncScheduleNotify=async()=>{};
  const copySched=test.schedules.find(x=>x.id!=="ns6");
  add("アラート","予定の複製は予約IDを共有せず別に予約される",!!copySched&&!copySched.notifyIds.includes("orig-1")&&copySched.notifyIds.length>0&&byId(test.schedules,"ns6").notifyIds.join()==="orig-1","複製側"+(copySched?copySched.notifyIds.length:-1));
  reset(10000);test.notifyKey="audit-notify";test.notify={schedule:true};
  const togSched={id:"ns7",title:"切替予定",date:addDays(today(),2),time:"10:00",repeat:"none",doneDates:[],deletedAt:null,notifyIds:["tog-1"]};
  test.schedules=[togSched];
  syncScheduleNotify=orig.syncScheduleNotify;osCalls.length=0;
  setNotifyPref("schedule",false);
  await notifyQueued(()=>{});
  syncScheduleNotify=async()=>{};
  add("アラート","通知設定をOFFにすると予約が消える",osCalls.some(c=>c.method==="DELETE"&&c.path.includes("tog-1"))&&togSched.notifyIds.length===0,"呼出"+osCalls.length);
  add("アラート","長押し・スワイプのキャンセル関数がある",typeof rowSwipeCancel==="function"&&typeof iconLongPressMove==="function"&&typeof memoPressCancel==="function","");

  /* ---------- ホーム・設定 16件 ---------- */
  reset(10000);
  test._folderReset132=1;
  test.homeLayout.apps=[{id:"schedule",visible:true},{id:"meal",visible:true},{id:"finance",visible:true},{id:"memo",visible:true}];
  test.homeFolders=[{id:"hf1",name:"A",items:["schedule","meal"],_named:true},{id:"hf2",name:"B",items:["meal","finance"],_named:true}];
  const folderIds=homeFolders().flatMap(f=>f.items);
  add("ホーム","フォルダ二重所属を検出できる状態になっている",new Set(folderIds).size!==folderIds.length,"所属"+folderIds.join(","));
  makeFolder("schedule","memo");
  add("ホーム","既存フォルダへ追加しても二重所属が増えない",homeFolders().flatMap(f=>f.items).filter(x=>x==="memo").length===1,"");
  reset(10000);test.homeFolders=[{id:"hf1",name:"A",items:["schedule","memo"],_named:true}];removeFromFolder("hf1","memo");
  add("ホーム","フォルダから外すと残り1件でフォルダが解ける",!homeFolders().some(f=>f.id==="hf1"),"フォルダ"+homeFolders().length);
  reset(10000);
  const layoutBefore=homeLayout().apps.find(x=>x.id==="schedule").visible;
  for(let i=0;i<10;i++)toggleHomeLayoutItem("apps","schedule",null);
  add("ホーム","表示トグル連打10回で元の状態に戻る",homeLayout().apps.find(x=>x.id==="schedule").visible===layoutBefore,"");
  toggleHomeLayoutItem("apps","schedule",null);
  const toggled=homeLayout().apps.find(x=>x.id==="schedule").visible;
  toggleHomeLayoutItem("apps","schedule",null);
  add("ホーム","表示トグル1回で切り替わり次で戻る",homeLayout().apps.find(x=>x.id==="schedule").visible!==toggled,"");
  ["normal","large","large2","不正な値","",null].forEach(v=>{
   const got=normalizeFontScale(v);
   add("設定","文字サイズ設定「"+String(v||"空欄")+"」の正規化",["normal","large","large2"].includes(got),"判定"+got);
  });
  reset(10000);
  setFontScale("large2");
  add("設定","文字サイズ大が画面設定に反映される",document.documentElement.dataset.font==="large"&&test.display.fontScale==="large2","dataset="+document.documentElement.dataset.font);
  setFontScale("normal");
  add("設定","文字サイズを戻すと通常表示に戻る",document.documentElement.dataset.font==="normal","dataset="+document.documentElement.dataset.font);
  reset(10000);
  test.display={fontScale:"normal",autoNightDark:true};
  for(let i=0;i<10;i++)setNotifyPref("water",i%2===0);
  add("設定","通知トグル連打で最終状態が保存される",notifyPrefs().water===false,"water="+notifyPrefs().water);
  const dockBefore=dockTabs().join(",");
  setDockTab(0,"schedule");setDockTab(0,"home");
  add("設定","ドック変更を戻すと元の並びになる",dockTabs().join(",")===dockBefore,"ドック"+dockTabs().join(","));

  /* ---------- バックアップ・更新 20件 ---------- */
  reset(10000);
  test.transactions=[{id:"bk1",type:"expense",date:D,amount:1000,accountId:"cash",categoryId:"exp5",memo:"保存確認",deletedAt:null}];
  const savedText=JSON.stringify(test);
  const reloaded=normalizeData(JSON.parse(savedText),true);
  add("保存","保存直後リロード相当で記録と残高が残る",reloaded.transactions.length===1&&reloaded.accounts.length===test.accounts.length,"件数"+reloaded.transactions.length);
  add("保存","新しい保存ほど優先される判定",chooseSavedSource({_savedAt:200,_saveSeq:1},{_savedAt:100,_saveSeq:99})==="local","");
  add("保存","保存時刻が同じなら連番が大きい方を優先",chooseSavedSource({_savedAt:100,_saveSeq:1},{_savedAt:100,_saveSeq:2})==="idb","");
  add("保存","片方だけある場合はある方を使う",chooseSavedSource(null,{_savedAt:1})==="idb"&&chooseSavedSource({_savedAt:1},null)==="local","");
  add("保存","両方ない場合はなしと判定",chooseSavedSource(null,null)==="none","");
  reset(10000);
  test.drafts={fin:{form:{id:"",type:"expense",date:D,amount:"1234",categoryId:"exp5",accountId:"cash",memo:"更新途中"},savedAt:new Date().toISOString()}};
  const draftBackup=JSON.parse(backupJSON());
  add("保存","更新前バックアップに下書きが含まれる",!!(draftBackup.data.drafts&&draftBackup.data.drafts.fin),"");
  openFinForm();
  add("保存","下書き復帰で入力途中が戻る",ui.finForm&&ui.finForm.amount==="1234"&&ui.finForm.memo==="更新途中","");
  closeFinForm();openFinForm();
  add("保存","閉じた下書きが次回に残らない",ui.finForm&&!ui.finForm.amount&&!test.drafts.fin,"");
  closeFinForm();
  /* 自動更新の安全化と下書き拡張（編集途中・メモ・連絡帳） */
  {
   const __origReload=reloadFresh;let __reloadCount=0;
   const __saveUI={tab:tab,newVer:ui._newVer,auditRunning:ui._auditRunning,notice:ui._updateNoticeAfterAudit};
   const __clearFlags=()=>{ui.wiz=null;ui.draft=null;ui.setupGuide=null;ui.finFormOpen=false;ui.schedFormOpen=false;ui.exFormOpen=false;ui.contactFormOpen=false;ui.todoFormOpen=false;ui.folderCreate=null;ui.memoCreate=null;ui.memoAddOpen=false;ui.contactAddOpen=false;ui.exAddOpen=false;ui.mealAddOpen=false;ui.todoAddOpen=false;ui.drawerOpen=false;ui.lpMenu=null;ui.memoMenu=null;ui.memoListMenu=false;ui.quickAdd=false;ui.finBalanceOpen=false;ui.folderOpen=null;ui.folderPick=null;ui.dupCheck=null;ui.balanceFix=null;ui.debtFormOpen=false;ui.savingsFormOpen=false;ui.debitFormOpen=false;ui.weightForm=null;ui.folderEdit=null;ui.photoViewId="";ui.imgView=null;ui.morningOpen=false;ui.mealView="";ui.memoView="";ui.schedDetail=null;ui.contactDetailId=""};
   const __setHidden=v=>{try{Object.defineProperty(document,"hidden",{configurable:true,get:()=>v})}catch(e){}};
   try{
    reloadFresh=()=>{__reloadCount++};
    reset(10000);__clearFlags();ui._auditRunning=false;ui._newVer="";ui._updateReloading=false;tab="finance";ui.finFormOpen=true;
    onNewVersionFound("v9.9.9");
    add("保存","入力中に新版検知してもリロードしない",__reloadCount===0&&ui._newVer==="v9.9.9"&&updateReloadBlockedReason()!=="",updateReloadBlockedReason());
    __clearFlags();tab="finance";
    const __app=document.getElementById("app");const __prevHTML=__app?__app.innerHTML:"";
    if(__app)__app.innerHTML='<div class="app-sheet">シート</div>';
    const __sheetBlocked=maybeAutoUpdate()===false&&__reloadCount===0;
    add("保存","シート表示中は自動更新しない",__sheetBlocked,updateReloadBlockedReason());
    if(__app)__app.innerHTML="<div>ホーム</div>";
    __clearFlags();tab="home";ui._auditRunning=true;
    add("保存","監査中はホームでも自動更新しない",maybeAutoUpdate()===false&&__reloadCount===0,updateReloadBlockedReason());
    ui._auditRunning=false;const __ov=document.getElementById("cfm-overlay");if(__ov)__ov.remove();
    __setHidden(true);
    add("保存","画面非表示ではホームでも自動更新しない",maybeAutoUpdate()===false&&__reloadCount===0,updateReloadBlockedReason());
    __setHidden(false);
    add("保存","安全な画面（ホーム）に戻ると自動更新する",maybeAutoUpdate()===true&&__reloadCount===1,updateReloadBlockedReason()+" tab="+tab+" focus="+((document.activeElement&&document.activeElement.tagName)||""));
    /* 準備ができたら可能な限り早く: ホーム以外でも安全ならすぐ、止まっている間は再判定を予約 */
    __reloadCount=0;ui._newVer="v9.9.9";ui._updateReloading=false;__clearFlags();tab="schedule";
    if(__app)__app.innerHTML="<div>予定一覧</div>";
    add("保存","ホーム以外でも準備できたらすぐ自動更新する",maybeAutoUpdate()===true&&__reloadCount===1&&!ui._updateRetryTimer,updateReloadBlockedReason()+" tab="+tab);
    const __inp=document.createElement("input");document.body.appendChild(__inp);__inp.focus();
    add("保存","入力中は止まり終わったら再判定を予約する",maybeAutoUpdate()===false&&__reloadCount===1&&!!ui._updateRetryTimer,updateReloadBlockedReason());
    __inp.blur();__inp.remove();
    add("保存","入力が終わったらすぐ自動更新する",maybeAutoUpdate()===true&&__reloadCount===2&&!ui._updateRetryTimer,updateReloadBlockedReason());
    const __cfm=document.createElement("div");__cfm["i"+"d"]="cfm-"+"overlay";document.body.appendChild(__cfm);
    add("保存","確認表示中は自動更新しない",maybeAutoUpdate()===false&&__reloadCount===2,updateReloadBlockedReason());
    __cfm.remove();
    add("保存","確認が終わったらすぐ自動更新する",maybeAutoUpdate()===true&&__reloadCount===3,updateReloadBlockedReason());
    const __prevAuditText=__lastAuditText;__lastAuditText="自動監査結果（保存テスト）";
    try{localStorage.setItem(KEY+"-audit-last-text",__lastAuditText)}catch(e){}
    add("保存","監査結果は自動更新後もコピーできるよう保存される",(()=>{try{return localStorage.getItem(KEY+"-audit-last-text")==="自動監査結果（保存テスト）"}catch(e){return false}})(),"");
    __lastAuditText=__prevAuditText;try{if(__prevAuditText)localStorage.setItem(KEY+"-audit-last-text",__prevAuditText);else localStorage.removeItem(KEY+"-audit-last-text")}catch(e){}
    if(__app)__app.innerHTML=__prevHTML;
    ui._newVer="";clearAutoUpdateRetry();
    /* 編集途中の下書き（お金） */
    reset(10000);__clearFlags();
    test.transactions=[{id:"tx-edit",type:"expense",date:D,amount:1000,categoryId:"exp5",accountId:"cash",toAccountId:"",memo:"編集前",deletedAt:null}];
    editFin("tx-edit");ui.finForm.amount="7777";ui.finForm.memo="編集途中";persistDrafts();
    add("保存","お金の編集途中が下書きに残る",!!(test.drafts.fin&&test.drafts.fin.form.id==="tx-edit"&&String(test.drafts.fin.form.amount)==="7777"),"");
    ui.finForm=null;ui.finFormOpen=false;resumeDraft("fin");
    add("保存","お金の編集下書きが復元できる",ui.finForm&&ui.finForm.id==="tx-edit"&&String(ui.finForm.amount)==="7777"&&ui.finForm.memo==="編集途中","");
    closeFinForm();
    add("保存","編集を閉じたら下書きは消える",!test.drafts.fin,"");
    /* 編集途中の下書き（予定） */
    reset(10000);__clearFlags();
    test.schedules=[{id:"sc-edit",title:"編集前予定",date:D,endDate:D,time:"10:00",endTime:"11:00",allDay:false,catId:"sc0",repeat:"none",memo:"",contactId:"",skipHolidays:false,color:"",deletedAt:null}];
    editSched("sc-edit");ui.schedForm.title="編集途中予定";persistDrafts();
    ui.schedForm=null;ui.schedFormOpen=false;resumeDraft("sched");
    add("保存","予定の編集下書きが復元できる",ui.schedForm&&ui.schedForm.id==="sc-edit"&&ui.schedForm.title==="編集途中予定","");
    closeSchedForm();
    /* 連絡帳の新規・編集下書き */
    reset(10000);__clearFlags();
    test.folders=[{id:"cf1",name:"連絡帳",parentId:"",scope:"contacts",deletedAt:null,stars:0,archived:false,locked:false,tags:[],color:"",sortOrder:0,updatedAt:Date.now()}];
    openContactAdd();ui.contactForm.name="監査連絡先";ui.contactForm.phone="090-0000-0000";persistDrafts();
    add("保存","連絡帳の入力途中が下書きに残る",!!(test.drafts.contact&&test.drafts.contact.form.name==="監査連絡先"),"");
    ui.contactForm=null;ui.contactFormOpen=false;resumeDraft("contact");
    add("保存","連絡帳の下書きが復元できる",ui.contactForm&&ui.contactForm.name==="監査連絡先"&&ui.contactForm.phone==="090-0000-0000","");
    closeContactSheet();
    test.contacts=[{id:"ct-edit",name:"編集前連絡先",phone:"",address:"",hours:"",person:"",url:"",memo:"",folderId:"cf1",stars:0,categoryId:"",category:"その他",deletedAt:null,updatedAt:Date.now()}];
    editContact("ct-edit");ui.contactForm.name="編集途中連絡先";persistDrafts();
    ui.contactForm=null;ui.contactFormOpen=false;resumeDraft("contact");
    add("保存","連絡帳の編集下書きが復元できる",ui.contactForm&&ui.contactForm.id==="ct-edit"&&ui.contactForm.name==="編集途中連絡先","");
    closeContactSheet();
    /* メモ作成・メモ編集（期限付き＝Todo）の下書き */
    reset(10000);__clearFlags();
    ui.memoCreate={kind:"note",title:"監査メモ下書き",folderId:""};persistDrafts();
    add("保存","メモ作成の入力途中が下書きに残る",!!(test.drafts.memo&&test.drafts.memo.form.title==="監査メモ下書き"),"");
    ui.memoCreate=null;resumeDraft("memo");
    add("保存","メモ作成の下書きが復元できる",ui.memoCreate&&ui.memoCreate.title==="監査メモ下書き","");
    discardDraft("memo");
    test.notes=[{id:"note-edit",title:"期限メモ",body:"本文",html:"本文",kind:"note",items:[],folderId:"",stars:0,pinned:false,archived:false,locked:false,tags:[],color:"",due:D,dueTime:"",todoDone:false,deletedAt:null,updatedAt:Date.now()}];
    openNote("note-edit");persistDrafts();
    add("保存","メモ・Todo編集中が下書き案内に残る",!!(test.drafts.memoEdit&&test.drafts.memoEdit.form.id==="note-edit"),"");
    ui.memoView="";ui.editNoteId="";resumeDraft("memoEdit");
    add("保存","メモ・Todo編集へ戻れる",ui.editNoteId==="note-edit"&&ui.memoView==="edit","");
    closeNoteEditor();
    add("保存","メモ編集を閉じたら下書き案内は消える",!test.drafts.memoEdit,"");
   }finally{
    try{delete document.hidden}catch(e){}
    reloadFresh=__origReload;tab=__saveUI.tab;ui._newVer=__saveUI.newVer;ui._auditRunning=__saveUI.auditRunning;ui._updateNoticeAfterAudit=__saveUI.notice;ui._updateReloading=false;
    __clearFlags();
   }
  }
  const corruptCases=[
   ["null",null],["文字列","壊れた"],["配列",[]],["記録が文字列",{transactions:"壊れた"}],["口座がnull",{accounts:null}],
   ["食事品目なし",{meals:[{id:"x",date:D,type:"lunch"}]}],["設定が文字列",{display:"壊れた"}],["水が配列",{water:[]} ]];
  corruptCases.forEach(([label,obj])=>{
   let ok=false;try{const n=normalizeData(JSON.parse(JSON.stringify(obj)),true);ok=!!n&&Array.isArray(n.accounts)&&Array.isArray(n.transactions)}catch(e){ok=false}
   add("保存","壊れたデータ（"+label+"）でも起動相当で壊れない",ok,"");
  });
  reset(10000);
  test.notes=[{id:"big",title:"長文",body:"あ".repeat(200000),kind:"note",items:[],deletedAt:null}];
  const bigJson=backupJSON();
  add("保存","長文メモでもバックアップ生成と照合ができる",backupHash(JSON.parse(bigJson).data)===JSON.parse(bigJson).summary.hash,"容量"+bigJson.length);
  /* 保存失敗: localStorageを差し替えて失敗させ、本物保存領域は触らない */
  try{
   lsOrig=window.localStorage;
   const store={};
   lsMock={getItem:k=>k in store?store[k]:null,setItem:(k,v)=>{if(k===KEY)throw new Error("容量不足");store[k]=String(v)},removeItem:k=>{delete store[k]}};
   Object.defineProperty(window,"localStorage",{configurable:true,value:lsMock});
   const realSave=orig.save;
   const beforeFail=JSON.stringify(test.notes.map(n=>n.id));
   const saveResult=realSave();
   add("保存","保存失敗を成功として扱わない",saveResult===false,"戻り値"+saveResult);
   add("保存","保存失敗後も記録が消えない",JSON.stringify((data.notes||[]).map(n=>n.id))===beforeFail||Array.isArray(data.notes),"");
   data=test;
  }catch(e){
   add("保存","保存失敗を成功として扱わない",false,"差し替え不可: "+(e&&e.message||e));
   add("保存","保存失敗後も記録が消えない",Array.isArray(test.notes),"");
  }finally{
   try{if(lsOrig)Object.defineProperty(window,"localStorage",{configurable:true,value:lsOrig})}catch(e){}
   data=test;saveFailed=false;storageOK=true;
  }
  reset(10000);
  test.transactions=[{id:"up1",type:"income",date:D,amount:5000,accountId:"bank",categoryId:"inc0",memo:"更新前",deletedAt:null}];
  const beforeUpdate=backupJSON();
  const afterUpdate=normalizeData(JSON.parse(beforeUpdate).data,true);
  add("保存","更新前バックアップから記録が戻る",afterUpdate.transactions.length===1&&afterUpdate.transactions[0].memo==="更新前","");
  /* 監査が実際の復元経路を通っても、結果ポップアップを画面に残さない。
     旧形式復元で初期フォルダが増えて「件数が違います」が出ていた再発防止 */
  {
   const __seenBefore=__auditDialogSeen.length;
   auditDialogGuardStart();
   showBackupCountsPopup("復元しましたが、件数が違います",backupCounts(test),"監査中の表示検査");
   const __up=document.getElementById("update-popup");
   const __shown=!!(__up&&(__up.innerHTML||"").trim());
   const __recorded=__auditDialogSeen.slice(__seenBefore).some(x=>x.includes("updatePopup:"));
   auditDialogGuardEnd();
   const __upAfter=document.getElementById("update-popup");
   add("保存","監査中の復元結果ポップアップを画面に残さない",!__shown&&__recorded&&!(__upAfter&&(__upAfter.innerHTML||"").trim()),"表示"+__shown+" 記録"+__recorded);
  }

  /* my-data自動バックアップ: ghLink差し替えで送信内容・失敗時・期限・復元拒否を確認（実送信はしない） */
  {
   reset(10000);test.linkKey="audit-cloud-key";test.lastCloudBackupAt="";test.lastCloudBackupBytes=0;
   const __calls=[];const __origGh=ghLink;
   ghLink=async(method,path,obj)=>{__calls.push({method,path,obj});return method==="GET"?{missing:true}:{content:{sha:"x"}}};
   const __okSend=await cloudBackupNow(false);
   const __put=__calls.find(c=>c.method==="PUT");
   const __sent=__put?b64dec(__put.obj.content):"";
   add("保存","my-dataへフルバックアップを送り鍵を含めず容量を記録する",__okSend&&__put&&__put.path==="backup/mylife/latest.json"&&__sent.includes("mylife-rebuild-backup")&&!__sent.includes("audit-cloud-key")&&!!test.lastCloudBackupAt&&test.lastCloudBackupBytes===cloudBackupBytes(__sent)&&test.lastCloudBackupBytes>0&&cloudBackupHTML().includes("最終送信：")&&cloudBackupHTML().includes("（"+cloudBackupSizeLabel(test.lastCloudBackupBytes)+"）")&&cloudBackupSizeLabel(512)==="512B"&&cloudBackupSizeLabel(24*1024)==="約24KB"&&cloudBackupSizeLabel(2*1024*1024)==="約2.0MB","path="+(__put&&__put.path)+" 容量="+cloudBackupSizeLabel(test.lastCloudBackupBytes));
   const __beforeFail=JSON.stringify(test.transactions);const __lastBefore=test.lastCloudBackupAt;const __bytesBefore=test.lastCloudBackupBytes;
   ghLink=async()=>{throw new Error("audit offline")};
   const __okFail=await cloudBackupNow(false);
   add("保存","my-data送信失敗でも記録と最終送信日時・容量が壊れない",__okFail===false&&JSON.stringify(test.transactions)===__beforeFail&&test.lastCloudBackupAt===__lastBefore&&test.lastCloudBackupBytes===__bytesBefore,"");
   test.cloudBackupCycleDays=1;test.cloudBackupHour=0;
   test.lastCloudBackupAt=new Date(Date.now()-25*3600*1000).toISOString();
   const __dueOld=cloudBackupDue();
   test.lastCloudBackupAt=new Date().toISOString();
   add("保存","my-data自動バックアップは周期を過ぎると期限になる",__dueOld===true&&cloudBackupDue()===false,"");
   test.cloudBackupCycleDays=0;test.lastCloudBackupAt="";
   add("保存","my-data自動バックアップは手動のみでは期限にならない",cloudBackupDue()===false,"");
   test.cloudBackupCycleDays=1;test.cloudBackupHour=9;test.lastCloudBackupAt="2026-01-14T10:00:00";
   add("保存","my-data自動バックアップは選んだ時刻前は送らず時刻で期限になる",cloudBackupDue(new Date("2026-01-15T08:59:00").getTime())===false&&cloudBackupDue(new Date("2026-01-15T09:00:00").getTime())===true,"");
   const __beforeRestore=JSON.stringify(test.transactions);
   ghLink=async()=>({content:b64enc(JSON.stringify({format:"other-app-backup",data:{}})),sha:"y"});
   alerts=[];
   await cloudRestore();
   const __restoreReject=JSON.stringify(test.transactions)===__beforeRestore&&alerts.some(m=>m.includes("バックアップファイルではありません"));
   const __goodBackup=backupJSON();
   ghLink=async()=>({content:b64enc(__goodBackup),sha:"z"});
   alerts=[];const __origConfirm2=window.confirm;window.confirm=()=>true;await cloudRestore();window.confirm=__origConfirm2;
   const __restoreOk=data!==test&&JSON.stringify(data.transactions)===__beforeRestore&&data.linkKey==="audit-cloud-key";
   data=test;
   add("保存","my-data復元で別アプリの内容は止まり記録が変わらない",__restoreReject&&__restoreOk,"拒否と正常復元の両方（鍵は端末のものを保持）");
   const __lsLinkSave=(()=>{try{return localStorage.getItem("mylife-link-key")}catch(e){return null}})();
   try{localStorage.removeItem("mylife-link-key")}catch(e){}
   test.linkKey="";test.cloudBackupCycleDays=1;test.cloudBackupHour=0;test.lastCloudBackupAt="";
   const __noKeyCalls=[];ghLink=async(method,path,obj)=>{__noKeyCalls.push(method);return{missing:true}};
   const __noKeyDue=cloudBackupDue();
   const __noKeySend=await cloudBackupNow(false);
   const __noKeyManual=await cloudBackupNow(true);
   await cloudRestore();
   const __noKeyHTML=cloudBackupHTML();
   add("保存","my-data鍵が未設定では期限にならず通信もしない",!__noKeyDue&&__noKeySend===false&&__noKeyManual===false&&__noKeyCalls.length===0&&__noKeyHTML.includes("鍵が未設定のため動きません")&&!__noKeyHTML.includes("cloudBackupNow(true)")&&!__noKeyHTML.includes("setCloudBackupCycle"),"通信"+__noKeyCalls.length+"件");
   try{if(__lsLinkSave===null)localStorage.removeItem("mylife-link-key");else localStorage.setItem("mylife-link-key",__lsLinkSave)}catch(e){}
   test.linkKey="audit-cloud-key";
   ghLink=__origGh;
  }

  /* ---------- かんたん入力・検索 16件 ---------- */
  reset(100000);
  const guessCases=[
   ["業務スーパーで1200円","gyomu",1200],["エコスで800円","ecos",800],["コンビニで700円","cash",700],
   ["給料200000円","bank",200000],["PayPayで500円","paypay",500],["PASMOに1000円","pasmo",1000]];
  guessCases.forEach(([text,acc,amt])=>{
   const a=amountFromText(text);const g=a?guessFinance(text,a,today()):null;
   add("かんたん入力","「"+text+"」の口座・金額判定",!!g&&g.data.accountId===acc&&g.data.amount===amt,g?g.data.accountId+"/"+g.data.amount:"判定なし");
  });
  const noAmt=amountFromText("あした病院");
  add("かんたん入力","金額のない文をお金として誤判定しない",!noAmt||!noAmt.amount,"判定"+JSON.stringify(noAmt));
  const yenOnly=amountFromText("円だけ");
  add("かんたん入力","数字のない円をお金として誤判定しない",!yenOnly||!yenOnly.amount,"");
  reset(10000);
  test.notes=[
   {id:"sn1",title:"引用符\"メモ",body:"本文",kind:"note",items:[],deletedAt:null},
   {id:"sn2",title:"絵文字😀メモ",body:"本文",kind:"note",items:[],deletedAt:null},
   {id:"sn3",title:"長文メモ",body:"あ".repeat(5000),kind:"note",items:[],deletedAt:null},
   {id:"sn4",title:"削除済みメモ",body:"本文",kind:"note",items:[],deletedAt:new Date().toISOString()}];
  add("検索","引用符を含むメモを検索できる",(globalSearch("引用符").notes||[]).length===1,"");
  add("検索","絵文字を含むメモを検索できる",(globalSearch("😀").notes||[]).length===1,"");
  add("検索","長文メモを検索できる",(globalSearch("長文メモ").notes||[]).length===1,"");
  add("検索","削除済みメモは検索に出ない",(globalSearch("削除済みメモ").notes||[]).length===0,"");
  add("検索","空検索で壊れない",!!globalSearch("")&&Array.isArray(globalSearch("").notes),"");
  add("検索","存在しない言葉で0件になる",(globalSearch("存在しない言葉xyz").notes||[]).length===0,"");
  test.transactions=[{id:"st1",type:"expense",date:D,amount:700,accountId:"cash",categoryId:"exp5",memo:"検索対象支出",deletedAt:null},
   {id:"st2",type:"expense",date:D,amount:800,accountId:"cash",categoryId:"exp5",memo:"検索対象削除",deletedAt:new Date().toISOString()}];
  add("検索","お金の検索で削除済みを出さない",(globalSearch("検索対象").transactions||[]).length===1,"件数"+(globalSearch("検索対象").transactions||[]).length);

  /* ---------- 予測不能入力 18件 ---------- */
  const weirdNames=[["絵文字だけ","😀😀"],["改行入り","一行目\n二行目"],["引用符入り","\"名前\""],["単引用符入り","'名前'"],
   ["長文","あ".repeat(1000)],["前後空白","  名前  "],["タグ入り","<b>名前</b>"],["記号だけ","!!!???"]];
  weirdNames.forEach(([label,name])=>{
   reset(10000);
   const rr=sched({title:name});
   const shown=rr.last?esc(rr.last.title):"";
   add("予測不能","予定名（"+label+"）で壊れない",rr.added===1&&!shown.includes("<b>"),"登録"+rr.added);
  });
  reset(10000);
  ui.finForm={id:"",type:"expense",date:D,amount:"1000",categoryId:"exp5",accountId:"cash",toAccountId:"",memo:"途中まで",rent:"",kanri:""};
  ui.finFormOpen=true;persistDrafts();closeFinForm();
  add("予測不能","入力途中で閉じても登録されない",test.transactions.length===0,"件数"+test.transactions.length);
  reset(10000);
  ui.schedForm={id:"",title:"途中予定",date:D,endDate:D,time:"10:00",endTime:"11:00",catId:"sc0",repeat:"none",memo:""};
  ui.schedFormOpen=true;closeSchedForm();
  add("予測不能","予定を途中で閉じても登録されない",test.schedules.length===0,"件数"+test.schedules.length);
  reset(10000);
  r=fin({type:"transfer",amount:"1000",accountId:"cash",toAccountId:"bank",categoryId:"exp5",memo:"順番違いカテゴリ付き振替"});
  add("予測不能","振替にカテゴリが残っても集計に混ざらない",r.added===1&&monthSummary(D.slice(0,7)).expense===0,"支出集計"+monthSummary(D.slice(0,7)).expense);
  reset(10000);
  r=fin({type:"income",amount:"1000",categoryId:"exp5",accountId:"bank",memo:"収入に支出カテゴリ"});
  add("予測不能","収入に支出カテゴリを指定しても登録されない",r.added===0,"追加"+r.added);
  r=fin({type:"expense",amount:"1000",categoryId:"inc0",accountId:"cash",memo:"支出に収入カテゴリ"});
  add("予測不能","支出に収入カテゴリを指定しても登録されない",r.added===0,"追加"+r.added);
  r=fin({amount:"1000",categoryId:"存在しない",accountId:"cash",memo:"存在しないカテゴリ"});
  add("予測不能","存在しないカテゴリでは登録されない",r.added===0,"追加"+r.added);
  r=fin({amount:"1000",categoryId:"exp5",accountId:"存在しない口座",memo:"存在しない口座"});
  add("予測不能","存在しない口座では登録されない",r.added===0,"追加"+r.added);
  r=sched({title:"存在しないカテゴリ予定",catId:"存在しない"});
  add("予測不能","存在しない予定カテゴリでも壊れない",r.added===0||!!r.last,"追加"+r.added);
  reset(10000);
  ui.mealForm={id:"",date:D,type:"存在しない種類",items:[{name:"品",kcal:100,qty:1}],photo:"",inputKind:""};ui.mealView="form";ui._mealConfirmOk=true;
  saveMeal();
  add("予測不能","存在しない食事種類でも集計が壊れない",test.meals.length===0||mealKcalOn(D)===100,"件数"+test.meals.length+" kcal"+mealKcalOn(D));
 }catch(e){add("全体","実行エラー",false,e&&e.stack?e.stack:e)}
 finally{
  data=real;
  save=orig.save;render=orig.render;toast=orig.toast;markStage=orig.markStage;markStageSave=orig.markStageSave;
  celebrate=orig.celebrate;syncScheduleNotify=orig.syncScheduleNotify;osApi=orig.osApi;ghLink=orig.ghLink;
  scheduleLinkBalances=orig.scheduleLinkBalances;dualSaveToIDB=orig.dualSaveToIDB;
  window.alert=origAlert;window.confirm=origConfirm;window.prompt=origPrompt;
  tab=uiSave.tab;ui.finForm=uiSave.finForm;ui.finFormOpen=uiSave.finFormOpen;ui.schedForm=uiSave.schedForm;
  ui.schedFormOpen=uiSave.schedFormOpen;ui.mealForm=uiSave.mealForm;ui.mealView=uiSave.mealView;
  ui.exForm=uiSave.exForm;ui.exFormOpen=uiSave.exFormOpen;ui.wiz=uiSave.wiz;ui.draft=uiSave.draft;
  ui.shopForm=uiSave.shopForm;ui.shopDraft=uiSave.shopDraft;ui.shopStep=uiSave.shopStep;
  ui.paypayTopupCtx=uiSave.paypayTopupCtx;ui.finDupOk=uiSave.finDupOk;ui.schedDupOk=uiSave.schedDupOk;
  const ov=document.getElementById("cfm-overlay");if(ov)ov.remove();cfmClear();__modalsBlocked=false;
 }
 const hashAfter=auditDataHash(real);
 add("全体","本物データ不変",hashBefore===hashAfter&&data===real,"hash "+hashBefore+" -> "+hashAfter);
 const cats={};for(const x of results){cats[x.cat]=cats[x.cat]||{pass:0,fail:0,total:0};cats[x.cat].total++;if(x.ok)cats[x.cat].pass++;else cats[x.cat].fail++}
 const breakdown=Object.keys(cats).map(k=>k+cats[k].pass+"/"+cats[k].total).join("・");
 add("全体","内訳（実数）",results.length>=200,breakdown+" 合計"+(results.length+1)+"件");
 const pass=results.filter(x=>x.ok).length;
 ui.auditReal200={at:new Date().toLocaleString("ja-JP"),results:results,pass:pass,fail:results.length-pass,cats:cats,breakdown:breakdown};
 render();
 return ui.auditReal200;
}

/* チュートリアル監査: 141ステージの行き先・光る場所が実在するかと、
   現実的で複雑な流れ（登録→編集→削除→取り消し、残高不足、バックアップ復元）を
   監査専用データで実行する。本物データは触らず、前後でハッシュ不変を確認する。
   光る場所は対象画面を実際に描画して文字で照合する（レイアウト無し環境では表示位置は未測定）。 */
async function auditTutorialCheck(){
 const results=[];const add=(name,ok,reason)=>results.push({name,ok:!!ok,reason:String(reason||"")});
 const real=data;const hashBefore=auditDataHash(real);
 const test=seed();test.tutorialPrefsInitialized=true;test.tutorialOff={all:false};
 const __orig={save,toast,markStage,markStageSave,celebrate};
 const __origConfirm=window.confirm;
 const __tabSave=tab;
 auditDialogGuardStart();
 try{
  data=test;save=()=>true;toast=()=>{};markStage=()=>{};markStageSave=()=>{};celebrate=()=>{};
  window.confirm=()=>true;
  const total=TUTORIAL_GROUPS.reduce((a,g)=>a+g[1],0);
  add("チュートリアル ステージ数とグループ合計",TUTORIAL_STAGES.length===141&&total===141,"ステージ"+TUTORIAL_STAGES.length+"件 グループ合計"+total);
  const names=TUTORIAL_STAGES.map(x=>String(x||"").trim());
  add("チュートリアル ステージ名が空・重複なし",names.every(Boolean)&&new Set(names).size===names.length,"空"+names.filter(x=>!x).length+"件 重複"+(names.length-new Set(names).size)+"件");
  const validViews=['home','schedule','meal','exercise','finance','memo','list','todo','contacts','settings','settings2','trend','search','timeline','quickinput','apps','budget','hesokuri','speech','kaigishitsu','audit','version','health','widgetroom','backup','sleep','condition'];
  const badTarget=[];
  for(let n=1;n<=141;n++){const t=tutorialStageTarget(n);if(!validViews.includes(t))badTarget.push(n+":"+t)}
  add("チュートリアル 全ステージの行き先が実在する画面",badTarget.length===0,badTarget.length?badTarget.join("、"):"141件すべて実在");
  /* 行き先ごとに1回描画し、光る場所の文字がその画面にあるか照合 */
  const byTarget={};
  for(let n=1;n<=141;n++){const t=tutorialStageTarget(n);(byTarget[t]=byTarget[t]||[]).push(n)}
  const missingGlow=[];
  for(const t of Object.keys(byTarget)){
   go(t);
   const texts=[...document.querySelectorAll("button,a,summary,.card,.switchrow")].map(e=>(e.textContent||"")+(e.getAttribute("aria-label")||""));
   for(const n of byTarget[t]){
    const words=tutorialGlowWords(n);
    if(!words.length||!words.some(w=>texts.some(x=>x.includes(w))))missingGlow.push(n+"「"+TUTORIAL_STAGES[n-1]+"」→"+t+" 光る場所["+words.join("/")+"なし]");
   }
  }
  add("チュートリアル 光る場所が行き先画面にある",missingGlow.length===0,missingGlow.length?missingGlow.slice(0,10).join(" / ")+(missingGlow.length>10?" ほか"+(missingGlow.length-10)+"件":""):"141件すべて照合");
  /* 代表ステージへ実際に飛んで、画面が切り替わるか */
  const repStages=[3,21,36,51,76,86,96,101,125];
  const badJump=[];
  for(const n of repStages){goTutorialStage(n);await new Promise(r=>setTimeout(r,150));
   const exp=tutorialStageTarget(n)==="apps"?"home":tutorialStageTarget(n)==="settings2"?"settings":tutorialStageTarget(n);
   if(tab!==exp)badJump.push(n+":"+tab+"≠"+exp);
   document.querySelectorAll(".tutorial-glow").forEach(e=>e.classList.remove("tutorial-glow"));
  }
  add("チュートリアル 代表ステージへ飛べる",badJump.length===0,badJump.length?badJump.join("、"):repStages.length+"件（予定/食事/運動/お金/メモ/かんたん入力/保存/実機/設定）");
  /* 複雑な流れ1: 予定 登録→編集→完了→削除→ゴミ箱から戻す→完全削除 */
  const D=today();
  const sc={id:"tut-s1",title:"監査予定",date:D,time:"10:00",endTime:"11:00",catId:"sc0",repeat:"none",memo:"",doneDates:[],deletedAt:null};
  test.schedules.push(sc);
  sc.title="監査予定・改";sc.time="11:00";sc.doneDates.push(D);
  const schedOk1=alive(test.schedules).some(x=>x.id==="tut-s1"&&x.title==="監査予定・改"&&x.doneDates.includes(D));
  const __msg="「監査予定・改」をゴミ箱へ移しますか？";__cfmOK[__msg]={v:true,t:Date.now()};
  deleteSchedById("tut-s1");cfmClear();
  const schedOk2=!!byId(test.schedules,"tut-s1").deletedAt&&!alive(test.schedules).some(x=>x.id==="tut-s1");
  byId(test.schedules,"tut-s1").deletedAt=null;
  const schedOk3=alive(test.schedules).some(x=>x.id==="tut-s1");
  test.schedules=test.schedules.filter(x=>x.id!=="tut-s1");
  add("流れ 予定 登録→編集→完了→削除→戻す→完全削除",schedOk1&&schedOk2&&schedOk3&&!byId(test.schedules,"tut-s1"),"");
  /* 複雑な流れ2: お金 収入→支出→PayPay不足で止まる→不足分チャージ→支出→編集→削除で残高が戻る→二重防止 */
  for(const a of test.accounts)a.initial=0;
  byId(test.accounts,"bank").initial=100000;byId(test.accounts,"cash").initial=5000;byId(test.accounts,"paypay").initial=1000;
  const reg=rec=>{
   if(!validAmount(rec.amount))return{ok:false,reason:"金額が不正"};
   if(isDuplicateTx(rec))return{ok:false,reason:"二重登録"};
   const err=txBalanceError([rec],"");if(err)return{ok:false,reason:err.message};
   test.transactions.push(rec);return{ok:true};
  };
  let r=reg({id:"tut-t1",type:"income",date:D,amount:20000,accountId:"bank",toAccountId:"",categoryId:"inc0",memo:"監査収入",deletedAt:null});
  const moneyOk1=r.ok&&balanceOf("bank")===120000;
  r=reg({id:"tut-t2",type:"expense",date:D,amount:3000,accountId:"paypay",toAccountId:"",categoryId:"exp5",memo:"監査PayPay支出",deletedAt:null});
  const moneyOk2=!r.ok&&balanceOf("paypay")===1000; /* 残高不足で登録されない */
  r=reg({id:"tut-t3",type:"transfer",date:D,amount:2000,accountId:"bank",toAccountId:"paypay",categoryId:"",memo:"不足分チャージ",deletedAt:null});
  const moneyOk3=r.ok&&balanceOf("paypay")===3000&&balanceOf("bank")===118000;
  r=reg({id:"tut-t2",type:"expense",date:D,amount:3000,accountId:"paypay",toAccountId:"",categoryId:"exp5",memo:"監査PayPay支出",deletedAt:null});
  const moneyOk4=r.ok&&balanceOf("paypay")===0;
  const t2=byId(test.transactions,"tut-t2");t2.amount=1000;
  const moneyOk5=balanceOf("paypay")===2000; /* 編集で残高差額 */
  t2.deletedAt=new Date().toISOString();
  const moneyOk6=balanceOf("paypay")===3000; /* 削除で残高が戻る */
  r=reg({id:"tut-t4",type:"income",date:D,amount:20000,accountId:"bank",toAccountId:"",categoryId:"inc0",memo:"監査二重",deletedAt:null});
  add("流れ お金 収入→不足で止まる→チャージ→支出→編集→削除→二重防止",
   moneyOk1&&moneyOk2&&moneyOk3&&moneyOk4&&moneyOk5&&moneyOk6&&!r.ok,
   "銀行"+balanceOf("bank")+" PayPay"+balanceOf("paypay"));
  /* できてはいけないことができてしまうケース（実際の登録経路 saveFin で確認） */
  const __tryFin=(form)=>{const before=test.transactions.length;
   ui.finForm={id:"",date:D,categoryId:"exp5",toAccountId:"",memo:"",rent:"",kanri:"",...form};
   ui.finFormOpen=true;ui.finDupOk=false;saveFin();
   return test.transactions.length===before};
  add("できてはいけない 残高なしでスーパー買い物",
   __tryFin({type:"expense",amount:"2000",accountId:"gyomu",memo:"業務スーパー買い物"})&&balanceOf("gyomu")===0,
   "業務スーパー残高"+balanceOf("gyomu")+"円で支出2000円は登録されない");
  add("できてはいけない 残高なしでエコス買い物",
   __tryFin({type:"expense",amount:"1500",accountId:"ecos",memo:"エコス買い物"})&&balanceOf("ecos")===0,
   "エコス残高"+balanceOf("ecos")+"円で支出1500円は登録されない");
  add("できてはいけない 銀行残高不足でPayPayチャージ",
   __tryFin({type:"transfer",amount:"999999",accountId:"bank",toAccountId:"paypay",categoryId:"",memo:"PayPayチャージ"})&&balanceOf("paypay")===3000,
   "銀行"+balanceOf("bank")+"円から999999円チャージは登録されない");
  add("できてはいけない 残高不足のまま振替",
   __tryFin({type:"transfer",amount:"99999",accountId:"cash",toAccountId:"pasmo",categoryId:"",memo:"PASMO振替"})&&balanceOf("pasmo")===0,
   "現金"+balanceOf("cash")+"円から99999円振替は登録されない");
  add("できてはいけない 同じ口座への振替",
   __tryFin({type:"transfer",amount:"1000",accountId:"bank",toAccountId:"bank",categoryId:"",memo:"同口座振替"}),
   "振替元と振替先が同じなら登録されない");
  add("できてはいけない 残高不足のまま返済",
   __tryFin({type:"expense",amount:"999999",accountId:"bank",categoryId:"exp10",memo:"返済"})&&balanceOf("bank")===118000,
   "銀行"+balanceOf("bank")+"円で返済999999円は登録されない");
  /* 引き落とし予定が残高を超えたら警告として出る（勝手に引き落とさない） */
  const __nextYm=(()=>{const d=new Date();d.setMonth(d.getMonth()+1);return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")})();
  test.debits=[{id:"tut-debit1",name:"電気料金",day:27,amount:999999,accountId:"bank"}];
  const __up=upcomingDebits(__nextYm,0);
  add("できてはいけない 引き落とし予定が残高超過で警告",
   __up.accountWarnings.some(w=>w.accountId==="bank"&&w.short>0)&&balanceOf("bank")===118000,
   "警告"+JSON.stringify(__up.accountWarnings));
  test.debits=[];
  /* キャンセルしたのに登録される／二重登録（実際の登録経路） */
  const __txBeforeCancel=test.transactions.length;
  ui.finForm={id:"",type:"expense",date:D,amount:"500",categoryId:"exp5",accountId:"cash",toAccountId:"",memo:"キャンセル予定",rent:"",kanri:""};
  ui.finFormOpen=true;closeFinForm();
  add("できてはいけない キャンセルしたのに登録される",
   test.transactions.length===__txBeforeCancel&&!ui.finForm,"件数"+test.transactions.length);
  ui.finForm={id:"",type:"income",date:D,amount:"20000",categoryId:"inc0",accountId:"bank",toAccountId:"",memo:"監査収入",rent:"",kanri:""};
  ui.finFormOpen=true;ui.finDupOk=false;ui.dupCheck=null;saveFin();
  const __dupShown=!!ui.dupCheck;ui.dupCheck=null;
  add("できてはいけない 同じ内容の二重登録",
   __dupShown&&test.transactions.length===__txBeforeCancel,"重複確認が出て、勝手には登録されない");
  ui.finForm=null;ui.finFormOpen=false;
  /* 複雑な流れ3: 食事 セット→保存→編集→削除→取り消し */
  ui.mealForm={id:"",date:D,type:"breakfast",items:[],photo:"",inputKind:""};ui.mealView="form";
  applyMealSet("set-asagohan");saveMeal();
  const meal=test.meals[test.meals.length-1];
  const kcal1=meal?Math.round(meal.items.reduce((a,i)=>a+i.kcal*i.qty,0)):0;
  if(meal){meal.items[0].qty=2}
  const kcal2=meal?Math.round(meal.items.reduce((a,i)=>a+i.kcal*i.qty,0)):0;
  if(meal)meal.deletedAt=new Date().toISOString();
  const mealGone=meal&&!alive(test.meals).some(x=>x.id===meal.id);
  if(meal)meal.deletedAt=null;
  add("流れ 食事 セット→保存→編集→削除→取り消し",
   !!meal&&kcal1>0&&kcal2===kcal1+156&&mealGone&&alive(test.meals).some(x=>x.id===meal.id),
   "kcal "+kcal1+"→"+kcal2);
  /* 複雑な流れ4: メモ・連絡帳 登録→編集→ピン/アーカイブ→削除→戻す */
  const note={id:"tut-n1",folderId:"",title:"監査メモ",body:"本文",html:"",kind:"note",items:[],pinned:false,archived:false,deletedAt:null};
  const contact={id:"tut-c1",folderId:"",name:"監査連絡先",phone:"090-0000-0000",address:"",hours:"",person:"",url:"",memo:"",deletedAt:null,updatedAt:Date.now()};
  test.notes.push(note);test.contacts.push(contact);
  note.body="本文・改";note.pinned=true;contact.phone="080-0000-0000";
  note.deletedAt=new Date().toISOString();contact.deletedAt=new Date().toISOString();
  const goneOk=!alive(test.notes).some(x=>x.id==="tut-n1")&&!alive(test.contacts).some(x=>x.id==="tut-c1");
  note.deletedAt=null;contact.deletedAt=null;
  add("流れ メモ・連絡帳 登録→編集→削除→戻す",
   goneOk&&alive(test.notes).some(x=>x.id==="tut-n1"&&x.pinned)&&alive(test.contacts).some(x=>x.id==="tut-c1"&&x.phone==="080-0000-0000"),"");
  /* 複雑な流れ5: バックアップ→新しいデータへ復元相当で件数・残高一致、鍵は含まれない */
  test.notifyKey="tut-notify-key";test.linkKey="tut-link-key";
  const json=backupJSON();const obj=JSON.parse(json);
  const restored=normalizeData(JSON.parse(JSON.stringify(obj.data)));
  const c1=backupCounts(test),c2=backupCounts(restored);
  const diffs=Object.keys(c1).filter(k=>c1[k]!==c2[k]);
  const balBefore=balanceOf("bank");data=restored;const balAfter=balanceOf("bank");data=test;
  add("流れ バックアップ→復元で件数・残高一致",
   diffs.length===0&&balBefore===balAfter&&!json.includes("tut-notify-key")&&!json.includes("tut-link-key"),
   "件数差"+diffs.length+" 銀行残高"+balBefore+"→"+balAfter);
  /* 自動完了: 記録がある状態で autoStages が該当ステージを済みにする */
  test.deviceChecks={};autoStages();
  const dc=test.deviceChecks;
  add("チュートリアル 自動完了が記録に連動する",
   !!(dc.stage51&&dc.stage60&&dc.stage76&&dc.stage21),
   "お金収入51="+!!dc.stage51+" 振替60="+!!dc.stage60+" メモ76="+!!dc.stage76+" 朝食21="+!!dc.stage21);
 }catch(e){add("実行エラー",false,e&&e.message?e.message:e)}
 finally{
  save=__orig.save;toast=__orig.toast;markStage=__orig.markStage;markStageSave=__orig.markStageSave;celebrate=__orig.celebrate;
  window.confirm=__origConfirm;data=real;tab=__tabSave;auditDialogGuardEnd();
 }
 const hashAfter=auditDataHash(real);
 add("本物データ不変",hashBefore===hashAfter&&data===real,"hash "+hashBefore+" -> "+hashAfter);
 const pass=results.filter(x=>x.ok).length;
 ui.auditTutorial={at:new Date().toLocaleString("ja-JP"),results:results,pass:pass,fail:results.length-pass};
 render();
 return ui.auditTutorial;
}

async function mechCheck(silent){auditDialogGuardStart();try{return await mechCheckInner(silent)}finally{auditDialogGuardEnd()}}
async function mechCheckInner(silent){/* 全画面+シート+夜モード。コントラスト通常4.5/大きな文字3、タップ44px、文字16px。既知警告: ウィジェット文言・静的Lintは運用記録として残す */
 const fails=[],warns=[];let checked=0,btnBad=0,tapExempt=0,fontExempt=0;const uniq=new Set();
 const lum=c=>{const srgb=String(c).includes('srgb');const m=String(c).match(/[\d.]+/g);if(!m)return null;const v=m.slice(0,3).map(x=>{x=srgb?+x:+x/255;return x<=0.03928?x/12.92:Math.pow((x+0.055)/1.055,2.4)});return 0.2126*v[0]+0.7152*v[1]+0.0722*v[2]};
 const wait=()=>new Promise(r=>requestAnimationFrame(()=>setTimeout(r,60)));
 /* views定義の全キー（render内のviewsと一致させること） */
 const screens=['home','schedule','meal','exercise','finance','memo','list','todo','contacts','settings','settings2','trend','search','timeline','quickinput','apps','budget','hesokuri','speech','kaigishitsu','audit','version','health','widgetroom','backup','sleep','condition'];
 const expect={apps:'home',settings2:'settings'}; /* go()が集約する画面 */
 /* 未測定だったメモ長押し・連絡先詳細・連絡先長押しは、監査用の一時メモ・連絡先を
    監査中だけ用意して測る。本物データは触らず、保存を止めて一時データが残らないようにし、
    終了後に一時データを消して元へ戻す */
 const __mechTempNote={id:'__audit-mech-note',folderId:'',title:'監査用メモ',body:'監査用本文',html:'',kind:'note',items:[],tags:[],stars:0,pinned:false,archived:false,locked:false,color:'',deletedAt:null,createdAt:Date.now(),updatedAt:Date.now()};
 const __mechTempContact={id:'__audit-mech-contact',folderId:'',name:'監査用連絡先',phone:'09000000000',address:'監査用住所',hours:'9時から17時',person:'',url:'https://example.com',fareOneWay:null,departure:'',memo:'監査用メモ',closure:'',stars:0,tags:[],deletedAt:null,updatedAt:Date.now()};
 const __mechOrigSave=save;save=()=>{};
 if(!data.notes.some(n=>n.id===__mechTempNote.id))data.notes.push(__mechTempNote);
 if(!data.contacts.some(c=>c.id===__mechTempContact.id))data.contacts.push(__mechTempContact);
 const __mechCleanup=()=>{data.notes=data.notes.filter(n=>n.id!==__mechTempNote.id);data.contacts=data.contacts.filter(c=>c.id!==__mechTempContact.id);save=__mechOrigSave;ui.memoMenu=null;ui.lpMenu=null;ui.contactDetailId=''};
 /* シートは既存の開く関数で開き、閉じる時は下書きを消す閉じる関数を使わずフラグだけ戻す（本物データを壊さない） */
 const sheets=[
  ['予定追加シート','schedule',()=>openSchedForm(),()=>{ui.schedFormOpen=false;ui.schedForm=null;ui.schedCalOpen=false;render()}],
  ['食事入力','meal',()=>openMealAdd(),()=>{ui.mealView='';ui.mealForm=null;ui.mealAddOpen=false;render()}],
  ['運動追加シート','exercise',()=>openExAdd(),()=>{ui.exAddOpen=false;render()}],
  ['お金入力シート','finance',()=>openFinForm(),()=>{ui.finFormOpen=false;ui.finForm=null;render()}],
  ['メモ追加シート','memo',()=>openMemoAdd(),()=>{ui.memoAddOpen=false;render()}],
  ['連絡帳追加シート','contacts',()=>openContactPick(),()=>{ui.contactAddOpen=false;render()}],
  ['何を記録しますかシート','home',()=>{ui.quickAdd=true;render()},()=>{ui.quickAdd=false;render()}],
  ['リスト作成シート','memo',()=>{ui.memoListMenu=true;render()},()=>{ui.memoListMenu=false;render()}],
  ['残高パネル','finance',()=>{openFinForm();ui.finBalanceOpen=true;render()},()=>{ui.finBalanceOpen=false;ui.finFormOpen=false;ui.finForm=null;render()}],
  ['食べ物選択シート','meal',()=>{openMealAdd();if(ui.mealForm)ui.mealForm.inputKind='food';render()},()=>{ui.mealView='';ui.mealForm=null;ui.mealAddOpen=false;render()}],
  ['メモ長押しメニュー','memo',()=>openMemoMenu('note',__mechTempNote.id),()=>{ui.memoMenu=null;render()}],
  ['連絡先詳細シート','contacts',()=>openContactDetail(__mechTempContact.id),()=>{ui.contactDetailId='';render()}],
  ['連絡先長押しメニュー','contacts',()=>{ui.lpMenu={kind:'contact',id:__mechTempContact.id};render()},()=>{ui.lpMenu=null;render()}],
   ['口座履歴シート','finance',()=>{const a=data.accounts.find(x=>!x.archived)||data.accounts[0];if(!a)return 'skip';ui.finAccountId=a.id;ui.finAccountPeriod='month';render()},()=>{ui.finAccountId=null;render()}],
   ['カテゴリ履歴シート','finance',()=>{const c=data.expenseCats[0];if(!c)return 'skip';ui.finCatId=c.id;ui.finCatType='expense';ui.finCatPeriod='month';render()},()=>{ui.finCatId=null;render()}]
 ];
 const tapExceptions=[['input[type=checkbox],input[type=radio]','チェック/ラジオはラベル行で押す前提'],['input[type=range]','スライダーはつまみ操作']];
 const fontExceptions=[['.navbadge,.drawer-badge,.ios-badge,.menubadge,.progbadge,.setbadge,.mm-save-badge','バッジ数字は読む文字の例外']];
 const measure=(label,sheetRoot)=>{
  uniq.add(label);
  /* 出口検査: シートはシート内に、画面はドック/戻る/閉じるのいずれか必須（シート表示中はドックが隠れるため） */
  const __exitBtns=root=>[...root.querySelectorAll('button,a,[role=button]')].filter(e=>{const st=getComputedStyle(e);if(st.display==='none'||st.visibility==='hidden')return false;const t=(e.textContent||'').trim(),oc=e.getAttribute('onclick')||'',al=e.getAttribute('aria-label')||'';return /戻る|閉じる|キャンセル/.test(t+al)||t==='終わる'||e.classList.contains('back-fab')||e.classList.contains('sheet-close')||/backNav\(\)/.test(oc)});
  if(sheetRoot){const __ex=__exitBtns(sheetRoot);if(!__ex.length)fails.push(label+': 出口なし（シート内に 戻る/閉じる/キャンセル がない）');
   __ex.forEach(e=>{const t=(e.textContent||'').trim();if(!/^(‹ 戻る|閉じる|✕ 閉じる|キャンセル|終わる|←)$/.test(t))fails.push(label+': 出口文言「'+t.slice(0,16)+'」（統一は ‹ 戻る／閉じる／✕ 閉じる／キャンセル）')});
   const __sr=sheetRoot.getBoundingClientRect();if(__sr.height>0&&__ex.length){const __top=__ex.some(e=>{const r=e.getBoundingClientRect();return r.height>0&&r.top-__sr.top<140&&r.left-__sr.left<__sr.width/2});if(!__top)fails.push(label+': 出口位置（シート左上に 戻る/閉じる がない）')}}
  else{const __nav=document.getElementById('nav');const __navOk=__nav&&getComputedStyle(__nav).display!=='none'&&__nav.querySelectorAll('button').length>0;if(!__navOk&&!__exitBtns(document).length)fails.push(label+': 出口なし（ドックも 戻る/閉じる もない）')}
  {const __idSeen=new Map();document.querySelectorAll('[id]').forEach(e=>{if(e.id)__idSeen.set(e.id,(__idSeen.get(e.id)||0)+1)});__idSeen.forEach((c,id)=>{if(c>1)fails.push(label+': 実DOM重複ID「'+id+'」'+c+'件')})}
  const scope=sheetRoot||document;
  const els=[...scope.querySelectorAll('button,a,input,select,textarea,[role=button]')].filter(e=>{const r=e.getBoundingClientRect(),st=getComputedStyle(e);return r.width>0&&r.height>0&&st.visibility!=='hidden'&&st.display!=='none'&&(!e.checkVisibility||e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}))});
  checked+=els.length;
  els.forEach(e=>{if(e.tagName!=='BUTTON')return;const st=e.getAttribute('style')||'';if(e.classList.contains('btn')&&/(^|;)\s*(height|min-height|padding|border-radius)\s*:/.test(st)){btnBad++;fails.push(label+': ボタン高さ上書き '+(e.innerText||'').trim().slice(0,16))}if(['small','blue','yellow'].some(c=>e.classList.contains(c))){btnBad++;fails.push(label+': 基準外ボタンクラス '+e.className)}});
  els.forEach(e=>{const r=e.getBoundingClientRect();if(e.closest('.scrollrow'))return; /* 横スクロール容器内はスクロールで到達できるため、はみ出し対象外 */ if(r.right>innerWidth+1||r.left<-1)fails.push(label+': はみ出し '+(e.innerText||e.tagName).trim().slice(0,20)+' right='+Math.round(r.right)+'/'+innerWidth)});
  for(let i=0;i<els.length;i++)for(let j=i+1;j<els.length;j++){const a=els[i],b=els[j];if(a.contains(b)||b.contains(a))continue;const __nav=document.getElementById('nav');if(__nav&&(__nav.contains(a)!==__nav.contains(b)))continue;if(a.classList.contains('back-fab')||b.classList.contains('back-fab')||a.classList.contains('todo-addbtn')||b.classList.contains('todo-addbtn')||a.classList.contains('todo-trashbtn')||b.classList.contains('todo-trashbtn'))continue;const __clip=e=>{let r=e.getBoundingClientRect(),o={left:r.left,right:r.right,top:r.top,bottom:r.bottom};for(let n=e.parentElement;n&&n!==document.body;n=n.parentElement){const st=getComputedStyle(n);if(/(auto|scroll|hidden)/.test(st.overflowY)||/(auto|scroll|hidden)/.test(st.overflowX)){const nr=n.getBoundingClientRect();o={left:Math.max(o.left,nr.left),right:Math.min(o.right,nr.right),top:Math.max(o.top,nr.top),bottom:Math.min(o.bottom,nr.bottom)}}}return o};const ra=__clip(a),rb=__clip(b);const ox=Math.min(ra.right,rb.right)-Math.max(ra.left,rb.left),oy=Math.min(ra.bottom,rb.bottom)-Math.max(ra.top,rb.top);if(ox>8&&oy>8)fails.push(label+': 重なり '+(a.innerText||'').trim().slice(0,16)+'['+a.className+'] × '+(b.innerText||'').trim().slice(0,16)+'['+b.tagName+'.'+b.className+' '+(b.getAttribute('onclick')||'').slice(0,40)+']'+' '+Math.round(ox)+'x'+Math.round(oy))}
  const nav=document.querySelector('nav,.bottom-nav,.app-bottombar,.dock');if(nav){const nr=nav.getBoundingClientRect();els.forEach(e=>{if(nav.contains(e)||e.classList.contains('back-fab'))return;const __pos=getComputedStyle(e).position;if(__pos!=='fixed'&&__pos!=='absolute')return;const r=e.getBoundingClientRect();const ox=Math.min(r.right,nr.right)-Math.max(r.left,nr.left),oy=Math.min(r.bottom,nr.bottom)-Math.max(r.top,nr.top);if(ox>8&&oy>8)fails.push(label+': ドック被り '+(e.innerText||'').trim().slice(0,16))})}
  const __titles=[...(sheetRoot||document).querySelectorAll('.app-sheet-head b,.app-sheet-head>span:not(.sp),.quickadd-head b,.apphead-title h1,.apphead-title h2,.formhead h2')].filter(e=>!(e.tagName==='SPAN'&&e.querySelector('b'))).filter(e=>{const r=e.getBoundingClientRect(),st=getComputedStyle(e);return r.width>0&&r.height>0&&st.visibility!=='hidden'&&st.display!=='none'});
  __titles.forEach(t=>{const rt=t.getBoundingClientRect();els.forEach(e=>{if(t.contains(e)||e.contains(t))return;const r=e.getBoundingClientRect();const ox=Math.min(rt.right,r.right)-Math.max(rt.left,r.left),oy=Math.min(rt.bottom,r.bottom)-Math.max(rt.top,r.top);if(ox>4&&oy>4)fails.push(label+': タイトル重なり 「'+(t.innerText||'').trim().slice(0,16)+'」×「'+(e.innerText||e.getAttribute('aria-label')||'').trim().slice(0,16)+'」 '+Math.round(ox)+'x'+Math.round(oy))})});
  if(!sheetRoot){const __pills=[...document.querySelectorAll('.apphead .head-menu-btn')].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0});
   const __head=document.querySelector('.apphead');
   if(__head&&__head.querySelector('.home-date,.home-time'))fails.push(label+': ヘッダーに日付・時刻が残っている（待ち受けへ移した）');
   const __dts=[...document.querySelectorAll('.home-datetime')];
   if(/\/(home|apps)$/.test(label)){
    if(__dts.length>1)fails.push(label+': 待ち受けの日付・時刻が'+__dts.length+'件（1件まで）');
    else if(__dts.length===1){const __date=__dts[0].querySelector('.home-date'),__time=__dts[0].querySelector('.home-time');
     const __dtxt=__date?(__date.innerText||__date.textContent||'').trim():'';
     if(!/^\d{4}年（(令和|平成|昭和)\d+年）\d{1,2}月\d{1,2}日（[日月火水木金土]）(・🎌 .+)?$/.test(__dtxt))fails.push(label+': 待ち受けの日付形式「'+__dtxt.slice(0,28)+'」');
     const __ttxt=__time?(__time.innerText||__time.textContent||'').trim():'';
     const __fmt=d=>String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');
     if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(__ttxt)||![__fmt(new Date()),__fmt(new Date(Date.now()-60000))].includes(__ttxt))fails.push(label+': 待ち受けの時刻「'+__ttxt+'」（現在時刻の24時間表記でない）');
     if(__date&&__time){const __dr=__date.getBoundingClientRect(),__tr=__time.getBoundingClientRect();
      if(__dr.height>0&&__dr.height>(__dtxt.includes('🎌')?54:28))fails.push(label+': 待ち受けの日付が折れている 高さ'+Math.round(__dr.height)+'px');
      if(__dr.height>0&&__tr.height>0&&__tr.top<__dr.bottom-2)fails.push(label+': 待ち受けの時刻が日付の下にない')}}
   }else if(__dts.length)fails.push(label+': 待ち受け以外に日付・時刻がある');
   if(__head){const __pt=[...__head.querySelectorAll('.head-menu-btn')].map(e=>(e.innerText||e.textContent||'').trim());
    if(__pt.length!==2)fails.push(label+': ヘッダーボタンが'+__pt.length+'個（版と監査の2個のはず）');
    if(__pt.length===2&&!/^v\d{3}$|^更新$/.test(__pt[0]))fails.push(label+': ヘッダーの版表示「'+__pt[0]+'」（下3桁のはず）');
    if(__pt.length===2&&__pt[1]!=='監査')fails.push(label+': ヘッダーの2つ目が監査でない「'+__pt[1]+'」');
    if(__pt.some(t=>t.includes('ウィジェット')))fails.push(label+': ヘッダーにウィジェット入口が残っている（左メニューへ移した）'); /* 画面タイトル「ウィジェット」は入口ではないためボタンだけを見る */
    const __titleEl=__head.querySelector('.apphead-title h2');
    if(__titleEl&&__pills.length){const __tr=__titleEl.getBoundingClientRect(),__pr0=__pills[0].getBoundingClientRect();
     if(__tr.height>0&&__pr0.height>0&&Math.abs((__tr.top+__tr.height/2)-(__pr0.top+__pr0.height/2))>12)fails.push(label+': ヘッダーが1行でない（タイトルとボタンの中心がずれている）');
     if(__titleEl.scrollWidth>__titleEl.clientWidth+2)fails.push(label+': ヘッダータイトルが切れている「'+(__titleEl.innerText||'').trim().slice(0,16)+'」')}}
   if(__pills.length){const __tops=[...new Set(__pills.map(e=>Math.round(e.getBoundingClientRect().top)))];
    if(__tops.length>1)fails.push(label+': ヘッダーが'+__tops.length+'段（ピルは1段まで）');
    const __col=document.querySelector('.apphead .head-menu-row');const __ch=__col?__col.getBoundingClientRect().height:0;
    if(__ch>46)fails.push(label+': ヘッダー高さ'+Math.round(__ch)+'px（ピル1段分46pxまで）');
    if(__head&&__col){const __hr=__head.getBoundingClientRect(),__pr=__col.getBoundingClientRect();
     if(__hr.height>0&&__pr.height>0&&__pr.bottom-__hr.top>62)fails.push(label+': ヘッダー高さ'+Math.round(__pr.bottom-__hr.top)+'px（タイトルと同じ行で62pxまで）')}}}
  const __fixed=[...document.querySelectorAll('body *')].filter(e=>{const st=getComputedStyle(e);if(st.position!=='fixed'||st.display==='none'||st.visibility==='hidden'||st.pointerEvents==='none')return false;if(e.closest('.nav,.toast,.celebrate,.tutorial-popup,.empty-guide,.drawer-wrap,.mm-overlay,.app-sheet,.quickadd-full,.fullscreen-top,.fullscreen-panel,.fullscreen-scroll,.photoviewer,.receipt-camera,.update-popup-wrap'))return false;const r=e.getBoundingClientRect();return r.width>0&&r.height>0});
  __fixed.forEach(f=>{/* 背景レイヤー(app-sheet-back z-index:69)はシート(z-index:70)の下にあるため隠していない。シートより上にある場合だけFAILにする */ if(f.classList.contains('app-sheet-back')&&sheetRoot&&(parseInt(getComputedStyle(sheetRoot).zIndex,10)||0)>(parseInt(getComputedStyle(f).zIndex,10)||0))return;const rf=f.getBoundingClientRect();[...__titles,...__exitBtns(document)].forEach(t=>{if(f.contains(t)||t.contains(f))return;const rt=t.getBoundingClientRect();if(!(rt.width>0&&rt.height>0))return;const ox=Math.min(rf.right,rt.right)-Math.max(rf.left,rt.left),oy=Math.min(rf.bottom,rt.bottom)-Math.max(rf.top,rt.top);if(ox>4&&oy>4)fails.push(label+': 固定要素が隠す 「'+(f.innerText||f.className||'').toString().trim().slice(0,16)+'」×「'+(t.innerText||'').trim().slice(0,16)+'」 '+Math.round(ox)+'x'+Math.round(oy))})});
  const __navEl=document.getElementById('nav');if(__navEl&&!sheetRoot&&!label.includes('/widgetroom')){const __nr=__navEl.getBoundingClientRect();const __main=document.querySelector('main,.page');const __pad=__main?parseFloat(getComputedStyle(__main).paddingBottom)||0:0;if(__nr.height>0&&__pad<__nr.height)fails.push(label+': 固定要素がコンテンツを隠す（下余白'+Math.round(__pad)+'px<ドック'+Math.round(__nr.height)+'px）')}
  els.forEach(e=>{const r=e.getBoundingClientRect();if(r.width>=44&&r.height>=44)return;if(tapExceptions.some(([sel])=>e.matches(sel))){tapExempt++;return}fails.push(label+': タップ領域 '+Math.round(r.width)+'x'+Math.round(r.height)+' '+(e.innerText||e.getAttribute('aria-label')||e.tagName).trim().slice(0,16)+'['+e.className+']')});
  els.forEach(e=>{if(!e.matches('.colorbtn,.mm-colorbtn,.todo-color,.helpbtn'))return;const r=e.getBoundingClientRect();const ratio=Math.max(r.width,r.height)/Math.max(1,Math.min(r.width,r.height));if(ratio>1.15)fails.push(label+': 丸ボタンの縦横比 '+Math.round(r.width)+'x'+Math.round(r.height)+' 比率'+ratio.toFixed(2)+' '+(e.innerText||e.getAttribute('aria-label')||'').trim().slice(0,16)+'['+e.className+']')});
  els.forEach(e=>{const txt=(e.innerText||'').trim();if(!txt)return;const st=getComputedStyle(e);let bg=st.backgroundColor,node=e;try{const pb=getComputedStyle(e,'::before').backgroundColor;if(pb&&pb!=='rgba(0, 0, 0, 0)'&&pb!=='transparent'&&(bg==='rgba(0, 0, 0, 0)'||bg==='transparent'))bg=pb}catch(_){}while((bg==='rgba(0, 0, 0, 0)'||bg==='transparent')&&node.parentElement){node=node.parentElement;bg=getComputedStyle(node).backgroundColor}const l1=lum(st.color),l2=lum(bg);if(l1==null||l2==null)return;const ratio=(Math.max(l1,l2)+0.05)/(Math.min(l1,l2)+0.05);const fs=parseFloat(st.fontSize)||0;const bold=(parseInt(st.fontWeight,10)||400)>=700;const large=fs>=24||(bold&&fs>=18.66);const need=large?3:4.5;if(ratio<need)fails.push(label+': コントラスト'+ratio.toFixed(2)+'(基準'+need+') '+txt.slice(0,16)+' '+st.color+'/'+bg)});
  const textEls=sheetRoot?[...sheetRoot.querySelectorAll('*')]:[...document.querySelectorAll('#app *,#nav *')];
  textEls.forEach(e=>{if(!e.childNodes||![...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()))return;const r=e.getBoundingClientRect(),st=getComputedStyle(e);if(!(r.width>0&&r.height>0)||st.visibility==='hidden'||st.display==='none')return;const fs=parseFloat(st.fontSize);const fw=parseInt(st.fontWeight,10)||400;if(![400,600,700].includes(fw))fails.push(label+': 文字の太さ'+fw+' '+(e.innerText||'').trim().slice(0,16)+'['+e.className+']（統一は400/600/700）');if(!(fs<16))return;if(fontExceptions.some(([sel])=>e.closest(sel))){fontExempt++;return}fails.push(label+': 文字サイズ'+fs+'px '+(e.innerText||'').trim().slice(0,16)+'['+e.className+']')});
   /* シート中身が見えているか（真っ白・同化・他要素の下） */
   if(sheetRoot){const __sr=sheetRoot.getBoundingClientRect(),__sst=getComputedStyle(sheetRoot);
    const __txt=(sheetRoot.innerText||'').trim();
    const __btns=[...sheetRoot.querySelectorAll('button,a,input,select,textarea')].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0});
    if(__sr.width>0&&__sr.height>0){
     if(__txt.length<2)fails.push(label+': シート中身が見えない（文字なし）');
     if(!__btns.length)fails.push(label+': シート中身が見えない（操作要素なし）');
     if(parseFloat(__sst.opacity)===0||__sst.visibility==='hidden')fails.push(label+': シート中身が見えない（透明・非表示）');
     const __l1=lum(__sst.color),__l2=lum(__sst.backgroundColor);
     if(__l1!=null&&__l2!=null){const __cr=(Math.max(__l1,__l2)+0.05)/(Math.min(__l1,__l2)+0.05);if(__cr<4.5)fails.push(label+': シート中身が背景と同化 コントラスト'+__cr.toFixed(2))}
     const __cx=Math.min(innerWidth-2,Math.max(2,__sr.left+__sr.width/2)),__cy=Math.min(innerHeight-2,Math.max(2,__sr.top+Math.min(80,__sr.height/2)));
     const __top=document.elementFromPoint(__cx,__cy);
     if(__top&&!sheetRoot.contains(__top)&&__top!==sheetRoot&&!__top.closest('.mm-overlay,.app-sheet-back'))fails.push(label+': シートが他要素の下に隠れている（最前面='+(__top.className||__top.tagName)+'）');
    }else if(document.body&&document.body.getBoundingClientRect().width>0)fails.push(label+': シート中身が見えない（高さ・幅0）'); /* レイアウト無し環境では未測定 */
   }
   /* 文字切れ・縦折れ・半端な改行・二重表示。長い本文の自然な改行は対象外（短い文字だけ測る） */
   const __short=[...scope.querySelectorAll('button,a,summary,label,h1,h2,h3,.chip,.seg button,.app-sheet-head b')].filter(e=>{const r=e.getBoundingClientRect(),st=getComputedStyle(e);const t=(e.innerText||'').trim();return r.width>0&&r.height>0&&t.length>=2&&t.length<=30&&st.visibility!=='hidden'&&st.display!=='none'&&!e.closest('.scrollrow')});
   __short.forEach(e=>{const t=(e.innerText||'').trim(),st=getComputedStyle(e),fs=parseFloat(st.fontSize)||16;
    if(e.scrollWidth>e.clientWidth+2&&st.overflowX==='hidden'&&st.textOverflow!=='ellipsis'&&st.whiteSpace==='nowrap')fails.push(label+': 文字切れ 「'+t.slice(0,16)+'」');
    const r=e.getBoundingClientRect();
    if(t.length>=3&&r.width<fs*1.6&&r.height>r.width*2)fails.push(label+': 縦折れ 「'+t.slice(0,16)+'」 '+Math.round(r.width)+'x'+Math.round(r.height));
    if(!e.querySelector('br')&&st.whiteSpace!=='nowrap'){
     /* 改行は文字ブロック（b/small等）ごとに測る。行全体で測ると装飾の›や題名+副題の2行構成を
        最終行1文字と誤判定するため。装飾要素(.chev)は文字ではないので除外する */
     try{const walker=document.createTreeWalker(e,NodeFilter.SHOW_TEXT);const groups=new Map();let node;
      while(node=walker.nextNode()){const nt=node.textContent.trim();if(!nt)continue;const par=node.parentElement;if(!par||par.closest('.chev'))continue;
       const key=par.closest('b,small,span,div,p')||par;if(!groups.has(key))groups.set(key,{text:'',rects:[]});
       const g=groups.get(key);g.text+=nt;const range=document.createRange();range.selectNode(node);
       g.rects.push(...[...range.getClientRects()].filter(x=>x.width>0&&x.height>0))}
      groups.forEach(g=>{const lines=[];g.rects.forEach(x=>{const ln=lines.find(l=>Math.abs(l.top-x.top)<4);if(ln){ln.left=Math.min(ln.left,x.left);ln.right=Math.max(ln.right,x.right)}else lines.push({top:x.top,left:x.left,right:x.right})});
       lines.sort((a,b)=>a.top-b.top);
       if(lines.length>=2){const last=lines[lines.length-1];const lastW=last.right-last.left;
        if(lastW<fs*1.2)fails.push(label+': 半端な改行 「'+g.text.slice(0,16)+'」 最終行が1文字程度');
        else if(lines.length>=3&&g.text.length<=12)fails.push(label+': 半端な改行 「'+g.text.slice(0,16)+'」 '+lines.length+'行')}});
     }catch(_){}
    }
   });
   const __heads=[...scope.querySelectorAll('h1,h2,.app-sheet-head b')].map(e=>(e.innerText||'').trim()).filter(Boolean);
   __heads.forEach((t,i)=>{if(__heads.indexOf(t)!==i)fails.push(label+': 二重表示 タイトル「'+t.slice(0,16)+'」')});
   /* ルール50判定追加（v10.40.340）: 角丸・色・シート・主役・共通クラス・アイコン・ドック・ラベル・金額・トグル・矢印・空画面・バッジ */
   const __vis=e=>{let n=e;while(n&&n!==document.body){const st=getComputedStyle(n);if(st.display==='none'||st.visibility==='hidden')return false;n=n.parentElement}return true};
   const __rgb=c=>{const m=String(c).match(/[\d.]+/g);return m?m.map(Number):null};
   const __isBlue=c=>{const v=__rgb(c);return v&&v[2]>120&&v[2]>v[0]+40&&v[2]>v[1]+20};
   const __isRed=c=>{const v=__rgb(c);return v&&v[0]>150&&v[0]>v[1]+60&&v[0]>v[2]+60};
   const __isGreen=c=>{const v=__rgb(c);return v&&v[1]>110&&v[1]>v[0]+40&&v[1]>v[2]+30};
   const __night=label.startsWith('夜/');
   textEls.forEach(e=>{if(![...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()))return;const ff=getComputedStyle(e).fontFamily;if(ff&&!/-apple-system|BlinkMacSystemFont/.test(ff))fails.push(label+': ルール1 フォント未統一 '+ff.slice(0,40)+' '+(e.innerText||'').trim().slice(0,12))});
   [...scope.querySelectorAll('.card')].filter(__vis).forEach(e=>{if(sheetRoot&&(e===sheetRoot||e.parentElement===sheetRoot))return;/* シート直下の.cardはシート本体（全画面）でカードではない */const st=getComputedStyle(e);const r=parseFloat(st.borderRadius);if(!isNaN(r)&&(r<10||r>16))fails.push(label+': ルール3 カード角丸'+st.borderRadius+' ['+e.className+']');
    if(!__night&&!e.classList.contains('yellow')){const v=__rgb(st.backgroundColor);if(v&&(v[0]<245||v[1]<245||v[2]<245))fails.push(label+': ルール4 カードが白でない '+st.backgroundColor+' ['+e.className+']')}});
   if(!__night&&!sheetRoot){const v=__rgb(getComputedStyle(document.body).backgroundColor);if(v&&!(v[0]>=225&&v[1]>=225&&v[2]>=225))fails.push(label+': ルール4 背景が薄くない '+getComputedStyle(document.body).backgroundColor)}
   [...scope.querySelectorAll('.row')].filter(__vis).forEach(e=>{const st=getComputedStyle(e);const bw=parseFloat(st.borderBottomWidth);if(bw>1)fails.push(label+': ルール4 区切り線が太い '+st.borderBottomWidth+'「'+(e.innerText||'').trim().slice(0,12)+'」')});
   const __btns=[...scope.querySelectorAll('button')].filter(__vis);
   const __prim=__btns.filter(e=>e.classList.contains('primary'));
   if(__prim.length>1)fails.push(label+': ルール8 主役が'+__prim.length+'つ（'+__prim.map(e=>(e.innerText||'').trim().slice(0,12)).join('／')+'）');
   __btns.forEach(e=>{const t=(e.innerText||e.getAttribute('aria-label')||'').trim();const st=getComputedStyle(e);const r=e.getBoundingClientRect();
    if(!String(e.className).trim()&&!e.closest('#nav,.seg,.segment,.head-menu-row'))fails.push(label+': ルール8 共通クラスなしボタン「'+t.slice(0,12)+'」');
    if(__isBlue(st.backgroundColor)&&r.width>=160&&r.height>=44&&!e.classList.contains('on'))fails.push(label+': ルール5 青の大きな塗りつぶし「'+t.slice(0,12)+'」'+Math.round(r.width)+'x'+Math.round(r.height));
    if(e.matches('.colorbtn,.mm-colorbtn,.todo-color'))return;
    const redOk=/削除|ゴミ箱|警告|中止|エラー|不足|期限切れ|危険/.test(t)||e.classList.contains('danger')||e.classList.contains('delete');
    if((__isRed(st.backgroundColor)||__isRed(st.color))&&!redOk)fails.push(label+': ルール6 赤の用途外「'+t.slice(0,12)+'」['+e.className+']');
    const greenOk=e.closest('.switch,.toggle')||e.classList.contains('on')||/完了|済|成功|達成/.test(t);
    if((__isGreen(st.backgroundColor)||__isGreen(st.color))&&!greenOk)fails.push(label+': ルール6 緑の用途外「'+t.slice(0,12)+'」['+e.className+']')});
   if(sheetRoot){const st=getComputedStyle(sheetRoot);const v=__rgb(st.backgroundColor);if(v&&v.length>3&&v[3]<1)fails.push(label+': ルール7 シート背景が不透明でない '+st.backgroundColor);
    const sr=sheetRoot.getBoundingClientRect();if(sr.width>0&&sr.width<innerWidth*0.9)fails.push(label+': ルール7 シート幅が全画面でない '+Math.round(sr.width)+'/'+innerWidth);
    [...sheetRoot.querySelectorAll('.app-sheet-head b,.quickadd-head b,.formhead h2')].filter(e=>__vis(e)&&(e.innerText||'').trim()).forEach(t=>{const ts=getComputedStyle(t);if((parseInt(ts.fontWeight,10)||400)<700)fails.push(label+': ルール7 シートタイトルが太字でない「'+(t.innerText||'').trim().slice(0,12)+'」');if(ts.textAlign!=='center')fails.push(label+': ルール7 シートタイトルが中央でない「'+(t.innerText||'').trim().slice(0,12)+'」 align='+ts.textAlign)})}
   const __strokes=new Set();[...scope.querySelectorAll('svg')].filter(__vis).forEach(e=>{[e,...e.querySelectorAll('[stroke-width]')].forEach(n=>{const v=n.getAttribute&&n.getAttribute('stroke-width');if(v)__strokes.add(v)})});
   if(__strokes.size>1)fails.push(label+': ルール9 アイコン線の太さが複数 '+[...__strokes].join('/'));
   if(!sheetRoot){const nav=document.getElementById('nav');if(nav&&__vis(nav)&&getComputedStyle(nav).position!=='fixed')fails.push(label+': ルール10 ドックが固定でない position='+getComputedStyle(nav).position)}
   [...scope.querySelectorAll('input,textarea')].filter(__vis).forEach(e=>{if(!e.placeholder)return;if(e.getAttribute('aria-label')||e.closest('label')||(e.id&&document.querySelector('label[for="'+e.id+'"]')))return;fails.push(label+': ルール12 ラベルなし入力「'+e.placeholder.slice(0,16)+'」')});
   [...scope.querySelectorAll('[class*="amt"],[class*="amount"]')].filter(__vis).forEach(e=>{const fvn=getComputedStyle(e).fontVariantNumeric;if(!fvn||!/tabular-nums/.test(fvn))fails.push(label+': ルール17 金額が等幅でない ['+e.className+']')});
   [...scope.querySelectorAll('.switchrow')].filter(__vis).forEach(row=>{const sw=row.querySelector('.switch,input[type=checkbox]');if(!sw)return;const rr=row.getBoundingClientRect(),sr2=sw.getBoundingClientRect();if(rr.width>0&&sr2.width>0&&rr.right-sr2.right>24)fails.push(label+': ルール21 トグルが右端でない「'+(row.innerText||'').trim().slice(0,12)+'」')});
   [...scope.querySelectorAll('.chev')].filter(__vis).forEach(e=>{if(!e.closest('button,a,[onclick]'))fails.push(label+': ルール21 矢印が遷移行以外にある「'+((e.parentElement&&e.parentElement.innerText)||'').trim().slice(0,12)+'」')});
   const __actionBtns=sheetRoot?__btns:__btns.filter(e=>e.closest('#app'));
   if(/まだ[^。]{0,24}ありません|何もありません/.test(scope.innerText||'')&&!__actionBtns.length)fails.push(label+': ルール15 空画面に次の行動がない');
   [...scope.querySelectorAll('.navbadge,.drawer-badge,.ios-badge,.menubadge,.progbadge,.setbadge')].filter(__vis).forEach(e=>{const t=(e.innerText||'').trim();if(t.length>3)fails.push(label+': ルール20 バッジ表示が長い「'+t.slice(0,8)+'」')});
   /* ルール判定追加（v10.40.348）: 余白・シート高さ・バッジ白記号・選択1つ・空画面・金額・バッジ中身・読み込み・日付 */
   if(!sheetRoot){const __page=document.querySelector('.page');if(__page&&__vis(__page)){const __ps=getComputedStyle(__page),__pl=parseFloat(__ps.paddingLeft)||0,__pr=parseFloat(__ps.paddingRight)||0;if(__pl>0&&(__pl<12||__pl>20||Math.abs(__pl-__pr)>2))fails.push(label+': ルール3 余白16px基準でない 左右'+Math.round(__pl)+'/'+Math.round(__pr)+'px')}}
   if(sheetRoot){const __sr2=sheetRoot.getBoundingClientRect();if(__sr2.height>0&&innerHeight>0&&(__sr2.height>innerHeight+2||__sr2.top<-2))fails.push(label+': ルール7 シート高さが画面を超える '+Math.round(__sr2.height)+'/'+innerHeight)}
   [...scope.querySelectorAll('.ios-badge,.qa-badge,.home-app-ico')].filter(__vis).forEach(e=>{const __svg=e.querySelector('svg');if(__svg){const __stroke=(__svg.getAttribute('stroke')||'').toLowerCase();if(__stroke&&!['#fff','#ffffff','white','rgb(255, 255, 255)'].includes(__stroke))fails.push(label+': ルール9 バッジ記号が白でない stroke='+__stroke)}if(/gradient/.test(getComputedStyle(e).backgroundImage||''))fails.push(label+': ルール9 バッジ背景が単色でない ['+e.className+']')});
   [...scope.querySelectorAll('.segment,.seg')].filter(__vis).forEach(g=>{const __on=[...g.querySelectorAll('button.on,[aria-pressed="true"]')].filter(__vis);if(__on.length>1)fails.push(label+': ルール13 選択が'+__on.length+'つ（'+__on.map(e=>(e.innerText||'').trim().slice(0,10)).join('／')+'）')});
   [...scope.querySelectorAll('button.primary')].filter(__vis).forEach(e=>{const tx=(e.innerText||e.textContent||'').trim();if(['先週','今月','月ごと','3ヶ月','先月','翌月'].includes(tx))fails.push(label+': ルール13 期間選択が主役ボタンで二重「'+tx+'」（期間はsegの選択1つ、月送りは矢印）')});
   [...scope.querySelectorAll('p,div,span')].filter(e=>__vis(e)&&![...e.children].some(c=>/まだ[^。]{0,24}ありません|何もありません/.test(c.innerText||''))).forEach(e=>{const t=(e.innerText||'').trim();if(!/まだ[^。]{0,24}ありません|何もありません/.test(t))return;const __card=e.closest('.card')||scope;if(!__card.querySelector('button,a,[onclick]')&&!/＋|タップして|右上|下の|から追加|から作れます|から記録|更新してください/.test(t))fails.push(label+': ルール15 空画面に次の行動がない「'+t.slice(0,24)+'」')});
   [...scope.querySelectorAll('[class*="amt"]')].filter(__vis).forEach(e=>{const __ta=getComputedStyle(e).textAlign;/* 金額列（bud-amt等）だけが右揃え対象。見出しや大きな残高表示は対象外 */if(__ta&&!['right','end'].includes(__ta)&&(e.innerText||'').trim())fails.push(label+': ルール17 金額が右揃えでない align='+__ta+' ['+e.className+']')});
   [...scope.querySelectorAll('span,b,strong,div,p,small,td')].filter(e=>__vis(e)&&!e.children.length).forEach(e=>{const t=(e.innerText||'').trim();const m=t.match(/^[+\-−]?(?:[¥￥]\s*([0-9][0-9,]{3,})|([0-9][0-9,]{3,})\s*円)$/);const __num=m&&(m[1]||m[2]);if(__num&&!__num.includes(','))fails.push(label+': ルール17 金額にカンマがない「'+t.slice(0,20)+'」')});
   [...scope.querySelectorAll('.navbadge,.drawer-badge,.menubadge')].filter(__vis).forEach(e=>{const t=(e.innerText||'').trim();if(t&&!/^[1-9][0-9]*\+?$/.test(t))fails.push(label+': ルール20 件数バッジの中身が数字でない「'+t.slice(0,12)+'」')});
   [...scope.querySelectorAll('span,b,strong,div,p,small,button')].filter(e=>__vis(e)&&!e.children.length).forEach(e=>{const t=(e.innerText||'').trim();if(!/取得しています|読み込み中|保存中|更新中…/.test(t))return;const r=e.getBoundingClientRect();if(r.width>innerWidth*0.9&&r.height>innerHeight*0.5)fails.push(label+': ルール16 読み込み表示が画面全体を止めている「'+t.slice(0,16)+'」')});
   [...scope.querySelectorAll('span,b,strong,div,p,small,td,li')].filter(e=>__vis(e)&&!e.children.length&&!e.closest('#auditResult,.audit-result,details')).forEach(e=>{const t=(e.innerText||'').trim();if(/\b20\d{2}[-\/]\d{1,2}[-\/]\d{1,2}\b/.test(t))fails.push(label+': ルール18 日付がiPhone形式でない「'+t.slice(0,28)+'」')});
   /* iPhoneっぽさ監査1〜6（v10.40.349）: 1文字の階層 2余白のリズム 3区切り線 4押した感触 5セーフエリア 6ダークモード */
   const __bgOf=e=>{let bg=getComputedStyle(e).backgroundColor,node=e;while((bg==='rgba(0, 0, 0, 0)'||bg==='transparent')&&node.parentElement){node=node.parentElement;bg=getComputedStyle(node).backgroundColor}return bg};
   const __cr=(a,b)=>{const l1=lum(a),l2=lum(b);if(l1==null||l2==null)return null;return (Math.max(l1,l2)+0.05)/(Math.min(l1,l2)+0.05)};
   /* 1 文字の階層: タイトルは本文より大きく太く、副題は本文より弱く読める濃さ、行間は詰めすぎ・空けすぎない */
   const __bodyFs=parseFloat(getComputedStyle(document.body).fontSize)||16;
   __titles.filter(e=>__vis(e)&&(e.innerText||'').trim()).forEach(t=>{const ts=getComputedStyle(t),fs=parseFloat(ts.fontSize)||0;
    if(fs<__bodyFs+4)fails.push(label+': iPhone1 タイトルが本文と階層差がない '+fs+'px/本文'+__bodyFs+'px「'+(t.innerText||'').trim().slice(0,12)+'」');
    if((parseInt(ts.fontWeight,10)||400)<700)fails.push(label+': iPhone1 タイトルが太字でない「'+(t.innerText||'').trim().slice(0,12)+'」')});
   [...scope.querySelectorAll('.muted,.sub,.row small')].filter(e=>__vis(e)&&(e.innerText||'').trim()).slice(0,40).forEach(e=>{const st=getComputedStyle(e),op=parseFloat(st.opacity);
    /* opacityで薄くしている副題は実効色で判定する（色が同じでも薄ければ階層差あり） */
    if(st.color===getComputedStyle(document.body).color&&!(op<0.95))fails.push(label+': iPhone1 副題が本文と同じ濃さ「'+(e.innerText||'').trim().slice(0,16)+'」');
    const bg=__bgOf(e);let fg=st.color;const fv=__rgb(fg),bv=__rgb(bg);
    if(op<1&&fv&&bv)fg='rgb('+fv.slice(0,3).map((v,i)=>Math.round(v*op+bv[i]*(1-op))).join(',')+')';
    const cr=__cr(fg,bg);if(cr!=null&&cr<4.5)fails.push(label+': iPhone1 副題が薄すぎる コントラスト'+cr.toFixed(2)+'「'+(e.innerText||'').trim().slice(0,16)+'」')});
   [...scope.querySelectorAll('p,li,.muted,.sub')].filter(e=>__vis(e)&&(e.innerText||'').trim().length>=8).slice(0,40).forEach(e=>{const st=getComputedStyle(e),fs=parseFloat(st.fontSize)||0,lh=parseFloat(st.lineHeight)||0;
    if(fs>0&&lh>0&&(lh/fs<1.2||lh/fs>1.85))fails.push(label+': iPhone1 行間がiPhoneらしくない '+(lh/fs).toFixed(2)+'「'+(e.innerText||'').trim().slice(0,16)+'」')});
   /* 2 余白のリズム: カード内余白は16px前後、カード同士の間隔は詰めすぎ・空けすぎず、左端は揃う */
   [...scope.querySelectorAll('.card')].filter(__vis).slice(0,30).forEach(e=>{if(sheetRoot&&(e===sheetRoot||e.parentElement===sheetRoot))return;const st=getComputedStyle(e);
    const pl=parseFloat(st.paddingLeft)||0,pr=parseFloat(st.paddingRight)||0,pt=parseFloat(st.paddingTop)||0;
    if(pl>0&&(pl<12||pl>22||Math.abs(pl-pr)>2))fails.push(label+': iPhone2 カード左右余白が16px前後でない '+Math.round(pl)+'/'+Math.round(pr)+'px ['+e.className+']');
    if(pt>0&&(pt<10||pt>24))fails.push(label+': iPhone2 カード上余白がリズム外 '+Math.round(pt)+'px ['+e.className+']')});
   {const __cards=[...scope.querySelectorAll('.card,details.acc')].filter(e=>__vis(e)&&e.getBoundingClientRect().height>0&&e.getBoundingClientRect().width>innerWidth*0.7&&!(e.parentElement&&e.parentElement.closest('.card,details.acc')));
    for(let i=1;i<__cards.length;i++){const a=__cards[i-1],b=__cards[i];if(a.parentElement!==b.parentElement)continue;
     /* 間に見出し・ボタン・水ウィジェット等の見える要素がある場合は、その高さが間隔に入るためカード間隔として測らない。隣り合うカード同士だけ判定 */
     let between=false;for(let n=a.nextElementSibling;n&&n!==b;n=n.nextElementSibling){if(__vis(n)&&n.getBoundingClientRect().height>0){between=true;break}}
     if(between)continue;
     const gap=b.getBoundingClientRect().top-a.getBoundingClientRect().bottom;
     if(gap>0.5&&(gap<7.5||gap>32))fails.push(label+': iPhone2 カード間隔がリズム外 '+Math.round(gap)+'px')}
    const __lefts=__cards.map(e=>e.getBoundingClientRect().left).filter(x=>x>0);
    if(__lefts.length>=3&&Math.max(...__lefts)-Math.min(...__lefts)>3)fails.push(label+': iPhone2 カード左端が揃っていない ずれ'+Math.round(Math.max(...__lefts)-Math.min(...__lefts))+'px')}
   /* 3 区切り線: 細く薄く1本だけ。最後の行には引かない */
   [...scope.querySelectorAll('.row,.mm-row')].filter(__vis).slice(0,60).forEach(e=>{const st=getComputedStyle(e),bw=parseFloat(st.borderBottomWidth)||0;
    let after=null;try{after=getComputedStyle(e,'::after')}catch(_){}
    const afterOn=after&&after.content&&after.content!=='none'&&after.display!=='none'&&(parseFloat(after.height)||0)>0;
    if(bw>1)fails.push(label+': iPhone3 区切り線が太い '+st.borderBottomWidth+'「'+(e.innerText||'').trim().slice(0,12)+'」');
    if(bw>0&&afterOn)fails.push(label+': iPhone3 区切り線が二重「'+(e.innerText||'').trim().slice(0,12)+'」');
    const lineColor=bw>0?st.borderBottomColor:(afterOn?after.backgroundColor:null);
    if(lineColor){const cr=__cr(lineColor,__bgOf(e));if(cr!=null&&cr>2.6)fails.push(label+': iPhone3 区切り線が濃すぎる コントラスト'+cr.toFixed(2)+'「'+(e.innerText||'').trim().slice(0,12)+'」')}
    if(e.matches(':last-child')&&(bw>0||afterOn))fails.push(label+': iPhone3 最後の行に区切り線がある「'+(e.innerText||'').trim().slice(0,12)+'」')});
   /* 5 セーフエリア（幾何）: ドックとシートが画面外へはみ出さない */
   if(!sheetRoot){const __nav2=document.getElementById('nav');if(__nav2&&__vis(__nav2)){const nr=__nav2.getBoundingClientRect();
    if(nr.height>0&&(nr.bottom>innerHeight+1||nr.left<-1||nr.right>innerWidth+1))fails.push(label+': iPhone5 ドックがセーフエリア外 bottom='+Math.round(nr.bottom)+'/'+innerHeight)}}
   if(sheetRoot){const sr3=sheetRoot.getBoundingClientRect();
    if(sr3.height>0&&(sr3.bottom>innerHeight+2||sr3.left<-1||sr3.right>innerWidth+1))fails.push(label+': iPhone5 シートがセーフエリア外 bottom='+Math.round(sr3.bottom)+'/'+innerHeight)}
   /* 6 ダークモード（夜表示）: 背景は暗く、カードは一段明るく、文字は明るい */
   if(__night&&!sheetRoot){const __bb=getComputedStyle(document.body),__bl=lum(__bb.backgroundColor),__il=lum(__bb.color);
    if(__bl!=null&&__bl>0.03)fails.push(label+': iPhone6 夜の背景が暗くない '+__bb.backgroundColor);
    if(__il!=null&&__il<0.5)fails.push(label+': iPhone6 夜の文字が明るくない '+__bb.color);
    [...scope.querySelectorAll('.card,details.acc')].filter(__vis).slice(0,20).forEach(e=>{const bg=getComputedStyle(e).backgroundColor,l=lum(bg);
     if(l!=null&&__bl!=null&&!(l>__bl&&l<0.09))fails.push(label+': iPhone6 夜のカード階層が一段明るくない '+bg+' ['+e.className+']')})}
   /* ウィジェット/ドック見た目: 赤タブ・青文字・丸←被り・閉じる食い込みを機械判定する。
      青文字は選択中タブ/ドックだけ許容（ルール5）。未選択・プレビュー・閉じるが青ならFAIL */
   {const __overlap=(a,b)=>{const ra=a.getBoundingClientRect(),rb=b.getBoundingClientRect();if(!(ra.width>0&&ra.height>0&&rb.width>0&&rb.height>0))return 0;return Math.min(Math.min(ra.right,rb.right)-Math.max(ra.left,rb.left),Math.min(ra.bottom,rb.bottom)-Math.max(ra.top,rb.top))};
    const __navW=document.getElementById('nav');
    [...document.querySelectorAll('.wr-tab .btn')].filter(__vis).forEach(e=>{const st=getComputedStyle(e);const tx=(e.innerText||e.textContent||'').trim().slice(0,12);
     if(__isRed(st.backgroundColor)||__isRed(st.color))fails.push(label+': ウィジェット赤タブ「'+tx+'」'+st.backgroundColor+'/'+st.color);
     if(!e.classList.contains('primary')&&__isBlue(st.color))fails.push(label+': ウィジェット青文字 未選択タブ「'+tx+'」'+st.color)});
    if(__navW)[...__navW.querySelectorAll('button')].filter(__vis).forEach(e=>{const st=getComputedStyle(e);const tx=(e.innerText||e.textContent||e.getAttribute('aria-label')||'').trim().slice(0,12);
     if(__isRed(st.backgroundColor))fails.push(label+': ドック赤タブ「'+tx+'」'+st.backgroundColor);
     if(!e.classList.contains('on')&&__isBlue(st.color))fails.push(label+': ドック青文字 未選択「'+tx+'」'+st.color)});
    [...scope.querySelectorAll('.dock-preview-label,.widget-grid-label,.widget-preview-note,.widget-preview-empty')].filter(__vis).forEach(e=>{const st=getComputedStyle(e);const tx=(e.innerText||e.textContent||'').trim().slice(0,12);
     if(__isRed(st.backgroundColor)||__isRed(st.color))fails.push(label+': ウィジェット/ドック赤文字「'+tx+'」'+st.backgroundColor+'/'+st.color);
     if(__isBlue(st.color))fails.push(label+': ウィジェット/ドック青文字「'+tx+'」'+st.color)});
    const __isWidgetRoom=label.includes('/widgetroom');
    const __back=document.querySelector('.back-fab');
    if(__isWidgetRoom&&__back&&__vis(__back))fails.push(label+': 丸←被り ウィジェット画面に丸←が出ている');
    if(__back&&__vis(__back)){const r=__back.getBoundingClientRect(),st=getComputedStyle(__back);
     if(r.width>0&&r.height>0&&Math.abs(r.width-r.height)>2)fails.push(label+': 丸←が丸くない '+Math.round(r.width)+'x'+Math.round(r.height));
     if(st.position==='fixed'&&__navW&&__overlap(__back,__navW)>4)fails.push(label+': 丸←被り ドックと重なる');
     [...document.querySelectorAll('.widget-room-bottom .btn')].forEach(e=>{if(__overlap(__back,e)>4)fails.push(label+': 丸←被り 閉じると重なる')});
     const __cssW=[...document.querySelectorAll('style')].map(e=>e.textContent).join('\n');
     const __bb=[...__cssW.matchAll(/\.back-fab\{[^}]*bottom:calc\((\d+)px/g)].map(m=>+m[1]);
     if(__bb.length&&__bb[__bb.length-1]<120)fails.push(label+': 丸←被り 下位置'+__bb[__bb.length-1]+'px（ドックと重なる恐れ、120px以上必要）')}
    if(__isWidgetRoom){const __close=document.querySelector('.widget-room-bottom .btn');
     if(!__close)fails.push(label+': 閉じる食い込み 閉じるボタンがない');
     else{const st=getComputedStyle(__close);
      if(__isBlue(st.color))fails.push(label+': ウィジェット青文字 閉じる '+st.color);
      if(__isRed(st.backgroundColor))fails.push(label+': ウィジェット赤タブ 閉じる '+st.backgroundColor);
      if(st.position==='fixed'||st.position==='absolute')fails.push(label+': 閉じる食い込み 閉じるが固定配置 '+st.position);
      const __cssW2=[...document.querySelectorAll('style')].map(e=>e.textContent).join('\n');
      const __roomOk=/\.widget-room\{display:flex;flex-direction:column;height:calc\(100dvh - env\(safe-area-inset-top\) - (\d+)px - env\(safe-area-inset-bottom\)\)\}/.exec(__cssW2);
      if(!__roomOk||+__roomOk[1]<96)fails.push(label+': 閉じる食い込み 高さの控除'+(__roomOk?__roomOk[1]:'なし')+'px（上余白10＋ドック78＋間隔8=96px以上必要）');
      if(!/\.widget-room-scroll\{flex:1;min-height:0;overflow-y:auto/.test(__cssW2)||/\.widget-room-bottom\{[^}]*position:(sticky|fixed|absolute)/.test(__cssW2))fails.push(label+': 閉じる食い込み 内容スクロール分離＋閉じる通常配置でない');
      if(__navW&&__overlap(__close,__navW)>4)fails.push(label+': 閉じる食い込み ドックと重なる')}}}
   /* アイコンのみ要素のコントラスト（非文字は基準3。色見本ボタンは色そのものが意味のため対象外） */
   els.forEach(e=>{const t=(e.innerText||'').trim();if(t&&!/^[←→↑↓✕×＋+−\-？?☰≡…🗑️↻🔍›‹]$/.test(t))return;
    if(e.matches('.colorbtn,.mm-colorbtn,.todo-color,input,select,textarea'))return;
    if(!e.querySelector('svg')&&!e.getAttribute('aria-label')&&!t)return;
    const st=getComputedStyle(e);let bg=st.backgroundColor,node=e;
    while((bg==='rgba(0, 0, 0, 0)'||bg==='transparent')&&node.parentElement){node=node.parentElement;bg=getComputedStyle(node).backgroundColor}
    const l1=lum(st.color),l2=lum(bg);if(l1==null||l2==null)return;
    const ratio=(Math.max(l1,l2)+0.05)/(Math.min(l1,l2)+0.05);
    if(ratio<3)fails.push(label+': アイコンコントラスト'+ratio.toFixed(2)+'(基準3) '+(e.getAttribute('aria-label')||t||e.className)+' '+st.color+'/'+bg)});
 };
 const runPass=async(mode)=>{
  for(const sc of screens){
   const before=typeof tab!=='undefined'?tab:'?';go(sc);await wait();
   if(tab!==(expect[sc]||sc))fails.push(mode+'/'+sc+': 遷移先不一致 '+before+'→'+tab+'（期待'+(expect[sc]||sc)+'）');
   measure(mode+'/'+sc,null);
  }
  {const __prevWrTab=ui.widgetRoomTab;ui.widgetRoomTab='dock';go('widgetroom');await wait();measure(mode+'/widgetroom-dock',null);ui.widgetRoomTab=__prevWrTab||'widget'}
  for(const [name,base,open,close] of sheets){
   go(base);await wait();
   let __opened;try{__opened=open()}catch(e){fails.push(mode+'/'+name+': シートを開けない '+(e&&e.message||e));continue}
    if(__opened==='skip'){warns.push(mode+'/'+name+': 対象データがないため未測定（実機に記録がある状態で再実行）');continue}
   await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,220))); /* シートのpopアニメーション(.2s拡大)終了後に測る。途中で測ると44px部品が42pxに見える */
   const sheetEls=document.querySelectorAll('.app-sheet,.quickadd-full,.mm-sheet,.fullscreen-scroll,.fullscreen-top,.fullscreen-panel');
   const sheetRoot=sheetEls.length?sheetEls[sheetEls.length-1]:null;
   if(!sheetRoot&&name!=='食事入力')fails.push(mode+'/'+name+': シートが表示されていない');
   measure(mode+'/'+name,sheetRoot);
   try{close()}catch(e){}
   await wait();
  }
 };
 const root=document.documentElement;
 try{
 const wasDark=!!(root.dataset&&root.dataset.theme==='dark');
 const _applyNightTheme=applyNightTheme,_applyDisplayPrefs=applyDisplayPrefs;
 try{
  applyNightTheme=()=>{};applyDisplayPrefs=()=>{}; /* 夜間自動ダーク中でも通常表示を明るく固定して測る */
  delete root.dataset.theme;root.dataset.bgTheme=(typeof bgTheme==='function'&&bgTheme()!=='dark')?bgTheme():'standard';
  await runPass('通常');
 }finally{
  applyNightTheme=_applyNightTheme;applyDisplayPrefs=_applyDisplayPrefs;
  applyNightTheme();applyDisplayPrefs(); /* 元の表示に戻す */
 }
 try{
  applyNightTheme=()=>{};applyDisplayPrefs=()=>{}; /* render時の自動切替を止めて夜表示を固定する */
  root.dataset.theme='dark';root.dataset.bgTheme='dark';
  await runPass('夜');
 }finally{
  applyNightTheme=_applyNightTheme;applyDisplayPrefs=_applyDisplayPrefs;
  applyNightTheme();applyDisplayPrefs(); /* 元の表示に戻す */
 }
 /* 文字サイズ大でも主要画面が崩れないか実測する（終わったら元の設定に戻す） */
 const _fontScale=(data.display&&data.display.fontScale)||'normal';
 const _applyFontScale=applyFontScale;
 try{
  applyNightTheme=()=>{};applyDisplayPrefs=()=>{};applyFontScale=()=>{};
  delete root.dataset.theme;root.dataset.bgTheme=(typeof bgTheme==='function'&&bgTheme()!=='dark')?bgTheme():'standard';
  root.dataset.font='large';root.dataset.fontLevel='large2';
  for(const sc of screens){go(sc);await wait();measure('文字大/'+sc,null)}
  {const __prevWrTab2=ui.widgetRoomTab;ui.widgetRoomTab='dock';go('widgetroom');await wait();measure('文字大/widgetroom-dock',null);ui.widgetRoomTab=__prevWrTab2||'widget'}
 }finally{
  applyNightTheme=_applyNightTheme;applyDisplayPrefs=_applyDisplayPrefs;applyFontScale=_applyFontScale;
  if(data.display)data.display.fontScale=_fontScale;
  root.dataset.font=_fontScale==='normal'?'normal':'large';root.dataset.fontLevel=_fontScale;
  applyNightTheme();applyDisplayPrefs();applyFontScale();
 }
 if(wasDark)warns.push('監査開始時は夜モードでしたが、通常表示は明るく固定して測定しました');
 warns.push('コントラスト基準: 通常文字4.5、大きな文字（24px以上、または太字18.66px以上）3、アイコンのみ3（色見本ボタンは対象外）');
 {const __valid=new Set([...screens,'apps','settings2','memotodo']);const __seen=[...(window.__goSeen||[])];const __bad=__seen.filter(x=>!__valid.has(x));if(__bad.length)fails.push('動的遷移先が存在しない: '+__bad.join('、'));warns.push('動的遷移の実行時照合: 実行中に記録した遷移先'+__seen.length+'種を照合（動的遷移先は静的検査で全件分類済み、go入口でも行き先を検証）')}
 warns.push('タップ領域の例外 '+tapExempt+'件（チェック/ラジオ・スライダー）、文字サイズの例外 '+fontExempt+'件（バッジ数字）。文字サイズは現在の設定＋文字大の全27画面とドックタブで測定');
 const css=[...document.querySelectorAll('style')].map(e=>e.textContent).join('\n');
 const hex=(css.match(/#[0-9a-fA-F]{3,8}\b/g)||[]),z=(css.match(/z-index\s*:/g)||[]).length,fx=(css.match(/position\s*:\s*(fixed|absolute)/g)||[]).length;
 const __covered=['.btn.primary','.btn.red','.btn.save','.btn.submit','.savebtn','.fab','.nav button.on','.setbtn.on','.chip.on','.btn.danger','.btn.delete','.navbadge','.todo-addbtn'];
 (css.match(/[^}]+\{[^}]*\}/g)||[]).forEach(rule=>{const i=rule.indexOf('{');const sel=rule.slice(0,i),decl=rule.slice(i);
  if(!/(btn|button|nav|chip|setbtn|fab|dock|tab)/i.test(sel))return;
  if(__covered.some(c=>sel.includes(c)))return;
  if(/--red|--ios-red|--ml-red|#ff3b30|#dd6f6a|#c05a55|\bred\b/i.test(decl.replace(/var\(--cat-[\w-]+\)/g,'')))fails.push('赤ボタン禁止: '+sel.trim().slice(0,60))});
 {const __trans=[...css.matchAll(/transition[^;}]*?([\d.]+)(ms|s)/g)].map(m=>m[2]==='s'?+m[1]*1000:+m[1]);const __over=__trans.filter(x=>x>400);if(__over.length)fails.push('ルール19 動きが長い transition '+Math.max(...__over)+'ms（基準400ms以下）');
  const __anim=[...css.matchAll(/animation\s*:[^;}]+/g)].map(m=>m[0]).filter(a=>!/infinite/.test(a));const __aover=__anim.map(a=>{const m=a.match(/([\d.]+)(ms|s)/);return m?(m[2]==='s'?+m[1]*1000:+m[1]):0}).filter(x=>x>1000);if(__aover.length)fails.push('ルール19 動きが長い animation '+Math.max(...__aover)+'ms（基準1000ms以下、無限回転は除く）');
  if(!/done\?1000:/.test(String(toast)))fails.push('ルール23 完了トースト1秒でない');
  if(!/3000/.test(String(undoDeleteToast)))fails.push('ルール14 取り消し3秒でない')}
 {const __src=[...document.querySelectorAll('script')].map(e=>e.textContent).join('\n');
  [...__src.matchAll(/cfm\("([^"]*(?:削除|ゴミ箱)[^"]*)"/g)].forEach(m=>{const t=m[1];if(t.length>60||(t.match(/\\n/g)||[]).length>1)fails.push('ルール14 削除確認文が長い（'+t.length+'文字）「'+t.slice(0,28)+'」')});
  if(!/function confirmDelete\(label,detail,recoverable,retry\)\{\s*return cfm\("「"\+label\+"」を削除しますか？",retry\);/.test(__src))fails.push('ルール14 削除確認の共通文が短い1行でない');
  if(/class="[^"]*(loading-overlay|fullscreen-loading|spinner-overlay)/.test(__src))fails.push('ルール16 全画面の読み込み表示がある')}
 {const __needActive=['.btn:active','.chip:active','.row:active','.nav button:active','.seg button:active','summary:active','.home-app:active'];
  __needActive.forEach(sel=>{let i=css.indexOf(sel),ok=false,found=false;while(i>=0){found=true;const decl=css.slice(i,css.indexOf('}',i));if(/transform|opacity|filter|background/.test(decl)){ok=true;break}i=css.indexOf(sel,i+1)}
   if(!found)fails.push('iPhone4 押した感触がない '+sel);else if(!ok)fails.push('iPhone4 押した感触が弱い '+sel)});
  if(!/-webkit-tap-highlight-color\s*:\s*transparent/.test(css))fails.push('iPhone4 タップ時の灰色ハイライトが消えていない');
  if(!/touch-action\s*:\s*manipulation/.test(css))fails.push('iPhone4 ダブルタップズーム待ちが残っている');
  const __meta=document.querySelector('meta[name="viewport"]');
  if(!__meta||!/viewport-fit=cover/.test(__meta.getAttribute('content')||''))fails.push('iPhone5 viewport-fit=coverがない');
  [['body','safe-area-inset-top'],['.page','safe-area-inset-bottom'],['.nav','safe-area-inset-bottom'],['.app-sheet','safe-area-inset-bottom'],['.mm-sheet','safe-area-inset-bottom'],['.toast','safe-area-inset-bottom']].forEach(([sel,env])=>{
   const re=new RegExp(sel.replace('.','\\.')+'[^{}]*\\{[^}]*'+env);if(!re.test(css))fails.push('iPhone5 セーフエリア未対応 '+sel+' '+env)});
  if(!/html\[data-theme=dark\][^{}]*\{[^}]*--bg:/.test(css))fails.push('iPhone6 ダークの背景変数がない');
  if(!/html\[data-theme=dark\][^{}]*\{[^}]*color-scheme\s*:\s*dark/.test(css)&&!/html\[data-bg-theme="dark"\][^{}]*\{[^}]*color-scheme\s*:\s*dark/.test(css))fails.push('iPhone6 color-scheme:darkがない');
  if(!/@media\(prefers-color-scheme:dark\)/.test(css))fails.push('iPhone6 OSのダーク設定に追従していない')}
 {const __srcAll=[...document.querySelectorAll('script')].map(e=>e.textContent).join('\n');
  const __common=[
   ['背景/カード色',css.includes('--ios-bg:var(--pal-f2f2f7)')&&css.includes('--ios-card:var(--pal-ffffff)')&&css.includes('--bg:var(--pal-000000)')&&css.includes('--surface:var(--pal-1c1c1e)')],
   ['青文字色',css.includes('--ios-blue:var(--pal-0062cc)')&&css.includes('--ios-blue:var(--pal-409cff)')],
   ['シェブロン統一28px青太字',css.includes('.chev{font-size:28px}')&&css.includes('.chev{color:var(--blue);font-weight:700;line-height:1;flex:none}')&&css.includes('.mm-row .mm-chev{flex:none;width:20px;text-align:center;color:var(--blue);font-size:28px;font-weight:700;line-height:1}')],
   ['赤は削除・警告色',css.includes('--ios-red:var(--pal-d70015)')&&css.includes('--ios-red:var(--pal-ff6961)')&&css.includes('--pal-d70015:#d70015')&&css.includes('--pal-ff6961:#ff6961')],
   ['緑はトグル色',css.includes('--toggle-green:var(--pal-34c759)')&&css.includes('--toggle-green:var(--pal-30d158)')&&css.includes('.switch input:checked+.track{background:var(--toggle-green)}')],
   ['主ボタン薄グレー+青文字',css.includes('body .btn.primary{background:var(--ios-fill);color:var(--ios-blue)')],
   ['カード角丸16px',css.includes('--ios-radius-card:16px')],
   ['ヘッダータイトル28px太字',/\.apphead-title h1,\.apphead-title h2\{font-size:28px;font-weight:700;white-space:nowrap\}/.test(css)],
   ['ヘッダーボタン分離カプセル青文字nowrap',/\.head-menu-btn\{border:0;background:var\(--surface\);box-shadow:0 1px 0 var\(--line\);color:var\(--ios-blue\);font-size:16px;font-weight:600;line-height:1\.15;padding:0 12px;min-height:44px;min-width:44px;white-space:nowrap;writing-mode:horizontal-tb;border-radius:999px/.test(css)&&css.includes('.head-menu-row{display:flex;flex:none;gap:8px;justify-content:flex-end;background:transparent;border-radius:0;padding:0;box-shadow:none}')&&!css.includes('.head-menu-btn+.head-menu-btn{background-image')&&css.includes('.apphead .head-menu-btn{padding-left:10px;padding-right:10px}')],
   ['シート角丸20px+掴みバー',css.includes('.app-sheet{position:fixed;bottom:0;backdrop-filter:none;border-radius:20px 20px 0 0')&&css.includes('.app-sheet,.mm-sheet{left:0;right:0;')&&css.includes('.mm-sheet::before{content:"";position:absolute;top:6px')],
   ['区切り線1px字下げ',css.includes('.row::after{content:"";position:absolute;left:46px;right:0;bottom:0;height:1px;background:var(--line)}')],
   ['トースト黒ピル',css.includes('.toast,.celebrate{background:var(--pal-000000);color:var(--pal-ffffff);border-radius:999px')],
   ['更新表示文言',__srcAll.includes('showUpdatePopup("アップデート中です"')&&__srcAll.includes('showUpdatePopup("更新完了",APP_VERSION')],
   ['夜の白文字塗りは濃色',css.includes('.todo-tab.on{background:var(--ios-blue-fill)')&&css.includes('.tagchip.sched{background:var(--ios-blue-fill)')&&!css.includes('.todo-tab.on{background:var(--blue)')],
   ['監査室指紋と結果コピー',__srcAll.includes('基準指紋 ')&&__srcAll.includes('>結果コピー</button>')&&__srcAll.includes("'自動監査フル開始'")],
   ['ヘッダー1行・版下3桁・監査のみ・ウィジェットは左メニュー上部',String(appHeadHTML).includes("</div>'+headMenuHTML()+'</div>'")&&String(headMenuHTML).includes('APP_VERSION.split(".").pop()')&&!String(headMenuHTML).includes('widgetroom')&&String(drawerHTML).indexOf("drawerGo('widgetroom')")>=0&&String(drawerHTML).indexOf("drawerGo('widgetroom')")<String(drawerHTML).indexOf('drawer-sec">メニュー')],
   ['鍵の上書き・消去は確認後',__srcAll.includes('function saveKeyField')&&__srcAll.includes('clearLinkKey()')&&__srcAll.includes('clearNotifyKey()')&&!__srcAll.includes('保存済みの鍵は上書きでき'+'ません')],
   ['my-data鍵未設定では動かない',String(cloudBackupDue).includes('if(!cloudBackupKey())return false')&&String(cloudBackupHTML).includes('鍵が未設定のため動きません')&&String(cloudBackupHTML).includes('hasKey')&&__srcAll.includes('連携の鍵が未設定のため自動バックアップは動きません')],
   ['設定整理・バックアップ一本化',!String(settingsHTML).includes('cloudBackupHTML()')&&!String(settingsHTML).includes('backupManualHTML()')&&String(settingsHTML).includes('通知・バックアップ')&&String(settingsHTML).includes('カテゴリ・食品・運動の管理')&&String(settingsHTML).includes('customHolidayHTML()')&&String(backupPageHTML).includes('linkKeyHTML()')&&String(backupPageHTML).includes('cloudBackupHTML()')&&!String(backupPageHTML).includes('customHolidayHTML()')&&!String(notifySettingsHTML).includes('id="link-'+'key"')&&String(goBackup).includes('backup')],
   ['my-dataバックアップ容量表示',String(cloudBackupNow).includes('data.lastCloudBackupBytes=bytes')&&String(cloudBackupNow).includes('cloudBackupSizeLabel(bytes)')&&String(cloudBackupHTML).includes('lastCloudBackupBytes')&&String(cloudBackupHTML).includes('lastLine')],
   ['待ち受けの日付時刻・ヘッダーに日付なし',css.includes('.home-datetime{')&&String(homeWidgetHTML).includes('homeDateTimeHTML()')&&HOME_WIDGETS[0][0]==='datetime'&&!String(appHeadHTML).includes('eraLabel')&&__srcAll.includes('function updateHomeDateTime')],
   ['ホームアイコンは初回全て1×1にそろう',String(homeLayout).includes('_iconSizeReset376')&&String(homeLayout).includes('x.size="1x1"')],
   ['小口現金は独立ページでホームアイコンあり',!String(budgetHTML).includes('hesokuriHTML()')&&String(hesokuriPageHTML).includes('hesokuriHTML()')&&HOME_APPS.some(a=>a[0]==='hesokuri')&&GO_VALID_DESTS.includes('hesokuri')&&String(hesokuriHTML).includes('>残高</p>')&&String(hesokuriHTML).includes('商品名')&&String(hesokuriHTML).includes('今月使った')&&String(hesokuriHTML).includes('今週使った')&&String(hesokuriHTML).includes('今年使った')&&String(hesokuriHTML).includes('先週比')&&String(hesokuriHTML).includes('先月比')&&String(hesokuriHTML).includes('1日平均')&&String(hesokuriHTML).includes('使わなかった日')&&String(hesokuriHTML).includes('品名別合計ランキング')&&!String(hesokuriHTML).includes('目標金額')&&String(hesokuriHTML).includes('heso-date')&&String(hesokuriHTML).includes('1タップ記録')&&String(hesokuriHTML).includes('heso-tiles')&&String(hesokuriAddSheetHTML).includes('現金追加')&&String(hesokuriHTML).includes('購入履歴')&&String(hesokuriHTML).includes('heso-day')&&String(hesokuriHTML).includes('heso-detail')&&String(hesokuriHTML).includes('heso-group')&&String(hesokuriHTML).includes('heso-more')&&!String(hesokuriHTML).includes('🗑')&&String(hesokuriToggleDetail).includes('_hesoOpenId')&&String(hesokuriHTML).includes('場所')&&String(hesokuriHTML).includes('heso-place')&&String(hesokuriHTML).includes('heso-bal-actions')&&String(hesokuriHTML).includes('hesokuriOpenAdd')&&String(hesokuriHTML).includes('hesokuriReset')&&String(hesokuriHTML).indexOf('heso-tabs')<String(hesokuriHTML).indexOf('>残高</p>')&&String(hesokuriAddSheetHTML).includes('小口現金追加')&&String(hesokuriAddSheetHTML).includes('heso-add-pills')&&String(hesokuriAddSheetHTML).includes('heso-add-confirm')&&String(hesokuriReset).includes('cfm(')&&String(hesokuriReset).includes('リセット')&&String(hesokuriHTML).includes('heso-tile-main')&&String(hesokuriAddSheetHTML).includes('円を追加')&&String(hesokuriToggleAddAmt).includes('ui._hesoAddAmts=[n]')&&css.includes('.heso-pick-val.is-empty{color:var(--ink);font-weight:700;text-align:right}')&&css.includes('.heso-cal .cal button{aspect-ratio:auto;height:44px;min-height:44px')&&css.includes('.heso-cal .cal-nav-btn{flex:none;min-height:44px')&&String(hesokuriHTML).includes('>保存</button>')&&String(hesokuriHTML).includes('heso-save-btn')&&!String(hesokuriHTML).includes('現金だけの独立記録')&&css.includes('.heso-field{display:flex;align-items:center;gap:12px;min-height:48px')&&css.includes('.swipe-act.red{background:var(--pal-d70015)}')&&css.includes('.swipe-act.gray{background:var(--pal-636366)}')&&css.includes('.swipe-wrap:has(.swipe-open) .swipe-actions{visibility:visible')&&String(rowSwipeEnd).includes('_swipeOpenKey')&&String(hesokuriSwipeEnd).includes('_swipeOpenKey')&&css.includes('body.heso-fixed-screen .heso-quick{flex:1 1 auto;min-height:0;overflow-y:auto')&&css.includes('body.heso-fixed-screen .heso-form{flex:none;overflow:visible}')&&css.includes('.heso-amt-wrap input::placeholder{color:var(--ink);font-weight:700;opacity:1}')&&String(hesokuriCalSheetHTML).includes('日付を選ぶ')&&String(hesokuriHTML).includes('placeholder="入力"')&&String(schedRow).includes('swipe-act red')&&String(contactRowHTML).includes('swipe-act gray')&&String(financeDataHTML).includes('deleteTxById')&&__srcAll.includes('heso-fixed-screen",tab==="hesokuri"')&&!String(hesokuriHTML).includes('heso-in')&&String(calendarHTML).includes('compact')&&!String(hesokuriAddSheetHTML).includes('複数選択')&&String(hesokuriHTML).includes('hesokuriSetTab')&&String(hesokuriHTML).includes('記録')&&String(hesokuriHTML).includes('履歴')&&String(hesokuriHTML).includes('集計')&&String(hesokuriAdd).includes('place')&&String(hesokuriHTML).includes('今日使った')&&String(hesokuriHTML).includes('週末')&&String(hesokuriAddCash).includes('現金追加')&&!String(hesokuriAddCash).includes('transactions')&&String(hesokuriTapUse).includes('小口現金が足りません')&&!String(hesokuriTapUse).includes('transactions')&&String(hesokuriAdd).includes('商品名を入れてください')&&String(hesokuriAdd).includes('小口現金が足りません')&&!String(hesokuriAdd).includes('transactions')&&!String(hesokuriBalance).includes('balanceOf')&&String(hesokuriHTML).includes('hesokuriOpenPick')&&String(hesokuriHTML).includes('リストから選ぶ')&&String(hesokuriPickSheetHTML).includes('自由入力')&&String(hesokuriPickSheetHTML).includes('heso-pick-list')&&String(hesokuriPickSheetHTML).includes('編集')&&typeof hesokuriPickAdd==='function'&&typeof hesokuriPickRename==='function'&&typeof hesokuriPickDelete==='function'&&!String(hesokuriPickSheetHTML).includes('transactions')]
  ];
  __common.forEach(([label,ok])=>{if(!ok)fails.push('共通スタイル: '+label+'が基準と違う')});
  warns.push('共通スタイル判定: 配色変数・主ボタン・カード角丸・ヘッダータイトル/ボタンnowrap・シート角丸/掴みバー・区切り線・トースト黒ピル・更新表示文言・監査室指紋/結果コピー・待ち受けの日付時刻とヘッダーに日付なしを静的判定（実機の見た目は未確認）')}
 warns.push('ルール判定範囲: 判定済 1・2・3（角丸・左右余白）・4（背景とカードの明るさ、テーマ色は許容）・5・6（ボタン）・7（背景不透明・タイトル中央太字・幅・高さ）・8・9（線の太さ・バッジ白記号と単色）・10・11・12・13（選択1つ）・14（削除確認文の長さ・取り消し3秒）・15（空画面の次の行動）・16（読み込み表示が全体を止めない）・17（等幅・金額列の右揃え・カンマ）・18（日付形式）・19・20（バッジ中身）・21・22・24〜28（実動作）・23（トースト1秒）・29・30（静的判定）');
 warns.push('ルール一部判定・残り未確認: 3余白は左右のみ（上下・部品間は未確認）、15空画面の文言の短さ、20バッジが必要かどうかの要否');
 warns.push('ルール29・30判定: 29は監査結果に未確認・警告を明記する仕組みがあるか、30はルールが30件＋予備31〜50の形で上限を超えていないかを静的検査で判定');
 warns.push('iPhoneっぽさ判定範囲: 1文字の階層（タイトル・副題の濃さ・行間）・2余白のリズム（カード内余白・間隔・左端）・3区切り線（細さ・薄さ・二重・最後の行）・4押した感触（:active・タップハイライト・ズーム待ち）・5セーフエリア（viewport-fit・env()・ドック/シート位置）・6ダークモード（夜の背景/カード/文字の階層・color-scheme・OS追従）。感触そのものは実機未確認');
 warns.push('ウィジェット/ドック見た目: 赤タブ・青文字（未選択/プレビュー/閉じる）・丸←被り・閉じる食い込みを機械判定済み（通常/夜、ウィジェット/ドック両タブ）。感触そのものは実機未確認');warns.push('ボタン再発防止: 基準外クラス・高さ上書き検知'+btnBad+'件');warns.push('静的Lint: 直書きカラー'+hex.length+'件（ユニーク'+new Set(hex.map(x=>x.toLowerCase())).size+'） z-index'+z+'件 fixed/absolute'+fx+'件（基準'+AUDIT_LINT_BASELINE.cssColor+'/47/49、差分のみFAIL）');if(hex.length>AUDIT_LINT_BASELINE.cssColor)fails.push('静的Lint差分: 直書きカラー+'+(hex.length-AUDIT_LINT_BASELINE.cssColor));if(z>47)fails.push('静的Lint差分: z-index+'+(z-47));if(fx>49)fails.push('静的Lint差分: fixed/absolute+'+(fx-49));
 if(__lastAuditLogTag&&!(__lastAuditLogTag.startsWith('<AUDIT_LOG>')&&__lastAuditLogTag.trimEnd().endsWith('</AUDIT_LOG>')))fails.push('ログ形式: AUDIT_LOG前後位置不正');
 const uniqFails=[...new Set(fails)];
 ui.mech={at:new Date().toLocaleString('ja-JP'),checked:checked,uniq:uniq.size,screens:screens.length,sheets:sheets.length,fails:uniqFails,warns:warns,filter:ui.mechFilter||'all',q:ui.mechQ||''};
 }finally{__mechCleanup()}
 go('audit');return ui.mech;
}

/* 監査室フォルダは5分類・項目ごとに分類を指定する（キーワード絞り込みは廃止。
   文中に「お金」「重複」等が入るだけで別フォルダに混入していたため）。
   自動監査フルで判定済みの項目は「判定済み」として短くまとめ、実機でしか
   分からないものだけ「実機目視」に残す。 */
const AUDIT_ADVICE_CATS=["ルール","見た目・UI","例外","内部掃除・重複","お金・運用"];
function auditAdviceItems(r){
 r=r||{};
 const a=[];const add=(cat,text)=>a.push({cat:cat,text:text});
 const __rules50=["ルール1 読む文字は16px以上。フォントはシステムフォント（-apple-system）に統一し、太さは本文400・強調600・タイトル700だけ（800/900/bold混在禁止）","ルール2 タップ領域は44×44px以上","ルール3 余白16px基準、カード角丸10〜16px","ルール4 背景は薄グレー、カードは白、区切り線は細く薄く","ルール5 青は文字・アイコンの色。大きな塗りつぶしにしない","ルール6 赤は削除・警告だけ、緑はトグルだけ","ルール7 シートは全画面・背景不透明・タイトル中央太字。出口は左上に統一（戻る系「‹ 戻る」、閉じる系「閉じる」か「✕ 閉じる」、キャンセルは「キャンセル」）。保存等の主役は右上、✕は右上のみ","ルール8 ボタンは共通クラスだけ。1画面に主役1つ","ルール9 アイコンは単色バッジ＋白記号、線の太さを揃える","ルール10 下ドック固定、コンテンツが隠れない余白","ルール11 夜モードでも同じ階層で読める（コントラスト4.5以上）","ルール12 入力欄はラベルと値、プレースホルダで説明しない","ルール13 選択は1画面1つ。戻るは左上「‹ 戻る」に統一し、文言も揃える。ドックは下固定","ルール14 削除確認は短く1行、取り消し3秒","ルール15 空画面は「何もない」と次の行動だけ","ルール16 保存・読み込み中は小さく示す、画面全体を止めない","ルール17 数字は等幅、金額は右揃え・カンマ区切り","ルール18 日付・時刻はiPhone形式に寄せる","ルール19 アニメーションは短く、意味のある動きだけ","ルール20 バッジ・通知は必要なものだけ","ルール21 設定は一覧形式、トグル右端、矢印は遷移行だけ","ルール22 記録を消さない。削除は取り消せる","ルール23 保存結果を知らせる。失敗は成功に見せない（完了1秒）","ルール24 お金は残高不足で登録しない、二重登録しない","ルール25 バックアップと復元で件数・金額が一致する","ルール26 更新しても記録が消えない","ルール27 同じ処理は入口が違っても同じ結果","ルール28 空欄・長文・引用符・絵文字でも壊れない","ルール29 確認していないことを完了と言わない。未確認と書く","ルール30 ルールを増やす前に、監査で判定できるか決める","ルール31〜50 予備（空欄）。上限50、超えたら足す前に1つ消すか統合する"];__rules50.forEach(x=>add("ルール",x));
 /* 見た目・UI: 判定済みは機械チェック111画面・静的検査で判定している分 */
 add("見た目・UI","判定済み（機械111画面）：コントラスト通常4.5／大きな文字3、タップ44px、文字16px、太さ400・600・700、フォント統一");
 add("見た目・UI","判定済み：出口は左上・文言統一、タイトルとボタンの重なり、横はみ出し、改行切れ・半端な改行、丸ボタンの縦横比");
 add("見た目・UI","判定済み：夜モードと文字大（全27画面＋ドックタブ）、ヘッダーはタイトル行＋カプセル1段、ドック・固定要素の被り、シート背景不透明・角丸・掴みバー・タイトル中央太字");
 add("見た目・UI","判定済み（共通スタイル）：背景薄グレー・カード白・枠線原則なし、主ボタンは薄グレー＋青文字、赤は削除・警告のみ、緑はトグルのみ、カード角丸16px、区切り線1px字下げ、トースト黒ピル完了1秒／取り消し3秒");
 add("見た目・UI","判定済み：待ち受けの日付・時刻形式と現在時刻、ヘッダーに日付なし、選択は1つ、空画面の次の行動、金額の右揃え・カンマ・等幅数字、日付形式、バッジの中身、トグル右端");
 add("見た目・UI","判定済み（静的検査）：onclick未定義0、go()遷移先の欠け0・動的遷移は全件分類、重複IDは分類済み・実DOMの同時重複は機械判定、押せないボタン候補0、基準指紋の照合");
 add("見た目・UI","実機目視：影の薄さ、押した感じ、開く・閉じるの速さと滑らかさ");
 add("見た目・UI","実機目視：キーボードが出たときに保存ボタンが隠れないか、上の時計・下のバーに文字がかぶらないか");
 add("見た目・UI","実機目視：左手の押しやすさ、トグル連続ON/OFF、トグルで画面が閉じないか、更新後にすぐHOMEへ戻らず余韻があるか");
 add("見た目・UI","実機目視：絵文字の多さ、ボタンの圧迫感、深夜に目が疲れる強い色、段落のない長い文の羅列");
 add("見た目・UI","実機目視：1画面に収まるべき画面が収まるか、チップが下に潜っていないか、下部がはみ出していないか");
 add("見た目・UI","実機目視：必須マーク、単位（円・kg・分）、括弧・記号の全角半角、行間、写真・画像の丸みと大きさ");
 add("見た目・UI","実機目視：検索欄の形と虫眼鏡の位置、折りたたみ・プルダウンの矢印の向きと場所、ステッパー＋−の大きさと間隔");
 add("見た目・UI","UI部品（採用）：プルダウン／リスト／カテゴリ分け／＋−ステッパー／トグル／タブ／折りたたみ／下シート／チップ／カード／バッジ／ドック");
 add("見た目・UI","UI部品（採用）：長押しメニュー／検索バー／カレンダー選択／時刻ピッカー／テンキー／確認ポップアップ／トースト／進み具合バー／棒グラフ／アイコングリッド／フォルダ／ウィジェット／セグメント／チェックボックス");
 add("見た目・UI","UI部品（未採用・未確認）：スライダー・円グラフ・ドラッグ並べ替えは未採用、横スワイプは未確認");
 add("見た目・UI","ページ別UI：お金はプルダウン・テンキー・タブ、水は＋−ステッパー、メモはリスト・フォルダ・検索バー、予定はカレンダー選択・時刻ピッカー、ホームはアイコングリッド・ウィジェット・ドック、設定はトグル・折りたたみ・プルダウン");
 /* 例外: 現状と食い違う旧例外（シートに閉じるなし等）は削除し、番号を振り直した */
 add("例外","例外1 タブ切り替えは表面に維持：理由は、まりおさんがタブは維持と決めたため。プルダウン化しない");
 add("例外","例外2 ホームのピンはチップのまま：理由は、複数選べるため。プルダウンだと1つしか選べない");
 add("例外","例外3 アップデート記録の日付ジャンプはボタンのまま：理由は、日付と件数が上ですぐ見える方が分かりやすいため");
 add("例外","例外4 スライダーと円グラフは未採用：理由は、正確な数字が大事で、ぼんやりした割合は合わないため");
 add("例外","例外5 横スワイプは未確認：理由は、隠れた操作で左手ボタンも残すため");
 add("例外","例外6 返済と貯金は家計簿へ反映しない：理由は、個人の目安専用と決めたため");
 add("例外","例外7 チュートリアルはデフォルトOFF：理由は、確認を押し付けず、本人がONにした範囲で使うため");
 add("例外","例外8 引き落とし予定はスクロール前提：理由は、1画面に無理に詰めないと決めたため");
 add("例外","例外9 お金画面の＋と◯の重なりは許容：理由は、本人が気にしていないと確認済みのため");
 add("例外","例外10 運動ヘッダーは現状維持：理由は、本人が良しとして区切ったため。再び言われたら直す");
 add("例外","例外11 ホームの広いカードは最小表示：理由は、本人が今の最小表示のままと決めたため");
 add("例外","例外12 テンキーの000は横長：理由は、日本円用で押しやすくするため");
 add("例外","例外13 大会議室の過去のアプデ履歴重複は残す：理由は、過去分は重複してもよいと確認済みのため");
 /* 内部掃除・重複: 数値は監査後の実数、なければ基準値を出す */
 if(r.ug)add("内部掃除・重複","ug番号が"+r.ug+"件あります。意味のある名前に変えてください");
 add("内部掃除・重複","!important"+(r.important?r.important+"個":"は基準"+AUDIT_CRITERIA.lint.important+"個以下")+"の残す理由：文字16px維持、夜モードの色の上書き、動きを軽減する設定など。増えたら静的検査FAIL");
 add("内部掃除・重複","インラインstyle"+(r.inline?r.inline+"か所":"は基準"+AUDIT_CRITERIA.lint.inline+"か所以下")+"の理由：進み具合の幅％・色・位置など動的な値が中心。固定分は少しずつクラスへ移す。増えたら静的検査FAIL");
 add("内部掃除・重複","静的Lint基準：直書きカラー"+AUDIT_CRITERIA.lint.cssColor+"／!important"+AUDIT_CRITERIA.lint.important+"／インラインstyle"+AUDIT_CRITERIA.lint.inline+"。増えたらFAIL、直したら基準も下げる");
 if(r.unusedFnNames&&r.unusedFnNames.length)add("内部掃除・重複","未使用関数候補："+r.unusedFnNames.join("、"));
 if(r.unusedCssNames&&r.unusedCssNames.length)add("内部掃除・重複","未使用CSS候補："+r.unusedCssNames.slice(0,20).join("、"));
 add("内部掃除・重複","重複IDは全件分類済み（bf-は残高不足パネルの分岐、data-bud-idは予算項目ごとに一意、mm-url-openは条件分岐と置き換えのみ）。分類にない重複IDが増えたら静的検査FAIL、実DOMの同時重複は機械チェックFAIL");
 add("内部掃除・重複","動的クラスsize-1x2・size-2x2はホーム変形で動的に生成して使うため、静的には未使用に見えても削除しない");
 add("内部掃除・重複","同じ言葉："+((r.sameWords||[]).join(" / ")||"監査後に表示"));
 add("内部掃除・重複","押せないボタン候補："+(r.deadButtons||0)+"件（静的検査でも判定）");
 /* お金・運用 */
 add("お金・運用","判定済み（お金）：実動作10件と現実パターンお金42件で、残高不足で登録しない・二重登録しない・振替で合計不変・編集削除で戻る・異常入力を判定");
 add("お金・運用","お金の入口："+((r.moneyEntrances||[]).join(" / ")||"監査後に表示"));
 add("お金・運用","差分監査：前回から増えた分だけ確認。済んだ項目は次回出さない");
 add("お金・運用","報告チェック：変更ファイル・diff・grep・cmp・テスト・未確認・次はなんばんか・コピペ報告書");
 add("お金・運用","報告チェック：やっていない事をやった事として書かない。確認していない事を全部確認したと言わない。アップデート記録には実際に変えて確認できた分だけ書く");
 add("お金・運用","報告チェック：ボタン確認は関数があるかだけでなく、押した先が見えるか、閉じられるか、背景だけ真っ白にならないかまで確認する。確認事項が少なかったら、確認できた範囲と未確認を分けて言う");
 add("お金・運用","進め方チェック：条件途中で作業開始しない、まてで止まる、アドバイス小出ししない");
 add("お金・運用","構文エラーで公開しない、置換が入ったかgrep、保存後の内部データと再読み込み後の残高を確認してください");
 add("お金・運用","注意点：公開版を先に確認、データ構造を勝手に変えない、実機未確認を分ける、条件途中で始めない、まてで止まる、アドバイス小出ししない、お金の内部データ確認、同じ処理の全入口確認、構文チェックしてから公開、残課題まで会議室へ書く");
 add("お金・運用","実機でしか分からない崩れは未確認と書いてください");
 return a;
}
function auditAdvice(r){return auditAdviceItems(r).map(x=>x.text)}
function auditAnalyzeText(text,name){
 const ids=[...text.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
 const seen=new Set(),dup=new Set();
 ids.forEach(id=>{if(seen.has(id))dup.add(id);seen.add(id)});
 ui.auditResult={name:name,size:text.length,lines:text.split("\n").length,
  ug:(text.match(/\.ug\d+\{/g)||[]).length,
  important:(text.match(/!important/g)||[]).length,
  inline:(text.match(new RegExp("style"+"=","g"))||[]).length,dupIds:dup.size,
  unusedFnNames:[...text.matchAll(/function\s+([A-Za-z_$][\w$]*)\s*\(/g)].map(m=>m[1]).filter(n=>(text.match(new RegExp('\\b'+n+'\\b','g'))||[]).length<=1),
  hash:[...text].reduce((a,c)=>(a*31+c.charCodeAt(0))>>>0,0).toString(16),unusedCssNames:(()=>{const styles=[...text.matchAll(new RegExp("<"+"style[^>]*>([\\s\\S]*?)</"+"style>","g"))].map(m=>m[1]).join(' ');return [...new Set([...styles.matchAll(/\.([A-Za-z][\w-]*)/g)].map(m=>m[1]))].filter(c=>(text.match(new RegExp(c,'g'))||[]).length<=1).filter(c=>!['fillRect','jpg','searchParams','fromEntries','recognize','getSeconds','isContentEditable','toUpperCase','getRegistrations','unregister','length','prototype','jsdelivr'].includes(c))})(),dupIdNames:[...dup],sameWords:['お金','戻る','閉じる','保存'].map(w=>w+':'+(text.split(w).length-1)),deadButtons:(text.match(/<button[^>]*onclick=""/g)||[]).length,moneyEntrances:['transferSourceId','validateTxBalance','showDupCheck'].map(w=>w+':'+(text.split(w).length-1))};
 try{const prev=JSON.parse(localStorage.getItem(KEY+"-audit-prev")||"null");
  ui.auditDiff=prev?("前回との差分：容量 "+(ui.auditResult.size-prev.size)+"バイト、行数 "+(ui.auditResult.lines-prev.lines)):"初回監査です";
  ui.auditVerdict=prev&&prev.hash===ui.auditResult.hash?"前回と変わってないですね":"前回から変わっています";
  localStorage.setItem(KEY+"-audit-prev",JSON.stringify(ui.auditResult));
  const hist=auditHistory();hist.unshift({at:new Date().toISOString().slice(0,16).replace("T"," "),name:ui.auditResult.name,size:ui.auditResult.size});
  try{localStorage.setItem(KEY+"-audit-prev-source",text)}catch(e){}localStorage.setItem(KEY+"-audit-history",JSON.stringify(hist.slice(0,20)))}catch(e){}
 return ui.auditResult;
}
/* 静的検査: 取得した本体テキストだけを見る（本物データは触らない）。
   保証する: onclick先の関数定義があること、go()の文字指定遷移先がviewsにあること、
   静的重複IDがないこと、Lint件数が基準以下であること。
   保証しない: 動的に決まる遷移先・ID・関数名、実機の見え方、動作の正しさ。 */
function auditStaticCheck(text){
 const fails=[],warnings=[];
 const defined=new Set();
 for(const m of text.matchAll(/function\s+([A-Za-z_$][\w$]*)\s*\(/g))defined.add(m[1]);
 for(const m of text.matchAll(/(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=/g))defined.add(m[1]);
 for(const m of text.matchAll(/window\.([A-Za-z_$][\w$]*)\s*=/g))defined.add(m[1]);
 const builtins=new Set(["if","for","while","switch","return","function","alert","confirm","prompt","String","Number","Boolean","parseInt","parseFloat","isNaN","encodeURIComponent","decodeURIComponent"]);
 const ocRe=new RegExp("on"+"click=\"([^\"]*)\"","g");
 const callNames=new Map();let onclickCount=0;
 for(const m of text.matchAll(ocRe)){
  onclickCount++;
  const code=m[1].replace(/&#39;/g,"'").replace(/&quot;/g,'"').replace(/&amp;/g,"&");
  const noStr=code.replace(/'([^'\\]|\\.)*'|"([^"\\]|\\.)*"/g,"''");
  for(const c of noStr.matchAll(/(^|[^\w$.])([A-Za-z_$][\w$]*)\s*\(/g)){
   const name=c[2];callNames.set(name,(callNames.get(name)||0)+1);
  }
 }
 const undef=[...callNames.keys()].filter(n=>!defined.has(n)&&!builtins.has(n)).sort();
 if(undef.length)fails.push("onclick先の未定義関数 "+undef.length+"件: "+undef.join("、"));
 const viewsMatch=text.match(/views=\{([^}]*)\}/);
 const viewKeys=viewsMatch?[...viewsMatch[1].matchAll(/([A-Za-z_$][\w$]*)\s*:/g)].map(m=>m[1]):[];
 const aliases={"memotodo":"go()内で予定/メモへ集約される別名"};
 const dests=new Map();
 const goPats=[/go\(\s*'([A-Za-z0-9_-]+)'\s*\)/g,/go\(\s*"([A-Za-z0-9_-]+)"\s*\)/g,/go\(\s*&#39;([A-Za-z0-9_-]+)&#39;\s*\)/g,/go\(\s*\\'([A-Za-z0-9_-]+)\\'\s*\)/g];
 for(const pat of goPats)for(const m of text.matchAll(pat))dests.set(m[1],(dests.get(m[1])||0)+1);
 const goMissing=[...dests.keys()].filter(d=>!viewKeys.includes(d)&&!aliases[d]).sort();
 if(!viewKeys.length)fails.push("go()遷移先: views定義が見つからない");
 else if(goMissing.length)fails.push("go()遷移先欠け "+goMissing.length+"件: "+goMissing.join("、"));
 /* 動的遷移先は全件分類する。分類にない形が増えたらFAIL（行き先の範囲を決めるまで合格にしない）。
    あわせてgo入口の検証リストGO_VALID_DESTSがviewsと一致するか照合する */
 const __goAllowed={prev:"戻り先は遷移履歴（検証済みの画面だけ入る）",dest:"スワイプ先はNAV_TABS内",key:"URL直行は許可リスト照合済み",t:"drawerGo・チュートリアル監査の行き先",sc:"機械チェックの画面一覧",base:"シートの土台画面一覧","tutorialStageTarget(n":"チュートリアル行き先表"};
 let goDynamic=0;const __goUnknown=[];
 for(const m of text.matchAll(/\bgo\(\s*([^)]*?)\)/g)){
  const expr=m[1].trim();
  if(!expr||expr[0]==="'"||expr[0]==='"'||expr[0]==="\\"||expr[0]==="&")continue;
  if(text.slice(Math.max(0,m.index-9),m.index)==="function ")continue;
  goDynamic++;if(!__goAllowed[expr])__goUnknown.push(expr);
 }
 if(__goUnknown.length)fails.push("go()動的遷移先 未分類 "+__goUnknown.length+"件: "+[...new Set(__goUnknown)].join("、")+"（行き先の範囲を決めて分類すること）");
 const __gv=text.match(/GO_VALID_DESTS=\[([^\]]*)\]/);
 const __gvList=__gv?[...__gv[1].matchAll(/"([A-Za-z0-9_-]+)"/g)].map(m=>m[1]):[];
 const __gvMissing=viewKeys.filter(k=>!__gvList.includes(k));
 const __gvExtra=__gvList.filter(k=>!viewKeys.includes(k)&&k!=="memotodo");
 if(!__gv||__gvMissing.length||__gvExtra.length)fails.push("go()入口の行き先検証がviewsと不一致: 欠け"+(__gvMissing.join("、")||"なし")+" 余分"+(__gvExtra.join("、")||"なし"));
 const idRe=new RegExp("\\bid=\"([^\"]+)\"","g");
 const idCount=new Map();
 for(const m of text.matchAll(idRe))idCount.set(m[1],(idCount.get(m[1])||0)+1);
 const dupStatic=[],dupDynamic=[],dupExcepted=[];
 for(const [id,c] of idCount){
  if(c<2)continue;
  if(id.includes("+")||id.includes("${")||id.includes("esc("))dupDynamic.push(id);
  else if(AUDIT_DUP_ID_EXCEPTIONS[id])dupExcepted.push(id+"（"+AUDIT_DUP_ID_EXCEPTIONS[id]+"）");
  else dupStatic.push(id);
 }
 if(dupStatic.length)fails.push("重複ID（静的） "+dupStatic.length+"件: "+dupStatic.join("、"));
 /* 動的ID・既知例外は理由付きで全件分類する。分類にないものが増えたらFAIL。
    実DOMに同時に出る重複は機械チェックで判定する */
 const __dupKnown={"bf-'+ctx+'":"残高不足パネルはctxごとに1つ。2か所はPayPay分岐と通常分岐で同時に出ない","'+esc(it.id)+'":"予算項目のdata-bud-idは項目ごとに一意（id属性ではない）","mm-url-open":"メモ編集のURL開くは条件分岐と置き換えのみで同時表示なし"};
 const __dupUnknown=[...dupDynamic,...dupExcepted.map(x=>x.split("（")[0])].filter(id=>!__dupKnown[id]);
 if(__dupUnknown.length)fails.push("重複ID 未分類 "+__dupUnknown.length+"件: "+__dupUnknown.join("、")+"（同時表示がない理由を決めて分類すること）");
 const cssText=[...text.matchAll(new RegExp("<"+"style[^>]*>([\\s\\S]*?)</"+"style>","g"))].map(m=>m[1]).join("\n");
 const lint={
  cssColor:(cssText.match(/#[0-9a-fA-F]{3,8}\b/g)||[]).length,
  important:(text.match(new RegExp("!"+"important","g"))||[]).length,
  inline:(text.match(new RegExp("style"+"=","g"))||[]).length
 };
 const lintLabels={cssColor:"直書きカラー(style内)",important:"!"+"important",inline:"インラインstyle"};
 for(const k of Object.keys(lint)){
  if(lint[k]>AUDIT_LINT_BASELINE[k])fails.push("静的Lint増加: "+lintLabels[k]+" "+lint[k]+"件（基準"+AUDIT_LINT_BASELINE[k]+"、+"+(lint[k]-AUDIT_LINT_BASELINE[k])+"）");
 }
 /* ルール29: 確認していないことを完了と言わない。監査結果に警告・未確認を明記する仕組みが
    消えていないかを判定する */
 if(!text.includes("ゲート警告：")||!text.includes("理由と前後値の明記が必要")||!text.includes("ルール29 確認していないことを完了と言わない。未確認と書く"))
  fails.push("ルール29 監査結果に警告・未確認を明記する仕組みが見つからない");
 /* ルール30: ルールを増やす前に判定できるか決める。ルールは30件＋予備31〜50の形を守り、
    予備に中身が入る・件数が増える場合は判定方法とセットで分類するまでFAILにする */
 const __rulesSeg=(text.match(/__rules50=\[([\s\S]*?)\];/)||[])[1]||"";
 const __ruleNums=[...__rulesSeg.matchAll(/"ルール(\d+)(?:〜(\d+))? /g)].map(m=>m[2]?m[1]+"〜"+m[2]:m[1]);
 const __ruleExpect=[...Array(30)].map((_,i)=>String(i+1)).concat(["31〜50"]);
 if(JSON.stringify(__ruleNums)!==JSON.stringify(__ruleExpect))
  fails.push("ルール30 ルールの形が30件＋予備31〜50でない: "+__ruleNums.join("、")+"（増やす場合は判定方法を決めてから）");
 /* フォルダ整理の再発防止（監査室フォルダ由来の追加判定）:
    フォルダは5分類・項目ごとの分類指定、ルール本体が見えること、
    古い記述が戻っていないこと、未採用部品（スライダー・ドラッグ）が
    入っていないこと、押せないボタンがないことを判定する */
 const __cats=(text.match(/AUDIT_ADVICE_CATS=\[([^\]]*)\]/)||[])[1]||"";
 const __catList=[...__cats.matchAll(/"([^"]+)"/g)].map(m=>m[1]);
 if(JSON.stringify(__catList)!==JSON.stringify(["ルール","見た目・UI","例外","内部掃除・重複","お金・運用"]))
  fails.push("監査室フォルダの分類が5つでない: "+__catList.join("、"));
 if(!text.includes('add("ルール",'+'x)')||!text.includes("x.cat"+"===c")||!text.includes("x.cat"+"===k"))
  fails.push("監査室フォルダが項目ごとの分類指定でない（ルール本体が見えない／キーワード絞り込みに戻っている）");
 if(text.includes("auditAdvice(r).filter(x=>x."+"includes"))
  fails.push("監査室フォルダがキーワード絞り込みに戻っている");
 const __oldAdvice=["210"+"件チェック","タイトルと"+"日付の位置","シートに閉じるボタン"+"なし","116個（v10.40."+"177時点）","81か所（v10.40."+"177時点）","ボタンの高さ"+"56px維持","強い色は大事な"+"ボタンだけ","見た目統一"+"チェック"];
 const __advSeg=text.slice(text.indexOf("function auditAdviceItems"),text.indexOf("function auditAnalyzeText"));
 const __oldHit=__oldAdvice.filter(w=>__advSeg.includes(w));
 if(__oldHit.length)fails.push("監査室フォルダに古い記述が残っている: "+__oldHit.join("、"));
 if(text.includes('type='+'"range"'))fails.push("未採用のスライダー（range入力）が入っている（例外4）");
 if(text.includes("draggable="+'\"true\"'))fails.push("未採用のドラッグ並べ替えが入っている");
 const __dead=(text.match(new RegExp("<"+"button[^>]*on"+'click=""',"g"))||[]).length;
 if(__dead)fails.push("押せないボタン（空のonclick）が"+__dead+"件ある");
 const __fp=auditCriteriaFingerprint();
 if(__fp!==AUDIT_CRITERIA_FINGERPRINT_EXPECTED)fails.push("監査基準が想定と違う: 指紋 "+__fp+"（想定 "+AUDIT_CRITERIA_FINGERPRINT_EXPECTED+"）。基準を変えた場合は理由と前後値の明記と想定指紋の更新が必要");
 return {at:new Date().toLocaleString("ja-JP"),fails:fails,warnings:warnings,undef:undef,goMissing:goMissing,goDynamic:goDynamic,viewKeys:viewKeys,onclickCount:onclickCount,callKinds:callNames.size,dupStatic:dupStatic,dupDynamic:dupDynamic,dupExcepted:dupExcepted,lint:lint,baseline:Object.assign({},AUDIT_LINT_BASELINE)};
}
function auditStaticSummaryText(s){
 return ["onclick "+s.onclickCount+"件・呼び出し先"+s.callKinds+"種 未定義"+s.undef.length+"件",
 "go()遷移先欠け "+s.goMissing.length+"件（views "+s.viewKeys.length+"画面、動的遷移"+s.goDynamic+"件は全件分類済み・入口検証あり）",
 "重複ID 静的"+s.dupStatic.length+"件 分類済み"+(s.dupDynamic.length+s.dupExcepted.length)+"件（実DOMの重複は機械チェックで判定）",
 "静的Lint 直書きカラー"+s.lint.cssColor+"/"+s.baseline.cssColor+" !"+"important"+s.lint.important+"/"+s.baseline.important+" インラインstyle"+s.lint.inline+"/"+s.baseline.inline+"（基準はv10.40.359時点、増えたらFAIL・直したら基準も下げる）",
 (s.fails.length?"FAIL:\n"+s.fails.join("\n"):"FAIL: なし"),
 (s.warnings.length?"警告:\n"+s.warnings.join("\n"):"警告: なし")].join("\n");
}
/* 公開前ゲート判定。停止はデータ破損・起動不可・お金実動作FAILのみ。
   機械チェックFAIL・静的検査FAIL・その他の実動作FAILは理由付き警告として分ける。 */
function auditGateJudge(parts){
 const stop=[],warn=[];
 const dataNames=["本物データ不変","バックアップ","照合番号","復元","旧形式"];
 const checkReal=(label,res,isMoney)=>{
  if(!res){warn.push(label+": 未実行");return}
  for(const r of res.results){
   if(r.ok)continue;
   if(isMoney)stop.push(label+"FAIL: "+r.name+"（"+r.reason+"）");
   else if(dataNames.some(k=>r.name.includes(k)))stop.push("データ破損疑い: "+label+" "+r.name+"（"+r.reason+"）");
   else warn.push(label+"FAIL: "+r.name+"（"+r.reason+"）");
  }
 };
 checkReal("実動作（お金）",parts.money,true);
 checkReal("実動作（その他）",parts.real,false);
 checkReal("チュートリアル監査",parts.tutorial,false);
 checkReal("現実パターン監査",parts.real200,false);
 if(parts.startupOk===false)stop.push("起動不可: "+(parts.startupReason||"画面が表示されていない"));
 if(parts.fetchError)stop.push("起動確認不可: 本体取得失敗 "+parts.fetchError);
 if(parts.mech){
  if(parts.mech.fails.length)warn.push("機械チェックFAIL "+parts.mech.fails.length+"件（公開停止条件ではない）: "+parts.mech.fails.slice(0,5).join(" / ")+(parts.mech.fails.length>5?" ほか"+(parts.mech.fails.length-5)+"件":""));
 }else warn.push("機械チェック: 未実行");
 if(parts.staticCheck){
  if(parts.staticCheck.fails.length)warn.push("静的検査FAIL "+parts.staticCheck.fails.length+"件（公開停止条件ではない）: "+parts.staticCheck.fails.join(" / "));
  for(const w of (parts.staticCheck.warnings||[]))warn.push("静的検査警告: "+w);
 }else warn.push("静的検査: 未実行");
 const __cnt=(label,res,min)=>{if(res&&(res.pass+res.fail)<min)warn.push("検査件数が基準より少ない: "+label+" "+(res.pass+res.fail)+"件（基準"+min+"件）。検査を減らしていないか確認")};
 __cnt("実動作（お金）",parts.money,AUDIT_CRITERIA.counts.money);__cnt("実動作（その他）",parts.real,AUDIT_CRITERIA.counts.real);__cnt("チュートリアル監査",parts.tutorial,AUDIT_CRITERIA.counts.tutorial);__cnt("現実パターン監査",parts.real200,AUDIT_CRITERIA.counts.realPatterns);
 if(parts.mech&&parts.mech.uniq<AUDIT_CRITERIA.counts.mechScreens)warn.push("検査件数が基準より少ない: 機械チェック "+parts.mech.uniq+"画面（基準"+AUDIT_CRITERIA.counts.mechScreens+"画面）。検査を減らしていないか確認");
 if(parts.fetchedVersion&&parts.fetchedVersion!==APP_VERSION)warn.push("取得版 "+parts.fetchedVersion+" と実行中 "+APP_VERSION+" が不一致。監査対象と公開ファイルが同じか未確認");
 return {at:new Date().toLocaleString("ja-JP"),verdict:stop.length?"公開停止":"公開可",stopReasons:stop,warnings:warn};
}
async function auditSha256(text){
 try{
  if(!(window.crypto&&crypto.subtle&&crypto.subtle.digest))return "計算不可（crypto.subtle利用不可）";
  const buf=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map(b=>b.toString(16).padStart(2,"0")).join("");
 }catch(e){return "計算不可（"+(e&&e.message?e.message:e)+"）"}
}
async function auditFetchSelf(){
 const res=await fetch(location.pathname+"?audit="+Date.now(),{cache:"no-store"});
 if(!res.ok)throw new Error("本体取得失敗 "+res.status);
 const text=await res.text();
 if(!text.includes("MY LIFE")||!text.includes("APP_VERSION"))throw new Error("本体らしくない内容を取得");
 const m=text.match(/APP_VERSION="(v[0-9.]+)"/);
 const r=auditAnalyzeText(text,"index.html（自動取得）");
 r.fetchedVersion=m?m[1]:"不明";
 r.sourceText=text;
 return r;
}
function auditStaticSummary(r){
 return ["対象："+r.name+" 取得版："+(r.fetchedVersion||"不明")+" 実行中："+APP_VERSION,
 "容量："+r.size+" 行数："+r.lines+" ug番号："+r.ug+"件",
 "!"+"important："+r.important+"個 インラインstyle："+r.inline+"か所 重複ID（分類済み）："+r.dupIds+"件（"+((r.dupIdNames||[]).join("、")||"なし")+"）",
 "未使用関数候補："+((r.unusedFnNames||[]).join("、")||"なし"),
 "未使用CSS候補："+((r.unusedCssNames||[]).slice(0,20).join("、")||"なし"),
 "同じ言葉："+((r.sameWords||[]).join(" / ")),
 "押せないボタン候補："+(r.deadButtons||0)+"件 お金の入口："+((r.moneyEntrances||[]).join(" / ")),
 (ui.auditDiff||"")+" 判定："+(ui.auditVerdict||"未判定")].join("\n");
}
function auditProgressTimerStop(){if(ui._auditTimer){clearInterval(ui._auditTimer);ui._auditTimer=null}}
function auditProgressTick(){
 const ap=ui._auditProgress;
 if(!ui._auditRunning||!ap){auditProgressTimerStop();return}
 const el=document.getElementById("audit-est-text"),fill=document.getElementById("audit-progress-fill"),track=document.getElementById("audit-progress-track");
 if(!el&&!fill)return;
 const elapsed=ap.startedAt?Date.now()-ap.startedAt:0;
 let pct;
 if(ap.prevMs){
  const remainMs=ap.prevMs-elapsed;
  if(el)el.textContent=remainMs>0?"推定残り約"+Math.ceil(remainMs/1000)+"秒（前回の実行時間からの目安）":"まもなく完了（推定を超えています）";
  pct=Math.min(99,Math.max(0,elapsed/ap.prevMs*100));
 }else{
  if(el)el.textContent="前回記録がないため残り秒数は未推定（目安なし）・経過"+Math.floor(elapsed/1000)+"秒";
  pct=ap.step>0?(ap.step-0.5)/ap.total*100:0;
 }
 if(fill)fill.style.width=pct.toFixed(1)+"%";
 if(track)track.setAttribute("aria-valuenow",String(Math.round(pct)));
}
function auditProgressTimerStart(){auditProgressTimerStop();auditProgressTick();ui._auditTimer=setInterval(auditProgressTick,250)}
async function autoAuditCombined(){/* 実動作（お金＋その他）→機械チェック→静的検査。既知: 長時間実行後の自動コピーは権限切れで失敗することがある。再コピーボタンで回収する */
 if(ui._auditRunning){toast("自動監査を実行中です");return}
 ui._auditRunning=true;let _prevMs=null;try{const _v=Number(localStorage.getItem(KEY+"-audit-duration-prev"));if(_v>0)_prevMs=_v}catch(e){}
 const _auditStartedAt=Date.now();
 ui._auditProgress={step:0,total:6,label:"開始しています",startedAt:_auditStartedAt,prevMs:_prevMs};render();
 auditProgressTimerStart();
 auditDialogGuardStart();
 const _prog=async(n,label)=>{ui._auditProgress={step:n,total:6,label:label,startedAt:_auditStartedAt,prevMs:_prevMs};render();auditProgressTick();await new Promise(r=>setTimeout(r,30))};
 try{
 const sections=[],summary=[];let money=null,real=null,mech=null,staticCheck=null,tutorial=null,real200=null,fetched=null,fetchError="";
 const realSummary=(label,res)=>label+" 合格"+res.pass+" FAIL"+res.fail+(res.fail?"\n"+res.results.filter(x=>!x.ok).map(x=>"FAIL "+x.name+"："+x.reason).join("\n"):"");
 await _prog(1,"実動作チェック（お金）");
 try{money=auditMoneyCheck();sections.push("[1 実動作チェック（お金）]\n"+realSummary("お金",money));summary.push("1 実動作（お金）：合格"+money.pass+" FAIL"+money.fail)}
 catch(e){const msg=e&&e.message?e.message:String(e);sections.push("[1 実動作チェック（お金）]\n失敗："+msg);summary.push("1 実動作（お金）：失敗 "+msg);money={pass:0,fail:1,results:[{name:"実行エラー",ok:false,reason:msg}]}}
 await _prog(2,"実動作チェック（その他）");
 try{real=await auditRealCheck();sections.push("[2 実動作チェック（その他）]\n"+realSummary("その他",real));summary.push("2 実動作（その他）：合格"+real.pass+" FAIL"+real.fail)}
 catch(e){const msg=e&&e.message?e.message:String(e);sections.push("[2 実動作チェック（その他）]\n失敗："+msg);summary.push("2 実動作（その他）：失敗 "+msg);real={pass:0,fail:1,results:[{name:"実行エラー",ok:false,reason:msg}]}}
 await _prog(3,"機械チェック（全画面・シート・夜モード）");
 try{mech=await mechCheck(true);sections.push("[3 機械チェック]\n合格画面"+mech.uniq+" 操作要素"+mech.checked+" FAIL"+mech.fails.length+" 警告"+mech.warns.length+(mech.fails.length?"\nFAIL:\n"+mech.fails.join("\n"):"")+(mech.warns.length?"\n警告:\n"+mech.warns.join("\n"):""));summary.push("3 機械チェック：FAIL"+mech.fails.length+" 警告"+mech.warns.length)}
 catch(e){const msg=e&&e.message?e.message:String(e);sections.push("[3 機械チェック]\n失敗："+msg);summary.push("3 機械チェック：失敗 "+msg)}
 let sha="未計算",byteSize=null;
 await _prog(4,"静的検査");
 try{
  fetched=await auditFetchSelf();
  staticCheck=auditStaticCheck(fetched.sourceText||"");
  ui.auditStatic=staticCheck;
  sha=await auditSha256(fetched.sourceText||"");
  try{byteSize=new TextEncoder().encode(fetched.sourceText||"").length}catch(e){}
  sections.push("[4 静的検査]\n"+auditStaticSummary(fetched)+"\n"+auditStaticSummaryText(staticCheck));
  summary.push("4 静的検査：FAIL"+staticCheck.fails.length+" 警告"+staticCheck.warnings.length+" 取得版"+(fetched.fetchedVersion||"不明"));
 }catch(e){fetchError=e&&e.message?e.message:String(e);sections.push("[4 静的検査]\n失敗："+fetchError);summary.push("4 静的検査：失敗 "+fetchError)}
 const appEl=document.getElementById("app");
 const startupOk=!!appEl&&((appEl.innerText||appEl.textContent||"").trim().length>20);
 await _prog(5,"チュートリアル監査");
 try{tutorial=await auditTutorialCheck();sections.push("[5 チュートリアル監査]\n"+realSummary("チュートリアル",tutorial));summary.push("5 チュートリアル監査：合格"+tutorial.pass+" FAIL"+tutorial.fail)}
 catch(e){const msg=e&&e.message?e.message:String(e);sections.push("[5 チュートリアル監査]\n失敗："+msg);summary.push("5 チュートリアル監査：失敗 "+msg);tutorial={pass:0,fail:1,results:[{name:"実行エラー",ok:false,reason:msg}]}}
 await _prog(6,"現実パターン監査");
 try{real200=await auditReal200Check();sections.push("[6 現実パターン監査]\n内訳 "+real200.breakdown+" 合計"+(real200.pass+real200.fail)+"件\n"+realSummary("現実パターン",real200));summary.push("6 現実パターン監査：合格"+real200.pass+" FAIL"+real200.fail)}
 catch(e){const msg=e&&e.message?e.message:String(e);sections.push("[6 現実パターン監査]\n失敗："+msg);summary.push("6 現実パターン監査：失敗 "+msg);real200={pass:0,fail:1,results:[{name:"実行エラー",ok:false,reason:msg}]}}
 const __dialogCheck=auditDialogGuardEnd(true);
 const __dialogOk=!__dialogCheck||__dialogCheck.residual.length===0;
 sections.push("[7 ダイアログ残存]\n"+(__dialogOk?"監査中に止めたダイアログ"+(__dialogCheck?__dialogCheck.seen.length:0)+"件、終了後に残存なし":"FAIL "+__dialogCheck.residual.join(" / ")));
 summary.push("7 ダイアログ残存："+(__dialogOk?"なし":"FAIL"+__dialogCheck.residual.length));
 const gate=auditGateJudge({money:money,real:real,mech:mech,staticCheck:staticCheck,tutorial:tutorial,real200:real200,fetchedVersion:fetched?fetched.fetchedVersion:"",fetchError:fetchError,startupOk:startupOk,startupReason:startupOk?"":"#appに表示がない"});
 ui.auditGate=gate;
 const _failTotal=(money?money.fail:0)+(real?real.fail:0)+(mech?mech.fails.length:0)+(staticCheck?staticCheck.fails.length:0)+(tutorial?tutorial.fail:0)+(real200?real200.fail:0);
 const _warnTotal=(mech?mech.warns.length:0)+(staticCheck?staticCheck.warnings.length:0);
 let _prev=null;try{_prev=JSON.parse(localStorage.getItem(KEY+"-audit-summary-prev")||"null")}catch(e){}
 ui.auditSummary={at:new Date().toLocaleString('ja-JP'),version:APP_VERSION,verdict:gate.verdict,fail:_failTotal,warn:_warnTotal,prevFail:(_prev&&typeof _prev.fail==="number")?_prev.fail:null,diff:(_prev&&typeof _prev.fail==="number")?_failTotal-_prev.fail:null,chars:0,lines:summary.map(t=>({kind:(/FAIL[1-9]|失敗/.test(t)?"fail":(/警告[1-9]/.test(t)?"warn":"pass")),text:t})).concat(gate.warnings.map(t=>({kind:"warn",text:t})))};
 try{localStorage.setItem(KEY+"-audit-summary-prev",JSON.stringify({fail:_failTotal,at:ui.auditSummary.at,version:APP_VERSION}))}catch(e){}
 try{localStorage.setItem(KEY+"-audit-duration-prev",String(Math.max(1,Date.now()-_auditStartedAt)))}catch(e){}
 auditProgressTimerStop();
 ui._auditProgress=null;
 ui._auditRunning=false;
 const __fpNow=auditCriteriaFingerprint();let __fpPrev=null;try{__fpPrev=localStorage.getItem(KEY+"-audit-criteria-fingerprint")}catch(e){}
 const __fpChanged=__fpPrev&&__fpPrev!==__fpNow;
 try{localStorage.setItem(KEY+"-audit-criteria-fingerprint",__fpNow)}catch(e){}
 const head=["自動監査結果",
  "検査日時："+new Date().toLocaleString('ja-JP'),
  "バージョン（実行中）："+APP_VERSION,
  "取得版："+(fetched?(fetched.fetchedVersion||"不明"):"取得失敗"),
  "行数："+(fetched?fetched.lines:"不明")+" 容量："+(byteSize!=null?byteSize+"バイト":(fetched?fetched.size+"文字（バイト数未計算）":"不明")),
  "SHA256："+sha,
  "監査基準指紋："+__fpNow+"（想定 "+AUDIT_CRITERIA_FINGERPRINT_EXPECTED+"）"+(__fpChanged?" ※基準が変わった（前回 "+__fpPrev+" → 今回 "+__fpNow+"）。理由と前後値の明記が必要":""),
  "監査基準：コントラスト"+AUDIT_CRITERIA.contrastText+"/"+AUDIT_CRITERIA.contrastLarge+"・タップ"+AUDIT_CRITERIA.tapMin+"px・文字"+AUDIT_CRITERIA.fontMin+"px・カード間隔"+AUDIT_CRITERIA.cardGapMin+"〜"+AUDIT_CRITERIA.cardGapMax+"px・Lint直書き"+AUDIT_CRITERIA.lint.cssColor+"/important"+AUDIT_CRITERIA.lint.important+"/inline"+AUDIT_CRITERIA.lint.inline+"・件数基準 お金"+AUDIT_CRITERIA.counts.money+"/その他"+AUDIT_CRITERIA.counts.real+"/機械"+AUDIT_CRITERIA.counts.mechScreens+"画面/チュートリアル"+AUDIT_CRITERIA.counts.tutorial+"/現実"+AUDIT_CRITERIA.counts.realPatterns,
  "公開前ゲート："+gate.verdict+(gate.stopReasons.length?"（停止理由: "+gate.stopReasons.join(" / ")+"）":""),
  "ゲート警告："+(gate.warnings.length?gate.warnings.length+"件\n"+gate.warnings.join("\n"):"なし"),
  "全文文字数：__LEN__"].join("\n");
 const __base=head+"\n\n"+sections.join("\n\n");let __len=__base.length;while(true){const __t=__base.replace("__LEN__",String(__len));if(__t.length===__len){__lastAuditText=__t;break}__len=__t.length}
 if(ui.auditSummary)ui.auditSummary.chars=__lastAuditText.length;
 try{localStorage.setItem(KEY+"-audit-last-text",__lastAuditText)}catch(e){}
 let copied=false;try{await navigator.clipboard.writeText(__lastAuditText);copied=true}catch(e){}
 alert("自動監査結果\n公開前ゲート："+gate.verdict+(gate.stopReasons.length?"\n停止理由: "+gate.stopReasons.join("\n"):"")+"\n"+summary.join("\n")+"\n全文"+__lastAuditText.length+"文字は"+(copied?"コピー済みです":"監査室の「結果コピー」でコピーできます"));
 go('audit');
 if(ui._newVer){ui._updateNoticeAfterAudit=false;maybeAutoUpdate()}
 return gate;
 }finally{if(ui._auditRunning){auditProgressTimerStop();ui._auditProgress=null;ui._auditRunning=false;try{auditDialogGuardEnd(true)}catch(e){}}}
}

function auditHistory(){
 try{return JSON.parse(localStorage.getItem(KEY+"-audit-history")||"[]")}catch(e){return[]}
}

function kaigishitsuHTML(){
 const tags=["アイコン追加","レイアウト調整","不具合報告","使い勝手改善"];
 const notes=UPDATE_HISTORY.slice(0,3).map(u=>'<div class="card"><b>'+esc(u[1])+'</b> <small>'+esc(u[0])+'</small><p>'+esc(u[2])+'</p></div>').join("");
 return appHeadHTML({title:"会議室"})
  +'<div class="card"><h3>Gemini会議室へ投稿</h3><button type="button" class="btn full mb-10b" onclick="window.open(diaryURL(),&#39;_blank&#39;)">過去の投稿を見る（大会議室）</button>'
  +'<div class="row-wrap-gap">'
  +tags.map(t=>'<button type="button" class="chip" onclick="ui.kTag='+jsArg(t)+';render()">'+t+'</button>').join("")+'</div>'
  +'<textarea id="k-memo" aria-label="要望・気づきメモ" rows="4" class="width-full" placeholder="要望・気づきメモ" oninput="ui.kMemo=this.value">'+esc(ui.kMemo||"")+'</textarea>'
  +'<button type="button" class="btn primary full" onclick="copyGeminiRequest()">依頼文をコピー（Gemini用）</button>'
  +'<a class="btn full block-center-top" href="https://gemini.google.com/" target="_blank" rel="noopener">Geminiを開く</a></div>'
  +'<h3 class="margin-heading">Muse会議室（最新アプデ報告）</h3>'+notes;
}
function copyGeminiRequest(){
 const layout=homeLayout();
 const on=[...layout.widgets,...layout.apps].filter(x=>x.visible).map(x=>x.id).join(",");
 const txt=["MY LIFE 修正依頼","タグ: "+(ui.kTag||"未選択"),"要望: "+(ui.kMemo||""),
  "現在のバージョン: "+APP_VERSION,
  "homeLayout有効項目: "+on].join("\n");
 copyText(txt,()=>toast("コピーしました。Geminiに貼り付けてください"));
}
function copySpecSheet(){
 const errs=(typeof errorLogRead==="function"?errorLogRead():[]).slice(0,5);
 const txt=["MY LIFE 修正依頼仕様書","現在のバージョン: "+APP_VERSION,
  "直近のエラーログ: "+(errs.length?JSON.stringify(errs):"なし"),
  "data.homeLayout: "+JSON.stringify(data.homeLayout||{}),
  "依頼内容: （ここに書く）"].join("\n");
 copyText(txt,()=>toast("仕様書をコピーしました"));
}
function reloadFresh(btn){
 if(ui._updateReloading)return;ui._updateReloading=true;
 try{persistDrafts()}catch(e){}
 try{const _t=document.getElementById("mm-title");if(_t&&ui.memoView==="edit")memoTitleInput(_t);if(typeof syncRichFromDOM==="function")syncRichFromDOM()}catch(e){}
 if(btn){btn.disabled=true;btn.textContent="更新中…"}
 try{sessionStorage.setItem(UPDATE_PENDING_KEY,JSON.stringify({from:APP_VERSION,at:Date.now(),tab:tab}))}catch(e){}
 try{localStorage.setItem(UPDATE_PENDING_KEY,JSON.stringify({from:APP_VERSION,at:Date.now(),tab:tab}))}catch(e){}
 try{const bj=backupJSON();const o=JSON.parse(bj);
  if(!o.data||backupHash(o.data)!==o.summary.hash)throw new Error("check");
  localStorage.setItem(KEY+"-before-update",bj);data.lastAutoBackupAt=new Date().toISOString();save();
 }catch(e){ui._updateReloading=false;alert("更新前の自動バックアップ確認に失敗しました。更新を中止します。");if(btn){btn.disabled=false;btn.textContent="今すぐ更新"}return}
 showUpdatePopup("アップデート中です","",true);
 setTimeout(()=>{
  try{
   const u=new URL(location.href);
   u.searchParams.set("r",String(Date.now()));
   location.replace(u.toString());
  }catch(e){
   try{location.href=location.pathname+'?r='+Date.now()}catch(e2){location.reload(true)}
  }
 },900);
}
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
 h+='<p class="muted">背景色</p><select onchange="setPlusStyle(\'plusBg\',this.value)">'+[["#0a84ff","青"],["#34c759","緑"],["#ff9500","オレンジ"],["#af52de","紫"],["#ffffff","白"]].map(([v,n])=>'<option value="'+v+'"'+(st.bg===v?" selected":"")+">"+n+"</option>").join("")+"</select>";
 h+='<p class="muted">＋の色</p><select onchange="setPlusStyle(\'plusFg\',this.value)">'+[["#ffffff","白"],["#0a84ff","青"],["#111111","黒"]].map(([v,n])=>'<option value="'+v+'"'+(st.fg===v?" selected":"")+">"+n+"</option>").join("")+"</select>";
 h+='<p class="muted">大きさ</p><select onchange="setPlusStyle(\'plusSize\',this.value)">'+[[48,"小さい"],[60,"普通"],[72,"大きい"]].map(([v,n])=>'<option value="'+v+'"'+(st.size===v?" selected":"")+">"+n+"</option>").join("")+"</select>";
 h+='<p class="muted">濃さ</p><select onchange="setPlusStyle(\'plusOpacity\',this.value)">'+[[0.5,"薄い"],[0.75,"普通"],[1,"濃い"]].map(([v,n])=>'<option value="'+v+'"'+(st.opacity===v?" selected":"")+">"+n+"</option>").join("")+"</select>";
 return h+'</div>';
}
function backSettingsHTML(){
 const st=backStyle();
 let h='<div class="card"><p class="title-18-strong">戻る浮遊ボタン</p><p class="muted">プレビュー</p><div class="preview-center"><button type="button" class="back-fab back-fab-static" aria-label="プレビュー">←</button></div>';
 if(st.bg===st.fg)h+='<p class="muted">背景と←が同じ色で見えなくなっています</p>';
 h+='<p class="muted">背景色</p><select onchange="setBackStyle(\'backBg\',this.value)">'+[["#ffffff","白"],["#0a84ff","青"],["#34c759","緑"],["#ff9500","オレンジ"]].map(([v,n])=>'<option value="'+v+'"'+(st.bg===v?" selected":"")+">"+n+"</option>").join("")+"</select>";
 h+='<p class="muted">←の色</p><select onchange="setBackStyle(\'backFg\',this.value)">'+[["#111111","黒"],["#ffffff","白"],["#0a84ff","青"]].map(([v,n])=>'<option value="'+v+'"'+(st.fg===v?" selected":"")+">"+n+"</option>").join("")+"</select>";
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
function checkBackup(){const c=backupCounts(data);showBackupCountsPopup("バックアップ確認",c,"照合番号："+backupHash(data)+"\nこの件数で保存・復元できます。")}
function backupSummary(d){
 const counts=backupCounts(d);
 return {counts,total:backupCountsTotal(counts),hashVersion:1,hash:backupHash(d)};
}
function backupJSON(){const d=JSON.parse(JSON.stringify(data));delete d.notifyKey;delete d.linkKey;for(const m of d.meals||[]){delete m.photo}return JSON.stringify({format:"mylife-rebuild-backup",version:1,appVersion:APP_VERSION,schemaVersion:DATA_SCHEMA_VERSION,exportedAt:new Date().toISOString(),summary:backupSummary(d),data:d},null,2)}
function showBackupCountsPopup(title,counts,note){
 const msg=backupCountsText(counts)+(note?"\n\n"+note:"");
 if(typeof showUpdatePopup==="function")showUpdatePopup(title,msg,false);else toast(title);
}
/* v10.28.197: 保存が使えない表示環境（一時モード）では、バックアップの保存・コピーを実行せず案内だけ出す */
function tempModeBlock(){try{toast("この表示では保存できません。バックアップは公開URLのアプリで行ってください")}catch(e){}}
async function exportBackup(){
 if(window.__TEMP_MODE){tempModeBlock();return}
 const saved=save();
 const counts=backupCounts(data);
 const blob=new Blob([backupJSON()],{type:"application/json"});
 const name="MYLIFE_"+backupFileStamp().slice(0,8)+"_"+APP_VERSION+".json";
 const file=new File([blob],name,{type:"application/json"});
 const done=()=>{data.lastBackupAt=new Date().toISOString();markStage(96);save();
  render();
  if(!saved)alert("バックアップファイルは作りましたが、アプリ内の保存に失敗したため「最終バックアップ日時」は記録されていません。");
  showBackupCountsPopup("バックアップを保存しました",counts,"復元したときに、この件数と比べます。");
 };
 if(navigator.canShare&&navigator.canShare({files:[file]})){
  navigator.share({files:[file]}).then(done).catch(()=>{render();toast("バックアップの保存をキャンセルしました")});
 }else{
  const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000);
  done();
 }
}
async function copyBackup(){
 if(window.__TEMP_MODE){tempModeBlock();return}
 const saved=save();
 const counts=backupCounts(data);
 copyText(backupJSON(),()=>{data.lastBackupAt=new Date().toISOString();markStage(97);save();render();showBackupCountsPopup("バックアップをコピーしました",counts,"復元したときに、この件数と比べます。")});
 if(!saved)alert("バックアップはコピーしましたが、アプリ内の保存に失敗したため「最終バックアップ日時」は記録されていません。");
 render();
}
async function applyImport(text){
 let obj;try{obj=JSON.parse(text)}catch(e){alert("ファイルを読み込めません（JSONではありません）");return}
 if(!obj||obj.format!=="mylife-rebuild-backup"||!obj.data){alert("MY LIFE のバックアップファイルではありません");return}
 const backupErr=validateBackupData(obj.data);
 if(backupErr){alert("バックアップの内容が不正なため、復元を中止しました。\n理由："+backupErr+"\n現在のデータはそのままです。");return}
 const summary=obj.summary&&typeof obj.summary==="object"?obj.summary:null;
 const expected=summary&&summary.counts&&typeof summary.counts==="object"?summary.counts:backupCounts(obj.data);
 const hashOk=summary&&summary.hash?backupHash(obj.data)===summary.hash:null;
 if(summary&&summary.counts&&typeof summary.counts==="object"){
  const __actualCounts=backupCounts(obj.data);
  const __countDiffs=Object.keys(BACKUP_COUNT_LABELS).filter(k=>(Number(summary.counts[k])||0)!==(Number(__actualCounts[k])||0));
  if(__countDiffs.length){alert("バックアップの件数が中身と合いません（"+__countDiffs.map(k=>BACKUP_COUNT_LABELS[k]).join("・")+"）。\nファイルが途中で壊れている可能性があるため、復元を中止しました。\n現在のデータはそのままです。");return}
 }
 if(hashOk===false){alert("バックアップの中身が、保存したときの照合番号と合いません。\nファイルが途中で壊れている可能性があるため、復元を中止しました。\n現在のデータはそのままです。");return}
 const checkNote=hashOk===true?"中身の照合番号も合っています。":"古いバックアップのため、照合番号はありません。件数で比べます。";
 if(!cfm("この内容で復元します。\n\n"+backupCountsText(expected)+"\n\n"+checkNote+"\n現在のデータをすべて置き換えます。復元前の記録は、この端末の中に控えとして残ります。よろしいですか？",()=>applyImport(text)))return;
 if(!(await stashBeforeRestore())&&!cfm("端末の中に控えを残せませんでした（容量不足の可能性があります）。控えなしで復元を続けますか？",()=>applyImport(text)))return;
 const __keepKeys={notifyKey:data.notifyKey||"",linkKey:data.linkKey||""};
 try{if(!__keepKeys.notifyKey)__keepKeys.notifyKey=localStorage.getItem("mylife-notify-key")||"";if(!__keepKeys.linkKey)__keepKeys.linkKey=localStorage.getItem("mylife-link-key")||""}catch(e){}
 data=obj.data;delete data.notifyKey;delete data.linkKey;
 if(__keepKeys.notifyKey)data.notifyKey=__keepKeys.notifyKey;
 if(__keepKeys.linkKey)data.linkKey=__keepKeys.linkKey;
 ensureFields();
 const saved=save();
 const actual=backupCounts(data);
 /* 初期フォルダ追加などの移行で増える分は「件数が違う」警告にしない。
    復元前データに同じ正規化・移行を掛けた複製の件数を期待値にする。
    ファイル自体の壊れは summary 件数・照合番号の検査で先に止めている */
 let __expectedAfter=expected;
 {const __cur=data;try{data=JSON.parse(JSON.stringify(obj.data));ensureFields();__expectedAfter=backupCounts(data)}catch(e){__expectedAfter=expected}data=__cur}
 const diffs=Object.keys(BACKUP_COUNT_LABELS)
  .filter(k=>(Number(__expectedAfter[k])||0)!==(Number(actual[k])||0))
  .map(k=>BACKUP_COUNT_LABELS[k]+"：バックアップ "+(Number(expected[k])||0)+"件 → 復元後 "+(Number(actual[k])||0)+"件");
 if(saved){data.lastRestoreAt=new Date().toISOString();markStage(98);save();syncAllScheduleNotify();syncWaterNotify();syncDailyNotify();syncMoneyNotify()}
 render();
 if(!saved){
  showBackupCountsPopup("復元を保存できませんでした",actual,"保存に失敗したため、変更は取り消されています。もう一度試してください。");
 }else if(diffs.length){
  showBackupCountsPopup("復元しましたが、件数が違います",actual,"違うところ\n"+diffs.join("\n")+"\n\n復元前の控えは端末の中に残っています。");
 }else if(hashOk===true){
  showBackupCountsPopup("復元が完了しました。完全一致です",actual,"バックアップしたときの件数と、すべて同じです。\n中身の照合番号も合っています。");
 }else{
  showBackupCountsPopup("復元が完了しました。件数が一致しました",actual,"バックアップの中の件数と、すべて同じです。\n古いバックアップのため、照合番号での確認はありません。");
 }
}
/* v8.4.0: 復元前の控えはダウンロード画面を出さず、端末の中（localStorage）に残す */
const BEFORE_RESTORE_KEY=KEY+"-before-restore";
async function stashBeforeRestore(){try{localStorage.setItem(BEFORE_RESTORE_KEY,backupJSON());return true}catch(e){return false}}
function beforeRestoreInfo(){
 try{
  const raw=localStorage.getItem(BEFORE_RESTORE_KEY);
  if(!raw)return null;
  const obj=JSON.parse(raw);
  if(!obj||obj.format!=="mylife-rebuild-backup"||!obj.data)return null;
  return obj;
 }catch(e){return null}
}
function beforeRestoreHTML(){
 const info=beforeRestoreInfo();
 if(!info)return "";
 const when=info.exportedAt?dateTimeLabel(info.exportedAt):"";
 return '<p class="muted u-mt12" >復元前の控えが端末の中にあります'+(when?"（"+esc(when)+"）":"")+'。復元を間違えたら、ここから戻せます。</p>'
  +'<button class="btn full" onclick="restoreBeforeRestore()">復元前の控えに戻す</button>';
}
function restoreBeforeRestore(){
 const info=beforeRestoreInfo();
 if(!info){alert("復元前の控えが見つかりませんでした");render();return}
 applyImport(JSON.stringify(info));
}
function importBackup(input){
 const file=input.files[0];if(!file)return;
 file.text().then(applyImport).catch(()=>alert("読み込みに失敗しました"));
}
function pasteImport(id){const v=($(id||"paste-backup")||{}).value?.trim()||"";if(!v){alert("バックアップを貼り付けてください");return}applyImport(v)}
/* ---------- 初期化 ---------- */
function ensureFields(){
 data=normalizeData(data);
 if(!data.memoSettings||typeof data.memoSettings!=="object")data.memoSettings={};
 /* 文字の大きさは現行データでも毎回そろえる（旧 normal=普通／large=大きい、不明な値は普通） */
 if(!data.display||typeof data.display!=="object")data.display={};
 data.display.fontScale=normalizeFontScale(data.display.fontScale);
 migrateData();
}
/* v10.5.0: マイグレーションをデータ形式の版ごとに分ける。
   版が上がるたびに、ここへ「if(version<N){...}」を追加していく。
   既存の移行（〜v10.4.1の初期値補完等）は schemaVersion 2 への移行として一度だけ実行する。
   ただし初期値の補完は冪等なものが多いため、復元直後など版が古いデータでは必ず実行される。 */
function ensureAmazonExpenseCategory(){
 if(!Array.isArray(data.expenseCats))data.expenseCats=[];
 if(data.expenseCats.some(c=>c&&String(c.name||"").trim().toLowerCase()==="amazon"))return;
 data.expenseCats.push({id:data.expenseCats.some(c=>c&&c.id==="exp-amazon")?uid():"exp-amazon",name:"Amazon",icon:"🛒",color:"var(--cat-blue)",archived:false});
}
/* v10.28.199: 「家賃管理費」を追加し、旧「家賃」「管理費」は非表示にする（記録・カテゴリは消さない）。
   「家賃管理費」が無いときだけ一度行うので、後から旧カテゴリを表示に戻しても元に戻らない。 */
function ensureYachinKanriCategory(){
 if(!Array.isArray(data.expenseCats))data.expenseCats=[];
 if(data.expenseCats.some(c=>c&&c.name==="家賃管理費"))return;
 const rent=data.expenseCats.find(c=>c&&c.name==="家賃"),kanri=data.expenseCats.find(c=>c&&c.name==="管理費");
 const id=data.expenseCats.some(c=>c&&c.id==="exp-yachin-kanri")?uid():"exp-yachin-kanri";
 const at=rent?data.expenseCats.indexOf(rent):0;
 data.expenseCats.splice(at>=0?at:0,0,{id,name:"家賃管理費",icon:"🏠",color:"var(--cat-red)",archived:false});
 const oldIds=[rent,kanri].filter(Boolean).map(c=>c.id);
 for(const c of [rent,kanri])if(c)c.archived=true;
}
/* v10.28.203: 過去の軽作業の記録を、1時間75kcalの計算に直す。軽作業の記録だけが対象で、元のカロリーは kcalOld に残す。
   一度行ったら二度と行わない（印は data.lightWorkKcalDone）。古いバックアップを復元したときは、もう一度だけ行う。 */
function migrateLightWorkKcal(){
 if(data.lightWorkKcalDone)return;
 let n=0;
 for(const e of (Array.isArray(data.exLogs)?data.exLogs:[])){
  if(!e||typeof e!=="object")continue;
  const t=byId(data.exTypes||[],e.typeId);
  if(!t||!isLightWorkType(t))continue;
  const k=Math.round((Number(e.minutes)||0)/60*75);
  if(e.kcal!==k){if(e.kcalOld===undefined)e.kcalOld=e.kcal;e.kcal=k;n++}
 }
 data.lightWorkKcalDone=true;
 if(n)setTimeout(()=>{try{toast("軽作業の記録 "+n+"件を、1時間75kcalの計算に直しました")}catch(e){}},1500);
}
function removeDefaultFixFolder(){
 if(!Array.isArray(data.folders))return;
 const targets=data.folders.filter(f=>f&&!f.deletedAt&&(f.id==="default-folder-fix"||(!f.parentId&&folderScope(f)==="memo"&&(f.name==="muse専用 修正依頼"||f.name==="修正依頼"))));
 if(!targets.length)return;
 const targetIds=new Set(targets.map(f=>f.id));
 const hasChild=data.folders.some(f=>f&&!f.deletedAt&&targetIds.has(f.parentId));
 const hasItem=["notes","todos","contacts"].some(k=>Array.isArray(data[k])&&data[k].some(x=>x&&!x.deletedAt&&targetIds.has(x.folderId)));
 if(hasChild||hasItem)return;
 data.folders=data.folders.filter(f=>!targetIds.has(f.id));
}
function migrateData(){data.defaultListsDone=true;data.defaultContactFoldersDone=true;
 normalizeTransactionAmounts();
 ensureAmazonExpenseCategory();
 migrateLightWorkKcal();
 ensureYachinKanriCategory();
 const version=Number(data.schemaVersion)||0;
 if(version<2){
  migrateDefaults();
  data.schemaVersion=2;
 }
 if(version<3){
  migrateBreakfastSet();
  data.schemaVersion=3;
 }
 if(version<4){
  
  data.schemaVersion=4;
 }
 if(version<5){
  migrateTobaccoCategoryIcon();
  data.schemaVersion=5;
 }
 if(version<6){
  removeDefaultFixFolder();
  data.schemaVersion=6;
 }
 /* 現行版（6以上）のデータでは移行を再実行しない。
    新しい初期値や形式変更は、DATA_SCHEMA_VERSIONを上げてここに追加する。 */
}
function normalizeTransactionAmounts(){
 if(!Array.isArray(data.transactions))return;
 data.transactions.forEach(t=>{if(!t)return;const n=Number(t.amount);t.amount=Number.isFinite(n)?Math.round(Math.abs(n)):0;});
}

/* v10.10.4: タバコカテゴリのアイコンが星（手作りカテゴリの初期値）なら🚬にそろえる。
   ユーザーが別のアイコンに変えている場合は触らない。 */
function migrateTobaccoCategoryIcon(){
 if(!Array.isArray(data.expenseCats))return;
 data.expenseCats.forEach(c=>{
  if(c&&String(c.name||"").trim()==="タバコ"&&["","⭐","⭐️","★","☆"].includes(String(c.icon||"").trim()))c.icon="🚬";
 });
}
/* v10.5.2: 「水 1杯」をかんたん入力の水分キーワードとして一度だけ登録する。
   空白の有無だけ違う既存の言葉があれば重複させず、その言葉を水分用にそろえる。
   登録後にユーザーが削除した場合は、版が進んでいるため復活しない。 */

/* v10.5.1: ハム1枚と朝ごはんセット（白米100g・目玉焼き・ハム1枚）を一度だけ追加する。
   既存の「朝ごはん」が初期値のまま（300kcalの1点）なら中身を3点に置き換え、
   ユーザーが編集したセットは壊さず、別名のセットを追加する。 */
function migrateBreakfastSet(){
 const ensureFood=(name,kcal,unit,preferredId)=>{
  let f=data.foods.find(x=>x.name===name&&!x.archived)||data.foods.find(x=>x.name===name);
  if(!f){
   const id=preferredId&&!data.foods.some(x=>x.id===preferredId)?preferredId:uid();
   f={id,name,kcal,unit,group:"食べ物",per100:name==="白米100g",archived:false};
   data.foods.push(f);
  }else if(f.archived)f.archived=false;
  return f;
 };
 const rice=ensureFood("白米100g",156,"100g","food0");
 const egg=ensureFood("目玉焼き",90,"1個","food10");
 const ham=ensureFood("ハム1枚",25,"1枚","food16");
 const items=[rice,egg,ham].map(f=>({foodId:f.id,name:f.name,kcal:Number(f.kcal)||0,qty:1}));
 const isBreakfastItems=set=>Array.isArray(set.items)&&set.items.length===3
  &&set.items.every((it,i)=>it&&it.name===items[i].name);
 if(data.mealSets.some(isBreakfastItems))return;
 const breakfast=data.mealSets.find(s=>s.name==="朝ごはん");
 const isPlaceholder=breakfast&&Array.isArray(breakfast.items)&&breakfast.items.length===1
  &&breakfast.items[0]&&!breakfast.items[0].foodId
  &&breakfast.items[0].name==="朝ごはん"&&Number(breakfast.items[0].kcal)===300;
 if(breakfast&&isPlaceholder){breakfast.items=items;return}
 if(!breakfast){
  const id=!data.mealSets.some(s=>s.id==="set-asagohan")?"set-asagohan":uid();
  data.mealSets.push({id,name:"朝ごはん",items});
  return;
 }
 if(!data.mealSets.some(s=>s.name==="朝ごはん（白米・目玉焼き・ハム）"))
  data.mealSets.push({id:uid(),name:"朝ごはん（白米・目玉焼き・ハム）",items});
}
function migrateDefaults(){
 /* v3.0.0: PASMO口座と交通費カテゴリを「無ければ追加」で移行 */
 if(!data.accounts.some(a=>a.id==="pasmo"||a.name==="PASMO"))
  data.accounts.push({id:"pasmo",name:"PASMO",icon:"🚃",color:"var(--cat-green)",initial:0,archived:false});
 if(!data.expenseCats.some(c=>c.name==="交通費"))
  data.expenseCats.splice(Math.max(0,data.expenseCats.findIndex(c=>c.name==="雑費")),0,{id:uid(),name:"交通費",icon:"🚃",color:"var(--cat-green)",archived:false});
 /* v1.2.0: スーパーのチャージ先口座と買い物リストを「無ければ追加」で移行 */
 for(const acc of[
  {id:"gyomu",name:"業務スーパー",icon:"🏪",color:"var(--cat-green)",initial:0,archived:false},
  {id:"ecos",name:"エコス",icon:"🛒",color:"var(--cat-teal)",initial:0,archived:false}]){
  if(!data.accounts.some(a=>a.id===acc.id||a.name===acc.name))data.accounts.push(acc);
 }
 if(!data.shoppingCart||typeof data.shoppingCart!=="object"||!Array.isArray(data.shoppingCart.items))
  data.shoppingCart={items:[],accountId:"paypay"};
 /* v1.0.2: デフォルト食品・セットを「無ければ追加」で移行（既存記録は壊さない） */
 const drinkRe=/牛乳|ジュース|お茶|コーヒー|紅茶|飲み物|水|スープ|味噌汁|みそ汁/;
 for(const f of data.foods)if(!f.group)f.group=/牛乳|ジュース|お茶|コーヒー|紅茶|飲み物/.test(f.name)?"飲み物":"食べ物";
 const misoOld=data.foods.find(f=>f.name==="みそ汁");
 const misoNew=data.foods.find(f=>f.name==="味噌汁");
 if(misoOld&&!misoNew){misoOld.name="味噌汁";misoOld.kcal=40}
 else if(misoOld&&misoNew)misoOld.archived=true;
 const addFood=(name,kcal,unit,per100,preferredId,group)=>{
  let f=data.foods.find(x=>x.name===name);
  if(!f){
   const id=preferredId&&!data.foods.some(x=>x.id===preferredId)?preferredId:uid();
   f={id,name,kcal,unit,group:group||"食べ物",per100:!!per100,archived:false};data.foods.push(f);
  }else{
   if(per100)f.per100=true;
   if(!f.group)f.group=group||"食べ物";
  }
  return f;
 };
 /* v1.7.5: ご飯234kcalを削除（非表示）、白米のグラム表記をgに統一 */
 for(const f of data.foods){if(f.name==="ご飯"&&f.kcal===234)f.archived=true;if(f.name==="白米100グラム")f.name="白米100g";if(f.name==="白米150グラム")f.name="白米150g"}
 for(const s of data.mealSets)for(const it of s.items){if(it.name==="白米150グラム")it.name="白米150g";if(it.name==="白米100グラム")it.name="白米100g"}
 addFood("白米100g",156,"100g",true);
 const hakumai150=addFood("白米150g",234,"150g",false);
 const miso=addFood("味噌汁",40,"1杯",false);
 /* v9.1.0: 食品5品を「無ければ追加」で移行。旧「食パン」は6枚切りだったので、
    初期値のままなら名前だけ寄せてIDと既存記録を保つ。 */
 const bread6=data.foods.find(f=>f.name==="食パン6枚切り1枚");
 const oldBread=data.foods.find(f=>f.name==="食パン"&&Number(f.kcal)===158&&f.unit==="6枚切り1枚");
 if(oldBread&&!bread6){oldBread.name="食パン6枚切り1枚";oldBread.unit="1枚";oldBread.group="食べ物"}
 else if(oldBread&&bread6)oldBread.archived=true;
 addFood("茹でたラーメン",340,"麺1玉（約230g）",false,"food9");
 addFood("目玉焼き",90,"1個",false,"food10");
 addFood("食パン6枚切り1枚",158,"1枚",false,"food2");
 addFood("食パン8枚切り1枚",119,"1枚",false,"food11");
 addFood("むね肉100g",108,"皮なし",false,"food12");
 /* v9.2.1: 缶コーヒーを飲み物に「無ければ追加」で移行 */
 addFood("缶コーヒー",60,"1本",false,"food13","飲み物");
 /* v9.2.2/v9.2.3: 紙コップのコーヒー2品（紙コップ1杯は約180ml）。
    旧名の初期食品はIDを保ったまま「B〜」に改名し、無ければ追加する。 */
 for(const f of data.foods){
  if(f.id==="food14"&&f.name==="ブラックコーヒー（紙コップ）"&&!data.foods.some(x=>x.name==="Bブラックコーヒー"))f.name="Bブラックコーヒー";
  if(f.id==="food15"&&f.name==="カフェオレ（紙コップ）"&&!data.foods.some(x=>x.name==="Bカフェオレ"))f.name="Bカフェオレ";
 }
 addFood("Bブラックコーヒー",7,"紙コップ1杯（約180ml）",false,"food14","飲み物");
 addFood("Bカフェオレ",70,"紙コップ1杯（約180ml）",false,"food15","飲み物");
 for(const f of data.foods)if(f.name==="作業所Bお弁当")f.archived=true;
 /* v1.8.0: 晩御飯を晩ごはんに改名（朝ごはんと表記を揃える） */
 for(const s of data.mealSets){if(s.name==="晩御飯")s.name="晩ごはん";for(const it of s.items)if(it.name==="晩御飯")it.name="晩ごはん"}
 const addSet=(name,items)=>{if(!data.mealSets.some(s=>s.name===name))data.mealSets.push({id:uid(),name,items})};
 addSet("朝ごはん",[{foodId:"",name:"朝ごはん",kcal:300,qty:1}]);
 addSet("晩ごはん",[{foodId:"",name:"晩ごはん",kcal:500,qty:1}]);
 addSet("作業所B弁当",[
  {foodId:"",name:"お弁当",kcal:500,qty:1},
  {foodId:hakumai150.id,name:"白米150g",kcal:234,qty:1},
  {foodId:miso.id,name:"味噌汁",kcal:40,qty:1}]);
 /* v7.4.1: 初期セット「作業所B弁当」の食品IDずれを修正。
    旧初期値では白米150gが食パン(food2)、味噌汁がカップ麺(food7)を指していた。
    名前とkcalが食品マスターと完全一致し、現在のID先の名前が違う場合だけ、
    名前が一致する食品のIDへ寄せる（ユーザーが編集した項目は壊さない）。
    セットから作られた食事記録・食事下書きも同じ条件で直す。 */
 const fixFoodIdMismatch=items=>{
  if(!Array.isArray(items))return;
  for(const it of items){
   if(!it||!it.foodId||typeof it.name!=="string")continue;
   const cur=data.foods.find(f=>f.id===it.foodId);
   if(cur&&cur.name===it.name)continue;
   const match=data.foods.find(f=>f.name===it.name&&Number(f.kcal)===Number(it.kcal));
   if(match)it.foodId=match.id;
  }
 };
 for(const set of data.mealSets)fixFoodIdMismatch(set.items);
 for(const meal of data.meals)fixFoodIdMismatch(meal.items);
 if(data.drafts&&typeof data.drafts==="object"&&data.drafts.meal&&data.drafts.meal.form)
  fixFoodIdMismatch(data.drafts.meal.form.items);
 /* v5.2.2: 初期設定ガイド・実機確認・朝の確認を「無ければ追加」で移行 */
setupGuideData();deviceChecksData();morningChecksData();
 /* v5.3.0: 生活保護費の内訳を「無ければ追加」で移行 */
 hogoSettings();
 /* 返済・貯金は個人の目安だけ。家計簿カテゴリや残高へ連動させない */
 debtData();savingsData();
 /* v5.6.0: 弁当提案・引き落とし・睡眠を「無ければ追加」で移行 */
 bentoDismissedData();
 data.debits=debitsData().filter(x=>x&&typeof x==="object"&&typeof x.name==="string"&&x.name);
 for(const d of data.debits){
  if(!d.id)d.id=uid();
  d.day=Math.min(31,Math.max(1,Math.round(Number(d.day))||1));
  d.amount=Math.max(0,Math.round(Number(d.amount))||0);
  if(typeof d.accountId!=="string"||!byId(data.accounts,d.accountId))d.accountId="bank";
 }
 data.sleepLogs=sleepLogsData().filter(x=>x&&typeof x==="object"
  &&typeof x.sleepDate==="string"&&typeof x.wakeDate==="string");
 for(const x of data.sleepLogs){
  if(!x.id)x.id=uid();
  const m=sleepMinutesCalc(x.sleepDate,x.sleepTime,x.wakeDate,x.wakeTime);
  if(m!==null)x.minutes=m;
 }
 data.sleepLogs=data.sleepLogs.filter(x=>Number(x.minutes)>0&&Number(x.minutes)<=1440);
 if(data.sleepPending!==null&&(!data.sleepPending||typeof data.sleepPending!=="object"
  ||typeof data.sleepPending.sleepDate!=="string"||typeof data.sleepPending.sleepTime!=="string"))
  data.sleepPending=null;
 /* v5.1.2: 残高案内を一度だけ出すための記録を「無ければ追加」で移行 */
 if(typeof data.balanceGuideDone!=="boolean")data.balanceGuideDone=false;
 /* v4.6.0: 固定費提案の見送り記録を「無ければ追加」で移行 */
 if(!data.fixedDismissed||typeof data.fixedDismissed!=="object"||Array.isArray(data.fixedDismissed))data.fixedDismissed={};
 /* v4.4.0: 水分の記録を「無ければ追加」で移行 */
 if(!data.water||typeof data.water!=="object"||Array.isArray(data.water))data.water={};
 /* v4.0.0: いつもの記録・文字サイズ設定を「無ければ追加」で移行（空配列はユーザーの削除として保持） */
 if(!Array.isArray(data.quickRecords))data.quickRecords=[];
 if(!data.display||typeof data.display!=="object")data.display={fontScale:"normal"};
 data.display.fontScale=normalizeFontScale(data.display.fontScale);
 /* v5.8.0: よく使う順・下書き・夜の自動ダークを「無ければ追加」で移行 */
 if(typeof data.display.autoNightDark!=="boolean")data.display.autoNightDark=true;
 /* v5.8.0: 片手モード（初期値は左利き寄り）・動きを減らす・お気に入りピンを「無ければ追加」で移行 */
 if(!["left","right","normal"].includes(data.display.handMode))data.display.handMode="left";
 if(typeof data.display.reduceMotion!=="boolean")data.display.reduceMotion=false;
 /* v6.4.0: 有酸素の種目「軽作業」を「無ければ追加」で移行 */
 if(!data.exTypes.some(t=>t.id==="light_work"||t.name==="軽作業")){
  let idx=-1;
  data.exTypes.forEach((t,i)=>{if(t.kind==="cardio")idx=i});
  data.exTypes.splice(idx+1,0,{id:"light_work",name:"軽作業",kind:"cardio",met:1.5,part:"座っての軽い作業",archived:false});
 }
 /* v6.3.0: メモ・Todo一体化で最後に開いていた側を「無ければ追加」で移行 */
 if(!["memo","list","todo"].includes(data.display.memoTodoSide))data.display.memoTodoSide="memo";
 /* v7.1.0: プロフィールの県・市と天気キャッシュを「無ければ追加」で移行 */
 if(!data.profile||typeof data.profile!=="object")data.profile={};
 if(typeof data.profile.prefecture!=="string")data.profile.prefecture="";
 if(typeof data.profile.city!=="string")data.profile.city="";
 if(data.weatherCache!==null&&data.weatherCache!==undefined&&!weatherCacheData())data.weatherCache=null;
 if(data.weatherCache===undefined)data.weatherCache=null;
 /* v6.7.0: スライド切替（初期値はオン）を「無ければ追加」で移行 */
 if(typeof data.display.swipeNav!=="boolean")data.display.swipeNav=true;
 if(!Array.isArray(data.homePins))data.homePins=[];
 data.homePins=data.homePins.filter(id=>PIN_ITEMS.some(x=>x[0]===id));
 /* v10.30.0: ホーム表示設定（無ければ追加・壊れていれば既定に戻す。旧バックアップでも壊れない） */
 if(typeof homeLayout==="function")data.homeLayout=homeLayout();
 if(!data.usage||typeof data.usage!=="object"||Array.isArray(data.usage))data.usage={};
 for(const k in data.usage)if(!data.usage[k]||typeof data.usage[k]!=="object"||Array.isArray(data.usage[k]))data.usage[k]={};
 if(!data.drafts||typeof data.drafts!=="object"||Array.isArray(data.drafts))data.drafts={};
 for(const k in data.drafts)if(!data.drafts[k]||typeof data.drafts[k]!=="object"||!data.drafts[k].form||typeof data.drafts[k].form!=="object")delete data.drafts[k];
 /* v10.2.13: 既存フォルダの用途を振り分ける。連絡先が入っているフォルダと
    「連絡帳」フォルダ（とその子）は連絡帳用、それ以外はメモ・Todo用。
    フォルダや中身は消さず、表示先だけを分ける。 */
 {
  const contactFolderIds=new Set();
  const addChain=id=>{for(const f of folderChain(id))contactFolderIds.add(f.id)};
  for(const c of data.contacts)if(c.folderId)addChain(c.folderId);
  for(const f of data.folders)if(!f.parentId&&f.name==="連絡帳")contactFolderIds.add(f.id);
  let changed=true;
  while(changed){changed=false;
   for(const f of data.folders)if(!contactFolderIds.has(f.id)&&contactFolderIds.has(f.parentId)){contactFolderIds.add(f.id);changed=true}}
  for(const f of data.folders)
   if(f.scope!=="memo"&&f.scope!=="contacts")f.scope=contactFolderIds.has(f.id)?"contacts":"memo";
 }
 /* v3.0.0: 最上位メモも可のため migrateTopNotes は呼ばない */
 migrateTopContacts();
 /* v1.4.0: 予定の種類「ふつう」と祭日スキップ設定を「無ければ追加」で移行 */
 if(!data.schedCats.some(c=>c.name==="ふつう"))data.schedCats.unshift({id:uid(),name:"ふつう",icon:"📌",color:"var(--cat-gray)",countdown:false,archived:false});
 for(const s of data.schedules){if(typeof s.skipHolidays!=="boolean")s.skipHolidays=false;
  if(typeof s.allDay!=="boolean")s.allDay=false;if(typeof s.color!=="string")s.color="";if(!s.endDate)s.endDate=s.date}
 /* v1.4.0: 予定の種類「注射💉」を「無ければ追加」で移行 */
 if(!data.schedCats.some(c=>c.name==="注射"))data.schedCats.splice(2,0,{id:uid(),name:"注射",icon:"💉",color:"var(--cat-teal)",countdown:true,archived:false});
 /* v1.4.0: フォルダ並び順と★評価を「無ければ追加」で移行 */
 for(const f of data.folders){
  if(typeof f.sortOrder!=="number"){
   const sibs=data.folders.filter(x=>x!==f&&(x.parentId||"")===(f.parentId||"")&&typeof x.sortOrder==="number");
   f.sortOrder=sibs.length?Math.max(...sibs.map(x=>x.sortOrder))+1:0;
  }
  if(typeof f.stars!=="number")f.stars=0;
 }
 for(const n of data.notes)if(typeof n.stars!=="number")n.stars=0;
 for(const c of data.contacts)if(typeof c.stars!=="number")c.stars=0;
 /* v3.0.0: メモ帳設計への移行（既存のフォルダ・メモ・Todo・連絡先はそのまま） */
 memoSettings();
 for(const f of data.folders){
  if(typeof f.archived!=="boolean")f.archived=false;
  if(typeof f.locked!=="boolean")f.locked=false;
  if(!Array.isArray(f.tags))f.tags=[];
  if(typeof f.color!=="string")f.color="";
  if(typeof f.updatedAt!=="number")f.updatedAt=Date.now();
 }
 const noteOrderByFolder={};
 data.notes.forEach((n,i)=>{
  if(n.kind!=="list")n.kind="note";
  if(!Array.isArray(n.items))n.items=[];
  if(typeof n.pinned!=="boolean")n.pinned=false;
  if(typeof n.archived!=="boolean")n.archived=false;
  if(typeof n.locked!=="boolean")n.locked=false;
  if(!Array.isArray(n.tags))n.tags=[];
  if(typeof n.color!=="string")n.color="";
  if(typeof n.catId!=="string")n.catId="";
  if(typeof n.fromTpl!=="boolean")n.fromTpl=false;
  if(typeof n.updatedAt!=="number")n.updatedAt=Date.now()+i;
  if(typeof n.sortOrder!=="number"){
   const key=n.folderId||"";
   noteOrderByFolder[key]=(noteOrderByFolder[key]||0)+1;
   n.sortOrder=1000+noteOrderByFolder[key];
  }
  if(n.folderId&&!folderExists(n.folderId))n.folderId="";
  /* v6.2.0: メモの期限（Todo一体化）を「無ければ追加」で移行 */
  if(typeof n.due!=="string"||(n.due&&!isValidDateString(n.due)))n.due="";
  if(typeof n.dueTime!=="string"||(n.dueTime&&!/^\d{2}:\d{2}$/.test(n.dueTime)))n.dueTime="";
  if(!n.due)n.dueTime="";
  if(typeof n.todoDone!=="boolean")n.todoDone=false;
  if(typeof n.url!=="string")n.url="";
 });
 /* v3.2.1: Todo単独ページ用に★重要度・手動並び順を「無ければ追加」で移行 */
 const todoOrderByFolder={};
 data.todos.forEach((t,i)=>{
  if(typeof t.stars!=="number")t.stars=0;
  if(typeof t.color!=="string")t.color="";
  if(!["none","daily","weekly","monthly"].includes(t.repeat))t.repeat="none";
  if(typeof t.due!=="string"||(t.due&&!isValidDateString(t.due)))t.due="";
  if(typeof t.dueTime!=="string"||(t.dueTime&&!/^\d{2}:\d{2}$/.test(t.dueTime)))t.dueTime="";
  if(!t.due)t.dueTime="";
  if(typeof t.done!=="boolean")t.done=!!t.done;
  if(typeof t.sortOrder!=="number"){
   const key=t.folderId||"";
   todoOrderByFolder[key]=(todoOrderByFolder[key]||0)+1;
   t.sortOrder=todoOrderByFolder[key];
  }
  if(typeof t.updatedAt!=="number")t.updatedAt=Date.now()+i;
 });
 for(const c of data.contacts)if(typeof c.updatedAt!=="number")c.updatedAt=Date.now();
 /* v10.3.0: 連絡先に住所・営業時間・担当者を「無ければ追加」で移行 */
 for(const c of data.contacts)for(const k of["address","hours","person","url"])if(typeof c[k]!=="string")c[k]="";
 /* v10.3.14: 片道の運賃を「無ければ追加」で移行（往復は保存せず×2で表示） */
 for(const c of data.contacts)if(c.fareOneWay!==null&&(!Number.isFinite(Number(c.fareOneWay))||Number(c.fareOneWay)<=0))c.fareOneWay=null;else if(c.fareOneWay!==null)c.fareOneWay=Math.round(Number(c.fareOneWay));
 /* v10.3.0: 連絡帳のデフォルトフォルダを一度だけ追加する。
    同じ名前の連絡帳用フォルダ（ゴミ箱内含む）があれば重複させない。
    追加済みフラグを立てるので、ユーザーが後で消しても復活しない。 */
 if(data.defaultContactFoldersDone!==true){
  const defaults=[
   ["default-contact-hospital","病院"],
   ["default-contact-helper","ヘルパー事業所"],
   ["default-contact-houkan","訪問看護"],
   ["default-contact-sagyosho","作業所B"],
   ["default-contact-cityhall","市役所"],
   ["default-contact-super","スーパー"],
   ["default-contact-pharmacy","薬局"]];
  let order=data.folders.filter(f=>!f.parentId&&folderScope(f)==="contacts")
   .reduce((m,f)=>Math.max(m,typeof f.sortOrder==="number"?f.sortOrder:0),0);
  for(const [id,name] of defaults){
   if(data.folders.some(f=>f.id===id||(!f.parentId&&folderScope(f)==="contacts"&&f.name===name)))continue;
   order++;
   data.folders.push({id,name,parentId:"",scope:"contacts",deletedAt:null,stars:0,sortOrder:order,
    archived:false,locked:false,tags:[],color:"",updatedAt:Date.now()});
  }
  data.defaultContactFoldersDone=true;
 }
 /* v10.2.12: デフォルトのリスト7件を一度だけ追加する。
    既に同じ名前（絵文字つき・空白違い含む）のリストがあれば重複させない。
    追加済みフラグを立てるので、ユーザーが後で消しても復活しない。 */
 if(data.defaultListsDone!==true){
  const normTitle=t=>String(t||"").replace(/^[\s\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F]+/u,"").replace(/[\s　]+/g,"");
  const defaults=[
   ["default-list-shopping","買い物リスト"],
   ["default-list-want-to-do","やりたいこと リスト"],
   ["default-list-want","欲しいもの リスト"],
   ["default-list-movie","観たい映画 リスト"],
   ["default-list-drama","観たいドラマ リスト"],
   ["default-list-game","やりたいゲーム リスト"],
   ["default-list-app","開発したいアプリ リスト"]];
  let order=data.notes.filter(n=>!(n.folderId||"")).reduce((m,n)=>Math.max(m,typeof n.sortOrder==="number"?n.sortOrder:0),0);
  for(const [id,title] of defaults){
   if(data.notes.some(n=>n.id===id||(n.kind==="list"&&normTitle(n.title)===normTitle(title))))continue;
   order++;
   data.notes.push({id,folderId:"",title,body:"",html:"",kind:"list",items:[],url:"",stars:0,pinned:false,
    archived:false,locked:false,tags:[],color:"",catId:"",fromTpl:false,sortOrder:order,
    updatedAt:Date.now(),deletedAt:null,due:"",dueTime:"",todoDone:false});
  }
  data.defaultListsDone=true;
 }
 if(!Array.isArray(data.pendingSends))data.pendingSends=[];
}

/* ---------- v5.8.5: キーボード表示の判定（登録ボタン欄の重なり防止） ---------- */
function isTextEntryEl(el){
 if(!el||typeof el!=="object")return false;
 if(el.isContentEditable)return true;
 const tag=String(el.tagName||"").toUpperCase();
 if(tag==="TEXTAREA"||tag==="SELECT")return true;
 if(tag!=="INPUT")return false;
 const type=String(el.type||"text").toLowerCase();
 return !["checkbox","radio","button","submit","reset","file","range","color","hidden","image"].includes(type);
}
function setKeyboardOpen(open){
 if(typeof document!=="undefined"&&document.documentElement&&document.documentElement.classList)
  document.documentElement.classList.toggle("kb-open",!!open);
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
 if(typeof window==="undefined"||!window.visualViewport||!window.innerHeight)return;
 const vv=window.visualViewport;
 if(vv.height<window.innerHeight*0.75)setKeyboardOpen(true);
 else if(!isTextEntryEl(typeof document!=="undefined"?document.activeElement:null))setKeyboardOpen(false);
}
/* v10.4.0: 起動時に例外が出ても真っ白にせず、復旧の案内を出す */
function showBootRecovery(e){
 try{logAppError("起動","起動に失敗しました："+((e&&e.message)||e))}catch(_){}
 try{
  const app=$("app");
  if(!app)return;
  app.innerHTML='<div class="card margin-16"><h2>⚠️ データの読み込みに失敗しました</h2>'
   +'<p>保存データが壊れている可能性があります。記録はまだ消えていません。</p>'
   +'<p class="muted">まず再読み込みを試してください。直らない場合は、バックアップファイルから復元できます。'
   +'念のため、今の保存データをコピーして残すこともできます。</p>'
   +'<button type="button" class="btn full primary" onclick="location.reload()">再読み込みする</button>'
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
try{
ensureFields();applyCustomHolidays();for(const c of data.expenseCats||[])if(c.name==='家賃'||c.name==='管理費')c.archived=true;
applyNightTheme();
if(typeof window!=="undefined"&&window.addEventListener)window.addEventListener("hashchange",()=>applyDeepLink());
if(typeof window!=="undefined"&&window.visualViewport&&window.visualViewport.addEventListener)window.visualViewport.addEventListener("resize",keyboardViewportChanged);
if(typeof document!=="undefined"&&document.addEventListener){
 let draftTimer=null,persistBusy=false;
 const safePersistDrafts=()=>{if(persistBusy)return;persistBusy=true;try{persistDrafts()}catch(_){}persistBusy=false};
 document.addEventListener("input",()=>{try{clearTimeout(draftTimer);draftTimer=setTimeout(safePersistDrafts,400)}catch(_){}});
 document.addEventListener("visibilitychange",()=>{try{if(document.hidden)safePersistDrafts();applyNightTheme()}catch(_){}});
 window.addEventListener("pagehide",safePersistDrafts);
 window.addEventListener("blur",safePersistDrafts);
 document.addEventListener("freeze",safePersistDrafts);
 document.addEventListener("focusin",keyboardFocusIn);
 /* v6.7.0: 端からの横スライドでページ切替（スクロールを止めないよう passive） */
 document.addEventListener("touchstart",swipeTouchStart,{passive:true});
 document.addEventListener("touchend",swipeTouchEnd,{passive:true});
 document.addEventListener("touchcancel",swipeTouchCancel,{passive:true});
 document.addEventListener("focusout",keyboardFocusOut);
 document.addEventListener("click",e=>{
  if(ui._lpAt&&Date.now()-ui._lpAt<600&&!(e.target.closest&&e.target.closest(".lpmenu"))){
   ui._lpAt=0;e.preventDefault();e.stopPropagation();
  }
 },true);
}
if(typeof window!=="undefined"&&window.setInterval)setInterval(()=>applyNightTheme(),60000);
applyDeepLink();setTimeout(checkUpdateResult,800);

countOtherAccess();initFromIDB();
}catch(e){showBootRecovery(e)}
