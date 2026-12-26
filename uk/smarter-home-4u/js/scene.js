import * as THREE from 'three';
import { RoomEnvironment } from './RoomEnvironment.js';
import { RoundedBoxGeometry } from './RoundedBoxGeometry.js';

const stage = document.getElementById('stage');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

let renderer = null;
try {
  const c = document.createElement('canvas');
  c.setAttribute('aria-hidden', 'true');
  renderer = new THREE.WebGLRenderer({ canvas: c, antialias: true, powerPreference: 'high-performance' });
  if (!renderer.getContext()) renderer = null;
} catch (e) { renderer = null; }

if (!renderer) stage.classList.add('nogl');
else { try { build(); } catch (e) { console.warn(e); stage.classList.add('nogl'); } }

/* ---------- helpers ---------- */
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function cv(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

function marbleTextures() {
  const S = 1024, R = rng(7);
  const c = cv(S), g = c.getContext('2d');
  g.fillStyle = '#e6e4de'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 70; i++) {
    const x = R() * S, y = R() * S, r = 60 + R() * 260;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    const warm = R() > .5;
    gr.addColorStop(0, warm ? 'rgba(255,253,248,.35)' : 'rgba(205,203,198,.22)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
  }
  const vein = (w, a, col, blur, len) => {
    g.save(); g.filter = `blur(${blur}px)`; g.strokeStyle = col; g.globalAlpha = a; g.lineWidth = w; g.lineCap = 'round';
    let x = R() * S * 1.2 - S * .1, y = R() * S * .3 - S * .2, ang = .7 + R() * .5;
    g.beginPath(); g.moveTo(x, y);
    for (let i = 0; i < len; i++) {
      ang += (R() - .5) * .45; x += Math.cos(ang) * 12; y += Math.sin(ang) * 12;
      g.lineTo(x, y);
      if (R() < .03) { g.lineWidth = w * (.4 + R() * .9); g.stroke(); g.beginPath(); g.moveTo(x, y); }
    }
    g.stroke(); g.restore();
  };
  for (let i = 0; i < 8; i++) vein(10 + R() * 14, .22, '#8f8c85', 8, 150);
  for (let i = 0; i < 12; i++) vein(2.4 + R() * 2.4, .7, '#77736b', 1, 130);
  for (let i = 0; i < 6; i++) vein(1.6, .6, '#a68a5c', .6, 120);
  for (let i = 0; i < 24; i++) vein(.7, .35, '#9b9993', .3, 30);
  // slab joints: 2x2 slabs per texture
  g.globalAlpha = 1; g.fillStyle = 'rgba(120,118,112,.55)';
  g.fillRect(0, 0, S, 2); g.fillRect(0, S / 2 - 1, S, 2); g.fillRect(0, 0, 2, S); g.fillRect(S / 2 - 1, 0, 2, S);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

function zelligeTextures() {
  const S = 1024, N = 8, T = S / N, G = 3, R = rng(21);
  const c = cv(S), g = c.getContext('2d');
  const b = cv(S), bg = b.getContext('2d');
  g.fillStyle = '#6f7d74'; g.fillRect(0, 0, S, S);
  bg.fillStyle = '#000'; bg.fillRect(0, 0, S, S);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = i * T + G / 2, y = j * T + G / 2, w = T - G, h = T - G;
    const hue = 152 + R() * 14, sat = 26 + R() * 16, lig = 10 + R() * 11;
    g.fillStyle = `hsl(${hue} ${sat}% ${lig}%)`; g.fillRect(x, y, w, h);
    // glaze pooling: darker edges, lighter centre
    const cx = x + w * (.3 + R() * .4), cy = y + h * (.3 + R() * .4);
    let gr = g.createRadialGradient(cx, cy, 2, cx, cy, w * .85);
    gr.addColorStop(0, `hsla(${hue} ${sat + 8}% ${lig + 12}% / .4)`); gr.addColorStop(1, 'hsla(160 40% 8% / .55)');
    g.fillStyle = gr; g.fillRect(x, y, w, h);
    for (let k = 0; k < 40; k++) { g.fillStyle = `rgba(${R() > .5 ? '255,255,240' : '0,20,12'},${R() * .12})`; const r = R() * 6; g.beginPath(); g.arc(x + R() * w, y + R() * h, r, 0, 7); g.fill(); }
    g.strokeStyle = 'rgba(5,20,14,.45)'; g.lineWidth = 2; g.strokeRect(x + 1, y + 1, w - 2, h - 2);
    // bump: pillowed, uneven
    gr = bg.createRadialGradient(cx, cy, 4, x + w / 2, y + h / 2, w * .75);
    gr.addColorStop(0, `rgb(${200 + R() * 55|0},${200 + R() * 55|0},${200 + R() * 55|0})`); gr.addColorStop(1, 'rgb(70,70,70)');
    bg.fillStyle = gr;
    bg.beginPath();
    const jit = () => (R() - .5) * 4;
    bg.moveTo(x + 6 + jit(), y + jit()); bg.lineTo(x + w - 6 + jit(), y + jit()); bg.quadraticCurveTo(x + w, y, x + w + jit(), y + 6);
    bg.lineTo(x + w + jit(), y + h - 6); bg.quadraticCurveTo(x + w, y + h, x + w - 6, y + h + jit()); bg.lineTo(x + 6, y + h + jit());
    bg.quadraticCurveTo(x, y + h, x + jit(), y + h - 6); bg.lineTo(x + jit(), y + 6); bg.closePath(); bg.fill();
    for (let k = 0; k < 6; k++) { bg.fillStyle = `rgba(${R() > .5 ? '255,255,255' : '0,0,0'},.12)`; bg.beginPath(); bg.arc(x + R() * w, y + R() * h, 6 + R() * 18, 0, 7); bg.fill(); }
  }
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  const bump = new THREE.CanvasTexture(b);
  for (const t of [map, bump]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; }
  return { map, bump };
}

function plasterTexture() {
  const S = 512, R = rng(3), c = cv(S), g = c.getContext('2d');
  g.fillStyle = '#2a463d'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 260; i++) { const x = R() * S, y = R() * S, r = 20 + R() * 90; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${R() > .5 ? '70,105,92' : '18,36,30'},.14)`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, S, S); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

function woodTexture() {
  const W = 512, H = 128, R = rng(9), c = cv(W, H), g = c.getContext('2d');
  g.fillStyle = '#5b3a25'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 90; i++) { g.strokeStyle = `rgba(${R() > .5 ? '30,16,8' : '140,96,62'},${.08 + R() * .18})`; g.lineWidth = .5 + R() * 2; g.beginPath(); const y = R() * H; g.moveTo(0, y); for (let x = 0; x <= W; x += 32) g.lineTo(x, y + Math.sin(x * .01 + i) * 4 + (R() - .5) * 2); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function archShape(w, h, inset = 0) {
  const s = new THREE.Shape(), r = w / 2 - inset, hw = w / 2 - inset;
  s.moveTo(-hw, inset); s.lineTo(hw, inset); s.lineTo(hw, h - w / 2);
  s.absarc(0, h - w / 2, r, 0, Math.PI, false); s.lineTo(-hw, inset);
  return s;
}

/* ---------- scene ---------- */
function build() {
  const canvas = renderer.domElement;
  stage.prepend(canvas);
  stage.classList.add('gl');
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0f1e19);
  scene.fog = new THREE.Fog(0x0f1e19, 12, 26);
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(renderer), 0.03).texture;
  scene.environmentIntensity = 0.4;

  const cam = new THREE.PerspectiveCamera(34, 1, 0.1, 60);

  /* materials */
  const brass = new THREE.MeshStandardMaterial({ color: 0xd2a85c, metalness: 1, roughness: .17 });
  const brassBrushed = new THREE.MeshStandardMaterial({ color: 0xc49a55, metalness: 1, roughness: .32 });
  const porcelain = new THREE.MeshPhysicalMaterial({ color: 0xf4f2ee, roughness: .14, clearcoat: 1, clearcoatRoughness: .05 });
  const porcelainIn = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .1, clearcoat: 1, clearcoatRoughness: .04, side: THREE.DoubleSide });

  const add = (geo, mat, x = 0, y = 0, z = 0, parent = scene, cast = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; parent.add(m); return m; };

  /* floor */
  const marble = marbleTextures();
  marble.repeat.set(2.4, 2.4);
  const floor = add(new THREE.PlaneGeometry(40, 24), new THREE.MeshStandardMaterial({ map: marble, roughness: .14 }), 0.5, 0, 2, scene, false);
  floor.rotation.x = -Math.PI / 2;

  /* walls */
  const z = zelligeTextures();
  const WALL_Z = -2.5;
  const wallW = 17.3, wallH = 7.5, wallX = -3.35;
  z.map.repeat.set(wallW / 1.75, wallH / 1.75); z.bump.repeat.copy(z.map.repeat);
  const tileMat = new THREE.MeshStandardMaterial({ map: z.map, bumpMap: z.bump, bumpScale: 2.2, roughness: .16 });
  add(new THREE.PlaneGeometry(wallW, wallH), tileMat, wallX, wallH / 2, WALL_Z, scene, false);
  // brass skirting strip and marble ledge
  add(new THREE.BoxGeometry(wallW, .06, .04), brassBrushed, wallX, .03, WALL_Z + .02);
  // right return wall: limewash green plaster
  const pl = plasterTexture(); pl.repeat.set(2, 2);
  const side = add(new THREE.PlaneGeometry(8, wallH), new THREE.MeshStandardMaterial({ map: pl, roughness: .92 }), 5.3, wallH / 2, 1.5, scene, false);
  side.rotation.y = -Math.PI / 2;

  /* arched mirror */
  const mW = 2.3, mH = 3.4, mX = 1.5, mY = 1.55;
  const mc = cv(512, 768), mg = mc.getContext('2d'), MR = rng(5);
  let mgr = mg.createLinearGradient(0, 0, 0, 768); mgr.addColorStop(0, '#4f605a'); mgr.addColorStop(.55, '#2e3f39'); mgr.addColorStop(1, '#1d2b26');
  mg.fillStyle = mgr; mg.fillRect(0, 0, 512, 768);
  mgr = mg.createLinearGradient(0, 0, 512, 768); mgr.addColorStop(.25, 'rgba(255,240,215,0)'); mgr.addColorStop(.42, 'rgba(255,240,215,.16)'); mgr.addColorStop(.5, 'rgba(255,240,215,.03)'); mgr.addColorStop(.6, 'rgba(255,240,215,.1)'); mgr.addColorStop(.72, 'rgba(255,240,215,0)');
  mg.fillStyle = mgr; mg.fillRect(0, 0, 512, 768);
  for (let i = 0; i < 90; i++) { const ex = MR() < .5 ? MR() * 60 : 512 - MR() * 60, ey = MR() * 768, r = 4 + MR() * 22; const fg = mg.createRadialGradient(ex, ey, 0, ex, ey, r); fg.addColorStop(0, 'rgba(120,110,80,.22)'); fg.addColorStop(1, 'rgba(0,0,0,0)'); mg.fillStyle = fg; mg.fillRect(ex - r, ey - r, r * 2, r * 2); }
  const mtex = new THREE.CanvasTexture(mc); mtex.colorSpace = THREE.SRGBColorSpace; mtex.repeat.set(1 / mW, 1 / mH); mtex.offset.set(.5, 0);
  const mirrorMat = new THREE.MeshPhysicalMaterial({ map: mtex, metalness: .35, roughness: .1, clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: .7 });
  const mirror = add(new THREE.ShapeGeometry(archShape(mW, mH), 48), mirrorMat, mX, mY, WALL_Z + .05, scene, false);
  const frameShape = archShape(mW + .18, mH + .09);
  const hole = archShape(mW - .02, mH - .01); 
  const holePath = new THREE.Path(hole.getPoints(48).map(p => new THREE.Vector2(p.x, p.y + .045)).reverse());
  frameShape.holes.push(holePath);
  const mirrorFrame = add(new THREE.ExtrudeGeometry(frameShape, { depth: .07, bevelEnabled: true, bevelThickness: .02, bevelSize: .015, bevelSegments: 3, curveSegments: 48 }), brass, mX, mY - .045, WALL_Z + .02);
  mirrorFrame.castShadow = false;

  /* wall sconces */
  const glowMat = new THREE.MeshPhysicalMaterial({ color: 0xfff4e2, emissive: 0xffc98a, emissiveIntensity: 1.6, roughness: .4, transmission: 0 });
  const sconces = [];
  for (const sx of [mX - 1.75, mX + 1.75]) {
    const grp = new THREE.Group(); grp.position.set(sx, 3.35, WALL_Z); scene.add(grp);
    const plate = add(new THREE.CylinderGeometry(.11, .11, .03, 40), brass, 0, 0, .015, grp); plate.rotation.x = Math.PI / 2;
    const arm = add(new THREE.CylinderGeometry(.018, .018, .32, 16), brass, 0, 0, .17, grp); arm.rotation.x = Math.PI / 2;
    add(new THREE.CylinderGeometry(.05, .07, .06, 24), brass, 0, .04, .32, grp);
    add(new THREE.SphereGeometry(.16, 40, 24), glowMat, 0, .2, .32, grp, false);
    const pt = new THREE.PointLight(0xffb871, 0, 7, 2); pt.position.set(0, .22, .45); grp.add(pt);
    sconces.push(pt);
  }

  /* freestanding bath (lathe) */
  const bath = new THREE.Group(); bath.position.set(1.5, 0, -1.25); bath.scale.set(1.62, 1, .8); scene.add(bath);
  const V = (x, y) => new THREE.Vector2(x, y);
  const outer = [V(0, .02), V(.6, .02), V(.66, .035), V(.7, .08), V(.77, .2), V(.86, .42), V(.93, .65), V(.975, .86), V(.995, .98), V(1.0, 1.03), V(.995, 1.06), V(.975, 1.075)];
  const inner = [V(.975, 1.075), V(.945, 1.07), V(.925, 1.04), V(.915, .95), V(.895, .78), V(.85, .58), V(.77, .4), V(.62, .3), V(.4, .27), V(0, .265)];
  add(new THREE.LatheGeometry(outer, 128), porcelain, 0, 0, 0, bath);
  add(new THREE.LatheGeometry(inner, 128), porcelainIn, 0, 0, 0, bath);
  // water surface
  const water = add(new THREE.CircleGeometry(.88, 96), new THREE.MeshPhysicalMaterial({ color: 0xcfe4de, roughness: .03, metalness: 0, transparent: true, opacity: .42, clearcoat: 1, envMapIntensity: 1.5 }), 0, .82, 0, bath, false);
  water.rotation.x = -Math.PI / 2;
  // brass plinth line under the bath
  const ring = add(new THREE.TorusGeometry(.62, .012, 10, 96), brass, 0, .025, 0, bath, false); ring.rotation.x = Math.PI / 2;
  // contact shadow
  const sh = cv(256), sg = sh.getContext('2d'); const sgr = sg.createRadialGradient(128, 128, 10, 128, 128, 128); sgr.addColorStop(0, 'rgba(0,0,0,.55)'); sgr.addColorStop(1, 'rgba(0,0,0,0)'); sg.fillStyle = sgr; sg.fillRect(0, 0, 256, 256);
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.9), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sh), transparent: true, depthWrite: false }));
  blob.rotation.x = -Math.PI / 2; blob.position.set(1.5, .004, -1.25); scene.add(blob);

  /* floor-standing brass bath filler */
  const tapX = 1.5 - 1.62 - .32, tapZ = -1.25;
  const tap = new THREE.Group(); tap.position.set(tapX, 0, tapZ); scene.add(tap);
  add(new THREE.CylinderGeometry(.1, .12, .035, 48), brass, 0, .018, 0, tap);
  add(new THREE.CylinderGeometry(.034, .034, 1.0, 32), brass, 0, .52, 0, tap);
  // mixer body
  add(new THREE.CylinderGeometry(.06, .06, .16, 40), brass, 0, 1.0, 0, tap);
  for (const s of [-1, 1]) {
    const stem = add(new THREE.CylinderGeometry(.022, .022, .14, 20), brass, 0, 1.0, s * .13, tap); stem.rotation.x = Math.PI / 2;
    const hub = add(new THREE.SphereGeometry(.035, 24, 16), brass, 0, 1.0, s * .2, tap);
    for (let k = 0; k < 2; k++) {
      const spoke = add(new THREE.CylinderGeometry(.011, .011, .17, 12), brass, 0, 1.0, s * .2, tap);
      spoke.rotation.z = k * Math.PI / 2 + Math.PI / 4;
    }
    add(new THREE.SphereGeometry(.018, 16, 12), brass, 0, 1.0 + .085, s * .2, tap);
  }
  // gooseneck spout
  const neck = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 1.06, 0), new THREE.Vector3(0, 1.3, 0), new THREE.Vector3(.04, 1.48, 0),
    new THREE.Vector3(.2, 1.58, 0), new THREE.Vector3(.4, 1.55, 0), new THREE.Vector3(.54, 1.44, 0), new THREE.Vector3(.6, 1.32, 0)
  ], false, 'catmullrom', .4);
  add(new THREE.TubeGeometry(neck, 120, .03, 24, false), brass, 0, 0, 0, tap);
  add(new THREE.CylinderGeometry(.04, .034, .07, 32), brass, .6, 1.28, 0, tap);
  // hand shower on cradle
  const cradle = add(new THREE.TorusGeometry(.04, .012, 12, 32), brass, -.09, .86, 0, tap); cradle.rotation.x = Math.PI / 2;
  add(new THREE.BoxGeometry(.08, .02, .02), brass, -.05, .86, 0, tap);
  add(new THREE.CylinderGeometry(.026, .02, .32, 24), brass, -.09, .78, 0, tap);
  add(new THREE.CylinderGeometry(.05, .03, .06, 32), brass, -.09, .97, 0, tap);
  const hose = new THREE.CatmullRomCurve3([new THREE.Vector3(-.09, .62, 0), new THREE.Vector3(-.12, .4, .02), new THREE.Vector3(-.06, .26, .03), new THREE.Vector3(-.01, .22, .02), new THREE.Vector3(0, .3, 0)]);
  add(new THREE.TubeGeometry(hose, 60, .012, 10, false), brassBrushed, 0, 0, 0, tap);

  /* walnut stool with towels */
  const wood = new THREE.MeshStandardMaterial({ map: woodTexture(), roughness: .45, metalness: 0 });
  const stool = new THREE.Group(); stool.position.set(3.95, 0, -.4); scene.add(stool);
  add(new THREE.CylinderGeometry(.36, .36, .07, 64), wood, 0, .68, 0, stool);
  for (let k = 0; k < 3; k++) {
    const a = k * Math.PI * 2 / 3, leg = add(new THREE.CylinderGeometry(.025, .02, .68, 16), wood, Math.cos(a) * .24, .34, Math.sin(a) * .24, stool);
    leg.rotation.z = Math.cos(a) * .12; leg.rotation.x = -Math.sin(a) * .12;
  }
  add(new THREE.TorusGeometry(.22, .012, 8, 48), brassBrushed, 0, .26, 0, stool).rotation.x = Math.PI / 2;
  const towel1 = new THREE.MeshStandardMaterial({ color: 0xe8e3d8, roughness: .95 });
  const towel2 = new THREE.MeshStandardMaterial({ color: 0x8fa596, roughness: .95 });
  add(new RoundedBoxGeometry(.5, .085, .32, 4, .04), towel2, 0, .755, 0, stool).rotation.y = .2;
  add(new RoundedBoxGeometry(.46, .08, .3, 4, .04), towel1, 0, .835, 0, stool).rotation.y = .12;
  // glass candle with a flame glow
  add(new THREE.CylinderGeometry(.06, .06, .12, 32), new THREE.MeshPhysicalMaterial({ color: 0x29483e, roughness: .1, transmission: .0, metalness: .2, clearcoat: 1 }), .14, .935, .12, stool);
  add(new THREE.SphereGeometry(.018, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffd9a0 }), .14, 1.01, .12, stool, false);

  /* vase with eucalyptus stems */
  const vase = new THREE.Group(); vase.position.set(4.55, 0, -2.0); scene.add(vase);
  const vp = [V(0, 0), V(.16, 0), V(.2, .1), V(.23, .32), V(.2, .55), V(.12, .7), V(.1, .78), V(.12, .82), V(.1, .83)];
  add(new THREE.LatheGeometry(vp, 64), new THREE.MeshPhysicalMaterial({ color: 0xd7cfc0, roughness: .55, clearcoat: .3 }), 0, 0, 0, vase);
  const R = rng(44), leafGeo = new THREE.SphereGeometry(.05, 12, 8);
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x7f9a8a, roughness: .7 });
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x5b5242, roughness: .8 });
  const leaves = new THREE.InstancedMesh(leafGeo, leafMat, 160); leaves.castShadow = true; vase.add(leaves);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), p = new THREE.Vector3();
  let li = 0;
  for (let s = 0; s < 6; s++) {
    const a = s / 6 * Math.PI * 2 + R() * .5, lean = .25 + R() * .35, hgt = 1.4 + R() * .7;
    const pts = [new THREE.Vector3(0, .5, 0), new THREE.Vector3(Math.cos(a) * lean * .3, .9, Math.sin(a) * lean * .3), new THREE.Vector3(Math.cos(a) * lean * .8, .5 + hgt * .7, Math.sin(a) * lean * .8), new THREE.Vector3(Math.cos(a) * lean * 1.25, .5 + hgt, Math.sin(a) * lean * 1.25)];
    const curve = new THREE.CatmullRomCurve3(pts);
    add(new THREE.TubeGeometry(curve, 40, .008, 6, false), stemMat, 0, 0, 0, vase);
    for (let k = 0; k < 26 && li < 160; k++, li++) {
      const t = .3 + k / 26 * .7; curve.getPoint(t, p);
      const side = k % 2 ? 1 : -1;
      p.x += Math.cos(a + side * 1.4) * .05; p.z += Math.sin(a + side * 1.4) * .05;
      const sz = 1 - t * .45;
      e.set(R() * .6, a + side * 1.2 + R() * .4, (R() - .5) * .8); q.setFromEuler(e);
      sc.set(sz * 1.0, sz * .12, sz * .8);
      m4.compose(p, q, sc); leaves.setMatrixAt(li, m4);
    }
  }
  leaves.count = li;

  /* lighting */
  scene.add(new THREE.HemisphereLight(0xf3e3c8, 0x1a2e27, .32));
  const key = new THREE.SpotLight(0xfff0dc, 0, 30, .68, .9, 1.3);
  key.position.set(-2.5, 8.5, 5.5); key.target.position.set(1.5, .6, -1.2); scene.add(key.target);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.0004; key.shadow.normalBias = .02; key.shadow.radius = 4; key.shadow.blurSamples = 8;
  key.shadow.camera.near = 3; key.shadow.camera.far = 20;
  scene.add(key);
  const KEY = 280, SCONCE = 6;

  /* camera framing */
  const target = new THREE.Vector3(1.25, 1.85, -1.2);
  let W = 1, H = 1, portrait = false, dist = 9;
  function resize() {
    const r = stage.getBoundingClientRect(); W = Math.max(1, r.width); H = Math.max(1, r.height);
    renderer.setSize(W, H, false);
    const aspect = W / H; portrait = aspect < .9;
    cam.aspect = aspect;
    if (portrait) {
      // keep the bath and tap across the width
      const halfW = 2.75; dist = 10.4;
      cam.fov = THREE.MathUtils.clamp(2 * THREE.MathUtils.radToDeg(Math.atan(halfW / (dist * aspect))), 34, 64);
      cam.setViewOffset(W, H, 0, H * .17, W, H);
    } else {
      dist = aspect > 1.9 ? 10 : 10.8;
      cam.fov = aspect > 1.4 ? 34 : 42;
      cam.setViewOffset(W, H, -W * .19, H * .02, W, H);
    }
    cam.updateProjectionMatrix();
  }
  resize();
  addEventListener('resize', resize);

  /* drag to look around */
  let yaw = 0, pitch = 0, tYaw = 0, tPitch = 0, dragging = false, lx = 0, ly = 0;
  canvas.addEventListener('pointerdown', ev => { dragging = true; lx = ev.clientX; ly = ev.clientY; canvas.setPointerCapture?.(ev.pointerId); wake(); });
  canvas.addEventListener('pointermove', ev => {
    if (!dragging) return;
    tYaw = THREE.MathUtils.clamp(tYaw - (ev.clientX - lx) * .004, -.55, .55);
    tPitch = THREE.MathUtils.clamp(tPitch + (ev.clientY - ly) * .002, -.12, .16);
    lx = ev.clientX; ly = ev.clientY; wake();
  });
  const end = () => { dragging = false; };
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end); canvas.addEventListener('pointerleave', end);

  /* animation */
  const clock = new THREE.Clock();
  let shadowDone = false;
  let visible = true, running = false, t0 = performance.now(), idleUntil = 0;
  const ease = x => 1 - Math.pow(1 - x, 3);
  function place(t) {
    const intro = reduce ? 1 : ease(Math.min(1, t / 9));
    const sway = reduce ? 0 : Math.sin(t * .11) * .16;
    if (!dragging) { tYaw *= .992; tPitch *= .992; }
    yaw += (tYaw - yaw) * .08; pitch += (tPitch - pitch) * .08;
    const d = dist * (1.22 - .22 * intro);
    const az = -.32 + .26 * intro + sway + yaw;
    const el = .12 + .05 * (1 - intro) + pitch;
    cam.position.set(target.x + Math.sin(az) * Math.cos(el) * d, target.y + Math.sin(el) * d + .35, target.z + Math.cos(az) * Math.cos(el) * d);
    cam.lookAt(target);
    // lights come up on load
    const up = reduce ? 1 : Math.min(1, t / 2.6);
    const flick = reduce ? 1 : 1 + Math.sin(t * 7.3) * .01 + Math.sin(t * 3.1) * .015;
    key.intensity = KEY * up;
    sconces.forEach(s => s.intensity = SCONCE * up * flick);
    glowMat.emissiveIntensity = 1.6 * up;
  }
  let slow = 0, lastT = 0, pr = renderer.getPixelRatio();
  function frame(now) {
    if (!visible) { running = false; return; }
    const t = (performance.now() - t0) / 1000;
    if (key.intensity < KEY || !shadowDone) { renderer.shadowMap.needsUpdate = true; shadowDone = key.intensity >= KEY; }
    place(t);
    renderer.render(scene, cam);
    // drop resolution on slow devices
    if (lastT && now - lastT > 45) { if (++slow > 20 && pr > .75) { pr = Math.max(.75, pr - .5); renderer.setPixelRatio(pr); resize(); slow = 0; } } else slow = Math.max(0, slow - 1);
    lastT = now;
    if (reduce && performance.now() > idleUntil && !dragging && Math.abs(tYaw - yaw) < .001 && Math.abs(tPitch - pitch) < .001) { running = false; return; }
    requestAnimationFrame(frame);
  }
  function wake() { idleUntil = performance.now() + 1500; if (!running && visible) { running = true; requestAnimationFrame(frame); } }

  new IntersectionObserver(es => { visible = es[0].isIntersecting && document.visibilityState === 'visible'; if (visible) wake(); }, { threshold: 0 }).observe(stage);
  document.addEventListener('visibilitychange', () => { visible = document.visibilityState === 'visible'; if (visible) wake(); });

  place(reduce ? 99 : 0);
  renderer.shadowMap.needsUpdate = true;
  renderer.render(scene, cam);
  requestAnimationFrame(() => stage.classList.add('ready'));
  wake();
}
