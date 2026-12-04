// "הפנים שלי": the student photographs their face and it is projected onto the model's face.
// The photo never leaves the device: it lives in memory, and in localStorage only if the student asks.

// Facial landmarks of the anatomical model (rig space, meters)
const EYE_Y = 1.527, MOUTH_Y = 1.470;
// Where the capture guide asks for the eyes and the mouth (fraction of image height, 3:4 portrait)
const G = { eye: 0.42, mouth: 0.66, cx: 0.5, cy: 0.48, rx: 0.36, ry: 0.37 };
const TW = 384, TH = 512, ASPECT = TW / TH;
const K = (G.mouth - G.eye) / (EYE_Y - MOUTH_Y); // image-height units per meter
const STORE = 'gym3d-face';

export function setupFace({ THREE, meshes, rig, skeleton, goFace }) {
  // ---------- decal mesh built from the skin's face region ----------
  const skin = meshes.skin.geometry;
  const P = skin.attributes.position, N = skin.attributes.normal, SI = skin.attributes.skinIndex, SW = skin.attributes.skinWeight;
  const idx = skin.index.array;
  const map = new Int32Array(P.count).fill(-1);
  const pos = [], uv = [], nrm = [], si = [], sw = [], tri = [];
  const keep = i => {
    const y = P.getY(i), z = P.getZ(i), nz = N.getZ(i);
    return y > 1.395 && y < 1.625 && z > 0.07 && nz > 0.28;
  };
  const vid = i => {
    if (map[i] >= 0) return map[i];
    const nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i), off = 0.0016;
    const x = P.getX(i) + nx * off, y = P.getY(i) + ny * off, z = P.getZ(i) + nz * off;
    pos.push(x, y, z); nrm.push(nx, ny, nz);
    const vImg = G.eye + (EYE_Y - P.getY(i)) * K, uImg = 0.5 + P.getX(i) * K / ASPECT;
    uv.push(uImg, 1 - vImg);
    for (let k = 0; k < 4; k++) { si.push(SI.getComponent(i, k)); sw.push(SW.getComponent(i, k)); }
    return (map[i] = pos.length / 3 - 1);
  };
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t], b = idx[t + 1], c = idx[t + 2];
    if (keep(a) && keep(b) && keep(c)) tri.push(vid(a), vid(b), vid(c));
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  geo.setIndex(tri);

  const texCanvas = document.createElement('canvas'); texCanvas.width = TW; texCanvas.height = TH;
  const tex = new THREE.CanvasTexture(texCanvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  // unlit: the photo already carries its own light and shading, so show its true colours
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const face = new THREE.SkinnedMesh(geo, mat);
  face.frustumCulled = false; face.renderOrder = 11; face.visible = false;
  rig.add(face); face.bind(skeleton, new THREE.Matrix4());

  // ---------- state ----------
  let img = null; const T = { dx: 0, dy: 0, s: 1, rot: 0 };
  function drawTexture() {
    const g = texCanvas.getContext('2d');
    g.clearRect(0, 0, TW, TH);
    if (!img) return;
    drawPhoto(g, TW, TH);
    // feathered oval mask
    g.globalCompositeOperation = 'destination-in';
    g.save(); g.translate(G.cx * TW, G.cy * TH); g.scale(1, (G.ry * TH) / (G.rx * TW));
    const r = G.rx * TW, grd = g.createRadialGradient(0, 0, r * 0.78, 0, 0, r * 1.02);
    grd.addColorStop(0, 'rgba(0,0,0,1)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.beginPath(); g.arc(0, 0, r * 1.05, 0, Math.PI * 2); g.fill(); g.restore();
    g.globalCompositeOperation = 'source-over';
    tex.needsUpdate = true;
  }
  function drawPhoto(g, W, H) {
    // cover-fit the photo into W x H, then apply the student's adjustments
    const sc = Math.max(W / img.width, H / img.height) * T.s;
    g.save(); g.translate(W / 2 + T.dx * W, H / 2 + T.dy * H); g.rotate(T.rot * Math.PI / 180);
    g.drawImage(img, -img.width * sc / 2, -img.height * sc / 2, img.width * sc, img.height * sc); g.restore();
  }
  function apply() { drawTexture(); face.visible = !!img; document.getElementById('faceOff').style.display = img ? '' : 'none'; }

  // ---------- UI ----------
  const modal = document.getElementById('faceModal');
  const video = document.getElementById('faceVideo'), prev = document.getElementById('facePrev');
  const stepCam = document.getElementById('faceStepCam'), stepAdj = document.getElementById('faceStepAdj');
  const fileIn = document.getElementById('faceFile'), remember = document.getElementById('faceRemember');
  const zoom = document.getElementById('faceZoom'), rotIn = document.getElementById('faceRot');
  let stream = null;
  const guideSvg = `<svg viewBox="0 0 300 400" preserveAspectRatio="none" class="guide">
    <ellipse cx="${G.cx * 300}" cy="${G.cy * 400}" rx="${G.rx * 300}" ry="${G.ry * 400}" />
    <line x1="60" x2="240" y1="${G.eye * 400}" y2="${G.eye * 400}" /><text x="150" y="${G.eye * 400 - 8}">עיניים כאן</text>
    <line x1="105" x2="195" y1="${G.mouth * 400}" y2="${G.mouth * 400}" /><text x="150" y="${G.mouth * 400 + 22}">פה כאן</text></svg>`;
  document.querySelectorAll('.guideHost').forEach(h => h.insertAdjacentHTML('beforeend', guideSvg));

  function stopCam() { if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; } }
  async function openCam() {
    modal.classList.add('open'); stepCam.style.display = ''; stepAdj.style.display = 'none';
    const camErr = document.getElementById('faceCamErr'); camErr.style.display = 'none';
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false });
      video.srcObject = stream; await video.play(); video.parentElement.style.display = '';
      document.getElementById('faceSnap').style.display = '';
    } catch (e) {
      video.parentElement.style.display = 'none'; document.getElementById('faceSnap').style.display = 'none'; camErr.style.display = '';
    }
  }
  function close() { stopCam(); modal.classList.remove('open'); }
  function toAdjust(source) {
    // keep a 3:4 crop around the center at a sensible size
    const c = document.createElement('canvas'); c.width = 600; c.height = 800;
    const g = c.getContext('2d'), sw = source.videoWidth || source.width, sh = source.videoHeight || source.height;
    const sc = Math.max(600 / sw, 800 / sh);
    g.drawImage(source, (600 - sw * sc) / 2, (800 - sh * sc) / 2, sw * sc, sh * sc);
    const im = new Image(); im.onload = () => { img = im; Object.assign(T, { dx: 0, dy: 0, s: 1, rot: 0 }); zoom.value = 1; rotIn.value = 0; showAdjust(); };
    im.src = c.toDataURL('image/jpeg', 0.9);
    stopCam();
  }
  function showAdjust() {
    stepCam.style.display = 'none'; stepAdj.style.display = '';
    drawPrev(); apply(); goFace();
  }
  function drawPrev() {
    const g = prev.getContext('2d'); g.clearRect(0, 0, prev.width, prev.height); if (img) drawPhoto(g, prev.width, prev.height);
  }
  function changed() { drawPrev(); drawTexture(); }
  document.getElementById('faceSnap').onclick = () => toAdjust(video);
  document.getElementById('facePick').onclick = () => fileIn.click();
  fileIn.onchange = () => {
    const f = fileIn.files && fileIn.files[0]; if (!f) return;
    const im = new Image(); im.onload = () => { toAdjust(im); URL.revokeObjectURL(im.src); }; im.src = URL.createObjectURL(f); fileIn.value = '';
  };
  zoom.oninput = () => { T.s = +zoom.value; changed(); };
  rotIn.oninput = () => { T.rot = +rotIn.value; changed(); };
  // drag to move
  let drag = null;
  prev.onpointerdown = e => { drag = { x: e.clientX, y: e.clientY, dx: T.dx, dy: T.dy }; prev.setPointerCapture(e.pointerId); };
  prev.onpointermove = e => { if (!drag) return; const r = prev.getBoundingClientRect();
    T.dx = drag.dx + (e.clientX - drag.x) / r.width; T.dy = drag.dy + (e.clientY - drag.y) / r.height; changed(); };
  prev.onpointerup = prev.onpointercancel = () => { drag = null; };
  document.getElementById('faceRetake').onclick = openCam;
  document.getElementById('faceDone').onclick = () => {
    try {
      if (remember.checked && img) localStorage.setItem(STORE, JSON.stringify({ src: img.src, T }));
      else localStorage.removeItem(STORE);
    } catch (e) { /* storage unavailable */ }
    close();
  };
  document.getElementById('faceCancel').onclick = close;
  document.getElementById('faceCancel2').onclick = close;
  document.getElementById('faceBtn').onclick = openCam;
  document.getElementById('faceOff').onclick = () => { img = null; apply(); try { localStorage.removeItem(STORE); } catch (e) { } };

  // restore only if the student chose "remember on this device"
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) || 'null');
    if (saved && saved.src) { const im = new Image(); im.onload = () => { img = im; Object.assign(T, saved.T || {}); zoom.value = T.s; rotIn.value = T.rot; remember.checked = true; apply(); }; im.src = saved.src; }
  } catch (e) { }
  apply();
  return { mesh: face, setFade: f => { mat.opacity = f; } };
}
