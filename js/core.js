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
