import { NAMES, PATHS, PICKS } from './bank.js';
import { FACTS } from './facts.js';
import { parse, person, find, goodQuiz, goodRound } from './match.js';
import { createSound } from './sound.js';
import { SQUAD, PATTERNS, PARTY, DEFAULT_LOOK } from './look.js?v=12';

const $ = s => document.querySelector(s);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const wait = ms => new Promise(r => setTimeout(r, ms));
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FIN = ['Saved', 'Rolled in', 'Side-foot', 'Curler', 'Knuckleball', 'Overhead kick'];
const PTS = [0, 20, 40, 60, 80, 100];
const LAUNCH = '2026-12-23', ROUND_S = 25;

/* ---------- saved on this device ---------- */
const KEY = 'floodlit-1'; // the game's first name, kept so nobody loses their scores
let save = { days: {}, best: 0, mute: false, seen: [], names: ['', ''], level: 'medium', bests: {}, look: null };
try { save = { ...save, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { }
const keepIt = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { } };

/* ---------- levels and topics ---------- */
const LEVELS = {
  easy: { n: 'Easy', w: 'Pick from the options, with extra time.', name: 30, path: 25, pick: 24, d: [1] },
  medium: { n: 'Medium', w: 'Type your answer. Hints when you are stuck.', name: 40, path: 40, pick: 18, d: [1, 2] },
  hard: { n: 'Hard', w: 'Type your answer in 25 seconds, with no help.', name: 25, path: 25, pick: 16, d: [2, 3] },
};
const LV = Object.keys(LEVELS); if (!LEVELS[save.level]) save.level = 'medium';
const TOPICS = {
  all: ['Everything', 'All the topics, shuffled together'],
  wc: ['World Cup', 'Finals, hosts, golden boots'],
  pl: ['English football', 'Title races and top scorers'],
  euro: ['European nights', 'Champions League and the big leagues'],
  intl: ['Countries', 'Euros, Copa América, Africa Cup'],
  stars: ['Star players', 'Careers, clubs, Ballon d\'Or'],
};
const topicOf = r => { if (r.top) return r.top; if (r.type === 'path') return 'stars'; const s = `${r.q} ${r.s || ''}`; return /Premier League|\bFA Cup|Invincibles|Leicester|Arsenal's 49|Agüero/.test(s) ? 'pl' : /World Cup/.test(s) ? 'wc' : /Champions League|European Cup|Europa|UEFA Cup|La Liga|Serie A|Bundesliga|Barcelona's sixth/i.test(s) ? 'euro' : /\bEuros?\b|Copa|Africa|Asian Cup/.test(s) ? 'intl' : 'stars'; };

/* ---------- dates: a new quiz at midnight, India time, for everyone ---------- */
const IST = 5.5 * 3600e3, DAY = 864e5;
const today = () => new Date(Date.now() + IST).toISOString().slice(0, 10);
const dayNo = d => Math.round((Date.parse(d) - Date.parse(LAUNCH)) / DAY);
const addDays = (d, n) => new Date(Date.parse(d) + n * DAY).toISOString().slice(0, 10);
const nice = d => new Date(Date.parse(d)).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
const untilNext = () => { const m = Math.ceil((DAY - ((Date.now() + IST) % DAY)) / 6e4); return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`; };
const streak = () => { let d = today(), n = 0; if (!save.days[d]?.done) d = addDays(d, -1); while (save.days[d]?.done) { n++; d = addDays(d, -1); } return n; };
const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const shuffle = (a, r = Math.random) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0;[a[i], a[j]] = [a[j], a[i]]; } return a; };

/* ---------- quizzes ---------- */
const N = x => ({ type: 'name', ...x }), P = x => ({ type: 'path', ...x }), K = x => ({ type: 'pick', ...x });
const lanes = [1, 2, 3].map(d => shuffle(NAMES.filter(n => n.d === d), rng(90 + d))), pathL = shuffle(PATHS, rng(41)), pickL = shuffle(PICKS, rng(77));
// The built-in quiz for a date: used whenever the agent's quiz is missing or malformed.
const builtIn = date => { const n = Math.max(0, dayNo(date)), at = (a, i) => a[i % a.length]; return { rounds: [N(at(lanes[0], n)), K(at(pickL, n)), N(at(lanes[1], 2 * n)), P(at(pathL, 2 * n)), N(at(lanes[1], 2 * n + 1)), P(at(pathL, 2 * n + 1)), N(at(lanes[2], n))] }; };
let db = null, uid = null, user = null; const online = {}; let pool = [];
const within = (p, ms) => Promise.race([p, wait(ms).then(() => null)]);
const linked = (async () => {
  try { const c = window.claude; if (!c?.use) return; db = await within(c.use('db'), 9000); user = await within(c.use('user'), 4000); uid = user ? await within(user.id(), 4000) : null; } catch { }
})();
async function quizFor(date) {
  if (online[date]) return online[date];
  await within(linked, 5000);
  if (db) try { const s = await within(db.doc('quizzes/' + date).get(), 5000), q = s?.exists && s.data(); if (goodQuiz(q)) return online[date] = { ...q, fresh: true }; } catch { }
  if (!db) { const q = await fileQuiz(date); if (q) return q; }
  return builtIn(date);
}
// On an ordinary web host there is no database: quizzes are files at quizzes/YYYY-MM-DD.json, listed in quizzes/index.json.
const onClaude = !!window.claude?.use;
async function fileQuiz(date) {
  if (onClaude) return null; if (online[date]) return online[date];
  try { const x = await within(fetch(`./quizzes/${date}.json`, { cache: 'no-cache' }), 5000); if (!x?.ok) return null; const q = await x.json(); return goodQuiz(q) ? online[date] = { ...q, fresh: true } : null; } catch { return null; }
}
async function loadPast() { if (!db) { if (onClaude) return; try { const x = await fetch('./quizzes/index.json', { cache: 'no-cache' }), t = today(), l = x.ok ? await x.json() : []; await Promise.all(l.filter(d => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d) && d < t).slice(-60).map(fileQuiz)); pool = Object.entries(online).filter(([d]) => d < t).flatMap(([, q]) => q.rounds.map((r, i) => ({ d: [1, 2, 2, 2, 2, 3, 3][i], ...r })).filter(goodRound)); } catch { } return; } try { const s = await within(db.collection('quizzes').limit(400).get(), 7000), t = today(); s?.docs.forEach(d => { const q = d.data(); if (d.id < t && goodQuiz(q)) online[d.id] = { ...q, fresh: true }; }); pool = Object.entries(online).filter(([d]) => d < t).flatMap(([, q]) => q.rounds.map((r, i) => ({ d: [1, 2, 2, 2, 2, 3, 3][i], ...r })).filter(goodRound)); } catch { } }
linked.then(loadPast);

/* ---------- stage ---------- */
const sound = createSound(); sound.mute(save.mute);
const fake = () => ({ home() { }, wipe: async f => { f && f(); }, ask: async () => { }, focus() { }, shoot: async () => wait(700), setNight() { }, jumpNight() { }, hype() { }, skip() { }, board() { }, locker() { }, turn() { }, zoom() { }, showBack() { }, preview() { }, dress: async () => { }, fake: true });
let stage = fake();
const booted = (async () => {
  try {
    const { createStage } = await import('./stage.js?v=12'); const c = $('#gl');
    stage = createStage(c, { calm, look: look(), on: (n, k) => { sound.play(n, k); if (n === 'goal') { banner(FIN[k], k); stage.board({ msg: k > 3 ? FIN[k].toUpperCase() : 'GOAL!' }); } if (n === 'save') banner('Saved', 0); } }); stage.home(); window.floodlit = stage; await Promise.race([stage.ready, wait(12000)]);
    addEventListener('resize', () => stage.resize());
    if (!window.__manual) { let last = performance.now(); const loop = n => { const ms = n - last; last = n; stage.step(ms / 1000); stage.render(); stage.watch(ms); requestAnimationFrame(loop); }; requestAnimationFrame(loop); }
    c.classList.add('on');
  } catch (e) { console.error('3D is off:', e); document.body.classList.add('flat'); }
})();
booted.then(() => $('#load').classList.add('off'));

/* ---------- your player ---------- */
const look = () => ({ ...DEFAULT_LOOK, ...(save.look || {}) });
const paintPage = () => { const l = look(); document.documentElement.style.setProperty('--club', l.c1); const [r, g, b] = [1, 3, 5].map(i => parseInt(l.c1.slice(i, i + 2), 16)), lum = .299 * r + .587 * g + .114 * b; document.documentElement.style.setProperty('--onclub', lum > 150 ? '#0a0e18' : '#fff'); $('#tagname').textContent = l.name || 'YOU'; $('#tagnum').textContent = l.num; };
const COLOURS = ['#e8392b', '#ff6a13', '#f7c600', '#d8ff3e', '#1fa85a', '#0c5c3f', '#19c2c9', '#5fb4ff', '#1d4fe0', '#14235c', '#7a35e0', '#ff5fa2', '#7d1230', '#f5f7fa', '#9aa3b2', '#14161c'];
const PARTS = [['c1', 'Shirt'], ['c2', 'Second colour'], ['trim', 'Trim'], ['shorts', 'Shorts'], ['socks', 'Socks'], ['boots', 'Boots']]; let part = 'c1', tab = 'face', dressing = 0;
const wearIt = change => { save.look = { ...look(), ...change }; keepIt(); paintPage(); clearTimeout(dressing); dressing = setTimeout(() => stage.dress(save.look), 60); };
function locker() {
  const l = look(), pane = $('#pane'); $('#tabs').querySelectorAll('button').forEach(b => b.setAttribute('aria-selected', b.dataset.t === tab)); pane.dataset.t = tab;
  const pick = (cls, items, on, f) => { const box = el('div', cls); box.setAttribute('role', 'group'); items.forEach(([id, name, fill]) => { const b = el('button', '', ''); b.type = 'button'; b.setAttribute('aria-pressed', on === id); b.setAttribute('aria-label', name); fill(b, id, name); b.onclick = () => { sound.start(); sound.play('tap'); f(id); locker(); }; box.append(b); }); return box; };
  if (tab === 'face') pane.replaceChildren(pick('faces', SQUAD.map(x => [x.id, x.name, (b, id, n) => { const i = el('img'); i.src = `./models/face-${id}.webp`; i.alt = ''; i.width = i.height = 96; b.append(i, el('span', '', n)); }]), l.face, id => { stage.zoom(1); wearIt({ face: id }); }));
  if (tab === 'kit') pane.replaceChildren(
    pick('pats', PATTERNS.map(([id, n]) => [id, n, b => { const s = el('i'); s.style.background = { solid: l.c1, stripes: `repeating-linear-gradient(90deg,${l.c1} 0 9px,${l.c2} 9px 18px)`, hoops: `repeating-linear-gradient(${l.c1} 0 10px,${l.c2} 10px 20px)`, halves: `linear-gradient(90deg,${l.c1} 50%,${l.c2} 50%)`, sash: `linear-gradient(135deg,${l.c1} 40%,${l.c2} 40% 60%,${l.c1} 60%)`, chevron: `linear-gradient(${l.c1} 38%,${l.c2} 38% 62%,${l.c1} 62%)`, fade: `linear-gradient(${l.c1},${l.c2})` }[id]; b.append(s, el('span', '', n)); }]), l.pattern, id => { stage.zoom(0); wearIt({ pattern: id }); }),
    pick('parts', PARTS.map(([id, n]) => [id, n, b => { const s = el('i'); s.style.background = l[id]; b.append(s, el('span', '', n)); }]), part, id => { part = id; }),
    pick('swatch', COLOURS.map(c => [c, `${PARTS.find(x => x[0] === part)[1]} ${c}`, b => { b.style.background = c; }]), l[part], c => { stage.zoom(0); wearIt({ [part]: c }); }));
  if (tab === 'name') { const f = (id, lab, max, mode) => { const w = el('label', '', lab), i = el('input'); i.value = l[id]; i.maxLength = max; i.inputMode = mode; i.autocomplete = 'off'; i.spellcheck = false; i.onfocus = () => stage.showBack(); i.oninput = () => { const v = id === 'num' ? i.value.replace(/\D/g, '').slice(0, 2) : i.value.toUpperCase().slice(0, 12); if (v !== i.value) i.value = v; wearIt({ [id]: v || (id === 'num' ? '7' : '') }); }; w.append(i); return w; }; const box = el('div', 'nameit'); box.append(f('name', 'Name on the shirt', 12, 'text'), f('num', 'Number', 2, 'numeric')); pane.replaceChildren(box); }
  if (tab === 'party') pane.replaceChildren(pick('moves', PARTY.map(([id, n]) => [id, n, b => b.append(el('span', '', n))]), l.party, id => { wearIt({ party: id }); stage.zoom(0); stage.preview(id); }));
}
async function openLocker() { await Promise.race([booted, wait(12000)]); await stage.wipe(() => { show('locker'); tab = 'face'; stage.locker(); locker(); }); }
const luck = a => a[Math.random() * a.length | 0];
const surprise = () => { const c1 = luck(COLOURS); let c2 = luck(COLOURS); while (c2 === c1) c2 = luck(COLOURS); wearIt({ face: luck(SQUAD).id, pattern: luck(PATTERNS)[0], c1, c2, shorts: luck([c1, c2, '#14161c', '#f5f7fa']), socks: luck([c1, c2]), trim: luck([c2, '#ffffff', '#14161c']), boots: luck(COLOURS), num: String(1 + Math.random() * 99 | 0) }); stage.zoom(0); locker(); };

/* ---------- TV graphics ---------- */
let bannerT = 0; const banner = (word, k) => { const b = $('#banner'); clearTimeout(bannerT); b.hidden = true; void b.offsetWidth; b.dataset.k = k; b.querySelector('b').textContent = word; b.querySelector('i').textContent = k ? `+${PTS[k]}` : 'No goal'; b.hidden = false; bannerT = setTimeout(() => { b.hidden = true; }, 2300); };
let rollT = 0; const roll = to => { const e = $('#score'), from = +e.textContent || 0; cancelAnimationFrame(rollT); if (calm || from === to) { e.textContent = to; return; } e.classList.remove('hit'); void e.offsetWidth; if (to > from) e.classList.add('hit'); const t0 = performance.now(), f = t => { const k = Math.min(1, (t - t0) / 650); e.textContent = Math.round(from + (to - from) * (1 - (1 - k) ** 3)); if (k < 1) rollT = requestAnimationFrame(f); }; rollT = requestAnimationFrame(f); };

/* ---------- screens ---------- */
const show = id => { document.querySelectorAll('.screen').forEach(s => { s.hidden = s.id !== id; }); document.body.dataset.screen = id; };
const bestEver = () => Math.max(save.best, 0, ...Object.values(save.bests));
function homeText() {
  levelUI();
  const d = today(), s = save.days[d];
  $('#play').textContent = s?.done ? `See tonight's result: ${s.score}` : s?.r?.length ? `Carry on from shot ${s.r.length + 1}` : 'Play tonight\'s seven';
  $('#night').textContent = `Night ${dayNo(d) + 1}, ${nice(d)}`;
  const k = streak(); $('#streak').textContent = [k ? `${k} night${k > 1 ? 's' : ''} in a row` : '', bestEver() ? `Endless best ${bestEver()}` : '', `Next quiz in ${untilNext()}`].filter(Boolean).join('  ·  ');
}
function home() { match = null; $('#duelbar').hidden = true; $('#skipshot').hidden = true; homeText(); show('home'); stage.home(); stage.setNight(save.days[today()]?.done ? 1 : 0); }
const leave = async () => { stopClock(); token++; sound.play('tap'); await stage.wipe(home); };

/* ---------- one match ---------- */
let match = null, token = 0, clock = 0, tickN = 0;
const stopClock = () => { clearInterval(clock); clock = 0; };
function lamps(total) { const b = $('#lamps'); b.replaceChildren(...Array.from({ length: 25 }, () => el('i'))); b.setAttribute('aria-label', `${total} seconds`); }
function runClock(total, on, end) {
  stopClock(); lamps(total); const t0 = performance.now(); let gone = 0; tickN = 0; const L = $('#lamps').children;
  clock = setInterval(() => { if (window.__freeze) return; const s = (performance.now() - t0) / 1000, k = Math.min(1, s / total), n = Math.floor(k * 25); while (gone < n) L[24 - gone++].className = 'off'; $('#lamps').classList.toggle('low', total - s < 6); if (total - s < 5.2 && Math.floor(total - s) !== tickN) { tickN = Math.floor(total - s); sound.play('tick'); } on && on(s); if (k >= 1) { stopClock(); end(); } }, 60);
  return () => (performance.now() - t0) / 1000;
}
function hud() {
  const m = match; if (m.r.length) roll(m.score); else $('#score').textContent = m.score; stage.board({ score: m.score, shot: m.r.length, of: m.duel || m.mode === 'endless' ? 0 : 7, r: m.r.slice(-7).map(x => x.t) }); $('#hudL').textContent = m.duel ? '' : 'Score'; $('.scorebox').hidden = !!m.duel;
  const n = m.mode === 'endless' ? 3 : 7;
  $('#pips').replaceChildren(...(m.duel ? [] : m.mode === 'endless' ? Array.from({ length: 3 }, (_, i) => el('b', 'life' + (i < m.miss ? ' gone' : ''))) : Array.from({ length: n }, (_, i) => { const r = m.r[i], e = el('b', i === m.r.length ? 'now' : r ? 't' + r.t : ''); if (r) e.style.setProperty('--h', r.t / 5); return e; })));
  $('#pips').setAttribute('aria-label', m.mode === 'endless' ? `${3 - m.miss} misses left` : `Shot ${Math.min(m.r.length + 1, 7)} of 7`);
}
function levelUI() {
  document.querySelectorAll('.levels').forEach(box => {
    box.replaceChildren(...LV.map(k => { const b = el('button', '', LEVELS[k].n); b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', save.level === k); b.tabIndex = save.level === k ? 0 : -1; b.onclick = () => pickLevel(k, box); b.onkeydown = e => { const i = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (i) { e.preventDefault(); pickLevel(LV[(LV.indexOf(k) + i + 3) % 3], box); } }; return b; }));
    box.nextElementSibling.textContent = LEVELS[save.level].w;
  });
  $('#topiclist').replaceChildren(...Object.entries(TOPICS).map(([k, [n, w]]) => { const b = el('button'), best = save.bests[`${k}-${save.level}`]; b.type = 'button'; b.append(el('strong', '', n), el('span', '', w), el('em', '', best ? `Best ${best}` : 'Not played yet')); b.onclick = () => { sound.start(); sound.play('tap'); endless(k); }; return b; }));
}
function pickLevel(k, box) { save.level = k; keepIt(); sound.start(); sound.play('tap'); levelUI(); box.querySelector('[aria-checked=true]').focus({ preventScroll: true }); }
const topics = () => { levelUI(); show('topics'); };

async function play(quiz, mode, date, topic) {
  const saved = mode === 'daily' && save.days[date]?.r || [];
  match = { rounds: quiz.rounds, mode, date, r: saved.slice(), score: saved.reduce((a, x) => a + x.p, 0), miss: 0, called: saved.some(x => x.c), fresh: quiz.fresh, lv: save.level, topic };
  const my = ++token; await stage.wipe(() => { show('game'); hud(); $('#ask').hidden = true; $('#card').hidden = true; });
  while (my === token) {
    const i = match.r.length; if (mode !== 'endless' && i >= 7) break;
    const rd = mode === 'endless' ? nextEndless() : match.rounds[i];
    stage.setNight(mode === 'endless' ? .5 + .5 * Math.sin(i * .55 - 1.4) : i / 6);
    const res = await round(rd, i, my); if (my !== token) return;
    match.r.push(res); match.score += res.p; if (!res.t) match.miss++;
    if (mode === 'daily') { const old = save.days[date], was = old ? old.lv || 'hard' : match.lv; match.dayLv = LV[Math.min(LV.indexOf(was), LV.indexOf(match.lv))]; save.days[date] = { r: match.r, score: match.score, done: match.r.length >= 7, lv: match.dayLv }; const ks = Object.keys(save.days).sort(); while (ks.length > 120) delete save.days[ks.shift()]; keepIt(); }
    await card(rd, res, my); if (my !== token) return;
    if (mode === 'endless' && match.miss >= 3) { const k = `${match.topic}-${match.lv}`; if (match.score > (save.bests[k] || 0)) { save.bests[k] = match.score; match.newBest = true; keepIt(); } break; }
    await stage.wipe(() => { $('#card').hidden = true; }); if (my !== token) return;
  }
  if (my !== token) return; if (mode === 'daily') sendPlay(date);
  sound.play('whistle'); await stage.wipe(() => { stage.home(); stage.setNight(1); result(); });
}
const all = () => [...NAMES.map(N), ...PATHS.map(P), ...PICKS.map(K), ...FACTS, ...pool];
const keyOf = r => r.id || r.q || r.a;
function nextEndless() {
  const { topic, lv } = match, n = match.r.length, want = LEVELS[lv].d, set = all().filter(r => topic === 'all' || topicOf(r) === topic);
  const type = (topic === 'all' || topic === 'stars' ? ['name', 'pick', 'path', 'pick'] : ['pick', 'name', 'pick'])[n % (topic === 'all' || topic === 'stars' ? 4 : 3)];
  const unseen = () => set.filter(r => !save.seen.includes(keyOf(r))); let c = unseen();
  if (!c.length) { const gone = new Set(set.map(keyOf)); save.seen = save.seen.filter(k => !gone.has(k)); c = unseen(); }
  // The right difficulty comes first, then the right kind of question.
  const near = r => Math.min(...(lv === 'easy' && r.type === 'name' ? [1, 2] : want).map(d => Math.abs(d - (r.d || 2)))), best = Math.min(...c.map(near)); c = c.filter(r => near(r) === best);
  const t = c.filter(r => r.type === type); if (t.length) c = t;
  // Avoid asking the same kind of thing twice running, such as two winners in a row.
  const fam = r => keyOf(r).replace(/-?\d+$/, ''), recent = match.fam ||= [], v = c.filter(r => !recent.includes(fam(r))); if (v.length) c = v;
  const r = c[Math.random() * c.length | 0]; recent.push(fam(r)); if (recent.length > 3) recent.shift(); save.seen.push(keyOf(r)); keepIt(); return r;
}
// Easy: the options to choose from. Lists hold every right answer, so any name that shares nothing with the list is wrong.
function tilesFor(rd) {
  if (rd.type === 'pick') return shuffle(rd.o.map((n, i) => ({ n, ok: !i })));
  if (rd.type === 'path') return shuffle([{ n: rd.a, ok: true }, ...shuffle(PATHS.filter(p => p.a !== rd.a && p.clubs.join() !== rd.clubs.join())).slice(0, 3).map(p => ({ n: p.a, ok: false }))]);
  const A = parse(rd.list, rd.kind), keys = new Set(A.flatMap(a => a.keys)), by = shuffle(A).sort((a, b) => a.t - b.t), right = [by[0], by[by.length >> 1], by[by.length - 1]];
  const got = []; for (const a of shuffle(NAMES.filter(n => n.kind === rd.kind).flatMap(n => parse(n.list, n.kind)).filter(a => a.t <= 3))) { if (a.keys.some(k => keys.has(k))) continue; a.keys.forEach(k => keys.add(k)); got.push(a); if (got.length === 3) break; }
  return shuffle([...right.map(a => ({ n: a.n, t: a.t, ok: true })), ...got.map(a => ({ n: a.n, ok: false }))]);
}
const mask = (name, k) => name.split(' ').map(w => [...w].map((c, i) => i < k || !/\p{L}/u.test(c) ? c : '_').join(' ')).join('   ');

// One question. Resolves once the shot has been watched: { t: finish, p: points, a: answer, c: called }
async function round(rd, i, my) {
  const Q = $('#ask'), form = $('#form'), inp = $('#answer'), msg = $('#msg'), opts = $('#opts'), path = $('#path'), hint = $('#hint'), lv = match.lv, easy = lv === 'easy';
  hud(); $('#card').hidden = true; $('#clue').textContent = ''; msg.textContent = ''; msg.className = ''; opts.replaceChildren(); path.replaceChildren(); $('#chips').replaceChildren(); inp.value = ''; form.classList.remove('no');
  const isName = rd.type === 'name', isPath = rd.type === 'path', canCall = isName && !easy && !match.called && match.mode !== 'endless' && !match.duel;
  $('#q').textContent = isPath ? 'Who played for these clubs, in this order?' : rd.q; $('#sub').textContent = isPath ? easy ? 'One guess. Quicker is better.' : 'A new club lights up every few seconds. Get it early for a better goal.' : isName ? (rd.s || '') + (easy ? '. Three of these are right, and the rarest is the best goal.' : '') : 'One guess. Quicker is better.';
  const tiles = easy || rd.type === 'pick' ? tilesFor(rd) : null; form.hidden = !!tiles; inp.placeholder = isPath ? 'Type a player' : { person: 'Type a name', club: 'Type a club', place: 'Type a country' }[rd.kind] || 'Type an answer';
  const call = $('#call'); call.hidden = !canCall; call.setAttribute('aria-pressed', 'false'); $('#skip').hidden = !!tiles; $('#skip').textContent = 'Skip'; hint.hidden = lv !== 'medium'; hint.disabled = false; hint.textContent = tiles ? 'Take two away' : 'Hint';
  Q.classList.remove('in'); await stage.ask(i); if (my !== token) return; Q.hidden = false; void Q.offsetWidth; Q.classList.add('in'); stage.focus(1); if (i === 0) sound.play('whistle');
  const answers = isName ? parse(rd.list, rd.kind) : isPath ? [person(rd.a, rd.al)] : [];
  let shown = 0; const reveal = () => { const e = el('li', '', rd.clubs[shown]); path.append(e); shown++; };
  const out = await new Promise(done => {
    let over = false; let hinted = 0; const fin = r => { if (over) return; if (hinted && r.t > 2) r.t = 2; over = true; stopClock(); done(r); };
    const accept = a => { if (isPath) { const left = 1 - (shown - 1) / Math.max(1, rd.clubs.length - 1); return fin({ t: left > .74 ? 5 : left > .49 ? 4 : left > .24 ? 3 : left > .01 ? 2 : 1, a: rd.a }); } fin({ t: a.t, a: a.n }); };
    const wrong = (t = 'Not on the list. Keep going.') => { msg.textContent = t; msg.className = 'bad'; form.classList.remove('no'); void form.offsetWidth; form.classList.add('no'); sound.play('bad'); inp.select(); };
    let asked = null;
    form.onsubmit = e => {
      e.preventDefault(); sound.start(); if (!inp.value.trim()) return; const f = find(inp.value, answers); $('#chips').replaceChildren();
      if (f.hit) return accept(f.hit);
      if (f.ask) { if (f.ask.length === 1 && asked === inp.value) return accept(f.ask[0]); asked = inp.value; msg.className = ''; msg.textContent = f.ask.length > 1 ? 'Which one?' : 'Did you mean this? Press Enter again to shoot.'; f.ask.forEach(a => { const b = el('button', 'chip', a.n); b.type = 'button'; b.onclick = () => accept(a); $('#chips').append(b); }); return; }
      wrong(isPath ? 'Not him. Keep going.' : undefined);
    };
    $('#skip').onclick = () => fin({ t: 0, a: null, skip: true });
    call.onclick = () => { const v = call.getAttribute('aria-pressed') !== 'true'; call.setAttribute('aria-pressed', v); sound.play('tap'); inp.focus({ preventScroll: true }); };
    const total = LEVELS[lv][rd.type], gap = isPath ? Math.min(4.2, 18 / (rd.clubs.length - 1)) : 0;
    const speed = s => s < total * .25 ? 5 : s < total * .44 ? 4 : s < total * .69 ? 3 : 2;
    if (tiles) tiles.forEach(o => { const b = el('button', 'opt', o.n); b.type = 'button'; b.style.setProperty('--n', opts.children.length); b.dataset.ok = o.ok ? 1 : ''; b.onclick = () => { if (over) return; const s = el0(); [...opts.children].forEach(x => { x.disabled = true; if (x.dataset.ok) x.classList.add('yes'); }); if (!o.ok) b.classList.add('nope'); stopClock(); hint.disabled = true; sound.play(o.ok ? 'good' : 'bad'); setTimeout(() => fin({ t: o.ok ? o.t || speed(s) : 0, a: o.n, wrong: !o.ok }), 650); }; opts.append(b); });
    let target = null; hint.onclick = () => {
      if (over) return; hinted++; sound.play('tap'); call.hidden = true; call.setAttribute('aria-pressed', 'false');
      if (tiles) { shuffle([...opts.children].filter(b => !b.dataset.ok)).slice(0, 2).forEach(b => b.remove()); hint.disabled = true; return; }
      if (!target) { const low = Math.min(...answers.map(a => a.t)); target = shuffle(answers.filter(a => a.t === low))[0].n; }
      $('#clue').textContent = mask(target, hinted); hint.textContent = 'Another letter'; if (hinted >= 3) hint.disabled = true; inp.focus({ preventScroll: true });
    };
    if (isPath) { reveal(); if (easy) while (shown < rd.clubs.length) reveal(); }
    const el0 = runClock(total, s => { if (isPath && shown < rd.clubs.length && s > shown * gap) { reveal(); sound.play('tap'); } }, () => fin({ t: 0, a: null, late: true }));
    if (!tiles) inp.focus({ preventScroll: true });
  });
  if (my !== token) return;
  const called = canCall && call.getAttribute('aria-pressed') === 'true'; let t = out.t, p = PTS[t]; if (called) { match.called = true; if (t >= 4) p *= 2; else { out.short = t; t = 0; p = 0; } }
  Q.classList.remove('in'); inp.blur(); stage.focus(0); await wait(160); Q.hidden = true; $('#skipshot').hidden = false;
  await stage.shoot(t || (out.late || out.skip ? 'over' : 'save'), { quick: !!match?.duel }); $('#skipshot').hidden = true;
  return { t, p, a: out.a, c: called || undefined, late: out.late, skip: out.skip, short: out.short, wrong: out.wrong };
}
async function card(rd, res, my) {
  const c = $('#card'); hud(); $('#banner').hidden = true; c.dataset.t = res.t;
  $('#fin').textContent = res.t ? FIN[res.t] : res.late ? 'Out of time' : res.skip ? 'Skipped' : 'Saved';
  $('#pts').textContent = res.t ? `+${res.p}` : '0';
  const t = $('#said'); t.textContent = '';
  if (rd.type === 'name' && res.wrong) t.textContent = `${res.a} is not one of them. ${shuffle(parse(rd.list, rd.kind).filter(a => a.t <= 2)).slice(0, 2).map(a => a.n).join(' or ')} would have scored.`;
  else if (rd.type === 'name') { const A = parse(rd.list, rd.kind), top = A.filter(a => a.t === Math.max(...A.map(x => x.t)) && a.n !== res.a); t.textContent = res.short ? `You called it, but ${res.a} is too common. That needed a knuckleball or better.` : res.t ? `${res.a}${res.c ? ', called and doubled' : ''}.` : ''; const best = shuffle(top).slice(0, 2).map(a => a.n).join(' or '); if (res.t < 5 && best) t.textContent += ` The rarest you could have said: ${best}.`; }
  else t.textContent = rd.type === 'path' ? `It was ${rd.a}.` : res.wrong || !res.t ? `The answer was ${rd.o[0]}.` : `${rd.o[0]} is right.`;
  $('#fact').textContent = rd.f || ''; const last = match.mode === 'endless' ? match.miss >= 3 : match.r.length >= 7; $('#next').textContent = last ? 'Full time' : 'Next shot'; c.hidden = false; $('#next').focus({ preventScroll: true });
  await new Promise(r => { $('#next').onclick = () => { $('#next').onclick = null; sound.play('tap'); r(); }; });
}

/* ---------- sharing: the score and the shots, never the answers ---------- */
const SQUARES = ['⬛', '⬜', '🟨', '🟧', '🟥', '🔥'];
function shareText(m) {
  const lv = LEVELS[m.dayLv || m.lv].n, goals = m.r.filter(x => x.t).length, k = m.mode === 'daily' ? streak() : 0, link = onClaude ? '' : location.origin + location.pathname;
  const head = m.mode === 'endless' ? `⚽ Seven Shots endless: ${TOPICS[m.topic][0]} (${lv})` : `⚽ Seven Shots, night ${dayNo(m.date) + 1} (${lv})`;
  const score = m.mode === 'endless' ? `${m.score} points, ${goals} goal${goals === 1 ? '' : 's'}` : `${m.score} points, ${goals}/7 scored`;
  return [head, score, (m.r.length > 21 ? '…' : '') + m.r.slice(-21).map(x => SQUARES[x.t]).join(''), k > 1 ? `${k} nights in a row` : '', 'Can you beat it?', link].filter(Boolean).join('\n');
}
async function copy(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { }
  // Browsers inside apps such as Instagram often block the line above, so fall back to the older way.
  const a = el('textarea'); a.value = text; a.readOnly = true; a.style.cssText = 'position:fixed;top:0;opacity:0'; document.body.append(a); a.select(); a.setSelectionRange(0, text.length); let ok = false; try { ok = document.execCommand('copy'); } catch { } a.remove(); return ok;
}

/* ---------- result ---------- */
function result(day) {
  const m = day || match, daily = m.mode === 'daily' || m.mode === 'past'; show('result'); $('#rnight').textContent = m.mode === 'endless' ? `Endless: ${TOPICS[m.topic][0]}, ${LEVELS[m.lv].n.toLowerCase()}` : `Night ${dayNo(m.date) + 1}, ${nice(m.date)}, ${LEVELS[m.dayLv || m.lv].n.toLowerCase()}`;
  $('#total').textContent = m.score; const g = m.r.filter(x => x.t).length;
  $('#sum').textContent = m.mode === 'endless' ? `${g} goal${g === 1 ? '' : 's'} before three misses. ${m.newBest ? 'That is your best run.' : `Your best here is ${save.bests[`${m.topic}-${m.lv}`] || 0}.`}` : `${g} of 7 scored.` + (m.mode === 'daily' ? ` Next quiz in ${untilNext()}.` : '');
  $('#rows').replaceChildren(...m.r.map((x, i) => { const li = el('li', 't' + x.t), rd = m.rounds?.[i]; const b = el('i'); b.style.setProperty('--h', Math.max(.06, x.t / 5)); const w = el('div'); w.append(el('strong', '', x.t ? FIN[x.t] : x.late ? 'Out of time' : x.skip ? 'Skipped' : 'Saved'), el('span', '', x.a ? x.a : daily && rd ? (rd.type === 'path' ? rd.a : 'No answer') : 'No answer')); li.append(b, w, el('em', '', x.p)); return li; }).slice(-14));
  const text = shareText(m), sb = $('#share'); $('#sharetext').textContent = text; sb.textContent = 'Share your score';
  sb.onclick = async () => { sound.play('tap'); const ok = await copy(text); sb.textContent = ok ? 'Copied, now paste it' : 'Select the text below to copy'; clearTimeout(sb.t); if (ok) sb.t = setTimeout(() => { sb.textContent = 'Share your score'; }, 2500); };
  $('#again').textContent = m.mode === 'endless' ? 'Go again' : 'Play endless'; $('#change').hidden = m.mode !== 'endless'; $('#again').onclick = () => { sound.start(); sound.play('tap'); m.mode === 'endless' ? endless(m.topic) : topics(); }; $('#board').hidden = true; if (m.mode === 'daily') board(m);
}
async function sendPlay(date) {
  if (!db || !uid) return; const s = save.days[date];
  try { const ref = db.doc('plays/' + uid), g = await ref.get(), d = g.exists ? JSON.parse(JSON.stringify(g.data())) : { days: {} }; d.days ||= {}; if (d.days[date]) return; d.days[date] = { s: s.score, f: s.r.map(x => x.t), a: s.r.map(x => x.a || '') }; const k = Object.keys(d.days).sort(); while (k.length > 45) delete d.days[k.shift()]; await ref.set(d); board(match || { date }); } catch { }
}
async function board(m) {
  if (!db || !user) return;
  try {
    const s = await db.collection('plays').limit(300).get(), rows = s.docs.map(d => ({ id: d.id, d: d.data()?.days?.[m.date] })).filter(x => x.d && Number.isFinite(x.d.s)).sort((a, b) => b.d.s - a.d.s); if (!rows.length || $('#result').hidden) return;
    const top = rows.slice(0, 10), me = rows.findIndex(r => r.id === uid); if (me > 9) top.push(rows[me]); const ps = await user.profiles(top.map(r => r.id)).catch(() => ({}));
    $('#boardrows').replaceChildren(...top.map(r => { const li = el('li', r.id === uid ? 'me' : ''); li.append(el('b', '', rows.indexOf(r) + 1), el('span', '', r.id === uid ? 'You' : ps?.[r.id]?.name || 'Someone'), el('em', '', r.d.s)); return li; })); $('#board').hidden = false;
    if (rows.length > 2) [...$('#rows').children].forEach((li, i) => { const a = m.r?.[i]?.a; if (!a) return; const n = rows.filter(r => r.d.a?.[i] === a).length; const sp = li.querySelector('span'); if (!sp.dataset.n) { sp.dataset.n = 1; sp.textContent += `, said by ${n} of ${rows.length}`; } });
  } catch { }
}

/* ---------- two players, one phone ---------- */
async function duel() {
  const names = [$('#p1').value.trim() || 'Player 1', $('#p2').value.trim() || 'Player 2']; save.names = [$('#p1').value.trim(), $('#p2').value.trim()]; keepIt();
  const c = [...NAMES.map(N), ...pool.filter(r => r.type === 'name')].filter(r => parse(r.list, r.kind).length >= 13), rd = c[Math.random() * c.length | 0], answers = parse(rd.list, rd.kind), used = [];
  match = { duel: true, mode: 'duel', r: [], score: 0, miss: 0 }; const lives = [3, 3], my = ++token; let turn = Math.random() < .5 ? 0 : 1, n = 0;
  await stage.wipe(() => { show('game'); hud(); $('#ask').hidden = true; $('#card').hidden = true; stage.jumpNight(.55); });
  const draw = () => { $('#duelbar').replaceChildren(...names.map((nm, i) => { const d = el('div', i === turn ? 'on' : ''); d.append(el('span', '', nm)); const l = el('span', 'hearts'); l.setAttribute('aria-label', `${lives[i]} lives`); for (let k = 0; k < 3; k++) l.append(el('b', k < lives[i] ? '' : 'gone')); d.append(l); return d; })); };
  $('#duelbar').hidden = false; const Q = $('#ask'), form = $('#form'), inp = $('#answer'), msg = $('#msg');
  while (lives[0] && lives[1] && used.length < answers.length) {
    draw(); $('#q').textContent = rd.q; $('#sub').textContent = `${rd.s ? rd.s + '. ' : ''}${answers.length - used.length} left.`; $('#path').replaceChildren(); $('#opts').replaceChildren(); $('#chips').replaceChildren(); $('#call').hidden = true; $('#hint').hidden = true; $('#clue').textContent = ''; $('#skip').hidden = false; $('#skip').textContent = 'Give up this turn'; form.hidden = false; inp.value = ''; inp.placeholder = `${names[turn]}, your turn`; msg.textContent = ''; msg.className = '';
    await (n ? stage.ask(n) : stage.ask(0)); if (my !== token) break; Q.hidden = false; void Q.offsetWidth; Q.classList.add('in'); stage.focus(1);
    const hit = await new Promise(done => {
      const fin = a => { stopClock(); done(a); }; form.onsubmit = e => { e.preventDefault(); const f = find(inp.value, answers); $('#chips').replaceChildren(); const go = a => { if (used.includes(a)) { msg.className = 'bad'; msg.textContent = `${a.n} has gone.`; inp.select(); sound.play('bad'); } else fin(a); }; if (f.hit) return go(f.hit); if (f.ask) { msg.className = ''; msg.textContent = f.ask.length > 1 ? 'Which one?' : 'Did you mean this?'; f.ask.forEach(a => { const b = el('button', 'chip', a.n); b.type = 'button'; b.onclick = () => go(a); $('#chips').append(b); }); return; } msg.className = 'bad'; msg.textContent = 'Not on the list.'; form.classList.remove('no'); void form.offsetWidth; form.classList.add('no'); sound.play('bad'); inp.select(); };
      $('#skip').onclick = () => fin(null); runClock(15, null, () => fin(null)); inp.focus({ preventScroll: true });
    });
    if (my !== token) break; Q.classList.remove('in'); inp.blur(); stage.focus(0); await wait(140); Q.hidden = true; $('#skipshot').hidden = false; if (hit) used.push(hit); else lives[turn]--;
    draw(); await stage.shoot(hit ? hit.t : 'over', { quick: true }); $('#skipshot').hidden = true; if (my !== token) break; turn = 1 - turn; n++; if (lives[0] && lives[1]) await stage.wipe();
  }
  $('#duelbar').hidden = true; if (my !== token) return; const w = lives[0] === lives[1] ? -1 : lives[0] ? 0 : 1; sound.play('whistle');
  await stage.wipe(() => { stage.home(); stage.setNight(1); show('duelend'); $('#dwin').textContent = w < 0 ? 'A draw' : `${names[w]} wins`; $('#dsum').textContent = used.length === answers.length ? 'You named every answer on the list.' : `You named ${used.length} of ${answers.length} between you. The ones you missed: ${shuffle(answers.filter(a => !used.includes(a))).slice(0, 8).map(a => a.n).join(', ')}.`; });
}

/* ---------- past nights ---------- */
function past() {
  const t = today(), ds = []; for (let d = addDays(t, -1); d >= LAUNCH && ds.length < 60; d = addDays(d, -1)) ds.push(d);
  $('#pastlist').replaceChildren(...ds.map(d => { const b = el('button', '', ''), s = save.days[d]; b.append(el('span', '', `Night ${dayNo(d) + 1}`), el('span', '', nice(d)), el('em', '', s?.done ? s.score : 'Play')); b.onclick = async () => { sound.start(); play(await quizFor(d), 'past', d); }; return b; })); $('#pastnone').hidden = ds.length > 0; show('past');
}

/* ---------- wiring ---------- */
const press = (id, f) => { $(id).onclick = e => { sound.start(); sound.play('tap'); f(e); }; };
press('#play', async () => { const d = today(), s = save.days[d]; if (s?.done) { const q = await quizFor(d); match = { mode: 'daily', date: d, r: s.r, score: s.score, rounds: q.rounds, lv: s.lv || 'hard' }; return result(); } $('#play').disabled = true; const q = await quizFor(d); await Promise.race([booted, wait(9000)]); $('#play').disabled = false; play(q, 'daily', d); });
const endless = async topic => { await Promise.race([booted, wait(9000)]); play({ rounds: [] }, 'endless', null, topic); };
press('#bEndless', topics); press('#topicx', home); press('#change', topics); press('#bTwo', () => { $('#p1').value = save.names[0]; $('#p2').value = save.names[1]; show('two'); }); press('#bPast', past); press('#bPlayer', openLocker); press('#lockdone', () => stage.wipe(home)); press('#luck', surprise); $('#tabs').querySelectorAll('button').forEach(b => { b.onclick = () => { sound.play('tap'); tab = b.dataset.t; stage.zoom(tab === 'face' ? 1 : 0); locker(); }; });
{ let x = null; const L = $('#locker'); L.addEventListener('pointerdown', e => { if (!e.target.closest('.panel')) { x = e.clientX; L.setPointerCapture(e.pointerId); } }); L.addEventListener('pointermove', e => { if (x != null) { stage.turn((e.clientX - x) * .011); x = e.clientX; } }); L.addEventListener('pointerup', () => { x = null; }); L.addEventListener('pointercancel', () => { x = null; }); }
press('#bHow', () => $('#how').showModal()); press('#howx', () => $('#how').close()); press('#quit', leave); press('#rhome', () => stage.wipe(home)); press('#dagain', duel); press('#dhome', () => stage.wipe(home)); press('#twox', home); press('#pastx', home);
$('#twoform').onsubmit = e => { e.preventDefault(); sound.start(); duel(); };
$('#skipshot').onclick = () => stage.skip(); $('#gl').onclick = () => { if (!$('#skipshot').hidden) stage.skip(); };
const muteUI = () => document.querySelectorAll('.mute').forEach(b => { b.setAttribute('aria-pressed', save.mute); b.setAttribute('aria-label', save.mute ? 'Turn sound on' : 'Turn sound off'); });
document.querySelectorAll('.mute').forEach(b => { b.onclick = () => { sound.start(); save.mute = !save.mute; sound.mute(save.mute); keepIt(); muteUI(); }; }); muteUI();
addEventListener('keydown', e => { if (e.key === 'Enter' && !$('#skipshot').hidden) { e.preventDefault(); stage.skip(); } if (/^[1-6]$/.test(e.key) && !$('#ask').hidden && $('#form').hidden) $('#opts').children[e.key - 1]?.click(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && document.body.dataset.screen === 'home') homeText(); });
paintPage(); home();
