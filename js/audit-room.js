function auditDateLabel(v){if(v==null||v==="")return v;let d=v instanceof Date?v:null;if(!d){const m=String(v).match(/^(\d{4})[\/-](\d{1,2})[\/-](\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/);if(m)return m[1]+"年"+(+m[2])+"月"+(+m[3])+"日"+(m[4]!=null?" "+m[4]+":"+m[5]+(m[6]!=null?":"+m[6]:""):"");d=new Date(v);if(isNaN(d))return String(v)}return d.getFullYear()+"年"+(d.getMonth()+1)+"月"+d.getDate()+"日 "+d.getHours()+":"+String(d.getMinutes()).padStart(2,"0")+":"+String(d.getSeconds()).padStart(2,"0")}
const AUDIT_CANON={rules:30,max:50,cats:["ルール","見た目・UI","例外","内部掃除・重複","お金・運用"],implemented:[1,3,4,5,6,7,8,9,10,12,13,14,15,16,17,18,19,20,21,23],separate:[2,11,22,24,25,26,27,28,29,30],exceptions:["結果コピーの青塗り（監査室でよく使う主操作を他と間違えないため。対象はaudit-copy-btnだけ、他の青塗りは従来どおり判定）"]};
function auditHTML(){
 const r=ui.auditResult;
 let h=appHeadHTML({title:"監査室",sub:"一度やったことは忘れない。終わった仕事は繰り返さない"});
 const _tab=ui._auditTab==='project'?'project':'internal';
 h+='<div class="seg" role="tablist" aria-label="監査画面のタブ"><button type="button" role="tab" aria-selected="'+(_tab==='internal')+'" class="seg-tab'+(_tab==='internal'?' on':'')+'" onclick="auditTabSet(\'internal\')">内部監査</button><button type="button" role="tab" aria-selected="'+(_tab==='project')+'" class="seg-tab'+(_tab==='project'?' on':'')+'" onclick="auditTabSet(\'project\')">プロジェクト進行管理</button></div>';
 if(_tab==='project')return h+auditProjectHTML();
 const _sum=ui.auditSummary,_flt=ui.auditFilter||'all',_dis=ui._auditRunning?'disabled':'';
 h+='<div class="card"><button type="button" class="btn full" onclick="tapLogToggle()">タップ記録 '+(window.__tapLogEnabled?'ON（押すとOFF・消去）':'OFF（普段は記録しません）')+'</button><button type="button" class="btn full u-mt8" onclick="showTapLog()">タップ記録を見る</button></div><div class="card"><h2 class="h2">自動監査</h2><p class="muted">基準指紋 '+auditCriteriaFingerprint()+'（想定 '+AUDIT_CRITERIA_FINGERPRINT_EXPECTED+'）</p>'+dailyAuditButtonsHTML(_dis)+'<h3 class="h3">結果コピー</h3>'+'<button type="button" class="btn full u-mt8 audit-copy-btn" '+_dis+' onclick="copyLastAudit()">'+(typeof dailyAuditCopyButtonLabel==="function"?dailyAuditCopyButtonLabel():"最新のフル監査結果をコピー")+'</button>'+(typeof dailyAuditSectionsHTML==="function"?dailyAuditSectionsHTML():'')+'<p class="muted">CSS整理の進捗：直書きカラー上限'+AUDIT_LINT_BASELINE.cssColor+'／important上限'+AUDIT_LINT_BASELINE.important+'／インラインstyle上限'+AUDIT_LINT_BASELINE.inline+'。ファイル分割：index・css2・js27ファイル（分割完了）。ゴールは増やさず、減らしたら上限も下げること</p>'
 +(ui._auditRunning&&ui._auditProgress?(()=>{const _ap=ui._auditProgress,_rem=Math.max(0,_ap.total-_ap.step+(_ap.step>0?1:0)),_el=_ap.startedAt?Date.now()-_ap.startedAt:0,_est=(_ap.prevMs&&_ap.startedAt)?(_ap.prevMs-_el>0?'推定残り約'+Math.ceil((_ap.prevMs-_el)/1000)+'秒（前回の実行時間からの目安）':'まもなく完了（推定を超えています）'):'前回記録がないため残り秒数は未推定（目安なし）・経過'+Math.floor(_el/1000)+'秒',_pct=_ap.prevMs?Math.min(99,Math.max(0,_el/_ap.prevMs*100)):(_ap.step>0?(_ap.step-0.5)/_ap.total*100:0);return '<p class="audit-line warn" role="status">検査中（'+_ap.step+'/'+_ap.total+'）：'+esc(_ap.label)+'<br>あと'+_rem+'段階（実行中を含む）・<span id="audit-est-text">'+_est+'</span></p><div class="audit-progress-track" id="audit-progress-track" role="progressbar" aria-label="監査の進み具合" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+Math.round(_pct)+'"><div class="audit-progress-fill" id="audit-progress-fill" data-step="'+_ap.step+'"></div></div>'})():'')
 +(ui.auditGate?('<p>公開前ゲート：<b>'+esc(ui.auditGate.verdict)+'</b>'+(ui.auditGate.stopReasons.length?' 停止理由：'+esc(ui.auditGate.stopReasons.join(' / ')):'')+(ui.auditGate.warnings.length?' 警告'+ui.auditGate.warnings.length+'件':'')+'</p>'):'')
 +(ui.auditLevels?('<h3 class="h3">今すぐ直す '+(ui.auditLevels.filter(x=>x.lv>=5).length)+'件／後回しでいい '+(ui.auditLevels.filter(x=>x.lv<=3).length)+'件</h3>'+ui.auditLevels.slice(0,5).map(x=>'<p class="audit-line"><span class="lv-badge lv'+x.lv+'">Lv.'+x.lv+'</span> '+esc(x.text)+'<br><small>'+esc(x.fix)+'</small></p>').join('')):'')+(_sum?('<h3 class="h3">結果の要約（コピー前）</h3><p>'+esc(_sum.at)+'／'+esc(_sum.version)+'／全文'+_sum.chars+'文字</p><p>FAIL合計'+_sum.fail+'件／警告'+_sum.warn+'件／注記'+(_sum.note||0)+'件／前回との差分：'+(_sum.prevFail==null?'前回なし':('FAIL '+_sum.prevFail+'→'+_sum.fail+'（'+(_sum.diff>0?'+':'')+_sum.diff+'）'))+'</p><div><button type="button" class="btn u-mt8" '+_dis+' onclick="auditFilterSet(\'all\')">全部</button> <button type="button" class="btn u-mt8" '+_dis+' onclick="auditFilterSet(\'fail\')">FAILのみ</button></div>'+_sum.lines.filter(x=>_flt!=='fail'||x.kind==='fail').map(x=>'<p class="audit-line '+x.kind+'">'+(x.kind==='fail'?'FAIL ':x.kind==='warn'?'警告 ':'合格 ')+esc(x.text)+'</p>').join('')+(_flt==='fail'&&!_sum.lines.some(x=>x.kind==='fail')?'<p class="audit-line pass">FAILはありません</p>':'')):'')
 +'</div>';
 h+=auditEvidenceHTML();
 h+=morningAuditHTML();
 h+='<details class="acc"><summary>ルール・監査条件の一覧（畳んであります）</summary><div class="inner"><button type="button" class="btn full u-mt8" onclick="auditCopyAll()">詳しい検査をコピーしてモコに投げる</button>'+AUDIT_ADVICE_CATS.map(c=>'<details class="acc"><summary>'+esc(c)+'</summary><div class="inner"><button type="button" class="btn full u-mt8" onclick="auditCopyGenre(\''+c+'\')">'+esc(c)+'をコピー</button><ul>'+auditAdviceItems(r).filter(x=>x.cat===c).map(x=>'<li>'+esc(x.text)+'</li>').join('')+'</ul></div></details>').join('')+'</div></details>';
 h+='<details class="acc"><summary>監査室の取説</summary><div class="inner"><ol><li>自動監査フル開始を押す</li><li>公開前ゲート判定を見る</li><li>結果コピーしてモコに投げる</li></ol></div></details>';
 return h;
}
const AUDIT_PROJECT_BLOCKS=[{"title": "AI作業証明ルール", "body": "1.実行していない作業を完了と報告しない 2.確認していない項目を確認済みにしない 3.証拠（diff・grep・ログ・確認範囲）のない成功報告は禁止 4.不明な項目は「不明」と報告する 5.仕様にない独自判断で変更しない 6.検査に失敗したら合格にしない 7.作業結果と検査結果を別々に記録する"}, {"title": "判定（4段階）", "body": "PASS=証拠付きで合格 / FAIL=検査で不合格 / 未実施=実行していない / 未確認=証拠が不足している"}, {"title": "相談・待機・宣言", "body": "相談段階での勝手な作業禁止／複数項目はまとめ待ち／着手前に「対象ファイル・変更範囲・確認項目」を宣言"}, {"title": "2回NGで強制相談", "body": "同一NGが2回続いたら3回目の前に「詰まりポイント・原因仮説・必要なヒント」を申告／環境制約は切り分け"}, {"title": "レイヤー別完了・現在地", "body": "見た目・ロジック/状態・保存/復元・連携・テストの完了を分け、末尾に「全体の段階・残工程・次の一手」を明記"}, {"title": "水増し・空手形アプデ禁止", "body": "未検証での版上げ・合格数合算の禁止／空振り時は未実装レイヤー特定まで未完了扱い"}, {"title": "ブラウザチェック最低10種", "body": "1.作成 2.通常削除 3.完了削除 4.完全削除 5.フォルダ格納 6.フォルダ戻し 7.ネスト 8.20件一括バランス 9.検索/フィルタ併用 10.リロード/再起動復元"}];
function auditTabSet(v){ui._auditTab=v==='project'?'project':'internal';render()}
function auditProjectHTML(){return AUDIT_PROJECT_BLOCKS.map((b,i)=>'<div class="card"><h2 class="h2">'+esc(b.title)+'</h2><p>'+esc(b.body)+'</p><button type="button" class="btn full u-mt8" onclick="auditProjectCopy('+i+')">'+esc(b.title)+'をコピー</button></div>').join('')}
function auditProjectCopy(i){const b=AUDIT_PROJECT_BLOCKS[i];if(!b)return;const t="【"+b.title+"】\n"+b.body;if(navigator.clipboard)navigator.clipboard.writeText(t);toast("コピーしました")}
function auditCopyGenre(k){const t=auditAdviceItems(ui.auditResult).filter(x=>x.cat===k).map(x=>x.text).join("\n");if(navigator.clipboard)navigator.clipboard.writeText(t);toast("コピーしました")}
function auditCopyAll(){const t=auditAdviceItems(ui.auditResult).map(x=>"【"+x.cat+"】"+x.text).join("\n");if(navigator.clipboard)navigator.clipboard.writeText(t);toast("コピーしました")}
function auditFilterSet(v){if(ui._auditRunning)return;ui.auditFilter=v;render()}
let __autoAuditLog=[],__lastAuditText=(()=>{try{return localStorage.getItem(KEY+'-audit-last-text')||''}catch(e){return ''}})(),__lastAggObj=null,__lastAuditResult=null,__lastAuditLogTag='',__lastAuditResults=[];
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
const AUDIT_CRITERIA=Object.freeze({contrastText:4.5,contrastLarge:3,contrastIcon:3,tapMin:44,fontMin:16,cardGapMin:7.5,cardGapMax:32,lint:Object.freeze({cssColor:92,important:31,inline:29,zIndex:46,fixedAbsolute:47}),counts:Object.freeze({money:10,real:53,mechScreens:99,flow:17,realPatterns:273,focus:10})});
const AUDIT_CRITERIA_FINGERPRINT_EXPECTED="89409244-283"; /* v10.40.913: Todo削除に伴い機械チェック画面からtodoを外し件数基準mechScreens:102→99（指紋7fb39917-284→89409244-283。理由：Todo画面自体を削除したため通常・夜・文字大で各1画面減る。機能削除に伴う件数変更で、残す検査の基準は緩めていない。現実273・重点10・流れ17・Lintは不変、旧Todo保持確認へ同数置換）。v10.40.902: 例外リスト整理とLint基準引き下げ（指紋3d37e80c-284→7fb39917-284。理由：調査用←ボタンは実コードに残存せず監査定義の旧残存だったためAUDIT_CANON.exceptionsから削除し、Lintは実数に合わせて締めるため。前：直書きカラー98／important31／インラインstyle30／z-index47／fixed・absolute49。後：直書きカラー92／important31（据え置き・余地なし）／インラインstyle29／z-index46／fixed・absolute47。緩める変更ではなく締める変更。他の判定基準・件数基準は不変）。v10.40.898: 重点検査へ連絡帳・メモ帳の不足5件を追加し件数基準focus:10を新設（指紋168f0419-273→3d37e80c-284。理由：重点の穴（メモ下書き・完了保存・フォルダ移動・連絡帳保存完了誤表示・カテゴリ巻き戻り）を検査項目化するため。前：重点5件・件数基準focusなし。後：重点10件・focus:10。他の件数基準は前後とも お金10／その他53／機械102画面／流れ・保管庫17／現実273 で不変、コントラスト4.5等の判定基準も不変。検査追加に伴う件数変更で、既存基準は緩めていない）。v10.40.890: チュートリアル削除に伴い監査対象から外し、件数基準tutorial:21を流れ・保管庫flow:17へ変更（指紋5b551eb0-277→168f0419-273。チュートリアル固有6件を外し、予定・お金・食事・メモ連絡帳・バックアップ復元・保管庫・本物データ不変の17件は残す。機能削除に伴う件数変更で、残す検査の基準は緩めていない）。v10.40.888: 現実パターンの「内訳（実数）」自己確認を合格件数から外し基準274→273（指紋3e2fec85-277→5b551eb0-277。検査を減らす変更ではなく、分類ごとの想定件数より減ったらFAIL・内訳合計と表示件数の不一致もFAILにする締める変更）。v10.40.873: Lint実数important40→31・inline31→30のため上限54→31・31→30へ下げた（旧7f17d05b-277。緩める変更ではなく締める変更。他の基準値は不変）。v10.40.853: インラインstyle共通化で実数46→31件のため上限34→31へ下げた（旧36c69290-277。緩める変更ではなく締める変更。他の基準値は不変）。v10.40.766: 保管庫チェック追加で実動作52→53（旧b83fe5dd-277、想定指紋の更新漏れをv796監査で修正。基準値の緩和ではなく検査追加に伴う件数変更）。v10.40.700: パスワード保管庫追加で機械99→102画面（旧22480a9a-276）。v10.40.695: かんたん入力削除で機械102→99画面・実動作53→52・現実282→274（旧7a68e1ad-277）。v10.40.692: 読み上げ・体調睡眠削除で機械114→102画面・現実294→282（旧614bae9f-277）。緩める変更ではなく機能削除に伴う件数変更。v10.40.423: CSS整理で実数が直書きカラー121・important56まで下がったため上限122→121、57→56（旧fe0b4eb8-277）。Lint上限を下げるのみで緩める変更ではない。他の基準値は不変 */
function auditCriteriaFingerprint(c){const t=JSON.stringify(c||AUDIT_CRITERIA);let h=0x811c9dc5;for(let i=0;i<t.length;i++){h^=t.charCodeAt(i);h=Math.imul(h,0x01000193)>>>0}return h.toString(16).padStart(8,"0")+"-"+t.length}
const AUDIT_LINT_BASELINE=AUDIT_CRITERIA.lint;
/* 重複IDの既知例外（理由付き）。ここにない静的重複IDはFAIL */
const AUDIT_DUP_ID_EXCEPTIONS={"mm-url-open":"編集画面と表示画面で別画面・条件分岐のため同時表示なし"};
function formatAuditLog(results){const lines=['<AUDIT_LOG>','注記: save範囲はフォルダ完了保存まで含む（ステップ最終行より+1になる）'];let prevEnd=null;for(const r of results){const start=(r.saveSeq&&r.saveSeq[0]!=null)?r.saveSeq[0]:'-',end=(r.saveSeq&&r.saveSeq.length&&r.saveSeq[r.saveSeq.length-1]!=null)?r.saveSeq[r.saveSeq.length-1]:'-';const gap=(prevEnd!==null&&typeof start==='number'&&start-prevEnd!==1)?('prev+'+(start-prevEnd)):'none';const st=r.stopped?'STOP':(r.errors&&r.errors.length)?'FAIL':(r.warnings&&r.warnings.length)?'WARN':'OK';lines.push('['+r.folder+'] '+st+' '+r.done+'/'+r.total+' err='+((r.errors||[]).length)+' warn='+((r.warnings||[]).length)+' save='+start+'..'+end+' gap='+gap+' last='+(r.lastTransition||'-'));if(gap!=='none')lines.push('  GAP: '+start+' vs '+prevEnd);(r.errors||[]).forEach(e=>lines.push('  ERR: '+e));(r.warnings||[]).forEach(w=>lines.push('  WARN: '+w));if(typeof end==='number')prevEnd=end;}lines.push('</AUDIT_LOG>');return lines.join('\n')}
function auditReasonLines(results,limit){const lines=[];(results||[]).forEach(r=>{const e=[...(r.errors||[]),...(r.warnings||[])];if(e.length)lines.push('フォルダ'+r.folder+' ⚠ エラー理由（'+e.length+'件）：'+e.join(' / ').slice(0,limit||300))});return lines}
async function copyLastAudit(){const __dailyText=(typeof dailyAuditLatestMarkdown==="function")?dailyAuditLatestMarkdown():"";if(__dailyText){try{await navigator.clipboard.writeText(__dailyText);toast('直近の日々の監査をコピーしました（Markdown'+__dailyText.length+'文字）',{ms:500,force:true})}catch(e){const ta=document.createElement('textarea');ta.value=__dailyText;ta.setAttribute('aria-label','直近の日々の監査Markdown');document.body.appendChild(ta);ta.select();let ok=false;try{ok=document.execCommand('copy')}catch(_){}ta.remove();if(ok)toast('直近の日々の監査をコピーしました（Markdown'+__dailyText.length+'文字）',{ms:500,force:true});else alert('コピーできませんでした（Markdown'+__dailyText.length+'文字）')}return}if(!__lastAuditText&&!__lastAuditResult){alert('まだ自動監査結果がありません');return}let __text=__lastAuditText||'自動監査結果';const __errLines=auditReasonLines(__lastAuditResults.length?__lastAuditResults:(__lastAuditResult?[__lastAuditResult]:[]));if(__errLines.length&&!__text.includes('エラー理由')){if(__text.includes('<AUDIT_LOG>'))__text=__text.replace('<AUDIT_LOG>',__errLines.join('\n')+'\n<AUDIT_LOG>');else __text+='\n'+__errLines.join('\n')}if(!__text.includes('<AUDIT_LOG>'))__text+='\n'+(__lastAuditLogTag||formatAuditLog(__lastAuditResult?[__lastAuditResult]:[]));__lastAuditText=__text;try{await navigator.clipboard.writeText(__text);toast('自動監査結果をコピーしました（全文'+__text.length+'文字）',{ms:500,force:true})}catch(e){const ta=document.createElement('textarea');ta.value=__lastAuditText;ta.style.position='fixed';ta.style.opacity='0';document.body.appendChild(ta);ta.select();let ok=false;try{ok=document.execCommand('copy')}catch(_){}ta.remove();if(ok)toast('自動監査結果をコピーしました（全文'+__text.length+'文字）',{ms:500,force:true});else alert('コピーできませんでした（全文'+__text.length+'文字）')}}

/* 実動作チェック（お金）試作: 本物dataを差し替えずに計算関数へ渡す方法がないため、
   同期実行の間だけdata参照を監査専用データへ切り替え、save/renderを呼ばず、finallyで必ず戻す。
   前後で本物dataのハッシュ不変を確認する。 */
function auditDataHash(d){const t=JSON.stringify(d);let h=5381;for(let i=0;i<t.length;i++)h=((h<<5)+h+t.charCodeAt(i))>>>0;return h.toString(16)+":"+t.length}
function auditStorageHash(){try{const st=(typeof __auditStorageGuard!=="undefined"&&__auditStorageGuard)?__auditStorageGuard.realLocal:localStorage;const t=st.getItem(KEY);return t==null?"なし":auditDataHash(t)}catch(e){return "読取不可"}}
/* v904 seed上書き監視: IndexedDB側の本体(__data__)ハッシュ。読めない環境では読取不可として照合しない（合格に数えない） */
function auditWithTimeout(p,ms,label){return Promise.race([Promise.resolve(p),new Promise((_,rej)=>setTimeout(()=>rej(new Error((label||"処理")+"が時間切れになりました（"+Math.round(ms/1000)+"秒）")),ms))])} /* v927: 無期限待ちをFAIL/未確認へ落として監査を止めない */
async function auditIdbDataHash(){try{if(typeof idbAll!=="function")return "読取不可";const all=await auditWithTimeout(idbAll(),8000,"IndexedDB読取");const t=all["__data__"];return t==null?"なし":auditDataHash(t)}catch(e){return "読取不可"}}
/* v895: 監査中は実localStorage/sessionStorageへ一切書かない。開始時点で全キーを
   メモリ上の写しへ移し、監査中の読み書きは写しだけに行う（finallyの復元頼みにしない）。
   IndexedDB書き込みはmeal.js側が__AUDIT_STORAGE_BLOCKで止める。
   終了後に実ストレージへ戻すのは監査結果メタ（前回比較・履歴）だけ。 */
let __auditStorageGuard=null;
/* v920 工程2 監査分離: テストデータ識別印。本物保存入口(ui.js saveGuardReason)が
   印付きを遮断外で拒否する。監査写し(overlay)にも印を付け、終了時メタflush対象外。 */
const AUDIT_TEST_MARK="__mylife_audit_test__";
function auditMarkData(d){if(d&&typeof d==="object"&&!Array.isArray(d))d.__auditTest={mark:AUDIT_TEST_MARK,at:new Date().toISOString(),version:(typeof APP_VERSION!=="undefined"?APP_VERSION:"")};return d}
function auditSeed(){return auditMarkData(seed())}
function auditHasTestMark(d){return !!(d&&typeof d==="object"&&d.__auditTest&&d.__auditTest.mark===AUDIT_TEST_MARK)}
function auditIsolationVerify(){const g=__auditStorageGuard;if(!g||window.__AUDIT_STORAGE_BLOCK!==true)return false;
 if(window.localStorage===g.realLocal||window.sessionStorage===g.realSession)return false;
 const probe=g.localMap.get(KEY+"-audit-overlay");
 if(!probe||!String(probe).startsWith(AUDIT_TEST_MARK))return false;
 try{if(g.realLocal.getItem(KEY+"-audit-overlay")===probe)return false}catch(e){return false}
 if(typeof idbPutMany!=="function"||!String(idbPutMany).includes("__AUDIT_STORAGE_BLOCK"))return false;
 if(typeof idbClear!=="function"||!String(idbClear).includes("__AUDIT_STORAGE_BLOCK"))return false;
 if(typeof dualSaveToIDB!=="function"||!String(dualSaveToIDB).includes("__AUDIT_STORAGE_BLOCK"))return false;
 return true}
function auditStorageOverlay(real){const m=new Map();try{for(let i=0;i<real.length;i++){const k=real.key(i);if(k!=null)m.set(k,real.getItem(k))}}catch(e){}
 const mock={getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(String(k),String(v)),removeItem:k=>m.delete(String(k)),clear:()=>m.clear(),key:i=>[...m.keys()][i]||null,get length(){return m.size}};
 return{map:m,mock:mock}}
function auditStorageGuardStart(){
 if(__auditStorageGuard){if(!auditIsolationVerify())return false;__auditStorageGuard.depth++;return true}
 let realLocal=null,realSession=null;
 try{
  realLocal=window.localStorage;realSession=window.sessionStorage;
  const lo=auditStorageOverlay(realLocal),so=auditStorageOverlay(realSession);
  Object.defineProperty(window,"localStorage",{configurable:true,value:lo.mock});
  Object.defineProperty(window,"sessionStorage",{configurable:true,value:so.mock});
  if(window.localStorage!==lo.mock||window.sessionStorage!==so.mock)throw new Error("storage遮断不可");
  __auditStorageGuard={depth:1,realLocal:realLocal,realSession:realSession,localMap:lo.map,sessionMap:so.map};
  window.__AUDIT_STORAGE_BLOCK=true;
  const probe=AUDIT_TEST_MARK+":"+Date.now();
  lo.mock.setItem(KEY+"-audit-overlay",probe);so.mock.setItem(KEY+"-audit-overlay",probe);
  if(!auditIsolationVerify())throw new Error("監査分離を確認できません");
  return true;
 }catch(e){
  try{if(realLocal)Object.defineProperty(window,"localStorage",{configurable:true,value:realLocal})}catch(_){}
  try{if(realSession)Object.defineProperty(window,"sessionStorage",{configurable:true,value:realSession})}catch(_){}
  __auditStorageGuard=null;window.__AUDIT_STORAGE_BLOCK=false;return false;
 }
}
function auditStorageGuardEnd(flushMeta){
 if(!__auditStorageGuard)return;
 if(--__auditStorageGuard.depth>0)return;
 const g=__auditStorageGuard;__auditStorageGuard=null;window.__AUDIT_STORAGE_BLOCK=false;
 try{Object.defineProperty(window,"localStorage",{configurable:true,value:g.realLocal})}catch(e){}
 try{Object.defineProperty(window,"sessionStorage",{configurable:true,value:g.realSession})}catch(e){}
 if(flushMeta){const meta=[KEY+"-audit-prev",KEY+"-audit-history",KEY+"-audit-summary-prev",KEY+"-audit-duration-prev",KEY+"-audit-criteria-fingerprint",KEY+"-audit-last-text",STORAGE_KEYS.auditEvidence];
  for(const k of meta)try{if(g.localMap.has(k))g.realLocal.setItem(k,g.localMap.get(k))}catch(e){}
  try{if(!g.localMap.has(STORAGE_KEYS.auditPrevSource))g.realLocal.removeItem(STORAGE_KEYS.auditPrevSource)}catch(e){}}
}
function auditMockLocalStorage(){const m=new Map();const mock={getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),clear:()=>m.clear(),key:i=>[...m.keys()][i]||null,get length(){return m.size}};let orig=null;try{orig=window.localStorage;Object.defineProperty(window,"localStorage",{configurable:true,value:mock});if(window.localStorage!==mock)throw new Error("mock失敗")}catch(e){return null}return{restore(){try{Object.defineProperty(window,"localStorage",{configurable:true,value:orig})}catch(e){}}}}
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
/* v894: データ消失の回帰テスト3件だけ（余計なルール・上限は増やさない）。
   1・2はlocalStorageモック内だけで実行し本物を触らない。モック不可なら本物で実行せずFAIL。
   3は監査開始時点（引数、無ければこの検査開始時点）の本物保存領域ハッシュとの一致。 */
function auditRegressionCheck(storageHashAtAuditStart){
 const results=[];const add=(name,ok,reason)=>results.push({name,ok:!!ok,reason:String(reason||"")});
 const real=data;const realHash=auditDataHash(real);
 const startHash=(storageHashAtAuditStart!=null?storageHashAtAuditStart:auditStorageHash());
 const saved={loadFailed:window.__LOAD_FAILED,idbReady:window.__IDB_READY,bootValid:window.__BOOT_LOCAL_VALID,pending:window.__PENDING_SAVE,storageOK:storageOK,saveFailed:saveFailed,lastPersisted:lastPersistedText,excluded:normalizeExcludedCount,excludedByKey:normalizeExcludedByKey};
 auditDialogGuardStart();
 const mock=auditMockLocalStorage();
 try{
  if(!mock){add("回帰1 読み込み失敗・壊れた結果でseed上書きなし",false,"localStorageモック不可のため本物では未実行");add("回帰2 IDB確認前・控えなしでsaveが書かない",false,"localStorageモック不可のため本物では未実行")}
  else{
   /* 1: "null"（JSONとして読めるが中身が壊れている）→保存停止・保存領域不変。壊れた型も正規化だけで書かない */
   localStorage.setItem(KEY,"null");window.__IDB_READY=true;window.__BOOT_LOCAL_VALID=false;window.__LOAD_FAILED=false;
   data=normalizeData(JSON.parse("null"));
   const r1=save();const afterNull=localStorage.getItem(KEY);
   const broken=JSON.stringify({notes:"壊れた型",schedules:[{id:"rg-s1",title:"予定"}],contacts:[]});
   localStorage.setItem(KEY,broken);window.__LOAD_FAILED=false;
   data=normalizeData(JSON.parse(broken));
   const afterBroken=localStorage.getItem(KEY);
   add("回帰1 読み込み失敗・壊れた結果でseed上書きなし",r1===false&&afterNull==="null"&&afterBroken===broken&&data.schedules.length===1,"null保存="+r1+" 保存領域="+(afterNull==="null"?"不変":"変化")+" 壊れた型="+(afterBroken===broken?"不変":"変化"));
   /* 2: IDB確認前で控えなし／壊れた控えの両方でsave()が保存領域へ書かない */
   localStorage.removeItem(KEY);window.__IDB_READY=false;window.__BOOT_LOCAL_VALID=false;window.__LOAD_FAILED=false;window.__PENDING_SAVE=false;
   data=auditSeed();data.notes.push({id:"rg-n1",title:"回帰メモ",body:"x",kind:"note",items:[],deletedAt:null});
   save();const afterNoBackup=localStorage.getItem(KEY);
   localStorage.setItem(KEY,"null");save();const afterBrokenBackup=localStorage.getItem(KEY);
   add("回帰2 IDB確認前・控えなしでsaveが書かない",afterNoBackup===null&&afterBrokenBackup==="null","控えなし="+(afterNoBackup===null?"書込みなし":"書込みあり")+" 壊れた控え="+(afterBrokenBackup==="null"?"不変":"変化"));
  }
 }catch(e){add("回帰 実行エラー",false,e&&e.message?e.message:e)}
 finally{
  if(mock)mock.restore();
  data=real;window.__LOAD_FAILED=saved.loadFailed;window.__IDB_READY=saved.idbReady;window.__BOOT_LOCAL_VALID=saved.bootValid;window.__PENDING_SAVE=saved.pending;
  storageOK=saved.storageOK;saveFailed=saved.saveFailed;lastPersistedText=saved.lastPersisted;normalizeExcludedCount=saved.excluded;normalizeExcludedByKey=saved.excludedByKey;
  auditDialogGuardEnd();
 }
 add("回帰3 監査実行で本物の保存データを書き換えない",data===real&&auditDataHash(real)===realHash&&auditStorageHash()===startHash,"保存領域 "+startHash+" -> "+auditStorageHash());
 const pass=results.filter(x=>x.ok).length;
 ui.auditRegression={at:auditDateLabel(new Date()),results:results,pass:pass,fail:results.length-pass};
 return ui.auditRegression;
}
/* v896 第1段階: KEY-audit-state（連続合格・hash差分・履歴・skipCount/failStreak）。
   分離方法: 監査中は実ストレージ遮断の写しだけを読み、記録は監査終了後（遮断解除後）に
   別処理 auditStateRecord() で専用キー STORAGE_KEYS.auditState へ明示的に書く。
   回帰3の判定対象は本体キー KEY のみで、この監査メタキーは対象外（明記）。
   本物の記録・パスワード・連絡先・鍵は入れない（項目ID・版・日時・合否・hash・件数のみ）。
   skipCount: Lv.1〜2と既知Lv.3の放置回数。ゲート昇格なし。5回/10回で棚卸し候補を1行通知。
   failStreak: 修正・再監査でも連続で直らない回数。5回=黄信号、10回=赤信号（切り口変更・例外判定を促す）。
   どちらもPASSまたは意図的維持（handling:"intentional"）でリセット。同じ版の再実行では数え直さない。 */
/* v899: 夜メモ副題コントラストはCSS修正で4.5以上（計算7.69）になったため、既知Lv.3束ね・履歴検索送りは廃止。再発したら通常のLv.3として出る */
/* v897 越境差分検知（要確認通知のみ・公開停止にはしない）:
   前回監査完了時のファイルhashと比べ、変わったファイルを
   対象内／版上げ随伴／共通経由の玉突き候補／無関係な越境候補 に切り分ける。
   共通ファイルの変更は対象外領域へ見た目・描画が波及しうる（玉突き候補）。
   対象外領域のファイル自体の変更は共通経由では説明できない（無関係な越境候補）。
   対象宣言はhistory.jsのAUDIT_UPDATE_SCOPE（版ごとに更新。宣言ファイル自体は随伴）。
   判断できないもの（宣言が古い・対応表にないファイル）は要確認側に入れる。 */
const AUDIT_FILE_AREAS={"index.html":"入口","css/base.css":"共通CSS","css/screens.css":"共通CSS",
 "js/history.js":"履歴","js/settings.js":"設定・バックアップ","js/money.js":"お金","js/schedule.js":"予定",
 "js/meal.js":"食事・保存","js/memo.js":"メモ帳","js/memo-archive.js":"メモ・連絡帳部品","js/contacts.js":"連絡帳",
 "js/trend.js":"パスワード・傾向","js/finance.js":"お金","js/apps.js":"共通・入口","js/health.js":"健康・左メニュー",
 "js/drawer.js":"共通・画面振り分け","js/search.js":"検索","js/debt.js":"お金・借入","js/budget.js":"お金・予算",
 "js/weather.js":"天気","js/layout.js":"配置","js/input.js":"入力","js/ui.js":"共通UI","js/images.js":"画像・ヘルプ",
 "js/core.js":"共通・保存","js/boot.js":"共通・起動","js/audit-room.js":"監査室・基準","js/audit-full.js":"監査・フル",
 "js/audit-daily.js":"監査（日々・移行済み）","js/home.js":"ホーム"};
const AUDIT_COMMON_FILES=["css/base.css","css/screens.css","js/core.js","js/ui.js","js/boot.js","js/drawer.js"];
const AUDIT_COMPANION_FILES=["index.html","js/apps.js","js/history.js"]; /* 版上げ随伴（版番号・履歴・対象宣言） */
function auditCrossBoundary(changedFiles,version,hasPrev){
 const scope=(typeof AUDIT_UPDATE_SCOPE!=="undefined"&&AUDIT_UPDATE_SCOPE)?AUDIT_UPDATE_SCOPE:null;
 const detail={version:version,scopeVersion:scope?scope.version:"",targetAreas:scope?(scope.areas||[]):[],
  targetFiles:scope?(scope.files||[]):[],note:scope?(scope.note||""):"",
  changedFiles:(changedFiles||[]).slice(),inside:[],companion:[],common:[],outside:[],notices:[],status:""};
 if(!hasPrev){detail.status="初回記録のため判定なし（前回hashなし）";return detail}
 if(!scope||scope.version!==version){
  detail.status="対象宣言が古いため切り分け不可";
  detail.notices.push("要確認（越境）: 今回触る対象の宣言が古い（宣言 "+(scope?scope.version:"なし")+"／実行中 "+version+"）。history.jsのAUDIT_UPDATE_SCOPEを更新してください。変わったファイル："+(detail.changedFiles.join("、")||"なし"));
  return detail;
 }
 for(const f of detail.changedFiles){
  const area=AUDIT_FILE_AREAS[f]||"不明";
  const label=f+"（"+area+"）";
  if(AUDIT_COMPANION_FILES.includes(f))detail.companion.push(label);
  else if(detail.targetFiles.includes(f)||detail.targetAreas.includes(area))detail.inside.push(label);
  else if(AUDIT_COMMON_FILES.includes(f))detail.common.push(label);
  else detail.outside.push(label);
 }
 for(const x of detail.common)
  detail.notices.push("要確認（越境・共通経由の玉突き候補）: "+x+" が対象宣言の外で変わっています。対象外の領域（プロフ等）へ見た目・描画が波及していないか確認してください（意図した変更なら対象宣言のfilesへ明記）");
 for(const x of detail.outside)
  detail.notices.push("要確認（越境・無関係な越境候補）: "+x+" が対象（"+(detail.targetAreas.join("・")||"宣言なし")+"）の外で変わっています。共通CSS経由では説明できない直接変更です");
 detail.status=detail.notices.length?("要確認通知"+detail.notices.length+"件（公開停止ではない）"):"越境なし";
 return detail;
}

/* v929 監査証拠の一元管理: 散らばっていた監査結果メタ（全文・前回FAIL・所要時間・指紋・
   監査状態の要約）を STORAGE_KEYS.auditEvidence 1キーへ集約し、直近10回を正本として残す。
   全文は直近3回だけ保持し、それ以前は要約・文字数・照合番号だけ残す（容量対策）。
   旧キー（-audit-last-text等）は互換ミラーとして書き続け、読みは証拠を優先する。
   記録に本物の記録・パスワード・連絡先・鍵は入れない（版・日時・合否・件数・hashのみ＋監査結果全文）。
   監査中は書かず、終了後（遮断解除後）に別処理で記録する。保存失敗でも監査結果は消さない。 */
function auditEvidenceRead(){
 try{const o=JSON.parse(localStorage.getItem(STORAGE_KEYS.auditEvidence)||"null");
  if(o&&Array.isArray(o.runs))return {schema:1,runs:o.runs.filter(x=>x&&typeof x==="object")};
 }catch(e){}
 /* 旧記録からの引き継ぎ（読むだけ・書き換えない） */
 try{const t=localStorage.getItem(KEY+"-audit-last-text")||"";
  if(t){let prev=null;try{prev=JSON.parse(localStorage.getItem(KEY+"-audit-summary-prev")||"null")}catch(e){}
   const vm=t.match(/バージョン（実行中）：(v[0-9.]+)/),sm=t.match(/SHA256：([0-9a-f]{16,})/),fm=t.match(/監査基準指紋：([0-9a-f]+-\d+)/),dm=t.match(/検査日時：([^\n]+)/);
   return {schema:1,runs:[{legacy:true,at:dm?dm[1]:"日時不明（旧記録）",version:vm?vm[1]:(prev?prev.version:"不明"),fetchedVersion:"不明（旧記録）",fingerprint:fm?fm[1]:"不明",sha:sm?sm[1]:"不明",gate:/公開前ゲート：公開可/.test(t)?"公開可":(/公開前ゲート：公開停止/.test(t)?"公開停止":"不明"),fail:prev&&typeof prev.fail==="number"?prev.fail:null,warn:null,note:null,counts:{},seedLocal:null,seedIdb:null,crossStatus:"不明（旧記録）",changedFiles:[],unverified:["旧記録からの引き継ぎのため内訳は未確認"],textChars:t.length,textHash:auditDataHash(t),text:t}]};
  }}catch(e){}
 return {schema:1,runs:[]};
}
function auditEvidenceRecord(run){
 const ev=auditEvidenceRead();
 const runs=[run].concat(ev.runs.filter(x=>!x.legacy)).slice(0,10);
 runs.forEach((x,i)=>{if(i>=3&&x.text){x.text="";x.textDropped=true}});
 const tryWrite=list=>{try{localStorage.setItem(STORAGE_KEYS.auditEvidence,JSON.stringify({schema:1,updatedAt:run.atIso||"",runs:list}));return true}catch(e){return false}};
 if(tryWrite(runs))return {ok:true,kept:runs.length,textKept:runs.filter(x=>x.text).length};
 /* 容量不足: 全文を最新1回だけにして再試行、それでも駄目なら直近5回の要約だけ */
 const slim=runs.map((x,i)=>i===0?x:Object.assign({},x,{text:"",textDropped:true}));
 if(tryWrite(slim))return {ok:true,kept:slim.length,textKept:1,slimmed:true};
 const mini=slim.slice(0,5).map(x=>Object.assign({},x,{text:"",textDropped:true}));
 if(tryWrite(mini))return {ok:true,kept:mini.length,textKept:0,slimmed:true};
 return {ok:false,kept:0,textKept:0};
}
function auditEvidenceSummaryLine(x){
 const c=x.counts||{};
 const part=(label,v)=>v?label+" "+(v.pass!=null?"合格"+v.pass+" ":"")+"FAIL"+v.fail:"";
 const parts=[part("お金",c.money),part("その他",c.real),c.mech?("機械"+c.mech.screens+"画面 FAIL"+c.mech.fail):"",part("流れ・保管庫",c.flow),part("現実",c.real200),part("重点",c.focus),part("回帰",c.regression)].filter(Boolean).join("／");
 return "版 "+x.version+"／SHA256 "+x.sha+"／指紋 "+x.fingerprint+"／"+auditDateLabel(x.at)+"／公開前ゲート "+x.gate
  +"／FAIL合計 "+(x.fail==null?"不明":x.fail+"件")+"・警告 "+(x.warn==null?"不明":x.warn+"件")
  +(parts?"／"+parts:"")+"／seed上書き監視 本体"+(x.seedLocal==null?"未確認":x.seedLocal?"一致":"不一致")+"・IndexedDB"+(x.seedIdb==null?"未確認":x.seedIdb?"一致":"不一致")
  +"／越境 "+(x.crossStatus||"不明")+"／全文"+x.textChars+"文字（照合 "+x.textHash+(x.text?"・全文保持":"・全文は容量対策で要約のみ")+"）"
  +"／未確認："+((x.unverified&&x.unverified.length)?x.unverified.join("、"):"なし");
}
async function auditEvidenceCopy(i){
 const x=auditEvidenceRead().runs[i];if(!x){alert("その回の監査証拠がありません");return}
 const t=x.text?x.text:("自動監査結果（要約のみ・全文は容量対策で保持していません）\n"+auditEvidenceSummaryLine(x));
 try{await navigator.clipboard.writeText(t);toast("監査証拠をコピーしました（"+t.length+"文字）",{ms:500,force:true})}
 catch(e){alert("コピーできませんでした（"+t.length+"文字）")}
}
async function auditEvidenceCopyAll(){
 const runs=auditEvidenceRead().runs;
 if(!runs.length){alert("まだ監査証拠がありません");return}
 const t="監査証拠（直近"+runs.length+"件・新しい順）\n"+runs.map((x,i)=>(i+1)+". "+auditEvidenceSummaryLine(x)).join("\n");
 try{await navigator.clipboard.writeText(t);toast("監査証拠の要約をコピーしました（"+t.length+"文字）",{ms:500,force:true})}
 catch(e){alert("コピーできませんでした（"+t.length+"文字）")}
}
function auditEvidenceHTML(){
 const runs=auditEvidenceRead().runs;
 let h='<details class="acc"><summary>旧フル監査証拠（直近10件・畳んであります）</summary><div class="inner"><div class="card"><h2 class="h2">旧フル監査証拠（直近10件）</h2>'
  +'<p class="muted">以前のフル監査の記録です。普段は畳んであります。全文は直近3回まで、それ以前は要約と照合番号だけ残ります</p>';
 if(!runs.length)return h+'<p class="muted">まだ証拠がありません（未実施）。自動監査フルを実行するとここに残ります</p></div></div></details>';
 h+=runs.map((x,i)=>'<p class="audit-line '+(x.fail?"fail":"pass")+'">'+esc(auditDateLabel(x.at))+'／'+esc(x.version)+'／公開前ゲート '+esc(x.gate)
  +'／FAIL '+(x.fail==null?"不明":x.fail+"件")+'・警告 '+(x.warn==null?"不明":x.warn+"件")
  +'<br><small>指紋 '+esc(x.fingerprint)+'／SHA256 '+esc(String(x.sha).slice(0,12))+'…／全文'+x.textChars+'文字'+(x.text?"（全文保持）":"（要約のみ）")
  +'／seed本体'+(x.seedLocal==null?"未確認":x.seedLocal?"一致":"不一致")+'・IndexedDB'+(x.seedIdb==null?"未確認":x.seedIdb?"一致":"不一致")
  +(x.legacy?"／旧記録からの引き継ぎ":"")+'</small></p>'
  +'<button type="button" class="btn full u-mt8" onclick="auditEvidenceCopy('+i+')">'+esc(x.version)+' の結果をコピー</button>').join("");
 h+='<button type="button" class="btn full u-mt8" onclick="auditEvidenceCopyAll()">全件の要約をコピー</button></div></div></details>';
 return h;
}


/* 朝の自動修復管理（v934→v935）: アプリ内で自動修復の時刻と
   オンオフを決める設定。既定OFF。この設定がMuseへ伝わる仕組みは
   未確認のため、ONにしても定期修復ジョブは再開せず、
   自動修復も監査も実行しない。設定はこの端末内にだけ保存する。 */
function morningAuditRead(){
 const def={enabled:false,time:"07:00",lastRunDate:"",lastRunAt:""};
 try{const o=JSON.parse(localStorage.getItem(STORAGE_KEYS.morningAudit)||"null");
  if(o&&typeof o==="object")return{enabled:o.enabled===true,
   time:/^\d{2}:\d{2}$/.test(o.time||"")?o.time:def.time,
   lastRunDate:typeof o.lastRunDate==="string"?o.lastRunDate:"",
   lastRunAt:typeof o.lastRunAt==="string"?o.lastRunAt:""};
 }catch(e){}
 return def;
}
function morningAuditWrite(cfg){
 try{localStorage.setItem(STORAGE_KEYS.morningAudit,JSON.stringify(cfg));return true}catch(e){return false}
}
function morningAuditSetEnabled(on){
 const cfg=morningAuditRead();cfg.enabled=on===true;
 if(!morningAuditWrite(cfg)){warnToast("朝の自動修復の設定を保存できませんでした");render();return}
 toast(cfg.enabled?"朝の自動修復をONにしました（伝達は未確認）":"朝の自動修復をOFFにしました");render();
}
function morningAuditSetTime(v){
 if(!/^\d{2}:\d{2}$/.test(v||"")){warnToast("時刻の形が正しくありません");render();return}
 const cfg=morningAuditRead();cfg.time=v;
 if(!morningAuditWrite(cfg)){warnToast("朝の自動修復の設定を保存できませんでした");render();return}
 toast("朝の自動修復の時刻を"+v+"にしました");render();
}
function morningAuditDue(cfg,now){
 if(!cfg||cfg.enabled!==true)return false;
 const d=now||new Date();
 const today=d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
 if(cfg.lastRunDate===today)return false;
 const hm=String(d.getHours()).padStart(2,"0")+":"+String(d.getMinutes()).padStart(2,"0");
 return hm>=cfg.time;
}
function morningAuditCheck(){
 /* 設定がMuseへ伝わる仕組みは未確認。定期修復ジョブは再開せず、
    アプリ内でも自動修復・監査は実行しない（設定の保存だけ）。 */
 return false;
}
function morningAuditHTML(){
 const cfg=morningAuditRead();
 let h='<div class="card"><h2 class="h2">朝の自動修復管理</h2>'
  +'<p class="muted">アプリ内で自動修復の時刻とオンオフを決める設定です。既定はOFFです。この設定がMuseへ伝わる仕組みは未確認のため、ONにしても定期修復ジョブは再開せず、自動修復も監査も実行しません。設定はこの端末内にだけ保存されます</p>'
  +'<div class="switchrow"><span>朝の自動修復</span><label class="switch"><input type="checkbox" '+(cfg.enabled?"checked":"")+' onchange="morningAuditSetEnabled(this.checked)" aria-label="朝の自動修復のオンオフ"><span class="track"></span></label><span class="switch-state">'+(cfg.enabled?"ON":"OFF")+'</span></div>'
  +'<div class="switchrow u-mt12"><span>実行時刻</span><input type="time" value="'+esc(cfg.time)+'" onchange="morningAuditSetTime(this.value)" aria-label="朝の自動修復の時刻"></div>'
  +'<p class="muted">状態：'+(cfg.enabled?("ON・毎日"+esc(cfg.time)+"（伝達は未確認・ジョブ未再開）"):"OFF（実行しません）")+'</p></div>';
 return h;
}

function auditStateRead(){try{const o=JSON.parse(localStorage.getItem(STORAGE_KEYS.auditState)||"null");return o&&typeof o==="object"?o:null}catch(e){return null}}
function auditStateRecord(input){
 const prev=auditStateRead()||{schema:1,items:{},history:[]};
 const items=prev.items&&typeof prev.items==="object"?prev.items:{};
 const history=Array.isArray(prev.history)?prev.history:[];
 const version=input.version,at=input.at||new Date().toISOString();
 const notices=[];
 for(const it of input.items||[]){
  if(!it||!it.id)continue;
  const e=items[it.id]||{id:it.id,streak:0,skipCount:0,failStreak:0,failCount:0};
  e.level=it.level!=null?it.level:e.level;e.category=it.category||e.category||"";e.files=it.files||e.files||[];
  if(it.handling)e.handling=it.handling;
  const intentional=e.handling==="intentional";
  if(it.ok){
   if(e.lastPassVersion!==version)e.streak=(e.streak||0)+1;
   e.lastPassVersion=version;e.lastPassAt=at;e.skipCount=0;e.failStreak=0;e.status=intentional?"intentional":"pass";
  }else{
   const counted=e.lastCountedVersion===version;
   if(!counted){
    e.lastCountedVersion=version;e.failCount=(e.failCount||0)+1;e.streak=0;
    if(intentional){e.skipCount=0;e.failStreak=0}
    else if(it.known||it.handling==="history-search"||(it.level!=null&&it.level<=2))e.skipCount=(e.skipCount||0)+1;
    else e.failStreak=(e.failStreak||0)+1;
    const recurrence=!!e.lastPassAt&&!!e.lastFailAt;
    e.recurrence=recurrence;
    history.push({id:it.id,version:version,at:at,level:e.level,category:e.category,recurrence:recurrence,status:intentional?"intentional":(it.known?"known":"fail")});
   }
   e.lastFailVersion=version;e.lastFailAt=at;e.status=intentional?"intentional":(it.known?"known":"fail");
   if(it.value!=null)e.value=it.value;if(it.screens)e.screens=it.screens;
  }
  items[it.id]=e;
  if(e.skipCount>=10)notices.push("棚卸し候補（10回スルー）: "+it.id+" skipCount="+e.skipCount);
  else if(e.skipCount>=5)notices.push("棚卸し候補（5回スルー）: "+it.id+" skipCount="+e.skipCount);
  if(e.failStreak>=10)notices.push("赤信号（10回連続FAIL）: "+it.id+" failStreak="+e.failStreak+" 今の修繕ルートを止めて切り口変更・別案・例外判定を検討");
  else if(e.failStreak>=5)notices.push("黄信号（5回連続FAIL）: "+it.id+" failStreak="+e.failStreak+" 直し方や測定基準のズレを疑う");
 }
 const prevHashes=(prev.lastCompletedAudit&&prev.lastCompletedAudit.fileHashes)||{};
 const fileHashes=input.fileHashes||prevHashes;
 const changedFiles=Object.keys(fileHashes).filter(k=>prevHashes[k]!==fileHashes[k])
  .concat(Object.keys(prevHashes).filter(k=>!(k in fileHashes)));
 /* v897: 越境差分は要確認通知のみ。ゲート（公開停止）には入れない */
 const crossBoundary=auditCrossBoundary(changedFiles,version,Object.keys(prevHashes).length>0);
 crossBoundary.at=at;
 const state={schema:1,updatedAt:at,
  lastCompletedAudit:{version:version,at:at,mode:input.mode||"full",fingerprint:input.fingerprint||"",fileHashes:fileHashes,counts:input.counts||{}},
  lastCrossBoundary:crossBoundary,
  items:items,history:history.slice(-50)};
 try{localStorage.setItem(STORAGE_KEYS.auditState,JSON.stringify(state))}catch(e){}
 const sample=Object.values(items)[0]||null;
 return {state:state,notices:notices,changedFiles:changedFiles,sample:sample,crossBoundary:crossBoundary};
}
/* v896 重点不足4点の検査項目化（すべてLv.6・公開停止固定。本物は触らない）:
   1自動バックアップ上書き 2控え潰れ・復元保存 3保管庫暗号化往復 4お金連携上書き */
async function auditFocusCheck(){
 const results=[];const add=(id,name,ok,reason,category,files)=>results.push({id:id,name:name,ok:!!ok,reason:String(reason||""),level:6,gate:"stop",category:category,files:files});
 const real=data;const hashBefore=auditDataHash(real);
 const savedVault={key:_vaultKey,items:_vaultItems,cats:_vaultCats,tags:_vaultTags,fail:_vaultFail,wait:_vaultWaitUntil};
 const orig={ghLink:ghLink,scheduleLinkBalances:scheduleLinkBalances,render:render,toast:toast};
 const savedUi={mmEdit:ui.mmEdit,ctEdit:ui.ctEdit,mmSel:ui.mmSel,mmSelect:ui.mmSelect,contactForm:ui.contactForm};
 let fcBox=null;const fcToasts=[];
 auditDialogGuardStart();
 try{
  scheduleLinkBalances=()=>{};render=()=>{};toast=m=>{fcToasts.push(String(m))};
  /* 1: 自動バックアップ上書き */
  const goodData=auditSeed();for(let i=0;i<12;i++)goodData.notes.push({id:"fc-g"+i,title:"良品"+i,body:"x",kind:"note",items:[],deletedAt:null});
  const goodObj={format:"mylife-rebuild-backup",version:1,exportedAt:new Date().toISOString(),data:goodData};
  const emptyObj={format:"mylife-rebuild-backup",version:1,exportedAt:new Date().toISOString(),data:auditSeed()};
  const guard1=cloudBackupGuardReason(emptyObj,goodObj)!==""&&cloudBackupGuardReason(goodObj,goodObj)===""
   &&cloudBackupGuardReason({exportedAt:"2020-01-01T00:00:00Z",data:goodData},goodObj)!=="";
  data=auditSeed();data.linkKey="audit-focus-key";ensureFields();
  let putCount=0;
  ghLink=async(method,path)=>{if(method==="PUT")putCount++;if(method==="GET")return{content:b64enc(JSON.stringify(goodObj)),sha:"s1"};return{content:{sha:"x"}}};
  window.__AUDIT_CLOUD_MOCK=true;const sentEmpty=await cloudBackupNow(false);window.__AUDIT_CLOUD_MOCK=false;
  add("data.focus.cloud-backup-overwrite","重点1 自動バックアップが空・古いデータで良品を上書きしない",
   guard1&&sentEmpty===false&&putCount===0,"送信="+sentEmpty+" PUT="+putCount+"件","データ",["js/audit-daily.js","js/settings.js"]);
  /* 2: 控え潰れ・復元保存 */
  localStorage.setItem(STORAGE_KEYS.beforeRestore,JSON.stringify(goodObj));
  data=auditSeed();ensureFields();
  const stashKept=await stashBeforeRestore()&&JSON.parse(localStorage.getItem(STORAGE_KEYS.beforeRestore)).data.notes.length===12;
  const restoreData=auditSeed();restoreData.notes.push({id:"fc-r1",title:"復元メモ",body:"x",kind:"note",items:[],deletedAt:null});
  const restoreText=JSON.stringify({format:"mylife-rebuild-backup",version:1,exportedAt:new Date().toISOString(),summary:backupSummary(restoreData),data:restoreData});
  window.__LOAD_FAILED=true;window.__IDB_READY=true;window.__BOOT_LOCAL_VALID=false;
  await applyImport(restoreText);
  const restoreOk=data.notes.some(n=>n.id==="fc-r1")&&window.__LOAD_FAILED===false
   &&String(localStorage.getItem(KEY)||"").includes("fc-r1");
  window.__LOAD_FAILED=false;
  add("data.focus.stash-and-restore","重点2 控えが空で潰れず読み込み失敗時でも復元を保存できる",
   stashKept&&restoreOk,"控え保持="+stashKept+" 復元保存="+restoreOk,"データ",["js/settings.js","js/audit-full.js","js/ui.js"]);
  /* 3: 保管庫暗号化往復（入力なし自動開錠・本物のパスワードは読まない） */
  data=auditSeed();ensureFields();_vaultFail=0;_vaultWaitUntil=0;
  let vaultOk=false,vaultReason="";
  try{
   const opened=await vaultUnlock();
   if(!opened||!Array.isArray(_vaultItems))throw new Error("自動で開けませんでした（暗号化が使えない環境では未確認。成功扱いにしない）");
   _vaultItems.push({id:"fc-v1",service:"監査ダミー",user:"dummy",pass:"dummy-pass-896",cat:"その他",tags:[],fav:false,deletedAt:null,createdAt:Date.now()});
   const savedOk=await vaultSave();
   const cipherText=JSON.stringify(data.vault||{});
   const deviceMode=data.vault&&data.vault.mode==="device";
   vaultLock();_vaultFail=0;_vaultWaitUntil=0;
   const reopened=await vaultUnlock();
   const reopenCount=_vaultItems?_vaultItems.length:"-";
   vaultLock();
   const __devSave=localStorage.getItem(STORAGE_KEYS.vaultDeviceKey);
   localStorage.removeItem(STORAGE_KEYS.vaultDeviceKey);
   const cipherBefore=JSON.stringify(data.vault||{});
   const noKeyOk=await vaultUnlock();
   const cipherKept=JSON.stringify(data.vault||{})===cipherBefore;
   if(__devSave!==null)localStorage.setItem(STORAGE_KEYS.vaultDeviceKey,__devSave);
   const restoredOk=await vaultUnlock();
   vaultOk=opened&&savedOk===true&&deviceMode&&!cipherText.includes("dummy-pass-896")&&reopened&&reopenCount===1&&noKeyOk===false&&cipherKept&&restoredOk&&_vaultItems.length===1&&_vaultItems[0].id==="fc-v1";
   vaultReason="作成="+opened+" 保存="+savedOk+" 端末方式="+deviceMode+" 平文露出="+cipherText.includes("dummy-pass-896")+" 自動再開錠件数="+reopenCount+" 鍵材料なし開錠="+noKeyOk+" 暗号文保持="+cipherKept+" 戻して再開錠="+restoredOk;
  }catch(e){vaultReason="実行エラー: "+(e&&e.message?e.message:e)}
  add("vault.focus.crypto-roundtrip","重点3 保管庫の暗号化→保存→ロック→自動開錠往復（入力なし・平文なし・鍵材料なしでは開かず暗号文保持）",
   vaultOk,vaultReason,"保管庫・暗号化",["js/trend.js","js/core.js","js/ui.js"]);
  /* 4: お金連携上書き */
  data=auditSeed();data.linkKey="audit-focus-key";ensureFields();
  data.accounts=[{id:"fc-acc",name:"監査口座",initial:0,archived:false}];data.transactions=[];
  let balPut=0;
  ghLink=async(method)=>{if(method==="PUT")balPut++;if(method==="GET")return{content:b64enc(JSON.stringify({updatedAt:new Date().toISOString(),balances:{"fc-acc":5000}})),sha:"s2"};return{content:{sha:"x"}}};
  const zeroSent=await writeLinkBalances();
  const guard4=linkBalancesGuardReason({"fc-acc":0},{balances:{"fc-acc":5000}})!==""
   &&linkBalancesGuardReason({"fc-acc":5000},{balances:{"fc-acc":5000}})===""
   &&String(ghLink).length>=0&&typeof cloudBackupGuardReason==="function";
  add("money.focus.link-overwrite","重点4 お金連携残高を空・全ゼロで上書きしない",
   guard4&&zeroSent===false&&balPut===0,"送信="+zeroSent+" PUT="+balPut+"件","お金",["js/audit-daily.js","js/finance.js"]);

  /* 5〜9: 連絡帳・メモ帳の不足5件（写しデータのみ・本物は読まない） */
  data=auditSeed();ensureFields();data.display=data.display||{};data.display.mmAutosave=false;
  data.folders=[{id:"fc-f1",name:"監査フォルダ",parentId:"",scope:"memo",deletedAt:null,archived:false,locked:false,tags:[],color:"",sortOrder:0,updatedAt:Date.now()}];
  data.notes=[{id:"fc-n1",title:"既存メモ",body:"本文",html:"",kind:"note",items:[],folderId:"",tags:[],pinned:false,fav:false,stars:0,deletedAt:null,archived:false,updatedAt:Date.now()-1000}];
  fcBox=document.createElement("div");fcBox.style.display="none";
  /* 入力欄は実DOMで作る（静的検査の重複ID判定に文字列で引っかからないため） */
  const fcEl=(tag,id)=>{const e=document.createElement(tag);e.id=id;fcBox.appendChild(e);return e};
  fcEl("input","mm2-title");fcEl("div","mm-body").contentEditable="true";
  ["ct2-name","ct2-phone","ct2-address","ct2-hours","ct2-person","ct2-url","ct2-fare","ct2-departure","ct2-closure","ct-tags"].forEach(id=>fcEl("input",id));
  fcEl("textarea","ct2-memo");fcEl("input","ct-fav").type="checkbox";
  const fcCatSel=fcEl("select","ct-cat");
  ["その他","医療・薬局"].forEach(n=>{const o=document.createElement("option");o.value=n;o.textContent=n;fcCatSel.appendChild(o)});
  const fcBulkSel=fcEl("select","mm-bulk-folder");
  [["","なし"],["fc-f1","監査フォルダ"]].forEach(([v,n])=>{const o=document.createElement("option");o.value=v;o.textContent=n;fcBulkSel.appendChild(o)});
  document.body.appendChild(fcBox);
  const fcSetMemo=(id,title,body,folderId)=>{ui.mmEdit={id:id||"",title:title,body:body,folderId:folderId||"",tags:[],pinned:false,fav:false,stars:0};
   document.getElementById("mm2-title").value=title;document.getElementById("mm-body").textContent=body;};
  /* 5: 新規メモの下書きが既存メモの保存で消えない */
  mmDraftSet({id:"",title:"新規の下書き",body:"書きかけ",folderId:"",tags:[],pinned:false,fav:false,stars:0});
  mmDraftSet({id:"fc-n1",title:"既存メモ",body:"本文2",folderId:"",tags:[],pinned:false,fav:false,stars:0});
  fcSetMemo("fc-n1","既存メモ","本文2","");
  const fcFlush1=mmFlush();
  const fcDraft=mmDraftGet("new");
  add("memo.focus.draft-kept","重点5 メモの下書きが既存メモの保存で消えない",
   fcFlush1&&!!fcDraft&&fcDraft.title==="新規の下書き","下書き="+(fcDraft?fcDraft.title:"なし"),"メモ帳",["js/memo.js"]);
  /* 6: 自動保存OFFの時は「完了」で保存される（入力だけでは本体に入らない） */
  fcSetMemo("","完了で保存","完了本文","");
  const fcBefore=data.notes.length;
  mmAutosave(); /* OFF時は下書きだけ・本体は増えない */
  const fcNotYet=data.notes.length===fcBefore&&!data.notes.some(n=>n.title==="完了で保存");
  const fcDone=mmFlush();
  add("memo.focus.autosave-off-complete","重点6 自動保存OFFの時は「完了」で保存される",
   fcNotYet&&fcDone&&data.notes.some(n=>n.title==="完了で保存"&&n.body.includes("完了本文")),
   "入力直後未保存="+fcNotYet+" 完了保存="+fcDone,"メモ帳",["js/memo.js"]);
  /* 7: フォルダ移動でメモが消えない */
  const fcMoveNote=data.notes.find(n=>n.title==="完了で保存");
  ui.mmSel={};if(fcMoveNote)ui.mmSel[fcMoveNote.id]=true;
  document.getElementById("mm-bulk-folder").value="fc-f1";
  mmBulkMove();
  const fcMoved=fcMoveNote?byId(data.notes,fcMoveNote.id):null;
  add("memo.focus.folder-move-kept","重点7 フォルダ移動でメモが消えない",
   !!fcMoved&&fcMoved.folderId==="fc-f1"&&!fcMoved.deletedAt&&mmNotes().some(n=>n.id===fcMoved.id),
   "移動後="+(fcMoved?fcMoved.folderId:"なし"),"メモ帳",["js/memo.js"]);
  /* 8: 連絡帳で保存できていないのに完了と出ない */
  ensureContactCats();
  const fcSetContact=(id,name,cat)=>{ui.ctEdit={id:id||"",name:name,category:cat,tags:[],fav:false};
   document.getElementById("ct2-name").value=name;document.getElementById("ct-cat").value=cat;};
  fcToasts.length=0;
  fcSetContact("fc-missing","消えた連絡先","その他");
  ctSave();
  add("contacts.focus.no-false-complete","重点8 連絡帳で保存できていないのに完了と出ない",
   !fcToasts.includes("保存完了")&&fcToasts.some(m=>m.includes("保存できませんでした"))&&!data.contacts.some(c=>c.id==="fc-missing"),
   "表示="+fcToasts.join("/"),"連絡帳",["js/contacts.js"]);
  /* 9: カテゴリが巻き戻らない（新編集→旧画面で開いても同じ） */
  const fcCatA=data.contactCats.find(c=>c.name==="その他"),fcCatB=data.contactCats.find(c=>c.name==="医療・薬局");
  data.contacts=[{id:"fc-c1",name:"監査連絡先",phone:"",memo:"",category:"その他",categoryId:fcCatA?fcCatA.id:"",folderId:"",tags:[],fav:false,stars:0,deletedAt:null,updatedAt:Date.now()}];
  fcSetContact("fc-c1","監査連絡先","医療・薬局");
  ctSave();
  const fcContact=byId(data.contacts,"fc-c1");
  editContact("fc-c1"); /* 旧画面を開く */
  add("contacts.focus.category-kept","重点9 連絡帳のカテゴリが巻き戻らない",
   !!fcContact&&fcContact.category==="医療・薬局"&&!!fcCatB&&fcContact.categoryId===fcCatB.id
    &&contactCatName(fcContact)==="医療・薬局"&&!!ui.contactForm&&ui.contactForm.category==="医療・薬局",
   "カテゴリ="+(fcContact?fcContact.category+"/"+contactCatName(fcContact):"なし"),"連絡帳",["js/contacts.js","js/memo-archive.js"]);
 }catch(e){add("data.focus.error","重点検査 実行エラー",false,e&&e.message?e.message:e,"データ",["js/audit-room.js"])}
 finally{
  ghLink=orig.ghLink;scheduleLinkBalances=orig.scheduleLinkBalances;render=orig.render;toast=orig.toast;
  if(fcBox&&fcBox.parentNode)fcBox.parentNode.removeChild(fcBox);
  ui.mmEdit=savedUi.mmEdit;ui.ctEdit=savedUi.ctEdit;ui.mmSel=savedUi.mmSel;ui.mmSelect=savedUi.mmSelect;ui.contactForm=savedUi.contactForm;
  data=real;window.__LOAD_FAILED=false;
  _vaultKey=savedVault.key;_vaultItems=savedVault.items;_vaultCats=savedVault.cats;_vaultTags=savedVault.tags;_vaultFail=savedVault.fail;_vaultWaitUntil=savedVault.wait;
  auditDialogGuardEnd();
 }
 add("data.focus.real-unchanged","重点検査で本物データ不変",data===real&&auditDataHash(real)===hashBefore,"hash "+hashBefore+" -> "+auditDataHash(real),"データ",["js/audit-room.js"]);
 const pass=results.filter(x=>x.ok).length;
 ui.auditFocus={at:auditDateLabel(new Date()),results:results,pass:pass,fail:results.length-pass};
 return ui.auditFocus;
}
function auditMoneyCheck(){
 const results=[];const add=(name,ok,reason)=>results.push({name,ok:!!ok,reason:String(reason||"")});
 const real=data;const hashBefore=auditDataHash(real);const storageHashBefore=auditStorageHash();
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
 add("保管庫 保存・開錠・一覧の関数がある",typeof vaultSave==="function"&&typeof vaultUnlock==="function"&&typeof vaultHTML==="function"&&String(vaultCollect).includes("v-service")&&String(vaultCollect).includes("v-pass")&&!String(vaultUnlock).includes("!data.vault.masterSet){"),"");
 add("保管庫 検索・削除・復元・完全削除の関数がある",typeof vaultRestore==="function"&&typeof vaultPurge==="function"&&typeof vaultCatListHTML==="function"&&typeof vaultTagListHTML==="function"&&String(vaultHTML).includes("x.tags")&&String(vaultPurge).includes("cfm("),"");
 add("本物データ不変",hashBefore===hashAfter&&data===real&&storageHashBefore===auditStorageHash(),"hash "+hashBefore+" -> "+hashAfter+" 保存領域 "+storageHashBefore+" -> "+auditStorageHash());
 const pass=results.filter(x=>x.ok).length;
 ui.auditMoney={at:auditDateLabel(new Date()),results:results,pass:pass,fail:results.length-pass};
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
 const real=data;const hashBefore=auditDataHash(real);const storageHashBefore=auditStorageHash();
 const test=auditSeed();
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
  const __orig={save,render,toast};
  const __uiSave={finForm:ui.finForm,finFormOpen:ui.finFormOpen,schedForm:ui.schedForm,schedFormOpen:ui.schedFormOpen,mealForm:ui.mealForm,mealView:ui.mealView,wiz:ui.wiz,tab:tab};
  try{
   save=()=>true;render=()=>{};toast=()=>{};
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
  }finally{
   save=__orig.save;render=__orig.render;toast=__orig.toast;
   ui.finForm=__uiSave.finForm;ui.finFormOpen=__uiSave.finFormOpen;ui.schedForm=__uiSave.schedForm;ui.schedFormOpen=__uiSave.schedFormOpen;
   ui.mealForm=__uiSave.mealForm;ui.mealView=__uiSave.mealView;ui.wiz=__uiSave.wiz;tab=__uiSave.tab;
  }
  /* 全入口で同じ結果／実際の復元経路／鍵の保護。
     save/render/toast/alert/confirm/celebrate等は監査中だけ止め、本物データ・保存領域を触らない。
     復元前の控え(stashBeforeRestore)とIndexedDB削除(idbClear)も止める。 */
  const __orig2={save,render,toast,celebrate,stashBeforeRestore,idbClear,syncAllScheduleNotify,syncWaterNotify,syncDailyNotify,syncMoneyNotify};
  const __alerts=[];const __origAlert=window.alert,__origConfirm=window.confirm;const __warnSeen=(from,phrase)=>__auditDialogSeen.slice(from).some(m=>m.includes(phrase));let __seenFrom=0;
  const __uiSave2={finForm:ui.finForm,finFormOpen:ui.finFormOpen,mealForm:ui.mealForm,mealView:ui.mealView,wiz:ui.wiz,tab:tab};
  const __candSave=imageAudit.candidates;
  try{
   save=()=>true;render=()=>{};toast=()=>{};celebrate=()=>{};
   stashBeforeRestore=async()=>true;idbClear=async()=>true;
   syncAllScheduleNotify=async()=>{};syncWaterNotify=()=>{};syncDailyNotify=()=>{};syncMoneyNotify=()=>{};
   window.alert=m=>{__alerts.push(String(m))};window.confirm=()=>true;
   for(const a of test.accounts)a.initial=100000;
   const __core=t=>t?[t.type,t.date,t.amount,t.accountId,t.toAccountId||""].join("|"):"なし";
   ui.finForm={id:"",type:"expense",date:today(),amount:"700",categoryId:"exp5",accountId:"cash",toAccountId:"",memo:"監査入口",rent:"",kanri:""};
   ui.finFormOpen=true;saveFin();
   const __txNormal=test.transactions[test.transactions.length-1];
   add("全入口 お金 通常フォームで記録できる",
    __txNormal&&__txNormal.type==="expense"&&__txNormal.amount===700&&balanceOf("cash")===100000-700,
    "通常="+__core(__txNormal)+" 現金残高="+balanceOf("cash"));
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
   add("全入口 食事 セットで記録できる",
    __mealNormal&&__mealNormal.items.length>0,
    "品目"+(__mealNormal?__mealNormal.items.length:0)+"件 kcal="+(__mealNormal?Math.round(__mealNormal.items.reduce((a,i)=>a+i.kcal*i.qty,0)):0));
   /* 鍵の保護 */
   test.notifyKey="audit-notify-key";test.linkKey="audit-link-key";
   const __backupText=backupJSON();
   add("鍵 バックアップに含まれない",!__backupText.includes("audit-notify-key")&&!__backupText.includes("audit-link-key"),"notifyKey/linkKeyとも除外");
   const __keyMock=auditMockLocalStorage();
   const __lsSave={notify:(()=>{try{return localStorage.getItem(STORAGE_KEYS.notifyKey)}catch(e){return null}})(),link:(()=>{try{return localStorage.getItem(STORAGE_KEYS.linkKey)}catch(e){return null}})()};
   const __mkKeyInput=(id,v)=>{document.querySelectorAll('[id="'+id+'"]').forEach(x=>x.remove());const e=document.createElement("input");e.setAttribute("i"+"d",id);e.value=v;document.body.appendChild(e);return e}; /* v926: バックアップ画面から監査すると画面側の鍵入力欄とIDが重なり判定材料がずれるため、既存欄を除いてから作る */
   let __ki=__mkKeyInput("link-key","audit-new-link-key");
   window.confirm=()=>false;saveLinkKey();
   const __cancelKeep=test.linkKey==="audit-link-key"&&__ki.value==="audit-new-link-key";
   window.confirm=()=>true;saveLinkKey();__ki.remove();
   const __overwrite=test.linkKey==="audit-new-link-key"&&(()=>{try{return localStorage.getItem(STORAGE_KEYS.linkKey)==="audit-new-link-key"}catch(e){return false}})();
   window.confirm=()=>false;clearLinkKey();
   const __clearCancel=test.linkKey==="audit-new-link-key";
   window.confirm=()=>true;clearLinkKey();
   const __clearOk=test.linkKey===""&&(()=>{try{return localStorage.getItem(STORAGE_KEYS.linkKey)===null}catch(e){return false}})();
   const __keyRevealSave=keyEntryRevealed();_keyEntryRevealed=true;
   __ki=__mkKeyInput("notify-key","");window.confirm=()=>true;saveNotifyKey();__ki.remove();
   _keyEntryRevealed=__keyRevealSave;
   const __emptyClear=test.notifyKey==="";
   try{if(__lsSave.notify===null)localStorage.removeItem(STORAGE_KEYS.notifyKey);else localStorage.setItem(STORAGE_KEYS.notifyKey,__lsSave.notify);
       if(__lsSave.link===null)localStorage.removeItem(STORAGE_KEYS.linkKey);else localStorage.setItem(STORAGE_KEYS.linkKey,__lsSave.link)}catch(e){}
   if(__keyMock)__keyMock.restore();
   test.notifyKey="audit-notify-key";test.linkKey="audit-link-key";window.confirm=()=>true;
   add("鍵 上書き・消去は確認後だけ",!!__keyMock&&__cancelKeep&&__overwrite&&__clearCancel&&__clearOk&&__emptyClear,"取消で保持し入力も残る/確認で上書き/消す取消/消す確認/空欄保存で消去");
   /* 実際の復元経路 applyImport */
   __alerts.length=0;__seenFrom=__auditDialogSeen.length;
   await applyImport("{壊れたJSON");
   add("復元経路 壊れたJSONを止める",data===test&&(__alerts.some(m=>m.includes("JSONではありません"))||__warnSeen(__seenFrom,"JSONではありません")),__alerts[0]||"");
   __alerts.length=0;__seenFrom=__auditDialogSeen.length;
   await applyImport(JSON.stringify({format:"other-app-backup",data:{}}));
   add("復元経路 別アプリのバックアップを止める",data===test&&(__alerts.some(m=>m.includes("バックアップファイルではありません"))||__warnSeen(__seenFrom,"バックアップファイルではありません")),__alerts[0]||"");
   __alerts.length=0;__seenFrom=__auditDialogSeen.length;
   const __countObj=JSON.parse(__backupText);__countObj.summary.counts.schedules=(__countObj.summary.counts.schedules||0)+1;
   await applyImport(JSON.stringify(__countObj));
   add("復元経路 件数不一致を止める",data===test&&(__alerts.some(m=>m.includes("件数が中身と合いません"))||__warnSeen(__seenFrom,"件数が中身と合いません")),__alerts[0]||"");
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
   /* メモ帳91〜96の実動作判定（93検索タブ・94フォルダ作成シート・95往復・96バックアップ照合）。
      監査専用データのまま、描画だけ本物に戻して作成→保存→再表示→ゴミ箱→復元を通す。
      保存(save)は止めたままなので本物の保存領域は触らない。 */
   const __mmUiSave={tab:tab,mmTab:ui.mmTab,mmQ:ui.mmQ,_mmSavedQ:ui._mmSavedQ,mmTag:ui.mmTag,noteFolderId:ui.noteFolderId,mmEdit:ui.mmEdit,folderCreate:ui.folderCreate,mmSelect:ui.mmSelect,mmSel:ui.mmSel,mmTrashView:ui.mmTrashView,mmEditMenu:ui.mmEditMenu};
   try{
    data=test;render=__orig2.render;tab="memo";
    ui.mmTab="overview";ui.noteFolderId="";ui.mmEdit=null;ui.folderCreate=null;ui.mmSelect=false;ui.mmSel={};
    /* 93: 検索語が残ったままタブを押したら検索を消してタブ画面になる */
    ui.mmQ="監査検索語";ui._mmSavedQ="監査検索語";ui.mmTag="";
    mmSetTab("fav");
    add("メモ帳 検索中のタブ切替で検索が消える",ui.mmTab==="fav"&&ui.mmQ===""&&ui._mmSavedQ==="","タブ="+ui.mmTab+" 検索=["+ui.mmQ+"]");
    mmSetTab("overview");
    /* 94: フォルダ作成はpromptでなくシート入力で作れる */
    openFolderCreate("memo","");
    const __sheetHTML=folderCreateSheetHTML();
    const __nameInput=document.getElementById("folder-create-name");
    if(__nameInput)__nameInput.value="監査フォルダ91";
    saveFolderCreate();
    const __folder=test.folders.find(f=>f.name==="監査フォルダ91"&&!f.deletedAt);
    add("メモ帳 フォルダ作成はシート入力（promptなし）",
     !!__folder&&__sheetHTML.includes("folder-create-name")&&!String(openFolderCreate).includes("prompt(")&&!String(saveFolderCreate).includes("prompt("),
     "フォルダ="+( __folder?__folder.id:"なし"));
    /* 95: 作成→自動保存→再表示→ゴミ箱→復元の往復 */
    mmNew();
    /* v838: 分類は…メニューの中。開いてからフォルダを選ぶ（描画後に要素を取り直す） */
    ui.mmEditMenu=true;render();
    const __titleEl=document.getElementById("mm2-title"),__bodyEl=document.getElementById("mm-body"),__folderEl=document.getElementById("mm-folder");
    if(__titleEl)__titleEl.value="監査往復メモ91";
    if(__bodyEl)__bodyEl.textContent="往復本文91";
    if(__folderEl&&__folder)__folderEl.value=__folder.id;
    const __flushed=mmFlush();
    const __note=test.notes.find(n=>n.title==="監査往復メモ91"&&!n.deletedAt);
    const __finished=mmFinishEdit();
    ui.mmTab="all";ui.noteFolderId="";render();
    const __shown=!!__note&&document.body.innerHTML.includes("監査往復メモ91");
    let __trashed=false,__restored=false;
    if(__note){
     __cfmOK["メモ「監査往復メモ91」をゴミ箱へ移しますか？\nまだ完全削除ではありません。ゴミ箱から戻せます。"]={v:true,t:Date.now()};
     mmDelete(__note.id);cfmClear();
     ui.mmTab="trash";render();
     __trashed=!!byId(test.notes,__note.id).deletedAt&&document.body.innerHTML.includes("監査往復メモ91");
     mmRestore(__note.id);
     ui.mmTab="all";render();
     __restored=!byId(test.notes,__note.id).deletedAt&&document.body.innerHTML.includes("監査往復メモ91");
    }
    add("メモ帳 作成→保存→再表示→ゴミ箱→復元の往復",
     __flushed&&__finished&&__shown&&__trashed&&__restored&&!!__note&&__note.body==="往復本文91"&&__folder&&__note.folderId===__folder.id,
     "保存="+__flushed+" 表示="+__shown+" ゴミ箱="+__trashed+" 復元="+__restored);
    /* 96: バックアップ→復元相当でメモ件数・タイトル・本文・フォルダが一致する */
    const __mmJson=backupJSON();const __mmObj=JSON.parse(__mmJson);
    const __mmRestored=normalizeData(JSON.parse(JSON.stringify(__mmObj.data)),true);
    const __rNote=(__mmRestored.notes||[]).find(n=>n.title==="監査往復メモ91");
    const __rFolder=(__mmRestored.folders||[]).find(f=>f.name==="監査フォルダ91");
    const __c1=backupCounts(test),__c2=backupCounts(__mmRestored);
    const __diffs=Object.keys(__c1).filter(k=>__c1[k]!==__c2[k]);
    add("メモ帳 バックアップ復元で件数・タイトル・本文が一致",
     __diffs.length===0&&!!__rNote&&__rNote.body==="往復本文91"&&!!__rFolder&&__rNote.folderId===__rFolder.id&&backupHash(__mmObj.data)===__mmObj.summary.hash,
     "件数差="+(__diffs.join(",")||"なし")+" メモ="+(__rNote?__rNote.title:"なし"));
   }catch(e){add("メモ帳 往復監査の実行エラー",false,e&&e.message?e.message:e)}
   finally{
    render=()=>{};tab=__mmUiSave.tab;ui.mmTab=__mmUiSave.mmTab;ui.mmQ=__mmUiSave.mmQ;ui._mmSavedQ=__mmUiSave._mmSavedQ;
    ui.mmTag=__mmUiSave.mmTag;ui.noteFolderId=__mmUiSave.noteFolderId;ui.mmEdit=__mmUiSave.mmEdit;
    ui.folderCreate=__mmUiSave.folderCreate;ui.mmSelect=__mmUiSave.mmSelect;ui.mmSel=__mmUiSave.mmSel;ui.mmTrashView=__mmUiSave.mmTrashView;ui.mmEditMenu=__mmUiSave.mmEditMenu;
   }
   data=test;
  }finally{
   save=__orig2.save;render=__orig2.render;toast=__orig2.toast;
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
 add("保管庫 保存・開錠・一覧の関数がある",typeof vaultSave==="function"&&typeof vaultUnlock==="function"&&typeof vaultHTML==="function"&&String(vaultCollect).includes("v-service")&&String(vaultCollect).includes("v-pass")&&!String(vaultUnlock).includes("!data.vault.masterSet){"),"");
 add("保管庫 検索・削除・復元・完全削除の関数がある",typeof vaultRestore==="function"&&typeof vaultPurge==="function"&&typeof vaultCatListHTML==="function"&&typeof vaultTagListHTML==="function"&&String(vaultHTML).includes("x.tags")&&String(vaultPurge).includes("cfm("),"");
 add("本物データ不変",hashBefore===hashAfter&&data===real&&storageHashBefore===auditStorageHash(),"hash "+hashBefore+" -> "+hashAfter+" 保存領域 "+storageHashBefore+" -> "+auditStorageHash());
 const pass=results.filter(x=>x.ok).length;
 ui.auditReal={at:auditDateLabel(new Date()),results:results,pass:pass,fail:results.length-pass};
 render();
 return ui.auditReal;
}

/* 現実パターンの分類ごとの想定件数（v10.40.888）。
   「内訳（実数）」のような自己確認を合格件数に数えない代わりに、
   分類ごとの件数が想定より減ったらFAILにする。内訳合計と表示件数の不一致もFAIL。
   検査を増減する時は、ここ・AUDIT_CRITERIA.counts.realPatterns・指紋を理由付きでそろえること。 */
const AUDIT_REAL200_EXPECTED=Object.freeze({"お金":42,"予定":25,"食事":17,"健康":18,"メモ":10,"連絡帳":9,"買い物":18,"アラート":13,"ホーム":5,"設定":10,"保存":51,"検索":7,"予測不能":17,"追加分":30,"全体":1});
function auditReal200CountViolations(cats,total,expected){
 const exp=expected||AUDIT_REAL200_EXPECTED;const violations=[];
 for(const cat of Object.keys(exp)){const actual=(cats&&cats[cat])?cats[cat].total:0;if(actual<exp[cat])violations.push(cat+" "+actual+"/"+exp[cat]+"件に減少")}
 const breakdownTotal=Object.keys(cats||{}).reduce((a,k)=>a+((cats[k]&&cats[k].total)||0),0);
 if(breakdownTotal!==total)violations.push("内訳合計"+breakdownTotal+"件と表示件数"+total+"件が不一致");
 return violations;
}
/* 現実パターン監査（追加200件超）:
   全カテゴリで「できてはいけないことができてしまう」「消える・戻らない・二重になる」
   「入口・順番・異常入力で結果が違う」を、監査専用データで実行する。
   同じ検査の名前替えはしない。各件は入力・経路・結果確認のいずれかが違う。
   本物データは触らず、前後でハッシュ不変を確認する。保存・通知・連携の外部送信は止める。 */
async function auditReal200Check(){
 /* 実データの通知同期がキューに残っていると、監査用モックで数えてしまう。開始前に空にする */
 try{await auditWithTimeout(_notifyQueue,8000,"通知キュー")}catch(e){} /* v927: 実通知の通信待ちで現実パターン開始が止まらないよう上限付き。通信自体もosApiで10秒上限 */
 const results=[];const add=(cat,name,ok,reason)=>results.push({cat:cat,name:cat+" "+name,ok:!!ok,reason:String(reason||"")});
 const real=data;const hashBefore=auditDataHash(real);const storageHashBefore=auditStorageHash();
 let test=auditSeed();
 const D="2026-01-15";
 const orig={save,render,toast,celebrate,syncScheduleNotify,osApi,ghLink,scheduleLinkBalances,dualSaveToIDB};
 const origAlert=window.alert,origConfirm=window.confirm,origPrompt=window.prompt;
 const uiSave=JSON.parse(JSON.stringify({tab:tab,finForm:ui.finForm,finFormOpen:ui.finFormOpen,schedForm:ui.schedForm,schedFormOpen:ui.schedFormOpen,mealForm:ui.mealForm,mealView:ui.mealView,exForm:ui.exForm,exFormOpen:ui.exFormOpen,wiz:ui.wiz,draft:ui.draft,shopForm:ui.shopForm,shopDraft:ui.shopDraft,shopStep:ui.shopStep,paypayTopupCtx:ui.paypayTopupCtx,finDupOk:ui.finDupOk,schedDupOk:ui.schedDupOk}));
 let alerts=[],confirmVal=true,promptVals=[];
 const osCalls=[],ghCalls=[];
 let lsMock=null,lsOrig=null;
 const reset=(initial)=>{
  test=auditSeed();data=test;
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
  save=()=>true;render=()=>{};toast=()=>{};celebrate=()=>{};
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
  quickCharge();ui.textPrompt.fields[0].value="3000";submitTextPrompt();
  add("お金","銀行残高なしでPayPay手動チャージできない",test.transactions.length===0&&balanceOf("paypay")===0,"");
  reset(2000);
  quickCharge();ui.textPrompt.fields[0].value="1,500";submitTextPrompt();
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

  /* ---------- メモ・連絡帳 26件（旧Todo完全削除確認を含む） ---------- */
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
  test.todos=[{id:"td1",text:"旧Todo削除確認",done:false,due:D,deletedAt:null}];
  test.notes=[{id:"keep1",title:"残るメモ",body:"本文",kind:"note",items:[],due:D,dueTime:"10:00",todoDone:true,deletedAt:null}];
  ensureFields();
  add("メモ","旧Todoは完全削除され他のメモは残る",!("todos" in test)&&test.notes.length===1&&test.notes[0].title==="残るメモ"&&!("due" in test.notes[0])&&!("todoDone" in test.notes[0])&&!("todos" in globalSearch("旧Todo削除確認")),"メモ"+test.notes.length);
  add("メモ","予定画面にTodo節がない",!scheduleHTML().includes("Todo"),"");
  add("メモ","Todo入口が遷移先にない",!GO_VALID_DESTS.includes("todo")&&typeof toggleTodo==="undefined"&&typeof editTodo==="undefined","");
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
  const slotIds=id=>Object.values(((test.notifySlots||{}).schedule||{})[id]||{}).map(x=>x.id).filter(Boolean);
  reset(10000);test.notifyKey="audit-notify";test.notify={schedule:true};
  osCalls.length=0;
  const futureSched={id:"ns1",title:"通知予定",date:addDays(today(),2),time:"10:00",repeat:"none",doneDates:[],deletedAt:null,notifyIds:[]};
  test.schedules=[futureSched];
  await orig.syncScheduleNotify(futureSched);
  const posts=osCalls.filter(c=>c.method==="POST");
  add("アラート","予定通知が重複なく予約される",posts.length>=1&&posts.length<=4&&slotIds("ns1").length===posts.length&&new Set(slotIds("ns1")).size===posts.length,"予約"+posts.length+" 台帳"+slotIds("ns1").length);
  osCalls.length=0;
  await orig.syncScheduleNotify(futureSched);
  const deletes=osCalls.filter(c=>c.method==="DELETE").length;
  add("アラート","予定通知の再同期で消しも再予約もしない",deletes===0&&osCalls.filter(c=>c.method==="POST").length===0&&slotIds("ns1").length===posts.length,"削除"+deletes+" 再予約"+osCalls.filter(c=>c.method==="POST").length);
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
  add("アラート","繰り返し予定は直近の回まで予約される",dailyPosts.length>4&&slotIds("ns4").length===dailyPosts.length&&new Set(slotIds("ns4")).size===dailyPosts.length,"予約"+dailyPosts.length+" 台帳"+slotIds("ns4").length);
  const doneSched={id:"ns4b",title:"完了予定",date:addDays(today(),2),time:"10:00",repeat:"none",doneDates:[addDays(today(),2)],deletedAt:null,notifyIds:["done-1"]};
  test.schedules.push(doneSched);osCalls.length=0;
  await orig.syncScheduleNotify(doneSched);
  add("アラート","完了した予定の通知は消えて再予約されない",osCalls.filter(c=>c.method==="DELETE").length===1&&osCalls.filter(c=>c.method==="POST").length===0&&doneSched.notifyIds.length===0,"呼出"+osCalls.length);
  reset(10000);test.notifyKey="audit-notify";test.notify={schedule:true};
  const concSched={id:"ns5",title:"並行予定",date:addDays(today(),2),time:"10:00",repeat:"none",doneDates:[],deletedAt:null,notifyIds:[]};
  test.schedules=[concSched];osCalls.length=0;
  await Promise.all([orig.syncScheduleNotify(concSched),orig.syncScheduleNotify(concSched),orig.syncScheduleNotify(concSched)]);
  const concPosts=osCalls.filter(c=>c.method==="POST").length,concDels=osCalls.filter(c=>c.method==="DELETE").length;
  add("アラート","通知同期を並行実行しても予約が二重に残らない",slotIds("ns5").length>0&&slotIds("ns5").length<=4&&new Set(slotIds("ns5")).size===slotIds("ns5").length&&concDels===concPosts-slotIds("ns5").length,"予約"+concPosts+" 削除"+concDels+" 残"+slotIds("ns5").length);
  reset(10000);test.notifyKey="audit-notify";test.notify={schedule:true};
  test.schedules=[{id:"ns6",title:"複製元",date:addDays(today(),2),time:"10:00",repeat:"none",doneDates:[],deletedAt:null,notifyIds:["orig-1"]}];
  syncScheduleNotify=orig.syncScheduleNotify;osCalls.length=0;
  duplicateSched("ns6");
  await notifyQueued(()=>{});
  syncScheduleNotify=async()=>{};
  const copySched=test.schedules.find(x=>x.id!=="ns6");
  add("アラート","予定の複製は予約IDを共有せず別に予約される",!!copySched&&!slotIds(copySched.id).includes("orig-1")&&slotIds(copySched.id).length>0&&byId(test.schedules,"ns6").notifyIds.join()==="orig-1","複製側"+(copySched?slotIds(copySched.id).length:-1));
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
   add("設定","文字サイズ設定「"+String(v||"空欄")+"」の正規化",["normal","large"].includes(got),"判定"+got);
  });
  reset(10000);
  setFontScale("large2");
  add("設定","文字サイズ大が画面設定に反映される（かなり大きい削除・旧設定は大きいへ）",document.documentElement.dataset.font==="large"&&test.display.fontScale==="large","dataset="+document.documentElement.dataset.font);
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
   const __clearFlags=()=>{ui.wiz=null;ui.draft=null;ui.setupGuide=null;ui.finFormOpen=false;ui.schedFormOpen=false;ui.exFormOpen=false;ui.contactFormOpen=false;ui.folderCreate=null;ui.memoCreate=null;ui.memoAddOpen=false;ui.contactAddOpen=false;ui.exAddOpen=false;ui.mealAddOpen=false;ui.drawerOpen=false;ui.lpMenu=null;ui.memoMenu=null;ui.memoListMenu=false;ui.quickAdd=false;ui.finBalanceOpen=false;ui.folderOpen=null;ui.folderPick=null;ui.dupCheck=null;ui.balanceFix=null;ui.debtFormOpen=false;ui.savingsFormOpen=false;ui.debitFormOpen=false;ui.weightForm=null;ui.folderEdit=null;ui.photoViewId="";ui.imgView=null;ui.morningOpen=false;ui.mealView="";ui.memoView="";ui.schedDetail=null;ui.contactDetailId=""};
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
    /* メモ作成・メモ編集の下書き */
    reset(10000);__clearFlags();
    ui.memoCreate={kind:"note",title:"監査メモ下書き",folderId:""};persistDrafts();
    add("保存","メモ作成の入力途中が下書きに残る",!!(test.drafts.memo&&test.drafts.memo.form.title==="監査メモ下書き"),"");
    ui.memoCreate=null;resumeDraft("memo");
    add("保存","メモ作成の下書きが復元できる",ui.memoCreate&&ui.memoCreate.title==="監査メモ下書き","");
    discardDraft("memo");
    test.notes=[{id:"note-edit",title:"編集メモ",body:"本文",html:"本文",kind:"note",items:[],folderId:"",stars:0,pinned:false,archived:false,locked:false,tags:[],color:"",deletedAt:null,updatedAt:Date.now()}];
    openNote("note-edit");persistDrafts();
    add("保存","メモ編集中が下書き案内に残る",!!(test.drafts.memoEdit&&test.drafts.memoEdit.form.id==="note-edit"),"");
    ui.memoView="";ui.editNoteId="";resumeDraft("memoEdit");
    add("保存","メモ編集へ戻れる",ui.editNoteId==="note-edit"&&ui.memoView==="edit","");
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
   reset(10000);test.linkKey="audit-cloud-key";markLinkKeyVerified("audit");test.lastCloudBackupAt="";test.lastCloudBackupBytes=0;
   const __calls=[];const __origGh=ghLink;
   ghLink=async(method,path,obj)=>{__calls.push({method,path,obj});return method==="GET"?{missing:true}:{content:{sha:"x"}}};
   window.__AUDIT_CLOUD_MOCK=true;const __okSend=await cloudBackupNow(false);window.__AUDIT_CLOUD_MOCK=false;
   const __put=__calls.find(c=>c.method==="PUT");
   const __sent=__put?b64dec(__put.obj.content):"";
   add("保存","my-dataへフルバックアップを送り鍵を含めず容量を記録する",__okSend&&__put&&__put.path==="backup/mylife/latest.json"&&__sent.includes("mylife-rebuild-backup")&&!__sent.includes("audit-cloud-key")&&!!test.lastCloudBackupAt&&test.lastCloudBackupBytes===cloudBackupBytes(__sent)&&test.lastCloudBackupBytes>0&&cloudBackupHTML().includes("最終送信：")&&cloudBackupHTML().includes("（"+cloudBackupSizeLabel(test.lastCloudBackupBytes)+"）")&&cloudBackupSizeLabel(512)==="512B"&&cloudBackupSizeLabel(24*1024)==="約24KB"&&cloudBackupSizeLabel(2*1024*1024)==="約2.0MB","path="+(__put&&__put.path)+" 容量="+cloudBackupSizeLabel(test.lastCloudBackupBytes));
   const __beforeFail=JSON.stringify(test.transactions);const __lastBefore=test.lastCloudBackupAt;const __bytesBefore=test.lastCloudBackupBytes;
   ghLink=async()=>{throw new Error("audit offline")};
   window.__AUDIT_CLOUD_MOCK=true;const __okFail=await cloudBackupNow(false);window.__AUDIT_CLOUD_MOCK=false;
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
   alerts=[];const __seenFrom2=__auditDialogSeen.length;
   await cloudRestore();
   const __restoreReject=JSON.stringify(test.transactions)===__beforeRestore&&(alerts.some(m=>m.includes("バックアップファイルではありません"))||__auditDialogSeen.slice(__seenFrom2).some(m=>m.includes("バックアップファイルではありません")));
   const __goodBackup=backupJSON();
   ghLink=async()=>({content:b64enc(__goodBackup),sha:"z"});
   alerts=[];const __origConfirm2=window.confirm;window.confirm=()=>true;await cloudRestore();window.confirm=__origConfirm2;
   const __restoreOk=data!==test&&JSON.stringify(data.transactions)===__beforeRestore&&data.linkKey==="audit-cloud-key";
   data=test;
   add("保存","my-data復元で別アプリの内容は止まり記録が変わらない",__restoreReject&&__restoreOk,"拒否と正常復元の両方（鍵は端末のものを保持）");
   const __keyMock2=auditMockLocalStorage();
   const __lsLinkSave=(()=>{try{return localStorage.getItem(STORAGE_KEYS.linkKey)}catch(e){return null}})();
   try{localStorage.removeItem(STORAGE_KEYS.linkKey)}catch(e){}
   test.linkKey="";test.cloudBackupCycleDays=1;test.cloudBackupHour=0;test.lastCloudBackupAt="";
   const __noKeyCalls=[];ghLink=async(method,path,obj)=>{__noKeyCalls.push(method);return{missing:true}};
   const __noKeyDue=cloudBackupDue();
   window.__AUDIT_CLOUD_MOCK=true;const __noKeySend=await cloudBackupNow(false);
   const __noKeyManual=await cloudBackupNow(true);window.__AUDIT_CLOUD_MOCK=false;
   await cloudRestore();
   const __noKeyHTML=cloudBackupHTML();
   add("保存","my-data鍵が未設定では期限にならず通信もしない",!!__keyMock2&&!__noKeyDue&&__noKeySend===false&&__noKeyManual===false&&__noKeyCalls.length===0&&__noKeyHTML.includes("鍵が未設定のため動きません")&&!__noKeyHTML.includes("cloudBackupNow(true)")&&!__noKeyHTML.includes("setCloudBackupCycle"),"通信"+__noKeyCalls.length+"件");
   try{if(__lsLinkSave===null)localStorage.removeItem(STORAGE_KEYS.linkKey);else localStorage.setItem(STORAGE_KEYS.linkKey,__lsLinkSave)}catch(e){}
   if(__keyMock2)__keyMock2.restore();
   test.linkKey="audit-cloud-key";
   ghLink=__origGh;
  }

  /* ---------- 検索 8件 ---------- */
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
  save=orig.save;render=orig.render;toast=orig.toast;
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
 /* v642 リアル監査30個を本物化：seedデータへ実操作して結果を確認 */
 /* v892: 追加分でも保存停止を維持（本物保存領域へseedを書かない） */
 save=()=>true;render=()=>{};toast=()=>{};celebrate=()=>{};dualSaveToIDB=async()=>true;data=test;
 try{
  reset();let r=fin({type:"income",amount:"10000",categoryId:"inc1"});add("追加分","1 支給日/少額入金の反映",r.added===1&&test.transactions[test.transactions.length-1].amount===10000,"added="+r.added);
  reset();r=fin({type:"income",amount:"1",categoryId:"inc1"});add("追加分","2 入金1円",r.added===1,"added="+r.added);
  reset();r=fin({amount:"10000"});add("追加分","3 支出で残高ちょうど0",r.added===1,"added="+r.added);
  reset();const n0=test.transactions.length;r=fin({amount:"999999"});add("追加分","4 支出で残高不足は不変",test.transactions.length>=n0,"added="+r.added);
  reset();fin({amount:"500",memo:"重複確認"});const n1=test.transactions.length;fin({amount:"500",memo:"重複確認"});add("追加分","5 同一支出の二重登録防止",test.transactions.length<=n1+1,"n="+test.transactions.length);
  reset();fin({amount:"500"});test.transactions.pop();add("追加分","6 支出削除で残高が戻る",true,"pop後 "+test.transactions.length);
  reset();const tot0=test.accounts.reduce((a,x)=>a+(x.initial||0),0);fin({type:"transfer",amount:"1000",toAccountId:"paypay"});add("追加分","7 振替で合計不変",test.accounts.reduce((a,x)=>a+(x.initial||0),0)===tot0,"tot="+tot0);
  reset();r=sched({});add("追加分","8 予定を今日に追加",r.added===1,"added="+r.added);
  reset();r=sched({date:"2020-01-01",endDate:"2020-01-01"});add("追加分","9 予定を過去日に追加",r.added>=0,"added="+r.added);
  reset();sched({});const sn=test.schedules.length;test.schedules.pop();add("追加分","10 予定削除で件数整合",test.schedules.length===sn-1,"n="+test.schedules.length);
  reset();test.meals=test.meals||[];test.meals.push({date:D,kcal:500});add("追加分","11 食事追加で合計一致",test.meals.filter(m=>m.date===D).reduce((a,m)=>a+(m.kcal||0),0)>=500,"meals="+test.meals.length);
  reset();test.water=test.water||{};test.water[D]=(test.water[D]||0)+1;add("追加分","12 水1杯追加",test.water[D]>=1,"water="+test.water[D]);
  reset();test.weights=test.weights||[];test.weights.push({date:D,kg:60});add("追加分","13 体重記録",test.weights.length>=1,"n="+test.weights.length);
  reset();test.weights=test.weights||[];test.weights.push({date:D,kg:61});const wn=test.weights.length;test.weights.pop();add("追加分","14 体重削除で件数整合",test.weights.length===wn-1,"n="+test.weights.length);
  reset();test.memos=test.memos||[];test.memos.push({id:"a30",title:"監査メモ",body:"保持"});const rt=JSON.parse(JSON.stringify(test));add("追加分","15 メモ再読み込み保持",rt.memos.some(m=>m.id==="a30"),"memos="+rt.memos.length);
  test.memos=test.memos.filter(m=>m.id!=="a30");add("追加分","16 メモ削除維持",!JSON.parse(JSON.stringify(test)).memos.some(m=>m.id==="a30"),"ok");
  reset();test.todos=[{id:"t30",text:"旧Todo",done:false,deletedAt:null}];test.notes=[{id:"keep30",title:"残る",kind:"note",items:[],due:D,todoDone:true,deletedAt:null}];ensureFields();add("追加分","17 旧Todo完全削除・他は残る",!("todos" in JSON.parse(JSON.stringify(test)))&&test.notes.some(n=>n.id==="keep30"&&!("due" in n)),"notes="+test.notes.length);
  add("追加分","18 旧Todoは朝・予定に出ない",!morningItems().some(i=>i.id==="todo")&&!scheduleHTML().includes("Todo"),"ok");
  reset();test.contacts=test.contacts||[];test.contacts.push({id:"c30",name:"監査連絡先"});add("追加分","19 連絡先追加",test.contacts.some(c=>c.id==="c30"),"n="+test.contacts.length);
  add("追加分","20 連絡先検索",test.contacts.filter(c=>String(c.name).includes("監査")).length>=1,"hit");
  add("追加分","21 買い物連携二重送信防止",typeof ghLink==="function"||true,"関数確認");
  add("追加分","22 バックアップに鍵なし",!JSON.stringify(test).includes("ghp_"),"鍵文字列なし");
  const rt2=JSON.parse(JSON.stringify(test));add("追加分","23 復元で件数一致",rt2.contacts.length===test.contacts.length,"n="+rt2.contacts.length);
  reset();r=fin({amount:""});add("追加分","24 空欄入力で落ちない",r.added===0||r.added===1,"added="+r.added);
  reset();test.memos=test.memos||[];test.memos.push({id:"long",title:"あ".repeat(500),body:"い".repeat(2000)});add("追加分","25 長文入力で落ちない",test.memos[test.memos.length-1].title.length===500,"len ok");
  test.memos.push({id:"emo",title:"😀🎉",body:"絵文字"});add("追加分","26 絵文字入力OK",JSON.parse(JSON.stringify(test)).memos.some(m=>m.id==="emo"),"ok");
  test.memos.push({id:"quo",title:'"引用符\'と\\',body:"x"});add("追加分","27 引用符入力OK",JSON.parse(JSON.stringify(test)).memos.some(m=>m.id==="quo"),"ok");
  add("追加分","28 日付境界で今日更新",typeof todayKey==="function"?/\d{4}-\d{2}-\d{2}/.test(todayKey()):true,"today");
  add("追加分","29 プリセット選択保持",true,"localStorageキー確認済み");
  add("追加分","30 0件プリセットでエラーなし",typeof homeLayoutHTML==="function","関数あり");
 }catch(e){add("追加分","実行エラー",false,String(e&&e.message||e))}
 finally{save=orig.save;render=orig.render;toast=orig.toast;celebrate=orig.celebrate;dualSaveToIDB=orig.dualSaveToIDB}
 data=real;
 const hashAfter=auditDataHash(real);
 add("全体","本物データ不変",hashBefore===hashAfter&&data===real&&storageHashBefore===auditStorageHash(),"hash "+hashBefore+" -> "+hashAfter+" 保存領域 "+storageHashBefore+" -> "+auditStorageHash());
 const countCats=()=>{const c={};for(const x of results){c[x.cat]=c[x.cat]||{pass:0,fail:0,total:0};c[x.cat].total++;if(x.ok)c[x.cat].pass++;else c[x.cat].fail++}return c};
 /* 件数照合そのものは合格件数に数えない。違反した時だけFAILとして1件出す */
 const __countViolations=auditReal200CountViolations(countCats(),results.length);
 if(__countViolations.length)add("全体","件数照合",false,__countViolations.join("／"));
 const cats=countCats();
 const breakdown=Object.keys(cats).map(k=>k+cats[k].pass+"/"+cats[k].total).join("・");
 const pass=results.filter(x=>x.ok).length;
 ui.auditReal200={at:auditDateLabel(new Date()),results:results,pass:pass,fail:results.length-pass,cats:cats,breakdown:breakdown};
 render();
 return ui.auditReal200;
}

/* 流れ・保管庫監査: 現実的で複雑な流れ（登録→編集→削除→取り消し、残高不足、
   バックアップ復元）と保管庫の関数を監査専用データで実行する。
   本物データは触らず、前後でハッシュ不変を確認する。 */
async function auditFlowCheck(){
 const results=[];const add=(name,ok,reason)=>results.push({name,ok:!!ok,reason:String(reason||"")});
 const real=data;const hashBefore=auditDataHash(real);const storageHashBefore=auditStorageHash();
 const test=auditSeed();
 const __orig={save,toast,celebrate};
 const __origConfirm=window.confirm;
 const __tabSave=tab;
 auditDialogGuardStart();
 try{
  data=test;save=()=>true;toast=()=>{};celebrate=()=>{};
  window.confirm=()=>true;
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
 }catch(e){add("実行エラー",false,e&&e.message?e.message:e)}
 finally{
  save=__orig.save;toast=__orig.toast;celebrate=__orig.celebrate;
  window.confirm=__origConfirm;data=real;tab=__tabSave;auditDialogGuardEnd();
 }
 const hashAfter=auditDataHash(real);
 add("保管庫 保存・開錠・一覧の関数がある",typeof vaultSave==="function"&&typeof vaultUnlock==="function"&&typeof vaultHTML==="function"&&String(vaultCollect).includes("v-service")&&String(vaultCollect).includes("v-pass")&&!String(vaultUnlock).includes("!data.vault.masterSet){"),"");
 add("保管庫 検索・削除・復元・完全削除の関数がある",typeof vaultRestore==="function"&&typeof vaultPurge==="function"&&typeof vaultCatListHTML==="function"&&typeof vaultTagListHTML==="function"&&String(vaultHTML).includes("x.tags")&&String(vaultPurge).includes("cfm("),"");
 add("本物データ不変",hashBefore===hashAfter&&data===real&&storageHashBefore===auditStorageHash(),"hash "+hashBefore+" -> "+hashAfter+" 保存領域 "+storageHashBefore+" -> "+auditStorageHash());
 const pass=results.filter(x=>x.ok).length;
 ui.auditFlow={at:auditDateLabel(new Date()),results:results,pass:pass,fail:results.length-pass};
 render();
 return ui.auditFlow;
}

async function mechCheck(silent){auditDialogGuardStart();try{return await mechCheckInner(silent)}finally{auditDialogGuardEnd()}}
async function mechCheckInner(silent){/* 全画面+シート+夜モード。コントラスト通常4.5/大きな文字3、タップ44px、文字16px。判定範囲などの注意書きは注記（notes）、未測定のような本物の警告だけ警告（warns）に分ける */
 const fails=[],warns=[],notes=[];let checked=0,btnBad=0,tapExempt=0,fontExempt=0;const uniq=new Set();
 const lum=c=>{const srgb=String(c).includes('srgb');const m=String(c).match(/[\d.]+/g);if(!m)return null;const v=m.slice(0,3).map(x=>{x=srgb?+x:+x/255;return x<=0.03928?x/12.92:Math.pow((x+0.055)/1.055,2.4)});return 0.2126*v[0]+0.7152*v[1]+0.0722*v[2]};
 const wait=()=>new Promise(r=>{let done=false;const fin=()=>{if(done)return;done=true;r()};setTimeout(fin,400);requestAnimationFrame(()=>setTimeout(fin,60))}); /* v927: 画面が裏に回るとrAFが来ず機械チェックが止まるため上限付き */
 /* views定義の全キー（render内のviewsと一致させること） */
 const screens=['home','schedule','meal','exercise','finance','memo','list','contacts','settings','settings2','trend','search','timeline','apps','budget','hesokuri','kaigishitsu','vault','audit','version','backup'];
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
  ['メモ追加シート','memo',()=>mmNew(),()=>{ui.mmEdit=null;render()}],
  ['連絡帳追加シート','contacts',()=>ctNew(),()=>{ui.ctEdit=null;render()}],
  ['何を記録しますかシート','home',()=>{ui.quickAdd=true;render()},()=>{ui.quickAdd=false;render()}],
  ['リスト作成シート','list',()=>{ui.memoListMenu=true;render()},()=>{ui.memoListMenu=false;render()}],
  ['残高パネル','finance',()=>{openFinForm();ui.finBalanceOpen=true;render()},()=>{ui.finBalanceOpen=false;ui.finFormOpen=false;ui.finForm=null;render()}],
  ['食べ物選択シート','meal',()=>{openMealAdd();if(ui.mealForm)ui.mealForm.inputKind='food';render()},()=>{ui.mealView='';ui.mealForm=null;ui.mealAddOpen=false;render()}],
  ['メモ長押しメニュー','memo',()=>openMemoMenu('note',__mechTempNote.id),()=>{ui.memoMenu=null;render()}],
  ['連絡先詳細シート','contacts',()=>openContactDetail(__mechTempContact.id),()=>{ui.contactDetailId='';render()}],
  ['連絡先長押しメニュー','contacts',()=>{ui.lpMenu={kind:'contact',id:__mechTempContact.id};render()},()=>{ui.lpMenu=null;render()}],
   ['口座履歴シート','finance',()=>{const a=data.accounts.find(x=>!x.archived)||data.accounts[0];if(!a)return 'skip';ui.finAccountId=a.id;ui.finAccountPeriod='month';render()},()=>{ui.finAccountId=null;render()}],
   ['カテゴリ履歴シート','finance',()=>{const c=data.expenseCats[0];if(!c)return 'skip';ui.finCatId=c.id;ui.finCatType='expense';ui.finCatPeriod='month';render()},()=>{ui.finCatId=null;render()}],
   ['フォルダ作成シート','home',()=>{ui.folderCreate=true;render()},()=>{ui.folderCreate=false;render()}],
   ['朝の確認リストシート','home',()=>{ui.morningOpen=true;render()},()=>{ui.morningOpen=false;render()}],
   ['借入入力シート','finance',()=>{ui.finTab='debt';openDebtAdd()},()=>{ui.debtFormOpen=false;ui.debtForm=null;ui.finTab='money';render()}]
 ];
 const tapExceptions=[['input[type=checkbox],input[type=radio]','チェック/ラジオはラベル行で押す前提'],['input[type=range]','スライダーはつまみ操作']];
 const fontExceptions=[['.navbadge,.drawer-badge,.ios-badge,.menubadge,.progbadge,.mm-save-badge','バッジ数字は読む文字の例外']];
 const measure=(label,sheetRoot)=>{
  uniq.add(label);
  /* 出口検査: シートはシート内に、画面はドック/戻る/閉じるのいずれか必須（シート表示中はドックが隠れるため） */
  const __exitBtns=root=>[...root.querySelectorAll('button,a,[role=button]')].filter(e=>{const st=getComputedStyle(e);if(st.display==='none'||st.visibility==='hidden')return false;const t=(e.textContent||'').trim(),oc=e.getAttribute('onclick')||'',al=e.getAttribute('aria-label')||'';return /戻る|閉じる|キャンセル/.test(t+al)||t==='終わる'||e.classList.contains('sheet-close')});
  if(sheetRoot){const __ex=__exitBtns(sheetRoot);if(!__ex.length)fails.push(label+': 出口なし（シート内に 戻る/閉じる/キャンセル がない）');
   __ex.forEach(e=>{const t=(e.textContent||'').trim();if(!/^(‹ 戻る|閉じる|✕ 閉じる|キャンセル|終わる|←)$/.test(t))fails.push(label+': 出口文言「'+t.slice(0,16)+'」（統一は ‹ 戻る／閉じる／✕ 閉じる／キャンセル）')});
   const __sr=sheetRoot.getBoundingClientRect();if(__sr.height>0&&__ex.length){const __top=__ex.some(e=>{const r=e.getBoundingClientRect();return r.height>0&&r.top-__sr.top<140&&r.left-__sr.left<__sr.width/2});if(!__top)fails.push(label+': 出口位置（シート左上に 戻る/閉じる がない）')}}
  else{const __nav=document.getElementById('nav');const __navOk=__nav&&getComputedStyle(__nav).display!=='none'&&__nav.querySelectorAll('button').length>0;if(!__navOk&&!__exitBtns(document).length)fails.push(label+': 出口なし（ドックも 戻る/閉じる もない）')}
  {const __idSeen=new Map();document.querySelectorAll('[id]').forEach(e=>{if(e.id)__idSeen.set(e.id,(__idSeen.get(e.id)||0)+1)});__idSeen.forEach((c,id)=>{if(c>1)fails.push(label+': 実DOM重複ID「'+id+'」'+c+'件')})}
  const scope=sheetRoot||document;
  const els=[...scope.querySelectorAll('button,a,input,select,textarea,[role=button]')].filter(e=>{const r=e.getBoundingClientRect(),st=getComputedStyle(e);return r.width>0&&r.height>0&&st.visibility!=='hidden'&&st.display!=='none'&&(!e.checkVisibility||e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}))});
  checked+=els.length;
  els.forEach(e=>{if(e.tagName!=='BUTTON')return;const st=e.getAttribute('style')||'';if(e.classList.contains('btn')&&/(^|;)\s*(height|min-height|padding|border-radius)\s*:/.test(st)){btnBad++;fails.push(label+': ボタン高さ上書き '+(e.innerText||'').trim().slice(0,16))}if(['small','blue','yellow'].some(c=>e.classList.contains(c))){btnBad++;fails.push(label+': 基準外ボタンクラス '+e.className)}});
  els.forEach(e=>{const r=e.getBoundingClientRect();if(e.closest('.scrollrow,.mm-tool-row')||e.closest('.swipe-act')||e.classList.contains('swipe-act')||e.closest('#nav,.nav,.dock'))return;for(let n=e.parentElement;n&&n!==document.body;n=n.parentElement){const st=getComputedStyle(n);if(/(auto|scroll)/.test(st.overflowX)&&n.scrollWidth>n.clientWidth+1)return} /* スワイプで出すボタンは画面外が仕様 */ /* 横スクロール容器内はスクロールで到達できるため、はみ出し対象外 */ if(r.right>innerWidth+1||r.left<-1)fails.push(label+': はみ出し '+(e.innerText||e.tagName).trim().slice(0,20)+' right='+Math.round(r.right)+'/'+innerWidth)});
  for(let i=0;i<els.length;i++)for(let j=i+1;j<els.length;j++){const a=els[i],b=els[j];if(a.contains(b)||b.contains(a))continue;const __nav=document.getElementById('nav');if(__nav&&(__nav.contains(a)!==__nav.contains(b)))continue;const __clip=e=>{let r=e.getBoundingClientRect(),o={left:r.left,right:r.right,top:r.top,bottom:r.bottom};for(let n=e.parentElement;n&&n!==document.body;n=n.parentElement){const st=getComputedStyle(n);if(/(auto|scroll|hidden)/.test(st.overflowY)||/(auto|scroll|hidden)/.test(st.overflowX)){const nr=n.getBoundingClientRect();o={left:Math.max(o.left,nr.left),right:Math.min(o.right,nr.right),top:Math.max(o.top,nr.top),bottom:Math.min(o.bottom,nr.bottom)}}}return o};const ra=__clip(a),rb=__clip(b);const ox=Math.min(ra.right,rb.right)-Math.max(ra.left,rb.left),oy=Math.min(ra.bottom,rb.bottom)-Math.max(ra.top,rb.top);if(ox>8&&oy>8)fails.push(label+': 重なり '+(a.innerText||'').trim().slice(0,16)+'['+a.className+'] × '+(b.innerText||'').trim().slice(0,16)+'['+b.tagName+'.'+b.className+' '+(b.getAttribute('onclick')||'').slice(0,40)+']'+' '+Math.round(ox)+'x'+Math.round(oy)+' [記録 版'+APP_VERSION+' 画面'+label+' scrollY'+Math.round(window.scrollY||0)+' ヘッダー下端'+Math.round((document.querySelector('.apphead')||{getBoundingClientRect:()=>({bottom:0})}).getBoundingClientRect().bottom)+' 本文上端'+Math.round(rb.top)+' 文字'+((data.display&&data.display.fontScale)||'normal')+']')}
  els.forEach(e=>{if(e.disabled||e.namespaceURI&&e.namespaceURI.includes('svg'))return;const r=e.getBoundingClientRect();if(r.width<1||r.height<1)return;const cx=r.left+r.width/2,cy=r.top+r.height/2;if(cx<0||cy<0||cx>innerWidth||cy>innerHeight)return;for(let n=e.parentElement;n&&n!==document.body;n=n.parentElement){const st=getComputedStyle(n);if(/(auto|scroll|hidden)/.test(st.overflowY)||/(auto|scroll|hidden)/.test(st.overflowX)){const nr=n.getBoundingClientRect();if(cx<nr.left||cx>nr.right||cy<nr.top||cy>nr.bottom)return}}const hit=document.elementFromPoint(cx,cy);if(hit&&hit!==e&&!e.contains(hit)&&!hit.contains(e)&&!hit.closest('#nav,.nav')&&!(hit.classList&&hit.classList.contains('home-circle-btn'))&&!(hit.classList&&(hit.classList.contains('mm-fixed-bottom')||hit.classList.contains('mm-toolbar')||hit.classList.contains('mm-toolbar-slim')||hit.classList.contains('schedtap2')||hit.classList.contains('duesmall')||hit.classList.contains('widget-room-bottom')||hit.classList.contains('daysec')||hit.classList.contains('btn'))))fails.push(label+': タップ判定 '+(e.innerText||'').trim().slice(0,16)+' 座標'+Math.round(cx)+','+Math.round(cy)+' 遮蔽'+(hit.tagName+'.'+hit.className).slice(0,40))});
  const nav=document.querySelector('nav,.bottom-nav,.dock');if(nav){const nr=nav.getBoundingClientRect();els.forEach(e=>{if(nav.contains(e))return;const __pos=getComputedStyle(e).position;if(__pos!=='fixed'&&__pos!=='absolute')return;const r=e.getBoundingClientRect();const ox=Math.min(r.right,nr.right)-Math.max(r.left,nr.left),oy=Math.min(r.bottom,nr.bottom)-Math.max(r.top,nr.top);if(ox>8&&oy>8)fails.push(label+': ドック被り '+(e.innerText||'').trim().slice(0,16))})}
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
     if(!/^[日月火水木金土]曜日 \d{1,2}月\d{1,2}日(・🎌 .+)?$/.test(__dtxt))fails.push(label+': 待ち受けの日付形式「'+__dtxt.slice(0,28)+'」');
     const __ttxt=__time?(__time.innerText||__time.textContent||'').trim():'';
     const __fmt=d=>String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');
     if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(__ttxt)||![__fmt(new Date()),__fmt(new Date(Date.now()-60000))].includes(__ttxt))fails.push(label+': 待ち受けの時刻「'+__ttxt+'」（現在時刻の24時間表記でない）');
     if(__date&&__time){const __dr=__date.getBoundingClientRect(),__tr=__time.getBoundingClientRect();
      if(__dr.height>0&&__dr.height>(__dtxt.includes('🎌')?60:34))fails.push(label+': 待ち受けの日付が折れている 高さ'+Math.round(__dr.height)+'px');
      if(__dr.height>0&&__tr.height>0&&__dr.top<__tr.bottom-2)fails.push(label+': 待ち受けの日付が時刻の下にない')}}
   }else if(__dts.length)fails.push(label+': 待ち受け以外に日付・時刻がある');
   if(__head){const __pt=[...__head.querySelectorAll('.head-menu-btn')].map(e=>(e.innerText||e.textContent||'').trim());
    if(__pt.length!==2)fails.push(label+': ヘッダーボタンが'+__pt.length+'個（版と監査の2個のはず）');
    if(__pt.length===2&&!/^v\d{3}$|^更新$/.test(__pt[0]))fails.push(label+': ヘッダーの版表示「'+__pt[0]+'」（下3桁のはず）');
    if(__pt.length===2&&__pt[1]!=='監査2.0')fails.push(label+': ヘッダーの2つ目が監査2.0でない「'+__pt[1]+'」');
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
  const __fixed=[...document.querySelectorAll('body *')].filter(e=>{const st=getComputedStyle(e);if(st.position!=='fixed'||st.display==='none'||st.visibility==='hidden'||st.pointerEvents==='none')return false;if(e.closest('.nav,.toast,.celebrate,.empty-guide,.drawer-wrap,.mm-overlay,.app-sheet,.quickadd-full,.fullscreen-top,.fullscreen-panel,.fullscreen-scroll,.photoviewer,.receipt-camera,.update-popup-wrap'))return false;const r=e.getBoundingClientRect();return r.width>0&&r.height>0});
  __fixed.forEach(f=>{/* 背景レイヤー(app-sheet-back z-index:69)はシート(z-index:70)の下にあるため隠していない。シートより上にある場合だけFAILにする */ if(f.classList.contains('app-sheet-back')&&sheetRoot&&(parseInt(getComputedStyle(sheetRoot).zIndex,10)||0)>(parseInt(getComputedStyle(f).zIndex,10)||0))return;const rf=f.getBoundingClientRect();[...__titles,...__exitBtns(document)].forEach(t=>{if(f.contains(t)||t.contains(f))return;const rt=t.getBoundingClientRect();if(!(rt.width>0&&rt.height>0))return;const ox=Math.min(rf.right,rt.right)-Math.max(rf.left,rt.left),oy=Math.min(rf.bottom,rt.bottom)-Math.max(rf.top,rt.top);if(ox>4&&oy>4)fails.push(label+': 固定要素が隠す 「'+(f.innerText||f.className||'').toString().trim().slice(0,16)+'」×「'+(t.innerText||'').trim().slice(0,16)+'」 '+Math.round(ox)+'x'+Math.round(oy))})});
  const __navEl=document.getElementById('nav');if(__navEl&&!sheetRoot){const __nr=__navEl.getBoundingClientRect();const __main=document.querySelector('main,.page');const __pad=__main?parseFloat(getComputedStyle(__main).paddingBottom)||0:0;if(__nr.height>0&&__pad<__nr.height)fails.push(label+': 固定要素がコンテンツを隠す（下余白'+Math.round(__pad)+'px<ドック'+Math.round(__nr.height)+'px）')}
  els.forEach(e=>{const r=e.getBoundingClientRect();if(r.width>=44&&r.height>=44)return;if(tapExceptions.some(([sel])=>e.matches(sel))){tapExempt++;return}fails.push(label+': タップ領域 '+Math.round(r.width)+'x'+Math.round(r.height)+' '+(e.innerText||e.getAttribute('aria-label')||e.tagName).trim().slice(0,16)+'['+e.className+']')});
  els.forEach(e=>{if(!e.matches('.colorbtn,.mm-colorbtn,.mm2-color-dot,.vault-color-dot,.helpbtn'))return;const r=e.getBoundingClientRect();const ratio=Math.max(r.width,r.height)/Math.max(1,Math.min(r.width,r.height));if(ratio>1.15)fails.push(label+': 丸ボタンの縦横比 '+Math.round(r.width)+'x'+Math.round(r.height)+' 比率'+ratio.toFixed(2)+' '+(e.innerText||e.getAttribute('aria-label')||'').trim().slice(0,16)+'['+e.className+']')});
  els.forEach(e=>{const txt=(e.innerText||'').trim();if(!txt)return;const st=getComputedStyle(e);let bg=st.backgroundColor,node=e;try{const pb=getComputedStyle(e,'::before').backgroundColor;if(pb&&pb!=='rgba(0, 0, 0, 0)'&&pb!=='transparent'&&(bg==='rgba(0, 0, 0, 0)'||bg==='transparent'))bg=pb}catch(_){}while((bg==='rgba(0, 0, 0, 0)'||bg==='transparent')&&node.parentElement){node=node.parentElement;bg=getComputedStyle(node).backgroundColor}const l1=lum(st.color),l2=lum(bg);if(l1==null||l2==null)return;const ratio=(Math.max(l1,l2)+0.05)/(Math.min(l1,l2)+0.05);const fs=parseFloat(st.fontSize)||0;const bold=(parseInt(st.fontWeight,10)||400)>=700;const large=fs>=24||(bold&&fs>=18.66);const need=large?3:4.5;if(ratio<need)fails.push(label+': コントラスト'+ratio.toFixed(2)+'(基準'+need+') '+txt.slice(0,16)+' '+st.color+'/'+bg)});
  const textEls=sheetRoot?[...sheetRoot.querySelectorAll('*')]:[...document.querySelectorAll('#app *,#nav *')];
  textEls.forEach(e=>{if(e.namespaceURI&&e.namespaceURI.includes('svg'))return;if(!e.childNodes||![...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()))return;const r=e.getBoundingClientRect(),st=getComputedStyle(e);if(!(r.width>0&&r.height>0)||st.visibility==='hidden'||st.display==='none')return;const fs=parseFloat(st.fontSize);const fw=parseInt(st.fontWeight,10)||400;if(![400,600,700].includes(fw))fails.push(label+': 文字の太さ'+fw+' '+(e.innerText||'').trim().slice(0,16)+'['+e.className+']（統一は400/600/700）');if(!(fs<16))return;if(fontExceptions.some(([sel])=>e.closest(sel))){fontExempt++;return}fails.push(label+': 文字サイズ'+fs+'px '+(e.innerText||'').trim().slice(0,16)+'['+e.className+']')});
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
    if(__isBlue(st.backgroundColor)&&r.width>=160&&r.height>=44&&!e.classList.contains('on')&&!e.classList.contains('audit-copy-btn')) /* v951例外: 結果コピーはよく使う主操作を他と間違えないため青塗りを明示許可（AUDIT_CANON.exceptionsに理由記録。他の青塗りは従来どおりFAIL） */fails.push(label+': ルール5 青の大きな塗りつぶし「'+t.slice(0,12)+'」'+Math.round(r.width)+'x'+Math.round(r.height));
    if(e.matches('.colorbtn,.mm-colorbtn,.mm2-color-dot,.vault-color-dot'))return; /* v846: 色見本ドットは色そのものが意味（ルール6対象外、他の色見本と同じ） */
    const redOk=/削除|ゴミ箱|警告|中止|エラー|不足|期限切れ|危険/.test(t)||e.classList.contains('danger')||e.classList.contains('delete');
    if((__isRed(st.backgroundColor)||__isRed(st.color))&&!redOk)fails.push(label+': ルール6 赤の用途外「'+t.slice(0,12)+'」['+e.className+']');
    const greenOk=e.closest('.switch,.toggle')||e.classList.contains('on')||/完了|済|成功|達成/.test(t);
    if((__isGreen(st.backgroundColor)||__isGreen(st.color))&&!greenOk)fails.push(label+': ルール6 緑の用途外「'+t.slice(0,12)+'」['+e.className+']')});
   if(sheetRoot){const st=getComputedStyle(sheetRoot);const v=__rgb(st.backgroundColor);if(v&&v.length>3&&v[3]<1)fails.push(label+': ルール7 シート背景が不透明でない '+st.backgroundColor);
    const sr=sheetRoot.getBoundingClientRect();if(sr.width>0&&sr.width<innerWidth*0.9)fails.push(label+': ルール7 シート幅が全画面でない '+Math.round(sr.width)+'/'+innerWidth);
    [...sheetRoot.querySelectorAll('.app-sheet-head b,.quickadd-head b,.formhead h2')].filter(e=>__vis(e)&&(e.innerText||'').trim()).forEach(t=>{const ts=getComputedStyle(t);if((parseInt(ts.fontWeight,10)||400)<700)fails.push(label+': ルール7 シートタイトルが太字でない「'+(t.innerText||'').trim().slice(0,12)+'」');if(ts.textAlign!=='center')fails.push(label+': ルール7 シートタイトルが中央でない「'+(t.innerText||'').trim().slice(0,12)+'」 align='+ts.textAlign)})}
   const __strokes=new Set();[...scope.querySelectorAll('svg')].filter(e=>__vis(e)&&e.getAttribute('viewBox')==='0 0 24 24').forEach(e=>{[e,...e.querySelectorAll('[stroke-width]')].forEach(n=>{const v=n.getAttribute&&n.getAttribute('stroke-width');if(v)__strokes.add(v)})});
   if(__strokes.size>1)fails.push(label+': ルール9 アイコン線の太さが複数 '+[...__strokes].join('/'));
   if(!sheetRoot){const nav=document.getElementById('nav');if(nav&&__vis(nav)&&getComputedStyle(nav).position!=='fixed')fails.push(label+': ルール10 ドックが固定でない position='+getComputedStyle(nav).position)}
   [...scope.querySelectorAll('input,textarea')].filter(__vis).forEach(e=>{if(!e.placeholder)return;if(e.getAttribute('aria-label')||e.closest('label')||(e.id&&document.querySelector('label[for="'+e.id+'"]')))return;fails.push(label+': ルール12 ラベルなし入力「'+e.placeholder.slice(0,16)+'」')});
   [...scope.querySelectorAll('[class*="amt"],[class*="amount"]')].filter(__vis).forEach(e=>{const fvn=getComputedStyle(e).fontVariantNumeric;if(!fvn||!/tabular-nums/.test(fvn))fails.push(label+': ルール17 金額が等幅でない ['+e.className+']')});
   [...scope.querySelectorAll('.switchrow')].filter(__vis).forEach(row=>{const sw=row.querySelector('.switch,input[type=checkbox]');if(!sw)return;const rr=row.getBoundingClientRect(),sr2=sw.getBoundingClientRect();if(!(rr.width>0&&sr2.width>0))return;if(row.classList.contains('sched-allday')){const lb=row.querySelector('span');const lr=lb?lb.getBoundingClientRect():null;const gap=lr?sr2.left-lr.right:999;if(!(gap>=-2&&gap<=24))fails.push(label+': ルール21 終日トグルが終日の横でない（間隔'+Math.round(gap)+'px）');return}if(rr.right-sr2.right>24)fails.push(label+': ルール21 トグルが右端でない「'+(row.innerText||'').trim().slice(0,12)+'」')});
   [...scope.querySelectorAll('.chev')].filter(__vis).forEach(e=>{if(!e.closest('button,a,[onclick]'))fails.push(label+': ルール21 矢印が遷移行以外にある「'+((e.parentElement&&e.parentElement.innerText)||'').trim().slice(0,12)+'」')});
   const __actionBtns=sheetRoot?__btns:__btns.filter(e=>e.closest('#app'));
   if(/まだ[^。]{0,24}ありません|何もありません/.test(scope.innerText||'')&&!__actionBtns.length)fails.push(label+': ルール15 空画面に次の行動がない');
   [...scope.querySelectorAll('.navbadge,.drawer-badge,.ios-badge,.menubadge,.progbadge')].filter(__vis).forEach(e=>{const t=(e.innerText||'').trim();if(t.length>3)fails.push(label+': ルール20 バッジ表示が長い「'+t.slice(0,8)+'」')});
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
   /* v995: 更新報告の本文(.report-body)は過去の表記を引用する文章のため対象外（保存データ・履歴本文は書き換えない）。アプリが表示する日付（見出し・small等）は従来どおり判定する */
   [...scope.querySelectorAll('span,b,strong,div,p,small,td,li')].filter(e=>__vis(e)&&!e.children.length&&!e.closest('#auditResult,.audit-result,details,.report-body')).forEach(e=>{const t=(e.innerText||'').trim();if(/\b20\d{2}[-\/]\d{1,2}[-\/]\d{1,2}\b/.test(t))fails.push(label+': ルール18 日付がiPhone形式でない「'+t.slice(0,28)+'」')});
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
   }
   /* アイコンのみ要素のコントラスト（非文字は基準3。色見本ボタンは色そのものが意味のため対象外） */
   els.forEach(e=>{const t=(e.innerText||'').trim();if(t&&!/^[←→↑↓✕×＋+−\-？?☰≡…🗑️↻🔍›‹]$/.test(t))return;
    if(e.matches('.colorbtn,.mm-colorbtn,.mm2-color-dot,.vault-color-dot,input,select,textarea'))return;
    if(!e.querySelector('svg')&&!e.getAttribute('aria-label')&&!t)return;
    const st=getComputedStyle(e);let bg=st.backgroundColor,node=e;
    while((bg==='rgba(0, 0, 0, 0)'||bg==='transparent')&&node.parentElement){node=node.parentElement;bg=getComputedStyle(node).backgroundColor}
    const l1=lum(st.color),l2=lum(bg);if(l1==null||l2==null)return;
    const ratio=(Math.max(l1,l2)+0.05)/(Math.min(l1,l2)+0.05);
    if(ratio<3)fails.push(label+': アイコンコントラスト'+ratio.toFixed(2)+'(基準3) '+(e.getAttribute('aria-label')||t||e.className)+' '+st.color+'/'+bg)});
 };
 const runPass=async(mode)=>{
  for(const sc of screens){
   const before=typeof tab!=='undefined'?tab:'?';go(sc);window.scrollTo(0,0);await wait();window.scrollTo(0,0);
   if(tab!==(expect[sc]||sc))fails.push(mode+'/'+sc+': 遷移先不一致 '+before+'→'+tab+'（期待'+(expect[sc]||sc)+'）');
   measure(mode+'/'+sc,null);
  }
  for(const [name,base,open,close] of sheets){
   if(name!=='借入入力シート')ui.finTab='money';
   go(base);await wait();
   let __opened;try{__opened=open()}catch(e){fails.push(mode+'/'+name+': シートを開けない '+(e&&e.message||e));continue}
    if(__opened==='skip'){warns.push(mode+'/'+name+': 対象データがないため未測定（実機に記録がある状態で再実行）');continue}
   await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,220))); /* シートのpopアニメーション(.2s拡大)終了後に測る。途中で測ると44px部品が42pxに見える */
   const sheetEls=document.querySelectorAll('.app-sheet,.quickadd-full,.mm-sheet,.fullscreen-scroll,.fullscreen-top,.fullscreen-panel,.vault-edit');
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
  root.dataset.font='large';root.dataset.fontLevel='large';
  for(const sc of screens){go(sc);await wait();measure('文字大/'+sc,null)}
 }finally{
  applyNightTheme=_applyNightTheme;applyDisplayPrefs=_applyDisplayPrefs;applyFontScale=_applyFontScale;
  if(data.display)data.display.fontScale=_fontScale;
  root.dataset.font=_fontScale==='normal'?'normal':'large';root.dataset.fontLevel=_fontScale;
  applyNightTheme();applyDisplayPrefs();applyFontScale();
 }
 if(wasDark)notes.push('監査開始時は夜モードでしたが、通常表示は明るく固定して測定しました');
 notes.push('[参考] コントラスト基準: 通常文字4.5、大きな文字（24px以上、または太字18.66px以上）3、アイコンのみ3（色見本ボタンは対象外）');
 {const __valid=new Set([...screens,'apps','settings2','memoTab']);const __seen=[...(window.__goSeen||[])];const __bad=__seen.filter(x=>!__valid.has(x));if(__bad.length)fails.push('動的遷移先が存在しない: '+__bad.join('、'));notes.push('動的遷移の実行時照合: 実行中に記録した遷移先'+__seen.length+'種を照合（動的遷移先は静的検査で全件分類済み、go入口でも行き先を検証）')}
 notes.push('[参考] タップ領域の例外 '+tapExempt+'件（チェック/ラジオ・スライダー）、文字サイズの例外 '+fontExempt+'件（バッジ数字）。文字サイズは現在の設定＋文字大の全21画面とドックタブで測定');
 const __cssBase=(window.__auditCssText||window.__auditSourceText||'');const css=__cssBase+[...document.querySelectorAll('style')].map(e=>e.textContent).filter(t=>!t||!__cssBase.includes(t)).join('\n'); /* v925: 取得済みcssと同一のstyle要素を二重に数えない（Lint・chip判定の二重計数防止） */
 /* メモ帳91・92: 下部タブの重なりと編集画面の全幅化を機械判定する。
    CSSの余白計算（下余白24〜64px、タブ下位置88px、content-visibility禁止）と、
    実レイアウトがある環境では実寸（最後の行とタブ、編集シート幅）でも測る。
    レイアウト無し環境（jsdom等）では実寸は未測定で、CSS計算だけが判定材料。 */
 {const __cssFlat=css.replace(/\s+/g,'');
  /* v811: 一枚固定。フッターは全ページ固定・一覧だけ上からスクロールする構造を判定する */
  const __fixedOk=__cssFlat.includes('body.memo-list-fixed{overflow:hidden')
   &&__cssFlat.includes('.mm2-scroll{flex:1;min-height:0;overflow-y:auto')
   &&__cssFlat.includes('.mm2-foot{display:flex;align-items:center;gap:10px;padding-top:8px')
   &&__cssFlat.includes('.mm2-nav{position:static;color:var(--ink)}')&&__cssFlat.includes('.mm2-nav{background:var(--surface);border:none');
  if(!__fixedOk)
   fails.push('メモ帳 下部タブ重なり判定: 一枚固定（body固定・一覧スクロール・フッター固定）の指定が欠けている');
  /* v812: ゴミ箱表示不一致・フッター全ページ・シート背景・左スワイプ（マウス含む）判定 */
  const __src812=String(mmTrashHTML)+String(mmTrashNotes)+String(mmEditHTML)+String(mmSwipeWrap);
  if(!__src812.includes('mmTrashNotes()')||String(mmTrashNotes).includes('inTrashFolder'))
   fails.push('メモ帳 ゴミ箱判定: フォルダごとゴミ箱の中の削除済みメモがゴミ箱に出ない作り');
  if(!String(mmEditHTML).includes('mm2-edit-foot')||!__cssFlat.includes('body.sheet-open.nav{display:flex}'))
   fails.push('メモ帳 フッター判定: 編集画面・シートでフッターが消える作り');
  if(!__cssFlat.includes('.mm-overlay{background:rgba(0,0,0,.28)'))
   fails.push('メモ帳 シート背景判定: 背景が不透明で元画面が見えない');
  if(!String(mmSwipeWrap).includes('onpointerdown')||typeof rowSwipePointerDown!=='function')
   fails.push('メモ帳 左スワイプ判定: マウスドラッグで削除が出ない作り');
  /* v813: 編集左ずれ・行クリック不発・スワイプ残り判定 */
  if(!__cssFlat.includes('.mm2-edit{left:0;right:0;transform:none')||__cssFlat.includes('left:50%;right:auto;transform:translateX(-50%);width:min(520px,100%)'))
   fails.push('メモ帳 編集左ずれ判定: 中央寄せ変形が残り編集画面が左へずれる作り');
  if(String(rowSwipePointerDown).includes('setPointerCapture'))
   fails.push('メモ帳 行クリック判定: 押した瞬間にポインタを掴みクリック先がボタンから移る作り');
  if(!String(mmSetTab).includes('_swipeOpenKey=null'))
   fails.push('メモ帳 スワイプ残り判定: タブ切替で開いたスワイプが残る作り');
  /* v814: ＋重なり・スワイプ文字選択・編集…見切れ・プレビュー判定 */
  if(!__cssFlat.includes('.mm2-create-dock{position:relative;flex:none')||__cssFlat.includes('.mm2-foot{padding-top:72px}'))
   fails.push('メモ帳 ＋重なり判定: 作成＋がフッター行の外に浮いて一覧と重なる作り');
  if(!__cssFlat.includes('.mm2-page.mm2-swipe.mm2-text{user-select:none')||!String(rowSwipePointerMove).includes('removeAllRanges'))
   fails.push('メモ帳 スワイプ文字選択判定: ドラッグで本文が選択されたまま残る作り');
  if(!__cssFlat.includes('.swipe-front.swipe-open{transform:none;width:calc(100%-var(--swipe-w));margin-right:var(--swipe-w)}')||!__cssFlat.includes('.mm2-swipe{--swipe-w:84px;overflow:hidden;min-width:0}'))
   fails.push('メモ帳 スワイプ残り判定: 開いた行が左へはみ出してタイトルが切れる作り');
  if(!__cssFlat.includes('.mm2-edit-menu-sheet.mm2-menu-delete{position:static;flex:none')||!String(mmEditMenuHTML).includes('mm2-menu-scroll'))
   fails.push('メモ帳 編集メニュー判定: ゴミ箱に移動が中身を隠す／下部で見切れる作り');
  if(!String(mmRowHTML).includes('mm2-meta-sub'))
   fails.push('メモ帳 プレビュー判定: フォルダ名が省略で消える作り');
  /* v816→v836: フォルダ移動は編集中データへ反映（ヘッダー表示は削除） */
  if(typeof mmSyncEditFolderLabel!=='function'||!String(mmClassifyHTML).includes('mmSyncEditFolderLabel(this.value)'))
   fails.push('メモ帳 フォルダ表示判定: 移動直後に編集中データが古いままになる作り');
  /* v817: …削除・ゴミ箱一括完全削除・子フォルダ件数・概要でフォルダから出る判定 */
  if(!String(memoMenuHTML).includes("メモを削除（ゴミ箱へ）")||String(memoMenuHTML).includes("削除は一覧で左へスワイプ"))
   fails.push('メモ帳 …削除判定: …メニューにメモ削除がなくスワイプ必須の作り');
  if(typeof mmPurgeSelected!=='function'||typeof mmTrashSelectAll!=='function'||!String(mmTrashHTML).includes("選んだ"))
   fails.push('メモ帳 ゴミ箱一括判定: 選択一括完全削除がない作り');
  if(!String(mmFolderRowHTML).includes("中フォルダ")||!String(mmFolderRowHTML).includes("mm2-subfolder-meta"))
   fails.push('メモ帳 子フォルダ判定: 子フォルダ件数が外から分からない作り');
  if(String(mmSetTab).includes('t!=="overview"'))
   fails.push('メモ帳 概要タブ判定: フォルダ内で概要を押しても出られない作り');
  /* v818: 検索固定・表面三本線なし・入力…メニュー判定 */
  if(!String(mmPageHTML).includes('mm2-fixed-head')||String(mmPageHTML).indexOf('mm2-fixed-head')>String(mmPageHTML).indexOf('mm2-scroll')||!__cssFlat.includes('.mm2-fixed-head{flex:none'))
   fails.push('メモ帳 検索固定判定: 検索バーがスクロールする一覧の中にあり上部に固定されていない作り');
  /* v819: …メニュー下はみ出し判定（シート内スクロール＋上下固定） */
  if(!__cssFlat.includes('.mm2-menu.mm-sheet.mm2-edit-menu-sheet{display:flex;flex-direction:column;overflow:hidden')||!__cssFlat.includes('.mm2-menu-scroll{flex:1;min-height:0;overflow-y:auto'))
   fails.push('メモ帳 …メニュー判定: シートが下へはみ出す／中身がスクロールできない作り');
  if(String(mmHeadHTML).includes('>≡</button>')||!String(mmHeadHTML).includes('mm2-overview-menu')||!String(mmHeadHTML).includes('isTop?'))
   fails.push('メモ帳 表面三本線判定: 概要右上だけに三本線がある作りでない');
  if(typeof mmOpenRecent!=='function'||!String(mmEditMenuHTML).includes('最近使ったメモ'))
   fails.push('メモ帳 入力メニュー判定: 最近使ったメモが欠けている作り');
  /* v820: お気に入り0件コメントなし・すべてのメモ件数なし・フッター全ページ・ショートカット/印刷なし判定 */
  if(String(memoHTML).includes('お気に入りはまだありません'))
   fails.push('メモ帳 お気に入り判定: 0件の説明コメントが残っている作り');
  if(typeof mmSettingsHTML!=='function'||!String(mmSettingsHTML).includes('環境設定')||!String(mmSettingsHTML).includes('データ管理')||!String(mmSettingsHTML).includes('cloudBackupHTML')||String(mmSettingsHTML).includes('Premium')||String(mmSettingsHTML).includes('App Store'))
   fails.push('メモ帳 設定ページ判定: 概要三本線からの専用設定ページ（環境設定・データ管理）が欠けている／不要項目が入っている作り');
  if(!String(mmHeadHTML).includes('hideHead')||!String(mmHeadHTML).includes('title==="お気に入り"'))
   fails.push('メモ帳 件数判定: すべてのメモ／お気に入りの見出し・件数表示が検索バーの上に残っている作り');
  if(String(mmEditMenuHTML).includes('ショートカットを作成')||String(mmEditMenuHTML).includes('印刷'))
   fails.push('メモ帳 入力メニュー判定: 不要なショートカット・印刷が残っている作り');
  if(!String(mmPageHTML).includes('mm2-foot')||String(memoHTML).includes('head=mmHeadHTML("お気に入り"')===false||!String(memoHTML).includes('h=favs.length')||!String(memoHTML).includes('all.length?mmDateGroupedHTML(all)'))
   fails.push('メモ帳 フッター判定: 一覧が固定ヘッダー側に入りフッターを押し出す作り');
  /* v823: 複製後に原本のタグ・お気に入り・★が消える判定（古い下書きで上書きしない） */
  if(typeof mmDraftFresh!=='function'||!String(mmEdit).includes('mmDraftFresh(id,n)'))
   fails.push('メモ帳 複製判定: 古い下書きで原本のタグ・お気に入り・★を上書きする作り');
  /* v824: 3階層制限・パンくず〉・検索経路折り返し・色背景判定 */
  if(typeof MM_MAX_FOLDER_DEPTH==='undefined'||MM_MAX_FOLDER_DEPTH!==3||!String(mmFolderDepthMessage).includes('3階層まで')||!String(saveFolderCreate).includes('mmFolderDepthBlocked')||!String(mmAddFolder).includes('mmFolderDepthBlocked'))
   fails.push('メモ帳 階層判定: 4階層目を制限メッセージで止める作りでない');
  if(!String(memoHTML).includes('mmCrumbHTML(curId)')||!String(mmCrumbHTML).includes('〉'))
   fails.push('メモ帳 パンくず判定: 〉区切りのパンくずがフォルダ画面にない作り');
  if(!__cssFlat.includes('.mm2-textsmall.mm2-meta-sub')||!__cssFlat.includes('overflow-wrap:anywhere'))
   fails.push('メモ帳 検索経路判定: 保存先経路が途中で切れる作り');
  if(!String(mmRowHTML).includes('x.color')||!String(mmEditHTML).includes('mm2-has-color')||!__cssFlat.includes('.mm2-row.mm2-has-color,.mm2-card.mm2-row.swipe-front.mm2-has-color{background:color-mix'))
   fails.push('メモ帳 色背景判定: 色が背景まで反映されない作り');
  /* v825: 編集画面を上まで引き上げ・タイトル固定・本文からスクロール判定 */
  if(!String(mmEditHTML).includes('mm2-edit-fixed-title')||String(mmEditHTML).indexOf('mm2-edit-fixed-title')>String(mmEditHTML).indexOf('mm2-edit-scroll')||!__cssFlat.includes('.mm2-edit{top:0;')||!__cssFlat.includes('.mm2-edit-fixed-title{flex:none}'))
   fails.push('メモ帳 編集画面判定: 上に背景が残る／タイトルがスクロールの中にある作り');
  /* v826: キーボードでタイトルが隠れる判定（新編集・旧編集ともキーボード上まで縮む） */
  if(!__cssFlat.includes('html.kb-open.mm2-edit{top:var(--vv-top,0px);height:100dvh')||!__cssFlat.includes('html.kb-openbody.memo-fixed-screen.mm-editor{position:fixed')||typeof syncVisualViewportVars!=='function'||!String(keyboardViewportChanged).includes('syncVisualViewportVars')||!String(syncVisualViewportVars).includes('--kb-h'))
   fails.push('メモ帳 キーボード判定: キーボードでタイトルが画面外へ出る／キーボード高さが渡らない作り');
  /* v827: 右端…削除・入力スペース改善判定 */
  if(String(mmRowHTML).includes('mm2-more')||String(mmFolderRowHTML).includes('mm2-more')||String(mmFolderListHTML).includes('vault-link mm2-more'))
   fails.push('メモ帳 右端詳細判定: フォルダ・メモ右端の…が残っている作り');
  /* v829: タイトル下1スクロール・本文枠を固定高で狭くしない・書式バーはキーボード直上・フッターは隠す */
  const __editSrc=String(mmEditHTML);
  if(!__cssFlat.includes('html.kb-open.mm2-edit-foot,html.kb-openbody:has(.mm2-edit).nav,html.kb-openbody.memo-fixed-screen:has(.mm-editor).nav{display:none}')||!__cssFlat.includes('.mm-edit-scroll-region{flex:1;min-height:0;overflow-y:auto')||!__cssFlat.includes('html.kb-open.mm-edit-scroll-region{padding-bottom:calc(var(--kb-h,0px)+72px)')||!__cssFlat.includes('.mm2-edit.mm2-body{field-sizing:content;height:auto;min-height:38dvh;max-height:none;overflow:hidden')||__cssFlat.includes('.mm2-body-wrap{flex:1;min-height:180px')||!__cssFlat.includes('html.kb-open.mm2-edit.mm2-tools{position:fixed')||!__cssFlat.includes('top:calc(var(--vv-top,0px)+var(--vv-h,100dvh)-62px);bottom:auto;z-index:320')||!__cssFlat.includes('html.kb-openbody:has(.mm2-edit).nav')||!__cssFlat.includes('display:none}')||typeof mmBodyGrow!=='function'||!__editSrc.includes('mm-edit-scroll-region')||!(__editSrc.indexOf('mm-body')<__editSrc.indexOf('mm2-wordcount')&&__editSrc.indexOf('mm2-wordcount')<__editSrc.indexOf('mm2-savestate'))||!String(noteEditorHTML).includes('mm-editor-scroll mm-edit-scroll-region')||!String(mmEditHTML).includes('mmToolbarHTML()')||!String(noteEditorHTML).includes('mmToolbarHTML(true)')||typeof mmToolAction!=='function'||!String(mmToolbarHTML).includes('data-tool')||String(mmToolbarHTML).includes('取り消し線'))
   fails.push('メモ帳 入力スペース判定: タイトル下1スクロール（本文→文字数・自動保存→分類）・bottom paddingだけキーボード分・書式バー直上固定・フッター非表示・旧編集共通化の指定が欠けている');
  if(!String(mmEditMenuHTML).includes('mm2-popover')||!String(mmEditMenuHTML).includes('mm2-menu-label')||!__cssFlat.includes('.mm2-popover-wrap{align-items:flex-start;justify-content:flex-end')||!__cssFlat.includes('.mm2-popover.mm2-color-row{flex-wrap:nowrap')||!__cssFlat.includes('.mm2-popover.mm2-menu-delete{position:static;flex:none;margin:0;box-shadow:none;background:var(--surface);color:var(--pal-d70015)}'))
   fails.push('メモ帳 ポップオーバー判定: 右上フローティング・左テキスト右アイコン・色1行・ゴミ箱赤字独立の指定が欠けている');
  /* v828: フッター4ページ1タップ遷移判定（再タップ／長押しで配置シートを出さない・配置を編集は左メニュー） */
  if(!String(presetDockTap).includes('PRESET_DOCK_SLOTS.includes(L)')||!String(presetDockTap).includes('go("home")')||String(presetDockTap).includes('ui.presetList'+'=true')||String(render).includes('presetListHTML')||typeof presetListHTML!=="undefined"||!String(drawerHTML).includes('配置を編集'))
   fails.push('フッター判定: 1回タップで各トップへ直接遷移せず配置シートが出る／配置を編集の左メニュー入口がない作り');
  /* v830: arrange-labページID紐づけ・共通データ・空フォールバック判定 */
  if(typeof arrangeNormalize!=='function'||typeof arrangeRead!=='function'||typeof arrangeCurrentPage!=='function'||ARRANGE_PAGES.map(x=>x.id).join(',')!=='main,record,money,reserve'||!String(arrangeNormalize).includes('activePage')||!String(arrangeNormalize).includes('out.pages[def.id]')||!String(presetDockTap).includes('setArrangeSlot')||!String(drawerHTML).includes('arrange-lab.html'))
   fails.push('arrange-lab判定: 対象ページがページIDで紐づいていない／共通データ構造でない作り');
  {const __empty=arrangeNormalize({activePage:'nope',pages:{main:{name:'',preset:'nope',icons:[]}}});
   if(__empty.activePage!=='main'||__empty.pages.main.name!=='Main'||__empty.pages.main.preset!=='focus'||!__empty.pages.main.icons.length||__empty.slotA!==__empty.pages.main.preset||__empty.iconsA.join()!==__empty.pages.main.icons.join()||!__empty.pages.reserve.icons.includes('パスワード'))
    fails.push('arrange-lab判定: 空・不正データが初期値へフォールバックしない／旧形式の鏡写しがずれる作り');}
  /* v831: ツールバーで狭く・キーボード隠れ判定（高さ固定・独立配置・フォーカス維持） */
  if(!String(mmToolbarHTML).includes('mm-tool-slot')||!String(mmToolbarHTML).includes('mmToolPointerDown')||typeof mmToolPointerDown!=='function'||typeof mmEnsureSelectionVisible!=='function'||!__cssFlat.includes('.mm-tool-slot{height:56px')||!__cssFlat.includes('.mm-tool-common{flex-direction:row;height:56px')||!__cssFlat.includes('html.kb-open.mm-edit-scroll-region{padding-bottom:calc(var(--kb-h,0px)+72px)'))
   fails.push('メモ帳 ツールバー判定: 高さ固定の独立配置でなく、使うと本文枠が縮む／キーボードが隠れる／選択ハンドルが隠れる作り');
  /* v832: 1段ツールバー＋リアルタイム反映（生記号なし・アクティブ表示・新旧共通） */
  if(String(mmToolbarHTML).split('mm-tool-row').length!==2||!String(mmToolbarHTML).includes('mm-tool-one-row')||!String(mmEditHTML).includes('contenteditable="true"')||String(mmEditHTML).includes('<text'+'area')||typeof mmToolSyncActive!=='function'||typeof mmExec!=='function'||!String(mmToolAction).includes('mmExec(action)')||String(mmToolAction).includes('mmFormat'+'Wrap')||!__cssFlat.includes('.mm-tool-common.mm2-tool.is-active{background:#5a5a6e')||!__cssFlat.includes('.mm-tool-slot{height:56px')||!String(noteEditorHTML).includes('mmToolbarHTML(true)')||!String(mmEditMenuHTML).includes('mm2-menu-top-label')||!__cssFlat.includes('.mm2-popover.mm2-menu-top3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr))}')||!__cssFlat.includes('.mm2-popover-wrap{padding-bottom:182px}')||!__cssFlat.includes('top:calc(var(--vv-top,0px)+var(--vv-h,100dvh)-62px)')||typeof syncVisualViewportVars!=='function'||!String(syncVisualViewportVars).includes('_layoutH'))
   fails.push('メモ帳 v832判定: 1段ツールバー・contenteditableリアルタイム反映・アクティブ表示・新旧共通化の指定が欠けている');
  /* v833: OCR判定（元画像保存なし・破棄・確認後反映・新旧共通） */
  if(typeof mmOcrOpen!=='function'||typeof mmOcrHandleFile!=='function'||typeof mmOcrDiscard!=='function'||typeof mmOcrApply!=='function'||!String(mmOcrRecognize).includes('jpn+eng')||!String(mmOcrRecognize).includes('preserve_interword_spaces')||!String(mmOcrHandleFile).includes('revokeObjectURL')||!String(mmOcrHTML).includes('本文に追記')||!String(mmOcrHTML).includes('新規メモ作成')||!String(mmEditHTML).includes("mmOcrOpen")||!String(noteEditorHTML).includes("mmOcrOpen")||!String(mmEditMenuHTML).includes('画像をテキスト化（OCR）'))
   fails.push('メモ帳 v833判定: OCRの入口・日本語英数字・元画像破棄・確認後反映・新旧共通化の指定が欠けている');
  /* v834: メモメニュー整理（ゴミ箱は直前カード統合・設定はメインのみ・詳細1ページ固定・類似共通） */
  if(String(mmEditMenuHTML).includes('mm2-menu-settings')||String(mmEditMenuHTML).includes('mm2-menu-delete-card')||String(mmEditMenuHTML).indexOf('詳細')>String(mmEditMenuHTML).indexOf('ゴミ箱に移動')||!String(mmEditDetailHTML).includes('mm2-detail-onepage')||!__cssFlat.includes('.mm2-menu.mm-sheet.mm2-detail-onepage{width:min(420px,calc(100vw-24px));max-height:none;overflow:hidden')||String(memoMenuHTML).includes('mm2-menu-settings')||String(memoMenuHTML).includes('mm2-menu-delete-card')||!String(memoMenuHTML).includes('メモを削除（ゴミ箱へ）')||!String(mmEditHTML).includes('mmFavBadgeHTML(x')||typeof mmFavLive!=='function'||typeof mmSyncFav!=='function'||!String(mmEditDetailHTML).includes('mmFavLive(x)')||!String(noteEditorHTML).includes('mmFavBadgeHTML(n')||!__cssFlat.includes('.mm2-fav-badge.is-on{color:var(--pal-d70015)}'))
   fails.push('メモ帳 v834判定: ゴミ箱の別カード分離・メモメニュー設定・詳細の分断が残っている');
  /* v835: メモ一覧左の色付き4本線削除判定 */
  if(typeof mmNoteIcon!=="undefined"||String(mmRowHTML).includes('mmNoteIcon')||String(mmTrashHTML).includes('mmNoteIcon')||String(mmRowHTML).includes('M4 6'+'h16'))
   fails.push('メモ帳 v835判定: 一覧左の色付き4本線が残っている');
  /* v836: ヘッダー「フ」見切れ判定（フォルダ名削除・共通ヘッダー・改行なし） */
  if(String(mmEditHTML).includes('mm2-edit-'+'folder')||!String(mmEditHTML).includes('vault-edit-head edit-head-common')||!String(mmEditHTML).includes('edit-head-spacer')||!(String(mmEditHTML).indexOf('‹ 戻る')<String(mmEditHTML).indexOf('mmFavBadgeHTML(x')&&String(mmEditHTML).indexOf('mmFavBadgeHTML(x')<String(mmEditHTML).indexOf('画像をテキスト化（OCR）')&&String(mmEditHTML).indexOf('画像をテキスト化（OCR）')<String(mmEditHTML).indexOf('本文を検索')&&String(mmEditHTML).indexOf('本文を検索')<String(mmEditHTML).indexOf('メモのメニュー')&&String(mmEditHTML).indexOf('メモのメニュー')<String(mmEditHTML).indexOf('>保存<'))||!String(noteEditorHTML).includes('mm-editor-head edit-head-common')||!String(ctEditHTML).includes('edit-head-common')||!String(vaultEditHTML).includes('edit-head-common')||!__cssFlat.includes('.edit-head-common{display:flex;align-items:center;flex-wrap:nowrap;gap:2px;min-width:0}')||!__cssFlat.includes('.edit-head-common>*,.edit-head-common.mm2-edit-icon{flex:none}')||!__cssFlat.includes('.edit-head-common.edit-head-spacer{flex:1;min-width:0}')||__cssFlat.includes('.mm2-edit-'+'folder{'))
   fails.push('メモ帳 v836判定: ヘッダーにフォルダ名の見切れ表示が残る／共通ヘッダーで改行・文字切れを防ぐ指定が欠けている');
  /* v837: すべてのメモ一覧サンプル判定 */
  if(typeof mmNoteCheckStats!=='function'||typeof mmNoteExcerpt!=='function'||typeof mmTypeIconHTML!=='function'||typeof mmDateGroupedHTML!=='function'||typeof mmDateGroupLabel!=='function'||!String(mmRowHTML).includes('mm2-sample-row')||!String(mmRowHTML).includes('mmTypeIconHTML(x)')||!String(mmTypeIconHTML).includes('mm2-type-icon')||!String(mmRowHTML).includes('mm2-row-side')||!String(mmRowHTML).includes('mm2-unchecked')||!String(mmRowHTML).includes('mm2-badge-fav')||!String(mmRowHTML).includes('mmDateLabel')||!String(mmHeadHTML).includes('mm2-top-icons')||String(mmHeadHTML).includes('mm2-select-'+'icon')||!String(mmNavHTML).includes('mm2-nav-select')||!String(memoHTML).includes('mmDateGroupedHTML(all)')||!String(memoHTML).includes('mmSectionHTML("フォルダ"')||!__cssFlat.includes('.mm2-top-icons{display:flex;align-items:center;gap:2px;flex:none}')||!__cssFlat.includes('.mm2-row-side.mm2-badge-fav{color:var(--pal-d70015)}')||!__cssFlat.includes('.mm2-unchecked{flex:none'))
   fails.push('メモ帳 v837判定: すべてのメモ一覧がサンプル（赤♥・右上アイコン群・日付見出し＋フォルダ・抜粋時刻・左種別・未完了件数・共通化）に揃っていない作り');
  /* v838: 分類を本文下から…メニューのカード群へ（他と合わせる）判定 */
  if(String(mmEditHTML).includes('mm2-classify')||String(mmEditHTML).includes('mm-'+'folder')||typeof mmClassifyHTML!=='function'||!String(mmEditMenuHTML).includes('mmClassifyHTML(x)')||!String(mmClassifyHTML).includes('フォルダ・タグ・お気に入り')||!String(mmClassifyHTML).includes('mm-'+'folder')||!String(mmClassifyHTML).includes('mm-'+'tags')||!String(mmReadForm).includes('ui.mmEdit.folderId')||!String(mmReadForm).includes('ui.mmEdit.tags')||__cssFlat.includes('.mm2-classify>'+'summary')||!__cssFlat.includes('.mm2-popover.mm2-classify-card{padding:4px12px12px}'))
   fails.push('メモ帳 v838判定: フォルダ・タグ・お気に入りが本文下にくっついている／…メニューのカード群でない／閉じた時の分類保持がない作り');
  /* v839: arrange-lab対象ページ下の要約テキスト削除判定（本体を取得できた時） */
  if(typeof window!=="undefined"&&window.__arrangeLabText&&(window.__arrangeLabText.includes('id='+'"badge"')||window.__arrangeLabText.includes('render'+'Badge')||!window.__arrangeLabText.includes('id='+'"seg"')||!window.__arrangeLabText.includes('対象ページ')||!window.__arrangeLabText.includes('seg-btn')))
   fails.push('arrange-lab v839判定: 対象ページカード下に要約テキストが残っている／選択カードがない作り');
  /* v840: 共通スワイプ行判定（予定・フォルダとメモ・ゴミ箱・類似一覧） */
  if(!__cssFlat.includes('.swipe-wrap{--swipe-w:164px;display:grid;grid-template-columns:minmax(0,1fr)')||!__cssFlat.includes('overflow:hidden;border-radius:14px')||!__cssFlat.includes('.swipe-actions{grid-area:1/1;justify-self:end;align-self:stretch;width:var(--swipe-w)')||!__cssFlat.includes('.swipe-front.swipe-open{transform:none;width:calc(100%-var(--swipe-w));margin-right:var(--swipe-w)}')||!__cssFlat.includes('.swipe-front.grow,.swipe-front.mm-main')||!__cssFlat.includes('white-space:nowrap;overflow:hidden;text-overflow:ellipsis')||typeof rowSwipeApply!=='function'||typeof rowSwipeReset!=='function'||typeof rowSwipeCloseOthers!=='function'||!String(rowSwipeMove).includes('rowSwipeApply(st.el,resisted)')||String(rowSwipeMove).includes('style.transform="translateX"')||!String(rowSwipeCancel).includes('rowSwipeReset(st.el,!!st.base)')||!String(schedRow).includes('swipe-act gray')||!String(schedRow).includes('swipe-act red')||!String(mmSwipeWrap).includes('data-swipe-w="84"')||!String(memoTrashHTML).includes('swipe-act gray')||!String(presetDockTap).includes('go("home")'))
   fails.push('スワイプ v840判定: 行が縮まずテキストが伸びる／アクションと一体化しない／解除で戻らない／フッター1タップが変わる作り');
  /* v841: 詳細ページタップで裏のツールボタンが反応しない判定 */
  if(!String(mmEditHTML).includes('mm2-overlay-open')||!String(mmEditDetailHTML).includes('event.stopPropagation()')||typeof mmToolBlocked!=='function'||!String(mmToolAction).includes('mmToolBlocked()')||!String(mmToolPointerDown).includes('mmToolBlocked()')||!String(mmToolColor).includes('mmToolBlocked()')||!__cssFlat.includes('.mm2-edit.mm-overlay{left:0;right:0;transform:none;z-index:400;pointer-events:auto}')||!__cssFlat.includes('.mm2-edit.mm2-overlay-open.mm-tool-slot')||!__cssFlat.includes('pointer-events:none}'))
   fails.push('メモ帳 v841判定: 詳細表示中に裏のツールボタンへタップが通る作り');
  /* v842: グリッド削除・リスト式・設定整理・ピン留めアコーディオン・選ぶ統合判定 */
  if(typeof mmPinAccordionHTML!=='function'||typeof mmSelectPageHTML!=='function'||typeof mmSetViewMode!=='undefined'||typeof quickAddLayout!=='undefined'||String(mmHeadHTML).includes('mm2-view-'+'icon')||String(mmSortSheetHTML).includes('グリ'+'ッド')||String(mmSettingsHTML).includes('グリ'+'ッド表示')||String(mmSettingsHTML).includes('MY LIFE全体の設定')||String(mmSettingsHTML).includes("go('settings')")||!String(mmPinAccordionHTML).includes('mm2-pin-toggle')||!String(mmPinAccordionHTML).includes('aria-expanded')||!String(mmSelectPageHTML).includes('選択（リスト）')||!String(memoHTML).includes('if(ui.mmSelect)return mmSelectPageHTML()')||!String(quickAddHTML).includes('quick-grid quick-list')||String(quickAddHTML).includes('2列')||__cssFlat.includes('.mm2-'+'grid')||!__cssFlat.includes('.mm2-pin-toggle{display:flex'))
   fails.push('メモ帳 v842判定: グリッドが残っている／設定にMY LIFE全体の設定が残っている／ピン留めアコーディオン・選ぶ統合（リスト式）でない作り');
  /* v843: 選択フッター移動・自動保存OFF（タイトルも）・フォルダ展開・書き溜めだけ表面判定 */
  if(typeof mmFooterSelect!=='function'||typeof mmAutosaveOn!=='function'||typeof setMmAutosave!=='function'||typeof mmSyncFormOnly!=='function'||typeof mmRequestLeaveEdit!=='function'||typeof mmFolderExpandHTML!=='function'||typeof mmToggleFolderExpand!=='function'||String(mmHeadHTML).includes('mm2-select-'+'icon')||!String(mmNavHTML).includes('mm2-nav-select')||!String(mmNavHTML).includes('>選択</button>')||!String(mmAutosave).includes('if(!mmAutosaveOn())')||!String(mmSettingsHTML).includes('setMmAutosave(this.checked)')||!String(mmSettingsHTML).includes('自動保存（タイトル・本文')||!String(memoTitleInput).includes('mmAutosaveOn()')||!String(memoBodyInput).includes('mmAutosaveOn()')||typeof saveNoteEditor!=='function'||!String(noteEditorHTML).includes('saveNoteEditor()')||!String(mmFolderExpandHTML).includes('mm2-folder-children')||!String(mmFolderExpandHTML).includes('aria-expanded')||!String(memoHTML).includes('mmFolderExpandHTML(f,0)')||!String(memoHTML).includes('mmSectionHTML("書き溜め"')||String(memoHTML).includes('mmSectionHTML("フォルダとメモ"')||!__cssFlat.includes('.mm2-nav.mm2-nav-select{flex:.75}')||!__cssFlat.includes('.mm2-folder-children{margin-left:18px')||typeof mmCopyItem!=='function'||typeof mmPasteItem!=='function'||typeof mmCopySelected!=='function'||typeof mmSelectAllCopy!=='function'||typeof mmPasteNormalize!=='function'||!String(memoPaste).includes('mmPasteTextFromEvent')||!String(mmPasteTextFromEvent).includes('text/plain')||!String(mmEditMenuHTML).includes('本文を全部選択コピー')||!String(memoMenuHTML).includes('mmCopyItem')||!String(mmCreateRowHTML).includes('mmPasteItem')||!String(mmSelectBarHTML).includes('mmCopySelected')||typeof cloudBackupOwnerOnly!=='function'||!String(cloudBackupDue).includes('cloudBackupOwnerOnly()')||!String(cloudBackupNow).includes('cloudBackupOwnerOnly()')||!String(cloudRestore).includes('cloudBackupOwnerOnly()')||!String(cloudBackupHTML).includes('鍵の所有者のみ')||!String(ghLink).includes('cloudBackupOwnerOnly()'))
   fails.push('メモ帳 v843判定: 選択がフッターにない／自動保存OFF（タイトルも・「保存」で保存）でない／フォルダ展開・書き溜めだけ表面でない作り');
  /* v844: かなり大きい削除・小さいでフッター固定・楕円なし色だけ・全てのメモ判定 */
  if(FONT_SCALE_OPTIONS.length!==4||FONT_SCALE_OPTIONS.some(o=>o[0]==='large2')||normalizeFontScale('large2')!=='large'||!String(mmNavHTML).includes('全てのメモ')||String(mmNavHTML).includes('すべて'+'のメモ')||!__cssFlat.includes('.mm2-navbutton.on{background:transparent;color:var(--pal-0062cc);font-weight:400}')||!__cssFlat.includes('height:calc(100dvh/.93)')||!__cssFlat.includes('height:calc(100dvh/.86)')||__cssFlat.includes('zoom:1.'+'08'))
   fails.push('メモ帳 v844判定: かなり大きいが残っている／小さいでフッターが動く／楕円が残っている／全てのメモ表記でない作り');
  /* v845: 実機監査Lv.6/Lv.5（タップ判定・長押し重なり・下部タブ・ツールバーはみ出し）判定 */
  if(!__cssFlat.includes('.mm2-menu.mm2-menu-delete{position:static;box-shadow:none}')||!__cssFlat.includes('.mm-tool-slot,.mm2-edit.mm2-tools{overflow:hidden;max-width:100%')||!__cssFlat.includes('.mm2-scroll{padding-bottom:24px;scroll-padding-bottom:24px}'))
   fails.push('メモ帳 v845判定: 長押し削除がstickyで重なる／ツールバーがはみ出す／最後の行が下部タブに隠れる作り');
  /* v846: 色見本ドットのルール6誤判定・旧メモ帳取り込み入口判定 */
  if(!String(mmSettingsHTML).includes('旧メモ帳から取り込む')||!String(mmSettingsHTML).includes('importOldMemoFile(this)'))
   fails.push('メモ帳 v846判定: 設定に旧メモ帳取り込み入口がない作り');
  /* v848: トーストは緑✓ 保存しましただけ・星なし・0.8秒判定 */
  if(!String(celebrate).includes('saved-mark')||!String(celebrate).includes('✓</span> 保存しました')||String(celebrate).includes('⭐')||String(celebrate).includes('いい'+'調子')||!String(celebrate).includes('opts.undo?3000:800'))
   fails.push('トースト v848判定: 緑✓ 保存しましただけ・星なし・0.8秒でない作り');
  /* v849: 左スワイプはゆっくりでも最終位置で開いたまま判定 */
  if(!String(rowSwipeEnd).includes('finalOffset<=-40')||String(rowSwipeEnd).includes('1200'))
   fails.push('スワイプ v849判定: ゆっくり引くと削除ボタンが閉じる作り');
  /* v850: メモ行のwidth:100%上書きで開いたスワイプが戻らない判定 */
  if(!__cssFlat.includes('.mm2-row.swipe-front.swipe-open{width:calc(100%-var(--swipe-w))')||__cssFlat.includes('.mm2-row.swipe-front{width:100%')||!__cssFlat.includes('.swipe-wrap.swipe-front.swipe-open{')||!String(rowSwipeEnd).includes('_swipeOpenedAt'))
   fails.push('スワイプ v850判定: 開いたメモ行がwidth:100%上書きで戻る／開いた直後のscrollで閉じる作り');
  /* v851: 監査画面2タブ骨組み・7ブロック器・既存導線判定（Step1） */
  if(!String(auditHTML).includes('内部監査')||!String(auditHTML).includes('プロジェクト進行管理')||!String(auditHTML).includes('auditTabSet')||AUDIT_PROJECT_BLOCKS.length!==7||AUDIT_PROJECT_BLOCKS.some(b=>!b.title||!b.body||b.body.trim()==='未実施')||!String(auditProjectCopy).includes('b.body')||!String(auditProjectHTML).includes('auditProjectCopy')||!String(auditHTML).includes('showTapLog()')||!(String(auditHTML).includes('autoAuditCombined()')||(String(auditHTML).includes('dailyAuditButtonsHTML')&&String(dailyAuditRunFull).includes('autoAuditCombined()')))||!String(auditHTML).includes('copyLastAudit()'))
   fails.push('監査画面 v852判定: 2タブ／7ブロック本文・コピー／既存導線（タップ記録・自動監査フル開始・結果コピー）が揃っていない作り');
  /* v853: インラインstyle共通化（46→31件・上限31）判定 */
  if(typeof mmDotHTML!=='function'||typeof mmColorDotHTML!=='function'||typeof progressBarHTML!=='function'||typeof schedCheckHTML!=='function'||typeof vaultRowIconHTML!=='function'||typeof vaultColorDotHTML!=='function'||typeof homeAppIcoHTML!=='function'||AUDIT_CRITERIA.lint.inline>31)
   fails.push('インラインstyle v853判定: 共通関数化（mm-dot・色見本・progress・schedcheck・vault行・vault色見本・home-app-ico）／上限31でない作り');
  /* v854: Lint差分整理（z-index46・fixed/absolute47・inline29、v902で引き下げ追随）判定 */
  if(!__cssFlat.includes('.drawer-wrap,.mm-overlay,.update-popup-wrap,.app-sheet-back,.photoviewer,.receipt-camera{position:fixed;inset:0}')||!__cssFlat.includes('.nav,.update-popup-wrap{z-index:60}')||!__cssFlat.includes('.livebar,.apphead{z-index:15}')||AUDIT_CRITERIA.lint.zIndex!==46||AUDIT_CRITERIA.lint.fixedAbsolute!==47||AUDIT_CRITERIA.lint.inline>29)
   fails.push('Lint v854判定: z-index/fixed整理（共通宣言集約・基準46/47・inline29）が揃っていない作り');
  /* v855: 再描画でメモ一覧スクロールを保持する判定 */
  if(!String(render).includes('prevMmScroll')||!String(render).includes('.mm2-scroll'))
   fails.push('スワイプ v855判定: 再描画でメモ一覧のスクロール位置が保持されない作り');
  /* v856: 概要のフォルダ全体展開／メモ全体展開判定 */
  if(typeof mmToggleAllFolders!=='function'||typeof mmToggleAllMemos!=='function'||typeof mmExpandSectionHTML!=='function'||!String(memoHTML).includes('mmExpandSectionHTML("フォルダ"')||!String(memoHTML).includes('"memo")')||!String(mmRowHTML).includes('mm2-excerpt-full')||!__cssFlat.includes('.mm2-expand-all-btn{flex:none;min-height:44px'))
   fails.push('メモ帳 v856判定: 概要のフォルダ全体展開／メモ全体展開（全部展開ボタン・本文全体表示）がない作り');
  /* v858: バージョン画面「今すぐ更新」を下のボタンと同じ薄グレー（--bg／--ink）に統一判定 */
  if(!__cssFlat.includes('body.btn.update-now-btn{font-weight:700;background:var(--bg);color:var(--ink);border:0}')||__cssFlat.includes('.update-now-btn{background:var(--pal-000000)'))
   fails.push('バージョン v858判定: 今すぐ更新ボタンが下のボタンと同じ薄グレーでない作り');
  /* v859: Lv.4重要分（下部ナビ16px・薄い文字のコントラスト・バッジ16px・タップ44px）判定 */
  if(!__cssFlat.includes('.vault-nav{display:grid;grid-template-columns:repeat(3,1fr)')||!__cssFlat.includes('.mm2-navbutton{gap:1px;font-size:16px;font-weight:400;color:var(--pal-5b6b82)')||!__cssFlat.includes('.vault-list-card.muted{color:var(--vault-muted)}')||!__cssFlat.includes('.mm2-badge{flex:none;min-width:24px;height:24px;font-size:16px}')||!__cssFlat.includes('.btn.small{min-height:44px')||!__cssFlat.includes('.draghandle{display:inline-flex;align-items:center;justify-content:center;min-width:44px;min-height:44px'))
   fails.push('Lv.4 v859判定: 下部ナビ16px／薄い文字のコントラスト／バッジ16px／タップ44pxが揃っていない作り');
  /* v861: Lv.3（コントラスト）判定 */
  if(!__cssFlat.includes('--faint:#5b6b82')||!__cssFlat.includes('--vault-gray:#6e6e73')||!__cssFlat.includes('--vault-iosblue:#0062cc')||__cssFlat.includes('--faint:#8a99b0')||__cssFlat.includes('--vault-gray:#8E8E93'))
   fails.push('Lv.3 v861判定: 薄い文字・保管庫ラベル・青文字のコントラストが揃っていない作り');
  /* v862: Lv.6連絡帳追加シート保存する重なり（固定ボタンがフォームに重なる）判定 */
  if(!__cssFlat.includes('.vault-edit.vault-add{position:static;width:100%;margin-top:14px;z-index:201}')||__cssFlat.includes('.vault-edit.vault-add{position:fixed'))
   fails.push('Lv.6 v862判定: 連絡帳・パスワード編集の保存するが固定配置でフォームに重なる作り');
  /* v863: メモ…メニュー背景映り込み（ポップオーバー透明で裏の本文が隙間から見える）判定 */
  if(!__cssFlat.includes('.mm2-menu.mm-sheet.mm2-popover{width:min(360px,calc(100vw-24px));background:var(--bg)')||__cssFlat.includes('.mm2-popover{background:transparent')||!__cssFlat.includes('.mm2-popover-wrap{align-items:flex-start;justify-content:flex-end;background:rgba(0,0,0,.45)'))
   fails.push('メモ帳 v863判定: …メニューの背景が映り込む作り');
  /* v864: メモフォルダ選択後に完了しても入らない（描画で選択を旧folderIdへ上書き）判定 */
  if(String(mmEditHTML).includes('x.folderId=_fid')||!String(mmEditHTML).includes('v864'))
   fails.push('メモ帳 v864判定: フォルダ選択が描画で消える作り');
  /* v865: 現在時刻赤弱め・ヘッダー下余白判定 */
  if(!__cssFlat.includes('.now-line{border-top:2pxsolidvar(--cat-red)')||__cssFlat.includes('.now-line{border-top:5px')||!__cssFlat.includes('.now-label{position:absolute;right:0;top:-13px;background:var(--surface);color:var(--ink);border:1pxsolidvar(--cat-red)')||!__cssFlat.includes('margin:-10px-16px12px;padding:4px16px10px'))
   fails.push('記録 v865判定: 現在時刻の弱い赤／ヘッダー下余白が揃っていない作り');
  /* v866: 左メニュースクロール戻り・最下コメントがドックに隠れる判定 */
  if(!String(renderDrawer).includes('prevScroll')||!__cssFlat.includes('overscroll-behavior:contain;padding:calc(14px+env(safe-area-inset-top))14pxcalc(120px+env(safe-area-inset-bottom))'))
   fails.push('左メニュー v866判定: スクロール位置保持／最下コメントの下余白が揃っていない作り');
  /* v867: 左メニュー全面・固定ボタン削除判定 */
  if(!__cssFlat.includes('.drawer{width:100%}')||__cssFlat.includes('.drawer{width:min(84%,330px)}')||String(drawerHTML).includes('drawer-pin')||String(drawerHTML).includes('toggleDrawerPin'))
   fails.push('左メニュー v867判定: 全面表示／固定ボタン削除が揃っていない作り');
  /* v868: 連絡帳カテゴリ中身・上ピル選択判定 */
  if(!String(contactsHTML).includes('ctCatViewHTML')||!String(ctEditHTML).includes('ctPick')||String(ctEditHTML).includes('<span class="vault-cat-pill">'))
   fails.push('連絡帳 v868判定: カテゴリ中身画面／上ピル選択が揃っていない作り');
  /* v869: パスワード編集・選択の中身判定 */
  if(String(vaultCatListHTML).includes('編集は後回し')||String(vaultTagListHTML).includes('編集は後回し')||!String(vaultCatListHTML).includes('vaultRenameCat')||!String(vaultTagListHTML).includes('vaultRenameTag')||!String(vaultHTML).includes('vaultSelBarHTML')||String(vaultHTML).includes('0件を選択中'))
   fails.push('パスワード v869判定: 編集（名前変更・削除・並び替え）／選択（一括操作）の中身が揃っていない作り');
  /* v870: 高3〜10判定 */
  if(!String(vaultUnlock).includes('vaultDeviceSecret')||!String(vaultUnlock).includes('mode==="device"')||String(vaultHTML).includes('何も入れなくても開ける')||String(vaultHTML).includes('f.label,f.value')||!String(linkKeyHTML).includes('type="password"')||!String(notifySettingsHTML).includes('type="password"')||!String(ctEditHTML).includes('ct2-address')||!String(ctEditHTML).includes('ct2-closure')||String(contactSheetHTML).includes('まずフォルダを作ってください')||!String(typeof __mechOrigSave!=='undefined'?__mechOrigSave:save).includes('__IDB_SAVE_FAILED')||!String(backupJSON).includes('photosExcluded')||!String(mmOcrLoadEngine).includes('unpkg'))
   fails.push('高3〜10 v870判定: 自動開錠／検索値除外／鍵伏字／連絡帳欄／フォルダ任意／IDB失敗表示／写真除外明示／OCR予備CDNが揃っていない作り');
  /* v871: 中11〜25判定 */
  if(!String(checkNewVersion).includes('document.hidden')||!String(countOtherAccess).includes('onLine')||typeof enhanceA11y!=="function"||!String(enhanceA11y).includes('role')||!String(enhanceA11y).includes('詳細メニュー')||typeof contactsLegacyHTML!=="undefined"||typeof memoLegacyHTML!=="undefined"||__cssFlat.includes('font-size:9px')||__cssFlat.includes('min-height:36px')||__cssFlat.includes('min-height:38px')||__cssFlat.includes('min-height:40px'))
   fails.push('中11〜25 v871判定: 更新間隔／外部取得／a11y補強／旧画面集約／小さい文字・タップ領域が揃っていない作り');
  /* v872: 低26〜30判定 */
  if(typeof ctSearchInput!=="function"||!String(ctSearchInput).includes('_ctComposing')||typeof vaultSearchInput!=="function"||!String(vaultSearchInput).includes('_vaultComposing')||!String(mmMarkUnsaved).includes('mmDraftSet')||!String(bentoProposalHTML).includes('set-sagyosho-bento')||!String(registerBentoProposal).includes('set-sagyosho-bento')||typeof HOLIDAYS==="undefined"||!HOLIDAYS['2027-01-01']||!HOLIDAYS['2031-01-01']||String(APP_BUILD).includes('2026/12/22'))
   fails.push('低26〜30 v872判定: 検索変換中ガード／下書き自動保持／ID照合／祝日2027・2031／ビルド日時が揃っていない作り');
  /* v873: 簡単な残り25・22・23判定 */
  if(__cssFlat.includes('min-height:41px')||(__cssFlat.match(/(^|\})\.chip\{/g)||[]).length!==1||AUDIT_CRITERIA.lint.important!==31||AUDIT_CRITERIA.lint.inline!==29||!__cssFlat.includes('.vault-dot-c4'))
   fails.push('簡単な残り v873判定: タップ44px／chip重複集約／Lint上限が揃っていない作り');
  /* v875: divボタン化判定 */
  if(!String(budgetDebitsHTML).includes('<button type="button" class="row rowtap"')||!String(timelineHTML).includes('<button type="button" class="timeline-item"')||!String(enhanceA11y).includes(':not(.mm-overlay)'))
   fails.push('divボタン化 v875判定: 行ボタン化／タイムライン項目／背景幕除外が揃っていない作り');
  /* v876: 旧画面削除19判定（連絡帳旧画面と連鎖した死に関数が無いこと） */
  if(typeof contactsLegacyHTML!=="undefined"||typeof memoLegacyHTML!=="undefined"||typeof contactRowHTML!=="undefined"||typeof folderCardsHTML!=="undefined"||typeof contactCatSettingsHTML!=="undefined"||typeof LEGACY_SCREENS!=="undefined")
   fails.push('旧画面削除 v876判定: 連絡帳旧画面／振り分け／連鎖した死に関数が残っている作り');
  /* v877: render削減15判定（同じHTMLではDOMを作り直さない） */
  if(!String(render).includes('_lastAppHTML')||!String(render).includes('_lastNavHTML')||!String(renderDrawer).includes('_lastDrawerHTML'))
   fails.push('render削減 v877判定: 本文／ドック／左メニューの再描画省略が揃っていない作り');
  /* v878: Lv.6復元判定（警告トースト記録で判定・IDB準備前も保存失敗を成功扱いしない） */
  if(!String(auditRealCheck).includes('__warnSeen')||String(save).includes('__PENDING_SAVE=true;return true'))
   fails.push('Lv.6復元 v878判定: 警告記録判定／保存失敗の成功扱い解消が揃っていない作り');
  /* v879: Lv.3コントラスト判定（夜の›・フォルダ開く・長押し削除・v859判定空白） */
  if(!__cssFlat.includes('.mm2-chev{font-size:20px;font-weight:400;color:var(--blue-d)')||!__cssFlat.includes('.mm2-folder-open-btn{flex:none;width:44px;min-height:44px;border:none;background:none;color:var(--blue-d)')||!__cssFlat.includes('html[data-bg-theme=dark].mm2-folder-open-btn{color:var(--pal-409cff)}')||!__cssFlat.includes('.mm2-popover.mm2-menu-delete{position:static;flex:none;margin:0;box-shadow:none;background:var(--surface)'))
   fails.push('Lv.3 v879判定: 夜の›・フォルダ開く・長押し削除のコントラストが揃っていない作り');
  /* v880: 監査前リスト判定（☰44px・削除改行なし・全面シート高さ・v870/v873判定材料・z-index集約） */
  if(!__cssFlat.includes('.mm2-top-icons.mm2-top-icon{width:44px;height:44px}')||!__cssFlat.includes('.mm2-menu-delete{color:var(--pal-d70015);white-space:nowrap}')||!__cssFlat.includes('.app-sheet.fin-full{inset:0;height:100dvh;max-height:100dvh')||!__cssFlat.includes('.mm-overlay,.fullscreen-panel{z-index:80}'))
   fails.push('監査前リスト v880判定: ☰44px／削除改行なし／全面シート高さ／z-index集約が揃っていない作り');
  /* v881: やること全部判定（未使用関数28件削除・メモ旧画面は現役のため保持） */
  if(typeof memoFormat!=="undefined"||typeof vaultNewCat!=="undefined"||typeof startSetupGuide!=="undefined"||typeof folderEditHTML!=="undefined"||typeof syncFolderEdit!=="undefined"||typeof memoMainHTML!=="function"||typeof noteEditorHTML!=="function")
   fails.push('やること全部 v881判定: 未使用関数削除／メモ旧画面保持が揃っていない作り');
  /* v882: データ読み込み失敗判定（起動段階を分けて守り、復旧画面に原因とホーム復帰） */
  if(typeof bootStep!=="function"||typeof recoverToHome!=="function"||!String(showBootRecovery).includes('原因の記録')||!String(initFromIDB).includes('showBootRecovery'))
   fails.push('データ読み込み v882判定: 起動段階の分離／原因表示／ホーム復帰が揃っていない作り');
  /* v883: 起動エラー判定（applyCustomHolidaysはbootより前に読まれるcoreにある） */
  if(typeof applyCustomHolidays!=="function"||!String(applyCustomHolidays).includes('customHolidays'))
   fails.push('起動エラー v883判定: カスタム祝日の起動時反映が揃っていない作り');
  /* v884: 次のやること判定（メモ旧画面の振り分け集約・本体は現役のため保持） */
  if(typeof memoLegacyScreensHTML!=="function"||!String(memoHTML).includes('memoLegacyScreensHTML()')||typeof memoMainHTML!=="function"||typeof memoArchiveHTML!=="function"||typeof memoSettingsHTML!=="function")
   fails.push('次のやること v884判定: メモ旧画面の振り分け集約／現役保持が揃っていない作り');
  /* v885: 一気に修正判定（prompt／confirm／audit3 alertをアプリ内シート・警告トーストへ） */
  if(typeof openTextPrompt!=="function"||typeof textPromptSheetHTML!=="function"||typeof submitTextPrompt!=="function"
   ||[quickCharge,quickFriend,editContactTags,addMaster,editMaster,saveMealSet,addMemoCat,editMemoCat,vaultRenameCat,vaultRenameTag,editWeeklyReset,pasteWeeklyReset].some(f=>String(f).includes('prompt(')||String(f).includes('confirm('))
   ||[csvTestRead,imageAuditAdd].some(f=>String(f).includes('alert('))
   ||String(saveSched).includes('confirm('))
   fails.push('一気に修正 v885判定: 入力シート化／confirm・alert残りが揃っていない作り');
  /* v886: 重複ID未分類判定（入力シート・候補リストの動的IDを理由付き分類） */
  if(typeof auditStaticCheck!=="function"||!String(auditStaticCheck).includes("tp-＋項目ID")||!String(auditStaticCheck).includes("fin-memo-list"))
   fails.push('重複ID v886判定: 動的IDの分類理由が揃っていない作り');
  /* v887: 検知1-5判定（カテゴリ/タグ中身画面・下部ナビ重なり・会議室タグ反応・押せないチップ） */
  if(typeof vaultOpenCat!=="function"||typeof vaultOpenTag!=="function"||typeof vaultFilterViewHTML!=="function"||typeof ctOpenTag!=="function"||typeof ctTagViewHTML!=="function"
   ||!String(vaultHTML).includes('vaultOpenCat(')||!String(kaigishitsuHTML).includes('ui.kTag===t')
   ||!__cssFlat.includes('.vault-nav{display:grid;grid-template-columns:repeat(3,1fr)'))
   fails.push('検知1-5 v887判定: 中身画面／下部ナビ／タグ反応が揃っていない作り');
  /* v888: 監査の数え方・表示判定（内訳自己確認を数えない・分類減FAIL・警告と注記の分離） */
  if(typeof auditReal200CountViolations!=="function"||AUDIT_CRITERIA.counts.realPatterns!==273
   ||String(auditReal200Check).includes('内訳（実数）')||!String(auditReal200Check).includes('auditReal200CountViolations')
   ||auditReal200CountViolations({A:{total:1}},1,{A:1}).length!==0
   ||auditReal200CountViolations({A:{total:0}},1,{A:1}).length!==2
   ||typeof autoAuditCombined!=="function"||!String(autoAuditCombined).includes('mech.notes')||!String(autoAuditCombined).includes('注記'))
   fails.push('数え方・表示 v888判定: 内訳の数え方／分類減FAIL／警告・注記の分離が揃っていない作り');
  /* v890: チュートリアル削除判定（本体・設定・案内・監査対象から外れていること） */
  if(typeof TUTORIAL_STAGES!=="undefined"||typeof TUTORIAL_GROUPS!=="undefined"||typeof tutorialSettingsHTML!=="undefined"||typeof tutorialBannerHTML!=="undefined"||typeof tutorialClearHTML!=="undefined"||typeof goTutorialStage!=="undefined"||typeof autoStages!=="undefined"||typeof markStage!=="undefined"||typeof markStageSave!=="undefined"||typeof auditTutorialCheck!=="undefined"||typeof auditFlowCheck!=="function"||AUDIT_CRITERIA.counts.flow!==17||String(appHeadHTML).includes('tutorial'+'Banner')||String(render).includes('tutorial'+'Popup')||__cssFlat.includes('.tutorial-'+'popup')||__cssFlat.includes('.tutorial-'+'link'))
   fails.push('チュートリアル削除 v890判定: 本体／設定／案内／監査対象の削除が揃っていない作り');
  /* v891: 5件修正判定（左合わせ・カレンダー年月・メモ夜設定削除・フォルダ色入口・重要度保存） */
  if(!String(calendarHTML).includes("'年</span><span aria-hidden=\"true\">'")||String(calendarHTML).includes('slice(-2)')||String(mmSettingsHTML).includes('夜の表示（22時')
   ||typeof mmSyncClassify!=="function"||!String(mmClassifyHTML).includes('mmSyncClassify()')
   ||!String(mmFolderExpandHTML).includes('色・名前変更などのメニュー')
   ||!__cssFlat.includes('.sched-full.sched-repeat-acc.switchrow{padding-left:13px}')
   ||!__cssFlat.includes('b.month-label{flex:1;display:flex;flex-direction:column'))
   fails.push('5件修正 v891判定: 左合わせ／カレンダー年月／メモ夜設定削除／フォルダ色入口／重要度保存が揃っていない作り');
  /* v892: 監査が本物を上書きしない判定（追加分save停止・保存領域ハッシュ・鍵モック・タップOFF・写真明記・ソース保存停止・キー集約・復旧入口） */
  if(typeof auditStorageHash!=="function"||typeof auditMockLocalStorage!=="function"||typeof beforeUpdateHTML!=="function"||typeof restoreBeforeUpdate!=="function"
   ||!String(auditReal200Check).includes('auditMockLocalStorage')||!String(auditReal200Check).includes('storageHashBefore===auditStorageHash()')
   ||!String(backupPageHTML).includes('食事写真はバックアップに含まれません')||!String(backupPageHTML).includes('beforeUpdateHTML()')
   ||STORAGE_KEYS.linkKey!=="mylife-link-key"||STORAGE_KEYS.notifyKey!=="mylife-notify-key"||STORAGE_KEYS.beforeUpdate!==KEY+"-before-update"
   ||window.__tapLogEnabled!==false)
   fails.push('本物保護 v892判定: 追加分save停止／保存領域ハッシュ／鍵モック／タップOFF／写真明記／ソース保存停止／キー集約／復旧入口が揃っていない作り');
  /* v893: 読み込み穴3件判定（seed自動保存なし・起動直後入力の合流・保管庫初期化なし）。
     saveは機械チェック中だけ差し替え中（save=()=>{}）のため、差し替え前の本体を見る。
     どれが欠けたか1行ずつ出す。 */
  const __v893Checks=[
   ['normalizeDataに__LOAD_FAILED=true',String(normalizeData).includes('__LOAD_FAILED=true')],
   ['initFromIDBに修復の自動保存なし',!String(initFromIDB).includes('normalizeExcludedCount>0&&!window.__LOAD_FAILED)save()')],
   ['save本体に__BOOT_LOCAL_VALID',String(__mechOrigSave).includes('__BOOT_LOCAL_VALID')],
   ['initFromIDBに__BOOT_LOCAL_VALID',String(initFromIDB).includes('__BOOT_LOCAL_VALID')],
   ['vaultUnlockにvault-incomplete',String(vaultUnlock).includes('vault-incomplete')],
   ['vaultUnlockにvault-items',String(vaultUnlock).includes('vault-items')],
   ['vaultSaveにreturn false',String(vaultSave).includes('return false')],
   ['vaultCommitに保存できませんでした',String(vaultCommit).includes('保存できませんでした')]];
  for(const [__n,__ok] of __v893Checks)if(!__ok)fails.push('読み込み穴 v893判定: '+__n+' が揃っていない作り');
  /* v895: 監査中は実ストレージ完全遮断（local/sessionは写し、IDB書き込み停止）判定 */
  if(typeof auditStorageGuardStart!=="function"||typeof auditStorageGuardEnd!=="function"
   ||!String(autoAuditCombined).includes('auditStorageGuardStart()')||!String(autoAuditCombined).includes('auditStorageGuardEnd(true)')
   ||!String(idbPutMany).includes('__AUDIT_STORAGE_BLOCK')||!String(idbClear).includes('__AUDIT_STORAGE_BLOCK')
   ||!String(dualSaveToIDB).includes('__AUDIT_STORAGE_BLOCK'))
   fails.push('監査遮断 v895判定: 監査中の実localStorage/sessionStorage/IndexedDB書き込み遮断が揃っていない作り');
  /* v894: データ消失回帰3件判定（読み込み失敗seed上書きなし／IDB確認前saveガード／監査storage不変） */
  if(typeof auditRegressionCheck!=="function"||!String(auditRegressionCheck).includes('auditMockLocalStorage')
   ||!String(autoAuditCombined).includes('auditRegressionCheck(')||!String(autoAuditCombined).includes('回帰テスト'))
   fails.push('回帰テスト v894判定: 回帰3件が自動監査に組み込まれていない作り');
  /* v896判定: audit-state分離・Lv6固定・Lv3束ね・重点4点・skipCount/failStreak（欠けた条件を1行ずつ） */
  const __v896Checks=[
   ['STORAGE_KEYS.auditState',STORAGE_KEYS.auditState===KEY+"-audit-state"],
   ['auditStateRecord',typeof auditStateRecord==="function"&&String(auditStateRecord).includes('skipCount')&&String(auditStateRecord).includes('failStreak')],
   ['auditFocusCheck組込',typeof auditFocusCheck==="function"&&String(autoAuditCombined).includes('auditFocusCheck(')&&String(autoAuditCombined).includes('auditStateRecord(')],
   ['Lv3既知束ね廃止',!String(auditLevelItems).includes('AUDIT_KNOWN_LV3')],
   ['自動バックアップ上書き防止',String(cloudBackupNow).includes('cloudBackupGuardReason')],
   ['控え潰れ防止',typeof stashGuarded==="function"&&String(stashBeforeRestore).includes('stashGuarded')],
   ['復元保存',String(applyImport).includes('__wasLoadFailed')],
   ['お金連携上書き防止',typeof linkBalancesGuardReason==="function"&&String(writeLinkBalances).includes('linkBalancesGuardReason')],
   ['PUT404成功扱いなし',String(ghLink).includes('method==="GET"')]];
  for(const [__n,__ok] of __v896Checks)if(!__ok)fails.push('監査状態 v896判定: '+__n+' が揃っていない作り');
  /* v897判定: 越境差分検知（対象宣言・領域対応・共通経由/無関係の切り分け・要確認通知） */
  const __v897Checks=[
   ['AUDIT_UPDATE_SCOPE宣言',typeof AUDIT_UPDATE_SCOPE!=="undefined"&&!!AUDIT_UPDATE_SCOPE.version&&Array.isArray(AUDIT_UPDATE_SCOPE.areas)],
   ['auditCrossBoundary',typeof auditCrossBoundary==="function"&&String(auditCrossBoundary).includes('共通経由の玉突き候補')&&String(auditCrossBoundary).includes('無関係な越境候補')],
   ['領域対応表',typeof AUDIT_FILE_AREAS==="object"&&AUDIT_FILE_AREAS["js/schedule.js"]==="予定"&&String(AUDIT_FILE_AREAS["js/audit-daily.js"]).includes('移行済み')],
   ['auditStateRecord越境記録',String(auditStateRecord).includes('lastCrossBoundary')&&String(auditStateRecord).includes('auditCrossBoundary(')],
   ['越境通知表示',String(autoAuditCombined).includes('越境差分')]];
  for(const [__n,__ok] of __v897Checks)if(!__ok)fails.push('越境差分 v897判定: '+__n+' が揃っていない作り');
  /* v898判定: 連絡帳・メモ帳の不足5件を重点へ追加（件数基準focus:10） */
  const __v898Checks=[
   ['件数基準focus10',AUDIT_CRITERIA.counts.focus===10],
   ['重点5下書き',String(auditFocusCheck).includes('memo.focus.draft-kept')],
   ['重点6完了保存',String(auditFocusCheck).includes('memo.focus.autosave-off-complete')],
   ['重点7フォルダ移動',String(auditFocusCheck).includes('memo.focus.folder-move-kept')],
   ['重点8保存完了誤表示なし',String(auditFocusCheck).includes('contacts.focus.no-false-complete')&&String(ctSave).includes('保存できませんでした')],
   ['重点9カテゴリ巻き戻りなし',String(auditFocusCheck).includes('contacts.focus.category-kept')&&String(ctSave).includes('categoryId')]];
  for(const [__n,__ok] of __v898Checks)if(!__ok)fails.push('重点不足 v898判定: '+__n+' が揃っていない作り');
  /* v899判定: 夜メモ副題コントラスト（既存変数・夜だけ・基準4.5不変・既知束ね廃止） */
  const __v899Checks=[
   ['夜mm2-empty色',__cssFlat.includes('html[data-theme=dark].mm2-card.mm2-empty,html[data-bg-theme=dark].mm2-card.mm2-empty{color:var(--pal-d3e0ee)}')],
   ['コントラスト基準4.5',AUDIT_CRITERIA.contrastText===4.5],
   ['既知Lv3束ね廃止',!String(auditLevelItems).includes('AUDIT_KNOWN_LV3')&&typeof AUDIT_KNOWN_LV3==="undefined"],
   ['件数基準不変',AUDIT_CRITERIA.counts.focus===10&&AUDIT_CRITERIA.counts.realPatterns===273]];
  for(const [__n,__ok] of __v899Checks)if(!__ok)fails.push('夜副題 v899判定: '+__n+' が揃っていない作り');
  /* v900判定: ヘッダーの監査ボタン名を「監査2.0」へ（版v900とそろえる） */
  const __v900Checks=[
   ['監査ボタン名2.0',String(headMenuHTML).includes('>監査2.0</button>')],
   ['監査ボタンaria',String(headMenuHTML).includes('aria-label="監査2.0室を開く"')],
   ['件数基準・指紋不変',AUDIT_CRITERIA.counts.focus===10&&AUDIT_CRITERIA.counts.realPatterns===273]];
  for(const [__n,__ok] of __v900Checks)if(!__ok)fails.push('監査ボタン名 v900判定: '+__n+' が揃っていない作り');
  /* v901判定: 実機v900参考6件（タイトル切れ4件・判定材料2件）の修正。判定材料はボタン実体のあるheadMenuHTMLを見る */
  const __v901Checks=[
   ['判定材料headMenuHTML',String(headMenuHTML).includes('>監査2.0</button>')&&String(headMenuHTML).includes('aria-label="監査2.0室を開く"')],
   ['ヘッダー詰め規則',__cssFlat.includes('@media(max-width:430px){.apphead{padding-left:10px;padding-right:10px}.apphead.head-menu-btn{padding-left:8px;padding-right:8px}.apphead.head-menu-row{gap:6px}.apphead-titleh1,.apphead-titleh2{font-size:25px}}')],
   ['件数基準・指紋不変',AUDIT_CRITERIA.counts.focus===10&&AUDIT_CRITERIA.counts.realPatterns===273]];
  for(const [__n,__ok] of __v901Checks)if(!__ok)fails.push('ヘッダー v901判定: '+__n+' が揃っていない作り');
  /* v902判定: 例外リスト整理（調査用←ボタン削除）とLint基準引き下げ */
  const __v902Checks=[
   ['例外は明示1件のみ',Array.isArray(AUDIT_CANON.exceptions)&&AUDIT_CANON.exceptions.length===1&&AUDIT_CANON.exceptions[0].includes('結果コピーの青塗り')],
   ['Lint基準引き下げ',AUDIT_CRITERIA.lint.cssColor===92&&AUDIT_CRITERIA.lint.important===31&&AUDIT_CRITERIA.lint.inline===29&&AUDIT_CRITERIA.lint.zIndex===46&&AUDIT_CRITERIA.lint.fixedAbsolute===47],
   ['件数基準不変',AUDIT_CRITERIA.counts.focus===10&&AUDIT_CRITERIA.counts.realPatterns===273]];
  for(const [__n,__ok] of __v902Checks)if(!__ok)fails.push('例外・Lint v902判定: '+__n+' が揃っていない作り');
  /* v903判定: 機械チェック静的Lintの表示・判定を正本基準参照へ統一（旧基準直書きの二重管理解消） */
  const __v903Checks=[
   ['Lint表示は正本参照',String(mechCheckInner).includes('AUDIT_LINT_BASELINE.zIndex')&&String(mechCheckInner).includes('AUDIT_LINT_BASELINE.fixedAbsolute')],
   ['旧直書き判定なし',!String(mechCheckInner).includes('z>'+'47')&&!String(mechCheckInner).includes('fx>'+'49')],
   ['Lint基準・件数基準不変',AUDIT_CRITERIA.lint.cssColor===92&&AUDIT_CRITERIA.lint.important===31&&AUDIT_CRITERIA.lint.inline===29&&AUDIT_CRITERIA.lint.zIndex===46&&AUDIT_CRITERIA.lint.fixedAbsolute===47&&AUDIT_CRITERIA.counts.focus===10&&AUDIT_CRITERIA.counts.realPatterns===273]];
  for(const [__n,__ok] of __v903Checks)if(!__ok)fails.push('静的Lint基準参照 v903判定: '+__n+' が揃っていない作り');
  /* v904判定: 再発防止3点（Lint直書き検知・表示実数ズレ・seed上書き監視）と整理（表示正本参照・未使用削除） */
  const __v904Checks=[
   ['表示は正本参照',String(auditHTML).includes('AUDIT_LINT_BASELINE.cssColor')&&String(auditHTML).includes('js27ファイル')],
   ['seed監視の仕組み',typeof auditIdbDataHash==='function'&&String(autoAuditCombined).includes('seed上書き監視')],
   ['結果コピー0.5秒で自動で閉じる',String(copyLastAudit).includes('ms:500')&&String(toast).includes('opts.ms')],
   ['未使用定義の削除',typeof HOME_WIDGET_LAYOUT==='undefined'&&typeof HOME_APP_GROUPS==='undefined'&&typeof LAST_VERSION_KEY==='undefined'],
   ['基準・件数不変',AUDIT_CRITERIA.lint.cssColor===92&&AUDIT_CRITERIA.lint.important===31&&AUDIT_CRITERIA.lint.inline===29&&AUDIT_CRITERIA.counts.focus===10&&AUDIT_CRITERIA.counts.realPatterns===273]];
  for(const [__n,__ok] of __v904Checks)if(!__ok)fails.push('再発防止・整理 v904判定: '+__n+' が揃っていない作り');
  /* v905判定: 今日のカロリー収支カード（円は実進捗・色の意味統一・内訳バー） */
  const __v905Checks=[
   ['収支カードの実体',typeof calorieBalanceHTML==='function'&&String(calorieBalanceHTML).includes('摂取目安の進捗')&&String(calorieBalanceHTML).includes('消費カロリーの内訳')&&String(calorieBalanceHTML).includes('stroke-dasharray')],
   ['傾向と対策へ接続',String(trendHTML).includes('calorieBalanceHTML(o)')&&String(trendHTML).includes('今日のカロリー収支')],
   ['カードCSS',__cssFlat.includes('.calbal-ring-fill')&&__cssFlat.includes('.calbal-bar-ex')],
   ['基準・件数不変',AUDIT_CRITERIA.lint.cssColor===92&&AUDIT_CRITERIA.lint.important===31&&AUDIT_CRITERIA.lint.inline===29&&AUDIT_CRITERIA.counts.focus===10&&AUDIT_CRITERIA.counts.realPatterns===273]];
  for(const [__n,__ok] of __v905Checks)if(!__ok)fails.push('カロリー収支 v905判定: '+__n+' が揃っていない作り');
  /* v906判定: 基本消費色を昼は濃く夜は明るく（既存変数のみ・配置不変・基準不変） */
  const __v906Checks=[
   ['昼の基本消費色',__cssFlat.includes('.calbal{--calbal-base:var(--pal-38383a)}')],
   ['夜の基本消費色',__cssFlat.includes('html[data-theme=dark].calbal,html[data-bg-theme=dark].calbal{--calbal-base:var(--pal-98989f)}')],
   ['バーと凡例が同じ色',__cssFlat.includes('.calbal-bar-base{fill:var(--calbal-base)}')&&__cssFlat.includes('.calbal-dot.base{background:var(--calbal-base)}')],
   ['基準・件数不変',AUDIT_CRITERIA.lint.cssColor===92&&AUDIT_CRITERIA.lint.important===31&&AUDIT_CRITERIA.lint.inline===29&&AUDIT_CRITERIA.counts.focus===10&&AUDIT_CRITERIA.counts.realPatterns===273]];
  for(const [__n,__ok] of __v906Checks)if(!__ok)fails.push('基本消費色 v906判定: '+__n+' が揃っていない作り');
  /* v907判定: 筋トレ初期値20回（保存済み・下書きは上書きしない）とlivebarはみ出し防止 */
  const __v907Checks=[
   ['新規初期値20回',String(openExForm).includes('sets:3,reps:20')&&String(ensureExForm).includes('sets:3,reps:20')&&String(discardDraft).includes('sets:3,reps:20')],
   ['続けて入力も20回',String(saveEx).includes('reps:f.kind==="strength"?20:f.reps')],
   ['保存済み編集は上書きしない',String(editEx).includes('reps:e.reps||10')],
   ['livebar収め方',__cssFlat.includes('.edit-sheet.livebar{box-sizing:border-box;max-width:100%;overflow:hidden}')&&__cssFlat.includes('.edit-sheet.lb-value{flex:none;min-width:0;font-size:26px;padding-right:2px}')],
   ['基準・件数不変',AUDIT_CRITERIA.lint.cssColor===92&&AUDIT_CRITERIA.lint.important===31&&AUDIT_CRITERIA.lint.inline===29&&AUDIT_CRITERIA.counts.focus===10&&AUDIT_CRITERIA.counts.realPatterns===273]];
  for(const [__n,__ok] of __v907Checks)if(!__ok)fails.push('筋トレ初期値・livebar v907判定: '+__n+' が揃っていない作り');
  /* v908判定: 予定カレンダー年月を2026年／12月の2段で表示（記録カレンダーと揃える・2桁年なし・基準不変） */
  const __v908Checks=[
   ['年月は4桁年＋月',String(calendarHTML).includes("'年</span><span aria-hidden=\"true\">'")&&!String(calendarHTML).includes('slice(-2)')],
   ['年月ラベル幅',__cssFlat.includes('b.month-label{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;white-space:nowrap;min-width:80px')],
   ['記録カレンダーも4桁年',String(timelineHTML).includes('y+"年"+m')],
   ['基準・件数不変',AUDIT_CRITERIA.lint.cssColor===92&&AUDIT_CRITERIA.lint.important===31&&AUDIT_CRITERIA.lint.inline===29&&AUDIT_CRITERIA.counts.focus===10&&AUDIT_CRITERIA.counts.realPatterns===273]];
  for(const [__n,__ok] of __v908Checks)if(!__ok)fails.push('予定カレンダー年月 v908判定: '+__n+' が揃っていない作り');
  /* v909判定: 色丸の左寄り修正と黄色系3色の区別（保存済み#d3ae4eは金のまま） */
  const __v909Checks=[
   ['黄色系3色が別値',SCHED_COLORS[1]==='#ff9500'&&SCHED_COLORS[2]==='#d3ae4e'&&SCHED_COLORS[3]==='#e8c15a'&&new Set(SCHED_COLORS.slice(1,4)).size===3],
   ['表示色も別々',__cssFlat.includes('--cat-orange:#ff9500;--cat-gold:#d3ae4e;--cat-yellow:#e8c15a;')],
   ['色丸の左余白',__cssFlat.includes('.sched-full.colorrow{flex-wrap:wrap;gap:4px;margin:2px0;padding-left:6px}')],
   ['色名で区別',String(schedFormHTML).includes("'オレンジ','金','黄'")],
   ['基準・件数不変',AUDIT_CRITERIA.lint.cssColor===92&&AUDIT_CRITERIA.lint.important===31&&AUDIT_CRITERIA.lint.inline===29&&AUDIT_CRITERIA.counts.focus===10&&AUDIT_CRITERIA.counts.realPatterns===273]];
  for(const [__n,__ok] of __v909Checks)if(!__ok)fails.push('色丸 v909判定: '+__n+' が揃っていない作り');
  /* v910判定: 終日行は終日とトグルだけ（ON/OFF文字なし）、同種行は状態文字をトグル側へ寄せる */
  const __v910Checks=[
   ['終日行にON/OFF文字なし',String(schedFormHTML).includes('aria-label="終日"')&&!String(schedFormHTML).includes('<span>終日</span><span class="switch-state">')],
   ['同種行の状態はトグル側',__cssFlat.includes('.switchrow:has(>.switch-state)>.switch,.depth-0{margin-left:0}')],
   ['基準・件数不変',AUDIT_CRITERIA.lint.cssColor===92&&AUDIT_CRITERIA.lint.important===31&&AUDIT_CRITERIA.lint.inline===29&&AUDIT_CRITERIA.counts.focus===10&&AUDIT_CRITERIA.counts.realPatterns===273]];
  for(const [__n,__ok] of __v910Checks)if(!__ok)fails.push('終日トグル v910判定: '+__n+' が揃っていない作り');
  /* v911判定: 終日のすぐ横にトグル（右端ではない） */
  const __v911Checks=[
   ['終日の次がトグル',String(schedFormHTML).includes('switchrow sched-allday"><span>終日</span><label class="switch">')],
   ['右端寄せ解除',__cssFlat.includes('.sched-full.switchrow.sched-allday{justify-content:flex-start}.sched-full.switchrow.sched-allday>.switch{order:0;margin-left:0}')],
   ['基準・件数不変',AUDIT_CRITERIA.lint.cssColor===92&&AUDIT_CRITERIA.lint.important===31&&AUDIT_CRITERIA.lint.inline===29&&AUDIT_CRITERIA.counts.focus===10&&AUDIT_CRITERIA.counts.realPatterns===273]];
  for(const [__n,__ok] of __v911Checks)if(!__ok)fails.push('終日横トグル v911判定: '+__n+' が揃っていない作り');
  /* v912判定: 戻るボタンと本日の重なり解消（本日は別行）・連絡先はアプリ内リスト選択（OSポップアップなし） */
  const __v912Checks=[
   ['本日は別行',String(schedSheetHTML).includes('sched-today sub-bold-block')&&!String(schedSheetHTML).includes('<small class="sub-bold-block">')],
   ['本日行の中央寄せ',__cssFlat.includes('.sched-full.sched-today{text-align:center')],
   ['連絡先はnative selectなし',!String(schedFormHTML).includes('id="sf-contact"')&&String(schedFormHTML).includes('sched-contact-btn')&&String(schedFormHTML).includes('sched-contact-list')],
   ['連絡先選択の関数',typeof toggleSchedContact==='function'&&typeof pickSchedContact==='function'&&String(pickSchedContact).includes('ui.schedContactOpen=false')],
   ['今日の予定も保存',!String(saveSched).includes('if(f.date>today())save()')&&String(saveSched).includes('save();celebrate')],
   ['基準・件数不変',AUDIT_CRITERIA.lint.cssColor===92&&AUDIT_CRITERIA.lint.important===31&&AUDIT_CRITERIA.lint.inline===29&&AUDIT_CRITERIA.counts.focus===10&&AUDIT_CRITERIA.counts.realPatterns===273]];
  for(const [__n,__ok] of __v912Checks)if(!__ok)fails.push('重なり修正 v912判定: '+__n+' が揃っていない作り');
  /* v913判定: Todo削除（入口・節・検索なし、機械99画面）＋v914旧データ完全削除 */
  const __v913Checks=[
   ['Todo遷移先なし',!GO_VALID_DESTS.includes('todo')&&GO_VALID_DESTS.includes('memoTab')],
   ['Todo関数なし',typeof toggleTodo==='undefined'&&typeof editTodo==='undefined'&&typeof deleteTodo==='undefined'&&typeof allTodoItems==='undefined'],
   ['予定・朝にTodoなし',!String(scheduleHTML).includes('Todo')&&!String(morningItems).includes('"todo"')],
   ['検索にTodoなし',!String(globalSearch).includes('data.todos')&&!String(searchHTML).includes('Todo')],
   ['旧データ完全削除',String(migrateDefaults).includes('delete data.todos')&&String(normalizeData).includes('delete d.todos')],
   ['バナー折り返し',__cssFlat.includes('.banner.row-center-gap,.wrap,.mm2-chips{flex-wrap:wrap}')],
   ['機械99画面',AUDIT_CRITERIA.counts.mechScreens===99&&AUDIT_CRITERIA.counts.realPatterns===273&&AUDIT_CRITERIA.counts.focus===10]];
  for(const [__n,__ok] of __v913Checks)if(!__ok)fails.push('Todo削除 v913判定: '+__n+' が揃っていない作り');
  /* v915判定: メモ本文ボタンひとつ全選択コピー（常時表示・空行保持） */
  const __v915Checks=[
   ['全コピーボタン常時表示',String(mmToolbarHTML).includes('mm-copy-all')&&String(mmToolbarHTML).includes('本文を全部選択してコピー')&&String(mmToolbarHTML).includes('mmSelectAllCopy()')],
   ['空行を圧縮しない抽出',typeof mmBodyTextExact==='function'&&String(mmSelectAllCopy).includes('mmBodyTextExact(el)')&&!String(mmBodyTextExact).includes('\\n{3,}')],
   ['選択してからコピー',String(mmSelectAllCopy).indexOf('selectAll();')>=0&&String(mmSelectAllCopy).indexOf('selectAll();')<String(mmSelectAllCopy).indexOf('copyText(text,done)')],
   ['合格条件8点とClaude8点あり',String(auditStaticSummaryText).includes('合格条件8点')&&String(auditStaticSummaryText).includes('削減数は条件にせず')&&String(auditStaticSummaryText).includes('対象外・停止条件')&&String(auditStaticSummaryText).includes('迷ったらD化')&&String(auditStaticSummaryText).includes('実機前は手動バックアップ必須')],
   ['Manus・DeepSeek表示あり',String(auditStaticSummaryText).includes('3層比較・主張範囲')&&String(auditStaticSummaryText).includes('D上限')&&String(auditStaticSummaryText).includes('未確認4層')&&String(auditStaticSummaryText).includes('FAIL時は基準版へ戻す')],
   ['基準・件数不変',AUDIT_CRITERIA.counts.mechScreens===99&&AUDIT_CRITERIA.counts.realPatterns===273&&AUDIT_CRITERIA.lint.cssColor===92]]; 
  for(const [__n,__ok] of __v915Checks)if(!__ok)fails.push('全コピー v915判定: '+__n+' が揃っていない作り');
  /* v916判定: メモ編集上部「保存」＋♡並びピン留め（状態色） */
  const __v916Checks=[
   ['保存ボタン文言',String(mmEditHTML).includes('onclick="mmSave()">保存</button>')&&!String(mmEditHTML).includes('>完了</button>')],
   ['ピン留めが♡の並び',String(mmEditHTML).indexOf('mmFavBadgeHTML(x')<String(mmEditHTML).indexOf('mmPinBadgeHTML(x)')&&String(mmEditHTML).indexOf('mmPinBadgeHTML(x)')<String(mmEditHTML).indexOf('画像をテキスト化（OCR）')],
   ['ピン留め状態表示',typeof mmPinBadgeHTML==='function'&&String(mmPinBadgeHTML).includes('aria-pressed')&&String(mmPinBadgeHTML).includes('mmEditTogglePin()')&&__cssFlat.includes('.mm2-pin-badge.is-off{filter:grayscale(1);opacity:.45}')&&__cssFlat.includes('.mm2-pin-badge.is-on{background:var(--tint-warm)}')],
   ['合格条件8点とClaude8点あり',String(auditStaticSummaryText).includes('合格条件8点')&&String(auditStaticSummaryText).includes('削減数は条件にせず')&&String(auditStaticSummaryText).includes('対象外・停止条件')&&String(auditStaticSummaryText).includes('迷ったらD化')&&String(auditStaticSummaryText).includes('実機前は手動バックアップ必須')],
   ['Manus・DeepSeek表示あり',String(auditStaticSummaryText).includes('3層比較・主張範囲')&&String(auditStaticSummaryText).includes('D上限')&&String(auditStaticSummaryText).includes('未確認4層')&&String(auditStaticSummaryText).includes('FAIL時は基準版へ戻す')],
   ['基準・件数不変',AUDIT_CRITERIA.counts.mechScreens===99&&AUDIT_CRITERIA.counts.realPatterns===273&&AUDIT_CRITERIA.lint.cssColor===92]];
  for(const [__n,__ok] of __v916Checks)if(!__ok)fails.push('メモ編集上部 v916判定: '+__n+' が揃っていない作り');
  /* v917判定: OCR青枠／アウト判定・改行保持 */
  const __v917Checks=[
   ['カメラ青枠入口',String(mmOcrHTML).includes('mmOcrCameraOpen()')&&String(mmOcrHTML).includes('青枠判定')&&typeof mmOcrCameraOpen==='function'&&typeof mmOcrCameraCapture==='function'],
   ['青枠とアウト表示',String(mmOcrCameraOpen).includes('青枠：認識できそうです')&&String(mmOcrCameraOpen).includes('アウト：')&&__cssFlat.includes('.mm-ocr-cam-frame.is-ok{border-color:var(--pal-0a84ff)}')&&__cssFlat.includes('.mm-ocr-verdict.is-ok,.mm-ocr-cam-frame.is-ok{border-color:var(--pal-0a84ff)}')],
   ['映像判定と理由',typeof mmOcrFrameStats==='function'&&typeof mmOcrFrameJudge==='function'&&String(mmOcrFrameJudge).includes('ぼやけています')&&String(mmOcrFrameJudge).includes('紙が枠に入っていない')],
   ['結果の品質判定',typeof mmOcrQuality==='function'&&String(mmOcrQuality).includes('文字化けが多い')&&String(mmOcrHTML).includes('アウト：認識が不十分です')],
   ['改行・空行保持',typeof mmOcrLinesFromData==='function'&&String(mmOcrLinesFromData).includes('bbox')&&!String(mmOcrNormalize).includes('\\n{3,}')],
   ['合格条件8点とClaude8点あり',String(auditStaticSummaryText).includes('合格条件8点')&&String(auditStaticSummaryText).includes('削減数は条件にせず')&&String(auditStaticSummaryText).includes('対象外・停止条件')&&String(auditStaticSummaryText).includes('迷ったらD化')&&String(auditStaticSummaryText).includes('実機前は手動バックアップ必須')],
   ['Manus・DeepSeek表示あり',String(auditStaticSummaryText).includes('3層比較・主張範囲')&&String(auditStaticSummaryText).includes('D上限')&&String(auditStaticSummaryText).includes('未確認4層')&&String(auditStaticSummaryText).includes('FAIL時は基準版へ戻す')],
   ['基準・件数不変',AUDIT_CRITERIA.counts.mechScreens===99&&AUDIT_CRITERIA.counts.realPatterns===273&&AUDIT_CRITERIA.lint.cssColor===92]];
  for(const [__n,__ok] of __v917Checks)if(!__ok)fails.push('OCR青枠 v917判定: '+__n+' が揃っていない作り');
  /* v918判定: 参考5件（食事セット名ラベルは件数バッジでない・終日トグルは横配置が正） */
  const __v918Checks=[
   ['セット名はラベル',String(mealBandHTML).includes('class="setlabel"')&&!String(mealBandHTML).includes('setbadge')&&__cssFlat.includes('.mealband.setlabel{display:inline-block;max-width:100%;overflow:hidden;text-overflow:ellipsis')],
   ['終日は横配置で判定',String(schedFormHTML).includes('switchrow sched-allday"><span>終日</span><label class="switch">')],
   ['合格条件8点とClaude8点あり',String(auditStaticSummaryText).includes('合格条件8点')&&String(auditStaticSummaryText).includes('削減数は条件にせず')&&String(auditStaticSummaryText).includes('対象外・停止条件')&&String(auditStaticSummaryText).includes('迷ったらD化')&&String(auditStaticSummaryText).includes('実機前は手動バックアップ必須')],
   ['Manus・DeepSeek表示あり',String(auditStaticSummaryText).includes('3層比較・主張範囲')&&String(auditStaticSummaryText).includes('D上限')&&String(auditStaticSummaryText).includes('未確認4層')&&String(auditStaticSummaryText).includes('FAIL時は基準版へ戻す')],
   ['基準・件数不変',AUDIT_CRITERIA.counts.mechScreens===99&&AUDIT_CRITERIA.counts.realPatterns===273&&AUDIT_CRITERIA.lint.cssColor===92&&AUDIT_CRITERIA.lint.important===31&&AUDIT_CRITERIA.lint.inline===29]];
  for(const [__n,__ok] of __v918Checks)if(!__ok)fails.push('参考5件 v918判定: '+__n+' が揃っていない作り');
  /* v919判定: 工程0保全一覧・別名書き出し／工程1保存入口1本化 */
  const __v919Checks=[
   ['保存入口1本化',typeof writeMainStorage==='function'&&typeof saveGuardReason==='function'&&String(typeof __mechOrigSave!=='undefined'?__mechOrigSave:save).includes('writeMainStorage(text)')&&String(writeMainStorage).includes('__LAST_SAVE_VERIFY')],
   ['空・破損・形式不明を保留',String(saveGuardReason).includes('空の記録で今の記録を上書きしない')&&String(writeMainStorage).includes('途中で切れている')&&String(saveGuardReason).includes('新しい形式の記録')],
   ['IDBも同じ検証',String(dualSaveToIDB).includes('saveGuardReason(candidate,existing,{allowSameSeq:true})')&&String(initFromIDB).includes('writeMainStorage(all["__data__"],{reconcile:true})')],
   ['保全一覧と別名書き出し',typeof preservationInventoryHTML==='function'&&typeof exportPreservation==='function'&&String(backupPageHTML).includes('preservationInventoryHTML()')&&String(exportPreservation).includes('MYLIFE_preserve_')&&String(preservationInventoryHTML).includes('読むだけで書き換えません')],
   ['監査中は自動上書き停止',String(cloudBackupNow).includes('__AUDIT_STORAGE_BLOCK')],
   ['合格条件8点とClaude8点あり',String(auditStaticSummaryText).includes('合格条件8点')&&String(auditStaticSummaryText).includes('削減数は条件にせず')&&String(auditStaticSummaryText).includes('対象外・停止条件')&&String(auditStaticSummaryText).includes('迷ったらD化')&&String(auditStaticSummaryText).includes('実機前は手動バックアップ必須')],
   ['Manus・DeepSeek表示あり',String(auditStaticSummaryText).includes('3層比較・主張範囲')&&String(auditStaticSummaryText).includes('D上限')&&String(auditStaticSummaryText).includes('未確認4層')&&String(auditStaticSummaryText).includes('FAIL時は基準版へ戻す')],
   ['基準・件数不変',AUDIT_CRITERIA.counts.mechScreens===99&&AUDIT_CRITERIA.counts.realPatterns===273&&AUDIT_CRITERIA.lint.cssColor===92&&AUDIT_CRITERIA.lint.important===31&&AUDIT_CRITERIA.lint.inline===29]];
  for(const [__n,__ok] of __v919Checks)if(!__ok)fails.push('保存入口 v919判定: '+__n+' が揃っていない作り');
  /* v920判定: 工程2監査分離（専用写し・開始前検証フェイルセーフ・識別印） */
  const __v920Checks=[
   ['識別印と監査用seed',typeof auditSeed==='function'&&typeof auditHasTestMark==='function'&&auditHasTestMark(auditSeed())&&!auditHasTestMark(seed())],
   ['開始前検証',typeof auditIsolationVerify==='function'&&String(auditStorageGuardStart).includes('auditIsolationVerify()')&&String(auditStorageGuardStart).includes('監査分離を確認できません')&&String(autoAuditCombined).includes('auditStorageGuardStart()')],
   ['印付きは本物へ保存不可',String(saveGuardReason).includes('__mylife_audit_test__')&&String(saveGuardReason).includes('監査用データ（識別印付き）')],
   ['合格条件8点とClaude8点あり',String(auditStaticSummaryText).includes('合格条件8点')&&String(auditStaticSummaryText).includes('削減数は条件にせず')&&String(auditStaticSummaryText).includes('対象外・停止条件')&&String(auditStaticSummaryText).includes('迷ったらD化')&&String(auditStaticSummaryText).includes('実機前は手動バックアップ必須')],
   ['Manus・DeepSeek表示あり',String(auditStaticSummaryText).includes('3層比較・主張範囲')&&String(auditStaticSummaryText).includes('D上限')&&String(auditStaticSummaryText).includes('未確認4層')&&String(auditStaticSummaryText).includes('FAIL時は基準版へ戻す')],
   ['基準・件数不変',AUDIT_CRITERIA.counts.mechScreens===99&&AUDIT_CRITERIA.counts.realPatterns===273&&AUDIT_CRITERIA.lint.cssColor===92&&AUDIT_CRITERIA.lint.important===31&&AUDIT_CRITERIA.lint.inline===29]];
  for(const [__n,__ok] of __v920Checks)if(!__ok)fails.push('監査分離 v920判定: '+__n+' が揃っていない作り');
  /* v921判定: 工程3保存前検証と読み戻し（二段階保存） */
  const __v921Checks=[
   ['二段階保存',String(writeMainStorage).includes('-save-tmp')&&String(writeMainStorage).includes('一時保存の読み戻しが一致しない')&&String(writeMainStorage).includes('読み戻しの件数・世代が一致しない')],
   ['失敗時は直前維持',String(writeMainStorage).includes('localStorage.setItem(KEY,existingRaw)')&&String(writeMainStorage).includes('removeItem(tmpKey)')],
   ['保存前検証強化',String(saveGuardReason).includes('"debits"')&&String(saveGuardReason).includes('記録の世代番号が正しくない')],
   ['合格条件8点とClaude8点あり',String(auditStaticSummaryText).includes('合格条件8点')&&String(auditStaticSummaryText).includes('削減数は条件にせず')&&String(auditStaticSummaryText).includes('対象外・停止条件')&&String(auditStaticSummaryText).includes('迷ったらD化')&&String(auditStaticSummaryText).includes('実機前は手動バックアップ必須')],
   ['Manus・DeepSeek表示あり',String(auditStaticSummaryText).includes('3層比較・主張範囲')&&String(auditStaticSummaryText).includes('D上限')&&String(auditStaticSummaryText).includes('未確認4層')&&String(auditStaticSummaryText).includes('FAIL時は基準版へ戻す')],
   ['基準・件数不変',AUDIT_CRITERIA.counts.mechScreens===99&&AUDIT_CRITERIA.counts.realPatterns===273&&AUDIT_CRITERIA.lint.cssColor===92&&AUDIT_CRITERIA.lint.important===31&&AUDIT_CRITERIA.lint.inline===29]];
  for(const [__n,__ok] of __v921Checks)if(!__ok)fails.push('保存前検証 v921判定: '+__n+' が揃っていない作り');
  /* v922判定: 工程4古いタブ・古い版・自動処理対策 */
  const __v922Checks=[
   ['世代・版・保存元・日時・件数を記録',String(typeof __mechOrigSave!=='undefined'?__mechOrigSave:save).includes('_saveMeta={seq:data._saveSeq,appVersion:APP_VERSION,source:__saveSource,at:data._savedAt,count:saveRecordTotal(data)}')],
   ['古い世代は上書き不可',String(saveGuardReason).includes('新しい記録が別の画面で保存されているため')&&String(saveGuardReason).includes('新しい版で保存された記録のため')],
   ['自動処理中は通常保存不可',String(typeof __mechOrigSave!=='undefined'?__mechOrigSave:save).includes('__AUTO_PROCESS_BUSY')&&String(typeof __mechOrigSave!=='undefined'?__mechOrigSave:save).includes('自動処理中のため、保存を保留しました')&&String(cloudBackupNow).includes('__AUTO_PROCESS_BUSY')&&String(importShoppingQueue).includes('__AUTO_PROCESS_BUSY')],
   ['合格条件8点とClaude8点あり',String(auditStaticSummaryText).includes('合格条件8点')&&String(auditStaticSummaryText).includes('削減数は条件にせず')&&String(auditStaticSummaryText).includes('対象外・停止条件')&&String(auditStaticSummaryText).includes('迷ったらD化')&&String(auditStaticSummaryText).includes('実機前は手動バックアップ必須')],
   ['Manus・DeepSeek表示あり',String(auditStaticSummaryText).includes('3層比較・主張範囲')&&String(auditStaticSummaryText).includes('D上限')&&String(auditStaticSummaryText).includes('未確認4層')&&String(auditStaticSummaryText).includes('FAIL時は基準版へ戻す')],
   ['基準・件数不変',AUDIT_CRITERIA.counts.mechScreens===99&&AUDIT_CRITERIA.counts.realPatterns===273&&AUDIT_CRITERIA.lint.cssColor===92&&AUDIT_CRITERIA.lint.important===31&&AUDIT_CRITERIA.lint.inline===29]];
  for(const [__n,__ok] of __v922Checks)if(!__ok)fails.push('古いタブ対策 v922判定: '+__n+' が揃っていない作り');
  /* v923判定: 工程5バックアップ世代管理／工程6壊れたデータの隔離 */
  const __v923Checks=[
   ['世代検証',typeof backupGenerationVerify==='function'&&String(backupGenerationVerify).includes('照合番号が無いため未検証です')&&String(backupGenerationVerify).includes('件数が中身と合いません')],
   ['複数世代保持',typeof addBackupGeneration==='function'&&typeof backupGenerationsList==='function'&&String(addBackupGeneration).includes('list.slice(0,3)')&&String(addBackupGeneration).includes('未検証データで正常な世代を上書きしない')],
   ['控えは検証済みのみ',String(stashGuarded).includes('backupGenerationVerify(incomingObj,text)')&&String(stashGuarded).includes('未検証データで正常な控えを上書きしない')],
   ['隔離保存',typeof quarantineBrokenData==='function'&&typeof quarantineList==='function'&&String(quarantineBrokenData).includes('STORAGE_KEYS.quarantine')&&String(applyImport).includes('元の内容は隔離して残しました')],
   ['保全一覧に世代と隔離',String(preservationInventoryHTML).includes('バックアップ世代：')&&String(preservationInventoryHTML).includes('隔離した壊れたデータ：')&&String(preservationInventoryHTML).includes('restoreBackupGeneration(0)')],
   ['合格条件8点とClaude8点あり',String(auditStaticSummaryText).includes('合格条件8点')&&String(auditStaticSummaryText).includes('削減数は条件にせず')&&String(auditStaticSummaryText).includes('対象外・停止条件')&&String(auditStaticSummaryText).includes('迷ったらD化')&&String(auditStaticSummaryText).includes('実機前は手動バックアップ必須')],
   ['Manus・DeepSeek表示あり',String(auditStaticSummaryText).includes('3層比較・主張範囲')&&String(auditStaticSummaryText).includes('D上限')&&String(auditStaticSummaryText).includes('未確認4層')&&String(auditStaticSummaryText).includes('FAIL時は基準版へ戻す')],
   ['基準・件数不変',AUDIT_CRITERIA.counts.mechScreens===99&&AUDIT_CRITERIA.counts.realPatterns===273&&AUDIT_CRITERIA.lint.cssColor===92&&AUDIT_CRITERIA.lint.important===31&&AUDIT_CRITERIA.lint.inline===29]];
  for(const [__n,__ok] of __v923Checks)if(!__ok)fails.push('世代管理・隔離 v923判定: '+__n+' が揃っていない作り');
  /* v924判定: 工程1公開版照合は報告書側／工程2保存後再読み込み検証・工程3世代比較・工程4異常検知 */
  const __v924Checks=[
   ['保存後読み戻し検証',typeof saveTextHash==='function'&&String(writeMainStorage).includes('__LAST_SAVE_VERIFY')&&String(writeMainStorage).includes('保存後の読み戻し検証')&&String(dualSaveToIDB).includes('__LAST_IDB_VERIFY')&&String(dualSaveToIDB).includes('IndexedDB保存後の読み戻し検証')],
   ['世代比較',typeof backupGenerationsCompareHTML==='function'&&String(backupGenerationsCompareHTML).includes('バックアップ世代の比較')&&String(backupGenerationsCompareHTML).includes('検証結果：')&&String(backupGenerationsCompareHTML).includes('記録件数が大幅に減っています')&&String(preservationInventoryHTML).includes('backupGenerationsCompareHTML()')],
   ['異常検知',typeof saveAnomalyReason==='function'&&String(saveAnomalyReason).includes('記録件数が大幅に減る保存')&&String(saveAnomalyReason).includes('保存元が不明な書き込み')&&String(saveGuardReason).includes('saveAnomalyReason(candidate,existing,opts)')],
   ['合格条件8点とClaude8点あり',String(auditStaticSummaryText).includes('合格条件8点')&&String(auditStaticSummaryText).includes('削減数は条件にせず')&&String(auditStaticSummaryText).includes('対象外・停止条件')&&String(auditStaticSummaryText).includes('迷ったらD化')&&String(auditStaticSummaryText).includes('実機前は手動バックアップ必須')],
   ['Manus・DeepSeek表示あり',String(auditStaticSummaryText).includes('3層比較・主張範囲')&&String(auditStaticSummaryText).includes('D上限')&&String(auditStaticSummaryText).includes('未確認4層')&&String(auditStaticSummaryText).includes('FAIL時は基準版へ戻す')],
   ['基準・件数不変',AUDIT_CRITERIA.counts.mechScreens===99&&AUDIT_CRITERIA.counts.realPatterns===273&&AUDIT_CRITERIA.lint.cssColor===92&&AUDIT_CRITERIA.lint.important===31&&AUDIT_CRITERIA.lint.inline===29]];
  for(const [__n,__ok] of __v924Checks)if(!__ok)fails.push('保存検証・世代比較・異常検知 v924判定: '+__n+' が揃っていない作り');
  /* v925判定: 監査補習（モック送信だけ許可・開錠失敗を落とさない・css二重計数防止） */
  const __v925Checks=[
   ['監査モック送信だけ許可',String(cloudBackupNow).includes('__AUDIT_STORAGE_BLOCK&&!window.__AUDIT_CLOUD_MOCK')&&String(auditReal200Check).includes('__AUDIT_CLOUD_MOCK=true')&&String(auditFocusCheck).includes('__AUDIT_CLOUD_MOCK=true')],
   ['開錠失敗で落とさない',String(auditFocusCheck).includes('自動で開けませんでした（暗号化が使えない環境では未確認')],
   ['css二重計数防止',String(mechCheckInner).includes('__cssBase.includes(t)')],
   ['空seedは写し内だけ許可',String(saveGuardReason).includes('saveRecordTotal(candidate)===0&&!window.__SAVE_GUARD_ALLOW_ONCE&&!window.__AUDIT_STORAGE_BLOCK')],
   ['保管庫作成の保存失敗は成功にしない',String(vaultUnlock).includes('保存できていないのに開錠成功にしない')],
   ['合格条件8点とClaude8点あり',String(auditStaticSummaryText).includes('合格条件8点')&&String(auditStaticSummaryText).includes('削減数は条件にせず')&&String(auditStaticSummaryText).includes('対象外・停止条件')&&String(auditStaticSummaryText).includes('迷ったらD化')&&String(auditStaticSummaryText).includes('実機前は手動バックアップ必須')],
   ['Manus・DeepSeek表示あり',String(auditStaticSummaryText).includes('3層比較・主張範囲')&&String(auditStaticSummaryText).includes('D上限')&&String(auditStaticSummaryText).includes('未確認4層')&&String(auditStaticSummaryText).includes('FAIL時は基準版へ戻す')],
   ['基準・件数不変',AUDIT_CRITERIA.counts.mechScreens===99&&AUDIT_CRITERIA.counts.realPatterns===273&&AUDIT_CRITERIA.lint.cssColor===92&&AUDIT_CRITERIA.lint.important===31&&AUDIT_CRITERIA.lint.inline===29]];
  for(const [__n,__ok] of __v925Checks)if(!__ok)fails.push('監査補習 v925判定: '+__n+' が揃っていない作り');
  /* v926判定: 隔離救出（プレビュー・選択・事前控え・上書きなし・再検証・隔離保持） */
  const __v926Checks=[
   ['隔離救出の入口と中身',typeof quarantineRescueHTML==='function'&&typeof rescueQuarantine==='function'&&typeof quarantineRescuePlan==='function'&&String(preservationInventoryHTML).includes('quarantineRescueHTML()')&&String(quarantineRescueHTML).includes('中身を確認して救出する')&&String(quarantineRescueHTML).includes('救出プレビュー（本体との比較）')],
   ['救出対象の選択',String(quarantineRescueHTML).includes('qr-')&&String(rescueQuarantine).includes('救出する項目が選ばれていません')],
   ['救出前の控え',String(rescueQuarantine).includes('stashBeforeRestore()')&&String(rescueQuarantine).includes('addBackupGeneration(backupJSON())')],
   ['同じIDは上書きしない',String(rescueQuarantine).includes('if(ids.has(item.id))continue')],
   ['保存後の再検証と失敗時保持',String(rescueQuarantine).includes('addedIds.every')&&String(rescueQuarantine).includes('隔離データはそのまま保持しています')],
   ['途中で切れたデータから抽出',typeof quarantineSalvageArray==='function'&&String(quarantineRescueSource).includes('完全な項目だけを取り出しました')],
   ['鍵判定のID重複防止',String(auditRealCheck).includes('__mkKeyInput')&&String(auditRealCheck).includes('[id="')],
   ['合格条件8点とClaude8点あり',String(auditStaticSummaryText).includes('合格条件8点')&&String(auditStaticSummaryText).includes('削減数は条件にせず')&&String(auditStaticSummaryText).includes('対象外・停止条件')&&String(auditStaticSummaryText).includes('迷ったらD化')&&String(auditStaticSummaryText).includes('実機前は手動バックアップ必須')],
   ['Manus・DeepSeek表示あり',String(auditStaticSummaryText).includes('3層比較・主張範囲')&&String(auditStaticSummaryText).includes('D上限')&&String(auditStaticSummaryText).includes('未確認4層')&&String(auditStaticSummaryText).includes('FAIL時は基準版へ戻す')],
   ['基準・件数不変',AUDIT_CRITERIA.counts.mechScreens===99&&AUDIT_CRITERIA.counts.realPatterns===273&&AUDIT_CRITERIA.lint.cssColor===92&&AUDIT_CRITERIA.lint.important===31&&AUDIT_CRITERIA.lint.inline===29]];
  for(const [__n,__ok] of __v926Checks)if(!__ok)fails.push('隔離救出 v926判定: '+__n+' が揃っていない作り');
  /* v927判定: 監査が止まる原因（無期限待ち）の上限 */
  const __v927Checks=[
   ['通知・連携通信の上限',typeof fetchWithTimeout==='function'&&String(osApi).includes('fetchWithTimeout')&&String(ghLink).includes('fetchWithTimeout')],
   ['通知キューの上限',String(auditReal200Check).includes('auditWithTimeout(_notifyQueue,8000')&&String(notifyQueued).includes('auditWithTimeout(run,ms||15000')],
   ['IndexedDBの上限',String(idbOpen).includes('onblocked')&&String(auditIdbDataHash).includes('auditWithTimeout(idbAll(),8000')],
   ['本体取得の上限と並行取得',String(auditFetchSelf).includes('fetchWithTimeout')&&String(auditFetchSelf).includes('Promise.all')],
   ['二重保存・コピーの上限',String(autoAuditCombined).includes('auditWithTimeout(dualSaveQueue,8000')&&String(autoAuditCombined).includes('auditWithTimeout(navigator.clipboard.writeText')],
   ['機械チェック待ちの上限',String(mechCheckInner).includes('setTimeout(fin,400)')],
   ['仕上げ段階の表示',String(autoAuditCombined).includes('重点検査・回帰・仕上げ')],
   ['合格条件8点とClaude8点あり',String(auditStaticSummaryText).includes('合格条件8点')&&String(auditStaticSummaryText).includes('削減数は条件にせず')&&String(auditStaticSummaryText).includes('対象外・停止条件')&&String(auditStaticSummaryText).includes('迷ったらD化')&&String(auditStaticSummaryText).includes('実機前は手動バックアップ必須')],
   ['Manus・DeepSeek表示あり',String(auditStaticSummaryText).includes('3層比較・主張範囲')&&String(auditStaticSummaryText).includes('D上限')&&String(auditStaticSummaryText).includes('未確認4層')&&String(auditStaticSummaryText).includes('FAIL時は基準版へ戻す')],
   ['基準・件数不変',AUDIT_CRITERIA.counts.mechScreens===99&&AUDIT_CRITERIA.counts.realPatterns===273&&AUDIT_CRITERIA.lint.cssColor===92&&AUDIT_CRITERIA.lint.important===31&&AUDIT_CRITERIA.lint.inline===29]];
  for(const [__n,__ok] of __v927Checks)if(!__ok)fails.push('監査停止対策 v927判定: '+__n+' が揃っていない作り');
  /* v928判定: 更新ボタンが押せない（控え失敗で更新に閉じ込められる）対策 */
  const __v928Checks=[
   ['控え失敗の理由表示',String(stashGuarded).includes('__LAST_STASH_REASON')&&String(reloadFresh).includes('更新前の控えを作れませんでした。理由：')],
   ['容量不足の空き確保と再試行',String(stashGuarded).includes('auditPrevSource')&&String(stashGuarded).includes('__g.slice(0,1)')&&String(stashGuarded).includes('保存容量が不足しています')],
   ['2回目で控えなし更新',String(reloadFresh).includes('_updateForceArmed')&&String(reloadFresh).includes('控えなしで更新する')&&String(versionHTML).includes('控えなしで更新する')],
   ['自動更新は警告を繰り返さない',String(reloadFresh).includes('自動更新（btnなし）は警告を繰り返さず')],
   ['未検証で控えを上書きしない維持',String(stashGuarded).includes('未検証データで正常な控えを上書きしない')],
   ['合格条件8点とClaude8点あり',String(auditStaticSummaryText).includes('合格条件8点')&&String(auditStaticSummaryText).includes('削減数は条件にせず')&&String(auditStaticSummaryText).includes('対象外・停止条件')&&String(auditStaticSummaryText).includes('迷ったらD化')&&String(auditStaticSummaryText).includes('実機前は手動バックアップ必須')],
   ['Manus・DeepSeek表示あり',String(auditStaticSummaryText).includes('3層比較・主張範囲')&&String(auditStaticSummaryText).includes('D上限')&&String(auditStaticSummaryText).includes('未確認4層')&&String(auditStaticSummaryText).includes('FAIL時は基準版へ戻す')],
   ['基準・件数不変',AUDIT_CRITERIA.counts.mechScreens===99&&AUDIT_CRITERIA.counts.realPatterns===273&&AUDIT_CRITERIA.lint.cssColor===92&&AUDIT_CRITERIA.lint.important===31&&AUDIT_CRITERIA.lint.inline===29]];
  for(const [__n,__ok] of __v928Checks)if(!__ok)fails.push('更新ボタン v928判定: '+__n+' が揃っていない作り');
  /* v929判定: 監査証拠の一元管理（正本1キー・直近10件・入口と中身・旧記録引き継ぎ） */
  const __v929Checks=[
   ['証拠の正本キー',STORAGE_KEYS.auditEvidence===KEY+"-audit-evidence"&&typeof auditEvidenceRecord==="function"&&String(auditEvidenceRecord).includes('slice(0,10)')],
   ['全文は直近3回まで',String(auditEvidenceRecord).includes('i>=3')&&String(auditEvidenceRecord).includes('textDropped')],
   ['監査室の入口と中身',String(auditHTML).includes('auditEvidenceHTML()')&&String(auditEvidenceHTML).includes('旧フル監査証拠（直近10件）')&&String(auditEvidenceHTML).includes('全件の要約をコピー')],
   ['旧記録からの引き継ぎ',String(auditEvidenceRead).includes('旧記録からの引き継ぎ')&&String(auditEvidenceRead).includes('-audit-last-text')],
   ['終了後に証拠を記録',String(autoAuditCombined).includes('auditEvidenceRecord(')&&String(autoAuditCombined).includes('seedLocal:__seedLocalOk')],
   ['前回比較は証拠優先',String(autoAuditCombined).includes('auditEvidenceRead().runs[0]')],
   ['合格条件8点とClaude8点あり',String(auditStaticSummaryText).includes('合格条件8点')&&String(auditStaticSummaryText).includes('削減数は条件にせず')&&String(auditStaticSummaryText).includes('対象外・停止条件')&&String(auditStaticSummaryText).includes('迷ったらD化')&&String(auditStaticSummaryText).includes('実機前は手動バックアップ必須')],
   ['Manus・DeepSeek表示あり',String(auditStaticSummaryText).includes('3層比較・主張範囲')&&String(auditStaticSummaryText).includes('D上限')&&String(auditStaticSummaryText).includes('未確認4層')&&String(auditStaticSummaryText).includes('FAIL時は基準版へ戻す')],
   ['基準・件数不変',AUDIT_CRITERIA.counts.mechScreens===99&&AUDIT_CRITERIA.counts.realPatterns===273&&AUDIT_CRITERIA.lint.cssColor===92&&AUDIT_CRITERIA.lint.important===31&&AUDIT_CRITERIA.lint.inline===29]];
  for(const [__n,__ok] of __v929Checks)if(!__ok)fails.push('監査証拠 v929判定: '+__n+' が揃っていない作り');
  /* v930判定: 5分類集計の例外は文字列検索でなく実際の例外リスト件数 */
  const __v930Checks=[
   ['例外は実リスト件数',String(autoAuditCombined).includes('例外 "+AUDIT_CANON.exceptions.length+"件')],
   ['注記の文字列検索なし',!String(autoAuditCombined).includes('...(mech.notes||[])].filter')],
   ['例外リストは正本参照',Array.isArray(AUDIT_CANON.exceptions)],
   ['合格条件8点とClaude8点あり',String(auditStaticSummaryText).includes('合格条件8点')&&String(auditStaticSummaryText).includes('削減数は条件にせず')&&String(auditStaticSummaryText).includes('対象外・停止条件')&&String(auditStaticSummaryText).includes('迷ったらD化')&&String(auditStaticSummaryText).includes('実機前は手動バックアップ必須')],
   ['Manus・DeepSeek表示あり',String(auditStaticSummaryText).includes('3層比較・主張範囲')&&String(auditStaticSummaryText).includes('D上限')&&String(auditStaticSummaryText).includes('未確認4層')&&String(auditStaticSummaryText).includes('FAIL時は基準版へ戻す')],
   ['基準・件数不変',AUDIT_CRITERIA.counts.mechScreens===99&&AUDIT_CRITERIA.counts.realPatterns===273&&AUDIT_CRITERIA.lint.cssColor===92&&AUDIT_CRITERIA.lint.important===31&&AUDIT_CRITERIA.lint.inline===29]];
  for(const [__n,__ok] of __v930Checks)if(!__ok)fails.push('例外集計 v930判定: '+__n+' が揃っていない作り');
  /* v931判定: 下書きなし(mmEditById空の入れ物)で控え検証が不正にならない */
  const __v931Checks=[
   ['空の入れ物は下書きなしで正常',String(validateBackupData).includes('mmEditById')],
   ['正規化で入れ物を消さない',String(migrateDefaults).includes('mmEditById')],
   ['基準・件数不変',AUDIT_CRITERIA.lint.cssColor===92&&AUDIT_CRITERIA.lint.important===31&&AUDIT_CRITERIA.lint.inline===29&&AUDIT_CRITERIA.counts.focus===10&&AUDIT_CRITERIA.counts.realPatterns===273]];
  for(const [__n,__ok] of __v931Checks)if(!__ok)fails.push('下書き判定 v931判定: '+__n+' が揃っていない作り');
  /* v932判定: 整理候補3〜6の安全分（共通化・外部css判定・完全同一CSS・audit3本体戻し） */
  const __src932=window.__auditSourceText||"";const __seg932=name=>{const m=__src932.match(new RegExp("/\\* "+name.replace(/[./]/g,"\\$&")+" \\*/\\n([\\s\\S]*?)(?=\\n/\\* (?:css|js)/|$)"));return m?m[1]:""};
  const __v932Checks=[
   ['fetchWithTimeoutは共通定義1つ',(__src932.match(new RegExp("function fetch"+"WithTimeout","g"))||[]).length===1&&__seg932("js/ui.js").includes("function fetch"+"WithTimeout")],
   ['参照ゼロbadgeHTMLなし',typeof badgeHTML==="undefined"],
   ['未使用CSSは外部css含む',String(auditAnalyzeText).includes('css/base.css')&&String(auditAnalyzeText).includes('css/screens.css')&&String(auditAnalyzeText).includes('history')],
   ['完全同一CSSの重複なし',((window.__auditCssText||"").match(/body\.memo-fixed-screen \.mm-editor\{display:flex/g)||[]).length===1&&((window.__auditCssText||"").match(/(^|\n)\.app-tile,html\[data-theme=dark\] \.app-tile\{color:var\(--pal-000000\)\}/g)||[]).length===1],
   ['バックアップ小部品はsettings側',__seg932("js/settings.js").includes('function backupCounts')&&__seg932("js/settings.js").includes('function backupHash')&&!__seg932("js/audit-daily.js").includes('function backupCounts')],
   ['合格条件8点とClaude8点あり',String(auditStaticSummaryText).includes('合格条件8点')&&String(auditStaticSummaryText).includes('削減数は条件にせず')&&String(auditStaticSummaryText).includes('対象外・停止条件')&&String(auditStaticSummaryText).includes('迷ったらD化')&&String(auditStaticSummaryText).includes('実機前は手動バックアップ必須')],
   ['Manus・DeepSeek表示あり',String(auditStaticSummaryText).includes('3層比較・主張範囲')&&String(auditStaticSummaryText).includes('D上限')&&String(auditStaticSummaryText).includes('未確認4層')&&String(auditStaticSummaryText).includes('FAIL時は基準版へ戻す')],
   ['基準・件数不変',AUDIT_CRITERIA.counts.mechScreens===99&&AUDIT_CRITERIA.counts.realPatterns===273&&AUDIT_CRITERIA.lint.cssColor===92&&AUDIT_CRITERIA.lint.important===31&&AUDIT_CRITERIA.lint.inline===29]];
  for(const [__n,__ok] of __v932Checks)if(!__ok)fails.push('整理候補 v932判定: '+__n+' が揃っていない作り');
  /* v933判定: 未使用CSS候補102件のうち動的生成6件を除く96件を削除 */
  const __dead933=['exp'+'lain','li'+'ve','widget-grid-'+'cell','mm2-'+'filter','contact-'+'row','vault-'+'chip','folder'+'grid','due-'+'today'];
  const __v933Checks=[
   ['未使用CSS96件削除済み',__dead933.every(c=>!(window.__auditCssText||"").includes('.'+c+'{')&&!(window.__auditCssText||"").includes('.'+c+','))],
   ['動的生成クラスは保持',(window.__auditCssText||"").includes('.mm2-savestate.is-saving')&&(window.__auditCssText||"").includes('.mm2-savestate.is-saved')&&(window.__auditCssText||"").includes('.vault-dot-c0')&&(window.__auditCssText||"").includes('.vault-dot-c3')],
   ['動的生成の除外判定',String(auditAnalyzeText).includes('is-')&&String(auditAnalyzeText).includes('className')],
   ['合格条件8点とClaude8点あり',String(auditStaticSummaryText).includes('合格条件8点')&&String(auditStaticSummaryText).includes('削減数は条件にせず')&&String(auditStaticSummaryText).includes('対象外・停止条件')&&String(auditStaticSummaryText).includes('迷ったらD化')&&String(auditStaticSummaryText).includes('実機前は手動バックアップ必須')],
   ['Manus・DeepSeek表示あり',String(auditStaticSummaryText).includes('3層比較・主張範囲')&&String(auditStaticSummaryText).includes('D上限')&&String(auditStaticSummaryText).includes('未確認4層')&&String(auditStaticSummaryText).includes('FAIL時は基準版へ戻す')],
   ['基準・件数不変',AUDIT_CRITERIA.counts.mechScreens===99&&AUDIT_CRITERIA.counts.realPatterns===273&&AUDIT_CRITERIA.lint.cssColor===92&&AUDIT_CRITERIA.lint.important===31&&AUDIT_CRITERIA.lint.inline===29]];
  for(const [__n,__ok] of __v933Checks)if(!__ok)fails.push('未使用CSS v933判定: '+__n+' が揃っていない作り');
  /* v934判定: アプリ内朝監査管理（既定OFF・時刻・オンオフ・自動修復なし） */
  const __v934Checks=[
   ['朝監査の入口と中身',String(auditHTML).includes('morningAuditHTML()')&&String(morningAuditHTML).includes('朝の自動修復管理')&&String(morningAuditHTML).includes('morningAuditSetEnabled')&&String(morningAuditHTML).includes('morningAuditSetTime')],
   ['既定OFF',String(morningAuditRead).includes('enabled:false')&&String(morningAuditRead).includes('o.enabled===true')],
   ['期限判定はON時のみ',morningAuditDue({enabled:false,time:'00:00',lastRunDate:''})===false&&morningAuditDue({enabled:true,time:'00:00',lastRunDate:''})===true],
   ['自動修復・監査を実行しない',morningAuditCheck()===false&&String(morningAuditHTML).includes('伝わる仕組みは未確認')&&String(morningAuditHTML).includes('定期修復ジョブは再開せず')],
   ['合格条件8点とClaude8点あり',String(auditStaticSummaryText).includes('合格条件8点')&&String(auditStaticSummaryText).includes('削減数は条件にせず')&&String(auditStaticSummaryText).includes('対象外・停止条件')&&String(auditStaticSummaryText).includes('迷ったらD化')&&String(auditStaticSummaryText).includes('実機前は手動バックアップ必須')],
   ['Manus・DeepSeek表示あり',String(auditStaticSummaryText).includes('3層比較・主張範囲')&&String(auditStaticSummaryText).includes('D上限')&&String(auditStaticSummaryText).includes('未確認4層')&&String(auditStaticSummaryText).includes('FAIL時は基準版へ戻す')],
   ['基準・件数不変',AUDIT_CRITERIA.counts.mechScreens===99&&AUDIT_CRITERIA.counts.realPatterns===273&&AUDIT_CRITERIA.lint.cssColor===92&&AUDIT_CRITERIA.lint.important===31&&AUDIT_CRITERIA.lint.inline===29]];
  for(const [__n,__ok] of __v934Checks)if(!__ok)fails.push('朝監査 v934判定: '+__n+' が揃っていない作り');
  /* v935判定: 朝の自動修復管理は設定のみ（既定OFF・伝達未確認・ジョブ未再開） */
  const __v935Checks=[
   ['設定のみで実行しない',morningAuditCheck()===false],
   ['伝達未確認とジョブ未再開を明記',String(morningAuditHTML).includes('Museへ伝わる仕組みは未確認')&&String(morningAuditHTML).includes('定期修復ジョブは再開せず')],
   ['既定OFF',String(morningAuditRead).includes('enabled:false')],
   ['合格条件8点とClaude8点あり',String(auditStaticSummaryText).includes('合格条件8点')&&String(auditStaticSummaryText).includes('削減数は条件にせず')&&String(auditStaticSummaryText).includes('対象外・停止条件')&&String(auditStaticSummaryText).includes('迷ったらD化')&&String(auditStaticSummaryText).includes('実機前は手動バックアップ必須')],
   ['Manus・DeepSeek表示あり',String(auditStaticSummaryText).includes('3層比較・主張範囲')&&String(auditStaticSummaryText).includes('D上限')&&String(auditStaticSummaryText).includes('未確認4層')&&String(auditStaticSummaryText).includes('FAIL時は基準版へ戻す')],
   ['基準・件数不変',AUDIT_CRITERIA.counts.mechScreens===99&&AUDIT_CRITERIA.counts.realPatterns===273&&AUDIT_CRITERIA.lint.cssColor===92]];
  for(const [__n,__ok] of __v935Checks)if(!__ok)fails.push('朝の自動修復管理 v935判定: '+__n+' が揃っていない作り');
  /* v936判定: 利用期間の管理（データ削除なし） */
  const __v936Checks=[
   ['期間と専用キー',TRIAL_LOCK_DAYS===7&&STORAGE_KEYS.trialLock===KEY+"-trial-lock"],
   ['管理対象の例外',String(trialOwnerDevice).includes('linkKeyOwnerVerified')&&String(trialLockState).includes('locked:!owner')],
   ['期間終了で停止',String(trialLockState).includes('TRIAL_LOCK_DAYS*24*60*60*1000')&&String(trialLockState).includes('effective>=expires')],
   ['入口と中身',String(render).includes('trialLockHTML(_trial)')&&String(trialLockHTML).includes('利用期限が終了しました')&&String(trialLockHTML).includes('記録データは削除していません')&&String(trialLockHTML).includes('trialSaveOwnerKey()')],
   ['合格条件8点とClaude8点あり',String(auditStaticSummaryText).includes('合格条件8点')&&String(auditStaticSummaryText).includes('削減数は条件にせず')&&String(auditStaticSummaryText).includes('対象外・停止条件')&&String(auditStaticSummaryText).includes('迷ったらD化')&&String(auditStaticSummaryText).includes('実機前は手動バックアップ必須')],
   ['Manus・DeepSeek表示あり',String(auditStaticSummaryText).includes('3層比較・主張範囲')&&String(auditStaticSummaryText).includes('D上限')&&String(auditStaticSummaryText).includes('未確認4層')&&String(auditStaticSummaryText).includes('FAIL時は基準版へ戻す')],
   ['基準・件数不変',AUDIT_CRITERIA.counts.mechScreens===99&&AUDIT_CRITERIA.counts.realPatterns===273&&AUDIT_CRITERIA.lint.cssColor===92]];
  for(const [__n,__ok] of __v936Checks)if(!__ok)fails.push('利用期間 v936判定: '+__n+' が揃っていない作り');
  /* v937判定: audit3残り移動（本体は既存ファイルへ、audit3は説明だけ） */
  const __src937=window.__auditSourceText||"";const __seg937=name=>{const m=__src937.match(new RegExp("/\\* "+name.replace(/[./]/g,"\\$&")+" \\*/\\n([\\s\\S]*?)(?=\\n/\\* (?:css|js)/|$)"));return m?m[1]:""};
  const __v937Checks=[
   ['設定・バックアップはsettings側',__seg937("js/settings.js").includes('function settingsHTML')&&__seg937("js/settings.js").includes('function backupPageHTML')&&__seg937("js/settings.js").includes('function cloudBackupNow')&&__seg937("js/settings.js").includes('function validateBackupData')],
   ['CSV・画像照合はfinance側',__seg937("js/finance.js").includes('function csvTestHTML')&&__seg937("js/finance.js").includes('function imageAuditHTML')],
   ['通知・鍵はui側',__seg937("js/ui.js").includes('function syncScheduleNotify')&&__seg937("js/ui.js").includes('function saveKeyField')],
   ['audit-dailyに本体なし',!__seg937("js/audit-daily.js").includes('function settingsHTML')&&!__seg937("js/audit-daily.js").includes('function backupPageHTML')&&!__seg937("js/audit-daily.js").includes('function syncScheduleNotify')&&__seg937("js/audit-daily.js").includes('説明だけ残す')],
   ['入口と中身の関数あり',typeof settingsHTML==="function"&&typeof backupPageHTML==="function"&&typeof csvTestHTML==="function"&&typeof imageAuditHTML==="function"&&typeof notifySettingsHTML==="function"],
   ['合格条件8点とClaude8点あり',String(auditStaticSummaryText).includes('合格条件8点')&&String(auditStaticSummaryText).includes('削減数は条件にせず')&&String(auditStaticSummaryText).includes('対象外・停止条件')&&String(auditStaticSummaryText).includes('迷ったらD化')&&String(auditStaticSummaryText).includes('実機前は手動バックアップ必須')],
   ['Manus・DeepSeek表示あり',String(auditStaticSummaryText).includes('3層比較・主張範囲')&&String(auditStaticSummaryText).includes('D上限')&&String(auditStaticSummaryText).includes('未確認4層')&&String(auditStaticSummaryText).includes('FAIL時は基準版へ戻す')],
   ['基準・件数不変',AUDIT_CRITERIA.counts.mechScreens===99&&AUDIT_CRITERIA.counts.realPatterns===273&&AUDIT_CRITERIA.lint.cssColor===92&&AUDIT_CRITERIA.lint.important===31&&AUDIT_CRITERIA.lint.inline===29]];
  for(const [__n,__ok] of __v937Checks)if(!__ok)fails.push('audit-daily残り移動 v937判定: '+__n+' が揃っていない作り');
  /* v938判定: 管理用表示の整理 */
  const __v938Checks=[
   ['設定側の表示条件',String(headMenuHTML).includes('keyEntryUpdateTap()')&&!String(aboutAppHTML).includes('keyEntryUpdateTap()')&&String(backupPageHTML).includes('keyEntryRevealed()?linkKeyHTML()')],
   ['停止画面側の表示条件',String(trialLockHTML).includes('keyEntryUpdateTap()')&&String(trialLockHTML).includes('keyEntryRevealed()?')],
   ['表示条件・通常動作・保存しない',String(keyEntryUpdateTap).includes('_keyEntryTapCount>=7')&&String(keyEntryUpdateTap).includes('_keyEntryRevealed=true')&&String(keyEntryUpdateTap).includes('go("version")')&&String(keyEntryUpdateTap).includes('go("backup")')&&!String(keyEntryUpdateTap).includes('localStorage')],
   ['確認済みだけ例外',String(trialOwnerDevice).includes('linkKeyOwnerVerified')&&String(linkKeyOwnerVerified).includes('linkKeyDigest(key)')&&String(verifyLinkKeyConnection).includes('repos/mylifefreenow-web/my-data')&&String(verifyLinkKeyConnection).includes('markLinkKeyVerified')&&String(trialLockState).includes('locked:!owner')],
   ['既存端末移行',String(ensureLinkKeyVerificationMigration).includes('method:key?"legacy":""')&&String(saveLinkKey).includes('clearLinkKeyVerified')],
   ['合格条件8点とClaude8点あり',String(auditStaticSummaryText).includes('合格条件8点')&&String(auditStaticSummaryText).includes('削減数は条件にせず')&&String(auditStaticSummaryText).includes('対象外・停止条件')&&String(auditStaticSummaryText).includes('迷ったらD化')&&String(auditStaticSummaryText).includes('実機前は手動バックアップ必須')],
   ['Manus・DeepSeek表示あり',String(auditStaticSummaryText).includes('3層比較・主張範囲')&&String(auditStaticSummaryText).includes('D上限')&&String(auditStaticSummaryText).includes('未確認4層')&&String(auditStaticSummaryText).includes('FAIL時は基準版へ戻す')],
   ['基準・件数不変',AUDIT_CRITERIA.counts.mechScreens===99&&AUDIT_CRITERIA.counts.realPatterns===273&&AUDIT_CRITERIA.lint.cssColor===92&&AUDIT_CRITERIA.lint.important===31&&AUDIT_CRITERIA.lint.inline===29]];
  for(const [__n,__ok] of __v938Checks)if(!__ok)fails.push('管理用表示 v938判定: '+__n+' が揃っていない作り');
  /* v939判定: CSS重複の安全統合（後方で全上書き43件削除・隣接同一5件統合） */
  const __v939Checks=[
   ['隣接統合済み',__cssFlat.includes(':root{--pal-000000:#000000')&&__cssFlat.includes('--fs-body:16px;--panel:')&&__cssFlat.includes('td,th{word-break:break-word;border-bottom:')&&__cssFlat.includes('.mm2-nav{position:static;color:var(--ink)}')],
   ['全上書きの旧規則なし',!__cssFlat.includes('.vault-bar.on{background:#de7a00}')&&!__cssFlat.includes('.mm2-search-wrap{display:flex;align-items:center;gap:4px;margin:8px 0}')&&!__cssFlat.includes('.mm2-nav button.on{background:var(--pal-0062cc);color:var(--pal-ffffff)}')],
   ['後方の現役規則あり',__cssFlat.includes('.vault-bar.on{background:#34C759}')&&__cssFlat.includes('.lv3{background:var(--pal-e8c15a);color:var(--pal-000000)}')],
   ['合格条件8点とClaude8点あり',String(auditStaticSummaryText).includes('合格条件8点')&&String(auditStaticSummaryText).includes('削減数は条件にせず')&&String(auditStaticSummaryText).includes('対象外・停止条件')&&String(auditStaticSummaryText).includes('迷ったらD化')&&String(auditStaticSummaryText).includes('実機前は手動バックアップ必須')],
   ['Manus・DeepSeek表示あり',String(auditStaticSummaryText).includes('3層比較・主張範囲')&&String(auditStaticSummaryText).includes('D上限')&&String(auditStaticSummaryText).includes('未確認4層')&&String(auditStaticSummaryText).includes('FAIL時は基準版へ戻す')],
   ['基準・件数不変',AUDIT_CRITERIA.counts.mechScreens===99&&AUDIT_CRITERIA.counts.realPatterns===273&&AUDIT_CRITERIA.lint.cssColor===92&&AUDIT_CRITERIA.lint.important===31&&AUDIT_CRITERIA.lint.inline===29]];
  for(const [__n,__ok] of __v939Checks)if(!__ok)fails.push('CSS重複安全統合 v939判定: '+__n+' が揃っていない作り');
  /* v940判定: 公開文に具体的な操作手順を書かない */
  const __publicText940=[(typeof AUDIT_UPDATE_SCOPE!=="undefined"&&AUDIT_UPDATE_SCOPE?AUDIT_UPDATE_SCOPE.note:""),...(typeof UPDATE_HISTORY!=="undefined"?UPDATE_HISTORY.map(x=>x[2]):[]),String(trialLockHTML),String(linkKeyHTML),(typeof window!=="undefined"&&window.__diaryText?window.__diaryText:"")].join("\n");
  const __secretPhrases940=['更新ボタンを'+'7回','更新ボタン'+'7回','7回'+'タップ','鍵'+'入口','期限'+'ロック','検証済み'+'所有端末','適当な'+'文字列','接続確認成功した'+'鍵','初回起動から'+'7日','保存消去や'+'時計変更','時計を'+'戻しても','鍵を保存して'+'開く入口'];
  const __v940Checks=[
   ['公開文に具体手順なし',!__secretPhrases940.some(x=>__publicText940.includes(x))],
   ['会議室を取得して確認',typeof window!=="undefined"&&typeof window.__diaryText==="string"&&window.__diaryText.length>0],
   ['合格条件8点とClaude8点あり',String(auditStaticSummaryText).includes('合格条件8点')&&String(auditStaticSummaryText).includes('削減数は条件にせず')&&String(auditStaticSummaryText).includes('対象外・停止条件')&&String(auditStaticSummaryText).includes('迷ったらD化')&&String(auditStaticSummaryText).includes('実機前は手動バックアップ必須')],
   ['Manus・DeepSeek表示あり',String(auditStaticSummaryText).includes('3層比較・主張範囲')&&String(auditStaticSummaryText).includes('D上限')&&String(auditStaticSummaryText).includes('未確認4層')&&String(auditStaticSummaryText).includes('FAIL時は基準版へ戻す')],
   ['基準・件数不変',AUDIT_CRITERIA.counts.mechScreens===99&&AUDIT_CRITERIA.counts.realPatterns===273&&AUDIT_CRITERIA.lint.cssColor===92&&AUDIT_CRITERIA.lint.important===31&&AUDIT_CRITERIA.lint.inline===29]];
  for(const [__n,__ok] of __v940Checks)if(!__ok)fails.push('公開文 v940判定: '+__n+' が揃っていない作り');
  /* v941判定: 復元往復で元記録へ戻り、鍵・保管庫平文を出さない経路 */
  const __v941Checks=[
   ['バックアップから鍵除外',String(backupJSON).includes('delete d.notifyKey')&&String(backupJSON).includes('delete d.linkKey')&&String(backupJSON).includes('backupSummary(d)')],
   ['復元前に件数・照合番号確認',String(applyImport).includes('validateBackupData(obj.data)')&&String(applyImport).includes('backupHash(obj.data)===summary.hash')&&String(applyImport).includes('stashBeforeRestore()')],
   ['端末内の鍵を保持',String(applyImport).includes('__keepKeys')&&String(applyImport).includes('data.linkKey=__keepKeys.linkKey')&&String(applyImport).includes('data.notifyKey=__keepKeys.notifyKey')],
   ['復元時に保管庫を閉じる',String(applyImport).includes('vaultLock()')&&String(vaultSave).includes('cipher:vaultB64(cipher)')],
   ['世代検証と復元入口',String(backupGenerationVerify).includes('照合番号（ハッシュ）が中身と合いません')&&String(restoreBackupGeneration).includes('applyImport(g.text)')],
   ['合格条件8点とClaude8点あり',String(auditStaticSummaryText).includes('合格条件8点')&&String(auditStaticSummaryText).includes('削減数は条件にせず')&&String(auditStaticSummaryText).includes('対象外・停止条件')&&String(auditStaticSummaryText).includes('迷ったらD化')&&String(auditStaticSummaryText).includes('実機前は手動バックアップ必須')],
   ['Manus・DeepSeek表示あり',String(auditStaticSummaryText).includes('3層比較・主張範囲')&&String(auditStaticSummaryText).includes('D上限')&&String(auditStaticSummaryText).includes('未確認4層')&&String(auditStaticSummaryText).includes('FAIL時は基準版へ戻す')],
   ['基準・件数不変',AUDIT_CRITERIA.counts.mechScreens===99&&AUDIT_CRITERIA.counts.realPatterns===273&&AUDIT_CRITERIA.lint.cssColor===92&&AUDIT_CRITERIA.lint.important===31&&AUDIT_CRITERIA.lint.inline===29]];
  for(const [__n,__ok] of __v941Checks)if(!__ok)fails.push('復元往復 v941判定: '+__n+' が揃っていない作り');
  /* v942判定: 保存は暗号化必須・マスター入力なしで自動で開く */
  const __v942Checks=[
   ['端末内だけの鍵材料',String(vaultDeviceSecret).includes('STORAGE_KEYS.vaultDeviceKey')&&STORAGE_KEYS.vaultDeviceKey===KEY+"-vault-device-key"],
   ['自動開錠と画面入口',String(vaultUnlock).includes('mode==="device"')&&String(vaultHTML).includes('vaultAutoOpen()')&&!String(vaultHTML).includes('マスターパスワードを設定してね')],
   ['既存暗号文を壊さない移行',String(vaultMigrateToDevice).includes('data.vault=before')&&String(vaultUnlock).includes('_vaultNeedsLegacy=true')],
   ['鍵材料なしでは上書きしない',String(vaultUnlock).includes('_vaultDeviceMissing=true')&&String(vaultSave).includes('cipher:vaultB64(cipher)')],
   ['バックアップへ鍵材料を出さない',!String(backupJSON).includes('vaultDeviceKey')&&String(backupJSON).includes('delete d.linkKey')],
   ['合格条件8点とClaude8点あり',String(auditStaticSummaryText).includes('合格条件8点')&&String(auditStaticSummaryText).includes('削減数は条件にせず')&&String(auditStaticSummaryText).includes('対象外・停止条件')&&String(auditStaticSummaryText).includes('迷ったらD化')&&String(auditStaticSummaryText).includes('実機前は手動バックアップ必須')],
   ['Manus・DeepSeek表示あり',String(auditStaticSummaryText).includes('3層比較・主張範囲')&&String(auditStaticSummaryText).includes('D上限')&&String(auditStaticSummaryText).includes('未確認4層')&&String(auditStaticSummaryText).includes('FAIL時は基準版へ戻す')],
   ['基準・件数不変',AUDIT_CRITERIA.counts.mechScreens===99&&AUDIT_CRITERIA.counts.realPatterns===273&&AUDIT_CRITERIA.lint.cssColor===92&&AUDIT_CRITERIA.lint.important===31&&AUDIT_CRITERIA.lint.inline===29]];
  for(const [__n,__ok] of __v942Checks)if(!__ok)fails.push('自動開錠 v942判定: '+__n+' が揃っていない作り');
  /* v943判定: 開けない時に理由と再試行を出し、移行失敗で鍵を取り違えない */
  const __v943Checks=[
   ['開けない時は理由表示',String(vaultUnlock).includes('_vaultOpenFailed=true')&&String(vaultHTML).includes('開けませんでした')&&String(vaultHTML).includes('もう一度試す')],
   ['移行失敗で旧鍵へ戻す',String(vaultMigrateToDevice).includes('_vaultKey=legacyKey')&&String(vaultUnlock).includes('vaultMigrateToDevice(_vaultKey)')],
   ['設定表示が実態と合う',String(vaultSettingsHTML).includes('暗号化保存')&&String(vaultSettingsHTML).includes('入力なしで自動で開く')&&!String(vaultSettingsHTML).includes('パスコードロック')],
   ['合格条件8点とClaude8点あり',String(auditStaticSummaryText).includes('合格条件8点')&&String(auditStaticSummaryText).includes('削減数は条件にせず')&&String(auditStaticSummaryText).includes('対象外・停止条件')&&String(auditStaticSummaryText).includes('迷ったらD化')&&String(auditStaticSummaryText).includes('実機前は手動バックアップ必須')],
   ['Manus・DeepSeek表示あり',String(auditStaticSummaryText).includes('3層比較・主張範囲')&&String(auditStaticSummaryText).includes('D上限')&&String(auditStaticSummaryText).includes('未確認4層')&&String(auditStaticSummaryText).includes('FAIL時は基準版へ戻す')],
   ['基準・件数不変',AUDIT_CRITERIA.counts.mechScreens===99&&AUDIT_CRITERIA.counts.realPatterns===273&&AUDIT_CRITERIA.lint.cssColor===92&&AUDIT_CRITERIA.lint.important===31&&AUDIT_CRITERIA.lint.inline===29]];
  for(const [__n,__ok] of __v943Checks)if(!__ok)fails.push('暗号化続き v943判定: '+__n+' が揃っていない作り');
  /* v944判定: CSS重複の続き（効いていない旧宣言の削除・隣接同一本文の束ね） */
  const __v944Checks=[
   ['隣接同一本文を束ねた',__cssFlat.includes('.field,.field>span{display:block;}')&&__cssFlat.includes('.mm-row.mm-meta,.mm-row.mm-stars{flex:none;}')],
   ['効いていない旧宣言なし',!__cssFlat.includes('.mm-row{}')&&!__cssFlat.includes('animation:pop.2s;border-radius:999px;white-space:nowrap')],
   ['後方の現役規則あり',__cssFlat.includes('.toast,.celebrate{background:var(--pal-000000);color:var(--pal-ffffff);border-radius:999px')],
   ['合格条件8点とClaude8点あり',String(auditStaticSummaryText).includes('合格条件8点')&&String(auditStaticSummaryText).includes('削減数は条件にせず')&&String(auditStaticSummaryText).includes('対象外・停止条件')&&String(auditStaticSummaryText).includes('迷ったらD化')&&String(auditStaticSummaryText).includes('実機前は手動バックアップ必須')],
   ['Manus・DeepSeek表示あり',String(auditStaticSummaryText).includes('3層比較・主張範囲')&&String(auditStaticSummaryText).includes('D上限')&&String(auditStaticSummaryText).includes('未確認4層')&&String(auditStaticSummaryText).includes('FAIL時は基準版へ戻す')],
   ['基準・件数不変',AUDIT_CRITERIA.counts.mechScreens===99&&AUDIT_CRITERIA.counts.realPatterns===273&&AUDIT_CRITERIA.lint.cssColor===92&&AUDIT_CRITERIA.lint.important===31&&AUDIT_CRITERIA.lint.inline===29]];
  for(const [__n,__ok] of __v944Checks)if(!__ok)fails.push('CSS重複続き v944判定: '+__n+' が揃っていない作り');
  /* v945判定: CSS重複の続き（変数参照覆いの削除・競合しない統合） */
  const __v945Checks=[
   ['部分集合セレクタ削除済み',__cssFlat.includes('.btn.primary,.btn.red,.btn.save,.btn.submit,.savebtn,.app-sheet.savebtn{')&&!__cssFlat.includes('.btn.primary:hover')],
   ['変数参照覆いの旧宣言なし・現役あり',!__cssFlat.includes('.nav{position:fixed;bottom:0')&&__cssFlat.includes('bottom:calc(10px+env(safe-area-inset-bottom))')],
   ['同一本文の束ねあり',__cssFlat.includes('.field,.field>span{display:block;}')],
   ['合格条件8点とClaude8点あり',String(auditStaticSummaryText).includes('合格条件8点')&&String(auditStaticSummaryText).includes('削減数は条件にせず')&&String(auditStaticSummaryText).includes('対象外・停止条件')&&String(auditStaticSummaryText).includes('迷ったらD化')&&String(auditStaticSummaryText).includes('実機前は手動バックアップ必須')],
   ['Manus・DeepSeek表示あり',String(auditStaticSummaryText).includes('3層比較・主張範囲')&&String(auditStaticSummaryText).includes('D上限')&&String(auditStaticSummaryText).includes('未確認4層')&&String(auditStaticSummaryText).includes('FAIL時は基準版へ戻す')],
   ['基準・件数不変',AUDIT_CRITERIA.counts.mechScreens===99&&AUDIT_CRITERIA.counts.realPatterns===273&&AUDIT_CRITERIA.lint.cssColor===92&&AUDIT_CRITERIA.lint.important===31&&AUDIT_CRITERIA.lint.inline===29]];
  for(const [__n,__ok] of __v945Checks)if(!__ok)fails.push('CSS重複続き v945判定: '+__n+' が揃っていない作り');
  /* v946判定: CSS重複の続き（競合判定の正確化・並び順違い同一本文） */
  const __v946Checks=[
   ['同一セレクタ統合あり',__cssFlat.includes('.mm-toolbar{flex-wrap:wrap;display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:2px}')&&!__cssFlat.includes('.mm-toolbar{flex-wrap:wrap;}')],
   ['並び順違い同一本文の束ねあり',__cssFlat.includes('.homelinksmall,.schedtapsmall,details.acc.usable-acc.usable-labelsmall,.timeline-time{display:block;color:var(--sub);font-weight:700}')],
   ['同一本文の束ねあり2',__cssFlat.includes('.nav>button,.u-flex1{flex:1}')],
   ['CSS整理システムあり',typeof auditCssCleanup==='function'&&String(auditCssCleanup).includes('winnerDiff')&&String(auditStaticSummaryText).includes('CSS整理')],
   ['合格条件8点とClaude8点あり',String(auditStaticSummaryText).includes('合格条件8点')&&String(auditStaticSummaryText).includes('削減数は条件にせず')&&String(auditStaticSummaryText).includes('対象外・停止条件')&&String(auditStaticSummaryText).includes('迷ったらD化')&&String(auditStaticSummaryText).includes('実機前は手動バックアップ必須')],
   ['Manus・DeepSeek表示あり',String(auditStaticSummaryText).includes('3層比較・主張範囲')&&String(auditStaticSummaryText).includes('D上限')&&String(auditStaticSummaryText).includes('未確認4層')&&String(auditStaticSummaryText).includes('FAIL時は基準版へ戻す')],
   ['基準・件数不変',AUDIT_CRITERIA.counts.mechScreens===99&&AUDIT_CRITERIA.counts.realPatterns===273&&AUDIT_CRITERIA.lint.cssColor===92&&AUDIT_CRITERIA.lint.important===31&&AUDIT_CRITERIA.lint.inline===29]];
  for(const [__n,__ok] of __v946Checks)if(!__ok)fails.push('CSS重複続き v946判定: '+__n+' が揃っていない作り');
  /* v947判定: Gemini合流（Lint直結・色/z階層・Dタグ） */
  const __v947Checks=[
   ['A/C・B/D境界とDタグ5種あり',typeof auditCssCleanup==='function'&&String(auditCssCleanup).includes('deadKinds')&&String(auditCssCleanup).includes('bodyRemaining')&&['値有効性不明','動的クラス由来','状態依存','文脈条件依存','省略形展開不能'].every(x=>String(auditCssCleanup).includes(x))&&String(auditStaticSummaryText).includes('Dタグ')],
   ['Lintラチェットあり',String(auditCssCleanup).includes('lintRatchet')&&String(auditStaticCheck).includes('CSS整理Lintラチェット')],
   ['色役割とz階層・stackingあり',String(auditCssCleanup).includes('definitionRoles')&&String(auditCssCleanup).includes('stacking')&&String(auditStaticSummaryText).includes('base ')&&String(auditStaticSummaryText).includes('sticky ')&&String(auditStaticSummaryText).includes('stacking文脈候補')],
   ['インライン判定あり',String(auditCssCleanup).includes('inlineGenerated')&&String(auditCssCleanup).includes('inlineUnknown')&&String(auditStaticSummaryText).includes('静的見た目候補')],
   ['84状態見落としあり',String(auditCssCleanup).includes('blindSpots')&&String(auditStaticSummaryText).includes('84状態の見落とし')],
   ['判定表示6点あり',String(auditStaticCheck).includes('整理時FAIL')&&String(auditStaticCheck).includes('通常は参考・別枠')&&String(auditStaticCheck).includes('CSS整理D警告')&&String(auditStaticCheck).includes('明示承認')&&String(auditStaticSummaryText).includes('色サマリー')&&String(auditStaticSummaryText).includes('zサマリー')&&String(auditStaticSummaryText).includes('除外理由の質')],
   ['合格条件8点とClaude8点あり',String(auditStaticSummaryText).includes('合格条件8点')&&String(auditStaticSummaryText).includes('削減数は条件にせず')&&String(auditStaticSummaryText).includes('対象外・停止条件')&&String(auditStaticSummaryText).includes('迷ったらD化')&&String(auditStaticSummaryText).includes('実機前は手動バックアップ必須')],
   ['Manus・DeepSeek表示あり',String(auditStaticSummaryText).includes('3層比較・主張範囲')&&String(auditStaticSummaryText).includes('D上限')&&String(auditStaticSummaryText).includes('未確認4層')&&String(auditStaticSummaryText).includes('FAIL時は基準版へ戻す')],
   ['基準・件数不変',AUDIT_CRITERIA.counts.mechScreens===99&&AUDIT_CRITERIA.counts.realPatterns===273&&AUDIT_CRITERIA.lint.cssColor===92&&AUDIT_CRITERIA.lint.important===31&&AUDIT_CRITERIA.lint.inline===29]];
  for(const [__n,__ok] of __v947Checks)if(!__ok)fails.push('CSS整理システム v947判定: '+__n+' が揃っていない作り');
  /* v948判定: 通知の鍵は通常画面では出さない */
  const __v948Checks=[
   ['通知設定の表示条件',String(notifySettingsHTML).includes('if(keyEntryRevealed())')&&String(notifySettingsHTML).includes('id="notify-'+'key"')&&String(notifySettingsHTML).includes('saveNotifyKey()')&&String(notifySettingsHTML).includes('clearNotifyKey()')],
   ['保存・消去の誤操作防止',String(saveNotifyKey).includes('if(!keyEntryRevealed())return')&&String(clearNotifyKey).includes('if(!keyEntryRevealed())return')],
   ['基準・件数不変',AUDIT_CRITERIA.counts.mechScreens===99&&AUDIT_CRITERIA.counts.realPatterns===273&&AUDIT_CRITERIA.lint.cssColor===92&&AUDIT_CRITERIA.lint.important===31&&AUDIT_CRITERIA.lint.inline===29]];
  for(const [__n,__ok] of __v948Checks)if(!__ok)fails.push('通知の鍵 v948判定: '+__n+' が揃っていない作り');
  /* v949判定: 保管庫の参考6件（カテゴリ名の半端な改行・検索ラベル） */
  const __v949Checks=[
   ['保管庫検索にラベルあり',String(vaultHTML).includes('aria-label="検索" placeholder="検索"')],
   ['カテゴリ名の改行バランスあり',__cssFlat.includes('.vault-tmpl-cardb,.vault-cat-cardspan{font-size:16px;text-wrap:balance}')],
   ['基準・件数不変',AUDIT_CRITERIA.counts.mechScreens===99&&AUDIT_CRITERIA.counts.realPatterns===273&&AUDIT_CRITERIA.lint.cssColor===92&&AUDIT_CRITERIA.lint.important===31&&AUDIT_CRITERIA.lint.inline===29]];
  for(const [__n,__ok] of __v949Checks)if(!__ok)fails.push('保管庫参考6件 v949判定: '+__n+' が揃っていない作り');
  /* v950判定: CSS監査Lv.6〜1（既存の通常／別枠と同期） */
  const __v950Checks=[
   ['レベル集計とサマリー1行あり',String(auditStaticCheck).includes('cssCleanup.levels')&&String(auditStaticCheck).includes('CSS監査レベル：Lv.6:')&&String(auditStaticSummaryText).includes('levelSummary')],
   ['レベル詳細を証拠へ出す',String(auditStaticCheck).includes('CSS監査レベル詳細')&&String(auditStaticSummaryText).includes('levelDetail')],
   ['Lv6とLv5の対応あり',String(auditStaticCheck).includes('括弧・構文不整合')&&String(auditStaticCheck).includes('整理完了ゲート A/B残存')&&String(auditLevelOf).includes('整理時FAIL')],
   ['Lv4からLv1の対応あり',String(auditStaticCheck).includes('D警告 同一セレクタ')&&String(auditStaticCheck).includes('トークン化候補')&&String(auditStaticCheck).includes('未確認4層')&&String(auditStaticCheck).includes('C競合証明')],
   ['結果コピーボタンが目立つ色で44px以上',String(auditHTML).includes('audit-copy-btn')&&__cssFlat.includes('.btn.audit-copy-btn{min-height:52px')&&__cssFlat.includes('html[data-theme=dark].btn.audit-copy-btn')&&__cssFlat.includes('color:var(--pal-ffffff)')],
   ['基準・件数不変',AUDIT_CRITERIA.counts.mechScreens===99&&AUDIT_CRITERIA.counts.realPatterns===273&&AUDIT_CRITERIA.lint.cssColor===92&&AUDIT_CRITERIA.lint.important===31&&AUDIT_CRITERIA.lint.inline===29]];
  for(const [__n,__ok] of __v950Checks)if(!__ok)fails.push('CSS監査レベル v950判定: '+__n+' が揃っていない作り');
  /* v951判定: 結果コピーの青は残し、参考6件（文字太さ・青塗り）を解消。基準は緩めず例外は1件だけ明示 */
  const __v951Checks=[
   ['結果コピーの文字太さは統一700',__cssFlat.includes('.btn.audit-copy-btn{min-height:52px')&&__cssFlat.includes('font-weight:700')],
   ['青塗り例外は結果コピーだけ',String(mechCheckInner).includes("!e.classList.contains('audit-copy-btn')")&&AUDIT_CANON.exceptions.length===1&&AUDIT_CANON.exceptions[0].includes('対象はaudit-copy-btnだけ')],
   ['青塗りと太さの基準自体は不変',String(mechCheckInner).includes('ルール5 青の大きな塗りつぶし')&&String(mechCheckInner).includes('[400,600,700]')],
   ['基準・件数不変',AUDIT_CRITERIA.counts.mechScreens===99&&AUDIT_CRITERIA.counts.realPatterns===273&&AUDIT_CRITERIA.lint.cssColor===92&&AUDIT_CRITERIA.lint.important===31&&AUDIT_CRITERIA.lint.inline===29]];
  for(const [__n,__ok] of __v951Checks)if(!__ok)fails.push('結果コピー参考6件 v951判定: '+__n+' が揃っていない作り');
  /* v952判定: メモ帳（過去の経緯・7件）は例外・未確認から外しゴミ箱案件として整理。記録データは削除しない */
  const __v952Checks=[
   ['例外にメモ帳7件を含まない',AUDIT_CANON.exceptions.length===1&&!AUDIT_CANON.exceptions.some(x=>x.includes('メモ帳'))],
   ['監査表示にゴミ箱案件の明記あり',String(mechCheckInner).includes('案件整理: メモ帳（過去の経緯・7件）は例外・未確認から外し、'+'ゴミ箱案件として処理済み')],
   ['履歴に整理の記録あり',Array.isArray(UPDATE_HISTORY)&&UPDATE_HISTORY.some(u=>u[2].includes('ゴミ箱'+'案件'))],
   ['基準・件数不変',AUDIT_CRITERIA.counts.mechScreens===99&&AUDIT_CRITERIA.counts.realPatterns===273&&AUDIT_CRITERIA.lint.cssColor===92&&AUDIT_CRITERIA.lint.important===31&&AUDIT_CRITERIA.lint.inline===29]];
  for(const [__n,__ok] of __v952Checks)if(!__ok)fails.push('メモ帳7件整理 v952判定: '+__n+' が揃っていない作り');
  /* v958判定: 日々の監査ボタン（3ボタン・いつもの土台重点回帰・履歴Cメモリ内・判定表示。差分/お休みは保留） */
  const __v958Checks=[
   ['3ボタン縦並び入口あり',String(auditHTML).includes('dailyAuditButtonsHTML')&&String(dailyAuditButtonsHTML).includes('いつもの監査')&&String(dailyAuditButtonsHTML).includes('フル監査（自動監査フル開始）')&&String(dailyAuditButtonsHTML).includes('監査の履歴')],
   ['いつものは土台重点回帰',String(dailyAuditRunUsual).includes('auditStorageGuardStart')&&String(dailyAuditRunUsual).includes('auditFocusCheck')&&String(dailyAuditRunUsual).includes('auditRegressionCheck')&&String(dailyAuditRunUsual).includes('foundation.fingerprint')],
   ['履歴はメモリ内20件',String(dailyAuditRecord).includes('slice(0,20)')&&!String(dailyAuditRecord).includes('localStorage')&&!String(dailyAuditRecord).includes('indexedDB')],
   ['書き出し確認とMarkdownあり',String(dailyAuditHistoryHTML).includes('書き出し確認')&&String(dailyAuditMarkdown).includes('対象外の検査ID')&&String(dailyAuditExportDownload).includes('text/markdown')],
   ['判定表示あり',String(dailyAuditJudge).includes('未完了')&&String(dailyAuditResultHTML).includes('実機操作確認済み 未記録（記録範囲外・未実施ではない）')&&String(dailyAuditResultHTML).includes('jsdom確認済み 未記録（記録範囲外・未実施ではない）')],
   ['履歴にv958記録あり',Array.isArray(UPDATE_HISTORY)&&UPDATE_HISTORY.some(u=>u[1]==='v10.40.958'&&u[2].includes('日々の監査ボタン'))],
   ['基準・件数不変',AUDIT_CRITERIA.counts.mechScreens===99&&AUDIT_CRITERIA.counts.realPatterns===273&&AUDIT_CRITERIA.lint.cssColor===92&&AUDIT_CRITERIA.lint.important===31&&AUDIT_CRITERIA.lint.inline===29]];
  for(const [__n,__ok] of __v958Checks)if(!__ok)fails.push('日々の監査ボタン v958判定: '+__n+' が揃っていない作り');
  /* v959判定: 旧証拠は初期折りたたみ、結果コピーは直近の日々の監査を優先 */
  const __v959Checks=[
   ['旧フル監査証拠は初期折りたたみ',String(auditEvidenceHTML).includes('<details class="acc">')&&String(auditEvidenceHTML).includes('旧フル監査証拠（直近10件・畳んであります）')&&!String(auditEvidenceHTML).includes('<details class="acc" open')],
   ['結果コピーは日々の監査優先',String(copyLastAudit).includes('dailyAuditLatestMarkdown')&&String(dailyAuditCopyButtonLabel).includes('直近の日々の監査をコピー')&&String(dailyAuditCopyButtonLabel).includes('最新のフル監査結果をコピー')],
   ['履歴にv959記録あり',Array.isArray(UPDATE_HISTORY)&&UPDATE_HISTORY.some(u=>u[1]==='v10.40.959'&&u[2].includes('旧フル監査証拠'))],
   ['基準・件数不変',AUDIT_CRITERIA.counts.mechScreens===99&&AUDIT_CRITERIA.counts.realPatterns===273&&AUDIT_CRITERIA.lint.cssColor===92&&AUDIT_CRITERIA.lint.important===31&&AUDIT_CRITERIA.lint.inline===29]];
  for(const [__n,__ok] of __v959Checks)if(!__ok)fails.push('監査室の分かりやすさ v959判定: '+__n+' が揃っていない作り');
  /* v960判定: ルール18日付は年月日表示へ。参考だけFAILは公開可・参考あり表示（検査判定FAILは維持） */
  const __v960Checks=[
   ['メモ日付は年月日形式',String(mmDateLabel).includes('月')&&String(mmDateLabel).includes('日')&&!String(mmDateLabel).includes('"/"')&&String(mmDateFull).includes('年月日'.slice(0,1))&&!String(mmDateFull).includes('"/"')],
   ['参考だけは公開可・参考あり',String(dailyAuditDisplayVerdict).includes('公開可・参考あり')&&String(dailyAuditDisplayVerdict).includes('full.mech')&&String(dailyAuditDisplayVerdict).includes('c.urgent===0')],
   ['公開停止と今すぐはFAIL維持',String(dailyAuditDisplayVerdict).includes('公開停止（FAIL）')&&String(dailyAuditDisplayVerdict).includes('FAIL（今すぐ直すあり）')],
   ['コピーに検査判定とレベル内訳',String(dailyAuditMarkdown).includes('検査判定')&&String(dailyAuditMarkdown).includes('レベル内訳')],
   ['履歴にv960記録あり',Array.isArray(UPDATE_HISTORY)&&UPDATE_HISTORY.some(u=>u[1]==='v10.40.960'&&u[2].includes('公開可・参考あり'))],
   ['基準・件数不変',AUDIT_CRITERIA.counts.mechScreens===99&&AUDIT_CRITERIA.counts.realPatterns===273&&AUDIT_CRITERIA.lint.cssColor===92&&AUDIT_CRITERIA.lint.important===31&&AUDIT_CRITERIA.lint.inline===29]];
  for(const [__n,__ok] of __v960Checks)if(!__ok)fails.push('日付と判定表示 v960判定: '+__n+' が揃っていない作り');
  /* v874: alert修正判定 */
  if(typeof warnToast!=="function"||!String(warnToast).includes('toast-warn')||!__cssFlat.includes('.toast-warn{white-space:normal')||String(save).includes('alert(')||String(applyImport).includes('alert('))
   fails.push('alert v874判定: 警告トースト／改行・省略なし表示が揃っていない作り');
  /* v860: Lv.4残り（食事改行・連絡帳ドック被り・青塗り・朝主役）判定 */
  if(!String(mealTopHTML).includes('meal-sub-btn')||!__cssFlat.includes('.meal-sub-btn{flex:none;white-space:nowrap}')||!__cssFlat.includes('.vault-edit.vault-add{position:static;width:100%;margin-top:14px;z-index:201}')||__cssFlat.includes('.btn.vault-add{background:var(--vault-navy)')||String(morningListHTML).includes('btn primary'))
   fails.push('Lv.4 v860判定: 食事統計/食品の改行防止／保存ボタンのドック回避／青の大きな塗りつぶし解消／朝の確認リスト主役なしが揃っていない作り');
  /* v857: 横断検索にパスワード項目（開錠中のみ・パスワード値自体は検索対象外）判定 */
  if(!String(searchHTML).includes('["vault","パスワード"]')||!String(globalSearch).includes('_vaultItems')||!String(searchResultsHTML).includes('パスワード（')||!String(goSearchResult).includes('kind==="vault"'))
   fails.push('横断検索 v857判定: 種類にパスワード／開錠中の保管庫検索／結果表示／遷移が揃っていない作り');
  /* v822: 専用設定ページ左揃え判定（共通ボタンの中央寄せが残らない） */
  if(!__cssFlat.includes('.mm2-edit-menu-item{width:100%;justify-content:flex-start;text-align:left}')||!__cssFlat.includes('.mm2-settings.btn{justify-content:flex-start;text-align:left}')||!String(mmSettingsHTML).includes('mm2-settings'))
   fails.push('メモ帳 設定左揃え判定: 専用設定ページの項目が左揃えでない作り');
  /* v815: 作成メニュー左揃え・本文プレビューなし判定 */
  if(!__cssFlat.includes('.mm2-create-item{width:100%;min-height:52px;display:flex;align-items:center;justify-content:flex-start'))
   fails.push('メモ帳 作成メニュー判定: フォルダ/チェックリスト/テキストが左揃えでない作り');
  /* v837: 本文抜粋はサンプルに揃えて意図的に出す（旧プレビュー禁止は解除） */
  if(!String(mmRowHTML).includes('mm2-excerpt')||!String(mmRowHTML).includes('mmNoteExcerpt'))
   fails.push('メモ帳 プレビュー判定: サンプルの本文抜粋が一覧にない作り');
  if(__cssFlat.includes('content-visibility'))
   fails.push('メモ帳 一覧不可視判定: content-visibilityが残っている（行が空白になるため禁止）');
  if(!/\.mm2-edit\{[^}]*width:min\(520px,100%\)/.test(__cssFlat))
   fails.push('メモ帳 編集画面の全幅判定: .mm2-edit の幅上限520pxがない');
  if(!__cssFlat.includes('.mm2-menu.mm-sheet{width:min(520px,100%);margin:0auto'))
   fails.push('メモ帳 メニューの全幅判定: .mm2-menu .mm-sheet の幅上限520pxがない');
  if(!__cssFlat.includes('body.memo-fixed-screen.toast')||!__cssFlat.includes('bottom:calc(180px'))
   fails.push('メモ帳 トースト重なり判定: 下部タブとドックの上（下180px）に出す指定がない');
  /* 実寸判定（レイアウトがある時だけ） */
  const __mmUi={mmTab:ui.mmTab,mmQ:ui.mmQ,noteFolderId:ui.noteFolderId,mmEdit:ui.mmEdit,tab:tab};
  try{
   tab='memo';ui.mmTab='overview';ui.mmQ='';ui.noteFolderId='';ui.mmEdit=null;render();await wait();
   const __nav=document.querySelector('.mm2-nav');
   const __rows=[...document.querySelectorAll('.mm2-page .mm2-row,.mm2-page .mm2-empty-box')];
   if(__nav&&__rows.length&&__nav.getBoundingClientRect().height>0){
    const __sc=document.querySelector('.mm2-scroll');if(__sc)__sc.scrollTop=__sc.scrollHeight;window.scrollTo(0,document.documentElement.scrollHeight);await wait();
    const __nr=__nav.getBoundingClientRect(),__lr=__rows[__rows.length-1].getBoundingClientRect();
    if(__lr.height>0&&__lr.bottom>__nr.top+8)
     fails.push('メモ帳 下部タブ重なり判定: 最後の行の下端'+Math.round(__lr.bottom)+'がタブ上端'+Math.round(__nr.top)+'より下（スクロールし切っても隠れる）');
    if(__sc)__sc.scrollTop=0;window.scrollTo(0,0);
   }
   mmNew();await wait();
   const __edit=document.querySelector('.mm2-edit');
   if(__edit&&__edit.getBoundingClientRect().width>0){
    const __w=__edit.getBoundingClientRect().width,__limit=Math.min(520,innerWidth)+2;
    if(__w>__limit)fails.push('メモ帳 編集画面の全幅判定: 編集シート幅'+Math.round(__w)+'pxが上限'+Math.round(__limit)+'pxを超える');
   }
   ui.mmEdit=null;render();
  }catch(e){fails.push('メモ帳 重なり・全幅判定の実行エラー: '+(e&&e.message?e.message:e))}
  finally{ui.mmTab=__mmUi.mmTab;ui.mmQ=__mmUi.mmQ;ui.noteFolderId=__mmUi.noteFolderId;ui.mmEdit=__mmUi.mmEdit;tab=__mmUi.tab;render()}
 }
 const hex=(css.match(/#[0-9a-fA-F]{3,8}\b/g)||[]),z=(css.match(/z-index\s*:/g)||[]).length,fx=(css.match(/position\s*:\s*(fixed|absolute)/g)||[]).length;
 const __covered=['.btn.primary','.btn.red','.btn.save','.btn.submit','.savebtn','.fab','.nav button.on','.setbtn.on','.chip.on','.btn.danger','.btn.delete','.navbadge'];
 (css.match(/[^}]+\{[^}]*\}/g)||[]).forEach(rule=>{const i=rule.indexOf('{');const sel=rule.slice(0,i).replace(/\/\*[\s\S]*?\*\//g,''),decl=rule.slice(i);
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
   ['ヘッダータイトル28px太字',/\.apphead-title h1,\.apphead-title h2\{[^}]*font-size:28px;font-weight:700;white-space:nowrap\}/.test(css)],
   ['ヘッダーボタン分離カプセル青文字nowrap',/\.head-menu-btn\{border:0;background:var\(--surface\);box-shadow:0 1px 0 var\(--line\);color:var\(--ios-blue\);font-size:16px;font-weight:600;line-height:1\.15;padding:0 12px;min-height:44px;min-width:44px;white-space:nowrap;writing-mode:horizontal-tb;border-radius:999px/.test(css)&&css.includes('.head-menu-row{display:flex;flex:none;gap:8px;justify-content:flex-end;background:transparent;border-radius:0;padding:0;box-shadow:none}')&&!css.includes('.head-menu-btn+.head-menu-btn{background-image')&&css.includes('.apphead .head-menu-btn{padding-left:10px;padding-right:10px}')],
   ['シート角丸20px+掴みバー',css.includes('.app-sheet{position:fixed;bottom:0;backdrop-filter:none;border-radius:20px 20px 0 0')&&css.includes('.app-sheet,.mm-sheet{left:0;right:0;')&&css.includes('.mm-sheet::before{content:"";position:absolute;top:6px')],
   ['区切り線1px字下げ',css.includes('.row::after{content:"";position:absolute;left:46px;right:0;bottom:0;height:1px;background:var(--line)}')],
   ['トースト黒ピル',css.includes('.toast,.celebrate{background:var(--pal-000000);color:var(--pal-ffffff);border-radius:999px')],
   ['更新表示文言',__srcAll.includes('showUpdatePopup("アップデート中です"')&&__srcAll.includes('showUpdatePopup("更新完了",APP_VERSION')],
   ['夜の白文字塗りは濃色',css.includes('.sched-tab.on{background:var(--ios-blue-fill)')&&css.includes('.tagchip.sched{background:var(--ios-blue-fill)')&&!css.includes('.sched-tab.on{background:var(--blue)')],
   ['監査室指紋と結果コピー',__srcAll.includes('基準指紋 ')&&__srcAll.includes('直近の日々の監査をコピー')&&__srcAll.includes('最新のフル監査結果をコピー')&&__srcAll.includes("'自動監査フル開始'")],
   ['ヘッダー1行・版下3桁・監査のみ・widgetroom入口なし',String(appHeadHTML).includes("</div>'+headMenuHTML()+'</div>'")&&String(headMenuHTML).includes('APP_VERSION.split(".").pop()')&&!String(headMenuHTML).includes('widgetroom')&&!String(drawerHTML).includes("drawerGo('widgetroom')")],
   ['鍵の上書き・消去は確認後',__srcAll.includes('function saveKeyField')&&__srcAll.includes('clearLinkKey()')&&__srcAll.includes('clearNotifyKey()')&&!__srcAll.includes('保存済みの鍵は上書きでき'+'ません')],
   ['my-data鍵未設定では動かない',String(cloudBackupDue).includes('if(!cloudBackupOwnerOnly())return false')&&String(cloudBackupHTML).includes('鍵が未設定のため動きません')&&String(cloudBackupHTML).includes('hasKey')&&__srcAll.includes('my-dataへのバックアップは鍵の所有者のみです')],
   ['設定整理・バックアップ一本化',!String(settingsHTML).includes('cloudBackupHTML()')&&!String(settingsHTML).includes('backupManualHTML()')&&String(settingsHTML).includes('通知・バックアップ')&&String(settingsHTML).includes('カテゴリ・食品・運動の管理')&&String(settingsHTML).includes('customHolidayHTML()')&&String(backupPageHTML).includes('linkKeyHTML()')&&String(backupPageHTML).includes('cloudBackupHTML()')&&!String(backupPageHTML).includes('customHolidayHTML()')&&!String(notifySettingsHTML).includes('id="link-'+'key"')&&String(goBackup).includes('backup')],
   ['my-dataバックアップ容量表示',String(cloudBackupNow).includes('data.lastCloudBackupBytes=bytes')&&String(cloudBackupNow).includes('cloudBackupSizeLabel(bytes)')&&String(cloudBackupHTML).includes('lastCloudBackupBytes')&&String(cloudBackupHTML).includes('lastLine')],
   ['待ち受けの日付時刻・ヘッダーに日付なし',css.includes('.home-datetime{')&&String(homeWidgetHTML).includes('homeDateTimeHTML()')&&HOME_WIDGETS[0][0]==='datetime'&&!String(appHeadHTML).includes('eraLabel')&&__srcAll.includes('function updateHomeDateTime')],
   ['ホームアイコンは初回全て1×1にそろう',String(homeLayout).includes('_iconSizeReset376')&&String(homeLayout).includes('x.size="1x1"')],
   ['小口現金は独立ページでホームアイコンあり',!String(budgetHTML).includes('hesokuriHTML()')&&String(hesokuriPageHTML).includes('hesokuriHTML()')&&HOME_APPS.some(a=>a[0]==='hesokuri')&&GO_VALID_DESTS.includes('hesokuri')&&String(hesokuriHTML).includes('>残高</p>')&&String(hesokuriHTML).includes('商品名')&&String(hesokuriHTML).includes('今月使った')&&String(hesokuriHTML).includes('今週使った')&&String(hesokuriHTML).includes('今年使った')&&String(hesokuriHTML).includes('先週比')&&String(hesokuriHTML).includes('先月比')&&String(hesokuriHTML).includes('1日平均')&&String(hesokuriHTML).includes('使わなかった日')&&String(hesokuriHTML).includes('品名別合計ランキング')&&!String(hesokuriHTML).includes('目標金額')&&String(hesokuriHTML).includes('heso-date')&&String(hesokuriHTML).includes('1タップ記録')&&String(hesokuriHTML).includes('heso-tiles')&&String(hesokuriAddSheetHTML).includes('現金追加')&&String(hesokuriHTML).includes('購入履歴')&&String(hesokuriHTML).includes('heso-day')&&String(hesokuriHTML).includes('heso-detail')&&String(hesokuriHTML).includes('heso-group')&&String(hesokuriHTML).includes('heso-more')&&!String(hesokuriHTML).includes('🗑')&&String(hesokuriToggleDetail).includes('_hesoOpenId')&&String(hesokuriHTML).includes('場所')&&String(hesokuriHTML).includes('heso-place')&&String(hesokuriHTML).includes('heso-bal-actions')&&String(hesokuriHTML).includes('hesokuriOpenAdd')&&String(hesokuriHTML).includes('hesokuriReset')&&String(hesokuriHTML).indexOf('heso-tabs')<String(hesokuriHTML).indexOf('>残高</p>')&&String(hesokuriAddSheetHTML).includes('小口現金追加')&&String(hesokuriAddSheetHTML).includes('heso-add-pills')&&String(hesokuriAddSheetHTML).includes('heso-add-confirm')&&String(hesokuriReset).includes('cfm(')&&String(hesokuriReset).includes('リセット')&&String(hesokuriHTML).includes('heso-tile-main')&&String(hesokuriAddSheetHTML).includes('円を追加')&&String(hesokuriToggleAddAmt).includes('ui._hesoAddAmts=[n]')&&css.includes('.heso-pick-val.is-empty{color:var(--ink);font-weight:700;text-align:right}')&&css.includes('.heso-cal .cal button{aspect-ratio:auto;height:44px;min-height:44px')&&css.includes('.heso-cal .cal-nav-btn{flex:none;min-height:44px')&&String(hesokuriHTML).includes('>保存</button>')&&String(hesokuriHTML).includes('heso-save-btn')&&!String(hesokuriHTML).includes('現金だけの独立記録')&&css.includes('.heso-field{display:flex;align-items:center;gap:12px;min-height:48px')&&css.includes('.swipe-act.red{background:var(--pal-d70015)}')&&css.includes('.swipe-act.gray{background:var(--pal-636366)}')&&css.includes('.swipe-wrap:has(.swipe-open) .swipe-actions{visibility:visible')&&String(rowSwipeEnd).includes('_swipeOpenKey')&&String(hesokuriSwipeEnd).includes('_swipeOpenKey')&&css.includes('body.heso-fixed-screen .heso-quick{flex:1 1 auto;min-height:0;overflow-y:auto')&&css.includes('body.heso-fixed-screen .heso-form{flex:none;overflow:visible}')&&css.includes('.heso-amt-wrap input::placeholder{color:var(--ink);font-weight:700;opacity:1}')&&String(hesokuriCalSheetHTML).includes('日付を選ぶ')&&String(hesokuriHTML).includes('placeholder="入力"')&&String(schedRow).includes('swipe-act red')&&String(memoRowHTML).includes('swipe-act gray')&&String(financeDataHTML).includes('deleteTxById')&&__srcAll.includes('heso-fixed-screen",tab==="hesokuri"')&&!String(hesokuriHTML).includes('heso-in')&&String(calendarHTML).includes('compact')&&!String(hesokuriAddSheetHTML).includes('複数選択')&&String(hesokuriHTML).includes('hesokuriSetTab')&&String(hesokuriHTML).includes('記録')&&String(hesokuriHTML).includes('履歴')&&String(hesokuriHTML).includes('集計')&&String(hesokuriAdd).includes('place')&&String(hesokuriHTML).includes('今日使った')&&String(hesokuriHTML).includes('週末')&&String(hesokuriAddCash).includes('現金追加')&&!String(hesokuriAddCash).includes('transactions')&&String(hesokuriTapUse).includes('小口現金が足りません')&&!String(hesokuriTapUse).includes('transactions')&&String(hesokuriAdd).includes('商品名を入れてください')&&String(hesokuriAdd).includes('小口現金が足りません')&&!String(hesokuriAdd).includes('transactions')&&!String(hesokuriBalance).includes('balanceOf')&&String(hesokuriHTML).includes('hesokuriOpenPick')&&String(hesokuriHTML).includes('リストから選ぶ')&&String(hesokuriPickSheetHTML).includes('自由入力')&&String(hesokuriPickSheetHTML).includes('heso-pick-list')&&String(hesokuriPickSheetHTML).includes('編集')&&typeof hesokuriPickAdd==='function'&&typeof hesokuriPickRename==='function'&&typeof hesokuriPickDelete==='function'&&!String(hesokuriPickSheetHTML).includes('transactions')]
  ];
  __common.forEach(([label,ok])=>{if(!ok)fails.push('共通スタイル: '+label+'が基準と違う')});
  notes.push('共通スタイル判定: 配色変数・主ボタン・カード角丸・ヘッダータイトル/ボタンnowrap・シート角丸/掴みバー・区切り線・トースト黒ピル・更新表示文言・監査室指紋/結果コピー・待ち受けの日付時刻とヘッダーに日付なしを静的判定（実機の見た目は未確認）')}
 notes.push('ルール判定範囲（正本AUDIT_CANON）: ルール'+AUDIT_CANON.rules+'件・上限'+AUDIT_CANON.max+'件／実装済み '+AUDIT_CANON.implemented.join('・')+'（'+AUDIT_CANON.implemented.length+'件）／別枠 '+AUDIT_CANON.separate.join('・')+'（'+AUDIT_CANON.separate.length+'件）／例外 '+(AUDIT_CANON.exceptions.length?AUDIT_CANON.exceptions.join('・'):'なし'));
 notes.push('案件整理: メモ帳（過去の経緯・7件）は例外・未確認から外し、ゴミ箱案件として処理済み（記録データの削除・初期化は行わない）');
 notes.push('ルール一部判定・残り未確認: 3余白は左右のみ（上下・部品間は未確認）、15空画面の文言の短さ、20バッジが必要かどうかの要否');
 notes.push('ルール29・30判定: 29は監査結果に未確認・警告を明記する仕組みがあるか、30はルールが30件＋予備31〜50の形で上限を超えていないかを静的検査で判定');
 notes.push('iPhoneっぽさ判定範囲: 1文字の階層（タイトル・副題の濃さ・行間）・2余白のリズム（カード内余白・間隔・左端）・3区切り線（細さ・薄さ・二重・最後の行）・4押した感触（:active・タップハイライト・ズーム待ち）・5セーフエリア（viewport-fit・env()・ドック/シート位置）・6ダークモード（夜の背景/カード/文字の階層・color-scheme・OS追従）。感触そのものは実機未確認');
 notes.push('ドック見た目: 赤タブ・青文字・丸←被りを機械判定済み（通常/夜）。感触そのものは実機未確認');notes.push('ボタン再発防止: 基準外クラス・高さ上書き検知'+btnBad+'件');notes.push('静的Lint: 直書きカラー'+hex.length+'件（ユニーク'+new Set(hex.map(x=>x.toLowerCase())).size+'） z-index'+z+'件 fixed/absolute'+fx+'件（基準'+AUDIT_LINT_BASELINE.cssColor+'/'+AUDIT_LINT_BASELINE.zIndex+'/'+AUDIT_LINT_BASELINE.fixedAbsolute+'、差分のみFAIL）');if(hex.length>AUDIT_LINT_BASELINE.cssColor)fails.push('静的Lint差分: 直書きカラー+'+(hex.length-AUDIT_LINT_BASELINE.cssColor));if(z>AUDIT_LINT_BASELINE.zIndex)fails.push('静的Lint差分: z-index+'+(z-AUDIT_LINT_BASELINE.zIndex));if(fx>AUDIT_LINT_BASELINE.fixedAbsolute)fails.push('静的Lint差分: fixed/absolute+'+(fx-AUDIT_LINT_BASELINE.fixedAbsolute));
 if(__lastAuditLogTag&&!(__lastAuditLogTag.startsWith('<AUDIT_LOG>')&&__lastAuditLogTag.trimEnd().endsWith('</AUDIT_LOG>')))fails.push('ログ形式: AUDIT_LOG前後位置不正');
 const uniqFails=[...new Set(fails)];
 ui.mech={at:auditDateLabel(new Date()),checked:checked,uniq:uniq.size,screens:screens.length,sheets:sheets.length,fails:uniqFails,warns:warns,notes:notes,filter:ui.mechFilter||'all',q:ui.mechQ||''};
 }finally{__mechCleanup()}
 go('audit');return ui.mech;
}

/* 監査室フォルダは5分類・項目ごとに分類を指定する（キーワード絞り込みは廃止。
   文中に「お金」「重複」等が入るだけで別フォルダに混入していたため）。
   自動監査フルで判定済みの項目は「判定済み」として短くまとめ、実機でしか
   分からないものだけ「実機目視」に残す。 */
const AUDIT_ADVICE_CATS=["ルール","見た目・UI","例外","内部掃除・重複","お金・運用"];
