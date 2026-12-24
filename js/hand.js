/* hand.js
   The 21-point hand: its poses, the small classifier that reads signs from it,
   and the optional camera mode (MediaPipe) that lets visitors use their own hand.

   Point order is MediaPipe's: 0 wrist, 1-4 thumb, 5-8 index, 9-12 middle,
   13-16 ring, 17-20 little finger. */
(function () {
  'use strict';

  const BONES = [
    [0, 1], [1, 2], [2, 3], [3, 4],
    [0, 5], [5, 6], [6, 7], [7, 8],
    [5, 9], [9, 10], [10, 11], [11, 12],
    [9, 13], [13, 14], [14, 15], [15, 16],
    [13, 17], [0, 17], [17, 18], [18, 19], [19, 20],
  ];

  /* ---------- poses ---------- */

  // Knuckle positions and bone lengths of the 3D model, measured in palm lengths.
  // Fingers point up, the palm faces the viewer, the thumb is on the right.
  const JOINTS = window.MODELS.hand.joints;
  const gap = (a, b) => Math.hypot(JOINTS[a][0] - JOINTS[b][0], JOINTS[a][1] - JOINTS[b][1], JOINTS[a][2] - JOINTS[b][2]);
  const FINGERS = [6, 11, 16, 21].map((j) => ({ at: JOINTS[j], len: [gap(j, j + 1), gap(j + 1, j + 2), gap(j + 2, j + 3)] }));
  const THUMB = { at: JOINTS[1], len: [gap(1, 2), gap(2, 3), gap(3, 4)] };

  // Each finger: [knuckle bend, middle bend, tip bend, sideways spread] in degrees.
  // Thumb: the direction of its three bones. Turn: [tilt, twist, roll] of the whole hand.
  const CURL = [80, 100, 54, 0];
  const ACROSS = [0.31, 0.46, 0.83, -0.55, 0.45, 0.7, -0.96, 0.22, 0.12];     // thumb over a fist
  const TUCKED = [0.18, 0.44, 0.88, -0.74, 0.36, 0.56, -0.98, 0.14, 0.08];    // thumb over the ring finger
  const POSES = {
    open: { index: [5, 8, 5, 8], middle: [7, 9, 5, 1], ring: [9, 11, 6, -5], pinky: [11, 13, 8, -13], thumb: [0.72, 0.6, 0.34, 0.76, 0.62, 0.18, 0.7, 0.7, 0.12], turn: [0, 0, 0] },
    rest: { index: [16, 22, 12, 5], middle: [22, 28, 14, 1], ring: [28, 34, 16, -4], pinky: [32, 38, 18, -10], thumb: [0.52, 0.66, 0.54, 0.5, 0.78, 0.38, 0.46, 0.82, 0.32], turn: [-6, -26, 6] },
    I: { index: CURL, middle: CURL, ring: [82, 102, 54, -2], pinky: [4, 7, 4, -7], thumb: ACROSS, turn: [0, -16, 0] },
    S: { index: CURL, middle: CURL, ring: CURL, pinky: CURL, thumb: ACROSS, turn: [0, -24, 0] },
    H: { index: [4, 6, 4, -1], middle: [4, 6, 4, 2], ring: CURL, pinky: CURL, thumb: TUCKED, turn: [6, 158, -82] },
    U: { index: [4, 6, 4, -1], middle: [4, 6, 4, 2], ring: CURL, pinky: CURL, thumb: TUCKED, turn: [0, -16, 0] },
    peace: { index: [4, 6, 4, 11], middle: [4, 6, 4, -8], ring: CURL, pinky: CURL, thumb: TUCKED, turn: [0, -10, 0] },
    point: { index: [4, 8, 4, 2], middle: CURL, ring: CURL, pinky: CURL, thumb: ACROSS, turn: [0, -10, 0] },
    thumbsUp: { index: CURL, middle: CURL, ring: CURL, pinky: CURL, thumb: [0.84, 0.46, 0.28, 0.97, 0.22, 0.08, 0.99, 0.08, -0.06], turn: [0, -28, 84] },
    love: { index: [4, 7, 4, 7], middle: CURL, ring: CURL, pinky: [5, 8, 5, -12], thumb: [0.8, 0.5, 0.32, 0.87, 0.46, 0.14, 0.84, 0.53, 0.06], turn: [0, -8, 0] },
    okay: { index: [50, 56, 28, 0], middle: [14, 16, 9, 0], ring: [9, 12, 7, -6], pinky: [6, 10, 6, -14], thumb: [0.15, 0.62, 0.77, -0.08, 0.78, 0.62, -0.35, 0.72, 0.6], turn: [0, -30, 0] },
    pinch: { index: [50, 56, 28, 0], middle: [40, 48, 24, 0], ring: [48, 56, 28, -2], pinky: [52, 60, 30, -5], thumb: [0.15, 0.62, 0.77, -0.08, 0.78, 0.62, -0.35, 0.72, 0.6], turn: [0, -30, 0] },
  };

  const KEYS = ['index', 'middle', 'ring', 'pinky', 'thumb', 'turn'];
  const flat = (pose) => KEYS.flatMap((k) => pose[k]);
  const FLAT = Object.fromEntries(Object.entries(POSES).map(([k, p]) => [k, Float32Array.from(flat(p))]));
  const D = Math.PI / 180;

  // Turns a flat pose into 21 xyz points (y up, z towards the viewer).
  function solve(f, out) {
    let o = 0;
    const set = (i, x, y, z) => { out[i * 3] = x; out[i * 3 + 1] = y; out[i * 3 + 2] = z; };
    set(0, 0, 0, 0);
    FINGERS.forEach((fg, n) => {
      const spread = f[o + 3] * D, sx = Math.sin(spread), cx = Math.cos(spread);
      let [x, y, z] = fg.at, bend = 0;
      const first = 5 + n * 4;
      set(first, x, y, z);
      for (let j = 0; j < 3; j++) {
        bend += f[o + j] * D;
        const up = Math.cos(bend) * fg.len[j];
        x += up * sx; y += up * cx; z += Math.sin(bend) * fg.len[j];
        set(first + 1 + j, x, y, z);
      }
      o += 4;
    });
    let [x, y, z] = THUMB.at;
    set(1, x, y, z);
    for (let j = 0; j < 3; j++) {
      const a = f[o + j * 3], b = f[o + j * 3 + 1], c = f[o + j * 3 + 2], l = THUMB.len[j] / (Math.hypot(a, b, c) || 1);
      x += a * l; y += b * l; z += c * l;
      set(2 + j, x, y, z);
    }
    o += 9;
    const tilt = f[o] * D, twist = f[o + 1] * D, roll = f[o + 2] * D;
    const ct = Math.cos(tilt), st = Math.sin(tilt), cw = Math.cos(twist), sw = Math.sin(twist), cr = Math.cos(roll), sr = Math.sin(roll);
    for (let i = 0; i < 21; i++) {
      let px = out[i * 3], py = out[i * 3 + 1], pz = out[i * 3 + 2], t;
      t = py * ct - pz * st; pz = py * st + pz * ct; py = t;
      t = px * cw + pz * sw; pz = -px * sw + pz * cw; px = t;
      t = px * cr - py * sr; py = px * sr + py * cr; px = t;
      set(i, px, py, pz);
    }
    return out;
  }

  // A hand that eases from pose to pose.
  function createRig(start) {
    const now = Float32Array.from(FLAT[start || 'open']);
    let goal = FLAT[start || 'open'], name = start || 'open';
    const pts = new Float32Array(63), still = new Float32Array(now.length);
    return {
      get name() { return name; },
      pose(n) { if (FLAT[n]) { goal = FLAT[n]; name = n; } },
      jump(n) { this.pose(n); now.set(goal); },
      step(dt, speed, alive) {
        const k = 1 - Math.exp(-dt * (speed || 7));
        for (let i = 0; i < now.length; i++) now[i] += (goal[i] - now[i]) * k;
        if (!alive) return solve(now, pts);
        // Tiny movements in every finger, so the hand never looks frozen.
        still.set(now);
        for (let i = 0; i < 16; i++) if (i % 4 < 2) still[i] += Math.sin(alive * (0.7 + (i % 5) * 0.13) + i * 1.9) * 2.2;
        still[25] += Math.sin(alive * 0.45) * 5; still[26] += Math.sin(alive * 0.37 + 1) * 2;
        return solve(still, pts);
      },
      points: pts,
    };
  }

  /* ---------- classifier ----------
     Seven measurements per hand, compared with one stored example per sign.
     The closer the match, the higher the score; scores add up to 1. */

  const dist = (p, a, b) => Math.hypot(p[a * 3] - p[b * 3], p[a * 3 + 1] - p[b * 3 + 1], p[a * 3 + 2] - p[b * 3 + 2]);
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  function measure(p) {
    const palm = dist(p, 0, 9) || 1;
    // How straight each finger is: 0 = folded, 1 = fully out.
    const straight = [5, 9, 13, 17].map((f) => {
      const bones = dist(p, f, f + 1) + dist(p, f + 1, f + 2) + dist(p, f + 2, f + 3);
      return clamp((dist(p, f, f + 3) / bones - 0.55) / 0.4, 0, 1);
    });
    const two = Math.min(straight[0], straight[1]);
    // Which way the index and middle fingers point: 1 = up, 0 = sideways.
    const dx = p[24] + p[36] - p[15] - p[27], dy = p[25] + p[37] - p[16] - p[28], dz = p[26] + p[38] - p[17] - p[29];
    const up = dy / (Math.hypot(dx, dy, dz) || 1);
    const gap = clamp(dist(p, 8, 12) / palm / 0.7, 0, 1);
    const thumbOut = clamp((dist(p, 4, 17) / palm - 0.75) / 0.55, 0, 1);
    return [...straight, up * two, gap * two, thumbOut * 0.7];
  }

  const EXAMPLES = Object.fromEntries(
    ['I', 'S', 'H', 'U', 'open', 'peace', 'point', 'thumbsUp', 'love'].map((n) => [n, measure(solve(FLAT[n], new Float32Array(63)))])
  );

  function classify(p) {
    const m = measure(p), scores = {};
    let sum = 0;
    for (const n in EXAMPLES) {
      let d = 0;
      for (let i = 0; i < m.length; i++) d += (m[i] - EXAMPLES[n][i]) ** 2;
      sum += scores[n] = Math.exp(-d / 0.09);
    }
    // A weak match to everything should not be forced into a letter.
    sum += 0.02;
    for (const n in scores) scores[n] /= sum;
    return scores;
  }

  /* ---------- camera mode ---------- */

  const MP = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
  const MODEL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

  const camera = {
    on: false,
    seen: false,             // is a hand in view right now?
    points: new Float32Array(63),   // same frame as solve(): palm lengths, y up, mirrored like a selfie
    centre: { x: 0.5, y: 0.5 },     // hand centre in the picture, 0..1
    tip: { x: 0.5, y: 0.5 },        // index fingertip in the picture, 0..1
    size: 0.3,
    pinch: 0,                // thumb to index gap, in palm lengths
    video: null,
    stream: null,
    tracker: null,
    onframe: null,
  };

  function readable(err) {
    const n = err && err.name;
    if (n === 'NotAllowedError' || n === 'SecurityError') return 'The browser did not allow the camera. Allow it in the address bar, then try again.';
    if (n === 'NotFoundError' || n === 'OverconstrainedError') return 'No camera was found on this device.';
    if (n === 'NotReadableError') return 'Another app is using the camera. Close it, then try again.';
    return 'The hand model could not load. Check your connection, then try again.';
  }

  async function startCamera(video, onframe) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('This browser cannot use the camera on this page.');
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } } });
      camera.stream = stream;
      video.srcObject = stream;
      await video.play();
      if (!camera.tracker) {
        const vision = await import(MP + '/vision_bundle.mjs');
        const files = await vision.FilesetResolver.forVisionTasks(MP + '/wasm');
        const make = (delegate) => vision.HandLandmarker.createFromOptions(files, {
          baseOptions: { modelAssetPath: MODEL, delegate }, runningMode: 'VIDEO', numHands: 1,
          minHandDetectionConfidence: 0.55, minTrackingConfidence: 0.55,
        });
        camera.tracker = await make('GPU').catch(() => make('CPU'));
      }
    } catch (err) {
      stopCamera();
      throw new Error(readable(err));
    }
    if (camera.stream !== stream) return;   // stopped while the model was loading
    camera.video = video;
    camera.on = true;
    camera.onframe = onframe;
    let last = -1;
    const loop = () => {
      if (!camera.on) return;
      if (video.readyState >= 2 && video.currentTime !== last) {
        last = video.currentTime;
        read(camera.tracker.detectForVideo(video, performance.now()), video.videoWidth / (video.videoHeight || 1));
      }
      requestAnimationFrame(loop);
    };
    loop();
  }

  function read(result, aspect) {
    const world = result.worldLandmarks && result.worldLandmarks[0];
    const image = result.landmarks && result.landmarks[0];
    camera.seen = !!(world && image);
    if (camera.seen) {
      const w0 = world[0], palm = Math.hypot(world[9].x - w0.x, world[9].y - w0.y, world[9].z - w0.z) || 1;
      for (let i = 0; i < 21; i++) {
        camera.points[i * 3] = -(world[i].x - w0.x) / palm;
        camera.points[i * 3 + 1] = -(world[i].y - w0.y) / palm;
        camera.points[i * 3 + 2] = -(world[i].z - w0.z) / palm;
      }
      camera.centre.x = 1 - (image[0].x + image[9].x) / 2;
      camera.centre.y = (image[0].y + image[9].y) / 2;
      camera.tip.x = 1 - image[8].x;
      camera.tip.y = image[8].y;
      camera.size = Math.hypot((image[9].x - image[0].x) * aspect, image[9].y - image[0].y);
      camera.pinch = dist(camera.points, 4, 8);
      camera.image = image;
      const side = (result.handedness || result.handednesses || [])[0];
      camera.label = side && side[0] ? side[0].categoryName : '';
    }
    if (camera.onframe) camera.onframe(camera);
  }

  function stopCamera() {
    camera.on = false;
    camera.seen = false;
    if (camera.stream) camera.stream.getTracks().forEach((t) => t.stop());
    camera.stream = null;
    if (camera.video) camera.video.srcObject = null;
  }

  window.Hand = { BONES, JOINTS, POSES, FLAT, solve, createRig, classify, measure, camera, startCamera, stopCamera };
})();
