// Reading answers: parsing the compact lists, forgiving typos, checking quizzes.
export const norm = s => String(s).toLowerCase().replace(/ø/g, 'o').replace(/ı/g, 'i').replace(/ł/g, 'l').replace(/đ/g, 'd').replace(/ß/g, 'ss').replace(/æ/g, 'ae')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/['’`.]/g, '').replace(/[^a-z0-9]+/g, ' ').trim().replace(/^the /, '').replace(/ (fc|cf|afc)$/, '');

const surname = n => { const w = norm(n).split(' '); if (w.length < 2) return []; const out = [w[w.length - 1]], i = w.findIndex((x, j) => j > 0 && /^(van|de|di|el|del|der|von|da|dos|mac)$/.test(x)); if (i > 0 && i < w.length - 1) out.push(w.slice(i).join(' ')); return out; };

// "1:Brazil,Germany/West Germany;5:Uruguay" -> [{ n, t, keys }]
export function parse(list, kind) {
  const out = [];
  for (const g of String(list).split(';')) {
    const m = g.match(/^\s*([1-5])\s*:(.*)$/s); if (!m) continue;
    for (const a of m[2].split(',')) { const v = a.split('/').map(x => x.trim()).filter(Boolean); if (!v.length) continue; const keys = new Set(v.map(norm)); if (kind === 'person') surname(v[0]).forEach(k => keys.add(k)); out.push({ n: v[0], t: +m[1], keys: [...keys] }); }
  }
  return out;
}
export const person = (a, al = []) => ({ n: a, t: 0, keys: [...new Set([a, ...al].map(norm).concat(surname(a)))] });

function dist(a, b, max) { // Levenshtein with neighbouring swaps
  if (Math.abs(a.length - b.length) > max) return 99;
  let p2 = null, p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) { c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (p2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) c[j] = Math.min(c[j], p2[j - 2] + 1); } p2 = p; p = c; }
  return p[b.length];
}
// -> { hit } | { ask: [answers] } | {}
export function find(text, answers) {
  const q = norm(text); if (!q) return {};
  const exact = answers.filter(a => a.keys.includes(q));
  if (exact.length === 1) return { hit: exact[0] };
  if (exact.length > 1) return { ask: exact };
  const max = q.length >= 7 ? 2 : q.length >= 5 ? 1 : 0; if (!max) return {};
  let best = 99, got = [];
  for (const a of answers) { let d = 99; for (const k of a.keys) if (k.length >= 4) d = Math.min(d, dist(q, k, max)); if (d < best) { best = d; got = [a]; } else if (d === best && d < 99) got.push(a); }
  if (best > max) return {};
  return best === 1 && got.length === 1 ? { hit: got[0] } : { ask: got.slice(0, 3) };
}

const str = (x, n = 260) => typeof x === 'string' && x.trim().length > 0 && x.length <= n;
export function goodRound(r) {
  if (!r || typeof r !== 'object') return false;
  if (r.type === 'name') return str(r.q) && str(r.list, 9000) && parse(r.list, r.kind).length >= 5;
  if (r.type === 'path') return str(r.a, 60) && Array.isArray(r.clubs) && r.clubs.length >= 3 && r.clubs.length <= 12 && r.clubs.every(c => str(c, 60));
  if (r.type === 'pick') return str(r.q) && Array.isArray(r.o) && r.o.length === 4 && r.o.every(c => str(c, 80)) && new Set(r.o).size === 4;
  return false;
}
export const goodQuiz = q => !!q && Array.isArray(q.rounds) && q.rounds.length === 7 && q.rounds.every(goodRound);
