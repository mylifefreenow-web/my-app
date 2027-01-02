/* v853: インラインstyle共通化（見た目・色・値は従来どおり。生成箇所の重複を集約） */
function mmDotHTML(color){return '<span class="mm-dot" style="background:'+esc(color)+'"></span>'}
function mmColorDotHTML(c,onclick){return '<button type="button" class="mm2-color-dot" aria-label="色'+(c||"なし")+'" style="background:'+(c||"transparent")+'" onclick="'+onclick+'">'+(c?"":"なし")+'</button>'}
function progressBarHTML(pct,cls,bg,tag){tag=tag||"div";return '<'+tag+' class="'+cls+'"><i style="--p:'+pct+'%'+(bg?';background:'+bg:"")+'"></i></'+tag+'>'}
function schedCheckHTML(done,color,label,onclick){return '<button type="button" class="schedcheck'+(done?" done":"")+'" style="--checkc:'+color+'" aria-label="'+label+'" onclick="'+onclick+'">'+(done?"✓":"")+'</button>'}
function vaultRowIconHTML(color,icon){return '<span class="vault-row-icon" style="background:'+color+'">'+icon+'</span>'}
function vaultColorDotHTML(c,on,onclick){return '<button type="button" class="vault-color-dot'+(on?" on":"")+'" style="background:'+c+'" onclick="'+onclick+'"></button>'}
function homeAppIcoHTML(id,badge){return '<span class="home-app-ico" style="background:'+(IOS_ICON_COLORS[id]||"#8E8E93")+'">'+iosSVG(id,34)+(badge||"")+'</span>'}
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
/* v919 工程1: 本体保存の入口を1本化。空・破損・形式不明・未来スキーマは正式データへ上書きせず保留にする */
function saveRecordTotal(d){if(!d||typeof d!=="object"||Array.isArray(d))return 0;let n=0;for(const k of["schedules","meals","exLogs","transactions","weights","notes","contacts","folders","debits"])if(Array.isArray(d[k]))n+=d[k].length;if(d.water&&typeof d.water==="object")n+=Object.keys(d.water).length;return n}
function saveTextHash(text){let h1=0x811c9dc5,h2=0x01000193;const s=String(text||"");for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);h1=Math.imul(h1^c,0x01000193)>>>0;h2=Math.imul(h2+c,0x85ebca6b)>>>0}return ("00000000"+h1.toString(16)).slice(-8)+("00000000"+h2.toString(16)).slice(-8)}
/* v924 工程4異常検知: 件数急減・保存元不明は通常保存を止めて正常データを保護する（復元・監査写し・起動照合は除く） */
function saveAnomalyReason(candidate,existing,opts){
 opts=opts||{};
 if(window.__AUDIT_STORAGE_BLOCK||window.__SAVE_GUARD_ALLOW_ONCE||opts.reconcile)return "";
 const src=candidate&&candidate._saveMeta&&candidate._saveMeta.source;
 if(src!==undefined&&src!==""&&["通常","復元","監査","自動処理"].indexOf(src)<0)return "保存元が不明な書き込みのため、保存を保留しました。今の記録はそのままです";
 if(existing&&typeof existing==="object"&&!Array.isArray(existing)){
  const before=saveRecordTotal(existing),after=saveRecordTotal(candidate);
  if(before>=10&&after<before/2)return "記録件数が大幅に減る保存（"+before+"件→"+after+"件）のため、保存異常として保留しました。今の記録はそのままです。意図した削除なら、バックアップを取ってから少しずつ消してください";
 }
 return "";
}
function saveVersionTuple(v){const m=String(v||"").match(/v(\d+)\.(\d+)\.(\d+)/);return m?[Number(m[1]),Number(m[2]),Number(m[3])]:null}
function saveGuardReason(candidate,existing,opts){
 opts=opts||{};
 if(!candidate||typeof candidate!=="object"||Array.isArray(candidate))return "記録の形が正しくないため、保存を保留しました";
 for(const k of["schedules","meals","exLogs","transactions","weights","notes","contacts","folders","debits"])if(candidate[k]!==undefined&&!Array.isArray(candidate[k]))return "記録の一部（"+k+"）の形が正しくないため、保存を保留しました";
 for(const k of["water","profile","settings","display"])if(candidate[k]!==undefined&&(!candidate[k]||typeof candidate[k]!=="object"||Array.isArray(candidate[k])))return "記録の一部（"+k+"）の形が正しくないため、保存を保留しました";
 if(candidate.schemaVersion!==undefined&&(!Number.isFinite(Number(candidate.schemaVersion))||Number(candidate.schemaVersion)<0))return "記録の形式番号が正しくないため、保存を保留しました";
 if(candidate._saveSeq!==undefined&&(!Number.isFinite(Number(candidate._saveSeq))||Number(candidate._saveSeq)<0))return "記録の世代番号が正しくないため、保存を保留しました";
 if(candidate._saveMeta!==undefined&&(!candidate._saveMeta||typeof candidate._saveMeta!=="object"||Array.isArray(candidate._saveMeta)))return "記録の保存情報の形が正しくないため、保存を保留しました";
 if(candidate.__auditTest&&candidate.__auditTest.mark==="__mylife_audit_test__"&&!window.__AUDIT_STORAGE_BLOCK)return "監査用データ（識別印付き）のため、本物の記録へ保存を保留しました";
 /* v922 工程4: 古いタブ・古い版は新しい世代を上書きできない（監査写し・検証済み復元・起動時照合は除く） */
 if(existing&&typeof existing==="object"&&!Array.isArray(existing)&&!window.__SAVE_GUARD_ALLOW_ONCE&&!window.__AUDIT_STORAGE_BLOCK&&!opts.reconcile){
  const cs=Number(candidate._saveSeq),es=Number(existing._saveSeq);
  if(Number.isFinite(cs)&&Number.isFinite(es)&&es>0&&cs<=es&&!(opts.allowSameSeq&&cs===es))return "新しい記録が別の画面で保存されているため、この画面からの保存を停止しました。画面を更新してください";
  const cv=saveVersionTuple(candidate._saveMeta&&candidate._saveMeta.appVersion),ev=saveVersionTuple(existing._saveMeta&&existing._saveMeta.appVersion);
  if(cv&&ev&&(cv[0]<ev[0]||(cv[0]===ev[0]&&(cv[1]<ev[1]||(cv[1]===ev[1]&&cv[2]<ev[2])))))return "新しい版で保存された記録のため、この画面からの保存を停止しました。画面を更新してください";
 }
 const anomaly=saveAnomalyReason(candidate,existing,opts);if(anomaly)return anomaly;
 if(Number(candidate.schemaVersion)>DATA_SCHEMA_VERSION)return "新しい形式の記録のため、この版では保存を保留しました";
 if(existing&&typeof existing==="object"&&!Array.isArray(existing)&&saveRecordTotal(existing)>0&&saveRecordTotal(candidate)===0&&!window.__SAVE_GUARD_ALLOW_ONCE&&!window.__AUDIT_STORAGE_BLOCK)return "空の記録で今の記録を上書きしないため、保存を保留しました"; /* v925: 監査の写し内だけは空seed保存を許可（本物は遮断済み。他の監査免除と揃える） */
 return "";
}
/* v921 工程3: 二段階保存。一時保存へ書き、読み戻し検証が成功した場合だけ正式データへ反映する。失敗時は直前の正常データを維持する */
function writeMainStorage(text,opts){
 let candidate=null,existing=null,existingRaw=null;
 try{candidate=JSON.parse(text)}catch(e){throw new Error("保存内容が途中で切れているため、保存を保留しました")}
 try{existingRaw=localStorage.getItem(KEY);existing=existingRaw?JSON.parse(existingRaw):null}catch(e){existing=null}
 const reason=saveGuardReason(candidate,existing,opts);
 if(reason)throw new Error(reason);
 const tmpKey=KEY+"-save-tmp";
 try{
  localStorage.setItem(tmpKey,text);
  const tmpText=localStorage.getItem(tmpKey);
  if(tmpText!==text)throw new Error("一時保存の読み戻しが一致しないため、保存を保留しました");
  let readBack=null;try{readBack=JSON.parse(tmpText)}catch(e){throw new Error("一時保存が途中で切れているため、保存を保留しました")}
  const reason2=saveGuardReason(readBack,existing,opts);
  if(reason2)throw new Error(reason2);
  if(saveRecordTotal(readBack)!==saveRecordTotal(candidate)||Number(readBack.schemaVersion||0)!==Number(candidate.schemaVersion||0)||Number(readBack._saveSeq||0)!==Number(candidate._saveSeq||0))throw new Error("読み戻しの件数・世代が一致しないため、保存を保留しました");
 }catch(e){try{localStorage.removeItem(tmpKey)}catch(_){}throw e}
 try{
  localStorage.setItem(KEY,text);
  /* v924 工程2保存後再読み込み検証: 件数・世代・ハッシュが一致しない保存は成功扱いにしない */
  const verifyText=localStorage.getItem(KEY);
  let verifyObj=null;try{verifyObj=JSON.parse(verifyText)}catch(e){}
  const verifyOk=verifyText===text&&!!verifyObj&&saveRecordTotal(verifyObj)===saveRecordTotal(candidate)&&Number(verifyObj._saveSeq||0)===Number(candidate._saveSeq||0)&&saveTextHash(verifyText)===saveTextHash(text);
  window.__LAST_SAVE_VERIFY={ok:verifyOk,at:new Date().toISOString(),count:saveRecordTotal(candidate),seq:Number(candidate._saveSeq||0),hash:saveTextHash(text),source:(candidate._saveMeta&&candidate._saveMeta.source)||""};
  if(!verifyOk)throw new Error("保存後の読み戻し検証（件数・世代・照合番号）が一致しないため、保存を成功扱いにしませんでした");
 }catch(e){
  try{if(existingRaw===null)localStorage.removeItem(KEY);else localStorage.setItem(KEY,existingRaw)}catch(_){}
  try{localStorage.removeItem(tmpKey)}catch(_){}
  throw e;
 }
 try{localStorage.removeItem(tmpKey)}catch(_){}
 lastPersistedText=text;
 return true;
}
function save(){
 try{scheduleLinkBalances()}catch(e){}
 if(!window.__IDB_READY){window.__PENDING_SAVE=true;if(!window.__BOOT_LOCAL_VALID)return true; /* v893: 起動時の控えが無い/壊れている時はIDBの本物を確認するまで書かない（seedで上書きしない）。入力はメモリに保持し、initFromIDBで合流して保存する */}
 if(window.__LOAD_FAILED){try{warnToast("記録の読み込みに失敗したため、保存を止めています。設定のバックアップと復元から復元してください。")}catch(e){}return false}
 const __saveSource=window.__SAVE_SOURCE||(window.__SAVE_GUARD_ALLOW_ONCE?"復元":window.__AUDIT_STORAGE_BLOCK?"監査":"通常");
 if(window.__AUTO_PROCESS_BUSY>0&&__saveSource==="通常"&&!window.__AUDIT_STORAGE_BLOCK){try{warnToast("自動処理中のため、保存を保留しました。少し待ってからもう一度保存してください")}catch(e){}return false} /* v922 工程4: 自動処理中は通常保存を受け付けない（入力は画面に残す） */
 try{
  if(!Number.isFinite(Number(data.schemaVersion)))data.schemaVersion=DATA_SCHEMA_VERSION;
  data._savedAt=Date.now();data._saveSeq=(Number(data._saveSeq)||0)+1;
  data._saveMeta={seq:data._saveSeq,appVersion:APP_VERSION,source:__saveSource,at:data._savedAt,count:saveRecordTotal(data)}; /* v922 工程4: 世代・版・保存元・日時・件数を記録 */
  const text=JSON.stringify(data);
  writeMainStorage(text);
  try{Promise.resolve(dualSaveToIDB(text)).catch(e=>{window.__IDB_SAVE_FAILED=true;if(e&&e.__idbLogged)return;try{logAppError("二重保存","IndexedDBへの保存に失敗しました（端末内の控えは保存済み）："+((e&&e.message)||e))}catch(_){}})}catch(e){window.__IDB_SAVE_FAILED=true} /* v870: IDB失敗を握りつぶさない */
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
   try{warnToast(SAVE_FAIL_TEXT+"\nもう一度入力し直してください。成功した表示は出していません。\nまず設定の「バックアップと復元」でバックアップをコピーして残してください。容量不足の場合は古い食事写真の削除なども試してください。")}catch(_){}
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
 if(st.kind==="sched"){
  const sc=byId(data.schedules,st.id);
  if(sc){sc.doneDates=(sc.doneDates||[]).filter(d=>d!==st.date);syncScheduleNotify(sc)}
 }
 save();render();toast("元に戻しました");
}
function toast(msg,opts){
 if(__auditSuppressDialogs>0){__auditDialogSeen.push("toast:"+String(msg));return}
 /* 保存失敗中は成功メッセージを出さず、警告に差し替える */
 if(saveFailed&&!(opts&&opts.force)
  &&/しました|できました|完了|終わった|達成|記録済み|保存済み|登録済み|おやすみなさい/.test(String(msg))){
  showSaveFailureToast();return;
 }
 if(celebrateTimer)clearTimeout(celebrateTimer);$("toast").innerHTML='<div class="toast">'+(/しました|できました|完了|記録済み|保存済み|登録済み/.test(String(msg))?"✓ ":"")+esc(msg)+"</div>";const done=/しました|できました|完了|終わった|達成|記録済み|保存済み|登録済み/.test(String(msg));celebrateTimer=setTimeout(()=>$("toast").innerHTML="",opts&&Number.isFinite(opts.ms)?opts.ms:String(msg).startsWith("配置 ")?500:done?1000:2600)}
/* v874: alert廃止。警告は長め・改行ありで表示する */
function warnToast(msg){
 if(__auditSuppressDialogs>0){__auditDialogSeen.push("warnToast:"+String(msg));return}
 const el=$("toast");if(!el)return;
 if(celebrateTimer)clearTimeout(celebrateTimer);
 el.innerHTML='<div class="toast toast-warn" role="alert">'+esc(msg).replace(/\n/g,"<br>")+"</div>";
 celebrateTimer=setTimeout(()=>{el.innerHTML=""},6000);
}
/* v885: 入力用prompt／confirmをアプリ内シートへ。複数項目を1枚で入力できる。
   cb(values) 値オブジェクト／キャンセルはcb(null)。監査中はDOMが無くても
   ui.textPrompt.fields の値で submitTextPrompt() が確定できる（判定材料）。 */
let __textPromptCb=null;
function openTextPrompt(opts,cb){
 const fields=(opts.fields||[]).map(f=>({id:f.id,label:f.label||"",value:f.value==null?"":String(f.value),type:f.type||"text",options:f.options||null,placeholder:f.placeholder||"",inputmode:f.inputmode||""}));
 ui.textPrompt={title:opts.title||"入力",submitLabel:opts.submitLabel||"保存する",fields};
 __textPromptCb=typeof cb==="function"?cb:null;
 if(fields.length)ui._focusId="tp-"+fields[0].id;
 render();
}
function textPromptSheetHTML(){
 const p=ui.textPrompt;if(!p)return "";
 let inner=p.fields.map(f=>{
  const id="tp-"+f.id;
  if(f.type==="select"){
   return '<label class="field"><span>'+esc(f.label)+'</span><select id="'+id+'">'
    +(f.options||[]).map(o=>'<option value="'+esc(o[0])+'"'+(String(o[0])===f.value?" selected":"")+'>'+esc(o[1])+'</option>').join("")
    +'</select></label>';
  }
  if(f.type==="textarea"){
   return '<label class="field"><span>'+esc(f.label)+'</span><textarea id="'+id+'" placeholder="'+esc(f.placeholder)+'">'+esc(f.value)+'</textarea></label>';
  }
  return '<label class="field"><span>'+esc(f.label)+'</span><input type="'+esc(f.type)+'" id="'+id+'" value="'+esc(f.value)+'" placeholder="'+esc(f.placeholder)+'"'
   +(f.inputmode?' inputmode="'+esc(f.inputmode)+'"':"")
   +' onkeydown="if(event.key===\'Enter\')submitTextPrompt()"></label>';
 }).join("");
 inner+='<div class="btns"><button type="button" class="btn" onclick="submitTextPrompt()">'+esc(p.submitLabel)+'</button>'
  +'<button type="button" class="btn" onclick="cancelTextPrompt()">キャンセル</button></div>';
 return editSheetHTML(p.title,"cancelTextPrompt()",inner,null,"text-prompt-sheet");
}
function submitTextPrompt(){
 const p=ui.textPrompt;if(!p)return;
 const values={};
 for(const f of p.fields){const el=$("tp-"+f.id);values[f.id]=el?el.value:f.value}
 const cb=__textPromptCb;ui.textPrompt=null;__textPromptCb=null;
 if(cb)cb(values);else render();
}
function cancelTextPrompt(){
 const cb=__textPromptCb;ui.textPrompt=null;__textPromptCb=null;
 if(cb)cb(null);else render();
}
/* v4.0.0: 登録完了の小さなご褒美表示（記録の一言＋星。取り消しボタン付きも可） */
function celebrate(msg,opts){
 if(__auditSuppressDialogs>0){__auditDialogSeen.push("celebrate:"+String(msg));return}
 opts=opts||{};
 /* 保存失敗中はお祝い（成功表示）を出さず、警告に差し替える */
 if(saveFailed){showSaveFailureToast();return}
 $("toast").innerHTML='<div class="celebrate" role="status">'
  +'<span class="saved-mark">✓</span> 保存しました'
  +(opts.undo?'<button type="button" class="btn u-flexnone"  onclick="undoQuick()">取り消す</button>':"")
  +"</div>";
 if(celebrateTimer)clearTimeout(celebrateTimer);
 celebrateTimer=setTimeout(()=>{$("toast").innerHTML="";if(typeof ui!=="undefined")ui.lastQuick=null},opts.undo?3000:800);
}
function undoDeleteToast(items){
 if(__auditSuppressDialogs>0){__auditDialogSeen.push("undoDeleteToast");return}
 if(saveFailed||!items||!items.length)return;
 ui.lastDeleted=items;
 $("toast").innerHTML='<div class="toast undo-toast" role="status" aria-live="polite"><span>ゴミ箱へ移しました（戻せます）</span><button type="button" class="toast-undo" onclick="undoDelete()">取り消す</button></div>';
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
function rowSwipeWidth(el){const w=el&&el.dataset?Number(el.dataset.swipeW):0;return w>0?w:SWIPE_W}
/* v840: 共通スワイプ行。ドラッグ中も行の幅を縮め、テキストは省略表示で縮む。
   右端の件数・›・ゴミ箱アイコンは行と一緒に左へ寄り、アクションと重ならない */
function rowSwipeApply(el,offset){
 if(!el)return;
 const o=Math.min(0,offset||0);
 el.style.transform="";
 el.style.width=o?"calc(100% + "+o+"px)":"";
 el.style.marginRight=o?(-o)+"px":"";
 const act=el.parentElement&&el.parentElement.querySelector(".swipe-actions");
 if(act){const w=rowSwipeWidth(el),p=Math.min(1,Math.max(0,-o/w));act.style.visibility=p>0?"visible":"hidden";act.style.opacity=p;act.style.transform="translateX("+(24*(1-p))+"px) scale("+(.92+.08*p)+")"}
}
function rowSwipeReset(el,open){
 if(!el)return;
 el.style.transition="";el.style.transform="";el.style.width="";el.style.marginRight="";
 el.classList.toggle("swipe-open",!!open);
 const act=el.parentElement&&el.parentElement.querySelector(".swipe-actions");
 if(act){act.style.visibility="";act.style.opacity="";act.style.transform=""}
}
function rowSwipeCloseOthers(el){
 document.querySelectorAll(".swipe-front.swipe-open").forEach(other=>{if(other!==el)rowSwipeReset(other,false)});
 if(el&&!el.classList.contains("swipe-open"))ui._swipeOpenKey=null;
}
function rowSwipeStart(ev){const t=ev.touches&&ev.touches[0];if(t){rowSwipeCloseOthers(ev.currentTarget);rowSwipeStartPos={x:t.clientX,y:t.clientY,at:Date.now(),el:ev.currentTarget,base:ev.currentTarget&&ev.currentTarget.classList.contains("swipe-open")?-rowSwipeWidth(ev.currentTarget):0}}}
function rowSwipeMove(ev){
 const st=rowSwipeStartPos,t=ev.touches&&ev.touches[0];if(!st||!t||!st.el)return;
 const dx=t.clientX-st.x,dy=t.clientY-st.y;
 if(Math.abs(dy)>12&&Math.abs(dy)>Math.abs(dx)){/* 縦スクロール優先：元の位置へ戻す */
  st.el.style.transition="";rowSwipeApply(st.el,st.base||0);return}
 if(Math.abs(dx)>4&&Math.abs(dx)>Math.abs(dy)){
  const sel=window.getSelection&&window.getSelection();if(sel&&sel.rangeCount)sel.removeAllRanges();
  st.el.style.transition="none";
  const w=rowSwipeWidth(st.el);
  const raw=(st.base||0)+dx;
  const resisted=raw<-w?-w+(raw+w)*.35:raw>0?0:raw;
  rowSwipeApply(st.el,resisted);
 }
}
/* 78: スワイプ途中で止まっても、直後のタップで誤って開かないようにする */
/* v812: 左スワイプ削除をマウスでも（ブラウザ確認でドラッグが編集を開いていた） */
function rowSwipePointerDown(ev){if(ev.pointerType==="touch")return;/* v813: 押した瞬間に掴むとクリック先がボタンから行へ移り行クリックが不発になる。横に動いてから掴む */rowSwipeCloseOthers(ev.currentTarget);rowSwipeStartPos={x:ev.clientX,y:ev.clientY,at:Date.now(),el:ev.currentTarget,base:ev.currentTarget&&ev.currentTarget.classList.contains("swipe-open")?-rowSwipeWidth(ev.currentTarget):0,pointer:true,pointerId:ev.pointerId,captured:false}}
function rowSwipePointerMove(ev){if(ev.pointerType==="touch"||!rowSwipeStartPos||!rowSwipeStartPos.pointer)return;const st=rowSwipeStartPos,dx=ev.clientX-st.x,dy=ev.clientY-st.y;if(!st.captured&&Math.abs(dx)>12&&Math.abs(dx)>Math.abs(dy)){st.captured=true;try{st.el.setPointerCapture(ev.pointerId)}catch(e){}}if(st.captured){ev.preventDefault();const sel=window.getSelection&&window.getSelection();if(sel&&sel.rangeCount)sel.removeAllRanges();rowSwipeMove({touches:[{clientX:ev.clientX,clientY:ev.clientY}]})}}
function rowSwipePointerUp(ev,kind,id,date){if(ev.pointerType==="touch"||!rowSwipeStartPos||!rowSwipeStartPos.pointer)return;rowSwipeEnd({changedTouches:[{clientX:ev.clientX,clientY:ev.clientY}],preventDefault:()=>ev.preventDefault()},kind,id,date)}
function rowSwipeCancel(ev){
 const st=rowSwipeStartPos;rowSwipeStartPos=null;
 if(st){
  const t=ev&&ev.changedTouches&&ev.changedTouches[0];
  const moved=t?Math.abs(t.clientX-st.x):Math.abs((st.base||0));
  if(moved>10||(st.el&&st.el.style.width))ui._rowSwipeAt=Date.now();
  /* キャンセル時は元の位置（開いていたら開いたまま／閉じていたら閉じたまま）へ戻る */
  if(st.el){rowSwipeReset(st.el,!!st.base);if(moved>10)setTimeout(()=>{if(st.el.isConnected)render()},300)}
 }
}
function rowSwipeEnd(ev,kind,id,date){
 const st=rowSwipeStartPos;rowSwipeStartPos=null;
 const t=ev.changedTouches&&ev.changedTouches[0];if(!st||!t)return;
 const dx=t.clientX-st.x,dy=t.clientY-st.y;
 const vel=dx/Math.max(1,Date.now()-st.at);
 if(Math.abs(dx)<=10&&Math.abs(dy)<=10){if(st.el)rowSwipeReset(st.el,!!st.base);return}
 const sel2=window.getSelection&&window.getSelection();if(sel2&&sel2.rangeCount)sel2.removeAllRanges();
 ui._rowSwipeAt=Date.now();
 if(!window.__swipeClickGuard){window.__swipeClickGuard=true;document.addEventListener("click",e=>{if(ui._rowSwipeAt&&Date.now()-ui._rowSwipeAt<700){e.preventDefault();e.stopPropagation()}},true)}
 if(ev.preventDefault)ev.preventDefault();
 /* v849: ゆっくり引いても、最終位置が40px以上左なら開いたまま。時間で閉じない */
 const finalOffset=(st.base||0)+dx;
 const willOpen=Math.abs(dy)<60&&(finalOffset<=-40||(dx<0&&vel<-.35&&finalOffset<=-16));
 if(!willOpen){ui._swipeOpenKey=null;if(st.el){rowSwipeReset(st.el,false);setTimeout(()=>{if(st.el.isConnected)render()},300)}return}
 const key=kind==="sched"?"sched:"+id+":"+date:kind==="memo"?"memo:"+date+":"+id:kind+":"+id;
 ui._swipeOpenKey=key;ui._swipeOpenedAt=Date.now();
 if(st.el){rowSwipeReset(st.el,true);setTimeout(()=>{if(st.el.isConnected)render()},300)}
}
/* v840: スクロールしたら開いたスワイプ行を元の位置へ戻す（再描画せずスクロール位置を保つ） */
if(typeof document!=="undefined"&&!window.__swipeScrollClose){window.__swipeScrollClose=true;document.addEventListener("scroll",()=>{if(rowSwipeStartPos||!ui._swipeOpenKey||Date.now()-(ui._swipeOpenedAt||0)<800)return;ui._swipeOpenKey=null;document.querySelectorAll(".swipe-front.swipe-open").forEach(el=>rowSwipeReset(el,false))},{passive:true,capture:true})}
function trashSelData(){if(!ui.trashSel||typeof ui.trashSel!=="object")ui.trashSel={};return ui.trashSel}
function toggleTrashSel(key,checked){const d=trashSelData();if(checked)d[key]=true;else delete d[key];render()}
function trashSelKeys(scope){return Object.keys(trashSelData()).filter(k=>k.startsWith(scope+":"))}
function trashSelBarHTML(scope,total){
 const n=trashSelKeys(scope).length;
 return '<div class="trash-selbar"><span class="muted u-fw800" >選んだもの '+n+'件</span>'
  +'<button type="button" class="btn" '+(n?"":"disabled")+' onclick="bulkRestoreTrash(\''+scope+'\')">選んだものを戻す</button>'
  +'<button type="button" class="btn" '+(n?"":"disabled")+' onclick="bulkPurgeTrash(\''+scope+'\')">選んだものを完全に削除</button></div>';
}
function trashCollOf(kind){return {folder:"folders",note:"notes",contact:"contacts",sched:"schedules"}[kind]||""}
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
  warnToast("チャージ額は不足分の"+yen(info.shortage)+"以上にしてください。登録を中止しました。");
  if(el)el.focus();
  return null;
 }
 if(info.bankBalance<charge){
  warnToast("銀行口座の残高が足りません。\n銀行口座残高："+yen(info.bankBalance)
   +"\nチャージ額："+yen(charge)+"\n不足金額："+yen(charge-info.bankBalance)
   +"\nチャージ額を減らすか、銀行口座の今の残高を合わせてから記録してください。登録を中止しました。");
  return null;
 }
 return{rec:{type:"transfer",date:date||today(),amount:charge,categoryId:"",accountId:"bank",
  toAccountId:"paypay",memo:"PayPay手動チャージ（不足分）",split:null}};
}
function paypayChargeOptions(info){
 /* 不足分ちょうど／+5,000円／+10,000円の3択（家計簿・記録共通） */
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
  warnToast(err.message+"\n\n先に収入やチャージを記録してから、もう一度やってください。不足解消のために収入は自動で作りません。");
  return false;
 }
 warnToast(err.message);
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

/* v876: 旧画面削除19でLEGACY_SCREENSも削除（連絡帳旧画面は本体ごと削除） */
/* v871: div onclick・記号ボタンへ役割と名前を付ける（16・17）。再描画のたびに呼ぶ */
function enhanceA11y(root){
 try{
  const scope=root||document;
  scope.querySelectorAll("div[onclick]:not(.mm-overlay):not(.drawer-bg):not(.app-sheet-back):not(.photoviewer)").forEach(el=>{if(!el.getAttribute("role"))el.setAttribute("role","button");if(!el.hasAttribute("tabindex"))el.setAttribute("tabindex","0")});
  scope.querySelectorAll("button").forEach(el=>{if(el.getAttribute("aria-label"))return;const t=(el.textContent||"").trim();if(t==="…"||t==="⋯")el.setAttribute("aria-label","詳細メニュー");else if(t==="？"||t==="?")el.setAttribute("aria-label","説明を開く");else if(t==="✕"||t==="×")el.setAttribute("aria-label","閉じる");else if(t==="＋"||t==="+")el.setAttribute("aria-label","追加")});
  if(!window.__a11yKeyBound){window.__a11yKeyBound=true;document.addEventListener("keydown",e=>{const el=e.target;if(el&&el.getAttribute&&el.getAttribute("role")==="button"&&el.tagName!=="BUTTON"&&(e.key==="Enter"||e.key===" ")){e.preventDefault();el.click()}})}
 }catch(e){}
}
/* v932整理候補3・6: 通信の時間切れは共通部品1つに統一（天気・通知・連携・監査取得で共用。既定10秒） */
function fetchWithTimeout(url,opts,ms){const c=(typeof AbortController!=="undefined")?new AbortController():null;const t=c?setTimeout(()=>{try{c.abort()}catch(e){}},ms||10000):null;return fetch(url,Object.assign({},opts||{},c?{signal:c.signal}:{})).finally(()=>{if(t)clearTimeout(t)})} /* v927 */

/* v937 audit3残り移動: 通知・鍵（audit3.jsから無変更で移動） */
const NOTIFY_CATS=[["schedule","予定"],["meal","食事"],["water","水"],["weight","体重"],["exercise","運動"],["money","お金"],["memo","メモ"],["contacts","連絡帳"]];
function notifyPrefs(){if(!data.notify)data.notify={};["schedule","meal","water","weight","exercise","money","memo","contacts"].forEach(k=>{if(data.notify[k]===undefined)data.notify[k]=true});return data.notify}
function setNotifyPref(id,on){notifyPrefs()[id]=!!on;save();render();try{localStorage.removeItem(KEY+"-notify-auto")}catch(e){} /* v005: 切り替えたら済み印を消し、閉じても次回起動で同期し直す */let _sync=null;if(id==="schedule")_sync=syncAllScheduleNotify();if(id==="water")_sync=syncWaterNotify();if(id==="weight"||id==="meal"||id==="exercise"||id==="memo"||id==="contacts")_sync=syncDailyNotify();if(id==="money")_sync=syncMoneyNotify();if(!on)Promise.resolve(_sync).then(()=>cleanupOrphanNotify())} /* v002: OFFにしたら台帳分だけでなく、台帳にない古い予約の2通目以降も裏で削除する。再送・再予約はしない。v005: 掃除は台帳削除の後。掃除待ちでOFF削除が遅れて届くのを防ぐ */
async function syncAllScheduleNotify(){let ok=true;const ids=new Set((data.schedules||[]).map(x=>x.id));for(const x of (data.schedules||[])){if(!x.deletedAt||(x.notifyIds||[]).length||Object.keys(((data.notifySlots||{}).schedule||{})[x.id]||{}).length){if(!await syncScheduleNotify(x))ok=false}}for(const gid of Object.keys(((data.notifySlots||{}).schedule)||{})){if(!ids.has(gid)){if(!await syncNotifySlotsQueued("schedule",gid,[],()=>[],()=>{}))ok=false;if(!Object.keys(data.notifySlots.schedule[gid]||{}).length)delete data.notifySlots.schedule[gid]}}return ok}
function syncNotifySlotsQueued(kind,group,desired,legacyGet,legacySet){return notifyQueuedKind(kind+":"+group,()=>syncNotifySlots(kind,group,desired,legacyGet,legacySet))}
async function requestNotifyPermission(btn){
 if(window._notifyBusy)return;window._notifyBusy=true;
 if(btn){btn.disabled=true;btn.textContent="登録し直しています…"}
 try{
  let _perm="";
  if(window.OneSignal&&OneSignal.Notifications){const _r=await OneSignal.Notifications.requestPermission();_perm=_r===true?"granted":(("Notification" in window)?Notification.permission:"");try{await OneSignal.User.PushSubscription.optIn()}catch(e2){}}
  else if("Notification" in window){_perm=await Notification.requestPermission()}
  if(_perm==="denied"){toast("通知が許可されていません。設定で許可してください");window._notifyBusy=false;render();return}
  let _ok=true; /* v005: 台帳の差分同期（OFF削除・不足分だけ予約）を先にし、台帳にない2通目以降の掃除は後にする */
  if(!await syncAllScheduleNotify())_ok=false;
  if(!await syncWaterNotify())_ok=false;if(!await syncDailyNotify())_ok=false;if(!await syncMoneyNotify())_ok=false;
  if(!await cleanupOrphanNotify())_ok=false;
  toast(_ok?"通知を登録し直しました":"通知を登録し直しました（一部は次回再試行します）");
 }catch(e){toast("通知の許可でエラーになりました")}
 window._notifyBusy=false;render();
}
async function autoNotifyOnLaunch(){
 if(window.__AUDIT_STORAGE_BLOCK)return; /* v904: 監査中は通知予約・保存をしない */
 try{
  if(window._notifyBusy)return;
  if(!("Notification" in window)||Notification.permission!=="granted")return;
  if(!data.notifyKey){try{data.notifyKey=localStorage.getItem(STORAGE_KEYS.notifyKey)||""}catch(e){}}
  if(!data.notifyKey)return;
  if(typeof navigator!=="undefined"&&navigator.onLine===false)return;
  try{if(localStorage.getItem(KEY+"-notify-auto")===today()+"@"+APP_VERSION)return}catch(e){} /* v981: 版が変わったら1回だけ再同期し、OFFの既存予約を消し直す */
  window._notifyBusy=true;
  if(window.OneSignal&&OneSignal.User&&OneSignal.User.PushSubscription){try{await OneSignal.User.PushSubscription.optIn()}catch(e){}}
  let _ok=true; /* v005: 台帳の差分同期を先にし、掃除は後。長い掃除待ちでOFF削除が送信時刻を過ぎるのを防ぐ */
  if(!await syncAllScheduleNotify())_ok=false;
  if(!await syncWaterNotify())_ok=false;if(!await syncDailyNotify())_ok=false;if(!await syncMoneyNotify())_ok=false;
  if(!await cleanupOrphanNotify())_ok=false;
  if(_ok)try{localStorage.setItem(KEY+"-notify-auto",today()+"@"+APP_VERSION)}catch(e){}
 }catch(e){}
 window._notifyBusy=false;
}
setTimeout(autoNotifyOnLaunch,4000);
/* 鍵の保存: 保存済みと違う値（空欄含む）は確認ダイアログでOKした時だけ上書き・消去する。
   キャンセル時はrenderせず、貼った鍵を入力欄に残す。 */
function saveKeyField(inputId,field,lsKey,label,after){
 const el=$(inputId);if(!el)return;
 const next=el.value.trim();let cur=(data[field]||"").trim();
 if(!cur){try{cur=String(localStorage.getItem(lsKey)||"").trim()}catch(e){}} /* v006: 本体側が空でも別保存に鍵があれば、確認なしで上書き・消去しない */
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
 let cur=(data[field]||"").trim();
 if(!cur){try{cur=String(localStorage.getItem(lsKey)||"").trim()}catch(e){}}
 if(!cur){toast("保存済みの鍵はありません");return}
 if(!cfm("保存済みの"+label+"を消しますか？",()=>clearKeyField(field,lsKey,label)))return;
 data[field]="";try{localStorage.removeItem(lsKey)}catch(e){}save();toast("鍵を消しました");render();
}
function saveNotifyKey(){if(!keyEntryRevealed())return;saveKeyField("notify-key","notifyKey",STORAGE_KEYS.notifyKey,"予定の自動通知の鍵",v=>{if(v){syncAllScheduleNotify();syncWaterNotify();syncDailyNotify();syncMoneyNotify()}})}
function clearNotifyKey(){if(!keyEntryRevealed())return;clearKeyField("notifyKey",STORAGE_KEYS.notifyKey,"予定の自動通知の鍵")}
/* v932整理候補6: fetchWithTimeoutは共通部品としてjs/ui.jsへ移動 */
async function osApi(method,path,payload){
 if(!data.notifyKey){try{data.notifyKey=localStorage.getItem(STORAGE_KEYS.notifyKey)||""}catch(e){}}const key=(data.notifyKey||"").trim();if(!key)return null;
 const auth=key.startsWith("Key ")?key:"Key "+key;
 const r=await fetchWithTimeout("https://api.onesignal.com"+path,{method,headers:{"Content-Type":"application/json","Authorization":auth},body:payload?JSON.stringify(payload):undefined},10000); /* v927: 通知通信が返らないと通知キューが詰まり監査6/6で止まる */
 const _body=await r.json().catch(()=>null);
 if(!r.ok)return {_http:r.status,_err:JSON.stringify(_body||"").slice(0,200)}; /* v981: HTTPエラー（キャンセル失敗等）を成功扱いして予約IDを捨てない */
 return _body;
}
/* 通知同期は直列化する。並行実行すると古い予約の削除と新規予約が交錯して二重予約になり、
   予約IDも上書きされて消せなくなるため。 */
let _notifyQueue=Promise.resolve();
function notifyQueued(fn,ms){let _started;const started=new Promise(r=>_started=r);const run=_notifyQueue.then(()=>{_started();return fn()},()=>{_started();return fn()});const guarded=started.then(()=>auditWithTimeout(run,ms||15000,"通知同期"));_notifyQueue=run.catch(()=>{});return guarded} /* v981: 15秒で呼び出し側は諦めても、キュー自体は実処理の完了まで次を始めない（並行同期で予約IDが上書きされ二重予約になるため）。v001: 時間切れはキュー待ちではなく実処理開始から数える（掃除待ちで後続同期が全部失敗扱いになっていた） */
const _notifyKinds={};
function notifyQueuedKind(kind,fn,ms){const cur=_notifyKinds[kind];if(cur){cur.dirty=true;cur.fn=fn;return cur.promise}const state={dirty:false,fn:fn,promise:null};state.promise=(async()=>{let result;try{do{state.dirty=false;try{result=await notifyQueued(()=>state.fn(),ms)}catch(e){result=false}}while(state.dirty)}finally{delete _notifyKinds[kind]}return result})();_notifyKinds[kind]=state;return state.promise} /* v981: 同じ種類の同期が重なったら、実行中にもう1回だけ最新設定でやり直す（連打・連続トグルで予約を積み増さない） */
async function cancelNotifyIds(ids){
 const list=[...(ids||[])],failed=new Array(list.length).fill(null);let i=0;
 const worker=async()=>{while(i<list.length){const idx=i++,id=list[idx];
  try{
   const r=await osApi("DELETE","/notifications/"+id+"?app_id=946d77b9-5ad9-4314-823c-bd677681be8a");
   if(!r)failed[idx]=id; /* 鍵なし等で消せていない分はIDを残す */
   else if(r._http&&r._http!==404&&!(r._http===400&&/already|sent/i.test(r._err||"")))failed[idx]=id; /* v981: 送信済み・存在しない分だけ捨て、それ以外の失敗はIDを残して次回消し直す */
  }catch(e){failed[idx]=id} /* 通信失敗分はIDを残し、次回同期で消し直す */
 }};
 /* v001: 1件ずつ消すと古い重複が何百件もある時に掃除が終わらず、閉じるたび最初から
    やり直しになって届かない分が残っていた。最大8件並行で消す（作成・取消の上限内） */
 await Promise.all(Array.from({length:Math.min(8,list.length)},worker));
 return failed.filter(Boolean);
}
/* v999 通知の重なり修正: 毎日「全部消して全部予約し直す」形をやめ、予約台帳
   (data.notifySlots) との差分だけを同期する。消し失敗時は新規を積まず、
   応答が失われた予約は保存済みidempotency_keyで同じ予約として再試行する。
   宛先はこの端末の購読だけ（All宛てへ落とさない）。 */
const OS_APP_ID="946d77b9-5ad9-4314-823c-bd677681be8a";
function notifyTargetId(){try{return (window.OneSignal&&OneSignal.User&&OneSignal.User.PushSubscription&&OneSignal.User.PushSubscription.id)||""}catch(e){return ""}}
async function waitNotifyTargetId(){for(let i=0;i<20;i++){const id=notifyTargetId();if(id)return id;await new Promise(r=>setTimeout(r,250))}return ""}
function notifyUuid(){try{if(crypto&&crypto.randomUUID)return crypto.randomUUID()}catch(e){}return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g,c=>{const r=Math.random()*16|0;return (c==="x"?r:(r&3|8)).toString(16)})}
function notifySlotStore(kind,group){if(!data.notifySlots)data.notifySlots={};if(!data.notifySlots[kind])data.notifySlots[kind]={};if(!data.notifySlots[kind][group])data.notifySlots[kind][group]={};return data.notifySlots[kind][group]}
function notifyKnownIds(){const ids=new Set();const walk=o=>{if(!o||typeof o!=="object")return;if(o.id&&o.key)ids.add(o.id);for(const v of Object.values(o))walk(v)};walk(data.notifySlots||{});return ids} /* v001: 台帳の1通だけ残し、同じ通知の2通目以降（旧方式の予約含む）は裏で削除する */
/* 台帳にない未来の予約（IDを失った古い予約・OFFの残り）を一覧から消す */
/* v001: 掃除の途中経過（カーソルと消し失敗ID）を別キーに保存し、閉じても
   次回起動で続きから掃除する。最初からやり直すと、取消済み分を毎回
   なぞるだけで古い重複に届かなかった。12時間過ぎた途中経過は捨てて
   最初から掃除し直す。監査中は保存領域に触らない */
function notifySweepLoad(){try{const v=JSON.parse(localStorage.getItem(KEY+"-notify-sweep")||"null");if(v&&v.cursor&&Date.now()-v.at<12*3600e3)return v}catch(e){}return null}
function notifySweepSave(v){try{if(v)localStorage.setItem(KEY+"-notify-sweep",JSON.stringify(v));else localStorage.removeItem(KEY+"-notify-sweep")}catch(e){}}
function cleanupOrphanNotify(){return notifyQueuedKind("orphan-sweep",()=>cleanupOrphanNotifyInner(),240000)}
async function cleanupOrphanNotifyInner(){
 if(window.__AUDIT_STORAGE_BLOCK)return false;
 if(!data.notifyKey){try{data.notifyKey=localStorage.getItem(STORAGE_KEYS.notifyKey)||""}catch(e){}}
 if(!data.notifyKey)return false;
 /* v1000: 一覧はqueued_at降順のため、古い重複予約は新しい予約500件より深い所に
    埋もれて掃除が届かなかった（実機で水通知が9通以上重複）。send_after昇順の
    time_offsetで「これから届く予約」だけを全件たどり、台帳にない分を消す。
    全件たどり切れない・消し切れない時はfalseを返し、起動時同期の済み印を
    付けない（次回起動で再試行する）。v001: 途中経過を保存して続きから
    掃除し、消し失敗があっても先へ進んで失敗IDだけ次回再試行する */
 const known=notifyKnownIds(),now=Date.now(),horizon=now+32*86400e3,nearHorizon=now+48*3600e3;
 const _savedSweep=notifySweepLoad();const state=_savedSweep||{cursor:new Date(now-60000).toISOString(),failed:[],at:now};
 let failedIds=[...(state.failed||[])];
 if(failedIds.length)failedIds=await cancelNotifyIds(failedIds);
 /* v005: 直近48時間は毎回最初から見直す。途中経過カーソルより前の時刻に
    後から残った古い予約（OFF直後の残り等）を、再開掃除が飛ばして
    送信時刻を過ぎるのを防ぐ。遠い分は保存カーソルから続きを掃除する */
 const scan=async(startCursor,until,maxPages)=>{
  let cursor=startCursor,reachedEnd=false;
  for(let page=0;page<maxPages;page++){
   let r=null;try{r=await osApi("GET","/notifications?app_id="+OS_APP_ID+"&limit=50&kind=1&time_offset="+encodeURIComponent(cursor))}catch(e){}
   if(!r||r._http||!Array.isArray(r.notifications))break;
   if(!r.notifications.length){reachedEnd=true;break}
   let beyond=false;const orphans=[];
   for(const n of r.notifications){
    const when=(+n.send_after||0)*1000;
    if(when>until){beyond=true;continue}
    if(!n.id||known.has(n.id)||n.canceled||n.completed_at||when<=now)continue;
    const head=(n.headings&&(n.headings.ja||n.headings.en))||"";
    if(head&&head!=="MY LIFE")continue;
    orphans.push(n.id);
   }
   if(orphans.length)failedIds=[...new Set([...failedIds,...await cancelNotifyIds(orphans)])];
   if(beyond||r.notifications.length<50){reachedEnd=true;break}
   const next=r.next_time_offset;
   if(!next||next===cursor)break;
   cursor=next;
   await new Promise(res=>setTimeout(res,1100)); /* 一覧APIの毎秒上限を避ける */
  }
  return{reachedEnd,cursor};
 };
 const near=await scan(new Date(now-60000).toISOString(),nearHorizon,40);
 let cursor=state.cursor,farReached=false;
 if(near.reachedEnd){
  const far=await scan(_savedSweep?state.cursor:near.cursor,horizon,120); /* 新規掃除は直近の続きから。途中経過がある時だけ保存カーソルから */
  cursor=far.cursor;farReached=far.reachedEnd;
  if(!farReached)notifySweepSave({cursor,failed:failedIds,at:state.at});
 }else notifySweepSave({cursor:state.cursor,failed:failedIds,at:state.at});
 const complete=near.reachedEnd&&farReached&&!failedIds.length;
 if(complete){notifySweepSave(null);
  /* 全件掃除できた時だけ、応答待ちの予約は新しい鍵で出し直す。
   掃除し切れていない時に鍵を変えると、残った予約と二重になるため変えない */
  const walk=o=>{if(!o||typeof o!=="object")return;if(o.key&&!o.id)o.key=notifyUuid();for(const v of Object.values(o))walk(v)};
  walk(data.notifySlots||{});save();
 }else if(near.reachedEnd&&farReached)notifySweepSave({cursor,failed:failedIds,at:state.at});
 return complete;
}
/* v001: 同じ枠の通知は同じcollapse指定で出し、万一二重に予約されても
   端末側で1通に置き換わるようにする（台帳・宛先の形は変えない） */
function notifyCollapseId(kind,group,key){let h1=0x811c9dc5,h2=0x9e3779b9;const str=kind+"|"+group+"|"+key;for(let i=0;i<str.length;i++){const c=str.charCodeAt(i);h1=Math.imul(h1^c,0x01000193)>>>0;h2=Math.imul(h2+c,0x85ebca6b)>>>0}return "ml-"+h1.toString(16).padStart(8,"0")+h2.toString(16).padStart(8,"0")}
async function syncNotifySlots(kind,group,desired,legacyGet,legacySet){
 if(!data.notifyKey){try{data.notifyKey=localStorage.getItem(STORAGE_KEYS.notifyKey)||""}catch(e){}}
 if(!data.notifyKey)return false;
 const slots=notifySlotStore(kind,group);
 const legacy=legacyGet()||[];let legacyFailed=false;
 if(legacy.length){const failed=await cancelNotifyIds(legacy);legacySet(failed);save();legacyFailed=failed.length>0} /* v005: 旧予約が消せなくても台帳分の削除は止めない（OFFが届いてしまうため）。新規は積まない */
 const want=new Map();for(const d of desired)if(!want.has(d.key))want.set(d.key,d);
 let blocked=false;
 for(const [key,slot] of Object.entries(slots)){
  const d=want.get(key);
  if(d&&slot.when===d.when&&slot.text===d.text)continue;
  if(slot.when<=Date.now()){if(Date.now()-slot.when>3600e3)delete slots[key];continue} /* 送信時刻を過ぎた分は消しに行かない */
  if(slot.id){const failed=await cancelNotifyIds([slot.id]);if(failed.length){blocked=true;continue}}
  delete slots[key];
 }
 save();
 if(blocked||legacyFailed)return false; /* 消し失敗時は新規を積まず、次回消し直す */
 const missing=[...want.values()].filter(d=>{const slot=slots[d.key];return !slot||!slot.id});
 if(!missing.length)return true;
 const target=await waitNotifyTargetId();
 if(!target)return false; /* 宛先不明のままAll宛てにしない。次回同期で再試行 */
 let ok=true;
 for(const d of missing){
  let slot=slots[d.key];
  if(slot&&slot.target&&slot.target!==target&&slot.id){const failed=await cancelNotifyIds([slot.id]);if(failed.length){ok=false;continue}delete slots[d.key];slot=null}
  if(!slot){slot={id:null,key:notifyUuid(),when:d.when,text:d.text,target};slots[d.key]=slot}
  slot.when=d.when;slot.text=d.text;slot.target=target;save(); /* 送信前に鍵を保存し、応答消失でも同じ予約として再試行する */
  try{
   const payload={app_id:OS_APP_ID,include_subscription_ids:[target],headings:{en:"MY LIFE",ja:"MY LIFE"},contents:{en:d.text,ja:d.text},isAnyWeb:true,url:"https://mylifefreenow-web.github.io/my-app/",send_after:new Date(d.when).toISOString(),idempotency_key:slot.key,collapse_id:notifyCollapseId(kind,group,d.key),web_push_topic:notifyCollapseId(kind,group,d.key)};
   if(d.icon){payload.chrome_web_icon=d.icon;payload.chrome_web_badge=d.icon}
   const r=await osApi("POST","/notifications",payload);
   if(r&&r.id){slot.id=r.id;save()}else ok=false;
  }catch(e){ok=false}
 }
 save();
 return ok;
}
function syncScheduleNotify(s){return notifyQueuedKind("sched:"+(s&&s.id||""),()=>syncScheduleNotifyInner(s))}
async function syncScheduleNotifyInner(s){
 if(!s)return false;
 const desired=[];
 if(!s.deletedAt&&notifyPrefs().schedule!==false){
  const _np=notifyPrefs(),now=Date.now(),horizon=now+8*86400e3,icon="https://mylifefreenow-web.github.io/my-app/icon-m-180.png";
  const dates=[];let d=nextOccurrence(s,addDays(today(),-1));
  for(let i=0;i<40&&d;i++){if(new Date(d+"T00:00:00+09:00").getTime()>horizon)break;if(!(s.doneDates||[]).includes(d))dates.push(d);if(!s.repeat||s.repeat==="none")break;d=stepOccurrence(s,d)}
  for(const date of dates){
   const base=new Date(date+"T"+(s.time||"09:00")+":00+09:00");
   const prev=new Date(date+"T20:00:00+09:00");prev.setDate(prev.getDate()-1);
   const points=[[_np.schedPrev!==false?prev:null,"明日 "+(s.time||"")+" "+s.title],[_np.sched60!==false?new Date(base-3600e3):null,"1時間後 "+s.title],[_np.sched30!==false?new Date(base-1800e3):null,"30分後 "+s.title],[_np.sched10!==false?new Date(base-600e3):null,"10分後 "+s.title]].filter(x=>x[0]);
   for(const [when,text] of points){const ms=when.getTime();if(ms<=now||ms>horizon)continue;desired.push({key:date+"|"+ms+"|"+text,when:ms,text,icon})}
  }
 }
 return syncNotifySlots("schedule",s.id,desired,()=>s.notifyIds,v=>{s.notifyIds=v});
}
function syncWaterNotify(){return notifyQueuedKind("water",()=>syncWaterNotifyInner())}
async function syncWaterNotifyInner(){
 const desired=[];
 if(notifyPrefs().water){const now=Date.now(),_ws=notifyPrefs().waterStart??9,_we=notifyPrefs().waterEnd??21,_wi=Math.max(1,notifyPrefs().waterEvery??2);
  for(let d=0;d<7;d++)for(let hh=_ws;hh<=_we;hh+=_wi){const when=new Date();when.setDate(when.getDate()+d);when.setHours(hh,0,0,0);const ms=when.getTime();if(ms<=now)continue;desired.push({key:ms+"|水を飲もう",when:ms,text:"水を飲もう"})}}
 return syncNotifySlots("water","main",desired,()=>data.waterNotifyIds,v=>{data.waterNotifyIds=v});
}
function syncDailyNotify(){return notifyQueuedKind("daily",()=>syncDailyNotifyInner())}
async function syncDailyNotifyInner(){
 const desired=[],now=Date.now(),pts=[],p=notifyPrefs();
 if(p.weight)pts.push([p.weightHour??9,"体重を記録しよう"]);
 if(p.meal){pts.push([p.mealHour0??8,"食事を記録しよう"]);pts.push([p.mealHour1??12,"食事を記録しよう"]);pts.push([p.mealHour2??18,"食事を記録しよう"])}
 if(p.exercise)pts.push([p.exerciseHour??17,"運動を記録しよう"]);
 if(p.memo&&p.memoPrev!==false)pts.push([p.memoHour??20,"メモを見直そう"]);
 if(p.contacts)pts.push([p.contactsHour??19,"連絡帳を見直そう"]);
 for(let d=0;d<7;d++)for(const [hh,text] of pts){const when=new Date();when.setDate(when.getDate()+d);when.setHours(hh,0,0,0);const ms=when.getTime();if(ms<=now)continue;desired.push({key:ms+"|"+text,when:ms,text})}
 return syncNotifySlots("daily","main",desired,()=>data.dailyNotifyIds,v=>{data.dailyNotifyIds=v});
}
function syncMoneyNotify(){return notifyQueuedKind("money",()=>syncMoneyNotifyInner())}
async function syncMoneyNotifyInner(){
 const desired=[];
 if(notifyPrefs().money){const now=Date.now();
  for(const d of (data.debits||[]))for(let m=0;m<2;m++){
   const base=new Date();base.setMonth(base.getMonth()+m);
   const ym=base.getFullYear()+"-"+String(base.getMonth()+1).padStart(2,"0");
   const ds=debitDateInMonth(d,ym);const when=new Date(ds+"T20:00:00");when.setDate(when.getDate()-1);
   const ms=when.getTime();if(ms<=now)continue;
   const text="明日 "+(d.name||"引き落とし")+(d.amount?" "+num(d.amount)+"円":"");
   desired.push({key:(d.id||d.name||"")+"|"+ms+"|"+text,when:ms,text});
  }}
 return syncNotifySlots("money","main",desired,()=>data.moneyNotifyIds,v=>{data.moneyNotifyIds=v});
}
