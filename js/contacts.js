function contactsHTML(){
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
 if(!inFolder)h+='<div class="seg memotodo-seg" role="tablist"><button type="button" class="'+((ui.contactSeg||"folder")==="folder"?"on":"")+'" onclick="ui.contactSeg=\'folder\';render()">フォルダ</button><button type="button" class="'+(ui.contactSeg==="contact"?"on":"")+'" onclick="ui.contactSeg=\'contact\';render()">連絡先</button></div>';
 if(!inFolder){
 h+='<div class="mm-search"><input type="search" id="contact-q" aria-label="連絡先を検索" placeholder="名前・電話番号・住所・担当者・URLで検索" value="'+esc(ui.contactQuery||"")+'" '
  +'oninput="ui.contactQuery=this.value;render();const e=document.getElementById(\'contact-q\');if(e){e.focus();e.setSelectionRange(e.value.length,e.value.length)}"><button type="button" class="btn" aria-label="連絡帳の設定" onclick="ui.contactSettings=!ui.contactSettings;render()">⚙️</button></div>';

 }
 if(!inFolder&&!q)h+='<div class="mm-highlights"><details class="mm-hl"><summary>⭐ 重要なフォルダ　'+impF.length+'件 <button type="button" class="helpbtn" onclick="event.preventDefault();alert(\'重要度★4以上のフォルダです\')">？</button></summary><div class="inner">'+(impF.length?impF.map(f=>'<div class="hl-row"><span class="hl-main"><span class="hl-title">📁 '+esc(f.name)+'</span></span><button type="button" class="btn hl-btn" onclick="openContactFolder(\''+f.id+'\')">開く</button></div>').join(""):'<p class="muted">ありません</p>')+'</div></details><details class="mm-hl"><summary>⭐ 重要な連絡先　'+impC.length+'件 <button type="button" class="helpbtn" onclick="event.preventDefault();alert(\'重要度★4以上の連絡先です\')">？</button></summary><div class="inner">'+(impC.length?impC.map(c=>'<div class="hl-row"><span class="hl-main"><span class="hl-title">📇 '+esc(c.name)+'</span></span><button type="button" class="btn hl-btn" onclick="openContactDetail(\''+c.id+'\')">開く</button></div>').join(""):'<p class="muted">ありません</p>')+'</div></details></div>';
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
 h+='</div><div class="mm-fixed-bottom" style="padding-left:0">';
 if(curId)h+='<div class="mm-toolbar-slim" style="margin-bottom:8px"><button type="button" class="btn" onclick="contactBack()">‹ 戻る</button></div>';
 h+='<button type="button" class="btn" style="min-height:52px;width:100%;background:var(--surface);color:var(--blue);border-radius:14px;font-weight:700;text-align:left;padding:0 16px" aria-label="連絡先・フォルダを追加" onclick="openContactPick()">＋ 連絡先を追加</button></div></div>';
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
 if(fareRaw!==""&&(!Number.isFinite(fareOneWay)||fareOneWay<0||!Number.isInteger(fareOneWay))){alert("片道の運賃は0以上の整数（円）で入力してください");return}
 if(urlRaw&&!url){alert("URLの形式を確認してください（例：https://example.com）");return}
 const folderId=f.folderId||"";
 if(!validFolderId(folderId,"contacts")){alert("連絡先を入れるフォルダを選んでください");return}
 if(!name){alert("名前を入力してください");return}
 const cat=byId(data.contactCats,f.categoryId);if(!cat){alert("カテゴリを選んでください");return}const stars=Math.max(0,Math.min(5,Number(f.stars)||0));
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
