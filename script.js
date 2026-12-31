// ============ غيّر من هنا ============
const NAME = "";   // اسم ماما (اختياري)
const MESSAGES = [
  "The first sound I ever heard was your heartbeat",
  "I will never forget the sleepless nights you gave me",
  "Your prayers light my way",
  "May God keep you by my side, always 🤲"
];
const WORDS = ["3", "2", "1", "I", "LOVE", "YOU", "MOM"];
// =====================================

const canvas = document.getElementById("c");
const ctx = canvas.getContext("2d");
const TAU = Math.PI * 2;
const COLORS = ["#ff4d7d", "#ff758f", "#ff8fa3", "#ffb3c1", "#ffd6e0", "#ffc96b"];

const isSmall = Math.min(innerWidth, innerHeight) < 600;
const COUNT = isSmall ? 1800 : 3200;

let W, H, S;
let particles = [], stars = [], rockets = [], sparks = [], petals = [];
let wordPoints = [];
let startTime = null;
let mouseX = 0, lastStep = -1, nextRocket = 0;

const rand = (a, b) => a + Math.random() * (b - a);
const pick = arr => arr[Math.floor(Math.random() * arr.length)];

// صورة نقطة منورة لكل لون (بنرسمها مرة واحدة عشان السرعة)
const glows = {};
function glow(color) {
  if (glows[color]) return glows[color];
  const g = document.createElement("canvas");
  g.width = g.height = 32;
  const x = g.getContext("2d");
  const grad = x.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, "#fff");
  grad.addColorStop(0.2, color);
  grad.addColorStop(1, "transparent");
  x.fillStyle = grad;
  x.fillRect(0, 0, 32, 32);
  return (glows[color] = g);
}

function dot(x, y, size, color, alpha = 1) {
  ctx.globalAlpha = alpha;
  ctx.drawImage(glow(color), x - size / 2, y - size / 2, size, size);
}

// ---------- قلب 3D ----------
// بنرسم حدود القلب بالمعادلة، وبعدين ندي كل نقطة عمق عشان يبان مجسم
function heartPoint3D() {
  const t = rand(0, TAU);
  const x = Math.sin(t) ** 3;
  const y = -(13 * Math.cos(t) - 5 * Math.cos(2*t) - 2 * Math.cos(3*t) - Math.cos(4*t)) / 16;
  // أغلب النقط على الحدود، والباقي جوه القلب
  const r = Math.random() < 0.6 ? rand(0.94, 1.03) : Math.sqrt(Math.random()) * 0.94;
  const thick = 0.3 * Math.sqrt(Math.max(0, 1 - r * r)) + 0.04;
  return { x: x * r * 1.1, y: (y * r - 0.15) * 1.1, z: rand(-thick, thick) };
}

// ---------- تحويل الكلام لنقط ----------
function textPoints(text) {
  const off = document.createElement("canvas");
  off.width = W; off.height = H;
  const x = off.getContext("2d");
  let fontSize = H * 0.4;
  x.font = `900 ${fontSize}px Tahoma, Arial`;
  fontSize *= Math.min(1, W * 0.85 / x.measureText(text).width);
  x.font = `900 ${fontSize}px Tahoma, Arial`;
  x.textAlign = "center";
  x.textBaseline = "middle";
  x.fillStyle = "#fff";
  x.fillText(text, W / 2, H / 2);
  const data = x.getImageData(0, 0, W, H).data;
  const points = [];
  for (let py = 0; py < H; py += 4)
    for (let px = 0; px < W; px += 4)
      if (data[(py * W + px) * 4 + 3] > 128) points.push({ x: px, y: py });
  return points.sort(() => Math.random() - 0.5);
}

// ---------- التجهيز ----------
function resize() {
  W = canvas.width = innerWidth;
  H = canvas.height = innerHeight;
  S = Math.min(W * 0.36, H * 0.26);
  wordPoints = WORDS.map(textPoints);
  stars = Array.from({ length: 220 }, () => ({
    x: rand(0, W), y: rand(0, H), s: rand(1, 5), p: rand(0, TAU)
  }));
}

function createParticles() {
  particles = Array.from({ length: COUNT }, () => ({
    x: rand(0, W), y: rand(0, H), vx: 0, vy: 0,
    heart: heartPoint3D(),
    color: pick(COLORS),
    size: rand(4, 11),
    k: rand(0.012, 0.03)
  }));
}

// ---------- الألعاب النارية ----------
function launch(x, y) {
  rockets.push({ x: x + rand(-60, 60), y: H, tx: x, ty: y });
}

function explode(x, y) {
  const color = pick(["#ff0a54", "#ffb703", "#c77dff", "#4cc9f0", "#ff7096"]);
  const power = rand(2.5, 4.5);
  for (let i = 0; i < 70; i++) {
    const t = i / 70 * TAU;
    // شكل قلب في السما
    const hx = Math.sin(t) ** 3;
    const hy = -(13 * Math.cos(t) - 5 * Math.cos(2*t) - 2 * Math.cos(3*t) - Math.cos(4*t)) / 16;
    sparks.push({ x, y, vx: hx * power, vy: hy * power, color, life: 1 });
  }
}

// ---------- الموسيقى (معمولة بالكود) ----------
let audio, master, muted = false;

function note(freq, when, length, volume, type = "sine") {
  const o = audio.createOscillator();
  const g = audio.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, when);
  g.gain.exponentialRampToValueAtTime(volume, when + 0.03);
  g.gain.exponentialRampToValueAtTime(0.0001, when + length);
  o.connect(g).connect(master);
  o.start(when);
  o.stop(when + length);
}

function startMusic() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  audio = new AC();
  audio.resume();
  master = audio.createGain();
  master.gain.value = muted ? 0 : 1;
  master.connect(audio.destination);

  const chords = [
    [261.6, 329.6, 392, 523.3], [196, 246.9, 293.7, 392],
    [220, 261.6, 329.6, 440], [174.6, 220, 261.6, 349.2]
  ];
  let step = 0, next = audio.currentTime + 0.1;
  setInterval(() => {
    while (next < audio.currentTime + 0.3) {
      const chord = chords[Math.floor(step / 8) % 4];
      const order = [0, 1, 2, 3, 2, 1, 2, 3];
      note(chord[order[step % 8]] * 2, next, 1.5, 0.1, "sine");
      if (step % 8 === 0) chord.forEach(f => note(f, next, 2.8, 0.035));
      if (step % 4 === 0) { note(60, next, 0.25, 0.25); note(55, next + 0.2, 0.25, 0.18); }
      next += 0.4;
      step++;
    }
  }, 100);
}

// ---------- اللوب الأساسي ----------
function animate(now) {
  requestAnimationFrame(animate);
  const t = now / 1000;
  const elapsed = startTime === null ? -1 : t - startTime;

  // خلفية شفافة = ديل ورا كل نقطة
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;
  ctx.fillStyle = "rgba(5, 0, 10, 0.35)";
  ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = "lighter";

  for (const s of stars)
    dot(s.x, s.y, s.s, "#c9b6ff", 0.3 + 0.3 * Math.sin(t * 2 + s.p));

  if (elapsed < 0) return;

  // كل رقم ثانية، وكل كلمة ثانيتين
  const times = [0, 1.2, 2.4, 3.6, 5.8, 8.2, 10.8, 13.4];
  let step = 0;
  while (step < times.length - 1 && elapsed >= times[step + 1]) step++;
  const isHeart = step === WORDS.length;

  // فرقعة صغيرة مع كل تغيير
  if (step !== lastStep) {
    for (const p of particles) { p.vx += rand(-14, 14); p.vy += rand(-14, 14); }
    if (isHeart) {
      document.getElementById("title").classList.add("show");
      typeMessage();
    }
    lastStep = step;
  }

  const angle = Math.sin(t * 0.6) * 0.45 + mouseX * 0.8;
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const pulse = 1 + Math.pow(Math.sin(t * TAU / 2.72), 12) * 0.13;
  const cy = H * 0.57;

  particles.forEach((p, i) => {
    let tx, ty, size = p.size, alpha = 0.85;
    if (isHeart) {
      const h = p.heart;
      const rx = h.x * cos + h.z * sin;   // لف القلب حوالين نفسه
      const rz = h.z * cos - h.x * sin;
      const persp = 3 / (3 + rz);         // القريب يبان أكبر
      tx = W / 2 + rx * S * pulse * persp;
      ty = cy + h.y * S * pulse * persp;
      size *= persp * persp * 0.7;
      alpha = Math.max(0.2, 0.65 - rz * 0.4);
    } else {
      const pts = wordPoints[step];
      const q = pts[i % pts.length] || { x: W / 2, y: H / 2 };
      tx = q.x; ty = q.y;
      size *= 0.75;
    }
    const k = isHeart ? p.k * 2.5 : p.k;  // القلب يتجمع أسرع
    p.vx = (p.vx + (tx - p.x) * k) * 0.8;
    p.vy = (p.vy + (ty - p.y) * k) * 0.8;
    p.x += p.vx;
    p.y += p.vy;
    dot(p.x, p.y, size, p.color, alpha);
  });

  if (!isHeart) return;

  // حلقة كلام بتلف حوالين القلب
  const ring = "I LOVE YOU MOM ❤ I LOVE YOU MOM 🌷 ";
  const letters = Array.from(ring);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (let i = 0; i < letters.length; i++) {
    const a = -i / letters.length * TAU + t * 0.6;
    const z = Math.sin(a);                 // موجب = قدام
    const x = W / 2 + Math.cos(a) * Math.min(S * 1.55, W * 0.45);
    const y = cy + S * 0.25 + z * S * 0.35;
    ctx.globalAlpha = 0.6 + z * 0.4;
    ctx.fillStyle = "#ffd6e0";
    ctx.font = `bold ${S * (0.12 + z * 0.035)}px Arial`;
    ctx.fillText(letters[i], x, y);
  }

  // ورد بيقع
  if (petals.length < 40 && Math.random() < 0.1)
    petals.push({ x: rand(0, W), y: -20, s: rand(12, 24), p: rand(0, TAU), v: rand(0.7, 1.8), icon: pick(["🌸", "🌷", "🌹", "❤"]) });
  ctx.fillStyle = "#ff477e";
  ctx.globalCompositeOperation = "source-over";
  for (const f of petals) {
    f.y += f.v;
    f.x += Math.sin(t + f.p);
    ctx.globalAlpha = 0.75;
    ctx.font = f.s + "px serif";
    ctx.fillText(f.icon, f.x, f.y);
  }
  ctx.globalCompositeOperation = "lighter";
  petals = petals.filter(f => f.y < H + 30);

  // ألعاب نارية لوحدها
  if (t > nextRocket) {
    launch(rand(W * 0.1, W * 0.9), rand(H * 0.12, H * 0.45));
    nextRocket = t + rand(0.5, 1.4);
  }
  for (const r of rockets) {
    r.x += (r.tx - r.x) * 0.05;
    r.y += (r.ty - r.y) * 0.05;
    dot(r.x, r.y, 14, "#ffb703");
    if (Math.abs(r.y - r.ty) < 6) { explode(r.x, r.y); r.done = true; }
  }
  rockets = rockets.filter(r => !r.done);

  for (const s of sparks) {
    s.x += s.vx; s.y += s.vy;
    s.vx *= 0.97; s.vy = s.vy * 0.97 + 0.025;
    s.life -= 0.012;
    dot(s.x, s.y, 10, s.color, Math.max(s.life, 0));
  }
  sparks = sparks.filter(s => s.life > 0);
}

// الرسايل بتتكتب ورا بعض، وآخر واحدة بتفضل
function typeMessage(i = 0) {
  const el = document.getElementById("msg");
  const chars = Array.from((NAME && i === 0 ? NAME + ", " : "") + MESSAGES[i]);
  let n = 0;
  const timer = setInterval(() => {
    el.textContent = chars.slice(0, ++n).join("");
    if (n < chars.length) return;
    clearInterval(timer);
    if (i < MESSAGES.length - 1) setTimeout(() => typeMessage(i + 1), 2500);
  }, 70);
}

// ---------- التحكم ----------
document.getElementById("start").addEventListener("click", e => {
  e.currentTarget.classList.add("hide");
  startTime = performance.now() / 1000;
  startMusic();
}, { once: true });

canvas.addEventListener("pointerdown", e => launch(e.clientX, e.clientY));
addEventListener("pointermove", e => mouseX = e.clientX / W - 0.5);
addEventListener("resize", resize);

document.getElementById("mute").addEventListener("click", e => {
  muted = !muted;
  e.currentTarget.textContent = muted ? "🔇" : "🔊";
  if (master) master.gain.value = muted ? 0 : 1;
});

resize();
createParticles();
requestAnimationFrame(animate);
