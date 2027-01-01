/* v937: audit3に残っていた本体機能は既存ファイルへ移動済み。
   設定・バックアップ・プロフ・連携はjs/settings.js、CSV・画像照合はjs/finance.js、
   通知・鍵はjs/ui.js。ファイル数と読み込み順を変えないため、このファイルは説明だけ残す。
   v958: 日々の監査ボタン（いつもの監査／フル監査／監査の履歴）をここへ置く。
   新規履歴はメモリ内直近20件だけに保持し、本物localStorage/IndexedDBへ書かない。
   v962: 差分連動候補先の自動検査。候補ごとに既存検査を対応付け、PASS/FAIL/未実施/未確認を基準件数・判定・指紋と分けて別枠表示。自動追加は保留。
   v969: お休み機能（別枠）。いつもの監査の重点・回帰だけ、別版で10回連続PASSでお休み。
   FAILで復帰し連続PASSは0から数え直す。土台検査とフル監査は休ませない。
   お休み中はPASSにも実行にも数えず、基準対象・指紋・判定へ混ぜない。
   v970: 自動追加おためし（別枠）。正式へ自動昇格せず、件数・指紋・合否・公開可否へ影響させない。
   型から選ぶだけ（コード生成なし）。1変更最大3件・1版最大5件。 */
let __dailyAuditHistory=[];
function dailyAuditSafeText(v,max){
 let t=String(v==null?"":v).replace(/\s+/g," ").trim().slice(0,max||300);
 /* 証拠ID（ev-16進8桁まで）は除外処理の対象から外す。数字が7桁以上並ぶ証拠IDが
    ev-[除外]a のように壊れないよう、除外の間だけ退避して戻す。 */
 const evIds=[];t=t.replace(/ev-[0-9a-f]{1,8}(?![0-9a-f])/g,m=>{evIds.push(m);return "\u0001"+(evIds.length-1)+"\u0002"});
 t=t.replace(/[A-Za-z0-9_\-]{24,}/g,"[除外]");
 t=t.replace(/\d{7,}/g,"[除外]");
 t=t.replace(/\u0001(\d+)\u0002/g,(m,i)=>evIds[+i]||m);
 return t;
}
function dailyAuditSafeEvidenceId(v){
 const t=String(v==null?"":v).trim();
 return /^ev-[0-9a-f]{1,8}$/.test(t)?t:dailyAuditSafeText(t);
}
function dailyAuditJudge(items){
 const fail=items.filter(x=>x.status==="fail").length;
 const notRun=items.filter(x=>x.status==="notrun").length;
 const unconfirmed=items.filter(x=>x.status==="unconfirmed").length;
 if(fail>0)return "FAIL";
 if(notRun>0||unconfirmed>0)return "未完了";
 return "PASS";
}
function dailyAuditLevelCounts(levels){
 const list=Array.isArray(levels)?levels:[];
 return {
  urgent:list.filter(x=>x.lv>=5).length,
  later:list.filter(x=>x.lv===4||x.lv===3).length,
  reference:list.filter(x=>x.lv<=2).length,
  total:list.length
 };
}
function dailyAuditDisplayVerdict(entry){
 /* 検査判定（verdict）自体は緩めない。公開可で参考/後回しだけのFAILは、
    大問題に見えない表示名を別に付け、FAIL件数・詳細はそのまま残す。 */
 if(!entry)return "未完了";
 if(entry.gate==="公開停止")return "公開停止（FAIL）";
 if(entry.verdict!=="FAIL")return entry.verdict;
 const c=entry.levelCounts||{urgent:0,later:0,reference:0,total:0};
 const failIds=(entry.items||[]).filter(x=>x.status==="fail").map(x=>x.id);
 const onlyMechStatic=failIds.length>0&&failIds.every(id=>id==="full.mech"||id==="full.static");
 if(entry.kind==="full"&&entry.gate==="公開可"&&onlyMechStatic&&c.total>0&&c.urgent===0&&c.later===0&&c.reference>0)return "公開可・参考あり";
 if(entry.kind==="full"&&entry.gate==="公開可"&&onlyMechStatic&&c.total>0&&c.urgent===0&&c.later>0)return "公開可・後回しあり";
 if(c.urgent>0)return "FAIL（今すぐ直すあり）";
 return "FAIL";
}
function dailyAuditCounts(entry){
 const items=entry.items||[];
 return {
  target:items.length,
  executed:items.filter(x=>x.status==="pass"||x.status==="fail").length,
  pass:items.filter(x=>x.status==="pass").length,
  fail:items.filter(x=>x.status==="fail").length,
  notRun:items.filter(x=>x.status==="notrun").length,
  unconfirmed:items.filter(x=>x.status==="unconfirmed").length,
  excluded:(entry.excluded||[]).length
 };
}
function dailyAuditRecord(entry){
 const clean={
  kind:entry.kind==="full"?"full":"usual",
  kindLabel:entry.kind==="full"?"フル監査":"いつもの監査",
  at:entry.at||auditDateLabel(new Date()),
  atIso:entry.atIso||new Date().toISOString(),
  version:dailyAuditSafeText(entry.version||APP_VERSION),
  fetchedVersion:dailyAuditSafeText(entry.fetchedVersion||"未確認"),
  sha:/^[0-9a-f]{64}$/.test(String(entry.sha||""))?String(entry.sha):dailyAuditSafeText(entry.sha||"未確認"),
  fingerprint:/^[0-9a-f]+-\d+$/.test(String(entry.fingerprint||""))?String(entry.fingerprint):dailyAuditSafeText(entry.fingerprint||auditCriteriaFingerprint()),
  verdict:["PASS","FAIL","未完了","中断"].includes(entry.verdict)?entry.verdict:"未完了",
  gate:dailyAuditSafeText(entry.gate||"対象外"),
  levelCounts:entry.levelCounts?{urgent:+entry.levelCounts.urgent||0,later:+entry.levelCounts.later||0,reference:+entry.levelCounts.reference||0,total:+entry.levelCounts.total||0}:{urgent:0,later:0,reference:0,total:0},
  storageInvariant:entry.storageInvariant===true?true:(entry.storageInvariant===false?false:null),
  items:(entry.items||[]).map(x=>({
   id:dailyAuditSafeText(x.id),name:dailyAuditSafeText(x.name),
   status:["pass","fail","notrun","unconfirmed"].includes(x.status)?x.status:"unconfirmed",
   reason:dailyAuditSafeText(x.reason,3000)
  })),
  excluded:(entry.excluded||[]).map(x=>({id:dailyAuditSafeText(x.id),reason:dailyAuditSafeText(x.reason)})),
  diff:entry.diff?{status:dailyAuditSafeText(entry.diff.status),changes:(entry.diff.changes||[]).map(x=>dailyAuditSafeText(x)),unknown:(entry.diff.unknown||[]).map(x=>dailyAuditSafeText(x)),note:dailyAuditSafeText(entry.diff.note),candidates:(entry.diff.candidates||[]).map(c=>({place:dailyAuditSafeText(c.place),reason:dailyAuditSafeText(c.reason),priority:dailyAuditSafeText(c.priority),from:(c.from||[]).map(x=>dailyAuditSafeText(x)),status:dailyAuditSafeText(c.status),checks:[...new Set((c.checks||[]).flatMap(k=>Array.isArray(k)?k:[k]))].map(x=>dailyAuditSafeText(x)),checkReason:dailyAuditSafeText(c.checkReason,1000)}))}:null,
  rest:entry.rest?{threshold:+entry.rest.threshold||10,resting:(entry.rest.resting||[]).map(x=>dailyAuditSafeText(x)),revived:(entry.rest.revived||[]).map(x=>dailyAuditSafeText(x)),tracking:(entry.rest.tracking||[]).map(x=>({id:dailyAuditSafeText(x.id),streak:+x.streak||0,resting:x.resting===true,lastVersion:dailyAuditSafeText(x.lastVersion||''),lastAt:dailyAuditSafeText(x.lastAt||''),lastResult:dailyAuditSafeText(x.lastResult||''),notRevivedReason:dailyAuditSafeText(x.notRevivedReason||'')}))}:null,
  auto:entry.auto?{status:dailyAuditSafeText(entry.auto.status),stopped:entry.auto.stopped===true,overflow:+entry.auto.overflow||0,total:+entry.auto.total||0,unconfirmed:+entry.auto.unconfirmed||0,formalHold:+entry.auto.formalHold||0,duplicate:+entry.auto.duplicate||0,expired:+entry.auto.expired||0,reasonCounts:entry.auto.reasonCounts||{},holdReasons:(entry.auto.holdReasons||[]).map(x=>({reason:dailyAuditSafeText(x.reason),count:+x.count||0})),releaseCondition:dailyAuditSafeText(entry.auto.releaseCondition),overflowPlaces:(entry.auto.overflowPlaces||[]).map(x=>dailyAuditSafeText(x)),candidates:(entry.auto.candidates||[]).map(c=>({id:dailyAuditSafeText(c.id),place:dailyAuditSafeText(c.place),template:dailyAuditSafeText(c.template),from:dailyAuditSafeText(c.from),status:dailyAuditSafeText(c.status),reason:dailyAuditSafeText(c.reason),disposition:dailyAuditSafeText(c.disposition),version:dailyAuditSafeText(c.version),evidenceId:dailyAuditSafeEvidenceId(c.evidenceId),frozen:c.frozen===true,holdReason:dailyAuditSafeText(c.holdReason)}))}:null,
  unverified:(entry.unverified||[]).map(x=>dailyAuditSafeText(x)).filter(Boolean),
  deviceCheck:"未確認"
 };
 __dailyAuditHistory=[clean].concat(__dailyAuditHistory).slice(0,20);
 return clean;
}
function dailyAuditReplaceFirst(entry){
 __dailyAuditHistory.shift();
 return dailyAuditRecord(entry);
}
function dailyAuditFileName(entry){
 const d=new Date(entry.atIso||Date.now());
 const p=n=>String(n).padStart(2,"0");
 const stamp=d.getFullYear()+p(d.getMonth()+1)+p(d.getDate())+"_"+p(d.getHours())+p(d.getMinutes());
 const verdict=entry.verdict==="PASS"?"PASS":(entry.verdict==="FAIL"?"FAIL":(entry.verdict==="中断"?"STOP":"INCOMPLETE"));
 return "audit_"+stamp+"_"+entry.kind+"_"+entry.version+"_"+verdict+".md";
}
function dailyAuditMarkdown(entry){
 const c=dailyAuditCounts(entry);
 const lines=[
  "# MY LIFE 監査結果","",
  "- 監査種別："+entry.kindLabel,
  "- 実行日時："+auditDateLabel(entry.at),
  "- アプリ版："+entry.version,
  "- 取得版："+entry.fetchedVersion,
  "- SHA256："+entry.sha,
  "- 指紋："+entry.fingerprint+"（想定 "+AUDIT_CRITERIA_FINGERPRINT_EXPECTED+"）",
  "- 全体判定："+dailyAuditDisplayVerdict(entry),
  "- 検査判定："+entry.verdict,
  "- 公開前ゲート："+entry.gate+(entry.verdict==="FAIL"&&entry.gate==="公開停止"?"（検査FAILが残る間は公開停止。参考・後回しは直す優先度の分類で、公開可の理由ではない）":""),
  "- レベル内訳：今すぐ"+((entry.levelCounts||{}).urgent||0)+"件／後回し"+((entry.levelCounts||{}).later||0)+"件／参考"+((entry.levelCounts||{}).reference||0)+"件",
  "- 本物データ不変："+(entry.storageInvariant===true?"一致":(entry.storageInvariant===false?"不一致":"未確認")),
  "- 実機操作確認済み：未記録（この報告書の記録範囲外。未記録は未実施・FAILではない。まりおさん♡が実機で確認した操作・画面は自動記録しません）","- 実機フル監査実行済み："+(entry.kind==="full"?"この回はフル監査を実行（実行環境が実機かは自動判定しないため未確認）":"未実施（いつもの監査のため）"),"- jsdom確認済み：未記録（この報告書の記録範囲外。未記録は未実施・FAILではない。モコ側の確認は別報告）",
  "- 対象："+c.target+"件","- 実行："+c.executed+"件","- PASS："+c.pass+"件",
  "- FAIL："+c.fail+"件","- 未実施："+c.notRun+"件","- 未確認："+c.unconfirmed+"件",
  "- 対象外："+c.excluded+"件","- 件数の照合：対象"+c.target+"件＝実行"+c.executed+"件＋未実施"+c.notRun+"件＋未確認"+c.unconfirmed+"件"+(c.target===c.executed+c.notRun+c.unconfirmed?"（一致）":"（不一致・要確認）")+"／実行＝PASS"+c.pass+"件＋FAIL"+c.fail+"件","","## FAIL詳細",""
 ];
 const fails=entry.items.filter(x=>x.status==="fail");
 if(fails.length)fails.forEach(x=>lines.push("- "+x.id+" "+x.name+"："+(x.reason||"理由なし")));
 else lines.push("- なし");
 lines.push("","## 未確認事項","");
 const un=entry.items.filter(x=>x.status==="unconfirmed").map(x=>x.id+" "+x.name+"："+(x.reason||"証拠不足")).concat(entry.unverified||[]);
 if(un.length)un.forEach(x=>lines.push("- "+x));else lines.push("- なし");
 const restIds=(entry.rest&&entry.rest.resting)||[];
 const itemIds=entry.items.map(x=>x.id);
 const skippedIds=restIds.filter(id=>!itemIds.includes(id));
 const justRestedIds=restIds.filter(id=>itemIds.includes(id));
 lines.push("","## 対象の検査ID（基準"+c.target+"件）","");
 entry.items.forEach(x=>lines.push("- "+x.id+(justRestedIds.includes(x.id)?"（今回10回連続PASSでお休み入り・今回は実行済み）":"")));
 lines.push("","## 実際に実行した検査ID","");
 const ran=entry.items.filter(x=>x.status==="pass"||x.status==="fail");
 if(ran.length)ran.forEach(x=>lines.push("- "+x.id));else lines.push("- なし");
 lines.push("","## お休み枠の検査ID（実行スキップ・PASS／実行に数えない）","");
 if(skippedIds.length)skippedIds.forEach(id=>lines.push("- "+id));
 else if(justRestedIds.length)lines.push("- なし（お休み入りした"+justRestedIds.length+"件は今回は実行済みで、次回から実行スキップ）");
 else lines.push("- なし");
 lines.push("","## 対象外の検査ID","");
 if(entry.excluded.length)entry.excluded.forEach(x=>lines.push("- "+x.id+"："+x.reason));else lines.push("- なし");
 const rst=entry.rest||dailyAuditRestSummary();lines.push("","## お休み機能（別枠・基準件数に含めない）","","- 条件：別版で"+rst.threshold+"回連続PASSでお休み／FAILで復帰して0から数え直し／関連ファイル・領域が変わったら自動復帰して再確認（復帰時は連続PASSを"+(rst.threshold-1)+"回に戻し、再確認PASSで"+rst.threshold+"回に戻って再お休み。13回から10回になるのはFAILではなくこの数え方）","- 対象：いつもの監査の重点・回帰だけ（土台検査とフル監査は休ませない）","- お休み中："+rst.resting.length+"件"+(rst.resting.length?"（"+rst.resting.join("、")+"）":""),"- 今回復帰："+rst.revived.length+"件"+(rst.revived.length?"（"+rst.revived.join("、")+"）":""),"- 次にお休みまで："+(rst.tracking.some(x=>!x.resting)?"あと"+(rst.threshold-Math.max.apply(null,rst.tracking.filter(x=>!x.resting).map(x=>x.streak)))+"回":"対象は全部お休み中"),"- 連続PASS："+(rst.tracking.length?rst.tracking.map(x=>x.id+" "+x.streak+"回"+(x.resting?"・お休み中":"")+((rst.revived||[]).includes(x.id)?"・今回復帰（"+(rst.threshold-1)+"回に戻して再確認PASS）":"")).join("、"):"記録なし"),"- お休み中はPASSにも実行にも数えていません");rst.tracking.filter(x=>x.resting).forEach(x=>lines.push("- お休み詳細 "+x.id+"：最後に実行した版 "+(x.lastVersion||"記録なし（次回実行時に記録）")+"／日時 "+(x.lastAt?auditDateLabel(x.lastAt):"記録なし")+"／結果 "+(x.lastResult||"記録なし")+"／次回復帰条件：関連ファイル・領域の変更、またはフル監査でFAIL／復帰判定："+(x.notRevivedReason||"判定記録なし（次回監査で判定）")));
 const dl=entry.diff||dailyAuditDiffLink();lines.push("","## 差分連動検知（別枠・基準件数に含めない）","","- 判定："+dl.status,"- 変更箇所："+dl.changes.length+"件","- 連動候補："+dl.candidates.length+"件","- PASS："+dl.candidates.filter(c=>c.status==="PASS").length+"件／FAIL："+dl.candidates.filter(c=>c.status==="FAIL").length+"件／未実施："+dl.candidates.filter(c=>c.status==="未実施").length+"件／一部未実施："+dl.candidates.filter(c=>c.status==="一部未実施").length+"件／未確認："+dl.candidates.filter(c=>c.status==="未確認").length+"件","- 対応表にない変更："+dl.unknown.length+"件","- 候補件数の照合：候補"+dl.candidates.length+"件＝PASS・FAIL・未実施・一部未実施・未確認の合計"+(dl.candidates.filter(c=>["PASS","FAIL","未実施","一部未実施","未確認"].includes(c.status)).length)+"件"+(dl.candidates.length===dl.candidates.filter(c=>["PASS","FAIL","未実施","一部未実施","未確認"].includes(c.status)).length?"（一致）":"（不一致・要確認）"));dl.candidates.forEach((c,i)=>{const ck=[...new Set((c.checks||[]).flatMap(k=>Array.isArray(k)?k:[k]))];lines.push("- "+(i+1)+". "+c.place+"（優先度"+c.priority+"）："+c.reason+"／経路 "+([...new Set(c.from)].filter(x=>x!==c.place).join("、")||"変更宣言")+" → "+c.place+"／対応検査："+(ck.join("、")||"なし")+"／結果："+c.status+(c.checkReason?"（"+c.checkReason+"）":""))});dl.unknown.forEach(x=>lines.push("- 未完了："+x));lines.push("- "+dl.note);
 const au=entry.auto||dailyAuditAutoTrial(entry.diff,entry.items,entry.storageInvariant);lines.push("","## 自動追加おためし（別枠・合否に含まない）","","- 状態："+au.status+((au.stopped&&!String(au.status).includes("自動追加だけ停止"))?"（自動追加だけ停止）":""),"- 表示："+au.candidates.length+"件／候補全体 "+(au.total!=null?au.total:au.candidates.length+au.overflow)+"件／非表示 "+au.overflow+"件／正式化保留 "+(au.formalHold||0)+"件／未確認："+au.unconfirmed+"件","- 理由別：FAIL要確認 "+((au.reasonCounts||{})["FAIL要確認"]||0)+"件／未確認 "+((au.reasonCounts||{})["未確認"]||0)+"件／期限切れ "+(au.expired||0)+"件／上限超過 "+au.overflow+"件／既存検査と重複 "+(au.duplicate||0)+"件","- 上限のため今回表示しない："+au.overflow+"件"+(au.overflowPlaces&&au.overflowPlaces.length?"（"+au.overflowPlaces.join("、")+"／理由：上限超過／期限：当版限り・次版で期限切れ）":"")+"。失敗ではありません。新しい失敗パターン（FAIL・対応検査なし・未実施）を既存検査の再確認より先に表示しています","- 正式へ自動昇格しません。件数・指紋・合否・公開可否には影響しません","- 証拠固定：候補ごとに証拠IDを固定し、審査中は内容を凍結します（対象が変わったら次版で期限切れとして記録し直します）","- 対象不明は未確認として記録し、PASSにしません","- 保留理由別："+((au.holdReasons||[]).length?au.holdReasons.map(x=>x.reason+" "+x.count+"件").join("／"):"なし"),"- 異常停止の解除条件："+(au.releaseCondition||"自動再開しません。原因調査と明示的な承認が必要です"),"- 正式化しない維持も正常な終了です（失敗ではありません）");au.candidates.forEach((c,i)=>lines.push("- "+(i+1)+". "+c.place+"（型："+c.template+"・"+c.status+"・"+c.disposition+"・証拠 "+(c.evidenceId||"未固定")+"）："+c.reason+"／変更 "+c.from));if(!au.candidates.length)lines.push("- なし");
 lines.push("","鍵・パスワード・個人情報はホワイトリスト方式で除外しています。PASS全件の細かいログは省いています。");
 return lines.join("\n");
}
function dailyAuditLatestMarkdown(){
 const e=__dailyAuditHistory[0];
 return e?dailyAuditMarkdown(e):"";
}
function dailyAuditCopyButtonLabel(){
 return __dailyAuditHistory.length?"直近の日々の監査をコピー":"最新のフル監査結果をコピー";
}
function dailyAuditResultHTML(){
 const e=__dailyAuditHistory[0];
 if(!e)return '<p class="muted">日々の監査はまだ実行していません（未実施）。履歴はメモリ内直近20件までで、再読み込み・終了で消えます</p>';
 const c=dailyAuditCounts(e);
 let h='<h3 class="h3">直近の日々の監査</h3>'
  +'<p>'+esc(e.kindLabel)+'：<b>'+esc(dailyAuditDisplayVerdict(e))+'</b>（検査判定 '+esc(e.verdict)+'）／'+esc(e.at)+'／'+esc(e.version)+'</p>'
  +'<p>対象'+c.target+'件／実行'+c.executed+'件／PASS'+c.pass+'件／FAIL'+c.fail+'件／未実施'+c.notRun+'件／未確認'+c.unconfirmed+'件／対象外'+c.excluded+'件</p>'
  +'<p class="muted">指紋 '+esc(e.fingerprint)+'／本物データ不変 '+(e.storageInvariant===true?"一致":(e.storageInvariant===false?"不一致":"未確認"))+'／実機操作確認済み 未記録（記録範囲外・未実施ではない）／実機フル監査 '+(e.kind==="full"?"実行（環境未確認）":"未実施")+'／jsdom確認済み 未記録（記録範囲外・未実施ではない）</p>';
 const fails=e.items.filter(x=>x.status==="fail");
 if(fails.length)h+=fails.slice(0,10).map(x=>'<p class="audit-line fail">FAIL '+esc(x.name)+'：'+esc(x.reason)+'</p>').join("");
 if(e.diff)h+='<p class="muted">差分連動（別枠）：'+esc(e.diff.status)+'／候補'+e.diff.candidates.length+'件／PASS'+e.diff.candidates.filter(c=>c.status==="PASS").length+'・FAIL'+e.diff.candidates.filter(c=>c.status==="FAIL").length+'・未実施'+e.diff.candidates.filter(c=>c.status==="未実施").length+'・一部未実施'+e.diff.candidates.filter(c=>c.status==="一部未実施").length+'・未確認'+e.diff.candidates.filter(c=>c.status==="未確認").length+'</p>'+e.diff.candidates.map(c=>'<p class="audit-line '+(c.status==="FAIL"?"fail":(c.status==="PASS"?"pass":"warn"))+'">差分 '+esc(c.place)+'：'+esc(c.status)+'（'+esc([...new Set((c.checks||[]).flatMap(k=>Array.isArray(k)?k:[k]))].join("、")||"対応検査なし")+'）</p>').join("");
 if(e.rest)h+='<p class="muted">お休み（別枠）：お休み中'+e.rest.resting.length+'件／今回復帰'+e.rest.revived.length+'件（PASS・実行には数えていません）</p>';
 if(e.auto)h+='<p class="muted">保留理由別：'+esc((e.auto.holdReasons||[]).map(x=>x.reason+' '+x.count+'件').join('／')||'なし')+'／正式化しない維持も正常な終了です</p>'+(e.auto.stopped?'<p class="audit-line warn">異常停止の解除条件：'+esc(e.auto.releaseCondition||'自動再開しません。原因調査と明示的な承認が必要です')+'</p>':'')+'<p class="muted">自動追加おためし（別枠）：'+esc(e.auto.status)+'／表示'+e.auto.candidates.length+'件／候補全体'+(e.auto.total||e.auto.candidates.length+e.auto.overflow)+'件／非表示'+e.auto.overflow+'件／正式化保留'+(e.auto.formalHold||0)+'件'+(e.auto.overflowPlaces&&e.auto.overflowPlaces.length?'（'+esc(e.auto.overflowPlaces.join("、"))+'）':'')+'・失敗ではありません（合否に含みません）</p>'+e.auto.candidates.map(c=>'<p class="audit-line '+(c.status==="要確認"?"fail":(c.status==="PASS"?"pass":"warn"))+'">おためし '+esc(c.place)+'：'+esc(c.status)+'（型：'+esc(c.template)+'・'+esc(c.disposition)+'）</p>').join("");
 const un=e.items.filter(x=>x.status==="unconfirmed");
 if(un.length)h+=un.slice(0,10).map(x=>'<p class="audit-line warn">未確認 '+esc(x.name)+'：'+esc(x.reason)+'</p>').join("");
 return h;
}
function dailyAuditHistoryHTML(){
 if(!ui._dailyHistoryOpen)return "";
 let h='<h3 class="h3">監査の履歴（メモリ内直近20件）</h3>'
  +'<p class="muted">履歴は本物の保存領域へ書かず、アプリの再読み込み・終了で消えます。残したい回は確認してからMarkdownで書き出してください</p>';
 if(!__dailyAuditHistory.length)return h+'<p class="muted">まだ履歴がありません（未実施）</p>';
 h+=__dailyAuditHistory.map((e,i)=>{
  const c=dailyAuditCounts(e);
  let s='<p class="audit-line '+(dailyAuditDisplayVerdict(e).startsWith("公開可・")?"warn":(e.verdict==="FAIL"?"fail":(e.verdict==="PASS"?"pass":"warn")))+'">'
   +esc(e.at)+'／'+esc(e.kindLabel)+'／<b>'+esc(dailyAuditDisplayVerdict(e))+'</b>（検査判定 '+esc(e.verdict)+'）／'+esc(e.version)
   +'<br><small>対象'+c.target+'・実行'+c.executed+'・PASS'+c.pass+'・FAIL'+c.fail+'・未実施'+c.notRun+'・未確認'+c.unconfirmed+'・対象外'+c.excluded+'／実機操作確認済み 未記録（記録範囲外・未実施ではない）</small></p>'
   +'<button type="button" class="btn full u-mt8" onclick="dailyAuditExportConfirm('+i+')">書き出しを確認する</button>';
  if(ui._dailyExportConfirm===i){
   s+='<div class="card"><h3 class="h3">書き出し確認</h3>'
    +'<p>版：'+esc(e.version)+'／日時：'+esc(e.at)+'／判定：'+esc(dailyAuditDisplayVerdict(e))+'（検査判定 '+esc(e.verdict)+'）</p>'
    +'<p>件数：対象'+c.target+'・実行'+c.executed+'・PASS'+c.pass+'・FAIL'+c.fail+'・未実施'+c.notRun+'・未確認'+c.unconfirmed+'・対象外'+c.excluded+'</p>'
    +'<p>含まれる詳細：概要、FAIL詳細、未確認事項、対象/実行/対象外の検査ID。PASS全件の細かいログは省きます</p>'
    +'<p class="muted">鍵・パスワード・個人情報はホワイトリスト方式で除外します。ファイル名：'+esc(dailyAuditFileName(e))+'</p>'
    +'<button type="button" class="btn full u-mt8" onclick="dailyAuditExportDownload('+i+')">Markdownファイルを保存する</button>'
    +'<button type="button" class="btn full u-mt8" onclick="dailyAuditExportCopy('+i+')">Markdownをコピーする</button>'
    +'<button type="button" class="btn full u-mt8" onclick="dailyAuditExportCancel()">やめる</button></div>';
  }
  return s;
 }).join("");
 return h;
}

/* v961 差分連動検知（最小形・表示のみ試運転）
   変更宣言 AUDIT_UPDATE_SCOPE（history.js）と下の対応表から連動先候補を出す。
   基準検査の件数・判定・指紋には混ぜない。候補の検査は未実施のため未確認。
   宣言が古い／対応表にない変更は「未完了」として出し、PASSにしない。 */
const DIFF_LINK_MAP={
 "予定":[{place:"プロフィール",reason:"予定と同じ日付表示・共通ヘッダーを使っています",priority:"高"},{place:"ホーム NOWカード",reason:"予定データを表示しています",priority:"高"},{place:"予定通知",reason:"予定時刻を読み取っています",priority:"高"},{place:"連絡先詳細",reason:"予定から開く動線があります",priority:"中"}],
 "監査":[{place:"監査室",reason:"監査結果・履歴を表示しています",priority:"高"},{place:"いつもの監査",reason:"土台＋重点＋回帰の判定に影響します",priority:"高"},{place:"フル監査",reason:"全検査と公開前ゲートに影響します",priority:"高"},{place:"機械チェック",reason:"画面検査の判定に影響します",priority:"高"},{place:"静的検査",reason:"ファイル検査の判定に影響します",priority:"高"},{place:"指紋",reason:"基準が変わっていないかの照合に影響します",priority:"高"},{place:"件数基準",reason:"対象件数の数え方に影響します",priority:"高"},{place:"監査履歴",reason:"履歴・書き出しの表示に影響します",priority:"中"},{place:"判定",reason:"PASS/FAIL/未実施/未確認の出し方に影響します",priority:"高"},{place:"公開前ゲート",reason:"公開可/停止の判定に影響します",priority:"高"},{place:"設定",reason:"監査・自動修復の設定があります",priority:"中"},{place:"バックアップ",reason:"監査履歴の書き出しと関係します",priority:"中"}],
 "メモ帳":[{place:"連絡帳",reason:"メモ帳と同仕様の画面です",priority:"高"},{place:"検索",reason:"メモ本文を検索対象にしています",priority:"中"}],
 "お金":[{place:"予算",reason:"家計簿の金額を集計しています",priority:"高"},{place:"ホーム残高",reason:"残高を表示しています",priority:"高"},{place:"買い物メモ連携",reason:"残高を共有しています",priority:"高"}],
 "js/audit-daily.js":[{place:"監査室",reason:"日々の監査ボタンを表示しています",priority:"高"},{place:"いつもの監査",reason:"いつもの監査の実行と判定を担当しています",priority:"高"},{place:"フル監査",reason:"フル監査の接続と結果表示を担当しています",priority:"高"},{place:"監査履歴",reason:"メモリ内履歴と書き出しを担当しています",priority:"高"},{place:"監査履歴書き出し",reason:"Markdown生成を担当しています",priority:"中"},{place:"判定",reason:"全体判定と別枠判定の表示を担当しています",priority:"高"},{place:"差分連動検知",reason:"連動候補と候補別判定を担当しています",priority:"高"}],
 "js/audit-room.js":[{place:"監査室",reason:"監査画面と基準を表示しています",priority:"高"},{place:"機械チェック",reason:"画面検査の基準を持っています",priority:"高"},{place:"静的検査",reason:"静的判定の基準を持っています",priority:"高"},{place:"指紋",reason:"監査基準の指紋計算を持っています",priority:"高"},{place:"件数基準",reason:"対象件数の基準を持っています",priority:"高"},{place:"判定",reason:"レベル判定と例外理由を持っています",priority:"高"},{place:"公開前ゲート",reason:"公開可否の基準と関係します",priority:"高"}],
 "js/apps.js":[{place:"全画面",reason:"版判定・更新・共通入口を担当しています",priority:"高"},{place:"ホーム",reason:"アイコンとドックを表示しています",priority:"高"}],
 "index.html":[{place:"全画面",reason:"読み込み順と版を持っています",priority:"高"}],
 "js/history.js":[{place:"アプデ履歴",reason:"更新履歴と変更宣言を持っています",priority:"中"},{place:"監査室",reason:"変更宣言を差分検知が読みます",priority:"中"}],
 "css/base.css":[{place:"全画面",reason:"共通CSSのため影響範囲が広いです",priority:"高"},{place:"共通ボタン",reason:"基準ボタンの高さ・色・丸みを決めています",priority:"高"},{place:"共通ヘッダー",reason:"日付・曜日・戻る/閉じるの見た目を決めています",priority:"高"},{place:"シート",reason:"追加・編集シートの不透明表示と余白を決めています",priority:"高"},{place:"カード・タイル",reason:"一覧カードとホームタイルの見た目を決めています",priority:"高"},{place:"入力欄",reason:"入力欄の文字・枠・上下中央寄せを決めています",priority:"中"},{place:"夜モード",reason:"夜の色とコントラストに影響します",priority:"高"}],
 "css/screens.css":[{place:"全画面",reason:"画面CSSのため影響範囲が広いです",priority:"高"},{place:"予定",reason:"予定画面の配置に影響します",priority:"中"},{place:"お金",reason:"お金画面の配置に影響します",priority:"中"},{place:"メモ帳",reason:"メモ一覧・編集の配置に影響します",priority:"中"},{place:"連絡帳",reason:"連絡帳一覧・詳細の配置に影響します",priority:"中"},{place:"ホーム",reason:"アイコン・ウィジェットの配置に影響します",priority:"高"},{place:"監査室",reason:"監査結果の表示に影響します",priority:"中"}],
"共通ボタン":[{place:"全画面",reason:"保存・閉じる・戻る・削除など全画面で使います",priority:"高"},{place:"シート",reason:"シート下部の保存ボタンに影響します",priority:"高"}],
 "共通ヘッダー":[{place:"全画面",reason:"日付・曜日・タイトル表示を共有しています",priority:"高"},{place:"プロフィール",reason:"共通ヘッダーを使っています",priority:"高"},{place:"予定",reason:"共通ヘッダーを使っています",priority:"高"}],
 "シート":[{place:"予定",reason:"予定の追加・編集シートに影響します",priority:"高"},{place:"お金",reason:"金額入力シートに影響します",priority:"高"},{place:"メモ帳",reason:"メモ編集シートに影響します",priority:"中"},{place:"連絡帳",reason:"連絡先編集シートに影響します",priority:"中"}],
 "テンキー":[{place:"お金",reason:"金額入力で使います",priority:"高"},{place:"予算",reason:"予算金額入力で使います",priority:"中"},{place:"食事",reason:"数値入力に影響する場合があります",priority:"中"}],
 "浮遊ボタン":[{place:"全画面",reason:"青＋と浮遊戻るが全画面に出ます",priority:"高"},{place:"ホーム",reason:"ホームの操作ボタンと重なり得ます",priority:"中"},{place:"お金",reason:"合計表示と重なり得ます",priority:"中"}],
 "タブ":[{place:"お金",reason:"お金/予算/返済/貯金/データのタブに影響します",priority:"高"},{place:"予定",reason:"期間タブに影響します",priority:"中"}],
 "カード・タイル":[{place:"ホーム",reason:"ウィジェットとアイコン表示に影響します",priority:"高"},{place:"メモ帳",reason:"メモ一覧カードに影響します",priority:"中"},{place:"連絡帳",reason:"連絡先一覧カードに影響します",priority:"中"}],
 "入力欄":[{place:"全画面",reason:"文字入力のある全画面に影響します",priority:"高"}],
 "夜モード":[{place:"全画面",reason:"夜の色・コントラストが全画面に影響します",priority:"高"}],
 "文字サイズ":[{place:"全画面",reason:"16px未満や見切れが全画面に影響します",priority:"高"}],
 "js/core.js":[{place:"全画面",reason:"共通関数・日付表示を担当しています",priority:"高"},{place:"プロフィール",reason:"共通の日付表示を使っています",priority:"高"},{place:"保存",reason:"保存の共通処理と関係します",priority:"高"}],
 "js/memo.js":[{place:"メモ帳",reason:"メモ画面を担当しています",priority:"高"},{place:"連絡帳",reason:"同仕様の画面です",priority:"中"}],
 "js/memo-archive.js":[{place:"メモ帳",reason:"メモのアーカイブ・ゴミ箱・移動を担当しています",priority:"高"},{place:"アーカイブ",reason:"アーカイブ・ゴミ箱の表示と戻しに影響します",priority:"高"},{place:"連絡帳",reason:"メモ帳と同仕様でアーカイブ処理を共有しています",priority:"中"}],
 "食事":[{place:"ホーム食事",reason:"今日の食事を表示しています",priority:"高"},{place:"体重・健康",reason:"食事と体重の記録が並びます",priority:"中"},{place:"食事通知",reason:"食事時刻の通知と関係します",priority:"中"}],
 "運動":[{place:"ホーム運動",reason:"今日の運動を表示しています",priority:"高"},{place:"体重・健康",reason:"運動と体重の記録が並びます",priority:"中"},{place:"運動通知",reason:"運動時刻の通知と関係します",priority:"中"}],
 "連絡帳":[{place:"メモ帳",reason:"連絡帳と同仕様の画面です",priority:"高"},{place:"予定",reason:"予定から連絡先詳細を開きます",priority:"高"},{place:"連絡帳通知",reason:"連絡帳の通知と関係します",priority:"中"}],
 "ホーム":[{place:"予定",reason:"NOWカードに予定を表示します",priority:"高"},{place:"お金",reason:"残高を表示します",priority:"高"},{place:"食事",reason:"今日の食事を表示します",priority:"中"},{place:"運動",reason:"今日の運動を表示します",priority:"中"}],
 "通知":[{place:"予定通知",reason:"予定の通知を予約します",priority:"高"},{place:"設定",reason:"通知のON/OFF設定があります",priority:"高"},{place:"食事通知",reason:"食事の通知を予約します",priority:"中"},{place:"鍵保持",reason:"通知の鍵を保持します",priority:"高"},{place:"予定",reason:"予定時刻を読み取ります",priority:"高"},{place:"お金",reason:"引き落とし前日の通知と関係します",priority:"中"}],
 "設定":[{place:"通知",reason:"通知設定を持っています",priority:"高"},{place:"ホーム",reason:"表示やドックの設定が反映されます",priority:"高"},{place:"バックアップ",reason:"保存・復元の入口があります",priority:"高"},{place:"監査室",reason:"監査・自動修復の設定があります",priority:"中"}],
 "プロフィール":[{place:"予定",reason:"共通ヘッダー・日付表示を共有しています",priority:"高"},{place:"ホーム",reason:"共通ヘッダーを共有しています",priority:"中"},{place:"設定",reason:"表示設定の影響を受けます",priority:"中"}],
 "予算":[{place:"お金",reason:"家計簿の金額を集計しています",priority:"高"},{place:"ホーム残高",reason:"残高表示と関係します",priority:"中"}],
 "返済":[{place:"お金",reason:"お金タブの中の画面です",priority:"中"}],
 "貯金":[{place:"お金",reason:"お金タブの中の画面です",priority:"中"}],
 "js/schedule.js":[{place:"予定",reason:"予定画面を担当しています",priority:"高"},{place:"プロフィール",reason:"共通日付表示の影響先です",priority:"高"},{place:"ホーム NOWカード",reason:"予定を表示しています",priority:"高"}],
 "js/meal.js":[{place:"食事",reason:"食事画面を担当しています",priority:"高"},{place:"ホーム食事",reason:"今日の食事を表示しています",priority:"中"}],
 "js/health.js":[{place:"運動",reason:"運動・健康画面を担当しています",priority:"高"},{place:"体重・健康",reason:"体重表示と関係します",priority:"高"},{place:"会議室",reason:"会議室を開く入口ボタンを持っています",priority:"中"}],
 "js/money.js":[{place:"お金",reason:"家計簿画面を担当しています",priority:"高"},{place:"予算",reason:"金額を集計しています",priority:"高"},{place:"ホーム残高",reason:"残高を表示しています",priority:"高"}],
 "js/contacts.js":[{place:"連絡帳",reason:"連絡帳画面を担当しています",priority:"高"},{place:"予定",reason:"予定から開く動線があります",priority:"中"}],
 "js/home.js":[{place:"ホーム",reason:"ホーム画面を担当しています",priority:"高"},{place:"予定",reason:"NOWカードに予定を表示します",priority:"中"}],
 "js/settings.js":[{place:"設定",reason:"設定画面を担当しています",priority:"高"},{place:"通知",reason:"通知設定を持っています",priority:"高"},{place:"バックアップ",reason:"保存・復元の入口があります",priority:"中"}],
 "js/search.js":[{place:"検索",reason:"検索画面を担当しています",priority:"高"},{place:"メモ帳",reason:"メモ本文を検索します",priority:"中"}],
 "js/budget.js":[{place:"予算",reason:"予算画面を担当しています",priority:"高"},{place:"お金",reason:"家計簿を集計しています",priority:"中"}],
 "js/finance.js":[{place:"お金",reason:"お金の計算と関係します",priority:"高"},{place:"予算",reason:"集計と関係します",priority:"中"}],
 "js/debt.js":[{place:"返済",reason:"返済画面を担当しています",priority:"高"}],
 "js/layout.js":[{place:"ホーム",reason:"アイコン配置を担当しています",priority:"高"}],
 "js/drawer.js":[{place:"ホーム",reason:"ドックと左メニューを担当しています",priority:"高"}],
 "js/ui.js":[{place:"全画面",reason:"共通UI部品を担当しています",priority:"高"},{place:"共通ボタン",reason:"共通ボタンの生成・表示を担当しています",priority:"高"},{place:"共通ヘッダー",reason:"共通ヘッダーを担当しています",priority:"高"},{place:"シート",reason:"シート表示を担当しています",priority:"高"},{place:"浮遊ボタン",reason:"青＋と浮遊戻るを担当しています",priority:"高"}],
 "js/input.js":[{place:"全画面",reason:"入力部品を担当しています",priority:"高"},{place:"テンキー",reason:"金額テンキーを担当しています",priority:"高"},{place:"入力欄",reason:"入力欄の挙動を担当しています",priority:"高"}],
 "js/boot.js":[{place:"起動",reason:"起動処理を担当しています",priority:"高"},{place:"全画面",reason:"最初の画面表示を担当しています",priority:"高"},{place:"ホーム",reason:"起動直後のホーム表示に影響します",priority:"高"}],
 "起動":[{place:"起動",reason:"boot.jsの起動処理と読み込み順に影響します",priority:"高"},{place:"全画面",reason:"最初の画面表示に影響します",priority:"高"},{place:"ホーム",reason:"起動直後のホーム表示に影響します",priority:"高"},{place:"監査室",reason:"監査ファイルの読み込み順と関係します",priority:"中"}],
 "js/trend.js":[{place:"体重・健康",reason:"推移表示を担当しています",priority:"中"}],
 "js/weather.js":[{place:"天気",reason:"天気表示を担当しています",priority:"中"},{place:"ホーム",reason:"天気表示と関係します",priority:"低"}],
 "js/images.js":[{place:"画像読み取り",reason:"画像の読み取りを担当しています",priority:"高"},{place:"メモ帳",reason:"メモ画像と関係します",priority:"中"},{place:"お金",reason:"スクリーンショット読み取り候補が家計簿へ入ります",priority:"高"}],
 "js/audit-full.js":[{place:"監査室",reason:"フル監査を担当しています",priority:"高"},{place:"フル監査",reason:"自動監査フルの実行を担当しています",priority:"高"},{place:"機械チェック",reason:"画面検査を実行します",priority:"高"},{place:"静的検査",reason:"ファイル検査を実行します",priority:"高"},{place:"公開前ゲート",reason:"公開可/停止の判定を担当しています",priority:"高"},{place:"監査履歴",reason:"監査証拠の記録と関係します",priority:"中"},{place:"判定",reason:"全体判定の集計を担当しています",priority:"高"}],
 "保存":[{place:"IndexedDB",reason:"本体データの保存先です",priority:"高"},{place:"localStorage",reason:"控えと設定の保存先です",priority:"高"},{place:"バックアップ",reason:"保存データを書き出します",priority:"高"},{place:"復元",reason:"保存データを読み戻します",priority:"高"},{place:"家計簿",reason:"金額記録の保存と残高に影響します",priority:"高"},{place:"全画面",reason:"全記録の保存に影響します",priority:"高"}],
 "IndexedDB":[{place:"保存",reason:"本体データの読み書きを担当します",priority:"高"},{place:"バックアップ",reason:"書き出し元データです",priority:"高"},{place:"復元",reason:"復元先データです",priority:"高"},{place:"家計簿",reason:"家計簿記録の保存先です",priority:"高"},{place:"初期化",reason:"初期化で消える範囲に影響します",priority:"高"}],
 "localStorage":[{place:"保存",reason:"控え・設定・鍵の保存先です",priority:"高"},{place:"鍵保持",reason:"通知・連携の鍵を保持します",priority:"高"},{place:"初期化",reason:"初期化で消える/残る範囲に影響します",priority:"高"},{place:"設定",reason:"設定値の保存先です",priority:"中"}],
 "バックアップ":[{place:"復元",reason:"保存した形を読み戻せる必要があります",priority:"高"},{place:"保存",reason:"全データを書き出します",priority:"高"},{place:"家計簿",reason:"金額記録と残高を含みます",priority:"高"},{place:"鍵保持",reason:"鍵をバックアップへ入れない約束に影響します",priority:"高"}],
 "復元":[{place:"バックアップ",reason:"違うアプリのファイルを弾く必要があります",priority:"高"},{place:"保存",reason:"現在のデータを置き換えます",priority:"高"},{place:"家計簿",reason:"残高と記録件数が戻る必要があります",priority:"高"},{place:"初期化",reason:"初期化後の復元動線と関係します",priority:"中"}],
 "初期化":[{place:"鍵保持",reason:"鍵は初期化でも消えない約束です",priority:"高"},{place:"バックアップ",reason:"初期化前に保存する動線があります",priority:"高"},{place:"復元",reason:"初期化後に戻す動線があります",priority:"高"},{place:"ホーム",reason:"初期表示とドックに影響します",priority:"中"}],
 "鍵保持":[{place:"通知",reason:"通知の鍵を使います",priority:"高"},{place:"買い物メモ連携",reason:"連携の鍵を使います",priority:"高"},{place:"初期化",reason:"初期化でも消えない必要があります",priority:"高"},{place:"バックアップ",reason:"鍵を書き出さない必要があります",priority:"高"}],
 "家計簿":[{place:"お金",reason:"家計簿画面そのものです",priority:"高"},{place:"予算",reason:"金額を集計しています",priority:"高"},{place:"ホーム残高",reason:"残高を表示しています",priority:"高"},{place:"バックアップ",reason:"金額記録を含みます",priority:"高"}],
 "買い物メモ連携":[{place:"お金",reason:"取り込んだ購入が家計簿へ入ります",priority:"高"},{place:"家計簿",reason:"残高と記録件数に影響します",priority:"高"},{place:"ホーム残高",reason:"共有残高を表示します",priority:"高"},{place:"鍵保持",reason:"連携の鍵を保持します",priority:"高"},{place:"予算",reason:"購入額の集計に影響します",priority:"中"}],
 "天気":[{place:"ホーム",reason:"天気を表示しています",priority:"中"},{place:"予定",reason:"予定日の天気表示と関係する場合があります",priority:"低"}],
 "画像読み取り":[{place:"お金",reason:"読み取り候補を確認して家計簿へ登録します",priority:"高"},{place:"家計簿",reason:"金額・口座・日付の候補が記録になります",priority:"高"},{place:"メモ帳",reason:"メモ画像の表示と関係します",priority:"中"},{place:"保存",reason:"元画像を保存しない約束に影響します",priority:"高"}],
 "CSV":[{place:"お金",reason:"CSV照合の候補が家計簿と比べられます",priority:"高"},{place:"家計簿",reason:"金額・日付の照合に影響します",priority:"高"},{place:"保存",reason:"CSV内容を保存しない約束に影響します",priority:"高"},{place:"バックアップ",reason:"書き出し形式と混同しない必要があります",priority:"中"}],
 "外部連携":[{place:"買い物メモ連携",reason:"外部アプリとの受け渡しです",priority:"高"},{place:"通知",reason:"外部通知サービスを使います",priority:"高"},{place:"天気",reason:"外部の天気情報を読みます",priority:"中"},{place:"画像読み取り",reason:"外部画像の読み取りと関係します",priority:"中"},{place:"CSV",reason:"外部ファイルの照合と関係します",priority:"中"},{place:"鍵保持",reason:"連携の鍵を保持します",priority:"高"}],
 "監査室":[{place:"いつもの監査",reason:"監査ボタンと結果表示があります",priority:"高"},{place:"フル監査",reason:"フル監査ボタンと結果表示があります",priority:"高"},{place:"監査履歴",reason:"履歴表示と書き出しがあります",priority:"高"},{place:"差分連動検知",reason:"連動候補の表示があります",priority:"高"}],
 "いつもの監査":[{place:"指紋",reason:"実行時に指紋を照合します",priority:"高"},{place:"件数基準",reason:"対象20件の数え方に影響します",priority:"高"},{place:"監査履歴",reason:"結果を履歴へ残します",priority:"高"},{place:"判定",reason:"全体判定の出し方に影響します",priority:"高"},{place:"保存",reason:"実ストレージ遮断と不変判定を使います",priority:"高"}],
 "フル監査":[{place:"機械チェック",reason:"フル監査に含まれます",priority:"高"},{place:"静的検査",reason:"フル監査に含まれます",priority:"高"},{place:"公開前ゲート",reason:"公開可否を判定します",priority:"高"},{place:"指紋",reason:"基準照合を含みます",priority:"高"},{place:"件数基準",reason:"対象11件の数え方に影響します",priority:"高"},{place:"監査履歴",reason:"結果と証拠を残します",priority:"高"},{place:"判定",reason:"全体・検査判定に影響します",priority:"高"}],
 "機械チェック":[{place:"全画面",reason:"全画面の見た目・操作要素を検査します",priority:"高"},{place:"判定",reason:"FAIL件数とレベル内訳に影響します",priority:"高"},{place:"公開前ゲート",reason:"公開可否と関係します",priority:"高"}],
 "静的検査":[{place:"全画面",reason:"全ファイルの静的な問題を検査します",priority:"高"},{place:"判定",reason:"FAIL件数に影響します",priority:"高"},{place:"公開前ゲート",reason:"公開可否と関係します",priority:"高"}],
 "指紋":[{place:"件数基準",reason:"基準変更を検知する照合値です",priority:"高"},{place:"判定",reason:"不一致はPASSにしません",priority:"高"},{place:"いつもの監査",reason:"実行時チェックに含まれます",priority:"高"},{place:"フル監査",reason:"土台検査に含まれます",priority:"高"}],
 "件数基準":[{place:"指紋",reason:"件数変更は指紋にも表れます",priority:"高"},{place:"判定",reason:"対象・実行・PASS件数の意味に影響します",priority:"高"},{place:"いつもの監査",reason:"対象件数の基準です",priority:"高"},{place:"フル監査",reason:"対象件数の基準です",priority:"高"}],
 "監査履歴":[{place:"監査履歴書き出し",reason:"Markdown書き出しの元です",priority:"高"},{place:"判定",reason:"過去判定の表示に影響します",priority:"中"},{place:"バックアップ",reason:"書き出しと混同しない必要があります",priority:"中"}],
 "判定":[{place:"公開前ゲート",reason:"公開可否の表示に影響します",priority:"高"},{place:"監査履歴",reason:"履歴の判定表示に影響します",priority:"高"},{place:"監査室",reason:"結果表示に影響します",priority:"高"}],
 "公開前ゲート":[{place:"判定",reason:"公開可・参考あり等の表示に影響します",priority:"高"},{place:"監査室",reason:"公開可否を表示します",priority:"高"},{place:"監査履歴",reason:"履歴へ公開可否を残します",priority:"中"}],
 "自動追加":[{place:"差分連動検知",reason:"怪しい場所の候補を元にします",priority:"高"},{place:"監査履歴",reason:"おためし候補を別枠で記録します",priority:"中"},{place:"判定",reason:"正式の合否に混ぜない出し方に影響します",priority:"高"}],
 "お休み機能":[{place:"いつもの監査",reason:"重点・回帰のお休み判定に影響します",priority:"高"},{place:"フル監査",reason:"フル監査では休ませずFAILで復帰させます",priority:"高"},{place:"監査履歴",reason:"お休み・復帰を別枠で記録します",priority:"中"},{place:"判定",reason:"お休み中をPASS・実行に数えない出し方に影響します",priority:"高"}],
 "差分連動検知":[{place:"監査室",reason:"候補表示があります",priority:"高"},{place:"判定",reason:"候補別判定は別枠で出します",priority:"高"},{place:"監査履歴",reason:"書き出しに別枠で入ります",priority:"中"}],
 "会議室":[{place:"会議室",reason:"更新報告を表示する画面で、機械チェックの対象画面です",priority:"高"},{place:"アプデ履歴",reason:"会議室の更新報告は更新履歴が元です",priority:"高"},{place:"監査室",reason:"変更宣言と判定表示が会議室の報告と関係します",priority:"中"}],
};
const DIFF_LINK_CHECKS={
 "プロフィール":["full.mech"],"ホーム NOWカード":[["foundation.startup","full.mech"]],"予定通知":["full.mech"],"連絡先詳細":[["contacts.focus.no-false-complete","full.focus"],["contacts.focus.category-kept","full.focus"],"full.mech"],
 "監査室":["foundation.fingerprint","foundation.storage-invariant","foundation.idb-invariant"],"設定":["full.mech","full.static"],"バックアップ":[["data.focus.cloud-backup-overwrite","full.focus"],["data.focus.stash-and-restore","full.focus"],["regression.","full.regression"]],
 "連絡帳":[["contacts.focus.no-false-complete","full.focus"],["contacts.focus.category-kept","full.focus"]],"検索":["full.mech"],"予算":["full.money"],"ホーム残高":["full.money",["foundation.startup","full.mech"]],"買い物メモ連携":[["money.focus.link-overwrite","full.focus"]],
 "監査履歴書き出し":["foundation.fingerprint"],"機械チェック":["full.mech"],"全画面":[["foundation.startup","full.mech"],"full.static"],"ホーム":[["foundation.startup","full.mech"]],"アプデ履歴":[["foundation.version","full.static"]],"メモ帳":[["memo.focus.draft-kept","full.focus"],["memo.focus.autosave-off-complete","full.focus"],["memo.focus.folder-move-kept","full.focus"]],"アーカイブ":[["memo.focus.folder-move-kept","full.focus"],["memo.focus.draft-kept","full.focus"]],
 "食事":["full.mech"],"ホーム食事":[["foundation.startup","full.mech"]],"体重・健康":["full.mech"],"食事通知":["full.mech"],
 "運動":["full.mech"],"ホーム運動":[["foundation.startup","full.mech"]],"運動通知":["full.mech"],
 "予定":["full.mech"],"連絡帳通知":["full.mech"],"通知":["full.mech"],"お金":["full.money"],
 "プロフィール":["full.mech"],"返済":["full.mech"],"貯金":["full.mech"],
 "共通ボタン":["full.mech","full.static"],"共通ヘッダー":["full.mech","full.static"],"シート":["full.mech"],"テンキー":["full.mech","full.money"],"浮遊ボタン":["full.mech"],"タブ":["full.mech"],"カード・タイル":["full.mech","full.static"],"入力欄":["full.mech"],"夜モード":["full.mech"],"文字サイズ":["full.mech","full.static"],
 "天気":["full.mech"],"画像読み取り":["full.mech","full.money"],"CSV":["full.money"],"外部連携":["full.mech"],"鍵保持":["foundation.storage-invariant"],"保存":["foundation.storage-invariant","foundation.idb-invariant"],"IndexedDB":["foundation.idb-invariant"],"localStorage":["foundation.storage-invariant"],"復元":[["data.focus.stash-and-restore","full.focus"],["regression.","full.regression"]],"初期化":["foundation.storage-invariant","foundation.idb-invariant"],
 "いつもの監査":["foundation.fingerprint","foundation.storage-invariant","foundation.idb-invariant"],"フル監査":["full.mech","full.static","foundation.fingerprint"],"公開前ゲート":["full.mech","full.static"],"指紋":["foundation.fingerprint"],"件数基準":["foundation.fingerprint"],"監査履歴":["foundation.fingerprint"],"判定":["foundation.fingerprint","full.mech","full.static"],"静的検査":["full.static"],"差分連動検知":["foundation.fingerprint"],"起動":[["foundation.startup","full.mech"]],"お休み機能":["foundation.fingerprint"],"自動追加":["foundation.fingerprint"],"会議室":["full.mech"]
};

/* v969 お休み機能（別枠）: 状態は監査メタ専用キーへ、遮断解除後だけ書く。
   本体KEY・IndexedDB・指紋・基準件数には触れない。 */
const DAILY_AUDIT_REST_THRESHOLD=10;
const DAILY_AUDIT_REST_IDS=["data.focus.cloud-backup-overwrite","data.focus.stash-and-restore","vault.focus.crypto-roundtrip","money.focus.link-overwrite","memo.focus.draft-kept","memo.focus.autosave-off-complete","memo.focus.folder-move-kept","contacts.focus.no-false-complete","contacts.focus.category-kept","data.focus.real-unchanged","regression.1","regression.2","regression.3"];
function dailyAuditRestKey(){return (typeof KEY!=="undefined"?KEY:"mylife")+"-audit-rest"}
function dailyAuditRestRead(){
 try{const o=JSON.parse(localStorage.getItem(dailyAuditRestKey())||"null");
  if(o&&o.items&&typeof o.items==="object")return {schema:1,items:o.items};
 }catch(e){}
 return {schema:1,items:{}};
}
function dailyAuditRestWrite(state){
 try{localStorage.setItem(dailyAuditRestKey(),JSON.stringify({schema:1,updatedAt:new Date().toISOString(),items:state.items}));return true}catch(e){return false}
}
function dailyAuditRestSummary(state,revived){
 const st=state||dailyAuditRestRead();
 const scope=(typeof AUDIT_UPDATE_SCOPE!=="undefined")?AUDIT_UPDATE_SCOPE:null;
 const scopeKeys=scope&&scope.version===APP_VERSION?[].concat(scope.areas||[],scope.files||[]):[];
 const revivedIds=(revived||[]).slice();
 const tracking=DAILY_AUDIT_REST_IDS.map(id=>{const e=st.items[id]||{};let rel=[];try{rel=DAILY_AUDIT_REST_RELATED[id]||[]}catch(e){}const hit=rel.filter(k=>scopeKeys.includes(k));const wasRevived=revivedIds.includes(id)||e.lastReviveVersion===APP_VERSION;return{id:id,streak:+e.streak||0,resting:(+e.streak||0)>=DAILY_AUDIT_REST_THRESHOLD,lastVersion:e.lastVersion||'',lastAt:e.lastAt||'',lastResult:e.lastResult||'',notRevivedReason:wasRevived?("変更ありで復帰（関連変更："+(hit.join("、")||"変更宣言")+"／連続PASSを"+(DAILY_AUDIT_REST_THRESHOLD-1)+"回に戻して再確認）"):(hit.length?(((+e.streak||0)<DAILY_AUDIT_REST_THRESHOLD)?("関連変更（"+hit.join("、")+"）はあるが、お休み中ではないため復帰対象ではない"):("関連変更（"+hit.join("、")+"）はあるが、この版の復帰処理は未実行（いつもの監査の実行時に復帰する）")):"関連変更なしのため復帰していない（変更宣言："+(scopeKeys.join("、")||"なし")+"）")}});
 return {threshold:DAILY_AUDIT_REST_THRESHOLD,resting:tracking.filter(x=>x.resting).map(x=>x.id),revived:revivedIds,tracking:tracking};
}
function dailyAuditRestIsResting(state,id){
 const e=(state&&state.items&&state.items[id])||{};
 return DAILY_AUDIT_REST_IDS.includes(id)&&(+e.streak||0)>=DAILY_AUDIT_REST_THRESHOLD;
}
/* items: {id,status}。PASSは別版のときだけ+1、FAILは0へ戻して復帰。
   未確認・未実施・お休み中（itemsに無い）は数えない。 */
function dailyAuditRestUpdate(items,version,opts){
 const state=dailyAuditRestRead();const revived=[];
 (items||[]).forEach(x=>{
  if(!DAILY_AUDIT_REST_IDS.includes(x.id))return;
  const e=state.items[x.id]||{streak:0,lastPassVersion:"",lastFailVersion:""};
  if((x.status==="pass"||x.status==="fail")&&!(opts&&opts.preserveLast)){e.lastVersion=version;e.lastAt=auditDateLabel(new Date());e.lastResult=x.status==="pass"?"PASS":"FAIL"}
  if(x.status==="pass"){
   if(e.lastPassVersion!==version)e.streak=(+e.streak||0)+1;
   e.lastPassVersion=version;
  }else if(x.status==="fail"){
   if((+e.streak||0)>=DAILY_AUDIT_REST_THRESHOLD)revived.push(x.id);
   e.streak=0;e.lastPassVersion="";e.lastFailVersion=version;
  }
  state.items[x.id]=e;
 });
 dailyAuditRestWrite(state);
 return dailyAuditRestSummary(state,revived);
}
/* フル監査は休ませない。集約PASS/FAILを重点・回帰へ保守的に反映する。 */
function dailyAuditRestUpdateFull(items,version){
 const byId={};(items||[]).forEach(x=>byId[x.id]=x.status);
 const mapped=[];
 if(byId["full.focus"])DAILY_AUDIT_REST_IDS.filter(id=>!id.startsWith("regression.")).forEach(id=>mapped.push({id:id,status:byId["full.focus"]}));
 if(byId["full.regression"])DAILY_AUDIT_REST_IDS.filter(id=>id.startsWith("regression.")).forEach(id=>mapped.push({id:id,status:byId["full.regression"]}));
 return dailyAuditRestUpdate(mapped,version,{preserveLast:true}); /* 集約判定は個別検査の実行ではないため、最後に実行した版・日時は上書きしない */
}
const DAILY_AUDIT_REST_RELATED={
 "data.focus.cloud-backup-overwrite":["js/settings.js","バックアップ","保存","復元"],
 "data.focus.stash-and-restore":["js/settings.js","バックアップ","保存","復元"],
 "vault.focus.crypto-roundtrip":["js/settings.js","js/ui.js","保管庫","鍵保持"],
 "money.focus.link-overwrite":["js/money.js","js/finance.js","お金","買い物メモ連携"],
 "memo.focus.draft-kept":["js/memo.js","js/memo-archive.js","メモ帳"],
 "memo.focus.autosave-off-complete":["js/memo.js","js/memo-archive.js","メモ帳"],
 "memo.focus.folder-move-kept":["js/memo.js","js/memo-archive.js","メモ帳"],
 "contacts.focus.no-false-complete":["js/contacts.js","js/memo.js","連絡帳"],
 "contacts.focus.category-kept":["js/contacts.js","js/memo.js","連絡帳"],
 "data.focus.real-unchanged":["js/core.js","保存","IndexedDB","localStorage"],
 "regression.1":["js/core.js","js/audit-room.js","js/audit-full.js","js/audit-daily.js","保存"],
 "regression.2":["js/core.js","js/audit-room.js","js/audit-full.js","js/audit-daily.js","保存"],
 "regression.3":["js/core.js","js/audit-room.js","js/audit-full.js","js/audit-daily.js","保存"]
};
function dailyAuditRestReviveForChanges(){
 const scope=(typeof AUDIT_UPDATE_SCOPE!=="undefined")?AUDIT_UPDATE_SCOPE:null;
 if(!scope||scope.version!==APP_VERSION)return [];
 const keys=[].concat(scope.areas||[],scope.files||[]);
 const state=dailyAuditRestRead();const revived=[];
 DAILY_AUDIT_REST_IDS.forEach(id=>{
  const e=state.items[id];if(!e||(+e.streak||0)<DAILY_AUDIT_REST_THRESHOLD)return;
  if(e.lastReviveVersion===APP_VERSION)return;
  const rel=DAILY_AUDIT_REST_RELATED[id]||[];
  if(rel.some(k=>keys.includes(k))){e.streak=DAILY_AUDIT_REST_THRESHOLD-1;e.lastReviveVersion=APP_VERSION;e.lastPassVersion="";revived.push(id);state.items[id]=e}
 });
 if(revived.length)dailyAuditRestWrite(state);
 return revived;
}
function dailyAuditRestHTML(){
 const r=dailyAuditRestSummary();
 const active=r.tracking.filter(x=>!x.resting);
 const maxStreak=active.length?Math.max.apply(null,active.map(x=>x.streak)):0;
 const closest=active.filter(x=>x.streak===maxStreak);
 return '<h3 class="h3">お休み機能（別枠）</h3>'
  +'<p>お休み中 '+r.resting.length+'件／対象 '+DAILY_AUDIT_REST_IDS.length+'件</p>'
  +(active.length?'<p>次にお休みまで：あと'+(r.threshold-maxStreak)+'回（いま'+maxStreak+'/'+r.threshold+'回・'+closest.length+'件）</p>':'<p>対象は全部お休み中です</p>')
  +'<p class="muted">いつもの監査の重点・回帰だけ、別版で10回連続PASSでお休みします。同じ版で何回回しても増えません。FAILで復帰して0から数え直し、関連ファイル・領域が変わったら自動復帰して再確認します（復帰時は連続PASSを9回に戻し、再確認PASSで10回に戻って再お休み。13回から10回になるのはFAILではなくこの数え方です）。土台検査とフル監査は休ませません。お休み中はPASSにも実行にも数えません</p>'
  +(r.resting.length?'<p class="audit-line warn">お休み中：'+esc(r.resting.join("、"))+'</p>'+r.tracking.filter(x=>x.resting).map(x=>'<p class="muted">'+esc(x.id)+'：最後に実行した版 '+esc(x.lastVersion||'未記録')+'／日時 '+esc(x.lastAt?auditDateLabel(x.lastAt):'未記録')+'／結果 '+esc(x.lastResult||'未記録')+'／次回復帰条件：関連ファイル・領域の変更、またはフル監査でFAIL／復帰判定：'+esc(x.notRevivedReason||'未記録')+'</p>').join(''):'<p class="muted">お休み中の項目はありません</p>');
}

/* v970 自動追加おためし（別枠）: 型から選ぶだけ。正式へ自動昇格しない。
   本物IndexedDB/localStorage/バックアップ/クラウドへ書かず、メモリ内履歴だけに記録。
   ハッシュ不一致（storageInvariant===false）なら自動追加FAILとして停止。
   未確認が3件以上なら自動追加だけ停止。候補は当版限り（次版で期限切れとして記録し直す）。 */
const AUTO_TRIAL_TEMPLATES=["対応検査なし記録","未実施の再確認","FAILの要確認","対応検査の再確認"];
const AUTO_TRIAL_PER_CHANGE=3,AUTO_TRIAL_PER_VERSION=5,AUTO_TRIAL_UNCONFIRMED_STOP=3;
function dailyAuditAutoTrial(diff,items,storageInvariant){
 const out={status:"未実施",stopped:false,overflow:0,overflowPlaces:[],total:0,unconfirmed:0,formalHold:0,duplicate:0,expired:0,reasonCounts:{},candidates:[],holdReasons:[],releaseCondition:"自動再開しません。原因調査と明示的な承認が必要です"};
 if(storageInvariant===false){out.status="FAIL（保存領域ハッシュ不一致のため自動追加を停止）";out.stopped=true;out.holdReasons=[{reason:"ストレージ差分",count:1}];return out}
 const d=diff||dailyAuditDiffLink();
 const seen={},perChange={};
 const push=(c,template,status,reason)=>{
  const from=(c.from&&c.from[0])||"変更宣言";
  const key=c.place+"|"+template;
  if(seen[key])return;
  out.total++;if((perChange[from]||0)>=AUTO_TRIAL_PER_CHANGE||out.candidates.length>=AUTO_TRIAL_PER_VERSION){out.overflow++;out.overflowPlaces.push(c.place);seen[key]=true;return}
  seen[key]=true;perChange[from]=(perChange[from]||0)+1;
  const isDup=template===AUTO_TRIAL_TEMPLATES[3];const holdReason=isDup?"既存検査と重複":(status==="要確認"?"要確認":(status==="未確認"?(!c.checks||!c.checks.length?"対応検査なし":(c.status==="未実施"||c.status==="一部未実施"?"故意故障・対応検査未実施":"未確認")):"正式化保留"));const evidenceSrc=[APP_VERSION,c.place,template,from,status,reason].join("|");let eh=0;for(let i=0;i<evidenceSrc.length;i++)eh=((eh<<5)-eh+evidenceSrc.charCodeAt(i))>>>0;const cand=Object.freeze({id:"auto."+out.candidates.length+"."+template,place:c.place,template:template,from:from,status:status,reason:reason,disposition:isDup?"既存検査と重複として終了（正式化しない）・審査中凍結":"継続（当版限り・次版で期限切れ）・審査中凍結",version:APP_VERSION,evidenceId:"ev-"+eh.toString(16),frozen:true,holdReason:holdReason});out.candidates.push(cand);
 };
 const rank=c=>{if(c.status==="FAIL")return 0;if(!c.checks||!c.checks.length)return 1;if(c.status==="未確認"||c.status==="未実施")return 2;return 3};(d.candidates||[]).slice().sort((a,b)=>rank(a)-rank(b)).forEach(c=>{
  if(!c.checks||!c.checks.length)push(c,AUTO_TRIAL_TEMPLATES[0],"未確認","対応する既存検査がないため自動追加せず未確認として記録");
  else if(c.status==="FAIL")push(c,AUTO_TRIAL_TEMPLATES[2],"要確認","差分連動でFAILのため要確認（正式の合否は止めない）");
  else if(c.status==="未実施"||c.status==="一部未実施")push(c,AUTO_TRIAL_TEMPLATES[1],"未確認","対応検査がこの監査種別で未実施のため未確認");
  else if(c.status==="未確認")push(c,AUTO_TRIAL_TEMPLATES[1],"未確認","対応検査に未確認があるため未確認");
  else if(c.priority==="高")push(c,AUTO_TRIAL_TEMPLATES[3],"PASS","対応検査がPASS（保証範囲は対応検査の範囲）");
 });
 (d.unknown||[]).forEach(x=>{out.total++;if(out.candidates.length<AUTO_TRIAL_PER_VERSION){const evidenceSrc=[APP_VERSION,x,"対象不明"].join("|");let eh=0;for(let i=0;i<evidenceSrc.length;i++)eh=((eh<<5)-eh+evidenceSrc.charCodeAt(i))>>>0;out.candidates.push(Object.freeze({id:"auto.unknown."+out.candidates.length,place:"対象不明",template:"対応検査なし記録",from:x,status:"未確認",reason:"対象を特定できないため未確認として記録（PASSにしません）",disposition:"継続（当版限り・次版で期限切れ）・審査中凍結",version:APP_VERSION,evidenceId:"ev-"+eh.toString(16),frozen:true,holdReason:"対象不明"}))}else{out.unconfirmed++;out.overflow++;out.overflowPlaces.push("対象不明")}});
 out.unconfirmed+=out.candidates.filter(c=>c.status==="未確認").length;
 if(out.unconfirmed>=AUTO_TRIAL_UNCONFIRMED_STOP){out.stopped=true;out.status="未確認が"+out.unconfirmed+"件のため自動追加だけ停止"}
 else if(out.candidates.some(c=>c.status==="要確認"))out.status="要確認あり";
 else if(out.candidates.length)out.status=out.overflow?"おためし"+out.candidates.length+"件表示（上限5件・残り"+out.overflow+"件は上限のため未表示）":"おためし候補あり";
 else out.status="候補なし";
 out.formalHold=out.candidates.filter(c=>c.holdReason==="正式化保留").length;out.duplicate=out.candidates.filter(c=>c.holdReason==="既存検査と重複").length;out.reasonCounts={"FAIL要確認":out.candidates.filter(c=>c.status==="要確認").length,"未確認":out.unconfirmed};const hr={};out.candidates.forEach(c=>{hr[c.holdReason]=(hr[c.holdReason]||0)+1});if(out.overflow)hr["上限のため未表示"]=(hr["上限のため未表示"]||0)+out.overflow;out.holdReasons=Object.keys(hr).map(k=>({reason:k,count:hr[k]}));
 return out;
}
function dailyAuditAutoTrialHTML(){
 const a=dailyAuditAutoTrial(dailyAuditDiffLink(),[],null);
 return '<h3 class="h3">自動追加おためし（別枠）</h3>'
  +'<p>表示 '+a.candidates.length+'件／候補全体 '+(a.total!=null?a.total:a.candidates.length+a.overflow)+'件／非表示 '+a.overflow+'件／正式化保留 '+(a.formalHold||0)+'件'+(a.overflowPlaces&&a.overflowPlaces.length?'（'+esc(a.overflowPlaces.join("、"))+'）':'')+'</p><p class="muted">理由別：FAIL要確認 '+((a.reasonCounts||{})['FAIL要確認']||0)+'件／未確認 '+((a.reasonCounts||{})['未確認']||0)+'件／期限切れ '+(a.expired||0)+'件／上限超過 '+a.overflow+'件／既存検査と重複 '+(a.duplicate||0)+'件。未表示は失敗ではありません。新しい失敗パターンを先に表示します</p>'
  +'<p class="muted">正式へ自動昇格しません。件数・指紋・合否・公開可否には影響しません。型から選ぶだけで、コードは自動生成しません。1変更最大3件・1版最大5件です</p>'
  +'<p class="muted">証拠固定・審査中凍結：候補ごとに証拠IDを固定し、審査中は内容を凍結します。対象不明は未確認でPASSにしません</p>'
  +'<p class="muted">保留理由別：'+esc((a.holdReasons||[]).map(x=>x.reason+' '+x.count+'件').join('／')||'なし')+'</p>'
  +(a.stopped?'<p class="audit-line warn">異常停止の解除条件：'+esc(a.releaseCondition)+'</p>':'<p class="muted">異常停止の解除条件：'+esc(a.releaseCondition)+'</p>')
  +'<p class="muted">正式化しない維持も正常な終了です（失敗ではありません）</p>';
}
function dailyAuditDiffEvaluate(items){
 const d=dailyAuditDiffLink();
 /* 監査種別で実行されない対応検査（いつもの監査のfull.*／フル監査のfoundation.version・
    foundation.startup等）は、同じ版で実行済みのもう一方の監査結果と合わせて判定する。
    合わせても実行されていない分だけを未実施・一部未実施とし、理由に合算元を明記する。
    代替検査の組（例：foundation.version／full.static）は、どちらか実行済みなら満たす。 */
 const merged={};const mergedKinds=[];const currentIds=new Set((items||[]).map(x=>x&&x.id).filter(Boolean));
 (typeof __dailyAuditHistory!=="undefined"?__dailyAuditHistory:[]).forEach(e=>{
  if(!e||e.version!==APP_VERSION||!Array.isArray(e.items)||!e.items.length)return;
  let used=false;
  e.items.forEach(x=>{if(x&&x.id&&!(x.id in merged)){merged[x.id]=x;if(!currentIds.has(x.id))used=true}});
  if(used&&e.kindLabel&&!mergedKinds.includes(e.kindLabel))mergedKinds.push(e.kindLabel);
 });
 (items||[]).forEach(x=>{if(x&&x.id)merged[x.id]=x});
 const list=Object.values(merged);
 const mergeNote=mergedKinds.length?"（同じ版の"+mergedKinds.join("・")+"の結果と合算）":"";
 d.candidates.forEach(c=>{
  c.checks=(DIFF_LINK_CHECKS[c.place]||[]).slice();
  const groups=c.checks.map(k=>Array.isArray(k)?k:[k]);
  const groupItems=groups.map(g=>list.filter(x=>g.some(k=>x.id===k||x.id.startsWith(k))));
  const matched=groupItems.flat();
  if(!c.checks.length){c.status="未確認";c.checkReason="対応する既存検査がありません"}
  else if(matched.some(x=>x.status==="fail")){c.status="FAIL";c.checkReason=[...new Set(matched.filter(x=>x.status==="fail").map(x=>x.id))].join("、")+" がFAIL"+mergeNote}
  else if(groupItems.some(g=>!g.length)){
   const missing=[...new Set(groups.filter((g,i)=>!groupItems[i].length).flat())];
   const done=[...new Set(matched.map(x=>x.id))];
   if(done.length){c.status="一部未実施";c.checkReason="実行済み "+done.join("、")+"／未実施 "+missing.join("、")+"（同じ版のもう一方の監査を実行すると判定できる）"+mergeNote}
   else{c.status="未実施";c.checkReason="対応検査はこの監査種別では実行していません（"+missing.join("、")+"。同じ版のもう一方の監査を実行すると判定できる）"+mergeNote}
  }
  else if(matched.some(x=>x.status==="unconfirmed"||x.status==="notrun")){c.status="未確認";c.checkReason="対応検査に未確認・未実施があります"+mergeNote}
  else{c.status="PASS";c.checkReason="実行済み "+[...new Set(matched.map(x=>x.id))].join("、")+" がPASS（保証範囲は対応検査の範囲）"+mergeNote}
 });
 if(d.unknown.length)d.status="未完了";
 else if(d.candidates.some(c=>c.status==="FAIL"))d.status="FAIL";
 else if(d.candidates.some(c=>c.status==="未実施"||c.status==="一部未実施"||c.status==="未確認"))d.status="未完了";
 else d.status="PASS";
 d.note=d.unknown.length?"差分を特定できない場所があるため未完了です。フル監査をおすすめします（自動実行はしません）":"差分連動は別枠です。基準検査の件数・判定・指紋には混ぜていません。監査種別で実行されない対応検査は、同じ版のもう一方の監査結果と合わせて判定します";
 return d;
}
function dailyAuditDiffLink(){
 const scope=(typeof AUDIT_UPDATE_SCOPE!=="undefined")?AUDIT_UPDATE_SCOPE:null;
 const out={status:"未完了",changes:[],candidates:[],unknown:[],note:""};
 if(!scope){out.unknown.push("変更宣言がありません");out.note="差分を特定できないため未完了です。フル監査をおすすめします（自動実行はしません）";return out}
 if(scope.version!==APP_VERSION){out.unknown.push("変更宣言が古いです（宣言 "+scope.version+"／実行中 "+APP_VERSION+"）")}
 const keys=[].concat(scope.areas||[],scope.files||[]);
 out.changes=keys.slice();
 const seen={};
 keys.forEach(k=>{
  const list=DIFF_LINK_MAP[k];
  if(!list){out.unknown.push("対応表にない変更："+k);return}
  list.forEach(c=>{
   if(seen[c.place]){seen[c.place].from.push(k);return}
   const item={place:c.place,reason:c.reason,priority:c.priority,from:[k],status:"未実施",checks:(DIFF_LINK_CHECKS[c.place]||[]).slice(),checkReason:"監査実行前"};
   seen[c.place]=item;out.candidates.push(item);
  });
 });
 const order={"高":0,"中":1,"低":2};
 out.candidates.sort((a,b)=>(order[a.priority]-order[b.priority])||a.place.localeCompare(b.place,"ja"));
 out.note=out.unknown.length?"差分を特定できない場所があるため未完了です。フル監査をおすすめします（自動実行はしません）":"いつもの監査／フル監査を実行すると、候補ごとに対応検査で判定します。基準検査の件数・判定には混ぜていません";
 return out;
}
function dailyAuditDiffLinkHTML(){
 const d=dailyAuditDiffLink();
 let h='<h3 class="h3">差分連動検知（候補先の自動検査・別枠）</h3>'
  +'<p>判定：<b>'+esc(d.status)+'</b>／変更箇所 '+d.changes.length+'件／連動候補 '+d.candidates.length+'件／対応表にない変更 '+d.unknown.length+'件</p>'
  +'<p class="muted">変更宣言：'+esc(d.changes.join("、")||"なし")+'</p>';
 if(d.candidates.length)h+=d.candidates.map((c,i)=>'<p class="audit-line warn">'+(i+1)+'. '+esc(c.place)+'（優先度 '+esc(c.priority)+'・'+esc(c.status)+'）<br><small>理由：'+esc(c.reason)+'／経路：'+esc(c.from.join("、"))+' → '+esc(c.place)+'／対応検査：'+esc([...new Set((c.checks||[]).flatMap(k=>Array.isArray(k)?k:[k]))].join('、')||'なし')+'</small></p>').join("");
 if(d.unknown.length)h+=d.unknown.map(x=>'<p class="audit-line fail">'+esc(x)+'</p>').join("");
 h+='<p class="muted">'+esc(d.note)+'</p>';
 return h;
}
function dailyAuditButtonsHTML(dis){
 const running=ui._auditRunning;
 return '<button type="button" class="btn full u-mt8" '+dis+' onclick="dailyAuditRunUsual()">'+(running?'監査実行中…':'いつもの監査')+'</button>'
  +'<p class="muted">土台＋重点＋回帰を実行します。差分連動候補は下に別表示します（基準件数には混ぜません）。本物データは触りません</p>'
  +'<button type="button" class="btn primary full u-mt8" '+dis+' onclick="dailyAuditRunFull()">'+(running?'自動監査実行中…':'フル監査（自動監査フル開始）')+'</button>'
  +'<p class="muted">全検査を実行し、公開前ゲート判定を出します。本物データは触りません</p>'
  +'<button type="button" class="btn full u-mt8" onclick="dailyAuditToggleHistory()">監査の履歴</button>'
  +'<p class="muted">履歴はメモリ内直近20件までで、再読み込み・終了で消えます</p>'
  +(ui._dailyAuditProgress?'<p class="audit-line warn" role="status">検査中：'+esc(ui._dailyAuditProgress)+'</p>':'');
}
function dailyAuditSectionsHTML(){
 return dailyAuditRestHTML()+dailyAuditAutoTrialHTML()+dailyAuditDiffLinkHTML()+dailyAuditResultHTML()+dailyAuditHistoryHTML();
}
function dailyAuditToggleHistory(){
 ui._dailyHistoryOpen=!ui._dailyHistoryOpen;
 if(!ui._dailyHistoryOpen)ui._dailyExportConfirm=null;
 render();
}
function dailyAuditExportConfirm(i){
 if(!__dailyAuditHistory[i]){alert("その回の監査履歴がありません");return}
 ui._dailyHistoryOpen=true;ui._dailyExportConfirm=i;render();
}
function dailyAuditExportCancel(){ui._dailyExportConfirm=null;render()}
async function dailyAuditExportCopy(i){
 const e=__dailyAuditHistory[i];
 if(!e){alert("その回の監査履歴がありません");return}
 const t=dailyAuditMarkdown(e);
 try{
  await navigator.clipboard.writeText(t);
  ui._dailyExportConfirm=null;
  toast("監査結果Markdownをコピーしました（"+t.length+"文字）",{ms:500,force:true});render();
 }catch(err){
  const ta=document.createElement("textarea");
  ta.value=t;ta.setAttribute("aria-label","監査結果Markdown");
  document.body.appendChild(ta);ta.select();
  let ok=false;try{ok=document.execCommand("copy")}catch(_){}
  ta.remove();
  if(ok){ui._dailyExportConfirm=null;toast("監査結果Markdownをコピーしました（"+t.length+"文字）",{ms:500,force:true});render()}
  else alert("コピーできませんでした（"+t.length+"文字）");
 }
}
function dailyAuditExportDownload(i){
 const e=__dailyAuditHistory[i];
 if(!e){alert("その回の監査履歴がありません");return}
 try{
  const blob=new Blob([dailyAuditMarkdown(e)],{type:"text/markdown;charset=utf-8"});
  const a=document.createElement("a");
  a.href=URL.createObjectURL(blob);a.download=dailyAuditFileName(e);
  document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),4000);
  ui._dailyExportConfirm=null;
  toast("監査結果Markdownを保存しました",{ms:500,force:true});render();
 }catch(err){alert("Markdownファイルを保存できませんでした")}
}
async function dailyAuditRunUsual(){
 if(ui._auditRunning){toast("自動監査を実行中です");return}
 ui._auditRunning=true;
 ui._dailyAuditProgress="土台検査を開始しています";
 const startedAt=new Date();
 dailyAuditRecord({kind:"usual",at:auditDateLabel(startedAt),atIso:startedAt.toISOString(),version:APP_VERSION,verdict:"中断",items:[],excluded:[],unverified:["実行中または中断"]});
 render();
 const items=[];
 const add=(id,name,status,reason)=>items.push({id:id,name:name,status:status,reason:reason||""});
 const excluded=[
  {id:"full.money",reason:"いつもの監査の対象外"},
  {id:"full.real",reason:"いつもの監査の対象外"},
  {id:"full.mech",reason:"いつもの監査の対象外"},
  {id:"full.static",reason:"いつもの監査の対象外"},
  {id:"full.flow",reason:"いつもの監査の対象外"},
  {id:"full.real200",reason:"いつもの監査の対象外"},
  {id:"daily.diff",reason:"差分連動は別枠で候補ごとに対応検査を判定し、基準件数には含めない"}
 ];
 let fetched=null,sha="未確認",storageInvariant=null,guardStarted=false;
 const changeRevived=dailyAuditRestReviveForChanges();const restState=dailyAuditRestRead();const restingIds=DAILY_AUDIT_REST_IDS.filter(id=>dailyAuditRestIsResting(restState,id));
 const storageHashStart=auditStorageHash();
 const idbHashStart=await auditIdbDataHash();
 try{
  try{await auditWithTimeout(dualSaveQueue,8000,"二重保存")}catch(e){}
  if(!auditStorageGuardStart()){
   add("foundation.storage-isolation","実ストレージ遮断","fail","遮断できないため監査を開始しませんでした");
   throw new Error("実ストレージを遮断できませんでした");
  }
  guardStarted=true;
  add("foundation.storage-isolation","実ストレージ遮断",auditIsolationVerify()?"pass":"fail","写しだけへ読み書きする状態を確認");
  auditDialogGuardStart();
  ui._dailyAuditProgress="土台検査（版・SHA256・指紋）";render();
  try{
   fetched=await auditFetchSelf();
   sha=await auditSha256(fetched.sourceText||"");
   add("foundation.version","実行版と取得版の一致",fetched.fetchedVersion===APP_VERSION?"pass":"fail","実行中 "+APP_VERSION+"／取得版 "+(fetched.fetchedVersion||"不明"));
   add("foundation.sha256","SHA256取得",/^[0-9a-f]{64}$/.test(sha)?"pass":"unconfirmed",sha);
  }catch(e){
   add("foundation.version","実行版と取得版の一致","unconfirmed",e&&e.message?e.message:String(e));
   add("foundation.sha256","SHA256取得","unconfirmed","本体取得に失敗");
  }
  const fp=auditCriteriaFingerprint();
  add("foundation.fingerprint","指紋システム実行時チェック",fp===AUDIT_CRITERIA_FINGERPRINT_EXPECTED?"pass":"fail","指紋 "+fp+"／想定 "+AUDIT_CRITERIA_FINGERPRINT_EXPECTED);
  const appEl=document.getElementById("app");
  const startupOk=!!appEl&&((appEl.innerText||appEl.textContent||"").trim().length>20);
  add("foundation.startup","起動・表示",startupOk?"pass":"fail",startupOk?"画面表示あり":"画面表示を確認できません");
  ui._dailyAuditProgress="重点検査";render();
  try{
   const focusIds=DAILY_AUDIT_REST_IDS.filter(id=>!id.startsWith("regression."));
   if(focusIds.every(id=>restingIds.includes(id))){/* 重点が全部お休み中は実行しない */}
   else{const focus=await auditFocusCheck();
   focus.results.forEach(x=>{const id=x.id||("focus."+x.name);if(!restingIds.includes(id))add(id,x.name,x.ok?"pass":"fail",x.reason)});}
  }catch(e){add("focus.error","重点検査 実行エラー","fail",e&&e.message?e.message:String(e))}
  ui._dailyAuditProgress="回帰検査";render();
  try{
   if(["regression.1","regression.2","regression.3"].every(id=>restingIds.includes(id))){/* 回帰が全部お休み中は実行しない */}
   else{const regression=auditRegressionCheck(storageHashStart);
   regression.results.forEach((x,i)=>{const id="regression."+(i+1);if(!restingIds.includes(id))add(id,x.name,x.ok?"pass":"fail",x.reason)});}
  }catch(e){add("regression.error","回帰検査 実行エラー","fail",e&&e.message?e.message:String(e))}
 }catch(e){
  if(!items.some(x=>x.status==="fail"))add("daily.error","いつもの監査 実行エラー","fail",e&&e.message?e.message:String(e));
 }finally{
  try{auditDialogGuardEnd(true)}catch(e){}
  if(guardStarted){try{auditStorageGuardEnd(false)}catch(e){}}
 }
 const localOk=auditStorageHash()===storageHashStart;
 const idbHashEnd=await auditIdbDataHash();
 const idbReadable=idbHashStart!=="読取不可"&&idbHashEnd!=="読取不可";
 const idbOk=idbReadable?idbHashEnd===idbHashStart:null;
 storageInvariant=localOk&&(idbOk!==false);
 add("foundation.storage-invariant","保存領域不変判定",localOk?"pass":"fail","本体保存領域は開始時と"+(localOk?"一致":"不一致"));
 add("foundation.idb-invariant","IndexedDB不変判定",idbReadable?(idbOk?"pass":"fail"):"unconfirmed",idbReadable?("IndexedDBは開始時と"+(idbOk?"一致":"不一致")):"読取不可のため未確認");
 const verdict=dailyAuditJudge(items);
 const rest=dailyAuditRestUpdate(items,APP_VERSION);rest.revived=[...new Set([].concat(changeRevived,rest.revived||[]))];const rest2=dailyAuditRestSummary(null,rest.revived);rest.tracking=rest2.tracking;rest.resting=rest2.resting;
 dailyAuditReplaceFirst({
  kind:"usual",at:auditDateLabel(startedAt),atIso:startedAt.toISOString(),version:APP_VERSION,
  fetchedVersion:fetched?(fetched.fetchedVersion||"不明"):"取得失敗",sha:sha,
  fingerprint:auditCriteriaFingerprint(),verdict:verdict,gate:"対象外",
  storageInvariant:storageInvariant,items:items,excluded:excluded,rest:rest,diff:(()=>{const df=dailyAuditDiffEvaluate(items);return df})(),auto:dailyAuditAutoTrial(dailyAuditDiffEvaluate(items),items,storageInvariant),
  unverified:["実機の見た目・タップ感","差分連動の保証範囲は対応検査の範囲まで"]
 });
 ui._dailyAuditProgress=null;ui._auditRunning=false;ui._dailyHistoryOpen=true;go('audit');
 alert("いつもの監査："+verdict+"\n対象"+items.length+"件／FAIL"+items.filter(x=>x.status==="fail").length+"件／未確認"+items.filter(x=>x.status==="unconfirmed").length+"件／対象外"+excluded.length+"件\n実機確認は未確認です");
 return verdict;
}
async function dailyAuditRunFull(){
 if(ui._auditRunning){toast("自動監査を実行中です");return null}
 const startedAt=new Date();
 dailyAuditRecord({kind:"full",at:auditDateLabel(startedAt),atIso:startedAt.toISOString(),version:APP_VERSION,verdict:"中断",items:[],excluded:[],unverified:["実行中または中断"]});
 ui._dailyHistoryOpen=true;render();
 let gate=null,runError="";
 try{gate=await autoAuditCombined()}catch(e){runError=e&&e.message?e.message:String(e)}
 const ev=auditEvidenceRead().runs[0]||null;
 const counts=ev&&ev.counts?ev.counts:{};
 const cats=[
  ["full.money","実動作チェック（お金）",counts.money],
  ["full.real","実動作チェック（その他）",counts.real],
  ["full.mech","機械チェック",counts.mech],
  ["full.static","静的検査",counts.static],
  ["full.flow","流れ・保管庫監査",counts.flow],
  ["full.real200","現実パターン監査",counts.real200],
  ["full.focus","重点検査",counts.focus],
  ["full.regression","回帰テスト",counts.regression]
 ];
 const items=cats.map(([id,name,c])=>{
  if(!c)return{id:id,name:name,status:"unconfirmed",reason:"件数を取得できませんでした"};
  const fail=typeof c.fail==="number"?c.fail:0;
  const pass=typeof c.pass==="number"?c.pass:(typeof c.screens==="number"?c.screens:0);
  const det=(c.failDetails||[]).join("；");const trunc=fail>(c.failDetails||[]).length&&det?"（他"+(fail-(c.failDetails||[]).length)+"件は詳細上限のため未表示・FAIL件数には含む）":"";return{id:id,name:name,status:fail>0?"fail":"pass",reason:"合格"+pass+"件／FAIL"+fail+"件"+(fail>0?(det?"："+det+trunc:"：失敗項目の詳細を取得できませんでした（未確認）"):"")};
 });
 if(runError)items.push({id:"full.error",name:"フル監査 実行エラー",status:"fail",reason:runError});
 if(!gate&&!runError)items.push({id:"full.start",name:"フル監査開始",status:"fail",reason:"実ストレージ遮断などで開始できませんでした"});
 const fp=auditCriteriaFingerprint();
 items.push({id:"foundation.fingerprint",name:"指紋システム実行時チェック",status:fp===AUDIT_CRITERIA_FINGERPRINT_EXPECTED?"pass":"fail",reason:"指紋 "+fp+"／想定 "+AUDIT_CRITERIA_FINGERPRINT_EXPECTED});
 const seedLocal=ev?ev.seedLocal:null;
 const seedIdb=ev?ev.seedIdb:null;
 items.push({id:"foundation.storage-invariant",name:"保存領域不変判定",status:seedLocal===true?"pass":(seedLocal===false?"fail":"unconfirmed"),reason:seedLocal===true?"本体保存領域は開始時と一致":(seedLocal===false?"本体保存領域が開始時と不一致":"未確認")});
 items.push({id:"foundation.idb-invariant",name:"IndexedDB不変判定",status:seedIdb===true?"pass":(seedIdb===false?"fail":"unconfirmed"),reason:seedIdb===true?"IndexedDBは開始時と一致":(seedIdb===false?"IndexedDBが開始時と不一致":"読取不可のため未確認")});
 let verdict=dailyAuditJudge(items);
 const levelCounts=dailyAuditLevelCounts(typeof ui!=="undefined"?ui.auditLevels:[]);
 if(gate&&gate.verdict==="公開停止")verdict="FAIL";
 else if(verdict==="PASS"&&gate&&gate.verdict!=="公開可")verdict="未完了";
 const rest=dailyAuditRestUpdateFull(items,APP_VERSION);
 dailyAuditReplaceFirst({
  kind:"full",at:auditDateLabel(startedAt),atIso:startedAt.toISOString(),version:APP_VERSION,
  fetchedVersion:ev?(ev.fetchedVersion||"不明"):"不明",sha:ev?(ev.sha||"未確認"):"未確認",
  fingerprint:fp,verdict:verdict,gate:gate?gate.verdict:"未確認",levelCounts:levelCounts,
  storageInvariant:seedLocal===true&&seedIdb!==false?true:(seedLocal===false||seedIdb===false?false:null),
  items:items,rest:rest,diff:dailyAuditDiffEvaluate(items),auto:dailyAuditAutoTrial(dailyAuditDiffEvaluate(items),items,seedLocal===true&&seedIdb!==false?true:(seedLocal===false||seedIdb===false?false:null)),excluded:[{id:"daily.diff",reason:"差分連動は別枠で候補ごとに対応検査を判定し、基準件数には含めない"}],
  unverified:ev&&Array.isArray(ev.unverified)?ev.unverified:["実機の見た目・タップ感"]
 });
 ui._dailyHistoryOpen=true;render();
 return gate;
}
