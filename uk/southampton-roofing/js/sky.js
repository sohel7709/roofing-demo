import * as THREE from 'three';

// Full-bleed cinematic background: a slow glide over Southampton-style terraced rooftops at golden hour.
const stage = document.getElementById('sky');
const canvas = document.createElement('canvas');
canvas.setAttribute('aria-hidden', 'true');
let renderer = null;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' }); } catch (e) {}

if (renderer) {
  stage.prepend(canvas); stage.classList.add('gl');
  const small = matchMedia('(max-width: 700px)').matches;
  renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.5 : 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const bc = document.createElement('canvas'); bc.width = 4; bc.height = 512;
  const bg = bc.getContext('2d'), gr = bg.createLinearGradient(0, 0, 0, 512);
  gr.addColorStop(0, '#1b2836'); gr.addColorStop(.45, '#3d4d63'); gr.addColorStop(.72, '#c98a5e'); gr.addColorStop(.86, '#f3b77a'); gr.addColorStop(1, '#f6c995');
  bg.fillStyle = gr; bg.fillRect(0, 0, 4, 512);
  const sky = new THREE.CanvasTexture(bc); sky.colorSpace = THREE.SRGBColorSpace;
  scene.background = sky;
  scene.fog = new THREE.Fog(0xd99a6c, 18, 70);

  const cam = new THREE.PerspectiveCamera(small ? 52 : 40, 1, 0.1, 200);

  scene.add(new THREE.HemisphereLight(0xffd7b0, 0x26313d, 1.1));
  const sun = new THREE.DirectionalLight(0xffb070, 3.2);
  sun.position.set(-20, 9, -40); scene.add(sun);
  const fill = new THREE.DirectionalLight(0x8fb0d8, .5); fill.position.set(10, 12, 20); scene.add(fill);

  const sd = document.createElement('canvas'); sd.width = sd.height = 256;
  const sg = sd.getContext('2d'), rg = sg.createRadialGradient(128, 128, 0, 128, 128, 128);
  rg.addColorStop(0, 'rgba(255,240,210,1)'); rg.addColorStop(.18, 'rgba(255,214,160,.95)'); rg.addColorStop(.45, 'rgba(255,170,100,.35)'); rg.addColorStop(1, 'rgba(255,150,90,0)');
  sg.fillStyle = rg; sg.fillRect(0, 0, 256, 256);
  const sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(sd), fog: false, depthWrite: false, transparent: true }));
  sunSprite.scale.setScalar(26); scene.add(sunSprite);

  const tex = (draw, rx, ry) => {
    const c = document.createElement('canvas'); c.width = c.height = 128; draw(c.getContext('2d'));
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 4; return t;
  };
  const roofTex = (base, line) => tex(g => {
    g.fillStyle = base; g.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 16) {
      g.fillStyle = line; g.fillRect(0, y + 14, 128, 2);
      for (let x = (y / 16) % 2 ? 8 : 0; x < 128; x += 16) { g.fillStyle = `rgba(0,0,0,${Math.random() * .12})`; g.fillRect(x, y, 15, 14); g.fillStyle = line; g.fillRect(x + 15, y, 1, 14); }
    }
  }, 4, 3);
  const slate = roofTex('#4a5563', '#2c333c');
  const clay = roofTex('#8e4a34', '#5e2c1e');
  const brickT = tex(g => {
    g.fillStyle = '#9b8064'; g.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 8) for (let x = (y / 8) % 2 ? -12 : 0; x < 128; x += 24) { g.fillStyle = `hsl(${20 + Math.random() * 10},${28 + Math.random() * 10}%,${42 + Math.random() * 12}%)`; g.fillRect(x + 1, y + 1, 22, 6); }
  }, 2, 2);
  const M = o => new THREE.MeshStandardMaterial(o);
  const roofMats = [M({ map: slate, roughness: .7 }), M({ map: slate, roughness: .65, color: 0xd8dde3 }), M({ map: clay, roughness: .8 })];
  const wallMats = [M({ map: brickT, roughness: .95 }), M({ color: 0xe8e1d3, roughness: .95 }), M({ color: 0xd9cdb8, roughness: .95 }), M({ map: brickT, roughness: .95, color: 0xc9b2a0 })];
  const winMat = M({ color: 0xffc77a, emissive: 0xffa84d, emissiveIntensity: .45, roughness: .4 });
  const chimMat = M({ map: brickT, roughness: .9, color: 0xb49a84 });
  const potMat = M({ color: 0x9a5236, roughness: .7 });

  const tri = new THREE.Shape(); tri.moveTo(-1, 0); tri.lineTo(1, 0); tri.lineTo(0, .75); tri.closePath();
  const gable = new THREE.ExtrudeGeometry(tri, { depth: 1, bevelEnabled: false });
  const box = new THREE.BoxGeometry(1, 1, 1);
  const pot = new THREE.CylinderGeometry(.07, .09, .3, 8);
  const rows = [];
  const R = (a, b) => a + Math.random() * (b - a);
  const makeHouse = () => {
    const g = new THREE.Group();
    const w = R(1.6, 2.2), d = R(3.6, 4.4), h = R(2.2, 3.4), rh = R(1.2, 1.7);
    const wall = new THREE.Mesh(box, wallMats[(Math.random() * wallMats.length) | 0]); wall.scale.set(w, h, d); wall.position.y = h / 2; g.add(wall);
    const roofM = roofMats[Math.random() < .25 ? 2 : (Math.random() < .5 ? 0 : 1)];
    const roof = new THREE.Mesh(gable, roofM); roof.scale.set(d / 2 + .12, rh / .75, w); roof.rotation.y = Math.PI / 2; roof.position.set(-w / 2, h, 0); g.add(roof);
    if (Math.random() < .75) {
      const c = new THREE.Mesh(box, chimMat); c.scale.set(.42, 1.1, .7); c.position.set(w / 2 - .1, h + rh * .7, R(-.6, .6)); g.add(c);
      for (const dz of [-.15, .15]) { const p = new THREE.Mesh(pot, potMat); p.position.set(w / 2 - .1, h + rh * .7 + .7, c.position.z + dz); g.add(p); }
    }
    for (let i = 0; i < 2; i++) if (Math.random() < .55) {
      const wn = new THREE.Mesh(box, winMat); wn.scale.set(.32, .4, .04); wn.position.set(R(-w / 2 + .35, w / 2 - .35), R(1, h - .6), d / 2 + .01); g.add(wn);
    }
    g.userData.w = w; return g;
  };
  for (let r = 0; r < 9; r++) {
    const row = new THREE.Group(); let x = -26;
    while (x < 26) { const hs = makeHouse(); hs.position.x = x + hs.userData.w / 2; x += hs.userData.w; row.add(hs); }
    row.position.set(R(-1, 1), R(-.4, .4), -r * 7.5); rows.push(row); scene.add(row);
  }
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), M({ color: 0x2c3036, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -.01; scene.add(ground);

  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const size = () => { const w = stage.clientWidth, h = stage.clientHeight; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
  new ResizeObserver(size).observe(stage); size();

  let visible = true;
  new IntersectionObserver(es => { visible = es[0].isIntersecting; }).observe(stage);
  let z = 6, last = performance.now();
  const frame = now => {
    const dt = Math.min((now - last) / 1000, .05); last = now;
    if (visible) {
      if (!still) z -= dt * 1.1;
      rows.forEach(row => { if (row.position.z > z + 4) row.position.z -= rows.length * 7.5; });
      const t = now / 1000;
      cam.position.set(Math.sin(t * .07) * 1.2, 6.6 + Math.sin(t * .11) * .25, z);
      cam.lookAt(cam.position.x * .5, 4.9, z - 20);
      sunSprite.position.set(-12, 5.2, z - 62);
      renderer.render(scene, cam);
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
