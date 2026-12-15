// A 3D guitar neck (three.js) that draws the same notes, chord shapes, barres and position outline as the flat fretboard.
// Framework-free: new Neck3D(container, callbacks), then update(data) whenever the board changes.
// Tilt (1st-string top view ↔ 6th-string player view), Body → Nut slope, preset views, wheel / pinch zoom, right-drag pan;
// the camera frames the selected position (or the whole neck).
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

export interface Note3D {
  i: number; f: number; r: number; op: number; text: string; textColor: string; fontSize: number;
  fill: string; stroke?: string; strokeWidth?: number; dash?: string;
  now?: boolean; hot?: boolean; pentRoot?: boolean; char?: boolean;
}
export interface Neck3DData {
  /** open-string count (6 or 7) and frets shown */
  strings: number; frets: number;
  notes: Note3D[];
  barres: { f: number; i1: number; i2: number }[];
  /** the position window to outline (and frame), frets lo..hi */
  outline: { lo: number; hi: number } | null;
  fretButtons: { f: number; on: boolean; inWin: boolean; title: string }[];
  ivRings: { i: number; f: number; color: string }[];
}
export interface Neck3DCallbacks {
  onNoteClick?: (i: number, f: number) => void;
  onFretClick?: (f: number) => void;
  /** wheel / pinch on the neck: the new zoom percent (100–300) */
  onZoom?: (pct: number) => void;
}

const STRING_NAMES = ['E', 'B', 'G', 'D', 'A', 'E', 'B'];
const SCALE = 27.2;                 // 25.5" scale, in scene units
const SP = 0.56;                    // string spacing at the nut
const FLARE = 1.3;                  // string spacing grows toward the body
const K = SP / 38;                  // scene units per flat-board pixel (the flat board's strings are 38px apart)
const NOTE_Y = 0.27;
const PRESETS = { player: 58, mid: 45, top: 0 } as const;
const store = { get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* */ } } };
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

const CSS = `
.n3d{position:relative;width:100%}
.n3d-stage{position:relative;width:100%;border-radius:10px;overflow:hidden;background:radial-gradient(ellipse at 50% 35%,rgba(255,255,255,.05),transparent 70%)}
.n3d-stage canvas{display:block;width:100%;height:100%;touch-action:none;cursor:grab}
.n3d-bar{display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px;margin-top:8px;font:500 13px Barlow,system-ui,sans-serif;color:var(--mute,#8b949e)}
.n3d-seg{display:inline-flex;border:1px solid var(--line,#30363d);border-radius:8px;overflow:hidden}
.n3d-seg button,.n3d-btn{background:var(--panel2,#1c2128);color:var(--text,#e6edf3);border:0;padding:5px 10px;font:600 12.5px Barlow,system-ui,sans-serif;cursor:pointer}
.n3d-seg button+button{border-left:1px solid var(--line,#30363d)}
.n3d-seg button.on{background:var(--accent,#539bf5);color:#fff}
.n3d-btn{border:1px solid var(--line,#30363d);border-radius:8px}
.n3d-seg button:hover:not(.on),.n3d-btn:hover{filter:brightness(1.15)}
.n3d-ctl{display:inline-flex;align-items:center;gap:8px;white-space:nowrap}
.n3d-ctl input[type=range]{width:130px;accent-color:var(--accent,#539bf5)}
.n3d-ctl output{min-width:42px;font:600 12.5px ui-monospace,Menlo,monospace;color:var(--text,#e6edf3)}
.n3d-hint{margin-left:auto;font-size:12px;opacity:.8}
@media (max-width:700px){.n3d-hint{display:none}.n3d-ctl input[type=range]{width:96px}}
`;
function injectCss() {
  if (typeof document === 'undefined' || document.getElementById('n3d-css')) return;
  const s = document.createElement('style'); s.id = 'n3d-css'; s.textContent = CSS; document.head.appendChild(s);
}

// ---------- canvas textures ----------
function canvasTex(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const c = cv.getContext('2d')!; draw(c);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function rosewood() {
  return canvasTex(1024, 256, c => {
    c.fillStyle = '#3b2416'; c.fillRect(0, 0, 1024, 256);
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 680; i++) { const y = rnd() * 256, h = 0.6 + rnd() * 2.2; c.fillStyle = rnd() > 0.42 ? `rgba(18,10,5,${0.08 + rnd() * 0.16})` : `rgba(104,68,44,${0.05 + rnd() * 0.11})`; c.fillRect(0, y, 1024, h); }
    c.lineWidth = 1;
    for (let i = 0; i < 48; i++) { c.beginPath(); const y0 = rnd() * 256; c.strokeStyle = `rgba(15,8,4,${0.06 + rnd() * 0.09})`; c.moveTo(0, y0); for (let x = 0; x <= 1024; x += 64) c.lineTo(x, y0 + Math.sin(x * 0.011 + i * 0.75) * 3.2); c.stroke(); }
  });
}
function wound() {
  const t = canvasTex(256, 64, c => { c.fillStyle = '#b4bcc6'; c.fillRect(0, 0, 256, 64); for (let x = 0; x < 256; x += 4) { c.fillStyle = 'rgba(24,30,38,.58)'; c.fillRect(x, 0, 1.5, 64); c.fillStyle = 'rgba(255,255,255,.45)'; c.fillRect(x + 1.5, 0, 1.5, 64); } });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(140, 1); return t;
}
const FONT = (w: number, px: number) => `${w} ${px}px Barlow, "Barlow Condensed", system-ui, sans-serif`;

/** a note exactly as the flat board draws it, rings included: 52 flat-board px square, 4.92 canvas px per board px */
const NOTE_PX = 52, NOTE_C = 256, NS_ = NOTE_C / NOTE_PX;
function noteTexture(n: Note3D) {
  return canvasTex(NOTE_C, NOTE_C, c => {
    c.scale(NS_, NS_); const cx = NOTE_PX / 2, cy = NOTE_PX / 2;
    const circ = (r: number, fill?: string, stroke?: string, w = 0, dash?: number[]) => {
      c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); if (fill) { c.fillStyle = fill; c.fill(); }
      if (stroke) { c.setLineDash(dash || []); c.strokeStyle = stroke; c.lineWidth = w; c.stroke(); c.setLineDash([]); }
    };
    if (n.now) circ(n.r + 6, 'rgba(227,179,65,.3)', '#e3b341', 3);
    if (n.hot) circ(n.r + 2.5, 'rgba(255,255,255,.25)', '#fff', 2.5);
    c.save(); c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = 3; c.shadowOffsetY = 1.2; circ(n.r, n.fill); c.restore();
    if (n.stroke) circ(n.r, undefined, n.stroke, n.strokeWidth || 2, n.dash ? n.dash.split(/\s+/).map(Number) : undefined);
    if (n.pentRoot) circ(n.r + 5, undefined, '#e5534b', 3);
    if (n.char) circ(n.r + 4, undefined, '#e8e6e1', 1.8, [2, 2]);
    if (n.text) { c.fillStyle = n.textColor; c.font = FONT(800, n.fontSize); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(n.text, cx, cy + 0.6); }
  });
}
function ringTexture(color: string) {
  return canvasTex(NOTE_C, NOTE_C, c => { c.scale(NS_, NS_); c.beginPath(); c.arc(26, 26, 22, 0, Math.PI * 2); c.setLineDash([6, 3]); c.strokeStyle = color; c.lineWidth = 3; c.stroke(); });
}
function textTexture(text: string, color: string, px = 76, weight = 600) {
  return canvasTex(128, 128, c => { c.fillStyle = color; c.font = FONT(weight, px); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, 64, 68); });
}
function fretButtonTexture(label: string, on: boolean, inWin: boolean, w: number) {
  const W = Math.round(64 * w), H = 64;
  return canvasTex(W, H, c => {
    const r = 12; c.beginPath(); c.roundRect(3, 3, W - 6, H - 6, r);
    c.fillStyle = on ? '#539bf5' : inWin ? 'rgba(83,155,245,.45)' : 'rgba(83,155,245,.22)'; c.fill();
    c.lineWidth = 3; c.strokeStyle = '#539bf5'; c.stroke();
    c.fillStyle = on || inWin ? '#111' : '#9fb7d8'; c.font = FONT(on ? 800 : 600, 30); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(label, W / 2, H / 2 + 2);
  });
}
function barreTexture(lenPx: number) {
  const W = 38, H = lenPx, s = 4;
  return canvasTex(W * s, Math.round(H * s), c => {
    c.scale(s, s); c.beginPath(); c.roundRect(1, 1, W - 2, H - 2, 18);
    c.fillStyle = 'rgba(255,255,255,.16)'; c.fill(); c.setLineDash([5, 3]); c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 2; c.stroke();
  });
}

interface Geo { N: number; F: number; nutX: number; endX: number; frX: number[]; nutW: number; heelW: number; L: number }

export class Neck3D {
  readonly el: HTMLDivElement;
  private stage: HTMLDivElement;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(36, 2, 0.1, 200);
  private controls: OrbitControls;
  private guitar = new THREE.Group();
  private neckGroup = new THREE.Group();
  private dyn = new THREE.Group();
  private geo: Geo | null = null;
  private data: Neck3DData | null = null;
  private hits: THREE.Object3D[] = [];
  private texCache = new Map<string, THREE.Texture>();
  private matCache = new Map<string, THREE.MeshBasicMaterial>();
  private notePlane = new THREE.PlaneGeometry(NOTE_PX * K, NOTE_PX * K);
  private dirty = true;
  private anim: { phi: number; dist: number; target: THREE.Vector3 } | null = null;
  private slopeAnim: number | null = null;
  private frameKey = '';
  private zoomPct = 100;
  private tilt = 58;
  private slope = 0;
  private raf = 0;
  private ro: ResizeObserver | null = null;
  private mo: MutationObserver | null = null;
  private ui: { tilt: HTMLInputElement; tiltOut: HTMLOutputElement; slope: HTMLInputElement; slopeOut: HTMLOutputElement; seg: HTMLDivElement };
  private woundTex = wound();
  private disposed = false;

  constructor(container: HTMLElement, private cb: Neck3DCallbacks = {}) {
    injectCss();
    const t = +(store.get('gsm-3d-tilt') ?? NaN); if (t >= 0 && t <= 90) this.tilt = t;
    const s = +(store.get('gsm-3d-slope') ?? NaN); if (s >= 0 && s <= 12) this.slope = s;
    this.el = document.createElement('div'); this.el.className = 'n3d';
    this.stage = document.createElement('div'); this.stage.className = 'n3d-stage'; this.el.appendChild(this.stage);
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.15;
    this.stage.appendChild(this.renderer.domElement);
    this.ui = this.buildBar();
    container.appendChild(this.el);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    Object.assign(this.controls, { enableDamping: true, dampingFactor: 0.08, enablePan: true, screenSpacePanning: true, enableZoom: false,
      minAzimuthAngle: 0, maxAzimuthAngle: 0, minPolarAngle: 0, maxPolarAngle: Math.PI / 2 });
    this.controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.PAN, RIGHT: THREE.MOUSE.PAN };
    this.controls.addEventListener('start', () => { this.anim = null; });
    this.controls.addEventListener('change', () => { this.dirty = true; this.syncTiltUi(); });

    this.scene.add(new THREE.AmbientLight(0xdbeafe, 0.75));
    const key = new THREE.DirectionalLight(0xfff7ed, 1.9); key.position.set(2, 16, 11); key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { near: 2, far: 45, left: -16, right: 16, top: 16, bottom: -16 }); key.shadow.bias = -0.0004;
    this.scene.add(key);
    const fill = new THREE.DirectionalLight(0x93c5fd, 0.85); fill.position.set(-4, 5, 15); this.scene.add(fill);
    const rim = new THREE.DirectionalLight(0xfde68a, 1.1); rim.position.set(3, 10, -14); this.scene.add(rim);
    this.guitar.add(this.neckGroup, this.dyn); this.scene.add(this.guitar);
    this.guitar.rotation.z = -THREE.MathUtils.degToRad(this.slope);

    this.bindPointer();
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(this.stage);
    // light / dark theme: the string letters take the page's text colour
    this.mo = new MutationObserver(() => { this.geo = null; if (this.data) this.update(this.data); });
    this.mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    this.resize();
    // fonts arrive after the first draw: redraw the labels with them
    (document as any).fonts?.ready?.then(() => { if (!this.disposed) { this.texCache.clear(); this.matCache.clear(); this.geo = null; if (this.data) this.update(this.data); } });
    const loop = () => {
      this.raf = requestAnimationFrame(loop);
      this.step();
      if (this.controls.update()) this.dirty = true;
      if (this.dirty) { this.dirty = false; this.renderer.render(this.scene, this.camera); }
    };
    loop();
  }

  // ---------- public ----------
  update(d: Neck3DData) {
    this.data = d;
    if (!this.geo || this.geo.N !== d.strings || this.geo.F !== d.frets) this.buildNeck(d.strings, d.frets);
    this.buildDynamic(d);
    const w = d.outline, k = w ? `${w.lo}-${w.hi}-${d.frets}-${d.strings}` : `all-${d.frets}-${d.strings}`;
    if (k !== this.frameKey) { const first = !this.frameKey; this.frameKey = k; this.frame(!first); }
    this.dirty = true;
  }
  /** 100–300: 100 frames the position (or the neck); higher is closer */
  setZoom(pct: number) { pct = clamp(pct, 100, 300); if (pct === this.zoomPct) return; this.zoomPct = pct; this.frame(true, true); }
  setTilt(deg: number, smooth = true) { this.tilt = clamp(deg, 0, 90); store.set('gsm-3d-tilt', String(this.tilt)); this.frame(smooth, true); this.syncUi(); }
  setSlope(deg: number, smooth = false) {
    this.slope = clamp(Math.round(deg * 2) / 2, 0, 12); store.set('gsm-3d-slope', String(this.slope));
    const z = -THREE.MathUtils.degToRad(this.slope);
    if (smooth) this.slopeAnim = z; else { this.slopeAnim = null; this.guitar.rotation.z = z; this.dirty = true; }
    this.syncUi();
  }
  resetView() { this.setSlope(0, true); this.tilt = PRESETS.player; store.set('gsm-3d-tilt', String(this.tilt)); this.frame(true); this.syncUi(); }
  dispose() {
    this.disposed = true; cancelAnimationFrame(this.raf); this.ro?.disconnect(); this.mo?.disconnect(); this.controls.dispose();
    this.texCache.forEach(t => t.dispose()); this.renderer.dispose(); this.el.remove();
  }

  // ---------- control bar ----------
  private buildBar() {
    const bar = document.createElement('div'); bar.className = 'n3d-bar';
    const seg = document.createElement('div'); seg.className = 'n3d-seg'; seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'Neck view');
    ([['player', 'Player view', 'Looking down the neck from the 6th string side, as you play'], ['mid', '45° tilt', ''], ['top', 'Top view', 'Straight down on the fretboard, 1st string at the top']] as const).forEach(([k, l, t]) => {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = l; b.dataset.p = k; if (t) b.title = t;
      b.onclick = () => this.setTilt(PRESETS[k]); seg.appendChild(b);
    });
    const range = (label: string, min: number, max: number, step: number, v: number, title: string) => {
      const w = document.createElement('label'); w.className = 'n3d-ctl'; w.title = title;
      const sp = document.createElement('span'); sp.textContent = label;
      const r = document.createElement('input'); r.type = 'range'; r.min = String(min); r.max = String(max); r.step = String(step); r.value = String(v); r.setAttribute('aria-label', label);
      const o = document.createElement('output'); w.append(sp, r, o); bar.appendChild(w); return { r, o };
    };
    bar.appendChild(seg);
    const tl = range('Tilt', 0, 90, 1, this.tilt, 'Tilt: 0° looks straight down on the 1st string, 90° from the 6th string side');
    tl.r.oninput = () => { this.anim = null; this.tilt = +tl.r.value; store.set('gsm-3d-tilt', tl.r.value); this.placeCamera(this.controls.target.clone(), this.dist(), this.tilt); this.syncUi(); };
    const sl = range('Body → Nut slope', 0, 12, 0.5, this.slope, 'Raise the body end of the neck (0° flat to +12°)');
    sl.r.oninput = () => this.setSlope(+sl.r.value);
    const reset = document.createElement('button'); reset.type = 'button'; reset.className = 'n3d-btn'; reset.textContent = 'Reset view';
    reset.title = 'Player view, flat neck, framed on the position'; reset.onclick = () => this.resetView(); bar.appendChild(reset);
    const hint = document.createElement('span'); hint.className = 'n3d-hint'; hint.textContent = 'Drag to tilt · right-drag to pan · scroll or pinch to zoom'; bar.appendChild(hint);
    this.el.appendChild(bar);
    const ui = { tilt: tl.r, tiltOut: tl.o, slope: sl.r, slopeOut: sl.o, seg };
    queueMicrotask(() => this.syncUi());
    return ui;
  }
  private syncUi() {
    if (!this.ui) return;
    this.ui.tilt.value = String(Math.round(this.tilt)); this.ui.tiltOut.textContent = Math.round(this.tilt) + '°';
    this.ui.slope.value = String(this.slope); this.ui.slopeOut.textContent = this.slope > 0 ? '+' + this.slope.toFixed(1) + '°' : '0.0°';
    this.ui.seg.querySelectorAll('button').forEach(b => b.classList.toggle('on', PRESETS[(b as HTMLButtonElement).dataset.p as keyof typeof PRESETS] === Math.round(this.tilt)));
  }
  private syncTiltUi() {
    const deg = Math.round(THREE.MathUtils.radToDeg(this.controls.getPolarAngle()));
    if (deg !== Math.round(this.tilt) && !this.anim) { this.tilt = deg; store.set('gsm-3d-tilt', String(deg)); this.syncUi(); }
  }

  // ---------- geometry ----------
  private fretX(f: number) { const g = this.geo!; return f <= 0 ? g.nutX : g.frX[f - 1]; }
  private noteX(f: number) { const g = this.geo!; return f === 0 ? g.nutX - 0.5 : (this.fretX(f - 1) + this.fretX(f)) / 2; }
  private stringZ(i: number, x: number) {
    const g = this.geo!, t = clamp((x - g.nutX) / (g.endX - g.nutX), 0, 1.15), c = i - (g.N - 1) / 2;
    return c * SP * (1 + (FLARE - 1) * t);
  }
  /** high up the neck the frets get close together: shrink the notes to fit between them */
  private noteScale(f: number) { return f === 0 ? 1 : clamp((this.fretX(f) - this.fretX(f - 1)) / 0.6, 0.72, 1); }
  private widthAt(x: number) { const g = this.geo!, t = clamp((x - g.nutX) / (g.endX - g.nutX), 0, 1); return g.nutW + (g.heelW - g.nutW) * t; }

  private buildNeck(N: number, F: number) {
    this.neckGroup.clear();
    const frRaw = Array.from({ length: F }, (_, k) => SCALE * (1 - Math.pow(2, -(k + 1) / 12)));
    const L = frRaw[F - 1] + 0.45, nutX = -L / 2 + 0.9, endX = nutX + L;
    const nutW = (N - 1) * SP + 0.62, heelW = (N - 1) * SP * FLARE + 0.72;
    this.geo = { N, F, nutX, endX, frX: frRaw.map(x => nutX + x), nutW, heelW, L };
    const g = this.neckGroup, std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(o);
    const shadowed = (m: THREE.Mesh, cast = true) => { m.castShadow = cast; m.receiveShadow = true; return m; };

    // rosewood board (tapered), maple neck under it, heel, headstock, bone nut
    const bs = new THREE.Shape(); bs.moveTo(nutX, -nutW / 2); bs.lineTo(endX, -heelW / 2); bs.lineTo(endX, heelW / 2); bs.lineTo(nutX, nutW / 2); bs.closePath();
    const bg = new THREE.ExtrudeGeometry(bs, { depth: 0.24, bevelEnabled: true, bevelSegments: 2, steps: 1, bevelSize: 0.02, bevelThickness: 0.02 }); bg.rotateX(Math.PI / 2);
    const rw = rosewood(); rw.wrapS = rw.wrapT = THREE.RepeatWrapping; rw.repeat.set(0.06, 0.25);
    const board = shadowed(new THREE.Mesh(bg, std({ map: rw, roughness: 0.5, metalness: 0.04 }))); board.position.y = -0.02; g.add(board);
    const maple = std({ color: 0xc99e67, roughness: 0.42, metalness: 0.04 });
    const sg = new THREE.CylinderGeometry(nutW * 0.43, heelW * 0.43, L - 0.1, 28, 1, false, 0, Math.PI); sg.rotateZ(Math.PI / 2); sg.rotateX(Math.PI);
    const shaft = shadowed(new THREE.Mesh(sg, maple)); shaft.scale.set(1, 0.52, 1.04); shaft.position.set(nutX + L / 2, -0.22, 0); g.add(shaft);
    const heel = shadowed(new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.7, heelW + 0.6), maple)); heel.position.set(endX + 0.7, -0.34, 0); g.add(heel);
    const hl = 2.6, hs = new THREE.Shape();
    hs.moveTo(nutX - hl, -(nutW / 2 + 0.35)); hs.lineTo(nutX, -nutW / 2); hs.lineTo(nutX, nutW / 2); hs.lineTo(nutX - hl, nutW / 2 + 0.35); hs.closePath();
    const hg = new THREE.ExtrudeGeometry(hs, { depth: 0.28, bevelEnabled: true, bevelSegments: 2, steps: 1, bevelSize: 0.03, bevelThickness: 0.03 }); hg.rotateX(Math.PI / 2);
    const head = shadowed(new THREE.Mesh(hg, std({ color: 0x1a1d24, roughness: 0.58, metalness: 0.08 }))); head.position.y = -0.04; g.add(head);
    const nut = shadowed(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.21, nutW + 0.02), std({ color: 0xede6d6, roughness: 0.36 }))); nut.position.set(nutX - 0.06, 0.075, 0); g.add(nut);

    // frets
    const fretMat = std({ color: 0xd8e0e8, roughness: 0.22, metalness: 0.9 });
    this.geo.frX.forEach(x => { const fg = new THREE.CylinderGeometry(0.032, 0.032, this.widthAt(x), 14); fg.rotateX(Math.PI / 2); const m = new THREE.Mesh(fg, fretMat); m.position.set(x, 0.02, 0); m.castShadow = true; g.add(m); });
    // pearloid inlays: 3 5 7 9 15 … and a double at 12
    const inlay = std({ color: 0xece9e2, roughness: 0.28, metalness: 0.06 }), ig = new THREE.CylinderGeometry(0.14, 0.14, 0.015, 24);
    [3, 5, 7, 9, 15, 17, 19, 21].filter(f => f <= F).forEach(f => { const m = new THREE.Mesh(ig, inlay); m.position.set(this.noteX(f), 0.004, 0); m.receiveShadow = true; g.add(m); });
    [12, 24].filter(f => f <= F).forEach(f => { const x = this.noteX(f), z = SP * 1.1; [-z, z].forEach(zz => { const m = new THREE.Mesh(ig, inlay); m.position.set(x, 0.004, zz); g.add(m); }); });

    // strings: 1st (high E) at −Z, nearest the far edge; wound from the 4th; a 7th low B
    const plain = std({ color: 0xe2e8f0, roughness: 0.18, metalness: 0.95 }), woundM = std({ map: this.woundTex, bumpMap: this.woundTex, bumpScale: 0.008, color: 0xcbd5e1, roughness: 0.34, metalness: 0.88 });
    const post = std({ color: 0x94a3b8, roughness: 0.25, metalness: 0.9 }), up = new THREE.Vector3(0, 1, 0);
    const labelColor = '#e8e6e1';   // light letters on the dark headstock, in either theme
    for (let i = 0; i < N; i++) {
      const rad = [0.012, 0.015, 0.019, 0.024, 0.03, 0.036, 0.042][i], w = i >= 3;
      const a = new THREE.Vector3(nutX - 0.05, 0.175, this.stringZ(i, nutX)), b = new THREE.Vector3(endX + 1.3, 0.225, this.stringZ(i, endX + 1.3));
      const span = b.clone().sub(a), m = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, span.length(), 14), w ? woundM : plain);
      m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(up, span.normalize()); m.castShadow = true; g.add(m);
      const px = nutX - 1.2, pz = this.stringZ(i, nutX) * 1.08, p = new THREE.Vector3(px, 0.05, pz), tail = a.clone().sub(p);
      const tm = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, tail.length(), 10), w ? woundM : plain);
      tm.position.copy(p).add(a).multiplyScalar(0.5); tm.quaternion.setFromUnitVectors(up, tail.normalize()); g.add(tm);
      const pm = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.08, 16), post); pm.position.set(px, 0.02, pz); g.add(pm);
      const lt = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), new THREE.MeshBasicMaterial({ map: textTexture(STRING_NAMES[i], labelColor, 78, 500), transparent: true, depthWrite: false }));
      lt.rotation.x = -Math.PI / 2; lt.position.set(nutX - 1.85, 0.03, pz); g.add(lt);
    }
  }

  private tex(key: string, make: () => THREE.Texture) { let t = this.texCache.get(key); if (!t) { t = make(); this.texCache.set(key, t); } return t; }
  private mat(key: string, tex: THREE.Texture, op: number) {
    const k = key + '@' + op.toFixed(2); let m = this.matCache.get(k);
    if (!m) { m = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: op, depthWrite: false, toneMapped: false }); this.matCache.set(k, m); }
    return m;
  }
  private flat(mesh: THREE.Mesh, x: number, y: number, z: number) { mesh.rotation.x = -Math.PI / 2; mesh.position.set(x, y, z); return mesh; }

  private buildDynamic(d: Neck3DData) {
    this.dyn.clear(); this.hits = [];
    const g = this.geo!, N = g.N;
    // the position outline
    if (d.outline) {
      const x1 = d.outline.lo === 0 ? g.nutX - 0.95 : this.fretX(d.outline.lo - 1), x2 = this.fretX(d.outline.hi);
      const zw = this.widthAt(x2) / 2 + 0.14, w = x2 - x1;
      const p = this.flat(new THREE.Mesh(new THREE.PlaneGeometry(w, zw * 2), new THREE.MeshBasicMaterial({ color: 0x539bf5, transparent: true, opacity: 0.2, depthWrite: false })), x1 + w / 2, 0.235, 0);
      this.dyn.add(p);
      const pts = [new THREE.Vector3(x1, 0.24, -zw), new THREE.Vector3(x2, 0.24, -zw), new THREE.Vector3(x2, 0.24, zw), new THREE.Vector3(x1, 0.24, zw)];
      this.dyn.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x539bf5 })));
    }
    // barres: one finger across 2+ strings
    d.barres.forEach(b => {
      const x = this.noteX(b.f), z1 = this.stringZ(b.i1, x) - 15 * K, z2 = this.stringZ(b.i2, x) + 15 * K, len = (z2 - z1) / K;
      const t = this.tex('barre' + Math.round(len), () => barreTexture(len));
      this.dyn.add(this.flat(new THREE.Mesh(new THREE.PlaneGeometry(38 * K, z2 - z1), this.mat('barre' + Math.round(len), t, 1)), x, NOTE_Y - 0.005, (z1 + z2) / 2));
    });
    // notes (low opacity first, so the bright ones draw on top)
    [...d.notes].sort((a, b) => a.op - b.op).forEach((n, k) => {
      if (n.i >= N) return;
      const key = ['n', n.fill, n.stroke, n.strokeWidth, n.dash, n.text, n.textColor, n.fontSize, n.r, +!!n.now, +!!n.hot, +!!n.pentRoot, +!!n.char].join('|');
      const x = this.noteX(n.f), z = this.stringZ(n.i, Math.max(g.nutX, x)), sc = this.noteScale(n.f);
      const m = this.flat(new THREE.Mesh(this.notePlane, this.mat(key, this.tex(key, () => noteTexture(n)), n.op)), x, NOTE_Y + k * 0.0004, z); m.scale.setScalar(sc);
      m.renderOrder = 2 + k * 0.001; this.dyn.add(m);
      const hit = new THREE.Mesh(new THREE.CircleGeometry((Math.max(n.r, 11) * K + 0.03) * sc, 16), new THREE.MeshBasicMaterial({ visible: false }));
      this.flat(hit, x, NOTE_Y, z); hit.userData = { note: [n.i, n.f] }; this.dyn.add(hit); this.hits.push(hit);
    });
    // the interval pair's dashed rings
    d.ivRings.forEach(r => {
      if (r.i >= N) return; const x = this.noteX(r.f), key = 'ring' + r.color;
      const m = this.flat(new THREE.Mesh(this.notePlane, this.mat(key, this.tex(key, () => ringTexture(r.color)), 1)), x, NOTE_Y + 0.06, this.stringZ(r.i, Math.max(g.nutX, x))); m.scale.setScalar(this.noteScale(r.f));
      m.renderOrder = 5; this.dyn.add(m);
    });
    // fret-number buttons along the near (low-string) edge
    d.fretButtons.forEach(b => {
      const x = this.noteX(b.f), w = b.f === 0 ? 0.75 : clamp(this.fretX(b.f) - this.fretX(b.f - 1) - 0.1, 0.3, 0.72), h = 0.3;
      const ratio = Math.max(1, w / h), key = `fb|${b.f}|${+b.on}|${+b.inWin}|${ratio.toFixed(2)}`;
      const z = this.widthAt(Math.max(g.nutX, x)) / 2 + 0.36;
      const m = this.flat(new THREE.Mesh(new THREE.PlaneGeometry(w, h), this.mat(key, this.tex(key, () => fretButtonTexture(b.f === 0 ? 'Open' : String(b.f), b.on, b.inWin, ratio)), 1)), x, 0.02, z);
      m.userData = { fret: b.f, title: b.title }; m.renderOrder = 1; this.dyn.add(m); this.hits.push(m);
    });
  }

  // ---------- camera ----------
  private dist() { return this.camera.position.distanceTo(this.controls.target); }
  private placeCamera(target: THREE.Vector3, dist: number, tiltDeg: number) {
    const phi = THREE.MathUtils.degToRad(clamp(tiltDeg, 0, 90)), s = Math.max(1e-4, Math.sin(phi));
    this.controls.target.copy(target);
    this.camera.position.set(target.x, target.y + dist * Math.cos(phi), target.z + dist * s);
    this.controls.update(); this.dirty = true;
  }
  /** frame the position window (or the whole neck), at the current tilt and zoom */
  private frame(smooth: boolean, keepTarget = false) {
    if (!this.geo) return;
    const g = this.geo, w = this.data?.outline;
    const x1 = w ? (w.lo === 0 ? g.nutX - 1.0 : this.fretX(w.lo - 1)) : g.nutX - 2.2, x2 = w ? this.fretX(w.hi) : g.endX + 0.4;
    const fov = THREE.MathUtils.degToRad(this.camera.fov), vt = Math.tan(fov / 2), ht = vt * this.camera.aspect;
    const zSpan = g.heelW + 0.9;
    // the near (low-string) edge sits closer to the camera, so it looks wider: more room when tilted toward the player
    const near = 1 + 0.22 * Math.sin(THREE.MathUtils.degToRad(this.tilt));
    const base = Math.max(((x2 - x1) * 0.52 * near) / Math.max(0.2, ht), (zSpan * 0.62) / Math.max(0.2, vt));
    const dist = clamp(base * 100 / this.zoomPct, 2.5, 60);
    const target = keepTarget && !w ? new THREE.Vector3(this.controls.target.x, 0, this.controls.target.z) : new THREE.Vector3((x1 + x2) / 2, 0, 0.22);
    if (keepTarget && w) target.set((x1 + x2) / 2, 0, 0.22);
    if (!smooth) { this.anim = null; this.placeCamera(target, dist, this.tilt); return; }
    this.anim = { phi: THREE.MathUtils.degToRad(this.tilt), dist, target };
  }
  private step() {
    if (this.slopeAnim !== null) {
      const d = this.slopeAnim - this.guitar.rotation.z;
      if (Math.abs(d) < 0.0008) { this.guitar.rotation.z = this.slopeAnim; this.slopeAnim = null; } else this.guitar.rotation.z += d * 0.12;
      this.dirty = true;
    }
    const a = this.anim; if (!a) return;
    const phi0 = this.controls.getPolarAngle(), d0 = this.dist(), k = 0.14;
    const phi = phi0 + (a.phi - phi0) * k, dist = d0 + (a.dist - d0) * k;
    const t = this.controls.target.clone().lerp(a.target, k);
    const done = Math.abs(phi - a.phi) < 0.002 && Math.abs(dist - a.dist) < 0.01 && t.distanceTo(a.target) < 0.01;
    this.placeCamera(done ? a.target : t, done ? a.dist : dist, THREE.MathUtils.radToDeg(done ? a.phi : phi));
    if (done) this.anim = null;
  }
  private resize() {
    const w = Math.max(1, this.stage.clientWidth), h = Math.round(clamp(w * 0.33, 260, 600));
    this.stage.style.height = h + 'px';
    this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    if (this.geo) this.frame(false);
    this.dirty = true;
  }

  // ---------- pointer ----------
  private bindPointer() {
    const el = this.renderer.domElement, ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
    const pick = (e: { clientX: number; clientY: number }) => {
      const r = el.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, this.camera); const h = ray.intersectObjects(this.hits, false); return h.length ? h[0].object.userData : null;
    };
    let down: { x: number; y: number; hit: any } | null = null;
    el.addEventListener('pointerdown', e => {
      if (e.button !== 0) return; const hit = pick(e);
      down = { x: e.clientX, y: e.clientY, hit }; if (hit) this.controls.enabled = false;
    });
    el.addEventListener('pointermove', e => {
      if (down && !down.hit) return;
      const h = pick(e); el.style.cursor = h ? 'pointer' : 'grab'; el.title = h?.title || '';
    });
    const up = (e: PointerEvent) => {
      if (!down) return; const d = down; down = null; this.controls.enabled = true;
      if (!d.hit || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8) return;
      if (d.hit.note) this.cb.onNoteClick?.(d.hit.note[0], d.hit.note[1]);
      else if (d.hit.fret !== undefined) this.cb.onFretClick?.(d.hit.fret);
    };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', () => { down = null; this.controls.enabled = true; });
    el.addEventListener('contextmenu', e => e.preventDefault());
    // wheel / trackpad pinch: zoom (ctrl+wheel is a pinch)
    el.addEventListener('wheel', e => {
      e.preventDefault();
      const next = clamp(Math.round(this.zoomPct * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0025))), 100, 300);
      if (next !== this.zoomPct) { if (this.cb.onZoom) this.cb.onZoom(next); else this.setZoom(next); }
    }, { passive: false });
    let g0: number | null = null;
    el.addEventListener('gesturestart', (e: any) => { e.preventDefault(); g0 = this.zoomPct; });
    el.addEventListener('gesturechange', (e: any) => { e.preventDefault(); if (g0 !== null) { const z = clamp(Math.round(g0 * e.scale), 100, 300); this.cb.onZoom ? this.cb.onZoom(z) : this.setZoom(z); } });
    el.addEventListener('gestureend', (e: any) => { e.preventDefault(); g0 = null; });
  }
}
