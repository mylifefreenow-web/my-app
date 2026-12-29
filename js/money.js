function hesokuriItems(){return budgetData().hesokuri.items}
function hesokuriBalance(){return hesokuriItems().reduce((a,x)=>a+(x.kind==="out"?-x.amount:x.amount),0)}
function hesokuriMonthTotal(kind,ym){return hesokuriItems().filter(x=>x.kind===kind&&String(x.date||"").slice(0,7)===ym).reduce((a,x)=>a+x.amount,0)}
function hesokuriStats(){
const t=today(),d=new Date(t+"T00:00:00"),iso=x=>x.getFullYear()+"-"+String(x.getMonth()+1).padStart(2,"0")+"-"+String(x.getDate()).padStart(2,"0");
const mon=new Date(d);mon.setDate(d.getDate()-((d.getDay()+6)%7));
const pMon=new Date(mon);pMon.setDate(mon.getDate()-7);
const sun=new Date(mon);sun.setDate(mon.getDate()+6);
const pSun=new Date(pMon);pSun.setDate(pMon.getDate()+6);
const ym=t.slice(0,7),y=t.slice(0,4);
const pmDate=new Date(d.getFullYear(),d.getMonth()-1,1),pym=iso(pmDate).slice(0,7);
const out=hesokuriItems().filter(x=>x.kind==="out"&&x.date&&x.memo!=="リセット");
const sum=f=>out.filter(f).reduce((a,x)=>a+x.amount,0);
const week=sum(x=>x.date>=iso(mon)&&x.date<=iso(sun));
const prevWeek=sum(x=>x.date>=iso(pMon)&&x.date<=iso(pSun));
const month=sum(x=>x.date.slice(0,7)===ym);
const prevMonth=sum(x=>x.date.slice(0,7)===pym);
const year=sum(x=>x.date.slice(0,4)===y);
const elapsed=d.getDate();
const avg=elapsed?Math.round(month/elapsed):0;
const bal=hesokuriBalance();
const lasts=avg>0?Math.floor(bal/avg):null;
const spendDays=new Set(out.filter(x=>x.date.slice(0,7)===ym).map(x=>x.date)).size;
const weekend=sum(x=>x.date.slice(0,7)===ym&&[0,6].includes(new Date(x.date+"T00:00:00").getDay()));
const todayUsed=sum(x=>x.date===t);
const noSpend=Math.max(0,elapsed-spendDays);
const byName={};for(const x of out.filter(x=>x.date.slice(0,7)===ym)){const n=x.memo||"品名なし";byName[n]=(byName[n]||0)+x.amount}
const rank=Object.entries(byName).sort((a,b)=>b[1]-a[1]).slice(0,3);
return{week,prevWeek,month,prevMonth,year,avg,lasts,noSpend,rank,weekend,todayUsed,monthCount:out.filter(x=>x.date.slice(0,7)===ym).length};
}
function hesokuriDiff(cur,prev,label){const d=cur-prev;return label+(d===0?"同じ":(d<0?"−":"＋")+yen(Math.abs(d)))}
function hesokuriFrequent(){
const map=new Map();
hesokuriItems().forEach((x,i)=>{if(x.kind!=="out"||!x.memo||x.memo==="リセット"||!x.amount)return;const k=x.memo+"|"+x.amount+"|"+(x.place||"");const g=map.get(k)||{memo:x.memo,place:x.place||"",amount:x.amount,count:0,todayCount:0,last:"",i:-1};g.count++;if(x.date===today())g.todayCount++;if(String(x.date||"")>=g.last){g.last=String(x.date||"");g.i=i}map.set(k,g)});
return [...map.values()].sort((a,b)=>b.count-a.count||b.last.localeCompare(a.last)||b.i-a.i).slice(0,8);
}
function hesokuriTapUse(memo,amount,place){
memo=String(memo||"").trim().slice(0,40);amount=Math.max(0,Math.round(Number(amount)||0));
if(!memo||!amount)return false;
if(amount>hesokuriBalance()){toast("小口現金が足りません");return false}
const it={id:uid(),kind:"out",amount:amount,memo:memo,place:String(place||"").trim().slice(0,40),date:today()};
hesokuriItems().push(it);save();ui._hesoTapUndo=it.id;render();
if(__auditSuppressDialogs>0){__auditDialogSeen.push("hesokuriTapToast")}else{
if(celebrateTimer)clearTimeout(celebrateTimer);
$("toast").innerHTML='<div class="toast undo-toast"><span>'+esc(memo)+' −'+yen(amount)+'・残り'+yen(hesokuriBalance())+'</span><button type="button" class="toast-undo" onclick="hesokuriTapUndo()">取り消す</button></div>';
celebrateTimer=setTimeout(()=>{$("toast").innerHTML="";ui._hesoTapUndo=null},3000);
}
return true;
}
function hesokuriTapUndo(){
const id=ui._hesoTapUndo;ui._hesoTapUndo=null;if($("toast"))$("toast").innerHTML="";if(!id)return;
const list=hesokuriItems(),i=list.findIndex(x=>x.id===id);if(i<0)return;
list.splice(i,1);save();render();toast("元に戻しました");
}
function hesokuriAddCash(n){
n=Math.max(0,Math.round(Number(n)||0));if(!n)return false;
const it={id:uid(),kind:"in",amount:n,memo:"現金追加",date:today()};
hesokuriItems().push(it);save();ui._hesoTapUndo=it.id;render();
if(__auditSuppressDialogs>0){__auditDialogSeen.push("hesokuriCashToast")}else{
if(celebrateTimer)clearTimeout(celebrateTimer);
$("toast").innerHTML='<div class="toast undo-toast"><span>現金 ＋'+yen(n)+'・残り'+yen(hesokuriBalance())+'</span><button type="button" class="toast-undo" onclick="hesokuriTapUndo()">取り消す</button></div>';
celebrateTimer=setTimeout(()=>{$("toast").innerHTML="";ui._hesoTapUndo=null},3000);
}
return true;
}
function hesokuriKeepScroll(){const y=(typeof window!=="undefined"&&window.scrollY)||0;ui._hesoScrollY=y;return y}
function hesokuriRestoreScroll(){const y=ui._hesoScrollY;if(typeof y!=="number")return;if(typeof window!=="undefined"&&window.scrollTo)window.scrollTo(0,y);if(typeof requestAnimationFrame==="function")requestAnimationFrame(()=>{if(window.scrollTo)window.scrollTo(0,y)})}
function hesokuriSetTab(v){ui._hesoTab=["record","history","stats"].includes(v)?v:"record";render()}
function hesokuriAddAmts(){const a=Array.isArray(ui._hesoAddAmts)?ui._hesoAddAmts.filter(n=>[500,1000,3000,5000,10000].includes(n)):[];return a.length?[a[0]]:[1000]}
function hesokuriOpenAdd(){hesokuriSyncForm();hesokuriKeepScroll();ui._hesoAddOpen=true;render();hesokuriRestoreScroll()}
function hesokuriCloseAdd(){ui._hesoAddOpen=false;ui._hesoTab="record";render();hesokuriRestoreScroll()}
function hesokuriToggleAddAmt(n){if(![500,1000,3000,5000,10000].includes(n))return;ui._hesoAddAmts=[n];render()}
function hesokuriAddSelected(){const total=hesokuriAddAmts().reduce((x,n)=>x+n,0);ui._hesoAddOpen=false;return hesokuriAddCash(total)}
function hesokuriAddSheetHTML(){
if(!ui._hesoAddOpen)return"";
const sel=hesokuriAddAmts(),total=sel.reduce((x,n)=>x+n,0);
let inner='<p class="group-label mt-0">金額を選ぶ</p><div class="heso-add-pills" role="group" aria-label="小口現金追加の金額選択">'
+[500,1000,3000,5000,10000].map(n=>'<button type="button" aria-pressed="'+sel.includes(n)+'" class="chip'+(sel.includes(n)?" on":"")+'" aria-label="追加金額'+num(n)+'円を選択" onclick="hesokuriToggleAddAmt('+n+')">'+num(n)+'円</button>').join("")
+'</div><div class="heso-add-confirm"><button type="button" class="btn heso-add-btn" aria-label="選択した金額'+num(total)+'円を小口現金へ追加" onclick="hesokuriAddSelected()">＋ '+num(total)+'円を追加</button></div>';
return editSheetHTML("小口現金追加","hesokuriCloseAdd()",inner,null,"heso-sheet");
}
function hesokuriReset(){
const bal=hesokuriBalance();
if(!bal){toast("小口現金残高はすでに0円です");return false}
if(!cfm("小口現金残高を0円にリセットしますか？",()=>hesokuriReset()))return false;
const it={id:uid(),kind:bal>0?"out":"in",amount:Math.abs(bal),memo:"リセット",place:"",date:today()};
hesokuriItems().push(it);save();ui._hesoTapUndo=it.id;render();
if(__auditSuppressDialogs>0){__auditDialogSeen.push("hesokuriResetToast")}else{
if(celebrateTimer)clearTimeout(celebrateTimer);
$("toast").innerHTML='<div class="toast undo-toast"><span>残高を0円にリセットしました</span><button type="button" class="toast-undo" onclick="hesokuriTapUndo()">取り消す</button></div>';
celebrateTimer=setTimeout(()=>{$("toast").innerHTML="";ui._hesoTapUndo=null},3000);
}
return true;
}
function hesokuriToggleAll(){ui._hesoAll=!ui._hesoAll;render()}
function hesokuriToggleDetail(id){if(ui._swipeOpenKey){ui._swipeOpenKey=null;render();return}if(ui._hesoSwipeId===id&&Date.now()-(ui._hesoSwipeAt||0)<500)return;ui._hesoOpenId=ui._hesoOpenId===id?null:id;render()}
function hesokuriSwipeStart(ev,id){const t=ev.touches&&ev.touches[0];ui._hesoSwipe=t?{id:id,x:t.clientX,y:t.clientY,at:Date.now(),el:ev.currentTarget,base:ev.currentTarget&&ev.currentTarget.classList.contains("swipe-open")?-164:0}:null}
function hesokuriSwipeMove(ev,id){const st=ui._hesoSwipe,t=ev.touches&&ev.touches[0];if(!st||!t||st.id!==id||!st.el)return;const dx=t.clientX-st.x,dy=t.clientY-st.y;if(Math.abs(dx)>4&&Math.abs(dx)>Math.abs(dy)){st.el.style.transition="none";const raw=(st.base||0)+dx;const r=raw<-164?-164+(raw+164)*.35:raw>0?0:raw;st.el.style.transform="translateX("+r+"px)";const act=st.el.parentElement&&st.el.parentElement.querySelector(".swipe-actions");if(act){const p=Math.min(1,Math.max(0,-r/164));act.style.visibility=p>0?"visible":"hidden";act.style.opacity=p;act.style.transform="translateX("+(24*(1-p))+"px) scale("+(.92+.08*p)+")"}}}
function hesokuriSwipeEnd(ev,id){const st=ui._hesoSwipe;ui._hesoSwipe=null;const t=ev.changedTouches&&ev.changedTouches[0];if(!st||!t||st.id!==id)return;const dx=t.clientX-st.x,vel=dx/Math.max(1,Date.now()-(st.at||Date.now()));const willOpen=dx<0&&(Math.abs(dx)>=40||vel<-.35)&&Math.abs(t.clientY-st.y)<60;if(st.el){st.el.style.transition="";st.el.style.transform=willOpen?"translateX(-"+SWIPE_W+"px)":""}if(willOpen){ui._hesoSwipeId=id;ui._hesoSwipeAt=Date.now();ui._swipeOpenKey="heso:"+id;setTimeout(render,300)}else{ui._swipeOpenKey=null;ui._hesoSwipeId=null;if(st.el)setTimeout(()=>{if(st.el.isConnected)render()},300)}}

function hesokuriChoiceList(kind){const h=budgetData().hesokuri;return kind==="place"?h.places:h.names}
function hesokuriChoiceSorted(kind){const field=kind==="place"?"place":"memo",stat=new Map();hesokuriItems().forEach(x=>{if(x.kind!=="out")return;const v=String(x[field]||"").trim();if(!v||v==="現金追加")return;const g=stat.get(v)||{count:0,last:""};g.count++;if(String(x.date||"")>=g.last)g.last=String(x.date||"");stat.set(v,g)});return hesokuriChoiceList(kind).map((v,i)=>({v:v,i:i,count:(stat.get(v)||{}).count||0,last:(stat.get(v)||{}).last||""})).sort((a,b)=>b.count-a.count||b.last.localeCompare(a.last)||a.i-b.i)}
function hesokuriSyncForm(){const a=document.getElementById("heso-amt"),d=document.getElementById("heso-date");if(a)ui._hesoAmt=a.value;if(d&&d.value)ui._hesoDate=d.value}
function hesokuriOpenPick(kind){hesokuriSyncForm();hesokuriKeepScroll();ui._hesoPick=kind==="place"?"place":"memo";ui._hesoPickEdit=false;render();hesokuriRestoreScroll()}
function hesokuriClosePick(){ui._hesoPick=null;ui._hesoPickEdit=false;ui._hesoTab="record";render();hesokuriRestoreScroll()}
function hesokuriPickValue(kind,value){value=String(value||"").trim().slice(0,40);if(kind==="place")ui._hesoPlace=value;else ui._hesoMemo=value;ui._hesoPick=null;ui._hesoPickEdit=false;ui._hesoTab="record";render();hesokuriRestoreScroll()}
function hesokuriPickFree(kind){const el=document.getElementById("heso-pick-free");const value=String(el?el.value:"").trim().slice(0,40);if(value&&value!=="現金追加"){const list=hesokuriChoiceList(kind);if(!list.includes(value)){list.push(value);save()}}hesokuriPickValue(kind,value)}
function hesokuriPickToggleEdit(){ui._hesoPickEdit=!ui._hesoPickEdit;render()}
function hesokuriPickAdd(kind){const el=document.getElementById("heso-pick-new");const value=String(el?el.value:"").trim().slice(0,40);if(!value){toast("追加する言葉を入れてください");return false}const list=hesokuriChoiceList(kind);if(value==="現金追加"){toast("この言葉はリストに入れられません");return false}if(list.includes(value)){toast("すでにリストにあります");return false}if(list.length>=50){toast("リストは50件までです");return false}list.push(value);save();render();toast("リストに追加しました");return true}
function hesokuriPickRename(kind,index){const list=hesokuriChoiceList(kind);const el=document.getElementById("heso-pick-edit-"+index);const value=String(el?el.value:"").trim().slice(0,40);if(index<0||index>=list.length)return false;if(!value){toast("空欄にはできません");return false}if(value==="現金追加"){toast("この言葉はリストに入れられません");return false}if(list.some((x,i)=>i!==index&&x===value)){toast("すでにリストにあります");return false}const old=list[index];list[index]=value;if(kind==="place"&&ui._hesoPlace===old)ui._hesoPlace=value;if(kind!=="place"&&ui._hesoMemo===old)ui._hesoMemo=value;save();render();toast("名前を変更しました");return true}
function hesokuriPickDelete(kind,index){const list=hesokuriChoiceList(kind);if(index<0||index>=list.length)return false;list.splice(index,1);save();render();toast("リストから削除しました");return true}
function hesokuriPickSheetHTML(){
const kind=ui._hesoPick==="place"?"place":ui._hesoPick==="memo"?"memo":null;if(!kind)return"";
const isPlace=kind==="place",title=isPlace?"場所を選ぶ":"商品名を選ぶ",current=String((isPlace?ui._hesoPlace:ui._hesoMemo)||"");
const list=hesokuriChoiceList(kind),edit=!!ui._hesoPickEdit;
let inner='<p class="group-label mt-0">自由入力</p><div class="heso-pick-free"><input type="text" id="heso-pick-free" value="'+esc(current)+'" placeholder="" aria-label="'+(isPlace?"場所":"商品名")+'を自由入力"><button type="button" class="btn" onclick="hesokuriPickFree(\''+kind+'\')">この内容にする</button></div>';
inner+='<div class="heso-pick-head"><p class="group-label mt-0">リストから選ぶ</p><button type="button" class="heso-pick-edit-toggle" aria-expanded="'+edit+'" onclick="hesokuriPickToggleEdit()">'+(edit?"完了":"編集")+'</button></div>';
inner+='<div class="heso-pick-list">';
if(edit){
inner+=hesokuriChoiceSorted(kind).map(({v,i})=>'<div class="heso-pick-editrow"><input type="text" id="heso-pick-edit-'+i+'" value="'+esc(v)+'" aria-label="'+esc(v)+'の名前"><button type="button" class="heso-pick-mini" onclick="hesokuriPickRename(\''+kind+'\','+i+')">保存</button><button type="button" class="heso-pick-mini heso-pick-del" aria-label="'+esc(v)+'をリストから削除" onclick="hesokuriPickDelete(\''+kind+'\','+i+')">削除</button></div>').join("");
inner+='<div class="heso-pick-editrow"><input type="text" id="heso-pick-new" placeholder="新しい項目" aria-label="リストに追加する項目"><button type="button" class="heso-pick-mini" onclick="hesokuriPickAdd(\''+kind+'\')">追加</button></div>';
}else{
inner+=list.length?hesokuriChoiceSorted(kind).map(({v})=>'<button type="button" class="heso-pick-row" aria-pressed="'+(v===current)+'" aria-label="'+esc(v)+'を選ぶ" onclick="hesokuriPickValue(\''+kind+'\','+jsArg(v)+')"><span class="heso-pick-check" aria-hidden="true">'+(v===current?"✓":"")+'</span><span class="grow u-tal">'+esc(v)+'</span></button>').join(""):'<p class="muted">リストが空です。「編集」から追加できます。</p>';
}
inner+='</div>';
return editSheetHTML(title,"hesokuriClosePick()",inner,null,"heso-sheet");
}
function hesokuriToggleCal(){hesokuriSyncForm();ui._hesoCalOpen=!ui._hesoCalOpen;if(ui._hesoCalOpen)ui._hesoCalMonth=String(ui._hesoDate||today()).slice(0,7);render()}
function hesokuriCloseCal(){ui._hesoCalOpen=false;render()}
function hesokuriCalSheetHTML(){if(!ui._hesoCalOpen)return"";return editSheetHTML("日付を選ぶ","hesokuriCloseCal()",'<div class="heso-cal">'+calendarHTML(ui._hesoDate||today(),{month:ui._hesoCalMonth||String(ui._hesoDate||today()).slice(0,7),move:"hesokuriMoveCal",pick:"hesokuriPickDate",max:today(),compact:true})+"</div>",null,"heso-sheet")}
function hesokuriMoveCal(n){hesokuriSyncForm();const[y,m]=String(ui._hesoCalMonth||today().slice(0,7)).split("-").map(Number);const d=new Date(y,m-1+n,1);ui._hesoCalMonth=dstr(d).slice(0,7);render()}
function hesokuriPickDate(ds){if(ds>today())return;ui._hesoDate=ds;ui._hesoCalMonth=ds.slice(0,7);ui._hesoCalOpen=false;render()}
function hesokuriPageHTML(){return appHeadHTML({title:"🐷 小口現金"})+hesokuriHTML()}
function hesokuriHTML(){
const st=hesokuriStats();
const tab=["history","stats"].includes(ui._hesoTab)?ui._hesoTab:"record";
const all=hesokuriItems().map((it,i)=>({it,i})).sort((a,b)=>String(b.it.date||"").localeCompare(String(a.it.date||""))||b.i-a.i).map(x=>x.it);
const list=ui._hesoAll?all:all.slice(0,8);
let h='';
h+='<div class="seg heso-tabs" role="tablist" aria-label="小口現金の切り替え">'
+[["record","記録"],["history","履歴"],["stats","集計"]].map(([v,label])=>'<button type="button" role="tab" aria-selected="'+(tab===v)+'" class="seg-btn'+(tab===v?" on":"")+'" onclick="hesokuriSetTab(\''+v+'\')">'+label+'</button>').join("")
+'</div>';
h+='<div class="card budget-card"><div class="heso-top"><div class="heso-balbox"><p class="group-label mt-0">残高</p><p class="heso-bal">'+yen(hesokuriBalance())+'</p>'
+'</div>'
+'<div class="heso-bal-actions"><button type="button" class="heso-bal-btn" aria-label="小口現金追加の金額を選ぶ" onclick="hesokuriOpenAdd()">入力</button>'
+'<button type="button" class="heso-bal-btn heso-reset-btn" aria-label="小口現金残高を0円にリセット" onclick="hesokuriReset()">リセット</button></div></div></div>';
if(tab==="record"){
const hesoPlace=String(ui._hesoPlace||""),hesoMemo=String(ui._hesoMemo||"");
h+='<div class="card budget-card heso-form"><div class="heso-group">'
+'<button type="button" class="heso-field heso-pick-field" id="heso-place" aria-label="場所をリストから選ぶ" onclick="hesokuriOpenPick(\'place\')"><span>場所</span><span class="heso-pick-val'+(hesoPlace?"":" is-empty")+'">'+esc(hesoPlace||"選ぶ")+'</span><span class="chev" aria-hidden="true">›</span></button>'
+'<button type="button" class="heso-field heso-pick-field" id="heso-memo" aria-label="商品名（使う時は必須）をリストから選ぶ" onclick="hesokuriOpenPick(\'memo\')"><span>商品名</span><span class="heso-pick-val'+(hesoMemo?"":" is-empty")+'">'+esc(hesoMemo||"選ぶ")+'</span><span class="chev" aria-hidden="true">›</span></button>'
+'<label class="heso-field"><span>金額</span><span class="heso-amt-wrap"><input type="text" inputmode="numeric" id="heso-amt" value="'+esc(String(ui._hesoAmt||""))+'" placeholder="入力" aria-label="金額" oninput="fmtMoney(this);ui._hesoAmt=this.value"><span>円</span></span></label>'
+'<button type="button" class="heso-field heso-pick-field" id="heso-date" value="'+esc(ui._hesoDate||today())+'" aria-expanded="'+!!ui._hesoCalOpen+'" aria-label="日付をカレンダーから選ぶ" onclick="hesokuriToggleCal()"><span>日付</span><span class="heso-pick-val">'+esc(dateLabel(ui._hesoDate||today()))+'</span><span class="chev" aria-hidden="true">›</span></button></div>'
+'<div class="heso-btns"><button type="button" class="heso-save-btn" aria-label="買った記録を保存" onclick="hesokuriAdd(\'out\')">保存</button></div></div>';
const freq=hesokuriFrequent();
h+='<div class="card budget-card heso-quick"><p class="group-label mt-0">1タップ記録</p>';
h+=freq.length?'<div class="heso-tiles">'+freq.map(g=>'<button type="button" class="heso-tile" aria-label="'+esc((g.place?g.place+"で":"")+g.memo)+' '+yen(g.amount)+'を今日の記録にする" onclick="hesokuriTapUse('+jsArg(g.memo)+','+g.amount+','+jsArg(g.place||"")+')"><span class="heso-tile-main"><b>'+esc(g.memo)+(g.todayCount?'・今日'+g.todayCount+'回':'')+'</b><small>'+(g.place?esc(g.place)+'・':'')+g.count+'回'+(g.last?'・直近 '+esc(dateLabel(g.last)):'')+'</small></span><span class="heso-tile-amt">−'+yen(g.amount)+'</span></button>').join("")+'</div>'
:'<p class="muted">上で一度記録すると、ここにタップボタンが出ます。</p>';
h+='</div>';
}else if(tab==="history"){
h+='<div class="card budget-card heso-list"><div class="heso-pick-head"><p class="group-label mt-0">購入履歴</p><button type="button" class="heso-pick-edit-toggle" aria-label="履歴を閉じて記録へ戻る" onclick="hesokuriSetTab(\'record\')">閉じる</button></div>';
if(list.length){let lastDay=null;for(const it of list){
const day=it.date||"";
if(day!==lastDay){lastDay=day;const wd=day?"（"+"日月火水木金土"[new Date(day+"T00:00:00").getDay()]+"）":"";h+='<p class="heso-day">'+esc(day?day.replaceAll("-","/")+wd:"日付なし")+'</p>'}
const open=ui._hesoOpenId===it.id;
const title=it.memo||(it.kind==="out"?"品名なし":"入れる");
h+='<div class="swipe-wrap"><div class="swipe-actions"><button type="button" class="swipe-act gray" aria-label="詳細を開く" onclick="ui._swipeOpenKey=null;ui._hesoOpenId='+jsArg(it.id)+';render()">詳細</button><button type="button" class="swipe-act red" aria-label="この履歴を削除" onclick="ui._swipeOpenKey=null;hesokuriDel('+jsArg(it.id)+')">削除</button></div>'
+'<button type="button" class="row heso-row swipe-front'+(ui._swipeOpenKey==="heso:"+it.id?' swipe-open':'')+'" aria-expanded="'+open+'" aria-label="'+esc((it.place?it.place+"で":"")+title)+'の詳細" onclick="hesokuriToggleDetail('+jsArg(it.id)+')" ontouchstart="hesokuriSwipeStart(event,'+jsArg(it.id)+')" ontouchmove="hesokuriSwipeMove(event,'+jsArg(it.id)+')" ontouchend="hesokuriSwipeEnd(event,'+jsArg(it.id)+')"><span class="grow u-tal"><b>'+esc(title)+'</b><small>'+(it.place?esc(it.place)+'・':'')+(it.kind==="out"?"使う":"入れる")+'</small></span>'
+'<span class="heso-amt">'+(it.kind==="out"?"−":"＋")+yen(it.amount)+'</span><span class="chev" aria-hidden="true">›</span></button></div>';
if(open)h+='<div class="heso-detail"><span>'+esc(day?day.replaceAll("-","/"):"日付なし")+(it.place?'・'+esc(it.place):'')+'・'+(it.kind==="out"?"使う":"入れる")+'・'+(it.kind==="out"?"−":"＋")+yen(it.amount)+'</span><button type="button" class="heso-del-link" onclick="hesokuriDel('+jsArg(it.id)+')">この履歴を削除</button></div>';
}}else h+='<p class="muted">まだ履歴がありません。記録タブから始められます。</p>';
if(all.length>8)h+='<button type="button" class="heso-more" onclick="hesokuriToggleAll()"><span>'+(ui._hesoAll?"履歴を閉じる":"履歴を全部見る（"+all.length+"件）")+'</span><span class="chev" aria-hidden="true">›</span></button>';
h+='</div>';
}else{
h+='<div class="card budget-card"><div class="heso-pick-head"><p class="group-label mt-0">集計（使いすぎ管理）</p><button type="button" class="heso-pick-edit-toggle" aria-label="集計を閉じて記録へ戻る" onclick="hesokuriSetTab(\'record\')">閉じる</button></div>'
+'<div class="heso-grid">'
+'<div class="heso-cell"><small>今週使った</small><b>'+yen(st.week)+'</b><small>'+hesokuriDiff(st.week,st.prevWeek,"先週比 ")+'</small></div>'
+'<div class="heso-cell"><small>今月使った（'+st.monthCount+'件）</small><b>'+yen(st.month)+'</b><small>'+hesokuriDiff(st.month,st.prevMonth,"先月比 ")+'</small></div>'
+'<div class="heso-cell"><small>今年使った</small><b>'+yen(st.year)+'</b><small>週末 今月'+yen(st.weekend)+'</small></div>'
+'</div>'
+'<div class="heso-meta"><span>今日使った '+yen(st.todayUsed)+'</span><span>今月入れた '+yen(hesokuriMonthTotal("in",today().slice(0,7)))+'</span></div>'
+'<div class="heso-meta"><span>1日平均 '+yen(st.avg)+'</span><span>残高は'+(st.lasts===null?"—":"あと約"+st.lasts+"日")+'</span><span>使わなかった日 今月'+st.noSpend+'日</span></div>'
+(st.rank.length?'<div class="heso-rank" aria-label="今月の品名別合計ランキング">'+st.rank.map((r,i)=>'<span>'+(i+1)+'位 '+esc(r[0])+' '+yen(r[1])+'</span>').join("")+'</div>':'<p class="muted">今月の記録がまだありません。</p>')
+'</div>';
}
return h+hesokuriPickSheetHTML()+hesokuriAddSheetHTML()+hesokuriCalSheetHTML();
}
function hesokuriAdd(kind){
const amtEl=document.getElementById("heso-amt"),memoEl=document.getElementById("heso-memo"),dateEl=document.getElementById("heso-date");
const amount=parseMoneyInput(amtEl?amtEl.value:(ui._hesoAmt||""));
const memo=String(ui._hesoMemo||"").trim().slice(0,40);
const place=String(ui._hesoPlace||"").trim().slice(0,40);
const date=String(dateEl?dateEl.value:"");
if(!amount){toast("金額を入れてください");return false}
if(kind==="out"&&!memo){toast("商品名を入れてください");if(memoEl)memoEl.focus();return false}
if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||date>today()){toast("日付を確認してください");return false}
if(kind==="out"&&amount>hesokuriBalance()){toast("小口現金が足りません");return false}
hesokuriItems().push({id:uid(),kind:kind==="out"?"out":"in",amount:amount,memo:memo,place:place,date:date});
ui._hesoMemo="";ui._hesoAmt="";
save();render();toast(kind==="out"?"保存しました":"小口現金に入れました");
return true;
}
function hesokuriDel(id){
const bal=hesokuriBalance();
const list=hesokuriItems(),i=list.findIndex(x=>x.id===id);if(i<0)return;
if(bal-(list[i].kind==="out"?-list[i].amount:list[i].amount)<0){toast("残高がマイナスになるため削除できません");return}
if(!cfm("この履歴を削除しますか？",()=>hesokuriDel(id)))return;
const it=list.splice(i,1)[0];save();ui._hesoUndo={it,i};ui._hesoOpenId=null;render();
if(__auditSuppressDialogs>0){__auditDialogSeen.push("hesokuriDelToast")}else{
if(celebrateTimer)clearTimeout(celebrateTimer);
$("toast").innerHTML='<div class="toast undo-toast"><span>履歴を削除しました</span><button type="button" class="toast-undo" onclick="hesokuriUndo()">取り消す</button></div>';
celebrateTimer=setTimeout(()=>{$("toast").innerHTML="";ui._hesoUndo=null},3000);
}}
function hesokuriUndo(){
const u=ui._hesoUndo;ui._hesoUndo=null;if($("toast"))$("toast").innerHTML="";if(!u)return;
const list=hesokuriItems();list.splice(Math.min(u.i,list.length),0,u.it);save();render();toast("元に戻しました");
}
