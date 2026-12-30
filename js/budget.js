function pulldownHTML(label,current,options,onchange){
 const cur=String(current);
 return '<span class="pulldown-wrap"><select class="pulldown-select" aria-label="'+esc(label)+'" onchange="'+onchange+'">'
  +options.map(o=>'<option value="'+esc(o[0])+'"'+(cur===String(o[0])?" selected":"")+">"+esc(o[1])+"</option>").join("")
  +'</select><span class="pulldown-chev" aria-hidden="true">⌄</span></span>';
}
function isLightWorkType(t){return !!t&&(t.id==="light_work"||t.name==="軽作業")}
function exMinutesLabel(minutes){
 const m=Math.round(Number(minutes)||0);
 if(m>=60&&m%60===0)return (m/60)+"時間";
 if(m>60)return Math.floor(m/60)+"時間"+(m%60)+"分";
 return m+"分";
}
function balanceToday(){const b=balanceOn(today());return{...b,ex:b.exercise,consumption:b.expenditure,diff:b.net,target:b.targetIntake,remain:b.remaining}}
/* 旧アプリ（v0.9.0）のバランス計算・判定を移植 */
function weightAt(date){const sorted=[...data.weights].sort((a,b)=>a.date.localeCompare(b.date));const past=sorted.filter(x=>x.date<=date);const e=past.length?past[past.length-1]:sorted[0];return e?e.kg:null}
function missingProfile(date){const m=[];if(!Number(data.profile.height))m.push("身長");if(!Number(data.profile.birthYear))m.push("生まれ年");if(weightAt(date||today())===null)m.push("体重の記録");return m}
function goalPlan(date){const w=weightAt(date),g=Number(data.profile.goalWeight);if(w===null||!g)return null;
 const diff=Math.round((w-g)*10)/10,hgt=Number(data.profile.height)/100;
 const targetBmi=hgt?Math.round(g/(hgt*hgt)*10)/10:null;
 if(Math.abs(diff)<=0.3)return{mode:"maintain",paceKgPerWeek:0,deficitKcal:0,diffKg:diff,targetBmi};
 if(diff>0){const pace=Math.min(0.5,0.01*w);return{mode:"loss",paceKgPerWeek:pace,deficitKcal:Math.round(pace*7200/7),diffKg:diff,targetBmi}}
 return{mode:"gain",paceKgPerWeek:-0.25,deficitKcal:-Math.round(0.25*7200/7),diffKg:diff,targetBmi}}
function balanceOn(date){
 const intake=Math.round(mealKcalOn(date)),exercise=Math.round(exKcalOn(date)),missing=missingProfile(date),w=weightAt(date);
 const hgt=Number(data.profile.height),by=Number(data.profile.birthYear);let b=null;
 if(w!==null&&hgt&&by)b=10*w+6.25*hgt-5*(Number(date.slice(0,4))-by)+(data.profile.sex==="male"?5:data.profile.sex==="female"?-161:-78);
 if(b===null||w===null)return{date,ready:false,missing,intake,exercise,bmr:null,base:null,expenditure:null,net:null,targetIntake:null,floored:false,remaining:null,weightKg:w};
 const base=Math.round(b*1.2),expenditure=base+exercise,plan=goalPlan(date);
 let target=null,floored=false;
 if(plan){const raw=expenditure-plan.deficitKcal;floored=plan.deficitKcal>0&&raw<Math.round(b);target=Math.round(floored?b:raw)}
 return{date,ready:true,missing:[],intake,exercise,bmr:Math.round(b),base,expenditure,net:intake-expenditure,targetIntake:target,floored,remaining:target===null?null:target-intake,weightKg:w};
}
function walkMinutes(kcal,kg){return Math.max(0,Math.ceil(kcal/(1.05*3*(kg||60)/60)))}
function weightTrend(days){
 const span=Math.max(days,14),from=addDays(today(),-(span-1)),map={};
 for(const x of data.weights)if(x.date>=from&&x.date<=today())map[x.date]=x.kg;
 const points=Object.keys(map).sort().map(d=>({date:d,kg:map[d]}));
 const sorted=[...data.weights].sort((a,b)=>a.date.localeCompare(b.date));
 const latestE=[...sorted].reverse().find(x=>x.date<=today())||sorted[0]||null;
 let slope=null;
 if(points.length>=3&&diffDays(points[0].date,points[points.length-1].date)>=4){
  const xs=points.map(pt=>diffDays(points[0].date,pt.date)),ys=points.map(pt=>pt.kg);
  const mx=xs.reduce((s,v)=>s+v,0)/xs.length,my=ys.reduce((s,v)=>s+v,0)/ys.length;
  let nn=0,dd=0;xs.forEach((x,i)=>{nn+=(x-mx)*(ys[i]-my);dd+=(x-mx)*(x-mx)});
  if(dd)slope=Math.round(nn/dd*7*100)/100;
 }
 return{points,from,latest:latestE?latestE.kg:null,latestDate:latestE?latestE.date:null,slopePerWeek:slope};
}
function trendFindings(days){
 const start=addDays(today(),-(days-1));
 const dates=[...Array(days)].map((_,i)=>addDays(start,i));
 const trend=weightTrend(days),plan=goalPlan(today());
 const exs=alive(data.exLogs).filter(e=>e.date>=start&&e.date<=today());
 const exCount=exs.length,exMinutes=Math.round(exs.reduce((s,e)=>s+(Number(e.minutes)||0),0));
 const mealDates=dates.filter(d=>mealKcalOn(d)>0);
 const out={days,mealDays:mealDates.length,ready:false,missing:missingProfile(today()),findings:[]};
 const d=out.findings;
 if(out.missing.length){d.push({tone:"info",title:"計算に必要な情報が足りません",detail:"プロフィールと体重の記録で「"+out.missing.join("・")+"」を入れると、消費カロリーや目安が出ます。"});return out}
 if(!Number(data.profile.goalWeight))d.push({tone:"info",title:"目標体重が未入力です",detail:"プロフィールで目標体重を入れると、摂取カロリーの目安と目標までの見込みが出ます。"});
 if(mealDates.length===0){d.push({tone:"info",title:"食事の記録がありません",detail:"直近"+days+"日間に食事の記録がありません。食べたものを記録すると、摂取と消費のバランスが分かります。"});out.ready=true;return out}
 const rows=mealDates.map(dt=>balanceOn(dt));
 const avgIntake=Math.round(rows.reduce((s,r)=>s+r.intake,0)/rows.length);
 const avgExp=Math.round(rows.reduce((s,r)=>s+(r.expenditure||0),0)/rows.length);
 const avgEx=Math.round(rows.reduce((s,r)=>s+r.exercise,0)/rows.length);
 const avgBase=Math.round(rows.reduce((s,r)=>s+(r.base||0),0)/rows.length);
 const kg=trend.latest??60;
 out.ready=true;out.avgIntake=avgIntake;out.avgExpenditure=avgExp;out.avgNet=avgIntake-avgExp;
 const v=avgIntake-avgExp;
 d.push({tone:"info",title:"摂取と消費（記録した"+mealDates.length+"日の平均）",
  detail:"摂取 "+num(avgIntake)+"kcal ／ 消費 "+num(avgExp)+"kcal（基本 "+num(avgBase)+"＋運動 "+num(avgEx)+"）。差し引き "+(v>=0?"+":"−")+num(Math.abs(v))+"kcal／日。"});
 if(plan){
  const gap=v+plan.deficitKcal;out.gap=gap;
  if(plan.mode==="maintain"){
   d.push(Math.abs(v)<=150
    ?{tone:"good",title:"目標体重の近くです。いまのバランスがちょうどよい状態",detail:"摂取と消費がほぼ釣り合っています。この調子で続けましょう。"}
    :{tone:"warn",title:v>0?"維持には、摂取がやや多めです":"維持には、摂取がやや少なめです",
      detail:"差し引き "+(v>0?"+":"−")+num(Math.abs(v))+"kcal／日。体重を保つには、0に近づけるのが目安です。"});
  }else if(plan.mode==="loss"){
   if(gap<=100)d.push({tone:"good",title:"目標ペースに乗っています",
    detail:"目標ペース（週"+plan.paceKgPerWeek.toFixed(1)+"kg減）に必要な"+num(plan.deficitKcal)+"kcal／日の不足を、ほぼ確保できています。"});
   else d.push({tone:"warn",title:avgIntake>avgBase?"摂取カロリーが多めの傾向です":"運動が少なめの傾向です",
    detail:"目標ペースより1日あたり約"+num(gap)+"kcal多い状態です。対策は次のどちらか、または半分ずつでも構いません。\n・食事を約"+num(gap)+"kcal減らす（間食や主食の量など）\n・運動で約"+num(gap)+"kcal増やす（散歩なら約"+walkMinutes(gap,kg)+"分／日）"});
  }else{
   const need=-(v+plan.deficitKcal);
   d.push(v>=-plan.deficitKcal-100
    ?{tone:"good",title:"増量のペースに乗っています",detail:"目標体重に向けて、1日あたりおよそ"+num(-plan.deficitKcal)+"kcalの余裕を確保できています。"}
    :{tone:"warn",title:"増量には、摂取が少なめです",detail:"目標ペースには、あと1日あたり約"+num(Math.max(0,need))+"kcal多く摂るのが目安です。"});
  }
  if(plan.deficitKcal>0&&balanceOn(today()).floored)
   d.push({tone:"info",title:"摂取の目安は、基礎代謝を下回らないようにしています",detail:"食事を減らし過ぎないよう、足りない分は運動で補う形の目安にしています。"});
  if(plan.targetBmi!==null&&plan.targetBmi<18.5)
   d.push({tone:"warn",title:"目標体重のBMIが"+plan.targetBmi+"と低めです",detail:"無理のない目標か、一度見直してみてください。体調に不安があるときは、医師や管理栄養士に相談することをおすすめします。"});
 }
 if(exCount===0)d.push({tone:"info",title:"直近"+days+"日間は運動の記録がありません",detail:"短い散歩でも、記録すると消費カロリーに加わります。10分でも消費の目安が分かります。"});
 else d.push({tone:"info",title:"運動："+exCount+"回・"+exMinutes+"分",detail:"1日平均で約"+num(Math.round(exs.reduce((s,e)=>s+(e.kcal||0),0)/days))+"kcal消費しています（記録のない日も含めた平均）。"});
 if(trend.slopePerWeek!==null){
  const expected=Math.round(-v*7/7200*100)/100;
  d.push({tone:"info",title:"体重の動き：週あたり "+(trend.slopePerWeek>0?"+":"")+trend.slopePerWeek+"kg",
   detail:"カロリーの記録から見込まれる動きは週あたり "+(expected>0?"+":"")+expected+"kg です。"});
  if(days>=7&&Math.abs(trend.slopePerWeek-expected)>0.5)
   d.push({tone:"info",title:"体重の動きと、記録のカロリーが合っていません",detail:"食事や運動の記録漏れ、体重を測る時間帯の違い、水分や塩分による日々の変動などが考えられます。数日〜1週間単位で見るのが目安です。"});
  if(plan&&plan.mode!=="maintain"){
   const pace=plan.mode==="loss"?-trend.slopePerWeek:trend.slopePerWeek;
   const weeks=pace>0.05?Math.ceil(Math.abs(plan.diffKg)/pace):null;
   d.push({tone:"info",title:"目標体重まで あと "+Math.abs(plan.diffKg)+"kg",
    detail:weeks?"いまのペースなら、およそ"+weeks+"週間が見込みです。"
      :"目標ペース（週"+Math.abs(plan.paceKgPerWeek).toFixed(2).replace(/0$/,"")+"kg）なら、およそ"+Math.ceil(Math.abs(plan.diffKg)/Math.abs(plan.paceKgPerWeek))+"週間です。"});
  }
 }else if(plan&&plan.mode!=="maintain"){
  d.push({tone:"info",title:"目標体重まで あと "+Math.abs(plan.diffKg)+"kg",
   detail:"目標ペース（週"+Math.abs(plan.paceKgPerWeek).toFixed(2).replace(/0$/,"")+"kg）なら、およそ"+Math.ceil(Math.abs(plan.diffKg)/Math.abs(plan.paceKgPerWeek))+"週間です。体重を毎日測ると、実際の動きも分かります。"});
 }
 return out;
}
function explainBalance(){
 const b=balanceToday(),lines=[];
 if(!b.ready){lines.push("プロフィールの「"+b.missing.join("・")+"」を入れると、あと何kcal食べられるか分かります。");return lines}
 if(b.remain===null)lines.push("目標体重を入れると、あと何kcal食べられるか分かります。");
 else if(b.remain>0)lines.push("あと "+num(b.remain)+"kcal 食べられます（おにぎり約"+Math.max(1,Math.round(b.remain/180))+"個分）。");
 else if(b.remain===0)lines.push("今日の目安ちょうどです。");
 else lines.push("目安を "+num(-b.remain)+"kcal 超えています。明日で調整すれば大丈夫です。");
 const w=latestWeight(),g=Number(data.profile.goalWeight);
 if(g&&w&&g<w){
  const need=b.intake-b.target;
  if(need>30){const mins=Math.ceil(need/(1.05*3*(w||65))*60);lines.push("目標体重に向けて、今日あと散歩 約"+mins+"分ぶんの運動があると目安に戻ります。")}
  else lines.push("目標体重に向けて、今日の運動は足りています。この調子です。");
 }
 if(b.target!==null&&b.intake>0&&b.intake<b.target*0.6)lines.push("食事が少なめです。無理せず、もう少し食べてください。");
 if(b.ex===0)lines.push("今日はまだ運動の記録がありません。短い散歩でもOKです。");
 else lines.push("今日の運動消費は "+num(b.ex)+"kcal です。");
 return lines;
}

/* v905: 今日のカロリー収支カード（傾向と対策の詳細表示）。
   色の意味を統一：青＝摂取（入る）、黒＝消費（出る）、青灰＝基本消費、
   緑＝運動・目安内、赤＝目安オーバー。目安が無い時は収支を色で判定しない。
   円は摂取／目安の実進捗だけを描く（100%超えは満タン＋赤＋実%表示）。
   inline style・直書き色・absoluteは増やさない（SVG属性とCSS変数で描く）。 */
function calorieBalanceHTML(o){
 const over=o.remaining!==null&&o.remaining<0;
 const netCls=o.targetIntake===null?"calbal-ink":over?"calbal-over":"calbal-ok";
 const stat=(label,value,cls)=>'<div><small>'+label+'</small><b class="'+cls+'">'+value+'</b><small class="calbal-unit">kcal</small></div>';
 let h='<div class="calbal"><div class="calbal-stats">'
  +stat("摂取",num(o.intake),"calbal-in")
  +stat("消費",num(o.expenditure),"calbal-ink")
  +stat("収支",(o.net>=0?"+":"−")+num(Math.abs(o.net)),netCls)
  +'</div>';
 if(o.targetIntake!==null&&o.targetIntake>0){
  const pct=o.intake/o.targetIntake*100,pctShow=Math.round(pct);
  const ringPct=Math.min(100,Math.max(0,pct)),circ=2*Math.PI*52;
  const filled=(circ*ringPct/100).toFixed(1);
  h+='<div class="calbal-sec"><h3 class="calbal-h">摂取目安の進捗</h3><div class="calbal-ringrow">'
   +'<svg class="calbal-ring" viewBox="0 0 120 120" role="img" aria-label="摂取目安の'+pctShow+'パーセント">'
   +'<circle class="calbal-ring-track" cx="60" cy="60" r="52"></circle>'
   +'<circle class="calbal-ring-fill'+(over?" over":"")+'" cx="60" cy="60" r="52" stroke-dasharray="'+filled+' '+circ.toFixed(1)+'" transform="rotate(-90 60 60)"></circle>'
   +'<text class="calbal-ring-pct" x="60" y="62" text-anchor="middle">'+pctShow+'%</text>'
   +'<text class="calbal-ring-sub" x="60" y="84" text-anchor="middle">目安比</text></svg>'
   +'<div class="calbal-ring-side"><div class="calbal-frac">'+num(o.intake)+' <span class="calbal-slash">/ '+num(o.targetIntake)+' kcal</span></div>'
   +'<p class="muted calbal-note">摂取済み／1日の目安</p>'
   +(over
     ?'<p class="calbal-remain over">'+num(-o.remaining)+' kcal オーバー</p><p class="muted calbal-note">目安を超えた分</p>'
     :'<p class="calbal-remain">あと '+num(o.remaining)+' kcal</p><p class="muted calbal-note">目安までの残り</p>')
   +'</div></div></div>';
 }else{
  h+='<p class="muted calbal-note">目標体重を入れると、摂取の目安と残りが出ます。</p>';
 }
 const exp=o.expenditure||0;
 const baseW=exp?Math.round(o.base/exp*1000)/10:0;
 const basePct=exp?Math.round(o.base/exp*100):0,exPct=exp?100-basePct:0;
 h+='<div class="calbal-sec"><h3 class="calbal-h">消費カロリーの内訳</h3>'
  +'<div class="calbal-bar-row"><span>基本消費</span><b>'+num(o.base)+' kcal</b></div>'
  +'<svg class="calbal-bar" viewBox="0 0 100 10" preserveAspectRatio="none" role="img" aria-label="基本'+basePct+'パーセント、運動'+exPct+'パーセント">'
  +'<rect class="calbal-bar-base" x="0" y="0" width="'+baseW+'" height="10"></rect>'
  +(o.exercise>0?'<rect class="calbal-bar-ex" x="'+baseW+'" y="0" width="'+(Math.round((100-baseW)*10)/10)+'" height="10"></rect>':"")
  +'</svg>'
  +'<div class="calbal-bar-labels"><span>基本 '+basePct+'%</span><span>運動 '+exPct+'%</span></div>'
  +'<div class="calbal-legend"><span><i class="calbal-dot base"></i>基本代謝＋日常活動</span>'
  +'<span><i class="calbal-dot ex"></i>運動 '+num(o.exercise)+' kcal</span></div>'
  +'</div></div>';
 return h;
}

/* ---------- v10.28.201: 簡易家計簿（目安のメモ。ほかの画面・計算には一切反映しない） ---------- */
function budgetData(){
if(!data.simpleBudget||typeof data.simpleBudget!=="object"||Array.isArray(data.simpleBudget))data.simpleBudget={items:[]};
if(!Array.isArray(data.simpleBudget.items))data.simpleBudget.items=[];
data.simpleBudget.items=data.simpleBudget.items.filter(x=>x&&typeof x==="object"&&x.id);
for(const x of data.simpleBudget.items)if(x.kind!=="income")x.kind="expense";
if(typeof data.simpleBudget.includeDebits!=="boolean")data.simpleBudget.includeDebits=false;
if(!data.simpleBudget.hesokuri||typeof data.simpleBudget.hesokuri!=="object"||Array.isArray(data.simpleBudget.hesokuri))data.simpleBudget.hesokuri={items:[]};
if(!Array.isArray(data.simpleBudget.hesokuri.items))data.simpleBudget.hesokuri.items=[];
data.simpleBudget.hesokuri.items=data.simpleBudget.hesokuri.items.filter(x=>x&&typeof x==="object"&&x.id);
for(const x of data.simpleBudget.hesokuri.items){if(x.kind!=="out")x.kind="in";x.amount=Math.max(0,Math.round(Number(x.amount)||0));x.memo=String(x.memo||"").trim().slice(0,40);x.place=String(x.place||"").trim().slice(0,40);x.date=String(x.date||"").slice(0,10)}
const hesoCleanList=(v,defaults,field)=>{const src=Array.isArray(v)?v:[...defaults,...data.simpleBudget.hesokuri.items.map(x=>x[field])];const seen=new Set(),out=[];for(const raw of src){const t=String(raw||"").trim().slice(0,40);if(t&&!seen.has(t)){seen.add(t);out.push(t);if(out.length>=50)break}}return out};
data.simpleBudget.hesokuri.places=hesoCleanList(data.simpleBudget.hesokuri.places,["コンビニ","自販機","スーパー","ドラッグストア","100円ショップ"],"place");
data.simpleBudget.hesokuri.names=hesoCleanList(data.simpleBudget.hesokuri.names,["タバコ","ジュース","缶コーヒー","お菓子","パン"],"memo").filter(x=>x!=="現金追加");
return data.simpleBudget;
}
function budgetDebitsTotal(){return (Array.isArray(data.debits)?data.debits:[]).reduce((a,d)=>a+(Number(d.amount)||0),0)}
function budgetSum(kind){
 let total=budgetData().items.filter(x=>x.kind===kind).reduce((a,x)=>a+(Number(x.amount)||0),0);
 if(kind==="expense"&&budgetData().includeDebits)total+=budgetDebitsTotal();
 return total;
}
function budgetToggleDebits(on){
 budgetSyncFromDOM();
 budgetData().includeDebits=!!on;save();render();
}
function openDebitDetail(){budgetSyncFromDOM();ui.finTab="money";ui.debitsOpen=true;tab="finance";render();window.scrollTo(0,0)}
function budgetDebitsHTML(){
 const list=(Array.isArray(data.debits)?data.debits:[]);
 let h='<div class="card budget-card"><button type="button" class="row rowtap" onclick="openDebitDetail()"><span class="grow u-tal"><b>引き落とし（'+list.length+'件・合計 '+yen(budgetDebitsTotal())+'）</b></span><span class="chev">›</span></button>';
 h+='<div class="row"><span class="grow u-tal" ><b>引き落としを支出合計に含める</b></span>'
  +'<label class="switch home-switch"><input type="checkbox" '+(budgetData().includeDebits?"checked ":"")
  +'aria-label="引き落としを支出合計に含める" onchange="budgetToggleDebits(this.checked)"><span class="track"></span></label></div>';
 return h+'</div>';
}
function budgetTotal(){return budgetSum("income")-budgetSum("expense")}
function budgetSyncFromDOM(){
/* v10.32.0: 再描画前にDOM上の入力値を確定保存（追加時に数字が消えるバグ対策） */
if(typeof document==="undefined"||!document.querySelectorAll)return;
document.querySelectorAll("[data-bud-id]").forEach(el=>{
const it=budgetData().items.find(x=>x.id===el.getAttribute("data-bud-id"));
if(!it)return;
if(el.classList.contains("bud-name"))it.name=String(el.value||"").slice(0,40);
else if(el.classList.contains("bud-amt"))it.amount=Math.max(0,Math.round(parseAmt(el.value))||0);
});
}
function budgetTotalsHTML(){
const inc=budgetSum("income"),exp=budgetSum("expense"),diff=inc-exp;
return '<div class="bud-total"><span>収入合計</span><span id="bud-inc">'+yen(inc)+'</span></div>'
+'<div class="bud-total"><span>支出合計</span><span id="bud-exp">'+yen(exp)+'</span></div>'
+'<div class="bud-total bud-diff"><span>差し引き合計</span><span id="bud-total">'+(diff<0?"−":"")+yen(Math.abs(diff))+'</span></div>';
}
function budgetRefreshTotals(){
const inc=document.getElementById("bud-inc"),exp=document.getElementById("bud-exp"),t=document.getElementById("bud-total");
if(inc)inc.textContent=yen(budgetSum("income"));
if(exp)exp.textContent=yen(budgetSum("expense"));
if(t){const d=budgetTotal();t.textContent=(d<0?"−":"")+yen(Math.abs(d))}
}
function budgetHTML(){
const items=budgetData().items;
let h=appHeadHTML({title:"📒 簡易家計簿"});
h+='<p class="muted budget-note">目安用・他データ非連携</p>';
const section=(kind,label)=>{
const list=items.filter(x=>x.kind===kind);
let x='<div class="card budget-card"><div class="budget-head"><p class="group-label mt-0">'+label+'</p><button type="button" class="btn" onclick="budgetAdd(\''+kind+'\')">＋ 追加</button></div>';
x+=list.length?list.map(it=>'<div class="budrow"><input type="text" class="bud-name" data-bud-id="'+esc(it.id)+'" id="bud-n-'+esc(it.id)+'" value="'+esc(it.name||"")+'" placeholder="項目（例：'+(kind==="income"?"給料":"食費")+'）" aria-label="項目名" oninput="budgetInput(this)" onchange="budgetSet('+jsArg(it.id)+',\'name\',this.value)">'
+'<input type="text" inputmode="numeric" class="bud-amt" data-bud-id="'+esc(it.id)+'" value="'+esc(it.amount?fmtAmt(it.amount):"")+'" placeholder="0" aria-label="金額" oninput="fmtMoney(this);budgetInput(this)" onchange="budgetSet('+jsArg(it.id)+',\'amount\',this.value)"><span>円</span>'
+'<button type="button" class="btn bud-del" aria-label="この項目を削除" onclick="budgetDel('+jsArg(it.id)+')">🗑</button></div>').join("")
:'<p class="muted">まだ項目がありません。右上の＋から追加できます。</p>';
x+='</div>';
return x;
};
h+=section("income","収入")+section("expense","支出")+budgetDebitsHTML();
h+='<div class="card budget-card">'+budgetTotalsHTML()
+'<button type="button" class="btn primary full" onclick="budgetCopy()">📋 コピーする</button></div>';
return h;
}
function budgetInput(el){
budgetSyncFromDOM();save();budgetRefreshTotals();
}
function budgetAdd(kind){
budgetSyncFromDOM();
const it={id:uid(),name:"",amount:0,kind:kind==="income"?"income":"expense"};
budgetData().items.push(it);save();ui._focusId="bud-n-"+it.id;render();
}
function budgetSet(id,field,val){
const it=budgetData().items.find(x=>x.id===id);if(!it)return;
if(field==="name")it.name=String(val||"").slice(0,40);
else it.amount=Math.max(0,Math.round(parseAmt(val))||0);
save();budgetRefreshTotals();
}
function budgetDel(id){
budgetSyncFromDOM();
const list=budgetData().items,i=list.findIndex(x=>x.id===id);if(i<0)return;
const it=list.splice(i,1)[0];save();ui._budgetUndo={it,i};render();
if(__auditSuppressDialogs>0){__auditDialogSeen.push("budgetDelToast")}else{
if(celebrateTimer)clearTimeout(celebrateTimer);
$("toast").innerHTML='<div class="toast undo-toast"><span>項目を削除しました</span><button type="button" class="toast-undo" onclick="budgetUndo()">取り消す</button></div>';
celebrateTimer=setTimeout(()=>{$("toast").innerHTML="";ui._budgetUndo=null},3000);
}}
function budgetUndo(){
const u=ui._budgetUndo;ui._budgetUndo=null;if($("toast"))$("toast").innerHTML="";if(!u)return;
const list=budgetData().items;list.splice(Math.min(u.i,list.length),0,u.it);save();render();toast("元に戻しました");
}
function budgetCopy(){
budgetSyncFromDOM();save();
const items=budgetData().items;
if(!items.length){toast("コピーする項目がありません");return}
const lines=["簡易家計簿（目安）"];
for(const [kind,label] of [["income","収入"],["expense","支出"]]){
lines.push("");
for(const x of items.filter(i=>i.kind===kind))lines.push((x.name||"（名前なし）")+"　"+num(x.amount||0)+"円");
lines.push(label+"合計　"+num(budgetSum(kind))+"円");
}
const d=budgetTotal();
if(budgetData().includeDebits)lines.push("引き落とし合計（支出に含む）　"+num(budgetDebitsTotal())+"円");
lines.push("差し引き合計　"+(d<0?"−":"")+num(Math.abs(d))+"円");
copyText(lines.join("\n"));
}
/* へそくり（独立ページ。記録は既存の data.simpleBudget.hesokuri を引き継ぎ、お金・簡易家計簿・残高計算には一切混ぜない） */
function bentoProposalHTML(now){
 if(!bentoProposalVisible(now))return "";
 const set=data.mealSets.find(x=>x.id==="set-sagyosho-bento")||data.mealSets.find(x=>x.name==="作業所B弁当");
 const kcal=set?Math.round(set.items.reduce((sum,i)=>sum+i.kcal*i.qty,0)):774;
 return '<div class="banner row-wrap-10">'
  +'<span class="grow-min">今日は作業所Bの日。'+esc(set?set.name:"作業所B弁当")+'（'+num(kcal)+'kcal）を昼に記録する？'+helpBtn("bento")+'</span>'
  +'<button type="button" class="btn primary" onclick="registerBentoProposal()">記録する</button>'
  +'<button type="button" class="btn" onclick="dismissBentoProposal()">今日はしない</button>'
  +helpBox("bento")+'</div>';
}
function registerBentoProposal(){
 const set=data.mealSets.find(x=>x.id==="set-sagyosho-bento")||data.mealSets.find(x=>x.name==="作業所B弁当");
 if(!set){toast("セット「作業所B弁当」が見つかりません");return}
 const rec={id:uid(),date:today(),type:"lunch",items:JSON.parse(JSON.stringify(set.items)).map(i=>({...i,sourceSetName:set.name})),
  price:0,accountId:"",txId:"",deletedAt:null};
 data.meals.push(rec);
 ui.lastQuick={kind:"meal",id:rec.id};
 save();render();
 celebrate("「"+set.name+"」を昼ごはんに登録しました",{undo:true});
}
function dismissBentoProposal(){
 bentoDismissedData()[today()]=true;
 save();render();
}
/* 引き落とし日のカウントダウン */
/* v7.0.1: 引き落としに使える口座は銀行口座・PayPay・クレジットカードのみ */
const DEBIT_ACCOUNT_IDS=["bank","paypay","credit"];
function debitAccountId(id){return DEBIT_ACCOUNT_IDS.includes(id)?id:"bank"}
function debitsData(){
 if(!Array.isArray(data.debits))data.debits=[];
 return data.debits;
}
function nextDebitDate(debit,from){
 from=from||today();
 const base=parseD(from);
 for(let add=0;add<3;add++){
  const y=base.getFullYear(),m=base.getMonth()+add;
  const last=new Date(y,m+1,0).getDate();
  const d=dstr(new Date(y,m,Math.min(Math.max(1,Number(debit.day)||1),last)));
  if(d>=from)return d;
 }
 return from;
}
function debitInfo(debit,from){
 const date=nextDebitDate(debit,from);
 const bal=balanceOf(debit.accountId);
 const amount=Number(debit.amount)||0;
 const isCredit=debit.accountId==="credit";
 return{date,days:diffDays(from||today(),date),balance:bal,amount,
  enough:isCredit||bal>=amount,short:Math.max(0,amount-bal),isCredit};
}
function debitsSorted(){
 return debitsData().slice().sort((a,b)=>nextDebitDate(a).localeCompare(nextDebitDate(b)));
}
function debitLineHTML(debit,projBalance){
 const info=debitInfo(debit);
 const when=info.days===0?"今日":info.days===1?"明日":"あと"+info.days+"日";
 /* 先の引き落としを引いた残高で判定・表示する */
 const before=typeof projBalance==="number"?projBalance:info.balance;
 const after=before-info.amount;
 const enough=info.isCredit||before>=info.amount;
 const judge=info.isCredit
  ?'<span class="okline">あと払いです</span>'
  :enough
   ?'<span class="okline">引き落とし可 ✓</span>'
   :'<span class="overline">残高不足（あと'+yen(info.amount-before)+'）⚠️</span>';
 const swipeKey="debit:"+debit.id;
 return '<div class="swipe-wrap"><div class="swipe-actions"><button type="button" class="swipe-act gray" aria-label="引き落としを編集" onclick="ui._swipeOpenKey=null;editDebit(\''+debit.id+'\')">編集</button><button type="button" class="swipe-act red" aria-label="この引き落としを削除" onclick="ui._swipeOpenKey=null;deleteDebit(\''+debit.id+'\')">削除</button></div>'
 +'<button type="button" class="row debit-row rowtap swipe-front'+(ui._swipeOpenKey===swipeKey?" swipe-open":"")+'" onclick="if(ui._swipeOpenKey){ui._swipeOpenKey=null;render();return}editDebit(\''+debit.id+'\')" ontouchstart="rowSwipeStart(event)" ontouchmove="rowSwipeMove(event)" ontouchend="rowSwipeEnd(event,\'debit\',\''+debit.id+'\')" ontouchcancel="rowSwipeCancel()"><span class="grow">'
  +'<span class="debit-title"><b>'+esc(debit.name)+'</b><span class="debit-when">'+when+'</span></span>'
  +'<small>毎月'+(Number(debit.day)||1)+'日・次は'+dateLabel(info.date)+'・目安 '+yen(info.amount)+'</small>'
  +'<small>'+(info.isCredit?"":esc(accName(debit.accountId))+' 引き落とし後 '+yen(after)+'・')+judge+'</small></span><span class="chev">›</span></button></div>';
}
function debitLinesHTML(list){
 const running={};
 return list.map(d=>{
  const acc=d.accountId||"bank";
  if(!(acc in running))running[acc]=balanceOf(acc);
  const html=debitLineHTML(d,running[acc]);
  if(acc!=="credit")running[acc]-=Number(d.amount)||0;
  return html;
 }).join("");
}
function debitsHTML(){
 const list=debitsSorted();
 /* 表面に出すのは1週間以内の分だけ。残りは中に入れる */
 const visible=list.filter(d=>debitInfo(d).days<=7);
 const rest=list.filter(d=>debitInfo(d).days>7);
 /* v10.11.2: 家計簿トップを短くするため、引き落とし日は閉じた折りたたみから開く。
    次の引き落としだけは見出しに出して、開かなくても分かるようにする */
 const next=list.length?debitInfo(list[0]):null;
 const nextTxt=next?"（次は"+esc(list[0].name)+"・"+(next.days===0?"今日":next.days===1?"明日":"あと"+next.days+"日")+"）":"";
 let h='<details class="acc fin-page debit-page" ontoggle="ui.debitsOpen=this.open"'+(ui.debitsOpen?" open":"")
  +'><summary>引落 予定<span class="muted">'+nextTxt+'</span></summary><div class="inner">'+helpBox("debit");
 if(list.length){
  h+='<p class="debit-summary">'+(visible.length?'1週間以内・'+visible.length+'件':'1週間以内の引き落としはありません')+'（全'+list.length+'件）</p>'
   +debitLinesHTML(list.filter(d=>visible.includes(d)));
  if(rest.length){
   h+='<details class="acc debit-more" ontoggle="ui.debitMoreOpen=this.open"'+(ui.debitMoreOpen?" open":"")+'>'
    +'<summary>1週間より先（'+rest.length+'件）</summary><div class="inner">'
    +(()=>{const running={};let out="";
      for(const d of list){const acc=d.accountId||"bank";
       if(!(acc in running))running[acc]=balanceOf(acc);
       if(rest.includes(d))out+=debitLineHTML(d,running[acc]);
       if(acc!=="credit")running[acc]-=Number(d.amount)||0;}
      return out})()
    +'</div></details>';
  }
 }else{
  h+='<p class="muted">まだ登録がありません。家賃・管理費や電気代の引き落とし日を入れておくと、あと何日かと引き落としできるかが見えます。</p>';
 }
 h+='<div class="debit-add"><button type="button" class="btn full" onclick="openDebitAdd()">＋ 引き落としを登録</button></div>';
 h+="</div></details>";
 return h+(ui.debitFormOpen?debitSheetHTML():"");
}
function openDebitAdd(){ui.debitsOpen=true;ui.debitForm={id:"",name:"",day:27,amount:"",accountId:"bank"};ui.debitFormOpen=true;render()}
function debitSheetHTML(){
 const f0=ui.debitForm||{id:"",name:"",day:27,amount:"",accountId:"bank"};
 const f=Object.assign({},f0,{accountId:debitAccountId(f0.accountId)});
 const inner='<label class="field"><span>項目名</span><input type="text" id="debit-name" value="'+esc(f.name)+'" placeholder="例：家賃・管理費"></label>'
  +'<div class="btns align-end">'
  +'<label class="field field-small"><span>毎月◯日</span><input type="number" inputmode="numeric" id="debit-day" min="1" max="31" value="'+esc(f.day)+'"></label>'
  +'<label class="field field-wide"><span>金額の目安（円）</span><input type="text" inputmode="numeric" id="debit-amount" inputmode="numeric" value="'+esc(fmtAmt(f.amount))+'" placeholder="例：45,000" oninput="fmtMoney(this)"></label>'
  +'<label class="field field-wide"><span>口座</span><select id="debit-account">'
  +data.accounts.filter(a=>DEBIT_ACCOUNT_IDS.includes(a.id)&&(!a.archived||f.accountId===a.id)).map(a=>'<option value="'+a.id+'"'+(f.accountId===a.id?" selected":"")+'>'+esc(a.name)+'</option>').join("")
  +'</select></label></div>'
  +(f0.id&&f0.accountId!==f.accountId?'<p class="muted">元の口座（'+esc(accName(f0.accountId))+'）は引き落としでは選べないため、銀行口座に寄せています。保存すると銀行口座になります。</p>':"")
  +'<button type="button" class="btn savebtn" onclick="saveDebit()">'+(f.id?"保存する":"登録する")+'</button>';
 return editSheetHTML(f.id?"引き落としを編集":"引き落としを登録","cancelDebitEdit()",inner,f.id?"deleteDebit('"+f.id+"')":"", "fin-full");
}
function saveDebit(){
 const pend=ui.debitDupOk?ui.debitPending:null;
 const name=pend?pend.name:($("debit-name").value||"").trim();
 const day=pend?pend.day:Math.min(31,Math.max(1,Math.round(Number($("debit-day").value))||0));
 const amount=pend?pend.amount:Math.round(parseAmt($("debit-amount").value));
 const accountId=pend?pend.accountId:debitAccountId($("debit-account").value);
 if(!name){toast("項目名を入力してください");return}
 if(!day){toast("毎月何日か入力してください");return}
 if(!validAmount(amount)){toast("金額の目安を入力してください");return}
 const list=debitsData();
 const id=(ui.debitDupOk&&ui.debitOverwriteId)||(ui.debitForm&&ui.debitForm.id);
 if(!id&&!ui.debitDupOk){
  const dup=list.find(d=>d.name===name&&d.day===day&&d.amount===amount&&d.accountId===accountId);
  if(dup){
   const label=d=>d.name+"\n毎月"+d.day+"日\n"+yen(d.amount)+"\n"+accName(d.accountId);
   ui.debitPending={name,day,amount,accountId};ui.debitOverwriteId=dup.id;
   showDupCheck("同じ引き落としが既にあります",label({name,day,amount,accountId}),label(dup),()=>{ui.debitDupOk=true;saveDebit();ui.debitDupOk=false;ui.debitPending=null});
   return;
  }
 }
 if(id){
  const d=byId(list,id);
  if(d)Object.assign(d,{name,day,amount,accountId});
 }else list.push({id:uid(),name,day,amount,accountId});
 ui.debitForm=null;ui.debitFormOpen=false;
 save();syncMoneyNotify();toast("引き落とし日を保存しました");render();
}
function editDebit(id){
 const d=byId(debitsData(),id);if(!d)return;
 ui.debitForm={id:d.id,name:d.name,day:d.day,amount:d.amount,accountId:d.accountId};
 ui.debitsOpen=true;ui.debitFormOpen=true;
 render();
}
function cancelDebitEdit(){ui.debitForm=null;ui.debitFormOpen=false;render()}
function deleteDebit(id){
 const d=byId(debitsData(),id);
 if(!confirmDelete(d?("引き落とし「"+d.name+"」毎月"+d.day+"日・目安"+yen(d.amount||0)):"引き落とし日の登録","項目名・日・金額の目安が消えます",false,()=>deleteDebit(id)))return;
 data.debits=debitsData().filter(d=>d.id!==id);
 if(ui.debitForm&&ui.debitForm.id===id){ui.debitForm=null;ui.debitFormOpen=false}
 save();syncMoneyNotify();toast("削除しました");render();
}
function debitHomeLineHTML(){
 const list=debitsSorted();
 if(!list.length)return "";
 const d=list[0],info=debitInfo(d);
 const when=info.days===0?"今日":info.days===1?"明日":"あと"+info.days+"日";
 return '<p class="muted u-m6" >次の引き落とし：'+esc(d.name)+' '+when+'・目安 '+yen(info.amount)
  +(info.isCredit?"・あと払いです":info.enough?"・引き落とし可 ✓":"・残高不足（あと"+yen(info.short)+"）⚠️")+'</p>';
}
/* 注射・通院の前日お知らせ */
function eveNotices(from){
 const tomorrow=addDays(from||today(),1);
 return occurrencesOn(tomorrow).filter(o=>{
  if(schedDone(o.sched,tomorrow))return false;
  const cat=byId(data.schedCats,o.sched.catId);
  return cat&&(cat.name==="注射"||cat.name==="病院");
 }).map(o=>{
  const cat=byId(data.schedCats,o.sched.catId);
  return{occ:o,cat,kind:cat.name==="注射"?"注射":"通院"};
 });
}
function eveNoticeHTML(){
 const list=eveNotices();
 if(!list.length)return "";
 return list.map(n=>'<div class="banner u-fw800" >'
  +""+' 明日は'+n.kind+'の日：'+esc(n.occ.sched.title)
  +(n.occ.sched.time?"（"+esc(n.occ.sched.time)+"〜）":"")
  +helpBtn("eve")+helpBox("eve")+'</div>').join("");
}
