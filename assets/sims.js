// Illustrative 3D sketches of the phenomena in this research. They are not results from the papers,
// and all colours are normalised (0 to 1) with no physical units.
// three.js is hosted locally (assets/vendor) and loaded only when the section nears the viewport.
// Plain scripts only, so the page also works when opened straight from disk (file://).
// Nothing animates until the visitor presses Play.
(function () {
const section = document.getElementById('simulations');
if (!section) return;
function fail(msg) {
  document.querySelectorAll('.readout').forEach(function (r) { r.textContent = msg; });
}
function loadThree(cb) {
  if (window.THREE) return cb(window.THREE);
  const s = document.createElement('script');
  s.src = 'assets/vendor/three.min.js?v=160';
  s.onload = function () { cb(window.THREE); };
  s.onerror = function () { fail('Could not load the 3D library.'); };
  document.head.appendChild(s);
}
const io = new IntersectionObserver(function (entries) {
  if (!entries.some(function (e) { return e.isIntersecting; })) return;
  io.disconnect(); loadThree(init);
}, { rootMargin: '500px' });
io.observe(section);

function init(THREE) {
  let rafId = null, last = 0;
  const views = [];
  const el = function (id) { return document.getElementById(id); };
  const mod = function (a, b) { return ((a % b) + b) % b; };
  const wrap = function (a) { return mod(a + Math.PI, 2 * Math.PI) - Math.PI; };
  const anyPlaying = function () { return views.some(function (v) { return v.playing; }); };

  // ---------- colour maps: rainbow or viridis, as a 256-entry table (linear values for vertices, sRGB bytes for the shader) ----------
  const LUT = new Float32Array(256 * 3), PAL = new Uint8Array(256 * 4);
  const HUE = [[0, 252], [0.25, 180], [0.5, 120], [0.75, 60], [1, 0]];
  const VIRIDIS = ['#440154', '#482878', '#3E4A89', '#31688E', '#26828E', '#1F9E89', '#35B779', '#6DCD59', '#B4DE2C', '#FDE725'].map(function (h) { return [1, 3, 5].map(function (i) { return parseInt(h.slice(i, i + 2), 16) / 255; }); });
  function rainbowRGB(v) {
    let k = 0; while (k < 3 && v > HUE[k + 1][0]) k++;
    const f = (v - HUE[k][0]) / (HUE[k + 1][0] - HUE[k][0]), h = (HUE[k][1] + (HUE[k + 1][1] - HUE[k][1]) * f) / 60;
    return [0, 4, 2].map(function (o) { return Math.max(0, Math.min(1, Math.abs(mod(h + o, 6) - 3) - 1)); });
  }
  function viridisRGB(v) {
    const x = v * (VIRIDIS.length - 1), i = Math.min(VIRIDIS.length - 2, Math.floor(x)), f = x - i;
    return [0, 1, 2].map(function (c) { return VIRIDIS[i][c] + (VIRIDIS[i + 1][c] - VIRIDIS[i][c]) * f; });
  }
  const toLinear = function (c) { return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  const palTex = new THREE.DataTexture(PAL, 256, 1, THREE.RGBAFormat);
  palTex.minFilter = palTex.magFilter = THREE.LinearFilter; palTex.generateMipmaps = false;
  function setMap(name) {
    for (let i = 0; i < 256; i++) {
      const s = name === 'viridis' ? viridisRGB(i / 255) : rainbowRGB(i / 255);
      for (let c = 0; c < 3; c++) { LUT[3 * i + c] = toLinear(s[c]); PAL[4 * i + c] = Math.round(s[c] * 255); }
      PAL[4 * i + 3] = 255;
    }
    palTex.needsUpdate = true; section.setAttribute('data-colormap', name);
  }
  setMap('rainbow');
  const lutIdx = function (v) { return 3 * Math.max(0, Math.min(255, Math.round(v * 255))); };

  // ---------- shared view: renderer, camera, lights, drag-to-rotate, own play state ----------
  function makeView(id, camZ, fov) {
    const cv = el(id);
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); }
    catch (e) { fail('3D graphics (WebGL) is not available in this browser.'); return null; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(fov || 32, 1, 0.1, 50);
    camera.position.set(0, 0, camZ); camera.lookAt(0, 0, 0);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x9aa5b1, 1.7));
    const dl = new THREE.DirectionalLight(0xffffff, 1.3); dl.position.set(3, 4, 5); scene.add(dl);
    const pivot = new THREE.Group(); scene.add(pivot);
    const v = { cv: cv, renderer: renderer, scene: scene, camera: camera, pivot: pivot, yaw: 0.6, pitch: 0.45, drag: false, visible: false, playing: false, t: 0, update: null, button: document.querySelector('[data-play="' + id + '"]') };
    v.render = function () { pivot.rotation.set(v.pitch, v.yaw, 0, 'YXZ'); renderer.render(scene, camera); };
    v.size = function () { const w = cv.clientWidth || 300, h = cv.clientHeight || Math.round(w * 0.75); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
    v.setPlaying = function (on) {
      v.playing = on;
      if (v.button) { v.button.innerHTML = on ? '&#10074;&#10074; Pause' : '&#9654; Play'; v.button.setAttribute('aria-pressed', on ? 'true' : 'false'); }
      syncAll(); if (on) kick();
    };
    if (v.button) v.button.addEventListener('click', function () { v.setPlaying(!v.playing); });
    let px = 0, py = 0;
    cv.addEventListener('pointerdown', function (e) { v.drag = true; px = e.clientX; py = e.clientY; cv.setPointerCapture(e.pointerId); cv.style.cursor = 'grabbing'; });
    cv.addEventListener('pointermove', function (e) {
      if (!v.drag) return;
      v.yaw += (e.clientX - px) * 0.01; v.pitch = Math.max(-1.4, Math.min(1.4, v.pitch + (e.clientY - py) * 0.01)); px = e.clientX; py = e.clientY;
      v.render();
    });
    function end() { v.drag = false; cv.style.cursor = 'grab'; }
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
    cv.style.cursor = 'grab';
    v.size(); views.push(v); return v;
  }
  function renderAll() { views.forEach(function (v) { if (v.visible) { if (v.update) v.update(v.t, 0); v.render(); } }); }

  // ---------- 1. Thick-walled cylinder, assumed shell mode (n waves around, one half-wave along the axis) ----------
  const ringV = makeView('sim-ring', 6.2);
  let ringN = 2, ringAmp = 0.6;
  const Ri = 0.62, Ro = 1.0, L = 1.9, NT = 96, NZ = 28, NR = 5;
  if (ringV) {
    const base = [], idx = [], info = [];
    function grid(nu, nv, f) {
      const o = base.length / 3;
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = f(i / nu, j / nv); base.push(p[0], p[1], p[2]); info.push(p[3], p[4], p[5]); }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
        const a = o + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; idx.push(a, c, b, b, c, d);
      }
    }
    const cyl = function (r) { return function (u, v) { const th = u * 2 * Math.PI, z = (v - 0.5) * L; return [r * Math.cos(th), r * Math.sin(th), z, r, th, z]; }; };
    const cap = function (zc) { return function (u, v) { const th = u * 2 * Math.PI, r = Ri + (Ro - Ri) * v; return [r * Math.cos(th), r * Math.sin(th), zc, r, th, zc]; }; };
    grid(NT, NZ, cyl(Ro)); grid(NT, NZ, cyl(Ri)); grid(NT, NR, cap(-L / 2)); grid(NT, NR, cap(L / 2));
    const ringPos = new Float32Array(base), ringCol = new Float32Array(base.length), geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(ringPos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('color', new THREE.BufferAttribute(ringCol, 3));
    geo.setIndex(idx);
    ringV.pivot.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.05, side: THREE.DoubleSide })));
    ringV.pivot.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x14212f, wireframe: true, transparent: true, opacity: 0.1 })));
    // colour = normalised displacement magnitude of the assumed mode shape (time independent)
    ringV.paint = function () {
      const n = ringN;
      for (let k = 0; k < info.length / 3; k++) {
        const th = info[3 * k + 1], z = info[3 * k + 2], s = Math.cos(Math.PI * z / L);
        const m = Math.hypot(s * Math.cos(n * th), s * Math.sin(n * th) / n), i = lutIdx(m);
        ringCol[3 * k] = LUT[i]; ringCol[3 * k + 1] = LUT[i + 1]; ringCol[3 * k + 2] = LUT[i + 2];
      }
      geo.attributes.color.needsUpdate = true;
    };
    ringV.paint();
    ringV.update = function (t) {
      const amp = ringAmp * 0.22 * Math.cos(3.0 * t), n = ringN;
      for (let k = 0; k < info.length / 3; k++) {
        const r = info[3 * k], th = info[3 * k + 1], z = info[3 * k + 2], s = Math.cos(Math.PI * z / L);
        const ur = amp * s * Math.cos(n * th), ut = -(amp / n) * s * Math.sin(n * th), c = Math.cos(th), sn = Math.sin(th);
        ringPos[3 * k] = (r + ur) * c - ut * sn; ringPos[3 * k + 1] = (r + ur) * sn + ut * c; ringPos[3 * k + 2] = z;
      }
      geo.attributes.position.needsUpdate = true; geo.computeVertexNormals();
    };
  }
  const ringInfo = function () { el('ring-info').textContent = 'Mode n = ' + ringN + ' with one half-wave along the axis. The shape is assumed analytically, not solved for this geometry, and the amplitude is exaggerated.'; };
  document.querySelectorAll('[data-ring]').forEach(function (b) {
    b.addEventListener('click', function () {
      ringN = +b.getAttribute('data-ring');
      document.querySelectorAll('[data-ring]').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      if (ringV) ringV.paint();
      ringInfo(); renderAll();
    });
  });
  el('ring-amp').addEventListener('input', function (e) { ringAmp = +e.target.value; renderAll(); });
  ringInfo();

  // ---------- 2. Closed gyroid sheet lattice with a transient heat-conduction solution ----------
  const gyV = makeView('sim-gyro', 7.0, 30);
  let thick = 0.6;
  if (gyV) {
    const D = 4 * Math.PI, N = 36, h = D / N, S = N + 3, S2 = S * S, NN = S * S2;
    const F = new Float32Array(NN), VV = new Float32Array(NN), GR = new Float32Array(3 * NN);
    const fval = function (x, y, z) { return Math.sin(x) * Math.cos(y) + Math.sin(y) * Math.cos(z) + Math.sin(z) * Math.cos(x); };
    const pad = function (i) { return i === 0 || i === S - 1; };
    for (let k = 0; k < S; k++) for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      F[(k * S + j) * S + i] = (pad(i) || pad(j) || pad(k)) ? 99 : fval((i - 1) * h, (j - 1) * h, (k - 1) * h);
    }
    const CORN = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]];
    const TETS = [[0, 5, 1, 6], [0, 1, 2, 6], [0, 2, 3, 6], [0, 3, 7, 6], [0, 7, 4, 6], [0, 4, 5, 6]];
    const solid = new Uint8Array(NN);
    let Ta = new Float32Array(NN), Tb = new Float32Array(NN), solidList = null, colAttr = null, vNode = null;
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.05, side: THREE.DoubleSide });
    const holder = new THREE.Group(); holder.scale.setScalar(2.2 / D); gyV.pivot.add(holder);
    holder.add(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(D, D, D)), new THREE.LineBasicMaterial({ color: 0x8895a5, transparent: true, opacity: 0.45 })));
    let mesh = null;

    function build() {
      // scalar field V < 0 inside the solid (|f| < thick), > 0 in the padding so the surface closes at the block faces
      let cnt = 0;
      for (let q = 0; q < NN; q++) { VV[q] = Math.min(1, Math.abs(F[q]) - thick); solid[q] = VV[q] < 0 ? 1 : 0; if (solid[q]) cnt++; }
      for (let k = 0; k < S; k++) for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
        const q = (k * S + j) * S + i, ip = Math.min(i + 1, S - 1), im = Math.max(i - 1, 0), jp = Math.min(j + 1, S - 1), jm = Math.max(j - 1, 0), kp = Math.min(k + 1, S - 1), km = Math.max(k - 1, 0);
        GR[3 * q] = VV[(k * S + j) * S + ip] - VV[(k * S + j) * S + im];
        GR[3 * q + 1] = VV[(k * S + jp) * S + i] - VV[(k * S + jm) * S + i];
        GR[3 * q + 2] = VV[(kp * S + j) * S + i] - VV[(km * S + j) * S + i];
      }
      const pos = [], nor = [], nodes = [], P = [], V = [], NI = [];
      for (let k = 0; k < S - 1; k++) for (let j = 0; j < S - 1; j++) for (let i = 0; i < S - 1; i++) {
        for (let c = 0; c < 8; c++) {
          const cc = CORN[c], ni = ((k + cc[2]) * S + (j + cc[1])) * S + (i + cc[0]);
          NI[c] = ni; V[c] = VV[ni]; P[c] = [(i + cc[0] - 1) * h - D / 2, (j + cc[1] - 1) * h - D / 2, (k + cc[2] - 1) * h - D / 2];
        }
        for (let t = 0; t < 6; t++) {
          const q = TETS[t], inn = [], out = [];
          for (let m = 0; m < 4; m++) (V[q[m]] < 0 ? inn : out).push(q[m]);
          if (!inn.length || !out.length) continue;
          const pt = function (a, b) {
            const f = V[a] / (V[a] - V[b]), na = NI[a], nb = NI[b];
            return {
              p: [P[a][0] + (P[b][0] - P[a][0]) * f, P[a][1] + (P[b][1] - P[a][1]) * f, P[a][2] + (P[b][2] - P[a][2]) * f],
              n: [GR[3 * na] + (GR[3 * nb] - GR[3 * na]) * f, GR[3 * na + 1] + (GR[3 * nb + 1] - GR[3 * na + 1]) * f, GR[3 * na + 2] + (GR[3 * nb + 2] - GR[3 * na + 2]) * f],
              s: V[a] < 0 ? na : nb
            };
          };
          let tris;
          if (inn.length === 1 || out.length === 1) {
            const s = inn.length === 1 ? inn[0] : out[0], o = inn.length === 1 ? out : inn;
            tris = [[pt(s, o[0]), pt(s, o[1]), pt(s, o[2])]];
          } else {
            const p1 = pt(inn[0], out[0]), p2 = pt(inn[0], out[1]), p3 = pt(inn[1], out[1]), p4 = pt(inn[1], out[0]);
            tris = [[p1, p2, p3], [p1, p3, p4]];
          }
          for (let ti = 0; ti < tris.length; ti++) {
            const tr = tris[ti], a = tr[0].p, b = tr[1].p, c2 = tr[2].p;
            const gx = tr[0].n[0] + tr[1].n[0] + tr[2].n[0], gy = tr[0].n[1] + tr[1].n[1] + tr[2].n[1], gz = tr[0].n[2] + tr[1].n[2] + tr[2].n[2];
            const nx = (b[1] - a[1]) * (c2[2] - a[2]) - (b[2] - a[2]) * (c2[1] - a[1]), ny = (b[2] - a[2]) * (c2[0] - a[0]) - (b[0] - a[0]) * (c2[2] - a[2]), nz = (b[0] - a[0]) * (c2[1] - a[1]) - (b[1] - a[1]) * (c2[0] - a[0]);
            if (nx * gx + ny * gy + nz * gz < 0) { const tmp = tr[1]; tr[1] = tr[2]; tr[2] = tmp; }
            for (let vi = 0; vi < 3; vi++) {
              const w = tr[vi], l = Math.hypot(w.n[0], w.n[1], w.n[2]) || 1;
              pos.push(w.p[0], w.p[1], w.p[2]); nor.push(w.n[0] / l, w.n[1] / l, w.n[2] / l); nodes.push(w.s);
            }
          }
        }
      }
      if (mesh) { holder.remove(mesh); mesh.geometry.dispose(); }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
      g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nor), 3));
      colAttr = new THREE.BufferAttribute(new Float32Array(nodes.length * 3), 3).setUsage(THREE.DynamicDrawUsage);
      g.setAttribute('color', colAttr); vNode = Int32Array.from(nodes);
      mesh = new THREE.Mesh(g, mat); holder.add(mesh);
      const list = []; for (let q = 0; q < NN; q++) if (solid[q]) list.push(q);
      solidList = Int32Array.from(list); heatReset();
      el('gyro-info').textContent = 'Closed solid block, roughly ' + Math.round(100 * cnt / ((N + 1) * (N + 1) * (N + 1))) + '% solid. The base is held hot; every surface loses a little heat.';
    }
    function heatReset() {
      Ta.fill(0); Tb.fill(0);
      for (let n = 0; n < solidList.length; n++) { const q = solidList[n]; if (((q / S2) | 0) <= 1) Ta[q] = 1; }
      if (!gyV.playing) for (let i = 0; i < 140; i++) gyStep();
    }
    const ALPHA = 0.16, HL = 0.02;
    function gyStep() {
      const lst = solidList;
      for (let n = 0; n < lst.length; n++) {
        const q = lst[n]; if (((q / S2) | 0) <= 1) { Tb[q] = 1; continue; }
        const v = Ta[q]; let s = 0;
        s += solid[q - 1] ? Ta[q - 1] - v : -HL * v; s += solid[q + 1] ? Ta[q + 1] - v : -HL * v;
        s += solid[q - S] ? Ta[q - S] - v : -HL * v; s += solid[q + S] ? Ta[q + S] - v : -HL * v;
        s += solid[q - S2] ? Ta[q - S2] - v : -HL * v; s += solid[q + S2] ? Ta[q + S2] - v : -HL * v;
        Tb[q] = v + ALPHA * s;
      }
      const t = Ta; Ta = Tb; Tb = t;
    }
    build();
    gyV.update = function (t, dt) {
      if (dt > 0) for (let i = 0; i < 10; i++) gyStep();
      const c = colAttr.array;
      for (let n = 0; n < vNode.length; n++) { const i = lutIdx(Ta[vNode[n]]); c[3 * n] = LUT[i]; c[3 * n + 1] = LUT[i + 1]; c[3 * n + 2] = LUT[i + 2]; }
      colAttr.needsUpdate = true;
    };
    let pending = false;
    el('gyro-thick').addEventListener('input', function (e) {
      thick = +e.target.value;
      if (pending) return; pending = true;
      requestAnimationFrame(function () { pending = false; build(); renderAll(); });
    });
  }

  // ---------- 3. Heat conduction in a hollow housing (finite differences), heat entering at the inner wall ----------
  const htV = makeView('sim-heat', 4.2, 34);
  const G = 200, mask = new Uint8Array(G * G);   // 0 air, 1 housing, 2 heated inner wall (fixed temperature)
  let A = new Float32Array(G * G), B = new Float32Array(G * G), kind = 'plain', freeList = null;
  const ALPHA2 = 0.24, H = 0.003, STEPS = 36;
  let inst = null, cellIdx = [];
  function build2D() {
    const c = (G - 1) / 2, rIn = 0.133 * G, plainOut = 0.25 * G, finBase = 0.217 * G, tip = 0.383 * G, latBase = 0.2 * G;
    for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) {
      const r = Math.hypot(x - c, y - c), th = Math.atan2(y - c, x - c); let m = 0;
      if (r >= rIn) {
        if (kind === 'plain') m = r < plainOut ? 1 : 0;
        else if (kind === 'finned') m = (r < finBase || (r < tip && Math.cos(16 * th) > 0.55)) ? 1 : 0;
        else {
          const k = 0.35 * 120 / G, f = Math.sin(k * x) * Math.cos(k * y) + Math.sin(k * y) * Math.cos(0.9) + Math.sin(0.9) * Math.cos(k * x);
          m = (r < latBase || (r < tip && Math.abs(f) < 0.9)) ? 1 : 0;
        }
        if (m && r < rIn + 2.5) m = 2;
      }
      mask[y * G + x] = m;
    }
    // drop any solid cells that are not connected to the heated inner wall
    const seen = new Uint8Array(G * G), stack = [];
    for (let i = 0; i < G * G; i++) if (mask[i] === 2) { seen[i] = 1; stack.push(i); }
    while (stack.length) {
      const i = stack.pop(), nbs = [i - 1, i + 1, i - G, i + G];
      for (let q = 0; q < 4; q++) { const nb = nbs[q]; if (mask[nb] && !seen[nb]) { seen[nb] = 1; stack.push(nb); } }
    }
    for (let i = 0; i < G * G; i++) if (mask[i] && !seen[i]) mask[i] = 0;
    const list = [];
    A.fill(0); B.fill(0);
    for (let i = 0; i < G * G; i++) { if (mask[i] === 1) list.push(i); else if (mask[i] === 2) { A[i] = 1; B[i] = 1; } }
    freeList = Int32Array.from(list);
  }
  function heatStep() {
    const lst = freeList;
    for (let n = 0; n < lst.length; n++) {
      const i = lst[n], v = A[i]; let s = 0;
      s += mask[i - 1] ? A[i - 1] - v : -H * v; s += mask[i + 1] ? A[i + 1] - v : -H * v;
      s += mask[i - G] ? A[i - G] - v : -H * v; s += mask[i + G] ? A[i + G] - v : -H * v;
      B[i] = v + ALPHA2 * s;
    }
    const t = A; A = B; B = t;
  }
  const DEPTH = 1.1, CELL = 2.0 / G, colTmp = new THREE.Color(), matTmp = new THREE.Matrix4();
  function buildInstances() {
    if (inst) { htV.pivot.remove(inst); inst.dispose(); }
    cellIdx = []; for (let i = 0; i < G * G; i++) if (mask[i]) cellIdx.push(i);
    inst = new THREE.InstancedMesh(new THREE.BoxGeometry(CELL * 1.02, CELL * 1.02, DEPTH), new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0.05 }), cellIdx.length);
    for (let n = 0; n < cellIdx.length; n++) {
      const i = cellIdx[n], x = i % G, y = (i / G) | 0;
      matTmp.makeTranslation((x - (G - 1) / 2) * CELL, -(y - (G - 1) / 2) * CELL, 0); inst.setMatrixAt(n, matTmp); inst.setColorAt(n, colTmp.set(0xffffff));
    }
    htV.pivot.add(inst);
  }
  function heatRebuild() { build2D(); buildInstances(); if (!htV.playing) for (let i = 0; i < 160; i++) heatStep(); }
  if (htV) {
    htV.update = function (t, dt) {
      if (dt > 0) for (let i = 0; i < STEPS; i++) heatStep();
      let nSolid = 0, sum = 0;
      for (let n = 0; n < cellIdx.length; n++) {
        const i = cellIdx[n], li = lutIdx(A[i]); colTmp.setRGB(LUT[li], LUT[li + 1], LUT[li + 2]); inst.setColorAt(n, colTmp);
        if (mask[i] === 1) { nSolid++; sum += A[i]; }
      }
      inst.instanceColor.needsUpdate = true;
      el('heat-info').textContent = 'Mean normalised temperature of the housing: ' + (sum / nSolid).toFixed(2) + '. The inner wall is held at 1; every free surface loses the same small amount of heat.';
    };
    heatRebuild();
  }
  document.querySelectorAll('[data-heat]').forEach(function (b) {
    b.addEventListener('click', function () {
      kind = b.getAttribute('data-heat');
      document.querySelectorAll('[data-heat]').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      if (!htV) return;
      heatRebuild(); renderAll();
    });
  });

  // ---------- 4. 12/8 switched reluctance motor, colour = qualitative flux density (pole, yoke and hub pattern) ----------
  const srV = makeView('sim-srm', 5.6, 34);
  let srAngle = 0.3, srSpeed = 0.08, rotorGroup = null;
  const PH = [0xE4572E, 0x2E9E5B, 0xF2A900], NAMES = ['A', 'B', 'C'], phMat = [];
  if (srV) {
    const DEP = 0.55, rs = 0.78, rp = 0.43, rr = 0.40, rh = 0.22, hw = 0.07;
    const steel = new THREE.MeshStandardMaterial({ color: 0x8c99a8, roughness: 0.35, metalness: 0.7 });
    const polar = function (r, a) { return new THREE.Vector2(r * Math.cos(a), r * Math.sin(a)); };
    function contour(nP, rBase, rTip, hwSlot, hwTip) {
      const pts = [];
      for (let i = 0; i < nP; i++) {
        const a = i * 2 * Math.PI / nP, na = (i + 1) * 2 * Math.PI / nP, b1 = hwSlot / rBase, t1 = hwTip / rTip;
        pts.push(polar(rBase, a - b1), polar(rTip, a - t1), polar(rTip, a + t1), polar(rBase, a + b1));
        const from = a + b1, to = na - b1;
        for (let s = 1; s < 8; s++) pts.push(polar(rBase, from + (to - from) * s / 8));
      }
      return pts;
    }
    // Flux density is evaluated per pixel in a shader, so it stays smooth on the large flat faces.
    const uFlux = { value: new THREE.Vector3() }, uPal = { value: palTex };
    const FLUX_FUNCS = `
      varying vec2 vLocalXY; uniform vec3 uFlux; uniform float uRot; uniform sampler2D uPal;
      vec3 pal(float v) { return pow(texture2D(uPal, vec2(clamp(v, 0.0, 1.0) * 0.996 + 0.002, 0.5)).rgb, vec3(2.2)); }
      float fluxAt(vec2 p, float rot) {
        float r = length(p), th = atan(p.y, p.x) + rot, best = 0.0;
        for (int k = 0; k < 3; k++) {
          float ph = k == 0 ? uFlux.x : k == 1 ? uFlux.y : uFlux.z;
          if (ph < 0.003) continue;
          float d = mod(th - float(k) * 0.5235988 + 0.7853982, 1.5707963) - 0.7853982;     // angle from the nearest pole of this phase
          float g = exp(-(d * d) / 0.0484);                                                   // flux concentrated in the pole
          float s = abs(sin(2.0 * d));                                                        // flux circulating between neighbouring poles
          float hub = 0.8 * s, pole = g, yoke = 0.6 * s + 0.45 * g;
          float b = mix(hub, pole, smoothstep(0.20, 0.27, r));
          b = mix(b, yoke, smoothstep(0.74, 0.82, r));
          best = max(best, ph * b);
        }
        return best;
      }`;
    function fluxMaterial(rot) {
      const m = new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0.05 });
      m.onBeforeCompile = function (sh) {
        sh.uniforms.uFlux = uFlux; sh.uniforms.uRot = rot; sh.uniforms.uPal = uPal;
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vLocalXY;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLocalXY = position.xy;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + FLUX_FUNCS).replace('#include <color_fragment>', 'diffuseColor.rgb = pal(fluxAt(vLocalXY, uRot));');
      };
      return m;
    }
    const rotorRot = { value: 0 };
    const stSh = new THREE.Shape(); stSh.absarc(0, 0, 1.0, 0, 2 * Math.PI, false);
    stSh.holes.push(new THREE.Path(contour(12, rs, rp, hw, hw)));
    const stG = new THREE.ExtrudeGeometry(stSh, { depth: DEP, bevelEnabled: false, curveSegments: 64 }); stG.translate(0, 0, -DEP / 2);
    const roG = new THREE.ExtrudeGeometry(new THREE.Shape(contour(8, rh, rr, hw, hw)), { depth: DEP, bevelEnabled: false }); roG.translate(0, 0, -DEP / 2);
    srV.pivot.add(new THREE.Mesh(stG, fluxMaterial({ value: 0 })));
    rotorGroup = new THREE.Group(); rotorGroup.add(new THREE.Mesh(roG, fluxMaterial(rotorRot)));
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, DEP * 2.2, 24), steel); shaft.rotation.x = Math.PI / 2; rotorGroup.add(shaft);
    srV.pivot.add(rotorGroup);
    for (let p = 0; p < 3; p++) phMat.push(new THREE.MeshStandardMaterial({ color: PH[p], emissive: PH[p], emissiveIntensity: 0, roughness: 0.5, transparent: true, opacity: 0.8 }));
    for (let i = 0; i < 12; i++) {
      const g = new THREE.Group(); g.rotation.z = i * Math.PI / 6;
      const coil = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.23, DEP + 0.2), phMat[i % 3]); coil.position.x = 0.61; g.add(coil);
      srV.pivot.add(g);
    }
    // Smooth excitation of each phase versus rotor angle, so the colours fade in and out instead of switching.
    const ss = function (x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
    const DEG = Math.PI / 180, ALIGN = [0, 30, 15].map(function (d) { return d * DEG; });   // rotor angle at which phase A, B, C aligns
    srV.update = function (t, dt) {
      srAngle += srSpeed * dt * 2 * Math.PI; rotorGroup.rotation.z = srAngle;
      const cur = [], flux = []; let top = 0;
      for (let p = 0; p < 3; p++) {
        const d = (mod(srAngle - ALIGN[p] + Math.PI / 8, Math.PI / 4) - Math.PI / 8) / DEG;   // degrees from alignment, -22.5 to 22.5
        const i = ss((d + 15) / 4) * (1 - ss((d + 3) / 6));                                  // current: rises before alignment, falls at it
        cur.push(i); flux.push(i * (0.4 + 0.6 * ss((d + 15) / 15)));                        // permeance grows towards alignment
        if (i > cur[top]) top = p;
      }
      uFlux.value.set(flux[0], flux[1], flux[2]); rotorRot.value = srAngle;
      phMat.forEach(function (m, p) { m.emissiveIntensity = 0.9 * cur[p]; m.color.setHex(PH[p]).multiplyScalar(0.4 + 0.6 * cur[p]); });
      el('srm-info').innerHTML = 'Strongest excitation: <b style="color:#' + PH[top].toString(16) + '">phase ' + NAMES[top] + '</b>. The flux colours come from a qualitative pole, yoke and hub pattern, not a magnetic simulation.';
    };
  }
  el('srm-speed').addEventListener('input', function (e) { srSpeed = +e.target.value; renderAll(); });

  // ---------- controls: play all, colour map ----------
  const allBtn = el('sim-play');
  function syncAll() { allBtn.textContent = anyPlaying() ? 'Pause all' : 'Play all'; allBtn.setAttribute('aria-pressed', anyPlaying() ? 'true' : 'false'); }
  allBtn.addEventListener('click', function () { const on = !anyPlaying(); views.forEach(function (v) { v.setPlaying(on); }); });
  syncAll();
  document.querySelectorAll('button[data-cmap]').forEach(function (b) {
    b.addEventListener('click', function () {
      document.querySelectorAll('button[data-cmap]').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      setMap(b.getAttribute('data-cmap'));
      if (ringV) ringV.paint();
      renderAll();
    });
  });

  // ---------- shared loop: only views whose Play button is on are animated; bodies turn only when dragged ----------
  function frame(ts) {
    const dt = Math.min((ts - last) / 1000, 0.05); last = ts;
    let any = false;
    views.forEach(function (v) {
      if (!v.visible || !v.playing) return; any = true;
      v.t += dt; if (v.update) v.update(v.t, dt);
      v.render();
    });
    rafId = any ? requestAnimationFrame(frame) : null;
  }
  function kick() { if (!rafId) { last = performance.now(); rafId = requestAnimationFrame(frame); } }

  const vio = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      const v = views.filter(function (x) { return x.cv === en.target; })[0];
      v.visible = en.isIntersecting;
      if (v.visible) { if (v.update) v.update(v.t, 0); v.render(); if (v.playing) kick(); }
    });
  }, { threshold: 0.1 });
  views.forEach(function (v) { vio.observe(v.cv); });
  const ro = new ResizeObserver(function () { views.forEach(function (v) { v.size(); }); renderAll(); });
  views.forEach(function (v) { ro.observe(v.cv); });
}
})();
