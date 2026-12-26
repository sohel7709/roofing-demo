import * as THREE from 'three';
import { RoomEnvironment } from './RoomEnvironment.js';
import { RoundedBoxGeometry } from './RoundedBoxGeometry.js';

const stage = document.getElementById('stage');
const canvas = document.getElementById('scene');
const btn = document.getElementById('loftbtn');
const lbl = document.getElementById('loftlbl');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
} catch (e) {
  renderer = null;
}

if (renderer) init();

function init() {
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.96;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 200);

  /* ---------- lights ---------- */
  scene.add(new THREE.HemisphereLight(0xe4f2ff, 0xbfe2c4, 0.6));
  const sun = new THREE.DirectionalLight(0xfff0d8, 3.2);
  sun.position.set(7, 12, 9);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -8, near: 1, far: 40 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.025;
  sun.shadow.radius = 5;
  scene.add(sun);

  /* ---------- textures ---------- */
  function slateTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#5f6880';
    g.fillRect(0, 0, 256, 256);
    for (let r = 0; r < 16; r++) {
      const y = r * 16;
      const off = r % 2 ? 16 : 0;
      for (let x = -32; x < 256; x += 32) {
        const l = 92 + Math.random() * 22;
        g.fillStyle = `rgb(${l - 4},${l + 4},${l + 26})`;
        g.fillRect(x + off + 1, y + 1, 30, 14);
      }
      g.fillStyle = 'rgba(30,30,50,.55)';
      g.fillRect(0, y + 14, 256, 2);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    return t;
  }
  const slateTex = slateTexture();

  function plankTexture() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 128;
    const g = c.getContext('2d');
    for (let i = 0; i < 8; i++) {
      const l = 196 + Math.random() * 22;
      g.fillStyle = `rgb(${l + 20},${l - 18},${l - 70})`;
      g.fillRect(0, i * 16, 256, 15);
      g.fillStyle = 'rgba(90,50,20,.35)';
      g.fillRect(((i * 97) % 200) + 20, i * 16, 2, 15);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  /* ---------- materials ---------- */
  const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.82, metalness: 0, ...o });
  const mat = {
    trim: M(0xfbf8f2, { roughness: 0.55 }),
    wall: M(0xf1ebe2),
    glass: M(0x2d3c5e, { roughness: 0.06, metalness: 0.2, envMapIntensity: 1.6 }),
    brick: M(0xc4775f),
    pot: M(0xb2563d),
    grass: M(0x9fd3a6, { roughness: 0.95 }),
    grassBack: M(0x8cc79a, { roughness: 0.95 }),
    pave: M(0xe9e1d6, { roughness: 0.9 }),
    road: M(0x8e8aa3, { roughness: 0.9 }),
    line: M(0xffffff, { roughness: 0.6 }),
    tree: M(0x76b88a, { roughness: 0.9 }),
    trunk: M(0x8a6248),
    lining: M(0xf8f1e7, { roughness: 0.9 }),
    floor: M(0xffffff, { map: plankTexture(), roughness: 0.6 }),
    bedwood: M(0xc8986a, { roughness: 0.6 }),
    linen: M(0xfffbf4, { roughness: 0.95 }),
    duvet: M(0xc2336e, { roughness: 0.9 }),
    rug: M(0xbfe6d2, { roughness: 1 }),
    leaf: M(0x4f9a6c, { roughness: 0.8 }),
    shade: new THREE.MeshStandardMaterial({ color: 0xffe2b0, emissive: 0xffb45c, emissiveIntensity: 0, roughness: 0.6, side: THREE.DoubleSide }),
    skyPane: new THREE.MeshStandardMaterial({ color: 0xdff1ff, emissive: 0xdff1ff, emissiveIntensity: 0.25, roughness: 0.2 }),
    veluxFrame: M(0x3c3f4d, { roughness: 0.5, metalness: 0.3 }),
  };
  const slate = (rx) => {
    const t = slateTex.clone();
    t.needsUpdate = true;
    t.repeat.set(rx, 1.5);
    return M(0xffffff, { map: t, roughness: 0.7 });
  };

  function mesh(geo, m, x = 0, y = 0, z = 0, parent) {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z);
    o.castShadow = true;
    o.receiveShadow = true;
    if (parent) parent.add(o);
    return o;
  }
  const box = (w, h, d, m, x, y, z, p) => mesh(new THREE.BoxGeometry(w, h, d), m, x, y, z, p);
  const rbox = (w, h, d, r, m, x, y, z, p) => mesh(new RoundedBoxGeometry(w, h, d, 3, r), m, x, y, z, p);

  /* ---------- the street ---------- */
  const street = new THREE.Group();
  scene.add(street);

  const W = 1.9, D = 2.6, H = 2.4, RH = 1.1, STEP = 0.34, S = STEP / W;
  const RUN = D / 2 + 0.1;
  const A = Math.atan2(RH, RUN);
  const L = Math.hypot(RH, RUN) + 0.04;

  // terrain: extruded slope profiles
  function slab(top, z0, z1, m, bottom = -4) {
    const sh = new THREE.Shape();
    const X = 13;
    sh.moveTo(-X, bottom);
    sh.lineTo(X, bottom);
    sh.lineTo(X, X * S + top);
    sh.lineTo(-X, -X * S + top);
    sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: z1 - z0, bevelEnabled: false });
    const o = mesh(g, m, 0, 0, z0, street);
    return o;
  }
  slab(-0.01, -3.2, 1.78, mat.grass);
  slab(0.05, 1.78, 2.62, mat.pave);
  slab(-0.04, 2.62, 5.6, mat.road);
  slab(1.05, -9, -3.2, mat.grassBack);
  // kerb
  {
    const k = box(26, 0.1, 0.1, mat.trim, 0, 0, 2.62, street);
    k.rotation.z = Math.atan(S);
    k.position.y = 0.02;
  }
  // road dashes
  for (let x = -10; x <= 10; x += 2.2) {
    const d = box(1.1, 0.02, 0.08, mat.line, x, x * S - 0.03, 4.4, street);
    d.rotation.z = Math.atan(S);
    d.castShadow = false;
  }

  const colours = [0xa9cff0, 0xf3adc5, 0xf8da7c, 0xa6dcc0, 0xf6b893];
  const doors = [0x2f3a6e, 0x2f7d62, 0xb8195a, 0x3b5ba5, 0x7a2f6e];

  function sideWall(parent, x) {
    const sh = new THREE.Shape();
    const z = D / 2 - 0.02;
    sh.moveTo(-z, H - 0.5);
    sh.lineTo(z, H - 0.5);
    sh.lineTo(z, H + 0.24);
    sh.lineTo(0, H + RH + 0.26);
    sh.lineTo(-z, H + 0.24);
    sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.12, bevelEnabled: false });
    g.translate(0, 0, -0.06);
    g.rotateY(Math.PI / 2);
    const o = mesh(g, mat.wall, x, 0, 0, parent);
    return o;
  }

  function chimney(parent, x) {
    const g = new THREE.Group();
    g.position.set(x, H + RH - 0.05, -0.32);
    parent.add(g);
    rbox(0.46, 0.8, 0.44, 0.02, mat.brick, 0, 0.3, 0, g);
    box(0.54, 0.07, 0.52, mat.trim, 0, 0.72, 0, g);
    const pg = new THREE.CylinderGeometry(0.055, 0.07, 0.22, 14);
    mesh(pg, mat.pot, -0.1, 0.86, 0, g);
    mesh(pg, mat.pot, 0.11, 0.86, 0, g);
  }

  function window1(parent, x, y) {
    const z = D / 2;
    box(0.5, 0.74, 0.06, mat.trim, x, y, z + 0.02, parent);
    box(0.4, 0.62, 0.02, mat.glass, x, y, z + 0.06, parent);
    box(0.42, 0.035, 0.03, mat.trim, x, y + 0.02, z + 0.075, parent);
    box(0.6, 0.05, 0.13, mat.trim, x, y - 0.39, z + 0.06, parent);
  }

  function velux(parent, z, w = 0.46, l = 0.58) {
    // parent is a slope group: local y is roof normal, local z runs along slope
    box(w + 0.08, 0.06, l + 0.08, mat.veluxFrame, 0, 0.06, z, parent);
    const g = box(w, 0.02, l, mat.glass, 0, 0.1, z, parent);
    g.castShadow = false;
  }

  let loft = null;

  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * W;
    const base = (i - 2) * STEP;
    const h = new THREE.Group();
    h.position.set(x, base, 0);
    street.add(h);
    const paint = M(colours[i]);

    rbox(W - 0.02, H + 1.4, D, 0.03, paint, 0, (H - 1.4) / 2, 0, h);

    // ground floor bay
    box(0.98, 1.08, 0.38, mat.trim, 0.36, 0.6, D / 2 + 0.19, h);
    box(0.8, 0.74, 0.03, mat.glass, 0.36, 0.66, D / 2 + 0.39, h);
    box(0.03, 0.74, 0.04, mat.trim, 0.1, 0.66, D / 2 + 0.41, h);
    box(0.03, 0.74, 0.04, mat.trim, 0.62, 0.66, D / 2 + 0.41, h);
    box(1.06, 0.09, 0.46, slate(1), 0.36, 1.18, D / 2 + 0.2, h);
    // door
    box(0.52, 1.02, 0.05, mat.trim, -0.5, 0.51, D / 2 + 0.02, h);
    box(0.4, 0.8, 0.06, M(doors[i], { roughness: 0.45 }), -0.5, 0.42, D / 2 + 0.04, h);
    box(0.4, 0.13, 0.04, mat.glass, -0.5, 0.92, D / 2 + 0.05, h);
    mesh(new THREE.SphereGeometry(0.025, 10, 8), M(0xd8b35a, { metalness: 0.9, roughness: 0.3 }), -0.38, 0.42, D / 2 + 0.09, h);
    box(0.62, 0.08, 0.3, mat.trim, -0.5, 0.04, D / 2 + 0.15, h);
    // first floor
    window1(h, -0.5, 1.82);
    window1(h, 0.36, 1.82);
    box(W - 0.02, 0.05, 0.05, mat.trim, 0, 1.32, D / 2 + 0.02, h);
    box(W - 0.02, 0.13, 0.16, mat.trim, 0, H - 0.02, D / 2 + 0.06, h);
    // front garden wall + shrub
    box(W - 0.06, 0.26, 0.14, mat.trim, 0, 0.1, 1.72, h);
    mesh(new THREE.SphereGeometry(0.22, 18, 14), mat.tree, 0.72, 0.18, 1.48, h);

    // side walls (parapets) and chimney
    sideWall(h, -W / 2 + 0.07);
    sideWall(h, W / 2 - 0.07);
    if (i < 4) chimney(h, W / 2);
    if (i === 0) chimney(h, -W / 2 + 0.15);

    // back slope (static)
    const back = new THREE.Group();
    back.position.set(0, H + RH / 2, -RUN / 2);
    back.rotation.x = -A;
    h.add(back);
    box(W - 0.14, 0.07, L, slate(1.2), 0, 0, 0, back);

    // front slope on a hinge at the ridge
    const hinge = new THREE.Group();
    hinge.position.set(0, H + RH, 0);
    h.add(hinge);
    const front = new THREE.Group();
    front.position.set(0, -RH / 2, RUN / 2);
    front.rotation.x = A;
    hinge.add(front);
    box(W - 0.14, 0.07, L, slate(1.2), 0, 0, 0, front);
    if (i === 3) velux(front, 0.05);
    if (i === 0) velux(front, 0.1, 0.4, 0.5);

    if (i === 2) loft = buildLoft(h, back, hinge);
  }

  function buildLoft(h, back, hinge) {
    // interior lining under the back slope with a VELUX
    box(W - 0.2, 0.02, L - 0.12, mat.lining, 0, -0.06, 0.02, back);
    velux(back, 0.08, 0.5, 0.62);
    const pane = box(0.46, 0.012, 0.58, mat.skyPane, 0, -0.075, 0.08, back);
    pane.castShadow = false;

    const g = new THREE.Group();
    g.position.set(0, H + 0.01, 0);
    h.add(g);
    box(W - 0.16, 0.04, D - 0.24, mat.floor, 0, 0.02, -0.04, g);
    const rug = mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.012, 40), mat.rug, 0.12, 0.05, 0.42, g);
    rug.scale.x = 1.45;

    // bed, head against the left wall
    box(1.02, 0.14, 0.78, mat.bedwood, -0.3, 0.11, 0.18, g);
    rbox(0.98, 0.13, 0.72, 0.05, mat.linen, -0.3, 0.24, 0.18, g);
    rbox(0.66, 0.07, 0.78, 0.035, mat.duvet, -0.12, 0.31, 0.18, g);
    rbox(0.12, 0.05, 0.78, 0.02, M(0xfbe49c), 0.16, 0.34, 0.18, g);
    rbox(0.2, 0.09, 0.3, 0.04, mat.linen, -0.66, 0.34, 0.02, g);
    rbox(0.2, 0.09, 0.3, 0.04, mat.linen, -0.66, 0.34, 0.35, g);
    rbox(0.06, 0.46, 0.84, 0.02, mat.bedwood, -0.83, 0.28, 0.18, g);

    // bedside table and lamp
    box(0.26, 0.26, 0.26, mat.bedwood, -0.66, 0.17, -0.42, g);
    mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.2, 8), mat.veluxFrame, -0.66, 0.4, -0.42, g);
    const shade = mesh(new THREE.CylinderGeometry(0.075, 0.11, 0.13, 24, 1, true), mat.shade, -0.66, 0.53, -0.42, g);
    shade.castShadow = false;
    const lamp = new THREE.PointLight(0xffb35c, 0, 3.2, 1.6);
    lamp.position.set(-0.66, 0.52, -0.42);
    g.add(lamp);

    // plant and a little chair
    mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.16, 18), mat.pot, 0.68, 0.12, 0.62, g);
    mesh(new THREE.IcosahedronGeometry(0.17, 1), mat.leaf, 0.68, 0.33, 0.62, g);
    rbox(0.3, 0.08, 0.28, 0.03, M(0x3b5ba5), 0.55, 0.26, -0.1, g);
    rbox(0.3, 0.26, 0.06, 0.03, M(0x3b5ba5), 0.55, 0.4, -0.23, g);
    for (const [dx, dz] of [[-0.12, -0.1], [0.12, -0.1], [-0.12, 0.1], [0.12, 0.1]])
      box(0.03, 0.22, 0.03, mat.bedwood, 0.55 + dx, 0.11, -0.1 + dz, g);

    // light from the VELUX
    const vWorld = new THREE.Vector3(0, -0.08, 0.08);
    back.updateMatrix();
    vWorld.applyMatrix4(back.matrix); // into house space
    const target = new THREE.Vector3(-0.2, H + 0.32, 0.25);
    const dir = target.clone().sub(vWorld);
    const len = dir.length();
    const shaftMat = new THREE.MeshBasicMaterial({ color: 0xfff1c4, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.42, len, 32, 1, true), shaftMat);
    shaft.position.copy(vWorld).addScaledVector(dir, 0.5);
    shaft.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir.clone().normalize());
    h.add(shaft);
    const spot = new THREE.SpotLight(0xfff0d0, 0, 4, 0.6, 0.9, 1.5);
    spot.position.copy(vWorld);
    spot.target.position.copy(target);
    h.add(spot, spot.target);

    return { hinge, lamp, spot, shaftMat };
  }

  // the row behind, further up the hill
  const backRoofGeo = (() => {
    const sh = new THREE.Shape();
    sh.moveTo(-1.08, 0); sh.lineTo(1.08, 0); sh.lineTo(0, 0.78); sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: 1.46, bevelEnabled: false });
    g.translate(0, 0, -0.73);
    g.rotateY(Math.PI / 2);
    return g;
  })();
  const backRoofMat = M(0x8a91a8);
  for (let i = -6; i <= 6; i++) {
    const x = i * 1.5 + 0.4;
    const base = x * S + 1.05;
    const g = new THREE.Group();
    g.position.set(x, base, -6);
    street.add(g);
    const c = new THREE.Color(colours[(i + 7) % 5]).lerp(new THREE.Color(0xffffff), 0.25);
    box(1.46, 2.4, 2, M(c), 0, 0.7, 0, g);
    const r = new THREE.Mesh(backRoofGeo, backRoofMat);
    r.position.y = 1.9;
    r.castShadow = r.receiveShadow = true;
    g.add(r);
    box(0.36, 0.5, 0.03, mat.glass, -0.3, 1.2, 1.01, g);
    box(0.36, 0.5, 0.03, mat.glass, 0.3, 1.2, 1.01, g);
  }

  // trees at the ends
  function tree(x, z, s = 1) {
    const y = x * S;
    mesh(new THREE.CylinderGeometry(0.07 * s, 0.1 * s, 1.4 * s, 10), mat.trunk, x, y + 0.7 * s, z, street);
    mesh(new THREE.IcosahedronGeometry(0.75 * s, 2), mat.tree, x, y + 1.7 * s, z, street);
    mesh(new THREE.IcosahedronGeometry(0.5 * s, 2), mat.tree, x + 0.4 * s, y + 1.35 * s, z + 0.2, street);
  }
  tree(-5.9, 0.4, 1.1);
  tree(5.9, 0.2, 1.2);
  tree(-8.2, -4.4, 0.9);
  tree(8.6, -5, 1);

  /* ---------- framing ---------- */
  const T = new THREE.Vector3(0, 2.15, 0.2);
  const VIEW = new THREE.Vector3(0.3, 0.48, 1).normalize();
  function fit() {
    const w = stage.clientWidth, hgt = stage.clientHeight;
    if (!w || !hgt) return;
    renderer.setSize(w, hgt, false);
    camera.aspect = w / hgt;
    const tanH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const halfW = camera.aspect < 1.05 ? 3.3 : 4.7;
    const halfH = 2.5;
    const dist = Math.max(halfW / (tanH * camera.aspect), halfH / tanH);
    camera.position.copy(T).addScaledVector(VIEW, dist);
    camera.lookAt(T);
    camera.updateProjectionMatrix();
  }
  fit();
  new ResizeObserver(fit).observe(stage);

  /* ---------- interaction ---------- */
  let rot = -0.12, rotTarget = -0.12, dragging = false, lastX = 0;
  canvas.addEventListener('pointerdown', (e) => {
    dragging = true; lastX = e.clientX;
    canvas.setPointerCapture(e.pointerId);
    canvas.classList.add('dragging');
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    rotTarget = THREE.MathUtils.clamp(rotTarget + (e.clientX - lastX) * 0.007, -0.8, 0.8);
    lastX = e.clientX;
  });
  const end = () => { dragging = false; canvas.classList.remove('dragging'); };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);

  let open = 0, openTarget = 0, openFrom = 0, openT0 = 0;
  function setOpen(v) {
    openFrom = open; openT0 = performance.now();
    openTarget = v ? 1 : 0;
    btn.setAttribute('aria-pressed', String(!!v));
    lbl.textContent = v ? 'Close the loft' : 'Open the loft';
    if (reduce) open = openTarget;
  }
  btn.addEventListener('click', () => setOpen(openTarget < 0.5));

  /* ---------- loop ---------- */
  let visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(stage);
  const clock = new THREE.Clock();
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  function apply() {
    const e = ease(open);
    loft.hinge.rotation.x = -2.42 * e;
    loft.hinge.position.y = H + RH + 0.14 * e;
    loft.lamp.intensity = 2.6 * e;
    loft.spot.intensity = 7 * e;
    loft.shaftMat.opacity = 0.16 * e;
    mat.shade.emissiveIntensity = 2.2 * e;
    mat.skyPane.emissiveIntensity = 0.25 + 1.4 * e;
  }
  function frame() {
    requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.05);
    if (!visible) return;
    if (open !== openTarget) {
      const k = Math.min(1, (performance.now() - openT0) / 1800);
      open = openFrom + (openTarget - openFrom) * k;
    }
    rot += (rotTarget - rot) * (reduce ? 1 : Math.min(1, dt * 7));
    street.rotation.y = rot;
    apply();
    renderer.render(scene, camera);
  }
  apply();
  renderer.render(scene, camera);
  stage.classList.add('gl');
  requestAnimationFrame(frame);
  if (reduce) setOpen(true);
  else setTimeout(() => setOpen(true), 900);
}
