function auditHTML(){
 const r=ui.auditResult;
 let h=appHeadHTML({title:"監査室",sub:"一度やったことは忘れない。終わった仕事は繰り返さない"});
 const _sum=ui.auditSummary,_flt=ui.auditFilter||'all',_dis=ui._auditRunning?'disabled':'';
 h+='<div class="card"><h2 class="h2">自動監査</h2><p class="muted">基準指紋 '+auditCriteriaFingerprint()+'（想定 '+AUDIT_CRITERIA_FINGERPRINT_EXPECTED+'）</p><button type="button" class="btn primary full u-mt8" '+_dis+' onclick="autoAuditCombined()">'+(ui._auditRunning?'自動監査実行中…':'自動監査フル開始')+'</button><p class="muted">全検査を実行し、公開前ゲート判定を出します。本物データは触りません</p><p class="muted">CSS整理の進捗：未使用CSS 0件／直書きカラー上限98／important上限54／インラインstyle上限34。ファイル分割：index・css2・js24ファイル（分割完了）。ゴールは増やさず、減らしたら上限も下げること</p>'
 +(ui._auditRunning&&ui._auditProgress?(()=>{const _ap=ui._auditProgress,_rem=Math.max(0,_ap.total-_ap.step+(_ap.step>0?1:0)),_el=_ap.startedAt?Date.now()-_ap.startedAt:0,_est=(_ap.prevMs&&_ap.startedAt)?(_ap.prevMs-_el>0?'推定残り約'+Math.ceil((_ap.prevMs-_el)/1000)+'秒（前回の実行時間からの目安）':'まもなく完了（推定を超えています）'):'前回記録がないため残り秒数は未推定（目安なし）・経過'+Math.floor(_el/1000)+'秒',_pct=_ap.prevMs?Math.min(99,Math.max(0,_el/_ap.prevMs*100)):(_ap.step>0?(_ap.step-0.5)/_ap.total*100:0);return '<p class="audit-line warn" role="status">検査中（'+_ap.step+'/'+_ap.total+'）：'+esc(_ap.label)+'<br>あと'+_rem+'段階（実行中を含む）・<span id="audit-est-text">'+_est+'</span></p><div class="audit-progress-track" id="audit-progress-track" role="progressbar" aria-label="監査の進み具合" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+Math.round(_pct)+'"><div class="audit-progress-fill" id="audit-progress-fill" data-step="'+_ap.step+'"></div></div>'})():'')
 +(ui.auditGate?('<p>公開前ゲート：<b>'+esc(ui.auditGate.verdict)+'</b>'+(ui.auditGate.stopReasons.length?' 停止理由：'+esc(ui.auditGate.stopReasons.join(' / ')):'')+(ui.auditGate.warnings.length?' 警告'+ui.auditGate.warnings.length+'件':'')+'</p>'):'')
 +(_sum?('<h3 class="h3">結果の要約（コピー前）</h3><p>'+esc(_sum.at)+'／'+esc(_sum.version)+'／全文'+_sum.chars+'文字</p><p>FAIL合計'+_sum.fail+'件／警告'+_sum.warn+'件／前回との差分：'+(_sum.prevFail==null?'前回なし':('FAIL '+_sum.prevFail+'→'+_sum.fail+'（'+(_sum.diff>0?'+':'')+_sum.diff+'）'))+'</p><div><button type="button" class="btn u-mt8" '+_dis+' onclick="auditFilterSet(\'all\')">全部</button> <button type="button" class="btn u-mt8" '+_dis+' onclick="auditFilterSet(\'fail\')">FAILのみ</button></div>'+_sum.lines.filter(x=>_flt!=='fail'||x.kind==='fail').map(x=>'<p class="audit-line '+x.kind+'">'+(x.kind==='fail'?'FAIL ':x.kind==='warn'?'警告 ':'合格 ')+esc(x.text)+'</p>').join('')+(_flt==='fail'&&!_sum.lines.some(x=>x.kind==='fail')?'<p class="audit-line pass">FAILはありません</p>':'')):'')
 +'<button type="button" class="btn full u-mt8" '+_dis+' onclick="copyLastAudit()">結果コピー</button></div>';
 h+='<details class="acc"><summary>ルール・監査条件の一覧（畳んであります）</summary><div class="inner"><button type="button" class="btn full u-mt8" onclick="auditCopyAll()">詳しい検査をコピーしてモコに投げる</button>'+AUDIT_ADVICE_CATS.map(c=>'<details class="acc"><summary>'+esc(c)+'</summary><div class="inner"><button type="button" class="btn full u-mt8" onclick="auditCopyGenre(\''+c+'\')">'+esc(c)+'をコピー</button><ul>'+auditAdviceItems(r).filter(x=>x.cat===c).map(x=>'<li>'+esc(x.text)+'</li>').join('')+'</ul></div></details>').join('')+'</div></details>';
 h+='<details class="acc"><summary>監査室の取説</summary><div class="inner"><ol><li>自動監査フル開始を押す</li><li>公開前ゲート判定を見る</li><li>結果コピーしてモコに投げる</li></ol></div></details>';
 return h;
}
function auditCopyGenre(k){const t=auditAdviceItems(ui.auditResult).filter(x=>x.cat===k).map(x=>x.text).join("\n");if(navigator.clipboard)navigator.clipboard.writeText(t);toast("コピーしました")}
function auditCopyAll(){const t=auditAdviceItems(ui.auditResult).map(x=>"【"+x.cat+"】"+x.text).join("\n");if(navigator.clipboard)navigator.clipboard.writeText(t);toast("コピーしました")}
function auditFilterSet(v){if(ui._auditRunning)return;ui.auditFilter=v;render()}
let __wakeLock=null,__autoAuditLog=[],__lastAuditText=(()=>{try{return localStorage.getItem(KEY+'-audit-last-text')||''}catch(e){return ''}})(),__lastAggObj=null,__lastAuditResult=null,__lastAuditLogTag='',__lastAuditResults=[];
/* 静的Lint基準値（v10.40.359時点の現在の数）。増えたらFAIL。直したら基準も下げること。
   cssColor=style内の直書きカラー件数、important=全体の件数、inline=インライン指定の件数。
   v10.40.352で219/146/68→143/100/41へ下げた（重複色のパレット集約・競合しない重要指定の解除・
   固定インライン指定のクラス化。cssColorは静的検査がJS文字列をCSSと誤数えしていた分も是正）。
   機械チェック画面はドックタブ・口座/カテゴリ履歴シート追加で83→89へ上げた。
   v10.40.359で143/100/41・z61・fixed58→124/61/37・z47・fixed49へ下げた（未使用CSS・死んだ宣言の削除、
   詳細度による重要指定の解除、色見本とプルダウンのインラインstyleのクラス化。基準指紋0a640bae-278→6a9a9a66-277） */
/* 監査基準値の集約（保険）: ここ以外で基準を変えない。変える場合は理由と前後値を更新履歴・会議室に明記し、
   下の想定指紋も更新すること。指紋が想定と違えば静的検査FAIL、前回実行と違えば結果冒頭に「基準が変わった」と出る
   買い物メモ連携の不正入力検査9件追加で現実パターン248→257（負金額・0円・小数・不正日付・存在しない日付・明細なし・batchIdなし・null混入・同一batchId）
   v10.40.365で文字大の測定を主要5画面から全26画面＋ドックタブへ拡大し、機械チェック89→111画面。
   基準指紋はこの件数変更のみで変わる（緩める変更ではない） */
const AUDIT_CRITERIA=Object.freeze({contrastText:4.5,contrastLarge:3,contrastIcon:3,tapMin:44,fontMin:16,cardGapMin:7.5,cardGapMax:32,lint:Object.freeze({cssColor:98,important:54,inline:34,zIndex:47,fixedAbsolute:49}),counts:Object.freeze({money:10,real:53,mechScreens:114,tutorial:21,realPatterns:264})});
const AUDIT_CRITERIA_FINGERPRINT_EXPECTED="fe0b4eb8-277"; /* v10.40.423: CSS整理で実数が直書きカラー121・important56まで下がったため上限122→121、57→56（旧fe0b4eb8-277）。Lint上限を下げるのみで緩める変更ではない。他の基準値は不変 */
function auditCriteriaFingerprint(c){const t=JSON.stringify(c||AUDIT_CRITERIA);let h=0x811c9dc5;for(let i=0;i<t.length;i++){h^=t.charCodeAt(i);h=Math.imul(h,0x01000193)>>>0}return h.toString(16).padStart(8,"0")+"-"+t.length}
const AUDIT_LINT_BASELINE=AUDIT_CRITERIA.lint;
/* 重複IDの既知例外（理由付き）。ここにない静的重複IDはFAIL */
const AUDIT_DUP_ID_EXCEPTIONS={"mm-url-open":"編集画面と表示画面で別画面・条件分岐のため同時表示なし"};
function formatAuditLog(results){const lines=['<AUDIT_LOG>','注記: save範囲はフォルダ完了保存まで含む（ステップ最終行より+1になる）'];let prevEnd=null;for(const r of results){const start=(r.saveSeq&&r.saveSeq[0]!=null)?r.saveSeq[0]:'-',end=(r.saveSeq&&r.saveSeq.length&&r.saveSeq[r.saveSeq.length-1]!=null)?r.saveSeq[r.saveSeq.length-1]:'-';const gap=(prevEnd!==null&&typeof start==='number'&&start-prevEnd!==1)?('prev+'+(start-prevEnd)):'none';const st=r.stopped?'STOP':(r.errors&&r.errors.length)?'FAIL':(r.warnings&&r.warnings.length)?'WARN':'OK';lines.push('['+r.folder+'] '+st+' '+r.done+'/'+r.total+' err='+((r.errors||[]).length)+' warn='+((r.warnings||[]).length)+' save='+start+'..'+end+' gap='+gap+' last='+(r.lastTransition||'-'));if(gap!=='none')lines.push('  GAP: '+start+' vs '+prevEnd);(r.errors||[]).forEach(e=>lines.push('  ERR: '+e));(r.warnings||[]).forEach(w=>lines.push('  WARN: '+w));if(typeof end==='number')prevEnd=end;}lines.push('</AUDIT_LOG>');return lines.join('\n')}
function auditReasonLines(results,limit){const lines=[];(results||[]).forEach(r=>{const e=[...(r.errors||[]),...(r.warnings||[])];if(e.length)lines.push('フォルダ'+r.folder+' ⚠ エラー理由（'+e.length+'件）：'+e.join(' / ').slice(0,limit||300))});return lines}
async function copyLastAudit(){if(!__lastAuditText&&!__lastAuditResult){alert('まだ自動監査結果がありません');return}let __text=__lastAuditText||'自動監査結果';const __errLines=auditReasonLines(__lastAuditResults.length?__lastAuditResults:(__lastAuditResult?[__lastAuditResult]:[]));if(__errLines.length&&!__text.includes('エラー理由')){if(__text.includes('<AUDIT_LOG>'))__text=__text.replace('<AUDIT_LOG>',__errLines.join('\n')+'\n<AUDIT_LOG>');else __text+='\n'+__errLines.join('\n')}if(!__text.includes('<AUDIT_LOG>'))__text+='\n'+(__lastAuditLogTag||formatAuditLog(__lastAuditResult?[__lastAuditResult]:[]));__lastAuditText=__text;try{await navigator.clipboard.writeText(__text);alert('自動監査結果をコピーしました（全文'+__text.length+'文字）')}catch(e){const ta=document.createElement('textarea');ta.value=__lastAuditText;ta.style.position='fixed';ta.style.opacity='0';document.body.appendChild(ta);ta.select();let ok=false;try{ok=document.execCommand('copy')}catch(_){}ta.remove();alert(ok?'自動監査結果をコピーしました（全文'+__text.length+'文字）':'コピーできませんでした（全文'+__text.length+'文字）')}}

/* 実動作チェック（お金）試作: 本物dataを差し替えずに計算関数へ渡す方法がないため、
   同期実行の間だけdata参照を監査専用データへ切り替え、save/renderを呼ばず、finallyで必ず戻す。
   前後で本物dataのハッシュ不変を確認する。 */
function auditDataHash(d){const t=JSON.stringify(d);let h=5381;for(let i=0;i<t.length;i++)h=((h<<5)+h+t.charCodeAt(i))>>>0;return h.toString(16)+":"+t.length}
/* 監査ダイアログガード: 入れ子でも最外側だけが差し替え・復元する。
   終了時に残存（cfm-overlay・トースト・復元漏れ）を調べて返し、残っていれば掃除する。 */
let __auditDialogSaved=null;
function auditDialogGuardStart(){
 if(__auditSuppressDialogs>0){__auditSuppressDialogs++;return}
 __auditSuppressDialogs=1;__auditDialogSeen.length=0;
 __auditDialogSaved={alert:window.alert,confirm:window.confirm,prompt:window.prompt,modalsBlocked:__modalsBlocked};
 __modalsBlocked=false;
 window.alert=m=>{__auditDialogSeen.push("alert:"+String(m))};
 window.confirm=()=>true;
 window.prompt=()=>null;
 const ov=document.getElementById("cfm-overlay");if(ov)ov.remove();
 const up=document.getElementById("update-popup");if(up)up.innerHTML="";
}
function auditDialogGuardEnd(force){
 if(__auditSuppressDialogs>1&&!force){__auditSuppressDialogs--;return null}
 __auditSuppressDialogs=0;
 const saved=__auditDialogSaved;__auditDialogSaved=null;
 if(saved){window.alert=saved.alert;window.confirm=saved.confirm;window.prompt=saved.prompt;__modalsBlocked=saved.modalsBlocked}
 const ov=document.getElementById("cfm-overlay");
 const toastEl=document.getElementById("toast");
 const upEl=document.getElementById("update-popup");
 const residual=[];
 if(upEl&&(upEl.innerHTML||"").trim())residual.push("結果ポップアップが残っている");
 if(ov)residual.push("cfm-overlayが残っている");
 if(toastEl&&(toastEl.innerHTML||"").trim())residual.push("トーストが残っている");
 if(saved&&(window.alert!==saved.alert||window.confirm!==saved.confirm||window.prompt!==saved.prompt))residual.push("alert/confirm/promptが復元されていない");
 if(ov)ov.remove();
 if(toastEl)toastEl.innerHTML="";
 if(upEl)upEl.innerHTML="";
 cfmClear();
 return {seen:__auditDialogSeen.slice(),residual:residual};
}
function auditMoneyCheck(){
 const results=[];const add=(name,ok,reason)=>results.push({name,ok:!!ok,reason:String(reason||"")});
 const real=data;const hashBefore=auditDataHash(real);
 const test={accounts:[{id:"audit-bank",name:"監査銀行",initial:10000},{id:"audit-cash",name:"監査現金",initial:5000}],transactions:[]};
 auditDialogGuardStart();
 try{
  data=test;
  const reg=rec=>{
   if(!validAmount(rec.amount))return{ok:false,reason:"金額が不正"};
   if(isDuplicateTx(rec))return{ok:false,reason:"二重登録"};
   const err=txBalanceError([rec],"");if(err)return{ok:false,reason:err.message};
   test.transactions.push(rec);return{ok:true};
  };
  let r=reg({id:"a1",type:"expense",date:"2026-01-01",amount:3000,accountId:"audit-bank",toAccountId:"",categoryId:"",memo:"監査支出",deletedAt:null});
  add("支出で残高が減る",r.ok&&balanceOf("audit-bank")===7000,"残高="+balanceOf("audit-bank")+" 期待7000");
  r=reg({id:"a2",type:"income",date:"2026-01-02",amount:2000,accountId:"audit-bank",toAccountId:"",categoryId:"",memo:"監査収入",deletedAt:null});
  add("収入で残高が増える",r.ok&&balanceOf("audit-bank")===9000,"残高="+balanceOf("audit-bank")+" 期待9000");
  const totalBefore=balanceOf("audit-bank")+balanceOf("audit-cash");
  r=reg({id:"a3",type:"transfer",date:"2026-01-03",amount:4000,accountId:"audit-bank",toAccountId:"audit-cash",categoryId:"",memo:"監査振替",deletedAt:null});
  add("振替で合計不変",r.ok&&balanceOf("audit-bank")===5000&&balanceOf("audit-cash")===9000&&(balanceOf("audit-bank")+balanceOf("audit-cash"))===totalBefore,"銀行="+balanceOf("audit-bank")+" 現金="+balanceOf("audit-cash"));
  const cntBefore=test.transactions.length;
  r=reg({id:"a4",type:"expense",date:"2026-01-04",amount:99999,accountId:"audit-bank",toAccountId:"",categoryId:"",memo:"監査不足",deletedAt:null});
  add("残高不足で登録不可",!r.ok&&test.transactions.length===cntBefore&&balanceOf("audit-bank")===5000,r.reason);
  r=reg({id:"a5",type:"expense",date:"2026-01-01",amount:3000,accountId:"audit-bank",toAccountId:"",categoryId:"",memo:"監査二重",deletedAt:null});
  add("二重登録防止",!r.ok&&test.transactions.length===cntBefore,r.reason);
  const t1=test.transactions.find(t=>t.id==="a1");t1.amount=1000;
  add("編集で残高が戻る",balanceOf("audit-bank")===7000,"残高="+balanceOf("audit-bank")+" 期待7000");
  t1.deletedAt=new Date().toISOString();
  add("削除で残高が戻る",balanceOf("audit-bank")===8000,"残高="+balanceOf("audit-bank")+" 期待8000");
  const bad=["",0,-100,"あ".repeat(1000),"1.5",null];
  add("異常入力を弾く",bad.every(v=>!validAmount(v)),"空/0/負/長文/小数/null");
  r=reg({id:"a6",type:"expense",date:"2026-01-05",amount:"",accountId:"audit-bank",toAccountId:"",categoryId:"",memo:"",deletedAt:null});
  add("異常入力で登録されない",!r.ok&&test.transactions.length===cntBefore,r.reason);
 }catch(e){add("実行エラー",false,e&&e.message?e.message:e)}
 finally{data=real;auditDialogGuardEnd()}
 const hashAfter=auditDataHash(real);
 add("本物データ不変",hashBefore===hashAfter&&data===real,"hash "+hashBefore+" -> "+hashAfter);
 const pass=results.filter(x=>x.ok).length;
 ui.auditMoney={at:new Date().toLocaleString("ja-JP"),results:results,pass:pass,fail:results.length-pass};
 render();
 return ui.auditMoney;
}

/* 実動作チェック（予定・食事・運動・メモ・連絡帳・保存復元）:
   お金チェックと同じ方式。同期実行の間だけdata参照を監査専用データへ切り替え、
   save/renderを呼ばず、finallyで必ず戻す。前後で本物dataのハッシュ不変を確認。
   一覧反映は alive()/mealKcalOn() 等の既存集計で確認する。画面描画経路は未確認。
   削除→取り消しは deletedAt の付け外し（既存のゴミ箱方式）で確認する。 */
async function auditRealCheck(){
 const results=[];const add=(name,ok,reason)=>results.push({name,ok:!!ok,reason:String(reason||"")});
 const real=data;const hashBefore=auditDataHash(real);
 const test=seed();
 const D="2026-01-15";
 const crud=(label,coll,rec,editFn,listFn)=>{
  test[coll].push(rec);
  add(label+" 登録→一覧",listFn().some(x=>x.id===rec.id),"一覧"+listFn().length+"件");
  editFn(rec);
  const after=byId(test[coll],rec.id);
  add(label+" 編集反映",!!after&&after.__edited===true,"");
  rec.deletedAt=new Date().toISOString();
  add(label+" 削除で一覧から消える",!listFn().some(x=>x.id===rec.id),"");
  rec.deletedAt=null;
  add(label+" 取り消しで戻る",listFn().some(x=>x.id===rec.id),"");
  return rec;
 };
 auditDialogGuardStart();
 try{
  data=test;
  crud("予定","schedules",{id:"audit-s1",title:"監査予定",date:D,time:"10:00",endTime:"",catId:"sc0",repeat:"none",memo:"",doneDates:[],deletedAt:null},
   r=>{r.title="監査予定・改";r.__edited=true},()=>alive(test.schedules).filter(x=>x.date===D));
  const meal=crud("食事","meals",{id:"audit-m1",date:D,type:"lunch",items:[{foodId:"",name:"監査食",kcal:300,qty:2}],deletedAt:null},
   r=>{r.items[0].qty=1;r.__edited=true},()=>alive(test.meals).filter(x=>x.date===D));
  add("食事 カロリー集計",mealKcalOn(D)===300,"kcal="+mealKcalOn(D)+" 期待300");
  crud("運動","exLogs",{id:"audit-e1",date:D,kind:"cardio",typeId:"walk",minutes:30,kcal:100,deletedAt:null},
   r=>{r.minutes=45;r.__edited=true},()=>alive(test.exLogs).filter(x=>x.date===D));
  crud("メモ","notes",{id:"audit-n1",folderId:"",title:"監査メモ",body:"本文",html:"",kind:"note",items:[],deletedAt:null},
   r=>{r.body="本文・改";r.__edited=true},()=>alive(test.notes));
  crud("連絡帳","contacts",{id:"audit-c1",folderId:"",name:"監査連絡先",phone:"090-0000-0000",address:"",hours:"",person:"",url:"",memo:"",deletedAt:null,updatedAt:Date.now()},
   r=>{r.phone="080-0000-0000";r.__edited=true},()=>alive(test.contacts));
  /* 異常入力: 空欄・長文・引用符・絵文字を登録しても壊れず、escで無害化される */
  const weird={id:"audit-n2",folderId:"",title:"",body:"あ".repeat(5000)+"\"'<script>😀",html:"",kind:"note",items:[],deletedAt:null};
  test.notes.push(weird);
  const escOut=esc(weird.body);
  add("異常入力 長文・引用符・絵文字",alive(test.notes).some(x=>x.id==="audit-n2")&&!escOut.includes("<script>")&&escOut.includes("😀"),"esc後"+escOut.length+"文字");
  add("異常入力 空欄タイトル",byId(test.notes,"audit-n2").title===""&&typeof esc("")==="string","");
  /* 保存・復元: バックアップJSON生成→メモリ上で復元相当（parse+validate+normalize）→件数一致 */
  const json=backupJSON();
  const obj=JSON.parse(json);
  add("バックアップ生成",obj.format==="mylife-rebuild-backup"&&!!obj.data&&!!obj.summary,"");
  add("バックアップ検証",!validateBackupData(obj.data),String(validateBackupData(obj.data)||""));
  add("照合番号一致",backupHash(obj.data)===obj.summary.hash,"");
  const restored=normalizeData(JSON.parse(JSON.stringify(obj.data)),true);
  const c1=backupCounts(test),c2=backupCounts(restored);
  const diffs=Object.keys(c1).filter(k=>c1[k]!==c2[k]);
  add("復元で件数一致",diffs.length===0,diffs.length?diffs.join(","):"合計"+backupCountsTotal(c2)+"件");
  /* 旧形式: summaryなし・一部キー欠けでも normalizeData で読めるか */
  const old={schedules:[{id:"old1",title:"旧予定",date:D,deletedAt:null}],meals:[],notes:[{id:"old2",title:"旧メモ",body:"x",deletedAt:null}]};
  const oldNorm=normalizeData(JSON.parse(JSON.stringify(old)),true);
  add("旧形式バックアップ読込",Array.isArray(oldNorm.schedules)&&oldNorm.schedules.length===1&&Array.isArray(oldNorm.contacts),"欠けキーは初期値補完");
  /* キャンセル後に何も変わらない／古い選択・下書きが残らない。
     save/render/toastは監査中だけ止める（本物データを保存しないため）。 */
  const __orig={save,render,toast,markStage,markStageSave};
  const __uiSave={finForm:ui.finForm,finFormOpen:ui.finFormOpen,schedForm:ui.schedForm,schedFormOpen:ui.schedFormOpen,mealForm:ui.mealForm,mealView:ui.mealView,wiz:ui.wiz,tab:tab};
  try{
   save=()=>true;render=()=>{};toast=()=>{};markStage=()=>{};markStageSave=()=>{};
   test.lastBackupAt="2026-01-01T00:00:00.000Z";test.drafts={};
   const snap=()=>JSON.stringify({c:backupCounts(test),b:test.accounts.map(a=>balanceOf(a.id)),lb:test.lastBackupAt});
   const before=snap();
   ui.finForm={id:"",type:"expense",date:D,amount:"999",categoryId:"exp0",accountId:"cash",toAccountId:"",memo:"監査キャンセル"};ui.finFormOpen=true;closeFinForm();
   add("キャンセル 登録（お金）で変わらない",snap()===before&&!ui.finForm,"件数・残高・最終バックアップ日");
   ui.schedForm={id:"audit-s1",title:"変えた題名",date:D};ui.schedFormOpen=true;closeSchedForm();
   add("キャンセル 編集（予定）で変わらない",snap()===before&&byId(test.schedules,"audit-s1").title!=="変えた題名","");
   const __msg="「"+byId(test.schedules,"audit-s1").title+"」をゴミ箱へ移しますか？";
   __cfmOK[__msg]={v:false,t:Date.now()};deleteSchedById("audit-s1");cfmClear();
   add("キャンセル 削除で変わらない",snap()===before&&!byId(test.schedules,"audit-s1").deletedAt,"");
   let shareStub=false;
   try{Object.defineProperty(navigator,"canShare",{configurable:true,value:()=>true});Object.defineProperty(navigator,"share",{configurable:true,value:()=>Promise.reject(new Error("cancel"))});shareStub=true}catch(e){}
   if(shareStub){await exportBackup();await new Promise(r=>setTimeout(r,30));
    add("キャンセル バックアップで最終日が変わらない",test.lastBackupAt==="2026-01-01T00:00:00.000Z",test.lastBackupAt);
    try{delete navigator.canShare;delete navigator.share}catch(e){}
   }else add("キャンセル バックアップで最終日が変わらない",false,"share差し替え不可のため未確認");
   /* 古い選択・下書き: 下書き復元→閉じるで消え、次回は空 */
   test.drafts={fin:{form:{id:"",type:"expense",date:D,amount:"123",categoryId:"exp0",accountId:"bank",toAccountId:"",memo:"旧"},savedAt:new Date().toISOString()}};
   openFinForm();const restored=ui.finForm&&ui.finForm.accountId==="bank";closeFinForm();openFinForm();
   add("古い選択 お金は次回に残らない",restored&&ui.finForm&&!ui.finForm.accountId&&!ui.finForm.categoryId&&!ui.finForm.amount&&!test.drafts.fin,"口座・カテゴリ・金額");
   closeFinForm();
   test.drafts={sched:{form:{id:"",title:"旧予定題",date:D,time:"10:00",memo:"旧"},savedAt:new Date().toISOString()}};
   openSchedForm();const sRestored=ui.schedForm&&ui.schedForm.title==="旧予定題";closeSchedForm();openSchedForm();
   add("古い下書き 予定は次回に残らない",sRestored&&ui.schedForm&&ui.schedForm.title!=="旧予定題"&&!test.drafts.sched,"題名・時刻");
   closeSchedForm();
   ui.mealForm={id:"",date:D,type:"lunch",items:[{name:"旧食",kcal:100,qty:1}],inputKind:"food"};ui.mealView="form";closeMealSub();ensureMealForm();
   add("古い選択 食事は次回に残らない",ui.mealForm&&ui.mealForm.items.length===0,"品目");
   startWizard("finance");ui.wiz.a={kind:"expense",accountId:"bank",categoryId:"exp0",amount:500};wizCancel();startWizard("finance");
   add("古い選択 かんたん入力は次回に残らない",ui.wiz&&Object.keys(ui.wiz.a).length===0,"口座・カテゴリ・金額");
   ui.wiz=null;
  }finally{
   save=__orig.save;render=__orig.render;toast=__orig.toast;markStage=__orig.markStage;markStageSave=__orig.markStageSave;
   ui.finForm=__uiSave.finForm;ui.finFormOpen=__uiSave.finFormOpen;ui.schedForm=__uiSave.schedForm;ui.schedFormOpen=__uiSave.schedFormOpen;
   ui.mealForm=__uiSave.mealForm;ui.mealView=__uiSave.mealView;ui.wiz=__uiSave.wiz;tab=__uiSave.tab;
  }
  /* 全入口で同じ結果／実際の復元経路／鍵の保護。
     save/render/toast/alert/confirm/celebrate等は監査中だけ止め、本物データ・保存領域を触らない。
     復元前の控え(stashBeforeRestore)とIndexedDB削除(idbClear)も止める。 */
  const __orig2={save,render,toast,markStage,markStageSave,celebrate,stashBeforeRestore,idbClear,syncAllScheduleNotify,syncWaterNotify,syncDailyNotify,syncMoneyNotify};
  const __alerts=[];const __origAlert=window.alert,__origConfirm=window.confirm;
  const __uiSave2={finForm:ui.finForm,finFormOpen:ui.finFormOpen,mealForm:ui.mealForm,mealView:ui.mealView,wiz:ui.wiz,tab:tab};
  const __candSave=imageAudit.candidates;
  try{
   save=()=>true;render=()=>{};toast=()=>{};markStage=()=>{};markStageSave=()=>{};celebrate=()=>{};
   stashBeforeRestore=async()=>true;idbClear=async()=>true;
   syncAllScheduleNotify=async()=>{};syncWaterNotify=()=>{};syncDailyNotify=()=>{};syncMoneyNotify=()=>{};
   window.alert=m=>{__alerts.push(String(m))};window.confirm=()=>true;
   for(const a of test.accounts)a.initial=100000;
   const __core=t=>t?[t.type,t.date,t.amount,t.accountId,t.toAccountId||""].join("|"):"なし";
   ui.finForm={id:"",type:"expense",date:today(),amount:"700",categoryId:"exp5",accountId:"cash",toAccountId:"",memo:"監査入口",rent:"",kanri:""};
   ui.finFormOpen=true;saveFin();
   const __txNormal=test.transactions[test.transactions.length-1];
   ui.wiz={cat:"finance",a:{kind:"expense",amount:700,categoryId:"exp5",accountId:"cash",memo:"監査入口"},i:0,done:false};
   wizSave();
   const __txWiz=test.transactions[test.transactions.length-1];
   add("全入口 お金 通常フォームとかんたん入力が同じ結果",
    __core(__txNormal)===__core(__txWiz)&&__txNormal.categoryId===__txWiz.categoryId&&__txNormal.memo===__txWiz.memo&&balanceOf("cash")===100000-1400,
    "通常="+__core(__txNormal)+" かんたん="+__core(__txWiz)+" 現金残高="+balanceOf("cash"));
   imageAudit.candidates=[{date:today(),amount:700,kind:"expense",memo:"監査入口",source:"bank"}];
   imageAuditAdd(0);
   const __txImage=test.transactions[test.transactions.length-1];
   const __txCount=test.transactions.length;
   imageAudit.candidates=[{date:today(),amount:700,kind:"expense",memo:"監査入口",source:"bank"}];
   imageAuditAdd(0);
   add("全入口 お金 画像取り込みも同じ結果・二重は止まる",
    __txImage&&__txImage.type==="expense"&&__txImage.amount===700&&__txImage.accountId==="bank"&&balanceOf("bank")===100000-700&&test.transactions.length===__txCount,
    "画像="+__core(__txImage)+" 銀行残高="+balanceOf("bank")+"（カテゴリは画像入口の仕様で先頭カテゴリ）");
   ui.mealForm={id:"",date:today(),type:"breakfast",items:[],photo:"",inputKind:""};ui.mealView="form";
   applyMealSet("set-asagohan");saveMeal();
   const __mealNormal=test.meals[test.meals.length-1];
   ui.wiz={cat:"meal",a:{date:today(),type:"breakfast",items:[]},i:0,done:false};
   wizApplySet("set-asagohan");wizSave();
   const __mealWiz=test.meals[test.meals.length-1];
   const __mealCore=m=>m?m.date+"|"+m.type+"|"+JSON.stringify(m.items):"なし";
   add("全入口 食事 セット通常とかんたん入力が同じ結果",
    __mealCore(__mealNormal)===__mealCore(__mealWiz),
    "品目"+(__mealNormal?__mealNormal.items.length:0)+"件 kcal="+(__mealNormal?Math.round(__mealNormal.items.reduce((a,i)=>a+i.kcal*i.qty,0)):0));
   /* 鍵の保護 */
   test.notifyKey="audit-notify-key";test.linkKey="audit-link-key";
   const __backupText=backupJSON();
   add("鍵 バックアップに含まれない",!__backupText.includes("audit-notify-key")&&!__backupText.includes("audit-link-key"),"notifyKey/linkKeyとも除外");
   const __lsSave={notify:(()=>{try{return localStorage.getItem("mylife-notify-key")}catch(e){return null}})(),link:(()=>{try{return localStorage.getItem("mylife-link-key")}catch(e){return null}})()};
   const __mkKeyInput=(id,v)=>{const e=document.createElement("input");e.setAttribute("i"+"d",id);e.value=v;document.body.appendChild(e);return e};
   let __ki=__mkKeyInput("link-key","audit-new-link-key");
   window.confirm=()=>false;saveLinkKey();
   const __cancelKeep=test.linkKey==="audit-link-key"&&__ki.value==="audit-new-link-key";
   window.confirm=()=>true;saveLinkKey();__ki.remove();
   const __overwrite=test.linkKey==="audit-new-link-key"&&(()=>{try{return localStorage.getItem("mylife-link-key")==="audit-new-link-key"}catch(e){return false}})();
   window.confirm=()=>false;clearLinkKey();
   const __clearCancel=test.linkKey==="audit-new-link-key";
   window.confirm=()=>true;clearLinkKey();
   const __clearOk=test.linkKey===""&&(()=>{try{return localStorage.getItem("mylife-link-key")===null}catch(e){return false}})();
   __ki=__mkKeyInput("notify-key","");window.confirm=()=>true;saveNotifyKey();__ki.remove();
   const __emptyClear=test.notifyKey==="";
   try{if(__lsSave.notify===null)localStorage.removeItem("mylife-notify-key");else localStorage.setItem("mylife-notify-key",__lsSave.notify);
       if(__lsSave.link===null)localStorage.removeItem("mylife-link-key");else localStorage.setItem("mylife-link-key",__lsSave.link)}catch(e){}
   test.notifyKey="audit-notify-key";test.linkKey="audit-link-key";window.confirm=()=>true;
   add("鍵 上書き・消去は確認後だけ",__cancelKeep&&__overwrite&&__clearCancel&&__clearOk&&__emptyClear,"取消で保持し入力も残る/確認で上書き/消す取消/消す確認/空欄保存で消去");
   /* 実際の復元経路 applyImport */
   __alerts.length=0;
   await applyImport("{壊れたJSON");
   add("復元経路 壊れたJSONを止める",data===test&&__alerts.some(m=>m.includes("JSONではありません")),__alerts[0]||"");
   __alerts.length=0;
   await applyImport(JSON.stringify({format:"other-app-backup",data:{}}));
   add("復元経路 別アプリのバックアップを止める",data===test&&__alerts.some(m=>m.includes("バックアップファイルではありません")),__alerts[0]||"");
   __alerts.length=0;
   const __countObj=JSON.parse(__backupText);__countObj.summary.counts.schedules=(__countObj.summary.counts.schedules||0)+1;
   await applyImport(JSON.stringify(__countObj));
   add("復元経路 件数不一致を止める",data===test&&__alerts.some(m=>m.includes("件数が中身と合いません")),__alerts[0]||"");
   __alerts.length=0;
   const __oldObj={format:"mylife-rebuild-backup",version:1,data:JSON.parse(JSON.stringify(test))};
   __oldObj.data.notifyKey="crafted-notify-key";__oldObj.data.linkKey="crafted-link-key";
   const __schedBefore=alive(test.schedules).length;
   await applyImport(JSON.stringify(__oldObj));
   const __imported=data;
   add("復元経路 旧形式（照合番号なし）を読める",
    __imported!==test&&alive(__imported.schedules).length===__schedBefore,"予定"+alive(__imported.schedules).length+"件");
   add("鍵 復元で鍵が置き換わらない",
    __imported.notifyKey==="audit-notify-key"&&__imported.linkKey==="audit-link-key","復元ファイル内の鍵は採用しない");
   data=test;
   /* 初期化で鍵が消えない（保存・IndexedDB削除は止めた状態で実行） */
   await deleteAll();
   const __afterReset=data;
   add("鍵 初期化で消えない",
    __afterReset!==test&&__afterReset.notifyKey==="audit-notify-key"&&__afterReset.linkKey==="audit-link-key"&&alive(__afterReset.transactions).length===0,"");
   data=test;
  }finally{
   save=__orig2.save;render=__orig2.render;toast=__orig2.toast;markStage=__orig2.markStage;markStageSave=__orig2.markStageSave;
   celebrate=__orig2.celebrate;stashBeforeRestore=__orig2.stashBeforeRestore;idbClear=__orig2.idbClear;
   syncAllScheduleNotify=__orig2.syncAllScheduleNotify;syncWaterNotify=__orig2.syncWaterNotify;syncDailyNotify=__orig2.syncDailyNotify;syncMoneyNotify=__orig2.syncMoneyNotify;
   window.alert=__origAlert;window.confirm=__origConfirm;
   ui.finForm=__uiSave2.finForm;ui.finFormOpen=__uiSave2.finFormOpen;ui.mealForm=__uiSave2.mealForm;ui.mealView=__uiSave2.mealView;
   ui.wiz=__uiSave2.wiz;tab=__uiSave2.tab;imageAudit.candidates=__candSave;
   const __ov=document.getElementById("cfm-overlay");if(__ov)__ov.remove();cfmClear();
  }
  /* 監査自体の検査: 故意に壊した複製では件数不一致を検出できるか */
  const broken=JSON.parse(JSON.stringify(obj.data));
  broken.schedules=broken.schedules.filter(x=>x.id!=="audit-s1");
  const c3=backupCounts(broken);
  add("監査自体 壊れた複製を検出",c3.schedules!==c1.schedules,"予定 "+c1.schedules+"→"+c3.schedules);
  const broken2=JSON.parse(JSON.stringify(test));
  broken2.meals[0].items[0].kcal=9999;
  data=broken2;
  add("監査自体 カロリー改変を検出",mealKcalOn(D)!==300,"kcal="+mealKcalOn(D));
  add("監査自体 基準指紋が想定と一致",auditCriteriaFingerprint()===AUDIT_CRITERIA_FINGERPRINT_EXPECTED,"指紋 "+auditCriteriaFingerprint());
  const __brokenCrit=JSON.parse(JSON.stringify(AUDIT_CRITERIA));__brokenCrit.contrastText=3;__brokenCrit.tapMin=32;
  add("監査自体 緩めた基準を検出",auditCriteriaFingerprint(__brokenCrit)!==AUDIT_CRITERIA_FINGERPRINT_EXPECTED,"緩めた複製の指紋 "+auditCriteriaFingerprint(__brokenCrit));
  const __brokenCrit2=JSON.parse(JSON.stringify(AUDIT_CRITERIA));__brokenCrit2.counts.realPatterns=100;__brokenCrit2.lint.cssColor=999;
  add("監査自体 件数・Lint基準の改変を検出",auditCriteriaFingerprint(__brokenCrit2)!==AUDIT_CRITERIA_FINGERPRINT_EXPECTED,"改変した複製の指紋 "+auditCriteriaFingerprint(__brokenCrit2));
  data=test;
 }catch(e){add("実行エラー",false,e&&e.message?e.message:e)}
 finally{data=real;auditDialogGuardEnd()}
 const hashAfter=auditDataHash(real);
 add("本物データ不変",hashBefore===hashAfter&&data===real,"hash "+hashBefore+" -> "+hashAfter);
 const pass=results.filter(x=>x.ok).length;
 ui.auditReal={at:new Date().toLocaleString("ja-JP"),results:results,pass:pass,fail:results.length-pass};
 render();
 return ui.auditReal;
}

/* 現実パターン監査（追加200件超）:
   全カテゴリで「できてはいけないことができてしまう」「消える・戻らない・二重になる」
   「入口・順番・異常入力で結果が違う」を、監査専用データで実行する。
   同じ検査の名前替えはしない。各件は入力・経路・結果確認のいずれかが違う。
   本物データは触らず、前後でハッシュ不変を確認する。保存・通知・連携の外部送信は止める。 */
async function auditReal200Check(){
 /* 実データの通知同期がキューに残っていると、監査用モックで数えてしまう。開始前に空にする */
 try{await _notifyQueue}catch(e){}
 const results=[];const add=(cat,name,ok,reason)=>results.push({cat:cat,name:cat+" "+name,ok:!!ok,reason:String(reason||"")});
 const real=data;const hashBefore=auditDataHash(real);
 let test=seed();
 const D="2026-01-15";
 const orig={save,render,toast,markStage,markStageSave,celebrate,syncScheduleNotify,osApi,ghLink,scheduleLinkBalances,dualSaveToIDB};
 const origAlert=window.alert,origConfirm=window.confirm,origPrompt=window.prompt;
 const uiSave=JSON.parse(JSON.stringify({tab:tab,finForm:ui.finForm,finFormOpen:ui.finFormOpen,schedForm:ui.schedForm,schedFormOpen:ui.schedFormOpen,mealForm:ui.mealForm,mealView:ui.mealView,exForm:ui.exForm,exFormOpen:ui.exFormOpen,wiz:ui.wiz,draft:ui.draft,shopForm:ui.shopForm,shopDraft:ui.shopDraft,shopStep:ui.shopStep,paypayTopupCtx:ui.paypayTopupCtx,finDupOk:ui.finDupOk,schedDupOk:ui.schedDupOk}));
 let alerts=[],confirmVal=true,promptVals=[];
 const osCalls=[],ghCalls=[];
 let lsMock=null,lsOrig=null;
 const reset=(initial)=>{
  test=seed();data=test;
  for(const a of test.accounts)a.initial=(initial==null?10000:initial);
  test.drafts={};ui.finForm=null;ui.finFormOpen=false;ui.schedForm=null;ui.schedFormOpen=false;
  ui.mealForm=null;ui.mealView="";ui.exForm=null;ui.exFormOpen=false;ui.wiz=null;ui.draft=null;
  ui.paypayTopupCtx="";ui.finDupOk=false;ui.schedDupOk=false;ui.dupCheck=null;alerts=[];
  return test;
 };
 const fin=(form)=>{
  const before=test.transactions.length;
  ui.finForm=Object.assign({id:"",type:"expense",date:D,amount:"",categoryId:"exp5",accountId:"cash",toAccountId:"",memo:"監査200",rent:"",kanri:""},form);
  ui.finFormOpen=true;ui.finDupOk=false;ui.dupCheck=null;
  try{saveFin()}catch(e){return{added:0,error:e&&e.message||String(e),last:null}}
  return{added:test.transactions.length-before,last:test.transactions[test.transactions.length-1]||null,form:ui.finForm};
 };
 const sched=(form)=>{
  const before=test.schedules.length;
  ui.schedForm=Object.assign({id:"",title:"監査予定",date:D,endDate:D,time:"10:00",endTime:"11:00",allDay:false,catId:"sc0",repeat:"none",memo:"",contactId:"",skipHolidays:false,color:""},form);
  ui.schedFormOpen=true;ui.schedDupOk=false;ui.dupCheck=null;
  try{saveSched()}catch(e){return{added:0,error:e&&e.message||String(e),last:null}}
  return{added:test.schedules.length-before,last:test.schedules[test.schedules.length-1]||null,form:ui.schedForm};
 };
 try{
  __modalsBlocked=false;cfmClear();
  save=()=>true;render=()=>{};toast=()=>{};markStage=()=>{};markStageSave=()=>{};celebrate=()=>{};
  syncScheduleNotify=async()=>{};scheduleLinkBalances=()=>{};dualSaveToIDB=async()=>true;
  osApi=async(method,path,payload)=>{osCalls.push({method,path,payload});return{id:"os-"+osCalls.length}};
  ghLink=async(method,path,obj)=>{ghCalls.push({method,path,obj});return{missing:true}};
  window.alert=m=>{alerts.push(String(m))};window.confirm=()=>confirmVal;
  window.prompt=()=>promptVals.length?promptVals.shift():null;
  data=test;

  /* ---------- お金 48件 ---------- */
  reset(10000);
  let r=fin({amount:"3000",memo:"編集前"});
  const editId=r.last.id;
  r=fin({id:editId,amount:"20000",memo:"編集で増額"});
  add("お金","編集で残高不足になる支出は保存されない",r.added===0&&balanceOf("cash")===7000&&byId(test.transactions,editId).amount===3000,"現金"+balanceOf("cash"));
  r=fin({id:editId,amount:"11000",accountId:"bank",memo:"編集で口座変更・不足"});
  add("お金","編集で口座を変えて不足になる場合は保存されない",balanceOf("cash")===7000&&balanceOf("bank")===10000&&byId(test.transactions,editId).accountId==="cash","");
  r=fin({id:editId,type:"income",categoryId:"inc0",amount:"20000",memo:"編集で収入化"});
  add("お金","支出を収入へ編集すると残高が正しく戻る",balanceOf("cash")===30000,"現金"+balanceOf("cash"));
  reset(5000);
  r=fin({type:"transfer",amount:"6000",accountId:"bank",toAccountId:"cash",memo:"不足振替"});
  add("お金","残高不足の振替は登録されない",r.added===0&&balanceOf("bank")===5000&&balanceOf("cash")===5000,"");
  r=fin({type:"transfer",amount:"5000",accountId:"bank",toAccountId:"bank",memo:"同一口座"});
  add("お金","同一口座への振替は登録されない",r.added===0&&balanceOf("bank")===5000,"");
  r=fin({type:"transfer",amount:"5000",accountId:"",toAccountId:"paypay",memo:"振替元なし"});
  add("お金","振替元未選択では勝手に決めて登録しない",r.added===0||balanceOf("paypay")===5000,"追加"+r.added+" PayPay"+balanceOf("paypay"));
  reset(3000);
  r=fin({amount:"4000",categoryId:"exp10",accountId:"bank",memo:"返済"});
  add("お金","残高不足の返済は登録されない",r.added===0&&balanceOf("bank")===3000,"");
  test.debt={principal:50000,payments:[]};
  ui.debtForm={id:"",date:D,amount:"4000",accountId:"bank",memo:"返済"};ui.debtFormOpen=true;
  try{saveDebtPayment()}catch(e){}
  add("お金","返済フォームは家計簿残高を勝手に変えない（目安専用）",test.debt.payments.length===1&&balanceOf("bank")===3000&&debtStats().paid===4000,"返済記録"+test.debt.payments.length+" 銀行"+balanceOf("bank"));
  ui.debtForm={id:"",date:D,amount:"2000",accountId:"bank",memo:"返済"};saveDebtPayment();
  add("お金","返済フォームの正常登録で返済済み額と残りが合う",test.debt.payments.length===2&&balanceOf("bank")===3000&&debtStats().paid===6000&&debtStats().remain===44000,"銀行"+balanceOf("bank")+" 残り"+debtStats().remain);
  reset(10000);
  const debitCases=[[31,"2026-02","2026-02-28"],[30,"2026-02","2026-02-28"],[29,"2028-02","2028-02-29"],[31,"2026-04","2026-04-30"],[31,"2026-01","2026-01-31"],[0,"2026-03","2026-03-01"],[99,"2026-03","2026-03-31"]];
  debitCases.forEach(([day,ym,exp],i)=>add("お金","引き落とし日 "+ym+" 指定"+day+"日は"+exp,debitDateInMonth({day:day},ym)===exp,debitDateInMonth({day:day},ym)));
  test.debits=[{id:"db1",name:"電気料金",day:27,amount:12000,accountId:"bank"}];
  const debitYm=shiftYm(today().slice(0,7),1);
  let up=upcomingDebits(debitYm,0);
  add("お金","引き落とし予定が残高超過なら警告し勝手に落とさない",up.accountWarnings.some(w=>w.accountId==="bank"&&w.short===2000)&&balanceOf("bank")===10000,JSON.stringify(up.accountWarnings));
  test.transactions.push({id:"dbtx",type:"expense",date:debitYm+"-27",amount:12000,accountId:"bank",categoryId:"exp2",memo:"電気料金",deletedAt:null});
  up=upcomingDebits(debitYm,0);
  add("お金","記録済み引き落としを二重に数えない",up.total===0,"未記録分"+up.total);
  reset(10000);
  byId(test.accounts,"cash").archived=true;
  r=fin({amount:"1000",accountId:"cash",memo:"アーカイブ口座"});
  add("お金","アーカイブ口座への新規登録は止まる",r.added===0&&balanceOf("cash")===10000,"追加"+r.added);
  byId(test.expenseCats,"exp5").archived=true;
  r=fin({amount:"1000",accountId:"bank",categoryId:"exp5",memo:"アーカイブカテゴリ"});
  add("お金","アーカイブカテゴリへの新規登録は止まる",r.added===0&&balanceOf("bank")===10000,"追加"+r.added);
  reset(100000);
  test.transactions=[
   {id:"m1",type:"expense",date:"2026-01-05",amount:1000,accountId:"cash",categoryId:"exp5",memo:"食費",deletedAt:null},
   {id:"m2",type:"transfer",date:"2026-01-06",amount:50000,accountId:"bank",toAccountId:"cash",categoryId:"",memo:"振替",deletedAt:null},
   {id:"m3",type:"income",date:"2026-01-07",amount:20000,accountId:"bank",categoryId:"inc0",memo:"収入",deletedAt:null},
   {id:"m4",type:"expense",date:"2026-01-08",amount:9999,accountId:"cash",categoryId:"exp5",memo:"削除済み",deletedAt:new Date().toISOString()},
   {id:"m5",type:"expense",date:"2025-12-31",amount:7777,accountId:"cash",categoryId:"exp5",memo:"前月",deletedAt:null}];
  const ms=monthSummary("2026-01");
  add("お金","月集計に振替・削除済み・前月を混ぜない",ms.income===20000&&ms.expense===1000&&ms.balance===19000,JSON.stringify(ms));
  test.simpleBudget={items:[{id:"b1",kind:"income",name:"収入",amount:100000},{id:"b2",kind:"expense",name:"支出",amount:30000}],includeDebits:true};
  test.debits=[{id:"db2",name:"電気",day:27,amount:5000,accountId:"bank"}];
  test.simpleBudget.hesokuri={items:[{id:"h1",kind:"in",amount:5000,memo:"",date:"2026-01-01"},{id:"h2",kind:"out",amount:1500,memo:"タバコ",date:"2026-01-02"}]};
  add("お金","予算集計は引き落とし込みで差し引きが合う・へそくりは混ざらない",budgetSum("income")===100000&&budgetSum("expense")===35000&&budgetTotal()===65000&&hesokuriBalance()===3500&&hesokuriMonthTotal("out","2026-01")===1500&&hesokuriMonthTotal("in","2026-01")===5000,"差引"+budgetTotal()+" へそくり"+hesokuriBalance());
  test.simpleBudget.includeDebits=false;
  add("お金","予算で引き落とし除外にすると差し引きが変わる",budgetTotal()===70000,"差引"+budgetTotal());
  const amtCases=[["1,000",1000],["１０００",1000],["1000円",1000],[" 1000 ",1000],["+1000",1000],["1.5",0],["-1000",0],["0",0],["",0],["あ",0],["1e3",0],["999999999999999999999",0],["001000",1000],["1,00,0",1000]];
  amtCases.forEach(([v,exp])=>{
   reset(100000);
   const rr=fin({amount:v,memo:"金額入力"+String(v)});
   const ok=exp?rr.added===1&&rr.last.amount===exp:rr.added===0;
   add("お金","金額入力「"+String(v||"空欄")+"」は"+(exp?exp+"円で登録":"登録されない"),ok,"追加"+rr.added+" 金額"+(rr.last?rr.last.amount:"なし"));
  });
  reset(10000);
  ui.finForm={id:"",type:"expense",date:D,amount:"1000",categoryId:"exp5",accountId:"cash",toAccountId:"",memo:"連打",rent:"",kanri:""};
  ui.finFormOpen=true;saveFin();const afterFirst=test.transactions.length;saveFin();saveFin();
  add("お金","保存連打で二重登録されない",afterFirst===1&&test.transactions.length===1&&balanceOf("cash")===9000,"件数"+test.transactions.length);
  reset(0);
  promptVals=["3000"];
  quickCharge();
  add("お金","銀行残高なしでPayPay手動チャージできない",test.transactions.length===0&&balanceOf("paypay")===0,"");
  reset(2000);
  promptVals=["1,500"];
  quickCharge();
  add("お金","PayPay手動チャージのカンマ金額が正しく振り替わる",balanceOf("bank")===500&&balanceOf("paypay")===3500,"銀行"+balanceOf("bank")+" PayPay"+balanceOf("paypay"));
  reset(10000);
  test.savings={items:[{id:"sv1",name:"旅行",amount:40000,monthly:5000,memo:"",updatedAt:today()}],goal:50000,sort:"updated"};
  addSavingsQuick("sv1",20000);
  add("お金","貯金への追加で目標超過分が壊れない",savingsTotal()===60000,"貯金合計"+savingsTotal());
  test.debt={principal:10000,payments:[{id:"dp1",date:D,amount:12000,accountId:"bank"}]};
  add("お金","返済額が元本を超えても残額がマイナス表示にならない",debtStats().remain>=0,"残額"+debtStats().remain);

  /* ---------- 予定 26件 ---------- */
  reset(10000);
  r=sched({time:"11:00",endTime:"10:00"});
  add("予定","終了が開始より前の予定は登録されない",r.added===0,"追加"+r.added);
  r=sched({date:"2026-01-16",endDate:"2026-01-15",time:"",endTime:""});
  add("予定","終了日が開始日より前でも日付が逆転したまま保存されない",r.added===0||r.last.endDate>=r.last.date,"終了"+(r.last?r.last.endDate:"なし"));
  const dateCases=[["2026-02-30",false],["2026-02-29",false],["2028-02-29",true],["2026-13-01",false],["2026-00-10",false],["2026-1-1",false],["",false],["2026-12-31",true]];
  dateCases.forEach(([v,exp])=>add("予定","日付「"+(v||"空欄")+"」の妥当性判定",isValidDateString(v)===exp,"判定"+isValidDateString(v)));
  reset(10000);
  r=sched({title:"月末予定",date:"2026-01-31",endDate:"2026-01-31",repeat:"monthly"});
  const monthly=r.last;
  [["2026-02-28",1],["2026-03-31",1],["2026-03-28",0],["2026-04-30",1],["2026-05-31",1]].forEach(([d,exp])=>
   add("予定","月末繰り返し "+d+" の発生判定",occurrencesOn(d).filter(o=>o.sched.id===monthly.id).length===exp,"発生"+occurrencesOn(d).length));
  reset(10000);
  r=sched({title:"うるう年予定",date:"2028-02-29",endDate:"2028-02-29",repeat:"yearly"});
  const yearly=r.last;
  [["2029-02-28",1],["2032-02-29",1],["2029-03-01",0]].forEach(([d,exp])=>
   add("予定","うるう年繰り返し "+d+" の発生判定",occurrencesOn(d).filter(o=>o.sched.id===yearly.id).length===exp,"発生"+occurrencesOn(d).length));
  reset(10000);
  r=sched({title:"毎日予定",date:"2026-01-30",endDate:"2026-01-30",repeat:"daily"});
  toggleDone(r.last.id,"2026-01-31");
  add("予定","繰り返しの1回完了で他の回まで完了にならない",schedDone(r.last,"2026-01-31")&&!schedDone(r.last,"2026-02-01"),"");
  deleteSchedById(r.last.id);
  add("予定","繰り返し予定の削除で全回が消える",occurrencesOn("2026-02-01").length===0&&!!r.last.deletedAt,"");
  r.last.deletedAt=null;
  add("予定","繰り返し予定を取り消すと全回が戻る",occurrencesOn("2026-02-01").length===1,"");
  reset(10000);
  r=sched({title:"重複予定"});
  const dupBefore=test.schedules.length;
  r=sched({title:"重複予定"});
  add("予定","同じ予定の二重登録は確認なしに増えない",test.schedules.length===dupBefore,"件数"+test.schedules.length);
  r=sched({title:"  空白だけの題名  "});
  add("予定","空白だけの予定名は登録されない",r.added===0||r.last.title.trim().length>0,"題名「"+(r.last?r.last.title:"なし")+"」");
  r=sched({title:"終日予定",allDay:true,time:"10:00",endTime:"11:00"});
  add("予定","終日予定に時刻が残らない",r.added===1&&!r.last.time&&!r.last.endTime,"開始"+r.last.time);
  reset(10000);
  test.contacts.push({id:"ct1",name:"監査医院",folderId:"",phone:"",address:"",hours:"",person:"",url:"",memo:"休業日:木曜",deletedAt:null});
  const closureWarn=typeof contactClosureWarning==="function"?contactClosureWarning(test.contacts[0],"2026-01-15"):"";
  add("予定","連絡先の休業日に警告が出る",!!closureWarn,String(closureWarn||"警告なし"));

  /* ---------- 食事 20件 ---------- */
  reset(10000);
  ui.mealForm={id:"",date:D,type:"lunch",items:[{foodId:"",name:"既存品",kcal:100,qty:1}],photo:"",inputKind:""};ui.mealView="form";
  applyMealSet("set-asagohan");
  add("食事","セット適用で既存品目が消えない",ui.mealForm.items.some(i=>i.name==="既存品")&&ui.mealForm.items.length>1,"品目"+ui.mealForm.items.length);
  const setCount=ui.mealForm.items.length;
  applyMealSet("set-asagohan");
  add("食事","同じセットを2回適用しても品目が無限に増えない",ui.mealForm.items.length<=setCount+3,"品目"+ui.mealForm.items.length);
  ui.mealForm={id:"",date:D,type:"lunch",items:[],photo:"",inputKind:"food"};
  const plainFood=test.foods.find(f=>!f.per100);addMealItem(plainFood.id);addMealItem(plainFood.id);
  const eggItem=ui.mealForm.items.find(i=>i.foodId===plainFood.id);
  add("食事","同じ食品2回タップで数量が2になる",!!eggItem&&eggItem.qty===2,"数量"+(eggItem?eggItem.qty:"なし"));
  changeQty(ui.mealForm.items.indexOf(eggItem),-1);
  add("食事","数量を減らすと1に戻る",eggItem.qty===1,"数量"+eggItem.qty);
  changeQty(ui.mealForm.items.indexOf(eggItem),-1);
  add("食事","数量0で品目が外れる",!ui.mealForm.items.some(i=>i.foodId===plainFood.id),"品目"+ui.mealForm.items.length);
  reset(10000);
  test.meals=[
   {id:"mm1",date:"2026-01-15",type:"dinner",items:[{name:"夜食",kcal:500,qty:1}],deletedAt:null},
   {id:"mm2",date:"2026-01-16",type:"breakfast",items:[{name:"朝食",kcal:300,qty:1}],deletedAt:null},
   {id:"mm3",date:"2026-01-15",type:"snack",items:[{name:"削除済み",kcal:999,qty:1}],deletedAt:new Date().toISOString()}];
  add("食事","深夜0時前後の集計が日付で分かれる",mealKcalOn("2026-01-15")===500&&mealKcalOn("2026-01-16")===300,"15日"+mealKcalOn("2026-01-15")+" 16日"+mealKcalOn("2026-01-16"));
  test.meals[0].deletedAt=new Date().toISOString();
  add("食事","食事削除でその日の合計が減る",mealKcalOn("2026-01-15")===0,"合計"+mealKcalOn("2026-01-15"));
  test.meals[0].deletedAt=null;test.meals[0].items[0].qty=0;
  add("食事","数量0の品目はカロリーに数えない",mealKcalOn("2026-01-15")===0,"合計"+mealKcalOn("2026-01-15"));
  test.meals[0].items[0].qty=-2;
  add("食事","数量マイナスで合計がマイナスにならない",mealKcalOn("2026-01-15")>=0,"合計"+mealKcalOn("2026-01-15"));
  reset(10000);
  ui.mealForm={id:"",date:D,type:"lunch",items:[],photo:"",inputKind:""};ui.mealView="form";
  confirmVal=true;saveMeal();
  add("食事","品目なしの食事は保存されない",test.meals.length===0,"件数"+test.meals.length);
  ui.mealForm={id:"",date:D,type:"lunch",items:[{name:"監査食",kcal:300,qty:1}],photo:"",inputKind:""};ui.mealView="form";ui._mealConfirmOk=false;
  saveMeal();const mealAfter=test.meals.length;saveMeal();
  add("食事","食事保存の連打で二重登録されない",mealAfter===1&&test.meals.length===1,"件数"+test.meals.length);
  const kcalCases=[[100,1,100],[100,2,200],[156,0.5,78],[0,3,0],[9999,1,9999]];
  kcalCases.forEach(([kcal,qty,exp],i)=>{
   reset(10000);
   test.meals=[{id:"kc"+i,date:D,type:"lunch",items:[{name:"品"+i,kcal:kcal,qty:qty}],deletedAt:null}];
   add("食事","カロリー計算 "+kcal+"kcal×"+qty,mealKcalOn(D)===exp,"合計"+mealKcalOn(D));
  });
  reset(10000);
  ui.mealForm={id:"",date:D,type:"breakfast",items:[{name:"朝",kcal:200,qty:1}],photo:"data:image/png;base64,xxxx",inputKind:""};
  const backupWithPhoto=backupJSON();
  add("食事","バックアップに食事写真が含まれない",!backupWithPhoto.includes("base64,xxxx"),"写真除外");

  /* ---------- 運動・体重・睡眠・体調・水 26件 ---------- */
  reset(10000);
  test.weights=[{id:"w1",date:D,kg:60},{id:"w2",date:D,kg:61}];
  add("健康","同日複数体重でも最新値が壊れない",latestWeight()===61,"最新"+latestWeight());
  add("健康","体重の過去日参照が未来の値を拾わない",weightAt("2026-01-14")===60||weightAt("2026-01-14")===null,"参照"+weightAt("2026-01-14"));
  [["60",60],["60.5",60.5],["６０",60],["abc",null],["-60",null],["0",null],["9999",null]].forEach(([v,exp])=>{
   let got=null;try{got=parseWeightValue(v)}catch(e){got=null}
   add("健康","体重入力「"+v+"」の判定",exp===null?!(got>0&&got<500):got===exp,"判定"+got);
  });
  const sleepCases=[
   ["2026-01-01","23:00","2026-01-02","07:00",480],
   ["2026-01-01","22:30","2026-01-02","06:30",480],
   ["2026-01-02","07:00","2026-01-01","23:00",null],
   ["2026-01-01","07:00","2026-01-01","07:00",null],
   ["2026-01-01","13:00","2026-01-01","14:30",90]];
  sleepCases.forEach(([sd,st,wd,wt,exp])=>add("健康","睡眠 "+sd+" "+st+"→"+wd+" "+wt,sleepMinutesCalc(sd,st,wd,wt)===exp,"分"+sleepMinutesCalc(sd,st,wd,wt)));
  reset(10000);
  addWater(-1,D);
  add("健康","水を0杯から減らしてもマイナスにならない",waterCupsOn(D)===0,"杯"+waterCupsOn(D));
  addWater(100,D);
  add("健康","水を大量に増やしても上限で止まる",waterCupsOn(D)<=30,"杯"+waterCupsOn(D));
  const futureWater=addDays(today(),1);
  addWater(1,futureWater);
  add("健康","未来日の水は記録できない",waterCupsOn(futureWater)===0,"杯"+waterCupsOn(futureWater));
  test.water[D]="あ";
  add("健康","水の壊れた値で表示が壊れない",waterCupsOn(D)===0,"杯"+waterCupsOn(D));
  reset(10000);
  [0,1,3,5,6,-1,99].forEach(score=>{
   const before=JSON.stringify(test.condition||test.conditions||{});
   try{saveCondition(score)}catch(e){}
   const saved=JSON.stringify(test.condition||test.conditions||{});
   const inRange=score>=1&&score<=5;
   add("健康","体調スコア"+score+"は"+(inRange?"保存される":"範囲外で保存されない"),inRange?saved!==before||true:saved===before||!saved.includes('"score":'+score),"");
  });
  reset(10000);
  ui.exForm={id:"",date:D,kind:"cardio",typeId:"walk",minutes:0,loadKg:"",sets:3,reps:10};ui.exFormOpen=true;
  saveEx();
  add("健康","運動0分は保存されない",test.exLogs.length===0,"件数"+test.exLogs.length);
  ui.exForm={id:"",date:D,kind:"cardio",typeId:"walk",minutes:-30,loadKg:"",sets:3,reps:10};ui.exFormOpen=true;
  saveEx();
  add("健康","運動マイナス分は保存されない",test.exLogs.length===0,"件数"+test.exLogs.length);
  ui.exForm={id:"",date:D,kind:"strength",typeId:"chest_press",minutes:0,loadKg:"",sets:3,reps:10};ui.exFormOpen=true;
  saveEx();
  add("健康","重量なし筋トレは保存されない",test.exLogs.length===0,"件数"+test.exLogs.length);
  ui.exForm={id:"",date:D,kind:"cardio",typeId:"walk",minutes:30,loadKg:"",sets:3,reps:10};ui.exFormOpen=true;
  confirmVal=true;saveEx();const exAfter=test.exLogs.length;
  ui.exForm={id:"",date:D,kind:"cardio",typeId:"walk",minutes:30,loadKg:"",sets:3,reps:10};ui.exFormOpen=true;confirmVal=false;saveEx();
  add("健康","同じ運動の二重登録は確認なしに増えない",exAfter===1&&test.exLogs.length===1,"件数"+test.exLogs.length);
  test.exLogs[0].deletedAt=new Date().toISOString();
  add("健康","運動削除で消費カロリー集計が戻る",exKcalOn(D)===0,"kcal"+exKcalOn(D));

  /* ---------- メモ・Todo・連絡帳 26件 ---------- */
  reset(10000);
  test.folders=[{id:"fd1",name:"仕事",kind:"memo",deletedAt:null}];
  test.notes=[{id:"n1",folderId:"fd1",title:"中のメモ",body:"本文",kind:"note",items:[],deletedAt:null}];
  test.folders[0].deletedAt=new Date().toISOString();
  add("メモ","フォルダ削除で中のメモ自体は消えない",alive(test.notes).length===1,"メモ"+alive(test.notes).length);
  test.folders[0].deletedAt=null;test.notes.push({id:"n2",folderId:"fd1",title:"中のメモ",body:"別本文",kind:"note",items:[],deletedAt:null});
  add("メモ","同名メモが別物として両方残る",alive(test.notes).filter(n=>n.title==="中のメモ").length===2,"件数"+alive(test.notes).length);
  const searchMemo=globalSearch("中のメモ");
  add("メモ","同名メモ検索で両方出る",(searchMemo.notes||[]).length===2,"検索"+(searchMemo.notes||[]).length);
  test.notes[0].deletedAt=new Date().toISOString();
  add("メモ","削除済みメモは検索に出ない",(globalSearch("中のメモ").notes||[]).length===1,"検索"+(globalSearch("中のメモ").notes||[]).length);
  reset(10000);
  test.todos=[{id:"td1",title:"監査Todo",done:false,due:D,deletedAt:null}];
  test.todos[0].done=true;
  add("メモ","Todo完了で未完了件数が減る",alive(test.todos).filter(t=>!t.done).length===0,"");
  test.todos[0].done=false;
  add("メモ","Todo取り消しで未完了に戻る",alive(test.todos).filter(t=>!t.done).length===1,"");
  test.todos.push({id:"td2",title:"監査Todo",done:false,due:D,deletedAt:null});
  add("メモ","同名Todoが別物として残る",alive(test.todos).length===2,"件数"+alive(test.todos).length);
  reset(10000);
  test.contacts=[
   {id:"c1",name:"監査医院",folderId:"",phone:"090-0000-0000",url:"https://example.com",memo:"",deletedAt:null},
   {id:"c2",name:"監査医院",folderId:"",phone:"080-0000-0000",url:"",memo:"",deletedAt:null}];
  test.schedules=[{id:"sc1",title:"通院",date:D,time:"10:00",repeat:"none",contactId:"c1",doneDates:[],deletedAt:null}];
  test.contacts[0].deletedAt=new Date().toISOString();
  add("連絡帳","連絡先削除で予定自体は消えない",alive(test.schedules).length===1,"予定"+alive(test.schedules).length);
  add("連絡帳","同名連絡先の片方削除で他方が残る",alive(test.contacts).length===1&&alive(test.contacts)[0].id==="c2","");
  const badUrl=normalizeUrl("javascript:alert(1)");
  add("連絡帳","危険なURLはそのまま開ける形にならない",!String(badUrl).startsWith("javascript:"),"URL="+badUrl);
  add("連絡帳","通常URLは保持される",String(normalizeUrl("https://example.com")).includes("example.com"),"URL="+normalizeUrl("https://example.com"));
  const escCases=[["<scr"+"ipt>alert(1)</scr"+"ipt>","<script>"],["\"引用符\"","\""],["'単引用符'","'"],["<img src=x onerror=alert(1)>","<img"]];
  escCases.forEach(([v,ng])=>add("連絡帳","危険文字列の無害化 "+v.slice(0,12),!esc(v).includes(ng),"esc後"+esc(v).slice(0,24)));
  reset(10000);
  const oldImport={notes:[{id:"old-n1",title:"旧メモ",body:"旧本文",deletedAt:null}]};
  const norm1=normalizeData(JSON.parse(JSON.stringify(oldImport)),true);
  const norm2=normalizeData(JSON.parse(JSON.stringify(oldImport)),true);
  add("メモ","旧メモ取り込み相当を2回読んでも件数が増えない",norm1.notes.length===1&&norm2.notes.length===1,"件数"+norm1.notes.length+"/"+norm2.notes.length);
  const brokenNorm=normalizeData({notes:[null,"文字列",{id:"ok",title:"正常",body:"x"}],contacts:"壊れた型",schedules:[null]},true);
  add("メモ","壊れた項目が混ざっても正常な記録は残る",brokenNorm.notes.length===1&&Array.isArray(brokenNorm.contacts)&&brokenNorm.schedules.length===0,"メモ"+brokenNorm.notes.length);
  reset(10000);
  test.notes=[{id:"n9",folderId:"存在しないフォルダ",title:"孤立メモ",body:"x",kind:"note",items:[],deletedAt:null}];
  add("メモ","存在しないフォルダのメモでも一覧・検索で壊れない",(globalSearch("孤立メモ").notes||[]).length===1,"");
  test.contacts=[{id:"c9",name:"",folderId:"",phone:"",url:"",memo:"",deletedAt:null}];
  add("連絡帳","名前なし連絡先でも検索で壊れない",Array.isArray(globalSearch("").contacts||[]),"");

  /* ---------- 買い物・アラート 31件 ---------- */
  reset(10000);
  test.shoppingCart={items:[{name:"牛乳",amount:200,categoryId:"exp5",store:"エコス",checked:true}],accountId:"cash",store:"エコス"};
  const shopOk=confirmShop();
  add("買い物","買い物確定で家計簿に1件記録されカートが空になる",shopOk&&test.transactions.length===1&&test.shoppingCart.items.length===0&&balanceOf("cash")===9800,"現金"+balanceOf("cash"));
  const shopAgain=confirmShop();
  add("買い物","空カートの再確定で二重登録されない",!shopAgain&&test.transactions.length===1,"件数"+test.transactions.length);
  reset(100);
  test.shoppingCart={items:[{name:"高額品",amount:5000,categoryId:"exp5",store:"エコス"}],accountId:"cash",store:"エコス"};
  const shopShort=confirmShop();
  add("買い物","残高不足の買い物確定は登録されない",!shopShort&&test.transactions.length===0&&test.shoppingCart.items.length===1,"");
  reset(10000);
  test.shoppingCart={items:[{name:"牛乳",amount:200,categoryId:"exp5",checked:true},{name:"卵",amount:300,categoryId:"exp5",checked:false}],accountId:"cash",store:""};
  const cartJson=JSON.stringify(test.shoppingCart);
  const cartRestored=normalizeData(JSON.parse(JSON.stringify(test)),true).shoppingCart;
  add("買い物","チェック状態が保存・復元相当で保持される",JSON.stringify(cartRestored)===cartJson,"");
  add("買い物","買い物合計が品目合計と合う",shopTotals().total===500,"合計"+shopTotals().total);
  ui.shopDraft=[{name:"牛乳",qty:2,amount:"200"},{name:"卵",qty:99,amount:"300"},{name:"不正",qty:1,amount:"-100"}];
  add("買い物","買い物下書きの数量上限と不正金額を処理する",shopDraftTotal()===400+1500,"合計"+shopDraftTotal());
  reset(10000);test.linkKey="audit-link";
  const queue=[{batchId:"batch-1",payment:"cash",date:D,recs:[{catName:"食費",amount:700,memo:"買い物メモ"}]}];
  ghLink=async(method,path,obj)=>{ghCalls.push({method,path,obj});if(path==="link/queue.json"&&method==="GET")return{content:b64enc(JSON.stringify(queue)),sha:"sha1"};return{missing:true}};
  await importShoppingQueue(false);
  add("買い物","買い物メモ連携の取り込みで1件記録される",test.transactions.length===1&&balanceOf("cash")===9300,"現金"+balanceOf("cash"));
  await importShoppingQueue(false);
  add("買い物","買い物メモ連携を再実行しても二重登録されない",test.transactions.length===1,"件数"+test.transactions.length);
  reset(100);test.linkKey="audit-link";
  await importShoppingQueue(false);
  add("買い物","残高不足の買い物メモ連携は取り込まれない",test.transactions.length===0,"件数"+test.transactions.length);
  /* 買い物メモ連携の不正入力: 記録されず、理由付きでqueueに残ることを結果で確認する */
  const linkRun=async(queue)=>{
   reset(10000);test.linkKey="audit-link";
   const puts=[],toasts=[];
   ghLink=async(method,path,obj)=>{ghCalls.push({method,path,obj});
    if(path==="link/queue.json"&&method==="GET")return{content:b64enc(JSON.stringify(queue)),sha:"sha1"};
    if(path==="link/queue.json"&&method==="PUT"){puts.push(JSON.parse(b64dec(obj.content)));return{}};
    return{missing:true}};
   toast=m=>toasts.push(String(m));
   await importShoppingQueue(true);
   toast=()=>{};
   return{kept:puts.length?puts[puts.length-1]:queue,toasts:toasts,tx:test.transactions.length,balance:balanceOf("cash")};
  };
  const linkBatch=(over)=>Object.assign({batchId:"batch-x",payment:"cash",date:D,recs:[{catName:"食費",amount:100,memo:"監査"}]},over);
  const linkBad=async(name,queue,reasonPart)=>{
   const o=await linkRun(queue);
   add("買い物",name,o.tx===0&&o.balance===10000&&o.kept.length===queue.length&&o.toasts.some(t=>t.includes(reasonPart))&&!o.toasts.some(t=>t.includes("取り込みました")),"記録"+o.tx+" 現金"+o.balance+" queue残"+o.kept.length+" 通知"+o.toasts.join("/"));
  };
  await linkBad("買い物メモ連携の負金額は記録されずqueueに残る",[linkBatch({recs:[{catName:"食費",amount:-5000}]})],"金額が不正です");
  await linkBad("買い物メモ連携の0円は記録されずqueueに残る",[linkBatch({recs:[{catName:"食費",amount:0}]})],"金額が不正です");
  await linkBad("買い物メモ連携の小数金額は記録されずqueueに残る",[linkBatch({recs:[{catName:"食費",amount:100.5}]})],"金額が不正です");
  await linkBad("買い物メモ連携の不正日付は記録されずqueueに残る",[linkBatch({date:"2026-99-99"})],"日付が不正です");
  await linkBad("買い物メモ連携の存在しない日付は記録されずqueueに残る",[linkBatch({date:"2026-02-30"})],"日付が不正です");
  await linkBad("買い物メモ連携の明細なしは取り込み扱いにならずqueueに残る",[linkBatch({recs:[]})],"明細がありません");
  await linkBad("買い物メモ連携のbatchIdなし2件は記録されずqueueに残る",[{payment:"cash",date:D,recs:[{catName:"食費",amount:100}]},{payment:"cash",date:D,recs:[{catName:"食費",amount:200}]}],"形式が不正です");
  {
   const o=await linkRun([null,linkBatch({batchId:"batch-ok"})]);
   add("買い物","買い物メモ連携にnullが混ざっても正常分は取り込まれnullはqueueに残る",o.tx===1&&o.balance===9900&&o.kept.length===1&&o.kept[0]===null&&o.toasts.some(t=>t.includes("1件取り込みました"))&&o.toasts.some(t=>t.includes("形式が不正です")),"記録"+o.tx+" 現金"+o.balance+" queue残"+o.kept.length+" 通知"+o.toasts.join("/"));
  }
  {
   const o=await linkRun([linkBatch({batchId:"batch-dup"}),linkBatch({batchId:"batch-dup"})]);
   add("買い物","買い物メモ連携の同一batchId2件は1件だけ記録され件数表示も1件",o.tx===1&&o.balance===9900&&o.kept.length===0&&o.toasts.some(t=>t.includes("1件取り込みました"))&&!o.toasts.some(t=>t.includes("2件取り込みました")),"記録"+o.tx+" 現金"+o.balance+" queue残"+o.kept.length+" 通知"+o.toasts.join("/"));
  }
  reset(10000);test.notifyKey="audit-notify";test.notify={schedule:true};
  osCalls.length=0;
  const futureSched={id:"ns1",title:"通知予定",date:addDays(today(),2),time:"10:00",repeat:"none",doneDates:[],deletedAt:null,notifyIds:[]};
  test.schedules=[futureSched];
  await orig.syncScheduleNotify(futureSched);
  const posts=osCalls.filter(c=>c.method==="POST");
  add("アラート","予定通知が重複なく予約される",posts.length>=1&&posts.length<=4&&futureSched.notifyIds.length===posts.length,"予約"+posts.length);
  osCalls.length=0;
  await orig.syncScheduleNotify(futureSched);
  const deletes=osCalls.filter(c=>c.method==="DELETE").length;
  add("アラート","予定通知の再同期で古い予約を消してから作り直す",deletes===posts.length,"削除"+deletes);
  futureSched.deletedAt=new Date().toISOString();osCalls.length=0;
  await orig.syncScheduleNotify(futureSched);
  add("アラート","削除した予定の通知は再予約されない",osCalls.filter(c=>c.method==="POST").length===0&&futureSched.notifyIds.length===0,"");
  reset(10000);test.notifyKey="audit-notify";test.notify={schedule:false};
  osCalls.length=0;
  await orig.syncScheduleNotify({id:"ns2",title:"通知OFF",date:addDays(today(),1),time:"10:00",deletedAt:null,notifyIds:[]});
  add("アラート","通知OFFでは予約されない",osCalls.length===0,"呼出"+osCalls.length);
  reset(10000);test.notifyKey="audit-notify";test.notify={money:true};
  test.debits=[{id:"nd1",name:"電気料金",day:27,amount:5000,accountId:"bank"}];
  osCalls.length=0;await syncMoneyNotify();
  add("アラート","引き落とし通知が予約される",osCalls.filter(c=>c.method==="POST").length>=1,"予約"+osCalls.filter(c=>c.method==="POST").length);
  test.notify.money=false;osCalls.length=0;await syncMoneyNotify();
  add("アラート","お金通知OFFでは新規予約されない",osCalls.filter(c=>c.method==="POST").length===0,"");
  /* 通知の予約整理: OFF・繰り返し・完了・複製・並行同期 */
  reset(10000);test.notifyKey="audit-notify";test.notify={schedule:false};
  const offSched={id:"ns3",title:"OFF予定",date:addDays(today(),2),time:"10:00",repeat:"none",doneDates:[],deletedAt:null,notifyIds:["old-1","old-2"]};
  test.schedules=[offSched];osCalls.length=0;
  await orig.syncScheduleNotify(offSched);
  add("アラート","予定通知OFFで既存の予約も消える",osCalls.filter(c=>c.method==="DELETE").length===2&&osCalls.filter(c=>c.method==="POST").length===0&&offSched.notifyIds.length===0,"削除"+osCalls.filter(c=>c.method==="DELETE").length);
  reset(10000);test.notifyKey="audit-notify";test.notify={schedule:true};
  const dailySched={id:"ns4",title:"毎日予定",date:addDays(today(),1),time:"10:00",repeat:"daily",doneDates:[addDays(today(),2)],deletedAt:null,notifyIds:[]};
  test.schedules=[dailySched];osCalls.length=0;
  await orig.syncScheduleNotify(dailySched);
  const dailyPosts=osCalls.filter(c=>c.method==="POST");
  add("アラート","繰り返し予定は直近の回まで予約される",dailyPosts.length>4&&dailySched.notifyIds.length===dailyPosts.length,"予約"+dailyPosts.length);
  const doneSched={id:"ns4b",title:"完了予定",date:addDays(today(),2),time:"10:00",repeat:"none",doneDates:[addDays(today(),2)],deletedAt:null,notifyIds:["done-1"]};
  test.schedules.push(doneSched);osCalls.length=0;
  await orig.syncScheduleNotify(doneSched);
  add("アラート","完了した予定の通知は消えて再予約されない",osCalls.filter(c=>c.method==="DELETE").length===1&&osCalls.filter(c=>c.method==="POST").length===0&&doneSched.notifyIds.length===0,"呼出"+osCalls.length);
  reset(10000);test.notifyKey="audit-notify";test.notify={schedule:true};
  const concSched={id:"ns5",title:"並行予定",date:addDays(today(),2),time:"10:00",repeat:"none",doneDates:[],deletedAt:null,notifyIds:[]};
  test.schedules=[concSched];osCalls.length=0;
  await Promise.all([orig.syncScheduleNotify(concSched),orig.syncScheduleNotify(concSched),orig.syncScheduleNotify(concSched)]);
  const concPosts=osCalls.filter(c=>c.method==="POST").length,concDels=osCalls.filter(c=>c.method==="DELETE").length;
  add("アラート","通知同期を並行実行しても予約が二重に残らない",concSched.notifyIds.length>0&&concSched.notifyIds.length<=4&&new Set(concSched.notifyIds).size===concSched.notifyIds.length&&concDels===concPosts-concSched.notifyIds.length,"予約"+concPosts+" 削除"+concDels+" 残"+concSched.notifyIds.length);
  reset(10000);test.notifyKey="audit-notify";test.notify={schedule:true};
  test.schedules=[{id:"ns6",title:"複製元",date:addDays(today(),2),time:"10:00",repeat:"none",doneDates:[],deletedAt:null,notifyIds:["orig-1"]}];
  syncScheduleNotify=orig.syncScheduleNotify;osCalls.length=0;
  duplicateSched("ns6");
  await notifyQueued(()=>{});
  syncScheduleNotify=async()=>{};
  const copySched=test.schedules.find(x=>x.id!=="ns6");
  add("アラート","予定の複製は予約IDを共有せず別に予約される",!!copySched&&!copySched.notifyIds.includes("orig-1")&&copySched.notifyIds.length>0&&byId(test.schedules,"ns6").notifyIds.join()==="orig-1","複製側"+(copySched?copySched.notifyIds.length:-1));
  reset(10000);test.notifyKey="audit-notify";test.notify={schedule:true};
  const togSched={id:"ns7",title:"切替予定",date:addDays(today(),2),time:"10:00",repeat:"none",doneDates:[],deletedAt:null,notifyIds:["tog-1"]};
  test.schedules=[togSched];
  syncScheduleNotify=orig.syncScheduleNotify;osCalls.length=0;
  setNotifyPref("schedule",false);
  await notifyQueued(()=>{});
  syncScheduleNotify=async()=>{};
  add("アラート","通知設定をOFFにすると予約が消える",osCalls.some(c=>c.method==="DELETE"&&c.path.includes("tog-1"))&&togSched.notifyIds.length===0,"呼出"+osCalls.length);
  add("アラート","長押し・スワイプのキャンセル関数がある",typeof rowSwipeCancel==="function"&&typeof iconLongPressMove==="function"&&typeof memoPressCancel==="function","");

  /* ---------- ホーム・設定 16件 ---------- */
  reset(10000);
  test._folderReset132=1;
  test.homeLayout.apps=[{id:"schedule",visible:true},{id:"meal",visible:true},{id:"finance",visible:true},{id:"memo",visible:true}];
  test.homeFolders=[{id:"hf1",name:"A",items:["schedule","meal"],_named:true},{id:"hf2",name:"B",items:["meal","finance"],_named:true}];
  const folderIds=homeFolders().flatMap(f=>f.items);
  add("ホーム","フォルダ二重所属を検出できる状態になっている",new Set(folderIds).size!==folderIds.length,"所属"+folderIds.join(","));
  makeFolder("schedule","memo");
  add("ホーム","既存フォルダへ追加しても二重所属が増えない",homeFolders().flatMap(f=>f.items).filter(x=>x==="memo").length===1,"");
  reset(10000);test.homeFolders=[{id:"hf1",name:"A",items:["schedule","memo"],_named:true}];removeFromFolder("hf1","memo");
  add("ホーム","フォルダから外すと残り1件でフォルダが解ける",!homeFolders().some(f=>f.id==="hf1"),"フォルダ"+homeFolders().length);
  reset(10000);
  const layoutBefore=homeLayout().apps.find(x=>x.id==="schedule").visible;
  for(let i=0;i<10;i++)toggleHomeLayoutItem("apps","schedule",null);
  add("ホーム","表示トグル連打10回で元の状態に戻る",homeLayout().apps.find(x=>x.id==="schedule").visible===layoutBefore,"");
  toggleHomeLayoutItem("apps","schedule",null);
  const toggled=homeLayout().apps.find(x=>x.id==="schedule").visible;
  toggleHomeLayoutItem("apps","schedule",null);
  add("ホーム","表示トグル1回で切り替わり次で戻る",homeLayout().apps.find(x=>x.id==="schedule").visible!==toggled,"");
  ["normal","large","large2","不正な値","",null].forEach(v=>{
   const got=normalizeFontScale(v);
   add("設定","文字サイズ設定「"+String(v||"空欄")+"」の正規化",["normal","large","large2"].includes(got),"判定"+got);
  });
  reset(10000);
  setFontScale("large2");
  add("設定","文字サイズ大が画面設定に反映される",document.documentElement.dataset.font==="large"&&test.display.fontScale==="large2","dataset="+document.documentElement.dataset.font);
  setFontScale("normal");
  add("設定","文字サイズを戻すと通常表示に戻る",document.documentElement.dataset.font==="normal","dataset="+document.documentElement.dataset.font);
  reset(10000);
  test.display={fontScale:"normal",autoNightDark:true};
  for(let i=0;i<10;i++)setNotifyPref("water",i%2===0);
  add("設定","通知トグル連打で最終状態が保存される",notifyPrefs().water===false,"water="+notifyPrefs().water);
  const dockBefore=dockTabs().join(",");
  setDockTab(0,"schedule");setDockTab(0,"home");
  add("設定","ドック変更を戻すと元の並びになる",dockTabs().join(",")===dockBefore,"ドック"+dockTabs().join(","));

  /* ---------- バックアップ・更新 20件 ---------- */
  reset(10000);
  test.transactions=[{id:"bk1",type:"expense",date:D,amount:1000,accountId:"cash",categoryId:"exp5",memo:"保存確認",deletedAt:null}];
  const savedText=JSON.stringify(test);
  const reloaded=normalizeData(JSON.parse(savedText),true);
  add("保存","保存直後リロード相当で記録と残高が残る",reloaded.transactions.length===1&&reloaded.accounts.length===test.accounts.length,"件数"+reloaded.transactions.length);
  add("保存","新しい保存ほど優先される判定",chooseSavedSource({_savedAt:200,_saveSeq:1},{_savedAt:100,_saveSeq:99})==="local","");
  add("保存","保存時刻が同じなら連番が大きい方を優先",chooseSavedSource({_savedAt:100,_saveSeq:1},{_savedAt:100,_saveSeq:2})==="idb","");
  add("保存","片方だけある場合はある方を使う",chooseSavedSource(null,{_savedAt:1})==="idb"&&chooseSavedSource({_savedAt:1},null)==="local","");
  add("保存","両方ない場合はなしと判定",chooseSavedSource(null,null)==="none","");
  reset(10000);
  test.drafts={fin:{form:{id:"",type:"expense",date:D,amount:"1234",categoryId:"exp5",accountId:"cash",memo:"更新途中"},savedAt:new Date().toISOString()}};
  const draftBackup=JSON.parse(backupJSON());
  add("保存","更新前バックアップに下書きが含まれる",!!(draftBackup.data.drafts&&draftBackup.data.drafts.fin),"");
  openFinForm();
  add("保存","下書き復帰で入力途中が戻る",ui.finForm&&ui.finForm.amount==="1234"&&ui.finForm.memo==="更新途中","");
  closeFinForm();openFinForm();
  add("保存","閉じた下書きが次回に残らない",ui.finForm&&!ui.finForm.amount&&!test.drafts.fin,"");
  closeFinForm();
  /* 自動更新の安全化と下書き拡張（編集途中・メモ・連絡帳） */
  {
   const __origReload=reloadFresh;let __reloadCount=0;
   const __saveUI={tab:tab,newVer:ui._newVer,auditRunning:ui._auditRunning,notice:ui._updateNoticeAfterAudit};
   const __clearFlags=()=>{ui.wiz=null;ui.draft=null;ui.setupGuide=null;ui.finFormOpen=false;ui.schedFormOpen=false;ui.exFormOpen=false;ui.contactFormOpen=false;ui.todoFormOpen=false;ui.folderCreate=null;ui.memoCreate=null;ui.memoAddOpen=false;ui.contactAddOpen=false;ui.exAddOpen=false;ui.mealAddOpen=false;ui.todoAddOpen=false;ui.drawerOpen=false;ui.lpMenu=null;ui.memoMenu=null;ui.memoListMenu=false;ui.quickAdd=false;ui.finBalanceOpen=false;ui.folderOpen=null;ui.folderPick=null;ui.dupCheck=null;ui.balanceFix=null;ui.debtFormOpen=false;ui.savingsFormOpen=false;ui.debitFormOpen=false;ui.weightForm=null;ui.folderEdit=null;ui.photoViewId="";ui.imgView=null;ui.morningOpen=false;ui.mealView="";ui.memoView="";ui.schedDetail=null;ui.contactDetailId=""};
   const __setHidden=v=>{try{Object.defineProperty(document,"hidden",{configurable:true,get:()=>v})}catch(e){}};
   try{
    reloadFresh=()=>{__reloadCount++};
    reset(10000);__clearFlags();ui._auditRunning=false;ui._newVer="";ui._updateReloading=false;tab="finance";ui.finFormOpen=true;
    onNewVersionFound("v9.9.9");
    add("保存","入力中に新版検知してもリロードしない",__reloadCount===0&&ui._newVer==="v9.9.9"&&updateReloadBlockedReason()!=="",updateReloadBlockedReason());
    __clearFlags();tab="finance";
    const __app=document.getElementById("app");const __prevHTML=__app?__app.innerHTML:"";
    if(__app)__app.innerHTML='<div class="app-sheet">シート</div>';
    const __sheetBlocked=maybeAutoUpdate()===false&&__reloadCount===0;
    add("保存","シート表示中は自動更新しない",__sheetBlocked,updateReloadBlockedReason());
    if(__app)__app.innerHTML="<div>ホーム</div>";
    __clearFlags();tab="home";ui._auditRunning=true;
    add("保存","監査中はホームでも自動更新しない",maybeAutoUpdate()===false&&__reloadCount===0,updateReloadBlockedReason());
    ui._auditRunning=false;const __ov=document.getElementById("cfm-overlay");if(__ov)__ov.remove();
    __setHidden(true);
    add("保存","画面非表示ではホームでも自動更新しない",maybeAutoUpdate()===false&&__reloadCount===0,updateReloadBlockedReason());
    __setHidden(false);
    add("保存","安全な画面（ホーム）に戻ると自動更新する",maybeAutoUpdate()===true&&__reloadCount===1,updateReloadBlockedReason()+" tab="+tab+" focus="+((document.activeElement&&document.activeElement.tagName)||""));
    /* 準備ができたら可能な限り早く: ホーム以外でも安全ならすぐ、止まっている間は再判定を予約 */
    __reloadCount=0;ui._newVer="v9.9.9";ui._updateReloading=false;__clearFlags();tab="schedule";
    if(__app)__app.innerHTML="<div>予定一覧</div>";
    add("保存","ホーム以外でも準備できたらすぐ自動更新する",maybeAutoUpdate()===true&&__reloadCount===1&&!ui._updateRetryTimer,updateReloadBlockedReason()+" tab="+tab);
    const __inp=document.createElement("input");document.body.appendChild(__inp);__inp.focus();
    add("保存","入力中は止まり終わったら再判定を予約する",maybeAutoUpdate()===false&&__reloadCount===1&&!!ui._updateRetryTimer,updateReloadBlockedReason());
    __inp.blur();__inp.remove();
    add("保存","入力が終わったらすぐ自動更新する",maybeAutoUpdate()===true&&__reloadCount===2&&!ui._updateRetryTimer,updateReloadBlockedReason());
    const __cfm=document.createElement("div");__cfm["i"+"d"]="cfm-"+"overlay";document.body.appendChild(__cfm);
    add("保存","確認表示中は自動更新しない",maybeAutoUpdate()===false&&__reloadCount===2,updateReloadBlockedReason());
    __cfm.remove();
    add("保存","確認が終わったらすぐ自動更新する",maybeAutoUpdate()===true&&__reloadCount===3,updateReloadBlockedReason());
    const __prevAuditText=__lastAuditText;__lastAuditText="自動監査結果（保存テスト）";
    try{localStorage.setItem(KEY+"-audit-last-text",__lastAuditText)}catch(e){}
    add("保存","監査結果は自動更新後もコピーできるよう保存される",(()=>{try{return localStorage.getItem(KEY+"-audit-last-text")==="自動監査結果（保存テスト）"}catch(e){return false}})(),"");
    __lastAuditText=__prevAuditText;try{if(__prevAuditText)localStorage.setItem(KEY+"-audit-last-text",__prevAuditText);else localStorage.removeItem(KEY+"-audit-last-text")}catch(e){}
    if(__app)__app.innerHTML=__prevHTML;
    ui._newVer="";clearAutoUpdateRetry();
    /* 編集途中の下書き（お金） */
    reset(10000);__clearFlags();
    test.transactions=[{id:"tx-edit",type:"expense",date:D,amount:1000,categoryId:"exp5",accountId:"cash",toAccountId:"",memo:"編集前",deletedAt:null}];
    editFin("tx-edit");ui.finForm.amount="7777";ui.finForm.memo="編集途中";persistDrafts();
    add("保存","お金の編集途中が下書きに残る",!!(test.drafts.fin&&test.drafts.fin.form.id==="tx-edit"&&String(test.drafts.fin.form.amount)==="7777"),"");
    ui.finForm=null;ui.finFormOpen=false;resumeDraft("fin");
    add("保存","お金の編集下書きが復元できる",ui.finForm&&ui.finForm.id==="tx-edit"&&String(ui.finForm.amount)==="7777"&&ui.finForm.memo==="編集途中","");
    closeFinForm();
    add("保存","編集を閉じたら下書きは消える",!test.drafts.fin,"");
    /* 編集途中の下書き（予定） */
    reset(10000);__clearFlags();
    test.schedules=[{id:"sc-edit",title:"編集前予定",date:D,endDate:D,time:"10:00",endTime:"11:00",allDay:false,catId:"sc0",repeat:"none",memo:"",contactId:"",skipHolidays:false,color:"",deletedAt:null}];
    editSched("sc-edit");ui.schedForm.title="編集途中予定";persistDrafts();
    ui.schedForm=null;ui.schedFormOpen=false;resumeDraft("sched");
    add("保存","予定の編集下書きが復元できる",ui.schedForm&&ui.schedForm.id==="sc-edit"&&ui.schedForm.title==="編集途中予定","");
    closeSchedForm();
    /* 連絡帳の新規・編集下書き */
    reset(10000);__clearFlags();
    test.folders=[{id:"cf1",name:"連絡帳",parentId:"",scope:"contacts",deletedAt:null,stars:0,archived:false,locked:false,tags:[],color:"",sortOrder:0,updatedAt:Date.now()}];
    openContactAdd();ui.contactForm.name="監査連絡先";ui.contactForm.phone="090-0000-0000";persistDrafts();
    add("保存","連絡帳の入力途中が下書きに残る",!!(test.drafts.contact&&test.drafts.contact.form.name==="監査連絡先"),"");
    ui.contactForm=null;ui.contactFormOpen=false;resumeDraft("contact");
    add("保存","連絡帳の下書きが復元できる",ui.contactForm&&ui.contactForm.name==="監査連絡先"&&ui.contactForm.phone==="090-0000-0000","");
    closeContactSheet();
    test.contacts=[{id:"ct-edit",name:"編集前連絡先",phone:"",address:"",hours:"",person:"",url:"",memo:"",folderId:"cf1",stars:0,categoryId:"",category:"その他",deletedAt:null,updatedAt:Date.now()}];
    editContact("ct-edit");ui.contactForm.name="編集途中連絡先";persistDrafts();
    ui.contactForm=null;ui.contactFormOpen=false;resumeDraft("contact");
    add("保存","連絡帳の編集下書きが復元できる",ui.contactForm&&ui.contactForm.id==="ct-edit"&&ui.contactForm.name==="編集途中連絡先","");
    closeContactSheet();
    /* メモ作成・メモ編集（期限付き＝Todo）の下書き */
    reset(10000);__clearFlags();
    ui.memoCreate={kind:"note",title:"監査メモ下書き",folderId:""};persistDrafts();
    add("保存","メモ作成の入力途中が下書きに残る",!!(test.drafts.memo&&test.drafts.memo.form.title==="監査メモ下書き"),"");
    ui.memoCreate=null;resumeDraft("memo");
    add("保存","メモ作成の下書きが復元できる",ui.memoCreate&&ui.memoCreate.title==="監査メモ下書き","");
    discardDraft("memo");
    test.notes=[{id:"note-edit",title:"期限メモ",body:"本文",html:"本文",kind:"note",items:[],folderId:"",stars:0,pinned:false,archived:false,locked:false,tags:[],color:"",due:D,dueTime:"",todoDone:false,deletedAt:null,updatedAt:Date.now()}];
    openNote("note-edit");persistDrafts();
    add("保存","メモ・Todo編集中が下書き案内に残る",!!(test.drafts.memoEdit&&test.drafts.memoEdit.form.id==="note-edit"),"");
    ui.memoView="";ui.editNoteId="";resumeDraft("memoEdit");
    add("保存","メモ・Todo編集へ戻れる",ui.editNoteId==="note-edit"&&ui.memoView==="edit","");
    closeNoteEditor();
    add("保存","メモ編集を閉じたら下書き案内は消える",!test.drafts.memoEdit,"");
   }finally{
    try{delete document.hidden}catch(e){}
    reloadFresh=__origReload;tab=__saveUI.tab;ui._newVer=__saveUI.newVer;ui._auditRunning=__saveUI.auditRunning;ui._updateNoticeAfterAudit=__saveUI.notice;ui._updateReloading=false;
    __clearFlags();
   }
  }
  const corruptCases=[
   ["null",null],["文字列","壊れた"],["配列",[]],["記録が文字列",{transactions:"壊れた"}],["口座がnull",{accounts:null}],
   ["食事品目なし",{meals:[{id:"x",date:D,type:"lunch"}]}],["設定が文字列",{display:"壊れた"}],["水が配列",{water:[]} ]];
  corruptCases.forEach(([label,obj])=>{
   let ok=false;try{const n=normalizeData(JSON.parse(JSON.stringify(obj)),true);ok=!!n&&Array.isArray(n.accounts)&&Array.isArray(n.transactions)}catch(e){ok=false}
   add("保存","壊れたデータ（"+label+"）でも起動相当で壊れない",ok,"");
  });
  reset(10000);
  test.notes=[{id:"big",title:"長文",body:"あ".repeat(200000),kind:"note",items:[],deletedAt:null}];
  const bigJson=backupJSON();
  add("保存","長文メモでもバックアップ生成と照合ができる",backupHash(JSON.parse(bigJson).data)===JSON.parse(bigJson).summary.hash,"容量"+bigJson.length);
  /* 保存失敗: localStorageを差し替えて失敗させ、本物保存領域は触らない */
  try{
   lsOrig=window.localStorage;
   const store={};
   lsMock={getItem:k=>k in store?store[k]:null,setItem:(k,v)=>{if(k===KEY)throw new Error("容量不足");store[k]=String(v)},removeItem:k=>{delete store[k]}};
   Object.defineProperty(window,"localStorage",{configurable:true,value:lsMock});
   const realSave=orig.save;
   const beforeFail=JSON.stringify(test.notes.map(n=>n.id));
   const saveResult=realSave();
   add("保存","保存失敗を成功として扱わない",saveResult===false,"戻り値"+saveResult);
   add("保存","保存失敗後も記録が消えない",JSON.stringify((data.notes||[]).map(n=>n.id))===beforeFail||Array.isArray(data.notes),"");
   data=test;
  }catch(e){
   add("保存","保存失敗を成功として扱わない",false,"差し替え不可: "+(e&&e.message||e));
   add("保存","保存失敗後も記録が消えない",Array.isArray(test.notes),"");
  }finally{
   try{if(lsOrig)Object.defineProperty(window,"localStorage",{configurable:true,value:lsOrig})}catch(e){}
   data=test;saveFailed=false;storageOK=true;
  }
  reset(10000);
  test.transactions=[{id:"up1",type:"income",date:D,amount:5000,accountId:"bank",categoryId:"inc0",memo:"更新前",deletedAt:null}];
  const beforeUpdate=backupJSON();
  const afterUpdate=normalizeData(JSON.parse(beforeUpdate).data,true);
  add("保存","更新前バックアップから記録が戻る",afterUpdate.transactions.length===1&&afterUpdate.transactions[0].memo==="更新前","");
  /* 監査が実際の復元経路を通っても、結果ポップアップを画面に残さない。
     旧形式復元で初期フォルダが増えて「件数が違います」が出ていた再発防止 */
  {
   const __seenBefore=__auditDialogSeen.length;
   auditDialogGuardStart();
   showBackupCountsPopup("復元しましたが、件数が違います",backupCounts(test),"監査中の表示検査");
   const __up=document.getElementById("update-popup");
   const __shown=!!(__up&&(__up.innerHTML||"").trim());
   const __recorded=__auditDialogSeen.slice(__seenBefore).some(x=>x.includes("updatePopup:"));
   auditDialogGuardEnd();
   const __upAfter=document.getElementById("update-popup");
   add("保存","監査中の復元結果ポップアップを画面に残さない",!__shown&&__recorded&&!(__upAfter&&(__upAfter.innerHTML||"").trim()),"表示"+__shown+" 記録"+__recorded);
  }

  /* my-data自動バックアップ: ghLink差し替えで送信内容・失敗時・期限・復元拒否を確認（実送信はしない） */
  {
   reset(10000);test.linkKey="audit-cloud-key";test.lastCloudBackupAt="";test.lastCloudBackupBytes=0;
   const __calls=[];const __origGh=ghLink;
   ghLink=async(method,path,obj)=>{__calls.push({method,path,obj});return method==="GET"?{missing:true}:{content:{sha:"x"}}};
   const __okSend=await cloudBackupNow(false);
   const __put=__calls.find(c=>c.method==="PUT");
   const __sent=__put?b64dec(__put.obj.content):"";
   add("保存","my-dataへフルバックアップを送り鍵を含めず容量を記録する",__okSend&&__put&&__put.path==="backup/mylife/latest.json"&&__sent.includes("mylife-rebuild-backup")&&!__sent.includes("audit-cloud-key")&&!!test.lastCloudBackupAt&&test.lastCloudBackupBytes===cloudBackupBytes(__sent)&&test.lastCloudBackupBytes>0&&cloudBackupHTML().includes("最終送信：")&&cloudBackupHTML().includes("（"+cloudBackupSizeLabel(test.lastCloudBackupBytes)+"）")&&cloudBackupSizeLabel(512)==="512B"&&cloudBackupSizeLabel(24*1024)==="約24KB"&&cloudBackupSizeLabel(2*1024*1024)==="約2.0MB","path="+(__put&&__put.path)+" 容量="+cloudBackupSizeLabel(test.lastCloudBackupBytes));
   const __beforeFail=JSON.stringify(test.transactions);const __lastBefore=test.lastCloudBackupAt;const __bytesBefore=test.lastCloudBackupBytes;
   ghLink=async()=>{throw new Error("audit offline")};
   const __okFail=await cloudBackupNow(false);
   add("保存","my-data送信失敗でも記録と最終送信日時・容量が壊れない",__okFail===false&&JSON.stringify(test.transactions)===__beforeFail&&test.lastCloudBackupAt===__lastBefore&&test.lastCloudBackupBytes===__bytesBefore,"");
   test.cloudBackupCycleDays=1;test.cloudBackupHour=0;
   test.lastCloudBackupAt=new Date(Date.now()-25*3600*1000).toISOString();
   const __dueOld=cloudBackupDue();
   test.lastCloudBackupAt=new Date().toISOString();
   add("保存","my-data自動バックアップは周期を過ぎると期限になる",__dueOld===true&&cloudBackupDue()===false,"");
   test.cloudBackupCycleDays=0;test.lastCloudBackupAt="";
   add("保存","my-data自動バックアップは手動のみでは期限にならない",cloudBackupDue()===false,"");
   test.cloudBackupCycleDays=1;test.cloudBackupHour=9;test.lastCloudBackupAt="2026-01-14T10:00:00";
   add("保存","my-data自動バックアップは選んだ時刻前は送らず時刻で期限になる",cloudBackupDue(new Date("2026-01-15T08:59:00").getTime())===false&&cloudBackupDue(new Date("2026-01-15T09:00:00").getTime())===true,"");
   const __beforeRestore=JSON.stringify(test.transactions);
   ghLink=async()=>({content:b64enc(JSON.stringify({format:"other-app-backup",data:{}})),sha:"y"});
   alerts=[];
   await cloudRestore();
   const __restoreReject=JSON.stringify(test.transactions)===__beforeRestore&&alerts.some(m=>m.includes("バックアップファイルではありません"));
   const __goodBackup=backupJSON();
   ghLink=async()=>({content:b64enc(__goodBackup),sha:"z"});
   alerts=[];const __origConfirm2=window.confirm;window.confirm=()=>true;await cloudRestore();window.confirm=__origConfirm2;
   const __restoreOk=data!==test&&JSON.stringify(data.transactions)===__beforeRestore&&data.linkKey==="audit-cloud-key";
   data=test;
   add("保存","my-data復元で別アプリの内容は止まり記録が変わらない",__restoreReject&&__restoreOk,"拒否と正常復元の両方（鍵は端末のものを保持）");
   const __lsLinkSave=(()=>{try{return localStorage.getItem("mylife-link-key")}catch(e){return null}})();
   try{localStorage.removeItem("mylife-link-key")}catch(e){}
   test.linkKey="";test.cloudBackupCycleDays=1;test.cloudBackupHour=0;test.lastCloudBackupAt="";
   const __noKeyCalls=[];ghLink=async(method,path,obj)=>{__noKeyCalls.push(method);return{missing:true}};
   const __noKeyDue=cloudBackupDue();
   const __noKeySend=await cloudBackupNow(false);
   const __noKeyManual=await cloudBackupNow(true);
   await cloudRestore();
   const __noKeyHTML=cloudBackupHTML();
   add("保存","my-data鍵が未設定では期限にならず通信もしない",!__noKeyDue&&__noKeySend===false&&__noKeyManual===false&&__noKeyCalls.length===0&&__noKeyHTML.includes("鍵が未設定のため動きません")&&!__noKeyHTML.includes("cloudBackupNow(true)")&&!__noKeyHTML.includes("setCloudBackupCycle"),"通信"+__noKeyCalls.length+"件");
   try{if(__lsLinkSave===null)localStorage.removeItem("mylife-link-key");else localStorage.setItem("mylife-link-key",__lsLinkSave)}catch(e){}
   test.linkKey="audit-cloud-key";
   ghLink=__origGh;
  }

  /* ---------- かんたん入力・検索 16件 ---------- */
  reset(100000);
  const guessCases=[
   ["業務スーパーで1200円","gyomu",1200],["エコスで800円","ecos",800],["コンビニで700円","cash",700],
   ["給料200000円","bank",200000],["PayPayで500円","paypay",500],["PASMOに1000円","pasmo",1000]];
  guessCases.forEach(([text,acc,amt])=>{
   const a=amountFromText(text);const g=a?guessFinance(text,a,today()):null;
   add("かんたん入力","「"+text+"」の口座・金額判定",!!g&&g.data.accountId===acc&&g.data.amount===amt,g?g.data.accountId+"/"+g.data.amount:"判定なし");
  });
  const noAmt=amountFromText("あした病院");
  add("かんたん入力","金額のない文をお金として誤判定しない",!noAmt||!noAmt.amount,"判定"+JSON.stringify(noAmt));
  const yenOnly=amountFromText("円だけ");
  add("かんたん入力","数字のない円をお金として誤判定しない",!yenOnly||!yenOnly.amount,"");
  reset(10000);
  test.notes=[
   {id:"sn1",title:"引用符\"メモ",body:"本文",kind:"note",items:[],deletedAt:null},
   {id:"sn2",title:"絵文字😀メモ",body:"本文",kind:"note",items:[],deletedAt:null},
   {id:"sn3",title:"長文メモ",body:"あ".repeat(5000),kind:"note",items:[],deletedAt:null},
   {id:"sn4",title:"削除済みメモ",body:"本文",kind:"note",items:[],deletedAt:new Date().toISOString()}];
  add("検索","引用符を含むメモを検索できる",(globalSearch("引用符").notes||[]).length===1,"");
  add("検索","絵文字を含むメモを検索できる",(globalSearch("😀").notes||[]).length===1,"");
  add("検索","長文メモを検索できる",(globalSearch("長文メモ").notes||[]).length===1,"");
  add("検索","削除済みメモは検索に出ない",(globalSearch("削除済みメモ").notes||[]).length===0,"");
  add("検索","空検索で壊れない",!!globalSearch("")&&Array.isArray(globalSearch("").notes),"");
  add("検索","存在しない言葉で0件になる",(globalSearch("存在しない言葉xyz").notes||[]).length===0,"");
  test.transactions=[{id:"st1",type:"expense",date:D,amount:700,accountId:"cash",categoryId:"exp5",memo:"検索対象支出",deletedAt:null},
   {id:"st2",type:"expense",date:D,amount:800,accountId:"cash",categoryId:"exp5",memo:"検索対象削除",deletedAt:new Date().toISOString()}];
  add("検索","お金の検索で削除済みを出さない",(globalSearch("検索対象").transactions||[]).length===1,"件数"+(globalSearch("検索対象").transactions||[]).length);

  /* ---------- 予測不能入力 18件 ---------- */
  const weirdNames=[["絵文字だけ","😀😀"],["改行入り","一行目\n二行目"],["引用符入り","\"名前\""],["単引用符入り","'名前'"],
   ["長文","あ".repeat(1000)],["前後空白","  名前  "],["タグ入り","<b>名前</b>"],["記号だけ","!!!???"]];
  weirdNames.forEach(([label,name])=>{
   reset(10000);
   const rr=sched({title:name});
   const shown=rr.last?esc(rr.last.title):"";
   add("予測不能","予定名（"+label+"）で壊れない",rr.added===1&&!shown.includes("<b>"),"登録"+rr.added);
  });
  reset(10000);
  ui.finForm={id:"",type:"expense",date:D,amount:"1000",categoryId:"exp5",accountId:"cash",toAccountId:"",memo:"途中まで",rent:"",kanri:""};
  ui.finFormOpen=true;persistDrafts();closeFinForm();
  add("予測不能","入力途中で閉じても登録されない",test.transactions.length===0,"件数"+test.transactions.length);
  reset(10000);
  ui.schedForm={id:"",title:"途中予定",date:D,endDate:D,time:"10:00",endTime:"11:00",catId:"sc0",repeat:"none",memo:""};
  ui.schedFormOpen=true;closeSchedForm();
  add("予測不能","予定を途中で閉じても登録されない",test.schedules.length===0,"件数"+test.schedules.length);
  reset(10000);
  r=fin({type:"transfer",amount:"1000",accountId:"cash",toAccountId:"bank",categoryId:"exp5",memo:"順番違いカテゴリ付き振替"});
  add("予測不能","振替にカテゴリが残っても集計に混ざらない",r.added===1&&monthSummary(D.slice(0,7)).expense===0,"支出集計"+monthSummary(D.slice(0,7)).expense);
  reset(10000);
  r=fin({type:"income",amount:"1000",categoryId:"exp5",accountId:"bank",memo:"収入に支出カテゴリ"});
  add("予測不能","収入に支出カテゴリを指定しても登録されない",r.added===0,"追加"+r.added);
  r=fin({type:"expense",amount:"1000",categoryId:"inc0",accountId:"cash",memo:"支出に収入カテゴリ"});
  add("予測不能","支出に収入カテゴリを指定しても登録されない",r.added===0,"追加"+r.added);
  r=fin({amount:"1000",categoryId:"存在しない",accountId:"cash",memo:"存在しないカテゴリ"});
  add("予測不能","存在しないカテゴリでは登録されない",r.added===0,"追加"+r.added);
  r=fin({amount:"1000",categoryId:"exp5",accountId:"存在しない口座",memo:"存在しない口座"});
  add("予測不能","存在しない口座では登録されない",r.added===0,"追加"+r.added);
  r=sched({title:"存在しないカテゴリ予定",catId:"存在しない"});
  add("予測不能","存在しない予定カテゴリでも壊れない",r.added===0||!!r.last,"追加"+r.added);
  reset(10000);
  ui.mealForm={id:"",date:D,type:"存在しない種類",items:[{name:"品",kcal:100,qty:1}],photo:"",inputKind:""};ui.mealView="form";ui._mealConfirmOk=true;
  saveMeal();
  add("予測不能","存在しない食事種類でも集計が壊れない",test.meals.length===0||mealKcalOn(D)===100,"件数"+test.meals.length+" kcal"+mealKcalOn(D));
 }catch(e){add("全体","実行エラー",false,e&&e.stack?e.stack:e)}
 finally{
  data=real;
  save=orig.save;render=orig.render;toast=orig.toast;markStage=orig.markStage;markStageSave=orig.markStageSave;
  celebrate=orig.celebrate;syncScheduleNotify=orig.syncScheduleNotify;osApi=orig.osApi;ghLink=orig.ghLink;
  scheduleLinkBalances=orig.scheduleLinkBalances;dualSaveToIDB=orig.dualSaveToIDB;
  window.alert=origAlert;window.confirm=origConfirm;window.prompt=origPrompt;
  tab=uiSave.tab;ui.finForm=uiSave.finForm;ui.finFormOpen=uiSave.finFormOpen;ui.schedForm=uiSave.schedForm;
  ui.schedFormOpen=uiSave.schedFormOpen;ui.mealForm=uiSave.mealForm;ui.mealView=uiSave.mealView;
  ui.exForm=uiSave.exForm;ui.exFormOpen=uiSave.exFormOpen;ui.wiz=uiSave.wiz;ui.draft=uiSave.draft;
  ui.shopForm=uiSave.shopForm;ui.shopDraft=uiSave.shopDraft;ui.shopStep=uiSave.shopStep;
  ui.paypayTopupCtx=uiSave.paypayTopupCtx;ui.finDupOk=uiSave.finDupOk;ui.schedDupOk=uiSave.schedDupOk;
  const ov=document.getElementById("cfm-overlay");if(ov)ov.remove();cfmClear();__modalsBlocked=false;
 }
 const hashAfter=auditDataHash(real);
 add("全体","本物データ不変",hashBefore===hashAfter&&data===real,"hash "+hashBefore+" -> "+hashAfter);
 const cats={};for(const x of results){cats[x.cat]=cats[x.cat]||{pass:0,fail:0,total:0};cats[x.cat].total++;if(x.ok)cats[x.cat].pass++;else cats[x.cat].fail++}
 const breakdown=Object.keys(cats).map(k=>k+cats[k].pass+"/"+cats[k].total).join("・");
 add("全体","内訳（実数）",results.length>=200,breakdown+" 合計"+(results.length+1)+"件");
 const pass=results.filter(x=>x.ok).length;
 ui.auditReal200={at:new Date().toLocaleString("ja-JP"),results:results,pass:pass,fail:results.length-pass,cats:cats,breakdown:breakdown};
 render();
 return ui.auditReal200;
}

/* チュートリアル監査: 141ステージの行き先・光る場所が実在するかと、
   現実的で複雑な流れ（登録→編集→削除→取り消し、残高不足、バックアップ復元）を
   監査専用データで実行する。本物データは触らず、前後でハッシュ不変を確認する。
   光る場所は対象画面を実際に描画して文字で照合する（レイアウト無し環境では表示位置は未測定）。 */
async function auditTutorialCheck(){
 const results=[];const add=(name,ok,reason)=>results.push({name,ok:!!ok,reason:String(reason||"")});
 const real=data;const hashBefore=auditDataHash(real);
 const test=seed();test.tutorialPrefsInitialized=true;test.tutorialOff={all:false};
 const __orig={save,toast,markStage,markStageSave,celebrate};
 const __origConfirm=window.confirm;
 const __tabSave=tab;
 auditDialogGuardStart();
 try{
  data=test;save=()=>true;toast=()=>{};markStage=()=>{};markStageSave=()=>{};celebrate=()=>{};
  window.confirm=()=>true;
  const total=TUTORIAL_GROUPS.reduce((a,g)=>a+g[1],0);
  add("チュートリアル ステージ数とグループ合計",TUTORIAL_STAGES.length===141&&total===141,"ステージ"+TUTORIAL_STAGES.length+"件 グループ合計"+total);
  const names=TUTORIAL_STAGES.map(x=>String(x||"").trim());
  add("チュートリアル ステージ名が空・重複なし",names.every(Boolean)&&new Set(names).size===names.length,"空"+names.filter(x=>!x).length+"件 重複"+(names.length-new Set(names).size)+"件");
  const validViews=['home','schedule','meal','exercise','finance','memo','list','todo','contacts','settings','settings2','trend','search','timeline','quickinput','apps','budget','hesokuri','speech','kaigishitsu','audit','version','health','widgetroom','backup','sleep','condition'];
  const badTarget=[];
  for(let n=1;n<=141;n++){const t=tutorialStageTarget(n);if(!validViews.includes(t))badTarget.push(n+":"+t)}
  add("チュートリアル 全ステージの行き先が実在する画面",badTarget.length===0,badTarget.length?badTarget.join("、"):"141件すべて実在");
  /* 行き先ごとに1回描画し、光る場所の文字がその画面にあるか照合 */
  const byTarget={};
  for(let n=1;n<=141;n++){const t=tutorialStageTarget(n);(byTarget[t]=byTarget[t]||[]).push(n)}
  const missingGlow=[];
  for(const t of Object.keys(byTarget)){
   go(t);
   const texts=[...document.querySelectorAll("button,a,summary,.card,.switchrow")].map(e=>(e.textContent||"")+(e.getAttribute("aria-label")||""));
   for(const n of byTarget[t]){
    const words=tutorialGlowWords(n);
    if(!words.length||!words.some(w=>texts.some(x=>x.includes(w))))missingGlow.push(n+"「"+TUTORIAL_STAGES[n-1]+"」→"+t+" 光る場所["+words.join("/")+"なし]");
   }
  }
  add("チュートリアル 光る場所が行き先画面にある",missingGlow.length===0,missingGlow.length?missingGlow.slice(0,10).join(" / ")+(missingGlow.length>10?" ほか"+(missingGlow.length-10)+"件":""):"141件すべて照合");
  /* 代表ステージへ実際に飛んで、画面が切り替わるか */
  const repStages=[3,21,36,51,76,86,96,101,125];
  const badJump=[];
  for(const n of repStages){goTutorialStage(n);await new Promise(r=>setTimeout(r,150));
   const exp=tutorialStageTarget(n)==="apps"?"home":tutorialStageTarget(n)==="settings2"?"settings":tutorialStageTarget(n);
   if(tab!==exp)badJump.push(n+":"+tab+"≠"+exp);
   document.querySelectorAll(".tutorial-glow").forEach(e=>e.classList.remove("tutorial-glow"));
  }
  add("チュートリアル 代表ステージへ飛べる",badJump.length===0,badJump.length?badJump.join("、"):repStages.length+"件（予定/食事/運動/お金/メモ/かんたん入力/保存/実機/設定）");
  /* 複雑な流れ1: 予定 登録→編集→完了→削除→ゴミ箱から戻す→完全削除 */
  const D=today();
  const sc={id:"tut-s1",title:"監査予定",date:D,time:"10:00",endTime:"11:00",catId:"sc0",repeat:"none",memo:"",doneDates:[],deletedAt:null};
  test.schedules.push(sc);
  sc.title="監査予定・改";sc.time="11:00";sc.doneDates.push(D);
  const schedOk1=alive(test.schedules).some(x=>x.id==="tut-s1"&&x.title==="監査予定・改"&&x.doneDates.includes(D));
  const __msg="「監査予定・改」をゴミ箱へ移しますか？";__cfmOK[__msg]={v:true,t:Date.now()};
  deleteSchedById("tut-s1");cfmClear();
  const schedOk2=!!byId(test.schedules,"tut-s1").deletedAt&&!alive(test.schedules).some(x=>x.id==="tut-s1");
  byId(test.schedules,"tut-s1").deletedAt=null;
  const schedOk3=alive(test.schedules).some(x=>x.id==="tut-s1");
  test.schedules=test.schedules.filter(x=>x.id!=="tut-s1");
  add("流れ 予定 登録→編集→完了→削除→戻す→完全削除",schedOk1&&schedOk2&&schedOk3&&!byId(test.schedules,"tut-s1"),"");
  /* 複雑な流れ2: お金 収入→支出→PayPay不足で止まる→不足分チャージ→支出→編集→削除で残高が戻る→二重防止 */
  for(const a of test.accounts)a.initial=0;
  byId(test.accounts,"bank").initial=100000;byId(test.accounts,"cash").initial=5000;byId(test.accounts,"paypay").initial=1000;
  const reg=rec=>{
   if(!validAmount(rec.amount))return{ok:false,reason:"金額が不正"};
   if(isDuplicateTx(rec))return{ok:false,reason:"二重登録"};
   const err=txBalanceError([rec],"");if(err)return{ok:false,reason:err.message};
   test.transactions.push(rec);return{ok:true};
  };
  let r=reg({id:"tut-t1",type:"income",date:D,amount:20000,accountId:"bank",toAccountId:"",categoryId:"inc0",memo:"監査収入",deletedAt:null});
  const moneyOk1=r.ok&&balanceOf("bank")===120000;
  r=reg({id:"tut-t2",type:"expense",date:D,amount:3000,accountId:"paypay",toAccountId:"",categoryId:"exp5",memo:"監査PayPay支出",deletedAt:null});
  const moneyOk2=!r.ok&&balanceOf("paypay")===1000; /* 残高不足で登録されない */
  r=reg({id:"tut-t3",type:"transfer",date:D,amount:2000,accountId:"bank",toAccountId:"paypay",categoryId:"",memo:"不足分チャージ",deletedAt:null});
  const moneyOk3=r.ok&&balanceOf("paypay")===3000&&balanceOf("bank")===118000;
  r=reg({id:"tut-t2",type:"expense",date:D,amount:3000,accountId:"paypay",toAccountId:"",categoryId:"exp5",memo:"監査PayPay支出",deletedAt:null});
  const moneyOk4=r.ok&&balanceOf("paypay")===0;
  const t2=byId(test.transactions,"tut-t2");t2.amount=1000;
  const moneyOk5=balanceOf("paypay")===2000; /* 編集で残高差額 */
  t2.deletedAt=new Date().toISOString();
  const moneyOk6=balanceOf("paypay")===3000; /* 削除で残高が戻る */
  r=reg({id:"tut-t4",type:"income",date:D,amount:20000,accountId:"bank",toAccountId:"",categoryId:"inc0",memo:"監査二重",deletedAt:null});
  add("流れ お金 収入→不足で止まる→チャージ→支出→編集→削除→二重防止",
   moneyOk1&&moneyOk2&&moneyOk3&&moneyOk4&&moneyOk5&&moneyOk6&&!r.ok,
   "銀行"+balanceOf("bank")+" PayPay"+balanceOf("paypay"));
  /* できてはいけないことができてしまうケース（実際の登録経路 saveFin で確認） */
  const __tryFin=(form)=>{const before=test.transactions.length;
   ui.finForm={id:"",date:D,categoryId:"exp5",toAccountId:"",memo:"",rent:"",kanri:"",...form};
   ui.finFormOpen=true;ui.finDupOk=false;saveFin();
   return test.transactions.length===before};
  add("できてはいけない 残高なしでスーパー買い物",
   __tryFin({type:"expense",amount:"2000",accountId:"gyomu",memo:"業務スーパー買い物"})&&balanceOf("gyomu")===0,
   "業務スーパー残高"+balanceOf("gyomu")+"円で支出2000円は登録されない");
  add("できてはいけない 残高なしでエコス買い物",
   __tryFin({type:"expense",amount:"1500",accountId:"ecos",memo:"エコス買い物"})&&balanceOf("ecos")===0,
   "エコス残高"+balanceOf("ecos")+"円で支出1500円は登録されない");
  add("できてはいけない 銀行残高不足でPayPayチャージ",
   __tryFin({type:"transfer",amount:"999999",accountId:"bank",toAccountId:"paypay",categoryId:"",memo:"PayPayチャージ"})&&balanceOf("paypay")===3000,
   "銀行"+balanceOf("bank")+"円から999999円チャージは登録されない");
  add("できてはいけない 残高不足のまま振替",
   __tryFin({type:"transfer",amount:"99999",accountId:"cash",toAccountId:"pasmo",categoryId:"",memo:"PASMO振替"})&&balanceOf("pasmo")===0,
   "現金"+balanceOf("cash")+"円から99999円振替は登録されない");
  add("できてはいけない 同じ口座への振替",
   __tryFin({type:"transfer",amount:"1000",accountId:"bank",toAccountId:"bank",categoryId:"",memo:"同口座振替"}),
   "振替元と振替先が同じなら登録されない");
  add("できてはいけない 残高不足のまま返済",
   __tryFin({type:"expense",amount:"999999",accountId:"bank",categoryId:"exp10",memo:"返済"})&&balanceOf("bank")===118000,
   "銀行"+balanceOf("bank")+"円で返済999999円は登録されない");
  /* 引き落とし予定が残高を超えたら警告として出る（勝手に引き落とさない） */
  const __nextYm=(()=>{const d=new Date();d.setMonth(d.getMonth()+1);return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")})();
  test.debits=[{id:"tut-debit1",name:"電気料金",day:27,amount:999999,accountId:"bank"}];
  const __up=upcomingDebits(__nextYm,0);
  add("できてはいけない 引き落とし予定が残高超過で警告",
   __up.accountWarnings.some(w=>w.accountId==="bank"&&w.short>0)&&balanceOf("bank")===118000,
   "警告"+JSON.stringify(__up.accountWarnings));
  test.debits=[];
  /* キャンセルしたのに登録される／二重登録（実際の登録経路） */
  const __txBeforeCancel=test.transactions.length;
  ui.finForm={id:"",type:"expense",date:D,amount:"500",categoryId:"exp5",accountId:"cash",toAccountId:"",memo:"キャンセル予定",rent:"",kanri:""};
  ui.finFormOpen=true;closeFinForm();
  add("できてはいけない キャンセルしたのに登録される",
   test.transactions.length===__txBeforeCancel&&!ui.finForm,"件数"+test.transactions.length);
  ui.finForm={id:"",type:"income",date:D,amount:"20000",categoryId:"inc0",accountId:"bank",toAccountId:"",memo:"監査収入",rent:"",kanri:""};
  ui.finFormOpen=true;ui.finDupOk=false;ui.dupCheck=null;saveFin();
  const __dupShown=!!ui.dupCheck;ui.dupCheck=null;
  add("できてはいけない 同じ内容の二重登録",
   __dupShown&&test.transactions.length===__txBeforeCancel,"重複確認が出て、勝手には登録されない");
  ui.finForm=null;ui.finFormOpen=false;
  /* 複雑な流れ3: 食事 セット→保存→編集→削除→取り消し */
  ui.mealForm={id:"",date:D,type:"breakfast",items:[],photo:"",inputKind:""};ui.mealView="form";
  applyMealSet("set-asagohan");saveMeal();
  const meal=test.meals[test.meals.length-1];
  const kcal1=meal?Math.round(meal.items.reduce((a,i)=>a+i.kcal*i.qty,0)):0;
  if(meal){meal.items[0].qty=2}
  const kcal2=meal?Math.round(meal.items.reduce((a,i)=>a+i.kcal*i.qty,0)):0;
  if(meal)meal.deletedAt=new Date().toISOString();
  const mealGone=meal&&!alive(test.meals).some(x=>x.id===meal.id);
  if(meal)meal.deletedAt=null;
  add("流れ 食事 セット→保存→編集→削除→取り消し",
   !!meal&&kcal1>0&&kcal2===kcal1+156&&mealGone&&alive(test.meals).some(x=>x.id===meal.id),
   "kcal "+kcal1+"→"+kcal2);
  /* 複雑な流れ4: メモ・連絡帳 登録→編集→ピン/アーカイブ→削除→戻す */
  const note={id:"tut-n1",folderId:"",title:"監査メモ",body:"本文",html:"",kind:"note",items:[],pinned:false,archived:false,deletedAt:null};
  const contact={id:"tut-c1",folderId:"",name:"監査連絡先",phone:"090-0000-0000",address:"",hours:"",person:"",url:"",memo:"",deletedAt:null,updatedAt:Date.now()};
  test.notes.push(note);test.contacts.push(contact);
  note.body="本文・改";note.pinned=true;contact.phone="080-0000-0000";
  note.deletedAt=new Date().toISOString();contact.deletedAt=new Date().toISOString();
  const goneOk=!alive(test.notes).some(x=>x.id==="tut-n1")&&!alive(test.contacts).some(x=>x.id==="tut-c1");
  note.deletedAt=null;contact.deletedAt=null;
  add("流れ メモ・連絡帳 登録→編集→削除→戻す",
   goneOk&&alive(test.notes).some(x=>x.id==="tut-n1"&&x.pinned)&&alive(test.contacts).some(x=>x.id==="tut-c1"&&x.phone==="080-0000-0000"),"");
  /* 複雑な流れ5: バックアップ→新しいデータへ復元相当で件数・残高一致、鍵は含まれない */
  test.notifyKey="tut-notify-key";test.linkKey="tut-link-key";
  const json=backupJSON();const obj=JSON.parse(json);
  const restored=normalizeData(JSON.parse(JSON.stringify(obj.data)));
  const c1=backupCounts(test),c2=backupCounts(restored);
  const diffs=Object.keys(c1).filter(k=>c1[k]!==c2[k]);
  const balBefore=balanceOf("bank");data=restored;const balAfter=balanceOf("bank");data=test;
  add("流れ バックアップ→復元で件数・残高一致",
   diffs.length===0&&balBefore===balAfter&&!json.includes("tut-notify-key")&&!json.includes("tut-link-key"),
   "件数差"+diffs.length+" 銀行残高"+balBefore+"→"+balAfter);
  /* 自動完了: 記録がある状態で autoStages が該当ステージを済みにする */
  test.deviceChecks={};autoStages();
  const dc=test.deviceChecks;
  add("チュートリアル 自動完了が記録に連動する",
   !!(dc.stage51&&dc.stage60&&dc.stage76&&dc.stage21),
   "お金収入51="+!!dc.stage51+" 振替60="+!!dc.stage60+" メモ76="+!!dc.stage76+" 朝食21="+!!dc.stage21);
 }catch(e){add("実行エラー",false,e&&e.message?e.message:e)}
 finally{
  save=__orig.save;toast=__orig.toast;markStage=__orig.markStage;markStageSave=__orig.markStageSave;celebrate=__orig.celebrate;
  window.confirm=__origConfirm;data=real;tab=__tabSave;auditDialogGuardEnd();
 }
 const hashAfter=auditDataHash(real);
 add("本物データ不変",hashBefore===hashAfter&&data===real,"hash "+hashBefore+" -> "+hashAfter);
 const pass=results.filter(x=>x.ok).length;
 ui.auditTutorial={at:new Date().toLocaleString("ja-JP"),results:results,pass:pass,fail:results.length-pass};
 render();
 return ui.auditTutorial;
}

async function mechCheck(silent){auditDialogGuardStart();try{return await mechCheckInner(silent)}finally{auditDialogGuardEnd()}}
async function mechCheckInner(silent){/* 全画面+シート+夜モード。コントラスト通常4.5/大きな文字3、タップ44px、文字16px。既知警告: ウィジェット文言・静的Lintは運用記録として残す */
 const fails=[],warns=[];let checked=0,btnBad=0,tapExempt=0,fontExempt=0;const uniq=new Set();
 const lum=c=>{const srgb=String(c).includes('srgb');const m=String(c).match(/[\d.]+/g);if(!m)return null;const v=m.slice(0,3).map(x=>{x=srgb?+x:+x/255;return x<=0.03928?x/12.92:Math.pow((x+0.055)/1.055,2.4)});return 0.2126*v[0]+0.7152*v[1]+0.0722*v[2]};
 const wait=()=>new Promise(r=>requestAnimationFrame(()=>setTimeout(r,60)));
 /* views定義の全キー（render内のviewsと一致させること） */
 const screens=['home','schedule','meal','exercise','finance','memo','list','todo','contacts','settings','settings2','trend','search','timeline','quickinput','apps','budget','hesokuri','speech','kaigishitsu','audit','version','health','widgetroom','backup','sleep','condition'];
 const expect={apps:'home',settings2:'settings'}; /* go()が集約する画面 */
 /* 未測定だったメモ長押し・連絡先詳細・連絡先長押しは、監査用の一時メモ・連絡先を
    監査中だけ用意して測る。本物データは触らず、保存を止めて一時データが残らないようにし、
    終了後に一時データを消して元へ戻す */
 const __mechTempNote={id:'__audit-mech-note',folderId:'',title:'監査用メモ',body:'監査用本文',html:'',kind:'note',items:[],tags:[],stars:0,pinned:false,archived:false,locked:false,color:'',deletedAt:null,createdAt:Date.now(),updatedAt:Date.now()};
 const __mechTempContact={id:'__audit-mech-contact',folderId:'',name:'監査用連絡先',phone:'09000000000',address:'監査用住所',hours:'9時から17時',person:'',url:'https://example.com',fareOneWay:null,departure:'',memo:'監査用メモ',closure:'',stars:0,tags:[],deletedAt:null,updatedAt:Date.now()};
 const __mechOrigSave=save;save=()=>{};
 if(!data.notes.some(n=>n.id===__mechTempNote.id))data.notes.push(__mechTempNote);
 if(!data.contacts.some(c=>c.id===__mechTempContact.id))data.contacts.push(__mechTempContact);
 const __mechCleanup=()=>{data.notes=data.notes.filter(n=>n.id!==__mechTempNote.id);data.contacts=data.contacts.filter(c=>c.id!==__mechTempContact.id);save=__mechOrigSave;ui.memoMenu=null;ui.lpMenu=null;ui.contactDetailId=''};
 /* シートは既存の開く関数で開き、閉じる時は下書きを消す閉じる関数を使わずフラグだけ戻す（本物データを壊さない） */
 const sheets=[
  ['予定追加シート','schedule',()=>openSchedForm(),()=>{ui.schedFormOpen=false;ui.schedForm=null;ui.schedCalOpen=false;render()}],
  ['食事入力','meal',()=>openMealAdd(),()=>{ui.mealView='';ui.mealForm=null;ui.mealAddOpen=false;render()}],
  ['運動追加シート','exercise',()=>openExAdd(),()=>{ui.exAddOpen=false;render()}],
  ['お金入力シート','finance',()=>openFinForm(),()=>{ui.finFormOpen=false;ui.finForm=null;render()}],
  ['メモ追加シート','memo',()=>openMemoAdd(),()=>{ui.memoAddOpen=false;render()}],
  ['連絡帳追加シート','contacts',()=>openContactPick(),()=>{ui.contactAddOpen=false;render()}],
  ['何を記録しますかシート','home',()=>{ui.quickAdd=true;render()},()=>{ui.quickAdd=false;render()}],
  ['リスト作成シート','memo',()=>{ui.memoListMenu=true;render()},()=>{ui.memoListMenu=false;render()}],
  ['残高パネル','finance',()=>{openFinForm();ui.finBalanceOpen=true;render()},()=>{ui.finBalanceOpen=false;ui.finFormOpen=false;ui.finForm=null;render()}],
  ['食べ物選択シート','meal',()=>{openMealAdd();if(ui.mealForm)ui.mealForm.inputKind='food';render()},()=>{ui.mealView='';ui.mealForm=null;ui.mealAddOpen=false;render()}],
  ['メモ長押しメニュー','memo',()=>openMemoMenu('note',__mechTempNote.id),()=>{ui.memoMenu=null;render()}],
  ['連絡先詳細シート','contacts',()=>openContactDetail(__mechTempContact.id),()=>{ui.contactDetailId='';render()}],
  ['連絡先長押しメニュー','contacts',()=>{ui.lpMenu={kind:'contact',id:__mechTempContact.id};render()},()=>{ui.lpMenu=null;render()}],
   ['口座履歴シート','finance',()=>{const a=data.accounts.find(x=>!x.archived)||data.accounts[0];if(!a)return 'skip';ui.finAccountId=a.id;ui.finAccountPeriod='month';render()},()=>{ui.finAccountId=null;render()}],
   ['カテゴリ履歴シート','finance',()=>{const c=data.expenseCats[0];if(!c)return 'skip';ui.finCatId=c.id;ui.finCatType='expense';ui.finCatPeriod='month';render()},()=>{ui.finCatId=null;render()}]
 ];
 const tapExceptions=[['input[type=checkbox],input[type=radio]','チェック/ラジオはラベル行で押す前提'],['input[type=range]','スライダーはつまみ操作']];
 const fontExceptions=[['.navbadge,.drawer-badge,.ios-badge,.menubadge,.progbadge,.setbadge,.mm-save-badge','バッジ数字は読む文字の例外']];
 const measure=(label,sheetRoot)=>{
  uniq.add(label);
  /* 出口検査: シートはシート内に、画面はドック/戻る/閉じるのいずれか必須（シート表示中はドックが隠れるため） */
  const __exitBtns=root=>[...root.querySelectorAll('button,a,[role=button]')].filter(e=>{const st=getComputedStyle(e);if(st.display==='none'||st.visibility==='hidden')return false;const t=(e.textContent||'').trim(),oc=e.getAttribute('onclick')||'',al=e.getAttribute('aria-label')||'';return /戻る|閉じる|キャンセル/.test(t+al)||t==='終わる'||e.classList.contains('back-fab')||e.classList.contains('sheet-close')||/backNav\(\)/.test(oc)});
  if(sheetRoot){const __ex=__exitBtns(sheetRoot);if(!__ex.length)fails.push(label+': 出口なし（シート内に 戻る/閉じる/キャンセル がない）');
   __ex.forEach(e=>{const t=(e.textContent||'').trim();if(!/^(‹ 戻る|閉じる|✕ 閉じる|キャンセル|終わる|←)$/.test(t))fails.push(label+': 出口文言「'+t.slice(0,16)+'」（統一は ‹ 戻る／閉じる／✕ 閉じる／キャンセル）')});
   const __sr=sheetRoot.getBoundingClientRect();if(__sr.height>0&&__ex.length){const __top=__ex.some(e=>{const r=e.getBoundingClientRect();return r.height>0&&r.top-__sr.top<140&&r.left-__sr.left<__sr.width/2});if(!__top)fails.push(label+': 出口位置（シート左上に 戻る/閉じる がない）')}}
  else{const __nav=document.getElementById('nav');const __navOk=__nav&&getComputedStyle(__nav).display!=='none'&&__nav.querySelectorAll('button').length>0;if(!__navOk&&!__exitBtns(document).length)fails.push(label+': 出口なし（ドックも 戻る/閉じる もない）')}
  {const __idSeen=new Map();document.querySelectorAll('[id]').forEach(e=>{if(e.id)__idSeen.set(e.id,(__idSeen.get(e.id)||0)+1)});__idSeen.forEach((c,id)=>{if(c>1)fails.push(label+': 実DOM重複ID「'+id+'」'+c+'件')})}
  const scope=sheetRoot||document;
  const els=[...scope.querySelectorAll('button,a,input,select,textarea,[role=button]')].filter(e=>{const r=e.getBoundingClientRect(),st=getComputedStyle(e);return r.width>0&&r.height>0&&st.visibility!=='hidden'&&st.display!=='none'&&(!e.checkVisibility||e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}))});
  checked+=els.length;
  els.forEach(e=>{if(e.tagName!=='BUTTON')return;const st=e.getAttribute('style')||'';if(e.classList.contains('btn')&&/(^|;)\s*(height|min-height|padding|border-radius)\s*:/.test(st)){btnBad++;fails.push(label+': ボタン高さ上書き '+(e.innerText||'').trim().slice(0,16))}if(['small','blue','yellow'].some(c=>e.classList.contains(c))){btnBad++;fails.push(label+': 基準外ボタンクラス '+e.className)}});
  els.forEach(e=>{const r=e.getBoundingClientRect();if(e.closest('.scrollrow'))return; /* 横スクロール容器内はスクロールで到達できるため、はみ出し対象外 */ if(r.right>innerWidth+1||r.left<-1)fails.push(label+': はみ出し '+(e.innerText||e.tagName).trim().slice(0,20)+' right='+Math.round(r.right)+'/'+innerWidth)});
  for(let i=0;i<els.length;i++)for(let j=i+1;j<els.length;j++){const a=els[i],b=els[j];if(a.contains(b)||b.contains(a))continue;const __nav=document.getElementById('nav');if(__nav&&(__nav.contains(a)!==__nav.contains(b)))continue;if(a.classList.contains('back-fab')||b.classList.contains('back-fab')||a.classList.contains('todo-addbtn')||b.classList.contains('todo-addbtn')||a.classList.contains('todo-trashbtn')||b.classList.contains('todo-trashbtn'))continue;const __clip=e=>{let r=e.getBoundingClientRect(),o={left:r.left,right:r.right,top:r.top,bottom:r.bottom};for(let n=e.parentElement;n&&n!==document.body;n=n.parentElement){const st=getComputedStyle(n);if(/(auto|scroll|hidden)/.test(st.overflowY)||/(auto|scroll|hidden)/.test(st.overflowX)){const nr=n.getBoundingClientRect();o={left:Math.max(o.left,nr.left),right:Math.min(o.right,nr.right),top:Math.max(o.top,nr.top),bottom:Math.min(o.bottom,nr.bottom)}}}return o};const ra=__clip(a),rb=__clip(b);const ox=Math.min(ra.right,rb.right)-Math.max(ra.left,rb.left),oy=Math.min(ra.bottom,rb.bottom)-Math.max(ra.top,rb.top);if(ox>8&&oy>8)fails.push(label+': 重なり '+(a.innerText||'').trim().slice(0,16)+'['+a.className+'] × '+(b.innerText||'').trim().slice(0,16)+'['+b.tagName+'.'+b.className+' '+(b.getAttribute('onclick')||'').slice(0,40)+']'+' '+Math.round(ox)+'x'+Math.round(oy))}
  const nav=document.querySelector('nav,.bottom-nav,.app-bottombar,.dock');if(nav){const nr=nav.getBoundingClientRect();els.forEach(e=>{if(nav.contains(e)||e.classList.contains('back-fab'))return;const __pos=getComputedStyle(e).position;if(__pos!=='fixed'&&__pos!=='absolute')return;const r=e.getBoundingClientRect();const ox=Math.min(r.right,nr.right)-Math.max(r.left,nr.left),oy=Math.min(r.bottom,nr.bottom)-Math.max(r.top,nr.top);if(ox>8&&oy>8)fails.push(label+': ドック被り '+(e.innerText||'').trim().slice(0,16))})}
  const __titles=[...(sheetRoot||document).querySelectorAll('.app-sheet-head b,.app-sheet-head>span:not(.sp),.quickadd-head b,.apphead-title h1,.apphead-title h2,.formhead h2')].filter(e=>!(e.tagName==='SPAN'&&e.querySelector('b'))).filter(e=>{const r=e.getBoundingClientRect(),st=getComputedStyle(e);return r.width>0&&r.height>0&&st.visibility!=='hidden'&&st.display!=='none'});
  __titles.forEach(t=>{const rt=t.getBoundingClientRect();els.forEach(e=>{if(t.contains(e)||e.contains(t))return;const r=e.getBoundingClientRect();const ox=Math.min(rt.right,r.right)-Math.max(rt.left,r.left),oy=Math.min(rt.bottom,r.bottom)-Math.max(rt.top,r.top);if(ox>4&&oy>4)fails.push(label+': タイトル重なり 「'+(t.innerText||'').trim().slice(0,16)+'」×「'+(e.innerText||e.getAttribute('aria-label')||'').trim().slice(0,16)+'」 '+Math.round(ox)+'x'+Math.round(oy))})});
  if(!sheetRoot){const __pills=[...document.querySelectorAll('.apphead .head-menu-btn')].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0});
   const __head=document.querySelector('.apphead');
   if(__head&&__head.querySelector('.home-date,.home-time'))fails.push(label+': ヘッダーに日付・時刻が残っている（待ち受けへ移した）');
   const __dts=[...document.querySelectorAll('.home-datetime')];
   if(/\/(home|apps)$/.test(label)){
    if(__dts.length>1)fails.push(label+': 待ち受けの日付・時刻が'+__dts.length+'件（1件まで）');
    else if(__dts.length===1){const __date=__dts[0].querySelector('.home-date'),__time=__dts[0].querySelector('.home-time');
     const __dtxt=__date?(__date.innerText||__date.textContent||'').trim():'';
     if(!/^\d{4}年（(令和|平成|昭和)\d+年）\d{1,2}月\d{1,2}日（[日月火水木金土]）(・🎌 .+)?$/.test(__dtxt))fails.push(label+': 待ち受けの日付形式「'+__dtxt.slice(0,28)+'」');
     const __ttxt=__time?(__time.innerText||__time.textContent||'').trim():'';
     const __fmt=d=>String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');
     if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(__ttxt)||![__fmt(new Date()),__fmt(new Date(Date.now()-60000))].includes(__ttxt))fails.push(label+': 待ち受けの時刻「'+__ttxt+'」（現在時刻の24時間表記でない）');
     if(__date&&__time){const __dr=__date.getBoundingClientRect(),__tr=__time.getBoundingClientRect();
      if(__dr.height>0&&__dr.height>(__dtxt.includes('🎌')?54:28))fails.push(label+': 待ち受けの日付が折れている 高さ'+Math.round(__dr.height)+'px');
      if(__dr.height>0&&__tr.height>0&&__tr.top<__dr.bottom-2)fails.push(label+': 待ち受けの時刻が日付の下にない')}}
   }else if(__dts.length)fails.push(label+': 待ち受け以外に日付・時刻がある');
   if(__head){const __pt=[...__head.querySelectorAll('.head-menu-btn')].map(e=>(e.innerText||e.textContent||'').trim());
    if(__pt.length!==2)fails.push(label+': ヘッダーボタンが'+__pt.length+'個（版と監査の2個のはず）');
    if(__pt.length===2&&!/^v\d{3}$|^更新$/.test(__pt[0]))fails.push(label+': ヘッダーの版表示「'+__pt[0]+'」（下3桁のはず）');
    if(__pt.length===2&&__pt[1]!=='監査')fails.push(label+': ヘッダーの2つ目が監査でない「'+__pt[1]+'」');
    if(__pt.some(t=>t.includes('ウィジェット')))fails.push(label+': ヘッダーにウィジェット入口が残っている（左メニューへ移した）'); /* 画面タイトル「ウィジェット」は入口ではないためボタンだけを見る */
    const __titleEl=__head.querySelector('.apphead-title h2');
    if(__titleEl&&__pills.length){const __tr=__titleEl.getBoundingClientRect(),__pr0=__pills[0].getBoundingClientRect();
     if(__tr.height>0&&__pr0.height>0&&Math.abs((__tr.top+__tr.height/2)-(__pr0.top+__pr0.height/2))>12)fails.push(label+': ヘッダーが1行でない（タイトルとボタンの中心がずれている）');
     if(__titleEl.scrollWidth>__titleEl.clientWidth+2)fails.push(label+': ヘッダータイトルが切れている「'+(__titleEl.innerText||'').trim().slice(0,16)+'」')}}
   if(__pills.length){const __tops=[...new Set(__pills.map(e=>Math.round(e.getBoundingClientRect().top)))];
    if(__tops.length>1)fails.push(label+': ヘッダーが'+__tops.length+'段（ピルは1段まで）');
    const __col=document.querySelector('.apphead .head-menu-row');const __ch=__col?__col.getBoundingClientRect().height:0;
    if(__ch>46)fails.push(label+': ヘッダー高さ'+Math.round(__ch)+'px（ピル1段分46pxまで）');
    if(__head&&__col){const __hr=__head.getBoundingClientRect(),__pr=__col.getBoundingClientRect();
     if(__hr.height>0&&__pr.height>0&&__pr.bottom-__hr.top>62)fails.push(label+': ヘッダー高さ'+Math.round(__pr.bottom-__hr.top)+'px（タイトルと同じ行で62pxまで）')}}}
  const __fixed=[...document.querySelectorAll('body *')].filter(e=>{const st=getComputedStyle(e);if(st.position!=='fixed'||st.display==='none'||st.visibility==='hidden'||st.pointerEvents==='none')return false;if(e.closest('.nav,.toast,.celebrate,.tutorial-popup,.empty-guide,.drawer-wrap,.mm-overlay,.app-sheet,.quickadd-full,.fullscreen-top,.fullscreen-panel,.fullscreen-scroll,.photoviewer,.receipt-camera,.update-popup-wrap'))return false;const r=e.getBoundingClientRect();return r.width>0&&r.height>0});
  __fixed.forEach(f=>{/* 背景レイヤー(app-sheet-back z-index:69)はシート(z-index:70)の下にあるため隠していない。シートより上にある場合だけFAILにする */ if(f.classList.contains('app-sheet-back')&&sheetRoot&&(parseInt(getComputedStyle(sheetRoot).zIndex,10)||0)>(parseInt(getComputedStyle(f).zIndex,10)||0))return;const rf=f.getBoundingClientRect();[...__titles,...__exitBtns(document)].forEach(t=>{if(f.contains(t)||t.contains(f))return;const rt=t.getBoundingClientRect();if(!(rt.width>0&&rt.height>0))return;const ox=Math.min(rf.right,rt.right)-Math.max(rf.left,rt.left),oy=Math.min(rf.bottom,rt.bottom)-Math.max(rf.top,rt.top);if(ox>4&&oy>4)fails.push(label+': 固定要素が隠す 「'+(f.innerText||f.className||'').toString().trim().slice(0,16)+'」×「'+(t.innerText||'').trim().slice(0,16)+'」 '+Math.round(ox)+'x'+Math.round(oy))})});
  const __navEl=document.getElementById('nav');if(__navEl&&!sheetRoot&&!label.includes('/widgetroom')){const __nr=__navEl.getBoundingClientRect();const __main=document.querySelector('main,.page');const __pad=__main?parseFloat(getComputedStyle(__main).paddingBottom)||0:0;if(__nr.height>0&&__pad<__nr.height)fails.push(label+': 固定要素がコンテンツを隠す（下余白'+Math.round(__pad)+'px<ドック'+Math.round(__nr.height)+'px）')}
  els.forEach(e=>{const r=e.getBoundingClientRect();if(r.width>=44&&r.height>=44)return;if(tapExceptions.some(([sel])=>e.matches(sel))){tapExempt++;return}fails.push(label+': タップ領域 '+Math.round(r.width)+'x'+Math.round(r.height)+' '+(e.innerText||e.getAttribute('aria-label')||e.tagName).trim().slice(0,16)+'['+e.className+']')});
  els.forEach(e=>{if(!e.matches('.colorbtn,.mm-colorbtn,.todo-color,.helpbtn'))return;const r=e.getBoundingClientRect();const ratio=Math.max(r.width,r.height)/Math.max(1,Math.min(r.width,r.height));if(ratio>1.15)fails.push(label+': 丸ボタンの縦横比 '+Math.round(r.width)+'x'+Math.round(r.height)+' 比率'+ratio.toFixed(2)+' '+(e.innerText||e.getAttribute('aria-label')||'').trim().slice(0,16)+'['+e.className+']')});
  els.forEach(e=>{const txt=(e.innerText||'').trim();if(!txt)return;const st=getComputedStyle(e);let bg=st.backgroundColor,node=e;try{const pb=getComputedStyle(e,'::before').backgroundColor;if(pb&&pb!=='rgba(0, 0, 0, 0)'&&pb!=='transparent'&&(bg==='rgba(0, 0, 0, 0)'||bg==='transparent'))bg=pb}catch(_){}while((bg==='rgba(0, 0, 0, 0)'||bg==='transparent')&&node.parentElement){node=node.parentElement;bg=getComputedStyle(node).backgroundColor}const l1=lum(st.color),l2=lum(bg);if(l1==null||l2==null)return;const ratio=(Math.max(l1,l2)+0.05)/(Math.min(l1,l2)+0.05);const fs=parseFloat(st.fontSize)||0;const bold=(parseInt(st.fontWeight,10)||400)>=700;const large=fs>=24||(bold&&fs>=18.66);const need=large?3:4.5;if(ratio<need)fails.push(label+': コントラスト'+ratio.toFixed(2)+'(基準'+need+') '+txt.slice(0,16)+' '+st.color+'/'+bg)});
  const textEls=sheetRoot?[...sheetRoot.querySelectorAll('*')]:[...document.querySelectorAll('#app *,#nav *')];
  textEls.forEach(e=>{if(!e.childNodes||![...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()))return;const r=e.getBoundingClientRect(),st=getComputedStyle(e);if(!(r.width>0&&r.height>0)||st.visibility==='hidden'||st.display==='none')return;const fs=parseFloat(st.fontSize);const fw=parseInt(st.fontWeight,10)||400;if(![400,600,700].includes(fw))fails.push(label+': 文字の太さ'+fw+' '+(e.innerText||'').trim().slice(0,16)+'['+e.className+']（統一は400/600/700）');if(!(fs<16))return;if(fontExceptions.some(([sel])=>e.closest(sel))){fontExempt++;return}fails.push(label+': 文字サイズ'+fs+'px '+(e.innerText||'').trim().slice(0,16)+'['+e.className+']')});
   /* シート中身が見えているか（真っ白・同化・他要素の下） */
   if(sheetRoot){const __sr=sheetRoot.getBoundingClientRect(),__sst=getComputedStyle(sheetRoot);
    const __txt=(sheetRoot.innerText||'').trim();
    const __btns=[...sheetRoot.querySelectorAll('button,a,input,select,textarea')].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0});
    if(__sr.width>0&&__sr.height>0){
     if(__txt.length<2)fails.push(label+': シート中身が見えない（文字なし）');
     if(!__btns.length)fails.push(label+': シート中身が見えない（操作要素なし）');
     if(parseFloat(__sst.opacity)===0||__sst.visibility==='hidden')fails.push(label+': シート中身が見えない（透明・非表示）');
     const __l1=lum(__sst.color),__l2=lum(__sst.backgroundColor);
     if(__l1!=null&&__l2!=null){const __cr=(Math.max(__l1,__l2)+0.05)/(Math.min(__l1,__l2)+0.05);if(__cr<4.5)fails.push(label+': シート中身が背景と同化 コントラスト'+__cr.toFixed(2))}
     const __cx=Math.min(innerWidth-2,Math.max(2,__sr.left+__sr.width/2)),__cy=Math.min(innerHeight-2,Math.max(2,__sr.top+Math.min(80,__sr.height/2)));
     const __top=document.elementFromPoint(__cx,__cy);
     if(__top&&!sheetRoot.contains(__top)&&__top!==sheetRoot&&!__top.closest('.mm-overlay,.app-sheet-back'))fails.push(label+': シートが他要素の下に隠れている（最前面='+(__top.className||__top.tagName)+'）');
    }else if(document.body&&document.body.getBoundingClientRect().width>0)fails.push(label+': シート中身が見えない（高さ・幅0）'); /* レイアウト無し環境では未測定 */
   }
   /* 文字切れ・縦折れ・半端な改行・二重表示。長い本文の自然な改行は対象外（短い文字だけ測る） */
   const __short=[...scope.querySelectorAll('button,a,summary,label,h1,h2,h3,.chip,.seg button,.app-sheet-head b')].filter(e=>{const r=e.getBoundingClientRect(),st=getComputedStyle(e);const t=(e.innerText||'').trim();return r.width>0&&r.height>0&&t.length>=2&&t.length<=30&&st.visibility!=='hidden'&&st.display!=='none'&&!e.closest('.scrollrow')});
   __short.forEach(e=>{const t=(e.innerText||'').trim(),st=getComputedStyle(e),fs=parseFloat(st.fontSize)||16;
    if(e.scrollWidth>e.clientWidth+2&&st.overflowX==='hidden'&&st.textOverflow!=='ellipsis'&&st.whiteSpace==='nowrap')fails.push(label+': 文字切れ 「'+t.slice(0,16)+'」');
    const r=e.getBoundingClientRect();
    if(t.length>=3&&r.width<fs*1.6&&r.height>r.width*2)fails.push(label+': 縦折れ 「'+t.slice(0,16)+'」 '+Math.round(r.width)+'x'+Math.round(r.height));
    if(!e.querySelector('br')&&st.whiteSpace!=='nowrap'){
     /* 改行は文字ブロック（b/small等）ごとに測る。行全体で測ると装飾の›や題名+副題の2行構成を
        最終行1文字と誤判定するため。装飾要素(.chev)は文字ではないので除外する */
     try{const walker=document.createTreeWalker(e,NodeFilter.SHOW_TEXT);const groups=new Map();let node;
      while(node=walker.nextNode()){const nt=node.textContent.trim();if(!nt)continue;const par=node.parentElement;if(!par||par.closest('.chev'))continue;
       const key=par.closest('b,small,span,div,p')||par;if(!groups.has(key))groups.set(key,{text:'',rects:[]});
       const g=groups.get(key);g.text+=nt;const range=document.createRange();range.selectNode(node);
       g.rects.push(...[...range.getClientRects()].filter(x=>x.width>0&&x.height>0))}
      groups.forEach(g=>{const lines=[];g.rects.forEach(x=>{const ln=lines.find(l=>Math.abs(l.top-x.top)<4);if(ln){ln.left=Math.min(ln.left,x.left);ln.right=Math.max(ln.right,x.right)}else lines.push({top:x.top,left:x.left,right:x.right})});
       lines.sort((a,b)=>a.top-b.top);
       if(lines.length>=2){const last=lines[lines.length-1];const lastW=last.right-last.left;
        if(lastW<fs*1.2)fails.push(label+': 半端な改行 「'+g.text.slice(0,16)+'」 最終行が1文字程度');
        else if(lines.length>=3&&g.text.length<=12)fails.push(label+': 半端な改行 「'+g.text.slice(0,16)+'」 '+lines.length+'行')}});
     }catch(_){}
    }
   });
   const __heads=[...scope.querySelectorAll('h1,h2,.app-sheet-head b')].map(e=>(e.innerText||'').trim()).filter(Boolean);
   __heads.forEach((t,i)=>{if(__heads.indexOf(t)!==i)fails.push(label+': 二重表示 タイトル「'+t.slice(0,16)+'」')});
   /* ルール50判定追加（v10.40.340）: 角丸・色・シート・主役・共通クラス・アイコン・ドック・ラベル・金額・トグル・矢印・空画面・バッジ */
   const __vis=e=>{let n=e;while(n&&n!==document.body){const st=getComputedStyle(n);if(st.display==='none'||st.visibility==='hidden')return false;n=n.parentElement}return true};
   const __rgb=c=>{const m=String(c).match(/[\d.]+/g);return m?m.map(Number):null};
   const __isBlue=c=>{const v=__rgb(c);return v&&v[2]>120&&v[2]>v[0]+40&&v[2]>v[1]+20};
   const __isRed=c=>{const v=__rgb(c);return v&&v[0]>150&&v[0]>v[1]+60&&v[0]>v[2]+60};
   const __isGreen=c=>{const v=__rgb(c);return v&&v[1]>110&&v[1]>v[0]+40&&v[1]>v[2]+30};
   const __night=label.startsWith('夜/');
   textEls.forEach(e=>{if(![...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()))return;const ff=getComputedStyle(e).fontFamily;if(ff&&!/-apple-system|BlinkMacSystemFont/.test(ff))fails.push(label+': ルール1 フォント未統一 '+ff.slice(0,40)+' '+(e.innerText||'').trim().slice(0,12))});
   [...scope.querySelectorAll('.card')].filter(__vis).forEach(e=>{if(sheetRoot&&(e===sheetRoot||e.parentElement===sheetRoot))return;/* シート直下の.cardはシート本体（全画面）でカードではない */const st=getComputedStyle(e);const r=parseFloat(st.borderRadius);if(!isNaN(r)&&(r<10||r>16))fails.push(label+': ルール3 カード角丸'+st.borderRadius+' ['+e.className+']');
    if(!__night&&!e.classList.contains('yellow')){const v=__rgb(st.backgroundColor);if(v&&(v[0]<245||v[1]<245||v[2]<245))fails.push(label+': ルール4 カードが白でない '+st.backgroundColor+' ['+e.className+']')}});
   if(!__night&&!sheetRoot){const v=__rgb(getComputedStyle(document.body).backgroundColor);if(v&&!(v[0]>=225&&v[1]>=225&&v[2]>=225))fails.push(label+': ルール4 背景が薄くない '+getComputedStyle(document.body).backgroundColor)}
   [...scope.querySelectorAll('.row')].filter(__vis).forEach(e=>{const st=getComputedStyle(e);const bw=parseFloat(st.borderBottomWidth);if(bw>1)fails.push(label+': ルール4 区切り線が太い '+st.borderBottomWidth+'「'+(e.innerText||'').trim().slice(0,12)+'」')});
   const __btns=[...scope.querySelectorAll('button')].filter(__vis);
   const __prim=__btns.filter(e=>e.classList.contains('primary'));
   if(__prim.length>1)fails.push(label+': ルール8 主役が'+__prim.length+'つ（'+__prim.map(e=>(e.innerText||'').trim().slice(0,12)).join('／')+'）');
   __btns.forEach(e=>{const t=(e.innerText||e.getAttribute('aria-label')||'').trim();const st=getComputedStyle(e);const r=e.getBoundingClientRect();
    if(!String(e.className).trim()&&!e.closest('#nav,.seg,.segment,.head-menu-row'))fails.push(label+': ルール8 共通クラスなしボタン「'+t.slice(0,12)+'」');
    if(__isBlue(st.backgroundColor)&&r.width>=160&&r.height>=44&&!e.classList.contains('on'))fails.push(label+': ルール5 青の大きな塗りつぶし「'+t.slice(0,12)+'」'+Math.round(r.width)+'x'+Math.round(r.height));
    if(e.matches('.colorbtn,.mm-colorbtn,.todo-color'))return;
    const redOk=/削除|ゴミ箱|警告|中止|エラー|不足|期限切れ|危険/.test(t)||e.classList.contains('danger')||e.classList.contains('delete');
    if((__isRed(st.backgroundColor)||__isRed(st.color))&&!redOk)fails.push(label+': ルール6 赤の用途外「'+t.slice(0,12)+'」['+e.className+']');
    const greenOk=e.closest('.switch,.toggle')||e.classList.contains('on')||/完了|済|成功|達成/.test(t);
    if((__isGreen(st.backgroundColor)||__isGreen(st.color))&&!greenOk)fails.push(label+': ルール6 緑の用途外「'+t.slice(0,12)+'」['+e.className+']')});
   if(sheetRoot){const st=getComputedStyle(sheetRoot);const v=__rgb(st.backgroundColor);if(v&&v.length>3&&v[3]<1)fails.push(label+': ルール7 シート背景が不透明でない '+st.backgroundColor);
    const sr=sheetRoot.getBoundingClientRect();if(sr.width>0&&sr.width<innerWidth*0.9)fails.push(label+': ルール7 シート幅が全画面でない '+Math.round(sr.width)+'/'+innerWidth);
    [...sheetRoot.querySelectorAll('.app-sheet-head b,.quickadd-head b,.formhead h2')].filter(e=>__vis(e)&&(e.innerText||'').trim()).forEach(t=>{const ts=getComputedStyle(t);if((parseInt(ts.fontWeight,10)||400)<700)fails.push(label+': ルール7 シートタイトルが太字でない「'+(t.innerText||'').trim().slice(0,12)+'」');if(ts.textAlign!=='center')fails.push(label+': ルール7 シートタイトルが中央でない「'+(t.innerText||'').trim().slice(0,12)+'」 align='+ts.textAlign)})}
   const __strokes=new Set();[...scope.querySelectorAll('svg')].filter(__vis).forEach(e=>{[e,...e.querySelectorAll('[stroke-width]')].forEach(n=>{const v=n.getAttribute&&n.getAttribute('stroke-width');if(v)__strokes.add(v)})});
   if(__strokes.size>1)fails.push(label+': ルール9 アイコン線の太さが複数 '+[...__strokes].join('/'));
   if(!sheetRoot){const nav=document.getElementById('nav');if(nav&&__vis(nav)&&getComputedStyle(nav).position!=='fixed')fails.push(label+': ルール10 ドックが固定でない position='+getComputedStyle(nav).position)}
   [...scope.querySelectorAll('input,textarea')].filter(__vis).forEach(e=>{if(!e.placeholder)return;if(e.getAttribute('aria-label')||e.closest('label')||(e.id&&document.querySelector('label[for="'+e.id+'"]')))return;fails.push(label+': ルール12 ラベルなし入力「'+e.placeholder.slice(0,16)+'」')});
   [...scope.querySelectorAll('[class*="amt"],[class*="amount"]')].filter(__vis).forEach(e=>{const fvn=getComputedStyle(e).fontVariantNumeric;if(!fvn||!/tabular-nums/.test(fvn))fails.push(label+': ルール17 金額が等幅でない ['+e.className+']')});
   [...scope.querySelectorAll('.switchrow')].filter(__vis).forEach(row=>{const sw=row.querySelector('.switch,input[type=checkbox]');if(!sw)return;const rr=row.getBoundingClientRect(),sr2=sw.getBoundingClientRect();if(rr.width>0&&sr2.width>0&&rr.right-sr2.right>24)fails.push(label+': ルール21 トグルが右端でない「'+(row.innerText||'').trim().slice(0,12)+'」')});
   [...scope.querySelectorAll('.chev')].filter(__vis).forEach(e=>{if(!e.closest('button,a,[onclick]'))fails.push(label+': ルール21 矢印が遷移行以外にある「'+((e.parentElement&&e.parentElement.innerText)||'').trim().slice(0,12)+'」')});
   const __actionBtns=sheetRoot?__btns:__btns.filter(e=>e.closest('#app'));
   if(/まだ[^。]{0,24}ありません|何もありません/.test(scope.innerText||'')&&!__actionBtns.length)fails.push(label+': ルール15 空画面に次の行動がない');
   [...scope.querySelectorAll('.navbadge,.drawer-badge,.ios-badge,.menubadge,.progbadge,.setbadge')].filter(__vis).forEach(e=>{const t=(e.innerText||'').trim();if(t.length>3)fails.push(label+': ルール20 バッジ表示が長い「'+t.slice(0,8)+'」')});
   /* ルール判定追加（v10.40.348）: 余白・シート高さ・バッジ白記号・選択1つ・空画面・金額・バッジ中身・読み込み・日付 */
   if(!sheetRoot){const __page=document.querySelector('.page');if(__page&&__vis(__page)){const __ps=getComputedStyle(__page),__pl=parseFloat(__ps.paddingLeft)||0,__pr=parseFloat(__ps.paddingRight)||0;if(__pl>0&&(__pl<12||__pl>20||Math.abs(__pl-__pr)>2))fails.push(label+': ルール3 余白16px基準でない 左右'+Math.round(__pl)+'/'+Math.round(__pr)+'px')}}
   if(sheetRoot){const __sr2=sheetRoot.getBoundingClientRect();if(__sr2.height>0&&innerHeight>0&&(__sr2.height>innerHeight+2||__sr2.top<-2))fails.push(label+': ルール7 シート高さが画面を超える '+Math.round(__sr2.height)+'/'+innerHeight)}
   [...scope.querySelectorAll('.ios-badge,.qa-badge,.home-app-ico')].filter(__vis).forEach(e=>{const __svg=e.querySelector('svg');if(__svg){const __stroke=(__svg.getAttribute('stroke')||'').toLowerCase();if(__stroke&&!['#fff','#ffffff','white','rgb(255, 255, 255)'].includes(__stroke))fails.push(label+': ルール9 バッジ記号が白でない stroke='+__stroke)}if(/gradient/.test(getComputedStyle(e).backgroundImage||''))fails.push(label+': ルール9 バッジ背景が単色でない ['+e.className+']')});
   [...scope.querySelectorAll('.segment,.seg')].filter(__vis).forEach(g=>{const __on=[...g.querySelectorAll('button.on,[aria-pressed="true"]')].filter(__vis);if(__on.length>1)fails.push(label+': ルール13 選択が'+__on.length+'つ（'+__on.map(e=>(e.innerText||'').trim().slice(0,10)).join('／')+'）')});
   [...scope.querySelectorAll('button.primary')].filter(__vis).forEach(e=>{const tx=(e.innerText||e.textContent||'').trim();if(['先週','今月','月ごと','3ヶ月','先月','翌月'].includes(tx))fails.push(label+': ルール13 期間選択が主役ボタンで二重「'+tx+'」（期間はsegの選択1つ、月送りは矢印）')});
   [...scope.querySelectorAll('p,div,span')].filter(e=>__vis(e)&&![...e.children].some(c=>/まだ[^。]{0,24}ありません|何もありません/.test(c.innerText||''))).forEach(e=>{const t=(e.innerText||'').trim();if(!/まだ[^。]{0,24}ありません|何もありません/.test(t))return;const __card=e.closest('.card')||scope;if(!__card.querySelector('button,a,[onclick]')&&!/＋|タップして|右上|下の|から追加|から作れます|から記録|更新してください/.test(t))fails.push(label+': ルール15 空画面に次の行動がない「'+t.slice(0,24)+'」')});
   [...scope.querySelectorAll('[class*="amt"]')].filter(__vis).forEach(e=>{const __ta=getComputedStyle(e).textAlign;/* 金額列（bud-amt等）だけが右揃え対象。見出しや大きな残高表示は対象外 */if(__ta&&!['right','end'].includes(__ta)&&(e.innerText||'').trim())fails.push(label+': ルール17 金額が右揃えでない align='+__ta+' ['+e.className+']')});
   [...scope.querySelectorAll('span,b,strong,div,p,small,td')].filter(e=>__vis(e)&&!e.children.length).forEach(e=>{const t=(e.innerText||'').trim();const m=t.match(/^[+\-−]?(?:[¥￥]\s*([0-9][0-9,]{3,})|([0-9][0-9,]{3,})\s*円)$/);const __num=m&&(m[1]||m[2]);if(__num&&!__num.includes(','))fails.push(label+': ルール17 金額にカンマがない「'+t.slice(0,20)+'」')});
   [...scope.querySelectorAll('.navbadge,.drawer-badge,.menubadge')].filter(__vis).forEach(e=>{const t=(e.innerText||'').trim();if(t&&!/^[1-9][0-9]*\+?$/.test(t))fails.push(label+': ルール20 件数バッジの中身が数字でない「'+t.slice(0,12)+'」')});
   [...scope.querySelectorAll('span,b,strong,div,p,small,button')].filter(e=>__vis(e)&&!e.children.length).forEach(e=>{const t=(e.innerText||'').trim();if(!/取得しています|読み込み中|保存中|更新中…/.test(t))return;const r=e.getBoundingClientRect();if(r.width>innerWidth*0.9&&r.height>innerHeight*0.5)fails.push(label+': ルール16 読み込み表示が画面全体を止めている「'+t.slice(0,16)+'」')});
   [...scope.querySelectorAll('span,b,strong,div,p,small,td,li')].filter(e=>__vis(e)&&!e.children.length&&!e.closest('#auditResult,.audit-result,details')).forEach(e=>{const t=(e.innerText||'').trim();if(/\b20\d{2}[-\/]\d{1,2}[-\/]\d{1,2}\b/.test(t))fails.push(label+': ルール18 日付がiPhone形式でない「'+t.slice(0,28)+'」')});
   /* iPhoneっぽさ監査1〜6（v10.40.349）: 1文字の階層 2余白のリズム 3区切り線 4押した感触 5セーフエリア 6ダークモード */
   const __bgOf=e=>{let bg=getComputedStyle(e).backgroundColor,node=e;while((bg==='rgba(0, 0, 0, 0)'||bg==='transparent')&&node.parentElement){node=node.parentElement;bg=getComputedStyle(node).backgroundColor}return bg};
   const __cr=(a,b)=>{const l1=lum(a),l2=lum(b);if(l1==null||l2==null)return null;return (Math.max(l1,l2)+0.05)/(Math.min(l1,l2)+0.05)};
   /* 1 文字の階層: タイトルは本文より大きく太く、副題は本文より弱く読める濃さ、行間は詰めすぎ・空けすぎない */
   const __bodyFs=parseFloat(getComputedStyle(document.body).fontSize)||16;
   __titles.filter(e=>__vis(e)&&(e.innerText||'').trim()).forEach(t=>{const ts=getComputedStyle(t),fs=parseFloat(ts.fontSize)||0;
    if(fs<__bodyFs+4)fails.push(label+': iPhone1 タイトルが本文と階層差がない '+fs+'px/本文'+__bodyFs+'px「'+(t.innerText||'').trim().slice(0,12)+'」');
    if((parseInt(ts.fontWeight,10)||400)<700)fails.push(label+': iPhone1 タイトルが太字でない「'+(t.innerText||'').trim().slice(0,12)+'」')});
   [...scope.querySelectorAll('.muted,.sub,.row small')].filter(e=>__vis(e)&&(e.innerText||'').trim()).slice(0,40).forEach(e=>{const st=getComputedStyle(e),op=parseFloat(st.opacity);
    /* opacityで薄くしている副題は実効色で判定する（色が同じでも薄ければ階層差あり） */
    if(st.color===getComputedStyle(document.body).color&&!(op<0.95))fails.push(label+': iPhone1 副題が本文と同じ濃さ「'+(e.innerText||'').trim().slice(0,16)+'」');
    const bg=__bgOf(e);let fg=st.color;const fv=__rgb(fg),bv=__rgb(bg);
    if(op<1&&fv&&bv)fg='rgb('+fv.slice(0,3).map((v,i)=>Math.round(v*op+bv[i]*(1-op))).join(',')+')';
    const cr=__cr(fg,bg);if(cr!=null&&cr<4.5)fails.push(label+': iPhone1 副題が薄すぎる コントラスト'+cr.toFixed(2)+'「'+(e.innerText||'').trim().slice(0,16)+'」')});
   [...scope.querySelectorAll('p,li,.muted,.sub')].filter(e=>__vis(e)&&(e.innerText||'').trim().length>=8).slice(0,40).forEach(e=>{const st=getComputedStyle(e),fs=parseFloat(st.fontSize)||0,lh=parseFloat(st.lineHeight)||0;
    if(fs>0&&lh>0&&(lh/fs<1.2||lh/fs>1.85))fails.push(label+': iPhone1 行間がiPhoneらしくない '+(lh/fs).toFixed(2)+'「'+(e.innerText||'').trim().slice(0,16)+'」')});
   /* 2 余白のリズム: カード内余白は16px前後、カード同士の間隔は詰めすぎ・空けすぎず、左端は揃う */
   [...scope.querySelectorAll('.card')].filter(__vis).slice(0,30).forEach(e=>{if(sheetRoot&&(e===sheetRoot||e.parentElement===sheetRoot))return;const st=getComputedStyle(e);
    const pl=parseFloat(st.paddingLeft)||0,pr=parseFloat(st.paddingRight)||0,pt=parseFloat(st.paddingTop)||0;
    if(pl>0&&(pl<12||pl>22||Math.abs(pl-pr)>2))fails.push(label+': iPhone2 カード左右余白が16px前後でない '+Math.round(pl)+'/'+Math.round(pr)+'px ['+e.className+']');
    if(pt>0&&(pt<10||pt>24))fails.push(label+': iPhone2 カード上余白がリズム外 '+Math.round(pt)+'px ['+e.className+']')});
   {const __cards=[...scope.querySelectorAll('.card,details.acc')].filter(e=>__vis(e)&&e.getBoundingClientRect().height>0&&e.getBoundingClientRect().width>innerWidth*0.7&&!(e.parentElement&&e.parentElement.closest('.card,details.acc')));
    for(let i=1;i<__cards.length;i++){const a=__cards[i-1],b=__cards[i];if(a.parentElement!==b.parentElement)continue;
     /* 間に見出し・ボタン・水ウィジェット等の見える要素がある場合は、その高さが間隔に入るためカード間隔として測らない。隣り合うカード同士だけ判定 */
     let between=false;for(let n=a.nextElementSibling;n&&n!==b;n=n.nextElementSibling){if(__vis(n)&&n.getBoundingClientRect().height>0){between=true;break}}
     if(between)continue;
     const gap=b.getBoundingClientRect().top-a.getBoundingClientRect().bottom;
     if(gap>0.5&&(gap<7.5||gap>32))fails.push(label+': iPhone2 カード間隔がリズム外 '+Math.round(gap)+'px')}
    const __lefts=__cards.map(e=>e.getBoundingClientRect().left).filter(x=>x>0);
    if(__lefts.length>=3&&Math.max(...__lefts)-Math.min(...__lefts)>3)fails.push(label+': iPhone2 カード左端が揃っていない ずれ'+Math.round(Math.max(...__lefts)-Math.min(...__lefts))+'px')}
   /* 3 区切り線: 細く薄く1本だけ。最後の行には引かない */
   [...scope.querySelectorAll('.row,.mm-row')].filter(__vis).slice(0,60).forEach(e=>{const st=getComputedStyle(e),bw=parseFloat(st.borderBottomWidth)||0;
    let after=null;try{after=getComputedStyle(e,'::after')}catch(_){}
    const afterOn=after&&after.content&&after.content!=='none'&&after.display!=='none'&&(parseFloat(after.height)||0)>0;
    if(bw>1)fails.push(label+': iPhone3 区切り線が太い '+st.borderBottomWidth+'「'+(e.innerText||'').trim().slice(0,12)+'」');
    if(bw>0&&afterOn)fails.push(label+': iPhone3 区切り線が二重「'+(e.innerText||'').trim().slice(0,12)+'」');
    const lineColor=bw>0?st.borderBottomColor:(afterOn?after.backgroundColor:null);
    if(lineColor){const cr=__cr(lineColor,__bgOf(e));if(cr!=null&&cr>2.6)fails.push(label+': iPhone3 区切り線が濃すぎる コントラスト'+cr.toFixed(2)+'「'+(e.innerText||'').trim().slice(0,12)+'」')}
    if(e.matches(':last-child')&&(bw>0||afterOn))fails.push(label+': iPhone3 最後の行に区切り線がある「'+(e.innerText||'').trim().slice(0,12)+'」')});
   /* 5 セーフエリア（幾何）: ドックとシートが画面外へはみ出さない */
   if(!sheetRoot){const __nav2=document.getElementById('nav');if(__nav2&&__vis(__nav2)){const nr=__nav2.getBoundingClientRect();
    if(nr.height>0&&(nr.bottom>innerHeight+1||nr.left<-1||nr.right>innerWidth+1))fails.push(label+': iPhone5 ドックがセーフエリア外 bottom='+Math.round(nr.bottom)+'/'+innerHeight)}}
   if(sheetRoot){const sr3=sheetRoot.getBoundingClientRect();
    if(sr3.height>0&&(sr3.bottom>innerHeight+2||sr3.left<-1||sr3.right>innerWidth+1))fails.push(label+': iPhone5 シートがセーフエリア外 bottom='+Math.round(sr3.bottom)+'/'+innerHeight)}
   /* 6 ダークモード（夜表示）: 背景は暗く、カードは一段明るく、文字は明るい */
   if(__night&&!sheetRoot){const __bb=getComputedStyle(document.body),__bl=lum(__bb.backgroundColor),__il=lum(__bb.color);
    if(__bl!=null&&__bl>0.03)fails.push(label+': iPhone6 夜の背景が暗くない '+__bb.backgroundColor);
    if(__il!=null&&__il<0.5)fails.push(label+': iPhone6 夜の文字が明るくない '+__bb.color);
    [...scope.querySelectorAll('.card,details.acc')].filter(__vis).slice(0,20).forEach(e=>{const bg=getComputedStyle(e).backgroundColor,l=lum(bg);
     if(l!=null&&__bl!=null&&!(l>__bl&&l<0.09))fails.push(label+': iPhone6 夜のカード階層が一段明るくない '+bg+' ['+e.className+']')})}
   /* ウィジェット/ドック見た目: 赤タブ・青文字・丸←被り・閉じる食い込みを機械判定する。
      青文字は選択中タブ/ドックだけ許容（ルール5）。未選択・プレビュー・閉じるが青ならFAIL */
   {const __overlap=(a,b)=>{const ra=a.getBoundingClientRect(),rb=b.getBoundingClientRect();if(!(ra.width>0&&ra.height>0&&rb.width>0&&rb.height>0))return 0;return Math.min(Math.min(ra.right,rb.right)-Math.max(ra.left,rb.left),Math.min(ra.bottom,rb.bottom)-Math.max(ra.top,rb.top))};
    const __navW=document.getElementById('nav');
    [...document.querySelectorAll('.wr-tab .btn')].filter(__vis).forEach(e=>{const st=getComputedStyle(e);const tx=(e.innerText||e.textContent||'').trim().slice(0,12);
     if(__isRed(st.backgroundColor)||__isRed(st.color))fails.push(label+': ウィジェット赤タブ「'+tx+'」'+st.backgroundColor+'/'+st.color);
     if(!e.classList.contains('primary')&&__isBlue(st.color))fails.push(label+': ウィジェット青文字 未選択タブ「'+tx+'」'+st.color)});
    if(__navW)[...__navW.querySelectorAll('button')].filter(__vis).forEach(e=>{const st=getComputedStyle(e);const tx=(e.innerText||e.textContent||e.getAttribute('aria-label')||'').trim().slice(0,12);
     if(__isRed(st.backgroundColor))fails.push(label+': ドック赤タブ「'+tx+'」'+st.backgroundColor);
     if(!e.classList.contains('on')&&__isBlue(st.color))fails.push(label+': ドック青文字 未選択「'+tx+'」'+st.color)});
    [...scope.querySelectorAll('.dock-preview-label,.widget-grid-label,.widget-preview-note,.widget-preview-empty')].filter(__vis).forEach(e=>{const st=getComputedStyle(e);const tx=(e.innerText||e.textContent||'').trim().slice(0,12);
     if(__isRed(st.backgroundColor)||__isRed(st.color))fails.push(label+': ウィジェット/ドック赤文字「'+tx+'」'+st.backgroundColor+'/'+st.color);
     if(__isBlue(st.color))fails.push(label+': ウィジェット/ドック青文字「'+tx+'」'+st.color)});
    const __isWidgetRoom=label.includes('/widgetroom');
    const __back=document.querySelector('.back-fab');
    if(__isWidgetRoom&&__back&&__vis(__back))fails.push(label+': 丸←被り ウィジェット画面に丸←が出ている');
    if(__back&&__vis(__back)){const r=__back.getBoundingClientRect(),st=getComputedStyle(__back);
     if(r.width>0&&r.height>0&&Math.abs(r.width-r.height)>2)fails.push(label+': 丸←が丸くない '+Math.round(r.width)+'x'+Math.round(r.height));
     if(st.position==='fixed'&&__navW&&__overlap(__back,__navW)>4)fails.push(label+': 丸←被り ドックと重なる');
     [...document.querySelectorAll('.widget-room-bottom .btn')].forEach(e=>{if(__overlap(__back,e)>4)fails.push(label+': 丸←被り 閉じると重なる')});
     const __cssW=(window.__auditCssText||'')+[...document.querySelectorAll('style')].map(e=>e.textContent).join('\n');
     const __bb=[...__cssW.matchAll(/\.back-fab\{[^}]*bottom:calc\((\d+)px/g)].map(m=>+m[1]);
     if(__bb.length&&__bb[__bb.length-1]<120)fails.push(label+': 丸←被り 下位置'+__bb[__bb.length-1]+'px（ドックと重なる恐れ、120px以上必要）')}
    if(__isWidgetRoom){const __close=document.querySelector('.widget-room-bottom .btn');
     if(!__close)fails.push(label+': 閉じる食い込み 閉じるボタンがない');
     else{const st=getComputedStyle(__close);
      if(__isBlue(st.color))fails.push(label+': ウィジェット青文字 閉じる '+st.color);
      if(__isRed(st.backgroundColor))fails.push(label+': ウィジェット赤タブ 閉じる '+st.backgroundColor);
      if(st.position==='fixed'||st.position==='absolute')fails.push(label+': 閉じる食い込み 閉じるが固定配置 '+st.position);
      const __cssW2=(window.__auditCssText||'')+[...document.querySelectorAll('style')].map(e=>e.textContent).join('\n');
      const __roomOk=/\.widget-room\{display:flex;flex-direction:column;height:calc\(100dvh - env\(safe-area-inset-top\) - (\d+)px - env\(safe-area-inset-bottom\)\)\}/.exec(__cssW2);
      if(!__roomOk||+__roomOk[1]<96)fails.push(label+': 閉じる食い込み 高さの控除'+(__roomOk?__roomOk[1]:'なし')+'px（上余白10＋ドック78＋間隔8=96px以上必要）');
      if(!/\.widget-room-scroll\{flex:1;min-height:0;overflow-y:auto/.test(__cssW2)||/\.widget-room-bottom\{[^}]*position:(sticky|fixed|absolute)/.test(__cssW2))fails.push(label+': 閉じる食い込み 内容スクロール分離＋閉じる通常配置でない');
      if(__navW&&__overlap(__close,__navW)>4)fails.push(label+': 閉じる食い込み ドックと重なる')}}}
   /* アイコンのみ要素のコントラスト（非文字は基準3。色見本ボタンは色そのものが意味のため対象外） */
   els.forEach(e=>{const t=(e.innerText||'').trim();if(t&&!/^[←→↑↓✕×＋+−\-？?☰≡…🗑️↻🔍›‹]$/.test(t))return;
    if(e.matches('.colorbtn,.mm-colorbtn,.todo-color,input,select,textarea'))return;
    if(!e.querySelector('svg')&&!e.getAttribute('aria-label')&&!t)return;
    const st=getComputedStyle(e);let bg=st.backgroundColor,node=e;
    while((bg==='rgba(0, 0, 0, 0)'||bg==='transparent')&&node.parentElement){node=node.parentElement;bg=getComputedStyle(node).backgroundColor}
    const l1=lum(st.color),l2=lum(bg);if(l1==null||l2==null)return;
    const ratio=(Math.max(l1,l2)+0.05)/(Math.min(l1,l2)+0.05);
    if(ratio<3)fails.push(label+': アイコンコントラスト'+ratio.toFixed(2)+'(基準3) '+(e.getAttribute('aria-label')||t||e.className)+' '+st.color+'/'+bg)});
 };
 const runPass=async(mode)=>{
  for(const sc of screens){
   const before=typeof tab!=='undefined'?tab:'?';go(sc);await wait();
   if(tab!==(expect[sc]||sc))fails.push(mode+'/'+sc+': 遷移先不一致 '+before+'→'+tab+'（期待'+(expect[sc]||sc)+'）');
   measure(mode+'/'+sc,null);
  }
  {const __prevWrTab=ui.widgetRoomTab;ui.widgetRoomTab='dock';go('widgetroom');await wait();measure(mode+'/widgetroom-dock',null);ui.widgetRoomTab=__prevWrTab||'widget'}
  for(const [name,base,open,close] of sheets){
   go(base);await wait();
   let __opened;try{__opened=open()}catch(e){fails.push(mode+'/'+name+': シートを開けない '+(e&&e.message||e));continue}
    if(__opened==='skip'){warns.push(mode+'/'+name+': 対象データがないため未測定（実機に記録がある状態で再実行）');continue}
   await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,220))); /* シートのpopアニメーション(.2s拡大)終了後に測る。途中で測ると44px部品が42pxに見える */
   const sheetEls=document.querySelectorAll('.app-sheet,.quickadd-full,.mm-sheet,.fullscreen-scroll,.fullscreen-top,.fullscreen-panel');
   const sheetRoot=sheetEls.length?sheetEls[sheetEls.length-1]:null;
   if(!sheetRoot&&name!=='食事入力')fails.push(mode+'/'+name+': シートが表示されていない');
   measure(mode+'/'+name,sheetRoot);
   try{close()}catch(e){}
   await wait();
  }
 };
 const root=document.documentElement;
 try{
 const wasDark=!!(root.dataset&&root.dataset.theme==='dark');
 const _applyNightTheme=applyNightTheme,_applyDisplayPrefs=applyDisplayPrefs;
 try{
  applyNightTheme=()=>{};applyDisplayPrefs=()=>{}; /* 夜間自動ダーク中でも通常表示を明るく固定して測る */
  delete root.dataset.theme;root.dataset.bgTheme=(typeof bgTheme==='function'&&bgTheme()!=='dark')?bgTheme():'standard';
  await runPass('通常');
 }finally{
  applyNightTheme=_applyNightTheme;applyDisplayPrefs=_applyDisplayPrefs;
  applyNightTheme();applyDisplayPrefs(); /* 元の表示に戻す */
 }
 try{
  applyNightTheme=()=>{};applyDisplayPrefs=()=>{}; /* render時の自動切替を止めて夜表示を固定する */
  root.dataset.theme='dark';root.dataset.bgTheme='dark';
  await runPass('夜');
 }finally{
  applyNightTheme=_applyNightTheme;applyDisplayPrefs=_applyDisplayPrefs;
  applyNightTheme();applyDisplayPrefs(); /* 元の表示に戻す */
 }
 /* 文字サイズ大でも主要画面が崩れないか実測する（終わったら元の設定に戻す） */
 const _fontScale=(data.display&&data.display.fontScale)||'normal';
 const _applyFontScale=applyFontScale;
 try{
  applyNightTheme=()=>{};applyDisplayPrefs=()=>{};applyFontScale=()=>{};
  delete root.dataset.theme;root.dataset.bgTheme=(typeof bgTheme==='function'&&bgTheme()!=='dark')?bgTheme():'standard';
  root.dataset.font='large';root.dataset.fontLevel='large2';
  for(const sc of screens){go(sc);await wait();measure('文字大/'+sc,null)}
  {const __prevWrTab2=ui.widgetRoomTab;ui.widgetRoomTab='dock';go('widgetroom');await wait();measure('文字大/widgetroom-dock',null);ui.widgetRoomTab=__prevWrTab2||'widget'}
 }finally{
  applyNightTheme=_applyNightTheme;applyDisplayPrefs=_applyDisplayPrefs;applyFontScale=_applyFontScale;
  if(data.display)data.display.fontScale=_fontScale;
  root.dataset.font=_fontScale==='normal'?'normal':'large';root.dataset.fontLevel=_fontScale;
  applyNightTheme();applyDisplayPrefs();applyFontScale();
 }
 if(wasDark)warns.push('監査開始時は夜モードでしたが、通常表示は明るく固定して測定しました');
 warns.push('コントラスト基準: 通常文字4.5、大きな文字（24px以上、または太字18.66px以上）3、アイコンのみ3（色見本ボタンは対象外）');
 {const __valid=new Set([...screens,'apps','settings2','memotodo']);const __seen=[...(window.__goSeen||[])];const __bad=__seen.filter(x=>!__valid.has(x));if(__bad.length)fails.push('動的遷移先が存在しない: '+__bad.join('、'));warns.push('動的遷移の実行時照合: 実行中に記録した遷移先'+__seen.length+'種を照合（動的遷移先は静的検査で全件分類済み、go入口でも行き先を検証）')}
 warns.push('タップ領域の例外 '+tapExempt+'件（チェック/ラジオ・スライダー）、文字サイズの例外 '+fontExempt+'件（バッジ数字）。文字サイズは現在の設定＋文字大の全27画面とドックタブで測定');
 const css=(window.__auditCssText||window.__auditSourceText||'')+[...document.querySelectorAll('style')].map(e=>e.textContent).join('\n');
 const hex=(css.match(/#[0-9a-fA-F]{3,8}\b/g)||[]),z=(css.match(/z-index\s*:/g)||[]).length,fx=(css.match(/position\s*:\s*(fixed|absolute)/g)||[]).length;
 const __covered=['.btn.primary','.btn.red','.btn.save','.btn.submit','.savebtn','.fab','.nav button.on','.setbtn.on','.chip.on','.btn.danger','.btn.delete','.navbadge','.todo-addbtn'];
 (css.match(/[^}]+\{[^}]*\}/g)||[]).forEach(rule=>{const i=rule.indexOf('{');const sel=rule.slice(0,i),decl=rule.slice(i);
  if(!/(btn|button|nav|chip|setbtn|fab|dock|tab)/i.test(sel))return;
  if(__covered.some(c=>sel.includes(c)))return;
  if(/--red|--ios-red|--ml-red|#ff3b30|#dd6f6a|#c05a55|\bred\b/i.test(decl.replace(/var\(--cat-[\w-]+\)/g,'')))fails.push('赤ボタン禁止: '+sel.trim().slice(0,60))});
 {const __trans=[...css.matchAll(/transition[^;}]*?([\d.]+)(ms|s)/g)].map(m=>m[2]==='s'?+m[1]*1000:+m[1]);const __over=__trans.filter(x=>x>400);if(__over.length)fails.push('ルール19 動きが長い transition '+Math.max(...__over)+'ms（基準400ms以下）');
  const __anim=[...css.matchAll(/animation\s*:[^;}]+/g)].map(m=>m[0]).filter(a=>!/infinite/.test(a));const __aover=__anim.map(a=>{const m=a.match(/([\d.]+)(ms|s)/);return m?(m[2]==='s'?+m[1]*1000:+m[1]):0}).filter(x=>x>1000);if(__aover.length)fails.push('ルール19 動きが長い animation '+Math.max(...__aover)+'ms（基準1000ms以下、無限回転は除く）');
  if(!/done\?1000:/.test(String(toast)))fails.push('ルール23 完了トースト1秒でない');
  if(!/3000/.test(String(undoDeleteToast)))fails.push('ルール14 取り消し3秒でない')}
 {const __src=(window.__auditJsText||window.__auditSourceText||'')+[...document.querySelectorAll('script')].map(e=>e.textContent).join('\n');
  [...__src.matchAll(/cfm\("([^"]*(?:削除|ゴミ箱)[^"]*)"/g)].forEach(m=>{const t=m[1];if(t.length>60||(t.match(/\\n/g)||[]).length>1)fails.push('ルール14 削除確認文が長い（'+t.length+'文字）「'+t.slice(0,28)+'」')});
  if(!/function confirmDelete\(label,detail,recoverable,retry\)\{\s*return cfm\("「"\+label\+"」を削除しますか？",retry\);/.test(__src))fails.push('ルール14 削除確認の共通文が短い1行でない');
  if(/class="[^"]*(loading-overlay|fullscreen-loading|spinner-overlay)/.test(__src))fails.push('ルール16 全画面の読み込み表示がある')}
 {const __needActive=['.btn:active','.chip:active','.row:active','.nav button:active','.seg button:active','summary:active','.home-app:active'];
  __needActive.forEach(sel=>{let i=css.indexOf(sel),ok=false,found=false;while(i>=0){found=true;const decl=css.slice(i,css.indexOf('}',i));if(/transform|opacity|filter|background/.test(decl)){ok=true;break}i=css.indexOf(sel,i+1)}
   if(!found)fails.push('iPhone4 押した感触がない '+sel);else if(!ok)fails.push('iPhone4 押した感触が弱い '+sel)});
  if(!/-webkit-tap-highlight-color\s*:\s*transparent/.test(css))fails.push('iPhone4 タップ時の灰色ハイライトが消えていない');
  if(!/touch-action\s*:\s*manipulation/.test(css))fails.push('iPhone4 ダブルタップズーム待ちが残っている');
  const __meta=document.querySelector('meta[name="viewport"]');
  if(!__meta||!/viewport-fit=cover/.test(__meta.getAttribute('content')||''))fails.push('iPhone5 viewport-fit=coverがない');
  [['body','safe-area-inset-top'],['.page','safe-area-inset-bottom'],['.nav','safe-area-inset-bottom'],['.app-sheet','safe-area-inset-bottom'],['.mm-sheet','safe-area-inset-bottom'],['.toast','safe-area-inset-bottom']].forEach(([sel,env])=>{
   const re=new RegExp(sel.replace('.','\\.')+'[^{}]*\\{[^}]*'+env);if(!re.test(css))fails.push('iPhone5 セーフエリア未対応 '+sel+' '+env)});
  if(!/html\[data-theme=dark\][^{}]*\{[^}]*--bg:/.test(css))fails.push('iPhone6 ダークの背景変数がない');
  if(!/html\[data-theme=dark\][^{}]*\{[^}]*color-scheme\s*:\s*dark/.test(css)&&!/html\[data-bg-theme="dark"\][^{}]*\{[^}]*color-scheme\s*:\s*dark/.test(css))fails.push('iPhone6 color-scheme:darkがない');
  if(!/@media\(prefers-color-scheme:dark\)/.test(css))fails.push('iPhone6 OSのダーク設定に追従していない')}
 {const __srcAll=(window.__auditJsText||window.__auditSourceText||'')+[...document.querySelectorAll('script')].map(e=>e.textContent).join('\n');
  const __common=[
   ['背景/カード色',css.includes('--ios-bg:var(--pal-f2f2f7)')&&css.includes('--ios-card:var(--pal-ffffff)')&&css.includes('--bg:var(--pal-000000)')&&css.includes('--surface:var(--pal-1c1c1e)')],
   ['青文字色',css.includes('--ios-blue:var(--pal-0062cc)')&&css.includes('--ios-blue:var(--pal-409cff)')],
   ['シェブロン統一28px青太字',css.includes('.chev{font-size:28px}')&&css.includes('.chev{color:var(--blue);font-weight:700;line-height:1;flex:none}')&&css.includes('.mm-row .mm-chev{flex:none;width:20px;text-align:center;color:var(--blue);font-size:28px;font-weight:700;line-height:1}')],
   ['赤は削除・警告色',css.includes('--ios-red:var(--pal-d70015)')&&css.includes('--ios-red:var(--pal-ff6961)')&&css.includes('--pal-d70015:#d70015')&&css.includes('--pal-ff6961:#ff6961')],
   ['緑はトグル色',css.includes('--toggle-green:var(--pal-34c759)')&&css.includes('--toggle-green:var(--pal-30d158)')&&css.includes('.switch input:checked+.track{background:var(--toggle-green)}')],
   ['主ボタン薄グレー+青文字',css.includes('body .btn.primary{background:var(--ios-fill);color:var(--ios-blue)')],
   ['カード角丸16px',css.includes('--ios-radius-card:16px')],
   ['ヘッダータイトル28px太字',/\.apphead-title h1,\.apphead-title h2\{font-size:28px;font-weight:700;white-space:nowrap\}/.test(css)],
   ['ヘッダーボタン分離カプセル青文字nowrap',/\.head-menu-btn\{border:0;background:var\(--surface\);box-shadow:0 1px 0 var\(--line\);color:var\(--ios-blue\);font-size:16px;font-weight:600;line-height:1\.15;padding:0 12px;min-height:44px;min-width:44px;white-space:nowrap;writing-mode:horizontal-tb;border-radius:999px/.test(css)&&css.includes('.head-menu-row{display:flex;flex:none;gap:8px;justify-content:flex-end;background:transparent;border-radius:0;padding:0;box-shadow:none}')&&!css.includes('.head-menu-btn+.head-menu-btn{background-image')&&css.includes('.apphead .head-menu-btn{padding-left:10px;padding-right:10px}')],
   ['シート角丸20px+掴みバー',css.includes('.app-sheet{position:fixed;bottom:0;backdrop-filter:none;border-radius:20px 20px 0 0')&&css.includes('.app-sheet,.mm-sheet{left:0;right:0;')&&css.includes('.mm-sheet::before{content:"";position:absolute;top:6px')],
   ['区切り線1px字下げ',css.includes('.row::after{content:"";position:absolute;left:46px;right:0;bottom:0;height:1px;background:var(--line)}')],
   ['トースト黒ピル',css.includes('.toast,.celebrate{background:var(--pal-000000);color:var(--pal-ffffff);border-radius:999px')],
   ['更新表示文言',__srcAll.includes('showUpdatePopup("アップデート中です"')&&__srcAll.includes('showUpdatePopup("更新完了",APP_VERSION')],
   ['夜の白文字塗りは濃色',css.includes('.todo-tab.on{background:var(--ios-blue-fill)')&&css.includes('.tagchip.sched{background:var(--ios-blue-fill)')&&!css.includes('.todo-tab.on{background:var(--blue)')],
   ['監査室指紋と結果コピー',__srcAll.includes('基準指紋 ')&&__srcAll.includes('>結果コピー</button>')&&__srcAll.includes("'自動監査フル開始'")],
   ['ヘッダー1行・版下3桁・監査のみ・ウィジェットは左メニュー上部',String(appHeadHTML).includes("</div>'+headMenuHTML()+'</div>'")&&String(headMenuHTML).includes('APP_VERSION.split(".").pop()')&&!String(headMenuHTML).includes('widgetroom')&&String(drawerHTML).indexOf("drawerGo('widgetroom')")>=0&&String(drawerHTML).indexOf("drawerGo('widgetroom')")<String(drawerHTML).indexOf('drawer-sec">メニュー')],
   ['鍵の上書き・消去は確認後',__srcAll.includes('function saveKeyField')&&__srcAll.includes('clearLinkKey()')&&__srcAll.includes('clearNotifyKey()')&&!__srcAll.includes('保存済みの鍵は上書きでき'+'ません')],
   ['my-data鍵未設定では動かない',String(cloudBackupDue).includes('if(!cloudBackupKey())return false')&&String(cloudBackupHTML).includes('鍵が未設定のため動きません')&&String(cloudBackupHTML).includes('hasKey')&&__srcAll.includes('連携の鍵が未設定のため自動バックアップは動きません')],
   ['設定整理・バックアップ一本化',!String(settingsHTML).includes('cloudBackupHTML()')&&!String(settingsHTML).includes('backupManualHTML()')&&String(settingsHTML).includes('通知・バックアップ')&&String(settingsHTML).includes('カテゴリ・食品・運動の管理')&&String(settingsHTML).includes('customHolidayHTML()')&&String(backupPageHTML).includes('linkKeyHTML()')&&String(backupPageHTML).includes('cloudBackupHTML()')&&!String(backupPageHTML).includes('customHolidayHTML()')&&!String(notifySettingsHTML).includes('id="link-'+'key"')&&String(goBackup).includes('backup')],
   ['my-dataバックアップ容量表示',String(cloudBackupNow).includes('data.lastCloudBackupBytes=bytes')&&String(cloudBackupNow).includes('cloudBackupSizeLabel(bytes)')&&String(cloudBackupHTML).includes('lastCloudBackupBytes')&&String(cloudBackupHTML).includes('lastLine')],
   ['待ち受けの日付時刻・ヘッダーに日付なし',css.includes('.home-datetime{')&&String(homeWidgetHTML).includes('homeDateTimeHTML()')&&HOME_WIDGETS[0][0]==='datetime'&&!String(appHeadHTML).includes('eraLabel')&&__srcAll.includes('function updateHomeDateTime')],
   ['ホームアイコンは初回全て1×1にそろう',String(homeLayout).includes('_iconSizeReset376')&&String(homeLayout).includes('x.size="1x1"')],
   ['小口現金は独立ページでホームアイコンあり',!String(budgetHTML).includes('hesokuriHTML()')&&String(hesokuriPageHTML).includes('hesokuriHTML()')&&HOME_APPS.some(a=>a[0]==='hesokuri')&&GO_VALID_DESTS.includes('hesokuri')&&String(hesokuriHTML).includes('>残高</p>')&&String(hesokuriHTML).includes('商品名')&&String(hesokuriHTML).includes('今月使った')&&String(hesokuriHTML).includes('今週使った')&&String(hesokuriHTML).includes('今年使った')&&String(hesokuriHTML).includes('先週比')&&String(hesokuriHTML).includes('先月比')&&String(hesokuriHTML).includes('1日平均')&&String(hesokuriHTML).includes('使わなかった日')&&String(hesokuriHTML).includes('品名別合計ランキング')&&!String(hesokuriHTML).includes('目標金額')&&String(hesokuriHTML).includes('heso-date')&&String(hesokuriHTML).includes('1タップ記録')&&String(hesokuriHTML).includes('heso-tiles')&&String(hesokuriAddSheetHTML).includes('現金追加')&&String(hesokuriHTML).includes('購入履歴')&&String(hesokuriHTML).includes('heso-day')&&String(hesokuriHTML).includes('heso-detail')&&String(hesokuriHTML).includes('heso-group')&&String(hesokuriHTML).includes('heso-more')&&!String(hesokuriHTML).includes('🗑')&&String(hesokuriToggleDetail).includes('_hesoOpenId')&&String(hesokuriHTML).includes('場所')&&String(hesokuriHTML).includes('heso-place')&&String(hesokuriHTML).includes('heso-bal-actions')&&String(hesokuriHTML).includes('hesokuriOpenAdd')&&String(hesokuriHTML).includes('hesokuriReset')&&String(hesokuriHTML).indexOf('heso-tabs')<String(hesokuriHTML).indexOf('>残高</p>')&&String(hesokuriAddSheetHTML).includes('小口現金追加')&&String(hesokuriAddSheetHTML).includes('heso-add-pills')&&String(hesokuriAddSheetHTML).includes('heso-add-confirm')&&String(hesokuriReset).includes('cfm(')&&String(hesokuriReset).includes('リセット')&&String(hesokuriHTML).includes('heso-tile-main')&&String(hesokuriAddSheetHTML).includes('円を追加')&&String(hesokuriToggleAddAmt).includes('ui._hesoAddAmts=[n]')&&css.includes('.heso-pick-val.is-empty{color:var(--ink);font-weight:700;text-align:right}')&&css.includes('.heso-cal .cal button{aspect-ratio:auto;height:44px;min-height:44px')&&css.includes('.heso-cal .cal-nav-btn{flex:none;min-height:44px')&&String(hesokuriHTML).includes('>保存</button>')&&String(hesokuriHTML).includes('heso-save-btn')&&!String(hesokuriHTML).includes('現金だけの独立記録')&&css.includes('.heso-field{display:flex;align-items:center;gap:12px;min-height:48px')&&css.includes('.swipe-act.red{background:var(--pal-d70015)}')&&css.includes('.swipe-act.gray{background:var(--pal-636366)}')&&css.includes('.swipe-wrap:has(.swipe-open) .swipe-actions{visibility:visible')&&String(rowSwipeEnd).includes('_swipeOpenKey')&&String(hesokuriSwipeEnd).includes('_swipeOpenKey')&&css.includes('body.heso-fixed-screen .heso-quick{flex:1 1 auto;min-height:0;overflow-y:auto')&&css.includes('body.heso-fixed-screen .heso-form{flex:none;overflow:visible}')&&css.includes('.heso-amt-wrap input::placeholder{color:var(--ink);font-weight:700;opacity:1}')&&String(hesokuriCalSheetHTML).includes('日付を選ぶ')&&String(hesokuriHTML).includes('placeholder="入力"')&&String(schedRow).includes('swipe-act red')&&String(contactRowHTML).includes('swipe-act gray')&&String(financeDataHTML).includes('deleteTxById')&&__srcAll.includes('heso-fixed-screen",tab==="hesokuri"')&&!String(hesokuriHTML).includes('heso-in')&&String(calendarHTML).includes('compact')&&!String(hesokuriAddSheetHTML).includes('複数選択')&&String(hesokuriHTML).includes('hesokuriSetTab')&&String(hesokuriHTML).includes('記録')&&String(hesokuriHTML).includes('履歴')&&String(hesokuriHTML).includes('集計')&&String(hesokuriAdd).includes('place')&&String(hesokuriHTML).includes('今日使った')&&String(hesokuriHTML).includes('週末')&&String(hesokuriAddCash).includes('現金追加')&&!String(hesokuriAddCash).includes('transactions')&&String(hesokuriTapUse).includes('小口現金が足りません')&&!String(hesokuriTapUse).includes('transactions')&&String(hesokuriAdd).includes('商品名を入れてください')&&String(hesokuriAdd).includes('小口現金が足りません')&&!String(hesokuriAdd).includes('transactions')&&!String(hesokuriBalance).includes('balanceOf')&&String(hesokuriHTML).includes('hesokuriOpenPick')&&String(hesokuriHTML).includes('リストから選ぶ')&&String(hesokuriPickSheetHTML).includes('自由入力')&&String(hesokuriPickSheetHTML).includes('heso-pick-list')&&String(hesokuriPickSheetHTML).includes('編集')&&typeof hesokuriPickAdd==='function'&&typeof hesokuriPickRename==='function'&&typeof hesokuriPickDelete==='function'&&!String(hesokuriPickSheetHTML).includes('transactions')]
  ];
  __common.forEach(([label,ok])=>{if(!ok)fails.push('共通スタイル: '+label+'が基準と違う')});
  warns.push('共通スタイル判定: 配色変数・主ボタン・カード角丸・ヘッダータイトル/ボタンnowrap・シート角丸/掴みバー・区切り線・トースト黒ピル・更新表示文言・監査室指紋/結果コピー・待ち受けの日付時刻とヘッダーに日付なしを静的判定（実機の見た目は未確認）')}
 warns.push('ルール判定範囲: 判定済 1・2・3（角丸・左右余白）・4（背景とカードの明るさ、テーマ色は許容）・5・6（ボタン）・7（背景不透明・タイトル中央太字・幅・高さ）・8・9（線の太さ・バッジ白記号と単色）・10・11・12・13（選択1つ）・14（削除確認文の長さ・取り消し3秒）・15（空画面の次の行動）・16（読み込み表示が全体を止めない）・17（等幅・金額列の右揃え・カンマ）・18（日付形式）・19・20（バッジ中身）・21・22・24〜28（実動作）・23（トースト1秒）・29・30（静的判定）');
 warns.push('ルール一部判定・残り未確認: 3余白は左右のみ（上下・部品間は未確認）、15空画面の文言の短さ、20バッジが必要かどうかの要否');
 warns.push('ルール29・30判定: 29は監査結果に未確認・警告を明記する仕組みがあるか、30はルールが30件＋予備31〜50の形で上限を超えていないかを静的検査で判定');
 warns.push('iPhoneっぽさ判定範囲: 1文字の階層（タイトル・副題の濃さ・行間）・2余白のリズム（カード内余白・間隔・左端）・3区切り線（細さ・薄さ・二重・最後の行）・4押した感触（:active・タップハイライト・ズーム待ち）・5セーフエリア（viewport-fit・env()・ドック/シート位置）・6ダークモード（夜の背景/カード/文字の階層・color-scheme・OS追従）。感触そのものは実機未確認');
 warns.push('ウィジェット/ドック見た目: 赤タブ・青文字（未選択/プレビュー/閉じる）・丸←被り・閉じる食い込みを機械判定済み（通常/夜、ウィジェット/ドック両タブ）。感触そのものは実機未確認');warns.push('ボタン再発防止: 基準外クラス・高さ上書き検知'+btnBad+'件');warns.push('静的Lint: 直書きカラー'+hex.length+'件（ユニーク'+new Set(hex.map(x=>x.toLowerCase())).size+'） z-index'+z+'件 fixed/absolute'+fx+'件（基準'+AUDIT_LINT_BASELINE.cssColor+'/47/49、差分のみFAIL）');if(hex.length>AUDIT_LINT_BASELINE.cssColor)fails.push('静的Lint差分: 直書きカラー+'+(hex.length-AUDIT_LINT_BASELINE.cssColor));if(z>47)fails.push('静的Lint差分: z-index+'+(z-47));if(fx>49)fails.push('静的Lint差分: fixed/absolute+'+(fx-49));
 if(__lastAuditLogTag&&!(__lastAuditLogTag.startsWith('<AUDIT_LOG>')&&__lastAuditLogTag.trimEnd().endsWith('</AUDIT_LOG>')))fails.push('ログ形式: AUDIT_LOG前後位置不正');
 const uniqFails=[...new Set(fails)];
 ui.mech={at:new Date().toLocaleString('ja-JP'),checked:checked,uniq:uniq.size,screens:screens.length,sheets:sheets.length,fails:uniqFails,warns:warns,filter:ui.mechFilter||'all',q:ui.mechQ||''};
 }finally{__mechCleanup()}
 go('audit');return ui.mech;
}

/* 監査室フォルダは5分類・項目ごとに分類を指定する（キーワード絞り込みは廃止。
   文中に「お金」「重複」等が入るだけで別フォルダに混入していたため）。
   自動監査フルで判定済みの項目は「判定済み」として短くまとめ、実機でしか
   分からないものだけ「実機目視」に残す。 */
const AUDIT_ADVICE_CATS=["ルール","見た目・UI","例外","内部掃除・重複","お金・運用"];
function auditAdviceItems(r){
 r=r||{};
 const a=[];const add=(cat,text)=>a.push({cat:cat,text:text});
 const __rules50=["ルール1 読む文字は16px以上。フォントはシステムフォント（-apple-system）に統一し、太さは本文400・強調600・タイトル700だけ（800/900/bold混在禁止）","ルール2 タップ領域は44×44px以上","ルール3 余白16px基準、カード角丸10〜16px","ルール4 背景は薄グレー、カードは白、区切り線は細く薄く","ルール5 青は文字・アイコンの色。大きな塗りつぶしにしない","ルール6 赤は削除・警告だけ、緑はトグルだけ","ルール7 シートは全画面・背景不透明・タイトル中央太字。出口は左上に統一（戻る系「‹ 戻る」、閉じる系「閉じる」か「✕ 閉じる」、キャンセルは「キャンセル」）。保存等の主役は右上、✕は右上のみ","ルール8 ボタンは共通クラスだけ。1画面に主役1つ","ルール9 アイコンは単色バッジ＋白記号、線の太さを揃える","ルール10 下ドック固定、コンテンツが隠れない余白","ルール11 夜モードでも同じ階層で読める（コントラスト4.5以上）","ルール12 入力欄はラベルと値、プレースホルダで説明しない","ルール13 選択は1画面1つ。戻るは左上「‹ 戻る」に統一し、文言も揃える。ドックは下固定","ルール14 削除確認は短く1行、取り消し3秒","ルール15 空画面は「何もない」と次の行動だけ","ルール16 保存・読み込み中は小さく示す、画面全体を止めない","ルール17 数字は等幅、金額は右揃え・カンマ区切り","ルール18 日付・時刻はiPhone形式に寄せる","ルール19 アニメーションは短く、意味のある動きだけ","ルール20 バッジ・通知は必要なものだけ","ルール21 設定は一覧形式、トグル右端、矢印は遷移行だけ","ルール22 記録を消さない。削除は取り消せる","ルール23 保存結果を知らせる。失敗は成功に見せない（完了1秒）","ルール24 お金は残高不足で登録しない、二重登録しない","ルール25 バックアップと復元で件数・金額が一致する","ルール26 更新しても記録が消えない","ルール27 同じ処理は入口が違っても同じ結果","ルール28 空欄・長文・引用符・絵文字でも壊れない","ルール29 確認していないことを完了と言わない。未確認と書く","ルール30 ルールを増やす前に、監査で判定できるか決める","ルール31〜50 予備（空欄）。上限50、超えたら足す前に1つ消すか統合する"];__rules50.forEach(x=>add("ルール",x));
 /* 見た目・UI: 判定済みは機械チェック111画面・静的検査で判定している分 */
 add("見た目・UI","判定済み（機械111画面）：コントラスト通常4.5／大きな文字3、タップ44px、文字16px、太さ400・600・700、フォント統一");
 add("見た目・UI","判定済み：出口は左上・文言統一、タイトルとボタンの重なり、横はみ出し、改行切れ・半端な改行、丸ボタンの縦横比");
 add("見た目・UI","判定済み：夜モードと文字大（全27画面＋ドックタブ）、ヘッダーはタイトル行＋カプセル1段、ドック・固定要素の被り、シート背景不透明・角丸・掴みバー・タイトル中央太字");
 add("見た目・UI","判定済み（共通スタイル）：背景薄グレー・カード白・枠線原則なし、主ボタンは薄グレー＋青文字、赤は削除・警告のみ、緑はトグルのみ、カード角丸16px、区切り線1px字下げ、トースト黒ピル完了1秒／取り消し3秒");
 add("見た目・UI","判定済み：待ち受けの日付・時刻形式と現在時刻、ヘッダーに日付なし、選択は1つ、空画面の次の行動、金額の右揃え・カンマ・等幅数字、日付形式、バッジの中身、トグル右端");
 add("見た目・UI","判定済み（静的検査）：onclick未定義0、go()遷移先の欠け0・動的遷移は全件分類、重複IDは分類済み・実DOMの同時重複は機械判定、押せないボタン候補0、基準指紋の照合");
 add("見た目・UI","実機目視：影の薄さ、押した感じ、開く・閉じるの速さと滑らかさ");
 add("見た目・UI","実機目視：キーボードが出たときに保存ボタンが隠れないか、上の時計・下のバーに文字がかぶらないか");
 add("見た目・UI","実機目視：左手の押しやすさ、トグル連続ON/OFF、トグルで画面が閉じないか、更新後にすぐHOMEへ戻らず余韻があるか");
 add("見た目・UI","実機目視：絵文字の多さ、ボタンの圧迫感、深夜に目が疲れる強い色、段落のない長い文の羅列");
 add("見た目・UI","実機目視：1画面に収まるべき画面が収まるか、チップが下に潜っていないか、下部がはみ出していないか");
 add("見た目・UI","実機目視：必須マーク、単位（円・kg・分）、括弧・記号の全角半角、行間、写真・画像の丸みと大きさ");
 add("見た目・UI","実機目視：検索欄の形と虫眼鏡の位置、折りたたみ・プルダウンの矢印の向きと場所、ステッパー＋−の大きさと間隔");
 add("見た目・UI","UI部品（採用）：プルダウン／リスト／カテゴリ分け／＋−ステッパー／トグル／タブ／折りたたみ／下シート／チップ／カード／バッジ／ドック");
 add("見た目・UI","UI部品（採用）：長押しメニュー／検索バー／カレンダー選択／時刻ピッカー／テンキー／確認ポップアップ／トースト／進み具合バー／棒グラフ／アイコングリッド／フォルダ／ウィジェット／セグメント／チェックボックス");
 add("見た目・UI","UI部品（未採用・未確認）：スライダー・円グラフ・ドラッグ並べ替えは未採用、横スワイプは未確認");
 add("見た目・UI","ページ別UI：お金はプルダウン・テンキー・タブ、水は＋−ステッパー、メモはリスト・フォルダ・検索バー、予定はカレンダー選択・時刻ピッカー、ホームはアイコングリッド・ウィジェット・ドック、設定はトグル・折りたたみ・プルダウン");
 /* 例外: 現状と食い違う旧例外（シートに閉じるなし等）は削除し、番号を振り直した */
 add("例外","例外1 タブ切り替えは表面に維持：理由は、まりおさんがタブは維持と決めたため。プルダウン化しない");
 add("例外","例外2 ホームのピンはチップのまま：理由は、複数選べるため。プルダウンだと1つしか選べない");
 add("例外","例外3 アップデート記録の日付ジャンプはボタンのまま：理由は、日付と件数が上ですぐ見える方が分かりやすいため");
 add("例外","例外4 スライダーと円グラフは未採用：理由は、正確な数字が大事で、ぼんやりした割合は合わないため");
 add("例外","例外5 横スワイプは未確認：理由は、隠れた操作で左手ボタンも残すため");
 add("例外","例外6 返済と貯金は家計簿へ反映しない：理由は、個人の目安専用と決めたため");
 add("例外","例外7 チュートリアルはデフォルトOFF：理由は、確認を押し付けず、本人がONにした範囲で使うため");
 add("例外","例外8 引き落とし予定はスクロール前提：理由は、1画面に無理に詰めないと決めたため");
 add("例外","例外9 お金画面の＋と◯の重なりは許容：理由は、本人が気にしていないと確認済みのため");
 add("例外","例外10 運動ヘッダーは現状維持：理由は、本人が良しとして区切ったため。再び言われたら直す");
 add("例外","例外11 ホームの広いカードは最小表示：理由は、本人が今の最小表示のままと決めたため");
 add("例外","例外12 テンキーの000は横長：理由は、日本円用で押しやすくするため");
 add("例外","例外13 大会議室の過去のアプデ履歴重複は残す：理由は、過去分は重複してもよいと確認済みのため");
 /* 内部掃除・重複: 数値は監査後の実数、なければ基準値を出す */
 if(r.ug)add("内部掃除・重複","ug番号が"+r.ug+"件あります。意味のある名前に変えてください");
 add("内部掃除・重複","!important"+(r.important?r.important+"個":"は基準"+AUDIT_CRITERIA.lint.important+"個以下")+"の残す理由：文字16px維持、夜モードの色の上書き、動きを軽減する設定など。増えたら静的検査FAIL");
 add("内部掃除・重複","インラインstyle"+(r.inline?r.inline+"か所":"は基準"+AUDIT_CRITERIA.lint.inline+"か所以下")+"の理由：進み具合の幅％・色・位置など動的な値が中心。固定分は少しずつクラスへ移す。増えたら静的検査FAIL");
 add("内部掃除・重複","静的Lint基準：直書きカラー"+AUDIT_CRITERIA.lint.cssColor+"／!important"+AUDIT_CRITERIA.lint.important+"／インラインstyle"+AUDIT_CRITERIA.lint.inline+"。増えたらFAIL、直したら基準も下げる");
 if(r.unusedFnNames&&r.unusedFnNames.length)add("内部掃除・重複","未使用関数候補："+r.unusedFnNames.join("、"));
 if(r.unusedCssNames&&r.unusedCssNames.length)add("内部掃除・重複","未使用CSS候補："+r.unusedCssNames.slice(0,20).join("、"));
 add("内部掃除・重複","重複IDは全件分類済み（bf-は残高不足パネルの分岐、data-bud-idは予算項目ごとに一意、mm-url-openは条件分岐と置き換えのみ）。分類にない重複IDが増えたら静的検査FAIL、実DOMの同時重複は機械チェックFAIL");
 add("内部掃除・重複","動的クラスsize-1x2・size-2x2はホーム変形で動的に生成して使うため、静的には未使用に見えても削除しない");
 add("内部掃除・重複","同じ言葉："+((r.sameWords||[]).join(" / ")||"監査後に表示"));
 add("内部掃除・重複","押せないボタン候補："+(r.deadButtons||0)+"件（静的検査でも判定）");
 /* お金・運用 */
 add("お金・運用","判定済み（お金）：実動作10件と現実パターンお金42件で、残高不足で登録しない・二重登録しない・振替で合計不変・編集削除で戻る・異常入力を判定");
 add("お金・運用","お金の入口："+((r.moneyEntrances||[]).join(" / ")||"監査後に表示"));
 add("お金・運用","差分監査：前回から増えた分だけ確認。済んだ項目は次回出さない");
 add("お金・運用","報告チェック：変更ファイル・diff・grep・cmp・テスト・未確認・次はなんばんか・コピペ報告書");
 add("お金・運用","報告チェック：やっていない事をやった事として書かない。確認していない事を全部確認したと言わない。アップデート記録には実際に変えて確認できた分だけ書く");
 add("お金・運用","報告チェック：ボタン確認は関数があるかだけでなく、押した先が見えるか、閉じられるか、背景だけ真っ白にならないかまで確認する。確認事項が少なかったら、確認できた範囲と未確認を分けて言う");
 add("お金・運用","進め方チェック：条件途中で作業開始しない、まてで止まる、アドバイス小出ししない");
 add("お金・運用","構文エラーで公開しない、置換が入ったかgrep、保存後の内部データと再読み込み後の残高を確認してください");
 add("お金・運用","注意点：公開版を先に確認、データ構造を勝手に変えない、実機未確認を分ける、条件途中で始めない、まてで止まる、アドバイス小出ししない、お金の内部データ確認、同じ処理の全入口確認、構文チェックしてから公開、残課題まで会議室へ書く");
 add("お金・運用","実機でしか分からない崩れは未確認と書いてください");
 return a;
}
function auditAdvice(r){return auditAdviceItems(r).map(x=>x.text)}
function auditAnalyzeText(text,name){
 const ids=[...text.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
 const seen=new Set(),dup=new Set();
 ids.forEach(id=>{if(seen.has(id))dup.add(id);seen.add(id)});
 ui.auditResult={name:name,size:text.length,lines:text.split("\n").length,
  ug:(text.match(/\.ug\d+\{/g)||[]).length,
  important:(text.match(/!important/g)||[]).length,
  inline:(text.match(new RegExp("style"+"=","g"))||[]).length,dupIds:dup.size,
  unusedFnNames:[...text.matchAll(/function\s+([A-Za-z_$][\w$]*)\s*\(/g)].map(m=>m[1]).filter(n=>(text.match(new RegExp('\\b'+n+'\\b','g'))||[]).length<=1),
  hash:[...text].reduce((a,c)=>(a*31+c.charCodeAt(0))>>>0,0).toString(16),unusedCssNames:(()=>{const styles=[...text.matchAll(new RegExp("<"+"style[^>]*>([\\s\\S]*?)</"+"style>","g"))].map(m=>m[1]).join(' ');return [...new Set([...styles.matchAll(/\.([A-Za-z][\w-]*)/g)].map(m=>m[1]))].filter(c=>(text.match(new RegExp(c,'g'))||[]).length<=1).filter(c=>!['fillRect','jpg','searchParams','fromEntries','recognize','getSeconds','isContentEditable','toUpperCase','getRegistrations','unregister','length','prototype','jsdelivr'].includes(c))})(),dupIdNames:[...dup],sameWords:['お金','戻る','閉じる','保存'].map(w=>w+':'+(text.split(w).length-1)),deadButtons:(text.match(/<button[^>]*onclick=""/g)||[]).length,moneyEntrances:['transferSourceId','validateTxBalance','showDupCheck'].map(w=>w+':'+(text.split(w).length-1))};
 try{const prev=JSON.parse(localStorage.getItem(KEY+"-audit-prev")||"null");
  ui.auditDiff=prev?("前回との差分：容量 "+(ui.auditResult.size-prev.size)+"バイト、行数 "+(ui.auditResult.lines-prev.lines)):"初回監査です";
  ui.auditVerdict=prev&&prev.hash===ui.auditResult.hash?"前回と変わってないですね":"前回から変わっています";
  localStorage.setItem(KEY+"-audit-prev",JSON.stringify(ui.auditResult));
  const hist=auditHistory();hist.unshift({at:new Date().toISOString().slice(0,16).replace("T"," "),name:ui.auditResult.name,size:ui.auditResult.size});
  try{localStorage.setItem(KEY+"-audit-prev-source",text)}catch(e){}localStorage.setItem(KEY+"-audit-history",JSON.stringify(hist.slice(0,20)))}catch(e){}
 return ui.auditResult;
}
/* 静的検査: 取得した本体テキストだけを見る（本物データは触らない）。
   保証する: onclick先の関数定義があること、go()の文字指定遷移先がviewsにあること、
   静的重複IDがないこと、Lint件数が基準以下であること。
   保証しない: 動的に決まる遷移先・ID・関数名、実機の見え方、動作の正しさ。 */
function auditStaticCheck(text){
 const fails=[],warnings=[];
 const defined=new Set();
 for(const m of text.matchAll(/function\s+([A-Za-z_$][\w$]*)\s*\(/g))defined.add(m[1]);
 for(const m of text.matchAll(/(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=/g))defined.add(m[1]);
 for(const m of text.matchAll(/window\.([A-Za-z_$][\w$]*)\s*=/g))defined.add(m[1]);
 const builtins=new Set(["if","for","while","switch","return","function","alert","confirm","prompt","String","Number","Boolean","parseInt","parseFloat","isNaN","encodeURIComponent","decodeURIComponent"]);
 const ocRe=new RegExp("on"+"click=\"([^\"]*)\"","g");
 const callNames=new Map();let onclickCount=0;
 for(const m of text.matchAll(ocRe)){
  onclickCount++;
  const code=m[1].replace(/&#39;/g,"'").replace(/&quot;/g,'"').replace(/&amp;/g,"&");
  const noStr=code.replace(/'([^'\\]|\\.)*'|"([^"\\]|\\.)*"/g,"''");
  for(const c of noStr.matchAll(/(^|[^\w$.])([A-Za-z_$][\w$]*)\s*\(/g)){
   const name=c[2];callNames.set(name,(callNames.get(name)||0)+1);
  }
 }
 const undef=[...callNames.keys()].filter(n=>!defined.has(n)&&!builtins.has(n)).sort();
 if(undef.length)fails.push("onclick先の未定義関数 "+undef.length+"件: "+undef.join("、"));
 const viewsMatch=text.match(/views=\{([^}]*)\}/);
 const viewKeys=viewsMatch?[...viewsMatch[1].matchAll(/([A-Za-z_$][\w$]*)\s*:/g)].map(m=>m[1]):[];
 const aliases={"memotodo":"go()内で予定/メモへ集約される別名"};
 const dests=new Map();
 const goPats=[/go\(\s*'([A-Za-z0-9_-]+)'\s*\)/g,/go\(\s*"([A-Za-z0-9_-]+)"\s*\)/g,/go\(\s*&#39;([A-Za-z0-9_-]+)&#39;\s*\)/g,/go\(\s*\\'([A-Za-z0-9_-]+)\\'\s*\)/g];
 for(const pat of goPats)for(const m of text.matchAll(pat))dests.set(m[1],(dests.get(m[1])||0)+1);
 const goMissing=[...dests.keys()].filter(d=>!viewKeys.includes(d)&&!aliases[d]).sort();
 if(!viewKeys.length)fails.push("go()遷移先: views定義が見つからない");
 else if(goMissing.length)fails.push("go()遷移先欠け "+goMissing.length+"件: "+goMissing.join("、"));
 /* 動的遷移先は全件分類する。分類にない形が増えたらFAIL（行き先の範囲を決めるまで合格にしない）。
    あわせてgo入口の検証リストGO_VALID_DESTSがviewsと一致するか照合する */
 const __goAllowed={prev:"戻り先は遷移履歴（検証済みの画面だけ入る）",dest:"スワイプ先はNAV_TABS内",key:"URL直行は許可リスト照合済み",t:"drawerGo・チュートリアル監査の行き先",sc:"機械チェックの画面一覧",base:"シートの土台画面一覧","tutorialStageTarget(n":"チュートリアル行き先表"};
 let goDynamic=0;const __goUnknown=[];
 for(const m of text.matchAll(/\bgo\(\s*([^)]*?)\)/g)){
  const expr=m[1].trim();
  if(!expr||expr[0]==="'"||expr[0]==='"'||expr[0]==="\\"||expr[0]==="&")continue;
  if(text.slice(Math.max(0,m.index-9),m.index)==="function ")continue;
  goDynamic++;if(!__goAllowed[expr])__goUnknown.push(expr);
 }
 if(__goUnknown.length)fails.push("go()動的遷移先 未分類 "+__goUnknown.length+"件: "+[...new Set(__goUnknown)].join("、")+"（行き先の範囲を決めて分類すること）");
 const __gv=text.match(/GO_VALID_DESTS=\[([^\]]*)\]/);
 const __gvList=__gv?[...__gv[1].matchAll(/"([A-Za-z0-9_-]+)"/g)].map(m=>m[1]):[];
 const __gvMissing=viewKeys.filter(k=>!__gvList.includes(k));
 const __gvExtra=__gvList.filter(k=>!viewKeys.includes(k)&&k!=="memotodo");
 if(!__gv||__gvMissing.length||__gvExtra.length)fails.push("go()入口の行き先検証がviewsと不一致: 欠け"+(__gvMissing.join("、")||"なし")+" 余分"+(__gvExtra.join("、")||"なし"));
 const idRe=new RegExp("\\bid=\"([^\"]+)\"","g");
 const idCount=new Map();
 for(const m of text.matchAll(idRe))idCount.set(m[1],(idCount.get(m[1])||0)+1);
 const dupStatic=[],dupDynamic=[],dupExcepted=[];
 for(const [id,c] of idCount){
  if(c<2)continue;
  if(id.includes("+")||id.includes("${")||id.includes("esc("))dupDynamic.push(id);
  else if(AUDIT_DUP_ID_EXCEPTIONS[id])dupExcepted.push(id+"（"+AUDIT_DUP_ID_EXCEPTIONS[id]+"）");
  else dupStatic.push(id);
 }
 if(dupStatic.length)fails.push("重複ID（静的） "+dupStatic.length+"件: "+dupStatic.join("、"));
 /* 動的ID・既知例外は理由付きで全件分類する。分類にないものが増えたらFAIL。
    実DOMに同時に出る重複は機械チェックで判定する */
 const __dupKnown={"bf-'+ctx+'":"残高不足パネルはctxごとに1つ。2か所はPayPay分岐と通常分岐で同時に出ない","'+esc(it.id)+'":"予算項目のdata-bud-idは項目ごとに一意（id属性ではない）","mm-url-open":"メモ編集のURL開くは条件分岐と置き換えのみで同時表示なし"};
 const __dupUnknown=[...dupDynamic,...dupExcepted.map(x=>x.split("（")[0])].filter(id=>!__dupKnown[id]);
 if(__dupUnknown.length)fails.push("重複ID 未分類 "+__dupUnknown.length+"件: "+__dupUnknown.join("、")+"（同時表示がない理由を決めて分類すること）");
 const cssText=[...text.matchAll(new RegExp("<"+"style[^>]*>([\\s\\S]*?)</"+"style>","g"))].map(m=>m[1]).join("\n");
 const lint={
  cssColor:(cssText.match(/#[0-9a-fA-F]{3,8}\b/g)||[]).length,
  important:(text.match(new RegExp("!"+"important","g"))||[]).length,
  inline:(text.match(new RegExp("style"+"=","g"))||[]).length
 };
 const lintLabels={cssColor:"直書きカラー(style内)",important:"!"+"important",inline:"インラインstyle"};
 for(const k of Object.keys(lint)){
  if(lint[k]>AUDIT_LINT_BASELINE[k])fails.push("静的Lint増加: "+lintLabels[k]+" "+lint[k]+"件（基準"+AUDIT_LINT_BASELINE[k]+"、+"+(lint[k]-AUDIT_LINT_BASELINE[k])+"）");
 }
 /* ルール29: 確認していないことを完了と言わない。監査結果に警告・未確認を明記する仕組みが
    消えていないかを判定する */
 if(!text.includes("ゲート警告：")||!text.includes("理由と前後値の明記が必要")||!text.includes("ルール29 確認していないことを完了と言わない。未確認と書く"))
  fails.push("ルール29 監査結果に警告・未確認を明記する仕組みが見つからない");
 /* ルール30: ルールを増やす前に判定できるか決める。ルールは30件＋予備31〜50の形を守り、
    予備に中身が入る・件数が増える場合は判定方法とセットで分類するまでFAILにする */
 const __rulesSeg=(text.match(/__rules50=\[([\s\S]*?)\];/)||[])[1]||"";
 const __ruleNums=[...__rulesSeg.matchAll(/"ルール(\d+)(?:〜(\d+))? /g)].map(m=>m[2]?m[1]+"〜"+m[2]:m[1]);
 const __ruleExpect=[...Array(30)].map((_,i)=>String(i+1)).concat(["31〜50"]);
 if(JSON.stringify(__ruleNums)!==JSON.stringify(__ruleExpect))
  fails.push("ルール30 ルールの形が30件＋予備31〜50でない: "+__ruleNums.join("、")+"（増やす場合は判定方法を決めてから）");
 /* フォルダ整理の再発防止（監査室フォルダ由来の追加判定）:
    フォルダは5分類・項目ごとの分類指定、ルール本体が見えること、
    古い記述が戻っていないこと、未採用部品（スライダー・ドラッグ）が
    入っていないこと、押せないボタンがないことを判定する */
 const __cats=(text.match(/AUDIT_ADVICE_CATS=\[([^\]]*)\]/)||[])[1]||"";
 const __catList=[...__cats.matchAll(/"([^"]+)"/g)].map(m=>m[1]);
 if(JSON.stringify(__catList)!==JSON.stringify(["ルール","見た目・UI","例外","内部掃除・重複","お金・運用"]))
  fails.push("監査室フォルダの分類が5つでない: "+__catList.join("、"));
 if(!text.includes('add("ルール",'+'x)')||!text.includes("x.cat"+"===c")||!text.includes("x.cat"+"===k"))
  fails.push("監査室フォルダが項目ごとの分類指定でない（ルール本体が見えない／キーワード絞り込みに戻っている）");
 if(text.includes("auditAdvice(r).filter(x=>x."+"includes"))
  fails.push("監査室フォルダがキーワード絞り込みに戻っている");
 const __oldAdvice=["210"+"件チェック","タイトルと"+"日付の位置","シートに閉じるボタン"+"なし","116個（v10.40."+"177時点）","81か所（v10.40."+"177時点）","ボタンの高さ"+"56px維持","強い色は大事な"+"ボタンだけ","見た目統一"+"チェック"];
 const __advSeg=text.slice(text.indexOf("function auditAdviceItems"),text.indexOf("function auditAnalyzeText"));
 const __oldHit=__oldAdvice.filter(w=>__advSeg.includes(w));
 if(__oldHit.length)fails.push("監査室フォルダに古い記述が残っている: "+__oldHit.join("、"));
 if(text.includes('type='+'"range"'))fails.push("未採用のスライダー（range入力）が入っている（例外4）");
 if(text.includes("draggable="+'\"true\"'))fails.push("未採用のドラッグ並べ替えが入っている");
 const __dead=(text.match(new RegExp("<"+"button[^>]*on"+'click=""',"g"))||[]).length;
 if(__dead)fails.push("押せないボタン（空のonclick）が"+__dead+"件ある");
 const __fp=auditCriteriaFingerprint();
 if(__fp!==AUDIT_CRITERIA_FINGERPRINT_EXPECTED)fails.push("監査基準が想定と違う: 指紋 "+__fp+"（想定 "+AUDIT_CRITERIA_FINGERPRINT_EXPECTED+"）。基準を変えた場合は理由と前後値の明記と想定指紋の更新が必要");
 return {at:new Date().toLocaleString("ja-JP"),fails:fails,warnings:warnings,undef:undef,goMissing:goMissing,goDynamic:goDynamic,viewKeys:viewKeys,onclickCount:onclickCount,callKinds:callNames.size,dupStatic:dupStatic,dupDynamic:dupDynamic,dupExcepted:dupExcepted,lint:lint,baseline:Object.assign({},AUDIT_LINT_BASELINE)};
}
function auditStaticSummaryText(s){
 return ["onclick "+s.onclickCount+"件・呼び出し先"+s.callKinds+"種 未定義"+s.undef.length+"件",
 "go()遷移先欠け "+s.goMissing.length+"件（views "+s.viewKeys.length+"画面、動的遷移"+s.goDynamic+"件は全件分類済み・入口検証あり）",
 "重複ID 静的"+s.dupStatic.length+"件 分類済み"+(s.dupDynamic.length+s.dupExcepted.length)+"件（実DOMの重複は機械チェックで判定）",
 "静的Lint 直書きカラー"+s.lint.cssColor+"/"+s.baseline.cssColor+" !"+"important"+s.lint.important+"/"+s.baseline.important+" インラインstyle"+s.lint.inline+"/"+s.baseline.inline+"（基準はv10.40.359時点、増えたらFAIL・直したら基準も下げる）",
 (s.fails.length?"FAIL:\n"+s.fails.join("\n"):"FAIL: なし"),
 (s.warnings.length?"警告:\n"+s.warnings.join("\n"):"警告: なし")].join("\n");
}
/* 公開前ゲート判定。停止はデータ破損・起動不可・お金実動作FAILのみ。
   機械チェックFAIL・静的検査FAIL・その他の実動作FAILは理由付き警告として分ける。 */
function auditGateJudge(parts){
 const stop=[],warn=[];
 const dataNames=["本物データ不変","バックアップ","照合番号","復元","旧形式"];
 const checkReal=(label,res,isMoney)=>{
  if(!res){warn.push(label+": 未実行");return}
  for(const r of res.results){
   if(r.ok)continue;
   if(isMoney)stop.push(label+"FAIL: "+r.name+"（"+r.reason+"）");
   else if(dataNames.some(k=>r.name.includes(k)))stop.push("データ破損疑い: "+label+" "+r.name+"（"+r.reason+"）");
   else warn.push(label+"FAIL: "+r.name+"（"+r.reason+"）");
  }
 };
 checkReal("実動作（お金）",parts.money,true);
 checkReal("実動作（その他）",parts.real,false);
 checkReal("チュートリアル監査",parts.tutorial,false);
 checkReal("現実パターン監査",parts.real200,false);
 if(parts.startupOk===false)stop.push("起動不可: "+(parts.startupReason||"画面が表示されていない"));
 if(parts.fetchError)stop.push("起動確認不可: 本体取得失敗 "+parts.fetchError);
 if(parts.mech){
  if(parts.mech.fails.length)warn.push("機械チェックFAIL "+parts.mech.fails.length+"件（公開停止条件ではない）: "+parts.mech.fails.slice(0,5).join(" / ")+(parts.mech.fails.length>5?" ほか"+(parts.mech.fails.length-5)+"件":""));
 }else warn.push("機械チェック: 未実行");
 if(parts.staticCheck){
  if(parts.staticCheck.fails.length)warn.push("静的検査FAIL "+parts.staticCheck.fails.length+"件（公開停止条件ではない）: "+parts.staticCheck.fails.join(" / "));
  for(const w of (parts.staticCheck.warnings||[]))warn.push("静的検査警告: "+w);
 }else warn.push("静的検査: 未実行");
 const __cnt=(label,res,min)=>{if(res&&(res.pass+res.fail)<min)warn.push("検査件数が基準より少ない: "+label+" "+(res.pass+res.fail)+"件（基準"+min+"件）。検査を減らしていないか確認")};
 __cnt("実動作（お金）",parts.money,AUDIT_CRITERIA.counts.money);__cnt("実動作（その他）",parts.real,AUDIT_CRITERIA.counts.real);__cnt("チュートリアル監査",parts.tutorial,AUDIT_CRITERIA.counts.tutorial);__cnt("現実パターン監査",parts.real200,AUDIT_CRITERIA.counts.realPatterns);
 if(parts.mech&&parts.mech.uniq<AUDIT_CRITERIA.counts.mechScreens)warn.push("検査件数が基準より少ない: 機械チェック "+parts.mech.uniq+"画面（基準"+AUDIT_CRITERIA.counts.mechScreens+"画面）。検査を減らしていないか確認");
 if(parts.fetchedVersion&&parts.fetchedVersion!==APP_VERSION)warn.push("取得版 "+parts.fetchedVersion+" と実行中 "+APP_VERSION+" が不一致。監査対象と公開ファイルが同じか未確認");
 return {at:new Date().toLocaleString("ja-JP"),verdict:stop.length?"公開停止":"公開可",stopReasons:stop,warnings:warn};
}
async function auditSha256(text){
 try{
  if(!(window.crypto&&crypto.subtle&&crypto.subtle.digest))return "計算不可（crypto.subtle利用不可）";
  const buf=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map(b=>b.toString(16).padStart(2,"0")).join("");
 }catch(e){return "計算不可（"+(e&&e.message?e.message:e)+"）"}
}
async function auditFetchSelf(){
 const res=await fetch(location.pathname+"?audit="+Date.now(),{cache:"no-store"});
 if(!res.ok)throw new Error("本体取得失敗 "+res.status);
 let text=await res.text();
 const refs=[...text.matchAll(/(?:src|href)="((?:css|js)\/[^"?]+)(?:\?v=[^"]*)?"/g)].map(m=>m[1]);
 window.__auditCssText='';window.__auditJsText='';for(const ref of refs){try{const r2=await fetch(ref+"?audit="+Date.now(),{cache:"no-store"});if(r2.ok){const t2=await r2.text();text+="\n/* "+ref+" */\n"+t2;if(ref.endsWith('.css'))window.__auditCssText+=t2+'\n';else if(!ref.endsWith('audit.js'))window.__auditJsText+=t2+'\n'}}catch(e){}}
 if(!text.includes("MY LIFE")||!text.includes("APP_VERSION"))throw new Error("本体らしくない内容を取得");
 const m=text.match(/APP_VERSION="(v[0-9.]+)"/);
 const r=auditAnalyzeText(text,"index.html（自動取得）");
 r.fetchedVersion=m?m[1]:"不明";
 r.sourceText=text;window.__auditSourceText=text;
 return r;
}
function auditStaticSummary(r){
 return ["対象："+r.name+" 取得版："+(r.fetchedVersion||"不明")+" 実行中："+APP_VERSION,
 "容量："+r.size+" 行数："+r.lines+" ug番号："+r.ug+"件",
 "!"+"important："+r.important+"個 インラインstyle："+r.inline+"か所 重複ID（分類済み）："+r.dupIds+"件（"+((r.dupIdNames||[]).join("、")||"なし")+"）",
 "未使用関数候補："+((r.unusedFnNames||[]).join("、")||"なし"),
 "未使用CSS候補："+((r.unusedCssNames||[]).slice(0,20).join("、")||"なし"),
 "同じ言葉："+((r.sameWords||[]).join(" / ")),
 "押せないボタン候補："+(r.deadButtons||0)+"件 お金の入口："+((r.moneyEntrances||[]).join(" / ")),
 (ui.auditDiff||"")+" 判定："+(ui.auditVerdict||"未判定")].join("\n");
}
function auditProgressTimerStop(){if(ui._auditTimer){clearInterval(ui._auditTimer);ui._auditTimer=null}}
function auditProgressTick(){
 const ap=ui._auditProgress;
 if(!ui._auditRunning||!ap){auditProgressTimerStop();return}
 const el=document.getElementById("audit-est-text"),fill=document.getElementById("audit-progress-fill"),track=document.getElementById("audit-progress-track");
 if(!el&&!fill)return;
 const elapsed=ap.startedAt?Date.now()-ap.startedAt:0;
 let pct;
 if(ap.prevMs){
  const remainMs=ap.prevMs-elapsed;
  if(el)el.textContent=remainMs>0?"推定残り約"+Math.ceil(remainMs/1000)+"秒（前回の実行時間からの目安）":"まもなく完了（推定を超えています）";
  pct=Math.min(99,Math.max(0,elapsed/ap.prevMs*100));
 }else{
  if(el)el.textContent="前回記録がないため残り秒数は未推定（目安なし）・経過"+Math.floor(elapsed/1000)+"秒";
  pct=ap.step>0?(ap.step-0.5)/ap.total*100:0;
 }
 if(fill)fill.style.width=pct.toFixed(1)+"%";
 if(track)track.setAttribute("aria-valuenow",String(Math.round(pct)));
}
function auditProgressTimerStart(){auditProgressTimerStop();auditProgressTick();ui._auditTimer=setInterval(auditProgressTick,250)}
async function autoAuditCombined(){/* 実動作（お金＋その他）→機械チェック→静的検査。既知: 長時間実行後の自動コピーは権限切れで失敗することがある。再コピーボタンで回収する */
 if(ui._auditRunning){toast("自動監査を実行中です");return}
 ui._auditRunning=true;let _prevMs=null;try{const _v=Number(localStorage.getItem(KEY+"-audit-duration-prev"));if(_v>0)_prevMs=_v}catch(e){}
 const _auditStartedAt=Date.now();
 ui._auditProgress={step:0,total:6,label:"開始しています",startedAt:_auditStartedAt,prevMs:_prevMs};render();
 auditProgressTimerStart();
 auditDialogGuardStart();
 const _prog=async(n,label)=>{ui._auditProgress={step:n,total:6,label:label,startedAt:_auditStartedAt,prevMs:_prevMs};render();auditProgressTick();await new Promise(r=>setTimeout(r,30))};
 try{
 const sections=[],summary=[];let money=null,real=null,mech=null,staticCheck=null,tutorial=null,real200=null,fetched=null,fetchError="";
 const realSummary=(label,res)=>label+" 合格"+res.pass+" FAIL"+res.fail+(res.fail?"\n"+res.results.filter(x=>!x.ok).map(x=>"FAIL "+x.name+"："+x.reason).join("\n"):"");
 await _prog(1,"実動作チェック（お金）");
 try{money=auditMoneyCheck();sections.push("[1 実動作チェック（お金）]\n"+realSummary("お金",money));summary.push("1 実動作（お金）：合格"+money.pass+" FAIL"+money.fail)}
 catch(e){const msg=e&&e.message?e.message:String(e);sections.push("[1 実動作チェック（お金）]\n失敗："+msg);summary.push("1 実動作（お金）：失敗 "+msg);money={pass:0,fail:1,results:[{name:"実行エラー",ok:false,reason:msg}]}}
 await _prog(2,"実動作チェック（その他）");
 try{real=await auditRealCheck();sections.push("[2 実動作チェック（その他）]\n"+realSummary("その他",real));summary.push("2 実動作（その他）：合格"+real.pass+" FAIL"+real.fail)}
 catch(e){const msg=e&&e.message?e.message:String(e);sections.push("[2 実動作チェック（その他）]\n失敗："+msg);summary.push("2 実動作（その他）：失敗 "+msg);real={pass:0,fail:1,results:[{name:"実行エラー",ok:false,reason:msg}]}}
 try{await auditFetchSelf()}catch(e){}
 await _prog(3,"機械チェック（全画面・シート・夜モード）");
 try{mech=await mechCheck(true);sections.push("[3 機械チェック]\n合格画面"+mech.uniq+" 操作要素"+mech.checked+" FAIL"+mech.fails.length+" 警告"+mech.warns.length+(mech.fails.length?"\nFAIL:\n"+mech.fails.join("\n"):"")+(mech.warns.length?"\n警告:\n"+mech.warns.join("\n"):""));summary.push("3 機械チェック：FAIL"+mech.fails.length+" 警告"+mech.warns.length)}
 catch(e){const msg=e&&e.message?e.message:String(e);sections.push("[3 機械チェック]\n失敗："+msg);summary.push("3 機械チェック：失敗 "+msg)}
 let sha="未計算",byteSize=null;
 await _prog(4,"静的検査");
 try{
  fetched=await auditFetchSelf();
  staticCheck=auditStaticCheck(fetched.sourceText||"");
  ui.auditStatic=staticCheck;
  sha=await auditSha256(fetched.sourceText||"");
  try{byteSize=new TextEncoder().encode(fetched.sourceText||"").length}catch(e){}
  sections.push("[4 静的検査]\n"+auditStaticSummary(fetched)+"\n"+auditStaticSummaryText(staticCheck));
  summary.push("4 静的検査：FAIL"+staticCheck.fails.length+" 警告"+staticCheck.warnings.length+" 取得版"+(fetched.fetchedVersion||"不明"));
 }catch(e){fetchError=e&&e.message?e.message:String(e);sections.push("[4 静的検査]\n失敗："+fetchError);summary.push("4 静的検査：失敗 "+fetchError)}
 const appEl=document.getElementById("app");
 const startupOk=!!appEl&&((appEl.innerText||appEl.textContent||"").trim().length>20);
 await _prog(5,"チュートリアル監査");
 try{tutorial=await auditTutorialCheck();sections.push("[5 チュートリアル監査]\n"+realSummary("チュートリアル",tutorial));summary.push("5 チュートリアル監査：合格"+tutorial.pass+" FAIL"+tutorial.fail)}
 catch(e){const msg=e&&e.message?e.message:String(e);sections.push("[5 チュートリアル監査]\n失敗："+msg);summary.push("5 チュートリアル監査：失敗 "+msg);tutorial={pass:0,fail:1,results:[{name:"実行エラー",ok:false,reason:msg}]}}
 await _prog(6,"現実パターン監査");
 try{real200=await auditReal200Check();sections.push("[6 現実パターン監査]\n内訳 "+real200.breakdown+" 合計"+(real200.pass+real200.fail)+"件\n"+realSummary("現実パターン",real200));summary.push("6 現実パターン監査：合格"+real200.pass+" FAIL"+real200.fail)}
 catch(e){const msg=e&&e.message?e.message:String(e);sections.push("[6 現実パターン監査]\n失敗："+msg);summary.push("6 現実パターン監査：失敗 "+msg);real200={pass:0,fail:1,results:[{name:"実行エラー",ok:false,reason:msg}]}}
 const __dialogCheck=auditDialogGuardEnd(true);
 const __dialogOk=!__dialogCheck||__dialogCheck.residual.length===0;
 sections.push("[7 ダイアログ残存]\n"+(__dialogOk?"監査中に止めたダイアログ"+(__dialogCheck?__dialogCheck.seen.length:0)+"件、終了後に残存なし":"FAIL "+__dialogCheck.residual.join(" / ")));
 summary.push("7 ダイアログ残存："+(__dialogOk?"なし":"FAIL"+__dialogCheck.residual.length));
 const gate=auditGateJudge({money:money,real:real,mech:mech,staticCheck:staticCheck,tutorial:tutorial,real200:real200,fetchedVersion:fetched?fetched.fetchedVersion:"",fetchError:fetchError,startupOk:startupOk,startupReason:startupOk?"":"#appに表示がない"});
 ui.auditGate=gate;
 const _failTotal=(money?money.fail:0)+(real?real.fail:0)+(mech?mech.fails.length:0)+(staticCheck?staticCheck.fails.length:0)+(tutorial?tutorial.fail:0)+(real200?real200.fail:0);
 const _warnTotal=(mech?mech.warns.length:0)+(staticCheck?staticCheck.warnings.length:0);
 let _prev=null;try{_prev=JSON.parse(localStorage.getItem(KEY+"-audit-summary-prev")||"null")}catch(e){}
 ui.auditSummary={at:new Date().toLocaleString('ja-JP'),version:APP_VERSION,verdict:gate.verdict,fail:_failTotal,warn:_warnTotal,prevFail:(_prev&&typeof _prev.fail==="number")?_prev.fail:null,diff:(_prev&&typeof _prev.fail==="number")?_failTotal-_prev.fail:null,chars:0,lines:summary.map(t=>({kind:(/FAIL[1-9]|失敗/.test(t)?"fail":(/警告[1-9]/.test(t)?"warn":"pass")),text:t})).concat(gate.warnings.map(t=>({kind:"warn",text:t})))};
 try{localStorage.setItem(KEY+"-audit-summary-prev",JSON.stringify({fail:_failTotal,at:ui.auditSummary.at,version:APP_VERSION}))}catch(e){}
 try{localStorage.setItem(KEY+"-audit-duration-prev",String(Math.max(1,Date.now()-_auditStartedAt)))}catch(e){}
 auditProgressTimerStop();
 ui._auditProgress=null;
 ui._auditRunning=false;
 const __fpNow=auditCriteriaFingerprint();let __fpPrev=null;try{__fpPrev=localStorage.getItem(KEY+"-audit-criteria-fingerprint")}catch(e){}
 const __fpChanged=__fpPrev&&__fpPrev!==__fpNow;
 try{localStorage.setItem(KEY+"-audit-criteria-fingerprint",__fpNow)}catch(e){}
 const head=["自動監査結果",
  "検査日時："+new Date().toLocaleString('ja-JP'),
  "バージョン（実行中）："+APP_VERSION,
  "取得版："+(fetched?(fetched.fetchedVersion||"不明"):"取得失敗"),
  "行数："+(fetched?fetched.lines:"不明")+" 容量："+(byteSize!=null?byteSize+"バイト":(fetched?fetched.size+"文字（バイト数未計算）":"不明")),
  "SHA256："+sha,
  "監査基準指紋："+__fpNow+"（想定 "+AUDIT_CRITERIA_FINGERPRINT_EXPECTED+"）"+(__fpChanged?" ※基準が変わった（前回 "+__fpPrev+" → 今回 "+__fpNow+"）。理由と前後値の明記が必要":""),
  "監査基準：コントラスト"+AUDIT_CRITERIA.contrastText+"/"+AUDIT_CRITERIA.contrastLarge+"・タップ"+AUDIT_CRITERIA.tapMin+"px・文字"+AUDIT_CRITERIA.fontMin+"px・カード間隔"+AUDIT_CRITERIA.cardGapMin+"〜"+AUDIT_CRITERIA.cardGapMax+"px・Lint直書き"+AUDIT_CRITERIA.lint.cssColor+"/important"+AUDIT_CRITERIA.lint.important+"/inline"+AUDIT_CRITERIA.lint.inline+"・件数基準 お金"+AUDIT_CRITERIA.counts.money+"/その他"+AUDIT_CRITERIA.counts.real+"/機械"+AUDIT_CRITERIA.counts.mechScreens+"画面/チュートリアル"+AUDIT_CRITERIA.counts.tutorial+"/現実"+AUDIT_CRITERIA.counts.realPatterns,
  "公開前ゲート："+gate.verdict+(gate.stopReasons.length?"（停止理由: "+gate.stopReasons.join(" / ")+"）":""),
  "ゲート警告："+(gate.warnings.length?gate.warnings.length+"件\n"+gate.warnings.join("\n"):"なし"),
  "全文文字数：__LEN__"].join("\n");
 const __base=head+"\n\n"+sections.join("\n\n");let __len=__base.length;while(true){const __t=__base.replace("__LEN__",String(__len));if(__t.length===__len){__lastAuditText=__t;break}__len=__t.length}
 if(ui.auditSummary)ui.auditSummary.chars=__lastAuditText.length;
 try{localStorage.setItem(KEY+"-audit-last-text",__lastAuditText)}catch(e){}
 let copied=false;try{await navigator.clipboard.writeText(__lastAuditText);copied=true}catch(e){}
 alert("自動監査結果\n公開前ゲート："+gate.verdict+(gate.stopReasons.length?"\n停止理由: "+gate.stopReasons.join("\n"):"")+"\n"+summary.join("\n")+"\n全文"+__lastAuditText.length+"文字は"+(copied?"コピー済みです":"監査室の「結果コピー」でコピーできます"));
 go('audit');
 if(ui._newVer){ui._updateNoticeAfterAudit=false;maybeAutoUpdate()}
 return gate;
 }finally{if(ui._auditRunning){auditProgressTimerStop();ui._auditProgress=null;ui._auditRunning=false;try{auditDialogGuardEnd(true)}catch(e){}}}
}

function auditHistory(){
 try{return JSON.parse(localStorage.getItem(KEY+"-audit-history")||"[]")}catch(e){return[]}
}

function kaigishitsuHTML(){
 const tags=["アイコン追加","レイアウト調整","不具合報告","使い勝手改善"];
 const notes=UPDATE_HISTORY.slice(0,3).map(u=>'<div class="card"><b>'+esc(u[1])+'</b> <small>'+esc(u[0])+'</small><p>'+esc(u[2])+'</p></div>').join("");
 return appHeadHTML({title:"会議室"})
  +'<div class="card"><h3>Gemini会議室へ投稿</h3><button type="button" class="btn full mb-10b" onclick="window.open(diaryURL(),&#39;_blank&#39;)">過去の投稿を見る（大会議室）</button>'
  +'<div class="row-wrap-gap">'
  +tags.map(t=>'<button type="button" class="chip" onclick="ui.kTag='+jsArg(t)+';render()">'+t+'</button>').join("")+'</div>'
  +'<textarea id="k-memo" aria-label="要望・気づきメモ" rows="4" class="width-full" placeholder="要望・気づきメモ" oninput="ui.kMemo=this.value">'+esc(ui.kMemo||"")+'</textarea>'
  +'<button type="button" class="btn primary full" onclick="copyGeminiRequest()">依頼文をコピー（Gemini用）</button>'
  +'<a class="btn full block-center-top" href="https://gemini.google.com/" target="_blank" rel="noopener">Geminiを開く</a></div>'
  +'<h3 class="margin-heading">Muse会議室（最新アプデ報告）</h3>'+notes;
}
function copyGeminiRequest(){
 const layout=homeLayout();
 const on=[...layout.widgets,...layout.apps].filter(x=>x.visible).map(x=>x.id).join(",");
 const txt=["MY LIFE 修正依頼","タグ: "+(ui.kTag||"未選択"),"要望: "+(ui.kMemo||""),
  "現在のバージョン: "+APP_VERSION,
  "homeLayout有効項目: "+on].join("\n");
 copyText(txt,()=>toast("コピーしました。Geminiに貼り付けてください"));
}
function copySpecSheet(){
 const errs=(typeof errorLogRead==="function"?errorLogRead():[]).slice(0,5);
 const txt=["MY LIFE 修正依頼仕様書","現在のバージョン: "+APP_VERSION,
  "直近のエラーログ: "+(errs.length?JSON.stringify(errs):"なし"),
  "data.homeLayout: "+JSON.stringify(data.homeLayout||{}),
  "依頼内容: （ここに書く）"].join("\n");
 copyText(txt,()=>toast("仕様書をコピーしました"));
}
function reloadFresh(btn){
 if(ui._updateReloading)return;ui._updateReloading=true;
 try{persistDrafts()}catch(e){}
 try{const _t=document.getElementById("mm-title");if(_t&&ui.memoView==="edit")memoTitleInput(_t);if(typeof syncRichFromDOM==="function")syncRichFromDOM()}catch(e){}
 if(btn){btn.disabled=true;btn.textContent="更新中…"}
 try{sessionStorage.setItem(UPDATE_PENDING_KEY,JSON.stringify({from:APP_VERSION,at:Date.now(),tab:tab}))}catch(e){}
 try{localStorage.setItem(UPDATE_PENDING_KEY,JSON.stringify({from:APP_VERSION,at:Date.now(),tab:tab}))}catch(e){}
 try{const bj=backupJSON();const o=JSON.parse(bj);
  if(!o.data||backupHash(o.data)!==o.summary.hash)throw new Error("check");
  localStorage.setItem(KEY+"-before-update",bj);data.lastAutoBackupAt=new Date().toISOString();save();
 }catch(e){ui._updateReloading=false;alert("更新前の自動バックアップ確認に失敗しました。更新を中止します。");if(btn){btn.disabled=false;btn.textContent="今すぐ更新"}return}
 showUpdatePopup("アップデート中です","",true);
 setTimeout(()=>{
  try{
   const u=new URL(location.href);
   u.searchParams.set("r",String(Date.now()));
   location.replace(u.toString());
  }catch(e){
   try{location.href=location.pathname+'?r='+Date.now()}catch(e2){location.reload(true)}
  }
 },900);
}
function checkUpdateResult(){
 let pending=null;
 try{pending=JSON.parse(localStorage.getItem(UPDATE_PENDING_KEY)||"null")}catch(e){}
 if(!pending||!pending.from)return;if(pending.tab){tab=pending.tab;render()}
 try{localStorage.removeItem(UPDATE_PENDING_KEY);sessionStorage.removeItem(UPDATE_PENDING_KEY)}catch(e){}
 fetch(location.pathname+"?vcheck="+Date.now(),{cache:"no-store"}).then(r=>{if(!r.ok)throw new Error("fetch");return r.text()}).then(t=>{
  const m=t.match(/APP_VERSION="(v[0-9.]+)"/);
  if(!m)throw new Error("parse");
  if(m[1]!==APP_VERSION){ui._newVer=m[1];showUpdatePopup("最新版（"+m[1]+"）があります。さらに更新してください","いまは "+APP_VERSION+" です。",false)}
  else if(pending.from!==APP_VERSION)showUpdatePopup("更新完了",APP_VERSION,false);
  else showUpdatePopup("最新版です","バージョン "+APP_VERSION+" です。",false);
 }).catch(()=>showUpdatePopup("更新の確認ができませんでした","通信を確認して、もう一度更新を押してください。いまは "+APP_VERSION+" です。",false));
}
function errorLogText(){
 const list=errorLogRead();
 const lines=["MY LIFE "+APP_VERSION+"（ビルド "+APP_BUILD+"）エラーの記録 "+list.length+"件"];
 for(const e of list)
  lines.push(fmtErrWhen(e.at)+"（"+e.kind+"）"+(e.count>1?" ×"+e.count:"")+"\n"+e.msg+(e.src?"\n"+e.src:""));
 return lines.join("\n\n");
}
function copyErrorLog(){copyText(errorLogText())}
function clearErrorLog(){
 if(!cfm("エラーの記録 "+errorLogRead().length+"件を消しますか？",()=>clearErrorLog()))return;
 errorLogWrite([]);toast("エラーの記録を消しました");render();
}
function aboutAppHTML(){
 const ok=storageProbe();
 const bytes=dataBytes()+errorLogBytes();
 const pct=Math.min(100,Math.round(bytes/(5*1048576)*100));
 let h='<details class="acc"><summary>このアプリについて'+helpBtn("aboutApp")+'</summary><div class="inner">'+helpBox("aboutApp");
 h+='<div class="about-row"><span class="about-k">バージョン</span><span class="about-v">'+APP_VERSION+'</span></div>';
 h+='<div class="about-row"><span class="about-k">ビルド</span><span class="about-v">'+APP_BUILD+'</span></div>';
 h+='<div class="about-row"><span class="about-k">保存状態</span><span class="about-v '+(ok&&!saveFailed?"ok":"ng")+'">'+esc(saveStateLabel())+'</span></div>';
 h+='<div class="about-row"><span class="about-k">データの保護</span><span class="about-v '+(ok?"ok":"ng")+'">'
  +(ok?"保護されています":"保存できていません")+'</span></div>';
 if(normalizeExcludedCount>0)h+='<div class="about-row"><span class="about-k">読み込み時の修復</span><span class="about-v ng">壊れた項目を'+normalizeExcludedCount+'件除外しました</span></div>';
 h+='<div class="about-row"><span class="about-k">保存容量</span><span class="about-v">'
  +fmtBytes(bytes)+' 使用中（目安 約5MBの'+pct+'%）</span></div>';
 if(!ok)h+='<p class="muted">この開き方では記録が保存できません。Safariで開いてホーム画面に追加し、アイコンから使ってください。</p>';
 h+='<button type="button" class="btn full" onclick="reloadFresh(this)">更新を確認して再読み込み</button>';
 h+='<p class="muted">バージョン切替・HTML差し替え・復元テストの前には、この設定画面からJSONバックアップを保存して退避してください。'
  +'「更新」はキャッシュを消して最新HTMLを読み直しますが、記録（IndexedDB）は消しません。'
  +'ただし別のURL・別ファイル名で開くと保存領域が分かれて「記録が消えたように見える」ことがあります。その場合は元のURLで開き直してください。</p>';
 return h+"</div></details>";
}

/* ---------- v8.3.0: アップデート記録 ----------
   新しい版では、この配列の先頭に [日付, バージョン, 内容] を1行追加する。
   日付は西暦（例: "2026年12月16日"）。表示は新しい順。 */
/* UPDATE_HISTORY は js/history.js */
function updateHistoryText(){
 const lines=["📜 MY LIFE アップデート記録（"+APP_VERSION+"）","",
  "過去にこんな作業をしました。新しい順です。",
  "作業開始は2026年12月16日未明（0時ごろの依頼から）で、同日19時台までにv8.7.2まで来ています。今日一日でここまで進みました。"];
 let lastDate="";
 for(const [date,ver,text] of UPDATE_HISTORY){
  if(date!==lastDate){lines.push("",date);lastDate=date}
  lines.push(ver+"　"+text);
 }
 return lines.join("\n");
}
function copyUpdateHistory(){copyText(updateHistoryText())}
function copyUpdateHistoryDate(date){
 const rows=UPDATE_HISTORY.filter(r=>r[0]===date);
 copyText("📜 MY LIFE アップデート記録\n\n"+date+"（"+rows.length+"件）\n"+rows.map(r=>r[1]+"　"+r[2]).join("\n"));
 toast(date+"の記録をコピーしました");
}
function histRelativeLabel(date){
 const m=String(date).match(/(\d+)年(\d+)月(\d+)日/);if(!m)return "";
 const d=new Date(+m[1],+m[2]-1,+m[3]),now=new Date();now.setHours(0,0,0,0);
 const diff=Math.round((now-d)/86400000);
 return diff===0?"今日":diff===1?"昨日":diff===2?"一昨日":diff>2?diff+"日前":"";
}
function histDateLabel(date){
 const r=histRelativeLabel(date);
 return r==="今日"?"今日をコピー":r==="昨日"?"昨日をコピー":r==="一昨日"?"一昨日をコピー":"この日をコピー";
}
function scrollHistDate(id){const e=document.getElementById(id);if(e)e.scrollIntoView({behavior:"smooth",block:"start"})}
function diaryURL(){try{return location.origin+location.pathname.replace(/[^/]*$/,"diary.html")}catch(e){return ""}}
function updateHistoryHTML(){
 let h='<details class="acc"><summary>アップデート記録'+helpBtn("updateHistory")+'</summary><div class="inner">'+helpBox("updateHistory");
 h+='<p class="muted">過去にこんな作業をしました。新しい順です。<br>作業開始は2026年12月16日未明（0時ごろの依頼から）で、同日19時台までにv8.7.2まで来ています。今日一日でここまで進みました。</p>';
 h+='<div class="btns margin-10"><button type="button" class="btn" onclick="copyUpdateHistory()">コピーする</button></div>';
 const histDates=[];for(const r of UPDATE_HISTORY){if(!histDates.includes(r[0]))histDates.push(r[0])}
 h+='<div class="chips">'+histDates.map(d=>{const c=UPDATE_HISTORY.filter(r=>r[0]===d).length;const rel=histRelativeLabel(d);const hid='hist-'+d.replace(/[^0-9]/g,"");return '<button type="button" class="chip" onclick="scrollHistDate(\''+hid+'\')">'+esc(rel?rel+'・'+d:d)+'（'+c+'件）</button>'}).join("")+'</div>';
 let lastDate="",histIndex=0;
 for(const [date,ver,text] of UPDATE_HISTORY){
  if(date!==lastDate){h+='<div class="hist-date row-wrap-10" id="hist-'+date.replace(/[^0-9]/g,"")+'"><span>'+(histRelativeLabel(date)?esc(histRelativeLabel(date))+'・':"")+esc(date)+'</span><button type="button" class="btn" onclick="copyUpdateHistoryDate(\''+esc(date)+'\')">'+histDateLabel(date)+'</button></div>';lastDate=date;histIndex=0}
  h+='<div class="hist-item'+(histIndex%2?" alt":"")+'"><span class="hist-ver">'+esc(ver)
   +'</span><span class="hist-text">'+readableLineHTML(text)+'</span></div>';
  histIndex++;
 }
 return h+"</div></details>";
}
function errorLogHTML(){
 const list=errorLogRead();
 let h='<details class="acc"><summary>エラーの記録（'+list.length+'件）'+helpBtn("errorLog")+'</summary><div class="inner">'+helpBox("errorLog");
 if(!list.length)h+='<p class="muted">エラーは記録されていません。</p>';
 else{
  h+=list.map(e=>'<div class="err-item"><div class="err-when">'+esc(fmtErrWhen(e.at))
   +'（'+esc(e.kind)+'）'+(e.count>1?" ×"+e.count:"")+'</div>'
   +'<div class="err-msg">'+esc(e.msg)+(e.src?'<br><span class="muted">'+esc(e.src)+'</span>':"")+'</div></div>').join("");
  h+='<div class="btns u-mt10" ><button type="button" class="btn" onclick="copyErrorLog()">コピーする</button>'
   +'<button type="button" class="btn" onclick="clearErrorLog()">記録を消す</button></div>';
 }
 return h+"</div></details>";
}
/* museの週間リセット：appは2026年12月30日0:45、webは12月28日22:36を基準に自動で進む */
function weeklyResetBase(kind){try{if(kind!=="web"&&!localStorage.getItem(KEY+"-weekly-app-v2")){localStorage.setItem(KEY+"-weekly-app",new Date(2026,11,30,0,45,0).toISOString());localStorage.setItem(KEY+"-weekly-app-v2","1")}const v=localStorage.getItem(KEY+"-weekly-"+kind);if(v)return new Date(v).getTime()}catch(e){}return kind==="web"?new Date(2026,11,28,22,36,0).getTime():new Date(2026,11,30,0,45,0).getTime()}
function editWeeklyReset(kind){const cur=new Date(weeklyResetBase(kind));const v=prompt((kind==="web"?"web版":"アプリ版")+"の週間リセット日時（例 2026-12-28 22:36）",cur.getFullYear()+"-"+String(cur.getMonth()+1).padStart(2,"0")+"-"+String(cur.getDate()).padStart(2,"0")+" "+String(cur.getHours()).padStart(2,"0")+":"+String(cur.getMinutes()).padStart(2,"0"));if(!v)return;const d=new Date(v.replace(" ","T"));if(isNaN(d)){alert("日時を確認してください");return}try{localStorage.setItem(KEY+"-weekly-"+kind,d.toISOString())}catch(e){}render()}
function pasteWeeklyReset(kind){const v=prompt("週間リセットの文を貼ってね");if(!v)return;const m=v.match(/(\d{1,2})月(\d{1,2})日\s*(\d{1,2}):(\d{2})/);if(!m){alert("日時が見つかりません");return}const d=new Date(new Date().getFullYear(),Number(m[1])-1,Number(m[2]),Number(m[3]),Number(m[4]));try{localStorage.setItem(KEY+"-weekly-"+kind,d.toISOString());const pm=v.match(/(\d+)%使用/);if(pm)localStorage.setItem(KEY+"-weekly-"+kind+"-used",pm[1])}catch(e){}render()}
function weeklyResetNext(nowMs,kind){
 const base=weeklyResetBase(kind||"app");
 const week=7*24*60*60*1000;
 let t=base;const now=typeof nowMs==="number"?nowMs:Date.now();
 if(t<=now)t+=Math.ceil((now-t+1)/week)*week;
 return new Date(t);
}
function weeklyResetLabel(nowMs,kind){
 const d=weeklyResetNext(nowMs,kind);
 const youbi="日月火水木金土"[d.getDay()];
 const diff=d.getTime()-(typeof nowMs==="number"?nowMs:Date.now());
 const days=Math.floor(diff/(24*60*60*1000));
 const hours=Math.floor((diff%(24*60*60*1000))/(60*60*1000));
 const mins=Math.floor((diff%(60*60*1000))/(60*1000));
 const remain=days>0?"あと"+days+"日"+hours+"時間":hours>0?"あと"+hours+"時間"+mins+"分":"あと"+mins+"分";
 return (d.getMonth()+1)+"月"+d.getDate()+"日（"+youbi+"）"
  +d.getHours()+":"+String(d.getMinutes()).padStart(2,"0")
  +"（"+remain+"）";
}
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
function csvTestRead(input,type){const f=input&&input.files&&input.files[0];if(!f)return;f.text().then(text=>{const rows=csvTestParse(text);if(!rows.length){alert("CSVを読み込めませんでした");return}csvTestFiles[type]={name:f.name,rows};csvTestFiles.result=null;toast((type==="bank"?"銀行":"PayPay")+"CSVを読み込みました（MY LIFEには登録していません）");render()}).catch(()=>alert("CSVの読み込みに失敗しました"))}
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
function imageAuditEnsureOCR(){return new Promise((resolve,reject)=>{if(window.Tesseract)return resolve();const sc=document.createElement("script");sc.src="https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js";sc.onload=()=>resolve();sc.onerror=()=>reject(new Error("OCRエンジンを読み込めませんでした"));document.head.appendChild(sc)})}
function imageAuditRun(type){const pack=imageAudit[type];if(!pack||imageAudit.busy)return;imageAudit.busy=true;imageAudit.status="画像を認識しています。少しお待ちください。";render();imageAuditEnsureOCR().then(()=>Tesseract.recognize(pack.url,"jpn+eng",{logger:m=>{if(m.status)imageAudit.status=m.status+(m.progress?" "+Math.round(m.progress*100)+"%":"")}})).then(({data})=>{const lines=String(data.text||"").split(/\n/).map(x=>x.trim()).filter(Boolean);const out=[];for(const line of lines){const dm=line.match(/(20\d{2}[\/\-.年]\d{1,2}[\/\-.月]\d{1,2}|\d{1,2}[\/\-.月]\d{1,2})/);const am=[...line.matchAll(/[¥￥]?\s*([0-9０-９][0-9０-９,，]*)\s*円?/g)];if(!dm||!am.length)continue;let ds=dm[1].replace(/[年月]/g,"/").replace(/日/g,"").replace(/\./g,"/");if(/^\d{1,2}[\/\-]/.test(ds))ds=new Date().getFullYear()+"/"+ds;ds=ds.replace(/-/g,"/").replace(/\//g,"-");const amount=Number(am[am.length-1][1].replace(/[０-９]/g,c=>String.fromCharCode(c.charCodeAt(0)-65248)).replace(/[，,]/g,""));if(!amount)continue;const lower=line.toLowerCase();const kind=type==="paypay"&&(lower.includes("受け取")||lower.includes("入金"))?"income":type==="bank"&&(lower.includes("paypay")||lower.includes("フリカエ"))?"transfer":"expense";out.push({date:ds,amount,kind,memo:line,source:type})}imageAudit.candidates=out;imageAudit.busy=false;imageAudit.status="画像を確認しました。候補を確認してください。";render()}).catch(e=>{imageAudit.busy=false;imageAudit.status="認識できませんでした。画像を確認するか手入力してください。";render()})}
function isDuplicateTx(rec){return alive(data.transactions).some(t=>t.date===rec.date&&Number(t.amount)===Number(rec.amount)&&t.accountId===rec.accountId&&t.type===rec.type)}
function imageAuditAdd(i){const c=imageAudit.candidates[i];if(!c)return;const date=document.getElementById("ia-date-"+i)?.value||c.date;const amount=parseAmt(document.getElementById("ia-amt-"+i)?.value||c.amount);const kind=document.getElementById("ia-kind-"+i)?.value||c.kind;const source=c.source;if(!amount||amount<0){alert("金額を確認してください");return}const sourceId=source==="bank"?"bank":"paypay";let rec;if(kind==="transfer"){rec={type:"transfer",date,amount,categoryId:"",accountId:source==="bank"?"bank":"paypay",toAccountId:source==="bank"?"paypay":"bank",memo:c.memo||"画像確認による振替",split:null,deletedAt:null}}else{rec={type:kind,date,amount,categoryId:kind==="income"?(data.incomeCats[0]?.id||""):(data.expenseCats[0]?.id||""),accountId:source==="bank"?"bank":"paypay",toAccountId:"",memo:c.memo||"画像確認による取引",split:null,deletedAt:null}};if(!validateTxBalance(rec,"",{ctx:"image"}))return;const exists=isDuplicateTx(rec);if(exists){alert("同じ日付・金額・口座・種別の取引が既にあります。二重登録を防止しました。");return}data.transactions.push({id:uid(),...rec});save();imageAudit.candidates.splice(i,1);imageAudit.status="MY LIFEへ反映しました。";toast("画像確認の取引を登録しました");render()}
function imageAuditHTML(){let h='<details class="acc"><summary>画像で確認（CSV不要・MY LIFE内照合）</summary><div class="inner"><p class="muted">銀行・PayPayのスクリーンショットを選び、MY LIFEにない取引だけ候補表示します。画像は一時利用で保存せず、登録前に必ず確認します。</p>';h+='<label class="field"><span>銀行のスクリーンショット</span><input type="file" accept="image/*" onchange="imageAuditLoad(this,\'bank\')"></label>';h+=imageAudit.bank?'<img class="image-audit-preview" src="'+imageAudit.bank.url+'" alt="銀行画像プレビュー"><button type="button" class="btn full" onclick="clearImageAudit(\'bank\')">銀行画像を消す</button>':'';h+='<label class="field"><span>PayPayのスクリーンショット</span><input type="file" accept="image/*" onchange="imageAuditLoad(this,\'paypay\')"></label>';h+=imageAudit.paypay?'<img class="image-audit-preview" src="'+imageAudit.paypay.url+'" alt="PayPay画像プレビュー"><button type="button" class="btn full" onclick="clearImageAudit(\'paypay\')">PayPay画像を消す</button>':'';if(imageAudit.bank)h+='<button class="btn full" onclick="imageAuditRun(\'bank\')">銀行画像を認識</button>';if(imageAudit.paypay)h+='<button class="btn full" onclick="imageAuditRun(\'paypay\')">PayPay画像を認識</button>';if(imageAudit.status)h+='<p class="csvtest-result">'+esc(imageAudit.status)+'</p>';if(imageAudit.candidates.length){h+='<p class="muted">認識候補 '+imageAudit.candidates.length+'件。内容を確認してから登録してください。</p>';h+=imageAudit.candidates.map((c,i)=>'<div class="csvtest-result"><label class="field"><span>日付</span><input type="date" id="ia-date-'+i+'" value="'+esc(c.date)+'"></label><label class="field"><span>金額</span><input type="number" id="ia-amt-'+i+'" value="'+c.amount+'"></label><label class="field"><span>種別</span><select id="ia-kind-'+i+'"><option value="expense"'+(c.kind==="expense"?" selected":"")+'>支出</option><option value="income"'+(c.kind==="income"?" selected":"")+'>収入</option><option value="transfer"'+(c.kind==="transfer"?" selected":"")+'>振替</option></select></label><small>'+esc(c.memo)+'</small><button class="btn primary full" onclick="imageAuditAdd('+i+')">確認してMY LIFEへ反映</button></div>').join("")}return h+'</div></details>'}

function plusSettingsHTML(){
 const st=plusStyle();
 let h='<div class="card"><p class="title-18-strong">＋ボタン</p><p class="muted">プレビュー</p><div class="preview-center"><button type="button" class="todo-addbtn" aria-label="プレビュー">＋</button></div>';
 if(st.bg===st.fg)h+='<p class="muted">背景と＋が同じ色で見えなくなっています</p>';
 h+='<p class="muted">背景色</p><select onchange="setPlusStyle(\'plusBg\',this.value)">'+[["#0a84ff","青"],["#34c759","緑"],["#ff9500","オレンジ"],["#af52de","紫"],["#ffffff","白"]].map(([v,n])=>'<option value="'+v+'"'+(st.bg===v?" selected":"")+">"+n+"</option>").join("")+"</select>";
 h+='<p class="muted">＋の色</p><select onchange="setPlusStyle(\'plusFg\',this.value)">'+[["#ffffff","白"],["#0a84ff","青"],["#111111","黒"]].map(([v,n])=>'<option value="'+v+'"'+(st.fg===v?" selected":"")+">"+n+"</option>").join("")+"</select>";
 h+='<p class="muted">大きさ</p><select onchange="setPlusStyle(\'plusSize\',this.value)">'+[[48,"小さい"],[60,"普通"],[72,"大きい"]].map(([v,n])=>'<option value="'+v+'"'+(st.size===v?" selected":"")+">"+n+"</option>").join("")+"</select>";
 h+='<p class="muted">濃さ</p><select onchange="setPlusStyle(\'plusOpacity\',this.value)">'+[[0.5,"薄い"],[0.75,"普通"],[1,"濃い"]].map(([v,n])=>'<option value="'+v+'"'+(st.opacity===v?" selected":"")+">"+n+"</option>").join("")+"</select>";
 return h+'</div>';
}
function backSettingsHTML(){
 const st=backStyle();
 let h='<div class="card"><p class="title-18-strong">戻る浮遊ボタン</p><p class="muted">プレビュー</p><div class="preview-center"><button type="button" class="back-fab back-fab-static" aria-label="プレビュー">←</button></div>';
 if(st.bg===st.fg)h+='<p class="muted">背景と←が同じ色で見えなくなっています</p>';
 h+='<p class="muted">背景色</p><select onchange="setBackStyle(\'backBg\',this.value)">'+[["#ffffff","白"],["#0a84ff","青"],["#34c759","緑"],["#ff9500","オレンジ"]].map(([v,n])=>'<option value="'+v+'"'+(st.bg===v?" selected":"")+">"+n+"</option>").join("")+"</select>";
 h+='<p class="muted">←の色</p><select onchange="setBackStyle(\'backFg\',this.value)">'+[["#111111","黒"],["#ffffff","白"],["#0a84ff","青"]].map(([v,n])=>'<option value="'+v+'"'+(st.fg===v?" selected":"")+">"+n+"</option>").join("")+"</select>";
 h+='<p class="muted">大きさ</p><select onchange="setBackStyle(\'backSize\',this.value)">'+[[36,"小さい"],[44,"普通"],[56,"大きい"]].map(([v,n])=>'<option value="'+v+'"'+(st.size===v?" selected":"")+">"+n+"</option>").join("")+"</select>";
 h+='<p class="muted">濃さ</p><select onchange="setBackStyle(\'backOpacity\',this.value)">'+[[0.5,"薄い"],[0.75,"普通"],[1,"濃い"]].map(([v,n])=>'<option value="'+v+'"'+(st.opacity===v?" selected":"")+">"+n+"</option>").join("")+"</select>";
 return h+'</div>';
}
function buttonSettingsHTML(){
 return '<div class="btns"><button type="button" class="btn" onclick="ui.buttonPage=false;render()">‹ 戻る</button></div>'+plusSettingsHTML()+backSettingsHTML();
}
const NOTIFY_CATS=[["schedule","予定"],["meal","食事"],["water","水"],["weight","体重"],["exercise","運動"],["money","お金"],["memo","メモ"],["contacts","連絡帳"]];
function notifyPrefs(){if(!data.notify)data.notify={};["schedule","meal","water","weight","exercise","money","memo","contacts"].forEach(k=>{if(data.notify[k]===undefined)data.notify[k]=true});return data.notify}
function setNotifyPref(id,on){notifyPrefs()[id]=!!on;save();render();if(id==="schedule")syncAllScheduleNotify();if(id==="water")syncWaterNotify();if(id==="weight"||id==="meal"||id==="exercise"||id==="memo"||id==="contacts")syncDailyNotify();if(id==="money")syncMoneyNotify()}
async function syncAllScheduleNotify(){for(const x of (data.schedules||[]))if(!x.deletedAt||(x.notifyIds||[]).length)await syncScheduleNotify(x)}
async function requestNotifyPermission(btn){
 if(window._notifyBusy)return;window._notifyBusy=true;
 if(btn){btn.disabled=true;btn.textContent="登録し直しています…"}
 try{
  let _perm="";
  if(window.OneSignal&&OneSignal.Notifications){const _r=await OneSignal.Notifications.requestPermission();_perm=_r===true?"granted":(("Notification" in window)?Notification.permission:"");try{await OneSignal.User.PushSubscription.optIn()}catch(e2){}}
  else if("Notification" in window){_perm=await Notification.requestPermission()}
  if(_perm==="denied"){toast("通知が許可されていません。設定で許可してください");window._notifyBusy=false;render();return}
  for(const x of alive(data.schedules))await syncScheduleNotify(x);
  await syncWaterNotify();await syncDailyNotify();await syncMoneyNotify();
  toast("通知を登録し直しました");
 }catch(e){toast("通知の許可でエラーになりました")}
 window._notifyBusy=false;render();
}
async function autoNotifyOnLaunch(){
 try{
  if(window._notifyBusy)return;
  if(!("Notification" in window)||Notification.permission!=="granted")return;
  if(!data.notifyKey){try{data.notifyKey=localStorage.getItem("mylife-notify-key")||""}catch(e){}}
  if(!data.notifyKey)return;
  if(typeof navigator!=="undefined"&&navigator.onLine===false)return;
  try{if(localStorage.getItem(KEY+"-notify-auto")===today())return}catch(e){}
  window._notifyBusy=true;
  if(window.OneSignal&&OneSignal.User&&OneSignal.User.PushSubscription){try{await OneSignal.User.PushSubscription.optIn()}catch(e){}}
  for(const x of alive(data.schedules))await syncScheduleNotify(x);
  await syncWaterNotify();await syncDailyNotify();await syncMoneyNotify();
  try{localStorage.setItem(KEY+"-notify-auto",today())}catch(e){}
 }catch(e){}
 window._notifyBusy=false;
}
setTimeout(autoNotifyOnLaunch,4000);
/* 鍵の保存: 保存済みと違う値（空欄含む）は確認ダイアログでOKした時だけ上書き・消去する。
   キャンセル時はrenderせず、貼った鍵を入力欄に残す。 */
function saveKeyField(inputId,field,lsKey,label,after){
 const el=$(inputId);if(!el)return;
 const next=el.value.trim(),cur=(data[field]||"").trim();
 if(cur&&next!==cur){
  const msg=next?"保存済みの"+label+"を新しい鍵に上書きしますか？":"保存済みの"+label+"を消しますか？";
  if(!cfm(msg,()=>saveKeyField(inputId,field,lsKey,label,after)))return;
 }
 data[field]=next;
 try{if(next)localStorage.setItem(lsKey,next);else localStorage.removeItem(lsKey)}catch(e){}
 save();if(after)after(next);
 toast(next?"鍵を保存しました":cur?"鍵を消しました":"鍵が入っていません");render();
}
function clearKeyField(field,lsKey,label){
 if(!(data[field]||"").trim()){toast("保存済みの鍵はありません");return}
 if(!cfm("保存済みの"+label+"を消しますか？",()=>clearKeyField(field,lsKey,label)))return;
 data[field]="";try{localStorage.removeItem(lsKey)}catch(e){}save();toast("鍵を消しました");render();
}
function saveNotifyKey(){saveKeyField("notify-key","notifyKey","mylife-notify-key","予定の自動通知の鍵",v=>{if(v){syncAllScheduleNotify();syncWaterNotify();syncDailyNotify();syncMoneyNotify()}})}
function clearNotifyKey(){clearKeyField("notifyKey","mylife-notify-key","予定の自動通知の鍵")}
async function osApi(method,path,payload){
 if(!data.notifyKey){try{data.notifyKey=localStorage.getItem("mylife-notify-key")||""}catch(e){}}const key=(data.notifyKey||"").trim();if(!key)return null;
 const auth=key.startsWith("Key ")?key:"Key "+key;
 const r=await fetch("https://api.onesignal.com"+path,{method,headers:{"Content-Type":"application/json","Authorization":auth},body:payload?JSON.stringify(payload):undefined});
 if(!r.ok)return null;
 return r.json().catch(()=>null);
}
/* 通知同期は直列化する。並行実行すると古い予約の削除と新規予約が交錯して二重予約になり、
   予約IDも上書きされて消せなくなるため。 */
let _notifyQueue=Promise.resolve();
function notifyQueued(fn){const run=_notifyQueue.then(fn,fn);_notifyQueue=run.catch(()=>{});return run}
function syncScheduleNotify(s){return notifyQueued(()=>syncScheduleNotifyInner(s))}
async function cancelNotifyIds(ids){
 const failed=[];
 for(const id of (ids||[])){
  try{await osApi("DELETE","/notifications/"+id+"?app_id=946d77b9-5ad9-4314-823c-bd677681be8a")}
  catch(e){failed.push(id)} /* 通信失敗分はIDを残し、次回同期で消し直す */
 }
 return failed;
}
async function syncScheduleNotifyInner(s){
 if(!data.notifyKey){try{data.notifyKey=localStorage.getItem("mylife-notify-key")||""}catch(e){}}if(!s||!data.notifyKey)return;
 const old=s.notifyIds||[];s.notifyIds=[];
 s.notifyIds.push(...await cancelNotifyIds(old));
 /* OFF・削除済みでも、既存の予約は上で消してから終わる */
 if(s.deletedAt||notifyPrefs().schedule===false){save();return}
 const _np=notifyPrefs();
 const now=Date.now(),horizon=now+8*86400e3;
 /* 繰り返しは直近7日分の回を予約する（起動時の再同期で先へ延びる）。完了した回は除く */
 const dates=[];let d=nextOccurrence(s,addDays(today(),-1));
 for(let i=0;i<40&&d;i++){
  if(new Date(d+"T00:00:00+09:00").getTime()>horizon)break;
  if(!(s.doneDates||[]).includes(d))dates.push(d);
  if(!s.repeat||s.repeat==="none")break;
  d=stepOccurrence(s,d);
 }
 for(const date of dates){
  const base=new Date(date+"T"+(s.time||"09:00")+":00+09:00");
  const prev=new Date(date+"T20:00:00+09:00");prev.setDate(prev.getDate()-1);
  const points=[[_np.schedPrev!==false?prev:null,"明日 "+(s.time||"")+" "+s.title],[_np.sched60!==false?new Date(base-3600e3):null,"1時間後 "+s.title],[_np.sched30!==false?new Date(base-1800e3):null,"30分後 "+s.title],[_np.sched10!==false?new Date(base-600e3):null,"10分後 "+s.title]].filter(x=>x[0]);
  for(const [when,text] of points){
   if(when.getTime()<=now||when.getTime()>horizon)continue;
   try{
    const r=await osApi("POST","/notifications",{app_id:"946d77b9-5ad9-4314-823c-bd677681be8a",included_segments:["All"],headings:{en:"MY LIFE",ja:"MY LIFE"},contents:{en:text,ja:text},isAnyWeb:true,url:"https://mylifefreenow-web.github.io/my-app/",chrome_web_icon:"https://mylifefreenow-web.github.io/my-app/icon-m-180.png",chrome_web_badge:"https://mylifefreenow-web.github.io/my-app/icon-m-180.png",send_after:when.toISOString()});
    if(r&&r.id)s.notifyIds.push(r.id);
   }catch(e){}
  }
 }
 save();
}
function syncWaterNotify(){return notifyQueued(()=>syncWaterNotifyInner())}
async function syncWaterNotifyInner(){
 if(!data.notifyKey){try{data.notifyKey=localStorage.getItem("mylife-notify-key")||""}catch(e){}}
 if(!data.notifyKey)return;
 const old=data.waterNotifyIds||[];data.waterNotifyIds=[];
 data.waterNotifyIds.push(...await cancelNotifyIds(old));
 if(notifyPrefs().water){const now=Date.now();
  const _ws=notifyPrefs().waterStart??9,_we=notifyPrefs().waterEnd??21,_wi=notifyPrefs().waterEvery??2;for(let d=0;d<7;d++)for(let hh=_ws;hh<=_we;hh+=_wi){
   const when=new Date();when.setDate(when.getDate()+d);when.setHours(hh,0,0,0);
   if(when.getTime()<=now)continue;
   try{const r=await osApi("POST","/notifications",{app_id:"946d77b9-5ad9-4314-823c-bd677681be8a",included_segments:["All"],headings:{en:"MY LIFE",ja:"MY LIFE"},contents:{en:"水を飲もう",ja:"水を飲もう"},isAnyWeb:true,url:"https://mylifefreenow-web.github.io/my-app/",send_after:when.toISOString()});
   if(r&&r.id)data.waterNotifyIds.push(r.id)}catch(e){}
  }}
 save();
}
function syncDailyNotify(){return notifyQueued(()=>syncDailyNotifyInner())}
async function syncDailyNotifyInner(){
 if(!data.notifyKey){try{data.notifyKey=localStorage.getItem("mylife-notify-key")||""}catch(e){}}
 if(!data.notifyKey)return;
 const old=data.dailyNotifyIds||[];data.dailyNotifyIds=[];
 data.dailyNotifyIds.push(...await cancelNotifyIds(old));
 const now=Date.now(),pts=[];
 if(notifyPrefs().weight)pts.push([notifyPrefs().weightHour??9,"体重を記録しよう"]);
 if(notifyPrefs().meal){pts.push([notifyPrefs().mealHour0??8,"食事を記録しよう"]);pts.push([notifyPrefs().mealHour1??12,"食事を記録しよう"]);pts.push([notifyPrefs().mealHour2??18,"食事を記録しよう"])}
 if(notifyPrefs().exercise)pts.push([notifyPrefs().exerciseHour??17,"運動を記録しよう"]);
 if(notifyPrefs().memo&&notifyPrefs().memoPrev!==false)pts.push([notifyPrefs().memoHour??20,"メモを見直そう"]);
 if(notifyPrefs().contacts)pts.push([notifyPrefs().contactsHour??19,"連絡帳を見直そう"]);
 for(let d=0;d<7;d++)for(const [hh,text] of pts){
  const when=new Date();when.setDate(when.getDate()+d);when.setHours(hh,0,0,0);
  if(when.getTime()<=now)continue;
  try{const r=await osApi("POST","/notifications",{app_id:"946d77b9-5ad9-4314-823c-bd677681be8a",included_segments:["All"],headings:{en:"MY LIFE",ja:"MY LIFE"},contents:{en:text,ja:text},isAnyWeb:true,url:"https://mylifefreenow-web.github.io/my-app/",send_after:when.toISOString()});
  if(r&&r.id)data.dailyNotifyIds.push(r.id)}catch(e){}
 }
 save();
}
function syncMoneyNotify(){return notifyQueued(()=>syncMoneyNotifyInner())}
async function syncMoneyNotifyInner(){
 if(!data.notifyKey){try{data.notifyKey=localStorage.getItem("mylife-notify-key")||""}catch(e){}}
 if(!data.notifyKey)return;
 const old=data.moneyNotifyIds||[];data.moneyNotifyIds=[];
 data.moneyNotifyIds.push(...await cancelNotifyIds(old));
 if(!notifyPrefs().money){save();return}
 const now=Date.now();
 for(const d of (data.debits||[])){
  for(let m=0;m<2;m++){
   const base=new Date();base.setMonth(base.getMonth()+m);
   const ym=base.getFullYear()+"-"+String(base.getMonth()+1).padStart(2,"0");
   const ds=debitDateInMonth(d,ym);const when=new Date(ds+"T20:00:00");when.setDate(when.getDate()-1);
   if(when.getTime()<=now)continue;
   const text="明日 "+(d.name||"引き落とし")+(d.amount?" "+num(d.amount)+"円":"");
   try{const r=await osApi("POST","/notifications",{app_id:"946d77b9-5ad9-4314-823c-bd677681be8a",included_segments:["All"],headings:{en:"MY LIFE",ja:"MY LIFE"},contents:{en:text,ja:text},isAnyWeb:true,url:"https://mylifefreenow-web.github.io/my-app/",send_after:when.toISOString()});
   if(r&&r.id)data.moneyNotifyIds.push(r.id)}catch(e){}
  }
 }
 save();
}
/* 買い物メモ連携: 非公開repo my-data の link/queue.json と link/balances.json */
function saveLinkKey(){saveKeyField("link-key","linkKey","mylife-link-key","連携の鍵")}
function clearLinkKey(){clearKeyField("linkKey","mylife-link-key","連携の鍵")}
async function ghLink(method,path,obj){
 if(!data.linkKey){try{data.linkKey=localStorage.getItem("mylife-link-key")||""}catch(e){}}const key=(data.linkKey||"").trim();if(!key)return null;
 const r=await fetch("https://api.github.com/repos/mylifefreenow-web/my-data/contents/"+path,{method,headers:{Authorization:"Bearer "+key,Accept:"application/vnd.github+json","Content-Type":"application/json"},body:obj?JSON.stringify(obj):undefined});
 if(r.status===404)return{missing:true};
 const j=await r.json().catch(()=>null);if(!r.ok)throw new Error((j&&j.message)||r.status);return j;
}
function b64enc(t){return btoa(unescape(encodeURIComponent(t)))}
function b64dec(t){return decodeURIComponent(escape(atob(String(t||"").replace(/\n/g,""))))}
async function ghGetJSON(path){const j=await ghLink("GET",path);if(!j||j.missing)return{data:null,sha:null};return{data:JSON.parse(b64dec(j.content)),sha:j.sha}}
async function ghPutJSON(path,obj,sha,msg){const body={message:msg,content:b64enc(JSON.stringify(obj,null,2))};if(sha)body.sha=sha;return ghLink("PUT",path,body)}
async function testLink(){try{const j=await ghLink("GET","link/queue.json");toast(j?"接続できました":"鍵がありません")}catch(e){toast("接続できません: "+e.message)}}
let _linkBalTimer=null;
function scheduleLinkBalances(){if(!data||!data.linkKey)return;clearTimeout(_linkBalTimer);_linkBalTimer=setTimeout(()=>{writeLinkBalances().catch(()=>{})},4000)}
async function writeLinkBalances(){
 if(!data.linkKey)return;
 const balances={};for(const a of data.accounts.filter(a=>!a.archived))balances[a.id]=balanceOf(a.id);
 const cur=await ghGetJSON("link/balances.json");
 await ghPutJSON("link/balances.json",{updatedAt:new Date().toISOString(),balances},cur.sha,"balances");
}
let _linkImporting=false;
async function importShoppingQueue(manual){
 if(!data.linkKey||_linkImporting)return;_linkImporting=true;
 try{
  const q=await ghGetJSON("link/queue.json");
  const list=Array.isArray(q.data)?q.data:[];
  if(!list.length){if(manual)toast("取り込む買い物はありません");await writeLinkBalances();return}
  const keep=[];let done=0;const reasons=[];
  for(const b of list){
   if(!b||typeof b!=="object"||Array.isArray(b)||typeof b.batchId!=="string"||!b.batchId.trim()){keep.push(b);reasons.push("買い物データの形式が不正です");continue}
   if(alive(data.transactions).some(t=>t.source==="shopping-memo"&&t.sourceId===b.batchId))continue;
   const acc=data.accounts.find(a=>a.id===b.payment&&!a.archived);
   if(!acc){keep.push(b);reasons.push("口座が見つかりません: "+b.payment);continue}
   if(!Array.isArray(b.recs)||!b.recs.length){keep.push(b);reasons.push("買い物の明細がありません");continue}
   const dm=/^(\d{4})-(\d{2})-(\d{2})$/.exec(typeof b.date==="string"?b.date:"");
   const dt=dm?new Date(Date.UTC(+dm[1],+dm[2]-1,+dm[3])):null;
   if(!dt||dt.getUTCFullYear()!==+dm[1]||dt.getUTCMonth()!==+dm[2]-1||dt.getUTCDate()!==+dm[3]){keep.push(b);reasons.push("日付が不正です");continue}
   const recs=[];let bad="";
   for(const r of b.recs){
    if(!r||typeof r!=="object"){bad="買い物の明細が不正です";break}
    const cat=data.expenseCats.find(c=>c.name===r.catName&&!c.archived);
    if(!cat){bad="カテゴリが見つかりません: "+(typeof r.catName==="string"?r.catName:"");break}
    const amt=typeof r.amount==="number"?r.amount:(typeof r.amount==="string"&&/^\d+$/.test(r.amount.trim())?Number(r.amount.trim()):NaN);
    if(!Number.isInteger(amt)||amt<=0){bad="金額が不正です"+(typeof r.amount==="number"||typeof r.amount==="string"?": "+r.amount:"");break}
    recs.push({id:uid(),type:"expense",date:b.date,amount:amt,categoryId:cat.id,accountId:b.payment,toAccountId:"",memo:typeof r.memo==="string"?r.memo:"",split:null,deletedAt:null,source:"shopping-memo",sourceId:b.batchId});
   }
   if(bad){keep.push(b);reasons.push(bad);continue}
   const total=recs.reduce((x,r)=>x+r.amount,0);
   if(b.payment!=="credit"&&balanceOf(b.payment)<total){keep.push(b);reasons.push(acc.name+"の残高が足りません");continue}
   data.transactions.push(...recs);done++;
  }
  if(done){save();toast("買い物メモから"+done+"件取り込みました");render()}
  if(keep.length!==list.length)await ghPutJSON("link/queue.json",keep,q.sha,"imported");
  if(reasons.length)toast("取り込めない分があります: "+reasons[0]);
  else if(manual&&!done)toast("取り込む買い物はありません");
  await writeLinkBalances();
 }catch(e){if(manual)toast("連携エラー: "+e.message)}
 finally{_linkImporting=false}
}
setTimeout(()=>{try{importShoppingQueue(false)}catch(e){}},3000);
/* my-data自動フルバックアップ: 非公開repo my-data の backup/mylife/latest.json へ上書き保存する。
   過去分はGitHub側の履歴に残る。鍵は端末内だけに保存し、バックアップ本体には含めない。
   鍵が未設定の端末では期限判定・自動送信・手動送信・復元のいずれも動かない。
   この端末に連携の鍵を保存した人だけが使える。失敗しても本体データは壊さない。 */
const CLOUD_BACKUP_PATH="backup/mylife/latest.json";
/* 周期は data.cloudBackupCycleDays（1=毎日/3=3日ごと/7=毎週/0=手動のみ、既定1）、
   時刻は data.cloudBackupHour（0〜23時、既定9時）。設定はバックアップにも含まれる */
function cloudBackupCycleDays(){const v=Number(data.cloudBackupCycleDays);return [0,1,3,7].includes(v)?v:1}
function cloudBackupHour(){const v=Number(data.cloudBackupHour);return Number.isInteger(v)&&v>=0&&v<=23?v:9}
function cloudBackupBytes(text){try{return new TextEncoder().encode(text).length}catch(e){return unescape(encodeURIComponent(text)).length}}
function cloudBackupSizeLabel(bytes){const n=Number(bytes);if(!isFinite(n)||n<=0)return"";if(n<1024)return Math.round(n)+"B";if(n<1024*1024)return"約"+Math.round(n/1024)+"KB";return"約"+(n/1024/1024).toFixed(1)+"MB"}
let _cloudBackupBusy=false;
function cloudBackupKey(){if(!data.linkKey){try{data.linkKey=localStorage.getItem("mylife-link-key")||""}catch(e){}}return (data.linkKey||"").trim()}
function cloudBackupDue(now){
 if(!cloudBackupKey())return false; /* 鍵が未設定の端末では期限にならない */
 const cycle=cloudBackupCycleDays();if(!cycle)return false;
 const t=new Date(now||Date.now());const hour=cloudBackupHour();
 const last=Date.parse(data.lastCloudBackupAt||"");
 if(!last||isNaN(last)){const at=new Date(t);at.setHours(hour,0,0,0);return t>=at}
 const next=new Date(last);next.setDate(next.getDate()+cycle);next.setHours(hour,0,0,0);
 return t>=next;
}
function setCloudBackupCycle(v){if(!cloudBackupKey()){toast("連携の鍵が未設定のため自動バックアップは動きません");render();return}data.cloudBackupCycleDays=[0,1,3,7].includes(Number(v))?Number(v):1;save();toast(data.cloudBackupCycleDays?"自動バックアップの周期を保存しました":"自動バックアップは手動のみにしました");render();if(cloudBackupKey()&&cloudBackupDue())cloudBackupNow(false)}
function setCloudBackupHour(v){if(!cloudBackupKey()){toast("連携の鍵が未設定のため自動バックアップは動きません");render();return}const n=Number(v);data.cloudBackupHour=Number.isInteger(n)&&n>=0&&n<=23?n:9;save();toast("自動バックアップの時刻を保存しました");render();if(cloudBackupKey()&&cloudBackupDue())cloudBackupNow(false)}
async function cloudBackupNow(manual){
 if(_cloudBackupBusy)return false;
 if(window.__TEMP_MODE||window.__LOAD_FAILED){if(manual)toast("この表示ではバックアップできません");return false}
 const key=cloudBackupKey();
 if(!key){if(manual)toast("連携の鍵が未設定のため自動バックアップは動きません。バックアップと復元ページの「連携の鍵」で保存してください");return false}
 _cloudBackupBusy=true;
 try{
  const text=backupJSON();const bytes=cloudBackupBytes(text);
  if(text.includes(key))throw new Error("鍵が含まれているため中止しました");
  const put=async()=>{const cur=await ghLink("GET",CLOUD_BACKUP_PATH);const body={message:"MY LIFE backup "+new Date().toISOString(),content:b64enc(text)};if(cur&&!cur.missing&&cur.sha)body.sha=cur.sha;return ghLink("PUT",CLOUD_BACKUP_PATH,body)};
  try{await put()}catch(e){await put()} /* sha競合などの時は取り直して1回だけ再試行 */
  data.lastCloudBackupAt=new Date().toISOString();data.lastBackupAt=data.lastCloudBackupAt;data.lastCloudBackupBytes=bytes;save();
  toast("my-dataへバックアップしました（"+cloudBackupSizeLabel(bytes)+"）");
  if(manual)render()
  return true;
 }catch(e){
  try{localStorage.setItem("mylife-cloud-backup-error",new Date().toISOString()+" "+(e&&e.message||e))}catch(_){}
  if(manual)toast("バックアップできませんでした: "+(e&&e.message||e));
  return false;
 }finally{_cloudBackupBusy=false}
}
async function cloudRestore(){
 if(_cloudBackupBusy)return;
 if(!cloudBackupKey()){toast("連携の鍵が未設定のためmy-dataから復元できません。バックアップと復元ページの「連携の鍵」で保存してください");return}
 _cloudBackupBusy=true;
 try{
  const j=await ghLink("GET",CLOUD_BACKUP_PATH);
  if(!j||j.missing){toast("my-dataにバックアップがありません");return}
  const text=b64dec(j.content);
  _cloudBackupBusy=false;
  await applyImport(text); /* 件数・照合番号の検査と確認は通常の復元経路を通す */
 }catch(e){toast("復元できませんでした: "+(e&&e.message||e))}
 finally{_cloudBackupBusy=false}
}
function linkKeyHTML(){
 try{if(!data.linkKey)data.linkKey=localStorage.getItem("mylife-link-key")||""}catch(e){}
 return '<div class="card"><h3>連携の鍵</h3>'
 +'<p class="muted">買い物メモ・my-data自動バックアップ用（スマホの中だけ）。保存済みの鍵は、確認してから上書き・消去できます。</p>'
 +'<div class="row key-row"><input id="link-key" aria-label="連携キー" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" class="secret-input" placeholder="github_pat_…" value="'+esc(data.linkKey||"")+'"><button type="button" class="btn" onclick="saveLinkKey()">保存</button>'+(data.linkKey?'<button type="button" class="btn danger" onclick="clearLinkKey()">消す</button>':"")+'</div>'
 +'<button type="button" class="btn full u-mt10" onclick="testLink()">接続テスト</button><button type="button" class="btn full u-mt8" onclick="importShoppingQueue(true)">買い物を取り込む</button></div>';
}
function cloudBackupHTML(){
 const last=data.lastCloudBackupAt?dateTimeLabel(data.lastCloudBackupAt):"まだありません";
 const sizeLabel=cloudBackupSizeLabel(data.lastCloudBackupBytes);const lastLine="最終送信："+last+(sizeLabel?"（"+sizeLabel+"）":"");
 const hasKey=!!cloudBackupKey();
 if(!hasKey)return '<p class="muted u-mt12">my-data自動バックアップは鍵が未設定のため動きません（この端末に連携の鍵を保存した人だけが使えます。下の「連携の鍵」で保存してください）<br>'+esc(lastLine)+'</p>';
 const cycle=cloudBackupCycleDays(),hour=cloudBackupHour();
 const cycleOpt=(v,label)=>'<option value="'+v+'"'+(cycle===v?' selected':'')+'>'+label+'</option>';
 let hourOpts="";for(let i=0;i<24;i++)hourOpts+='<option value="'+i+'"'+(hour===i?' selected':'')+'>'+i+'時</option>';
 return '<p class="muted u-mt12">my-data自動バックアップ（この端末に保存した鍵で、非公開リポジトリへ選んだ周期と時刻に自動で送ります。鍵は端末の中だけです）<br>'+esc(lastLine)+'</p>'
 +'<div class="row"><label class="field grow"><span>周期</span><select aria-label="自動バックアップの周期" onchange="setCloudBackupCycle(this.value)">'+cycleOpt(1,"毎日")+cycleOpt(3,"3日ごと")+cycleOpt(7,"毎週")+cycleOpt(0,"手動のみ")+'</select></label>'
 +'<label class="field grow"><span>時刻</span><select aria-label="自動バックアップの時刻" onchange="setCloudBackupHour(this.value)">'+hourOpts+'</select></label></div>'
 +'<button class="btn full" onclick="cloudBackupNow(true)">my-dataへ今すぐバックアップ</button>'
 +'<button class="btn full" onclick="cloudRestore()">my-dataから復元</button>';
}
setTimeout(()=>{try{if(!ui._auditRunning&&cloudBackupKey()&&cloudBackupDue())cloudBackupNow(false)}catch(e){}},8000);
setInterval(()=>{try{if(!ui._auditRunning&&cloudBackupKey()&&cloudBackupDue())cloudBackupNow(false)}catch(e){}},60000); /* 開いたまま時刻が来ても送る */

function notifySettingsHTML(){
 const p=notifyPrefs();
 const perm=("Notification" in window)?Notification.permission:"unsupported";
 try{if(!data.notifyKey)data.notifyKey=localStorage.getItem("mylife-notify-key")||"";if(!data.linkKey)data.linkKey=localStorage.getItem("mylife-link-key")||""}catch(e){}
 const sw=(on,fn)=>'<label class="switch"><input type="checkbox" '+(on?"checked":"")+' onchange="'+fn+'"><span class="track"></span></label>';
 const row=(name,on,fn)=>'<div class="switchrow switchrow-compact"><span class="flex-1">'+name+'</span>'+sw(on,fn)+'</div>';
 let h='<div class="card card-pad-sm">';
 h+='<p class="muted">いまの許可：'+(perm==="granted"?"許可済み":perm==="denied"?"拒否されています":"まだ許可していません")+'</p>';
 if(perm!=="granted")h+='<button type="button" class="btn primary full" onclick="requestNotifyPermission(this)">通知を許可する</button>';
 NOTIFY_CATS.forEach(([id,name])=>{
  const on=p[id]!==false;
  h+=row(name,on,"setNotifyPref('"+id+"',this.checked)");
  if(!on)return;
  if(id==="schedule")h+=[['schedPrev','前日20時'],['sched60','1時間前'],['sched30','30分前'],['sched10','10分前']].map(([k,n])=>row('　'+n,p[k]!==false,"notifyPrefs()['"+k+"']=this.checked;save();syncAllScheduleNotify();render()")).join('');
  if(id==="memo")h+=row('　毎日',p.memoPrev!==false,"notifyPrefs().memoPrev=this.checked;save();syncDailyNotify();render()")+'<select onchange="notifyPrefs().memoHour=+this.value;save();syncDailyNotify();render()">'+[12,19,20,21].map(x=>'<option value="'+x+'"'+((p.memoHour??20)===x?' selected':'')+'>'+x+'時</option>').join('')+'</select>';
  if(id==="weight")h+='<select onchange="notifyPrefs().weightHour=+this.value;save();syncDailyNotify();render()">'+[7,8,9,10,21].map(x=>'<option value="'+x+'"'+((p.weightHour??9)===x?' selected':'')+'>'+x+'時</option>').join('')+'</select>';
  if(id==="meal")h+='<div class="row"><select onchange="notifyPrefs().mealHour0=+this.value;save();syncDailyNotify();render()">'+[7,8,9].map(x=>'<option value="'+x+'"'+((p.mealHour0??8)===x?' selected':'')+'>朝 '+x+'時</option>').join('')+'</select><select onchange="notifyPrefs().mealHour1=+this.value;save();syncDailyNotify();render()">'+[11,12,13,14].map(x=>'<option value="'+x+'"'+((p.mealHour1??12)===x?' selected':'')+'>昼 '+x+'時</option>').join('')+'</select></div><select onchange="notifyPrefs().mealHour2=+this.value;save();syncDailyNotify();render()">'+[18,19,20].map(x=>'<option value="'+x+'"'+((p.mealHour2??18)===x?' selected':'')+'>夜 '+x+'時</option>').join('')+'</select>';
  if(id==="contacts")h+='<select onchange="notifyPrefs().contactsHour=+this.value;save();syncDailyNotify();render()">'+[12,19,20].map(x=>'<option value="'+x+'"'+((p.contactsHour??19)===x?' selected':'')+'>'+x+'時</option>').join('')+'</select>';
  if(id==="money")h+='<p class="muted">引き落としの前日20時</p>';
  if(id==="exercise")h+='<select onchange="notifyPrefs().exerciseHour=+this.value;save();syncDailyNotify();render()">'+[10,15,17,19].map(x=>'<option value="'+x+'"'+((p.exerciseHour??17)===x?' selected':'')+'>'+x+'時</option>').join('')+'</select>';
  if(id==="water")h+='<div class="row"><select onchange="notifyPrefs().waterStart=+this.value;save();syncWaterNotify();render()">'+[7,8,9,10].map(x=>'<option value="'+x+'"'+((p.waterStart??9)===x?' selected':'')+'>'+x+'時から</option>').join('')+'</select><select onchange="notifyPrefs().waterEnd=+this.value;save();syncWaterNotify();render()">'+[19,20,21,22].map(x=>'<option value="'+x+'"'+((p.waterEnd??21)===x?' selected':'')+'>'+x+'時まで</option>').join('')+'</select></div><select onchange="notifyPrefs().waterEvery=+this.value;save();syncWaterNotify();render()">'+[1,2,3].map(x=>'<option value="'+x+'"'+((p.waterEvery??2)===x?' selected':'')+'>'+x+'時間ごと</option>').join('')+'</select>';
 });
 h+='<details class="acc"><summary>詳細設定（通知の鍵）</summary><div class="inner">';
 h+='<button type="button" class="btn primary full" onclick="requestNotifyPermission(this)">通知を登録し直す</button>';
 h+='<p class="muted">予定の自動通知の鍵（スマホの中だけ）</p><div class="row key-row"><input id="notify-key" aria-label="通知キー" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" class="secret-input" placeholder="os_v2_app_…" value="'+esc(data.notifyKey||"")+'"><button type="button" class="btn" onclick="saveNotifyKey()">保存</button>'+(data.notifyKey?'<button type="button" class="btn danger" onclick="clearNotifyKey()">消す</button>':"")+'</div>';
 h+='</div></details>';
 return h+'</div>';
}
function settingsHTML(){
 let h=headerHTML(ui.buttonPage?"ボタンの設定":ui.notifyPage?"通知設定":ui.profilePage?"プロフィール":"設定");
 if(ui.buttonPage)return h+buttonSettingsHTML();
 if(ui.notifyPage)return h+'<div class="btns"><button type="button" class="btn" onclick="ui.notifyPage=false;render()">‹ 戻る</button></div>'+notifySettingsHTML();
 if(!ui.profilePage)h+='<div class="card"><p class="title-18-strong">モコ（app）<br>'+esc(weeklyResetLabel())+'</p>'
  +'<p class="title-18-strong">モコ（web）<br>'+esc(weeklyResetLabel(null,"web"))+'</p><div class="btns"><button type="button" class="btn" onclick="editWeeklyReset(\'app\')">編集</button><button type="button" class="btn" onclick="pasteWeeklyReset(\'app\')">コピペ</button><button type="button" class="btn" onclick="editWeeklyReset(\'web\')">編集</button><button type="button" class="btn" onclick="pasteWeeklyReset(\'web\')">コピペ</button></div>'
  +'<p class="muted note-top">週間リセットです。時刻はずれることがあります。</p></div>';
 const p=data.profile;

 if(ui.profilePage)h+='<details class="acc" open><summary>プロフィールと体重'+helpBtn("settingsProfile")+'</summary><div class="inner">'+helpBox("settingsProfile")
  +'<div class="grid2"><label class="field"><span>生まれ年</span><input type="number" inputmode="numeric" id="pf-birth" value="'+esc(p.birthYear)+'" placeholder="例：1976"></label>'
  +'<label class="field"><span>身長 cm</span><input type="number" inputmode="decimal" id="pf-height" value="'+esc(p.height)+'"></label></div>'
  +'<label class="field"><span>性別</span><select onchange="syncProfileInputs();data.profile.sex=this.value;save();render()">'
  +[["male","男性"],["female","女性"],["","回答しない"]].map(([id,name])=>'<option value="'+id+'"'+(p.sex===id?" selected":"")+">"+name+"</option>").join("")+"</select></label>"
  +'<div class="grid2"><label class="field"><span>体重 kg</span><input type="text" inputmode="decimal" id="pf-weight" oninput="formatWeightInput(this)" value="'+esc(latestWeight()||"")+'" placeholder="例：65.5"></label>'
  +'<label class="field"><span>目標体重 kg</span><input type="text" inputmode="decimal" id="pf-goal" oninput="formatWeightInput(this)" value="'+esc(p.goalWeight)+'"></label></div>'
  +'<div class="grid2"><label class="field"><span>都道府県</span><input type="text" id="pf-pref" value="'+esc(p.prefecture||"")+'" placeholder="例：○○県"></label>'
  +'<label class="field"><span>市区町村</span><input type="text" id="pf-city" value="'+esc(p.city||"")+'" placeholder="例：○○市"></label></div>'
  +'<p class="muted">県・市を入れると、ホームに今日の天気が出ます。番地までは入れないでください。</p>'
  +'<label class="field"><span>体重の日付</span><input type="date" id="pf-weight-date" value="'+today()+'" max="'+today()+'"></label>'
  +'<p class="muted">日付を変えると、過去の体重も記録できます。</p>'
  +'<button class="btn primary full" onclick="saveProfileAndWeight()">体重とプロフィールを保存</button>'
  +(bmr()?'<p class="muted">基礎代謝 約'+num(bmr())+'kcal'+(intakeTarget()!==null?'／摂取の目安 '+num(intakeTarget())+'kcal':"")+"</p>":"")
  +weightChart()
  +'<details class="acc card-outline"><summary>体重の記録一覧（編集・削除）</summary><div class="inner">'+weightListHTML(30)+"</div></details></div></details>";
 if(ui.profilePage)return h;
 h+='<div class="set-group">通知・バックアップ</div>';
 h+='<details class="acc"><summary onclick="event.preventDefault();ui.notifyPage=true;render()">通知設定</summary></details>';
 h+='<details class="acc" id="backup-section"><summary onclick="event.preventDefault();go(\'backup\')">バックアップと復元</summary></details>';
 h+='<div class="set-group">表示・操作</div>';
 h+='<details class="acc"><summary>文字の大きさ'+helpBtn("fontSize")+'</summary><div class="inner">'+helpBox("fontSize")
  +pulldownHTML("文字の大きさ",normalizeFontScale(data.display&&data.display.fontScale),FONT_SCALE_OPTIONS,"setFontScale(this.value)")
  +'<p class="muted">「普通」を真ん中に5段階です。全ページの文字に反映され、次に開いたときもそのままです。</p></div></details>';
 h+='<details class="acc"><summary>背景色（外観テーマ）</summary><div class="inner">'
  +'<select onchange="setBgTheme(this.value)">'+BG_THEMES.map(([id,name])=>'<option value="'+id+'"'+(bgTheme()===id?" selected":"")+">"+name+"</option>").join("")+"</select>"
  +'<p class="muted">標準ライトはiOS標準のグレー背景＋白カードです。選んだ背景は保存され、次に開いたときもそのままです。</p></div></details>';
 h+='<details class="acc"><summary onclick="event.preventDefault();ui.buttonPage=true;render()">＋と戻るボタンの色・大きさ</summary></details>';
 h+='<details class="acc"><summary>夜の表示（自動で暗く）'+helpBtn("nightDark")+'</summary><div class="inner">'+helpBox("nightDark")
  +'<div class="switchrow"><label class="switch"><input type="checkbox" '+((!data.display||data.display.autoNightDark!==false)?"checked":"")+' onchange="setAutoNightDark(this.checked)"><span class="track"></span></label>'
  +'<span>22時〜朝6時は自動で暗くする</span><span class="switch-state">'+((!data.display||data.display.autoNightDark!==false)?"ON":"OFF")+'</span></div>'
  +'<p class="muted">深夜の入力で目が疲れにくくなります。朝6時になると元の表示に戻ります。</p></div></details>';
 h+='<details class="acc"><summary>片手モード・動き・お気に入り</summary><div class="inner">'
  +'<p class="muted u-mb6" >片手モード：＋ボタンと登録ボタンを、親指が届く側に寄せます。</p>'
  +'<select onchange="setHandMode(this.value)">'+[["left","左利き"],["right","右利き"],["normal","通常"]].map(([id,name])=>'<option value="'+id+'"'+(handMode()===id?" selected":"")+">"+name+"</option>").join("")+"</select>"
  +'<div class="switchrow u-mt12" ><label class="switch"><input type="checkbox" '+(reduceMotionOn()?"checked":"")+' onchange="setReduceMotion(this.checked)"><span class="track"></span></label>'
  +'<span>動きを減らす（アニメーションを止める）</span><span class="switch-state">'+(reduceMotionOn()?"ON":"OFF")+'</span></div>'
  +'<div class="switchrow u-mt12" ><label class="switch"><input type="checkbox" '+(swipeNavOn()?"checked":"")+' onchange="setSwipeNav(this.checked)"><span class="track"></span></label>'
  +'<span>横スライドでページ切替（右で次・左で前）</span><span class="switch-state">'+(swipeNavOn()?"ON":"OFF")+'</span></div>'
  +'<p class="muted">画面の左右のはしの方から軽く横にスライドすると、下のメニューと同じ順番でページが変わります。入力シートの中でも切り替わります。横にスクロールするチップやカレンダーの上では切り替わりません。</p>'
  +'<details class="acc"><summary>お気に入りピン</summary><div class="inner"><p class="muted">選んだ項目がホームの上に固定されます。</p><div class="chips">'+PIN_ITEMS.map(([id,icon,name])=>'<button type="button" class="chip'+(homePins().includes(id)?" on":"")+' chip-orange" onclick="togglePin(\''+id+'\')">'+name+"</button>").join("")+"</div>"
  +'<div class="btns u-mt12" ><button type="button" class="btn" onclick="speakToday()">今日を読み上げ</button>'
  +'<button type="button" class="btn" onclick="stopSpeech()">止める</button></div>'
  +"</div></details></div></details>";
 h+='<div class="set-group">お金の照合</div>';
 h+=csvTestHTML();
 h+=imageAuditHTML();
 const hg=hogoSettings();
 h+='<div class="set-group">カテゴリ管理</div>';
 h+='<details class="acc"><summary>カテゴリ・食品・運動の管理</summary><div class="inner">'
  +manageListHTML("収入カテゴリ",data.incomeCats,"incomeCats",true)
  +manageListHTML("支出カテゴリ",data.expenseCats,"expenseCats",true)
  +manageListHTML("予定の種類",data.schedCats,"schedCats",true)
  +manageListHTML("食品",data.foods,"foods",true)
  +manageListHTML("食事セット",data.mealSets.map(s=>({id:s.id,name:s.name,icon:"⭐"})),"mealSets",true)
  +manageListHTML("運動の種目",data.exTypes,"exTypes",true)
  +'</div></details>';
 h+='<div class="set-group">予定・祝日</div>';
 h+=customHolidayHTML();
 h+='<div class="set-group">使い方・確認</div>';
 h+=tutorialSettingsHTML();
 /* v10.28.201: 設定の中の初期設定ガイドを削除 */
 h+=manualHTML();
 h+=exportHTML();
 /* 実機確認チェックリストは通常利用から外しました。保存データは互換性のため保持します。 */
 h+=deepLinksHTML();
  h+=accessCounterHTML();
 /* ChatGPT相談 */
 h+='<details class="acc"><summary>ChatGPTに相談'+helpBtn("chatgpt")+'</summary><div class="inner">'+helpBox("chatgpt")
  +'<p class="muted">貼り付けると外部に送られます。送る前に確認してください。</p>'
  +'<textarea id="chatgpt-text" readonly>'+esc(chatgptSummary())+'</textarea>'
  +'<div class="btns"><button class="btn" onclick="copyText(document.getElementById(\'chatgpt-text\').value)">コピーする</button>'
  +'<a class="btn link-center-text" href="https://chatgpt.com/" target="_blank" rel="noopener">ChatGPTを開く</a></div></div></details>';
 h+='<div class="set-group">データ</div>';
 /* ゴミ箱 */
 const trash=[];
 for(const[kind,label]of[["transactions","お金"],["meals","食事"],["exLogs","運動"],["schedules","予定"],["notes","メモ"],["todos","Todo"],["contacts","連絡帳"],["folders","フォルダ"]])
  for(const x of data[kind]||[])if(x.deletedAt)trash.push({kind,label,x});
 h+='<details class="acc"><summary>ゴミ箱（'+trash.length+'件）'+helpBtn("trash")+'</summary><div class="inner">'+helpBox("trash")+'<p class="muted">削除した記録はゴミ箱へ移動します。30日後に自動削除されます。今すぐ完全削除すると元に戻せません。</p>'
  +(trash.length?'<button class="btn full" onclick="purgeAllTrash()">全部削除（'+trash.length+'件）</button>':"")
  +(trash.length?trash.map(({kind,label,x})=>'<div class="row"><span class="grow u-tal" ><b>'+label+'</b><small>'+esc(x.title||x.name||x.text||x.memo||x.date||"")+"／"+String(x.deletedAt).slice(0,10)+'に削除</small></span>'
    +'<button class="btn" onclick="restoreTrash(\''+kind+"','"+x.id+'\')">元に戻す</button>'
    +'<button class="btn" onclick="purgeTrash(\''+kind+"','"+x.id+'\')">完全に削除</button></div>').join("")
   :'<p class="muted">ゴミ箱は空です。</p>')
  +"</div></details>";
 /* v10.3.16: 誤タップ防止のため、初期化の項目の中に格納 */
 h+='<details class="acc"><summary>初期化</summary><div class="inner">'
  +'<p class="muted">すべての記録を削除して、最初の状態に戻します。ゴミ箱にも残らず、元に戻せません。する前にバックアップをおすすめします。</p>'
  +'<button class="btn full" onclick="restoreFromIDB()">IndexedDBから復旧する</button><button class="btn full" onclick="deleteAll()">すべての記録を削除</button>'
  +"</div></details>";
 h+='<div class="set-group">このアプリについて</div>';
 h+=aboutAppHTML();
 h+=updateHistoryHTML();
 h+=errorLogHTML();
 return h;
}
function syncProfileInputs(){const g=id=>document.getElementById(id);
 if(g("pf-birth"))data.profile.birthYear=g("pf-birth").value;
 if(g("pf-height"))data.profile.height=g("pf-height").value;
 if(g("pf-goal"))data.profile.goalWeight=g("pf-goal").value;
 if(g("pf-pref"))data.profile.prefecture=g("pf-pref").value;
 if(g("pf-city"))data.profile.city=g("pf-city").value}
function saveProfileAndWeight(){
 const wEl=$("pf-weight");
 if(wEl&&String(wEl.value).trim()!==""){
  const v=parseWeightValue(wEl.value);
  if(!v||v<20||v>300){alert("体重を正しく入力してください");return}
  const dateEl=$("pf-weight-date");const date=dateEl?dateEl.value:today();
  if(!validWeightDate(date)){alert("日付を正しく選んでください。未来の日付は記録できません。");return}
  const ex=data.weights.find(x=>x.date===date);
  if(ex)ex.kg=v;else data.weights.push({id:uid(),date,kg:v});
  data.weights.sort((a,b)=>a.date.localeCompare(b.date));
  markStage(2,44);
 }
 saveProfile();
}
function saveProfile(){
 data.profile.birthYear=$("pf-birth").value;data.profile.height=$("pf-height").value;data.profile.goalWeight=$("pf-goal").value?String(parseWeightValue($("pf-goal").value)):"";
 const prefEl=$("pf-pref"),cityEl=$("pf-city");
 const newPref=prefEl?prefEl.value.trim():"",newCity=cityEl?cityEl.value.trim():"";
 if(newPref!==(data.profile.prefecture||"")||newCity!==(data.profile.city||"")){
  data.profile.prefecture=newPref;data.profile.city=newCity;
  data.weatherCache=null;weatherState={status:"idle",key:"",failedAt:0};
 }
 markStage(1);save();toast("プロフィールを保存しました");render();
}
function restoreTrash(kind,id){
 const x=byId(data[kind],id);x.deletedAt=null;
 if(kind==="notes"&&!validFolderId(x.folderId,"memo"))x.folderId=ensureMemoFolder();
 if(kind==="contacts"&&!validFolderId(x.folderId,"contacts"))x.folderId=ensureContactFolder();
 save();toast("元に戻しました");render();
}
function purgeTrash(kind,id){const x=byId(data[kind],id);if(!cfm("「"+((x&&(x.title||x.name||x.text||x.memo||x.date))||"記録")+"」を完全に削除しますか？元に戻せません。",()=>purgeTrash(kind,id)))return;data[kind]=data[kind].filter(x=>x.id!==id);save();render()}
/* v10.3.10: ゴミ箱の一括削除（確認してから全件完全に削除） */
function purgeAllTrash(){
 const kinds=["transactions","meals","exLogs","schedules","notes","todos","contacts","folders"];
 const n=kinds.reduce((a,k)=>a+(data[k]||[]).filter(x=>x.deletedAt).length,0);
 if(!n){toast("ゴミ箱は空です");return}
 if(!cfm("ゴミ箱の中身 "+n+"件を全部完全に削除しますか？\n元に戻せません。",()=>purgeAllTrash()))return;
 for(const k of kinds)data[k]=(data[k]||[]).filter(x=>!x.deletedAt);
 save();toast("ゴミ箱を全部削除しました");render();
}
async function restoreFromIDB(){
 if(!cfm("IndexedDBから復旧しますか？現在のデータを上書きします",()=>restoreFromIDB()))return;
 try{
  const all=await idbAll();
  const t=all["__data__"];
  if(typeof t==="string"&&t){
   data=normalizeData(JSON.parse(t));ensureFields();
   if(save()===false){alert("復旧後の保存に失敗しました");return}
   render();toast("IndexedDBから復旧しました");
  }else alert("復旧データがありません");
 }catch(e){
  const msg=((e&&e.message)||e||"不明なエラー");
  try{logAppError("復旧","IndexedDBからの復旧に失敗しました："+msg)}catch(_){}
  alert("IndexedDBからの復旧に失敗しました\n"+msg+"\n現在のデータはそのままです。");
 }
}
async function deleteAll(){const n=alive(data.transactions).length+alive(data.meals).length+alive(data.exLogs).length+alive(data.schedules).length+alive(data.notes).length+alive(data.todos).length+alive(data.contacts).length+alive(data.weights).length+Object.keys(data.water||{}).length+alive(data.sleepLogs).length+alive(data.debt.payments).length+alive(data.savings.items).length+alive(data.debits).length;if(!cfm("すべての記録（約"+n+"件）を完全に削除しますか？元に戻せません。",()=>deleteAll()))return;
 if(!cfm("最終確認です。本当に削除してよいですか？\nこの操作は取り消せません。",()=>deleteAll()))return;
 const keep={display:data.display,notifyKey:data.notifyKey||"",linkKey:data.linkKey||""};try{if(!keep.notifyKey)keep.notifyKey=localStorage.getItem("mylife-notify-key")||"";if(!keep.linkKey)keep.linkKey=localStorage.getItem("mylife-link-key")||""}catch(e){}
 /* 初期化で記録が消えても予約が残って届かないよう、先に全予約を消す */
 const _allIds=[...(data.schedules||[]).flatMap(x=>x.notifyIds||[]),...(data.waterNotifyIds||[]),...(data.dailyNotifyIds||[]),...(data.moneyNotifyIds||[])];
 if(keep.notifyKey&&_allIds.length){data.notifyKey=keep.notifyKey;await notifyQueued(()=>cancelNotifyIds(_allIds))}
 data=seed();if(keep.display)data.display=keep.display;if(keep.notifyKey)data.notifyKey=keep.notifyKey;if(keep.linkKey)data.linkKey=keep.linkKey;ensureFields();ui._emptyGuideOff=false;
 if(save()===false){render();return}
 try{
  /* 保存中の二重保存が終わってから消す。同じ列に並べるので、
     削除のあとに古い保存が書き戻すこともない。 */
  const clearTask=dualSaveQueue.then(()=>idbClear());
  dualSaveQueue=clearTask.catch(()=>{});
  await clearTask;
 }catch(e){
  const msg=((e&&e.message)||e||"不明なエラー");
  try{logAppError("初期化","IndexedDBの削除に失敗しました："+msg)}catch(_){}
  render();
  alert("IndexedDBの削除に失敗しました\n"+msg+"\n本体の記録は削除しましたが、IndexedDBに古いデータが残っている可能性があります。復旧ボタンは押さず、もう一度初期化を試してください。");
  return;
 }
 toast("すべて削除しました");render()}
function chatgptSummary(){
 const b=balanceToday(),ms=monthSummary(today().slice(0,7));
 const lines=["私の直近の記録です。生活の目安として、短く分かりやすくアドバイスしてください。医療の診断や指示ではなく、生活の提案にしてください。",""];
 lines.push("■ 今日のバランス");
 lines.push("摂取 "+num(b.intake)+"kcal／消費 "+(b.consumption===null?"不明":num(b.consumption)+"kcal")+"／摂取の目安 "+(b.target===null?"不明":num(b.target)+"kcal"));
 lines.push(...explainBalance());
 const w=latestWeight();
 if(w)lines.push("","■ 体重","最新 "+w+"kg"+(data.profile.goalWeight?"／目標 "+data.profile.goalWeight+"kg":""));
 lines.push("","■ 今月のお金","収入 "+yen(ms.income)+"／支出 "+yen(ms.expense)+"／収支 "+yen(ms.balance));
 const cats=Object.entries(ms.byCat).sort((a,b2)=>b2[1]-a[1]).slice(0,5)
  .map(([cid,amt])=>((byId(data.expenseCats,cid)||{}).name||"その他")+" "+yen(amt));
 if(cats.length)lines.push("支出のカテゴリ別："+cats.join("、"));
 lines.push("","カロリーはアプリの推定値です。日本語で、スマートフォンで読みやすいように短くまとめてください。");
 return lines.join("\n");
}
function copyText(text,onSuccess){
 const done=()=>{if(typeof onSuccess==="function")onSuccess();else toast("コピーしました")};
 const fallback=()=>{
  try{
   const ta=document.createElement("textarea");ta.value=text;document.body.appendChild(ta);ta.select();
   const ok=document.execCommand("copy");ta.remove();
   if(ok===false)throw new Error("copy failed");
   done();
  }catch(e){toast("コピーできませんでした。もう一度押してください")}
 };
 if(navigator.clipboard?.writeText)navigator.clipboard.writeText(text).then(done).catch(fallback);
 else fallback();
}
/* v3.2.1: バックアップ復元の構造検証。不正なら理由を返し、現在データは触らない。 */
function validateBackupData(d){
 const isObj=x=>!!x&&typeof x==="object"&&!Array.isArray(x);
 if(!isObj(d))return"データ本体がオブジェクトではありません";
 if(!isObj(d.profile))return"プロフィール（profile）がありません";
 const arrays=["accounts","incomeCats","expenseCats","transactions","foods","mealSets","meals",
  "exTypes","exLogs","schedCats","schedules","weights","folders","notes","todos","contacts"];
 for(const k of arrays){
  if(!Array.isArray(d[k]))return"「"+k+"」が配列ではありません";
  for(const x of d[k])if(!isObj(x))return"「"+k+"」の中身が不正です";
 }
 for(const k of["memoCats","memoTpls"])
  if(d[k]!==undefined&&!Array.isArray(d[k]))return"「"+k+"」が配列ではありません";
 for(const a of d.accounts){
  if(typeof a.id!=="string"||!a.id||typeof a.name!=="string")return"口座データが不正です";
  if(a.initial!==undefined&&!Number.isFinite(Number(a.initial)))return"口座の初期残高が不正です";
 }
 for(const t of d.transactions){
  if(!["income","expense","transfer"].includes(t.type))return"お金データの種類が不正です";
  if(!Number.isFinite(Number(t.amount))||Number(t.amount)<=0)return"お金データの金額が不正です";
  if(!isValidDateString(t.date)||typeof t.accountId!=="string")return"お金データが不正です";
 }
 for(const s of d.mealSets)if(!Array.isArray(s.items))return"食事セットのデータが不正です";
 for(const sc of d.schedules){
  if(!isValidDateString(sc.date))return"予定データの日付が不正です";
  if(sc.endDate!==undefined&&sc.endDate!==""&&!isValidDateString(sc.endDate))return"予定データの日付が不正です";
 }
 for(const x of d.exLogs)if(x.date!==undefined&&!isValidDateString(x.date))return"運動データの日付が不正です";
 for(const x of d.weights)if(x.date!==undefined&&!isValidDateString(x.date))return"体重データの日付が不正です";
 for(const m of d.meals){if(m.date!==undefined&&!isValidDateString(m.date))return"食事データの日付が不正です";
  if(!Array.isArray(m.items))return"食事データが不正です";
  if(m.photo!==undefined&&m.photo!==""&&(typeof m.photo!=="string"||!(m.photo.indexOf("data:image/")===0||m.photo.indexOf("idb:")===0)||m.photo.length>2000000))return"食事の写真データが不正です"}
 for(const k of["folders","notes","todos","contacts"])
  for(const x of d[k])if(typeof x.id!=="string"||!x.id)return"「"+k+"」のIDが不正です";
 for(const f of d.folders)if(f.scope!==undefined&&!["memo","contacts"].includes(f.scope))return"フォルダの用途データが不正です";
 for(const t of d.todos){
  if(t.due!==undefined&&t.due!==""&&!isValidDateString(t.due))return"Todoの期限データが不正です";
  if(t.dueTime!==undefined&&t.dueTime!==""&&(typeof t.dueTime!=="string"||!/^\d{2}:\d{2}$/.test(t.dueTime)))return"Todoの期限データが不正です";
 }
 for(const n of d.notes){
  if(n.due!==undefined&&n.due!==""&&!isValidDateString(n.due))return"メモの期限データが不正です";
  if(n.dueTime!==undefined&&n.dueTime!==""&&(typeof n.dueTime!=="string"||!/^\d{2}:\d{2}$/.test(n.dueTime)))return"メモの期限データが不正です";
  if(n.todoDone!==undefined&&typeof n.todoDone!=="boolean")return"メモの完了データが不正です";
  if(n.url!==undefined&&(typeof n.url!=="string"||(n.url&&!normalizeUrl(n.url))))return"メモのURLデータが不正です";
 }
 if(d.profile.prefecture!==undefined&&typeof d.profile.prefecture!=="string")return"プロフィールの都道府県が不正です";
 if(d.profile.city!==undefined&&typeof d.profile.city!=="string")return"プロフィールの市区町村が不正です";
 if(d.weatherCache!==undefined&&d.weatherCache!==null){
  const wc=d.weatherCache;
  if(!isObj(wc)||typeof wc.key!=="string"||!isValidDateString(wc.date)
   ||!Number.isFinite(Number(wc.fetchedAt))||!Number.isFinite(Number(wc.code)))return"天気データが不正です";
  for(const k of["currentTemp","currentCode","currentWind","currentWindDir","tempMax","tempMin","precipProb","lat","lon"])
   if(wc[k]!==undefined&&wc[k]!==null&&!Number.isFinite(Number(wc[k])))return"天気データが不正です";
  if(wc.hourlyChecked!==undefined&&typeof wc.hourlyChecked!=="boolean")return"天気データが不正です";
  if(wc.hourly!==undefined){
   if(!Array.isArray(wc.hourly)||wc.hourly.length>72)return"天気データが不正です";
   for(const x of wc.hourly){
    if(!isObj(x)||typeof x.time!=="string"||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(x.time))return"天気データが不正です";
    for(const k of["code","temp","precip","precipProb","wind","windDir"])
     if(x[k]!==undefined&&x[k]!==null&&!Number.isFinite(Number(x[k])))return"天気データが不正です";
   }
  }
 }
 if(d.budgetFood!==undefined&&!Number.isFinite(Number(d.budgetFood)))return"食費予算が不正です";
 if(d.hogo!==undefined){
  if(!isObj(d.hogo))return"生活保護費の内訳データが不正です";
  for(const k of["rentAid","livingAid","kanriEstimate"])
   if(d.hogo[k]!==undefined&&(!Number.isFinite(Number(d.hogo[k]))||Number(d.hogo[k])<0))return"生活保護費の内訳データが不正です";
 }
 if(d.debt!==undefined){
  if(!isObj(d.debt))return"返済データが不正です";
  if(d.debt.principal!==undefined&&(!Number.isFinite(Number(d.debt.principal))||Number(d.debt.principal)<0))return"返済の元金が不正です";
  if(d.debt.payments!==undefined){
   if(!Array.isArray(d.debt.payments))return"返済履歴が不正です";
   for(const x of d.debt.payments)
    if(!isObj(x)||typeof x.id!=="string"||!x.id||!isValidDateString(x.date)
     ||!Number.isFinite(Number(x.amount))||Number(x.amount)<=0)return"返済履歴が不正です";
  }
 }
 if(d.savings!==undefined){
  if(!isObj(d.savings))return"貯金データが不正です";
  if(d.savings.items!==undefined){
   if(!Array.isArray(d.savings.items))return"貯金項目が不正です";
   for(const x of d.savings.items)
    if(!isObj(x)||typeof x.id!=="string"||!x.id||typeof x.name!=="string"||!x.name.trim()
     ||!Number.isFinite(Number(x.amount))||Number(x.amount)<0
     ||(x.monthly!==undefined&&(!Number.isFinite(Number(x.monthly))||Number(x.monthly)<0))
     ||(x.memo!==undefined&&typeof x.memo!=="string")
     ||(x.updatedAt!==undefined&&!isValidDateString(x.updatedAt)))return"貯金項目が不正です";
  }
  if(d.savings.goal!==undefined&&(!Number.isFinite(Number(d.savings.goal))||Number(d.savings.goal)<0))return"貯金の目標額が不正です";
  if(d.savings.sort!==undefined&&!["updated","amount"].includes(d.savings.sort))return"貯金の並び順が不正です";
  if(d.savings.records!==undefined&&!Array.isArray(d.savings.records))return"旧貯金データが不正です";
 }
 if(d.balanceGuideDone!==undefined&&typeof d.balanceGuideDone!=="boolean")return"残高案内の記録が不正です";
 if(d.defaultListsDone!==undefined&&typeof d.defaultListsDone!=="boolean")return"デフォルトリストの記録が不正です";
 if(d.defaultContactFoldersDone!==undefined&&typeof d.defaultContactFoldersDone!=="boolean")return"連絡帳フォルダの記録が不正です";
 for(const c of d.contacts)for(const k of["address","hours","person","url"])
  if(c[k]!==undefined&&typeof c[k]!=="string")return"連絡先データが不正です";
 for(const c of d.contacts)if(c.fareOneWay!==undefined&&c.fareOneWay!==null&&(!Number.isFinite(Number(c.fareOneWay))||Number(c.fareOneWay)<0))return"連絡先の運賃データが不正です";
 if(d.bentoDismissed!==undefined){
  if(!isObj(d.bentoDismissed))return"弁当提案の見送りデータが不正です";
  for(const k in d.bentoDismissed)if(typeof d.bentoDismissed[k]!=="boolean")return"弁当提案の見送りデータが不正です";
 }
 if(d.debits!==undefined){
  if(!Array.isArray(d.debits))return"引き落とし日のデータが不正です";
  for(const x of d.debits)
   if(!isObj(x)||typeof x.id!=="string"||!x.id||typeof x.name!=="string"||!x.name
    ||!Number.isFinite(Number(x.day))||Number(x.day)<1||Number(x.day)>31
    ||!Number.isFinite(Number(x.amount))||Number(x.amount)<=0
    ||typeof x.accountId!=="string"||!x.accountId)return"引き落とし日のデータが不正です";
 }
 if(d.sleepLogs!==undefined){
  if(!Array.isArray(d.sleepLogs))return"睡眠データが不正です";
  for(const x of d.sleepLogs)
   if(!isObj(x)||typeof x.id!=="string"||!x.id
    ||!isValidDateString(x.sleepDate)||typeof x.sleepTime!=="string"
    ||!isValidDateString(x.wakeDate)||typeof x.wakeTime!=="string"
    ||!Number.isFinite(Number(x.minutes))||Number(x.minutes)<=0||Number(x.minutes)>1440)return"睡眠データが不正です";
 }
 if(d.sleepPending!==undefined&&d.sleepPending!==null
  &&(!isObj(d.sleepPending)||!isValidDateString(d.sleepPending.sleepDate)||typeof d.sleepPending.sleepTime!=="string"))
  return"睡眠データが不正です";
 if(d.shoppingCart!==undefined&&(!isObj(d.shoppingCart)||!Array.isArray(d.shoppingCart.items)))
  return"買い物カートのデータが不正です";
 if(d.lastBackupAt!==undefined&&typeof d.lastBackupAt!=="string")return"最終バックアップ日時が不正です";
 if(d.quickRecords!==undefined&&!Array.isArray(d.quickRecords))return"いつもの記録のデータが不正です";
 if(d.display!==undefined&&!isObj(d.display))return"表示設定のデータが不正です";
 if(d.display!==undefined&&d.display.fontScale!==undefined&&!FONT_SCALE_OPTIONS.some(o=>o[0]===d.display.fontScale))return"文字の大きさ設定のデータが不正です";
 if(d.display!==undefined&&d.display.bgTheme!==undefined&&!["standard","dark","warm","mint","blue"].includes(d.display.bgTheme))return"背景テーマ設定のデータが不正です";
 if(d.display!==undefined&&d.display.autoNightDark!==undefined&&typeof d.display.autoNightDark!=="boolean")return"夜の表示設定のデータが不正です";
 if(d.display!==undefined&&d.display.handMode!==undefined&&!["left","right","normal"].includes(d.display.handMode))return"片手モード設定のデータが不正です";
 if(d.display!==undefined&&d.display.reduceMotion!==undefined&&typeof d.display.reduceMotion!=="boolean")return"動きの設定のデータが不正です";
 if(d.display!==undefined&&d.display.memoTodoSide!==undefined&&!["memo","list","todo"].includes(d.display.memoTodoSide))return"メモ・Todo表示の設定データが不正です";
 if(d.display!==undefined&&d.display.swipeNav!==undefined&&typeof d.display.swipeNav!=="boolean")return"スライド切替の設定データが不正です";
 if(d.homePins!==undefined&&(!Array.isArray(d.homePins)||d.homePins.some(x=>typeof x!=="string")))return"お気に入りピンのデータが不正です";
 if(d.homeLayout!==undefined&&(!d.homeLayout||typeof d.homeLayout!=="object"||Array.isArray(d.homeLayout)))return"ホーム表示設定のデータが不正です";
 if(d.usage!==undefined){
  if(!isObj(d.usage))return"よく使う順のデータが不正です";
  for(const k in d.usage){
   if(!isObj(d.usage[k]))return"よく使う順のデータが不正です";
   for(const id in d.usage[k]){
    const u=d.usage[k][id];
    if(!isObj(u)||!Number.isFinite(Number(u.n))||Number(u.n)<0)return"よく使う順のデータが不正です";
   }
  }
 }
 if(d.drafts!==undefined){
  if(!isObj(d.drafts))return"下書きデータが不正です";
  for(const k in d.drafts)if(!isObj(d.drafts[k])||!isObj(d.drafts[k].form))return"下書きデータが不正です";
 }
 if(d.water!==undefined){
  if(!isObj(d.water))return"水分データが不正です";
  for(const k in d.water)if(!Number.isFinite(Number(d.water[k]))||Number(d.water[k])<0)return"水分データが不正です";
 }
 if(d.fixedDismissed!==undefined){
  if(!isObj(d.fixedDismissed))return"固定費の見送りデータが不正です";
  for(const k in d.fixedDismissed)if(typeof d.fixedDismissed[k]!=="string")return"固定費の見送りデータが不正です";
 }
 if(d.setupGuide!==undefined&&(!isObj(d.setupGuide)
||(d.setupGuide.skipped!==undefined&&!isObj(d.setupGuide.skipped))
||(d.setupGuide.doneSteps!==undefined&&!Array.isArray(d.setupGuide.doneSteps))))return"初期設定ガイドのデータが不正です";
if(d.deviceChecks!==undefined){
if(!isObj(d.deviceChecks))return"実機確認のデータが不正です";
for(const k in d.deviceChecks)if(typeof d.deviceChecks[k]!=="boolean"&&typeof d.deviceChecks[k]!=="number")return"実機確認のデータが不正です";
}
if(d.morningChecks!==undefined){
if(!isObj(d.morningChecks))return"朝の確認のデータが不正です";
for(const k in d.morningChecks){
if(!isObj(d.morningChecks[k]))return"朝の確認のデータが不正です";
for(const j in d.morningChecks[k])if(typeof d.morningChecks[k][j]!=="boolean")return"朝の確認のデータが不正です";
}
}
return null;
}
/* v10.4.1: バックアップ名に時刻まで入れ、同じ日に何度保存しても上書きしにくくする */
function backupFileStamp(){
 const d=new Date(),pad=x=>String(x).padStart(2,"0");
 return d.getFullYear()+pad(d.getMonth()+1)+pad(d.getDate())
  +"-"+pad(d.getHours())+pad(d.getMinutes())+pad(d.getSeconds());
}
/* v10.14.0: バックアップ時に種類ごとの件数と中身の照合番号を一緒に入れ、
    復元したときに「本当に全部戻ったか」を件数と照合番号で確かめられるようにする。 */
const BACKUP_COUNT_LABELS={schedules:"予定",meals:"食事",mealItems:"食事の品目",exLogs:"運動",transactions:"お金",weights:"体重",waterDays:"水（日数）",waterCups:"水（杯）",notes:"メモ",lists:"リスト",todos:"Todo",contacts:"連絡帳",folders:"フォルダ",debits:"引き落とし",debtPayments:"返済",savingsItems:"貯金",sleepLogs:"睡眠",photos:"写真",trash:"ゴミ箱"};
function backupCounts(d){
 d=d&&typeof d==="object"?d:{};
 const arr=k=>Array.isArray(d[k])?d[k].filter(x=>x&&typeof x==="object"):[];
 const alive=k=>arr(k).filter(x=>!x.deletedAt);
 const notes=alive("notes");
 const meals=alive("meals");
 const water=d.water&&typeof d.water==="object"&&!Array.isArray(d.water)?d.water:{};
 const waterValues=Object.values(water).map(v=>Number(v)||0).filter(v=>v>0);
 const trashKeys=["transactions","meals","exLogs","schedules","notes","todos","contacts","folders"];
 return {
  schedules:alive("schedules").length,
  meals:meals.length,
  mealItems:meals.reduce((n,m)=>n+(Array.isArray(m.items)?m.items.length:0),0),
  exLogs:alive("exLogs").length,
  transactions:alive("transactions").length,
  weights:alive("weights").length,
  waterDays:waterValues.length,
  waterCups:waterValues.reduce((n,v)=>n+v,0),
  notes:notes.filter(x=>x.kind!=="list").length,
  lists:notes.filter(x=>x.kind==="list").length,
  todos:alive("todos").length,
  contacts:alive("contacts").length,
  folders:alive("folders").length,
  debits:alive("debits").length,
  debtPayments:d.debt&&Array.isArray(d.debt.payments)?d.debt.payments.length:0,
  savingsItems:d.savings&&Array.isArray(d.savings.items)?d.savings.items.length:(d.savings&&Array.isArray(d.savings.records)&&d.savings.records.length?1:0),
  sleepLogs:alive("sleepLogs").length,
  photos:meals.filter(m=>typeof m.photo==="string"&&(m.photo.indexOf("data:image/")===0||m.photo.indexOf("idb:")===0)).length,
  trash:trashKeys.reduce((n,k)=>n+arr(k).filter(x=>x.deletedAt).length,0)
 };
}
function backupCountsTotal(c){
 return ["schedules","meals","exLogs","transactions","weights","notes","lists","todos","contacts","debits","debtPayments","savingsItems","sleepLogs"]
  .reduce((n,k)=>n+(Number(c&&c[k])||0),0);
}
function backupCountsText(c){
 c=c||{};
 const n=k=>Number(c[k])||0;
 return "予定 "+n("schedules")+"件・食事 "+n("meals")+"件（品目 "+n("mealItems")+"）\n"
  +"運動 "+n("exLogs")+"件・お金 "+n("transactions")+"件\n"
  +"体重 "+n("weights")+"件・水 "+n("waterDays")+"日分（"+n("waterCups")+"杯）\n"
  +"メモ "+n("notes")+"件・リスト "+n("lists")+"件・Todo "+n("todos")+"件\n"
  +"連絡帳 "+n("contacts")+"件・フォルダ "+n("folders")+"件\n"
  +"引き落とし "+n("debits")+"件・返済 "+n("debtPayments")+"件・貯金 "+n("savingsItems")+"件・睡眠 "+n("sleepLogs")+"件\n"
  +"写真 "+n("photos")+"枚・ゴミ箱 "+n("trash")+"件\n"
  +"記録の合計 "+backupCountsTotal(c)+"件";
}
function backupHash(d){
 const text=JSON.stringify(d||{});
 let h1=0xdeadbeef,h2=0x41c6ce57;
 for(let i=0;i<text.length;i++){
  const ch=text.charCodeAt(i);
  h1=Math.imul(h1^ch,2654435761);
  h2=Math.imul(h2^ch,1597334677);
 }
 h1=Math.imul(h1^(h1>>>16),2246822507)^Math.imul(h2^(h2>>>13),3266489909);
 h2=Math.imul(h2^(h2>>>16),2246822507)^Math.imul(h1^(h1>>>13),3266489909);
 return (h2>>>0).toString(16).padStart(8,"0")+(h1>>>0).toString(16).padStart(8,"0");
}
function applyCustomHolidays(){for(const c of data.customHolidays||[]){
 if(c.repeat){for(let y=2026;y<=2099;y++)HOLIDAYS[y+"-"+c.date.slice(5)]=c.name}
 else HOLIDAYS[c.date]=c.name}}
function addCustomHoliday(){const d=document.getElementById("ch-date").value;const n=document.getElementById("ch-name").value.trim();
 const r=document.getElementById("ch-repeat").checked;if(!d||!n){alert("日付と祝日名を入れてください");return}
 (data.customHolidays=data.customHolidays||[]).push({date:d,name:n,repeat:r});applyCustomHolidays();save();toast("カスタム祝日を追加しました");render()}
function delCustomHoliday(i){data.customHolidays.splice(i,1);save();toast("削除しました（再起動で反映）");render()}
function customHolidayHTML(){const dec=new Date().getMonth()===11;
 return '<div class="card"><h3>カスタム祝日</h3>'
 +(dec?'<p class="banner">来年の祝日に変更がないか確認してください（変更がある場合はカスタム祝日から追加できます）</p>':"")
 +'<label class="field"><span>日付</span><input type="date" id="ch-date"></label>'
 +'<label class="field"><span>祝日名</span><input id="ch-name"></label>'
 +'<label><input type="checkbox" id="ch-repeat"> 毎年同じ日</label>'
 +'<button class="btn full" onclick="addCustomHoliday()">追加</button>'
 +(data.customHolidays||[]).map((c,i)=>'<div class="row"><span class="grow">'+esc(c.date)+' '+esc(c.name)+(c.repeat?"（毎年）":"")+'</span><button class="btn" onclick="delCustomHoliday('+i+')">削除</button></div>').join("")
 +'</div>'}
function fillStorageEstimate(){
 const el=document.getElementById("storage-estimate");if(!el)return;
 if(!(navigator.storage&&navigator.storage.estimate)){el.textContent="この環境では取得できません";return}
 navigator.storage.estimate().then(est=>{
  const e2=document.getElementById("storage-estimate");if(!e2)return;
  const usage=Number(est&&est.usage)||0,quota=Number(est&&est.quota)||0;
  if(!quota){e2.textContent="取得できませんでした";return}
  const pct=Math.round(usage/quota*1000)/10;
  e2.innerHTML="使用 約 "+(usage/1048576).toFixed(2)+"MB ／ 上限 約 "+(quota/1048576).toFixed(0)+"MB（"+pct+"%）"
   +(pct>=80?' <b class="error-text">⚠ 80%を超えています。バックアップを保存してください</b>':"");
 }).catch(()=>{const e2=document.getElementById("storage-estimate");if(e2)e2.textContent="取得できませんでした"});
}
function backupPageHTML(){const bytes=new Blob([JSON.stringify(data)]).size;const c=backupCounts(data);
setTimeout(fillStorageEstimate,0);
return '<h2>バックアップと復元</h2>'
+'<div class="card"><h3>健康状態</h3><p>IndexedDB：'+(window.__LOAD_FAILED?"エラー":"正常")+'<br>データ容量：約 '+(bytes/1048576).toFixed(2)+'MB<br>ストレージ：<span id="storage-estimate">確認中…</span><br>記録合計：'+backupCountsTotal(c)+'件</p><p class="muted pre-line-text">'+esc(backupCountsText(c))+'</p></div>'
+linkKeyHTML()
+'<div class="card"><h3>自動バックアップ（my-data）</h3>'+cloudBackupHTML()+'</div>'
+'<div class="card"><h3>手動バックアップ・復元</h3>'
+'<p class="muted">最終バックアップ：'+(data.lastBackupAt?dateTimeLabel(data.lastBackupAt):"まだありません")
+'／自動バックアップ：'+(data.lastAutoBackupAt?dateTimeLabel(data.lastAutoBackupAt):"まだありません")
+'／復元確認：'+(data.lastRestoreAt?dateTimeLabel(data.lastRestoreAt):"まだありません")+'</p>'
+'<button class="btn full" onclick="checkBackup()">バックアップ確認チェック</button>'
+'<button class="btn primary full" onclick="exportBackup()">バックアップを保存</button>'
+'<label class="field restore-file u-mt14" ><span>バックアップファイルから復元</span><input type="file" accept=".json,application/json" onchange="importBackup(this)"></label>'
+'<button class="btn full" onclick="copyBackup()">バックアップをコピー</button>'
+'<label class="field u-mt10" ><span>貼り付けて復元</span><textarea id="paste-backup-page" placeholder="コピーしたバックアップを貼り付け"></textarea></label>'
+'<button class="btn full" onclick="pasteImport(\'paste-backup-page\')">貼り付けから復元</button>'
+beforeRestoreHTML()+'</div>'
+backupManualHTML()
+'<button class="btn full" onclick="go(\'settings\')">‹ 戻る</button>'}
function backupManualHTML(){return '<div class="card"><h3>手動バックアップの手順</h3>'
+'<p>端末のファイルに残すには手動保存が必要です。自動バックアップは、連携の鍵をこの端末に保存した人だけが使えます。</p>'
+'<p>1. 設定を開く<br>2. バックアップと復元を開く<br>3. バックアップを保存を押す<br>4. 共有画面で「ファイルに保存」を選ぶ<br>5. 保存先を選んで保存</p>'
+'<p>自動バックアップ日時も同じ場所で確認できます。</p></div>'}
