// ===== JÁTÉKMOTOR ÉS FELÜLET =====
// ---- motor (felület nélkül is futtatható, a szimuláció ezt használja) ----
const KULCS = 'varosalapitok-v1', MAXEP = 3; // MAXEP: fejlődő város építési kerete, lásd Motor.maxEp
const ELHAGYHATO = ['haz', 'fogado', 'lerakat', 'pek', 'kovacs', 'takacs', 'timar', 'cehhaz', 'iskola', 'kolostor', 'soraktar', 'borhaz', 'penzvero', 'bankhaz', 'posztocsarnok', 'heringraktar'];
const CIMEK = {
  erdely: ['Szabad királyi város', 'a város földesura maga a király, ügyeit pedig a polgárok intézik.'], duna: ['Szabad királyi város', 'a város földesura maga a király, ügyeit pedig a polgárok intézik.'],
  banya: ['Szabad királyi bányaváros', 'a város a király védelme alatt áll, a bányák hasznából a polgárok is részesülnek.'], italia: ['Virágzó városállam', 'a császár főségét csak névleg ismeri el, saját törvényei szerint él, és a környéket is uralja.'],
  flandria: ['Nagy posztóváros', 'a gróf kiváltságlevelei alapján önállóan intézi ügyeit, és posztóját egész Európában keresik.'], hanza: ['Hanzaváros', 'a tanács önállóan kormányoz, és szövetséges városokkal együtt védi kereskedőit.']
};
const ALLAPOT = { fejlodik: 'Fejlődik', megrekedt: 'Megrekedt', hanyatlik: 'Hanyatlik' };
const szorit = (x, a, b) => Math.min(b, Math.max(a, x));
const Motor = {
  uj(nev, osztaly, varos) { return { v: 1, nev, osztaly, varos, ch: 0, fz: 0, penz: 56, elelem: 46, nep: 300, eleg: 50, onk: 8, ep: [], fal: false, kiv: [], jel: [], kor: 0, hely: '', tuz: '', jarvany: '', arum: false, val: {}, tud: 0, tudMax: 0, dont: 0, dontMax: 0, hp: 0, hpMax: 0, epdb: 0, baj: 0, elh: [], rosszh: [], videk: '', got: false, sors: Object.fromEntries(Object.keys(ESEMENYEK).map(c => [c, (Math.random() * ESEMENYEK[c].length) | 0])), zq: ZARO.map((_, i) => [Math.random(), i]).sort((a, b) => a[0] - b[0]).slice(0, 5).map(x => x[1]), kezd: Date.now() }; },
  hat(S, h) { const d = {}; for (const k in h) { const e = S[k]; S[k] = k === 'penz' ? Math.max(0, e + h[k]) : k === 'nep' ? Math.max(120, Math.round(e + h[k])) : szorit(e + h[k], 0, 100); d[k] = S[k] - e; } return d; },
  van: (S, t) => t === 'fal' ? S.fal : S.ep.some(e => e[0] === t),
  videkVal(S, k) { if (S.videk) return; S.videk = k; Motor.hat(S, VIDEK[k].kezd); },
  // a fejezet ebben a játékban sorsolt eseménye
  esem(S, c) { const ve = VIDEKESEM[S.videk]; if (ve && ve.ch === c) return ve; const l = ESEMENYEK[c]; if (!l) return FEJEZET[c].esemeny; const e = l[(S.sors && S.sors[c]) | 0] || l[0], v = S.val['3d']; return e.ceh && v && !FEJEZET[3].dontes.o.some(o => o.t === v.t && o.kiv) ? l[0] : e; },
  alapkar(S, e) { const k = S.ch + 'e0'; if (S.val[k] || !e.tipus) return S.val[k]; const g = Motor.van(S, 'magtar'); return (S.val[k] = e.tipus === 'ehseg' ? { g, m: g ? 'A magtár tartaléka enyhíti a bajt.' : 'Nincs magtár, így tartalék sincs.', d: Motor.hat(S, { elelem: g ? -10 : -24 }) } : { g, m: g ? 'A magtár szárazon maradt, a gabona nagy része megmenekült.' : 'A parti raktárakban tárolt gabona elázott.', d: Motor.hat(S, { elelem: g ? -5 : -13, penz: -5 }) }); },
  valaszt(S, kulcs, o, erv) { // döntés vagy esemény; erv: a választott indoklás
    if (S.val[kulcs]) return; const d = Motor.hat(S, o.h || {}); const ervOk = !erv || erv.a === o.q; S.dont += ervOk ? o.q : Math.max(0, o.q - 1); S.dontMax += 2; S.baj = o.q === 0 ? S.baj + 1.1 : o.q === 1 ? S.baj + 0.2 : Math.max(0, S.baj - 0.8); S.val[kulcs] = { t: o.t, d }; if (erv) S.val[kulcs].erv = { t: erv.t, ok: ervOk, m: erv.m || '' };
    if (o.kiv) S.kiv.push(o.kiv); if (o.jel) S.jel.push(o.jel); if (o.kor) S.kor += o.kor; if (o.kiv === 'Árumegállító jog') S.kor += 4;
    if (kulcs === '0d') S.hely = o.c; if (kulcs === '4d') S.tuz = o.c || ''; if (kulcs === '7d') S.jarvany = o.c || '';
  },
  // A város állapota: a rossz döntések terhe (baj), az elégedetlenség és az éhezés együtt dönti el
  allapot(S) { const t = S.baj + (S.eleg < 35 ? 1 : 0) + (S.elelem < 20 ? 1 : 0); return t >= 2.1 ? 'hanyatlik' : t >= 1.1 ? 'megrekedt' : 'fejlodik'; },
  maxEp: S => ({ fejlodik: 3, megrekedt: 2, hanyatlik: 1 })[Motor.allapot(S)],
  epithet(S, t) { const e = EPULET[t]; if (e.videk && e.videk !== S.videk) return 'Más vidék'; if (e.ch > S.ch) return 'Később'; if (!e.tobb && Motor.van(S, t)) return 'Már áll'; if (S.epdb >= Motor.maxEp(S)) return 'Betelt'; if (S.penz < e.ar) return 'Kevés pénz'; if (t !== 'fal' && !TELEK.some(k => Motor.szabad(S, k.id) && Motor.helyes(t, k))) return 'Nincs telek'; return ''; },
  szabad: (S, id) => !S.ep.some(e => e[1] === id),
  helyes(t, k) { const e = EPULET[t]; return e.csak ? e.csak.includes(k.n) : k.n !== 'kozep'; },
  epit(S, t, id) {
    const e = EPULET[t]; Motor.hat(S, { penz: -e.ar }); S.epdb++; let itel = '', ok = '', h = { ...e.most }; const al = Motor.allapot(S); if (h.nep && al !== 'fejlodik') { h.nep = al === 'megrekedt' ? Math.round(h.nep / 2) : 0; ok = al === 'megrekedt' ? 'A rossz hírek miatt a házaknak csak a fele telik meg.' : 'A házak üresen maradnak: hanyatló városba senki sem költözik.'; }
    if (t === 'fal') S.fal = true; else { const n = TELEK.find(k => k.id === id).n; S.ep.push([t, id]);
      const merheto = e.jo && !(e.csak && e.csak.length === e.jo.length); if (merheto) S.hpMax += 2;
      if (e.jo && e.jo.includes(n)) { itel = 'jo'; ok = e.joOk; h.eleg = (h.eleg || 0) + 2; if (merheto) S.hp += 2; }
      else if (e.rossz && e.rossz.includes(n)) { itel = 'rossz'; ok = e.rosszOk; h.eleg = (h.eleg || 0) - 9; S.baj += 0.5; S.rosszh.push([t, n]); }
      else if (e.jo) { itel = 'semleges'; ok = 'Működik, de nem ez a legelőnyösebb hely. Jobb választás lett volna: ' + e.jo.map(x => NEGYED[x].nev.toLowerCase()).join(' vagy ') + '.'; S.hp += 1; } }
    return { d: Motor.hat(S, h), itel, ok };
  },
  esemeny(S, tipus) { // döntés nélküli események; eredmény: szöveg és hatás
    const k = S.ch + 'e'; if (S.val[k]) return S.val[k]; let r;
    if (tipus === 'tuz') { let e = 3; const m = []; if (S.tuz === 'cserep') { e -= 2; m.push('A cseréptetők lassították a lángokat.'); } if (S.tuz === 'or') { e -= 1; m.push('Az éjjeliőr időben kongatta a harangot.'); } if (Motor.van(S, 'kut')) { e -= 0.5; m.push('A közkútból vödörlánc indult.'); } if (e >= 2) m.push('A zsúptetőkön végigfutott a tűz, egész utcasor pusztult el.');
      r = { szint: e, m, d: Motor.hat(S, { nep: -45 * e, eleg: -5 * e, penz: -Math.round(6 * e) }) }; }
    if (tipus === 'ostrom') { const f = S.fal, g = Motor.van(S, 'magtar'); r = { jo: f, m: [f ? 'A kapuk bezárultak, a céhek elfoglalták tornyaikat. Két hét után az ostromlók elvonultak.' : 'Fal nélkül a várost semmi sem védte. A fegyveresek kifosztották a raktárakat, és váltságdíjat követeltek.', g ? 'A magtár tartaléka kitartott.' : 'Tartalék nélkül gyorsan fogyott az élelem.'], d: Motor.hat(S, f ? { eleg: 5, onk: 4, penz: -4, elelem: g ? -3 : -11 } : { penz: -24, nep: -90, eleg: -12, elelem: g ? -8 : -16 }) }; }
    if (tipus === 'pestis') { let a = 38; const m = []; if (S.jarvany === 'karanten') { a -= 12; m.push('Az elkülönítés lassította a terjedést.'); } if (S.jarvany === 'zar') { a -= 6; m.push('A zárt kapuk késleltették a járványt.'); } if (Motor.van(S, 'ispotaly')) { a -= 5; m.push('Az ispotályban ápolták és elkülönítették a betegeket.'); } if (S.ep.some(e => e[0] === 'timar' && e[1][0] === 'f')) { a += 3; m.push('A szennyezett folyóvíz tovább gyengítette a lakókat.'); } if (S.elelem < 25) { a += 5; m.push('Az éhezők könnyebben megbetegedtek.'); } if (!m.length) m.push('A városnak nem volt mivel védekeznie.');
      r = { arany: a, m, d: Motor.hat(S, { nep: -Math.round((S.nep * a) / 100), eleg: -Math.round(a / 3), penz: -8 }) }; }
    S.val[k] = r; return r;
  },
  merleg(S) {
    const k = S.ch + 'm'; if (S.val[k]) return S.val[k]; const s = []; let p = 0, e = 0, g = 0; const al = Motor.allapot(S), V = VIDEK[S.videk];
    const ado = Math.round(S.nep / 42); p += ado; s.push(['Polgárok adója', ado, 'penz']);
    let mp = 0; for (const [t, id] of S.ep) { if (S.elh.includes(id)) continue; const q = EPULET[t].kor, x = V && V.bonus[t] || {}; mp += (q.penz || 0) + (x.penz || 0); e += (q.elelem || 0) + (x.elelem || 0); g += q.eleg || 0; } p += mp; if (mp) s.push(['Piac, műhelyek, bérletek', mp, 'penz']);
    if (S.kor) { p += S.kor; s.push(['Kereskedelmi jogok', S.kor, 'penz']); }
    if (V) { const v = V.kor; if (v.penz) { p += v.penz; s.push([V.nev + ' adottságai', v.penz, 'penz']); } e += v.elelem || 0; g += v.eleg || 0; } if (S.hely === 'rev') { p += 2; s.push(['Révvám', 2, 'penz']); } if (S.hely === 'tajhatar') e += 3; if (S.hely === 'puspok') g += 2;
    if (al !== 'fejlodik') { const v = -Math.round(p * (al === 'megrekedt' ? 0.35 : 0.6)); p += v; s.push([al === 'megrekedt' ? 'Elmaradó kereskedők' : 'Pangó piac, bezárt műhelyek', v, 'penz']); if (al === 'hanyatlik') g -= 4; } const fogy = Math.round(S.nep / 85), termes = 5 + e; s.push(['Termés és ellátás', termes, 'elelem'], ['A lakosság fogyasztása', -fogy, 'elelem']);
    if (S.elelem + termes - fogy < 20) { g -= 8; s.push(['Éhezés miatti elégedetlenség', -8, 'eleg']); }
    if (g) s.push(['Városi közösség', g, 'eleg']);
    const nov = al === 'hanyatlik' ? -Math.round(S.nep * 0.14) : al === 'megrekedt' ? 0 : S.eleg >= 40 && S.elelem >= 25 ? Math.round(S.nep * 0.05 + (S.eleg - 35) * 1.2) : -Math.round(S.nep * 0.05); if (nov) s.push([nov >= 0 ? 'Betelepülők' : 'Elvándorlók', nov, 'nep']);
    const d = Motor.hat(S, { penz: p, elelem: termes - fogy, eleg: g, nep: nov }); let bezar = '', nyit = '';
    if (al === 'hanyatlik') { const l = S.ep.filter(([t, id]) => ELHAGYHATO.includes(t) && !S.elh.includes(id)); if (l.length) { const [t, id] = l[l.length - 1]; S.elh.push(id); bezar = t; } }
    else if (al === 'fejlodik' && S.elh.length) { const id = S.elh.pop(); nyit = S.ep.find(x => x[1] === id)[0]; }
    return (S.val[k] = { s, d, al, bezar, nyit });
  },
  fazisok(ch) {
    if (ch >= FEJEZET.length) return ['zaro', 'vege']; const f = FEJEZET[ch], l = ch ? ['be'] : ['videk', 'be']; if (f.forras) l.push('forras'); if (f.sorrend) l.push('sorrend'); if (f.parosit) l.push('parosit'); l.push('dontes'); if (f.stilus) l.push('stilus', 'stilusfel'); if (f.forrasUtan) l.push('forrasUtan'); l.push('epit'); if (f.esemeny) l.push('esemeny'); f.kerdes.forEach((_, i) => l.push('kerdes' + i)); l.push('merleg'); return l;
  },
  ertekel(S) {
    const tud = S.tudMax ? S.tud / S.tudMax : 0, dont = S.dontMax ? S.dont / S.dontMax : 0, hp = S.hpMax ? S.hp / S.hpMax : 0;
    const varos = szorit((szorit(S.nep / 1200, 0, 1) * 25 + S.eleg * 0.25 + S.onk * 0.25 + (S.elelem >= 25 ? 10 : S.elelem * 0.4) + szorit(S.penz / 60, 0, 1) * 15) / 100, 0, 1), al = Motor.allapot(S), epites = (varos * 0.7 + hp * 0.3) * ({ fejlodik: 1, megrekedt: 0.7, hanyatlik: 0.4 })[al];
    const ossz = Math.round((tud * 0.5 + dont * 0.25 + epites * 0.25) * 100); let cim, le;
    if (al === 'hanyatlik') { cim = S.nep < 260 ? 'Elnéptelenedő település' : 'Hanyatló város'; le = 'A rossz döntések következményei összeadódtak: a kereskedők elkerülik a várost, a műhelyek bezárnak, a lakók elvándorolnak.'; }
    else if (al === 'megrekedt') { cim = 'Megrekedt város'; le = 'A város fennmaradt, de nem fejlődik: több elhibázott döntés elriasztotta a betelepülőket és a kereskedőket.'; }
    else if (S.onk >= 58 && S.fal && S.eleg >= 35) { const c = CIMEK[S.videk] || CIMEK.duna; cim = c[0]; le = 'Fal, választott vezetés, saját bíráskodás: ' + c[1]; }
    else if (S.onk < 34) { cim = !S.videk || VIDEK[S.videk].magyar ? 'Mezőváros' : 'Földesúri város'; le = 'A település él és kereskedik, de önkormányzata gyenge: a földesúr akarata többet számít a tanács szavánál.'; }
    else { cim = 'Kiváltságos polgárváros'; le = S.fal ? 'Erős piac és működő tanács jellemzi, a teljes önkormányzathoz azonban még hiányzik néhány jog vagy a polgárok támogatása.' : 'Működő tanácsa van, de fal nélkül nem számít teljes értékű városnak.'; }
    return { tud, dont, epites, ossz, cim, le, al };
  }
};

if (typeof document !== 'undefined') {
  const $ = id => document.getElementById(id), esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const csendes = matchMedia('(prefers-reduced-motion:reduce)').matches;
  let S = null, D3 = null, epitTip = null, epitHely = null, epitUzen = null, demo = true;
  const IK = {
    penz: '<ellipse cx="12" cy="7" rx="8" ry="3.5"/><path d="M4 7v9c0 2 3.6 3.6 8 3.6s8-1.600 8-3.600V7M4 11.500c0 2 3.600 3.500 8 3.500s8-1.500 8-3.500"/>', elelem: '<path d="M12 21V8M12 8c0-3 0-4 0-5M12 11c-3 0-5-2-5-5 3 0 5 2 5 5zM12 11c3 0 5-2 5-5-3 0-5 2-5 5zM12 17c-3 0-5-2-5-5 3 0 5 2 5 5zM12 17c3 0 5-2 5-5-3 0-5 2-5 5z"/>',
    nep: '<circle cx="9" cy="8" r="3.400"/><path d="M2.500 20c0-4 2.800-6.500 6.500-6.500s6.500 2.500 6.500 6.500M15 5a3.400 3.400 0 0 1 0 6.300M17.500 13.800c2.500.8 4 3 4 6.200"/>', eleg: '<path d="M12 20S3.500 15 3.500 9A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 8.500 2c0 6-8.500 11-8.500 11z"/>', onk: '<path d="M6 3h12v10H6zM9 6.500h6M9 9.500h4"/><circle cx="12" cy="17" r="3.500"/>'
  };
  const ST = { penz: 'Kincstár', elelem: 'Élelem', nep: 'Lakosok', eleg: 'Elégedettség', onk: 'Önkormányzat' }, EGY = { penz: ' márka' };
  const svg = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const jelz = (k, v) => `<li class="${v < 0 ? 'm' : 'p'}">${ST[k]} ${v > 0 ? '+' : '−'}${Math.abs(Math.round(v))}</li>`;
  const chipek = d => { const l = Object.entries(d || {}).filter(([, v]) => Math.round(v)); return l.length ? `<ul class="chip">${l.map(([k, v]) => jelz(k, v)).join('')}</ul>` : ''; };
  const hir = t => { $('hir').textContent = ''; setTimeout(() => ($('hir').textContent = t), 60); };
  const ment = () => { try { localStorage.setItem(KULCS, JSON.stringify(S)); } catch (_) {} };
  const betolt = () => { try { const s = JSON.parse(localStorage.getItem(KULCS)); if (s && s.v === 1 && Number.isInteger(s.ch) && s.ch >= 0 && s.ch <= FEJEZET.length && Array.isArray(s.ep) && s.ep.every(e => EPULET[e[0]] && TELEK.some(t => t.id === e[1])) && Array.isArray(s.kiv) && s.val && ['penz', 'elelem', 'nep', 'eleg', 'onk', 'tud', 'dont', 'fz'].every(k => Number.isFinite(s[k])) && s.fz < Motor.fazisok(s.ch).length + 1) { s.baj = Number.isFinite(s.baj) ? s.baj : 0; s.elh = Array.isArray(s.elh) ? s.elh : []; s.rosszh = Array.isArray(s.rosszh) ? s.rosszh : []; if (!('videk' in s)) { s.videk = ''; if (s.ch === 0) s.fz++; } if (s.videk && !VIDEK[s.videk]) s.videk = ''; if (!('got' in s)) { s.got = s.ch > 5 || (s.ch === 5 && s.fz >= 3); if (s.ch === 5 && s.fz >= 3) s.fz += 2; if (s.ch === 6 && s.fz > 2) s.fz--; } return s; } } catch (_) {} return null; };
  // állandó keverés kérdésenként, hogy újratöltéskor se változzon a sorrend
  const kever = (n, mag) => { let h = 2166136261; for (const c of mag + (S ? S.kezd % 9973 : '')) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; const a = [...Array(n).keys()]; for (let i = n - 1; i > 0; i--) { h = (Math.imul(h, 1103515245) + 12345) >>> 0; const j = (h >>> 8) % (i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  let zar = 0; const egyszer = f => e => { if (e && e.repeat) return; const t = performance.now(); if (t - zar < 260) return; zar = t; f(e); };

  // ---- 3D színpad ----
  try { D3 = makeSzinpad($('vaszon'), { csendes }); } catch (e) { console.warn('WebGL nem érhető el, a játék 3D nélkül fut.', e); }
  const sz = (nev, ...a) => { if (D3) return D3[nev](...a); };
  const KEP = [{ x: 0, z: 12, tav: 62, pol: 1.12, az: 0.5 }, { x: 0, z: -4, tav: 58, pol: 1.02, az: -0.5 }, { x: 0, z: -14, tav: 50, pol: 1.05, az: 2.7 }, { x: 14, z: 2, tav: 44, pol: 1.0, az: 0.9 }, { x: 0, z: -8, tav: 72, pol: 1.05, az: 2.2 }, { x: 0, z: 0, tav: 38, pol: 1.08, az: 0.35 }, { x: 0, z: 20, tav: 62, pol: 1.14, az: 0.2 }, { x: 0, z: -4, tav: 70, pol: 0.95, az: -0.9 }];
  function szinkron() {
    if (!D3) return; D3.stil(S.videk); D3.gotika(S.got); D3.torol(); if (S.hely) D3.helyszin(S.hely); if (S.tuz === 'cserep') D3.cserep(true); for (const [t, id] of S.ep) D3.epit(t, id, true); if (S.fal) D3.falEpit(true); S.elh.forEach(id => D3.romos(id, true)); vilag(true); D3.nepesseg(S.nep, true);
  }
  function vilag() { if (!D3) return; const f = FEJEZET[S.ch]; const al = Motor.allapot(S); D3.feny(al === 'hanyatlik' ? 'komor' : f ? f.feny : 'unnep'); D3.elet({ fejlodik: 1, megrekedt: 0.6, hanyatlik: 0.3 }[al]); if (S.ch >= 1) D3.szekerek(true); if (S.ch >= 2) D3.burkol(); if (S.ch >= 3) D3.hidEpit(); if (S.ch >= 6) D3.hajozas(); D3.vasar(al !== 'hanyatlik' && (!f || !!f.vasar)); D3.bekes(S.ch !== 7); }
  function demoVaros() {
    if (!D3) return; D3.stil(''); D3.gotika(true); D3.torol(); D3.cserep(true); D3.helyszin('puspok');
    for (const [t, i] of [['piac', 'k0'], ['templom', 't1'], ['varoshaza', 't3'], ['cehhaz', 't4'], ['iskola', 't2'], ['haz', 'r1'], ['lerakat', 'r2'], ['haz', 'r3'], ['fogado', 'g2'], ['haz', 'r4'], ['kovacs', 'm1'], ['takacs', 'm2'], ['pek', 'm3'], ['haz', 'm4'], ['haz', 'c1'], ['kolostor', 'c3'], ['haz', 'c2'], ['ispotaly', 'g1'], ['malom', 'f1'], ['timar', 'a2'], ['haz', 'r5'], ['kut', 'r6'], ['magtar', 'c4']]) D3.epit(t, i, true);
    D3.falEpit(true); D3.burkol(); D3.hidEpit(); D3.hajozas(); D3.szekerek(true); D3.nepesseg(2600, true); D3.vasar(true); D3.feny('delutan', true); D3.repul({ x: -8, y: 1, z: 2, tav: 74, pol: 1.13, az: 0.5 }, 0.01);
  }

  // ---- fejléc ----
  let elozo = null;
  function fejlec() {
    $('hVaros').textContent = S.varos; const f = FEJEZET[Math.min(S.ch, FEJEZET.length - 1)]; if (Object.keys(ESEMENYEK).every(c => +c !== S.ch)) sz('arviz', false); $('hEv').textContent = S.ch >= FEJEZET.length ? '1355' : f.ev;
    const al = Motor.allapot(S); $('hAl').textContent = ALLAPOT[al]; $('hAl').className = al;
    $('stat').innerHTML = Object.keys(ST).map(k => { const v = Math.round(S[k]), d = elozo ? v - elozo[k] : 0; return `<li title="${ST[k]}">${svg(IK[k])}<span class="n">${ST[k]}</span><span class="rejt">${ST[k]}: </span><strong>${v.toLocaleString('hu-HU')}</strong>${d ? `<span class="v ${d < 0 ? 'm' : ''}" aria-hidden="true">${d > 0 ? '+' : '−'}${Math.abs(d)}</span>` : ''}</li>`; }).join('');
    elozo = Object.fromEntries(Object.keys(ST).map(k => [k, Math.round(S[k])]));
    $('ut').innerHTML = FEJEZET.map((x, i) => `<li class="${i < S.ch ? 'k' : i === S.ch ? 'm' : ''}" title="${x.ev}: ${x.cim}"><span class="rejt">${x.cim}${i < S.ch ? ' (kész)' : i === S.ch ? ' (jelenlegi)' : ''}</span></li>`).join('');
  }

  // ---- panel ----
  function panel({ al, cim, test, gombok = [] }, fokusz = true) {
    $('pAl').textContent = al; $('pCim').textContent = cim; $('ptest').innerHTML = test; $('plab').innerHTML = ''; $('plab').hidden = !gombok.length;
    for (const g of gombok) { const b = document.createElement('button'); b.className = g.mel ? 'mel' : 'fo'; b.textContent = g.t; b.disabled = !!g.tilt; b.onclick = egyszer(g.f); if (g.id) b.id = g.id; $('plab').append(b); }
    lecsuk(false); if (fokusz) { $('ptest').scrollTop = 0; $('pCim').focus({ preventScroll: true }); }
  }
  function lecsuk(le) { $('panel').classList.toggle('le', le); $('gLe').setAttribute('aria-expanded', !le); $('gLe').setAttribute('aria-label', le ? 'Panel kinyitása' : 'Panel lecsukása'); $('gLe').firstElementChild.style.transform = le ? 'rotate(180deg)' : ''; $('ptest').inert = $('plab').inert = le; takar(); }
  $('gLe').onclick = () => lecsuk(!$('panel').classList.contains('le'));
  function takar() { if (!D3) return; if ($('panel').hidden) return D3.takaras(0, 0); if (innerWidth > 760) D3.takaras($('panel').offsetWidth + 14, 0); else D3.takaras(0, $('panel').classList.contains('le') ? 64 : innerHeight * 0.5); }
  addEventListener('resize', takar);

  const kovetkezo = () => { epitTip = epitHely = epitUzen = null; sz('jelol'); sz('elonezet'); S.fz++; if (S.fz >= Motor.fazisok(S.ch).length) { S.ch++; S.fz = 0; S.epdb = 0; vilag(); if (S.ch < FEJEZET.length) sz('repul', KEP[S.ch], 3.6); else sz('repul', { x: 0, z: 0, tav: 82, pol: 1.02, az: 0.6 }, 4); } ment(); mutat(); };
  const TOV = { t: 'Tovább', f: kovetkezo };
  const forrasLab = h => `<p>Tartalmi átirat, nem szó szerinti idézet. Forrás: <a href="${FORRAS[h][1]}" target="_blank" rel="noopener">${esc(FORRAS[h][0])}</a></p>`;

  // feleletválasztós kérdés: első próbára 2, másodikra 1 pont
  function kerdesHtml(kulcs, q) {
    const v = S.val[kulcs] || { r: [] }, kesz = v.kesz, sor = kever(q.o.length, q.k);
    return `<h3 id="kk">${esc(q.k)}</h3><div class="val" role="group" aria-labelledby="kk">${sor.map(i => `<button data-v="${i}" class="${kesz && i === q.j ? 'ok' : v.r.includes(i) ? 'no' : ''}" ${kesz || v.r.includes(i) ? 'disabled' : ''}>${esc(q.o[i])}</button>`).join('')}</div>` +
      (kesz ? `<div class="fv ${v.p ? 'jo' : 'q0'}"><strong class="c">${v.p === 2 ? 'Helyes, elsőre' : v.p === 1 ? 'Helyes, másodikra' : 'Ezúttal nem sikerült'}</strong>${q.m ? `<p>${esc(q.m)}</p>` : ''}</div>` : v.r.length ? '<div class="fv q1"><p>Ez nem jó válasz. Még egy próbálkozása van.</p></div>' : '');
  }
  function kerdesKot(kulcs, q, ujra) {
    $('ptest').querySelectorAll('[data-v]').forEach(b => (b.onclick = egyszer(() => {
      const v = S.val[kulcs] || (S.val[kulcs] = { r: [] }), i = +b.dataset.v; if (v.kesz) return;
      if (i === q.j) { v.kesz = true; v.p = v.r.length ? 1 : 2; } else { v.r.push(i); if (v.r.length >= Math.min(2, q.o.length - 1)) { v.kesz = true; v.p = 0; } }
      if (v.kesz) { S.tud += v.p; S.tudMax += 2; } ment(); hir(v.kesz ? (v.p ? 'Helyes válasz.' : 'Helytelen válasz.') + ' ' + (q.m || '') : 'Nem jó válasz, még egyszer próbálhatja.'); ujra(); gorget(); const c = $('plab').querySelector('button:not(:disabled)') || $('ptest').querySelector('[data-v]:not(:disabled)'); c && c.focus({ preventScroll: true });
    })));
  }
  const gorget = () => { const u = $('ptest').lastElementChild; u && u.scrollIntoView({ block: 'nearest', behavior: csendes ? 'auto' : 'smooth' }); };
  const ITEL = ['Kockázatos döntés', 'Vegyes következmények', 'Erős döntés'];
  // a vidék ura kerül a „király” helyére; a konkrét történelmi utalásokat nem írja át
  const ur = t => { const V = VIDEK[S && S.videk]; return !V || V.magyar || /Pest|Buda|Visegrád|Magyar|angol/.test(t) ? t : t.replace(/király/g, V.ur).replace(/Király/g, V.ur[0].toUpperCase() + V.ur.slice(1)); };
  const vidLab = c => { const V = VIDEK[S.videk], n = V && V.jegyzet[c]; return n ? `<div class="fv vid"><strong class="c">${V.nev}</strong><p>${n}</p></div>` : ''; };
  // városlakó arcképe; kedv: 1 örül, 0 közömbös, -1 elégedetlen
  const RUHA = [['#173f7a', '#ffc62e'], ['#b3202c', '#f1ead9'], ['#3f7f4f', '#d8c9a8'], ['#7a5b3e', '#b09a78']];
  const KALAP = ['<path d="M14 24c0-12 8-17 18-17s18 5 18 17z" fill="#b3202c"/><rect x="11" y="21" width="42" height="7" rx="3.500" fill="#7d1520"/><circle cx="45" cy="14" r="3" fill="#ffc62e"/>', '<path d="M15 25c-1-11 7-17 17-17s18 6 17 17l-4-2H19z" fill="#f1ead9"/><path d="M15 24h34v5H15z" fill="#d8c9a8"/>', '<path d="M16 26c0-10 6-15 16-15 8 0 20 4 25 10-4 3-8 3-10 5z" fill="#2f6a40"/><path d="M48 16l9-11-2 13z" fill="#e0a526"/>', '<path d="M8 27c6-3 10-5 12-9 3-7 21-7 24 0 2 4 6 6 12 9-12 4-36 4-48 0z" fill="#c9a95a"/><path d="M19 20h26v3H19z" fill="#8a6a35"/>'];
  const arc = (i, k = 0) => `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="32" fill="#cfe0f5"/><path d="M8 64c0-13 10-18 24-18s24 5 24 18z" fill="${RUHA[i][0]}"/><path d="M25 46l7 8 7-8z" fill="${RUHA[i][1]}"/><path d="M27 40h10v8q-5 4-10 0z" fill="#d99f74"/><ellipse cx="32" cy="32" rx="12.500" ry="14" fill="#efbf95"/>${i === 1 ? '<path d="M20 33c0 13 5 17 12 17s12-4 12-17c-2 6-6 7-12 7s-10-1-12-7z" fill="#8a5a34"/>' : i === 3 ? '<path d="M22 38c3 8 17 8 20 0-2 11-18 11-20 0z" fill="#9c8a72"/>' : ''}${KALAP[i]}<circle cx="27" cy="32" r="1.700" fill="#2b1d14"/><circle cx="37" cy="32" r="1.700" fill="#2b1d14"/>${k < 0 ? '<path d="M23.500 27l6 2M40.500 27l-6 2" stroke="#4a2f1d" stroke-width="1.800"/>' : ''}<path d="${k > 0 ? 'M26.500 38q5.500 6 11 0' : k < 0 ? 'M27 41.500q5-4.500 10 0' : 'M28 39.500h8'}" stroke="#7d2a20" stroke-width="2" fill="none" stroke-linecap="round"/></svg>`;
  const KEDV = { 1: 'örül', 0: 'közömbös', '-1': 'elégedetlen' };
  let beszel = 0;
  const hangLab = h => `<div class="lak"><p>A lakók véleménye <span>(kitalált megszólalások)</span></p><div class="ark" role="group" aria-label="Városlakók">${LAKOK.map((n, i) => `<button data-l="${i}" aria-pressed="${i === beszel}">${arc(i)}<span>${n}</span></button>`).join('')}</div><blockquote id="szo" class="l${beszel}">${ur(h.t[beszel])}</blockquote></div>`;
  const kedvLab = r => `<ul class="ark kd">${LAKOK.map((n, i) => `<li>${arc(i, r[i])}<span>${n}</span><b class="${r[i] > 0 ? 'p' : r[i] < 0 ? 'm' : ''}">${KEDV[r[i]]}</b></li>`).join('')}</ul>`;
  function dontesHtml(kulcs, d) {
    const v = S.val[kulcs], o = v && d.o.find(x => x.t === v.t), sor = kever(d.o.length, kulcs + d.cim), fu = !v && d.erv && S.fugg && S.fugg.k === kulcs ? d.o[S.fugg.i] : null;
    if (fu) return `<h3 id="kk">Mivel indokolja a döntését?</h3><div class="val"><button class="vt" disabled>${esc(ur(fu.t))}</button></div><p>Válassza ki azt az érvet, amely a legjobban alátámasztja ezt a döntést. Az egyik állítás téves.</p><div class="val" role="group" aria-labelledby="kk">${kever(d.erv.length, kulcs + 'erv').map(i => `<button data-i="${i}">${esc(ur(d.erv[i].t))}</button>`).join('')}</div>`;
    if (!o) return `<h3 id="kk">${esc(ur(d.cim))}</h3><p>${esc(ur(d.be))}</p>${d.hang ? hangLab(d.hang) : ''}<div class="val" role="group" aria-labelledby="kk">${sor.map(i => `<button data-d="${i}">${esc(ur(d.o[i].t))}</button>`).join('')}</div>`;
    const e = v.erv;
    return `<h3 id="kk">${esc(ur(d.cim))}</h3><div class="val"><button class="vt" disabled>${esc(ur(o.t))}</button></div><div class="fv q${o.q}"><strong class="c">${ITEL[o.q]}</strong><p>${esc(ur(o.f))}</p>${chipek(v.d)}${o.kiv ? `<p><b>Új jogállás:</b> ${esc(ur(o.kiv))}</p>` : ''}${o.jel ? `<p><b>Tartós hatás:</b> ${esc(o.jel)}</p>` : ''}<p class="pl"><b>A valóságban:</b> ${esc(o.p)}</p></div>` +
      (e ? `<div class="fv ${e.ok ? 'jo' : 'q1'}"><strong class="c">${e.ok ? 'Következetes indoklás' : 'Az indoklás nem áll meg'}</strong><p>„${esc(ur(e.t))}”</p><p>${e.ok ? (o.q === 2 ? 'Az érv alátámasztja a döntést.' : 'Az érv illik a döntéshez, de a döntésnek hosszabb távon ára van.') : (e.m ? 'Ez az állítás téves. ' + esc(e.m) : 'Az érv megfontolandó, de nem ezt a döntést támasztja alá.') + (o.q ? ' Ezért egy ponttal kevesebb jár.' : '')}</p></div>` : '') + (d.hang ? `<div class="lak"><p>Így fogadták a döntést</p>${kedvLab(d.hang.r[o.q])}</div>` : '');
  }
  function dontesKot(kulcs, d, utan) {
    const T = $('ptest'), veglegesit = (o, erv) => { if (S.val[kulcs]) return; Motor.valaszt(S, kulcs, o, erv); delete S.fugg; ment(); fejlec(); vilag(); hir(ITEL[o.q] + '. ' + o.f + ' A város állapota: ' + ALLAPOT[Motor.allapot(S)] + '.'); utan && utan(o); mutat(false); $('plab').querySelector('button')?.focus({ preventScroll: true }); T.scrollTop = 0; };
    T.querySelectorAll('[data-l]').forEach(b => (b.onclick = () => { beszel = +b.dataset.l; T.querySelectorAll('[data-l]').forEach(x => x.setAttribute('aria-pressed', x === b)); $('szo').textContent = ur(d.hang.t[beszel]); $('szo').className = 'l' + beszel; hir(LAKOK[beszel] + ': ' + d.hang.t[beszel]); }));
    T.querySelectorAll('[data-d]').forEach(b => (b.onclick = egyszer(() => { const i = +b.dataset.d; if (S.val[kulcs]) return; if (d.erv) { S.fugg = { k: kulcs, i }; ment(); mutat(); } else veglegesit(d.o[i]); })));
    T.querySelectorAll('[data-i]').forEach(b => (b.onclick = egyszer(() => veglegesit(d.o[S.fugg.i], d.erv[+b.dataset.i]))));
  }
  const dontesGomb = (k, d) => (!S.val[k] && d.erv && S.fugg && S.fugg.k === k ? [{ t: 'Másik döntést választok', mel: 1, f() { delete S.fugg; ment(); mutat(); } }] : [{ ...TOV, tilt: !S.val[k] }]);

  function allapotLab() {
    const al = Motor.allapot(S); if (al === 'fejlodik') return '';
    const ok = []; if (S.baj >= 0.5) ok.push('elhibázott döntések'); if (S.eleg < 35) ok.push('elégedetlen lakosság'); if (S.elelem < 20) ok.push('élelemhiány');
    return `<div class="fv ${al === 'hanyatlik' ? 'q0' : 'q1'}"><strong class="c">${al === 'hanyatlik' ? 'A város hanyatlik' : 'A város fejlődése megrekedt'}</strong><p>${al === 'hanyatlik' ? 'A lakók elvándorolnak, műhelyek zárnak be, és fejezetenként csak egy építkezésre futja.' : 'Nem érkeznek új lakók, a kereskedők egy része elmarad, és fejezetenként csak két építkezésre van mód.'}</p>${ok.length ? `<p><b>Oka:</b> ${ok.join(', ')}.</p>` : ''}<p><b>Kiút:</b> átgondolt döntések${S.eleg < 35 ? ', az elégedettség javítása' : ''}${S.elelem < 20 ? ', több élelem' : ''}.</p></div>`;
  }
  // a nem erős döntések listája a záró képernyőhöz
  function hibaLista() {
    const l = []; FEJEZET.forEach((f, c) => { for (const [k, d] of [[c + 'd', f.dontes], [c + 'e', Motor.esem(S, c)?.o ? Motor.esem(S, c) : null]]) { const v = d && S.val[k], o = v && d.o.find(x => x.t === v.t); if (o && o.q < 2) l.push(`<li><b>${f.ev}, ${esc(d.cim)}</b><br>Az Ön döntése: ${esc(ur(o.t))}. ${esc(ur(o.f))}<br>Jobb lett volna: ${esc(ur(d.o.find(x => x.q === 2).t))}.</li>`); } });
    S.rosszh.forEach(([t, n]) => l.push(`<li><b>${EPULET[t].nev}, ${NEGYED[n].nev.toLowerCase()}</b><br>${EPULET[t].rosszOk}</li>`));
    return l.length ? `<h3>Ami visszafogta a várost</h3><ul class="hl">${l.join('')}</ul>` : '';
  }

  function kinekLab() {
    const s = [0, 0, 0, 0]; let n = 0; FEJEZET.forEach((f, c) => { const v = S.val[c + 'd'], o = v && f.dontes.hang && f.dontes.o.find(x => x.t === v.t); if (o) { n++; f.dontes.hang.r[o.q].forEach((x, i) => (s[i] += x)); } }); if (!n) return '';
    const max = Math.max(...s), min = Math.min(...s), nev = x => LAKOK.filter((_, i) => s[i] === x).map(y => y.toLowerCase()).join(', ');
    return `<h3>Kinek kedveztek a döntései?</h3>${kedvLab(s.map(x => (x > 1 ? 1 : x < 0 ? -1 : 0)))}<p>${max === min ? 'Döntései egyik csoportnak sem kedveztek jobban a többinél.' : `Leginkább: ${nev(max)}. Legkevésbé: ${nev(min)}.`} Egy város vezetésében ritka az olyan döntés, amely mindenkinek jó.</p>`;
  }

  function mutat(fokusz = true) {
    fejlec(); buborek(); const fz = Motor.fazisok(S.ch)[S.fz], f = FEJEZET[S.ch], al = f ? `${S.ch + 1}. fejezet, ${f.ev}` : 'Összegzés', P = (cim, test, gombok) => panel({ al, cim, test, gombok }, fokusz);
    if (fz === 'videk') videkPanel(P);
    else if (fz === 'be') { if (S.ch !== 7) sz('tuz', 0); sz('tabor', false); P(f.cim, `<h3>${f.fogalom}</h3><p>${ur(f.be)}</p>` + vidLab(S.ch) + (S.ch ? allapotLab() : '') + (S.ch === 0 ? '<div class="fv"><p>Öt mutatót figyeljen a képernyő tetején: kincstár, élelem, lakosok, elégedettség és önkormányzat. A várost húzással forgathatja, görgővel vagy két ujjal közelítheti.</p></div><div class="fv q1"><p>Rossz döntést is hozhat. Ha több hiba összeadódik, a város megreked, majd hanyatlani kezd. Jó döntésekkel ebből ki lehet lábalni.</p></div>' : ''), [TOV]); }
    else if (fz === 'forras' || fz === 'forrasUtan') { const r = f[fz], k = S.ch + fz; const ujra = () => mutat(false); P('Forrás', `<div class="perg"><h3>${r.cim}</h3><ul>${r.t.map(x => `<li>${x}</li>`).join('')}</ul>${forrasLab(r.h)}</div>` + kerdesHtml(k, r.k), [{ ...TOV, tilt: !S.val[k]?.kesz }]); kerdesKot(k, r.k, ujra); }
    else if (fz.startsWith('kerdes')) { const q = f.kerdes[+fz.slice(6)], k = S.ch + fz; P('Ellenőrző kérdés', kerdesHtml(k, q), [{ ...TOV, tilt: !S.val[k]?.kesz }]); kerdesKot(k, q, () => mutat(false)); }
    else if (fz === 'sorrend') sorrend(f.sorrend, P); else if (fz === 'parosit') parosit(f.parosit, P);
    else if (fz === 'dontes') { const k = S.ch + 'd'; P('Döntés', dontesHtml(k, f.dontes), dontesGomb(k, f.dontes)); dontesKot(k, f.dontes, o => { if (S.ch === 0) { sz('helyszin', o.c); sz('repul', o.c === 'rev' ? { x: 0, z: 26, tav: 36, pol: 1.15, az: 0.6 } : o.c === 'puspok' ? { x: -36, z: -34, tav: 74, pol: 1.15, az: 0.4 } : { x: 34, z: -52, tav: 78, pol: 1.16, az: -0.3 }, 3); } if (S.ch === 4 && o.c === 'cserep') { szinkron(); } sz('nepesseg', S.nep); }); }
    else if (fz === 'stilus') stilus(P); else if (fz === 'stilusfel') stilusFel(P);
    else if (fz === 'epit') epitPanel(P); else if (fz === 'esemeny') esemeny(Motor.esem(S, S.ch), P);
    else if (fz === 'merleg') merleg(P); else if (fz === 'zaro') zaro(P); else vege(P);
  }

  // ---- vidékválasztás térképen ----
  let videk = '';
  const terkep = () => `<svg id="terk" viewBox="0 0 400 270" role="img" aria-label="Európa térképe a választható vidékekkel"><path d="${TERKEP}"/>${Object.entries(VIDEK).map(([k, v]) => { const [x, y] = VAROSPONT[v.pont], [dx, dy, h] = v.cimke; return `<g data-r="${k}" class="${k === videk ? 'v' : ''}">${k === videk ? v.varosok.filter(n => n !== v.pont).map(n => `<circle class="va" cx="${VAROSPONT[n][0]}" cy="${VAROSPONT[n][1]}" r="3"/>`).join('') : ''}<circle class="gy" cx="${x}" cy="${y}" r="16"/><path class="ci" d="M${x - 7} ${y - 8}h14v8q0 6-7 9q-7-3-7-9z"/><text x="${x + dx}" y="${y + dy}" text-anchor="${h}">${v.nev}</text></g>`; }).join('')}</svg>`;
  function videkPanel(P) {
    const V = VIDEK[videk];
    P('Hol épüljön a város?', `<div class="tk">${terkep()}</div><div class="vv" role="group" aria-label="Vidékek">${Object.entries(VIDEK).map(([k, v]) => `<button data-r="${k}" aria-pressed="${k === videk}">${v.nev}</button>`).join('')}</div>${V ? `<div class="fv vid"><strong class="c">${V.nev}</strong><p>${V.be}</p><p><b>Áruk:</b> ${V.aru}</p><p><b>Előny:</b> ${V.elony}. <b>Hátrány:</b> ${V.hatrany.toLowerCase()}.</p><p><b>Saját épület:</b> ${EPULET[V.egyedi].nev}</p><p><b>Városok:</b> ${V.varosok.join(', ')}</p></div>` : '<p>Válasszon vidéket a térképen vagy a gombokkal. A vidék meghatározza az árukat, az építészetet, a város urát és egy különleges próbatételt.</p>'}`,
      [{ t: V ? `Itt alapítok várost` : 'Válasszon vidéket', tilt: !V, f() { Motor.videkVal(S, videk); videk = ''; ment(); szinkron(); kovetkezo(); } }]);
    $('ptest').querySelectorAll('[data-r]').forEach(b => (b.onclick = egyszer(() => { if (videk === b.dataset.r) return; const y = $('ptest').scrollTop; videk = b.dataset.r; sz('stil', videk); sz('repul', { x: 0, z: -20, tav: 96, pol: 1.2, az: 0.35 }, 2); mutat(false); $('ptest').scrollTop = y; $('ptest').querySelector(`button[data-r="${videk}"]`).focus({ preventScroll: true }); gorget(); hir(VIDEK[videk].nev + '. ' + VIDEK[videk].be); })));
  }

  // ---- román és gótikus stílus ----
  const templomTelek = () => (S.ep.find(e => e[0] === 'templom') || [])[1];
  const tplKep = (id, t = 0) => { const k = TELEK.find(x => x.id === id), m = innerWidth <= 760; sz('repul', { x: k.x, y: m ? 5.5 : 4, z: k.z, tav: (m ? 36 : 31) + t, pol: 1.17, az: k.ry + 0.55 }, 2); };
  function stilus(P) {
    const k = '5t', id = templomTelek(), Q = STILUS; if (!id && !S.val[k]) { S.val[k] = { t: 'nincs' }; S.got = true; sz('gotika', true); ment(); }
    const v = S.val[k]; if (id && !v) tplKep(id);
    P('Román vagy gótikus?', `<h3>${v && v.t === 'nincs' ? 'Új stílus, új lehetőség' : 'Átépítsék-e a templomot?'}</h3><p>${v && v.t === 'nincs' ? Q.nincs : Q.be}</p>` + (!v ? `<div class="val"><button data-t="1" ${S.penz < Q.ar ? 'disabled' : ''}>Gótikus stílusban átépítteti, ${Q.ar} márka${S.penz < Q.ar ? ' (kevés a pénz)' : ''}</button><button data-t="0">Megtartja a régi, román stílusú templomot</button></div><p>Ez ízlés és pénz kérdése, pont nem jár érte.</p>` : v.t === 'nincs' ? '' : `<div class="fv"><strong class="c">${v.t === 'igen' ? 'Gótikus átépítés' : 'Marad a román templom'}</strong><p>${v.t === 'igen' && S.videk === 'erdely' ? Q.igenErdely : Q[v.t]}</p>${chipek(v.d)}</div>`) + (v ? `<div class="fv vid"><strong class="c">A valóságban</strong><p>${Q.pelda[S.videk] || Q.pelda.duna}</p><p>${Q.valos}</p></div>` : ''), [{ ...TOV, tilt: !v }]);
    $('ptest').querySelectorAll('[data-t]').forEach(b => (b.onclick = egyszer(() => { if (S.val[k]) return; const igen = b.dataset.t === '1'; if (igen && S.penz < Q.ar) return; S.val[k] = { t: igen ? 'igen' : 'nem', d: igen ? Motor.hat(S, Q.h) : {} }; if (igen) { S.got = true; sz('gotika', true); sz('ujra', id); tplKep(id, 5); } ment(); fejlec(); hir(Q[igen ? 'igen' : 'nem']); mutat(false); $('ptest').scrollTop = 0; $('plab').querySelector('button').focus({ preventScroll: true }); })));
  }
  const arckep = {};
  function stilusFel(P) {
    const k = '5g', Q = STILUS, v = S.val[k] || (S.val[k] = { a: {}, n: 0 }), sor = kever(Q.jegyek.length, 'jegyek'), kp = arckep[S.videk] || (arckep[S.videk] = [sz('portre', false) || '', sz('portre', true) || '']), N = ['Román', 'Gótikus'];
    P('Stílusjegyek', `<h3>Melyik jegy melyik stílusra jellemző?</h3>${kp[0] ? `<div class="kt">${N.map((n, i) => `<figure><img src="${kp[i]}" alt="${i ? 'Magas, csúcsíves ablakú templom' : 'Zömök, félköríves ablakú templom'}"><figcaption>${n} templom</figcaption></figure>`).join('')}</div>` : ''}<div class="jg">${sor.map(i => { const a = v.a[i], jo = a === Q.jegyek[i][1]; return `<div role="group" aria-label="${Q.jegyek[i][0]}"><span>${Q.jegyek[i][0]}${v.n && a !== undefined ? `<b class="${jo ? 'p' : 'm'}"> ${jo ? 'Helyes' : v.kesz ? 'Helyesen: ' + N[Q.jegyek[i][1]].toLowerCase() : 'Hibás'}</b>` : ''}</span>${N.map((n, x) => `<button data-g="${i},${x}" aria-pressed="${a === x}" ${v.kesz || (v.n && jo) ? 'disabled' : ''}>${n}</button>`).join('')}</div>`; }).join('')}</div>${v.kesz ? `<div class="fv jo"><strong class="c">${v.p} pont a 6-ból</strong><p>${Q.m}</p></div>` : v.n ? '<div class="fv q1"><p>Nézze meg újra a két templomot, és javítsa a hibásakat. Még egy próbálkozása van.</p></div>' : ''}`,
      v.kesz ? [TOV] : [{ t: 'Ellenőrzés', f() { if (Q.jegyek.some((_, i) => v.a[i] === undefined)) return hir('Minden sorban válasszon stílust.'), ($('ptest').querySelector(`[data-g="${sor.find(i => v.a[i] === undefined)},0"]`)).focus(); const jo = Q.jegyek.filter((x, i) => v.a[i] === x[1]).length; v.n++; if (jo === 6 || v.n > 1) { v.kesz = true; v.p = v.n === 1 ? 6 : Math.min(4, jo); S.tud += v.p; S.tudMax += 6; } hir(jo + ' helyes válasz a hatból.'); ment(); mutat(false); gorget(); } }]);
    $('ptest').querySelectorAll('[data-g]').forEach(b => (b.onclick = () => { const [i, x] = b.dataset.g.split(',').map(Number); v.a[i] = x; ment(); $('ptest').querySelectorAll(`[data-g^="${i},"]`).forEach(o => o.setAttribute('aria-pressed', o === b)); }));
  }

  function sorrend(q, P) {
    const k = S.ch + 's', v = S.val[k] || (S.val[k] = { r: [], hiba: 0 }), sor = kever(q.e.length, q.k);
    P('Sorrend', `<h3>${q.k}</h3><p>${v.kesz ? 'Ez a helyes sorrend:' : `Válassza ki, melyik ${v.r.length ? 'a ' + (v.r.length + 1) : 'az 1'}. lépés.`}</p>${v.r.length ? `<div class="val">${v.r.map((i, n) => `<button class="ok" disabled>${n + 1}. ${q.e[i]}</button>`).join('')}</div>` : ''}<div class="val">${sor.filter(i => !v.r.includes(i)).map(i => `<button data-s="${i}">${q.e[i]}</button>`).join('')}</div>${v.kesz ? `<div class="fv jo"><strong class="c">${v.p === 4 ? 'Hibátlan sorrend' : `Kész, ${v.hiba} tévesztéssel`}</strong><p>${q.m}</p></div>` : v.uz ? '<div class="fv q1"><p>Ez még nem a következő lépés. Gondolja végig: mi szükséges hozzá?</p></div>' : ''}`, [{ ...TOV, tilt: !v.kesz }]);
    $('ptest').querySelectorAll('[data-s]').forEach(b => (b.onclick = egyszer(() => { if (v.kesz) return; const i = +b.dataset.s; if (i === v.r.length) { v.r.push(i); v.uz = 0; if (v.r.length === q.e.length - 1) v.r.push(q.e.length - 1); if (v.r.length === q.e.length) { v.kesz = true; v.p = Math.max(0, 4 - v.hiba); S.tud += v.p; S.tudMax += 4; } hir(v.kesz ? 'Kész. ' + q.m : 'Helyes, következő lépés.'); } else { v.hiba++; v.uz = 1; hir('Ez még nem a következő lépés.'); } ment(); mutat(false); ($('ptest').querySelector('[data-s]') || $('plab').querySelector('button')).focus({ preventScroll: true }); gorget(); })));
  }
  function parosit(q, P) {
    const k = S.ch + 'p', v = S.val[k] || (S.val[k] = { a: {}, n: 0 }), op = kever(q.p.length, q.k), sor = kever(q.p.length, 'aru');
    P('Kereskedelmi övezetek', `<h3>${q.k}</h3><div class="sor">${sor.map(i => `<label for="pr${i}">${q.p[i][0]}<select id="pr${i}" ${v.kesz ? 'disabled' : ''}><option value="">Válasszon</option>${op.map(j => `<option value="${j}" ${String(v.a[i]) === String(j) ? 'selected' : ''}>${q.p[j][1]}</option>`).join('')}</select>${v.kesz || v.n ? `<span>${+v.a[i] === i ? 'Helyes' : v.kesz ? 'Helyesen: ' + q.p[i][1] : 'Hibás, próbálja újra'}</span>` : ''}</label>`).join('')}</div>${v.kesz ? `<div class="fv jo"><strong class="c">${v.p} pont a 4-ből</strong><p>${q.m}</p></div>` : ''}`, v.kesz ? [TOV] : [{ t: 'Ellenőrzés', f() { q.p.forEach((_, i) => (v.a[i] = $('pr' + i).value)); if (q.p.some((_, i) => v.a[i] === '')) { hir('Minden áruhoz válasszon területet.'); $('pr' + sor.find(i => v.a[i] === '')).focus(); return; } const jo = q.p.filter((_, i) => +v.a[i] === i).length; v.n++; if (jo === 4 || v.n >= 2) { v.kesz = true; v.p = v.n === 1 ? jo : jo === 4 ? 3 : Math.min(2, jo); S.tud += v.p; S.tudMax += 4; } hir(jo + ' helyes pár a négyből.'); ment(); mutat(false); $('plab').querySelector('button').focus({ preventScroll: true }); gorget(); } }]);
  }

  // ---- építés ----
  const jelol = () => { if (!epitTip || epitTip === 'fal') return sz('jelol'); sz('jelol', TELEK.filter(t => Motor.szabad(S, t.id) && (t.n !== 'kozep' || epitTip === 'piac')).map(t => t.id), epitHely); };
  function epitPanel(P) {
    const f = FEJEZET[S.ch];
    if (epitTip) {
      const e = EPULET[epitTip], hat = [...Object.entries(e.most).map(([k, v]) => jelz(k, v)), ...Object.entries(e.kor).map(([k, v]) => `<li class="p">${ST[k]} +${v + (VIDEK[S.videk]?.bonus[epitTip]?.[k] || 0)} fejezetenként</li>`)].join('');
      const t = epitHely && TELEK.find(x => x.id === epitHely), jo = t && Motor.helyes(epitTip, t), negy = [...new Set(TELEK.filter(x => Motor.szabad(S, x.id) && (x.n !== 'kozep' || epitTip === 'piac')).map(x => x.n))];
      P(e.nev, `<p>${e.info}</p><ul class="chip" style="background:var(--vil);padding:8px;border-radius:8px">${hat}</ul>` + (epitTip === 'fal' ? '<p>A fal az egész várost körbeveszi, telket nem kell választania.</p>' : `<h3>Hová épüljön?</h3><p>Válasszon városrészt itt, vagy koppintson egy kék telekre a városban.</p><div class="val">${negy.map(n => `<button data-n="${n}" class="${t && t.n === n ? 'vt' : ''}" aria-pressed="${!!(t && t.n === n)}"><b>${NEGYED[n].nev}</b><br>${NEGYED[n].leiras}</button>`).join('')}</div>${t && !jo ? `<div class="fv q0"><p>${e.csakOk || 'A főtér közepe a piacé: ezt a teret szabadon kell hagyni.'}</p></div>` : ''}`),
        [{ t: 'Mégse', mel: 1, f() { epitTip = epitHely = null; sz('elonezet'); jelol(); mutat(); } }, { t: `Megépítem, ${e.ar} márka`, id: 'gEpit', tilt: epitTip !== 'fal' && !jo, f: megepit }]);
      $('ptest').querySelectorAll('[data-n]').forEach(b => (b.onclick = egyszer(() => telekVal(TELEK.find(x => x.n === b.dataset.n && Motor.szabad(S, x.id)).id)))); jelol(); return;
    }
    const u = epitUzen, el = Object.keys(EPULET).filter(t => (!EPULET[t].videk || EPULET[t].videk === S.videk) && EPULET[t].ch <= S.ch && (EPULET[t].tobb || !Motor.van(S, t))), van = el.some(t => !Motor.epithet(S, t));
    P('Építkezés', (u ? `<div class="fv ${u.itel === 'rossz' ? 'q0' : u.itel === 'semleges' ? 'q1' : 'jo'}"><strong class="c">${u.nev}: ${u.itel === 'jo' ? 'kiváló hely' : u.itel === 'rossz' ? 'rossz hely' : u.itel === 'semleges' ? 'elfogadható hely' : 'elkészült'}</strong>${u.ok ? `<p>${u.ok}</p>` : ''}${chipek(u.d)}</div>` : `<p>${f.epit}</p>${allapotLab()}`) + `<h3>Még ${Math.max(0, Motor.maxEp(S) - S.epdb)} építkezés, ${Math.round(S.penz)} márka</h3><div class="ep">${el.sort((a, b) => !!EPULET[b].videk - !!EPULET[a].videk).map(t => { const e = EPULET[t], b = Motor.epithet(S, t), [k, v] = Object.entries(e.kor)[0] || Object.entries(e.most)[0] || ['', 0]; return `<button data-e="${t}" class="${e.videk ? 'egy' : ''}" ${b ? 'disabled' : ''}><b>${e.nev}</b><span class="ar">${e.ar} márka</span><i>${b || (t === 'fal' ? 'Védelem, városi rang' : `${ST[k]} +${v + (e.kor[k] && VIDEK[S.videk]?.bonus[t]?.[k] || 0)}${e.kor[k] ? ' fejezetenként' : ''}`)}</i></button>`; }).join('')}</div>`, [{ t: S.epdb ? 'Befejezem az építkezést' : 'Építés nélkül tovább', mel: van && !S.epdb, f: kovetkezo }]);
    $('ptest').querySelectorAll('[data-e]').forEach(b => (b.onclick = egyszer(() => { epitTip = b.dataset.e; epitHely = epitUzen = null; sz('repul', { x: 0, z: 0, tav: 74, pol: 0.72, az: 0.15 }, 1.4); mutat(); })));
  }
  function telekVal(id) { if (!epitTip || epitTip === 'fal' || !Motor.szabad(S, id)) return; epitHely = id; const t = TELEK.find(x => x.id === id), jo = Motor.helyes(epitTip, t); sz('elonezet', jo ? epitTip : null, id); const y = $('ptest').scrollTop; mutat(false); $('ptest').scrollTop = y; const g = $('ptest').querySelector('.vt'); g && g.focus({ preventScroll: true }); if (!jo) gorget(); hir(NEGYED[t.n].nev + (jo ? ' kiválasztva.' : ': ide nem építhető.')); }
  function megepit() {
    const t = epitTip, id = epitHely; if (!t || Motor.epithet(S, t) || (t !== 'fal' && (!id || !Motor.szabad(S, id)))) return; const r = Motor.epit(S, t, id); epitUzen = { ...r, nev: EPULET[t].nev }; epitTip = epitHely = null; sz('jelol'); sz('elonezet'); ment();
    if (t === 'fal') { sz('falEpit'); sz('repul', { x: 0, z: -4, tav: 86, pol: 0.95, az: 0.7 }, 2.4); } else { sz('epit', t, id); sz('telekhez', id); } sz('nepesseg', S.nep); hir(`${EPULET[t].nev} elkészült. ${r.ok}`); mutat();
  }

  // ---- események ----
  function esemeny(e, P) {
    const k = S.ch + 'e';
    if (e.o) {
      const uj = e.tipus && !S.val[k + '0'], a = Motor.alapkar(S, e); if (uj) { ment(); fejlec(); }
      if (e.tipus === 'arviz') { sz('arviz', true); if (uj) sz('repul', { x: 0, z: 22, tav: 50, pol: 1.08, az: 0.5 }, 2.6); }
      if (e.szekerNelkul) sz('szekerek', false);
      P(e.videk ? 'Vidéki próbatétel' : 'Váratlan esemény', dontesHtml(k, e).replace('</p>', '</p>' + (a && !S.val[k] ? `<div class="fv ${a.g ? 'jo' : 'q0'}"><p>${a.m}</p>${chipek(a.d)}</div>` : '')), [{ t: 'Tovább', tilt: !S.val[k], f() { sz('arviz', false); sz('szekerek', true); kovetkezo(); } }]);
      dontesKot(k, e, () => sz('nepesseg', S.nep)); return;
    }
    const uj = !S.val[k], r = Motor.esemeny(S, e.tipus); if (uj) { ment(); fejlec(); }
    if (e.tipus === 'tuz') { sz('feny', 'este'); sz('tuz', Math.max(1, Math.round(r.szint))); sz('repul', { x: 0, z: -14, tav: 48, pol: 1.05, az: 0.5 }, 2.4); P('Tűzvész!', `<h3>Egy kemencéből kipattan a szikra</h3><p>Éjfélkor félreverik a harangokat. A szél a házsorok felé hajtja a lángokat.</p><div class="fv ${r.szint < 1.6 ? 'jo' : 'q0'}"><strong class="c">${r.szint < 1 ? 'Csekély kár' : r.szint < 2 ? 'Mérsékelt kár' : 'Súlyos kár'}</strong>${r.m.map(x => `<p>${x}</p>`).join('')}${chipek(r.d)}</div>`, [{ t: 'Újjáépítés', f() { sz('tuz', 0); sz('feny', 'reggel'); sz('nepesseg', S.nep); kovetkezo(); } }]); }
    if (e.tipus === 'ostrom') { sz('vasar', false); sz('tabor', true); sz('bekes', false); sz('szekerek', false); sz('repul', { x: 0, z: -40, tav: 52, pol: 1.12, az: 2.75 }, 2.6); P('Fegyveresek a kapunál', `<h3>${r.jo ? 'A falak kitartottak' : 'A város védtelen'}</h3><p>Egy hatalmaskodó főúr serege táborozott le az északi kapu előtt. A város gazdagságát akarja.</p><div class="fv ${r.jo ? 'jo' : 'q0'}">${r.m.map(x => `<p>${x}</p>`).join('')}${chipek(r.d)}<p class="pl"><b>A valóságban:</b> A falak építése, őrzése és védelme a polgárok közös kötelessége volt. Sok városban, például Segesváron, a tornyokat egy-egy céh tartotta fenn.</p></div>`, [{ t: 'Tovább', f() { sz('tabor', false); sz('bekes', true); sz('szekerek', true); sz('nepesseg', S.nep); kovetkezo(); } }]); }
    if (e.tipus === 'pestis') { sz('repul', { x: 0, z: 0, tav: 46, pol: 1.08, az: 1.1 }, 2.6); sz('nepesseg', S.nep); P('A járvány mérlege', `<h3>A lakosok ${r.arany}%-a meghalt</h3><p>Elnéptelenedtek az utcák, zárva tartanak a műhelyek. Aki életben maradt, annak munkaerejéért magasabb bért kínálnak.</p><div class="fv ${r.arany < 26 ? 'q1' : 'q0'}">${r.m.map(x => `<p>${x}</p>`).join('')}${chipek(r.d)}<p class="pl"><b>Egyszerűsítés:</b> a játékban az elkülönítés sokat segít. A 14. században a hatása bizonytalanabb volt, mert a betegség valódi okát nem ismerték.</p></div>`, [TOV]); }
  }
  function merleg(P) { const uj = !S.val[S.ch + 'm'], r = Motor.merleg(S); if (uj) { ment(); fejlec(); if (r.bezar) { const id = S.elh[S.elh.length - 1]; sz('romos', id, true); sz('telekhez', id, 30); } if (r.nyit) { const e = S.ep.find(x => !S.elh.includes(x[1]) && x[0] === r.nyit && D3 && D3.rom(x[1])); if (e) { sz('romos', e[1], false); sz('telekhez', e[1], 30); } } vilag(); sz('nepesseg', S.nep); } P('A fejezet mérlege', `<h3>${{ fejlodik: 'A város növekszik', megrekedt: 'A város egy helyben topog', hanyatlik: 'A város hanyatlik' }[r.al] || 'Évek telnek el'}</h3>${r.bezar ? `<div class="fv q0"><p><b>${EPULET[r.bezar].nev}:</b> az épületet elhagyták. Amíg a helyzet nem javul, nem hoz bevételt.</p></div>` : ''}${r.nyit ? `<div class="fv jo"><p><b>${EPULET[r.nyit].nev}:</b> a javuló helyzetben ismét kinyitott.</p></div>` : ''}<table class="mer"><tbody>${r.s.map(([n, v, k]) => `<tr><td>${n}</td><td style="color:${v < 0 ? 'var(--piros)' : '#14663a'}">${v > 0 ? '+' : '−'}${Math.abs(v)} ${k === 'penz' ? 'márka' : ST[k].toLowerCase()}</td></tr>`).join('')}</tbody></table>${S.kiv.length ? `<p><b>Kiváltságok és jogállás:</b> ${S.kiv.map(esc).join(', ')}</p>` : ''}${allapotLab()}${S.elelem < 25 ? '<div class="fv q0"><p>Kevés az élelem. A malom, a pékség, a piac és a magtár segít.</p></div>' : ''}${S.eleg < 40 ? '<div class="fv q0"><p>Elégedetlenek a lakók. A templom, a kút, a kolostor és a jó telekválasztás javít a helyzeten.</p></div>' : ''}`, [{ t: S.ch < 7 ? `Tovább: ${FEJEZET[S.ch + 1].cim}` : 'Záró kérdések', f: kovetkezo }]); }

  // ---- zárás ----
  function zaro(P) {
    const l = S.zq || ZARO.map((_, i) => i), i = Math.min(S.zi || 0, l.length - 1), q = ZARO[l[i]], k = 'z' + l[i], uto = i === l.length - 1;
    P(`Záró kérdés ${i + 1}/${l.length}`, kerdesHtml(k, q), [{ t: uto ? 'Eredmény' : 'Következő kérdés', tilt: !S.val[k]?.kesz, f() { if (uto) kovetkezo(); else { S.zi = i + 1; ment(); mutat(); } } }]); kerdesKot(k, q, () => mutat(false));
  }
  function vege(P) {
    if (!S.vege) { S.vege = Date.now(); ment(); } const e = Motor.ertekel(S), sav = (n, v) => `<div><span>${n}<b>${Math.round(v * 100)}%</b></span><em><i style="width:${v * 100}%"></i></em></div>`;
    P(e.cim, `<h3>${esc(S.varos)}${S.videk ? ', ' + VIDEK[S.videk].nev : ''}: ${e.ossz}%</h3><p>${e.le}</p><div class="sav">${sav('Tudás', e.tud)}${sav('Döntések', e.dont)}${sav('Városépítés', e.epites)}</div><p>Az összesített eredmény fele a tudás, negyede a döntések, negyede a városépítés. A minősítés játékbeli egyszerűsítés.</p>${S.kiv.length ? `<p><b>Megszerzett jogok:</b> ${S.kiv.map(esc).join(', ')}</p>` : ''}${kinekLab()}${hibaLista()}<h3>Igazolás képként</h3><p>Telefonon nyomja hosszan a képet, és mentse. Számítógépen kattintson rá a jobb gombbal, majd válassza a kép mentését. Képernyőkép is megfelel. Ezt töltse fel a Google Classroomba.</p><img id="ig" alt="Igazolás: ${esc(S.nev)}, ${esc(S.varos)}, ${e.ossz}%, ${e.cim}">`, [{ t: 'Séta a városban', f: tura }, { t: 'Újrakezdés', mel: 1, f: ujKerd }]);
    setTimeout(() => igazolas(e), D3 ? 2600 : 0);
  }
  async function igazolas(e) {
    try { await document.fonts.load('700 60px "Grenze Gotisch"'); } catch (_) {}
    const c = document.createElement('canvas'), W = 1080, H = 1440; c.width = W; c.height = H; const g = c.getContext('2d'), CF = '"Grenze Gotisch",Georgia,serif', B = '"Alegreya Sans","Segoe UI",sans-serif'; g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
    if (D3) { D3.takaras(0, 0); D3.rajzol(); const v = $('vaszon'), a = W / 700, b = v.width / v.height, sw = b > a ? v.height * a : v.width, sh = b > a ? v.height : v.width / a; g.drawImage(v, (v.width - sw) / 2, (v.height - sh) / 2, sw, sh, 0, 0, W, 700); takar(); } else { g.fillStyle = '#173f7a'; g.fillRect(0, 0, W, 700); }
    g.fillStyle = '#173f7a'; g.fillRect(0, 640, W, 190); g.fillStyle = '#b3202c'; g.fillRect(0, 830, W, 10); g.fillStyle = '#fff'; const ir = (t, x, y, f, max) => { g.font = f; g.fillText(t, x, y, max); };
    ir(S.varos, 60, 735, `700 92px ${CF}`, 960); ir(e.cim + (S.videk ? ', ' + VIDEK[S.videk].nev : ''), 60, 800, `700 38px ${B}`, 960); g.fillStyle = '#17202f'; ir(S.nev + (S.osztaly ? ', ' + S.osztaly : ''), 60, 920, `800 50px ${B}`, 640); g.fillStyle = '#4c586b'; ir('teljesítette a Városalapítók játékot', 60, 966, `500 32px ${B}`, 640);
    g.fillStyle = '#b3202c'; g.textAlign = 'right'; ir(e.ossz + '%', 1020, 965, `800 110px ${B}`); g.textAlign = 'left';
    [['Tudás', e.tud], ['Döntések', e.dont], ['Városépítés', e.epites]].forEach(([n, v], i) => { const y = 1050 + i * 76; g.fillStyle = '#17202f'; ir(n, 60, y, `700 32px ${B}`); g.textAlign = 'right'; ir(Math.round(v * 100) + '%', 1020, y, `800 32px ${B}`); g.textAlign = 'left'; g.fillStyle = '#c9d3e3'; g.fillRect(60, y + 14, 960, 18); g.fillStyle = '#173f7a'; g.fillRect(60, y + 14, 960 * v, 18); });
    g.fillStyle = '#17202f'; ir(`Lakosok: ${S.nep}   Kincstár: ${Math.round(S.penz)} márka   Épületek: ${S.ep.length + (S.fal ? 1 : 0)}   Tudáspont: ${S.tud}/${S.tudMax}`, 60, 1318, `500 31px ${B}`, 960); g.fillStyle = '#4c586b'; const n = new Date(S.vege); ir('Befejezve: ' + n.toLocaleDateString('hu-HU', { year: 'numeric', month: 'long', day: 'numeric' }) + ', ' + n.toLocaleTimeString('hu-HU', { hour: '2-digit', minute: '2-digit' }), 60, 1370, `500 31px ${B}`, 960);
    const im = $('ig'); if (im) im.src = c.toDataURL('image/png');
  }

  // ---- segédletek ----
  let nyito = null;
  function ablak(cim, html) { nyito = document.activeElement; $('aCim').textContent = cim; $('aT').innerHTML = html; $('ablak').showModal(); $('aT').parentElement.scrollTop = 0; }
  $('aBe').onclick = () => $('ablak').close(); $('ablak').addEventListener('close', () => nyito && nyito.focus && nyito.focus());
  const fogalmak = () => ablak('Fogalomtár', `<dl>${FOGALMAK.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`);
  const sugo = () => ablak('Súgó és források', `<p><b>Kamera:</b> húzással forgat, görgővel vagy két ujjal közelít, jobb gombbal vagy két ujjal tolja a képet. Billentyűzettel a bal oldali gombok használhatók.</p><p><b>Játékmenet:</b> nyolc fejezet, mindegyikben döntés, építkezés és kérdések. Koppintson egy kész épületre, ha többet szeretne tudni róla.</p><p><b>Indoklás:</b> négy fontos döntést meg is kell indokolni. Teljes pont akkor jár, ha az érv valóban a választott döntést támasztja alá.</p><p><b>Vidékek:</b> a választott vidék befolyásolja a kezdeti készletet, a bevételeket, a saját épületet és egy próbatételt. A város ura Magyarországon a király, Flandriában a gróf, Itáliában és a Hanza-vidéken a császár.</p><p><b>Újrajátszás:</b> négy fejezet eseményét és a záró kérdéseket a játék minden alkalommal újra sorsolja.</p><p><b>A város állapota:</b> a kockázatos döntés és a rossz telek terhet jelent, a jó döntés csökkenti azt. Az elégedetlenség és az éhezés tovább ront a helyzeten. Megrekedt város nem növekszik, a hanyatló lakókat és műhelyeket veszít.</p><p><b>Pontozás:</b> a kérdésekre elsőre két, másodikra egy pont jár.</p><p><b>Ami valós, és ami nem:</b> a város kitalált, a számok, évszámok és pontok játékbeli értékek. A „Valóságban” részek valós példák, a forrásrészletek tartalmi átiratok.</p><h3>Források</h3><ul>${Object.values(FORRAS).map(([n, u]) => `<li><a href="${u}" target="_blank" rel="noopener">${esc(n)}</a></li>`).join('')}</ul><p>Megjelenítés: three.js (MIT-licenc). Térkép: Natural Earth (közkincs), mai partvonalakkal. Minden épületmodell ehhez a játékhoz készült.</p><button class="mel" id="gUj">Újrakezdés</button>`) || ($('gUj').onclick = () => { $('ablak').close(); ujKerd(); });
  function ujKerd() {
    ablak('Újrakezdés', `<p>A mostani állás törlődik, és nem állítható vissza.${S.vege ? ' Az igazolás képét előbb mentse el.' : ''}</p><p>A játék új eseményeket és záró kérdéseket sorsol, és másik vidéket is választhat.</p><div style="display:flex;gap:10px;flex-wrap:wrap"><button class="fo" id="gI">Újrakezdem ugyanezzel a névvel</button><button class="mel" id="gK">Vissza a kezdőlapra</button><button class="mel" id="gN">Mégse, folytatom</button></div>`);
    const torol = () => { nyito = null; $('ablak').close(); epitTip = epitHely = epitUzen = null; videk = ''; beszel = 0; try { localStorage.removeItem(KULCS); } catch (_) {} };
    $('gI').onclick = egyszer(() => { const { nev, osztaly, varos } = S; torol(); S = Motor.uj(nev, osztaly, varos); ment(); buborek(); kezd(); hir('Új játék kezdődött.'); });
    $('gK').onclick = egyszer(() => { torol(); S = null; cimlap(); $('iNev').focus(); });
    $('gN').onclick = () => $('ablak').close();
  }
  const UI = ['fej', 'ut', 'esz', 'panel'];
  function tura() { if (!D3) return; UI.forEach(i => ($(i).hidden = true)); buborek(); $('turaVege').hidden = false; $('turaVege').focus(); takar(); D3.turaIndit(() => { UI.forEach(i => ($(i).hidden = false)); $('turaVege').hidden = true; takar(); D3.repul({ x: 0, z: 0, tav: 70, pol: 1, az: 0.6 }, 2); $('pCim').focus({ preventScroll: true }); }); }
  $('turaVege').onclick = () => sz('turaVege');
  function buborek(t) { const b = $('buborek'); if (!t) { b.hidden = true; return; } b.innerHTML = `<b>${EPULET[t].nev}</b><p>${EPULET[t].info}</p><button class="mel">Bezárás</button>`; b.hidden = false; b.querySelector('button').onclick = () => buborek(); }
  const ESZ = [['Forgatás balra', '<path d="M4 12a8 8 0 1 0 3-6.200M4 4v5h5"/>', () => sz('forgat', -0.5), 1], ['Forgatás jobbra', '<path d="M20 12a8 8 0 1 1-3-6.200M20 4v5h-5"/>', () => sz('forgat', 0.5), 1], ['Közelítés', '<path d="M12 5v14M5 12h14"/>', () => sz('zoom', 0.8), 1], ['Távolítás', '<path d="M5 12h14"/>', () => sz('zoom', 1.25), 1], ['Séta a városban', '<circle cx="13" cy="4.500" r="2"/><path d="M9 21l2.500-6-2-3 1-4.500 3.500 2 3 1.500M12 13l3 3 1 5M7 12l1-3.500 3-1"/>', tura], ['Újrakezdés', '<path d="M5 5v5h5M5.600 10a7.500 7.500 0 1 1-1 5M12 8.500V13l3 2"/>', () => ujKerd()], ['Fogalomtár', '<path d="M4 5c3-1.500 6-1 8 1 2-2 5-2.500 8-1v13c-3-1.500-6-1-8 1-2-2-5-2.500-8-1zM12 6v13"/>', fogalmak], ['Súgó és források', '<circle cx="12" cy="12" r="9"/><path d="M9.500 9.500c0-3.500 5-3.300 5 0 0 2-2.500 2-2.500 4.200M12 17v.1"/>', sugo]];
  ESZ.forEach(([n, i, f, a]) => { const b = document.createElement('button'); b.innerHTML = svg(i); b.setAttribute('aria-label', n); b.title = n; if (a) b.className = 'asz'; b.onclick = f; $('esz').append(b); });
  if (D3) D3.katt = k => { if (demo || !S) return; if (epitTip && k.telek) return telekVal(k.telek); if (k.epulet && EPULET[k.epulet]) buborek(k.epulet); };

  // ---- indulás ----
  function cimlap() { demo = true; UI.forEach(i => ($(i).hidden = true)); buborek(); $('cimlap').hidden = false; elozo = null; takar(); demoVaros(); const m = betolt(); $('gFolytat').hidden = !m; if (m) { $('iNev').value = m.nev; $('iOszt').value = m.osztaly; $('iVaros').value = m.varos; $('gFolytat').textContent = `Folytatás: ${m.varos}`; } }
  function kezd() { demo = false; elozo = null; $('cimlap').hidden = true; UI.forEach(i => ($(i).hidden = false)); szinkron(); takar(); sz('repul', S.ch < 8 ? KEP[S.ch] : { x: 0, z: 0, tav: 82, pol: 1.02, az: 0.6 }, 3.4); mutat(); }
  $('urlap').onsubmit = e => { e.preventDefault(); const t = i => $(i).value.trim(); if (!t('iNev') || !t('iVaros')) { const h = t('iNev') ? 'iVaros' : 'iNev'; $(h).focus(); return; } S = Motor.uj(t('iNev'), t('iOszt'), t('iVaros')); ment(); kezd(); };
  $('gFolytat').onclick = () => { S = betolt(); if (S) kezd(); };
  cimlap(); if (D3) D3.indit();
  window.__jatek = { get S() { return S; }, set S(x) { S = x; }, D3, mutat, kezd };
}
if (typeof module !== 'undefined') module.exports = { Motor };
