function draftHTML(){
 const d=ui.draft;
 if(d.kind==="finance"){
  const cats=sortByUsage((d.data.type==="income"?data.incomeCats:data.expenseCats).filter(c=>!c.archived),d.data.type==="income"?"incomeCats":"expenseCats");
  const accs=data.accounts.filter(a=>!a.archived&&finAccountIds({type:d.data.type,categoryId:d.data.categoryId,accountId:d.data.accountId,id:"draft"}).includes(a.id));
  const bal=balanceOf(d.data.accountId);
  const after=d.data.type==="income"?bal+d.data.amount:bal-d.data.amount;
  const short=d.data.type==="expense"&&d.data.accountId!=="credit"&&after<0;
  return '<div class="mt-12">'+noticeBubbleHTML(["こう記録するね！違ったらタップで直してね"])
   +'<div class="card card-outline-top">'
   +'<label>種類<select onchange="draftSetType(this.value)"><option value="expense"'+(d.data.type==="expense"?" selected":"")+'>支出</option><option value="income"'+(d.data.type==="income"?" selected":"")+'>収入</option></select></label>'
   +'<label class="field"><span>金額（円）</span><input type="text" inputmode="numeric" value="'+esc(fmtAmt(d.data.amount))+'" oninput="fmtMoney(this)" onchange="draftSetAmount(this.value)"></label>'
   +'<label class="field"><span>カテゴリ</span><select onchange="draftSetCat(this.value)"><option value="">選択してください</option>'+cats.map(c=>'<option value="'+c.id+'"'+(d.data.categoryId===c.id?" selected":"")+">"+esc(c.name)+"</option>").join("")+"</select></label>" 
   +(d.askAccount
     ?'<div class="warn-box">'
      +'<b class="font-17">💴 '+(d.data.type==="income"?"入金先はどれ？":"支払いはどれ？")+'</b>'
      +'<p class="muted margin-note">口座・引き落とし・PayPayなどから選んでね。前回の口座を選んでいます。</p>'
      +'<select onchange="draftSetAcc(this.value)"><option value="">選択してください</option>'+accs.map(a=>'<option value="'+a.id+'"'+(d.data.accountId===a.id?" selected":"")+">"+esc(a.name)+" "+(a.id==="credit"?"あと払い":yen(balanceOf(a.id)))+"</option>").join("")+"</select>" 
      +(d.accountChosen?'<p class="strong-top6">✓ '+esc(accName(d.data.accountId))+'で記録します</p>':"")
      +'</div>'
     :'<div class="field"><span>'+(d.data.type==="income"?"入金先":"支払い口座")+'</span>'+'<select onchange="draftSetAcc(this.value)"><option value="">選択してください</option>'+accs.map(a=>'<option value="'+a.id+'"'+(d.data.accountId===a.id?" selected":"")+">"+esc(a.name)+" "+(a.id==="credit"?"あと払い":yen(balanceOf(a.id)))+"</option>").join("")+"</select>" +'</div>')
   +'<label class="field"><span>メモ（店名・品名）</span><input type="text" value="'+esc(d.data.memo||"")+'" onchange="draftSetMemo(this.value)"></label>'
   +'<p class="muted u-m6" >'+dateLabel(d.data.date)+'・'+esc(accName(d.data.accountId))+'残高 '+yen(bal)+' → 記録後 <b class="'+(short?"neg":"")+'">'+yen(after)+'</b>'+(short?'（残高が足りません）':'')+'</p>'
   +balanceFixHTML("draft",d.data.accountId,d.data.type==="expense"?d.data.amount:0,"","draftSetAcc",{paypayTopup:d.data.type==="expense"})
   +(d.keyword?'<p class="muted u-m6" >キーワード「'+esc(d.keyword)+'」で読み取ったよ</p>':"")
   +(d.learned?'<p class="muted u-m6" >前に直してくれた組み合わせで読み取ったよ</p>':"")
   +'<div class="btns"><button class="btn primary wiz-main" onclick="saveDraft()">'+(d.askAccount&&!d.accountChosen?"この支払いで保存":"この内容で保存")+'</button>'
   +'<button class="btn" onclick="markStageSave(90);ui.draft=null;render()">キャンセル</button></div></div></div>';
 }
 if(d.kind==="sagyoshoChoice"){
  return '<div class="mt-12">'+noticeBubbleHTML(d.lines)
   +'<div class="btns col-top">'
   +'<button class="btn primary full btn-tall-64" onclick="chooseSagyosho(\'schedule\')">📅 予定を記録</button>'
   +'<button class="btn full btn-tall-64" onclick="chooseSagyosho(\'income\')">👛 工賃をお金へ</button>'
   +'<button class="btn full" onclick="markStageSave(90);ui.draft=null;render()">キャンセル</button></div></div>';
 }
 if(d.kind==="info"){
  return '<div class="mt-12">'+noticeBubbleHTML(d.lines.filter(Boolean))
   +'<div class="btns u-mt10" >'
   +(d.data.action?'<button class="btn primary" onclick="infoDraftAction(\''+d.data.action+'\')">'+esc(d.data.label||"開く")+'</button>':"")
   +'<button class="btn" onclick="ui.draft=null;render()">閉じる</button></div></div>';
 }
 return '<div class="mt-12">'+noticeBubbleHTML(["こう読み取りました！"])
  +'<div class="card card-outline-top">'
  +d.lines.filter(Boolean).map(l=>"<p class='wiz-line'>・"+esc(l)+"</p>").join("")
  +'<div class="btns"><button class="btn primary wiz-main" onclick="saveDraft()">この内容で保存</button>'
  +'<button class="btn" onclick="markStageSave(90);ui.draft=null;render()">キャンセル</button></div></div></div>';
}
function saveDraft(){
 const d=ui.draft;if(!d)return;
 if(d.kind==="contact"){
  const fid=ensureContactFolder();
  data.contacts.push({id:uid(),folderId:fid,...d.data,stars:0,deletedAt:null,updatedAt:Date.now()});
  ui.contactFolderId=fid;tab="contacts";
 }
 else if(d.kind==="info"){ui.draft=null;render();return}
 else if(d.kind==="debit"){debitsData().push({id:uid(),name:d.data.name,day:d.data.day,amount:d.data.amount,accountId:debitAccountId(d.data.accountId)});tab="finance";}
 else if(d.kind==="debtpay"){
  debtData().payments.push({id:uid(),date:d.data.date,amount:d.data.amount,memo:d.data.memo||""});
  ui.finTab="debt";tab="finance";
 }
 else if(d.kind==="note")data.notes.push({id:uid(),folderId:defaultNoteFolderId(),title:d.data.title,body:d.data.body,
  html:"",kind:"note",items:[],url:"",stars:0,pinned:false,archived:false,locked:false,tags:[],color:"",catId:"",
  sortOrder:nextMemoSortOrder(defaultNoteFolderId()),updatedAt:Date.now(),deletedAt:null,
  due:d.data.due||"",dueTime:"",todoDone:false});
 else if(d.kind==="todo"){
  data.todos.push({id:uid(),folderId:validFolderId(ui.todoFolderId,"memo")?ui.todoFolderId:"",...d.data,done:false,stars:0,sortOrder:nextTodoSortOrder(validFolderId(ui.todoFolderId,"memo")?ui.todoFolderId:""),deletedAt:null,updatedAt:Date.now()});
  tab="todo";rememberMemoTodoSide("todo");
 }
 else if(d.kind==="transfer"||d.kind==="finance"){markStage(89);
  const cat=d.data.categoryId||(d.data.type==="income"?data.incomeCats.at(-1).id:data.expenseCats.at(-1).id);
  if(!(Number(d.data.amount)>0)){alert("金額を入力してください。登録を中止しました。");return}
  const rec={type:d.data.type,date:d.data.date,amount:Math.round(Number(d.data.amount)),categoryId:d.data.type==="transfer"?"":cat,accountId:d.data.type==="transfer"?transferSourceId(d.data.accountId,d.data.toAccountId):d.data.accountId,toAccountId:d.data.toAccountId||"",memo:d.data.memo||"",split:null};
  let topupRec=null;
  if(ui.paypayTopupCtx==="draft"&&rec.type==="expense"&&rec.accountId==="paypay"){
   const t=preparePaypayTopup("draft",rec.amount,"",rec.date);if(!t)return;topupRec=t.rec;
  }
  if(!topupRec&&!validateTxBalance(rec,"",{ctx:"draft"}))return;
  if(topupRec)data.transactions.push({id:uid(),...topupRec,deletedAt:null});
  data.transactions.push({id:uid(),...rec,deletedAt:null});
  if(rec.categoryId)bumpUsage(rec.type==="income"?"incomeCats":"expenseCats",rec.categoryId);
  bumpUsage("accounts",rec.accountId);
  
 }
 else if(d.kind==="water"){markStage(86,41);const w=waterData();w[d.data.date]=Math.min(30,waterCupsOn(d.data.date)+(Number(d.data.cups)||1));}
 else if(d.kind==="weight"){const ex=data.weights.find(x=>x.date===d.data.date);if(ex)ex.kg=d.data.kg;else data.weights.push({id:uid(),...d.data});}
 else if(d.kind==="exercise"){data.exLogs.push({id:uid(),...d.data,deletedAt:null});if(d.data.kind==="strength")rememberStrengthLoad(d.data.typeId,d.data.loadKg);bumpUsage("exTypes",d.data.typeId)}
 else if(d.kind==="meal"){markStage(88);data.meals.push({id:uid(),...d.data,price:0,accountId:"",txId:"",deletedAt:null});
  for(const i of d.data.items||[])if(i.foodId)bumpUsage("foods",i.foodId)}
 else if(d.kind==="schedule"){markStage(87);const _ns={id:uid(),...d.data,endTime:"",endDate:"",allDay:false,color:"",repeat:"none",skipHolidays:false,memo:"",doneDates:[],deletedAt:null,notifyIds:[]};data.schedules.push(_ns);syncScheduleNotify(_ns);bumpUsage("schedCats",d.data.catId)}
 ui.draft=null;save();celebrate("記録しました");render();
}

/* ---------- かんたん入力段階フォーム ---------- */
const WIZ_CATS=[["schedule","予定","#8a76d6"],["meal","食事","#3da97c"],["exercise","運動","#d96a63"],["finance","お金","#d3ae4e"],["memo","メモ","#3d9dbd"],["todo","Todo","#d3ae4e"],["contact","連絡帳","#d97bb5"]];
function wizCatFromText(text){
 const t=String(text||"").replace(/[\s　、。！!？?]/g,"");
 const map={schedule:["予定","スケジュール"],meal:["食事","ご飯","ごはん","ランチ"],exercise:["運動","筋トレ","有酸素","軽作業"],finance:["家計簿","銀行","お金","収入","支出","レシート","引き落とし","返済"],memo:["メモ"],todo:["todo","Todo","TODO","やること"],contact:["連絡帳","連絡先"]};
 for(const cat in map)if(map[cat].some(w=>t===w))return cat;
 return null;
}
function startWizard(cat){
 ui.wiz={cat:cat||null,i:cat?1:0,a:{},done:false};ui.wizHour=null;
 ui.draft=null;ui.homeOpen="";ui.wizSuggestSkip=false;tab="quickinput";render();window.scrollTo(0,0);
}
function wizNextQueued(){
 const q=ui.wizQueue||[];const next=q.shift();ui.wizQueue=q;
 if(next)startWizard(next);
}
function wizCancel(){markStageSave(90);ui.wiz=null;render()}
function wizBack(){if(!ui.wiz)return;if(ui.wiz.i>0){const steps=wizSteps();ui.wiz.i--;for(let j=ui.wiz.i;j<steps.length;j++)delete ui.wiz.a[steps[j].key];if(ui.wiz.i===0){ui.wiz.cat=null;ui.wiz.a={}}}else ui.wiz=null;render()}
function wizSteps(){
 const w=ui.wiz,a=w.a;
 const catStep={key:"cat",q:"なにを記録する？一言で言ってもいいよ。",type:"choice",
  options:WIZ_CATS.map(([id,label,color])=>({id,label,color}))};
 if(!w.cat)return[catStep];
 const steps=[catStep];
 const accOpts=excludeBank=>sortByUsage(data.accounts.filter(x=>!x.archived&&(!excludeBank||x.id!=="bank")),"accounts")
   .map(x=>({id:x.id,label:x.name,color:x.color}));
 const folderOpts=[{id:"",label:"トップ",color:"#8a99b0"}]
   .concat(aliveFolders("memo").map(f=>({id:f.id,label:folderPath(f.id),color:"#d3ae4e"})));
 if(w.cat==="schedule"){
  steps.push({key:"date",q:"いつの予定？",type:"date",options:[
    {id:today(),label:"今日",color:"#d96a63"},{id:addDays(today(),1),label:"明日",color:"#d3ae4e"},
    {id:addDays(today(),2),label:"明後日",color:"#d3ae4e"},{id:addDays(today(),7),label:"来週",color:"#3da97c"}]});
  steps.push({key:"time",q:"何時から？時を選んでね（分は+15分などで足せるよ。なしでもOK）",type:"time"});
  if(a.time)steps.push({key:"endTime",q:"何時まで？終わりの時を選んでね（なしでもOK）",type:"time",optional:true});
  steps.push({key:"title",q:"予定の名前は？書いてね。",type:"text",placeholder:"入力してください"});
  steps.push({key:"catId",q:"種類はどれ？",type:"choice",
    options:sortByUsage(data.schedCats.filter(c=>!c.archived),"schedCats").map(c=>({id:c.id,label:c.name,color:c.color}))});
  steps.push({key:"repeat",q:"繰り返しは？",type:"choice",options:[
    {id:"none",label:"繰り返しなし",color:"#8a99b0"},{id:"weekly",label:"毎週",color:"#3da97c"},
    {id:"biweekly",label:"2週間ごと",color:"#5b8fd6"},{id:"monthly",label:"毎月",color:"#d3ae4e"},
    {id:"weekdays",label:"平日だけ",color:"#d3ae4e"}]});
  steps.push({key:"memo",q:"メモは？（任意・例：19日働いた分）",type:"text",optional:true,placeholder:"メモ"});
 }
 if(w.cat==="meal"){
  steps.push({key:"date",q:"いつの食事？",type:"choice",options:[
    {id:today(),label:"今日",color:"#d96a63"},{id:addDays(today(),-1),label:"昨日",color:"#d3ae4e"}]});
  steps.push({key:"type",q:"どの食事？",type:"choice",
    options:MEAL_TYPES.map(([id,label])=>({id,label,color:"#3da97c"}))});
  steps.push({key:"items",q:"食べたものをタップしてね。セットも使えるよ。",type:"multiFood"});
 }
 if(w.cat==="exercise"){
  steps.push({key:"kind",q:"有酸素と筋トレ、どっち？",type:"choice",options:[
    {id:"cardio",label:"有酸素",color:"#3da97c"},{id:"strength",label:"筋トレ",color:"#d96a63"}]});
  if(a.kind)steps.push({key:"typeId",q:"種目はどれ？",type:"choice",
    options:sortByUsage(data.exTypes.filter(t=>!t.archived&&t.kind===a.kind),"exTypes")
      .map(t=>({id:t.id,label:t.name+(t.part?"（"+t.part+"）":"")+(a.kind==="strength"?"　"+strengthLoadLabel(t):""),color:a.kind==="cardio"?"#3da97c":"#d96a63"}))});
  if(a.kind==="cardio"&&isLightWorkType(byId(data.exTypes,a.typeId)))
   steps.push({key:"minutes",q:"軽作業は何時間やった？",type:"choice",
    options:LIGHT_WORK_MINUTES.map(m=>({id:m,label:exMinutesLabel(m),color:"#3da97c"}))});
  else if(a.kind==="cardio")steps.push({key:"minutes",q:"何分やった？横にスクロールして選んでね（端数は下の欄へ）",type:"number",unit:"分",scroll:true,
    options:EX_MINUTE_OPTIONS.map(m=>({id:m,label:m+"分",color:"#3da97c"}))});
  if(a.kind==="strength"){
   const prevLoad=lastStrengthLoad(byId(data.exTypes,a.typeId));
   const loadOpts=EX_LOAD_OPTIONS.slice();
   if(prevLoad>0&&!loadOpts.includes(prevLoad))loadOpts.unshift(prevLoad);
   steps.push({key:"loadKg",q:"重量は何kg？"+(prevLoad>0?"（前回は"+prevLoad+"kg）":""),type:"number",unit:"kg",
     options:loadOpts.map(m=>({id:m,label:(m===prevLoad?"前回 ":"")+m+"kg",color:"#d96a63"}))});
   steps.push({key:"reps",q:"何回やった？（1セットの回数）",type:"choice",
     options:[10,20,30,40,50].map(n=>({id:n,label:n+"回",color:"#d96a63"}))});
   steps.push({key:"sets",q:"何セット？",type:"choice",
     options:[1,2,3,4,5].map(n=>({id:n,label:n+"セット",color:"#d96a63"}))});
  }
 }
 if(w.cat==="finance"){
  steps.push({key:"kind",q:"お金のどれを記録する？",type:"choice",options:[
    {id:"income",label:"収入",color:"#3da97c"},{id:"expense",label:"支出",color:"#d96a63"},
    {id:"transfer",label:"振替",color:"#3d9dbd"},{id:"paypay",label:"PayPay",color:"#d96a63"},{id:"pasmo",label:"PASMOチャージ",color:"#3da97c"},
    {id:"shopping",label:"買い物カート",color:"#3da97c"},
    
    {id:"debit",label:"引き落とし日の登録",color:"#8a76d6"},
    {id:"debt",label:"返済を記録",color:"#8a76d6"}]});
  const amtOpts=[]; /* 金額クイックチップは実数と合わないため廃止（v5.8.3） */
  if(a.kind==="income"||a.kind==="expense"){
   const cats=sortByUsage((a.kind==="income"?data.incomeCats:data.expenseCats).filter(c=>!c.archived),a.kind==="income"?"incomeCats":"expenseCats");
   const catOptions=cats.map(c=>({id:c.id,label:c.name,color:c.color}));
   if(a.kind==="expense"&&!["家賃","管理費"].every(n=>{const c=data.expenseCats.find(x=>x.name===n);return !c||c.archived}))
    catOptions.push({id:"__rent",label:"家賃・管理費（一括）",color:"#d3ae4e"});
   steps.push({key:"categoryId",q:(a.kind==="income"?"収入":"支出")+"のカテゴリは？",type:"choice",options:catOptions});
   if(a.categoryId==="__rent"){
    steps.push({key:"rent",q:"家賃はいくら？",type:"number",unit:"円",options:[]});
    steps.push({key:"kanri",q:"管理費はいくら？",type:"number",unit:"円",options:[]});
    steps.push({key:"accountId",q:"引き落とし口座はどこ？",type:"choice",options:accOpts(false)});
    steps.push({key:"memo",q:"メモは？（任意）",type:"text",optional:true,placeholder:"メモ"});
   }else{
    steps.push({key:"amount",q:"金額はいくら？",type:"number",unit:"円",options:amtOpts});
    steps.push({key:"accountId",q:a.kind==="income"?"入金先はどこ？":"支払い口座はどこ？",type:"choice",options:accOpts(false)});
    steps.push({key:"memo",q:"メモは？（任意・例：19日働いた分）",type:"text",optional:true,placeholder:"メモ"});
   }
  }
  if(a.kind==="transfer"){
   steps.push({key:"toAccountId",q:"振替先はどこ？",type:"choice",options:accOpts(false)});
   if(a.toAccountId){
    const cashOnly=isCashOnlyChargeAccount(a.toAccountId);
    steps.push({key:"accountId",q:cashOnly?accName(a.toAccountId)+"は現金のみのチャージだよ。振替元は現金でいい？":"振替元はどこ？",
     type:"choice",options:cashOnly?accOpts(false).filter(o=>o.id==="cash"):accOpts(false)});
   }
   steps.push({key:"amount",q:"金額はいくら？",type:"number",unit:"円",options:amtOpts});
  }
  if(a.kind==="paypay"){
   steps.push({key:"paypayKind",q:"PayPayのどれを記録する？",type:"choice",options:[
    {id:"charge",label:"チャージを記録",color:"#d96a63"},
    {id:"friendOut",label:"友達に送った",color:"#8a76d6"},
    {id:"friendIn",label:"友達から受け取った",color:"#d97bb5"}]});
   if(a.paypayKind==="charge")steps.push({key:"amount",q:"PayPayにいくらチャージした？（銀行口座から）",type:"number",unit:"円",options:amtOpts});
   if(a.paypayKind==="friendOut"||a.paypayKind==="friendIn"){
    steps.push({key:"friendName",q:a.paypayKind==="friendOut"?"誰に送った？（任意）":"誰から受け取った？（任意）",type:"text",optional:true,placeholder:"名前"});
    steps.push({key:"amount",q:"金額はいくら？",type:"number",unit:"円",options:amtOpts});
   }
  }
  if(a.kind==="pasmo")
   steps.push({key:"amount",q:"PASMOに現金でいくらチャージした？",type:"number",unit:"円",options:[500,1000,2000,3000,5000].map(m=>({id:m,label:num(m)+"円",color:"#3da97c"}))});
  if(a.kind==="shopping"){
   steps.push({key:"openShopping",q:"買い物カートを開くね。買うものを先に入れておいて、買ったら支出として登録する欄だよ。店→品名・個数・金額→カテゴリ→確認の順に進んでね。",type:"choice",options:[
    {id:"open",label:"買い物カートを開く",color:"#3da97c"}]});
  }
  if(a.kind==="receipt"){
   steps.push({key:"openReceipt",q:"レシート読み取りを開くね。撮影すると品名・カテゴリ・値段・支払い方法を読み取るよ。",type:"choice",options:[
    {id:"open",label:"レシート読み取りを開く",color:"#3d9dbd"}]});
  }
  if(a.kind==="debit"){
   steps.push({key:"debitName",q:"引き落としの項目名は？（例：電気代）",type:"text",placeholder:"項目名"});
   steps.push({key:"debitDay",q:"毎月何日に引き落とされる？",type:"number",unit:"日",
     options:[1,10,20,25,27,28,31].map(d=>({id:d,label:d+"日",color:"#8a76d6"}))});
   steps.push({key:"amount",q:"金額の目安はいくら？",type:"number",unit:"円",options:amtOpts});
   steps.push({key:"accountId",q:"引き落とし口座はどこ？",type:"choice",
     options:accOpts(false).filter(o=>DEBIT_ACCOUNT_IDS.includes(o.id))});
  }
  if(a.kind==="debt"){
   const st=debtStats();
   steps.push({key:"amount",q:"返済はいくら？（残り"+yen(st.remain)+"・個人の目安で家計簿には反映されません）",type:"number",unit:"円",
     options:DEBT_AMOUNTS.map(v=>({id:v,label:num(v)+"円",color:"#8a76d6"}))});
   steps.push({key:"memo",q:"メモは？（任意）",type:"text",optional:true,placeholder:"メモ"});
  }
 }
 if(w.cat==="memo"){
  const memoFolderOpts=aliveFolders("memo").map(f=>({id:f.id,label:folderPath(f.id),color:"#d3ae4e"}))
   .concat([{id:"__new",label:"＋ 新しいフォルダを作る",color:"#3da97c"}]);
  steps.push({key:"folderId",q:"メモはフォルダの中に作るよ。どのフォルダに入れる？",type:"choice",options:memoFolderOpts});
  if(a.folderId==="__new")
   steps.push({key:"newFolderName",q:"新しいフォルダの名前は？",type:"text",placeholder:"フォルダ名"});
  steps.push({key:"title",q:"メモのタイトルは？",type:"text",placeholder:"タイトル"});
  steps.push({key:"body",q:"本文は？（任意）",type:"text",optional:true,placeholder:"本文"});
  steps.push({key:"due",q:"期限を付ける？付けるとTodoリストにも出るよ。",type:"date",optional:true,options:[
    {id:today(),label:"今日",color:"#d96a63"},{id:addDays(today(),1),label:"明日",color:"#d3ae4e"},
    {id:"",label:"期限なし",color:"#8a99b0"}]});
 }
 if(w.cat==="todo"){
  steps.push({key:"text",q:"やることは何？",type:"text",placeholder:"例：提出する"});
  steps.push({key:"due",q:"期限は？",type:"date",optional:true,options:[
    {id:today(),label:"今日",color:"#d96a63"},{id:addDays(today(),1),label:"明日",color:"#d3ae4e"},
    {id:"",label:"期限なし",color:"#8a99b0"}]});
  if(a.due)steps.push({key:"dueTime",q:"期限の時刻は？（なしでもOK）",type:"time",optional:true});
  steps.push({key:"folderId",q:"どのフォルダに入れる？",type:"choice",options:folderOpts});
 }
 if(w.cat==="contact"){
  const contactFolderOpts=aliveFolders("contacts").map(f=>({id:f.id,label:folderPath(f.id),color:"#d97bb5"}))
   .concat([{id:"__new",label:"＋ 新しいフォルダを作る",color:"#3da97c"}]);
  steps.push({key:"folderId",q:"連絡先はフォルダの中に作るよ。どのフォルダに入れる？",type:"choice",options:contactFolderOpts});
  if(a.folderId==="__new")
   steps.push({key:"newFolderName",q:"新しいフォルダの名前は？",type:"text",placeholder:"フォルダ名"});
  steps.push({key:"name",q:"名前は？",type:"text",placeholder:"名前"});
  steps.push({key:"phone",q:"電話番号は？",type:"text",placeholder:"090-1234-5678"});
  steps.push({key:"memo",q:"メモは？（任意）",type:"text",optional:true,placeholder:"メモ"});
 }
 steps.push({key:"confirm",q:"こう登録します。いい？",type:"confirm"});
 return steps;
}
function wizStep(){const s=wizSteps();return s[Math.min(ui.wiz.i,s.length-1)]}
function wizPick(value){
 const w=ui.wiz;if(!w)return;ui.wizTyping="";
 const step=wizStep();
 if(step.key==="cat"){w.cat=value;w.a={};w.i=1;render();return}
 if(step.key==="openShopping"){ui.wiz=null;openShopping();return}
 if(step.key==="openReceipt"){ui.wiz=null;infoDraftAction("receipt");return}
 w.a[step.key]=value;
 if(w.cat==="finance"&&w.a.kind==="transfer"){
  if(step.key==="accountId")w.a.accountId=transferSourceId(value,w.a.toAccountId);
  if(step.key==="toAccountId"&&isCashOnlyChargeAccount(value))w.a.accountId="cash";
 }
 w.i++;render();
}
function wizPickHour(hh){ui.wizHour=hh;render()}
function wizPickMinute(mm){const hh=(ui.wizHour===undefined||ui.wizHour===null)?new Date().getHours():ui.wizHour;ui.wizHour=null;wizPick(fmtTime(hh,mm))}
function wizPickNoTime(){ui.wizHour=null;wizPick("")}
function wizNextText(){
 const step=wizStep();const v=($("wiz-input")?.value||"").trim();
 if(!v&&!step.optional){alert("入力してください");return}
 wizAnswerValue(step,v);
}
function wizAnswerValue(step,v){
 const w=ui.wiz;ui.wizTyping="";
 if(step.type==="number"){
  const n=parseNumberJP(v);
  if(n===null||n<0||(!step.optional&&n<=0)){alert("数字を入力してください");return}
  w.a[step.key]=n;
 }else w.a[step.key]=v;
 w.i++;render();
}
function wizSkip(){const step=wizStep();ui.wiz.a[step.key]=step.type==="number"?0:"";ui.wiz.i++;render()}
function wizToggleFood(foodId){
 const a=ui.wiz.a;a.items=a.items||[];
 const food=byId(data.foods,foodId);if(!food)return;
 const ex=a.items.find(i=>i.foodId===foodId);
 if(ex){ex.qty=Math.round((ex.qty+(ex.per100?0.5:1))*2)/2}
 else a.items.push({foodId,name:food.name,kcal:food.kcal,qty:1,per100:!!food.per100});
 render();
}
function wizApplySet(setId){
 const s=byId(data.mealSets,setId);if(!s)return;
 ui.wiz.a.items=addSetItems(ui.wiz.a.items||[],s,true);bumpUsage("mealSets",setId);render();
}
function wizFoodNext(){
 const a=ui.wiz.a;
 if(!a.items||!a.items.length){alert("食品を1つ以上選んでください");return}
 ui.wiz.i++;render();
}
function wizMealKcal(){return Math.round((ui.wiz.a.items||[]).reduce((s,i)=>s+i.kcal*i.qty,0))}
function wizExKcal(){
 const a=ui.wiz.a,t=byId(data.exTypes,a.typeId);if(!t)return 0;
 return exerciseKcal(t,Number(a.minutes)||0,Number(a.loadKg)||0,Number(a.sets)||0,Number(a.reps)||0);
}
function parseNumberJP(text){
 if(text===null||text===undefined)return null;
 let t=String(text).replace(/[,、\s　円分kgキログラム]/g,"");
 const digit=t.match(/\d+(?:\.\d+)?/);
 if(digit&&!/万|千|百|十/.test(t))return Number(digit[0]);
 /* 「8万円」「3千円」のような算用数字＋単位 */
 let mixed=0,rest=t;
 for(const[unit,mult]of[["万",10000],["千",1000],["百",100],["十",10]]){
  const m=rest.match(new RegExp("(\\d+(?:\\.\\d+)?)"+unit));
  if(m){mixed+=Number(m[1])*mult;rest=rest.replace(m[0],"")}
 }
 if(mixed>0&&!/\d/.test(rest))return mixed+ (parseNumberJP(rest)||0);
 const kana={"いち":"一","に":"二","さん":"三","よん":"四","し":"四","ご":"五","ろく":"六","なな":"七","しち":"七","はち":"八","きゅう":"九","く":"九",
  "じゅう":"十","ひゃく":"百","びゃく":"百","ぴゃく":"百","せん":"千","ぜん":"千","まん":"万","れい":"零","ゼロ":"零"};
 t=t.replace(/はっぴゃく/g,"八百").replace(/さんびゃく/g,"三百").replace(/ろっぴゃく/g,"六百")
    .replace(/はっせん/g,"八千").replace(/さんぜん/g,"三千");
 for(const k of Object.keys(kana).sort((a,b)=>b.length-a.length))t=t.split(k).join(kana[k]);
 const kanji={"零":0,"一":1,"二":2,"三":3,"四":4,"五":5,"六":6,"七":7,"八":8,"九":9};
 if(!/[一二三四五六七八九十百千万]/.test(t))return digit?Number(digit[0]):null;
 let total=0,section=0,current=0;
 for(const ch of t){
  if(ch in kanji)current=kanji[ch];
  else if(ch==="十"){section+=(current||1)*10;current=0}
  else if(ch==="百"){section+=(current||1)*100;current=0}
  else if(ch==="千"){section+=(current||1)*1000;current=0}
  else if(ch==="万"){total+=(section+current||1)*10000;section=0;current=0}
 }
 return total+section+current;
}
function wizSummary(){
 const w=ui.wiz,a=w.a,lines=[];
 if(w.cat==="schedule"){
  const cat=byId(data.schedCats,a.catId);
  lines.push("予定");
  if(a.title)lines.push("名前："+a.title);
  if(a.date)lines.push("日付："+dateLabel(a.date)+(a.time?" "+a.time+(a.endTime?"〜"+a.endTime:""):"（時刻なし）"));
  if(cat)lines.push("種類："+cat.name);
  if(a.memo)lines.push("メモ："+a.memo);
 }
 if(w.cat==="meal"){
  lines.push("食事");
  if(a.date&&a.type)lines.push(dateLabel(a.date)+"・"+mealTypeName(a.type));
  else if(a.date)lines.push(dateLabel(a.date));
  if((a.items||[]).length)lines.push("内容："+a.items.map(i=>i.name+(i.qty!==1?"×"+i.qty:"")).join("、"),"合計："+num(wizMealKcal())+"kcal");
 }
 if(w.cat==="exercise"){
  const t=byId(data.exTypes,a.typeId);
  lines.push("運動");
  if(t)lines.push("種目："+t.name);
  if(a.kind==="strength"&&a.loadKg)lines.push(strengthLabel(a.loadKg,a.reps,a.sets));
  if(a.kind!=="strength"&&a.minutes)lines.push(exMinutesLabel(a.minutes));
  if(wizExKcal())lines.push("消費：約"+num(wizExKcal())+"kcal");
 }
 if(w.cat==="finance"){
  if(a.kind==="debit")lines.push("引き落とし日の登録","項目："+(a.debitName||""),"毎月"+(a.debitDay||1)+"日・目安"+yen(a.amount||0)+"・"+accName(a.accountId));
  else if(a.kind==="debt")lines.push("返済を記録","金額："+yen(a.amount||0),
    "家計簿・残高には反映されません",(a.memo?"メモ："+a.memo:""),
    "記録後の残り："+yen(Math.max(0,debtStats().remain-(Number(a.amount)||0))));
  else if(a.categoryId==="__rent")lines.push("家賃・管理費（一括）","家賃："+yen(a.rent||0)+"＋管理費："+yen(a.kanri||0)+"＝"+yen((a.rent||0)+(a.kanri||0)),"引き落とし："+accName(a.accountId),(a.memo?"メモ："+a.memo:""));
  else if(a.kind==="paypay"&&a.paypayKind==="charge")lines.push("PayPayチャージ","銀行口座 → PayPay","金額："+yen(a.amount||0));
  else if(a.kind==="pasmo")lines.push("PASMOチャージ","現金 → PASMO","金額："+yen(a.amount||0));
  else if(a.kind==="transfer")lines.push("振替",accName(transferSourceId(a.accountId,a.toAccountId))+" → "+accName(a.toAccountId),"金額："+yen(a.amount||0));
  else if(a.kind==="paypay"&&(a.paypayKind==="friendOut"||a.paypayKind==="friendIn"))
   lines.push(a.paypayKind==="friendOut"?"友達にPayPay送金":"友達からPayPay受け取り",
     (a.friendName?"相手："+a.friendName:""),"金額："+yen(a.amount||0));
  else{
   const cat=byId(a.kind==="income"?data.incomeCats:data.expenseCats,a.categoryId);
   lines.push(a.kind==="income"?"収入":"支出","カテゴリ："+(cat?cat.name:""),"金額："+yen(a.amount||0),
     (a.kind==="income"?"入金先：":"支払い：")+accName(a.accountId),(a.memo?"メモ："+a.memo:""));
  }
 }
 if(w.cat==="memo")lines.push("メモ","フォルダ："+(a.folderId==="__new"?(a.newFolderName||"メモ"):folderPath(a.folderId)),"タイトル："+(a.title||""),(a.body?"本文："+a.body:""),
  a.due?"期限："+dateLabel(a.due)+"（Todoリストにも出ます）":"期限：なし");
 if(w.cat==="todo")lines.push("Todo","内容："+(a.text||""),"期限："+(a.due?dateLabel(a.due)+(a.dueTime?" "+a.dueTime:""):"なし"),"フォルダ："+(a.folderId?folderPath(a.folderId):"トップ"));
 if(w.cat==="contact")lines.push("連絡帳","フォルダ："+(a.folderId==="__new"?(a.newFolderName||"連絡帳"):folderPath(a.folderId)),"名前："+(a.name||""),"電話："+(a.phone||""),(a.memo?"メモ："+a.memo:""));
 return lines.filter(x=>x&&!String(x).includes("NaN")&&!String(x).includes("undefined"));
}
/* v5.1.1: 段階的入力の確認画面で残高不足を案内する */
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
   +opts.map(o=>'<button type="button" class="chip" style="--c:'+(o.color||"#d96a63")+'" onclick="wizPick(\''+o.id+'\')">'+esc(o.label)+"</button>").join("")+"</div>";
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
const MEMO_PALETTE=["#d96a63","#d3ae4e","#3da97c","#3d9dbd","#8a76d6","#8a99b0"];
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
