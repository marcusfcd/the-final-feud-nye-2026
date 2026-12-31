// Authoritative rules engine. Every change to a game goes through act(); clients only ever send requests.
import { randomInt } from 'node:crypto';
import type { Bank, Config, Fm, Game, Phase, Player, Question, Room, Stat, Team, TeamId, Timer } from '../shared/types';
import { CINES, SCHEDULE, type CineId } from '../shared/cine';
import { PALETTE } from '../shared/types';
import { match, norm } from './match';
import { say, animate, LINES } from './nico';

export class Bad extends Error {}
const no = (m: string): never => { throw new Bad(m); };
let clock = () => Date.now(); export const setClock = (f: () => number) => { clock = f; }; export const now = () => clock();
let BANK: Bank; export const setBank = (b: Bank) => { BANK = b; }; export const bank = () => BANK;

export const defaultConfig = (): Config => ({
  title: 'The Final Feud', rounds: 6, regularIds: BANK.regular.map(q => q.id), fastIds: BANK.fast.map(q => q.id), mults: [1, 1, 1, 2, 2, 3], answerTimer: 0, stealTimer: 30, fm1: 20, fm2: 25, fmTarget: 200,
  earlyBuzz: 'ignore', faceRetry: 'next', repeatRule: 'retry', dupRule: 'retry', answerMode: 'verbal', fmMode: 'verbal', consult: true, nico: true, nicoFreq: 'normal', nicoIntensity: 1, bubbleSec: 1, autoCostume: true, costume: 'tux',
  vol: { music: .45, sfx: .9, crowd: .7, voice: 1, cine: .9, mute: false }, cineOn: true, cineAuto: true, cineSched: [...SCHEDULE], confetti: 1, cinematic: true, awards: true, reducedMotion: false, quality: 'high'
});
const emptyFm = (): Fm => ({ c: 0, ids: [null, null], entries: [0, 1].map(() => BANK.fast.map(() => ({ text: '', match: -1, state: 'empty' as const }))) as Fm['entries'], q: 0, shown: [0, 0], dup: null });
const emptyFace = (): Game['face'] => ({ ids: [null, null], openAt: null, buzz: null, turn: null, first: null, winner: null, tries: 0, wasted: [] });
export const newGame = (): Game => ({ phase: 'lobby', phaseAt: now(), round: 0, tiebreak: false, scores: [0, 0], bank: 0, revealed: [], strikes: 0, control: null, turn: [0, 0], active: null, rot: [0, 0], face: emptyFace(), stealTeam: null, result: null, history: [], timer: null, paused: false, fm: emptyFm(), winner: null, stats: {}, awards: [], awardIdx: -1, sub: null, repeat: null, low: [0, 0], costumeAuto: null, lastActionAt: now(), slots: [] });
const CODE = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
export function newRoom(mode: Room['mode'], taken: (c: string) => boolean): Room {
  let code = ''; do code = Array.from({ length: 4 }, () => CODE[randomInt(CODE.length)]).join(''); while (taken(code));
  return { code, mode, createdAt: now(), config: defaultConfig(), players: [], teams: [{ name: 'Team Pink', color: PALETTE[0], captain: null }, { name: 'Team Silver', color: PALETTE[1], captain: null }], game: newGame(), undo: [], redo: [], fx: [], fxSeq: 0, nico: { line: null, anim: { id: 0, name: 'idle' }, costume: 'tux', look: 0 }, used: [], done: [], music: 'lobby', rev: 0, auto: null, cine: null, cineUsed: [], cineQueue: null };
}

// ---- helpers ----------------------------------------------------------------
export const fx = (r: Room, t: string, d: object = {}) => { r.fx.push({ id: ++r.fxSeq, t, at: now(), ...d }); if (r.fx.length > 24) r.fx.splice(0, r.fx.length - 24); };
export const members = (r: Room, t: TeamId) => r.players.filter(p => p.team === t);
export const player = (r: Room, id: string | null | undefined) => r.players.find(p => p.id === id);
const other = (t: TeamId): TeamId => (t ? 0 : 1);
export function question(r: Room): Question | null {
  const g = r.game; if (g.tiebreak) return BANK.tie; const id = r.config.regularIds[g.round]; return BANK.regular.find(q => q.id === id) || null;
}
export const fastQs = (r: Room) => r.config.fastIds.map(id => BANK.fast.find(q => q.id === id)!);
export const mult = (r: Room) => (r.game.tiebreak ? 0 : r.config.mults[r.game.round] ?? 1);
export const stat = (g: Game, id: string): Stat => (g.stats[id] ||= { correct: 0, wrong: 0, top: 0, points: 0, faceoffs: 0, buzz: null, steals: 0, fm: 0, clutch: 0 });
export const fmPoints = (r: Room, c: 0 | 1, q: number) => {
  const e = r.game.fm.entries[c][q]; if (!e || e.match < 0) return 0; if (c === 1 && r.game.fm.entries[0][q].match === e.match) return 0; return fastQs(r)[q].answers[e.match]?.points ?? 0;
};
export const fmTotal = (r: Room, onlyShown = false) => ([0, 1] as const).reduce<number>((s, c) => s + r.config.fastIds.reduce((a, _, q) => a + (onlyShown && q >= r.game.fm.shown[c] ? 0 : fmPoints(r, c, q)), 0), 0);
const timer = (kind: Timer['kind'], sec: number): Timer | null => (sec > 0 ? { kind, total: sec * 1000, remain: sec * 1000, endsAt: now() + sec * 1000 } : null);
export const freeze = (t: Timer | null) => { if (t?.endsAt) { t.remain = Math.max(0, t.endsAt - now()); t.endsAt = null; } };
const thaw = (t: Timer | null) => { if (t && !t.endsAt && t.remain > 0 && !t.done) t.endsAt = now() + t.remain; };
function to(r: Room, p: Phase) {
  const g = r.game; g.phase = p; g.phaseAt = now(); g.sub = null; g.repeat = null; if (!['fmPlay', 'steal', 'guessing'].includes(p)) g.timer = null; fx(r, 'phase', { p });
  r.music = { lobby: 'lobby', intro: 'opening', faceoffReady: 'tension', faceoffActive: 'tension', faceoffAnswer: 'tension', steal: 'steal', fmIntro: 'tension', fmPlay: 'fastmoney', fmReveal: 'tension', winner: 'victory', awards: 'lobby' }[p as string] ?? null;
}
const COSTUME_BY_ROUND = ['tux', 'party', 'disco', 'velvet', 'shades', 'glasses'];
function dress(r: Room, c: string) { if (r.config.autoCostume && r.nico.costume !== c) { r.nico.costume = c; } }
const names = (r: Room, x: object = {}) => ({ t0: r.teams[0].name, t1: r.teams[1].name, ...x });

function pickFace(r: Room) {
  const g = r.game; for (const t of [0, 1] as TeamId[]) { const m = members(r, t); g.face.ids[t] = m.length ? m[g.rot[t] % m.length].id : null; }
}
function setupRound(r: Room, round: number) {
  const g = r.game; g.round = round; const q = question(r) || no('No question is set for that round'); g.revealed = q.answers.map(() => null); g.bank = 0; g.strikes = 0; g.control = null; g.active = null; g.stealTeam = null; g.result = null; g.face = emptyFace(); pickFace(r);
  to(r, 'roundIntro'); dress(r, COSTUME_BY_ROUND[round % 6]); fx(r, 'sound', { cue: 'roundintro' });
  const last = round === r.config.rounds - 1 && !g.tiebreak, gap = Math.abs(g.scores[0] - g.scores[1]);
  say(r, g.tiebreak ? 'tiebreak' : last ? 'finalRound' : round === 0 ? 'firstRound' : mult(r) > 1 ? 'multiplier' : 'roundStart', { ...names(r), n: round + 1, mult: mult(r), gap }, { anim: last ? 'nervous' : 'mic', key: true });
}
function reveal(r: Room, i: number, by: 'game' | 'show', pid?: string | null) {
  const g = r.game, q = question(r)!; const a = q.answers[i] || no('No such answer'); if (g.revealed[i]) no('Already revealed'); g.revealed[i] = by; g.repeat = null;
  if (by === 'game') {
    g.bank += g.tiebreak ? 0 : a.points; fx(r, 'correct', { i, points: a.points, top: i === 0 });
    if (pid) { const s = stat(g, pid); s.correct++; s.points += a.points; if (i === 0) s.top++; }
  } else fx(r, 'show', { i });
}
function award(r: Room, w: TeamId, reason: 'clear' | 'steal' | 'stealFail' | 'manual') {
  const g = r.game; if (g.result) no('This round is already scored'); const m = mult(r), pts = g.bank * m; const lead0 = g.scores[0] - g.scores[1];
  g.result = { round: g.round, winner: w, bank: g.bank, mult: m, points: pts, stolen: reason === 'steal', reason }; g.history.push(g.result); g.scores[w] += pts;
  const lead1 = g.scores[0] - g.scores[1]; g.low = [Math.min(g.low[0], lead1), Math.min(g.low[1], -lead1)]; to(r, 'roundResults');
  fx(r, 'roundWin', { team: w, points: pts, reason }); const L = Math.sign(lead0), N = Math.sign(lead1), gap = Math.abs(lead1), wasBehind = w === 0 ? -lead0 : lead0;
  const kind = N === 0 ? 'tie' : wasBehind >= 80 && N !== L ? 'comeback' : L !== 0 && N !== L ? 'leadChange' : gap >= 150 ? 'bigLead' : gap <= 25 ? 'closeGame' : pts >= 150 ? 'bigRound' : 'scoreUpdate'; fx(r, 'lead', { kind, team: N === 0 ? null : lead1 > 0 ? 0 : 1, gap });
  const ctx = { ...names(r), team: r.teams[w].name, loser: r.teams[other(w)].name, leader: r.teams[lead1 >= 0 ? 0 : 1].name, trailer: r.teams[lead1 >= 0 ? 1 : 0].name, gap, points: pts };
  if (reason === 'steal') { say(r, 'stealWin', ctx, { anim: 'gasp', key: true }); r.nico.look = w ? 1 : -1; } else if (reason === 'stealFail') say(r, 'stealFail', ctx, { anim: 'laugh', key: true }); else say(r, kind, ctx, { anim: 'celebrate', key: true });
}
function rotate(r: Room) { const g = r.game; if (g.control === null) return; const m = members(r, g.control); if (!m.length) { g.active = null; return; } g.turn[g.control] = (g.turn[g.control] + 1) % m.length; g.active = m[g.turn[g.control]].id; if (r.config.answerTimer) g.timer = timer('answer', r.config.answerTimer); }
function startGuessing(r: Room, t: TeamId) {
  const g = r.game; g.control = t; const m = members(r, t); const i = m.findIndex(p => p.id === g.face.ids[t]); g.turn[t] = m.length ? (i + 1) % m.length : 0; g.active = m[g.turn[t]]?.id ?? null; to(r, 'guessing'); g.timer = timer('answer', r.config.answerTimer);
}
function faceWon(r: Room, t: TeamId) {
  const g = r.game; g.face.winner = t; g.face.turn = null; const id = g.face.ids[t]; if (id) stat(g, id).faceoffs++; for (const k of [0, 1] as TeamId[]) g.rot[k]++;
  if (g.tiebreak) { g.winner = t; g.result = { round: g.round, tie: true, winner: t, bank: 0, mult: 0, points: 0, stolen: false, reason: 'tie' }; to(r, 'roundResults'); fx(r, 'roundWin', { team: t, points: 0, reason: 'tie' }); say(r, 'tieWin', { team: r.teams[t].name, player: player(r, id)?.name }, { anim: 'celebrate', key: true }); return; }
  g.control = t; if (g.revealed.every(Boolean)) return award(r, t, 'clear'); to(r, 'playPass'); say(r, 'playPass', { team: r.teams[t].name, player: player(r, id)?.name }, { anim: 'lookAudience', key: true }); r.nico.look = t ? 1 : -1;
}
function faceRetry(r: Room) {
  const g = r.game; g.face.tries++; if (r.config.faceRetry === 'next') { for (const k of [0, 1] as TeamId[]) g.rot[k]++; pickFace(r); } g.face.buzz = null; g.face.turn = null; g.face.first = null; g.face.openAt = null; to(r, 'faceoffReady'); say(r, 'faceRetry', { a: player(r, g.face.ids[0])?.name, b: player(r, g.face.ids[1])?.name }, { anim: 'facepalm', key: true });
}
function faceAnswer(r: Room, i: number | null) {
  const g = r.game, f = g.face, t = f.turn!; const pid = f.ids[t]; const ctx = { player: player(r, pid)?.name || r.teams[t].name, team: r.teams[t].name };
  if (i !== null) { reveal(r, i, 'game', pid); } else { if (pid) stat(g, pid).wrong++; fx(r, 'miss', { team: t }); }
  if (!f.first) {
    if (i === 0) { say(r, 'numberOne', ctx, { anim: 'celebrate', key: true }); return faceWon(r, t); }
    f.first = { team: t, rank: i }; f.turn = other(t); g.phaseAt = now(); say(r, i === null ? 'faceWrong' : 'faceBeat', { ...ctx, next: player(r, f.ids[other(t)])?.name || r.teams[other(t)].name }, { anim: i === null ? 'shake' : 'cheer', key: true }); r.nico.look = other(t) ? 1 : -1; return;
  }
  const a = f.first.rank; if (i === null && a === null) return faceRetry(r); const w = i !== null && (a === null || i < a) ? t : other(t); if (i === 0) say(r, 'numberOne', ctx, { anim: 'celebrate', key: true }); faceWon(r, w);
}
function beginSteal(r: Room) {
  const g = r.game; if (g.control === null) no('Nobody is in control yet'); g.stealTeam = other(g.control!); g.active = r.teams[g.stealTeam].captain || members(r, g.stealTeam)[0]?.id || null; to(r, 'steal'); g.timer = timer('steal', r.config.stealTimer); fx(r, 'stealAlert', { team: g.stealTeam });
  if (g.strikes >= 3 && Math.random() < .25) say(r, 'strike3', { team: r.teams[g.control!].name }, { anim: 'gasp', key: true }); else say(r, 'stealChance', { team: r.teams[g.stealTeam].name, loser: r.teams[g.control!].name, points: g.bank * mult(r) }, { anim: 'gasp', key: true }); r.nico.look = g.stealTeam ? 1 : -1;
}
function strike(r: Room, pid: string | null) {
  const g = r.game; if (g.strikes >= 3) no('Already three strikes'); g.strikes++; if (pid) stat(g, pid).wrong++; fx(r, 'strike', { n: g.strikes }); const ctx = { player: player(r, pid)?.name || r.teams[g.control ?? 0].name, team: g.control === null ? '' : r.teams[g.control].name };
  if (g.strikes === 3) { const st = other(g.control ?? 0); void st; beginSteal(r); } else { const useWrong = r.config.nicoFreq !== 'low' && Math.random() < .5; say(r, useWrong ? 'wrong' : g.strikes === 1 ? 'strike1' : 'strike2', ctx, { anim: g.strikes === 1 ? 'shake' : 'nervous' }); rotate(r); }
}
function endRegular(r: Room) {
  const g = r.game; if (g.scores[0] === g.scores[1] && g.winner === null) { g.tiebreak = true; setupRound(r, g.round); return; }
  if (!g.tiebreak || g.scores[0] !== g.scores[1]) g.winner = g.scores[0] > g.scores[1] ? 0 : 1; startFm(r);
}
function startFm(r: Room) {
  const g = r.game; if (g.winner === null) { if (g.scores[0] === g.scores[1]) no('The score is tied. Play the tie-breaker first'); g.winner = g.scores[0] > g.scores[1] ? 0 : 1; }
  g.fm = emptyFm(); const m = [...members(r, g.winner)].sort((a, b) => (g.stats[b.id]?.points || 0) - (g.stats[a.id]?.points || 0)); g.fm.ids = [m[0]?.id ?? null, m[1]?.id ?? m[0]?.id ?? null]; g.tiebreak = false; g.active = null; to(r, 'fmIntro'); dress(r, 'silver'); fx(r, 'sound', { cue: 'fanfare' }); say(r, 'fmIntro', { team: r.teams[g.winner].name, n: r.config.fmTarget }, { anim: 'dance', key: true });
}
const fmNext = (fm: Fm) => { const e = fm.entries[fm.c], n = e.length; for (let k = 1; k <= n; k++) { const i = (fm.q + k) % n; if (e[i].state === 'empty') return i; } for (let k = 1; k <= n; k++) { const i = (fm.q + k) % n; if (e[i].state === 'passed') return i; } return -1; };
function fmDone(r: Room, why: string) { const g = r.game; if (g.timer) { freeze(g.timer); } to(r, 'fmReview'); fx(r, 'sound', { cue: why === 'time' ? 'timeup' : 'correct' }); say(r, why === 'time' ? 'fmTimeUp' : 'fmAllIn', { player: player(r, g.fm.ids[g.fm.c])?.name }, { anim: why === 'time' ? 'gasp' : 'clap', key: true }); }
function fmAnswer(r: Room, text: string, m: number | null, force = false) {
  const g = r.game, fm = g.fm, q = fastQs(r)[fm.q]; const mm = m === null ? match(q, text) : m; const t = text || (mm >= 0 ? q.answers[mm].text : ''); if (!t) no('Type or tap an answer first');
  if (fm.c === 1 && !force) { const a = fm.entries[0][fm.q]; const same = a.state === 'answered' && ((mm >= 0 && a.match === mm) || norm(a.text) === norm(t)); if (same) { if (r.config.dupRule === 'retry') { fm.dup = { q: fm.q, at: now() }; fx(r, 'dup'); say(r, 'fmDuplicate', { player: player(r, fm.ids[1])?.name }, { anim: 'shake', key: true }); return; } } }
  fm.entries[fm.c][fm.q] = { text: t.slice(0, 60), match: mm, state: 'answered' }; fm.dup = null; fx(r, 'sound', { cue: 'pop' }); const n = fmNext(fm); if (n < 0) fmDone(r, 'all'); else fm.q = n;
}
function computeAwards(r: Room) {
  const g = r.game, out: Game['awards'] = []; const P = r.players.filter(p => p.team !== null); const S = (p: Player) => g.stats[p.id]; const fst = (n?: string) => n || '';
  const best = (f: (s: Stat) => number, min = 1) => { let b: Player | null = null, v = min - 1e-9; for (const p of P) { const s = S(p); if (s && f(s) > v) { v = f(s); b = p; } } return b && ([b, v] as [Player, number]); }; const push = (id: string, title: string, b: [Player, number] | null, blurb: string, val: (v: number) => string) => { if (b) out.push({ id, title, blurb, playerId: b[0].id, value: val(b[1]) }); };
  push('superstar', 'Survey Superstar', best(s => s.correct), 'Most correct answers', v => `${v} correct`); push('one', 'Number One Master', best(s => s.top), 'Most top-ranked answers', v => `${v} number one${v > 1 ? 's' : ''}`);
  const lb = best(s => (s.buzz === null ? -1 : 1e6 - s.buzz), 1); if (lb) push('fast', 'Lightning Reflexes', lb, 'Fastest valid buzz', v => `${((1e6 - v) / 1000).toFixed(2)} seconds`);
  push('clutch', 'Clutch Player', best(s => s.steals * 100 + s.clutch, 1), 'Most decisive moments', () => fst('Stole the show')); push('mind', 'Mastermind', best(s => s.points), 'Most survey points', v => `${v} points`);
  const w = g.winner; if (w !== null && g.low[w] <= -60) { const m = members(r, w).filter(S).sort((a, b) => S(b).points - S(a).points)[0]; if (m) out.push({ id: 'comeback', title: 'Comeback Royalty', blurb: `Led ${r.teams[w].name} back from ${-g.low[w]} behind`, playerId: m.id, value: `${-g.low[w]} point comeback` }); }
  push('fm', 'Fast Money Champion', best(s => s.fm), 'Most Fast Money points', v => `${v} points`); push('mvp', 'Most Valuable Player', best(s => s.points + s.fm + s.faceoffs * 10 + s.steals * 25 + s.top * 5), 'Best all-round performance', v => `${Math.round(v)} MVP score`); return out;
}

// ---- cinematics: an overlay. They never touch scores, answers or the phase ------
const SAFE: Phase[] = ['lobby', 'intro', 'roundIntro', 'faceoffReady', 'playPass', 'guessing', 'roundResults', 'fmIntro', 'fmReview', 'fmHandoff', 'fmOutcome', 'awards', 'winner'];
export function startCine(r: Room, id: CineId, then = false) {
  const g = r.game; if (!CINES.some(c => c.id === id)) no('Unknown cinematic'); if (r.cine) no('A cinematic is already playing'); if (!SAFE.includes(g.phase) && !g.paused) no('Pause the game first. Contestants are mid-answer');
  freeze(g.timer); r.nico.line = null; const L = g.scores[0] >= g.scores[1] ? 0 : 1, a = r.teams[L].name, b = r.teams[L ? 0 : 1].name, gap = Math.abs(g.scores[0] - g.scores[1]); const back = g.history.length && g.low[L] <= -60;
  const news = [gap === 0 ? `Breaking news: ${a} and ${b} are locked at ${g.scores[0]} points each.` : `Breaking news: ${a} ${g.history.at(-1)?.winner === L ? 'has taken' : 'is clinging to'} the lead with ${g.scores[L]} points.`,
    back ? "We are witnessing one of the greatest sporting comebacks in this living room's history." : gap <= 30 ? 'This contest is officially too close to call. Our expert analysts recommend getting another drink.' : [`Sources close to ${b} report that they are currently blaming the questions.`, `${b} trails by ${gap}. Their coach has been seen crying into the chip bowl.`, `Witnesses say ${b} was "robbed". The survey has declined to comment.`][randomInt(3)],
    ['The competition remains intense, and several contestants are reportedly questioning their life choices.', 'More on this story as soon as somebody gives me a treat.', 'In other news, the host has never looked better.'][randomInt(3)]];
  r.cine = { id, startedAt: now(), paused: null, then, key: ++r.fxSeq, news }; if (!r.cineUsed.includes(id)) r.cineUsed.push(id); if (r.cineQueue === id) r.cineQueue = null; r.music = null;
}
export function endCine(r: Room) { const c = r.cine; if (!c) return; r.cine = null; r.game.lastActionAt = now(); fx(r, 'cineEnd'); if (c.then) GAME.next[1](r, {}); else { r.music = r.game.phase === 'lobby' ? 'lobby' : r.game.phase === 'winner' ? 'victory' : null; } }
/** Returns true if a scheduled cinematic took over; the round change then happens when it ends. */
function gate(r: Room, slot: number): boolean {
  const g = r.game, c = r.config; if (!c.cineOn || !c.cineAuto || g.slots.includes(slot) || g.tiebreak && slot < c.rounds) return false; g.slots.push(slot);
  const id = r.cineQueue ?? (slot >= c.rounds ? c.cineSched[6] : c.cineSched[slot]); if (!id || (!r.cineQueue && r.cineUsed.includes(id))) return false; startCine(r, id, true); return true;
}
// ---- host actions -------------------------------------------------------------
type A = Record<string, any>; const T = (v: any): TeamId => (v === 0 || v === 1 ? v : no('Pick a team')); const int = (v: any, lo: number, hi: number) => (Number.isInteger(v) && v >= lo && v <= hi ? v : no('Number out of range'));
const str = (v: any, n: number) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, n) : no('Text expected'));
const need = (g: Game, ...p: Phase[]) => { if (!p.includes(g.phase)) no('That does not fit this moment of the game'); };
const GAME: Record<string, [string, (r: Room, a: A) => void]> = {
  start: ['Start game', (r, a) => { const g = r.game; need(g, 'lobby'); const wait = r.players.filter(p => p.team === null); if (wait.length) no(`Pick a team for ${wait.map(p => p.name).join(', ')} first`); if (!members(r, 0).length || !members(r, 1).length) no('Each team needs at least one player'); for (const t of [0, 1] as TeamId[]) if (!members(r, t).some(p => p.id === r.teams[t].captain)) r.teams[t].captain = members(r, t)[0].id; const keep = newGame(); Object.assign(g, keep); r.cineUsed = []; r.used = r.used.slice(-40); if (r.config.cinematic && !a.skip) { to(r, 'intro'); r.nico.line = null; r.nico.costume = r.config.autoCostume ? 'tux' : r.config.costume; fx(r, 'intro'); } else { to(r, 'intro'); GAME.next[1](r, {}); } }],
  replayIntro: ['Replay intro', r => { need(r.game, 'intro', 'roundIntro'); if (r.game.round > 0 || r.game.tiebreak) no('The opening only plays before round 1'); to(r, 'intro'); fx(r, 'intro'); }],
  next: ['Next', r => {
    const g = r.game; switch (g.phase) {
      case 'intro': if (gate(r, 0)) return; return setupRound(r, 0);
      case 'roundIntro': to(r, 'faceoffReady'); return void say(r, 'faceoff', { ...names(r), a: player(r, g.face.ids[0])?.name || r.teams[0].name, b: player(r, g.face.ids[1])?.name || r.teams[1].name }, { anim: 'mic', key: true });
      case 'faceoffReady': return GAME.openBuzz[1](r, {});
      case 'roundResults': { const tied = g.scores[0] === g.scores[1] && g.winner === null; if (g.tiebreak || g.round + 1 >= r.config.rounds) { if (!tied && gate(r, r.config.rounds)) return; return g.tiebreak ? startFm(r) : endRegular(r); } if (gate(r, g.round + 1)) return; return setupRound(r, g.round + 1); }
      case 'fmIntro': if (!g.fm.ids[0]) no('Pick two contestants'); g.fm.c = 0; g.fm.q = 0; to(r, 'fmPlay'); g.timer = timer('fm', r.config.fm1); g.active = g.fm.ids[0]; return;
      case 'fmReview': to(r, 'fmReveal'); fx(r, 'sound', { cue: 'drumroll' }); say(r, 'fmReveal', { player: player(r, g.fm.ids[g.fm.c])?.name }, { anim: 'lookBoard', key: true }); return;
      case 'fmReveal': return GAME.fmShow[1](r, {});
      case 'fmHandoff': g.fm.c = 1; g.fm.q = 0; g.active = g.fm.ids[1]; to(r, 'fmPlay'); g.timer = timer('fm', r.config.fm2); return;
      case 'fmOutcome': g.awards = [...computeAwards(r), ...g.awards.filter(x => x.id.startsWith('x-'))]; g.awardIdx = -1; if (r.config.awards && g.awards.length) { to(r, 'awards'); say(r, 'awards', {}, { anim: 'mic', key: true }); } else return GAME.finale[1](r, {}); return;
      case 'awards': if (g.awardIdx + 1 >= g.awards.length) return GAME.finale[1](r, {}); g.awardIdx++; fx(r, 'award', { i: g.awardIdx }); { const w = g.awards[g.awardIdx]; say(r, 'awardGiven', { player: player(r, w.playerId)?.name, award: w.title }, { anim: 'clap' }); } return;
      default: no('Nothing to advance here');
    }
  }],
  finale: ['Winner screen', r => { const g = r.game; if (g.winner === null) no('There is no winner yet'); to(r, 'winner'); dress(r, 'finale'); fx(r, 'finale'); say(r, 'victory', { team: r.teams[g.winner!].name }, { anim: 'celebrate', key: true }); }],
  replayFinale: ['Replay finale', r => { need(r.game, 'winner'); r.game.phaseAt = now(); fx(r, 'finale'); animate(r, 'dance'); }],
  openBuzz: ['Open buzzers', r => { const g = r.game; need(g, 'faceoffReady'); if (!g.face.ids[0] || !g.face.ids[1]) no('Both teams need a face-off contestant'); g.face.openAt = now(); to(r, 'faceoffActive'); fx(r, 'open'); }],
  lockBuzz: ['Lock buzzers', r => { const g = r.game; need(g, 'faceoffActive'); g.face.openAt = null; to(r, 'faceoffReady'); }],
  setBuzz: ['Pick buzz winner', (r, a) => { need(r.game, 'faceoffReady', 'faceoffActive', 'faceoffAnswer'); if (r.game.face.first) no('The first answer is already in. Use undo'); doBuzz(r, T(a.team), null); }],
  answer: ['Correct answer', (r, a) => {
    const g = r.game, i = int(a.i, 0, 7); need(g, 'faceoffAnswer', 'guessing', 'steal'); if (g.revealed[i]) { g.repeat = { i, at: now() }; fx(r, 'repeat', { i }); if (r.config.repeatRule === 'strike' && g.phase === 'guessing') { strike(r, g.active); } else say(r, 'repeat', { player: player(r, g.phase === 'faceoffAnswer' ? g.face.ids[g.face.turn!] : g.active)?.name }, { anim: 'confused' }); return; }
    if (g.phase === 'faceoffAnswer') return faceAnswer(r, i); const pid = g.active; const ctx = { player: player(r, pid)?.name || r.teams[g.control!].name, team: r.teams[g.control!].name };
    if (g.phase === 'steal') { reveal(r, i, 'game', pid); if (pid) stat(g, pid).steals++; return award(r, g.stealTeam!, 'steal'); }
    reveal(r, i, 'game', pid); g.sub = null; if (pid && g.strikes === 2) stat(g, pid).clutch += question(r)!.answers[i].points; if (g.revealed.every(Boolean)) return award(r, g.control!, 'clear'); say(r, i === 0 ? 'numberOne' : g.strikes === 2 ? 'saved' : 'correct', ctx, { anim: i === 0 ? 'celebrate' : ['clap', 'nod', 'cheer'][i % 3], key: i === 0 }); rotate(r);
  }],
  wrong: ['Wrong answer', (r, a) => {
    const g = r.game; need(g, 'faceoffAnswer', 'guessing', 'steal'); if (g.phase === 'faceoffAnswer') return faceAnswer(r, null); if (g.phase === 'steal') { if (g.active) stat(g, g.active).wrong++; fx(r, 'miss', { team: g.stealTeam }); return award(r, g.control!, 'stealFail'); }
    const pid = g.active; strike(r, pid); g.sub = null; if (a.silly && g.phase === 'guessing') say(r, 'ridiculous', { player: player(r, pid)?.name }, { anim: 'facepalm', key: true });
  }],
  playPass: ['Play or pass', (r, a) => { const g = r.game; need(g, 'playPass'); const w = g.face.winner!; const play = a.choice === 'play' ? true : a.choice === 'pass' ? false : no('Play or pass?'); fx(r, 'choice', { choice: a.choice, team: w }); startGuessing(r, play ? w : other(w)); say(r, play ? 'play' : 'pass', { team: r.teams[w].name, loser: r.teams[other(w)].name }, { anim: play ? 'cheer' : 'sass', key: true }); }],
  addStrike: ['Add strike', r => { need(r.game, 'guessing'); strike(r, null); }],
  removeStrike: ['Remove strike', r => { const g = r.game; if (g.strikes < 1) no('No strikes to remove'); need(g, 'guessing', 'steal'); g.strikes--; if (g.phase === 'steal') { const c = g.control!; to(r, 'guessing'); g.stealTeam = null; g.timer = null; const m = members(r, c); g.active = m[g.turn[c] % Math.max(1, m.length)]?.id ?? null; } }],
  reveal: ['Reveal answer', (r, a) => { const g = r.game; const i = int(a.i, 0, 7); if (g.phase === 'roundResults') return reveal(r, i, 'show'); need(g, 'guessing', 'playPass', 'steal'); reveal(r, i, 'game', null); if (g.revealed.every(Boolean) && g.control !== null) award(r, g.control, 'clear'); }],
  revealRest: ['Reveal the rest', r => { const g = r.game; need(g, 'roundResults'); if (g.revealed.every(Boolean)) no('Everything is showing'); g.revealed.forEach((v, i) => { if (!v) g.revealed[i] = 'show'; }); fx(r, 'showAll'); }],
  startSteal: ['Start steal', r => { need(r.game, 'guessing'); beginSteal(r); }],
  awardRound: ['Award round', (r, a) => { need(r.game, 'guessing', 'steal', 'playPass'); award(r, T(a.team), 'manual'); }],
  addPoints: ['Adjust score', (r, a) => { const t = T(a.team); r.game.scores[t] = Math.max(0, r.game.scores[t] + int(a.points, -2000, 2000)); fx(r, 'score', { team: t }); }],
  setScore: ['Set score', (r, a) => { r.game.scores[T(a.team)] = int(a.score, 0, 9999); fx(r, 'score', { team: a.team }); }],
  setActive: ['Change contestant', (r, a) => { const g = r.game, p = player(r, a.id) || no('Unknown player'); if (p.team === null) no('Not on a team'); if (['roundIntro', 'faceoffReady', 'faceoffActive', 'faceoffAnswer'].includes(g.phase)) { if (g.face.buzz && g.face.turn !== p.team && g.face.first) no('Already answered'); g.face.ids[p.team!] = p.id; return; } need(g, 'guessing', 'steal'); const t = g.phase === 'steal' ? g.stealTeam! : g.control!; if (p.team !== t) no('That player is on the other team'); g.active = p.id; g.turn[t] = members(r, t).findIndex(x => x.id === p.id); g.sub = null; }],
  setControl: ['Change control', (r, a) => { const g = r.game; need(g, 'guessing', 'playPass'); const t = T(a.team); g.face.winner ??= t; startGuessing(r, t); }],
  skipTurn: ['Skip turn', r => { need(r.game, 'guessing'); rotate(r); }],
  timer: ['Timer', (r, a) => { const g = r.game; if (a.op === 'start') { if (g.timer && !g.timer.endsAt && g.timer.remain > 0 && !a.sec) thaw(g.timer); else g.timer = timer(g.phase === 'steal' ? 'steal' : g.phase === 'fmPlay' ? 'fm' : g.phase === 'guessing' ? 'answer' : 'custom', int(a.sec ?? 30, 1, 600)); } else if (a.op === 'stop') freeze(g.timer); else if (a.op === 'reset') { if (g.timer) { g.timer.remain = g.timer.total; g.timer.endsAt = null; g.timer.done = false; } } else if (a.op === 'clear') { if (g.phase === 'fmPlay') no('Fast Money needs its timer'); g.timer = null; } else no('Unknown timer action'); }],
  pause: ['Pause', r => { const g = r.game; if (g.phase === 'lobby') no('Nothing to pause yet'); g.paused = !g.paused; if (g.paused) freeze(g.timer); else thaw(g.timer); fx(r, 'pause', { on: g.paused }); }],
  resetRound: ['Reset round', r => { const g = r.game; const h = g.result; if (['lobby', 'intro', 'fmIntro', 'fmPlay', 'fmReview', 'fmReveal', 'fmHandoff', 'fmOutcome', 'awards', 'winner'].includes(g.phase)) no('No round to reset'); if (h && !h.tie) { g.scores[h.winner] = Math.max(0, g.scores[h.winner] - h.points); g.history.pop(); } setupRound(r, g.round); }],
  jumpRound: ['Jump to round', (r, a) => { if (r.game.phase === 'lobby') no('Start the show first'); const n = int(a.round, 0, r.config.rounds - 1); r.game.tiebreak = false; r.game.winner = null; setupRound(r, n); }],
  endRegular: ['Go to Fast Money', r => { need(r.game, 'roundResults', 'roundIntro', 'faceoffReady', 'guessing', 'playPass'); endRegular(r); }],
  startTie: ['Start tie-breaker', r => { const g = r.game; need(g, 'roundResults', 'roundIntro', 'fmIntro'); if (g.scores[0] !== g.scores[1]) no('The score is not tied'); g.tiebreak = true; g.winner = null; setupRound(r, g.round); }],
  endGame: ['End game', r => { const g = r.game; if (g.winner === null) { if (g.scores[0] === g.scores[1]) no('The score is tied. Play the tie-breaker, or adjust a score'); g.winner = g.scores[0] > g.scores[1] ? 0 : 1; } g.awards = computeAwards(r); GAME.finale[1](r, {}); }],
  // Fast Money
  fmPick: ['Pick Fast Money player', (r, a) => { const g = r.game; need(g, 'fmIntro', 'fmHandoff'); const c = int(a.c, 0, 1) as 0 | 1; if (g.phase === 'fmHandoff' && c === 0) no('Contestant one has already played'); const p = player(r, a.id) || no('Unknown player'); if (p.team !== g.winner) no('Pick someone from the winning team'); const o = c ? 0 : 1; if (g.fm.ids[o] === p.id && members(r, g.winner!).length > 1) { if (g.phase === 'fmHandoff') no('Pick someone else'); g.fm.ids[o] = g.fm.ids[c]; } g.fm.ids[c] = p.id; }],
  fmAnswer: ['Fast Money answer', (r, a) => { need(r.game, 'fmPlay'); const q = fastQs(r)[r.game.fm.q]; if (a.q !== undefined && a.q !== r.game.fm.q) no('That question already moved on'); fmAnswer(r, a.text === undefined ? '' : str(a.text, 60), a.i === undefined ? null : int(a.i, -1, q.answers.length - 1), !!a.force); }],
  fmPass: ['Fast Money pass', (r, a) => { const fm = r.game.fm; need(r.game, 'fmPlay'); if (a.q !== undefined && a.q !== fm.q) no('That question already moved on'); if (fm.entries[fm.c][fm.q].state === 'empty') fm.entries[fm.c][fm.q].state = 'passed'; fm.dup = null; const n = fmNext(fm); if (n >= 0) fm.q = n; }],
  fmGo: ['Go to question', (r, a) => { need(r.game, 'fmPlay'); r.game.fm.q = int(a.q, 0, 4); r.game.fm.dup = null; }],
  fmEnd: ['End Fast Money timer', r => { need(r.game, 'fmPlay'); fmDone(r, 'time'); }],
  fmFix: ['Fix entry', (r, a) => { const g = r.game, fm = g.fm; need(g, 'fmReview', 'fmReveal', 'fmPlay'); const q = int(a.q, 0, 4), c = fm.c; if (g.phase === 'fmReveal' && q < fm.shown[c]) no('Already revealed. Use undo'); const e = fm.entries[c][q]; const i = int(a.i, -1, fastQs(r)[q].answers.length - 1); if (c === 1 && i >= 0 && fm.entries[0][q].match === i) no('Contestant one already has that answer'); fm.entries[c][q] = { text: a.text !== undefined ? str(a.text, 60) : e.text || (i >= 0 ? fastQs(r)[q].answers[i].text : ''), match: i, state: 'answered' }; }],
  fmShow: ['Reveal Fast Money answer', r => {
    const g = r.game, fm = g.fm; need(g, 'fmReveal'); const c = fm.c, q = fm.shown[c]; if (q < r.config.fastIds.length) {
      fm.shown[c]++; const p = fmPoints(r, c, q); const id = fm.ids[c]; if (id) stat(g, id).fm += p; const tot = fmTotal(r, true); fx(r, 'fmRow', { c, q, points: p, top: fm.entries[c][q].match === 0, total: tot }); const ctx = { player: player(r, id)?.name, points: p, total: tot, need: Math.max(0, r.config.fmTarget - tot) }; const lastRow = q === r.config.fastIds.length - 1;
      say(r, fm.entries[c][q].state !== 'answered' ? 'fmBlank' : p === 0 ? 'fmZero' : fm.entries[c][q].match === 0 ? 'fmTop' : c === 1 && ctx.need > 0 && ctx.need <= 45 && !lastRow ? 'fmClose' : p >= 20 ? 'fmGood' : 'fmLow', ctx, { anim: p === 0 ? 'facepalm' : p >= 20 ? 'cheer' : 'nervous', delay: 2300 }); return;
    } if (c === 0) { to(r, 'fmHandoff'); say(r, 'fmHandoff', { player: player(r, fm.ids[1])?.name, total: fmTotal(r, true), need: Math.max(0, r.config.fmTarget - fmTotal(r, true)) }, { anim: 'mic', key: true }); return; }
    const total = fmTotal(r), ok = total >= r.config.fmTarget; to(r, 'fmOutcome'); fx(r, ok ? 'fmWin' : 'fmLose', { total }); if (ok) dress(r, 'finale'); say(r, ok ? 'fmWin' : 'fmLose', { total, need: r.config.fmTarget - total, team: r.teams[g.winner!].name }, { anim: ok ? 'dance' : 'confused', key: true });
  }],
  awardAdd: ['Add award', (r, a) => { const g = r.game; need(g, 'fmOutcome', 'awards', 'winner'); const p = player(r, a.id) || no('Unknown player'); const title = str(a.title, 40) || no('Name the award'); g.awards = g.awards.filter(x => x.title !== title); g.awards.push({ id: 'x-' + norm(title), title, blurb: str(a.blurb ?? '', 80) || 'Chosen by the host', playerId: p.id }); if (g.phase === 'awards') { g.awardIdx = g.awards.length - 1; fx(r, 'award', { i: g.awardIdx }); say(r, 'awardGiven', { player: p.name, award: title }, { anim: 'clap' }); } }],
};
export function doBuzz(r: Room, t: TeamId, ms: number | null) { const g = r.game; g.face.buzz = { team: t, ms }; g.face.turn = t; g.face.first = null; const id = g.face.ids[t]; if (id && ms !== null) { const s = stat(g, id); s.buzz = s.buzz === null ? ms : Math.min(s.buzz, ms); } to(r, 'faceoffAnswer'); fx(r, 'buzz', { team: t, ms }); say(r, ms !== null && ms < 450 ? 'buzzFast' : 'buzz', { player: player(r, id)?.name || r.teams[t].name, team: r.teams[t].name }, { anim: 'surprised' }); r.nico.look = t ? 1 : -1; }

const snap = (r: Room, label: string) => ({ label, at: now(), game: structuredClone(r.game) });
function restore(r: Room, s: { game: Game; at: number }) { const g = structuredClone(s.game); if (g.timer?.endsAt) { g.timer.remain = Math.max(0, g.timer.endsAt - s.at); g.timer.endsAt = null; } g.lastActionAt = now(); const cur = r.game;
  // Undoing a mis-tap in Fast Money must not stop the clock or give time back.
  if (cur.phase === 'fmPlay' && g.phase === 'fmPlay' && cur.fm.c === g.fm.c && cur.timer) { g.timer = structuredClone(cur.timer); if (g.paused) freeze(g.timer); else if (cur.paused) thaw(g.timer); }
  r.game = g; heal(r); r.nico.line = null; r.nico.anim = { id: r.nico.anim.id + 1, name: 'idle' }; r.music = null; fx(r, 'undo'); }

/** Every live seat must belong to someone who is still on that team, whatever was undone, swapped or removed. */
function heal(r: Room) {
  const g = r.game; fixCaptains(r); const ok = (id: string | null, t: TeamId) => !!id && player(r, id)?.team === t;
  if (['roundIntro', 'faceoffReady', 'faceoffActive', 'faceoffAnswer'].includes(g.phase)) for (const t of [0, 1] as TeamId[]) if (!ok(g.face.ids[t], t)) { const m = members(r, t); g.face.ids[t] = m.length ? m[g.rot[t] % m.length].id : null; }
  if (g.phase === 'guessing' && g.control !== null && !ok(g.active, g.control)) { const m = members(r, g.control); g.turn[g.control] %= Math.max(1, m.length); g.active = m[g.turn[g.control]]?.id ?? null; }
  if (g.phase === 'steal' && g.stealTeam !== null && !ok(g.active, g.stealTeam)) g.active = r.teams[g.stealTeam].captain;
  if (['fmIntro', 'fmPlay', 'fmReview', 'fmReveal', 'fmHandoff'].includes(g.phase) && g.winner !== null) { const m = members(r, g.winner); for (const c of [0, 1] as const) if (c >= (g.phase === 'fmHandoff' ? 1 : g.fm.c) && !ok(g.fm.ids[c], g.winner)) g.fm.ids[c] = (m.find(p => p.id !== g.fm.ids[c ? 0 : 1]) || m[0])?.id ?? null; if (g.phase === 'fmPlay') g.active = g.fm.ids[g.fm.c]; }
}
/** Someone left a team mid-round: hand their turn to a teammate. */
function detach(r: Room, p: Player) { const g = r.game; if (g.active === p.id) { if (g.phase === 'guessing') { const m = members(r, g.control!); g.turn[g.control!] %= m.length; g.active = m[g.turn[g.control!]].id; } else g.active = g.phase === 'steal' ? r.teams[g.stealTeam!].captain : null; } g.face.ids = g.face.ids.map((x, t) => (x === p.id ? members(r, t as TeamId)[0]?.id ?? null : x)) as any; g.fm.ids = g.fm.ids.map(x => (x === p.id ? null : x)) as any; }
const LOBBYISH = (g: Game) => ['lobby', 'winner'].includes(g.phase);
const SETUP: Record<string, (r: Room, a: A) => void> = {
  config: (r, a) => {
    const c = r.config, p = a.patch || {}; const n = (k: keyof Config, lo: number, hi: number) => { if (p[k] !== undefined) { const v = Number(p[k]); if (!Number.isFinite(v) || v < lo || v > hi) no('Setting out of range'); (c as any)[k] = v; } }; const e = (k: keyof Config, o: any[]) => { if (p[k] !== undefined) { if (!o.includes(p[k])) no('Unknown option'); (c as any)[k] = p[k]; } };
    const structural = ['rounds', 'regularIds', 'fastIds', 'mults']; if (structural.some(k => p[k] !== undefined) && r.game.phase !== 'lobby') no('Change questions, rounds and multipliers before the game starts');
    if (p.title !== undefined) c.title = str(p.title, 40) || c.title; n('rounds', 1, 6); n('answerTimer', 0, 120); n('stealTimer', 0, 180); n('fm1', 5, 120); n('fm2', 5, 120); n('fmTarget', 50, 400); n('nicoIntensity', 0, 1.4); n('bubbleSec', .5, 2.5); n('confetti', 0, 2);
    e('earlyBuzz', ['ignore', 'lockout']); e('faceRetry', ['next', 'same']); e('repeatRule', ['retry', 'strike']); e('dupRule', ['retry', 'zero']); e('answerMode', ['verbal', 'phone']); e('fmMode', ['verbal', 'phone']); e('nicoFreq', ['low', 'normal', 'chatty']); e('quality', ['high', 'medium', 'low']); for (const k of ['consult', 'nico', 'autoCostume', 'cinematic', 'awards', 'reducedMotion', 'cineOn', 'cineAuto'] as (keyof Config)[]) e(k, [true, false]);
    if (p.vol) for (const k of ['music', 'sfx', 'crowd', 'voice', 'cine'] as const) if (p.vol[k] !== undefined) c.vol[k] = Math.max(0, Math.min(1, Number(p.vol[k]) || 0)); if (p.vol?.mute !== undefined) c.vol.mute = !!p.vol.mute;
    if (p.cineSched) { if (!Array.isArray(p.cineSched) || p.cineSched.length !== 7 || !p.cineSched.every((x: any) => x === null || CINES.some(k => k.id === x))) no('Bad schedule'); c.cineSched = p.cineSched; }
    const perm = (v: any, pool: Question[]) => { if (!Array.isArray(v) || v.length !== pool.length || new Set(v).size !== v.length || !v.every((i: any) => pool.some(q => q.id === i))) no('Only your approved questions can be used, once each'); return v as number[]; }; if (p.regularIds) c.regularIds = perm(p.regularIds, BANK.regular); if (p.fastIds) c.fastIds = perm(p.fastIds, BANK.fast); if (p.mults) { if (!Array.isArray(p.mults) || p.mults.length !== 6) no('Six multipliers expected'); c.mults = p.mults.map((m: any) => int(m, 1, 10)); }
  },
  team: (r, a) => { const t = r.teams[T(a.team)]; if (a.name !== undefined) t.name = str(a.name, 22) || t.name; if (a.color !== undefined) t.color = /^#[0-9a-f]{6}$/i.test(a.color) ? a.color : no('Bad colour'); if (a.captain !== undefined) { const p = player(r, a.captain); if (!p || p.team !== a.team) no('Captain must be on that team'); t.captain = a.captain; } },
  assign: (r, a) => { const p = player(r, a.id) || no('Unknown player'); const to = a.team === null ? null : T(a.team); if (to === p.team) return; const mid = !LOBBYISH(r.game); if (mid && p.team !== null && members(r, p.team).length < 2) no('A team cannot be empty mid-game'); if (mid && p.team !== null && r.game.fm.ids.includes(p.id) && ['fmPlay', 'fmReview', 'fmReveal', 'fmHandoff'].includes(r.game.phase)) no('They are playing Fast Money right now'); const had = p.team !== null; p.team = to; r.players = [...r.players.filter(x => x !== p), p]; fixCaptains(r); if (mid && had) detach(r, p); fx(r, 'join', { name: p.name }); },
  order: (r, a) => { const p = player(r, a.id) || no('Unknown player'); const m = members(r, p.team as TeamId), i = m.indexOf(p), j = i + (a.dir < 0 ? -1 : 1); if (j < 0 || j >= m.length) return; const x = r.players.indexOf(p), y = r.players.indexOf(m[j]); [r.players[x], r.players[y]] = [r.players[y], r.players[x]]; },
  randomize: r => { if (!LOBBYISH(r.game)) no('Shuffle teams before the game starts'); const l = [...r.players]; for (let i = l.length - 1; i > 0; i--) { const j = randomInt(i + 1); [l[i], l[j]] = [l[j], l[i]]; } const f = randomInt(2); l.forEach((p, i) => { p.team = ((i + f) % 2) as TeamId; }); r.players = l; r.teams[0].captain = r.teams[1].captain = null; fixCaptains(r); fx(r, 'shuffle'); say(r, 'teams', names(r), { anim: 'dance', key: true }); },
  balance: r => { if (!LOBBYISH(r.game)) no('Balance teams before the game starts'); r.players.filter(p => p.team === null).forEach(p => { p.team = members(r, 0).length <= members(r, 1).length ? 0 : 1; }); for (let k = 0; k < 40; k++) { const [x, y] = [members(r, 0), members(r, 1)]; if (Math.abs(x.length - y.length) < 2) break; const big = x.length > y.length ? x : y; big[big.length - 1].team = other(big[0].team as TeamId); } fixCaptains(r); },
  addPlayer: (r, a) => { addPlayer(r, str(a.name, 18) || no('Name needed'), a.avatar || 'e:' + r.players.length % 12, { noPhone: true }); },
  rename: (r, a) => { const p = player(r, a.id) || no('Unknown player'); p.name = str(a.name, 18) || p.name; },
  release: (r, a) => { const p = player(r, a.id) || no('Unknown player'); p.released = true; },
  kick: (r, a) => { const p = player(r, a.id) || no('Unknown player'); if (!LOBBYISH(r.game) && p.team !== null && members(r, p.team).length < 2) no('A team cannot be empty mid-game'); if (r.game.fm.ids.includes(p.id) && ['fmPlay', 'fmReview', 'fmReveal', 'fmHandoff'].includes(r.game.phase)) no('They are playing Fast Money right now'); r.players = r.players.filter(x => x !== p); fixCaptains(r); detach(r, p); },
  nicoAnim: (r, a) => animate(r, str(a.name, 20)), nicoCostume: (r, a) => { r.nico.costume = str(a.costume, 12); if (!r.config.autoCostume || r.game.phase === 'lobby') r.config.costume = r.nico.costume; fx(r, 'sound', { cue: 'whoosh' }); },
  nicoSay: (r, a) => { if (a.text) { say(r, 'custom', { text: str(a.text, 160) }, { anim: 'mic', force: true }); } else { const c = str(a.cat ?? 'random', 30); const pool = c === 'random' ? ['nyeJoke', 'dogJoke', 'awkward'][randomInt(3)] : c in LINES ? c : no('Unknown category'); const p = player(r, a.id); say(r, pool, { ...names(r), player: p?.name || r.players[0]?.name || 'friend', team: r.teams[p?.team ?? 0].name, loser: r.teams[1].name, leader: r.teams[0].name, trailer: r.teams[1].name, gap: 12, points: 40, n: 1, mult: 2, total: 150, need: 50, a: 'Contestant one', b: 'Contestant two', next: 'you', award: 'this award' }, { anim: a.anim || ({ tease: 'laugh', congratulate: 'clap' } as any)[pool] || 'mic', force: true }); } },
  nicoClear: r => { r.nico.line = null; }, sound: (r, a) => fx(r, 'sound', { cue: str(a.cue, 20) }), music: (r, a) => { r.music = a.track ? str(a.track, 20) : null; }, burst: (r, a) => fx(r, 'burst', { kind: a.kind === 'fireworks' ? 'fireworks' : 'confetti' }),
  toLobby: r => { r.cine = null; r.cineUsed = []; r.cineQueue = null; r.game = newGame(); r.undo = []; r.redo = []; r.music = 'lobby'; r.auto = null; r.nico.line = null; r.players.forEach(p => { p.ready = !!p.bot; }); fx(r, 'phase', { p: 'lobby' }); },
  cinePlay: (r, a) => { const left = CINES.filter(c => !r.cineUsed.includes(c.id)); const id = a.id === 'random' ? (left.length ? left[randomInt(left.length)].id : no('Every cinematic has already played')) : (a.id as CineId); if (!CINES.some(c => c.id === id)) no('Unknown cinematic'); if (r.cine) { const t = r.cine.then; r.cine = null; startCine(r, id, t); } else startCine(r, id); },
  cinePause: r => { const c = r.cine || no('No cinematic is playing'); if (c.paused === null) c.paused = now() - c.startedAt; }, cineResume: r => { const c = r.cine || no('No cinematic is playing'); if (c.paused !== null) { c.startedAt = now() - c.paused; c.paused = null; } },
  cineSkip: r => { if (!r.cine) no('No cinematic is playing'); endCine(r); }, cineReplay: r => { const c = r.cine; if (c) { c.startedAt = now(); c.paused = null; c.key = ++r.fxSeq; } else { const id = r.cineUsed.at(-1) || no('Nothing has played yet'); startCine(r, id!); } },
  cineQueue: (r, a) => { r.cineQueue = a.id === null ? null : CINES.some(c => c.id === a.id) ? a.id : no('Unknown cinematic'); },
  end: r => { r.cine = null; r.ended = true; r.music = null; r.auto = null; },
};
export function fixCaptains(r: Room) { for (const t of [0, 1] as TeamId[]) { const m = members(r, t); if (!m.some(p => p.id === r.teams[t].captain)) r.teams[t].captain = m[0]?.id ?? null; } }
export function addPlayer(r: Room, name: string, avatar: string, x: Partial<Player> = {}): Player {
  if (r.players.length >= 24) no('The room is full'); if (r.players.some(p => p.name.toLowerCase() === name.toLowerCase())) no('That name is taken'); const p: Player = { id: Math.random().toString(36).slice(2, 10), name, avatar, team: null, ready: false, ...x }; r.players.push(p); fixCaptains(r); fx(r, 'join', { name }); if (r.game.phase === 'lobby') say(r, 'playerJoin', { player: name }, { anim: 'nod' }); return p;
}
const isDone = (r: Room, id?: string) => !!id && r.done.includes(id); const markDone = (r: Room, id?: string) => { if (id) { r.done.push(id); if (r.done.length > 60) r.done.shift(); } };
const QUIET = new Set(['timer', 'pause', 'fmGo', 'setActive']);
/** Organizer command. Same id twice is ignored, so a retry after a dropped connection never scores twice. */
export function hostAct(r: Room, name: string, a: A = {}, id?: string): { dup?: boolean } {
  if (isDone(r, id)) return { dup: true };
  if (name === 'undo' || name === 'redo') { if (r.cine) no('A cinematic is playing. Skip it first'); const [from, dst] = name === 'undo' ? [r.undo, r.redo] : [r.redo, r.undo]; const s = from.pop() || no(`Nothing to ${name}`); dst.push(snap(r, s!.label)); restore(r, s!); markDone(r, id); r.rev++; return {}; }
  const setup = SETUP[name], ga = GAME[name]; if (!setup && !ga) no('Unknown command');
  if (ga) {
    if (r.cine) no('A cinematic is playing. Skip it first'); if (r.game.paused && name !== 'pause') no('The game is paused'); const s = snap(r, ga[0]); const before = { nico: structuredClone(r.nico), fxLen: r.fxSeq, players: r.players, teams: structuredClone(r.teams), used: [...r.used], music: r.music };
    try { ga[1](r, a); } catch (e) { r.game = s.game; r.nico = before.nico; r.fx = r.fx.filter(f => f.id <= before.fxLen); r.fxSeq = before.fxLen; r.teams = before.teams; r.used = before.used; r.music = before.music; throw e; }
    if (a.label) s.label = str(a.label, 40); if (!(QUIET.has(name) && r.undo.at(-1)?.label === s.label)) r.undo.push(s); if (r.undo.length > 30) r.undo.shift(); r.redo = []; r.game.lastActionAt = now();
  } else { setup(r, a); heal(r); } markDone(r, id); r.rev++; return {};
}
/** Player command: only the few things a contestant is allowed to do right now. */
export function playerAct(r: Room, p: Player, name: string, a: A = {}, id?: string, at = now()): { dup?: boolean; early?: boolean; late?: boolean } {
  if (isDone(r, id)) return { dup: true }; const g = r.game; const save = (l: string) => { r.undo.push(snap(r, l)); if (r.undo.length > 30) r.undo.shift(); r.redo = []; g.lastActionAt = now(); };
  if (name === 'ready') { p.ready = !!a.on; r.rev++; return {}; } if (r.cine) no('Nico is performing'); if (g.paused) no('The game is paused');
  if (name === 'buzz') { const t = p.team as TeamId; if (p.team === null || g.face.ids[t] !== p.id) no('You are not in this face-off'); if (g.phase === 'faceoffReady') return { early: true }; if (g.phase !== 'faceoffActive') return { late: true }; save('Buzz'); doBuzz(r, t, Math.max(0, at - (g.face.openAt || at))); }
  else if (name === 'playPass') { need(g, 'playPass'); const w = g.face.winner!; if (p.id !== g.face.ids[w] && p.id !== r.teams[w].captain) no('Only the face-off winner or captain can choose'); hostAct(r, 'playPass', { choice: a.choice }); }
  else if (name === 'submit') { const okFace = g.phase === 'faceoffAnswer' && g.face.ids[g.face.turn!] === p.id, okG = g.phase === 'guessing' && g.active === p.id, okS = g.phase === 'steal' && p.team === g.stealTeam && (p.id === g.active || p.id === r.teams[g.stealTeam!].captain); if (r.config.answerMode !== 'phone' || !(okFace || okG || okS)) no('It is not your turn to answer'); const text = str(a.text, 60) || no('Type an answer'); g.sub = { playerId: p.id, text, match: match(question(r)!, text) }; fx(r, 'submitted'); }
  else if (name === 'fmAnswer' || name === 'fmPass') { need(g, 'fmPlay'); if (r.config.fmMode !== 'phone' || g.fm.ids[g.fm.c] !== p.id) no('It is not your turn'); if (a.q !== g.fm.q) no('That question already moved on'); save(name === 'fmPass' ? 'Fast Money pass' : 'Fast Money answer'); try { if (name === 'fmPass') GAME.fmPass[1](r, { q: a.q }); else fmAnswer(r, str(a.text, 60), null); } catch (e) { r.undo.pop(); throw e; } }
  else no('Unknown command'); markDone(r, id); r.rev++; return {};
}
/** Called several times a second. Returns true when something changed. */
export function tick(r: Room): boolean {
  const g = r.game, t = g.timer; let ch = false; if (r.cine) { const c = r.cine; if (c.paused === null && now() - c.startedAt > CINES.find(x => x.id === c.id)!.dur * 1000 + 350) { endCine(r); r.rev++; return true; } return false; } if (g.paused || r.ended) return false;
  if (t?.endsAt) { const left = t.endsAt - now(); if (t.kind === 'fm' && g.phase === 'fmPlay' && left < 10000 && left > 8500 && !r.used.includes(`warn${g.fm.c}:${t.total}:${g.phaseAt}`)) { r.used.push(`warn${g.fm.c}:${t.total}:${g.phaseAt}`); say(r, 'fmWarning', { player: player(r, g.fm.ids[g.fm.c])?.name }, { anim: 'nervous', key: true }); ch = true; }
    if (left <= 0) { t.remain = 0; t.endsAt = null; t.done = true; if (g.phase === 'fmPlay') { r.undo.push(snap(r, 'Fast Money time up')); fmDone(r, 'time'); } else { fx(r, 'sound', { cue: 'timeup' }); say(r, 'timeUp', { player: player(r, g.active)?.name }, { anim: 'lookAudience', key: true }); } ch = true; } }
  if (g.phase === 'intro' && now() - g.phaseAt > 21500) { GAME.next[1](r, {}); g.lastActionAt = now(); ch = true; }
  if (['guessing', 'faceoffAnswer', 'steal'].includes(g.phase) && r.config.nicoFreq !== 'low') { const idle = now() - Math.max(g.lastActionAt, g.phaseAt); const k = `slow:${g.lastActionAt}`; if (idle > 24000 && !r.used.includes(k)) { r.used.push(k); const id = g.phase === 'faceoffAnswer' ? g.face.ids[g.face.turn!] : g.active; say(r, 'slow', { player: player(r, id)?.name || 'friend' }, { anim: 'sleep' }); ch = true; } else if (idle > 75000 && !r.used.includes(k + 'b')) { r.used.push(k + 'b'); say(r, 'awkward', {}, { anim: 'sass' }); ch = true; } }
  if (g.phase === 'lobby' && r.players.length && now() - (r.nico.line?.at ?? g.phaseAt) > 26000) { say(r, Math.random() < .5 ? 'nyeJoke' : Math.random() < .5 ? 'dogJoke' : 'lobby', {}, { anim: ['dance', 'moustache', 'bark', 'laugh', 'sass'][randomInt(5)] }); ch = true; }
  if (ch) r.rev++; return ch;
}
