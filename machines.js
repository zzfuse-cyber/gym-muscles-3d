// Machine definitions. Each machine: pose params per phase p (0..1), machine geometry, labels, film script.
// Coordinates: rig-space = anatomy space (meters, y up, person faces +z). World = rig-space + (0, rig.y, 0).

const palmFwd = (V) => () => V(0, 0.15, 1);

// ---------------------------------------------------------------- Lat pulldown
const pulldown = {
  id: 'pulldown', title: 'פולי עליון', en: 'Lat Pulldown',
  targetHe: 'הרחב הגבי', targetEn: 'Latissimus dorsi',
  secondaryHe: ['המעגלי הגדול', 'המעוינים', 'הטרפז (אמצעי/תחתון)', 'הדלתא האחורי', 'הדו־ראשי הזרועי', 'הזרועי'],
  movement: 'הורדת הזרועות מלמעלה אל הגוף (קירוב ויישור בכתף) יחד עם כיפוף המרפקים.',
  tips: ['יושבים זקוף, ברכיים מתחת לכריות.', 'אחיזה רחבה, כפות ידיים קדימה.', 'מושכים את המוט אל החזה העליון ולא מאחורי הראש.',
    'המרפקים יורדים למטה ולאחור, השכמות "נכנסות לכיס".', 'חוזרים למעלה לאט ובשליטה.'],
  primary: ['lat'], secondary: ['teres', 'biceps', 'brachialis', 'rhomboid', 'trap', 'deltpost', 'brachiorad'],
  labels: [
    { g: 'lat', side: 'R', cls: 'pri', he: 'הרחב הגבי', en: 'Latissimus dorsi', off: [-230, 70], surf: 'back' },
    { g: 'lat', side: 'L', cls: 'pri', he: 'הרחב הגבי', en: 'Latissimus dorsi', off: [220, 90], surf: 'back', dupOf: 0 },
    { g: 'teres', side: 'R', cls: 'sec', he: 'המעגלי הגדול', en: 'Teres major', off: [-210, -60], surf: 'back' },
    { g: 'rhomboid', side: 'L', cls: 'sec', he: 'המעוינים', en: 'Rhomboids', off: [210, -100], surf: 'back' },
    { g: 'biceps', side: 'L', cls: 'sec', he: 'הדו־ראשי', en: 'Biceps brachii', off: [180, -20], surf: 'lat' },
  ],
  phases: [
    { d: 1.4, p0: 0, p1: 1, act: 1, name: 'משיכה – כיווץ' },
    { d: 0.4, p0: 1, p1: 1, act: 0.9, name: 'החזקה' },
    { d: 2.2, p0: 1, p1: 0, act: 0.55, name: 'חזרה מבוקרת' },
    { d: 0.4, p0: 0, p1: 0, act: 0.18, name: 'מתיחה למעלה' },
  ],
  startView: 'back',
  init(c) {
    const { V, kit, rig, childPos, W, ease } = c; const k = kit, m = k.mats;
    const BAR = this.BAR = { z: 0.205, half: 0.37, yTop: 2.0, yBot: 1.0 };
    this.barY = p => BAR.yTop + (BAR.yBot - BAR.yTop) * ease(p);
    c.poseBody(this.params(0));
    const S = childPos('LGIR', 'LUA'); const a = c.lenA.L + c.lenB.L;
    const dx = BAR.half - S.x, dz = BAR.z - S.z;
    BAR.yTop = S.y + Math.sqrt(Math.max(0.01, (a * 0.975) ** 2 - dx * dx - dz * dz));
    c.poseBody(this.params(1)); BAR.yBot = childPos('LGIR', 'LUA').y - 0.045;
    c.poseBody(this.params(0));
    const soleY = Math.min(W.RFOOT.p.y, W.LFOOT.p.y) - 0.062;
    rig.position.y = -soleY;
    const hipW = W.ROOT.p.clone().add(rig.position), kneeW = W.LSH.p.clone().add(rig.position);
    this.camTarget = V(0, hipW.y + 0.42, 0.2);
    this.views = { back: V(-1.25, 2.0, -2.6), side: V(-3.0, 1.75, 0.35), front: V(1.0, 1.75, 3.1) };
    const yBarTopW = this.yBarTopW = BAR.yTop - soleY;
    const seatTop = hipW.y - 0.105, zSeat = hipW.z - 0.02;
    const zStack = 0.95, yFrameTop = yBarTopW + 0.62;
    k.tubeZ(0, 0.04, -0.45, zStack + 0.32, 0.08);
    k.tubeX(-0.38, 0.38, 0.03, -0.42, 0.06); k.tubeX(-0.42, 0.42, 0.03, zStack, 0.06);
    for (const x of [-0.38, 0.38]) k.box(0.1, 0.02, 0.1, m.rubber, x, 0.01, -0.42);
    k.tubeY(0, 0.06, seatTop - 0.07, zSeat, 0.07);
    k.box(0.13, 0.03, 0.2, m.steelHi, 0, seatTop - 0.075, zSeat);
    k.box(0.44, 0.075, 0.38, m.leather, 0, seatTop - 0.0375, zSeat + 0.02, 0.03);
    const zPad = kneeW.z - 0.075, yPad = kneeW.y + 0.098;
    k.tubeY(0, 0.06, yPad - 0.05, zPad + 0.14, 0.065); k.tubeZ(0, yPad - 0.05, zPad, zPad + 0.14, 0.055);
    k.tubeX(-0.25, 0.25, yPad, zPad, 0.035, m.chrome);
    for (const x of [-0.13, 0.13]) { const cy = k.cyl(0.058, 0.2, m.leather); cy.rotation.z = Math.PI / 2; cy.position.set(x, yPad, zPad); k.machine.add(cy); }
    this.stack = k.stack(0, zStack, yFrameTop);
    k.tubeZ(0, yFrameTop, BAR.z - 0.06, zStack + 0.04, 0.085);
    k.box(0.24, 0.02, 0.32, m.accent, 0, yFrameTop + 0.055, (BAR.z + zStack) / 2, 0.006);
    this.pF = k.pulley(0, yFrameTop - 0.1, BAR.z); this.pB = k.pulley(0, yFrameTop - 0.1, zStack - 0.02);
    this.cab = [k.seg(), k.seg(), k.seg()];
    const T = c.THREE; const bar = this.bar = new T.Group(); k.machine.add(bar);
    const curve = new T.CatmullRomCurve3([V(-0.62, -0.1, 0), V(-0.5, -0.035, 0), V(-0.4, -0.006, 0), V(0, 0, 0), V(0.4, -0.006, 0), V(0.5, -0.035, 0), V(0.62, -0.1, 0)]);
    const tube = new T.Mesh(new T.TubeGeometry(curve, 80, 0.0145, 16), m.chrome); tube.castShadow = true; bar.add(tube);
    for (const sx of [-1, 1]) {
      const g = k.cyl(0.019, 0.17, m.rubber, 20); g.rotation.z = Math.PI / 2 + sx * 0.06; g.position.set(sx * 0.37, -0.004, 0); bar.add(g);
      const cap = k.cyl(0.02, 0.02, m.steelHi, 16); cap.position.set(sx * 0.62, -0.1, 0); cap.rotation.z = sx * 0.55; bar.add(cap);
    }
    const hook = new T.Mesh(new T.TorusGeometry(0.022, 0.006, 8, 20), m.chrome); hook.position.y = 0.03; bar.add(hook);
    this.rigY = rig.position.y;
  },
  params(p) {
    const BAR = this.BAR, V = this._V;
    return {
      lean: 5 + 7 * p, elev: (1 - p) * 20 - p * 5, retr: p * 13,
      target: (s, sg) => V(sg * BAR.half, this.barY(p), BAR.z),
      pole: sg => V(sg * 0.75, -1, -0.45), palm: () => V(0, 0.15, 1), curl: 85,
      hipFlex: 86, thighAbd: 11, kneeFlex: 77, shinAbd: 6, foot: sg => this._qAxis(this._Y, sg * 12 * this._D),
    };
  },
  update(p, c) {
    const V = c.V, y = this.barY(p) + this.rigY, z = this.BAR.z;
    this.bar.position.set(0, y, z);
    this.stack.lift((this.yBarTopW - y) * 0.5);
    const pF = this.pF.position, pB = this.pB.position, k = c.kit;
    k.setSeg(this.cab[0], V(0, y + 0.03, z), V(0, pF.y - 0.066, z));
    k.setSeg(this.cab[1], V(0, pF.y + 0.066, z), V(0, pB.y + 0.066, pB.z));
    k.setSeg(this.cab[2], V(0, pB.y - 0.066, pB.z), V(0, this.stack.top.position.y + 0.02, pB.z));
  },
  film: {
    duration: 28, endSub: 'שריר מטרה: הרחב הגבי',
    keys: [[0, 3.6, 35, 12, 0], [4.5, 3.0, 150, 14, 0.05], [10.5, 2.15, 200, 16, 0.12], [16.5, 2.3, 145, 10, 0.12],
      [17.5, 2.9, 268, 6, 0.02], [22.5, 2.8, 290, 8, 0.02], [24, 3.3, 200, 14, 0], [28, 3.4, 160, 16, 0]],
    caps: [[4.6, 10.5, 'שריר המטרה: הרחב הגבי – משיכת הזרועות למטה ולאחור'], [11, 16.5, 'שרירים משניים: המעגלי הגדול, המעוינים והדו־ראשי'],
      [17, 22.5, 'המרפקים יורדים למטה ולאחור • המוט אל החזה העליון'], [23, 28, 'חוזרים למעלה לאט ובשליטה']],
    labelAlpha: (L, t, sm) => L.cls === 'pri' ? sm(5.5, 6.3, t) * (1 - sm(23, 23.6, t)) : sm(11, 11.8, t) * (1 - sm(16.6, 17.2, t)),
  },
};

// ---------------------------------------------------------------- Leg extension
const legext = {
  id: 'legext', title: 'פשיטת ברכיים', en: 'Leg Extension',
  targetHe: 'הארבע־ראשי הירכי', targetEn: 'Quadriceps femoris',
  secondaryHe: [],
  movement: 'יישור הברך מכיפוף של 90° עד כמעט ישרה. ארבעת ראשי השריר בחזית הירך מתכווצים יחד.',
  tips: ['ציר המכונה בקו אחד עם מפרק הברך.', 'הכרית נשענת על השוק, מעט מעל הקרסול.', 'גב צמוד למשענת, אוחזים בידיות שבצדדים.',
    'מיישרים עד הסוף בלי "לנעול" את הברך בכוח.', 'מורידים לאט, בלי לתת למשקולות להיחבט.'],
  primary: ['rectfem', 'vastlat', 'vastmed', 'vastint'], secondary: [],
  labels: [
    { g: 'rectfem', side: 'R', cls: 'pri', he: 'הישר הירכי', en: 'Rectus femoris', off: [-230, -60], surf: 'front' },
    { g: 'vastlat', side: 'R', cls: 'pri', he: 'המרחב הצידי', en: 'Vastus lateralis', off: [-220, 80], surf: 'lat' },
    { g: 'vastmed', side: 'L', cls: 'pri', he: 'המרחב הפנימי', en: 'Vastus medialis', off: [220, 70], surf: 'med' },
  ],
  phases: [
    { d: 1.3, p0: 0, p1: 1, act: 1, name: 'יישור – כיווץ' },
    { d: 0.5, p0: 1, p1: 1, act: 1, name: 'החזקה למעלה' },
    { d: 2.2, p0: 1, p1: 0, act: 0.55, name: 'הורדה מבוקרת' },
    { d: 0.5, p0: 0, p1: 0, act: 0.15, name: 'מנוחה למטה' },
  ],
  startView: 'front',
  keyLight: [-2.4, 4.6, 2.2],
  init(c) {
    const { V, kit, rig, W, ease } = c; const k = kit, m = k.mats, T = c.THREE;
    this.knee = p => 92 - 84 * ease(p);
    const seatTop = 0.52;
    c.poseBody(this.params(0));
    rig.position.y = seatTop + 0.105 - W.ROOT.p.y;
    const ry = this.rigY = rig.position.y;
    const hipW = W.ROOT.p.clone().add(rig.position), kneeW = W.RSH.p.clone().add(rig.position);
    this.kneeW = kneeW;
    this.camTarget = V(0, seatTop + 0.22, hipW.z + 0.22);
    this.views = { front: V(-1.5, 0.75, 2.4), side: V(-2.9, 0.45, 0.25), back: V(1.3, 1.0, -2.4) };
    // frame
    const zB = hipW.z - 0.42, zF = kneeW.z + 0.25;
    k.tubeZ(0, 0.04, zB - 0.1, zF, 0.08);
    k.tubeX(-0.36, 0.36, 0.03, zB - 0.05, 0.06); k.tubeX(-0.36, 0.36, 0.03, zF - 0.05, 0.06);
    for (const x of [-0.36, 0.36]) for (const z of [zB - 0.05, zF - 0.05]) k.box(0.09, 0.02, 0.09, m.rubber, x, 0.01, z);
    // seat
    const zS0 = hipW.z - 0.16, zS1 = kneeW.z - 0.07;
    k.tubeY(0, 0.06, seatTop - 0.07, (zS0 + zS1) / 2, 0.07);
    k.box(0.16, 0.03, zS1 - zS0 - 0.08, m.steelHi, 0, seatTop - 0.08, (zS0 + zS1) / 2);
    k.box(0.46, 0.08, zS1 - zS0, m.leather, 0, seatTop - 0.04, (zS0 + zS1) / 2, 0.03);
    // backrest (reclined like the torso)
    const lean = this.LEAN * c.D;
    const back = new T.Group(); back.position.set(0, seatTop, hipW.z - 0.2); back.rotation.x = -lean; k.machine.add(back);
    k.box(0.42, 0.62, 0.08, m.leather, 0, 0.36, 0, 0.03, back);
    k.box(0.08, 0.5, 0.05, m.steel, 0, 0.3, -0.07, 0.01, back);
    k.tubeY(0, 0.06, seatTop + 0.02, hipW.z - 0.27, 0.065);
    // side handles
    for (const sg of [-1, 1]) {
      const x = sg * 0.285, y = this.hand.y + ry, z = this.hand.z;
      k.tubeY(x, seatTop - 0.12, y - 0.015, z - 0.08, 0.04);
      k.tubeZ(x, y, z - 0.1, z + 0.02, 0.03, m.chrome);
      const g = k.cyl(0.02, 0.12, m.rubber, 18); g.rotation.x = Math.PI / 2; g.position.set(x, y, z + 0.02); k.machine.add(g);
    }
    // lever arm pivoting at the knee axis (right side, x<0)
    const px = -0.27;
    k.tubeY(px - 0.02, 0.06, kneeW.y - 0.04, kneeW.z, 0.07);
    const hub = k.cyl(0.075, 0.06, m.steelHi, 32); hub.rotation.z = Math.PI / 2; hub.position.set(px, kneeW.y, kneeW.z); k.machine.add(hub);
    const cap = k.cyl(0.03, 0.065, m.accent, 20); cap.rotation.z = Math.PI / 2; cap.position.set(px - 0.005, kneeW.y, kneeW.z); k.machine.add(cap);
    const lever = this.lever = new T.Group(); lever.position.set(px, kneeW.y, kneeW.z); k.machine.add(lever);
    const L = 0.37;
    k.box(0.04, L + 0.05, 0.05, m.steel, -0.02, -(L + 0.05) / 2 + 0.02, 0, 0.01, lever);
    k.box(0.04, 0.04, 0.1, m.steel, -0.02, -L, 0.04, 0.01, lever);
    const rod = k.cyl(0.013, 0.48, m.chrome, 16); rod.rotation.z = Math.PI / 2; rod.position.set(0.25, -L, 0.085); lever.add(rod);
    for (const x of [0.18, 0.36]) { const pad = k.cyl(0.05, 0.16, m.leather, 28); pad.rotation.z = Math.PI / 2; pad.position.set(x, -L, 0.085); lever.add(pad); }
    // weight stack behind, right side, cable over a floor pulley
    const sx = -0.62, sz = zB + 0.05;
    this.stack = k.stack(sx, sz, 1.55);
    k.tubeZ(sx, 0.05, sz, kneeW.z, 0.06); k.tubeX(px, sx, 0.05, kneeW.z, 0.06);
    this.p1 = k.pulley(px, 0.14, kneeW.z); this.p2 = k.pulley(sx, 0.14, kneeW.z, 'z'); this.p3 = k.pulley(sx, 0.14, sz);
    this.cab = [k.seg(), k.seg(), k.seg(), k.seg()];
  },
  LEAN: 9,
  hand: null,
  params(p) {
    const V = this._V, D = this._D, qA = this._qAxis, X = this._X, Y = this._Y;
    if (!this.hand) this.hand = V(0, 0.80, 0.135);
    const kf = this.knee ? this.knee(p) : 92;
    return {
      lean: this.LEAN, elev: -3, retr: 6,
      target: (s, sg) => V(sg * 0.285, this.hand.y, this.hand.z + 0.02),
      pole: sg => V(sg * 0.7, -0.2, -1), palm: sg => V(-sg, 0, 0), curl: 88,
      hipFlex: 90, thighAbd: 5, kneeFlex: kf, shinAbd: 2,
      foot: (sg, qs) => qs.clone().multiply(qA(X, -14 * D)).multiply(qA(Y, sg * 8 * D)),
    };
  },
  update(p, c) {
    const V = c.V, k = c.kit, kf = this.knee(p);
    // lever follows the shin: shin angle from vertical = 90 - knee flexion (+ hip flex 90)
    this.lever.rotation.x = -(90 - kf) * c.D;
    const lift = (92 - kf) / 84 * 0.32;
    this.stack.lift(lift);
    const kw = this.kneeW, p1 = this.p1.position, p2 = this.p2.position, p3 = this.p3.position;
    const camR = 0.075, a = (kf - 92) * c.D;
    k.setSeg(this.cab[0], V(-0.27, kw.y - camR * Math.cos(a), kw.z + camR * Math.sin(a)), V(p1.x, p1.y + 0.05, p1.z));
    k.setSeg(this.cab[1], V(p1.x, p1.y - 0.05, p1.z), V(p2.x, p2.y - 0.05, p2.z));
    k.setSeg(this.cab[2], V(p2.x, p2.y + 0.05, p2.z), V(p3.x, p3.y + 0.05, p3.z));
    k.setSeg(this.cab[3], V(p3.x, p3.y + 0.05, p3.z - 0.05), V(p3.x, this.stack.top.position.y, p3.z));
  },
  film: {
    duration: 27, endSub: 'שריר מטרה: הארבע־ראשי הירכי',
    keys: [[0, 3.5, -35, 13, 0], [4.5, 2.4, -28, 16, -0.05], [10.5, 2.0, 20, 22, -0.08], [16.5, 2.3, -20, 14, -0.05],
      [17.5, 2.7, -88, 5, 0], [22, 2.6, -96, 7, 0], [23.5, 3.3, -40, 14, 0.05], [27, 3.4, -10, 15, 0.05]],
    caps: [[4.6, 10.5, 'שריר המטרה: הארבע־ראשי הירכי – יישור הברך'], [11, 16.5, '4 ראשים: הישר הירכי, המרחב הצידי, הפנימי והמרחב האמצעי (עמוק)'],
      [17, 22, 'ציר המכונה מול הברך • מיישרים עד הסוף'], [22.5, 27, 'מורידים לאט ובשליטה']],
    labelAlpha: (L, t, sm) => L.g === 'rectfem' ? sm(5.5, 6.3, t) * (1 - sm(22, 22.6, t)) : sm(11, 11.8, t) * (1 - sm(16.6, 17.2, t)),
  },
};

export const MACHINES = { pulldown, legext };
export function bindMachineHelpers(THREE) {
  for (const m of Object.values(MACHINES)) {
    m._V = (x, y, z) => new THREE.Vector3(x, y, z);
    m._qAxis = (ax, a) => new THREE.Quaternion().setFromAxisAngle(ax, a);
    m._X = new THREE.Vector3(1, 0, 0); m._Y = new THREE.Vector3(0, 1, 0); m._D = Math.PI / 180;
  }
}
