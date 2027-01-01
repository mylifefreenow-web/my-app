function auditAdviceItems(r){
 r=r||{};
 const a=[];const add=(cat,text)=>a.push({cat:cat,text:text});
 const __rules50=["ルール1 読む文字は16px以上。フォントはシステムフォント（-apple-system）に統一し、太さは本文400・強調600・タイトル700だけ（800/900/bold混在禁止）","ルール2 タップ領域は44×44px以上","ルール3 余白16px基準、カード角丸10〜16px","ルール4 背景は薄グレー、カードは白、区切り線は細く薄く","ルール5 青は文字・アイコンの色。大きな塗りつぶしにしない","ルール6 赤は削除・警告だけ、緑はトグルだけ","ルール7 シートは全画面・背景不透明・タイトル中央太字。出口は左上に統一（戻る系「‹ 戻る」、閉じる系「閉じる」か「✕ 閉じる」、キャンセルは「キャンセル」）。保存等の主役は右上、✕は右上のみ","ルール8 ボタンは共通クラスだけ。1画面に主役1つ","ルール9 アイコンは単色バッジ＋白記号、線の太さを揃える","ルール10 下ドック固定、コンテンツが隠れない余白","ルール11 夜モードでも同じ階層で読める（コントラスト4.5以上）","ルール12 入力欄はラベルと値、プレースホルダで説明しない","ルール13 選択は1画面1つ。戻るは左上「‹ 戻る」に統一し、文言も揃える。ドックは下固定","ルール14 削除確認は短く1行、取り消し3秒","ルール15 空画面は「何もない」と次の行動だけ","ルール16 保存・読み込み中は小さく示す、画面全体を止めない","ルール17 数字は等幅、金額は右揃え・カンマ区切り","ルール18 日付・時刻はiPhone形式に寄せる","ルール19 アニメーションは短く、意味のある動きだけ","ルール20 バッジ・通知は必要なものだけ","ルール21 設定は一覧形式、トグル右端、矢印は遷移行だけ","ルール22 記録を消さない。削除は取り消せる","ルール23 保存結果を知らせる。失敗は成功に見せない（完了1秒）","ルール24 お金は残高不足で登録しない、二重登録しない","ルール25 バックアップと復元で件数・金額が一致する","ルール26 更新しても記録が消えない","ルール27 同じ処理は入口が違っても同じ結果","ルール28 空欄・長文・引用符・絵文字でも壊れない","ルール29 確認していないことを完了と言わない。未確認と書く","ルール30 ルールを増やす前に、監査で判定できるか決める","ルール31〜50 予備（空欄）。上限50、超えたら足す前に1つ消すか統合する"];__rules50.forEach(x=>add("ルール",x));
 /* 見た目・UI: 判定済みは機械チェック111画面・静的検査で判定している分 */
 add("見た目・UI","判定済み（機械"+AUDIT_CRITERIA.counts.mechScreens+"画面）：コントラスト通常4.5／大きな文字3、タップ44px、文字16px、太さ400・600・700、フォント統一");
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
 add("見た目・UI","UI部品（未採用・未確認）：円グラフ・ドラッグ並べ替えは未採用、横スワイプは未確認。スライダーはパスワード生成の長さだけ採用（数字表示付き、例外4）");
 add("見た目・UI","ページ別UI：お金はプルダウン・テンキー・タブ、水は＋−ステッパー、メモはリスト・フォルダ・検索バー、予定はカレンダー選択・時刻ピッカー、ホームはアイコングリッド・ウィジェット・ドック、設定はトグル・折りたたみ・プルダウン");
 /* 例外: 現状と食い違う旧例外（シートに閉じるなし等）は削除し、番号を振り直した */
 add("例外","例外1 タブ切り替えは表面に維持：理由は、まりおさんがタブは維持と決めたため。プルダウン化しない");
 add("例外","例外2 ホームのピンはチップのまま：理由は、複数選べるため。プルダウンだと1つしか選べない");
 add("例外","例外3 アップデート記録の日付ジャンプはボタンのまま：理由は、日付と件数が上ですぐ見える方が分かりやすいため");
 add("例外","例外4 スライダーはパスワード生成の長さ（8〜32文字）だけ採用し、長さの数字を同時表示する。円グラフは未採用：理由は、正確な数字が大事で、ぼんやりした割合は合わないため。分類外のスライダーが増えたら静的検査FAIL");
 add("例外","例外5 横スワイプは未確認：理由は、隠れた操作で左手ボタンも残すため");
 add("例外","例外6 返済と貯金は家計簿へ反映しない：理由は、個人の目安専用と決めたため");
 add("例外","例外7 引き落とし予定はスクロール前提：理由は、1画面に無理に詰めないと決めたため");
 add("例外","例外8 お金画面の＋と◯の重なりは許容：理由は、本人が気にしていないと確認済みのため");
 add("例外","例外9 運動ヘッダーは現状維持：理由は、本人が良しとして区切ったため。再び言われたら直す");
 add("例外","例外10 ホームの広いカードは最小表示：理由は、本人が今の最小表示のままと決めたため");
 add("例外","例外11 テンキーの000は横長：理由は、日本円用で押しやすくするため");
 add("例外","例外12 大会議室の過去のアプデ履歴重複は残す：理由は、過去分は重複してもよいと確認済みのため");
 /* 内部掃除・重複: 数値は監査後の実数、なければ基準値を出す */
 if(r.ug)add("内部掃除・重複","ug番号が"+r.ug+"件あります。意味のある名前に変えてください");
 add("内部掃除・重複","!important"+(r.important?r.important+"個":"は基準"+AUDIT_CRITERIA.lint.important+"個以下")+"の残す理由：文字16px維持、夜モードの色の上書き、動きを軽減する設定など。増えたら静的検査FAIL");
 add("内部掃除・重複","インラインstyle"+(r.inline?r.inline+"か所":"は基準"+AUDIT_CRITERIA.lint.inline+"か所以下")+"の理由：進み具合の幅％・色・位置など動的な値が中心。固定分は少しずつクラスへ移す。増えたら静的検査FAIL");
 add("内部掃除・重複","静的Lint基準：直書きカラー"+AUDIT_CRITERIA.lint.cssColor+"／!important"+AUDIT_CRITERIA.lint.important+"／インラインstyle"+AUDIT_CRITERIA.lint.inline+"。増えたらFAIL、直したら基準も下げる");
 if(r.unusedFnNames&&r.unusedFnNames.length)add("内部掃除・重複","未使用関数候補："+r.unusedFnNames.join("、"));
 if(r.unusedCssNames&&r.unusedCssNames.length)add("内部掃除・重複","未使用CSS候補："+r.unusedCssNames.length+"件（外部css含む・動的生成は除外・先頭20件）"+r.unusedCssNames.slice(0,20).join("、"));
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
 ui.auditResult={name:name,version:(text.match(/APP_VERSION="(v[0-9.]+)"/)||[])[1]||"不明",size:text.length,lines:text.split("\n").length,
  ug:(text.match(/\.ug\d+\{/g)||[]).length,
  important:(text.match(/!important/g)||[]).length,
  inline:(text.match(new RegExp("style"+"=","g"))||[]).length,dupIds:dup.size,
  unusedFnNames:[...text.matchAll(/function\s+([A-Za-z_$][\w$]*)\s*\(/g)].map(m=>m[1]).filter(n=>(text.match(new RegExp('\\b'+n+'\\b','g'))||[]).length<=1),
  hash:[...text].reduce((a,c)=>(a*31+c.charCodeAt(0))>>>0,0).toString(16),unusedCssNames:(()=>{const seg=name=>{const m=text.match(new RegExp("/\\* "+name.replace(/[./]/g,"\\$&")+" \\*/\\n([\\s\\S]*?)(?=\\n/\\* (?:css|js)/|$)"));return m?m[1]:""};const styles=[...text.matchAll(new RegExp("<"+"style[^>]*>([\\s\\S]*?)</"+"style>","g"))].map(m=>m[1]).join('\n')+"\n"+seg("css/base.css")+"\n"+seg("css/screens.css");const nonCss=text.replace(/\/\* css\/[^ ]+ \*\/\n[\s\S]*?(?=\n\/\* (?:css|js)\/|$)/g,"").replace(/\/\* js\/history\.js \*\/\n[\s\S]*?(?=\n\/\* (?:css|js)\/|$)/,"");const clean=styles.replace(/\/\*[\s\S]*?\*\//g,"");const classes=new Set();for(const m of clean.matchAll(/([^{}]+)\{/g))for(const c of m[1].matchAll(/\.([A-Za-z_][\w-]*)/g))classes.add(c[1]);const used=c=>{if(new RegExp("(^|[^A-Za-z0-9_-])"+c.replace(/-/g,"\\-")+"([^A-Za-z0-9_-]|$)").test(nonCss))return true;const p=c.replace(/-?\d+$/,"");if(p!==c&&p.length>=2&&(nonCss.includes(p+"-")||nonCss.includes("'"+p+"'+")||nonCss.includes('"'+p+'"+')))return true;const dyn=[];const pd=c.replace(/\d+$/,"");if(pd!==c)dyn.push(pd);if(c.startsWith("is-"))dyn.push("is-");for(const q of dyn){for(const pat of [q+"'+",q+'"+',q+"${"]){let i=nonCss.indexOf(pat);while(i>=0){if(/class=|className/.test(nonCss.slice(Math.max(0,i-120),i)))return true;i=nonCss.indexOf(pat,i+1)}}}return false};return [...classes].filter(c=>!used(c))})(),dupIdNames:[...dup],sameWords:['お金','戻る','閉じる','保存'].map(w=>w+':'+(text.split(w).length-1)),deadButtons:(text.match(/<button[^>]*onclick=""/g)||[]).length,moneyEntrances:['transferSourceId','validateTxBalance','showDupCheck'].map(w=>w+':'+(text.split(w).length-1))};
 try{const prev=JSON.parse(localStorage.getItem(KEY+"-audit-prev")||"null");
  /* v889: 差分比較は固定文字列nameでなく版・hashで判定する。同一監査内の2回目の取得（prevが今回の1回目で上書き済み・hash一致）では、1回目に出した差分を保持し上書きしない */
  const __sameAsPrev=!!(prev&&prev.hash===ui.auditResult.hash);
  if(__sameAsPrev&&ui.auditDiff&&ui.__auditDiffHash===ui.auditResult.hash){
   /* 同一監査内の再取得：差分・履歴は1回目のまま */
  }else{
   const __prevVer=(prev&&prev.version)||"不明（旧記録）";
   ui.auditDiff=!prev?"初回監査です（比較元なし）":__sameAsPrev?("前回との差分：前回（版 "+__prevVer+"）と同じ内容のため容量差分なし（text.length "+ui.auditResult.size+"）"):("前回との差分：容量 "+(ui.auditResult.size-prev.size>=0?"+":"")+(ui.auditResult.size-prev.size)+"（text.length）、行数 "+(ui.auditResult.lines-prev.lines>=0?"+":"")+(ui.auditResult.lines-prev.lines)+"（版 "+__prevVer+"→"+ui.auditResult.version+"）");
   ui.auditVerdict=!prev?"初回監査です":__sameAsPrev?"前回と変わってないですね":"前回から変わっています";
   ui.__auditDiffHash=ui.auditResult.hash;
   localStorage.setItem(KEY+"-audit-prev",JSON.stringify(ui.auditResult));
   const hist=auditHistory();hist.unshift({at:new Date().toISOString().slice(0,16).replace("T"," "),name:ui.auditResult.name,version:ui.auditResult.version,size:ui.auditResult.size});
   try{localStorage.removeItem(STORAGE_KEYS.auditPrevSource)}catch(e){}localStorage.setItem(KEY+"-audit-history",JSON.stringify(hist.slice(0,20)));
  }}catch(e){}
 return ui.auditResult;
}
/* 静的検査: 取得した本体テキストだけを見る（本物データは触らない）。
   保証する: onclick先の関数定義があること、go()の文字指定遷移先がviewsにあること、
   静的重複IDがないこと、Lint件数が基準以下であること。
   保証しない: 動的に決まる遷移先・ID・関数名、実機の見え方、動作の正しさ。 */
/* v946 CSS整理システム: 消してよい／残すべき判定と計算値差分を監査に載せる。
   消してよい = 後方宣言に覆われて効いていない宣言（dead）と、間の宣言と競合せず
   統合できる同一セレクタ／同一本文（宣言の並び順違い含む）の組。
   残すべき = 統合すると間の宣言との順序が意味を持ち、見た目が変わり得る重複。
   計算値差分 = 整理を模擬適用した前後で、文脈・セレクタ・プロパティ（省略形は
   個別指定へ展開）ごとのカスケード勝者が一致するか照合した差分数。
   競合判定は省略形が実際にリセットする範囲だけを見る（接頭辞が同じだけでは
   競合にしない。flexはflex-wrapを、borderはborder-radiusをリセットしない）。 */
function auditCssCleanup(cssText,fullText){
 const stripC=s=>{let o='',i=0;while(i<s.length){if(s.startsWith('/*',i)){let j=s.indexOf('*/',i+2);if(j<0)j=s.length-2;o+=' '.repeat(j+2-i);i=j+2}else if(s[i]==='"'||s[i]==="'"){let q=s[i],j=i+1;while(j<s.length){if(s[j]==='\\')j+=2;else if(s[j]===q){j++;break}else j++}o+=s.slice(i,j);i=j}else{o+=s[i];i++}}return o};
 const splitTop=(s,sep)=>{const parts=[];let start=0,dp=0,db=0,q=null;for(let i=0;i<s.length;i++){const c=s[i];if(q){if(c==='\\')i++;else if(c===q)q=null;continue}if(c==='"'||c==="'")q=c;else if(c==='(')dp++;else if(c===')')dp--;else if(c==='[')db++;else if(c===']')db--;else if(c===sep&&dp===0&&db===0){parts.push(s.slice(start,i));start=i+1}}parts.push(s.slice(start));return parts};
 const findColon=s=>{let dp=0,db=0,q=null;for(let i=0;i<s.length;i++){const c=s[i];if(q){if(c==='\\')i++;else if(c===q)q=null;continue}if(c==='"'||c==="'")q=c;else if(c==='(')dp++;else if(c===')')dp--;else if(c==='[')db++;else if(c===']')db--;else if(c===':'&&dp===0&&db===0)return i}return -1};
 const normSel=s=>s.trim().replace(/\s+/g,' ').replace(/\s*([>+~])\s*/g,'$1');
 const normCtx=s=>s.trim().replace(/\s+/g,' ').replace(/\s*([():,])\s*/g,'$1');
 const rules=[];let order=0;
 const parseDecls=body=>{const decls=[];for(const seg of splitTop(stripC(body),';')){if(!seg.trim())continue;const ci=findColon(seg);if(ci<0)continue;
   const prop=seg.slice(0,ci).trim().toLowerCase();let value=seg.slice(ci+1).trim(),important=false;
   const m=value.match(/!\s*important\s*$/i);if(m){important=true;value=value.slice(0,m.index).trim()}
   decls.push({prop:prop,value:value,important:important});}return decls};
 const parseList=(text,context,inKeyframes)=>{
  const clean=stripC(text);let i=0;
  while(i<clean.length){
   while(i<clean.length&&/[\s;]/.test(clean[i]))i++;
   if(i>=clean.length)break;
   const start=i;let dp=0,db=0,q=null,found=-1,kind=null;
   for(let j=i;j<clean.length;j++){const c=clean[j];
    if(q){if(c==='\\')j++;else if(c===q)q=null;continue}
    if(c==='"'||c==="'")q=c;else if(c==='(')dp++;else if(c===')')dp--;
    else if(c==='[')db++;else if(c===']')db--;
    else if(dp===0&&db===0&&c==='{'){found=j;kind='block';break}
    else if(dp===0&&db===0&&c===';'){found=j;kind='stmt';break}}
   if(found<0)break;
   const prelude=clean.slice(start,found).trim();
   if(kind==='stmt'){i=found+1;continue}
   let depth=1;q=null;let j=found+1;
   for(;j<clean.length;j++){const c=clean[j];
    if(q){if(c==='\\')j++;else if(c===q)q=null;continue}
    if(c==='"'||c==="'")q=c;else if(c==='{')depth++;else if(c==='}'){depth--;if(depth===0)break}}
   const body=text.slice(found+1,j);
   if(prelude.startsWith('@')){
    const name=(prelude.match(/^@([\w-]+)/)||[])[1]||'';
    if(name==='media'||name==='supports'||name==='layer'||name==='container'||name==='scope')
     parseList(body,context.concat([normCtx(prelude)]),false);
    else if(name.endsWith('keyframes'))parseList(body,context.concat([normCtx(prelude)]),true);
   }else if(!inKeyframes){
    rules.push({selectors:splitTop(stripC(prelude),',').map(normSel).filter(Boolean),
     decls:parseDecls(body),context:context,order:order++});
   }
   i=j+1;
  }};
 parseList(cssText||'',[],false);
 const RESET={
  background:['background-color','background-image','background-position','background-size','background-repeat','background-origin','background-clip','background-attachment'],
  border:['border-width','border-style','border-color','border-top','border-right','border-bottom','border-left','border-top-width','border-top-style','border-top-color','border-right-width','border-right-style','border-right-color','border-bottom-width','border-bottom-style','border-bottom-color','border-left-width','border-left-style','border-left-color','border-image','border-image-source','border-image-slice','border-image-width','border-image-outset','border-image-repeat'],
  'border-top':['border-top-width','border-top-style','border-top-color'],'border-right':['border-right-width','border-right-style','border-right-color'],
  'border-bottom':['border-bottom-width','border-bottom-style','border-bottom-color'],'border-left':['border-left-width','border-left-style','border-left-color'],
  'border-width':['border-top-width','border-right-width','border-bottom-width','border-left-width'],
  'border-style':['border-top-style','border-right-style','border-bottom-style','border-left-style'],
  'border-color':['border-top-color','border-right-color','border-bottom-color','border-left-color'],
  'border-radius':['border-top-left-radius','border-top-right-radius','border-bottom-right-radius','border-bottom-left-radius'],
  font:['font-style','font-variant','font-weight','font-stretch','font-size','line-height','font-family','font-size-adjust','font-kerning','font-feature-settings','font-variation-settings','font-optical-sizing','font-language-override','font-palette','font-variant-numeric'],
  flex:['flex-grow','flex-shrink','flex-basis'],'flex-flow':['flex-direction','flex-wrap'],
  transition:['transition-property','transition-duration','transition-timing-function','transition-delay','transition-behavior'],
  animation:['animation-name','animation-duration','animation-timing-function','animation-delay','animation-iteration-count','animation-direction','animation-fill-mode','animation-play-state','animation-timeline','animation-range'],
  outline:['outline-width','outline-style','outline-color'],'list-style':['list-style-type','list-style-position','list-style-image'],
  'text-decoration':['text-decoration-line','text-decoration-style','text-decoration-color','text-decoration-thickness'],
  'grid-column':['grid-column-start','grid-column-end'],'grid-row':['grid-row-start','grid-row-end'],
  'grid-area':['grid-row-start','grid-column-start','grid-row-end','grid-column-end'],
  'grid-template':['grid-template-rows','grid-template-columns','grid-template-areas'],
  grid:['grid-template-rows','grid-template-columns','grid-template-areas','grid-auto-rows','grid-auto-columns','grid-auto-flow','grid-column-gap','grid-row-gap'],
  margin:['margin-top','margin-right','margin-bottom','margin-left'],padding:['padding-top','padding-right','padding-bottom','padding-left'],
  inset:['top','right','bottom','left'],overflow:['overflow-x','overflow-y'],gap:['row-gap','column-gap'],
  'place-items':['align-items','justify-items'],'place-content':['align-content','justify-content'],'place-self':['align-self','justify-self']};
 const LH2={};for(const sh of Object.keys(RESET))for(const l of RESET[sh])(LH2[l]=LH2[l]||[]).push(sh);
 const ALIAS={};const alias=(a,b)=>{(ALIAS[a]=ALIAS[a]||new Set()).add(b);(ALIAS[b]=ALIAS[b]||new Set()).add(a)};
 for(const pair of [['margin-block-start','margin-top'],['margin-block-end','margin-bottom'],['margin-inline-start','margin-left'],['margin-inline-end','margin-right'],
  ['padding-block-start','padding-top'],['padding-block-end','padding-bottom'],['padding-inline-start','padding-left'],['padding-inline-end','padding-right'],
  ['inset-block-start','top'],['inset-block-end','bottom'],['inset-inline-start','left'],['inset-inline-end','right'],
  ['inline-size','width'],['block-size','height'],['min-inline-size','min-width'],['min-block-size','min-height'],['max-inline-size','max-width'],['max-block-size','max-height'],
  ['-webkit-user-select','user-select'],['-webkit-appearance','appearance'],['-webkit-backdrop-filter','backdrop-filter'],
  ['overflow-block','overflow-y'],['overflow-inline','overflow-x'],
  ['scroll-padding-inline','scroll-padding-left'],['scroll-padding-inline','scroll-padding-right'],
  ['overscroll-behavior-x','overscroll-behavior'],['overscroll-behavior-y','overscroll-behavior'],
  ['white-space','text-wrap']])alias(pair[0],pair[1]);
 const expandCache=new Map();
 const expand=prop=>{if(expandCache.has(prop))return expandCache.get(prop);
  const s=new Set([prop]);for(const x of RESET[prop]||[])s.add(x);
  for(const x of Array.from(s))for(const y of ALIAS[x]||[])s.add(y);
  expandCache.set(prop,s);return s};
 const safeValue=v=>!/var\s*\(|env\s*\(|attr\s*\(|-(webkit|moz|ms|o)-|expression\s*\(/i.test(v);
 const coverOk=v=>safeValue(v)||(/var\s*\(|env\s*\(|color-mix\s*\(/.test(v)&&!/-(webkit|moz|ms|o)-/.test(v.replace(/var\s*\([^)]*\)/g,'')));
 const ctxCovers=(later,earlier)=>later.length===0||later.join('|')===earlier.join('|');
 /* 消してよい: 後方宣言に覆われて効いていない宣言 */
 const bySelProp=new Map();
 rules.forEach((r,ri)=>{for(const sel of r.selectors)for(const d of r.decls){
  const k=sel+'\n'+d.prop;if(!bySelProp.has(k))bySelProp.set(k,[]);bySelProp.get(k).push({ri:ri,rule:r,decl:d})}});
 const covers=(ri,r,d,sel,prop)=>(bySelProp.get(sel+'\n'+prop)||[]).some(c=>
  c.decl!==d&&(c.decl.important||!d.important)&&coverOk(c.decl.value)&&
  (c.ri===ri?r.decls.indexOf(c.decl)>r.decls.indexOf(d):c.ri>ri&&ctxCovers(c.rule.context,r.context)));
 const deadSet=new Set();let dead=0;const deadKinds={exact:0,shorthandCover:0,resetCover:0};
 rules.forEach((r,ri)=>{for(const d of r.decls){
  let kind=null;
  if(r.selectors.every(sel=>covers(ri,r,d,sel,d.prop)))kind='exact';
  else if(LH2[d.prop]&&r.selectors.every(sel=>LH2[d.prop].some(sh=>covers(ri,r,d,sel,sh))))kind='shorthandCover';
  else if(RESET[d.prop]&&RESET[d.prop].every(l=>r.selectors.every(sel=>covers(ri,r,d,sel,l))))kind='resetCover';
  if(kind){dead++;deadKinds[kind]++;deadSet.add(d)}}});
 /* 詳細度・重ならない判定 */
 const specificity=sel=>{let a=0,b=0,c=0,s=sel.replace(/:where\([^)]*\)/g,'');
  const funcs=Array.from(s.matchAll(/:(is|not|has|matches)\(([^)]*)\)/g));
  for(const f of funcs){const args=f[2].split(',').map(x=>specificity(x.trim()));
   args.sort((x,y)=>y[0]-x[0]||y[1]-x[1]||y[2]-x[2]);
   if(args[0]){a+=args[0][0];b+=args[0][1];c+=args[0][2]}}
  s=s.replace(/:(is|not|has|matches)\([^)]*\)/g,'');
  a+=(s.match(/#[\w-]+/g)||[]).length;b+=(s.match(/\.[\w-]+/g)||[]).length;
  b+=(s.match(/\[[^\]]*\]/g)||[]).length;c+=(s.match(/::[\w-]+/g)||[]).length;
  s=s.replace(/::[\w-]+/g,'');b+=(s.match(/:[\w-]+/g)||[]).length;
  c+=s.split(/[\s>+~]+/).filter(Boolean).filter(p=>/^[a-zA-Z][\w-]*/.test(p)).length;
  return [a,b,c]};
 const specCache=new Map();
 const spec=sel=>{if(!specCache.has(sel))specCache.set(sel,specificity(sel));return specCache.get(sel)};
 const specEq=(x,y)=>x[0]===y[0]&&x[1]===y[1]&&x[2]===y[2];
 const pseudoEl=sel=>{const m=sel.match(/::([\w-]+)/);return m?m[1]:''};
 const compounds=sel=>sel.split(/[\s>+~]+/).filter(Boolean);
 const attrEqs=sel=>{const m={};for(const x of sel.matchAll(/\[([\w-]+)(?:\s*[*^$|~]?=\s*"?([\w-]+)"?)?\]/g)){if(x[2])m[x[1]]=x[2]}return m};
 const disjoint=(s1,s2)=>{
  const c1=compounds(s1),c2=compounds(s2),r1=c1[c1.length-1]||'',r2=c2[c2.length-1]||'';
  const t1=(r1.match(/^[a-zA-Z][\w-]*/)||[])[0],t2=(r2.match(/^[a-zA-Z][\w-]*/)||[])[0];
  if(t1&&t2&&t1.toLowerCase()!==t2.toLowerCase())return true;
  const i1=(r1.match(/#([\w-]+)/)||[])[1],i2=(r2.match(/#([\w-]+)/)||[])[1];
  if(i1&&i2&&i1!==i2)return true;
  for(const pair of [[c1[0]||'',c2[0]||''],[r1,r2]]){
   const ax=attrEqs(pair[0]),ay=attrEqs(pair[1]);
   for(const k in ax)if(ay[k]&&ay[k]!==ax[k])return true}
  const nots=s=>Array.from(s.matchAll(/:not\(\.([\w-]+)\)/g)).map(m=>m[1]);
  const classes=s=>Array.from(s.replace(/:not\([^)]*\)/g,'').matchAll(/\.([\w-]+)/g)).map(m=>m[1]);
  if(nots(r1).some(c=>classes(r2).includes(c)))return true;
  if(nots(r2).some(c=>classes(r1).includes(c)))return true;
  return false};
 const normVal=v=>v.replace(/\s+/g,'').replace(/\b0(px|em|rem|%|vh|vw|ms|s|deg)\b/g,'0').toLowerCase();
 const canMove=(list,from,to,movedSelectors,decls)=>{
  const moved=decls.map(d=>({d:d,exp:expand(d.prop)}));
  for(let i=from+1;i<to;i++){const r=list[i];
   for(const d2 of r.decls){const exp2=expand(d2.prop);
    for(const mv of moved){
     if(mv.d.important!==d2.important)continue;
     let ov=false;for(const x of mv.exp)if(exp2.has(x)){ov=true;break}
     if(!ov)continue;
     if(mv.d.prop===d2.prop&&normVal(mv.d.value)===normVal(d2.value))continue;
     for(const ms of movedSelectors)for(const is2 of r.selectors){
      if(pseudoEl(ms)!==pseudoEl(is2))continue;
      if(disjoint(ms,is2))continue;
      if(specEq(spec(ms),spec(is2)))return false;
     }}}}
  return true};
 const bodyKey=r=>{
  const exps=r.decls.map(d=>expand(d.prop));
  for(let i=0;i<exps.length;i++)for(let j=i+1;j<exps.length;j++)
   for(const x of exps[i])if(exps[j].has(x))return '\u0000noncanon'+r.order;
  return r.decls.map(d=>d.prop+':'+d.value.replace(/\s+/g,' ')+(d.important?'!':'')).sort().join(';')};
 const groupStats=keyFn=>{const m=new Map();
  for(const r of rules){const k=keyFn(r);if(k===null)continue;m.set(k,(m.get(k)||0)+1)}
  let g=0,e=0;for(const v of m.values())if(v>1){g++;e+=v-1}return {groups:g,extra:e}};
 const sameStats=groupStats(r=>r.context.join('|')+'\n'+r.selectors.join(','));
 const bodyStats=groupStats(r=>r.decls.length?r.context.join('|')+'\n'+bodyKey(r):null);
 /* 整理の模擬適用: dead削除→統合可を繰り返し統合し、カスケード勝者を照合 */
 const winnerMap=list=>{const m=new Map();
  for(const r of list)for(const sel of r.selectors)for(const d of r.decls)
   for(const p of expand(d.prop)){
    const k=r.context.join('|')+'\n'+sel+'\n'+p;
    const cur=m.get(k);
    if(!cur||d.important||!cur.important)m.set(k,{value:normVal(d.value),important:d.important,prop:d.prop})}
  return m};
 const beforeWinners=winnerMap(rules);
 let sim=rules.map(r=>({selectors:r.selectors.slice(),decls:r.decls.filter(d=>!deadSet.has(d)),context:r.context,order:r.order}))
  .filter(r=>r.decls.length);
 let mergableSame=0,mergableBody=0;
 for(let iter=0;iter<500;iter++){
  let did=false;
  for(const mode of ['same','body']){
   const groups=new Map();
   sim.forEach((r,i)=>{let k;
    if(mode==='same')k=r.context.join('|')+'\n'+r.selectors.join(',');
    else{if(!r.decls.length)return;k=r.context.join('|')+'\n'+bodyKey(r)}
    if(!groups.has(k))groups.set(k,[]);groups.get(k).push(i)});
   let merged=false;
   for(const idxs of groups.values()){
    if(idxs.length<2)continue;
    for(let a=0;a<idxs.length-1&&!merged;a++){
     const rf=sim[idxs[a]],rt=sim[idxs[a+1]];
     if(mode==='body'&&rf.selectors.join(',')===rt.selectors.join(','))continue;
     if(!canMove(sim,idxs[a],idxs[a+1],rf.selectors,rf.decls))continue;
     if(mode==='same'){rt.decls=rf.decls.concat(rt.decls);mergableSame++}
     else{rt.selectors=rf.selectors.concat(rt.selectors);mergableBody++}
     sim.splice(idxs[a],1);merged=true;did=true;
    }
    if(merged)break;
   }
   if(did)break;
  }
  if(!did)break;
 }
 const afterWinners=winnerMap(sim);
 let winnerDiff=0;const diffExamples=[];
 for(const entry of beforeWinners){
  const k=entry[0],v=entry[1],w=afterWinners.get(k);
  /* 省略形の勝者は個別指定の勝者として現れるため、値の表記差は同値判定で吸収する */
  if(!w||w.important!==v.important||normVal(w.value)!==normVal(v.value)){
   winnerDiff++;if(diffExamples.length<5)diffExamples.push(k.replace(/\n/g,' ')+' '+v.prop+':'+v.value+' -> '+(w?w.prop+':'+w.value:'なし'))}}
 for(const k of afterWinners.keys())if(!beforeWinners.has(k)){winnerDiff++;if(diffExamples.length<5)diffExamples.push('追加 '+k.replace(/\n/g,' '))}
 /* v947 Gemini合流: A/C・B/D境界とDタグ5種。
    Aは後方覆いで決して勝てない宣言だけ。値・文脈・省略形の覆いが証明できないものはAにしない。
    Bは間の宣言と競合しないと証明できた統合だけ。証明できない同一セレクタ／同一本文は、
    競合が証明できればC、理由が判定できなければDタグ付きで残す。Dは自動削除せず合格にも含めない。 */
 const unknownTags={},keepTags={},bodyUnknownTags={},bodyKeepTags={};
 let unknown=0,keepClassified=0,bodyUnknown=0,bodyKeep=0;
 const tagCount=(m,t)=>{m[t]=(m[t]||0)+1};
 const classifyRemaining=(rf,from,to)=>{
  let shorthand=false,unknownValue=false,unknownShorthand=false;
  const moved=rf.decls.map(d=>({d:d,exp:expand(d.prop)}));
  for(let i=from+1;i<to;i++){const r=sim[i];
   for(const d2 of r.decls){const exp2=expand(d2.prop);
    for(const mv of moved){
     if(mv.d.important!==d2.important)continue;
     let ov=false;for(const x of mv.exp)if(exp2.has(x)){ov=true;break}
     if(!ov)continue;
     if(mv.d.prop===d2.prop&&normVal(mv.d.value)===normVal(d2.value))continue;
     let hit=false;
     for(const ms of rf.selectors)for(const is2 of r.selectors){
      if(pseudoEl(ms)!==pseudoEl(is2)||disjoint(ms,is2))continue;
      if(specEq(spec(ms),spec(is2)))hit=true}
     if(!hit)continue;
     if(mv.d.prop!==d2.prop){shorthand=true;
      if(!RESET[mv.d.prop]&&!RESET[d2.prop]&&!(ALIAS[mv.d.prop]&&ALIAS[mv.d.prop].has(d2.prop)))unknownShorthand=true}
     if(!safeValue(mv.d.value)||!safeValue(d2.value))unknownValue=true;
    }}}
  const selText=rf.selectors.join(',');
  const dynamicClass=rf.selectors.some(sel=>Array.from(sel.matchAll(/\.([A-Za-z_][\w-]*)/g)).some(m=>/^is-/.test(m[1])||/\d+$/.test(m[1])));
  const stateDependent=/:hover|:focus|:active|:checked|:disabled|:enabled|:visited|:target|\[open\]|\.(on|active|open|selected|current|disabled)\b/.test(selText);
  if(rf.context.length)return {kind:'D',tag:'文脈条件依存'};
  if(unknownShorthand)return {kind:'D',tag:'省略形展開不能'};
  if(unknownValue)return {kind:'D',tag:'値有効性不明'};
  if(dynamicClass)return {kind:'D',tag:'動的クラス由来'};
  if(stateDependent)return {kind:'D',tag:'状態依存'};
  return {kind:'C',tag:shorthand?'省略形競合':'順序競合'};
 };
 const simGroups=new Map();
 sim.forEach((r,i)=>{const k=r.context.join('|')+'\n'+r.selectors.join(',');if(!simGroups.has(k))simGroups.set(k,[]);simGroups.get(k).push(i)});
 for(const idxs of simGroups.values())for(let a=0;a<idxs.length-1;a++){
  const c=classifyRemaining(sim[idxs[a]],idxs[a],idxs[a+1]);
  if(c.kind==='D'){unknown++;tagCount(unknownTags,c.tag)}else{keepClassified++;tagCount(keepTags,c.tag)}}
 const simBodyGroups=new Map();
 sim.forEach((r,i)=>{if(!r.decls.length)return;const k=r.context.join('|')+'\n'+bodyKey(r);if(!simBodyGroups.has(k))simBodyGroups.set(k,[]);simBodyGroups.get(k).push(i)});
 for(const idxs of simBodyGroups.values())for(let a=0;a<idxs.length-1;a++){
  if(sim[idxs[a]].selectors.join(',')===sim[idxs[a+1]].selectors.join(','))continue;
  const c=classifyRemaining(sim[idxs[a]],idxs[a],idxs[a+1]);
  if(c.kind==='D'){bodyUnknown++;tagCount(bodyUnknownTags,c.tag)}else{bodyKeep++;tagCount(bodyKeepTags,c.tag)}}
 const bodyRemaining=bodyKeep+bodyUnknown;
 const blindSpots=['hover/focus/active等の操作状態','キーボード表示・safe-area・横向き','スクロール位置とstickyの重なり','長文・大量データ・空データ','文字サイズ拡大・動きを減らす設定','自動テーマ切替と実機Safari差'];
 /* v947 Lint直結・色とz階層。数える範囲を明記し、増減どちらも基準更新漏れとして出す。 */
 const hexAll=(String(cssText||'').match(/#[0-9a-fA-F]{3,8}\b/g)||[]).map(x=>x.toLowerCase());
 const normHex=h=>{h=h.toLowerCase();if(h.length===4)return '#'+h[1]+h[1]+h[2]+h[2]+h[3]+h[3];if(h.length===5)return '#'+h[1]+h[1]+h[2]+h[2]+h[3]+h[3]+h[4]+h[4];return h};
 const tokenValues=new Map(),colorUsage={背景:0,文字:0,枠:0,アクセント:0,影:0,状態色:0,その他:0},colorDefinitionRoles={背景:0,文字:0,枠:0,アクセント:0,状態色:0,その他:0};
 const usageHex=[],definitionHex=[];
 for(const r of rules)for(const d of r.decls){
  const hs=(d.value.match(/#[0-9a-fA-F]{3,8}\b/g)||[]).map(normHex);
  if(!hs.length)continue;
  if(d.prop.startsWith('--')){definitionHex.push(...hs);
   const role=/bg|surface|card|sheet|tint/.test(d.prop)?'背景':/ink|text|sub|muted|label/.test(d.prop)?'文字':/line|border|divider/.test(d.prop)?'枠':/ok|red|green|warn|error|danger|success/.test(d.prop)?'状態色':/blue|accent|link|pal-|ios-/.test(d.prop)?'アクセント':'その他';
   colorDefinitionRoles[role]+=hs.length;
   if(hs.length===1&&normHex(d.value.trim())===hs[0]){if(!tokenValues.has(hs[0]))tokenValues.set(hs[0],[]);tokenValues.get(hs[0]).push(d.prop)}
  }else{usageHex.push(...hs);
   const selText=r.selectors.join(',');
   const cat=/ok|red|green|warn|error|danger|success/.test(selText)?'状態色':/^background/.test(d.prop)?'背景':(d.prop==='color'||d.prop==='-webkit-text-fill-color')?'文字':(/border/.test(d.prop)||/^outline/.test(d.prop))?'枠':/shadow/.test(d.prop)?'影':(['fill','stroke','accent-color','caret-color'].includes(d.prop)?'アクセント':'その他');
   colorUsage[cat]+=hs.length}}
 const usageUnique=[...new Set(usageHex)];
 const tokenCandidates=usageHex.filter(h=>tokenValues.has(h)).length;
 const rgb=h=>{const x=normHex(h);return x.length>=7?[parseInt(x.slice(1,3),16),parseInt(x.slice(3,5),16),parseInt(x.slice(5,7),16)]:null};
 let nearColorPairs=0;const nearColors=new Set();
 for(let i=0;i<usageUnique.length;i++)for(let j=i+1;j<usageUnique.length;j++){
  const a=rgb(usageUnique[i]),b=rgb(usageUnique[j]);if(!a||!b)continue;
  const dist=Math.sqrt((a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2);
  if(dist>0&&dist<=24){nearColorPairs++;nearColors.add(usageUnique[i]);nearColors.add(usageUnique[j])}}
 const layerOf=(sel,pos)=>{
  if(/toast|celebrate/.test(sel))return 'toast';
  if(/dialog|popup|empty-guide|taplog/.test(sel))return 'dialog';
  if(/sheet|overlay|drawer|fullscreen|vault-edit|mm2-edit|quickadd|photoviewer|receipt-camera|mm-overlay/.test(sel))return 'sheet';
  if(/(^|[,\s>+~])\.nav\b|dock|\.fab\b/.test(sel))return 'dock';
  if(/apphead|formhead|fin-head|mm-editor-head|livebar/.test(sel))return 'header';
  if(pos==='sticky')return 'sticky';
  return 'base'};
 const zLayers={base:0,sticky:0,header:0,dock:0,sheet:0,toast:0,dialog:0};
 const stacking={rules:0,isolation:0,transform:0,opacity:0,filter:0,positionZ:0,other:0};
 let zIndex=0,fixedAbsolute=0;
 for(const r of rules){
  const declMap={};for(const d of r.decls)declMap[d.prop]=d.value.trim();
  const pos=declMap.position||'';
  let causes=0;
  if(declMap.isolation==='isolate'){stacking.isolation++;causes++}
  if(declMap.transform&&declMap.transform!=='none'){stacking.transform++;causes++}
  if(declMap.opacity!==undefined&&Number(declMap.opacity)<1){stacking.opacity++;causes++}
  if((declMap.filter&&declMap.filter!=='none')||(declMap['backdrop-filter']&&declMap['backdrop-filter']!=='none')||(declMap['-webkit-backdrop-filter']&&declMap['-webkit-backdrop-filter']!=='none')){stacking.filter++;causes++}
  if(declMap['will-change']||declMap['mix-blend-mode']||declMap.perspective||declMap['clip-path']||/paint|layout/.test(declMap.contain||'')){stacking.other++;causes++}
  if((pos==='fixed'||pos==='sticky')&&declMap['z-index']!==undefined){stacking.positionZ++;causes++}
  if(causes)stacking.rules++;
  for(const d of r.decls){
   if(d.prop==='z-index'&&/^-?\d+$/.test(d.value.trim())){zIndex++;zLayers[layerOf(r.selectors.join(','),pos)]++}
   if(d.prop==='position'&&/^(fixed|absolute)$/.test(d.value.trim()))fixedAbsolute++}}
 const full=String(fullText||'');
 const importantCount=full?full.split('!'+'important').length-1:0;
 const inlineOccurrences=[];let inlineDynamic=0,inlineStatic=0,inlineGenerated=0,inlineUnknown=0;
 if(full){const re=new RegExp('style'+'=','g');let m;
  while((m=re.exec(full))){const seg=full.slice(m.index,m.index+180);inlineOccurrences.push(seg);
   if((seg[6]==='"'||seg[6]==="'")&&(seg[7]==='"'||seg[7]==="'"))inlineGenerated++;
   else if(/["']\s*\+|\+\s*["']|\$\{/.test(seg))inlineDynamic++;
   else if((seg[6]==='"'||seg[6]==="'")&&seg.slice(7,100).includes(':'))inlineStatic++;
   else inlineUnknown++}}
 const lintActual={cssColor:hexAll.length,important:importantCount,inline:inlineOccurrences.length,zIndex:zIndex,fixedAbsolute:fixedAbsolute};
 const lintBaseline={cssColor:89,important:31,inline:29,zIndex:42,fixedAbsolute:45};
 const lintRatchet=Object.keys(lintBaseline).filter(k=>full&&lintActual[k]!==lintBaseline[k])
  .map(k=>k+' 実数'+lintActual[k]+'／記録'+lintBaseline[k]+(lintActual[k]>lintBaseline[k]?'（増加）':'（減少・基準引き下げ漏れ）'));
 const __braceText=stripC(String(cssText||'')).replace(/"([^"\\]|\\.)*"|'([^'\\]|\\.)*'/g,'');
 const syntaxDiff=Math.abs((__braceText.match(/\{/g)||[]).length-(__braceText.match(/\}/g)||[]).length);
 /* 残すべき余分は、dead削除・同一セレクタ統合・同一本文統合を模擬適用した後の実数で数える。
    同一本文統合で規則が1件消えると同一セレクタの余分も減るため、元の余分から
    同一セレクタ統合分だけ引くとC/D仕分け合計と1件ずれて誤FAILになる（v987修正）。 */
 const simExtra=[...simGroups.values()].reduce((a,idxs)=>a+Math.max(0,idxs.length-1),0);
 return {syntaxDiff:syntaxDiff,rules:rules.length,decls:rules.reduce((a,r)=>a+r.decls.length,0),
  groups:sameStats.groups,extra:sameStats.extra,bodyGroups:bodyStats.groups,bodyExtra:bodyStats.extra,
  dead:dead,mergableSame:mergableSame,mergableBody:mergableBody,
  keepExtra:simExtra,keepClassified:keepClassified,keepTags:keepTags,
  unknown:unknown,unknownTags:unknownTags,deadKinds:deadKinds,
  bodyRemaining:bodyRemaining,bodyKeep:bodyKeep,bodyKeepTags:bodyKeepTags,bodyUnknown:bodyUnknown,bodyUnknownTags:bodyUnknownTags,
  blindSpots:blindSpots,winnerDiff:winnerDiff,diffExamples:diffExamples,
  color:{total:hexAll.length,unique:new Set(hexAll).size,definition:definitionHex.length,
   definitionUnique:new Set(definitionHex).size,usage:usageHex.length,usageUnique:usageUnique.length,unclassified:hexAll.length-definitionHex.length-usageHex.length,
   usageByCategory:colorUsage,definitionRoles:colorDefinitionRoles,tokenCandidates:tokenCandidates,nearColorPairs:nearColorPairs,nearColors:nearColors.size},
  zLayers:zLayers,stacking:stacking,inline:{total:inlineOccurrences.length,dynamic:inlineDynamic,generated:inlineGenerated,static:inlineStatic,unknown:inlineUnknown},
  lintActual:lintActual,lintBaseline:lintBaseline,lintRatchet:lintRatchet};
}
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
 const aliases={"memoTab":"go()内でメモ／リストへ集約される別名"};
 const dests=new Map();
 const goPats=[/go\(\s*'([A-Za-z0-9_-]+)'\s*\)/g,/go\(\s*"([A-Za-z0-9_-]+)"\s*\)/g,/go\(\s*&#39;([A-Za-z0-9_-]+)&#39;\s*\)/g,/go\(\s*\\'([A-Za-z0-9_-]+)\\'\s*\)/g];
 for(const pat of goPats)for(const m of text.matchAll(pat))dests.set(m[1],(dests.get(m[1])||0)+1);
 const goMissing=[...dests.keys()].filter(d=>!viewKeys.includes(d)&&!aliases[d]).sort();
 if(!viewKeys.length)fails.push("go()遷移先: views定義が見つからない");
 else if(goMissing.length)fails.push("go()遷移先欠け "+goMissing.length+"件: "+goMissing.join("、"));
 /* 動的遷移先は全件分類する。分類にない形が増えたらFAIL（行き先の範囲を決めるまで合格にしない）。
    あわせてgo入口の検証リストGO_VALID_DESTSがviewsと一致するか照合する */
 const __goAllowed={prev:"戻り先は遷移履歴（検証済みの画面だけ入る）",dest:"スワイプ先はNAV_TABS内",key:"URL直行は許可リスト照合済み",t:"drawerGoの行き先",sc:"機械チェックの画面一覧",base:"シートの土台画面一覧"};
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
 const __gvExtra=__gvList.filter(k=>!viewKeys.includes(k)&&k!=="memoTab");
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
 const __dupKnown={"bf-'+ctx+'":"残高不足パネルはctxごとに1つ。2か所はPayPay分岐と通常分岐で同時に出ない","'+esc(it.id)+'":"予算項目のdata-bud-idは項目ごとに一意（id属性ではない）","mm-url-open":"メモ編集のURL開くは条件分岐と置き換えのみで同時表示なし","'+id+'":"入力シートは項目ごとにtp-＋項目IDで一意（select／textarea／inputは項目ごとに分岐し同時に出ない）、候補リストは呼び出しごとに別のID（fin-memo-list／food-name-list）で同時重複なし"};
 const __dupUnknown=[...dupDynamic,...dupExcepted.map(x=>x.split("（")[0])].filter(id=>!__dupKnown[id]);
 if(__dupUnknown.length)fails.push("重複ID 未分類 "+__dupUnknown.length+"件: "+__dupUnknown.join("、")+"（同時表示がない理由を決めて分類すること）");
 const cssText=[...text.matchAll(new RegExp("<"+"style[^>]*>([\\s\\S]*?)</"+"style>","g"))].map(m=>m[1]).join("\n")+"\n"+[...text.matchAll(/\/\* css\/[^ ]+ \*\/\n([\s\S]*?)(?=\n\/\* (?:css|js)\/|$)/g)].map(m=>m[1]).join("\n"); /* 分割後のcssファイルも数える（styleだけ見ると0件になる） */
 const lint={
  cssColor:(cssText.match(/#[0-9a-fA-F]{3,8}\b/g)||[]).length,
  important:(text.match(new RegExp("!"+"important","g"))||[]).length,
  inline:(text.match(new RegExp("style"+"=","g"))||[]).length
 };
 const lintLabels={cssColor:"直書きカラー(style内)",important:"!"+"important",inline:"インラインstyle"};
 for(const k of Object.keys(lint)){
  if(lint[k]>AUDIT_LINT_BASELINE[k])fails.push("静的Lint増加: "+lintLabels[k]+" "+lint[k]+"件（基準"+AUDIT_LINT_BASELINE[k]+"、+"+(lint[k]-AUDIT_LINT_BASELINE[k])+"）");
 }
 /* v947 Gemini判定表示: FAILと参考を分ける。
    A/B候補は通常は参考（別枠）、CSS整理を対象宣言した版では整理時FAIL。
    Dは警告として参考（別枠）に出し、自動削除せず合格にも含めない。
    Lint減少で記録基準を下げる時は、対象宣言へ承認者・理由・前後値を明示した場合だけ通す。 */
 const cssCleanup=auditCssCleanup(cssText,text);
 const references=[];
 const __scope=(typeof AUDIT_UPDATE_SCOPE!=="undefined")?AUDIT_UPDATE_SCOPE:null;
 const __cleanupMode=!!(__scope&&Array.isArray(__scope.areas)&&__scope.areas.includes("CSS整理"));
 const __abCount=cssCleanup.dead+cssCleanup.mergableSame+cssCleanup.mergableBody;
 cssCleanup.judgement={mode:__cleanupMode?"整理時":"通常",abSeverity:__cleanupMode?"FAIL":"参考（別枠）",dSeverity:"警告（参考・別枠）",lintApproval:"明示承認が必要",exclusionQuality:"理由あり・代替確認あり／見落としは未確認"};
 const __lintApproval=__scope&&__scope.lintApproval;
 const __lintApproved=!!(__lintApproval&&__lintApproval.approvedBy&&__lintApproval.reason&&__lintApproval.before&&__lintApproval.after&&Object.keys(cssCleanup.lintBaseline).every(k=>cssCleanup.lintActual[k]<=cssCleanup.lintBaseline[k]));
 const __lintOver=Object.keys(cssCleanup.lintBaseline).filter(k=>cssCleanup.lintActual[k]>cssCleanup.lintBaseline[k]);
 const __lintUnder=Object.keys(cssCleanup.lintBaseline).filter(k=>cssCleanup.lintActual[k]<cssCleanup.lintBaseline[k]);
 const __levelDetails={6:[],5:[],4:[],3:[],2:[],1:[]};
 if(cssCleanup.syntaxDiff)__levelDetails[6].push("括弧・構文不整合"+cssCleanup.syntaxDiff+"件");
 if(cssCleanup.winnerDiff)__levelDetails[6].push("計算値差分"+cssCleanup.winnerDiff+"件");
 if(cssCleanup.keepClassified+cssCleanup.unknown!==cssCleanup.keepExtra)__levelDetails[6].push("C/D仕分け合計不一致");
 if(cssCleanup.bodyKeep+cssCleanup.bodyUnknown!==cssCleanup.bodyRemaining)__levelDetails[6].push("同一本文仕分け合計不一致");
 if(Object.values(cssCleanup.zLayers).reduce((a,b)=>a+b,0)!==cssCleanup.lintActual.zIndex)__levelDetails[6].push("z階層合計不一致");
 if(cssCleanup.inline.dynamic+cssCleanup.inline.generated+cssCleanup.inline.static+cssCleanup.inline.unknown!==cssCleanup.inline.total)__levelDetails[6].push("インライン分類合計不一致");
 if(__lintUnder.length&&!__lintApproved)__levelDetails[6].push("承認なしLint基準変更（"+__lintUnder.join("・")+"）");
 __lintOver.forEach(k=>__levelDetails[5].push("Lint上限超過 "+k+" "+cssCleanup.lintActual[k]+"/"+cssCleanup.lintBaseline[k]));
 if(__cleanupMode&&__abCount)__levelDetails[5].push("整理完了ゲート A/B残存"+__abCount+"件");
 if(cssCleanup.unknown||cssCleanup.bodyUnknown)__levelDetails[4].push("D警告 同一セレクタ"+cssCleanup.unknown+"件・同一本文"+cssCleanup.bodyUnknown+"件（"+Object.entries(cssCleanup.unknownTags).map(x=>x[0]+x[1]).join("・")+"／"+Object.entries(cssCleanup.bodyUnknownTags).map(x=>x[0]+x[1]).join("・")+"）");
 if(cssCleanup.stacking.rules)__levelDetails[4].push("stacking文脈・z衝突疑い"+cssCleanup.stacking.rules+"規則");
 if(cssCleanup.inline.static)__levelDetails[3].push("静的見た目候補インライン"+cssCleanup.inline.static+"件");
 if(cssCleanup.color.tokenCandidates)__levelDetails[3].push("トークン化候補"+cssCleanup.color.tokenCandidates+"件");
 if(cssCleanup.color.nearColorPairs)__levelDetails[3].push("近い色"+cssCleanup.color.nearColors+"色"+cssCleanup.color.nearColorPairs+"組");
 if(__lintUnder.length&&__lintApproved)__levelDetails[3].push("Lint基準引き下げ候補（明示承認あり）");
 __levelDetails[2].push("84状態の見落とし"+cssCleanup.blindSpots.length+"種（"+cssCleanup.blindSpots.join("・")+"）");
 __levelDetails[2].push("未確認4層（実機表示タップ／実運用保存復元／Pages外部連携／長期環境差）");
 __levelDetails[1].push("C競合証明 同一セレクタ"+cssCleanup.keepClassified+"件・同一本文"+cssCleanup.bodyKeep+"件");
 __levelDetails[1].push("除外理由と数の記録（理由なし除外は不可）");
 __levelDetails[1].push("差分サマリー 計算値差分"+cssCleanup.winnerDiff+"件・A"+cssCleanup.dead+"件・B"+(cssCleanup.mergableSame+cssCleanup.mergableBody)+"件");
 cssCleanup.levels={counts:{6:__levelDetails[6].length,5:__levelDetails[5].length,4:__levelDetails[4].length,3:__levelDetails[3].length,2:__levelDetails[2].length,1:__levelDetails[1].length},details:__levelDetails};
 cssCleanup.levelSummary="CSS監査レベル：Lv.6:"+cssCleanup.levels.counts[6]+" / Lv.5:"+cssCleanup.levels.counts[5]+"（通常モード）｜Lv.4:"+cssCleanup.levels.counts[4]+" / Lv.3:"+cssCleanup.levels.counts[3]+"（あとで・別枠）｜Lv.2:"+cssCleanup.levels.counts[2]+" / Lv.1:"+cssCleanup.levels.counts[1]+"（参考・別枠）";
 cssCleanup.levelDetail="CSS監査レベル詳細: "+[6,5,4,3,2,1].map(lv=>"Lv."+lv+" "+(__levelDetails[lv].length?__levelDetails[lv].join("、"):"なし")).join("／");
 if(__abCount){
  const msg="CSS整理判定: A/B候補が残っている（A効いていない宣言"+cssCleanup.dead+"件・B統合可 同一セレクタ"+cssCleanup.mergableSame+"件／同一本文"+cssCleanup.mergableBody+"件）。証明できる分だけ統合すること";
  if(__cleanupMode)fails.push(msg+"（整理時FAIL）");else references.push(msg+"（通常は参考・別枠）");
 }
 if(cssCleanup.unknown||cssCleanup.bodyUnknown)
  references.push("CSS整理D警告（参考・別枠）: 同一セレクタD"+cssCleanup.unknown+"件（"+Object.entries(cssCleanup.unknownTags).map(x=>x[0]+x[1]).join("・")+"）・同一本文D"+cssCleanup.bodyUnknown+"件（"+Object.entries(cssCleanup.bodyUnknownTags).map(x=>x[0]+x[1]).join("・")+"）。自動削除せず合格にも含めない");
 if(cssCleanup.syntaxDiff)
  fails.push("CSS整理判定: 括弧・構文不整合"+cssCleanup.syntaxDiff+"件");
 if(cssCleanup.winnerDiff)
  fails.push("CSS整理判定: 整理模擬で計算値差分"+cssCleanup.winnerDiff+"件（"+cssCleanup.diffExamples.join(" / ")+"）");
 if(cssCleanup.keepClassified+cssCleanup.unknown!==cssCleanup.keepExtra)
  fails.push("CSS整理判定: C/D仕分けの合計が残すべき余分と一致しない（C"+cssCleanup.keepClassified+"＋D"+cssCleanup.unknown+"／余分"+cssCleanup.keepExtra+"）");
 if(cssCleanup.bodyKeep+cssCleanup.bodyUnknown!==cssCleanup.bodyRemaining)
  fails.push("CSS整理判定: 同一本文のB/D境界仕分け合計が残りと一致しない");
 if(Object.values(cssCleanup.zLayers).reduce((a,b)=>a+b,0)!==cssCleanup.lintActual.zIndex)
  fails.push("CSS整理判定: z階層の合計がz-index実数と一致しない");
 if(cssCleanup.inline.dynamic+cssCleanup.inline.generated+cssCleanup.inline.static+cssCleanup.inline.unknown!==cssCleanup.inline.total)
  fails.push("CSS整理判定: インラインstyle分類の合計が実数と一致しない");
 if(cssCleanup.lintRatchet.length){
  const __approval=__lintApproval;
  const __approved=__lintApproved;
  const msg="CSS整理Lintラチェット: "+cssCleanup.lintRatchet.join("、")+"。増加は戻すこと。減少で記録基準を下げる時は明示承認（承認者・理由・前後値）が必要";
  if(__approved)references.push(msg+"（明示承認あり："+__approval.approvedBy+"／"+__approval.reason+"）");
  else fails.push(msg);
 }
 /* v904 再発防止（既存ルールの範囲・3点のみ）:
    1 Lint基準の直書き検知 2 表示と実数のズレ検知 3 seed上書き監視の仕組みが残っているか。
    版判定のピン留め（AUDIT_CRITERIA.lint.*と数値の比較）は独立照合として対象外。
    履歴文（js/history.js）は過去記録のため対象外。 */
 const __segOf=name=>{const m=text.match(new RegExp("/\\* "+name.replace(/[./]/g,"\\$&")+" \\*/\\n([\\s\\S]*?)(?=\\n/\\* (?:css|js)/|$)"));return m?m[1]:""};
 const __auditSeg=__segOf("js/audit-room.js")+"\n"+__segOf("js/audit-full.js");
 const __lintHard=[/(直書きカラー上限|important上限|インラインstyle上限|Lint上限)\d/,/基準\d+\/\d+\/\d+/,/\b(z|fx)>\d+/,/(cssColor|zIndex|fixedAbsolute)>\d+/]
  .filter(re=>re.test(__auditSeg));
 if(__lintHard.length)fails.push("Lint基準の直書きが監査コードに残っている（正本AUDIT_LINT_BASELINE参照へ寄せること）: "+__lintHard.length+"種");
 const __jsRefs=(text.match(/src="js\/[^"]+"/g)||[]).length;
 const __cssRefs=(text.match(/href="css\/[^"]+"/g)||[]).length;
 const __dispJs=__auditSeg.match(/js(\d+)ファイル/);
 const __dispCss=__auditSeg.match(/css(\d+)・/);
 if(!__dispJs||Number(__dispJs[1])!==__jsRefs||!__dispCss||Number(__dispCss[1])!==__cssRefs)
  fails.push("監査室表示のファイル数が実数と違う: 表示 css"+(__dispCss?__dispCss[1]:"?")+"・js"+(__dispJs?__dispJs[1]:"?")+"ファイル／実数 css"+__cssRefs+"・js"+__jsRefs+"ファイル");
 if(!__auditSeg.includes("直書きカラー上限'+AUDIT_LINT_BASELINE.cssColor")||!__auditSeg.includes("important上限'+AUDIT_LINT_BASELINE.important")||!__auditSeg.includes("インラインstyle上限'+AUDIT_LINT_BASELINE.inline"))
  fails.push("監査室表示のLint上限が正本参照でない（表示と基準のズレ防止）");
 if(!text.includes("auditStorageGuardStart")||!text.includes("__AUDIT_STORAGE_BLOCK")||!text.includes("回帰3 監査実行で本物の保存データを書き換えない")||!text.includes("auditIdbDataHash")||!text.includes("seed上書き監視"))
  fails.push("seed上書き監視の仕組み（実ストレージ遮断・IndexedDB遮断・回帰3・終了時ハッシュ照合）が欠けている");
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
    古い記述が戻っていないこと、未採用部品（ドラッグ）が入っていないこと、
    スライダーは例外4の分類済み1件（パスワード生成の長さ・数字表示付き）だけか、
    押せないボタンがないことを判定する */
 const __cats=(text.match(/AUDIT_ADVICE_CATS=\[([^\]]*)\]/)||[])[1]||"";
 const __catList=[...__cats.matchAll(/"([^"]+)"/g)].map(m=>m[1]);
 if(JSON.stringify(__catList)!==JSON.stringify(["ルール","見た目・UI","例外","内部掃除・重複","お金・運用"]))
  fails.push("監査室フォルダの分類が5つでない: "+__catList.join("、"));
 if(!text.includes('add("ルール",'+'x)')||!text.includes("x.cat"+"===c")||!text.includes("x.cat"+"===k"))
  fails.push("監査室フォルダが項目ごとの分類指定でない（ルール本体が見えない／キーワード絞り込みに戻っている）");
 if(text.includes("auditAdvice(r).filter(x=>x."+"includes"))
  fails.push("監査室フォルダがキーワード絞り込みに戻っている");
 const __oldAdvice=["210"+"件チェック","タイトルと"+"日付の位置","シートに閉じるボタン"+"なし","116個（v10.40."+"177時点）","81か所（v10.40."+"177時点）","ボタンの高さ"+"56px維持","強い色は大事な"+"ボタンだけ","見た目統一"+"チェック","スライダーと円グラフは"+"未採用"];
 const __advSeg=text.slice(text.indexOf("function auditAdviceItems"),text.indexOf("function auditAnalyzeText"));
 const __oldHit=__oldAdvice.filter(w=>__advSeg.includes(w));
 if(__oldHit.length)fails.push("監査室フォルダに古い記述が残っている: "+__oldHit.join("、"));
 /* 例外4の判定材料を実態に合わせる（v10.40.802）: パスワード生成の長さスライダーは
    数字表示付きで採用済み。その分類済み1件だけを通し、分類外・2件目以降はFAILのまま。
    基準値（AUDIT_CRITERIA）は変えていないため指紋は不変 */
 const __rangePat='type='+'"range"';
 const __rangeIdx=[];let __ri=text.indexOf(__rangePat);
 while(__ri>=0){__rangeIdx.push(__ri);__ri=text.indexOf(__rangePat,__ri+__rangePat.length)}
 const __rangeBad=__rangeIdx.filter(i=>{const seg=text.slice(Math.max(0,i-120),i+220);
  return !(seg.includes("長さ ")&&seg.includes("文字</span>")&&seg.includes('min="8"')&&seg.includes('max="32"')&&seg.includes("ui.vaultGen.len=+this.value"))});
 if(__rangeBad.length||__rangeIdx.length>1)
  fails.push("未採用のスライダー（range入力）が入っている（例外4）: 全"+__rangeIdx.length+"件中、分類外"+__rangeBad.length+"件（分類済みはパスワード生成の長さ・数字表示付きの1件だけ）");
 if(text.includes("draggable="+'\"true\"'))fails.push("未採用のドラッグ並べ替えが入っている");
 const __dead=(text.match(new RegExp("<"+"button[^>]*on"+'click=""',"g"))||[]).length;
 if(__dead)fails.push("押せないボタン（空のonclick）が"+__dead+"件ある");
 if(text.includes("memoBack()\"' +(!curId"))fails.push("メモの戻るボタンが無効になる作りが残っている");
 const __dis=(text.match(/<button[^>]*disabled/g)||[]).length;
 if(__dis>30)fails.push("無効なボタンが"+__dis+"件ある");
 if(!text.includes("memoBack()"))fails.push("メモの戻るがない");
 if(!text.includes("ctCatViewHTML")||!text.includes("ui.ctCatOpen=null"))fails.push("連絡帳の戻るがない");
 if(!text.includes("closeNoteEditor"))fails.push("閉じられる判定がない");
 if(!text.includes("savebtn"))fails.push("保存ボタン判定がない");
 if(!text.includes("go("))fails.push("押した先判定がない");
 if(!text.includes("toggle"))fails.push("トグル判定がない");
 if(!text.includes("safe-area"))fails.push("セーフエリア判定がない");
 /* メモ帳91・92・94の静的判定: 下部タブ重なり防止の余白、編集・メニューの幅上限、
    フォルダ作成がpromptでなくシートであることを、取得テキストで判定する */
 const __cssFlat=cssText.replace(/\s+/g,"");
 const __fixedOk=__cssFlat.includes("body.memo-list-fixed{overflow:hidden")
  &&__cssFlat.includes(".mm2-scroll{flex:1;min-height:0;overflow-y:auto")
  &&__cssFlat.includes(".mm2-foot{display:flex;align-items:center;gap:10px;padding-top:8px")
  &&__cssFlat.includes(".mm2-nav{position:static;color:var(--ink)}")&&__cssFlat.includes(".mm2-nav{background:var(--surface);border:none");
 if(!__fixedOk)
  fails.push("メモ帳 下部タブ重なり判定: 一枚固定（body固定・一覧スクロール・フッター固定）の指定が欠けている");
 if(!text.includes("function mmTrashNotes()")||!text.includes("mm2-edit-foot")||!text.includes("rowSwipePointerDown")||!__cssFlat.includes(".mm-overlay{background:rgba(0,0,0,.28)"))
  fails.push("メモ帳 v812判定: ゴミ箱表示・フッター固定・シート背景・左スワイプの指定が欠けている");
 if(!__cssFlat.includes(".mm2-edit{left:0;right:0;transform:none"))
  fails.push("メモ帳 編集左ずれ判定: 中央寄せ変形が残っている");
 if(!__cssFlat.includes(".mm2-create-dock{position:relative;flex:none")||!__cssFlat.includes(".mm2-edit-menu-sheet.mm2-menu-delete{position:static;flex:none")||!text.includes("mm2-meta-sub"))
  fails.push("メモ帳 v814判定: ＋重なり・編集メニュー見切れ・プレビューの指定が欠けている");
 if(!__cssFlat.includes(".mm2-create-item{width:100%;min-height:52px;display:flex;align-items:center;justify-content:flex-start"))
  fails.push("メモ帳 v815判定: 作成メニューの左揃え指定が欠けている");
 if(!text.includes("function mmSyncEditFolderLabel(")||!text.includes("mmSyncEditFolderLabel(this.value)"))
  fails.push("メモ帳 v816判定: フォルダ移動直後の上部表示同期が欠けている");
 if(!text.includes("メモを削除（ゴミ箱へ）")||!text.includes("function mmPurgeSelected(")||!text.includes("mm2-subfolder-meta")||text.includes('if(t!=="over'+'view")ui.noteFolderId'))
  fails.push("メモ帳 v817判定: …削除・ゴミ箱一括完全削除・子フォルダ件数・概要で出る指定が欠けている");
 if(!text.includes("mm2-fixed-head")||!__cssFlat.includes(".mm2-fixed-head{flex:none")||!__cssFlat.includes(".mm2-menu-scroll{flex:1;min-height:0;overflow-y:auto")||!text.includes("function mmOpenRecent(")||!text.includes("最近使ったメモ"))
  fails.push("メモ帳 v818判定: 検索固定・入力…メニューの指定が欠けている");
 if(__cssFlat.includes("content-visibility"))
  fails.push("メモ帳 一覧不可視判定: content-visibilityが残っている（行が空白になるため禁止）");
 if(text.includes('(!ui.memoView||ui.memoView==='+'"edit")'))
  fails.push("メモ帳 一覧不可視判定: 新一覧に旧固定画面（memo-fixed-screen）が効く条件が残っている");
 if(!/\.mm2-edit\{[^}]*width:min\(520px,100%\)/.test(__cssFlat)||!__cssFlat.includes(".mm2-menu.mm-sheet{width:min(520px,100%);margin:0auto"))
  fails.push("メモ帳 編集画面・メニューの全幅判定: 幅上限520pxの指定が欠けている");
 const __memoSeg=(text.match(/\/\* js\/memo\.js \*\/\n([\s\S]*?)(?=\n\/\* (?:css|js)\/|$)/)||[])[1]||"";
 if(__memoSeg&&(__memoSeg.includes("お気に入りはまだありません")||__memoSeg.includes("ショートカットを作成")||__memoSeg.includes("mmEditPrint")||!__memoSeg.includes("hideHead")||!__memoSeg.includes("mm2-overview-menu")||!__memoSeg.includes("function mmSettingsHTML(")||!__memoSeg.includes("環境設定")||!__memoSeg.includes("データ管理")||!__memoSeg.includes("h=favs.length")||!__memoSeg.includes("all.length?mmDateGroupedHTML(all)")))
  fails.push("メモ帳 v820/v821判定: お気に入り0件コメント・すべてのメモ／お気に入り見出し件数・概要右上三本線・フッター押し出し・ショートカット/印刷の指定が残っている");
 if(!__cssFlat.includes(".mm2-edit-menu-item{width:100%;justify-content:flex-start;text-align:left}")||!text.includes("mm2-settings"))
  fails.push("メモ帳 v822判定: 専用設定ページ左揃えの指定が欠けている");
 if(!text.includes("function mmDraftFresh(")||!text.includes("mmDraftFresh(id,n)"))
  fails.push("メモ帳 v823判定: 古い下書きで原本を上書きしない指定が欠けている");
 if(!text.includes("MM_MAX_FOLDER_DEPTH=3")||!text.includes("フォルダは3階層までです。4階層目は作れません")||!text.includes("mmCrumbHTML(curId)")||!__cssFlat.includes(".mm2-row.mm2-has-color,.mm2-card.mm2-row.swipe-front.mm2-has-color{background:color-mix")||!__cssFlat.includes("overflow-wrap:anywhere"))
  fails.push("メモ帳 v824判定: 3階層制限・パンくず・検索経路・色背景の指定が欠けている");
 if(!text.includes("mm2-edit-fixed-title")||!__cssFlat.includes(".mm2-edit{top:0;")||!__cssFlat.includes(".mm2-edit-fixed-title{flex:none}"))
  fails.push("メモ帳 v825判定: 編集画面を上まで引き上げ・タイトル固定の指定が欠けている");
 if(!__cssFlat.includes("html.kb-open.mm2-edit{top:var(--vv-top,0px);height:100dvh")||!__cssFlat.includes("html.kb-openbody.memo-fixed-screen.mm-editor{position:fixed")||!text.includes("function syncVisualViewportVars(")||!text.includes("--vv-h"))
  fails.push("メモ帳 v826判定: キーボードで編集画面をキーボード上まで縮める指定が欠けている");
 if(__memoSeg&&__memoSeg.includes("vault-link mm2-more"))
  fails.push("メモ帳 v827判定: フォルダ・メモ右端の…が残っている");
 if(!text.includes('{window.visualViewport.addEventListener("resize"')||!__cssFlat.includes("html.kb-open.mm2-edit-foot,html.kb-openbody:has(.mm2-edit).nav,html.kb-openbody.memo-fixed-screen:has(.mm-editor).nav{display:none}")||!__cssFlat.includes(".mm-edit-scroll-region{flex:1;min-height:0;overflow-y:auto")||!__cssFlat.includes("html.kb-open.mm-edit-scroll-region{padding-bottom:calc(var(--kb-h,0px)+72px)")||!__cssFlat.includes("field-sizing:content")||__cssFlat.includes(".mm2-body-wrap{flex:1;min-height:180px")||!text.includes("function mmBodyGrow(")||!text.includes("mm-editor-scroll mm-edit-scroll-region")||!__cssFlat.includes("html.kb-open.mm2-edit.mm2-tools{position:fixed")||!text.includes("function mmToolbarHTML(")||!text.includes("mmToolAction")||!__cssFlat.includes(".mm-tool-row{display:flex"))
  fails.push("メモ帳 v829判定: 保存停止1行・タイトル下1スクロール・本文枠固定高なし・書式バー直上固定の指定が欠けている");
 if(!text.includes("mm2-popover-wrap")||!__cssFlat.includes(".mm2-popover-wrap{align-items:flex-start;justify-content:flex-end")||!__cssFlat.includes(".mm2-popover.mm2-color-row{flex-wrap:nowrap"))
  fails.push("メモ帳 v827判定: ポップオーバー指定が欠けている");
 if(!text.includes('const PRESET_DOCK_SLOTS=["A","B","C","D"]')||!text.includes('function presetDockTap(L)')||text.includes('ui.presetList'+'=true')||text.includes('function presetList'+'HTML')||!text.includes('配置を編集<small>Main／Record／Money／spareの配置</small>'))
  fails.push("フッター v828判定: 1タップ直接遷移・配置シート削除・左メニュー配置を編集の指定が欠けている");
 if(!text.includes("function arrangeNormalize(")||!text.includes('id:"main"')||!text.includes('id:"reserve"')||!text.includes("activePage")||!text.includes("arrangeCurrentPage(arrangeRead())"))
  fails.push("arrange-lab v830判定: ページID紐づけ・共通データ・保存反映の指定が欠けている");
 if(!text.includes("mm-tool-slot")||!text.includes("function mmToolPointerDown(")||!text.includes("function mmEnsureSelectionVisible(")||!__cssFlat.includes(".mm-tool-slot{height:56px"))
  fails.push("メモ帳 v831判定: ツールバー高さ固定・独立配置・フォーカス維持の指定が欠けている");
 if(!text.includes("mm-tool-one-row")||!text.includes("function mmToolSyncActive(")||!text.includes("function mmExec(")||!text.includes('contenteditable="true"')||text.includes('<text'+'area id='+'"mm-body"')||text.includes("mmFormat"+"Wrap")||!__cssFlat.includes(".mm-tool-slot{height:56px")||!__cssFlat.includes(".mm2-tool.is-active")||!text.includes("mm2-menu-top-label")||!__cssFlat.includes("grid-template-columns:repeat(3,minmax(0,1fr))")||!__cssFlat.includes(".mm2-popover-wrap{padding-bottom:182px")||!__cssFlat.includes("top:calc(var(--vv-top,0px)+var(--vv-h,100dvh)-62px)")||!text.includes("_layoutH"))
  fails.push("メモ帳 v832判定: 1段ツールバー・リアルタイム反映・アクティブ表示の指定が欠けている");
 if(!text.includes("function mmOcrOpen(")||!text.includes("jpn+eng")||!text.includes("preserve_interword_spaces")||!text.includes("function mmOcrDiscard(")||!text.includes("本文に追記")||!text.includes("新規メモ作成")||!text.includes("mmOcrOpen")||!text.includes("mmOcrOpen")||!__cssFlat.includes(".mm-ocr-sheet{width:min(520px"))
  fails.push("メモ帳 v833判定: OCRの入口・日本語英数字・元画像破棄・確認後反映の指定が欠けている");
 if(__memoSeg.includes("mm2-menu-"+"settings")||__memoSeg.includes("mm2-menu-delete-"+"card")||!__memoSeg.includes("mm2-detail-onepage")||!__cssFlat.includes(".mm2-detail-onepage{width:min(420px")||!__cssFlat.includes("max-height:none;overflow:hidden")||!__memoSeg.includes("function mmFavLive(")||!__memoSeg.includes("mmFavBadgeHTML(x")||!__memoSeg.includes("mmSyncFav(this.checked)")||!__cssFlat.includes(".mm2-fav-badge.is-on{color:var(--pal-d70015)}"))
  fails.push("メモ帳 v834判定: ゴミ箱の別カード分離・メモメニュー設定・詳細の分断が残っている");
 if(__memoSeg.includes("function mmNote"+"Icon")||__memoSeg.includes("mmNote"+"Icon(x)")||__memoSeg.includes("M4 6h16"))
  fails.push("メモ帳 v835判定: 一覧左の色付き4本線が残っている");
 if(__memoSeg.includes("mm2-edit-"+"folder")||!text.includes("vault-edit-head edit-head-common")||!text.includes("mm-editor-head edit-head-common")||!text.includes("edit-head-spacer")||!__cssFlat.includes(".edit-head-common{display:flex;align-items:center;flex-wrap:nowrap;gap:2px;min-width:0}")||__cssFlat.includes(".mm2-edit-"+"folder{"))
  fails.push("メモ帳 v836判定: ヘッダーにフォルダ名の見切れ表示が残る／共通ヘッダーの指定が欠けている");
 if(!text.includes("function mmNoteCheckStats(")||!text.includes("function mmDateGroupedHTML(")||!text.includes("mm2-sample-row")||!text.includes("mm2-top-icons")||!text.includes("mm2-unchecked")||!text.includes("mmDateGroupedHTML(all)")||!__cssFlat.includes(".mm2-top-icons{display:flex")||!__cssFlat.includes(".mm2-row-side.mm2-badge-fav{color:var(--pal-d70015)}"))
  fails.push("メモ帳 v837判定: すべてのメモ一覧がサンプルに揃っていない作り");
 if(!text.includes("function mmClassifyHTML(")||!text.includes("mmClassifyHTML(x)")||!text.includes("フォルダ・タグ・お気に入り")||text.includes("mm2-classify>"+"summary")||!__cssFlat.includes(".mm2-popover.mm2-classify-card{padding:4px12px12px}")||!text.includes("ui.mmEdit.folderId")||!text.includes("ui.mmEdit.tags"))
  fails.push("メモ帳 v838判定: 分類が本文下にくっついている／…メニューのカード群でない作り");
 if(typeof window!=="undefined"&&window.__arrangeLabText&&(window.__arrangeLabText.includes('id='+'"badge"')||window.__arrangeLabText.includes('render'+'Badge')||!window.__arrangeLabText.includes('id='+'"seg"')||!window.__arrangeLabText.includes('対象ページ')))
  fails.push("arrange-lab v839判定: 対象ページカード下に要約テキストが残っている作り");
 if(!__cssFlat.includes(".swipe-wrap{--swipe-w:164px;display:grid;grid-template-columns:minmax(0,1fr)")||!__cssFlat.includes(".swipe-front.swipe-open{transform:none;width:calc(100%-var(--swipe-w));margin-right:var(--swipe-w)}")||!__cssFlat.includes(".mm2-swipe{--swipe-w:84px;overflow:hidden;min-width:0}")||!text.includes("function rowSwipeApply(")||!text.includes("function rowSwipeReset(")||!text.includes("function rowSwipeCloseOthers(")||!text.includes("__swipeScrollClose")||!text.includes('data-swipe-w="84"'))
  fails.push("スワイプ v840判定: 共通スワイプ行（縮む・省略・一体化・解除で戻る）の指定が欠けている");
 if(!text.includes("mm2-overlay-open")||!text.includes("function mmToolBlocked(")||!text.includes("mmToolBlocked()")||!__cssFlat.includes(".mm2-edit.mm-overlay{left:0;right:0;transform:none;z-index:400;pointer-events:auto}")||!__cssFlat.includes(".mm2-edit.mm2-overlay-open.mm-tool-slot"))
  fails.push("メモ帳 v841判定: 詳細表示中に裏のツールボタンへタップが通る作り");
 if(!text.includes("function mmPinAccordionHTML(")||!text.includes("function mmSelectPageHTML(")||text.includes("function mmSetView"+"Mode(")||text.includes("function quickAdd"+"Layout(")||__memoSeg.includes("mm2-view-"+"icon")||__memoSeg.includes("グリ"+"ッド表示")||__memoSeg.includes("MY LIFE全体の設定")||!text.includes("選択（リスト）")||!text.includes("if(ui.mmSelect)return mmSelectPageHTML()")||__cssFlat.includes(".mm2-"+"grid")||!__cssFlat.includes(".mm2-pin-toggle{display:flex"))
  fails.push("メモ帳 v842判定: グリッドが残っている／設定整理・ピン留めアコーディオン・選ぶ統合（リスト式）の指定が欠けている");
 if(!text.includes("function mmFooterSelect(")||!text.includes("function mmAutosaveOn(")||!text.includes("function mmSyncFormOnly(")||!text.includes("function mmRequestLeaveEdit(")||!text.includes("function mmFolderExpandHTML(")||__memoSeg.includes("mm2-select-"+"icon")||!text.includes("mm2-nav-select")||!text.includes("setMmAutosave(this.checked)")||!text.includes("function saveNoteEditor(")||!text.includes("mm2-folder-children")||!text.includes('mmSectionHTML("書き溜め"')||__memoSeg.includes('mmSectionHTML("フォルダとメモ"')||!__cssFlat.includes(".mm2-nav.mm2-nav-select{flex:.75}")||!__cssFlat.includes(".mm2-folder-children{margin-left:18px")||!text.includes("function mmCopyItem(")||!text.includes("function mmPasteItem(")||!text.includes("function mmCopySelected(")||!text.includes("function mmSelectAllCopy(")||!text.includes("function mmPasteNormalize(")||!text.includes("本文を全部選択コピー"))
  fails.push("メモ帳 v843判定: 選択フッター移動・自動保存OFF・フォルダ展開・書き溜めだけ表面の指定が欠けている");
 if(text.includes('["large2","かなり'+'大きい"]')||!text.includes('全てのメモ')||__memoSeg.includes('すべて'+"のメモ")||!__cssFlat.includes(".mm2-navbutton.on{background:transparent;color:var(--pal-0062cc);font-weight:400}")||!__cssFlat.includes("height:calc(100dvh/.93)")||!__cssFlat.includes("height:calc(100dvh/.86)")||__cssFlat.includes("zoom:1."+"08"))
  fails.push("メモ帳 v844判定: かなり大きい削除・フッター固定・楕円なし色だけ・全てのメモの指定が欠けている");
 if(!__cssFlat.includes(".mm2-menu.mm2-menu-delete{position:static;box-shadow:none}")||!__cssFlat.includes(".mm-tool-slot,.mm2-edit.mm2-tools{overflow:hidden;max-width:100%")||!__cssFlat.includes(".mm2-scroll{padding-bottom:24px;scroll-padding-bottom:24px}"))
  fails.push("メモ帳 v845判定: 長押し重なり・下部タブ重なり・ツールバーはみ出しの指定が欠けている");
 if((text.match(/旧メモ帳から取り込む/g)||[]).length<2||!text.includes(".mm2-color-dot,.vault-color-dot"))
  fails.push("メモ帳 v846判定: 色見本ドット例外・旧メモ帳取り込み入口の指定が欠けている");
 if(__memoSeg&&/\bprompt\s*\(/.test(__memoSeg))
  fails.push("メモ帳 フォルダ作成等にpromptが残っている（シート入力にすること）");
 if(__memoSeg&&!(__memoSeg.includes("folderCreateSheetHTML")&&__memoSeg.includes("folder-create-name")))
  fails.push("メモ帳 フォルダ作成シート（folderCreateSheetHTML）が見つからない");
 const __fp=auditCriteriaFingerprint();
 if(__fp!==AUDIT_CRITERIA_FINGERPRINT_EXPECTED)fails.push("監査基準が想定と違う: 指紋 "+__fp+"（想定 "+AUDIT_CRITERIA_FINGERPRINT_EXPECTED+"）。基準を変えた場合は理由と前後値の明記と想定指紋の更新が必要");
 return {at:auditDateLabel(new Date()),fails:fails,warnings:warnings,references:references,undef:undef,goMissing:goMissing,goDynamic:goDynamic,viewKeys:viewKeys,onclickCount:onclickCount,callKinds:callNames.size,dupStatic:dupStatic,dupDynamic:dupDynamic,dupExcepted:dupExcepted,lint:lint,baseline:Object.assign({},AUDIT_LINT_BASELINE),cssCleanup:cssCleanup};
}
function auditStaticSummaryText(s){
 return ["onclick "+s.onclickCount+"件・呼び出し先"+s.callKinds+"種 未定義"+s.undef.length+"件",
 "go()遷移先欠け "+s.goMissing.length+"件（views "+s.viewKeys.length+"画面、動的遷移"+s.goDynamic+"件は全件分類済み・入口検証あり）",
 "重複ID 静的"+s.dupStatic.length+"件 分類済み"+(s.dupDynamic.length+s.dupExcepted.length)+"件（実DOMの重複は機械チェックで判定）",
 "静的Lint 直書きカラー"+s.lint.cssColor+"/"+s.baseline.cssColor+" !"+"important"+s.lint.important+"/"+s.baseline.important+" インラインstyle"+s.lint.inline+"/"+s.baseline.inline+"（基準は実数に合わせて引き下げ済み・増えたらFAIL・直したら基準も下げる）",
 (s.cssCleanup?"CSS整理: 規則"+s.cssCleanup.rules+"件・同一セレクタ重複"+s.cssCleanup.groups+"種（余分"+s.cssCleanup.extra+"件）・同一本文"+s.cssCleanup.bodyGroups+"種（余分"+s.cssCleanup.bodyExtra+"件）／A消してよい"+s.cssCleanup.dead+"件（同名覆い"+s.cssCleanup.deadKinds.exact+"・省略形覆い"+s.cssCleanup.deadKinds.shorthandCover+"・省略形リセット覆い"+s.cssCleanup.deadKinds.resetCover+"）・Bまとめてよい"+(s.cssCleanup.mergableSame+s.cssCleanup.mergableBody)+"件（同一セレクタ"+s.cssCleanup.mergableSame+"／同一本文"+s.cssCleanup.mergableBody+"）／C残すべき"+s.cssCleanup.keepClassified+"件（"+Object.entries(s.cssCleanup.keepTags).map(x=>x[0]+x[1]).join("・")+"）・D分からない"+s.cssCleanup.unknown+"件（Dタグ "+Object.entries(s.cssCleanup.unknownTags).map(x=>x[0]+x[1]).join("・")+"、自動削除せず合格にも含めない）／同一本文の残り"+s.cssCleanup.bodyRemaining+"件（C競合証明"+s.cssCleanup.bodyKeep+"件・D"+s.cssCleanup.bodyUnknown+"件："+Object.entries(s.cssCleanup.bodyUnknownTags).map(x=>x[0]+x[1]).join("・")+"）／計算値差分"+s.cssCleanup.winnerDiff+"件（整理模擬前後のカスケード勝者照合）／84状態の見落とし: "+s.cssCleanup.blindSpots.join("・"):"CSS整理: 未実行"),
 (s.cssCleanup?"CSS整理Lint（静的範囲）: 直書きカラー"+s.cssCleanup.lintActual.cssColor+"/"+s.cssCleanup.lintBaseline.cssColor+"（ユニーク"+s.cssCleanup.color.unique+"色、定義"+s.cssCleanup.color.definition+"・使用"+s.cssCleanup.color.usage+"・未分類"+s.cssCleanup.color.unclassified+"、使用役割 背景"+s.cssCleanup.color.usageByCategory["背景"]+"／文字"+s.cssCleanup.color.usageByCategory["文字"]+"／枠"+s.cssCleanup.color.usageByCategory["枠"]+"／アクセント"+s.cssCleanup.color.usageByCategory["アクセント"]+"／影"+s.cssCleanup.color.usageByCategory["影"]+"／状態色"+s.cssCleanup.color.usageByCategory["状態色"]+"／その他"+s.cssCleanup.color.usageByCategory["その他"]+"、定義役割 背景"+s.cssCleanup.color.definitionRoles["背景"]+"／文字"+s.cssCleanup.color.definitionRoles["文字"]+"／枠"+s.cssCleanup.color.definitionRoles["枠"]+"／アクセント"+s.cssCleanup.color.definitionRoles["アクセント"]+"／状態色"+s.cssCleanup.color.definitionRoles["状態色"]+"／その他"+s.cssCleanup.color.definitionRoles["その他"]+"、既存変数と同値の使用"+s.cssCleanup.color.tokenCandidates+"件、近い色"+s.cssCleanup.color.nearColors+"色"+s.cssCleanup.color.nearColorPairs+"組） important指定"+s.cssCleanup.lintActual.important+"/"+s.cssCleanup.lintBaseline.important+" インラインstyle"+s.cssCleanup.lintActual.inline+"/"+s.cssCleanup.lintBaseline.inline+"（動的計算"+s.cssCleanup.inline.dynamic+"・全体生成"+s.cssCleanup.inline.generated+"・静的見た目候補"+s.cssCleanup.inline.static+"・判定不能"+s.cssCleanup.inline.unknown+"） z-index"+s.cssCleanup.lintActual.zIndex+"/"+s.cssCleanup.lintBaseline.zIndex+"（base "+s.cssCleanup.zLayers.base+"・sticky "+s.cssCleanup.zLayers.sticky+"・header "+s.cssCleanup.zLayers.header+"・dock "+s.cssCleanup.zLayers.dock+"・sheet "+s.cssCleanup.zLayers.sheet+"・toast "+s.cssCleanup.zLayers.toast+"・dialog "+s.cssCleanup.zLayers.dialog+"、stacking文脈候補"+s.cssCleanup.stacking.rules+"規則：isolation "+s.cssCleanup.stacking.isolation+"・transform "+s.cssCleanup.stacking.transform+"・opacity "+s.cssCleanup.stacking.opacity+"・filter "+s.cssCleanup.stacking.filter+"・fixed/sticky+z "+s.cssCleanup.stacking.positionZ+"・その他 "+s.cssCleanup.stacking.other+"） fixed/absolute"+s.cssCleanup.lintActual.fixedAbsolute+"/"+s.cssCleanup.lintBaseline.fixedAbsolute+"（増減どちらも記録基準の更新漏れとしてFAIL）":"CSS整理Lint: 未実行"),
 (s.cssCleanup?"CSS整理判定表示: "+s.cssCleanup.judgement.mode+"／A/Bは"+s.cssCleanup.judgement.abSeverity+"・Dは"+s.cssCleanup.judgement.dSeverity+"・Lint基準変更は"+s.cssCleanup.judgement.lintApproval:"CSS整理判定表示: 未実行"),
 (s.cssCleanup&&s.cssCleanup.levelSummary?s.cssCleanup.levelSummary:"CSS監査レベル：未実行"),
 (s.cssCleanup&&s.cssCleanup.levelDetail?s.cssCleanup.levelDetail:"CSS監査レベル詳細: 未実行"),
 (s.cssCleanup?"色サマリー: 合計"+s.cssCleanup.color.total+"件・ユニーク"+s.cssCleanup.color.unique+"色・定義"+s.cssCleanup.color.definition+"・使用"+s.cssCleanup.color.usage+"・未分類"+s.cssCleanup.color.unclassified+"・トークン化候補"+s.cssCleanup.color.tokenCandidates+"件・近い色"+s.cssCleanup.color.nearColors+"色"+s.cssCleanup.color.nearColorPairs+"組／zサマリー: z-index"+s.cssCleanup.lintActual.zIndex+"件（base "+s.cssCleanup.zLayers.base+"・sticky "+s.cssCleanup.zLayers.sticky+"・header "+s.cssCleanup.zLayers.header+"・dock "+s.cssCleanup.zLayers.dock+"・sheet "+s.cssCleanup.zLayers.sheet+"・toast "+s.cssCleanup.zLayers.toast+"・dialog "+s.cssCleanup.zLayers.dialog+"）・stacking文脈候補"+s.cssCleanup.stacking.rules+"規則":"色/zサマリー: 未実行"),
 (s.cssCleanup?"除外理由の質: 内容が増えた状態は理由あり・横はみ出しだけ代替確認／時刻で変わる要素は理由あり・時刻依存として除外／84状態の見落とし"+s.cssCleanup.blindSpots.length+"種は未確認として表示し差分0件に含めない／理由なし除外は不可":"除外理由の質: 未実行"),
 (s.cssCleanup?"合格条件8点: 対象特定／分類合計とDタグ／Lint承認と色zインライン合計／84状態差分0と除外理由／見落としと実機未確認明記／構文・テスト46・合成／最後の監査フル／読み戻しとZIP報告書証拠コピーボックス。削減数は条件にせず差分ゼロと証拠完全性で判定":"合格条件8点: 未実行"),
 (s.cssCleanup?"対象外・停止条件: 買い物メモ・smoke・保存形・暗号化・画面デザイン・色トークン実置換・z値変更・インラインクラス化は対象外。差分1件以上・監査FAIL・指紋理由なき変化・読み戻し不一致・本物データ変化・基準版移動で停止。迷ったらD化。実機前は手動バックアップ必須":"対象外・停止条件: 未実行"),
 (s.cssCleanup?"3層比較・主張範囲: 静的カスケード勝者／実ブラウザ84状態計算値と矩形／最後の自動監査フル。差分0件は固定84状態と除外範囲内だけの主張。D上限は同一セレクタ138・同一本文182、期限は次回CSS整理時まで。未確認4層は実機表示タップ／実運用保存復元／Pages外部連携／長期環境差で、合格に含めない。FAIL時は基準版へ戻す":"3層比較・主張範囲: 未実行"),
 (s.references&&s.references.length?"参考（別枠）:\n"+s.references.join("\n"):"参考（別枠）: なし"),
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
 checkReal("流れ・保管庫監査",parts.flow,false);
 checkReal("現実パターン監査",parts.real200,false);
 checkReal("回帰テスト",parts.regression,true);
 checkReal("重点検査（Lv.6公開停止固定）",parts.focus,true); /* v896 */
 if(parts.startupOk===false)stop.push("起動不可: "+(parts.startupReason||"画面が表示されていない"));
 if(parts.fetchError)stop.push("起動確認不可: 本体取得失敗 "+parts.fetchError);
 if(parts.mech){
  const __tap=parts.mech.fails.filter(f=>f.includes("タップ判定")||f.includes("重なり"));if(__tap.length)stop.push("主要導線の押下不能・重なりFAIL "+__tap.length+"件: "+__tap.slice(0,5).join(" / "));if(parts.mech.fails.length)warn.push("機械チェックFAIL "+parts.mech.fails.length+"件（FAILが残る間は公開停止。参考・後回し分類でも公開可にしない）: "+parts.mech.fails.slice(0,5).join(" / ")+(parts.mech.fails.length>5?" ほか"+(parts.mech.fails.length-5)+"件":""));
 }else warn.push("機械チェック: 未実行");
 if(parts.staticCheck){
  if(parts.staticCheck.fails.length)warn.push("静的検査FAIL "+parts.staticCheck.fails.length+"件（FAILが残る間は公開停止。参考・後回し分類でも公開可にしない）: "+parts.staticCheck.fails.join(" / "));
  for(const w of (parts.staticCheck.warnings||[]))warn.push("静的検査警告: "+w);
 }else warn.push("静的検査: 未実行");
 const __cnt=(label,res,min)=>{if(res&&(res.pass+res.fail)<min)warn.push("検査件数が基準より少ない: "+label+" "+(res.pass+res.fail)+"件（基準"+min+"件）。検査を減らしていないか確認")};
 __cnt("実動作（お金）",parts.money,AUDIT_CRITERIA.counts.money);__cnt("実動作（その他）",parts.real,AUDIT_CRITERIA.counts.real);__cnt("流れ・保管庫監査",parts.flow,AUDIT_CRITERIA.counts.flow);__cnt("現実パターン監査",parts.real200,AUDIT_CRITERIA.counts.realPatterns);__cnt("重点検査",parts.focus,AUDIT_CRITERIA.counts.focus);
 if(parts.mech&&parts.mech.uniq<AUDIT_CRITERIA.counts.mechScreens)warn.push("検査件数が基準より少ない: 機械チェック "+parts.mech.uniq+"画面（基準"+AUDIT_CRITERIA.counts.mechScreens+"画面）。検査を減らしていないか確認");
 if(parts.fetchedVersion&&parts.fetchedVersion!==APP_VERSION)warn.push("取得版 "+parts.fetchedVersion+" と実行中 "+APP_VERSION+" が不一致。監査対象と公開ファイルが同じか未確認");
 const __failTotal=[parts.money,parts.real,parts.flow,parts.real200,parts.regression,parts.focus].reduce((a,r)=>a+(r&&typeof r.fail==="number"?r.fail:0),0)+(parts.mech?parts.mech.fails.length:0)+(parts.staticCheck?parts.staticCheck.fails.length:0);
 if(__failTotal>0&&!stop.length)stop.push("検査FAIL"+__failTotal+"件が残るため公開停止（参考・後回しは直す優先度の分類で、公開可の理由ではない）");
 return {at:auditDateLabel(new Date()),verdict:stop.length?"公開停止":"公開可",stopReasons:stop,warnings:warn,failTotal:__failTotal};
}

function auditLevelOf(text,gateStop){
 const t=String(text||"");
 if(gateStop||/公開停止|データ破損|お金.*FAIL|押せない|タップ判定|重なり|起動不可/.test(t))return 6;
 if(/CSS整理判定: (括弧・構文不整合|整理模擬で計算値差分|C\/D仕分け|同一本文のB\/D境界|z階層の合計|インラインstyle分類の合計)|CSS整理Lintラチェット:.*減少/.test(t))return 6;
 if(/CSS整理判定: A\/B候補.*整理時FAIL|CSS整理Lintラチェット:.*増加|静的Lint増加/.test(t))return 5;
 if(/実動作.*FAIL|画面崩れ|表示されていない|遷移先不一致|はみ出し/.test(t))return 5;
 if(/文字サイズ|主役が2つ|導線|出口|戻る|閉じる/.test(t))return 4;
 if(/コントラスト/.test(t))return 3;
 return 2;
}
function auditLevelItems(parts,gate){
 const items=[];
 const push=(text,stop,meta)=>{const lv=meta&&meta.level!=null?meta.level:auditLevelOf(text,stop);items.push(Object.assign({lv:lv,text:String(text),fix:lv>=6?"今すぐ直す":lv===5?"優先して直す":lv===4?"次に直す":lv===3?"履歴・検索で追う":"参考"},meta||{}))};
 (gate.stopReasons||[]).forEach(t=>push(t,true));
 /* v899: 夜メモ副題は修正済みのため既知束ねは廃止。再発したら通常Lv.3で出す */
 if(parts.mech)parts.mech.fails.forEach(t=>push(t,false));
 if(parts.staticCheck)parts.staticCheck.fails.forEach(t=>push(t,false));
 [parts.money,parts.real,parts.flow,parts.real200,parts.regression,parts.focus].forEach(r=>{if(r)r.results.filter(x=>!x.ok).forEach(x=>push(x.name+"："+x.reason,!!x.level&&x.level>=6,x.id?{id:x.id,level:x.level,category:x.category,files:x.files}:null))});
 return items.sort((a,b)=>b.lv-a.lv);
}
async function auditSha256(text){
 try{
  if(!(window.crypto&&crypto.subtle&&crypto.subtle.digest))return "計算不可（crypto.subtle利用不可）";
  const buf=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map(b=>b.toString(16).padStart(2,"0")).join("");
 }catch(e){return "計算不可（"+(e&&e.message?e.message:e)+"）"}
}
async function auditFetchSelf(){
 /* v927: 取得が返らないと監査が止まるため各取得に上限。css/jsは並行取得して順番は保つ */
 const res=await fetchWithTimeout(location.pathname+"?audit="+Date.now(),{cache:"no-store"},10000);
 if(!res.ok)throw new Error("本体取得失敗 "+res.status);
 let text=await res.text();
 const refs=[...text.matchAll(/(?:src|href)="((?:css|js)\/[^"?]+)(?:\?v=[^"]*)?"/g)].map(m=>m[1]);
 window.__auditCssText='';window.__auditJsText='';const __fileHashes={"index.html":auditDataHash(text)};
 const __parts=await Promise.all(refs.map(async ref=>{try{const r2=await fetchWithTimeout(ref+"?audit="+Date.now(),{cache:"no-store"},10000);if(r2.ok)return[ref,await r2.text()]}catch(e){}return[ref,null]}));
 for(const [ref,t2] of __parts){if(t2==null)continue;__fileHashes[ref]=auditDataHash(t2);text+="\n/* "+ref+" */\n"+t2;if(ref.endsWith('.css'))window.__auditCssText+=t2+'\n';else window.__auditJsText+=t2+'\n'}
 try{const r3=await fetchWithTimeout("arrange-lab.html?audit="+Date.now(),{cache:"no-store"},10000);if(r3.ok)window.__arrangeLabText=await r3.text()}catch(e){}
 try{const r4=await fetchWithTimeout("diary.html?audit="+Date.now(),{cache:"no-store"},10000);window.__diaryText=r4.ok?await r4.text():""}catch(e){window.__diaryText=""}
 if(!text.includes("MY LIFE")||!text.includes("APP_VERSION"))throw new Error("本体らしくない内容を取得");
 const m=text.match(/APP_VERSION="(v[0-9.]+)"/);
 const r=auditAnalyzeText(text,"index.html（自動取得）");
 r.fetchedVersion=m?m[1]:"不明";
 r.sourceText=text;r.fileHashes=__fileHashes;window.__auditSourceText=text;
 return r;
}
function auditStaticSummary(r){
 return ["対象："+r.name+" 取得版："+(r.fetchedVersion||"不明")+" 実行中："+APP_VERSION,
 "容量："+r.size+"（text.length） 行数："+r.lines+" ug番号："+r.ug+"件",
 "!"+"important："+r.important+"個 インラインstyle："+r.inline+"か所 重複ID（分類済み）："+r.dupIds+"件（"+((r.dupIdNames||[]).join("、")||"なし")+"）",
 "未使用関数候補："+((r.unusedFnNames||[]).join("、")||"なし"),
 "未使用CSS候補："+((r.unusedCssNames||[]).length?(r.unusedCssNames.length+"件（外部css含む・動的生成は除外・先頭20件）"+r.unusedCssNames.slice(0,20).join("、")):"なし"),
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
  if(el)el.textContent=remainMs>0?"推定残り約"+Math.ceil(remainMs/1000)+"秒（前回の実行時間からの目安）":"まもなく完了（推定を超えています・経過"+Math.floor(elapsed/1000)+"秒）";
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
 ui._auditRunning=true;ui.__auditDiffHash=null;let _prevMs=null;try{const _ev0=auditEvidenceRead().runs[0];if(_ev0&&_ev0.durationMs>0)_prevMs=_ev0.durationMs;else{const _v=Number(localStorage.getItem(KEY+"-audit-duration-prev"));if(_v>0)_prevMs=_v}}catch(e){}
 try{await auditWithTimeout(dualSaveQueue,8000,"二重保存")}catch(e){} /* v927: 二重保存が返らない場合も監査開始を止めない（開始時ハッシュ照合で守る） */ /* 監査前に積まれた二重保存を先に流し、開始時点の実状態を固定する */
 const _storageHashAtAuditStart=auditStorageHash();
 const _idbHashAtAuditStart=await auditIdbDataHash();
 if(!auditStorageGuardStart()){ui._auditRunning=false;alert("自動監査を中止しました：実ストレージを遮断できないため、本物データを守れません");return null}
 const _auditStartedAt=Date.now();
 ui._auditProgress={step:0,total:6,label:"開始しています",startedAt:_auditStartedAt,prevMs:_prevMs};render();
 auditProgressTimerStart();
 auditDialogGuardStart();
 const _prog=async(n,label)=>{ui._auditProgress={step:n,total:6,label:label,startedAt:_auditStartedAt,prevMs:_prevMs};render();auditProgressTick();await new Promise(r=>setTimeout(r,30))};
 try{
 const sections=[],summary=[];let money=null,real=null,mech=null,staticCheck=null,flow=null,real200=null,regression=null,focus=null,fetched=null,fetchError="";
 const realSummary=(label,res)=>label+" 合格"+res.pass+" FAIL"+res.fail+(res.fail?"\n"+res.results.filter(x=>!x.ok).map(x=>"FAIL "+x.name+"："+x.reason).join("\n"):"");
 await _prog(1,"実動作チェック（お金）");
 try{money=auditMoneyCheck();sections.push("[1 実動作チェック（お金）]\n"+realSummary("お金",money));summary.push("1 実動作（お金）：合格"+money.pass+" FAIL"+money.fail)}
 catch(e){const msg=e&&e.message?e.message:String(e);sections.push("[1 実動作チェック（お金）]\n失敗："+msg);summary.push("1 実動作（お金）：失敗 "+msg);money={pass:0,fail:1,results:[{name:"実行エラー",ok:false,reason:msg}]}}
 await _prog(2,"実動作チェック（その他）");
 try{real=await auditRealCheck();sections.push("[2 実動作チェック（その他）]\n"+realSummary("その他",real));summary.push("2 実動作（その他）：合格"+real.pass+" FAIL"+real.fail)}
 catch(e){const msg=e&&e.message?e.message:String(e);sections.push("[2 実動作チェック（その他）]\n失敗："+msg);summary.push("2 実動作（その他）：失敗 "+msg);real={pass:0,fail:1,results:[{name:"実行エラー",ok:false,reason:msg}]}}
 try{await auditFetchSelf()}catch(e){}
 await _prog(3,"機械チェック（全画面・シート・夜モード）");
 try{mech=await mechCheck(true);sections.push("[3 機械チェック]\n合格画面"+mech.uniq+" 操作要素"+mech.checked+" FAIL"+mech.fails.length+" 警告"+mech.warns.length+" 注記"+(mech.notes?mech.notes.length:0)+(mech.fails.length?"\nFAIL:\n"+mech.fails.join("\n"):"")+(mech.warns.length?"\n警告:\n"+mech.warns.join("\n"):"")+(mech.notes&&mech.notes.length?"\n注記:\n"+mech.notes.join("\n"):""));summary.push("3 機械チェック：FAIL"+mech.fails.length+" 警告"+mech.warns.length+" 注記"+(mech.notes?mech.notes.length:0))}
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
 await _prog(5,"流れ・保管庫監査");
 try{flow=await auditFlowCheck();sections.push("[5 流れ・保管庫監査]\n"+realSummary("流れ・保管庫",flow));summary.push("5 流れ・保管庫監査：合格"+flow.pass+" FAIL"+flow.fail)}
 catch(e){const msg=e&&e.message?e.message:String(e);sections.push("[5 流れ・保管庫監査]\n失敗："+msg);summary.push("5 流れ・保管庫監査：失敗 "+msg);flow={pass:0,fail:1,results:[{name:"実行エラー",ok:false,reason:msg}]}}
 await _prog(6,"現実パターン監査");
 try{real200=await auditReal200Check();sections.push("[6 現実パターン監査]\n内訳 "+real200.breakdown+" 合計"+(real200.pass+real200.fail)+"件\n"+realSummary("現実パターン",real200));summary.push("6 現実パターン監査：合格"+real200.pass+" FAIL"+real200.fail)}
 catch(e){const msg=e&&e.message?e.message:String(e);sections.push("[6 現実パターン監査]\n失敗："+msg);summary.push("6 現実パターン監査：失敗 "+msg);real200={pass:0,fail:1,results:[{name:"実行エラー",ok:false,reason:msg}]}}
 await _prog(6,"重点検査・回帰・仕上げ");
 try{focus=await auditFocusCheck();sections.push("[9 重点検査（Lv.6公開停止固定）]\n"+realSummary("重点検査",focus));summary.push("9 重点検査：合格"+focus.pass+" FAIL"+focus.fail)}
 catch(e){const msg=e&&e.message?e.message:String(e);sections.push("[9 重点検査（Lv.6公開停止固定）]\n失敗："+msg);summary.push("9 重点検査：失敗 "+msg);focus={pass:0,fail:1,results:[{name:"実行エラー",ok:false,reason:msg,level:6}]}}
 try{regression=auditRegressionCheck(_storageHashAtAuditStart)}
 catch(e){const msg=e&&e.message?e.message:String(e);regression={pass:0,fail:1,results:[{name:"実行エラー",ok:false,reason:msg}]}}
 const __dialogCheck=auditDialogGuardEnd(true);
 auditStorageGuardEnd(true); /* 検査区間終了。ここから先は監査結果メタだけ実ストレージへ書く */
 /* v904 seed上書き監視: 遮断解除直後に本体保存領域とIndexedDBが開始時と一致するか最終照合。
    ずれていたら回帰FAILとして公開停止側に入れる。IndexedDBが読めない環境は未確認と明記し合格に数えない */
 const __seedLocalOk=auditStorageHash()===_storageHashAtAuditStart;
 const __idbHashAtAuditEnd=await auditIdbDataHash();
 const __seedIdbReadable=_idbHashAtAuditStart!=="読取不可"&&__idbHashAtAuditEnd!=="読取不可";
 const __seedIdbOk=!__seedIdbReadable||__idbHashAtAuditEnd===_idbHashAtAuditStart;
 if(!__seedLocalOk||!__seedIdbOk){regression.results.push({name:"seed上書き監視 監査終了時の保存領域が開始時と違う",ok:false,reason:"本体 "+_storageHashAtAuditStart+" -> "+auditStorageHash()+"／IndexedDB "+_idbHashAtAuditStart+" -> "+__idbHashAtAuditEnd});regression.fail++}
 sections.push("[8 回帰テスト（データ消失）]\n"+realSummary("回帰テスト",regression));summary.push("8 回帰テスト：合格"+regression.pass+" FAIL"+regression.fail);
 const __dialogOk=!__dialogCheck||__dialogCheck.residual.length===0;
 sections.push("[7 ダイアログ残存]\n"+(__dialogOk?"監査中に止めたダイアログ"+(__dialogCheck?__dialogCheck.seen.length:0)+"件、終了後に残存なし":"FAIL "+__dialogCheck.residual.join(" / "))
  +"\nseed上書き監視：本体保存領域は開始時と"+(__seedLocalOk?"一致":"不一致（FAIL）")+"、IndexedDBは"+(__seedIdbReadable?(__seedIdbOk?"開始時と一致":"開始時と不一致（FAIL）"):"読取不可のため未確認"));
 summary.push("7 ダイアログ残存："+(__dialogOk?"なし":"FAIL"+__dialogCheck.residual.length));
 const gate=auditGateJudge({money:money,real:real,mech:mech,staticCheck:staticCheck,flow:flow,real200:real200,regression:regression,focus:focus,fetchedVersion:fetched?fetched.fetchedVersion:"",fetchError:fetchError,startupOk:startupOk,startupReason:startupOk?"":"#appに表示がない"});
 ui.auditGate=gate;const _levels=auditLevelItems({money:money,real:real,mech:mech,staticCheck:staticCheck,flow:flow,real200:real200,regression:regression,focus:focus},gate);ui.auditLevels=_levels;
 const _failTotal=(money?money.fail:0)+(real?real.fail:0)+(mech?mech.fails.length:0)+(staticCheck?staticCheck.fails.length:0)+(flow?flow.fail:0)+(real200?real200.fail:0)+(regression?regression.fail:0)+(focus?focus.fail:0);
 const _warnTotal=(mech?mech.warns.length:0)+(staticCheck?staticCheck.warnings.length:0);const _noteTotal=(mech&&mech.notes?mech.notes.length:0);
 let _prev=null;try{const _evPrev=auditEvidenceRead().runs[0];if(_evPrev&&typeof _evPrev.fail==="number")_prev={fail:_evPrev.fail,at:_evPrev.at,version:_evPrev.version};else _prev=JSON.parse(localStorage.getItem(KEY+"-audit-summary-prev")||"null")}catch(e){}
 ui.auditSummary={at:auditDateLabel(new Date()),version:APP_VERSION,verdict:gate.verdict,fail:_failTotal,warn:_warnTotal,note:_noteTotal,prevFail:(_prev&&typeof _prev.fail==="number")?_prev.fail:null,diff:(_prev&&typeof _prev.fail==="number")?_failTotal-_prev.fail:null,chars:0,lines:summary.map(t=>({kind:(/FAIL[1-9]|失敗/.test(t)?"fail":(/警告[1-9]/.test(t)?"warn":"pass")),text:t})).concat(gate.warnings.map(t=>({kind:"warn",text:t})))};
 try{localStorage.setItem(KEY+"-audit-summary-prev",JSON.stringify({fail:_failTotal,at:ui.auditSummary.at,version:APP_VERSION}))}catch(e){}
 try{localStorage.setItem(KEY+"-audit-duration-prev",String(Math.max(1,Date.now()-_auditStartedAt)))}catch(e){}
 auditProgressTimerStop();
 ui._auditProgress=null;
 ui._auditRunning=false;
 const __fpNow=auditCriteriaFingerprint();let __fpPrev=null;try{const _evFp=auditEvidenceRead().runs[0];__fpPrev=(_evFp&&_evFp.fingerprint&&_evFp.fingerprint!=="不明")?_evFp.fingerprint:localStorage.getItem(KEY+"-audit-criteria-fingerprint")}catch(e){}
 const __fpChanged=__fpPrev&&__fpPrev!==__fpNow;
 try{localStorage.setItem(KEY+"-audit-criteria-fingerprint",__fpNow)}catch(e){}
 /* v896: 監査終了後の別処理で KEY-audit-state へ記録（監査中は書かない。回帰3対象は本体KEYのみで監査メタは対象外） */
 let _auditState=null;
 try{
  const _stateItems=[];
  [["money",money],["real",real],["flow",flow],["real200",real200],["regression",regression],["focus",focus]].forEach(([src,res])=>{
   if(res)res.results.forEach(x=>_stateItems.push({id:x.id||(src+":"+x.name),ok:x.ok,level:x.level!=null?x.level:(src==="focus"||src==="regression"?6:undefined),category:x.category||src,files:x.files||[]}))});
  _levels.filter(x=>x.id).forEach(x=>{if(!_stateItems.some(y=>y.id===x.id))_stateItems.push({id:x.id,ok:false,level:x.lv,category:x.category,files:x.files,known:x.known,handling:x.handling,value:x.value,screens:x.screens})});
  (mech?mech.fails:[])
   .forEach(t=>_stateItems.push({id:"mech:"+auditDataHash(t),ok:false,level:auditLevelOf(t,false),category:"機械チェック",files:[]}));
  _auditState=auditStateRecord({version:APP_VERSION,at:new Date().toISOString(),mode:"full",fingerprint:auditCriteriaFingerprint(),
   fileHashes:fetched?fetched.fileHashes:null,counts:{executed:_stateItems.length,resting:0,pass:_stateItems.filter(x=>x.ok).length,fail:_stateItems.filter(x=>!x.ok).length},items:_stateItems});
  const _cb=_auditState.crossBoundary||{notices:[],inside:[],companion:[],common:[],outside:[],targetAreas:[],targetFiles:[],status:""};
  sections.push("[10 監査状態（KEY-audit-state）]\n実行"+_stateItems.length+"件／お休み0件"
   +"\n前回から変わったファイル："+(_auditState.changedFiles.length?_auditState.changedFiles.join("、"):"なし（初回記録または差分なし）")
   +"\n越境差分（要確認通知・公開停止ではない）：対象="+( _cb.targetAreas.length?_cb.targetAreas.join("・"):"宣言なし")+(_cb.targetFiles.length?"（"+_cb.targetFiles.join("、")+"）":"")
   +"／対象内="+(_cb.inside.length?_cb.inside.join("、"):"なし")
   +"／版上げ随伴="+(_cb.companion.length?_cb.companion.join("、"):"なし")
   +"／共通経由の玉突き候補="+(_cb.common.length?_cb.common.join("、"):"なし")
   +"／対象外="+(_cb.outside.length?_cb.outside.join("、"):"なし")
   +"／判定="+_cb.status
   +(_cb.notices.length?"\n"+_cb.notices.join("\n"):"")
   +"\n棚卸し・黄信号・赤信号："+(_auditState.notices.length?"\n"+_auditState.notices.join("\n"):"なし")
   +"\nサンプル1件："+JSON.stringify(_auditState.sample));
  sections[sections.length-1]+="\n証拠保存：監査室「監査証拠」へ直近10件を1か所に保存（正本は監査証拠キー、旧キーは互換ミラー。全文は直近3回まで）";
  summary.push("10 監査状態：記録済み"+(_auditState.notices.length?" 通知"+_auditState.notices.length+"件":"")+(_cb.notices.length?" 越境要確認"+_cb.notices.length+"件":""));
 }catch(e){sections.push("[10 監査状態（KEY-audit-state）]\n記録失敗："+(e&&e.message?e.message:e))}
 const head=["自動監査結果",
  "検査日時："+auditDateLabel(new Date()),
  "バージョン（実行中）："+APP_VERSION,
  "取得版："+(fetched?(fetched.fetchedVersion||"不明"):"取得失敗"),
  "行数："+(fetched?fetched.lines:"不明")+" 容量："+(byteSize!=null?byteSize+"バイト":(fetched?fetched.size+"文字（バイト数未計算）":"不明")),
  "SHA256："+sha,
  "監査基準指紋："+__fpNow+"（想定 "+AUDIT_CRITERIA_FINGERPRINT_EXPECTED+"）"+(__fpChanged?" ※基準が変わった（前回 "+__fpPrev+" → 今回 "+__fpNow+"）。理由と前後値の明記が必要":""),
  "監査基準：コントラスト"+AUDIT_CRITERIA.contrastText+"/"+AUDIT_CRITERIA.contrastLarge+"・タップ"+AUDIT_CRITERIA.tapMin+"px・文字"+AUDIT_CRITERIA.fontMin+"px・カード間隔"+AUDIT_CRITERIA.cardGapMin+"〜"+AUDIT_CRITERIA.cardGapMax+"px・Lint直書き"+AUDIT_CRITERIA.lint.cssColor+"/important"+AUDIT_CRITERIA.lint.important+"/inline"+AUDIT_CRITERIA.lint.inline+"・件数基準 お金"+AUDIT_CRITERIA.counts.money+"/その他"+AUDIT_CRITERIA.counts.real+"/機械"+AUDIT_CRITERIA.counts.mechScreens+"画面/流れ・保管庫"+AUDIT_CRITERIA.counts.flow+"/現実"+AUDIT_CRITERIA.counts.realPatterns+"/重点"+AUDIT_CRITERIA.counts.focus,
  "通常モード判定（Lv.6〜5＋実動作・指紋）："+(_levels.filter(x=>x.lv>=5).length+(money?money.fail:0)+(real?real.fail:0)+(__fpNow!==AUDIT_CRITERIA_FINGERPRINT_EXPECTED?1:0))+"件／別枠（Lv.3〜1）："+_levels.filter(x=>x.lv<=3).length+"件／フル監査（Lv.1〜6全部）は週1か大きめの更新時\n今すぐ（止まる・壊れる）Lv.6/Lv.5："+_levels.filter(x=>x.lv>=5).length+"件／参考（空画面メモ・計測ズレ・OK）Lv.2/Lv.1："+_levels.filter(x=>x.lv<=3).length+"件（あとで（UI・導線・見た目）Lv.4/Lv.3："+_levels.filter(x=>x.lv===4||x.lv===3).length+"件）\n"+_levels.slice(0,20).map(x=>"[Lv."+x.lv+"] "+x.text+"（"+x.fix+"）").join("\n")+(_levels.length?"\n":"")+"5分類集計：ルール "+(mech?mech.fails.filter(x=>/ルール/.test(x)).length:0)+"件／見た目・UI "+(mech?mech.fails.filter(x=>!/ルール/.test(x)).length:0)+"件／例外 "+AUDIT_CANON.exceptions.length+"件／内部掃除・重複 "+(fetched&&fetched.warns?fetched.warns.length:0)+"件／お金・運用 "+(money?money.fail:0)+"件",
  "公開前ゲート："+gate.verdict+(gate.stopReasons.length?"（停止理由: "+gate.stopReasons.join(" / ")+"）":""),
  "ゲート警告："+(gate.warnings.length?gate.warnings.length+"件\n"+gate.warnings.join("\n"):"なし"),
  "全文文字数：__LEN__"].join("\n");
 const __base=head+"\n\n"+sections.join("\n\n");let __len=__base.length;while(true){const __t=__base.replace("__LEN__",String(__len));if(__t.length===__len){__lastAuditText=__t;break}__len=__t.length}
 if(ui.auditSummary)ui.auditSummary.chars=__lastAuditText.length;
 try{localStorage.setItem(KEY+"-audit-last-text",__lastAuditText)}catch(e){}
 /* v929: 監査証拠の一元管理（遮断解除後の別処理。失敗しても結果全文と旧キーは残る） */
 let _evSaved=null;
 try{const _cb2=(_auditState&&_auditState.crossBoundary)||{};
  _evSaved=auditEvidenceRecord({at:auditDateLabel(new Date()),atIso:new Date().toISOString(),version:APP_VERSION,
   fetchedVersion:fetched?(fetched.fetchedVersion||"不明"):"取得失敗",fingerprint:__fpNow,sha:sha,
   lines:fetched?fetched.lines:null,bytes:byteSize,gate:gate.verdict,stopReasons:gate.stopReasons,warnings:gate.warnings,
   fail:_failTotal,warn:_warnTotal,note:_noteTotal,durationMs:Math.max(1,Date.now()-_auditStartedAt),
   counts:(()=>{const grp=list=>{const g=new Map();list.forEach(t=>{const str=String(t);const rm=str.match(/ルール\d+[^「：:]*/);const key=rm?rm[0].trim():(str.split(/[：:]/)[0].trim().slice(0,60)||"項目不明");if(!g.has(key))g.set(key,{key:key,count:0,example:str});g.get(key).count++});const arr=[...g.values()];const out=arr.slice(0,20).map(x=>x.key+"："+x.count+"件／例 項目：期待・実際＝"+x.example.slice(0,200));if(arr.length>20)out.push("他"+(arr.length-20)+"ルール・項目は詳細上限のため未表示・FAIL件数には含む");return out};const fd=res=>res&&res.results?grp(res.results.filter(x=>!x.ok).map(x=>String(x.name||"項目不明")+"：期待・実際＝"+String(x.reason||"理由なし"))):[];return{money:money?{pass:money.pass,fail:money.fail,failDetails:fd(money)}:null,real:real?{pass:real.pass,fail:real.fail,failDetails:fd(real)}:null,
    mech:mech?{screens:mech.uniq,checked:mech.checked,fail:mech.fails.length,warn:mech.warns.length,failDetails:grp(mech.fails)}:null,
    static:staticCheck?{fail:staticCheck.fails.length,warn:staticCheck.warnings.length,failDetails:grp(staticCheck.fails)}:null,
    flow:flow?{pass:flow.pass,fail:flow.fail,failDetails:fd(flow)}:null,real200:real200?{pass:real200.pass,fail:real200.fail,failDetails:fd(real200)}:null,
    focus:focus?{pass:focus.pass,fail:focus.fail,failDetails:fd(focus)}:null,regression:regression?{pass:regression.pass,fail:regression.fail,failDetails:fd(regression)}:null}})(),
   seedLocal:__seedLocalOk,seedIdb:__seedIdbReadable?__seedIdbOk:null,
   crossStatus:_cb2.status||"不明",crossNotices:(_cb2.notices||[]).length,
   changedFiles:_auditState?_auditState.changedFiles:[],
   unverified:[].concat(__seedIdbReadable?[]:["IndexedDBのseed上書き監視（読取不可）"],fetchError?["本体取得（"+fetchError+"）"]:[],["実機の見た目・タップ感","保存→再読み込み→復元（実機）","暗号化・実機残存・ブラウザ10種・クラウド中身の実機分"]),
   textChars:__lastAuditText.length,textHash:auditDataHash(__lastAuditText),text:__lastAuditText});
 }catch(e){_evSaved={ok:false}}
 if(ui.auditSummary)ui.auditSummary.evidenceSaved=_evSaved;
 let copied=false;try{await auditWithTimeout(navigator.clipboard.writeText(__lastAuditText),3000,"結果コピー");copied=true}catch(e){} /* v927: コピーが返らず仕上げで止まる防止 */
 alert("自動監査結果\n公開前ゲート："+gate.verdict+(gate.stopReasons.length?"\n停止理由: "+gate.stopReasons.join("\n"):"")+"\n"+summary.join("\n")+"\n全文"+__lastAuditText.length+"文字は"+(copied?"コピー済みです":"監査室の「結果コピー」でコピーできます"));
 go('audit');
 if(ui._newVer){ui._updateNoticeAfterAudit=false;maybeAutoUpdate()}
 return gate;
 }finally{try{auditStorageGuardEnd(true)}catch(e){}if(ui._auditRunning){auditProgressTimerStop();ui._auditProgress=null;ui._auditRunning=false;try{auditDialogGuardEnd(true)}catch(e){}}}
}

function auditHistory(){
 try{return JSON.parse(localStorage.getItem(KEY+"-audit-history")||"[]")}catch(e){return[]}
}

function kaigishitsuHTML(){
 const tags=["アイコン追加","レイアウト調整","不具合報告","使い勝手改善"];
 const notes=UPDATE_HISTORY.slice(0,3).map(u=>'<div class="card"><b>'+esc(u[1])+'</b> <small>'+esc(u[0])+'</small><p class="report-body">'+esc(u[2])+'</p></div>').join("");
 return appHeadHTML({title:"会議室"})
  +'<div class="card"><h3>Gemini会議室へ投稿</h3><button type="button" class="btn full mb-10b" onclick="window.open(diaryURL(),&#39;_blank&#39;)">過去の投稿を見る（大会議室）</button>'
  +'<div class="row-wrap-gap">'
  +tags.map(t=>'<button type="button" class="chip'+(ui.kTag===t?" on":"")+'" aria-pressed="'+(ui.kTag===t)+'" onclick="ui.kTag='+jsArg(t)+';render()">'+(ui.kTag===t?"✓ ":"")+t+'</button>').join("")+'</div>'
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
  if(!o.data||backupHash(o.data)!==o.summary.hash)throw new Error("控えの照合番号が中身と合いません");
  if(!stashGuarded(STORAGE_KEYS.beforeUpdate,bj))throw new Error(window.__LAST_STASH_REASON||"控えを保存できませんでした");data.lastAutoBackupAt=new Date().toISOString();save(); /* v896: 空データで更新前の控えを潰さない */
  ui._updateForceArmed=0;
 }catch(e){
  /* v928: 控えが作れないだけで更新できないまま閉じ込めない。理由を出し、手動の2回目だけ控えなしで更新できる。
     自動更新（btnなし）は警告を繰り返さず静かに見送る（次回確認で再試行） */
  const __reason=String((e&&e.message)||e||"控えを確認できませんでした");
  const __armed=btn&&ui._updateForceArmed&&Date.now()-ui._updateForceArmed<120000;
  if(!__armed){
   ui._updateReloading=false;
   if(btn){btn.disabled=false;ui._updateForceArmed=Date.now();btn.textContent="控えなしで更新する";alert("更新前の控えを作れませんでした。理由："+__reason+"\n更新自体は記録を消しません。先に手動バックアップを取るのがおすすめです。もう一度ボタンを押すと、控えを作らずに更新します。")}
   return;
  }
  ui._updateForceArmed=0;
  try{logAppError("更新","更新前の控えなしで更新しました。理由："+__reason)}catch(_){}
 }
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
