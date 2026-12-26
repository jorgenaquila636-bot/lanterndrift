const W = 600, H = 720, SY = H - 80, $ = id => document.getElementById(id), g = $('c').getContext('2d');
const NIGHTS = [{ goal: 12, gap: 1.2, speed: 65, fire: 0 }, { goal: 18, gap: .95, speed: 80, fire: .3 }, { goal: 22, gap: .8, speed: 95, fire: .4 }];
const keys = { left: false, right: false, boost: false };
const stars = Array.from({ length: 90 }, () => ({ x: Math.random() * W, y: Math.random() * H, z: Math.random() * 2 + .5 }));
let state = 'title', night = 0, score = 0, best = 0, muted = false, audio, last = 0, s;
try { best = +localStorage.getItem('lanternBest') || 0 } catch (e) { }

function beep(f, d = .08, type = 'square', v = .04) {
  if (muted || !audio) return;
  const o = audio.createOscillator(), a = audio.createGain(), t = audio.currentTime;
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f / 2, t + d);
  a.gain.setValueAtTime(v, t); a.gain.exponentialRampToValueAtTime(.001, t + d);
  o.connect(a).connect(audio.destination); o.start(); o.stop(t + d);
}
function release() { keys.left = keys.right = keys.boost = false }
function setup() { s = { x: W / 2, lives: 3, energy: 1, tired: false, boosting: false, safe: 0, cool: 0, spawn: .8, kills: 0, boss: false, shots: [], orbs: [], moths: [], bits: [] } }
function menu(title, text, label, action, home) {
  release();
  $('title').textContent = title; $('text').textContent = text; $('go').textContent = label; $('go').onclick = action;
  $('home').hidden = !home; $('menu').hidden = false;
  $('pause').textContent = state === 'paused' ? 'Resume' : 'Pause';
}
function toTitle() {
  state = 'title'; setup();
  menu('Lantern Drift', `Space moths are swarming your light. Survive three nights.

Move: arrow keys or A and D
Boost (faster flying and firing): Shift or Space
Pause: P or Esc
Your ship fires by itself.

Best score: ${best}`, 'Start game', newGame);
}
function newGame() {
  try { audio = audio || new AudioContext(); audio.resume() } catch (e) { }
  score = 0; night = 0; startNight(3);
}
function startNight(lives) { setup(); s.lives = lives; resume() }
function resume() { state = 'play'; $('menu').hidden = true; $('pause').textContent = 'Pause'; $('go').blur() }
function pause() {
  if (state === 'play') { state = 'paused'; menu('Paused', 'Your ship is holding position.', 'Resume', resume, true) }
  else if (state === 'paused') resume();
}
function finish(won) {
  state = 'over';
  if (score > best) { best = score; try { localStorage.setItem('lanternBest', best) } catch (e) { } }
  menu(won ? 'Dawn breaks' : 'Your light went out', `${won ? 'You drove off the moth queen.\n' : ''}Score: ${score}\nBest: ${best}`, 'Play again', newGame, true);
}
function nightClear() {
  state = 'between';
  const lives = Math.min(3, s.lives + 1);
  menu(`Night ${night + 1} cleared`, `Score: ${score}\nYou recover one shield, up to three.`, `Start night ${night + 2}`, () => { night++; startNight(lives) }, true);
}
function spawn(queen) {
  const n = NIGHTS[night], big = !queen && night > 0 && Math.random() < .2, r = queen ? 60 : big ? 30 : 20, hp = queen ? 35 : big ? 3 : 1;
  s.moths.push({ x: r + Math.random() * (W - 2 * r), y: -r, r, hp, max: hp, queen, t: Math.random() * 6, vy: n.speed * (big ? .7 : 1), cool: 1 + Math.random(), fires: queen || Math.random() < n.fire });
}
function burst(x, y, c, count) {
  for (let i = 0; i < count; i++) { const a = Math.random() * 7, v = 40 + Math.random() * 200; s.bits.push({ x, y, c, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: .6 }) }
}
const hit = (o, r) => Math.hypot(o.x - s.x, o.y - SY) < r + 16;
function hurt() {
  if (s.safe > 0) return;
  s.lives--; s.safe = 1.6; burst(s.x, SY, '#ffb547', 20); beep(100, .3, 'sawtooth', .08);
}
function update(dt) {
  const n = NIGHTS[night];
  s.boosting = keys.boost && !s.tired;
  s.energy = Math.max(0, Math.min(1, s.energy + (s.boosting ? -.4 : .22) * dt));
  if (s.energy === 0) s.tired = true; else if (s.energy > .3) s.tired = false;
  s.x = Math.max(30, Math.min(W - 30, s.x + (keys.right - keys.left) * (s.boosting ? 540 : 310) * dt));
  s.safe -= dt;
  if ((s.cool -= dt) <= 0) { s.cool = s.boosting ? .11 : .22; s.shots.push({ x: s.x, y: SY - 32 }); beep(700, .05, 'triangle', .015) }
  if (!s.boss && (s.spawn -= dt) <= 0 && s.kills + s.moths.length < n.goal) { spawn(false); s.spawn = n.gap }
  if (night === 2 && !s.boss && s.kills >= n.goal) { s.boss = true; spawn(true) }
  for (const b of s.shots) b.y -= 640 * dt;
  for (const o of s.orbs) { o.x += o.vx * dt; o.y += o.vy * dt; if (hit(o, 7)) { o.dead = true; hurt() } }
  let won = false;
  for (const m of s.moths) {
    m.t += dt;
    if (m.queen) { m.y = Math.min(150, m.y + 70 * dt); m.x = W / 2 + Math.sin(m.t * .7) * 220 }
    else {
      m.y += m.vy * dt; m.x = Math.max(m.r, Math.min(W - m.r, m.x + Math.sin(m.t * 2) * 70 * dt));
      if (m.y > H + m.r) m.y = -m.r;
    }
    if (m.fires && m.y > 20 && m.y < H * .6 && (m.cool -= dt) <= 0) {
      m.cool = m.queen ? 1.1 : 2.2 + Math.random();
      const a = Math.atan2(SY - m.y, s.x - m.x);
      for (const d of m.queen ? [-.3, 0, .3] : [0]) s.orbs.push({ x: m.x, y: m.y, vx: Math.cos(a + d) * 190, vy: Math.sin(a + d) * 190 });
    }
    for (const b of s.shots) {
      if (b.dead || Math.hypot(b.x - m.x, b.y - m.y) > m.r + 5) continue;
      b.dead = true;
      if (--m.hp <= 0) {
        m.dead = true; score += m.queen ? 2000 : m.max * 100;
        if (m.queen) won = true; else s.kills++;
        burst(m.x, m.y, '#7cf0c0', m.queen ? 80 : 14); beep(220, .15, 'sawtooth');
        break;
      }
    }
    if (!m.dead && hit(m, m.r * .8)) { hurt(); if (!m.queen) m.dead = true }
  }
  s.shots = s.shots.filter(b => !b.dead && b.y > -20);
  s.orbs = s.orbs.filter(o => !o.dead && o.y < H + 20 && o.y > -20 && o.x > -20 && o.x < W + 20);
  s.moths = s.moths.filter(m => !m.dead);
  for (const p of s.bits) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt }
  s.bits = s.bits.filter(p => p.life > 0);
  if (s.lives <= 0) finish(false);
  else if (won) finish(true);
  else if (night < 2 && s.kills >= n.goal) nightClear();
}
function oval(x, y, rx, ry, c, rot = 0) { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, 7); g.fill() }
function shape(c, pts) { g.fillStyle = c; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.fill() }
function text(t, x, y, align) { g.textAlign = align; g.fillStyle = '#f6efff'; g.fillText(t, x, y) }
function draw() {
  g.fillStyle = '#170c2e'; g.fillRect(0, 0, W, H);
  oval(470, 180, 90, 90, '#3a2468'); oval(440, 162, 84, 84, '#170c2e');
  g.fillStyle = '#cbb8ff';
  for (const p of stars) { g.globalAlpha = p.z / 3; g.fillRect(p.x, p.y, p.z, p.z * 2) }
  g.globalAlpha = 1;
  if (state === 'title') return;
  for (const b of s.shots) { oval(b.x, b.y, 5, 11, '#ffb54755'); oval(b.x, b.y, 2, 8, '#ffe6b0') }
  for (const o of s.orbs) { oval(o.x, o.y, 8, 8, '#ff5d8f'); oval(o.x, o.y, 3, 3, '#fff') }
  for (const m of s.moths) {
    const r = m.r, f = .55 + .45 * Math.abs(Math.sin(m.t * 9)), c = m.queen ? '#ff9fc0' : m.max > 1 ? '#62c8ff' : '#7cf0c0';
    g.save(); g.translate(m.x, m.y);
    for (const k of [-1, 1]) { oval(k * r * .65 * f, -r * .25, r * .75 * f, r * .48, c, k * -.45); oval(k * r * .45 * f, r * .35, r * .45 * f, r * .32, c + 'aa', k * .5) }
    oval(0, 0, r * .22, r * .7, '#3a2468');
    for (const k of [-1, 1]) oval(k * r * .14, r * .42, r * .1, r * .1, '#ff5d8f');
    g.restore();
    if (m.queen) { g.fillStyle = '#45316f'; g.fillRect(150, 44, 300, 7); g.fillStyle = '#ff5d8f'; g.fillRect(150, 44, 300 * m.hp / m.max, 7) }
  }
  if (!(s.safe > 0 && Math.floor(s.safe * 10) % 2)) {
    g.save(); g.translate(s.x, SY);
    shape('#ff5d8f', [[-7, 20], [0, s.boosting ? 52 : 34 + Math.random() * 6], [7, 20]]);
    shape('#ffb547', [[0, -32], [11, -6], [30, 20], [9, 13], [0, 24], [-9, 13], [-30, 20], [-11, -6]]);
    oval(0, -2, 9, 12, '#ffb54788'); oval(0, -2, 5, 8, '#fff6dc');
    g.restore();
  }
  for (const p of s.bits) { g.globalAlpha = p.life / .6; oval(p.x, p.y, 3, 3, p.c) }
  g.globalAlpha = 1;
  g.font = '700 18px Figtree,system-ui,sans-serif';
  text('Score ' + score, 14, 28, 'left');
  text(s.boss ? 'Moth queen' : `Night ${night + 1}: ${s.kills}/${NIGHTS[night].goal}`, W / 2, 28, 'center');
  text('Shields ' + '●'.repeat(Math.max(0, s.lives)) + '○'.repeat(3 - Math.max(0, s.lives)), W - 14, 28, 'right');
  text('Boost', 138, H - 12, 'right');
  g.fillStyle = '#45316f'; g.fillRect(150, H - 22, 300, 9);
  g.fillStyle = s.tired ? '#ff5d8f' : '#ffb547'; g.fillRect(150, H - 22, 300 * s.energy, 9);
}
function loop(t) {
  const dt = Math.min((t - last) / 1000 || 0, .05); last = t;
  if (state !== 'paused') for (const p of stars) p.y = (p.y + p.z * 25 * dt) % H;
  if (state === 'play') update(dt);
  draw(); requestAnimationFrame(loop);
}
const MAP = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ShiftLeft: 'boost', ShiftRight: 'boost', Space: 'boost' };
addEventListener('keydown', e => {
  if ((e.code === 'KeyP' || e.code === 'Escape') && !e.repeat) { pause(); return }
  if (e.code === 'Enter' && !e.repeat && state !== 'play' && e.target === document.body) { $('go').click(); return }
  const k = MAP[e.code];
  if (k && state === 'play') { e.preventDefault(); keys[k] = true }
});
addEventListener('keyup', e => { const k = MAP[e.code]; if (k) keys[k] = false });
for (const k of ['left', 'right', 'boost']) {
  const b = $(k);
  b.onpointerdown = e => { e.preventDefault(); b.setPointerCapture(e.pointerId); keys[k] = true };
  b.onpointerup = b.onpointercancel = b.onlostpointercapture = () => keys[k] = false;
  b.oncontextmenu = e => e.preventDefault();
}
$('pause').onclick = () => { $('pause').blur(); pause() };
$('sound').onclick = () => { muted = !muted; $('sound').textContent = muted ? 'Sound off' : 'Sound on'; $('sound').blur() };
$('home').onclick = toTitle;
function away() { release(); if (state === 'play') pause() }
addEventListener('blur', away);
document.addEventListener('visibilitychange', () => { if (document.hidden) away() });
toTitle(); requestAnimationFrame(loop);
