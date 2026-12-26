import * as THREE from 'three';
import { RoomEnvironment } from './RoomEnvironment.js';

const stage = document.getElementById('stage');
const replayBtn = document.getElementById('replay');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

let renderer = null;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  if (!renderer.getContext()) renderer = null;
} catch (e) { renderer = null; }

if (!renderer) {
  stage.classList.add('nogl');
  if (replayBtn) replayBtn.hidden = true;
} else {
  try { init(); } catch (e) {
    console.warn(e);
    stage.classList.remove('gl'); stage.classList.add('nogl');
    if (replayBtn) replayBtn.hidden = true;
  }
}

function init() {
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-hidden', 'true');
  stage.prepend(canvas);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.localClippingEnabled = true;

  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.5;

  const cam = new THREE.PerspectiveCamera(26, 1, 0.1, 200);

  scene.add(new THREE.HemisphereLight(0xd6e4ff, 0x1b2f6e, 0.9));
  const sun = new THREE.DirectionalLight(0xffe4c4, 2.7);
  sun.position.set(-7, 13, 10);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 50 });
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.02;
  sun.shadow.radius = 4;
  scene.add(sun);
  const rim = new THREE.DirectionalLight(0x9ec0ff, 0.8);
  rim.position.set(9, 6, -8);
  scene.add(rim);

  /* ---------- canvas textures ---------- */
  const aniso = renderer.capabilities.getMaxAnisotropy();
  const canvasOf = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; };
  const texOf = (c, srgb = true) => {
    const t = new THREE.CanvasTexture(c);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; return t;
  };
  const rnd = (a, b) => a + Math.random() * (b - a);

  // brick: 12 courses x 4 bricks per tile (tile = 1.1 units)
  const BT = 1.1;
  const brickBumpC = document.createElement('canvas'); brickBumpC.width = brickBumpC.height = 512;
  const bb = brickBumpC.getContext('2d'); bb.fillStyle = '#000'; bb.fillRect(0, 0, 512, 512);
  const brickC = canvasOf(512, 512, (g, w, h) => {
    g.fillStyle = '#b9b0a4'; g.fillRect(0, 0, w, h);
    const rows = 12, bh = h / rows, bw = w / 4;
    for (let r = 0; r < rows; r++) {
      const ox = r % 2 ? bw / 2 : 0;
      for (let x = -1; x < 5; x++) {
        const px = x * bw + ox + 3, py = r * bh + 3, pw = bw - 6, ph = bh - 6;
        const hue = rnd(8, 20), sat = rnd(42, 58), lit = rnd(30, 44) - (Math.random() < .12 ? 8 : 0);
        g.fillStyle = `hsl(${hue},${sat}%,${lit}%)`; g.fillRect(px, py, pw, ph);
        for (let k = 0; k < 40; k++) { // speckle
          g.fillStyle = `hsla(${hue + rnd(-6, 6)},${sat}%,${lit + rnd(-9, 9)}%,.55)`;
          g.fillRect(px + rnd(0, pw), py + rnd(0, ph), rnd(2, 6), rnd(1, 3));
        }
        const v = rnd(190, 235) | 0; bb.fillStyle = `rgb(${v},${v},${v})`;
        bb.fillRect(px, py, pw, ph);
      }
    }
  });
  const brickMap = texOf(brickC), brickBump = texOf(brickBumpC, false);
  const brickMat = (rx, ry) => {
    const map = brickMap.clone(), bump = brickBump.clone();
    map.repeat.set(rx, ry); bump.repeat.set(rx, ry); map.needsUpdate = bump.needsUpdate = true;
    return new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 1.6, roughness: 0.92 });
  };

  const slateC = canvasOf(512, 512, (g, w, h) => {
    g.fillStyle = '#2b2f37'; g.fillRect(0, 0, w, h);
    const rows = 16, th = h / rows, tw = w / 8;
    for (let r = 0; r < rows; r++) for (let x = -1; x < 9; x++) {
      const ox = r % 2 ? tw / 2 : 0, l = rnd(22, 32);
      g.fillStyle = `hsl(${rnd(215, 225)},${rnd(6, 12)}%,${l}%)`;
      g.fillRect(x * tw + ox + 1.5, r * th + 1, tw - 3, th - 3);
      g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x * tw + ox + 1.5, r * th + th - 5, tw - 3, 3);
    }
  });
  const slateMap = texOf(slateC); slateMap.repeat.set(4, 2.6);
  const slateMat = new THREE.MeshStandardMaterial({ map: slateMap, roughness: 0.7, metalness: 0.05 });

  const oakC = canvasOf(256, 256, (g, w, h) => {
    g.fillStyle = '#c79a66'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 32) {
      g.fillStyle = `hsl(${rnd(28, 34)},${rnd(40, 52)}%,${rnd(52, 62)}%)`; g.fillRect(0, y + 1, w, 30);
      for (let k = 0; k < 14; k++) { g.fillStyle = 'rgba(90,55,25,.12)'; g.fillRect(0, y + rnd(2, 30), w, 1); }
    }
  });
  const oakMap = texOf(oakC); oakMap.repeat.set(3, 3);

  const white = new THREE.MeshStandardMaterial({ color: 0xf3f4f6, roughness: 0.5 });
  const anth = new THREE.MeshStandardMaterial({ color: 0x2a2e35, roughness: 0.45, metalness: 0.4 });
  const glassDark = new THREE.MeshStandardMaterial({ color: 0x2c4366, roughness: 0.03, metalness: 0.7, envMapIntensity: 2.2 });
  const doorMat = new THREE.MeshStandardMaterial({ color: 0x1d4fd8, roughness: 0.35, metalness: 0.15 });
  const stone = new THREE.MeshStandardMaterial({ color: 0xb7b4ae, roughness: 0.9 });

  const box = (w, h, d, mat) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.castShadow = m.receiveShadow = true; return m; };

  /* ---------- the house ---------- */
  const turn = new THREE.Group(); scene.add(turn);
  const model = new THREE.Group(); model.position.z = -1.9; turn.add(model);

  const W = 7.2, D = 6, H = 5.2, R = 2.5, T = 0.3;
  // front and back walls
  const front = box(W, H, T, brickMat(W / BT, H / BT)); front.position.set(0, H / 2, -D / 2 + T / 2); model.add(front);
  const back = box(W, H, T, brickMat(W / BT, H / BT)); back.position.set(0, H / 2, D / 2 - T / 2); model.add(back);
  // gable side walls
  const gShape = new THREE.Shape([new THREE.Vector2(-D / 2, 0), new THREE.Vector2(D / 2, 0), new THREE.Vector2(D / 2, H), new THREE.Vector2(0, H + R), new THREE.Vector2(-D / 2, H)]);
  const gGeo = new THREE.ExtrudeGeometry(gShape, { depth: T, bevelEnabled: false });
  for (const sx of [-1, 1]) {
    const g = new THREE.Mesh(gGeo, brickMat(1 / BT, 1 / BT)); g.castShadow = g.receiveShadow = true;
    g.rotation.y = Math.PI / 2; g.position.set(sx > 0 ? W / 2 - T : -W / 2, 0, 0);
    model.add(g);
  }
  // roof
  const o = 0.4, a = Math.atan(R / (D / 2)), L = (D / 2 + o) / Math.cos(a), rt = 0.16, RW = W + 0.5;
  for (const s of [-1, 1]) {
    const slab = box(RW, rt, L, slateMat);
    const ez = s * (D / 2 + o), ey = H - o * Math.tan(a);
    slab.position.set(0, (ey + H + R) / 2 + Math.cos(a) * (rt / 2 + 0.02), ez / 2 + s * Math.sin(a) * (rt / 2 + 0.02));
    slab.rotation.x = s * a;
    model.add(slab);
    const fascia = box(RW, 0.24, 0.06, white); fascia.position.set(0, ey - 0.02, ez + s * 0.02); model.add(fascia);
  }
  const ridge = box(RW, 0.16, 0.3, new THREE.MeshStandardMaterial({ color: 0x3a3f48, roughness: 0.6 }));
  ridge.position.set(0, H + R + 0.2, 0); model.add(ridge);
  for (const sx of [-1, 1]) { // barge boards
    for (const s of [-1, 1]) {
      const bl = L, bg = box(0.06, 0.24, bl, white);
      bg.position.set(sx * (RW / 2 + 0.02), (H - o * Math.tan(a) + H + R) / 2 + 0.02, s * (D / 2 + o) / 2);
      bg.rotation.x = s * a; model.add(bg);
    }
  }
  const chim = box(0.9, 1.8, 0.7, brickMat(0.9 / BT, 1.8 / BT)); chim.position.set(2.4, H + R + 0.3, -0.4); model.add(chim);
  const chimCap = box(1.05, 0.12, 0.85, stone); chimCap.position.set(2.4, H + R + 1.26, -0.4); model.add(chimCap);
  for (const px of [2.2, 2.6]) { const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.4, 14), new THREE.MeshStandardMaterial({ color: 0x9a4a2c, roughness: 0.8 })); pot.position.set(px, H + R + 1.5, -0.4); pot.castShadow = true; model.add(pot); }

  const windowAt = (w, h, x, y, z, face) => {
    const g = new THREE.Group();
    const fr = box(w, h, 0.12, white); g.add(fr);
    const gl = box(w - 0.16, h - 0.16, 0.13, glassDark); g.add(gl);
    const mul = box(0.06, h - 0.16, 0.15, white); g.add(mul);
    const sill = box(w + 0.2, 0.08, 0.2, stone); sill.position.set(0, -h / 2 - 0.04, 0.06); g.add(sill);
    g.position.set(x, y, z); g.rotation.y = face; model.add(g); return g;
  };
  // front elevation (z = -D/2)
  const fz = -D / 2 - 0.05;
  windowAt(1.3, 1.4, -2.2, 1.6, fz, Math.PI); windowAt(1.3, 1.4, 2.2, 1.6, fz, Math.PI);
  windowAt(1.2, 1.3, -2.2, 3.9, fz, Math.PI); windowAt(0.8, 1.1, 0, 3.9, fz, Math.PI); windowAt(1.2, 1.3, 2.2, 3.9, fz, Math.PI);
  const door = box(1.0, 2.1, 0.14, doorMat); door.position.set(0, 1.05, fz); model.add(door);
  const doorFr = box(1.24, 2.26, 0.1, white); doorFr.position.set(0, 1.13, fz + 0.03); model.add(doorFr);
  const canopy = box(1.6, 0.1, 0.6, white); canopy.position.set(0, 2.45, fz - 0.25); model.add(canopy);
  // gable side windows
  for (const sx of [-1, 1]) windowAt(0.9, 1.1, sx * (W / 2 + 0.05), 3.9, 0, sx * Math.PI / 2);
  // rear upstairs
  const bz = D / 2 + 0.05;
  windowAt(1.2, 1.3, -1.9, 3.9, bz, 0); windowAt(1.2, 1.3, 1.9, 3.9, bz, 0);

  /* ---------- the extension (built in the animation) ---------- */
  const ext = new THREE.Group(); model.add(ext);
  const EZ0 = D / 2, ED = 3.9, EZ1 = EZ0 + ED, EH = 3.0;
  const parts = []; // {mesh, mode, t0, t1, top, from}
  const lineMat = () => new THREE.LineBasicMaterial({ color: 0xcfe4ff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const lines = [];
  const clipped = (mesh) => {
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const plane = new THREE.Plane(new THREE.Vector3(0, -1, 0), -0.1);
    mesh.material = mats.map(m => { const c = m.clone(); c.clippingPlanes = [plane]; c.clipShadows = true; return c; });
    if (mesh.material.length === 1) mesh.material = mesh.material[0];
    return plane;
  };
  const addPart = (mesh, mode, t0, t1, parent = ext) => {
    parent.add(mesh);
    const p = { mesh, mode, t0, t1 };
    if (mode === 'rise') p.plane = clipped(mesh);
    if (mode === 'drop') p.home = mesh.position.y;
    parts.push(p);
    const ln = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, 25), lineMat());
    ln.position.copy(mesh.position); ln.rotation.copy(mesh.rotation); ln.scale.copy(mesh.scale);
    ln.renderOrder = 5; parent.add(ln);
    const ghost = new THREE.Mesh(mesh.geometry, new THREE.MeshBasicMaterial({ color: 0x8fc0ff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    ghost.position.copy(mesh.position); ghost.rotation.copy(mesh.rotation); ghost.scale.copy(mesh.scale); ghost.renderOrder = 4; parent.add(ghost);
    lines.push({ ln, ghost, t0: 0.15 + lines.length * 0.05 });
    return mesh;
  };

  // floor slab + oak floor
  const slab = box(W - 0.04, 0.2, ED - 0.04, stone); slab.position.set(0, 0.1, EZ0 + ED / 2); addPart(slab, 'rise', 0.9, 1.25);
  const oak = box(W - 0.6, 0.04, ED - 0.4, new THREE.MeshStandardMaterial({ map: oakMap, roughness: 0.55 }));
  oak.position.set(0, 0.22, EZ0 + ED / 2 - 0.1); addPart(oak, 'rise', 1.15, 1.35);
  // side walls
  for (const sx of [-1, 1]) {
    const sw = box(T, EH, ED, brickMat(ED / BT, EH / BT));
    // BoxGeometry side faces map u over depth; repeat set for the long face
    sw.position.set(sx * (W / 2 - T / 2), EH / 2, EZ0 + ED / 2);
    addPart(sw, 'rise', 1.25, 2.9);
  }
  // rear piers
  for (const sx of [-1, 1]) {
    const pr = box(0.7, EH, T, brickMat(0.7 / BT, EH / BT)); pr.position.set(sx * (W / 2 - 0.35), EH / 2, EZ1 - T / 2);
    addPart(pr, 'rise', 1.3, 2.95);
  }
  // fascia band over the glazing
  const band = box(W + 0.12, 0.55, 0.36, anth); band.position.set(0, EH - 0.27 + 0.05, EZ1 - 0.16); addPart(band, 'rise', 2.75, 3.15);
  // glazing: 4 sliding panes
  const GW = W - 1.4, GH = EH - 0.5, gz = EZ1 - 0.12;
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x9fb8d8, roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.32, envMapIntensity: 1.6, depthWrite: false });
  const gl = box(GW, GH - 0.1, 0.04, glassMat); gl.position.set(0, GH / 2 + 0.2, gz); gl.castShadow = false; addPart(gl, 'rise', 2.45, 3.1);
  const frames = [];
  frames.push([GW, 0.1, 0, 0.25]); frames.push([GW, 0.1, 0, GH + 0.15]);
  for (let i = 0; i <= 4; i++) frames.push([0.09, GH - 0.1, -GW / 2 + i * GW / 4, GH / 2 + 0.2]);
  frames.forEach(([w, h, x, y], i) => { const f = box(w, h, 0.14, anth); f.position.set(x, y, gz); addPart(f, 'rise', 2.4 + i * 0.03, 3.0 + i * 0.03); });
  // side window on right wall
  const sideWin = new THREE.Group();
  const swf = box(0.14, 1.2, 1.4, anth); sideWin.add(swf);
  const swg = box(0.15, 1.04, 1.24, new THREE.MeshStandardMaterial({ color: 0x6f8fc0, roughness: 0.05, metalness: 0.55, envMapIntensity: 2.4 })); sideWin.add(swg);
  sideWin.position.set(W / 2 + 0.02, 1.7, EZ0 + ED / 2);
  [swf, swg].forEach(m => { m.position.add(sideWin.position); addPart(m, 'rise', 2.5, 3.0); });
  // kitchen island inside
  const island = box(2.4, 0.9, 0.95, white); island.position.set(-0.4, 0.69, EZ0 + 1.6); addPart(island, 'rise', 2.6, 3.1);
  const top = box(2.55, 0.06, 1.05, new THREE.MeshStandardMaterial({ map: oakMap, roughness: 0.4 })); top.position.set(-0.4, 1.17, EZ0 + 1.6); addPart(top, 'rise', 2.9, 3.15);
  // roof slab + lantern drop in
  const roof = box(W + 0.16, 0.26, ED + 0.1, new THREE.MeshStandardMaterial({ color: 0x33373e, roughness: 0.85 }));
  roof.position.set(0, EH + 0.13, EZ0 + ED / 2 + 0.03); addPart(roof, 'drop', 3.15, 3.9);
  const coping = box(W + 0.24, 0.08, 0.3, stone); coping.position.set(0, EH + 0.3, EZ1 - 0.05); addPart(coping, 'drop', 3.3, 3.95);
  const lantern = new THREE.Group(); lantern.position.set(0, EH + 0.26, EZ0 + ED / 2);
  const lBase = box(2.6, 0.22, 1.7, anth); lBase.position.y = 0.11; lantern.add(lBase);
  const pyr = new THREE.CylinderGeometry(0.22, 1, 0.6, 4, 1); pyr.rotateY(Math.PI / 4);
  const side = 1 * Math.SQRT2;
  const lGlassMat = new THREE.MeshStandardMaterial({ color: 0xb8cce6, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.55, emissive: 0xffb070, emissiveIntensity: 0, envMapIntensity: 1.6 });
  const lg = new THREE.Mesh(pyr, lGlassMat); lg.scale.set(2.5 / side, 1, 1.6 / side); lg.position.y = 0.52; lantern.add(lg);
  const lEdges = new THREE.LineSegments(new THREE.EdgesGeometry(pyr), new THREE.LineBasicMaterial({ color: 0x23262c }));
  lEdges.scale.copy(lg.scale); lEdges.position.copy(lg.position); lantern.add(lEdges);
  ext.add(lantern);
  parts.push({ mesh: lantern, mode: 'drop', t0: 3.7, t1: 4.4, home: lantern.position.y });
  { const ln = new THREE.LineSegments(new THREE.EdgesGeometry(pyr), lineMat()); ln.scale.copy(lg.scale); ln.position.set(0, EH + 0.26 + 0.52, EZ0 + ED / 2); ln.renderOrder = 5; ext.add(ln); lines.push({ ln, t0: 0.15 + lines.length * 0.05 }); }

  // warm interior light
  const warm = new THREE.PointLight(0xffb066, 0, 10, 1.6); warm.position.set(0, 2.3, EZ0 + 1.8); ext.add(warm);

  // blueprint footprint on the ground (stays a moment, then fades)
  const fp = new THREE.Group(); ext.add(fp);
  const fpMat = lineMat();
  const fpPts = [[-W / 2, EZ0], [W / 2, EZ0], [W / 2, EZ1], [-W / 2, EZ1], [-W / 2, EZ0]].map(([x, z]) => new THREE.Vector3(x, 0.02, z));
  fp.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(fpPts), fpMat));
  const dimPts = [];
  const dz = EZ1 + 0.9;
  dimPts.push(new THREE.Vector3(-W / 2, 0.02, dz), new THREE.Vector3(W / 2, 0.02, dz));
  for (const x of [-W / 2, W / 2]) dimPts.push(new THREE.Vector3(x, 0.02, dz - 0.35), new THREE.Vector3(x, 0.02, dz + 0.35), new THREE.Vector3(x - 0.2, 0.02, dz + 0.2), new THREE.Vector3(x + 0.2, 0.02, dz - 0.2));
  const dx = W / 2 + 0.9;
  dimPts.push(new THREE.Vector3(dx, 0.02, EZ0), new THREE.Vector3(dx, 0.02, EZ1));
  for (const z of [EZ0, EZ1]) dimPts.push(new THREE.Vector3(dx - 0.35, 0.02, z), new THREE.Vector3(dx + 0.35, 0.02, z), new THREE.Vector3(dx - 0.2, 0.02, z - 0.2), new THREE.Vector3(dx + 0.2, 0.02, z + 0.2));
  fp.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(dimPts), fpMat));

  /* ---------- ground ---------- */
  const shadowGround = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ opacity: 0.32, color: 0x061440 }));
  shadowGround.rotation.x = -Math.PI / 2; shadowGround.receiveShadow = true; scene.add(shadowGround);
  const gridC = canvasOf(1024, 1024, (g, w, h) => {
    g.strokeStyle = 'rgba(255,255,255,.5)';
    for (let i = 0; i <= 32; i++) { const p = i * w / 32; g.lineWidth = i % 4 ? 1 : 2.2; g.beginPath(); g.moveTo(p, 0); g.lineTo(p, h); g.stroke(); g.beginPath(); g.moveTo(0, p); g.lineTo(w, p); g.stroke(); }
    g.globalCompositeOperation = 'destination-in';
    const rg = g.createRadialGradient(w / 2, h / 2, w * .08, w / 2, h / 2, w * .5);
    rg.addColorStop(0, 'rgba(0,0,0,.9)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg; g.fillRect(0, 0, w, h);
  });
  const grid = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshBasicMaterial({ map: texOf(gridC), transparent: true, opacity: 0.32, depthWrite: false }));
  grid.rotation.x = -Math.PI / 2; grid.position.y = 0.005; grid.renderOrder = -1; turn.add(grid);

  /* ---------- timeline ---------- */
  const END = 5.4;
  const clamp = (x) => Math.min(1, Math.max(0, x));
  const ease = (x) => 1 - Math.pow(1 - x, 3);
  const easeIO = (x) => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  const tops = new Map();
  parts.forEach(p => { if (p.mode === 'rise') { const b = new THREE.Box3().setFromObject(p.mesh); tops.set(p, b); } });

  function pose(t) {
    for (const p of parts) {
      const k = clamp((t - p.t0) / (p.t1 - p.t0));
      if (p.mode === 'rise') {
        const b = tops.get(p), lo = b.min.y - 0.02, hi = b.max.y + 0.05;
        p.plane.constant = k >= 1 ? 100 : lo + (hi - lo) * easeIO(k);
        p.mesh.visible = k > 0;
      } else {
        p.mesh.visible = k > 0;
        p.mesh.position.y = p.home + (1 - ease(k)) * 2.4;
      }
    }
    for (const l of lines) {
      const on = clamp((t - l.t0) / 0.45), off = clamp((t - 4.0) / 1.1);
      l.ln.material.opacity = 0.95 * on * (1 - off);
      l.ln.visible = l.ln.material.opacity > 0.01;
      if (l.ghost) { l.ghost.material.opacity = 0.07 * on * (1 - clamp((t - 1.4) / 1.6)); l.ghost.visible = l.ghost.material.opacity > 0.003; }
    }
    const fOn = clamp(t / 0.5), fOff = clamp((t - 3.2) / 1.2);
    fpMat.opacity = 0.9 * fOn * (1 - fOff); fp.visible = fpMat.opacity > 0.01;
    const glow = easeIO(clamp((t - 4.1) / 1.1));
    warm.intensity = 9 * glow;
    lGlassMat.emissiveIntensity = 0.55 * glow;
  }

  /* ---------- framing, turntable, drag ---------- */
  const target = new THREE.Vector3(0, 2.6, 0);
  const dir = new THREE.Vector3(0.95, 0.4, 1.25).normalize();
  function frame() {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    cam.aspect = w / h;
    const R = 7.0;
    const vf = THREE.MathUtils.degToRad(cam.fov);
    const hf = 2 * Math.atan(Math.tan(vf / 2) * cam.aspect);
    const d = R / Math.sin(Math.min(vf, hf) / 2) * (cam.aspect < 1.15 ? 1.06 : 1.2);
    target.y = cam.aspect < 1.15 ? 1.9 : 2.7;
    cam.position.copy(target).addScaledVector(dir, d);
    cam.lookAt(target);
    cam.updateProjectionMatrix();
    render();
  }
  new ResizeObserver(frame).observe(stage);

  let yaw = -0.35, vel = 0, dragging = false, lastX = 0, lastT = 0;
  canvas.style.touchAction = 'pan-y';
  canvas.addEventListener('pointerdown', (e) => { dragging = true; lastX = e.clientX; lastT = performance.now(); canvas.setPointerCapture(e.pointerId); stage.classList.add('grab'); wake(); });
  canvas.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX, now = performance.now();
    yaw += dx * 0.009; vel = dx * 0.009 / Math.max(16, now - lastT) * 16;
    lastX = e.clientX; lastT = now; wake();
  });
  const up = () => { dragging = false; stage.classList.remove('grab'); };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);

  let t0 = performance.now(), tl = (reduce || /[?&]built/.test(location.search)) ? END : 0, running = false, onScreen = true, last = performance.now();
  function render() { turn.rotation.y = yaw; pose(tl); renderer.render(scene, cam); }
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (tl < END) tl = (now - t0) / 1000;
    if (!dragging) {
      if (Math.abs(vel) > 0.0004) { yaw += vel; vel *= 0.94; }
      else if (!reduce) yaw += dt * 0.07;
    }
    render();
    const idle = reduce && tl >= END && !dragging && Math.abs(vel) < 0.0004;
    if (onScreen && !document.hidden && !idle) requestAnimationFrame(loop); else running = false;
  }
  function wake() { if (!running) { running = true; last = performance.now(); requestAnimationFrame(loop); } }

  new IntersectionObserver(([en]) => { onScreen = en.isIntersecting; if (onScreen) wake(); }).observe(stage);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });

  replayBtn?.addEventListener('click', () => { t0 = performance.now(); tl = 0; wake(); });

  stage.classList.add('gl');
  frame();
  t0 = performance.now() - tl * 1000;
  wake();
}
