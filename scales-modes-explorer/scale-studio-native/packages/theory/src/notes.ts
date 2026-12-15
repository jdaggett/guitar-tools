// Pitch classes, note names and spelling.
// A pitch class is 0–11 (C = 0). MIDI numbers are used for actual pitches (E2 = 40, the low E string).

export const NAT: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export const LET = 'CDEFGAB';
export const SHARP = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
export const FLAT = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
export const ACC: Record<string, string> = { '-2': '𝄫', '-1': '♭', '0': '', '1': '♯', '2': '𝄪' };

/** n mod 12, always 0–11 */
export const mod = (n: number) => ((n % 12) + 12) % 12;

/** a pitch class's name, with sharps (default) or flats */
export const nm = (pc: number, flat?: boolean) => (flat ? FLAT : SHARP)[mod(pc)];

/** the pitch class of a note name such as "E♭" or "F♯" */
export function pcOf(name: string): number {
  let p = NAT[name[0]];
  for (const ch of [...name].slice(1)) {
    if (ch === '♭') p--; else if (ch === '♯') p++; else if (ch === '𝄫') p -= 2; else if (ch === '𝄪') p += 2;
  }
  return mod(p);
}

/** the note `semis` semitones above rootName, spelled `steps` letters above it (falls back to plain sharps/flats) */
export function spellIv(rootName: string, semis: number, steps: number): string {
  const L = LET[(LET.indexOf(rootName[0]) + steps) % 7];
  let d = mod(pcOf(rootName) + semis - NAT[L]); if (d > 6) d -= 12;
  return Math.abs(d) > 2 ? nm(pcOf(rootName) + semis, rootName.includes('♭')) : L + ACC[d];
}

/** spell the notes of a scale from its root: 7-note scales use each letter once; others take each interval's usual letter */
export function spell(rootName: string, ints: number[]): string[] {
  const r = pcOf(rootName);
  if (ints.length === 7) {
    const li = LET.indexOf(rootName[0]), out: string[] = [];
    for (let i = 0; i < 7; i++) {
      const L = LET[(li + i) % 7]; let d = mod(r + ints[i] - NAT[L]); if (d > 6) d -= 12;
      if (Math.abs(d) > 2) { out.length = 0; break; }
      out.push(L + ACC[d]);
    }
    if (out.length === 7) return out;
  }
  // other sizes: each interval gets its usual letter (♭2, ♭3, 4, ♭5, ♭6, ♭7), so D Iwato reads D E♭ G A♭ C
  const ST = [0, 1, 1, 2, 2, 3, 4, 4, 5, 5, 6, 6];
  return ints.map(i => {
    const n = spellIv(rootName, mod(i), ST[mod(i)]);
    return /^(C♭|F♭|E♯|B♯)$|𝄫|𝄪/.test(n) ? nm(r + i, n.includes('♭') || n.includes('𝄫')) : n; // no C♭ / F♭ / E♯ / B♯ outside 7-note scales
  });
}

/** a note with the given letter and pitch class (e.g. letter "E", pc 3 → "E♭") */
export function nameFor(letter: string, pc: number, flat?: boolean): string {
  let d = mod(pc - NAT[letter]); if (d > 6) d -= 12;
  return Math.abs(d) > 2 ? nm(pc, flat) : letter + ACC[d];
}

export const setOf = (a: number[]) => new Set(a.map(mod));

/** frequency of a MIDI note */
export const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
