// Interval names for the fretboard's two-note interval tool.
export const IV_NAMES = ['1', 'b2', '2', 'b3', '3', '4', 'b5', '5', 'b6', '6', 'b7', '7', '8', 'b9', '9', '#9', '10', '11', '#11', '12', 'b13', '13', 'b7', '7', '15'];
export const IV_LONG = ['unison', 'minor 2nd', 'major 2nd', 'minor 3rd', 'major 3rd', 'perfect 4th', 'tritone', 'perfect 5th', 'minor 6th', 'major 6th', 'minor 7th', 'major 7th', 'octave', 'minor 9th', 'major 9th', 'augmented 9th', 'major 10th', 'perfect 11th', 'augmented 11th', 'perfect 12th', 'minor 13th', 'major 13th', 'minor 14th', 'major 14th', 'two octaves'];
/** short name of a distance in semitones; ↓ when the second note is lower */
export function ivName(d: number) { const a = Math.abs(d), n = a <= 24 ? IV_NAMES[a] : IV_NAMES[a % 12]; return (d < 0 ? '↓' : '') + n; }
export function ivLong(d: number) {
  const a = Math.abs(d);
  return `${a <= 24 ? IV_LONG[a] : a + ' semitones'}${d < 0 ? ' down' : d > 0 ? ' up' : ''} (${a} semitone${a === 1 ? '' : 's'})`;
}

/** colours for interval labels on the fretboard */
export const IVC = { root: '#e5534b', third: '#539bf5', fifth: '#8b949e', sixth: '#f778ba', seventh: '#57ab5a', ninth: '#f0883e', eleventh: '#39c5cf', thirteenth: '#e3b341', alt: '#b083f0' };
export function ivColor(l: string) {
  if (l === 'R') return IVC.root;
  if (l === '3' || l === '♭3') return IVC.third;
  if (l === '5') return IVC.fifth;
  if (['7', '♭7', '𝄫7'].includes(l)) return IVC.seventh;
  if (l === '6') return IVC.sixth;
  if (['♭9', '♯9', '♯11', '♭5', '♭13', '♯5'].includes(l)) return IVC.alt;
  if (l === '9' || l === '2') return IVC.ninth;
  if (l === '11' || l === '4') return IVC.eleventh;
  return IVC.thirteenth;
}
export const ivText = (l: string) => l === 'R' ? '#fff' : '#14161a';
