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
 const text=raw||backupJSON();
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
