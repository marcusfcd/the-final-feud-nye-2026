// Three separate projections of one room. Hidden answers exist only in hostView: the TV and phones are built from scratch, never by deleting fields.
import type { Player, Room, TeamId } from '../shared/types';
import { bank, fastQs, fmPoints, fmTotal, members, mult, now, player, question } from './engine';
import { CINES } from '../shared/cine';
import { LINES } from './nico';

const SHOWN = ['faceoffReady', 'faceoffActive', 'faceoffAnswer', 'playPass', 'guessing', 'steal', 'roundResults'];
function board(r: Room) { const g = r.game, q = question(r); if (!q || !SHOWN.includes(g.phase)) return null; return { text: q.text, slots: q.answers.map((a, i) => (g.revealed[i] ? { text: a.text, points: a.points, by: g.revealed[i] } : null)) }; }
function common(r: Room, on: Set<string>, key: string) {
  const g = r.game, c = r.config; return { code: r.code, mode: r.mode, rev: r.rev, now: now(), key, title: c.title, phase: g.phase, phaseAt: g.phaseAt, paused: g.paused, ended: !!r.ended, round: g.round, rounds: c.rounds, tiebreak: g.tiebreak, mult: mult(r), scores: g.scores, bank: g.bank, strikes: g.strikes, control: g.control, stealTeam: g.stealTeam, active: g.active, winner: g.winner, timer: g.timer,
    teams: r.teams.map(t => ({ name: t.name, color: t.color, captain: t.captain })), players: r.players.map(p => ({ id: p.id, name: p.name, avatar: p.avatar, team: p.team, ready: p.ready, on: on.has(p.id) || !!p.bot || !!p.noPhone })), face: { ids: g.face.ids, turn: g.face.turn, winner: g.face.winner, buzz: g.face.buzz, first: g.face.first && { team: g.face.first.team, hit: g.face.first.rank !== null }, tries: g.face.tries },
    result: g.result, cine: r.cine && { id: r.cine.id, startedAt: r.cine.startedAt, paused: r.cine.paused, key: r.cine.key, news: r.cine.news, next: g.phase === 'roundResults' ? g.round + 2 : g.round + 1 } };
}
function fmRows(r: Room) {
  const g = r.game, fm = g.fm; const inFm = ['fmIntro', 'fmPlay', 'fmReview', 'fmReveal', 'fmHandoff', 'fmOutcome', 'awards', 'winner'].includes(g.phase); if (!inFm) return null; const hideOne = g.phase === 'fmHandoff' || (fm.c === 1 && ['fmPlay', 'fmReview'].includes(g.phase)); const Q = fastQs(r);
  const cell = (c: 0 | 1, q: number) => { if (q >= fm.shown[c]) return null; if (c === 0 && hideOne) return { covered: true }; const e = fm.entries[c][q]; return { text: e.text || '—', points: fmPoints(r, c, q), top: e.match === 0 }; };
  const live = g.phase === 'fmPlay'; const showQ = (q: number) => fm.shown[0] > q && !hideOne; const total = fmTotal(r, true);
  return { c: fm.c, ids: fm.ids, target: r.config.fmTarget, total: hideOne ? null : total, shown: fm.shown, rows: Q.map((q, i) => ({ q: showQ(i) || (g.phase === 'fmReveal' && fm.shown[fm.c] > i) ? q.text : null, a: cell(0, i), b: cell(1, i) })), live: live ? { n: fm.q + 1, text: Q[fm.q].text, done: fm.entries[fm.c].filter(e => e.state === 'answered').length, states: fm.entries[fm.c].map(e => e.state) } : null, dup: live ? fm.dup : null, secs: [r.config.fm1, r.config.fm2] };
}
const awards = (r: Room) => (['awards', 'winner'].includes(r.game.phase) ? r.game.awards.slice(0, r.game.phase === 'winner' ? 99 : r.game.awardIdx + 1) : []);
export function tvView(r: Room, on: Set<string>, key: string) {
  const c = r.config, g = r.game; const s = g.phase === 'winner' ? g.stats : null;
  return { ...common(r, on, key), role: 'tv' as const, board: board(r), fm: fmRows(r), fx: r.fx, nico: r.nico, awards: awards(r), awardIdx: g.awardIdx, music: r.music, history: g.history, stats: s, preload: r.cineQueue ?? c.cineSched[g.phase === 'lobby' || g.phase === 'intro' ? 0 : Math.min(6, g.round + 1 >= c.rounds ? 6 : g.round + 1)],
    ui: { vol: c.vol, confetti: c.confetti, reduced: c.reducedMotion, quality: c.quality, nico: c.nico, intensity: c.nicoIntensity, bubble: c.bubbleSec, consult: c.consult, auto: !!r.auto } };
}
export type TvView = ReturnType<typeof tvView>;

export function playerView(r: Room, p: Player, on: Set<string>, key: string) {
  const g = r.game, c = r.config, t = p.team as TeamId | null; const isFace = t !== null && g.face.ids[t] === p.id; const cap = t !== null && r.teams[t].captain === p.id; const nm = (id: string | null) => player(r, id)?.name || 'your teammate'; const tn = (x: TeamId | null) => (x === null ? '' : r.teams[x].name);
  const two = g.fm.ids[1] === p.id && g.fm.ids[0] !== p.id && ['fmPlay', 'fmReview', 'fmReveal', 'fmHandoff'].includes(g.phase) && g.fm.c === 0; const phone = c.answerMode === 'phone';
  let head = 'Waiting for the organizer', sub = 'Watch the TV', tone = 'idle' as 'idle' | 'go' | 'warn' | 'win' | 'lose'; const can = { buzz: false, choose: false, answer: false, fm: false };
  const say = (h: string, s: string, k: 'idle' | 'go' | 'warn' | 'win' | 'lose' = 'idle') => { head = h; sub = s; tone = k; };
  if (r.cine) say('Nico is performing!', 'Eyes on the TV'); else if (g.paused) say('Short break', 'The organizer paused the game'); else if (t === null && g.phase !== 'lobby') say('Hang tight!', 'The organizer will put you on a team'); else switch (g.phase) {
    case 'lobby': say(p.ready ? "You're in!" : 'Get ready!', t === null ? 'The organizer is putting you on a team' : `You're on ${tn(t)}`); break;
    case 'intro': say("It's showtime!", 'Watch the TV'); break;
    case 'roundIntro': isFace ? say("You're up first!", 'Face-off time. Get your thumb ready', 'go') : say('Get ready!', g.tiebreak ? 'Sudden death tie-breaker' : `Round ${g.round + 1} is about to start`); break;
    case 'faceoffReady': isFace ? say('Get ready!', 'Wait for the buzzer to light up', 'warn') : say('Face-off!', `${nm(g.face.ids[0])} against ${nm(g.face.ids[1])}`); break;
    case 'faceoffActive': can.buzz = isFace; isFace ? say('BUZZ!', 'Tap as fast as you can', 'go') : say('Face-off!', 'Who will buzz first?'); break;
    case 'faceoffAnswer': { const me = g.face.ids[g.face.turn!] === p.id; can.answer = me && phone; me ? say(g.face.first ? 'Your chance!' : 'You got it!', g.face.first?.rank != null ? 'Beat the answer on the board' : 'Say your answer out loud', 'go') : say(`${nm(g.face.ids[g.face.turn!])} is answering`, isFace && g.face.first === null ? 'Be ready, you might get a chance' : 'Watch the TV', isFace ? 'warn' : 'idle'); break; }
    case 'playPass': { const w = g.face.winner!; can.choose = t === w && (isFace || cap); can.choose ? say('Play or pass?', 'Talk to your team, then choose', 'go') : say(t === w ? 'Your team won the face-off!' : `${tn(w)} won the face-off`, 'Waiting for their choice', t === w ? 'win' : 'idle'); break; }
    case 'guessing': if (t === g.control) { const m = members(r, t!); const nx = m[(g.turn[t!] + 1) % m.length]?.id === p.id; g.active === p.id ? (say("It's your turn!", 'Say your answer out loud', 'go'), can.answer = phone) : nx ? say("You're up next!", `${nm(g.active)} is answering`, 'warn') : say('Your team is in control', `${nm(g.active)} is answering`); } else say('Other team is answering', g.strikes === 2 ? 'One more strike and you can steal. Start whispering!' : 'Think of a steal, just in case', g.strikes === 2 ? 'warn' : 'idle'); break;
    case 'steal': if (t === g.stealTeam) { const me = cap || g.active === p.id; can.answer = me && phone; say('Steal opportunity!', me ? 'Talk it over, then give one final answer' : c.consult ? `Help ${nm(g.active)} pick one answer` : `${nm(g.active)} is answering alone`, 'go'); } else say('They can steal!', 'Look calm', 'warn'); break;
    case 'roundResults': { const w = g.result!.winner; t === w ? say(g.tiebreak ? 'You win the tie-breaker!' : 'Your team has won this round!', g.tiebreak ? 'On to Fast Money' : `+${g.result!.points} points`, 'win') : say(`${tn(w)} takes it`, 'Shake it off', 'lose'); break; }
    case 'fmIntro': case 'fmPlay': case 'fmReview': case 'fmReveal': case 'fmHandoff': { const i = g.fm.ids.indexOf(p.id); const mine = g.phase === 'fmPlay' && g.fm.ids[g.fm.c] === p.id; can.fm = mine && c.fmMode === 'phone'; if (two && g.phase !== 'fmHandoff') say('Leave the room!', 'No peeking and no listening. We will call you back', 'warn'); else if (mine) say('GO!', c.fmMode === 'phone' ? 'Type fast' : 'Answer out loud, fast', 'go'); else if (g.phase === 'fmHandoff' && i === 1) say('Come back in!', "You're up. 25 seconds, five questions".replace('25', String(c.fm2)), 'go'); else if (i >= 0 && g.phase === 'fmIntro') say("You're playing Fast Money!", i ? "You're second. Get ready to leave the room" : "You're first", 'go'); else say('Fast Money!', t === g.winner ? 'Cheer them on' : 'Watch the TV', t === g.winner ? 'win' : 'idle'); break; }
    case 'fmOutcome': case 'awards': case 'winner': t === g.winner ? say(g.phase === 'winner' ? 'Happy New Year 2027!' : 'You are the champions!', `${tn(g.winner)} wins the night`, 'win') : say(g.phase === 'winner' ? 'Happy New Year 2027!' : 'What a game!', `${tn(g.winner)} wins the night`); break;
  }
  const b = board(r); const fm = g.phase === 'fmPlay' && !two ? { n: g.fm.q + 1, text: fastQs(r)[g.fm.q].text, q: g.fm.q, dup: g.fm.dup, states: g.fm.entries[g.fm.c].map(e => e.state) } : null;
  const base = common(r, on, key); return { ...base, round: g.round, role: 'player' as const, me: { id: p.id, name: p.name, avatar: p.avatar, team: t, captain: cap, ready: p.ready }, head, sub, tone, can, question: two ? null : b?.text ?? null, left: b && !two ? b.slots.filter(x => !x).length : null, fm, sent: g.sub?.playerId === p.id ? g.sub.text : null, secret: two, mine: awards(r).filter(a => a.playerId === p.id), stat: g.phase === 'winner' ? g.stats[p.id] ?? null : null, lockout: c.earlyBuzz === 'lockout' };
}
export type PlayerView = ReturnType<typeof playerView>;

export function hostView(r: Room, on: Set<string>, key: string, extra: { tvs: number; hosts: number; saved: string; joinUrl: string | null; clips: number }) {
  const g = r.game, q = question(r); const strip = (x: any) => x && { id: x.id, text: x.text, answers: x.answers.map((a: any) => ({ text: a.text, points: a.points })) }; const B = bank();
  return { ...common(r, on, key), role: 'host' as const, config: r.config, q: g.phase === 'lobby' ? null : strip(q), revealed: g.revealed, turn: g.turn, sub: g.sub, repeat: g.repeat, fmRaw: g.fm, fm: fmRows(r) && { secs: [r.config.fm1, r.config.fm2] }, fmQs: fastQs(r).map(strip), fmPts: [0, 1].map(c => r.config.fastIds.map((_, i) => fmPoints(r, c as 0 | 1, i))), fmTotal: fmTotal(r), bankQs: { regular: B.regular.map(strip), fast: B.fast.map(strip), tie: strip(B.tie) }, history: g.history, stats: g.stats, awardsAll: g.awards, awardIdx: g.awardIdx, nico: r.nico, undo: r.undo.slice(-6).map(s => s.label).reverse(), redoN: r.redo.length, auto: r.auto, released: r.players.filter(p => p.released).map(p => p.id), musicNow: r.music, cats: Object.keys(LINES), ...extra,
    cines: CINES.map(c => ({ ...c, used: r.cineUsed.includes(c.id) })), cineQueue: r.cineQueue, slots: g.slots };
}
export type HostView = ReturnType<typeof hostView>;
