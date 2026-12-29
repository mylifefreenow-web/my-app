function appsHTML(){
 const groups=[
  ["計画",[["schedule","📅","予定","今日からの予定"]]],
  ["記録",[["meal","🍚","食事","朝・昼・夜・間食"],["exercise","🏃","運動","有酸素・筋トレ・水"],["memo","📝","メモ","メモ・リスト"],["trend","✨","傾向と対策","傾向をまとめて見る"]]],
  ["暮らし",[["finance","👛","お金","収入・支出・残高"],["budget","📒","簡易家計簿","目安の計算・コピー"],["hesokuri","🐷","小口現金","現金の使いすぎ管理"],["contacts","📇","連絡帳","病院・お店など"],["settings","⚙️","設定","表示・バックアップ"]]]
 ];
 let h=appHeadHTML({title:"アプリ"}),i=0;
 for(const [g,tiles] of groups){
  h+='<p class="group-label">'+g+'</p><div class="app-tiles">'
   +tiles.map(([id,icon,name,sub])=>'<button type="button" class="app-tile" style="background:'+["#dff3e6","#ffe4cf","#dbeafe","#ffe1e1","#fff0c2","#e6defc"][(i++)%6]+'" onclick="go(\''+id+'\')"><span class="app-ico">'+icon+'</span>'
    +'<b>'+name+'</b><small>'+sub+'</small></button>').join("")
   +'</div>';
 }
 return h;
}
function quickAddLayout(){return data.display&&data.display.quickAddLayout==="list"?"list":"grid"}
function setQuickAddLayout(v){if(!data.display||typeof data.display!=="object")data.display={};data.display.quickAddLayout=v;save();render()}

/* v10.36.2: iOS設定風アイコン（単色バッジ＋白SVG） */
const IOS_ICON_COLORS={schedule:"#FF3B30",meal:"#FF9500",exercise:"#30d158",finance:"#FF2D55",budget:"#30B0C7",hesokuri:"#5856D6",memo:"#FFCC00",memotodo:"#FFCC00",contacts:"#8E8E93",contact:"#8E8E93",water:"#007AFF",trend:"#AF52DE",settings:"#8E8E93",feedback:"#007AFF",pending:"#FF9500",morning:"#FF9500",weather:"#007AFF",now:"#FF3B30",progress:"#30d158",timeline:"#5856D6",search:"#8E8E93",home:"#007AFF",quickadd:"#007AFF",homebtn:"#8E8E93",vault:"#1B3A8F"};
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
 settings:'<circle cx="12" cy="12" r="3.2"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>',
 feedback:'<path d="M4 5h16v11H9l-5 4z"/>',
 pending:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/>',
 morning:'<circle cx="12" cy="13" r="4"/><path d="M12 4V2.5M5 13H3M21 13h-2M6 7l-1.2-1.2M18 7l1.2-1.2M4 20h16"/>',
 weather:'<path d="M7 18h10a4 4 0 0 0 .5-7.97A5.5 5.5 0 0 0 6.8 12 3.8 3.8 0 0 0 7 18z"/>',
 now:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/>',
 progress:'<path d="M5 20V11M12 20V4M19 20v-7"/>',
 timeline:'<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
 search:'<circle cx="11" cy="11" r="6.5"/><path d="M16 16l5 5"/>',
 home:'<path d="M4 11l8-7 8 7M6 9.5V20h12V9.5"/>',
 quickadd:'<path d="M12 5v14M5 12h14"/>',
 vault:'<circle cx="8" cy="15" r="4.5"/><path d="M11.5 11.5L20 3M16 7l3 3M13.5 9.5l2.5 2.5"/>'
};
IOS_ICON_PATHS.widgetroom='<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>';
IOS_ICON_PATHS.memotodo=IOS_ICON_PATHS.memo;IOS_ICON_PATHS.contact=IOS_ICON_PATHS.contacts;
function iosSVG(id,size,color){const p=IOS_ICON_PATHS[id]||IOS_ICON_PATHS.quickadd;return '<svg width="'+(size||18)+'" height="'+(size||18)+'" viewBox="0 0 24 24" fill="none" stroke="'+(color||"#fff")+'" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+p+'</svg>'}
function iosBadge(id,px){const c=IOS_ICON_COLORS[id]||"#8E8E93";const r=Math.round((px||29)*0.28);return '<span class="ios-badge" style="display:inline-flex;align-items:center;justify-content:center;width:'+(px||29)+'px;height:'+(px||29)+'px;border-radius:'+r+'px;background:'+c+';flex:none">'+iosSVG(id,Math.round((px||29)*0.62))+'</span>'}
function quickAddHTML(){
 if(!ui.quickAdd)return "";
 const items=[["schedule","📅","予定","日時を決める"],["meal","🍚","食事","食べたもの"],["exercise","🏃","運動","有酸素・筋トレ"],["finance","👛","お金","収入か支出"],["memo","📝","メモ","一文・文章"],["contact","📇","連絡帳","病院・お店など"]];
 const layout=quickAddLayout();
 const tile=([id,icon,name,sub])=>'<button type="button" class="quick-tile" onclick="ui.quickAdd=false;go(\''+(id==='contact'?'contacts':id)+'\')"><span class="qa-badge" style="background:'+(IOS_ICON_COLORS[id]||"#8E8E93")+'">'+iosSVG(id,18)+'</span><b>'+name+'</b><small>'+sub+'</small></button>';
 return '<div class="quickadd-full" role="dialog" aria-label="何を記録しますか？">'
  +'<div class="quickadd-head"><button type="button" class="btn sheet-close" onclick="ui.quickAdd=false;render()">✕ 閉じる</button><b>何を記録しますか？</b><span class="sp"></span></div>'
  +'<div class="quickadd-toggle" role="group" aria-label="表示の切り替え">'
  +'<button type="button" class="chip'+(layout==="grid"?" on":"")+'" aria-pressed="'+(layout==="grid")+'" onclick="setQuickAddLayout(\'grid\')">2列</button>'
  +'<button type="button" class="chip'+(layout==="list"?" on":"")+'" aria-pressed="'+(layout==="list")+'" onclick="setQuickAddLayout(\'list\')">縦1列</button></div>'
  +'<div class="quick-grid'+(layout==="list"?" quick-list":"")+'">'+items.map(tile).join("")
  +'<button type="button" class="quick-tile" onclick="ui.quickAdd=false;addWater(1)"><span class="qa-badge bg-ios-blue">'+iosSVG("water",18)+'</span><b>水 1杯</b><small>水分を記録</small></button></div>'
  +'</div>';
}

/* 遷移先の正本。render内のviewsキー＋別名memotodoと一致させること（静的検査で照合）。
   動的に決まる遷移先でも、ここにない行き先はホームへ戻して記録する */
const GO_VALID_DESTS=["home","schedule","meal","exercise","finance","memo","list","todo","contacts","settings","settings2","trend","search","timeline","apps","budget","hesokuri","kaigishitsu","vault","audit","version","backup","memotodo"];
function go(t){
 if(!GO_VALID_DESTS.includes(t)){try{(window.__goInvalid=window.__goInvalid||[]).push(String(t))}catch(e){}t="home"}
 try{(window.__goSeen=window.__goSeen||new Set()).add(String(t))}catch(e){} /* 動的遷移の実行時照合用 */
 ui.headMenu=false;
 if(t==="apps")t="home"; /* v10.30.0: 旧「アプリ」タブはホームへ集約 */
 if(t==="memotodo")t=memoTodoSide();
 rememberMemoTodoSide(t);
 ui.drawerOpen=false;ui._drawerShown=false;ui.weightForm=null;ui.folderEdit=null;ui.quickAdd=false;ui.folderOpen=null;ui.folderPick=null;ui.finBalanceOpen=false;
 if(document.body&&document.body.style)document.body.style.overflow="";
 if(t==="settings")ui.profilePage=true;if(t==="settings2"){t="settings";ui.profilePage=false}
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
 if(ui.setupGuide)return true; /* 初期設定ガイド */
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
 return dx>0?0:-1;
}
let swipeStart=null;
function swipeTouchStart(ev){
 swipeStart=null;
 if(swipeNavBlocked())return;
 if(!ev||!ev.touches||ev.touches.length!==1)return; /* 2本指は対象外 */
 const t=ev.touches[0],target=ev.target;
 if(target&&target.closest&&target.closest("input,select,textarea,[contenteditable],.scrollrow,.nav,.draghandle,.mm-overlay,.drawer,.receipt-camera,.cal,.todo-tabs,.mm-rtbar,.weather-hourly-scroll,.swipe-wrap,.mm-row"))return;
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
   既存データには触れず、自動で消す処理も入れない。 */
function deepLinksHTML(){
 let h='<details class="acc"><summary>アイコンは1つだけ'+helpBtn("deepLink")+'</summary><div class="inner">'+helpBox("deepLink");
 h+='<p class="muted"><b>ホーム画面のアイコンは「MY LIFE」本体の1つだけにしてください。</b></p>';
 h+='<p class="muted">別のアイコンを増やすと、記録の保存場所がアイコンごとに分かれてしまいます。別アイコンで記録しても、本体には出ませんし、本体へ送ることもできません。</p>';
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
const ACCESS_OWNER_KEY="mylife-rebuild-v1-owner-device";
const ACCESS_COUNTED_KEY="mylife-rebuild-v1-access-counted-date";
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
const APP_VERSION="v10.40.832";
const APP_BUILD="2026/12/22 20:53";
/* v830: arrange-lab共通データ。ページIDで名前・構成・表示アイコンを紐づける。
   pages{main/record/money/reserve:{name,preset,icons}}＋activePageが正。
   旧slotA/iconsA/names/activeは互換のため鏡写しで残す。空は初期値へフォールバック。 */
const ARRANGE_PAGES=[
 {id:"main",slot:"A",name:"Main",preset:"focus",icons:["日付・時刻","水","NOW","今日の進み具合","天気","朝の確認リスト","一言"]},
 {id:"record",slot:"B",name:"Record",preset:"icons",icons:["予定","食事","運動","メモ帳","連絡帳"]},
 {id:"money",slot:"C",name:"Money",preset:"record",icons:["お金","簡易家計簿","小口現金"]},
 {id:"reserve",slot:"D",name:"予備",preset:"simple",icons:["傾向と対策","設定","パスワード"]}];
const ARRANGE_PRESETS=["standard","icons","focus","record","simple"];
const ARRANGE_ICONS=["日付・時刻","一言","予定","食事","運動","お金","メモ帳","連絡帳","朝の確認リスト","天気","NOW","水","今日の進み具合","傾向と対策","簡易家計簿","小口現金","設定","パスワード"];
function arrangeNormalize(a){
 const src=(a&&typeof a==="object")?a:{};
 const out=Object.assign({},src);
 out.pages={};out.names={};
 for(const def of ARRANGE_PAGES){
  const p=(src.pages&&src.pages[def.id])||{};
  const legacyIcons=src["icons"+def.slot];
  let icons=Array.isArray(p.icons)?p.icons:(Array.isArray(legacyIcons)?legacyIcons:null);
  icons=icons?[...new Set(icons.filter(x=>ARRANGE_ICONS.includes(x)))]:[];
  if(!icons.length)icons=def.icons.slice();
  const name=String(p.name||(src.names&&src.names[def.slot])||"").trim()||def.name;
  let preset=p.preset||src["slot"+def.slot]||def.preset;
  if(preset==="today")preset="focus";
  if(!ARRANGE_PRESETS.includes(preset))preset=def.preset;
  out.pages[def.id]={name,preset,icons};
  out.names[def.slot]=name;out["slot"+def.slot]=preset;out["icons"+def.slot]=icons.slice();
 }
 let activePage=src.activePage;
 if(!ARRANGE_PAGES.some(x=>x.id===activePage)){
  const slot=String(src.active||"slotA").slice(-1);
  activePage=(ARRANGE_PAGES.find(x=>x.slot===slot)||ARRANGE_PAGES[0]).id;
 }
 out.activePage=activePage;
 out.active="slot"+ARRANGE_PAGES.find(x=>x.id===activePage).slot;
 delete out.iconsE;delete out.slotE;
 return out;
}
function arrangeRead(){
 try{return arrangeNormalize(JSON.parse(localStorage.getItem("mylife-arrange-lab")||"null"))}
 catch(e){return arrangeNormalize(null)}
}
function arrangeCurrentPage(a){
 const st=a&&a.pages?a:arrangeNormalize(a);
 return st.pages[st.activePage]||st.pages.main;
}
function arrangeWrite(a){
 const st=arrangeNormalize(a);
 try{localStorage.setItem("mylife-arrange-lab",JSON.stringify(st))}catch(e){}
 return st;
}

/* v10.5.3: ページごとの「次の一手」。詳しい説明は既存の？ヘルプに任せ、ここは短く1行だけ */
const PAGE_GUIDES={
 home:"記録は各ページの＋から。今日のようすは下のタイルで見られます",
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
 let _showOneWord=!data.display||data.display.showOneWord!==false;try{_showOneWord=_showOneWord&&arrangeCurrentPage(arrangeRead()).icons.includes("一言")}catch(e){}
 if(!_showOneWord)return "";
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
/* BOOT_HAD_STAGE98 は data 読み込み後の core.js で定義する（91〜100: チュートリアル監査エラー修正） */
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
 if(n>=86&&n<=90)return "home";
 if(n>=91&&n<=93)return "trend";
 if(n===95||n===99)return "home";
 if(n===134||n===137||n===140)return "memo";
 if(n===135)return "contacts";
 if(n===136)return "home";
 if(n===138)return "home";
 if(n===139)return "schedule";
 if([101,102,104,106,108,135].includes(n))return "contacts";
 if([103,107,109,110,137,140].includes(n))return "memo";
 if([105,114,115].includes(n))return "schedule";
 if([112,113,136].includes(n))return "home";
 if(n===116)return "meal";
 if([117,118].includes(n))return "exercise";
 if(n>=119&&n<=123)return "finance";
 if(n===126)return "home";
 if([111,124,125,127,128,129,130,131,132,133,141].includes(n))return "settings2";
 return "settings2";                         /* バックアップ・復元・全部確認は設定の管理ページ */
}
function tutorialGlowWords(n){
 if(n===1)return["プロフィール"];
 if(n===2||n===44||n===45)return["体重"];
 if(n===6||n===7)return["ゴミ箱"];
 if(n===11)return["カレンダー","タイムライン"];
 if(n===12)return["NOW","メニュー"];
 if(n===14||n===32||n===46||n===94)return["探す言葉","横断検索"];
 if(n===15)return["タイムライン"];
 if(n===27||n===28)return["食事を記録","＋"];
 if(n===29||n===30)return["セット","＋"];
 if(n>=41&&n<=43||n===49)return["水","＋"];
 if(n===47||n===91)return["傾向と対策"];
 if(n===51||n===52)return["収入","＋"];
 if(n>=53&&n<=55)return["支出","＋"];
 if(n===56||n===57)return["チャージ","＋"];
 if(n>=60&&n<=68)return["振替","＋"];
 if(n===69||n===70)return["引き落とし"];
 if(n===73)return["初期残高"];
 if(n===80)return["フォルダ"];
 if(n===84||n===101||n===102||n===104)return["連絡帳","＋"];
 if(n===96||n===97||n===98||n===128)return["バックアップ"];
 if(n===112||n===113||n===136)return["メニュー"];
 if(n===125)return["チュートリアル"];
 if(n===129)return["夜","表示"];
 if(n===133)return["＋と戻る","ボタンの設定"];
 if(n===79||n===134)return["ゴミ箱","メモを追加"];
 if(n===135)return["連絡先を追加","＋"];
 if(n===139)return["予定"];
 if(n===141)return["週間リセット","リセット"];
 if(n===92)return["昨日の振り返り"];
 if(n===93)return["コピーする"];
 if(n===95||n===99||n===138)return["メニュー"];
 if(n>=51&&n<=75)return["＋","収入","支出","振替"];
 if(n>=3&&n<=20)return["＋","予定を追加"];
 if(n>=21&&n<=35)return["＋","食事を記録","食べ物"];
 if(n>=36&&n<=50)return["＋","運動"];
 if(n>=76&&n<=85)return["メモを追加","フォルダ"];
 if(n===86)return["水"];
 if(n>=87&&n<=90||n===126)return["Main"];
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
 return '<span class="home-date-main">'+(cls?'<span class="'+cls+'">'+DOW[dow]+"曜日</span>":DOW[dow]+"曜日")+" "+(now.getMonth()+1)+"月"+now.getDate()+"日</span>"
  +(HOLIDAYS[t]?'<span class="home-holiday">・🎌 '+esc(HOLIDAYS[t])+"</span>":"");
}
function analogClockSVG(now){
 const h=now.getHours()%12,m=now.getMinutes();
 const ha=(h+m/60)*30,ma=m*6;
 let ticks="";
 for(let i=0;i<12;i++)ticks+='<line x1="50" y1="6" x2="50" y2="'+(i%3===0?16:12)+'" transform="rotate('+(i*30)+' 50 50)" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>';
 return '<svg class="analog-clock" viewBox="0 0 100 100" aria-hidden="true">'+ticks
  +'<line x1="50" y1="50" x2="50" y2="28" transform="rotate('+ha+' 50 50)" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'
  +'<line x1="50" y1="50" x2="50" y2="14" transform="rotate('+ma+' 50 50)" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
}
function homeDateTimeHTML(){
 const now=new Date();
 return '<div class="home-datetime"><div class="home-clock-row">'+analogClockSVG(now)+'<p class="home-time">'+homeClockText(now)+'</p></div><p class="home-date">'+homeDateHTML(now)+"</p></div>";
}
function updateHomeDateTime(){
 try{
  const now=new Date();
  document.querySelectorAll(".home-date").forEach(e=>{const h=homeDateHTML(now);if(e.innerHTML!==h)e.innerHTML=h});
  document.querySelectorAll(".home-time").forEach(e=>{const t=homeClockText(now);if(e.textContent!==t)e.textContent=t});document.querySelectorAll(".analog-clock").forEach(e=>{e.outerHTML=analogClockSVG(now)});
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
 const formOpen=!!(ui.finFormOpen||ui.schedFormOpen||ui.mealForm||ui.exFormOpen||ui.contactFormOpen||ui.todoFormOpen||ui.folderCreate);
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
 if(ui.setupGuide||ui.finFormOpen||ui.schedFormOpen||ui.exFormOpen||ui.contactFormOpen||ui.todoFormOpen||ui.folderCreate||ui.memoCreate||ui.memoAddOpen||ui.contactAddOpen||ui.exAddOpen||ui.mealAddOpen||ui.todoAddOpen||ui.drawerOpen||ui.lpMenu||ui.memoMenu||ui.memoListMenu||ui.quickAdd||ui.finBalanceOpen||ui.folderOpen||ui.folderPick||ui.dupCheck||ui.balanceFix||ui.debtFormOpen||ui.savingsFormOpen||ui.debitFormOpen||ui.weightForm||ui.folderEdit||ui.photoViewId||ui.imgView||ui.morningOpen)return "入力・シート表示中";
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
