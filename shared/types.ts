import type { CineId, CineState } from './cine';
export type Phase = 'lobby' | 'intro' | 'roundIntro' | 'faceoffReady' | 'faceoffActive' | 'faceoffAnswer' | 'playPass' | 'guessing' | 'steal' | 'roundResults'
  | 'fmIntro' | 'fmPlay' | 'fmReview' | 'fmReveal' | 'fmHandoff' | 'fmOutcome' | 'awards' | 'winner';
export type TeamId = 0 | 1;
export interface Answer { text: string; points: number; aliases?: string[] }
export interface Question { id: number; text: string; answers: Answer[] }
export interface Bank { regular: Question[]; fast: Question[]; tie: Question }
export interface Player { id: string; name: string; avatar: string; team: TeamId | null; ready: boolean; bot?: boolean; noPhone?: boolean; released?: boolean; th?: string }
export interface Team { name: string; color: string; captain: string | null }
export interface Stat { correct: number; wrong: number; top: number; points: number; faceoffs: number; buzz: number | null; steals: number; fm: number; clutch: number }
export interface Timer { kind: 'answer' | 'steal' | 'fm' | 'custom'; total: number; remain: number; endsAt: number | null; done?: boolean }
export interface FmEntry { text: string; match: number; state: 'empty' | 'passed' | 'answered' }
export interface Fm { c: 0 | 1; ids: [string | null, string | null]; entries: [FmEntry[], FmEntry[]]; q: number; shown: [number, number]; dup: { q: number; at: number } | null }
export interface Award { id: string; title: string; blurb: string; playerId: string; value?: string }
export interface Result { round: number; tie?: boolean; winner: TeamId; bank: number; mult: number; points: number; stolen: boolean; reason: 'clear' | 'steal' | 'stealFail' | 'manual' | 'tie' }
export interface Game {
  phase: Phase; phaseAt: number; round: number; tiebreak: boolean; scores: [number, number]; bank: number; revealed: (null | 'game' | 'show')[]; strikes: number;
  control: TeamId | null; turn: [number, number]; active: string | null; rot: [number, number];
  face: { ids: [string | null, string | null]; openAt: number | null; buzz: { team: TeamId; ms: number | null } | null; turn: TeamId | null; first: { team: TeamId; rank: number | null } | null; winner: TeamId | null; tries: number; wasted: number[] };
  stealTeam: TeamId | null; result: Result | null; history: Result[]; timer: Timer | null; paused: boolean; fm: Fm; winner: TeamId | null; stats: Record<string, Stat>;
  awards: Award[]; awardIdx: number; sub: { playerId: string; text: string; match: number } | null; repeat: { i: number; at: number } | null; low: [number, number]; costumeAuto: string | null; lastActionAt: number; slots: number[];
}
export interface Config {
  title: string; rounds: number; regularIds: number[]; fastIds: number[]; mults: number[]; answerTimer: number; stealTimer: number; fm1: number; fm2: number; fmTarget: number;
  earlyBuzz: 'ignore' | 'lockout'; faceRetry: 'next' | 'same'; repeatRule: 'retry' | 'strike'; dupRule: 'retry' | 'zero'; answerMode: 'verbal' | 'phone'; fmMode: 'verbal' | 'phone'; consult: boolean;
  nico: boolean; nicoFreq: 'low' | 'normal' | 'chatty'; nicoIntensity: number; bubbleSec: number; autoCostume: boolean; costume: string;
  vol: { music: number; sfx: number; crowd: number; voice: number; cine: number; mute: boolean }; cineOn: boolean; cineAuto: boolean; cineSched: (CineId | null)[]; confetti: number; cinematic: boolean; awards: boolean; reducedMotion: boolean; quality: 'high' | 'medium' | 'low';
}
export interface Fx { id: number; t: string; at: number;[k: string]: any }
export interface NicoState { line: { id: number; text: string; at: number; dur: number; clip?: string } | null; anim: { id: number; name: string }; costume: string; look: number }
export interface Snap { label: string; at: number; game: Game }
export interface Room {
  code: string; mode: 'party' | 'test'; createdAt: number; config: Config; players: Player[]; teams: [Team, Team]; game: Game; undo: Snap[]; redo: Snap[]; fx: Fx[]; fxSeq: number; nico: NicoState; used: string[]; done: string[]; music: string | null; ended?: boolean; rev: number;
  cine: CineState | null; cineUsed: CineId[]; cineQueue: CineId | null;
  auto: { on: boolean; speed: number; fmWin: boolean; tie: boolean } | null;
}
export const PALETTE = ['#ff2f98', '#d9d4ea', '#b44dff', '#ff7a5c', '#38d6e8', '#ffffff'];
export const EMOJI = ['🥂', '🪩', '💎', '🎆', '🦄', '🐩', '👑', '🎤', '🍾', '💋', '🕺', '💃'];
