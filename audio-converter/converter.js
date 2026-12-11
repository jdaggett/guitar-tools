// Audio conversion logic: format table, quality presets, ffmpeg argument building,
// probing and running ffmpeg with progress. Kept free of Electron so it can be tested with plain Node.
'use strict';

const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

// ---------------------------------------------------------------------------
// ffmpeg binary
// ---------------------------------------------------------------------------
function ffmpegPath() {
  if (process.env.AUDIO_CONVERTER_FFMPEG) return process.env.AUDIO_CONVERTER_FFMPEG;
  let p = require('ffmpeg-static');
  // In a packaged app the binary lives in app.asar.unpacked (see asarUnpack in package.json).
  return p.replace('app.asar' + path.sep, 'app.asar.unpacked' + path.sep);
}

// ---------------------------------------------------------------------------
// Formats and presets
// ---------------------------------------------------------------------------
// `depth` presets use 'match' to follow the source: 16-bit sources (and lossy sources) stay
// 16-bit, anything deeper becomes 24-bit.
const FORMATS = {
  mp3: {
    label: 'MP3', ext: 'mp3', muxer: 'mp3', lossless: false,
    defaultPreset: '320',
    maxRate: 48000,
    presets: [
      { id: '320', label: '320 kbps CBR', args: ['-c:a', 'libmp3lame', '-b:a', '320k'] },
      { id: 'v0', label: 'VBR V0 (~245 kbps)', args: ['-c:a', 'libmp3lame', '-q:a', '0'] },
      { id: '256', label: '256 kbps CBR', args: ['-c:a', 'libmp3lame', '-b:a', '256k'] },
      { id: '192', label: '192 kbps CBR', args: ['-c:a', 'libmp3lame', '-b:a', '192k'] },
      { id: '128', label: '128 kbps CBR', args: ['-c:a', 'libmp3lame', '-b:a', '128k'] },
    ],
    extra: ['-id3v2_version', '3'],
  },
  wav: {
    label: 'WAV', ext: 'wav', muxer: 'wav', lossless: true,
    defaultPreset: 'match',
    presets: [
      { id: 'match', label: 'Match source (16 or 24-bit)', depth: 'match', codecs: { 16: 'pcm_s16le', 24: 'pcm_s24le' } },
      { id: '16', label: '16-bit PCM', args: ['-c:a', 'pcm_s16le'] },
      { id: '24', label: '24-bit PCM', args: ['-c:a', 'pcm_s24le'] },
      { id: '32f', label: '32-bit float', args: ['-c:a', 'pcm_f32le'] },
    ],
  },
  aiff: {
    label: 'AIFF', ext: 'aiff', muxer: 'aiff', lossless: true,
    defaultPreset: 'match',
    presets: [
      { id: 'match', label: 'Match source (16 or 24-bit)', depth: 'match', codecs: { 16: 'pcm_s16be', 24: 'pcm_s24be' } },
      { id: '16', label: '16-bit PCM', args: ['-c:a', 'pcm_s16be'] },
      { id: '24', label: '24-bit PCM', args: ['-c:a', 'pcm_s24be'] },
    ],
    extra: ['-write_id3v2', '1'],
  },
  flac: {
    label: 'FLAC', ext: 'flac', muxer: 'flac', lossless: true,
    defaultPreset: 'match5',
    presets: [
      { id: 'match5', label: 'Match source, level 5', depth: 'match', level: 5 },
      { id: 'match8', label: 'Match source, level 8 (smallest)', depth: 'match', level: 8 },
      { id: '16', label: '16-bit, level 5', depth: 16, level: 5 },
      { id: '24', label: '24-bit, level 5', depth: 24, level: 5 },
    ],
  },
  m4a: {
    label: 'M4A', ext: 'm4a', muxer: 'ipod', lossless: false,
    defaultPreset: 'aac256',
    maxRate: 96000,
    presets: [
      { id: 'aac256', label: 'AAC 256 kbps', args: ['-c:a', 'aac', '-b:a', '256k'] },
      { id: 'aac320', label: 'AAC 320 kbps', args: ['-c:a', 'aac', '-b:a', '320k'] },
      { id: 'aac192', label: 'AAC 192 kbps', args: ['-c:a', 'aac', '-b:a', '192k'] },
      { id: 'aac128', label: 'AAC 128 kbps', args: ['-c:a', 'aac', '-b:a', '128k'] },
      { id: 'alac', label: 'Apple Lossless (ALAC)', depth: 'match', alac: true },
    ],
    extra: ['-movflags', '+faststart'],
  },
  ogg: {
    label: 'OGG', ext: 'ogg', muxer: 'ogg', lossless: false,
    defaultPreset: 'q6',
    presets: [
      { id: 'q6', label: 'Vorbis q6 (~192 kbps)', args: ['-c:a', 'libvorbis', '-q:a', '6'] },
      { id: 'q8', label: 'Vorbis q8 (~256 kbps)', args: ['-c:a', 'libvorbis', '-q:a', '8'] },
      { id: 'q10', label: 'Vorbis q10 (~500 kbps)', args: ['-c:a', 'libvorbis', '-q:a', '10'] },
      { id: 'q4', label: 'Vorbis q4 (~128 kbps)', args: ['-c:a', 'libvorbis', '-q:a', '4'] },
    ],
  },
};

const FORMAT_ORDER = ['mp3', 'wav', 'aiff', 'flac', 'm4a', 'ogg'];

const SAMPLE_RATES = [
  { id: 'source', label: 'Match source' },
  { id: '44100', label: '44.1 kHz' },
  { id: '48000', label: '48 kHz' },
  { id: '88200', label: '88.2 kHz' },
  { id: '96000', label: '96 kHz' },
];

// File extensions we accept as input, and which output format (if any) each one counts as,
// so that format can be left out of the save dialog.
const INPUT_EXTS = {
  mp3: 'mp3', wav: 'wav', wave: 'wav', aif: 'aiff', aiff: 'aiff', aifc: 'aiff',
  flac: 'flac', m4a: 'm4a', ogg: 'ogg', oga: 'ogg',
  // Readable but not one of the six output formats:
  aac: null, mp4: null, caf: null, opus: null, wma: null, alac: null, m4b: null, webm: null, mka: null,
};

function sourceFormatKey(filePath) {
  const ext = path.extname(filePath).slice(1).toLowerCase();
  return Object.prototype.hasOwnProperty.call(INPUT_EXTS, ext) ? INPUT_EXTS[ext] : null;
}

function isSupportedInput(filePath) {
  const ext = path.extname(filePath).slice(1).toLowerCase();
  return Object.prototype.hasOwnProperty.call(INPUT_EXTS, ext);
}

function formatKeyForExt(ext) {
  ext = String(ext || '').replace(/^\./, '').toLowerCase();
  if (ext === 'aif') return 'aiff';
  return FORMATS[ext] ? ext : null;
}

// Turns the path chosen in the save dialog into "<filename>.<format>", using the canonical
// extension for the format (.mp3 .wav .aiff .flac .m4a .ogg). The format comes from the final
// extension when it is one of the allowed formats, otherwise `fallback`. Audio extensions left
// on the name are removed, so "Song.wav.mp3", "Song.MP3" and "Song.aif" become "Song.mp3" / "Song.aiff".
function canonicalOutput(chosenPath, { fallback, exclude = null, only = null }) {
  const dir = path.dirname(chosenPath);
  let name = path.basename(chosenPath);
  const finalKey = formatKeyForExt(path.extname(name));
  const allowed = k => k && k !== exclude && (!only || k === only);
  const fmtKey = allowed(finalKey) ? finalKey : fallback;

  const isAudioExt = ext => {
    ext = ext.replace(/^\./, '').toLowerCase();
    return !!ext && (Object.prototype.hasOwnProperty.call(INPUT_EXTS, ext) || !!FORMATS[ext]);
  };
  let stem = name;
  while (true) {
    const ext = path.extname(stem);
    if (!ext || !isAudioExt(ext) || stem.length === ext.length) break;
    stem = stem.slice(0, -ext.length);
  }
  if (/^\.[^.]+$/.test(stem) && isAudioExt(stem)) stem = '';   // a name that is only an extension
  stem = stem.replace(/[.\s]+$/, '') || 'Untitled';
  return { fmtKey, output: path.join(dir, `${stem}.${FORMATS[fmtKey].ext}`) };
}

function presetFor(fmtKey, presetId) {
  const f = FORMATS[fmtKey];
  return f.presets.find(p => p.id === presetId) || f.presets.find(p => p.id === f.defaultPreset);
}

// ---------------------------------------------------------------------------
// Probe: run `ffmpeg -i` and read duration / sample rate / bit depth from stderr.
// ---------------------------------------------------------------------------
function parseProbe(stderr) {
  const info = { duration: 0, sampleRate: 0, channels: 0, bits: 16, codec: null, hasAudio: false };
  const d = /Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/.exec(stderr);
  if (d) info.duration = (+d[1]) * 3600 + (+d[2]) * 60 + parseFloat(d[3]);
  const a = /Stream #\d+:\d+[^:]*: Audio: ([^\n]+)/.exec(stderr);
  if (a) {
    info.hasAudio = true;
    const line = a[1];
    info.codec = line.split(/[ ,(]/)[0];
    const sr = /(\d+) Hz/.exec(line);
    if (sr) info.sampleRate = +sr[1];
    if (/\b(mono)\b/.test(line)) info.channels = 1;
    else if (/\bstereo\b/.test(line)) info.channels = 2;
    // Lossy codecs decode to float but carry no real bit depth: treat them as 16-bit.
    const lossy = /^(mp3|mp2|aac|vorbis|opus|wmav\d|ac3|eac3)$/.test(info.codec || '');
    const explicit = /\((\d+) bit\)/.exec(line);
    if (lossy) info.bits = 16;
    else if (explicit) info.bits = +explicit[1];
    else if (/\b(s16p?|u8p?)\b/.test(line) || /pcm_s16|pcm_u8/.test(line)) info.bits = 16;
    else if (/\b(s24|s32p?|flt|fltp|dbl|dblp)\b/.test(line) || /pcm_s24|pcm_s32|pcm_f/.test(line)) info.bits = 24;
  }
  return info;
}

function probe(input) {
  return new Promise((resolve, reject) => {
    const p = spawn(ffmpegPath(), ['-hide_banner', '-nostdin', '-i', input]);
    let err = '';
    p.stderr.on('data', c => { err += c; });
    p.on('error', reject);
    p.on('close', () => {
      const info = parseProbe(err);
      if (!info.hasAudio) {
        const reason = /Invalid data|could not find codec|No such file/i.exec(err);
        reject(new Error(reason ? 'This file could not be read as audio.' : 'No audio stream was found in this file.'));
      } else resolve(info);
    });
  });
}

// ---------------------------------------------------------------------------
// Arguments
// ---------------------------------------------------------------------------
function buildArgs({ input, output, fmtKey, presetId, sampleRate = 'source', info = {} }) {
  const fmt = FORMATS[fmtKey];
  if (!fmt) throw new Error('Unknown format: ' + fmtKey);
  const preset = presetFor(fmtKey, presetId);
  const srcBits = info.bits && info.bits > 16 ? 24 : 16;
  const depth = preset.depth === 'match' ? srcBits : preset.depth;

  const args = ['-hide_banner', '-nostdin', '-y', '-i', input,
    '-map', '0:a:0', '-map_metadata', '0', '-vn'];

  if (preset.args) args.push(...preset.args);
  else if (preset.codecs) args.push('-c:a', preset.codecs[depth]);
  else if (fmtKey === 'flac') {
    args.push('-c:a', 'flac', '-compression_level', String(preset.level));
    args.push('-sample_fmt', depth === 16 ? 's16' : 's32');
    if (depth === 24) args.push('-bits_per_raw_sample', '24');
  } else if (preset.alac) {
    args.push('-c:a', 'alac', '-sample_fmt', depth === 16 ? 's16p' : 's32p');
    if (depth === 24) args.push('-bits_per_raw_sample', '24');
  }

  // Sample rate: requested rate, clamped to what the codec can carry.
  let rate = sampleRate === 'source' ? 0 : +sampleRate;
  const effective = rate || info.sampleRate || 0;
  if (fmt.maxRate && effective > fmt.maxRate) rate = fmt.maxRate;
  if (rate) args.push('-ar', String(rate));

  if (fmt.extra) args.push(...fmt.extra);
  args.push('-progress', 'pipe:1', '-nostats', '-f', fmt.muxer, output);
  return args;
}

// ---------------------------------------------------------------------------
// Convert: writes to a temporary file next to the target, renames on success.
// Returns { promise, cancel }.
// ---------------------------------------------------------------------------
function convert({ input, output, fmtKey, presetId, sampleRate, info, onProgress }) {
  const tmp = path.join(path.dirname(output), '.' + path.basename(output) + '.converting');
  const args = buildArgs({ input, output: tmp, fmtKey, presetId, sampleRate, info });
  const duration = (info && info.duration) || 0;
  let child;
  let cancelled = false;

  const promise = new Promise((resolve, reject) => {
    child = spawn(ffmpegPath(), args);
    let errTail = '';
    let buf = '';
    child.stdout.on('data', chunk => {
      buf += chunk;
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim();
        buf = buf.slice(i + 1);
        const m = /^out_time_(?:us|ms)=(\d+)/.exec(line);
        if (m && duration > 0 && onProgress) onProgress(Math.min(1, (+m[1] / 1e6) / duration));
      }
    });
    child.stderr.on('data', c => { errTail = (errTail + c).slice(-4000); });
    child.on('error', e => { cleanup(); reject(e); });
    child.on('close', code => {
      if (cancelled) { cleanup(); return reject(Object.assign(new Error('Cancelled'), { cancelled: true })); }
      if (code !== 0) {
        cleanup();
        const lines = errTail.trim().split('\n').filter(Boolean);
        return reject(new Error(lines.slice(-2).join(' ') || ('ffmpeg exited with code ' + code)));
      }
      try {
        fs.renameSync(tmp, output);
        if (onProgress) onProgress(1);
        resolve(output);
      } catch (e) { cleanup(); reject(e); }
    });
  });

  function cleanup() { try { fs.unlinkSync(tmp); } catch (_) { /* nothing to remove */ } }

  return {
    promise,
    cancel() { cancelled = true; if (child) child.kill('SIGKILL'); },
  };
}

module.exports = {
  FORMATS, FORMAT_ORDER, SAMPLE_RATES, INPUT_EXTS,
  sourceFormatKey, isSupportedInput, formatKeyForExt, presetFor, canonicalOutput,
  parseProbe, probe, buildArgs, convert, ffmpegPath,
};
