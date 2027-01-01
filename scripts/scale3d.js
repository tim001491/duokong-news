// 網頁上面那台 3D 天平的原始碼。改完要重新打包成 scale.js，做法在 README「3D 天平」
//
// 一顆球是一條大消息，體積照影響力（1 到 5 分）。利多是紅球放左盤，利空是綠球放右盤，秤往分數高的那邊沉。
// 傾斜角度只看兩盤的分數，跟網頁上的數字是同一份資料，不會對不起來。
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, InstancedMesh, Color, Vector2, Vector3, Matrix4,
  MeshStandardMaterial, MeshPhysicalMaterial, MeshBasicMaterial, ShadowMaterial,
  SphereGeometry, LatheGeometry, TorusGeometry, CylinderGeometry, PlaneGeometry,
  HemisphereLight, DirectionalLight, PMREMGenerator, NeutralToneMapping, PCFShadowMap, BackSide, FrontSide, DoubleSide, DynamicDrawUsage,
} from 'three';

const R = 1, H = .52, RS = (R * R + H * H) / (2 * H); // 碗：口的半徑、深度、球面半徑
const L = 1.78, PIVOT = 3.02, DROP = .12, STR = 1.5;  // 秤桿半長、支點高度、兩端往下彎多少、吊線長
const DT = 1 / 120, FOV = 22, TAN = Math.tan(FOV / 2 * Math.PI / 180);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// 固定種子的亂數：同一份資料，每次打開堆出來都一樣
const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// 一盤球：球和球、球和碗互相推開，加一點摩擦，掉下來會自己堆成一堆
class Pile {
  constructor(items, k, seed, span) {
    const n = this.n = items.length, rnd = rng(seed);
    this.items = items; this.end = span; this.load = 0; this.still = 0;
    this.total = items.reduce((a, x) => a + x.w, 0);
    this.r = Float32Array.from(items, x => k * Math.cbrt(x.w)); // 體積跟分數成正比
    this.p = new Float32Array(n * 3); this.q = new Float32Array(n * 3); // 這一步和上一步的位置
    this.t0 = new Float32Array(n); this.on = new Uint8Array(n);         // 什麼時候開始掉、到碗裡了沒
    this.tone = Float32Array.from(items, () => .9 + rnd() * .2);        // 深淺差一點點，球才分得開
    const order = items.map((_, i) => [rnd(), i]).sort((a, b) => a[0] - b[0]);
    order.forEach(([, i], o) => {
      const a = rnd() * 6.283, d = Math.sqrt(rnd()) * .45;
      this.p.set([Math.cos(a) * d, 1.9 + rnd() * .35, Math.sin(a) * d], i * 3); this.q.set(this.p.subarray(i * 3, i * 3 + 3), i * 3);
      this.t0[i] = (o + .5) / n * span;
    });
  }
  step(t) {
    const { n, p, q, r, t0 } = this; let fast = 0;
    for (let i = 0; i < n; i++) {
      if (t < t0[i]) continue;
      const a = i * 3;
      for (let c = a; c < a + 3; c++) { const v = Math.min((p[c] - q[c]) * .992, c === a + 1 ? .018 : 1); q[c] = p[c]; // 往上彈的速度設上限，才不會飛出畫面
        p[c] += v; fast = Math.max(fast, Math.abs(v)); }
      p[a + 1] -= 15 * DT * DT;
      if (p[a + 1] > H * .8 && p[a + 1] < H + .9) { p[a] -= p[a] * 9 * DT * DT; p[a + 2] -= p[a + 2] * 9 * DT * DT; } // 超過碗口的往中間靠，才會堆成小山
    }
    for (let it = 0; it < 5; it++) for (let i = 0; i < n; i++) {
      if (t < t0[i]) continue;
      const a = i * 3;
      for (let k = i + 1; k < n; k++) {
        if (t < t0[k]) continue;
        const b = k * 3, m = r[i] + r[k]; let x = p[a] - p[b], y = p[a + 1] - p[b + 1], z = p[a + 2] - p[b + 2];
        const d2 = x * x + y * y + z * z; if (d2 >= m * m || d2 < 1e-9) continue;
        const d = Math.sqrt(d2), pen = m - d, wi = r[k] ** 3 / (r[i] ** 3 + r[k] ** 3), wk = 1 - wi; x /= d; y /= d; z /= d;
        p[a] += x * pen * wi; p[a + 1] += y * pen * wi; p[a + 2] += z * pen * wi; p[b] -= x * pen * wk; p[b + 1] -= y * pen * wk; p[b + 2] -= z * pen * wk;
        let u = p[a] - q[a] - p[b] + q[b], v = p[a + 1] - q[a + 1] - p[b + 1] + q[b + 1], w = p[a + 2] - q[a + 2] - p[b + 2] + q[b + 2]; const nn = u * x + v * y + w * z; // 摩擦：吃掉一部分橫向滑動
        u = (u - nn * x) * .16; v = (v - nn * y) * .16; w = (w - nn * z) * .16;
        p[a] -= u * wi; p[a + 1] -= v * wi; p[a + 2] -= w * wi; p[b] += u * wk; p[b + 1] += v * wk; p[b + 2] += w * wk;
      }
      if (p[a + 1] < H + .25) { // 碗的內側
        const dy = p[a + 1] - RS, d = Math.hypot(p[a], dy, p[a + 2]), lim = RS - .02 - r[i];
        if (d > lim) { const s = lim / d; p[a] *= s; p[a + 1] = RS + dy * s; p[a + 2] *= s; q[a] += (p[a] - q[a]) * .3; q[a + 2] += (p[a + 2] - q[a + 2]) * .3; }
      }
      const h = Math.hypot(p[a], p[a + 2]), wall = R - r[i] * .95; if (h > wall) { p[a] *= wall / h; p[a + 2] *= wall / h; }
    }
    this.load = 0;
    for (let i = 0; i < n; i++) { if (t >= t0[i] && p[i * 3 + 1] < H + .7) this.on[i] = 1; if (this.on[i]) this.load += this.items[i].w; }
    this.still = fast < .0012 && t > this.end + .5 ? this.still + 1 : 0;
  }
}

// 顏色：[白天, 晚上]
const C = {
  frame: [0x24476b, 0x5d88b5], cap: [0xe9f0f7, 0xa9c0d8], glass: [0xb9cee2, 0x9fbbd6], opacity: [.3, .2], shadow: [0x1b3a57, 0x000000], shade: [.2, .45],
  up: [0xc9201b, 0xe2382f], dn: [0x08784a, 0x12915c], off: [0xdfe7ec, 0x24302f], room: [0xcfd9e4, 0x1c2530], env: [.62, .75], sky: [.95, .8], earth: [0x6f8499, 0x26313d], sun: [1.75, 1.9],
};

// 畫面放進 canvas。點到球會呼叫 onPick(那條消息)，點空白處是 onPick(null)
export function mount(canvas, { dark = false, reduce = false, onPick = () => {} } = {}) {
  const gl = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  gl.toneMapping = NeutralToneMapping; gl.shadowMap.enabled = true; gl.shadowMap.type = PCFShadowMap;
  const scene = new Scene(), cam = new PerspectiveCamera(FOV, 1, 1, 40), rig = new Group(); scene.add(rig);
  const frame = new MeshStandardMaterial({ roughness: .42, metalness: .25 }), capM = new MeshStandardMaterial({ roughness: .5, metalness: .1 }), floorM = new ShadowMaterial();
  const glass = [BackSide, FrontSide].map(side => new MeshPhysicalMaterial({ transparent: true, roughness: .12, side, depthWrite: false, envMapIntensity: 1.6 }));
  const add = (g, m, parent = rig, cast = true) => { const o = new Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; parent.add(o); return o; };
  const lathe = (pts, seg = 64) => new LatheGeometry(pts.map(a => new Vector2(a[0], a[1])), seg);

  const sky = new HemisphereLight(0xffffff), sun = new DirectionalLight(0xffffff); scene.add(sky, sun, sun.target);
  sun.position.set(-3.4, 8, 4.6); sun.target.position.set(0, 1, 0); sun.castShadow = true;
  sun.shadow.mapSize.set(768, 768); Object.assign(sun.shadow.camera, { left: -3.6, right: 3.6, top: 4, bottom: -3, near: 2, far: 16 }); sun.shadow.radius = 9; sun.shadow.bias = -.0006; sun.shadow.normalBias = .02;
  const floor = new Mesh(new PlaneGeometry(30, 30), floorM); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

  // 底座和柱子
  add(lathe([[0, 0], [.82, 0], [.86, .03], [.86, .08], [.82, .115], [.3, .15], [.13, .22], [.075, .36], [.062, 1.2], [.058, PIVOT - .14], [0, PIVOT - .14]]), frame);
  // 秤桿：中間粗、兩頭細，兩端微微往下彎
  const arm = new Group(); arm.position.y = PIVOT; rig.add(arm);
  const prof = [[0, -L]]; for (let i = 0; i <= 40; i++) { const u = i / 20 - 1; prof.push([.03 + .052 * (1 - u * u) ** .8, u * L]); } prof.push([0, L]);
  const bar = lathe(prof, 24).rotateZ(Math.PI / 2), bp = bar.attributes.position; for (let i = 0; i < bp.count; i++) bp.setY(i, bp.getY(i) - DROP * (bp.getX(i) / L) ** 2); bar.computeVertexNormals(); add(bar, frame, arm);
  for (const [r, d, m] of [[.17, .2, frame], [.1, .23, capM]]) add(new CylinderGeometry(r, r, d, 40), m, arm).rotation.x = Math.PI / 2;
  for (const s of [-1, 1]) add(new SphereGeometry(.07, 20, 14), frame, arm).position.set(s * L, -DROP, 0);

  // 兩個透明碗，埋在下面的球也看得到
  const bowl = lathe(Array.from({ length: 25 }, (_, i) => { const a = Math.asin(R / RS) * i / 24; return [Math.sin(a) * RS, RS - Math.cos(a) * RS]; }), 72);
  const pans = [-1, 1].map(side => {
    const g = new Group(); rig.add(g);
    glass.forEach((m, i) => { const o = add(bowl, m, g, false); o.receiveShadow = false; o.renderOrder = i ? 3 : 1; });
    const rim = add(new TorusGeometry(R, .026, 10, 88), frame, g, false); rim.rotation.x = Math.PI / 2; rim.position.y = H;
    add(lathe([[0, -.06], [.16, -.06], [.17, -.04], [.1, .005], [0, .005]], 36), frame, g);
    for (let i = 0; i < 3; i++) {
      const a = Math.PI / 2 + i * Math.PI * 2 / 3, x = Math.cos(a) * R, z = Math.sin(a) * R, w = add(new CylinderGeometry(.011, .011, Math.hypot(R, STR), 6), frame, g, false);
      w.position.set(x / 2, H + STR / 2, z / 2); w.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(-x, STR, -z).normalize());
    }
    return { g, side, pile: null, mesh: null };
  });
  const ballG = new SphereGeometry(1, 24, 16), ballM = new MeshStandardMaterial({ roughness: .48 });

  const tint = [new Color(), new Color()], dim = new Color(), col = new Color(), M = new Matrix4(), v = new Vector3();
  function theme(d) {
    const i = d ? 1 : 0, set = (m, c) => m.color.setHex(c[i]);
    set(frame, C.frame); set(capM, C.cap); set(floorM, C.shadow); floorM.opacity = C.shade[i]; glass.forEach(m => { set(m, C.glass); m.opacity = C.opacity[i]; });
    tint[0].setHex(C.up[i]); tint[1].setHex(C.dn[i]); dim.setHex(C.off[i]); sky.intensity = C.sky[i]; sky.groundColor.setHex(C.earth[i]); sun.intensity = C.sun[i];
    // 攝影棚：三片柔光板，只用來讓球和碗有反光
    const room = new Scene(), board = (x, y, z, w, h, k) => { const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(k, k, k), side: DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m); };
    room.background = new Color(C.room[i]); board(-5, 6, 4, 5, 4, 7); board(6, 3, 3, 2, 6, 3); board(0, 2, -7, 9, 2, 2); board(0, -6, 0, 14, 14, .35);
    const pm = new PMREMGenerator(gl); scene.environment?.dispose(); scene.environment = pm.fromScene(room, .03).texture; scene.environmentIntensity = C.env[i]; pm.dispose(); ask();
  }

  let ang = 0, vel = 0, t = 0, run = false, yaw = 0, vy = 0, drag = null, pick = null, lift = 0, raf = 0, last = 0, seen = true; // lift：選到的球浮起來多少（0 到 1）
  // 該傾斜幾度：兩盤差多少，除以兩盤合計。差得再多，最多也只斜 15 度
  const goal = () => { const [a, b] = pans.map(p => p.pile?.load || 0), all = pans.reduce((s, p) => s + (p.pile?.total || 0), 0) || 1; return -Math.tanh((b - a) / all * 4) * Math.PI / 12; };
  const tick = () => { for (const p of pans) p.pile?.step(t); vel += ((goal() - ang) * 26 - vel * 3.4) * DT; ang += vel * DT; t += DT; };
  const rest = () => pans.every(p => !p.pile || p.pile.still > 20) && Math.abs(vel) < 8e-4 && Math.abs(goal() - ang) < 8e-4;
  function pose() {
    const c = Math.cos(ang), s = Math.sin(ang); arm.rotation.z = ang; rig.rotation.y = yaw;
    for (const p of pans) {
      p.g.position.set(p.side * L * c + DROP * s, PIVOT + p.side * L * s - DROP * c - STR - H, 0); // 碗吊著，不會跟著斜
      const P = p.pile; if (!P) continue;
      let top = 0; for (let i = 0; i < P.n; i++) if (P.on[i]) top = Math.max(top, P.p[i * 3 + 1] + P.r[i]);
      for (let i = 0; i < P.n; i++) {
        const hot = pick !== null && P.items[i].id === pick, r = P.r[i] * clamp((t - P.t0[i]) / .16, 0, 1) * (hot ? 1 + lift * .35 : 1), // 出現時由小變大
           up = hot ? lift : 0, y = P.p[i * 3 + 1];
        p.mesh.setMatrixAt(i, M.makeScale(r, r, r).setPosition(P.p[i * 3] * (1 - up * .6), y + (top + r + .06 - y) * up, P.p[i * 3 + 2] * (1 - up * .6)));
        col.copy(tint[p.side < 0 ? 0 : 1]).multiplyScalar(P.tone[i]); if (pick !== null && !hot) col.lerp(dim, .6 * lift); p.mesh.setColorAt(i, col);
      }
      p.mesh.instanceMatrix.needsUpdate = true; if (p.mesh.instanceColor) p.mesh.instanceColor.needsUpdate = true;
    }
  }
  function draw(now) {
    raf = 0; const d = clamp((now - last) / 1e3, 0, .05); last = now; let more = !!drag; // now 可能比 last 早一點點，負的要當 0
    if (run) { for (let n = Math.round(d / DT); n > 0; n--) tick(); if (rest() || t > 9) run = false; more = true; }
    if (!drag && (yaw || vy)) { vy += (-yaw * 30 - vy * 9) * d; yaw += vy * d; if (Math.abs(yaw) < 5e-4 && Math.abs(vy) < 5e-4) yaw = vy = 0; more = true; } // 放手會慢慢轉回正面
    if (pick !== null && lift < 1) { lift = Math.min(1, lift + d * 4.5 * (1.15 - lift)); more = true; }
    pose(); gl.render(scene, cam); if (more && seen) ask(); // 停下來就不再畫，省電
  }
  function ask() { if (!raf) { raf = requestAnimationFrame(draw); } }
  const wake = () => { if (!raf) last = performance.now(); ask(); };
  function size() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    gl.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); gl.setSize(w, h, false); cam.aspect = w / h;
    const dist = Math.max((w > 480 ? 6.9 : 6) / cam.aspect, 3.95) / (2 * TAN), e = .227; cam.position.set(0, 1.74 + Math.sin(e) * dist, Math.cos(e) * dist); cam.lookAt(0, 1.74, 0); cam.updateProjectionMatrix(); wake();
  }
  const ro = new ResizeObserver(size), io = new IntersectionObserver(e => { seen = e[0].isIntersecting; if (seen) wake(); }); ro.observe(canvas); io.observe(canvas);

  // 左右滑轉動（上下滑還是捲網頁，由 CSS 的 touch-action 決定），輕點選一顆球
  const on = { pointerdown(e) { drag = { x: e.clientX, y: e.clientY, a: yaw, mv: 0 }; canvas.setPointerCapture?.(e.pointerId); },
    pointermove(e) { if (!drag) return; const dx = e.clientX - drag.x; drag.mv = Math.max(drag.mv, Math.abs(dx), Math.abs(e.clientY - drag.y)); if (drag.mv > 6) { yaw = clamp(drag.a + dx * .005, -.6, .6); wake(); } },
    pointerup(e) { const tap = drag && drag.mv <= 6; drag = null; if (tap) choose(e.clientX, e.clientY); wake(); }, pointercancel() { drag = null; wake(); } };
  for (const k in on) canvas.addEventListener(k, on[k]);
  function choose(cx, cy) {
    const b = canvas.getBoundingClientRect(); let best = null, score = Infinity; scene.updateMatrixWorld();
    for (const p of pans) for (let i = 0; p.pile && i < p.pile.n; i++) {
      p.g.localToWorld(v.fromArray(p.pile.p, i * 3)); const z = v.distanceTo(cam.position), r = p.pile.r[i] / z / (2 * TAN) * b.height; v.project(cam);
      const off = Math.hypot((v.x + 1) / 2 * b.width - cx + b.left, (1 - v.y) / 2 * b.height - cy + b.top) - r; // 手指不準，球外面 10 像素內也算
      if (off < 10) { const s = z + Math.max(0, off) * .06; if (s < score) { score = s; best = p.pile.items[i]; } }
    }
    pick = best ? best.id : null; lift = reduce ? 1 : 0; onPick(best);
  }
  theme(dark);

  return {
    theme,
    // sets：{u: [{id, w}], d: [...]}。cap：三種狀態、六盤裡最重的那盤幾分，用來決定球的大小，換一種秤大小才一致
    show(sets, cap) {
      const k = Math.cbrt(.806 / (4.18879 * Math.max(cap, 30))); pick = null; t = 0;
      [sets.u, sets.d].forEach((list, i) => {
        const p = pans[i]; if (p.mesh) { p.g.remove(p.mesh); p.mesh.dispose(); }
        p.pile = new Pile(list, k, 7 + i * 31, 1.5); const m = p.mesh = new InstancedMesh(ballG, ballM, Math.max(1, list.length)); m.count = list.length;
        m.instanceMatrix.setUsage(DynamicDrawUsage); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.renderOrder = 2; p.g.add(m);
      });
      run = true; if (reduce) { for (let i = 0; i < 1100 && !rest(); i++) tick(); ang = goal(); vel = 0; run = false; } // 手機設定「減少動態」：直接給結果
      size(); wake();
    },
    clear() { pick = null; wake(); },
    dispose() { ro.disconnect(); io.disconnect(); cancelAnimationFrame(raf); for (const k in on) canvas.removeEventListener(k, on[k]); gl.dispose(); },
    // 測試用：直接跳到第幾秒
    jump(s) { for (let i = 0; i < s / DT; i++) tick(); run = false; pose(); gl.render(scene, cam); return { ang: ang * 180 / Math.PI, rest: rest(), t }; },
    turn(a) { drag = { mv: 99, x: 0, y: 0, a }; yaw = a; pose(); gl.render(scene, cam); },
  };
}
