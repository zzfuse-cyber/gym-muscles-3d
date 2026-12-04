import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { MACHINES, bindMachineHelpers } from './machines.js';
import { setupFace } from './face.js';
import { setupBmi } from './bmi.js';

bindMachineHelpers(THREE);
const QS = new URLSearchParams(location.search);
const RECORD = QS.has('record');
if (RECORD) document.body.classList.add('record');
const M = MACHINES[QS.get('m')] || MACHINES[Object.keys(MACHINES)[0]];
document.title = `${M.title} – איזה שריר עובד? | הדמיה תלת־ממדית`;

// ---------- panel ----------
{
  const sw = document.getElementById('machines');
  sw.innerHTML = Object.values(MACHINES).map(m => `<a class="mch${m === M ? ' on' : ''}" href="?m=${m.id}">${m.title}</a>`).join('');
  document.getElementById('mTitle').textContent = M.title;
  document.getElementById('mEn').textContent = M.en;
  document.getElementById('mTarget').innerHTML = `<span class="tag"><span class="dot" style="background:var(--pri)"></span>${M.targetHe} · <span dir="ltr">${M.targetEn}</span></span>`;
  document.getElementById('mSec').innerHTML = M.secondaryHe.map(s => `<span class="tag"><span class="dot" style="background:var(--sec)"></span>${s}</span>`).join('');
  document.getElementById('mSecRow').style.display = M.secondaryHe.length ? '' : 'none';
  document.getElementById('mMove').textContent = M.movement;
  document.getElementById('mTips').innerHTML = M.tips.map(t => `<li>${t}</li>`).join('');
  document.querySelector('#rTitle h2').textContent = M.title;
}

// ---------- renderer / scene ----------
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: RECORD });
renderer.setPixelRatio(RECORD ? 1 : Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0d0f12);
scene.fog = new THREE.Fog(0x0d0f12, 6, 14);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.55;
const camera = new THREE.PerspectiveCamera(38, 1, 0.05, 50);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.minDistance = 1.0; controls.maxDistance = 7; controls.maxPolarAngle = Math.PI * 0.53;
scene.add(new THREE.HemisphereLight(0xcfe3ff, 0x2a2420, 0.55));
const key = new THREE.DirectionalLight(0xffffff, 2.2);
key.position.set(...(M.keyLight || [-2.2, 4.5, -2.6])); key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -2, right: 2, top: 3, bottom: -1, near: 1, far: 12 });
key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; scene.add(key);
const rim = new THREE.DirectionalLight(0x9fd4ff, 1.4); rim.position.set(2.5, 2.5, 3); scene.add(rim);
const fill = new THREE.DirectionalLight(0xffe2c8, 0.7); fill.position.set(3, 1.5, -2); scene.add(fill);
function tileTex() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
  g.fillStyle = '#1b1d20'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) { const v = 150 + Math.random() * 60 | 0; g.fillStyle = `rgba(${v},${v},${v},${Math.random() * .09})`; g.fillRect(Math.random() * 512, Math.random() * 512, 2, 2); }
  g.strokeStyle = 'rgba(0,0,0,.65)'; g.lineWidth = 4; g.strokeRect(0, 0, 512, 512);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(12, 12); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const floor = new THREE.Mesh(new THREE.CircleGeometry(9, 64), new THREE.MeshStandardMaterial({ map: tileTex(), roughness: 0.92 }));
floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

// ---------- load anatomy ----------
const lp = document.getElementById('lp');
async function loadBin(url) {
  const res = await fetch(url);
  const total = +res.headers.get('content-length') || 3.3e6;
  const reader = res.body.getReader(); const chunks = []; let got = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; chunks.push(value); got += value.length; lp.style.width = Math.min(100, got / total * 100) + '%'; }
  let blob = new Blob(chunks);
  if (url.endsWith('.txt')) { const s = (await blob.text()).trim(); const b = atob(s); const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); blob = new Blob([u]); }
  const head = new Uint8Array(await blob.slice(0, 2).arrayBuffer());
  if (head[0] === 0x1f && head[1] === 0x8b) blob = await new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).blob();
  return blob.arrayBuffer();
}
const buf = await loadBin(window.BODY_URL || './body.bin.gz');
const hlen = new DataView(buf).getUint32(0, true);
const header = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hlen)));
const base = Math.ceil((4 + hlen) / 4) * 4;

const J = {}; const bones = [];
for (const j of header.joints) { const b = new THREE.Bone(); b.name = j.name; J[j.name] = { bone: b, rest: new THREE.Vector3(...j.pos), parent: j.parent }; bones.push(b); }
for (const j of header.joints) { const o = J[j.name]; if (j.parent) { J[j.parent].bone.add(o.bone); o.bone.position.copy(o.rest).sub(J[j.parent].rest); } else o.bone.position.copy(o.rest); }
const rig = new THREE.Group(); scene.add(rig); rig.add(J.ROOT.bone); rig.updateMatrixWorld(true);
const skeleton = new THREE.Skeleton(bones);

function ghostSkin() {
  const m = new THREE.MeshStandardMaterial({ color: 0xe9b79b, roughness: 0.55, transparent: true, depthWrite: false });
  m.userData.u = { uFade: { value: 1 } };
  m.onBeforeCompile = s => {
    s.uniforms.uFade = m.userData.u.uFade;
    s.fragmentShader = 'uniform float uFade;\n' + s.fragmentShader.replace('#include <dithering_fragment>',
      `#include <dithering_fragment>
       float fr = 1.0 - abs(dot(normalize(normal), normalize(vViewPosition)));
       gl_FragColor.a = (0.05 + 0.55 * pow(fr, 2.2)) * uFade;`);
  };
  return m;
}
const MAT = {
  skin: ghostSkin(),
  bones: new THREE.MeshStandardMaterial({ color: 0xe6dcc6, roughness: 0.62 }),
  muscles: new THREE.MeshStandardMaterial({ color: 0x9b3d33, roughness: 0.5, transparent: true, opacity: 1 }),
};
const priMat = new THREE.MeshStandardMaterial({ color: 0xff3324, emissive: 0xff1a0a, emissiveIntensity: 0.5, roughness: 0.38 });
const secMat = new THREE.MeshStandardMaterial({ color: 0xf2a33a, emissive: 0xff8a00, emissiveIntensity: 0.25, roughness: 0.42 });
const matFor = name => {
  if (M.primary.includes(name)) return priMat;
  if (M.secondary.includes(name)) return secMat;
  return MAT[name] || MAT.muscles;
};
const meshes = {};
for (const g of header.groups) {
  const geo = new THREE.BufferGeometry();
  const q = new Uint16Array(buf, base + g.pos, g.nv * 3), P = new Float32Array(g.nv * 3);
  for (let i = 0; i < g.nv * 3; i++) P[i] = g.qlo[i % 3] + q[i] * g.qsc[i % 3];
  geo.setAttribute('position', new THREE.BufferAttribute(P, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(buf, base + g.nrm, g.nv * 3), 3, true));
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(buf, base + g.si, g.nv * 4), 4));
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(buf, base + g.sw, g.nv * 4), 4, true));
  geo.setIndex(new THREE.BufferAttribute(g.itype === 'u16' ? new Uint16Array(buf, base + g.idx, g.ni) : new Uint32Array(buf, base + g.idx, g.ni), 1));
  const m = new THREE.SkinnedMesh(geo, matFor(g.name));
  m.frustumCulled = false; m.castShadow = g.name !== 'skin'; m.receiveShadow = g.name !== 'skin';
  if (g.name === 'skin') m.renderOrder = 10;
  rig.add(m); m.bind(skeleton, new THREE.Matrix4()); meshes[g.name] = m;
}

// ---------- posing ----------
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const qAxis = (ax, a) => new THREE.Quaternion().setFromAxisAngle(ax, a);
const X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1), D = Math.PI / 180;
const rest = n => J[n].rest;
function basis(u, a) { const U = u.clone().normalize(); const A = a.clone().sub(U.clone().multiplyScalar(a.dot(U))).normalize(); return new THREE.Matrix4().makeBasis(U, A, new THREE.Vector3().crossVectors(U, A)); }
function alignQ(u0, a0, u1, a1) { const M0 = basis(u0, a0), M1 = basis(u1, a1); return new THREE.Quaternion().setFromRotationMatrix(M1.multiply(M0.transpose())); }
const grip0 = {}, lenA = {}, lenB = {}, hinge0 = {}, f0 = {};
for (const s of 'RL') {
  const wr = rest(s + 'HAND'), mcp = rest(s + 'FING');
  grip0[s] = mcp.clone().add(mcp.clone().sub(wr).multiplyScalar(0.12)).add(V(0, 0, 0.02));
  lenA[s] = rest(s + 'UA').distanceTo(rest(s + 'FA')); lenB[s] = rest(s + 'FA').distanceTo(grip0[s]);
  hinge0[s] = new THREE.Vector3().crossVectors(rest(s + 'FA').clone().sub(rest(s + 'UA')).normalize(), Z).normalize();
  f0[s] = grip0[s].clone().sub(rest(s + 'FA')).normalize();
}
const W = {};
const setW = (n, q, p) => { W[n] = { q, p }; };
const childPos = (parent, child) => W[parent].p.clone().add(rest(child).clone().sub(rest(parent)).applyQuaternion(W[parent].q));
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

// P: {lean, elev, retr, target(s,sg,S), pole(sg), palm(sg), curl, hipFlex, thighAbd, kneeFlex, shinAbd, foot(sg,qShin)}
function poseBody(P) {
  const qRoot = qAxis(X, -P.lean * D);
  setW('ROOT', qRoot, rest('ROOT').clone());
  for (const s of 'RL') {
    const sg = s === 'R' ? -1 : 1;
    const qg = qRoot.clone().multiply(qAxis(Y, sg * P.retr * D)).multiply(qAxis(Z, sg * P.elev * D));
    setW(s + 'GIR', qg, childPos('ROOT', s + 'GIR'));
    const S = childPos(s + 'GIR', s + 'UA');
    const G = P.target(s, sg, S);
    const a = lenA[s], b = lenB[s];
    let d = G.distanceTo(S); const dir = G.clone().sub(S).normalize();
    d = Math.min(d, (a + b) * 0.995);
    const cosA = THREE.MathUtils.clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1);
    const pole = P.pole(sg);
    const pp = pole.sub(dir.clone().multiplyScalar(pole.dot(dir))).normalize();
    const E = S.clone().add(dir.clone().multiplyScalar(a * cosA)).add(pp.clone().multiplyScalar(a * Math.sqrt(1 - cosA * cosA)));
    const Gc = S.clone().add(dir.clone().multiplyScalar(d));
    const u0 = rest(s + 'FA').clone().sub(rest(s + 'UA')).normalize();
    const u1 = E.clone().sub(S).normalize(), f1 = Gc.clone().sub(E).normalize();
    let a1 = new THREE.Vector3().crossVectors(u1, f1);
    if (a1.lengthSq() < 1e-4) a1 = new THREE.Vector3().crossVectors(u1, pp.clone().negate());
    a1.normalize();
    setW(s + 'UA', alignQ(u0, hinge0[s], u1, a1), S);
    let qf = alignQ(f0[s], hinge0[s], f1, a1);
    const n = Z.clone().applyQuaternion(qf), t = P.palm(sg);
    const np = n.sub(f1.clone().multiplyScalar(n.dot(f1))).normalize(), tp = t.sub(f1.clone().multiplyScalar(t.dot(f1))).normalize();
    qf = qAxis(f1, Math.atan2(new THREE.Vector3().crossVectors(np, tp).dot(f1), np.dot(tp))).multiply(qf);
    setW(s + 'FA', qf, childPos(s + 'UA', s + 'FA'));
    setW(s + 'HAND', qf.clone(), childPos(s + 'FA', s + 'HAND'));
    setW(s + 'FING', qAxis(hinge0[s].clone().applyQuaternion(qf), P.curl * D).multiply(qf.clone()), childPos(s + 'HAND', s + 'FING'));
    const qt = qAxis(Y, sg * P.thighAbd * D).multiply(qAxis(X, -P.hipFlex * D));
    setW(s + 'TH', qt, childPos('ROOT', s + 'TH'));
    const qs = qAxis(Y, sg * P.shinAbd * D).multiply(qAxis(X, -(P.hipFlex - P.kneeFlex) * D));
    setW(s + 'SH', qs, childPos(s + 'TH', s + 'SH'));
    setW(s + 'FOOT', P.foot(sg, qs), childPos(s + 'SH', s + 'FOOT'));
  }
  for (const n in J) { const o = J[n]; o.bone.quaternion.copy(o.parent ? W[o.parent].q.clone().invert().multiply(W[n].q) : W[n].q); }
}

// ---------- machine kit ----------
const mats = {
  steel: new THREE.MeshStandardMaterial({ color: 0x2a2e35, metalness: 0.65, roughness: 0.38 }),
  steelHi: new THREE.MeshStandardMaterial({ color: 0x3a404a, metalness: 0.7, roughness: 0.3 }),
  chrome: new THREE.MeshStandardMaterial({ color: 0xdfe5ec, metalness: 1, roughness: 0.16 }),
  leather: new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.55, metalness: 0.05 }),
  plate: new THREE.MeshStandardMaterial({ color: 0x1e2126, metalness: 0.5, roughness: 0.45 }),
  accent: new THREE.MeshStandardMaterial({ color: 0xd8432f, metalness: 0.3, roughness: 0.45 }),
  rubber: new THREE.MeshStandardMaterial({ color: 0x0f1012, roughness: 0.85 }),
  cable: new THREE.MeshStandardMaterial({ color: 0x111316, roughness: 0.5, metalness: 0.4 }),
};
const machine = new THREE.Group(); scene.add(machine);
const shadowy = m => { m.castShadow = true; m.receiveShadow = true; return m; };
const kit = {
  THREE, V, X, Y, Z, D, mats, machine, ease, qAxis,
  box(w, h, d, mat, x, y, z, r = 0.012, parent = machine) { const m = shadowy(new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), mat)); m.position.set(x, y, z); parent.add(m); return m; },
  tubeY(x, y0, y1, z, s = 0.075, mat = mats.steel) { return kit.box(s, Math.abs(y1 - y0), s, mat, x, (y0 + y1) / 2, z); },
  tubeZ(x, y, z0, z1, s = 0.075, mat = mats.steel) { return kit.box(s, s, Math.abs(z1 - z0), mat, x, y, (z0 + z1) / 2); },
  tubeX(x0, x1, y, z, s = 0.075, mat = mats.steel) { return kit.box(Math.abs(x1 - x0), s, s, mat, (x0 + x1) / 2, y, z); },
  cyl(r, h, mat, seg = 32) { return shadowy(new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), mat)); },
  seg() { const m = kit.cyl(0.0045, 1, mats.cable, 8); machine.add(m); return m; },
  setSeg(m, a, b) { const d = b.clone().sub(a); m.position.copy(a).add(b).multiplyScalar(0.5); m.scale.set(1, d.length(), 1); m.quaternion.setFromUnitVectors(Y, d.normalize()); },
  pulley(x, y, z, axis = 'x') {
    const g = new THREE.Group(); g.position.set(x, y, z);
    const w = shadowy(new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.016, 12, 32), mats.chrome));
    const hub = kit.cyl(0.03, 0.05, mats.steelHi, 20);
    if (axis === 'x') { w.rotation.y = Math.PI / 2; hub.rotation.z = Math.PI / 2; } else { hub.rotation.x = Math.PI / 2; }
    g.add(w, hub); machine.add(g); return g;
  },
  stack(x, z, yTop, n = 14) { // weight-stack tower; returns {lift(dy), topY()}
    for (const dx of [-0.2, 0.2]) kit.tubeY(x + dx, 0.06, yTop, z, 0.085);
    kit.tubeX(x - 0.24, x + 0.24, yTop, z, 0.09); kit.tubeX(x - 0.24, x + 0.24, 0.1, z, 0.07);
    for (const dx of [-0.07, 0.07]) { const c = kit.cyl(0.011, yTop - 0.14, mats.chrome, 16); c.position.set(x + dx, (yTop + 0.14) / 2, z); machine.add(c); }
    const plates = [];
    for (let i = 0; i < n; i++) { const p = kit.box(0.3, 0.026, 0.15, mats.plate, x, 0.14 + i * 0.03, z, 0.006); plates.push(p); kit.box(0.02, 0.016, 0.004, i % 2 ? mats.steelHi : mats.accent, 0.12, 0, -0.076, 0.002, p); }
    const top = kit.box(0.32, 0.04, 0.16, mats.steelHi, x, 0.14 + n * 0.03 + 0.01, z, 0.008);
    const rod = kit.cyl(0.008, 0.36, mats.chrome, 12); rod.position.set(x, 0.14 + n * 0.03 - 0.16, z); machine.add(rod);
    const lifted = [top, rod, ...plates.slice(Math.floor(n * 0.45))]; lifted.forEach(m => m.userData.y0 = m.position.y);
    return { lift: dy => lifted.forEach(m => m.position.y = m.userData.y0 + dy), top };
  },
};
const core = { THREE, W, J, rest, childPos, poseBody, rig, kit, lenA, lenB, V, D, ease, meshes };
M.init(core);

// ---------- labels ----------
const svg = document.getElementById('lines'), labelsDiv = document.getElementById('labels');
const LBL = M.labels.map(L => ({ ...L }));
for (const L of LBL) {
  const geo = meshes[L.g].geometry, pos = geo.attributes.position, n = pos.count;
  const c = V(0, 0, 0); let k = 0; const v = V(0, 0, 0);
  for (let i = 0; i < n; i++) { v.fromBufferAttribute(pos, i); if ((v.x < 0) === (L.side === 'R')) { c.add(v); k++; } }
  c.divideScalar(k);
  let best = -1, bestS = -1e9;
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(pos, i); if ((v.x < 0) !== (L.side === 'R')) continue;
    const dxy = Math.hypot(v.x - c.x, v.y - c.y), dyz = Math.hypot(v.y - c.y, v.z - c.z), dxyv = Math.hypot(v.x - c.x, v.y - c.y);
    const sc = L.surf === 'back' ? -v.z - dxy * 3 : L.surf === 'front' ? v.z - dxyv * 3 : L.surf === 'med' ? -Math.abs(v.x) + v.z * 0.5 - dyz * 3 : Math.abs(v.x) - dyz * 3;
    if (sc > bestS) { bestS = sc; best = i; }
  }
  L.vi = best;
  L.el = document.createElement('div'); L.el.className = 'lbl ' + L.cls;
  L.el.innerHTML = `<b>${L.he}</b><small>${L.en}</small>`; labelsDiv.appendChild(L.el);
  const col = L.cls === 'pri' ? '#ff5146' : '#ffb321';
  L.line = document.createElementNS('http://www.w3.org/2000/svg', 'line'); L.line.setAttribute('stroke', col); L.line.setAttribute('stroke-width', RECORD ? 2.5 : 1.6);
  L.dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); L.dot.setAttribute('r', RECORD ? 6 : 4); L.dot.setAttribute('fill', col);
  svg.append(L.line, L.dot);
}
let labelsOn = true;
function updateLabels(w, h, alphaOf = () => 1) {
  const tmp = V(0, 0, 0);
  for (const L of LBL) {
    let a = labelsOn ? alphaOf(L) : 0;
    const m = meshes[L.g]; m.getVertexPosition(L.vi, tmp); tmp.applyMatrix4(m.matrixWorld);
    tmp.project(camera); L.scr = { x: tmp.x, y: tmp.y };
    if (L.dupOf !== undefined) { const o = LBL[L.dupOf].scr; if (w < 760 || (o && Math.hypot((tmp.x - o.x) * w, (tmp.y - o.y) * h) < 140)) a = 0; }
    const x = (tmp.x * .5 + .5) * w, y = (-tmp.y * .5 + .5) * h;
    const sc = RECORD ? 1.5 : (w < 760 ? 0.6 : 1);
    let ox = L.off[0] * sc; const oy = L.off[1] * sc;
    if ((x < w / 2) !== (ox < 0)) ox = -ox;
    const lx = THREE.MathUtils.clamp(x + ox, 90, w - 90), ly = THREE.MathUtils.clamp(y + oy, RECORD ? 170 : 40, h - (RECORD ? 190 : 40));
    L.el.style.left = lx + 'px'; L.el.style.top = ly + 'px'; L.el.style.opacity = a;
    for (const [k, val] of [['x1', x], ['y1', y], ['x2', lx], ['y2', ly], ['opacity', a]]) L.line.setAttribute(k, val);
    L.dot.setAttribute('cx', x); L.dot.setAttribute('cy', y); L.dot.setAttribute('opacity', a);
  }
}

// ---------- animation ----------
const CYCLE = M.phases.reduce((s, p) => s + p.d, 0);
function phaseAt(t) {
  let u = ((t % CYCLE) + CYCLE) % CYCLE;
  for (const ph of M.phases) { if (u < ph.d) return { p: ph.p0 + (ph.p1 - ph.p0) * ease(u / ph.d), act: ph.act, name: ph.name }; u -= ph.d; }
  const l = M.phases[M.phases.length - 1]; return { p: l.p1, act: l.act, name: l.name };
}
let actSm = 0.2;
function applyFrame(t, dt) {
  const ph = phaseAt(t);
  poseBody(M.params(ph.p));
  if (dt) actSm += (ph.act - actSm) * Math.min(1, dt * 6);
  const pulse = 0.5 + 0.5 * Math.sin(t * 9);
  priMat.emissiveIntensity = 0.2 + actSm * (0.9 + 0.35 * pulse);
  secMat.emissiveIntensity = 0.08 + actSm * 0.4;
  M.update(ph.p, core);
  return { ph };
}

// ---------- UI ----------
const layer = { skin: true, muscles: true, bones: true }; let focus = false;
function applyLayers() {
  meshes.skin.visible = layer.skin; meshes.bones.visible = layer.bones;
  for (const k in meshes) if (meshes[k].material === MAT.muscles) meshes[k].visible = layer.muscles;
  MAT.muscles.opacity = focus ? 0.16 : 1; MAT.muscles.depthWrite = !focus; MAT.muscles.color.set(focus ? 0x6e4a46 : 0x9b3d33);
}
document.querySelectorAll('[data-l]').forEach(b => b.onclick = () => { const k = b.dataset.l; layer[k] = !layer[k]; b.classList.toggle('on', layer[k]); applyLayers(); });
document.getElementById('focus').onclick = e => { focus = !focus; e.target.classList.toggle('on', focus); applyLayers(); };
document.getElementById('lblBtn').onclick = e => { labelsOn = !labelsOn; e.target.classList.toggle('on', labelsOn); };
const target0 = M.camTarget.clone();
let tween = null;
function goView(k) { tween = { from: camera.position.clone(), to: target0.clone().add(M.views[k]), t: 0 }; }
document.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { controls.autoRotate = false; document.getElementById('orbit').classList.remove('on'); goView(b.dataset.v); });
document.getElementById('orbit').onclick = e => { controls.autoRotate = !controls.autoRotate; e.target.classList.toggle('on', controls.autoRotate); };
let playing = true, speed = 1;
document.getElementById('play').onclick = e => { playing = !playing; e.target.textContent = playing ? '⏸ השהה' : '▶ נגן'; };
document.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { speed = +b.dataset.s; document.querySelectorAll('[data-s]').forEach(x => x.classList.toggle('on', x === b)); });
document.getElementById('toggle').onclick = () => document.getElementById('panel').classList.toggle('hide');
if (innerWidth < 760) document.getElementById('panel').classList.add('hide');
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); svg.setAttribute('viewBox', `0 0 ${w} ${h}`); }
addEventListener('resize', resize); resize();
controls.target.copy(target0); camera.position.copy(target0).add(M.views[M.startView]);
controls.autoRotate = true; controls.autoRotateSpeed = 0.55;
applyLayers();
const face = setupFace({ THREE, meshes, rig, skeleton, goFace: () => {
  if (RECORD) return;
  rig.updateMatrixWorld(true);
  const head = J.ROOT.bone.localToWorld(V(0, 1.53 - rest('ROOT').y, 0.12 - rest('ROOT').z));
  const fwd = V(0, 0, 1).applyQuaternion(J.ROOT.bone.getWorldQuaternion(new THREE.Quaternion()));
  controls.autoRotate = false; document.getElementById('orbit').classList.remove('on');
  controls.target.copy(head);
  tween = { from: camera.position.clone(), to: head.clone().add(fwd.multiplyScalar(0.75)).add(V(-0.12, 0.04, 0)), t: 0 };
} });
setupBmi();
document.getElementById('loading').remove();

const phaseTxt = document.getElementById('phaseTxt'), actEl = document.getElementById('act');
if (!RECORD) {
  let simT = 0, last = performance.now();
  renderer.setAnimationLoop(() => {
    const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (playing) simT += dt * speed;
    const { ph } = applyFrame(simT, playing ? dt * speed : 0.0001);
    phaseTxt.textContent = ph.name; actEl.style.width = (actSm * 100).toFixed(0) + '%';
    if (tween) { tween.t = Math.min(1, tween.t + dt / 1.1); camera.position.lerpVectors(tween.from, tween.to, ease(tween.t)); if (tween.t >= 1) tween = null; }
    controls.update(dt); renderer.render(scene, camera); updateLabels(innerWidth, innerHeight);
  });
} else {
  const F = M.film;
  const rTitle = document.getElementById('rTitle'), rCap = document.getElementById('rCap');
  const rPhTxt = document.getElementById('rPhTxt'), rAct = document.getElementById('rAct'), rPh = document.getElementById('rPh');
  const sm = (a, b, t) => THREE.MathUtils.smoothstep(t, a, b);
  const sph = (r, az, el) => V(r * Math.cos(el) * Math.sin(az), r * Math.sin(el), r * Math.cos(el) * Math.cos(az));
  function camAt(t) {
    const K = F.keys; let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++;
    const a = K[i], b = K[i + 1]; const k = ease(THREE.MathUtils.clamp((t - a[0]) / (b[0] - a[0]), 0, 1));
    const L = j => a[j] + (b[j] - a[j]) * k;
    const tg = target0.clone().add(V(0, L(4), 0));
    camera.position.copy(tg).add(sph(L(1), L(2) * D, L(3) * D)); camera.lookAt(tg);
  }
  window.__DURATION = F.duration;
  window.__renderAt = (t, w, h) => {
    if (w && canvas.width !== w) { renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); svg.setAttribute('viewBox', `0 0 ${w} ${h}`); }
    const simT = Math.max(0, t - 1.0) * 0.95;
    let a = 0.2; for (let s = Math.max(0, simT - 1.5); s <= simT; s += 1 / 30) a += (phaseAt(s).act - a) * 0.2;
    actSm = a;
    const { ph } = applyFrame(simT, 0);
    const end = F.duration;
    MAT.skin.userData.u.uFade.value = 1 - 0.75 * sm(4.2, 6.5, t) + 0.75 * sm(end - 5, end - 3, t);
    focus = t > 5.5 && t < end - 4.5; applyLayers();
    camAt(t);
    rTitle.style.opacity = 1 - sm(3.6, 4.4, t) + sm(end - 4, end - 3, t);
    rTitle.querySelector('p').textContent = t < end / 2 ? 'על איזה שריר המכונה עובדת?' : F.endSub;
    const cap = F.caps.find(c => t >= c[0] && t < c[1]);
    rCap.textContent = cap ? cap[2] : ''; rCap.style.opacity = cap && cap[2] ? Math.min(sm(cap[0], cap[0] + .5, t), 1 - sm(cap[1] - .5, cap[1], t)) : 0;
    rPh.style.opacity = sm(4.5, 5.2, t) * (1 - sm(end - 5, end - 4.4, t));
    rPhTxt.textContent = ph.name; rAct.style.width = (actSm * 100).toFixed(0) + '%';
    renderer.render(scene, camera);
    updateLabels(canvas.clientWidth, canvas.clientHeight, L => F.labelAlpha(L, t, sm));
    return true;
  };
  window.__api = { meshes, MAT, applyFrame, camera, renderer, scene, target0, THREE, J, W };
  window.__ready = true;
}
