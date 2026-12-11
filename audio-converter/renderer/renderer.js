'use strict';

const api = window.converter;
const $ = id => document.getElementById(id);
const drop = $('drop');
const line1 = $('line1');
const line2 = $('line2');
const bar = $('bar');
const fill = $('fill');
const cancelBtn = $('cancelBtn');
const revealBtn = $('revealBtn');
const spinner = $('spinner');
const sheet = $('sheet');
let lastOutput = null;
let config = null;
let current = null;   // { name, source } of the file the format buttons convert
let busy = false;

// ---------- Drag and drop -----------------------------------------------------
// Prevent the window from navigating to a file dropped anywhere outside the icon.
['dragover', 'drop'].forEach(ev => window.addEventListener(ev, e => e.preventDefault()));

let depth = 0;
drop.addEventListener('dragenter', e => { e.preventDefault(); depth++; drop.classList.add('over'); });
drop.addEventListener('dragleave', () => { if (--depth <= 0) { depth = 0; drop.classList.remove('over'); } });
drop.addEventListener('dragover', e => { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; });
drop.addEventListener('drop', e => {
  e.preventDefault();
  depth = 0;
  drop.classList.remove('over');
  if (e.dataTransfer.files.length) api.dropFiles(e.dataTransfer.files);
});
drop.addEventListener('click', () => api.chooseFiles());
drop.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); api.chooseFiles(); } });

// ---------- Job status ------------------------------------------------------------
const chipButtons = Array.from(document.querySelectorAll('#chips button'));

function chips(source, target) {
  chipButtons.forEach(b => {
    b.classList.toggle('source', b.dataset.k === source);
    b.classList.toggle('target', b.dataset.k === target);
  });
  updateChipState();
}

// Buttons work once a file has been read, except its own format, and not while converting.
function updateChipState() {
  chipButtons.forEach(b => {
    const k = b.dataset.k;
    b.disabled = !current || busy || k === current.source;
    b.title = !current ? 'Drop a file first'
      : k === current.source ? `“${current.name}” is already ${b.textContent}`
      : `Convert “${current.name}” to ${b.textContent}`;
  });
}

chipButtons.forEach(b => b.addEventListener('click', () => {
  if (!b.disabled) api.convertAs(b.dataset.k);
}));

api.onCurrent(cur => { current = cur; updateChipState(); });

function setStatus(a, b, { error = false, progress = null, cancel = false, reveal = false } = {}) {
  line1.textContent = a;
  line1.classList.toggle('error', error);
  line2.textContent = b || '';
  bar.hidden = progress === null;
  if (progress !== null) fill.style.width = (progress * 100).toFixed(1) + '%';
  spinner.hidden = !cancel;   // spins only while converting
  cancelBtn.hidden = !cancel;
  revealBtn.hidden = !reveal;
}

const idleText = ['Drop audio files on the icon', 'or click it to choose a file'];

api.onJob(job => {
  busy = job.state === 'converting' || job.state === 'probing' || job.state === 'choosing';
  drop.classList.toggle('busy', job.state === 'converting');
  switch (job.state) {
    case 'probing':
      chips(job.source, null);
      setStatus(job.name, 'Reading file…');
      break;
    case 'choosing':
      chips(job.source, null);
      setStatus(job.name, 'Choose a name, folder and format in the save dialog');
      break;
    case 'converting':
      chips(job.source, job.target);
      setStatus(job.name, `Converting to ${job.label} · ${Math.round(job.percent * 100)}%`,
        { progress: job.percent, cancel: true });
      break;
    case 'done':
      lastOutput = job.output;
      chips(job.source, job.target);
      setStatus(`Saved “${job.outName}”`, job.label, { progress: 1, reveal: true });
      break;
    case 'cancelled':
      chips(current ? current.source : null, null);
      setStatus('Conversion cancelled', job.name);
      break;
    case 'error':
      chips(job.source, job.target || null);
      setStatus(`Couldn’t convert “${job.name}”`, job.message, { error: true });
      break;
    default:
      chips(current ? current.source : null, null);
      if (current) setStatus(current.name, 'Click a format, or drop another file');
      else setStatus(...idleText);
  }
});

cancelBtn.addEventListener('click', () => api.cancel());
revealBtn.addEventListener('click', () => { if (lastOutput) api.reveal(lastOutput); });

// ---------- Settings sheet ---------------------------------------------------------
async function openSettings() {
  config = await api.getConfig();
  const rows = $('presetRows');
  rows.textContent = '';
  for (const f of config.formats) {
    const row = document.createElement('div');
    row.className = 'row';
    const label = document.createElement('label');
    label.textContent = f.label;
    label.htmlFor = 'p-' + f.key;
    const sel = document.createElement('select');
    sel.id = 'p-' + f.key;
    for (const p of f.presets) sel.add(new Option(p.label, p.id, false, config.settings.presets[f.key] === p.id));
    sel.addEventListener('change', () => api.setSettings({ presets: { [f.key]: sel.value } }));
    row.append(label, sel);
    rows.append(row);
  }
  const sr = $('sr');
  sr.textContent = '';
  for (const r of config.sampleRates) sr.add(new Option(r.label, r.id, false, config.settings.sampleRate === r.id));
  sr.onchange = () => api.setSettings({ sampleRate: sr.value });
  sheet.hidden = false;
  $('doneBtn').focus();
}
function closeSettings() { sheet.hidden = true; }

$('settingsBtn').addEventListener('click', openSettings);
$('doneBtn').addEventListener('click', closeSettings);
sheet.addEventListener('click', e => { if (e.target === sheet) closeSettings(); });
window.addEventListener('keydown', e => { if (e.key === 'Escape' && !sheet.hidden) closeSettings(); });

api.onMenu(what => {
  if (what === 'open') api.chooseFiles();
  if (what === 'settings') openSettings();
});
