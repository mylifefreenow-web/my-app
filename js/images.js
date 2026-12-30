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
function folderPath(id){return folderChain(id).map(f=>f.name).join(" / ")}
/* ---------- 書式付き本文（サニタイズ） ---------- */
function memoEscText(s){
 return String(s).replace(/&(?!(amp|lt|gt|quot|#39|nbsp);)/g,"&amp;").replace(/</g,"&lt;");
}
function sanitizeHTML(html){
 const allowed={b:1,strong:1,i:1,em:1,u:1,s:1,strike:1,del:1,h1:1,h2:1,h3:1,p:1,div:1,br:1,hr:1,ul:1,ol:1,li:1,blockquote:1,a:1,span:1,font:1,img:1};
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
  if(tag==="hr"){out+="<hr>";continue}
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
   const bg=(m[3].match(/background(?:-color)?\s*:\s*(#[0-9a-fA-F]{3,8}|[a-zA-Z]+)/)||[])[1];
   const col=(m[3].match(/(?:^|[;"\s])color\s*[:=]\s*"?\s*(#[0-9a-fA-F]{3,8}|[a-zA-Z]+)/)||[])[1];
   const st=[col?"color:"+col:"",bg?"background-color:"+bg:""].filter(Boolean).join(";");
   if(st)attrs=' style="'+st+'"';
  }
  if(tag==="div"||tag==="p"||tag==="h1"||tag==="h2"||tag==="h3"||tag==="blockquote"||tag==="li"){
   const al=(m[3].match(/text-align\s*:\s*(left|center|right|justify)/)||[])[1]||(m[3].match(/align\s*=\s*"?(left|center|right|justify)/)||[])[1];
   if(al)attrs=' style="text-align:'+al+'"';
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
  +' ontouchstart="rowSwipeStart(event)" ontouchmove="rowSwipeMove(event)" ontouchend="rowSwipeEnd(event,'+jsArg("memo")+','+jsArg(item.id)+','+jsArg(kind)+')" ontouchcancel="rowSwipeCancel(event)"'
  +' oncontextmenu="event.preventDefault();openMemoMenu('+jsArg(kind)+','+jsArg(item.id)+')">';
 if(isF)h+='<span class="draghandle" title="ドラッグで並び替え" onpointerdown="folderDragStart(event,'+jsArg(item.id)+')" onclick="event.preventDefault();event.stopPropagation()">☰</span>';
 else if(opts.drag)h+='<span class="draghandle" title="ドラッグで並び替え" onpointerdown="noteDragStart(event,'+jsArg(item.id)+')" onclick="event.preventDefault();event.stopPropagation()">☰</span>';
 const kindIcon=isF?"📁":(item.kind==="list"?"📋":"📝");
 const kindLabel=isF?"フォルダ":(item.kind==="list"?"リスト":"メモ");
 h+='<span class="mm-chev" aria-hidden="true">'+(isF?"›":"")+'</span>'
  +'<span class="mm-ico '+(isF?"is-folder":item.kind==="list"?"is-list":"is-note")+'" role="img" aria-label="'+kindLabel+'" title="'+kindLabel+'">'+kindIcon+'</span>';
 if(item.color)h+=mmDotHTML(item.color);
 h+='<span class="mm-main"><span class="mm-name">'+esc(badges+name)+"</span>"
  +(meta?'<span class="mm-meta">'+esc(meta)+"</span>":"")+"</span>";
 const imp=isF?(item.stars||0):noteImportance(item);
 if(imp)h+='<span class="mm-stars">'+"★".repeat(imp)+"</span>";
 if(!isF&&normalizeUrl(item.url))h+='<a class="btn mm-menu-btn link-center" aria-label="URLを開く" title="URLを開く" href="'+esc(normalizeUrl(item.url))+'" target="_blank" rel="noopener" onclick="event.stopPropagation()">URL</a>';
 h+='<button type="button" class="btn mm-menu-btn" aria-label="メニュー" onclick="event.stopPropagation();openMemoMenu('+jsArg(kind)+','+jsArg(item.id)+')">…</button></div></div>';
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
 if(!cur){go("home");return}
 ui.noteFolderId=cur.parentId||"";
 render();window.scrollTo(0,0);
}
function setMemoSort(mode){memoSettings().sortMode=mode;save();render()}
function hlRowHTML(entry){
 const it=entry.item,isF=entry.kind==="folder";
 const title=isF?it.name:(it.title||"無題");
 const stars=isF?(it.stars||0):noteImportance(it);
 return '<div class="hl-row"><div class="hl-main"><div class="hl-title">'+(isF?"📁 フォルダ：":"📝 ")+esc(title)+'</div>'
  +'<div class="hl-sub">'+(isF?"フォルダ":"メモ")+'重要度'+stars+'</div></div>'
  +'<button class="btn hl-btn" onclick="ui.hlDetailItem={kind:\''+entry.kind+'\',id:\''+it.id+'\'};render()">詳細を見る</button></div>';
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
function masterFields(kind,item){
 const fields=[{id:"name",label:"名前",value:item?item.name:"",placeholder:"名前を入力してください"}];
 if(kind==="foods"){
  fields.push({id:"kcal",label:"カロリー（kcal）",value:item?item.kcal:"100",type:"text",inputmode:"decimal"});
  fields.push({id:"unit",label:"単位（例：1個）",value:item?(item.unit||"1個"):"1個"});
  fields.push({id:"group",label:"グループ",type:"select",value:item?(item.group||"食べ物"):"食べ物",options:[["食べ物","食べ物"],["飲み物","飲み物"],["その他","その他"]]});
 }
 if(kind==="exTypes"){
  if(!item)fields.push({id:"kind",label:"種類",type:"select",value:"cardio",options:[["cardio","有酸素"],["strength","筋トレ"]]});
  fields.push({id:"met",label:"メッツ（運動の強さ）",value:item?item.met:"3",type:"text",inputmode:"decimal"});
  fields.push({id:"part",label:"部位（筋トレの時）",value:item?(item.part||""):""});
 }
 if(kind==="schedCats"){
  fields.push({id:"countdown",label:"カウントダウンに表示",type:"select",value:item&&item.countdown?"yes":"no",options:[["yes","表示する"],["no","表示しない"]]});
 }
 return fields;
}
function addMaster(kind){
 openTextPrompt({title:"項目を追加",submitLabel:"追加する",fields:masterFields(kind,null)},vals=>{
  if(!vals){render();return}
  const name=(vals.name||"").trim();if(!name){warnToast("名前を入力してください");render();return}
  const base={id:uid(),name,icon:kind==="expenseCats"&&name==="タバコ"?"🚬":"⭐",color:"#3d9dbd",archived:false};
  if(kind==="foods")Object.assign(base,{kcal:Number(vals.kcal)||0,unit:vals.unit||"1個",group:vals.group||"食べ物"});
  if(kind==="exTypes")Object.assign(base,{kind:vals.kind==="strength"?"strength":"cardio",met:Number(vals.met)||3,part:vals.kind==="strength"?(vals.part||""):""});
  if(kind==="schedCats")base.countdown=vals.countdown==="yes";
  if(kind==="mealSets")base.items=[];
  masterArray(kind).push(base);save();render();
 });
}
function editMaster(kind,id){
 const item=byId(masterArray(kind),id);if(!item)return;
 openTextPrompt({title:"項目を編集",fields:masterFields(kind,item)},vals=>{
  if(!vals){render();return}
  const name=(vals.name||"").trim();if(!name){warnToast("名前を入力してください");render();return}
  item.name=name;
  if(kind==="expenseCats"&&name==="タバコ"&&["","⭐","⭐️","★","☆"].includes(String(item.icon||"").trim()))item.icon="🚬";
  if(kind==="foods"){item.kcal=Number(vals.kcal)||item.kcal;item.unit=vals.unit||item.unit;item.group=vals.group||item.group||"食べ物"}
  if(kind==="exTypes"){item.met=Number(vals.met)||item.met;if(item.kind==="strength")item.part=vals.part||item.part}
  if(kind==="schedCats")item.countdown=vals.countdown==="yes";
  save();render();
 });
}
function toggleArchive(kind,id){const i=byId(masterArray(kind),id);
 if(kind==="accounts"&&!i.archived&&alive(data.transactions).some(t=>t.accountId===id||t.toAccountId===id)){warnToast("記録が残っている口座はアーカイブできません");return}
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
hint:"家賃・電気代などの毎月の引き落としは、お金ページの「引き落とし日」に「引き落とし 電気代 27日 5000円」と書いて登録できます。あと何日かと引き落としできるかが見られます。",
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
const MANUAL_SECTIONS=[
["ホーム","2列タイルの画面です。タイルをタップすると、その下に詳細が大きく開きます。上の方に今の天気と気温（設定のプロフィールで県・市を入れると出ます）があり、「1時間ごとの天気を見る」で時刻・天気・降水・気温・風の横スクロール表が開きます。タイルはかんたん入力への記録、いつもの記録、今日の進み具合（今日のバランスと週の振り返りもこの中）、次の予定、残高、体重です。朝は「朝の確認リスト」も出ます。保存に失敗すると画面の上に警告が出ます。"],
["予定","今日・明日・1週間・今月・来月のタブで予定を見られます。下の＋で追加し、予定タップで編集シートが開きます。繰り返しや「祭日は表示しない」も設定できます。病院・注射・更新などはカウントダウンで1年先まで見られます。完了にするとバッジが消えます。"],
["食事","下の＋をタップして朝・昼・夜・間食を選ぶと、下からその食事だけの入力シートが開きます。記録をタップすると編集シートが開きます。セット（作業所B弁当など）や食品タップでカロリーを入れられ、食事写真は現在付けられません。品名とカロリーの文章を貼ってまとめて記録もできます。お金の記録はお金の買い物カートやレシート読み取りでどうぞ。"],
["運動","下の＋を押すと有酸素・筋トレを選ぶシートが開き、選ぶとそれぞれ専用の入力シートが開きます。記録をタップすると編集シートが開きます。時間や重量を入れると消費カロリーがその場で分かります。水（水分）の記録もこのページにあります。"],
["お金","残高・今月の収支・食費予算・月末の見通しが見られます。赤い＋で下からシートが開き、まず種類（収入・支出・振替。最初は何も選ばれていません）を選ぶと金額・カテゴリ・口座の入力が出て記録でき、記録をタップすると編集シートが開きます。金額は入力欄に入れます。PayPay・PASMO・スーパーのチャージ（業務スーパー・エコスは現金のみ）、買い物カート（買うものを先に入れておいて、買ったら支出として登録する欄。店→品名・個数・金額→カテゴリ→確認の順に進み、決定で計上）、レシート読み取り（撮影すると品名・カテゴリ・値段・支払い方法を読み取ります）、引き落とし日、タバコ・自販機の集計、予算タブ（使えるお金・食費の月予算・生活保護の内訳）、返済タブ、貯金（目安入力）タブ、データタブ（今月の収支・カテゴリ別・月末の見通し・記録・固定費・集計）（項目ごとの現在の金額・毎月の目安、1年後などの見込み、目標額、＋1,000円、更新日順・金額順。個人の目安で家計簿・残高には反映されません）、固定費の提案もあります。残高が足りない記録は、間違い防止のため登録できません。PayPayが足りないときは、不足分を銀行口座からチャージして支払う一括記録もできます。"],
["メモ・Todo","下のメニューの「メモ・Todo」から開き、上部の切り替えでメモ・リスト・Todoを行き来できます。最後に開いていた側が次も開きます。メモ画面はフォルダとメモだけ、リスト（チェックリスト）はリスト画面に集まります。ピン留め、★の重要度、タグ、ロック、アーカイブ、ゴミ箱があります。入力すると自動で保存されます。メモに期限を付けるとTodoリストにも出て、完了も連動します。★4つ以上の重要なフォルダとメモはメモ画面の上、重要なリストはリスト画面の上の「重要」にすぐ見える形で出ます。"],
["Todo","「メモ・Todo」の上部の切り替えで開く、やることの一覧です。期限を入れると期限切れ・今日まで・明日までが分かり、★で重要度も付けられます。フォルダで分けることもできます。リストの名前変更や削除は、リストを選んで「リスト編集」か、「その他」の各リストの「編集」からできます。期限を付けたメモも「メモ」の印つきでここに出ます。"],
["連絡帳","連絡先をフォルダの中に作ります。名前・電話・メモで検索でき、「電話」ボタンで電話をかけられます。連絡先をタップすると、下から編集シートが開きます。フォルダの名前変更や削除は、フォルダの「編集」からできます。"],
["設定","プロフィール（県・市は天気に使います）、初期残高、カテゴリや食品の管理、文字の大きさ、取説、記録の書き出し、実機確認チェックリスト、アイコンは1つだけ（別アイコンを作らない案内）、ChatGPT相談、このアプリについて、アップデート記録、エラーの記録、バックアップと復元、ゴミ箱があります。記録はこの端末の中だけにあるので、月に1回くらいのバックアップが安心です。"]
];
