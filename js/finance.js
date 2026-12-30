function budgetTabHTML(){
 const hg=hogoSettings();
 return usableMoneyHTML(ui.finMonth||today().slice(0,7))
 +'<button type="button" class="btn primary full" onclick="go(\'budget\')">簡易家計簿を開く</button>'
 +'<details class="acc budget-compact"><summary>食費の月予算</summary><div class="inner">'
 +'<label class="field u-mt12"><span>食費の月予算（円、0でなし）</span><input type="text" inputmode="numeric" id="budget-food" value="'+esc(fmtAmt(data.budgetFood||""))+'" oninput="fmtMoney(this)"></label>'
 +'<button class="btn full" onclick="saveFoodBudget()">予算を保存</button></div></details>'
 +'<details class="acc budget-compact" id="hogo-section"><summary>生活保護の内訳（使えるお金の計算用）</summary><div class="inner">'
 +'<div class="grid2"><label class="field"><span>家賃扶助（円）</span><input type="text" inputmode="numeric" id="hogo-rent-aid" value="'+esc(fmtAmt(hg.rentAid||""))+'" oninput="fmtMoney(this)"></label>'
 +'<label class="field"><span>生活扶助（円）</span><input type="text" inputmode="numeric" id="hogo-living-aid" value="'+esc(fmtAmt(hg.livingAid||""))+'" oninput="fmtMoney(this)"></label></div>'
 +'<label class="field"><span>管理費の目安（円）</span><input type="text" inputmode="numeric" id="hogo-kanri" value="'+esc(fmtAmt(hg.kanriEstimate||""))+'" oninput="fmtMoney(this)"></label>'
 +'<button class="btn primary full" onclick="saveHogoSettings()">内訳を保存</button></div></details>';
}
/* お金ページ共通ヘッダー：タイトル・日付・タブ列まで。全タブで統一し、タブ追加時もここへ足す */
const FIN_TABS=[["money","お金"],["budget","予算"],["debt","返済"],["savings","貯金"],["data","データ"]];
function financeHeaderHTML(finTab){
 return '<div class="fin-head">'+headerHTML("👛 お金")
  +'<div class="chips">'+FIN_TABS.map(([id,name])=>'<button type="button" class="chip'+(finTab===id?" on":"")
   +'" onclick="ui.finTab=\''+id+'\';'+(id==="debt"?"":"")+'render()">'+name+'</button>').join("")+'</div></div>';
}
function financeDataHTML(ym,ms){
 let h='';
 h+='<div class="fin-group">今月と記録</div>';
 h+='<details class="acc fin-tint-b fin-page" ontoggle="ui.finMonthOpen=this.open"'+(ui.finMonthOpen?" open":"")
  +'><summary>今月<span class="muted">　収支 '+yen(ms.balance)+'</span></summary><div class="inner">';
 h+='<div class="card card-plain"><div class="btns align-center"><button class="btn" onclick="moveFinMonth(-1)">◀</button><b class="month-label">'+ym.replace("-","年")+'月</b><button class="btn" onclick="moveFinMonth(1)">▶</button></div>'
  +'<div class="stats"><div><small>収入</small><b class="pos u-fs24" >'+yenHTML(ms.income)+'</b></div>'
  +'<div><small>支出</small><b class="neg u-fs24" >'+yenHTML(ms.expense)+'</b></div>'
  +'<div><small>収支</small><b class="'+(ms.balance<0? "neg u-fs24":"pos u-fs24")+'">'+yenHTML(ms.balance)+"</b></div></div>";
 const totals=catMonthTotals();
 const expAvg={},incAvg={};
 data.expenseCats.forEach(c=>{const a=catAverage(totals.exp,c.id,ym);if(a)expAvg[c.id]=a});
 data.incomeCats.forEach(c=>{const a=catAverage(totals.inc,c.id,ym);if(a)incAvg[c.id]=a});
 const catRowMap={...ms.byCat};
 Object.keys(expAvg).forEach(cid=>{if(!(cid in catRowMap)){const c=byId(data.expenseCats,cid);if(c&&!c.archived)catRowMap[cid]=0}});
 const catRows=Object.entries(catRowMap).sort((a,b)=>b[1]-a[1]||((expAvg[b[0]]||{}).avg||0)-((expAvg[a[0]]||{}).avg||0));
 if(catRows.length){
  const um2=usableMoney(ym);
  h+='<details class="acc"><summary>支出のカテゴリ別'+(um2.configured?"（使えるお金に対する％）":"")+helpBtn("catAverage")+'</summary><div class="inner">'
  +helpBox("catAverage")
  +catRows.map(([cid,amt])=>{
    const c=byId(data.expenseCats,cid);
    const isHousing=c&&isHousingCatName(c.name);
    const pct=um2.configured&&um2.usable>0?amt/um2.usable*100:null;
    const pctTxt=isHousing?"必須":(pct===null?(ms.expense?Math.round(amt/ms.expense*100)+"%":""):"約"+Math.round(pct)+"%");
    const barPct=isHousing?(um2.housingTotal>0?amt/um2.housingTotal*100:0):(pct===null?(ms.expense?amt/ms.expense*100:0):pct);
    return '<div class="margin-8" role="button" tabindex="0" onclick="ui.finCatId=\''+cid+'\';ui.finCatType=\'expense\';render()"><div class="row row-plain"><span class="grow u-tal" ><b>'+finCatLabel(c)+'</b></span>'
     +'<b>'+yen(amt)+'</b><span class="muted value-right">'+pctTxt+'</span></div>'
     +progressBarHTML(Math.min(100,Math.max(0,barPct)),"progress spacer-10")
     +'</div>';
   }).join("")
  +(um2.configured?'<p class="muted note-top">％は使えるお金 '+yen(um2.usable)+(um2.estimate?"（見込み）":"")+' に対する割合です。家賃・管理費は必須のため、使えるお金からは除いています。</p>':"")
  +"</div></details>";
 }
 const incRowMap={...ms.byIncomeCat};
 Object.keys(incAvg).forEach(cid=>{if(!(cid in incRowMap)){const c=byId(data.incomeCats,cid);if(c&&!c.archived)incRowMap[cid]=0}});
 const incRows=Object.entries(incRowMap).sort((a,b)=>b[1]-a[1]||((incAvg[b[0]]||{}).avg||0)-((incAvg[a[0]]||{}).avg||0));
 if(incRows.length){
  h+='<details class="acc"><summary>収入のカテゴリ別'+helpBtn("catAverage--income")+'</summary><div class="inner">'
  +helpBox("catAverage--income")
  +incRows.map(([cid,amt])=>{
    const c=byId(data.incomeCats,cid);
    const pctTxt=ms.income?Math.round(amt/ms.income*100)+"%":"";
    const barPct=ms.income?amt/ms.income*100:0;
    return '<div class="margin-8" role="button" tabindex="0" onclick="ui.finCatId=\''+cid+'\';ui.finCatType=\'income\';render()"><div class="row row-plain"><span class="grow u-tal" ><b>'+(c?esc(c.name):"その他")+'</b></span>'
     +'<b>'+yen(amt)+'</b><span class="muted value-right">'+pctTxt+'</span></div>'
     +progressBarHTML(Math.min(100,Math.max(0,barPct)),"progress spacer-10")
     +'</div>';
   }).join("")
  +"</div></details>";
 }
 const foodCat=data.expenseCats.find(c=>c.name==="食費");
 const foodUsed=foodCat?(ms.byCat[foodCat.id]||0):0;
 const cartFood=shopTotals().byCat[foodCat?.id]||0;
 /* v10.11.2: 月末の見通し・食費予算は閉じた折りたたみへ。食費予算の残りだけ見出しに出す */
 h+='<details class="acc" ontoggle="ui.finOutlookOpen=this.open"'+(ui.finOutlookOpen?" open":"")
  +'><summary>'+(ym===today().slice(0,7)?"月末の見通し・食費予算":"食費予算")
  +(data.budgetFood>0?"（残り "+yen(data.budgetFood-foodUsed)+"）":"")+helpBtn("foodBudget")+'</summary><div class="inner">';
 if(ym===today().slice(0,7))h+=forecastHTML();
 h+='<div class="section-divider"><h3 class="section-title">食費予算</h3>'+helpBox("foodBudget");
 if(data.budgetFood>0){
  h+='<p class="margin-4">予算 '+yen(data.budgetFood)+'／使用 '+yen(foodUsed)+'／<b class="'+(data.budgetFood-foodUsed<0?"neg":"pos")+'">残り '+yen(data.budgetFood-foodUsed)+'</b></p>'
   +progressBarHTML(Math.min(100,foodUsed/data.budgetFood*100),"progress"+(foodUsed>data.budgetFood?" over":""))
   +(foodUsed>data.budgetFood?'<p class="error-margin">⚠️ 食費予算を '+yen(foodUsed-data.budgetFood)+' 超えています</p>':"")
   +(cartFood?'<p class="muted">買い物カートの食費 '+yen(cartFood)+' を確定すると、残りは '+yen(data.budgetFood-foodUsed-cartFood)+' になります。</p>':"");
 }else h+='<p class="muted">今月の食費は '+yen(foodUsed)+' です。月予算を設定すると残りが分かります。</p>';
 h+='<div class="btns"><input type="text" inputmode="numeric" id="fin-budget-food" aria-label="食費の月予算（円）" value="'+esc(fmtAmt(data.budgetFood||""))+'" placeholder="食費の月予算（円）" class="field-flex-160" oninput="fmtMoney(this)">'
  +'<button class="btn" onclick="saveFoodBudget()">予算を保存</button></div></div>';
 h+="</div></details></div></div></details>";
 const txs=alive(data.transactions).filter(t=>t.date.startsWith(ym))
  .sort((a,b)=>b.date.localeCompare(a.date)||String(b.id).localeCompare(String(a.id)));
 const txRow=t=>{
   const cat=t.type==="transfer"?null:byId(t.type==="income"?data.incomeCats:data.expenseCats,t.categoryId);
   const hl=t.type==="expense"?finHighlightEmoji(cat?cat.name:"",t.memo):"";
   const title=t.type==="transfer"?"振替 "+accName(t.accountId)+" → "+accName(t.toAccountId)
     :(hl?hl+" ":"")+(cat?esc(cat.name):"その他")+(t.split?"（家賃・管理費）":"");
   const sub=dateLabel(t.date)+"・"+(t.type==="transfer"?"":accName(t.accountId))+(t.split?"／内訳："+t.split.map(s=>esc((byId(data.expenseCats,s.categoryId)||{}).name||"")+" "+yen(s.amount)).join("＋"):"")+(t.memo?"／"+esc(t.memo):"");
   const swipeKey="tx:"+t.id;
   return '<div class="swipe-wrap"><div class="swipe-actions"><button type="button" class="swipe-act gray" aria-label="記録を編集" onclick="ui._swipeOpenKey=null;editFin(\''+t.id+'\')">編集</button><button type="button" class="swipe-act red" aria-label="この記録を削除" onclick="ui._swipeOpenKey=null;deleteTxById(\''+t.id+'\')">削除</button></div>'
   +'<button type="button" class="row rowtap swipe-front'+(ui._swipeOpenKey===swipeKey?" swipe-open":"")+'"'+lpAttrs("tx",t.id)+' onclick="if(ui._swipeOpenKey){ui._swipeOpenKey=null;render();return}editFin(\''+t.id+'\')" ontouchstart="rowSwipeStart(event)" ontouchmove="rowSwipeMove(event)" ontouchend="rowSwipeEnd(event,\'tx\',\''+t.id+'\')" ontouchcancel="rowSwipeCancel()"><span class="grow u-tal" ><b>'+title+'</b><small>'+sub+'</small></span><b class="'+(t.type==="income"?"pos":t.type==="expense"?"neg":"")+'">'
    +(t.type==="income"?"+":t.type==="expense"?"−":"")+yen(t.amount)+'</b><span class="chev">›</span></button></div>'};
 /* 記録はデフォルトで閉じる。開くと1ヶ月分、新着が上 */
 h+='<details class="acc fin-tint-b fin-page u-mt10"  ontoggle="ui.finRecordsOpen=this.open"'+(ui.finRecordsOpen?" open":"")
  +'><summary>記録<span class="muted">　'+ym.replace("-","年")+'月・'+txs.length+'件</span></summary><div class="inner">'+helpBox("financeRecord")
  +'<div class="btns align-center margin-note">'
  +'<button type="button" class="btn" aria-label="先月" onclick="moveFinMonth(-1)">◀ 先月</button>'
  +'<b class="month-label">'+ym.replace("-","年")+'月'+(ym===today().slice(0,7)?"（今月）":"")+'</b>'
  +'<button type="button" class="btn" aria-label="翌月" onclick="moveFinMonth(1)">翌月 ▶</button></div>'
  +(txs.length?txs.map(txRow).join("")
    :emptyHTML("この月の記録はありません。",'<button class="btn primary" onclick="openFinForm()">＋ 記録する</button>'))
  +'</div></details>';
 h+='<div class="fin-group">管理・集計・その他</div>';
 h+='<details class="acc fin-page" ontoggle="ui.finMoreOpen=this.open"'+(ui.finMoreOpen?" open":"")+'><summary>固定費・集計</summary><div class="inner">';
 h+=fixedProposalsHTML();
 h+='</div></details>';
 return h;
}
function financeHTML(){
 const finTab=FIN_TABS.some(([id])=>id===ui.finTab)?ui.finTab:"money";
 let h=financeHeaderHTML(finTab);
 const ym=ui.finMonth,ms=monthSummary(ym);
 if(finTab==="budget"){h+=budgetTabHTML();return h}
 if(finTab==="debt"){h+=debtHTML();return h}
 if(finTab==="savings"){h+=savingsHTML();return h}
 if(finTab==="data"){h+=financeDataHTML(ym,ms)
  +'<div class="u-flex-gap10"><button class="btn add-row-btn" aria-label="お金に記録" onclick="openFinForm()">＋ お金に記録</button></div>';
  return h+(ui.barMode==="shop"&&ui.shopOpen&&!ui.finFormOpen?shopBarHTML():"")+(ui.finFormOpen?finSheetHTML():"")+(ui.finAccountId?accountHistoryHTML(ui.finAccountId):"")+(ui.finCatId?categoryHistoryHTML(ui.finCatId,ui.finCatType||"expense"):"")}
 h+=balanceGuideHTML();
 const total=data.accounts.filter(a=>!a.archived).reduce((s,a)=>s+balanceOf(a.id),0);
 /* 表面は実質あと使える額だけ。残高合計と口座ごとは折りたたみの中 */
 h+='<div class="fin-bal-head">残高</div><details class="acc fin-bal-acc" open><summary>残高'+helpBtn("financeBalance")+'</summary><div class="inner">'+helpBox("financeBalance")
  +data.accounts.filter(a=>!a.archived).map(a=>'<button type="button" class="row rowtap" onclick="ui.finAccountId=\''+a.id+'\';render()"><span class="grow">'+esc(a.name)+'</span><b class="'+(balanceOf(a.id)<0? "neg u-fs20":" u-fs20")+'">'+yenHTML(balanceOf(a.id))+'</b><span class="chev">›</span></button>').join("")
  +'<div class="row border-top"><span class="grow u-tal" ><b>合計</b></span><b class="font-20">'+yenHTML(total)+'</b></div>'
  +"</div></details>";
 h+='<div class="fin-two"><button type="button" class="btn fin-gray-btn" onclick="location.href=&quot;https://mylifefreenow-web.github.io/sho-app/&quot;">買物メモapp</button>'+debitsHTML()+'</div>';
 if(ui.finToolsOpen){
  h+='<details class="acc fin-tint-a fin-page" ontoggle="ui.finToolsOpen=this.open;if(!this.open)ui.receiptOpen=false" open'
   +'><summary>レシート・チャージ</summary><div class="inner">'
   +paypaySectionHTML()
   +'</div></details>';
 }
 h+='<div class="u-flex-gap10"><button class="btn add-row-btn" aria-label="お金に記録" onclick="openFinForm()">＋ お金に記録</button></div>';
 return h+(ui.barMode==="shop"&&ui.shopOpen&&!ui.finFormOpen?shopBarHTML():"")+(ui.finFormOpen?finSheetHTML():"") +(ui.finAccountId?accountHistoryHTML(ui.finAccountId):"")+(ui.finCatId?categoryHistoryHTML(ui.finCatId,ui.finCatType||"expense"):"");
}
function accountHistoryHTML(id){
 const a=byId(data.accounts,id);if(!a)return "";
 const ym=ui.finAccountMonth||today().slice(0,7);
 const all=(data.transactions||[]).filter(t=>t&&!t.deletedAt&&(t.accountId===id||t.toAccountId===id));
 const period=ui.finAccountPeriod||"month";
 const fromDate=period==="week"?dstr(new Date(Date.now()-13*86400000)):period==="3m"?shiftMonth(today().slice(0,7),-2)+"-01":null;
 const toDate=period==="week"?dstr(new Date(Date.now()-7*86400000)):null;
 const txs=all.filter(t=>period==="month"?t.date.slice(0,7)===ym:(t.date>=fromDate&&(!toDate||t.date<=toDate)))
  .sort((x,y)=>x.date<y.date?1:x.date>y.date?-1:(String(x.id)<String(y.id)?1:-1));
 const inSum=txs.filter(t=>t.type==="income"||(t.type==="transfer"&&t.toAccountId===id)).reduce((sum,t)=>sum+t.amount,0);
 const outSum=txs.filter(t=>t.type==="expense"||(t.type==="transfer"&&t.accountId===id)).reduce((sum,t)=>sum+t.amount,0);
 const catTotals={};
 txs.filter(t=>t.type==="expense").forEach(t=>{const c=byId(data.expenseCats,t.categoryId);const n=c?c.name:"その他";catTotals[n]=(catTotals[n]||0)+t.amount});
 const year=ym.slice(0,4);
 const yearOut=all.filter(t=>t.date.slice(0,4)===year&&(t.type==="expense"||(t.type==="transfer"&&t.accountId===id))).reduce((sum,t)=>sum+t.amount,0);
 const row=t=>{
  const cat=t.type==="transfer"?null:byId(t.type==="income"?data.incomeCats:data.expenseCats,t.categoryId);
  const title=t.type==="transfer"?"振替 "+accName(t.accountId)+" → "+accName(t.toAccountId):esc(cat?cat.name:"その他")+(t.split?"（家賃・管理費）":"");
  const sub=dateLabel(t.date)+(t.memo?"／"+esc(t.memo):"");
  const sign=t.type==="income"?"+":t.type==="expense"?"−":(t.toAccountId===id?"+":"−");
  return '<button type="button" class="row rowtap" onclick="editFin(\''+t.id+'\')"><span class="grow u-tal" ><b>'+title+'</b><small>'+sub+'</small></span><b class="'+(sign==="+"?"pos":"neg")+'">'+sign+yen(t.amount)+'</b><span class="chev">›</span></button>'};
 const periodLabel=period==="week"?"先週（"+dateLabel(fromDate)+"〜"+dateLabel(toDate)+"）":period==="3m"?"直近3ヶ月（"+dateLabel(fromDate)+"〜"+dateLabel(today())+"）":ym.replace("-","年")+"月"+(ym===today().slice(0,7)?"（今月）":"");
 const body='<p class="margin-4"><span class="bignum">'+yenHTML(balanceOf(id))+'</span></p>'
  +'<div class="seg" role="tablist" aria-label="期間">'
  +[["week","先週"],["month","月ごと"],["3m","3ヶ月"]].map(x=>'<button type="button" class="seg-btn'+(period===x[0]?" on":"")+'" aria-pressed="'+(period===x[0])+'" onclick="ui.finAccountPeriod=\''+x[0]+'\';render()">'+x[1]+'</button>').join("")
  +'</div>'
  +(period==="month"?'<div class="btns align-center">'
  +'<button type="button" class="btn" aria-label="先月" onclick="ui.finAccountMonth=shiftMonth(ui.finAccountMonth||today().slice(0,7),-1);render()">◀ 先月</button>'
  +'<b class="month-label">'+ym.replace("-","年")+'月'+(ym===today().slice(0,7)?"（今月）":"")+'</b>'
  +'<button type="button" class="btn" aria-label="翌月" onclick="ui.finAccountMonth=shiftMonth(ui.finAccountMonth||today().slice(0,7),1);render()">翌月 ▶</button></div>':"")
  +'<p class="muted u-m4" >'+periodLabel+'　入った '+yen(inSum)+'／出た '+yen(outSum)+'</p>'
  +'<p class="muted u-m4" >'+year+'年　出た合計 '+yen(yearOut)+'／月平均 '+yen(Math.round(yearOut/12))+'</p>'
  +(Object.keys(catTotals).length?'<div class="card card-outline-2"><b>カテゴリ別（この期間）</b>'
    +Object.entries(catTotals).sort((a,b)=>b[1]-a[1]).map(e=>'<div class="row"><span class="grow">'+esc(e[0])+'</span><b>'+yen(e[1])+'</b></div>').join("")+'</div>':"")
  +'<p class="muted">取引履歴 '+txs.length+'件（新着が上）</p>'
   +(txs.length?txs.map(row).join(""):'<p class="muted">この期間の記録はありません。</p>')
  +'<button type="button" class="btn primary full u-mt16"  onclick="ui.finAccountId=null;render()">閉じる</button>';
 return editSheetHTML(esc(a.name)+"の履歴","ui.finAccountId=null;render()",body,null,"fin-full");
}
function categoryHistoryHTML(cid,type){
 const c=byId(type==="income"?data.incomeCats:data.expenseCats,cid);if(!c)return "";
 const ym=ui.finCatMonth||today().slice(0,7);
 const period=ui.finCatPeriod||"month";
 const all=(data.transactions||[]).filter(t=>t&&!t.deletedAt&&t.type===type&&t.categoryId===cid);
 const fromDate=period==="week"?dstr(new Date(Date.now()-13*86400000)):period==="3m"?shiftMonth(today().slice(0,7),-2)+"-01":null;
 const toDate=period==="week"?dstr(new Date(Date.now()-7*86400000)):null;
 const txs=all.filter(t=>period==="month"?t.date.slice(0,7)===ym:(t.date>=fromDate&&(!toDate||t.date<=toDate)))
  .sort((x,y)=>x.date<y.date?1:x.date>y.date?-1:(String(x.id)<String(y.id)?1:-1));
 const sum=txs.reduce((a,t)=>a+t.amount,0);
 const year=ym.slice(0,4);
 const yearSum=all.filter(t=>t.date.slice(0,4)===year).reduce((a,t)=>a+t.amount,0);
 const row=t=>'<button type="button" class="row rowtap" onclick="editFin(\''+t.id+'\')"><span class="grow u-tal" ><b>'+esc(c.name)+'</b><small>'+dateLabel(t.date)+'・'+accName(t.accountId)+(t.memo?"／"+esc(t.memo):"")+'</small></span><b class="'+(type==="income"?"pos":"neg")+'">'+(type==="income"?"+":"−")+yen(t.amount)+'</b><span class="chev">›</span></button>';
 const periodLabel=period==="week"?"先週（"+dateLabel(fromDate)+"〜"+dateLabel(toDate)+"）":period==="3m"?"直近3ヶ月（"+dateLabel(fromDate)+"〜"+dateLabel(today())+"）":ym.replace("-","年")+"月"+(ym===today().slice(0,7)?"（今月）":"");
 const body='<p class="margin-4"><span class="bignum">'+yenHTML(sum)+'</span></p>'
  +'<div class="seg" role="tablist" aria-label="期間">'
  +[["week","先週"],["month","月ごと"],["3m","3ヶ月"]].map(x=>'<button type="button" class="seg-btn'+(period===x[0]?" on":"")+'" aria-pressed="'+(period===x[0])+'" onclick="ui.finCatPeriod=\''+x[0]+'\';render()">'+x[1]+'</button>').join("")
  +'</div>'
  +(period==="month"?'<div class="btns align-center">'
   +'<button type="button" class="btn" aria-label="先月" onclick="ui.finCatMonth=shiftMonth(ui.finCatMonth||today().slice(0,7),-1);render()">◀ 先月</button>'
   +'<b class="month-label">'+ym.replace("-","年")+'月'+(ym===today().slice(0,7)?"（今月）":"")+'</b>'
   +'<button type="button" class="btn" aria-label="翌月" onclick="ui.finCatMonth=shiftMonth(ui.finCatMonth||today().slice(0,7),1);render()">翌月 ▶</button></div>':"")
  +'<p class="muted u-m4" >'+periodLabel+'　合計 '+yen(sum)+'</p>'
  +'<p class="muted u-m4" >'+year+'年　合計 '+yen(yearSum)+'／月平均 '+yen(Math.round(yearSum/12))+'</p>'
  +'<p class="muted">履歴 '+txs.length+'件（新着が上）</p>'
  +(txs.length?txs.map(row).join(""):'<p class="muted">この期間の記録はありません。</p>')
  +'<button type="button" class="btn primary full u-mt16"  onclick="ui.finCatId=null;render()">閉じる</button>';
 return editSheetHTML(esc(c.name)+"の履歴","ui.finCatId=null;render()",body,null,"fin-full");
}
function openFinForm(){const _dr=getDraft("fin");const dr=_dr&&!_dr.form.id?_dr:null;ui.finForm=dr?JSON.parse(JSON.stringify(dr.form)):null;ui._draftRestored=dr?"fin":"";ensureFinForm();ui.finFromConfirm=false;ui.finBalanceOpen=false;ui.finStep=finInitialStep(ui.finForm);ui.finFormOpen=true;tab="finance";render()}
function closeFinForm(){clearDraft("fin");ui.finForm=null;ui.finFormOpen=false;ui.finBalanceOpen=false;render()}
function finSheetHTML(){
 ensureFinForm();const f=ui.finForm;
 const steps=finSteps(f),step=steps[Math.min(ui.finStep||0,steps.length-1)];
 return editSheetHTML(f.id?"記録を編集":"お金に記録","closeFinForm()",finFormHTML()+((step==="amount"||step==="confirm")?finBarHTML():""),null,"fin-full");
}
/* 家計簿は1画面1つずつ進む。選択肢は前の選択で絞る */
function finAccountIds(f){
 const cat=f.categoryId==="__rent"?"家賃・管理費（一括）":((byId(f.type==="income"?data.incomeCats:data.expenseCats,f.categoryId)||{}).name||"");
 let ids;
 if(f.type==="income"){
  if(cat==="生活保護費"||cat==="障害年金")ids=["bank"];
  else if(cat==="作業所B工賃")ids=["cash"];
  else ids=["cash","bank","paypay"];
 }else if(cat==="家賃・管理費（一括）"||cat==="家賃"||cat==="管理費"||cat==="家賃管理費")ids=["bank"];
 else if(cat==="電気"||cat==="水道"||cat==="通信費"||cat==="サブスク")ids=["bank","credit"];
 else if(cat==="ガス")ids=["bank","paypay","credit"];
 else if(cat==="食費")ids=["cash","paypay","gyomu","ecos","bank"];
 else if(cat==="タバコ")ids=["cash","paypay"];
 else if(cat==="交通費")ids=["pasmo","cash"];
 else if(cat==="返済")ids=["cash","bank"];
 else ids=["cash","paypay","credit","bank"];
 /* 編集中の今の口座は、絞り込み外でも消さない */
 if(f.id&&f.accountId&&!ids.includes(f.accountId))ids=ids.concat(f.accountId);
 return ids.filter(id=>{const a=byId(data.accounts,id);return a&&!a.archived});
}
function finSteps(f){
 return f.type==="transfer"?["type","dest","amount","confirm"]:["type","cat","account","amount","confirm"];
}
function finStepName(step,f){
 return {type:"種類",cat:"カテゴリ",dest:"振替先",account:f.type==="income"?"入金先":"支払い口座",amount:"金額",confirm:"確認"}[step]||"";
}
function finGoStep(n){syncFinForm();ui.finStep=n;render()}
function setFinPrevAmount(amount){
 ensureFinForm();ui.finForm.amount=String(amount);
 const el=document.getElementById("ff-amount");
 if(el)el.value=fmtAmt(amount);
 updateFinBar();
}
function finNextFromAmount(){
 syncFinForm();const f=ui.finForm;
 const amt=f.categoryId==="__rent"?(Number(f.rent)||0)+(Number(f.kanri)||0):Number(f.amount)||0;
 if(!(amt>0)){toast("金額を入力してください");return}
 ui.finStep=finSteps(f).length-1;render();
}
function finInitialStep(f){
 const steps=finSteps(f);
 if(f.id)return steps.length-1;
 if(!f.type)return 0;
 if(f.type==="transfer")return f.toAccountId?steps.length-1:1;
 if(!f.categoryId)return 1;
 if(!f.accountId)return 2;
 return steps.length-1;
}
function finBalancePanelHTML(){
 const total=data.accounts.filter(a=>!a.archived).reduce((sum,a)=>sum+balanceOf(a.id),0);
 return '<div id="fin-balance-panel" class="fullscreen-scroll">'
  +'<div class="row-center-gap"><button type="button" class="btn sheet-close" onclick="ui.finBalanceOpen=false;render()">✕ 閉じる</button><h2 class="h2 grow-no-margin">残高</h2></div>'
  +'<p class="muted u-m6" >合計 '+yen(total)+'</p>'
  +data.accounts.filter(a=>!a.archived).map(a=>'<div class="row"><span class="grow u-tal" ><b>'+esc(a.name)+'</b></span><b>'+yen(balanceOf(a.id))+'</b></div>').join("")
  +(finBalanceRowsHTML()?'<div class="fin-balance u-mt14" >'+finBalanceRowsHTML()+'</div>':"")
  +'<button type="button" class="btn primary full u-mt16"  onclick="ui.finBalanceOpen=false;render()">閉じる</button></div>';
}
function finFormHTML(){
 ensureFinForm();const f=ui.finForm;
 const steps=finSteps(f);
 if(typeof ui.finStep!=="number"||ui.finStep<0||ui.finStep>=steps.length)ui.finStep=finInitialStep(f);
 const step=steps[ui.finStep];
 const typeName={income:"収入",expense:"支出",transfer:"振替"}[f.type]||"";
 const catName=f.categoryId==="__rent"?"家賃・管理費（一括）":((byId(f.type==="income"?data.incomeCats:data.expenseCats,f.categoryId)||{}).name||"");
 let h=draftBannerHTML("fin")+'<div class="card finform">';
 /* 進み具合と、選んだもの（タップで戻って直せる） */
 h+='<div class="fin-step-row">'
  +'<button type="button" class="btn" onclick="'+(ui.finStep>0?'finGoStep('+(ui.finStep-1)+')':'closeFinForm()')+'">‹ 戻る</button>'
  +'<p class="muted grow-strong">'+(ui.finStep+1)+'／'+steps.length+'　'+finStepName(step,f)+'</p>'
  +'<button type="button" class="btn" onclick="ui.finBalanceOpen=true;render()">残高</button></div>';
 if(ui.finBalanceOpen)h+=finBalancePanelHTML();
 const chosen=[];
 if(f.type)chosen.push([0,typeName]);
 if(f.type==="transfer"&&f.toAccountId)chosen.push([1,accName(TRANSFER_SOURCE[f.toAccountId]||"")+" → "+accName(f.toAccountId)]);
 if(f.type!=="transfer"&&catName)chosen.push([1,catName]);
 if(f.type!=="transfer"&&f.accountId)chosen.push([2,accName(f.accountId)]);
 if(chosen.length&&step!=="confirm"&&step!=="type")h+='<div class="chips mb-10b">'+chosen.filter(([n])=>n<ui.finStep).map(([n,label])=>'<button type="button" class="chip" onclick="ui.finFromConfirm=true;finGoStep('+n+')">'+esc(label)+'</button>').join("")+"</div>";

 if(step==="type"){
  h+='<section class="finsec"><div class="finsec-head">種類を選んでください</div>'
   +'<div class="segment fin-type">'+[["income","収入"],["expense","支出"],["transfer","振替"]]
    .map(([id,name])=>'<button type="button" class="segment-btn'+(f.type===id?" on":"")+'" onclick="setFinType(\''+id+"')\">"+name+"</button>").join("")+"</div>"
   +'<button type="button" class="btn full u-mt14"  onclick="ui.finFormOpen=false;ui.finToolsOpen=true;render();window.scrollTo(0,0)">レシート・チャージ</button></section>';
 }else if(step==="cat"){
  const rentCatsHidden=["家賃","管理費"].every(n=>{const c=data.expenseCats.find(x=>x.name===n);return !c||c.archived});
  const cats=sortByUsage((f.type==="income"?data.incomeCats:data.expenseCats).filter(c=>!c.archived),f.type==="income"?"incomeCats":"expenseCats")
   .concat(f.type==="expense"&&!rentCatsHidden?[{id:"__rent",name:"家賃・管理費（一括）",icon:"🏠",color:"#d3ae4e"}]:[]);
  h+='<section class="finsec"><div class="finsec-head">カテゴリを選んでください</div>'
   +(()=>{const head=cats.slice(0,6),rest=cats.slice(6);
     const selInRest=rest.some(c=>c.id===f.categoryId);
     return chips(head,f.categoryId,"pickFinCat","fin-cats")
      +(rest.length?'<details class="acc u-mt8" '+(selInRest?" open":"")+'><summary>他のカテゴリ</summary><div class="inner">'
        +chips(rest,f.categoryId,"pickFinCat","fin-cats")+'</div></details>':"")})()+"</section>";
 }else if(step==="dest"){
  h+='<section class="finsec"><div class="finsec-head">振替先を選んでください</div>'
   +TRANSFER_DEST_IDS.filter(id=>{const a=byId(data.accounts,id);return a&&!a.archived}).map(id=>{
     const src=TRANSFER_SOURCE[id];
     return '<button type="button" class="row fin-account-row'+(f.toAccountId===id?" on":"")+'" onclick="pickFinToAccount(\''+id+'\')">'
      +'<span class="grow u-tal" ><b>'+esc(accName(id))+'</b><br><small>'+esc(accName(src))+'残高 '+yen(balanceOf(src))+' から</small></span>'
      +'<b>'+yen(balanceOf(id))+'</b></button>';
    }).join("")+"</section>";
 }else if(step==="account"){
  h+='<section class="finsec"><div class="finsec-head">'+(f.type==="income"?"入金先":"支払い口座")+'を選んでください</div>'
   +finAccountIds(f).map(id=>'<button type="button" class="row fin-account-row'+(f.accountId===id?" on":"")+'" onclick="pickFinAccount(\''+id+'\')">'
     +'<span class="grow u-tal" ><b>'+esc(accName(id))+'</b></span>'
     +'<b>'+(id==="credit"?"あと払い":yen(balanceOf(id)))+'</b></button>').join("")+"</section>";
 }else if(step==="amount"){
  const isRent=f.type==="expense"&&f.categoryId==="__rent";
  h+='<section class="finsec"><div class="finsec-head fin-amount-head"><span class="finsec-title">金額（円）</span>'+'</div>';
  if(!isRent&&!f.id){
   const prev=alive(data.transactions).filter(t=>t.type===f.type&&t.categoryId===f.categoryId&&t.amount>0)
    .sort((a,b)=>b.date.localeCompare(a.date))[0];
   if(prev)h+='<button type="button" class="chip mb-8b" onclick="setFinPrevAmount('+prev.amount+')">前回と同じ '+yen(prev.amount)+'</button>';
  }
  if(isRent){
   h+='<div class="grid2"><label class="field"><span>家賃（円）</span><input type="text" inputmode="numeric" id="ff-rent" value="'+esc(fmtAmt(f.rent))+'" oninput="ui.finForm.rent=fmtMoney(this);updateFinBar()"></label>'
    +'<label class="field"><span>管理費（円）</span><input type="text" inputmode="numeric" id="ff-kanri" value="'+esc(fmtAmt(f.kanri))+'" oninput="ui.finForm.kanri=fmtMoney(this);updateFinBar()"></label></div>';
  }else{
   h+='<input type="text" inputmode="numeric" id="ff-amount" aria-label="金額" value="'+esc(fmtAmt(f.amount))+'" placeholder="金額" oninput="ui.finForm.amount=fmtMoney(this);updateFinBar()">';
   h+=numPadHTML("ff-amount",{money:true,label:"テンキー",tenkey:true});
  }
  
  h+="</section>";
  h+='<div class="formactions"><button type="button" class="btn primary full" id="fin-next-amount" onclick="finNextFromAmount()">次へ</button></div>';
 }else if(step==="confirm"){ui.finFromConfirm=true;
  const amt=f.categoryId==="__rent"?(Number(f.rent)||0)+(Number(f.kanri)||0):Number(f.amount)||0;
  const rows=[[0,"種類",typeName]];
  if(f.type==="transfer")rows.push([1,"振替",accName(TRANSFER_SOURCE[f.toAccountId]||f.accountId)+" → "+accName(f.toAccountId)]);
  else rows.push([1,"カテゴリ",catName]);
  rows.push([steps.length-2,"金額",yen(amt)]);
  if(f.type==="transfer")rows.push([1,"振替元",accName(TRANSFER_SOURCE[f.toAccountId]||f.accountId)]);
  else rows.push([2,f.type==="income"?"入金先":"支払い口座",accName(f.accountId)]);
  h+='<section class="finsec"><div class="finsec-head">この内容でいいですか</div>'
   +'<div class="fin-confirm-grid">'+rows.map(([n,label,value])=>'<div class="fin-confirm-row"><span class="fc-label">'+label+'</span><span class="fc-value">'+esc(value)+'</span></div>').join("")+"</div>"
   +"</section>";
  h+='<details class="acc u-mt10" '+((f.memo||f.date!==today())?" open":"")+'><summary>日付・メモを変える</summary><div class="inner"><div class="fin-datememo">'
   +'<label class="field"><span>日付</span><input type="date" id="ff-date" value="'+esc(f.date)+'"></label>'
   +datalistHTML("fin-memo-list",memoSuggestions())
   +'<label class="field"><span>メモ（任意）</span><input type="text" id="ff-memo" list="fin-memo-list" value="'+esc(f.memo)+'"></label></div></div></details>';
  const dup=!f.id&&alive(data.transactions).some(t=>t.date===f.date&&t.type===f.type&&t.amount===amt&&t.categoryId===f.categoryId&&t.accountId===transferSourceId(f.accountId,f.toAccountId)&&(t.toAccountId||"")===(f.type==="transfer"?f.toAccountId:""));
  if(dup)h+='<p class="neg strong-top">同じ内容の記録があります。今回の取引を追加しますか？</p>';
  h+=balanceFixHTML("fin",f.type==="transfer"?transferSourceId(f.accountId,f.toAccountId):f.accountId,f.type==="income"?0:finAmountOf(f),f.id||"","pickFinAccount",{paypayTopup:f.type==="expense"});
  const finShort=f.type!=="income"&&shortageOf(f.type==="transfer"?transferSourceId(f.accountId,f.toAccountId):f.accountId,finAmountOf(f),f.id||"");
  /* 残高不足中は警告パネルだけを表示し、背後の登録操作を押せないようにする */
  if(!finShort)h+='<div class="formactions"><button type="button" class="btn primary full" onclick="saveFin()">'+(f.id?"保存する":"登録して終わる")+"</button>"
   +(f.id?"":'<button type="button" class="btn" onclick="saveFin(true)">続けて入力</button>')
   +(f.id?'<button type="button" class="btn sub full mt-18" onclick="deleteFin()">削除</button>':"")+"</div>";
  /* v10.28.200: 残高不足の記録でも消せるよう、編集中は「削除」だけ出す（保存は従来どおり止める） */
  else if(f.id)h+='<div class="formactions"><button type="button" class="btn sub full mt-6" onclick="deleteFin()">この記録を削除</button></div>';
 }
 /* 戻るは左上に1つだけ */
 return h+"</div>";
}
function shiftMonth(ym,n){const[y,m]=ym.split("-").map(Number);return dstr(new Date(y,m-1+n,1)).slice(0,7)}
function moveFinMonth(n){const[y,m]=ui.finMonth.split("-").map(Number);ui.finMonth=dstr(new Date(y,m-1+n,1)).slice(0,7);ui.finTxMoreOpen=false;render()}
function syncFinForm(){const f=ui.finForm;if(!f)return;
 if($("ff-amount"))f.amount=$("ff-amount").value.replace(/,/g,"");
 if($("ff-rent"))f.rent=$("ff-rent").value.replace(/,/g,"");
 if($("ff-kanri"))f.kanri=$("ff-kanri").value.replace(/,/g,"");
 if($("ff-date"))f.date=$("ff-date").value;
 if($("ff-memo"))f.memo=$("ff-memo").value;}
function setFinType(type){ensureFinForm();syncFinForm();const was=ui.finForm.type;ui.finForm.type=type;
 if(was!==type){
  /* 種類を変えたらカテゴリは未選択に戻す。新規では口座・振替先も未選択にする */
  ui.finForm.categoryId="";
  if(!ui.finForm.id){ui.finForm.accountId="";ui.finForm.toAccountId=""}
 }
 ui.finStep=1;render()}
function pickFinCat(id){
 syncFinForm();const f=ui.finForm;f.categoryId=id;
 const ids=finAccountIds(f);
 if(!ids.includes(f.accountId))f.accountId=ids.length===1?ids[0]:"";
 /* 口座が1つに決まる、または確認から直した場合は次へ進む */
 if(ids.length===1)ui.finStep=ui.finFromConfirm?finSteps(f).length-1:3;
 else ui.finStep=2;
 render();
}
function pickFinAccount(id){
 syncFinForm();const f=ui.finForm;
 f.accountId=f.type==="transfer"?transferSourceId(id,f.toAccountId):id;
 ui.finStep=ui.finFromConfirm?finSteps(f).length-1:3;
 render();
}
function pickFinToAccount(id){
 syncFinForm();const f=ui.finForm;f.toAccountId=id;
 if(TRANSFER_SOURCE[id])f.accountId=TRANSFER_SOURCE[id];
 ui.finStep=ui.finFromConfirm?finSteps(f).length-1:2;
 render();
}
/* v10.8.4: 登録時に足りないものを具体的に知らせる。
   支出は品名（カテゴリ）・値段（金額）・支払い方法（支払い口座）がそろって初めて登録できる。
   メモは任意のまま。編集時はアーカイブ済みのカテゴリ・口座でも既存の選択をそのまま使える。 */
function finMissingItems(f){
 const missing=[],amount=finAmountOf(f);
 if(!f.type){
  missing.push("種類（収入・支出・振替）を選んでください");
 }else if(f.type==="expense"){
  const catOk=f.categoryId==="__rent"
   ?(data.expenseCats.some(c=>c.name==="家賃"&&!c.archived)&&data.expenseCats.some(c=>c.name==="管理費"&&!c.archived))
   :!!data.expenseCats.find(c=>c.id===f.categoryId&&!c.archived);
  if(!catOk)missing.push("品名（カテゴリ）を選んでください");
  if(!(amount>0))missing.push(f.categoryId==="__rent"?"値段（家賃・管理費の金額）を入力してください":"値段（金額）を入力してください");
  if(!data.accounts.find(a=>a.id===f.accountId&&!a.archived))missing.push("支払い方法（支払い口座）を選んでください");
 }else if(f.type==="income"){
  if(!data.incomeCats.find(c=>c.id===f.categoryId&&!c.archived))missing.push("カテゴリを選んでください");
  if(!(amount>0))missing.push("金額を入力してください");
  if(!data.accounts.find(a=>a.id===f.accountId&&!a.archived))missing.push("入金先を選んでください");
 }else if(f.type==="transfer"){
  if(!(amount>0))missing.push("金額を入力してください");
  if(!data.accounts.find(a=>a.id===f.toAccountId&&!a.archived))missing.push("振替先を選んでください");
  if(!data.accounts.find(a=>a.id===f.accountId&&!a.archived))missing.push("振替元を選んでください");
 }
 if(!isValidDateString(f.date))missing.push("日付を選んでください");
 return missing;
}
function saveFin(continueInput){
 ensureFinForm();syncFinForm();const f=ui.finForm;
 const missing=finMissingItems(f);
 if(missing.length){
  warnToast((f.id?"保存":"登録")+"できません。足りないものがあります。\n"
   +missing.map(m=>"・"+m).join("\n")
   +"\n入力・選択してから、もう一度「"+(f.id?"保存する":"登録する")+"」を押してください。");
  return;
 }
 let rec;
 if(f.type==="expense"&&f.categoryId==="__rent"){
  const rent=parseMoneyInput(f.rent),kanri=parseMoneyInput(f.kanri);
  if(rent+kanri<=0){toast("家賃・管理費を入力してください");return}
  const rentCat=data.expenseCats.find(c=>c.name==="家賃"),kanriCat=data.expenseCats.find(c=>c.name==="管理費");
  const split=[];if(rent>0)split.push({categoryId:rentCat.id,amount:rent});if(kanri>0)split.push({categoryId:kanriCat.id,amount:kanri});
  rec={type:"expense",date:f.date,amount:rent+kanri,categoryId:rentCat.id,accountId:f.accountId,toAccountId:"",memo:f.memo||"家賃・管理費一括引き落とし",split};
 }else{
  const amount=parseMoneyInput(f.amount);
  if(!validAmount(amount)){toast("金額は1円以上の整数で入力してください");return}
  if(f.type==="transfer"&&f.accountId&&f.accountId===f.toAccountId){toast("振替元と振替先が同じです。別の口座を選んでください。登録を中止しました。");return}
  const sourceId=f.type==="transfer"?transferSourceId(f.accountId,f.toAccountId):f.accountId;
  if(f.type==="transfer"&&sourceId===f.toAccountId){toast("振替元と振替先が同じです。別の口座を選んでください。登録を中止しました。");return}
  rec={type:f.type,date:f.date,amount,categoryId:f.type==="transfer"?"":f.categoryId,accountId:sourceId,toAccountId:f.type==="transfer"?f.toAccountId:"",memo:f.memo,split:null};
 }
 if(!f.id&&!ui.finDupOk){
  const dup=(data.transactions||[]).find(t=>t&&!t.deletedAt&&t.id!==(rec.id||"")&&t.date===rec.date&&t.type===rec.type&&t.amount===rec.amount&&t.categoryId===rec.categoryId&&t.accountId===rec.accountId&&(t.toAccountId||"")===(rec.toAccountId||"")&&(t.memo||"")===(rec.memo||""));
  if(dup){
   const label=r=>dateLabel(r.date)+"\n"+yen(r.amount)+"\n"+accName(r.accountId)+(r.toAccountId?" → "+accName(r.toAccountId):"")+(r.memo?"\n"+r.memo:"");
   
   showDupCheck("同じ内容の記録があります。今回の取引を追加しますか？",label(rec),label(dup),
    ()=>{ui.finForm.id=dup.id;ui.finDupOk=true;saveFin(continueInput);ui.finDupOk=false},
    ()=>{ui.finForm.id="";ui.finDupOk=true;saveFin(continueInput);ui.finDupOk=false},
    {add:"今回も追加",overwrite:"既存記録を修正"});
   return;
  }
 }
 let topupRec=null;
 if(ui.paypayTopupCtx==="fin"&&rec.type==="expense"&&rec.accountId==="paypay"){
  const t=preparePaypayTopup("fin",rec.amount,f.id||"",rec.date);if(!t)return;topupRec=t.rec;
 }
 if(!topupRec&&!validateTxBalance(rec,f.id||"",{ctx:"fin"}))return;
 if(topupRec)data.transactions.push({id:uid(),...topupRec,deletedAt:null});
 if(f.id)Object.assign(byId(data.transactions,f.id),rec);
 else data.transactions.push({id:uid(),...rec,deletedAt:null});
 if(rec.split)for(const sp of rec.split)bumpUsage("expenseCats",sp.categoryId);
 else if(rec.categoryId)bumpUsage(rec.type==="income"?"incomeCats":"expenseCats",rec.categoryId);
 bumpUsage("accounts",rec.accountId);
 clearDraft("fin");
 const wasEdit=!!f.id;
 if(continueInput&&!wasEdit){
  ui.finForm={id:"",type:f.type,date:f.date,amount:"",categoryId:"",accountId:f.accountId,toAccountId:"",memo:"",rent:"",kanri:""};
  ui.finFromConfirm=false;ui.finStep=1;
  ui.finFormOpen=true;
 }else{ui.finForm=null;ui.finFormOpen=false}
 
 
 
 
 
 if(topupRec){const rc=byId(data.expenseCats,rec.categoryId);}
 
 
 
 {const c=byId(rec.type==="income"?data.incomeCats:data.expenseCats,rec.categoryId);}
 save();celebrate(continueInput&&!wasEdit?"お金に記録しました。続けて入力できます":"お金に記録しました");render();
}
function editFin(id){
 const t=byId(data.transactions,id);if(!t)return;
 ui.finForm={id:t.id,type:t.type,date:t.date,amount:t.amount,categoryId:t.split?"__rent":t.categoryId,accountId:t.accountId,toAccountId:t.toAccountId||"paypay",memo:t.memo||"",
  rent:t.split?(t.split.find(s=>(byId(data.expenseCats,s.categoryId)||{}).name==="家賃")||{}).amount||"":"",
  kanri:t.split?(t.split.find(s=>(byId(data.expenseCats,s.categoryId)||{}).name==="管理費")||{}).amount||"":""};
 draftSnapSet("fin",ui.finForm);const _dr=draftForEdit("fin",id);if(_dr){ui.finForm=_dr;ui._draftRestored="fin"}
 ui.finFromConfirm=false;ui.finStep=finSteps(ui.finForm).length-1;ui.finFormOpen=true;const jump=tab!=="finance";tab="finance";render();if(jump)window.scrollTo(0,0);
}
function deleteFin(){const t=ui.finForm&&byId(data.transactions,ui.finForm.id);if(!t)return;if(!confirmDelete(txDeleteLabel(t),"金額・カテゴリ・口座の記録が消えます",undefined,()=>deleteFin()))return;t.deletedAt=new Date().toISOString();ui.finForm=null;ui.finFormOpen=false;save();render();undoDeleteToast([{coll:"transactions",id:t.id}])}
function quickCharge(){
 openTextPrompt({title:"PayPayチャージ",submitLabel:"記録する",fields:[{id:"amount",label:"いくらチャージしましたか？（円）銀行口座 → PayPay の振替として記録します",type:"text",inputmode:"decimal",placeholder:"例：3000"}]},vals=>{
  if(!vals)return;
  const amount=Math.round(parseAmt(vals.amount));if(!amount||amount<=0){warnToast("金額を確認してください");render();return}
  const rec={type:"transfer",date:today(),amount,categoryId:"",accountId:"bank",toAccountId:"paypay",memo:"PayPay手動チャージ",split:null};
  if(!validateTxBalance(rec)){render();return}
  data.transactions.push({id:uid(),...rec,deletedAt:null});
  save();celebrate("チャージを記録しました");render();
 });
}
function quickFriend(dir){
 openTextPrompt({title:dir>0?"PayPay受け取り":"PayPay送金",submitLabel:"記録する",fields:[
  {id:"name",label:dir>0?"誰から受け取りましたか？（任意）":"誰に送りましたか？（任意）"},
  {id:"amount",label:"いくらですか？（円）",type:"text",inputmode:"decimal",placeholder:"例：1000"}]},vals=>{
  if(!vals){render();return}
  const name=(vals.name||"").trim();
  const amount=Math.round(parseAmt(vals.amount));
  if(!amount||amount<=0){warnToast("金額を確認してください");render();return}
  if(dir<0&&balanceOf("paypay")<amount){
   const shortage=amount-balanceOf("paypay");
   if(balanceOf("bank")<shortage){toast("PayPay残高が足りません。先にチャージしてください。");render();return}
   const msg="PayPay残高が"+yen(shortage)+"足りません。\n銀行口座から"+yen(shortage)+"チャージして送りますか？";
   if(!cfm(msg,()=>quickFriendFinish(dir,name,amount,shortage))){render();return}
   quickFriendFinish(dir,name,amount,shortage);return;
  }
  quickFriendFinish(dir,name,amount,0);
 });
}
function quickFriendFinish(dir,name,amount,shortage){
 const cat=dir>0?(data.incomeCats.find(c=>c.name==="その他")||data.incomeCats[0]):(data.expenseCats.find(c=>c.name==="その他")||data.expenseCats[0]);
 const rec={type:dir>0?"income":"expense",date:today(),amount,categoryId:cat.id,accountId:"paypay",toAccountId:"",memo:(dir>0?"友達からPayPay送金":"友達へPayPay送金")+(name?"（"+name+"）":""),split:null};
 if(shortage>0){
  data.transactions.push({id:uid(),type:"transfer",date:today(),amount:shortage,categoryId:"",accountId:"bank",toAccountId:"paypay",memo:"PayPay不足分チャージ",split:null,deletedAt:null});
 }
 if(!validateTxBalance(rec)){if(shortage>0)data.transactions.pop();render();return}
 data.transactions.push({id:uid(),...rec,deletedAt:null});
 save();toast("記録しました");render();
}
function saveFoodBudget(){
 const v=Math.round(parseAmt(($("fin-budget-food")||$("budget-food"))?.value));
 data.budgetFood=v>0?v:0;save();toast(data.budgetFood?"食費予算を保存しました":"食費予算をなしにしました");render();
}
function paypaySectionHTML(){
 return '<details class="acc"><summary>PayPayチャージ・送金'+helpBtn("charge--paypay")+'</summary><div class="inner">'+helpBox("charge--paypay")
  +'<p class="muted">現在の残高：<b>'+yen(balanceOf("paypay"))+'</b></p>'
  +'<div class="btns"><button class="btn" onclick="quickFriend(-1)">友達に送る</button>'
  +'<button class="btn" onclick="quickFriend(1)">友達から受け取った</button></div>'
  +'<button class="btn primary full u-mt8"  onclick="quickCharge()">チャージする</button></div></details>';
}
/* ---------- 買い物リスト ---------- */
function ensureShop(){
 if(!data.shoppingCart||typeof data.shoppingCart!=="object")data.shoppingCart={items:[],accountId:"paypay",store:""};
 if(!Array.isArray(data.shoppingCart.items))data.shoppingCart.items=[];
 if(typeof data.shoppingCart.store!=="string")data.shoppingCart.store="";
 if(!byId(data.accounts,data.shoppingCart.accountId)||data.shoppingCart.accountId==="bank")data.shoppingCart.accountId="paypay";
 if(!ui.shopForm)ui.shopForm={store:data.shoppingCart.store||((data.shoppingCart.items[0]||{}).store||""),name:"",amount:"",categoryId:"",editIdx:-1};
 if(!Array.isArray(ui.shopDraft)||!ui.shopDraft.length)ui.shopDraft=[{name:"",qty:1,amount:""}];
 if(!ui.shopStep||ui.shopStep<1||ui.shopStep>4)ui.shopStep=1;
 return data.shoppingCart;
}
function shopTotals(){
 const cart=ensureShop();let total=0;const byCat={};
 for(const i of cart.items){total+=Number(i.amount)||0;byCat[i.categoryId]=(byCat[i.categoryId]||0)+(Number(i.amount)||0)}
 return{total,byCat};
}
function shopDraftRowTotal(i){const a=Math.round(Number(String(i.amount??"").replace(/,/g,"")));return a>0?a*Math.min(5,Math.max(1,Number(i.qty)||1)):0}
function shopDraftTotal(){if(!Array.isArray(ui.shopDraft))return 0;return ui.shopDraft.reduce((sum,i)=>sum+shopDraftRowTotal(i),0)}
function syncShopForm(){
 if(!ui.shopForm)return;
 if($("shop-store")&&($("shop-store").value.trim()||ui.shopStoreOther))ui.shopForm.store=$("shop-store").value;
 if(Array.isArray(ui.shopDraft))ui.shopDraft.forEach((row,idx)=>{
  if($("shop-draft-name-"+idx))row.name=$("shop-draft-name-"+idx).value;
  if($("shop-draft-amount-"+idx))row.amount=$("shop-draft-amount-"+idx).value.replace(/,/g,"");
 });
 if(data.shoppingCart)data.shoppingCart.store=ui.shopForm.store||"";
}
function resetShopWizard(){ui.shopForm=null;ui.shopDraft=[{name:"",qty:1,amount:""}];ui.shopStep=1;ui.shopStoreOther=false}
const SHOP_STORES=["コンビニ","業務スーパー","エコス","スーパー","ドラッグストア","100円ショップ","その他"];
/* 旧フォーム互換（他経路から呼ばれても壊れない） */
function clearShop(){
 ensureShop();if(!data.shoppingCart.items.length)return;
 if(!cfm("買い物カートの品目 "+data.shoppingCart.items.length+"件を空にしますか？お金には記録されません。",()=>clearShop()))return;
 data.shoppingCart.items=[];data.shoppingCart.store="";resetShopWizard();save();render();
}
function confirmShop(extraItems){
 const cart=ensureShop();
 const allItems=cart.items.concat(extraItems||[]);
 if(!allItems.length){toast("品目を追加してください");return false}
 const groups={};
 for(const i of allItems)(groups[i.categoryId]=groups[i.categoryId]||[]).push(i);
 const recs=[];
 for(const categoryId in groups){
  const items=groups[categoryId];
  const amount=items.reduce((s,i)=>s+i.amount,0);
  const names=items.map(i=>((i.store||"")+" "+(i.name||"")).trim()).filter(Boolean);
  recs.push({type:"expense",date:today(),amount,categoryId,accountId:cart.accountId,toAccountId:"",
   memo:names.length?names.join("、"):"買い物カート",split:null});
 }
 let topupRec=null;
 if(ui.paypayTopupCtx==="shop"&&cart.accountId==="paypay"){
  const total=recs.reduce((sum,r)=>sum+r.amount,0);
  const t=preparePaypayTopup("shop",total,"",today());if(!t)return false;topupRec=t.rec;
 }
 if(!topupRec&&!validateTxBalance(recs,"",{ctx:"shop"}))return false;
 if(topupRec)data.transactions.push({id:uid(),...topupRec,deletedAt:null});
 for(const rec of recs)data.transactions.push({id:uid(),...rec,deletedAt:null});
 cart.items=[];cart.store="";resetShopWizard();
 if(!save()){render();return false}
 celebrate("買い物をお金に記録しました");render();return true;
}

/* ---------- v4.0.0: 今日の進み具合・いつもの記録・文字サイズ ---------- */
function applyFontScale(){
 try{
  const v=normalizeFontScale(data.display&&data.display.fontScale);
  document.documentElement.dataset.font=v==="large"?"large":"normal";
  document.documentElement.dataset.fontLevel=v;
 }catch(e){}
}
function setFontScale(v){
 if(!data.display||typeof data.display!=="object")data.display={};
 data.display.fontScale=normalizeFontScale(v);
 save();applyFontScale();toast("文字を「"+fontScaleLabel(data.display.fontScale)+"」にしました");render();
}
function focusWeight(){
 ui.homeOpen="weight";if(tab!=="home")tab="home";render();
 const el=$("weight-input");
 if(el){el.scrollIntoView({behavior:"smooth",block:"center"});setTimeout(()=>el.focus(),350)}
}

/* v937 audit3残り移動: CSV・画像照合（audit3.jsから無変更で移動） */
const csvTestFiles={bank:null,paypay:null};
function csvTestParse(text){
 const rows=[];let row=[],cell="",quoted=false;
 for(let i=0;i<text.length;i++){const c=text[i],n=text[i+1];
  if(c==='"'&&quoted&&n==='"'){cell+='"';i++;continue}
  if(c==='"'){quoted=!quoted;continue}
  if(c===','&&!quoted){row.push(cell);cell="";continue}
  if((c==='\n'||c==='\r')&&!quoted){if(c==='\r'&&n==='\n')i++;row.push(cell);if(row.some(v=>v!=='')){rows.push(row)}row=[];cell="";continue}
  cell+=c;
 }
 if(cell!==''||row.length){row.push(cell);if(row.some(v=>v!==''))rows.push(row)}
 if(!rows.length)return [];
 const heads=rows.shift().map(x=>String(x).replace(/^\uFEFF/,"").trim());
 return rows.map(a=>Object.fromEntries(heads.map((h,i)=>[h,String(a[i]??"").trim()])));
}
function csvTestNum(v){const n=Number(String(v??"").replace(/[,\s円]/g,""));return Number.isFinite(n)?Math.round(n):0}
function csvTestRead(input,type){const f=input&&input.files&&input.files[0];if(!f)return;f.text().then(text=>{const rows=csvTestParse(text);if(!rows.length){warnToast("CSVを読み込めませんでした");return}csvTestFiles[type]={name:f.name,rows};csvTestFiles.result=null;toast((type==="bank"?"銀行":"PayPay")+"CSVを読み込みました（MY LIFEには登録していません）");render()}).catch(()=>warnToast("CSVの読み込みに失敗しました"))}
function clearCsvTest(type){csvTestFiles[type]=null;csvTestFiles.result=null;toast("読み込んだCSVを画面から消しました");render()}
function clearImageAudit(type){imageAudit[type]=null;imageAudit.candidates=[];imageAudit.busy=false;imageAudit.status="";toast("読み込んだ画像を画面から消しました");render()}
function csvTestSummary(type){const pack=csvTestFiles[type];if(!pack)return "";const rows=pack.rows;const dateKey=type==="bank"?"日付":"取引日";const dates=rows.map(r=>r[dateKey]).filter(Boolean).sort();const out=rows.reduce((s,r)=>s+csvTestNum(r["出金金額"]),0);const inc=rows.reduce((s,r)=>s+csvTestNum(r["入金金額"]),0);const dup=rows.length-new Set(rows.map(r=>JSON.stringify(r))).size;let extra="";
 if(type==="bank"&&rows.every(r=>r["残高"]!==undefined)){let bad=0;for(let i=0;i<rows.length-1;i++){const cur=csvTestNum(rows[i]["残高"]),older=csvTestNum(rows[i+1]["残高"]);if(cur!==older+csvTestNum(rows[i]["入金金額"])-csvTestNum(rows[i]["出金金額"]))bad++}extra="／残高連続性："+(bad?bad+"件不一致":"一致")}
 if(type==="paypay"){const charge=rows.filter(r=>r["取引内容"]==="チャージ").reduce((s,r)=>s+csvTestNum(r["入金金額"]),0);const send=rows.filter(r=>r["取引内容"]==="送った金額").reduce((s,r)=>s+csvTestNum(r["出金金額"]),0);extra="／チャージ "+yen(charge)+"／送金 "+yen(send)}
 return '<div class="csvtest-result"><b>'+esc(pack.name)+'</b><br>'+rows.length+'件／期間 '+esc(dates[dates.length-1]||"不明")+'〜'+esc(dates[0]||"不明")+'<br>入金 '+yen(inc)+'／出金 '+yen(out)+'／差引 '+yen(inc-out)+'<br>重複候補 '+dup+'件'+extra+'</div>'}
function csvTestHTML(){let h='<details class="acc"><summary>CSV照合テスト（本番データには登録しない）</summary><div class="inner">';h+='<p class="muted">銀行CSVとPayPay CSVを読み込み、件数・入出金・重複候補・残高の連続性を確認します。読み込んだ内容はMY LIFEの口座・IndexedDB・バックアップには保存しません。</p>';
 h+='<label class="field"><span>銀行CSV</span><input type="file" accept=".csv,text/csv" onchange="csvTestRead(this,\'bank\')"></label><label class="field"><span>PayPay CSV</span><input type="file" accept=".csv,text/csv" onchange="csvTestRead(this,\'paypay\')"></label>';
 if(csvTestFiles.bank)h+=csvTestSummary("bank")+'<button type="button" class="btn full" onclick="clearCsvTest(\'bank\')">銀行CSVを消す</button>';if(csvTestFiles.paypay)h+=csvTestSummary("paypay")+'<button type="button" class="btn full" onclick="clearCsvTest(\'paypay\')">PayPay CSVを消す</button>';
 if(csvTestFiles.bank&&csvTestFiles.paypay)h+='<p class="muted">この結果は照合の参考値です。銀行のPayPay振替とPayPayのチャージを、金額・日付だけで自動結合しません。</p>';
 return h+'</div></details>'}
const imageAudit={bank:null,paypay:null,candidates:[],busy:false,status:""};
function imageAuditLoad(input,type){const f=input&&input.files&&input.files[0];if(!f)return;const reader=new FileReader();reader.onload=()=>{imageAudit[type]={name:f.name,url:reader.result};imageAudit.candidates=[];imageAudit.status="画像を受け取りました。認識準備中です。";render()};reader.readAsDataURL(f)}
async function imageAuditEnsureOCR(){if(window.Tesseract)return;if(navigator.onLine===false)throw new Error("オフラインのためOCRエンジンを読み込めません");for(const src of ["https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js","https://unpkg.com/tesseract.js@5/dist/tesseract.min.js"]){try{await new Promise((resolve,reject)=>{const sc=document.createElement("script");sc.src=src;const t=setTimeout(()=>reject(new Error("timeout")),15000);sc.onload=()=>{clearTimeout(t);window.Tesseract?resolve():reject(new Error("no-engine"))};sc.onerror=()=>{clearTimeout(t);reject(new Error("load"))};document.head.appendChild(sc)});return}catch(e){}}throw new Error("OCRエンジンを読み込めませんでした。通信を確認してください")} /* v870 */
function imageAuditRun(type){const pack=imageAudit[type];if(!pack||imageAudit.busy)return;imageAudit.busy=true;imageAudit.status="画像を認識しています。少しお待ちください。";render();imageAuditEnsureOCR().then(()=>Tesseract.recognize(pack.url,"jpn+eng",{logger:m=>{if(m.status)imageAudit.status=m.status+(m.progress?" "+Math.round(m.progress*100)+"%":"")}})).then(({data})=>{const lines=String(data.text||"").split(/\n/).map(x=>x.trim()).filter(Boolean);const out=[];for(const line of lines){const dm=line.match(/(20\d{2}[\/\-.年]\d{1,2}[\/\-.月]\d{1,2}|\d{1,2}[\/\-.月]\d{1,2})/);const am=[...line.matchAll(/[¥￥]?\s*([0-9０-９][0-9０-９,，]*)\s*円?/g)];if(!dm||!am.length)continue;let ds=dm[1].replace(/[年月]/g,"/").replace(/日/g,"").replace(/\./g,"/");if(/^\d{1,2}[\/\-]/.test(ds))ds=new Date().getFullYear()+"/"+ds;ds=ds.replace(/-/g,"/").replace(/\//g,"-");const amount=Number(am[am.length-1][1].replace(/[０-９]/g,c=>String.fromCharCode(c.charCodeAt(0)-65248)).replace(/[，,]/g,""));if(!amount)continue;const lower=line.toLowerCase();const kind=type==="paypay"&&(lower.includes("受け取")||lower.includes("入金"))?"income":type==="bank"&&(lower.includes("paypay")||lower.includes("フリカエ"))?"transfer":"expense";out.push({date:ds,amount,kind,memo:line,source:type})}imageAudit.candidates=out;imageAudit.busy=false;imageAudit.status="画像を確認しました。候補を確認してください。";render()}).catch(e=>{imageAudit.busy=false;imageAudit.status="認識できませんでした。画像を確認するか手入力してください。";render()})}
function isDuplicateTx(rec){return alive(data.transactions).some(t=>t.date===rec.date&&Number(t.amount)===Number(rec.amount)&&t.accountId===rec.accountId&&t.type===rec.type)}
function imageAuditAdd(i){const c=imageAudit.candidates[i];if(!c)return;const date=document.getElementById("ia-date-"+i)?.value||c.date;const amount=parseAmt(document.getElementById("ia-amt-"+i)?.value||c.amount);const kind=document.getElementById("ia-kind-"+i)?.value||c.kind;const source=c.source;if(!amount||amount<0){warnToast("金額を確認してください");return}const sourceId=source==="bank"?"bank":"paypay";let rec;if(kind==="transfer"){rec={type:"transfer",date,amount,categoryId:"",accountId:source==="bank"?"bank":"paypay",toAccountId:source==="bank"?"paypay":"bank",memo:c.memo||"画像確認による振替",split:null,deletedAt:null}}else{rec={type:kind,date,amount,categoryId:kind==="income"?(data.incomeCats[0]?.id||""):(data.expenseCats[0]?.id||""),accountId:source==="bank"?"bank":"paypay",toAccountId:"",memo:c.memo||"画像確認による取引",split:null,deletedAt:null}};if(!validateTxBalance(rec,"",{ctx:"image"}))return;const exists=isDuplicateTx(rec);if(exists){warnToast("同じ日付・金額・口座・種別の取引が既にあります。二重登録を防止しました。");return}data.transactions.push({id:uid(),...rec});save();imageAudit.candidates.splice(i,1);imageAudit.status="MY LIFEへ反映しました。";toast("画像確認の取引を登録しました");render()}
function imageAuditHTML(){let h='<details class="acc"><summary>画像で確認（CSV不要・MY LIFE内照合）</summary><div class="inner"><p class="muted">銀行・PayPayのスクリーンショットを選び、MY LIFEにない取引だけ候補表示します。画像は一時利用で保存せず、登録前に必ず確認します。</p>';h+='<label class="field"><span>銀行のスクリーンショット</span><input type="file" accept="image/*" onchange="imageAuditLoad(this,\'bank\')"></label>';h+=imageAudit.bank?'<img class="image-audit-preview" src="'+imageAudit.bank.url+'" alt="銀行画像プレビュー"><button type="button" class="btn full" onclick="clearImageAudit(\'bank\')">銀行画像を消す</button>':'';h+='<label class="field"><span>PayPayのスクリーンショット</span><input type="file" accept="image/*" onchange="imageAuditLoad(this,\'paypay\')"></label>';h+=imageAudit.paypay?'<img class="image-audit-preview" src="'+imageAudit.paypay.url+'" alt="PayPay画像プレビュー"><button type="button" class="btn full" onclick="clearImageAudit(\'paypay\')">PayPay画像を消す</button>':'';if(imageAudit.bank)h+='<button class="btn full" onclick="imageAuditRun(\'bank\')">銀行画像を認識</button>';if(imageAudit.paypay)h+='<button class="btn full" onclick="imageAuditRun(\'paypay\')">PayPay画像を認識</button>';if(imageAudit.status)h+='<p class="csvtest-result">'+esc(imageAudit.status)+'</p>';if(imageAudit.candidates.length){h+='<p class="muted">認識候補 '+imageAudit.candidates.length+'件。内容を確認してから登録してください。</p>';h+=imageAudit.candidates.map((c,i)=>'<div class="csvtest-result"><label class="field"><span>日付</span><input type="date" id="ia-date-'+i+'" value="'+esc(c.date)+'"></label><label class="field"><span>金額</span><input type="number" id="ia-amt-'+i+'" value="'+c.amount+'"></label><label class="field"><span>種別</span><select id="ia-kind-'+i+'"><option value="expense"'+(c.kind==="expense"?" selected":"")+'>支出</option><option value="income"'+(c.kind==="income"?" selected":"")+'>収入</option><option value="transfer"'+(c.kind==="transfer"?" selected":"")+'>振替</option></select></label><small>'+esc(c.memo)+'</small><button class="btn primary full" onclick="imageAuditAdd('+i+')">確認してMY LIFEへ反映</button></div>').join("")}return h+'</div></details>'}

