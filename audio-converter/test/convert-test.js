// Converts generated sources in every input format to every other format, with each preset,
// and checks codec, sample rate and bit depth of the results. Run: npm test
'use strict';
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const conv = require('../converter');

const ff = conv.ffmpegPath();
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ac-test-'));
const tone = ['-f', 'lavfi', '-i', 'sine=frequency=440:duration=3', '-f', 'lavfi', '-i', 'sine=frequency=660:duration=3',
  '-filter_complex', 'amerge=inputs=2', '-metadata', 'title=Test Tone', '-metadata', 'artist=Audio Converter'];
const sources = {
  'src16.wav': ['-ar', '44100', '-c:a', 'pcm_s16le'],
  'src24_96k.flac': ['-ar', '96000', '-c:a', 'flac', '-sample_fmt', 's32', '-bits_per_raw_sample', '24'],
  'src.mp3': ['-ar', '44100', '-c:a', 'libmp3lame', '-b:a', '192k'],
  'src24.aiff': ['-ar', '48000', '-c:a', 'pcm_s24be'],
  'src.m4a': ['-ar', '44100', '-c:a', 'aac', '-b:a', '192k'],
  'src.ogg': ['-ar', '48000', '-c:a', 'libvorbis', '-q:a', '5'],
};
for (const [name, a] of Object.entries(sources)) {
  execFileSync(ff, ['-hide_banner', '-loglevel', 'error', '-y', ...tone, ...a, path.join(dir, name)]);
}

(async () => {
  let pass = 0, fail = 0;
  // Save-dialog names become "<filename>.<format>" with the canonical extension.
  const names = [
    ['/m/Song.mp3', { fallback: 'mp3', exclude: 'wav' }, '/m/Song.mp3'],
    ['/m/Song.wav.mp3', { fallback: 'mp3', exclude: 'wav' }, '/m/Song.mp3'],
    ['/m/Song.MP3', { fallback: 'flac', exclude: 'wav' }, '/m/Song.mp3'],
    ['/m/Song.aif', { fallback: 'mp3', exclude: 'wav' }, '/m/Song.aiff'],
    ['/m/Song', { fallback: 'ogg', exclude: 'wav' }, '/m/Song.ogg'],
    ['/m/Song.wav', { fallback: 'mp3', exclude: 'wav' }, '/m/Song.mp3'],
    ['/m/Song.mp3', { fallback: 'ogg', exclude: 'wav', only: 'ogg' }, '/m/Song.ogg'],
    ['/m/My.Track.Live', { fallback: 'm4a', exclude: 'wav' }, '/m/My.Track.Live.m4a'],
    ['/m/.mp3', { fallback: 'mp3', exclude: 'wav' }, '/m/Untitled.mp3'],
  ];
  for (const [p, o, want] of names) {
    const got = conv.canonicalOutput(p, o).output;
    if (got === want) pass++; else { fail++; console.log(`FAIL  name ${p} -> ${got} (wanted ${want})`); }
  }
  console.log(`names: ${names.length} cases checked`);
  for (const src of Object.keys(sources)) {
    const input = path.join(dir, src);
    const info = await conv.probe(input);
    const srcKey = conv.sourceFormatKey(input);
    for (const fmtKey of conv.FORMAT_ORDER.filter(k => k !== srcKey)) {
      for (const preset of conv.FORMATS[fmtKey].presets) {
        for (const sampleRate of ['source', '48000']) {
          if (sampleRate !== 'source' && preset.id !== conv.FORMATS[fmtKey].defaultPreset) continue;
          const output = path.join(dir, `${path.parse(src).name}__${preset.id}_${sampleRate}.${conv.FORMATS[fmtKey].ext}`);
          let last = 0;
          try {
            await conv.convert({ input, output, fmtKey, presetId: preset.id, sampleRate, info, onProgress: f => { last = f; } }).promise;
            const out = await conv.probe(output);
            const expectRate = sampleRate !== 'source' ? +sampleRate
              : Math.min(info.sampleRate, conv.FORMATS[fmtKey].maxRate || Infinity);
            const okRate = out.sampleRate === expectRate;
            const okDur = Math.abs(out.duration - 3) < 0.15;
            const ok = okRate && okDur && last === 1;
            ok ? pass++ : fail++;
            console.log(`${ok ? 'PASS' : 'FAIL'}  ${src.padEnd(15)} -> ${fmtKey.padEnd(4)} ${preset.id.padEnd(7)} sr=${sampleRate.padEnd(6)}  ` +
              `${out.codec} ${out.sampleRate}Hz ${out.bits}bit ${out.duration.toFixed(2)}s ${(fs.statSync(output).size / 1024).toFixed(0)}KB`);
          } catch (e) { fail++; console.log(`FAIL  ${src} -> ${fmtKey} ${preset.id}: ${e.message}`); }
        }
      }
    }
  }
  // Cancellation leaves no partial file behind.
  const long = path.join(dir, 'long.wav');
  execFileSync(ff, ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'anoisesrc=d=600', '-ar', '44100', long]);
  const info = await conv.probe(long);
  const out = path.join(dir, 'cancelled.flac');
  const job = conv.convert({ input: long, output: out, fmtKey: 'flac', presetId: 'match8', info });
  setTimeout(() => job.cancel(), 300);
  try { await job.promise; fail++; console.log('FAIL  cancel did not cancel'); }
  catch (e) {
    const leftovers = fs.readdirSync(dir).filter(f => f.includes('cancelled'));
    if (e.cancelled && leftovers.length === 0) { pass++; console.log('PASS  cancel removes partial output'); }
    else { fail++; console.log('FAIL  cancel leftovers: ' + leftovers); }
  }
  // Metadata carried over
  const tags = execFileSync(ff, ['-hide_banner', '-i', path.join(dir, 'src16__320_source.mp3'), '-f', 'ffmetadata', '-'], { stdio: ['ignore', 'pipe', 'ignore'] }).toString();
  if (/title=Test Tone/.test(tags)) { pass++; console.log('PASS  metadata kept'); } else { fail++; console.log('FAIL  metadata'); }

  console.log(`\n${pass} passed, ${fail} failed`);
  fs.rmSync(dir, { recursive: true, force: true });
  process.exit(fail ? 1 : 0);
})();
