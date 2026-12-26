/** Soi cả quãng chuyển động của mọi bài chứ không chỉ hai đầu: node scripts/check-motion.mjs [tệp json ra] */
import fs from 'node:fs';
import { audit } from '../src/lib/body/hold.ts';
import { playMove } from '../src/lib/body/moves.ts';
const D = JSON.parse(fs.readFileSync('src/lib/data/exercises.json', 'utf8')), M = JSON.parse(fs.readFileSync('src/lib/data/moves.json', 'utf8')), out = {};
for (const e of D) { const r = audit(playMove(e, M[e.id])); if (r.length) out[e.id] = r; }
const n = {}; for (const r of Object.values(out)) for (const k of new Set(r.map((x) => x.k))) n[k] = (n[k] ?? 0) + 1;
console.log(D.length, 'bài,', Object.keys(out).length, 'bài có chỗ sai:', n);
if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(out, null, 1));
