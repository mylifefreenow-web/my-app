function homeHTML(){
 const b=balanceToday(),ms=monthSummary(today().slice(0,7));
 /* ホームの「次の予定」では、終了時刻を過ぎた今日の予定は出さない（進行中は残す） */
 const todays=occurrencesOn(today()).filter(o=>occurrenceEnd(o)>new Date());
 const todayTodos=todosForDay(today());
 const totalBal=data.accounts.filter(a=>!a.archived).reduce((s,a)=>s+balanceOf(a.id),0);
 const mainAccs=["cash","bank","paypay"].map(id=>byId(data.accounts,id)).filter(a=>a&&!a.archived);
 const{ongoing,next}=nowNextSched();
 const bd=navBadges();
 const st=streakInfo();
 const w=latestWeight();
 const wr=weekReview();
 const quickList=Array.isArray(data.quickRecords)?data.quickRecords:[];
 const quickDone=quickList.filter(q=>quickDoneToday(q)).length;
 let h=headerHTML();
 /* お知らせはあるときだけ、メニューの上に小さく */
 h+='<div class="home-top">';
 if(homeEmpty()&&!ui._emptyGuideOff)h+='<div class="empty-guide"><span>左メニューの</span><span>「ウィジェット・ドック」</span><span>からアイコン追加できます</span><button type="button" class="btn primary full u-mt8" onclick="ui._emptyGuideOff=true;render()">閉じる</button></div>';
 h+=balanceGuideHTML();
 h+=fixedHomeLinkHTML();
 h+=draftNoticeHTML();
 h+=eveNoticeHTML();
 h+=bentoProposalHTML();
 h+=homeLayoutHTML();
 /* 次の予定の要約と詳細 */
 let schedSummary,schedDetail='<div class="card">';
 if(ongoing){
  const cat=byId(data.schedCats,ongoing.sched.catId);
  schedSummary="いま："+ongoing.sched.title+"・今日の予定 "+todays.length+"件";
  schedDetail+='<h2 class="h2">いま：'+esc(ongoing.sched.title)+'</h2><p class="muted">'
   +""+(ongoing.sched.time||"")+(ongoing.sched.endTime?"〜"+ongoing.sched.endTime:"")+'</p>';
 }else if(next){
  const mins=Math.max(0,Math.round((next.start-new Date())/60000));
  const wait=mins>=1440?Math.floor(mins/1440)+"日"+Math.floor(mins%1440/60)+"時間後":mins>=60?Math.floor(mins/60)+"時間"+(mins%60)+"分後":mins+"分後";
  schedSummary="次："+next.sched.title+"（"+wait+"）・今日の予定 "+todays.length+"件";
  schedDetail+='<h2 class="h2">次：'+esc(next.sched.title)+'</h2><p class="muted">'
   +dateLabel(next.date)+(next.sched.time?" "+next.sched.time:"")+"（"+wait+"）</p>";
 }else{
  schedSummary="次の予定はありません・今日の予定 "+todays.length+"件";
  schedDetail+='<h2 class="h2">次の予定はありません</h2>';
 }
 if(todayTodos.length)schedSummary+="・Todo "+todayTodos.length+"件";
 schedDetail+='<div class="daysec sched">今日の予定<span class="cnt">'+todays.length+'件</span></div>';
 if(todays.length){
  schedDetail+=todays.map(o=>{
   const done=(o.sched.doneDates||[]).includes(today());
   return '<div class="row schedrow'+(done?" done":"")+'"><button type="button" class="grow schedtap" aria-label="予定の詳細を開く" onclick="openSchedDetail(\''+o.sched.id+"','"+today()+"')\">"+'<small>'+esc(schedTimeText(o))+(done?'　<span class="scheddone-label">✓ 完了</span>':"")+'</small><b class="'+(done?"done-title":"")+'">'+(done?"✓ ":"")+esc(o.sched.title)+'</b></button></div>';
  }).join("");
 }else schedDetail+='<p class="muted">今日の残りの予定はありません。</p>';
 schedDetail+='<div class="daysec todo">Todo（期限）<span class="cnt">'+todayTodos.length+'件</span></div>';
 schedDetail+=todayTodos.length?"":'<p class="muted">期限のTodoはありません。</p>';
 schedDetail+='<button type="button" class="btn full" onclick="go(\'schedule\')">予定ページを開く</button></div>';
 /* 残高の詳細 */
 const um=usableMoney(today().slice(0,7));
 const finDetail=usableMoneyHTML(today().slice(0,7))+'<div class="card"><h2 class="h2">残高</h2>'
  +'<p class="margin-4"><span class="bignum">'+yenHTML(totalBal)+'</span></p>'
  +mainAccs.map(a=>'<div class="row"><span class="grow u-tal" ><b>'+esc(a.name)+'</b></span><b>'+yen(balanceOf(a.id))+'</b></div>').join("")
  +'<p class="muted">今月の収支 '+(ms.balance>=0?"+":"−")+yen(Math.abs(ms.balance))+'</p>'
  +debitHomeLineHTML()
  +'<button type="button" class="btn full" onclick="go(\'finance\')">お金を開く</button></div>';
 const balSummary=b.ready
  ?"摂取 "+num(b.intake)+"kcal・消費 "+num(b.consumption)+"kcal"+(b.target!==null?(b.remain>=0?"・あと "+num(b.remain)+"kcal":"・"+num(-b.remain)+"kcal オーバー"):"")
  :"プロフィールを入れると分かります";
 h+=homePinsHTML();
 h+="</div>";
 /* 入力中（段階的入力・確認待ち）はかんたん入力の詳細を開いたままにする */
 const openId=(ui.wiz||ui.draft)?"quickinput":(ui.homeOpen||"");
 const todayItems=[];
 if(morningVisible())todayItems.push({id:"morning",icon:"🌅",title:"朝の確認リスト",
  summary:"あと"+morningRemaining()+"件（体重・水・予定・Todo）",detail:morningListHTML(),badge:morningRemaining()});
 /* v10.7.0: ホームのタイルを減らし、今日のバランスと週の振り返りは
    「今日の進み具合」の詳細の中にまとめる（タップで見られる形は維持） */
 todayItems.push({id:"progress",icon:"✅",title:"今日の進み具合",
  summary:(st.count>0?"連続記録 "+st.count+"日目":"連続記録はまだ0日")+(bd.home+bd.meal+bd.exercise+bd.schedule>0?"・未完了 "+(bd.home+bd.meal+bd.exercise+bd.schedule)+"件"+(bd.water?"（水不足を含む）":""):"・全部済んでいます")+"・"+balSummary,
  detail:todayProgressHTML()+balanceCardHTML(b)
   +'<div class="card"><h2 class="h2">'+wr.label+'の振り返り'+helpBtn("weekly")+'</h2>'+helpBox("weekly")+weeklyInnerHTML(wr)+'</div>',
  badge:bd.home+bd.meal+bd.exercise+bd.schedule});
 todayItems.push({id:"schedule",icon:"📅",title:"次の予定",summary:schedSummary,detail:schedDetail,badge:bd.schedule});
 if(false)h+=homeGroupHTML("きょうのようす",todayItems,openId);
 if(false)h+=homeGroupHTML("おかねとからだ",[
  {id:"finance",icon:"👛",title:"残高",
   summary:"合計 "+yen(totalBal)+"・今月の収支 "+(ms.balance>=0?"+":"−")+yen(Math.abs(ms.balance))+(um.configured?"・実質あと使える額 "+yen(um.remaining)+(um.estimate?"（見込み）":""):""),
   detail:finDetail},
  {id:"weight",icon:"⚖️",title:"体重",
   summary:w?("最新 "+w+"kg"+(data.profile.goalWeight?"・目標 "+data.profile.goalWeight+"kg":"")):"まだ記録がありません",
   detail:weightCardHTML(),badge:bd.weight}
 ],openId);
 h+="</div>";
 if(ui.morningOpen)h+=editSheetHTML("朝の確認リスト","closeMorning()",morningListHTML(null,true),null,"fin-full");
 return h;
}
/* v8.8.0: 体重グラフ（点に日付・kg、目標の破線、薄い塗り、軸の目盛り） */
function kgText(v){return (Math.round(v*10)/10).toFixed(1)}
function kgDiffText(v){const r=Math.round(v*10)/10;return (r>0?"+":r<0?"−":"±")+Math.abs(r).toFixed(1)+"kg"}
function showWeightTip(el,date,kg,cx,cy){
 const box=el.closest?el.closest(".wgraph"):null;if(!box)return;
 const tip=box.querySelector(".weight-tip");if(!tip)return;
 tip.textContent=dateLabel(date)+"　"+kgText(kg)+"kg";
 tip.style.display="block";
 tip.style.left=Math.min(88,Math.max(12,cx/340*100))+"%";
 tip.style.top=(cy/190*100)+"%";
}
function weightGraphSVG(points,goal,opts){
 opts=opts||{};
 const pts=[...points].sort((a,b)=>a.date.localeCompare(b.date));
 if(!pts.length)return "";
 const L=16,R=288,T=26,B=158,H=190;
 const from=opts.from||pts[0].date,to=opts.to||pts[pts.length-1].date;
 const vals=pts.map(p=>p.kg).concat(goal? [goal]:[]);
 let lo=Math.min(...vals),hi=Math.max(...vals);
 if(hi-lo<2){const mid=(hi+lo)/2;lo=mid-1;hi=mid+1}
 const pad=(hi-lo)*0.12;lo-=pad;hi+=pad;
 const span=Math.max(1,diffDays(from,to));
 const X=p=>pts.length===1&&!opts.from?(L+R)/2:L+Math.min(1,Math.max(0,diffDays(from,p.date)/span))*(R-L);
 const Y=kg=>T+(1-(kg-lo)/(hi-lo))*(B-T);
 const f=v=>Math.round(v*10)/10;
 let s='<div class="wgraph pos-relative"><svg viewBox="0 0 340 '+H+'" class="block-full" role="img" aria-label="体重の推移グラフ">';
 /* 格子線と右側のkg目盛り */
 for(let i=0;i<=3;i++){
  const gv=lo+(hi-lo)*i/3,y=Y(gv);
  s+='<line x1="'+L+'" x2="'+R+'" y1="'+f(y)+'" y2="'+f(y)+'" stroke="var(--line)" stroke-width="1"/>'
   +'<text x="'+(R+6)+'" y="'+f(y+3.5)+'" font-size="10.5" fill="var(--faint)">'+kgText(gv)+'</text>';
 }
 s+='<text x="'+(R+6)+'" y="14" font-size="10.5" fill="var(--faint)">kg</text>';
 /* 縦の格子線と下の日付目盛り（5か所） */
 for(let i=0;i<=4;i++){
  const ds=addDays(from,Math.round(span*i/4)),x=L+(R-L)*i/4;
  s+='<line x1="'+f(x)+'" x2="'+f(x)+'" y1="'+T+'" y2="'+B+'" stroke="var(--line)" stroke-width="1" opacity="0.7"/>'
   +'<text x="'+f(x)+'" y="'+(B+18)+'" font-size="10.5" text-anchor="'+(i===0?"start":i===4?"end":"middle")+'" fill="var(--sub)">'
   +(+ds.slice(5,7))+"/"+(+ds.slice(8))+'</text>';
 }
 /* 目標体重の破線＋右端ラベル */
 if(goal){
  const gy=Y(goal);
  s+='<line x1="'+L+'" x2="'+R+'" y1="'+f(gy)+'" y2="'+f(gy)+'" stroke="var(--ok)" stroke-width="1.8" stroke-dasharray="6 4" opacity="0.85"/>'
   +'<text x="'+(R+6)+'" y="'+f(gy+3.5)+'" font-size="10.5" font-weight="800" fill="var(--ok)">目標</text>'
   +'<text x="'+R+'" y="'+f(gy-5)+'" font-size="11" font-weight="700" text-anchor="end" fill="var(--ok)" class="svg-stroke" stroke="var(--surface)" stroke-width="3">'+kgText(goal)+'kg</text>';
 }
 const coords=pts.map(p=>({x:X(p),y:Y(p.kg),p}));
 if(pts.length>=2){
  s+='<polygon points="'+coords.map(c=>f(c.x)+","+f(c.y)).join(" ")+" "+f(coords[coords.length-1].x)+","+B+" "+f(coords[0].x)+","+B
   +'" fill="var(--blue)" opacity="0.14"/>';
  s+='<polyline fill="none" stroke="var(--blue-d)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" points="'
   +coords.map(c=>f(c.x)+","+f(c.y)).join(" ")+'"/>';
 }
 /* 点（タップで日付とkgの吹き出し）。kg表示は最新と、少数のときは全点 */
 coords.forEach((c,i)=>{
  const last=i===coords.length-1;
  s+='<g onclick="showWeightTip(this,\''+c.p.date+'\','+c.p.kg+','+f(c.x)+','+f(c.y)+')" class="cursor-pointer">'
   +'<circle cx="'+f(c.x)+'" cy="'+f(c.y)+'" r="15" fill="transparent"/>'
   +'<circle cx="'+f(c.x)+'" cy="'+f(c.y)+'" r="'+(last?5.5:4)+'" fill="'+(last?"var(--blue-d)":"var(--surface)")+'" stroke="var(--blue-d)" stroke-width="2.2"/></g>';
  if(last||coords.length<=3){
   const above=c.y>T+16;
   const anchor=c.x<L+24?"start":c.x>R-24?"end":"middle";
   s+='<text x="'+f(c.x)+'" y="'+f(above?c.y-10:c.y+18)+'" font-size="'+(last?13:11.5)+'" font-weight="'+(last?800:600)
    +'" text-anchor="'+anchor+'" fill="var(--ink)" class="svg-stroke" stroke="var(--surface)" stroke-width="3.5">'+kgText(c.p.kg)+'</text>';
  }
 });
 s+='</svg><div class="weight-tip chart-tooltip"></div></div>';
 return s;
}
function weightSummaryHTML(){
 const all=[...data.weights].sort((a,b)=>a.date.localeCompare(b.date));
 if(!all.length)return "";
 const first=all[0],latest=all[all.length-1];
 const goal=Number(data.profile.goalWeight)||null;
 const total=latest.kg-first.kg;
 const weekAgoDate=addDays(latest.date,-7);
 const weekBase=[...all].reverse().find(x=>x.date<=weekAgoDate);
 const week=weekBase?latest.kg-weekBase.kg:null;
 const stat=(label,value)=>'<div class="stat-box">'
  +'<small class="stat-label">'+label+'</small>'
  +'<b class="nowrap-16">'+value+'</b></div>';
 let h='<div class="row-gap-8">';
 h+=all.length>=2?stat("スタートから",kgDiffText(total)):stat("記録","1件目");
 h+=stat("今週の変化",week===null?"—":kgDiffText(week));
 if(goal){
  const remain=Math.round((latest.kg-goal)*10)/10;
  h+=stat("目標まで",Math.abs(remain)<=0.05?"達成 🎉":"あと"+Math.abs(remain).toFixed(1)+"kg");
 }else h+=stat("目標","未設定");
 h+="</div>";
 /* かんたん入力の一言（増えた日も責めない） */
 let line;
 if(all.length===1)line="最初の記録だね！ここから一緒に見ていこう。";
 else if(goal&&Math.abs(latest.kg-goal)<=0.05)line="目標体重に到達したよ！すごい、よく頑張ったね🎉";
 else if(total<=-0.1)line="スタートから"+Math.abs(total).toFixed(1)+"kg減ってるよ。この調子でいこう！";
 else if(week!==null&&week<=-0.1)line="今週は"+Math.abs(week).toFixed(1)+"kg減ってるね。いい流れだよ。";
 else if(Math.abs(total)<0.1)line="大きく変わらず安定してるね。記録を続けてるのがえらいよ。";
 else line="体重は日によって上下するもの。記録を続けてるのが一番えらいよ。";
 h+=noticeBubbleHTML([line]);
 return h;
}
function weightTrendChart(wt,goal){
 if(!wt.points.length)return '<p class="muted">体重を記録すると、推移のグラフが出ます。</p>';
 return weightGraphSVG(wt.points,goal);
}

function yesterdayReviewText(){
 const d=addDays(today(),-1),o=balanceOn(d);
 const meals=(data.meals||[]).filter(x=>x.date===d&&!x.deletedAt);
 const ex=(data.exercise||[]).filter(x=>x.date===d&&!x.deletedAt);
 const w=data.weights.find(x=>x.date===d);
 const lines=[dateLabel(d)+"の振り返り"];
 if(w)lines.push("体重 "+w.kg+"kg");
 lines.push("食事 "+meals.length+"件・摂取 "+num(o.intake||0)+"kcal");
 lines.push("運動 "+ex.length+"件・水 "+waterCupsOn(d)+"杯");
 const sc=occurrencesOn(d);
 if(sc.length)lines.push("予定："+sc.map(x=>x.title||x.sched?.title||"").filter(Boolean).join("、"));
 return lines.join("\n");
}
function copyYesterdayReview(){markStageSave(93);copyText(yesterdayReviewText())}
