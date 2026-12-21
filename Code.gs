// Google Apps Script backend for Secret Gift Chaos.
// 1) Create a NEW Google Sheet. 2) Extensions > Apps Script. 3) Replace Code.gs with this file.
// 4) Set ADMIN_PIN below, run setup() once, authorize. 5) Deploy as Web App: Execute as Me; access Anyone.
const ADMIN_PIN = "CHANGE_THIS_ADMIN_PIN";
const SHEETS = {people:"People", wishes:"Wishes", pairs:"Assignments", settings:"Settings"};
function setup(){
 const ss=SpreadsheetApp.getActiveSpreadsheet();
 Object.values(SHEETS).forEach(n=>{if(!ss.getSheetByName(n))ss.insertSheet(n)});
 headers_(SHEETS.people,["id","name","alias","pinHash","createdAt"]);
 headers_(SHEETS.wishes,["id","userId","title","image","link","updatedAt"]);
 headers_(SHEETS.pairs,["giverId","receiverId"]);
 headers_(SHEETS.settings,["key","value"]);
 setSetting_("drawOpen","false");setSetting_("drawStarted","false");
}
function doPost(e){
 try{
  const d=JSON.parse(e.postData.contents||"{}");let result;
  switch(d.action){
   case "login_or_register": result=loginOrRegister_(d);break;
   case "dashboard": auth_(d);result=dashboard_(d.userId);break;
   case "save_wish": auth_(d);result=saveWish_(d);break;
   case "delete_wish": auth_(d);result=deleteWish_(d);break;
   case "start_draw": result=startDraw_(d);break;
   case "draw": auth_(d);result=draw_(d.userId);break;
   default: throw new Error("Unknown action.");
  }
  return json_({ok:true,...result});
 }catch(err){return json_({ok:false,error:err.message||String(err)});}
}
function loginOrRegister_(d){
 const name=String(d.name||"").trim(),pin=String(d.pin||"");
 if(name.length<1||name.length>40||pin.length<4||pin.length>12)throw new Error("Enter a name and a 4–12 character PIN.");
 const sh=sheet_(SHEETS.people),rows=sh.getDataRange().getValues();
 const found=rows.slice(1).find(r=>String(r[1]).toLowerCase()===name.toLowerCase());
 if(found){if(found[3]!==hash_(pin))throw new Error("That name is already registered. Check your PIN.");return {user:{id:found[0],name:found[1],alias:found[2],pin}};}
 if(setting_("drawStarted")==="true")throw new Error("Registration is closed. Ask the organizer for help.");
 const id=Utilities.getUuid(),alias=aliasFor_(rows.length-1);
 sh.appendRow([id,name,alias,hash_(pin),new Date()]);
 return {user:{id,name,alias,pin}};
}
function auth_(d){if(!d.userId||!d.pin)throw new Error("Please log in again.");const r=sheet_(SHEETS.people).getDataRange().getValues().slice(1).find(x=>x[0]===d.userId);if(!r||r[3]!==hash_(String(d.pin)))throw new Error("Login expired. Please log in again.");}
function dashboard_(uid){
 const people=sheet_(SHEETS.people).getDataRange().getValues().slice(1),wishes=sheet_(SHEETS.wishes).getDataRange().getValues().slice(1);
 const feed=wishes.map(w=>{const p=people.find(x=>x[0]===w[1]);return p?{id:w[0],alias:p[2],title:w[2],image:w[3],link:w[4]}:null}).filter(Boolean);
 const mine=wishes.filter(w=>w[1]===uid).map(w=>({id:w[0],title:w[2],image:w[3],link:w[4]}));
 const pair=sheet_(SHEETS.pairs).getDataRange().getValues().slice(1).find(x=>x[0]===uid);
 let assignment=null;if(pair){const p=people.find(x=>x[0]===pair[1]);if(p)assignment={name:p[1],alias:p[2]};}
 return {myWishes:mine,feed,assignment,drawOpen:setting_("drawOpen")==="true"};
}
function saveWish_(d){
 const title=String(d.title||"").trim(),image=String(d.image||"").trim(),link=String(d.link||"").trim();
 if(!title||title.length>120)throw new Error("Wishlist title must be 1–120 characters.");
 [image,link].forEach(u=>{if(u&&!/^https?:\/\//i.test(u))throw new Error("Links must start with http:// or https://");});
 const sh=sheet_(SHEETS.wishes),rows=sh.getDataRange().getValues(),mine=rows.slice(1).filter(r=>r[1]===d.userId);
 if(d.wishId){const idx=rows.findIndex((r,i)=>i>0&&r[0]===d.wishId&&r[1]===d.userId);if(idx<1)throw new Error("Wishlist item not found.");sh.getRange(idx+1,3,1,4).setValues([[title,image,link,new Date()]]);}
 else{if(mine.length>=10)throw new Error("You can add up to 10 wishlist items.");sh.appendRow([Utilities.getUuid(),d.userId,title,image,link,new Date()]);}
 return {};
}
function deleteWish_(d){const sh=sheet_(SHEETS.wishes),rows=sh.getDataRange().getValues();const i=rows.findIndex((r,n)=>n>0&&r[0]===d.wishId&&r[1]===d.userId);if(i<1)throw new Error("Wishlist item not found.");sh.deleteRow(i+1);return {};}
function startDraw_(d){
 if(String(d.adminPin||"")!==ADMIN_PIN)throw new Error("Incorrect organizer PIN.");
 const lock=LockService.getScriptLock();lock.waitLock(20000);
 try{
  if(setting_("drawStarted")==="true")throw new Error("The draw has already started.");
  const people=sheet_(SHEETS.people).getDataRange().getValues().slice(1);
  if(people.length<2)throw new Error("At least two participants are needed.");
  // Randomly shuffle until no participant is assigned to themselves.
  let receivers=people.map(p=>p[0]),valid=false;
  for(let tries=0;tries<10000&&!valid;tries++){receivers=shuffle_(people.map(p=>p[0]));valid=people.every((p,i)=>p[0]!==receivers[i]);}
  if(!valid)throw new Error("Could not create a valid draw. Please try again.");
  const sh=sheet_(SHEETS.pairs);sh.clearContents();sh.appendRow(["giverId","receiverId"]);
  people.forEach((p,i)=>sh.appendRow([p[0],receivers[i]]));
  setSetting_("drawStarted","true");setSetting_("drawOpen","true");
  return {message:"Draw is open! All assignments are locked."};
 }finally{lock.releaseLock();}
}
function draw_(uid){
 if(setting_("drawOpen")!=="true")throw new Error("The organizer has not opened the draw yet.");
 const rows=sheet_(SHEETS.pairs).getDataRange().getValues().slice(1),pair=rows.find(r=>r[0]===uid);
 if(!pair)throw new Error("No assignment found. Contact the organizer.");
 const p=sheet_(SHEETS.people).getDataRange().getValues().slice(1).find(r=>r[0]===pair[1]);
 return {assignment:{name:p[1],alias:p[2]}};
}
function aliasFor_(n){const a=["🦧 Smiley Monkey","🦜 Parrot Talker","🥔 Dancing Potato","🦆 Angry Duck","🐸 Drama Frog","🦝 Sneaky Raccoon","🍌 Banana Boss","🐙 Octopus CEO","🦖 Tiny T-Rex","🐔 Chicken Nugget","🦩 Fancy Flamingo","🦔 Spiky Potato","🦀 Cranky Crab","🐧 Wobbly Penguin","🦥 Sleepy Sloth","🦄 Budget Unicorn"];return a[n%a.length]+" #"+(n+1);}
function headers_(n,h){const s=sheet_(n);if(s.getLastRow()===0)s.appendRow(h);else s.getRange(1,1,1,h.length).setValues([h]);}
function sheet_(n){return SpreadsheetApp.getActiveSpreadsheet().getSheetByName(n);}
function setting_(k){const r=sheet_(SHEETS.settings).getDataRange().getValues().slice(1).find(x=>x[0]===k);return r?String(r[1]):"";}
function setSetting_(k,v){const s=sheet_(SHEETS.settings),r=s.getDataRange().getValues(),i=r.findIndex((x,n)=>n>0&&x[0]===k);if(i>0)s.getRange(i+1,2).setValue(v);else s.appendRow([k,v]);}
function hash_(s){return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s,Utilities.Charset.UTF_8).map(b=>("0"+(b&255).toString(16)).slice(-2)).join("");}
function shuffle_(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
function json_(o){return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);}
