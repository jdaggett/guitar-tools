// Progression data and analysis: chords spelled in the key, a pitch pool, scales ranked per chord.
import { mod, pcOf, setOf } from './notes';
import { MAJ, MEL, HAR, MINOR_KEY } from './scales';
import { CHORDS, TPL, chordName } from './chords';
import { rankContext, type Ranked } from './analysis';
import { keyFlat, rootInKey } from './keys';

/** a chord in a bar: [template id, semitones above the key, slash bass ('R' / '3' / '7')] */
export type ProgChord = [string, number, string?];
export interface Progression { title: string; key: string; minor: boolean; roman: string; bars: ProgChord[][]; desc: string; prefer?: Record<string, string> }

export const STANDARD: Progression[] = [
 {title:'I–IV–V–I',key:'G',minor:false,roman:'I | IV | V | I',bars:[[['t_maj',0]],[['t_maj',5]],[['t_maj',7]],[['t_maj',0]]],desc:'The backbone of folk, country and rock: home, away, tension, home.'},
 {title:'I–V–vi–IV (pop)',key:'C',minor:false,roman:'I | V | vi | IV',bars:[[['t_maj',0]],[['t_maj',7]],[['t_min',9]],[['t_maj',5]]],desc:'The four chords behind a huge share of modern pop songs.'},
 {title:'vi–IV–I–V',key:'C',minor:false,roman:'vi | IV | I | V',bars:[[['t_min',9]],[['t_maj',5]],[['t_maj',0]],[['t_maj',7]]],desc:'The same four chords as the pop progression, started on the vi for a more wistful sound.'},
 {title:'I–vi–IV–V (\'50s)',key:'G',minor:false,roman:'I | vi | IV | V',bars:[[['t_maj',0]],[['t_min',9]],[['t_maj',5]],[['t_maj',7]]],desc:'The doo-wop progression: a classic singalong loop.'},
 {title:'ii–V–I (jazz)',key:'C',minor:false,roman:'iim7 | V7 | Imaj7 | Imaj7',bars:[[['s_ii',2]],[['s_V',7]],[['s_I',0]],[['s_I',0]]],desc:'The most important cadence in jazz: every chord moves up a 4th to the next.'},
 {title:'I–vi–ii–V (turnaround)',key:'C',minor:false,roman:'Imaj7 | vim7 | iim7 | V7',bars:[[['s_I',0]],[['s_vi',9]],[['s_ii',2]],[['s_V',7]]],desc:'The jazz and standards turnaround that cycles back to the top.'},
 {title:'Minor ii–V–i',key:'C',minor:true,roman:'iiø7 | V7 | im7 | im7',bars:[[['m7b5',2]],[['s_V',7]],[['s_ii',0]],[['s_ii',0]]],desc:'The minor-key jazz cadence: half-diminished ii, dominant V, minor i.'},
 {title:'12-bar blues',key:'A',minor:false,roman:'I7 | I7 | I7 | I7 | IV7 | IV7 | I7 | I7 | V7 | IV7 | I7 | V7',
  bars:[[['s_V',0]],[['s_V',0]],[['s_V',0]],[['s_V',0]],[['s_V',5]],[['s_V',5]],[['s_V',0]],[['s_V',0]],[['s_V',7]],[['s_V',5]],[['s_V',0]],[['s_V',7]]],prefer:{dom7:'major4'},desc:'Blues and rock \'n\' roll: three dominant 7th chords over 12 bars, with a turnaround on V at the end. Each chord gets its own Mixolydian scale.'},
 {title:'I–♭VII–IV–I (Mixolydian rock)',key:'D',minor:false,roman:'I | ♭VII | IV | I',bars:[[['t_maj',0]],[['t_maj',10]],[['t_maj',5]],[['t_maj',0]]],desc:'The borrowed ♭VII gives a classic-rock, Mixolydian sound.'},
 {title:'Andalusian cadence',key:'A',minor:true,roman:'i | ♭VII | ♭VI | V',bars:[[['t_min',0]],[['t_maj',10]],[['t_maj',8]],[['t_maj',7]]],desc:'A stepwise descent from the minor tonic to a major V: flamenco, surf and rock.'},
 {title:'i–iv–V–i (minor)',key:'A',minor:true,roman:'i | iv | V | i',bars:[[['t_min',0]],[['t_min',5]],[['t_maj',7]],[['t_min',0]]],desc:'Minor I–IV–V, with a major V borrowed from harmonic minor for a strong pull home.'},
 {title:'i–♭VI–♭III–♭VII (epic minor)',key:'E',minor:true,roman:'i | ♭VI | ♭III | ♭VII',bars:[[['t_min',0]],[['t_maj',8]],[['t_maj',3]],[['t_maj',10]]],desc:'A big, anthemic minor loop used in rock and film music.'},
 {title:'Canon (Pachelbel)',key:'D',minor:false,roman:'I | V | vi | iii | IV | I | IV | V',bars:[[['t_maj',0]],[['t_maj',7]],[['t_min',9]],[['t_min',4]],[['t_maj',5]],[['t_maj',0]],[['t_maj',5]],[['t_maj',7]]],desc:'The descending-bass progression behind Pachelbel\'s Canon and countless ballads.'},
 {title:'i–♭VII–♭VI–♭VII (Aeolian rock)',key:'E',minor:true,roman:'i | ♭VII | ♭VI | ♭VII',bars:[[['t_min',0]],[['t_maj',10]],[['t_maj',8]],[['t_maj',10]]],desc:'A driving minor loop that swings between ♭VI and ♭VII and never uses a major V.'},
 {title:'Minor 12-bar blues',key:'A',minor:true,roman:'im7 | im7 | im7 | im7 | ivm7 | ivm7 | im7 | im7 | ♭VI7 | V7 | im7 | V7',
  bars:[[['s_ii',0]],[['s_ii',0]],[['s_ii',0]],[['s_ii',0]],[['s_ii',5]],[['s_ii',5]],[['s_ii',0]],[['s_ii',0]],[['s_V',8]],[['s_V',7]],[['s_ii',0]],[['s_V',7]]],desc:'The blues in a minor key: minor i and iv, then ♭VI7 slides down a half step to V7.'},
 {title:'iii–vi–ii–V–I (cycle of fifths)',key:'C',minor:false,roman:'iiim7 | vim7 | iim7 | V7 | Imaj7',bars:[[['s_iii',4]],[['s_vi',9]],[['s_ii',2]],[['s_V',7]],[['s_I',0]]],desc:'Each root falls a 5th to the next, the strongest root motion there is, all the way home.'},
 {title:'I–♭III–IV–I (blues rock)',key:'A',minor:false,roman:'I | ♭III | IV | I',bars:[[['t_maj',0]],[['t_maj',3]],[['t_maj',5]],[['t_maj',0]]],desc:'The borrowed ♭III is the minor-pentatonic sound of blues rock, played as a chord.'},
 {title:'I–♭VI–♭VII–I (Mario cadence)',key:'C',minor:false,roman:'I | ♭VI | ♭VII | I',bars:[[['t_maj',0]],[['t_maj',8]],[['t_maj',10]],[['t_maj',0]]],desc:'Two chords borrowed from the parallel minor climb back to I: the heroic "level complete" cadence.'},
 {title:'i–iv–♭VII–♭III (minor circle)',key:'D',minor:true,roman:'i | iv | ♭VII | ♭III',bars:[[['t_min',0]],[['t_min',5]],[['t_maj',10]],[['t_maj',3]]],desc:'Roots move up in 4ths through the natural minor key, ending on the relative major.'},
 {title:'I–IV–V–IV (rock riff)',key:'E',minor:false,roman:'I | IV | V | IV',bars:[[['t_maj',0]],[['t_maj',5]],[['t_maj',7]],[['t_maj',5]]],desc:'The three-chord riff behind countless garage, party and rock songs: up to V and back through IV.'}
];
export const PROGRESSIONS: Progression[] = [
 {title:'Neo-soul IV–iii–ii–I',key:'D',minor:false,roman:'IVmaj9 | iiim9 | iim9  V7sus4 | Imaj7♯11',bars:[[['maj9',5]],[['m9',4]],[['m9',2],['s_7sus',7]],[['maj7s11',0]]],desc:'The classic neo-soul descent: each chord steps down the scale, and the 7sus4 leaves the V floating before a Lydian landing.'},
 {title:'Gospel ii–V with the ♭13 move',key:'B♭',minor:false,roman:'iim11 | V13  V7♭13 | Imaj9 | I6/9',bars:[[['m11',2]],[['13',7],['7b13',7]],[['maj9',0]],[['69',0]]],desc:'Inside bar 2 only the top note moves, from 13 down to ♭13, which pulls toward the tonic. A 6/9 settles it.'},
 {title:'Minor ii–V–i line',key:'A',minor:true,roman:'iiø7 | V7♭13 | im9 | im(maj7)  im7',bars:[[['s_vii',2]],[['7b13',7]],[['m9',0]],[['s_mM7',0],['s_ii',0]]],desc:'A minor ii–V–i. On the tonic, an inner voice slides from the major 7th down to the ♭7, the minor-key line cliché.'},
 {title:'Walking bass with inversions',key:'G',minor:false,roman:'Imaj7 | V7/3 | vim9  vim7/♭7 | IVmaj7♯11  V13',bars:[[['s_I',0]],[['s_V',7,'3']],[['m9',9],['s_ii',9,'7']],[['maj7s11',5],['13',7]]],desc:'Inversions put a stepwise bass line under the chords (G–F♯–E–D–C–D) while the upper voices barely move.'},
 {title:'Lydian float',key:'E',minor:false,roman:'Imaj7♯11 | I6/9 | vim11 | IV/V',bars:[[['maj7s11',0]],[['69',0]],[['m11',9]],[['slash',7]]],desc:'The fusion side of his writing: bright ♯11 colour, a settled 6/9, then the sus-dominant IV/V instead of a plain V7.'},
 {title:'Dorian vamp',key:'F',minor:true,roman:'im11 | IV13 | im9 | ♭VII/i',bars:[[['m11',0]],[['13',5]],[['m9',0]],[['slash',0]]],desc:'A one-chord Dorian groove: the IV13 carries the raised 6th, and E♭/F (a triad over the tonic bass) keeps it from resolving.'},
 {title:'Passing diminished',key:'C',minor:false,roman:'Imaj9 | ♯i°7 | iim9 | V13  V7♭13',bars:[[['maj9',0]],[['s_dim',1]],[['m9',2]],[['13',7],['7b13',7]]],desc:'The °7 on the raised root leads chromatically from I into ii, then the 13 → ♭13 move turns it back around.'},
 {title:'Minor iv & backdoor',key:'A♭',minor:false,roman:'Imaj9 | IVmaj7♯11 | ivm9  ♭VII13 | I6/9',bars:[[['maj9',0]],[['maj7s11',5]],[['m9',5],['13',10]],[['69',0]]],desc:'IV turns minor and then a ♭VII13 (the "backdoor" dominant) slips home: a bittersweet R&B cadence.'},
 {title:'Tritone sub turnaround',key:'E♭',minor:false,roman:'iim11 | ♭II13  ♭II7♭13 | Imaj9 | vim7  V7/ii',bars:[[['m11',2]],[['13',1],['7b13',1]],[['maj9',0]],[['s_vi',9],['13',2]]],desc:'E13 stands in for B♭7 (a tritone away), so the bass falls by half steps into the tonic. The last bar turns back to ii.'},
 {title:'Minor neo-soul loop',key:'F♯',minor:true,roman:'im9 | ivm11 | iiø7  V7♭13 | im(maj7)  i quartal',bars:[[['m9',0]],[['m11',5]],[['m7b5',2],['7b13',7]],[['s_mM7',0],['quartal',0]]],desc:'A full minor cycle that ends on a stack of 4ths, so the loop never quite resolves.'},
 {title:'Neo-soul I–vi–ii–V',key:'F',minor:false,roman:'Imaj9 | vim11 | iim9 | V13  V7♭13',bars:[[['maj9',0]],[['m11',9]],[['m9',2]],[['13',7],['7b13',7]]],desc:'The old I–vi–ii–V turnaround with neo-soul colours on every chord. Loop it: the ♭13 leads straight back to the 9th of Fmaj9.'},
 {title:'Back-cycling dominants',key:'A',minor:false,roman:'vim9 | V13/V | V13  V7♭13 | Imaj9',bars:[[['m9',9]],[['13',2]],[['13',7],['7b13',7]],[['maj9',0]]],desc:'Secondary dominants work backwards from the tonic: B13 is the V of E, and E13 → E7♭13 is the V of A.'},
 {title:'Minor plagal soul',key:'D',minor:true,roman:'im9 | ivm11 | iiø7  V7♭13 | im(maj7)  im9',bars:[[['m9',0]],[['m11',5]],[['s_vii',2],['7b13',7]],[['s_mM7',0],['m9',0]]],desc:'Minor i to iv, the gospel "amen" move, then a minor ii–V that lands on the m(maj7) before relaxing back to m9.'},
 {title:'Gospel slash-chord walk-up',key:'D♭',minor:false,roman:'I6/9 | iim7  V7sus4 | Imaj7/3 | IVmaj7♯11  IV/V',bars:[[['69',0]],[['s_ii',2],['s_7sus',7]],[['s_I',0,'3']],[['maj7s11',5],['slash',7]]],desc:'The bass climbs D♭–E♭–A♭–F–G♭–A♭ using an inversion and a slash chord, so it keeps rising without a plain V7.'},
 {title:'Chromatic ii–Vs',key:'C',minor:false,roman:'iiim7  VI7 | ♭iiim7  ♭VI7 | iim9  V13 | Imaj9',bars:[[['s_iii',4],['s_V',9]],[['s_iii',3],['s_V',8]],[['m9',2],['13',7]],[['maj9',0]]],desc:'Each ii–V pair slides down a half step, the jazz way to approach ii–V–I. The same two shapes just move down the neck.'},
 {title:'Minor line cliché',key:'G',minor:true,roman:'im9 | im(maj7)/7 | im7/♭7 | ♭VImaj7♯11  V7♭13',bars:[[['m9',0]],[['s_mM7',0,'7']],[['s_ii',0,'7']],[['maj7s11',8],['7b13',7]]],desc:'The bass falls G–F♯–F–E♭–D under a held minor chord, the classic minor line cliché. ♭VI then V completes the descent.'},
 {title:'Quartal planing',key:'E',minor:true,roman:'i quartal | ii quartal | ♭IIImaj7♯11 | IV13',bars:[[['quartal',0]],[['quartal',2]],[['maj7s11',3]],[['13',5]]],desc:'Modal planing: the same stack of 4ths moves up as a block, then Dorian colour from the ♭III and the IV13.'},
 {title:'Diminished turnaround',key:'B♭',minor:false,roman:'Imaj9  ♯i°7 | iim11  ♯ii°7 | iiim7  VI7♭13 | iim9  V13',bars:[[['maj9',0],['s_dim',1]],[['m11',2],['s_dim',3]],[['s_iii',4],['7b13',9]],[['m9',2],['13',7]]],desc:'Two passing °7 chords push the bass up chromatically (B♭–B–C–C♯–D). Then a ii–V chain loops back to the top.'},
 {title:'Sus dominants',key:'B',minor:false,roman:'Imaj7 | V7sus4  V13 | vim9 | IV/V  V7♭13',bars:[[['s_I',0]],[['s_7sus',7],['13',7]],[['m9',9]],[['slash',7],['7b13',7]]],desc:'The V shows up in three forms (7sus4, 13 and ♭13), so the dominant keeps changing colour without leaving the chord.'},
 {title:'Minor ballad',key:'B',minor:true,roman:'im11 | ♭VImaj9 | ivm9  ♭VII13 | V7♭13',bars:[[['m11',0]],[['maj9',8]],[['m9',5],['13',10]],[['7b13',7]]],desc:'A slow minor cycle. The ♭VII13 and V7♭13 at the end set up the loop back to Bm11.'},
 {title:'Neo-soul ii–V–I–vi',key:'C',minor:false,roman:'iim9 | V13 | Imaj9 | vim11',bars:[[['m9',2]],[['13',7]],[['maj9',0]],[['m11',9]]],desc:'The most-used loop in neo-soul: a ii–V–I with 9ths and 13ths, then vi11 turns it back to ii.'},
 {title:'Lydian II13 lift',key:'G',minor:false,roman:'Imaj9 | II13 | ivm9 | Imaj7♯11',bars:[[['maj9',0]],[['13',2]],[['m9',5]],[['maj7s11',0]]],desc:'II13 brings in the ♯4 of the key (a Lydian lift), then the borrowed minor iv darkens it before a ♯11 landing.'},
 {title:'Andalusian neo-soul',key:'A',minor:true,roman:'im9 | ♭VII6/9 | ♭VImaj7♯11 | V7♭13',bars:[[['m9',0]],[['69',10]],[['maj7s11',8]],[['7b13',7]]],desc:'The flamenco descent (i–♭VII–♭VI–V) with richer chords. The bass walks down A–G–F–E.'},
 {title:'Rhythm changes A',key:'B♭',minor:false,roman:'Imaj7  vim7 | iim7  V7 | iiim7  VI7 | iim7  V7',bars:[[['s_I',0],['s_vi',9]],[['s_ii',2],['s_V',7]],[['s_iii',4],['s_V',9]],[['s_ii',2],['s_V',7]]],desc:'The bebop staple: two chords per bar cycling I–vi–ii–V, with VI7 as a secondary dominant pointing to ii.'},
 {title:'Jazz blues',key:'F',minor:false,roman:'I7 | IV7 | I7 | vm7  I7 | IV7 | ♯iv°7 | I7 | VI7 | iim7 | V7 | I7  VI7 | iim7  V7',bars:[[['s_V',0]],[['s_V',5]],[['s_V',0]],[['s_ii',7],['s_V',0]],[['s_V',5]],[['s_dim',6]],[['s_V',0]],[['s_V',9]],[['s_ii',2]],[['s_V',7]],[['s_V',0],['s_V',9]],[['s_ii',2],['s_V',7]]],desc:'Twelve bars, jazz style: a ii–V into IV, a passing ♯iv°7, and a I–VI–ii–V turnaround. Every chord is a dominant or a ii.'},
 {title:'Minor blues',key:'C',minor:true,roman:'im9 | ivm9 | im9 | im9 | ivm9 | ivm9 | im9 | im9 | ♭VI13 | V7♭13 | im9 | V7♭13',bars:[[['m9',0]],[['m9',5]],[['m9',0]],[['m9',0]],[['m9',5]],[['m9',5]],[['m9',0]],[['m9',0]],[['13',8]],[['7b13',7]],[['m9',0]],[['7b13',7]]],desc:'Twelve-bar minor blues: i and iv as minor 9ths, then ♭VI13 sliding a half step down to the V7♭13.'},
 {title:'Soul I–IV vamp',key:'E',minor:false,roman:'Imaj9 | IV13 | Imaj9 | IV13',bars:[[['maj9',0]],[['13',5]],[['maj9',0]],[['13',5]]],desc:'Two chords, endless groove. The IV13 adds a bluesy ♭7 of IV (the key\'s ♭3), so the vamp sits between major and blues.'},
 {title:'Pachelbel, neo-soul',key:'D',minor:false,roman:'Imaj9 | V7/3 | vim9 | iiim7 | IVmaj9 | Imaj7/3 | IVmaj9 | V13',bars:[[['maj9',0]],[['s_V',7,'3']],[['m9',9]],[['s_iii',4]],[['maj9',5]],[['s_I',0,'3']],[['maj9',5]],[['13',7]]],desc:'The Canon progression with extended chords. Inversions make the bass step down D–C♯–B–A–G–F♯–G–A.'},
 {title:'Royal road (J-pop)',key:'A♭',minor:false,roman:'IVmaj9 | V13 | iiim7 | vim9',bars:[[['maj9',5]],[['13',7]],[['s_iii',4]],[['m9',9]]],desc:'The "royal road" of Japanese pop and anime: IV–V–iii–vi, bittersweet because it never lands on I.'},
 {title:'Modal interchange cadence',key:'C',minor:false,roman:'Imaj9 | ♭VImaj7♯11 | ♭VII6/9 | Imaj9',bars:[[['maj9',0]],[['maj7s11',8]],[['69',10]],[['maj9',0]]],desc:'♭VI and ♭VII are borrowed from the parallel minor, the heroic "video-game" cadence that rises back to I.'},
 {title:'Altered turnaround',key:'G',minor:false,roman:'Imaj9 | VI7♭13 | iim9 | V7♭13',bars:[[['maj9',0]],[['7b13',9]],[['m9',2]],[['7b13',7]]],desc:'I–VI–ii–V with both dominants altered: each ♭13 falls a half step onto the next chord\'s 5th or 9th.'},
 {title:'Minor i–iv–v',key:'B♭',minor:true,roman:'im11 | ivm9 | vm9 | im11',bars:[[['m11',0]],[['m9',5]],[['m9',7]],[['m11',0]]],desc:'All three chords are minor (natural minor, no leading tone), so the loop stays dark and floating.'},
 {title:'Sus-chord drift',key:'D',minor:false,roman:'I7sus4 | ♭VII/I | I7sus4 | IV/V',bars:[[['s_7sus',0]],[['slash',0]],[['s_7sus',0]],[['slash',7]]],desc:'Suspended sounds only: the 7sus4 and the triad-over-bass chords never define major or minor.'},
 {title:'Dorian rock',key:'A',minor:true,roman:'im9 | ♭IIImaj9 | ♭VII6/9 | IV13',bars:[[['m9',0]],[['maj9',3]],[['69',10]],[['13',5]]],desc:'Minor with a major IV: the IV13 carries the raised 6th that makes it Dorian rather than Aeolian.'},
 {title:'Half-step planing',key:'E♭',minor:false,roman:'Imaj9 | ♭IImaj9 | Imaj9 | ♭IImaj7♯11',bars:[[['maj9',0]],[['maj9',1]],[['maj9',0]],[['maj7s11',1]]],desc:'The same maj9 shape slides up a half step and back: a Phrygian shimmer common in neo-soul and film music.'},
 {title:'Gospel 1–4 walk',key:'A♭',minor:false,roman:'I6/9 | Imaj7/3 | IVmaj9 | ♯iv°7 | I6/9 | vim9 | iim11 | V13',bars:[[['69',0]],[['s_I',0,'3']],[['maj9',5]],[['s_dim',6]],[['69',0]],[['m9',9]],[['m11',2]],[['13',7]]],desc:'The bass walks up A♭–C–D♭–D through an inversion and a passing ♯iv°7, then a vi–ii–V brings it home.'},
 {title:'Minor ii–V to iii',key:'G',minor:false,roman:'♯ivø7 | VII7♭13 | iiim9 | VI13',bars:[[['m7b5',6]],[['7b13',11]],[['m9',4]],[['13',9]]],desc:'A minor ii–V aimed at iii (Bm), then VI13 acts as V of ii, so the loop moves on through the cycle of fifths.'},
 {title:'Descending major colours',key:'E♭',minor:false,roman:'Imaj9 | ♭VII13 | ♭VImaj7♯11 | V7♭13',bars:[[['maj9',0]],[['13',10]],[['maj7s11',8]],[['7b13',7]]],desc:'The bass falls by whole and half steps (E♭–D♭–C♭–B♭) through borrowed chords into an altered V.'},
 {title:'Minor cycle of fifths',key:'A',minor:true,roman:'im9 | ivm9 | ♭VII13 | ♭IIImaj9 | ♭VImaj7♯11 | iiø7 | V7♭13 | im9',bars:[[['m9',0]],[['m9',5]],[['13',10]],[['maj9',3]],[['maj7s11',8]],[['s_vii',2]],[['7b13',7]],[['m9',0]]],desc:'Every root moves up a 4th (down a 5th) through the whole key, the jazz-standard minor cycle.'},
 {title:'Bossa ii–V–I',key:'D',minor:false,roman:'iim9 | V7♭13 | Imaj9 | I6/9',bars:[[['m9',2]],[['7b13',7]],[['maj9',0]],[['69',0]]],desc:'A bossa nova cadence: the V7♭13 resolves smoothly into Imaj9, and the 6/9 lets it breathe for a bar.'}
];
export const PROG_SETS: Record<'standard' | 'custom', Progression[]> = { standard: STANDARD, custom: PROGRESSIONS };

export interface PChord {
  bar: number; slot: number; of: number; cid: string; rootPc: number; bass: string; flat: boolean;
  roman: string; rootName: string; name: string; abs: Set<number>; ranked: Ranked[];
}
export interface Analysis { P: Progression; chords: PChord[]; pool: Set<number>; keySet: Set<number>; flat: boolean;
  best: { sc: number; hits: number; fam: string; p: number; set: Set<number> } }

export function analyseProg(P: Progression, keyName: string): Analysis {
  const keyPc = pcOf(keyName), flat = keyFlat(keyName, P.minor);
  const chords: PChord[] = [];
  P.bars.forEach((bar, b) => {
    const romans = (P.roman.split('|')[b] || '').trim().split(/\s{2,}/);
    bar.forEach((sp, j) => {
      const [tid, root, bass = 'R'] = sp, cid = TPL[tid], rootPc = mod(keyPc + root);
      const rm = romans[j] || '', rn = rootInKey(keyName, P.minor, root, rm);
      chords.push({ bar: b, slot: j, of: bar.length, cid, rootPc, bass, flat, roman: rm, rootName: rn,
        name: chordName(cid, rootPc, flat, bass, rn), abs: new Set(CHORDS[cid].ints.map(x => mod(rootPc + x))), ranked: [] });
    });
  });
  // a pitch pool: the key's scale, bent toward the notes the chords actually use
  const keySet = setOf((P.minor ? MINOR_KEY : MAJ).map(x => keyPc + x));
  const pool = new Set(keySet), used = new Set<number>();
  chords.forEach(c => c.abs.forEach(x => used.add(x)));
  for (const x of used) {
    if (pool.has(x)) continue;
    const cand = [mod(x - 1), mod(x + 1)].filter(y => pool.has(y) && !used.has(y));
    if (cand.length) pool.delete(cand[0]);
    pool.add(x);
  }
  chords.forEach(c => {
    c.ranked = rankContext(c.cid, c.rootPc, pool, keySet);
    const want = P.prefer && P.prefer[c.cid], k = want ? c.ranked.findIndex(r => r.s.id === want) : -1;
    if (k > 0) c.ranked.unshift(...c.ranked.splice(k, 1));
  });
  // the one parent scale that covers the most chords
  let best: Analysis['best'] = null;
  for (const [fam, ints, w] of [['major', MAJ, 0], ['harmonic minor', HAR, 1], ['melodic minor', MEL, 2]] as [string, number[], number][]) {
    for (let p = 0; p < 12; p++) {
      const set = new Set(ints.map(x => mod(p + x)));
      const hits = chords.filter(c => [...c.abs].every(x => set.has(x))).length;
      const sc = hits * 10 - w - (p === keyPc ? 0 : 0.1);
      if (!best || sc > best.sc) best = { sc, hits, fam, p, set };
    }
  }
  return { P, chords, pool, keySet, flat, best };
}

/** the scale chosen for chord i: an override id (from the user's pick) or the top-ranked scale */
export function scaleFor(a: Analysis, i: number, override?: string) {
  const c = a.chords[i];
  return (override && c.ranked.find(r => r.s.id === override)) || c.ranked[0];
}
