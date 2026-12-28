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
  el.style.cssText="flex:1;min-height:48px;border-radius:14px;border:0;font-size:16px;font-weight:700;cursor:pointer;"+(b.primary?"background:var(--pal-d70015);color:#fff":"background:#d3e0ee;color:#263146");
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

/* ---------- 読みやすい表示 ---------- */

/* v10.11.3: 長い文は、文や節の切れ目で改行して段落の間隔も空ける。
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
   ?clean.map((line,i)=>'<div class="read-group read-group-alt'+(i%2?" alt":"")+'">'
     +readableGroupInner(readableSentences(line))+'</div>').join("")
   :readableHTML(clean[0],"notice-readable");
 }else{
  inner=clean.map(l=>'<p class="bold-bottom">'+readableLineHTML(l)+"</p>").join("");
 }
 return '<div class="mt-12">'
 +'<div class="notice-bubble warm-box">'
 +inner+"</div></div>";
}

