function usableMoneyHTML(ym){
 const u=usableMoney(ym);
 if(!u.configured)
  return '<div class="card yellow"><h2 class="h2">使えるお金'+helpBtn("usableMoney")+'</h2>'+helpBox("usableMoney")
   +'<p class="muted u-m4" >内訳を入れると、使えるお金が見られます。</p>'
   +'<button class="btn full" onclick="goHogoSettings()">生活保護費の内訳を入れる</button></div>';
 const incParts=[];
 if(u.hogoIncome>0)incParts.push("生活保護費 "+yen(u.hogoIncome));
 else if(u.incomeEstimated)incParts.push("生活保護費（見込み） "+yen(hogoTotal()));
 if(u.kochin>0)incParts.push("作業所B工賃 "+yen(u.kochin));
 const restIncome=u.otherIncome-u.kochin;
 if(restIncome>0)incParts.push("その他の収入 "+yen(restIncome));
 const debitLines=u.upcomingDebits.filter(x=>x.reserveAmount>0).map(x=>{
   const note=x.housing&&x.coveredAmount>0
    ?"目安 "+yen(x.amount)+" のうち、家賃・管理費で引いた分を除く不足分"
    :x.recordedAmount>0
     ?"目安 "+yen(x.amount)+" のうち、記録済み "+yen(x.recordedAmount)+" を除く分"
     :"目安 "+yen(x.amount);
   const extra=(x.housing&&x.coveredAmount>0)||x.recordedAmount>0
    ?'<small>'+note+'</small>':"";
   return '<div class="row row-indent"><span class="grow">'
    +'<b>'+esc(x.name)+'</b>'
    +'<small>'+dateLabel(x.date)+'・'+esc(accName(x.accountId))+'</small>'
    +'<small>目安：'+yen(x.amount)+'</small>'
    +extra+'</span>'
    +'<b>−'+yen(x.reserveAmount)+'</b></div>';
  }).join("");
 const foodLine=u.foodBudget>0
  ?"予算 "+yen(u.foodBudget)+" − 今月の食費 "+yen(u.foodUsed)
   +(u.foodBudgetRemaining<0?"（予算を "+yen(-u.foodBudgetRemaining)+" 超過）":"")
   +(u.foodOverlap>0?"。食費の引き落とし予定と重なる "+yen(u.foodOverlap)+" は二重に引いていません":"")
  :"食費予算が未設定なので、食費の確保分は引いていません";
 const warnings=[];
 if(u.remaining<0)
  warnings.push("⚠️ 実質あと使える額がマイナスです。これからの引き落としと食費予算の残りを考えると、あと "+yen(-u.remaining)+" 足りません。");
 for(const w of u.debitAccountWarnings)
  warnings.push("⚠️ "+accName(w.accountId)+"の今の残高 "+yen(w.balance)
   +" に対して、これからの引き落とし予定が合計 "+yen(w.amount)
   +" あります。あと "+yen(w.short)+" 足りません。");
 /* v9.3.0: 表面は「実質あと使える額」と金額だけ。内訳はタップで開く */
 return '<details class="acc usable-acc"><summary><span class="usable-label">実質あと使える額'
  +(u.estimate?"（見込み）":"")+'<small>タップで内訳</small></span>'
  +'<span class="usable-amount '+(u.remaining<0?"neg":"pos")+'">'+yenHTML(u.remaining)+'</span></summary>'
  +'<div class="inner">'
  +'<div class="row"><span class="grow u-tal" ><b>− これからの引き落とし予定</b><small>'
  +(u.upcomingDebitTotal>0?"電話・ガス・ネット・サブスクなど、登録済み引き落とし日の今月これから来る分":"今月これから来る引き落とし予定はありません")
  +'</small></span><b class="font-20">−'+yenHTML(u.upcomingDebitTotal)+'</b></div>'
  +debitLines
  +'<div class="row"><span class="grow u-tal" ><b>− 食費予算の残り</b><small>'+foodLine+'</small></span>'
  +'<b class="font-20">−'+yenHTML(u.foodReserve)+'</b></div>'
  +'<div class="row border-top"><span class="grow u-tal" ><b>実質あと使える額</b>'+helpBtn("usableMoney")+'<small>引き落とし予定と食費予算の残りを確保したあと、自由に使える目安です</small></span>'
  +'<b class="'+(u.remaining<0? "neg u-fs24":"pos u-fs24")+'">'+yenHTML(u.remaining)+'</b></div>'
  +(warnings.length?'<p class="neg strong-top6">'+esc(warnings[0])+'</p>'
    +(warnings.length>1?'<p class="muted margin-top2">ほか'+(warnings.length-1)+'件の注意があります</p>':""):"")
  +(u.estimate?'<p class="muted margin-2">まだ記録されていない分は、予算タブの内訳で見込んでいます。記録すると実際の金額に変わります。</p>':"")
  +'</div></details>';
}
function goHogoSettings(){
 ui.finTab="budget";tab="finance";render();
 try{const el=document.getElementById("hogo-section");if(el){el.open=true;el.scrollIntoView({behavior:reduceMotionOn()?"auto":"smooth",block:"start"})}}catch(e){}
}
function saveHogoSettings(){
 data.hogo={rentAid:Math.max(0,Math.round(parseAmt($("hogo-rent-aid").value))||0),
  livingAid:Math.max(0,Math.round(parseAmt($("hogo-living-aid").value))||0),
  kanriEstimate:Math.max(0,Math.round(parseAmt($("hogo-kanri").value))||0)};
 save();toast("生活保護費の内訳を保存しました");render();
}
/* ---------- 返済タブ ----------
   元金・利息なし。個人の目安としてだけ記録し、家計簿・残高・他のデータへ反映しない。
   旧版で連動していた記録は、金額と日付だけ残して連動情報を外す。既存の家計簿記録は消さない。 */
function debtData(){
 if(!data.debt||typeof data.debt!=="object"||Array.isArray(data.debt))data.debt={principal:0,payments:[]};
 const v=Math.round(Number(data.debt.principal));
 data.debt.principal=Number.isFinite(v)&&v>=0?v:250000;
 if(!Array.isArray(data.debt.payments))data.debt.payments=[];
 data.debt.payments=data.debt.payments
  .filter(x=>x&&typeof x==="object"&&x.id&&typeof x.date==="string"&&Number(x.amount)>0)
  .map(x=>{
   const t=x.txId&&Array.isArray(data.transactions)?byId(data.transactions,x.txId):null;
   const linked=t&&!t.deletedAt?t:null;
   return{id:x.id,date:linked?linked.date:x.date,
    amount:Math.round(Number(linked?linked.amount:x.amount))||0,
    memo:typeof x.memo==="string"?x.memo:""};
  });
 return data.debt;
}
function debtPayments(){
 return debtData().payments.map(pay=>({...pay,amount:Math.round(Number(pay.amount))||0}))
  .sort((a,b)=>b.date.localeCompare(a.date));
}
function debtStats(){
 const principal=debtData().principal;
 const paid=debtPayments().reduce((s,p)=>s+p.amount,0);
 const remain=Math.max(0,principal-paid);
 const pct=principal>0?Math.min(100,paid/principal*100):100;
 return{principal,paid,remain,pct};
}
function debtDurationLabel(months){
 if(!Number.isFinite(months)||months<=0)return"—";
 const y=Math.floor(months/12),m=months%12;
 return (y?y+"年":"")+(m?m+"ヶ月":"")||"0ヶ月";
}
function debtMonthsFor(monthly,remain){
 monthly=Math.round(Number(monthly))||0;
 if(remain<=0)return 0;
 if(monthly<=0)return Infinity;
 return Math.ceil(remain/monthly);
}
function debtMonthlyFor(months,remain){
 months=Math.round(Number(months))||0;
 if(remain<=0)return 0;
 if(months<=0)return Infinity;
 return Math.min(remain,Math.ceil(remain/months/4000)*4000);
}
function debtPayoffLabel(months,now){
 if(!Number.isFinite(months)||months<=0)return"";
 now=now||new Date();
 const d=new Date(now.getFullYear(),now.getMonth()+months-1,1);
 return d.getFullYear()+"年"+(d.getMonth()+1)+"月ごろ";
}
function debtAdvice(now){
 now=now||new Date();
 const st=debtStats();
 const ym=dstr(now).slice(0,7);
 const um=usableMoney(ym);
 const paidThisMonth=debtPayments().filter(p=>p.date.startsWith(ym)).reduce((s,p)=>s+p.amount,0);
 /* 返済記録は家計簿へ反映しないため、目安は今の実質あと使える額そのものを土台にする */
 const base=um.remaining;
 const round4000=v=>Math.max(0,Math.floor(v/4000)*4000);
 const ideal=Math.min(st.remain,round4000(base*0.4));
 const idealLow=ideal>0?Math.min(ideal,Math.max(4000,round4000(base*0.25))):0;
 const idealHigh=ideal>0?Math.max(ideal,Math.min(st.remain,round4000(base*0.5))):0;
 const lines=[];
 /* v10.11.4: 返済アドバイスはパターン例の形で出す。金額は今までの計算（残る額の25％・40％・50％を4,000円単位に丸めたもの）のまま */
 const patterns=[];
 if(st.remain>0&&base>0&&ideal>0){
  const defs=[
   {label:"控えめ",amount:idealLow,pctSuffix:"",tail:m=>"完済まで約"+debtDurationLabel(m)+"ほど"},
   {label:"バランス型",amount:ideal,pctSuffix:"前後",tail:m=>debtDurationLabel(m)+"（"+debtPayoffLabel(m,now)+"）で完済できる計算"},
   {label:"早めに終わらせたい",amount:idealHigh,pctSuffix:"",tail:m=>debtDurationLabel(m)+"で完済できる見込み"}
  ];
  /* 金額が同じパターンは1つにまとめる（残る額や残りが少ないとき）。真ん中を優先して残す */
  for(const d of defs){
   if(!(d.amount>0))continue;
   const dup=patterns.findIndex(p=>p.amount===d.amount);
   if(dup>=0){if(d.label==="バランス型")patterns[dup]=d;continue}
   patterns.push(d);
  }
  patterns.forEach(p=>{
   p.pct=Math.round(p.amount/base*100);
   p.months=debtMonthsFor(p.amount,st.remain);
  });
 }
 if(st.principal<=0&&debtPayments().length===0){
  lines.push("元金を入力して進捗を確認できます。");
 }else if(st.remain<=0){
  lines.push("完済おめでとう⭐ よく頑張ったね！");
 }else if(base<=0){
  lines.push("実質あと使える額 "+yen(um.remaining)+"。返済は少なめで大丈夫。");
  lines.push("生活費を優先してね。");
 }else{
  lines.push("実質あと使える額 約"+yen(base)+" から見た目安です");
  if(patterns.length){
   patterns.forEach((p,i)=>{
    lines.push((i===0?"返済パターン例\n":"")
     +"パターン"+(i+1)+"（"+p.label+"）\n"
     +"毎月 "+yen(p.amount)+" くらい\n"
     +"→ 残る額の約"+p.pct+"％"+p.pctSuffix+"\n"
     +"→ "+p.tail(p.months));
   });
  }else{
   lines.push("返済は小さくて大丈夫。生活を優先してね。");
  }
  lines.push("予備は残して、無理のないペースで。");
 }
 return{base,paidThisMonth,idealLow,ideal,idealHigh,patterns,lines};
}
/* パターンごとにグレーの濃さ（背景と左の線）を変えて、1行ずつ・パターンずつ見分けやすくする */
function debtAdviceHTML(adv){
 if(!adv.patterns||!adv.patterns.length)return noticeBubbleHTML(adv.lines);
 const shades=[[6,30],[12,50],[18,70]];
 const intro=adv.lines[0],closing=adv.lines[adv.lines.length-1];
 let inner='<p class="bold-bottom">'+readableLineHTML(intro)+'</p>'
  +'<p class="strong-bottom">返済パターン例</p>';
 adv.patterns.forEach((p,i)=>{
  const s=shades[Math.min(i,shades.length-1)];
  inner+='<div class="debt-pattern" style="background:color-mix(in srgb,var(--ink) '+s[0]+'%,var(--surface));border-left:5px solid color-mix(in srgb,var(--ink) '+s[1]+'%,transparent)">'
   +'<p class="dp-head">パターン'+(i+1)+'（'+esc(p.label)+'）</p>'
   +'<p>'+readableLineHTML("毎月 "+yen(p.amount)+" くらい")+'</p>'
   +'<p>'+readableLineHTML("→ 残る額の約"+p.pct+"％"+p.pctSuffix)+'</p>'
   +'<p>'+readableLineHTML("→ "+p.tail(p.months))+'</p></div>';
 });
 inner+='<p class="bold-no-margin">'+readableLineHTML(closing)+'</p>';
 return '<div class="mt-12">'
  +'<div class="warm-box">'
  +inner+"</div></div>";
}
const DEBT_AMOUNTS=[4000,8000,12000,16000,20000,24000,28000,32000];
function debtAmountScrollHTML(selected,onPick){
 return '<label class="field"><span>返済額</span><select onchange="'+onPick.replace("{v}","Number(this.value)")+'"><option value="">選択してください</option>'
  +DEBT_AMOUNTS.map(v=>'<option value="'+v+'"'+(selected===v?" selected":"")+'>'+num(v)+'円</option>').join("")
  +'</select></label>';
}
function debtBarHTML(st){
 return '<div class="progress spacer-16"><i style="--p:'+Math.min(100,Math.max(0,st.pct))+'%;background:#8a76d6"></i></div>';
}
function openDebt(){markStageSave(72);ui.finTab="debt";ui.finFormOpen=false;ui.debtFormOpen=false;tab="finance";render();window.scrollTo(0,0)}
function openDebtAdd(){ui.debtForm=null;ensureDebtForm();ui.debtFormOpen=true;render()}
function ensureDebtForm(){
 if(!ui.debtForm)ui.debtForm={id:"",amount:"",date:today(),memo:""};
 return ui.debtForm;
}
function syncDebtForm(){
 const f=ui.debtForm;if(!f)return;
 if($("debt-amount"))f.amount=$("debt-amount").value.replace(/,/g,"");
 if($("debt-date"))f.date=$("debt-date").value;
 if($("debt-memo"))f.memo=$("debt-memo").value;
}
function setDebtSimMonthly(v){ui.debtSimMonthly=v;render()}
function setDebtSimMonths(v){ui.debtSimMonths=v;render()}
function saveDebtPrincipal(){
 const v=Math.round(parseAmt($("debt-principal")?$("debt-principal").value:""));
 if(!Number.isFinite(v)||v<0){alert("元金は0円以上の金額で入力してください");return}
 debtData().principal=v;save();toast("元金を"+yen(v)+"にしました");render();
}
function editDebtPayment(id){
 const p=debtPayments().find(x=>x.id===id);if(!p)return;
 ui.debtForm={id:p.id,amount:p.amount,date:p.date,memo:p.memo||""};
 ui.debtFormOpen=true;
 render();
}
function cancelDebtEdit(){ui.debtForm=null;ui.debtFormOpen=false;render()}
function saveDebtPayment(){
 const f=ensureDebtForm();syncDebtForm();
 const amount=Math.round(Number(f.amount));
 if(!validAmount(amount)){alert("返済金額は1円以上の整数で入力してください");return}
 if(!f.date){alert("日付を入れてください");return}
 const d=debtData();
 const existing=f.id?d.payments.find(p=>p.id===f.id):null;
 const pay={id:existing?existing.id:uid(),date:f.date,amount,memo:f.memo||""};
 if(existing)Object.assign(existing,pay);else d.payments.push(pay);
 ui.debtForm=null;ui.debtFormOpen=false;save();
 const st=debtStats();
 celebrate(st.remain<=0?"完済しました⭐":"返済を記録しました（残り"+yen(st.remain)+"）");
 render();
}
function deleteDebtPayment(id){
 const d=debtData();
 const p=d.payments.find(x=>x.id===id);if(!p)return;
 if(!confirmDelete("返済の記録 "+yen(p.amount||0)+(isValidDateString(p.date)?"（"+dateLabel(p.date)+"）":""),"金額と日付の履歴が消えます。家計簿・残高は変わりません。",undefined,()=>deleteDebtPayment(id)))return;
 d.payments=d.payments.filter(x=>x.id!==id);
 if(ui.debtForm&&ui.debtForm.id===id){ui.debtForm=null;ui.debtFormOpen=false}
 save();toast("返済の記録を削除しました");render();
}
function debtHTML(){
 const st=debtStats(),adv=debtAdvice();
 if(ui.debtSimMonthly===undefined)ui.debtSimMonthly=adv.ideal>0?adv.ideal:8000;
 if(ui.debtSimMonths===undefined)ui.debtSimMonths=36;
 const simMonthly=Math.round(Number(ui.debtSimMonthly))||0;
 const simMonthsInput=Math.round(Number(ui.debtSimMonths))||0;
 const monthsForMonthly=debtMonthsFor(simMonthly,st.remain);
 const monthlyForMonths=debtMonthlyFor(simMonthsInput,st.remain);
 let h="";
 /* 進み具合 */
 h+='<div class="card accent"><h2 class="h2">返済の進み具合'+helpBtn("debt")+'</h2>'+helpBox("debt")
  +'<p class="margin-4"><span class="bignum">'+(st.principal>0?Math.round(st.pct):0)+'<span class="unit">％</span></span>'
  +' <span class="muted">返済済み</span></p>'
  +debtBarHTML(st)
  +'<div class="stats grid-3-min">'
  +'<div><small>元金</small><b class="font-20">'+yenHTML(st.principal)+'</b></div>'
  +'<div><small>返済済み</small><b class="pos u-fs20" >'+yenHTML(st.paid)+'</b></div>'
  +'<div><small>残り</small><b class="'+(st.remain>0? "neg u-fs20":"pos u-fs20")+'">'+yenHTML(st.remain)+'</b></div></div>'
  +(st.remain<=0&&st.principal>0?'<p class="weight-800">完済しています</p>':"")
  +'<div class="btns"><input type="text" inputmode="numeric" id="debt-principal" aria-label="元金（円）" value="'+esc(fmtAmt(st.principal))+'" placeholder="元金（円）" class="field-flex-160 debt-input" oninput="fmtMoney(this)">'
  +'<button type="button" class="btn" onclick="saveDebtPrincipal()">元金を保存</button></div>'
  +'<p class="muted u-mt4">利息はなしで計算しています。</p></div>';
 /* 記録のアドバイス */
 h+='<div class="card"><h2 class="h2">返済アドバイス（目安）</h2>'+debtAdviceHTML(adv)+'</div>';
 /* シミュレーション */
 h+='<details class="acc"'+(st.remain>0?" open":"")+'><summary>返済シミュレーション</summary><div class="inner">'
  +'<div class="field"><span>毎月いくら返す？</span>'
  +debtAmountScrollHTML(simMonthly,"setDebtSimMonthly({v})")
  +'<input type="text" inputmode="numeric" id="debt-sim-monthly" aria-label="毎月の返済額（円）" class="field debt-input" value="'+esc(fmtAmt(simMonthly||""))+'" placeholder="毎月の返済額（円）" oninput="fmtMoney(this)" onchange="setDebtSimMonthly(Math.round(parseAmt(this.value))||0)"></div>'
  +(st.remain<=0?'<p class="weight-800">残りはないので、返済は完了しています。</p>'
    :simMonthly>0?'<p class="margin-6">毎月 <b>'+yen(simMonthly)+'</b> 返すと、<b>'+debtDurationLabel(monthsForMonthly)+'</b>（'+monthsForMonthly+'回）で完済、'+debtPayoffLabel(monthsForMonthly)+'の見込みです。</p>'
    :'<p class="muted">毎月の返済額を入れると、完済までの期間が出ます。</p>')
  +'<div class="field"><span>何ヶ月で返したい？</span>'
  +'<select onchange="setDebtSimMonths(Number(this.value))">'+[12,24,36,60].map(v=>'<option value="'+v+'"'+(simMonthsInput===v?" selected":"")+">"+debtDurationLabel(v)+"</option>").join("")+"</select>"
  +'<input type="text" inputmode="numeric" id="debt-sim-months" aria-label="期間（ヶ月）" class="field debt-input" value="'+esc(simMonthsInput||"")+'" placeholder="期間（ヶ月）" onchange="setDebtSimMonths(Math.round(parseAmt(this.value))||0)"></div>'
  +(st.remain>0&&simMonthsInput>0?'<p class="margin-6">'+debtDurationLabel(simMonthsInput)+'で返すなら、毎月 <b>'+yen(monthlyForMonths)+'</b> くらいです。</p>':"")
  +'</div></details>';
 h+='<button type="button" class="btn primary full mb-12" onclick="openDebtAdd()">＋ 返済を記録する</button>';
 /* 履歴 */
 const pays=debtPayments();
 h+='<div class="card"><h2 class="h2">返済の履歴（'+pays.length+'件）</h2>';
 h+=pays.length?pays.map(p=>'<div class="row rowtap" onclick="editDebtPayment(\''+p.id+'\')"><span class="grow u-tal" ><b>'+yen(p.amount)+'</b><small>'
   +dateLabel(p.date)+(p.memo?"／"+esc(p.memo):"")
   +'</small></span><span class="chev">›</span></div>').join("")
  :'<div class="card"><p class="muted">まだ返済の記録がありません。</p><button type="button" class="btn primary full" onclick="openDebtAdd()">返済を記録する</button></div>';
 h+='</div>';
 return h+(ui.debtFormOpen?debtSheetHTML():"");
}
function debtSheetHTML(){
 const f=ensureDebtForm();
 let h='<label class="field"><span>返済金額（円）</span><input type="text" inputmode="numeric" id="debt-amount" inputmode="numeric" value="'+esc(fmtAmt(f.amount))+'" placeholder="例：8,000" oninput="ui.debtForm.amount=fmtMoney(this)"></label>'
  +debtAmountScrollHTML(Number(f.amount)||0,"syncDebtForm();ui.debtForm.amount={v};render()")
  +'<label class="field"><span>日付</span><input type="date" id="debt-date" value="'+esc(f.date)+'"></label>'
  +'<p class="muted">個人の目安です。家計簿・残高・他のデータには反映されません。</p>'
 h+='<label class="field"><span>メモ（任意）</span><input type="text" id="debt-memo" value="'+esc(f.memo)+'" placeholder="例：今月分"></label>'
  +'<button type="button" class="btn savebtn" onclick="saveDebtPayment()">'+(f.id?"保存する":"返済を記録する")+'</button>';
 return editSheetHTML(f.id?"返済の記録を編集":"返済を記録する","cancelDebtEdit()",h,f.id?"deleteDebtPayment('"+f.id+"')":"", "fin-full");
}

/* ---------- 貯金（目安入力）タブ ----------
   残高の目安を項目ごとに直接上書きする独立ページ。
   入出金履歴は持たず、他機能・他データとは非連携。シミュレーションは目安表示だけ。 */
function savingsData(){
 if(!data.savings||typeof data.savings!=="object"||Array.isArray(data.savings))
  data.savings={items:[],goal:0,sort:"updated"};
 if(!Array.isArray(data.savings.items)){
  const oldRecords=Array.isArray(data.savings.records)?data.savings.records
   .filter(x=>x&&typeof x==="object"&&Number(x.amount)>0):[];
  data.savings.items=oldRecords.length?[{
   id:uid(),name:"貯金",
   amount:oldRecords.reduce((sum,x)=>sum+(Math.round(Number(x.amount))||0),0),
   monthly:1000,memo:"旧貯金記録の合計",
   updatedAt:oldRecords.map(x=>x.date).filter(isValidDateString).sort().at(-1)||today()
  }]:[];
 }
 const goal=Math.round(Number(data.savings.goal));
 data.savings={
  goal:Number.isFinite(goal)&&goal>=0?goal:0,
  sort:data.savings.sort==="amount"?"amount":"updated",
  items:data.savings.items
   .filter(x=>x&&typeof x==="object"&&x.id&&typeof x.name==="string"&&x.name.trim()
    &&Number.isFinite(Number(x.amount))&&Number(x.amount)>=0)
   .map(x=>({id:x.id,name:x.name.trim(),
    amount:Math.round(Number(x.amount))||0,
    monthly:x.monthly===undefined?1000:
     Number.isFinite(Number(x.monthly))&&Number(x.monthly)>=0?Math.round(Number(x.monthly)):0,
    memo:typeof x.memo==="string"?x.memo:"",
    updatedAt:isValidDateString(x.updatedAt)?x.updatedAt:today()}))};
 return data.savings;
}
function savingsItems(){
 const d=savingsData();
 const items=d.items.map(x=>({...x}));
 if(d.sort==="amount")
  return items.sort((a,b)=>b.amount-a.amount||a.name.localeCompare(b.name,"ja"));
 return items.sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt)||a.name.localeCompare(b.name,"ja"));
}
function savingsTotal(){
 return savingsData().items.reduce((sum,x)=>sum+x.amount,0);
}
function savingsMonthlyTotal(){
 return savingsData().items.reduce((sum,x)=>sum+x.monthly,0);
}
function savingsForecast(months){
 return savingsTotal()+savingsMonthlyTotal()*months;
}
function openSavings(){ui.finTab="savings";ui.finFormOpen=false;ui.savingsFormOpen=false;tab="finance";render();window.scrollTo(0,0)}
function setSavingsSort(sort){
 savingsData().sort=sort==="amount"?"amount":"updated";
 save();render();
}
function saveSavingsGoal(){
 const raw=$("savings-goal")?$("savings-goal").value:"";
 const goal=Math.round(parseAmt(raw));
 if(!Number.isFinite(goal)||goal<0){alert("目標額は0円以上の金額で入力してください");return}
 savingsData().goal=goal;
 save();toast("貯金の目標を保存しました");render();
}
function addSavingsQuick(id,add){
 const item=savingsData().items.find(x=>x.id===id);if(!item)return;
 item.amount+=add;item.updatedAt=today();
 save();toast(item.name+"を"+yen(item.amount)+"にしました");render();
}
function openSavingsAdd(){
 ui.savingsForm={id:"",name:"",amount:"",monthly:1000,memo:""};
 ui.savingsFormOpen=true;render();
}
function ensureSavingsForm(){
 if(!ui.savingsForm)ui.savingsForm={id:"",name:"",amount:"",monthly:1000,memo:""};
 return ui.savingsForm;
}
function syncSavingsForm(){
 const f=ui.savingsForm;if(!f)return;
 if($("savings-name"))f.name=$("savings-name").value;
 if($("savings-amount"))f.amount=$("savings-amount").value.replace(/,/g,"");
 if($("savings-monthly"))f.monthly=$("savings-monthly").value.replace(/,/g,"");
 if($("savings-memo"))f.memo=$("savings-memo").value;
}
function editSavingsItem(id){
 const item=savingsItems().find(x=>x.id===id);if(!item)return;
 ui.savingsForm={id:item.id,name:item.name,amount:item.amount,
  monthly:item.monthly,memo:item.memo||""};
 ui.savingsFormOpen=true;render();
}
function cancelSavingsEdit(){ui.savingsForm=null;ui.savingsFormOpen=false;render()}
function saveSavingsItem(){
 const f=ensureSavingsForm();syncSavingsForm();
 const name=String(f.name||"").trim();
 if(!name){alert("名前を入れてください");return}
 if(String(f.amount).trim()===""){alert("現在の金額を入れてください");return}
 const amount=Math.round(Number(f.amount));
 if(!Number.isFinite(amount)||amount<0){alert("現在の金額は0円以上の整数で入力してください");return}
 const monthly=String(f.monthly).trim()===""?0:Math.round(Number(f.monthly));
 if(!Number.isFinite(monthly)||monthly<0){alert("毎月の目安は0円以上の整数で入力してください");return}
 const d=savingsData();
 const existing=f.id?d.items.find(x=>x.id===f.id):null;
 const item={id:existing?existing.id:uid(),name,amount,monthly,
  memo:String(f.memo||"").trim(),updatedAt:today()};
 if(existing)Object.assign(existing,item);else d.items.push(item);
 ui.savingsForm=null;ui.savingsFormOpen=false;
 save();toast("貯金の目安を保存しました");render();
}
function deleteSavingsItem(id){
 const d=savingsData();
 const item=d.items.find(x=>x.id===id);if(!item)return;
 if(!confirmDelete("貯金の項目「"+item.name+"」",
  "この項目が消えます。他のデータは変わりません。",undefined,()=>deleteSavingsItem(id)))return;
 d.items=d.items.filter(x=>x.id!==id);
 if(ui.savingsForm&&ui.savingsForm.id===id){ui.savingsForm=null;ui.savingsFormOpen=false}
 save();toast("貯金の項目を削除しました");render();
}
function savingsSimulationHTML(){
 const d=savingsData(),total=savingsTotal(),monthly=savingsMonthlyTotal();
 const remain=Math.max(0,d.goal-total);
 const pct=d.goal>0?Math.min(100,total/d.goal*100):0;
 const monthsToGoal=remain<=0?0:monthly>0?Math.ceil(remain/monthly):Infinity;
 const forecasts=[3,6,12,24].map(m=>({months:m,amount:savingsForecast(m)}));
 const max=Math.max(1,...forecasts.map(x=>x.amount));
 let h='<div class="card card-pad">'
  +'<div class="row-between-10">'
  +'<h2 class="h2 h2-m0">シミュレーション</h2>'
  +'<span>毎月 <b class="font-20">'+yen(monthly)+'</b></span></div>'
  +'<div class="flex-center-gap8-mt10">'
  +'<input type="text" inputmode="numeric" id="savings-goal" aria-label="目標額（円）" value="'+esc(fmtAmt(d.goal))+'" placeholder="目標額（円）" oninput="fmtMoney(this)" class="grow-min0">'
  +'<button type="button" class="btn" onclick="saveSavingsGoal()">保存</button></div>';
 if(d.goal>0){
  h+='<div class="progress progress-slim"><i style="--p:'+pct+'%;background:#3da97c"></i></div>'
   +'<p class="mt4-0">達成率 <b>'+Math.round(pct)+'%</b>・あと <b>'+yen(remain)+'</b>'
   +(remain<=0?"・目標に届いています":
     monthly>0?"・約"+monthsToGoal+"ヶ月":"・毎月の目安を入れると期間が出ます")
   +'</p>';
 }
 h+='<div class="grid2 grid2-gap8-mt10">'
  +forecasts.map(x=>'<div class="forecast-box">'
   +'<small class="muted">'+(x.months===12?"1年後":x.months===24?"2年後":x.months+"ヶ月後")+'</small>'
   +'<div><b class="font-20">'+yenHTML(x.amount)+'</b></div>'
   +'<span class="progress progress-mini"><i style="--p:'
   +Math.round(x.amount/max*100)+'%;background:#3da97c"></i></span></div>').join("")
  +'</div>'
  +'<p class="muted muted-note13">現在の合計＋毎月の目安の見込みです。</p></div>';
 return h;
}
function savingsHTML(){
 const d=savingsData(),items=savingsItems(),total=savingsTotal();
 let h='<div class="card accent card-pad"><h2 class="h2 h2-m0">貯金（目安入力）'+helpBtn("savings")+'</h2>'+helpBox("savings")
  +'<p class="margin-4"><span class="bignum">'+num(total)+'<span class="unit">円</span></span>'
  +' <span class="muted">合計</span></p>'
  +'<p class="muted u-mt4">※目安用・他データ非連携</p></div>';
 h+=savingsSimulationHTML();
 h+='<div class="card card-pad">'
  +'<div class="row-between-10">'
  +'<h2 class="h2 h2-m0">項目（'+items.length+'件）</h2>'
  +'<button type="button" class="btn" onclick="openSavingsAdd()">＋ 追加</button></div>'
  +'<div class="segment"><button type="button" class="segment-btn'+(d.sort==="updated"?" on":"")+'" onclick="setSavingsSort(\'updated\')">更新日順</button>'
  +'<button type="button" class="segment-btn'+(d.sort==="amount"?" on":"")+'" onclick="setSavingsSort(\'amount\')">金額順</button></div>';
 h+=items.length?items.map(item=>{
   const days=Math.floor((Date.parse(today())-Date.parse(item.updatedAt))/86400000);
   return '<div class="row rowtap row-compact" onclick="editSavingsItem(\''+item.id+'\')">'
    +'<span class="grow u-tal"><b>'+esc(item.name)+'</b><small>最終更新日 '+dateLabel(item.updatedAt)
    +'・毎月'+yen(item.monthly)
    +(days>=30?'・<span class="muted">更新が古いです（'+days+'日前）</span>':"")
    +(item.memo?"／"+esc(item.memo):"")+'</small></span>'
    +'<b class="font-20">'+yenHTML(item.amount)+'</b>'
    +'<button type="button" class="btn" onclick="event.stopPropagation();addSavingsQuick(\''+item.id+'\',1000)">＋1,000円</button>'
    +'<span class="chev">›</span></div>';
  }).join("")
  :emptyHTML("まだ項目がありません。");
 h+='</div>';
 return h+(ui.savingsFormOpen?savingsSheetHTML():"");
}
function savingsSheetHTML(){
 const f=ensureSavingsForm();
 const h='<button type="button" class="btn" onclick="cancelSavingsEdit()">✕ 閉じる</button>'
  +'<label class="field"><span>名前</span><input type="text" id="savings-name" value="'+esc(f.name)+'" placeholder="例：へそくり" oninput="ui.savingsForm.name=this.value"></label>'
  +'<label class="field"><span>現在の金額（円）</span><input type="text" inputmode="numeric" id="savings-amount" value="'+esc(fmtAmt(f.amount))+'" placeholder="例：1,000" oninput="ui.savingsForm.amount=fmtMoney(this)"></label>'
  +'<label class="field"><span>毎月の目安（円）</span><input type="text" inputmode="numeric" id="savings-monthly" value="'+esc(fmtAmt(f.monthly))+'" placeholder="例：1,000" oninput="ui.savingsForm.monthly=fmtMoney(this)"></label>'
  +'<label class="field"><span>メモ（任意）</span><input type="text" id="savings-memo" value="'+esc(f.memo)+'" placeholder="メモ" oninput="ui.savingsForm.memo=this.value"></label>'
  +'<button type="button" class="btn savebtn" onclick="saveSavingsItem()">保存する</button>';
 return editSheetHTML(f.id?"項目を編集":"項目を追加","cancelSavingsEdit()",h,
  f.id?"deleteSavingsItem('"+f.id+"')":"", "fin-full");
}
function latestWeight(){const w=[...data.weights].sort((a,b)=>a.date.localeCompare(b.date));return w.length?w[w.length-1].kg:null}
function ageYears(){const y=Number(data.profile.birthYear);return y?new Date().getFullYear()-y:null}
function bmr(){
 const w=latestWeight(),h=Number(data.profile.height),a=ageYears();
 if(!w||!h||!a)return null;
 return Math.round(10*w+6.25*h-5*a+(data.profile.sex==="male"?5:data.profile.sex==="female"?-161:-78));
}
function intakeTarget(){return balanceOn(today()).targetIntake}
function mealKcalOn(date){return alive(data.meals).filter(m=>m.date===date).reduce((s,m)=>s+m.items.reduce((a,i)=>a+Math.max(0,Number(i.kcal)||0)*Math.max(0,Number(i.qty)||0),0),0)}
function mealRemainingKcal(date,formKcal,excludeId){
 const b=balanceOn(date);if(!b||b.targetIntake===null)return null;
 let intake=mealKcalOn(date);
 if(excludeId){const old=byId(data.meals,excludeId);if(old&&old.date===date)intake-=old.items.reduce((a,i)=>a+i.kcal*i.qty,0)}
 return Math.round(b.targetIntake-intake-(Number(formKcal)||0));
}
function calorieOverStats(from,to){
 let total=0,days=0,recordDays=0;
 for(let d=from;d<=to;d=addDays(d,1)){
  if(!alive(data.meals).some(m=>m.date===d))continue;
  recordDays++;
  const r=mealRemainingKcal(d,0,"");
  if(r!==null&&r<0){total+=-r;days++}
 }
 return{total,days,recordDays};
}
function mealRemainingText(date,formKcal,excludeId){
 const r=mealRemainingKcal(date,formKcal,excludeId);
 if(r===null)return "目安は未設定";
 return r>=0?"あと "+num(r)+" kcal 食べられます":num(-r)+" kcal オーバー";
}
function exKcalOn(date){return alive(data.exLogs).filter(e=>e.date===date&&validExLog(e)).reduce((s,e)=>s+e.kcal,0)}
function exerciseKcal(type,minutes,loadKg,sets,reps){
 const w=latestWeight()||65;
 /* v10.28.199: 軽作業は体重によらず1時間75kcal（2時間150・3時間225・4時間300） */
 if(isLightWorkType(type))return Math.round((Number(minutes)||0)/60*75);
 if(type.kind==="cardio")return (Number(minutes)||0)>0?Math.round(1.05*type.met*(minutes/60)*w):0;
 if(!(loadKg>0)||!(sets>0)||!(reps>0))return 0;
 return Math.round((type.met||6)/6*sets*reps*w*0.017+loadKg*sets*reps*0.0012);
}
/* v6.4.0: 軽作業（座っての箱折り・チラシ数えなど）。時間は2時間／4時間の2択 */
function strengthLabel(loadKg,reps,sets){return (loadKg||"--")+"kg × "+(reps||0)+"回 × "+(sets||0)+"セット"}
/* v10.15.0: マシンごとに前回のキロ数を覚える。
   種目（exTypes）に lastLoadKg を持ち、記録を消しても前回のキロ数は残る。
   まだ覚えていない場合は、過去の筋トレ記録から最新のキロ数を拾う。 */
function lastStrengthLoad(t){
 if(!t||t.kind!=="strength")return 0;
 const saved=Number(t.lastLoadKg)||0;
 if(saved>0)return saved;
 const logs=alive(data.exLogs).filter(e=>e.kind==="strength"&&e.typeId===t.id&&Number(e.loadKg)>0);
 if(!logs.length)return 0;
 logs.sort((a,b)=>String(a.date).localeCompare(String(b.date)));
 return Number(logs[logs.length-1].loadKg)||0;
}
function rememberStrengthLoad(typeId,loadKg){
 const t=byId(data.exTypes,typeId),kg=Number(loadKg)||0;
 if(t&&t.kind==="strength"&&kg>0)t.lastLoadKg=kg;
}
function strengthLoadLabel(t){
 const kg=lastStrengthLoad(t);
 return kg>0?"前回 "+kg+"kg":"前回 未記録";
}
/* v10.16.0: 決まった選択肢から選ぶ場所はプルダウンに揃える */
