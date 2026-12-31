import type { Question } from '../shared/types';
const DROP = new Set(['a', 'an', 'the', 'my', 'your', 'their', 'his', 'her', 'some', 'to', 'of', 'i', 'someone', 'something', 'people', 'lots', 'more', 'it', 'its', 'is', 'im', 'um', 'uh']);
export function norm(s: string) {
  const w = s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean);
  const k = w.filter(x => !DROP.has(x)); return (k.length ? k : w).map(x => (x.length > 3 && x.endsWith('s') && !x.endsWith('ss') ? x.slice(0, -1) : x)).join(' ');
}
function lev(a: string, b: string) { if (Math.abs(a.length - b.length) > 2) return 9; const d = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { let p = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1)); p = t; } } return d[b.length]; }
/** Best survey answer for free text, or -1. Exact and alias matches first, then small typos, then a whole-phrase containment. */
export function match(q: Question, text: string): number {
  const n = norm(text); if (!n) return -1; const all = q.answers.map(a => [a.text, ...(a.aliases || [])].map(norm));
  for (let i = 0; i < all.length; i++) if (all[i].includes(n)) return i;
  let best = -1, bd = 9; all.forEach((l, i) => l.forEach(x => { if (Math.min(x.length, n.length) < 4) return; const d = x[0] === n[0] && x.length === n.length && [...x].sort().join('') === [...n].sort().join('') ? 1 : lev(x, n); const ok = Math.max(x.length, n.length) >= 8 ? 2 : 1; if (d <= ok && d < bd) { bd = d; best = i; } })); if (best >= 0) return best;
  let len = 0; all.forEach((l, i) => l.forEach(x => { if (x.length >= 3 && x.length > len && ` ${n} `.includes(` ${x} `)) { best = i; len = x.length; } })); return best;
}
