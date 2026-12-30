/* =====================================================================
   DOKUMENTŲ VALDYMAS – testinis modulis (perėmimai ir aktai, inventorizacija, dėžės ir vietos).
   – įkeliamas tik iš admin-bankrotas-TEST.html;
   – toje byloje skyriaus „Aktai“ nelieka: dokumentų aktai yra čia, turto aktai – skyriuje „Turtas“;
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
#paneIntake .sg-top,#paneBinders .sg-top{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}
#paneIntake .sg-btns,#paneBinders .sg-btns{display:flex;gap:8px;flex-wrap:wrap}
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
.sg-act #actTableWrap,.sg-act .sg-hide,.sg-act.sg-shut .sg-edit{display:none!important}
.sg-sum{background:#F6F8FB;border:1px solid var(--bd);border-radius:8px;padding:14px 16px;font-size:14px;line-height:1.7;margin:10px 0 14px}
.sg-step{display:grid;grid-template-columns:30px minmax(0,1fr) auto;gap:12px;align-items:center;padding:12px 0;border-top:1px solid var(--bd2);font-size:14px}
.sg-step>b:first-child{width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:var(--hov);color:var(--muted);font-size:13px}
.sg-step.ok>b:first-child{background:var(--ok-bg);color:var(--ok)}.sg-step.now>b:first-child{background:var(--navy);color:#fff}
.sg-step small{display:block;color:var(--muted);font-size:12.5px}
body.perm-view #paneIntake .sg-w,body.perm-view #paneBinders .sg-w,body.perm-view dialog.sgd .sg-w{display:none!important}
@media(max-width:860px){.sg-scan{grid-template-columns:minmax(0,1fr)}}
</style>`);
const pane=document.createElement('div');pane.id='paneBinders';pane.className='card hidden';
anchor.parentNode.insertBefore(pane,anchor.nextSibling);
const pint=document.createElement('div');pint.id='paneIntake';pint.className='card hidden';anchor.parentNode.insertBefore(pint,anchor);
PANE_OF.binders='paneBinders';PANE_OF.dvBoxes='paneBinders';PANE_OF.dvActs='paneIntake';ALL_PANES.push('paneBinders','paneIntake');
const DOC_T=['documents','documents_v2',SG],inTest=()=>!!(CURRENT&&CURRENT.id===TEST_CASE);
/* meniu: „Dokumentų valdymas“ vietoje „Aktai“, turto aktai – prie turto (tik testinėje byloje) */
const tab=document.createElement('div');tab.className='tab hidden';tab.dataset.top='dv';
tab.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M8 13h8"/></svg><span>Dokumentų valdymas</span>';
const actsTab=document.querySelector('#topTabs > .tab[data-top="acts"]');actsTab.parentNode.insertBefore(tab,actsTab);tab.onclick=()=>setTop('dv');
TOP_TABS.dv=[['dvActs','Perėmimai ir aktai'],['binders','Dokumentų inventorizacija'],['dvBoxes','Dėžės ir vietos']];SUBMODULE_OF.dv='acts';
const A_ACTS=TOP_TABS.acts,A_AS=TOP_TABS.assets;
function menu(){const t=inTest();tab.classList.toggle('hidden',!t||(isGranular()&&subLevel('acts')==='none'));if(t)actsTab.classList.add('hidden');
  TOP_TABS.assets=t?[...A_AS,['acts','Turto aktai']]:A_AS;if(t)delete TOP_TABS.acts;else TOP_TABS.acts=A_ACTS}
const vis0=applyTopTabVisibility;applyTopTabVisibility=function(){actsTab.classList.remove('hidden');vis0.apply(this,arguments);menu()};
const setTop0=setTop;setTop=function(top){menu();if(inTest()&&top==='acts')top='dv';return setTop0.call(this,top)};
let CTX='all',PANE='';
const actsH=el('actsListWrap').querySelector('strong');
const openPane0=openPane;
openPane=function(key){camStop();CTX=!inTest()?'all':key==='dvActs'?'docs':'assets';PANE=key;actsH.textContent=CTX==='all'?'Perdavimo aktai':CTX==='docs'?'Dokumentų aktai':'Turto aktai';el('newActBtn').classList.toggle('hidden',CTX==='docs');
  openPane0.apply(this,arguments);if(key==='dvActs'){show('paneActs');loadActs();load()}if(key==='binders'||key==='dvBoxes'){if(key==='dvBoxes')VIEW='boxes';else if(VIEW==='boxes')VIEW='scan';load()}};
/* bendras aktų sąrašas rodo tik to skyriaus aktus */
const loadActs0=loadActs;
loadActs=async function(){await loadActs0.apply(this,arguments);if(CTX==='all')return;if(CTX==='docs'&&PANE==='dvActs'&&el('actEditor').classList.contains('hidden')){show('paneIntake');if(caseId===CURRENT.id&&BIN.length)load()}
  const tr=el('actsTable').querySelectorAll('tbody tr');let n=0;ACTS.forEach((a,i)=>{const d=DOC_T.includes(a.act_type);if(d===(CTX==='docs')){n++;if(a.act_type===SG&&tr[i])tr[i].cells[2].textContent=KIND[a.meta?.kind||'intake']}else tr[i]?.remove()});
  if(!n)el('actsTable').innerHTML='<div class="muted center" style="padding:16px;">Aktų dar nėra.</div>'};
const KIND={intake:'Dokumentų perėmimo aktas',internal:'Vidinis perkėlimas',out:'Perdavimas kitam asmeniui',return:'Grąžinimas'};

/* ---------- duomenys ---------- */
let LOC=[],LISTS=[],LINES=[],BOX=[],BIN=[],ACTN=new Map(),INT=[],ITEMS=[],CURINT='',PICK=null,caseId=null,VIEW='scan',CURBOX='',CURLINE='',JOB=null,Q='',FW='',FLOC='',FBOX='',MSG='';
const by=(a,id)=>a.find(x=>x.id===id)||null;
const ERR={FORBIDDEN:'Šis modulis kol kas veikia tik testinėje byloje.',PREFIX_NOT_SET:'Bylos kortelėje nenurodytas trumpinys – be jo negalima sudaryti numerių.',BINDERS_CHANGED:'Dalis segtuvų ką tik įtraukta į kitą aktą. Sąrašas atnaujintas, bandykite dar kartą.',IN_ACT:'Segtuvas įtrauktas į aktą, todėl lipduko atlaisvinti negalima.',USE_ACT:'Segtuvas jau perimtas aktu, todėl jo adresas keičiamas tik per „Perduoti ar perkelti“ – liks aktas ir istorija.',NOT_HERE:'Segtuvas šiuo metu perduotas kitam asmeniui.',NO_LABEL:'Šis dokumentas įrašytas be lipduko, todėl jo atlaisvinti negalima.',INTAKE_CLOSED:'Šio perėmimo aktas jau suformuotas. Pradėkite naują perėmimą.',NO_BINDERS:'Pirma inventorizuokite bent vieną segtuvą.',DOC_ACT_APPLIED:'Akto ištrinti negalima: pagal jį jau pakeista dokumentų buvimo vieta. Klaidą taisykite nauju aktu.',BAD_COUNT:'Lipdukų skaičius turi būti nuo 1 iki 1000.'};
const etxt=e=>{const m=(e&&e.message)||String(e);const k=Object.keys(ERR).find(k=>m.includes(k));return k?ERR[k]:/fetch|network|load failed/i.test(m)?'Nėra ryšio su serveriu. Neišsaugota – patikrinkite internetą ir bandykite dar kartą.':m};
const ok=r=>{if(r.error)throw r.error;return r.data};
async function all(t,q){const out=[];for(let i=0;;i+=1000){const d=ok(await q(sb.from(T+t).select('*')).range(i,i+999));out.push(...d);if(d.length<1000)return out}}
async function pull(){
  const id=CURRENT.id,c=q=>q.eq('case_id',id);
  const [loc,li,ln,bx,bn,it,im,ac]=await Promise.all([all('locations',q=>q.eq('is_active',true).order('sort_order').order('address')),all('lists',q=>c(q).order('created_at')),
    all('list_lines',q=>c(q).order('list_id').order('line_no')),all('boxes',q=>c(q).order('code')),all('binders',q=>c(q).order('code')),all('intakes',q=>c(q).order('created_at')),all('act_items',q=>c(q).order('act_id').order('binder_id')),
    sb.from('insolvency_acts').select('id,act_no,act_date,status,pdf_path,meta').eq('case_id',id)]);
  if(!CURRENT||CURRENT.id!==id)return false;
  LOC=loc;LISTS=li;LINES=ln;BOX=bx;BIN=bn;INT=it;ITEMS=im;ACTN=new Map(ok(ac).map(a=>[a.id,a]));return true}
async function load(){
  const h=PANE==='dvActs'?pint:pane;if(!inTest())return;
  if(caseId!==CURRENT.id){caseId=CURRENT.id;CURBOX=CURLINE=CURINT='';JOB=PICK=null;if(VIEW!=='boxes')VIEW='scan'}
  if(!INT.length&&!h.innerHTML)h.innerHTML='<div class="muted">Kraunama…</div>';
  try{if(await pull()){if(!by(INT,CURINT))CURINT=(INT.filter(isOpen).pop()||{}).id||'';const bs=boxesOf();if(!bs.some(b=>b.id===CURBOX))CURBOX=bs[0]?.id||'';draw()}}catch(e){h.innerHTML='<div class="error">'+esc(etxt(e))+'</div>'}}
const intDone=i=>!!ACTN.get(i.act_id)?.pdf_path,isOpen=i=>!intDone(i);
const listOf=i=>LISTS.filter(l=>l.intake_id===i).map(l=>l.id),linesOf=i=>{const s=listOf(i);return LINES.filter(l=>s.includes(l.list_id))},boxesOf=()=>{const s=listOf(CURINT);return BOX.filter(b=>s.includes(b.list_id)||!b.list_id)};
const draw=()=>PANE==='dvActs'?drawInt():drawInv();
const used=()=>BIN.filter(b=>b.status==='used'),got=l=>BIN.filter(b=>b.line_id===l.id).length;
const adr=id=>by(LOC,id)?.address||'',boxN=b=>b?b.code+(b.src_no?' (įmonės Nr. '+b.src_no+')':''):'Be dėžės';
const defLoc=()=>LOC.find(l=>l.is_default_storage)||LOC[0];
const core=s=>String(s||'').toLowerCase().replace(/\b(uab|ab|mb|vši|buab|ruab|įį)\b/g,'').replace(/[„“"”',.]/g,' ').replace(/\s+/g,' ').trim();
const opt=(v,t,s)=>`<option value="${esc(v)}"${v===s?' selected':''}>${esc(t)}</option>`;
const locOpts=s=>LOC.map(l=>opt(l.id,l.address,s)).join('');
const plural=(n,a,b,c)=>{const d=n%10,h=n%100;return d===1&&h!==11?a:d===0||(h>10&&h<20)?c:b};
const doks=n=>n+' '+plural(n,'dokumentas','dokumentai','dokumentų');
const segt=n=>n+' '+plural(n,'segtuvas','segtuvai','segtuvų');

/* ---------- inventorizacijos vaizdas ---------- */
function drawInv(){
  if(PANE==='dvBoxes'){pane.innerHTML='<div class="sg-top"><strong>Dėžės ir vietos</strong></div><div id="sgMsg" aria-live="polite">'+MSG+'</div><div id="sgBody" style="margin-top:12px"></div>';MSG='';drawBoxes();return}
  const I=by(INT,CURINT),op=INT.filter(isOpen).filter(i=>i.mode==='labels'),L=I?linesOf(I.id):[],u=I?used().filter(b=>b.intake_id===I.id):[],exp=L.reduce((s,l)=>s+l.qty,0),left=L.reduce((s,l)=>s+Math.max(0,l.qty-got(l)),0),extra=u.filter(b=>!b.line_id).length+L.reduce((s,l)=>s+Math.max(0,got(l)-l.qty),0);
  if(PICK&&VIEW!=='pick')PICK=null;
  pane.innerHTML=`<div class="sg-top"><strong>${VIEW==='pick'?KIND[PICK.kind]:'Dokumentų inventorizacija'}</strong><div class="sg-btns">${VIEW==='pick'?'<button class="btn btn-sm btn-ghost" data-a="cancel">Atšaukti</button>':'<button class="btn btn-sm btn-ghost sg-w" data-a="move">Perduoti ar perkelti</button>'+(I&&isOpen(I)&&u.length?'<button class="btn btn-sm sg-w" data-a="act">Baigti ir formuoti aktą</button>':'')}</div></div>
  ${VIEW==='scan'&&I?`<div style="margin-top:8px;font-size:14px">${op.length>1?`<label class="label" for="sgI">Perėmimas</label><select class="select" id="sgI">${op.map(i=>opt(i.id,i.name,CURINT)).join('')}</select>`:'Perėmimas: <b>'+esc(I.name)+'</b>'}</div><div class="sg-kpi"><div><b>${u.length}</b><span>inventorizuota</span></div>${L.length?`<div><b>${exp}</b><span>pagal įmonės sąrašą</span></div><div><b>${left}</b><span>dar nerasta</span></div><div><b>${extra}</b><span>papildomų</span></div>`:''}</div>`:''}
  <div id="sgMsg" aria-live="polite" style="margin-top:8px">${MSG}</div>
  ${VIEW==='pick'?'':`<div class="sg-seg" role="tablist">${[['scan','Skenavimas'],['find','Segtuvai ir paieška'],['list','Įmonės sąrašas']].map(([k,t])=>`<button role="tab" aria-selected="${VIEW===k}" data-v="${k}">${t}</button>`).join('')}</div>`}<div id="sgBody"></div>`;MSG='';
  pane.querySelectorAll('[data-v]').forEach(b=>b.onclick=()=>{if(JOB&&!dropJob())return;camStop();VIEW=b.dataset.v;draw()});
  const a=(k,f)=>{const b=pane.querySelector(`[data-a=${k}]`);if(b)b.onclick=f};
  a('move',moveMenu);a('cancel',()=>{camStop();PICK=null;VIEW='find';draw()});a('act',()=>{if(JOB&&!dropJob())return;camStop();toAct(CURINT)});
  if(el('sgI'))el('sgI').onchange=e=>{if(JOB&&!dropJob()){e.target.value=CURINT;return}camStop();CURINT=e.target.value;CURBOX=boxesOf()[0]?.id||'';draw()};
  ({scan:drawScan,find:drawFind,list:drawList,pick:drawPick})[VIEW]()}
const say=(t,k)=>{const m=PANE==='dvActs'?el('sgMsgI'):el('sgMsg');if(m)m.innerHTML=t?`<div class="${k||'success'}">${esc(t)}</div>`:''};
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
  if(PICK){pickAdd(id,bx);return}
  if(bx){CURBOX=bx.id;CURLINE='';const on=camOn;navigator.vibrate?.(60);if(on&&stream)drawLines();else draw();say('Pasirinkta dėžė '+boxN(bx)+'.');return}
  let b;try{const r=ok(await sb.from(T+'binders').select('*').eq('id',id).eq('case_id',CURRENT.id));b=r[0]}catch(e){say(etxt(e),'error');return}
  if(!b){say('Šis lipdukas nepriklauso šiai bylai.','error');return}
  const i=BIN.findIndex(x=>x.id===b.id);i<0?BIN.push(b):BIN[i]=b;navigator.vibrate?.(60);
  if(b.status==='free'&&(!by(INT,CURINT)||!isOpen(by(INT,CURINT)))){say('Lipdukas laisvas. Pirma pradėkite naują dokumentų perėmimą.','error');return}
  if(b.status==='used'){camStop();VIEW==='scan'&&drawScan();card(b.id,'Šis lipdukas jau priskirtas.');return}
  camStop();JOB={b,cam,url:frame?frame.toDataURL('image/jpeg',.85):'',ai:frame?'run':'none',touched:new Set(),path:null,up:null};
  const open=LINES.filter(l=>l.box_id===CURBOX&&got(l)<l.qty),l=by(LINES,CURLINE)&&got(by(LINES,CURLINE))<by(LINES,CURLINE).qty?by(LINES,CURLINE):open.length===1?open[0]:null;
  setLine(l);say('');drawScan();if(frame)readSpine(JOB,frame)}
function setLine(l){const J=JOB;J.line=l?l.id:'';for(const [k,v] of [['type',l?.doc_type],['period',l?.period],['notes',l?.notes]])if(!J.touched.has(k))J[k]=v||J['ai_'+k]||''}
async function readSpine(J,frame){
  const path=`${CURRENT.case_short_code}/segtuvai/${J.b.code}_${Date.now()}.jpg`,caseNow=CURRENT.id;
  J.up=(async()=>{const blob=await new Promise(r=>frame.toBlob(r,'image/jpeg',.85));ok(await sb.storage.from('insolvency-docs').upload(path,blob,{contentType:'image/jpeg'}));J.path=path})();
  try{await J.up;
    const ls=[...linesOf(CURINT)].sort((a,b)=>(b.box_id===CURBOX)-(a.box_id===CURBOX)).slice(0,300),{data:{session}}=await sb.auth.getSession();
    const r=await fetch(SUPABASE_URL+'/functions/v1/doc-spine-read-test',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+session?.access_token,apikey:SUPABASE_ANON_KEY},body:JSON.stringify({path,case_id:caseNow,lines:ls.map((l,i)=>({i,t:l.doc_type,p:l.period,n:l.notes}))})});
    const j=await r.json().catch(()=>({}));if(!j.success)throw new Error(j.error||'ai');
    if(JOB!==J)return;const x=j.result;J.res=x;J.ai=x.text?'done':'empty';
    if(x.text&&x.confidence!=='low'){J.ai_type=x.doc_type;J.ai_period=x.period;J.ai_notes=x.notes;
      let l=ls[x.line]||null;const same=l&&linesOf(CURINT).find(y=>y.box_id===CURBOX&&core(y.doc_type)===core(l.doc_type)&&y.period===l.period);
      if(!J.touched.has('line'))setLine(same||l||null);
      if(x.notes&&!J.touched.has('notes')&&!J.notes.includes(x.notes))J.notes=[J.notes,x.notes].filter(Boolean).join('; ')}
  }catch(e){if(JOB!==J)return;J.ai='fail'}
  // perpiešiant formą žmogaus rašomas laukas nepametamas
  const f=document.activeElement,id=f&&/^sf[TPN]$/.test(f.id)?f.id:'',p=id?f.selectionStart:0;drawScan();if(id&&el(id)){el(id).focus();el(id).setSelectionRange(p,p)}}
function dropJob(){if(!JOB)return true;if(!confirm('Segtuvas '+JOB.b.code+' dar nepatvirtintas. Atsisakyti šio skenavimo?'))return false;const J=JOB;JOB=null;J.up?.then(()=>J.path&&sb.storage.from('insolvency-docs').remove([J.path])).catch(()=>{});return true}
function linesHtml(){
  const ls=LINES.filter(l=>l.box_id===CURBOX),ex=used().filter(b=>b.box_id===CURBOX&&by(LINES,b.line_id)?.box_id!==CURBOX);
  return `<label class="label" for="sgBox">Dėžė, kurios segtuvus skenuojate</label><select class="select" id="sgBox">${opt('','Be dėžės',CURBOX)}${boxesOf().map(b=>opt(b.id,boxN(b)+' – '+used().filter(x=>x.box_id===b.id).length+(LINES.some(l=>l.box_id===b.id)?' iš '+LINES.filter(l=>l.box_id===b.id).reduce((s,l)=>s+l.qty,0):''),CURBOX)).join('')}</select>
  <div class="sg-lines" style="margin-top:12px">${ls.map(l=>{const n=got(l);return `<button class="sg-line" data-l="${l.id}" aria-pressed="${l.id===(JOB?JOB.line:CURLINE)}"><span>${esc(l.doc_type)}${l.period?' · '+esc(l.period):''}<small>${BIN.filter(b=>b.line_id===l.id).map(b=>esc(b.code)).join(', ')||esc(l.notes||'')}</small></span><b class="${n>l.qty?'sg-more':n===l.qty?'sg-ok':''}">${n} / ${l.qty}</b></button>`}).join('')||'<div class="muted" style="padding:12px">'+(linesOf(CURINT).length?'Šiai dėžei įmonės sąraše eilučių nėra.':'Įmonės sąrašas neįkeltas – aprašas bus siūlomas pagal nugarėlės užrašą.')+'</div>'}
  ${ex.map(b=>`<button class="sg-line" data-c="${b.id}"><span>${esc(b.doc_type)}${b.period?' · '+esc(b.period):''}<small>${esc(b.code)} · nėra šios dėžės sąraše</small></span><b class="sg-more">papildomas</b></button>`).join('')}</div>`}
function drawLines(){const h=el('sgLines');if(!h)return;h.innerHTML=linesHtml();
  el('sgBox').onchange=e=>{CURBOX=e.target.value;CURLINE='';JOB&&readForm();drawLines();JOB&&drawForm()};
  h.querySelectorAll('[data-l]').forEach(b=>b.onclick=()=>{if(JOB){readForm();JOB.touched.add('line');['type','period'].forEach(k=>JOB.touched.delete(k));setLine(by(LINES,b.dataset.l));drawForm()}else CURLINE=CURLINE===b.dataset.l?'':b.dataset.l;drawLines()});
  h.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>card(b.dataset.c))}
function drawScan(){
  if(!body()||VIEW!=='scan')return;
  const I=by(INT,CURINT);
  if(!I||!isOpen(I)||I.mode==='short'){body().innerHTML='<div style="font-size:14px;margin-bottom:12px">Šiuo metu nėra pradėto perėmimo su lipdukais.</div><button class="btn sg-w" id="sgGo">Pradėti perėmimą</button>';el('sgGo').onclick=()=>{goDocs();newIntake()};return}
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
  <div class="muted" style="margin-top:8px">${bx?'Dėžė '+esc(boxN(bx))+', '+esc(adr(bx.location_id)):'Be dėžės, '+esc(adr(by(INT,CURINT)?.location_id))}</div>${warn?`<div class="sg-more" style="font-size:13px;margin-top:6px">${esc(warn)}</div>`:''}
  <div id="sfE" aria-live="polite"></div>
  <div class="sg-btns" style="margin-top:12px"><button class="btn" id="sfOk">Patvirtinti ir skenuoti kitą</button><button class="btn btn-ghost" id="sfNo">Atšaukti</button></div>`;
  if(J.url)h.querySelector('img').src=J.url;
  for(const [i,k] of [['sfT','type'],['sfP','period'],['sfN','notes']]){el(i).value=J[k]||'';el(i).oninput=()=>{J.touched.add(k);J[k]=el(i).value}}
  el('sfNo').onclick=()=>{if(dropJob())drawScan()};
  el('sfOk').onclick=async()=>{readForm();const E=(t)=>{el('sfE').innerHTML='<div class="error">'+esc(t)+'</div>';el('sfOk').disabled=false};
    if(!J.type.trim())return E('Įrašykite dokumentų tipą arba pasirinkite eilutę.');el('sfOk').disabled=true;
    let noPh=false;try{await J.up}catch(_){noPh=true}
    try{const r=ok(await sb.from(T+'binders').update({status:'used',doc_type:J.type.trim(),period:J.period.trim()||null,notes:J.notes.trim()||null,line_id:J.line||null,box_id:CURBOX||null,location_id:by(INT,CURINT).location_id,photo_path:J.path,ai:J.res||null,intake_id:CURINT}).eq('id',J.b.id).eq('status','free').select());
      if(!r.length){JOB=null;await pull();draw();say('Šis lipdukas ką tik priskirtas kitame įrenginyje.','error');return}
      const i=BIN.findIndex(x=>x.id===J.b.id);BIN[i]=r[0];skip=J.b.id;gone=0;CURLINE=J.line&&got(by(LINES,J.line))<by(LINES,J.line).qty?J.line:'';JOB=null;
      const left=LINES.filter(x=>x.box_id===CURBOX).reduce((s,x)=>s+Math.max(0,x.qty-got(x)),0);
      MSG=`<div class="success">${esc(J.b.code)} priskirtas: ${esc(J.type)}${J.period?', '+esc(J.period):''}.${CURBOX&&LINES.some(x=>x.box_id===CURBOX)?left?' Šioje dėžėje liko '+left+'.':' Dėžė užbaigta.':''}${noPh?' Nuotraukos išsaugoti nepavyko.':''}</div>`;
      draw();if(J.cam)camStart()}catch(e){E(etxt(e))}}}

/* ---------- segtuvai ir paieška ---------- */
const plain=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const years=p=>{const y=(String(p||'').match(/(?:19|20)\d\d/g)||[]).map(Number);return y.length?[Math.min(...y),Math.max(...y)]:null};
function match(b,q){const s=plain([b.code,b.doc_type,b.period,b.notes,b.extra,b.ai?.text,by(BOX,b.box_id)?.code,adr(b.location_id),b.holder].join(' '));
  return plain(q).split(/\s+/).filter(Boolean).every(t=>{if(s.includes(t))return true;const y=years(b.period);return /^(19|20)\d\d$/.test(t)&&y&&+t>=y[0]&&+t<=y[1]})}
const today=()=>new Date().toLocaleDateString('sv-SE'),late=b=>!!(b.holder&&b.return_due&&b.return_due<today());
const whereNow=b=>b.holder?`<b class="${late(b)?'sg-more':''}">${esc(b.holder)}</b><div class="muted">${b.permanent?'perduota visam laikui':b.return_due?(late(b)?'vėluoja, turėjo grąžinti ':'grąžins iki ')+esc(b.return_due):'laikinai, terminas nenurodytas'}</div>`:esc(adr(b.location_id))+(by(BOX,b.box_id)?.shelf?'<div class="muted">'+esc(by(BOX,b.box_id).shelf)+'</div>':'');
function drawFind(){
  body().innerHTML=`<div class="row"><div><label class="label" for="sgQ">Paieška</label><input class="input" id="sgQ" placeholder="Pvz. sodros 2017" value="${esc(Q)}"></div>
  <div><label class="label" for="sgFB">Dėžė</label><select class="select" id="sgFB">${opt('','Visos',FBOX)}${opt('-','Be dėžės',FBOX)}${BOX.map(b=>opt(b.id,boxN(b),FBOX)).join('')}</select></div>
  <div><label class="label" for="sgFL">Saugojimo adresas</label><select class="select" id="sgFL">${opt('','Visi',FLOC)}${locOpts(FLOC)}</select></div>
  <div><label class="label" for="sgFW">Kur yra</label><select class="select" id="sgFW">${opt('','Visi',FW)}${opt('in','Pas mus',FW)}${opt('out','Perduoti kitiems',FW)}${opt('late','Vėluoja grąžinti',FW)}</select></div></div><div id="sgT" class="sg-tw" style="margin-top:12px"></div>`;
  const t=()=>{const r=used().filter(b=>(!FBOX||(FBOX==='-'?!b.box_id:b.box_id===FBOX))&&(!FLOC||(!b.holder&&b.location_id===FLOC))&&(!FW||(FW==='in'?!b.holder:FW==='out'?!!b.holder:late(b)))&&match(b,Q));
    el('sgT').innerHTML=r.length?`<div class="muted" style="margin-bottom:6px">Rasta: ${segt(r.length)}${r.length>300?' (rodoma 300, patikslinkite paiešką)':''}</div><table><thead><tr><th>Numeris</th><th>Dokumentų tipas</th><th>Laikotarpis</th><th>Pastabos</th><th>Dėžė</th><th>Kur yra dabar</th></tr></thead><tbody>${r.slice(0,300).map(b=>`<tr class="sg-row" data-c="${b.id}"><td><button class="btn btn-sm btn-ghost sg-code">${esc(b.code)}</button></td><td>${esc(b.doc_type)}</td><td>${esc(b.period)}</td><td>${esc(b.notes)}</td><td class="sg-code">${esc(by(BOX,b.box_id)?.code||'–')}</td><td>${whereNow(b)}</td></tr>`).join('')}</tbody></table>`:'<div class="muted">'+(used().length?'Pagal paiešką nieko nerasta.':'Dar nėra nuskenuotų segtuvų.')+'</div>';
    el('sgT').querySelectorAll('[data-c]').forEach(x=>x.onclick=()=>card(x.dataset.c))};
  el('sgQ').oninput=e=>{Q=e.target.value;t()};el('sgFB').onchange=e=>{FBOX=e.target.value;t()};el('sgFL').onchange=e=>{FLOC=e.target.value;t()};el('sgFW').onchange=e=>{FW=e.target.value;t()};t()}

/* ---------- langai ---------- */
function dlg(html){const d=document.createElement('dialog');d.className='sgd';d.innerHTML=html;document.body.appendChild(d);d.addEventListener('close',()=>d.remove());d.querySelectorAll('[data-x]').forEach(b=>b.onclick=()=>d.close());d.showModal();return d}
const derr=(d,t)=>{d.querySelector('.sgE').innerHTML=t?'<div class="error">'+esc(t)+'</div>':''};
async function askLoc(){const a=prompt('Naujas saugojimo adresas (gatvė, namas, miestas):');if(a===null)return null;const v=a.trim().replace(/\s+/g,' ');if(v.length<3)return null;
  const ex=LOC.find(l=>plain(l.address)===plain(v));if(ex)return ex.id;
  const r=ok(await sb.from(T+'locations').insert({address:v}).select());LOC.push(r[0]);return r[0].id}
const ACT_T={scanned:'Nuskenuotas ir priskirtas',released:'Lipdukas atlaisvintas',moved:'Perkeltas',edited:'Pakeistas aprašas',act_added:'Įtrauktas į aktą',act_removed:'Išimtas iš akto',handed:'Perduotas',returned:'Grąžino'};
const where=x=>x?[x.box||'be dėžės',x.address].filter(Boolean).join(', '):'';
async function card(id,note){
  const b=by(BIN,id);if(!b)return;const lock=!!ACTN.get(b.intake_act_id)?.pdf_path,a=ACTN.get(b.intake_act_id),l=by(LINES,b.line_id);
  const d=dlg(`<h2><span class="sg-code">${esc(b.code)}</span></h2>${note?`<div class="muted" style="margin-bottom:6px">${esc(note)}</div>`:''}${b.holder?`<div style="font-size:14px;margin-bottom:8px">Dabar yra: ${whereNow(b)}</div>`:''}<div class="cPh"></div>
  <div class="row"><div><label class="label">Dokumentų tipas</label><input class="input cT" value="${esc(b.doc_type)}"></div><div><label class="label">Laikotarpis</label><input class="input cP" value="${esc(b.period||'')}"></div></div>
  <label class="label">Pastabos (rodomos akte)</label><input class="input cN" value="${esc(b.notes||'')}">
  <label class="label">Papildoma informacija (tik sistemoje)</label><textarea class="textarea cX" style="min-height:70px">${esc(b.extra||'')}</textarea>
  <div class="row"><div><label class="label">Dėžė</label><select class="select cB"${b.holder?' disabled':''}>${opt('','Be dėžės',b.box_id||'')}${BOX.filter(x=>!lock||x.location_id===b.location_id).map(x=>opt(x.id,boxN(x),b.box_id)).join('')}</select></div><div><label class="label">Saugojimo adresas</label><select class="select cL"${lock?' disabled':''}>${locOpts(b.location_id)}<option value="+">Kitas adresas…</option></select></div></div><div class="muted cI" aria-live="polite" style="margin-top:6px">${lock?'Adresas keičiamas per „Perduoti ar perkelti“, kad liktų aktas.':''}</div>
  <div class="muted" style="margin-top:10px">${l?'Įmonės sąrašo eilutė '+l.line_no+': '+esc(l.doc_type)+(l.period?', '+esc(l.period):''):'Įmonės sąraše nebuvo'}${a?' · Perdavimo aktas '+esc(a.act_no||'')+(a.pdf_path?'':' (juodraštis)'):''}</div>
  ${a&&a.pdf_path?'<div class="muted">Aktas jau suformuotas – pakeitimai čia jo teksto nekeičia.</div>':''}
  <label class="label">Istorija</label><ul class="sg-hist cH"><li>Kraunama…</li></ul><div class="sgE" aria-live="polite"></div>
  <div class="sg-foot"><button class="btn btn-ghost cPr">Spausdinti lipduką</button>${a?(a.pdf_path?'':'<button class="btn btn-ghost sg-w cOut">Išimti iš akto</button>'):b.no_label?'':'<button class="btn btn-danger sg-w cFree">Atlaisvinti lipduką</button>'}<button class="btn btn-ghost" data-x>Uždaryti</button><button class="btn sg-w cS">Išsaugoti</button></div>`);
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
  if(q('.cOut'))q('.cOut').onclick=async()=>{try{ok(await sb.from(T+'binders').update({intake_act_id:null,intake_id:null}).eq('id',b.id).select().single());await done(b.code+' išimtas iš akto.')}catch(e){derr(d,etxt(e))}};
  q('.cPr').onclick=()=>{d.close();print([b],'Segtuvas '+b.code)};
  if(b.photo_path)sb.storage.from('insolvency-docs').createSignedUrl(b.photo_path,600).then(r=>{if(r.data&&d.isConnected){const i=document.createElement('img');i.alt='Segtuvo nugarėlė';i.src=r.data.signedUrl;i.style.cssText='max-width:100%;max-height:220px;border-radius:6px';q('.cPh').append(i)}});
  const mv=await sb.from(T+'movements').select('*').eq('binder_id',b.id).order('id',{ascending:false}).limit(100);
  q('.cH').innerHTML=mv.error?'<li>'+esc(etxt(mv.error))+'</li>':(mv.data.map(m=>`<li>${esc(new Date(m.at).toLocaleString('lt-LT',{dateStyle:'short',timeStyle:'short'}))} – ${esc(ACT_T[m.action]||m.action)}${m.action==='moved'?': '+esc(where(m.details.from))+' → '+esc(where(m.details.to))+(m.details.act_no?', aktas '+esc(m.details.act_no):''):m.details.holder?': '+esc(m.details.holder)+(m.details.act_no?', aktas '+esc(m.details.act_no):'')+(m.details.due?', grąžinti iki '+esc(m.details.due):''):m.action==='scanned'?': '+esc(where(m.details)):m.details.act_no?': '+esc(m.details.act_no):m.action==='edited'?', buvo: '+esc([m.details.from.doc_type,m.details.from.period,m.details.from.notes].filter(Boolean).join(', ')):''}</li>`).join('')||'<li>Įrašų nėra</li>')}

/* ---------- dėžės ---------- */
function drawBoxes(){
  body().innerHTML=`<div class="sg-btns sg-w" style="margin-bottom:12px"><button class="btn btn-sm btn-ghost" id="bxNew">+ Nauja dėžė</button>${BOX.length?'<button class="btn btn-sm btn-ghost" id="bxPr">Spausdinti dėžių lipdukus</button>':''}</div>
  ${BOX.length?`<div class="sg-tw"><table><thead><tr><th>Dėžė</th><th>Įmonės Nr.</th><th>Segtuvų</th><th>Saugojimo adresas</th><th>Stelažas, lentyna</th></tr></thead><tbody>${BOX.map(b=>{const n=used().filter(x=>x.box_id===b.id).length,e=LINES.filter(l=>l.box_id===b.id).reduce((s,l)=>s+l.qty,0),lk=BIN.some(x=>x.box_id===b.id&&ACTN.get(x.intake_act_id)?.pdf_path);return `<tr><td class="sg-code">${esc(b.code)}</td><td>${esc(b.src_no||'')}</td><td>${n}${e?' iš '+e:''}</td><td><select class="select" data-bl="${b.id}" aria-label="Dėžės ${esc(b.code)} adresas"${lk?' disabled title="Perimtų dokumentų dėžė perkeliama per „Perduoti ar perkelti“"':''}>${locOpts(b.location_id)}<option value="+">Kitas adresas…</option></select></td><td><input class="input" data-bs="${b.id}" aria-label="Dėžės ${esc(b.code)} vieta" value="${esc(b.shelf||'')}"></td></tr>`}).join('')}</tbody></table></div><div class="muted" style="margin-top:8px">Kol perėmimo aktas nesuformuotas, dėžės adresą galima keisti čia. Vėliau dėžė perkeliama per „Perduoti ar perkelti“.</div>`:'<div class="muted">Dėžių dar nėra. Jos sukuriamos įkėlus įmonės sąrašą arba mygtuku „Nauja dėžė“.</div>'}`;
  el('bxNew').onclick=async()=>{try{const id=ok(await sb.rpc('insolvency_doc_add_box',{p_case:CURRENT.id,p_location:defLoc().id}));await pull();draw();say('Sukurta dėžė '+by(BOX,id).code+'.')}catch(e){say(etxt(e),'error')}};
  if(el('bxPr'))el('bxPr').onclick=()=>print(BOX,'Dėžės');
  pane.querySelectorAll('[data-bl]').forEach(s=>s.onchange=async()=>{const b=by(BOX,s.dataset.bl);try{let v=s.value;if(v==='+')v=await askLoc();if(!v){s.value=b.location_id;return}
    ok(await sb.from(T+'boxes').update({location_id:v}).eq('id',b.id).select().single());await pull();draw();say(b.code+' perkelta: '+adr(v)+'.')}catch(e){s.value=b.location_id;say(etxt(e),'error')}});
  pane.querySelectorAll('[data-bs]').forEach(i=>i.onchange=async()=>{const b=by(BOX,i.dataset.bs);try{ok(await sb.from(T+'boxes').update({shelf:i.value.trim()||null}).eq('id',b.id).select().single());b.shelf=i.value.trim()||null;say(b.code+': vieta išsaugota.')}catch(e){say(etxt(e),'error')}})}

/* ---------- įmonės sąrašas ---------- */
function drawList(){
  const ids=listOf(CURINT);
  body().innerHTML=LISTS.filter(L=>ids.includes(L.id)).map(L=>{const ls=LINES.filter(l=>l.list_id===L.id),n=ls.reduce((s,l)=>s+got(l),0);return `<div style="display:flex;justify-content:space-between;gap:10px;align-items:center;flex-wrap:wrap"><strong>${esc(L.name)}</strong>${n?'':`<button class="btn btn-sm btn-danger sg-w" data-d="${L.id}">Ištrinti sąrašą</button>`}</div>
  <div class="sg-tw" style="margin:8px 0 20px"><table><thead><tr><th>Nr.</th><th>Dokumentų tipas</th><th>Laikotarpis</th><th>Įmonė sąraše</th><th>Dėžė</th><th>Sąraše</th><th>Rasta</th></tr></thead><tbody>${ls.map(l=>{const g=got(l);return `<tr><td>${l.line_no}</td><td>${esc(l.doc_type)}</td><td>${esc(l.period||'')}</td><td>${esc(l.company||'')}</td><td>${esc(l.src_box||'')}</td><td>${l.qty}</td><td class="${g===l.qty?'sg-ok':g>l.qty?'sg-more':''}"><b>${g}</b></td></tr>`}).join('')}</tbody></table></div>`}).join('')||'<div class="muted">Šiam perėmimui įmonės sąrašas neįkeltas. Skenuoti galima ir be jo.</div>';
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
function importDlg(I){
  const d=dlg(`<h2>Įkelti įmonės sąrašą arba parengtą aktą</h2><p style="font-size:14px;margin:0 0 10px">Tinka „Excel“ failas. Pagal jį bus lengviau skenuoti, o mūsų aktas bus formuojamas iš faktiškai rastų segtuvų.</p><input type="file" class="iF" accept=".xlsx,.xls,.csv" aria-label="Excel failas"><div class="iP" style="margin-top:12px"></div><div class="sgE" aria-live="polite"></div><div class="sg-foot"><button class="btn btn-ghost" data-x>Uždaryti</button><button class="btn iS" hidden>Įkelti</button></div>`),q=s=>d.querySelector(s);let R=null,F=null;
  q('.iF').onchange=async()=>{R=null;q('.iS').hidden=true;q('.iP').innerHTML='';derr(d,'');F=q('.iF').files[0];if(!F)return;
    try{const wb=XLSX.read(await F.arrayBuffer(),{type:'array'});let e0;for(const n of wb.SheetNames){try{R=parseList(XLSX.utils.sheet_to_json(wb.Sheets[n],{header:1,raw:false,defval:''}));break}catch(e){e0=e}}if(!R)throw e0;
      const L=R.out,s=L.reduce((a,l)=>a+(l.qty||0),0),bx=new Set(L.map(l=>l.box).filter(Boolean)).size;
      q('.iP').innerHTML=`<p style="font-size:14px"><b>${L.length}</b> eil., <b>${segt(s)}</b>, dėžių: <b>${bx}</b></p><div class="sg-tw" style="max-height:300px;overflow:auto"><table><thead><tr><th>Dokumentų tipas</th><th>Laikotarpis</th><th>Segtuvų</th><th>Dėžė</th><th>Pastabos</th></tr></thead><tbody>${L.map(l=>`<tr><td>${esc(l.doc_type)}</td><td>${esc(l.period)}</td><td>${esc(String(l.qty))}</td><td>${esc(l.box)}</td><td>${esc(l.notes)}</td></tr>`).join('')}</tbody></table></div>`;
      if(R.bad.length)derr(d,'Neteisingas segtuvų skaičius failo eilutėse: '+R.bad.join(', ')+'. Pataisykite failą ir įkelkite iš naujo.');else{q('.iS').hidden=false;if(listOf(I.id).length)derr(d,'Šiam perėmimui jau yra įkeltas sąrašas. Įkėlus dar vieną, jo eilutės ir dėžės bus pridėtos.')}
    }catch(e){R=null;derr(d,etxt(e))}};
  q('.iS').onclick=async()=>{q('.iS').disabled=true;try{const s=R.out.reduce((a,l)=>a+l.qty,0);ok(await sb.rpc('insolvency_doc_import_list',{p_intake:I.id,p_name:F.name.replace(/\.[^.]+$/,'')+' ('+new Date().toLocaleDateString('lt-LT')+')',p_file:F.name,p_lines:R.out}));d.close();await pull();CURBOX='';draw();say('Sąrašas įkeltas: '+segt(s)+'. Dabar atsispausdinkite lipdukus.')}catch(e){q('.iS').disabled=false;derr(d,etxt(e))}}}

/* ---------- lipdukai: naudojamas esamas lipdukų langas (formatai, kalibravimas) ---------- */
const lbQrUrl0=lbQrUrl;lbQrUrl=function(a){const u=lbQrUrl0(a);return a._sg?u.replace(/i\.html#/,'s.html#'):u};
function print(items,txt){openLabels(items.map(x=>({id:x.id,inventory_no:x.code,asset_code:'',name:'',quantity:1,_sg:true})),txt)}
// numeriai pažymimi atspausdintais tik suformavus PDF, todėl atsisakius spausdinti jie nedingsta
const lbPdf0=el('lbPdfBtn').onclick;
el('lbPdfBtn').onclick=async function(){const it=LB_ITEMS.slice();await lbPdf0.apply(this,arguments);if(!it[0]?._sg||!el('lbMsg').querySelector('.success'))return;
  const ids=it.map(x=>x.id).filter(i=>BIN.some(b=>b.id===i&&!b.printed_at));try{for(let i=0;i<ids.length;i+=100)ok(await sb.from(T+'binders').update({printed_at:new Date().toISOString()}).in('id',ids.slice(i,i+100)).select('id'));if(ids.length){await pull();draw()}}catch(e){el('lbMsg').innerHTML='<div class="error">'+esc(etxt(e))+'</div>'}};
function labelsDlg(I){
  const free=BIN.filter(b=>b.status==='free'),pr=free.filter(b=>b.printed_at),left=linesOf(I.id).reduce((s,l)=>s+Math.max(0,l.qty-got(l)),0),need=Math.max(0,Math.ceil(left*1.1)-pr.length),bx=(s=>BOX.filter(b=>s.includes(b.list_id)))(listOf(I.id));
  const d=dlg(`<h2>Lipdukai</h2><p style="font-size:14px">Lipduką klijuokite ant bet kurio segtuvo – prie dokumentų jis prisiriša tik nuskenavus.</p>
  <label class="label">Kiek segtuvų lipdukų reikia</label><input class="input lN" type="number" min="1" max="1000" value="${need||(left?10:50)}" style="max-width:140px"><div class="muted" style="margin-top:4px">${left?'Pagal sąrašą liko '+left+', pridėta 10 proc. atsarga. ':''}${pr.length?'Atspausdintų ir dar nepanaudotų turite '+pr.length+'.':''}</div><div class="sgE" aria-live="polite"></div>
  <div class="sg-foot"><button class="btn btn-ghost" data-x>Uždaryti</button>${pr.length?'<button class="btn btn-ghost lF">Pakartoti nepanaudotus ('+pr.length+')</button>':''}${bx.length?'<button class="btn btn-ghost lB">Dėžių lipdukai ('+bx.length+')</button>':''}<button class="btn lG">Spausdinti</button></div>`),q=s=>d.querySelector(s);
  if(q('.lB'))q('.lB').onclick=()=>{d.close();print(bx,'Dėžės')};if(q('.lF'))q('.lF').onclick=()=>{d.close();print(pr,'Nepanaudoti segtuvų lipdukai')};
  q('.lG').onclick=async()=>{const n=+q('.lN').value;if(!Number.isInteger(n)||n<1||n>1000)return derr(d,ERR.BAD_COUNT);q('.lG').disabled=true;
    try{const ids=ok(await sb.rpc('insolvency_doc_take_labels',{p_case:CURRENT.id,p_count:n}));await pull();d.close();draw();print(ids.map(i=>by(BIN,i)),'Segtuvų lipdukai')}catch(e){q('.lG').disabled=false;derr(d,etxt(e))}}}

/* ---------- perdavimo aktas ---------- */
const rowOf=b=>({file_no:b.code,name:b.doc_type,chrono:b.period||'',box_no:by(BOX,b.box_id)?.code||'',notes:b.notes||'',addr:adr(b.location_id),_binder_id:b.id});
const sortB=a=>[...a].sort((x,y)=>adr(x.location_id).localeCompare(adr(y.location_id),'lt')||(by(BOX,x.box_id)?.code||'~').localeCompare(by(BOX,y.box_id)?.code||'~')||x.code.localeCompare(y.code));
const formerNames=i=>{const me=core(CURRENT.debtor_name).replace(/(.)\1/g,'$1'),o=new Map();linesOf(i).forEach(l=>String(l.company||'').split('/').forEach(c=>{const k=core(c).replace(/(.)\1/g,'$1');if(k&&!me.includes(k)&&!k.includes(me)&&!o.has(k))o.set(k,c.trim())}));return [...o.values()].join(', ')};
const goDocs=()=>{const t=document.querySelector('#subTabs .tab[data-sub="dvActs"]');t?t.click():setTop('dv')},goInv=(v,i)=>{VIEW=v;if(i)CURINT=i;document.querySelector('#subTabs .tab[data-sub="binders"]')?.click()};
const placeSel=(cls,def)=>{const ps=[...new Set([...LOC.map(l=>l.address),...INT.map(i=>i.place),...[...ACTN.values()].map(a=>a.meta?.place).filter(Boolean)])];return `<select class="select ${cls}">${ps.map(p=>opt(p,p,def)).join('')}<option value="+">Kitas adresas…</option></select><input class="input ${cls}X" aria-label="Kitas adresas" placeholder="Įrašykite adresą" hidden style="margin-top:6px">`};
const placeOn=(d,cls)=>{const s=d.querySelector('.'+cls),x=d.querySelector('.'+cls+'X');s.onchange=()=>{x.hidden=s.value!=='+'};return ()=>(s.value==='+'?x.value:s.value).trim()};
const locOn=s=>{let p=s.value;s.onchange=async()=>{if(s.value==='+'){let n=null;try{n=await askLoc()}catch(e){alert(etxt(e))}s.innerHTML=locOpts(n||p)+'<option value="+">Kitas adresas…</option>'}p=s.value;s.dispatchEvent(new Event('loc'))}};
const me=()=>(CURRENT_ADM&&CURRENT_ADM.authorized_person)||'';
function step(n,cls,t,sub,btn){return `<div class="sg-step ${cls}"><b>${cls==='ok'?'✓':n}</b><span>${esc(t)}<small>${esc(sub)}</small></span><span class="sg-btns sg-w">${btn||''}</span></div>`}
const B=(a,t,p)=>`<button class="btn btn-sm${p?'':' btn-ghost'}" data-s="${a}">${esc(t)}</button>`;
function drawInt(){
  const done=INT.filter(intDone),op=INT.filter(isOpen).reverse(),out=used().filter(b=>b.holder&&!b.permanent),lt=out.filter(late);
  pint.innerHTML=`<div class="sg-top"><strong>Dokumentų perėmimas ir perdavimas</strong><div class="sg-btns sg-w">${done.length?'<button class="btn btn-sm btn-ghost" data-n="move">Perduoti ar perkelti</button>':''}${out.length?'<button class="btn btn-sm btn-ghost" data-n="ret">Registruoti grąžinimą</button>':''}<button class="btn btn-sm" data-n="new">Naujas perėmimas</button></div></div>
  <div id="sgMsgI" aria-live="polite" style="margin-top:8px">${MSG}</div>
  ${lt.length?`<div class="error" style="margin-top:8px">Vėluojama grąžinti ${segt(lt.length)}: ${esc([...new Set(lt.map(b=>b.holder))].join(', '))}.</div>`:out.length?`<div class="muted" style="margin-top:8px">Šiuo metu kitiems laikinai perduota: ${segt(out.length)}.</div>`:''}
  ${op.map(I=>{const L=linesOf(I.id),exp=L.reduce((s,l)=>s+l.qty,0),u=used().filter(b=>b.intake_id===I.id).length,left=L.reduce((s,l)=>s+Math.max(0,l.qty-got(l)),0),pr=BIN.filter(b=>b.status==='free'&&b.printed_at).length,a=ACTN.get(I.act_id);
    const lab=I.mode==='labels',l2=pr>0||u>0,s3=u>0&&!left;
    return `<div data-i="${I.id}" style="border:1px solid var(--bd);border-radius:8px;padding:14px 16px;margin-top:14px"><div class="sg-top"><div><b style="font-size:15px;color:var(--ink)">${esc(I.name)}</b><div class="muted">Perduoda: ${esc(I.handover_person)} · vieta: ${esc(I.place)} · saugoma: ${esc(adr(I.location_id))}</div></div><span class="sg-btns sg-w">${B('edit','Keisti duomenis')}</span></div><div style="margin-top:10px">
    ${lab?step(1,L.length?'ok':u?'ok':'now','Įmonės sąrašas arba parengtas aktas',L.length?segt(exp)+', '+L.length+' eil.':'nebūtina – galima skenuoti ir be sąrašo',B('list',L.length?'Įkelti dar vieną':'Įkelti',!L.length&&!u))+
      step(2,l2?'ok':L.length?'now':'','Lipdukai',pr?'atspausdinta ir nepanaudota: '+pr:'užklijuokite ant segtuvų nugarėlių',B('labels','Spausdinti',!l2))+
      step(3,s3?'ok':l2?'now':'','Inventorizacija',u?u+(L.length?' iš '+exp:'')+(left&&L.length?', dar nerasta '+left:''):'nuskenuokite segtuvus ir priskirkite dėžėms',B('scan',u?'Tęsti':'Skenuoti',l2&&!s3))
     :step(1,u?'ok':'now','Dokumentai',u?'įrašyta: '+u:'įrašykite perduodamus dokumentus',B('short',u?'Papildyti':'Įrašyti',!u))}
    ${step(lab?4:2,a?'ok':(lab?s3:u)?'now':'','Perdavimo aktas',a?'juodraštis '+(a.act_no||''):'suformuojamas iš inventorizuotų dokumentų',u?B('act',a?'Atidaryti':'Formuoti',!!u&&(lab?s3:true)):'')}
    ${step(lab?5:3,'','Pasirašymas','ekrane, el. paštu arba atspausdinus')}</div></div>`}).join('')||(INT.length?'':'<div style="font-size:14px;margin-top:12px">Dokumentų perėmimų dar nėra. Spauskite „Naujas perėmimas“.</div>')}`;MSG='';
  const on=(k,f)=>{const b=pint.querySelector(`[data-n=${k}]`);if(b)b.onclick=f};on('new',()=>newIntake());on('move',moveMenu);on('ret',()=>startPick('return'));
  pint.querySelectorAll('[data-i]').forEach(c=>{const I=by(INT,c.dataset.i);c.querySelectorAll('[data-s]').forEach(b=>b.onclick=()=>({edit:()=>newIntake(I),list:()=>importDlg(I),labels:()=>labelsDlg(I),scan:()=>{CURBOX='';goInv('scan',I.id)},short:()=>shortDlg(I),act:()=>toAct(I.id)})[b.dataset.s]())})}
function newIntake(I){
  const d=dlg(`<h2>${I?'Perėmimo duomenys':'Naujas dokumentų perėmimas'}</h2>${I?'':`<label class="label">Kaip perimsite</label><select class="select nM"><option value="labels">Segtuvai su lipdukais – klijuojame ir skenuojame</option><option value="short">Keli dokumentai be lipdukų – trumpas aktas</option></select>`}
  <label class="label">Pavadinimas</label><input class="input nN" value="${esc(I?I.name:'Perėmimas iš įmonės vadovo, '+today())}">
  <div class="row"><div><label class="label">Perduoda (pareigos, vardas, pavardė)</label><input class="input nH" value="${esc(I?.handover_person||'')}"></div><div><label class="label">Priima (vardas, pavardė)</label><input class="input nR" value="${esc(I?I.receiver_person:me())}"></div></div>
  <div class="row"><div><label class="label">Perdavimo vieta</label>${placeSel('nP',I?I.place:LOC.find(l=>l.is_default_handover)?.address)}</div><div><label class="label">Kur bus saugoma</label><select class="select nL">${locOpts(I?I.location_id:defLoc()?.id)}<option value="+">Kitas adresas…</option></select></div></div>
  <div class="muted" style="margin-top:6px">Šie duomenys automatiškai pateks į aktą. ${I?'Jau inventorizuotų segtuvų adresas nepasikeis.':''}</div><div class="sgE" aria-live="polite"></div><div class="sg-foot"><button class="btn btn-ghost" data-x>Uždaryti</button><button class="btn nS">${I?'Išsaugoti':'Pradėti'}</button></div>`),q=s=>d.querySelector(s),place=placeOn(d,'nP');locOn(q('.nL'));
  q('.nS').onclick=async()=>{const v={name:q('.nN').value.trim(),handover_person:q('.nH').value.trim(),receiver_person:q('.nR').value.trim(),place:place(),location_id:q('.nL').value};
    if(!v.name||!v.handover_person||!v.receiver_person||!v.place)return derr(d,'Užpildykite pavadinimą, kas perduoda, kas priima ir perdavimo vietą.');q('.nS').disabled=true;
    try{if(I){ok(await sb.from(T+'intakes').update(v).eq('id',I.id).select().single());const a=ACTN.get(I.act_id);if(a&&!a.pdf_path)ok(await sb.rpc('save_insolvency_act',{p_id:a.id,p:{handover_person:v.handover_person,receiver_person:v.receiver_person,meta:{...a.meta,place:v.place}}}))}
      else{const r=ok(await sb.from(T+'intakes').insert({...v,case_id:CURRENT.id,mode:q('.nM').value}).select());CURINT=r[0].id}
      d.close();await pull();draw();if(!I&&by(INT,CURINT).mode==='short')shortDlg(by(INT,CURINT))}catch(e){q('.nS').disabled=false;derr(d,etxt(e))}}}
function shortDlg(I){
  const row=()=>'<div class="row sR"><div style="flex:2"><input class="input rT" placeholder="Dokumentas, pvz. Nuomos sutartis Nr. 5" aria-label="Dokumentas"></div><div><input class="input rP" placeholder="Laikotarpis ar data" aria-label="Laikotarpis ar data"></div><div><input class="input rN" placeholder="Pastabos" aria-label="Pastabos"></div></div>';
  const d=dlg(`<h2>Perduodami dokumentai</h2><p style="font-size:14px">Lipdukų klijuoti nereikia, bet kiekvienas įrašas gaus numerį, todėl vėliau matysite, kur dokumentas yra.</p><div class="sL" style="display:grid;gap:8px">${row().repeat(3)}</div><button class="btn btn-sm btn-ghost sA" style="margin-top:10px">+ Eilutė</button><div class="sgE" aria-live="polite"></div><div class="sg-foot"><button class="btn btn-ghost" data-x>Uždaryti</button><button class="btn sS">Įrašyti</button></div>`),q=s=>d.querySelector(s);
  q('.sA').onclick=()=>q('.sL').insertAdjacentHTML('beforeend',row());
  q('.sS').onclick=async()=>{const R=[...d.querySelectorAll('.sR')],bad=R.find(r=>!r.querySelector('.rT').value.trim()&&(r.querySelector('.rP').value.trim()||r.querySelector('.rN').value.trim()));if(bad)return derr(d,'Įrašykite dokumento pavadinimą kiekvienoje užpildytoje eilutėje.');
    const on=R.filter(r=>r.querySelector('.rT').value.trim());if(!on.length)return derr(d,'Įrašykite bent vieną dokumentą.');q('.sS').disabled=true;
    try{for(const r of on){ok(await sb.rpc('insolvency_doc_short_add',{p_intake:I.id,p_type:r.querySelector('.rT').value,p_period:r.querySelector('.rP').value,p_notes:r.querySelector('.rN').value}));r.remove()}d.close();await pull();draw();say('Įrašyta dokumentų: '+on.length+'.')}catch(e){q('.sS').disabled=false;derr(d,etxt(e))}}}
async function toAct(i){
  const I=by(INT,i),miss=linesOf(i).filter(l=>got(l)<l.qty);
  if(miss.length&&!ACTN.get(I.act_id)&&!confirm('Pagal įmonės sąrašą dar nerasta '+segt(miss.reduce((s,l)=>s+l.qty-got(l),0))+':\n'+miss.slice(0,6).map(l=>'• '+l.doc_type+' '+(l.period||'')).join('\n')+(miss.length>6?'\n…':'')+'\n\nĮ aktą jie nepateks. Formuoti aktą?'))return;
  try{const fn=formerNames(i);if(fn&&!I.former&&!I.act_id)ok(await sb.from(T+'intakes').update({former:fn}).eq('id',i).select().single());
    const id=ok(await sb.rpc('insolvency_doc_intake_act',{p_intake:i}));await pull();
    const rows=sortB(BIN.filter(b=>b.intake_act_id===id)).map(rowOf),A=ACTN.get(id);if(!A.pdf_path)ok(await sb.rpc('save_insolvency_act',{p_id:id,p:{rows,meta:{...A.meta,short:I.mode==='short'}}}));await openDoc(id)}catch(e){say(etxt(e),'error')}}
async function openDoc(id){if(PANE!=='dvActs')goDocs();for(let i=0;i<50;i++){await loadActs();if(ACTS.some(a=>a.id===id))break;await new Promise(r=>setTimeout(r,100))}const a=ACTS.find(x=>x.id===id);if(a)await openActEditor(a)}

/* ---------- perdavimas, perkėlimas, grąžinimas ---------- */
const atHand=b=>b.status==='used'&&!b.permanent&&!!ACTN.get(b.intake_act_id)?.pdf_path&&!ITEMS.some(x=>x.binder_id===b.id&&!x.applied_at&&x.act_id!==b.intake_act_id);
const canPick=b=>atHand(b)&&(!!b.holder)===(PICK.kind==='return');
function moveMenu(){const d=dlg(`<h2>Perduoti ar perkelti segtuvus</h2><div style="display:grid;gap:10px"><button class="sg-line" data-k="out" style="border:1px solid var(--bd);border-radius:8px"><span><b>Perduoti kitam asmeniui</b><small>VMI, tyrimo institucijai, archyvo tvarkytojui, susipažinti, visam laikui į archyvą</small></span></button><button class="sg-line" data-k="internal" style="border:1px solid var(--bd);border-radius:8px"><span><b>Perkelti į kitą mūsų adresą</b><small>Vidinis perkėlimo aktas tarp saugojimo vietų</small></span></button></div><div class="sg-foot"><button class="btn btn-ghost" data-x>Uždaryti</button></div>`);d.querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>{d.close();startPick(b.dataset.k)})}
function startPick(kind){if(JOB&&!dropJob())return;PICK={kind,ids:new Set(),q:''};if(PANE==='binders'){VIEW='pick';draw()}else goInv('pick')}
function pickAdd(id,bx){const L=bx?BIN.filter(b=>b.box_id===bx.id&&canPick(b)):[by(BIN,id)].filter(Boolean);navigator.vibrate?.(60);
  if(!L.length)return say(bx?'Dėžėje '+bx.code+' nėra tinkamų segtuvų.':'Šis lipdukas nepriklauso šiai bylai.','error');
  if(!bx&&!canPick(L[0]))return say(L[0].code+': '+(L[0].status==='free'?'lipdukas dar nepriskirtas.':L[0].permanent?'jau perduotas visam laikui.':!ACTN.get(L[0].intake_act_id)?.pdf_path?'dar nesuformuotas jo perėmimo aktas.':!!L[0].holder!==(PICK.kind==='return')?(L[0].holder?'jau perduotas: '+L[0].holder+'.':'yra pas mus, grąžinti nereikia.'):'įtrauktas į kitą nebaigtą aktą.'),'error');
  const n=L.filter(b=>!PICK.ids.has(b.id));n.forEach(b=>PICK.ids.add(b.id));if(!bx)skip=id,gone=0;pickList();say(n.length?(bx?bx.code+': pridėta '+segt(n.length):n[0].code+' pridėtas')+'.':'Jau pridėta.')}
function drawPick(){
  body().innerHTML=`<div class="sg-scan"><div><div class="sg-cam" id="sgCam"><span>Skenuokite segtuvų lipdukus. Nuskenavus dėžę, pridedami visi jos segtuvai.</span></div><div class="sg-btns" style="margin-top:10px"><button class="btn" id="sgCamBtn">Įjungti kamerą</button></div>
  <label class="label" for="pkQ">Arba raskite pagal numerį ar pavadinimą</label><input class="input" id="pkQ" placeholder="Pvz. 57 arba sodros 2017"><div id="pkR" class="sg-lines" style="margin-top:8px;max-height:320px;overflow:auto"></div></div><div id="pkL"></div></div>`;
  el('sgCamBtn').onclick=()=>{if(camOn){camStop();drawPick()}else camStart()};
  const f=()=>{const t=el('pkQ').value.trim(),r=BIN.filter(b=>canPick(b)&&!PICK.ids.has(b.id)&&(!t||(/^\d+$/.test(t)&&t.length<4||/sg-?\d+$/i.test(t)?b.id===byNumber(t):match(b,t))));el('pkR').innerHTML=(t&&r.length>1?`<button class="sg-line" data-all><b>Pridėti visus rastus (${r.length})</b></button>`:'')+(r.slice(0,40).map(b=>`<button class="sg-line" data-p="${b.id}"><span>${esc(b.doc_type)}${b.period?' · '+esc(b.period):''}<small>${esc(b.code)} · ${esc(b.holder||(by(BOX,b.box_id)?.code||'be dėžės')+', '+adr(b.location_id))}</small></span><b>+</b></button>`).join('')||'<div class="muted" style="padding:12px">Tinkamų segtuvų nėra. Galima rinktis tik tuos, kurių perėmimo aktas suformuotas.</div>');
    el('pkR').querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>{pickAdd(b.dataset.p);f()});const a=el('pkR').querySelector('[data-all]');if(a)a.onclick=()=>{r.forEach(b=>PICK.ids.add(b.id));pickList();f()}};
  PICK.f=f;el('pkQ').oninput=f;f();pickList()}
function pickList(){const h=el('pkL');if(!h)return;const L=sortB([...PICK.ids].map(i=>by(BIN,i)));
  h.innerHTML=`<label class="label">Pasirinkta: ${segt(L.length)}</label><div class="sg-lines" style="max-height:420px;overflow:auto">${L.map(b=>`<div class="sg-line" style="cursor:default"><span>${esc(b.doc_type)}${b.period?' · '+esc(b.period):''}<small>${esc(b.code)}</small></span><button class="btn btn-sm btn-ghost" data-r="${b.id}" aria-label="Pašalinti ${esc(b.code)}">Pašalinti</button></div>`).join('')||'<div class="muted" style="padding:12px">Dar nieko nepasirinkta.</div>'}</div><button class="btn" id="pkGo" style="margin-top:12px">Toliau</button>`;
  h.querySelectorAll('[data-r]').forEach(b=>b.onclick=()=>{PICK.ids.delete(b.dataset.r);pickList();PICK.f()});el('pkGo').onclick=()=>L.length?moveDlg(L):say('Pasirinkite bent vieną segtuvą.','error')}
const PURP_P=['Toliau saugoti archyve','Perduoti kitam nemokumo administratoriui'],PURP=['Mokestinis patikrinimas','Ikiteisminis ar kitas tyrimas','Susipažinti','Sutvarkyti archyvui','Buhalterinės apskaitos tvarkymas',...PURP_P,'Kita'];
function moveDlg(L){
  const k=PICK.kind,hs=[...new Set(L.map(b=>b.holder).filter(Boolean))];if(k==='return'&&hs.length>1)return say('Vienu aktu registruokite grąžinimą iš vieno asmens. Pasirinkta: '+hs.join(', ')+'.','error');
  camStop();const old=ACTN.get(L[0].holder_act_id);
  const d=dlg(`<h2>${KIND[k]}: ${segt(L.length)}</h2>
  ${k==='out'?`<div class="row"><div><label class="label">Kam perduodama (įstaiga ar įmonė)</label><input class="input mO" list="mOL"><datalist id="mOL">${[...new Set(used().map(b=>b.holder).filter(Boolean))].map(x=>`<option value="${esc(x)}">`).join('')}</datalist></div><div><label class="label">Tikslas</label><select class="select mU">${PURP.map(p=>opt(p,p,'')).join('')}</select></div></div>
  <div class="row"><div><label class="label">Trukmė</label><select class="select mT"><option value="0">Laikinai, bus grąžinta</option><option value="1">Visam laikui</option></select></div><div class="mDW"><label class="label">Grąžinti iki (jei žinoma)</label><input class="input mD" type="date" min="${today()}"></div></div>
  <label class="label">Pagrindas (prašymo ar reikalavimo data ir Nr., jei yra)</label><input class="input mB">`:`<div class="row"><div><label class="label">${k==='return'?'Kur bus saugoma':'Į kurį adresą'}</label><select class="select mL">${locOpts(k==='return'?L[0].location_id:LOC.find(l=>L.some(b=>b.location_id!==l.id))?.id)}<option value="+">Kitas adresas…</option></select></div><div><label class="label">Dėžė naujoje vietoje</label><select class="select mX"></select></div></div>`}
  <div class="row"><div><label class="label">Perduoda (vardas, pavardė)</label><input class="input mH" value="${esc(k==='return'?old?.receiver_person||'':me())}"></div><div><label class="label">Priima (vardas, pavardė)</label><input class="input mR" value="${esc(k==='return'?me():'')}"></div></div>
  <div class="row"><div><label class="label">Perdavimo vieta</label>${placeSel('mP',LOC.find(l=>l.is_default_handover)?.address)}</div><div><label class="label">Data</label><input class="input mY" type="date" value="${today()}"></div></div>
  <div class="sgE" aria-live="polite"></div><div class="sg-foot"><button class="btn btn-ghost" data-x>Uždaryti</button><button class="btn mG">Sukurti akto juodraštį</button></div>`),q=s=>d.querySelector(s),place=placeOn(d,'mP');
  if(q('.mT'))q('.mT').onchange=()=>{q('.mDW').hidden=q('.mT').value==='1'};if(q('.mU'))q('.mU').onchange=()=>{if(PURP_P.includes(q('.mU').value)){q('.mT').value='1';q('.mT').onchange()}};
  if(q('.mL')){const bx=()=>{q('.mX').innerHTML=opt('',k==='return'?'Kaip buvo (jei adresas tas pats)':'Kartu su savo dėže, jei perkeliama visa','')+BOX.filter(b=>b.location_id===q('.mL').value).map(b=>opt(b.id,boxN(b),'')).join('')};locOn(q('.mL'));q('.mL').addEventListener('loc',bx);bx()}
  q('.mG').onclick=async()=>{const m={kind:k,place:place()},h=q('.mH').value.trim(),r=q('.mR').value.trim();
    if(k==='out'){m.holder=q('.mO').value.trim();m.purpose=q('.mU').value;m.permanent=q('.mT').value==='1';m.due=m.permanent?'':q('.mD').value;m.basis=q('.mB').value.trim();if(!m.holder)return derr(d,'Įrašykite, kam perduodama.')}
    else{m.location_id=q('.mL').value;m.box_id=q('.mX').value;m.to=adr(m.location_id)+(m.box_id?', dėžė '+by(BOX,m.box_id).code:'');if(k==='return')m.holder=hs[0];if(k==='internal'&&L.every(b=>b.location_id===m.location_id)&&!m.box_id)return derr(d,'Segtuvai jau yra šiuo adresu. Pasirinkite kitą adresą.')}
    if(!h||!r||!m.place||!q('.mY').value)return derr(d,'Užpildykite, kas perduoda, kas priima, vietą ir datą.');q('.mG').disabled=true;
    try{const id=ok(await sb.rpc('insolvency_doc_move_act',{p_case:CURRENT.id,p_binders:L.map(b=>b.id),p:{act_date:q('.mY').value,handover_person:h,receiver_person:r,rows:L.map(rowOf),meta:m}}));d.close();PICK=null;VIEW='find';await pull();await openDoc(id)}catch(e){q('.mG').disabled=false;await pull();derr(d,etxt(e))}}}

/* aktų redaktorius: eilutės – tik iš segtuvų */
ACT_COLS[SG]=[['file_no','Segtuvo Nr.'],['name','Dokumentų tipas'],['chrono','Laikotarpis'],['box_no','Dėžės Nr.'],['addr','Saugojimo vieta'],['notes','Pastabos']];
ACT_TITLES[SG]='BYLŲ (DOKUMENTŲ) PERDAVIMO–PRIĖMIMO AKTAS';ACT_LABELS[SG]='Dokumentų segtuvų perdavimo aktas';
let ACTM=null;
const isSg=()=>el('actType').value===SG;
{const E=el('actEditor');E.querySelector('#backToActs').insertAdjacentHTML('afterend','<div id="sgSum" class="hidden"></div>');
  el('actTableWrap').insertAdjacentHTML('beforebegin','<div id="sgActMeta" class="hidden"><div class="sg-edit"><label class="label">Perdavimo vieta</label><input class="input" id="smP"><div class="sm-i"><label class="label">Ankstesni įmonės pavadinimai</label><input class="input" id="smO"></div></div><div class="sm-i"><label class="label">Vadovas nurodo, kokių dokumentų neperdavė ir kodėl (galima palikti tuščią)</label><textarea class="textarea" id="smN" style="min-height:54px"></textarea></div></div>')}
// segtuvų akte nereikalingi bendro redaktoriaus laukai paslepiami, o ankstesniuose žingsniuose įvesti duomenys rodomi santraukoje
const markEditor=on=>{const E=el('actEditor');if(!on)return;const w=x=>x&&x.classList.add('sg-hide');w(el('actType'));w(el('actType').previousElementSibling);[el('actNo'),el('actHandover')].forEach(i=>i.closest('.row').classList.add('sg-edit'));w(el('actDebtor').parentElement);
  const pt=[...E.querySelectorAll('.sec-title')].find(x=>/^Nuotraukos/.test(x.textContent));w(pt);w(pt?.nextElementSibling);w(el('photoMsg'));w(el('photoGrid'));w(el('actPhotoOptWrap'))};
markEditor(true);
let typed=false;const openAct0=openActEditor;
openActEditor=async function(a){
  const s=el('actType'),sg=!!a&&a.act_type===SG,E=el('actEditor');if(CTX==='docs')hide('paneIntake');
  if(CTX!=='all'||typed){typed=true;const src=ACT_CFG.length?ACT_CFG.map(t=>[t.key,t.label]):Object.entries(ACT_LABELS).filter(([k])=>k!==SG);s.innerHTML=src.filter(([k])=>CTX==='all'||!DOC_T.includes(k)||k===a?.act_type).map(([k,l])=>opt(k,CTX!=='all'&&k==='grouped'?'Turto priėmimo–perdavimo aktas (grupėmis / dvikalbis)':l,'')).join('')}
  s.querySelector('option[value="'+SG+'"]')?.remove();if(sg)s.add(new Option(ACT_LABELS[SG],SG));if(CTX==='assets'&&!a?.act_type)a={...(a||{}),act_type:'asset_movable'};
  E.classList.toggle('sg-act',sg);E.classList.toggle('sg-shut',sg);el('sgActMeta').classList.toggle('hidden',!sg);el('sgSum').classList.toggle('hidden',!sg);ACTM=sg?{...(a.meta||{})}:null;
  if(sg){el('smP').value=ACTM.place||'';el('smO').value=ACTM.former||'';el('smN').value=ACTM.missing||'';el('sgActMeta').querySelectorAll('.sm-i').forEach(x=>x.classList.toggle('hidden',(ACTM.kind||'intake')!=='intake'))}
  const r=await openAct0.call(this,a);if(sg)sumUp(a);return r};
function sumUp(a){const m=ACTM,n=(a.rows||[]).length,k=m.kind||'intake';
  el('sgSum').innerHTML=`<div class="sg-sum"><b style="font-size:16px;color:var(--ink)">${esc(KIND[k])} ${esc(el('actNo').value)}</b><br>${m.short?doks(n):segt(n)} · ${esc(el('actDate').value)}<br>Perduoda: ${esc(el('actHandover').value)}${k==='return'?' ('+esc(m.holder)+')':''}<br>Priima: ${esc(el('actReceiver').value)}${k==='out'?' ('+esc(m.holder)+')':''}<br>Perdavimo vieta: ${esc(el('smP').value)}${m.to?'<br>Nauja vieta: '+esc(m.to):''}${k==='out'?'<br>'+esc(m.purpose)+', '+(m.permanent?'visam laikui':'laikinai'+(m.due?', grąžinti iki '+esc(m.due):'')):''}
  <div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn btn-sm btn-ghost" id="ssE">Keisti duomenis</button><button type="button" class="btn btn-sm btn-ghost" id="ssR">${m.short?'Dokumentų':'Segtuvų'} sąrašas</button></div><div id="ssL" class="sg-tw" style="max-height:340px;overflow:auto"></div></div>`;
  el('ssE').onclick=()=>{const E=el('actEditor');E.classList.toggle('sg-shut');if(E.classList.contains('sg-shut'))sumUp(a)};
  el('ssR').onclick=()=>{const h=el('ssL');h.innerHTML=h.innerHTML?'':`<table><thead><tr><th>Nr.</th><th>Segtuvo Nr.</th><th>Dokumentų tipas</th><th>Laikotarpis</th><th>Dėžė</th><th>Pastabos</th></tr></thead><tbody>${ACT_ROWS.map((r,i)=>`<tr><td>${i+1}</td><td class="sg-code">${esc(r.file_no)}</td><td>${esc(r.name)}</td><td>${esc(r.chrono)}</td><td class="sg-code">${esc(r.box_no||'–')}</td><td>${esc(r.notes)}</td></tr>`).join('')}</tbody></table>`}}
// perėmimo akto juodraštis atidaromas visada su naujausiais segtuvais
const editAct0=window.editAct;window.editAct=id=>{const a=ACTS.find(x=>x.id===id);if(a?.act_type===SG&&!a.pdf_path&&a.meta?.intake_id&&!a.manual_locked){toAct(a.meta.intake_id);return}return editAct0(id)};
const collect0=collectAct;
collectAct=function(){const p=collect0.apply(this,arguments);if(p.act_type===SG)p.meta={...ACTM,place:el('smP').value.trim(),former:el('smO').value.trim(),missing:el('smN').value.trim()};return p};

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
  const K=m.kind||'intake',mine=w=>core(adm)===core(w)?'nemokumo administratorius '+w:'nemokumo administratoriaus '+adm+' įgaliotas asmuo '+(w||'');
  para(K==='internal'?'DOKUMENTŲ VIDINIO PERKĖLIMO AKTAS':K==='return'?'BYLŲ (DOKUMENTŲ) GRĄŽINIMO AKTAS':'BYLŲ (DOKUMENTŲ) PERDAVIMO–PRIĖMIMO AKTAS',{f:F.bold,z:14,al:1,gap:2});para((p.act_date||'')+(p.act_no?' Nr. '+p.act_no:''),{al:1,gap:0});para((m.place||'').split(',').pop().trim(),{al:1,gap:8});
  kv('Dokumentų savininkas:',(CURRENT.debtor_name||'')+(CURRENT.debtor_code?', įmonės kodas '+CURRENT.debtor_code:'')+(K==='intake'&&m.former?' (ankstesni pavadinimai: '+m.former+')':''));
  kv('Perduoda:',K==='intake'?p.handover_person||'':K==='return'?[m.holder,p.handover_person].filter(Boolean).join(', '):mine(p.handover_person));
  kv('Priima:',K==='out'?[m.holder,p.receiver_person].filter(Boolean).join(', '):K==='internal'?p.receiver_person||'':mine(p.receiver_person));
  kv('Perdavimo vieta:',m.place||'');
  if(K==='out'){kv('Tikslas:',m.purpose||'');if(m.basis)kv('Pagrindas:',m.basis);kv('Trukmė:',m.permanent?'perduodama visam laikui':'laikinai'+(m.due?', grąžinti iki '+m.due:', iki pareikalavimo'))}
  else if(K==='intake')kv('Saugojimo vieta po perėmimo:',addrs.length>1?'nurodyta lentelėje prie dėžių':addrs[0]||'');
  else{if(K==='internal')kv('Ankstesnė saugojimo vieta:',addrs.join('; '));kv(K==='internal'?'Nauja saugojimo vieta:':'Saugojimo vieta po grąžinimo:',m.to||'')}y-=8;
  para({intake:'Perduodami šie popieriniai dokumentai. '+(m.short?'':'Kiekvienas segtuvas pažymėtas sąraše nurodytu numeriu.'),out:'Perduodami šie popieriniai dokumentai. Gavėjas atsako už jų saugumą'+(m.permanent?'.':' ir grąžina tokius pačius, kokius gavo.'),return:'Grąžinami šie popieriniai dokumentai.',internal:'Perkeliami šie popieriniai dokumentai.'}[K],{gap:8});
  const C=[['Eil. Nr.',11],[m.short?'Dokumento Nr.':'Segtuvo Nr.',33],[m.short?'Dokumentas':'Dokumentų tipas',54],['Laikotarpis',26],['Pastabos',44]].map(c=>[c[0],c[1]*mm]),z=10,lh=12;
  const cells=(vals,f,bg)=>{const t=vals.map((v,i)=>wrap(v,f,z,C[i][1]-6)),h=Math.max(...t.map(a=>a.length))*lh+5;return {h,draw(){let x=L;y-=h;t.forEach((a,i)=>{pg.drawRectangle({x,y,width:C[i][1],height:h,borderColor:gr,borderWidth:.5,color:bg});a.forEach((ln,j)=>pg.drawText(ln,{x:x+3,y:y+h-(j+1)*lh+.5,size:z,font:f}));x+=C[i][1]})}}};
  const head=cells(C.map(c=>c[0]),F.bold,rgb(.89,.91,.93)),tw=C.reduce((s,c)=>s+c[1],0);
  const band=(t)=>{const ls=wrap(t,F.bold,z,tw-6),h=ls.length*lh+5;return {h,draw(){y-=h;pg.drawRectangle({x:L,y,width:tw,height:h,color:rgb(.95,.96,.97),borderColor:gr,borderWidth:.5});ls.forEach((ln,j)=>pg.drawText(ln,{x:L+3,y:y+h-(j+1)*lh+.5,size:z,font:F.bold}))}}};
  head.draw();let key=null;p.rows.forEach((r,i)=>{const k=r.box_no+'|'+r.addr,c=cells([String(i+1),r.file_no,r.name,r.chrono,r.notes],F.reg),cnt=p.rows.filter(x=>x.box_no+'|'+x.addr===k).length,ttl=(r.box_no?'Dėžė '+r.box_no:'Be dėžės')+' – segtuvų: '+cnt+(addrs.length>1&&K!=='return'?'. Saugojimo vieta: '+r.addr:'');
    const b=k!==key&&!(m.short&&!r.box_no)?band(ttl):null;if(need((b?b.h:0)+c.h)){head.draw();if(!b&&!m.short)band(ttl+' (tęsinys)').draw()}if(b)b.draw();key=k;c.draw()});y-=10;
  need(250);para({intake:'Iš viso perduota: ',out:'Iš viso perduota: ',return:'Iš viso grąžinta: ',internal:'Iš viso perkelta: '}[K]+n+' ('+words(n)+') '+(m.short?plural(n,'dokumentas','dokumentai','dokumentų'):plural(n,'segtuvas','segtuvai','segtuvų'))+(boxes?', '+boxes+' ('+words(boxes,1)+') '+plural(boxes,'dėžė','dėžės','dėžių'):'')+'.',{f:F.bold});
  if(K==='intake'){para(m.short?'Dokumentai perimti pagal šį sąrašą.':'Segtuvai perimti pagal kiekį ir užrašus ant jų. Atskiri lapai segtuvuose neskaičiuoti.');
  para('Vadovas nurodo, kokių įmonės dokumentų neperdavė ir kodėl: '+(m.missing||'______________________________________________'))}
  const files=(p.photos||[]).filter(f=>f.kind==='file');if(files.length)para('Priedai: '+files.map((f,i)=>(i+1)+') '+f.name).join('; '));
  if(K!=='internal')para('Aktas sudarytas dviem egzemplioriais, po vieną kiekvienai šaliai.');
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
    ok(await sb.rpc('insolvency_doc_apply_act',{p_act:id}));
    try{await logEvent('docs_generated',{type:'act',act:p.act_no,pdf_path:path})}catch(_){}
    const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=fn;a.click();setTimeout(()=>URL.revokeObjectURL(u),60000);
    await pull();msg('Aktas suformuotas (PDF)'+((p.meta.kind||'intake')==='intake'?'. Dokumentai perimti.':', dokumentų buvimo vieta atnaujinta.')+(skip.length?' Neprijungti priedai: '+skip.join(', '):''),'success')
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
    await openWorkspace(c.administrator_id);await openCase(r.case_id);setTop('dv');VIEW='find';document.querySelector('#subTabs .tab[data-sub="binders"]')?.click();
    for(let i=0;i<60&&!BIN.length;i++)await new Promise(q=>setTimeout(q,200));
    if(x.data){VIEW='find';FBOX=id;draw()}else if(by(BIN,id)?.status==='used')card(id);else say('Lipdukas '+(by(BIN,id)?.code||'')+' dar laisvas – jam nepriskirtas joks segtuvas.')
  }catch(e){alert('Nepavyko atidaryti segtuvo: '+etxt(e))}})();
if(new URLSearchParams(location.search).has('sgtest'))window.__sg={parseList,words,uid,actPdf,photo,take,match,state:()=>({BIN,BOX,LINES,LOC,JOB,CURBOX,INT,ITEMS,CURINT}),pickAdd};
})();
