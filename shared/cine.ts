export const CINES = [
  { id: 'fashion', name: "Nico's Fashion Show", dur: 17 }, { id: 'disco', name: "Nico's Disco Fever", dur: 15 }, { id: 'champagne', name: "Nico's Champagne Lounge", dur: 14.5 },
  { id: 'halftime', name: "Nico's Halftime Spectacular", dur: 20 }, { id: 'news', name: 'Nico News Network', dur: 17 }, { id: 'magic', name: "Nico's Magic Show", dur: 18 },
  { id: 'rocket', name: "Nico's Rocket Launch", dur: 20 }, { id: 'jet', name: "Nico's Private Jet", dur: 16 }, { id: 'nap', name: "Nico's Emergency Nap", dur: 14 }, { id: 'casino', name: "Nico's Casino Royale", dur: 15 }] as const;
export type CineId = typeof CINES[number]['id'];
/** Slot 0 plays before round 1, slot n after round n, the last one before Fast Money. */
export const SCHEDULE: (CineId | null)[] = ['fashion', 'disco', 'champagne', 'halftime', 'news', 'magic', 'rocket'];
export interface CineState { id: CineId; startedAt: number; paused: number | null; then: boolean; key: number; news?: string[] }
