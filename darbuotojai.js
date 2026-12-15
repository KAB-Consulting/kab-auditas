/* =====================================================================
   PRODUKCIJA (kopija iš darbuotojai-TEST.js, 2026-12-07)
   Dok. rengimas → „Darbuotojai“: įspėjimai apie atleidimą (DK 62 str.)
   Srautas: sąrašas → „Įspėti“ (vienas langas: PDF visiems, el. paštu + spausdinti,
   registracija, Užimtumo tarnyba) → darbuotojas patvirtina „Gavau“ → buhalterijai.
   Atskiras modulis – naudoja bendrus admin-bankrotas puslapio objektus
   (sb, CURRENT, CURRENT_ADM, CURRENT_UID, $, esc, getBodyFonts, buildRegisteredPdf, XLSX, PDFLib).
   ===================================================================== */
(function(){
  'use strict';
  const FN = SUPABASE_URL + '/functions/v1/dismissal-notices';
  const EM = { emps:[], notices:[], batches:[], reports:[], hol:new Set(), settings:null, atts:[], persons:[], sel:new Set(), f:{ st:'' }, paste:false, caseId:null };
  const ST = { none:['Neįspėtas','#94A3B8'], prepared:['Spausdinti / įteikti','#7C5A00'], sent:['Išsiųsta el. paštu','#1D4ED8'], failed:['Nepavyko išsiųsti','#B3261E'],
               acknowledged:['Patvirtino gavimą','#0B6E2E'], delivered:['Įteikta','#0B6E2E'], keep:['Paliekamas dirbti','#64748B'] };
  const BASIS = { email:'el. paštu', ack:'patvirtino internetu', hand:'įteikta pasirašytinai', post:'registruotu paštu (+5 d. d.)', manual:'kita' };

  // ---------- pagalbinės ----------
  const today = () => new Date().toLocaleDateString('sv-SE', { timeZone:'Europe/Vilnius' });
  const lt = d => d ? String(d).slice(0,10) : '';
  const tag = (t,c) => `<span style="display:inline-block;padding:2px 8px;border-radius:10px;font-size:11.5px;font-weight:600;background:${c};color:#fff;white-space:nowrap;">${esc(t)}</span>`;
  const norm = s => String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/\s+/g,' ').trim();
  const isWD = iso => { const d = new Date(iso+'T00:00:00Z'); const w = d.getUTCDay(); return w!==0 && w!==6 && !EM.hol.has(iso); };
  const addD = (iso,n) => { const d = new Date(iso+'T00:00:00Z'); d.setUTCDate(d.getUTCDate()+n); return d.toISOString().slice(0,10); };
  function addWD(iso, n){ let d = iso, k = 0; while (k < n){ d = addD(d,1); if (isWD(d)) k++; } return d; }
  const legalFrom = (deliveredIso, basis) => addWD(basis==='post' ? addWD(deliveredIso,5) : deliveredIso, 15);
  const msg = (h, ok) => { const m = $('dsmMsg'); if (m) m.innerHTML = h ? `<div class="${ok?'success':'error'}" style="margin-bottom:10px;">${h}</div>` : ''; };
  async function call(payload){
    const { data:{ session } } = await sb.auth.getSession();
    const r = await fetch(FN, { method:'POST', headers:{ 'Content-Type':'application/json', Authorization:'Bearer '+(session?session.access_token:''), apikey:SUPABASE_ANON_KEY }, body:JSON.stringify(payload) });
    let j = {}; try{ j = await r.json(); }catch(_){ j = { ok:false, error_code:'network' }; } return j;
  }
  function dl(blob, name){ const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); }, 4000); }
  const safe = s => String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^A-Za-z0-9._-]+/g,'_').slice(0,60);
  async function openPath(path){ const { data } = await sb.storage.from('insolvency-docs').createSignedUrl(path, 600); if (data && data.signedUrl) window.open(data.signedUrl,'_blank'); }
  window.dsmOpen = openPath;

  // ---------- duomenys ----------
  const activeNotice = rid => EM.notices.filter(n => n.recipient_id===rid && n.status!=='cancelled').sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at)))[0] || null;
  function stOf(e){ const n = activeNotice(e.id); if (n) return n.status; return e.keep_employed ? 'keep' : 'none'; }
  const testMode = () => !!(EM.settings && EM.settings.test_mode);
  const testTo = () => { const s = EM.settings||{}; return s.test_mode ? (s.test_email || s.notify_email || 'jūsų el. paštas') : ''; };

  window.dsmLoad = async function(){
    const el = $('dsmBody'); if (!el) return;
    if (!CURRENT || CURRENT.__new){ el.innerHTML = '<div class="muted center" style="padding:20px;">Pirmiausia išsaugokite bylos kortelę.</div>'; return; }
    if (EM.caseId !== CURRENT.id){ EM.sel = new Set(); EM.paste = false; } EM.caseId = CURRENT.id;
    el.innerHTML = '<div id="dsmMsg"></div><div class="muted" style="padding:16px;">Kraunama…</div>';
    const cid = CURRENT.id, from = addD(today(), -120), to = addD(today(), 500);
    const [r, n, b, rp, h, s, at, ms, mr, ps] = await Promise.all([
      sb.from('insolvency_recipients').select('*').eq('case_id',cid).eq('recipient_type','employee').order('full_name'),
      sb.from('insolvency_dismissal_notices').select('*').eq('case_id',cid).order('created_at'),
      sb.from('insolvency_dismissal_batches').select('*').eq('case_id',cid).order('created_at',{ ascending:false }),
      sb.from('insolvency_dismissal_reports').select('*').eq('case_id',cid).order('created_at',{ ascending:false }),
      sb.from('legal_holidays').select('day').gte('day',from).lte('day',to),
      sb.from('claim_portal_settings').select('*').eq('case_id',cid).maybeSingle(),
      sb.from('insolvency_attachments').select('id,title,storage_path').eq('case_id',cid).eq('is_active',true).eq('is_form',false).order('created_at',{ ascending:false }),
      sb.from('insolvency_employee_messages').select('*').eq('case_id',cid).order('created_at',{ ascending:false }),
      sb.from('insolvency_employee_message_recipients').select('id,message_id,recipient_id,full_name,email,channel,status,sent_at,sent_to,error').eq('case_id',cid).limit(20000),
      CURRENT_ADM && CURRENT_ADM.id ? sb.from('insolvency_admin_persons').select('id,full_name,position,signature_path,is_active').eq('administrator_id',CURRENT_ADM.id) : Promise.resolve({ data:[] })
    ]);
    const err = [r,n,b,rp,h].find(x=>x.error);
    if (err){ el.innerHTML = '<div class="error">Nepavyko įkelti: '+esc(err.error.message)+(/does not exist|relation/.test(err.error.message)?' (duomenų bazės migracija dar neatlikta)':'')+'</div>'; return; }
    EM.emps = r.data||[]; EM.notices = n.data||[]; EM.batches = b.data||[]; EM.reports = rp.data||[];
    EM.hol = new Set((h.data||[]).map(x=>x.day)); EM.settings = (s&&s.data)||null; EM.atts = (at&&at.data)||[]; EM.persons = ((ps&&ps.data)||[]).filter(p=>p.is_active!==false);
    EM.msgs = (ms&&!ms.error&&ms.data)||[]; EM.msgRecs = (mr&&!mr.error&&mr.data)||[];
    const ids = new Set(EM.emps.map(e=>e.id)); EM.sel = new Set([...EM.sel].filter(id=>ids.has(id)));
    render();
  };

  // nemokumo proceso tipas (procesas.js); jei puslapis jo neįkėlė – įkeliama čia; kol neįkelta – teisminis bankrotas
  if (!window.procOf) { const sc = document.createElement('script'); sc.src = 'procesas.js?v=20261215a'; document.head.appendChild(sc); }
  const PX = () => (window.procOf ? window.procOf(CURRENT) : { restr:false, ext:false, adj:'Bankrutuojanti', docGen:'teismo nutarties', docIns:'teismo nutartimi' });

  // ---------- terminai ----------
  function deadlineInfo(group){
    if (!CURRENT.effective_date) return { txt:'Bylos kortelėje nenurodyta nutarties įsiteisėjimo data – įspėjimo termino apskaičiuoti negalima.', bad:true };
    const d = addWD(CURRENT.effective_date, group ? 7 : 3); const t = today(); const notified = EM.notices.some(x=>x.status!=='cancelled');
    if (t > d && !notified) return { txt:`Įspėti reikėjo iki <b>${d}</b> (DK 62 str. 2 d.: ${group?7:3} d. d. nuo ${PX().ext?'kreditorių susirinkimo sprendimo':'nutarties įsiteisėjimo'} ${lt(CURRENT.effective_date)}). Terminas praėjęs – įspėkite nedelsiant.`, bad:true };
    return { txt:`Įspėti iki <b>${d}</b> (${group?7:3} d. d. nuo ${PX().ext?'kreditorių susirinkimo sprendimo':'nutarties įsiteisėjimo'} ${lt(CURRENT.effective_date)}).`, bad:false, d };
  }
  // DK 63 str. 1 d. – grupės atleidimo ribos
  function groupReached(avg, n){ avg = +avg||0; if (n < 5) return false; if (avg >= 300) return n >= 30; if (avg >= 100) return n >= Math.ceil(avg*0.10); if (avg >= 20) return n >= 10; return false; }

  // ---------- atvaizdavimas ----------
  function filtered(){ const f = EM.f.st; return EM.emps.filter(e => !f || (f==='todo' ? ['none'].includes(stOf(e)) : f==='wait' ? ['sent','prepared','failed'].includes(stOf(e)) : f==='done' ? ['acknowledged','delivered'].includes(stOf(e)) : true)); }
  function render(){
    const el = $('dsmBody'); const t = testTo(); const list = filtered();
    const cnt = k => EM.emps.filter(e=>stOf(e)===k).length;
    const notN = cnt('none'), ackN = cnt('acknowledged')+cnt('delivered'), waitN = cnt('sent')+cnt('prepared')+cnt('failed');
    const restr = PX().restr; const dl1 = restr ? { bad:false } : deadlineInfo(false);
    const opt = (v,l) => `<option value="${v}"${EM.f.st===v?' selected':''}>${l}</option>`;
    el.innerHTML = `<div id="dsmMsg"></div>
      ${t?`<div style="border:2px dashed #B3261E;background:#FFF4F2;color:#7A1C14;border-radius:8px;padding:8px 12px;margin-bottom:10px;font-size:13px;display:flex;gap:10px;align-items:center;flex-wrap:wrap;"><span><b>TESTO REŽIMAS.</b> El. laiškai keliaus į <b>${esc(t)}</b>, ne darbuotojams; registracija žurnale nekuriama, PDF žymimi „TESTAS“.</span><label style="margin-left:auto;font-weight:600;"><input type="checkbox" checked style="width:auto;" onchange="dsmTest(this.checked)"> Testo režimas</label></div>`
        :`<div style="display:flex;justify-content:flex-end;margin:-4px 0 6px;"><label class="muted" style="font-size:12px;"><input type="checkbox" style="width:auto;" onchange="dsmTest(this.checked)"> Testo režimas</label></div>`}
      <div style="border:1px solid ${dl1.bad?'#F1C1BC':'#D6E0FB'};background:${dl1.bad?'#FFF4F2':'#F5F8FF'};border-radius:8px;padding:9px 12px;margin-bottom:12px;font-size:13px;">
        ${restr?'<b>Restruktūrizavimo procesas.</b> Įspėjimai apie atleidimą dėl darbdavio bankroto (DK 62 str.) netaikomi – darbuotojams galite siųsti kitus pranešimus.':`<b>Įspėjimai apie atleidimą (DK 62 str.).</b> ${dl1.txt} Atleidimo data skaičiuojama automatiškai – 15-a darbo diena nuo įteikimo.`}</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:10px;">
        <span style="position:relative;display:inline-block;">
          <button class="btn btn-gold" onclick="dsmSendMenu(event)"><span class="ic ic-send"></span> Siųsti darbuotojams${EM.sel.size?' (pažymėtiems)':''} ▾</button>
          <div id="dsmSendMenu" class="hidden" style="position:absolute;z-index:60;top:100%;left:0;margin-top:4px;background:#fff;border:1px solid var(--bd);border-radius:8px;box-shadow:0 10px 28px rgba(11,30,63,.16);min-width:330px;padding:4px;">
            ${restr?'':`<a href="javascript:void(0)" onclick="dsmSendMenu();dsmNotify()" style="display:block;padding:9px 12px;border-radius:6px;color:inherit;text-decoration:none;" onmouseover="this.style.background='#F5F8FF'" onmouseout="this.style.background=''"><b>Įspėjimas apie atleidimą</b><div class="muted" style="font-size:12px;">DK 62 str. – standartinis, parengiamas automatiškai; nuoroda patvirtinti gavimą</div></a>`}
            <a href="javascript:void(0)" onclick="dsmSendMenu();dsmMsgNew()" style="display:block;padding:9px 12px;border-radius:6px;color:inherit;text-decoration:none;" onmouseover="this.style.background='#F5F8FF'" onmouseout="this.style.background=''"><b>Kitas pranešimas / papildoma informacija</b><div class="muted" style="font-size:12px;">Laisvas tekstas, priedai, DI pagalba – siunčiama ir jau įspėtiems</div></a>
          </div></span>
        <button class="btn btn-ghost" onclick="dsmPrint()" title="Atsispausdinti pažymėtų darbuotojų įspėjimus įteikimui pasirašytinai"><span class="ic ic-file"></span> Spausdinti</button>
        <button class="btn btn-ghost" onclick="dsmDeliver()" title="Įteikta pasirašytinai arba išsiųsta registruotu paštu"><span class="ic ic-check"></span> Pažymėti įteikimą</button>
        <button class="btn btn-ghost" onclick="dsmResend()" title="Pakartotinai išsiųsti el. paštu tiems, kurie dar nepatvirtino"><span class="ic ic-mail"></span> Priminti</button>
        <button class="btn btn-ghost" onclick="dsmAccounting()"><span class="ic ic-euro"></span> Siųsti buhalterijai</button>
        <span style="margin-left:auto;display:flex;gap:6px;">
          ${EM.notices.length?`<button class="btn btn-sm btn-ghost" onclick="dsmExport()" title="Visų darbuotojų įspėjimų išsiuntimo, atidarymo, patvirtinimo ir įteikimo duomenys"><span class="ic ic-down"></span> Įteikimo žiniaraštis (XLSX)</button>`:''}
          <button class="btn btn-sm btn-ghost" onclick="dsmPasteToggle()"><span class="ic ic-clipboard"></span> Įklijuoti sąrašą</button>
          <button class="btn btn-sm btn-ghost" onclick="dsmEdit('')">+ Pridėti</button></span>
      </div>
      ${EM.paste?pasteHtml():''}
      <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:6px;font-size:12.5px;" class="muted">
        <select class="select" style="max-width:220px;height:32px;" onchange="dsmF(this.value)">${opt('','Visi darbuotojai')}${opt('todo','Neįspėti')}${opt('wait','Laukia patvirtinimo / įteikimo')}${opt('done','Įteikta')}</select>
        <span>Iš viso ${EM.emps.length} · neįspėta ${notN} · laukia ${waitN} · įteikta ${ackN} · pažymėta <b id="dsmSelN">${EM.sel.size}</b></span>
        <button id="dsmDelSel" class="btn btn-sm btn-ghost" style="margin-left:auto;color:#B3261E;${EM.sel.size?'':'display:none;'}" onclick="dsmDelSel()" title="Pašalinti pažymėtus darbuotojus iš sąrašo">✕ Ištrinti pažymėtus</button></div>
      <div style="overflow:auto;"><table style="width:100%;border-collapse:collapse;font-size:13px;">
        <tr style="text-align:left;border-bottom:1px solid var(--bd);"><th style="width:28px;padding:6px 4px;"><input type="checkbox" style="width:auto;" onchange="dsmSelAll(this.checked)" ${list.length&&list.every(e=>EM.sel.has(e.id))?'checked':''}></th>
          <th>Darbuotojas</th><th>Sutartis</th><th>El. paštas</th><th>Būsena</th><th>Įteikta</th><th>Atleidimo data</th><th></th></tr>
        ${list.map(e => { const n = activeNotice(e.id); const s = stOf(e); const [sl, sc] = ST[s]||[s,'#64748B'];
          return `<tr class="dsmRow" style="border-bottom:1px solid #EDF0F3;cursor:pointer;" onclick="dsmCard('${e.id}')" title="Atidaryti darbuotojo kortelę">
            <td style="padding:6px 4px;" onclick="event.stopPropagation()"><input type="checkbox" style="width:auto;" ${EM.sel.has(e.id)?'checked':''} onchange="dsmSel('${e.id}',this.checked)"></td>
            <td><b>${esc(e.full_name||'—')}</b>${e.position?`<div class="muted" style="font-size:11.5px;">${esc(e.position)}</div>`:''}</td>
            <td style="white-space:nowrap;">${e.contract_no?esc(e.contract_no):'<span class="muted">—</span>'}${e.hire_date?`<div class="muted" style="font-size:11px;">nuo ${lt(e.hire_date)}</div>`:''}</td>
            <td>${e.email?esc(e.email):'<span style="color:#8A5A00;">— (spausdinti)</span>'}</td>
            <td>${tag(sl,sc)}${n&&n.status==='sent'&&n.opened_at?'<div class="muted" style="font-size:11px;">atidarė '+lt(n.opened_at)+'</div>':''}${n&&n.status==='failed'&&n.error?`<div style="font-size:11px;color:#B3261E;" title="${esc(n.error)}">${esc(String(n.error).slice(0,60))}</div>`:''}</td>
            <td style="white-space:nowrap;">${n&&n.delivered_on?lt(n.delivered_on)+'<div class="muted" style="font-size:11px;">'+esc(BASIS[n.delivered_basis]||'')+'</div>':'<span class="muted">—</span>'}${n&&n.acknowledged_at&&n.delivered_basis!=='ack'?'<div style="font-size:11px;color:#0B6E2E;">✓ patvirtino '+lt(n.acknowledged_at)+'</div>':''}</td>
            <td style="white-space:nowrap;">${n&&n.dismissal_date?`<a href="javascript:void(0)" onclick="event.stopPropagation();dsmDate('${n.id}')" title="Keisti (tik vėlesnė data)"><b>${lt(n.dismissal_date)}</b></a>${n.dismissal_date!==n.legal_dismissal_date&&n.legal_dismissal_date?'<div class="muted" style="font-size:11px;">įstat. '+lt(n.legal_dismissal_date)+'</div>':''}${!n.delivered_on?'<div class="muted" style="font-size:11px;">numatoma</div>':''}`:'<span class="muted">—</span>'}</td>
            <td style="white-space:nowrap;text-align:right;" onclick="event.stopPropagation()">${n?`<button class="btn btn-sm btn-ghost" title="Įspėjimas (PDF)" onclick="dsmOpen('${esc(n.signed_pdf_path||n.pdf_path)}')"><span class="ic ic-eye"></span></button>`:''}<button class="btn btn-sm btn-ghost" title="Keisti duomenis" onclick="dsmEdit('${e.id}')"><span class="ic ic-pencil"></span></button></td></tr>`; }).join('')
          || `<tr><td colspan="8" class="muted center" style="padding:22px;">${EM.emps.length?'Pagal filtrą darbuotojų nėra.':'Darbuotojų sąrašas tuščias. Spauskite „Įklijuoti sąrašą“ ir įklijuokite iš Excel (vardas, pavardė, pareigos, sutarties Nr., el. paštas, adresas).'}</td></tr>`}
      </table></div>
      ${historyHtml()}`;
  }
  function historyHtml(){
    if (!EM.batches.length && !EM.reports.length && !(EM.msgs||[]).length) return '';
    const regLink = (nr, path) => nr ? (path?`<a href="javascript:void(0)" onclick="dsmOpen('${esc(path)}')">${esc(nr)}</a>`:esc(nr)) : '<span class="muted">—</span>';
    return `<div class="sec-title" style="margin-top:20px;">Įspėjimų, pranešimų ir siuntimų istorija</div>
      <table style="width:100%;border-collapse:collapse;font-size:12.5px;">
      <tr style="text-align:left;border-bottom:1px solid var(--bd);"><th>Data</th><th>Veiksmas</th><th>Reg. Nr.</th><th>Dokumentai</th></tr>
      ${[].concat(EM.batches.map(b=>[b.created_at, `<tr style="border-bottom:1px solid #EDF0F3;"><td style="padding:5px 4px;white-space:nowrap;">${new Date(b.created_at).toLocaleString('lt-LT',{ timeZone:'Europe/Vilnius' })}${b.test_mode?' '+tag('testas','#B3261E'):''}</td>
        <td>Įspėjimai: el. paštu ${b.email_count}, spausdinti ${b.print_count}${b.planned_dismissal_date?' · atleidimas nuo '+lt(b.planned_dismissal_date):''}${b.signer_name?' · pasirašė '+esc(b.signer_name):''}</td>
        <td>${regLink(b.reg_number, b.register_path)}</td><td>${b.es_requested?'Užimtumo tarnybai: '+(b.es_path?`<a href="javascript:void(0)" onclick="dsmOpen('${esc(b.es_path)}')">${esc(b.es_reg_number||'PDF')}</a>`:'parengta'):'<span class="muted">—</span>'}</td></tr>`]),
      (EM.msgs||[]).map(m=>[m.created_at, `<tr style="border-bottom:1px solid #EDF0F3;"><td style="padding:5px 4px;white-space:nowrap;">${new Date(m.created_at).toLocaleString('lt-LT',{ timeZone:'Europe/Vilnius' })}${m.test_mode?' '+tag('testas','#B3261E'):''}</td>
        <td>Pranešimas: <a href="javascript:void(0)" onclick="dsmMsgView('${m.id}')"><b>${esc(m.subject)}</b></a> · el. paštu ${m.email_count}${m.email_failed?', <span style="color:#B3261E;">nepavyko '+m.email_failed+'</span>':''}${m.print_count?', spausdinti '+m.print_count:''}${(m.attachments||[]).length?' · priedų '+m.attachments.length:''}</td>
        <td>${regLink(m.reg_number, m.register_path)}</td><td>${m.print_path?`<a href="javascript:void(0)" onclick="dsmOpen('${esc(m.print_path)}')">spausdinti (PDF)</a>`:''}</td></tr>`]),
      EM.reports.map(r=>[r.created_at, `<tr style="border-bottom:1px solid #EDF0F3;"><td style="padding:5px 4px;white-space:nowrap;">${new Date(r.created_at).toLocaleString('lt-LT',{ timeZone:'Europe/Vilnius' })}${r.test_mode?' '+tag('testas','#B3261E'):''}</td>
        <td>Buhalterijai (${esc((r.sent_to||[]).join(', '))}) · ${r.rows} darb. · ${r.status==='sent'?'išsiųsta':r.status==='failed'?'<span style="color:#B3261E;">nepavyko</span>':esc(r.status||'')}</td>
        <td>${regLink(r.reg_number, r.pdf_path)}</td><td>${r.xlsx_path?`<a href="javascript:void(0)" onclick="dsmOpen('${esc(r.xlsx_path)}')">XLSX</a>`:''}</td></tr>`])).sort((x,y)=>String(y[0]).localeCompare(String(x[0]))).map(x=>x[1]).join('')}
      </table>`;
  }
  window.dsmF = v => { EM.f.st = v; render(); };
  window.dsmSel = (id,on) => { on ? EM.sel.add(id) : EM.sel.delete(id); const n = $('dsmSelN'); if (n) n.textContent = EM.sel.size; const b = $('dsmDelSel'); if (b) b.style.display = EM.sel.size ? '' : 'none'; };
  window.dsmSelAll = on => { filtered().forEach(e => on ? EM.sel.add(e.id) : EM.sel.delete(e.id)); render(); };
  window.dsmTest = async on => {
    if (!on && !confirm('Išjungus testo režimą įspėjimai bus siunčiami tikriems darbuotojams ir registruojami siunčiamų dokumentų žurnale. Tęsti?')) return render();
    const s = EM.settings||{};
    const r = await sb.from('claim_portal_settings').upsert({ case_id:CURRENT.id, test_mode:!!on, test_email: on ? (s.test_email || s.notify_email || (CURRENT_ADM||{}).email || null) : s.test_email, updated_by:CURRENT_UID, updated_at:new Date().toISOString() }, { onConflict:'case_id' }).select().maybeSingle();
    if (r.error) return msg('Nepavyko pakeisti režimo: '+esc(r.error.message)); EM.settings = r.data; render(); };

  // ---------- modalas ----------
  function modal(title, body, buttons, wide){
    let m = $('dsmModal'); if (!m){ m = document.createElement('div'); m.id = 'dsmModal'; m.className = 'modal-bg hidden'; document.body.appendChild(m); }
    m.innerHTML = `<div class="modal" style="max-width:${wide?880:640}px;width:96vw;max-height:92vh;overflow:auto;"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;"><h3 style="margin:0;">${esc(title)}</h3><button class="btn btn-sm btn-ghost" onclick="dsmClose()">✕</button></div>
      <div id="dsmMBody">${body}</div><div id="dsmMMsg"></div><div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px;flex-wrap:wrap;">${buttons||''}</div></div>`;
    m.classList.remove('hidden');
  }
  window.dsmClose = () => { const m = $('dsmModal'); if (m) m.classList.add('hidden'); };
  const mMsg = (h, kind) => { const e = $('dsmMMsg'); if (e) e.innerHTML = h ? `<div class="${kind===true?'success':kind==='muted'?'muted':'error'}" style="margin-top:10px;">${h}</div>` : ''; };

  // ---------- sąrašo įklijavimas ----------
  function pasteHtml(){
    return `<div style="background:#EFF4FB;border:1px solid #CCD9EE;border-radius:6px;padding:12px;margin-bottom:12px;">
      <div class="hint" style="margin-bottom:6px;">Įklijuokite iš Excel <b>su antraščių eilute</b> – stulpeliai atpažįstami automatiškai (Vardas, Pavardė arba Vardas pavardė, Pareigos, Darbo sutarties Nr., Priėmimo data, El. paštas, Adresas, Telefonas). Jei darbuotojas jau yra sąraše – papildomi tušti laukai.</div>
      <textarea id="dsmPaste" class="textarea" style="min-height:110px;font-family:monospace;font-size:12px;" placeholder="Vardas pavardė\tPareigos\tDarbo sutarties Nr.\tPriėmimo data\tEl. paštas\tAdresas" oninput="dsmPastePrev()"></textarea>
      <div id="dsmPastePrev" style="margin-top:8px;"></div></div>`;
  }
  window.dsmPasteToggle = () => { EM.paste = !EM.paste; render(); if (EM.paste) setTimeout(()=>{ const t = $('dsmPaste'); if (t) t.focus(); }, 50); };
  function parseDate(v){
    v = String(v||'').trim(); if (!v) return null; let m;
    if ((m = v.match(/^(\d{4})[-.\/](\d{1,2})[-.\/](\d{1,2})/))) return `${m[1]}-${m[2].padStart(2,'0')}-${m[3].padStart(2,'0')}`;
    if ((m = v.match(/^(\d{1,2})[-.\/](\d{1,2})[-.\/](\d{4})/))) return `${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`;
    if (/^\d{5}$/.test(v)){ const d = new Date(Date.UTC(1899,11,30) + (+v)*86400000); return d.toISOString().slice(0,10); }
    return null;
  }
  // Excel langelis su keliomis eilutėmis (Alt+Enter) kopijuojamas kabutėse: "gatvė⏎miestas" – tai vienas langelis, ne naujas įrašas
  function splitRecords(txt){
    txt = String(txt||'').replace(/\r\n?/g,'\n'); const first = txt.split('\n').find(l=>l.trim())||'';
    const D = first.includes('\t') ? '\t' : (first.includes(';') ? ';' : ',');
    const recs = []; let rec = [], cell = '', q = false, i = 0;
    const endCell = () => { rec.push(cell.replace(/\s*\n\s*/g, ', ').trim()); cell = ''; };
    while (i < txt.length){ const ch = txt[i];
      if (q){ if (ch === '"'){ if (txt[i+1] === '"'){ cell += '"'; i += 2; continue; } q = false; i++; continue; } cell += ch; i++; continue; }
      if (ch === '"' && !cell.trim()){ q = true; cell = ''; i++; continue; }
      if (ch === D){ endCell(); i++; continue; }
      if (ch === '\n'){ endCell(); recs.push(rec); rec = []; i++; continue; }
      cell += ch; i++; }
    endCell(); recs.push(rec);
    return recs.filter(r => r.some(c => c));
  }
  function parsePaste(txt){
    let recs = splitRecords(txt); if (!recs.length) return { rows:[], map:{} };
    const head = recs[0].map(norm);
    const find = re => head.findIndex(h => re.test(h));
    let map = { first:find(/^vardas$|^vardai$/), last:find(/^pavarde/), full:find(/vardas.*pavard|pavard.*vardas|darbuotoj|^vardas,? pavarde/), pos:find(/pareig/),
      contract:find(/sutart/), hire:find(/priem|priim|idarbin|pradej|pradzi|stazas nuo/), email:find(/past|mail/), addr:find(/adres/), phone:find(/tel/) };
    const hasHead = Object.values(map).some(i=>i>=0) && (map.full>=0 || map.first>=0 || map.last>=0);
    if (!hasHead) map = { full:0, pos:1, contract:2, hire:3, email:4, addr:5, phone:6, first:-1, last:-1 };
    if (map.full>=0 && (map.full===map.first || map.full===map.last)) { if (map.first>=0 && map.last>=0 && map.first!==map.last) map.full = -1; }
    // langelis be kabučių, perkeltas į kitą eilutę: dvi per trumpos eilutės sujungiamos į vieną įrašą
    const W = hasHead ? head.length : 0, body = recs.slice(hasHead?1:0), merged = [];
    body.forEach(r => { const prev = merged[merged.length-1];
      if (W >= 4 && prev && prev.length < W && r.length < W && prev.length + r.length - 1 === W){
        prev[prev.length-1] = [prev[prev.length-1], r[0]].filter(Boolean).join(', '); prev.push(...r.slice(1)); }
      else merged.push(r.slice()); });
    const rows = merged.map(c0 => { const c = c0.map(x=>String(x||'').trim()); const g = i => i>=0 ? (c[i]||'') : '';
      const name = (map.full>=0 ? g(map.full) : [g(map.first), g(map.last)].filter(Boolean).join(' ')).replace(/\s+/g,' ').trim();
      const em = (g(map.email).match(/[^\s<>;,]+@[^\s<>;,]+\.[^\s<>;,]+/)||[''])[0].toLowerCase();
      return { full_name:name, position:g(map.pos)||null, contract_no:g(map.contract)||null, hire_date:parseDate(g(map.hire)), email:em||null, address:g(map.addr)||null, phone:g(map.phone)||null }; })
      .filter(r => r.full_name && !/^(is viso|viso|iš viso)/i.test(r.full_name));
    return { rows, hasHead };
  }
  function matchEmp(r){ return EM.emps.find(e => (r.contract_no && e.contract_no && norm(e.contract_no)===norm(r.contract_no)) || norm(e.full_name)===norm(r.full_name)); }
  window.dsmPastePrev = () => {
    const { rows } = parsePaste($('dsmPaste').value); EM._paste = rows; const el = $('dsmPastePrev');
    if (!rows.length){ el.innerHTML = ''; return; }
    const nNew = rows.filter(r=>!matchEmp(r)).length, nEx = rows.length - nNew;
    el.innerHTML = `<div style="max-height:220px;overflow:auto;background:#fff;border:1px solid var(--bd);border-radius:6px;"><table style="width:100%;border-collapse:collapse;font-size:12px;">
      <tr style="text-align:left;"><th style="padding:4px;">Vardas pavardė</th><th>Pareigos</th><th>Sutarties Nr.</th><th>Priimtas</th><th>El. paštas</th><th>Adresas</th><th></th></tr>
      ${rows.slice(0,200).map(r=>`<tr style="border-top:1px solid #EDF0F3;"><td style="padding:4px;">${esc(r.full_name)}</td><td>${esc(r.position||'')}</td><td>${esc(r.contract_no||'')}</td><td>${esc(r.hire_date||'')}</td><td>${r.email?esc(r.email):'<span style="color:#8A5A00;">—</span>'}</td><td>${esc(r.address||'')}</td><td>${matchEmp(r)?tag('yra','#64748B'):tag('naujas','#0B6E2E')}</td></tr>`).join('')}</table></div>
      <div style="display:flex;gap:8px;align-items:center;margin-top:8px;"><button class="btn btn-sm" onclick="dsmPasteSave()"><span class="ic ic-check"></span> Importuoti ${rows.length}</button><span class="muted" style="font-size:12px;">Naujų: ${nNew} · papildomų esamų: ${nEx}</span></div>`;
  };
  window.dsmPasteSave = async () => {
    const rows = EM._paste||[]; if (!rows.length) return;
    let added = 0, upd = 0; const ins = [];
    for (const r of rows){
      const e = matchEmp(r);
      if (!e){ ins.push(Object.assign({ case_id:CURRENT.id, recipient_type:'employee' }, r)); continue; }
      const patch = {}; ['position','contract_no','hire_date','email','address','phone'].forEach(k=>{ if (!e[k] && r[k]) patch[k] = r[k]; });
      if (Object.keys(patch).length){ const u = await sb.from('insolvency_recipients').update(patch).eq('id',e.id); if (!u.error) upd++; }
    }
    if (ins.length){ const r = await sb.from('insolvency_recipients').insert(ins); if (r.error) return msg('Importo klaida: '+esc(r.error.message)); added = ins.length; }
    EM.paste = false; EM._paste = null; await dsmLoad(); msg(`Importuota: naujų ${added}, papildyta esamų ${upd}.`, true);
  };

  // ---------- darbuotojo kortelė ----------
  window.dsmEdit = id => {
    const e = EM.emps.find(x=>x.id===id) || {}; const n = id ? activeNotice(id) : null;
    const f = (k,l,t,ph) => `<div><label class="label">${l}</label><input class="input" id="dsmE_${k}" type="${t||'text'}" value="${esc(e[k]||'')}" placeholder="${esc(ph||'')}"></div>`;
    modal(id?'Darbuotojas':'Naujas darbuotojas', `<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
      ${f('full_name','Vardas, pavardė *')}${f('position','Pareigos')}${f('contract_no','Darbo sutarties Nr.')}${f('hire_date','Priėmimo į darbą data','date')}
      ${f('email','El. paštas','email','be el. pašto – įspėjimas spausdinamas')}${f('phone','Telefonas')}</div>
      <div style="margin-top:8px;"><label class="label">Adresas</label><input class="input" id="dsmE_address" value="${esc(e.address||'')}"></div>
      <label style="display:flex;gap:8px;align-items:center;margin-top:10px;font-size:13px;"><input type="checkbox" id="dsmE_keep" style="width:auto;" ${e.keep_employed?'checked':''}> Paliekamas dirbti bankroto procese (DK 62 str. 1 d.) – įspėjimas nesiunčiamas</label>
      ${n?`<div class="muted" style="margin-top:10px;font-size:12px;">Įspėjimas: ${esc((ST[n.status]||[n.status])[0])}${n.delivered_on?' · įteikta '+lt(n.delivered_on):''}${n.dismissal_date?' · atleidimas '+lt(n.dismissal_date):''}.
        ${n.status!=='acknowledged'&&n.status!=='delivered'?` <a href="javascript:void(0)" onclick="dsmCancel('${n.id}')" style="color:#B3261E;">Atšaukti įspėjimą</a>`:''}</div>`:''}`,
      `${id&&!n?`<button class="btn btn-danger" style="margin-right:auto;" onclick="dsmDel('${id}')">Pašalinti</button>`:''}<button class="btn btn-ghost" onclick="dsmClose()">Atšaukti</button><button class="btn" onclick="dsmSave('${id}')">Išsaugoti</button>`);
  };
  window.dsmSave = async id => {
    const g = k => ($('dsmE_'+k).value||'').trim();
    const row = { full_name:g('full_name'), position:g('position')||null, contract_no:g('contract_no')||null, hire_date:g('hire_date')||null, email:g('email').toLowerCase()||null, phone:g('phone')||null, address:g('address')||null, keep_employed:$('dsmE_keep').checked };
    if (!row.full_name) return mMsg('Įveskite vardą ir pavardę.');
    if (row.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(row.email)) return mMsg('Neteisingas el. pašto adresas.');
    const r = id ? await sb.from('insolvency_recipients').update(row).eq('id',id) : await sb.from('insolvency_recipients').insert(Object.assign({ case_id:CURRENT.id, recipient_type:'employee' }, row));
    if (r.error) return mMsg(esc(r.error.message)); dsmClose(); await dsmLoad();
  };
  window.dsmDel = async id => { if (!confirm('Pašalinti darbuotoją iš sąrašo?')) return; const r = await sb.from('insolvency_recipients').delete().eq('id',id); if (r.error) return mMsg(esc(r.error.message)); dsmClose(); EM.sel.delete(id); await dsmLoad(); };
  // Pažymėtų trynimas: darbuotojai su galiojančiu įspėjimu netrinami (įspėjimo istorija turi likti) – pirmiausia atšaukite įspėjimą
  window.dsmDelSel = async () => {
    const sel = EM.emps.filter(e => EM.sel.has(e.id)); if (!sel.length) return;
    const ok = sel.filter(e => !activeNotice(e.id)), keep = sel.filter(e => activeNotice(e.id));
    if (!ok.length) return msg('Pažymėtiems darbuotojams jau parengti įspėjimai – jų ištrinti negalima. Jei reikia, pirmiausia atšaukite įspėjimą darbuotojo kortelėje.');
    const list = ok.slice(0,8).map(e => '• '+e.full_name).join('\n') + (ok.length>8 ? '\n… ir dar '+(ok.length-8) : '');
    if (!confirm('Ištrinti '+ok.length+' darbuotoj'+(ok.length===1?'ą':'us')+' iš sąrašo?\n\n'+list+(keep.length?'\n\nNebus ištrinta ('+keep.length+'): jiems jau parengtas įspėjimas.':''))) return;
    const r = await sb.from('insolvency_recipients').delete().in('id', ok.map(e => e.id));
    if (r.error) return msg('Nepavyko ištrinti: '+esc(r.error.message));
    ok.forEach(e => EM.sel.delete(e.id)); await dsmLoad();
    msg('Ištrinta: '+ok.length+'.'+(keep.length?' Neištrinta '+keep.length+' – jiems jau parengtas įspėjimas (pirmiausia atšaukite įspėjimą darbuotojo kortelėje).':''), true);
  };
  // ---------- darbuotojo įspėjimo kortelė (eiga, susipažinimo įrodymas, dokumentai) ----------
  (function(){ const st = document.createElement('style'); st.textContent = '#dsmBody tr.dsmRow:hover{background:#F5F8FF}'; document.head.appendChild(st); })();
  const ltTs = iso => iso ? new Date(iso).toLocaleString('lt-LT', { timeZone:'Europe/Vilnius', year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', second:'2-digit' }) : '';
  function uaInfo(ua){ ua = String(ua||''); if (!ua) return '';
    const os = /iPhone/.test(ua)?'iPhone':/iPad/.test(ua)?'iPad':/Android/.test(ua)?'Android':/Windows/.test(ua)?'Windows':/Mac OS X|Macintosh/.test(ua)?'macOS':/Linux/.test(ua)?'Linux':'';
    const br = /Edg\//.test(ua)?'Edge':/SamsungBrowser/.test(ua)?'Samsung Internet':/OPR\//.test(ua)?'Opera':/Firefox\//.test(ua)?'Firefox':/CriOS|Chrome\//.test(ua)?'Chrome':/Safari\//.test(ua)?'Safari':'';
    return [br, os].filter(Boolean).join(', ') || 'nenustatyta'; }
  const EVL = { prepared:'Parengtas įspėjimas', sent:'Išsiųsta el. paštu', resent:'Priminimas išsiųstas el. paštu', opened:'Darbuotojas atidarė įspėjimą', acknowledged:'Darbuotojas patvirtino gavimą ir susipažinimą (pasirašė)',
    delivery:'Nustatyta įteikimo data', date_changed:'Pakeista atleidimo data', cancelled:'Įspėjimas atšauktas' };
  const evDetail = e => ({ sent:e.to?'adresu '+esc(e.to)+(e.test?' (testas)':''):'', resent:e.to?'adresu '+esc(e.to)+(e.test?' (testas)':''):'', opened:e.ip?'IP '+esc(e.ip):'', acknowledged:e.ip?'IP '+esc(e.ip):'',
    delivery:(e.on?'įteikta '+lt(e.on):'')+(e.basis?' · '+esc(BASIS[e.basis]||e.basis):''), date_changed:(e.to?'nauja data '+lt(e.to):'')+(e.note?' · '+esc(e.note):''), prepared:'' }[e.ev] || '');
  const docBase = n => String(n.pdf_path||'').replace(/\.pdf$/i,'');
  window.dsmCard = id => {
    const e = EM.emps.find(x=>x.id===id); if (!e) return;
    const all = EM.notices.filter(x=>x.recipient_id===id).sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at)));
    const n = all.find(x=>x.status!=='cancelled') || null, old = all.filter(x=>x!==n);
    const s = stOf(e), [sl, sc] = ST[s]||[s,'#64748B'];
    const kv = (k,v) => `<div style="display:flex;gap:10px;padding:3px 0;border-bottom:1px dashed #EDF0F3;"><div class="muted" style="min-width:150px;font-size:12px;">${k}</div><div style="font-size:13px;">${v||'<span class="muted">—</span>'}</div></div>`;
    const box = (bd,bg,h) => `<div style="border:1px solid ${bd};background:${bg};border-radius:8px;padding:10px 12px;margin-top:10px;">${h}</div>`;
    let h = `<div style="display:grid;grid-template-columns:1fr 1fr;gap:0 18px;">
      ${kv('Pareigos', esc(e.position||''))}${kv('Darbo sutartis', (e.contract_no?esc(e.contract_no):'')+(e.hire_date?' · nuo '+lt(e.hire_date):''))}
      ${kv('El. paštas', esc(e.email||''))}${kv('Telefonas', esc(e.phone||''))}</div>${kv('Adresas', esc(e.address||''))}`;
    if (!n){
      h += box('#E2E8F0','#F8FAFC', e.keep_employed ? '<b>Paliekamas dirbti</b> bankroto procese – įspėjimas nesiunčiamas.' : '<b>Neįspėtas.</b> Pažymėkite darbuotoją sąraše ir spauskite „Įspėti apie atleidimą“.');
    } else {
      h += box('#D6E0FB','#F5F8FF', `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px;"><b>Įspėjimas apie atleidimą</b>${tag(sl,sc)}</div>
        ${kv('Būdas', n.channel==='email'?'el. paštu (asmeninė nuoroda)':'spausdintas – įteikiamas pasirašytinai / paštu')}
        ${n.sent_at?kv('Išsiųsta', ltTs(n.sent_at)+(n.send_count>1?' · siųsta '+n.send_count+' k.':'')):''}
        ${n.opened_at?kv('Atidarė', ltTs(n.opened_at)):''}
        ${kv('Įteikta', n.delivered_on?'<b>'+lt(n.delivered_on)+'</b> · '+esc(BASIS[n.delivered_basis]||n.delivered_basis||''):'')}
        ${kv('Atleidimo data', n.dismissal_date?`<b>${lt(n.dismissal_date)}</b>${n.legal_dismissal_date&&n.legal_dismissal_date!==n.dismissal_date?' <span class="muted">(įstatyminė '+lt(n.legal_dismissal_date)+')</span>':''} · <a href="javascript:void(0)" onclick="dsmDate('${n.id}')">keisti (tik vėlesnė)</a>${n.dismissal_note?'<div class="muted" style="font-size:12px;">'+esc(n.dismissal_note)+'</div>':''}`:'')}
        ${n.status==='failed'&&n.error?kv('Klaida', '<span style="color:#B3261E;">'+esc(n.error)+'</span>'):''}`);
      if (n.acknowledged_at){
        h += box('#B9D8C3','#F1F8F3', `<div style="margin-bottom:6px;"><b style="color:#0B6E2E;">✓ Susipažinimo patvirtinimas</b></div>
          ${kv('Patvirtinta', '<b>'+ltTs(n.acknowledged_at)+'</b> (Lietuvos laikas)')}
          ${kv('Būdas', 'elektroniniu būdu – per asmeninę nuorodą darbuotojas pažymėjo „Įspėjimą gavau ir su juo susipažinau“ ir pasirašė ekrane; parašas įterptas į įspėjimo PDF')}
          ${kv('IP adresas', esc(n.ack_ip||''))}
          ${kv('Įrenginys', n.ack_ua?`<span title="${esc(n.ack_ua)}">${esc(uaInfo(n.ack_ua))}</span>`:'')}
          ${kv('Kopija darbuotojui', n.email?'pasirašyta kopija išsiųsta '+esc(n.email):'')}
          <div id="dsmCardSig" class="muted" style="margin-top:8px;font-size:12px;">Kraunama pasirašyta kopija…</div>`);
      }
      const ev = (n.events||[]).slice().sort((a,b)=>String(a.at).localeCompare(String(b.at)));
      if (ev.length) h += `<div class="sec-title" style="margin-top:14px;">Eiga</div><table style="width:100%;border-collapse:collapse;font-size:12.5px;">
        ${ev.map(x=>`<tr style="border-bottom:1px solid #EDF0F3;"><td style="padding:4px 6px 4px 0;white-space:nowrap;vertical-align:top;">${ltTs(x.at)}</td><td style="padding:4px 0;"><b>${esc(EVL[x.ev]||x.ev)}</b>${evDetail(x)?' <span class="muted">· '+evDetail(x)+'</span>':''}</td></tr>`).join('')}</table>`;
      const b = docBase(n), docs = [['Įspėjimas (originalas)', n.pdf_path]];
      if (n.acknowledged_at) docs.push(['Pasirašyta kopija (patvirtinta internetu)', b+'_gauta.pdf']);
      if (n.signed_pdf_path && !/_gauta\.pdf$/i.test(n.signed_pdf_path)) docs.push(['Pasirašyta kopija (įkelta)', n.signed_pdf_path]);
      const bt = EM.batches.find(x=>x.id===n.batch_id);
      h += `<div class="sec-title" style="margin-top:14px;">Dokumentai</div><div style="display:flex;gap:8px;flex-wrap:wrap;">
        ${docs.map(([l,pth])=>`<button class="btn btn-sm btn-ghost" onclick="dsmOpen('${esc(pth)}')"><span class="ic ic-file"></span> ${esc(l)}</button>`).join('')}
        ${bt&&bt.register_path?`<button class="btn btn-sm btn-ghost" onclick="dsmOpen('${esc(bt.register_path)}')"><span class="ic ic-file"></span> Siuntimo registras${bt.reg_number?' '+esc(bt.reg_number):''}</button>`:''}</div>`;
    }
    const myMsgs = (EM.msgRecs||[]).filter(r=>r.recipient_id===id).map(r=>({ r, m:(EM.msgs||[]).find(x=>x.id===r.message_id) })).filter(x=>x.m);
    if (myMsgs.length) h += `<div class="sec-title" style="margin-top:14px;">Kiti pranešimai</div><table style="width:100%;border-collapse:collapse;font-size:12.5px;">${myMsgs.map(({r,m})=>`<tr style="border-bottom:1px solid #EDF0F3;"><td style="padding:4px 6px 4px 0;white-space:nowrap;">${ltTs(r.sent_at||m.created_at)}</td><td><a href="javascript:void(0)" onclick="dsmMsgView('${m.id}')">${esc(m.subject)}</a></td><td style="text-align:right;">${MSGST[r.status]?tag(MSGST[r.status][0],MSGST[r.status][1]):esc(r.status)}</td></tr>`).join('')}</table>`;
    if (old.length) h += `<div class="sec-title" style="margin-top:14px;">Ankstesni (atšaukti) įspėjimai</div>${old.map(o=>`<div style="font-size:12.5px;padding:3px 0;">${ltTs(o.created_at)} · ${esc((ST[o.status]||[o.status])[0])}${o.status==='cancelled'?' (atšauktas)':''} · <a href="javascript:void(0)" onclick="dsmOpen('${esc(o.pdf_path)}')">PDF</a></div>`).join('')}`;
    const canRemind = n && n.channel==='email' && ['sent','failed'].includes(n.status);
    const canDeliver = n && !['acknowledged','cancelled'].includes(n.status);
    modal(e.full_name||'Darbuotojas', h,
      `${canRemind?`<button class="btn btn-ghost" onclick="dsmCardAct('${id}','resend')"><span class="ic ic-mail"></span> Priminti</button>`:''}
       ${canDeliver?`<button class="btn btn-ghost" onclick="dsmCardAct('${id}','deliver')"><span class="ic ic-check"></span> Pažymėti įteikimą</button>`:''}
       <button class="btn btn-ghost" onclick="dsmEdit('${id}')"><span class="ic ic-pencil"></span> Keisti duomenis</button><button class="btn" onclick="dsmClose()">Uždaryti</button>`, true);
    if (n && n.acknowledged_at) (async () => { const el = $('dsmCardSig'); const r = await sb.storage.from('insolvency-docs').createSignedUrl(docBase(n)+'_gauta.pdf', 900);
      if (!el) return; if (!r.data || !r.data.signedUrl){ el.innerHTML = 'Pasirašytos kopijos rasti nepavyko.'; return; }
      el.outerHTML = `<iframe src="${r.data.signedUrl}#view=FitH" style="width:100%;height:420px;border:1px solid var(--bd);border-radius:6px;margin-top:8px;background:#fff;"></iframe>`; })();
  };
  // veiksmas tik šiam darbuotojui (pažymėjimas grąžinamas)
  window.dsmCardAct = async (id, act) => { const keep = new Set(EM.sel); dsmClose(); EM.sel = new Set([id]);
    try { if (act==='resend') await dsmResend(); else dsmDeliver(); } finally { EM.sel = keep; if (act==='resend') render(); } };
  // įteikimo žiniaraštis
  window.dsmExport = () => {
    if (typeof XLSX === 'undefined') return msg('Excel biblioteka neįkelta.');
    const head = ['Nr.','Vardas, pavardė','Pareigos','Darbo sutarties Nr.','El. paštas','Būsena','Būdas','Išsiųsta','Kartų siųsta','Atidarė','Patvirtino (susipažino)','IP adresas','Įrenginys','Įteikta','Įteikimo pagrindas','Atleidimo data','Įstatyminė atleidimo data'];
    const aoa = [['Įspėjimų apie atleidimą įteikimo žiniaraštis – '+(CURRENT.debtor_name||'')+' ('+(CURRENT.case_short_code||'')+'), sudaryta '+ltTs(new Date().toISOString())], [], head];
    let i = 0;
    EM.emps.forEach(e => { const n = activeNotice(e.id); const s = stOf(e);
      aoa.push([++i, e.full_name||'', e.position||'', e.contract_no||'', e.email||'', (ST[s]||[s])[0], n?(n.channel==='email'?'el. paštu':'spausdintas'):'', n&&n.sent_at?ltTs(n.sent_at):'', n?(n.send_count||0):'',
        n&&n.opened_at?ltTs(n.opened_at):'', n&&n.acknowledged_at?ltTs(n.acknowledged_at):'', n?(n.ack_ip||''):'', n&&n.ack_ua?uaInfo(n.ack_ua):'',
        n&&n.delivered_on?lt(n.delivered_on):'', n?(BASIS[n.delivered_basis]||n.delivered_basis||''):'', n&&n.dismissal_date?lt(n.dismissal_date):'', n&&n.legal_dismissal_date?lt(n.legal_dismissal_date):'']); });
    const ws = XLSX.utils.aoa_to_sheet(aoa); ws['!cols'] = [5,26,20,14,26,18,12,19,8,19,19,15,18,11,22,12,12].map(w=>({ wch:w }));
    ws['!autofilter'] = { ref:'A3:Q'+(aoa.length) };
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Įteikimas');
    XLSX.writeFile(wb, 'Ispejimu_iteikimas_'+(CURRENT.case_short_code||'byla')+'_'+today()+'.xlsx');
  };
  // =====================================================================
  // KITAS PRANEŠIMAS DARBUOTOJAMS – laisvas tekstas, priedai, DI pagalba
  // =====================================================================
  const MSGST = { sent:['išsiųsta','#0B6E2E'], failed:['nepavyko','#B3261E'], pending:['laukia','#7C5A00'], print:['spausdinti','#7C5A00'], test_skipped:['testas – nesiųsta','#64748B'] };
  window.dsmSendMenu = ev => { const m = $('dsmSendMenu'); if (!m) return; const open = m.classList.contains('hidden'); m.classList.toggle('hidden', !open);
    if (ev) ev.stopPropagation(); if (open) setTimeout(() => document.addEventListener('click', function h(){ m.classList.add('hidden'); document.removeEventListener('click', h); }), 0); };
  const msgPool = () => (EM.sel.size ? EM.emps.filter(e=>EM.sel.has(e.id)) : EM.emps.slice());
  const fmtSize = n => n > 1048576 ? (n/1048576).toFixed(1)+' MB' : Math.max(1,Math.round(n/1024))+' KB';
  window.dsmMsgNew = (tpl) => {
    if (!EM.emps.length) return msg('Pirmiausia įkelkite darbuotojų sąrašą („Įklijuoti sąrašą“).');
    const pool = msgPool(); const em = pool.filter(e=>e.email), pr = pool.filter(e=>!e.email); const t = testTo();
    EM._mf = []; EM._mPrev = tpl || null;
    modal('Pranešimas darbuotojams', `
      ${t?`<div style="border:2px dashed #B3261E;background:#FFF4F2;color:#7A1C14;border-radius:6px;padding:8px 12px;font-size:13px;margin-bottom:8px;"><b>TESTO REŽIMAS.</b> Laiškai keliaus į ${esc(t)} (išsiunčiami tik pirmi 3, kiti pažymimi kaip testiniai). Registracija žurnale nebus kuriama.</div>`:''}
      <div style="border:1px solid var(--bd);border-radius:8px;padding:9px 12px;font-size:13px;margin-bottom:10px;">
        <b>Gavėjai</b>${EM.sel.size?' (pažymėti)':' (visi sąrašo darbuotojai)'}: <b>${pool.length}</b> · el. paštu <b>${em.length}</b>${pr.length?` · be el. pašto <b>${pr.length}</b> – parengsime PDF spausdinti`:''}
        <div class="muted" style="font-size:12px;margin-top:2px;">Siunčiama ir tiems, kuriems įspėjimas jau išsiųstas. Kiekvienam laiškas – su jo vardu ir pavarde; atsakymai – ${esc(((EM.settings||{}).reply_to)||(CURRENT_ADM||{}).email||'')}.</div></div>
      <div style="border:1px solid #DCCFF5;background:#F8F5FF;border-radius:8px;padding:10px 12px;margin-bottom:10px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;"><b style="color:#4B2E83;">✨ DI pagalbininkas</b><span class="muted" style="font-size:11.5px;">Perskaito pridėtus PDF ir paveikslėlius; tekstą visada patikrinkite prieš siųsdami</span></div>
        <textarea class="input" id="dsmAiI" rows="3" style="margin-top:6px;" placeholder="Pvz.: Parenk pranešimą darbuotojams apie Valstybinės darbo inspekcijos organizuojamą konsultacinį pasitarimą. Pridedu inspekcijos raštą – iš jo paimk datą, laiką ir prisijungimo nuorodą. Paprašyk dalyvauti."></textarea>
        <div style="display:flex;gap:8px;align-items:center;margin-top:6px;flex-wrap:wrap;"><button class="btn btn-sm" id="dsmAiGo" onclick="dsmAiGo()" style="background:#4B2E83;border-color:#4B2E83;">Parengti tekstą</button><span id="dsmAiS" class="muted" style="font-size:12px;"></span></div></div>
      <div><label class="label">Laiško tema</label><input class="input" id="dsmMS" maxlength="200" value="${esc(tpl?tpl.subject:'')}" placeholder="pvz. Kvietimas į konsultacinį pasitarimą su Valstybine darbo inspekcija"></div>
      <div style="margin-top:8px;"><label class="label">Pranešimo tekstas</label>
        <textarea class="input" id="dsmMB" rows="11" style="font-family:inherit;line-height:1.5;" placeholder="Įrašykite pranešimo tekstą. Pasisveikinimas, kontaktai ir parašas pridedami automatiškai.">${esc(tpl?tpl.body:'')}</textarea>
        <div class="hint">Laiške automatiškai: adresato vardas ir pavardė, „Laba diena,“, kontaktai, „Pagarbiai, Nemokumo administratorius…“. Nuorodos (https://…) laiške bus paspaudžiamos.</div></div>
      <div style="margin-top:8px;"><label class="label">Priedai (neprivaloma)</label>
        <input type="file" class="input" id="dsmMF" multiple accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png,.txt" onchange="dsmMfAdd(this)">
        <div id="dsmMFL" style="font-size:12.5px;margin-top:4px;"></div>
        <div class="hint">Iki 10 failų, iš viso iki 20 MB. Prisegami prie kiekvieno laiško; DI pagalbininkas skaito PDF ir paveikslėlius.</div></div>
      <div style="margin-top:8px;"><a href="javascript:void(0)" onclick="dsmMsgPrev()">Peržiūrėti laišką</a>${pr.length?' · <a href="javascript:void(0)" onclick="dsmMsgPdfPrev()">Peržiūrėti spausdinamą PDF</a>':''}</div>
      <div id="dsmMPv"></div>`,
      `<button class="btn btn-ghost" onclick="dsmClose()">Atšaukti</button><button class="btn btn-gold" id="dsmMGo" onclick="dsmMsgSend()"><span class="ic ic-send"></span> Siųsti ${pool.length} darbuotoj${pool.length===1?'ui':'ams'}</button>`, true);
    dsmMfList();
  };
  window.dsmMfAdd = inp => { const add = [...(inp.files||[])]; inp.value = '';
    for (const f of add){ if (EM._mf.length >= 10) break; if (!EM._mf.some(x=>x.name===f.name && x.size===f.size)) EM._mf.push(f); } dsmMfList(); };
  window.dsmMfDel = i => { EM._mf.splice(i,1); dsmMfList(); };
  function dsmMfList(){ const el = $('dsmMFL'); if (!el) return; const tot = EM._mf.reduce((a,f)=>a+f.size,0);
    el.innerHTML = EM._mf.map((f,i)=>`<div>📎 ${esc(f.name)} <span class="muted">(${fmtSize(f.size)})</span> <a href="javascript:void(0)" onclick="dsmMfDel(${i})" style="color:#B3261E;">✕</a></div>`).join('') + (tot > 20*1048576 ? '<div style="color:#B3261E;">Per dideli priedai – iš viso daugiau nei 20 MB.</div>' : ''); }
  const toB64 = f => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]||''); r.onerror = no; r.readAsDataURL(f); });
  window.dsmAiGo = async () => {
    const ins = ($('dsmAiI').value||'').trim(); const st = $('dsmAiS'); const b = $('dsmAiGo');
    if (ins.length < 5) { st.innerHTML = '<span style="color:#B3261E;">Parašykite, kokio pranešimo reikia.</span>'; return; }
    b.disabled = true; st.innerHTML = '<span class="ic ic-clock"></span> DI rengia tekstą… (iki minutės)';
    try{
      const files = [];
      for (const f of EM._mf){ const type = f.type || (/\.pdf$/i.test(f.name)?'application/pdf':''); if (!/^(application\/pdf|image\/(png|jpeg|gif|webp))$/.test(type) || f.size > 5*1048576) continue; files.push({ name:f.name, type, data: await toB64(f) }); }
      const r = await call({ action:'draft', case_id:CURRENT.id, instruction:ins, subject:$('dsmMS').value, body:$('dsmMB').value, files });
      if (!r.ok){ st.innerHTML = '<span style="color:#B3261E;">'+esc({ ai_not_configured:'DI paslauga nesukonfigūruota.', ai_failed:'DI paslauga šiuo metu nepasiekiama – bandykite dar kartą.', ai_bad_output:'DI atsakymas netinkamas – bandykite dar kartą arba patikslinkite nurodymą.', no_permission:'Neturite teisės rengti dokumentų šioje byloje.' }[r.error_code] || ('Nepavyko: '+(r.error_code||'klaida')))+'</span>'; return; }
      if (r.subject) $('dsmMS').value = r.subject; $('dsmMB').value = r.body;
      const ph = /\[ĮRAŠYKITE/i.test(r.body);
      st.innerHTML = (r.missing&&r.missing.length) || ph ? `<span style="color:#8A5A00;"><b>Tekstas parengtas, bet trūksta:</b> ${esc((r.missing||[]).join('; ')||'pažymėtos vietos [ĮRAŠYKITE…]')}. Papildykite prieš siųsdami.</span>` : '<span style="color:#0B6E2E;">✓ Tekstas parengtas – peržiūrėkite ir, jei reikia, pataisykite.</span>';
    }catch(err){ st.innerHTML = '<span style="color:#B3261E;">'+esc(err.message||String(err))+'</span>'; }
    finally{ b.disabled = false; }
  };
  const linkHtml = t => esc(t).replace(/(https?:\/\/[^\s<]+[^\s<.,;:!?)\]])/g, '<a href="$1" target="_blank" rel="noopener">$1</a>');
  window.dsmMsgPrev = () => { const pool = msgPool(); const e = pool.find(x=>x.email) || pool[0] || {}; const a = CURRENT_ADM||{}; const st = EM.settings||{};
    const body = ($('dsmMB').value||'').trim().split(/\n\s*\n/).filter(Boolean).map(p=>`<p style="margin:0 0 10px;">${linkHtml(p.trim()).replace(/\n/g,'<br>')}</p>`).join('');
    $('dsmMPv').innerHTML = `<div style="margin-top:10px;border:1px solid var(--bd);border-radius:8px;overflow:hidden;font-size:13.5px;line-height:1.55;">
      <div style="background:#0B1E3F;border-bottom:3px solid #C9A961;color:#fff;padding:10px 14px;"><b>${PX().adj} ${esc(CURRENT.debtor_name)}</b><div style="font-size:12px;color:#D9DEE7;">Nemokumo administratorius ${esc(a.name||'')}</div></div>
      <div style="padding:12px 14px;"><div class="muted" style="font-size:12px;margin-bottom:6px;">Tema: <b>${esc($('dsmMS').value||'—')}</b></div>
      <div style="border-left:3px solid #C9A961;background:#FBF8F1;padding:6px 10px;margin-bottom:10px;"><span class="muted" style="font-size:11px;">Adresatas</span><br><b>${esc(e.full_name||'Vardas Pavardė')}</b></div>
      <p style="margin:0 0 10px;">Laba diena,</p>${body||'<p class="muted">(tekstas tuščias)</p>'}
      ${EM._mf.length?`<p style="margin:0 0 10px;color:#425A70;">Pridedama: ${EM._mf.map(f=>esc(f.name)).join(', ')}.</p>`:''}
      <p style="margin:0 0 10px;color:#425A70;">Kilus klausimams, rašykite el. paštu <b>${esc(st.reply_to||a.email||'')}</b>${a.phone?' arba skambinkite tel. '+esc(a.phone):''}.</p>
      <p style="margin:0;">Pagarbiai<br>Nemokumo administratorius<br>${esc(a.name||'')}</p></div></div>`; };
  async function buildMsgLetter(e, o){
    const K = await pdfKit();
    K.header(o.regNumber, o.date, o.test);
    if (e){ K.line(e.full_name, { bold:true, gap:0 }); if (e.position) K.line(e.position, { size:9.5, gap:0 }); if (e.address) K.line(e.address, { size:9.5, color:K.muted, gap:0 }); }
    else K.line('Darbuotojams (pagal pridedamą gavėjų sąrašą)', { bold:true, gap:0 });
    K.y -= 10; K.line(o.subject, { bold:true, size:12, center:true, gap:10 });
    K.paras(o.body, { size:10.5, gap:6 });
    if (o.attNames && o.attNames.length) K.line('PRIDEDAMA: '+o.attNames.join('; ')+'.', { size:9.5, gap:4 });
    const st = EM.settings||{}, a = CURRENT_ADM||{};
    K.line('Kilus klausimams, rašykite el. paštu '+(st.reply_to||a.email||'')+(a.phone?' arba skambinkite tel. '+a.phone:'')+'.', { size:9.5, color:K.muted, gap:4 });
    await K.signature(o.signer, o.signerRole);
    if (o.test) K.watermark();
    return await K.doc.save();
  }
  const sigOpts = () => { const s = defaultSigner(); const a = CURRENT_ADM||{}; return { signer:s, signerRole:(s.name && a.name && norm(s.name)!==norm(a.name)) ? 'nemokumo administratoriaus įgaliotas asmuo' : '' }; };
  window.dsmMsgPdfPrev = async () => { const pool = msgPool(); const e = pool.find(x=>!x.email) || pool[0];
    try{ const bytes = await buildMsgLetter(e, Object.assign({ date:today(), test:true, subject:$('dsmMS').value||'(tema)', body:$('dsmMB').value||'', attNames:EM._mf.map(f=>f.name) }, sigOpts()));
      window.open(URL.createObjectURL(new Blob([bytes],{ type:'application/pdf' })),'_blank'); }catch(err){ mMsg(esc(err.message||String(err))); } };

  window.dsmMsgSend = async () => {
    const subject = ($('dsmMS').value||'').trim(), body = ($('dsmMB').value||'').trim();
    if (subject.length < 3) return mMsg('Įrašykite laiško temą.');
    if (body.length < 10) return mMsg('Įrašykite pranešimo tekstą.');
    if (/\[ĮRAŠYKITE/i.test(body+subject)) return mMsg('Tekste liko nepapildytų vietų [ĮRAŠYKITE…] – papildykite arba ištrinkite jas.');
    const tot = EM._mf.reduce((a,f)=>a+f.size,0); if (tot > 20*1048576) return mMsg('Priedai per dideli (daugiau nei 20 MB).');
    const pool = msgPool(); const em = pool.filter(e=>e.email), pr = pool.filter(e=>!e.email); const test = testMode();
    if (!pool.length) return mMsg('Nėra gavėjų.');
    if (!test && !CURRENT.project_code) return mMsg('Bylos kortelėje neužpildytas registracijos trumpinys – be jo pranešimo negalima užregistruoti. Niekas neišsiųsta.');
    if (!confirm(`${test?'[TESTAS] ':''}Siųsti pranešimą „${subject}“?\n\nEl. paštu: ${em.length}${pr.length?'\nSpausdinti (be el. pašto): '+pr.length:''}${EM._mf.length?'\nPriedų: '+EM._mf.length:''}\n\n${test?'Testo režimas – laiškai keliaus į testo el. paštą.':'Laiškai bus išsiųsti darbuotojams ir pranešimas užregistruotas siunčiamų dokumentų žurnale.'}`)) return;
    const go = $('dsmMGo'); go.disabled = true; const prog = h => mMsg('<span class="ic ic-clock"></span> '+h,'muted');
    let m = null, regNumber = null; const nd = today(); const so = sigOpts();
    try{
      if (!test){ prog('Rezervuojamas registracijos numeris…');
        const nr = await sb.rpc('generate_insolvency_reg_number',{ p_case_id:CURRENT.id, p_doc_type:'sent' });
        if (nr.error || !nr.data || !nr.data.ok) throw new Error('nepavyko gauti registracijos numerio ('+((nr.error&&nr.error.message)||(nr.data&&nr.data.error_code)||'klaida')+'). Niekas neišsiųsta');
        regNumber = nr.data.reg_number; }
      const ins = await sb.from('insolvency_employee_messages').insert({ case_id:CURRENT.id, subject, body, ai_instruction:(($('dsmAiI')||{}).value||'').trim()||null, test_mode:test, reg_number:regNumber, recipient_count:pool.length, status:'sending', created_by:CURRENT_UID }).select().single();
      if (ins.error) throw new Error(ins.error.message); m = ins.data;
      // priedai
      const atts = []; const attFiles = [];
      for (let i = 0; i < EM._mf.length; i++){ const f = EM._mf[i]; prog(`Įkeliami priedai… ${i+1}/${EM._mf.length}`);
        const path = `${CURRENT.case_short_code}/employee-messages/${m.id}/${String(i+1).padStart(2,'0')}_${safe(f.name.replace(/\.[^.]+$/,''))}${(f.name.match(/\.[A-Za-z0-9]+$/)||[''])[0].toLowerCase()}`;
        const up = await sb.storage.from('insolvency-docs').upload(path, f, { contentType:f.type||'application/octet-stream', upsert:true });
        if (up.error) throw new Error('Priedo „'+f.name+'“ įkėlimas: '+up.error.message);
        atts.push({ name:f.name, path, size:f.size, type:f.type||'' }); attFiles.push(f); }
      if (atts.length){ const u = await sb.from('insolvency_employee_messages').update({ attachments:atts }).eq('id',m.id); if (u.error) throw new Error(u.error.message); }
      // gavėjai
      prog('Ruošiamas gavėjų sąrašas…');
      const rows = pool.map(e=>({ message_id:m.id, case_id:CURRENT.id, recipient_id:e.id, full_name:e.full_name||'—', position:e.position||null, email:e.email||null, address:e.address||null, channel:e.email?'email':'print', status:e.email?'pending':'print' }));
      const recs = [];
      for (let i = 0; i < rows.length; i += 200){ const r = await sb.from('insolvency_employee_message_recipients').insert(rows.slice(i,i+200)).select('id,channel,full_name'); if (r.error) throw new Error(r.error.message); recs.push(...r.data); }
      // el. paštas
      const er = recs.filter(x=>x.channel==='email'); let eOk = 0, eFail = 0, tSkip = 0; const why = new Set();
      for (let i = 0; i < er.length; i += 20){ prog(`Siunčiami el. laiškai… ${Math.min(i+20,er.length)}/${er.length}`);
        const r = await call({ action:'message', message_id:m.id, recipient_ids:er.slice(i,i+20).map(x=>x.id) });
        if (!r.ok){ eFail += Math.min(20, er.length-i); why.add(r.error_code||'klaida'); continue; }
        (r.results||[]).forEach(x => { if (x.ok && x.test_skipped) tSkip++; else if (x.ok) eOk++; else { eFail++; why.add(x.error_code+(x.detail?': '+x.detail:'')); } }); }
      // spausdinimui
      let printPath = null;
      if (pr.length){ prog('Ruošiamas spausdinimo PDF…'); const list = [];
        for (const e of pr) list.push(await buildMsgLetter(e, Object.assign({ regNumber, date:nd, test, subject, body, attNames:atts.map(a=>a.name) }, so)));
        const blob = await mergePdfs(list); printPath = `${CURRENT.case_short_code}/employee-messages/${m.id}/Spausdinti_${pr.length}.pdf`;
        await sb.storage.from('insolvency-docs').upload(printPath, blob, { contentType:'application/pdf', upsert:true });
        dl(blob, `Pranesimas_darbuotojams_spausdinti_${pr.length}${test?'_TESTAS':''}_${nd}.pdf`); }
      // registracija – vienas įrašas (pranešimas + gavėjų sąrašas + PDF priedai)
      let regId = null, registerPath = null;
      if (!test){ prog('Registruojama siunčiamų dokumentų žurnale…');
        const letter = await buildMsgLetter(null, Object.assign({ regNumber, date:nd, test:false, subject, body, attNames:atts.map(a=>a.name) }, so));
        const listBytes = await recipientsPdf(pool.map(e=>({ name:e.full_name, ch:e.email?'el. paštu':'spausdinta įteikti', to:e.email||e.address||'' })));
        const files = [ new File([letter],'Pranesimas.pdf',{ type:'application/pdf' }) ].concat(attFiles.filter(f=>/pdf$/i.test(f.type)||/\.pdf$/i.test(f.name))).concat([ new File([listBytes],'Gaveju_sarasas.pdf',{ type:'application/pdf' }) ]);
        const { blob, pageCount } = await buildRegisteredPdf(files, { regNumber, dateStr:nd, dateLabel:'Išsiųsta', admName:(CURRENT_ADM||{}).name, caseName:CURRENT.debtor_name, title:'Pranešimas darbuotojams' });
        registerPath = `${CURRENT.case_short_code}/registered/${regNumber.replace(/[^A-Za-z0-9._-]+/g,'_')}_${Date.now()}.pdf`;
        const up = await sb.storage.from('insolvency-docs').upload(registerPath, blob, { upsert:false, contentType:'application/pdf' }); if (up.error) throw new Error('Registracijos PDF: '+up.error.message);
        const reg = await sb.rpc('register_insolvency_document',{ p:{ case_id:CURRENT.id, registration_number:regNumber, doc_type:'sent', registration_date:nd,
          document_title:'Pranešimas darbuotojams: '+subject, counterparty_name:'Darbuotojai ('+pool.length+')',
          notes:`El. paštu: ${eOk}${eFail?' (nepavyko '+eFail+')':''}; spausdinti: ${pr.length}.${atts.length?' Priedai: '+atts.map(a=>a.name).join(', ')+'.':''} Gavėjų sąrašas – dokumento gale.`,
          storage_path:registerPath, file_size:blob.size, page_count:pageCount, original_files_metadata:files.map(f=>({ name:f.name, size:f.size })), source_type:'library', category:'employees' } });
        if (reg.error || !reg.data || !reg.data.ok) throw new Error('Registracija: '+((reg.error&&reg.error.message)||(reg.data&&reg.data.error_code)||'klaida'));
        regId = reg.data.id; }
      await sb.from('insolvency_employee_messages').update({ email_count:eOk, email_failed:eFail, print_count:pr.length, print_path:printPath, reg_id:regId, register_path:registerPath, status: eFail ? (eOk ? 'partial' : 'failed') : 'sent', sent_at:new Date().toISOString() }).eq('id',m.id);
      try{ if (typeof logEvent==='function') await logEvent('employee_message',{ message:m.id, email:eOk, failed:eFail, print:pr.length, reg:regNumber, test }); }catch(_){}
      dsmClose(); EM.sel.clear(); await dsmLoad();
      msg(`Pranešimas „${esc(subject)}“ ${test?'(TESTAS) ':''}išsiųstas: el. paštu ${eOk}${tSkip?` (testo režimas: dar ${tSkip} nesiųsti)`:''}${eFail?`, nepavyko ${eFail} (${esc([...why].join('; ').slice(0,200))})`:''}${pr.length?`; spausdinti ${pr.length} – PDF atsisiųstas`:''}${regNumber?`; užregistruota Nr. ${esc(regNumber)}`:''}.`, !eFail);
    }catch(err){
      go.disabled = false; mMsg('Klaida: '+esc(err.message||String(err)));
      if (m) await sb.from('insolvency_employee_messages').update({ status:'failed' }).eq('id',m.id);
      await dsmLoad();
    }
  };
  window.dsmMsgView = id => {
    const m = (EM.msgs||[]).find(x=>x.id===id); if (!m) return; const rs = (EM.msgRecs||[]).filter(r=>r.message_id===id).sort((a,b)=>String(a.full_name).localeCompare(String(b.full_name),'lt'));
    const failed = rs.filter(r=>r.status==='failed'||r.status==='pending');
    const cnt = k => rs.filter(r=>r.status===k).length;
    modal('Pranešimas darbuotojams', `
      <div class="muted" style="font-size:12px;">${ltTs(m.created_at)}${m.test_mode?' · '+tag('testas','#B3261E'):''}${m.reg_number?' · Reg. Nr. '+esc(m.reg_number):''}</div>
      <div style="font-size:15px;font-weight:700;margin:4px 0 8px;">${esc(m.subject)}</div>
      <div style="border:1px solid var(--bd);border-radius:8px;padding:10px 12px;font-size:13px;line-height:1.55;white-space:pre-wrap;max-height:260px;overflow:auto;">${linkHtml(m.body)}</div>
      ${(m.attachments||[]).length?`<div style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap;">${m.attachments.map(a=>`<button class="btn btn-sm btn-ghost" onclick="dsmOpen('${esc(a.path)}')">📎 ${esc(a.name)}</button>`).join('')}</div>`:''}
      <div class="sec-title" style="margin-top:12px;">Gavėjai (${rs.length}) – išsiųsta ${cnt('sent')}${cnt('failed')?', nepavyko '+cnt('failed'):''}${cnt('print')?', spausdinti '+cnt('print'):''}${cnt('test_skipped')?', testas – nesiųsta '+cnt('test_skipped'):''}</div>
      <div style="max-height:300px;overflow:auto;"><table style="width:100%;border-collapse:collapse;font-size:12.5px;">
      ${rs.map(r=>`<tr style="border-bottom:1px solid #EDF0F3;"><td style="padding:4px 6px 4px 0;">${esc(r.full_name)}</td><td class="muted">${esc(r.email||'—')}</td><td style="white-space:nowrap;">${r.sent_at?ltTs(r.sent_at):''}</td><td style="text-align:right;">${MSGST[r.status]?tag(MSGST[r.status][0],MSGST[r.status][1]):esc(r.status)}${r.error?`<div style="font-size:11px;color:#B3261E;" title="${esc(r.error)}">${esc(String(r.error).slice(0,50))}</div>`:''}</td></tr>`).join('')}</table></div>`,
      `${failed.filter(r=>r.email).length?`<button class="btn btn-ghost" onclick="dsmMsgRetry('${id}')"><span class="ic ic-mail"></span> Siųsti dar kartą nepavykusiems (${failed.filter(r=>r.email).length})</button>`:''}
       ${m.register_path?`<button class="btn btn-ghost" onclick="dsmOpen('${esc(m.register_path)}')"><span class="ic ic-file"></span> Užregistruotas dokumentas</button>`:''}
       <button class="btn btn-ghost" onclick="dsmMsgCopy('${id}')" title="Naujas pranešimas su tuo pačiu tekstu (pvz. kitiems darbuotojams)">Naudoti kaip šabloną</button>
       <button class="btn" onclick="dsmClose()">Uždaryti</button>`, true);
  };
  window.dsmMsgRetry = async id => { const rs = (EM.msgRecs||[]).filter(r=>r.message_id===id && (r.status==='failed'||r.status==='pending') && r.email);
    if (!rs.length || !confirm('Pakartotinai siųsti '+rs.length+' darbuotojams, kuriems laiško išsiųsti nepavyko?')) return;
    mMsg('<span class="ic ic-clock"></span> Siunčiama…','muted'); let ok = 0, bad = 0;
    for (let i = 0; i < rs.length; i += 20){ const r = await call({ action:'message', message_id:id, recipient_ids:rs.slice(i,i+20).map(x=>x.id) }); (r.results||[]).forEach(x=>x.ok?ok++:bad++); if (!r.ok) bad += Math.min(20, rs.length-i); }
    const m = (EM.msgs||[]).find(x=>x.id===id);
    if (m) await sb.from('insolvency_employee_messages').update({ email_count:(m.email_count||0)+ok, email_failed:Math.max(0,(m.email_failed||0)-ok), status: bad ? 'partial' : 'sent' }).eq('id',id);
    await dsmLoad(); dsmMsgView(id); mMsg(`Išsiųsta ${ok}${bad?', nepavyko '+bad:''}.`, !bad); };
  window.dsmMsgCopy = id => { const m = (EM.msgs||[]).find(x=>x.id===id); dsmClose(); if (m) dsmMsgNew({ subject:m.subject, body:m.body }); };

  window.dsmCancel = async nid => {
    if (!confirm('Atšaukti šį įspėjimą? Jis liks istorijoje kaip atšauktas, o darbuotoją bus galima įspėti iš naujo.')) return;
    const n = EM.notices.find(x=>x.id===nid);
    const r = await sb.from('insolvency_dismissal_notices').update({ status:'cancelled', token_hash:null, updated_at:new Date().toISOString(), events:[...((n&&n.events)||[]), { at:new Date().toISOString(), ev:'cancelled', by:CURRENT_UID }] }).eq('id',nid);
    if (r.error) return mMsg(esc(r.error.message)); dsmClose(); await dsmLoad(); msg('Įspėjimas atšauktas.', true); };

  // ---------- pasirašantysis ir parašo vaizdas ----------
  function signers(){
    const a = CURRENT_ADM||{}; const out = [];
    EM.persons.forEach(p => out.push({ key:'p:'+p.id, name:p.full_name, sig:p.signature_path||null, person:p.id }));
    if (a.authorized_person && !out.some(x=>norm(x.name)===norm(a.authorized_person))) out.push({ key:'a:auth', name:a.authorized_person, sig:a.signature_path||null });
    if (a.name && !/\b(UAB|MB|AB|VšĮ|IĮ)\b|„|"/i.test(a.name) && !out.some(x=>norm(x.name)===norm(a.name))) out.push({ key:'a:name', name:a.name, sig:a.signature_path||null });
    return out;
  }
  function defaultSigner(){ const s = signers(); const p = CURRENT.admin_person_id && s.find(x=>x.person===CURRENT.admin_person_id); return (p || s[0] || { key:'', name:(CURRENT_ADM||{}).name||'' }); }
  let SCRIPT_FONT = null;
  async function scriptFont(doc){
    if (!SCRIPT_FONT){ try{ const r = await fetch('fonts/GreatVibes-Regular.ttf'); if (!r.ok) throw 0; SCRIPT_FONT = await r.arrayBuffer(); }
      catch(_){ const r = await fetch('https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/greatvibes/GreatVibes-Regular.ttf'); SCRIPT_FONT = await r.arrayBuffer(); } }
    doc.registerFontkit(window.fontkit); return await doc.embedFont(SCRIPT_FONT, { subset:true });
  }
  async function sigImage(doc, signer){
    if (!signer || !signer.sig) return null;
    try{ const { data } = await sb.storage.from('insolvency-docs').download(signer.sig); if (!data) return null; const b = await data.arrayBuffer();
      return /\.png$/i.test(signer.sig) ? await doc.embedPng(b) : await doc.embedJpg(b); }catch(_){ return null; }
  }

  // ---------- PDF: bendras maketas ant blanko ----------
  async function pdfKit(){
    const { PDFDocument, rgb } = PDFLib; const doc = await PDFDocument.create(); const F = await getBodyFonts(doc);
    const a = CURRENT_ADM||{}; const mm = 2.8346; const W = 595.28, H = 841.89;
    const top = (a.pdf_top_mm ?? 40)*mm, bottom = (a.pdf_bottom_mm ?? 26)*mm, side = 22*mm, CW = W - 2*side;
    let lh = null;
    if (a.blank_pdf_path){ try{ if (!EM._blank){ const { data } = await sb.storage.from('insolvency-docs').download(a.blank_pdf_path); EM._blank = data ? await data.arrayBuffer() : null; }
      if (EM._blank){ const src = await PDFDocument.load(EM._blank); [lh] = await doc.embedPdf(src,[0]); } }catch(_){ lh = null; } }
    const ink = rgb(0.1,0.12,0.14), muted = rgb(0.38,0.42,0.47);
    const K = { doc, F, W, H, side, CW, ink, muted, y:0, page:null, pageNo:-1 };
    K.newPage = () => { K.page = doc.addPage([W,H]); K.pageNo++; const first = K.pageNo===0; if (lh && first) K.page.drawPage(lh,{ x:0, y:0, width:W, height:H }); K.y = H - (first ? top : 20*mm); };
    K.newPage();
    K.wrap = (t, f, s, w) => { const out = []; for (const para of String(t).split('\n')){ let cur = ''; for (const wd of para.split(/\s+/)){ const n = cur ? cur+' '+wd : wd; if (f.widthOfTextAtSize(n,s) > w && cur){ out.push(cur); cur = wd; } else cur = n; } out.push(cur); } return out; };
    K.need = h => { if (K.y - h < bottom) K.newPage(); };
    K.line = (t, o={}) => { const f = o.bold ? F.bold : F.reg, s = o.size||10.5, x0 = o.x||side, w = o.width||(CW-(x0-side));
      const lines = K.wrap(t, f, s, w);
      lines.forEach((ln, idx) => { K.need(s+4);
        const words = ln.split(' ').filter(Boolean); const last = idx === lines.length-1;
        const ww = words.map(x=>f.widthOfTextAtSize(x,s)); const gapW = words.length > 1 ? (w - ww.reduce((p,q)=>p+q,0)) / (words.length-1) : 0;
        if (o.justify && !last && words.length > 1 && gapW < f.widthOfTextAtSize(' ',s)*3.2){ let x = x0; words.forEach((wd,k) => { K.page.drawText(wd,{ x, y:K.y-s, size:s, font:f, color:o.color||ink }); x += ww[k] + gapW; }); }
        else { const x = o.center ? (W - f.widthOfTextAtSize(ln,s))/2 : x0; K.page.drawText(ln,{ x, y:K.y-s, size:s, font:f, color:o.color||ink }); }
        K.y -= s + (s < 10.5 ? 3.6 : 4.2); });
      K.y -= (o.gap ?? 0); };
    K.header = (regNumber, dateStr, test) => {
      const c = CURRENT;
      const deb = PX().adj + ' ' + (c.debtor_name||'') + [c.debtor_code?'juridinio asmens kodas '+c.debtor_code:'', c.debtor_address?'registracijos adresas '+c.debtor_address:''].filter(Boolean).map(x=>', '+x).join('');
      const adm = 'Nemokumo administratorius ' + (a.name||'') + [a.code?(/^\d{7,9}$/.test(a.code)?'juridinio asmens kodas ':'')+a.code:'', a.address||'', a.phone?'tel. '+a.phone:'', a.email?'el. p. '+a.email:''].filter(Boolean).map(x=>', '+x).join('');
      K.line(deb, { bold:true, size:10, gap:2 }); K.line(adm, { bold:true, size:10, gap:4 });
      K.page.drawLine({ start:{ x:side, y:K.y }, end:{ x:W-side, y:K.y }, thickness:0.6, color:muted }); K.y -= 14;
      K.line((dateStr||today())+' Nr. '+(regNumber || (test?'TESTAS':'(suteikiamas siunčiant)')), { size:10, gap:10 });
    };
    K.paras = (text, o={}) => String(text||'').split(/\n\s*\n/).forEach(p => { const rows = p.split('\n').map(x=>x.trim()).filter(Boolean); rows.forEach((r,i) => K.line(r, { size:o.size, gap: i===rows.length-1 ? (o.gap ?? 6) : 1, justify:true })); });
    K.signature = async (signer, role, sz) => {
      sz = sz || 10.5; const ih = sz < 10.5 ? 32 : 40;
      K.need(ih+46); K.y -= 4;
      K.line('Nemokumo administratorius '+(a.name||''), { size:sz, gap:0 });
      const img = await sigImage(doc, signer); const base = K.y - ih;
      if (img){ let w = 120, h = w*(img.height/img.width); if (h > ih){ h = ih; w = h*(img.width/img.height); } K.page.drawImage(img, { x:side, y:base, width:w, height:h }); }
      else if (signer && signer.name){ const sf = await scriptFont(doc); let s = sz < 10.5 ? 21 : 24; while (s > 14 && sf.widthOfTextAtSize(signer.name, s) > 200) s -= 1; K.page.drawText(signer.name, { x:side+4, y:base+8, size:s, font:sf, color:rgb(0.06,0.13,0.36) }); }
      K.y = base - 2;
      if (signer && signer.name) K.line(signer.name + (role?', '+role:''), { size:sz, gap:0 });
    };
    K.watermark = () => { const { degrees } = PDFLib; doc.getPages().forEach(p => { const { width, height } = p.getSize(); p.drawText('TESTAS – NESIŲSTI', { x:width*0.18, y:height*0.3, size:54, font:F.bold, color:rgb(0.85,0.2,0.2), opacity:0.18, rotate:degrees(35) }); }); };
    return K;
  }

  // ---------- įspėjimo tekstas ----------
  function noticeText(e, o){
    const c = CURRENT, a = CURRENT_ADM||{}; const st = EM.settings||{}; const contact = st.reply_to || a.email || '';
    const later = o.dismissalDate && o.legalDate && o.dismissalDate > o.legalDate;
    return [
      PX().ext ? `1. ${c.ruling_date?lt(c.ruling_date)+' kreditorių':'Kreditorių'} susirinkimo sprendimu ${c.debtor_name}${c.debtor_code?' (juridinio asmens kodas '+c.debtor_code+')':''} bankroto procesas vykdomas ne teismo tvarka. Nemokumo administratoriumi paskirtas ${a.name||'[administratorius]'}.`
      : `1. ${c.court||'[teismas]'} ${c.ruling_date?lt(c.ruling_date)+' ':''}nutartimi civilinėje byloje Nr. ${c.civil_case_no||'[bylos Nr.]'} iškelta bankroto byla ${c.debtor_name}${c.debtor_code?' (juridinio asmens kodas '+c.debtor_code+')':''}. ${c.effective_date?'Nutartis įsiteisėjo '+lt(c.effective_date)+'. ':''}Nemokumo administratoriumi paskirtas ${a.name||'[administratorius]'}.`,
      `2. Vadovaudamasis Lietuvos Respublikos darbo kodekso (toliau – DK) 62 straipsnio 2 dalimi, nemokumo administratorius įspėja, kad su Jumis sudaryta darbo sutartis${e.contract_no?' Nr. '+e.contract_no:''} bus nutraukta penkioliktą darbo dieną nuo šio įspėjimo įteikimo dienos.`,
      later
        ? `3. Nemokumo administratoriaus sprendimu darbo sutarties nutraukimo diena – ${o.dismissalDate}. Jei įspėjimas bus įteiktas vėliau nei ${o.noticeDate} ir penkioliktoji darbo diena nuo įteikimo bus vėlesnė, darbo sutartis bus nutraukta tą dieną – apie tai būsite informuoti.`
        : `3. Įspėjimą įteikus ${o.noticeDate}, darbo sutarties nutraukimo diena – ${o.dismissalDate}. Jei įspėjimas bus įteiktas vėliau, nutraukimo diena atitinkamai pasikeis – apie tai būsite informuoti.`,
      `4. Vadovaujantis DK 62 straipsnio 3 dalimi, šiuo atveju netaikomos DK 57 straipsnio 7 dalies ir 64 straipsnio 4 dalies nuostatos dėl įspėjimo terminų bei kiti DK nustatyti darbo sutarties nutraukimo apribojimai.`,
      `5. Atleidžiant Jums bus apskaičiuota DK 62 straipsnio 4 dalyje nustatyta išeitinė išmoka. Su darbo santykiais susiję reikalavimai tenkinami Lietuvos Respublikos juridinių asmenų nemokumo įstatymo nustatyta tvarka.`,
      `6. Informaciją apie finansinių reikalavimų pateikimą ${PX().ext?'bankroto procese':'bankroto byloje'} gausite atskiru pranešimu.`,
      `7. Kilus klausimams, rašykite el. paštu ${contact||'[el. paštas]'}${a.address?' arba paštu adresu '+a.address:''}.`
    ].join('\n\n');
  }
  async function buildNotice(e, o){
    const K = await pdfKit(); const { rgb } = PDFLib;
    K.header(o.regNumber, o.noticeDate, o.test);
    K.line(e.full_name, { bold:true, gap:0 });
    if (e.position || e.contract_no) K.line([e.position, e.contract_no?'darbo sutarties Nr. '+e.contract_no:''].filter(Boolean).join(', '), { size:9.5, gap:0 });
    if (e.address) K.line(e.address, { size:9.5, color:K.muted, gap:0 });
    K.y -= 8;
    K.line('ĮSPĖJIMAS APIE DARBO SUTARTIES NUTRAUKIMĄ', { bold:true, size:12, center:true, gap:0 });
    K.line('DĖL DARBDAVIO BANKROTO', { bold:true, size:12, center:true, gap:9 });
    K.paras(noticeText(e, o), { size:10, gap:4 });
    if (o.withRuling) K.line('PRIDEDAMA: '+PX().docGen+' kopija.', { size:9.5, gap:2 });
    await K.signature(o.signer, o.signerRole, 10);
    // „Įspėjimą gavau“ blokas
    K.need(86); K.y -= 8;
    K.page.drawLine({ start:{ x:K.side, y:K.y }, end:{ x:K.W-K.side, y:K.y }, thickness:0.4, color:K.muted, dashArray:[3,3] }); K.y -= 6;
    K.line('Įspėjimą gavau ir su juo susipažinau:', { bold:true, size:10.5, gap:0 });
    const by = K.y - 46, bx = K.side, bw = K.CW;
    const seg = (x0, x1, label) => { K.page.drawLine({ start:{ x:bx+bw*x0, y:by }, end:{ x:bx+bw*x1, y:by }, thickness:0.6, color:K.ink }); K.page.drawText(label, { x:bx+bw*x0, y:by-9, size:7.5, font:K.F.reg, color:K.muted }); };
    seg(0, 0.38, '(vardas, pavardė)'); seg(0.42, 0.72, '(parašas)'); seg(0.78, 1, '(data)');
    const ackBox = { page:K.pageNo, x:bx, y:by, w:bw };
    K.y = by - 26;
    if (o.test) K.watermark();
    return { bytes: await K.doc.save(), ackBox };
  }

  // ---------- Užimtumo tarnybai ----------
  async function buildES(rows, o){
    const K = await pdfKit(); const c = CURRENT;
    K.header(o.regNumber, o.noticeDate, o.test);
    K.line('Užimtumo tarnybai prie Lietuvos Respublikos', { bold:true, gap:0 }); K.line('socialinės apsaugos ir darbo ministerijos', { bold:true, gap:12 });
    K.line(groupReached(o.avg, rows.length)?'PRANEŠIMAS APIE NUMATOMĄ GRUPĖS DARBUOTOJŲ':'PRANEŠIMAS APIE NUMATOMĄ DARBUOTOJŲ', { bold:true, size:12, center:true, gap:0 });
    K.line('ATLEIDIMĄ DĖL DARBDAVIO BANKROTO', { bold:true, size:12, center:true, gap:12 });
    const dates = rows.map(r=>r.dismissal_date).filter(Boolean).sort();
    const byPos = {}; rows.forEach(r => { const k = (r.position||'nenurodyta').trim(); byPos[k] = (byPos[k]||0)+1; });
    const st = EM.settings||{}, a = CURRENT_ADM||{};
    K.paras([
      `1. Darbdavys: ${c.debtor_name}${c.debtor_code?', juridinio asmens kodas '+c.debtor_code:''}${c.debtor_address?', '+c.debtor_address:''}.`,
      `2. Pagrindas: ${PX().ext ? (c.ruling_date?lt(c.ruling_date)+' ':'')+'kreditorių susirinkimo sprendimas bankroto procesą vykdyti ne teismo tvarka' : (c.court||'')+' '+(c.ruling_date?lt(c.ruling_date)+' ':'')+'nutartis civilinėje byloje Nr. '+(c.civil_case_no||'')+' iškelti bankroto bylą'+(c.effective_date?' (įsiteisėjo '+lt(c.effective_date)+')':'')}. Darbo sutartys nutraukiamos pagal Lietuvos Respublikos darbo kodekso 62 straipsnio 2 dalį; ${groupReached(o.avg, rows.length)?'pranešama pagal DK 63 straipsnio 4 dalį.':'pranešimas teikiamas informacijai.'}`,
      `3. Vidutinis darbuotojų skaičius ${PX().ext?'kreditorių susirinkimo sprendimo priėmimo':'nutarties iškelti bankroto bylą įsiteisėjimo'} dieną: ${o.avg||'—'}.`,
      `4. Numatoma atleisti darbuotojų: ${rows.length}. Pagal pareigas (profesijas): ${Object.entries(byPos).map(([k,v])=>k+' – '+v).join('; ')}.`,
      `5. Įspėjimų įteikimo data: ${o.noticeDate}. Numatomos darbo sutarčių nutraukimo datos: ${dates.length?(dates[0]===dates[dates.length-1]?dates[0]:dates[0]+' – '+dates[dates.length-1]):'—'} (15-a darbo diena nuo įspėjimo įteikimo).`,
      `6. Darbuotojų atstovai: ${o.rep ? 'pranešimas tuo pačiu metu pateikiamas '+o.rep+' (DK 63 str. 4 d.).' : 'įmonėje darbo tarybos ir darbdavio lygmeniu veikiančios profesinės sąjungos nėra.'}`,
      `7. Kontaktinis asmuo: ${(o.signer&&o.signer.name)||a.name||''}, el. paštas ${st.reply_to||a.email||''}${a.phone?', tel. '+a.phone:''}.`,
      `PRIDEDAMA: atleidžiamų darbuotojų sąrašas.`
    ].join('\n\n'));
    await K.signature(o.signer, o.signerRole);
    // priedas – sąrašas
    K.newPage(); K.line('Priedas. Atleidžiamų darbuotojų sąrašas', { bold:true, size:11.5, gap:8 });
    const cols = [[0,'Nr.'],[26,'Vardas, pavardė'],[220,'Pareigos'],[380,'Numatoma atleidimo data']];
    const head = () => { cols.forEach(([x,t]) => K.page.drawText(t, { x:K.side+x, y:K.y-9, size:9, font:K.F.bold, color:K.ink })); K.y -= 16; };
    head();
    rows.forEach((r,i) => { if (K.y < 80){ K.newPage(); head(); }
      const cut = (s,w) => { s = String(s||''); while (s.length > 2 && K.F.reg.widthOfTextAtSize(s,9) > w) s = s.slice(0,-2); return s; };
      [[0,String(i+1)+'.'],[26,cut(r.full_name,185)],[220,cut(r.position,150)],[380,r.dismissal_date||'']].forEach(([x,t]) => K.page.drawText(t, { x:K.side+x, y:K.y-9, size:9, font:K.F.reg, color:K.ink }));
      K.y -= 13; });
    if (o.test) K.watermark();
    return await K.doc.save();
  }

  // ---------- įspėjimo langas ----------
  function eligible(){
    const pool = EM.sel.size ? EM.emps.filter(e=>EM.sel.has(e.id)) : EM.emps;
    const out = { email:[], print:[], skip:[] };
    pool.forEach(e => { const s = stOf(e);
      if (s==='keep') out.skip.push([e,'paliekamas dirbti']); else if (s!=='none') out.skip.push([e,'jau įspėtas']);
      else if (!e.full_name) out.skip.push([e,'be vardo']); else (e.email ? out.email : out.print).push(e); });
    return out;
  }
  const CASE_REQ = [['court','teismas'],['ruling_date','nutarties data'],['civil_case_no','civilinės bylos Nr.'],['effective_date','nutarties įsiteisėjimo data']];
  window.dsmNotify = () => {
    if (PX().restr) return msg('Įspėjimas pagal DK 62 straipsnį galimas tik darbdavio <b>bankroto</b> atveju. Šioje byloje vykdomas restruktūrizavimo procesas – darbo sutartys dėl jo savaime nenutraukiamos, darbuotojai atleidžiami bendra DK tvarka.');
    const p = eligible(); const n = p.email.length + p.print.length; const t = testTo();
    if (!EM.emps.length) return msg('Pirmiausia įkelkite darbuotojų sąrašą („Įklijuoti sąrašą“).');
    const miss = CASE_REQ.filter(([k])=>!CURRENT[k] && !(PX().ext && (k==='court'||k==='civil_case_no'))).map(([,l])=>l); if (!testMode() && !CURRENT.project_code) miss.push('registracijos trumpinys');
    const sg = signers(); const ds = defaultSigner(); const nd = today(); const legal = addWD(nd,15);
    const avg0 = EM.emps.length; const grp = groupReached(avg0, n);
    const names = a => a.slice(0,8).map(x=>esc(x.full_name||'—')).join(', ') + (a.length>8?' ir kt.':'');
    const hasRuling = EM.atts.some(x=>(EM.settings&&x.id===EM.settings.ruling_attachment_id) || /^(teismo nutartis|kreditorių susirinkimo sprendimas)/i.test(x.title||''));
    modal('Įspėti apie atleidimą', `
      ${t?`<div style="border:2px dashed #B3261E;background:#FFF4F2;color:#7A1C14;border-radius:6px;padding:8px 12px;font-size:13px;margin-bottom:8px;"><b>TESTO REŽIMAS.</b> El. laiškai keliaus į ${esc(t)}. Registracija žurnale nebus kuriama.</div>`:''}
      ${miss.length?`<div class="error" style="margin-bottom:8px;"><b>Bylos kortelėje trūksta:</b> ${esc(miss.join(', '))}. Užpildykite bylos kortelę – be šių duomenų įspėjimo parengti negalima.</div>`:''}
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px;">
        <div><label class="label">Įspėjimo data</label><input class="input" type="date" id="dsmNd" value="${nd}" min="${nd}" onchange="dsmNSum()"></div>
        <div><label class="label">Atleidimo data</label><input class="input" type="date" id="dsmDd" value="${legal}" min="${legal}" onchange="dsmNSum()"><div class="hint" id="dsmDdH"></div></div>
        <div><label class="label">Pasirašo</label><select class="select" id="dsmSg">${sg.map(x=>`<option value="${esc(x.key)}"${x.key===ds.key?' selected':''}>${esc(x.name)}</option>`).join('')||`<option value="">${esc((CURRENT_ADM||{}).name||'')}</option>`}</select>
          <div class="hint">Parašas – ${sg.some(x=>x.sig)?'įkeltas vaizdas arba ':''}vardas ir pavardė ranka rašytu šriftu.</div></div>
      </div>
      <div class="nt-box" style="border:1px solid var(--bd);border-radius:8px;padding:10px 12px;margin-top:10px;font-size:13px;">
        <b>Gavėjai</b>${EM.sel.size?' (pažymėti)':' (visi neįspėti)'}: <b>${n}</b> · el. paštu <b>${p.email.length}</b> (su ${PX().docIns}${hasRuling?'':' – <span style="color:#8A5A00;">byloje neįkelta</span>'} ir nuoroda patvirtinti gavimą) · spausdinti įteikimui <b>${p.print.length}</b>
        ${p.print.length?`<div class="muted" style="font-size:12px;margin-top:3px;">Be el. pašto: ${names(p.print)} – atsisiųsite vieną PDF spausdinimui; įteikę pažymėkite „Pažymėti įteikimą“.</div>`:''}
        ${p.skip.length?`<div class="muted" style="font-size:12px;margin-top:3px;">Neįtraukti ${p.skip.length}: ${p.skip.slice(0,6).map(([e,w])=>esc(e.full_name)+' ('+w+')').join(', ')}${p.skip.length>6?' ir kt.':''}</div>`:''}
        <div style="margin-top:6px;"><a href="javascript:void(0)" onclick="dsmPreview()">Peržiūrėti įspėjimą (PDF)</a></div></div>
      <div class="nt-box" style="border:1px solid var(--bd);border-radius:8px;padding:10px 12px;margin-top:10px;font-size:13px;">
        <label style="display:flex;gap:8px;align-items:flex-start;"><input type="checkbox" id="dsmEs" style="width:auto;margin-top:3px;" ${grp?'checked disabled':''} onchange="dsmNSum()"><span><b>Parengti pranešimą Užimtumo tarnybai</b> (DK 63 str.) – atskiras dokumentas su atskiru registracijos numeriu; atsisiųsite PDF ir išsiųsite patys.</span></label>
        <div style="margin:6px 0 0 26px;display:flex;gap:8px;align-items:center;flex-wrap:wrap;"><span class="muted">Vidutinis darbuotojų skaičius nutarties įsiteisėjimo dieną:</span><input class="input" type="number" min="0" id="dsmAvg" value="${avg0}" style="width:90px;height:30px;" oninput="dsmNSum()"></div>
        <div style="margin:6px 0 0 26px;display:flex;gap:8px;align-items:center;flex-wrap:wrap;"><span class="muted">Darbuotojų atstovai (DK 63 str. 4 d.):</span><select class="select" id="dsmRep" style="width:auto;height:30px;"><option value="">įmonėje nėra</option><option value="darbo tarybai">darbo taryba</option><option value="profesinei sąjungai">profesinė sąjunga</option></select></div>
        <div id="dsmEsH" style="margin:4px 0 0 26px;font-size:12px;"></div></div>
      <div id="dsmNSum" style="font-size:12.5px;margin-top:8px;"></div>`,
      `<button class="btn btn-ghost" onclick="dsmClose()">Atšaukti</button><button class="btn btn-gold" id="dsmGo" ${n&&!miss.length?'':'disabled'} onclick="dsmGo()"><span class="ic ic-send"></span> ${p.email.length?'Siųsti '+p.email.length+' el. paštu':''}${p.email.length&&p.print.length?' ir ':''}${p.print.length?'parengti '+p.print.length+' spausdinti':''}${!n?'Nėra kam siųsti':''}</button>`, true);
    dsmNSum();
  };
  window.dsmNSum = () => {
    const nd = $('dsmNd').value || today(); const legal = addWD(nd,15); const dd = $('dsmDd');
    dd.min = legal; if (!dd.value || dd.value < legal) dd.value = legal;
    $('dsmDdH').innerHTML = dd.value > legal ? `Vėlesnė nei įstatyminė (${legal}) – administratoriaus sprendimu.` : `15-a darbo diena nuo ${nd} (el. paštu įteikta išsiuntimo dieną). Ankstesnės nustatyti negalima.`;
    const p = eligible(); const n = p.email.length + p.print.length; const avg = +$('dsmAvg').value||0; const grp = groupReached(avg, n);
    const es = $('dsmEs'); if (grp){ es.checked = true; es.disabled = true; } else es.disabled = false;
    $('dsmEsH').innerHTML = grp ? '<span style="color:#B3261E;">Pasiekta grupės atleidimo riba (DK 63 str. 1 d.) – pranešimas privalomas, kitaip darbo sutarčių nutraukti negalima.</span>' : '<span class="muted">Grupės atleidimo riba nepasiekta – pranešimas neprivalomas.</span>';
    const dl = deadlineInfo(grp); $('dsmNSum').innerHTML = `<span style="color:${dl.bad?'#B3261E':'#425A70'};">${dl.txt}</span>`;
  };
  function signerSel(){ const k = ($('dsmSg')||{}).value; const s = signers().find(x=>x.key===k) || defaultSigner(); const a = CURRENT_ADM||{};
    return { signer:s, role: (s.name && a.name && norm(s.name)!==norm(a.name)) ? 'nemokumo administratoriaus įgaliotas asmuo' : '' }; }
  window.dsmPreview = async () => {
    const p = eligible(); const e = p.email[0] || p.print[0] || EM.emps[0]; if (!e) return;
    mMsg('<span class="ic ic-clock"></span> Formuojamas PDF…','muted');
    try{ const nd = $('dsmNd').value||today(); const { signer, role } = signerSel();
      const { bytes } = await buildNotice(e, { noticeDate:nd, dismissalDate:$('dsmDd').value, legalDate:addWD(nd,15), signer, signerRole:role, test:true, withRuling:!!e.email, regNumber:null });
      window.open(URL.createObjectURL(new Blob([bytes],{ type:'application/pdf' })),'_blank'); mMsg(''); }
    catch(err){ mMsg(esc(err.message||String(err))); }
  };

  window.dsmGo = async () => {
    const p = eligible(); const all = p.email.concat(p.print); if (!all.length) return;
    const miss = CASE_REQ.filter(([k])=>!CURRENT[k] && !(PX().ext && (k==='court'||k==='civil_case_no'))).map(([,l])=>l); if (miss.length) return mMsg('Bylos kortelėje trūksta: '+esc(miss.join(', '))+'. Niekas neišsiųsta.');
    const test = testMode(); const nd = $('dsmNd').value || today(); const legal = addWD(nd,15); const dd = $('dsmDd').value < legal ? legal : $('dsmDd').value;
    const { signer, role } = signerSel(); const wantEs = $('dsmEs').checked; const avg = +$('dsmAvg').value||null; const rep = ($('dsmRep')||{}).value||'';
    const go = $('dsmGo'); go.disabled = true; const prog = h => mMsg('<span class="ic ic-clock"></span> '+h,'muted');
    if (!test && !CURRENT.project_code){ go.disabled = false; return mMsg('Bylos kortelėje neužpildytas registracijos trumpinys – be jo įspėjimų negalima užregistruoti. Niekas neišsiųsta.'); }
    let regNumber = null, batch = null; const made = []; let eOk = 0, eFail = 0; const why = new Set(); const testLinks = [];
    try{
      if (!test){ prog('Rezervuojamas registracijos numeris…');
        const nr = await sb.rpc('generate_insolvency_reg_number',{ p_case_id:CURRENT.id, p_doc_type:'sent' });
        if (nr.error || !nr.data || !nr.data.ok) throw new Error('nepavyko gauti registracijos numerio ('+((nr.error&&nr.error.message)||(nr.data&&nr.data.error_code)||'klaida')+'). Niekas neišsiųsta');
        regNumber = nr.data.reg_number; }
      const b = await sb.from('insolvency_dismissal_batches').insert({ case_id:CURRENT.id, notice_date:nd, planned_dismissal_date:dd, signer_name:signer.name||null, test_mode:test, reg_number:regNumber, es_requested:wantEs, avg_employees:avg, created_by:CURRENT_UID }).select().single();
      if (b.error) throw new Error(b.error.message); batch = b.data;
      // 1) PDF kiekvienam + įrašas
      for (let i = 0; i < all.length; i++){ const e = all[i]; prog(`Rengiami įspėjimai… ${i+1}/${all.length}`);
        const ch = e.email ? 'email' : 'print';
        const { bytes, ackBox } = await buildNotice(e, { noticeDate:nd, dismissalDate:dd, legalDate:legal, signer, signerRole:role, test, withRuling:ch==='email', regNumber });
        const path = `${CURRENT.case_short_code}/dismissal/${batch.id}/${String(i+1).padStart(3,'0')}_${safe(e.full_name)}.pdf`;
        const up = await sb.storage.from('insolvency-docs').upload(path, new Blob([bytes],{ type:'application/pdf' }), { contentType:'application/pdf', upsert:true });
        if (up.error) throw new Error('PDF įkėlimas: '+up.error.message);
        const ins = await sb.from('insolvency_dismissal_notices').insert({ batch_id:batch.id, case_id:CURRENT.id, recipient_id:e.id, full_name:e.full_name, position:e.position||null, contract_no:e.contract_no||null, hire_date:e.hire_date||null,
          email:e.email||null, address:e.address||null, channel:ch, pdf_path:path, ack_box:ackBox, status:'prepared', legal_dismissal_date:legal, dismissal_date:dd,
          events:[{ at:new Date().toISOString(), ev:'prepared', batch:batch.id }] }).select().single();
        if (ins.error) throw new Error(ins.error.message);
        made.push({ e, n:ins.data, bytes });
      }
      // 2) el. paštas
      const em = made.filter(x=>x.n.channel==='email');
      for (let i = 0; i < em.length; i += 10){ prog(`Siunčiami el. laiškai… ${Math.min(i+10,em.length)}/${em.length}`);
        const r = await call({ action:'send', notice_ids:em.slice(i,i+10).map(x=>x.n.id) });
        if (!r.ok){ eFail += Math.min(10, em.length-i); why.add(r.error_code||'klaida'); continue; }
        (r.results||[]).forEach(x => { if (x.ok){ eOk++; if (x.link){ const m = em.find(y=>y.n.id===x.id); testLinks.push([m?m.e.full_name:'', x.link]); } } else { eFail++; why.add(x.error_code+(x.detail?': '+x.detail:'')); } }); }
      // 3) spausdinimui
      const pr = made.filter(x=>x.n.channel==='print');
      if (pr.length){ prog('Ruošiamas spausdinimo failas…'); dl(await mergePdfs(pr.map(x=>x.bytes)), `Ispejimai_spausdinti_${pr.length}${test?'_TESTAS':''}_${nd}.pdf`); }
      // 4) registracija – vienas įrašas visai partijai (įspėjimai + gavėjų sąrašas)
      let registerPath = null, regId = null;
      if (!test){ prog('Registruojama siunčiamų dokumentų žurnale…');
        const listBytes = await recipientsPdf(made.map(x=>({ name:x.e.full_name, ch:x.n.channel==='email'?'el. paštu':'spausdinta įteikti', to:x.n.channel==='email'?x.e.email:(x.e.address||''), dd })));
        const files = made.map((x,i)=>new File([x.bytes], `Ispejimas_${String(i+1).padStart(3,'0')}.pdf`, { type:'application/pdf' })).concat([ new File([listBytes],'Gaveju_sarasas.pdf',{ type:'application/pdf' }) ]);
        const { blob, pageCount } = await buildRegisteredPdf(files, { regNumber, dateStr:nd, dateLabel:'Išsiųsta', admName:(CURRENT_ADM||{}).name, caseName:CURRENT.debtor_name, title:'Įspėjimai apie darbo sutarties nutraukimą' });
        registerPath = `${CURRENT.case_short_code}/registered/${regNumber.replace(/[^A-Za-z0-9._-]+/g,'_')}_${Date.now()}.pdf`;
        const up = await sb.storage.from('insolvency-docs').upload(registerPath, blob, { upsert:false, contentType:'application/pdf' }); if (up.error) throw new Error('Registracijos PDF: '+up.error.message);
        const reg = await sb.rpc('register_insolvency_document',{ p:{ case_id:CURRENT.id, registration_number:regNumber, doc_type:'sent', registration_date:nd,
          document_title:'Įspėjimai darbuotojams apie darbo sutarties nutraukimą dėl darbdavio bankroto (DK 62 str. 2 d.)', counterparty_name:'Darbuotojai ('+made.length+')',
          notes:`El. paštu: ${eOk}; spausdinti įteikti: ${pr.length}. Gavėjų sąrašas – dokumento gale.`, storage_path:registerPath, file_size:blob.size, page_count:pageCount,
          original_files_metadata:files.map(f=>({ name:f.name, size:f.size })), source_type:'library', category:'employees' } });
        if (reg.error || !reg.data || !reg.data.ok) throw new Error('Registracija: '+((reg.error&&reg.error.message)||(reg.data&&reg.data.error_code)||'klaida'));
        regId = reg.data.id;
      }
      await sb.from('insolvency_dismissal_batches').update({ email_count:eOk, print_count:pr.length, reg_id:regId, register_path:registerPath }).eq('id',batch.id);
      // 5) Užimtumo tarnybai – atskiras dokumentas ir registracija
      let esNr = null;
      if (wantEs){ prog('Rengiamas pranešimas Užimtumo tarnybai…');
        if (!test){ const nr = await sb.rpc('generate_insolvency_reg_number',{ p_case_id:CURRENT.id, p_doc_type:'sent' }); if (nr.error || !nr.data || !nr.data.ok) throw new Error('Užimtumo tarnybos pranešimo numeris: '+((nr.error&&nr.error.message)||'klaida')); esNr = nr.data.reg_number; }
        const rows = made.map(x=>({ full_name:x.e.full_name, position:x.e.position, dismissal_date:x.n.dismissal_date }));
        const esBytes = await buildES(rows, { regNumber:esNr, noticeDate:nd, avg, signer, signerRole:role, test, rep });
        let esPath = `${CURRENT.case_short_code}/dismissal/${batch.id}/Uzimtumo_tarnybai${test?'_TESTAS':''}.pdf`; let esRegId = null;
        if (!test){
          const { blob, pageCount } = await buildRegisteredPdf([ new File([esBytes],'Pranesimas_Uzimtumo_tarnybai.pdf',{ type:'application/pdf' }) ], { regNumber:esNr, dateStr:nd, dateLabel:'Parengta', admName:(CURRENT_ADM||{}).name, caseName:CURRENT.debtor_name, title:'Pranešimas Užimtumo tarnybai' });
          esPath = `${CURRENT.case_short_code}/registered/${esNr.replace(/[^A-Za-z0-9._-]+/g,'_')}_${Date.now()}.pdf`;
          const up = await sb.storage.from('insolvency-docs').upload(esPath, blob, { upsert:false, contentType:'application/pdf' }); if (up.error) throw new Error(up.error.message);
          const reg = await sb.rpc('register_insolvency_document',{ p:{ case_id:CURRENT.id, registration_number:esNr, doc_type:'sent', registration_date:nd,
            document_title:(groupReached(avg, rows.length)?'Pranešimas Užimtumo tarnybai apie numatomą grupės darbuotojų atleidimą dėl darbdavio bankroto (DK 63 str.)':'Pranešimas Užimtumo tarnybai apie numatomą darbuotojų atleidimą dėl darbdavio bankroto'), counterparty_name:'Užimtumo tarnyba',
            notes:`Atleidžiama ${rows.length} darb. Siunčia administratorius (el. paštu / paštu).`, storage_path:esPath, file_size:blob.size, page_count:pageCount, original_files_metadata:[{ name:'Pranesimas_Uzimtumo_tarnybai.pdf', size:esBytes.length }], source_type:'library', category:'employees' } });
          if (reg.error || !reg.data || !reg.data.ok) throw new Error('Užimtumo tarnybos pranešimo registracija: '+((reg.error&&reg.error.message)||(reg.data&&reg.data.error_code)||'klaida'));
          esRegId = reg.data.id; dl(blob, `Pranesimas_Uzimtumo_tarnybai_${esNr.replace(/[^A-Za-z0-9._-]+/g,'_')}.pdf`);
        } else { await sb.storage.from('insolvency-docs').upload(esPath, new Blob([esBytes],{ type:'application/pdf' }), { contentType:'application/pdf', upsert:true }); dl(new Blob([esBytes],{ type:'application/pdf' }), 'Pranesimas_Uzimtumo_tarnybai_TESTAS.pdf'); }
        await sb.from('insolvency_dismissal_batches').update({ es_reg_number:esNr, es_reg_id:esRegId, es_path:esPath }).eq('id',batch.id);
      }
      try{ if (typeof logEvent==='function') await logEvent('dismissal_notices',{ batch:batch.id, email:eOk, email_failed:eFail, print:pr.length, reg:regNumber, es:esNr, test }); }catch(_){}
      dsmClose(); EM.sel.clear(); await dsmLoad();
      msg(`Įspėjimai ${test?'(TESTAS) ':''}parengti ${made.length}: el. paštu išsiųsta ${eOk}${eFail?`, nepavyko ${eFail} (${esc([...why].join('; ').slice(0,200))})`:''}${pr.length?`; spausdinti ${pr.length} – PDF atsisiųstas`:''}${regNumber?`; užregistruota Nr. ${esc(regNumber)}`:''}${wantEs?`; pranešimas Užimtumo tarnybai${esNr?' Nr. '+esc(esNr):''} atsisiųstas${rep?' (įteikite egzempliorių ir '+esc(rep)+')':''}`:''}.`+(testLinks.length?`<div style="margin-top:6px;font-size:12px;"><b>Testo režimas – darbuotojo puslapis (patvirtinimui išbandyti):</b> ${testLinks.slice(0,10).map(([nm,l])=>`<a href="${esc(l)}" target="_blank" rel="noopener">${esc(nm)}</a>`).join(' · ')}</div>`:''), !eFail);
    }catch(err){
      go.disabled = false; mMsg('Klaida: '+esc(err.message||String(err))+(made.length?' — jau parengti įspėjimai matomi sąraše.':''));
      if (batch && !made.length) await sb.from('insolvency_dismissal_batches').delete().eq('id',batch.id);
      else if (batch) await sb.from('insolvency_dismissal_batches').update({ email_count:eOk, print_count:made.filter(x=>x.n.channel==='print').length }).eq('id',batch.id);
      await dsmLoad();
    }
  };
  async function mergePdfs(list){ const { PDFDocument } = PDFLib; const out = await PDFDocument.create();
    for (const b of list){ const src = await PDFDocument.load(b, { ignoreEncryption:true }); (await out.copyPages(src, src.getPageIndices())).forEach(p=>out.addPage(p)); }
    return new Blob([await out.save()], { type:'application/pdf' }); }
  async function recipientsPdf(rows){ const { PDFDocument, rgb } = PDFLib; const doc = await PDFDocument.create(); const F = await getBodyFonts(doc);
    const W = 595.28, H = 841.89, M = 50; let page = doc.addPage([W,H]), y = H - M;
    const t = (s, x, o={}) => page.drawText(String(s||'').slice(0, o.max||90), { x, y, size:o.size||9, font:o.bold?F.bold:F.reg, color:rgb(0.1,0.1,0.1) });
    t('Įspėjimų gavėjų sąrašas – '+CURRENT.debtor_name, M, { bold:true, size:11 }); y -= 16; t('Parengta '+today(), M); y -= 18;
    t('Nr.', M, { bold:true }); t('Darbuotojas', M+26, { bold:true }); t('Būdas', M+230, { bold:true }); t('El. paštas / adresas', M+320, { bold:true }); y -= 14;
    rows.forEach((r,i) => { if (y < M){ page = doc.addPage([W,H]); y = H - M; } t(i+1+'.', M); t(r.name, M+26, { max:40 }); t(r.ch, M+230); t(r.to, M+320, { max:42 }); y -= 13; });
    return await doc.save(); }

  // ---------- spausdinimas / įteikimas / priminimai / data ----------
  const selNotices = filter => EM.emps.filter(e=>EM.sel.has(e.id)).map(e=>activeNotice(e.id)).filter(n=>n && (!filter || filter(n)));
  window.dsmPrint = async () => {
    let ns = selNotices(); if (!EM.sel.size) ns = EM.notices.filter(n=>n.status==='prepared');
    if (!ns.length) return msg(EM.sel.size?'Pažymėti darbuotojai dar neįspėti – pirmiausia „Įspėti apie atleidimą“.':'Pažymėkite darbuotojus, kurių įspėjimus norite atsispausdinti (be pažymėjimo spausdinami neįteikti popieriniai).');
    msg('<span class="ic ic-clock"></span> Ruošiamas PDF…', true);
    const bytes = []; for (const n of ns){ const { data } = await sb.storage.from('insolvency-docs').download(n.pdf_path); if (data) bytes.push(await data.arrayBuffer()); }
    dl(await mergePdfs(bytes), `Ispejimai_spausdinti_${ns.length}.pdf`); msg(`Atsisiųsta ${ns.length} įspėjimų spausdinimui. Įteikę pasirašytinai pažymėkite „Pažymėti įteikimą“.`, true);
  };
  window.dsmDeliver = () => {
    const ns = selNotices(n=>!['acknowledged','cancelled'].includes(n.status));
    if (!ns.length) return msg('Pažymėkite įspėtus darbuotojus, kuriems įspėjimas įteiktas (pasirašytinai ar registruotu paštu).');
    modal('Pažymėti įteikimą', `<div style="font-size:13px;margin-bottom:8px;">Darbuotojų: <b>${ns.length}</b> – ${ns.slice(0,8).map(n=>esc(n.full_name)).join(', ')}${ns.length>8?' ir kt.':''}</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;"><div><label class="label">Data</label><input class="input" type="date" id="dsmDvD" value="${today()}" onchange="dsmDvSum()"></div>
      <div><label class="label">Kaip įteikta</label><select class="select" id="dsmDvB" onchange="dsmDvSum()"><option value="hand">Įteikta pasirašytinai</option><option value="post">Išsiųsta registruotu paštu (įteikta po 5 d. d.)</option></select></div></div>
      ${ns.length===1?`<div style="margin-top:8px;"><label class="label">Pasirašyta kopija (PDF, neprivaloma)</label><input type="file" id="dsmDvF" accept="application/pdf,.pdf" class="input"></div>`:''}
      <div id="dsmDvS" class="muted" style="font-size:12.5px;margin-top:8px;"></div>`,
      `<button class="btn btn-ghost" onclick="dsmClose()">Atšaukti</button><button class="btn" id="dsmDvGo" onclick="dsmDvGo()">Pažymėti</button>`);
    EM._dv = ns; dsmDvSum();
  };
  window.dsmDvSum = () => { const d = $('dsmDvD').value, b = $('dsmDvB').value; if (!d) return; $('dsmDvS').innerHTML = `Įteikimo data – <b>${b==='post'?addWD(d,5):d}</b>, atleidimo data (įstatyminė) – <b>${legalFrom(d,b)}</b>. Jei anksčiau buvo nustatyta vėlesnė data – ji išlaikoma.`; };
  window.dsmDvGo = async () => {
    const d = $('dsmDvD').value, b = $('dsmDvB').value; if (!d) return mMsg('Nurodykite datą.'); $('dsmDvGo').disabled = true;
    const f = $('dsmDvF') && $('dsmDvF').files[0]; let bad = 0;
    for (const n of EM._dv||[]){
      const r = await sb.rpc('dismissal_set_delivery', { p_id:n.id, p_delivered_on:d, p_basis:b, p_keep_override:true });
      if (r.error || !(r.data&&r.data.ok)){ bad++; continue; }
      if (f){ const path = n.pdf_path.replace(/\.pdf$/i,'')+'_pasirasyta.pdf'; const up = await sb.storage.from('insolvency-docs').upload(path, f, { contentType:'application/pdf', upsert:true }); if (!up.error) await sb.from('insolvency_dismissal_notices').update({ signed_pdf_path:path }).eq('id',n.id); }
    }
    dsmClose(); await dsmLoad(); msg(bad ? `Nepavyko pažymėti ${bad}.` : 'Įteikimas pažymėtas, atleidimo datos perskaičiuotos.', !bad);
  };
  window.dsmResend = async () => {
    const pool = EM.sel.size ? selNotices() : EM.notices; const ns = pool.filter(n=>n.channel==='email' && ['sent','failed'].includes(n.status));
    if (!ns.length) return msg('Nėra kam priminti – visi el. paštu įspėti darbuotojai jau patvirtino gavimą arba pažymėti darbuotojai įspėjimų el. paštu neturi.');
    if (!confirm(`Pakartotinai išsiųsti įspėjimą ${ns.length} darbuotojams, kurie dar nepatvirtino gavimo? (Įteikimo data nesikeičia.)`)) return;
    let ok = 0, bad = 0; for (let i = 0; i < ns.length; i += 10){ msg(`<span class="ic ic-clock"></span> Siunčiama… ${i}/${ns.length}`, true);
      const r = await call({ action:'send', notice_ids:ns.slice(i,i+10).map(n=>n.id) }); (r.results||[]).forEach(x=>x.ok?ok++:bad++); if (!r.ok) bad += Math.min(10, ns.length-i); }
    await dsmLoad(); msg(`Priminimas išsiųstas: ${ok}${bad?', nepavyko '+bad:''}.`, !bad);
  };
  window.dsmDate = id => { const n = EM.notices.find(x=>x.id===id); if (!n) return;
    modal('Atleidimo data – '+n.full_name, `<div style="font-size:13px;">Įstatyminė (15-a darbo diena nuo įteikimo${n.delivered_on?' '+lt(n.delivered_on):' – numatoma'}): <b>${lt(n.legal_dismissal_date)}</b>. Galima nustatyti tik vėlesnę datą.</div>
      <div style="display:grid;grid-template-columns:1fr 2fr;gap:10px;margin-top:8px;"><div><label class="label">Atleidimo data</label><input class="input" type="date" id="dsmDtV" value="${lt(n.dismissal_date)}" min="${lt(n.legal_dismissal_date)}"></div>
      <div><label class="label">Priežastis / pastaba</label><input class="input" id="dsmDtN" value="${esc(n.dismissal_note||'')}" placeholder="pvz. baigiami perdavimo darbai"></div></div>`,
      `<button class="btn btn-ghost" onclick="dsmClose()">Atšaukti</button><button class="btn" onclick="dsmDtGo('${id}')">Išsaugoti</button>`); };
  window.dsmDtGo = async id => { const r = await sb.rpc('dismissal_set_date', { p_id:id, p_date:$('dsmDtV').value||null, p_note:$('dsmDtN').value });
    if (r.error) return mMsg(esc(r.error.message)); if (!r.data.ok) return mMsg(r.data.error_code==='earlier_than_legal'?'Ankstesnės nei įstatyminė ('+lt(r.data.legal)+') datos nustatyti negalima.':esc(r.data.error_code));
    dsmClose(); await dsmLoad(); msg('Atleidimo data pakeista.', true); };

  // ---------- buhalterijai ----------
  function accRows(){
    return EM.notices.filter(n=>n.status!=='cancelled').map(n => {
      const e = EM.emps.find(x=>x.id===n.recipient_id) || {};
      const hire = n.hire_date || e.hire_date || null; const dd = n.dismissal_date;
      let sev = ''; if (hire && dd){ const d1 = new Date(hire+'T00:00:00Z'), d2 = new Date(dd+'T00:00:00Z'); const yr = new Date(d1); yr.setUTCFullYear(yr.getUTCFullYear()+1); sev = d2 >= yr ? '2 VDU' : '0,5 VDU'; }
      return { name:n.full_name, position:n.position||e.position||'', contract:n.contract_no||e.contract_no||'', hire:hire||'', channel:n.channel==='email'?'el. paštu':'popierinis', sent:n.sent_at?lt(n.sent_at):'',
        delivered:n.delivered_on||'', basis:BASIS[n.delivered_basis]||'', ack:n.acknowledged_at?lt(n.acknowledged_at):'', dismissal:dd||'', final:!!n.delivered_on, sev:sev||'nežinomas stažas', note:n.dismissal_note||'' };
    }).sort((a,b)=>a.name.localeCompare(b.name,'lt'));
  }
  window.dsmAccounting = () => {
    const rows = accRows(); if (!rows.length) return msg('Dar nėra įspėtų darbuotojų.');
    const contacts = (CURRENT.accounting_email||'').trim(); const pend = rows.filter(r=>!r.final).length;
    modal('Siųsti buhalterijai', `<div style="font-size:13px;">Atleidžiamų darbuotojų sąrašas (XLSX + PDF): <b>${rows.length}</b> darb.${pend?` · <span style="color:#8A5A00;">${pend} dar neįteikta – jų datos numatomos</span>`:''}</div>
      <div style="margin-top:8px;"><label class="label">Įmonės buhalterijos el. paštas${CURRENT.accounting_name?' ('+esc(CURRENT.accounting_name)+')':''}</label><input class="input" id="dsmAcTo" value="${esc(contacts)}" placeholder="buhalterija@imone.lt (kelis – per kablelį)"><div class="hint">Išsaugomas bylos kortelėje kaip įmonės buhalterijos kontaktas.</div></div>
      ${testMode()?`<div style="font-size:12px;margin-top:6px;color:#B3261E;">Testo režimas – laiškas keliaus į ${esc(testTo())}.</div>`:''}`,
      `<button class="btn btn-ghost" onclick="dsmAcDl()">Tik atsisiųsti XLSX</button><button class="btn btn-ghost" onclick="dsmClose()">Atšaukti</button><button class="btn btn-gold" id="dsmAcGo" onclick="dsmAcGo()"><span class="ic ic-send"></span> Siųsti</button>`);
  };
  function accXlsx(rows){
    const head = ['Nr.','Vardas, pavardė','Pareigos','Darbo sutarties Nr.','Priėmimo data','Įspėjimo būdas','Išsiųsta','Įteikta','Įteikimo pagrindas','Patvirtino gavimą','Atleidimo data','Data galutinė','Pagrindas','Išeitinė išmoka (DK 62 str. 4 d.)','Pastaba'];
    const aoa = [head].concat(rows.map((r,i)=>[i+1,r.name,r.position,r.contract,r.hire,r.channel,r.sent,r.delivered,r.basis,r.ack,r.dismissal,r.final?'taip':'ne (numatoma)','DK 62 str. 2 d.',r.sev,r.note]));
    const ws = XLSX.utils.aoa_to_sheet(aoa); ws['!cols'] = [4,26,20,14,11,12,11,11,22,12,12,12,14,16,24].map(w=>({ wch:w }));
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Atleidžiami'); return XLSX.write(wb, { bookType:'xlsx', type:'array' });
  }
  async function accPdf(rows, regNumber){
    const K = await pdfKit(); K.header(regNumber, today(), testMode());
    K.line('Įmonės buhalterijai', { bold:true, gap:10 });
    K.line('ATLEIDŽIAMŲ DARBUOTOJŲ SĄRAŠAS', { bold:true, size:12, center:true, gap:0 }); K.line('(DK 62 str. 2 d.)', { size:10, center:true, gap:10 });
    K.paras(`Siunčiame darbuotojų, su kuriais nutraukiamos darbo sutartys dėl darbdavio bankroto, sąrašą. Atleidimo data – penkioliktoji darbo diena nuo įspėjimo įteikimo (DK 62 str. 2 d.); išeitinė išmoka – 2 VDU, jei darbo santykiai tęsėsi ilgiau kaip vienus metus, 0,5 VDU – jei trumpiau (DK 62 str. 4 d.). Datos, pažymėtos „numatoma“, gali pasikeisti, jei įspėjimas bus įteiktas vėliau.`);
    const cols = [[0,'Nr.'],[20,'Vardas, pavardė'],[146,'Pareigos'],[236,'Sutarties Nr.'],[300,'Įteikta'],[356,'Atleidimo d.'],[418,'Išeitinė']];
    const head = () => { cols.forEach(([x,t]) => K.page.drawText(t, { x:K.side+x, y:K.y-9, size:8.5, font:K.F.bold, color:K.ink })); K.y -= 15; }; head();
    const cut = (s,w) => { s = String(s||''); while (s.length > 2 && K.F.reg.widthOfTextAtSize(s,8.5) > w) s = s.slice(0,-2); return s; };
    rows.forEach((r,i) => { if (K.y < 80){ K.newPage(); head(); }
      [[0,i+1+'.'],[20,cut(r.name,122)],[146,cut(r.position,86)],[236,cut(r.contract,60)],[300,r.delivered||'—'],[356,r.dismissal+(r.final?'':' *')],[418,/VDU/.test(r.sev)?r.sev:'—']].forEach(([x,t]) => K.page.drawText(String(t), { x:K.side+x, y:K.y-9, size:8.5, font:K.F.reg, color:K.ink }));
      K.y -= 12.5; });
    K.y -= 6; K.line('* numatoma – įspėjimas dar neįteiktas.', { size:8.5, color:K.muted, gap:4 });
    const s = defaultSigner(); await K.signature(s, (s.name && (CURRENT_ADM||{}).name && norm(s.name)!==norm(CURRENT_ADM.name)) ? 'nemokumo administratoriaus įgaliotas asmuo' : '');
    if (testMode()) K.watermark();
    return await K.doc.save();
  }
  window.dsmAcDl = () => { const rows = accRows(); dl(new Blob([accXlsx(rows)],{ type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `Atleidziami_darbuotojai_${CURRENT.case_short_code||''}_${today()}.xlsx`); };
  window.dsmAcGo = async () => {
    const to = $('dsmAcTo').value.split(/[,;\s]+/).map(x=>x.trim().toLowerCase()).filter(x=>/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x));
    if (!to.length) return mMsg('Įveskite įmonės buhalterijos el. pašto adresą.');
    const test = testMode(); const rows = accRows(); $('dsmAcGo').disabled = true; const prog = h => mMsg('<span class="ic ic-clock"></span> '+h,'muted');
    try{
      if (to.join(', ') !== (CURRENT.accounting_email||'')){ const u = await sb.from('insolvency_cases').update({ accounting_email:to.join(', ') }).eq('id',CURRENT.id); if (!u.error) CURRENT.accounting_email = to.join(', '); }
      let regNumber = null;
      if (!test){ if (!CURRENT.project_code) throw new Error('bylos kortelėje neužpildytas registracijos trumpinys');
        const nr = await sb.rpc('generate_insolvency_reg_number',{ p_case_id:CURRENT.id, p_doc_type:'sent' }); if (nr.error || !nr.data || !nr.data.ok) throw new Error('registracijos numeris'); regNumber = nr.data.reg_number; }
      prog('Rengiamas sąrašas…');
      const stamp = Date.now(); const base = `${CURRENT.case_short_code}/dismissal/accounting/${stamp}`;
      const xbytes = accXlsx(rows); const pbytes = await accPdf(rows, regNumber);
      let pdfPath = base+'.pdf', regId = null;
      const ux = await sb.storage.from('insolvency-docs').upload(base+'.xlsx', new Blob([xbytes],{ type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), { upsert:true }); if (ux.error) throw new Error(ux.error.message);
      const up = await sb.storage.from('insolvency-docs').upload(pdfPath, new Blob([pbytes],{ type:'application/pdf' }), { upsert:true, contentType:'application/pdf' }); if (up.error) throw new Error(up.error.message);
      if (!test){ prog('Registruojama…');
        const { blob, pageCount } = await buildRegisteredPdf([ new File([pbytes],'Atleidziami_darbuotojai.pdf',{ type:'application/pdf' }), new File([xbytes],'Atleidziami_darbuotojai.xlsx',{ type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }) ], { regNumber, dateStr:today(), dateLabel:'Išsiųsta', admName:(CURRENT_ADM||{}).name, caseName:CURRENT.debtor_name, title:'Atleidžiamų darbuotojų sąrašas buhalterijai' });
        pdfPath = `${CURRENT.case_short_code}/registered/${regNumber.replace(/[^A-Za-z0-9._-]+/g,'_')}_${stamp}.pdf`;
        const u2 = await sb.storage.from('insolvency-docs').upload(pdfPath, blob, { upsert:false, contentType:'application/pdf' }); if (u2.error) throw new Error(u2.error.message);
        const reg = await sb.rpc('register_insolvency_document',{ p:{ case_id:CURRENT.id, registration_number:regNumber, doc_type:'sent', registration_date:today(), document_title:'Atleidžiamų darbuotojų sąrašas (DK 62 str. 2 d.)',
          counterparty_name:'Įmonės buhalterija ('+to.join(', ')+')', notes:rows.length+' darb.', storage_path:pdfPath, file_size:blob.size, page_count:pageCount, original_files_metadata:[{ name:'Atleidziami_darbuotojai.pdf' },{ name:'Atleidziami_darbuotojai.xlsx' }], source_type:'library', category:'employees' } });
        if (reg.error || !reg.data || !reg.data.ok) throw new Error('registracija: '+((reg.error&&reg.error.message)||(reg.data&&reg.data.error_code)||'klaida')); regId = reg.data.id; }
      const rp = await sb.from('insolvency_dismissal_reports').insert({ case_id:CURRENT.id, sent_to:to, test_mode:test, rows:rows.length, xlsx_path:base+'.xlsx', pdf_path:pdfPath, reg_id:regId, reg_number:regNumber, status:'prepared', created_by:CURRENT_UID }).select().single();
      if (rp.error) throw new Error(rp.error.message);
      prog('Siunčiama…');
      const r = await call({ action:'accounting', case_id:CURRENT.id, to, xlsx_path:base+'.xlsx', pdf_path:base+'.pdf', report_id:rp.data.id, rows:rows.length });
      if (!r.ok) throw new Error('el. laiško išsiųsti nepavyko'+(r.detail?' ('+String(r.detail).slice(0,120)+')':''));
      dsmClose(); await dsmLoad(); msg(`Sąrašas (${rows.length} darb.) išsiųstas buhalterijai: ${esc((r.sent_to||to).join(', '))}${regNumber?'; užregistruota Nr. '+esc(regNumber):''}.`, true);
    }catch(err){ $('dsmAcGo').disabled = false; mMsg('Klaida: '+esc(err.message||String(err))); await dsmLoad(); }
  };
})();
