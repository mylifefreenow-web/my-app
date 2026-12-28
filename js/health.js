function healthPageHTML(){
 return appHeadHTML({title:"体調・睡眠"})+'<div class="pb-safe">'+conditionCardHTML()+sleepCardHTML()+'</div>';
}
function conditionCardHTML(){
 const todayRec=(data.conditionLogs||[]).find(x=>x.date===today());
 const score=todayRec?todayRec.score:0;
 return '<div class="card"><p>今日の体調スコア</p><div class="row-gap8">'
  +[1,2,3,4,5].map(n=>'<button type="button" class="chip'+(score===n?" on":"")+'" onclick="saveCondition('+n+')">'+n+'</button>').join("")
  +'</div><textarea id="cond-memo" aria-label="一言メモ" rows="3" class="full-top10" placeholder="一言メモ">'+esc(todayRec?todayRec.memo||"":"")+'</textarea>'
  +'<button type="button" class="btn primary full" onclick="saveCondition()">保存</button></div>';
}
function saveCondition(score){
 if(!Array.isArray(data.conditionLogs))data.conditionLogs=[];
 let rec=data.conditionLogs.find(x=>x.date===today());
 if(!rec){rec={id:uid(),date:today(),score:0,memo:""};data.conditionLogs.push(rec)}
 if(score)rec.score=score;
 const el=document.getElementById("cond-memo");if(el)rec.memo=el.value;
 save();toast("体調を保存しました");render();
}
function setAllHomeVisible(on){
 const layout=homeLayout();
 layout.widgets.forEach(x=>x.visible=on);layout.apps.forEach(x=>x.visible=on);if(on){if(!homeLayoutFits(layout)){toast("ここに広げる空きスペースがありません。周りのアイコンを移動してからお試しください。");return}}
 data.display=data.display||{};data.display.showOneWord=on;
 if(on){const dx=layout.widgets.find(x=>x.id==="datetime");if(dx)layout.widgets=[dx,...layout.widgets.filter(x=>x.id!=="datetime")]}
 data.homeLayout=layout;save();render();toast(on?"全てONにしました（一言・日付時刻含む）":"全てOFFにしました");
}
const DOCK_OPTIONS=[["homebtn","◯","ホーム"],["home","🏠","今日"],["timeline","🕐","履歴"],["quickadd","＋","追加"],["search","🔍","検索"]];
function dockTabs(){
 const valid=new Set([...DOCK_OPTIONS.map(x=>x[0]),...HOME_APPS.map(x=>x[0])]);
 let t=Array.isArray(data.dockTabs)?data.dockTabs.filter(id=>valid.has(id)):[];
 t=[...new Set(t)];
 if(t.length)return t.slice(0,4);
 return ["home","timeline","quickadd","search"];
}
function dockItem(id){
 const o=DOCK_OPTIONS.find(x=>x[0]===id);if(o)return o;
 const a=HOME_APPS.find(x=>x[0]===id);return a?[a[0],a[1],a[2]]:["home","🏠","今日"];
}
function dockHomeOnly(){data.dockTabs=["homebtn"];save();render();toast("ドックを◯ボタンだけにしました")}
function resetDockTabs(){data.dockTabs=["home","timeline","quickadd","search"];save();render();toast("ドックを初期設定に戻しました")}
function setDockTab(i,id){
 const t=dockTabs();
 if(!id){t.splice(i,1);data.dockTabs=t.length?t:["homebtn"];save();render();toast("ドックを変更しました");return}
 const j=t.indexOf(id);
 if(j>=0&&j!==i&&t[i])t[j]=t[i];else if(j>=0&&j!==i)t.splice(j,1);
 t[i]=id;data.dockTabs=t.filter(Boolean);save();render();toast("ドックを変更しました");
}
function widgetRoomHTML(){
 const layout=homeLayout();
 const row=(kind,id,name)=>{
  const it=layout[kind].find(x=>x.id===id);if(!it)return "";
  let badge="";
  if(kind==="apps"){
   const _sf=new Set();const vis=layout.apps.filter(x=>x.visible).filter(x=>{const f=typeof folderOf==="function"?folderOf(x.id):null;if(!f)return true;if(_sf.has(f.id))return false;_sf.add(f.id);return true});
   const _f=typeof folderOf==="function"?folderOf(id):null;
   const idx=_f?vis.findIndex(x=>{const ff=folderOf(x.id);return ff&&ff.id===_f.id}):vis.findIndex(x=>x.id===id);
   badge=idx>=0
    ?'<span class="inline-row"><button type="button" class="chip'+(idx===0?" chip-disabled":"")+'" '+(idx===0?"disabled":"")+' onclick="moveHomeLayoutItem(&#39;apps&#39;,&#39;'+id+'&#39;,-1)">左</button>'
     +'<b class="min-width-34">'+(Math.floor(idx/4)+1)+"-"+((idx%4)+1)+'</b>'
     +'<button type="button" class="chip'+(idx===vis.length-1?" chip-disabled":"")+'" '+(idx===vis.length-1?"disabled":"")+' onclick="moveHomeLayoutItem(&#39;apps&#39;,&#39;'+id+'&#39;,1)">右</button></span>'
    :'<span class="chip">非表示</span>';
  }
  let menu="";/*1x1のみ*/
  if(false&&kind==="apps"&&it.visible&&!(typeof folderOf==="function"&&folderOf(id))){
   menu='<div class="home-size-row">'+["1x1","1x2","2x2"].map(sz=>{
    const trial=JSON.parse(JSON.stringify(layout));trial.apps.find(v=>v.id===id).size=sz;
    const ok=homeLayoutFits(trial);
    return '<button type="button" class="chip'+((it.size||"1x1")===sz?" on":"")+'" '+(ok?"":"disabled")+' onclick="setHomeIconSize(\''+id+'\',\''+sz+'\')">'+sz.replace("x","×")+'</button>';
   }).join("")+(["1x2","2x2"].some(sz=>{const t=JSON.parse(JSON.stringify(layout));t.apps.find(v=>v.id===id).size=sz;return !homeLayoutFits(t)})?'<span class="home-size-note">空きスペース不足</span>':"")+'</div>';
  }
  return '<div class="widget-setting-row">'
   +'<span aria-label="ドラッグで並べ替え" class="widget-drag-handle" onpointerdown="startRowDrag(event,&#39;'+kind+'&#39;,&#39;'+id+'&#39;)">≡</span>'
   +'<span class="widget-move-btns"><button type="button" class="btn widget-move-btn" aria-label="'+esc(name)+'を上へ" onclick="moveHomeLayoutItem(\''+kind+'\',\''+id+'\',-1)">↑</button><button type="button" class="btn widget-move-btn" aria-label="'+esc(name)+'を下へ" onclick="moveHomeLayoutItem(\''+kind+'\',\''+id+'\',1)">↓</button></span>'
   +'<span class="widget-setting-name">'+esc(name)+'</span>'+badge+homeSwitchHTML(kind,id,it.visible,name)+'</div>'+menu;
 };
 const sec=(title,rows)=>'<div class="card"><h3>'+title+'</h3>'+rows+'</div>';
 const _seenF=new Set();
 const visApps=layout.apps.filter(x=>x.visible).filter(x=>{
  const f=typeof folderOf==="function"?folderOf(x.id):null;
  if(!f)return true;
  if(_seenF.has(f.id))return false;
  _seenF.add(f.id);return true;
 });
 let dock='<div class="widget-grid-row"><span class="widget-grid-corner"></span><div class="widget-grid-cols"><span>1</span><span>2</span><span>3</span><span>4</span></div></div>';
 for(let r=0;r<Math.ceil(visApps.length/4);r++){
  dock+='<div class="widget-grid-row"><span class="widget-grid-rownum">'+(r+1)+'</span>'
   +'<div class="widget-grid-cells">'
   +visApps.slice(r*4,r*4+4).map(x=>{
     const f=typeof folderOf==="function"?folderOf(x.id):null;
     if(f){const minis=f.items.slice(0,4).map(id=>{const aa=HOME_APPS.find(v=>v[0]===id)||[];return iosBadge(id,18)}).join("");
      return '<div class="widget-grid-cell"><div class="widget-folder-minis">'+minis+'</div><div class="widget-grid-label">'+esc(f.name||"フォルダ")+' ('+f.items.length+')</div></div>'}
     const a=HOME_APPS.find(v=>v[0]===x.id)||[];
     return '<div onclick="ui._hlId=\''+x.id+'\';render()" class="widget-preview-cell'+(ui._hlId===x.id?' cell-hl':'')+'"><div>'+iosBadge(x.id,30)+'</div>'+esc(a[2]||x.id)+'</div>'}).join("")
   +'</div></div>';
 }
 let h='<div class="widget-room">'+appHeadHTML({title:"ウィジェット"});
 const wrTab=ui.widgetRoomTab==="dock"?"dock":"widget";
 const tabBar='<div class="flex-row-gap wr-tab"><button type="button" class="btn'+(wrTab==="widget"?" primary":"")+' flex-1" onclick="ui.widgetRoomTab=&#39;widget&#39;;render()">ウィジェット</button><button type="button" class="btn'+(wrTab==="dock"?" primary":"")+' flex-1" onclick="ui.widgetRoomTab=&#39;dock&#39;;render()">ドック</button></div>';
 h+=tabBar+'<button type="button" class="btn full" onclick="ui._editMode=!ui._editMode;render()">'+(ui._editMode?'保存':'編集')+'</button><div class="widget-room-scroll">';
 if(wrTab==="widget"){const allOn=[...layout.widgets,...layout.apps].every(x=>x.visible)&&(data.display&&data.display.showOneWord===true);
  h+='<div class="widget-all-row"><span class="widget-all-label">すべて表示</span>'+homeSwitchHTML("all","all",allOn,"すべて表示")+'</div>';}
 const visW=layout.widgets.filter(x=>x.visible);
 const wSpan={datetime:4,morning:4,weather:2,now:2,water:2,progress:4,quickmemo:4};
 const wRow='<div class="widget-preview-row">'
  +(visW.length?visW.map(x=>'<div class="widget-preview-item'+((wSpan[x.id]||4)===2?' span2':' span4')+(ui._hlId===x.id?' cell-hl':'')+'"><span>'+esc((HOME_WIDGETS.find(w=>w[0]===x.id)||[])[1]||x.id)+'</span><small class="widget-preview-note">簡易表示</small></div>').join(""):'<span class="widget-preview-empty">ウィジェットなし</span>')
  +'</div>';
 const dockRows=Math.max(1,Math.ceil(visApps.length/4));
 if(wrTab==="widget"&&ui._hlId)h+=sec('選択中（十字キー）',row('apps',ui._hlId,(HOME_APPS.find(a=>a[0]===ui._hlId)||[])[2]||ui._hlId));
 if(wrTab==="widget")h+='<div id="widgetDock" class="widget-dock-fixed">'+wRow+dock+'</div>';
 if(wrTab==="widget"){
 h+=sec("ウィジェット",'<div class="widget-setting-row"><span class="widget-drag-handle">≡</span><span class="widget-setting-name">一言</span><label class="switch"><input type="checkbox" '+((data.display&&data.display.showOneWord===true)?"checked":"")+' onchange="data.display=data.display||{};data.display.showOneWord=this.checked;save();render()"><span class="track"></span></label></div>'+layout.widgets.map(x=>row("widgets",x.id,(HOME_WIDGETS.find(w=>w[0]===x.id)||[])[1]||x.id)).join(""));
 for(const[g,ids]of HOME_APP_GROUPS){
  h+=sec(g,layout.apps.filter(x=>ids.includes(x.id)).map(x=>row("apps",x.id,(HOME_APPS.find(a=>a[0]===x.id)||[])[2]||x.id)).join(""));
 }
 }
 const dt=dockTabs();
 const allOpts=[...DOCK_OPTIONS,...HOME_APPS.map(a=>[a[0],a[1],a[2]])];
 const preview='<div class="dock-preview'+(dt.length===1?" single":"")+'">'
  +dt.map(id=>{const o=dockItem(id);return '<div><div>'+(id==="homebtn"?'<span class="home-circle-ring small"></span>':iosBadge(id,30))+'</div><div class="dock-preview-label">'+esc(o[2])+'</div></div>'}).join("")+'</div>';
 const selectors=[0,1,2,3].map(i=>{const id=dt[i]||"";return '<div class="dock-select-row"><span class="dock-select-label">'+(i+1)+'番目</span><select class="flex-1" onchange="setDockTab('+i+',this.value)"><option value=""'+(id?"":" selected")+'>なし</option>'
  +allOpts.map(o=>'<option value="'+o[0]+'"'+(o[0]===id?" selected":"")+'>'+o[1]+' '+esc(o[2])+'</option>').join("")+'</select></div>'}).join("");
 if(wrTab==="dock")h+=sec("下ドック（プレビュー）",'<div class="dock-preview-sticky">'+preview+'</div>'+selectors+'<button type="button" class="btn full u-mt10"  onclick="resetDockTabs()">初期設定に戻す</button><button type="button" class="btn full u-mt10"  onclick="dockHomeOnly()">◯ボタンだけにする</button>');
 return h+'</div><div class="widget-room-bottom"><button type="button" class="btn full" onclick="go(&#39;home&#39;)">閉じる</button></div></div>';
}
function startRowDrag(ev,kind,id){
 ev.preventDefault();
 let lastY=ev.clientY;
 const move=e=>{const cy=e.touches?e.touches[0].clientY:e.clientY;if(e.cancelable)e.preventDefault();
  const dy=cy-lastY;
  if(Math.abs(dy)>18){moveHomeLayoutItem(kind,id,dy>0?1:-1);lastY=cy}
 };
 const up=()=>{window.removeEventListener("pointermove",move);window.removeEventListener("pointerup",up);window.removeEventListener("touchmove",move);window.removeEventListener("touchend",up)};
 window.addEventListener("pointermove",move);window.addEventListener("pointerup",up);window.addEventListener("touchmove",move,{passive:false});window.addEventListener("touchend",up);
}
function versionHTML(){
 return appHeadHTML({title:"バージョン"})
  +'<div class="card wrap-anywhere"><p>現在のバージョン: <b>'+APP_VERSION+'</b></p>'
  +'<button type="button" class="btn full update-now-btn" onclick="reloadFresh(this)">今すぐ更新</button>'
  +'<button type="button" class="btn full u-mt8"  onclick="go(&#39;kaigishitsu&#39;)">会議室を開く</button><button type="button" class="btn full u-mt8" onclick="go(&#39;audit&#39;)">監査室を開く</button>'
  +'<button type="button" class="btn full u-mt8"  onclick="copySpecSheet()">仕様書をコピー</button>'
  +'<button type="button" class="btn full u-mt8"  onclick="go(&#39;home&#39;)">閉じる</button></div>'
  +'<div class="card"><h3>今回の更新内容（'+APP_VERSION+'）</h3><p>'+esc((UPDATE_HISTORY[0]||[])[2]||"")+'</p></div>';
}
function searchBtnHTML(){
 return '<button type="button" class="setbtn searchbtn'+(tab==="search"?" on":"")+'" aria-label="横断検索" title="横断検索" onclick="go(\'search\')">🔍</button>';
}
/* ---------- 「？」ヘルプ（v3.8.1：説明は開いたときだけ表示） ---------- */
const HELP_TEXT={
 balance:"摂取は食事で入ったカロリー、消費は体を動かすために使った目安です。差し引きがマイナスなら、消費の方が多い日です。例：「あと300kcal」は、目安まであと300kcal食べられるという意味です。",
 weight:"733のように連続で打つと、73.3と自動で小数点が入ります。今日の分は、朝と夕方で変わっても確認なしで上書き更新できます。日付を選ぶと、過去の体重も記録できます（初期値は今日）。体重は毎日だいたい同じ時間に測ると比べやすくなります。1日で少し増減しても、水分などで変わるので、数日の流れを見てください。",
 trend:"直近の食事・運動・体重から、目標に近づいているかを見ます。✅は良い流れ、⚠️は見直すとよい点、ℹ️は知っておくとよいことです。数字は目安です。基礎代謝や運動消費も推定値なので、体調が気になるときは医師などに相談してください。",
 quickinput:"「書く」は気軽な一文で伝える方法です。例：「電気代 口座 5000」「自販機 缶コーヒー」「コンビニ タバコ 600」のように、品名・支払い方法・金額を書くと、カテゴリと口座を読み取ってお金に入れます。違ったら確認画面でタップして直せます。口座が書かれていないときは、確認画面で「支払いはどれ？」と聞きます。「明日 10時 予定」「散歩 20分」のような予定・運動も読み取れます。",
  countdown:"イベント・病院・注射・更新など、種類で対象にした予定を1年先まで見られます。予定の種類で、カウントダウンに入れるかどうかを変えられます。",
 schedRange:"今日・明日・1週間・今月・来月で絞って見られます。「予定」と「Todo（期限）」に分かれて出ます。Todoの○をタップすると完了になり、Todoページにも反映されます。期限切れのTodoは今日のところに出ます。下の＋で予定を追加し、予定をタップすると下から編集シートが開きます。",
 schedDateTime:"開始か終了の日付を押すとカレンダーが開きます。時刻は1時間ごとの横スクロール（今の時間から表示します）で時を選び、時を選ぶと「○時ちょうど（:00）」になり、分は下の「+15分／+30分／+45分」で足せます。選んでいる側（開始／終了）に入ります。時刻が決まっていない予定は「時刻なし」で大丈夫です。",
 schedRepeat:"同じ予定をくり返すときに使います。例：作業所Bなら「平日のみ」。祭日は表示しないをONにすると、祝日の回は予定に出ません。",
 schedKind:"よく使う種類は前に出てきます。種類で色とアイコンが決まります。病院・注射・更新などは、カウントダウンにも出せます。種類は設定で追加・変更できます。",
 mealTop:"下の＋を押すと、朝・昼・夜・間食を選ぶシートが開きます。選ぶと、その食事だけの入力シートが開きます。記録がある食事には✓と合計カロリーが出ます。記録をタップすると編集シートが開きます。",
 mealSet:"よく食べる組み合わせを1回で入れられます。例：作業所B弁当を押すと、お弁当・白米150g・味噌汁が入ります。入れた後に数量も変えられます。",
 mealFoods:"よく使う食品は前に出てきます。食品を押すと追加され、もう一度押すと数が増えます。＋／−で量を変えられます。一覧にないものは下の手動欄に食品名とkcalを入れてください。",
 mealStats:"直近7日・30日の平均です。記録のある日だけで平均するので、記録していない日は0kcalとして数えません。",
 exerciseKind:"有酸素は散歩やトレッドミルなど、続けて体を動かす運動です。軽作業は座ってお菓子の箱を折ったりチラシを数えたりする軽い作業で、時間は2時間・3時間・4時間の3択です。消費カロリーは1時間75kcalで計算します。筋トレは重さを使って筋肉に力を入れる運動です。下の＋を押して種類を選ぶと、その種類だけの入力シートが開きます。記録をタップすると編集シートが開きます。",
 exType:"実際に行った種目を選んでください。種目ごとに運動の強さが違うため、消費カロリーの目安も変わります。",
 exTime:"横スクロールで20分・30分・40分・60分から選べます。それ以上や25分のような端数は、下の小さな欄に直接入力してください。長く運動した日は、記録をもう1件追加しても大丈夫です。軽作業だけは、2時間・3時間・4時間の3択です。",
 exStrength:"重量は使った重さ、セット数はひとまとまりの回数、回数は1セットで何回したかです。例：20kgを10回×3セットなら、重量20・回数10・セット数3です。",
 exCalc:"消費カロリーは目安です。有酸素は運動の強さ・時間・体重から計算します。筋トレは、回数×セット数から運動した時間の目安を出し、重量の分も少し足して計算します。回数やセット数を増やすと消費も増えます。体重を記録すると、より合った目安になります。",
 exStats:"直近7日間の運動消費を7で割った、1日あたりの平均です。運動しなかった日も含めて計算します。",
 catAverage:"カテゴリごとの月平均です。表示している月より前の直近6か月のうち、記録のある月だけで平均します。例：電気代を3か月入力すると「月平均 4,200円（直近3か月）」と出て、今月が平均よりいくら多い・少ないかも分かります。記録が1か月分だけのときは「1か月分のみ」と表示します。年間の見通しでは、月平均×12の年間見込みと、月平均を少し切り上げて丸めた「翌年の月予算の目安」が出ます。翌年の予算を組むときの参考にしてください。",
 financeBalance:"アプリ内記録上の口座ごとの今のお金です。銀行やPayPayなど外部サービスの実残高を自動取得しているものではありません。収入で増え、支出で減ります。チャージや振替は、お金の置き場所が変わるだけなので、収入・支出には入りません。",
 foodBudget:"1か月の食費の上限を決めると、使った分と残りが見えます。例：予算20,000円で食費5,000円なら、残り15,000円です。残りは、あと食費に使う分として「実質あと使える額」から確保されます。使った食費は支出として既に引いているので二重にはなりません。0にすると予算なしになります。",
 financeRecord:"新規の記録は、間違えて記録しないよう種類（収入・支出・振替）も最初は何も選ばれていません。種類を選ぶと、金額・カテゴリ・口座の入力が出ます。収入は入ってきたお金、支出は使ったお金、振替は口座から口座へ移したお金です。例：銀行口座からPayPayへのチャージは振替です。",
 financeCategory:"何のためのお金かを選びます。新規の記録では、間違えて記録しないよう種類もカテゴリも最初は何も選ばれていません。よく使うカテゴリと口座は、使っていくうちに前に出てくるようになります。収入と支出のカテゴリは分かれているので、間違えにくくなっています。家賃・管理費（一括）は、内訳を入れると1件の引き落としとして記録されます。",
 financeAccount:"お金が入る口座、または出ていく口座を選びます。新規の記録では口座も最初は未選択で、品名（カテゴリ）・値段（金額）・支払い方法が足りないまま登録すると、ポップアップで足りないものを知らせます。残高が足りない支出や振替は、間違い防止のため登録できません。クレジットカードは後払いなので対象外です。",
 charge:"チャージは振替として記録します。業務スーパー・エコスとPASMOは現金のみ、PayPayは銀行口座からの手動チャージです。例：現金1,000円を業務スーパーに入れると、現金が1,000円減り、業務スーパーが1,000円増えます。使ったときは支出で記録してください。",
 shopping:"買い物カートは、買うものを先に入れておいて、買ったら支出として登録する欄です。開くと「どこで買いますか？」から始まり、店→品名・個数・金額→カテゴリ→確認の順に進みます。選択肢にない店は「その他」を押して店名を入力できます。個数は1〜5個から選べ、金額は個数に合わせてその場で合計されます。例：「コンビニ・あんぱん2個・120円・食費」。確認画面で「食費に240円計上します」と出て、「決定」を押すとお金へ記録されます。品名の横の削除ボタンで消せます。",
 memoPin:"ピン留めすると、大切なメモが上の「ピン留め」に集まります。★4つ以上の重要なフォルダとメモは、メモページを開いたらすぐ見える上の「重要」に出ます（折りたたみの中には隠れません）。",
 memoDue:"メモに期限を付けると、そのメモがTodoリストにも出ます（「メモ」の印つき）。メモ自体は消えません。Todo側で完了にチェックを入れると、メモ側にも「完了」が付きます。期限を外すとTodoからは消えます。予定ページ・ホーム・朝の確認リスト・バッジにも一緒に出ます。",
 memoLock:"ロックすると、間違って編集・移動・削除できなくなります。パスワードではありません。「ロック解除」を押すと、いつでも解除できます。",
 memoArchive:"アーカイブは、消さずに普段の一覧から隠す場所です。あとで戻せます。もう要らないものはゴミ箱へ入れてください。",
 memoTools:"文字を選んで太字・色・見出し・箇条書きなどを付けられます。「日付」と「時刻」ボタンは今日の日付と今の時刻を入れます。入力すると自動で保存されます。",
 todoDue:"期限を入れると、期限切れ・今日まで・明日までが分かりやすく出ます。期限の時刻も予定と同じチップで入れられます（時刻なしでも大丈夫です）。期限のあるTodoは予定ページにも「Todo（期限）」として出て、どちらで完了にしても連動します。期限を付けたメモも「メモ」の印つきでここに出ます。タップするとメモが開き、完了チェックはメモ側にも反映されます。決まっていないものは「期限なし」で大丈夫です。",
 todoStars:"★が多いほど大切なTodoです。重要度順に並べ替えると、★の多いものが上に来ます。同じ星をもう一度押すと解除できます。",
 contactFolder:"連絡先はフォルダの中に作ります。病院・ヘルパー事業所・訪問看護・作業所B・市役所・スーパー・薬局のフォルダを用意しています。住所・営業時間・担当者・URL・片道の運賃も入れられます（往復は×2で自動表示）。フォルダは後から増やせます。",
 settingsProfile:"生まれ年・身長・体重・目標体重から、摂取カロリーの目安を計算します。体重が変わったら、ホームか設定で記録し直してください。都道府県・市区町村を入れると、ホームにその場所の今日の天気が出ます。天気の取得のときだけ、県・市の名前が天気サービス（Open-Meteo）に送られます。住所の番地までは入れないでください。",
 weather:"プロフィールの都道府県・市区町村の天気です。ウェザーニュースのデータではなく、無料の天気サービス（Open-Meteo）から取得します。今の天気と気温が出て、「1時間ごとの天気を見る」を押すと、時刻・天気・降水量と降水確率・気温・風の表が開き、横にスクロールできます。結果は端末の中に保存して3時間は再利用するので、毎回は通信しません。右のボタンで今すぐ更新できます。通信できないときは、前回の天気か、短い案内が出ます。",
 initialBalance:"アプリを使い始めた時点で、各口座にあった金額です。例：財布に3,000円あったら、現金の初期残高は3,000円です。あとの収入・支出で残高が変わります。",
 backup:"記録はこの端末の中に保存されます。バックアップを保存しておくと、機種変更や間違って消したときに復元できます。保存したときは予定・食事・運動・お金などの件数が出て、復元したときに同じ件数か比べます。中身の照合番号も一緒に入るので、ファイルが壊れていないかも分かります。復元すると今の記録と置き換わりますが、復元前の記録は端末の中に控えとして残るので、間違えたら「復元前の控えに戻す」で戻せます。",
 trash:"ゴミ箱のものは元に戻せます。削除から30日たつと自動で完全に削除され、戻せなくなります。",
 categories:"カテゴリや種目は追加・名前変更・非表示・削除ができます。使われているものは、過去の記録を守るため削除ではなく非表示になります。",
 memoImportant:"★4つ以上のフォルダやメモがここに集まります。大切なものに★を付けると、後から探しやすくなります。",
 stars:"★が多いほど大切という印です。重要度順に並べ替えると、★の多いものが上に来ます。同じ星をもう一度押すと解除できます。",
 quick:"よく使う記録を1回押すだけで登録できます。例：「作業所B弁当」を押すと、今日の昼ごはんに登録されます。間違えたら、表示される「取り消す」で戻せます。「編集」で追加・削除もできます。",
 progress:"今日の食事・運動・体重・予定が済んだかどうかです。緑の丸が済んだもの、グレーがまだのものです。押すとそのページへ行けます。予定は、今日の予定を全部完了にすると緑になります（予定がない日も緑です）。下のメニューの赤い数字は、まだ済んでいない件数です。記録したり完了にしたりすると消えます。食事は朝10時・昼14時・夜21時を過ぎて未記録の分、運動は17時を過ぎて未記録のときに出ます。水分は17時を過ぎて目標の半分未満のとき、下のメニューの運動バッジに1つ増えます（水の記録は運動ページにあります）。今日の進み具合では、運動が済んでいれば運動に赤い数字は付けず、「水」と「水不足」で理由が分かるようにします。",
 nightDark:"オンにすると、22時から朝6時まで画面が自動で暗くなります。iPhone自体のダークモードとは別に働きます。朝になると元の表示に戻ります。",
 fontSize:"アプリ全体の文字の大きさです。「普通」を真ん中に、小さい側2段階・大きい側2段階の5段階から選べます。疲れた日や夜は大きい側が読みやすくなります。メモ帳の文字サイズは、メモの設定で別に変えられます。",
 water:"1日の水分の目安です。最新の体重×約30ml（65歳以上は約25ml）を、コップ1杯200mlで割って杯数にしています。例：65kgなら約1,950mlで10杯が目安です。体重が未記録のときは一般的な目安として8杯を表示します。食事からも水分は取れるので、無理に飲み切る必要はありません。医師から水分量の指示がある場合は、そちらを優先してください。かんたん入力に「水 1杯」「水飲んだ」と書いても記録できます。",
 deepLink:"ホーム画面のアイコンは「MY LIFE」本体の1つだけにしてください。実機で確認したところ、「かんたん入力」など別のアイコンを増やすと記録の保存場所がアイコンごとに分かれ、別アイコンで記録しても本体には出ませんでした。本体へ送ることもできません。かんたん入力は入力補助なので、MY LIFE本体の中で使ってください。記録・保存は本体側にまとまります。別アイコンを作ってしまったら、そのアイコンでは記録せず削除してください。本体の記録には影響しません。",
 streak:"食事・運動・体重・水のどれかを記録した日が、何日続いているかです。どれか1つで大丈夫です。例：水を1杯記録するだけでも、その日は記録した日になります。夕方になっても今日の記録がないときは、途切れそうなことをお知らせします。",
 weekly:"先週（月曜〜日曜）の体重の変化・運動した回数・食費・収支をまとめたものです。日曜の夜から月曜の朝にかけては、ホームに大きく出ます。それ以外の日は、開閉式の中でいつでも見られます。",
 fixedCost:"家賃・管理費・サブスクなど、毎月同じ金額の支払いを見つけたら提案します。直近の月と、その前2か月のうちどちらかで同額だったものだけです。電気代のように金額が変わるものは提案しません。勝手に記録はせず、「記録する」を押したときだけお金に入ります。「今月はしない」を押すと、その月はもう出ません。",
 forecast:"月末の合計残高の見通しです。今の合計残高から、残りの日数分の支出ペース（家賃・サブスクなどの固定費を除いた、今月の1日あたりの支出）と、まだ記録していない固定費の提案分を引いて計算します。これから入る収入は入れていないので、少し厳しめの目安です。例：あと10日で1日1,000円ペースなら、約10,000円減る見込みです。",
 globalSearch:"メモ・予定・お金・連絡帳・Todoをまとめて探せます。例：「タバコ」と入れると、メモもお金の記録も出ます。結果を押すと、その記録の画面へ移動します。ひらがなとカタカナの違いは気にしなくて大丈夫です。",
 backupReminder:"最後にバックアップしてから7日以上たつと、ホームでお知らせします。記録はこの端末の中だけにあるので、月に1回くらいのバックアップが安心です。バックアップを保存すると、お知らせは消えます。",
 setupGuide:"残高・プロフィール（生まれ年・身長・今の体重・目標体重・県・市）・食費予算・生活保護費の内訳・返済の元金を、かんたん入力で一問一答で順番に入れる入口です。県・市はトップ画面の天気に、生活保護費の内訳は使えるお金の計算に使います。終わっていない項目だけが出て、全部終わると入口は消えます。スキップもでき、設定からいつでも再実行できます。例：現金の残高に3000と入れると、現金残高が3,000円に合います。",
 aboutApp:"バージョンとビルド（作られた日時）、最後に保存できた時刻、記録がこの端末に保存できているか、保存容量の目安が見られます。「更新を確認して再読み込み」は、古い画面が残っているときに、キャッシュを避けて読み直すボタンです。画面右上のバージョン番号の下にある「更新」ボタンでも同じことができます。押すと「アップデート中です」と出て、読み直したあとに「更新完了」と今のバージョンが表示されます。バージョンが変わっていないときは、そのことも表示されます。どちらも記録は消えません。",
 errorLog:"実機で出たエラーの記録です。日時と内容が新しい順に並びます。個人情報は入れない形で保存され、バックアップにも含まれません。直してほしいときは「コピーする」でコピーして、モコのチャットに貼ってください。",
 updateHistory:"これまでの主な更新を、西暦の日付つきで新しい順にまとめた記録です。過去にこんな作業をしました、という振り返り用です。「コピーする」で記録全体をコピーして、他の場所に貼り付けられます。",
 manual:"各ページの使い方を短くまとめた取説です。項目ごとの細かい説明は、各画面の「？」ボタンでも見られます。",
morning:"朝に、体重・水・今日の予定・Todoをまとめて確認するリストです。予定とTodoは分けて出ます。体重と水はその場で記録でき、Todoは○で完了にできます。全部済むとホームから消えます。下のメニューの赤い数字（バッジ）とも連動しています。",
exportText:"月のお金（収入・支出・カテゴリ別・口座残高）と体重の推移を、文章でコピーできます。メモアプリやChatGPTに貼り付ける用です。金額や体重が含まれるので、送る前に確認してください。",
myos:"週の振り返りを、My OS（自分だけのWikipedia）の記録に貼れる一文に変換します。コピーしてMy OSの記録欄に貼ると、年表にも反映されやすい形になっています。",
deviceCheck:"音声入力やドラッグなど、実機でしか分からない動作の確認リストです。試せたら「確認する」を押してチェックしてください。チェックは保存されます。",
hogo:"生活保護費の内訳です。家賃扶助と生活扶助を入れると、合計が支給額になります。例：家賃扶助40,000円＋生活扶助70,000円＝110,000円。管理費の目安は、家賃と一緒に引き落とされる管理費のいつもの金額です。収入の記録は今まで通り「生活保護費」1件で大丈夫です。",
debt:"お金の返済タブです。元金に対して、返済した分が何％か、残りいくらかが見られます。利息はなしで計算します。個人の目安としてだけ記録し、家計簿・残高・他のデータには反映されません。シミュレーションでは、毎月いくら返したら何年何ヶ月で終わるか、逆に何ヶ月で返したい場合の毎月額が分かります。",
savings:"貯金（目安入力）の独立ページです。項目ごとに名前・現在の金額・毎月の目安・メモを入れて、金額を直接上書きします。合計、3ヶ月後・6ヶ月後・1年後・2年後の見込みと棒グラフ、目標額に対する達成率・あといくら・何ヶ月で届くかが見られます。項目の＋1,000円で現在の金額にすぐ足せます。最終更新日から30日以上たつと「更新が古いです」と出ます。並びは更新日順・金額順に切り替えられます。追加・編集シートは×閉じるで保存せずに戻れます。入出金履歴はなく、他機能・他データとは非連携です。",
usableMoney:"使えるお金は、今月の収入（生活保護費＋作業所B工賃など）から、必須の家賃と管理費を引いた金額です。例：110,000円−家賃・管理費45,000円＝65,000円。工賃が入るとその分増えます。家賃・管理費や生活保護費がまだ記録されていない月は、予算タブの内訳を使った見込みとして表示します。「あと残る額」は、使えるお金から家賃・管理費以外の支出を引いた額です。そこから、電話・ガス・ネット・サブスクなど登録済み引き落とし日の今月これから来る分と、食費予算の残り（予算−今月の食費）を確保したものが「実質あと使える額」です。家賃・管理費は使えるお金で既に引いているので二重には引きません。既に支出として記録済みの分も二重に引きません。カテゴリ別の％は、この使えるお金に対する割合です。画面では「実質あと使える額」と金額だけを表示し、タップすると内訳（使えるお金・あと残る額・引き落とし予定・食費予算の残り）が開きます。もう一度タップすると閉じます。",
bento:"予定に作業所Bがある日は、昼ごろホームで「作業所B弁当を記録する？」と提案します。押すと今日の昼ごはんに登録されます。昼を記録済みの日や、「今日はしない」を押した日は出ません。",
tobacco:"メモに「タバコ」と入っている支出を集めた集計です。カテゴリが雑費以外でも集計に入ります。かんたん入力に「コンビニ タバコ 600」と入れると、そのまま記録されてここに出ます。今月の回数・金額、買った日の一覧、月ごとの推移、平均で何日に1回買っているか、月平均の回数・金額、前回買ってからの日数が見られます。月平均は、最初の記録の月から今月までの月数で割った目安です。",
vending:"メモに「自販機」と入っている支出を集めた集計です。カテゴリが食費以外でも集計に入ります。かんたん入力に「自販機 コーヒー 現金 120」と入れると、そのまま記録されてここに出ます。今月の回数・金額、買った日の一覧、月ごとの推移、平均で何日に1回買っているか、月平均の回数・金額、前回買ってからの日数が見られます。月平均は、最初の記録の月から今月までの月数で割った目安です。",
debit:"毎月の引き落とし日を登録しておくと、あと何日かと、引き落としできるかが見えます。例：「家賃・管理費・毎月27日・45,000円・銀行口座」。電話・ガス・ネット・サブスクなども登録しておくと、今月これから来る分が「実質あと使える額」から確保されます。金額は目安で大丈夫です。実際の支払いは、引き落とされたらお金に支出として記録してください。記録済みの分は二重に引かれません。",
eve:"明日、種類が注射・病院の予定があると、前日にホームと朝の確認リストでお知らせします。例：「明日は注射の日」。準備や持ち物の確認に使ってください。",
sleep:"寝た時刻と起きた時刻から睡眠時間を計算します。「今寝る」を押しておくと、起きたときに「今起きた」で1回で記録できます。時刻を直接入れて保存することもでき、記録は編集・削除できます。週の振り返りに平均睡眠時間が出ます。",
receiptPaste:"「撮影して読み取る」を押すとカメラ画面が開きます。レシート全体を枠に入れて、枠が緑になって「撮影可能です」と出たら撮影してください。枠の色は明るさなどからの目安です。カメラが使えないときは、従来の写真選択に案内します。写真を選ぶ形でも、この端末のブラウザの中で文字を読み取り、この端末のブラウザの中で文字を読み取り、品名・カテゴリ・金額の確認一覧を自動で作ります。最初だけ読み取り部品と言語データを通信で読み込むため、少し時間がかかります。写真は外部に送られません。読み取りは完璧ではないので、1つずつ確認・修正・削除してから、まとめてお金に記録してください。記録ボタンの近くに「支払い方法」を大きく表示します。レシートの「現金」「お預かり」「PayPay」「クレジット」などの文字や店名から支払い方法を推定し、推定した場合はその旨を表示します。分からないときは、記録前に支払い方法を選ぶよう案内します。合計と記録後の残高も出て、残高が足りないときは案内が出ます。うまく読めないときは、明るい場所でレシート全体をまっすぐ大きく撮り直してください。文章を貼る形も予備として残しています。",
chatgpt:"記録を文章にまとめてコピーします。ChatGPTに貼り付けると、その内容が外部に送られます。金額や体重も含まれるので、送る前に確認してください。"
};
function helpBtn(id){
 return '<button type="button" class="helpbtn" aria-label="説明を開く" aria-expanded="false" onclick="toggleHelp(\''+id+'\',event)">？</button>';
}
function helpBox(id){
 return '<div class="helpbox" id="help-'+id+'" role="note">'
  +readableHTML(HELP_TEXT[id.split("--")[0]]||"","help-readable")+"</div>";
}
function toggleHelp(id,ev){
 if(ev){ev.preventDefault();ev.stopPropagation()}
 const box=document.getElementById("help-"+id);if(!box)return;
 const open=box.classList.toggle("open");
 if(open){const d=box.closest?box.closest("details"):null;if(d)d.open=true}
 const btn=ev&&ev.currentTarget?ev.currentTarget:null;
 if(btn&&btn.setAttribute)btn.setAttribute("aria-expanded",open?"true":"false");
}
function drawerItemHTML(icon,name,sub,onclick,active,badge,homeId,homeKind){
 let sw="";
 if(homeId){
  const layout=homeLayout();
  const kind=homeKind||"apps";
  const it=layout[kind].find(x=>x.id===homeId);
  if(it)sw=homeSwitchHTML(kind,homeId,it.visible,name);
 }
 return '<div class="drawer-item'+(active?" on":"")+'">'
  +'<button type="button" class="drawer-main" onclick="'+onclick+'">'
  +'<span class="rel-flexnone">'+iosBadge(homeId||({"1日のタイムライン":"timeline","横断検索":"search"}[name]||"quickadd"),29)+(badge?'<span class="drawer-badge">'+badge+'</span>':"")+'</span><span class="grow">'+esc(name)
  +(sub?'<small>'+esc(sub)+'</small>':"")+'</span>'
  +'<span class="chev">›</span></button>'+sw+'</div>';
}
function drawerHTML(){
 const bd=navBadges();
 const overdue=allTodoItems().filter(t=>!t.done&&t.due&&t.due<today()).length;
 const subs={home:"今日のバランス",schedule:"予定・カウントダウン",meal:"朝・昼・夜・間食",
  exercise:bd.water?"有酸素・筋トレ・水分":"有酸素・筋トレ",finance:"残高・引き落とし",
  memotodo:overdue?"メモ帳・Todo（期限切れ "+overdue+"件）":"メモ帳・やることと期限",
  contacts:"電話番号とフォルダ",settings:"体重とプロフィール"};
 let h='<div class="drawer-wrap'+(ui._drawerShown?" open":"")+'" id="drawer-wrap">'
  +'<div class="drawer-bg" onclick="closeDrawer()"></div>'
  +'<aside class="drawer" aria-label="メニュー">'
  +'<div class="drawer-head"><div class="logo">M</div><div><b>MY LIFE</b><small>'+APP_VERSION+'</small></div>'
  +'<button type="button" class="drawer-close drawer-pin-btn" aria-label="固定" id="drawer-pin" onclick="toggleDrawerPin()">固定</button><button type="button" class="drawer-close" aria-label="メニューを閉じる" onclick="closeDrawer()">✕</button></div><div class="drawer-drag" onpointerdown="startDrawerDrag(event)"></div>'
  +'<div class="drawer-item"><button type="button" class="drawer-main" onclick="location.href=\'arrange-lab.html?v='+APP_VERSION+'\'"><span class="rel-flexnone">'+iosBadge("widgetroom",29)+'</span><span class="grow">ウィジェット2<small>配置プリセットのテスト</small></span><span class="chev">›</span></button><label class="switch"><input type="checkbox" '+((!data.display||data.display.showWidget2!==false)?"checked":"")+' onchange="data.display=data.display||{};data.display.showWidget2=this.checked;save();render()"><span class="track"></span></label></div>'
  +'<div class="drawer-item"><span class="rel-flexnone">'+iosBadge("now",29)+'</span><span class="grow">日付・時刻<small>壁時計風ウィジェット</small></span><label class="switch"><input type="checkbox" '+((!data.display||data.display.showDateTime!==false)?"checked":"")+' onchange="data.display=data.display||{};data.display.showDateTime=this.checked;save();render()"><span class="track"></span></label></div>'
  +'<div class="drawer-sec">メニュー</div>';
 const _presetNames=(()=>{try{const a=JSON.parse(localStorage.getItem("mylife-arrange-lab")||"null");return a?(a["icons"+String(a.active||"slotA").slice(-1)]||a.iconsA||null):null}catch(e){return null}})();for(const[id,icon,name]of TABS.filter(t=>!_presetNames||_presetNames.includes(t[2])||t[0]==="home").filter(t=>t[0]!=="settings"&&t[0]!=="settings2")){
  const active=id==="memotodo"?(tab==="memo"||tab==="list"||tab==="todo"):tab===id;
  const badge=id==="memotodo"?bd.todo:bd[id];
  if(id==="home"){h+='<div class="drawer-item'+(active?" on":"")+'"><button type="button" class="drawer-main" onclick="drawerGo(\'home\')">'+'<span class="rel-flexnone">'+iosBadge("home",29)+(badge?'<span class="drawer-badge">'+badgeLabel(badge)+'</span>':"")+'</span><span class="grow">一言<small>ホームの一言</small></span>'+'<span class="chev">›</span></button><label class="switch"><input type="checkbox" '+((data.display&&data.display.showOneWord===true)?"checked":"")+' onchange="data.display=data.display||{};data.display.showOneWord=this.checked;save();render()"><span class="track"></span></label></div>';continue}
  h+=drawerItemHTML(icon,name,subs[id]||"","drawerGo('"+id+"')",active,badge?badgeLabel(badge):"",id==="memotodo"?"memo":id);
 }
 h+='<div class="drawer-sec">ウィジェット</div>'
  +drawerItemHTML("🌅","朝の確認リスト","あと"+morningRemaining()+"件（体重・水・予定・Todo）","openMorning()",tab==="home"&&ui.homeOpen==="morning",badgeLabel(morningRemaining()),"morning","widgets")
  +drawerItemHTML("🌤️","天気","1時間ごとの天気","drawerWeather()",false,"","weather","widgets")
  +drawerItemHTML("🕐","NOW","次の予定","drawerGo('schedule')",tab==="schedule","","now","widgets")
  +drawerItemHTML("💧","水","今日の水分","drawerGo('exercise')",tab==="exercise","","water","widgets")
  +drawerItemHTML("📊","今日の進み具合","今日の達成状況","drawerGo('home')",false,"","progress","widgets")
  +drawerItemHTML("📝","クイックメモ","すぐ書けるメモ","drawerGo('home')",false,"","quickmemo","widgets")
  +'<div class="drawer-sec">その他</div>'
  +drawerItemHTML("🌡️","体調・睡眠","体調スコアと睡眠","drawerGo('health')",tab==="health","","health")
  +drawerItemHTML("📈","傾向と対策","食事・運動・体重の判定","drawerGo('trend')",tab==="trend","","trend")
  +drawerItemHTML("🕐","1日のタイムライン","予定・食事・運動・お金","drawerGo('timeline')",tab==="timeline","")
  +drawerItemHTML("🔍","横断検索","メモ・予定・お金・連絡帳・Todo","drawerGo('search')",tab==="search","")
  +drawerItemHTML("✏️","かんたん入力","短い言葉で記録","drawerGo('quickinput')",tab==="quickinput","","quickinput")
  +drawerItemHTML("📒","簡易家計簿","目安の計算・コピー","drawerGo('budget')",tab==="budget","","budget")
  +drawerItemHTML("🐷","小口現金","現金の使いすぎ管理","drawerGo('hesokuri')",tab==="hesokuri","","hesokuri")
  +'<div class="drawer-sec">プロフィール/設定</div>'
  +drawerItemHTML("⚙️","プロフィール","体重とプロフィール","drawerGo('settings')",tab==="settings"&&ui.profilePage,"","settings")
  +drawerItemHTML("⚙️","設定","バックアップ・アプデ記録","drawerGo('settings2')",tab==="settings"&&!ui.profilePage,"","settings2")
  +'<p class="drawer-foot">記録はこの端末の中に保存されます。<br>右のスイッチでホームへの表示を切り替えられます。</p>'
  +'</aside></div>';
 return h;
}
function renderDrawer(){
 if(ui._keepDrawerDOM)return;
 const root=$("drawer-root");if(!root)return;
 root.innerHTML=ui.drawerOpen?drawerHTML():"";
}
/* v10.3.12: シート／メニューが開いている間だけ背景スクロールを止める */
function syncSheetScrollLock(){
 const app=$("app");
 const open=!!(ui.drawerOpen||(app&&app.querySelector&&app.querySelector(".app-sheet:not(.heso-sheet),.mm-overlay,.photoviewer")));
 const fullSheet=!!(ui.quickAdd||ui.finBalanceOpen||ui.folderOpen||ui.dupCheck||(app&&app.querySelector&&app.querySelector(".app-sheet.fin-full,.app-sheet.sched-full,.app-sheet.full-select,.quickadd-full,#fin-balance-panel,details.acc.fin-page[open]")));
 if(document.documentElement&&document.documentElement.classList)document.documentElement.classList.toggle("full-sheet-open",fullSheet);
 if(document.documentElement&&document.documentElement.classList)document.documentElement.classList.toggle("sheet-open",open);
 if(document.body&&document.body.classList)document.body.classList.toggle("sheet-open",open);
 if(document.body&&document.body.style)document.body.style.overflow=open?"hidden":"";
}
function openDrawer(){
 ui.drawerOpen=true;ui._drawerShown=false;
 renderDrawer();syncSheetScrollLock();
 const show=()=>{ui._drawerShown=true;const w=$("drawer-wrap");if(w&&w.classList)w.classList.add("open")};
 if(typeof requestAnimationFrame==="function")requestAnimationFrame(()=>requestAnimationFrame(show));
 else show();
}
function closeDrawer(){if(ui.drawerPinned)return;
 if(!ui.drawerOpen)return;
 ui._drawerShown=false;
 const w=$("drawer-wrap");if(w&&w.classList)w.classList.remove("open");
 setTimeout(()=>{if(!ui._drawerShown){ui.drawerOpen=false;renderDrawer();syncSheetScrollLock()}},280);
}
function drawerGo(t){go(t)}
function drawerWeather(){ui.weatherOpen=true;go('home')}
if(window.addEventListener)window.addEventListener("keydown",e=>{
 if(e.key==="Escape"&&ui.drawerOpen)closeDrawer();
});
function goManage(kind){ui.openManage=kind;tab="settings";render();const el=document.getElementById("manage-"+kind);if(el)el.scrollIntoView({behavior:reduceMotionOn()?"auto":"smooth",block:"start"})}
/* v10.12.4: 固定費と違い削る努力ができる食費・コンビニ・タバコだけ、
   お金のカテゴリ・履歴で絵文字を付けて気づきやすくする。他は文字だけのまま */
function finHighlightEmoji(name,memo){
 const n=String(name||"").trim(),m=String(memo||"");
 if(n==="タバコ"||/タバコ|たばこ|煙草/.test(m))return "🚬";
 if(n==="コンビニ"||/コンビニ|セブンイレブン|セブン-イレブン|ファミリーマート|ファミマ|ローソン|ミニストップ|デイリーヤマザキ|ニューデイズ|NewDays/i.test(m))return "🏪";
 if(n==="食費")return "🍚";
 return "";
}
function finCatLabel(cat,memo){
 if(!cat)return "その他";
 const e=finHighlightEmoji(cat.name,memo);
 return (e?e+" ":"")+esc(cat.name);
}
function chips(items,sel,fn,cls,highlightFin){
 return '<div class="chips'+(cls?" "+cls:"")+'">'+items.map(i=>{
  const e=highlightFin?finHighlightEmoji(i.name,""):"";
  return '<button type="button" class="chip'+(sel===i.id?" on":"")+'" style="--c:'+(i.color||"#c05a55")+'" onclick="'+fn+"('"+i.id+"')\">"+(e?e+" ":"")+esc(i.name)+"</button>";
 }).join("")+"</div>";
}
/* ---------- v5.8.0: よく使う順・夜の自動ダーク・入力途中の下書き・長押しメニュー ---------- */
function usageMap(kind){
 if(!data.usage||typeof data.usage!=="object"||Array.isArray(data.usage))data.usage={};
 if(!data.usage[kind]||typeof data.usage[kind]!=="object"||Array.isArray(data.usage[kind]))data.usage[kind]={};
 return data.usage[kind];
}
function bumpUsage(kind,id){
 if(!kind||!id)return;
 const m=usageMap(kind),cur=m[id]||{n:0,last:0};
 cur.n=(Number(cur.n)||0)+1;cur.last=Date.now();m[id]=cur;
}
function usageScore(kind,id){
 const m=(data.usage&&typeof data.usage==="object")?data.usage[kind]:null;
 const cur=m&&typeof m==="object"?m[id]:null;
 if(!cur)return 0;
 const n=Number(cur.n)||0,last=Number(cur.last)||0;
 const days=last?Math.max(0,(Date.now()-last)/864e5):999;
 return n/(1+days/30);
}
function sortByUsage(items,kind){
 return items.map((x,i)=>[x,i])
  .sort((a,b)=>usageScore(kind,b[0].id)-usageScore(kind,a[0].id)||a[1]-b[1])
  .map(p=>p[0]);
}
function applyNightTheme(now){
 try{
  const theme=(typeof bgTheme==="function")?bgTheme():"standard";
  const hour=(now instanceof Date?now:new Date()).getHours();
  const night=hour>=22||hour<6;
  const auto=!data.display||data.display.autoNightDark!==false;
  const dark=theme==="dark"||(auto&&night);
  const root=document.documentElement;
  if(dark){root.dataset.theme="dark";root.dataset.bgTheme="dark"}
  else if(root.dataset){delete root.dataset.theme;root.dataset.bgTheme=theme}
  const meta=document.querySelector&&document.querySelector('meta[name="theme-color"]');
  if(meta)meta.setAttribute("content",dark?"#000000":"#d3e0ee");
 }catch(e){}
}
function setAutoNightDark(v){
 if(!data.display||typeof data.display!=="object")data.display={};
 data.display.autoNightDark=!!v;save();applyNightTheme();
 toast(v?"夜は自動で暗くします（22時〜朝6時）":"夜の自動ダークをオフにしました");render();
}
/* 入力途中の下書き（家計簿・予定・食事・運動・連絡帳・メモ。新規も編集途中も対象） */
const DRAFT_LABELS={fin:"お金",sched:"予定",meal:"食事",ex:"運動",contact:"連絡帳",memo:"メモ",memoEdit:"メモ（編集中）"};
function draftsData(){
 if(!data.drafts||typeof data.drafts!=="object"||Array.isArray(data.drafts))data.drafts={};
 return data.drafts;
}
function getDraft(kind){
 const d=draftsData()[kind];
 return d&&typeof d==="object"&&d.form&&typeof d.form==="object"?d:null;
}
function clearDraft(kind){
 const d=draftsData();
 if(d[kind]){delete d[kind];save()}
 if(ui._draftRestored===kind)ui._draftRestored="";
 if(ui._draftSnap)for(const k of Object.keys(ui._draftSnap))if(k.indexOf(kind+":")===0)delete ui._draftSnap[k];
}
function draftSnapSet(kind,form){
 try{ui._draftSnap=ui._draftSnap||{};if(form&&form.id)ui._draftSnap[kind+":"+form.id]=JSON.stringify(form)}catch(e){}
}
function draftForEdit(kind,id){
 const dr=getDraft(kind);
 return dr&&dr.form.id===id?JSON.parse(JSON.stringify(dr.form)):null;
}
function draftDirty(kind,f){
 if(!f)return false;
 if(kind==="contact")return !!(String(f.name||"").trim()||String(f.phone||"").trim()||String(f.address||"").trim()||String(f.hours||"").trim()||String(f.person||"").trim()||String(f.url||"").trim()||String(f.memo||"").trim()||String(f.closure||"").trim()||String(f.departure||"").trim()||String(f.fareOneWay??"").trim()||f.stars);
 if(kind==="memo")return !!(String(f.title||"").trim()||(f.items&&f.items.length));
 if(kind==="memoEdit")return !!f.id;
 if(kind==="fin")return !!(String(f.amount||"").trim()||String(f.rent||"").trim()||String(f.kanri||"").trim()||String(f.memo||"").trim()||f.categoryId||f.accountId||!!f.type);
 if(kind==="sched")return !!(String(f.title||"").trim()||String(f.memo||"").trim()||f.time||f.endTime||f.allDay||(f.repeat&&f.repeat!=="none")||f.skipHolidays||f.color||f.date!==today());
 if(kind==="meal")return !!(f.items&&f.items.length);
 if(kind==="ex"){
  const first=data.exTypes.find(t=>!t.archived&&t.kind===f.kind);
  return Number(f.minutes)!==20||!!String(f.loadKg||"").trim()||Number(f.sets)!==3||Number(f.reps)!==10||(first&&f.typeId!==first.id);
 }
 return false;
}
function persistDrafts(){
 try{
  if(ui.finFormOpen&&ui.finForm)syncFinForm();
  if(ui.schedFormOpen&&ui.schedForm)syncSchedInputs();
  if(ui.exFormOpen&&ui.exForm)syncExForm();
  if(ui.contactFormOpen&&ui.contactForm&&typeof syncContactForm==="function")syncContactForm();
  if(ui.memoCreate&&typeof document!=="undefined"){const el=document.getElementById("memo-create-title");if(el)ui.memoCreate.title=el.value}
 }catch(e){}
 const d=draftsData();let changed=false;
 const forms={fin:ui.finFormOpen?ui.finForm:null,sched:ui.schedFormOpen?ui.schedForm:null,
  meal:ui.mealView==="form"?ui.mealForm:null,ex:ui.exFormOpen?ui.exForm:null,
  contact:ui.contactFormOpen?ui.contactForm:null,memo:ui.memoCreate||null,
  memoEdit:(ui.memoView==="edit"&&ui.editNoteId)?{id:ui.editNoteId}:null};
 for(const kind in forms){
  const f=forms[kind];
  if(!f)continue;
  const copy=JSON.parse(JSON.stringify(f));if(kind==="meal")delete copy.photo; /* 写真は容量のため下書きに入れない */
  let dirty;
  if(f.id&&kind!=="memoEdit"){
   /* 編集途中: 開いた時点のスナップショットと比べて変わった時だけ下書きにする */
   const key=kind+":"+f.id;ui._draftSnap=ui._draftSnap||{};
   if(!(key in ui._draftSnap))ui._draftSnap[key]=JSON.stringify(copy);
   dirty=JSON.stringify(copy)!==ui._draftSnap[key];
  }else dirty=draftDirty(kind,f);
  const existing=d[kind]&&d[kind].form;
  if(!dirty&&existing&&existing.id&&existing.id!==f.id)continue; /* 別の編集下書きを空フォームで消さない */
  if(dirty){
   const prev=existing&&JSON.stringify(existing);
   if(prev!==JSON.stringify(copy)){d[kind]={form:copy,savedAt:new Date().toISOString()};changed=true}
  }else if(d[kind]){delete d[kind];changed=true}
 }
 if(changed)save();
}
function resumeDraft(kind){
 const dr=getDraft(kind);if(!dr)return;
 if(kind==="fin"){if(dr.form.id)editFin(dr.form.id);else openFinForm()}
 else if(kind==="sched"){if(dr.form.id)editSched(dr.form.id);else openSchedForm()}
 else if(kind==="meal"){if(dr.form.id)editMeal(dr.form.id);else{ui.mealDate=dr.form.date||today();newMealForm(dr.form.type||"lunch")}}
 else if(kind==="ex"){if(dr.form.id)editEx(dr.form.id);else{ui.exDate=dr.form.date||today();openExForm(dr.form.kind||"cardio")}}
 else if(kind==="contact"){if(dr.form.id)editContact(dr.form.id);else openContactAdd()}
 else if(kind==="memo"){ui.memoCreate=JSON.parse(JSON.stringify(dr.form));ui._draftRestored="memo";tab=ui.memoCreate.kind==="list"?"list":"memo";render()}
 else if(kind==="memoEdit"){openNote(dr.form.id)}
}
function discardDraft(kind){
 clearDraft(kind);
 if(kind==="fin"){ui.finForm=null;ensureFinForm()}
 else if(kind==="sched"){ui.schedForm=null;ensureSchedForm();ui.calMonth=ui.schedForm.date.slice(0,7)}
 else if(kind==="meal"&&ui.mealForm)ui.mealForm={id:"",date:ui.mealForm.date,type:ui.mealForm.type,items:[],photo:""};
 else if(kind==="ex"&&ui.exForm){
  const kindEx=ui.exForm.kind,first=data.exTypes.find(t=>!t.archived&&t.kind===kindEx);
  ui.exForm={id:"",date:ui.exForm.date,kind:kindEx,typeId:first?first.id:"",minutes:20,loadKg:"",sets:3,reps:10};
 }
 else if(kind==="contact"){ui.contactForm=null;ensureContactForm()}
 else if(kind==="memo"){ui.memoCreate=null}
 else if(kind==="memoEdit"){/* 本文は自動保存済み。下書き案内だけ消す */}
 toast("下書きを消しました");render();
}
function draftBannerHTML(kind){
 if(ui._draftRestored!==kind)return"";
 return '<div class="draftbanner"><span class="grow">入力途中の下書きを復元しました。続きから入力できます</span>'
  +'<button type="button" class="btn" onclick="discardDraft(\''+kind+'\')">下書きを消す</button></div>';
}
function draftNoticeHTML(){
 const kinds=Object.keys(DRAFT_LABELS).filter(k=>getDraft(k));
 if(!kinds.length)return"";
 return '<div class="draftbanner"><span class="grow">入力途中の下書きがあります：'
  +kinds.map(k=>DRAFT_LABELS[k]).join("・")+'</span>'
  +kinds.map(k=>'<button type="button" class="btn" onclick="resumeDraft(\''+k+'\')">'+DRAFT_LABELS[k]+'の続き</button>'
   +'<button type="button" class="btn" aria-label="'+DRAFT_LABELS[k]+'の下書きを消す" onclick="clearDraft(\''+k+'\');render()">消す</button>').join("")
  +"</div>";
}
/* 長押しメニュー（編集・複製・削除）。ドラッグ・スクロールとは競合しないよう移動でキャンセル */
function lpAttrs(kind,id){
 return ' data-lp="1" onpointerdown="lpStart(event,\''+kind+'\',\''+id+'\')" onpointerup="lpCancel()"'
  +' onpointermove="lpMove(event)" onpointerleave="lpCancel()" onpointercancel="lpCancel()"'
  +' oncontextmenu="event.preventDefault();openLpMenu(\''+kind+'\',\''+id+'\')"';
}
let lpTimer=null,lpStartPos=null;
function lpStart(ev,kind,id){
 const t=ev&&ev.target;
 if(t&&t.closest){
  if(t.closest("input,select,textarea,a,.draghandle,.mm-menu-btn"))return;
  const btn=t.closest("button");
  if(btn&&!(btn.classList&&(btn.classList.contains("todotap")||btn.classList.contains("mealband"))))return;
 }
 lpCancel();
 lpStartPos={x:ev.clientX||0,y:ev.clientY||0};
 lpTimer=setTimeout(()=>{
  lpTimer=null;ui._lpAt=Date.now();
  try{if(navigator.vibrate)navigator.vibrate(10)}catch(e){}
  openLpMenu(kind,id);
 },550);
}
function lpMove(ev){
 if(!lpTimer||!lpStartPos)return;
 const dx=(ev.clientX||0)-lpStartPos.x,dy=(ev.clientY||0)-lpStartPos.y;
 if(dx*dx+dy*dy>144)lpCancel();
}
function lpCancel(){if(lpTimer){clearTimeout(lpTimer);lpTimer=null}lpStartPos=null}
function openLpMenu(kind,id){lpCancel();ui.lpMenu={kind,id};render()}
function closeLpMenu(){ui.lpMenu=null;render()}
function lpItem(kind,id){
 if(kind==="sched")return byId(data.schedules,id);
 if(kind==="tx")return byId(data.transactions,id);
 if(kind==="todo")return byId(data.todos,id);
 if(kind==="meal")return byId(data.meals,id);
 if(kind==="ex")return byId(data.exLogs,id);
 if(kind==="contact")return byId(data.contacts,id);
 return null;
}
function lpTitle(kind,x){
 if(kind==="sched")return x.title;
 if(kind==="tx"){
  const cat=x.type==="transfer"?null:byId(x.type==="income"?data.incomeCats:data.expenseCats,x.categoryId);
  return "👛 "+(x.type==="transfer"?"振替":(cat?cat.name:"その他"))+" "+yen(x.amount);
 }
 if(kind==="todo")return "✅ "+x.text;
 if(kind==="meal")return "🍚 "+mealTypeName(x.type)+" "+num(mealKcalOf(x))+"kcal";
 if(kind==="ex"){const t=byId(data.exTypes,x.typeId);return "🏃 "+(t?t.name:"運動")+" "+num(x.kcal)+"kcal"}
 if(kind==="contact")return x.name;
 return "";
}
function lpMenuHTML(){
 const m=ui.lpMenu;if(!m)return"";
 const x=lpItem(m.kind,m.id);
 if(!x)return"";
 const ct=m.kind==="contact";
 if(ct&&m.mode==="move"){
  let mh='<div class="mm-overlay lpmenu mm-overlay-top" onclick="if(event.target===this)closeLpMenu()"><div class="mm-sheet mm-action-sheet"><h3>'+esc(x.name||"")+'</h3><div class="mm-sec">移動先を選択</div>';
  const walk=(parentId,depth)=>{for(const f of folderChildren(parentId,"contacts")){mh+='<button class="btn depth-'+Math.min(depth,5)+'"  onclick="moveContact(\''+x.id+'\',\''+f.id+'\')">'+(x.folderId===f.id?"✓ ":"")+esc(f.name)+"</button>";walk(f.id,depth+1)}};
  walk("",0);
  return mh+'<button class="btn" onclick="ui.lpMenu.mode=\'\';render()">‹ 戻る</button></div></div>';
 }
 return '<div class="mm-overlay lpmenu'+(ct?' mm-overlay-top':'')+'" onclick="if(event.target===this)closeLpMenu()"><div class="mm-sheet'+(ct?' mm-action-sheet':'')+'">'
  +'<div class="app-sheet-head"><button type="button" class="btn sheet-close" onclick="closeLpMenu()">閉じる</button><b>'+esc(lpTitle(m.kind,x))+'</b></div>' 
  +(ct&&x.locked?'<button class="btn" onclick="toggleContactLock(\''+x.id+'\')">ロックを解除</button><p class="muted">ロック中は、名前変更・移動・削除などができません。先にロックを解除してください。</p>':ct?'<div class="btns mm-rename-row"><input id="contact-rename-input" value="'+esc(x.name||"")+'"><button class="btn" onclick="saveContactRename(\''+x.id+'\')">保存</button></div><div class="mm-sec">重要度</div><div>'+starHTML("contacts",x.id,x.stars)+'</div><button class="btn" onclick="toggleContactLock(\''+x.id+'\')">'+(x.locked?"ロック中":"ロックする")+'</button><div class="mm-sec">色</div><div class="mm-colors">'+MEMO_PALETTE.map((c,i)=>'<button type="button" class="mm-colorbtn '+['sw-red','sw-orange','sw-green','sw-teal','sw-purple','sw-gray'][i]+'" onclick="setContactColor(\''+x.id+'\',\''+c+'\')">'+(x.color===c?"✓":"")+'</button>').join("")+'<button type="button" class="mm-colorbtn btn-sub" onclick="setContactColor(\''+x.id+'\',\'\')">なし</button></div><button class="btn" onclick="editContactTags(\''+x.id+'\')">タグ：'+esc((x.tags||[]).map(t=>"#"+t).join(" ")||"なし")+'</button><button class="btn" onclick="toggleContactFlag(\''+x.id+'\',\'pinned\')">'+(x.pinned?"ピン留めを解除":"ピン留め")+'</button><button class="btn" onclick="toggleContactFlag(\''+x.id+'\',\'archived\')">'+(x.archived?"アーカイブを解除":"アーカイブ")+'</button><button class="btn" onclick="ui.lpMenu.mode=\'move\';render()">移動…</button><div class="btns"><button class="btn" onclick="shiftContact(\''+x.id+'\',-1)">↑ 上へ</button><button class="btn" onclick="shiftContact(\''+x.id+'\',1)">↓ 下へ</button></div><button class="btn" onclick="closeLpMenu();openContactPick()">ここに連絡先を追加</button>':"")
  +(ct&&x.locked?"":'<button type="button" class="btn" onclick="lpAction(\'edit\')">編集する</button>'
  +'<button type="button" class="btn" onclick="lpAction(\'dup\')">複製する</button>'
  +'<button type="button" class="btn" onclick="lpAction(\'del\')">削除する（ゴミ箱へ）</button>')
  +'<button type="button" class="btn" onclick="closeLpMenu()">閉じる</button>'
  +"</div></div>";
}
function toggleContactFlag(id,key){const c=byId(data.contacts,id);if(!c||c.locked)return;c[key]=!c[key];c.updatedAt=Date.now();ui.lpMenu=null;save();toast(key==="pinned"?(c.pinned?"ピン留めしました":"ピン留めを解除しました"):(c.archived?"アーカイブしました":"アーカイブを解除しました"));render()}
function editContactTags(id){const c=byId(data.contacts,id);if(!c||c.locked)return;const v=prompt("タグ（スペース区切り。例: 病院 急ぎ）",(c.tags||[]).join(" "));if(v===null)return;c.tags=v.split(/[\s,、　#]+/).filter(Boolean);c.updatedAt=Date.now();ui.lpMenu=null;save();toast("保存しました");render()}
function moveContact(id,folderId){const c=byId(data.contacts,id);if(!c||c.locked||!validFolderId(folderId,"contacts"))return;c.folderId=folderId;c.sortOrder=Math.max(-1,...alive(data.contacts).filter(x=>x.folderId===folderId).map(x=>Number(x.sortOrder)||0))+1;c.updatedAt=Date.now();ui.lpMenu=null;save();toast("移動しました");render()}
function shiftContact(id,dir){const c=byId(data.contacts,id);if(!c||c.locked)return;const a=alive(data.contacts).filter(x=>!x.archived&&(x.folderId||"")===(c.folderId||"")).sort((x,y)=>((y.pinned?1:0)-(x.pinned?1:0))||((Number(x.sortOrder)||0)-(Number(y.sortOrder)||0))||normJP(x.name).localeCompare(normJP(y.name),"ja"));const i=a.findIndex(x=>x.id===id),j=i+dir;if(i<0||j<0||j>=a.length)return;[a[i],a[j]]=[a[j],a[i]];a.forEach((x,k)=>x.sortOrder=k);ui.contactSort="manual";c.updatedAt=Date.now();ui.lpMenu=null;save();render()}
function contactArchiveHTML(){const a=alive(data.contacts).filter(c=>c.archived);if(!a.length)return"";return '<div class="card"><p class="muted">アーカイブ済み連絡先</p>'+a.map(c=>'<div class="btns"><span class="grow">'+esc(c.name||"名前なし")+'</span><button class="btn" onclick="toggleContactFlag(\''+c.id+'\',\'archived\')">解除</button></div>').join("")+"</div>"}
function setContactColor(id,color){const c=byId(data.contacts,id);if(!c)return;c.color=c.color===color?"":color;c.updatedAt=Date.now();save();render()}
function toggleContactLock(id){const c=byId(data.contacts,id);if(!c)return;c.locked=!c.locked;c.updatedAt=Date.now();ui.lpMenu=null;save();toast(c.locked?"ロック中":"ロック解除");render()}
function saveContactRename(id){const c=byId(data.contacts,id);if(c&&c.locked)return;const v=(document.getElementById('contact-rename-input')||{}).value||'';if(!c||!v.trim())return;c.name=v.trim();c.updatedAt=Date.now();save();toast('保存しました');render()}
function lpAction(action){
 const m=ui.lpMenu;if(!m)return;
 const{kind,id}=m;ui.lpMenu=null;
 if(action==="edit"){
  if(kind==="sched")editSched(id);
  else if(kind==="tx")editFin(id);
  else if(kind==="todo")editTodo(id);
 else if(kind==="meal")editMeal(id);
 else if(kind==="exercise")editEx(id);
  else if(kind==="meal")editMeal(id);
  else if(kind==="ex")editEx(id);
  else if(kind==="contact")editContact(id);
 }else if(action==="dup"){
  if(kind==="sched")duplicateSched(id);
  else if(kind==="tx")duplicateTx(id);
  else if(kind==="todo")duplicateTodo(id);
  else if(kind==="meal")duplicateMeal(id);
  else if(kind==="ex")duplicateEx(id);
  else if(kind==="contact")duplicateContact(id);
 }else if(action==="del"){
  if(kind==="sched")deleteSchedById(id);
  else if(kind==="tx")deleteTxById(id);
  else if(kind==="todo")deleteTodo(id);
  else if(kind==="meal")deleteMealById(id);
  else if(kind==="ex")deleteExById(id);
  else if(kind==="contact")deleteContact(id);
 }
}
function duplicateSched(id){
 const s=byId(data.schedules,id);if(!s)return;
 const copy={...JSON.parse(JSON.stringify(s)),id:uid(),doneDates:[],deletedAt:null,notifyIds:[]};
 data.schedules.push(copy);
 save();syncScheduleNotify(copy);toast("予定を複製しました");render();
}
function duplicateTx(id){
 const t=byId(data.transactions,id);if(!t)return;
 const rec={type:t.type,date:today(),amount:t.amount,categoryId:t.categoryId,
  accountId:t.type==="transfer"?transferSourceId(t.accountId,t.toAccountId):t.accountId,
  toAccountId:t.toAccountId||"",memo:t.memo||"",split:t.split?JSON.parse(JSON.stringify(t.split)):null};
 if(!validateTxBalance(rec,"")){render();return}
 data.transactions.push({id:uid(),...rec,deletedAt:null});
 bumpUsage(rec.type==="income"?"incomeCats":"expenseCats",rec.categoryId);
 bumpUsage("accounts",rec.accountId);
 save();toast("今日の日付で複製しました");render();
}
