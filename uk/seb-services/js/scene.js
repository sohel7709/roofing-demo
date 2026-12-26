import * as THREE from 'three';
import { RoomEnvironment } from './RoomEnvironment.js';

const stage = document.getElementById('stage');
const canvas = document.createElement('canvas');
canvas.setAttribute('aria-hidden', 'true');
let renderer = null;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true }); } catch (e) {}

if (renderer) {
  stage.prepend(canvas); stage.classList.add('gl');
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;

  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.03).texture;

  // background gradient to match the brand sea blue
  const bc = document.createElement('canvas'); bc.width = 8; bc.height = 512;
  const bg = bc.getContext('2d'), gr = bg.createLinearGradient(0, 0, 0, 512);
  gr.addColorStop(0, '#0d7fd0'); gr.addColorStop(.6, '#0a64ad'); gr.addColorStop(1, '#074a85');
  bg.fillStyle = gr; bg.fillRect(0, 0, 8, 512);
  const bgt = new THREE.CanvasTexture(bc); bgt.colorSpace = THREE.SRGBColorSpace; scene.background = bgt;

  const cam = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
  cam.position.set(0, 0, 14);
  scene.add(new THREE.DirectionalLight(0xffffff, 2).translateX(4).translateY(6).translateZ(8));
  scene.add(new THREE.AmbientLight(0xffffff, .4));

  // soft glows behind the bubbles so they have colour to refract
  const gc = document.createElement('canvas'); gc.width = gc.height = 128;
  const gg = gc.getContext('2d'), rg = gg.createRadialGradient(64, 64, 0, 64, 64, 64);
  rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
  gg.fillStyle = rg; gg.fillRect(0, 0, 128, 128);
  const gt = new THREE.CanvasTexture(gc);
  [[-7, 3, -8, 9, 0x39b4ff, .55], [8, -3, -9, 11, 0xff7d98, .35], [2, 6, -10, 9, 0x8fe0ff, .4], [-5, -6, -9, 8, 0xffd23f, .25]].forEach(([x, y, z, sc, c, o]) => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: gt, color: c, transparent: true, opacity: o, depthWrite: false }));
    sp.position.set(x, y, z); sp.scale.setScalar(sc); scene.add(sp);
  });

  const uni = { uTime: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: uni, transparent: true, depthWrite: false,
    vertexShader: `varying vec3 vN; varying vec3 vV; varying vec3 vW;
      void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); vW = position; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uTime; varying vec3 vN; varying vec3 vV; varying vec3 vW;
      void main(){
        vec3 n = normalize(vN), v = normalize(vV);
        float ndv = clamp(dot(n, v), 0.0, 1.0);
        float rim = pow(1.0 - ndv, 2.4);
        float swirl = sin(vW.y * 3.0 + uTime * 0.6) * 0.15 + sin(vW.x * 4.0 - uTime * 0.4) * 0.1;
        vec3 film = 0.5 + 0.5 * cos(6.2831 * (rim * 1.4 + swirl + vec3(0.0, 0.33, 0.67)));
        vec3 col = mix(vec3(1.0), film, 0.8);
        vec3 l1 = normalize(vec3(-0.4, 0.6, 0.7)), l2 = normalize(vec3(0.5, -0.3, 0.8));
        float s1 = pow(max(dot(reflect(-l1, n), v), 0.0), 90.0);
        float s2 = pow(max(dot(reflect(-l2, n), v), 0.0), 40.0) * 0.35;
        float a = rim * 0.9 + 0.05 + s1 + s2;
        gl_FragColor = vec4(col * (0.85 + rim * 0.4) + vec3(s1 + s2), clamp(a, 0.0, 1.0));
      }`
  });
  const geo = new THREE.SphereGeometry(1, 64, 48);
  const bubbles = [];
  const R = (a, b) => a + Math.random() * (b - a);
  for (let i = 0; i < 18; i++) {
    const m = new THREE.Mesh(geo, mat);
    const s = i < 4 ? R(1.1, 1.7) : R(.25, .9);
    m.scale.setScalar(s);
    const b = { m, s, home: new THREE.Vector3(R(-10, 10), R(-7, 7), R(-4, 2)), ph: R(0, 6.28), sp: R(.15, .45), off: new THREE.Vector3() };
    m.position.copy(b.home); scene.add(m); bubbles.push(b);
  }

  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ptr = new THREE.Vector2(9, 9), ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), hit = new THREE.Vector3();
  stage.addEventListener('pointermove', e => {
    const r = stage.getBoundingClientRect();
    ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  });
  stage.addEventListener('pointerleave', () => ptr.set(9, 9));

  const size = () => {
    const w = stage.clientWidth, h = stage.clientHeight;
    renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
  };
  new ResizeObserver(size).observe(stage); size();

  let last = performance.now();
  const loop = now => {
    const dt = Math.min((now - last) / 1000, .05); last = now;
    const t = now / 1000;
    let hasPtr = ptr.x < 5;
    if (hasPtr) { ray.setFromCamera(ptr, cam); ray.ray.intersectPlane(plane, hit); }
    bubbles.forEach(b => {
      if (!still) {
        b.home.y += b.sp * dt;
        if (b.home.y > 9) { b.home.y = -9; b.home.x = R(-10, 10); }
      }
      const tx = b.home.x + Math.sin(t * .6 + b.ph) * .5, ty = b.home.y, tz = b.home.z;
      if (hasPtr) {
        const dx = tx + b.off.x - hit.x, dy = ty + b.off.y - hit.y, d = Math.hypot(dx, dy);
        const reach = 2.4 + b.s;
        if (d < reach) { const f = (reach - d) / reach * 3; b.off.x += dx / d * f * dt * 6; b.off.y += dy / d * f * dt * 6; }
      }
      b.off.multiplyScalar(1 - dt * 1.2);
      b.m.position.set(tx + b.off.x, ty + b.off.y, tz);
      b.m.rotation.y += dt * .2;
    });
    uni.uTime.value = t;
    renderer.render(scene, cam);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
