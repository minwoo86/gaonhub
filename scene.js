/* 한 조각의 지형이 스크롤을 따라 점군 → 레이어 → 도면 → 사진 → 표 → 문서 → 검수로 바뀌는 3D 장면.
   window.Land.init({canvas, labels, onFail}) → {setProgress(p), resize(), visible(bool)}  p: 0(첫 화면) ~ 7.5 */
{
const W = 12, D = 8, NX = 240, NZ = 160, CELL = W / NX;
const BLUE = '#0b57e3', DEEP = '#0846bd', INK = '#07183d', HOT = '#ff5a1f';
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ss = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

/* ---------- 지형 ---------- */
const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, z) => {
  const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
  return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v);
};
const fbm = (x, z) => noise(x, z) * .55 + noise(x * 2.1 + 9, z * 2.1) * .27 + noise(x * 4.3, z * 4.3 + 5) * .12 + noise(x * 9, z * 9) * .05;
const riverZ = x => .75 * Math.sin(x * .55 + .6) + .28 * Math.sin(x * 1.3) + .75;
const roadZ = x => riverZ(x) - .78 - .1 * Math.sin(x * .9);
const height = (x, z) => {
  const d = Math.abs(z - riverZ(x)), side = z < riverZ(x) ? 1 : .75;
  let h = .17 + ss(.85, 3.6, d) * side * (.35 + 2.7 * Math.pow(fbm(x * .55 + 3, z * .55 + 11), 1.35)) + ss(.6, 1.6, d) * .12 * noise(x * 1.7, z * 1.7);
  h = mix(-.02, h, ss(.16, .34, d));
  const r = Math.abs(z - roadZ(x));
  return mix(.2, h, ss(.09, .24, r));
};
const H = new Float32Array((NX + 1) * (NZ + 1));
for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) H[j * (NX + 1) + i] = height(-W / 2 + i * CELL, -D / 2 + j * CELL);
const hAt = (x, z) => H[clamp(Math.round((z + D / 2) / CELL), 0, NZ) * (NX + 1) + clamp(Math.round((x + W / 2) / CELL), 0, NX)];

/* 건물과 나무 */
const houses = [], trees = [];
for (let x = -3.4; x < 3.2; x += .34) for (const s of [-1, 1]) {
  if (rnd() < .28) continue;
  const z = roadZ(x) + s * (.27 + rnd() * .07), w = .15 + rnd() * .1, d = .13 + rnd() * .06;
  if (Math.abs(z - riverZ(x)) < .4) continue;
  houses.push({ x, z, w, d, h: .1 + rnd() * .16 + (rnd() > .85 ? .2 : 0), a: Math.atan2(roadZ(x + .1) - roadZ(x - .1), .2), y: hAt(x, z) });
}
for (let n = 0; n < 5200 && trees.length < 900; n++) {
  const x = (rnd() - .5) * (W - .3), z = (rnd() - .5) * (D - .3), y = hAt(x, z);
  if (y < .42 || fbm(x * .9 + 20, z * .9) < .5) continue;
  trees.push({ x, z, y, r: .045 + rnd() * .04, h: .13 + rnd() * .12 });
}

/* 등고선 (마칭 스퀘어) */
const contours = [];
for (let lv = 3; lv < 30; lv++) {
  const L = lv * .1, major = lv % 5 === 0;
  for (let j = 0; j < NZ; j += 2) for (let i = 0; i < NX; i += 2) {
    const q = [[i, j], [i + 2, j], [i + 2, j + 2], [i, j + 2]].map(([a, b]) => [-W / 2 + a * CELL, -D / 2 + b * CELL, H[b * (NX + 1) + a] - L]);
    const c = [];
    for (let k = 0; k < 4; k++) {
      const a = q[k], b = q[(k + 1) % 4];
      if (a[2] < 0 !== b[2] < 0) { const t = a[2] / (a[2] - b[2]); c.push([mix(a[0], b[0], t), mix(a[1], b[1], t)]); }
    }
    for (let k = 0; k + 1 < c.length; k += 2) contours.push([...c[k], ...c[k + 1], major]);
  }
}

/* 필지 */
const parcels = [], use = ['대', '전', '답', '답', '대', '전', '임'];
{
  const xs = []; for (let x = -5.75; x < 5.7; x += .52 + rnd() * .5) xs.push(x); xs.push(5.75);
  const rows = [[-.12, -.62], [-.62, -1.25], [-1.25, -2.05]];
  for (const [a, b] of rows) for (let i = 0; i < xs.length - 1; i++) {
    const j0 = Math.sin(i * 7.3 + b) * .06, j1 = Math.sin((i + 1) * 7.3 + b) * .06, x0 = xs[i], x1 = xs[i + 1];
    parcels.push([[x0, roadZ(x0) + a], [x1, roadZ(x1) + a], [x1 + j1, roadZ(x1) + b], [x0 + j0, roadZ(x0) + b]]);
  }
  for (let i = 0; i < xs.length - 1; i++) {
    const x0 = xs[i], x1 = xs[i + 1];
    parcels.push([[x0, riverZ(x0) + .32], [x1, riverZ(x1) + .32], [x1, riverZ(x1) + 1.15], [x0, riverZ(x0) + 1.15]]);
  }
}
const area = p => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0)) / 2;
const PICK = parcels.findIndex(p => p[0][0] > .6 && area(p) > .3);
const lot = i => `${101 + i}${i % 3 ? '' : '-' + (1 + i % 4)}`;

/* WebGL 을 못 쓰는 화면: 같은 등고선을 SVG 로 */
const flatMap = () => `<svg viewBox="-6.2 -4.2 12.4 8.4" aria-hidden="true"><g fill="none" stroke="#fff" stroke-linecap="round">${
  [0, 1].map(m => `<path stroke-width="${m ? .035 : .014}" opacity="${m ? .9 : .6}" d="${contours.filter(c => +c[4] === m).map(c => `M${c.slice(0, 4).map(v => v.toFixed(2)).join(' ')}`).join('').replace(/M(\S+ \S+) (\S+ \S+)/g, 'M$1L$2')}"/>`).join('')}</g></svg>`;

function init({ canvas, labels, onFail }) {
  let gl;
  try { if (!window.THREE) throw 0; gl = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: false }); }
  catch (e) { onFail(flatMap()); return null; }
  const T = THREE, still = matchMedia('(prefers-reduced-motion: reduce)').matches, small = innerWidth < 860;
  T.ColorManagement.enabled = false; gl.outputColorSpace = T.LinearSRGBColorSpace; gl.setClearColor(0, 0);
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(32, 1, .1, 120), col = c => new T.Color(c);

  /* ---------- 땅 재질: 구워 둔 그림자 + 등고선 + 좌우로 쓸고 지나가는 경계 ---------- */
  const U = { wipe: { value: -7 }, line: { value: 1 }, tint: { value: 0 }, hot: { value: col(HOT) } };
  const landMat = (contour, double) => new T.ShaderMaterial({
    side: double ? T.DoubleSide : T.FrontSide,
    uniforms: { uWipe: U.wipe, uLine: contour ? U.line : { value: 0 }, uTint: contour ? U.tint : { value: 0 }, uHot: U.hot },
    vertexShader: `attribute vec3 color; varying vec3 vC; varying vec3 vP;
      void main(){ vC=color; vec4 p=vec4(position,1.);
      #ifdef USE_INSTANCING
        p=instanceMatrix*p;
      #endif
      vP=p.xyz; gl_Position=projectionMatrix*modelViewMatrix*p; }`,
    fragmentShader: `uniform float uWipe,uLine,uTint; uniform vec3 uHot; varying vec3 vC; varying vec3 vP;
      float ln(float v,float w){ float f=abs(fract(v-.5)-.5)/fwidth(v); return 1.-smoothstep(w-.5,w+.7,f); }
      void main(){ if(vP.x<uWipe) discard; vec3 c=vC;
        vec3 ramp=mix(vec3(.80,.90,1.),mix(vec3(1.,.93,.78),vec3(1.,.72,.52),smoothstep(.9,2.,vP.y)),smoothstep(.2,.9,vP.y));
        c=mix(c,c*ramp,uTint*step(.12,vP.y));
        float on=uLine*step(.23,vP.y); c=mix(c,vec3(.16,.42,.93),on*(ln(vP.y*10.,.1)*.5+ln(vP.y*2.,.5)*.45));
        c=mix(uHot,c,smoothstep(.0,.07,vP.x-uWipe)); gl_FragColor=vec4(c,1.); }`
  });
  const LIT = [1, 1, 1], SHADE = [.36, .55, .95], WATER = [.10, .40, .93];
  const Ld = new T.Vector3(-.62, .5, -.5).normalize(), flat = Math.hypot(Ld.x, Ld.z), slope = Ld.y / flat, sx = Ld.x / flat, sz = Ld.z / flat;
  const top = H.slice();
  for (const o of houses) for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) {
    const i = Math.round((o.x + a * CELL + W / 2) / CELL), j = Math.round((o.z + b * CELL + D / 2) / CELL);
    if (Math.abs(a * CELL) <= o.w / 2 && Math.abs(b * CELL) <= o.d / 2 + .02) top[j * (NX + 1) + i] = o.y + o.h;
  }
  for (const o of trees) { const k = Math.round((o.z + D / 2) / CELL) * (NX + 1) + Math.round((o.x + W / 2) / CELL); top[k] = Math.max(top[k], o.y + o.h * .7); }
  const sunAt = (i, j, y) => {
    let s = 1;
    for (let t = 1.5; t < 46; t += t < 8 ? 1 : 2) {
      const a = i + sx * t, b = j + sz * t; if (a < 0 || b < 0 || a > NX || b > NZ) break;
      s = Math.min(s, .5 + (y + t * CELL * slope - top[Math.round(b) * (NX + 1) + Math.round(a)]) / (t * CELL * .16 + .02));
      if (s <= 0) return 0;
    }
    return s;
  };
  const shadeOf = (l, base = LIT) => [0, 1, 2].map(k => mix(SHADE[k] * (.4 + .6 * base[k]), base[k], l));
  {
    const g = new T.PlaneGeometry(W, D, NX, NZ).rotateX(-Math.PI / 2), P = g.attributes.position, C = new Float32Array(P.count * 3);
    for (let k = 0; k < P.count; k++) P.setY(k, H[k]);
    g.computeVertexNormals();
    const N = g.attributes.normal, n = new T.Vector3();
    for (let k = 0; k < P.count; k++) {
      const i = k % (NX + 1), j = (k / (NX + 1)) | 0, x = P.getX(k), z = P.getZ(k), wet = 1 - ss(.2, .27, Math.abs(z - riverZ(x)));
      const l = clamp(n.fromBufferAttribute(N, k).dot(Ld) * 1.5 - .02) * (.12 + .88 * sunAt(i, j, H[k]));
      const road = 1 - ss(.055, .085, Math.abs(z - roadZ(x))), c = shadeOf(l, road > .5 ? [.66, .78, .98] : LIT);
      for (let m = 0; m < 3; m++) C[k * 3 + m] = mix(c[m], WATER[m], wet);
      if (wet > .5) P.setY(k, .03);
    }
    g.setAttribute('color', new T.BufferAttribute(C, 3));
    var land = new T.Group(); land.add(new T.Mesh(g, landMat(true)));
    /* 옆면: 지층 */
    const pos = [], cl = [], B = -.62, edge = (pts, tone) => {
      for (let k = 0; k + 1 < pts.length; k++) {
        const [a, b] = [pts[k], pts[k + 1]], cut = [[1, .98], [.72, .8], [.4, .62], [0, .46]];
        for (let s = 0; s < 3; s++) {
          const y = (p, u) => mix(B, p[1], u), v = [[a, cut[s][0]], [b, cut[s][0]], [b, cut[s + 1][0]], [a, cut[s][0]], [b, cut[s + 1][0]], [a, cut[s + 1][0]]];
          for (const [p, u] of v) { pos.push(p[0], y(p, u), p[2]); const t = cut[s][1] * tone; cl.push(mix(.10, .86, t), mix(.30, .93, t), mix(.80, 1, t)); }
        }
      }
    };
    const ex = Array.from({ length: NX + 1 }, (_, i) => -W / 2 + i * CELL), ez = Array.from({ length: NZ + 1 }, (_, j) => -D / 2 + j * CELL), y = (x, z) => Math.max(.03, hAt(x, z));
    edge(ex.map(x => [x, y(x, D / 2), D / 2]), .62); edge(ex.map(x => [x, y(x, -D / 2), -D / 2]), .9);
    edge(ez.map(z => [W / 2, y(W / 2, z), z]), .4); edge(ez.map(z => [-W / 2, y(-W / 2, z), z]), .95);
    const s = new T.BufferGeometry(); s.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); s.setAttribute('color', new T.Float32BufferAttribute(cl, 3));
    land.add(new T.Mesh(s, landMat(false, true)));
  }
  const paint = (g, f) => { g = g.index ? g.toNonIndexed() : g; g.computeVertexNormals(); const N = g.attributes.normal, c = []; for (let k = 0; k < N.count; k++) c.push(...f(clamp(N.getX(k) * Ld.x + N.getY(k) * Ld.y + N.getZ(k) * Ld.z) * 1.35, N.getY(k))); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); return g; };
  const many = (g, m, list, put) => { const o = new T.InstancedMesh(g, m, list.length), d = new T.Object3D(); list.forEach((v, i) => { d.rotation.set(0, 0, 0); put(d, v); d.updateMatrix(); o.setMatrixAt(i, d.matrix); }); o.frustumCulled = false; return o; };
  land.add(many(paint(new T.BoxGeometry(1, 1, 1).translate(0, .5, 0), (l, up) => up > .5 ? [1, .43, .2] : shadeOf(clamp(l))), landMat(), houses, (d, o) => { d.position.set(o.x, o.y - .03, o.z); d.rotation.y = -o.a; d.scale.set(o.w, o.h + .03, o.d); }));
  land.add(many(paint(new T.ConeGeometry(1, 1, 6).translate(0, .5, 0), l => shadeOf(clamp(l), [.74, .85, 1])), landMat(), trees, (d, o) => { d.position.set(o.x, o.y - .02, o.z); d.rotation.y = o.x * 9; d.scale.set(o.r, o.h, o.r); }));
  scene.add(land);

  const paper = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); draw(x, w, h); const t = new T.CanvasTexture(c); t.anisotropy = 4; t.userData = { redraw() { x.clearRect(0, 0, w, h); draw(x, w, h); t.needsUpdate = true; } }; return t; };
  const papers = [], tex = (...a) => { const t = paper(...a); papers.push(t); return t; };
  const F = (x, px, w = 600) => x.font = `${w} ${px}px "Pretendard Variable", Pretendard, "Malgun Gothic", sans-serif`;
  const sheetMat = (map, o = 1) => new T.MeshBasicMaterial({ map, transparent: true, opacity: o, depthWrite: false });
  const flatPlane = (w, d, mat) => new T.Mesh(new T.PlaneGeometry(w, d).rotateX(-Math.PI / 2), mat);

  /* 바닥 그림자 */
  const floor = flatPlane(20, 15, sheetMat(paper(256, 192, (x, w, h) => { x.filter = 'blur(14px)'; x.fillStyle = 'rgba(3,28,96,.62)'; x.fillRect(w * .2, h * .235, w * .63, h * .56); })));
  floor.position.y = -.66; floor.renderOrder = -5; scene.add(floor);

  /* 쓸고 지나가는 빛 */
  const beam = new T.Mesh(new T.PlaneGeometry(D + .5, 3.4).rotateY(Math.PI / 2).translate(0, 1, 0), new T.MeshBasicMaterial({ color: HOT, transparent: true, opacity: .16, side: T.DoubleSide, depthWrite: false }));
  beam.renderOrder = 8; scene.add(beam);

  /* ---------- 1 점군 ---------- */
  const PM = new T.ShaderMaterial({
    transparent: true, depthWrite: true,
    uniforms: { uWipe: U.wipe, uClass: { value: 0 }, uLift: { value: 0 }, uA: { value: 1 }, uPx: { value: 3 }, uHot: U.hot },
    vertexShader: `attribute float cls; attribute float r; uniform float uWipe,uClass,uLift,uA,uPx; uniform vec3 uHot; varying vec4 vC;
      void main(){ vec3 p=position; float veg=step(.5,cls)*step(cls,1.5), b=step(1.5,cls);
        p.y+=veg*uLift*(1.5+r*.9);
        vec3 raw=mix(vec3(.45,.68,1.),vec3(1.),smoothstep(.1,1.7,position.y)*.8+r*.2);
        vec3 k=veg>.5?vec3(.42,.95,.62):(b>.5?vec3(1.,.42,.18):vec3(1.,.86,.62)*(.72+.28*r));
        vec3 c=mix(raw,k,uClass); c=mix(uHot,c,smoothstep(0.,.35,uWipe-p.x));
        vC=vec4(c,uA*(1.-veg*uLift*.75)); if(position.x>uWipe) vC.a=0.;
        vec4 m=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=vC.a<.01?0.:uPx*(1.+.35*b); }`,
    fragmentShader: `varying vec4 vC; void main(){ if(vC.a<.02||length(gl_PointCoord-.5)>.5) discard; gl_FragColor=vC; }`
  });
  {
    const p = [], c = [], r = [], add = (x, y, z, k) => { p.push(x, y, z); c.push(k); r.push(rnd()); };
    for (let n = small ? 26000 : 52000; n--;) { const x = (rnd() - .5) * W, z = (rnd() - .5) * D; if (Math.abs(z - riverZ(x)) > .24 || rnd() < .1) add(x, hAt(x, z), z, 0); }
    for (const o of trees) for (let n = small ? 9 : 17; n--;) { const u = Math.sqrt(rnd()), a = rnd() * 6.3; add(o.x + Math.cos(a) * o.r * u * 1.3, o.y + o.h * (1 - u * .8), o.z + Math.sin(a) * o.r * u * 1.3, 1); }
    for (const o of houses) for (let n = small ? 40 : 80; n--;) { const a = rnd() - .5, b = rnd() - .5, C = Math.cos(o.a), S = Math.sin(o.a); add(o.x + a * o.w * C - b * o.d * S, o.y + (rnd() < .7 ? o.h : o.h * rnd()), o.z + a * o.w * S + b * o.d * C, 2); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('cls', new T.Float32BufferAttribute(c, 1)); g.setAttribute('r', new T.Float32BufferAttribute(r, 1));
    var cloud = new T.Points(g, PM); cloud.frustumCulled = false; scene.add(cloud);
  }

  /* ---------- 2·3 레이어와 도면 ---------- */
  const ribbon = (segs, w, color, o = 1) => {
    const p = [];
    for (const [a, b, c, d] of segs) { const l = Math.hypot(c - a, d - b) || 1, nx = -(d - b) / l * w / 2, nz = (c - a) / l * w / 2; p.push(a + nx, 0, b + nz, c + nx, 0, d + nz, c - nx, 0, d - nz, a + nx, 0, b + nz, c - nx, 0, d - nz, a - nx, 0, b - nz); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    const m = new T.Mesh(g, new T.MeshBasicMaterial({ color, transparent: true, opacity: o, side: T.DoubleSide, depthWrite: false })); m.userData.o = o; return m;
  };
  const loop = p => p.map((a, i) => [...a, ...p[(i + 1) % p.length]]);
  const curve = (f, off) => { const s = []; for (let x = -6; x < 5.95; x += .1) s.push([x, f(x) + off, x + .1, f(x + .1) + off]); return s; };
  const fan = (list, color, o) => { const p = []; for (const q of list) for (const k of [0, 1, 2, 0, 2, 3]) p.push(q[k][0], 0, q[k][1]); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); const m = new T.Mesh(g, new T.MeshBasicMaterial({ color, transparent: true, opacity: o, side: T.DoubleSide, depthWrite: false })); m.userData.o = o; return m; };
  const box = [[-6, -4], [6, -4], [6, 4], [-6, 4]], plate = o => fan([box], '#ffffff', o);
  const Lc = new T.Group(), Lp = new T.Group(), Lx = new T.Group();
  Lc.add(plate(.1), ribbon(loop(box), .03, '#fff', .8), ribbon(contours.filter(c => !c[4]), .013, '#fff', .62), ribbon(contours.filter(c => c[4]), .032, '#fff', .95));
  Lp.add(plate(.12), ribbon(loop(box), .03, '#fff', .8), fan(parcels.filter((_, i) => i % 7 === 2 || i % 7 === 3), '#ffffff', .3), fan([parcels[PICK]], HOT, .95),
    ribbon(parcels.flatMap(loop), .024, '#fff', .95), ribbon([...curve(riverZ, -.24), ...curve(riverZ, .24)], .03, '#9cc4ff', 1), ribbon([...curve(roadZ, -.08), ...curve(roadZ, .08)], .024, '#ffd2bf', 1));
  const pk = parcels[PICK], pc = [0, 1].map(k => pk.reduce((s, a) => s + a[k], 0) / 4);
  const dim = [[pk[0][0], pk[0][1] + .13, pk[1][0], pk[1][1] + .13], [pk[0][0], pk[0][1] + .04, pk[0][0], pk[0][1] + .2], [pk[1][0], pk[1][1] + .04, pk[1][0], pk[1][1] + .2]];
  Lx.add(flatPlane(W, D, sheetMat(tex(2048, 1365, (x, w, h) => {
    const s = w / W; x.textAlign = 'center'; x.textBaseline = 'middle';
    parcels.forEach((p, i) => { if (area(p) < .33) return; const cx = p.reduce((a, b) => a + b[0], 0) / 4, cz = p.reduce((a, b) => a + b[1], 0) / 4; F(x, 29, i === PICK ? 800 : 600); x.fillStyle = 'rgba(255,255,255,.95)'; x.fillText(`${lot(i)} ${use[i % 7]}`, (cx + W / 2) * s, (cz + D / 2) * s); });
  }))), ribbon(dim, .022, '#ffd2bf', 1));
  const crossH = ribbon([[-6, 0, 6, 0]], .02, '#fff', 1), crossV = ribbon([[0, -4, 0, 4]], .02, '#fff', 1), cross = ribbon(loop([[-.1, -.1], [.1, -.1], [.1, .1], [-.1, .1]]), .026, '#fff', 1); Lx.add(crossH, crossV, cross);
  [Lc, Lp, Lx].forEach((g, i) => { g.children.forEach((m, k) => m.renderOrder = 2 + i * 2 + k * .1); scene.add(g); });
  const posts = new T.LineSegments(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(box.flatMap(([x, z]) => [x, 0, z, x, 1, z]), 3)), new T.LineBasicMaterial({ color: '#fff', transparent: true, opacity: .5 })); scene.add(posts);
  const fade = (g, a) => { g.visible = a > .01; g.traverse(m => { if (m.material) m.material.opacity = (m.userData.o ?? 1) * a; }); };

  /* ---------- 4 사진 ---------- */
  const shots = [-4.6, -2.7, -1.0, .8, 2.7, 4.6].map((x, i) => {
    const z = roadZ(x) + (i % 2 ? .12 : -.1), y = hAt(x, z), g = new T.Group(); g.position.set(x, y, z);
    const pole = new T.Mesh(new T.CylinderGeometry(.018, .018, 1, 6).translate(0, .5, 0), new T.MeshBasicMaterial({ color: HOT })), dot = new T.Mesh(new T.SphereGeometry(.09, 18, 12), new T.MeshBasicMaterial({ color: HOT }));
    const frame = new T.Group(), rt = new T.WebGLRenderTarget(384, 288, { samples: 4 });
    frame.add(new T.Mesh(new T.PlaneGeometry(1.5, 1.17), new T.MeshBasicMaterial({ color: '#fff' })), new T.Mesh(new T.PlaneGeometry(1.4, 1.05), new T.MeshBasicMaterial({ map: rt.texture })));
    frame.children[1].position.z = .01; g.add(pole, dot, frame); scene.add(g); return { g, pole, frame, rt, x, z, y, h: i % 2 ? 1.75 : 1.2 };
  });
  const walk = ribbon(curve(roadZ, 0).filter(s => s[0] > -4.7 && s[0] < 4.6), .05, HOT); walk.position.y = .24; scene.add(walk);
  const snap = () => {
    const c = new T.PerspectiveCamera(52, 4 / 3, .02, 40), hide = scene.children.filter(o => o !== land), was = hide.map(o => o.visible);
    hide.forEach(o => o.visible = false); land.visible = true; U.wipe.value = -7; U.line.value = 0; gl.setClearColor('#a9ccff', 1);
    shots.forEach((s, i) => { const back = i % 2 ? 1 : -1; c.position.set(s.x - .5 * back, s.y + .34, s.z + .28); c.lookAt(s.x + 1.3 * back, s.y + .3, s.z - .75); gl.setRenderTarget(s.rt); gl.clear(); gl.render(scene, c); });
    gl.setRenderTarget(null); gl.setClearColor(0, 0); hide.forEach((o, i) => o.visible = was[i]); U.line.value = 1;
  };

  /* ---------- 5 표 ---------- */
  const COL = 8, ROW = 11, cw = W / COL, rh = D / ROW, cells = [];
  const head = ['번호', '지번', '지목', '면적(㎡)', '표고(m)', '조사일', '관리번호', '비고'];
  const bad = { '3,2': ['', '전'], '6,3': ['1 2O4', '1204'], '8,5': ['26.3.5', '2026-03-05'], '4,6': ['B-0013', 'B-0014'], '9,2': ['ㅁ답', '답'] };
  const val = (r, c, fixed) => { const b = bad[`${r},${c}`]; if (b) return b[+fixed]; const i = r * 5 % parcels.length; return [r, lot(i), use[i % 7], Math.round(area(parcels[i]) * 2500), (20 + H[(r * 13 * (NX + 1) + r * 17)] * 40).toFixed(1), `2026-03-${String(2 + r).padStart(2, '0')}`, `B-${String(9 + r).padStart(4, '0')}`, r % 4 ? '' : '확인'][c]; };
  for (let r = 0; r < ROW; r++) for (let c = 0; c < COL; c++) cells.push({ r, c, x: -W / 2 + (c + .5) * cw, z: -D / 2 + (r + .5) * rh, bad: !!bad[`${r},${c}`], h: 0 });
  cells.forEach(o => { let s = 0; for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) s += Math.max(.05, hAt(o.x + a * cw / 5, o.z + b * rh / 5)); o.h = s / 25; });
  const barG = paint(new T.BoxGeometry(1, 1, 1).translate(0, .5, 0), (l, up) => { const t = up > .5 ? 1 : .35 + .5 * clamp(l); return up > .5 ? [1, 1, 1] : [t * .72, t * .88, 1]; });
  const bars = new T.InstancedMesh(barG, new T.MeshBasicMaterial({ vertexColors: true }), cells.length); bars.frustumCulled = false;
  cells.forEach((_, i) => bars.setColorAt(i, col('#fff'))); scene.add(bars);
  const grid = fixed => { const m = flatPlane(W, D, sheetMat(tex(2048, 1365, (x, w, h) => { x.textAlign = 'center'; x.textBaseline = 'middle'; for (const o of cells) { const b = !fixed && o.bad; F(x, o.r ? 40 : 38, o.r && !b ? 500 : 750); x.fillStyle = o.r && !b ? INK : '#fff'; x.fillText(o.r ? val(o.r, o.c, fixed) : head[o.c], (o.x + W / 2) / W * w, (o.z + D / 2) / D * h); } }))); m.position.y = .13; m.renderOrder = 3; scene.add(m); return m; };
  const g0 = grid(false), g1 = grid(true), O = new T.Object3D(), cA = new T.Color(), cB = new T.Color();
  const setBars = (p) => {
    const flatT = ss(4.74, 4.9, p), fix = ss(5.1, 5.24, p), out = ss(5.52, 5.8, p), edge = mix(-6.6, 6.6, ss(4.45, 4.74, p));
    bars.visible = p > 4.45 && out < 1; g0.visible = g1.visible = flatT > .9 && out < .1;
    if (!bars.visible) return;
    g0.material.opacity = ss(.9, 1, flatT) * (1 - fix); g1.material.opacity = ss(.9, 1, flatT) * fix * (1 - out * 10);
    cells.forEach((o, i) => {
      const s = clamp((edge - o.x) / .8 + .5) * (1 - out); O.position.set(o.x, mix(0, -.4, out), o.z); O.scale.set(Math.max(.001, cw * .965 * s), Math.max(.001, mix(o.h, .1, flatT)), Math.max(.001, rh * .93 * s)); O.updateMatrix(); bars.setMatrixAt(i, O.matrix);
      cA.set('#a9ccff').lerp(cB.set('#ffffff'), clamp(o.h / 1.4)); cA.lerp(cB.set(!o.r ? INK : o.bad ? HOT : '#ffffff'), flatT); if (o.bad) cA.lerp(cB.set('#ffffff'), fix); bars.setColorAt(i, cA);
    });
    bars.instanceMatrix.needsUpdate = bars.instanceColor.needsUpdate = true;
  };

  /* ---------- 6 문서 ---------- */
  const PW = 720, PH = 1018, page = draw => tex(PW, PH, (x, w, h) => { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.fillStyle = INK; x.textBaseline = 'alphabetic'; x.textAlign = 'left'; draw(x, w, h); });
  const mini = (x, ox, oy, s) => { x.strokeStyle = BLUE; for (const c of contours) { x.lineWidth = c[4] ? 2 : .8; x.beginPath(); x.moveTo(ox + (c[0] + 6) * s, oy + (c[1] + 4) * s); x.lineTo(ox + (c[2] + 6) * s, oy + (c[3] + 4) * s); x.stroke(); } };
  const pages = [
    page((x, w, h) => { x.fillStyle = BLUE; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; F(x, 74, 800); x.fillText('성과 보고서', 64, 190); F(x, 32, 500); x.fillText('현황 측량 및 조사', 66, 246); x.save(); x.globalCompositeOperation = 'screen'; mini(x, 64, 470, 49); x.restore(); x.strokeStyle = '#fff'; x.lineWidth = 3; x.strokeRect(64, 470, 588, 392); }),
    page((x, w) => { F(x, 44, 800); x.fillText('위치도', 56, 96); mini(x, 56, 150, 50.5); x.strokeStyle = INK; x.lineWidth = 3; x.strokeRect(56, 150, 606, 404); F(x, 26, 500);['범례', '주곡선  1m', '계곡선  5m', '도로', '하천'].forEach((t, i) => x.fillText(t, 56, 640 + i * 52)); x.fillStyle = HOT; x.beginPath(); x.arc(400, 330, 16, 0, 7); x.fill(); }),
    page((x, w) => { F(x, 44, 800); x.fillText('토지 조서', 56, 96); for (let r = 0; r < 17; r++) { const y = 150 + r * 46; if (!r) { x.fillStyle = INK; x.fillRect(56, y, 608, 46); } x.strokeStyle = '#b9c6e4'; x.lineWidth = 1.5; x.strokeRect(56, y, 608, 46); F(x, 24, r ? 500 : 700); x.fillStyle = r ? INK : '#fff';[1, 2, 3, 4].forEach((c, k) => x.fillText(r ? val((r - 1) % 10 + 1, c, true) : head[c], 76 + k * 150, y + 32)); } }),
    page((x, w) => { F(x, 44, 800); x.fillText('현장 사진', 56, 96); for (let k = 0; k < 6; k++) { const a = 56 + k % 2 * 312, b = 150 + (k / 2 | 0) * 272; const sky = x.createLinearGradient(0, b, 0, b + 210); sky.addColorStop(0, '#a9ccff'); sky.addColorStop(1, '#e9f2ff'); x.fillStyle = sky; x.fillRect(a, b, 296, 210); x.save(); x.beginPath(); x.rect(a, b, 296, 210); x.clip(); [['#7ea6ee', 95, 34], ['#4b7fe0', 130, 26], ['#ffffff', 172, 12]].forEach(([c, y, m], q) => { x.fillStyle = c; x.beginPath(); x.moveTo(a, b + 210); for (let i = 0; i <= 296; i += 8) x.lineTo(a + i, b + y - m * Math.sin(i / 60 + k * 1.7 + q * 2)); x.lineTo(a + 296, b + 210); x.fill(); }); x.fillStyle = HOT; x.fillRect(a + 60 + k * 26, b + 146, 34, 26); x.restore(); x.fillStyle = INK; F(x, 22, 500); x.fillText(`${k + 1}. 사업구간 전경`, a, b + 240); } }),
    page((x, w) => { F(x, 44, 800); x.fillText('횡단면도', 56, 96); for (let k = 0; k < 4; k++) { const b = 200 + k * 200; x.strokeStyle = '#c4d2f0'; x.lineWidth = 1; for (let i = 0; i <= 12; i++) { x.beginPath(); x.moveTo(56 + i * 50.6, b - 40); x.lineTo(56 + i * 50.6, b + 110); x.stroke(); } x.strokeStyle = BLUE; x.lineWidth = 5; x.beginPath(); for (let i = 0; i <= 60; i++) x.lineTo(56 + i * 10.1, b + 100 - hAt(-4 + k * 2.4, -4 + i * .133) * 70); x.stroke(); F(x, 24, 600); x.fillStyle = INK; x.fillText(`No.${k * 20}`, 56, b - 52); } })
  ].map((t, i) => { const m = new T.Mesh(new T.BoxGeometry(3.3, .05, 4.666), [1, 1, 0, 1, 1, 1].map(s => new T.MeshBasicMaterial(s ? { color: '#bcd3ff' } : { map: t }))); scene.add(m); return m; });
  const clip = new T.Mesh(new T.BoxGeometry(.36, .42, 4.72), new T.MeshBasicMaterial({ color: HOT })); scene.add(clip);

  /* ---------- 7 검수 ---------- */
  const files = [['평면도', 'DWG'], ['필지', 'SHP', '.prj 없음'], ['토지조서', 'XLSX'], ['현장사진', 'JPG'], ['등고선', 'DXF'], ['점군', 'LAS'], ['최종 (2)', 'PDF', '이름 규칙'], ['위치도', 'PNG'], ['횡단면도', 'DWG'], ['속성', 'DBF', '0바이트'], ['사진대지', 'HWPX'], ['정사영상', 'TIF']].map(([n, e, err], i) => {
    const face = done => tex(512, 400, (x, w, h) => { const b = done && err; x.fillStyle = b ? HOT : '#fff'; x.fillRect(0, 0, w, h); x.fillStyle = b ? '#fff' : BLUE; F(x, 118, 800); x.textAlign = 'left'; x.fillText(e, 34, 150); x.fillStyle = b ? '#fff' : INK; F(x, 50, 600); x.fillText(n, 38, 240); if (done) { if (err) { F(x, 50, 800); x.fillText(err, 38, 340); } else { x.strokeStyle = BLUE; x.lineWidth = 26; x.lineCap = x.lineJoin = 'round'; x.beginPath(); x.moveTo(370, 318); x.lineTo(408, 354); x.lineTo(470, 280); x.stroke(); } } else { x.fillStyle = '#c4d6fb'; x.fillRect(38, 304, 250, 26); } });
    const m = new T.Mesh(new T.BoxGeometry(2.62, .09, 2.05), [1, 1, 0, 1, 1, 1].map(s => new T.MeshBasicMaterial(s ? { color: '#9dbdf7' } : { map: null }))); m.userData = { a: face(false), b: face(true), x: (i % 4 - 1.5) * 2.95, z: ((i / 4 | 0) - 1) * 2.4, sx: ((i * 5 % 12) % 4 - 1.5) * 2.5 + Math.sin(i * 9) * .7, sz: (((i * 5 % 12) / 4 | 0) - 1) * 2 + Math.cos(i * 5) * .6, sr: Math.sin(i * 4.7) * .75 }; m.material[2].map = m.userData.a; scene.add(m); return m;
  });
  const bar = new T.Mesh(new T.BoxGeometry(.05, .3, 7.4), new T.MeshBasicMaterial({ color: HOT })); scene.add(bar);

  /* ---------- 0 프로그램 타일 ---------- */
  const rr = (s, r) => { const q = new T.Shape(), a = s / 2; q.moveTo(-a + r, -a); q.lineTo(a - r, -a); q.quadraticCurveTo(a, -a, a, -a + r); q.lineTo(a, a - r); q.quadraticCurveTo(a, a, a - r, a); q.lineTo(-a + r, a); q.quadraticCurveTo(-a, a, -a, a - r); q.lineTo(-a, -a + r); q.quadraticCurveTo(-a, -a, -a + r, -a); return q; };
  const tileG = new T.ExtrudeGeometry(rr(.93, .24), { depth: .13, bevelEnabled: false }).translate(0, 0, -.14);
  const tiles = [['lidar', -4.7, -2.4, 1.0, '#0b7fae'], ['gis', -2.7, -3.0, .95, '#066ca8'], ['cad', -.5, -2.6, 1.3, '#7fb2ec'], ['quad', 1.9, -3.1, 1.0, '#1c55c9'], ['vault', 4.5, -2.3, 1.1, '#5721b0'], ['photo', -4.0, 1.1, 1.5, '#c2440a'], ['access', -1.6, .9, 1.0, '#077a53'], ['sheet', .7, 1.7, 1.35, '#055f45'], ['pdf', 2.9, .5, 1.05, '#b31b1b'], ['qa', 5.0, 1.5, 1.35, '#3d1a86']].map(([k, x, z, up, c], i) => {
    const g = new T.Group(), y = hAt(x, z), t = new T.TextureLoader().load(ICONS[k], () => wake()); t.anisotropy = 4;
    const body = new T.Group(); body.add(new T.Mesh(tileG, new T.MeshBasicMaterial({ color: c })), new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: t, transparent: true }))); body.children[1].position.z = .005;
    const pole = new T.Mesh(new T.CylinderGeometry(.013, .013, 1, 5).translate(0, .5, 0), new T.MeshBasicMaterial({ color: '#0b57e3' })), foot = new T.Mesh(new T.CylinderGeometry(.075, .075, .02, 20), new T.MeshBasicMaterial({ color: HOT }));
    g.position.set(x, y, z); g.add(pole, foot, body); scene.add(g); return { g, body, pole, foot, up, i };
  });

  /* ---------- 카메라 ---------- yaw, pitch(도), 가로·세로로 담을 크기, 바라볼 곳 */
  const V = [[24, 33, 13.2, 9.4, 0, .5, 0], [-22, 27, 13.4, 8.6, 0, .55, 0], [33, 29, 14, 11, 0, 1.5, 0], [0, 89.4, 12.8, 8.8, 0, 0, 0], [-10, 24, 11.6, 8, 0, .95, 0], [14, 52, 13, 9, 0, .3, 0], [-6, 50, 12.6, 8, 0, .2, 0], [10, 56, 12.8, 9, 0, 0, 0]];
  let vw = 1, vh = 1, p = 0, goal = 0, on = true, raf = 0, last = 0, px = 0, py = 0, mx = 0, my = 0;
  const Q = new T.Vector3();
  function place(t) {
    const k = clamp(Math.floor(p), 0, 7), f = ss(.12, .88, p - k), a = V[k], b = V[Math.min(7, k + 1)], v = a.map((n, i) => mix(n, b[i], f)), narrow = vw < 860 && vh > vw * .8, s = ss(0, 1, p);
    const fw = narrow ? mix(.77, .77, s) : mix(.47, .53, s), fh = narrow ? .44 : vh < 520 ? .74 : .9, cx = narrow ? .5 : mix(.72, .665, s), cy = narrow ? mix(.7, .32, s) : vh < 520 ? .56 : mix(.55, .5, s);
    const tan = Math.tan(cam.fov / 2 * Math.PI / 180) * 2, d = Math.max(v[2] / (tan * vw / vh * fw), v[3] / (tan * fh));
    const sway = still ? 0 : 1, yaw = (v[0] + sway * (Math.sin(t * .22) * 4 * (1 - s) + px * 5 * (1 - ss(2.6, 2.9, p) * (1 - ss(3.1, 3.4, p))))) * Math.PI / 180, pit = (Math.min(89.4, v[1] + sway * py * 2.5)) * Math.PI / 180;
    cam.position.set(v[4] + Math.sin(yaw) * Math.cos(pit) * d, v[5] + Math.sin(pit) * d, v[6] + Math.cos(yaw) * Math.cos(pit) * d); cam.lookAt(v[4], v[5], v[6]); cam.aspect = vw / vh;
    cam.setViewOffset(vw, vh, (.5 - cx) * vw, (.5 - cy) * vh, vw, vh); cam.updateMatrixWorld();
  }
  function pose(t) {
    /* 경계선 하나가 장면을 바꾼다 */
    const w = p < 1.3 ? mix(-6.3, 6.3, ss(.3, .8, p)) : p < 2.3 ? mix(6.3, -6.3, ss(1.45, 1.8, p)) : p < 3.4 ? mix(-6.3, 6.3, ss(2.5, 2.8, p)) : p < 4.4 ? mix(6.3, -6.3, ss(3.45, 3.8, p)) : mix(-6.3, 6.3, ss(4.45, 4.74, p));
    U.wipe.value = w; land.visible = w < 6.2; beam.visible = Math.abs(w) < 6.2; beam.position.x = w;
    floor.material.opacity = p < 2.4 ? 1 : mix(1, .75, ss(2.4, 2.8, p)) * (1 - ss(2.6, 3, p) * (1 - ss(3.1, 3.5, p)) * .8) * (1 - ss(5.5, 5.8, p)); floor.visible = floor.material.opacity > .01;
    cloud.visible = p > .3 && p < 1.85; PM.uniforms.uA.value = 1 - ss(1.5, 1.8, p); PM.uniforms.uClass.value = ss(.8, .95, p); PM.uniforms.uLift.value = ss(1.06, 1.4, p);
    U.tint.value = ss(1.5, 1.7, p) * (1 - ss(2.3, 2.5, p));
    const e = ss(1.6, 1.95, p) * (1 - ss(2.2, 2.55, p)), lay = ss(1.55, 1.75, p) * (1 - ss(3.35, 3.55, p));
    land.position.y = floor.position.y + .66 - 1.0 * e; if (p < 5.5) floor.position.y = -.66;
    Lc.position.y = 2.5 * e; Lp.position.y = 4.1 * e; fade(Lc, lay); fade(Lp, lay); posts.visible = e > .02; posts.position.y = -.6 * e; posts.scale.y = 4.7 * e || .001;
    const cad = ss(2.72, 2.9, p) * (1 - ss(3.25, 3.45, p)); Lx.position.y = .02; fade(Lx, cad);
    { const r = ss(2.75, 3.12, p); cross.position.set(mix(-4.2, pc[0], r), .03, mix(2.6, pc[1], r)); crossV.position.x = cross.position.x; crossH.position.z = cross.position.z; }
    shots.forEach((s, i) => { const a = ss(3.62 + i * .04, 3.86 + i * .04, p) * (1 - ss(4.42, 4.58, p)); s.g.visible = a > .01; if (!s.g.visible) return; s.pole.scale.y = Math.max(.01, s.h * a - .5 * a); s.frame.position.y = s.h * a; s.frame.scale.setScalar(Math.max(.01, a)); s.frame.quaternion.copy(cam.quaternion); });
    walk.visible = p > 3.6 && p < 4.5; walk.geometry.setDrawRange(0, Math.floor(ss(3.62, 4.0, p) * walk.geometry.attributes.position.count / 6) * 6);
    setBars(p);
    pages.forEach((m, i) => {
      const a = ss(5.6 + i * .035, 5.84 + i * .035, p), j = ss(6.12, 6.38, p), out = ss(6.56, 6.76, p); m.visible = a > .01 && out < 1; if (!m.visible) return;
      const c = i - 2; m.position.set(mix(c * 2.35, 0, j), mix(6 + i, mix(.05 + i * .06, .33 - i * .062, j), a), mix(Math.abs(c) * .22 - .1, 0, j) + (1 - a) * -3); m.rotation.set(0, mix(-c * .09, (i % 2 ? .012 : -.012) * i, j), (1 - a) * (i % 2 ? .8 : -.8)); m.scale.setScalar(mix(1, .02, out));
    });
    { const j = ss(6.32, 6.44, p), out = ss(6.52, 6.6, p); clip.visible = j > .01 && out < 1; clip.position.set(-1.62, mix(2.4, .2, j), 0); clip.scale.setScalar(Math.max(.01, 1 - out)); }
    const sc = mix(-6, 6.6, ss(6.97, 7.26, p));
    files.forEach((m, i) => { const a = ss(6.54 + i * .006, 6.66 + i * .006, p); m.visible = a > .01; if (!m.visible) return; const u = m.userData, d = sc > u.x; const q = ss(6.76 + i * .006, 6.86 + i * .006, p); m.position.set(mix(u.sx, u.x, q) * a, .05 + (1 - q) * i * .1 + Math.sin(q * Math.PI) * .9, mix(u.sz, u.z, q) * a); m.rotation.y = u.sr * (1 - q); m.scale.setScalar(Math.max(.01, a)); const n = d ? u.b : u.a; if (m.material[2].map !== n) { m.material[2].map = n; m.material[2].needsUpdate = true; } });
    bar.visible = p > 6.97 && sc > -5.9 && sc < 6.5; bar.position.set(sc, .25, 0);
    tiles.forEach(o => { const a = 1 - ss(.12 + o.i * .02, .34 + o.i * .02, p); o.g.visible = a > .01; if (!o.g.visible) return; const y = o.up + (still ? 0 : Math.sin(t * 1.1 + o.i * 1.9) * .05) + (1 - a) * 1.4; o.body.position.y = y; o.pole.scale.y = Math.max(.01, (y - .5) * a); o.body.scale.setScalar(Math.max(.01, a)); o.foot.scale.setScalar(Math.max(.01, a)); o.body.quaternion.copy(cam.quaternion); });
  }
  const spots = labels.map(el => ({ el, at: el.dataset.at.split(',').map(Number), from: +el.dataset.from, to: +el.dataset.to }));
  function tags() { for (const s of spots) { const a = ss(s.from, s.from + .06, p) * (1 - ss(s.to - .06, s.to, p)); s.el.style.opacity = a; if (a < .01) { s.el.style.visibility = 'hidden'; continue; } s.el.style.visibility = 'visible'; Q.set(...s.at).project(cam); const w = s.el.offsetWidth / 2 + 8, x = clamp((Q.x + 1) / 2 * vw, w, vw - w); s.el.style.transform = `translate(${x}px,${(1 - Q.y) / 2 * vh}px) translate(-50%,-50%)`; } }
  function draw(ms) { const t = ms / 1000; place(t); pose(t); gl.render(scene, cam); tags(); }
  let q = 1, slow = 0, seen = 0, size = '';
  function tick(ms) {
    raf = 0; if (!on || document.hidden) return;
    /* 휴대폰: 멈춰 있을 때는 초당 30장, 움직임이 버거우면 해상도를 낮춘다 */
    if (small && !still && p === goal && ms - last < 30) { raf = requestAnimationFrame(tick); return; }
    if (small && p !== goal) { slow += ms - last < 200 ? ms - last : 0; if (++seen === 40) { if (slow / 40 > 24 && q > .7) { q -= .17; api.resize(true); } slow = seen = 0; } }
    const dt = Math.min(.05, (ms - last) / 1000 || .016); last = ms;
    p = still ? Math.round(goal) : Math.abs(goal - p) < .0006 ? goal : p + (goal - p) * (1 - Math.exp(-dt * 7)); px += (mx - px) * dt * 3; py += (my - py) * dt * 3;
    draw(ms); if (!still) raf = requestAnimationFrame(tick);
  }
  const wake = () => { if (on && !raf) raf = requestAnimationFrame(tick); };
  if (matchMedia('(hover:hover)').matches) addEventListener('pointermove', e => { mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; }, { passive: true });
  document.addEventListener('visibilitychange', wake);
  const api = {
    setProgress(v) { goal = clamp(v, 0, 7.5); wake(); }, visible(v) { on = v; wake(); },
    resize() { vw = canvas.clientWidth; vh = canvas.clientHeight; const r = Math.min(devicePixelRatio || 1, vw < 860 ? 1.6 : 1.75) * q, k = [vw, vh, r].join(); if (k === size) return; size = k; gl.setPixelRatio(r); gl.setSize(vw, vh, false); PM.uniforms.uPx.value = (vw < 860 ? 1.7 : clamp(vw / 560, 1.8, 3)) * r; wake(); },
    still(v) { on = false; p = goal = v; draw(0); } /* 점검용: 한 장면만 그리기 */
  };
  snap(); api.resize();
  const text = '성과보고서현황측량및조사위치도범례주곡선계도로하천토지조서장진사업구간전경횡단면번호목적표고일관리비확인대답임평등정사영상필점군속최종좌록없음이름규칙바트㎡ABDFGHJLNOPSVWXYZ0123456789.,-()';
  Promise.race([Promise.all([500, 600, 750, 800].map(w => document.fonts.load(`${w} 40px "Pretendard Variable"`, text))), new Promise(r => setTimeout(r, 6000))]).then(() => { papers.forEach(t => t.userData.redraw()); wake(); }, () => {});
  return api;
}
window.Land = { init };
}
