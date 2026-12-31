// Plays a whole test session by itself, driving the same commands a real organizer uses.
import type { Room, TeamId } from '../shared/types';
import { doBuzz, fastQs, hostAct, now, question } from './engine';
import { match } from './match';
export const next: Map<string, number> = new Map();
export function botTick(r: Room): boolean {
  const a = r.auto; if (!a?.on || r.mode !== 'test' || r.cine || r.game.paused || r.ended) return false; const g = r.game; const due = next.get(r.code) ?? 0; if (now() < due) return false; const wait = (ms: number) => next.set(r.code, now() + ms * a.speed); const act = (n: string, x: object = {}) => hostAct(r, n, x); wait(1800); const q = question(r); const hidden = () => g.revealed.map((v, i) => (v ? -1 : i)).filter(i => i >= 0);
  switch (g.phase) {
    case 'lobby': act('start'); break; case 'intro': if (now() - g.phaseAt > 19000 * Math.min(1, a.speed)) act('next'); break;
    case 'roundIntro': if (a.tie && g.round === r.config.rounds - 1 && !g.tiebreak) { act('setScore', { team: 0, score: 0 }); act('setScore', { team: 1, score: 0 }); } wait(3600); if (now() - g.phaseAt > 2600 * a.speed) act('next'); break;
    case 'faceoffReady': act('next'); wait(900); break;
    case 'faceoffActive': { const t = ((g.round + g.face.tries) % 2) as TeamId; r.undo.push({ label: 'Buzz', at: now(), game: structuredClone(g) }); doBuzz(r, t, 310 + Math.floor(Math.random() * 700)); r.rev++; wait(2600); break; }
    case 'faceoffAnswer': { const h = hidden(); if (!g.face.first) { if (g.round === 0) act('answer', { i: h.includes(1) ? 1 : h[0] }); else if ((g.round === 4 && g.face.tries === 0) || Math.random() < .3) act('wrong'); else act('answer', { i: h[Math.floor(Math.random() * Math.min(3, h.length))] }); } else if (g.round === 4 && g.face.tries === 0) act('wrong'); else act('answer', { i: h[0] }); wait(3000); break; }
    case 'playPass': act('playPass', { choice: g.round === 3 ? 'pass' : 'play' }); wait(2600); break;
    case 'guessing': { const h = hidden(); const lose = [1, 2, 5].includes(g.round); if (a.tie && g.round === r.config.rounds - 1) { act('setScore', { team: 0, score: g.scores[0] }); } if (lose && (h.length <= 3 || Math.random() < .5)) act('wrong', { silly: Math.random() < .2 }); else if (!lose && g.strikes < 2 && Math.random() < .22) act('wrong'); else act('answer', { i: h[Math.floor(Math.random() * h.length)] }); wait(2700); break; }
    case 'steal': { const h = hidden(); g.round === 2 ? act('wrong') : act('answer', { i: h[0] }); wait(4200); break; }
    case 'roundResults': { if (a.tie && g.round === r.config.rounds - 1 && !g.tiebreak && g.scores[0] !== g.scores[1]) { act('setScore', { team: 0, score: 200 }); act('setScore', { team: 1, score: 200 }); wait(800); break; } if (hidden().length) act('revealRest'); else act('next'); wait(3600); break; }
    case 'fmIntro': wait(5200); if (now() - g.phaseAt > 4600 * a.speed) act('next'); break;
    case 'fmPlay': { const Q = fastQs(r)[g.fm.q], c = g.fm.c; if (a.fmWin) { if (c === 1 && g.fm.q === 1 && !g.fm.dup) act('fmAnswer', { i: 0 }); else act('fmAnswer', { i: c }); } else if (g.fm.q === 2 && g.fm.entries[c][2].state === 'empty') act('fmPass'); else act('fmAnswer', { i: c === 0 && g.fm.q < 2 ? Q.answers.length - 1 : -1, text: c === 0 && g.fm.q < 2 ? Q.answers.at(-1)!.text : 'A very confused pigeon' }); wait(1700); break; }
    case 'fmReview': case 'fmReveal': act('next'); wait(3200); break; case 'fmHandoff': act('next'); break; case 'fmOutcome': wait(6500); if (now() - g.phaseAt > 6000 * a.speed) act('next'); break; case 'awards': act('next'); wait(3600); break; case 'winner': r.auto = null; r.rev++; break;
  } void q; void match; return true;
}
