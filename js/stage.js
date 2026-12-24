/* stage.js
   The 3D film behind the page. A sculpted hand, lit like a studio shot, breaks
   into particles that rebuild themselves as each project while you scroll.

   A section joins in with data-scene="name" and holds a .slot, the area its
   picture should fill. */
(function () {
  'use strict';

  const T = window.THREE, MODELS = window.MODELS;
  const EMBER = '#ff4a1c', ICE = '#6f9dff', BONE = '#ece7de';

  // Everything the page can change.
  const state = {
    sign: 'rest', sign2: 'open', voice: 0, listen: 0,
    night: false, drive: false, turn: 0, gas: 0, goal: null,
    device: 'desktop',
    key: { x: 0.1, y: -0.1, hover: -1, hit: -1, at: -9 },
    face: 'neutral', talk: 0,
    records: 0, preview: null,
  };
  const Stage = (window.Stage = { state, ready: false, calm: false, onhand: null });
  const lessMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const isCalm = () => Stage.calm || lessMotion.matches;
  const small = matchMedia('(max-width: 899px)');
  const mix = (a, b, t) => a + (b - a) * t;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const rnd = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();

  function unpack(text, Type) {
    const raw = atob(text), bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    return new Type(bytes.buffer);
  }

  /* ---------- the hand ---------- */

  const REST = MODELS.hand.joints.map((p) => new T.Vector3(...p));
  const CHAINS = [[1, 1], [6, 5], [11, 9], [16, 13], [21, 17]];   // first joint, matching landmark
  let handGeo, handMesh, handGroup, bones, boneMats, marks, markLines;
  const handMat4 = new T.Matrix4();

  const tv = Array.from({ length: 8 }, () => new T.Vector3()), tq = Array.from({ length: 5 }, () => new T.Quaternion()), tm = new T.Matrix4();
  function palmBasis(w, a, b, out) {
    const y = tv[5].addVectors(a, b).multiplyScalar(0.5).sub(w).normalize();
    const x = tv[6].subVectors(a, b), z = tv[7].crossVectors(x, y).normalize();
    x.crossVectors(y, z);
    return out.setFromRotationMatrix(tm.makeBasis(x, y, z));
  }
  const restPalm = palmBasis(REST[0], REST[6], REST[21], new T.Quaternion()).invert();

  // Bends the 3D model so its joints follow 21 landmark points.
  function poseHand(p) {
    const P = (i, o) => o.set(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]);
    const w = P(0, tv[0]).clone();
    const palm = palmBasis(w, P(5, tv[1]), P(17, tv[2]), tq[0]).multiply(restPalm);
    const place = (j, o) => o.copy(REST[j]).applyQuaternion(palm).add(w);
    for (const j of [0, 5, 10, 15, 20]) { place(j, bones[j].position); bones[j].quaternion.copy(palm); }
    for (const [j, l] of CHAINS) {
      const turn = tq[1].copy(palm), at = place(j, tv[3]);
      for (let k = 0; k < 3; k++) {
        const bone = tv[1].subVectors(REST[j + k + 1], REST[j + k]), len = bone.length();
        const dir = P(l + k + 1, tv[2]).sub(P(l + k, tv[4])).normalize();
        turn.premultiply(tq[2].setFromUnitVectors(bone.divideScalar(len).applyQuaternion(turn), dir));
        bones[j + k].position.copy(at); bones[j + k].quaternion.copy(turn);
        at.addScaledVector(dir, len);
      }
      bones[j + 3].position.copy(at); bones[j + 3].quaternion.copy(turn);
    }
    for (let i = 0; i < 25; i++) {
      bones[i].updateMatrix();
      boneMats[i].makeTranslation(-REST[i].x, -REST[i].y, -REST[i].z).premultiply(bones[i].matrix);
    }
    // The overlay a vision model would draw: 21 points and the lines between them.
    const at = marks.geometry.attributes.position, joint = (i) => bones[i < 1 ? 0 : i <= 4 ? i : i + 1 + Math.floor((i - 5) / 4)].position;
    for (let i = 0; i < 21; i++) { const v = joint(i); at.setXYZ(i, v.x, v.y, v.z); }
    at.needsUpdate = true;
    const ln = markLines.geometry.attributes.position;
    Hand.BONES.forEach(([a, b], i) => { const u = joint(a), v = joint(b); ln.setXYZ(i * 2, u.x, u.y, u.z); ln.setXYZ(i * 2 + 1, v.x, v.y, v.z); });
    ln.needsUpdate = true;
  }

  const NOISE = `
    float h13(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
    float vn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(mix(h13(i), h13(i + vec3(1,0,0)), f.x), mix(h13(i + vec3(0,1,0)), h13(i + vec3(1,1,0)), f.x), f.y),
                 mix(mix(h13(i + vec3(0,0,1)), h13(i + vec3(1,0,1)), f.x), mix(h13(i + vec3(0,1,1)), h13(i + vec3(1,1,1)), f.x), f.y), f.z); }`;

  // Adds fine grain and a burning-edge dissolve to a standard material.
  function cinematic(mat, grain, wrist) {
    mat.userData.gone = { value: 1 };
    mat.onBeforeCompile = (s) => {
      s.uniforms.gone = mat.userData.gone;
      s.vertexShader = 'varying vec3 vRest;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;');
      s.fragmentShader = `varying vec3 vRest; uniform float gone; ${NOISE}
        vec3 grainSlope(vec3 p){ const float e = 0.5; float a = vn(p); return vec3(vn(p + vec3(e,0,0)) - a, vn(p + vec3(0,e,0)) - a, vn(p + vec3(0,0,e)) - a); }\n` +
        s.fragmentShader
          .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
            float burn = vn(vRest * 5.0) * 0.55 + vn(vRest * 15.0) * 0.3 + vn(vRest * 42.0) * 0.15;
            float left = burn - (gone * 1.3 - 0.15);
            if (left < 0.0) discard;`)
          .replace('#include <alphatest_fragment>', wrist ? '#include <alphatest_fragment>\ndiffuseColor.a *= smoothstep(-0.2, 0.16, vRest.y);' : '#include <alphatest_fragment>')
          .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
            normal = normalize(normal + normalMatrix2(grainSlope(vRest * 52.0) * 0.7 + grainSlope(vRest * 130.0) * 0.3) * ${grain.toFixed(3)});`)
          .replace('void main() {', 'vec3 normalMatrix2(vec3 g){ return (viewMatrix * vec4(g, 0.0)).xyz; }\nvoid main() {')
          .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
            totalEmissiveRadiance += vec3(1.0, 0.25, 0.05) * 5.0 * smoothstep(0.075, 0.0, left) * step(0.001, gone);`);
    };
    return mat;
  }

  function buildHand() {
    const m = MODELS.hand, raw = unpack(m.pos, Int16Array);
    handGeo = new T.BufferGeometry();
    handGeo.setAttribute('position', new T.BufferAttribute(Float32Array.from(raw, (v) => (v / 32767) * m.range), 3));
    handGeo.setIndex(new T.BufferAttribute(unpack(m.idx, Uint16Array), 1));
    handGeo.setAttribute('skinIndex', new T.BufferAttribute(unpack(m.si, Uint8Array), 4));
    handGeo.setAttribute('skinWeight', new T.BufferAttribute(unpack(m.sw, Uint8Array), 4, true));
    handGeo.computeVertexNormals();
    bones = REST.map((p) => { const b = new T.Bone(); b.position.copy(p); b.matrixAutoUpdate = false; b.updateMatrix(); return b; });
    boneMats = REST.map(() => new T.Matrix4());

    const mat = cinematic(new T.MeshPhysicalMaterial({ color: '#17161a', roughness: 0.33, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.24, transparent: true }), 0.085, true);
    handMesh = new T.SkinnedMesh(handGeo, mat);
    bones.forEach((b) => handMesh.add(b));
    handMesh.bind(new T.Skeleton(bones));
    handMesh.castShadow = handMesh.receiveShadow = true;
    handMesh.frustumCulled = false;
    handGroup = new T.Group();
    handGroup.add(handMesh);

    const pts = new T.BufferGeometry(), lines = new T.BufferGeometry();
    pts.setAttribute('position', new T.BufferAttribute(new Float32Array(63), 3));
    lines.setAttribute('position', new T.BufferAttribute(new Float32Array(Hand.BONES.length * 6), 3));
    marks = new T.Points(pts, new T.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, uniforms: { show: { value: 0 }, px: { value: 1 } },
      vertexShader: 'uniform float px; void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_PointSize = 13.0 * px; }',
      fragmentShader: `uniform float show; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0;
        float dot1 = smoothstep(0.42, 0.3, d), ring = smoothstep(0.98, 0.86, d) * smoothstep(0.66, 0.78, d);
        gl_FragColor = vec4(mix(vec3(1.0, 0.36, 0.14), vec3(1.0), dot1), (dot1 + ring * 0.55) * show); if (gl_FragColor.a < 0.01) discard; }`,
    }));
    markLines = new T.LineSegments(lines, new T.LineBasicMaterial({ color: '#ffb49c', transparent: true, opacity: 0, depthTest: false, depthWrite: false }));
    marks.frustumCulled = markLines.frustumCulled = false;
    marks.renderOrder = 6; markLines.renderOrder = 5;
    handGroup.add(marks, markLines);
    scene.add(handGroup);
  }

  /* ---------- particle pictures ----------
     Every picture gives each particle a place (xyz + size) and a normal
     (xyz + tag). Tags: 0 lit surface, 1 pale light, 2 ember light, 3 the bus,
     4 window, 5 faint, 10+ keyboard key. */

  const KIND = { hand: 1, orb: 2, city: 3, gesture: 4, keys: 5, face: 6, dust: 7, device: 8 };
  let SIDE = 256, N = SIDE * SIDE, cloud, uni;
  const pictures = {};

  const blank = () => ({ pos: new Float32Array(N * 4), nor: new Float32Array(N * 4), i: 0 });
  function put(o, x, y, z, s, nx, ny, nz, tag) {
    if (o.i >= N) return;
    const k = o.i++ * 4;
    o.pos[k] = x; o.pos[k + 1] = y; o.pos[k + 2] = z; o.pos[k + 3] = s;
    o.nor[k] = nx; o.nor[k + 1] = ny; o.nor[k + 2] = nz; o.nor[k + 3] = tag;
  }
  const fill = (o, share, draw) => { const end = Math.min(N, o.i + Math.floor(N * share)); while (o.i < end) draw(); };

  // Random points spread evenly over a triangle mesh.
  function sampler(pos, nor, idx) {
    const tris = idx.length / 3, sum = new Float32Array(tris), a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3();
    let total = 0;
    for (let i = 0; i < tris; i++) {
      a.fromArray(pos, idx[i * 3] * 3); b.fromArray(pos, idx[i * 3 + 1] * 3).sub(a); c.fromArray(pos, idx[i * 3 + 2] * 3).sub(a);
      total += b.cross(c).length(); sum[i] = total;
    }
    return () => {
      const t = rnd() * total;
      let lo = 0, hi = tris - 1;
      while (lo < hi) { const m = (lo + hi) >> 1; if (sum[m] < t) lo = m + 1; else hi = m; }
      let u = rnd(), v = rnd();
      if (u + v > 1) { u = 1 - u; v = 1 - v; }
      const w = 1 - u - v, A = idx[lo * 3], B = idx[lo * 3 + 1], C = idx[lo * 3 + 2], g = (arr, k) => arr[A * 3 + k] * w + arr[B * 3 + k] * u + arr[C * 3 + k] * v;
      return { p: [g(pos, 0), g(pos, 1), g(pos, 2)], n: [g(nor, 0), g(nor, 1), g(nor, 2)], near: w > u && w > v ? A : u > v ? B : C };
    };
  }

  const BUILDINGS = [[0, -0.36, 0.86, 0.24, 0.42], [0, -0.31, 0.24, 0.36, 0.62], [-0.46, 0.0, 0.2, 0.42, 0.3], [0.46, -0.02, 0.22, 0.36, 0.34], [-0.4, 0.42, 0.24, 0.18, 0.16]];
  const LOOP = 0.8;
  const ROWS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'], KEYS = [];
  ROWS.forEach((row, r) => [...row].forEach((ch, i) => KEYS.push({ ch, x: (i - (row.length - 1) / 2) * 0.206, y: 0.34 - r * 0.206, w: 0.18 })));
  KEYS.push({ ch: 'space', x: -0.206, y: -0.278, w: 1.21 }, { ch: 'back', x: 0.723, y: -0.278, w: 0.59 });
  Stage.keys = KEYS;

  const PAINT = {
    hand(o) {
      const nor = handGeo.attributes.normal.array, pick = sampler(handGeo.attributes.position.array, nor, handGeo.index.array);
      const si = cloud.geometry.attributes.si, sw = cloud.geometry.attributes.sw, mi = handGeo.attributes.skinIndex.array, mw = handGeo.attributes.skinWeight.array;
      while (o.i < N) {
        const s = pick(), v = s.near * 4, i = o.i;
        si.setXYZW(i, mi[v], mi[v + 1], mi[v + 2], mi[v + 3]);
        sw.setXYZW(i, mw[v] / 255, mw[v + 1] / 255, mw[v + 2] / 255, mw[v + 3] / 255);
        put(o, ...s.p, 0.9 + rnd() * 0.5, ...s.n, 0);
      }
      si.needsUpdate = sw.needsUpdate = true;
    },
    dust(o) {
      const C = 300, R = Math.floor((N * 0.93) / C); // a woven sheet of points, plus a little dust above it
      for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) put(o, (c / (C - 1) - 0.5) * 5.2, 0, 1.1 - (r / (R - 1)) ** 1.25 * 4.6, 0.8, 0, 1, 0, 0);
      while (o.i < N) put(o, (rnd() - 0.5) * 3.4, (rnd() - 0.35) * 2.1, (rnd() - 0.7) * 1.6, 0.6 + rnd() ** 6 * 1.8, 0, 0, 1, rnd() < 0.25 ? 2 : 5);
    },
    orb(o) {
      const golden = Math.PI * (3 - Math.sqrt(5)), M = Math.floor(N * 0.8);
      for (let i = 0; i < M; i++) { const y = 1 - (2 * (i + 0.5)) / M, r = Math.sqrt(1 - y * y), a = golden * i; put(o, Math.cos(a) * r * 0.62, y * 0.62, Math.sin(a) * r * 0.62, 0.95, Math.cos(a) * r, y, Math.sin(a) * r, 0); }
      for (let ring = 0; ring < 3; ring++) fill(o, 0.045, () => {
        const a = rnd() * 6.2832, R = 0.8 + ring * 0.085 + (rnd() - 0.5) * 0.006, t = [0.35, -0.5, 1.15][ring], x = Math.cos(a) * R, z = Math.sin(a) * R;
        put(o, x, z * Math.sin(t), z * Math.cos(t), 0.7, 0, 0, 1, ring === 1 ? 2 : 1);
      });
      fill(o, 1, () => { const a = rnd() * 6.2832, y = rnd() * 2 - 1, r = Math.sqrt(1 - y * y) * (0.95 + rnd() * 0.4); put(o, Math.cos(a) * r, y * 1.1, Math.sin(a) * r, 0.5, 0, 0, 1, 5); });
    },
    city(o) {
      const area = BUILDINGS.map(([, , w, d, h]) => 2 * (w + d) * h + w * d), sum = area.reduce((a, b) => a + b);
      const house = () => { let t = rnd() * sum, i = 0; while ((t -= area[i]) > 0 && i < area.length - 1) i++; return BUILDINGS[i]; };
      const wall = (b, y, u, tag, s) => { // a point on one of the four walls
        const [x, z, w, d] = b, t = u * 2 * (w + d);
        if (t < w) put(o, x - w / 2 + t, y, z + d / 2, s, 0, 0, 1, tag);
        else if (t < w + d) put(o, x + w / 2, y, z + d / 2 - (t - w), s, 1, 0, 0, tag);
        else if (t < 2 * w + d) put(o, x + w / 2 - (t - w - d), y, z - d / 2, s, 0, 0, -1, tag);
        else put(o, x - w / 2, y, z - d / 2 + (t - 2 * w - d), s, -1, 0, 0, tag);
      };
      fill(o, 0.3, () => { const b = house(); wall(b, Math.round((rnd() * b[4]) / 0.0135) * 0.0135, rnd(), 0, 0.8); });
      fill(o, 0.08, () => { const b = house(); put(o, b[0] + (rnd() - 0.5) * b[2], b[4], b[1] + (rnd() - 0.5) * b[3], 0.75, 0, 1, 0, 0); });
      fill(o, 0.07, () => { const b = house(), top = rnd() < 0.62; wall(b, top ? b[4] : rnd() * b[4], top ? rnd() : [0, b[2], b[2] + b[3], 2 * b[2] + b[3]][Math.floor(rnd() * 4)] / (2 * (b[2] + b[3])), 1, 0.85); });
      fill(o, 0.13, () => { // windows sit on a grid
        const b = house(), around = 2 * (b[2] + b[3]), cols = Math.round(around / 0.07), rows = Math.max(1, Math.floor((b[4] - 0.05) / 0.085));
        wall(b, 0.05 + Math.floor(rnd() * rows) * 0.085 + rnd() * 0.042, (Math.floor(rnd() * cols) + 0.28 + rnd() * 0.44) / cols, 4, 0.85);
      });
      const onRoad = (x, z) => { const m = Math.max(Math.abs(x), Math.abs(z)); return m > LOOP - 0.085 && m < LOOP + 0.085; };
      fill(o, 0.17, () => {
        const a = rnd() * 6.2832, r = Math.sqrt(rnd()) * 1.32, x = Math.cos(a) * r, z = Math.sin(a) * r;
        if (!onRoad(x, z) && !BUILDINGS.some((b) => Math.abs(x - b[0]) < b[2] / 2 && Math.abs(z - b[1]) < b[3] / 2)) put(o, x, 0, z, 0.55 * (1.25 - r * 0.6), 0, 1, 0, 5);
      });
      fill(o, 0.07, () => { // kerbs and centre line
        const side = Math.floor(rnd() * 4), t = rnd() * 2 - 1, k = rnd(), e = k < 0.4 ? LOOP - 0.085 : k < 0.8 ? LOOP + 0.085 : LOOP;
        if (e === LOOP && Math.sin(t * 60) < 0) return;
        const p = [[t * e, -e], [e, t * e], [t * e, e], [-e, t * e]][side];
        put(o, p[0], 0.002, p[1], 0.75, 0, 1, 0, 1);
      });
      const TREES = Array.from({ length: 30 }, (_, i) => { const s = Math.floor(i / 7.5), t = ((i % 7.5) / 7.5) * 2 - 0.9, e = i % 2 ? 0.98 : 0.64; return [[t, -e], [e, t], [t, e], [-e, t]][s]; }).filter(([x, z]) => !(Math.abs(x) < 0.2 && z > 0.5));
      fill(o, 0.1, () => {
        const [x, z] = TREES[Math.floor(rnd() * TREES.length)], a = rnd() * 6.2832, y = rnd() * 2 - 1, r = Math.sqrt(1 - y * y), R = 0.052 * (0.8 + rnd() * 0.25);
        put(o, x + Math.cos(a) * r * R, 0.1 + y * R, z + Math.sin(a) * r * R, 0.7, Math.cos(a) * r, y, Math.sin(a) * r, 0);
      });
      fill(o, 0.025, () => { // sports court
        const w = 0.34, d = 0.24, k = rnd(), t = rnd() - 0.5;
        const p = k < 0.25 ? [t * w, -d / 2] : k < 0.5 ? [t * w, d / 2] : k < 0.65 ? [-w / 2, t * d] : k < 0.8 ? [w / 2, t * d] : k < 0.88 ? [0, t * d] : [Math.cos(t * 6.283) * 0.045, Math.sin(t * 6.283) * 0.045];
        put(o, 0.36 + p[0], 0.003, 0.44 + p[1], 0.8, 0, 1, 0, 2);
      });
      fill(o, 0.012, () => { const k = rnd(); if (k < 0.6) put(o, k < 0.3 ? -0.14 : 0.14, rnd() * 0.2, 0.66, 0.9, 0, 0, 1, 1); else put(o, (rnd() - 0.5) * 0.34, 0.2 + rnd() * 0.03, 0.66, 0.9, 0, 0, 1, 1); });
      while (o.i < N) { // the college bus, built around its own centre
        const f = rnd(), w = 0.1, h = 0.1, l = 0.27, u = rnd() - 0.5, v = rnd() - 0.5;
        if (f < 0.3) put(o, w / 2, 0.075 + v * h, u * l, 1, 1, 0, 0, 3); else if (f < 0.6) put(o, -w / 2, 0.075 + v * h, u * l, 1, -1, 0, 0, 3);
        else if (f < 0.8) put(o, u * w, 0.125, v * l, 1, 0, 1, 0, 3); else put(o, u * w, 0.075 + v * h, (rnd() < 0.5 ? 1 : -1) * l / 2, 1, 0, 0, 1, 3);
      }
    },
    gesture(o) { // hand on the left, 28 lines of sound on the right
      const h = pictures.hand.data, M = Math.floor(N * 0.6);
      for (let i = 0; i < M; i++) put(o, h.pos[i * 4], h.pos[i * 4 + 1], h.pos[i * 4 + 2], h.pos[i * 4 + 3], h.nor[i * 4], h.nor[i * 4 + 1], h.nor[i * 4 + 2], 0);
      const L = 28;
      while (o.i < N) { const line = Math.floor(rnd() * L); put(o, rnd(), line / (L - 1), 0, 0.85, 0, 0, 1, 1); }
    },
    keys(o) {
      const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
      const ink = KEYS.map(({ ch }) => {
        const long = ch.length > 1, w = long ? 256 : 64, h = 64, out = [];
        c.width = w; c.height = h; x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
        x.font = (long ? '600 58px' : '700 46px') + ' Anek, system-ui, sans-serif'; x.fillText(ch, w / 2, h / 2 + 3);
        const d = x.getImageData(0, 0, w, h).data, s = (long ? 0.105 : 0.17) / 64;
        for (let i = 0; i < w * h; i++) if (d[i * 4 + 3] > 120) out.push([((i % w) - w / 2) * s, (h / 2 - Math.floor(i / w)) * s, s]);
        return out;
      });
      const total = KEYS.reduce((s, k) => s + 0.14 + k.w * 0.3, 0);
      while (o.i < N) {
        let t = rnd() * total, n = 0;
        while ((t -= 0.14 + KEYS[n].w * 0.3) > 0 && n < KEYS.length - 1) n++;
        const k = KEYS[n], hw = k.w / 2, hh = 0.09, part = rnd();
        if (part < 0.36) { const [gx, gy, s] = ink[n][Math.floor(rnd() * ink[n].length)]; put(o, k.x + gx + rnd() * s, k.y + gy + rnd() * s, 0.036, k.ch.length > 1 ? 0.75 : 0.95, 0, 0, 1, 10.5 + n); }
        else if (part < 0.72) { // rounded outline
          const R = 0.026, a = rnd() * 6.2832, cx = Math.cos(a), cy = Math.sin(a);
          let px, py;
          if (rnd() < 0.86) { const e = rnd() * (hw + hh); if (e < hw) { px = (rnd() * 2 - 1) * (hw - R); py = cy > 0 ? hh : -hh; } else { px = cx > 0 ? hw : -hw; py = (rnd() * 2 - 1) * (hh - R); } }
          else { px = Math.sign(cx) * (hw - R) + cx * R; py = Math.sign(cy) * (hh - R) + cy * R; }
          put(o, k.x + px, k.y + py, 0.034, 0.8, 0, 0, 1, 10 + n);
        } else if (part < 0.86) { const e = rnd() < k.w / (k.w + 0.18), s = rnd() < 0.5 ? -1 : 1; put(o, k.x + (e ? (rnd() * 2 - 1) * hw : s * hw), k.y + (e ? s * hh : (rnd() * 2 - 1) * hh), -0.03 + rnd() * 0.06, 0.6, e ? 0 : s, e ? s : 0, 0.3, 10 + n); }
        else put(o, k.x + (rnd() * 2 - 1) * hw * 0.96, k.y + (rnd() * 2 - 1) * hh * 0.94, 0.032, 0.5, 0, 0, 1, 10 + n);
      }
    },
    face(o) { paintFace(o, 'neutral'); },
    device(o) { // outline of a laptop, ready for the real one to fade in
      while (o.i < N) {
        const k = rnd(), u = rnd() * 2 - 1, v = rnd() * 2 - 1;
        if (k < 0.5) put(o, u * 0.86, 0.12 + v * 0.55, 0.03, 0.6, 0, 0, 1, 5);
        else if (k < 0.8) { const e = rnd() < 0.6; put(o, e ? u * 0.88 : Math.sign(u) * 0.88, e ? 0.12 + Math.sign(v) * 0.57 : 0.12 + v * 0.57, 0.02, 0.9, 0, 0, 1, 1); }
        else put(o, u * 0.98, -0.47, 0.05 + rnd() * 0.5, 0.8, 0, 1, 0, 0);
      }
    },
  };

  /* ---------- face ---------- */

  // Lips, eyes, brows, nose and outline, as MediaPipe numbers them.
  const FEATURES = [
    [61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0, 37, 39, 40, 185, 61],
    [78, 95, 88, 178, 87, 14, 317, 402, 318, 324, 308, 415, 310, 311, 312, 13, 82, 81, 80, 191, 78],
    [263, 249, 390, 373, 374, 380, 381, 382, 362, 398, 384, 385, 386, 387, 388, 466, 263],
    [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246, 33],
    [276, 283, 282, 295, 285], [300, 293, 334, 296, 336], [46, 53, 52, 65, 55], [70, 63, 105, 66, 107],
    [168, 6, 197, 195, 5, 4, 1], [98, 97, 2, 326, 327],
    [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109, 10],
  ];
  let face;
  function loadFace() {
    const m = MODELS.face, raw = unpack(m.pos, Int16Array), g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(Float32Array.from(raw, (v) => (v / 32767) * m.range), 3));
    g.setIndex(new T.BufferAttribute(unpack(m.idx, Uint16Array), 1));
    g.computeVertexNormals();
    const pos = g.attributes.position.array, idx = g.index.array, seen = new Set(), edges = [];
    // Vertices 0-467 are the original landmarks, so these edges draw the well-known mesh.
    for (let i = 0; i < idx.length; i += 3) for (const [a, b] of [[idx[i], idx[i + 1]], [idx[i + 1], idx[i + 2]], [idx[i + 2], idx[i]]]) {
      const lo = Math.min(a, b), hi = Math.max(a, b), k = lo * 4096 + hi;
      if (lo < 468 && hi >= 468 && !seen.has(k)) { seen.add(k); edges.push([a, b]); }
    }
    const at = (i) => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
    const lines = [];
    for (const path of FEATURES) for (let i = 1; i < path.length; i++) lines.push([path[i - 1], path[i]]);
    face = { pos, nor: g.attributes.normal.array, idx, edges, lines, at, spots: null };
  }
  // What each expression moves: [landmark, reach, dx, dy, dz]
  const MOODS = {
    neutral: [],
    happy: [[61, 0.2, -0.075, 0.075, -0.03], [291, 0.2, 0.075, 0.075, -0.03], [205, 0.2, -0.015, 0.045, 0.02], [425, 0.2, 0.015, 0.045, 0.02], [17, 0.12, 0, 0.012, 0], [145, 0.07, 0, 0.016, 0], [374, 0.07, 0, 0.016, 0]],
    surprised: [[105, 0.26, 0, 0.1, 0], [334, 0.26, 0, 0.1, 0], [9, 0.2, 0, 0.05, 0], [17, 0.17, 0, -0.13, -0.01], [152, 0.42, 0, -0.17, -0.02], [61, 0.12, 0.045, -0.05, 0.01], [291, 0.12, -0.045, -0.05, 0.01], [159, 0.06, 0, 0.024, 0], [386, 0.06, 0, 0.024, 0]],
    sad: [[61, 0.15, 0.01, -0.06, 0], [291, 0.15, -0.01, -0.06, 0], [107, 0.13, 0.01, 0.05, 0], [336, 0.13, -0.01, 0.05, 0], [70, 0.16, 0, -0.03, 0], [300, 0.16, 0, -0.03, 0], [17, 0.12, 0, 0.02, 0.02]],
    angry: [[107, 0.17, 0.035, -0.07, 0.03], [336, 0.17, -0.035, -0.07, 0.03], [70, 0.16, 0, 0.025, 0], [300, 0.16, 0, 0.025, 0], [0, 0.1, 0, -0.02, 0], [17, 0.1, 0, 0.022, 0], [61, 0.13, 0.015, -0.03, 0], [291, 0.13, -0.015, -0.03, 0]],
  };
  function moodAt(x, y, z, mood) {
    let dx = 0, dy = 0, dz = 0;
    for (const [i, reach, mx, my, mz] of MOODS[mood]) {
      const a = face.at(i), d = ((x - a[0]) ** 2 + (y - a[1]) ** 2 + (z - a[2]) ** 2) / (reach * reach);
      if (d < 6) { const w = Math.exp(-d * 1.6); dx += mx * w; dy += my * w; dz += mz * w; }
    }
    return [x + dx, y + dy, z + dz];
  }
  function paintFace(o, mood) {
    if (!face.spots) { // choose once which spot of the face each particle belongs to
      const pick = sampler(face.pos, face.nor, face.idx);
      face.spots = [];
      const E = Math.floor(N * 0.34), L = Math.floor(N * 0.5);
      for (let i = 0; i < N; i++) {
        if (i >= E && i < L) { const [a, b] = face.lines[Math.floor(rnd() * face.lines.length)], t = rnd(), A = face.at(a), B = face.at(b); face.spots.push({ p: A.map((v, k) => mix(v, B[k], t) + (k === 2 ? 0.012 : (rnd() - 0.5) * 0.008)), n: [0, 1, 2].map((k) => mix(face.nor[a * 3 + k], face.nor[b * 3 + k], t)), e: 2 }); }
        else if (i < E) { const [a, b] = face.edges[Math.floor(rnd() * face.edges.length)], t = rnd(), A = face.at(a), B = face.at(b); face.spots.push({ p: A.map((v, k) => mix(v, B[k], t)), n: [0, 1, 2].map((k) => mix(face.nor[a * 3 + k], face.nor[b * 3 + k], t)), e: 1 }); }
        else face.spots.push(pick());
      }
    }
    for (const s of face.spots) { const [x, y, z] = moodAt(...s.p, mood); put(o, x * 0.92, y * 0.92, z * 0.92, s.e === 2 ? 1 : s.e ? 0.8 : 0.72, ...s.n, s.e === 2 ? 0.7 : s.e ? 0.4 : 0); }
  }
  // 68 points of the face-api.js layout, found on the MediaPipe mesh.
  const L68 = [162, 234, 93, 58, 172, 136, 149, 148, 152, 377, 378, 365, 397, 288, 323, 454, 389, 71, 63, 105, 66, 107, 336, 296, 334, 293, 301, 168, 197, 5, 4, 75, 97, 2, 326, 305, 33, 160, 158, 133, 153, 144, 362, 385, 387, 263, 373, 380, 61, 39, 37, 0, 267, 269, 291, 405, 314, 17, 84, 181, 78, 82, 13, 312, 308, 317, 14, 87];
  let faceMarks;

  /* ---------- particle renderer ---------- */

  function picture(name) {
    if (pictures[name]) return pictures[name];
    if (name === 'gesture') picture('hand');
    if (name === 'face' && !face) loadFace();
    const data = blank();
    PAINT[name](data);
    const tex = (a) => { const t = new T.DataTexture(a, SIDE, SIDE, T.RGBAFormat, T.FloatType); t.needsUpdate = true; return t; };
    return (pictures[name] = { name, data, kind: KIND[name], pos: tex(data.pos), nor: tex(data.nor) });
  }
  const faceOf = {};
  function facePicture(mood) {
    if (mood === 'neutral') return picture('face');
    if (faceOf[mood]) return faceOf[mood];
    picture('face');
    const data = blank();
    paintFace(data, mood);
    const t = new T.DataTexture(data.pos, SIDE, SIDE, T.RGBAFormat, T.FloatType);
    t.needsUpdate = true;
    return (faceOf[mood] = { name: 'face', kind: KIND.face, pos: t, nor: pictures.face.nor });
  }

  function buildCloud() {
    const geo = new T.BufferGeometry(), seed = new Float32Array(N * 3);
    for (let i = 0; i < seed.length; i++) seed[i] = Math.random();
    geo.setAttribute('position', new T.BufferAttribute(seed, 3));
    geo.setAttribute('si', new T.BufferAttribute(new Float32Array(N * 4), 4));
    geo.setAttribute('sw', new T.BufferAttribute(new Float32Array(N * 4), 4));
    uni = {
      aPos: { value: null }, aNor: { value: null }, bPos: { value: null }, bNor: { value: null }, aKind: { value: 0 }, bKind: { value: 0 },
      aM: { value: new T.Matrix4() }, bM: { value: new T.Matrix4() }, handM: { value: handMat4 }, bones: { value: boneMats },
      m: { value: 0 }, time: { value: 0 }, px: { value: 1 }, unit: { value: 300 }, voice: { value: 0 }, night: { value: 0 }, show: { value: 1 }, skin: { value: 1 }, burst: { value: 0 },
      bus: { value: new T.Vector3() }, tip: { value: new T.Vector3(9, 9, 0) }, hit: { value: new T.Vector2(-1, 0) }, view: { value: new T.Vector2(1, 1) },
    };
    cloud = new T.Points(geo, new T.ShaderMaterial({
      uniforms: uni, transparent: true, depthWrite: false,
      vertexShader: `
        uniform sampler2D aPos, aNor, bPos, bNor;
        uniform int aKind, bKind;
        uniform mat4 aM, bM, handM, bones[25];
        uniform float m, time, px, unit, voice, night, burst, skin;
        uniform vec3 bus, tip; uniform vec2 hit, view;
        attribute vec4 si, sw;
        varying vec4 tint;
        ${NOISE}
        const vec3 BONE = vec3(0.86, 0.82, 0.76), EMBER = vec3(1.0, 0.17, 0.03), ICE = vec3(0.22, 0.42, 1.0);

        // Places one particle for one picture: world position, normal, own light, opacity.
        void place(int kind, vec4 p, vec4 n, mat4 M, out vec3 wp, out vec3 wn, out vec3 own, out float a) {
          vec3 q = p.xyz, v = n.xyz; float tag = n.w; own = vec3(0.0); a = 1.0;
          if (kind == 1 || (kind == 4 && tag < 0.5)) {
            mat4 k = bones[int(si.x)] * sw.x + bones[int(si.y)] * sw.y + bones[int(si.z)] * sw.z + bones[int(si.w)] * sw.w;
            wp = (handM * k * vec4(q, 1.0)).xyz; wn = normalize(mat3(handM) * mat3(k) * v); a = skin; return;
          }
          if (kind == 2) { // voice orb
            float wave = vn(v * 2.3 + vec3(0.0, 0.0, time * 0.5)) - 0.5, fast = vn(v * 6.0 - vec3(time * 2.4)) - 0.5;
            if (tag < 0.5) { q *= 1.0 + wave * 0.16 + fast * voice * 0.62; own = EMBER * smoothstep(0.02, 0.3, fast * voice) * 1.5; }
            else { float s = sin(time * 0.35), c = cos(time * 0.35); q.xz = mat2(c, -s, s, c) * q.xz; q *= 1.0 + voice * 0.05 * sin(time * 9.0); }
          } else if (kind == 3) { // campus
            if (tag > 2.5 && tag < 3.5) { float s = sin(bus.z), c = cos(bus.z); q.xz = vec2(c * q.x + s * q.z, -s * q.x + c * q.z) + bus.xy; v.xz = vec2(c * v.x + s * v.z, -s * v.x + c * v.z); own = EMBER * 1.5 + BONE * 0.12; }
            // A scan pulse spreading from the bus
            float d = distance(q.xz, bus.xy), ring = fract(time * 0.22) * 2.6, pulse = smoothstep(0.09, 0.0, abs(d - ring)) * (1.0 - ring / 2.6);
            own += (EMBER * 0.9 + BONE * 0.35) * pulse;
            if (tag > 3.5 && tag < 4.5) own += mix(BONE * 0.42, vec3(1.0, 0.62, 0.25) * step(0.3, h13(floor(q * 14.0))) * 1.25, night);
            a = 1.0 - smoothstep(1.0, 1.32, length(p.xz)) * 0.9;
          } else if (kind == 4) { // lines of sound
            float line = q.y, u = q.x, env = pow(sin(3.14159 * u), 1.6);
            float s = (vn(vec3(u * 7.0 + time * 1.5, line * 9.0, time * 0.6)) * 0.55 + vn(vec3(u * 19.0 - time * 2.0, line * 15.0, 4.0)) * 0.45);
            float h = env * pow(s, 1.8) * (0.09 + voice * 0.62);
            q = vec3(0.02 + u * 1.06, -0.5 + line * 0.86 + h, -line * 0.25);
            own = mix(BONE * (0.9 - line * 0.45), EMBER * 1.35, smoothstep(0.08, 0.3, h));
            a = (0.35 + 0.65 * env);
          } else if (kind == 5) { // keyboard
            float key = floor(tag - 10.0), letter = step(0.25, fract(tag));
            float near = exp(-dot(q.xy - tip.xy, q.xy - tip.xy) * 16.0) * tip.z, down = step(abs(key - hit.x), 0.1) * hit.y;
            q.z += near * 0.07 - down * 0.14 + sin(time * 1.2 + key * 0.7) * 0.006;
            own = mix(BONE * 0.34, BONE * 0.95, letter) + ICE * near * (0.55 + letter) + EMBER * down * 1.8;
          } else if (kind == 7 && tag < 0.5) { // slow landscape
            vec2 g = q.xz * vec2(0.9, 1.15) + vec2(time * 0.05, time * 0.035); float e = 0.05;
            float h = vn(vec3(g, time * 0.05)) + 0.4 * vn(vec3(g * 2.7, 4.0)), hx = vn(vec3(g + vec2(e, 0.0), time * 0.05)) + 0.4 * vn(vec3((g + vec2(e, 0.0)) * 2.7, 4.0)), hz = vn(vec3(g + vec2(0.0, e), time * 0.05)) + 0.4 * vn(vec3((g + vec2(0.0, e)) * 2.7, 4.0));
            q.y = -1.12 + h * 0.62; v = normalize(vec3((h - hx) / e * 0.75, 1.0, (h - hz) / e * 0.75));
            a = smoothstep(-3.6, -1.2, q.z) * 0.95; q.x *= max(1.0, view.x / view.y * 0.62);
          } else if (kind == 7) { // dust
            q += 0.09 * vec3(sin(time * 0.21 + p.y * 7.0), cos(time * 0.17 + p.x * 6.0), sin(time * 0.13 + p.x * 9.0));
            q.xy *= vec2(view.x / view.y * 0.62, 1.0);
          } else if (kind == 6 && tag > 0.2) own = tag > 0.6 ? BONE * 0.7 : BONE * 0.1;
          if (kind != 5) { if (tag > 0.9 && tag < 1.5) own += BONE * 0.8; else if (tag > 1.5 && tag < 2.5) own += EMBER * 1.1; else if (tag > 4.5 && tag < 5.5) { own += BONE * 0.36; a *= 0.75; } }
          wp = (M * vec4(q, 1.0)).xyz; wn = normalize(mat3(M) * v);
          if (tag > 0.9 && !(kind == 3 && tag > 2.5)) wn = vec3(0.0, 0.0, 1.0);
        }

        void main() {
          ivec2 id = ivec2(gl_VertexID % ${SIDE}, gl_VertexID / ${SIDE});
          vec4 p1 = texelFetch(aPos, id, 0), n1 = texelFetch(aNor, id, 0), p2 = texelFetch(bPos, id, 0), n2 = texelFetch(bNor, id, 0);
          vec3 wa, na, oa, wb, nb, ob; float aa, ab;
          place(aKind, p1, n1, aM, wa, na, oa, aa);
          place(bKind, p2, n2, bM, wb, nb, ob, ab);
          // Particles leave and arrive at slightly different times.
          float t = clamp(m * 1.5 - position.x * 0.5, 0.0, 1.0); t = t * t * (3.0 - 2.0 * t);
          vec3 w = mix(wa, wb, t);
          float fly = sin(3.14159 * t) * step(0.001, m) + burst;
          vec3 drift = vec3(vn(w * 0.004 + position * 3.0 + time * 0.1), vn(w * 0.004 + position.yzx * 3.0 + 9.0), vn(w * 0.004 + position.zxy * 3.0 + 17.0)) - 0.5;
          w += (drift * 1.7 + (position - 0.5) * 0.5) * fly * unit * vec3(1.15, 0.95, 1.0);

          vec3 n = normalize(mix(na, nb, t) + 0.0001), own = mix(oa, ob, t);
          float lit = 1.0 - smoothstep(0.02, 0.08, dot(own, vec3(1.0)));
          vec3 c = BONE * (0.1 + 0.62 * max(0.0, dot(n, normalize(vec3(-2.2, 4.2, 4.6)))));
          c += EMBER * 1.7 * pow(max(0.0, dot(n, normalize(vec3(4.6, 1.2, -1.0)))), 1.1);
          c += ICE * 1.25 * pow(max(0.0, dot(n, normalize(vec3(-4.6, 1.8, -1.4)))), 1.1);
          c = c + own;
          float facing = mix(smoothstep(-0.25, 0.3, n.z), 1.0, max(fly, 1.0 - lit * step(abs(n.z), 0.999)));
          tint = vec4(c, mix(aa, ab, t) * facing);
          vec4 mv = viewMatrix * vec4(w, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = max(1.0, mix(p1.w, p2.w, t) * px * (1.0 + fly * 0.35) * (-viewMatrix[3].z / -mv.z));
        }`,
      fragmentShader: `uniform float show; varying vec4 tint;
        void main(){ float d = length(gl_PointCoord - 0.5); float a = tint.a * show * smoothstep(0.5, 0.28, d); if (a < 0.01) discard; gl_FragColor = vec4(pow(tint.rgb, vec3(0.4545)), a); }`,
    }));
    cloud.frustumCulled = false;
    cloud.renderOrder = 3;
    scene.add(cloud);
  }

  /* ---------- laptop and phone ---------- */

  let device;
  function buildDevice() {
    device = new T.Group();
    const body = cinematic(new T.MeshPhysicalMaterial({ color: '#3a3a42', roughness: 0.36, metalness: 0.7, clearcoat: 0.4 }), 0.02);
    const add = (w, h, d, r) => { const m = new T.Mesh(new T.RoundedBoxGeometry(w, h, d, 4, r), body); m.castShadow = m.receiveShadow = true; device.add(m); return m; };
    const load = new T.TextureLoader(), pic = (u) => { const x = load.load(u, () => wake()); x.colorSpace = T.SRGBColorSpace; x.anisotropy = 8; return x; };
    const glass = (w, h, u) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: pic(u), transparent: true, opacity: 0, toneMapped: false })); device.add(m); return m; };
    device.laptop = [add(1.78, 1.14, 0.035, 0.017), add(1.9, 0.035, 1.08, 0.016)];
    device.laptopGlass = glass(1.7, 1.077, 'assets/img/swastik-desktop.jpg');
    device.phone = [add(0.66, 1.36, 0.07, 0.034)];
    device.phoneGlass = glass(0.6, 1.25, 'assets/img/swastik-phone.jpg');
    device.body = body; device.turn = 0;
    scene.add(device);
  }

  /* ---------- 50,000 records: one point each ---------- */

  const RECORDS = 50000;
  let dots, recordsPin, recordsOn = false;
  function buildDots() {
    const data = new Float32Array(RECORDS * 3);
    for (let i = 0; i < RECORDS; i++) { data[i * 3] = i; data[i * 3 + 1] = Math.random(); data[i * 3 + 2] = Math.random(); }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(data, 3));
    dots = new T.Points(geo, new T.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false,
      uniforms: { view: { value: new T.Vector2() }, phase: { value: 0 }, time: { value: 0 }, gap: { value: 5 }, cols: { value: 200 }, psize: { value: 2 }, shift: { value: 0 }, mouse: { value: new T.Vector2(9999, 9999) } },
      vertexShader: `
        uniform vec2 view, mouse; uniform float phase, time, gap, cols, psize, shift; varying vec4 tint;
        void main() {
          float id = position.x; vec2 r = position.yz;
          vec2 grid = (vec2(mod(id, cols), floor(id / cols)) + 0.5) * gap - view * 0.5;
          vec2 raw = (r - 0.5) * view * 1.12 + 30.0 * vec2(sin(time * 0.6 + r.y * 44.0), cos(time * 0.5 + r.x * 44.0));
          float side = step(0.0, grid.x + 0.3 * grid.y - view.x * 0.1 + sin(grid.y / view.y * 6.0 + 0.6) * view.x * 0.09);
          float clean = smoothstep(0.0, 1.0, clamp(phase * 1.7 - r.x * 0.7, 0.0, 1.0)), split = smoothstep(0.0, 1.0, clamp((phase - 1.0) * 1.7 - r.y * 0.7, 0.0, 1.0));
          vec2 p = mix(raw, grid + vec2((side - 0.5) * view.x * 0.05 * split, 0.0), clean), away = p - mouse;
          p += normalize(away + 0.001) * exp(-dot(away, away) / 7000.0) * 44.0;
          gl_Position = projectionMatrix * viewMatrix * vec4(p.x, shift - p.y, 0.0, 1.0);
          gl_PointSize = psize;
          tint = vec4(mix(vec3(0.925, 0.906, 0.87), mix(vec3(0.56, 0.69, 1.0), vec3(1.0, 0.36, 0.14), side), split), mix(0.5, 0.92, clean));
        }`,
      fragmentShader: 'varying vec4 tint; void main(){ gl_FragColor = tint; }',
    }));
    dots.frustumCulled = false; dots.renderOrder = 4;
    scene.add(dots);
  }
  function updateDots() {
    const r = recordsPin && recordsPin.getBoundingClientRect();
    recordsOn = !!r && r.bottom > 0 && r.top < H;
    if (recordsOn && !dots) buildDots();
    if (dots) dots.visible = recordsOn;
    if (!recordsOn) return;
    const u = dots.material.uniforms, gap = Math.sqrt((W * H) / RECORDS);
    u.view.value.set(W, H); u.gap.value = gap; u.cols.value = Math.max(1, Math.floor(W / gap)); u.time.value = clock;
    u.psize.value = Math.max(1, Math.min(2.2, gap * 0.42)) * renderer.getPixelRatio();
    u.phase.value = state.records; u.shift.value = -r.top;
    u.mouse.value.set(pointer.used ? (pointer.x * W) / 2 : 9999, pointer.used ? (pointer.y * H) / 2 - r.top : 9999);
  }

  /* ---------- the bus ---------- */

  const bus = (Stage.bus = { x: -LOOP, z: 0, a: 0, v: 0, s: 0 });
  function onLoop(s) { const L = LOOP, side = 2 * L, d = ((s % (4 * side)) + 4 * side) % (4 * side), n = Math.floor(d / side), f = d - n * side - L; return [[-L, -f], [f, -L], [L, f], [-f, L]][n]; }
  const turnTo = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
  function driveBus(dt) {
    if (!state.drive) {
      bus.s += dt * 0.26;
      const [x, z] = onLoop(bus.s), [x2, z2] = onLoop(bus.s + 0.14), k = 1 - Math.exp(-dt * 5);
      bus.x += (x - bus.x) * k; bus.z += (z - bus.z) * k;
      bus.a += turnTo(bus.a, Math.atan2(x2 - bus.x, z2 - bus.z)) * (1 - Math.exp(-dt * 6));
      return;
    }
    let { gas, turn } = state;
    if (state.goal) {
      const dx = state.goal[0] - bus.x, dz = state.goal[1] - bus.z, off = turnTo(bus.a, Math.atan2(dx, dz));
      turn = clamp(off * 2, -1, 1); gas = Math.hypot(dx, dz) > 0.08 ? (Math.abs(off) > 2 ? 0.45 : 1) : 0;
    }
    bus.v += (gas * 0.72 - bus.v) * (1 - Math.exp(-dt * 3.2));
    bus.a += turn * dt * 2.8 * Math.min(1, Math.abs(bus.v) * 3) * Math.sign(bus.v || 1);
    let x = clamp(bus.x + Math.sin(bus.a) * bus.v * dt, -1.05, 1.05), z = clamp(bus.z + Math.cos(bus.a) * bus.v * dt, -1.05, 1.05);
    for (const [hx, hz, w, d] of BUILDINGS) {
      const px = w / 2 + 0.07 - Math.abs(x - hx), pz = d / 2 + 0.07 - Math.abs(z - hz);
      if (px > 0 && pz > 0) { if (px < pz) x += px * Math.sign(x - hx || 1); else z += pz * Math.sign(z - hz || 1); bus.v *= 0.9; }
    }
    bus.x = x; bus.z = z;
    let far = 9;
    for (let s = 0; s < 8 * LOOP; s += 0.1) { const [a, b] = onLoop(s), d = Math.hypot(a - x, b - z); if (d < far) { far = d; bus.s = s; } }
  }

  /* ---------- scenes ----------
     art: which particle picture. hand: how the solid hand appears in it.
     turn: base rotation. follow: how much it leans towards the pointer. */

  const SCENES = {
    hero: { art: 'hand', hand: { x: 0.02, y: -1.02, s: 0.98 }, follow: 1 },
    dust: { art: 'dust', wide: true, turn: [0.2, 0, 0], follow: 0.6 },
    list: { art: 'dust', wide: true, turn: [0.2, 0, 0], follow: 0.6, preview: true },
    robo: { art: 'orb', turn: [0.12, 0, 0], follow: 1.4 },
    gta: { art: 'city', turn: [0.56, -0.62, 0], follow: 1.2, y: -0.2, zoom: 0.92 },
    gesture: { art: 'gesture', hand: { x: -0.56, y: -0.72, s: 0.66 }, follow: 0.7 },
    swastik: { art: 'device', device: true, follow: 1.2 },
    keys: { art: 'keys', turn: [-0.32, 0, 0], hand: { cursor: true, s: 0.42 }, follow: 0.6 },
    face: { art: 'face', turn: [0, -0.12, 0], follow: 3 },
    wave: { art: 'hand', hand: { x: 0, y: -1.0, s: 0.96, wave: true }, follow: 1 },
  };
  // Per sign: shift x, shift y, turn, size
  const SIT = { rest: [0, 0], open: [-0.1, 0], I: [0, 0.18], S: [0, 0.34], H: [-0.62, 0.92, -0.62, 0.92], U: [0, 0], peace: [0, 0], point: [0, 0.05], thumbsUp: [0.55, 0.5], love: [-0.06, 0.03], okay: [0, 0.02], pinch: [0, 0.2], camera: [0, 0.1] };

  const LOOSE = { ...SCENES.dust, name: 'loose' };

  let renderer, scene, camera, key, ember, ice, W = 1, H = 1, list = [], cur = -1, clock = 0, last = 0, running = false, awake = 0, intro = 0;
  const pointer = { x: 0, y: 0, sx: 0, sy: 0, used: false };
  let quality = 1, slow = 0, seenFrames = 0;
  const rigs = {}, rig = (id) => rigs[id] || (rigs[id] = Hand.createRig('rest'));
  const ghost = { from: null, to: null, t: 0 };        // time-based change of picture (previews, expressions)
  const mA = new T.Matrix4(), mB = new T.Matrix4(), e1 = new T.Euler(), q1 = new T.Quaternion(), v1 = new T.Vector3(), v2 = new T.Vector3(), v3 = new T.Vector3();

  function init(canvas) {
    renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.setClearColor(0, 0);
    if (small.matches) { SIDE = 180; N = SIDE * SIDE; }

    scene = new T.Scene();
    camera = new T.PerspectiveCamera(26, 1, 10, 20000);
    // A black studio with softboxes, used only for reflections.
    const studio = new T.Scene(), panel = (x, y, z, w, h, hex, power) => {
      const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(hex).multiplyScalar(power), side: T.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); studio.add(m);
    };
    studio.add(new T.Mesh(new T.SphereGeometry(30), new T.MeshBasicMaterial({ color: 0x060607, side: T.BackSide })));
    panel(9, 2, -4, 4, 13, EMBER, 15); panel(-9, 3, -3, 3.5, 13, ICE, 10);
    panel(-3, 9, 6, 10, 3, '#fff1e0', 3.4); panel(7, 3, 8, 1.1, 10, '#ffe6d4', 4.2); panel(-7, 1, 8, 0.8, 9, '#dfe8ff', 3.2);
    scene.environment = new T.PMREMGenerator(renderer).fromScene(studio, 0.02).texture;
    scene.environmentIntensity = 0.8;

    const light = (hex, power) => {
      const l = new T.DirectionalLight(hex, power);
      l.castShadow = true; l.shadow.mapSize.set(small.matches ? 1024 : 2048, small.matches ? 1024 : 2048); l.shadow.bias = -0.0005; l.shadow.radius = 3;
      scene.add(l, l.target); return l;
    };
    key = light('#ffeedd', 1.7); ember = light(EMBER, 6); ice = light(ICE, 3.8);

    buildHand(); buildCloud(); buildDevice();
    recordsPin = document.querySelector('.records-pin');
    list = [...document.querySelectorAll('[data-scene]')].map((el) => ({ el, slot: el.querySelector('.slot') || el, name: el.dataset.scene, ...SCENES[el.dataset.scene] }));
    resize();
    addEventListener('resize', resize);
    addEventListener('scroll', () => wake(), { passive: true });
    addEventListener('pointermove', (e) => { pointer.x = (e.clientX / W) * 2 - 1; pointer.y = (e.clientY / innerHeight) * 2 - 1; pointer.used = true; wake(); }, { passive: true });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); running = false; document.documentElement.classList.add('no-3d'); });
    Stage.ready = true;
    wake();
    // Prepare the other pictures while the visitor reads the first screen.
    const queue = ['dust', 'orb', 'city', 'gesture', 'keys', 'face', 'device'];
    const next = () => { const n = queue.shift(); if (n) { picture(n); setTimeout(next, 60); } };
    setTimeout(next, 900);
  }

  function resize() {
    const c = renderer.domElement;
    W = c.clientWidth || innerWidth; H = c.clientHeight || innerHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, small.matches ? 1.75 : 1.6) * quality);
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.position.z = H / 2 / Math.tan((camera.fov * Math.PI) / 360);
    camera.near = camera.position.z / 12; camera.far = camera.position.z * 3;
    camera.updateProjectionMatrix();
    uni.view.value.set(W, H);
    wake();
  }

  function wake(ms) {
    awake = performance.now() + (ms || 1200);
    if (!running && Stage.ready) { running = true; last = performance.now(); requestAnimationFrame(frame); }
  }
  Stage.wake = wake;
  Stage.now = () => clock;

  // Where a scene's picture goes on screen, in pixels from the centre.
  function spot(s) {
    if (s.wide) return { x: 0, y: 0, u: H * 0.42 };
    const r = s.slot.getBoundingClientRect(), pinned = !small.matches && s.name !== 'wave';
    const leaving = pinned && s.alone && s.bottom < H ? H - s.bottom : 0;
    return { x: r.left + r.width / 2 - W / 2, y: pinned ? leaving : H / 2 - (r.top + r.height / 2), u: (Math.min(r.width, (pinned ? H : r.height) * 0.94) / 2) * (s.zoom || 1) * 0.94 };
  }
  function matrixFor(s, at, out) {
    const f = isCalm() ? 0 : s.follow || 0, t = s.turn || [0, 0, 0], sway = isCalm() ? 0 : Math.sin(clock * 0.4) * 0.05 * (s.follow || 0);
    q1.setFromEuler(e1.set(t[0] + pointer.sy * 0.07 * f, t[1] + pointer.sx * 0.12 * f + sway, t[2]));
    return out.compose(v1.set(at.x, at.y + (s.y || 0) * at.u, 0), q1, v2.setScalar(at.u));
  }

  // Which scene are we in, and how far towards the next one?
  function measure() {
    let i = -1, p = 0;
    for (let k = 0; k < list.length; k++) {
      const r = list[k].el.getBoundingClientRect();
      list[k].top = r.top; list[k].bottom = r.bottom;
      if (r.top <= 1) i = k;
    }
    if (i < 0) i = 0;
    const n = list[i + 1];
    // The next picture is complete a little before its section fills the window.
    if (n && n.top < H) p = clamp((H - n.top) / (H * (small.matches ? 0.6 : 0.92)));
    list[i].alone = !n || n.top > list[i].bottom + 4;
    return { i, p, seen: list[i].bottom > 0 || p > 0 };
  }

  function frame(stamp) {
    const dt = Math.min(0.05, Math.max(0.001, (stamp - last) / 1000)), calm = isCalm();
    last = stamp;
    if (document.hidden) { running = false; return; }
    if (!calm) clock += dt;
    // On slower devices, draw fewer pixels until the motion is smooth again.
    if (++seenFrames > 90) { slow += (dt > 0.024 ? 1 : -0.7); slow = Math.max(0, slow); if (slow > 45 && quality > 0.55) { quality *= 0.8; slow = 0; resize(); } }

    const now = measure(), target = now.i + now.p;
    if (cur < 0 || Math.abs(target - cur) > 1.4) cur = target; else cur += (target - cur) * (calm ? 1 : 1 - Math.exp(-dt * 9));
    if (Math.abs(target - cur) < 0.0005) cur = target;
    const ai = Math.min(list.length - 1, Math.floor(cur)), B = list[Math.min(list.length - 1, ai + 1)];
    // After a long gap (the light part of the page) the next scene gathers out of loose dust.
    const A = B !== list[ai] && list[ai].bottom <= 0 ? LOOSE : list[ai], m = B === A ? 0 : cur - ai;
    const ease = calm ? 1 : 1 - Math.exp(-dt * 4);
    pointer.sx += (pointer.x - pointer.sx) * ease; pointer.sy += (pointer.y - pointer.sy) * ease;
    const main = m < 0.5 ? A : B;
    if (Stage.scene !== (now.seen ? main.name : null)) { Stage.scene = now.seen ? main.name : null; document.dispatchEvent(new CustomEvent('stage:scene', { detail: Stage.scene })); }
    if (now.seen) draw(A, B, m, dt, calm);
    cloud.visible = now.seen && uni.show.value > 0.01;
    handGroup.visible = handGroup.visible && now.seen;
    device.visible = device.visible && now.seen;
    updateDots();
    renderer.render(scene, camera);
    if ((now.seen || recordsOn) && (!calm || stamp < awake)) requestAnimationFrame(frame); else { running = false; if (!now.seen) renderer.clear(); }
  }

  function draw(A, B, m, dt, calm) {
    const pa = spot(A), pb = spot(B);
    intro = calm ? 1 : Math.min(1, intro + dt / 1.7);
    const born = smooth(0.35, 1, intro);

    /* solid hand: burns away as you leave its scene, returns as you arrive */
    const ha = A.hand && 1 - smooth(0.02, 0.34, m), hb = B !== A && B.hand && smooth(0.66, 0.98, m);
    const who = ha > 0.001 || !hb ? (A.hand ? A : null) : B, solid = who === A ? ha * (A.name === 'hero' ? born : 1) : hb || 0;
    const handArt = (A.art === 'hand' || A.art === 'gesture') && m < 1 ? A : B.art === 'hand' || B.art === 'gesture' ? B : null;
    const peek = A.preview && (state.preview === 'hand' || (ghost.from && ghost.from.name === 'hand')) && m < 0.02 ? PEEK : null;
    const lead = peek || who || handArt;
    handGroup.visible = !!lead;
    if (lead) placeHand(lead, peek ? peekSpot() : lead === A ? pa : pb, dt, calm);
    handMesh.material.userData.gone.value = 1 - solid;
    handMesh.visible = solid > 0.002;
    const overlay = solid > 0.98 ? 1 : 0, mk = marks.material.uniforms.show;
    const strong = lead && (lead.name === 'hero' || lead.name === 'gesture') ? 0.95 : 0;
    mk.value += (overlay * strong - mk.value) * (calm ? 1 : 1 - Math.exp(-dt * 5));
    markLines.material.opacity = mk.value * 0.5;
    marks.visible = markLines.visible = mk.value > 0.01;
    marks.material.uniforms.px.value = renderer.getPixelRatio();

    /* laptop / phone */
    const da = A.device ? 1 - smooth(0.02, 0.3, m) : 0, db = B !== A && B.device ? smooth(0.68, 1, m) : 0, dv = Math.max(da, db);
    device.visible = dv > 0.002;
    if (device.visible) placeDevice(da ? A : B, da ? pa : pb, dv, dt, calm);

    /* particles */
    let artA = picture(A.art), artB = picture(B.art), mm = m;
    matrixFor(A, pa, mA); matrixFor(B, pb, mB);
    if (m < 0.02 && (A.preview || A.art === 'face')) { // swap pictures in place: list previews and expressions
      const want = A.art === 'face' ? facePicture(state.face) : state.preview ? picture(state.preview) : artA;
      if (ghost.to !== want) { ghost.from = ghost.t > 0.5 && ghost.to ? ghost.to : ghost.from || artA; ghost.to = want; ghost.t = 0; if (ghost.from === want) ghost.t = 1; }
      ghost.t = calm ? 1 : Math.min(1, ghost.t + dt / (A.art === 'face' ? 0.45 : 0.9));
      artA = ghost.from || want; artB = want; mm = ghost.t;
      if (A.preview) { previewMatrix(artA, mA); previewMatrix(artB, mB); } else mB.copy(mA);
      if (mm >= 1) { ghost.from = want; artA = want; mA.copy(mB); mm = 0; }
    } else if (A.art === 'face') { artA = facePicture(state.face); ghost.from = ghost.to = artA; ghost.t = 1; }
    else { ghost.from = ghost.to = null; ghost.t = 0; }

    uni.aPos.value = artA.pos; uni.aNor.value = artA.nor; uni.aKind.value = artA.kind;
    uni.bPos.value = artB.pos; uni.bNor.value = artB.nor; uni.bKind.value = artB.kind;
    uni.aM.value.copy(mA); uni.bM.value.copy(mB);
    uni.m.value = mm; uni.time.value = clock; uni.unit.value = mix(pa.u, pb.u, m);
    uni.px.value = renderer.getPixelRatio() * (small.matches ? 1.55 : 1.9);
    uni.burst.value = A.name === 'hero' && m < 0.5 ? (1 - smooth(0, 0.75, intro)) * 0.9 : A.art === 'face' && mm > 0 && m < 0.02 ? -Math.sin(Math.PI * mm) * 0.97 : 0;
    uni.voice.value += ((calm ? 0 : Math.max(state.voice, state.listen * 0.25)) - uni.voice.value) * (calm ? 1 : 1 - Math.exp(-dt * 7));
    uni.night.value += ((state.night ? 1 : 0) - uni.night.value) * (calm ? 1 : 1 - Math.exp(-dt * 3));
    // Particles hide while the solid hand or the laptop stands in their place.
    const wantShow = mix(da > 0.98 ? 0 : 1, db > 0.98 ? 0 : 1, m), wantSkin = solid > 0.98 ? 0 : 1;
    uni.skin.value += (wantSkin - uni.skin.value) * (calm ? 1 : 1 - Math.exp(-dt * (wantSkin ? 14 : 3.5)));
    uni.show.value += (wantShow - uni.show.value) * (calm ? 1 : 1 - Math.exp(-dt * (wantShow > uni.show.value ? 14 : 3.5)));

    if (A.art === 'city' || B.art === 'city') { if (!calm || state.drive) driveBus(dt); uni.bus.value.set(bus.x, bus.z, bus.a); }
    const kk = state.key;
    uni.tip.value.set(kk.x, kk.y, 1); uni.hit.value.set(kk.hit, Math.max(0, 1 - (clock - kk.at) * 3.2));

    /* lights: the ember light leans with the pointer */
    const at = lead && solid > 0 ? handGroup.position : device.visible ? device.position : v3.set(0, 0, 0), u = who === B ? pb.u : pa.u, lean = calm ? 0 : 1;
    const aim = (l, x, y, z) => {
      l.target.position.set(at.x, at.y + u * (lead ? 0.9 : 0), 0); l.position.set(at.x + x * u, l.target.position.y + y * u, z * u);
      const c = l.shadow.camera, R = u * 1.9;
      if (c.right !== R) { c.left = c.bottom = -R; c.right = c.top = R; c.near = u * 0.4; c.far = u * 12; l.shadow.normalBias = u * 0.012; c.updateProjectionMatrix(); }
    };
    aim(key, -2.2 + pointer.sx * lean, 3.6, 4.6); aim(ember, 4.4, 0.8 - pointer.sy * 1.6 * lean, -1.5 + pointer.sx * 1.4 * lean); aim(ice, -4.4, 1.6 - pointer.sy * lean, -1.9 - pointer.sx * lean);
    const dark = uni.night.value;
    ember.intensity = 6 * (A.name === 'gta' ? 1 - dark * 0.4 : 1);
  }

  const mirror = new Float32Array(63);
  const PEEK = { name: 'peek', hand: { x: 0, y: -0.95, s: 0.9 }, follow: 1 };
  const peekSpot = () => ({ x: W * 0.31, y: 0, u: Math.min(W * 0.165, H * 0.36) });
  function previewMatrix(art, out) { // list previews float on the right, dust fills the screen
    if (art.name === 'dust') return matrixFor(SCENES.dust, spot(SCENES.dust), out);
    const s = Object.values(SCENES).find((x) => x.art === art.name) || SCENES.robo;
    return matrixFor({ ...s, y: s.y || 0 }, peekSpot(), out);
  }

  function placeHand(s, at, dt, calm) {
    const cam = Hand.camera, live = cam.on && cam.seen && s.name !== 'wave', h = rig(s.name), o = s.hand;
    const name = s.name === 'gesture' ? state.sign2 : s.name === 'wave' ? 'open' : s.name === 'peek' ? 'love' : s.name === 'keys' ? (clock - state.key.at < 0.22 ? 'pinch' : 'point') : state.sign;
    let p;
    if (live) p = cam.points;
    else { h.pose(name); p = h.step(calm ? 1 : dt, s.name === 'keys' ? 15 : 5.2, calm ? 0 : clock); }
    if (Stage.onhand) Stage.onhand(p, s.name);
    // The picture is mirrored like a selfie, so a right hand needs the model mirrored too.
    const flip = live && cam.label === 'Right' ? -1 : 1;
    if (flip < 0) { mirror.set(p); for (let i = 0; i < 63; i += 3) mirror[i] = -mirror[i]; p = mirror; }
    poseHand(p);
    const to = SIT[live ? 'camera' : name] || SIT.rest, k = calm || !h.sit ? 1 : 1 - Math.exp(-dt * 5);
    const want = [to[0], to[1], to[2] || 0, to[3] || 1];
    h.sit = h.sit || want.slice();
    for (let i = 0; i < 4; i++) h.sit[i] += (want[i] - h.sit[i]) * k;
    const u = at.u * o.s * h.sit[3], f = calm ? 0 : s.follow || 0;
    if (o.cursor) { // the fingertip stays on the pointer
      const tip = bones[9].position;
      handGroup.position.set(at.x + state.key.x * at.u - tip.x * u * flip, at.y + (state.key.y * 0.95) * at.u - tip.y * u, at.u * 0.2 - tip.z * u);
      handGroup.rotation.set(0, 0, 0);
    } else {
      const wave = o.wave && !calm ? Math.sin(clock * 4.6) * 0.2 * clamp(Math.sin(clock * 0.8) * 2) : 0;
      handGroup.position.set(at.x + (o.x + h.sit[0] * o.s) * at.u + (live ? (cam.centre.x - 0.5) * at.u * 0.9 : 0), at.y + (o.y + h.sit[1] * o.s) * at.u, 0);
      handGroup.rotation.set(pointer.sy * 0.1 * f, pointer.sx * 0.22 * f + h.sit[2], wave);
    }
    handGroup.scale.set(u * flip, u, u);
    handGroup.updateMatrixWorld(true);
    handMat4.copy(handGroup.matrixWorld);
  }

  function placeDevice(s, at, seen, dt, calm) {
    matrixFor(s, at, tm);
    tm.decompose(device.position, device.quaternion, device.scale);
    const to = state.device === 'phone' ? 1 : 0;
    device.turn += (to - device.turn) * (calm ? 1 : 1 - Math.exp(-dt * 5));
    const t = device.turn, a = smooth(0.55, 0, t), b = smooth(0.45, 1, t), spin = q1.setFromEuler(e1.set(0.02, -0.34 + t * 0.62, 0));
    device.quaternion.multiply(spin);
    // The lid leans back a little from its hinge.
    const lean = 0.2, hinge = -0.43, half = 0.57;
    device.laptop[0].position.set(0, hinge + Math.cos(lean) * half, -Math.sin(lean) * half); device.laptop[0].rotation.x = -lean;
    device.laptop[1].position.set(0, hinge - 0.02, 0.53);
    device.laptopGlass.position.copy(device.laptop[0].position).add(v3.set(0, Math.sin(lean) * 0.0185, Math.cos(lean) * 0.0185)); device.laptopGlass.rotation.x = -lean; device.phoneGlass.position.set(0, 0.02, 0.0365); device.phone[0].position.set(0, 0.02, 0);
    device.laptop.forEach((x) => { x.visible = a > 0.01; x.scale.setScalar(Math.max(0.001, a)); }); device.phone[0].visible = b > 0.01; device.phone[0].scale.setScalar(Math.max(0.001, b));
    device.laptopGlass.scale.setScalar(Math.max(0.001, a)); device.phoneGlass.scale.setScalar(Math.max(0.001, b));
    device.laptopGlass.material.opacity = a * smooth(0.6, 1, seen); device.phoneGlass.material.opacity = b * smooth(0.6, 1, seen);
    device.laptopGlass.visible = device.laptopGlass.material.opacity > 0.01; device.phoneGlass.visible = device.phoneGlass.material.opacity > 0.01;
    device.body.userData.gone.value = 1 - seen;
  }

  /* ---------- helpers for the page ---------- */

  const current = () => list.find((s) => s.name === Stage.scene);
  // Pointer position inside the current picture (used by the keyboard).
  Stage.toLocal = (x, y) => { const s = current(); if (!s) return null; const a = spot(s); return { x: (x - W / 2 - a.x) / a.u, y: (H / 2 - y - a.y) / a.u / 0.95 }; };
  // Where on the campus ground a click landed.
  Stage.toGround = (x, y) => {
    const s = current();
    if (!s || s.name !== 'gta') return null;
    matrixFor(s, spot(s), tm); tm.invert();
    v1.set((x / W) * 2 - 1, -(y / H) * 2 + 1, 0.5).unproject(camera).applyMatrix4(tm); v2.copy(camera.position).applyMatrix4(tm); v1.sub(v2);
    const d = -v2.y / v1.y;
    return [clamp(v2.x + v1.x * d, -1.05, 1.05), clamp(v2.z + v1.z * d, -1.05, 1.05)];
  };
  Stage.start = (canvas) => { try { init(canvas); return true; } catch (e) { console.error(e); document.documentElement.classList.add('no-3d'); return false; } };
})();
