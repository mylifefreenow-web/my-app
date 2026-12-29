/* v872 低26: 変換中は再描画せず、カーソル位置を覚えて戻す（メモ検索と同型） */
function ctSearchInput(el){ui.ctQ=el.value;ui._ctQSel=[el.selectionStart,el.selectionEnd];if(ui._ctComposing)return;clearTimeout(window._ctq);window._ctq=setTimeout(()=>{if(ui._ctComposing)return;render();const e=document.querySelector('.ct-list input[type=search]');if(e){e.focus();const s=ui._ctQSel||[e.value.length,e.value.length];try{e.setSelectionRange(Math.min(s[0],e.value.length),Math.min(s[1],e.value.length))}catch(err){}}},300)}
function contactsLegacyHTML(){
 const curId=validFolderId(ui.contactFolderId,"contacts")?ui.contactFolderId:"";
 if(ui.contactFolderId&&!curId)ui.contactFolderId="";
 const q=(ui.contactQuery||"").trim();
 const all=alive(data.contacts).filter(c=>!c.archived);
 let scoped=all.filter(c=>{
  if(q)return normJP(c.name+" "+contactCatName(c)+" "+(c.tags||[]).join(" ")+" "+(c.phone||"")+" "+(c.address||"")+" "+(c.hours||"")+" "+(c.person||"")+" "+(c.url||"")+" "+(contactFareOneWay(c)?"片道 "+contactFareOneWay(c)+" 往復 "+contactFareOneWay(c)*2:"")+" "+(c.departure||"")+" "+(c.closure||"")+" "+(c.memo||"")+" "+folderPath(c.folderId)).includes(normJP(q));
  if(curId)return (c.folderId||"")===curId;
  return true;
 });
 scoped=[...scoped].sort((a,b)=>{
  if((b.pinned?1:0)!==(a.pinned?1:0))return (b.pinned?1:0)-(a.pinned?1:0);
  if(ui.contactSort==="manual")return ((Number(a.sortOrder)||0)-(Number(b.sortOrder)||0))||normJP(a.name).localeCompare(normJP(b.name),"ja");
  if((ui.contactSort||"pri")==="pri"&&(b.stars||0)!==(a.stars||0))return (b.stars||0)-(a.stars||0);
  return normJP(a.name).localeCompare(normJP(b.name),"ja");
 });
 const cFolders=aliveFolders("contacts");
 const inFolder=!!curId&&!q;
 const impF=cFolders.filter(f=>(f.stars||0)>=4),impC=all.filter(c=>(c.stars||0)>=4);
 let h='<div class="mm-screen ct-screen"><div class="mm-fixed-top">'+pageHeadHTML("📇","連絡帳","フォルダの中に連絡先を作ります");
 if(!inFolder)h+='<div class="seg memotodo-seg" role="tablist"><button type="button" class="seg-btn'+((ui.contactSeg||"folder")==="folder"?" on":"")+'" onclick="ui.contactSeg=\'folder\';render()">フォルダ</button><button type="button" class="seg-btn'+(ui.contactSeg==="contact"?" on":"")+'" onclick="ui.contactSeg=\'contact\';render()">連絡先</button></div>';
 if(!inFolder){
 h+='<div class="mm-search"><input type="search" id="contact-q" aria-label="連絡先を検索" placeholder="名前・電話番号・住所・担当者・URLで検索" value="'+esc(ui.contactQuery||"")+'" '
  +'oninput="ui.contactQuery=this.value;render();const e=document.getElementById(\'contact-q\');if(e){e.focus();e.setSelectionRange(e.value.length,e.value.length)}"><button type="button" class="btn" aria-label="連絡帳の設定" onclick="ui.contactSettings=!ui.contactSettings;render()">⚙️</button></div>';

 }
 if(!inFolder&&!q)h+='<div class="mm-highlights"><details class="mm-hl"><summary>⭐ 重要なフォルダ　'+impF.length+'件 <button type="button" class="helpbtn" onclick="event.preventDefault();toast(\'重要度★4以上のフォルダです\')">？</button></summary><div class="inner">'+(impF.length?impF.map(f=>'<div class="hl-row"><span class="hl-main"><span class="hl-title">📁 '+esc(f.name)+'</span></span><button type="button" class="btn hl-btn" onclick="openContactFolder(\''+f.id+'\')">開く</button></div>').join(""):'<p class="muted">ありません</p>')+'</div></details><details class="mm-hl"><summary>⭐ 重要な連絡先　'+impC.length+'件 <button type="button" class="helpbtn" onclick="event.preventDefault();toast(\'重要度★4以上の連絡先です\')">？</button></summary><div class="inner">'+(impC.length?impC.map(c=>'<div class="hl-row"><span class="hl-main"><span class="hl-title">📇 '+esc(c.name)+'</span></span><button type="button" class="btn hl-btn" onclick="openContactDetail(\''+c.id+'\')">開く</button></div>').join(""):'<p class="muted">ありません</p>')+'</div></details></div>';
 h+='</div><div class="mm-scroll">';
 if(!q&&((ui.contactSeg||"folder")==="folder"||inFolder)){
  h+='<div class="contact-section-label">'+(curId?'このフォルダの連絡先':'フォルダ')+'</div>';
  h+=folderCrumbHTML(curId,"contacts");
  h+=folderCardsHTML(curId,"contacts");
 }
 if(!cFolders.length)h+='<div class="card"><p class="muted u-m0" >連絡先はフォルダの中に作ります。まず下の＋からフォルダを作ってください。</p></div>';
 const scopeLabel=q?"（検索中）":curId?"（"+esc(folderPath(curId))+"）":"（全部のフォルダ）";
 if(q||inFolder||ui.contactSeg==="contact")h+='<div class="card contact-list-card"><h2 class="h2">連絡先 '+scoped.length+"件"+scopeLabel+"</h2>";
 if(q||inFolder||ui.contactSeg==="contact"){h+=scoped.length?scoped.map(c=>contactRowHTML(c,!!q||!curId)).join(""):emptyHTML(q?"見つかりませんでした。":"まだ連絡先がありません。");h+="</div>"}
 /* 連絡帳はトップ・フォルダ内・検索中とも同じ＋ボタンだけにする */
 h+='</div><div class="mm-fixed-bottom u-pl0">';
 if(curId)h+='<div class="mm-toolbar-slim" class="u-mb8"><button type="button" class="btn" onclick="contactBack()">‹ 戻る</button></div>';
 h+='<button type="button" class="btn add-row-btn" aria-label="連絡先・フォルダを追加" onclick="openContactPick()">＋ 連絡先を追加</button></div></div>';
 return h+(ui.contactSettings?contactSettingsSheetHTML():"")+(ui.contactDetailId?contactDetailHTML():"")+(ui.contactAddOpen?contactAddSheetHTML():"")+(ui.contactFormOpen?contactSheetHTML():"")+folderEditHTML();
}
function openContactFolder(id){
 if(!validFolderId(id,"contacts"))return;
 ui.contactFolderId=id;ui.contactQuery="";
 if(ui.contactForm&&!ui.contactForm.id)ui.contactForm.folderId=id;
 render();window.scrollTo(0,0);
}
function contactBack(){
 const cur=byId(data.folders,ui.contactFolderId);
 ui.contactFolderId=cur?(cur.parentId||""):"";
 render();window.scrollTo(0,0);
}
function addContactFolder(){
 syncContactForm();
 openFolderCreate("contacts",validFolderId(ui.contactFolderId,"contacts")?ui.contactFolderId:"");
}
function saveContact(){
 ensureContactForm();syncContactForm();
 const f=ui.contactForm;
 const name=(f.name||"").trim(),phone=(f.phone||"").trim(),memo=(f.memo||"").trim();
 const address=(f.address||"").trim(),hours=(f.hours||"").trim(),person=(f.person||"").trim();
 const urlRaw=(f.url||"").trim(),url=normalizeUrl(urlRaw);
 const fareRaw=String(f.fareOneWay??"").trim().replace(/,/g,"");
 const fareOneWay=fareRaw===""?null:Number(fareRaw);
 if(fareRaw!==""&&(!Number.isFinite(fareOneWay)||fareOneWay<0||!Number.isInteger(fareOneWay))){toast("片道の運賃は0以上の整数（円）で入力してください");return}
 if(urlRaw&&!url){toast("URLの形式を確認してください（例：https://example.com）");return}
 const folderId=f.folderId||"";
 if(folderId&&!validFolderId(folderId,"contacts")){toast("フォルダが見つかりません。選び直してください");return} /* v870: フォルダなしでも編集・保存できる */
 if(!name){toast("名前を入力してください");return}
 const cat=byId(data.contactCats,f.categoryId);if(!cat){toast("カテゴリを選んでください");return}const stars=Math.max(0,Math.min(5,Number(f.stars)||0));
 if(!f.id&&!ui.contactDupOk){
  const dup=(data.contacts||[]).find(c=>c&&!c.deletedAt&&c.name===name&&(c.phone||"")===phone);
  if(dup){
   const label=c=>c.name+(c.phone?"\n"+c.phone:"")+(c.memo?"\n"+c.memo:"");
   showDupCheck("同じ連絡先が既にあります",label({name,phone,memo}),label(dup),()=>{ui.contactForm.id=dup.id;ui.contactDupOk=true;saveContact();ui.contactDupOk=false});
   return;
  }
 }
 if(f.id){
  const c=byId(data.contacts,f.id);
  if(c)Object.assign(c,{categoryId:cat.id,category:cat.name,name,phone,address,hours,person,url:url||"",fareOneWay,departure:(f.departure||"").trim(),memo,closure:(f.closure||"").trim(),folderId,stars,updatedAt:Date.now()});
 }else{
  data.contacts.push({id:uid(),categoryId:cat.id,category:cat.name,folderId,name,phone,address,hours,person,url:url||"",fareOneWay,departure:(f.departure||"").trim(),memo,closure:(f.closure||"").trim(),stars,deletedAt:null,updatedAt:Date.now()});
 }
 clearDraft("contact");ui.contactForm=null;ui.contactFormOpen=false;save();celebrate("連絡先を保存しました");render();
}
function contactSettingsSheetHTML(){
 const inner='<div class="card"><label>並び：<select onchange="ui.contactSort=this.value;render()">'
  +[["pri","重要度順"],["name","名前順"],["manual","手動順"]].map(([id,label])=>'<option value="'+id+'"'+((ui.contactSort||"pri")===id?" selected":"")+">"+label+"</option>").join("")
  +'</select></label><p class="muted">往復運賃は片道×2。</p></div>'
  +contactArchiveHTML()+contactCatSettingsHTML()
  +'<div class="mm-editor-actions"><button type="button" class="btn" onclick="ui.contactSettings=false;render()">‹ 戻る</button></div>';
 return editSheetHTML("⚙ 連絡帳の設定","ui.contactSettings=false;render()",inner,null,"memo-add-top");
}
function openContactDetail(id){if(!byId(data.contacts,id))return;ui.contactDetailId=id;tab="contacts";render()}
function closeContactDetail(){ui.contactDetailId="";render()}
function contactDetailHTML(){
 const c=byId(data.contacts,ui.contactDetailId);if(!c)return"";
 const row=(label,value)=>value?'<div class="row"><span class="grow">'+esc(label)+'</span><b>'+esc(value)+'</b></div>':"";
 const fare=contactFareOneWay(c);
 const url=normalizeUrl(c.url||"");
 const mapQ=encodeURIComponent([c.name,c.address].filter(Boolean).join(" "));
 const inner='<div class="card">'
  +row("カテゴリ",contactCatName(c))+row("フォルダ",c.folderId?folderPath(c.folderId):"")
  +row("電話番号",c.phone)+row("住所",c.address)+row("営業時間・受付時間",c.hours)
  +row("担当者",c.person)+row("出発",c.departure)+row("片道運賃",fare?yen(fare)+"（往復 "+yen(fare*2)+"）":"")+row("休業・定休",c.closure)
  +row("重要度","★".repeat(c.stars||0)+"☆".repeat(5-(c.stars||0)))
  +row("タグ",(c.tags||[]).map(t=>"#"+t).join(" "))+row("メモ",c.memo)+"</div>"
  +'<div class="btns">'
  +(c.phone?'<a class="btn" href="tel:'+esc(c.phone.replace(/[^0-9+]/g,""))+'">電話する</a>':"")
  +(c.address?'<a class="btn" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query='+mapQ+'">地図を開く</a>':"")
  +(url?'<a class="btn" target="_blank" rel="noopener" href="'+esc(url)+'">URLを開く</a>':"")
  +"</div>"
  +'<div class="mm-editor-actions"><button type="button" class="btn" onclick="closeContactDetail()">‹ 戻る</button>'
  +'<button type="button" class="btn" onclick="ui.contactDetailId=\'\';editContact(\''+c.id+'\')">編集する</button></div>';
 return editSheetHTML("📇 "+(c.name||"名前なし"),"closeContactDetail()",inner,null,"memo-add-top");
}
function editContact(id){
 const c=byId(data.contacts,id);if(!c)return;
 ui.contactForm={id:c.id,name:c.name,phone:c.phone,address:c.address||"",hours:c.hours||"",person:c.person||"",url:c.url||"",fareOneWay:contactFareOneWay(c)||"",departure:c.departure||"",memo:c.memo,closure:c.closure||"",folderId:c.folderId,stars:c.stars||0,categoryId:c.categoryId||"",category:contactCatName(c)};
 draftSnapSet("contact",ui.contactForm);const _dr=draftForEdit("contact",id);if(_dr){ui.contactForm=_dr;ui._draftRestored="contact"}
 ui.contactFormOpen=true;
 const jump=tab!=="contacts";
 if(jump){ui.contactFolderId=validFolderId(c.folderId,"contacts")?c.folderId:"";ui.contactQuery=""}
 tab="contacts";render();if(jump)window.scrollTo(0,0);
}
function deleteContact(id){
 const c=byId(data.contacts,id);if(!c)return;
 if(!confirmDelete("連絡先「"+c.name+"」","名前・電話・住所・営業時間・担当者・URL・片道の運賃・メモが消えます",undefined,()=>deleteContact(id)))return;
 c.deletedAt=new Date().toISOString();c.updatedAt=Date.now();
 if(ui.contactForm&&ui.contactForm.id===id){ui.contactForm=null;ui.contactFormOpen=false}
 save();render();undoDeleteToast([{coll:"contacts",id}]);
}

/* ---------- 設定 ---------- */

/* ===== 連絡帳：パスワード画面と同じ見た目・中身（v795移行） =====
   データは既存 data.contacts をそのまま使う（消さない）。
   名前・電話・メモ入力／カテゴリ9個／タグ・お気に入り／ゴミ箱。マスター不要。 */
const CONTACT_VAULT_CATS=[["家族","🏠","#FF9500"],["友達","😊","#FF2D55"],["仕事","💼","#007AFF"],["学校","🎓","#5856D6"],["お店","🛍","#FF9500"],["病院","🏥","#FF3B30"],["役所","🏛","#636366"],["サービス","🔧","#30B0C7"],["その他","🔖","#A2845E"]];
function ctCats(){
 const base=CONTACT_VAULT_CATS.map(a=>a[0]);
 const extra=[...new Set((data.contacts||[]).map(c=>c.category).filter(c=>c&&!base.includes(c)))];
 return [...base,...extra];
}
function ctIcon(c){
 const a=CONTACT_VAULT_CATS.find(x=>x[0]===c)||["その他","🔖","#A2845E"];
 return '<span class="vault-cat-icon" style="background:'+a[2]+'">'+a[1]+'</span>';
}
function ctFav(c){return !!(c&&(c.fav||(c.stars||0)>=4))}
function ctNavHTML(){
 return '<div class="vault-nav">'
 +'<button type="button" class="vault-nav-btn'+(!ui.ctTab&&!ui.ctFav&&!ui.ctTrash?" on":"")+'" onclick="ui.ctTab=null;ui.ctFav=false;ui.ctTrash=false;ui.ctCat=\'すべて\';render();window.scrollTo(0,0)"><span>📇</span>連絡帳</button>'
 +'<button type="button" class="vault-nav-btn'+(ui.ctFav?" on":"")+'" onclick="ui.ctTab=null;ui.ctFav=true;ui.ctTrash=false;render();window.scrollTo(0,0)"><span>☆</span>お気に入り</button>'
 +'<button type="button" class="vault-nav-btn'+(ui.ctTab==="cat"?" on":"")+'" onclick="ui.ctTab=\'cat\';ui.ctFav=false;ui.ctTrash=false;render();window.scrollTo(0,0)"><span>📁</span>カテゴリ</button>'
 +'<button type="button" class="vault-nav-btn'+(ui.ctTab==="tag"?" on":"")+'" onclick="ui.ctTab=\'tag\';ui.ctFav=false;ui.ctTrash=false;render();window.scrollTo(0,0)"><span>🏷</span>タグ</button>'
 +'<button type="button" class="vault-nav-btn'+(ui.ctTrash?" on":"")+'" onclick="ui.ctTab=null;ui.ctFav=false;ui.ctTrash=true;render();window.scrollTo(0,0)"><span>🗑</span>ゴミ箱</button></div>';
}
function ctCatListHTML(){
 const rows=ctCats().map(c=>{const n=data.contacts.filter(x=>!x.deletedAt&&(x.category||"その他")===c).length;
  return '<button type="button" class="vault-pick-row" onclick="ui.ctTab=null;ui.ctCat=decodeURIComponent(\''+vaultEnc(c)+'\');render()">'+ctIcon(c)+'<span class="grow"><b>'+esc(c)+'</b></span><span class="muted">'+n+'件</span><span>›</span></button>'}).join("");
 return '<div class="card vault-list-card ct-list"><div class="vault-head"><h2 class="h2">カテゴリ</h2></div><div class="vault-form-card">'+rows+'</div>'+ctNavHTML()+'</div>';
}
function ctTagListHTML(){
 const seen=new Set(VAULT_DEFAULT_TAGS.map(a=>a[0]));
 const extra=[...new Set(data.contacts.flatMap(x=>x.tags||[]))].filter(g=>g&&!seen.has(g)).map(g=>[g,"#007AFF"]);
 const rows=[...VAULT_DEFAULT_TAGS,...extra].map(a=>{const n=data.contacts.filter(x=>!x.deletedAt&&(x.tags||[]).includes(a[0])).length;
  return '<button type="button" class="vault-pick-row" onclick="ui.ctTab=null;ui.ctQ=decodeURIComponent(\''+vaultEnc(a[0])+'\');render()">'+vaultRowIconHTML(a[1],"🏷")+'<span class="grow"><b>'+esc(a[0])+'</b></span><span class="muted">'+n+'件</span><span>›</span></button>'}).join("");
 return '<div class="card vault-list-card ct-list"><div class="vault-head"><h2 class="h2">タグ</h2></div><div class="vault-form-card">'+rows+'</div>'+ctNavHTML()+'</div>';
}
function contactsHTML(){
 if(ui.ctEdit)return ctEditHTML();
 if(ui.ctCatOpen)return ctCatViewHTML(ui.ctCatOpen); /* v868 */
 if(ui.ctTab==="cat")return ctCatListHTML();
 if(ui.ctTab==="tag")return ctTagListHTML();
 const q=(ui.ctQ||"").toLowerCase(),cat=ui.ctCat||"すべて";
 const trash=data.contacts.filter(x=>x.deletedAt);
 const aliveN=data.contacts.filter(x=>!x.deletedAt).length;
 let list=data.contacts.filter(x=>!x.deletedAt&&(!ui.ctFav||ctFav(x))&&(cat==="すべて"||(x.category||"その他")===cat)
  &&(!q||[x.name,x.phone,x.memo,x.category,x.address,x.person,x.url,x.hours,x.departure,...(x.tags||[])].join(" ").toLowerCase().includes(q)));
 list=list.slice().sort((a,b)=>(ctFav(b)?1:0)-(ctFav(a)?1:0)||String(a.name||"").localeCompare(String(b.name||""),"ja"));
 const catCard=c=>{const n=data.contacts.filter(x=>!x.deletedAt&&(x.category||"その他")===c).length;return '<button type="button" class="vault-cat-card'+(cat===c?" on":"")+'" onclick="ctOpenCat(decodeURIComponent(\''+vaultEnc(c)+'\'))">'+ctIcon(c)+'<span>'+esc(c)+'</span><small class="muted">'+n+'件</small></button>'}; /* v868: カテゴリは中身画面へ開く・件数表示 */
 let h='<div class="card vault-list-card ct-list"><div class="vault-head"><h2 class="h2">'+(ui.ctTrash?"ゴミ箱":"連絡帳")+' <small class="muted">'+(ui.ctTrash?trash.length:aliveN)+'件</small></h2>'
  +'<button type="button" class="vault-plus" aria-label="連絡先を追加" onclick="ctNew()">＋</button></div>'
  +'<input type="search" aria-label="検索" placeholder="検索" value="'+esc(ui.ctQ||"")+'" oninput="ctSearchInput(this)" oncompositionstart="ui._ctComposing=true;clearTimeout(window._ctq)" oncompositionend="ui._ctComposing=false;ctSearchInput(this)">'
  +'<div class="vault-filter-row"><button type="button" class="vault-filter-chip" onclick="ui.ctTab=\'cat\';render()">カテゴリ ⌄</button><button type="button" class="vault-filter-chip" onclick="ui.ctTab=\'tag\';render()">タグ ⌄</button><button type="button" class="vault-filter-chip'+(ui.ctFav?" on":"")+'" onclick="ui.ctFav=!ui.ctFav;render()">☆ お気に入り</button></div>'
  +'<div class="vault-cats">'+ctCats().map(catCard).join("")+'</div>'
  +'<button type="button" class="btn primary full vault-add" onclick="ctNew()">＋ 連絡先を追加</button>';
 if(ui.ctTrash){
  h+='<p><b>ゴミ箱</b></p><div class="card">'+(trash.length?trash.map(x=>'<div class="row"><span class="grow">'+esc(x.name)+'<br><small class="muted">'+esc(x.phone||"")+'</small></span><button type="button" class="btn" onclick="ctRestore(\''+x.id+'\')">戻す</button><button type="button" class="btn" onclick="ctPurge(\''+x.id+'\')">完全削除</button></div>').join(""):'<p class="muted">ゴミ箱は空です。</p>')+'</div><p class="muted">ゴミ箱の項目は自動では消えません。</p>';
  return h+ctNavHTML()+'</div>'+(ui.contactDetailId?contactDetailHTML():"")+(ui.contactAddOpen?contactAddSheetHTML():"");
 }
 h+='<p class="muted"><b>'+esc(cat)+'</b></p>'
  +(list.length?list.map(x=>{
   const open=ui.ctOpen===x.id;
   return '<div class="vault-item-card"><div class="vault-item-head" role="button" tabindex="0" onclick="ui.ctOpen=ui.ctOpen===\''+x.id+'\'?null:\''+x.id+'\';render()">'+ctIcon(x.category||"その他")
    +'<span class="grow"><b>'+esc(x.name||"名前なし")+'</b>'+(ctFav(x)?' ☆':"")+'<br><small class="muted">'+esc(x.phone||"")+((x.tags||[]).length?" ・"+esc((x.tags||[]).map(t=>"#"+t).join(" ")):"")+'</small></span>'
    +'<button type="button" class="vault-link" onclick="event.stopPropagation();ctEdit(\''+x.id+'\')">…</button></div>'
    +(open?'<div class="vault-item-boxes">'
     +(x.phone?'<a class="vault-mini" href="tel:'+esc(String(x.phone).replace(/[^0-9+]/g,""))+'"><span>電話</span><b>'+esc(x.phone)+'</b></a>':"")
     +'<button type="button" class="vault-mini" onclick="ctToggleFav(\''+x.id+'\')"><span>お気に入り</span><b>'+(ctFav(x)?"☆ 解除":"☆ 付ける")+'</b></button></div>'
     +(x.memo?'<p class="muted">'+esc(x.memo)+'</p>':""):"")
    +'</div>';
  }).join(""):'<p class="muted">まだ連絡先がありません。</p>');
 return h+ctNavHTML()+'</div>'+(ui.contactDetailId?contactDetailHTML():"")+(ui.contactFormOpen?contactSheetHTML():"")+(ui.contactAddOpen?contactAddSheetHTML():"");
}
function ctEditHTML(){
 const x=ui.ctEdit;
 return '<div class="card vault-edit">'
  +'<div class="vault-edit-head edit-head-common"><button type="button" class="vault-x" aria-label="閉じる" onclick="ui.ctEdit=null;ui.ctPick=false;render()">✕ 閉じる</button>'
  +'<button type="button" class="vault-cat-pill" aria-label="カテゴリを選ぶ" onclick="ctSyncEdit();ui.ctPick=true;render()">'+ctIcon(x.category||"その他")+'<b>'+esc(x.category||"その他")+'</b><span>⌄</span></button>' /* v868: 上ピルでカテゴリ選択が開く */
  +'<button type="button" class="vault-save-top" onclick="ctSave()">保存</button></div>'
  +'<label class="vault-name"><span>名前</span><input id="ct2-name" placeholder="名前" value="'+esc(x.name||"")+'"></label>'
  +'<div class="vault-form-card">'
  +'<label class="vault-field"><span>電話</span><input id="ct2-phone" type="tel" placeholder="電話番号" value="'+esc(x.phone||"")+'"></label>'
  +'<label class="vault-field"><span>メモ</span><input id="ct2-memo" placeholder="メモ" value="'+esc(x.memo||"")+'"></label>'
  +'<label class="vault-field"><span>住所</span><input id="ct2-address" placeholder="住所" value="'+esc(x.address||"")+'"></label>'
  +'<label class="vault-field"><span>営業時間</span><input id="ct2-hours" placeholder="例：9:00〜17:00" value="'+esc(x.hours||"")+'"></label>'
  +'<label class="vault-field"><span>担当者</span><input id="ct2-person" placeholder="担当者" value="'+esc(x.person||"")+'"></label>'
  +'<label class="vault-field"><span>URL</span><input id="ct2-url" type="url" inputmode="url" placeholder="https://…" value="'+esc(x.url||"")+'"></label>'
  +'<label class="vault-field"><span>片道運賃（円）</span><input id="ct2-fare" type="number" inputmode="numeric" min="0" step="1" placeholder="例：210" value="'+esc(x.fareOneWay??"")+'"></label>'
  +'<label class="vault-field"><span>出発</span><input id="ct2-departure" placeholder="最寄り駅・バス停" value="'+esc(x.departure||"")+'"></label>'
  +'<label class="vault-field"><span>休業・定休</span><input id="ct2-closure" placeholder="例：日曜定休" value="'+esc(x.closure||"")+'"></label>'
  +'</div>' /* v870: 新編集にも旧詳細の欄 */
  +'<p class="vault-sec">分類</p><div class="vault-form-card">'
  +'<label class="vault-field"><span>カテゴリ</span><select id="ct-cat">'+ctCats().map(c=>'<option value="'+esc(c)+'"'+((x.category||"その他")===c?" selected":"")+'>'+esc(c)+'</option>').join("")+'</select></label>'
  +'<label class="vault-field"><span>タグ</span><input id="ct-tags" placeholder="カンマ区切り" value="'+esc((x.tags||[]).join(","))+'"></label>'
  +'<label class="vault-row"><span class="grow">☆ お気に入り</span><input type="checkbox" id="ct-fav"'+(ctFav(x)?" checked":"")+'></label>'
  +'</div>'
  +'<button type="button" class="btn primary full vault-add" onclick="ctSave()">保存する</button>'
  +(x.id?'<button type="button" class="vault-trash-btn" onclick="ctDelete(\''+x.id+'\')">🗑 ゴミ箱に移動</button>':"")
  +(ui.ctPick?ctPickHTML():"")
  +'</div>';
}

/* v868: カテゴリ中身画面・上ピル選択 */
function ctOpenCat(c){ui.ctTab=null;ui.ctFav=false;ui.ctTrash=false;ui.ctCat=c;ui.ctCatOpen=c;render();window.scrollTo(0,0)}
function ctCatViewHTML(c){
 const list=data.contacts.filter(x=>!x.deletedAt&&(x.category||"その他")===c).slice().sort((a,b)=>String(a.name||"").localeCompare(String(b.name||""),"ja"));
 let h='<div class="card vault-list-card ct-list"><div class="vault-head"><button type="button" class="vault-link" onclick="ui.ctCatOpen=null;ui.ctCat=\'すべて\';render();window.scrollTo(0,0)">‹ 戻る</button><h2 class="h2">'+esc(c)+' <small class="muted">'+list.length+'件</small></h2>'
  +'<button type="button" class="vault-plus" aria-label="連絡先を追加" onclick="ctNew()">＋</button></div>'
  +'<button type="button" class="btn primary full vault-add" onclick="ctNew()">＋ 連絡先を追加</button>';
 h+=list.length?list.map(x=>'<div class="vault-item-card"><div class="vault-item-head" role="button" tabindex="0" onclick="ui.ctOpen=ui.ctOpen===\''+x.id+'\'?null:\''+x.id+'\';render()">'+ctIcon(x.category||"その他")
  +'<span class="grow"><b>'+esc(x.name||"名前なし")+'</b>'+(ctFav(x)?' ☆':"")+'<br><small class="muted">'+esc(x.phone||"")+'</small></span>'
  +'<button type="button" class="vault-link" onclick="event.stopPropagation();ctEdit(\''+x.id+'\')">…</button></div>'
  +(ui.ctOpen===x.id?'<div class="vault-item-boxes">'+(x.phone?'<a class="vault-mini" href="tel:'+esc(String(x.phone).replace(/[^0-9+]/g,""))+'"><span>電話</span><b>'+esc(x.phone)+'</b></a>':"")
   +'<button type="button" class="vault-mini" onclick="ctToggleFav(\''+x.id+'\')"><span>お気に入り</span><b>'+(ctFav(x)?"☆ 解除":"☆ 付ける")+'</b></button></div>'+(x.memo?'<p class="muted">'+esc(x.memo)+'</p>':""):"")
  +'</div>').join(""):'<p class="muted">このカテゴリの連絡先はまだありません。</p>';
 return h+ctNavHTML()+'</div>';
}
function ctSyncEdit(){
 const x=ui.ctEdit;if(!x)return;
 const g=id=>document.getElementById(id);
 if(g("ct2-name"))x.name=g("ct2-name").value;
 if(g("ct2-phone"))x.phone=g("ct2-phone").value;
 if(g("ct2-memo"))x.memo=g("ct2-memo").value;
 ["address","hours","person","url","departure","closure"].forEach(k=>{if(g("ct2-"+k))x[k]=g("ct2-"+k).value});
 if(g("ct2-fare"))x.fareOneWay=g("ct2-fare").value===""?null:Number(g("ct2-fare").value);
 if(g("ct-tags"))x.tags=g("ct-tags").value.split(",").map(t=>t.trim()).filter(Boolean);
 if(g("ct-fav"))x.fav=g("ct-fav").checked;
}
function ctPickHTML(){
 const x=ui.ctEdit;
 const rows=ctCats().map(c=>'<button type="button" class="vault-pick-row" onclick="ui.ctEdit.category=decodeURIComponent(\''+vaultEnc(c)+'\');ui.ctPick=false;render()">'+ctIcon(c)+'<span class="grow"><b>'+esc(c)+'</b></span>'+((x.category||"その他")===c?'<span>✓</span>':"")+'</button>').join("");
 return '<div class="vault-pick-overlay"><div class="card vault-list-card"><div class="vault-head"><h2 class="h2">カテゴリを選ぶ</h2><button type="button" class="vault-link" onclick="ui.ctPick=false;render()">✕ 閉じる</button></div><div class="vault-form-card">'+rows+'</div></div></div>';
}
function ctNew(){ui.ctEdit={name:"",phone:"",memo:"",category:ui.ctCatOpen||((ui.ctCat&&ui.ctCat!=="すべて")?ui.ctCat:"その他"),tags:[],fav:false};render()}
function ctEdit(id){const c=byId(data.contacts,id);if(!c)return;ui.ctEdit=JSON.parse(JSON.stringify(c));render()}
function ctSave(){
 const x=ui.ctEdit;if(!x)return;
 const name=document.getElementById("ct2-name").value.trim();
 if(!name){toast("名前を入れてね");return}
 const fav=document.getElementById("ct-fav").checked;
 const fareRaw=document.getElementById("ct2-fare").value.trim();
 if(fareRaw!==""&&(!Number.isInteger(Number(fareRaw))||Number(fareRaw)<0)){toast("片道運賃は0以上の整数で入れてね");return}
 const vals={name,phone:document.getElementById("ct2-phone").value.trim(),memo:document.getElementById("ct2-memo").value,
  address:document.getElementById("ct2-address").value.trim(),hours:document.getElementById("ct2-hours").value.trim(),person:document.getElementById("ct2-person").value.trim(),url:document.getElementById("ct2-url").value.trim(),fareOneWay:fareRaw===""?null:Number(fareRaw),departure:document.getElementById("ct2-departure").value.trim(),closure:document.getElementById("ct2-closure").value.trim(),
  category:document.getElementById("ct-cat").value,
  tags:document.getElementById("ct-tags").value.split(",").map(s=>s.trim()).filter(Boolean),
  fav,stars:fav?5:0,updatedAt:Date.now()};
 if(x.id){const c=byId(data.contacts,x.id);if(c)Object.assign(c,vals)}
 else data.contacts.push({id:uid(),categoryId:"",folderId:"",address:"",hours:"",person:"",url:"",fareOneWay:null,departure:"",closure:"",deletedAt:null,createdAt:Date.now(),...vals});
 ui.ctEdit=null;save();toast("保存完了");render();
}
function ctToggleFav(id){const c=byId(data.contacts,id);if(!c)return;c.fav=!ctFav(c);c.stars=c.fav?5:0;c.updatedAt=Date.now();save();render()}
function ctDelete(id){
 if(!cfm("連絡先を削除\nゴミ箱に移動します。復元できます。",()=>ctDelete(id)))return;
 const c=byId(data.contacts,id);if(!c)return;c.deletedAt=new Date().toISOString();c.updatedAt=Date.now();
 ui.ctEdit=null;save();toast("削除しました");render();
}
function ctRestore(id){const c=byId(data.contacts,id);if(!c)return;c.deletedAt=null;c.updatedAt=Date.now();save();toast("戻しました");render()}
function ctPurge(id){
 if(!cfm("完全に削除しますか？\n戻せません。",()=>ctPurge(id)))return;
 data.contacts=data.contacts.filter(y=>y.id!==id);save();toast("完全に削除しました");render();
}
