/* メモ・連絡帳の共通（wizard2削除時に消えた分を復元） */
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
const MEMO_PALETTE=["#c05a55","#d3ae4e","#3da97c","#3d9dbd","#8a76d6","#8a99b0"];
function normJP(s){return String(s||"").normalize("NFKC").toLowerCase().replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96))}
function folderChain(id){const a=[];let cur=byId(data.folders,id),guard=0;while(cur&&guard++<50){a.unshift(cur);cur=byId(data.folders,cur.parentId)}return a}
/* v824: フォルダは3階層まで。4階層目は作らせず制限メッセージを出す */
const MM_MAX_FOLDER_DEPTH=3;
function mmFolderDepth(id){return id?folderChain(id).length:0}
function mmFolderSubtreeHeight(id){let h=1;for(const f of data.folders)if((f.parentId||"")===id&&!f.deletedAt)h=Math.max(h,1+mmFolderSubtreeHeight(f.id));return h}
function mmFolderDepthBlocked(parentId){return mmFolderDepth(parentId)>=MM_MAX_FOLDER_DEPTH}
function mmFolderDepthMessage(){return "フォルダは3階層までです。4階層目は作れません"}
function mmColorStyle(color){return /^#[0-9a-fA-F]{6}$/.test(String(color||""))?' style="--mm-note-color:'+color+'"':""}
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
/* v10.2.13: フォルダの用途を分ける（メモ用 / 連絡帳用）。
   既存フォルダは移行時に中身から振り分け、データ自体は消さない。 */
function folderScope(f){return f&&f.scope==="contacts"?"contacts":"memo"}
function folderChildren(parentId,scope){
 const parent=parentId?byId(data.folders,parentId):null;
 const useScope=scope||(parent?folderScope(parent):"memo");
 return sortedFolders(data.folders.filter(f=>folderVisible(f)&&folderScope(f)===useScope&&(f.parentId||"")===(parentId||"")));
}
function aliveFolders(scope){return sortedFolders(data.folders.filter(f=>folderVisible(f)&&(!scope||folderScope(f)===scope)))}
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
 h+=memoSegHTML();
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
 h+='<div class="mm-fixed-bottom u-pl0">';
 if(curId||q)h+='<div class="mm-toolbar mm-toolbar-slim u-mb8">'
  +'<button class="btn" onclick="memoBack()">‹ 戻る</button></div>';
 h+='<button type="button" class="btn add-row-btn" aria-label="'+(isListPage?"リストを追加":"メモ・リスト・フォルダを追加")+'" onclick="openMemoAdd()">＋ メモを追加</button>'
  +"</div></div>";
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
  +'<button type="button" class="btn catbtn mealcard chip-orange" onclick="pickMemoAdd(\'folder\')"><b>＋フォルダ</b></button>'
  +'<button type="button" class="btn catbtn mealcard chip-sky" onclick="pickMemoAdd(\'note\')"><b>＋メモ</b></button>'
  +'<button type="button" class="btn catbtn mealcard chip-leaf" onclick="pickMemoAdd(\'list\')"><b>＋リスト</b></button>'
  +"</div>";
 return '<div class="mm-overlay mm-overlay-top memo-add-full" onclick="if(event.target===this)closeMemoAdd()"><div class="mm-sheet"><div class="app-sheet-head"><button type="button" class="btn sheet-close" onclick="event.stopPropagation();closeMemoAdd()">閉じる</button><b>📒 追加する</b></div>'+inner+'</div></div>';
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
 return editSheetHTML("📁 フォルダを作る","ui.folderCreate=null;render()",inner,null,"mm-folder-sheet"+(f.fromEdit?" mm-folder-top":""));
}
function openFolderCreate(scope,parentId){
 if(mmFolderDepthBlocked(parentId)){toast(mmFolderDepthMessage());render();return}
 ui.folderCreate={scope:scope||"memo",parentId:parentId||""};
 ui._focusId="folder-create-name";render();
}
function saveFolderCreate(){
 const f=ui.folderCreate;if(!f)return;
 if(mmFolderDepthBlocked(f.parentId)){toast(mmFolderDepthMessage());ui.folderCreate=null;render();return}
 const name=($("folder-create-name")?$("folder-create-name").value:"").trim();
 if(!name){toast("フォルダ名を入力してください");ui._focusId="folder-create-name";render();return}
 const folder={id:uid(),name,parentId:f.parentId||"",scope:f.scope,deletedAt:null,stars:0,archived:false,locked:false,
  tags:[],color:"",sortOrder:nextMemoSortOrder(f.parentId||""),updatedAt:Date.now()};
 data.folders.push(folder);const fromEdit=f.fromEdit;ui.folderCreate=null;
 /* 49: 編集画面から作ったら、そのフォルダを選んだ状態に戻る */
 if(fromEdit&&ui.mmEdit){ui.mmEdit.folderId=folder.id;const _n=ui.mmEdit.id?byId(data.notes,ui.mmEdit.id):null;if(_n){_n.folderId=folder.id;_n.updatedAt=Date.now()}}
 if(!fromEdit){ui.mmQ="";ui._mmSavedQ=""}
 save();toast("作成しました");render();
}
function addFolder(){
 openFolderCreate("memo",validFolderId(ui.noteFolderId,"memo")?ui.noteFolderId:"");
}
function createNote(kind,opts){
 opts=opts||{};
 const folderId=opts.folderId!==undefined?opts.folderId:(validFolderId(ui.noteFolderId,"memo")?ui.noteFolderId:"");
 const n={id:uid(),folderId,title:opts.title||(kind==="list"?"新しいリスト":"無題のメモ"),
  body:"",html:"",kind:kind||"note",items:opts.items||[],url:opts.url||"",stars:0,pinned:false,fav:false,archived:false,
  locked:false,tags:[],color:"",catId:opts.catId||"",fromTpl:!!opts.fromTpl,
  sortOrder:nextMemoSortOrder(folderId),updatedAt:Date.now(),deletedAt:null};
 data.notes.push(n);ui._draftNoteId=opts.draft?n.id:"";if(!opts.draft)save();
 ui._selectMemoTitle=true;
 openNote(n.id);
 return n;
}
function createListFromTpl(tplId){
 const t=byId(data.memoTpls||[],tplId);if(!t)return;
 ui.memoListMenu=false;ui.memoCreate={kind:"list",title:t.name,items:(t.items||[]).map(i=>({t:i.t,c:false}))};render();
}
const SAMPLE_LISTS=[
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
 tab=n.kind==="list"?"list":"memo";rememberMemoSide(tab);render();window.scrollTo(0,0);
 if(ui._selectMemoTitle){ui._selectMemoTitle=false;if(!n.locked){ui._focusId="mm-title";render()}}
}
function memoTitleFocus(el){
 if(el&&(el.value==="無題のメモ"||el.value==="新しいリスト")&&el.select)setTimeout(()=>{try{el.select()}catch(e){}},0);
}
function closeNoteEditor(){
 const _n0=byId(data.notes,ui.editNoteId);
 if(_n0&&ui._noteSnapshot&&!mmAutosaveOn()&&!ui._mmLeaveApproved){
  const _changed=JSON.stringify({..._n0,updatedAt:0})!==ui._noteSnapshot;
  if(_changed){
   const _choice=cfmChoice("未保存の変更があります。保存して戻りますか？\n「保存せず戻る」を選ぶと、書いた途中は残りません。","保存して戻る","保存せず戻る",()=>closeNoteEditor());
   if(_choice===null)return;
   ui._mmLeaveApproved=true;
   if(_choice){saveNoteEditor()}
   else{
    if(ui._draftNoteId===_n0.id){data.notes=data.notes.filter(x=>x.id!==_n0.id)}
    else{Object.assign(_n0,JSON.parse(ui._noteSnapshot));_n0.updatedAt=ui._noteUpdatedAt}
    ui._draftNoteId="";ui._noteSnapshot="";ui.memoView="";ui.editNoteId="";ui._mmLeaveApproved=false;clearDraft("memoEdit");toast("保存せず戻りました");render();window.scrollTo(0,0);return;
   }
  }
 }
 ui._mmLeaveApproved=false;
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
 
 n.updatedAt=Date.now();const ok=save();
 ui.memoSaveState=ok?"✓ 保存しました":"⚠️ 保存できていません";
 const el=$("mm-savestate");
 if(el){const d=new Date(n.updatedAt);el.textContent=ok?("保存完了 "+(d.getMonth()+1)+"/"+d.getDate()+" "+d.toLocaleTimeString("ja-JP")):"⚠️ 保存できていません";el.classList.add("show")}
 clearTimeout(window._memoToastTimer);
 window._memoToastTimer=setTimeout(()=>{const e=$("mm-savestate");if(e)e.classList.remove("show")},1400);
}
function memoTitleInput(el){
 const n=byId(data.notes,ui.editNoteId);if(!n||n.locked)return;
 n.title=el.value; /* v843: タイトルも自動保存OFF。保存ボタンで保存 */
 if(mmAutosaveOn())touchNote(n);else mmOldMarkUnsaved();
}
function mmOldMarkUnsaved(){const el=$("mm-savestate");if(el){el.textContent="未保存（保存ボタンで保存）";el.classList.add("show")}}
function saveNoteEditor(){
 const n=byId(data.notes,ui.editNoteId);if(!n)return;
 const t=$("mm-title");if(t&&!n.locked)n.title=t.value;
 const b=$("mm-rich");if(b&&!n.locked){const srcs=noteImageSrcs(n);n.html=sanitizeHTML(b.innerHTML).replace(/<img[^>]*>/g,"")+srcs.map(src=>'<div><img src="'+src+'" alt="メモの画像"></div>').join("");n.body=htmlToText(n.html)}
 touchNote(n);ui._noteSnapshot=JSON.stringify({...n,updatedAt:0});ui._noteUpdatedAt=n.updatedAt;ui._draftNoteId="";toast("保存しました");render();
}
function memoUrlChange(el){
 const n=byId(data.notes,ui.editNoteId);if(!n||n.locked)return;
 const raw=el.value.trim(),u=normalizeUrl(raw);
 if(raw&&!u){toast("URLの形式を確認してください（例：https://example.com）");el.value=n.url||"";return}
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
 if(mmAutosaveOn())touchNote(n);else mmOldMarkUnsaved(); /* v843: 本文も自動保存OFF */
}
function syncRichFromDOM(){
 const el=$("mm-rich");
 if(el)memoBodyInput(el);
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
/* 59: リンク入力はpromptでなくシートで */
function memoLink(){
 const n=byId(data.notes,ui.editNoteId);if(!n||n.locked)return;
 const sel=window.getSelection?window.getSelection():null;
 ui.memoLinkOpen={label:sel?String(sel.toString()||""):"",url:"https://"};
 ui._focusId="memo-link-label";render();
}
function memoLinkSheetHTML(){
 const f=ui.memoLinkOpen;if(!f)return "";
 const inner='<label class="field"><span>リンクにする文字</span><input type="text" id="memo-link-label" value="'+esc(f.label||"")+'" placeholder="リンク"></label>'
  +'<label class="field"><span>リンク先（URLまたはメールアドレス）</span><input type="url" inputmode="url" id="memo-link-url" value="'+esc(f.url||"https://")+'" placeholder="https://example.com" onkeydown="if(event.key===\'Enter\')saveMemoLink()"></label>'
  +'<div class="btns"><button type="button" class="btn" onclick="saveMemoLink()">リンクを入れる</button>'
  +'<button type="button" class="btn" onclick="ui.memoLinkOpen=null;render()">キャンセル</button></div>';
 return editSheetHTML("🔗 リンク","ui.memoLinkOpen=null;render()",inner,null,"memo-add-top");
}
function saveMemoLink(){
 const n=byId(data.notes,ui.editNoteId);if(!n||n.locked){ui.memoLinkOpen=null;render();return}
 const label=(($("memo-link-label")?$("memo-link-label").value:"")||"").trim()||"リンク";
 let u=(($("memo-link-url")?$("memo-link-url").value:"")||"").trim();
 if(!u||u==="https://"){toast("リンク先を入力してください");ui._focusId="memo-link-url";render();return}
 if(/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(u))u="mailto:"+u;
 else if(!/^https?:\/\//i.test(u))u="https://"+u;
 ui.memoLinkOpen=null;render();
 const el=$("mm-rich");if(el)el.focus();
 if(document.execCommand)document.execCommand("insertHTML",false,
  '<a href="'+esc(u)+'" target="_blank" rel="noopener">'+esc(label)+"</a>");
 syncRichFromDOM();
}
/* v843: Yahoo記事等の貼り付けは文字・書式に依存させない。
   どのサイトからでもプレーンテキストだけを入れ、フォント・色・背景・大きさは持ち込まない */
function mmPasteNormalize(text){
 return String(text||"").replace(/\r\n?/g,"\n").replace(/\u00a0/g," ").replace(/[\u200b-\u200d\ufeff]/g,"")
  .split("\n").map(l=>l.replace(/[ \t]+$/,"")).join("\n").replace(/\n{3,}/g,"\n\n");
}
function mmPasteTextFromEvent(ev){
 const cd=ev.clipboardData||window.clipboardData;if(!cd)return "";
 let text="";try{text=cd.getData("text/plain")||""}catch(e){}
 if(!text){
  let html="";try{html=cd.getData("text/html")||""}catch(e){}
  if(html){
   try{
    const doc=new DOMParser().parseFromString(html,"text/html");
    doc.querySelectorAll("script,style,img").forEach(x=>x.remove());
    doc.querySelectorAll("br").forEach(x=>x.replaceWith("\n"));
    doc.querySelectorAll("p,div,li,h1,h2,h3,h4,blockquote,tr").forEach(x=>x.append("\n"));
    text=doc.body?doc.body.textContent:"";
   }catch(e){text=html.replace(/<[^>]*>/g,"")}
  }
 }
 return mmPasteNormalize(text);
}
function mmInsertPlainText(el,text){
 if(!el||!text)return false;
 el.focus();
 let done=false;
 try{if(document.execCommand)done=document.execCommand("insertText",false,text)}catch(e){done=false}
 if(done)return true;
 const sel=window.getSelection();
 if(sel&&sel.rangeCount&&el.contains(sel.anchorNode)){
  const r=sel.getRangeAt(0);r.deleteContents();
  const frag=document.createDocumentFragment();
  text.split("\n").forEach((line,i)=>{if(i)frag.appendChild(document.createElement("br"));if(line)frag.appendChild(document.createTextNode(line))});
  const last=frag.lastChild;r.insertNode(frag);
  if(last){r.setStartAfter(last);r.collapse(true);sel.removeAllRanges();sel.addRange(r)}
  return true;
 }
 el.textContent=(el.textContent||"")+text;return true;
}
function memoPaste(ev){
 const isNew=!!(ev.target&&ev.target.id==="mm-body")||!!document.getElementById("mm-body");
 const el=isNew?document.getElementById("mm-body"):document.getElementById("mm-rich");
 if(!el)return;
 const n=byId(data.notes,ui.editNoteId);
 if(!isNew&&(!n||n.locked))return;
 ev.preventDefault();
 const text=mmPasteTextFromEvent(ev);
 if(!text)return;
 mmHistSnapshot();
 mmInsertPlainText(el,text);
 if(isNew){mmAutosave();mmWordCount();mmToolSyncActive()}
 else syncRichFromDOM();
}
/* v915: 本文を空行も含めてそのまま取り出す（mmBodyTextの3行以上空行の圧縮を使わない） */
function mmBodyTextExact(el){
 const b=el||mmRichEl();if(!b)return "";
 if(typeof b.value==="string"&&b.tagName==="TEXTAREA")return b.value;
 let out="";
 const blockTags={DIV:1,P:1,H1:1,H2:1,H3:1,BLOCKQUOTE:1,LI:1,UL:1,OL:1,PRE:1};
 const walk=node=>{
  if(node.nodeType===3){out+=String(node.nodeValue||"").replace(/\u200b/g,"");return}
  if(node.nodeType!==1)return;
  const tag=node.tagName;
  if(tag==="BR"){out+="\n";return}
  if(tag==="HR"){if(out&&!out.endsWith("\n"))out+="\n";out+="---\n";return}
  const block=!!blockTags[tag];
  if(block&&out&&!out.endsWith("\n"))out+="\n";
  for(const child of node.childNodes)walk(child);
  if(block&&out&&!out.endsWith("\n"))out+="\n";
 };
 for(const child of b.childNodes)walk(child);
 return out;
}
/* v843/v915: ボタンひとつで長文を全部選択してコピー（空行含む本文全部をプレーンテキストで） */
function mmSelectAllCopy(){
 const isNew=!!document.getElementById("mm-body");
 const el=isNew?document.getElementById("mm-body"):document.getElementById("mm-rich");
 let text="";
 if(el)text=mmBodyTextExact(el);
 else if(ui.mmEdit)text=ui.mmEdit.body||"";
 else{const n=byId(data.notes,ui.editNoteId);text=n?(n.body||htmlToText(n.html||"")):""}
 if(!text){toast("コピーする本文がありません");return}
 if(isNew)mmSyncFormOnly(); /* 未保存の本文を同期（保存はしない） */
 const hadMenu=!!(ui.mmEditMenu||ui.memoMenu);
 ui.mmEditMenu=false;ui.memoMenu=null;
 if(hadMenu)render(); /* メニューから押した時だけ閉じる。再描画で選択・スクロールを壊さない */
 const selectAll=()=>{const b=document.getElementById(isNew?"mm-body":"mm-rich");if(!b)return false;b.focus();try{const r=document.createRange();r.selectNodeContents(b);const sel=window.getSelection();sel.removeAllRanges();sel.addRange(r);window._mmSavedRange=r.cloneRange();return true}catch(e){try{return !!(document.execCommand&&document.execCommand("selectAll"))}catch(e2){return false}}};
 selectAll();
 const done=()=>{toast("全部コピーしました");setTimeout(selectAll,60)};
 if(typeof copyText==="function")copyText(text,done);
 else if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(text).then(done).catch(()=>toast("コピーできませんでした"));
 else toast("コピーできませんでした");
}
/* v843: フォルダ・メモのコピペ（コピーした時点の中身を、貼り付け先へ複製する） */
function mmCopyItem(kind,id){
 const item=memoItem(kind,id);if(!item)return;
 if(item.locked){toast("ロック中はコピーできません");return}
 if(kind==="folder"){
  if(hasLockedDescendant(id)){toast("中にロック中のものがあるためコピーできません");return}
  const ids=new Set([id]);let changed=true;
  while(changed){changed=false;for(const f of data.folders)if(!ids.has(f.id)&&ids.has(f.parentId)&&folderScope(f)==="memo"&&!f.deletedAt){ids.add(f.id);changed=true}}
  ui.mmClipboard={kind:"folder",name:item.name,
   folders:JSON.parse(JSON.stringify(data.folders.filter(f=>ids.has(f.id)))),
   notes:JSON.parse(JSON.stringify(data.notes.filter(n=>ids.has(n.folderId||"")&&!n.deletedAt)))};
  toast("フォルダ「"+item.name+"」をコピーしました。貼り付け先で＋→貼り付け");
 }else{
  ui.mmClipboard={kind:"note",name:item.title||"無題のメモ",notes:[JSON.parse(JSON.stringify(item))]};
  toast("メモをコピーしました。貼り付け先で＋→貼り付け");
 }
 ui.memoMenu=null;render();
}
function mmCopySelected(){
 const ids=mmSelIds();if(!ids.length){toast("メモを選んでください");return}
 const notes=ids.map(id=>byId(data.notes,id)).filter(n=>n&&!n.deletedAt&&!n.locked);
 if(!notes.length){toast("コピーできるメモがありません");return}
 ui.mmClipboard={kind:"notes",name:"メモ"+notes.length+"件",notes:JSON.parse(JSON.stringify(notes))};
 toast("メモ"+notes.length+"件をコピーしました。貼り付け先で＋→貼り付け");render();
}
function mmClipboardLabel(){const c=ui.mmClipboard;return c?("📋 貼り付け（"+c.name+"）"):""}
function mmPasteItem(targetFolderId){
 const c=ui.mmClipboard;if(!c){toast("先にコピーしてください");return}
 const target=targetFolderId||"";
 if(target&&!validFolderId(target,"memo")){toast("貼り付け先フォルダが見つかりません");return}
 const now=Date.now();let made=0;
 const pasteNote=(src,folderId,samePlace)=>{
  const copy=JSON.parse(JSON.stringify(src));
  copy.id=uid();copy.folderId=folderId||"";copy.pinned=false;
  copy.deletedAt=null;copy.createdAt=now;copy.updatedAt=now;
  if(samePlace)copy.title=(src.title||"無題のメモ")+"（コピー）";
  data.notes.push(copy);made++;return copy;
 };
 if(c.kind==="folder"){
  const root=c.folders.find(f=>!c.folders.some(x=>x.id===f.parentId))||c.folders[0];
  if(!root){toast("コピーしたフォルダが見つかりません");return}
  const depthOf=(fid,seen)=>{const kids=c.folders.filter(f=>f.parentId===fid);return kids.length?1+Math.max(...kids.map(k=>depthOf(k.id))):1};
  const targetDepth=target?folderChain(target).length:0;
  if(targetDepth+depthOf(root.id)>3){toast("フォルダは3階層までです。ここには貼り付けられません");return}
  const idMap={};
  const walk=(src,parentId)=>{
   const copy=JSON.parse(JSON.stringify(src));
   copy.id=uid();copy.parentId=parentId||"";copy.deletedAt=null;copy.updatedAt=now;
   if(src.id===root.id&&(src.parentId||"")===(target||""))copy.name=src.name+"（コピー）";
   idMap[src.id]=copy.id;data.folders.push(copy);made++;
   c.notes.filter(n=>(n.folderId||"")===src.id).forEach(n=>pasteNote(n,copy.id,false));
   c.folders.filter(f=>f.parentId===src.id).forEach(k=>walk(k,copy.id));
  };
  walk(root,target);
  if(target){if(!ui.mmFolderOpen||typeof ui.mmFolderOpen!=="object")ui.mmFolderOpen={};ui.mmFolderOpen[target]=true}
 }else{
  (c.notes||[]).forEach(n=>pasteNote(n,target,(n.folderId||"")===(target||"")));
  if(target){if(!ui.mmFolderOpen||typeof ui.mmFolderOpen!=="object")ui.mmFolderOpen={};ui.mmFolderOpen[target]=true}
 }
 ui.memoMenu=null;save();toast("貼り付けました（"+made+"件）");render();
}
function noteEditorHTML(){
 const n=byId(data.notes,ui.editNoteId);
 if(!n)return memoHeadHTML("📒 メモ帳")+'<div class="card"><p class="muted">メモが見つかりません。</p>'
  +'<button class="btn primary full" onclick="closeNoteEditor()">‹ 一覧へ戻る</button></div>';
 const isList=n.kind==="list",locked=!!n.locked;
 let h=appHeadHTML({title:isList?"📋 リスト":"📒 メモ",back:"closeNoteEditor()"});
 h+='<div class="mm-editor mm-edit-common">';
 h+='<div class="btns mm-editor-head edit-head-common">'
  +'<input type="text" class="mm-title flex-2-min" id="mm-title" aria-label="タイトル" placeholder="タイトル" value="'+esc(n.title||"")+'" '
  +(locked?"readonly":"")+' oninput="memoTitleInput(this)" onfocus="memoTitleFocus(this)">'
  +'<span class="mm-save-badge" id="mm-savestate"></span>'
  +mmFavBadgeHTML(n,"mmToggleFav('"+n.id+"')")
  +'<button class="btn u-flexnone"  onclick="trashMemoItem(\'note\',\''+n.id+'\')">🗑</button></div>';
 h+='<div class="mm-editor-scroll mm-edit-scroll-region">';
 h+='<div class="mm-tools">'+starHTML("notes",n.id,n.stars)
  +'<button class="btn" onclick="memoInsertDate()"'+(locked?" disabled":"")+'>📅 日付</button>'
  +'<button class="btn" onclick="memoInsertTime()"'+(locked?" disabled":"")+'>🕐 時刻</button>'
  +'<button class="btn" aria-label="画像をテキスト化（OCR）" onclick="mmOcrOpen(\'old\')">📷</button>'
  +'<button class="btn" onclick="openMemoMenu(\'note\',\''+n.id+'\')">⋯</button>'
  +'<button class="btn" onclick="toggleArchiveMemo(\'note\',\''+n.id+'\')" title="アーカイブ">📦</button>'
  +'<button class="btn" onclick="toggleLockMemo(\'note\',\''+n.id+'\')" title="ロック">'+(locked?"🔒":"🔓")+"</button>"+helpBtn("memoTools")+"</div>"+helpBox("memoTools")+'<div class="memo-autosave-note">自動保存OFF：タイトル・本文は下の「保存」で保存します</div>';
 if(locked)h+='<div class="mm-locked">ロック中です。編集するには「ロック解除」をタップしてください。</div>';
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
   +'<button class="btn mm-menu-btn" aria-label="削除" onclick="listDeleteItem('+i+')"'+(locked?" disabled":"")+'>✕</button></div>').join("")
   :emptyHTML("項目はまだありません。");
  h+='<div class="btns u-mt10" ><button class="btn" onclick="listUncheckAll()"'+(locked?" disabled":"")+'>すべて外す</button>'
   +'<button class="btn" onclick="listDeleteChecked()"'+(locked?" disabled":"")+'>チェック済みを削除</button></div>';
 }else{
  h+=mmToolbarHTML(true);
  h+='<div class="mm-rich" id="mm-rich" contenteditable="'+(!locked)+'" data-placeholder="ここに入力（保存ボタンで保存）" '
   +'oninput="memoBodyInput(this);mmToolSyncActive()" onkeyup="mmToolSyncActive()" onmouseup="mmToolSyncActive()" ontouchend="mmToolSyncActive()" onfocus="mmToolSyncActive()" onpaste="memoPaste(event)">'+noteHtml(n)+"</div>"+memoImagesHTML(n);
 }
 h+='<div class="mm-editor-actions">'
  +'<button class="btn" onclick="closeNoteEditor()">'+(ui._draftNoteId===n.id?"作成完了":"‹ 戻る")+(saveFailed?"（⚠️ 保存できていません）":"")+'</button>'
  +(locked?"":'<button class="btn primary" onclick="saveNoteEditor()">保存</button>')+'</div>';
 h+='</div>';
 if(ui.memoLinkOpen)h+=memoLinkSheetHTML();
 if(ui.mmOcr)h+=mmOcrHTML();
 return h+"</div>";
}
/* v833: 画像をテキスト化（OCR）。元画像は基本保存せず、完了・キャンセル・失敗で破棄する。
   新編集（mm-body）と旧編集（mm-rich）で同じ処理を使う。 */
let mmOcrState=null;
function mmOcrDiscard(){if(mmOcrState){if(mmOcrState.url)URL.revokeObjectURL(mmOcrState.url);if(mmOcrState.canvas){mmOcrState.canvas.width=0;mmOcrState.canvas.height=0}mmOcrState.attachData="";mmOcrState.file=null;mmOcrState=null}ui.mmOcr=null}
function mmOcrNormalize(text){
/* v917: 改行・空行は圧縮しない（段落の空きをそのまま残す）。前後の空行だけ落とす */
return String(text||"").replace(/\r\n?/g,"\n").split("\n").map(line=>line.replace(/[ \t]+$/,"").replace(/ {3,}/g," ")).join("\n").replace(/^\n+/,"").replace(/\n+$/,"");
}
function mmOcrLinesFromData(data){
/* v917: 行の位置（bbox）から改行と段落の空行を再構成する。行間が広い所は空行を入れる */
const lines=(data&&Array.isArray(data.lines)?data.lines:[]).filter(l=>l&&String(l.text||"").trim());
if(!lines.length)return mmOcrNormalize(data?data.text:"");
const hs=lines.map(l=>l.bbox?Math.max(1,(l.bbox.y1||0)-(l.bbox.y0||0)):0).filter(Boolean).sort((a,b)=>a-b);
const med=hs.length?hs[Math.floor(hs.length/2)]:0;
let out="",prev=null;
for(const l of lines){
const t=String(l.text).replace(/[ \t]+$/,"");
if(prev&&l.bbox&&prev.bbox&&med){
const gap=(l.bbox.y0||0)-(prev.bbox.y1||0);
out+="\n"+(gap>med*1.7?"\n":"")+(gap>med*2.9?"\n":"");
}else if(prev)out+="\n";
out+=t;prev=l;
}
return mmOcrNormalize(out);
}
function mmOcrQuality(text,data){
/* v917: 認識できたか（青枠）／アウトかの判定。信頼度・日本語らしさ・文字化け率で見る */
const t=String(text||""),chars=t.replace(/\s/g,"");
const lines=t.split("\n").filter(x=>x.trim());
const jp=(chars.match(/[\u3040-\u30ff\u3400-\u9fff]/g)||[]).length;
const alnum=(chars.match(/[0-9A-Za-z０-９Ａ-Ｚａ-ｚ]/g)||[]).length;
const garble=(chars.match(/[^\u3040-\u30ff\u3400-\u9fff0-9A-Za-z０-９Ａ-Ｚａ-ｚ、。・：；！？「」『』（）()\[\]¥￥円%％.,:;!?\/+\-=~〜ー…]/g)||[]).length;
let conf=(data&&typeof data.confidence==="number")?data.confidence:null;
if(conf==null&&data&&Array.isArray(data.lines)&&data.lines.length){
const cs=data.lines.map(l=>l.confidence).filter(c=>typeof c==="number");
if(cs.length)conf=cs.reduce((a,b)=>a+b,0)/cs.length;
}
const ratio=chars.length?(jp+alnum)/chars.length:0;
const garbleRatio=chars.length?garble/chars.length:1;
const reasons=[];
if(chars.length<10)reasons.push("読み取れた文字が少なすぎます");
if(conf!=null&&conf<50)reasons.push("信頼度が低い（"+Math.round(conf)+"%）");
if(ratio<0.55)reasons.push("日本語・数字として読めていない文字が多い");
if(garbleRatio>0.35)reasons.push("文字化けが多い");
const ok=!reasons.length;
return{ok:ok,verdict:ok?"青枠":"アウト",confidence:conf==null?null:Math.round(conf),lines:lines.length,chars:chars.length,reasons:reasons};
}
function mmOcrFrameStats(img){
/* v917: カメラ映像の明るさ・コントラスト・ぼやけ・紙らしさ・文字らしさを測る */
const d=img&&img.data,w=img?img.width:0,h=img?img.height:0;
if(!d||!w||!h)return null;
const gray=new Float32Array(w*h);let sum=0,dark=0,bright=0;
for(let i=0,p=0;i<d.length;i+=4,p++){
const g=0.299*d[i]+0.587*d[i+1]+0.114*d[i+2];gray[p]=g;sum+=g;
if(g<110)dark++;if(g>180)bright++;
}
const mean=sum/(w*h);let varSum=0,grad=0,gradN=0;
for(let y=0;y<h;y++)for(let x=0;x<w;x++){
const p=y*w+x,diff=gray[p]-mean;varSum+=diff*diff;
if(x+1<w){grad+=Math.abs(gray[p+1]-gray[p]);gradN++}
if(y+1<h){grad+=Math.abs(gray[p+w]-gray[p]);gradN++}
}
return{mean:mean,sd:Math.sqrt(varSum/(w*h)),sharp:gradN?grad/gradN:0,darkRatio:dark/(w*h),brightRatio:bright/(w*h)};
}
function mmOcrFrameJudge(st){
/* v917: 青枠（認識できそう）／アウト（理由付き）の判定。閾値は目安で、それでも撮る逃げ道を残す */
if(!st)return{ok:false,verdict:"アウト",reasons:["映像を測れていません"]};
const reasons=[];
if(st.mean<70)reasons.push("暗いです。明るい場所で撮ってください");
if(st.mean>245)reasons.push("明るすぎます。反射を避けてください");
if(st.sd<28)reasons.push("文字と紙の差が弱いです。近づいて大きく写してください");
if(st.sharp<5)reasons.push("ぼやけています。止めてピントを合わせてください");
if(st.darkRatio<0.008)reasons.push("文字がほとんど見えていません。紙を枠に入れてください");
if(st.darkRatio>0.5)reasons.push("暗い部分が多すぎます。紙全体を枠に入れてください");
if(st.brightRatio<0.12)reasons.push("紙が枠に入っていないようです");
const ok=!reasons.length;
return{ok:ok,verdict:ok?"青枠":"アウト",reasons:reasons};
}
function mmOcrOpen(source){
 if(source==="new"&&ui.mmEdit)mmSyncFormOnly();
 ui.mmEditMenu=false;ui.memoMenu=null;
 ui.mmOcr={step:"choose",source:source||"new",attach:false,text:"",progress:""};
 render();
}
function mmOcrHTML(){
 const o=ui.mmOcr;if(!o)return "";
 let body="";
 if(o.step==="choose"){
  body='<p class="muted">家電の取説・役所資料などを読み取ります。元画像は保存しません。カメラでは、ちゃんと認識できそうな時だけ青枠になり、ダメな時はアウトと理由が出ます。</p>'
   +'<label class="vault-row"><span class="grow">画像も添付する（任意）</span><input type="checkbox" id="mm-ocr-attach" onchange="ui.mmOcr.attach=this.checked"></label>'
   +'<button type="button" class="btn add-row-btn" onclick="mmOcrCameraOpen()">📷 カメラで撮る（青枠判定）</button>'
   +'<button type="button" class="btn add-row-btn" onclick="mmOcrPick(false)">🖼 撮影・画像を選ぶ</button>'
   +'<button type="button" class="btn add-row-btn" onclick="mmOcrCancel()">キャンセル</button>';
 }else if(o.step==="busy"){
  body='<p class="muted" role="status">'+esc(o.progress||"読み取り中…")+'</p>'
   +'<button type="button" class="btn add-row-btn" onclick="mmOcrCancel()">キャンセル</button>';
 }else if(o.step==="result"){
  const q=o.quality||mmOcrQuality(o.text,null);
  body='<div class="mm-ocr-verdict '+(q.ok?"is-ok":"is-out")+'" role="status"><b>'+(q.ok?"青枠：認識できました":"アウト：認識が不十分です")+'</b>'
   +'<small>'+q.lines+'行・'+q.chars+'文字'+(q.confidence!=null?"・信頼度"+q.confidence+"%":"")+(q.ok?"。改行を保って読み取りました":("。"+esc(q.reasons.join("／"))+"。撮り直すか、直してから使ってください"))+'</small></div>'
   +'<label class="vault-field"><span>抽出結果（確認・修正できます）</span><textarea id="mm-ocr-text" rows="12" aria-label="OCR抽出結果">'+esc(o.text)+'</textarea></label>'
   +(q.ok?"":'<button type="button" class="btn add-row-btn" onclick="mmOcrCameraOpen()">📷 もう一度カメラで撮る</button>')
   +'<button type="button" class="btn add-row-btn" onclick="mmOcrApply(\'append\')">'+(q.ok?"本文に追記":"このまま本文に追記")+'</button>'
   +'<button type="button" class="btn add-row-btn" onclick="mmOcrApply(\'new\')">'+(q.ok?"新規メモ作成":"このまま新規メモ作成")+'</button>'
   +'<button type="button" class="btn add-row-btn" onclick="mmOcrApply(\'copy\')">コピー</button>'
   +'<button type="button" class="btn add-row-btn" onclick="mmOcrCancel()">キャンセル</button>';
 }else{
  body='<p class="muted">'+esc(o.progress||"読み取れませんでした。")+'</p>'
   +'<button type="button" class="btn add-row-btn" onclick="ui.mmOcr.step=\'choose\';render()">もう一度選ぶ</button>'
   +'<button type="button" class="btn add-row-btn" onclick="mmOcrCancel()">閉じる</button>';
 }
 return '<div class="mm-overlay mm2-menu mm-ocr-overlay" onclick="if(event.target===this)mmOcrCancel()"><div class="mm-sheet mm-action-sheet mm-ocr-sheet" role="dialog" aria-label="画像をテキスト化">'
  +'<div class="app-sheet-head"><button type="button" class="btn sheet-close" onclick="mmOcrCancel()">閉じる</button><b>画像をテキスト化（OCR）</b></div>'+body+'</div></div>';
}
function mmOcrCancel(){
 mmOcrCameraClose();
 if(mmOcrState)mmOcrState.cancelled=true;
 mmOcrDiscard();render();toast("画像は保存していません");
}
function mmOcrPick(){
 const input=document.createElement("input");
 input.type="file";input.accept="image/*";input.setAttribute("aria-label","OCRする画像を選ぶ");
 input.oncancel=()=>{input.value="";mmOcrCancel()};
 input.onchange=()=>{const file=input.files&&input.files[0];input.value="";if(!file){mmOcrCancel();return}mmOcrHandleFile(file)};
 input.click();
}
function mmOcrLoadEngine(){
 if(window.Tesseract)return Promise.resolve(window.Tesseract);
 if(window.__mmOcrEngine)return window.__mmOcrEngine;
 if(navigator.onLine===false)return Promise.reject(new Error("オフラインのためOCRエンジンを読み込めません。通信のある場所で試してください"));
 window.__mmOcrEngine=(async()=>{ /* v870: CDN失敗時は予備CDNへ、15秒で打ち切り */
  for(const src of ["https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js","https://unpkg.com/tesseract.js@5/dist/tesseract.min.js"]){
   try{await new Promise((resolve,reject)=>{const s=document.createElement("script");s.src=src;const t=setTimeout(()=>reject(new Error("timeout")),15000);s.onload=()=>{clearTimeout(t);window.Tesseract?resolve():reject(new Error("no-engine"))};s.onerror=()=>{clearTimeout(t);reject(new Error("load"))};document.head.appendChild(s)});return window.Tesseract}catch(e){}
  }
  window.__mmOcrEngine=null;throw new Error("OCRエンジンを読み込めませんでした。通信を確認して、もう一度試してください");
 })();
 return window.__mmOcrEngine;
}
function mmOcrPreprocess(src){
/* v917: 小さい画像は拡大し、グレースケール＋コントラストで文字を立たせる */
let cv=src;
const longSide=Math.max(src.width,src.height);
if(longSide>0&&longSide<1800){
const scale=Math.min(2.5,1800/longSide),up=document.createElement("canvas");
up.width=Math.round(src.width*scale);up.height=Math.round(src.height*scale);
const uctx=up.getContext("2d");uctx.fillStyle="#fff";uctx.fillRect(0,0,up.width,up.height);
uctx.imageSmoothingEnabled=true;uctx.drawImage(src,0,0,up.width,up.height);cv=up;
}
try{
const ctx=cv.getContext("2d",{willReadFrequently:true});
const img=ctx.getImageData(0,0,cv.width,cv.height),d=img.data;
let sum=0;const n=cv.width*cv.height;
for(let i=0;i<d.length;i+=4)sum+=0.299*d[i]+0.587*d[i+1]+0.114*d[i+2];
const mean=n?sum/n:128;
for(let i=0;i<d.length;i+=4){
let g=0.299*d[i]+0.587*d[i+1]+0.114*d[i+2];
g=Math.max(0,Math.min(255,mean+(g-mean)*1.3));
d[i]=g;d[i+1]=g;d[i+2]=g;
}
ctx.putImageData(img,0,0);
}catch(e){}
return cv;
}
async function mmOcrRecognize(canvas,onProgress){
const T=await mmOcrLoadEngine();
const result=await T.recognize(mmOcrPreprocess(canvas),"jpn+eng",{
logger:m=>{if(onProgress&&m&&m.status)onProgress(m.status==="recognizing text"?"読み取り中… "+Math.round((m.progress||0)*100)+"%":"準備中…")},
preserve_interword_spaces:"1",tessedit_pageseg_mode:"6"
});
const data=result?result.data:null;
const text=mmOcrLinesFromData(data);
return{text:text,quality:mmOcrQuality(text,data)};
}
let mmOcrCam=null;
function mmOcrCameraClose(){
if(!mmOcrCam)return;
const cam=mmOcrCam;mmOcrCam=null;
if(cam.timer)clearInterval(cam.timer);
if(cam.stream)cam.stream.getTracks().forEach(t=>{try{t.stop()}catch(e){}});
if(cam.root&&cam.root.parentNode)cam.root.parentNode.removeChild(cam.root);
}
async function mmOcrCameraOpen(){
/* v917: ライブカメラ。認識できそうな時だけ青枠、ダメならアウト＋理由。シャッターは青枠の時だけ主役 */
const source=(ui.mmOcr&&ui.mmOcr.source)||"new";
const attach=!!(ui.mmOcr&&ui.mmOcr.attach);
if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){
toast("この端末ではカメラ画面を開けません。画像を選んでください");return;
}
mmOcrCameraClose();
const root=document.createElement("div");
root.className="receipt-camera mm-ocr-cam";root.setAttribute("role","dialog");root.setAttribute("aria-label","OCRカメラ");
root.innerHTML='<div class="mm-ocr-cam-top"><button type="button" class="mm-ocr-cam-close">‹ 戻る</button><b>文字を撮る</b><span class="mm-ocr-cam-spacer"></span></div>'
+'<div class="mm-ocr-cam-frame is-out" id="mm-ocr-cam-frame"></div>'
+'<div class="mm-ocr-cam-status is-out" id="mm-ocr-cam-status" role="status">アウト：カメラを準備しています</div>'
+'<div class="mm-ocr-cam-bar"><button type="button" class="mm-ocr-cam-force">それでも撮る</button>'
+'<button type="button" class="mm-ocr-cam-shutter" aria-label="撮影する" disabled></button>'
+'<span class="mm-ocr-cam-spacer"></span></div>';
document.body.appendChild(root);
const video=document.createElement("video");
video.setAttribute("playsinline","");video.muted=true;video.autoplay=true;
root.insertBefore(video,root.firstChild);
const cam={root:root,video:video,stream:null,timer:null,streak:0,ok:false,source:source,attach:attach};
mmOcrCam=cam;
root.querySelector(".mm-ocr-cam-close").onclick=()=>{mmOcrCameraClose();render()};
root.querySelector(".mm-ocr-cam-shutter").onclick=()=>mmOcrCameraCapture(false);
root.querySelector(".mm-ocr-cam-force").onclick=()=>mmOcrCameraCapture(true);
try{
cam.stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"},width:{ideal:1920},height:{ideal:1080}},audio:false});
if(mmOcrCam!==cam){cam.stream.getTracks().forEach(t=>t.stop());return}
video.srcObject=cam.stream;await video.play();
}catch(e){
mmOcrCameraClose();
ui.mmOcr={step:"error",source:source,attach:false,text:"",progress:"カメラを開けませんでした。許可を確認するか、画像を選んでください"};render();return;
}
const sample=document.createElement("canvas");sample.width=160;sample.height=120;
const sctx=sample.getContext("2d",{willReadFrequently:true});
cam.timer=setInterval(()=>{
if(mmOcrCam!==cam||!video.videoWidth)return;
try{
sctx.drawImage(video,0,0,sample.width,sample.height);
const judge=mmOcrFrameJudge(mmOcrFrameStats(sctx.getImageData(0,0,sample.width,sample.height)));
cam.streak=judge.ok?cam.streak+1:0;
cam.ok=cam.streak>=3;
const frame=root.querySelector("#mm-ocr-cam-frame"),status=root.querySelector("#mm-ocr-cam-status"),shutter=root.querySelector(".mm-ocr-cam-shutter");
if(frame)frame.className="mm-ocr-cam-frame "+(cam.ok?"is-ok":"is-out");
if(status){
status.className="mm-ocr-cam-status "+(cam.ok?"is-ok":"is-out");
status.textContent=cam.ok?"青枠：認識できそうです。撮影してください":("アウト："+(judge.reasons[0]||"認識できそうにありません"));
}
if(shutter)shutter.disabled=!cam.ok;
}catch(e){}
},350);
}
function mmOcrCameraCapture(force){
const cam=mmOcrCam;if(!cam||!cam.video.videoWidth)return;
if(!force&&!cam.ok){toast("アウトの間は撮影できません。青枠になるまで合わせてください");return}
const cv=document.createElement("canvas");
cv.width=cam.video.videoWidth;cv.height=cam.video.videoHeight;
const ctx=cv.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,cv.width,cv.height);
ctx.drawImage(cam.video,0,0,cv.width,cv.height);
const source=cam.source,attach=cam.attach;
mmOcrCameraClose();
mmOcrHandleCanvas(cv,source,attach);
}
async function mmOcrHandleCanvas(cv,source,attach){
mmOcrDiscard();
mmOcrState={source:source,attach:attach,file:null,url:"",canvas:cv,attachData:"",cancelled:false};
ui.mmOcr={step:"busy",source:source,attach:attach,text:"",progress:"読み取り中…"};render();
const state=mmOcrState;
try{
if(attach){
const as=Math.min(1,720/cv.width),ac=document.createElement("canvas");
ac.width=Math.round(cv.width*as);ac.height=Math.round(cv.height*as);
ac.getContext("2d").drawImage(cv,0,0,ac.width,ac.height);
state.attachData=ac.toDataURL("image/jpeg",0.72);ac.width=0;ac.height=0;
}
const got=await mmOcrRecognize(cv,p=>{if(!state.cancelled&&ui.mmOcr){ui.mmOcr.progress=p;const el=document.querySelector(".mm-ocr-sheet .muted");if(el)el.textContent=p}});
if(state.cancelled)return;
cv.width=0;cv.height=0;state.canvas=null;
if(!got.text)throw new Error("アウト：文字を読み取れませんでした。明るい場所で、文字が大きく写るように撮ってください");
ui.mmOcr={step:"result",source:source,attach:attach,text:got.text,quality:got.quality,progress:""};render();
}catch(e){
if(state.cancelled)return;
const msg=e&&e.message?e.message:"読み取りに失敗しました";
mmOcrDiscard();
ui.mmOcr={step:"error",source:source,attach:false,text:"",progress:msg};render();
}
}
async function mmOcrHandleFile(file){
const source=(ui.mmOcr&&ui.mmOcr.source)||"new";
const attach=!!(ui.mmOcr&&ui.mmOcr.attach);
ui.mmOcr={step:"busy",source:source,attach:attach,text:"",progress:"画像を準備中…"};render();
try{
if(!file||!/^image\//.test(file.type||""))throw new Error("画像ファイルを選んでください");
let bmp=null,url="";
if(window.createImageBitmap){try{bmp=await createImageBitmap(file,{imageOrientation:"from-image"})}catch(e){bmp=null}}
let img=bmp;
if(!img){
url=URL.createObjectURL(file);
img=await new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=()=>reject(new Error("画像を開けませんでした"));im.src=url});
}
const iw=img.width||img.naturalWidth,ih=img.height||img.naturalHeight;
const scale=Math.min(1,2400/Math.max(iw,ih));
const cv=document.createElement("canvas");
cv.width=Math.max(1,Math.round(iw*scale));cv.height=Math.max(1,Math.round(ih*scale));
const ctx=cv.getContext("2d",{willReadFrequently:true});
ctx.fillStyle="#fff";ctx.fillRect(0,0,cv.width,cv.height);ctx.drawImage(img,0,0,cv.width,cv.height);
if(url)URL.revokeObjectURL(url);
if(bmp&&bmp.close)bmp.close();
await mmOcrHandleCanvas(cv,source,attach);
}catch(e){
mmOcrDiscard();
ui.mmOcr={step:"error",source:source,attach:false,text:"",progress:e&&e.message?e.message:"読み取りに失敗しました"};render();
}
}
function mmOcrTextFromSheet(){const el=document.getElementById("mm-ocr-text");return mmOcrNormalize(el?el.value:((ui.mmOcr&&ui.mmOcr.text)||""))}
function mmOcrAppendToNote(note,text,attachData){
 if(!note)return false;
 const oldBody=String(note.body||"");
 const sep=oldBody&&!oldBody.endsWith("\n")?"\n\n":"";
 note.body=oldBody+sep+text;
 note.html=sanitizeHTML(String(note.html||mmBodyHtmlFromText(oldBody))+mmBodyHtmlFromText(sep+text)+(attachData?'<div><img src="'+attachData+'" alt="メモの画像"></div>':""));
 note.updatedAt=Date.now();return true;
}
async function mmOcrApply(mode){
 const text=mmOcrTextFromSheet();
 const state=mmOcrState,source=state?state.source:((ui.mmOcr&&ui.mmOcr.source)||"new");
 const attachData=state&&state.attach?state.attachData:"";
 if(!text){toast("抽出結果が空です");return}
 if(mode==="copy"){
  mmOcrDiscard();render();
  if(typeof copyText==="function")copyText(text);
  else if(navigator.clipboard&&navigator.clipboard.writeText){try{await navigator.clipboard.writeText(text);toast("コピーしました")}catch(e){toast("コピーできませんでした")}}
  else toast("コピーできませんでした");
  return;
 }
 if(mode==="new"){
  const now=Date.now();
  const note={id:uid(),createdAt:now,updatedAt:now,kind:"note",items:[],url:"",archived:false,locked:false,color:"",catId:"",fromTpl:false,sortOrder:data.notes.length,deletedAt:null,
   title:(text.split("\n").map(x=>x.trim()).find(Boolean)||"OCRメモ").slice(0,40),body:text,html:sanitizeHTML(mmBodyHtmlFromText(text)+(attachData?'<div><img src="'+attachData+'" alt="メモの画像"></div>':"")),
   folderId:ui.noteFolderId||"",tags:[],pinned:false,fav:false,stars:0};
  data.notes.push(note);mmOcrDiscard();
  if(source==="new"){ui.mmEdit=JSON.parse(JSON.stringify(note));ui.mmDraftRestored=false;mmSnapshot()}
  save();render();toast("新規メモを作成しました");return;
 }
 if(source==="old"){
  const note=byId(data.notes,ui.editNoteId);
  if(!note){mmOcrDiscard();render();toast("メモが見つかりません");return}
  syncRichFromDOM();mmOcrAppendToNote(note,text,attachData);if(mmAutosaveOn())touchNote(note);else mmOldMarkUnsaved();
 }else{
  if(!ui.mmEdit)ui.mmEdit={title:"",body:"",folderId:ui.noteFolderId||"",tags:[],pinned:false,fav:false,stars:0};
  mmSyncFormOnly(); /* v843: 追記も編集中データへだけ。保存は完了で */
  const _tmp={...ui.mmEdit};
  mmOcrAppendToNote(_tmp,text,attachData);
  ui.mmEdit=_tmp;mmMarkUnsaved();
 }
 mmOcrDiscard();render();toast("本文に追記しました");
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
 let h='<div class="mm-overlay mm2-menu" onclick="if(event.target===this)closeMemoMenu()"><div class="mm-sheet mm-action-sheet">'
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
 }else if(mode==="tags"){
  h+='<div class="mm-sec">タグ</div>'
   +'<label class="field"><span>タグ（スペースかカンマ区切り・空白入りは「買い物 メモ」）</span><input type="text" id="memo-tags-input" placeholder="例：買い物 急ぎ" value="'+esc(mmFormatTags(item.tags))+'" onkeydown="if(event.key===\'Enter\')saveMemoTags(\''+kind+"','"+id+'\')"></label>'
   +'<div class="btns"><button class="btn" onclick="saveMemoTags(\''+kind+"','"+id+'\')">保存</button>'
   +'<button class="btn" onclick="ui.memoMenu.mode=\'\';render()">‹ 戻る</button></div>';
 }else{
  if(!locked)h+='<div class="btns mm-rename-row"><input type="text" id="rename-input" value="'+esc(kind==="folder"?item.name:(item.title||""))+'">'
   +'<button class="btn" onclick="saveRenameInline(\''+kind+"','"+id+'\')">保存</button></div>';
  if(!isF)h+='<div class="mm-sec">★ 重要度（♥お気に入りとは別）</div><div>'+starHTML("notes",id,item.stars)+"</div>";
  if(!isF)h+='<button class="btn" onclick="mmToggleFav(\''+id+'\');ui.memoMenu=null;render()">'+(mmFav(item)?"♥ お気に入りから外す":"♥ お気に入りに追加")+"</button>";
  h+='<div class="mm-sec">🎨 '+(isF?"フォルダの色（なし＝自動の色）":"色（背景まで反映）")+'</div><div class="mm2-color-row">'
   +["#30d158","#ff9500","#0062cc","#dc2626","#e8b34b","#5a5a5e",""].map(c=>mmColorDotHTML(c,"setMemoColor('"+kind+"','"+id+"','"+c+"');ui.memoMenu=null;render()")).join("")+'</div>';
  h+='<button class="btn" onclick="toggleLockMemo(\''+kind+"','"+id+'\')">'
   +(locked?"ロックを解除":"ロックする")+"</button>";
  /* 88: …メニューは旧画面寄りの項目（色・並べ替え・カテゴリ）を外し、よく使うものだけに絞る */
  if(!isF)h+='<button class="btn" onclick="ui.memoMenu.mode=\'tags\';ui._focusId=\'memo-tags-input\';render()">タグ: '
   +esc((item.tags||[]).map(t=>"#"+t).join(" ")||"なし")+"</button>";
  if(!locked){
   if(!isF)h+='<button class="btn" onclick="togglePinMemo(\''+kind+"','"+id+'\')">'
    +(item.pinned?"📌 ピン留めを解除":"📌 ピン留め（概要の上に固定）")+"</button>";
   if(item.archived)h+='<button class="btn" onclick="toggleArchiveMemo(\''+kind+"','"+id+'\')">アーカイブを解除</button>';
   h+='<button class="btn" onclick="ui.memoMenu.mode=\'move\';render()">📁 フォルダへ移動…</button>';
   if(isF){
    h+='<button class="btn" onclick="ui.memoMenu=null;ui.noteFolderId=\''+id+'\';createNote()">ここにメモを作成</button>';
    h+='<button class="btn" onclick="ui.memoMenu=null;ui.noteFolderId=\''+id+'\';addFolder()">ここにフォルダを作成</button>';
   }
   h+='<button class="btn" onclick="mmCopyItem(\''+kind+'\',\''+id+'\')">📋 コピー（貼り付け用）</button>';
   if(ui.mmClipboard)h+='<button class="btn" onclick="mmPasteItem(\''+(isF?id:(item.folderId||""))+'\')">'+esc(mmClipboardLabel())+(isF?"をここへ":"を同じフォルダへ")+'</button>';
   if(!isF)h+='<button class="btn" onclick="mmSelectAllCopy()">📋 本文を全部選択コピー</button>';
   if(!isF)h+='<button class="btn" onclick="duplicateNote(\''+id+'\')">複製する</button>';
   if(isF)h+='<button class="btn mm2-menu-delete delete" onclick="ui.memoMenu=null;trashMemoItem(\'folder\',\''+id+'\')">🗑 フォルダを削除（ゴミ箱へ）</button>';
   else h+='<button class="btn mm2-menu-delete delete" onclick="ui.memoMenu=null;trashMemoItem(\'note\',\''+id+'\')">🗑 メモを削除（ゴミ箱へ）</button>';
  }else{
   h+='<p class="muted">ロック中は、名前変更・移動・削除などができません。先にロックを解除してください。</p>';
  }
 }
 /* 閉じるは上部だけ（重複させない） */
 h+='</div></div>';
 return h;
}
function saveRenameInline(kind,id){
 const item=kind==="folder"?byId(data.folders,id):byId(data.notes,id);if(!item)return;
 const name=($("rename-input")?$("rename-input").value:"").trim();if(!name){toast("名前を入力してください");return}
 if(kind==="folder")item.name=name;else item.title=name;
 item.updatedAt=Date.now();save();toast("保存しました");render();
}
function setMemoColor(kind,id,color){
 const item=memoItem(kind,id);if(!item)return;
 item.color=item.color===color?"":color;item.updatedAt=Date.now();save();render();
}
/* 50・51: タグ区切りはどこでも同じ。空白入りタグは「買い物 メモ」のように囲む */
function mmParseTags(v){
 const out=[];let rest=String(v||"");
 rest=rest.replace(/「([^」]+)」|"([^"]+)"|'([^']+)'|\[([^\]]+)\]/g,(m,a,b,c,d)=>{
  const t=(a||b||c||d||"").trim();if(t&&!out.includes(t))out.push(t);return " ";
 });
 rest.split(/[\s,、　#]+/).forEach(t=>{t=t.trim();if(t&&!out.includes(t))out.push(t)});
 return out;
}
function mmFormatTags(tags){
 return (tags||[]).map(t=>/[\s,、　]/.test(t)?"「"+t+"」":t).join(" ");
}
function saveMemoTags(kind,id){
 const item=memoItem(kind,id);if(!item)return;
 const el=document.getElementById("memo-tags-input");
 item.tags=mmParseTags(el?el.value:"");
 item.updatedAt=Date.now();ui.memoMenu=null;save();toast("タグを保存しました");render();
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

/* ===== メモ帳：パスワード画面と同じ見た目・中身（v795移行） =====
   データは既存 data.notes / data.folders をそのまま使う（消さない）。
   メモ入力／フォルダ9個＋中フォルダ／タグ・お気に入り／ゴミ箱。マスター不要。
   リスト画面（tab=list）と旧編集画面は memoHTML の振り分けに残す（v876）。 */
const MEMO_VAULT_FOLDERS=[["日常","☀️","#FF9500"],["仕事","💼","#007AFF"],["買い物","🛍","#FF2D55"],["お金","💴","#2E9E5B"],["健康","🏥","#FF3B30"],["趣味","🎬","#AF52DE"],["家族","🏠","#30B0C7"],["大事","⭐","#FFCC00"],["その他","🔖","#A2845E"]];
function mmEnsureFolders(){
 mmMigrateFav();
 const has=data.folders.some(f=>folderScope(f)==="memo"&&!f.deletedAt);
 if(has||data._memoVaultSeeded)return;
 MEMO_VAULT_FOLDERS.forEach((a,i)=>{
  if(!data.folders.some(f=>folderScope(f)==="memo"&&f.name===a[0]&&!(f.parentId||"")))
   data.folders.push({id:uid(),name:a[0],parentId:"",scope:"memo",deletedAt:null,stars:0,archived:false,locked:false,tags:[],color:"",sortOrder:i,updatedAt:Date.now()});
 });
 data._memoVaultSeeded=true;save();
}
/* 65: 自作フォルダは全部同じ絵にしない。名前の頭文字＋色（選んだ色があればそれ、無ければ名前から決まる色） */
function mmLineCls(key){let h=0;const k=String(key||"");for(let i=0;i<k.length;i++)h=(h*31+k.charCodeAt(i))>>>0;return "mm2-line-"+(h%6)}
function mmIcon(folder){
 const f=folder&&typeof folder==="object"?folder:null;
 const name=f?f.name:String(folder||"");
 /* v810 Folino: 四角い塗りアイコンをやめ、色付きの線だけフォルダに */
 return '<span class="mm2-emoji mm2-line-icon '+mmLineCls(String((f&&f.id)||"")+name)+'"'+(f&&f.color?' style="color:'+esc(f.color)+'"':"")+' aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg></span>';
}
/* v835: メモ一覧左の色付き4本線は削除（タイトルを左端から出す。フォルダの絵は残す） */
/* 61・69・70: 📌ピン留め（概要の上に固定）／♥お気に入り（お気に入りタブ）／★重要度（0〜5）は別物。
   お気に入りは fav だけを見る。旧データは今お気に入りに出ている分を fav へ移して消さない */
function mmFav(n){if(!n)return false;return n.fav!==undefined?!!n.fav:!!(n.pinned||(n.stars||0)>=4)}
/* v834: お気に入りは共通フラグfavだけを見る。編集中はui.mmEditを正とし、ヘッダー♥・分類・…・詳細で食い違わせない */
function mmFavLive(x){if(ui.mmEdit&&x&&((x.id&&x.id===ui.mmEdit.id)||x===ui.mmEdit))return mmFav(ui.mmEdit);return mmFav(x)}
function mmFavBadgeHTML(x,fn){const on=mmFavLive(x);return '<button type="button" class="mm2-edit-icon mm2-fav-badge'+(on?" is-on":" is-off")+'" aria-label="'+(on?"お気に入りから外す":"お気に入りに追加")+'" aria-pressed="'+on+'" title="'+(on?"♥ お気に入り":"お気に入りに追加")+'" onclick="'+fn+'">'+(on?"♥":"♡")+'</button>'}
/* v916: ヘッダー📌ピン留め（♡の並び）。中は色付き＋薄い地、解除中はグレーで一目で分かる */
function mmPinBadgeHTML(x){const on=!!(ui.mmEdit&&x&&((x.id&&x.id===ui.mmEdit.id)||x===ui.mmEdit)?ui.mmEdit.pinned:x&&x.pinned);return '<button type="button" class="mm2-edit-icon mm2-pin-badge'+(on?" is-on":" is-off")+'" aria-label="'+(on?"ピン留めを解除":"ピン留めする")+'" aria-pressed="'+on+'" title="'+(on?"📌 ピン留め中":"ピン留めする")+'" onclick="mmEditTogglePin()">📌</button>'}
function mmSyncFav(on){if(ui.mmEdit)ui.mmEdit.fav=!!on;const f=document.getElementById("mm-fav");if(f)f.checked=!!on;const b=document.querySelector(".mm2-fav-badge");if(b){b.className="mm2-edit-icon mm2-fav-badge "+(on?"is-on":"is-off");b.textContent=on?"♥":"♡";b.setAttribute("aria-pressed",!!on);b.setAttribute("aria-label",on?"お気に入りから外す":"お気に入りに追加");b.title=on?"♥ お気に入り":"お気に入りに追加"}}
function mmMigrateFav(){
 let changed=false;
 for(const n of data.notes)if(n.fav===undefined){n.fav=!!(n.pinned||(n.stars||0)>=4);changed=true}
 if(changed)save();
}
function mmNotes(){return data.notes.filter(n=>n.kind!=="list"&&!n.archived&&!inTrashFolder(n.folderId)&&!inArchFolder(n.folderId))}
/* v812 最重要: ゴミ箱のメモは、入っているフォルダごとゴミ箱でも出す（mmNotesはゴミ箱フォルダ内を除くため、削除済みメモが見えなくなっていた） */
function mmTrashNotes(){return data.notes.filter(n=>n.kind!=="list"&&!n.archived&&n.deletedAt)}
/* v843: 自動保存は既定OFF（タイトルも本文も）。書いてる途中で勝手に保存されて
   混乱するため。保存は「完了」（旧編集は「保存」）を押した時だけ。
   慣れたらメモ帳設定のスイッチでONに戻せる */
function mmAutosaveOn(){return !!(data.display&&data.display.mmAutosave)}
function setMmAutosave(on){if(!data.display||typeof data.display!=="object")data.display={};data.display.mmAutosave=!!on;save();toast(on?"自動保存をONにしました":"自動保存をOFFにしました（「保存」で保存）");render()}
function mmSaveStateDefault(){return mmAutosaveOn()?"自動保存：入力すると保存します":"自動保存OFF：「保存」で保存します"}
function mmTabNow(){return ["overview","fav","all","folder","tag","trash","mmsettings"].includes(ui.mmTab)?ui.mmTab:"overview"}
/* 21: タブを押したら検索を消す（タグから検索へ入る時だけ keepQ で残す） */
function mmSetTab(t,keepQ){if(ui.mmEdit&&!ui._mmLeaveApproved){mmRequestLeaveEdit({type:"tab",t:t,keepQ:!!keepQ});return}ui._mmLeaveApproved=false;ui._swipeOpenKey=null;ui._rowSwipeAt=0;if(ui.mmEdit){ui.mmEdit=null}ui.mmCreateOpen=false;ui.mmTab=t;ui.mmFav=false;ui.mmTrash=false;ui.mmUnfiled=false;ui.mmSelect=false;ui.mmSel={};ui.mmMemoExpandAll=false;if(!keepQ){ui.mmQ="";ui._mmSavedQ="";ui.mmTag=""}ui.noteFolderId=""; /* v817: 概要タブでもフォルダから出て全体に戻る */render();const sc=document.querySelector('.mm2-scroll');if(sc)sc.scrollTop=0}
/* 52: タグは部分一致でなく完全一致で絞る（似た文字のメモを出さない） */
function mmOpenTag(enc){
 ui.mmTag=decodeURIComponent(enc);ui.mmQ="";ui._mmSavedQ="";ui.mmTab="all";ui.mmFav=false;ui.mmTrash=false;
 mmPushHistory("tag");render();window.scrollTo(0,0);
}
function mmClearTag(){ui.mmTag="";render()}
/* 74: 並び順は更新順／作成順／名前順を切り替えられる（既定は更新順） */
function mmSortMode(){return ["updated","created","name"].includes(ui.mmSort)?ui.mmSort:"updated"}
function mmSetSort(m){ui.mmSort=m;render()}
function mmSetSortDir(d){ui.mmSortDir=d;render()}
/* v842: メモはリスト式だけ */
function mmSortNotes(arr){
 const m=mmSortMode();
 return arr.slice().sort((a,b)=>{
  const dir=ui.mmSortDir==="asc"?-1:1;
  if(m==="name")return dir*(String(a.title||"無題のメモ").localeCompare(String(b.title||"無題のメモ"),"ja")||((b.updatedAt||0)-(a.updatedAt||0)));
  if(m==="created")return dir*(((b.createdAt||b.updatedAt||0)-(a.createdAt||a.updatedAt||0))||((b.updatedAt||0)-(a.updatedAt||0)));
  return dir*((b.updatedAt||0)-(a.updatedAt||0));
 });
}
/* 75: 未分類（フォルダの外）だけを見る入口 */
function mmOpenUnfiled(){ui.mmTab="all";ui.mmUnfiled=true;ui.mmQ="";ui._mmSavedQ="";ui.mmTag="";ui.noteFolderId="";render();const sc=document.querySelector('.mm2-scroll');if(sc)sc.scrollTop=0}
/* 73: 複数選んで一括でフォルダ移動・ゴミ箱へ */
function mmSelIds(){if(!ui.mmSel||typeof ui.mmSel!=="object")ui.mmSel={};return Object.keys(ui.mmSel).filter(k=>ui.mmSel[k])}
function mmToggleSelectMode(){ui.mmSelect=!ui.mmSelect;ui.mmSel={};ui._swipeOpenKey=null;ui.mmFilterOpen=false;ui.mmSortOpen=false;render()}
function mmToggleSel(id){if(!ui.mmSel||typeof ui.mmSel!=="object")ui.mmSel={};if(ui.mmSel[id])delete ui.mmSel[id];else ui.mmSel[id]=true;render()}
function mmBulkMove(){
 const ids=mmSelIds();if(!ids.length){toast("メモを選んでください");return}
 const sel=document.getElementById("mm-bulk-folder");
 const target=sel?sel.value:"";
 if(target&&!validFolderId(target,"memo")){toast("移動先フォルダが見つかりません");return}
 let n=0;
 for(const id of ids){const x=byId(data.notes,id);if(x&&!x.deletedAt&&!x.locked){x.folderId=target||"";x.updatedAt=Date.now();n++;if(ui.mmEdit&&ui.mmEdit.id===id)ui.mmEdit.folderId=target||""}}
 ui.mmSel={};ui.mmSelect=false;save();toast(n+"件を"+(target?"「"+folderPath(target)+"」へ":"未分類へ")+"移動しました");render();
}
function mmBulkTrash(){
 const ids=mmSelIds();if(!ids.length){toast("メモを選んでください");return}
 if(!cfm("選んだメモ"+ids.length+"件をゴミ箱へ移しますか？\nまだ完全削除ではありません。ゴミ箱から戻せます。",()=>mmBulkTrash()))return;
 let n=0;const items=[];
 for(const id of ids){const x=byId(data.notes,id);if(x&&!x.deletedAt&&!x.locked){x.deletedAt=new Date().toISOString();x.updatedAt=Date.now();mmDraftClear(id);items.push({coll:"notes",id});n++}}
 ui.mmSel={};ui.mmSelect=false;save();render();undoDeleteToast(items);
}
function mmSelectBarHTML(){
 if(!ui.mmSelect)return "";
 const n=mmSelIds().length;
 const opts='<option value="">未分類（フォルダの外）</option>'+aliveFolders("memo").map(f=>'<option value="'+f.id+'">📁 '+esc(folderPath(f.id))+'</option>').join("");
 return '<div class="mm2-selectbar" role="group" aria-label="選んだメモの一括操作"><b>選んだメモ '+n+'件</b>'
  +'<label class="mm2-bulk-label"><span>移動先</span><select id="mm-bulk-folder" aria-label="一括移動の移動先フォルダ">'+opts+'</select></label>'
  +'<div class="mm2-select-actions"><button type="button" class="btn" '+(n?"":"disabled")+' onclick="mmBulkMove()">📁 移動する</button>'
  +'<button type="button" class="btn mm2-bulk-trash" '+(n?"":"disabled")+' onclick="mmBulkTrash()">🗑 ゴミ箱へ</button>'
  +'<button type="button" class="btn" '+(n?"":"disabled")+' onclick="mmCopySelected()">📋 コピー</button>'
  +'<button type="button" class="btn" onclick="mmToggleSelectMode()">やめる</button></div></div>';
}
/* 80: ゴミ箱の中身を開いて確認してから戻す・消す判断ができる */
function mmTrashOpen(id){ui.mmTrashView=ui.mmTrashView===id?"":id;render()}
function mmTrashDetailHTML(x){
 if(ui.mmTrashView!==x.id)return "";
 const f=x.folderId?byId(data.folders,x.folderId):null;
 return '<div class="mm2-trash-detail"><b>'+esc(x.title||"無題のメモ")+'</b>'
  +'<p class="muted">'+(x.createdAt?"作成 "+mmDateFull(x.createdAt)+" ・ ":"")+(x.updatedAt?"更新 "+mmDateFull(x.updatedAt)+" ・ ":"")
  +(f?"場所 "+esc(folderPath(x.folderId)):"未分類")+((x.tags||[]).length?" ・ "+esc(x.tags.map(t=>"#"+t).join(" ")):"")+'</p>'
  +'<div class="mm2-trash-body">'+esc(x.body||"（本文なし）")+'</div></div>';
}
/* 56: ダブルタップで同じ操作が2回走らないようにする */
function mmTapGuard(key){
 if(!ui._mmTapAt||typeof ui._mmTapAt!=="object")ui._mmTapAt={};
 const now=Date.now();
 if(now-(ui._mmTapAt[key]||0)<600)return true;
 ui._mmTapAt[key]=now;return false;
}
/* 57: ブラウザ戻るで編集・フォルダ・タグから戻れるようにする */
function mmPushHistory(kind){
 try{
  if(!ui._mmPopBound){
   ui._mmPopBound=true;
   window.addEventListener("popstate",()=>{
    if(ui.mmEdit){mmRequestLeaveEdit({type:"close"});return}
    if(ui.mmTag){ui.mmTag="";ui.mmTab="tag";render();return}
    if(ui.noteFolderId){mmBack();return}
   });
  }
  history.pushState({mm:kind},"");
 }catch(e){}
}
/* 22: 検索を消すボタン */
function mmClearSearch(){clearTimeout(window._mmq);ui.mmQ="";ui._mmSavedQ="";ui.mmTag="";render();const e=document.querySelector(".mm2-page input[type=search]");if(e)e.focus()}
/* 26: 変換中は再描画せず、カーソル位置を覚えて戻す */
function mmSearchInput(el){
 ui.mmQ=el.value;
 ui._mmQSel=[el.selectionStart,el.selectionEnd];
 if(ui._mmComposing)return;
 clearTimeout(window._mmq);
 window._mmq=setTimeout(()=>{
  if(ui._mmComposing)return;
  render();
  const e=document.querySelector(".mm2-page input[type=search]");
  if(e){e.focus();const s=ui._mmQSel||[e.value.length,e.value.length];try{e.setSelectionRange(Math.min(s[0],e.value.length),Math.min(s[1],e.value.length))}catch(err){}}
 },60); /* v811: Enter不要の即時検索 */
}
function mmSearchCompStart(){ui._mmComposing=true;clearTimeout(window._mmq)}
function mmSearchCompEnd(el){ui._mmComposing=false;mmSearchInput(el)}
/* 24: 検索で当たった所に色を付ける */
function mmHighlight(text){
 const q=(ui.mmQ||"").trim();
 const s=String(text==null?"":text);
 if(!q)return esc(s);
 const lower=s.toLowerCase(),lq=q.toLowerCase();
 let out="",i=0;
 while(true){
  const j=lower.indexOf(lq,i);
  if(j<0){out+=esc(s.slice(i));break}
  out+=esc(s.slice(i,j))+'<mark class="mm2-hit">'+esc(s.slice(j,j+q.length))+"</mark>";
  i=j+q.length;
 }
 return out;
}
/* 28: 戻った時にスクロール位置を戻す */
function mmScrollKey(){return mmTabNow()+"|"+(ui.noteFolderId||"")+"|"+(ui.mmQ||"")}
function mmSaveScroll(){
 if(!ui._mmScroll||typeof ui._mmScroll!=="object")ui._mmScroll={};
 const sc=document.querySelector(".mm2-scroll");ui._mmScroll[mmScrollKey()]=sc?sc.scrollTop:0;
}
function mmRestoreScroll(){
 const y=ui._mmScroll?ui._mmScroll[mmScrollKey()]:undefined;
 const set=()=>{const sc=document.querySelector(".mm2-scroll");if(sc)sc.scrollTop=(typeof y==="number"?y:0)};
 set();if(typeof requestAnimationFrame==="function")requestAnimationFrame(set);
}
/* v843: 選択画面はヘッダーからフッターへ移動（概要／お気に入り／全てのメモ／選択） */
function mmFooterSelect(){
 if(ui.mmSelect){ui.mmSelect=false;ui.mmSel={};render();return}
 if(ui.mmEdit&&!ui._mmLeaveApproved){mmRequestLeaveEdit({type:"select"});return}
 ui._mmLeaveApproved=false;ui.mmCreateOpen=false;ui.mmSelect=true;ui.mmSel={};ui._swipeOpenKey=null;ui.mmFilterOpen=false;ui.mmSortOpen=false;render();
}
function mmNavHTML(){
 const t=ui.mmSelect?"select":mmTabNow();
 const svg=(d)=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+d+'</svg>';
 const b=(key,icon,label)=>'<button type="button" class="vault-nav-btn'+(t===key?" on":"")+'"'+(t===key?' aria-current="page"':"")+' onclick="mmSetTab(\''+key+'\')"><span aria-hidden="true">'+icon+'</span>'+label+'</button>';
 const sel='<button type="button" class="vault-nav-btn mm2-nav-select'+(t==="select"?" on":"")+'"'+(t==="select"?' aria-current="page"':"")+' aria-label="メモを選択" aria-pressed="'+!!ui.mmSelect+'" onclick="mmFooterSelect()"><span aria-hidden="true">'+svg('<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8.5 12.5l2.5 2.5 4.5-5"/>')+'</span>選択</button>';
 return '<div class="vault-nav mm2-nav">'+b("overview",svg('<path d="M4 11l8-7 8 7v9a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1z"/>'),"概要")+b("fav",svg('<path d="M12 20l-7-4.5A4.5 4.5 0 0 1 12 6a4.5 4.5 0 0 1 7 9.5z"/>'),"お気に入り")+b("all",svg('<path d="M5 4h14v16H5zM9 9h6M9 13h6"/>'),"全てのメモ")+sel+'</div>';
}
function mmDateLabel(ts){
 if(!ts)return "";
 const d=new Date(ts),now=new Date(),pad=x=>String(x).padStart(2,"0");
 const hm=pad(d.getHours())+":"+pad(d.getMinutes());
 if(d.toDateString()===now.toDateString())return "今日 "+hm;
 const y=d.getFullYear()===now.getFullYear()?"":d.getFullYear()+"/";
 return y+(d.getMonth()+1)+"/"+d.getDate()+" "+hm;
}
function mmDateFull(ts){
 if(!ts)return "";
 const d=new Date(ts),pad=x=>String(x).padStart(2,"0");
 return d.getFullYear()+"/"+(d.getMonth()+1)+"/"+d.getDate()+" "+pad(d.getHours())+":"+pad(d.getMinutes());
}
function mmSwipeWrap(kind,id,inner,color){
 const key="memo:"+kind+":"+id;
 return '<div class="swipe-wrap mm2-swipe"><div class="swipe-actions">'
  +'<button type="button" class="swipe-act red" aria-label="この'+(kind==="folder"?"フォルダ":"メモ")+'を削除" onclick="event.stopPropagation();ui._swipeOpenKey=null;trashMemoItem(\''+kind+'\',\''+id+'\')">削除</button></div>'
  /* 77: 削除ボタン1個分=84px。開く幅とボタンの幅を合わせる */
  +'<div class="mm2-row swipe-front'+(ui._swipeOpenKey===key?" swipe-open":"")+(color?" mm2-has-color":"")+'"'+mmColorStyle(color)+' data-swipe-w="84" ontouchstart="rowSwipeStart(event)" ontouchmove="rowSwipeMove(event)" ontouchend="rowSwipeEnd(event,\'memo\',\''+id+'\',\''+kind+'\')" ontouchcancel="rowSwipeCancel(event)" onpointerdown="rowSwipePointerDown(event)" onpointermove="rowSwipePointerMove(event)" onpointerup="rowSwipePointerUp(event,\'memo\',\''+id+'\',\''+kind+'\')" onpointercancel="rowSwipeCancel(event)">'
  +inner+'</div></div>';
}
/* v837: 全てのメモ一覧をサンプルに揃える共通行。
   左に種別（テキスト／チェックリスト）、タイトル・本文抜粋・時刻、
   右端に赤♥とチェックリスト未完了件数。全一覧で同じ行を使う。 */
function mmNoteCheckStats(x){
 const body=x.body||htmlToText(x.html||"");
 const lines=String(body).split("\n").map(s=>s.trim()).filter(Boolean);
 let unchecked=lines.filter(s=>s.startsWith("☐")).length;
 let checked=lines.filter(s=>s.startsWith("☑")).length;
 if(Array.isArray(x.items)&&x.items.length){unchecked+=x.items.filter(i=>!i.c).length;checked+=x.items.filter(i=>i.c).length}
 return {unchecked,checked,isCheck:unchecked+checked>0||x.kind==="list"};
}
function mmNoteExcerpt(x){
 const body=x.body||htmlToText(x.html||"");
 const lines=String(body).split("\n").map(s=>s.trim().replace(/^[☐☑]\s*/,"")).filter(Boolean);
 return lines.join(" ").slice(0,120);
}
function mmTypeIconHTML(x){
 const st=mmNoteCheckStats(x);
 const d=st.isCheck
  ?'<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8.5 12.5l2.5 2.5 4.5-5"/>'
  :'<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4M10 12h5M10 16h5"/>';
 return '<span class="mm2-type-icon'+(st.isCheck?" is-check":"")+'" role="img" aria-label="'+(st.isCheck?"チェックリスト":"テキストメモ")+'" title="'+(st.isCheck?"チェックリスト":"テキスト")+'"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+d+'</svg></span>';
}
function mmRowHTML(x,showPath){
 const f=x.folderId?byId(data.folders,x.folderId):null;
 const st=mmNoteCheckStats(x);
 const excerpt=mmNoteExcerpt(x);
 const fullBody=ui.mmMemoExpandAll?String(x.body||htmlToText(x.html||"")).trim():"";
 const metaSub=[mmDateLabel(x.updatedAt||x.createdAt),showPath&&f?"📁 "+folderPath(x.folderId):"",(x.tags||[]).map(t=>"#"+t).join(" ")].filter(Boolean).join(" ・");
 const selBox=ui.mmSelect?'<label class="mm2-sel"><input type="checkbox" aria-label="メモ「'+esc(x.title||"無題のメモ")+'」を選ぶ" '+((ui.mmSel&&ui.mmSel[x.id])?"checked":"")+' onchange="mmToggleSel(\''+x.id+'\')"></label>':"";
 const side=(st.isCheck?'<span class="mm2-unchecked" role="img" aria-label="未完了'+st.unchecked+'件" title="未完了'+st.unchecked+'件">☐ '+st.unchecked+'</span>':"")
  +(mmFav(x)?'<span class="mm2-badge mm2-badge-fav" role="img" aria-label="お気に入り" title="♥ お気に入り（お気に入りタブに集まる）">♥</span>':"");
 return mmSwipeWrap("note",x.id,selBox+'<button type="button" class="mm2-main mm2-sample-row" oncontextmenu="event.preventDefault();openMemoMenu(\'note\',\''+x.id+'\')" aria-label="メモ「'+esc(x.title||"無題のメモ")+'」を開く" onclick="if(ui.mmSelect){mmToggleSel(\''+x.id+'\');return}if(ui._rowSwipeAt&&Date.now()-ui._rowSwipeAt<700)return;if(ui._swipeOpenKey){ui._swipeOpenKey=null;render();return}mmEdit(\''+x.id+'\')">'+mmTypeIconHTML(x)+'<span class="mm2-text"><span class="mm2-title-row"><b>'+mmHighlight(x.title||"無題のメモ")+'</b>'
  +(x.pinned?'<span class="mm2-badge mm2-badge-pin" role="img" aria-label="ピン留め" title="📌 ピン留め（概要の上に固定）">📌</span>':"")
  +((x.stars||0)>0?'<span class="mm2-badge mm2-badge-stars" role="img" aria-label="重要度 '+(x.stars||0)+'／5" title="★ 重要度 '+(x.stars||0)+'／5（お気に入りとは別）">★'+(x.stars||0)+'</span>':"")+'</span>'
  +(fullBody?'<small class="mm2-excerpt mm2-excerpt-full">'+mmHighlight(fullBody)+'</small>':(excerpt?'<small class="mm2-excerpt">'+mmHighlight(excerpt)+'</small>':""))
  +(metaSub?'<small class="mm2-meta mm2-meta-sub">'+mmHighlight(metaSub)+'</small>':"")+'</span>'
  +(side?'<span class="mm2-row-side">'+side+'</span>':"")+'</button>',x.color);
}
/* v837: 日付見出し（今日／昨日／日付）で分ける共通グループ */
function mmDateGroupLabel(ts){
 if(!ts)return "日付なし";
 const d=new Date(ts),now=new Date();
 const day=x=>new Date(x.getFullYear(),x.getMonth(),x.getDate()).getTime();
 const diff=Math.round((day(now)-day(d))/86400000);
 if(diff===0)return "今日";
 if(diff===1)return "昨日";
 const w="日月火水木金土"[d.getDay()];
 return (d.getFullYear()===now.getFullYear()?"":d.getFullYear()+"年")+(d.getMonth()+1)+"月"+d.getDate()+"日（"+w+"）";
}
function mmDateGroupedHTML(notes){
 const groups=new Map();
 for(const x of notes){const k=mmDateGroupLabel(x.updatedAt||x.createdAt);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(x)}
 return [...groups.entries()].map(([label,rows])=>'<h3 class="mm2-sec mm2-date-sec">'+esc(label)+'</h3><div class="mm2-card">'+rows.map(x=>mmRowHTML(x,true)).join("")+'</div>').join("");
}
/* 64: 件数は直下だけでなく中フォルダの中身まで含めて出す */
function mmFolderCounts(f){
 const ids=new Set([f.id]);let changed=true;
 while(changed){changed=false;
  for(const x of data.folders)if(!ids.has(x.id)&&ids.has(x.parentId)&&folderScope(x)==="memo"&&!x.deletedAt){ids.add(x.id);changed=true}}
 const notes=mmNotes().filter(x=>!x.deletedAt);
 const direct=notes.filter(x=>(x.folderId||"")===f.id).length;
 const total=notes.filter(x=>ids.has(x.folderId||"")).length;
 return {direct,total,subFolders:ids.size-1,inner:total-direct};
}
function mmFolderMeta(f,showPath){
 const c=mmFolderCounts(f);
 let meta=c.subFolders?"メモ合計"+c.total+"件（直下"+c.direct+"件・中フォルダ"+c.subFolders+"個の中"+c.inner+"件）":"メモ"+c.total+"件";
 if(showPath&&f.parentId)meta+=" ・ 場所 "+folderPath(f.parentId);
 return meta;
}
function mmFolderRowHTML(f,showPath){
 const c=mmFolderCounts(f);
 const subParts=[];if(c.subFolders)subParts.push("📁 中フォルダ"+c.subFolders+"個");if(showPath&&f.parentId)subParts.push(folderPath(f.parentId));
 const sub=subParts.length?'<small class="mm2-meta mm2-subfolder-meta">'+esc(subParts.join(" ・ "))+'</small>':"";
 return mmSwipeWrap("folder",f.id,'<button type="button" class="mm2-main" oncontextmenu="event.preventDefault();openMemoMenu(\'folder\',\''+f.id+'\')" aria-label="フォルダ「'+esc(f.name)+'」を開く（メモ'+c.total+'件'+(c.subFolders?'・中フォルダ'+c.subFolders+'個':'')+'）" onclick="if(ui._swipeOpenKey){ui._swipeOpenKey=null;render();return}mmOpenFolder(\''+f.id+'\')">'+mmIcon(f)
  +'<span class="mm2-text"><span class="mm2-title-row"><b>'+mmHighlight(f.name)+'</b></span>'+sub+'</span>'
  +'<span class="mm2-folder-count" aria-hidden="true">'+c.total+'</span><span class="mm2-chev" aria-hidden="true">›</span></button>'
  +'<button type="button" class="mm2-folder-open-btn" aria-label="フォルダ「'+esc(f.name)+'」の色・名前変更などのメニュー" onclick="openMemoMenu(\'folder\',\''+f.id+'\')">⋯</button>',f.color);
}
/* 62・63・66: 多い時は先頭だけ出して圧迫しない（全部見る／閉じる） */
function mmLimitedSectionHTML(title,rowsArr,limit,openKey,empty){
 const open=!!ui[openKey];
 const shown=open?rowsArr:rowsArr.slice(0,limit);
 let h=mmSectionHTML(title+(rowsArr.length>limit?"（"+rowsArr.length+"件）":""),shown.join(""),empty);
 if(rowsArr.length>limit)
  h+='<div class="mm2-more-row"><button type="button" class="btn mm2-more-btn" aria-expanded="'+open+'" onclick="ui.'+openKey+'=!ui.'+openKey+';render()">'
   +(open?"閉じる ▲":"ほか"+(rowsArr.length-limit)+"件を全部見る ▼")+'</button></div>';
 return h;
}
/* v843: フォルダとメモは展開できる。表面に出すのはフォルダと書き溜めだけ。
   フォルダを開くと中フォルダ・中のメモがその場で展開する（3階層まで再帰） */
function mmToggleFolderExpand(id){if(!ui.mmFolderOpen||typeof ui.mmFolderOpen!=="object")ui.mmFolderOpen={};ui.mmFolderOpen[id]=!ui.mmFolderOpen[id];ui._swipeOpenKey=null;render()}
/* v856: 概要のフォルダ全体展開／メモ全体展開（見出し右の全部展開・全部閉じる） */
function mmAllFoldersOpen(){const fs=aliveFolders("memo");return fs.length>0&&fs.every(f=>!!(ui.mmFolderOpen&&ui.mmFolderOpen[f.id]))}
function mmToggleAllFolders(){const open=!mmAllFoldersOpen();ui.mmFolderOpen={};if(open)for(const f of aliveFolders("memo"))ui.mmFolderOpen[f.id]=true;ui._swipeOpenKey=null;render()}
function mmToggleAllMemos(){ui.mmMemoExpandAll=!ui.mmMemoExpandAll;ui._swipeOpenKey=null;render()}
function mmExpandSectionHTML(title,rows,empty,kind){
 const open=kind==="folder"?mmAllFoldersOpen():!!ui.mmMemoExpandAll;
 const fn=kind==="folder"?"mmToggleAllFolders()":"mmToggleAllMemos()";
 const label=(kind==="folder"?"フォルダ":"メモ")+"を全部"+(open?"閉じる":"展開する");
 return '<h3 class="mm2-sec mm2-sec-row"><span>'+esc(title)+'</span>'
  +'<button type="button" class="mm2-expand-all-btn" aria-expanded="'+open+'" aria-label="'+label+'" onclick="'+fn+'">全部'+(open?"閉じる ▲":"展開 ▼")+'</button></h3>'
  +'<div class="mm2-card">'+(rows||'<p class="muted mm2-empty">'+esc(empty||"まだありません。")+'</p>')+'</div>';
}
function mmFolderExpandHTML(f,depth){
 depth=depth||0;
 const open=!!(ui.mmFolderOpen&&ui.mmFolderOpen[f.id]);
 const c=mmFolderCounts(f);
 const head=mmSwipeWrap("folder",f.id,'<button type="button" class="mm2-main mm2-folder-expand-head" oncontextmenu="event.preventDefault();openMemoMenu(\'folder\',\''+f.id+'\')" aria-expanded="'+open+'" aria-label="フォルダ「'+esc(f.name)+'」を'+(open?"閉じる":"展開する")+'（メモ'+c.total+'件）" onclick="if(ui._swipeOpenKey){ui._swipeOpenKey=null;render();return}mmToggleFolderExpand(\''+f.id+'\')">'+mmIcon(f)
  +'<span class="mm2-text"><span class="mm2-title-row"><b>'+mmHighlight(f.name)+'</b></span>'
  +(c.subFolders?'<small class="mm2-meta mm2-subfolder-meta">📁 中フォルダ'+c.subFolders+'個</small>':"")+'</span>'
  +'<span class="mm2-folder-count" aria-hidden="true">'+c.total+'</span><span class="mm2-chev mm2-expand-chev" aria-hidden="true">'+(open?"▲":"▼")+'</span></button>'
  +'<button type="button" class="mm2-folder-open-btn" aria-label="フォルダ「'+esc(f.name)+'」の色・名前変更などのメニュー" onclick="openMemoMenu(\'folder\',\''+f.id+'\')">⋯</button>'
  +'<button type="button" class="mm2-folder-open-btn" aria-label="フォルダ「'+esc(f.name)+'」のページを開く" onclick="if(ui._swipeOpenKey){ui._swipeOpenKey=null;render();return}mmOpenFolder(\''+f.id+'\')">›</button>',f.color);
 if(!open)return head;
 const kids=folderChildren(f.id,"memo");
 const notes=mmSortNotes(mmNotes().filter(x=>!x.deletedAt&&(x.folderId||"")===f.id));
 const inner=(depth<2?kids.map(k=>mmFolderExpandHTML(k,depth+1)).join(""):kids.map(k=>mmFolderRowHTML(k,false)).join(""))
  +notes.map(x=>mmRowHTML(x,false)).join("");
 return head+'<div class="mm2-folder-children">'+(inner||'<p class="muted mm2-empty">中は空です。</p>')+'</div>';
}
/* v842: メインページのピン留めはアコーディオン。増えても見出しで畳める（既定は開く） */
function mmPinAccordionHTML(pinned){
 const open=ui.mmPinAccordionOpen!==false;
 const head='<h3 class="mm2-sec mm2-pin-sec"><button type="button" class="mm2-pin-toggle" aria-expanded="'+open+'" aria-label="ピン留め'+pinned.length+'件を'+(open?"閉じる":"開く")+'" onclick="ui.mmPinAccordionOpen='+(open?"false":"true")+';render()"><span>ピン留め（'+pinned.length+'件）</span><span aria-hidden="true">'+(open?"▲":"▼")+'</span></button></h3>';
 if(!pinned.length)return head+'<div class="mm2-card"><p class="muted mm2-empty">ピン留めしたメモがここに出ます。</p></div>';
 return head+(open?'<div class="mm2-card mm2-pin-body">'+pinned.map(x=>mmRowHTML(x,true)).join("")+'</div>':"");
}
/* v842: 選ぶ画面は1つに統合（概要／全てのメモで別々に出さない）。リスト式で全メモを出す */
function mmSelectPageHTML(){
 const alive=mmNotes().filter(x=>!x.deletedAt);
 const q=(ui.mmQ||"").trim().toLowerCase();
 const hits=mmSortNotes(q?alive.filter(x=>[x.title,x.body,...(x.tags||[]),x.folderId?folderPath(x.folderId):""].join(" ").toLowerCase().includes(q)):alive);
 const head=mmHeadHTML("メモ帳",alive.length,"メモ全部");
 const body=hits.length?mmSectionHTML("選択（リスト）",hits.map(x=>mmRowHTML(x,true)).join(""))
  :mmEmptySectionHTML("選択（リスト）",q?"検索に合うメモはありません。":"まだメモがありません。");
 return mmPageHTML(body,head);
}
function mmSectionHTML(title,rows,empty){
 return '<h3 class="mm2-sec">'+esc(title)+'</h3><div class="mm2-card">'
  +(rows||'<p class="muted mm2-empty">'+esc(empty||"まだありません。")+'</p>')+'</div>';
}
function mmEmptySectionHTML(title,text,actions){
 return '<h3 class="mm2-sec">'+esc(title)+'</h3><div class="mm2-card"><div class="mm2-empty-box"><p class="muted mm2-empty">'+esc(text)+'</p>'+(actions||"")+'</div></div>';
}
/* v811: 一枚固定。検索と一覧は上からスクロール、フッター（概要/お気に入り/全てのメモ）は全ページで固定して動かさない */
function mmPageHTML(inner,head){
 /* v819: 検索バーはスクロールする一覧の外（固定ヘッダー）に置く。
    stickyだけでは実ブラウザで行が上を流れて隠れたため、構造で固定する */
 return '<div class="card vault-list-card mm-list mm2-page mm2-list-only">'
  +(head?'<div class="mm2-fixed-head">'+head+'</div>':"")
  +'<div class="mm2-scroll">'+inner+'</div>'
  +'<div class="mm2-foot">'+mmCreateRowHTML()+mmNavHTML()+'</div></div>';
}
/* v809: 作成は下・左寄せ。下部タブの上に置き、押すとメニューが上へ開く（録音なし） */
function mmCreateRowHTML(){
 const open=!!ui.mmCreateOpen;
 const item=(icon,label,fn)=>'<button type="button" class="mm2-create-item" role="menuitem" onclick="ui.mmCreateOpen=false;'+fn+'"><span class="mm2-create-item-icon" aria-hidden="true">'+icon+'</span>'+label+'</button>';
 return '<div class="mm2-create-dock" onkeydown="if(event.key===\'Escape\'){ui.mmCreateOpen=false;render()}">'
  +(open?'<div class="mm2-create-menu" role="menu" aria-label="作成メニュー">'
   +item("📁","フォルダ","mmAddFolder()")
   +item("☑","チェックリスト","mmNewChecklist()")
   +item("☰","テキスト","mmNew()")
   +(ui.mmClipboard?item("📋",esc(mmClipboardLabel()),"mmPasteItem(ui.noteFolderId||'')"):"")+'</div>':"")
  +'<button type="button" class="btn mm2-create-btn" aria-haspopup="menu" aria-expanded="'+open+'" aria-label="'+(open?"作成メニューを閉じる":"作成メニューを開く（フォルダ／チェックリスト／テキスト）")+'" title="作成" onclick="ui.mmCreateOpen=!ui.mmCreateOpen;render()"><span class="mm2-create-btn-icon" aria-hidden="true">'+(open?"✕":"＋")+'</span></button></div>';
}
function mmNewChecklist(){
 if(mmTapGuard("newCheck"))return;
 ui.mmQ="";ui._mmSavedQ="";
 ui.mmEdit={title:"チェックリスト",body:"☐ ",folderId:ui.noteFolderId||"",tags:[],pinned:false,fav:false,stars:0};
 ui.mmDraftRestored=false;
 ui.mmSaveState=mmSaveStateDefault();
 mmSnapshot();mmPushHistory("edit");
 ui._focusId="mm-body";render();
}
function mmSortSheetHTML(){
 const opt=(on,label,fn)=>'<button type="button" class="btn mm2-edit-menu-item" aria-pressed="'+on+'" onclick="'+fn+'">'+(on?"✓ ":"")+label+'</button>';
 return '<div class="mm-overlay mm2-menu" onclick="if(event.target===this){ui.mmSortOpen=false;render()}"><div class="mm-sheet mm-action-sheet" role="dialog" aria-label="並び替え">'
  +'<div class="app-sheet-head"><button type="button" class="btn sheet-close" onclick="ui.mmSortOpen=false;render()">閉じる</button><b>並び替え</b></div>'
  +'<div class="mm-sec">並び順</div>'
  +opt(mmSortMode()==="name","タイトル","mmSetSort('name')")
  +opt(mmSortMode()==="updated","変更日","mmSetSort('updated')")
  +opt(mmSortMode()==="created","作成日","mmSetSort('created')")
  +'<div class="mm-sec">順序</div>'
  +opt(ui.mmSortDir!=="asc","新しい順","mmSetSortDir('desc')")
  +opt(ui.mmSortDir==="asc","古い順","mmSetSortDir('asc')")
  +'<div class="mm-sec">その他</div>'
  +opt(false,"⚙ 設定・絞り込み（タグ・未分類・ゴミ箱・選ぶ）","ui.mmSortOpen=false;ui.mmFilterOpen=true;render()")
  +'</div></div>';
}
function mmHeadHTML(title,count,countLabel){
 const trashN=mmTrashNotes().length+data.folders.filter(f=>folderScope(f)==="memo"&&f.deletedAt).length;
 const unfiledN=mmNotes().filter(x=>!x.deletedAt&&!(x.folderId||"")).length;
 const sortBtn=(m,label)=>'<button type="button" class="vault-filter-chip'+(mmSortMode()===m?" on":"")+'" aria-pressed="'+(mmSortMode()===m)+'" onclick="mmSetSort(\''+m+'\')">'+label+'</button>';
 const isTop=title==="メモ帳";
 /* v821: 「全てのメモ メモ○件」「お気に入り お気に入りのメモ○件」は検索バーの上に出さない（見出しごと削除） */
 const hideHead=isTop||title==="全てのメモ"||title==="お気に入り";
 return (hideHead?"":'<div class="vault-head"><h2 class="h2">'+esc(title)+' <small class="muted">'+esc(countLabel||"メモ")+' '+count+'件</small></h2></div>')
  +'<div class="mm2-search-row"><div class="mm2-search-wrap"><span class="mm2-search-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg></span><input type="search" class="mm2-search" aria-label="検索" placeholder="検索…" value="'+esc(ui.mmQ||"")+'" oninput="mmSearchInput(this)" oncompositionstart="mmSearchCompStart()" oncompositionend="mmSearchCompEnd(this)" onkeydown="if(event.key===\'Escape\'){event.preventDefault();mmClearSearch()}">'
  +((ui.mmQ||"")?'<button type="button" class="mm2-search-clear" aria-label="検索を消す" onclick="mmClearSearch()">✕</button>':"")+'</div>'
  /* v843: 右上アイコン群（並び替え。選択はフッターへ移動。概要だけ設定☰も） */
  +'<span class="mm2-top-icons">'
  +'<button type="button" class="mm2-top-icon mm2-sort-icon" aria-label="並び替えを開く" aria-expanded="'+!!ui.mmSortOpen+'" onclick="ui.mmSortOpen=!ui.mmSortOpen;render()">A<span aria-hidden="true">↕</span>Z</button>'
  /* v821: 表面の詳細三本線は概要ページの右上だけ。そこから設定・絞り込みへ */
  +(isTop?'<button type="button" class="mm2-top-icon mm2-overview-menu" aria-label="設定・絞り込みを開く" aria-expanded="'+!!ui.mmFilterOpen+'" onclick="mmSetTab(\'mmsettings\')">☰</button>':"")
  +'</span></div>'
  +(ui.mmSortOpen?mmSortSheetHTML():"")
  +(ui.mmFilterOpen?'<div class="mm-overlay mm2-menu" onclick="if(event.target===this){ui.mmFilterOpen=false;render()}"><div class="mm-sheet mm-action-sheet" role="dialog" aria-label="設定・絞り込み">'
  +'<div class="app-sheet-head"><button type="button" class="btn sheet-close" onclick="ui.mmFilterOpen=false;render()">閉じる</button><b>設定・絞り込み</b></div>'
  +'<div class="mm-sec">絞り込み</div><div class="vault-filter-row mm2-chips">'
  +'<button type="button" class="vault-filter-chip" onclick="ui.mmFilterOpen=false;mmSetTab(\'tag\')">🏷 タグ</button>'
  +'<button type="button" class="vault-filter-chip'+(ui.mmUnfiled?" on":"")+'" aria-label="未分類のメモを開く（'+unfiledN+'件）" onclick="mmOpenUnfiled()">📥 未分類 '+unfiledN+'件</button>'
  +'<button type="button" class="vault-filter-chip" aria-label="ゴミ箱を開く（'+trashN+'件）" onclick="ui.mmFilterOpen=false;mmSetTab(\'trash\')">🗑 ゴミ箱 '+trashN+'件</button>'
  +'</div>'
  +'<div class="vault-filter-row mm2-chips mm2-sort" role="group" aria-label="並び順"><span class="mm2-sort-label">並び順</span>'
  +sortBtn("updated","更新順")+sortBtn("created","作成順")+sortBtn("name","名前順")+'</div></div></div>':"")
  +mmSelectBarHTML();
}
function mmSubHeadHTML(title){
 return '<div class="vault-head"><h2 class="h2">'+esc(title)+'</h2></div>'
  +'<div class="vault-filter-row"><button type="button" class="vault-filter-chip" onclick="mmSetTab(\'overview\')">‹ 戻る</button></div>';
}
function mmFolderListHTML(){
 const rows=aliveFolders("memo").map(f=>mmSwipeWrap("folder",f.id,'<button type="button" class="mm2-main" aria-label="フォルダ「'+esc(f.name)+'」を開く" onclick="if(ui._swipeOpenKey){ui._swipeOpenKey=null;render();return}mmOpenFolder(\''+f.id+'\')">'+mmIcon(f)
  +'<span class="mm2-text"><span class="mm2-title-row"><b>'+esc(folderPath(f.id))+'</b></span><small class="mm2-meta">'+esc(mmFolderMeta(f,false))+'</small></span></button>'
  +'<button type="button" class="mm2-folder-open-btn" aria-label="フォルダ「'+esc(f.name)+'」の色・名前変更などのメニュー" onclick="openMemoMenu(\'folder\',\''+f.id+'\')">⋯</button>'));
 return mmPageHTML(mmLimitedSectionHTML("フォルダ",rows,10,"mmFolderListOpen","フォルダがありません。")
  ,mmSubHeadHTML("フォルダ"))+(ui.memoMenu?memoMenuHTML():"")+(ui.memoListMenu?memoListMenuHTML():"")+(ui.mmFolderRename?mmFolderRenameHTML():"");
}
function mmTagListHTML(){
 const counts={};
 mmNotes().filter(x=>!x.deletedAt).forEach(x=>(x.tags||[]).forEach(g=>{if(g)counts[g]=(counts[g]||0)+1}));
 /* 71: 件数の多い順（同じ件数は名前順）。件数と並びが分かる表示にする */
 const tagNames=Object.keys(counts).sort((a,b)=>(counts[b]-counts[a])||a.localeCompare(b,"ja"));
 const rows=tagNames.map(g=>'<div class="mm2-row"><button type="button" class="mm2-main" aria-label="タグ「'+esc(g)+'」のメモ'+counts[g]+'件を開く" onclick="mmOpenTag(\''+vaultEnc(g)+'\')">'
  +'<span class="vault-row-icon mm2-emoji mm2-tag-icon" aria-hidden="true">🏷</span><span class="mm2-text"><span class="mm2-title-row"><b>'+esc(g)+'</b></span><small class="mm2-meta">メモ'+counts[g]+'件</small></span><span class="mm2-chev">›</span></button></div>').join("");
 return mmPageHTML(mmSectionHTML("タグ "+tagNames.length+"個（メモの多い順）",rows,"タグがありません。メモの編集で付けられます。")
  ,mmSubHeadHTML("タグ"))+(ui.memoMenu?memoMenuHTML():"")+(ui.memoListMenu?memoListMenuHTML():"");
}
/* 85: ゴミ箱の件数（メモ＋フォルダ）。バッジ・空にするボタンで同じ数を使う */
function mmTrashCounts(){
 const notes=mmTrashNotes().length;
 const folders=data.folders.filter(f=>folderScope(f)==="memo"&&f.deletedAt).length;
 return {notes,folders,total:notes+folders};
}
/* 85: ゴミ箱を空にする（メモ帳のゴミ箱だけ。完全削除で戻せないことを先に知らせる） */
function mmEmptyTrash(){
 const c=mmTrashCounts();if(!c.total){toast("ゴミ箱は空です");return}
 if(mmTapGuard("emptyTrash"))return;
 if(!cfm("ゴミ箱を空にしますか？\nメモ"+c.notes+"件・フォルダ"+c.folders+"個を完全に削除します。\nゴミ箱からも消え、戻せません。",()=>mmEmptyTrash()))return;
 for(const f of data.folders.filter(f=>folderScope(f)==="memo"&&f.deletedAt))purgeMemoItem("folder",f.id,true);
 data.notes=data.notes.filter(x=>!(x.kind!=="list"&&x.deletedAt));
 ui.mmTrashView="";save();toast("ゴミ箱を空にしました（完全削除）");render();
}
/* v817: ゴミ箱の選択一括完全削除（20件を1件ずつ消さなくてよいように） */
function mmTrashSelKeys(){return ui.mmTrashSel&&typeof ui.mmTrashSel==="object"?Object.keys(ui.mmTrashSel).filter(k=>ui.mmTrashSel[k]):[]}
function mmTrashToggleSel(key,on){if(!ui.mmTrashSel||typeof ui.mmTrashSel!=="object")ui.mmTrashSel={};if(on)ui.mmTrashSel[key]=true;else delete ui.mmTrashSel[key];render()}
function mmTrashSelectAll(){
 if(!ui.mmTrashSel||typeof ui.mmTrashSel!=="object")ui.mmTrashSel={};
 const keys=[...data.folders.filter(f=>folderScope(f)==="memo"&&f.deletedAt).map(f=>"folder:"+f.id),...mmTrashNotes().map(x=>"note:"+x.id)];
 const all=keys.length&&keys.every(k=>ui.mmTrashSel[k]);
 ui.mmTrashSel={};if(!all)keys.forEach(k=>ui.mmTrashSel[k]=true);render();
}
function mmPurgeSelected(){
 const keys=mmTrashSelKeys();if(!keys.length){toast("完全削除する項目を選んでください");return}
 if(mmTapGuard("purgeSelected"))return;
 if(!cfm("選んだ"+keys.length+"件を完全に削除しますか？\nゴミ箱からも消え、戻せません。",()=>mmPurgeSelected()))return;
 for(const k of keys){const i=k.indexOf(":");purgeMemoItem(k.slice(0,i),k.slice(i+1),true)}
 ui.mmTrashSel={};ui.mmTrashView="";save();toast("選んだ"+keys.length+"件を完全に削除しました（戻せません）");render();
}
function mmTrashHTML(){
 const trashFolders=data.folders.filter(f=>folderScope(f)==="memo"&&f.deletedAt)
  .sort((a,b)=>String(b.deletedAt).localeCompare(String(a.deletedAt)));
 /* 81: 戻す・完全削除はタイトル行に並べず、下に横いっぱいの2ボタンで出す（窮屈にしない） */
 const folderRows=trashFolders.map(f=>{const inner=data.notes.filter(n=>n.kind!=="list"&&n.folderId===f.id).length;const c={total:inner,subFolders:data.folders.filter(x=>x.parentId===f.id).length};
  return '<div class="mm2-trash-item"><div class="mm2-row"><label class="mm2-sel"><input type="checkbox" aria-label="フォルダ「'+esc(f.name)+'」を完全削除の対象に選ぶ" '+((ui.mmTrashSel&&ui.mmTrashSel["folder:"+f.id])?"checked":"")+' onchange="mmTrashToggleSel(\'folder:'+f.id+'\',this.checked)"></label><span class="mm2-main mm2-static">'+mmIcon(f)
  +'<span class="mm2-text"><span class="mm2-title-row"><b>'+esc(f.name)+'</b></span><small class="mm2-meta">フォルダごとゴミ箱（中のメモ合計'+c.total+'件・中フォルダ'+c.subFolders+'個は消えていません）</small></span></span></div>'
  +'<div class="mm2-trash-actions"><button type="button" class="btn mm2-trash-btn mm2-restore-btn" aria-label="フォルダ「'+esc(f.name)+'」をゴミ箱から戻す" onclick="restoreMemoItem(\'folder\',\''+f.id+'\')">↩ 戻す</button>'
  +'<button type="button" class="btn mm2-trash-btn mm2-purge-btn" aria-label="フォルダ「'+esc(f.name)+'」を完全に削除する（戻せません）" onclick="purgeMemoItem(\'folder\',\''+f.id+'\')">完全削除（戻せません）</button></div></div>'}).join("");
 const trash=mmTrashNotes().sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0));
 const rows=trash.map(x=>'<div class="mm2-trash-item"><div class="mm2-row"><label class="mm2-sel"><input type="checkbox" aria-label="メモ「'+esc(x.title||"無題のメモ")+'」を完全削除の対象に選ぶ" '+((ui.mmTrashSel&&ui.mmTrashSel["note:"+x.id])?"checked":"")+' onchange="mmTrashToggleSel(\'note:'+x.id+'\',this.checked)"></label><button type="button" class="mm2-main" aria-expanded="'+(ui.mmTrashView===x.id)+'" aria-label="ゴミ箱のメモ「'+esc(x.title||"無題のメモ")+'」の中身を'+(ui.mmTrashView===x.id?"閉じる":"開く")+'" onclick="mmTrashOpen(\''+x.id+'\')"><span class="mm2-text"><span class="mm2-title-row"><b>'+esc(x.title||"無題のメモ")+'</b></span></span><span class="mm2-chev">'+(ui.mmTrashView===x.id?"⌄":"›")+'</span></button></div>'
  +mmTrashDetailHTML(x)
  /* 82: 完全削除は赤地・白文字で、戻すと色ではっきり分ける */
  +'<div class="mm2-trash-actions"><button type="button" class="btn mm2-trash-btn mm2-restore-btn" aria-label="メモ「'+esc(x.title||"無題のメモ")+'」をゴミ箱から戻す" onclick="mmRestore(\''+x.id+'\')">↩ 戻す</button>'
  +'<button type="button" class="btn mm2-trash-btn mm2-purge-btn" aria-label="メモ「'+esc(x.title||"無題のメモ")+'」を完全に削除する（戻せません）" onclick="mmPurge(\''+x.id+'\')">完全削除（戻せません）</button></div></div>').join("");
 const total=trash.length+trashFolders.length;
 return mmPageHTML('<div class="mm2-trash-actions mm2-trash-empty-row"><button type="button" class="btn mm2-trash-btn mm2-purge-btn" '+(total?"":"disabled")+' aria-label="ゴミ箱を空にする（'+total+'件を完全に削除・戻せません）" onclick="mmEmptyTrash()">🗑 ゴミ箱を空にする（'+total+'件を完全削除）</button></div>'
  +(total?'<div class="mm2-trash-actions"><button type="button" class="btn mm2-trash-btn mm2-restore-btn" onclick="mmTrashSelectAll()">☑ すべて選ぶ／解除</button>'
   +'<button type="button" class="btn mm2-trash-btn mm2-purge-btn" '+(mmTrashSelKeys().length?"":"disabled")+' aria-label="選んだ'+mmTrashSelKeys().length+'件を完全に削除する（戻せません）" onclick="mmPurgeSelected()">選んだ'+mmTrashSelKeys().length+'件を完全削除</button></div>':"")
  +(trashFolders.length?mmSectionHTML("ゴミ箱のフォルダ "+trashFolders.length+"個",folderRows):"")
  +mmSectionHTML("ゴミ箱のメモ "+trash.length+"件",rows,"ゴミ箱は空です。削除したメモがここに入ります。")
  +'<p class="muted">「戻す」はゴミ箱から元に戻します。「完全削除」はゴミ箱からも消え、戻せません。ゴミ箱の項目は自動では消えません。</p>',mmSubHeadHTML("ゴミ箱（"+total+"件）"))
  +(ui.memoMenu?memoMenuHTML():"")+(ui.memoListMenu?memoListMenuHTML():"");
}

/* v821: 概要右上三本線から開くメモ帳専用の設定ページ（環境設定・データ管理だけ） */
function mmSettingsHTML(){
 const trashN=mmTrashCounts().total;
 const row=(label,fn)=>'<button type="button" class="btn mm2-edit-menu-item" onclick="'+fn+'">'+label+'</button>';
 const sortOpt=(on,label,fn)=>'<button type="button" class="btn mm2-edit-menu-item" aria-pressed="'+on+'" onclick="'+fn+'">'+(on?"✓ ":"")+label+'</button>';
 let h='<h3 class="mm2-sec">環境設定</h3><div class="mm2-card"><div class="mm2-empty-box">'
  +pulldownHTML("文字の大きさ",normalizeFontScale(data.display&&data.display.fontScale),FONT_SCALE_OPTIONS,"setFontScale(this.value)")
  +'<label class="field"><span>背景色（外観テーマ）</span><select onchange="setBgTheme(this.value)">'+BG_THEMES.map(([id,name])=>'<option value="'+id+'"'+(bgTheme()===id?" selected":"")+">"+name+"</option>").join("")+"</select></label>"
  /* v891: 夜の表示はMY LIFE本体設定にあるため、メモ帳設定からは削除（重複） */
  +'</div></div>';
 h+='<h3 class="mm2-sec">保存</h3><div class="mm2-card"><div class="mm2-empty-box">'
  +'<div class="switchrow"><label class="switch"><input type="checkbox" '+(mmAutosaveOn()?"checked":"")+' onchange="setMmAutosave(this.checked)"><span class="track"></span></label><span>自動保存（タイトル・本文。OFFの時は「保存」で保存）</span></div>'
  +'</div></div>';
 h+='<h3 class="mm2-sec">メモの表示</h3><div class="mm2-card">'
  +sortOpt(mmSortMode()==="updated","並び順：変更日","mmSetSort('updated')")
  +sortOpt(mmSortMode()==="created","並び順：作成日","mmSetSort('created')")
  +sortOpt(mmSortMode()==="name","並び順：タイトル","mmSetSort('name')")
  +sortOpt(ui.mmSortDir!=="asc","新しい順","mmSetSortDir('desc')")
  +sortOpt(ui.mmSortDir==="asc","古い順","mmSetSortDir('asc')")
  +'</div>';
 h+='<h3 class="mm2-sec">データ管理</h3><div class="mm2-card">'
  +row("🗑 ゴミ箱（"+trashN+"件）","mmSetTab('trash')")
  +row("🏷 タグ","mmSetTab('tag')")
  +row("📥 未分類のメモ","mmOpenUnfiled()")
  +row("💾 バックアップと復元","go('backup')")
  +'<label class="btn full">📥 旧メモ帳から取り込む<input type="file" accept=".json,application/json" hidden onchange="importOldMemoFile(this)"></label>'
  +'</div>';
 h+='<h3 class="mm2-sec">自動バックアップ（my-data）</h3><div class="mm2-card"><div class="mm2-empty-box">'+cloudBackupHTML()+'</div></div>';
 /* v842: 本体設定への入口はメイン側だけ */
 return mmPageHTML('<div class="mm2-settings">'+h+"</div>",mmSubHeadHTML("設定"));
}
/* v884: メモ旧画面整理。リスト・旧編集・旧設定・アーカイブは現役
   （新メモ帳に同等機能なし、消すと機能が無くなる）ため本体は残し、
   旧画面の振り分けだけを1関数へ集約。新画面へ移行できたらここごと外す。 */
function memoLegacyScreensHTML(){
 const s=memoSettings();let h='<div class="mm-wrap" style="--mmfs:'+s.fontScale+'">';
 if(ui.memoView==="edit")h+=noteEditorHTML();
 else if(ui.memoView==="settings")h+=memoSettingsHTML();
 else if(ui.memoView==="archive")h+=memoArchiveHTML();
 else h+=memoMainHTML();
 if(ui.memoMenu)h+=memoMenuHTML();
 if(ui.memoListMenu)h+=memoListMenuHTML();
 if(ui.memoCreate)h+=memoCreateSheetHTML();
 if(ui.hlDetailItem)h+=hlDetailSheetHTML();
 return h+"</div>";
}
function memoHTML(){
 if(false||ui.memoView==="edit"||ui.memoView==="settings"||ui.memoView==="archive")return memoLegacyScreensHTML();
 if(ui.memoView==="trash"){ui.memoView=null;ui.mmTab="trash"}
 if(ui.mmFav){ui.mmTab="fav";ui.mmFav=false}
 if(ui.mmTrash){ui.mmTab="trash";ui.mmTrash=false}
 mmEnsureFolders();
 if(ui.mmEdit)return mmEditHTML();
 if(ui.mmSelect)return mmSelectPageHTML()+(ui.memoMenu?memoMenuHTML():"")+(ui.memoListMenu?memoListMenuHTML():"");
 const t=mmTabNow();
 if(t==="folder")return mmFolderListHTML();
 if(t==="tag")return mmTagListHTML();
 if(t==="trash")return mmTrashHTML();
 if(t==="mmsettings")return mmSettingsHTML();
 const curId=t==="overview"&&validFolderId(ui.noteFolderId,"memo")?ui.noteFolderId:"";
 if(ui.noteFolderId&&!curId&&t==="overview")ui.noteFolderId="";
 const cur=curId?byId(data.folders,curId):null;
 const q=(ui.mmQ||"").trim().toLowerCase();
 const exactTag=ui.mmTag||(q.startsWith("#")&&q.length>1?(ui.mmQ||"").trim().slice(1):"");
 const alive=mmNotes().filter(x=>!x.deletedAt);
 let h='',head='';
 if(exactTag){
  const hits=mmSortNotes(alive.filter(x=>(x.tags||[]).includes(exactTag)));
  head=mmHeadHTML("タグ「"+exactTag+"」",hits.length,"このタグのメモ")
   +'<div class="vault-filter-row"><button type="button" class="vault-filter-chip" onclick="mmClearTag()">✕ タグの絞り込みを消す</button></div>';
  /* v820: 一覧はスクロール側（h）へ。固定ヘッダー（head）に入れるとフッターを押し出して消える */
  h=hits.length?mmSectionHTML("このタグのメモ",hits.map(x=>mmRowHTML(x,true)).join(""))
    :mmEmptySectionHTML("このタグのメモ","「"+exactTag+"」のタグが付いたメモはありません。似た名前のタグは出していません。",
     '<div class="mm2-empty-actions"><button type="button" class="btn add-row-btn" onclick="mmClearTag()">絞り込みを消す</button></div>');
 }else if(q){
  const hits=mmSortNotes(alive.filter(x=>[x.title,x.body,...(x.tags||[]),x.folderId?folderPath(x.folderId):""].join(" ").toLowerCase().includes(q)));
  /* 25: フォルダ自体も検索する */
  const fhits=aliveFolders("memo").filter(f=>[f.name,folderPath(f.id),...(f.tags||[])].join(" ").toLowerCase().includes(q));
  head=mmHeadHTML("検索",hits.length+fhits.length,"メモとフォルダ");
  if(fhits.length)h+=mmSectionHTML("フォルダ "+fhits.length+"個",fhits.map(f=>mmFolderRowHTML(f,true)).join(""));
  if(hits.length)h+=mmSectionHTML("メモ "+hits.length+"件",hits.map(x=>mmRowHTML(x,true)).join(""));
  else h+=mmEmptySectionHTML("検索結果","「"+(ui.mmQ||"").trim()+"」に合うメモはありません。言葉を短くするか、検索を消して一覧に戻れます。",
   '<div class="mm2-empty-actions"><button type="button" class="btn add-row-btn" onclick="mmClearSearch()">検索を消す</button><button type="button" class="btn add-row-btn" onclick="mmNew()">＋ メモを作成</button></div>');
 }else if(t==="fav"){
  const favs=mmSortNotes(alive.filter(mmFav));
  head=mmHeadHTML("お気に入り",favs.length,"お気に入りのメモ");
  /* v820: お気に入り0件の説明コメントは出さない */
  h=favs.length?mmSectionHTML("♥ お気に入りのメモ",favs.map(x=>mmRowHTML(x,true)).join("")):"";
 }else if(t==="all"){
  const all=mmSortNotes(ui.mmUnfiled?alive.filter(x=>!(x.folderId||"")):alive);
  const allTitle=ui.mmUnfiled?"未分類":"全てのメモ";
  head=mmHeadHTML(allTitle,all.length,ui.mmUnfiled?"フォルダの外のメモ":"メモ");
  /* v837: サンプルに揃える。フォルダセクション＋日付見出しで分ける */
  const topFolders=ui.mmUnfiled?[]:folderChildren("","memo");
  h=(topFolders.length?mmSectionHTML("フォルダ",topFolders.map(f=>mmFolderExpandHTML(f,0)).join("")):"")
   +(all.length?mmDateGroupedHTML(all)
    :mmEmptySectionHTML(allTitle,ui.mmUnfiled?"未分類のメモはありません。フォルダに入っていないメモがここに出ます。":"まだメモがありません。思いついたことをそのまま書けます。",
     '<div class="mm2-empty-actions"><button type="button" class="btn add-row-btn" onclick="mmNew()">＋ メモを作成</button></div>'));
 }else if(cur){
  const kids=folderChildren(curId,"memo");
  const notes=mmSortNotes(alive.filter(x=>(x.folderId||"")===curId));
  head=mmHeadHTML(cur.name,mmFolderCounts(cur).total,"このフォルダの中のメモ合計")
   /* v812: フォルダ画面の表面はフォルダとメモだけ。戻るだけ置き、名前変更・削除は…の中へ */
   +mmCrumbHTML(curId);
  h=(kids.length?mmSectionHTML("フォルダ",kids.map(f=>mmFolderExpandHTML(f,0)).join("")):"")+mmSectionHTML("書き溜め",notes.map(x=>mmRowHTML(x,false)).join(""),"まだ何もありません。");
 }else{
  const pinned=mmSortNotes(alive.filter(x=>x.pinned));
  const kids=folderChildren("","memo");
  /* 62: ピン留めに出したメモは下に重ねて出さない */
  const root=mmSortNotes(alive.filter(x=>!(x.folderId||"")&&!x.pinned));
  head=mmHeadHTML("メモ帳",alive.length,"メモ全部");
  /* v842: ピン留めはアコーディオン（増えても畳める） */
  h+=mmPinAccordionHTML(pinned);
  /* v843: 最終的に全てフォルダへ。表面はフォルダ（展開できる）と書き溜めだけ */
  if(kids.length)h+=mmExpandSectionHTML("フォルダ",kids.map(f=>mmFolderExpandHTML(f,0)).join(""),"","folder");
  h+=mmExpandSectionHTML("書き溜め",root.map(x=>mmRowHTML(x,false)).join(""),kids.length?"書き溜めはありません。フォルダを開くと中のメモが出ます。":"まだ何もありません。作成ボタンから書けます。","memo");
 }
 return mmPageHTML(h,head)+(ui.memoMenu?memoMenuHTML():"")+(ui.memoListMenu?memoListMenuHTML():"")+(ui.mmFolderRename?mmFolderRenameHTML():"");
}
/* 67: フォルダ名変更は見えるボタンから直接開けるシートにする */
function mmFolderRenameHTML(){
 const r=ui.mmFolderRename;if(!r)return "";
 const f=byId(data.folders,r.id);if(!f)return "";
 const inner='<label class="field"><span>フォルダ名</span><input type="text" id="mm-folder-rename-name" value="'+esc(f.name)+'" onkeydown="if(event.key===\'Enter\')mmRenameFolderSave()"></label>'
  +'<div class="btns"><button type="button" class="btn" onclick="mmRenameFolderSave()">保存</button>'
  +'<button type="button" class="btn" onclick="ui.mmFolderRename=null;render()">キャンセル</button></div>';
 return editSheetHTML("✏️ フォルダ名を変更","ui.mmFolderRename=null;render()",inner,null,"memo-add-top");
}
function mmRenameFolderSave(){
 const r=ui.mmFolderRename;if(!r)return;
 const f=byId(data.folders,r.id);if(!f){ui.mmFolderRename=null;render();return}
 const name=(document.getElementById("mm-folder-rename-name")?document.getElementById("mm-folder-rename-name").value:"").trim();
 if(!name){toast("フォルダ名を入力してください");ui._focusId="mm-folder-rename-name";render();return}
 f.name=name;f.updatedAt=Date.now();ui.mmFolderRename=null;save();toast("フォルダ名を変更しました");render();
}
/* 29・30: 場所は押せるパンくずにして、深くても一気に上へ戻れる */
function mmCrumbHTML(curId){
 const chain=folderChain(curId);
 let h='<div class="vault-filter-row mm2-crumb"><button type="button" class="vault-filter-chip" onclick="mmBack()">‹ 戻る</button>'
  +'<button type="button" class="vault-filter-chip mm2-crumb-btn" onclick="mmGoFolder(\'\')">全体</button>';
 chain.forEach((f,i)=>{
  h+='<span class="mm2-crumb-sep" aria-hidden="true">〉</span>';
  if(i===chain.length-1)h+='<span class="mm2-crumb-now" aria-current="page">'+esc(f.name)+'</span>';
  else h+='<button type="button" class="vault-filter-chip mm2-crumb-btn" onclick="mmGoFolder(\''+f.id+'\')">'+esc(f.name)+'</button>';
 });
 return h+'</div>';
}
function mmGoFolder(id){
 mmSaveScroll();
 ui.noteFolderId=id||"";ui.mmTab="overview";ui.mmFav=false;ui.mmTrash=false;ui.mmQ="";
 if(!id&&ui._mmSavedQ){ui.mmQ=ui._mmSavedQ;ui._mmSavedQ=""}
 render();mmRestoreScroll();
}
function mmOpenFolder(id){
 ui._swipeOpenKey=null;
 ui.mmCreateOpen=false;
 if(mmTapGuard("folder:"+id))return;
 if(!validFolderId(id,"memo"))return;
 mmPushHistory("folder");
 mmSaveScroll();
 /* 27: 検索から開いたら、戻った時に検索を戻す */
 if(ui.mmQ)ui._mmSavedQ=ui.mmQ;
 ui.noteFolderId=id;ui.mmTab="overview";ui.mmFav=false;ui.mmTrash=false;ui.mmQ="";
 render();window.scrollTo(0,0);
}
function mmBack(){
 mmSaveScroll();
 const cur=byId(data.folders,ui.noteFolderId);
 ui.noteFolderId=cur?(cur.parentId||""):"";
 if(!ui.noteFolderId&&ui._mmSavedQ){ui.mmQ=ui._mmSavedQ;ui._mmSavedQ=""}
 render();mmRestoreScroll();
}
/* 41・42: フォルダ作成はpromptでなくシート。49: 編集画面からも作れる */
function mmAddFolder(fromEdit){
 ui.mmCreateOpen=false;
 const _parentId=fromEdit?(document.getElementById("mm-folder")?document.getElementById("mm-folder").value:""):(validFolderId(ui.noteFolderId,"memo")?ui.noteFolderId:"");
 if(mmFolderDepthBlocked(_parentId)){toast(mmFolderDepthMessage());render();return}
 if(fromEdit){
  /* 入力途中の内容を失わないよう、先にフォームを同期する（保存はしない） */
  mmSyncFormOnly();
  const sel=document.getElementById("mm-folder");
  ui.folderCreate={scope:"memo",parentId:sel?sel.value:"",fromEdit:true};
 }else{
  ui.folderCreate={scope:"memo",parentId:validFolderId(ui.noteFolderId,"memo")?ui.noteFolderId:"",fromEdit:false};
 }
 ui._focusId="folder-create-name";render();
}
/* 48: 下書きはメモごとに持つ（新規は"new"、既存はid）。旧1件形式は移す */
function mmDraftBox(){
 if(!data.drafts||typeof data.drafts!=="object"||Array.isArray(data.drafts))data.drafts={};
 if(!data.drafts.mmEditById||typeof data.drafts.mmEditById!=="object"||Array.isArray(data.drafts.mmEditById))data.drafts.mmEditById={};
 const old=data.drafts.mmEdit2;
 if(old&&old.form&&typeof old.form==="object"){
  const k=old.form.id||"new";
  if(!data.drafts.mmEditById[k])data.drafts.mmEditById[k]=old;
  delete data.drafts.mmEdit2;
 }
 return data.drafts.mmEditById;
}
function mmDraftGet(id){
 const d=mmDraftBox()[id||"new"];
 return d&&d.form&&typeof d.form==="object"?d.form:null;
}
/* v823: 一覧側でタグ・お気に入り・★等を変えた後に古い下書きを開くと、
   下書きの空値で原本を上書きして消してしまう（複製後に原本だけ消えた原因）。
   本体が下書きより新しい時は下書きを使わず、本体を正とする */
function mmDraftFresh(id,note){
 const d=mmDraftBox()[id||"new"];
 if(!d||!d.form||typeof d.form!=="object")return false;
 if(!note)return true;
 const draftT=Date.parse(d.savedAt||"")||0;
 const liveT=typeof note.updatedAt==="number"?note.updatedAt:(Date.parse(note.updatedAt||"")||0);
 return draftT>=liveT;
}
function mmDraftSet(form){
 const box=mmDraftBox();
 box[form.id||"new"]={form:JSON.parse(JSON.stringify(form)),savedAt:new Date().toISOString()};
}
function mmDraftClear(id){
 const key=id!==undefined?id:((ui.mmEdit&&ui.mmEdit.id)||"new");
 const box=mmDraftBox();
 if(box[key]){delete box[key];save()}
 ui.mmDraftRestored=false;
}
/* v836: ヘッダーのフォルダ名表示は削除（♡追加で押し潰され「フ」だけ見切れたため）。
   フォルダは分類の選択欄と詳細で確認する。移動時は編集中データだけ合わせる。 */
function mmSyncEditFolderLabel(fid){
 if(ui.mmEdit)ui.mmEdit.folderId=fid||"";
}
function mmEditHTML(){
 const x=ui.mmEdit;
 /* v864: 編集中に選んだフォルダを本体の旧folderIdで上書きしない（…メニューで選んで閉じると選択が消え、完了しても入らなかった原因） */
 const bodyText=x.body||htmlToText(x.html||"");
 const chars=bodyText.length;
 const words=(bodyText.trim().match(/\S+/g)||[]).length;
 return '<div class="card vault-edit mm2-edit'+(x.color?" mm2-has-color":"")+((ui.mmEditDetail||ui.mmEditMenu||ui.mmOcr)?" mm2-overlay-open":"")+'"'+mmColorStyle(x.color)+'>'
  +'<div class="vault-edit-head edit-head-common"><button type="button" class="vault-x" aria-label="戻る" onclick="mmCloseEdit()">‹ 戻る</button>'
  +'<span class="edit-head-spacer" aria-hidden="true"></span>'
  +mmFavBadgeHTML(x,"mmEditToggleFav()")
  +mmPinBadgeHTML(x)
  +'<button type="button" class="mm2-edit-icon" aria-label="画像をテキスト化（OCR）" onclick="mmOcrOpen(\'new\')">📷</button>'
  +'<button type="button" class="mm2-edit-icon" aria-label="本文を検索" aria-expanded="'+!!ui.mmEditSearchOpen+'" onclick="ui.mmEditSearchOpen=!ui.mmEditSearchOpen;ui._focusId=\'mm-edit-q\';render()">🔍</button>'
  +'<button type="button" class="mm2-edit-icon" aria-label="メモのメニュー" aria-haspopup="menu" onclick="mmSyncFormOnly();ui.mmEditMenu=true;render()">…</button>'
  +'<button type="button" class="vault-save-top" onclick="mmSave()">保存</button></div>'
  +(ui.mmEditSearchOpen?'<div class="mm2-edit-search"><input id="mm-edit-q" type="search" aria-label="本文を検索" placeholder="本文を検索…" value="'+esc(ui.mmEditQ||"")+'" oninput="ui.mmEditQ=this.value;mmEditSearchCount()"><span id="mm-edit-q-count" class="muted"></span><button type="button" class="btn" onclick="mmEditSearchNext()">次へ</button></div>':"")
  /* v825: タイトルは固定。メッセージを書く本文のところからスクロール */
  +'<div class="mm2-edit-fixed-title">'
  +(ui.mmDraftRestored?'<div class="draftbanner"><span class="grow">下書きを復元しました</span><button type="button" class="btn" onclick="mmDraftClear();render()">下書きを消す</button></div>':"")
  +'<label class="vault-name mm2-title-label"><input id="mm2-title" aria-label="タイトル" placeholder="タイトル" value="'+esc(x.title||"")+'" oninput="mmAutosave()"></label>'
  +'</div>'
  +'<div class="mm2-edit-scroll mm-edit-scroll-region">'
  +'<div class="mm2-body-wrap"><div id="mm-body" class="mm2-body mm-rich-body" contenteditable="true" role="textbox" aria-multiline="true" aria-label="本文" data-placeholder="メモを書く" oninput="mmAutosave();mmWordCount();mmToolSyncActive()" onkeyup="mmToolSyncActive()" onmouseup="mmToolSyncActive()" ontouchend="mmToolSyncActive()" onfocus="mmToolSyncActive()" onpaste="memoPaste(event)">'+mmEditBodyHTML(x)+'</div>'
  +'<p class="mm2-wordcount" id="mm2-wordcount">'+words+'語・'+chars+'文字</p></div>'
  +'<p class="mm2-savestate'+(ui.mmSaveFailed?" is-error":"")+'" id="mm2-savestate" role="status" aria-live="polite">'+esc(ui.mmSaveState||mmSaveStateDefault())+'</p>'
  +(ui.mmSaveFailed?'<div class="mm2-empty-actions"><button type="button" class="btn add-row-btn mm2-retry" onclick="mmRetrySave()">↻ もう一度保存する</button></div>':"")
  +(ui.mmLinkOpen?'<div class="vault-form-card mm2-linkbox"><label class="vault-field"><span>リンクにする文字（空でも可）</span><input id="mm-link-label" placeholder="例：公式サイト"></label>'
   +'<label class="vault-field"><span>リンク先URL</span><input id="mm-link-url" type="url" inputmode="url" placeholder="https://example.com" onkeydown="if(event.key===\'Enter\')mmInsertLink()"></label>'
   +'<button type="button" class="btn add-row-btn" onclick="mmInsertLink()">リンクを本文に入れる</button></div>':"")
  /* v838: フォルダ・タグ・お気に入りは本文下にくっつけず、他と同じ…メニューのカード群へ */
  /* v812: 作成/更新・コピー・ゴミ箱は表面に出さず…の中（詳細/コピー/ゴミ箱）へ */
  +'</div>'
  +mmToolbarHTML()
  /* v812: メモのフッターは編集画面でも固定して動かさない */
  +'<div class="mm2-foot mm2-edit-foot">'+mmNavHTML()+'</div>'
  +(ui.mmEditMenu?mmEditMenuHTML():"")+(ui.mmEditDetail?mmEditDetailHTML():"")+(ui.mmOcr?mmOcrHTML():"")
  +'</div>';
}
function mmEditSearchCount(){
 const b=document.getElementById("mm-body"),el=document.getElementById("mm-edit-q-count"),q=(ui.mmEditQ||"").trim();
 if(!b||!el)return;el.textContent=q?((mmBodyText(b).split(q).length-1)+"件"):"";
}
function mmEditSearchNext(){
 const b=document.getElementById("mm-body"),q=(ui.mmEditQ||"").trim();if(!b||!q)return;
 const walker=document.createTreeWalker(b,NodeFilter.SHOW_TEXT);
 let node,found=null;
 while((node=walker.nextNode())){const i=node.nodeValue.indexOf(q);if(i>=0){found={node,i};break}}
 if(!found){toast("見つかりませんでした");return}
 b.focus();
 const r=document.createRange();r.setStart(found.node,found.i);r.setEnd(found.node,found.i+q.length);
 const sel=window.getSelection();sel.removeAllRanges();sel.addRange(r);window._mmSavedRange=r.cloneRange();
}
/* v838: 分類は…メニューのカード群に置く（本文下にくっつけない・他画面と共通の置き場所） */
/* v891: 分類（フォルダ・タグ・ピン・重要度）は変えた瞬間に編集中データへ同期する。
   …メニューを閉じると再描画で選択欄が消え、未同期の値は旧値に戻っていた（重要度が0に戻る原因） */
function mmSyncClassify(){
 if(!ui.mmEdit)return;
 const fo=document.getElementById("mm-folder"),tg=document.getElementById("mm-tags"),pn=document.getElementById("mm-pin"),st=document.getElementById("mm-stars");
 if(fo)ui.mmEdit.folderId=fo.value;
 if(tg)ui.mmEdit.tags=mmParseTags(tg.value);
 if(pn)ui.mmEdit.pinned=!!pn.checked;
 if(st)ui.mmEdit.stars=Math.max(0,Math.min(5,Number(st.value)||0));
}
function mmClassifyHTML(x){
 const opts='<option value="">なし</option>'+aliveFolders("memo").map(f=>'<option value="'+f.id+'"'+((x.folderId||"")===f.id?" selected":"")+'>'+esc(folderPath(f.id))+'</option>').join("");
 return '<div class="mm2-menu-group mm2-classify-group"><div class="mm-sec">📁 フォルダ・タグ・お気に入り</div><div class="mm2-classify-card">'
  +'<label class="vault-field"><span>フォルダ</span><select id="mm-folder" onchange="mmSyncClassify();mmSyncEditFolderLabel(this.value);mmAutosave()">'+opts+'</select></label>'
  +'<button type="button" class="btn add-row-btn mm2-new-folder" onclick="mmAddFolder(true)">📁 フォルダを作成して選ぶ</button>'
  +'<label class="vault-field"><span>タグ</span><input id="mm-tags" placeholder="スペースかカンマ区切り（空白入りは「買い物 メモ」）" value="'+esc(mmFormatTags(x.tags))+'" oninput="mmSyncClassify();mmAutosave()"></label>'
  +'<label class="vault-row"><span class="grow">♥ お気に入り（お気に入りタブに集まる）</span><input type="checkbox" id="mm-fav"'+(mmFavLive(x)?" checked":"")+' onchange="mmSyncFav(this.checked);mmAutosave()"></label>'
  +'<label class="vault-row"><span class="grow">📌 ピン留め（概要の上に固定）</span><input type="checkbox" id="mm-pin"'+(x.pinned?" checked":"")+' onchange="mmSyncClassify();mmAutosave()"></label>'
  +'<label class="vault-field"><span>★ 重要度（♥お気に入りとは別）</span><select id="mm-stars" onchange="mmSyncClassify();mmAutosave()">'
  +[0,1,2,3,4,5].map(v=>'<option value="'+v+'"'+(((x.stars||0)===v)?" selected":"")+'>'+(v?"★".repeat(v)+"（"+v+"／5）":"★なし（0／5）")+'</option>').join("")+'</select></label>'
  +'</div></div>';
}
function mmEditMenuHTML(){
 const x=ui.mmEdit||{};const id=x.id||"";
 const item=(icon,label,fn,cls)=>'<button type="button" class="btn mm2-edit-menu-item '+(cls||"")+'" onclick="'+fn+'"><span class="mm2-menu-label">'+label+'</span><span class="mm2-menu-icon" aria-hidden="true">'+icon+'</span></button>';
 const top=(icon,label,fn,on)=>'<button type="button" class="btn mm2-menu-top-item" aria-pressed="'+!!on+'" onclick="'+fn+'"><span class="mm2-menu-top-icon" aria-hidden="true">'+icon+'</span><span class="mm2-menu-top-label">'+label+'</span></button>';
 const recent=mmNotes().filter(n=>!n.deletedAt&&n.id!==id).sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0)).slice(0,5);
 return '<div class="mm-overlay mm2-menu mm2-popover-wrap" onclick="if(event.target===this){mmSyncFormOnly();ui.mmEditMenu=false;ui.mmRecentOpen=false;render()}"><div class="mm-sheet mm-action-sheet mm2-edit-menu-sheet mm2-popover" role="menu" aria-label="メモのメニュー">'
  +'<div class="mm2-menu-scroll">'
  +'<div class="mm2-menu-top3">'
  +top("📌",x.pinned?"ピン留め解除":"ピン留め","mmEditTogglePin()",x.pinned)
  +top(mmFavLive(x)?"♥":"☆",mmFavLive(x)?"お気に入り解除":"お気に入り","mmEditToggleFav()",mmFavLive(x))
  +top("↗","共有","mmEditShare()",false)
  +'</div>'
  +'<div class="mm2-menu-group">'
  +item("🕘","最近使ったメモ"+(ui.mmRecentOpen?" ⌄":" ›"),"ui.mmRecentOpen=!ui.mmRecentOpen;render()")
  +(ui.mmRecentOpen?(recent.length?recent.map(n=>item("›",esc(n.title||"無題のメモ"),"mmOpenRecent('"+n.id+"')","mm2-recent-item")).join(""):'<p class="muted mm2-menu-empty">最近使ったメモはまだありません。</p>'):"")
  +'</div>'
  +'<div class="mm2-menu-group">'
  +item("📁","コピーと移動","mmEditCopyMove()")
  /* v820: 不要項目は出さない */
  +item("☑","チェックリストに変換","mmEditToChecklist()")
  +item("📷","画像をテキスト化（OCR）","mmOcrOpen('new')")
  +'</div>'
  +mmClassifyHTML(x)
  +'<div class="mm2-menu-group">'
  +'<div class="mm-sec">🎨 色</div><div class="mm2-color-row">'
  +["#30d158","#ff9500","#0062cc","#dc2626","#e8b34b","#5a5a5e",""].map(c=>mmColorDotHTML(c,"mmEditColor('"+c+"')")).join("")
  +'</div>'
  +item(x.locked?"🔓":"🔒",x.locked?"ロックを解除":"ロックを追加","mmEditToggleLock()")
  +'</div>'
  +'<div class="mm2-menu-group">'
  +item("📋","テキストをコピー","ui.mmEditMenu=false;mmCopyMemo();render()")
  +item("📋","本文を全部選択コピー","mmSelectAllCopy()")
  +(id?item("📋","メモをコピー（貼り付け用）","mmCopyItem('note','"+id+"')"):"")
  +item("⬇","ファイルとしてエクスポート","mmEditExport()")
  /* v820: 不要項目は出さない */
  +item("ℹ","詳細","ui.mmEditMenu=false;ui.mmRecentOpen=false;ui.mmEditDetail=true;render()")
  /* v834: ゴミ箱は別カードにせず直前カードの末尾行へ統合。設定はメモメニューから削除し概要☰／メインページ側のみ */
  +(id?item("🗑","ゴミ箱に移動","ui.mmEditMenu=false;ui.mmRecentOpen=false;mmDelete(\'"+id+"\')","mm2-menu-delete"):"")
  +'</div>'
  +'</div>'
  +'</div></div>';
}
function mmOpenRecent(id){
 if(ui.mmEdit&&mmIsDirty()&&!mmAutosaveOn()&&!ui._mmLeaveApproved){ui.mmEditMenu=false;ui.mmRecentOpen=false;mmRequestLeaveEdit({type:"recent",id:id});return}
 ui._mmLeaveApproved=false;ui.mmEditMenu=false;ui.mmRecentOpen=false;
 if(ui._mmTapAt)delete ui._mmTapAt["edit:"+id];
 mmEdit(id);
}
function mmEditDetailHTML(){
 const x=ui.mmEdit||{};const body=x.body||"";
 const _fid=x.folderId||""; /* v864: 詳細も編集中の選択を表示 */
 /* v834: 詳細はページ分割せず1ページ構成で固定表示（スクロールで分断しない） */
 const row=(k,v)=>'<div class="mm2-detail-row"><span>'+k+'</span><b>'+esc(v)+'</b></div>';
 return '<div class="mm-overlay mm2-menu mm2-detail-wrap" onclick="if(event.target===this){ui.mmEditDetail=false;render()}"><div class="mm-sheet mm-action-sheet mm2-detail-sheet mm2-detail-onepage" role="dialog" aria-label="メモの詳細" onpointerdown="event.stopPropagation()" onclick="event.stopPropagation()">'
  +'<div class="app-sheet-head"><button type="button" class="btn sheet-close" onclick="ui.mmEditDetail=false;render()">閉じる</button><b>詳細</b></div>'
  +'<div class="mm2-detail-body">'
  +row("タイトル",x.title||"無題のメモ")
  +row("フォルダ",_fid?folderPath(_fid):"フォルダなし")
  +row("タグ",(x.tags||[]).map(t=>"#"+t).join(" ")||"なし")
  +row("お気に入り",mmFavLive(x)?"♥ あり":"なし")
  +row("作成",x.createdAt?mmDateFull(x.createdAt):"記録なし")
  +row("更新",x.updatedAt?mmDateFull(x.updatedAt):"記録なし")
  +row("文字数",((body.trim().match(/\S+/g)||[]).length)+"語・"+body.length+"文字")
  +'</div></div></div>';
}
function mmEditSync(){mmSyncFormOnly();return ui.mmEdit||{}}
function mmEditTogglePin(){const x=mmEditSync();x.pinned=!x.pinned;const pin=document.getElementById("mm-pin");if(pin)pin.checked=x.pinned;mmMarkUnsaved();ui.mmEditMenu=false;render()}
function mmEditToggleFav(){const x=mmEditSync();mmSyncFav(!mmFavLive(x));mmMarkUnsaved();ui.mmEditMenu=false;render()}
async function mmEditShare(){
 const x=mmEditSync();const text=[x.title||"",x.body||""].filter(Boolean).join("\n\n");
 ui.mmEditMenu=false;
 if(navigator.share){try{await navigator.share({title:x.title||"メモ",text});render();return}catch(e){}}
 mmCopyMemo();render();
}
function mmEditCopyMove(){
 const x=mmEditSync();if(!x.id){toast("先に本文を入力してください");return}
 clearTimeout(window._mmAuto); /* v823: 複製後に遅れて自動保存が原本へ書き戻さない */
 duplicateNote(x.id);
 const copy=data.notes[data.notes.length-1];
 ui.mmEditMenu=false;
 if(copy){ui.memoMenu={kind:"note",id:copy.id,mode:"move"};ui.mmEdit=null;render()}
}
function mmEditToChecklist(){
 const b=document.getElementById("mm-body");if(!b)return;
 const _t=mmBodyText(b).split("\n").map(l=>{const s=l.trim();if(!s||s.startsWith("☐")||s.startsWith("☑"))return l;return "☐ "+s}).join("\n")||"☐ ";
 b.innerHTML=mmBodyHtmlFromText(_t);
 ui.mmEditMenu=false;if(ui.mmEdit){ui.mmEdit.body=_t;ui.mmEdit.html=b.innerHTML}mmMarkUnsaved();render();
}
function mmEditColor(c){
 const x=mmEditSync();x.color=c;
 const n=x.id?byId(data.notes,x.id):null;if(n){n.color=c;n.updatedAt=Date.now();save()}
 ui.mmEditMenu=false;toast(c?"色を付けました":"色を外しました");render();
}
function mmEditToggleLock(){
 const x=mmEditSync();x.locked=!x.locked;
 const n=x.id?byId(data.notes,x.id):null;if(n){n.locked=x.locked;n.updatedAt=Date.now();save()}
 ui.mmEditMenu=false;toast(x.locked?"ロックしました":"ロックを解除しました");render();
}
function mmEditExport(){
 const x=mmEditSync();const text=[x.title||"無題のメモ","",x.body||""].join("\n");
 const a=document.createElement("a");
 a.href=URL.createObjectURL(new Blob([text],{type:"text/plain;charset=utf-8"}));
 a.download=(x.title||"memo").replace(/[\\/:*?"<>|]/g,"_")+".txt";
 document.body.appendChild(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(a.href),1000);
 ui.mmEditMenu=false;toast("エクスポートしました");render();
}


/* v832: 1段ツールバー＋リアルタイム反映（WYSIWYG）。
   新編集（#mm-body contenteditable）と旧編集（#mm-rich）で共通。
   **や*などの生記号は挟まず、選択範囲／カーソル入力へ即反映する。 */
function mmRichEl(){return document.getElementById("mm-body")||document.getElementById("mm-rich")}
function mmBodyText(el){
 const b=el||mmRichEl();if(!b)return "";
 if(typeof b.value==="string"&&b.tagName==="TEXTAREA")return b.value;
 const t=(b.innerText!=null?b.innerText:htmlToText(b.innerHTML||""));
 return String(t||"").replace(/\u200b/g,"").replace(/\n{3,}/g,"\n\n");
}
function mmBodyHtmlFromText(s){
 /* 旧textarea時代の生記号（**太字**・*斜体*・## 見出し・> 引用・---）を開く時に書式へ変換 */
 const lines=String(s||"").split("\n");let out="",inList=false;
 const inline=t=>esc(t)
  .replace(/\*\*([^*]+)\*\*/g,"<b>$1</b>")
  .replace(/(^|[^*])\*([^*\n]+)\*/g,"$1<i>$2</i>")
  .replace(/&lt;u&gt;([\s\S]*?)&lt;\/u&gt;/g,"<u>$1</u>");
 for(const raw of lines){
  const line=raw;
  if(/^\s*---\s*$/.test(line)){if(inList){out+="</ul>";inList=false}out+="<hr>";continue}
  let m=line.match(/^##\s+(.*)$/);if(m){if(inList){out+="</ul>";inList=false}out+="<h2>"+inline(m[1])+"</h2>";continue}
  m=line.match(/^>\s?(.*)$/);if(m){if(inList){out+="</ul>";inList=false}out+="<blockquote>"+inline(m[1])+"</blockquote>";continue}
  m=line.match(/^[-・]\s+(.*)$/);if(m){if(!inList){out+="<ul>";inList=true}out+="<li>"+inline(m[1])+"</li>";continue}
  if(inList){out+="</ul>";inList=false}
  out+=(line?inline(line):"")+"<br>";
 }
 if(inList)out+="</ul>";
 return sanitizeHTML(out.replace(/(<br>)+$/,""));
}
function mmEditBodyHTML(x){
 if(x&&x.html)return sanitizeHTML(String(x.html)).replace(/<img[^>]*>/g,"");
 return mmBodyHtmlFromText((x&&x.body)||"");
}
function mmSaveSelection(){
 const b=mmRichEl();if(!b||!window.getSelection)return;
 const sel=window.getSelection();
 if(sel&&sel.rangeCount&&b.contains(sel.anchorNode))window._mmSavedRange=sel.getRangeAt(0).cloneRange();
}
function mmRestoreSelection(b){
 b=b||mmRichEl();if(!b)return;
 b.focus();
 const r=window._mmSavedRange;
 if(r&&b.contains(r.commonAncestorContainer)&&window.getSelection){
  const sel=window.getSelection();sel.removeAllRanges();sel.addRange(r);
 }
}
function mmExec(cmd,value){
 /* execCommandが使えない環境（jsdom等）でも書式が即反映されるよう手動フォールバック */
 let ok=false;
 try{if(document.execCommand)ok=document.execCommand(cmd,false,value==null?null:value)}catch(e){ok=false}
 if(ok)return true;
 const b=mmRichEl();if(!b||!window.getSelection)return false;
 const sel=window.getSelection();if(!sel||!sel.rangeCount)return false;
 const range=sel.getRangeAt(0);
 const tag={bold:"b",italic:"i",underline:"u"}[cmd];
 if(tag){
  const el=document.createElement(tag);
  if(range.collapsed){
   el.appendChild(document.createTextNode("\u200b"));
   range.insertNode(el);
   const r=document.createRange();r.setStart(el.firstChild,1);r.collapse(true);
   sel.removeAllRanges();sel.addRange(r);window._mmSavedRange=r.cloneRange();
  }else{
   try{range.surroundContents(el)}catch(e){el.appendChild(range.extractContents());range.insertNode(el)}
   const r=document.createRange();r.selectNodeContents(el);
   sel.removeAllRanges();sel.addRange(r);window._mmSavedRange=r.cloneRange();
  }
  return true;
 }
 if(cmd==="insertText"){
  range.deleteContents();
  const tn=document.createTextNode(String(value||""));range.insertNode(tn);
  const r=document.createRange();r.setStartAfter(tn);r.collapse(true);
  sel.removeAllRanges();sel.addRange(r);window._mmSavedRange=r.cloneRange();
  return true;
 }
 if(cmd==="insertHorizontalRule"){
  range.deleteContents();const hr=document.createElement("hr");range.insertNode(hr);
  const r=document.createRange();r.setStartAfter(hr);r.collapse(true);
  sel.removeAllRanges();sel.addRange(r);return true;
 }
 if(cmd==="formatBlock"){
  const want=String(value||"p").toLowerCase();
  let node=range.commonAncestorContainer;if(node.nodeType===3)node=node.parentNode;
  const block=node&&node.closest?node.closest("h1,h2,h3,p,div,blockquote,li"):null;
  if(block&&block!==b){
   const el=document.createElement(want);el.innerHTML=block.innerHTML;
   block.replaceWith(el);
   const r=document.createRange();r.selectNodeContents(el);r.collapse(false);
   sel.removeAllRanges();sel.addRange(r);window._mmSavedRange=r.cloneRange();
   return true;
  }
  const el=document.createElement(want);el.innerHTML="<br>";b.appendChild(el);
  const r=document.createRange();r.setStart(el,0);r.collapse(true);
  sel.removeAllRanges();sel.addRange(r);return true;
 }
 return false;
}
function mmToolSyncActive(){
 const b=mmRichEl();if(!b)return;
 mmSaveSelection();
 const state={};
 ["bold","italic","underline","insertUnorderedList","insertOrderedList","justifyLeft","justifyCenter","justifyRight","justifyFull"].forEach(c=>{
  try{state[c]=!!(document.queryCommandState&&document.queryCommandState(c))}catch(e){state[c]=false}
 });
 /* queryCommandStateが無い／効かない時は選択位置の祖先タグで判定 */
 const sel=window.getSelection?window.getSelection():null;
 let node=sel&&sel.anchorNode?sel.anchorNode:null;
 if(node&&node.nodeType===3)node=node.parentNode;
 const has=t=>!!(node&&node.closest&&node.closest(t)&&b.contains(node.closest(t)));
 if(has("b,strong"))state.bold=true;
 if(has("i,em"))state.italic=true;
 if(has("u"))state.underline=true;
 if(has("ul"))state.insertUnorderedList=true;
 if(has("ol"))state.insertOrderedList=true;
 const block=node&&node.closest?node.closest("h1,h2,h3,blockquote,p,div,li"):null;
 const blockName=block&&block!==b?block.tagName.toLowerCase():"";
 const align=block&&block.style?block.style.textAlign:"";
 if(align==="center")state.justifyCenter=true;
 if(align==="right")state.justifyRight=true;
 if(align==="justify")state.justifyFull=true;
 const on={bold:state.bold,italic:state.italic,underline:state.underline,
  bullet:state.insertUnorderedList,number:state.insertOrderedList,
  heading:/^h[123]$/.test(blockName),quote:blockName==="blockquote",
  align:!!(state.justifyCenter||state.justifyRight||state.justifyFull)};
 document.querySelectorAll(".mm-tool-common [data-tool]").forEach(btn=>{
  const a=btn.getAttribute("data-tool");const active=!!on[a];
  btn.classList.toggle("is-active",active);
  btn.setAttribute("aria-pressed",active?"true":"false");
  if(a==="heading")btn.innerHTML=(on.heading?"見出し":"標準")+" ▾";
 });
}
if(typeof document!=="undefined"&&document.addEventListener&&!window._mmSelHook){
 window._mmSelHook=true;
 document.addEventListener("selectionchange",()=>{if(mmRichEl())mmToolSyncActive()});
}
/* v832: 書式ツールバーは1段・横スクロール。新編集と旧編集で共通 */
function mmToolbarHTML(old){
 const btn=(action,label,aria)=>'<button type="button" class="mm2-tool" data-tool="'+action+'" aria-label="'+aria+'" aria-pressed="false" title="'+aria+'" onclick="mmToolAction(\''+action+'\')">'+label+'</button>';
 return '<div class="mm-tool-slot"><div class="mm2-tools mm-tool-common mm-tool-one-row'+(old?" mm-rtbar":"")+'" role="toolbar" aria-label="書式" onpointerdown="mmToolPointerDown(event)">'
  +'<button type="button" class="mm2-tool mm-copy-all" aria-label="本文を全部選択してコピー" title="本文を全部選択してコピー" onclick="mmSelectAllCopy()">📋 全コピー</button>'
  +'<div class="mm-tool-row">'
  +btn("undo","↩","元に戻す")+btn("redo","↪","やり直す")
  +btn("bold","<b>B</b>","太字")+btn("italic","<i>I</i>","斜体")+btn("underline","<u>U</u>","下線")
  +btn("align","⇤","テキスト揃え")+btn("heading","標準 ▾","見出し")
  +btn("bullet","☰","箇条書き")+btn("number","1≡","番号付きリスト")+btn("check","☑","チェック")
  +btn("quote","❝","引用")+btn("link","🔗","リンク")+btn("divider","―","区切り線")
  +'<label class="mm2-tool mm-tool-color" title="文字色"><span aria-hidden="true">A</span><input type="color" value="#000000" aria-label="文字色" onchange="mmToolColor(this,false)"></label>'
  +'<label class="mm2-tool mm-tool-color mm-tool-highlight" title="ハイライト"><span aria-hidden="true">🖍</span><input type="color" value="#fff3a3" aria-label="ハイライト" onchange="mmToolColor(this,true)"></label>'
  +'</div></div></div>';
}
function mmToolBlocked(){return !!(ui.mmEditDetail||ui.mmEditMenu||ui.mmOcr)}
function mmToolPointerDown(e){
 if(mmToolBlocked()){if(e&&e.preventDefault)e.preventDefault();if(e&&e.stopPropagation)e.stopPropagation();return}
 /* ツールバーを押しても本文フォーカス・選択・キーボードを失わない。
    色ピッカーだけは開く必要があるので通す（選択後は本文へ戻す） */
 if(e&&e.target&&e.target.closest&&e.target.closest('input[type="color"]'))return;
 if(e&&e.preventDefault)e.preventDefault();
}
function mmEnsureSelectionVisible(){
 const b=document.getElementById("mm-body");if(!b)return;
 const sc=b.closest?b.closest(".mm-edit-scroll-region"):null;if(!sc)return;
 /* 選択ハンドルがツールバー／キーボードに隠れないよう、本文末尾側なら下余白内へ寄せる */
 try{
  const _t=mmBodyText(b);const st=_t.length;
  const ratio=1;
  const y=b.offsetTop+b.offsetHeight*ratio;
  const viewBottom=sc.scrollTop+sc.clientHeight-(document.documentElement.classList.contains("kb-open")?72:24);
  if(y>viewBottom)sc.scrollTop=y-sc.clientHeight+(document.documentElement.classList.contains("kb-open")?96:48);
  else if(y<sc.scrollTop+24)sc.scrollTop=Math.max(0,y-24);
 }catch(e){}
}
function mmHistState(){
 if(!window._mmHist)window._mmHist={undo:[],redo:[],last:null,lastAt:0,applying:false};
 return window._mmHist;
}
function mmHistRecord(){
 const b=mmRichEl();if(!b)return;
 const h=mmHistState();const cur=b.innerHTML;
 if(h.applying||h.last===cur)return;
 if(h.last!=null&&Date.now()-h.lastAt>800){h.undo.push(h.last);if(h.undo.length>100)h.undo.shift();h.redo=[];h.lastAt=Date.now()}
 if(h.last==null)h.lastAt=Date.now();
 h.last=cur;
}
function mmHistSnapshot(){
 const b=mmRichEl();if(!b)return;
 const h=mmHistState();
 if(h.undo[h.undo.length-1]!==b.innerHTML){h.undo.push(b.innerHTML);if(h.undo.length>100)h.undo.shift()}
 h.redo=[];h.last=b.innerHTML;h.lastAt=Date.now();
}
function mmHistApply(value){
 const b=mmRichEl();if(!b)return;
 const h=mmHistState();h.applying=true;b.innerHTML=value;h.last=value;h.applying=false;
 b.focus();mmAfterRichInput();
}
function mmAfterRichInput(){
 const b=mmRichEl();
 if(b&&b.id==="mm-rich"){syncRichFromDOM()}
 else{mmAutosave();mmWordCount()}
 mmToolSyncActive();mmEnsureSelectionVisible();
}
function mmToolAction(action){
 if(mmToolBlocked())return;
 const b=mmRichEl();if(!b)return;
 const isOld=b.id==="mm-rich";
 if(action==="link"){
  mmSaveSelection();
  if(isOld){if(typeof memoLink==="function")memoLink();return}
  ui.mmLinkOpen=true;ui._focusId="mm-link-label";render();return;
 }
 mmRestoreSelection(b);
 if(action==="undo"||action==="redo"){
  const h=mmHistState();mmHistRecord();
  const from=action==="undo"?h.undo:h.redo,to=action==="undo"?h.redo:h.undo;
  if(from.length){to.push(b.innerHTML);mmHistApply(from.pop());return}
  if(mmExec(action)){mmAfterRichInput();return}
  toast(action==="undo"?"元に戻すものがありません":"やり直すものがありません");return;
 }
 mmHistSnapshot();
 if(action==="bold"||action==="italic"||action==="underline"){mmExec(action)}
 else if(action==="bullet"){if(!mmExec("insertUnorderedList"))mmExec("insertText","・ ")}
 else if(action==="number"){if(!mmExec("insertOrderedList"))mmExec("insertText","1. ")}
 else if(action==="check"){mmExec("insertText","☐ ")}
 else if(action==="heading"){
  const sel=window.getSelection?window.getSelection():null;
  let node=sel&&sel.anchorNode?sel.anchorNode:null;if(node&&node.nodeType===3)node=node.parentNode;
  const block=node&&node.closest?node.closest("h1,h2,h3"):null;
  mmExec("formatBlock",block?"p":"h2");
 }
 else if(action==="quote"){
  const sel=window.getSelection?window.getSelection():null;
  let node=sel&&sel.anchorNode?sel.anchorNode:null;if(node&&node.nodeType===3)node=node.parentNode;
  const block=node&&node.closest?node.closest("blockquote"):null;
  mmExec("formatBlock",block?"p":"blockquote");
 }
 else if(action==="align"){
  ui.mmAlign=((ui.mmAlign||0)+1)%4;
  const cmd=["justifyLeft","justifyCenter","justifyRight","justifyFull"][ui.mmAlign];
  if(!mmExec(cmd)){
   const sel=window.getSelection?window.getSelection():null;
   let node=sel&&sel.anchorNode?sel.anchorNode:null;if(node&&node.nodeType===3)node=node.parentNode;
   const block=node&&node.closest?node.closest("p,div,h1,h2,h3,blockquote,li"):null;
   if(block&&block!==b)block.style.textAlign=["left","center","right","justify"][ui.mmAlign];
  }
 }
 else if(action==="divider"){mmExec("insertHorizontalRule")}
 else return;
 mmSaveSelection();mmAfterRichInput();
}
function mmToolColor(input,highlight){
 if(mmToolBlocked())return;
 const b=mmRichEl();if(!b)return;
 mmRestoreSelection(b);mmHistSnapshot();
 if(!mmExec(highlight?"hiliteColor":"foreColor",input.value)){
  const sel=window.getSelection?window.getSelection():null;
  if(sel&&sel.rangeCount&&!sel.getRangeAt(0).collapsed){
   const range=sel.getRangeAt(0);const span=document.createElement("span");
   span.style[highlight?"backgroundColor":"color"]=input.value;
   try{range.surroundContents(span)}catch(e){span.appendChild(range.extractContents());range.insertNode(span)}
  }
 }
 mmSaveSelection();mmAfterRichInput();
}
function mmBodyGrow(el){
 /* v832: contenteditableは内容分だけ自然に伸び、外側の1スクロールで読む（固定高にしない） */
 const b=el||mmRichEl();if(!b)return;
 if(b.tagName==="TEXTAREA"){b.style.height="auto";b.style.height=Math.max(b.scrollHeight||0,0)+"px"}
}
function mmWordCount(){
 const b=document.getElementById("mm-body"),el=document.getElementById("mm2-wordcount");
 if(!b||!el)return;
 const t=mmBodyText(b);
 el.textContent=((t.trim().match(/\S+/g)||[]).length)+"語・"+t.length+"文字";
}
function mmCopyMemo(){
 const t=document.getElementById("mm2-title"),b=document.getElementById("mm-body");
 const text=[t?t.value.trim():"",b?mmBodyText(b):""].filter(Boolean).join("\n\n");
 if(!text){toast("コピーする内容がありません");return}
 if(typeof copyText==="function")copyText(text);
 else if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(text).then(()=>toast("コピーしました")).catch(()=>toast("コピーできませんでした"));
 else toast("コピーできませんでした");
}
function mmSnapshot(){
 const x=ui.mmEdit||{};
 ui._mmOpenSnapshot=JSON.stringify({title:(x.title||"").trim(),body:x.body||"",html:x.html||"",folderId:x.folderId||"",
  tags:x.tags||[],pinned:!!x.pinned,fav:mmFav(x),stars:x.stars||0});
 ui.mmSaveFailed=false;ui.mmLinkOpen=false;
}
function mmIsDirty(){
 const f=mmReadForm();if(!f||!ui._mmOpenSnapshot)return false;
 return JSON.stringify({title:f.title,body:f.body,html:f.html||"",folderId:f.folderId,tags:f.tags,pinned:f.pinned,fav:f.fav,stars:f.stars})!==ui._mmOpenSnapshot;
}
function mmNew(){
 ui.mmCreateOpen=false;
 if(mmTapGuard("new"))return;
 /* 23: 検索中に作っても結果に隠れないよう、検索を消してから作る */
 ui.mmQ="";ui._mmSavedQ="";
 const dr=mmDraftGet("new");
 if(dr&&!dr.id&&(String(dr.title||"").trim()||String(dr.body||"").trim())){
  ui.mmEdit=JSON.parse(JSON.stringify(dr));ui.mmDraftRestored=true;
 }else{
  ui.mmEdit={title:"",body:"",folderId:ui.noteFolderId||"",tags:[],pinned:false,fav:false,stars:0};
  ui.mmDraftRestored=false;
 }
 ui.mmSaveState=mmSaveStateDefault();
 mmSnapshot();mmPushHistory("edit");
 ui._focusId="mm2-title";render();
}
function mmEdit(id){
 if(mmTapGuard("edit:"+id))return;
 const n=byId(data.notes,id);if(!n)return;
 mmSaveScroll();
 const dr=mmDraftGet(id);
 if(dr&&dr.id===id&&mmDraftFresh(id,n)){ui.mmEdit=JSON.parse(JSON.stringify(dr));ui.mmDraftRestored=true}
 else{if(dr&&dr.id===id)mmDraftClear(id);ui.mmEdit=JSON.parse(JSON.stringify(n));ui.mmDraftRestored=false}
 ui.mmSaveState=mmSaveStateDefault();
 mmSnapshot();mmPushHistory("edit");
 render();
}
function mmReadForm(){
 const t=document.getElementById("mm2-title"),b=document.getElementById("mm-body");
 if(!t||!b||!ui.mmEdit)return null;
 /* v838: 分類は…メニューの中。閉じている時は編集中データの分類を保持する */
 const _favEl=document.getElementById("mm-fav"),_pinEl=document.getElementById("mm-pin"),_folderEl=document.getElementById("mm-folder"),_tagsEl=document.getElementById("mm-tags"),_starsEl=document.getElementById("mm-stars");
 const fav=_favEl?_favEl.checked:!!ui.mmEdit.fav;
 const pin=_pinEl?_pinEl.checked:!!ui.mmEdit.pinned;
 return {id:ui.mmEdit.id||"",title:t.value.trim(),body:mmBodyText(b),html:sanitizeHTML(b.innerHTML||"").replace(/<img[^>]*>/g,""),
  folderId:_folderEl?_folderEl.value:(ui.mmEdit.folderId||""),
  tags:_tagsEl?mmParseTags(_tagsEl.value):(ui.mmEdit.tags||[]),
  pinned:pin,fav:fav,stars:_starsEl?Math.max(0,Math.min(5,Number(_starsEl.value)||0)):(ui.mmEdit.stars||0)};
}
function mmSetSaveState(text,kind){
 ui.mmSaveState=text;
 const el=document.getElementById("mm2-savestate");
 if(el){el.textContent=text;el.className="mm2-savestate"+(kind?" is-"+kind:"")}
}
function mmRetrySave(){
 if(mmTapGuard("retry"))return;
 if(mmFlush()){toast("保存しました");render()}
 else render();
}
function mmFlush(){
 const f=mmReadForm();if(!f)return false;
 /* フォーム内容は空でも画面側へ同期する（フォルダ作成シートで失わない） */
 ui.mmEdit={...ui.mmEdit,...f};
 mmSyncEditFolderLabel(f.folderId);
 if(!f.title&&!f.body.trim()){
  /* 46・47: 空の既存メモは上書きせず元を残す。空の新規は作らない */
  mmSetSaveState(f.id?"空のため保存していません（元のメモは残っています）":"空のメモは保存しません");
  return false;
 }
 /* 46: タイトルが空なら本文の1行目をタイトルにする（無題にしない） */
 const derived=(f.body.split(/\n/).map(x=>x.trim()).find(Boolean)||"").slice(0,40);
 const _liveNote=f.id?byId(data.notes,f.id):null;
 const _imgSrcs=_liveNote?noteImageSrcs(_liveNote):[];
 const vals={title:f.title||derived||"無題のメモ",body:f.body,
  html:sanitizeHTML(f.html||mmBodyHtmlFromText(f.body))+_imgSrcs.map(src=>'<div><img src="'+src+'" alt="メモの画像"></div>').join(""),
  folderId:f.folderId,tags:f.tags,pinned:f.pinned,fav:!!f.fav,stars:f.stars,updatedAt:Date.now()};
 let n=f.id?byId(data.notes,f.id):null;
 if(n)Object.assign(n,vals);
 else{
  n={id:uid(),createdAt:Date.now(),kind:"note",items:[],url:"",archived:false,locked:false,color:"",catId:"",fromTpl:false,sortOrder:data.notes.length,deletedAt:null,...vals};
  data.notes.push(n);
 }
 ui.mmEdit={...ui.mmEdit,...vals,id:n.id};
 const _box=mmDraftBox();if(f.id)delete _box[n.id];else delete _box["new"]; /* v898: 保存したメモの下書きだけ消す（新規の下書きを既存保存で消さない） */
 const ok=save();
 ui.mmSaveFailed=ok===false;
 const d=new Date();
 mmSetSaveState(ok===false?"⚠️ 保存できていません。下の「もう一度保存する」を押してください（入力は画面に残っています）"
  :"✓ 保存済み "+d.getHours()+":"+String(d.getMinutes()).padStart(2,"0")+":"+String(d.getSeconds()).padStart(2,"0"),
  ok===false?"error":"saved");
 if(ok===false&&!document.querySelector(".mm2-retry"))render();
 return ok!==false;
}
/* v843: フォームを編集中データへ同期するだけ（保存・下書きはしない） */
function mmSyncFormOnly(){
 const f=mmReadForm();if(!f)return null;
 ui.mmEdit={...ui.mmEdit,...f};mmSyncEditFolderLabel(f.folderId);return f;
}
function mmMarkUnsaved(){
 clearTimeout(window._mmAuto);
 if(!mmAutosaveOn()){mmSetSaveState("未保存（自動保存OFF・「保存」で保存／下書きは自動で残ります）","unsaved");
  /* v872 低27: 本体は保存しない（自動保存OFFの決定どおり）が、下書きだけ残して
     完了忘れ・再起動で書いた途中を失わない。保存時に下書きは消える（mmFlush） */
  window._mmAuto=setTimeout(()=>{const f=mmReadForm();if(f&&(f.title||f.body.trim())){mmDraftSet(f);save()}},800)}
}
function mmAutosave(){
 mmBodyGrow();mmHistRecord();mmEnsureSelectionVisible();
 clearTimeout(window._mmAuto);
 if(!mmAutosaveOn()){mmMarkUnsaved();return} /* v843: タイトルも本文も勝手に保存しない */
 mmSetSaveState("保存中…","saving");
 const b=document.getElementById("mm-body");
 const wait=b&&mmBodyText(b).length>5000?1000:500; /* 58: 長文は保存間隔を空けて重くしない */
 window._mmAuto=setTimeout(()=>{mmFlush()},wait);
}
/* v843: 未保存のまま離れる時は確認する（保存して戻る／保存せず戻る） */
function mmRunLeaveAction(action){
 if(!action||action.type==="close"){render();mmRestoreScroll();return}
 ui._mmLeaveApproved=true;
 if(action.type==="tab")mmSetTab(action.t,action.keepQ);
 else if(action.type==="select")mmFooterSelect();
 else if(action.type==="dock"&&typeof presetDockTap==="function")presetDockTap(action.slot);
 else if(action.type==="recent"){if(ui._mmTapAt)delete ui._mmTapAt["edit:"+action.id];mmEdit(action.id)}
 else{ui._mmLeaveApproved=false;render();mmRestoreScroll()}
}
function mmRequestLeaveEdit(action){
 if(!ui.mmEdit){mmRunLeaveAction(action);return true}
 if(mmAutosaveOn()){if(!mmFinishEdit())return false;mmRunLeaveAction(action);return true}
 const f=mmReadForm();
 const emptyNew=f&&!f.id&&!f.title&&!f.body.trim();
 if(emptyNew){mmFinishEdit();mmRunLeaveAction(action);return true}
 if(!mmIsDirty()){ui.mmEdit=null;ui.mmDraftRestored=false;mmRunLeaveAction(action);return true}
 ui._mmLeaveAction=action;
 const choice=cfmChoice("未保存の変更があります。保存して戻りますか？\n「保存せず戻る」を選ぶと、書いた途中は残りません。","保存して戻る","保存せず戻る",()=>mmRequestLeaveEdit(ui._mmLeaveAction));
 if(choice===null)return false;
 ui._mmLeaveAction=null;
 if(choice){if(!mmFinishEdit())return false}
 else{
  clearTimeout(window._mmAuto);
  const box=mmDraftBox();delete box[(ui.mmEdit&&ui.mmEdit.id)||"new"];delete box["new"];
  ui.mmEdit=null;ui.mmDraftRestored=false;toast("保存せず戻りました");
 }
 mmRunLeaveAction(action);return true;
}
function mmFinishEdit(){
 clearTimeout(window._mmAuto);
 const f=mmReadForm();
 const empty=f&&!f.title&&!f.body.trim();
 if(empty){
  /* 46・47: 空の新規は破棄、空の既存は元を残す。どちらか分かる表示にする */
  mmDraftClear(f.id||"new");
  ui.mmEdit=null;ui.mmDraftRestored=false;
  toast(f.id?"空のため変更を保存せず、元のメモを残しました":"空のメモは保存せず破棄しました");
  render();mmRestoreScroll();return false;
 }
 if(!mmFlush()){
  /* 54: 保存失敗のまま閉じない。入力を残して再試行できる形にする */
  toast("保存できていません。もう一度保存してください");
  render();return false;
 }
 const id=(ui.mmEdit&&ui.mmEdit.id)||"new";
 mmDraftClear(id);
 ui.mmEdit=null;ui.mmDraftRestored=false;
 return true;
}
/* 55: 入力途中で✕を押したら、閉じる前に確認する */
function mmCloseEdit(approved){
 /* v843: 自動保存OFFでは未保存確認。ONの時だけそのまま閉じる */
 ui._mmCloseApproved=false;
 mmRequestLeaveEdit({type:"close"});
}
function mmSave(){
 if(mmTapGuard("save"))return;
 if(mmFinishEdit()){toast("保存完了");render();mmRestoreScroll()}
}
/* 59・60: 本文へのリンク／チェック行／日付（シンプルな入口だけ） */
function mmInsertLink(){
 const labelEl=document.getElementById("mm-link-label"),urlEl=document.getElementById("mm-link-url");
 let u=((urlEl?urlEl.value:"")||"").trim();
 const label=((labelEl?labelEl.value:"")||"").trim();
 if(!u){toast("リンク先URLを入力してください");return}
 if(/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(u))u="mailto:"+u;
 else if(!/^https?:\/\//i.test(u))u="https://"+u;
 ui.mmLinkOpen=false;
 const b=mmRichEl();
 if(b){mmHistSnapshot();mmRestoreSelection(b);
  if(!mmExec("insertHTML",'<a href="'+esc(u)+'" target="_blank" rel="noopener">'+esc(label||u)+"</a>"))
   mmExec("insertText",label?label+"（"+u+"）":u);
 }
 mmSyncFormOnly();mmMarkUnsaved(); /* 再描画で入れたリンクが消えないよう先に同期する（保存は完了で） */
 render();
 const b2=document.getElementById("mm-body");if(b2)b2.focus();
}
/* 69: お気に入りの付け外しで📌ピン留めも★重要度も変えない */
function mmToggleFav(id){
 const n=byId(data.notes,id);if(!n)return;
 n.fav=!mmFav(n);n.updatedAt=Date.now();save();
 toast(n.fav?"♥ お気に入りに追加しました":"♥ お気に入りから外しました");render();
}
function mmDelete(id){
 if(mmTapGuard("delete:"+id))return;
 const _dn=byId(data.notes,id);
 if(!cfm("メモ「"+((_dn&&_dn.title)||"無題のメモ")+"」をゴミ箱へ移しますか？\nまだ完全削除ではありません。ゴミ箱から戻せます。",()=>mmDelete(id)))return;
 const n=byId(data.notes,id);if(!n)return;n.deletedAt=new Date().toISOString();n.updatedAt=Date.now();
 mmDraftClear(id);
 ui.mmEdit=null;save();toast("ゴミ箱へ移しました（戻せます）");render();
}
function mmRestore(id){if(mmTapGuard("restore:"+id))return;const n=byId(data.notes,id);if(!n)return;n.deletedAt=null;if(n.folderId&&(!folderExists(n.folderId)||inTrashFolder(n.folderId)))n.folderId="";n.updatedAt=Date.now();save();toast("ゴミ箱から戻しました");render()}
function mmPurge(id){
 if(mmTapGuard("purge:"+id))return;
 const _pn=byId(data.notes,id);
 if(!cfm("メモ「"+((_pn&&_pn.title)||"無題のメモ")+"」を完全に削除しますか？\nゴミ箱からも消え、戻せません。",()=>mmPurge(id)))return;
 data.notes=data.notes.filter(y=>y.id!==id);if(ui.mmTrashView===id)ui.mmTrashView="";save();toast("完全に削除しました（戻せません）");render();
}
