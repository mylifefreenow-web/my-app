function wizFinanceNeed(){
 const w=ui.wiz;if(!w||w.cat!=="finance")return null;
 const a=w.a;
 if(a.categoryId==="__rent")return{accountId:a.accountId||"bank",amount:(Number(a.rent)||0)+(Number(a.kanri)||0),switchable:true};
 if(a.kind==="paypay"&&a.paypayKind==="charge")return{accountId:"bank",amount:Number(a.amount)||0,switchable:false};
 if(a.kind==="pasmo")return{accountId:"cash",amount:Number(a.amount)||0,switchable:false};
 if(a.kind==="transfer")return{accountId:transferSourceId(a.accountId,a.toAccountId),amount:Number(a.amount)||0,switchable:!isCashOnlyChargeAccount(a.toAccountId)};
 if(a.kind==="paypay"&&a.paypayKind==="friendOut")return{accountId:"paypay",amount:Number(a.amount)||0,switchable:false,topup:true};
 if(a.kind==="expense")return{accountId:a.accountId,amount:Number(a.amount)||0,switchable:true,topup:a.accountId==="paypay"};
 return null;
}
function wizFixAccount(id){if(ui.wiz){ui.wiz.a.accountId=ui.wiz.a.kind==="transfer"?transferSourceId(id,ui.wiz.a.toAccountId):id;render()}}
function wizBalanceFixHTML(){
 const need=wizFinanceNeed();
 if(!need)return"";
 return balanceFixHTML("wiz",need.accountId,need.amount,"",need.switchable?"wizFixAccount":null,{paypayTopup:!!need.topup});
}
function wizSave(){
 const w=ui.wiz,a=w.a;markStage({schedule:87,meal:88,finance:89}[w.cat]||0);
 if(w.cat==="schedule"){
  if(!schedOverlapConfirm(a.date,a.time,a.endTime,"",()=>wizSave()))return;
  const _ws={id:uid(),title:a.title,date:a.date,time:a.time||"",endTime:a.endTime||"",catId:a.catId,repeat:a.repeat||"none",memo:a.memo||"",doneDates:[],deletedAt:null,notifyIds:[]};
  data.schedules.push(_ws);syncScheduleNotify(_ws);
  bumpUsage("schedCats",a.catId);
 }
 if(w.cat==="meal"){
  data.meals.push({id:uid(),date:a.date,type:a.type,items:JSON.parse(JSON.stringify(a.items||[])),
   price:0,accountId:"",txId:"",deletedAt:null});
  for(const i of a.items||[])if(i.foodId)bumpUsage("foods",i.foodId);
 }
 if(w.cat==="exercise"){
  data.exLogs.push({id:uid(),date:today(),kind:a.kind,typeId:a.typeId,
   minutes:a.kind==="strength"?0:Number(a.minutes)||0,loadKg:Number(a.loadKg)||0,
   sets:Number(a.sets)||0,reps:Number(a.reps)||0,kcal:wizExKcal(),deletedAt:null});
   if(a.kind==="strength")rememberStrengthLoad(a.typeId,a.loadKg);
  bumpUsage("exTypes",a.typeId);
 }
 if(w.cat==="finance"&&a.kind==="debit"){
  debitsData().push({id:uid(),name:(a.debitName||"引き落とし").trim()||"引き落とし",
   day:Math.min(31,Math.max(1,Math.round(Number(a.debitDay))||1)),
   amount:Math.round(Number(a.amount)||0),accountId:debitAccountId(a.accountId)});
  save();w.done=true;celebrate("引き落とし日を登録しました");render();return;
 }
 if(w.cat==="finance"&&a.kind==="debt"){
  const amount=Math.round(Number(a.amount)||0);
  if(!(amount>0)){alert("金額を入力してください");return}
  debtData().payments.push({id:uid(),date:today(),amount,memo:a.memo||""});
  save();w.done=true;
  celebrate(debtStats().remain<=0?"完済しました⭐":"返済を記録しました（残り"+yen(debtStats().remain)+"）");
  render();return;
 }
 if(w.cat==="finance"){
  let rec=null;
  if(a.categoryId==="__rent"){
   const rentCat=data.expenseCats.find(c=>c.name==="家賃"),kanriCat=data.expenseCats.find(c=>c.name==="管理費");
   const split=[];if(a.rent>0)split.push({categoryId:rentCat.id,amount:a.rent});
   if(a.kanri>0)split.push({categoryId:kanriCat.id,amount:a.kanri});
   rec={type:"expense",date:today(),amount:(a.rent||0)+(a.kanri||0),categoryId:rentCat.id,
    accountId:a.accountId||"bank",toAccountId:"",memo:"家賃・管理費一括引き落とし"+(a.memo?"（"+a.memo+"）":""),split};
  }else if(a.kind==="paypay"&&a.paypayKind==="charge")
   rec={type:"transfer",date:today(),amount:a.amount,categoryId:"",accountId:"bank",toAccountId:"paypay",memo:"PayPay手動チャージ",split:null};
  else if(a.kind==="pasmo")
   rec={type:"transfer",date:today(),amount:a.amount,categoryId:"",accountId:"cash",toAccountId:"pasmo",memo:"PASMOチャージ（現金）",split:null};
  else if(a.kind==="transfer")
   rec={type:"transfer",date:today(),amount:a.amount,categoryId:"",accountId:transferSourceId(a.accountId,a.toAccountId),toAccountId:a.toAccountId,memo:"",split:null};
  else if(a.kind==="paypay"&&(a.paypayKind==="friendOut"||a.paypayKind==="friendIn")){
   const income=a.paypayKind==="friendIn";
   const cat=income?(data.incomeCats.find(c=>c.name==="その他")||data.incomeCats[0])
                   :(data.expenseCats.find(c=>c.name==="その他")||data.expenseCats[0]);
   rec={type:income?"income":"expense",date:today(),amount:a.amount,categoryId:cat.id,accountId:"paypay",toAccountId:"",
    memo:(income?"友達からPayPay送金":"友達へPayPay送金")+(a.friendName?"（"+a.friendName+"）":""),split:null};
  }else
   rec={type:a.kind,date:today(),amount:a.amount,categoryId:a.categoryId,accountId:a.accountId,toAccountId:"",memo:a.memo||"",split:null};
  let topupRec=null;
  if(ui.paypayTopupCtx==="wiz"&&rec.type==="expense"&&rec.accountId==="paypay"){
   const t=preparePaypayTopup("wiz",rec.amount,"",rec.date);if(!t)return;topupRec=t.rec;
  }
  if(!topupRec&&!validateTxBalance(rec,"",{ctx:"wiz"}))return;
  if(topupRec)data.transactions.push({id:uid(),...topupRec,deletedAt:null});
  data.transactions.push({id:uid(),...rec,deletedAt:null});
  if(rec.split)for(const sp of rec.split)bumpUsage("expenseCats",sp.categoryId);
  else if(rec.categoryId)bumpUsage(rec.type==="income"?"incomeCats":"expenseCats",rec.categoryId);
  bumpUsage("accounts",rec.accountId);
 }
 if(w.cat==="memo"){
  let fid=a.folderId;
  if(fid==="__new"||!validFolderId(fid,"memo")){
   const name=(a.newFolderName||"").trim()||"メモ";
   const existing=data.folders.find(f=>!f.deletedAt&&folderScope(f)==="memo"&&f.name===name&&!f.parentId);
   if(existing)fid=existing.id;
   else{const f={id:uid(),name,parentId:"",scope:"memo",deletedAt:null};data.folders.push(f);fid=f.id}
  }
  data.notes.push({id:uid(),folderId:fid,title:a.title||"",body:a.body||"",html:"",kind:"note",items:[],
   stars:0,pinned:false,archived:false,locked:false,tags:[],color:"",catId:"",
   sortOrder:nextMemoSortOrder(fid),updatedAt:Date.now(),deletedAt:null,
   due:a.due||"",dueTime:"",todoDone:false});
 }
 if(w.cat==="todo")data.todos.push({id:uid(),folderId:a.folderId||"",text:a.text||"",due:a.due||"",dueTime:a.dueTime||"",done:false,stars:0,sortOrder:nextTodoSortOrder(a.folderId||""),deletedAt:null,updatedAt:Date.now()});
 if(w.cat==="contact"){
  let fid=a.folderId;
  if(fid==="__new"||!validFolderId(fid,"contacts")){
   const name=(a.newFolderName||"").trim()||"連絡帳";
   const existing=data.folders.find(f=>!f.deletedAt&&folderScope(f)==="contacts"&&f.name===name&&!f.parentId);
   if(existing)fid=existing.id;
   else{const f={id:uid(),name,parentId:"",scope:"contacts",deletedAt:null};data.folders.push(f);fid=f.id}
  }
  data.contacts.push({id:uid(),folderId:fid,name:a.name||"",phone:a.phone||"",address:"",hours:"",person:"",url:"",fareOneWay:null,memo:a.memo||"",stars:0,deletedAt:null,updatedAt:Date.now()});
 }
 save();w.done=true;celebrate("記録しました");render();
}
function wizFinPreview(){
 const a=ui.wiz.a,step=wizStep();
 const typed=parseNumberJP(ui.wizTyping);
 let amount=Number(a.amount)||0;
 if(a.categoryId==="__rent")amount=(Number(a.rent)||0)+(Number(a.kanri)||0);
 if(step.key==="amount"&&typed!==null)amount=typed;
 if(step.key==="rent"&&typed!==null)amount=typed+(Number(a.kanri)||0);
 if(step.key==="kanri"&&typed!==null)amount=(Number(a.rent)||0)+typed;
 let rec=null,label="",sub="";
 if(a.kind==="paypay"&&a.paypayKind==="charge"){
  rec={type:"transfer",amount,accountId:"bank",toAccountId:"paypay"};
  label="PayPayチャージ "+yen(amount);
  sub="PayPay残高："+yen(balanceOf("paypay"))+" → 記録後";
  return{label,value:yen(previewBalance("paypay",rec,"")),sub};
 }
 if(a.kind==="pasmo"){
  rec={type:"transfer",amount,accountId:"cash",toAccountId:"pasmo"};
  label="PASMOチャージ "+yen(amount);
  sub="PASMO残高："+yen(balanceOf("pasmo"))+" → 記録後";
  return{label,value:yen(previewBalance("pasmo",rec,"")),sub};
 }
 if(a.kind==="transfer"){
  rec={type:"transfer",amount,accountId:transferSourceId(a.accountId||"bank",a.toAccountId||"paypay"),toAccountId:a.toAccountId||"paypay"};
  label="振替 "+yen(amount);
  sub=accName(rec.accountId)+" → "+accName(rec.toAccountId);
  return{label,value:yen(previewBalance(rec.accountId,rec,"")),sub};
 }
 const income=a.kind==="income"||(a.kind==="paypay"&&a.paypayKind==="friendIn");
 const accountId=a.kind==="paypay"?"paypay":(a.accountId||(income?"bank":"paypay"));
 rec={type:income?"income":"expense",amount,accountId,toAccountId:""};
 label=(income?"収入 ":"支出 ")+yen(amount);
 sub=accName(accountId)+"残高："+yen(balanceOf(accountId))+" → 記録後";
 return{label,value:yen(previewBalance(accountId,rec,"")),sub};
}
function wizBarHTML(){
 const w=ui.wiz;if(!w||w.done||!w.cat)return"";
 const a=w.a,step=wizStep();
 if(w.cat==="meal"&&["items","confirm"].includes(step.key)){
  return liveBarHTML("kcal","いまの合計",num(wizMealKcal())+" kcal",
   mealTypeName(a.type||"lunch")+"・"+(a.items?a.items.length:0)+"品");
 }
 if(w.cat==="exercise"&&a.typeId){
  const t=byId(data.exTypes,a.typeId);
  const typed=parseNumberJP(ui.wizTyping);
  let kcal=wizExKcal();
  if(step.key==="minutes"&&typed!==null&&t)kcal=exerciseKcal(t,typed,0,0,0);
  if(step.key==="loadKg"&&typed!==null&&t)kcal=exerciseKcal(t,0,typed,Number(a.sets)||3,Number(a.reps)||10);
  return liveBarHTML("kcal","消費カロリー（推定）",num(kcal)+" kcal",(t?t.name:""));
 }
 if(w.cat==="finance"&&a.kind&&a.kind!=="shopping"&&a.kind!=="receipt"&&a.kind!=="debit"&&
    ["amount","rent","kanri","accountId","toAccountId","confirm"].includes(step.key)){
  const pv=wizFinPreview();
  return liveBarHTML("money",pv.label,pv.value,pv.sub);
 }
 return"";
}
function updateWizBar(){
 const bar=$("livebar");
 if(!bar){if(wizBarHTML())render();return}
 const w=ui.wiz;if(!w)return;
 const a=w.a,step=wizStep();
 if(w.cat==="meal"){
  setLiveBar(null,num(wizMealKcal())+" kcal",
   mealTypeName(a.type||"lunch")+"・"+(a.items?a.items.length:0)+"品");
 }else if(w.cat==="exercise"){
  const t=byId(data.exTypes,a.typeId),typed=parseNumberJP(ui.wizTyping);
  let kcal=wizExKcal();
  if(step.key==="minutes"&&typed!==null&&t)kcal=exerciseKcal(t,typed,0,0,0);
  if(step.key==="loadKg"&&typed!==null&&t)kcal=exerciseKcal(t,0,typed,Number(a.sets)||3,Number(a.reps)||10);
  setLiveBar(null,num(kcal)+" kcal",(t?t.name:""));
 }else if(w.cat==="finance"){
  const pv=wizFinPreview();setLiveBar(pv.label,pv.value,pv.sub);
 }
}
function wizHTML(){
 const w=ui.wiz;if(!w)return"";
 if(w.done){
  const dest={schedule:["schedule","予定ページへ"],meal:["meal","食事ページへ"],
   exercise:["exercise","運動ページへ"],finance:["finance","お金へ"],
   memo:["memo","メモページへ"],todo:["todo","Todoページへ"],
   contact:["contacts","連絡帳へ"]}[w.cat];
  const cur=WIZ_CATS.find(c=>c[0]===w.cat);
  return '<div class="mt-12">'+noticeBubbleHTML(saveFailed?[SAVE_FAIL_TEXT,"バックアップを残してね"]:["記録しました⭐","続けて記録する？"])
   +'<div class="btns u-mt14" ><button class="btn primary" onclick="startWizard(\''+w.cat+'\')">続けて'+(cur?cur[1]:"記録")+'を記録</button>'
   +(dest?'<button class="btn" onclick="ui.wiz=null;go(\''+dest[0]+'\')">'+dest[1]+"</button>":"")
   +'</div>'
      +((ui.wizQueue&&ui.wizQueue.length)?'<button class="btn primary full mt-18" onclick="wizNextQueued()">次は'+(WIZ_CATS.find(c=>c[0]===ui.wizQueue[0])||[])[1]+'を記録 ›</button>':"")
   +'<p class="muted margin-section">他のカテゴリ</p>' 
   +'<label class="field"><span>他のカテゴリ</span><select onchange="if(this.value)startWizard(this.value)"><option value="">選択してください</option>'+WIZ_CATS.filter(c=>c[0]!==w.cat).map(c=>'<option value="'+c[0]+'">'+c[1]+'</option>').join("")+'</select></label>'
   +(ui.wizSuggestSkip?"":'<div class="card card-outline-bg"><b>次はどうする？</b><p class="margin-6">'
     +(w.cat==="exercise"?"一服する時間かな":w.cat==="meal"?"今日の予定を確認する？":w.cat==="schedule"?"Todoも追加する？":"続けて記録する？")
     +'</p><div class="btns"><button class="btn" onclick="ui.wizSuggestSkip=true;render()">スキップ</button></div></div>')
   +'<button class="btn full mt-18" onclick="ui.wiz=null;go(\'home\')">終わる</button></div>';
 }
 const steps=wizSteps(),step=steps[Math.min(w.i,steps.length-1)];
 let wizNextBtn="";
 let h='<div class="mt-12">'+noticeBubbleHTML([step.q]);
 h+='<p class="muted u-mt8">ステップ '+(Math.min(w.i,steps.length-1)+1)+" / "+steps.length
  +((ui.wizQueue&&ui.wizQueue.length)?"　あと"+ui.wizQueue.length+"つ":"")+"</p>";
 if(step.type==="choice"||step.type==="date"){
  const opts=step.options||[];
  h+='<div class="'+(step.scroll?"scrollrow":"chips")+' mt-10">'
   +opts.map(o=>'<button type="button" class="chip" style="--c:'+(o.color||"#c05a55")+'" onclick="wizPick(\''+o.id+'\')">'+esc(o.label)+"</button>").join("")+"</div>";
  if(step.type==="date"){
   h+='<div class="btns u-mt8" ><input type="date" id="wiz-date" class="field-flex-160">'
     +'</div>';
   wizNextBtn='<button class="btn primary" onclick="const v=document.getElementById(\'wiz-date\').value;if(v)wizPick(v);else alert(\'日付を選んでください\')">次へ ›</button>';
  }
 }
 if(step.type==="time"){
  const pending=(ui.wizHour===undefined?null:ui.wizHour);
  h+='<p class="muted u-mt8">'+(pending===null?"まず時を選んでね（今の時間から表示してるよ）":pending+"時だね。そのままでよければ下のボタン、分は+15分などで選んでね")+'</p>';
  h+=timePickerHTML("","wizPickHour(","wizPickMinute(","wizPickNoTime()",pending);
  if(pending!==null)wizNextBtn='<button class="btn primary" onclick="wizPickMinute(0)">'+pending+':00で次へ ›</button>';
 }
 if(step.type==="multiFood"){
  const items=w.a.items||[];

  if(data.mealSets.length)h+='<div class="field"><span>セットから選ぶ（タップで反映）'+helpBtn("mealSet")+'</span>'+helpBox("mealSet")+mealSetCardsHTML("wizApplySet")+"</div>";
  h+='<label class="field"><span>食品を検索</span><input type="search" value="'+esc(ui.foodQ||"")+'" placeholder="名前で絞る" oninput="ui.foodQ=this.value;render()"></label>';
  const foods=data.foods.filter(x=>!x.archived&&(!(ui.foodQ||"").trim()||(x.name||"").includes((ui.foodQ||"").trim()))),groups=[];
  for(const f of foods){const g=f.group||"食べ物";if(!groups.includes(g))groups.push(g)}
  groups.sort((x,y)=>{const order=["食べ物","飲み物"];const ix=order.indexOf(x),iy=order.indexOf(y);
   return (ix<0?99:ix)-(iy<0?99:iy)||x.localeCompare(y,"ja")});
  h+=groups.map((g,gi)=>'<details class="acc card-outline-margin"'
   +"><summary>"+(g==="飲み物"?"🥤 ":g==="食べ物"?"🍚 ":"📦 ")+esc(g)+"（"+foods.filter(f=>(f.group||"食べ物")===g).length+"件）</summary><div class=\"inner\"><div class=\"chips\">"
   +foods.filter(f=>(f.group||"食べ物")===g).map(f=>{
     const sel=items.find(i=>i.foodId===f.id);
     return '<button type="button" class="chip'+(sel?" on":"")+' chip-blue2" onclick="wizToggleFood(\''+f.id+'\')">'
      +esc(f.name)+" "+f.kcal+"kcal"+(sel?" ×"+sel.qty:"")+"</button>"}).join("")
   +"</div></div></details>").join("");
  if(items.length)h+='<p class="muted">選んだもの：'+items.map(i=>esc(i.name)+(i.qty!==1?"×"+i.qty:"")).join("、")+"</p>";
  wizNextBtn='<button class="btn primary" onclick="wizFoodNext()">次へ ›</button>';
 }
 if(step.type==="text"||step.type==="number"){
  if(step.options&&step.options.length)h+='<div class="'+(step.scroll?"scrollrow":"chips")+' mt-10">'
   +step.options.map(o=>'<button type="button" class="chip" style="--c:'+(o.color||"#d3ae4e")+'" onclick="wizPick('+o.id+')">'+esc(o.label)+"</button>").join("")+"</div>";
  h+='<div class="btns u-mt8" ><input type="'+(step.unit==="円"?"text":step.type==="number"?"number":"text")+'"'+(step.unit==="円"?' inputmode="numeric"':"")+' id="wiz-input" aria-label="入力" placeholder="'+esc(step.placeholder||(step.unit?"例：850":""))+'" class="field-flex-150" oninput="ui.wizTyping='+(step.unit==="円"?"fmtMoney(this)":"this.value")+';updateWizBar()">'
   +'</div>';
  wizNextBtn='<button class="btn primary" onclick="wizNextText()">次へ ›</button>';

 }
 if(step.type==="confirm"){
  h+='<div class="card card-outline-top">'
   +wizSummary().map(l=>"<p class='wiz-line'>・"+esc(l)+"</p>").join("")
   +wizBalanceFixHTML()
   +'</div>';
  wizNextBtn='<button class="btn primary" onclick="wizSave()">✅ 登録する</button>';
 }
 const partial=wizSummary().filter(l=>l&&!/：$/.test(l)&&!/0円|0kcal|0分|期限：なし/.test(l));
 if(partial.length&&step.type!=="confirm")
  h+='<div class="card card-outline-bg-12"><b>いま入力したもの</b>' 
   +partial.map(l=>"<p class='wiz-line'>・"+esc(l)+"</p>").join("")+"</div>";
 h+='<div class="wiz-nav wiz-nav-bottom">'
  +(w.i>0?'<button class="btn" onclick="wizBack()">‹ 戻る</button>':'<span></span>')
  +'<button class="btn" onclick="wizCancel()">キャンセル</button>'
  +(wizNextBtn||(step.optional?'<button class="btn" onclick="wizSkip()">スキップ</button>':'<span></span>'))
  +'</div>'
  +(step.optional&&wizNextBtn?'<button class="btn full u-mt8"  onclick="wizSkip()">スキップ</button>':"");
 return h+wizBarHTML()+"</div>";
}

/* ---------- メモ帳＆Todo＆連絡帳（v3.0.0: メモ帳設計に作り替え） ---------- */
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
/* ★5段階の重要度 */
