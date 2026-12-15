// =====================================================================
// Nemokumo proceso tipas ir formuluotės – VIENAS šaltinis puslapiams ir serverio funkcijoms.
//   process_type : 'bankrotas' | 'restrukturizavimas'
//   process_venue: 'teisminis' | 'neteisminis'  (restruktūrizavimas – tik teisminis)
// Teisinis pagrindas (JANĮ): 2 str. (bankrutuojantis juridinis asmuo – ir tada, kai procesas vykdomas ne teismo tvarka),
//   11–12 str. (bankroto procesas ne teismo tvarka; teismo klausimus sprendžia kreditorių susirinkimas),
//   28 str. 1 d. (draudimai; 7 p. – restruktūrizuojamo asmens turtas), 41–42 str. (reikalavimai), 94 ir 113 str. (eilė ir etapai).
// Teisminiam bankrotui tekstai sutampa su iki šiol naudotais. procesas.js ir proc.ts generuojami iš proc.core.js – taisyti tik jį.
// =====================================================================
function procOf(c) {
  c = c || {};
  const restr = c.process_type === 'restrukturizavimas';
  const ext = !restr && c.process_venue === 'neteisminis';
  const no = c.civil_case_no ? String(c.civil_case_no) : '';
  const P = {
    restr, ext, key: restr ? 'restr' : ext ? 'ext' : 'bankr',
    label: restr ? 'Restruktūrizavimo procesas (teisminis)' : ext ? 'Bankroto procesas ne teismo tvarka' : 'Bankroto procesas (teisminis)',
    badge: restr ? 'Restruktūrizavimas' : ext ? 'Bankrotas – ne teismo tvarka' : 'Bankrotas',
    adj: restr ? 'Restruktūrizuojama' : 'Bankrutuojanti',
    adjGen: restr ? 'Restruktūrizuojamos' : 'Bankrutuojančios',
    adjGenLc: restr ? 'restruktūrizuojamos' : 'bankrutuojančios',
    gen: restr ? 'restruktūrizavimo' : 'bankroto',
    statusEn: restr ? 'in restructuring' : 'in bankruptcy',
    procEn: restr ? 'restructuring proceedings' : ext ? 'out-of-court bankruptcy proceedings' : 'bankruptcy proceedings',
    // „Kreditorius X bankroto byloje Nr. …“
    inCase: restr ? 'restruktūrizavimo byloje' : ext ? 'bankroto procese (ne teismo tvarka)' : 'bankroto byloje',
    inCaseNo: (restr ? 'restruktūrizavimo byloje' : ext ? 'bankroto procese (ne teismo tvarka)' : 'bankroto byloje') + (no && !ext ? ' Nr. ' + no : ''),
    caseNoEn: no && !ext ? ', case No. ' + no : '',
    // dokumentas, kuriuo pradėtas procesas
    doc: ext ? 'Kreditorių susirinkimo sprendimas' : 'Teismo nutartis',
    docLc: ext ? 'kreditorių susirinkimo sprendimas' : 'teismo nutartis',
    docGen: ext ? 'kreditorių susirinkimo sprendimo' : 'teismo nutarties',
    docIns: ext ? 'kreditorių susirinkimo sprendimu' : 'teismo nutartimi',
    docEn: ext ? 'decision of the creditors\' meeting' : 'court ruling',
    docFile: ext ? 'Kreditoriu_susirinkimo_sprendimas' : 'Teismo_nutartis',
    docAbout: restr ? 'Teismo nutartis dėl restruktūrizavimo bylos iškėlimo' : ext ? 'Kreditorių susirinkimo sprendimas bankroto procesą vykdyti ne teismo tvarka' : 'Teismo nutartis dėl bankroto bylos iškėlimo',
    docAboutEn: restr ? 'Court ruling on the opening of restructuring proceedings' : ext ? 'Decision of the creditors\' meeting to conduct bankruptcy proceedings out of court' : 'Court ruling on the opening of bankruptcy proceedings',
    // kas sprendžia teismo kompetencijos klausimus
    body: ext ? 'kreditorių susirinkimas' : 'teismas',
    openedLabel: restr ? 'Restruktūrizavimo byla iškelta' : ext ? 'Bankroto procesas ne teismo tvarka pradėtas' : 'Bankroto byla iškelta',
    openedLabelEn: restr ? 'Restructuring proceedings opened' : ext ? 'Out-of-court bankruptcy proceedings started' : 'Bankruptcy proceedings opened',
    titleGen: restr ? 'RESTRUKTŪRIZAVIMO BYLOS IŠKĖLIMO' : ext ? 'BANKROTO PROCESO VYKDYMO NE TEISMO TVARKA' : 'BANKROTO BYLOS IŠKĖLIMO',
    aboutLc: restr ? 'restruktūrizavimo bylos iškėlimą' : ext ? 'bankroto proceso vykdymą ne teismo tvarka' : 'bankroto bylos iškėlimą',
    shortStatus: restr ? 'RUAB' : 'BUAB',
  };
  return P;
}

// „… teismas 2026-01-01 nutartimi iškėlė bankroto bylą X (į. k. …), civilinės bylos Nr. …. Nutartis įsiteisėjo ….“
// debtor – jau paruoštas pavadinimas su kodu (gali būti HTML); fmt – datos formatas; esc – HTML saugiklis
function procOpening(c, debtor, fmt, esc) {
  const P = procOf(c), e = esc || ((x) => String(x == null ? '' : x)), f = fmt || ((d) => String(d).slice(0, 10));
  if (P.ext) return (c.ruling_date ? f(c.ruling_date) + ' kreditorių susirinkimo sprendimu ' : 'Kreditorių susirinkimo sprendimu ') + debtor + ' bankroto procesas vykdomas ne teismo tvarka.';
  return e(c.court || 'Teismas') + ' ' + (c.ruling_date ? f(c.ruling_date) + ' nutartimi' : 'nutartimi') + ' iškėlė ' + P.gen + ' bylą ' + debtor
    + (c.civil_case_no ? ', civilinės bylos Nr. ' + e(c.civil_case_no) : '') + '.' + (c.effective_date ? ' Nutartis įsiteisėjo ' + f(c.effective_date) + '.' : '');
}
function procOpeningEn(c, debtor, courtName, fmt, esc) {
  const P = procOf(c), e = esc || ((x) => String(x == null ? '' : x)), f = fmt || ((d) => String(d).slice(0, 10));
  if (P.ext) return 'By a decision of the creditors\' meeting' + (c.ruling_date ? ' of ' + f(c.ruling_date) : '') + ', bankruptcy proceedings against ' + debtor + ' are conducted out of court.';
  return 'By its ruling of ' + (c.ruling_date ? f(c.ruling_date) : '—') + ', ' + e(courtName) + ' opened ' + P.procEn + ' against ' + debtor
    + (c.civil_case_no ? ', civil case No. ' + e(c.civil_case_no) : '') + '.' + (c.effective_date ? ' The ruling became effective on ' + f(c.effective_date) + '.' : '');
}

// JANĮ 28 str. 1 d. – draudimai (numeruotas sąrašas laiške paštu)
function procBans(c) {
  const P = procOf(c);
  const when = P.ext ? 'sprendimo bankroto procesą vykdyti ne teismo tvarka priėmimo dienos' : 'teismo nutarties iškelti nemokumo bylą įsiteisėjimo dienos';
  const until = P.restr ? ' iki teismo nutarties patvirtinti restruktūrizavimo planą arba nutraukti nemokumo bylą įsiteisėjimo dienos' : '';
  const list = [
    'vykdyti juridinio asmens finansines prievoles, neįvykdytas iki ' + when + ', įskaitant mokesčių, palūkanų ir netesybų mokėjimą',
    'išieškoti skolas iš juridinio asmens',
    'įskaityti reikalavimus, išskyrus priešpriešinius vienarūšius reikalavimus, kurie atsirado iki ' + when + ' ir kurių įskaitymas galimas pagal mokesčių įstatymuose nustatytas mokesčio permokos (skirtumo) įskaitymo nuostatas',
    'skaičiuoti netesybas ir palūkanas už juridinio asmens prievoles, atsiradusias iki ' + when,
    'nustatyti priverstinę hipoteką, servitutus, uzufruktą',
    'įkeisti turtą, suteikti garantiją, laiduoti ar kitais būdais užtikrinti kitų asmenų prievolių įvykdymą',
  ];
  if (P.restr) list.push('parduoti ar kitaip perleisti restruktūrizuojamo juridinio asmens turtą, reikalingą jo gyvybingumui išsaugoti');
  return 'Vadovaujantis JANĮ ' + (P.ext ? '12 ir 28 straipsniais' : '28 straipsniu') + ', nuo ' + when + until + ' draudžiama:\n'
    + list.map((x, i) => (i + 1) + ') ' + x + (i === list.length - 1 ? '.' : ';')).join('\n');
}

// Šablonų (Word, sutarčių), kuriuose bankroto formuluotės įrašytos tiesiai tekste, pritaikymas. Teisminiam bankrotui – nekeičiama.
function procFix(c, text) {
  const P = procOf(c); let t = String(text == null ? '' : text);
  if (P.key === 'bankr') return t;
  if (P.restr) {
    const R = [['Bankrutuojanči', 'Restruktūrizuojam'], ['bankrutuojanči', 'restruktūrizuojam'], ['BANKRUTUOJANČI', 'RESTRUKTŪRIZUOJAM']];
    // bankrutuojančios → restruktūrizuojamos, bankrutuojančiai → restruktūrizuojamai, bankrutuojančią → restruktūrizuojamą
    for (const [a, b] of R) t = t.split(a).join(b);
    return t.replace(/Bankrutuojanti/g, 'Restruktūrizuojama').replace(/bankrutuojanti/g, 'restruktūrizuojama').replace(/BANKRUTUOJANTI/g, 'RESTRUKTŪRIZUOJAMA')
      .replace(/Bankroto(?= (byl|proces|procedūr|administr))/g, 'Restruktūrizavimo').replace(/bankroto(?=\)? ?(byl|proces|procedūr|administr))/g, 'restruktūrizavimo').replace(/BANKROTO(?= (BYL|PROCES|PROCEDŪR))/g, 'RESTRUKTŪRIZAVIMO')
      .replace(/(^|[^A-ZĄČĘĖĮŠŲŪŽ])BUAB(?![A-ZĄČĘĖĮŠŲŪŽ])/g, '$1RUAB');
  }
  // ne teismo tvarka: sakinys apie bylos iškėlimą, nuorodos į nutartį
  const D = '(\\d{4}-\\d{2}-\\d{2})';
  t = t.replace(new RegExp('^\\s*' + D + ' nutartimi .{0,80}?iškėlė bankroto bylą \\(c\\. ?b\\. Nr\\.[^)]*\\) (.+?toliau – Bendrovė\\))\\.'), '$1 kreditorių susirinkimo sprendimu $2 bankroto procesas vykdomas ne teismo tvarka.')
    .replace(new RegExp('^.{0,60}?' + D + ' nutartimi iškėlė bankroto bylą \\(civilinė byla Nr\\.[^)]*\\) (.+?\\))\\.'), '$1 kreditorių susirinkimo sprendimu $2 bankroto procesas vykdomas ne teismo tvarka.')
    .replace(/ ?Nutartis įsiteisėjo \d{4}-\d{2}-\d{2}\./g, '');
  const court = String((c && c.court) || '').trim();
  if (court) { const q = court.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    t = t.replace(new RegExp(q + ' ' + D + ' nutartimi', 'g'), '$1 kreditorių susirinkimo sprendimu').replace(new RegExp(D + ' ' + q + ' nutartis', 'g'), '$1 kreditorių susirinkimo sprendimas'); }
  return t.replace(new RegExp('  ' + D + ' nutartimi', 'g'), ' $1 kreditorių susirinkimo sprendimu').replace(/Dėl +(\d{4}-\d{2}-\d{2}) nutartimi/g, 'Dėl $1 kreditorių susirinkimo sprendimu')
    .replace(/bankroto bylos iškėlimo įsiteisėjimo dien/g, 'sprendimo bankroto procesą vykdyti ne teismo tvarka priėmimo dien')
    .replace(/nutarties iškelti bankroto bylą įsiteisėjimo dien/g, 'sprendimo bankroto procesą vykdyti ne teismo tvarka priėmimo dien')
    .replace(/iškelta nemokumo \(bankroto\) byla/g, 'bankroto procesas vykdomas ne teismo tvarka')
    .replace(/pirmiau nurodytą teismo nutartį/g, 'pirmiau nurodytą kreditorių susirinkimo sprendimą')
    .replace(/teismo nutarties dėl nemokumo bylos iškėlimo kopija/g, 'kreditorių susirinkimo sprendimo kopija')
    .replace(/bankroto bylos administravimo/g, 'bankroto proceso administravimo');
}

// „{{nutartis}}“ – kuo paskirtas administratorius / pradėtas procesas (įnagininkas)
function procRulingRef(c) {
  if (procOf(c).ext) return (c.ruling_date ? c.ruling_date + ' ' : '') + 'kreditorių susirinkimo sprendimu';
  return (c.court || 'teismo') + ' ' + (c.ruling_date ? c.ruling_date + ' ' : '') + 'nutartimi' + (c.civil_case_no ? ' civilinėje byloje Nr. ' + c.civil_case_no : '');
}

// Kurių kortelės duomenų trūksta pranešimams
function procMissing(c, withDeadline) {
  const P = procOf(c), m = [];
  if (withDeadline && !c.creditor_claim_deadline) m.push('reikalavimų pateikimo terminas');
  if (!P.ext && !c.court) m.push('teismas');
  if (!c.ruling_date) m.push(P.ext ? 'kreditorių susirinkimo sprendimo data' : 'nutarties data');
  if (!P.ext && !c.civil_case_no) m.push('civilinės bylos Nr.');
  return m;
}

if (typeof window !== 'undefined') Object.assign(window, { procOf, procOpening, procOpeningEn, procBans, procFix, procRulingRef, procMissing });
