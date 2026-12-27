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
