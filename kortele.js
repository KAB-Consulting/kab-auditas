/* =====================================================================
   BYLOS KORTELĖS APSAUGA
   – išsaugota kortelė rodoma užrakinta; taisoma tik paspaudus „Koreguoti“;
   – prieš įrašant parodoma, kas keičiama (buvo → bus), ir prašoma patvirtinti;
   – išeinant iš kortelės su neišsaugotais pakeitimais klausiama: išsaugoti / neišsaugoti / grįžti.
   Naudoja admin-bankrotas puslapio objektus ($, esc, CURRENT, renderCard, collectCard, procApply, saveCard).
   Įkeliama PRIEŠ pagrindinį puslapio skriptą.
   ===================================================================== */
(function(){
  'use strict';
  const el = id => document.getElementById(id);
  const h = s => String(s==null?'':s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  let snap = null, editing = false, replay = false, dlgDone = null;

  const css = document.createElement('style');
  css.textContent = `
    #cardBar{ display:flex; align-items:center; gap:10px; flex-wrap:wrap; border-radius:6px; padding:10px 14px; margin-bottom:14px; font-size:13px; border:1px solid #D6DEE6; background:#F5F7FA; }
    #cardBar.edit{ border-color:#E3D3AC; background:#FFFCF4; }
    #cardBar .cb-acts{ margin-left:auto; display:flex; gap:8px; flex-wrap:wrap; }
    #cardForm.locked .input{ background:#F7F9FB; color:inherit; cursor:default; }
    #cardForm.locked .proc-seg{ cursor:default; pointer-events:none; }
    #cardForm.locked .proc-seg.btn-ghost{ opacity:.45; }
    body.perm-view #cardEditBtn{ display:none !important; }
    #cardDlg{ position:fixed; inset:0; z-index:410; background:rgba(12,18,28,.45); display:flex; align-items:center; justify-content:center; padding:16px; }
    #cardDlg .cd-box{ background:#fff; border-radius:8px; max-width:640px; width:100%; max-height:88vh; overflow:auto; padding:22px 22px 18px; box-shadow:0 18px 48px rgba(11,30,63,.28); }
    #cardDlg table{ width:100%; border-collapse:collapse; font-size:13px; margin-top:12px; }
    #cardDlg th{ text-align:left; font-size:11px; color:#7B8C9B; font-weight:600; padding:4px 10px 4px 0; }
    #cardDlg td{ padding:6px 10px 6px 0; border-top:1px solid #EDF0F3; vertical-align:top; word-break:break-word; }
    #cardDlg .cd-acts{ display:flex; gap:8px; justify-content:flex-end; flex-wrap:wrap; margin-top:18px; }`;
  document.head.appendChild(css);

  const form = () => el('cardForm');
  const isNew = () => !CURRENT || !!CURRENT.__new;
  const val = v => v===true ? 'taip' : v===false ? 'ne' : (v==null||v==='' ? '(tuščia)' : String(v));
  const label = k => { const f = form().querySelector(`[data-f="${k}"]`); if (!f) return k;
    if (f.type==='checkbox') return f.closest('label').textContent.trim();
    const l = f.closest('.fld') && f.closest('.fld').querySelector('.label'); return l ? l.textContent.trim() : k; };
  const read = () => { const o = collectCard(); delete o.administrator_id; return o; };

  // pakeitimų sąrašas: [{ keys, label, from, to, proc }]
  function changes(){
    if (!snap || !form() || !form().querySelector('[data-f]')) return [];
    const now = read(), out = [];
    if (now.process_type!==snap.process_type || now.process_venue!==snap.process_venue) {
      const name = o => o.process_type && o.process_venue ? procOf(o).label : '';
      out.push({ keys:['process_type','process_venue'], label:'Nemokumo procesas', from:val(name(snap)), to:val(name(now)), proc:true });
    }
    for (const k in now) if (k!=='process_type' && k!=='process_venue' && now[k]!==snap[k])
      out.push({ keys:[k], label: k==='civil_case_no' ? 'Civilinės bylos Nr.' : label(k), from:val(snap[k]), to:val(now[k]) });
    return out;
  }
  const visible = () => { const p = el('paneCard'); return !!p && p.offsetParent!==null; };
  const dirty = () => editing && changes().length>0;
  // įrašomi tik pakeisti laukai – kad nebūtų perrašyti kito naudotojo tuo pat metu atlikti pakeitimai
  function partial(){ const now = read(), p = {}; changes().forEach(c => c.keys.forEach(k => { p[k] = now[k]; })); return p; }

  // ---------- užrakinta / taisoma ----------
  function refresh(){
    const f = form(); if (!f) return; const nw = isNew(), lock = !nw && !editing;
    let bar = el('cardBar'); if (!bar) { bar = document.createElement('div'); bar.id = 'cardBar'; f.parentNode.insertBefore(bar, f); }
    const save = el('saveCardBtn'); let cancel = el('cardCancelBtn');
    if (!cancel) { cancel = document.createElement('button'); cancel.id = 'cardCancelBtn'; cancel.type = 'button'; cancel.className = 'btn btn-ghost'; cancel.style.cssText = 'margin:16px 0 0 8px;'; cancel.textContent = 'Atšaukti'; cancel.onclick = cancelEdit; save.after(cancel); }
    f.classList.toggle('locked', lock);
    f.querySelectorAll('[data-f]').forEach(i => { if (i.type==='checkbox') i.disabled = lock; else if (i.type!=='hidden' && lock) i.readOnly = true; });
    f.querySelectorAll('.proc-seg').forEach(b => { if (lock) b.disabled = true; });
    const n = lock ? 0 : changes().length;
    bar.classList.toggle('hidden', nw); bar.classList.toggle('edit', !lock);
    const want = lock ? 'lock' : 'edit';
    if (bar.dataset.m!==want) { bar.dataset.m = want;
      bar.innerHTML = lock
        ? '<span>🔒 <b>Kortelė užrakinta.</b> <span class="muted">Pagal šiuos duomenis rengiami visi bylos dokumentai.</span></span><span class="cb-acts"><button type="button" class="btn btn-sm" id="cardEditBtn">Koreguoti</button></span>'
        : '<span><b>Kortelė taisoma.</b> <span class="muted" id="cardBarTxt"></span></span><span class="cb-acts"><button type="button" class="btn btn-sm btn-ghost" id="cardBarCancel">Atšaukti</button><button type="button" class="btn btn-sm" id="cardBarSave">Išsaugoti</button></span>';
      if (lock) el('cardEditBtn').onclick = startEdit; else { el('cardBarCancel').onclick = cancelEdit; el('cardBarSave').onclick = () => saveCard(); }
    }
    if (!lock && el('cardBarTxt')) { el('cardBarTxt').textContent = n ? 'Neišsaugotų pakeitimų: '+n+'.' : 'Pakeitimų dar nėra.'; el('cardBarSave').disabled = !n; }
    save.classList.toggle('hidden', lock); cancel.classList.toggle('hidden', nw || lock);
    save.disabled = !nw && !n; save.textContent = nw ? 'Išsaugoti kortelę' : 'Išsaugoti pakeitimus';
    // užpildymas iš nutarties – tik taisant arba kuriant
    const ai = el('aiMsg') && el('aiMsg').parentElement; if (ai) ai.classList.toggle('hidden', lock);
  }
  // kviečiama renderCard() pabaigoje
  function rendered(){ snap = read(); editing = isNew(); const b = el('cardBar'); if (b) b.dataset.m = ''; refresh(); }
  async function startEdit(){ if (document.body.classList.contains('perm-view')) return;
    el('cardEditBtn').disabled = true; const id = CURRENT.id; // taisoma naujausia versija (galėjo pakeisti kitas naudotojas)
    try { const r = await sb.from('insolvency_cases').select('*').eq('id', id).maybeSingle(); if (!CURRENT || CURRENT.id!==id) return; if (r.data) Object.assign(CURRENT, r.data); } catch(_){}
    renderCard(CURRENT); editing = true; el('cardMsg').innerHTML = '';
    form().querySelectorAll('[data-f]').forEach(i => { i.readOnly = false; i.disabled = false; });
    form().querySelectorAll('.proc-seg').forEach(b => { b.disabled = false; });
    procApply(); snap = read(); refresh(); }
  function reset(){ try { RULING_PENDING = null; } catch(_){} el('cardMsg').innerHTML = ''; el('aiMsg').innerHTML = ''; editing = false; renderCard(CURRENT); }
  async function cancelEdit(){ if (dirty()) { const a = await ask('cancel'); if (a==='stay') return; if (a==='save') { await saveCard(true); return; } } reset(); }
  // grįžus į kortelę – rodomi naujausi bylos duomenys (galėjo būti pakeisti „Pranešimuose“)
  function sync(){ if (!CURRENT || isNew() || !form() || !form().querySelector('[data-f]') || dirty()) return; renderCard(CURRENT); }

  // ---------- dialogas ----------
  const rows = list => `<table><thead><tr><th>Laukas</th><th>Buvo</th><th>Bus</th></tr></thead><tbody>${list.map(c=>`<tr><td><b>${h(c.label)}</b></td><td class="muted">${h(c.from)}</td><td>${h(c.to)}</td></tr>`).join('')}</tbody></table>`
    + (list.some(c=>c.proc) ? '<div style="margin-top:12px;border:1px solid #F1D39B;background:#FFF8EC;border-radius:6px;padding:10px 12px;font-size:13px;color:#5C3A00;"><b>Keičiamas nemokumo procesas.</b> Nauji pranešimai ir dokumentai bus rengiami pagal naują procesą. Jau išsiųsti ir užregistruoti dokumentai nesikeis.</div>' : '');
  function open(title, text, list, btns){
    if (dlgDone) dlgDone('stay');
    const d = document.createElement('div'); d.id = 'cardDlg'; d.setAttribute('role','dialog'); d.setAttribute('aria-modal','true');
    d.innerHTML = `<div class="cd-box"><div style="font-size:16px;font-weight:600;">${h(title)}</div><div class="muted" style="font-size:13px;margin-top:6px;">${h(text)}</div>${rows(list)}<div class="cd-acts">${btns.map(([k,t,c])=>`<button type="button" class="btn ${c}" data-a="${k}">${h(t)}</button>`).join('')}</div></div>`;
    document.body.appendChild(d);
    return new Promise(ok => {
      dlgDone = a => { dlgDone = null; document.removeEventListener('keydown', key, true); d.remove(); ok(a); };
      const key = e => { if (e.key==='Escape') { e.preventDefault(); e.stopImmediatePropagation(); dlgDone('stay'); } };
      document.addEventListener('keydown', key, true);
      d.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) dlgDone(b.dataset.a); else if (e.target===d) dlgDone('stay'); });
      setTimeout(() => { const b = d.querySelector('[data-a="stay"]'); if (b) b.focus(); }, 30);
    });
  }
  const ask = () => open('Yra neišsaugotų pakeitimų', isNew() ? 'Nauja bylos kortelė dar neišsaugota. Ar išsaugoti?' : 'Bylos kortelės pakeitimai dar neįrašyti. Ar tikrai norite juos išsaugoti?', changes(),
    [['stay','Grįžti į kortelę','btn-ghost'],['discard','Neišsaugoti','btn-danger'],['save','Išsaugoti','']]);
  const confirmSave = async list => (await open('Išsaugoti kortelės pakeitimus?', 'Patikrinkite, ar tikrai norite pakeisti šiuos esminius bylos duomenis.', list || changes(),
    [['stay','Tęsti taisymą','btn-ghost'],['save','Taip, išsaugoti','']])) === 'save';
  // true – galima išeiti iš kortelės
  async function leaveOk(){ if (!dirty()) return true; const a = await ask();
    if (a==='stay') return false; if (a==='save') return await saveCard(true); reset(); snap = read(); return true; }

  // ---------- išėjimas iš kortelės ----------
  const NAV = '.nav-i, #topTabs .tab, #subTabs .tab, #backToCases, #backToAdmins, #newCaseBtn, a[href], [onclick*="openCase("], [onclick*="openPane("], [onclick*="setTop("]';
  document.addEventListener('click', e => {
    if (replay || !e.target.closest || e.target.closest('#cardDlg, .modal-bg')) return;
    const t = e.target.closest(NAV); if (!t || t.id==='devFullToggle') return;
    const href = t.getAttribute('href'); if (t.tagName==='A' && !t.hasAttribute('onclick') && (!href || /^(#|javascript:|mailto:|tel:)/i.test(href) || t.target==='_blank')) return;
    if (t.dataset.sub==='card' || t.dataset.top==='main' || !visible() || !dirty()) return;
    e.preventDefault(); e.stopImmediatePropagation();
    leaveOk().then(ok => { if (!ok) return; let x = t; if (!x.isConnected && t.dataset.sub) x = document.querySelector(`#subTabs .tab[data-sub="${t.dataset.sub}"]`); if (!x) return; replay = true; try { x.click(); } finally { replay = false; } });
  }, true);
  window.addEventListener('beforeunload', e => { try { if (visible() && dirty()) { e.preventDefault(); e.returnValue = ''; } } catch(_){} });

  window.CARD = { rendered, refresh, changes, dirty, partial, confirmSave, leaveOk, sync, done(){ editing = false; snap = null; } };
})();
