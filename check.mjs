// Checks every quiz file and rebuilds quizzes/index.json. Run: node check.mjs
import fs from 'node:fs';
import { goodQuiz, parse, norm } from './match.js';
const order = 'name,pick,name,path,name,path,name', ok = []; let bad = 0;
const no = (f, m) => { console.log(`${f}: ${m}`); bad++; };
for (const f of fs.readdirSync('quizzes').filter(f => /^\d{4}-\d\d-\d\d\.json$/.test(f)).sort()) {
  const n = bad; let q; try { q = JSON.parse(fs.readFileSync('quizzes/' + f, 'utf8')); } catch (e) { no(f, 'not valid JSON'); continue; }
  if (!goodQuiz(q)) { no(f, 'wrong shape: the game would ignore it'); continue; }
  if (q.date !== f.slice(0, 10)) no(f, 'date does not match the file name');
  if (q.rounds.map(r => r.type).join() !== order) no(f, 'rounds are not in the order ' + order);
  q.rounds.forEach((r, i) => {
    for (const k of ['q', 's', 'f']) if (r[k] && r[k].length > 200) no(f, `round ${i + 1}: ${k} is over 200 characters`);
    if (r.type !== 'name') return; const a = parse(r.list, r.kind), t = new Set(a.map(x => x.t)), names = a.map(x => norm(x.n));
    if (a.length < 7 || a.length > 40) no(f, `round ${i + 1}: ${a.length} answers, wanted 7 to 40`);
    if (t.size < 3 || !(t.has(4) || t.has(5))) no(f, `round ${i + 1}: needs three tiers, one of them 4 or 5`);
    if (new Set(names).size < names.length) no(f, `round ${i + 1}: an answer appears twice`);
    if (!r.s) no(f, `round ${i + 1}: no window in "s"`);
  });
  if (bad === n) ok.push(f.slice(0, 10));
}
fs.writeFileSync('quizzes/index.json', JSON.stringify(ok) + '\n');
console.log(`${ok.length} good, ${bad} problems`); process.exit(bad ? 1 : 0);
