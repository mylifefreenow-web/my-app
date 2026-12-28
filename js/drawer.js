function deleteTxById(id){
 const t=byId(data.transactions,id);if(!t||!confirmDelete(txDeleteLabel(t),"金額・カテゴリ・口座の記録が消えます",undefined,()=>deleteTxById(id)))return;
 t.deletedAt=new Date().toISOString();
 if(ui.finForm&&ui.finForm.id===id){ui.finForm=null;ui.finFormOpen=false}
 save();render();undoDeleteToast([{coll:"transactions",id}]);
}
function duplicateTodo(id){
 const t=byId(data.todos,id);if(!t)return;
 data.todos.push({...JSON.parse(JSON.stringify(t)),id:uid(),done:false,
  sortOrder:nextTodoSortOrder(t.folderId||""),deletedAt:null,updatedAt:Date.now()});
 save();toast("Todoを複製しました");render();
}
function duplicateMeal(id){
 const m=byId(data.meals,id);if(!m)return;
 data.meals.push({id:uid(),date:ui.mealDate||today(),type:m.type,
  items:JSON.parse(JSON.stringify(m.items)),price:0,accountId:"",txId:"",deletedAt:null});
 save();toast("食事を複製しました");render();
}
function deleteMealById(id){
 const m=byId(data.meals,id);if(!m)return;
 let also=false;
 if(m.txId){const r=cfmChoice("「"+mealDeleteLabel(m)+"」を削除します。お金の食費記録「"+txDeleteLabel(byId(data.transactions,m.txId))+"」も一緒に削除しますか？\nOK：一緒に削除／キャンセル：食事だけ削除","一緒に削除","食事だけ削除",()=>deleteMealById(id));if(r===null)return;also=r}
 else if(!confirmDelete(mealDeleteLabel(m),"品目とカロリーの記録が消えます",undefined,()=>deleteMealById(id)))return;
 m.deletedAt=new Date().toISOString();
 if(also&&m.txId&&byId(data.transactions,m.txId))byId(data.transactions,m.txId).deletedAt=new Date().toISOString();
 if(ui.mealForm&&ui.mealForm.id===id){ui.mealForm=null;ui.mealView=""}
 save();render();undoDeleteToast([{coll:"meals",id}].concat(also&&m.txId?[{coll:"transactions",id:m.txId}]:[]));
}
function duplicateEx(id){
 const e=byId(data.exLogs,id);if(!e)return;
 data.exLogs.push({...JSON.parse(JSON.stringify(e)),id:uid(),date:ui.exDate||today(),deletedAt:null});
 save();toast("運動を複製しました");render();
}
function deleteExById(id){
 const e=byId(data.exLogs,id);if(!e||!confirmDelete(exDeleteLabel(e),"種目と消費カロリーの記録が消えます",undefined,()=>deleteExById(id)))return;
 e.deletedAt=new Date().toISOString();
 if(ui.exForm&&ui.exForm.id===id){ui.exForm=null;ui.exFormOpen=false}
 save();render();undoDeleteToast([{coll:"exLogs",id}]);
}
function duplicateContact(id){
 const c=byId(data.contacts,id);if(!c)return;
 data.contacts.push({...JSON.parse(JSON.stringify(c)),id:uid(),name:c.name+"（コピー）",
  deletedAt:null,updatedAt:Date.now()});
 save();toast("連絡先を複製しました");render();
}
function duplicateNote(id){
 const n=byId(data.notes,id);if(!n||n.locked)return;
 const sibs=data.notes.filter(x=>(x.folderId||"")===(n.folderId||"")&&typeof x.sortOrder==="number");
 const copy=JSON.parse(JSON.stringify(n));
 copy.id=uid();copy.title=(n.title||"無題のメモ")+"（コピー）";copy.pinned=false;copy.due="";copy.dueTime="";copy.todoDone=false;
 copy.deletedAt=null;copy.updatedAt=Date.now();
 copy.sortOrder=(sibs.length?Math.max(...sibs.map(x=>x.sortOrder)):1000)+1;
 data.notes.push(copy);ui.memoMenu=null;save();toast("メモを複製しました");render();
}

/* ---------- 固定ライブバー（入力中も常時表示） ---------- */
function liveBarHTML(kind,label,value,sub){
 return '<div class="livebar-spacer"></div><div class="livebar '+kind+'" id="livebar" role="status">'
  +'<div><span class="lb-label" id="livebar-label">'+label+'</span>'
  +'<span class="lb-sub" id="livebar-sub">'+(sub||"")+'</span></div>'
  +'<div class="lb-value" id="livebar-value">'+value+'</div></div>';
}
function setLiveBar(label,value,sub){
 const l=$("livebar-label"),v=$("livebar-value"),s=$("livebar-sub");
 if(l&&label!==null)l.textContent=label;
 if(v&&value!==null)v.textContent=value;
 if(s&&sub!==null)s.textContent=sub||"";
}
function mealBarHTML(){
 const f=ui.mealForm||{};
 return liveBarHTML("kcal","いまの合計",num(mealFormKcal())+" kcal",
  mealTypeName(f.type||"lunch")+"・"+(f.items?f.items.length:0)+"品・"+mealRemainingText(f.date||ui.mealDate,mealFormKcal(),f.id));
}
function exBarHTML(){
 const f=ui.exForm||{},t=byId(data.exTypes,f.typeId);
 return liveBarHTML("kcal","消費カロリー（推定）",num(exFormKcal())+" kcal",
  (t?t.name:"")+(f.kind==="strength"?"・"+strengthLabel(f.loadKg,f.reps,f.sets):"・"+exMinutesLabel(f.minutes||0)));
}
function finAmountOf(f){
 if(!f)return 0;
 if(f.type==="expense"&&f.categoryId==="__rent")return (Number(f.rent)||0)+(Number(f.kanri)||0);
 return parseMoneyInput(f.amount);
}
/* 記録後の残高プレビュー（編集中は元の記録を取り消してから計算） */
function previewBalance(accountId,rec,oldId){
 let bal=balanceOf(accountId);
 const apply=(t,sign)=>{
  if(!t)return;
  if(t.type==="income"&&t.accountId===accountId)bal+=sign*t.amount;
  else if(t.type==="expense"&&t.accountId===accountId)bal-=sign*t.amount;
  else if(t.type==="transfer"){
   if(t.accountId===accountId)bal-=sign*t.amount;
   if(t.toAccountId===accountId)bal+=sign*t.amount;
  }
 };
 if(oldId)apply(byId(data.transactions,oldId),-1);
 apply(rec,1);
 return bal;
}
/* 残高は「いま → 記録後」を縦に並べる。大きい数字1つにはしない */
function finBalanceRowsHTML(){
 ensureFinForm();const f=ui.finForm,amount=finAmountOf(f);
 const rec={type:f.type,amount,accountId:f.type==="transfer"?transferSourceId(f.accountId,f.toAccountId):f.accountId,toAccountId:f.type==="transfer"?f.toAccountId:""};
 const ids=f.type==="transfer"?[rec.accountId,f.toAccountId]:[f.accountId];
 const rows=ids.filter((id,i)=>id&&byId(data.accounts,id)&&ids.indexOf(id)===i).map(id=>{
  const now=balanceOf(id),after=previewBalance(id,rec,f.id);
  return '<div class="fb-row"><span class="fb-name">'+esc(accName(id))+'残高</span>'
   +'<span class="fb-now">'+yen(now)+'</span><span class="fb-arrow">→</span>'
   +'<span class="fb-after'+(after<0?" neg":"")+'">'+yen(after)+'</span></div>';
 }).join("");
 if(!rows)return "";
 const afterWord=f.id?"変更後":"記録後";
 const short=f.type!=="income"&&rec.accountId&&rec.accountId!=="credit"?shortageOf(rec.accountId,amount,f.id):null;
 return '<div class="fb-head">いまの残高 → '+afterWord+'の残高</div>'+rows
  +(short?'<div class="fb-warn">残高不足（あと'+yen(short.shortage)+'）</div>':"");
}
function finBarHTML(){
 ensureFinForm();const f=ui.finForm;
 const steps=finSteps(f),step=steps[Math.min(ui.finStep||0,steps.length-1)];
 if(step==="confirm"&&f.type==="expense"&&f.accountId==="paypay"&&paypayTopupInfo(finAmountOf(f),f.id||""))return "";
 /* v10.28.201: 残高不足の警告が出ているときは、下の「いまの残高→記録後の残高」を出さない */
 if(step==="confirm"&&f.type!=="income"&&shortageOf(f.type==="transfer"?transferSourceId(f.accountId,f.toAccountId):f.accountId,finAmountOf(f),f.id||""))return "";
 const rows=finBalanceRowsHTML();
 return rows?'<div class="fin-balance" id="fin-balance" role="status">'+rows+'</div>':"";
}
function updateFinBar(){
 ui.barMode="fin";
 const el=document.getElementById("fin-balance");
 if(el)el.innerHTML=finBalanceRowsHTML();
 const nb=document.getElementById("fin-next-amount");
 if(nb){ensureFinForm();nb.disabled=!(finAmountOf(ui.finForm)>0)}
}
function shopPreview(){
 const cart=ensureShop(),t=shopTotals(),f=ui.shopForm||{};
 const draftTotal=(typeof shopDraftTotal==="function")?shopDraftTotal():0;
 const total=t.total+draftTotal;
 const bal=balanceOf(cart.accountId);
 const names=(ui.shopDraft||[]).filter(i=>(i.name||"").trim()).map(i=>i.name.trim()).join("、");
 return{label:"買い物カート 合計 "+yen(total),
  value:yen(bal-total),
  sub:accName(cart.accountId)+"残高："+yen(bal)+" → 確定後"+(draftTotal>0?"（入力中："+(((f.store||"")+" "+names).trim()||"品目")+" "+yen(draftTotal)+"）":"")};
}
function shopBarHTML(){const pv=shopPreview();return liveBarHTML("money",pv.label,pv.value,pv.sub)}
/* ---------- v4.4.0: 水分（コップ何杯） ---------- */
function waterData(){
 if(!data.water||typeof data.water!=="object"||Array.isArray(data.water))data.water={};
 return data.water;
}
function waterCupsOn(date){
 const v=Number(waterData()[date||today()]);
 return Number.isFinite(v)&&v>0?Math.floor(v):0;
}
/* 目標：体重×約30ml（65歳以上は約25ml）÷コップ1杯200ml。体重未記録は8杯 */
function waterTarget(){
 const w=latestWeight(),age=ageYears();
 if(!w||!(w>0))return{cups:8,ml:1600,weight:null,age,coeff:null,ready:false};
 const coeff=(age!==null&&age>=65)?25:30;
 const ml=Math.round(w*coeff);
 const cups=Math.min(15,Math.max(4,Math.round(ml/200)));
 return{cups,ml,weight:w,age,coeff,ready:true};
}
function addWater(n,date){
 const w=waterData(),t=date||today();
 if(t>today()){toast("未来の日付の水分は、まだ記録できません");return}
 const before=waterCupsOn(t);
 const after=Math.min(30,Math.max(0,before+(Number(n)||0)));
 w[t]=after;if(n>0&&after>before)markStage(41);if(n<0&&after<before)markStage(42,49);save();render();
 const target=waterTarget().cups;
 const when=t===today()?"今日":dateLabel(t);
 if(n>0&&before<target&&after>=target)celebrate("水分の目標達成！"+when+"は"+after+"杯だよ💧");
 else if(n>0)toast("水を記録しました（"+when+after+"杯／目安"+target+"杯）");
 else if(n<0&&after<before)toast("1杯取り消しました（"+when+after+"杯）");
}
/* v10.28.201: ホームと運動ページで共通の水ウィジェット。どちらで押しても同じ記録（data.water）を増減する */
function homeWaterHTML(date,withId){
 const d=date||today(),cur=waterCupsOn(d),tg=waterTarget().cups,arg=d===today()?"":",'"+d+"'";
 return '<div class="homewater"'+(withId?' id="water-card"':"")+'><span>💧 水 '+(d===today()?"":dateLabel(d)+" ")+cur+'／'+tg+'杯</span><div class="homewater-track"><i style="--p:'+Math.min(100,cur/tg*100)+'%"></i><em style="--mark:'+(5/tg*100)+'%"></em></div>'
  +'<button type="button" class="homewater-btn" aria-label="1杯減らす" onclick="addWater(-1'+arg+')">−</button>'
  +'<button type="button" class="homewater-btn plus" aria-label="1杯増やす" onclick="addWater(1'+arg+')">＋</button></div>';
}
/* ---------- v4.4.0: SNS風未読バッジ（済んだら消える） ---------- */
function navBadges(now){
 now=now||new Date();
 const t=dstr(now),hour=now.getHours()+now.getMinutes()/60;
 const schedule=occurrencesOn(t).filter(o=>!(o.sched.doneDates||[]).includes(t)).length;
 const weight=data.weights.some(w=>w.date===t)?0:1;
 const water=(hour>=17&&waterCupsOn(t)<waterTarget().cups/2)?1:0;
 const home=weight;
 const meal=[["breakfast",10],["lunch",14],["dinner",21]]
  .filter(([type,at])=>hour>=at&&!alive(data.meals).some(m=>m.date===t&&m.type===type)).length;
 const exerciseOnly=(hour>=17&&!alive(data.exLogs).some(e=>e.date===t))?1:0;
 const exercise=exerciseOnly+water;
 const todo=allTodoItems().filter(x=>!x.done&&x.due&&x.due<=t).length;
 return{home,weight,water,waterCups:waterCupsOn(t),waterTargetCups:waterTarget().cups,
  schedule,meal,exercise,exerciseOnly,todo};
}
function badgeLabel(n){return n>9?"9+":String(n)}
function badgeHTML(n){
 if(!n||n<=0)return"";
 return '<span class="navbadge" aria-label="未完了'+n+'件">'+badgeLabel(n)+"</span>";
}
/* v10.2.0: 下からの編集シート（Todo・予定と同じ方式を他カテゴリにも） */
function editSheetHTML(title,closeFn,inner,deleteFn,extraClass){
 const saveRe=/<button type="button" class="btn savebtn"[^>]*>[^<]*<\/button>/;
 let body=inner;
 if(saveRe.test(inner)){
  body=inner.replace(saveRe,m=>'<div class="sheet-actions-row">'
   +(deleteFn?'<button type="button" class="btn" onclick="'+deleteFn+'">削除する</button>':'')
   +m+'</div>');
 }else if(deleteFn){
  body=inner+'<div class="sheet-actions-row">'
   +'<button type="button" class="btn" onclick="'+deleteFn+'">削除する</button></div>';
 }
 return '<div class="app-sheet-back" onclick="'+closeFn+'"></div>'
  +'<div class="app-sheet edit-sheet'+(extraClass?" "+extraClass:"")+'" role="dialog" aria-label="'+esc(title)+'">'
  +'<div class="app-sheet-head"><button type="button" class="btn sheet-close" onclick="'+closeFn+'">‹ 戻る</button><b>'+esc(title)+'</b></div>'
  +body+'</div>';
}
function homeRipple(ev){
 try{
  const btn=ev&&ev.currentTarget;if(!btn)return;
  const ring=btn.querySelector(".home-circle-ring")||btn;
  const r=ring.getBoundingClientRect();if(!r.width)return;
  const el=document.createElement("span");el.className="home-ripple";
  el.style.left=(r.left+r.width/2)+"px";el.style.top=(r.top+r.height/2)+"px";
  el.style.width=r.width+"px";el.style.height=r.height+"px";
  document.body.appendChild(el);
  setTimeout(()=>{if(el.parentNode)el.parentNode.removeChild(el)},400);
 }catch(e){}
}
function render(){applyPresetSet617();
 if(typeof document!=="undefined"&&document.body&&document.body.classList)document.body.classList.toggle("memo-fixed-screen",((tab==="memo"||tab==="list")&&(!ui.memoView||ui.memoView==="edit"))||tab==="contacts");document.body.classList.toggle("heso-fixed-screen",tab==="hesokuri"&&ui._hesoTab!=="history"&&ui._hesoTab!=="stats");
 applyFontScale();applyNightTheme();applyDisplayPrefs();persistDrafts();
 const bd=navBadges();
 const navBtn=([id,icon,name],cls)=>{
  const active=id==="memotodo"?(tab==="memo"||tab==="list"||tab==="todo"):tab===id;
  const badge=id==="memotodo"?bd.todo:bd[id];
  return '<button data-tab="'+id+'" class="'+(cls||"")+(active?"on":"")+'" onclick="go(\''+id+'\')"><span class="ico">'+icon+"</span>"+name+badgeHTML(badge)+"</button>";
 };
 const _presetDockHTML=(function(){try{var a=JSON.parse(localStorage.getItem("mylife-arrange-lab")||"null");if(a&&a.slotA){if(!Array.isArray(a.iconsE)){a.iconsE=["クイックメモ","メモ帳","連絡帳","かんたん入力"];a.slotE=a.slotE||"simple";a.names=a.names||{};a.names.E=a.names.E||"Memo";try{localStorage.setItem("mylife-arrange-lab",JSON.stringify(a))}catch(e){}}return ["A","B","C","D","E"].map(function(L){return '<button class="'+(a.active==="slot"+L?"on":"")+'" onclick="presetDockTap(\''+L+'\')" oncontextmenu="event.preventDefault();ui.presetList=true;render();return false"><span class="ico">⇄</span>'+((a.names&&a.names[L])||({A:"Main",B:"Normal",C:"Health",D:"Money",E:"Memo"}[L]))+"</button>"}).join("")}}catch(e){}return ""})();const _dockHTML=dockTabs().map(id=>{const o=dockItem(id);
  const active=id==="quickadd"?ui.quickAdd:id==="homebtn"?tab==="home":tab===id;
  const act=id==="quickadd"?"ui.quickAdd=true;render()":"go('"+(id==="homebtn"?"home":id)+"')";
  if(id==="homebtn")return '<button class="home-circle-btn" onclick="homeRipple(event);'+act+'" aria-label="ホーム"><span class="home-circle-ring"></span></button>';
  return '<button class="'+(active?"on":"")+'" onclick="'+act+'"><span class="ico">'+iosBadge(id,30)+'</span>'+esc(o[2])+'</button>'});$("nav").innerHTML='<button class="home-circle-btn" onclick="homeRipple(event);go(\'home\')" aria-label="ホーム"><span class="home-circle-ring"></span></button>'+_presetDockHTML+_dockHTML.filter((x,i)=>dockTabs()[i]!=="homebtn"&&dockTabs()[i]!=="home").join("");
 $("nav").style.cssText=dockTabs().length===1&&dockTabs()[0]==="homebtn"?"background:transparent;border:0;box-shadow:none;bottom:calc(2px + env(safe-area-inset-bottom));padding-top:0;padding-bottom:0":"";
 const warn=saveFailureBannerHTML();
 const views={home:homeHTML,schedule:scheduleHTML,meal:mealHTML,exercise:exerciseHTML,finance:financeHTML,memo:memoHTML,list:memoHTML,todo:memoHTML,contacts:contactsHTML,settings:settingsHTML,settings2:settingsHTML,trend:trendHTML,search:searchHTML,timeline:timelineHTML,quickinput:quickInputHTML,apps:appsHTML,budget:budgetHTML,hesokuri:hesokuriPageHTML,speech:speechHTML,kaigishitsu:kaigishitsuHTML,audit:auditHTML,version:versionHTML,health:healthPageHTML,backup:backupPageHTML,sleep:healthPageHTML,condition:healthPageHTML};
 const appEl=$("app");
 if(appEl&&ui._lastTab!==tab){ui._lastTab=tab;if(appEl.classList){appEl.classList.remove("page-in","page-in-prev");void appEl.offsetWidth;appEl.classList.add(ui._swipeDir<0?"page-in-prev":"page-in");ui._swipeDir=0}}
 const prevExSheet=appEl&&appEl.querySelector?appEl.querySelector(".app-sheet.ex-sheet"):null;
 const prevExScroll=prevExSheet?prevExSheet.scrollTop:null;
 try{$("app").innerHTML=warn+(ui.dupCheck?dupCheckHTML():"")+(typeof tutorialClearHTML==="function"?tutorialClearHTML():"")+(ui.tutorialPopup?'<div class="tutorial-popup" onclick="ui.tutorialPopup=null;render()">チュートリアル成功！<br><small>'+esc(ui.tutorialPopup)+'</small></div>':"")+(views[tab]||views.home)()+(ui.weightForm?weightSheetHTML():"")+(ui.lpMenu?lpMenuHTML():"")+(ui.folderCreate?folderCreateSheetHTML():"")+(ui.presetList?presetListHTML():"")+quickAddHTML()+backBtnHTML()+(ui.imgView?imageViewerHTML():"");
  if(prevExScroll!==null&&appEl.querySelector){const ns=appEl.querySelector(".app-sheet.ex-sheet");if(ns){ns.scrollTop=prevExScroll;ns.scrollLeft=0}}}
 catch(err){$("app").innerHTML=warn+'<div class="card"><h2 class="h2">⚠️ 表示エラー</h2><p class="muted">'+esc(err&&err.message||err)+'</p><button type="button" class="btn primary full" onclick="go(\'home\')">ホームへ戻る</button></div>'}
 if(typeof window!=="undefined"&&window.scrollX)window.scrollTo(0,window.scrollY||0);
 scrollHourRows();
 if(ui._focusId){const fid=ui._focusId;ui._focusId="";setTimeout(()=>{const e=$(fid);if(e){e.focus();if(e.select)e.select()}},60)}
 renderDrawer();
 syncSheetScrollLock();
 try{maybeAutoUpdate()}catch(e){}
}

/* ---------- v4.6.0: 連続記録・週の振り返り・固定費提案・月末見通し・横断検索・バックアップ催促 ---------- */
function recordedOn(date){
 return alive(data.meals).some(m=>m.date===date)
  ||alive(data.exLogs).some(e=>e.date===date)
  ||data.weights.some(w=>w.date===date)
  ||waterCupsOn(date)>0
  ||(Array.isArray(data.sleepLogs)&&data.sleepLogs.some(x=>x.wakeDate===date));
}
function streakInfo(now){
 now=now||new Date();
 const t=dstr(now),todayDone=recordedOn(t);
 let count=0,cur=todayDone?t:addDays(t,-1);
 while(recordedOn(cur)){count++;cur=addDays(cur,-1);if(count>3660)break}
 const hour=now.getHours()+now.getMinutes()/60;
 return{count,todayDone,atRisk:!todayDone&&count>0&&hour>=17};
}
function streakLineHTML(now){
 const st=streakInfo(now);
 let txt;
 if(st.count===0)txt="連続記録はまだ0日。今日どれか1つ記録すると1日目になります";
 else if(st.todayDone)txt="連続記録 "+st.count+"日目（今日も記録済み）";
 else if(st.atRisk)txt="連続記録 "+st.count+"日が途切れそう。今日の記録を1つどうぞ（水1杯でもOK）";
 else txt="連続記録 "+st.count+"日（今日はまだ）";
 return '<p class="streak-line'+(st.atRisk?" risk":"")+'">'+esc(txt)+helpBtn("streak")+"</p>";
}
function weekRange(now){
 now=now||new Date();
 const dow=now.getDay(),thisMon=addDays(dstr(now),-(dow+6)%7);
 if(dow===0)return{from:thisMon,to:dstr(now),label:"今週"};
 const from=addDays(thisMon,-7);
 return{from,to:addDays(from,6),label:"先週"};
}
function weekReview(now){
 const{from,to,label}=weekRange(now);
 const inR=d=>d>=from&&d<=to;
 const ex=alive(data.exLogs).filter(e=>inR(e.date));
 const foodCat=data.expenseCats.find(c=>c.name==="食費");
 let income=0,expense=0,food=0;
 for(const t of alive(data.transactions).filter(t=>inR(t.date))){
  if(t.type==="income")income+=t.amount;
  else if(t.type==="expense"){expense+=t.amount;
   if(foodCat){
    if(t.split&&t.split.length){for(const s of t.split)if(s.categoryId===foodCat.id)food+=s.amount}
    else if(t.categoryId===foodCat.id)food+=t.amount;
   }}
 }
 const wBefore=data.weights.filter(w=>w.date<from).sort((a,b)=>a.date.localeCompare(b.date));
 const wIn=data.weights.filter(w=>w.date<=to).sort((a,b)=>a.date.localeCompare(b.date));
 const weightChange=(wBefore.length&&wIn.length)?Math.round((wIn[wIn.length-1].kg-wBefore[wBefore.length-1].kg)*10)/10:null;
 const recordedDays=[0,1,2,3,4,5,6].filter(i=>recordedOn(addDays(from,i))).length;
 const sleepIn=(Array.isArray(data.sleepLogs)?data.sleepLogs:[]).filter(x=>inR(x.wakeDate)&&Number(x.minutes)>0);
 const sleepAvg=sleepIn.length?Math.round(sleepIn.reduce((sum,x)=>sum+Number(x.minutes),0)/sleepIn.length):null;
 let comment;
 if(recordedDays===0)comment=label+"は記録がなかったね。今週はどれか1つから始めよう。";
 else if(ex.length>=3)comment=label+"は運動"+ex.length+"回、よく動いたね⭐ この調子でいこう。";
 else if(ex.length>=1)comment=label+"は運動"+ex.length+"回。今週はもう1回増やせると、もっといいね。";
 else comment=label+"は運動の記録がなかったね。散歩10分からでも大丈夫だよ。";
 if(weightChange!==null&&weightChange<=-0.3)comment+=" 体重も減ってきてるよ。";
 else if(weightChange!==null&&weightChange>=0.5)comment+=" 体重は少し増えたけど、1週間で決めつけなくて大丈夫。";
 return{from,to,label,exCount:ex.length,exMinutes:ex.reduce((s,e)=>s+(Number(e.minutes)||0),0),
  food,income,expense,balance:income-expense,weightChange,recordedDays,comment,sleepAvg,sleepCount:sleepIn.length};
}
function weeklyInnerHTML(wr){
 const wc=wr.weightChange===null?"—":(wr.weightChange>0?"+":"")+wr.weightChange+"kg";
 return '<p class="muted u-mb6" >'+dateLabel(wr.from)+"〜"+dateLabel(wr.to)+"・記録した日 "+wr.recordedDays+"日</p>"
  +'<div class="stats stats-2col">'
  +'<div><small>体重の変化</small><b class="font-22">'+wc+"</b></div>"
  +'<div><small>運動</small><b class="font-22">'+wr.exCount+'<span class="unit">回</span></b></div>'
  +'<div><small>食費</small><b class="font-22">'+yenHTML(wr.food)+"</b></div>"
  +'<div><small>収支</small><b class="'+(wr.balance<0? "neg u-fs22":"pos u-fs22")+'">'+yenHTML(wr.balance)+"</b></div>"
  +'<div><small>平均睡眠</small><b class="font-22">'+(wr.sleepAvg===null?"—":sleepDurLabel(wr.sleepAvg))+"</b></div></div>"
  +noticeBubbleHTML([wr.comment]);
}
/* v10.28.199: 家賃と管理費を1つの「家賃管理費」カテゴリにまとめた（旧カテゴリは非表示にするだけで、記録は残る） */
function isHousingCatName(n){return n==="家賃"||n==="管理費"||n==="家賃管理費"}
const FIXED_CAT_NAMES=["家賃","管理費","家賃管理費","サブスク"];
function fixedGroupOf(t){
 if(!t||t.type!=="expense")return null;
 if(t.split&&t.split.length){
  const names=t.split.map(s=>(byId(data.expenseCats,s.categoryId)||{}).name||"");
  if(!names.some(n=>n==="家賃"||n==="管理費"))return null;
  return{key:"split|"+t.accountId+"|"+t.split.map(s=>s.categoryId+":"+s.amount).slice().sort().join(","),
   label:"家賃・管理費（一括）",isSplit:true};
 }
 const cat=byId(data.expenseCats,t.categoryId);
 if(!cat||!FIXED_CAT_NAMES.includes(cat.name))return null;
 const memo=String(t.memo||"").trim();
 return{key:"cat|"+t.categoryId+"|"+t.accountId+"|"+memo,
  label:cat.name+(memo?"（"+memo+"）":""),isSplit:false};
}
function fixedProposals(now){
 now=now||new Date();
 const ym=dstr(now).slice(0,7);
 const prevYm=n=>dstr(new Date(now.getFullYear(),now.getMonth()-n,1)).slice(0,7);
 const groups={};
 for(const t of alive(data.transactions)){
  const g=fixedGroupOf(t);if(!g)continue;
  if(!groups[g.key])groups[g.key]={key:g.key,label:g.label,isSplit:g.isSplit,
   accountId:t.accountId,categoryId:t.categoryId,memo:t.memo||"",
   splitData:t.split?JSON.parse(JSON.stringify(t.split)):null,byMonth:{}};
  const m=String(t.date).slice(0,7);
  (groups[g.key].byMonth[m]=groups[g.key].byMonth[m]||[]).push(t);
 }
 const out=[];
 for(const key in groups){
  const g=groups[key];
  if(g.byMonth[ym])continue; /* 今月記録済み */
  if(data.fixedDismissed&&data.fixedDismissed[key]===ym)continue; /* 今月は見送り */
  const p1=g.byMonth[prevYm(1)];
  if(!p1||p1.length!==1)continue; /* 先月に1件あること */
  const amt=p1[0].amount;
  const sameBefore=[prevYm(2),prevYm(3)].some(m=>{
   const a=g.byMonth[m];return a&&a.length===1&&a[0].amount===amt});
  if(!sameBefore)continue; /* 同額が続いているものだけ（電気代など変動は提案しない） */
  out.push({key:g.key,label:g.label,isSplit:g.isSplit,accountId:g.accountId,
   categoryId:g.categoryId,memo:g.memo,splitData:g.splitData,amount:amt,lastDate:p1[0].date});
 }
 return out.sort((a,b)=>b.amount-a.amount);
}
function fixedProposalsHTML(now){
 const list=fixedProposals(now);
 if(!list.length)return"";
 let h='<div class="card yellow"><h2 class="h2">固定費の提案'+helpBtn("fixedCost")+"</h2>"+helpBox("fixedCost")
  +'<p class="muted u-mb6" >毎月同じ金額の支払いです。今月も同じ金額で記録しますか？</p>';
 h+=list.map((p,i)=>'<div class="row"><span class="grow u-tal" ><b>'+esc(p.label)+"</b><small>"
   +esc(accName(p.accountId))+"・先月は"+dateLabel(p.lastDate)+"</small></span>"
   +'<b class="amount-large">'+yenHTML(p.amount)+"</b>"
   +'<span class="col-actions">'
   +'<button type="button" class="btn" onclick="recordFixed('+i+')">記録する</button>'
   +'<button type="button" class="btn" onclick="dismissFixed('+i+')">今月はしない</button></span></div>').join("");
 return h+"</div>";
}
function fixedHomeLinkHTML(now){
 const list=fixedProposals(now);
 if(!list.length)return"";
 return '<button type="button" class="homelink" onclick="go(\'finance\')"><span class="grow u-tal" ><b>固定費の提案 '+list.length+'件</b><small>'
  +esc(list.map(p=>p.label+" "+yen(p.amount)).join("・"))+'</small></span><span class="chev">›</span></button>';
}
function recordFixed(i){
 const p=fixedProposals()[i];if(!p)return;
 const rec={type:"expense",date:today(),amount:p.amount,categoryId:p.categoryId,
  accountId:p.accountId,toAccountId:"",
  memo:p.memo||(p.isSplit?"家賃・管理費一括引き落とし":""),split:p.splitData};
 if(!validateTxBalance(rec))return;
 data.transactions.push({id:uid(),...rec,deletedAt:null});
 save();celebrate(p.label+"を記録しました");render();
}
function dismissFixed(i){
 const p=fixedProposals()[i];if(!p)return;
 if(!data.fixedDismissed||typeof data.fixedDismissed!=="object")data.fixedDismissed={};
 data.fixedDismissed[p.key]=today().slice(0,7);
 save();toast("今月は提案しません");render();
}
function monthForecast(now){
 now=now||new Date();
 const ym=dstr(now).slice(0,7),day=now.getDate();
 const daysInMonth=new Date(now.getFullYear(),now.getMonth()+1,0).getDate();
 const remainingDays=Math.max(0,daysInMonth-day);
 const totalBal=data.accounts.filter(a=>!a.archived).reduce((s,a)=>s+balanceOf(a.id),0);
 let variable=0;
 for(const t of alive(data.transactions)){
  if(t.type!=="expense"||!String(t.date).startsWith(ym))continue;
  if(fixedGroupOf(t))continue; /* 固定費はペースに入れない */
  variable+=t.amount;
 }
 const dailyPace=day>0?variable/day:0;
 const projectedVariable=Math.round(dailyPace*remainingDays);
 const fixedRemaining=fixedProposals(now).reduce((s,p)=>s+p.amount,0);
 return{ym,day,daysInMonth,remainingDays,totalBal,variable,dailyPace:Math.round(dailyPace),
  projectedVariable,fixedRemaining,forecast:totalBal-projectedVariable-fixedRemaining};
}
function forecastHTML(now){
 const f=monthForecast(now);
 return '<div class="section-divider">'
  +'<h3 class="section-title">月末の見通し'+helpBtn("forecast")+"</h3>"+helpBox("forecast")
  +'<p class="margin-4">月末の合計残高は <b class="'+(f.forecast<0? "neg u-fs22":" u-fs22")+'">約'+yenHTML(f.forecast)+"</b> の見込みです（あと"+f.remainingDays+"日）</p>"
  +'<p class="muted margin-2">今の合計 '+yen(f.totalBal)+" − 支出ペース 約"+yen(f.projectedVariable)
  +"（1日約"+yen(f.dailyPace)+"）"
  +(f.fixedRemaining?" − 未記録の固定費 "+yen(f.fixedRemaining):"")
  +"。これから入る収入は入れていません。</p></div>";
}
function backupReminder(now){
 now=now||new Date();
 /* v10.28.201: スキップを押した日から7日間は、お知らせを出さない */
 const skip=String(data.backupSkipUntil||"");
 if(/^\d{4}-\d{2}-\d{2}$/.test(skip)&&dstr(now)<skip)return null;
 const hasRecords=["transactions","meals","exLogs","schedules","notes","todos","contacts"]
  .some(k=>Array.isArray(data[k])&&data[k].length)||data.weights.length>0;
 if(!data.lastBackupAt)return hasRecords?{days:null,never:true}:null;
 const last=String(data.lastBackupAt).slice(0,10);
 if(!/^\d{4}-\d{2}-\d{2}$/.test(last))return hasRecords?{days:null,never:true}:null;
 const days=diffDays(last,dstr(now));
 return days>=7?{days,never:false,last}:null;
}
function holidayExpiryNoticeHTML(){
 return today()>="2099-07-01"?'<div class="banner">祝日データの更新時期です（2099年まで対応）。</div>':"";
}
function backupReminderHTML(now){
 const r=backupReminder(now);
 if(!r)return"";
 const msg=r.never?"まだバックアップがありません。記録はこの端末の中だけにあるので、一度保存しておくと安心です。"
  :"最後のバックアップから"+r.days+"日たっています。そろそろ保存しておくと安心です。";
 return '<div class="banner row-center-gap"><span class="flex-1">'+esc(msg)+helpBtn("backupReminder")+"</span>"
  +'<button type="button" class="btn u-flexnone"  onclick="goBackup()">バックアップへ</button>'
  +'<button type="button" class="btn u-flexnone"  onclick="skipBackupReminder()">スキップ</button></div>'
  +helpBox("backupReminder");
}
function skipBackupReminder(){
 const d=new Date();d.setDate(d.getDate()+7);
 data.backupSkipUntil=dstr(d);save();toast("7日間、バックアップのお知らせを出しません");render();
}
function goBackup(){go("backup")}
function globalSearch(q){
 const s=normJP(String(q||"").trim());if(s)markStageSave(14,32,46,94);
 if(!s)return{notes:[],schedules:[],transactions:[],contacts:[],todos:[],meals:[],exercises:[]};
 const hit=text=>normJP(text).includes(s);
 const notes=data.notes.filter(n=>noteVisible(n)&&hit((n.title||"")+" "+notePlainText(n)+" "+(n.tags||[]).map(t=>"#"+t).join(" "))).slice(0,20);
 const schedules=alive(data.schedules).filter(x=>hit((x.title||"")+" "+(x.memo||""))).slice(0,20);
 const transactions=alive(data.transactions).filter(t=>{
  const cat=t.type==="transfer"?null:byId(t.type==="income"?data.incomeCats:data.expenseCats,t.categoryId);
  return hit((t.memo||"")+" "+(cat?cat.name:"")+" "+accName(t.accountId)+" "+t.amount+" "+t.date);
 }).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,20);
 const contacts=alive(data.contacts).filter(c=>hit((c.name||"")+" "+(c.phone||"")+" "+(c.address||"")+" "+(c.hours||"")+" "+(c.person||"")+" "+(c.url||"")+" "+(contactFareOneWay(c)?"片道 "+contactFareOneWay(c)+" 往復 "+contactFareOneWay(c)*2:"")+" "+(c.memo||""))).slice(0,20);
 const todos=alive(data.todos).filter(t=>hit(t.text||"")).slice(0,20);
 const meals=alive(data.meals).filter(m=>hit(mealTypeName(m.type)+" "+(m.items||[]).map(i=>i.name).join(" ")+" "+m.date)).slice(0,20);
 const exercises=alive(data.exLogs).filter(e=>{const t=byId(data.exTypes,e.typeId);return hit((t?t.name:"")+" "+e.date)}).slice(0,20);
 return{notes,schedules,transactions,contacts,todos,meals,exercises};
}
function searchResultsHTML(){
 const q=String(ui.searchQuery||"").trim();
 if(!q)return '<p class="muted">探したい言葉を入れてください。例：「タバコ」「病院」「牛乳」</p>';
 const r=globalSearch(q);
 const kind=ui.searchKind||"all",period=ui.searchPeriod||"all";
 const ym=today().slice(0,7),yy=today().slice(0,4);
 const inPeriod=d=>{if(period==="all")return true;if(!d)return false;
  if(period==="week"){const t=parseD(today()),dow=(t.getDay()+6)%7,mon=addDays(today(),-dow),sun=addDays(mon,6);return d>=mon&&d<=sun}
  if(period==="3month")return d>=addDays(today(),-90)&&d<=today();
  if(period==="half")return d>=addDays(today(),-182)&&d<=today();
  return period==="month"?String(d).slice(0,7)===ym:String(d).slice(0,4)===yy};
 if(kind!=="all"&&kind!=="memotodo")r.notes=[];
 if(kind!=="all"&&kind!=="schedule")r.schedules=[];
 if(kind!=="all"&&kind!=="transaction")r.transactions=[];
 if(kind!=="all"&&kind!=="contact")r.contacts=[];
 if(kind!=="all"&&kind!=="memotodo")r.todos=[];
 if(kind!=="all"&&kind!=="meal")r.meals=[];
 if(kind!=="all"&&kind!=="exercise")r.exercises=[];
 r.notes=r.notes.filter(n=>inPeriod(n.due||""));
 r.schedules=r.schedules.filter(x=>inPeriod(x.date));
 r.transactions=r.transactions.filter(t=>inPeriod(t.date));
 r.todos=r.todos.filter(t=>inPeriod(t.due||""));r.meals=r.meals.filter(m=>inPeriod(m.date));r.exercises=r.exercises.filter(e=>inPeriod(e.date));
 if(period!=="all")r.contacts=[];
 const total=r.notes.length+r.schedules.length+r.transactions.length+r.contacts.length+r.todos.length+r.meals.length+r.exercises.length;
 if(!total)return emptyHTML("「"+esc(q)+"」は見つかりませんでした。");
 const row=(icon,title,sub,kind,id)=>'<button type="button" class="row" onclick="goSearchResult(\''+kind+"','"+id+'\')">'
  +'<span class="grow u-tal" ><b>'+esc(title)+"</b><small>"+esc(sub)+'</small></span><span class="chev">›</span></button>';
 let h="";
 if(r.notes.length)h+='<div class="card"><h2 class="h2">メモ（'+r.notes.length+'件）</h2>'
  +r.notes.map(n=>row(n.kind==="list"?"☑️":"📝",n.title||"無題のメモ",(n.due?("期限 "+dateLabel(n.due)+(n.dueTime?" "+n.dueTime:"")+(n.todoDone?"・完了":"")+"／"):"")+notePlainText(n).slice(0,60),"note",n.id)).join("")+"</div>";
 if(r.schedules.length)h+='<div class="card"><h2 class="h2">予定（'+r.schedules.length+'件）</h2>'
  +r.schedules.map(x=>row("📅",x.title,dateLabel(x.date)+(x.time?" "+x.time:"")+(x.memo?"・"+x.memo:""),"schedule",x.id)).join("")+"</div>";
 if(r.transactions.length)h+='<div class="card"><h2 class="h2">お金（'+r.transactions.length+'件）</h2>'
  +r.transactions.map(t=>{
    const cat=t.type==="transfer"?null:byId(t.type==="income"?data.incomeCats:data.expenseCats,t.categoryId);
    const hl=t.type==="expense"?finHighlightEmoji(cat?cat.name:"",t.memo):"";
    const title=(hl?hl+" ":"")+(cat?cat.name:t.type==="transfer"?"振替":"その他")+" "+yen(t.amount);
    return row("👛",title,dateLabel(t.date)+"・"+accName(t.accountId)+(t.memo?"・"+t.memo:""),"transaction",t.id)}).join("")+"</div>";
 if(r.contacts.length)h+='<div class="card"><h2 class="h2">連絡帳（'+r.contacts.length+'件）</h2>'
  +r.contacts.map(c=>row("👤",c.name,(c.phone||"電話番号なし")+(c.memo?"・"+c.memo:""),"contact",c.id)).join("")+"</div>";
 if(r.todos.length)h+='<div class="card"><h2 class="h2">Todo（'+r.todos.length+'件）</h2>'
  +r.todos.map(t=>row(t.done?"✅":"⬜",t.text,(t.done?"完了":"未完了")+(t.due?"・期限 "+dateLabel(t.due)+(t.dueTime?" "+t.dueTime:""):""),"todo",t.id)).join("")+"</div>";
 if(r.meals.length)h+='<div class="card"><h2 class="h2">食事（'+r.meals.length+'件）</h2>'
  +r.meals.map(m=>row("🍚",mealTypeName(m.type)+" "+num(mealKcalOf(m))+"kcal",dateLabel(m.date)+"・"+(m.items||[]).map(i=>i.name).join("・"),"meal",m.id)).join("")+"</div>";
 if(r.exercises.length)h+='<div class="card"><h2 class="h2">運動（'+r.exercises.length+'件）</h2>'
  +r.exercises.map(e=>{const t=byId(data.exTypes,e.typeId);return row("🏃",t?t.name:"運動",dateLabel(e.date)+"・"+num(e.kcal||0)+"kcal","exercise",e.id)}).join("")+"</div>";
 return h;
}
function renderSearchResults(){const el=$("search-results");if(el)el.innerHTML=searchResultsHTML()}
function datalistHTML(id,values){
 const uniq=[...new Set((values||[]).map(v=>String(v||"").trim()).filter(Boolean))].slice(0,80);
 return '<datalist id="'+id+'">'+uniq.map(v=>'<option value="'+esc(v)+'"></option>').join("")+"</datalist>";
}
function foodNameSuggestions(){
 return (data.foods||[]).filter(f=>!f.archived).map(f=>f.name)
  .concat(alive(data.meals).flatMap(m=>(m.items||[]).map(i=>i.name)));
}
function memoSuggestions(){
 return alive(data.transactions).map(t=>t.memo).filter(Boolean);
}
function timelineItems(date){
 const items=[];
 for(const o of occurrencesOn(date)){
  items.push({time:o.sched.allDay?"終日":(o.sched.time||"時刻なし"),sort:o.sched.time||"00:00",kind:"予定",title:o.sched.title,sub:schedTimeText(o)+(schedDone(o.sched,date)?"・完了":""),go:"schedule"});
 }
 const mealTime={breakfast:"朝",lunch:"昼",dinner:"夜",snack:"間食"};
 const mealSort={breakfast:"07:00",lunch:"12:00",dinner:"18:00",snack:"15:00"};
 for(const m of alive(data.meals).filter(x=>x.date===date)){
  items.push({time:mealTime[m.type]||"",sort:mealSort[m.type]||"12:00",kind:"食事",title:mealTypeName(m.type)+" "+num(mealKcalOf(m))+"kcal",sub:(m.items||[]).map(i=>i.name).join("・"),go:"meal"});
 }
 for(const e of alive(data.exLogs).filter(x=>x.date===date)){
  const t=byId(data.exTypes,e.typeId);
  items.push({time:"運動",sort:"17:00",kind:"運動",title:(t?t.name:"運動")+" "+num(e.kcal||0)+"kcal",sub:e.kind==="strength"?strengthLabel(e.loadKg,e.reps,e.sets):exMinutesLabel(e.minutes||0),go:"exercise"});
 }
 for(const t of alive(data.transactions).filter(x=>x.date===date)){
  const cat=t.type==="transfer"?null:byId(t.type==="income"?data.incomeCats:data.expenseCats,t.categoryId);
  items.push({time:"お金",sort:"20:00",kind:"お金",title:(cat?cat.name:t.type==="transfer"?"振替":"その他")+" "+yen(t.amount),sub:accName(t.accountId)+(t.memo?"・"+t.memo:""),go:"finance"});
 }
 for(const t of allTodoItems().filter(x=>x.due===date)){
  items.push({time:t.dueTime||"期限",sort:t.dueTime||"09:00",kind:"Todo",title:t.text,sub:t.done?"完了":"未完了",go:"todo"});
 }
 const cups=waterCupsOn(date);
 if(cups)items.push({time:"水",sort:"21:00",kind:"水",title:cups+"杯",sub:"目安 "+waterTarget().cups+"杯",go:"exercise"});
 for(const w of (data.weights||[]).filter(x=>x.date===date)){
  items.push({time:"体重",sort:"06:00",kind:"体重",title:w.kg+"kg",sub:"",go:"exercise"});
 }
 return items.sort((a,b)=>a.sort.localeCompare(b.sort));
}
const TIMELINE_FILTERS=[
 ["all","すべて"],["schedule","予定"],["meal","食事"],["exercise","運動"],["finance","お金"],["health","体調"],["todo","Todo"]
];
function timelineItemsFiltered(date,filter){
 const items=timelineItems(date);
 if(!filter||filter==="all")return items;
 const kinds={schedule:["予定"],meal:["食事"],exercise:["運動"],finance:["お金"],health:["水","体重"],todo:["Todo"]};
 const allowed=kinds[filter]||[];
 return items.filter(it=>allowed.includes(it.kind));
}

function recordDots(date){
 const dots=[];
 if(alive(data.meals).some(m=>m.date===date))dots.push("#d3ae4e");
 if(alive(data.exLogs).some(e=>e.date===date))dots.push("#3da97c");
 if(alive(data.transactions).some(t=>t.date===date))dots.push("#3d9dbd");
 if(occurrencesOn(date).length)dots.push("#8a76d6");
 return dots;
}
function openSchedFormOn(date){
 tab="schedule";ui.schedView="list";ui.schedDetail=null;ui.schedMenuOpen=false;
 ui.schedForm=null;ensureSchedForm();
 ui.schedForm.date=date;ui.schedForm.endDate=date;
 ui.schedCalTarget="start";ui.schedCalOpen=false;ui.calMonth=date.slice(0,7);
 ui.schedFormOpen=true;ui._focusId="sf-title";render();window.scrollTo(0,0);
}
function timelineDayTap(date){
 ui.timelineDate=date;ui.timelineMonth=date.slice(0,7);
 if(!timelineItems(date).length){openSchedFormOn(date);return}
 render();
}



function applyPresetSet617(){try{var a=JSON.parse(localStorage.getItem("mylife-arrange-lab")||"null");if(a&&a._set617)return;if(!a)a={slotA:"focus",slotB:"simple",slotC:"icons",slotD:"record",active:"slotA"};var v={iconsA:["日付・時刻","朝の確認リスト","NOW","今日の進み具合","予定","メモ帳","一言"],iconsB:["天気","クイックメモ","予定","食事","連絡帳","設定"],iconsC:["今日の進み具合","水","体調・睡眠","運動","傾向と対策"],iconsD:["かんたん入力","簡易家計簿","小口現金","お金"],names:{A:"Main",B:"Normal",C:"Health",D:"Money",E:"Memo"}};a.iconsA=v.iconsA;a.iconsB=v.iconsB;a.iconsC=v.iconsC;a.iconsD=v.iconsD;a.names=v.names;a._set617=1;localStorage.setItem("mylife-arrange-lab",JSON.stringify(a))}catch(e){}}
function closePresetList(){ui.presetList=false;render()}
function presetDockTap(L){try{var a=JSON.parse(localStorage.getItem("mylife-arrange-lab")||"null")||{};if(a.active==="slot"+L){ui.presetList=true;render()}else setArrangeSlot(L)}catch(e){setArrangeSlot(L)}}
function presetListHTML(){var a={};try{a=JSON.parse(localStorage.getItem("mylife-arrange-lab")||"null")||{}}catch(e){}
 const P={standard:"標準",icons:"アイコン優先",focus:"今日フォーカス",record:"記録重視",simple:"シンプル"};
 const rows=["A","B","C","D","E"].map(function(L){var name=(a.names&&a.names[L])||({A:"Main",B:"Normal",C:"Health",D:"Money",E:"Memo"}[L]);var cnt=Array.isArray(a["icons"+L])?a["icons"+L].length:0;var cur=a.active==="slot"+L;
  return '<button type="button" class="btn full u-m4" onclick="ui.presetList=false;setArrangeSlot(\''+L+'\')"><span class="folder-pick-main">'+esc(name)+(cur?" ✓":"")+'</span><span class="folder-pick-sub">'+esc(P[a["slot"+L]]||"")+"・"+cnt+'件</span></button>'}).join("");
 return editSheetHTML("配置を選ぶ","closePresetList()",rows+'<button type="button" class="btn full" onclick="location.href=\'arrange-lab.html?v='+APP_VERSION+'\'">配置を編集</button>')}

function setArrangeSlot(L){try{var a=JSON.parse(localStorage.getItem("mylife-arrange-lab")||"null")||{};a.active="slot"+L;localStorage.setItem("mylife-arrange-lab",JSON.stringify(a));toast("配置 "+((a.names&&a.names[L])||({A:"Main",B:"Normal",C:"Health",D:"Money",E:"Memo"}[L]))+" に切り替えました");render()}catch(e){}}
