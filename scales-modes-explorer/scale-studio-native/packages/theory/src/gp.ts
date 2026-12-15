// A progression as alphaTex (alphaTab's text format), for Guitar Pro export.
// Each chord gets its own 4/4 bar: strummed on beat 1 (with its diagram and mode above it), then arpeggiated in eighths.
import type { Neck, ShapeNote } from './neck';
import type { Analysis } from './progressions';

export interface TexChord { name: string; rootName: string; mode: string; shape: ShapeNote[] | null }

export function progressionTex(k: Neck, a: Analysis, keyName: string, chords: TexChord[], tempo: number): string {
  const P = a.P, q = (t: string) => String(t).replace(/["\\]/g, ''), defs = new Map<string, string>(), bars: string[] = [];
  tempo = Math.max(40, Math.min(240, tempo || 120));
  chords.forEach(c => {
    const v = c.shape; if (!v || !v.length) { bars.push(':1 r'); return; }
    if (!defs.has(c.name)) { const fr = k.open.map(() => 'x'); v.forEach(n => fr[n.i] = String(n.f)); defs.set(c.name, fr.join(' ')); }
    const up = v.slice().sort((x, y) => x.m - y.m), bounce = up.length > 1 ? [...up, ...up.slice(1, -1).reverse()] : up, arp: ShapeNote[] = [];
    for (let j = 0; arp.length < 6; j++) arp.push(bounce[j % bounce.length]);
    bars.push(`:4 (${v.map(n => n.f + '.' + (n.i + 1)).join(' ')}){ch "${q(c.name)}" txt "${q(c.mode)}"} :8 ${arp.map(n => n.f + '.' + (n.i + 1) + '{lr}').join(' ')}`);
  });
  if (bars.length) { bars[0] = '\\ro ' + bars[0]; bars[bars.length - 1] = '\\rc 3 ' + bars[bars.length - 1]; } // repeat 3 times
  return `\\title "${q(P.title)}" \\subtitle "${q(keyName + (P.minor ? ' minor' : ' major') + ' · ' + P.roman.replace(/\s+/g, ' '))}" \\artist "Scale Studio" \\tempo ${tempo}
.
\\track "Guitar"
\\staff {tabs}
\\tuning e4 b3 g3 d3 a2 e2${k.open.length === 7 ? ' b1' : ''}
${[...defs].map(([n, f]) => `\\chord "${q(n)}" ${f}`).join('\n')}
${bars.join(' | ')}`;
}

export const gpFileName = (title: string, keyName: string, minor: boolean) =>
  `${title} (${keyName}${minor ? ' minor' : ''}).gp`.replace(/[\\/:*?"<>|]/g, '-');
