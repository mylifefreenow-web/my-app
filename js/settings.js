/* v932整理候補6: バックアップ本体の小部品（件数・照合番号・ファイル名時刻）をaudit3.jsから戻した */
/* v10.4.1: バックアップ名に時刻まで入れ、同じ日に何度保存しても上書きしにくくする */
function backupFileStamp(){
 const d=new Date(),pad=x=>String(x).padStart(2,"0");
 return d.getFullYear()+pad(d.getMonth()+1)+pad(d.getDate())
  +"-"+pad(d.getHours())+pad(d.getMinutes())+pad(d.getSeconds());
}
/* v10.14.0: バックアップ時に種類ごとの件数と中身の照合番号を一緒に入れ、
    復元したときに「本当に全部戻ったか」を件数と照合番号で確かめられるようにする。 */
const BACKUP_COUNT_LABELS={schedules:"予定",meals:"食事",mealItems:"食事の品目",exLogs:"運動",transactions:"お金",weights:"体重",waterDays:"水（日数）",waterCups:"水（杯）",notes:"メモ",lists:"リスト",contacts:"連絡帳",folders:"フォルダ",debits:"引き落とし",debtPayments:"返済",savingsItems:"貯金",photos:"写真",trash:"ゴミ箱"};
function backupCounts(d){
 d=d&&typeof d==="object"?d:{};
 const arr=k=>Array.isArray(d[k])?d[k].filter(x=>x&&typeof x==="object"):[];
 const alive=k=>arr(k).filter(x=>!x.deletedAt);
 const notes=alive("notes");
 const meals=alive("meals");
 const water=d.water&&typeof d.water==="object"&&!Array.isArray(d.water)?d.water:{};
 const waterValues=Object.values(water).map(v=>Number(v)||0).filter(v=>v>0);
 const trashKeys=["transactions","meals","exLogs","schedules","notes","contacts","folders"];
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
  contacts:alive("contacts").length,
  folders:alive("folders").length,
  debits:alive("debits").length,
  debtPayments:d.debt&&Array.isArray(d.debt.payments)?d.debt.payments.length:0,
  savingsItems:d.savings&&Array.isArray(d.savings.items)?d.savings.items.length:(d.savings&&Array.isArray(d.savings.records)&&d.savings.records.length?1:0),
  photos:meals.filter(m=>typeof m.photo==="string"&&(m.photo.indexOf("data:image/")===0||m.photo.indexOf("idb:")===0)).length,
  trash:trashKeys.reduce((n,k)=>n+arr(k).filter(x=>x.deletedAt).length,0)
 };
}
function backupCountsTotal(c){
 return ["schedules","meals","exLogs","transactions","weights","notes","lists","contacts","debits","debtPayments","savingsItems"]
  .reduce((n,k)=>n+(Number(c&&c[k])||0),0);
}
function backupCountsText(c){
 c=c||{};
 const n=k=>Number(c[k])||0;
 return "予定 "+n("schedules")+"件・食事 "+n("meals")+"件（品目 "+n("mealItems")+"）\n"
  +"運動 "+n("exLogs")+"件・お金 "+n("transactions")+"件\n"
  +"体重 "+n("weights")+"件・水 "+n("waterDays")+"日分（"+n("waterCups")+"杯）\n"
  +"メモ "+n("notes")+"件・リスト "+n("lists")+"件\n"
  +"連絡帳 "+n("contacts")+"件・フォルダ "+n("folders")+"件\n"
  +"引き落とし "+n("debits")+"件・返済 "+n("debtPayments")+"件・貯金 "+n("savingsItems")+"件\n"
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
function checkBackup(){const c=backupCounts(data);showBackupCountsPopup("バックアップ確認",c,"食事写真は容量のため含まれません（復元で写真は戻りません）。\n照合番号："+backupHash(data)+"\nこの件数で保存・復元できます。")}
/* v923 工程5: バックアップ世代管理。検証（件数・容量・照合番号・ハッシュ）を通ったものだけ世代に残す */
function backupGenerationVerify(obj,text){
 if(!obj||obj.format!=="mylife-rebuild-backup"||!obj.data||typeof obj.data!=="object"||Array.isArray(obj.data))return {ok:false,reason:"バックアップの形が正しくありません"};
 const err=typeof validateBackupData==="function"?validateBackupData(obj.data):"";
 if(err)return {ok:false,reason:err};
 const counts=backupCounts(obj.data),total=backupCountsTotal(counts);
 const summary=obj.summary&&typeof obj.summary==="object"?obj.summary:null;
 if(!summary||!summary.counts||!summary.hash)return {ok:false,reason:"照合番号が無いため未検証です",counts:counts,total:total};
 const diffs=Object.keys(BACKUP_COUNT_LABELS).filter(k=>(Number(summary.counts[k])||0)!==(Number(counts[k])||0));
 if(diffs.length)return {ok:false,reason:"件数が中身と合いません（"+diffs.join("・")+"）",counts:counts,total:total};
 const hash=backupHash(obj.data);
 if(hash!==summary.hash)return {ok:false,reason:"照合番号（ハッシュ）が中身と合いません",counts:counts,total:total,hash:hash};
 const bytes=text?new Blob([text]).size:0;
 return {ok:true,reason:"",counts:counts,total:total,hash:hash,bytes:bytes};
}
function backupGenerationsList(){
 try{
  const a=JSON.parse(localStorage.getItem(STORAGE_KEYS.backupGenerations)||"[]");
  if(!Array.isArray(a))return [];
  return a.filter(x=>x&&typeof x.text==="string").map(x=>{
   let obj=null;try{obj=JSON.parse(x.text)}catch(e){}
   const v=obj?backupGenerationVerify(obj,x.text):{ok:false,reason:"読めません"};
   return {text:x.text,at:x.at||(obj&&obj.exportedAt)||"",appVersion:x.appVersion||(obj&&obj.appVersion)||"",verified:!!v.ok,reason:v.reason||"",counts:v.counts||null,total:v.total||0,hash:v.hash||"",bytes:v.bytes||new Blob([x.text]).size,seq:(obj&&obj.data&&obj.data._saveMeta&&obj.data._saveMeta.seq)||(obj&&obj.data&&obj.data._saveSeq)||0,source:(obj&&obj.data&&obj.data._saveMeta&&obj.data._saveMeta.source)||""};
  });
 }catch(e){return[]}
}
function addBackupGeneration(text){
 try{
  const obj=JSON.parse(text);
  const v=backupGenerationVerify(obj,text);
  if(!v.ok)return false; /* 未検証データで正常な世代を上書きしない */
  let list=[];try{const a=JSON.parse(localStorage.getItem(STORAGE_KEYS.backupGenerations)||"[]");if(Array.isArray(a))list=a.filter(x=>x&&typeof x.text==="string")}catch(e){}
  if(list[0]){try{const prev=JSON.parse(list[0].text);const pv=backupGenerationVerify(prev,list[0].text);if(pv.ok&&pv.hash===v.hash)return true;if(typeof cloudBackupGuardReason==="function"&&cloudBackupGuardReason(obj,prev))return false}catch(e){}}
  list.unshift({at:new Date().toISOString(),appVersion:APP_VERSION,text:text});
  list=list.slice(0,3);
  try{localStorage.setItem(STORAGE_KEYS.backupGenerations,JSON.stringify(list))}
  catch(e){list=list.slice(0,2);localStorage.setItem(STORAGE_KEYS.backupGenerations,JSON.stringify(list))}
  return true;
 }catch(e){return false}
}
/* v924 工程3: バックアップ世代の比較。復元前に対象世代を確認でき、件数急減を警告する。正常な世代は自動削除・上書きしない */
function backupGenerationsCompareHTML(){
 const list=backupGenerationsList();
 if(!list.length)return '<p class="muted">バックアップ世代はまだありません。手動バックアップを保存すると、検証済みの世代がここに残ります。</p>';
 const rows=list.map((g,i)=>{
  const older=list[i+1];
  const dropWarn=older&&older.total>=10&&g.total<older.total/2;
  const lines=["第"+(i+1)+"世代（"+(i===0?"最新":"")+"）","保存日時："+(g.at?dateTimeLabel(g.at):"不明")+"／版："+(g.appVersion||"不明")+"／保存世代番号："+(g.seq||"不明")+"／保存元："+(g.source||"不明"),"記録"+g.total+"件（メモ"+((g.counts&&g.counts.notes)||0)+"件）／容量"+g.bytes+"バイト／照合番号："+(g.hash||"なし"),"検証結果："+(g.verified?"PASS（復元できます）":"FAIL（復元できません）"+(g.reason?"／理由："+g.reason:""))];
  if(dropWarn)lines.push("⚠ 前の世代より記録件数が大幅に減っています（"+older.total+"件→"+g.total+"件）。復元する前に中身を確認してください");
  return '<p class="muted pre-line-text">'+esc(lines.join("\n"))+'</p>'+(g.verified?'<button class="btn full" onclick="restoreBackupGeneration('+i+')">この世代から復元</button>':'<p class="muted">この世代は未検証のため復元できません</p>');
 }).join("");
 return '<h3>バックアップ世代の比較</h3><p class="muted">復元する前に、世代ごとの件数・容量・照合番号・検証結果を比べてください。正常な世代は自動で削除・上書きしません（最大3世代）。</p>'+rows;
}
function restoreBackupGeneration(i){
 const list=backupGenerationsList();
 const g=list[Number(i)||0];
 if(!g){toast("バックアップ世代が見つかりませんでした");render();return}
 if(!g.verified){warnToast("この世代は未検証のため復元しません。理由："+g.reason);return}
 applyImport(g.text);
}
function backupSummary(d){
 const counts=backupCounts(d);
 return {counts,total:backupCountsTotal(counts),hashVersion:1,hash:backupHash(d)};
}
function backupJSON(){const d=JSON.parse(JSON.stringify(data));delete d.notifyKey;delete d.linkKey;delete d.todos;for(const n of d.notes||[]){delete n.due;delete n.dueTime;delete n.todoDone}let photosExcluded=0;for(const m of d.meals||[]){if(m.photo)photosExcluded++;delete m.photo}return JSON.stringify({format:"mylife-rebuild-backup",version:1,appVersion:APP_VERSION,schemaVersion:DATA_SCHEMA_VERSION,exportedAt:new Date().toISOString(),photosExcluded,photosNote:"食事写真は容量のためバックアップに含まれません",summary:backupSummary(d),data:d},null,2)} /* v870: 写真除外を明示 */
function showBackupCountsPopup(title,counts,note){
 const msg=backupCountsText(counts)+(note?"\n\n"+note:"");
 if(typeof showUpdatePopup==="function")showUpdatePopup(title,msg,false);else toast(title);
}
/* v10.28.197: 保存が使えない表示環境（一時モード）では、バックアップの保存・コピーを実行せず案内だけ出す */
function tempModeBlock(){try{toast("この表示では保存できません。バックアップは公開URLのアプリで行ってください")}catch(e){}}
async function exportBackup(){
 if(window.__TEMP_MODE){tempModeBlock();return}
 const saved=save();
 const counts=backupCounts(data);
 const blob=new Blob([backupJSON()],{type:"application/json"});
 const name="MYLIFE_"+backupFileStamp().slice(0,8)+"_"+APP_VERSION+".json";
 const file=new File([blob],name,{type:"application/json"});
 const done=()=>{try{addBackupGeneration(backupJSON())}catch(e){}data.lastBackupAt=new Date().toISOString();save();
  render();
  if(!saved)warnToast("バックアップファイルは作りましたが、アプリ内の保存に失敗したため「最終バックアップ日時」は記録されていません。");
  showBackupCountsPopup("バックアップを保存しました",counts,"食事写真は容量のため含まれません（復元で写真は戻りません）。復元したときに、この件数と比べます。");
 };
 if(navigator.canShare&&navigator.canShare({files:[file]})){
  navigator.share({files:[file]}).then(done).catch(()=>{render();toast("バックアップの保存をキャンセルしました")});
 }else{
  const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000);
  done();
 }
}

/* v926 隔離救出: 隔離データは勝手に本体へ戻さない。中身確認→本体と比較→救出対象を選択→
   救出前に控えを作る→同じIDは上書きせず新しい項目だけ追加→保存後に読み戻して再検証する。
   失敗しても隔離データ（元内容）はそのまま保持する */
const QUARANTINE_RESCUE_COLLECTIONS=[["folders","フォルダ"],["notes","メモ・リスト"],["contacts","連絡帳"],["schedules","予定"],["transactions","お金"],["meals","食事"],["exLogs","運動"],["weights","体重"],["debits","引き落とし"]];
function quarantineSalvageArray(raw,key){
 const out=[];const marker='"'+key+'"';let at=raw.indexOf(marker);
 while(at>=0){
  let i=raw.indexOf("[",at+marker.length);if(i<0)break;
  i++;
  while(i<raw.length){
   while(i<raw.length&&/[\s,]/.test(raw[i]))i++;
   if(raw[i]!=="{")break;
   let depth=0,inStr=false,escNext=false,start=i;
   for(;i<raw.length;i++){
    const ch=raw[i];
    if(inStr){if(escNext)escNext=false;else if(ch==="\\")escNext=true;else if(ch==='"')inStr=false;continue}
    if(ch==='"')inStr=true;else if(ch==="{")depth++;else if(ch==="}"){depth--;if(depth===0){i++;break}}
   }
   if(depth!==0)break;
   try{const item=JSON.parse(raw.slice(start,i));if(item&&typeof item==="object"&&!Array.isArray(item))out.push(item)}catch(e){}
  }
  if(out.length)break;
  at=raw.indexOf(marker,at+marker.length);
 }
 return out;
}
function quarantineRescueSource(entry){
 const raw=String((entry&&entry.raw)||"");
 let parsed=null;try{parsed=JSON.parse(raw)}catch(e){}
 if(parsed&&typeof parsed==="object"&&!Array.isArray(parsed)){
  if(parsed.format==="mylife-rebuild-backup"&&parsed.data&&typeof parsed.data==="object")return {data:parsed.data,how:"バックアップ形式として読めました"};
  return {data:parsed,how:"記録データとして読めました"};
 }
 const data={};let found=0;
 for(const [key] of QUARANTINE_RESCUE_COLLECTIONS){const items=quarantineSalvageArray(raw,key);if(items.length){data[key]=items;found+=items.length}}
 return {data:found?data:null,how:found?"途中で切れたデータから、完全な項目だけを取り出しました":"救出できる完全な項目は見つかりませんでした"};
}
function quarantineRescuePlan(entry){
 const src=quarantineRescueSource(entry);
 const rows=[];
 for(const [key,label] of QUARANTINE_RESCUE_COLLECTIONS){
  const items=src.data&&Array.isArray(src.data[key])?src.data[key].filter(x=>x&&typeof x==="object"&&!Array.isArray(x)):[];
  const valid=items.filter(x=>typeof x.id==="string"&&x.id);
  const current=Array.isArray(data[key])?data[key]:[];
  const byId=new Map(current.filter(x=>x&&typeof x.id==="string").map(x=>[x.id,x]));
  let fresh=0,same=0,conflict=0;
  for(const x of valid){
   if(!byId.has(x.id))fresh++;
   else if(JSON.stringify(byId.get(x.id))===JSON.stringify(x))same++;
   else conflict++;
  }
  rows.push({key,label,total:items.length,valid:valid.length,invalid:items.length-valid.length,fresh,same,conflict,items:valid});
 }
 return {how:src.how,rows,freshTotal:rows.reduce((n,r)=>n+r.fresh,0)};
}
function quarantineRescueHTML(){
 const list=typeof quarantineList==="function"?quarantineList():[];
 if(!list.length)return '<h3>隔離データの救出</h3><p class="muted">隔離した壊れたデータはありません。</p>';
 const open=Number(window.__quarantinePreview);
 const rows=list.map((q,i)=>{
  const plan=quarantineRescuePlan(q);
  const lines=["隔離"+(i+1)+"件目："+(q.at?dateTimeLabel(q.at):"日時不明")+"／版："+(q.appVersion||"不明")+"／発生元："+(q.source||"不明"),
   "理由："+(q.error||"不明")+"／容量："+new Blob([String(q.raw||"")]).size+"バイト",
   plan.how+"。新しく救出できる項目："+plan.freshTotal+"件（本体にある項目は上書きしません）"];
  if(q.rescuedAt)lines.push("救出済み："+dateTimeLabel(q.rescuedAt)+"（"+(q.rescuedCount||0)+"件。元の隔離データはそのまま保持しています）");
  let h='<p class="muted pre-line-text">'+esc(lines.join("\n"))+'</p>'
   +'<button class="btn full" onclick="toggleQuarantinePreview('+i+')">'+(open===i?"救出プレビューを閉じる":"中身を確認して救出する")+'</button>'
   +'<button class="btn full" onclick="exportQuarantine('+i+')">隔離データを別名で書き出す</button>';
  if(open===i){
   const detail=plan.rows.filter(r=>r.total>0).map(r=>
    '<label class="vault-row"><span class="grow">'+esc(r.label)+'：隔離内'+r.total+'件／新しく救出できる'+r.fresh+'件／本体に同じもの'+r.same+'件／同じIDで中身が違う'+r.conflict+'件（上書きしません）'+(r.invalid?"／IDが無く救出できない"+r.invalid+"件":"")+'</span>'
    +'<input type="checkbox" id="qr-'+i+'-'+r.key+'" aria-label="'+esc(r.label)+'を救出対象に選ぶ"'+(r.fresh?" checked":" disabled")+'></label>').join("");
   h+='<p class="muted">救出プレビュー（本体との比較）。選んだ種類の、新しく救出できる項目だけを本体へ追加します。同じIDの項目は上書きせず、隔離データ自体も消しません。救出の前に、今の記録の控えを作ります。</p>'
    +(detail||'<p class="muted">救出できる項目はありません。隔離データはそのまま保持し、別名で書き出して残せます。</p>')
    +(plan.freshTotal?'<button class="btn full" onclick="rescueQuarantine('+i+')">選んだ項目を救出する</button>':"");
  }
  return h;
 }).join("");
 return '<h3>隔離データの救出</h3><p class="muted">隔離データは勝手に本体へ戻しません。中身を確認し、本体と比べて、救出する種類を選んでから追加します。</p>'+rows;
}
function toggleQuarantinePreview(i){
 window.__quarantinePreview=Number(window.__quarantinePreview)===Number(i)?-1:Number(i);
 render();
}
function exportQuarantine(i){
 if(window.__TEMP_MODE){tempModeBlock();return}
 const q=quarantineList()[Number(i)||0];
 if(!q){toast("隔離データが見つかりませんでした");render();return}
 const blob=new Blob([String(q.raw||"")],{type:"application/json"});
 const name="MYLIFE_quarantine_"+backupFileStamp()+"_"+APP_VERSION+".json";
 const file=new File([blob],name,{type:"application/json"});
 if(navigator.canShare&&navigator.canShare({files:[file]})){
  navigator.share({files:[file]}).then(()=>toast("隔離データを書き出しました")).catch(()=>toast("書き出しをキャンセルしました"));
 }else{
  const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000);
  toast("隔離データを書き出しました");
 }
}
async function rescueQuarantine(i){
 if(window.__TEMP_MODE){tempModeBlock();return}
 const idx=Number(i)||0;
 const q=quarantineList()[idx];
 if(!q){toast("隔離データが見つかりませんでした");render();return}
 const plan=quarantineRescuePlan(q);
 const selected=plan.rows.filter(r=>{const el=document.getElementById("qr-"+idx+"-"+r.key);return r.fresh>0&&(!el||el.checked)});
 const total=selected.reduce((n,r)=>n+r.fresh,0);
 if(!total){warnToast("救出する項目が選ばれていません");return}
 const detail=selected.map(r=>r.label+" "+r.fresh+"件").join("・");
 if(!cfm("隔離データから救出します。\n\n"+detail+"\n\n本体にある同じIDの項目は上書きしません。救出の前に今の記録の控えを作り、隔離データ自体も消しません。よろしいですか？",()=>rescueQuarantine(idx)))return;
 if(!(await stashBeforeRestore())&&!cfm("救出前の控えを残せませんでした（容量不足の可能性があります）。控えなしで救出を続けますか？",()=>rescueQuarantine(idx)))return;
 try{addBackupGeneration(backupJSON())}catch(e){}
 const before=JSON.parse(JSON.stringify(data));
 const addedIds=[];
 for(const r of selected){
  if(!Array.isArray(data[r.key]))data[r.key]=[];
  const ids=new Set(data[r.key].filter(x=>x&&typeof x.id==="string").map(x=>x.id));
  for(const item of r.items){
   if(ids.has(item.id))continue;
   const copy=JSON.parse(JSON.stringify(item));
   if(r.key==="notes"){delete copy.due;delete copy.dueTime;delete copy.todoDone;
    if(copy.folderId&&!data.folders.some(f=>f&&f.id===copy.folderId)&&!selected.some(s=>s.key==="folders"&&s.items.some(f=>f.id===copy.folderId)))copy.folderId="";}
   data[r.key].push(copy);ids.add(copy.id);addedIds.push([r.key,copy.id]);
  }
 }
 const saved=save();
 let verified=false;
 if(saved){
  try{
   const stored=JSON.parse(localStorage.getItem(KEY)||"null");
   verified=!!stored&&addedIds.every(([key,id])=>Array.isArray(stored[key])&&stored[key].some(x=>x&&x.id===id));
  }catch(e){verified=false}
 }
 if(!saved||!verified){
  data=before;
  try{save()}catch(e){}
  render();
  warnToast("救出を保存できませんでした。変更は取り消されています。隔離データはそのまま保持しています");
  return;
 }
 try{
  const list=quarantineList();
  if(list[idx]&&list[idx].raw===q.raw){list[idx].rescuedAt=new Date().toISOString();list[idx].rescuedCount=(Number(list[idx].rescuedCount)||0)+addedIds.length;
   localStorage.setItem(STORAGE_KEYS.quarantine,JSON.stringify(list.slice(0,5)))}
 }catch(e){}
 render();
 showBackupCountsPopup("隔離データから救出しました",backupCounts(data),"救出した項目："+detail+"（合計"+addedIds.length+"件）。\n保存後に読み戻して、全て残っていることを確認しました。\n隔離データ自体は消さずに保持しています。救出前の控えも端末の中に残っています。");
}

/* v919 工程0: 事故直後の保全。読むだけで書き換えず、今あるものを別名で書き出す */
function preservationInfo(label,obj){
 if(!obj||!obj.data)return label+"：なし／読めません";
 const c=backupCounts(obj.data);
 return label+"："+(obj.exportedAt?dateTimeLabel(obj.exportedAt):"日時不明")+"／"+(obj.appVersion||"版不明")+"／記録"+backupCountsTotal(c)+"件（メモ"+(c.notes||0)+"件）";
}
function preservationInventoryHTML(){
 let localObj=null;try{const raw=localStorage.getItem(KEY);const d=raw?JSON.parse(raw):null;if(d&&typeof d==="object"&&!Array.isArray(d))localObj={data:d,appVersion:APP_VERSION,exportedAt:d._savedAt?new Date(d._savedAt).toISOString():""}}catch(e){}
 const lines=[
  preservationInfo("今の記録",{data:data,appVersion:APP_VERSION,exportedAt:data._savedAt?new Date(data._savedAt).toISOString():""}),
  preservationInfo("端末内の控え（本体）",localObj),
  "IndexedDB："+(window.__IDB_READY?"起動時に確認済み（件数はここでは未確認）":"未確認"),
  preservationInfo("復元前の控え",beforeRestoreInfo()),
  preservationInfo("更新前の控え",beforeUpdateInfo()),
  "クラウド（my-data）：最終送信 "+(data.lastCloudBackupAt?dateTimeLabel(data.lastCloudBackupAt):"記録なし")+"／中身はここでは未確認",
  "手元のバックアップファイル：この画面では未確認",
  "バックアップ世代："+backupGenerationsList().filter(g=>g.verified).length+"世代（検証済み）／全"+backupGenerationsList().length+"世代",
  "隔離した壊れたデータ："+(typeof quarantineList==="function"?quarantineList().length:0)+"件（削除せず保持）"
 ];
 return '<div class="card"><h3>事故直後の保全</h3><p class="muted">一覧は読むだけで書き換えません。復元する前に、今あるものを別名で書き出してください（壊れていても捨てません）。</p><p class="muted pre-line-text">'+esc(lines.join("\n"))+'</p>'
 +'<button class="btn full" onclick="exportPreservation()">今の記録を別名で書き出す</button>'
 +backupGenerationsCompareHTML()
 +quarantineRescueHTML()
 +(backupGenerationsList().some(g=>g.verified)?'<button class="btn full" onclick="restoreBackupGeneration(0)">最新の検証済み世代から復元</button>':"")
 +'</div>';
}
async function exportPreservation(){
 if(window.__TEMP_MODE){tempModeBlock();return}
 const raw=window.__LOAD_FAILED?localStorage.getItem(KEY):null;
 let text=raw||backupJSON();
 if(raw){try{const o=JSON.parse(raw);if(o&&typeof o==="object"){delete o.notifyKey;delete o.linkKey;if(o.data&&typeof o.data==="object"){delete o.data.notifyKey;delete o.data.linkKey}text=JSON.stringify(o)}}catch(e){}} /* v006: 保全書き出しにも鍵を入れない（読めない壊れた内容は救出のためそのまま） */
 const blob=new Blob([text||""],{type:"application/json"});
 const name="MYLIFE_preserve_"+backupFileStamp()+"_"+APP_VERSION+".json";
 const file=new File([blob],name,{type:"application/json"});
 if(navigator.canShare&&navigator.canShare({files:[file]})){
  navigator.share({files:[file]}).then(()=>toast("保全用に書き出しました")).catch(()=>toast("書き出しをキャンセルしました"));
 }else{
  const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000);
  toast("保全用に書き出しました");
 }
}
async function copyBackup(){
 if(window.__TEMP_MODE){tempModeBlock();return}
 const saved=save();
 const counts=backupCounts(data);
 copyText(backupJSON(),()=>{try{addBackupGeneration(backupJSON())}catch(e){}data.lastBackupAt=new Date().toISOString();save();render();showBackupCountsPopup("バックアップをコピーしました",counts,"食事写真は容量のため含まれません（復元で写真は戻りません）。復元したときに、この件数と比べます。")});
 if(!saved)warnToast("バックアップはコピーしましたが、アプリ内の保存に失敗したため「最終バックアップ日時」は記録されていません。");
 render();
}
async function applyImport(text){
 let obj;try{obj=JSON.parse(text)}catch(e){try{quarantineBrokenData(text,e,"復元")}catch(_){}warnToast("ファイルを読み込めません（JSONではありません）。元の内容は隔離して残しました");return}
 if(!obj||obj.format!=="mylife-rebuild-backup"||!obj.data){try{quarantineBrokenData(text,"バックアップの形が正しくない","復元")}catch(_){}warnToast("MY LIFE のバックアップファイルではありません。元の内容は隔離して残しました");return}
 const backupErr=validateBackupData(obj.data);
 if(backupErr){try{quarantineBrokenData(text,backupErr,"復元")}catch(_){}warnToast("バックアップの内容が不正なため、復元を中止しました。\n理由："+backupErr+"\n現在のデータはそのままです。元の内容は隔離して残しました。");return}
 const summary=obj.summary&&typeof obj.summary==="object"?obj.summary:null;
 const expected=summary&&summary.counts&&typeof summary.counts==="object"?summary.counts:backupCounts(obj.data);
 const hashOk=summary&&summary.hash?backupHash(obj.data)===summary.hash:null;
 if(summary&&summary.counts&&typeof summary.counts==="object"){
  const __actualCounts=backupCounts(obj.data);
  const __countDiffs=Object.keys(BACKUP_COUNT_LABELS).filter(k=>(Number(summary.counts[k])||0)!==(Number(__actualCounts[k])||0));
  if(__countDiffs.length){try{quarantineBrokenData(text,"件数が中身と合わない","復元")}catch(_){}warnToast("バックアップの件数が中身と合いません（"+__countDiffs.map(k=>BACKUP_COUNT_LABELS[k]).join("・")+"）。\nファイルが途中で壊れている可能性があるため、復元を中止しました。\n現在のデータはそのままです。元の内容は隔離して残しました。");return}
 }
 if(hashOk===false){try{quarantineBrokenData(text,"照合番号が中身と合わない","復元")}catch(_){}warnToast("バックアップの中身が、保存したときの照合番号と合いません。\nファイルが途中で壊れている可能性があるため、復元を中止しました。\n現在のデータはそのままです。元の内容は隔離して残しました。");return}
 const checkNote=hashOk===true?"中身の照合番号も合っています。":"古いバックアップのため、照合番号はありません。件数で比べます。";
 if(!cfm("この内容で復元します。\n\n"+backupCountsText(expected)+"\n\n"+checkNote+"\n現在のデータをすべて置き換えます。復元前の記録は、この端末の中に控えとして残ります。よろしいですか？",()=>applyImport(text)))return;
 if(!(await stashBeforeRestore())&&!cfm("端末の中に控えを残せませんでした（容量不足の可能性があります）。控えなしで復元を続けますか？",()=>applyImport(text)))return;
 const __keepKeys={notifyKey:data.notifyKey||"",linkKey:data.linkKey||""};
 try{if(!__keepKeys.notifyKey)__keepKeys.notifyKey=localStorage.getItem(STORAGE_KEYS.notifyKey)||"";if(!__keepKeys.linkKey)__keepKeys.linkKey=localStorage.getItem(STORAGE_KEYS.linkKey)||""}catch(e){}
 const __wasLoadFailed=!!window.__LOAD_FAILED; /* v896: 読み込み失敗時でも、検証済み復元だけは保存できる */
 data=obj.data;delete data.notifyKey;delete data.linkKey;
 if(typeof vaultLock==="function")vaultLock(); /* v904: 開錠中メモリ（旧項目・旧鍵）を復元先へ持ち越さない。持ち越すと次の保存で復元先の暗号文を旧鍵で上書きし開けなくなる */
 if(__keepKeys.notifyKey)data.notifyKey=__keepKeys.notifyKey;
 if(__keepKeys.linkKey)data.linkKey=__keepKeys.linkKey;
 ensureFields();
 if(__wasLoadFailed){window.__LOAD_FAILED=false;window.__BOOT_LOCAL_VALID=true}
 window.__SAVE_GUARD_ALLOW_ONCE=true;const saved=save();window.__SAVE_GUARD_ALLOW_ONCE=false;
 if(!saved&&__wasLoadFailed)window.__LOAD_FAILED=true;
 const actual=backupCounts(data);
 /* 初期フォルダ追加などの移行で増える分は「件数が違う」警告にしない。
    復元前データに同じ正規化・移行を掛けた複製の件数を期待値にする。
    ファイル自体の壊れは summary 件数・照合番号の検査で先に止めている */
 let __expectedAfter=expected;
 {const __cur=data;try{data=JSON.parse(JSON.stringify(obj.data));ensureFields();__expectedAfter=backupCounts(data)}catch(e){__expectedAfter=expected}data=__cur}
 const diffs=Object.keys(BACKUP_COUNT_LABELS)
  .filter(k=>(Number(__expectedAfter[k])||0)!==(Number(actual[k])||0))
  .map(k=>BACKUP_COUNT_LABELS[k]+"：バックアップ "+(Number(expected[k])||0)+"件 → 復元後 "+(Number(actual[k])||0)+"件");
 if(saved){data.lastRestoreAt=new Date().toISOString();save();syncAllScheduleNotify();syncWaterNotify();syncDailyNotify();syncMoneyNotify()}
 render();
 if(!saved){
  showBackupCountsPopup("復元を保存できませんでした",actual,"保存に失敗したため、変更は取り消されています。もう一度試してください。");
 }else if(diffs.length){
  showBackupCountsPopup("復元しましたが、件数が違います",actual,"違うところ\n"+diffs.join("\n")+"\n\n復元前の控えは端末の中に残っています。");
 }else if(hashOk===true){
  showBackupCountsPopup("復元が完了しました。完全一致です",actual,"バックアップしたときの件数と、すべて同じです。\n中身の照合番号も合っています。");
 }else{
  showBackupCountsPopup("復元が完了しました。件数が一致しました",actual,"バックアップの中の件数と、すべて同じです。\n古いバックアップのため、照合番号での確認はありません。");
 }
}
/* v8.4.0: 復元前の控えはダウンロード画面を出さず、端末の中（localStorage）に残す */
/* v896: 控え潰れ防止。空・大幅減少の内容で既存の良品の控えを上書きしない（既存を残してtrue） */
function stashGuarded(key,text){
 try{
  window.__LAST_STASH_REASON="";
  let incomingObj=null;try{incomingObj=JSON.parse(text)}catch(e){window.__LAST_STASH_REASON="控えの内容が途中で切れています";return false}
  if(!incomingObj||incomingObj.format!=="mylife-rebuild-backup"||!incomingObj.data||typeof incomingObj.data!=="object"||Array.isArray(incomingObj.data)){window.__LAST_STASH_REASON="控えの形が正しくありません";return false}
  const existingRaw=localStorage.getItem(key);
  const __verify=backupGenerationVerify(incomingObj,text);
  if(!__verify.ok){window.__LAST_STASH_REASON=__verify.reason||"控えの検証に失敗しました";return false} /* 未検証データで正常な控えを上書きしない */
  if(existingRaw){let existing=null,incoming=null;try{existing=JSON.parse(existingRaw)}catch(e){}try{incoming=JSON.parse(text)}catch(e){}
   if(existing&&incoming&&typeof cloudBackupGuardReason==="function"&&cloudBackupGuardReason(incoming,existing))return true;}
  try{localStorage.setItem(key,text)}
  catch(e){ /* v928: 容量不足で更新が止まらないよう、古い監査ソースと古い世代（最新1世代は残す）を空けて1回だけ再試行 */
   try{localStorage.removeItem(STORAGE_KEYS.auditPrevSource)}catch(_){}
   try{const __g=JSON.parse(localStorage.getItem(STORAGE_KEYS.backupGenerations)||"[]");if(Array.isArray(__g)&&__g.length>1)localStorage.setItem(STORAGE_KEYS.backupGenerations,JSON.stringify(__g.slice(0,1)))}catch(_){}
   try{localStorage.setItem(key,text)}
   catch(e2){window.__LAST_STASH_REASON="端末内の保存容量が不足しています（控えを置く空きがありません）";return false}
  }
  try{addBackupGeneration(text)}catch(e){}
  return true;
 }catch(e){window.__LAST_STASH_REASON=String((e&&e.message)||e||"控えの保存に失敗しました");return false}
}
async function stashBeforeRestore(){return stashGuarded(STORAGE_KEYS.beforeRestore,backupJSON())}
function beforeRestoreInfo(){
 try{
  const raw=localStorage.getItem(STORAGE_KEYS.beforeRestore);
  if(!raw)return null;
  const obj=JSON.parse(raw);
  if(!obj||obj.format!=="mylife-rebuild-backup"||!obj.data)return null;
  return obj;
 }catch(e){return null}
}
function beforeRestoreHTML(){
 const info=beforeRestoreInfo();
 if(!info)return "";
 const when=info.exportedAt?dateTimeLabel(info.exportedAt):"";
 return '<p class="muted u-mt12" >復元前の控えが端末の中にあります'+(when?"（"+esc(when)+"）":"")+'。復元を間違えたら、ここから戻せます。</p>'
  +'<button class="btn full" onclick="restoreBeforeRestore()">復元前の控えに戻す</button>';
}
function restoreBeforeRestore(){
 const info=beforeRestoreInfo();
 if(!info){toast("復元前の控えが見つかりませんでした");render();return}
 applyImport(JSON.stringify(info));
}
function beforeUpdateInfo(){
 try{const raw=localStorage.getItem(STORAGE_KEYS.beforeUpdate);if(!raw)return null;const obj=JSON.parse(raw);return obj&&obj.format==="mylife-rebuild-backup"&&obj.data?obj:null}catch(e){return null}
}
function beforeUpdateHTML(){
 const info=beforeUpdateInfo();if(!info)return "";
 const when=info.exportedAt?dateTimeLabel(info.exportedAt):"";
 return '<p class="muted u-mt12">更新前の控えが端末の中にあります'+(when?"（"+esc(when)+"）":"")+'。記録が消えたら、ここから戻せます。</p>'
  +'<button class="btn full" onclick="restoreBeforeUpdate()">更新前の控えに戻す</button>';
}
function restoreBeforeUpdate(){
 const info=beforeUpdateInfo();
 if(!info){toast("更新前の控えが見つかりませんでした");render();return}
 applyImport(JSON.stringify(info));
}
function importBackup(input){
 const file=input.files[0];if(!file)return;
 file.text().then(applyImport).catch(()=>warnToast("読み込みに失敗しました"));
}
function pasteImport(id){const v=($(id||"paste-backup")||{}).value?.trim()||"";if(!v){warnToast("バックアップを貼り付けてください");return}applyImport(v)}
/* ---------- 初期化 ---------- */
function ensureFields(){
 data=normalizeData(data);
 if(!data.memoSettings||typeof data.memoSettings!=="object")data.memoSettings={};
 /* 文字の大きさは現行データでも毎回そろえる（旧 normal=普通／large=大きい、不明な値は普通） */
 if(!data.display||typeof data.display!=="object")data.display={};
 data.display.fontScale=normalizeFontScale(data.display.fontScale);
 migrateData();
}
/* v10.5.0: マイグレーションをデータ形式の版ごとに分ける。
   版が上がるたびに、ここへ「if(version<N){...}」を追加していく。
   既存の移行（〜v10.4.1の初期値補完等）は schemaVersion 2 への移行として一度だけ実行する。
   ただし初期値の補完は冪等なものが多いため、復元直後など版が古いデータでは必ず実行される。 */
function ensureAmazonExpenseCategory(){
 if(!Array.isArray(data.expenseCats))data.expenseCats=[];
 if(data.expenseCats.some(c=>c&&String(c.name||"").trim().toLowerCase()==="amazon"))return;
 data.expenseCats.push({id:data.expenseCats.some(c=>c&&c.id==="exp-amazon")?uid():"exp-amazon",name:"Amazon",icon:"🛒",color:"var(--cat-blue)",archived:false});
}
/* v10.28.199: 「家賃管理費」を追加し、旧「家賃」「管理費」は非表示にする（記録・カテゴリは消さない）。
   「家賃管理費」が無いときだけ一度行うので、後から旧カテゴリを表示に戻しても元に戻らない。 */
function ensureYachinKanriCategory(){
 if(!Array.isArray(data.expenseCats))data.expenseCats=[];
 if(data.expenseCats.some(c=>c&&c.name==="家賃管理費"))return;
 const rent=data.expenseCats.find(c=>c&&c.name==="家賃"),kanri=data.expenseCats.find(c=>c&&c.name==="管理費");
 const id=data.expenseCats.some(c=>c&&c.id==="exp-yachin-kanri")?uid():"exp-yachin-kanri";
 const at=rent?data.expenseCats.indexOf(rent):0;
 data.expenseCats.splice(at>=0?at:0,0,{id,name:"家賃管理費",icon:"🏠",color:"var(--cat-red)",archived:false});
 const oldIds=[rent,kanri].filter(Boolean).map(c=>c.id);
 for(const c of [rent,kanri])if(c)c.archived=true;
}
/* v10.28.203: 過去の軽作業の記録を、1時間75kcalの計算に直す。軽作業の記録だけが対象で、元のカロリーは kcalOld に残す。
   一度行ったら二度と行わない（印は data.lightWorkKcalDone）。古いバックアップを復元したときは、もう一度だけ行う。 */
function migrateLightWorkKcal(){
 if(data.lightWorkKcalDone)return;
 let n=0;
 for(const e of (Array.isArray(data.exLogs)?data.exLogs:[])){
  if(!e||typeof e!=="object")continue;
  const t=byId(data.exTypes||[],e.typeId);
  if(!t||!isLightWorkType(t))continue;
  const k=Math.round((Number(e.minutes)||0)/60*75);
  if(e.kcal!==k){if(e.kcalOld===undefined)e.kcalOld=e.kcal;e.kcal=k;n++}
 }
 data.lightWorkKcalDone=true;
 if(n)setTimeout(()=>{try{toast("軽作業の記録 "+n+"件を、1時間75kcalの計算に直しました")}catch(e){}},1500);
}
function removeDefaultFixFolder(){
 if(!Array.isArray(data.folders))return;
 const targets=data.folders.filter(f=>f&&!f.deletedAt&&(f.id==="default-folder-fix"||(!f.parentId&&folderScope(f)==="memo"&&(f.name==="muse専用 修正依頼"||f.name==="修正依頼"))));
 if(!targets.length)return;
 const targetIds=new Set(targets.map(f=>f.id));
 const hasChild=data.folders.some(f=>f&&!f.deletedAt&&targetIds.has(f.parentId));
 const hasItem=["notes","contacts"].some(k=>Array.isArray(data[k])&&data[k].some(x=>x&&!x.deletedAt&&targetIds.has(x.folderId)));
 if(hasChild||hasItem)return;
 data.folders=data.folders.filter(f=>!targetIds.has(f.id));
}
function migrateData(){data.defaultListsDone=true;data.defaultContactFoldersDone=true;
 normalizeTransactionAmounts();
 ensureAmazonExpenseCategory();
 migrateLightWorkKcal();
 ensureYachinKanriCategory();
 const version=Number(data.schemaVersion)||0;
 if(version<2){
  migrateDefaults();
  data.schemaVersion=2;
 }
 if(version<3){
  migrateBreakfastSet();
  data.schemaVersion=3;
 }
 if(version<4){
  
  data.schemaVersion=4;
 }
 if(version<5){
  migrateTobaccoCategoryIcon();
  data.schemaVersion=5;
 }
 if(version<6){
  removeDefaultFixFolder();
  data.schemaVersion=6;
 }
 /* 現行版（6以上）のデータでは移行を再実行しない。
    新しい初期値や形式変更は、DATA_SCHEMA_VERSIONを上げてここに追加する。 */
}
function normalizeTransactionAmounts(){
 if(!Array.isArray(data.transactions))return;
 data.transactions.forEach(t=>{if(!t)return;const n=Number(t.amount);t.amount=Number.isFinite(n)?Math.round(Math.abs(n)):0;});
}

/* v10.10.4: タバコカテゴリのアイコンが星（手作りカテゴリの初期値）なら🚬にそろえる。
   ユーザーが別のアイコンに変えている場合は触らない。 */
function migrateTobaccoCategoryIcon(){
 if(!Array.isArray(data.expenseCats))return;
 data.expenseCats.forEach(c=>{
  if(c&&String(c.name||"").trim()==="タバコ"&&["","⭐","⭐️","★","☆"].includes(String(c.icon||"").trim()))c.icon="🚬";
 });
}
/* v10.5.2: 「水 1杯」を記録の水分キーワードとして一度だけ登録する。
   空白の有無だけ違う既存の言葉があれば重複させず、その言葉を水分用にそろえる。
   登録後にユーザーが削除した場合は、版が進んでいるため復活しない。 */

/* v10.5.1: ハム1枚と朝ごはんセット（白米100g・目玉焼き・ハム1枚）を一度だけ追加する。
   既存の「朝ごはん」が初期値のまま（300kcalの1点）なら中身を3点に置き換え、
   ユーザーが編集したセットは壊さず、別名のセットを追加する。 */
function migrateBreakfastSet(){
 const ensureFood=(name,kcal,unit,preferredId)=>{
  let f=data.foods.find(x=>x.name===name&&!x.archived)||data.foods.find(x=>x.name===name);
  if(!f){
   const id=preferredId&&!data.foods.some(x=>x.id===preferredId)?preferredId:uid();
   f={id,name,kcal,unit,group:"食べ物",per100:name==="白米100g",archived:false};
   data.foods.push(f);
  }else if(f.archived)f.archived=false;
  return f;
 };
 const rice=ensureFood("白米100g",156,"100g","food0");
 const egg=ensureFood("目玉焼き",90,"1個","food10");
 const ham=ensureFood("ハム1枚",25,"1枚","food16");
 const items=[rice,egg,ham].map(f=>({foodId:f.id,name:f.name,kcal:Number(f.kcal)||0,qty:1}));
 const isBreakfastItems=set=>Array.isArray(set.items)&&set.items.length===3
  &&set.items.every((it,i)=>it&&it.name===items[i].name);
 if(data.mealSets.some(isBreakfastItems))return;
 const breakfast=data.mealSets.find(s=>s.name==="朝ごはん");
 const isPlaceholder=breakfast&&Array.isArray(breakfast.items)&&breakfast.items.length===1
  &&breakfast.items[0]&&!breakfast.items[0].foodId
  &&breakfast.items[0].name==="朝ごはん"&&Number(breakfast.items[0].kcal)===300;
 if(breakfast&&isPlaceholder){breakfast.items=items;return}
 if(!breakfast){
  const id=!data.mealSets.some(s=>s.id==="set-asagohan")?"set-asagohan":uid();
  data.mealSets.push({id,name:"朝ごはん",items});
  return;
 }
 if(!data.mealSets.some(s=>s.name==="朝ごはん（白米・目玉焼き・ハム）"))
  data.mealSets.push({id:uid(),name:"朝ごはん（白米・目玉焼き・ハム）",items});
}
function migrateDefaults(){
 /* v3.0.0: PASMO口座と交通費カテゴリを「無ければ追加」で移行 */
 if(!data.accounts.some(a=>a.id==="pasmo"||a.name==="PASMO"))
  data.accounts.push({id:"pasmo",name:"PASMO",icon:"🚃",color:"var(--cat-green)",initial:0,archived:false});
 if(!data.expenseCats.some(c=>c.name==="交通費"))
  data.expenseCats.splice(Math.max(0,data.expenseCats.findIndex(c=>c.name==="雑費")),0,{id:uid(),name:"交通費",icon:"🚃",color:"var(--cat-green)",archived:false});
 /* v1.2.0: スーパーのチャージ先口座と買い物リストを「無ければ追加」で移行 */
 for(const acc of[
  {id:"gyomu",name:"業務スーパー",icon:"🏪",color:"var(--cat-green)",initial:0,archived:false},
  {id:"ecos",name:"エコス",icon:"🛒",color:"var(--cat-teal)",initial:0,archived:false}]){
  if(!data.accounts.some(a=>a.id===acc.id||a.name===acc.name))data.accounts.push(acc);
 }
 if(!data.shoppingCart||typeof data.shoppingCart!=="object"||!Array.isArray(data.shoppingCart.items))
  data.shoppingCart={items:[],accountId:"paypay"};
 /* v1.0.2: デフォルト食品・セットを「無ければ追加」で移行（既存記録は壊さない） */
 const drinkRe=/牛乳|ジュース|お茶|コーヒー|紅茶|飲み物|水|スープ|味噌汁|みそ汁/;
 for(const f of data.foods)if(!f.group)f.group=/牛乳|ジュース|お茶|コーヒー|紅茶|飲み物/.test(f.name)?"飲み物":"食べ物";
 const misoOld=data.foods.find(f=>f.name==="みそ汁");
 const misoNew=data.foods.find(f=>f.name==="味噌汁");
 if(misoOld&&!misoNew){misoOld.name="味噌汁";misoOld.kcal=40}
 else if(misoOld&&misoNew)misoOld.archived=true;
 const addFood=(name,kcal,unit,per100,preferredId,group)=>{
  let f=data.foods.find(x=>x.name===name);
  if(!f){
   const id=preferredId&&!data.foods.some(x=>x.id===preferredId)?preferredId:uid();
   f={id,name,kcal,unit,group:group||"食べ物",per100:!!per100,archived:false};data.foods.push(f);
  }else{
   if(per100)f.per100=true;
   if(!f.group)f.group=group||"食べ物";
  }
  return f;
 };
 /* v1.7.5: ご飯234kcalを削除（非表示）、白米のグラム表記をgに統一 */
 for(const f of data.foods){if(f.name==="ご飯"&&f.kcal===234)f.archived=true;if(f.name==="白米100グラム")f.name="白米100g";if(f.name==="白米150グラム")f.name="白米150g"}
 for(const s of data.mealSets)for(const it of s.items){if(it.name==="白米150グラム")it.name="白米150g";if(it.name==="白米100グラム")it.name="白米100g"}
 addFood("白米100g",156,"100g",true);
 const hakumai150=addFood("白米150g",234,"150g",false);
 const miso=addFood("味噌汁",40,"1杯",false);
 /* v9.1.0: 食品5品を「無ければ追加」で移行。旧「食パン」は6枚切りだったので、
    初期値のままなら名前だけ寄せてIDと既存記録を保つ。 */
 const bread6=data.foods.find(f=>f.name==="食パン6枚切り1枚");
 const oldBread=data.foods.find(f=>f.name==="食パン"&&Number(f.kcal)===158&&f.unit==="6枚切り1枚");
 if(oldBread&&!bread6){oldBread.name="食パン6枚切り1枚";oldBread.unit="1枚";oldBread.group="食べ物"}
 else if(oldBread&&bread6)oldBread.archived=true;
 addFood("茹でたラーメン",340,"麺1玉（約230g）",false,"food9");
 addFood("目玉焼き",90,"1個",false,"food10");
 addFood("食パン6枚切り1枚",158,"1枚",false,"food2");
 addFood("食パン8枚切り1枚",119,"1枚",false,"food11");
 addFood("むね肉100g",108,"皮なし",false,"food12");
 /* v9.2.1: 缶コーヒーを飲み物に「無ければ追加」で移行 */
 addFood("缶コーヒー",60,"1本",false,"food13","飲み物");
 /* v9.2.2/v9.2.3: 紙コップのコーヒー2品（紙コップ1杯は約180ml）。
    旧名の初期食品はIDを保ったまま「B〜」に改名し、無ければ追加する。 */
 for(const f of data.foods){
  if(f.id==="food14"&&f.name==="ブラックコーヒー（紙コップ）"&&!data.foods.some(x=>x.name==="Bブラックコーヒー"))f.name="Bブラックコーヒー";
  if(f.id==="food15"&&f.name==="カフェオレ（紙コップ）"&&!data.foods.some(x=>x.name==="Bカフェオレ"))f.name="Bカフェオレ";
 }
 addFood("Bブラックコーヒー",7,"紙コップ1杯（約180ml）",false,"food14","飲み物");
 addFood("Bカフェオレ",70,"紙コップ1杯（約180ml）",false,"food15","飲み物");
 for(const f of data.foods)if(f.name==="作業所Bお弁当")f.archived=true;
 /* v1.8.0: 晩御飯を晩ごはんに改名（朝ごはんと表記を揃える） */
 for(const s of data.mealSets){if(s.name==="晩御飯")s.name="晩ごはん";for(const it of s.items)if(it.name==="晩御飯")it.name="晩ごはん"}
 const addSet=(name,items)=>{if(!data.mealSets.some(s=>s.name===name))data.mealSets.push({id:uid(),name,items})};
 addSet("朝ごはん",[{foodId:"",name:"朝ごはん",kcal:300,qty:1}]);
 addSet("晩ごはん",[{foodId:"",name:"晩ごはん",kcal:500,qty:1}]);
 addSet("作業所B弁当",[
  {foodId:"",name:"お弁当",kcal:500,qty:1},
  {foodId:hakumai150.id,name:"白米150g",kcal:234,qty:1},
  {foodId:miso.id,name:"味噌汁",kcal:40,qty:1}]);
 /* v7.4.1: 初期セット「作業所B弁当」の食品IDずれを修正。
    旧初期値では白米150gが食パン(food2)、味噌汁がカップ麺(food7)を指していた。
    名前とkcalが食品マスターと完全一致し、現在のID先の名前が違う場合だけ、
    名前が一致する食品のIDへ寄せる（ユーザーが編集した項目は壊さない）。
    セットから作られた食事記録・食事下書きも同じ条件で直す。 */
 const fixFoodIdMismatch=items=>{
  if(!Array.isArray(items))return;
  for(const it of items){
   if(!it||!it.foodId||typeof it.name!=="string")continue;
   const cur=data.foods.find(f=>f.id===it.foodId);
   if(cur&&cur.name===it.name)continue;
   const match=data.foods.find(f=>f.name===it.name&&Number(f.kcal)===Number(it.kcal));
   if(match)it.foodId=match.id;
  }
 };
 for(const set of data.mealSets)fixFoodIdMismatch(set.items);
 for(const meal of data.meals)fixFoodIdMismatch(meal.items);
 if(data.drafts&&typeof data.drafts==="object"&&data.drafts.meal&&data.drafts.meal.form)
  fixFoodIdMismatch(data.drafts.meal.form.items);
 /* v5.2.2: 初期設定ガイド・実機確認・朝の確認を「無ければ追加」で移行 */
setupGuideData();morningChecksData();
 /* v5.3.0: 生活保護費の内訳を「無ければ追加」で移行 */
 hogoSettings();
 /* 返済・貯金は個人の目安だけ。家計簿カテゴリや残高へ連動させない */
 debtData();savingsData();
 /* v5.6.0: 弁当提案・引き落とし・睡眠を「無ければ追加」で移行 */
 bentoDismissedData();
 data.debits=debitsData().filter(x=>x&&typeof x==="object"&&typeof x.name==="string"&&x.name);
 for(const d of data.debits){
  if(!d.id)d.id=uid();
  d.day=Math.min(31,Math.max(1,Math.round(Number(d.day))||1));
  d.amount=Math.max(0,Math.round(Number(d.amount))||0);
  if(typeof d.accountId!=="string"||!byId(data.accounts,d.accountId))d.accountId="bank";
 }
 /* v5.1.2: 残高案内を一度だけ出すための記録を「無ければ追加」で移行 */
 if(typeof data.balanceGuideDone!=="boolean")data.balanceGuideDone=false;
 /* v4.6.0: 固定費提案の見送り記録を「無ければ追加」で移行 */
 if(!data.fixedDismissed||typeof data.fixedDismissed!=="object"||Array.isArray(data.fixedDismissed))data.fixedDismissed={};
 /* v4.4.0: 水分の記録を「無ければ追加」で移行 */
 if(!data.water||typeof data.water!=="object"||Array.isArray(data.water))data.water={};
 /* v4.0.0: いつもの記録・文字サイズ設定を「無ければ追加」で移行（空配列はユーザーの削除として保持） */
 if(!Array.isArray(data.quickRecords))data.quickRecords=[];
 if(!data.display||typeof data.display!=="object")data.display={fontScale:"normal"};
 data.display.fontScale=normalizeFontScale(data.display.fontScale);
 /* v5.8.0: よく使う順・下書き・夜の自動ダークを「無ければ追加」で移行 */
 if(typeof data.display.autoNightDark!=="boolean")data.display.autoNightDark=true;
 /* v5.8.0: 片手モード（初期値は左利き寄り）・動きを減らす・お気に入りピンを「無ければ追加」で移行 */
 if(!["left","right","normal"].includes(data.display.handMode))data.display.handMode="left";
 if(typeof data.display.reduceMotion!=="boolean")data.display.reduceMotion=false;
 /* v6.4.0: 有酸素の種目「軽作業」を「無ければ追加」で移行 */
 if(!data.exTypes.some(t=>t.id==="light_work"||t.name==="軽作業")){
  let idx=-1;
  data.exTypes.forEach((t,i)=>{if(t.kind==="cardio")idx=i});
  data.exTypes.splice(idx+1,0,{id:"light_work",name:"軽作業",kind:"cardio",met:1.5,part:"座っての軽い作業",archived:false});
 }
 /* v6.3.0: メモ帳で最後に開いていた面を「無ければ追加」で移行 */
 if(!["memo","list"].includes(data.display.memoTodoSide))data.display.memoTodoSide="memo"; /* 旧todoはmemoへ */
 /* v7.1.0: プロフィールの県・市と天気キャッシュを「無ければ追加」で移行 */
 if(!data.profile||typeof data.profile!=="object")data.profile={};
 if(typeof data.profile.prefecture!=="string")data.profile.prefecture="";
 if(typeof data.profile.city!=="string")data.profile.city="";
 if(data.weatherCache!==null&&data.weatherCache!==undefined&&!weatherCacheData())data.weatherCache=null;
 if(data.weatherCache===undefined)data.weatherCache=null;
 /* v6.7.0: スライド切替（初期値はオン）を「無ければ追加」で移行 */
 if(typeof data.display.swipeNav!=="boolean")data.display.swipeNav=true;
 if(!Array.isArray(data.homePins))data.homePins=[];
 data.homePins=data.homePins.filter(id=>PIN_ITEMS.some(x=>x[0]===id));
 /* v10.30.0: ホーム表示設定（無ければ追加・壊れていれば既定に戻す。旧バックアップでも壊れない） */
 if(typeof homeLayout==="function")data.homeLayout=homeLayout();
 if(!data.usage||typeof data.usage!=="object"||Array.isArray(data.usage))data.usage={};
 for(const k in data.usage)if(!data.usage[k]||typeof data.usage[k]!=="object"||Array.isArray(data.usage[k]))data.usage[k]={};
 if(!data.drafts||typeof data.drafts!=="object"||Array.isArray(data.drafts))data.drafts={};
 for(const k in data.drafts){
  /* v931: mmEditByIdはメモidごとの入れ物（空=下書きなし）。丸ごと消すと本物のメモ下書きまで消えるため中身だけ掃除する */
  if(k==="mmEditById"){
   if(!data.drafts[k]||typeof data.drafts[k]!=="object"||Array.isArray(data.drafts[k])){delete data.drafts[k];continue}
   for(const id in data.drafts[k])if(!data.drafts[k][id]||typeof data.drafts[k][id]!=="object"||!data.drafts[k][id].form||typeof data.drafts[k][id].form!=="object")delete data.drafts[k][id];
  }else if(!data.drafts[k]||typeof data.drafts[k]!=="object"||!data.drafts[k].form||typeof data.drafts[k].form!=="object")delete data.drafts[k];
 }
 /* v10.2.13: 既存フォルダの用途を振り分ける。連絡先が入っているフォルダと
    「連絡帳」フォルダ（とその子）は連絡帳用、それ以外はメモ用。
    フォルダや中身は消さず、表示先だけを分ける。 */
 {
  const contactFolderIds=new Set();
  const addChain=id=>{for(const f of folderChain(id))contactFolderIds.add(f.id)};
  for(const c of data.contacts)if(c.folderId)addChain(c.folderId);
  for(const f of data.folders)if(!f.parentId&&f.name==="連絡帳")contactFolderIds.add(f.id);
  let changed=true;
  while(changed){changed=false;
   for(const f of data.folders)if(!contactFolderIds.has(f.id)&&contactFolderIds.has(f.parentId)){contactFolderIds.add(f.id);changed=true}}
  for(const f of data.folders)
   if(f.scope!=="memo"&&f.scope!=="contacts")f.scope=contactFolderIds.has(f.id)?"contacts":"memo";
 }
 /* v3.0.0: 最上位メモも可のため migrateTopNotes は呼ばない */
 migrateTopContacts();
 /* v1.4.0: 予定の種類「ふつう」と祭日スキップ設定を「無ければ追加」で移行 */
 if(!data.schedCats.some(c=>c.name==="ふつう"))data.schedCats.unshift({id:uid(),name:"ふつう",icon:"📌",color:"var(--cat-gray)",countdown:false,archived:false});
 for(const s of data.schedules){if(typeof s.skipHolidays!=="boolean")s.skipHolidays=false;
  if(typeof s.allDay!=="boolean")s.allDay=false;if(typeof s.color!=="string")s.color="";if(!s.endDate)s.endDate=s.date}
 /* v1.4.0: 予定の種類「注射💉」を「無ければ追加」で移行 */
 if(!data.schedCats.some(c=>c.name==="注射"))data.schedCats.splice(2,0,{id:uid(),name:"注射",icon:"💉",color:"var(--cat-teal)",countdown:true,archived:false});
 /* v1.4.0: フォルダ並び順と★評価を「無ければ追加」で移行 */
 for(const f of data.folders){
  if(typeof f.sortOrder!=="number"){
   const sibs=data.folders.filter(x=>x!==f&&(x.parentId||"")===(f.parentId||"")&&typeof x.sortOrder==="number");
   f.sortOrder=sibs.length?Math.max(...sibs.map(x=>x.sortOrder))+1:0;
  }
  if(typeof f.stars!=="number")f.stars=0;
 }
 for(const n of data.notes)if(typeof n.stars!=="number")n.stars=0;
 for(const c of data.contacts)if(typeof c.stars!=="number")c.stars=0;
 /* v3.0.0: メモ帳設計への移行（既存のフォルダ・メモ・連絡先はそのまま） */
 memoSettings();
 for(const f of data.folders){
  if(typeof f.archived!=="boolean")f.archived=false;
  if(typeof f.locked!=="boolean")f.locked=false;
  if(!Array.isArray(f.tags))f.tags=[];
  if(typeof f.color!=="string")f.color="";
  if(typeof f.updatedAt!=="number")f.updatedAt=Date.now();
 }
 const noteOrderByFolder={};
 data.notes.forEach((n,i)=>{
  if(n.kind!=="list")n.kind="note";
  if(!Array.isArray(n.items))n.items=[];
  if(typeof n.pinned!=="boolean")n.pinned=false;
  if(typeof n.archived!=="boolean")n.archived=false;
  if(typeof n.locked!=="boolean")n.locked=false;
  if(!Array.isArray(n.tags))n.tags=[];
  if(typeof n.color!=="string")n.color="";
  if(typeof n.catId!=="string")n.catId="";
  if(typeof n.fromTpl!=="boolean")n.fromTpl=false;
  if(typeof n.updatedAt!=="number")n.updatedAt=Date.now()+i;
  if(typeof n.sortOrder!=="number"){
   const key=n.folderId||"";
   noteOrderByFolder[key]=(noteOrderByFolder[key]||0)+1;
   n.sortOrder=1000+noteOrderByFolder[key];
  }
  if(n.folderId&&!folderExists(n.folderId))n.folderId="";
  /* v914: メモの期限フィールドは完全削除（旧バックアップ・旧保存形からも除去） */
  delete n.due;delete n.dueTime;delete n.todoDone;
  if(typeof n.url!=="string")n.url="";
 });
 /* v914: 旧Todoデータは完全削除（テストデータのため保持しない） */
 delete data.todos;
 for(const c of data.contacts)if(typeof c.updatedAt!=="number")c.updatedAt=Date.now();
 /* v10.3.0: 連絡先に住所・営業時間・担当者を「無ければ追加」で移行 */
 for(const c of data.contacts)for(const k of["address","hours","person","url"])if(typeof c[k]!=="string")c[k]="";
 /* v10.3.14: 片道の運賃を「無ければ追加」で移行（往復は保存せず×2で表示） */
 for(const c of data.contacts)if(c.fareOneWay!==null&&(!Number.isFinite(Number(c.fareOneWay))||Number(c.fareOneWay)<=0))c.fareOneWay=null;else if(c.fareOneWay!==null)c.fareOneWay=Math.round(Number(c.fareOneWay));
 /* v10.3.0: 連絡帳のデフォルトフォルダを一度だけ追加する。
    同じ名前の連絡帳用フォルダ（ゴミ箱内含む）があれば重複させない。
    追加済みフラグを立てるので、ユーザーが後で消しても復活しない。 */
 if(data.defaultContactFoldersDone!==true){
  const defaults=[
   ["default-contact-hospital","病院"],
   ["default-contact-helper","ヘルパー事業所"],
   ["default-contact-houkan","訪問看護"],
   ["default-contact-sagyosho","作業所B"],
   ["default-contact-cityhall","市役所"],
   ["default-contact-super","スーパー"],
   ["default-contact-pharmacy","薬局"]];
  let order=data.folders.filter(f=>!f.parentId&&folderScope(f)==="contacts")
   .reduce((m,f)=>Math.max(m,typeof f.sortOrder==="number"?f.sortOrder:0),0);
  for(const [id,name] of defaults){
   if(data.folders.some(f=>f.id===id||(!f.parentId&&folderScope(f)==="contacts"&&f.name===name)))continue;
   order++;
   data.folders.push({id,name,parentId:"",scope:"contacts",deletedAt:null,stars:0,sortOrder:order,
    archived:false,locked:false,tags:[],color:"",updatedAt:Date.now()});
  }
  data.defaultContactFoldersDone=true;
 }
 /* v10.2.12: デフォルトのリスト7件を一度だけ追加する。
    既に同じ名前（絵文字つき・空白違い含む）のリストがあれば重複させない。
    追加済みフラグを立てるので、ユーザーが後で消しても復活しない。 */
 if(data.defaultListsDone!==true){
  const normTitle=t=>String(t||"").replace(/^[\s\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F]+/u,"").replace(/[\s　]+/g,"");
  const defaults=[
   ["default-list-shopping","買い物リスト"],
   ["default-list-want-to-do","やりたいこと リスト"],
   ["default-list-want","欲しいもの リスト"],
   ["default-list-movie","観たい映画 リスト"],
   ["default-list-drama","観たいドラマ リスト"],
   ["default-list-game","やりたいゲーム リスト"],
   ["default-list-app","開発したいアプリ リスト"]];
  let order=data.notes.filter(n=>!(n.folderId||"")).reduce((m,n)=>Math.max(m,typeof n.sortOrder==="number"?n.sortOrder:0),0);
  for(const [id,title] of defaults){
   if(data.notes.some(n=>n.id===id||(n.kind==="list"&&normTitle(n.title)===normTitle(title))))continue;
   order++;
   data.notes.push({id,folderId:"",title,body:"",html:"",kind:"list",items:[],url:"",stars:0,pinned:false,
    archived:false,locked:false,tags:[],color:"",catId:"",fromTpl:false,sortOrder:order,
    updatedAt:Date.now(),deletedAt:null});
  }
  data.defaultListsDone=true;
 }
 if(!Array.isArray(data.pendingSends))data.pendingSends=[];
}

/* ---------- v5.8.5: キーボード表示の判定（登録ボタン欄の重なり防止） ---------- */

/* v937 audit3残り移動: 設定・バックアップ・プロフ・連携（audit3.jsから無変更で移動） */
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
/* v11.0.7: アップデート記録の未読バッジ。読んだ版だけを端末内に覚え、記録データ・鍵・バックアップには入れない */
const UPDATE_HISTORY_SEEN_KEY="mylife-rebuild-v1-update-history-seen-version"; /* KEY+"-update-history-seen-version"（settings.jsはcore.jsより先に読まれるため文字列で持つ） */
function updateHistoryUnreadCount(){
 try{
  if(!Array.isArray(UPDATE_HISTORY)||!UPDATE_HISTORY.length)return 0;
  const seen=localStorage.getItem(UPDATE_HISTORY_SEEN_KEY)||"";
  if(!seen)return 1;
  const idx=UPDATE_HISTORY.findIndex(r=>r[1]===seen);
  return idx<0?1:idx;
 }catch(e){return 0}
}
function updateHistoryBadgeHTML(){
 const n=updateHistoryUnreadCount();
 return n?'<span class="menubadge update-history-badge" aria-label="未読'+n+'件">'+(n>9?"9+":n)+'</span>':"";
}
function markUpdateHistoryRead(el){
 if(el&&!el.open)return;
 try{localStorage.setItem(UPDATE_HISTORY_SEEN_KEY,APP_VERSION)}catch(e){}
 try{document.querySelectorAll(".update-history-badge").forEach(b=>b.remove())}catch(e){}
}
function updateHistoryHTML(){
 let h='<details class="acc" ontoggle="markUpdateHistoryRead(this)"><summary>アップデート記録'+updateHistoryBadgeHTML()+helpBtn("updateHistory")+'</summary><div class="inner">'+helpBox("updateHistory");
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
/* v976: app未入力で旧基準のままの端末だけ、2027年1月1日17:17確認分（使用35%・リセット1月7日8:57）へ一度だけ移行。入力済み・webは触らない */
function weeklyAppMigrateV3(){try{if(localStorage.getItem(KEY+"-weekly-app-v3"))return;const used=localStorage.getItem(KEY+"-weekly-app-used");const base=localStorage.getItem(KEY+"-weekly-app");const old=new Date(2026,11,30,0,45,0).getTime();const baseMs=base?new Date(base).getTime():old;if((used===null||used==="")&&baseMs===old){localStorage.setItem(KEY+"-weekly-app",new Date(2027,0,7,8,57,0).toISOString());localStorage.setItem(KEY+"-weekly-app-used","35");localStorage.setItem(KEY+"-weekly-app-used-at",new Date(2027,0,1,17,17,0).toISOString())}localStorage.setItem(KEY+"-weekly-app-v3","1")}catch(e){}}
function weeklyResetBase(kind){try{if(kind!=="web"&&!localStorage.getItem(KEY+"-weekly-app-v2")){localStorage.setItem(KEY+"-weekly-app",new Date(2026,11,30,0,45,0).toISOString());localStorage.setItem(KEY+"-weekly-app-v2","1")}if(kind!=="web")weeklyAppMigrateV3();const v=localStorage.getItem(KEY+"-weekly-"+kind);if(v)return new Date(v).getTime()}catch(e){}return kind==="web"?new Date(2026,11,28,22,36,0).getTime():new Date(2026,11,30,0,45,0).getTime()}
function weeklyTokenUsed(kind){try{if(kind!=="web")weeklyAppMigrateV3();const v=localStorage.getItem(KEY+"-weekly-"+kind+"-used");if(v===null||v==="")return null;const n=Number(v);return isFinite(n)&&n>=0&&n<=100?n:null}catch(e){return null}}
function weeklyTokenLabel(kind){const used=weeklyTokenUsed(kind);if(used===null)return "残りトークン：未確認（設定表示の使用割合を編集かコピペで入れてね）";let at="";try{const a=localStorage.getItem(KEY+"-weekly-"+kind+"-used-at");if(a){const d=new Date(a);if(!isNaN(d))at="・"+(d.getMonth()+1)+"月"+d.getDate()+"日"+d.getHours()+":"+String(d.getMinutes()).padStart(2,"0")+"入力"}}catch(e){}return "残りトークン：約"+Math.round(100-used)+"%（使用"+Math.round(used)+"%"+at+"）"}
function saveWeeklyTokenUsed(kind,used){try{if(used===null){localStorage.removeItem(KEY+"-weekly-"+kind+"-used");localStorage.removeItem(KEY+"-weekly-"+kind+"-used-at")}else{localStorage.setItem(KEY+"-weekly-"+kind+"-used",String(used));localStorage.setItem(KEY+"-weekly-"+kind+"-used-at",new Date().toISOString())}}catch(e){}}
function editWeeklyReset(kind){const cur=new Date(weeklyResetBase(kind));const curStr=cur.getFullYear()+"-"+String(cur.getMonth()+1).padStart(2,"0")+"-"+String(cur.getDate()).padStart(2,"0")+" "+String(cur.getHours()).padStart(2,"0")+":"+String(cur.getMinutes()).padStart(2,"0");const used=weeklyTokenUsed(kind);openTextPrompt({title:(kind==="web"?"web版":"アプリ版")+"の週間リセット日時",fields:[{id:"v",label:"日時（例 2026-12-28 22:36）",value:curStr},{id:"used",label:"使用割合%（設定表示の数字・空なら未確認）",value:used===null?"":String(Math.round(used))}]},vals=>{if(!vals){render();return}const d=new Date((vals.v||"").trim().replace(" ","T"));if(isNaN(d)){warnToast("日時を確認してください");render();return}const us=(vals.used||"").trim();let usedVal=null;if(us!==""){usedVal=Number(us.replace(/%$/,""));if(!isFinite(usedVal)||usedVal<0||usedVal>100){warnToast("使用割合は0〜100で入れてください");render();return}}try{localStorage.setItem(KEY+"-weekly-"+kind,d.toISOString())}catch(e){}saveWeeklyTokenUsed(kind,usedVal);render()})}
function pasteWeeklyReset(kind){openTextPrompt({title:"週間リセットの文を貼ってね",submitLabel:"読み取る",fields:[{id:"v",label:"貼り付け",type:"textarea"}]},vals=>{if(!vals){render();return}const v=vals.v||"";const m=v.match(/(\d{1,2})月(\d{1,2})日\s*(\d{1,2}):(\d{2})/);if(!m){warnToast("日時が見つかりません");render();return}const d=new Date(new Date().getFullYear(),Number(m[1])-1,Number(m[2]),Number(m[3]),Number(m[4]));try{localStorage.setItem(KEY+"-weekly-"+kind,d.toISOString())}catch(e){}let pm=v.match(/(\d{1,3}(?:\.\d+)?)\s*%\s*使用/)||v.match(/使用[^0-9]{0,6}(\d{1,3}(?:\.\d+)?)\s*%/)||v.match(/(\d{1,3}(?:\.\d+)?)\s*%\s*of\b[^\n]*limit/i);if(pm){const u=Number(pm[1]);if(isFinite(u)&&u>=0&&u<=100)saveWeeklyTokenUsed(kind,u)}else{const rm=v.match(/残り[^0-9]{0,6}(\d{1,3}(?:\.\d+)?)\s*%/);if(rm){const r=Number(rm[1]);if(isFinite(r)&&r>=0&&r<=100)saveWeeklyTokenUsed(kind,100-r)}}render()})}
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
/* 買い物メモ連携: 非公開repo my-data の link/queue.json と link/balances.json */
function saveLinkKey(){const before=currentLinkKey();saveKeyField("link-key","linkKey",STORAGE_KEYS.linkKey,"連携の鍵",v=>{if(v!==before)clearLinkKeyVerified()})}
function clearLinkKey(){clearKeyField("linkKey",STORAGE_KEYS.linkKey,"連携の鍵");if(!currentLinkKey())clearLinkKeyVerified()}
async function ghLink(method,path,obj){
 const key=cloudBackupKey();if(!cloudBackupOwnerOnly())return null; /* my-dataへの通信は鍵の所有者のみ */
 const r=await fetchWithTimeout("https://api.github.com/repos/mylifefreenow-web/my-data/contents/"+path,{method,headers:{Authorization:"Bearer "+key,Accept:"application/vnd.github+json","Content-Type":"application/json"},body:obj?JSON.stringify(obj):undefined},15000); /* v927: 連携通信の無期限待ち防止 */
 if(r.status===404&&method==="GET")return{missing:true}; /* v896: PUT404を成功扱いしない */
 const j=await r.json().catch(()=>null);if(!r.ok)throw new Error((j&&j.message)||r.status);return j;
}
function b64enc(t){return btoa(unescape(encodeURIComponent(t)))}
function b64dec(t){return decodeURIComponent(escape(atob(String(t||"").replace(/\n/g,""))))}
async function ghGetJSON(path){const j=await ghLink("GET",path);if(!j||j.missing)return{data:null,sha:null};return{data:JSON.parse(b64dec(j.content)),sha:j.sha}}
async function ghPutJSON(path,obj,sha,msg){const body={message:msg,content:b64enc(JSON.stringify(obj,null,2))};if(sha)body.sha=sha;return ghLink("PUT",path,body)}
async function testLink(){try{const ok=await verifyLinkKeyConnection();toast(ok?"接続できました":"接続できませんでした");render();return ok}catch(e){toast("接続できません: "+e.message);return false}}
let _linkBalTimer=null;
function scheduleLinkBalances(){if(!data||!data.linkKey)return;clearTimeout(_linkBalTimer);_linkBalTimer=setTimeout(()=>{writeLinkBalances().catch(()=>{})},4000)}
/* v896: お金連携の上書き防止。空・全ゼロで既存の非ゼロ残高を潰さない */
function linkBalancesGuardReason(balances,curData){
 const vals=Object.values(balances||{}).map(Number);
 if(!vals.length)return "口座が無いため連携残高を送りません";
 const curVals=curData&&curData.balances?Object.values(curData.balances).map(Number):[];
 if(curVals.some(v=>v!==0)&&vals.every(v=>v===0))return "全ゼロの連携残高で既存残高を上書きしません";
 return "";
}
async function writeLinkBalances(){
 if(!data.linkKey||window.__LOAD_FAILED||window.__TEMP_MODE)return false;
 const balances={};for(const a of data.accounts.filter(a=>!a.archived))balances[a.id]=balanceOf(a.id);
 const cur=await ghGetJSON("link/balances.json");
 if(linkBalancesGuardReason(balances,cur.data))return false;
 await ghPutJSON("link/balances.json",{updatedAt:new Date().toISOString(),balances},cur.sha,"balances");
 return true;
}
let _linkImporting=false;
async function importShoppingQueue(manual){
 if(!data.linkKey||_linkImporting)return;_linkImporting=true;window.__AUTO_PROCESS_BUSY=(window.__AUTO_PROCESS_BUSY||0)+1;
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
  if(done){window.__SAVE_SOURCE="自動処理";try{save()}finally{window.__SAVE_SOURCE=""}toast("買い物メモから"+done+"件取り込みました");render()}
  if(keep.length!==list.length)await ghPutJSON("link/queue.json",keep,q.sha,"imported");
  if(reasons.length)toast("取り込めない分があります: "+reasons[0]);
  else if(manual&&!done)toast("取り込む買い物はありません");
  await writeLinkBalances();
 }catch(e){if(manual)toast("連携エラー: "+e.message)}
 finally{_linkImporting=false;window.__AUTO_PROCESS_BUSY=Math.max(0,(window.__AUTO_PROCESS_BUSY||1)-1)}
}
setTimeout(()=>{try{if(!ui._auditRunning)importShoppingQueue(false)}catch(e){}},3000); /* v904: 監査開始と重なったら取り込みをしない（監査の模擬呼び出しは本体で受ける） */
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
function cloudBackupKey(){if(!data.linkKey){try{data.linkKey=localStorage.getItem(STORAGE_KEYS.linkKey)||""}catch(e){}}return (data.linkKey||"").trim()}
/* my-dataへのバックアップ・復元は鍵の所有者のみ。鍵がこの端末に保存されていない人は、
   自動・手動・復元のいずれもできず、ファイルへの手動バックアップだけ使える。 */
function cloudBackupOwnerOnly(){return linkKeyOwnerVerified()}
function cloudBackupDue(now){
 if(!cloudBackupOwnerOnly())return false; /* 鍵が未設定の端末では期限にならない */
 const cycle=cloudBackupCycleDays();if(!cycle)return false;
 const t=new Date(now||Date.now());const hour=cloudBackupHour();
 const last=Date.parse(data.lastCloudBackupAt||"");
 if(!last||isNaN(last)){const at=new Date(t);at.setHours(hour,0,0,0);return t>=at}
 const next=new Date(last);next.setDate(next.getDate()+cycle);next.setHours(hour,0,0,0);
 return t>=next;
}
function setCloudBackupCycle(v){if(!cloudBackupOwnerOnly()){toast("my-dataへのバックアップは鍵の所有者のみです");render();return}data.cloudBackupCycleDays=[0,1,3,7].includes(Number(v))?Number(v):1;save();toast(data.cloudBackupCycleDays?"自動バックアップの周期を保存しました":"自動バックアップは手動のみにしました");render();if(cloudBackupOwnerOnly()&&cloudBackupDue())cloudBackupNow(false)}
function setCloudBackupHour(v){if(!cloudBackupOwnerOnly()){toast("my-dataへのバックアップは鍵の所有者のみです");render();return}const n=Number(v);data.cloudBackupHour=Number.isInteger(n)&&n>=0&&n<=23?n:9;save();toast("自動バックアップの時刻を保存しました");render();if(cloudBackupOwnerOnly()&&cloudBackupDue())cloudBackupNow(false)}
/* v896: 自動バックアップ上書き防止。空・大幅減少・古い内容で良品を潰さない */
function backupRecordTotal(obj){try{return obj&&obj.data?backupCountsTotal(backupCounts(obj.data)):0}catch(e){return 0}}
function cloudBackupGuardReason(newObj,existingObj){
 if(!existingObj||!existingObj.data)return "";
 const nt=backupRecordTotal(newObj),et=backupRecordTotal(existingObj);
 if(et>0&&nt===0)return "空のバックアップで既存の良品を上書きしません";
 if(et>=10&&nt<et/2)return "記録が大幅に減ったバックアップ（"+et+"件→"+nt+"件）で既存の良品を上書きしません";
 const ne=Date.parse(newObj&&newObj.exportedAt||""),ee=Date.parse(existingObj.exportedAt||"");
 if(ee&&ne&&ne<ee)return "古いバックアップで新しい良品を上書きしません";
 return "";
}
async function cloudBackupNow(manual){
 if(_cloudBackupBusy)return false;
 if(window.__TEMP_MODE||window.__LOAD_FAILED||(window.__AUDIT_STORAGE_BLOCK&&!window.__AUDIT_CLOUD_MOCK)){if(manual)toast("この表示ではバックアップできません");return false} /* v925: 監査中は自動上書き停止のまま、ghLinkを差し替えた監査モック送信だけ通す（実送信・本物保存は写し側） */
 const key=cloudBackupKey();
 if(!cloudBackupOwnerOnly()){if(manual)toast("my-dataへのバックアップは鍵の所有者のみです");return false}
 _cloudBackupBusy=true;window.__AUTO_PROCESS_BUSY=(window.__AUTO_PROCESS_BUSY||0)+1;
 try{
  const text=backupJSON();const bytes=cloudBackupBytes(text);
  if(typeof backupGenerationVerify==="function"&&!backupGenerationVerify(JSON.parse(text),text).ok)throw new Error("バックアップの検証に失敗したため、正常な控えを上書きしません");
  if(text.includes(key))throw new Error("鍵が含まれているため中止しました");
  const put=async()=>{const cur=await ghLink("GET",CLOUD_BACKUP_PATH);if(cur&&!cur.missing&&cur.content){let existing=null;try{existing=JSON.parse(b64dec(cur.content))}catch(e){}const reason=cloudBackupGuardReason(JSON.parse(text),existing);if(reason)throw new Error(reason)}const body={message:"MY LIFE backup "+new Date().toISOString(),content:b64enc(text)};if(cur&&!cur.missing&&cur.sha)body.sha=cur.sha;return ghLink("PUT",CLOUD_BACKUP_PATH,body)};
  try{await put()}catch(e){await put()} /* sha競合などの時は取り直して1回だけ再試行 */
  try{if(typeof addBackupGeneration==="function")addBackupGeneration(text)}catch(e){}
  data.lastCloudBackupAt=new Date().toISOString();data.lastBackupAt=data.lastCloudBackupAt;data.lastCloudBackupBytes=bytes;window.__SAVE_SOURCE="自動処理";try{save()}finally{window.__SAVE_SOURCE=""}
  toast("my-dataへバックアップしました（"+cloudBackupSizeLabel(bytes)+"）");
  if(manual)render()
  return true;
 }catch(e){
  try{localStorage.setItem(STORAGE_KEYS.cloudBackupError,new Date().toISOString()+" "+(e&&e.message||e))}catch(_){}
  if(manual)toast("バックアップできませんでした: "+(e&&e.message||e));
  return false;
 }finally{_cloudBackupBusy=false;window.__AUTO_PROCESS_BUSY=Math.max(0,(window.__AUTO_PROCESS_BUSY||1)-1)}
}
async function cloudRestore(){
 if(_cloudBackupBusy)return;
 if(!cloudBackupOwnerOnly()){toast("my-dataからの復元は鍵の所有者のみです");return}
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
 try{if(!data.linkKey)data.linkKey=localStorage.getItem(STORAGE_KEYS.linkKey)||""}catch(e){}
 return '<div class="card"><h3>連携の鍵</h3>'
 +'<p class="muted">買い物メモ・my-data自動バックアップ用（スマホの中だけ）。保存済みの鍵は、確認してから上書き・消去できます。</p>'
 +'<div class="row key-row"><input id="link-key" aria-label="連携キー" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" class="secret-input" placeholder="github_pat_…" value="'+esc(data.linkKey||"")+'"><button type="button" class="btn" onclick="saveLinkKey()">保存</button>'+(data.linkKey?'<button type="button" class="btn danger" onclick="clearLinkKey()">消す</button>':"")+'</div>'
 +'<button type="button" class="btn full u-mt10" onclick="testLink()">接続テスト</button><button type="button" class="btn full u-mt8" onclick="importShoppingQueue(true)">買い物を取り込む</button></div>';
}
function cloudBackupHTML(){
 const last=data.lastCloudBackupAt?dateTimeLabel(data.lastCloudBackupAt):"まだありません";
 const sizeLabel=cloudBackupSizeLabel(data.lastCloudBackupBytes);const lastLine="最終送信："+last+(sizeLabel?"（"+sizeLabel+"）":"");
 const hasKey=cloudBackupOwnerOnly();
 if(!hasKey)return '<p class="muted u-mt12">my-dataへのバックアップは鍵の所有者のみです（鍵が未設定のため動きません。自動・手動・復元ともできません。ファイルへの手動バックアップは使えます）<br>'+esc(lastLine)+'</p>';
 const cycle=cloudBackupCycleDays(),hour=cloudBackupHour();
 const cycleOpt=(v,label)=>'<option value="'+v+'"'+(cycle===v?' selected':'')+'>'+label+'</option>';
 let hourOpts="";for(let i=0;i<24;i++)hourOpts+='<option value="'+i+'"'+(hour===i?' selected':'')+'>'+i+'時</option>';
 return '<p class="muted u-mt12">my-dataへのバックアップは鍵の所有者のみです（この端末に保存した鍵で、非公開リポジトリへ選んだ周期と時刻に自動で送ります。鍵は端末の中だけです）<br>'+esc(lastLine)+'</p>'
 +'<div class="row"><label class="field grow"><span>周期</span><select aria-label="自動バックアップの周期" onchange="setCloudBackupCycle(this.value)">'+cycleOpt(1,"毎日")+cycleOpt(3,"3日ごと")+cycleOpt(7,"毎週")+cycleOpt(0,"手動のみ")+'</select></label>'
 +'<label class="field grow"><span>時刻</span><select aria-label="自動バックアップの時刻" onchange="setCloudBackupHour(this.value)">'+hourOpts+'</select></label></div>'
 +'<button class="btn full" onclick="cloudBackupNow(true)">my-dataへ今すぐバックアップ</button>'
 +'<button class="btn full" onclick="cloudRestore()">my-dataから復元</button>';
}
setTimeout(()=>{try{if(!ui._auditRunning&&cloudBackupOwnerOnly()&&cloudBackupDue())cloudBackupNow(false)}catch(e){}},8000);
setInterval(()=>{try{if(!ui._auditRunning&&cloudBackupOwnerOnly()&&cloudBackupDue())cloudBackupNow(false)}catch(e){}},60000); /* 開いたまま時刻が来ても送る */

function notifySettingsHTML(){
 const p=notifyPrefs();
 const perm=("Notification" in window)?Notification.permission:"unsupported";
 try{if(!data.notifyKey)data.notifyKey=localStorage.getItem(STORAGE_KEYS.notifyKey)||"";if(!data.linkKey)data.linkKey=localStorage.getItem(STORAGE_KEYS.linkKey)||""}catch(e){}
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
 if(keyEntryRevealed()){
 h+='<details class="acc"><summary>詳細設定（通知の鍵）</summary><div class="inner">';
 h+='<button type="button" class="btn primary full" onclick="requestNotifyPermission(this)">通知を登録し直す</button>';
 h+='<p class="muted">予定の自動通知の鍵（スマホの中だけ）</p><div class="row key-row"><input id="notify-key" aria-label="通知キー" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" class="secret-input" placeholder="os_v2_app_…" value="'+esc(data.notifyKey||"")+'"><button type="button" class="btn" onclick="saveNotifyKey()">保存</button>'+(data.notifyKey?'<button type="button" class="btn danger" onclick="clearNotifyKey()">消す</button>':"")+'</div>';
 h+='</div></details>';
 }
 return h+'</div>';
}
function settingsHTML(){
 let h=headerHTML(ui.notifyPage?"通知設定":ui.profilePage?"プロフィール":"設定");
 if(ui.notifyPage)return h+'<div class="btns"><button type="button" class="btn" onclick="ui.notifyPage=false;render()">‹ 戻る</button></div>'+notifySettingsHTML();
 if(!ui.profilePage)h+='<div class="card"><p class="title-18-strong">モコ（app）<br>'+esc(weeklyResetLabel())+'<br>'+esc(weeklyTokenLabel("app"))+'</p>'
  +'<p class="title-18-strong">モコ（web）<br>'+esc(weeklyResetLabel(null,"web"))+'<br>'+esc(weeklyTokenLabel("web"))+'</p><div class="btns"><button type="button" class="btn" onclick="editWeeklyReset(\'app\')">編集（app）</button><button type="button" class="btn" onclick="pasteWeeklyReset(\'app\')">コピペ（app）</button><button type="button" class="btn" onclick="editWeeklyReset(\'web\')">編集（web）</button><button type="button" class="btn" onclick="pasteWeeklyReset(\'web\')">コピペ（web）</button></div>'
  +'<p class="muted note-top">週間リセットです。時刻はずれることがあります。<br>残りは、編集かコピペで使用割合を入れると出ます。</p></div>';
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
 for(const[kind,label]of[["transactions","お金"],["meals","食事"],["exLogs","運動"],["schedules","予定"],["notes","メモ"],["contacts","連絡帳"],["folders","フォルダ"]])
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
  if(!v||v<20||v>300){warnToast("体重を正しく入力してください");return}
  const dateEl=$("pf-weight-date");const date=dateEl?dateEl.value:today();
  if(!validWeightDate(date)){warnToast("日付を正しく選んでください。未来の日付は記録できません。");return}
  const ex=data.weights.find(x=>x.date===date);
  if(ex)ex.kg=v;else data.weights.push({id:uid(),date,kg:v});
  data.weights.sort((a,b)=>a.date.localeCompare(b.date));
  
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
 save();toast("プロフィールを保存しました");render();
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
 const kinds=["transactions","meals","exLogs","schedules","notes","contacts","folders"];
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
   data=normalizeData(JSON.parse(t));fillSavedKeys();ensureFields(); /* v006: IndexedDB側に鍵が無くても端末内の鍵を置き換えない */
   if(save()===false){warnToast("復旧後の保存に失敗しました");return}
   render();toast("IndexedDBから復旧しました");
  }else warnToast("復旧データがありません");
 }catch(e){
  const msg=((e&&e.message)||e||"不明なエラー");
  try{logAppError("復旧","IndexedDBからの復旧に失敗しました："+msg)}catch(_){}
  warnToast("IndexedDBからの復旧に失敗しました\n"+msg+"\n現在のデータはそのままです。");
 }
}
async function deleteAll(){const n=alive(data.transactions).length+alive(data.meals).length+alive(data.exLogs).length+alive(data.schedules).length+alive(data.notes).length+alive(data.contacts).length+alive(data.weights).length+Object.keys(data.water||{}).length+alive(data.debt.payments).length+alive(data.savings.items).length+alive(data.debits).length;if(!cfm("すべての記録（約"+n+"件）を完全に削除しますか？元に戻せません。",()=>deleteAll()))return;
 if(!cfm("最終確認です。本当に削除してよいですか？\nこの操作は取り消せません。",()=>deleteAll()))return;
 const keep={display:data.display,notifyKey:data.notifyKey||"",linkKey:data.linkKey||""};try{if(!keep.notifyKey)keep.notifyKey=localStorage.getItem(STORAGE_KEYS.notifyKey)||"";if(!keep.linkKey)keep.linkKey=localStorage.getItem(STORAGE_KEYS.linkKey)||""}catch(e){}
 /* 初期化で記録が消えても予約が残って届かないよう、先に全予約を消す */
 const _allIds=[...(data.schedules||[]).flatMap(x=>x.notifyIds||[]),...(data.waterNotifyIds||[]),...(data.dailyNotifyIds||[]),...(data.moneyNotifyIds||[]),...[...notifyKnownIds()]];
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
  warnToast("IndexedDBの削除に失敗しました\n"+msg+"\n本体の記録は削除しましたが、IndexedDBに古いデータが残っている可能性があります。復旧ボタンは押さず、もう一度初期化を試してください。");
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
  "exTypes","exLogs","schedCats","schedules","weights","folders","notes","contacts"];
 for(const k of arrays){
  if(!Array.isArray(d[k]))return"「"+k+"」が配列ではありません";
  for(const x of d[k])if(!isObj(x))return"「"+k+"」の中身が不正です";
  const __ids=new Set();for(const x of d[k]){if(typeof x.id==="string"&&x.id){if(__ids.has(x.id))return"「"+k+"」に同じIDが重複しています";__ids.add(x.id)}} /* v904: 同一ID重複ファイルで二重化しない */
 }
 /* v914: 旧バックアップのtodosは受け付ける（復元時に完全削除）。形だけ確認 */
 if(d.todos!==undefined&&!Array.isArray(d.todos))return"「todos」が配列ではありません";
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
 for(const k of["folders","notes","contacts"])
  for(const x of d[k])if(typeof x.id!=="string"||!x.id)return"「"+k+"」のIDが不正です";
 for(const f of d.folders)if(f.scope!==undefined&&!["memo","contacts"].includes(f.scope))return"フォルダの用途データが不正です";
 for(const n of d.notes){ /* v914: 旧メモ期限フィールドは受け付けて復元時に除去 */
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
 if(d.display!==undefined&&d.display.memoTodoSide!==undefined&&!["memo","list","todo"].includes(d.display.memoTodoSide))return"メモ帳表示の設定データが不正です";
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
  for(const k in d.drafts){
   /* v931: メモ編集下書き(mmEditById)はメモidごとの入れ物で、空の入れ物は下書きなし。
      他の下書き(kind->{form})と形が違うため、中身ごとに検証する */
   if(k==="mmEditById"){
    if(!isObj(d.drafts[k]))return"下書きデータが不正です";
    for(const id in d.drafts[k])if(!isObj(d.drafts[k][id])||!isObj(d.drafts[k][id].form))return"下書きデータが不正です";
   }else if(!isObj(d.drafts[k])||!isObj(d.drafts[k].form))return"下書きデータが不正です";
  }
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
if(d.morningChecks!==undefined){
if(!isObj(d.morningChecks))return"朝の確認のデータが不正です";
for(const k in d.morningChecks){
if(!isObj(d.morningChecks[k]))return"朝の確認のデータが不正です";
for(const j in d.morningChecks[k])if(typeof d.morningChecks[k][j]!=="boolean")return"朝の確認のデータが不正です";
}
}
return null;
}
/* v932整理候補6: バックアップ件数・照合番号・ファイル名時刻は本体のjs/settings.jsへ移動 */
/* v883: applyCustomHolidaysはjs/core.jsへ移動（起動時に使うため） */
function addCustomHoliday(){const d=document.getElementById("ch-date").value;const n=document.getElementById("ch-name").value.trim();
 const r=document.getElementById("ch-repeat").checked;if(!d||!n){warnToast("日付と祝日名を入れてください");return}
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
+preservationInventoryHTML()
+(keyEntryRevealed()?linkKeyHTML():"")
+'<div class="card"><h3>自動バックアップ（my-data）</h3>'+cloudBackupHTML()+'</div>'
+'<div class="card"><h3>手動バックアップ・復元</h3><p class="muted">食事写真はバックアップに含まれません。復元しても写真は戻りません。</p>'
+'<p class="muted">最終バックアップ：'+(data.lastBackupAt?dateTimeLabel(data.lastBackupAt):"まだありません")
+'／自動バックアップ：'+(data.lastAutoBackupAt?dateTimeLabel(data.lastAutoBackupAt):"まだありません")
+'／復元確認：'+(data.lastRestoreAt?dateTimeLabel(data.lastRestoreAt):"まだありません")+'</p>'
+'<button class="btn full" onclick="checkBackup()">バックアップ確認チェック</button>'
+'<button class="btn primary full" onclick="exportBackup()">バックアップを保存</button>'
+'<label class="field restore-file u-mt14" ><span>バックアップファイルから復元</span><input type="file" accept=".json,application/json" onchange="importBackup(this)"></label>'
+'<button class="btn full" onclick="copyBackup()">バックアップをコピー</button>'
+'<label class="field u-mt10" ><span>貼り付けて復元</span><textarea id="paste-backup-page" placeholder="コピーしたバックアップを貼り付け"></textarea></label>'
+'<button class="btn full" onclick="pasteImport(\'paste-backup-page\')">貼り付けから復元</button>'
+beforeRestoreHTML()+beforeUpdateHTML()+'</div>'
+backupManualHTML()
+'<button class="btn full" onclick="go(\'settings\')">‹ 戻る</button>'}
function backupManualHTML(){return '<div class="card"><h3>手動バックアップの手順</h3>'
+'<p>端末のファイルに残すには手動保存が必要です。自動バックアップは、連携の鍵をこの端末に保存した人だけが使えます。</p>'
+'<p>1. 設定を開く<br>2. バックアップと復元を開く<br>3. バックアップを保存を押す<br>4. 共有画面で「ファイルに保存」を選ぶ<br>5. 保存先を選んで保存</p>'
+'<p>自動バックアップ日時も同じ場所で確認できます。</p></div>'}
