function toggleArchiveMemo(kind,id){
 const item=memoItem(kind,id);if(!item)return;
 if(!item.archived&&!cfm("非表示にしますか？",()=>toggleArchiveMemo(kind,id)))return;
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
  if(mmFolderDepth(targetId)+mmFolderSubtreeHeight(id)>MM_MAX_FOLDER_DEPTH){toast(mmFolderDepthMessage());return}
  item.parentId=targetId||"";
 }else{item.folderId=targetId||"";if(typeof ui!=="undefined"&&ui.mmEdit&&ui.mmEdit.id===id)ui.mmEdit.folderId=targetId||""}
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
 /* 68: フォルダ削除時は中のメモ・中フォルダがどうなるか先に知らせる */
 let trashMsg=memoTrashLabel(kind,item)+"をゴミ箱へ移しますか？\nまだ完全削除ではありません。ゴミ箱から戻せます。";
 if(kind==="folder"){
  const ids=new Set([id]);let changed=true;
  while(changed){changed=false;
   for(const f of data.folders)if(!ids.has(f.id)&&ids.has(f.parentId)&&!f.deletedAt){ids.add(f.id);changed=true}}
  const innerNotes=data.notes.filter(n=>!n.deletedAt&&ids.has(n.folderId)).length;
  trashMsg="フォルダ「"+item.name+"」をゴミ箱へ移しますか？\n"
   +"中のメモ合計"+innerNotes+"件・中フォルダ"+(ids.size-1)+"個も一緒に見えなくなりますが、消えません。\n"
   +"ゴミ箱からこのフォルダを戻すと、中身も一緒に見えるようになります。";
 }
 if(!cfm(trashMsg,()=>trashMemoItem(kind,id)))return;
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
 save();toast("ゴミ箱から戻しました");render();
}
function purgeMemoItem(kind,id,skipConfirm){
 if(!skipConfirm){
  const arr={folder:data.folders,note:data.notes,todo:data.todos,contact:data.contacts}[kind];
  const item=arr?byId(arr,id):null;
  if(!cfm(memoTrashLabel(kind,item)+"を完全に削除しますか？"+(kind==="folder"?"\n中身も一緒に完全に削除されます。":"")+"\nゴミ箱からも消え、戻せません。",()=>purgeMemoItem(kind,id,skipConfirm)))return;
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
 if(!cfm("ゴミ箱の中身 "+n+"件を全部完全に削除しますか？\nゴミ箱からも消え、戻せません。",()=>emptyMemoTrash()))return;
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
   +'<div class="mm-row swipe-front'+(ui._swipeOpenKey===swipeKey?" swipe-open":"")+'" ontouchstart="rowSwipeStart(event)" ontouchmove="rowSwipeMove(event)" ontouchend="rowSwipeEnd(event,\'mtrash\',\''+kind+":"+item.id+'\')" ontouchcancel="rowSwipeCancel(event)"><input type="checkbox" class="trash-check" aria-label="選ぶ" '+(trashSelData()[selKey]?"checked":"")+' onchange="toggleTrashSel(\''+selKey+'\',this.checked)"><span class="mm-name">'+esc(name)+"</span>"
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
   +'<button class="btn mm-menu-btn" onclick="openMemoMenu(\'folder\',\''+f.id+'\')">⋯</button></div>';
 for(const n of notes)
  h+='<div class="mm-row" onclick="openNote(\''+n.id+'\')"><span class="mm-name">'+esc(n.title||"無題のメモ")+"</span>"
   +'<button class="btn" onclick="event.stopPropagation();toggleArchiveMemo(\'note\',\''+n.id+'\')">解除</button>'
   +'<button class="btn mm-menu-btn" onclick="event.stopPropagation();openMemoMenu(\'note\',\''+n.id+'\')">⋯</button></div>';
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
   +(c.color?'<span class="mm-dot" style="background:'+esc(c.color)+'"></span> ':"")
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
    +'<button type="button" class="btn mm-menu-btn" aria-label="メニュー" onclick="event.stopPropagation();openFolderEdit(\''+f.id+'\')">…</button></div>';
  }
  return h+'</div>';
 }
 let h='<div class="foldergrid">';
 for(const f of kids){
  const ids=folderDescIds(f.id),count=allTodoItems().filter(t=>!t.done&&ids.has(t.folderId)).length;
  h+='<div class="foldercard-wrap"><button type="button" class="foldercard" style="--c:'+esc(f.color||"#d3ae4e")+'" onclick="'+openFn+"('"+f.id+'\')">'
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
 +'<div class="mm-row contact-row swipe-front'+(ui._swipeOpenKey===swipeKey?" swipe-open":"")+'"'+lpAttrs("contact",c.id)+' onclick="if(ui._swipeOpenKey){ui._swipeOpenKey=null;render();return}openContactDetail(\''+c.id+'\')" ontouchstart="rowSwipeStart(event)" ontouchmove="rowSwipeMove(event)" ontouchend="rowSwipeEnd(event,\'contact\',\''+c.id+'\')" ontouchcancel="rowSwipeCancel(event)">'
  +'<span class="mm-chev" aria-hidden="true"></span><span class="mm-ico" role="img" aria-label="連絡先" title="連絡先">📇</span>'
  +(c.color?'<span class="mm-dot" style="background:'+esc(c.color)+'"></span>':"")
  +'<span class="mm-main"><span class="mm-name">'+esc((c.locked?"［ロック中］":"")+(c.name||"名前なし"))+'</span><span class="mm-meta">'+esc(meta)+'</span></span>'
  +((c.stars||0)?'<span class="mm-stars">'+"★".repeat(c.stars)+"</span>":"")
  +(c.phone?'<a class="btn mm-menu-btn link-center" aria-label="電話する" title="電話する" onclick="event.stopPropagation()" href="tel:'+esc(c.phone.replace(/[^0-9+]/g,""))+'">電話</a>':"")
  +'<button type="button" class="btn mm-menu-btn" aria-label="メニュー" onclick="event.stopPropagation();ui.lpMenu={kind:\'contact\',id:\''+c.id+'\'};render()">…</button></div></div>';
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
  +ensureContactCats().map(c=>'<button type="button" class="btn catbtn mealcard" onclick="pickContactCategory(\''+c.id+'\')"><b>＋'+esc(c.name)+'</b></button>').join("")
  +'<button type="button" class="btn catbtn mealcard chip-orange" onclick="pickContactAdd(\'folder\')"><b>＋フォルダ</b></button>'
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
