/* =====================================================================
   DOKUMENTŲ SEGTUVAI – testinis modulis (Aktai → Dokumentų segtuvai).
   – įkeliamas tik iš admin-bankrotas-TEST.html;
   – rodomas tik testinei bylai B-ZBKND („Imonei ragas, UAB“, Test adminas);
     duomenų bazė kitų bylų įrašų taip pat nepriima (insolvency_doc_* politikos);
   – aktas formuojamas esamame aktų modulyje (tipas documents_sg), lipdukai – esamu lipdukų langu.
   Įkeliama PO pagrindinio puslapio skripto.
   ===================================================================== */
(function(){
'use strict';
const TEST_CASE='5be69de5-1f98-46f5-b1b3-1d960d5a02d4', SG='documents_sg', T='insolvency_doc_';
const anchor=document.getElementById('paneActs');
if(!anchor||typeof TOP_TABS==='undefined')return;
const el=i=>document.getElementById(i);

/* ---------- išvaizda ir langas ---------- */
document.head.insertAdjacentHTML('beforeend',`<style>
#paneBinders .sg-top{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}
#paneBinders .sg-btns{display:flex;gap:8px;flex-wrap:wrap}
#paneBinders .sg-kpi{display:flex;gap:22px;flex-wrap:wrap;margin:14px 0}
#paneBinders .sg-kpi b{display:block;font-size:22px;line-height:1.2;color:var(--ink);font-variant-numeric:tabular-nums}
#paneBinders .sg-kpi span{font-size:12.5px;color:var(--muted)}
#paneBinders .sg-seg{display:flex;gap:4px;border-bottom:1px solid var(--bd);margin-bottom:14px;overflow-x:auto}
#paneBinders .sg-seg button{flex:none;border:0;background:none;padding:10px 14px;min-height:44px;font:inherit;font-weight:600;color:var(--muted);cursor:pointer;border-bottom:2px solid transparent}
#paneBinders .sg-seg button[aria-selected=true]{color:var(--navy);border-color:var(--navy)}
.sg-scan{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:18px;align-items:start}
.sg-cam{position:relative;background:#0B1E3F;border-radius:8px;overflow:hidden;aspect-ratio:4/3;display:flex;align-items:center;justify-content:center;color:#fff;text-align:center}
.sg-cam video,.sg-cam img{width:100%;height:100%;object-fit:contain;display:block}
.sg-lines{border:1px solid var(--bd);border-radius:8px;overflow:hidden}
.sg-line{display:flex;justify-content:space-between;gap:12px;width:100%;padding:10px 12px;min-height:46px;border:0;border-bottom:1px solid var(--bd2);background:#fff;text-align:left;font:inherit;color:var(--txt);cursor:pointer}
.sg-line:last-child{border-bottom:0}.sg-line[aria-pressed=true]{background:var(--gold-bg)}
.sg-line small{display:block;color:var(--muted)}.sg-line b{white-space:nowrap;font-variant-numeric:tabular-nums}
.sg-ok{color:var(--ok)}.sg-more{color:var(--warn)}
.sg-code{font-family:ui-monospace,Menlo,Consolas,monospace;white-space:nowrap}
.sg-tw{overflow-x:auto}.sg-row{cursor:pointer}.sg-row:hover td{background:var(--hov)}
dialog.sgd{margin:auto;border:1px solid var(--bd);border-radius:10px;padding:20px 22px;width:min(720px,calc(100vw - 20px));max-height:calc(100vh - 20px);overflow:auto;color:var(--txt)}
dialog.sgd::backdrop{background:rgba(23,38,54,.45)}dialog.sgd h2{font-size:17px;color:var(--ink);margin:0 0 10px}
dialog.sgd .sg-foot{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;margin-top:16px}
.sg-hist{font-size:12.5px;margin:4px 0 0;padding-left:18px}.sg-hist li{margin-bottom:4px}
.sg-act #actRows button,.sg-act #addRowBtn,.sg-act #pasteRowsBtn,.sg-act #actAssetSrc{display:none!important}
body.perm-view #paneBinders .sg-w,body.perm-view dialog.sgd .sg-w{display:none!important}
@media(max-width:860px){.sg-scan{grid-template-columns:minmax(0,1fr)}}
</style>`);
const pane=document.createElement('div');pane.id='paneBinders';pane.className='card hidden';
anchor.parentNode.insertBefore(pane,anchor.nextSibling);
PANE_OF.binders='paneBinders';ALL_PANES.push('paneBinders');
const setTop0=setTop;
setTop=function(top){TOP_TABS.acts=CURRENT&&CURRENT.id===TEST_CASE?[['acts','Perdavimo aktai'],['binders','Dokumentų segtuvai']]:[['acts','Perdavimo aktai']];return setTop0.apply(this,arguments)};
const openPane0=openPane;
openPane=function(key){camStop();openPane0.apply(this,arguments);if(key==='binders')load()};

/* ---------- duomenys ---------- */
let LOC=[],LISTS=[],LINES=[],BOX=[],BIN=[],ACTN=new Map(),caseId=null,VIEW='scan',CURBOX='',CURLINE='',JOB=null,Q='',FLOC='',FBOX='',MSG='';
const by=(a,id)=>a.find(x=>x.id===id)||null;
const ERR={FORBIDDEN:'Šis modulis kol kas veikia tik testinėje byloje.',PREFIX_NOT_SET:'Bylos kortelėje nenurodytas trumpinys – be jo negalima sudaryti numerių.',BINDERS_CHANGED:'Dalis segtuvų ką tik įtraukta į kitą aktą. Sąrašas atnaujintas, bandykite dar kartą.',IN_ACT:'Segtuvas įtrauktas į aktą, todėl lipduko atlaisvinti negalima.',BAD_COUNT:'Lipdukų skaičius turi būti nuo 1 iki 1000.'};
const etxt=e=>{const m=(e&&e.message)||String(e);const k=Object.keys(ERR).find(k=>m.includes(k));return k?ERR[k]:/fetch|network|load failed/i.test(m)?'Nėra ryšio su serveriu. Neišsaugota – patikrinkite internetą ir bandykite dar kartą.':m};
const ok=r=>{if(r.error)throw r.error;return r.data};
async function all(t,q){const out=[];for(let i=0;;i+=1000){const d=ok(await q(sb.from(T+t).select('*')).range(i,i+999));out.push(...d);if(d.length<1000)return out}}
async function pull(){
  const id=CURRENT.id,c=q=>q.eq('case_id',id);
  const [loc,li,ln,bx,bn,ac]=await Promise.all([all('locations',q=>q.eq('is_active',true).order('sort_order').order('address')),all('lists',q=>c(q).order('created_at')),
    all('list_lines',q=>c(q).order('list_id').order('line_no')),all('boxes',q=>c(q).order('code')),all('binders',q=>c(q).order('code')),
    sb.from('insolvency_acts').select('id,act_no,act_date,status,pdf_path,meta').eq('case_id',id)]);
  if(!CURRENT||CURRENT.id!==id)return false;
  LOC=loc;LISTS=li;LINES=ln;BOX=bx;BIN=bn;ACTN=new Map(ok(ac).map(a=>[a.id,a]));return true}
async function load(){
  if(!CURRENT||CURRENT.id!==TEST_CASE){pane.innerHTML='<div class="muted">Dokumentų segtuvų modulis kol kas veikia tik testinėje byloje.</div>';return}
  if(caseId!==CURRENT.id){caseId=CURRENT.id;CURBOX=CURLINE='';JOB=null;VIEW='scan'}
  if(!BIN.length)pane.innerHTML='<div class="muted">Kraunama…</div>';
  try{if(await pull()){if(!BOX.some(b=>b.id===CURBOX))CURBOX=BOX[0]?.id||'';draw()}}catch(e){pane.innerHTML='<div class="error">'+esc(etxt(e))+'</div>'}}
const used=()=>BIN.filter(b=>b.status==='used'),got=l=>BIN.filter(b=>b.line_id===l.id).length;
const adr=id=>by(LOC,id)?.address||'',boxN=b=>b?b.code+(b.src_no?' (įmonės Nr. '+b.src_no+')':''):'Be dėžės';
const defLoc=()=>LOC.find(l=>l.is_default_storage)||LOC[0];
const core=s=>String(s||'').toLowerCase().replace(/\b(uab|ab|mb|vši|buab|ruab|įį)\b/g,'').replace(/[„“"”',.]/g,' ').replace(/\s+/g,' ').trim();
const opt=(v,t,s)=>`<option value="${esc(v)}"${v===s?' selected':''}>${esc(t)}</option>`;
const locOpts=s=>LOC.map(l=>opt(l.id,l.address,s)).join('');
const plural=(n,a,b,c)=>{const d=n%10,h=n%100;return d===1&&h!==11?a:d===0||(h>10&&h<20)?c:b};
const segt=n=>n+' '+plural(n,'segtuvas','segtuvai','segtuvų');

/* ---------- pagrindinis vaizdas ---------- */
function draw(){
  const u=used().length,exp=LINES.reduce((s,l)=>s+l.qty,0),left=LINES.reduce((s,l)=>s+Math.max(0,l.qty-got(l)),0),extra=used().filter(b=>!b.line_id).length+LINES.reduce((s,l)=>s+Math.max(0,got(l)-l.qty),0),free=BIN.length-u;
  pane.innerHTML=`<div class="sg-top"><strong>Dokumentų segtuvai</strong><div class="sg-btns">
    <button class="btn btn-sm btn-ghost sg-w" data-a="import">Įkelti įmonės sąrašą</button>
    <button class="btn btn-sm btn-ghost sg-w" data-a="labels">Lipdukai</button>
    <button class="btn btn-sm sg-w" data-a="act">Formuoti perdavimo aktą</button></div></div>
  <div class="sg-kpi"><div><b>${u}</b><span>nuskenuota segtuvų</span></div>${LINES.length?`<div><b>${exp}</b><span>pagal įmonės sąrašą</span></div><div><b>${left}</b><span>dar nerasta</span></div><div><b>${extra}</b><span>papildomų, nėra sąraše</span></div>`:''}<div><b>${free}</b><span>laisvų lipdukų</span></div></div>
  <div id="sgMsg" aria-live="polite">${MSG}</div>
  <div class="sg-seg" role="tablist">${[['scan','Skenavimas'],['find','Segtuvai ir paieška'],['boxes','Dėžės ir vietos'],['list','Įmonės sąrašas']].map(([k,t])=>`<button role="tab" aria-selected="${VIEW===k}" data-v="${k}">${t}</button>`).join('')}</div>
  <div id="sgBody"></div>`;MSG='';
  pane.querySelectorAll('[data-v]').forEach(b=>b.onclick=()=>{if(JOB&&!dropJob())return;camStop();VIEW=b.dataset.v;draw()});
  pane.querySelector('[data-a=import]').onclick=importDlg;pane.querySelector('[data-a=labels]').onclick=labelsDlg;pane.querySelector('[data-a=act]').onclick=actDlg;
  ({scan:drawScan,find:drawFind,boxes:drawBoxes,list:drawList})[VIEW]()}
const say=(t,k)=>{const m=el('sgMsg');if(m)m.innerHTML=t?`<div class="${k||'success'}">${esc(t)}</div>`:''};
const body=()=>el('sgBody');

/* ---------- skenavimas ---------- */
let stream=null,timer=0,busy=false,det=null,camOn=false,lastCode='',lastN=0,skip='',gone=0;
function lib(src,test){return test()?Promise.resolve():new Promise((r,j)=>{const s=document.createElement('script');s.src=src;s.onload=r;s.onerror=()=>j(new Error('Nepavyko įkelti QR skaitymo bibliotekos.'));document.head.appendChild(s)})}
const needQr=async()=>{if('BarcodeDetector' in window&&!det){try{if((await BarcodeDetector.getSupportedFormats()).includes('qr_code'))det=new BarcodeDetector({formats:['qr_code']})}catch(_){}}if(!det)await lib('https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js',()=>window.jsQR)};
async function decode(cv){
  if(det){try{const r=await det.detect(cv);if(r.length)return r.map(x=>x.rawValue).find(uid)||r[0].rawValue;return ''}catch(_){det=null;await needQr()}}
  const c=cv.getContext('2d',{willReadFrequently:true}),d=c.getImageData(0,0,cv.width,cv.height);return window.jsQR(d.data,cv.width,cv.height,{inversionAttempts:'dontInvert'})?.data||''}
// QR → įrašo ID (22 ženklai base64url, kaip ir turto lipdukuose)
function uid(s){const m=/s\.html#([A-Za-z0-9_-]{22})$/.exec(String(s||'').trim());if(!m)return '';try{const b=atob(m[1].replace(/-/g,'+').replace(/_/g,'/')+'==');let h='';for(let i=0;i<16;i++)h+=('0'+b.charCodeAt(i).toString(16)).slice(-2);return h.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/,'$1-$2-$3-$4-$5')}catch(_){return ''}}
function shot(src,w,h,max){const k=Math.min(1,max/Math.max(w,h)),c=document.createElement('canvas');c.width=Math.round(w*k);c.height=Math.round(h*k);c.getContext('2d',{willReadFrequently:true}).drawImage(src,0,0,c.width,c.height);return c}
function camStop(){camOn=false;clearTimeout(timer);if(stream){stream.getTracks().forEach(t=>t.stop());stream=null}}
async function camStart(){
  const box=el('sgCam');if(!box)return;box.innerHTML='<span>Įjungiama kamera…</span>';camOn=true;lastCode='';
  try{await needQr();
    if(!navigator.mediaDevices?.getUserMedia)throw new Error('Naršyklė neleidžia naudoti kameros.');
    const s=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1080}}});
    if(!camOn||!el('sgCam')){s.getTracks().forEach(t=>t.stop());return}
    stream=s;const v=document.createElement('video');v.playsInline=true;v.muted=true;v.srcObject=s;box.replaceChildren(v);await v.play();tick(v)
  }catch(e){camOn=false;if(el('sgCam')){box.innerHTML='<span>Kamera neįjungta</span>';say(/denied|NotAllowed/i.test(e.name+e.message)?'Naršyklei neleista naudoti kameros. Leiskite ją naršyklės nustatymuose arba spauskite „Fotografuoti“.':'Kameros įjungti nepavyko. Spauskite „Fotografuoti“ arba įveskite numerį. '+(e.message||''),'error')}}
  camBtn()}
const camBtn=()=>{const b=el('sgCamBtn');if(b)b.textContent=camOn?'Išjungti kamerą':'Įjungti kamerą'};
function tick(v){clearTimeout(timer);timer=setTimeout(async()=>{
  if(!camOn||!v.isConnected)return;
  if(!busy&&v.videoWidth){busy=true;try{const c=shot(v,v.videoWidth,v.videoHeight,1920);let t=await decode(c);
    // ką tik patvirtintas segtuvas dar gali būti kadre – jis praleidžiamas, kol dingsta
    if(skip&&uid(t)===skip){t='';gone=0}else if(skip&&(t||++gone>8))skip='';
    // tas pats kodas du kadrus iš eilės – vaizdas stabilus, nuotrauka bus ryški
    if(t&&t===lastCode)lastN++;else{lastCode=t;lastN=t?1:0}
    if(lastN>=2&&camOn){lastCode='';lastN=0;await found(t,c)}}catch(_){}finally{busy=false}}
  if(camOn)tick(v)},150)}
async function photo(file){
  say('Skaitoma nuotrauka…','muted');
  try{await needQr();const im=await createImageBitmap(file,{imageOrientation:'from-image'});let t='';
    for(const m of [2000,1400,2800,900]){t=await decode(shot(im,im.width,im.height,m));if(uid(t))break}
    if(!t){say('Nuotraukoje nerasta QR kodo. Fotografuokite arčiau, kad lipdukas būtų ryškus.','error');return}
    await found(t,shot(im,im.width,im.height,1920))}catch(e){say(etxt(e),'error')}}
function byNumber(s){
  s=String(s).toUpperCase().replace(/\s/g,'');const m=/(?:^|-)?(SG|DZ)?-?0*(\d+)$/.exec(s);if(!m)return null;const k=m[1]==='DZ'?'DZ':'SG',n=+m[2];
  return (k==='DZ'?BOX:BIN).find(x=>+x.code.split('-').pop()===n)?.id||null}
async function found(txt,frame){
  const id=uid(txt);if(!id){say('Tai ne segtuvo ar dėžės lipdukas.','error');return}
  await take(id,frame,camOn)}
async function take(id,frame,cam){
  if(JOB)return;const bx=by(BOX,id);
  if(bx){CURBOX=bx.id;CURLINE='';const on=camOn;navigator.vibrate?.(60);if(on&&stream)drawLines();else draw();say('Pasirinkta dėžė '+boxN(bx)+'.');return}
  let b;try{const r=ok(await sb.from(T+'binders').select('*').eq('id',id).eq('case_id',CURRENT.id));b=r[0]}catch(e){say(etxt(e),'error');return}
  if(!b){say('Šis lipdukas nepriklauso šiai bylai.','error');return}
  const i=BIN.findIndex(x=>x.id===b.id);i<0?BIN.push(b):BIN[i]=b;navigator.vibrate?.(60);
  if(b.status==='used'){camStop();VIEW==='scan'&&drawScan();card(b.id,'Šis lipdukas jau priskirtas.');return}
  camStop();JOB={b,cam,url:frame?frame.toDataURL('image/jpeg',.85):'',ai:frame?'run':'none',touched:new Set(),path:null,up:null};
  const open=LINES.filter(l=>l.box_id===CURBOX&&got(l)<l.qty),l=by(LINES,CURLINE)&&got(by(LINES,CURLINE))<by(LINES,CURLINE).qty?by(LINES,CURLINE):open.length===1?open[0]:null;
  setLine(l);say('');drawScan();if(frame)readSpine(JOB,frame)}
function setLine(l){const J=JOB;J.line=l?l.id:'';for(const [k,v] of [['type',l?.doc_type],['period',l?.period],['notes',l?.notes]])if(!J.touched.has(k))J[k]=v||J['ai_'+k]||''}
async function readSpine(J,frame){
  const path=`${CURRENT.case_short_code}/segtuvai/${J.b.code}_${Date.now()}.jpg`,caseNow=CURRENT.id;
  J.up=(async()=>{const blob=await new Promise(r=>frame.toBlob(r,'image/jpeg',.85));ok(await sb.storage.from('insolvency-docs').upload(path,blob,{contentType:'image/jpeg'}));J.path=path})();
  try{await J.up;
    const ls=[...LINES].sort((a,b)=>(b.box_id===CURBOX)-(a.box_id===CURBOX)).slice(0,300),{data:{session}}=await sb.auth.getSession();
    const r=await fetch(SUPABASE_URL+'/functions/v1/doc-spine-read-test',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+session?.access_token,apikey:SUPABASE_ANON_KEY},body:JSON.stringify({path,case_id:caseNow,lines:ls.map((l,i)=>({i,t:l.doc_type,p:l.period,n:l.notes}))})});
    const j=await r.json().catch(()=>({}));if(!j.success)throw new Error(j.error||'ai');
    if(JOB!==J)return;const x=j.result;J.res=x;J.ai=x.text?'done':'empty';
    if(x.text&&x.confidence!=='low'){J.ai_type=x.doc_type;J.ai_period=x.period;J.ai_notes=x.notes;
      let l=ls[x.line]||null;const same=l&&LINES.find(y=>y.box_id===CURBOX&&core(y.doc_type)===core(l.doc_type)&&y.period===l.period);
      if(!J.touched.has('line'))setLine(same||l||null);
      if(x.notes&&!J.touched.has('notes')&&!J.notes.includes(x.notes))J.notes=[J.notes,x.notes].filter(Boolean).join('; ')}
  }catch(e){if(JOB!==J)return;J.ai='fail'}
  // perpiešiant formą žmogaus rašomas laukas nepametamas
  const f=document.activeElement,id=f&&/^sf[TPN]$/.test(f.id)?f.id:'',p=id?f.selectionStart:0;drawScan();if(id&&el(id)){el(id).focus();el(id).setSelectionRange(p,p)}}
function dropJob(){if(!JOB)return true;if(!confirm('Segtuvas '+JOB.b.code+' dar nepatvirtintas. Atsisakyti šio skenavimo?'))return false;const J=JOB;JOB=null;J.up?.then(()=>J.path&&sb.storage.from('insolvency-docs').remove([J.path])).catch(()=>{});return true}
function linesHtml(){
  const ls=LINES.filter(l=>l.box_id===CURBOX),ex=used().filter(b=>b.box_id===CURBOX&&by(LINES,b.line_id)?.box_id!==CURBOX);
  return `<label class="label" for="sgBox">Dėžė, kurios segtuvus skenuojate</label><select class="select" id="sgBox">${opt('','Be dėžės',CURBOX)}${BOX.map(b=>opt(b.id,boxN(b)+' – '+used().filter(x=>x.box_id===b.id).length+(LINES.some(l=>l.box_id===b.id)?' iš '+LINES.filter(l=>l.box_id===b.id).reduce((s,l)=>s+l.qty,0):''),CURBOX)).join('')}</select>
  <div class="sg-lines" style="margin-top:12px">${ls.map(l=>{const n=got(l);return `<button class="sg-line" data-l="${l.id}" aria-pressed="${l.id===(JOB?JOB.line:CURLINE)}"><span>${esc(l.doc_type)}${l.period?' · '+esc(l.period):''}<small>${BIN.filter(b=>b.line_id===l.id).map(b=>esc(b.code)).join(', ')||esc(l.notes||'')}</small></span><b class="${n>l.qty?'sg-more':n===l.qty?'sg-ok':''}">${n} / ${l.qty}</b></button>`}).join('')||'<div class="muted" style="padding:12px">'+(LINES.length?'Šiai dėžei įmonės sąraše eilučių nėra.':'Įmonės sąrašas neįkeltas – aprašas bus siūlomas pagal nugarėlės užrašą.')+'</div>'}
  ${ex.map(b=>`<button class="sg-line" data-c="${b.id}"><span>${esc(b.doc_type)}${b.period?' · '+esc(b.period):''}<small>${esc(b.code)} · nėra šios dėžės sąraše</small></span><b class="sg-more">papildomas</b></button>`).join('')}</div>`}
function drawLines(){const h=el('sgLines');if(!h)return;h.innerHTML=linesHtml();
  el('sgBox').onchange=e=>{CURBOX=e.target.value;CURLINE='';JOB&&readForm();drawLines();JOB&&drawForm()};
  h.querySelectorAll('[data-l]').forEach(b=>b.onclick=()=>{if(JOB){readForm();JOB.touched.add('line');['type','period'].forEach(k=>JOB.touched.delete(k));setLine(by(LINES,b.dataset.l));drawForm()}else CURLINE=CURLINE===b.dataset.l?'':b.dataset.l;drawLines()});
  h.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>card(b.dataset.c))}
function drawScan(){
  if(!body()||VIEW!=='scan')return;
  if(!BIN.length){body().innerHTML='<div class="muted">Pradžiai:</div><ol style="line-height:1.9;font-size:14px"><li>Įkelkite įmonės sąrašą, jei jį turite.</li><li>Atsispausdinkite lipdukus.</li><li>Klijuokite lipduką ant segtuvo nugarėlės ir skenuokite.</li></ol>';return}
  body().innerHTML='<div class="sg-scan"><div id="sgLeft"></div><div id="sgLines"></div></div>';
  if(JOB)drawForm();else{
    el('sgLeft').innerHTML=`<div class="sg-cam" id="sgCam"><span>Nukreipkite kamerą taip, kad matytųsi lipdukas ir nugarėlės užrašas</span></div>
    <div class="sg-btns sg-w" style="margin-top:10px"><button class="btn" id="sgCamBtn">Įjungti kamerą</button><button class="btn btn-ghost" id="sgPhBtn">Fotografuoti</button><input type="file" id="sgPh" accept="image/*" capture="environment" class="hidden"></div>
    <form id="sgNo" class="sg-w" style="display:flex;gap:8px;margin-top:10px;max-width:360px"><input class="input" id="sgNoI" aria-label="Lipduko numeris" placeholder="Arba įveskite numerį, pvz. 57"><button class="btn btn-ghost">Rasti</button></form>`;
    el('sgCamBtn').onclick=()=>{if(camOn){camStop();drawScan()}else camStart()};el('sgPhBtn').onclick=()=>el('sgPh').click();
    el('sgPh').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f){camStop();photo(f)}};
    el('sgNo').onsubmit=e=>{e.preventDefault();const id=byNumber(el('sgNoI').value);id?take(id,null):say('Tokio numerio šioje byloje nėra.','error')}}
  drawLines()}
function readForm(){if(!JOB||!el('sfT'))return;JOB.type=el('sfT').value;JOB.period=el('sfP').value;JOB.notes=el('sfN').value}
function drawForm(){
  const J=JOB,h=el('sgLeft');if(!J||!h)return;const l=by(LINES,J.line),bx=by(BOX,CURBOX);
  const ai={run:'Skaitomas nugarėlės užrašas… Galite nelaukti ir pasirinkti eilutę patys.',done:'Ant nugarėlės: „'+(J.res?.text||'')+'“'+(J.res?.confidence==='low'?' – perskaityta nepatikimai, patikrinkite.':''),empty:'Nugarėlėje užrašo neperskaityta. Pasirinkite eilutę arba įrašykite patys.',fail:'Užrašo nuskaityti nepavyko. Pasirinkite eilutę arba įrašykite patys.',none:''}[J.ai];
  const warn=l&&got(l)>=l.qty?'Šioje eilutėje jau yra visi '+l.qty+' – segtuvas bus pažymėtas kaip papildomas.':l&&l.box_id&&l.box_id!==CURBOX?'Pagal įmonės sąrašą šis segtuvas turi būti dėžėje '+boxN(by(BOX,l.box_id))+'. Bus įrašyta ta dėžė, kurią pasirinkote.':'';
  h.innerHTML=`${J.url?'<div class="sg-cam"><img alt="Segtuvo nugarėlė"></div>':''}
  <div style="margin-top:10px;font-size:18px"><b class="sg-code">${esc(J.b.code)}</b></div>${ai?`<div class="muted" aria-live="polite" style="margin-top:4px">${esc(ai)}</div>`:''}
  <label class="label" for="sfT">Dokumentų tipas</label><input class="input" id="sfT" list="sfTL"><datalist id="sfTL">${[...new Set([...LINES.map(x=>x.doc_type),...used().map(x=>x.doc_type)])].map(x=>`<option value="${esc(x)}">`).join('')}</datalist>
  <label class="label" for="sfP">Laikotarpis</label><input class="input" id="sfP">
  <label class="label" for="sfN">Pastabos (kas segtuve, jei žinoma)</label><input class="input" id="sfN">
  <div class="muted" style="margin-top:8px">${bx?'Dėžė '+esc(boxN(bx))+', '+esc(adr(bx.location_id)):'Be dėžės, '+esc(adr(defLoc()?.id))}</div>${warn?`<div class="sg-more" style="font-size:13px;margin-top:6px">${esc(warn)}</div>`:''}
  <div id="sfE" aria-live="polite"></div>
  <div class="sg-btns" style="margin-top:12px"><button class="btn" id="sfOk">Patvirtinti ir skenuoti kitą</button><button class="btn btn-ghost" id="sfNo">Atšaukti</button></div>`;
  if(J.url)h.querySelector('img').src=J.url;
  for(const [i,k] of [['sfT','type'],['sfP','period'],['sfN','notes']]){el(i).value=J[k]||'';el(i).oninput=()=>{J.touched.add(k);J[k]=el(i).value}}
  el('sfNo').onclick=()=>{if(dropJob())drawScan()};
  el('sfOk').onclick=async()=>{readForm();const E=(t)=>{el('sfE').innerHTML='<div class="error">'+esc(t)+'</div>';el('sfOk').disabled=false};
    if(!J.type.trim())return E('Įrašykite dokumentų tipą arba pasirinkite eilutę.');el('sfOk').disabled=true;
    let noPh=false;try{await J.up}catch(_){noPh=true}
    try{const r=ok(await sb.from(T+'binders').update({status:'used',doc_type:J.type.trim(),period:J.period.trim()||null,notes:J.notes.trim()||null,line_id:J.line||null,box_id:CURBOX||null,location_id:defLoc().id,photo_path:J.path,ai:J.res||null}).eq('id',J.b.id).eq('status','free').select());
      if(!r.length){JOB=null;await pull();draw();say('Šis lipdukas ką tik priskirtas kitame įrenginyje.','error');return}
      const i=BIN.findIndex(x=>x.id===J.b.id);BIN[i]=r[0];skip=J.b.id;gone=0;CURLINE=J.line&&got(by(LINES,J.line))<by(LINES,J.line).qty?J.line:'';JOB=null;
      const left=LINES.filter(x=>x.box_id===CURBOX).reduce((s,x)=>s+Math.max(0,x.qty-got(x)),0);
      MSG=`<div class="success">${esc(J.b.code)} priskirtas: ${esc(J.type)}${J.period?', '+esc(J.period):''}.${CURBOX&&LINES.some(x=>x.box_id===CURBOX)?left?' Šioje dėžėje liko '+left+'.':' Dėžė užbaigta.':''}${noPh?' Nuotraukos išsaugoti nepavyko.':''}</div>`;
      draw();if(J.cam)camStart()}catch(e){E(etxt(e))}}}

/* ---------- segtuvai ir paieška ---------- */
const plain=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const years=p=>{const y=(String(p||'').match(/(?:19|20)\d\d/g)||[]).map(Number);return y.length?[Math.min(...y),Math.max(...y)]:null};
function match(b,q){const s=plain([b.code,b.doc_type,b.period,b.notes,b.extra,b.ai?.text,by(BOX,b.box_id)?.code,adr(b.location_id)].join(' '));
  return plain(q).split(/\s+/).filter(Boolean).every(t=>{if(s.includes(t))return true;const y=years(b.period);return /^(19|20)\d\d$/.test(t)&&y&&+t>=y[0]&&+t<=y[1]})}
function drawFind(){
  body().innerHTML=`<div class="row"><div><label class="label" for="sgQ">Paieška</label><input class="input" id="sgQ" placeholder="Pvz. sodros 2017" value="${esc(Q)}"></div>
  <div><label class="label" for="sgFB">Dėžė</label><select class="select" id="sgFB">${opt('','Visos',FBOX)}${opt('-','Be dėžės',FBOX)}${BOX.map(b=>opt(b.id,boxN(b),FBOX)).join('')}</select></div>
  <div><label class="label" for="sgFL">Saugojimo adresas</label><select class="select" id="sgFL">${opt('','Visi',FLOC)}${locOpts(FLOC)}</select></div></div><div id="sgT" class="sg-tw" style="margin-top:12px"></div>`;
  const t=()=>{const r=used().filter(b=>(!FBOX||(FBOX==='-'?!b.box_id:b.box_id===FBOX))&&(!FLOC||b.location_id===FLOC)&&match(b,Q));
    el('sgT').innerHTML=r.length?`<div class="muted" style="margin-bottom:6px">Rasta: ${segt(r.length)}${r.length>300?' (rodoma 300, patikslinkite paiešką)':''}</div><table><thead><tr><th>Numeris</th><th>Dokumentų tipas</th><th>Laikotarpis</th><th>Pastabos</th><th>Dėžė</th><th>Saugojimo adresas</th><th>Aktas</th></tr></thead><tbody>${r.slice(0,300).map(b=>`<tr class="sg-row" data-c="${b.id}"><td><button class="btn btn-sm btn-ghost sg-code">${esc(b.code)}</button></td><td>${esc(b.doc_type)}</td><td>${esc(b.period)}</td><td>${esc(b.notes)}</td><td class="sg-code">${esc(by(BOX,b.box_id)?.code||'–')}</td><td>${esc(adr(b.location_id))}${by(BOX,b.box_id)?.shelf?'<div class="muted">'+esc(by(BOX,b.box_id).shelf)+'</div>':''}</td><td>${esc(ACTN.get(b.intake_act_id)?.act_no||'')}</td></tr>`).join('')}</tbody></table>`:'<div class="muted">'+(used().length?'Pagal paiešką nieko nerasta.':'Dar nėra nuskenuotų segtuvų.')+'</div>';
    el('sgT').querySelectorAll('[data-c]').forEach(x=>x.onclick=()=>card(x.dataset.c))};
  el('sgQ').oninput=e=>{Q=e.target.value;t()};el('sgFB').onchange=e=>{FBOX=e.target.value;t()};el('sgFL').onchange=e=>{FLOC=e.target.value;t()};t()}

/* ---------- langai ---------- */
function dlg(html){const d=document.createElement('dialog');d.className='sgd';d.innerHTML=html;document.body.appendChild(d);d.addEventListener('close',()=>d.remove());d.querySelectorAll('[data-x]').forEach(b=>b.onclick=()=>d.close());d.showModal();return d}
const derr=(d,t)=>{d.querySelector('.sgE').innerHTML=t?'<div class="error">'+esc(t)+'</div>':''};
async function askLoc(){const a=prompt('Naujas saugojimo adresas (gatvė, namas, miestas):');if(a===null)return null;const v=a.trim().replace(/\s+/g,' ');if(v.length<3)return null;
  const ex=LOC.find(l=>plain(l.address)===plain(v));if(ex)return ex.id;
  const r=ok(await sb.from(T+'locations').insert({address:v}).select());LOC.push(r[0]);return r[0].id}
const ACT_T={scanned:'Nuskenuotas ir priskirtas',released:'Lipdukas atlaisvintas',moved:'Perkeltas',edited:'Pakeistas aprašas',act_added:'Įtrauktas į aktą',act_removed:'Išimtas iš akto'};
const where=x=>x?[x.box||'be dėžės',x.address].filter(Boolean).join(', '):'';
async function card(id,note){
  const b=by(BIN,id);if(!b)return;const a=ACTN.get(b.intake_act_id),l=by(LINES,b.line_id);
  const d=dlg(`<h2><span class="sg-code">${esc(b.code)}</span></h2>${note?`<div class="muted" style="margin-bottom:6px">${esc(note)}</div>`:''}<div class="cPh"></div>
  <div class="row"><div><label class="label">Dokumentų tipas</label><input class="input cT" value="${esc(b.doc_type)}"></div><div><label class="label">Laikotarpis</label><input class="input cP" value="${esc(b.period||'')}"></div></div>
  <label class="label">Pastabos (rodomos akte)</label><input class="input cN" value="${esc(b.notes||'')}">
  <label class="label">Papildoma informacija (tik sistemoje)</label><textarea class="textarea cX" style="min-height:70px">${esc(b.extra||'')}</textarea>
  <div class="row"><div><label class="label">Dėžė</label><select class="select cB">${opt('','Be dėžės',b.box_id||'')}${BOX.map(x=>opt(x.id,boxN(x),b.box_id)).join('')}</select></div><div><label class="label">Saugojimo adresas</label><select class="select cL">${locOpts(b.location_id)}<option value="+">Kitas adresas…</option></select></div></div><div class="muted cI" aria-live="polite" style="margin-top:6px"></div>
  <div class="muted" style="margin-top:10px">${l?'Įmonės sąrašo eilutė '+l.line_no+': '+esc(l.doc_type)+(l.period?', '+esc(l.period):''):'Įmonės sąraše nebuvo'}${a?' · Perdavimo aktas '+esc(a.act_no||'')+(a.pdf_path?'':' (juodraštis)'):''}</div>
  ${a&&a.pdf_path?'<div class="muted">Aktas jau suformuotas – pakeitimai čia jo teksto nekeičia.</div>':''}
  <label class="label">Istorija</label><ul class="sg-hist cH"><li>Kraunama…</li></ul><div class="sgE" aria-live="polite"></div>
  <div class="sg-foot"><button class="btn btn-ghost cPr">Spausdinti lipduką</button>${a?(a.pdf_path?'':'<button class="btn btn-ghost sg-w cOut">Išimti iš akto</button>'):'<button class="btn btn-danger sg-w cFree">Atlaisvinti lipduką</button>'}<button class="btn btn-ghost" data-x>Uždaryti</button><button class="btn sg-w cS">Išsaugoti</button></div>`);
  const q=s=>d.querySelector(s);let prevLoc=b.location_id;
  // segtuvo adresas negali skirtis nuo jo dėžės adreso: pasirinkus kitą adresą, segtuvas išimamas iš dėžės
  q('.cB').onchange=()=>{const x=by(BOX,q('.cB').value);if(x){q('.cL').value=prevLoc=x.location_id}q('.cI').textContent=''};
  q('.cL').onchange=async()=>{if(q('.cL').value==='+'){let n=null;try{n=await askLoc()}catch(e){derr(d,etxt(e))}q('.cL').innerHTML=locOpts(n||prevLoc)+'<option value="+">Kitas adresas…</option>'}
    prevLoc=q('.cL').value;const x=by(BOX,q('.cB').value);if(x&&x.location_id!==prevLoc){q('.cB').value='';q('.cI').textContent='Dėžė '+x.code+' saugoma kitu adresu, todėl segtuvas iš jos išimamas. Jei dedate į kitą dėžę, pasirinkite ją.'}};
  const done=async t=>{d.close();await pull();draw();say(t)};
  q('.cS').onclick=async()=>{const ty=q('.cT').value.trim();if(!ty)return derr(d,'Dokumentų tipas negali būti tuščias.');
    try{ok(await sb.from(T+'binders').update({doc_type:ty,period:q('.cP').value.trim()||null,notes:q('.cN').value.trim()||null,extra:q('.cX').value.trim()||null,box_id:q('.cB').value||null,location_id:q('.cL').value}).eq('id',b.id).select().single());await done(b.code+' išsaugotas.')}catch(e){derr(d,etxt(e))}};
  if(q('.cFree'))q('.cFree').onclick=async()=>{if(!confirm('Atlaisvinti lipduką '+b.code+'?\n\nAprašas bus pašalintas, o lipduką galėsite priskirti iš naujo. Istorijoje įrašas liks.'))return;
    try{ok(await sb.from(T+'binders').update({status:'free'}).eq('id',b.id).select().single());await done('Lipdukas '+b.code+' atlaisvintas.')}catch(e){derr(d,etxt(e))}};
  if(q('.cOut'))q('.cOut').onclick=async()=>{try{ok(await sb.from(T+'binders').update({intake_act_id:null}).eq('id',b.id).select().single());await done(b.code+' išimtas iš akto. Atidarę aktą spauskite „Atnaujinti iš segtuvų“.')}catch(e){derr(d,etxt(e))}};
  q('.cPr').onclick=()=>{d.close();print([b],'Segtuvas '+b.code)};
  if(b.photo_path)sb.storage.from('insolvency-docs').createSignedUrl(b.photo_path,600).then(r=>{if(r.data&&d.isConnected){const i=document.createElement('img');i.alt='Segtuvo nugarėlė';i.src=r.data.signedUrl;i.style.cssText='max-width:100%;max-height:220px;border-radius:6px';q('.cPh').append(i)}});
  const mv=await sb.from(T+'movements').select('*').eq('binder_id',b.id).order('id',{ascending:false}).limit(100);
  q('.cH').innerHTML=mv.error?'<li>'+esc(etxt(mv.error))+'</li>':(mv.data.map(m=>`<li>${esc(new Date(m.at).toLocaleString('lt-LT',{dateStyle:'short',timeStyle:'short'}))} – ${esc(ACT_T[m.action]||m.action)}${m.action==='moved'?': '+esc(where(m.details.from))+' → '+esc(where(m.details.to)):m.action==='scanned'?': '+esc(where(m.details)):m.details.act_no?': '+esc(m.details.act_no):m.action==='edited'?', buvo: '+esc([m.details.from.doc_type,m.details.from.period,m.details.from.notes].filter(Boolean).join(', ')):''}</li>`).join('')||'<li>Įrašų nėra</li>')}

/* ---------- dėžės ---------- */
function drawBoxes(){
  body().innerHTML=`<div class="sg-btns sg-w" style="margin-bottom:12px"><button class="btn btn-sm btn-ghost" id="bxNew">+ Nauja dėžė</button>${BOX.length?'<button class="btn btn-sm btn-ghost" id="bxPr">Spausdinti dėžių lipdukus</button>':''}</div>
  ${BOX.length?`<div class="sg-tw"><table><thead><tr><th>Dėžė</th><th>Įmonės Nr.</th><th>Segtuvų</th><th>Saugojimo adresas</th><th>Stelažas, lentyna</th></tr></thead><tbody>${BOX.map(b=>{const n=used().filter(x=>x.box_id===b.id).length,e=LINES.filter(l=>l.box_id===b.id).reduce((s,l)=>s+l.qty,0);return `<tr><td class="sg-code">${esc(b.code)}</td><td>${esc(b.src_no||'')}</td><td>${n}${e?' iš '+e:''}</td><td><select class="select" data-bl="${b.id}" aria-label="Dėžės ${esc(b.code)} adresas">${locOpts(b.location_id)}<option value="+">Kitas adresas…</option></select></td><td><input class="input" data-bs="${b.id}" aria-label="Dėžės ${esc(b.code)} vieta" value="${esc(b.shelf||'')}"></td></tr>`}).join('')}</tbody></table></div><div class="muted" style="margin-top:8px">Pakeitus dėžės adresą, kartu persikelia visi joje esantys segtuvai.</div>`:'<div class="muted">Dėžių dar nėra. Jos sukuriamos įkėlus įmonės sąrašą arba mygtuku „Nauja dėžė“.</div>'}`;
  el('bxNew').onclick=async()=>{try{const id=ok(await sb.rpc('insolvency_doc_add_box',{p_case:CURRENT.id,p_location:defLoc().id}));await pull();CURBOX=id;draw();say('Sukurta dėžė '+by(BOX,id).code+'.')}catch(e){say(etxt(e),'error')}};
  if(el('bxPr'))el('bxPr').onclick=()=>print(BOX,'Dėžės');
  pane.querySelectorAll('[data-bl]').forEach(s=>s.onchange=async()=>{const b=by(BOX,s.dataset.bl);try{let v=s.value;if(v==='+')v=await askLoc();if(!v){s.value=b.location_id;return}
    ok(await sb.from(T+'boxes').update({location_id:v}).eq('id',b.id).select().single());await pull();draw();say(b.code+' perkelta: '+adr(v)+'.')}catch(e){s.value=b.location_id;say(etxt(e),'error')}});
  pane.querySelectorAll('[data-bs]').forEach(i=>i.onchange=async()=>{const b=by(BOX,i.dataset.bs);try{ok(await sb.from(T+'boxes').update({shelf:i.value.trim()||null}).eq('id',b.id).select().single());b.shelf=i.value.trim()||null;say(b.code+': vieta išsaugota.')}catch(e){say(etxt(e),'error')}})}

/* ---------- įmonės sąrašas ---------- */
function drawList(){
  body().innerHTML=LISTS.map(L=>{const ls=LINES.filter(l=>l.list_id===L.id),n=ls.reduce((s,l)=>s+got(l),0);return `<div style="display:flex;justify-content:space-between;gap:10px;align-items:center;flex-wrap:wrap"><strong>${esc(L.name)}</strong>${n?'':`<button class="btn btn-sm btn-danger sg-w" data-d="${L.id}">Ištrinti sąrašą</button>`}</div>
  <div class="sg-tw" style="margin:8px 0 20px"><table><thead><tr><th>Nr.</th><th>Dokumentų tipas</th><th>Laikotarpis</th><th>Įmonė sąraše</th><th>Dėžė</th><th>Sąraše</th><th>Rasta</th></tr></thead><tbody>${ls.map(l=>{const g=got(l);return `<tr><td>${l.line_no}</td><td>${esc(l.doc_type)}</td><td>${esc(l.period||'')}</td><td>${esc(l.company||'')}</td><td>${esc(l.src_box||'')}</td><td>${l.qty}</td><td class="${g===l.qty?'sg-ok':g>l.qty?'sg-more':''}"><b>${g}</b></td></tr>`}).join('')}</tbody></table></div>`}).join('')||'<div class="muted">Įmonės sąrašas neįkeltas. Skenuoti galima ir be jo.</div>';
  pane.querySelectorAll('[data-d]').forEach(b=>b.onclick=async()=>{if(!confirm('Ištrinti šį sąrašą? Jo dėžės ir lipdukai liks.'))return;try{ok(await sb.from(T+'lists').delete().eq('id',b.dataset.d));await pull();draw();say('Sąrašas ištrintas.')}catch(e){say(etxt(e),'error')}})}
// Stulpeliai atpažįstami pagal antraštes, todėl tinka ir šiek tiek kitoks įmonės failas
function parseList(rows){
  const K=[['qty',/segtuv|kiek|vnt/],['box',/dėž|dez/],['period',/laikotarp|chronolog|metai/],['company',/įmon|imon/],['notes',/pastab/],['doc_type',/rūš|rus|tip|antrašt|dokument|pavadin|byl/]];
  let h=-1,m;for(let i=0;i<Math.min(rows.length,40)&&h<0;i++){m={};rows[i].forEach((c,j)=>{const s=String(c??'').toLowerCase();if(!s||s.length>60)return;const k=K.find(([k,r])=>!(k in m)&&r.test(s));if(k)m[k[0]]=j});if('doc_type' in m&&('qty' in m||'period' in m))h=i}
  if(h<0)throw new Error('Faile nerasta lentelė su stulpeliais „Dokumentų rūšis“ ir „Segtuvų skaičius“ arba „Laikotarpis“.');
  const v=(r,k)=>k in m?String(r[m[k]]??'').replace(/\s+/g,' ').trim():'',out=[],bad=[];let gap=0;const me=core(CURRENT.debtor_name);
  for(let i=h+1;i<rows.length;i++){const t=v(rows[i],'doc_type');if(!t){if(++gap>5)break;continue}
    if('qty' in m&&!v(rows[i],'qty')&&!v(rows[i],'period'))continue;if(/^iš viso/i.test(t))continue;gap=0;
    const q=v(rows[i],'qty'),n='qty' in m?+q.replace(',','.'):1,c=v(rows[i],'company'),cc=core(c);
    if(!Number.isInteger(n)||n<1||n>999)bad.push(i+1);
    const old=cc&&!cc.includes(me)&&!me.includes(cc)?'„'+c.replace(/\b(UAB|AB|MB)\b\s*/g,'').replace(/[„“"]/g,'').trim()+'“ vardu':'';
    out.push({doc_type:t[0].toUpperCase()+t.slice(1),period:v(rows[i],'period').replace(/(\d)\s*-\s*(\d)/g,'$1–$2'),company:c,notes:v(rows[i],'notes')||old,qty:n,box:v(rows[i],'box')})}
  if(!out.length)throw new Error('Lentelėje nerasta nė vienos eilutės.');
  return {out,bad}}
function importDlg(){
  const d=dlg(`<h2>Įkelti įmonės sąrašą</h2><p style="font-size:14px;margin:0 0 10px">Tai pagalbinis sąrašas skenavimui. Perdavimo aktas formuojamas tik iš nuskenuotų segtuvų.</p><input type="file" class="iF" accept=".xlsx,.xls,.csv" aria-label="Excel failas"><div class="iP" style="margin-top:12px"></div><div class="sgE" aria-live="polite"></div><div class="sg-foot"><button class="btn btn-ghost" data-x>Uždaryti</button><button class="btn iS" hidden>Įkelti</button></div>`),q=s=>d.querySelector(s);let R=null,F=null;
  q('.iF').onchange=async()=>{R=null;q('.iS').hidden=true;q('.iP').innerHTML='';derr(d,'');F=q('.iF').files[0];if(!F)return;
    try{const wb=XLSX.read(await F.arrayBuffer(),{type:'array'});let e0;for(const n of wb.SheetNames){try{R=parseList(XLSX.utils.sheet_to_json(wb.Sheets[n],{header:1,raw:false,defval:''}));break}catch(e){e0=e}}if(!R)throw e0;
      const L=R.out,s=L.reduce((a,l)=>a+(l.qty||0),0),bx=new Set(L.map(l=>l.box).filter(Boolean)).size;
      q('.iP').innerHTML=`<p style="font-size:14px"><b>${L.length}</b> eil., <b>${segt(s)}</b>, dėžių: <b>${bx}</b></p><div class="sg-tw" style="max-height:300px;overflow:auto"><table><thead><tr><th>Dokumentų tipas</th><th>Laikotarpis</th><th>Segtuvų</th><th>Dėžė</th><th>Pastabos</th></tr></thead><tbody>${L.map(l=>`<tr><td>${esc(l.doc_type)}</td><td>${esc(l.period)}</td><td>${esc(String(l.qty))}</td><td>${esc(l.box)}</td><td>${esc(l.notes)}</td></tr>`).join('')}</tbody></table></div><label class="label">Dėžių saugojimo adresas (vėliau galima keisti)</label><select class="select iL">${locOpts(defLoc()?.id)}</select>`;
      if(R.bad.length)derr(d,'Neteisingas segtuvų skaičius failo eilutėse: '+R.bad.join(', ')+'. Pataisykite failą ir įkelkite iš naujo.');else{q('.iS').hidden=false;if(LISTS.length)derr(d,'Šioje byloje jau yra įkeltas sąrašas. Įkėlus dar vieną, jo eilutės ir dėžės bus pridėtos.')}
    }catch(e){R=null;derr(d,etxt(e))}};
  q('.iS').onclick=async()=>{q('.iS').disabled=true;try{const s=R.out.reduce((a,l)=>a+l.qty,0);ok(await sb.rpc('insolvency_doc_import_list',{p_case:CURRENT.id,p_name:F.name.replace(/\.[^.]+$/,'')+' ('+new Date().toLocaleDateString('lt-LT')+')',p_file:F.name,p_location:q('.iL').value,p_lines:R.out}));d.close();await pull();CURBOX=BOX.find(b=>LINES.some(l=>l.box_id===b.id&&got(l)<l.qty))?.id||CURBOX;VIEW='scan';draw();say('Sąrašas įkeltas: '+segt(s)+'. Dabar atsispausdinkite lipdukus.')}catch(e){q('.iS').disabled=false;derr(d,etxt(e))}}}

/* ---------- lipdukai: naudojamas esamas lipdukų langas (formatai, kalibravimas) ---------- */
const lbQrUrl0=lbQrUrl;lbQrUrl=function(a){const u=lbQrUrl0(a);return a._sg?u.replace(/i\.html#/,'s.html#'):u};
function print(items,txt){openLabels(items.map(x=>({id:x.id,inventory_no:x.code,asset_code:'',name:'',quantity:1,_sg:true})),txt)}
function labelsDlg(){
  const free=BIN.filter(b=>b.status==='free'),left=LINES.reduce((s,l)=>s+Math.max(0,l.qty-got(l)),0),need=Math.max(0,Math.ceil(left*1.1)-free.length);
  const d=dlg(`<h2>Lipdukai</h2><p style="font-size:14px">Lipduką klijuokite ant bet kurio segtuvo – prie dokumentų jis prisiriša tik nuskenavus.</p>
  <label class="label">Kiek naujų segtuvų lipdukų sukurti</label><input class="input lN" type="number" min="1" max="1000" value="${need||50}" style="max-width:140px"><div class="muted" style="margin-top:4px">${left?'Pagal sąrašą dar reikia '+left+', pridėta 10 proc. atsarga. ':''}Laisvų lipdukų jau yra ${free.length}.</div><div class="sgE" aria-live="polite"></div>
  <div class="sg-foot"><button class="btn btn-ghost" data-x>Uždaryti</button>${BOX.length?'<button class="btn btn-ghost lB">Dėžių lipdukai</button>':''}${free.length?'<button class="btn btn-ghost lF">Spausdinti laisvus ('+free.length+')</button>':''}<button class="btn lG">Sukurti ir spausdinti</button></div>`),q=s=>d.querySelector(s);
  if(q('.lB'))q('.lB').onclick=()=>{d.close();print(BOX,'Dėžės')};if(q('.lF'))q('.lF').onclick=()=>{d.close();print(free,'Laisvi segtuvų lipdukai')};
  q('.lG').onclick=async()=>{const n=+q('.lN').value;if(!Number.isInteger(n)||n<1||n>1000)return derr(d,ERR.BAD_COUNT);q('.lG').disabled=true;const old=new Set(BIN.map(b=>b.id));
    try{ok(await sb.rpc('insolvency_doc_make_labels',{p_case:CURRENT.id,p_count:n}));await pull();d.close();draw();print(BIN.filter(b=>!old.has(b.id)),'Nauji segtuvų lipdukai')}catch(e){q('.lG').disabled=false;derr(d,etxt(e))}}}

/* ---------- perdavimo aktas ---------- */
const rowOf=b=>({file_no:b.code,name:b.doc_type,chrono:b.period||'',box_no:by(BOX,b.box_id)?.code||'',notes:b.notes||'',addr:adr(b.location_id),_binder_id:b.id});
const sortB=a=>[...a].sort((x,y)=>adr(x.location_id).localeCompare(adr(y.location_id),'lt')||(by(BOX,x.box_id)?.code||'~').localeCompare(by(BOX,y.box_id)?.code||'~')||x.code.localeCompare(y.code));
const formerNames=()=>{const me=core(CURRENT.debtor_name).replace(/(.)\1/g,'$1'),o=new Map();LINES.forEach(l=>String(l.company||'').split('/').forEach(c=>{const k=core(c).replace(/(.)\1/g,'$1');if(k&&!me.includes(k)&&!k.includes(me)&&!o.has(k))o.set(k,c.trim())}));return [...o.values()].join(', ')};
function actDlg(){
  const free=used().filter(b=>!b.intake_act_id);
  if(!free.length){say(used().length?'Visi nuskenuoti segtuvai jau įtraukti į aktus.':'Pirma nuskenuokite segtuvus.','error');return}
  const g=LOC.map(l=>[l,free.filter(b=>b.location_id===l.id)]).filter(x=>x[1].length),miss=LINES.filter(l=>got(l)<l.qty),places=[...new Set([...LOC.map(l=>l.address),...[...ACTN.values()].map(a=>a.meta?.place).filter(Boolean)])],dp=LOC.find(l=>l.is_default_handover)?.address||places[0];
  const d=dlg(`<h2>Formuoti perdavimo aktą</h2><div class="row"><div><label class="label">Perdavimo vieta</label><select class="select aP">${places.map(p=>opt(p,p,dp)).join('')}<option value="+">Kitas adresas…</option></select><input class="input aPX" aria-label="Kitas perdavimo adresas" placeholder="Įrašykite perdavimo adresą" hidden style="margin-top:6px"></div><div><label class="label">Data</label><input class="input aD" type="date" value="${new Date().toLocaleDateString('sv-SE')}"></div></div>
  <div class="row"><div><label class="label">Perduoda (pareigos, vardas, pavardė)</label><input class="input aH"></div><div><label class="label">Priima (vardas, pavardė)</label><input class="input aR" value="${esc((CURRENT_ADM&&CURRENT_ADM.authorized_person)||'')}"></div></div>
  <label class="label">Ankstesni įmonės pavadinimai (jei buvo)</label><input class="input aO" value="${esc(formerNames())}">
  <label class="label">Segtuvai pagal saugojimo adresą</label>${g.map(([l,b])=>`<label style="display:flex;gap:10px;align-items:center;min-height:40px;font-size:14px"><input type="checkbox" class="aC" value="${l.id}" checked style="width:20px;height:20px">${esc(l.address)} – ${segt(b.length)}</label>`).join('')}
  ${g.length>1?`<label class="label">Kai adresai keli</label><select class="select aM"><option value="many">Atskiras aktas kiekvienam adresui</option><option value="one">Vienas aktas, segtuvai suskirstyti pagal adresus</option></select>`:''}
  ${miss.length?`<div class="sg-more" style="font-size:13.5px;margin-top:12px">Pagal įmonės sąrašą dar nerasta ${segt(miss.reduce((s,l)=>s+l.qty-got(l),0))}: ${esc(miss.slice(0,4).map(l=>l.doc_type+' '+(l.period||'')).join('; '))}${miss.length>4?' ir kt.':''}. Į aktą jie nepateks.</div>`:''}
  <label class="label">Vadovas nurodo, kokių dokumentų neperdavė ir kodėl (galima palikti tuščią)</label><textarea class="textarea aN" style="min-height:54px"></textarea><div class="sgE" aria-live="polite"></div>
  <div class="sg-foot"><button class="btn btn-ghost" data-x>Uždaryti</button><button class="btn aG">Sukurti akto juodraštį</button></div>`),q=s=>d.querySelector(s);
  q('.aP').onchange=()=>{q('.aPX').hidden=q('.aP').value!=='+'};
  q('.aG').onclick=async()=>{const place=(q('.aP').value==='+'?q('.aPX').value:q('.aP').value).trim(),on=[...d.querySelectorAll('.aC:checked')].map(x=>x.value),sel=g.filter(([l])=>on.includes(l.id)).map(x=>x[1]);
    if(!place)return derr(d,'Įrašykite perdavimo adresą.');if(!q('.aD').value)return derr(d,'Nurodykite datą.');if(!q('.aH').value.trim()||!q('.aR').value.trim())return derr(d,'Įrašykite, kas perduoda ir kas priima.');if(!sel.length)return derr(d,'Pažymėkite bent vieną adresą.');
    q('.aG').disabled=true;const sets=q('.aM')?.value==='one'?[sel.flat()]:sel;let last=null,n=0;
    try{for(const s of sets){const b=sortB(s),no=ok(await sb.rpc('next_insolvency_act_no',{p_case_id:CURRENT.id}));
        last=ok(await sb.rpc('insolvency_doc_make_act',{p_case:CURRENT.id,p_binders:b.map(x=>x.id),p:{act_no:no,act_date:q('.aD').value,handover_person:q('.aH').value.trim(),receiver_person:q('.aR').value.trim(),rows:b.map(rowOf),meta:{place,former:q('.aO').value.trim(),missing:q('.aN').value.trim()}}}));n++}
      d.close();if(n>1){MSG='<div class="success">Sukurti '+n+' aktų juodraščiai. Juos rasite skyriuje „Perdavimo aktai“.</div>';await pull();draw()}else gotoActEditor(last)
    }catch(e){await pull();if(n){d.close();draw();say('Sukurta aktų: '+n+' iš '+sets.length+'. '+etxt(e),'error')}else{q('.aG').disabled=false;derr(d,etxt(e))}}}}

/* aktų redaktorius: eilutės – tik iš segtuvų */
ACT_COLS[SG]=[['file_no','Segtuvo Nr.'],['name','Dokumentų tipas'],['chrono','Laikotarpis'],['box_no','Dėžės Nr.'],['addr','Saugojimo vieta'],['notes','Pastabos']];
ACT_TITLES[SG]='BYLŲ (DOKUMENTŲ) PERDAVIMO–PRIĖMIMO AKTAS';ACT_LABELS[SG]='Dokumentų segtuvų perdavimo aktas';
let ACTM=null;
const isSg=()=>el('actType').value===SG;
anchor.querySelector('#actRows').insertAdjacentHTML('beforebegin','<div id="sgActMeta" class="hidden" style="margin-bottom:12px"><div class="row"><div><label class="label">Perdavimo vieta</label><input class="input" id="smP"></div><div><label class="label">Ankstesni įmonės pavadinimai</label><input class="input" id="smO"></div></div><label class="label">Vadovas nurodo, kokių dokumentų neperdavė ir kodėl</label><textarea class="textarea" id="smN" style="min-height:48px"></textarea><div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:10px"><button class="btn btn-sm btn-ghost" id="smR" type="button">Atnaujinti iš segtuvų</button><span class="muted">Eilutės keičiamos segtuvo kortelėje.</span></div></div>');
const openAct0=openActEditor;
openActEditor=async function(a){
  const s=el('actType'),sg=!!a&&a.act_type===SG;s.querySelector('option[value="'+SG+'"]')?.remove();if(sg)s.add(new Option(ACT_LABELS[SG],SG));
  s.disabled=sg;el('actEditor').classList.toggle('sg-act',sg);el('sgActMeta').classList.toggle('hidden',!sg);ACTM=sg?{...(a.meta||{})}:null;
  if(sg){el('smP').value=ACTM.place||'';el('smO').value=ACTM.former||'';el('smN').value=ACTM.missing||''}
  return openAct0.apply(this,arguments)};
const rows0=renderActRows;
renderActRows=function(){rows0.apply(this,arguments);if(isSg())el('actRows').querySelectorAll('input').forEach(i=>i.readOnly=true)};
const collect0=collectAct;
collectAct=function(){const p=collect0.apply(this,arguments);if(p.act_type===SG)p.meta={...ACTM,place:el('smP').value.trim(),former:el('smO').value.trim(),missing:el('smN').value.trim()};return p};
el('smR').onclick=async()=>{try{await pull();const b=sortB(BIN.filter(x=>x.intake_act_id===el('actId').value));ACT_ROWS=b.map(rowOf);renderActRows();el('actMsg').innerHTML='<div class="success">Eilutės atnaujintos: '+segt(b.length)+'. Nepamirškite išsaugoti.</div>'}catch(e){el('actMsg').innerHTML='<div class="error">'+esc(etxt(e))+'</div>'}};

/* skaičius žodžiais (0–9999) */
function words(n,f){const V=f?['','viena','dvi','trys','keturios','penkios','šešios','septynios','aštuonios','devynios']:['','vienas','du','trys','keturi','penki','šeši','septyni','aštuoni','devyni'],M=['','vienas','du','trys','keturi','penki','šeši','septyni','aštuoni','devyni'],
  P=['dešimt','vienuolika','dvylika','trylika','keturiolika','penkiolika','šešiolika','septyniolika','aštuoniolika','devyniolika'],D=['','','dvidešimt','trisdešimt','keturiasdešimt','penkiasdešimt','šešiasdešimt','septyniasdešimt','aštuoniasdešimt','devyniasdešimt'];
  if(!n)return 'nulis';const o=[],t=Math.floor(n/1000),h=Math.floor(n%1000/100),r=n%100;if(t)o.push(M[t],plural(t,'tūkstantis','tūkstančiai','tūkstančių'));if(h)o.push(M[h],h===1?'šimtas':'šimtai');
  if(r>=10&&r<20)o.push(P[r-10]);else{if(r>=20)o.push(D[Math.floor(r/10)]);if(r%10)o.push(V[r%10])}return o.join(' ')}

/* akto PDF – patvirtinta forma: stačias A4, segtuvai sugrupuoti pagal dėžes */
async function actPdf(p){
  const {PDFDocument,rgb}=PDFLib,pdf=await PDFDocument.create(),F=await getBodyFonts(pdf),mm=72/25.4,W=210*mm,H=297*mm,L=30*mm,R=W-12*mm,TOP=H-18*mm,BOT=18*mm,ink=rgb(0,0,0),gr=rgb(.55,.55,.55);
  pdf.setTitle('Perdavimo aktas '+(p.act_no||''));let pg,y;const add=()=>{pg=pdf.addPage([W,H]);y=TOP};add();
  const CS=new Set(F.reg.getCharacterSet()),clean=s=>[...String(s??'').replace(/[\r\t]/g,' ')].filter(c=>c==='\n'||CS.has(c.codePointAt(0))).join('');
  const wrap=(s,f,z,w)=>clean(s).split('\n').flatMap(par=>{const out=[];let ln='';for(let t of par.split(' ')){while(f.widthOfTextAtSize(t,z)>w&&t.length>1){let k=t.length;const room=ln?0:w;if(!room){out.push(ln);ln=''}while(k>1&&f.widthOfTextAtSize(t.slice(0,k),z)>w)k--;out.push(t.slice(0,k));t=t.slice(k)}const n=ln?ln+' '+t:t;if(f.widthOfTextAtSize(n,z)>w&&ln){out.push(ln);ln=t}else ln=n}out.push(ln);return out});
  const need=h=>{if(y-h<BOT){add();return true}return false};
  const para=(s,{f=F.reg,z=11,gap=5,al=0}={})=>{for(const ln of wrap(s,f,z,R-L)){need(z*1.35);y-=z*1.35;pg.drawText(ln,{x:al?L+(R-L-f.widthOfTextAtSize(ln,z))/2:L,y:y+z*.25,size:z,font:f,color:ink})}y-=gap};
  const kv=(k,v)=>{const z=11,kw=F.bold.widthOfTextAtSize(k+' ',z),ls=wrap(v,F.reg,z,R-L-kw);ls.forEach((ln,i)=>{need(15);y-=15;if(!i)pg.drawText(k,{x:L,y:y+3,size:z,font:F.bold});pg.drawText(ln,{x:L+kw,y:y+3,size:z,font:F.reg})})};
  const m=p.meta||{},adm=(CURRENT_ADM&&CURRENT_ADM.name)||'',addrs=[...new Set(p.rows.map(r=>r.addr))],boxes=new Set(p.rows.map(r=>r.box_no).filter(Boolean)).size,n=p.rows.length;
  para('BYLŲ (DOKUMENTŲ) PERDAVIMO–PRIĖMIMO AKTAS',{f:F.bold,z:14,al:1,gap:2});para((p.act_date||'')+(p.act_no?' Nr. '+p.act_no:''),{al:1,gap:0});para((m.place||'').split(',').pop().trim(),{al:1,gap:8});
  kv('Dokumentų savininkas:',(CURRENT.debtor_name||'')+(CURRENT.debtor_code?', įmonės kodas '+CURRENT.debtor_code:'')+(m.former?' (ankstesni pavadinimai: '+m.former+')':''));
  kv('Perduoda:',p.handover_person||'');kv('Priima:',core(adm)===core(p.receiver_person)?'nemokumo administratorius '+p.receiver_person:'nemokumo administratoriaus '+adm+' įgaliotas asmuo '+(p.receiver_person||''));
  kv('Perdavimo vieta:',m.place||'');kv('Saugojimo vieta po perėmimo:',addrs.length>1?'nurodyta lentelėje prie dėžių':addrs[0]||'');y-=8;
  para('Perduodami šie popieriniai dokumentai. Kiekvienas segtuvas pažymėtas lipduku su sąraše nurodytu numeriu.',{gap:8});
  const C=[['Eil. Nr.',11],['Segtuvo Nr.',33],['Dokumentų tipas',54],['Laikotarpis',26],['Pastabos',44]].map(c=>[c[0],c[1]*mm]),z=10,lh=12;
  const cells=(vals,f,bg)=>{const t=vals.map((v,i)=>wrap(v,f,z,C[i][1]-6)),h=Math.max(...t.map(a=>a.length))*lh+5;return {h,draw(){let x=L;y-=h;t.forEach((a,i)=>{pg.drawRectangle({x,y,width:C[i][1],height:h,borderColor:gr,borderWidth:.5,color:bg});a.forEach((ln,j)=>pg.drawText(ln,{x:x+3,y:y+h-(j+1)*lh+.5,size:z,font:f}));x+=C[i][1]})}}};
  const head=cells(C.map(c=>c[0]),F.bold,rgb(.89,.91,.93)),tw=C.reduce((s,c)=>s+c[1],0);
  const band=(t)=>{const ls=wrap(t,F.bold,z,tw-6),h=ls.length*lh+5;return {h,draw(){y-=h;pg.drawRectangle({x:L,y,width:tw,height:h,color:rgb(.95,.96,.97),borderColor:gr,borderWidth:.5});ls.forEach((ln,j)=>pg.drawText(ln,{x:L+3,y:y+h-(j+1)*lh+.5,size:z,font:F.bold}))}}};
  head.draw();let key=null;p.rows.forEach((r,i)=>{const k=r.box_no+'|'+r.addr,c=cells([String(i+1),r.file_no,r.name,r.chrono,r.notes],F.reg),cnt=p.rows.filter(x=>x.box_no+'|'+x.addr===k).length,ttl=(r.box_no?'Dėžė '+r.box_no:'Be dėžės')+' – segtuvų: '+cnt+(addrs.length>1?'. Saugojimo vieta: '+r.addr:'');
    const b=k!==key?band(ttl):null;if(need((b?b.h:0)+c.h)){head.draw();if(!b)band(ttl+' (tęsinys)').draw()}if(b)b.draw();key=k;c.draw()});y-=10;
  need(250);para('Iš viso perduota: '+n+' ('+words(n)+') '+plural(n,'segtuvas','segtuvai','segtuvų')+(boxes?', '+boxes+' ('+words(boxes,1)+') '+plural(boxes,'dėžė','dėžės','dėžių'):'')+'.',{f:F.bold});
  para('Segtuvai perimti pagal kiekį ir užrašus ant jų. Atskiri lapai segtuvuose neskaičiuoti.');
  para('Vadovas nurodo, kokių įmonės dokumentų neperdavė ir kodėl: '+(m.missing||'______________________________________________'));
  const files=(p.photos||[]).filter(f=>f.kind==='file');if(files.length)para('Priedai: '+files.map((f,i)=>(i+1)+') '+f.name).join('; '));
  para('Aktas sudarytas dviem egzemplioriais, po vieną kiekvienai šaliai.');
  if(y-130<BOT)add();y-=12;const y0=y;let low=y;
  for(const [i,t,who,sig,es] of [[0,'Perdavė:',p.handover_person,p.sig_handover,p.esign_handover],[1,'Priėmė:',p.receiver_person,p.sig_receiver,p.esign_receiver]]){
    const x=L+i*(R-L)/2,w=(R-L)/2-14;let yy=y0-12;pg.drawText(t,{x,y:yy,size:11,font:F.reg});yy-=4;
    if(sig){const im=await pdf.embedPng(sig),k=Math.min(w/im.width,46/im.height);yy-=48;pg.drawImage(im,{x,y:yy,width:im.width*k,height:im.height*k})}else if(!es)yy-=48;
    if(es)for(const ln of ['Pasirašyta elektroniniu būdu (el. paštu)',es.name,es.email,new Date(es.signed_at).toLocaleString('lt-LT')].flatMap(s=>wrap(s,F.reg,8.5,w))){yy-=11;pg.drawText(ln,{x,y:yy,size:8.5,font:F.reg})}
    yy-=6;pg.drawLine({start:{x,y:yy},end:{x:x+w,y:yy},thickness:.7});for(const ln of wrap(who||'',F.reg,11,w)){yy-=14;pg.drawText(ln,{x,y:yy,size:11,font:F.reg})}yy-=12;pg.drawText('(parašas, data)',{x,y:yy,size:9,font:F.reg,color:gr});low=Math.min(low,yy)}
  const N=pdf.getPageCount();pdf.getPages().forEach((q,i)=>{const t=(i+1)+' / '+N;q.drawText(t,{x:R-F.reg.widthOfTextAtSize(t,9),y:10*mm,size:9,font:F.reg,color:gr})});
  return new Blob([await pdf.save()],{type:'application/pdf'})}
const gen0=el('actGenPdf').onclick;
el('actGenPdf').onclick=async function(){
  if(!isSg())return gen0.apply(this,arguments);
  const msg=(t,k)=>{el('actMsg').innerHTML=`<div class="${k||'muted'}">${esc(t)}</div>`},btn=el('actGenPdf');btn.disabled=true;msg('Generuojama…');
  try{if(!ACT_ROWS.length)return msg('Akte nėra segtuvų.','error');
    const p=collectAct('final');if(!p.meta.place)return msg('Įrašykite perdavimo vietą.','error');
    p.esign_handover=ACT_ESIGN.handover;p.esign_receiver=ACT_ESIGN.receiver;
    let blob=await actPdf(p),skip=[];if(ACT_FILES.some(f=>/\.pdf$/i.test(f.name||f.path))){const r=await mergeActAttachments(blob);blob=r.blob;skip=r.skipped}
    const id=await saveAct('final');if(!id)return;
    const fn=(p.act_no||'aktas').replace(/[^A-Za-z0-9._-]+/g,'_')+'.pdf',path=`${CURRENT.case_short_code}/acts/${Date.now()}_${fn}`;
    ok(await sb.storage.from('insolvency-docs').upload(path,blob,{contentType:'application/pdf',upsert:true}));
    const r=ok(await sb.rpc('save_insolvency_act',{p_id:id,p:{pdf_path:path}}));if(r&&r.ok===false)throw new Error(r.error_code);
    try{await logEvent('docs_generated',{type:'act',act:p.act_no,pdf_path:path})}catch(_){}
    const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=fn;a.click();setTimeout(()=>URL.revokeObjectURL(u),60000);
    msg('Aktas suformuotas (PDF).'+(skip.length?' Neprijungti priedai: '+skip.join(', '):''),'success')
  }catch(e){msg(etxt(e),'error')}finally{btn.disabled=false}};

/* ---------- lipduko nuoroda (s.html) atidaro segtuvo kortelę ---------- */
(async()=>{const u=new URL(location.href);let id=u.searchParams.get('binder');
  try{if(id){sessionStorage.setItem('sgOpen',id);u.searchParams.delete('binder');history.replaceState(null,'',u.pathname+u.search+u.hash)}else id=sessionStorage.getItem('sgOpen')}catch(_){}
  if(!/^[0-9a-f-]{36}$/i.test(id||''))return;
  for(let i=0;i<1200&&!ADMINS.length;i++)await new Promise(r=>setTimeout(r,500));
  if(!ADMINS.length)return;try{sessionStorage.removeItem('sgOpen')}catch(_){}
  try{const [b,x]=await Promise.all(['binders','boxes'].map(t=>sb.from(T+t).select('id,case_id').eq('id',id).maybeSingle())),r=b.data||x.data;
    if(!r){alert('Šio lipduko įrašo nerasta arba neturite teisės jo matyti.');return}
    const c=ok(await sb.from('insolvency_cases').select('administrator_id').eq('id',r.case_id).single());
    await openWorkspace(c.administrator_id);await openCase(r.case_id);setTop('acts');document.querySelector('#subTabs .tab[data-sub="binders"]')?.click();
    for(let i=0;i<60&&!BIN.length;i++)await new Promise(q=>setTimeout(q,200));
    if(x.data){VIEW='find';FBOX=id;draw()}else if(by(BIN,id)?.status==='used')card(id);else say('Lipdukas '+(by(BIN,id)?.code||'')+' dar laisvas – jam nepriskirtas joks segtuvas.')
  }catch(e){alert('Nepavyko atidaryti segtuvo: '+etxt(e))}})();
if(new URLSearchParams(location.search).has('sgtest'))window.__sg={parseList,words,uid,actPdf,photo,take,match,state:()=>({BIN,BOX,LINES,LOC,JOB,CURBOX}),setBox:b=>{CURBOX=b;draw()}};
})();
