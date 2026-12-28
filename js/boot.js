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


/* ＋ボタン上下ドラッグ */
document.addEventListener('touchstart',e=>{const b=e.target.closest&&e.target.closest('.todo-addbtn');if(!b)return;b._dragY=e.touches[0].clientY;b._dragTop=b.getBoundingClientRect().top},{passive:true});
document.addEventListener('touchmove',e=>{const b=e.target.closest&&e.target.closest('.todo-addbtn');if(!b||b._dragY==null)return;const dy=e.touches[0].clientY-b._dragY;if(Math.abs(dy)>8){b.style.transform='translateY('+dy+'px)';b._dragged=true}},{passive:true});
document.addEventListener('touchend',e=>{const b=e.target.closest&&e.target.closest('.todo-addbtn');if(b&&b._dragged){e.preventDefault();b._dragged=false}if(b)b._dragY=null},{passive:false});

try{window.__tapLog=JSON.parse(localStorage.getItem('mylife-taplog')||'[]')}catch(e){window.__tapLog=[]}
document.addEventListener('click',function(e){
  try{
    var el=document.elementFromPoint(e.clientX,e.clientY);
    var __before=document.body.innerHTML.length;setTimeout(function(){try{window.__tapLog.push({type:'after300',changed:document.body.innerHTML.length!==__before});localStorage.setItem('mylife-taplog',JSON.stringify(window.__tapLog.slice(-50)))}catch(err){}},300);window.__tapLog.push({t:new Date().toISOString(),type:'click',x:e.clientX,y:e.clientY,target:(e.target.tagName+'.'+(e.target.className||'')),hit:el?(el.tagName+'.'+(el.className||'')):'なし',text:(e.target.closest&&e.target.closest('button')?(e.target.innerText||'').slice(0,30):'')});
    if(window.__tapLog.length>50)window.__tapLog.shift();try{localStorage.setItem('mylife-taplog',JSON.stringify(window.__tapLog))}catch(e){}
  }catch(err){window.__tapLog.push({error:String(err)})}
},true);
window.tapLogText=function(){return window.__tapLog.map(function(r){return JSON.stringify(r)}).join('\n')};

window.showTapLog=function(){var txt=window.tapLogText?window.tapLogText():'記録なし';var d=document.createElement('div');d.style.cssText='position:fixed;inset:0;z-index:9999;background:#fff;padding:20px;overflow:auto';d.innerHTML='<button onclick="this.parentNode.remove()">閉じる</button> <button id="tapcopy">コピー</button><pre style="white-space:pre-wrap;user-select:text">'+txt.replace(/</g,'&lt;')+'</pre>';document.body.appendChild(d);document.getElementById('tapcopy').onclick=function(){if(navigator.clipboard)navigator.clipboard.writeText(txt);alert('コピーしました')}};

document.addEventListener('pointercancel',function(e){try{window.__tapLog.push({t:new Date().toISOString(),type:'pointercancel'});localStorage.setItem('mylife-taplog',JSON.stringify(window.__tapLog.slice(-50)))}catch(err){}},true);
window.addEventListener('error',function(e){try{window.__tapLog.push({t:new Date().toISOString(),type:'error',msg:String(e.message||'').slice(0,80)});localStorage.setItem('mylife-taplog',JSON.stringify(window.__tapLog.slice(-50)))}catch(err){}});

document.addEventListener('pointerdown',function(e){try{var el=document.elementFromPoint(e.clientX,e.clientY);window.__tapLog.push({type:'pointerdown',target:e.target.tagName+'.'+(e.target.className||''),hit:el?el.tagName+'.'+(el.className||''):'なし'});localStorage.setItem('mylife-taplog',JSON.stringify(window.__tapLog.slice(-50)))}catch(err){}},true);
