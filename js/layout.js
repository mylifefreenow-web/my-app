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
 ["memo","📝","メモ","#fff0c2"],["trend","✨","傾向と対策","#e6defc"],["finance","👛","お金","#dbeafe"],
 ["budget","📒","簡易家計簿","#dff3e6"],["hesokuri","🐷","小口現金","#e6defc"],["contacts","📇","連絡帳","#ffe1e1"],["quickinput","✏️","かんたん入力","#fff0c2"],
 ["settings","⚙️","設定","#e6defc"],
 ["health","🌡️","体調・睡眠","#dff3e6"]];
const HOME_ICON_SIZES={"1x1":[1,1],"1x2":[2,1],"2x2":[2,2]};
function homeIconPlacement(layout){
 const cols=4,rows=layout.maxRows||3,grid=Array.from({length:rows},()=>Array(cols).fill(null)),seen=new Set(),place={};
 const _ao2=window._presetAppOrder||[];for(const x of layout.apps.filter(v=>v.visible).sort((a,b)=>(_ao2.indexOf(a.id)<0?99:_ao2.indexOf(a.id))-(_ao2.indexOf(b.id)<0?99:_ao2.indexOf(b.id)))){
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
 data.homeLayout=layout;save();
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
 data.notes.push({id:uid(),folderId:fid,title:memoTitle.slice(0,80),body:text,html:esc(text).replace(/\n/g,"<br>"),kind:"note",items:[],
  stars:0,pinned:false,archived:false,locked:false,tags:[],color:"",catId:"",
  sortOrder:nextMemoSortOrder(fid),updatedAt:Date.now(),deletedAt:null,due:"",dueTime:"",todoDone:false});
 ui.homeQuickMemoDraft="";ui.homeQuickMemoTitle="";markStage(76);save();toast("メモに保存しました");render();
}
function homeWidgetHTML(id){
 if(id==="datetime"){
  if(data.display&&data.display.showDateTime===false)return "";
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
   +' oninput="ui.homeQuickMemoTitle=this.value" onchange="ui.homeQuickMemoTitle=this.value" onblur="ui.homeQuickMemoTitle=this.value" onfocus="homeQuickMemoFocus(this)" class="field input-full">'
   +'<textarea id="home-quick-memo" rows="3" placeholder="本文を書いて保存すると、メモに入ります" aria-label="クイックメモの本文"'
   +' oninput="ui.homeQuickMemoDraft=this.value" onchange="ui.homeQuickMemoDraft=this.value" onblur="ui.homeQuickMemoDraft=this.value" onfocus="homeQuickMemoFocus(this)">'+esc(ui.homeQuickMemoDraft||"")+'</textarea>'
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
 const _ao=window._presetAppOrder||[];const visible=layout.apps.filter(x=>x.visible).sort((a,b)=>(_ao.indexOf(a.id)<0?99:_ao.indexOf(a.id))-(_ao.indexOf(b.id)<0?99:_ao.indexOf(b.id)));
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
   +'<span class="home-app-ico" style="background:'+(IOS_ICON_COLORS[x.id]||"#8E8E93")+'">'+iosSVG(x.id,34)+badge+'</span>'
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
   +'<div class="folder-pick-grid">'+(cands.length?cands.map(x=>{const a=HOME_APPS.find(v=>v[0]===x.id)||[];const f=folderOf(x.id);
     const label=f?'<span class="folder-pick-main">📁 '+esc(f.name||"フォルダ")+'</span><span class="folder-pick-sub">フォルダ・'+f.items.length+'件：'+f.items.map(id=>esc((HOME_APPS.find(v=>v[0]===id)||[])[2]||id)).join("・")+'</span>'
                  :'<span class="folder-pick-main">'+(a[1]||"")+' '+esc(a[2]||x.id)+'</span><span class="folder-pick-sub">新しいフォルダ</span>';
     return '<button type="button" class="btn full u-m4"  onclick="makeFolder(&#39;'+ui.folderPick+'&#39;,&#39;'+x.id+'&#39;)">'+label+'</button>'}).join("")
    :'<p class="muted">選べるアイコンがありません。</p>')+'</div>'
   +'<button type="button" class="btn full" onclick="ui.folderPick=null;render()">キャンセル</button></div>';
 }
 if(ui.folderOpen){
  const f=homeFolders().find(v=>v.id===ui.folderOpen);
  if(f)sheet='<div class="fullscreen-panel"><h3>'+esc(f.name||"フォルダ")+'</h3>'
   +'<input id="folder-name" aria-label="フォルダ名" value="'+esc(f.name||"")+'" placeholder="フォルダ名" class="field input-full">'
   +'<div class="flex-row-gap"><button type="button" class="btn u-flex1"  onclick="saveFolderName(&#39;'+f.id+'&#39;)">名前を保存</button>'
   +'<button type="button" class="btn u-flex1"  onclick="saveFolderName(&#39;'+f.id+'&#39;,true)">名前を削除</button></div>'
   +'<div class="home-app-grid">'
   +f.items.map(id=>{const a=HOME_APPS.find(v=>v[0]===id)||[];
     return '<button type="button" class="home-app" onclick="ui.folderOpen=null;go(&#39;'+id+'&#39;)"><span class="home-app-ico" style="background:'+(IOS_ICON_COLORS[id]||"#8E8E93")+'">'+iosSVG(id,34)+'</span><span class="home-app-label">'+esc(a[2]||id)+'</span></button>'}).join("")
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
 try{const a=JSON.parse(localStorage.getItem("mylife-arrange-lab")||"null");if(a){const names=a["icons"+String(a.active||"slotA").slice(-1)];if(Array.isArray(names)){const map={"予定":"schedule","食事":"meal","運動":"exercise","お金":"finance","メモ帳":"memo","連絡帳":"contacts","傾向と対策":"trend","かんたん入力":"quickinput","簡易家計簿":"budget","小口現金":"hesokuri","設定":"settings","体調・睡眠":"health"};const ids=names.map(n=>map[n]).filter(Boolean);layout.apps.forEach(x=>x.visible=ids.includes(x.id));const wmap={"天気":"weather","NOW":"now","水":"water","今日の進み具合":"progress","クイックメモ":"quickmemo","朝の確認リスト":"morning","日付・時刻":"datetime"};const wids=names.map(n=>wmap[n]).filter(Boolean);const preset=a[String(a.active||"slotA")];const blocks={standard:["datetime","progress","weather","quickmemo","now"],icons:["datetime","progress","weather","quickmemo","now"],focus:["datetime","progress","now","quickmemo","weather"],record:["datetime","quickmemo","progress","weather","now"],simple:[]}[preset]||[];window._presetBlocks=wids;window._presetAppOrder=ids;layout.widgets.forEach(x=>x.visible=wids.includes(x.id));layout.maxRows=Math.max(3,Math.ceil(ids.length/4))}}}catch(e){}
 let h=(auditAccounts()?'<div class="banner">口座が見つからない記録が'+auditAccounts()+'件あります。お金で確認してください。</div>':'')+holidayExpiryNoticeHTML()+backupReminderHTML();
 const _order=(window._presetBlocks||[]);const _ws=[...layout.widgets].sort((a,b)=>(_order.indexOf(a.id)<0?99:_order.indexOf(a.id))-(_order.indexOf(b.id)<0?99:_order.indexOf(b.id)));for(const x of _ws)if(x.visible)h+=homeWidgetHTML(x.id);
 h+=homeAppGridHTML(layout);
 return h;
}

/* ===== 共通部品: headerHTML / pageGuideHTML / esc / fmt ===== */
/* ===== 画面: HOME ===== */
function homeEmpty(){try{const l=homeLayout();return ![...l.widgets,...l.apps].some(x=>x.visible)}catch(e){return false}}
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
function plusStyle(){const d=data.display||{};return{bg:["#0062cc","#30d158","#ff9500","#af52de","#ffffff"].includes(d.plusBg)?d.plusBg:"#0062cc",fg:["#ffffff","#0062cc","#000000"].includes(d.plusFg)?d.plusFg:"#ffffff",size:[48,60,72].includes(d.plusSize)?d.plusSize:60,opacity:[0.5,0.75,1].includes(d.plusOpacity)?d.plusOpacity:1}}
function backStyle(){const d=data.display||{};return{bg:["#ffffff","#0062cc","#30d158","#ff9500"].includes(d.backBg)?d.backBg:"#ffffff",fg:["#000000","#ffffff","#0062cc"].includes(d.backFg)?d.backFg:"#000000",size:[36,44,56].includes(d.backSize)?d.backSize:44,opacity:[0.5,0.75,1].includes(d.backOpacity)?d.backOpacity:1}}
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
  +'<div class="quick-grid">'+items.map(([id,icon,name])=>'<button type="button" class="app-tile" style="background:'+["#dff3e6","#ffe4cf","#dbeafe","#ffe1e1","#fff0c2","#e6defc","#d7f0f5"][items.findIndex(x=>x[0]===id)%7]+';'+(sel.includes(id)?"outline:3px solid var(--blue)":"")+'" onclick="toggleSpeechSel(\''+id+'\')"><span class="icon-large">'+icon+'</span><b>'+(sel.includes(id)?"✓ ":"")+name+'</b></button>').join("")
  +'<button type="button" class="app-tile speech-all-tile" onclick="speakKind(\'all\')">'+iosBadge('speech',29)+'<b>全部</b></button></div>'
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
