function numPadHTML(id,opts){
 opts=opts||{};
 const open=ui.numPad===id;
 let h='<div class="numpad"><button type="button" class="chip'+(open?" on":"")+' chip-blue2" onclick="toggleNumPad(\''+id+'\')">'+(opts.label||"数字")+(opts.tenkey?"":"をボタンで入力")+(open?"（閉じる）":"")+"</button>";
 if(open){
  const keys=opts.tenkey?["7","8","9","back","4","5","6","C","1","2","3","%","0","00","000"]:["back","C","%","÷","7","8","9","×","4","5","6","−","1","2","3","+","+/-","0",".","="];
  h+='<div class="numpadkeys">'+keys.map(k=>
   '<button type="button" class="numpadkey'+(k==="000"?" tenkey-wide":"")+(k==="back"||k==="C"||k==="%"?" fn":(["÷","×","−","+","="].includes(k)?" op":""))+'" aria-label="数字ボタン '+k+'" onclick="numPadKey(\''+id+"','"+k+"',"+(opts.decimal?"true":"false")+","+(opts.money?"true":"false")+')">'
   +(k==="back"?"⌫":k==="C"?"AC":k)+"</button>").join("")+"</div>";
 }
 return h+"</div>";
}
function toggleNumPad(id){ui.numPad=ui.numPad===id?"":id;render()}
function numPadApply(cur,key,decimal,money){
 let v=String(cur??"").replace(/,/g,"");
 if(key==="C")return "";
 if(key==="back")return v.slice(0,-1);
 if(key==="."&&(!decimal||v.includes(".")))return v;
 if((key==="00"||key==="000")&&!money)return v;
 if((key==="00"||key==="000")&&(!v||v==="0"))return v;
 if(money&&(v+key).replace(/\D/g,"").length>9)return fmtAmt(v);
 if(v==="0"&&key!==".")v="";
 v+=key;
 if(money)return fmtAmt(v);
 return v;
}
function numPadKey(id,key,decimal,money){
 const el=$(id);if(!el)return;
 ui.calc=ui.calc||{};const c=ui.calc[id]=ui.calc[id]||{};
 const cur=parseFloat(String(el.value||"").replace(/,/g,""))||0;
 const calc=(a,op,b)=>op==="+"?a+b:op==="−"?a-b:op==="×"?a*b:op==="÷"?(b?a/b:0):b;
 if(["+","−","×","÷"].includes(key)){c.acc=c.op?calc(c.acc||0,c.op,cur):cur;c.op=key;c.wait=true}
 else if(key==="="){if(c.op){let r=calc(c.acc||0,c.op,cur);r=Math.round(r*100)/100;el.value=money?fmtAmt(String(Math.round(r))):String(r);c.acc=r;c.op="";c.wait=true}}
 else if(key==="%"){let r=cur/100;el.value=money?fmtAmt(String(Math.round(r))):String(r)}
 else if(key==="+/-"){el.value=String(-cur)}
 else if(key==="C"){c.acc=0;c.op="";c.wait=false;el.value=""}
 else{if(c.wait){el.value="";c.wait=false}el.value=numPadApply(el.value,key,true,money)}
 if((el.getAttribute("oninput")||"").includes("formatWeightInput"))formatWeightInput(el);
 try{el.dispatchEvent(new Event("input",{bubbles:true}))}catch(e){}
}
/* v10.4.1: 削除確認に対象そのもの（名前・金額・日付）を出すための表示名 */
function txDeleteLabel(t){
 if(!t)return "お金の記録";
 const when=isValidDateString(t.date)?dateLabel(t.date):"";
 if(t.type==="transfer")
  return "振替 "+accName(t.accountId)+" → "+accName(t.toAccountId)+" "+yen(t.amount||0)+(when?"（"+when+"）":"");
 const cat=byId(t.type==="income"?data.incomeCats:data.expenseCats,t.categoryId);
 const name=(cat?cat.name:"その他")+(t.split?"（家賃・管理費）":"");
 return name+" "+yen(t.amount||0)+(when?"（"+when+"）":"")+(t.memo?"／"+t.memo:"");
}
function mealDeleteLabel(m){
 if(!m)return "食事の記録";
 const meta=(typeof MEAL_META!=="undefined"&&MEAL_META[m.type])?MEAL_META[m.type].name:m.type;
 const items=(m.items||[]).map(i=>i.name).filter(Boolean).join("・");
 const kcal=(typeof mealKcalOf==="function")?mealKcalOf(m):0;
 return (isValidDateString(m.date)?dateLabel(m.date)+" ":"")+meta+(items?"："+items:"")+(kcal?"（"+num(kcal)+"kcal）":"");
}
function exDeleteLabel(e){
 if(!e)return "運動の記録";
 const t=byId(data.exTypes,e.typeId);
 const detail=e.kind==="strength"?strengthLabel(e.loadKg,e.reps,e.sets):exMinutesLabel(e.minutes);
 return (isValidDateString(e.date)?dateLabel(e.date)+" ":"")+(t?t.name:"運動")+" "+detail+(e.kcal?"（"+num(e.kcal)+"kcal）":"");
}
function memoTrashLabel(kind,item){
 if(!item)return "記録";
 if(kind==="folder")return "フォルダ「"+(item.name||"")+"」";
 if(kind==="note")return (item.kind==="list"?"リスト":"メモ")+"「"+(item.title||"無題のメモ")+"」";
 if(kind==="todo")return "Todo「"+(item.text||"")+"」";
 if(kind==="contact")return "連絡先「"+(item.name||"")+"」";
 return "「"+(item.title||item.name||item.text||"記録")+"」";
}
/* v10.28.202: 確認ダイアログ。通常は標準のダイアログを使う。ダイアログが出ない環境
   （Googleドライブ／「ファイル」アプリのプレビューなど。すぐ「キャンセル」扱いで戻る）では、
   アプリ内の確認ボックスに切り替える。画面は描き直さないので、編集中の内容は消えない。
   OKを押すと、その操作をもう一度実行し、同じ確認は通す（8秒間だけ有効）。 */
const __cfmOK={};
let __modalsBlocked=false;
/* 監査中は確認ダイアログ・トーストを画面に出さない。監査が実際の登録経路を通るため、
   残高不足や同一口座振替の alert が実機画面に残ってしまう問題への対策。
   止めたダイアログは __auditDialogSeen に記録だけする。 */
let __auditSuppressDialogs=0;
const __auditDialogSeen=[];
function cfmApproved(msg){const a=__cfmOK[msg];return a&&Date.now()-a.t<8000?a:null}
function cfmClear(){for(const k in __cfmOK)delete __cfmOK[k]}
function cfmOverlay(msg,buttons){
 if(__auditSuppressDialogs>0){__auditDialogSeen.push("cfmOverlay:"+String(msg));return}
 const old=document.getElementById("cfm-overlay");if(old)old.remove();
 const ov=document.createElement("div");ov.id="cfm-overlay";
 ov.style.cssText="position:fixed;left:0;top:0;right:0;bottom:0;z-index:2147483646;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;padding:20px";
 const box=document.createElement("div");box.setAttribute("role","alertdialog");box.setAttribute("aria-modal","true");
 box.style.cssText="width:100%;max-width:360px;background:var(--surface,#fff);color:var(--ink,#222);border-radius:18px;padding:20px;box-shadow:0 12px 40px rgba(0,0,0,.35);font-size:16px;line-height:1.6";
 const p=document.createElement("div");p.style.cssText="white-space:pre-wrap;word-break:break-word;margin-bottom:16px;font-weight:700";p.textContent=msg;box.appendChild(p);
 const row=document.createElement("div");row.style.cssText="display:flex;gap:10px";
 const close=()=>{ov.remove()};
 buttons.forEach(b=>{
  const el=document.createElement("button");el.type="button";el.textContent=b.label;
  el.style.cssText="flex:1;min-height:48px;border-radius:14px;border:0;font-size:16px;font-weight:700;cursor:pointer;"+(b.primary?"background:var(--pal-d70015);color:#fff":"background:#eef3e4;color:#263146");
  el.onclick=()=>{close();try{b.cb()}catch(e){try{logAppError("確認","確認後の処理に失敗："+((e&&e.message)||e))}catch(_){}}};
  row.appendChild(el);
 });
 box.appendChild(row);ov.appendChild(box);
 ov.addEventListener("click",ev=>{if(ev.target===ov){close();cfmClear()}});
 document.body.appendChild(ov);
 const first=row.lastChild;if(first&&first.focus)first.focus();
}
/* 標準のダイアログを試す。true=OK／false=キャンセル／null=ダイアログが出ない環境 */
function cfmNative(msg){
 /* 監査中は画面に出さず、監査側が差し替えた window.confirm の返事をそのまま使う。
    差し替えていない監査ではガードの控え（常にOK）が返るため、実機ダイアログは出ない。
    キャンセルを試す監査は window.confirm を差し替えて false を返せる。 */
 if(__auditSuppressDialogs>0){try{return !!window.confirm(msg)}catch(e){return false}}
 if(__modalsBlocked)return null;
 const t0=Date.now();let r=false;
 try{r=window.confirm(msg)}catch(e){r=false}
 if(r)return true;
 if(Date.now()-t0>=40)return false;
 __modalsBlocked=true;return null;
}
/* OKのあと、元の操作をやり直す。終わったら承認を消す（2段階の確認で次の確認が出ているときだけ残す） */
function cfmRun(retry){
 if(!retry)return;
 const fin=()=>{if(!document.getElementById("cfm-overlay"))cfmClear()};
 let r;try{r=retry()}catch(e){cfmClear();throw e}
 if(r&&typeof r.then==="function")r.then(fin,fin);else fin();
}
/* OK／キャンセルで、元の操作を続けるか決める。pending のときは false を返し、OK後に retry を実行する */
function cfm(msg,retry){
 const __a=cfmApproved(msg);if(__a)return __a.v;
 const n=cfmNative(msg);
 if(n!==null)return n;
 cfmOverlay(msg,[{label:"キャンセル",cb:cfmClear},{label:"OK",primary:true,cb:()=>{__cfmOK[msg]={v:true,t:Date.now()};cfmRun(retry)}}]);
 return false;
}
/* 2択（OK／キャンセルの両方が操作になる）。true／false／null（返事待ち。OK後に retry を実行） */
function cfmChoice(msg,okLabel,cancelLabel,retry){
 const a=cfmApproved(msg);if(a)return a.v;
 const n=cfmNative(msg);
 if(n!==null)return n;
 cfmOverlay(msg,[{label:cancelLabel,cb:()=>{__cfmOK[msg]={v:false,t:Date.now()};cfmRun(retry)}},{label:okLabel,primary:true,cb:()=>{__cfmOK[msg]={v:true,t:Date.now()};cfmRun(retry)}}]);
 return null;
}
/* 聞くだけ。OKのときだけ onOk を実行する（操作のやり直しはしない） */

/* 削除確認：対象名だけを短く出す */
function confirmDelete(label,detail,recoverable,retry){
 return cfm("「"+label+"」を削除しますか？",retry);
}

/* ---------- かんたん入力 ---------- */

/* v10.11.3: かんたん入力の長い文は、文や節の切れ目で改行して段落の間隔も空ける。
   金額・割合・日付などの数字のまとまりは途中で切れないよう nowrap にする。 */
function readableNumberHTML(text){
 return esc(text).replace(/(約?\d{4}年\d{1,2}月(?:\d{1,2}日)?|約?\d{1,2}月\d{1,2}日|約?\d+年\d+(?:ヶ月|か月)|約?\d+時間\d+分|約?\d{1,2}:\d{2}|約?\d[\d,]*(?:\.\d+)?(?:円|％|%|kcal|kg|g|ml|杯|回|件|分|時間|日|月|年|ヶ月|か月|セット)?(?:[〜～-]\d[\d,]*(?:\.\d+)?(?:円|％|%|kcal|kg|g|ml|杯|回|件|分|時間|日|月|年|ヶ月|か月|セット)?)?)/g,
  '<span class="nowrap">$1</span>');
}
function splitLongClause(part){
 const paren=part.match(/^（([\s\S]*)）([、。！？]?)$/);
 if(paren&&paren[1].length>22){
  const inner=(paren[1].match(/[^、。！？]+[、。！？]?/g)||[paren[1]])
   .flatMap(x=>splitLongClause(x));
  inner[0]="（"+inner[0];
  inner[inner.length-1]+="）"+paren[2];
  return inner;
 }
 const out=[];let rest=part;
 while(rest.length>22&&!rest.startsWith("（")){
  let cut=-1;
  for(const w of ["から","まで","より","なら","けど","ので","ため","は","が","を","に","へ","と","で","て"]){
   let at=rest.indexOf(w);
   while(at>=0){
    const end=at+w.length;
    if(end>=10&&end<=20&&end>cut)cut=end;
    at=rest.indexOf(w,at+1);
   }
  }
  if(cut<0)break;
  out.push(rest.slice(0,cut));rest=rest.slice(cut);
 }
 if(rest)out.push(rest);
 return out;
}
function readableChunks(text){
 const raw=String(text||"").trim();
 if(!raw)return[];
 if(raw.length<=24)return[raw];
 const tokens=[];
 for(const part of (raw.match(/（[^）]*）[、。！？]?|[^、。！？＝：（）]+[、。！？＝：]?/g)||[raw])){
  if(/^[、。！？]$/.test(part)&&tokens.length)tokens[tokens.length-1]+=part;
  else tokens.push(...splitLongClause(part));
 }
 const chunks=[];let cur="";
 for(const part of tokens){
  if(cur&&!/^(で|に|を|は|が|へ|と|から|まで|より|なら|けど|ので|ため)/.test(part)&&((cur.length>=10&&cur.length+part.length>20)||(cur.length>=8&&part.length>=14&&cur.length+part.length>22))){chunks.push(cur);cur=part}
  else cur+=part;
  if(/[。！？]$/.test(cur)&&cur.length>=10){chunks.push(cur);cur=""}
 }
 if(cur)chunks.push(cur);
 return chunks.length?chunks:[raw];
}
function readableLineHTML(line){
 return String(line||"").split(/\n+/).map(part=>readableChunks(part).map(readableNumberHTML).join("<br>")).join("<br>");
}
/* v10.11.5: 長い説明・案内全体で使う読みやすさの共通処理。
   文ごとに分け、1〜2文ずつのまとまりにして、薄い色分けと段落の間隔を付ける。 */
function readableSentences(text){
 const out=[];
 for(const para of String(text||"").split(/\n+/)){
  const t=para.trim();if(!t)continue;
  const parts=t.match(/[^。！？]+[。！？]+[」』）)]*|[^。！？]+$/g)||[t];
  for(const part of parts){const sentence=part.trim();if(sentence)out.push(sentence)}
 }
 return out;
}
function readableGroups(text){
 const groups=[];let cur=[],len=0;
 const flush=()=>{if(cur.length){groups.push(cur);cur=[];len=0}};
 for(const sentence of readableSentences(text)){
  const startsNew=/^(例[：:]|⚠️|ただし|なお、|大事な注意)/.test(sentence);
  if(cur.length&&(startsNew||len>=58||(cur.length>=2&&len>=34)||len+sentence.length>96))flush();
  cur.push(sentence);len+=sentence.length;
  if(len>=72)flush();
 }
 flush();
 return groups;
}
function readableGroupInner(group){
 return group.map(sentence=>'<p>'+readableLineHTML(sentence)+'</p>').join("");
}
function readableHTML(text,className){
 const raw=String(text||"").trim();if(!raw)return "";
 const groups=readableGroups(raw);
 const grouped=groups.length>1||raw.length>80;
 return '<div class="readable-groups '+(className||"")+(grouped?"":" single")+'">'
  +groups.map((group,i)=>'<div class="read-group'+(i%2?" alt":"")+'">'
   +readableGroupInner(group)+'</div>').join("")+'</div>';
}
function noticeBubbleHTML(lines){
 const clean=(lines||[]).filter(l=>String(l||"").trim());
 const total=clean.join("").length;
 let inner;
 if(total>70||clean.length>2){
  inner=clean.length>1
   ?clean.map((line,i)=>'<div class="read-group quickinput-group'+(i%2?" alt":"")+'">'
     +readableGroupInner(readableSentences(line))+'</div>').join("")
   :readableHTML(clean[0],"quickinput-readable");
 }else{
  inner=clean.map(l=>'<p class="bold-bottom">'+readableLineHTML(l)+"</p>").join("");
 }
 return '<div class="mt-12">'
 +'<div class="notice-bubble warm-box">'
 +inner+"</div></div>";
}
/* ---------- v4.4.0: かんたん入力例文チップ（時間帯と今日の記録状況で入れ替え） ---------- */

function quickInputHTML(){
 return appHeadHTML({title:"かんたん入力",sub:"短い言葉で記録"})+quickInputCardHTML();
}
function quickInputCardHTML(){
 if(ui.draft)return '<div class="card quickinput-full">'+draftHTML()+'</div>';
 if(ui.wiz)return '<div class="card quickinput-full">'+wizHTML()+'</div>';
 let h='<div class="card"><p class="title-18">なにを記録しますか？'+helpBtn("quickinput")+'</p>'
  +helpBox("quickinput");
 h+='<label class="field u-mt8" ><span>短い言葉で入力してください</span>'
  +'<span class="row-gap8"><input type="text" id="nl-text" class="grow-bold" placeholder="例：電気代 口座 5000" onkeydown="if(event.key===\'Enter\')parseNatural()">'
  +'<button type="button" class="btn primary btn-side" onclick="parseNatural()">送る</button></span></label>'
  +'<label>カテゴリ<select onchange="if(this.value)startWizard(this.value)"><option value="">選択してください</option>'+WIZ_CATS.map(c=>'<option value="'+c[0]+'">'+c[1]+"</option>").join("")+"</select></label>"
  +'<button type="button" class="btn full u-mt8" onclick="quickInputExample(\'水 1杯\');parseNatural()">水 1杯</button>'
  +'<p class="muted margin-small">上の言葉を押すか、短い言葉を書いて「送る」を押してください。例：コンビニ タバコ 600／明日 10時 予定／散歩 20分</p>'
  +'<button class="btn full mt-6" onclick="startWizard()">質問に答えて入力する</button>';
 if(ui.draft)h+=draftHTML();
 return h+"</div>";
}
function quickInputExample(text){const el=$("nl-text");if(el){el.value=text;el.focus()}}

/* ---------- ことばで入力（かんたん入力） ---------- */
function foodsMentioned(text){
 const aliases={
  "茹でたラーメン":["ラーメン"],
  "食パン6枚切り1枚":["食パン6枚切り","6枚切り","食パン"],
  "食パン8枚切り1枚":["食パン8枚切り","8枚切り"],
  "むね肉100g":["鶏むね肉","鶏胸肉","むね肉","胸肉"],
  "ハム1枚":["ハム"]
 };
 const matched=[];
 for(const food of data.foods.filter(f=>!f.archived)){
  const terms=[food.name,...(aliases[food.name]||[])].filter(term=>term&&text.includes(term));
  if(terms.length)matched.push({food,term:terms.sort((a,b)=>b.length-a.length)[0]});
 }
 return matched
  .filter(item=>!matched.some(other=>other!==item&&other.term.length>item.term.length&&other.term.includes(item.term)))
  .map(item=>item.food);
}
function parseNatural(){
 const text=($("nl-text")?.value||"").trim();
 if(!text){alert("ことばを入力してください");return}
 const tokens=text.split(/[\s　、,]+/).filter(Boolean);
 const cats=tokens.map(t=>wizCatFromText(t));
 if(tokens.length>=2&&cats.every(Boolean)){
  ui.wizQueue=cats.slice(1);startWizard(cats[0]);return;
 }
 if(text==="作業所B"){ui.draft={kind:"sagyoshoChoice",lines:["「作業所B」は、どっちを記録する？"],data:{}};render();window.scrollTo(0,0);return}
 const wizCat=wizCatFromText(text);
 if(wizCat){ui.wizQueue=[];startWizard(wizCat);return}
 ui.draft=interpret(text);
 if(!ui.draft){alert("すみません、うまく読み取れませんでした。例：電気代 口座 5000／コンビニ タバコ 600／明日 10時 予定／散歩 20分／メモ 牛乳を買う");return}
 render();window.scrollTo(0,0);
}
/* ---------- v4.0.0: かんたん入力気軽入力（家計簿の読み取り・確認・学習） ---------- */

/* ---------- v5.1.0: かんたん入力のキーワード辞書（追加・編集・削除） ---------- */

/* ユーザーのキーワードを最優先で照合（長い言葉から） */

/* 金額の読み取り：「5000」「5,000円」「5千円」「8万」「八百五十」「はっぴゃくごじゅう円」。
   時刻・日付・分・kg・kcalなどの数字は金額にしない。 */
function amountFromText(t){
 let m=t.match(/(\d[\d,]*(?:\.\d+)?)\s*(万円|千円|百円|円|万|千)/);
 if(m){const mult=/万/.test(m[2])?10000:/千/.test(m[2])?1000:/百/.test(m[2])?100:1;
  return{amount:Math.round(Number(m[1].replace(/,/g,""))*mult),matched:m[0],hasYen:/円/.test(m[2])};}
 m=t.match(/([一二三四五六七八九十百千万]+)\s*(円)?/);
 if(m&&!/^[日月年時分回歳]/.test(t.slice(m.index+m[0].length))){
  const v=parseNumberJP(m[1]);if(v>0)return{amount:v,matched:m[0],hasYen:!!m[2]}}
 m=t.match(/((?:はっぴゃく|さんびゃく|ろっぴゃく|はっせん|さんぜん|いち|に|さん|よん|し|ご|ろく|なな|しち|はち|きゅう|く|じゅう|ひゃく|びゃく|ぴゃく|せん|ぜん|まん)+)\s*円/);
 if(m){const v=parseNumberJP(m[1]);if(v>0)return{amount:v,matched:m[0],hasYen:true}}
 const re=/(\d[\d,]*)/g;let mm;
 while((mm=re.exec(t))){
  const after=t.slice(mm.index+mm[0].length);
  if(/^\s*(時|分|月|日|年|kg|キロ|kcal|カロリー|セット|回|歳|%)/.test(after))continue;
  if(mm.index>0&&/[\d-]/.test(t[mm.index-1]))continue;
  if(/^-/.test(after))continue;
  const v=Number(mm[1].replace(/,/g,""));
  if(v>0)return{amount:v,matched:mm[0],hasYen:false};
 }
 return null;
}
/* カテゴリ推測の辞書（上から順に判定。タバコはコンビニより先、PASMO単独は食費の後） */
const QUICK_EXPENSE_RULES=[
 [/タバコ|たばこ|煙草|アイコス|iqos/i,"タバコ代","雑費"],
 [/電気代|電気料金|電気/,"電気"],
 [/ガス代|ガス料金|ガス/,"ガス"],
 [/水道代|水道料金|水道/,"水道"],
 [/家賃/,"家賃"],
 [/管理費/,"管理費"],
 [/通信費|スマホ|携帯|電話代|ネット代|インターネット|wifi|wi-fi/i,"通信費"],
 [/サブスク|netflix|spotify|youtube|アマプラ|amazon\s*prime/i,"サブスク"],
 [/電車|バス|切符|定期券|定期|タクシー|交通費/,"交通費"],
 [/洗剤|シャンプー|ティッシュ|トイレットペーパー|日用品|電池|文房具|雑貨/,"雑費"],
 [/コーヒー|お茶|紅茶|ジュース|牛乳|パン|おにぎり|弁当|ランチ|ごはん|ご飯|お菓子|スイーツ|カップ麺|食費|自販機|自動販売機|コンビニ|スーパー/,"食費"],
 [/pasmo|パスモ/i,"交通費"]
];
const QUICK_INCOME_RULES=[
 [/生活保護|保護費/,"生活保護費"],
 [/工賃/,"作業所B工賃"],
 [/障害年金|年金/,"障害年金"]
];
function financeMemo(t,amt,cat){
 let s=t.replace(amt.matched," ");
 s=s.replace(/paypay|ペイペイ|ぺいぺい|pasmo|パスモ/gi," ");
 s=s.replace(/現金|銀行口座|口座|銀行|引き落とし|引落|振込|クレジットカード|クレジット|カード/g," ");
 s=s.replace(/今日|昨日|明日|あした|明後日|あさって/g," ");
 s=s.replace(/買った|買う|購入|支払った|支払い|払った|払う|でした|です|した|する/g," ");
 s=s.replace(/([一-龥ァ-ヶー])(で|を|に|は|が|へ)(?=[ぁ-んァ-ヶ一-龥])/g,"$1 ");
 s=s.replace(/(^|\s)[をでにわはがのへと](?=\s|$)/g," ");
 s=s.replace(/\s+/g," ").trim().replace(/(で|を|に|は|が|へ|と)$/,"").trim();
 return s||cat.name;
}
/* 気軽な一文を家計簿の下書きに分解する（金額・カテゴリ・口座・メモ） */
function guessFinance(t,amt,date){
 const income=/給料|給与|収入|入金|もらった|受け取|振り込まれ|工賃|年金|保護費/.test(t);
 const type=income?"income":"expense";
 const cats=sortByUsage((income?data.incomeCats:data.expenseCats).filter(c=>!c.archived),income?"incomeCats":"expenseCats");
 let cat=cats.filter(c=>c.name!=="その他"&&t.includes(c.name))
  .sort((a,b)=>b.name.length-a.name.length)[0]||null;
 if(!cat){
  for(const rule of(income?QUICK_INCOME_RULES:QUICK_EXPENSE_RULES)){
   if(!rule[0].test(t))continue;
   cat=cats.find(c=>c.name===rule[1])||(rule[2]?cats.find(c=>c.name===rule[2]):null);
   if(cat)break;
  }
 }
 if(!cat)cat=cats.find(c=>c.name==="その他")||cats[0];
 let accountId="",explicitAcc=false;
 const accRules=[[/paypay|ペイペイ|ぺいぺい/i,"paypay"],[/現金/,"cash"],
  [/口座|銀行|引き落とし|引落|振込/,"bank"],[/pasmo|パスモ/i,"pasmo"],
  [/業務スーパー/,"gyomu"],[/エコス/,"ecos"],[/クレジット|カード/,"credit"]];
 for(const[re,id]of accRules){
  const acc=byId(data.accounts,id);
  if(re.test(t)&&acc&&!acc.archived){accountId=id;explicitAcc=true;break}
 }
 /* 口座が文中に無ければ確認画面で聞く（初期選択は収入=銀行／支出=現金） */
 const askAccount=!explicitAcc;
 if(!accountId)accountId=income?"bank":"cash";
 const memo=financeMemo(t,amt,cat);
 return{kind:"finance",askAccount,accountChosen:!askAccount,
  lines:[],data:{type,date,amount:amt.amount,categoryId:cat.id,accountId,memo}};
}
/* 保存時に学習：前回口座を覚え、直された組み合わせは次回優先する */

/* v7.5.0: かんたん入力の案内・確認系（記録ではなく答える/開く） */
function infoDraft(lines,action,label){
 return{kind:"info",lines,data:{action:action||"",label:label||""}};
}
function weatherInfoDraft(){
 const place=weatherPlace();
 if(!place.pref||!place.city)
  return infoDraft(["天気を出すには、設定のプロフィールで県・市を入れてね。"],"settings","設定を開く");
 const line=weatherSpeechLine();
 if(line)return infoDraft([place.pref+place.city+"の"+line.replace(/です。/g,"です。")],"","");
 maybeFetchWeather();
 return infoDraft([place.pref+place.city+"の天気をまだ取得していないよ。ホームの天気で更新してね。"],"home","ホームへ");
}
function debitCheckDraft(){
 const list=debitsSorted();
 if(!list.length)
  return infoDraft(["引き落とし日の登録はまだないよ。","「引き落とし 電気代 27日 5000円」のように書くと登録できるよ。"],"","");
 const lines=["登録している引き落としは"+list.length+"件だよ。"];
 for(const d of list.slice(0,5)){
  const info=debitInfo(d);
  lines.push(d.name+"：毎月"+(Number(d.day)||1)+"日（"+(info.days===0?"今日":info.days===1?"明日":"あと"+info.days+"日")+"）・目安"+yen(info.amount)+"・"+accName(d.accountId)+(info.isCredit?"・あと払いです":info.enough?"・引き落とし可 ✓":"・残高不足（あと"+yen(info.short)+"）⚠️"));
 }
 const um=usableMoney(today().slice(0,7));
 lines.push("今月これからの引き落とし予定は合計"+yen(um.upcomingDebitTotal)+"だよ（記録済みの分と、家賃・管理費で既に引いた分は除いているよ）。");
 if(um.foodBudget>0)lines.push("食費予算の残りは"+yen(Math.max(0,um.foodBudgetRemaining))+"（予算"+yen(um.foodBudget)+"−今月の食費"+yen(um.foodUsed)+"）で、あと食費に使う分として確保しているよ。");
 if(um.configured)lines.push("あと残る額"+yen(um.remainingBeforeDebits)+"から引き落とし予定と食費予算の残りを引くと、実質あと使える額は"+yen(um.remaining)+"だよ。"+(um.remaining<0?"マイナスだから注意してね⚠️":""));
 for(const w of um.debitAccountWarnings)
  lines.push("⚠️ "+accName(w.accountId)+"は今の残高"+yen(w.balance)+"に対して、これからの引き落とし予定が合計"+yen(w.amount)+"あるよ。あと"+yen(w.short)+"足りないよ。");
 return infoDraft(lines,"finance","お金で見る");
}
function moneyCheckDraft(){
 const um=usableMoney(today().slice(0,7));
 if(!um.configured)
  return infoDraft(["使えるお金は、予算タブで生活保護の内訳を入れると計算できるよ。",
   "今月これからの引き落とし予定は合計"+yen(um.upcomingDebitTotal)+"、食費予算の残りは"+yen(um.foodReserve)+"だよ。"],"settings","設定を開く");
 const lines=[
  "使えるお金は"+yen(um.usable)+(um.estimate?"（見込み）":"")+"、あと残る額は"+yen(um.remainingBeforeDebits)+"だよ。",
  "そこから、これからの引き落とし予定"+yen(um.upcomingDebitTotal)+"と、食費予算の残り"+yen(um.foodReserve)+"を確保すると、実質あと使える額は"+yen(um.remaining)+"だよ。"+(um.remaining<0?"マイナスだから注意してね⚠️":"")
 ];
 for(const w of um.debitAccountWarnings)
  lines.push("⚠️ "+accName(w.accountId)+"は今の残高"+yen(w.balance)+"に対して、これからの引き落とし予定が合計"+yen(w.amount)+"あるよ。あと"+yen(w.short)+"足りないよ。");
 return infoDraft(lines,"finance","お金で見る");
}
function debtCheckDraft(){
 const st=debtStats();
 return infoDraft(["返済済みは"+Math.round(st.pct)+"%（"+yen(st.paid)+"／元金"+yen(st.principal)+"）、残りは"+yen(st.remain)+"だよ。",
  "記録するときは「返済 4000円」のように書いてね。"],"debt","返済タブを開く");
}
function savingsCheckDraft(){
 return infoDraft(["貯金（目安入力）の合計は"+yen(savingsTotal())+"だよ。",
  "金額は貯金タブで項目ごとに上書きしてね。"],"savings","貯金タブを開く");
}
function infoDraftAction(action){
 ui.draft=null;
 if(action==="receipt"){ui.receiptOpen=true;tab="finance";render();
  try{const el=document.getElementById("receipt-section");if(el)el.scrollIntoView({behavior:reduceMotionOn()?"auto":"smooth",block:"start"})}catch(e){}
  return}
 if(action==="mealpaste"){ui.mealPasteOpen=true;tab="meal";render();window.scrollTo(0,0);return}
 if(action==="debt"){openDebt();return}
 if(action==="savings"){openSavings();return}
 if(action==="setup"){startSetupGuide();return}
 if(action==="settings"){go("settings");return}
 if(action==="finance"){go("finance");return}
 if(action==="home"){go("home");return}
 render();
}
function interpret(text){
 const t=text.replace(/　/g," ").replace(/[０-９]/g,c=>String.fromCharCode(c.charCodeAt(0)-0xFEE0));
 const amt=amountFromText(t);
 const amount=amt?amt.amount:null;
 const phoneM=t.match(/(0\d{1,4}[- ]?\d{1,4}[- ]?\d{3,4})/);
 let date=today();
 const daysAgoM=t.match(/(\d+)\s*日前/);
 if(daysAgoM)date=addDays(today(),-Number(daysAgoM[1]));
 else if(/一昨日|おととい/.test(t))date=addDays(today(),-2);
 else if(/昨日|きのう/.test(t))date=addDays(today(),-1);
 else if(/明日|あした/.test(t))date=addDays(today(),1);
 else if(/明後日|あさって/.test(t))date=addDays(today(),2);
 const md=t.match(/(\d{1,2})月(\d{1,2})日/);
 if(md)date=new Date().getFullYear()+"-"+String(md[1]).padStart(2,"0")+"-"+String(md[2]).padStart(2,"0");
 /* v8.1.0: 初期設定ガイド・保存確認・バックアップへの案内 */
 if(/初期設定/.test(t)&&amount===null){
  const rest=setupRemainingSteps().length;
  return infoDraft([rest?"初期設定ガイドはあと"+rest+"項目だよ。残高・プロフィール・県と市・生活保護費の内訳などを順番に入れられるよ。":"初期設定は全部終わっているよ。設定からもう一度やることもできるよ。"],"setup","初期設定ガイドを開く");
 }
 if(/保存でき|保存され|保存の確認/.test(t)&&amount===null)
  return infoDraft([saveFailed?"今は保存できていません。画面の上の警告を見て、バックアップを残してね。":"保存できているよ。記録はこの端末の中にあるよ。"],saveFailed?"settings":"",saveFailed?"設定を開く":"");
 if(/バックアップ/.test(t)&&amount===null)
  return infoDraft(["バックアップは設定の下の方で保存・コピーできるよ。月に1回くらいが安心だよ。"],"settings","設定を開く");
 /* v7.5.0: 案内・確認系（天気・レシート・エラー・睡眠・写真） */
 if(/天気/.test(t)&&amount===null)return weatherInfoDraft();
 if(/レシート/.test(t)&&amount===null)
  return infoDraft(["レシートはお金ページの「レシート読み取り」で撮影すると、品名・カテゴリ・値段・支払い方法を読み取って確認一覧に出すよ。"],"receipt","レシート読み取りを開く");
 if(/エラー/.test(t)&&amount===null){
  const n=errorLogRead().length;
  return infoDraft(["エラーの記録は"+n+"件だよ。設定の下の方で見られて、コピーしてモコに送れるよ。"],"settings","設定を開く");
 }
 if(/^(睡眠|寝る|今寝る|起きた|今起きた)$/.test(t.trim()))
  return infoDraft(["睡眠は予定で追加する形だよ。予定に「就寝」などを入れてね。"],"","");
 if(/写真/.test(t)&&amount===null)
  return infoDraft(["食事の写真は、食事入力の「写真」で付けられるよ。外食の写真をモコのチャットに送ると、品名とカロリーの目安を貼れる形で返すので、食事ページの貼り付け入口で確認して記録できるよ。"],"mealpaste","食事ページを開く");
 if(/実質あと使える|あと使える額|使えるお金|あと残る額/.test(t)&&amount===null)return moneyCheckDraft();
 /* 引き落とし：確認と登録（例：引き落とし 電気代 27日 5000円） */
 if(/引き落とし|引落/.test(t)){
  const dayM=t.match(/(\d{1,2})\s*日/);
  if(/確認|いつ|一覧|教えて/.test(t)||!amount||!dayM)return debitCheckDraft();
  const name=t.replace(/引き落とし|引落|登録|毎月/g," ").replace(dayM[0]," ")
   .replace(amt?amt.matched:""," ").replace(/paypay|ペイペイ|クレジットカード|クレジット|カード|銀行口座|口座|銀行/gi," ")
   .replace(/\s+/g," ").trim()||"引き落とし";
  const accountId=/paypay|ペイペイ/i.test(t)?"paypay":/クレジット|カード/.test(t)?"credit":"bank";
  const day=Math.min(31,Math.max(1,Number(dayM[1])));
  return{kind:"debit",lines:["引き落とし日を登録します","項目："+name,"毎月"+day+"日・目安"+yen(amount)+"・"+accName(accountId)],
   data:{name,day,amount,accountId}};
 }
 /* 返済：確認と記録（例：返済 4000円）。個人の目安だけで、家計簿へ反映しない */
 if(/返済/.test(t)){
  if(!amount||/残り|いくら|確認|教えて/.test(t)&&!/\d/.test(t))return debtCheckDraft();
  const st=debtStats();
  return{kind:"debtpay",lines:["返済を記録します","金額："+yen(amount),
   "家計簿・残高には反映されません","記録後の残り："+yen(Math.max(0,st.remain-amount))],
   data:{date,amount,memo:"返済"}};
 }
 /* 貯金（目安入力）は独立ページで項目ごとに上書きする。かんたん入力では履歴を作らない */
 if(/貯金/.test(t))return savingsCheckDraft();
 /* 連絡帳 */
 if(phoneM){
  const name=t.replace(phoneM[0],"").replace(/電話|連絡先|さん/g,"").trim()||"名前なし";
  return{kind:"contact",lines:["連絡帳に登録します","フォルダ：連絡帳","名前："+name,"電話："+phoneM[0]],data:{name,phone:phoneM[0],memo:""}};
 }
 /* メモ・Todo */
 if(/^メモ/.test(t)){
  let body=t.replace(/^メモ\s*/,"");
  /* v7.5.0: 期限つきメモ（例：メモ 明日までに提出）。期限を付けるとTodoにも出る */
  let due="";
  if(/今日まで|今日中/.test(body))due=today();
  else if(/明日まで|明日中/.test(body))due=addDays(today(),1);
  else if(/明後日まで/.test(body))due=addDays(today(),2);
  else if(md&&/まで|期限/.test(body))due=date;
  if(due)body=body.replace(/今日までに?|今日中|明日までに?|明日中|明後日までに?|\d{1,2}月\d{1,2}日までに?/g,"").replace(/\s+/g," ").trim()||body;
  const fname=validFolderId(ui.noteFolderId,"memo")?folderPath(ui.noteFolderId):"メモ";
  return{kind:"note",lines:["メモに保存します","フォルダ："+fname,"内容："+body,
   due?"期限："+dateLabel(due)+"（Todoリストにも出ます）":""],
   data:{title:body.slice(0,20),body,due}}}
 if(/^(todo|Todo|TODO|やること)/.test(t)||/までに/.test(t)&&amount===null&&!/病院|予定/.test(t)){
  const body=t.replace(/^(todo|Todo|TODO|やること)\s*/i,"").replace(/明日までに|今日までに/g,"").trim();
  return{kind:"todo",lines:["Todoに追加します","内容："+body,"期限："+dateLabel(date)],data:{text:body,due:date}};
 }
 /* 体重（例：体重 65.5kg） */
 const kgM=t.match(/体重\s*(\d+(?:\.\d+)?)\s*(?:kg|キロ)?/);
 if(kgM){const kg=parseWeightValue(kgM[1]);
  if(kg>=20&&kg<=300){
   let wdate=date;
   /* 月日だけが未来になる場合は、過去の記録として前年に寄せる */
   if(md&&wdate>today())wdate=(Number(wdate.slice(0,4))-1)+wdate.slice(4);
   const future=wdate>today();
   if(future)wdate=today();
   const ex=data.weights.find(x=>x.date===wdate);
   return{kind:"weight",lines:["体重を記録します",dateLabel(wdate)+"・"+kg+"kg",
    ex&&ex.kg!==kg?"この日には "+ex.kg+"kg の記録があるので、上書きします。":"",
    future?"未来の日付は記録できないので、今日の分として記録します。":""],data:{date:wdate,kg}};}}
 /* 水分（例：水 1杯／水飲んだ）。登録キーワードを優先し、水道代は家計簿なので除く */
 const waterKw=! /水道/.test(t)?(/水|みず/.test(t)?{word:"水"}:null):null;
 if(waterKw||(/水/.test(t)&&!/水道/.test(t)&&(/杯/.test(t)||/飲んだ|飲む|飲み/.test(t)))){
  const cupM=t.match(/(\d+)\s*杯/)||t.match(/([一二三四五])\s*杯/);
  let cups=1;
  if(cupM)cups=/^\d+$/.test(cupM[1])?Number(cupM[1]):"一二三四五".indexOf(cupM[1])+1;
  cups=Math.min(10,Math.max(1,cups));
  const after=waterCupsOn(today())+cups;
  return{kind:"water",keyword:waterKw?waterKw.word:"",lines:["水分を記録します","水 "+cups+"杯（今日は合計"+after+"杯／目安"+waterTarget().cups+"杯）"],data:{date:today(),cups}};
 }
 /* チャージ（振替） */
 const storeChargeId=/業務スーパー/.test(t)?"gyomu":/エコス/.test(t)?"ecos":"";
 if(storeChargeId&&/チャージ/.test(t)&&amount){
  const bankNamed=/銀行|口座/.test(t);
  return{kind:"transfer",lines:["振替を記録します","現金 → "+accName(storeChargeId),"金額："+yen(amount),
   bankNamed?accName(storeChargeId)+"は現金のみのチャージなので、現金からとして記録します。":""],
   data:{type:"transfer",date:today(),amount,accountId:"cash",toAccountId:storeChargeId,memo:accName(storeChargeId)+"へチャージ（現金）"}};
 }
 if(/pasmo|パスモ/i.test(t)&&/チャージ/.test(t)&&amount)return{kind:"transfer",lines:["振替を記録します","現金 → PASMO","金額："+yen(amount)],data:{type:"transfer",date:today(),amount,accountId:"cash",toAccountId:"pasmo",memo:"PASMOチャージ（現金）"}};
 if(/チャージ/.test(t)&&amount)return{kind:"transfer",lines:["振替を記録します","銀行口座 → PayPay","金額："+yen(amount)],data:{type:"transfer",date:today(),amount,accountId:"bank",toAccountId:"paypay",memo:"PayPay手動チャージ"}};
 /* 友達とのPayPay送金・受け取り（確認画面で直せる家計簿の下書きに） */
 if(/友達|友人/.test(t)&&amount){
  const income=/もらった|受け取|送金され|返って/.test(t);
  const cat=(income?data.incomeCats:data.expenseCats).find(c=>!c.archived&&c.name==="その他")
   ||(income?data.incomeCats:data.expenseCats).find(c=>!c.archived);
  return{kind:"finance",learnKey:"友達",learned:false,guess:{categoryId:cat.id,accountId:"paypay"},lines:[],
   data:{type:income?"income":"expense",date,amount,categoryId:cat.id,accountId:"paypay",memo:t}};
 }
 /* 運動 */
 const exType=data.exTypes.find(x=>!x.archived&&t.includes(x.name))||(/散歩|歩/.test(t)?byId(data.exTypes,"walk"):null);
 const minM=t.match(/(\d+)\s*分/),hourM=t.match(/(\d+(?:\.\d+)?)\s*時間/);
 const loadM0=t.match(/(\d+(?:\.\d+)?)\s*(?:kg|キロ)/),setM0=t.match(/(\d+)\s*セット/),repM0=t.match(/(\d+)\s*回/);
 if(exType&&(minM||hourM||setM0||repM0||(exType.kind==="strength"&&loadM0))){
  const minutes=minM?Number(minM[1]):hourM?Math.round(Number(hourM[1])*60):0;
  const loadKg=loadM0?Number(loadM0[1]):0,sets=setM0?Number(setM0[1]):3,reps=repM0?Number(repM0[1]):10;
  const kcal=exerciseKcal(exType,minutes,loadKg,sets,reps);
  return{kind:"exercise",lines:["運動を記録します","種目："+exType.name,exType.kind==="strength"?strengthLabel(loadKg,reps,sets):exMinutesLabel(minutes),"消費：約"+num(kcal)+"kcal"],
   data:{date:today(),kind:exType.kind,typeId:exType.id,minutes:exType.kind==="strength"?0:minutes,loadKg,sets,reps,kcal}};
 }
 /* v9.2.1: 自販機の缶コーヒーは金額がなければ130円をデフォルトにする */
 if(!amt&&/自販機|自動販売機/.test(t)&&/缶コーヒー/.test(t))
  return guessFinance(t,{amount:130,matched:"",hasYen:false},date);
 /* 家計簿（気軽な一文）：円・口座・店名・カテゴリ語があれば食事より先に家計簿へ。
    食事名＋数字だけ（例：朝ごはん 300）は食事のカロリーとして扱う。 */
 const mealWord=/ランチ|朝ご飯|朝ごはん|昼ご飯|昼ごはん|夜ご飯|夜ごはん|晩ご飯|晩ごはん|間食|おやつ|弁当|食べ/.test(t);
 const kcalWord=/kcal|カロリー/.test(t);
 const finSignal=amt&&(amt.hasYen||/paypay|ペイペイ|現金|口座|銀行|引き落とし|カード|pasmo|パスモ|業務スーパー|エコス|コンビニ|自販機|自動販売機|スーパー|電気|ガス|水道|家賃|管理費|通信|スマホ|携帯|サブスク|タバコ|たばこ|電車|バス|食費|雑費|交通費|給料|給与|収入|入金|工賃|年金|保護費|もらった|受け取/i.test(t)||!mealWord);
 if(amt&&!kcalWord&&finSignal)return guessFinance(t,amt,date);
 /* 食事 */
 if(mealWord||kcalWord){
  const type=/朝/.test(t)?"breakfast":/夜|晩|夕/.test(t)?"dinner":/間食|おやつ/.test(t)?"snack":"lunch";
  const kcalM=t.match(/(\d+)\s*(?:kcal|カロリー)/);
  const foods=foodsMentioned(t);
  const items=foods.length?foods.map(f=>({foodId:f.id,name:f.name,kcal:f.kcal,qty:1}))
    :[{foodId:"",name:mealTypeName(type).replace(/^\S+\s/,""),kcal:kcalM?Number(kcalM[1]):(amt?amt.amount:0),qty:1}];
  return{kind:"meal",lines:["食事を記録します",mealTypeName(type),"合計："+num(items.reduce((s,i)=>s+i.kcal,0))+"kcal"],
   data:{date:today(),type,items,price:0,accountId:""}};
 }
 /* 予定 */
 const timeM=t.match(/(午前|午後)?\s*(\d{1,2})時(?:(\d{1,2})分)?/);
 let time="";
 if(timeM){let hh=Number(timeM[2]);if(timeM[1]==="午後"&&hh<12)hh+=12;time=String(hh).padStart(2,"0")+":"+String(timeM[3]||"00").padStart(2,"0")}
 const title=t.replace(/明日|あした|明後日|あさって|今日|昨日|きのう/g,"").replace(/\d{1,2}月\d{1,2}日/g,"").replace(/(午前|午後)?\s*\d{1,2}時(\d{1,2}分)?/g,"").trim();
 if(title&&(/明日|あした|明後日|あさって|今日|昨日|きのう|予定|病院|通院|歯医者|\d{1,2}月\d{1,2}日/.test(t)||timeM)){
  const cat=data.schedCats.find(c=>!c.archived&&t.includes(c.name))||(/病院|通院|歯医者/.test(t)?data.schedCats.find(c=>c.name==="病院"):data.schedCats[0]);
  return{kind:"schedule",lines:["予定を登録します","名前："+title,"日付："+dateLabel(date)+(time?" "+time:""),"種類："+(cat?cat.name:"")],
   data:{title,date,time,catId:cat?cat.id:""}};
 }
 return null;
}
function draftSetType(type){const d=ui.draft;if(!d||d.kind!=="finance")return;d.data.type=type;
 const cats=sortByUsage((type==="income"?data.incomeCats:data.expenseCats).filter(c=>!c.archived),type==="income"?"incomeCats":"expenseCats");
 if(!byId(cats,d.data.categoryId))d.data.categoryId=(cats.find(c=>c.name==="その他")||cats[0]||{}).id||"";
 render()}
function draftSetCat(id){if(ui.draft){ui.draft.data.categoryId=id;render()}}
function draftSetAcc(id){if(ui.draft){ui.draft.data.accountId=id;ui.draft.accountChosen=true;render()}}
function draftSetAmount(v){if(ui.draft){ui.draft.data.amount=Math.max(0,Math.round(parseAmt(v)||0));render()}}
function draftSetMemo(v){if(ui.draft)ui.draft.data.memo=v}
function chooseSagyosho(kind){
 ui.draft=null;
 if(kind==="schedule"){startWizard("schedule");ui.wiz.a.title="作業所B";render();return}
 startWizard("finance");
 const cat=data.incomeCats.find(c=>!c.archived&&c.name==="作業所B工賃");
 ui.wiz.a.kind="income";ui.wiz.a.categoryId=cat?cat.id:"inc1";ui.wiz.i=3;render();
}
