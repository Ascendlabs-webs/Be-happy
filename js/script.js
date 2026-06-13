/* ============================================
   Birthday Cat Adventure — Three.js Game
   ============================================ */

// Three.js loaded via CDN as global (works with file:// protocol)
const THREE = window.THREE;

if (!THREE) {
  document.getElementById('loader-text').textContent =
    'Failed to load. Check your internet connection.';
  throw new Error('Three.js failed to load from CDN');
}

// ============================================================
// Constants
// ============================================================
const CAT_SPEED = 3.5;
const CAKE_POS = new THREE.Vector3(0, 0, -5);
const VICTORY_DIST = 1.5;
const GROUND_RADIUS = 9;

// ============================================================
// DOM References
// ============================================================
const loader = document.getElementById('loader');
const loaderText = document.getElementById('loader-text');
const cursorGlow = document.getElementById('cursor-glow');
const confettiCanvas = document.getElementById('confetti-canvas');
const confettiCtx = confettiCanvas.getContext('2d');
const musicToggle = document.getElementById('music-toggle');
const bgMusic = document.getElementById('bg-music');
const controlsHint = document.getElementById('controls-hint');
const goalIndicator = document.getElementById('goal-indicator');
const victoryPanel = document.getElementById('victory-panel');
const typingText = document.getElementById('typing-text');
const surpriseCard = document.getElementById('surprise-card');

function setLoaderMessage(msg) {
  if (loaderText) loaderText.textContent = msg;
}

// ============================================================
// State
// ============================================================
const state = {
  musicPlaying: false,
  victory: false,
  catPos: new THREE.Vector3(0, 0, 4),
  catVel: new THREE.Vector3(0, 0, 0),
  catTarget: null,
  isMoving: false,
  walkPhase: 0,
  time: 0,
  mouseX: window.innerWidth / 2,
  mouseY: window.innerHeight / 2,
  keys: { w: false, a: false, s: false, d: false },
};

// ============================================================
// Sound System
// ============================================================
let audioCtx = null;

function getAudioCtx() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  return audioCtx;
}

function playClickSound() {
  try {
    const ctx = getAudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = 'sine';
    osc.frequency.setValueAtTime(800, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1200, ctx.currentTime + 0.08);
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.15);
  } catch (e) { /* silent */ }
}

function playMeowSound() {
  try {
    const ctx = getAudioCtx();
    [1, 2.7, 5.2].forEach((mult, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = 'sine';
      const start = ctx.currentTime;
      osc.frequency.setValueAtTime(520 * mult, start);
      osc.frequency.exponentialRampToValueAtTime(380 * mult, start + 0.18);
      osc.frequency.exponentialRampToValueAtTime(460 * mult, start + 0.35);
      osc.frequency.exponentialRampToValueAtTime(340 * mult, start + 0.5);
      gain.gain.setValueAtTime(i === 0 ? 0.15 : 0.045, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.55);
      osc.start(start);
      osc.stop(start + 0.55);
    });
  } catch (e) { /* silent */ }
}

function playBirthdaySong() {
  try {
    const ctx = getAudioCtx();
    const t = ctx.currentTime;
    // Note helper: freq, startOffset, duration
    const melody = [
      // Phrase 1: "Hap-py birth-day to you"
      [261.63, 0, 0.28], [261.63, 0.28, 0.28], [293.66, 0.56, 0.28],
      [261.63, 0.84, 0.28], [349.23, 1.12, 0.28], [329.63, 1.4, 0.56],
      // Phrase 2: "Hap-py birth-day to you"
      [261.63, 2.24, 0.28], [261.63, 2.52, 0.28], [293.66, 2.8, 0.28],
      [261.63, 3.08, 0.28], [392.0, 3.36, 0.28], [349.23, 3.64, 0.56],
      // Phrase 3: "Hap-py birth-day dear ca-a-at"
      [261.63, 4.48, 0.28], [261.63, 4.76, 0.28], [523.25, 5.04, 0.28],
      [440.0, 5.32, 0.28], [349.23, 5.6, 0.28], [329.63, 5.88, 0.28],
      [293.66, 6.16, 0.56],
      // Phrase 4: "Hap-py birth-day to you!"
      [466.16, 7.0, 0.28], [466.16, 7.28, 0.28], [440.0, 7.56, 0.28],
      [349.23, 7.84, 0.28], [392.0, 8.12, 0.28], [349.23, 8.4, 1.12],
    ];
    // Melody (warm tone)
    melody.forEach(([freq, off, dur]) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = 'triangle';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.1, t + off);
      gain.gain.linearRampToValueAtTime(0.1, t + off + dur * 0.8);
      gain.gain.exponentialRampToValueAtTime(0.001, t + off + dur);
      osc.start(t + off);
      osc.stop(t + off + dur + 0.01);
    });
    // Harmony (fifth above, quieter)
    melody.forEach(([freq, off, dur]) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = 'sine';
      osc.frequency.value = freq * 1.5;
      gain.gain.setValueAtTime(0.045, t + off);
      gain.gain.exponentialRampToValueAtTime(0.001, t + off + dur);
      osc.start(t + off);
      osc.stop(t + off + dur + 0.01);
    });
    // Bass (octave below, on strong beats)
    const bassNotes = [
      [261.63, 0, 0.84], [349.23, 1.12, 0.84],
      [261.63, 2.24, 0.84], [349.23, 3.36, 0.84],
      [261.63, 4.48, 0.84], [349.23, 5.6, 0.56],
      [466.16, 7.0, 0.84], [349.23, 8.12, 0.84],
    ];
    bassNotes.forEach(([freq, off, dur]) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = 'sine';
      osc.frequency.value = freq / 2;
      gain.gain.setValueAtTime(0.08, t + off);
      gain.gain.linearRampToValueAtTime(0.06, t + off + dur * 0.7);
      gain.gain.exponentialRampToValueAtTime(0.001, t + off + dur);
      osc.start(t + off);
      osc.stop(t + off + dur + 0.01);
    });
  } catch (e) { /* silent */ }
}

// ============================================================
// Three.js — Scene Setup
// ============================================================
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xfce4ec);
scene.fog = new THREE.Fog(0xfce4ec, 14, 26);

const isMobile = /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || window.innerWidth < 768;
const PIXEL_RATIO = Math.min(window.devicePixelRatio, isMobile ? 1.5 : 2);

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 50);
camera.position.set(7, 9, 8);
camera.lookAt(0, 0, -0.5);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(PIXEL_RATIO);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.width = isMobile ? 512 : 1024;
renderer.shadowMap.height = isMobile ? 512 : 1024;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.2;
document.body.prepend(renderer.domElement);

setLoaderMessage('Setting up the party...');

// ============================================================
// Lighting
// ============================================================
const ambientLight = new THREE.AmbientLight(0xffe0f0, 0.45);
scene.add(ambientLight);

const mainLight = new THREE.DirectionalLight(0xfff0e6, 1.3);
mainLight.position.set(6, 14, 8);
mainLight.castShadow = true;
mainLight.shadow.mapSize.width = 1024;
mainLight.shadow.mapSize.height = 1024;
mainLight.shadow.camera.near = 0.5;
mainLight.shadow.camera.far = 30;
mainLight.shadow.camera.left = -12;
mainLight.shadow.camera.right = 12;
mainLight.shadow.camera.top = 12;
mainLight.shadow.camera.bottom = -12;
mainLight.shadow.bias = -0.0005;
scene.add(mainLight);

const fillLight = new THREE.DirectionalLight(0xd0e8ff, 0.35);
fillLight.position.set(-5, 6, -5);
scene.add(fillLight);

const rimLight = new THREE.DirectionalLight(0xffd0e8, 0.25);
rimLight.position.set(-4, 8, 10);
scene.add(rimLight);

// ============================================================
// Ground
// ============================================================
function createGroundTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(256, 256, 0, 256, 256, 256);
  grad.addColorStop(0, '#fff5ee');
  grad.addColorStop(0.25, '#fce4ec');
  grad.addColorStop(0.55, '#f3e5f5');
  grad.addColorStop(0.8, '#e8eaf6');
  grad.addColorStop(1, '#e3f2fd');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 80; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = Math.random() * 2.5 + 1;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255, 255, 255, ${Math.random() * 0.25})`;
    ctx.fill();
  }
  return new THREE.CanvasTexture(canvas);
}

const groundGeo = new THREE.CircleGeometry(GROUND_RADIUS, 64);
const groundMat = new THREE.MeshStandardMaterial({
  map: createGroundTexture(),
  roughness: 0.85,
  metalness: 0,
});
const ground = new THREE.Mesh(groundGeo, groundMat);
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.05;
ground.receiveShadow = true;
scene.add(ground);

setLoaderMessage('Planting flowers...');

// ============================================================
// Environment: Trees
// ============================================================
const treeColors = [0xFFB6C1, 0xDDA0DD, 0x87CEEB, 0xB19CD9, 0xFFD700];

function createTree(x, z, scale = 1) {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x8B5E3C });
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08 * scale, 0.12 * scale, 0.5 * scale, 6),
    trunkMat
  );
  trunk.position.y = 0.25 * scale;
  trunk.castShadow = true;
  g.add(trunk);

  const canopyMat = new THREE.MeshStandardMaterial({
    color: treeColors[Math.floor(Math.random() * treeColors.length)],
    roughness: 0.8,
  });
  const c1 = new THREE.Mesh(new THREE.SphereGeometry(0.4 * scale, 7, 7), canopyMat);
  c1.position.set(0, 0.65 * scale, 0);
  c1.castShadow = true;
  g.add(c1);
  const c2 = new THREE.Mesh(new THREE.SphereGeometry(0.28 * scale, 7, 7), canopyMat);
  c2.position.set(0.22 * scale, 0.45 * scale, 0.12 * scale);
  g.add(c2);
  const c3 = new THREE.Mesh(new THREE.SphereGeometry(0.28 * scale, 7, 7), canopyMat);
  c3.position.set(-0.18 * scale, 0.45 * scale, -0.18 * scale);
  g.add(c3);

  g.position.set(x, 0, z);
  return g;
}

const treePositions = [
  { x: -7, z: 4, s: 1.2 }, { x: 8, z: 3, s: 1.0 }, { x: -8, z: -1, s: 0.9 },
  { x: 7, z: -2, s: 1.1 }, { x: -6, z: -6, s: 1.3 }, { x: 6, z: -7, s: 0.8 },
  { x: -9, z: 7, s: 1.0 }, { x: 9, z: 6, s: 1.1 }, { x: -4, z: 8, s: 0.9 },
  { x: 5, z: 8, s: 1.2 }, { x: -8, z: -4, s: 1.0 }, { x: 8, z: -5, s: 0.9 },
];
treePositions.forEach(p => scene.add(createTree(p.x, p.z, p.s)));

// Trees near the cake to make it harder to spot
const cakeTrees = [
  { x: -2.2, z: -4.2, s: 1.4 },
  { x: 2.0, z: -4.5, s: 1.2 },
  { x: -1.5, z: -6.2, s: 1.0 },
  { x: 1.8, z: -6.0, s: 1.1 },
  { x: -0.5, z: -3.5, s: 0.9 },
];
cakeTrees.forEach(p => scene.add(createTree(p.x, p.z, p.s)));

// ============================================================
// Environment: Flowers
// ============================================================
const flowerColors = [0xFF69B4, 0x87CEEB, 0xFFD700, 0xDDA0DD, 0xFF6347, 0xFFF5EE];

function createFlower(x, z, color) {
  const g = new THREE.Group();
  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.015, 0.18, 4),
    new THREE.MeshStandardMaterial({ color: 0x66BB6A })
  );
  stem.position.y = 0.09;
  g.add(stem);
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.04, 6, 6),
    new THREE.MeshStandardMaterial({ color })
  );
  head.position.y = 0.2;
  g.add(head);
  g.position.set(x, 0, z);
  return g;
}

for (let i = 0; i < 35; i++) {
  const angle = Math.random() * Math.PI * 2;
  const radius = 2 + Math.random() * 6;
  const x = Math.cos(angle) * radius;
  const z = Math.sin(angle) * radius;
  const color = flowerColors[Math.floor(Math.random() * flowerColors.length)];
  scene.add(createFlower(x, z, color));
}

setLoaderMessage('Laying the path...');

// ============================================================
// Path: Paw Prints
// ============================================================
const pathPoints = [
  new THREE.Vector3(0, 0.01, 3.5),
  new THREE.Vector3(1.5, 0.01, 2.8),
  new THREE.Vector3(2.5, 0.01, 1.5),
  new THREE.Vector3(2.0, 0.01, 0),
  new THREE.Vector3(0.8, 0.01, -0.8),
  new THREE.Vector3(-0.5, 0.01, -1.2),
  new THREE.Vector3(-1.8, 0.01, -2.0),
  new THREE.Vector3(-2.5, 0.01, -3.2),
  new THREE.Vector3(-1.8, 0.01, -4.3),
  new THREE.Vector3(0, 0.01, -4.8),
];
const pathCurve = new THREE.CatmullRomCurve3(pathPoints);

function createPawPrint(x, z, angle) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: 0xFFB6C1,
    transparent: true,
    opacity: 0.25,
  });
  const pad = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 6), mat);
  pad.scale.set(1.3, 0.2, 0.9);
  g.add(pad);
  for (let i = -1; i <= 1; i++) {
    const toe = new THREE.Mesh(new THREE.SphereGeometry(0.035, 5, 5), mat);
    toe.scale.set(1.5, 0.2, 1.2);
    toe.position.set(i * 0.055, 0, -0.055);
    g.add(toe);
  }
  g.position.set(x, 0, z);
  g.rotation.y = angle;
  return g;
}

for (let i = 1; i <= 14; i++) {
  const t = i / 15;
  const pt = pathCurve.getPoint(t);
  const tangent = pathCurve.getTangent(t);
  const angle = Math.atan2(tangent.x, tangent.z);
  scene.add(createPawPrint(pt.x, pt.z, angle));
}

// Path sparkles — floating glow dots along the path
const pathSparkles = [];
const sparkleMat = new THREE.PointsMaterial({
  color: 0xFFD700,
  size: 0.06,
  transparent: true,
  opacity: 0.6,
  blending: THREE.AdditiveBlending,
});
const sparklePositions = [];
const sparkleCount = isMobile ? 25 : 60;
for (let i = 0; i < sparkleCount; i++) {
  const t = i / 60;
  const pt = pathCurve.getPoint(t);
  sparklePositions.push(pt.x + (Math.random() - 0.5) * 0.5, 0.08 + Math.random() * 0.3, pt.z + (Math.random() - 0.5) * 0.5);
}
const sparkleGeo = new THREE.BufferGeometry();
sparkleGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(sparklePositions), 3));
const sparklePoints = new THREE.Points(sparkleGeo, sparkleMat);
scene.add(sparklePoints);
pathSparkles.push(sparklePoints);

setLoaderMessage('Waking the cat...');

// ============================================================
// 2D Sprite Cat (canvas-drawn — actually looks like a cat)
// ============================================================

function drawCatOnCanvas(w, h, expr) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  const X = w / 2;
  const Y = h / 2;

  const blink = expr === 'blink';
  const happy = expr === 'happy';

  // ---- Tail (drawn behind) ----
  ctx.beginPath();
  ctx.moveTo(X + 33, Y + 62);
  ctx.quadraticCurveTo(X + 62, Y + 38, X + 60, Y + 12);
  ctx.strokeStyle = '#D4956A';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(X + 33, Y + 62);
  ctx.quadraticCurveTo(X + 62, Y + 38, X + 60, Y + 12);
  ctx.strokeStyle = '#E8B88A';
  ctx.lineWidth = 5;
  ctx.stroke();

  // ---- Back legs ----
  ctx.fillStyle = '#D4956A';
  [
    [-22, Y + 78, 11, 16],
    [22, Y + 78, 11, 16],
  ].forEach(([lx, ly, rx, ry]) => {
    ctx.beginPath();
    ctx.ellipse(X + lx, ly, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  });

  // ---- Body ----
  ctx.fillStyle = '#D4956A';
  ctx.beginPath();
  ctx.ellipse(X, Y + 42, 44, 52, 0, 0, Math.PI * 2);
  ctx.fill();

  // ---- Belly patch ----
  ctx.fillStyle = '#FFDDC0';
  ctx.beginPath();
  ctx.ellipse(X, Y + 48, 24, 35, 0, 0, Math.PI * 2);
  ctx.fill();

  // ---- Front legs ----
  ctx.fillStyle = '#D4956A';
  [
    [-26, Y + 80, 10, 16],
    [26, Y + 80, 10, 16],
  ].forEach(([lx, ly, rx, ry]) => {
    ctx.beginPath();
    ctx.ellipse(X + lx, ly, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  });

  // ---- Paws ----
  ctx.fillStyle = '#FFDDC0';
  [
    [-26, Y + 92, 7, 4],
    [26, Y + 92, 7, 4],
    [-22, Y + 90, 7, 4],
    [22, Y + 90, 7, 4],
  ].forEach(([lx, ly, rx, ry]) => {
    ctx.beginPath();
    ctx.ellipse(X + lx, ly, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  });

  // ---- Ears (behind head) ----
  ctx.fillStyle = '#D4956A';
  ctx.beginPath();
  ctx.moveTo(X - 32, Y + 4);
  ctx.lineTo(X - 46, Y - 38);
  ctx.lineTo(X - 10, Y - 8);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(X + 32, Y + 4);
  ctx.lineTo(X + 46, Y - 38);
  ctx.lineTo(X + 10, Y - 8);
  ctx.closePath();
  ctx.fill();

  // ---- Inner ears (pink) ----
  ctx.fillStyle = '#FF8CA0';
  ctx.beginPath();
  ctx.moveTo(X - 29, Y - 2);
  ctx.lineTo(X - 40, Y - 33);
  ctx.lineTo(X - 14, Y - 10);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(X + 29, Y - 2);
  ctx.lineTo(X + 40, Y - 33);
  ctx.lineTo(X + 14, Y - 10);
  ctx.closePath();
  ctx.fill();

  // ---- Head ----
  ctx.fillStyle = '#D4956A';
  ctx.beginPath();
  ctx.arc(X, Y - 4, 48, 0, Math.PI * 2);
  ctx.fill();

  // ---- Muzzle (lighter area) ----
  ctx.fillStyle = '#FFDDC0';
  ctx.beginPath();
  ctx.ellipse(X, Y + 8, 14, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  // ---- Eyes ----
  if (blink) {
    // Closed eyes (lines)
    ctx.strokeStyle = '#222';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(X - 16, Y - 8);
    ctx.lineTo(X - 6, Y - 8);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(X + 6, Y - 8);
    ctx.lineTo(X + 16, Y - 8);
    ctx.stroke();
  } else if (happy) {
    // Happy eyes (crescent arcs)
    ctx.strokeStyle = '#222';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(X - 11, Y - 12, 8, Math.PI * 1.2, Math.PI * 1.8);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(X + 11, Y - 12, 8, Math.PI * 1.2, Math.PI * 1.8);
    ctx.stroke();
  } else {
    // Normal big round eyes
    ctx.fillStyle = '#222';
    ctx.beginPath();
    ctx.arc(X - 13, Y - 6, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(X + 13, Y - 6, 10, 0, Math.PI * 2);
    ctx.fill();
    // Eye highlights
    ctx.fillStyle = '#FFF';
    ctx.beginPath();
    ctx.arc(X - 10, Y - 10, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(X + 16, Y - 10, 3.5, 0, Math.PI * 2);
    ctx.fill();
    // Secondary highlight
    ctx.beginPath();
    ctx.arc(X - 16, Y - 3, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(X + 10, Y - 3, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // ---- Nose ----
  ctx.fillStyle = '#FF6B7A';
  ctx.beginPath();
  ctx.ellipse(X, Y + 10, 3.5, 2.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // ---- Mouth ----
  ctx.strokeStyle = '#885555';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  if (happy) {
    // Big happy smile
    ctx.beginPath();
    ctx.arc(X, Y + 12, 7, 0.1, Math.PI - 0.1);
    ctx.stroke();
  } else {
    // Cute w-shaped mouth
    ctx.beginPath();
    ctx.moveTo(X - 5, Y + 14);
    ctx.quadraticCurveTo(X - 3, Y + 17, X, Y + 14);
    ctx.quadraticCurveTo(X + 3, Y + 17, X + 5, Y + 14);
    ctx.stroke();
  }

  // ---- Whiskers ----
  ctx.strokeStyle = '#CCC';
  ctx.lineWidth = 1.5;
  ctx.lineCap = 'round';
  for (let side = -1; side <= 1; side += 2) {
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(X + side * 14, Y + 6 + i * 5);
      ctx.lineTo(X + side * 38, Y + (i === 0 ? 4 : 10 + i * 1.5));
      ctx.stroke();
    }
  }

  // ---- Blush cheeks ----
  ctx.fillStyle = 'rgba(255, 150, 160, 0.35)';
  ctx.beginPath();
  ctx.ellipse(X - 24, Y + 4, 8, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(X + 24, Y + 4, 8, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // ---- Party hat ----
  ctx.fillStyle = '#FF69B4';
  ctx.beginPath();
  ctx.moveTo(X - 15, Y - 42);
  ctx.lineTo(X, Y - 70);
  ctx.lineTo(X + 15, Y - 42);
  ctx.closePath();
  ctx.fill();
  // Hat stripes
  ctx.strokeStyle = '#87CEEB';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(X - 11, Y - 49);
  ctx.lineTo(X + 11, Y - 49);
  ctx.stroke();
  ctx.strokeStyle = '#FFD700';
  ctx.beginPath();
  ctx.moveTo(X - 13, Y - 56);
  ctx.lineTo(X + 13, Y - 56);
  ctx.stroke();
  // Hat pom-pom
  ctx.fillStyle = '#FFD700';
  ctx.beginPath();
  ctx.arc(X, Y - 73, 5.5, 0, Math.PI * 2);
  ctx.fill();

  return c;
}

function createCatTextures() {
  const w = 180, h = 220;
  const normal = new THREE.CanvasTexture(drawCatOnCanvas(w, h, 'normal'));
  const blink = new THREE.CanvasTexture(drawCatOnCanvas(w, h, 'blink'));
  const happy = new THREE.CanvasTexture(drawCatOnCanvas(w, h, 'happy'));
  normal.needsUpdate = true;
  blink.needsUpdate = true;
  happy.needsUpdate = true;
  return { normal, blink, happy };
}

const catTex = createCatTextures();
const catMat = new THREE.SpriteMaterial({
  map: catTex.normal,
  transparent: true,
  depthWrite: false,
  sizeAttenuation: true,
});
const catSprite = new THREE.Sprite(catMat);
catSprite.scale.set(2.8, 3.4, 1);
catSprite.position.set(state.catPos.x, 1.7, state.catPos.z);
scene.add(catSprite);

catSprite.userData = { textures: catTex, expr: 'normal' };

// Cat shadow on ground
const shadowMat = new THREE.MeshBasicMaterial({
  color: 0x000000,
  transparent: true,
  opacity: 0.15,
});
const catShadow = new THREE.Mesh(new THREE.CircleGeometry(0.5, 16), shadowMat);
catShadow.rotation.x = -Math.PI / 2;
catShadow.position.set(state.catPos.x, 0.005, state.catPos.z);
scene.add(catShadow);

// Camera follow state
const camOffset = new THREE.Vector3(7, 10, 8);
const camTarget = new THREE.Vector3();

setLoaderMessage('Baking the cake...');

// ============================================================
// 3D Birthday Cake
// ============================================================
function createCake() {
  const g = new THREE.Group();

  const plateMat = new THREE.MeshStandardMaterial({ color: 0xF5E6CC, roughness: 0.4 });
  const bottomMat = new THREE.MeshStandardMaterial({ color: 0xDDA0DD, roughness: 0.5 });
  const topMat = new THREE.MeshStandardMaterial({ color: 0xFFB6C1, roughness: 0.5 });
  const frostMat = new THREE.MeshStandardMaterial({ color: 0xFFFFFF, roughness: 0.3 });
  const candleMat = new THREE.MeshStandardMaterial({ color: 0xFFFFFF });
  const flameMat = new THREE.MeshStandardMaterial({ color: 0xFFD700, emissive: 0xFFD700, emissiveIntensity: 0.3 });

  // Plate
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 0.05, 20), plateMat);
  plate.position.y = 0.025;
  g.add(plate);

  // Bottom tier
  const bottom = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.8, 0.45, 18), bottomMat);
  bottom.position.y = 0.275;
  bottom.castShadow = true;
  g.add(bottom);

  // Frosting ring 1
  const f1 = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.035, 6, 24), frostMat);
  f1.position.y = 0.5;
  f1.rotation.x = Math.PI / 2;
  g.add(f1);

  // Top tier
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.55, 0.35, 18), topMat);
  top.position.y = 0.68;
  top.castShadow = true;
  g.add(top);

  // Frosting ring 2
  const f2 = new THREE.Mesh(new THREE.TorusGeometry(0.53, 0.03, 6, 24), frostMat);
  f2.position.y = 0.855;
  f2.rotation.x = Math.PI / 2;
  g.add(f2);

  // Candles
  const candlePos = [-0.18, 0, 0.18];
  candlePos.forEach(x => {
    const candle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.03, 0.14, 7),
      candleMat
    );
    candle.position.set(x, 0.86, 0);
    g.add(candle);
    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 6), flameMat);
    flame.position.set(x, 0.96, 0);
    g.add(flame);
  });

  g.position.set(CAKE_POS.x, 0, CAKE_POS.z);
  return g;
}

const cakeGroup = createCake();
scene.add(cakeGroup);

// ============================================================
// Birthday Balloons (near the cake)
// ============================================================
const balloons = [];
const balloonColors = [0xFF69B4, 0x87CEEB, 0xDDA0DD, 0xFFD700, 0x90EE90, 0xFF6347];

function createBalloon(x, z, color) {
  const g = new THREE.Group();
  // Balloon body
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.25, metalness: 0.05, emissive: color, emissiveIntensity: 0.05 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 14), mat);
  body.scale.set(1, 1.35, 0.85);
  body.position.y = 1.3;
  body.castShadow = true;
  g.add(body);
  // Balloon tie
  const tieMat = new THREE.MeshStandardMaterial({ color: 0xDDDDF0 });
  const tie = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.07, 4), tieMat);
  tie.position.y = 1.0;
  g.add(tie);
  // String
  const stringMat = new THREE.MeshBasicMaterial({ color: 0xCCCCCC });
  const string = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 1.05, 4), stringMat);
  string.position.y = 0.47;
  g.add(string);
  g.position.set(x, 0, z);
  g.userData = { phase: Math.random() * Math.PI * 2, baseY: 1.3, body, string };
  return g;
}

const balloonPositions = [
  { x: -1.5, z: -4.5 }, { x: 2.0, z: -4.8 }, { x: -2.2, z: -5.6 },
  { x: 1.8, z: -6.2 }, { x: -0.2, z: -6.5 },
];
balloonPositions.forEach((p, i) => {
  const b = createBalloon(p.x, p.z, balloonColors[i % balloonColors.length]);
  scene.add(b);
  balloons.push(b);
});

// ============================================================
// Star Particles (3D Background)
// ============================================================
const starCount = isMobile ? 100 : 250;
const starPos = new Float32Array(starCount * 3);
for (let i = 0; i < starCount * 3; i += 3) {
  starPos[i] = (Math.random() - 0.5) * 50;
  starPos[i + 1] = Math.random() * 12 + 4;
  starPos[i + 2] = (Math.random() - 0.5) * 50 - 8;
}
const starGeo = new THREE.BufferGeometry();
starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
const starMat = new THREE.PointsMaterial({
  color: 0xFFFFFF,
  size: 0.06,
  transparent: true,
  opacity: 0.7,
  blending: THREE.AdditiveBlending,
});
const starField = new THREE.Points(starGeo, starMat);
scene.add(starField);

// ============================================================
// Floating Hearts (3D Particles)
// ============================================================
const hearts = [];
const heartMat = new THREE.MeshStandardMaterial({
  color: 0xFFB6C1,
  transparent: true,
  opacity: 0.5,
});

function spawnHeartParticle() {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.04, 5, 5), heartMat);
  mesh.position.set(
    (Math.random() - 0.5) * 14,
    Math.random() * 3,
    (Math.random() - 0.5) * 14 - 1
  );
  mesh.userData = {
    vy: 0.15 + Math.random() * 0.25,
    vx: (Math.random() - 0.5) * 0.08,
    vz: (Math.random() - 0.5) * 0.08,
    phase: Math.random() * Math.PI * 2,
  };
  scene.add(mesh);
  hearts.push(mesh);
}

for (let i = 0; i < (isMobile ? 12 : 30); i++) spawnHeartParticle();

// ============================================================
// Controls: Keyboard
// ============================================================
document.addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();
  if (key in state.keys) {
    state.keys[key] = true;
    state.catTarget = null; // cancel click-to-move on keyboard input
    e.preventDefault();
  }
});

document.addEventListener('keyup', (e) => {
  const key = e.key.toLowerCase();
  if (key in state.keys) {
    state.keys[key] = false;
    e.preventDefault();
  }
});

// Mobile D-Pad controls
const dpadMap = { up: 'w', down: 's', left: 'a', right: 'd' };
['up', 'down', 'left', 'right'].forEach(dir => {
  const btn = document.getElementById('dpad-' + dir);
  if (!btn) return;
  const key = dpadMap[dir];
  btn.addEventListener('touchstart', (e) => {
    e.preventDefault();
    state.keys[key] = true;
    state.catTarget = null;
  }, { passive: false });
  btn.addEventListener('touchend', (e) => {
    e.preventDefault();
    state.keys[key] = false;
  }, { passive: false });
  btn.addEventListener('touchcancel', (e) => {
    state.keys[key] = false;
  });
  // Also support mouse for testing on desktop
  btn.addEventListener('mousedown', () => { state.keys[key] = true; state.catTarget = null; });
  btn.addEventListener('mouseup', () => { state.keys[key] = false; });
});

// ============================================================
// Controls: Click-to-Move
// ============================================================
const raycaster = new THREE.Raycaster();
const clickMouse = new THREE.Vector2();
const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const clickPoint = new THREE.Vector3();

renderer.domElement.addEventListener('click', onPointerDown);
renderer.domElement.addEventListener('touchstart', (e) => {
  e.preventDefault();
  const touch = e.changedTouches[0];
  onPointerDown({ clientX: touch.clientX, clientY: touch.clientY });
}, { passive: false });

function onPointerDown(e) {
  if (state.victory) return;
  clickMouse.x = (e.clientX / window.innerWidth) * 2 - 1;
  clickMouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(clickMouse, camera);
  if (raycaster.ray.intersectPlane(groundPlane, clickPoint)) {
    const dist = Math.sqrt(clickPoint.x * clickPoint.x + clickPoint.z * clickPoint.z);
    if (dist < GROUND_RADIUS - 0.3) {
      state.catTarget = new THREE.Vector3(clickPoint.x, 0, clickPoint.z);
      // Clear keyboard state
      state.keys.w = false;
      state.keys.a = false;
      state.keys.s = false;
      state.keys.d = false;
    }
  }
  playClickSound();
}

// ============================================================
// 2D Confetti Overlay
// ============================================================
const confettiParticles = [];
const CONFETTI_COLORS = [
  '#FFB6C1', '#DDA0DD', '#87CEEB', '#FF69B4',
  '#FFD700', '#B19CD9', '#FFA07A', '#98FB98',
  '#FFF5EE', '#F0E68C',
];

function resizeConfettiCanvas() {
  confettiCanvas.width = window.innerWidth;
  confettiCanvas.height = window.innerHeight;
}
resizeConfettiCanvas();

function spawnConfetti(count = 80) {
  for (let i = 0; i < count; i++) {
    const shapeRand = Math.random();
    const shape = shapeRand < 0.33 ? 'rect' : shapeRand < 0.66 ? 'circle' : 'star';
    confettiParticles.push({
      x: Math.random() * confettiCanvas.width,
      y: -20 - Math.random() * 200,
      w: Math.random() * 10 + 5,
      h: Math.random() * 6 + 4,
      color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
      rotation: Math.random() * 360,
      rotSpeed: (Math.random() - 0.5) * 12,
      vx: (Math.random() - 0.5) * 3.5,
      vy: Math.random() * 3 + 1.5,
      gravity: 0.04 + Math.random() * 0.03,
      drag: 0.99,
      alpha: 1,
      fadeSpeed: 0.002 + Math.random() * 0.003,
      shape,
    });
  }
}

function drawConfetti() {
  confettiCtx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
  for (let i = confettiParticles.length - 1; i >= 0; i--) {
    const p = confettiParticles[i];
    p.vy += p.gravity;
    p.vx *= p.drag;
    p.x += p.vx;
    p.y += p.vy;
    p.rotation += p.rotSpeed;
    p.alpha -= p.fadeSpeed;
    if (p.alpha <= 0 || p.y > confettiCanvas.height + 50) {
      confettiParticles.splice(i, 1);
      continue;
    }
    confettiCtx.save();
    confettiCtx.translate(p.x, p.y);
    confettiCtx.rotate((p.rotation * Math.PI) / 180);
    confettiCtx.globalAlpha = p.alpha;
    confettiCtx.fillStyle = p.color;
    if (p.shape === 'star') {
      confettiCtx.beginPath();
      const s = p.w / 2;
      for (let j = 0; j < 5; j++) {
        const a = (j * 4 * Math.PI) / 5 - Math.PI / 2;
        confettiCtx[j === 0 ? 'moveTo' : 'lineTo'](Math.cos(a) * s, Math.sin(a) * s);
      }
      confettiCtx.closePath();
      confettiCtx.fill();
    } else if (p.shape === 'circle') {
      confettiCtx.beginPath();
      confettiCtx.arc(0, 0, p.w / 2, 0, Math.PI * 2);
      confettiCtx.fill();
    } else {
      confettiCtx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
    }
    confettiCtx.restore();
  }
  requestAnimationFrame(drawConfetti);
}
drawConfetti();

// ============================================================
// Music Toggle
// ============================================================
function toggleMusic() {
  playClickSound();
  // Resume AudioContext on iOS
  const ctx = getAudioCtx();
  if (ctx.state === 'suspended') ctx.resume();

  if (state.musicPlaying) {
    bgMusic.pause();
    musicToggle.querySelector('.music-icon').style.display = '';
    musicToggle.querySelector('.music-off-icon').style.display = 'none';
  } else {
    bgMusic.volume = 0.3;
    bgMusic.play().catch(() => {});
    musicToggle.querySelector('.music-icon').style.display = 'none';
    musicToggle.querySelector('.music-off-icon').style.display = '';
  }
  state.musicPlaying = !state.musicPlaying;
}
musicToggle.addEventListener('click', toggleMusic);
musicToggle.addEventListener('touchend', (e) => {
  e.preventDefault();
  toggleMusic();
});

// ============================================================
// Custom Cursor
// ============================================================
document.addEventListener('mousemove', (e) => {
  state.mouseX = e.clientX;
  state.mouseY = e.clientY;
  cursorGlow.classList.add('active');
  cursorGlow.style.left = e.clientX + 'px';
  cursorGlow.style.top = e.clientY + 'px';
});

document.addEventListener('mouseleave', () => {
  cursorGlow.classList.remove('active');
});

// ============================================================
// Victory Sequence
// ============================================================
let victoryActive = false;

function triggerVictory() {
  if (victoryActive) return;
  victoryActive = true;
  state.victory = true;
  state.catTarget = null;

  playBirthdaySong();
  playMeowSound();

  // Confetti bursts
  spawnConfetti(150);
  setTimeout(() => spawnConfetti(100), 500);
  setTimeout(() => spawnConfetti(80), 1000);
  setTimeout(() => spawnConfetti(120), 2000);
  setTimeout(() => spawnConfetti(80), 3000);

  // Show victory panel with typing
  victoryPanel.classList.add('visible');
  startTyping();

  // Hide hints
  controlsHint.classList.add('hidden');
  // Show birthday card after delay
  setTimeout(() => {
    surpriseCard.classList.add('visible');
  }, 2500);

  // Switch to happy cat expression
  catMat.map = catTex.happy;
  catMat.needsUpdate = true;

  // Spawn hearts in 3D
  for (let i = 0; i < 20; i++) spawnHeartParticle();
}

// Typing animation for victory text
const birthdayMessage = 'Happy Birthday \u{1F389}';
let charIndex = 0;

function startTyping() {
  charIndex = 0;
  typingText.textContent = '';
  typeChar();
}

function typeChar() {
  if (charIndex < birthdayMessage.length) {
    typingText.textContent += birthdayMessage[charIndex];
    charIndex++;
    setTimeout(typeChar, 100 + Math.random() * 60);
  }
}

// ============================================================
// Game Loop
// ============================================================
const clock = new THREE.Clock();
let blinkTimer = 2 + Math.random() * 3;

function animate() {
  const delta = Math.min(clock.getDelta(), 0.05);
  state.time += delta;

  if (!state.victory) {
    updateCatMovement(delta);
    checkVictory();
  } else {
    victoryDance(delta);
  }

  updateCatAnimation(delta);
  updateCamera(delta);
  updateHearts(delta);
  updateCakeAnimation(delta);
  updateBalloons(delta);
  updateStarField(delta);
  updatePathSparkles(delta);

  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}

// --- Cat Movement ---
function updateCatMovement(delta) {
  const moveDir = new THREE.Vector3(0, 0, 0);

  let usingKeyboard = false;
  if (state.keys.w) { moveDir.z -= 1; usingKeyboard = true; }
  if (state.keys.s) { moveDir.z += 1; usingKeyboard = true; }
  if (state.keys.a) { moveDir.x -= 1; usingKeyboard = true; }
  if (state.keys.d) { moveDir.x += 1; usingKeyboard = true; }

  if (!usingKeyboard && state.catTarget) {
    const toTarget = new THREE.Vector3().copy(state.catTarget).sub(state.catPos);
    if (toTarget.length() > 0.3) {
      toTarget.y = 0;
      toTarget.normalize();
      moveDir.copy(toTarget);
    } else {
      state.catTarget = null;
    }
  }

  const targetVel = new THREE.Vector3();
  if (moveDir.length() > 0) {
    moveDir.normalize();
    targetVel.copy(moveDir).multiplyScalar(CAT_SPEED);
    state.isMoving = true;
  } else {
    targetVel.set(0, 0, 0);
    state.isMoving = false;
  }

  state.catVel.lerp(targetVel, 8 * delta);

  const movement = state.catVel.clone().multiplyScalar(delta);
  state.catPos.add(movement);

  // Clamp within ground
  const distFromCenter = Math.sqrt(
    state.catPos.x * state.catPos.x + state.catPos.z * state.catPos.z
  );
  if (distFromCenter > GROUND_RADIUS - 0.3) {
    state.catPos.multiplyScalar((GROUND_RADIUS - 0.3) / distFromCenter);
  }

  // Clamp position.y to 0
  state.catPos.y = 0;

  const bob = state.victory ? 0 : (state.isMoving ? Math.sin(state.walkPhase * 9) * 0.12 : Math.sin(state.time * 1.5) * 0.03);
  catSprite.position.set(state.catPos.x, 1.7 + bob, state.catPos.z);
  catShadow.position.set(state.catPos.x, 0.005, state.catPos.z);
}

// --- Camera Follow ---
function updateCamera(delta) {
  camTarget.copy(state.catPos).add(camOffset);
  camera.position.lerp(camTarget, 2.5 * delta);
  camera.lookAt(state.catPos);
}

// --- Cat Animation ---
function updateCatAnimation(delta) {
  if (state.victory) return;

  if (state.isMoving) {
    state.walkPhase += delta * 9;
  }

  // Blink texture switching
  blinkTimer -= delta;
  if (blinkTimer <= 0) {
    catMat.map = catTex.blink;
    catMat.needsUpdate = true;
    setTimeout(() => {
      if (state.victory) return;
      catMat.map = catTex.normal;
      catMat.needsUpdate = true;
    }, 120);
    blinkTimer = 2 + Math.random() * 4;
  }
}

// --- Victory Dance ---
function victoryDance(delta) {
  state.walkPhase += delta * 12;
  // Bounce
  const jump = Math.abs(Math.sin(state.walkPhase)) * 0.3;
  catSprite.position.y = 1.7 + jump;
  // Scale pulse
  const pulse = 1 + Math.sin(state.walkPhase * 2) * 0.08;
  catSprite.scale.set(2.8 * pulse, 3.4 * pulse, 1);
}

// --- Victory Check ---
function checkVictory() {
  const dist = state.catPos.distanceTo(CAKE_POS);
  if (dist < VICTORY_DIST) {
    triggerVictory();
  }
}

// --- Heart Particles Update ---
function updateHearts(delta) {
  for (let i = hearts.length - 1; i >= 0; i--) {
    const h = hearts[i];
    h.position.y += h.userData.vy * delta;
    h.position.x += h.userData.vx * delta;
    h.position.z += h.userData.vz * delta;
    if (h.position.y > 6) {
      h.position.y = 0;
      h.position.x = (Math.random() - 0.5) * 14;
      h.position.z = (Math.random() - 0.5) * 14 - 1;
    }
  }
}

// --- Cake Animation ---
function updateCakeAnimation(delta) {
  cakeGroup.rotation.y += delta * 0.08;
}

// --- Balloon Animation ---
function updateBalloons(delta) {
  balloons.forEach(b => {
    const d = b.userData;
    d.phase += delta * 1.5;
    const float = Math.sin(d.phase) * 0.08;
    // Bob the balloon body
    b.position.y = float;
    // Gentle sway
    b.rotation.z = Math.sin(d.phase * 0.7) * 0.03;
    b.rotation.x = Math.sin(d.phase * 0.5 + 1) * 0.02;
  });
}

// --- Star Field Animation ---
function updateStarField(delta) {
  starField.rotation.y += delta * 0.008;
}

// --- Path Sparkles Animation ---
function updatePathSparkles(delta) {
  const pos = sparklePoints.geometry.attributes.position.array;
  for (let i = 0; i < pos.length; i += 3) {
    pos[i + 1] += Math.sin(state.time * 2 + i) * delta * 0.15;
  }
  sparklePoints.geometry.attributes.position.needsUpdate = true;
  sparkleMat.opacity = 0.4 + Math.sin(state.time * 0.8) * 0.2;
}

// ============================================================
// Window Resize
// ============================================================
function onResize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  resizeConfettiCanvas();
}
window.addEventListener('resize', onResize);

// ============================================================
// Start the game (runs after Three.js + all setup is complete)
// ============================================================
function hideLoaderAndStart() {
  setLoaderMessage('Ready! \u{1F389}');
  // Wait one frame so the message renders before hiding
  requestAnimationFrame(() => {
    loader.classList.add('hidden');
    // Spawn initial confetti after loader fades
    setTimeout(() => spawnConfetti(60), 400);
    // Hide controls hint after a few seconds
    setTimeout(() => controlsHint.classList.add('hidden'), 5000);
  });
}

hideLoaderAndStart();
animate();

// Fallback: if somehow still stuck loading after 15s, show a helpful message
setTimeout(() => {
  if (!loader.classList.contains('hidden')) {
    setLoaderMessage('Still loading? Try opening with a local server, or check your connection.');
  }
}, 15000);
