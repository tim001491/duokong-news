// 網頁上面「牛熊對推」的原始碼。改完要重新打包成 scene.js，做法在 README「牛熊動畫和字型」
// 紅牛是利多、綠熊是利空，停的位置只看兩邊的分數，跟網頁上的數字是同一份資料
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, Color, Vector2, Vector3, Plane, Raycaster, Shape, CatmullRomCurve3,
  MeshStandardMaterial, MeshBasicMaterial, ShadowMaterial, SphereGeometry, CapsuleGeometry, CylinderGeometry, LatheGeometry, TubeGeometry, ExtrudeGeometry, PlaneGeometry, BoxGeometry,
  HemisphereLight, DirectionalLight, PMREMGenerator, NeutralToneMapping, PCFShadowMap, DoubleSide,
} from 'three';
const FOV = 22, TAN = Math.tan(FOV / 2 * Math.PI / 180), PI = Math.PI, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const BALL = new SphereGeometry(1, 36, 24), UP = new Vector3(0, 1, 0);
const put = (to, geo, mat, [x, y, z], s = 1, [a, b, c] = [0, 0, 0]) => { const m = new Mesh(geo, mat); m.position.set(x, y, z); Array.isArray(s) ? m.scale.set(...s) : m.scale.setScalar(s); m.rotation.set(a, b, c); m.castShadow = m.receiveShadow = true; to.add(m); return m; };

// 共用的攝影棚：燈光、影子、左右滑轉動、點選、停下來就不再畫
function stage(canvas, opt, make) {
  const gl = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  gl.toneMapping = NeutralToneMapping; gl.shadowMap.enabled = true; gl.shadowMap.type = PCFShadowMap; gl.localClippingEnabled = true;
  const scene = new Scene(), cam = new PerspectiveCamera(FOV, 1, 1, 60), rig = new Group(); scene.add(rig);
  const sky = new HemisphereLight(0xffffff), sun = new DirectionalLight(0xffffff); scene.add(sky, sun, sun.target);
  sun.position.set(-3, 8, 5); sun.target.position.set(0, .6, 0); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -3, near: 2, far: 17 }); sun.shadow.radius = 7; sun.shadow.bias = -.0005; sun.shadow.normalBias = .02;
  const floorM = new ShadowMaterial(), floor = new Mesh(new PlaneGeometry(40, 40), floorM); floor.rotation.x = -PI / 2; floor.receiveShadow = true; scene.add(floor);
  const S = { gl, scene, cam, rig, floor, reduce: opt.reduce, wide: 5.4, tall: 3, look: .9, tilt: .2, home: 0, swing: .7, labels: [] }, A = make(S);
  let yaw = S.home, vy = 0, drag = null, raf = 0, last = 0, seen = true;
  const v = new Vector3(), ray = new Raycaster();
  function theme(dark) {
    const i = dark ? 1 : 0; floorM.color.setHex([0x1b3a57, 0][i]); floorM.opacity = [.2, .45][i]; sky.intensity = [.95, .8][i]; sky.groundColor.setHex([0x6f8499, 0x26313d][i]); sun.intensity = [1.75, 1.9][i];
    const room = new Scene(), board = (x, y, z, w, h, k) => { const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(k, k, k), side: DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m); };
    room.background = new Color([0xcfd9e4, 0x1c2530][i]); board(-5, 6, 4, 5, 4, 6); board(6, 3, 3, 2, 6, 3); board(0, 2, -7, 9, 2, 2); board(0, -6, 0, 14, 14, .35);
    const pm = new PMREMGenerator(gl); scene.environment?.dispose(); scene.environment = pm.fromScene(room, .03).texture; scene.environmentIntensity = [.62, .75][i]; pm.dispose(); A.theme(i); wake();
  }
  function draw(now) {
    raf = 0; const d = clamp((now - last) / 1e3, 0, .05); last = now; let more = !!drag;
    if (!drag && (yaw !== S.home || vy)) { vy += ((S.home - yaw) * 30 - vy * 9) * d; yaw += vy * d; if (Math.abs(yaw - S.home) < 5e-4 && Math.abs(vy) < 5e-4) { yaw = S.home; vy = 0; } more = true; }
    if (A.step(d)) more = true; paint(); if (more && seen) ask();
  }
  function paint() {
    rig.rotation.y = yaw; rig.updateMatrixWorld(); A.pose(); gl.render(scene, cam);
    const w = canvas.clientWidth, h = canvas.clientHeight;
    for (const l of S.labels) { rig.localToWorld(v.copy(l.at)).project(cam); l.el.style.transform = `translate(-50%,-100%) translate(${((v.x + 1) / 2 * w).toFixed(1)}px,${((1 - v.y) / 2 * h).toFixed(1)}px)`; }
  }
  function ask() { if (!raf) raf = requestAnimationFrame(draw); }
  function wake() { if (!raf) last = performance.now(); ask(); }
  function size() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    gl.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); gl.setSize(w, h, false); cam.aspect = w / h;
    const dist = Math.max(S.wide / cam.aspect, S.tall) / (2 * TAN); cam.position.set(0, S.look + Math.sin(S.tilt) * dist, Math.cos(S.tilt) * dist); cam.lookAt(0, S.look, 0); cam.updateProjectionMatrix(); wake();
  }
  const ro = new ResizeObserver(size), io = new IntersectionObserver(e => { seen = e[0].isIntersecting; if (seen) wake(); }); ro.observe(canvas); io.observe(canvas);
  const on = { pointerdown(e) { drag = { x: e.clientX, y: e.clientY, a: yaw, mv: 0 }; canvas.setPointerCapture?.(e.pointerId); },
    pointermove(e) { if (!drag) return; const dx = e.clientX - drag.x; drag.mv = Math.max(drag.mv, Math.abs(dx), Math.abs(e.clientY - drag.y)); if (drag.mv > 6) { yaw = clamp(drag.a + dx * .006, S.home - S.swing, S.home + S.swing); wake(); } },
    pointerup(e) { const tap = drag && drag.mv <= 6; drag = null; if (tap) { const b = canvas.getBoundingClientRect(); ray.setFromCamera(new Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), cam); A.tap(ray); } wake(); }, pointercancel() { drag = null; wake(); } };
  for (const k in on) canvas.addEventListener(k, on[k]);
  theme(opt.dark);
  return { theme, wake, size, show(s, again) { A.show(s, again); if (S.reduce) A.end(); size(); wake(); },
    jump(t) { for (let i = 0; i < t * 120; i++) A.step(1 / 120); paint(); }, turn(a) { drag = { mv: 99, x: 0, y: 0, a }; yaw = a; paint(); } };
}
const set = (m, c, i) => m.color.setHex(c[i]), std = (roughness = .5) => new MeshStandardMaterial({ roughness });
// 兩點之間的一節手腳；aim 可以重新對準
const limb = (to, mat, a, b, r) => { const A = new Vector3(...a), B = new Vector3(...b), L = A.distanceTo(B), m = put(to, new CapsuleGeometry(r, L, 8, 20), mat, [0, 0, 0]), d = new Vector3();
  m.aim = (p, q) => { d.subVectors(q, p); m.scale.y = (d.length() + r) / (L + r); m.position.addVectors(p, q).multiplyScalar(.5); m.quaternion.setFromUnitVectors(UP, d.normalize()); }; m.aim(A, B); return m; };
// 前粗後細的彎管：牛角、尾巴
const taper = (pts, r0, r1) => { const c = new CatmullRomCurve3(pts.map(p => new Vector3(...p))), n = 22, k = 14, g = new TubeGeometry(c, n, 1, k), p = g.attributes.position, o = new Vector3(), q = new Vector3();
  for (let i = 0; i <= n; i++) { c.getPointAt(i / n, o); const r = r0 + (r1 - r0) * i / n; for (let j = 0; j <= k; j++) { const a = i * (k + 1) + j; q.fromBufferAttribute(p, a).sub(o).multiplyScalar(r).add(o); p.setXYZ(a, q.x, q.y, q.z); } } g.computeVertexNormals(); return g; };

// 牛熊對推：紅牛在左、綠熊在右。腳下的紅綠地墊就是兩邊分數的比例
export const bullbear = (canvas, opt) => stage(canvas, opt, S => {
  Object.assign(S, { wide: 5.3, tall: 2.9, look: .86, tilt: .17, swing: .8 });
  const G = .07, LANE = 4.6, M = { bull: std(.46), bullLt: std(.6), bullDk: std(.5), horn: std(.35), bear: std(.5), bearLt: std(.62), bearDk: std(.5), eye: std(.18), laneU: std(.75), laneD: std(.75), line: std(.7) };
  // 地墊
  const cut = [new Plane(new Vector3(-1, 0, 0), 0), new Plane(new Vector3(1, 0, 0), 0)]; M.laneU.clippingPlanes = [cut[0]]; M.laneD.clippingPlanes = [cut[1]];
  const hw = LANE / 2, hd = .72, rr = .5, sh = new Shape(); sh.moveTo(-hw + rr, -hd); sh.lineTo(hw - rr, -hd); sh.absarc(hw - rr, -hd + rr, rr, -PI / 2, 0); sh.lineTo(hw, hd - rr); sh.absarc(hw - rr, hd - rr, rr, 0, PI / 2); sh.lineTo(-hw + rr, hd); sh.absarc(-hw + rr, hd - rr, rr, PI / 2, PI); sh.lineTo(-hw, -hd + rr); sh.absarc(-hw + rr, -hd + rr, rr, PI, PI * 1.5);
  const mat = new ExtrudeGeometry(sh, { depth: G - .04, bevelEnabled: true, bevelThickness: .02, bevelSize: .02, bevelSegments: 3, curveSegments: 20 }).rotateX(-PI / 2).translate(0, .02, 0);
  for (const m of [M.laneU, M.laneD]) put(S.rig, mat, m, [0, 0, 0]).castShadow = false;
  put(S.rig, new BoxGeometry(.045, .012, hd * 2 - .1), M.line, [0, G + .004, 0]).castShadow = false; // 正中間：兩邊一樣重

  // 一節一節的身體：沿著中線轉出來的圓胖外形。pts：[半徑, 位置]
  const blob = (to, mat, pts, at, s = 1, r = [0, 0, 0]) => { const c = new CatmullRomCurve3(pts.map(([x, y]) => new Vector3(x, y, 0))).getPoints(40).map(v => new Vector2(Math.max(0, v.x), v.y)); return put(to, new LatheGeometry(c, 44), mat, at, s, r); };
  // 一隻腳：hip 是大腿根（跟著身體），腳掌永遠平貼地面
  const leg = (to, skin, hip, r, x, z, shoe) => ({ hip: new Vector3(...hip), x, z, m: limb(to, skin, hip, [x, .12, z], r), f: (o => (o.h = o.position.y, o))(shoe(to)) });
  const hoof = to => put(to, new CylinderGeometry(.128, .148, .15, 26), M.bullDk, [0, .075, 0]), paw = to => put(to, BALL, M.bear, [0, .1, 0], [.235, .11, .165]);
  // 牛：頭朝右，低頭往前頂
  const bull = new Group(), bt = new Group(), bh = new Group(); S.rig.add(bull); bull.scale.setScalar(.95); bull.add(bt); bt.add(bh);
  blob(bt, M.bull, [[0, -.78], [.22, -.74], [.39, -.55], [.45, -.25], [.47, .02], [.5, .26], [.44, .48], [.28, .65], [0, .73]], [-1, .92, 0], [1, 1, .93], [0, 0, -PI / 2 + .1]);
  put(bt, taper([[-1.68, 1.08, 0], [-1.85, 1.08, .02], [-1.94, .88, .05], [-1.91, .66, .07]], .045, .03), M.bull, [0, 0, 0]); put(bt, BALL, M.bullDk, [-1.91, .57, .07], [.07, .13, .07]);
  bh.position.set(-.27, .86, 0); bh.scale.setScalar(1.16);
  put(bh, BALL, M.bull, [0, 0, 0], [.35, .34, .32]); put(bh, BALL, M.bullLt, [.25, -.13, 0], [.205, .175, .235]); put(bh, BALL, M.bullDk, [.0, .29, 0], [.17, .1, .17]);
  for (const s of [-1, 1]) {
    put(bh, BALL, M.eye, [.275, .105, s * .165], .047); put(bh, BALL, M.bullDk, [.435, -.09, s * .08], [.022, .032, .032]); put(bh, BALL, M.bull, [-.08, .06, s * .38], [.07, .085, .15], [s * .5, 0, 0]);
    put(bh, taper([[-.04, .18, s * .18], [-.05, .28, s * .42], [.0, .5, s * .55], [.13, .84, s * .44]], .1, .018), M.horn, [0, 0, 0]);
  }
  const bl = [[-1.42, .23, -1.6], [-1.32, -.23, -1.34], [-.76, .24, -.72], [-.68, -.24, -.5]].map(([x, z, f]) => leg(bull, M.bull, [x, .68, z], .13, f, z, hoof));
  // 熊：站起來往左推，兩手抓著牛角
  const bear = new Group(), ut = new Group(), rh = new Group(); S.rig.add(bear); bear.scale.setScalar(.95); bear.add(ut);
  blob(ut, M.bear, [[0, -.32], [.26, -.28], [.45, -.06], [.48, .2], [.42, .5], [.32, .78], [.18, .96], [0, 1]], [0, 0, 0], [1, 1, .97]); put(ut, BALL, M.bearLt, [-.16, .17, 0], [.35, .36, .33]); put(ut, BALL, M.bear, [.45, -.08, 0], .11);
  rh.position.set(-.05, 1.06, 0); ut.add(rh);
  put(rh, BALL, M.bear, [0, 0, 0], [.37, .35, .39]); put(rh, BALL, M.bearLt, [-.29, -.09, 0], [.185, .14, .19]); put(rh, BALL, M.eye, [-.46, -.03, 0], [.05, .047, .068]);
  for (const s of [-1, 1]) { put(rh, BALL, M.eye, [-.315, .1, s * .16], .045); put(rh, BALL, M.bear, [.05, .3, s * .27], [.075, .135, .135]); put(rh, BALL, M.bearLt, [-.01, .3, s * .27], [.045, .085, .085]); }
  const arms = [-1, 1].map(s => ({ s, m: limb(bear, M.bear, [.6, 1.2, s * .36], [.02, 1.2, s * .4], .125), paw: put(bear, BALL, M.bear, [0, 0, 0], .155) }));
  const rl = [[.84, .25, .6], [1.02, -.25, 1.42]].map(([x, z, f]) => leg(bear, M.bear, [x, .55, z], .2, f, z, paw));

  let p = .5, w = 0, to = .5, age = 9, walk = 0, nod = 0, lean = 0, st = null, hop = [0, 0], pop = [0, 0]; const a = new Vector3(), b = new Vector3(), c = new Vector3(), idx = { u: 0, d: 0 };
  const FIGHT = 1.7, aim = () => age < FIGHT ? clamp(to + Math.sin(age * 6.6) * .085 * (1 - age / FIGHT * .55) + Math.sin(age * 17) * .012, .1, .9) : to;
  const tick = d => { age += d; w += ((aim() - p) * 90 - w * 11) * d; p += w * d; walk += Math.abs(w) * LANE * d * 7; nod = age < FIGHT + .5 ? Math.sin(age * 21) * Math.max(0, 1 - age / (FIGHT + .5)) : 0;
    lean += (Math.tanh((to - .5) * 7 + (age < FIGHT ? w * 1.4 : 0)) - lean) * Math.min(1, d * 7); for (const i of [0, 1]) { if (hop[i] || pop[i]) { hop[i] += pop[i] * d; pop[i] -= 9 * d; if (hop[i] <= 0) hop[i] = pop[i] = 0; } } };
  return {
    theme(i) { set(M.bull, [0xcb211b, 0xe0372e], i); set(M.bullLt, [0xf6c9bd, 0xf3c3b6], i); set(M.bullDk, [0x6f1410, 0x7d1a15], i); set(M.horn, [0xf6ead2, 0xefe0c2], i); set(M.bear, [0x0a7f50, 0x149a64], i); set(M.bearLt, [0xbfe6d2, 0xb4dfc9], i); set(M.bearDk, [0x06502f, 0x0a6540], i); set(M.eye, [0x17191f, 0x101216], i);
      set(M.laneU, [0xf0a39b, 0x8f3b36], i); set(M.laneD, [0x93cfb3, 0x23694b], i); set(M.line, [0xffffff, 0xf3f6f8], i); },
    show(s, again) { st = s; const x = s.g[s.k]; to = x.u / (x.u + x.d || 1); if (again) { p = .5; w = 0; lean = 0; } age = again ? 0 : .25; idx.u = idx.d = 0; },
    end() { p = to; w = 0; age = 9; nod = 0; lean = Math.tanh((to - .5) * 7); },
    step(d) { for (let t = d; t > 1e-6; t -= 1 / 120) tick(Math.min(t, 1 / 120)); return age < FIGHT + .6 || Math.abs(w) > 1e-3 || Math.abs(to - p) > 4e-4 || hop[0] + hop[1] > 0; },
    pose() {
      const x = (p - .5) * LANE, win = lean; S.rig.position.x = -x * .3; S.rig.updateMatrixWorld(); // win 正的是牛贏、負的是熊贏。差很多時整個往回移一點，才不會走出畫面
      cut[0].normal.set(-1, 0, 0).applyQuaternion(S.rig.quaternion); cut[1].normal.copy(cut[0].normal).negate(); S.rig.localToWorld(a.set(x, 0, 0)); cut[0].constant = -a.dot(cut[0].normal); cut[1].constant = -a.dot(cut[1].normal);
      const go = Math.min(1, Math.abs(w) * 8);
      bull.position.set(x + nod * .02, G + hop[0], 0); bear.position.set(x + nod * .02, G + hop[1], 0);
      bt.rotation.z = -win * .05 + nod * .012; bt.position.y = Math.abs(Math.sin(walk)) * .02 * go; bh.rotation.set(0, -.34, -.12 - win * .12 + nod * .05);
      ut.position.set(.92 + win * .03, .56 + Math.abs(Math.sin(walk + 1)) * .02 * go, 0); ut.rotation.z = .27 - win * .2 + nod * .02; rh.rotation.set(0, .5, -.14 + win * .12 - nod * .05);
      bear.updateMatrixWorld(); bull.updateMatrixWorld();
      // 贏的往前踩、輸的撐著往後滑
      const step = (L, i, slide, body, to) => { const s = Math.sin(walk + i * PI), fx = L.x + slide + s * .13 * go, fy = Math.max(0, Math.cos(walk + i * PI)) * .1 * go; L.f.position.set(fx, fy + L.f.h, L.z); body.localToWorld(a.copy(L.hip)); to.worldToLocal(a); L.m.aim(a, b.set(fx, fy + .15, L.z)); };
      bl.forEach((L, i) => step(L, [0, 1, 1, 0][i], win * (i < 2 ? -.06 : -.12), bt, bull)); rl.forEach((L, i) => step(L, i, win * .1, bear, bear));
      for (const r of arms) { ut.localToWorld(a.set(-.16, .68, r.s * .33)); bear.worldToLocal(a); bh.localToWorld(b.set(-.02, .42, r.s * .53)); bear.worldToLocal(b); r.m.aim(a, b); r.paw.position.copy(b); }
    },
    tap(ray) { const h = ray.intersectObjects([bull, bear], true)[0]; if (!h) return opt.onPick(null); let o = h.object; while (o && o !== bull && o !== bear) o = o.parent; const i = o === bull ? 0 : 1, s = i ? 'd' : 'u', L = st.g[st.k].top[s]; if (!hop[i]) pop[i] = 1.9; hop[i] += .001; opt.onPick(L[idx[s]++ % L.length] || null); },
  };
});
