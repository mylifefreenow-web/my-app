function mealHTML(){
 if(ui.mealView==="form"&&ui.mealForm)return mealTopHTML()+mealSheetHTML();
 if(ui.mealView==="list")return mealListHTML();
 if(ui.mealView==="stats")return mealStatsHTML();
 if(ui.mealView==="foods")return mealFoodsHTML();
 return mealTopHTML();
}
function mealHeadHTML(title,sub){
 return appHeadHTML({title:"🍚 "+title,sub:sub});
}
function mealSubHeadHTML(title,sub){
 return appHeadHTML({title:title,sub:sub,back:"closeMealSub()"});
}
function closeMealSub(){if(ui.mealView==="form")clearDraft("meal");ui.mealView="";ui.mealForm=null;ui.mealAddOpen=false;render()}
function mealItemQtyLabel(i){
 if(i.per100)return Math.round(i.qty*100)+"g";
 const food=i.foodId?byId(data.foods,i.foodId):null;
 if(food&&food.unit)return i.qty+food.unit.replace(/^[0-9.]+/,"");
 return i.qty!==1?"×"+i.qty:"";
}
function mealBandHTML(m){
 const setNames=[...new Set(m.items.map(i=>i.sourceSetName).filter(Boolean))];
 const swipeKey="meal:"+m.id;
 const band='<div class="swipe-wrap"><div class="swipe-actions"><button type="button" class="swipe-act gray" aria-label="食事を編集" onclick="ui._swipeOpenKey=null;editMeal(\''+m.id+'\')">編集</button><button type="button" class="swipe-act red" aria-label="この食事を削除" onclick="ui._swipeOpenKey=null;deleteMealById(\''+m.id+'\')">削除</button></div>'
 +'<button type="button" class="mealband swipe-front'+(ui._swipeOpenKey===swipeKey?" swipe-open":"")+'"'+lpAttrs("meal",m.id)+' onclick="if(ui._swipeOpenKey){ui._swipeOpenKey=null;render();return}editMeal(\''+m.id+'\')" ontouchstart="rowSwipeStart(event)" ontouchmove="rowSwipeMove(event)" ontouchend="rowSwipeEnd(event,\'meal\',\''+m.id+'\')" ontouchcancel="rowSwipeCancel()">'
  +(setNames.length?'<span class="setlabel">⭐ '+esc(setNames.join("・"))+'</span>':"")
  +m.items.map(i=>'<span class="mi"><span>'+esc(i.name)+' <small>'+esc(mealItemQtyLabel(i))+'</small></span><span>'+num(i.kcal*i.qty)+'kcal</span></span>').join("")
  +'<span class="mi"><span></span><span onclick="event.stopPropagation();deleteMealById(\''+m.id+'\')">🗑</span></span>'
  +(m.price?'<span class="mi"><small>購入 '+yen(m.price)+'（'+esc(accName(m.accountId))+'）</small><small></small></span>':"")
  +"</button></div>";
 return band;
}
function mealTopHTML(){
 let h=mealHeadHTML("食事","食べたものとカロリー");
 const isToday=ui.mealDate===today();
 h+='<div class="datenav"><button type="button" class="btn navbtn" aria-label="前の日" onclick="ui.mealDate=addDays(ui.mealDate,-1);render()">‹</button>'
  +'<div class="datelabel">'+dateLabel(ui.mealDate).replace('（日）','<span class="sun">（日）</span>')+(isToday?"　今日":"")+"</div>"
  +'<button type="button" class="btn navbtn" aria-label="次の日" onclick="ui.mealDate=addDays(ui.mealDate,1);render()">›</button></div>';
 if(!isToday)h+='<button class="btn full margin-tight" onclick="ui.mealDate=today();render()">今日に戻る</button>';
 const meals=alive(data.meals).filter(m=>m.date===ui.mealDate);
 const mealRemain=mealRemainingKcal(ui.mealDate,0,"");
 h+='<div class="card row-end-16"><div class="grow-min0"><p class="muted u-m0" >この日の合計</p><div class="bigtotal">'+kcalHTML(mealKcalOn(ui.mealDate))+'</div></div>'
  +'<div class="grow-right-min"><p class="muted u-m0" >'+(mealRemain===null?"あと食べられる量":mealRemain>=0?"あと食べられます":"オーバー")+'</p><div class="big-number-tight">'+(mealRemain===null?"目安未設定":num(Math.abs(mealRemain))+'<small class="sub-16">kcal</small>')+'</div></div></div>';
 if(!meals.length)h+='<div class="card card-center-empty"><p class="muted text-center">ここに食事が表示されます</p></div>';
 for(const [id] of MEAL_TYPES){
  const ms=meals.filter(m=>m.type===id);
  if(!ms.length)continue;
  h+='<div class="card"><div class="mealrec-head"><b>'+mealTypeName(id)+'</b><span class="kcal">'+num(ms.reduce((s,m)=>s+mealKcalOf(m),0))+' kcal</span></div>'
   +ms.map(m=>mealBandHTML(m)).join("")+"</div>";
 }
 h+='<div class="card">'
  +'<button type="button" class="row" onclick="openMealStats()"><span class="grow u-tal" ><b>食事の統計</b><small>週・月の平均と内訳</small></span><span class="chev">›</span></button>'
  +'<button type="button" class="row" onclick="openMealFoods()"><span class="grow u-tal" ><b>食品の登録</b><small>食品とカロリー一覧</small></span><span class="chev">›</span></button>'
  +"</div>";
 /* v10.6.0: 予定ページと同じく、下の＋から食事の種類を選んで入力する */
 h+='<div class="u-flex-gap10">'
  +'<button type="button" class="btn add-row-btn" aria-label="食事を記録" onclick="openMealAdd()">＋ 食事を記録</button>'
  +'<button type="button" class="btn meal-sub-btn" onclick="openMealStats()">📊 統計</button>'
  +'<button type="button" class="btn meal-sub-btn" onclick="openMealFoods()">🥗 食品</button>'
  +'<span class="muted">合計 '+num(mealKcalOn(ui.mealDate))+'kcal</span>'
  +"</div>";
 if(ui.mealAddOpen)h+=mealAddSheetHTML(meals);
 return h;
}
function openMealAdd(){newMealForm("breakfast")}
function closeMealAdd(){ui.mealAddOpen=false;render()}
function pickMealType(type){ui.mealAddOpen=false;openMealType(type)}
function mealAddSheetHTML(meals){
 const inner='<p class="muted u-mb12" >どの食事を記録しますか？</p>'
  +'<div class="grid2">'+MEAL_TYPES.map(([id])=>{
   const meta=MEAL_META[id],ms=meals.filter(m=>m.type===id);
   const total=ms.reduce((s,m)=>s+mealKcalOf(m),0);
   return '<button type="button" class="btn catbtn mealcard" style="--c:'+meta.color+'" onclick="pickMealType(\''+id+'\')">'
    +'<b>'+meta.name+'</b>'
    +(ms.length?'<small class="done">記録あり ✓　'+num(total)+'kcal</small>':'<small>タップして記録</small>')
    +"</button>"}).join("")+"</div>";
 return editSheetHTML("🍚 食事を記録","closeMealAdd()",inner,null,"full-select");
}
function openMealType(type){
 const ms=alive(data.meals).filter(m=>m.date===ui.mealDate&&m.type===type);
 if(ms.length>=1){ui.mealListType=type;ui.mealView="list";render();window.scrollTo(0,0);return}
 newMealForm(type);
}
function newMealForm(type){
 const dr=getDraft("meal");
 if(dr&&!dr.form.id&&dr.form.type===type&&dr.form.date===ui.mealDate){
  ui.mealForm=JSON.parse(JSON.stringify(dr.form));ui._draftRestored="meal";
 }else{
  ui.mealForm={id:"",date:ui.mealDate,type,items:[],photo:"",inputKind:""};ui._draftRestored="";
 }
 ui.mealAddOpen=false;ui.mealView="form";tab="meal";render();
}
function mealListHTML(){
 const type=ui.mealListType||"lunch";
 const ms=alive(data.meals).filter(m=>m.date===ui.mealDate&&m.type===type);
 let h=mealSubHeadHTML(mealTypeName(type),(ui.mealDate===today()?"":dateLabel(ui.mealDate)+"の")+"記録（"+ms.length+"件）");
 h+='<div class="card"><p class="muted mt-0">編集する記録をタップしてください。</p>'
  +ms.map(m=>mealBandHTML(m)).join("")+"</div>";
 h+='<button class="btn primary full" onclick="newMealForm(\''+type+'\')">もう1件追加する</button>';
 h+='<button class="btn full" onclick="closeMealSub()">‹ 戻る</button>';
 return h;
}
function pickMealInputKind(kind){ensureMealForm();ui.mealForm.inputKind=kind;render()}
function mealPickerItems(f){
 const want=f.inputKind==="drink"?"飲み物":"食べ物";
 return f.items.map((i,idx)=>({i,idx})).filter(({i})=>{const fd=i.foodId?byId(data.foods,i.foodId):null;return fd&&(fd.group||"食べ物")===want});
}
function mealSelectedSummaryHTML(f){
 const sel=mealPickerItems(f);
 const total=Math.round(sel.reduce((a,{i})=>a+i.kcal*i.qty,0));
 let h='<div class="panel-center"><p class="muted u-mb6" >選択中：'+sel.length+'件　合計 '+num(total)+'kcal（食材タップで追加、−で減らす）</p>';
 h+=sel.map(({i,idx})=>'<div class="row row-center-pad"><span class="grow left-min"><b>'+esc(i.name)+'</b> <small>'+num(Math.round(i.kcal*i.qty))+'kcal</small></span><span class="qty"><button type="button" class="qty-btn" aria-label="'+esc(i.name)+'を減らす" onclick="changeQty('+idx+',-1)">−</button><b>'+i.qty+'</b><button type="button" class="qty-btn" aria-label="'+esc(i.name)+'を増やす" onclick="changeQty('+idx+',1)">＋</button></span></div>').join("");
 return h+"</div>";
}
function mealSheetHTML(){
 ensureMealForm();const f=ui.mealForm;
 const title=mealTypeName(f.type)+(f.id?"を編集":"を記録");
 let h=(f.date===today()?"":'<p class="muted mb-8">対象日：'+dateLabel(f.date)+'</p>');
 h+=draftBannerHTML("meal")+'<div class="card">';
 h+='<div class="field"><button type="button" class="btn full" onclick="applyLastMeal()">いつもの（前回と同じ）</button></div>';
 if(data.mealSets.length)h+='<div class="field"><button type="button" class="btn full" onclick="ui.mealSetOpen=true;render()">⭐ セットから選ぶ</button></div>';
 h+='<div class="meal-type-grid"><div>'+MEAL_TYPES.map(([id])=>'<button type="button" class="btn catbtn mealcard'+(f.type===id?' on':'')+' meal-type-btn" onclick="ui.mealForm.type=\''+id+'\';render()"><b>'+(f.type===id?'◉ ':'○ ')+mealTypeName(id)+'</b></button>').join('')+'</div><div>';
 h+='<button type="button" class="btn catbtn mealcard'+(f.inputKind==="food"?" on":"")+' chip-orange width-full mb6" onclick="pickMealInputKind(\'food\')"><b>🍚 食べ物</b></button><button type="button" class="btn catbtn mealcard'+(f.inputKind==="drink"?" on":"")+' chip-blue2 width-full" onclick="pickMealInputKind(\'drink\')"><b>🥤 飲み物</b></button></div></div>'
if(f.inputKind)h+='<div class="quickadd-full" role="dialog"><div class="quickadd-head"><button type="button" class="btn sheet-close" onclick="pickMealInputKind(\'\')">✕ 閉じる</button><b>'+(f.inputKind==="drink"?"飲み物を選ぶ":"食べ物を選ぶ")+'</b><span class="sp"></span></div>'+mealSelectedSummaryHTML(f)+foodGroupsHTML()+'<button type="button" class="btn primary full sticky-bottom" onclick="pickMealInputKind(\'\')">確定して次へ（'+mealPickerItems(f).length+'件・合計 '+num(Math.round(mealPickerItems(f).reduce((a,{i})=>a+i.kcal*i.qty,0)))+'kcal）</button></div>';
 else h+='<div class="meal-guide"><b>食べ物か飲み物を選んでください</b><p class="muted u-mt4">選んだあとに品名とカロリーを入力できます。</p></div>';
 if(f.items.length)h+=mealItemsGroupedHTML(f);
 else h+=emptyHTML("まだ何も入っていません。");
 if(f.inputKind)h+='<div class="btns"><input type="text" id="mf-manual-name" aria-label="品名" list="food-name-list" placeholder="手動：品名" class="field-flex-wide">'+datalistHTML("food-name-list",foodNameSuggestions())+'<input type="number" inputmode="numeric" id="mf-manual-kcal" aria-label="カロリー" placeholder="kcal" class="field-flex-small"><button class="btn" onclick="addManualItem()">追加</button></div>';
 if(f.inputKind)h+=numPadHTML("mf-manual-kcal",{label:"カロリー"});
 h+='<div class="formactions">'
  +'<button type="button" class="btn '+(f.items.length?'primary ':'')+'full" onclick="saveMeal()">'+(f.id?"保存する":"登録して終わる")+"</button>"
  +(f.id?"":'<button type="button" class="btn full" onclick="saveMeal(true)">続けて入力</button>')
  +(f.id?'<button type="button" class="btn sub full" onclick="deleteMeal()">削除</button>':"")
  +(f.items.length>=2?'<button type="button" class="btn wide sub full" onclick="saveMealSet()">セットに保存</button>':"")
  +(f.id?'<button type="button" class="btn wide sub full" onclick="newMealForm(\''+f.type+'\')">もう1件追加</button>':"")
  +'</div>';
 h+="</div>";
 if(ui.mealSetOpen)h+=editSheetHTML("⭐ セットから選ぶ","ui.mealSetOpen=false;render()",
   '<p class="muted mb-10">タップすると食事入力に反映されます。</p>'+mealSetCardsHTML("applyMealSet"),null,"full-select");
 return editSheetHTML(title,"closeMealSub()",h+mealBarHTML(),null,"full-select meal-input-sheet")+(ui.mealConfirmOpen?mealConfirmSheetHTML():"");
}
function openMealStats(){ui.mealView="stats";render();window.scrollTo(0,0)}
function mealStatsHTML(){
 const n=ui.mealStatsDays===30?30:7;
 const from=addDays(today(),-(n-1));
 const ms=alive(data.meals).filter(m=>m.date>=from&&m.date<=today());
 const days=[...new Set(ms.map(m=>m.date))].length;
 const total=ms.reduce((s,m)=>s+mealKcalOf(m),0);
 let h=mealSubHeadHTML("📊 食事の統計","週・月の平均と内訳");
 h+='<div class="seg">'
  +'<button type="button" class="seg-btn'+(n===7?" on":"")+'" onclick="ui.mealStatsDays=7;render()">直近7日</button>'
  +'<button type="button" class="seg-btn'+(n===30?" on":"")+'" onclick="ui.mealStatsDays=30;render()">直近30日</button></div>';
 h+='<div class="card"><h2 class="h2">平均の見方'+helpBtn("mealStats")+'</h2>'+helpBox("mealStats")+'<p class="muted u-m0" >1日平均（記録のある'+days+'日）</p>'
  +'<div class="bigtotal">'+kcalHTML(days?Math.round(total/days):0)+'</div>'
  +'<p class="muted">期間の合計 '+num(total)+'kcal</p></div>';
 h+='<div class="card"><h2 class="h2">食事別</h2>'
  +MEAL_TYPES.map(([id])=>{
   const t=ms.filter(m=>m.type===id).reduce((s,m)=>s+mealKcalOf(m),0);
   return '<div class="row"><span class="grow u-tal" ><b>'+mealTypeName(id)+'</b><small>合計 '+num(t)+'kcal</small></span><b>'+num(days?Math.round(t/days):0)+'kcal/日</b></div>'}).join("")
  +"</div>";
 const byFood={};
 for(const m of ms)for(const i of m.items){
  if(!byFood[i.name])byFood[i.name]={kcal:0,qty:0};
  byFood[i.name].kcal+=i.kcal*i.qty;byFood[i.name].qty+=i.qty;
 }
 const ranking=Object.entries(byFood).sort((a,b)=>b[1].kcal-a[1].kcal).slice(0,10);
 h+='<div class="card"><h2 class="h2">食品別（カロリー順）</h2>'
  +(ranking.length?ranking.map(([name,v],idx)=>'<div class="row"><span class="grow u-tal" ><b>'+(idx+1)+'. '+esc(name)+'</b><small>'+(Math.round(v.qty*10)/10)+'回分</small></span><b>'+num(v.kcal)+'kcal</b></div>').join("")
   :'<p class="muted">この期間の食事記録はありません。</p>')
  +"</div>";
 h+='<button class="btn full" onclick="closeMealSub()">食事トップに戻る</button>';
 return h;
}
function openMealFoods(){ui.openManage="foods";ui.mealView="foods";render();window.scrollTo(0,0)}
function mealFoodsHTML(){
 let h=mealSubHeadHTML("🥗 食品の登録","食品とカロリー一覧");
 h+=manageListHTML("食品",data.foods,"foods",true);
 h+=manageListHTML("食事セット",data.mealSets.map(s=>({id:s.id,name:s.name,icon:"⭐"})),"mealSets",true);
 h+='<button class="btn full" onclick="closeMealSub()">食事トップに戻る</button>';
 return h;
}
function foodGroupsHTML(){
 const chosen=ui.mealForm&&ui.mealForm.inputKind;
 const foods=data.foods.filter(x=>!x.archived&&(!chosen||(x.group||"食べ物")==(chosen==="drink"?"飲み物":"食べ物")));
 const groups=[];
 for(const f of foods){const g=f.group||"食べ物";if(!groups.includes(g))groups.push(g)}
 groups.sort((a,b)=>{const order=["食べ物","飲み物"];const ia=order.indexOf(a),ib=order.indexOf(b);
  return (ia<0?99:ia)-(ib<0?99:ib)||a.localeCompare(b,"ja")});
 if(!groups.length)return emptyHTML("登録された食品がありません。");
 const cur=groups.includes(ui.mealFoodGroup)?ui.mealFoodGroup:groups[0];
 const items=sortByUsage(foods.filter(f=>(f.group||"食べ物")===cur),"foods");
 let h='<div class="food-tabs" role="tablist">'+groups.map(g=>'<button type="button" role="tab" aria-selected="'+(g===cur)+'" class="food-tab'+(g===cur?" on":"")+'" onclick="ui.mealFoodGroup='+jsArg(g)+';render()">'+(g==="飲み物"?"🥤 ":g==="食べ物"?"🍚 ":"📦 ")+esc(g)+'</button>').join("")+"</div>";
 h+='<div class="food-grid">'+items.map(food=>{
  const sel=(ui.mealForm.items||[]).find(i=>i.foodId===food.id);
  return '<button type="button" class="food-card" aria-label="'+esc(food.name)+'を追加" onclick="addMealItem(\''+food.id+'\')">'
   +(sel?'<span class="food-qty">'+sel.qty+'</span>':"")
   +'<b>'+esc(food.name)+'</b><small>'+food.kcal+'kcal'+(food.unit?"／"+esc(food.unit):"")+'</small></button>'}).join("")+"</div>";
 return h;
}
function addMealItem(foodId){
 ensureMealForm();const food=byId(data.foods,foodId);
 const ex=ui.mealForm.items.find(i=>i.foodId===foodId);
 if(ex)ex.qty++;else ui.mealForm.items.push({foodId,name:food.name,kcal:food.kcal,qty:1,per100:!!food.per100});
 render();
}
function addManualItem(){
 const name=$("mf-manual-name").value.trim(),kcal=Number($("mf-manual-kcal").value);
 if(!name||!kcal){toast("食品名とカロリーを入力してください");return}
 ensureMealForm();ui.mealForm.items.push({foodId:"",name,kcal,qty:1});
 render();
}
function changeQty(idx,d){
 const it=ui.mealForm.items[idx];const step=it.per100?0.5:1;it.qty=Math.round((it.qty+d*step)*2)/2;
 if(it.qty<=0)ui.mealForm.items.splice(idx,1);
 render();
}
function mealSetCardsHTML(handler){
 const allSets=sortByUsage(data.mealSets,"mealSets"),headSets=allSets.slice(0,4),restSets=allSets.slice(4);
 const card=s=>{
  const total=s.items.reduce((a,i)=>a+i.kcal*(i.qty||1),0);
  return '<button type="button" class="card setcard" onclick="'+handler+"('"+s.id+"')\">"
   +'<div class="sethead"><span class="setname">⭐ '+esc(s.name)+'</span><span class="settotal">合計 '+num(total)+"kcal</span></div>"
   +'<div class="setitems">'+s.items.map(i=>'<span class="setchip">'+esc(i.name)+((i.qty||1)!==1?" ×"+i.qty:"")+" "+num(i.kcal*(i.qty||1))+"kcal</span>").join("")+"</div></button>"};
 return '<div class="setgrid">'+headSets.map(card).join("")+"</div>"
  +(restSets.length?'<details class="acc"><summary>他のセット（'+restSets.length+'件）</summary><div class="inner"><div class="setgrid">'+restSets.map(card).join("")+"</div></div></details>":"");
}
/* v10.28.201: セットは上書きではなく追加。ビッグマックセットとダブルチーズバーガーセットを続けて入れられる。同じセットをもう一度押すと数量が増える */
function addSetItems(base,s,labelSet){
 const key=i=>(i.foodId||i.name)+"|"+i.kcal;
 for(const src of JSON.parse(JSON.stringify(s.items))){
  const it=labelSet?{...src,sourceSetName:s.name}:src;
  const ex=base.find(b=>key(b)===key(it)&&(b.sourceSetName||"")===(it.sourceSetName||""));
  if(ex)ex.qty=(ex.qty||1)+(it.qty||1);else base.push(it);
 }
 return base;
}
function applyMealSet(id){const s=byId(data.mealSets,id);ensureMealForm();ui.mealForm.items=addSetItems(ui.mealForm.items||[],s,true);bumpUsage("mealSets",id);ui.mealSetOpen=false;render()}
function toggleMealSetGroup(name){ui.mealSetGroupOpen=ui.mealSetGroupOpen||{};ui.mealSetGroupOpen[name]=!ui.mealSetGroupOpen[name];render()}
function mealItemsGroupedHTML(f){
 const row=(i,idx)=>'<div class="row"><span class="grow u-tal" ><b>'+esc(i.name)+'</b><small>'+(i.per100?i.kcal+"kcal/100g × "+Math.round(i.qty*100)+"g":i.kcal+"kcal × "+i.qty)+" = "+num(i.kcal*i.qty)+'kcal</small></span>'
  +'<span class="qty"><button type="button" class="qty-btn" onclick="changeQty('+idx+',-1)">−</button><b>'+i.qty+'</b><button type="button" class="qty-btn" onclick="changeQty('+idx+',1)">＋</button></span></div>';
 let h="";const seen={};
 f.items.forEach((i,idx)=>{
  if(!i.sourceSetName){h+=row(i,idx);return}
  if(seen[i.sourceSetName])return;seen[i.sourceSetName]=true;
  const group=f.items.map((g,gi)=>[g,gi]).filter(([g])=>g.sourceSetName===i.sourceSetName);
  const total=group.reduce((a,[g])=>a+g.kcal*g.qty,0);
  const open=ui.mealSetGroupOpen&&ui.mealSetGroupOpen[i.sourceSetName];
  h+='<div class="meal-set-group"><div class="row"><span class="grow u-tal" ><b>⭐ '+esc(i.sourceSetName)+'</b><small>合計 '+num(total)+'kcal</small></span>'
   +'<button type="button" class="btn" onclick="toggleMealSetGroup('+jsArg(i.sourceSetName)+')">'+(open?"閉じる":"中身を見る")+'</button></div>'
   +(open?group.map(([g,gi])=>row(g,gi)).join(""):"")+'</div>';
 });
 return h;
}
function saveMealSet(){
 ensureMealForm();if(!ui.mealForm.items.length){warnToast("食品を1つ以上入れてから保存してください");return}
 openTextPrompt({title:"セットに保存",submitLabel:"保存する",fields:[{id:"name",label:"セット名（例：作業所Bお弁当）"}]},vals=>{
  if(!vals){render();return}
  const name=(vals.name||"").trim();if(!name){warnToast("セット名を入力してください");render();return}
  data.mealSets.push({id:uid(),name,items:JSON.parse(JSON.stringify(ui.mealForm.items))});
  save();toast("セットに保存しました");render();
 });
}
function applyLastMeal(){ensureMealForm();const f=ui.mealForm;const last=alive(data.meals).filter(m=>m.type===f.type&&m.id!==f.id).sort((a,b)=>b.date.localeCompare(a.date))[0];if(!last){toast("前回の記録がありません");return}f.items=JSON.parse(JSON.stringify(last.items));render();toast("前回と同じ内容を入れました")}
function mealConfirmSheetHTML(){
 ensureMealForm();const f=ui.mealForm;
 const total=Math.round(f.items.reduce((a,i)=>a+i.kcal*i.qty,0));
 const inner=f.items.map((i,idx)=>'<div class="meal-confirm-row"><span class="grow u-tal"><b>'+esc(i.name)+'</b><small> '+num(Math.round(i.kcal*i.qty))+'kcal</small></span><span class="qty"><button type="button" class="qty-btn" aria-label="'+esc(i.name)+'を減らす" onclick="changeQty('+idx+',-1)">−</button><b>'+i.qty+'</b><button type="button" class="qty-btn" aria-label="'+esc(i.name)+'を増やす" onclick="changeQty('+idx+',1)">＋</button></span></div>').join("")
  +'<p class="muted">合計 '+num(total)+'kcal</p>'
  +'<div class="formactions meal-confirm-actions"><button type="button" class="btn primary" onclick="ui.mealConfirmOpen=false;ui._mealConfirmOk=true;saveMeal(ui._mealConfirmContinue);ui._mealConfirmOk=false">この内容で保存する</button>'
  +'<button type="button" class="btn full" onclick="ui.mealConfirmOpen=false;render()">キャンセル</button></div>';
 return editSheetHTML("この内容で保存しますか？","ui.mealConfirmOpen=false;render()",inner,null,"full-select");
}
function saveMeal(continueInput){ensureMealForm();const __f=ui.mealForm;if(__f.items.length&&!ui._mealConfirmOk&&!ui._auditRunning){ui._mealConfirmContinue=!!continueInput;ui.mealConfirmOpen=true;render();return}
 ensureMealForm();const f=ui.mealForm;
 if(!f.items.length){toast("食品を1つ以上追加してください");return}
 if(f.id){const meal=byId(data.meals,f.id);Object.assign(meal,{date:f.date,type:f.type,items:f.items,photo:f.photo||""})}
 else data.meals.push({id:uid(),date:f.date,type:f.type,items:f.items,photo:f.photo||"",price:0,accountId:"",txId:"",deletedAt:null});
 for(const i of f.items)if(i.foodId)bumpUsage("foods",i.foodId);
 clearDraft("meal");
 const wasEdit=!!f.id;
 if(continueInput&&!wasEdit){ui.mealForm={id:"",date:f.date,type:f.type,items:[],photo:"",inputKind:f.inputKind||""};ui.mealView="form"}
 else{ui.mealForm=null;ui.mealView=""}
 if(f.date<today())
 save();
 /* 保存失敗時は save() の共通警告が出て、成功表示は抑止される */
 celebrate(continueInput&&!wasEdit?"食事を登録しました。続けて入力できます":"食事を登録しました");render();
}
function editMeal(id){const m=byId(data.meals,id);if(!m)return;ui.mealDate=m.date;ui.mealForm={id:m.id,date:m.date,type:m.type,items:JSON.parse(JSON.stringify(m.items)),photo:m.photo||"",inputKind:""};draftSnapSet("meal",ui.mealForm);const _dr=draftForEdit("meal",id);if(_dr){ui.mealForm=_dr;ui.mealDate=_dr.date||m.date;ui._draftRestored="meal"}ui.mealAddOpen=false;ui.mealView="form";const jump=tab!=="meal";tab="meal";render();if(jump)window.scrollTo(0,0)}
function deleteMeal(){
 const m=ui.mealForm&&byId(data.meals,ui.mealForm.id);if(!m)return;
 let also=false;
 if(m.txId){const r=cfmChoice("「"+mealDeleteLabel(m)+"」を削除します。お金の食費記録「"+txDeleteLabel(byId(data.transactions,m.txId))+"」も一緒に削除しますか？\nOK：一緒に削除／キャンセル：食事だけ削除","一緒に削除","食事だけ削除",()=>deleteMeal());if(r===null)return;also=r}
 else if(!confirmDelete(mealDeleteLabel(m),"品目とカロリーの記録が消えます",undefined,()=>deleteMeal()))return;
 m.deletedAt=new Date().toISOString();
 if(also&&m.txId&&byId(data.transactions,m.txId))byId(data.transactions,m.txId).deletedAt=new Date().toISOString();
 ui.mealForm=null;ui.mealView="";save();render();undoDeleteToast([{coll:"meals",id:m.id}].concat(also&&m.txId?[{coll:"transactions",id:m.txId}]:[]));
}
/* ---------- v7.0.0: 食事の写真・レシート貼り付け・食事貼り付け ----------
   アプリ内だけで写真判定・レシート読み取りはできないため、
   モコ（チャット）で読み取った結果を貼り付けて、1つずつ確認・修正・削除してから
   まとめて記録できる形にした。食事写真は縮小して端末内に保存する。 */

/* v10.28.39: 写真をIndexedDBへ */
let __idbConn=null,__idbConnPromise=null;
function __idbSetupConn(db){__idbConn=db;db.onversionchange=()=>{try{db.close()}catch(e){}if(__idbConn===db){__idbConn=null;__idbConnPromise=null}};db.onclose=()=>{if(__idbConn===db){__idbConn=null;__idbConnPromise=null}};return db}
function __idbOpenOnce(){return new Promise((res,rej)=>{let done=false;const fin=(f,v)=>{if(done){if(f===res&&v&&v.close)try{v.close()}catch(e){}return}done=true;clearTimeout(t);f(v)};const t=setTimeout(()=>{const e=new Error("IndexedDBを開く処理が時間切れになりました（他の画面が掴んでいる可能性）");e.__idbTimeout=true;fin(rej,e)},8000);try{const r=indexedDB.open("mylife-photos",1);r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains("photos"))r.result.createObjectStore("photos")};r.onsuccess=()=>fin(res,r.result);r.onerror=()=>fin(rej,r.error);r.onblocked=()=>{const e=new Error("IndexedDBが他の画面に掴まれて開けません");e.__idbTimeout=true;fin(rej,e)}}catch(e){fin(rej,e)}})}
function idbOpen(){ /* v997: onblocked・時間切れ対策は保ち、接続は1本を使い回す。保存のたびに開き直して閉じない接続を増やすと、iPhoneで開く処理自体が詰まって時間切れが連発する */
 if(__idbConn)return Promise.resolve(__idbConn);
 if(__idbConnPromise)return __idbConnPromise;
 __idbConnPromise=(async()=>{
  try{return __idbSetupConn(await __idbOpenOnce())}
  catch(e){
   __idbConnPromise=null;
   if(!e||!e.__idbTimeout)throw e;
   /* 時間切れ・掴まれは1回だけ開き直す。失敗した待ちを残して次の保存も全部詰まらせない */
   await new Promise(r=>setTimeout(r,500));
   try{return __idbSetupConn(await __idbOpenOnce())}catch(e2){__idbConnPromise=null;throw e2}
  }
 })();
 return __idbConnPromise;
}
async function __idbTx(mode,work){
 for(let attempt=0;;attempt++){
  const db=await idbOpen();
  try{
   return await new Promise((res,rej)=>{
    let tx;try{tx=db.transaction("photos",mode)}catch(e){rej(e);return}
    let result;const t=setTimeout(()=>{try{tx.abort()}catch(e){}const e=new Error("IndexedDBの処理が時間切れになりました");e.__idbTimeout=true;rej(e)},15000);
    tx.oncomplete=()=>{clearTimeout(t);res(result)};
    tx.onerror=()=>{clearTimeout(t);rej(tx.error||new Error("IndexedDBの処理に失敗しました"))};
    tx.onabort=()=>{clearTimeout(t);rej(tx.error||new Error("IndexedDBの処理が中断されました"))};
    try{work(tx.objectStore("photos"),v=>{result=v},e=>{clearTimeout(t);rej(e||new Error("IndexedDBの処理に失敗しました"))})}catch(e){clearTimeout(t);try{tx.abort()}catch(_){}rej(e)}
   });
  }catch(e){
   const stale=e&&(e.name==="InvalidStateError"||/closing|closed/i.test(String((e&&e.message)||e)));
   /* v003: 処理の時間切れは接続を張り直して1回だけやり直す。詰まった接続を使い続けると次の保存も全部15秒待って時間切れになり、エラーが何件も重なる。put/get/clearは同じ内容の再実行で安全 */
   if((!stale&&!(e&&e.__idbTimeout))||attempt>=1)throw e;
   if(__idbConn===db){__idbConn=null;__idbConnPromise=null}
   try{db.close()}catch(_){}
  }
 }
}
async function idbPutMany(entries){if(window.__AUDIT_STORAGE_BLOCK)return true; /* v895: 監査中は実IndexedDBへ書かない */await __idbTx("readwrite",store=>{for(const [id,val] of entries)store.put(val,id)});return true}
async function idbGetMany(keys){const out={};await __idbTx("readonly",(store,set,fail)=>{let left=keys.length;if(!left){set(out);return}for(const k of keys){const rq=store.get(k);rq.onsuccess=()=>{out[k]=rq.result;if(--left===0)set(out)};rq.onerror=()=>fail(rq.error)}});return out}
async function idbAll(){return __idbTx("readonly",(store,set,fail)=>{const out={};const cur=store.openCursor();cur.onsuccess=()=>{const c=cur.result;if(c){out[c.key]=c.value;c.continue()}else set(out)};cur.onerror=()=>fail(cur.error)})}
async function idbClear(){if(window.__AUDIT_STORAGE_BLOCK)return true; /* v895: 監査中は実IndexedDBを消さない */await __idbTx("readwrite",store=>{store.clear()});return true}
/* v10.28.42: 通常記録の二重保存（直列化） */
let dualSaveQueue=Promise.resolve(),dualSavePending=null,dualSaveRunning=false;
function dualSaveToIDB(text){
 if(window.__AUDIT_STORAGE_BLOCK)return Promise.resolve(true); /* v895: 監査中は二重保存を実IndexedDBへ流さない */
 const once=async(text)=>{
  /* v997: 写真まで全部読むidbAllをやめ、本体とメタだけ読む。保存1回で開く・全件読み・書く・全件読みを繰り返さない */
  const all=await idbGetMany(["__data__","__data_meta__"]);
  let candidate=null,existing=null;try{candidate=JSON.parse(text)}catch(e){throw new Error("保存内容が途中で切れているため、IndexedDBへの保存を保留しました")}try{existing=all["__data__"]?JSON.parse(all["__data__"]):null}catch(e){}
  const guardReason=typeof saveGuardReason==="function"?saveGuardReason(candidate,existing,{allowSameSeq:true}):"";if(guardReason)throw new Error(guardReason);
  const prevSeq=(all["__data_meta__"]&&all["__data_meta__"].seq)||0;
  let dataSeq=0;try{dataSeq=Number(JSON.parse(text)._saveSeq)||0}catch(e){}
  const seq=Math.max(prevSeq+1,dataSeq,Date.now());
  await idbPutMany([["__data__",text],["__data_meta__",{seq:seq,updatedAt:new Date().toISOString(),version:APP_VERSION}]]);
  /* v924 工程2: IndexedDBも保存後に読み直し、内容・件数・世代・照合番号を検証する */
  const verifyAll=await idbGetMany(["__data__"]);const verifyText=verifyAll["__data__"];
  let verifyObj=null;try{verifyObj=JSON.parse(verifyText)}catch(e){}
  const verifyOk=verifyText===text&&!!verifyObj&&typeof saveRecordTotal==="function"&&saveRecordTotal(verifyObj)===saveRecordTotal(candidate)&&Number(verifyObj._saveSeq||0)===Number(candidate._saveSeq||0)&&(typeof saveTextHash!=="function"||saveTextHash(verifyText)===saveTextHash(text));
  window.__LAST_IDB_VERIFY={ok:verifyOk,at:new Date().toISOString(),count:typeof saveRecordTotal==="function"?saveRecordTotal(candidate):0,seq:Number(candidate._saveSeq||0),hash:typeof saveTextHash==="function"?saveTextHash(text):""};
  if(!verifyOk)throw new Error("IndexedDB保存後の読み戻し検証が一致しませんでした（端末内の控えは保存済み）");
  window.__IDB_SAVE_FAILED=false;
 };
 /* 全文保存なので、待っている古い分は最新で置き換える。詰まった列に何十件も積んで、古い分まで全部時間切れ・エラー記録にしない */
 dualSavePending=text;
 if(dualSaveRunning)return dualSaveQueue;
 dualSaveRunning=true;
 const prev=dualSaveQueue;
 dualSaveQueue=(async()=>{
  await Promise.resolve(prev).catch(()=>{});
  let lastError=null;
  try{
   while(dualSavePending!==null){
    const t=dualSavePending;dualSavePending=null;
    if(window.__AUDIT_STORAGE_BLOCK)continue; /* 監査前に積まれた分も監査中は書かない */
    try{await once(t);lastError=null}
    catch(e){window.__IDB_SAVE_FAILED=true;try{logAppError("二重保存","IndexedDBへの保存に失敗しました："+((e&&e.message)||e));if(e&&typeof e==="object")e.__idbLogged=true}catch(_){}lastError=e}
   }
  }finally{dualSaveRunning=false}
  if(lastError)throw lastError;
  return true;
 })();
 return dualSaveQueue;
}
function chooseSavedSource(localData,idbData){
 if(!localData&&!idbData)return"none";
 if(!localData)return"idb";
 if(!idbData)return"local";
 const lt=Number(localData._savedAt)||0,it=Number(idbData._savedAt)||0;
 if(lt!==it)return lt>it?"local":"idb";
 const ls=Number(localData._saveSeq)||0,is=Number(idbData._saveSeq)||0;
 if(ls!==is)return ls>is?"local":"idb";
 return"local";
}
async function initFromIDB(){
 try{if(navigator.storage&&navigator.storage.persist)await navigator.storage.persist()}catch(e){}
 try{
  const all=await idbGetMany(["__data__"]); /* v997: 起動時も写真まで全部読まない */
  const localRaw=localStorage.getItem(KEY);let localData=null;
  try{localData=localRaw?JSON.parse(localRaw):null}catch(e){}
  let idbData=null;
  try{idbData=all["__data__"]?JSON.parse(all["__data__"]):null}catch(e){try{quarantineBrokenData(all["__data__"],e,"IndexedDB読み込み")}catch(_){}try{logAppError("読み込み","IndexedDBの記録を読めなかったため、端末内の控えを使います")}catch(_){}}
  const isObj=x=>!!x&&typeof x==="object"&&!Array.isArray(x);
  if(!isObj(localData))localData=null;
  if(!isObj(idbData))idbData=null;
  if(window.__PENDING_SAVE&&!window.__BOOT_LOCAL_VALID&&idbData){
   /* v893: 控えが無い/壊れている状態の起動直後入力は、IDBの本物を土台に合流する（seedで上書きしない） */
   const pending=data;data=normalizeData(idbData);fillSavedKeys();
   for(const k in pending){
    if(Array.isArray(pending[k])&&Array.isArray(data[k])){
     const ids=new Set(data[k].map(x=>x&&x.id));
     for(const item of pending[k])if(item&&typeof item==="object"&&item.id&&!ids.has(item.id))data[k].push(item);
    }
   }
   if(pending.vault&&!data.vault)data.vault=pending.vault;
   window.__LOAD_FAILED=false;storageOK=true;ensureFields();
  }else if(window.__PENDING_SAVE){
   /* 起動直後の入力を、後から読み込んだ古い記録で上書きしない */
   ensureFields();
  }else if(chooseSavedSource(localData,idbData)==="idb"){
   data=normalizeData(idbData);fillSavedKeys();window.__LOAD_FAILED=false;storageOK=true;ensureFields();
   try{writeMainStorage(all["__data__"],{reconcile:true})}catch(e){lastPersistedText=all["__data__"]}
  }else if(localData){
   data=normalizeData(localData);fillSavedKeys();window.__LOAD_FAILED=false;storageOK=true;ensureFields();lastPersistedText=localRaw;
   await dualSaveToIDB(localRaw);
  }else{
   ensureFields();
  }
 }catch(e){
  /* IndexedDBが使えなくても、localStorageの記録で起動して保存を止めない */
  try{logAppError("読み込み","IndexedDBを使えなかったため、端末内の控えで起動しました")}catch(_){}
 }
 window.__IDB_READY=true;
 try{
  if(window.__PENDING_SAVE){window.__PENDING_SAVE=false;save()}
  /* v893: 読み込み時の修復（除外・初期値化）は自動保存しない。保存領域の元データはそのまま残し、利用者の明示的な保存でだけ確定する */
 }catch(e){try{logAppError("保存","起動後の保存に失敗しました："+((e&&e.message)||e))}catch(_){}}
 try{render()}catch(e){try{tab="home";if(typeof _lastAppHTML!=="undefined")_lastAppHTML=null;render()}catch(_){showBootRecovery(e)}}
}
/* ----- 貼り付け分解（共通） ----- */
const RECEIPT_STORE_WORDS=["自販機","コンビニ","業務スーパー","エコス","スーパー","ドラッグストア","100円ショップ","イオン","マックスバリュ","西友","ライフ","サミット","OKストア","業務用スーパー"];
const RECEIPT_CAT_ALIAS={"食材":"食費","食品":"食費","飲み物":"食費","お菓子":"食費","洗剤":"雑費","日用品":"雑費","タバコ":"雑費","たばこ":"雑費","電気代":"電気","ガス代":"ガス","水道代":"水道","電話代":"通信費","携帯代":"通信費","電車代":"交通費","バス代":"交通費"};
/* v7.2.1: レシート文字・店名から支払い方法を推定する。
   明示された支払い方法を店名より優先し、推定理由も確認画面へ返す。 */

/* ----- v7.2.0: レシート写真OCR（ブラウザ内・Tesseract.js） ----- */

/* ----- v7.3.0: レシート撮影画面（緑枠ガイド） ----- */
let receiptCameraState={open:false,stream:null,timer:null,ready:false,candidate:null,streak:0,busy:false,overlay:null};
/* ----- レシート貼り付け ----- */
function ensureReceiptPaste(){
 if(!ui.receiptPaste)ui.receiptPaste={text:"",items:null,accountId:"",accountInferred:false,accountSource:"",date:today(),ocr:null,ocrPreview:"",ocrBusy:false};
 const rp=ui.receiptPaste;
 if(rp.accountId===undefined)rp.accountId="";
 if(rp.accountInferred===undefined)rp.accountInferred=false;
 if(rp.accountSource===undefined)rp.accountSource="";
 if(rp.ocr===undefined)rp.ocr=null;
 if(rp.ocrPreview===undefined)rp.ocrPreview="";
 if(rp.ocrBusy===undefined)rp.ocrBusy=false;
 return rp;
}
function receiptPasteTotal(){
 const rp=ensureReceiptPaste();
 return (rp.items||[]).reduce((s,i)=>s+(Number(i.amount)||0),0);
}
function syncReceiptPaste(){
 const rp=ensureReceiptPaste();
 if($("rp-text"))rp.text=$("rp-text").value;
 if($("rp-date")&&$("rp-date").value)rp.date=$("rp-date").value;
 if(rp.items)rp.items.forEach((it,i)=>{
  if($("rp-store-"+i))it.store=$("rp-store-"+i).value.trim();
  if($("rp-name-"+i))it.name=$("rp-name-"+i).value.trim();
  if($("rp-amount-"+i))it.amount=Math.round(parseAmt($("rp-amount-"+i).value))||0;
  if($("rp-cat-"+i))it.categoryId=$("rp-cat-"+i).value;
 });
 return rp;
}
function confirmReceiptPaste(){
 const rp=syncReceiptPaste();
 if(!rp.items||!rp.items.length){warnToast("先にレシートの写真を選んで読み取るか、文章を貼って「読み取る」を押してください");return}
 const payAcc=byId(data.accounts,rp.accountId);
 if(!payAcc||payAcc.archived){toast("支払い方法は何ですか？\n記録ボタンの近くの「支払い方法」から、現金・PayPay・クレジットカードなどを選んでください");return}
 for(const it of rp.items){
  if(!it.name||!it.amount||it.amount<=0){warnToast("品名と金額が入っていない行があります。直すか、その行を削除してください");return}
  if(!byId(data.expenseCats,it.categoryId)){warnToast("カテゴリが選ばれていない行があります");return}
 }
 const recs=rp.items.map(it=>({type:"expense",date:rp.date||today(),amount:Math.round(it.amount),
  categoryId:it.categoryId,accountId:rp.accountId,toAccountId:"",
  memo:((it.store||"")+" "+it.name).trim(),split:null}));
 let topupRec=null;
 if(ui.paypayTopupCtx==="receipt"&&rp.accountId==="paypay"){
  const t=preparePaypayTopup("receipt",receiptPasteTotal(),"",rp.date||today());if(!t)return;topupRec=t.rec;
 }
 if(!topupRec&&!validateTxBalance(recs,"",{ctx:"receipt"}))return;
 if(topupRec)data.transactions.push({id:uid(),...topupRec,deletedAt:null});
 for(const rec of recs){data.transactions.push({id:uid(),...rec,deletedAt:null});
  bumpUsage("expenseCats",rec.categoryId)}
 bumpUsage("accounts",rp.accountId);
 const n=recs.length,total=receiptPasteTotal();
 try{if(rp.ocrPreview&&URL.revokeObjectURL)URL.revokeObjectURL(rp.ocrPreview)}catch(e){}
 ui.receiptPaste={text:"",items:null,accountId:"",accountInferred:false,accountSource:"",date:rp.date,ocr:null,ocrPreview:"",ocrBusy:false};
 save();celebrate("レシート"+n+"件・"+yen(total)+"をお金に記録しました");render();
}
/* ---------- 運動 ---------- */
function ensureExForm(){if(!ui.exForm)ui.exForm={id:"",date:ui.exDate,kind:"cardio",typeId:"walk",minutes:20,loadKg:"",sets:3,reps:20}}
function exFormKcal(){ensureExForm();const f=ui.exForm,t=byId(data.exTypes,f.typeId);if(!t)return 0;
 return exerciseKcal(t,Number(f.minutes)||0,Number(f.loadKg)||0,Number(f.sets)||0,Number(f.reps)||0)}
function openExForm(kind){
 const dr=getDraft("ex");
 if(dr&&!dr.form.id&&dr.form.kind===kind&&dr.form.date===ui.exDate){
  ui.exForm=JSON.parse(JSON.stringify(dr.form));ui._draftRestored="ex";
 }else{
  const first=data.exTypes.find(t=>!t.archived&&t.kind===kind);
  ui.exForm={id:"",date:ui.exDate,kind,typeId:first?first.id:"",minutes:20,loadKg:kind==="strength"&&first?(lastStrengthLoad(first)||""):"",sets:3,reps:20};
  ui._draftRestored="";
 }
 ui.exAddOpen=false;ui.exFormOpen=true;tab="exercise";render();
}
function openExAdd(){ui.exAddOpen=true;render()}
function closeExAdd(){ui.exAddOpen=false;render()}
function pickExKind(kind){ui.exAddOpen=false;openExForm(kind)}
function exAddSheetHTML(logs){
 const inner='<p class="muted u-mb12" >どの運動を記録しますか？'+helpBtn("exerciseKind")+"</p>"+helpBox("exerciseKind")
  +'<div class="grid2">'+[["cardio","🏃","有酸素","#3da97c"],["strength","🏋️","筋トレ","#c05a55"]]
   .map(([kind,icon,name,color])=>{
    const ks=logs.filter(e=>e.kind===kind);
    const kcal=ks.reduce((sum,e)=>sum+(e.kcal||0),0);
    return '<button type="button" class="btn catbtn excard" style="--c:'+color+'" onclick="pickExKind(\''+kind+'\')">'
     +'<b>'+name+'</b>'
     +(ks.length?'<small class="done">記録あり ✓　'+ks.length+"件・"+num(kcal)+"kcal</small>":'<small>タップして記録</small>')
     +"</button>"}).join("")+"</div>"

 return editSheetHTML("🏃 運動を記録","closeExAdd()",inner,null,"full-select");
}
function closeExForm(){clearDraft("ex");ui.exForm=null;ui.exFormOpen=false;render()}
/* ===== 画面: 運動・水 ===== */
function exerciseHTML(){
 const logs=alive(data.exLogs).filter(e=>e.date===ui.exDate&&validExLog(e));
 const isToday=ui.exDate===today();
 let h=pageHeadHTML("🏃","運動","有酸素・筋トレ");
 h+='<div class="datenav"><button type="button" class="btn navbtn" aria-label="前の日" onclick="ui.exDate=addDays(ui.exDate,-1);render()">‹</button>'
  +'<div class="datelabel">'+dateLabel(ui.exDate).replace('（日）','<span class="sun">（日）</span>')+(isToday?"　今日":"")+"</div>"
  +'<button type="button" class="btn navbtn" aria-label="次の日" onclick="ui.exDate=addDays(ui.exDate,1);render()">›</button></div>';
 if(!isToday)h+='<button class="btn full margin-tight" onclick="ui.exDate=today();render()">今日に戻る</button>';
 /* v10.7.0: 食事ページと同じく、下の＋から有酸素・筋トレを選んで入力する */
 h+='<div class="card red"><p class="muted u-m0" >この日の消費</p>'
  +'<div class="bigtotal">'+kcalHTML(exKcalOn(ui.exDate))+'</div></div>';
 h+='<div class="card"><h2 class="h2">この日の記録</h2>';
 h+=logs.length?logs.map(e=>{const t=byId(data.exTypes,e.typeId);
   const swipeKey="ex:"+e.id;
   return '<div class="swipe-wrap"><div class="swipe-actions"><button type="button" class="swipe-act gray" aria-label="運動を編集" onclick="ui._swipeOpenKey=null;editEx(\''+e.id+'\')">編集</button><button type="button" class="swipe-act red" aria-label="この運動を削除" onclick="ui._swipeOpenKey=null;deleteExById(\''+e.id+'\')">削除</button></div>'
   +'<button type="button" class="row rowtap swipe-front'+(ui._swipeOpenKey===swipeKey?" swipe-open":"")+'"'+lpAttrs("ex",e.id)+' onclick="if(ui._swipeOpenKey){ui._swipeOpenKey=null;render();return}editEx(\''+e.id+'\')" ontouchstart="rowSwipeStart(event)" ontouchmove="rowSwipeMove(event)" ontouchend="rowSwipeEnd(event,\'ex\',\''+e.id+'\')" ontouchcancel="rowSwipeCancel()"><span class="grow u-tal" ><b>'+esc(t?t.name:"（不明）")+'</b><small>'
    +(e.kind==="strength"?strengthLabel(e.loadKg,e.reps,e.sets):exMinutesLabel(e.minutes))
    +'</small></span><b>'+num(e.kcal)+'kcal</b><span class="chev">›</span></button></div>'}).join("")
  :emptyHTML("まだ運動の記録がありません。下の＋から記録できます。");
 h+="</div>";
 h+=homeWaterHTML(ui.exDate,true)+'<p class="muted">通知は9・11・13・15・17・19・21時</p>'; /* v10.28.201: ホームと同じ水ウィジェット（同じ記録なので連動） */
 const avg7=Math.round([...Array(7)].map((_,i)=>exKcalOn(addDays(today(),-i))).reduce((a,b)=>a+b,0)/7);
 const st7=alive(data.exLogs).filter(e=>e.kind==="strength"&&validExLog(e)&&e.date>addDays(today(),-7)&&e.date<=today());
 const stReps=st7.reduce((sum,e)=>sum+(Number(e.reps)||0)*(Number(e.sets)||0),0);
 h+='<details class="acc"><summary>運動の統計'+helpBtn("exStats")+'</summary><div class="inner">'+helpBox("exStats")
  +'<p>直近7日の1日平均消費：<b>'+num(avg7)+'kcal</b></p>'
  +'<p>直近7日の筋トレ：<b>'+st7.length+'件・合計'+num(stReps)+'回</b></p></div></details>';
 h+='<div class="u-flex-gap10">'
  +'<button type="button" class="btn add-row-btn" aria-label="運動を記録" onclick="openExAdd()">＋ 運動を記録</button>'
  +"</div>";
 if(ui.exAddOpen)h+=exAddSheetHTML(logs);
 return h+(ui.exFormOpen&&ui.exForm?exSheetHTML():"");
}
const EX_MINUTE_OPTIONS=[5,10,15,20,25,30,40,50,60,70,80,90,100,110,120];
const LIGHT_WORK_MINUTES=[120,180,240];
function setExType(id){
 ensureExForm();syncExForm();const f=ui.exForm;
 f.typeId=id;
 const t=byId(data.exTypes,id);
 if(f.kind==="strength")f.loadKg=t?(lastStrengthLoad(t)||""):"";
 if(isLightWorkType(t)){if(!LIGHT_WORK_MINUTES.includes(Number(f.minutes)))f.minutes=120}
 else if(f.kind==="cardio"&&Number(f.minutes)>=120)f.minutes=20;
 render();
}
/* v10.15.2: 右側のキロ数箱をタップすると、10kgから50kgまで5kg刻みの縦リストが出る */
const EX_LOAD_OPTIONS=[10,15,20,25,30,35,40,45,50];
function setExLoad(typeId,kg){
 ensureExForm();syncExForm();const f=ui.exForm;
 f.typeId=typeId;f.loadKg=kg;
 rememberStrengthLoad(typeId,kg);
 save();render();
}
function exLoadSelectHTML(t,on){
 const cur=lastStrengthLoad(t);
 const opts=EX_LOAD_OPTIONS.slice();
 if(cur>0&&!opts.includes(cur)){opts.push(cur);opts.sort((a,b)=>a-b)}
 return '<span class="pulldown-wrap width-92">'
  +'<select aria-label="'+esc(t.name)+'のキロ数" onchange="setExLoad(\''+t.id+'\',Number(this.value))" '
  +'class="pulldown-select ex-load-select'+(on?" is-on":"")+'">'
  +(cur>0?"":'<option value="" selected>--kg</option>')
  +opts.map(kg=>'<option value="'+kg+'"'+(cur===kg?" selected":"")+">"+kg+"</option>").join("")
  +'</select><span aria-hidden="true" class="pulldown-chev">⌄</span></span>';
}
function setExField(key,val,inputId){
 ensureExForm();syncExForm();ui.exForm[key]=val;
 const el=inputId?$(inputId):null;if(el)el.value=val;
 render();
}
function exSheetHTML(){
 ensureExForm();const f=ui.exForm;
 const isStrength=f.kind==="strength";
 const title=(isStrength?"筋トレ":"有酸素")+(f.id?"を編集":"を記録");
 let h=(f.date===today()?"":'<p class="muted mb-8">対象日：'+dateLabel(f.date)+'</p>');
 h+=draftBannerHTML("ex")+'<div class="card">';
 const exTypeList=sortByUsage(data.exTypes.filter(t=>!t.archived&&t.kind===f.kind),"exTypes");
 h+='<div class="field"><span>種目'+helpBtn("exType")+'</span>'+helpBox("exType");
 if(f.kind==="strength"){
  /* v10.15.1: 種目と前回のキロ数は一体化せず、横に分離した箱で出す */
  h+='<div class="grid-gap">'
   +exTypeList.map(t=>{
     const kg=lastStrengthLoad(t),on=f.typeId===t.id;
     return '<div class="grid-side">'
      +'<button type="button" class="chip'+(on?" on":"")+' chip-red-ellipsis" onclick="setExType(\''+t.id+'\')">'
      +esc(t.name)+(t.part?"（"+esc(t.part)+"）":"")+"</button>"
      +exLoadSelectHTML(t,on)+"</div>";
    }).join("")+"</div>";
 }else{
  h+='<label>運動の種類<select onchange="setExType(this.value)">'
   +exTypeList.map(t=>'<option value="'+t.id+'"'+(f.typeId===t.id?" selected":"")+">"+esc(t.name)+(t.part?"（"+esc(t.part)+"）":"")+"</option>").join("")+"</select></label>";
 }
 h+="</div>";
 if(f.kind==="cardio"&&isLightWorkType(byId(data.exTypes,f.typeId))){
  h+='<div class="field"><span>作業した時間'+helpBtn("exTime")+'</span>'+helpBox("exTime")
   +'<p class="muted mb-8">座っての軽い作業（お菓子の箱折り・チラシ数えなど）です。2時間・3時間・4時間から選んでね。</p>'
   +'<div class="grid-3">'+LIGHT_WORK_MINUTES.map(m=>'<button type="button" class="chip'+(Number(f.minutes)===m?" on":"")+' btn-tall" onclick="setExField(\'minutes\','+m+')">'+exMinutesLabel(m)+'</button>').join("")+'</div></div>';
 }else if(f.kind==="cardio"){
  h+='<div class="field"><span>運動した時間'+helpBtn("exTime")+'</span>'+helpBox("exTime")
   +pulldownHTML("運動した時間",f.minutes,EX_MINUTE_OPTIONS.concat(Number(f.minutes)>0&&!EX_MINUTE_OPTIONS.includes(Number(f.minutes))?[Number(f.minutes)]:[]).sort((a,b)=>a-b).map(m=>[m,m+"分"]),"setExField('minutes',Number(this.value))")
   +"</div>";
 }else{
  h+='<div class="field"><span>何回・何セット？</span>'
   +'<div class="grid2">'
   +'<div><small class="muted">回数（1セット）</small>'
   +pulldownHTML("回数",f.reps,[10,20,30,40,50].map(n=>[n,n+"回"]),"setExField('reps',Number(this.value))")+"</div>"
   +'<div><small class="muted">セット数</small>'
   +pulldownHTML("セット数",f.sets,[1,2,3,4,5].map(n=>[n,n+"セット"]),"setExField('sets',Number(this.value))")+"</div>"
   +"</div>"
   +'<p class="muted u-mt8">'+esc(strengthLabel(f.loadKg,f.reps,f.sets))+"（合計"+num((Number(f.reps)||0)*(Number(f.sets)||0))+"回）</p></div>";
 }
 if(!latestWeight())h+='<p class="muted">体重が未記録のため65kgで計算しています。</p>';
 h+=exBarHTML();
 h+='<div class="formactions"><button type="button" class="btn primary full" onclick="saveEx()">'+(f.id?"保存する":"登録して終わる")+"</button>"
  +(f.id?"":'<button type="button" class="btn full" onclick="saveEx(true)">続けて入力</button>')
  +'<button type="button" class="btn full" onclick="closeExForm()">‹ 戻る</button>'
  +(f.id?'<button type="button" class="btn sub full" onclick="deleteEx()">削除</button>':"")+'</div>';
 h+="</div>";
 return editSheetHTML(title,"closeExForm()",h,null,"full-select");
}
function syncExForm(){const f=ui.exForm;if(!f)return;
 /* 軽作業は2時間／4時間の2択で分数入力欄がない。種目切替直後の再描画で
    古い分数入力欄の値が上書きしないよう、軽作業のときは読まない */
 if($("ef-minutes")&&!isLightWorkType(byId(data.exTypes,f.typeId)))f.minutes=$("ef-minutes").value;
 if($("ef-load"))f.loadKg=$("ef-load").value;
 if($("ef-reps"))f.reps=$("ef-reps").value;
 if($("ef-sets"))f.sets=$("ef-sets").value;}
/* v10.28.190: 同じ運動の保存ボタン連打・続けて入力の誤操作を防ぐ。
   同一日・同一種目・同一内容だけを重複候補とし、編集保存は対象外にする。 */
function sameExRecord(a,b){
 return a&&b&&a.date===b.date&&a.kind===b.kind&&a.typeId===b.typeId
  &&Number(a.minutes||0)===Number(b.minutes||0)&&Number(a.loadKg||0)===Number(b.loadKg||0)
  &&Number(a.sets||0)===Number(b.sets||0)&&Number(a.reps||0)===Number(b.reps||0);
}
function validExLog(e){if(e.kind!=="strength")return true;const t=byId(data.exTypes,e.typeId);return t&&t.requiresWeight===false?true:Number(e.loadKg)>0}
function saveEx(continueInput){
 ensureExForm();syncExForm();const f=ui.exForm;
 const kcal=exFormKcal();
 if(f.kind==="cardio"&&!(Number(f.minutes)>0)){toast("時間を入力してください");return}
 if(f.kind==="strength"&&(!(Number(f.reps)>0)||!(Number(f.sets)>0))){toast("回数とセット数を入力してください");return}
 if(f.kind==="strength"){const _t=byId(data.exTypes,f.typeId);if(!(_t&&_t.requiresWeight===false)&&!(Number(f.loadKg)>0)){toast("重量（kg）を入力してください");return}}
 const rec={date:f.date,kind:f.kind,typeId:f.typeId,minutes:f.kind==="strength"?0:Number(f.minutes)||0,loadKg:Number(f.loadKg)||0,sets:Number(f.sets)||0,reps:Number(f.reps)||0,kcal};
 /* v10.28.199: 軽作業（平日の仕事）は警告の対象外。有酸素・筋トレの警告の目安もゆるめた */
 if(!f.id&&f.date===today()&&!isLightWorkType(byId(data.exTypes,f.typeId))){
  const todayLogs=alive(data.exLogs).filter(e=>e.date===f.date&&!isLightWorkType(byId(data.exTypes,e.typeId)));
  const todayMinutes=todayLogs.reduce((n,e)=>n+(Number(e.minutes)||0),0)+Number(rec.minutes||0);
  const todayKcal=todayLogs.reduce((n,e)=>n+(Number(e.kcal)||0),0)+Number(rec.kcal||0);
  if(todayMinutes>240||todayKcal>1500||todayLogs.length>=10){
   if(!cfm("今日はすでに運動を多めに記録しています。\n合計目安："+todayMinutes+"分・"+num(todayKcal)+"kcal\n無理せず休憩してから追加しますか？\nOK：追加する／キャンセル：記録しない",()=>saveEx(continueInput)))return;
  }
 }
 if(f.id)Object.assign(byId(data.exLogs,f.id),rec);
 else{
  const duplicate=alive(data.exLogs).find(e=>sameExRecord(e,rec));
  if(duplicate&&!cfm("同じ内容の運動がすでに記録されています。\nもう1件追加しますか？",()=>saveEx(continueInput)))return;
  data.exLogs.push({id:uid(),...rec,deletedAt:null});
 }
 if(f.kind==="strength")rememberStrengthLoad(f.typeId,f.loadKg);
 bumpUsage("exTypes",f.typeId);clearDraft("ex");
 const wasEdit=!!f.id;
 if(continueInput&&!wasEdit){
  let nextType=byId(data.exTypes,f.typeId);
  if(f.kind==="strength"){
   const doneIds=new Set(alive(data.exLogs).filter(e=>e.date===f.date&&e.kind==="strength").map(e=>e.typeId));
   nextType=data.exTypes.find(t=>!t.archived&&t.kind==="strength"&&!doneIds.has(t.id))||nextType;
  }
  ui.exForm={id:"",date:f.date,kind:f.kind,typeId:nextType?nextType.id:f.typeId,minutes:f.minutes,loadKg:f.kind==="strength"&&nextType?(lastStrengthLoad(nextType)||""):"",sets:f.sets,reps:f.kind==="strength"?20:f.reps};
  ui.exFormOpen=true;
 }else{ui.exForm=null;ui.exFormOpen=false}
 save();celebrate(continueInput&&!wasEdit?"運動を登録しました。続けて入力できます":"運動を登録しました（"+num(kcal)+"kcal消費）");render();
}
function editEx(id){const e=byId(data.exLogs,id);if(!e)return;ui.exDate=e.date;ui.exForm={id:e.id,date:e.date,kind:e.kind,typeId:e.typeId,minutes:e.minutes,loadKg:e.loadKg||"",sets:e.sets||3,reps:e.reps||10};draftSnapSet("ex",ui.exForm);const _dr=draftForEdit("ex",id);if(_dr){ui.exForm=_dr;ui.exDate=_dr.date||e.date;ui._draftRestored="ex"}ui.exAddOpen=false;ui.exFormOpen=true;const jump=tab!=="exercise";tab="exercise";render();if(jump)window.scrollTo(0,0)}
function deleteEx(){const e=ui.exForm&&byId(data.exLogs,ui.exForm.id);if(!e)return;if(!confirmDelete(exDeleteLabel(e),"種目と消費カロリーの記録が消えます",undefined,()=>deleteEx()))return;e.deletedAt=new Date().toISOString();ui.exForm=null;ui.exFormOpen=false;save();render();undoDeleteToast([{coll:"exLogs",id:e.id}])}

/* ---------- 家計簿 ---------- */
/* v10.10.8: 新規の記録は、間違えて記録しないよう種類（収入・支出・振替）も
   カテゴリ・口座も未選択で開く。種類を選んでから金額・カテゴリ等が出る。
   「タバコを買う」だけは支出・タバコを選んだ状態で開く（openTobaccoForm）。 */
function ensureFinForm(){if(!ui.finForm)ui.finForm={id:"",type:"",date:today(),amount:"",categoryId:"",accountId:"",toAccountId:"",memo:"",rent:"",kanri:""}}
/* ---------- v6.9.0: タバコ・自販機の集計（メモの言葉で集める支出） ---------- */
const MEMO_STATS=[
 {key:"tobacco",icon:"🚬",name:"タバコ",re:/タバコ|たばこ|煙草/,example:"コンビニ タバコ 600",help:"tobacco"},
 {key:"vending",icon:"🥤",name:"自販機",re:/自販機|自動販売機/,example:"自販機 コーヒー 現金 120",help:"vending"}];
function memoPurchases(re){
 const tobaccoCatIds=re===MEMO_STATS[0].re?data.expenseCats.filter(c=>c.name==="タバコ").map(c=>c.id):[];
 return alive(data.transactions)
  .filter(t=>t.type==="expense"&&(re.test(String(t.memo||""))||tobaccoCatIds.includes(t.categoryId))
   &&Number(t.amount)>0&&/^\d{4}-\d{2}-\d{2}$/.test(String(t.date||"")))
  .sort((a,b)=>a.date.localeCompare(b.date));
}
/* v10.7.1: 家計簿の「よく使う」からタバコ購入をすぐ記録する。
   v10.8.2: 種類=支出・カテゴリ=タバコを最初から選んだ状態で開く。
   カテゴリが無ければ作り、メモにも「タバコ」を入れるので集計・履歴に連動する */
function lastTobaccoTx(){const list=memoPurchases(MEMO_STATS[0].re);return list.length?list[list.length-1]:null}
function ensureTobaccoCategory(){
 let cat=data.expenseCats.find(c=>c.name==="タバコ");
 let changed=false;
 if(!cat){
  cat={id:data.expenseCats.some(c=>c.id==="exp-tabako")?uid():"exp-tabako",name:"タバコ",icon:"🚬",color:"#71809a",archived:false};
  const zi=data.expenseCats.findIndex(c=>c.name==="雑費");
  if(zi>=0)data.expenseCats.splice(zi,0,cat);else data.expenseCats.push(cat);
  changed=true;
 }else{
  if(cat.archived){cat.archived=false;changed=true}
  if(["","⭐","⭐️","★","☆"].includes(String(cat.icon||"").trim())){cat.icon="🚬";changed=true}
 }
 if(changed&&!save())return data.expenseCats.find(c=>!c.archived&&c.name==="タバコ")||null;
 return cat;
}
function openTobaccoForm(){
 const last=lastTobaccoTx();
 const cat=ensureTobaccoCategory()||data.expenseCats.find(c=>!c.archived&&c.name==="雑費")||data.expenseCats.find(c=>!c.archived);
 const lastAcc=last?data.accounts.find(a=>a.id===last.accountId&&!a.archived):null;
 const cash=data.accounts.find(a=>a.id==="cash"&&!a.archived);
 const acc=lastAcc||cash||data.accounts.find(a=>!a.archived);
 ui.finForm={id:"",type:"expense",date:today(),amount:last?last.amount:"",categoryId:cat?cat.id:"",accountId:acc?acc.id:"",toAccountId:"paypay",memo:"タバコ",rent:"",kanri:""};
 ui._draftRestored="";ui.finFromConfirm=false;ui.finBalanceOpen=false;ui.finStep=finInitialStep(ui.finForm);ui.finFormOpen=true;tab="finance";render();
}
/* ===== 画面: 家計簿 ===== */

