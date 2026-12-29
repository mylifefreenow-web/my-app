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
function memoLegacyHTML(){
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
   +'<button class="btn mm-menu-btn" aria-label="削除" onclick="listDeleteItem('+i+')"'+(locked?" disabled":"")+'>✕</button></div>').join("")
   :emptyHTML("項目はまだありません。");
  h+='<div class="btns u-mt10" ><button class="btn" onclick="listUncheckAll()"'+(locked?" disabled":"")+'>すべて外す</button>'
   +'<button class="btn" onclick="listDeleteChecked()"'+(locked?" disabled":"")+'>チェック済みを削除</button></div>';
 }else{
  h+='<div class="mm-rtbar">'
   +'<button type="button" class="mm-rt-btn weight-800" onclick="document.getElementById(\'memo-img-file\').click()"'+(locked?" disabled":"")+'>画像を追加</button>'
   +'<button type="button" class="mm-rt-btn" onclick="memoFormat(\'bold\')"'+(locked?" disabled":"")+'><b>B</b></button>'
   +'<button type="button" class="mm-rt-btn" onclick="memoFormat(\'italic\')"'+(locked?" disabled":"")+'><i>I</i></button>'
   +'<button type="button" class="mm-rt-btn" onclick="memoFormat(\'underline\')"'+(locked?" disabled":"")+'><u>U</u></button>'
   +'<button type="button" class="mm-rt-btn" onclick="memoFormat(\'strikeThrough\')"'+(locked?" disabled":"")+'><s>S</s></button>'
   +'<input type="color" value="#000000" title="文字色" onchange="memoFormat(\'foreColor\',this.value)"'+(locked?" disabled":"")+">"
   +'<select title="見出し" onchange="memoFormat(\'formatBlock\',this.value);this.value=\'p\'"'+(locked?" disabled":"")+'>'
   +'<option value="p">本文</option><option value="h1">見出し1</option><option value="h2">見出し2</option><option value="h3">見出し3</option></select>'
   +'<button type="button" class="mm-rt-btn" onclick="memoFormat(\'insertUnorderedList\')"'+(locked?" disabled":"")+'>箇条書き</button>'
   +'<button type="button" class="mm-rt-btn" onclick="memoFormat(\'insertOrderedList\')"'+(locked?" disabled":"")+'>番号</button>'
   +'<button type="button" class="mm-rt-btn" onclick="memoFormat(\'formatBlock\',\'blockquote\')"'+(locked?" disabled":"")+'>引用</button>'
   +'<button type="button" class="mm-rt-btn" onclick="memoLink()"'+(locked?" disabled":"")+'>リンク</button>'
   +'<button type="button" class="mm-rt-btn" onclick="memoFormat(\'unlink\')"'+(locked?" disabled":"")+'>解除</button>'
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

/* ===== メモ帳：パスワード画面と同じ見た目・中身（v795移行） =====
   データは既存 data.notes / data.folders をそのまま使う（消さない）。
   メモ入力／フォルダ9個＋中フォルダ／タグ・お気に入り／ゴミ箱。マスター不要。
   リスト画面（tab=list）と旧編集画面は memoLegacyHTML に残す。 */
const MEMO_VAULT_FOLDERS=[["日常","☀️","#FF9500"],["仕事","💼","#007AFF"],["買い物","🛍","#FF2D55"],["お金","💴","#2E9E5B"],["健康","🏥","#FF3B30"],["趣味","🎬","#AF52DE"],["家族","🏠","#30B0C7"],["大事","⭐","#FFCC00"],["その他","🔖","#A2845E"]];
function mmEnsureFolders(){
 const has=data.folders.some(f=>folderScope(f)==="memo"&&!f.deletedAt);
 if(has||data._memoVaultSeeded)return;
 MEMO_VAULT_FOLDERS.forEach((a,i)=>{
  if(!data.folders.some(f=>folderScope(f)==="memo"&&f.name===a[0]&&!(f.parentId||"")))
   data.folders.push({id:uid(),name:a[0],parentId:"",scope:"memo",deletedAt:null,stars:0,archived:false,locked:false,tags:[],color:"",sortOrder:i,updatedAt:Date.now()});
 });
 data._memoVaultSeeded=true;save();
}
function mmIcon(name){
 const a=MEMO_VAULT_FOLDERS.find(x=>x[0]===name)||["","📁","#8E8E93"];
 return '<span class="vault-cat-icon" style="background:'+a[2]+'">'+a[1]+'</span>';
}
function mmFav(n){return !!(n&&(n.pinned||(n.stars||0)>=4))}
function mmNotes(){return data.notes.filter(n=>n.kind!=="list"&&!n.archived&&!inTrashFolder(n.folderId)&&!inArchFolder(n.folderId))}
function mmTabNow(){return ["overview","fav","all","folder","tag","trash"].includes(ui.mmTab)?ui.mmTab:"overview"}
function mmSetTab(t){ui.mmTab=t;ui.mmFav=false;ui.mmTrash=false;if(t!=="overview")ui.noteFolderId="";render();window.scrollTo(0,0)}
function mmNavHTML(){
 const t=mmTabNow();
 const b=(key,icon,label)=>'<button type="button" class="vault-nav-btn'+(t===key?" on":"")+'" onclick="mmSetTab(\''+key+'\')"><span>'+icon+'</span>'+label+'</button>';
 return '<div class="vault-nav mm2-nav">'+b("overview","🏠","概要")+b("fav","☆","お気に入り")+b("all","📋","すべてのメモ")+'</div>';
}
function mmDateLabel(ts){
 if(!ts)return "";
 const d=new Date(ts),now=new Date(),pad=x=>String(x).padStart(2,"0");
 const hm=pad(d.getHours())+":"+pad(d.getMinutes());
 return d.toDateString()===now.toDateString()?hm:(d.getMonth()+1)+"/"+d.getDate()+" "+hm;
}
function mmSwipeWrap(kind,id,inner){
 const key="memo:"+kind+":"+id;
 return '<div class="swipe-wrap mm2-swipe"><div class="swipe-actions">'
  +'<button type="button" class="swipe-act red" aria-label="この'+(kind==="folder"?"フォルダ":"メモ")+'を削除" onclick="event.stopPropagation();ui._swipeOpenKey=null;trashMemoItem(\''+kind+'\',\''+id+'\')">削除</button></div>'
  +'<div class="mm2-row swipe-front'+(ui._swipeOpenKey===key?" swipe-open":"")+'" ontouchstart="rowSwipeStart(event)" ontouchmove="rowSwipeMove(event)" ontouchend="rowSwipeEnd(event,\'memo\',\''+id+'\',\''+kind+'\')" ontouchcancel="rowSwipeCancel()">'
  +inner+'</div></div>';
}
function mmRowHTML(x,showPath){
 const f=x.folderId?byId(data.folders,x.folderId):null;
 const sub=[(x.body||"").replace(/\s+/g," ").slice(0,60),showPath&&f?folderPath(x.folderId):"",(x.tags||[]).map(t=>"#"+t).join(" ")].filter(Boolean).join(" ・");
 return mmSwipeWrap("note",x.id,'<button type="button" class="mm2-main" onclick="if(ui._swipeOpenKey){ui._swipeOpenKey=null;render();return}mmEdit(\''+x.id+'\')">'+mmIcon(f?f.name:"")
  +'<span class="mm2-text"><b>'+esc(x.title||"無題のメモ")+(mmFav(x)?" ☆":"")+'</b>'
  +(sub?'<small>'+esc(sub)+'</small>':"")
  +'<small class="mm2-date">'+esc(mmDateLabel(x.updatedAt))+'</small></span></button>'
  +'<button type="button" class="vault-link mm2-more" aria-label="メモのメニュー" onclick="openMemoMenu(\'note\',\''+x.id+'\')">…</button>');
}
function mmFolderRowHTML(f){
 const n=mmNotes().filter(x=>!x.deletedAt&&(x.folderId||"")===f.id).length;
 const sub=folderChildren(f.id,"memo").length;
 return mmSwipeWrap("folder",f.id,'<button type="button" class="mm2-main" onclick="if(ui._swipeOpenKey){ui._swipeOpenKey=null;render();return}mmOpenFolder(\''+f.id+'\')">'+mmIcon(f.name)
  +'<span class="mm2-text"><b>'+esc(f.name)+'</b><small>'+n+'件'+(sub?"・中フォルダ"+sub:"")+'</small></span><span class="mm2-chev">›</span></button>'
  +'<button type="button" class="vault-link mm2-more" aria-label="フォルダのメニュー" onclick="openMemoMenu(\'folder\',\''+f.id+'\')">…</button>');
}
function mmSectionHTML(title,rows,empty){
 return '<h3 class="mm2-sec">'+esc(title)+'</h3><div class="mm2-card">'
  +(rows||'<p class="muted mm2-empty">'+esc(empty||"まだありません。")+'</p>')+'</div>';
}
function mmCreateRowHTML(){
 return '<div class="mm2-create-row">'
  +'<button type="button" class="btn add-row-btn mm2-create" onclick="mmNew()">＋ メモを作成</button>'
  +'<button type="button" class="btn add-row-btn mm2-create-folder" onclick="mmAddFolder()">＋ フォルダを作成</button></div>';
}
function mmHeadHTML(title,count){
 const trashN=mmNotes().filter(x=>x.deletedAt).length;
 return '<div class="vault-head"><h2 class="h2">'+esc(title)+' <small class="muted">'+count+'件</small></h2></div>'
  +'<input type="search" class="mm2-search" aria-label="検索" placeholder="検索…" value="'+esc(ui.mmQ||"")+'" oninput="ui.mmQ=this.value;clearTimeout(window._mmq);window._mmq=setTimeout(()=>{render();const e=document.querySelector(\'.mm2-page input[type=search]\');if(e){e.focus();e.setSelectionRange(e.value.length,e.value.length)}},300)">'
  +mmCreateRowHTML()
  +'<div class="vault-filter-row mm2-chips">'
  +'<button type="button" class="vault-filter-chip" onclick="mmSetTab(\'folder\')">📁 フォルダ</button>'
  +'<button type="button" class="vault-filter-chip" onclick="mmSetTab(\'tag\')">🏷 タグ</button>'
  +'<button type="button" class="vault-filter-chip" onclick="mmSetTab(\'trash\')">🗑 ゴミ箱'+(trashN?" "+trashN:"")+'</button></div>';
}
function mmSubHeadHTML(title){
 return '<div class="vault-head"><h2 class="h2">'+esc(title)+'</h2></div>'
  +'<div class="vault-filter-row"><button type="button" class="vault-filter-chip" onclick="mmSetTab(\'overview\')">‹ 戻る</button></div>';
}
function mmFolderListHTML(){
 const rows=aliveFolders("memo").map(f=>mmSwipeWrap("folder",f.id,'<button type="button" class="mm2-main" onclick="if(ui._swipeOpenKey){ui._swipeOpenKey=null;render();return}mmOpenFolder(\''+f.id+'\')">'+mmIcon(f.name)
  +'<span class="mm2-text"><b>'+esc(folderPath(f.id))+'</b><small>'+mmNotes().filter(x=>!x.deletedAt&&(x.folderId||"")===f.id).length+'件</small></span><span class="mm2-chev">›</span></button>'
  +'<button type="button" class="vault-link mm2-more" aria-label="フォルダのメニュー" onclick="openMemoMenu(\'folder\',\''+f.id+'\')">…</button>')).join("");
 return '<div class="card vault-list-card mm-list mm2-page">'+mmSubHeadHTML("フォルダ")+mmCreateRowHTML()
  +mmSectionHTML("フォルダ",rows,"フォルダがありません。")+mmNavHTML()+'</div>'
  +(ui.memoMenu?memoMenuHTML():"")+(ui.memoListMenu?memoListMenuHTML():"");
}
function mmTagListHTML(){
 const counts={};
 mmNotes().filter(x=>!x.deletedAt).forEach(x=>(x.tags||[]).forEach(g=>{if(g)counts[g]=(counts[g]||0)+1}));
 const rows=Object.keys(counts).sort().map(g=>'<div class="mm2-row"><button type="button" class="mm2-main" onclick="ui.mmQ=decodeURIComponent(\''+vaultEnc(g)+'\');mmSetTab(\'all\')">'
  +'<span class="vault-row-icon mm2-tag-icon">🏷</span><span class="mm2-text"><b>'+esc(g)+'</b><small>'+counts[g]+'件</small></span><span class="mm2-chev">›</span></button></div>').join("");
 return '<div class="card vault-list-card mm-list mm2-page">'+mmSubHeadHTML("タグ")
  +mmSectionHTML("タグ",rows,"タグがありません。メモの編集で付けられます。")+mmNavHTML()+'</div>'
  +(ui.memoMenu?memoMenuHTML():"")+(ui.memoListMenu?memoListMenuHTML():"");
}
function mmTrashHTML(){
 const trash=mmNotes().filter(x=>x.deletedAt).sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0));
 const rows=trash.map(x=>'<div class="mm2-row"><span class="mm2-main mm2-static">'+mmIcon("")
  +'<span class="mm2-text"><b>'+esc(x.title||"無題のメモ")+'</b><small>'+esc((x.body||"").replace(/\s+/g," ").slice(0,60))+'</small></span></span>'
  +'<button type="button" class="btn mm2-trash-btn" onclick="mmRestore(\''+x.id+'\')">戻す</button>'
  +'<button type="button" class="btn mm2-trash-btn" onclick="mmPurge(\''+x.id+'\')">完全削除</button></div>').join("");
 return '<div class="card vault-list-card mm-list mm2-page">'+mmSubHeadHTML("ゴミ箱")
  +mmSectionHTML("ゴミ箱",rows,"ゴミ箱は空です。")
  +'<p class="muted">ゴミ箱の項目は自動では消えません。</p>'+mmNavHTML()+'</div>'
  +(ui.memoMenu?memoMenuHTML():"")+(ui.memoListMenu?memoListMenuHTML():"");
}
function memoHTML(){
 if(tab==="list"||tab==="todo")return memoLegacyHTML();
 if(ui.memoView==="edit"||ui.memoView==="settings"||ui.memoView==="archive")return memoLegacyHTML();
 if(ui.memoView==="trash"){ui.memoView=null;ui.mmTab="trash"}
 if(ui.mmFav){ui.mmTab="fav";ui.mmFav=false}
 if(ui.mmTrash){ui.mmTab="trash";ui.mmTrash=false}
 mmEnsureFolders();
 if(ui.mmEdit)return mmEditHTML();
 const t=mmTabNow();
 if(t==="folder")return mmFolderListHTML();
 if(t==="tag")return mmTagListHTML();
 if(t==="trash")return mmTrashHTML();
 const curId=t==="overview"&&validFolderId(ui.noteFolderId,"memo")?ui.noteFolderId:"";
 if(ui.noteFolderId&&!curId&&t==="overview")ui.noteFolderId="";
 const cur=curId?byId(data.folders,curId):null;
 const q=(ui.mmQ||"").trim().toLowerCase();
 const alive=mmNotes().filter(x=>!x.deletedAt);
 const byUpd=(a,b)=>(b.updatedAt||0)-(a.updatedAt||0);
 let h='<div class="card vault-list-card mm-list mm2-page">';
 if(q){
  const hits=alive.filter(x=>[x.title,x.body,...(x.tags||[]),x.folderId?folderPath(x.folderId):""].join(" ").toLowerCase().includes(q)).sort(byUpd);
  h+=mmHeadHTML("検索",hits.length)
   +mmSectionHTML("検索結果",hits.map(x=>mmRowHTML(x,true)).join(""),"見つかりませんでした。");
 }else if(t==="fav"){
  const favs=alive.filter(mmFav).sort(byUpd);
  h+=mmHeadHTML("お気に入り",favs.length)
   +mmSectionHTML("重要なメモ",favs.map(x=>mmRowHTML(x,true)).join(""),"お気に入りはまだありません。");
 }else if(t==="all"){
  const all=alive.slice().sort(byUpd);
  h+=mmHeadHTML("すべてのメモ",all.length)
   +mmSectionHTML("すべてのメモ",all.map(x=>mmRowHTML(x,true)).join(""),"まだメモがありません。");
 }else if(cur){
  const kids=folderChildren(curId,"memo");
  const notes=alive.filter(x=>(x.folderId||"")===curId).sort(byUpd);
  h+=mmHeadHTML(cur.name,notes.length)
   +'<div class="vault-filter-row"><button type="button" class="vault-filter-chip" onclick="mmBack()">‹ 戻る</button><span class="vault-filter-chip">'+esc(folderPath(curId))+'</span></div>'
   +mmSectionHTML("フォルダとメモ",kids.map(mmFolderRowHTML).join("")+notes.map(x=>mmRowHTML(x,false)).join(""),"まだ何もありません。");
 }else{
  const pinned=alive.filter(x=>x.pinned).sort(byUpd);
  const kids=folderChildren("","memo");
  const root=alive.filter(x=>!(x.folderId||"")).sort(byUpd);
  h+=mmHeadHTML("メモ帳",alive.length);
  if(pinned.length)h+=mmSectionHTML("ピン留め",pinned.map(x=>mmRowHTML(x,true)).join(""));
  h+=mmSectionHTML("フォルダとメモ",kids.map(mmFolderRowHTML).join("")+root.map(x=>mmRowHTML(x,false)).join(""),"まだ何もありません。作成ボタンから書けます。");
 }
 return h+mmNavHTML()+'</div>'+(ui.memoMenu?memoMenuHTML():"")+(ui.memoListMenu?memoListMenuHTML():"");
}
function mmOpenFolder(id){if(!validFolderId(id,"memo"))return;ui.noteFolderId=id;ui.mmTab="overview";ui.mmFav=false;ui.mmTrash=false;ui.mmQ="";render();window.scrollTo(0,0)}
function mmBack(){const cur=byId(data.folders,ui.noteFolderId);ui.noteFolderId=cur?(cur.parentId||""):"";render();window.scrollTo(0,0)}
function mmAddFolder(){
 const name=prompt((ui.noteFolderId?"中フォルダ":"フォルダ")+"の名前");
 if(!name||!name.trim())return;
 data.folders.push({id:uid(),name:name.trim(),parentId:ui.noteFolderId||"",scope:"memo",deletedAt:null,stars:0,archived:false,locked:false,tags:[],color:"",sortOrder:data.folders.length,updatedAt:Date.now()});
 save();toast("作成しました");render();
}
function mmDraftGet(){
 const d=data.drafts&&data.drafts.mmEdit2;
 return d&&d.form&&typeof d.form==="object"?d.form:null;
}
function mmDraftSet(form){
 if(!data.drafts||typeof data.drafts!=="object"||Array.isArray(data.drafts))data.drafts={};
 data.drafts.mmEdit2={form:JSON.parse(JSON.stringify(form)),savedAt:new Date().toISOString()};
}
function mmDraftClear(){
 if(data.drafts&&data.drafts.mmEdit2){delete data.drafts.mmEdit2;save()}
 ui.mmDraftRestored=false;
}
function mmEditHTML(){
 const x=ui.mmEdit;
 const opts='<option value="">なし</option>'+aliveFolders("memo").map(f=>'<option value="'+f.id+'"'+((x.folderId||"")===f.id?" selected":"")+'>'+esc(folderPath(f.id))+'</option>').join("");
 return '<div class="card vault-edit mm2-edit">'
  +'<div class="vault-edit-head"><button type="button" class="vault-x" aria-label="閉じる" onclick="mmCloseEdit()">✕ 閉じる</button>'
  +'<span class="vault-cat-pill">'+mmIcon("")+'<b>メモ</b></span>'
  +'<button type="button" class="vault-save-top" onclick="mmSave()">保存</button></div>'
  +(ui.mmDraftRestored?'<div class="draftbanner"><span class="grow">入力途中の下書きを復元しました。続きから入力できます</span><button type="button" class="btn" onclick="mmDraftClear();render()">下書きを消す</button></div>':"")
  +'<label class="vault-name"><span>タイトル</span><input id="mm2-title" placeholder="無題のメモ" value="'+esc(x.title||"")+'" oninput="mmAutosave()"></label>'
  +'<div class="vault-form-card"><label class="vault-field"><span>本文</span><textarea id="mm-body" class="mm2-body" rows="10" placeholder="メモを書く（自動保存）" oninput="mmAutosave()">'+esc(x.body||"")+'</textarea></label></div>'
  +'<p class="mm2-savestate" id="mm2-savestate" aria-live="polite">'+esc(ui.mmSaveState||"自動保存：入力すると保存します")+'</p>'
  +'<p class="vault-sec">分類</p><div class="vault-form-card">'
  +'<label class="vault-field"><span>フォルダ</span><select id="mm-folder" onchange="mmAutosave()">'+opts+'</select></label>'
  +'<label class="vault-field"><span>タグ</span><input id="mm-tags" placeholder="カンマ区切り" value="'+esc((x.tags||[]).join(","))+'" oninput="mmAutosave()"></label>'
  +'<label class="vault-row"><span class="grow">☆ お気に入り（重要）</span><input type="checkbox" id="mm-fav"'+(mmFav(x)?" checked":"")+' onchange="mmAutosave()"></label>'
  +'<label class="vault-row"><span class="grow">📌 ピン留め（概要に出す）</span><input type="checkbox" id="mm-pin"'+(x.pinned?" checked":"")+' onchange="mmAutosave()"></label>'
  +'</div>'
  +'<button type="button" class="btn primary full vault-add" onclick="mmSave()">保存する</button>'
  +(x.id?'<button type="button" class="vault-trash-btn" onclick="mmDelete(\''+x.id+'\')">🗑 ゴミ箱に移動</button>':"")
  +'</div>';
}
function mmNew(){
 const dr=mmDraftGet();
 if(dr&&!dr.id&&(String(dr.title||"").trim()||String(dr.body||"").trim())){
  ui.mmEdit=JSON.parse(JSON.stringify(dr));ui.mmDraftRestored=true;
 }else{
  ui.mmEdit={title:"",body:"",folderId:ui.noteFolderId||"",tags:[],pinned:false,stars:0};
  ui.mmDraftRestored=false;
 }
 ui.mmSaveState="自動保存：入力すると保存します";
 ui._focusId="mm2-title";render();
}
function mmEdit(id){
 const n=byId(data.notes,id);if(!n)return;
 const dr=mmDraftGet();
 if(dr&&dr.id===id){ui.mmEdit=JSON.parse(JSON.stringify(dr));ui.mmDraftRestored=true}
 else{ui.mmEdit=JSON.parse(JSON.stringify(n));ui.mmDraftRestored=false}
 ui.mmSaveState="自動保存：入力すると保存します";
 render();
}
function mmReadForm(){
 const t=document.getElementById("mm2-title"),b=document.getElementById("mm-body");
 if(!t||!b||!ui.mmEdit)return null;
 const fav=document.getElementById("mm-fav").checked;
 const pin=document.getElementById("mm-pin").checked;
 return {id:ui.mmEdit.id||"",title:t.value.trim(),body:b.value,
  folderId:document.getElementById("mm-folder").value,
  tags:document.getElementById("mm-tags").value.split(/[,\s、]+/).map(s=>s.trim().replace(/^#/,"")).filter(Boolean),
  pinned:pin,stars:fav?5:((ui.mmEdit.stars||0)>=4?0:(ui.mmEdit.stars||0))};
}
function mmFlush(){
 const f=mmReadForm();if(!f)return false;
 if(!f.title&&!f.body.trim()){
  if(!f.id){mmDraftClear();return false}
 }
 const vals={title:f.title||"無題のメモ",body:f.body,html:esc(f.body).replace(/\n/g,"<br>"),
  folderId:f.folderId,tags:f.tags,pinned:f.pinned,stars:f.stars,updatedAt:Date.now()};
 let n=f.id?byId(data.notes,f.id):null;
 if(n)Object.assign(n,vals);
 else{
  n={id:uid(),kind:"note",items:[],url:"",archived:false,locked:false,color:"",catId:"",fromTpl:false,sortOrder:data.notes.length,deletedAt:null,due:"",dueTime:"",todoDone:false,...vals};
  data.notes.push(n);
 }
 ui.mmEdit={...ui.mmEdit,...vals,id:n.id};
 mmDraftSet({...f,id:n.id,title:vals.title});
 const ok=save();
 ui.mmSaveState=ok===false?"⚠️ 保存できていません":"✓ 自動保存済み";
 const el=document.getElementById("mm2-savestate");
 if(el)el.textContent=ui.mmSaveState;
 return ok!==false;
}
function mmAutosave(){
 clearTimeout(window._mmAuto);
 const el=document.getElementById("mm2-savestate");
 if(el)el.textContent="保存中…";
 window._mmAuto=setTimeout(()=>{mmFlush()},500);
}
function mmCloseEdit(){
 clearTimeout(window._mmAuto);
 mmFlush();
 const x=ui.mmEdit;
 if(x&&x.id)mmDraftClear();
 ui.mmEdit=null;ui.mmDraftRestored=false;render();
}
function mmSave(){
 clearTimeout(window._mmAuto);
 const f=mmReadForm();
 if(f&&!f.title&&!f.body.trim()&&!f.id){toast("空のメモは保存しません");ui.mmEdit=null;mmDraftClear();render();return}
 mmFlush();mmDraftClear();
 ui.mmEdit=null;ui.mmDraftRestored=false;toast("保存完了");render();
}
function mmToggleFav(id){const n=byId(data.notes,id);if(!n)return;const f=!mmFav(n);n.pinned=f;n.stars=f?5:0;n.updatedAt=Date.now();save();render()}
function mmDelete(id){
 if(!cfm("メモを削除\nゴミ箱に移動します。復元できます。",()=>mmDelete(id)))return;
 const n=byId(data.notes,id);if(!n)return;n.deletedAt=new Date().toISOString();n.updatedAt=Date.now();
 mmDraftClear();
 ui.mmEdit=null;save();toast("削除しました");render();
}
function mmRestore(id){const n=byId(data.notes,id);if(!n)return;n.deletedAt=null;n.updatedAt=Date.now();save();toast("戻しました");render()}
function mmPurge(id){
 if(!cfm("完全に削除しますか？\n戻せません。",()=>mmPurge(id)))return;
 data.notes=data.notes.filter(y=>y.id!==id);save();toast("完全に削除しました");render();
}
