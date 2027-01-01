/* v882: 起動の各段階を分けて守る。1か所の例外で全体を復旧画面にしない */
function bootStep(name,fn){try{return fn()}catch(e){try{logAppError("起動",name+"に失敗しました："+((e&&e.message)||e))}catch(_){}return undefined}}
try{
bootStep("記録の準備",()=>{ensureFields();applyCustomHolidays();for(const c of data.expenseCats||[])if(c.name==='家賃'||c.name==='管理費')c.archived=true});
bootStep("表示の準備",()=>applyNightTheme());
if(typeof window!=="undefined"&&window.addEventListener)window.addEventListener("hashchange",()=>applyDeepLink());
if(typeof window!=="undefined"&&window.visualViewport&&window.visualViewport.addEventListener){window.visualViewport.addEventListener("resize",keyboardViewportChanged);window.visualViewport.addEventListener("scroll",keyboardViewportChanged)}syncVisualViewportVars();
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
const _bootShown=bootStep("最初の画面表示",()=>{applyDeepLink();return true});
if(!_bootShown)bootStep("ホーム表示への切替",()=>{tab="home";render()});
setTimeout(()=>{if(typeof checkUpdateResult==="function")checkUpdateResult()},800); /* v882: audit-dailyはbootの後読み込みのため直接参照しない */
bootStep("アクセス数",()=>countOtherAccess());
bootStep("IndexedDB読み込み開始",()=>initFromIDB());
}catch(e){
 /* 最後の手段でも、まずホーム表示を試してから復旧画面にする */
 try{tab="home";render()}catch(_){showBootRecovery(e)}
}


window.__tapLog=[];window.__tapLogEnabled=false;try{localStorage.removeItem(STORAGE_KEYS.tapLog)}catch(e){}
window.tapLogToggle=function(){window.__tapLogEnabled=!window.__tapLogEnabled;window.__tapLog=[];try{localStorage.removeItem(STORAGE_KEYS.tapLog)}catch(e){}if(typeof toast==='function')toast(window.__tapLogEnabled?'タップ記録ON':'タップ記録OFF');if(typeof render==='function')render()};
document.addEventListener('click',function(e){if(!window.__tapLogEnabled)return;
  if(!window.__tapLogEnabled)return;try{
    var el=document.elementFromPoint(e.clientX,e.clientY);
    var __before=document.body.innerHTML.length;setTimeout(function(){try{window.__tapLog.push({type:'after300',changed:document.body.innerHTML.length!==__before});localStorage.setItem(STORAGE_KEYS.tapLog,JSON.stringify(window.__tapLog.slice(-50)))}catch(err){}},300);window.__tapLog.push({t:new Date().toISOString(),type:'click',x:e.clientX,y:e.clientY,target:(e.target.tagName+'.'+(e.target.className||'')),hit:el?(el.tagName+'.'+(el.className||'')):'なし',text:(e.target.closest&&e.target.closest('button')?(e.target.innerText||'').slice(0,30):'')});
    if(window.__tapLog.length>50)window.__tapLog.shift();try{localStorage.setItem(STORAGE_KEYS.tapLog,JSON.stringify(window.__tapLog))}catch(e){}
  }catch(err){window.__tapLog.push({error:String(err)})}
},true);
window.tapLogText=function(){return window.__tapLog.map(function(r){return JSON.stringify(r)}).join('\n')};

window.showTapLog=function(){var txt=window.tapLogText?window.tapLogText():'記録なし';var d=document.createElement('div');d.className='taplog-overlay';d.innerHTML='<button type="button" class="taplog-btn" onclick="this.parentNode.remove()">閉じる</button> <button type="button" class="taplog-btn" id="tapcopy">コピー</button><pre class="taplog-pre">'+txt.replace(/</g,'&lt;')+'</pre>';document.body.appendChild(d);document.getElementById('tapcopy').onclick=function(){if(navigator.clipboard)navigator.clipboard.writeText(txt);if(typeof toast==='function')toast('コピーしました')}};

document.addEventListener('pointercancel',function(e){if(!window.__tapLogEnabled)return;try{window.__tapLog.push({t:new Date().toISOString(),type:'pointercancel'});localStorage.setItem(STORAGE_KEYS.tapLog,JSON.stringify(window.__tapLog.slice(-50)))}catch(err){}},true);
window.addEventListener('error',function(e){if(!window.__tapLogEnabled)return;try{window.__tapLog.push({t:new Date().toISOString(),type:'error',msg:String(e.message||'').slice(0,80)});localStorage.setItem(STORAGE_KEYS.tapLog,JSON.stringify(window.__tapLog.slice(-50)))}catch(err){}});

document.addEventListener('pointerdown',function(e){if(!window.__tapLogEnabled)return;try{var el=document.elementFromPoint(e.clientX,e.clientY);window.__tapLog.push({type:'pointerdown',target:e.target.tagName+'.'+(e.target.className||''),hit:el?el.tagName+'.'+(el.className||''):'なし'});localStorage.setItem(STORAGE_KEYS.tapLog,JSON.stringify(window.__tapLog.slice(-50)))}catch(err){}},true);
