{
const $ = i => document.getElementById(i), root = document.documentElement, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), rnd = (a, b) => a + Math.random() * (b - a);
{ const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@400;500;600&family=Noto+Sans+SC:wght@400;500;600&display=swap'; document.head.append(l); }

/* ---------- 状态 ---------- */
const fresh = () => ({ scene: 'start', mode: 'idle', pos: 'open', hull: 100, shield: 100, charge: 0, dr: 1200, key: 0, scouted: false, pods: 23, route: '', trip: 0, sus: 45, foe: 100, prog: 0, hits: 0, path: [], fought: false, tuning: false, harm: { ram: 0, beam: 0, own: 0, rock: 0 }, shots: 0, pw: { shield: 2, gun: 2, eng: 2 }, ...V?.fresh(), ...St?.fresh(), tech: [] });
let HG = null, V = null, A = null, C = null, St = null, P = null, S = fresh(), tx = 0, ty = 0, px = 0, py = 0, sx = 0, sy = 0, sz = 0, flow = 14, paused = false, started = false, T = 0, mx = 0, my = 0;
const RX = 15, RY = 7.5, SHIP = 38, CORE = { x: 0, y: 4, z: -36 };   // 编队可横移的范围；对峙时舰与守卫的位置
const WN = ['苍鹭', '游隼', '夜鸦'], WK = ['Q', 'W', 'E'];
let W = [], E = [], sel = 0;
const V3 = (x, y, z) => new View.V(x, y, z);

/* ---------- 声音 ---------- */
const Snd = (() => {
  const LOUD = .8;   // 总音量。配乐成品录得很轻（约 -27 LUFS），这里和 LEVEL 一起补到接近普通视频的响度
  let c, out, amb, hum, tone, tg, muted = false, noise, held = false, hush = null;
  // iPhone 的静音键会关掉网页合成的声音。声明为播放类，再循环一段无声音频，声音就和看视频时一样
  const apple = /iP(hone|ad|od)/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  const silence = () => { const n = 4000, v = new DataView(new ArrayBuffer(44 + n)), s = (o, t) => [...t].forEach((q, i) => v.setUint8(o + i, q.charCodeAt(0))); s(0, 'RIFF'); v.setUint32(4, 36 + n, true); s(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); s(36, 'data'); v.setUint32(40, n, true); for (let i = 0; i < n; i++) v.setUint8(44 + i, 128); return URL.createObjectURL(new Blob([v], { type: 'audio/wav' })); };
  const session = () => { try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { } if (!apple) return; if (!hush) { hush = new Audio(silence()); hush.loop = true; hush.setAttribute('playsinline', ''); } if (hush.paused) hush.play().catch(() => { }); };
  // 只在点击、松手、按键里调用才有效；来电、切到别的应用之后，也靠它把声音接回来
  const wake = () => { if (!c || held) return; session(); if (c.state !== 'running') c.resume().catch(() => { }); };
  const init = () => {
    held = false; if (c) return wake();
    try { c = new (window.AudioContext || webkitAudioContext)(); } catch (e) { return; }
    out = c.createGain(); out.gain.value = muted ? 0 : LOUD; const lim = c.createDynamicsCompressor(); lim.threshold.value = -3; lim.knee.value = 2; lim.ratio.value = 12; lim.attack.value = .002; lim.release.value = .15; out.connect(lim).connect(c.destination); amb = c.createGain(); amb.connect(out);
    noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = c.createBufferSource(); s.buffer = noise; s.loop = true; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 130; hum = c.createGain(); hum.gain.value = .32; s.connect(f).connect(hum).connect(amb); s.start();
    for (const q of [55, 82.6]) { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = q; g.gain.value = .035; o.connect(g).connect(amb); o.start(); }
    tone = [0, 1].map(() => { const o = c.createOscillator(); o.start(); return o; }); tg = c.createGain(); tg.gain.value = 0; tone.forEach(o => o.connect(tg)); tg.connect(out); wake();
  };
  const beep = (f, d = .09, v = .12, type = 'sine', to = f, at = 0) => { if (!c) return; const t = c.currentTime + at, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(out); o.start(t); o.stop(t + d + .02); };
  const burst = (d, v, f) => { if (!c) return; const t = c.currentTime, s = c.createBufferSource(), q = c.createBiquadFilter(), g = c.createGain(); s.buffer = noise; q.type = 'lowpass'; q.frequency.setValueAtTime(f, t); q.frequency.exponentialRampToValueAtTime(60, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(q).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + d); };
  return {
    init, beep, bus: () => out, tick: () => beep(1300, .04, .05), ok: () => { beep(660, .1); beep(990, .16, .12, 'sine', 990, .09); }, talk: () => beep(880, .05, .04, 'triangle'),
    fire: () => { beep(900, .35, .16, 'sawtooth', 110); burst(.3, .2, 2400); }, hit: () => { burst(.9, .8, 900); beep(90, .5, .3, 'sine', 35); }, foe: () => beep(260, .5, .14, 'sawtooth', 700),
    alarm: () => { beep(520, .42, .12, 'square', 760); }, on: () => { beep(110, .7, .2, 'sine', 330); },
    key: () => [523, 784, 659].forEach((f, i) => beep(f, .45, .14, 'triangle', f, i * .32)),
    tune: (on, a, b) => { if (!c) return; tg.gain.setTargetAtTime(on ? .05 : 0, c.currentTime, .08); tone[0].frequency.setTargetAtTime(180 + a * 45, c.currentTime, .03); tone[1].frequency.setTargetAtTime(180 + b * 45, c.currentTime, .03); },
    engine: v => { if (c) hum.gain.setTargetAtTime(.22 + v * .06, c.currentTime, .4); },
    get muted() { return muted; }, quiet: on => { if (c) amb.gain.setTargetAtTime(on ? 0 : 1, c.currentTime, .4); },
    wake, get blocked() { return !!c && !held && c.state !== 'running'; },
    hold: on => { held = on; if (!c) return; if (on) { c.suspend(); hush?.pause(); } else wake(); },
    mute: () => { muted = !muted; if (c) out.gain.setTargetAtTime(muted ? 0 : LOUD, c.currentTime, .05); return muted; }
  };
})();

/* ---------- 配乐：按剧情换曲，按阵形叠层。每首三层同步循环，文件前后各多录 0.25 秒，循环点落在里面 ---------- */
const Music = (() => {
  const SEC = { resonance: 64, countersign: 58.1818, silent: 57.6, wangshu: 53.3333 }, PRE = .25, LEVEL = 3;
  const BY = { start: 'resonance', contact: 'resonance', route: 'resonance', detour: 'resonance', belt: 'resonance', wreck: 'resonance', map: 'resonance', enc: 'silent', chart: 'resonance', visit: 'silent', signal: 'countersign', guard: 'silent', fight: 'wangshu', peace: 'countersign' };
  const FIN = { keeper: 'countersign', win: 'countersign', leave: 'silent', lost: 'silent', pass: 'resonance' };
  const NEXT = { start: 'countersign', contact: 'countersign', signal: 'resonance', map: 'silent', chart: 'silent', visit: 'countersign', enc: 'resonance', route: 'silent', detour: 'silent', belt: 'silent', wreck: 'silent', guard: 'wangshu', fight: 'countersign' };
  const MIX = { open: [1, 0, 0], guard: [.85, 1, 0], strike: [.55, .8, 1] };
  const raw = {}, pcm = {}; let on = true, bus, live = null, want = '', next = '', busy = false, layer = '', level = -1, room = null, keep = null, again = false, bad = false, mem = {};   // room：音乐室点的曲子；keep：进音乐室前航程里放到哪
  // 压缩文件留在内存里，解码后的声音只保留当前和下一首，手机上不至于撑爆内存
  // 每个文件单独记住，网络差时只重取没取到的；90 秒没取完就算失败，不会一直卡住
  const get = u => raw[u] ||= (() => { const x = new AbortController(), t = setTimeout(() => x.abort(), 90000); return fetch(u, { signal: x.signal }).then(r => { if (!r.ok) throw r.status; return r.arrayBuffer(); }).finally(() => clearTimeout(t)).catch(e => { delete raw[u]; throw e; }); })();
  const bytes = k => Promise.all(['open', 'guard', 'strike'].map(n => get(`music/out/${k}-${n}.mp3`))).catch(() => null);
  const pcmOf = (c, b) => new Promise((ok, no) => { const p = c.decodeAudioData(b.slice(0), ok, no); p?.catch?.(no); });   // 旧版 Safari 只认回调
  const decode = (c, k) => pcm[k] ||= bytes(k).then(a => a && Promise.all(a.map(b => pcmOf(c, b)))).catch(() => null).then(b => { bad = !b; if (!b) setTimeout(() => delete pcm[k], 8000); return b; });
  const drop = (t, f) => { if (!live) return; live.g.gain.cancelScheduledValues(t); live.g.gain.setTargetAtTime(0, t, f / 3); live.src.forEach(s => s.stop(t + f * 2)); live = null; };
  const at = () => live ? Math.max(0, live.g.context.currentTime - live.t + live.from) % SEC[live.k] : 0;
  async function swap(c, k, fast) {
    busy = true; const b = await decode(c, k); busy = false; if (!b || k !== want) return; const from = room ? room.at : keep?.k === k ? keep.at : S.scene === 'fight' && !S.done ? mem[k] || 0 : 0; if (live && !room) mem[live.k] = at(); if (room) room.at = 0; else keep = null;
    const t = c.currentTime + .05, g = c.createGain(), L = MIX[layer] || MIX.open; drop(t, fast ? 1 : 3); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + (fast ? .15 : 1.6)); g.connect(bus);
    const parts = b.map((_, i) => { const p = c.createGain(); p.gain.value = L[i]; p.connect(g); return p; });
    const src = b.map((q, i) => { const s = c.createBufferSource(); s.buffer = q; s.loop = true; s.loopStart = PRE; s.loopEnd = PRE + SEC[k]; s.connect(parts[i]); s.start(t, PRE + from); return s; });
    live = { k, g, parts, src, t, from }; for (const q in pcm) if (q !== k && q !== next) delete pcm[q];
  }
  return {
    preload: () => bytes('resonance'),
    sync(S) {
      const out = Snd.bus(); if (!out) return; const c = out.context; if (c.state !== 'running') return;
      if (!bus) { bus = c.createGain(); bus.gain.value = 0; bus.connect(out); }
      const lv = room ? 4.2 : !on ? 0 : S.tuning ? LEVEL * .4 : LEVEL; if (lv !== level) { level = lv; bus.gain.setTargetAtTime(lv, c.currentTime, .4); } if (!on && !live && !room) return;
      want = S.done ? FIN[S.fin] : BY[S.scene] || 'resonance'; next = S.done ? 'resonance' : NEXT[S.scene] || ''; if (S.mode === 'plan') { want = 'silent'; next = 'wangshu'; } else if (P.phase === 'run') next = 'silent'; if (room) { want = room.k; next = keep?.k || ''; }
      const p = room ? room.p : S.done ? 'open' : S.pos; if (p !== layer) { layer = p; if (live) live.parts.forEach((g, i) => { const v = MIX[p][i]; g.gain.setTargetAtTime(v, c.currentTime, v > g.gain.value ? .35 : .9); }); }
      if (live?.k !== want || again) { if (!busy) { again = false; swap(c, want, room || S.scene === 'fight' && !S.done); } } else if (next && !busy) decode(c, next);
    },
    MIX, at, room(k, p) { if (!room) { keep = live && started ? { k: live.k, at: at() } : null; room = { at: 0 }; } room.k = k; room.p = p; }, seek(t) { if (room) { room.at = t; again = true; } },
    leave() { room = null; again = false; if (!started && live) drop(live.g.context.currentTime, 1); },
    toggle: () => on = !on, get label() { return !on ? '开配乐' : live || !bus ? '关配乐' : bad ? '重试中' : '载入中'; }, get now() { return live && { k: live.k, at: +at().toFixed(1), layer, level, parts: live.parts.map(g => +g.gain.value.toFixed(2)), cached: Object.keys(pcm) }; }
  };
})();
Music.preload();

/* ---------- 剧本用的小工具：时间跟着游戏走，暂停时一起停 ---------- */
let waits = [], skip = false;
const until = f => new Promise(r => waits.push({ f, r }));
const wait = s => { const e = T + s; return until(() => T >= e); };
const WHO = { 沈砚: '大副', 洛川: '领航员', 伊莎: '科学官', 凯德: '战术官', 老葛: '轮机长', 祁遥: '测绘员' };
function line(who, text) {
  const p = document.createElement('p'), b = document.createElement('b'); b.textContent = WHO[who] ? WHO[who] + ' ' + who : who; p.append(b, text); p.className = who === '凯德' && S.mode === 'fight' ? 'hot' : '';
  $('log').replaceChildren(p); Snd.talk();
}
async function say(who, text) { line(who, text); skip = false; const e = T + 1.1 + text.length * .09; await until(() => T >= e || skip); skip = false; }
let orders = [];
function setOrders(list) {
  orders = list; $('ords').replaceChildren(...list.map((o, i) => {
    const b = document.createElement('button'), k = document.createElement('kbd'), t = document.createElement('strong'), h = document.createElement('small'), m = document.createElement('i');
    k.textContent = o.k || i + 1; k.className = o.k?.length > 1 ? 'w' : ''; t.append(k, o.t); h.textContent = o.h || ''; m.style.width = 0; b.append(t, h, m); b.style.animationDelay = i * .09 + 's'; b.onclick = () => give(i); o.b = b; o.m = m; return b;
  }));
}
const give = i => { const o = orders[i]; if (!o || paused || o.b.disabled) return; Snd.ok(); o.f(); };
const ask = list => new Promise(r => setOrders(list.map((o, i) => ({ ...o, f: () => { setOrders([]); S.path.push(o.t); r(o.v ?? i); } }))));
const goal = t => { goalT = t; $('goal').textContent = t; };

/* ---------- 姿态：同时决定阵形、灯光和战斗方式 ---------- */
const PN = { open: '展开', guard: '护卫', strike: '突击' };
const dots = { open: i => i < 4 ? [30 + (i % 2 ? 4 : -4), 16 + (i >> 1) * 8] : [30 + (i % 2 ? 1 : -1) * (9 + (i - 4 >> 2) * 7.5 + (i & 2)), 38 - (i - 4 >> 2) * 5 + (i & 2) * 3.5], guard: i => { const r = i < 7 ? 0 : i < 12 ? 1 : 2, n = 7 - r * 2, a = -1.571 + (i - [0, 7, 12][r] - (n - 1) / 2) * .42, q = 25 - r * 7.5; return [30 + Math.cos(a) * q, 38 + Math.sin(a) * q]; }, strike: i => { const row = Math.floor((Math.sqrt(8 * i + 1) - 1) / 2), c = i - row * (row + 1) / 2; return [30 + (c - row / 2) * 9, 8 + row * 9]; } };
$('pos').innerHTML = Object.keys(PN).map(k => `<button data-p="${k}"><svg viewBox="0 0 60 60" aria-hidden="true"><circle class="o" cx="30" cy="30" r="29"/>${Array.from({ length: k === 'strike' ? 15 : 16 }, (_, i) => { const [x, y] = dots[k](i); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="1.9"/>`; }).join('')}</svg>${PN[k]}</button>`).join('');
function posture(p, quiet) {
  S.pos = p; root.dataset.pos = p; document.querySelectorAll('#pos button').forEach(b => b.setAttribute('aria-pressed', b.dataset.p === p));
  View.light({ open: 1, guard: .78, strike: .62 }[p]); View.mood(p); View.own.tint({ open: 0x9be0ff, guard: 0x7fd0f8, strike: 0x9adcff }[p]);
  if (S.mode === 'plan') still(); if (quiet) return; if (p === 'strike') Snd.alarm(); else if (p === 'guard') Snd.beep(440, .3, .1, 'triangle'); else Snd.on();
  if (A.on()) return A.posture(p);
  if (S.scene === 'enc') { if (!S.tuning && !V.tool) line('沈砚', { open: '展开。能多查一样，不过遇袭时会伤得更重。', guard: '收拢。遇袭时最安全，来得及查两样。', strike: '突击阵形。随时能打，但只来得及查一样。' }[p]); return; }
  if (S.mode === 'idle' && !S.tuning) line('沈砚', { open: '全队展开，亮灯。', guard: '收拢，护住望舒号。', strike: '突击阵形。灯光压暗，武器解锁。' }[p]);
}
// 推演时全舰压暗、偏冷，只有看板亮着
function still() { root.dataset.pos = 'guard'; View.light(.4); View.mood('guard'); }
$('wings').innerHTML = WN.map((n, i) => `<button data-w="${i}"><b>400</b><em>${n}</em><svg viewBox="0 0 132 10" aria-hidden="true"></svg></button>`).join('');
const pick = i => { if (S.mode === 'plan') return P.choose(i); if (W[i]?.n > 0) { sel = i; Snd.tick(); } };

/* ---------- 画线工具：全部使用看板坐标 1440 × 417.6 ---------- */
const BW = View.BW, BH = View.BH, FONT = '"Barlow Condensed","Noto Sans SC","PingFang SC","Microsoft YaHei",sans-serif';
const ICE = '#a6e0ff', GOLD = '#ffba60', HOT = '#ff6a3c', WHT = '#eef8ff', TAU = 6.2832;
const hx = c => ({ [ICE]: '166,224,255', [GOLD]: '255,186,96', [HOT]: '255,106,60', [WHT]: '238,248,255' }[c]), al = (c, a) => `rgba(${hx(c)},${a})`;
const font = (s, w = 500) => `${w} ${s}px ${FONT}`;
const stroke = (g, ps, c, a = 1, w = 1, dash) => { g.strokeStyle = al(c, a); g.lineWidth = w; if (dash) g.setLineDash(dash); g.beginPath(); ps.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke(); if (dash) g.setLineDash([]); };
const label = (g, t, x, y, s, c = ICE, a = 1, align = 'left', w = 500) => { g.font = font(s, w); g.textAlign = align; g.fillStyle = al(c, a); g.fillText(t, x, y); g.textAlign = 'left'; };
const bracket = (g, x, y, r, c, a = .85, w = 1, ry = r) => { const k = Math.min(10, r * .4), p = []; g.strokeStyle = al(c, a); g.lineWidth = w; g.beginPath(); for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { g.moveTo(x + i * r, y + j * (ry - k)); g.lineTo(x + i * r, y + j * ry); g.lineTo(x + i * (r - k), y + j * ry); } g.stroke(); };
const gleam = (g, x, y, r, c, a = 1) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, al(WHT, a)); q.addColorStop(.2, al(c, a)); q.addColorStop(.5, al(c, a * .2)); q.addColorStop(1, al(c, 0)); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); };

const TY = makeType({ ICE, GOLD, HOT, WHT, al, font, stroke }), { Z, cols, T_, width, halo, head, stat, bar, note } = TY;   // 看板文字，见 type.js

/* ---------- 信号：拖动看板，让两层波重合 ---------- */
let sig = { f: 5, a: .8 }, me = { f: 2, a: .35 }, held = 0;
const newSig = () => { sig = { f: rnd(4.4, 8), a: rnd(.55, .95) }; me = { f: 2, a: .35 }; };
const match = () => 100 * Math.exp(-(Math.abs(me.f - sig.f) * .8 + Math.abs(me.a - sig.a) * 1.1));
// 对准的程度：最大的数字，下面一条刻度。两层波和两条重力曲线共用
function meter(g, cx, bw, m, n) {
  const K = View.K, by = BH - 62, lock = m >= .92, c = lock ? WHT : GOLD, x = cx - bw / 2, t = String(Math.round(m * 100)); bar(g, x, by, bw, m, c, 9, 60); stroke(g, [[x + bw * .92, by - 5], [x + bw * .92, by + 14]], WHT, .9, 1.4);
  T_(g, lock ? '锁定中' : n, x, by - 11, Z.m, WHT, .92, 'left', 600); const w = width(g, '%', Z.l, 600); T_(g, '%', x + bw, by - 11, Z.l, c, .9, 'right', 600); T_(g, t, x + bw - w - 3, by - 11, Z.xl, c, 1, 'right', 600);
}
function drawSignal(g, x0, x1, K) {
  const m = match() / 100, cx = (x0 + x1) / 2, cy = BH * .58, sw = (x1 - x0) * .94;
  const sheet = (q, col, noise, a0, lw) => { for (let k = 11; k >= 0; k--) { const s = 1 / (1 + k * .11), y0 = cy - k * 7.4 * s, amp = q.a * 84 * s; g.lineWidth = lw * s; g.strokeStyle = al(col, a0 * Math.pow(1 - k / 12, 1.5)); g.beginPath(); for (let i = 0; i <= 150; i++) { const u = i / 150 - .5, env = Math.cos(u * Math.PI), y = y0 - (Math.sin(u * q.f * 6.283 + T * 1.6 - k * .22) * env + (noise ? rnd(-noise, noise) * env : 0)) * amp, x = cx + u * sw * s; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); } };
  sheet(sig, GOLD, .3 * (1 - m), .9, 1.3); sheet(me, WHT, 0, 1, 1.7);
  meter(g, cx, Math.min(sw, 420), m, '匹配度');
}

/* ---------- 看板的固定版面：约每秒重画 8 次，存成一张图 ---------- */
const side = document.createElement('canvas');  let goalT = '', story = 0;
const NODES = [[.06, '收到信号'], [.27, '第一站'], [.5, '穿过碎石带'], [.72, '守卫应答'], [.93, '返航']];
const at = () => S.done ? 1 : ({ start: .02, contact: .06, signal: .1, map: .12 + .13 * (S.seen.length - 1), enc: .12 + .13 * (S.seen.length - 1), belt: .38 + .12 * S.prog, detour: .46, wreck: .52, guard: S.mode === 'stand' ? .64 : .55, fight: .72, peace: .84 }[S.scene] ?? .02);
function drawSide() {
  const g = side.getContext('2d'), K = View.K, nar = View.narrow, [x0, x1] = View.area(), fight = war(), strike = S.pos === 'strike' && S.mode !== 'plan', C = strike ? GOLD : ICE;
  if (side.width !== View.hud.width) { side.width = View.hud.width; side.height = View.hud.height; } g.setTransform(View.HS, 0, 0, View.HS, 0, 0); g.clearRect(0, 0, BW, BH);
  if (!nar) for (const [a, b] of [[0, x0 + 40], [BW, x1 - 40]]) { const q = g.createLinearGradient(a, 0, b, 0); q.addColorStop(0, 'rgba(0,6,14,.78)'); q.addColorStop(.72, 'rgba(0,6,14,.6)'); q.addColorStop(1, 'rgba(0,6,14,0)'); g.fillStyle = q; g.fillRect(Math.min(a, b), 0, Math.abs(b - a), BH); }
  g.globalCompositeOperation = 'lighter';
  g.strokeStyle = al(ICE, .26); g.lineWidth = .6; g.beginPath(); for (let x = 30; x < BW; x += 60) for (let y = 29; y < BH; y += 60) { g.moveTo(x - 2.4, y); g.lineTo(x + 2.4, y); g.moveTo(x, y - 2.4); g.lineTo(x, y + 2.4); } g.stroke();
  if (nar) return;
  // 顶栏：舰名和时钟小而暗，中间的目标最亮
  const { lx, lw, rx, rw } = cols(), gs = 21 * Math.min(K, 1.3), gw = Math.max(200, width(g, goalT, gs, 600) / 2 + 30), m = BW / 2, y0 = 19 + 11 * K, y1 = y0 + 3 + 3 * K, yt = y0 - 8;
  stroke(g, [[22, y0], [m - gw - 14, y0], [m - gw, y1], [m + gw, y1], [m + gw + 14, y0], [BW - 22, y0]], C, .6, .9);
  T_(g, '望舒号', lx, yt, Z.m, WHT, .92, 'left', 600); T_(g, '主战术看板', lx + width(g, '望舒号', Z.m, 600) + 9 * K, yt, Z.s, ICE, .62);
  if (goalT) { g.globalCompositeOperation = 'source-over'; g.fillStyle = 'rgba(2,8,16,.82)'; g.beginPath(); g.moveTo(m - gw - 14, 0); g.lineTo(m + gw + 14, 0); g.lineTo(m + gw, y1 - .5); g.lineTo(m - gw, y1 - .5); g.fill(); g.globalCompositeOperation = 'lighter'; T_(g, goalT, m, y1 - 5 - 4 * K, gs, GOLD, 1, 'center', 600); }
  { const s = 55601 + Math.floor(T), z = v => String(v).padStart(2, '0'); T_(g, `${z(Math.floor(s / 3600) % 24)}:${z(Math.floor(s / 60) % 60)}:${z(s % 60)}`, rx + rw, yt, Z.m, WHT, .85, 'right'); T_(g, '星历 2391.12.22', rx + rw - width(g, '00:00:00', Z.m) - 9 * K, yt, Z.s, ICE, .62, 'right'); }
  // 剧情时间轴：只有下一站亮着。星域图和到访时不用，回放航迹时让给仪器自己的时间轴
  const ty = BH - 34; if (!A.on() && V.tool?.k !== 'track') { const L = 24, R = BW - 24, w = R - L, now = L + w * story, next = NODES.find(n => story < n[0] - .005); stroke(g, [[L, ty], [R, ty]], ICE, .5, .9); g.strokeStyle = al(ICE, .42); g.lineWidth = .7; g.beginPath(); for (let i = 0; i <= 232; i++) { const X = L + w * i / 232; g.moveTo(X, ty); g.lineTo(X, ty + (i % 10 ? 3.5 : 8)); } g.stroke();
  g.fillStyle = al(ICE, .16); g.fillRect(L, ty - 9, now - L, 9); { const q = g.createLinearGradient(now, 0, now + w * .12, 0); q.addColorStop(0, al(GOLD, .4)); q.addColorStop(1, al(GOLD, 0)); g.fillStyle = q; g.fillRect(now, ty - 9, w * .12, 9); }
  for (const n of NODES) { const X = L + w * n[0], on = n === next, past = story >= n[0] - .005; gleam(g, X, ty, on ? 10 : 7, ICE, on || past ? 1 : .6); T_(g, n[1], X, ty + 10 + 12 * K, on ? Z.m * .94 : Z.s, on ? WHT : ICE, on ? 1 : past ? .7 : .5, 'center', on ? 600 : 500); } stroke(g, [[now, ty - 16], [now, ty + 10]], GOLD, 1, 1.4); }
  // 左栏：舰体和护盾最大，其余三项次之，下面是重力剖面
  const top = y0 + 13 + 15 * K; if (V.on()) return V.side(g, x0, x1, top, ty); head(g, '舰队状态', lx, top, lw);
  { const hw = lw / 2 - 9, big = 34 * Math.min(K, 1.25); let y = top + 30 * K, Y = 0;
    [['舰体', S.hull, 40], ['护盾', S.shield, 25]].forEach(([n, v, low], i) => { const x = lx + i * (hw + 18), c = v < low ? HOT : WHT; Y = stat(g, n, Math.round(v), '%', x, y, big, c); bar(g, x, Y + 8, hw, v / 100, c === HOT ? HOT : ICE, 8); });
    y = Y + 18 + 22 * K; [['无人机', S.dr, '架', S.dr < 500 ? HOT : WHT], ['主炮充能', Math.round(S.charge), '%', S.charge >= 100 ? GOLD : WHT], ['剩余时间', Math.max(0, S.days), '天', S.days < 5 ? HOT : WHT]].forEach(([n, v, u, c], i) => { Y = stat(g, n, v, u, lx + lw * [0, .3, .68][i], y, 21 * Math.min(K, 1.25), c); });
    y = Y + 12 + 22 * K; const hB = ty - 24, h0 = y + 10, d = Math.max(1.6, (hB - h0) * .032), amp = Math.max(14, hB - h0 - d * 14 - 8), near = .35 + .65 * (S.trip || 0); head(g, '航道重力剖面', lx, y, lw); for (let l = 0; l < 15; l++) { g.strokeStyle = al(l < 2 ? WHT : ICE, .9 - l * .052); g.lineWidth = .8; g.beginPath(); for (let i = 0; i <= 70; i++) { const u = i / 70, z = (Math.exp(-Math.pow((u - .6 + l * .012) / .13, 2)) * (1 - l * .045) * near + Math.exp(-Math.pow((u - .22) / .06, 2)) * (.24 + Math.sin(l + T * .4) * .07) + Math.sin(u * 40 + l * 1.7 + T) * .018) * amp, X = lx + l * 2 + u * (lw - 30), Y = hB - d * 14 + l * d - z; i ? g.lineTo(X, Y) : g.moveTo(X, Y); } g.stroke(); } }
  // 右栏：俯视图
  const arena = View.guard.visible, belt = S.mode === 'belt', mid = top + (ty - 18 - top) * (S.mode === 'plan' ? .47 : .56); head(g, arena ? '战场俯视' : '“霁”星域', rx, top, rw, arena && S.scene !== 'peace' ? HOT : ICE, arena ? S.mode === 'plan' ? '时间静止' : fight ? '交战' : S.mode === 'stand' ? '对峙' : '静止' : belt ? '碎石带' : '巡航');
  { const cx = rx + rw / 2, h0 = top + 14, h1 = mid - 18 * K, cy = (h0 + h1) / 2, H2 = (h1 - h0) / 2, blob = (p, n, c, X, Y) => { g.fillStyle = al(c, .95); for (let i = 0; i < n / 25; i++) g.fillRect(X(p) + Math.cos(i * 2.4) * Math.sqrt(i) * 2.6, Y(p) + Math.sin(i * 2.4) * Math.sqrt(i) * 1.8, 1.8, 1.8); }, ell = (x, y, a, b, c, o) => { g.strokeStyle = al(c, o); g.lineWidth = .7; g.beginPath(); g.ellipse(x, y, a, b, 0, 0, TAU); g.stroke(); };
    if (arena) { const k = H2 / 62, X = p => cx + p.x * k * 1.7, Y = p => cy + (p.z + 4) * k; for (const r of [.35, .68, 1]) ell(cx, cy, r * H2 * 1.8, r * H2, ICE, .28); const c = S.scene === 'peace' ? ICE : HOT; gleam(g, X(CORE), Y(CORE), 9, c); bracket(g, X(CORE), Y(CORE), 6, c); g.strokeStyle = al(GOLD, .9); g.lineWidth = 1; g.strokeRect(X({ x: -44 }), Y({ z: -52 }), 15, 3.4); if (S.scene === 'fight') { for (const e of E) if (e.n > 0) blob(e, e.n, HOT, X, Y); W.forEach((q, j) => { if (q.n <= 0) return; const r = 3 + Math.sqrt(q.n) * .28, a = Math.sin(q.yaw), b = Math.cos(q.yaw), x = X(q), y = Y(q); g.fillStyle = al(j === sel ? WHT : ICE, .95); g.beginPath(); g.moveTo(x + a * r, y + b * r); g.lineTo(x - a * r * .8 + b * r * .75, y - b * r * .8 - a * r * .75); g.lineTo(x - a * r * .35, y - b * r * .35); g.lineTo(x - a * r * .8 - b * r * .75, y - b * r * .8 + a * r * .75); g.fill(); }); } const sY = Y({ z: SHIP }); g.fillStyle = al(WHT, 1); g.beginPath(); g.moveTo(cx, sY - 5); g.lineTo(cx + 3.4, sY + 4); g.lineTo(cx - 3.4, sY + 4); g.fill(); }
    else { const px = cx + rw * .1, r = H2 * .34; g.fillStyle = al(GOLD, .5); g.beginPath(); g.arc(px, cy, r, 0, TAU); g.fill(); ell(px, cy, r, r, GOLD, .9); ell(px, cy, r * 2.1, r * .8, GOLD, .5); ell(px, cy, r * 2.5, r * .95, GOLD, .35); g.fillStyle = al(ICE, .6); for (let i = 0; i < 110; i++) { const a = i * 2.399, q = 3.1 + (i * 37 % 26) * .03; g.fillRect(px + Math.cos(a) * r * q * 1.05, cy + Math.sin(a) * r * q * .42 * 2, 1, 1); } const a = [rx + 14, cy + H2 * .72], b = [px - r * 2.4, cy - H2 * .42], t = S.route ? S.trip : 0; if (S.scene !== 'start') { stroke(g, [a, b], WHT, .8, .8, [3, 3]); gleam(g, ...b, 7, HOT); g.strokeStyle = al(HOT, .9); g.beginPath(); g.arc(...b, 4 + T * 6 % 6, 0, TAU); g.stroke(); } gleam(g, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 7, WHT); } }
  // 右栏：信号频谱，破译前后的峰值不同。推演时换成推演的结果
  if (S.mode === 'plan') P.side(g, rx, mid + 4 * K, rw, ty - 18); else { const deco = S.key === 2, heard = S.scene !== 'start', y = mid + 4 * K, b = y + 16 + (ty - 18 - y) * .42, hh = b - y - 16; head(g, '信号解析', rx, y, rw, ICE, deco ? '口令已破译' : S.key ? '求救信号' : heard ? '未识别' : '静默'); const pk = [[.38, .05, 1], [.71, .025, deco ? .85 : .5], [.55, .02, deco ? .7 : .25]], E0 = u => heard ? pk.reduce((s, [c, d, v]) => s + v * Math.exp(-Math.pow((u - c - Math.sin(T * .7 + c * 9) * .006) / d, 2)), 0) : 0; const n = 106; for (let i = 0; i < n; i++) { const e = E0(i / n), h = 2 + e * hh * .8 + Math.random() * hh * .13; g.fillStyle = al(e > .3 ? GOLD : ICE, .45 + Math.min(.5, e)); g.fillRect(rx + i * rw / n, b - h, rw / n * .6, h); }
    const rows = Math.max(3, Math.floor((ty - 18 - b) / 3)), cn = 66; for (let r = 0; r < rows; r++) for (let i = 0; i < cn; i++) { const e = E0(i / cn + Math.sin(r * .5 - T * 2) * .01), v = e * (.5 + Math.random() * .6) + Math.random() * .16; if (v < .05) continue; g.fillStyle = al(e > .3 ? GOLD : ICE, Math.min(1, v * .75)); g.fillRect(rx + i * rw / cn, b + 3 + r * 3, rw / cn * .85, 2.4); } }
}

/* ---------- 看板上的战场标注：每帧重画 ---------- */
let ptr = null;
function drawHud() {
  const g = View.hud.getContext('2d'), w = BW, h = BH, K = View.K, small = View.narrow, [x0, x1] = View.area(); g.setTransform(View.HS, 0, 0, View.HS, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, w, h); if (!started) return; if (A.on()) A.back(g);
  const low = A.on() ? h - 8 : h - 36; TY.clear(low - 6);   // 下面留给剧情时间轴。标注每帧重新安排，见 type.js 的 note
  const arc = (x, y, r, a, b, c, lw = 1, o = 1) => { g.strokeStyle = al(c, o); g.lineWidth = lw; g.beginPath(); g.arc(x, y, Math.max(1, r), a, b); g.stroke(); };
  // 引线标注：名字在线上，说明在线下。给了 num 就把它当这一屏最大的数字，名字缩成标签
  const lead = (p, dx, dy, t, sub, c = ICE, num) => {
    const l = dx < 0 ? -1 : 1, zn = Z.xl * 1.1, zt = num === undefined ? Z.l : Z.m, zs = Z.s * 1.1, nw = num === undefined ? 0 : width(g, String(num), zn, 600), tw = width(g, t, zt, 600), w = Math.max(tw + (nw && nw + 9 * K), sub ? width(g, sub, zs) : 0), H = nw ? zn * .8 : zt, y = clamp(p.y + dy, 34 + 26 * K + H, h - 54 - (sub ? zs * 1.4 : 0)), x = l < 0 ? Math.max(p.x + dx, x0 + 14 + w) : Math.min(p.x + dx, x1 - 14 - w), X = l < 0 ? x - w : x, q = g.createLinearGradient(X - 16, 0, X + w + 30, 0);
    q.addColorStop(0, 'rgba(2,8,14,0)'); q.addColorStop(.12, 'rgba(2,8,14,.66)'); q.addColorStop(.7, 'rgba(2,8,14,.5)'); q.addColorStop(1, 'rgba(2,8,14,0)'); g.globalCompositeOperation = 'source-over'; g.fillStyle = q; g.fillRect(X - 16, y - H - 12, w + 46, H + 20 + (sub ? zs * 1.4 : 0)); g.globalCompositeOperation = 'lighter';
    stroke(g, [[p.x + dx * .25, p.y + (y - p.y) * .25], [x, y], [x + l * w, y]], c, .85, 1); T_(g, t, X, y - 7, zt, nw ? WHT : c, nw ? .9 : 1, 'left', 600); if (nw) T_(g, String(num), X + tw + 9 * K, y - 7, zn, c, 1, 'left', 600); if (sub) T_(g, sub, X, y + zs * 1.22, zs, WHT, .88); TY.block(X - 6, y - H - 10, w + 12, H + 14 + (sub ? zs * 1.4 : 0));
  };
  const poly = (ps, c, lw, dash, o = 1) => { g.strokeStyle = al(c, o); g.lineWidth = lw; g.setLineDash(dash || []); g.lineDashOffset = -T * 26; g.beginPath(); let on = 0; for (const q of ps) { const p = View.at(q); if (!p.front) { on = 0; continue; } on ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y); on = 1; } g.stroke(); g.setLineDash([]); };
  const diamond = (x, y, r, c, o = .95) => stroke(g, [[x, y - r], [x + r, y], [x, y + r], [x - r, y], [x, y - r]], c, o, 1.1);
  g.globalCompositeOperation = 'lighter';
  // 行星外的刻度环，与行星环同一倾角
  { const q = View.planetAt(), cs = Math.cos(-.235), sn = Math.sin(-.235), dimR = V.on() ? 0 : war() || S.tuning ? .35 : S.mode === 'belt' ? .5 : 1; if (q && q.r > 4) {
    const el = (r, t) => { const x = Math.cos(t) * r * q.r, y = Math.sin(t) * r * q.r * .335; return [q.x + x * cs - y * sn, q.y + x * sn + y * cs]; }, ring = (r, a, b, c, o, lw, dash) => { const p = []; for (let i = 0; i <= 90; i++) p.push(el(r, a + (b - a) * i / 90)); stroke(g, p, c, o * dimR, lw, dash); };
    ring(2.49, .02, 3.1, ICE, .7, .9); ring(2.49, 3.1, 6.28, ICE, .26, .6, [4, 3]); ring(2.82, .3, 2.7, ICE, .32, .6); ring(2.82, 3.6, 5.8, GOLD, .5, .8); ring(3.2, 0, TAU, ICE, .18, .6, [1, 4]);
    for (const [m, o, lw] of [[0, .36, .5], [1, .8, 1]]) { g.strokeStyle = al(ICE, o * dimR); g.lineWidth = lw; g.beginPath(); for (let i = 0; i < 180; i++) { if ((i % 15 === 0) != m) continue; const t = i * TAU / 180 + T * .004, L = m ? .085 : i % 5 ? .02 : .045, a = el(2.51, t), b = el(2.51 + L, t); g.moveTo(...a); g.lineTo(...b); } g.stroke(); } } }
  g.globalCompositeOperation = 'source-over'; g.drawImage(side, 0, 0, w, h); g.globalCompositeOperation = 'lighter';
  g.save(); g.beginPath(); g.rect(small ? 0 : x0 - 14, 0, (small ? w : x1 - x0 + 28), low); g.clip();
  if (V.on()) V.center(g, x0, x1, K);
  if (S.tuning) drawSignal(g, x0, x1, K);
  const idle = S.mode === 'idle' && !S.tuning && !V.on(), dead = View.guard.visible;
  if (S.scene === 'contact' && !S.tuning) { const p = View.at({ x: -30, y: -6, z: -170 }); for (let i = 0; i < 3; i++) { const k = (T * .5 + i / 3) % 1; arc(p.x, p.y, 4 + k * 38, 0, TAU, HOT, 1.2, 1 - k); } gleam(g, p.x, p.y, 14, GOLD); lead(p, small ? 24 : -46, -52, '未知信号', '每 11 秒重复一次', GOLD); }
  if (idle && !dead && View.flag) { const p = View.at(View.flag.position), [a, b, d] = { open: [35, 8, 4.5], guard: [18, 10, 2.5], strike: [25, 7.5, 3.5] }[S.pos], r = clamp(p.px(a), 26, (x1 - x0) / 2), h = p.px(b), y = p.y - p.px(d); if (p.front) { bracket(g, p.x, y, r, ICE, .8, 1, h); if (!small) note(g, 'fleet', p.x - r, y - h - 8, '望舒号编队', Z.m * .94, WHT, { q: 'left', or: [[p.x + r, y - h - 8, 'right'], [p.x - r, y + h + 6 + Z.m, 'left']] }); } }
  if (S.mode === 'belt') {
    for (const r of View.rocks) if (r.visible && r.userData.bad && r.position.z > (S.scouted ? -190 : -130) && r.position.z < 2) { const p = View.at(r.position), R = Math.max(8, p.px(r.scale.x) * 1.25), k = clamp(1 + r.position.z / 150, 0, 1); arc(p.x, p.y, R, -1.57, -1.57 + TAU * k, HOT, 2); arc(p.x, p.y, R, 0, TAU, HOT, .8, .45); }
    const p = View.at({ x: sx, y: sy, z: -60 }); arc(p.x, p.y, 15, 0, TAU, ICE, .8, .5); arc(p.x, p.y, 15, -1.57, -1.57 + TAU * S.charge / 100, WHT, 2); g.fillStyle = al(WHT, 1); g.fillRect(p.x - 1, p.y - 1, 2, 2); for (const a of [0, 1.571, 3.142, 4.712]) g.fillRect(p.x + Math.cos(a) * 21 - 1, p.y + Math.sin(a) * 21 - 1, 2, 2);
    const bw = Math.min(300, (x1 - x0) * .5), x = (x0 + x1 - bw) / 2, y = 38 + 30 * K, q = g.createLinearGradient(x - 110, 0, x + bw + 110, 0); q.addColorStop(0, 'rgba(2,8,14,0)'); q.addColorStop(.3, 'rgba(2,8,14,.62)'); q.addColorStop(.7, 'rgba(2,8,14,.62)'); q.addColorStop(1, 'rgba(2,8,14,0)');
    g.globalCompositeOperation = 'source-over'; g.fillStyle = q; g.fillRect(x - 110, y - 15 * K, bw + 220, 30 * K); g.globalCompositeOperation = 'lighter'; bar(g, x, y - 3, bw, S.prog, WHT, 7, 50); T_(g, '穿越进度', x - 11, y + 5 * K, Z.s, ICE, .9, 'right', 600); T_(g, Math.round(S.prog * 100) + '%', x + bw + 11, y + 8 * K, Z.l, WHT, 1, 'left', 600);
  }
  if (dead) {
    const p = View.at(View.guard.position), r = p.px(12), f = war(), c = S.scene === 'peace' ? ICE : f || S.sus > 66 ? HOT : GOLD, v = f ? S.foe : S.sus;
    if (S.mode !== 'idle') { TY.block(p.x - r * 1.2, p.y - r * 1.2, r * 2.4, r * 2.4); arc(p.x, p.y, r, -1.57, 4.72, c, .8, .3); arc(p.x, p.y, r, -1.57, -1.57 + TAU * v / 100, c, 3); diamond(p.x, p.y, r * 1.5, c, .55); lead(p, r * (small ? f ? .5 : -.8 : 1.7), -r * (f ? small ? 1.7 : .9 : 1.3), f ? '核心装甲' : '敌意', f ? small ? '' : `护卫机 ${Math.round(E.reduce((a, e) => a + e.n, 0))} 架` : v > 66 ? '它正在瞄准' : v > 33 ? '它在观察' : '它在放松', c, Math.round(v)); }
    else if (S.scene === 'peace') { diamond(p.x, p.y, r * 1.5, ICE, .8); if (!small) lead(p, r * 1.7, -r * 1.3, '守卫', '炮口已放下', ICE); }
  }
  if (View.wreck.visible && (!small || S.mode === 'idle')) { const p = View.at(View.wreck.position), r = clamp(p.px(20), 20, 70); if (p.front) { bracket(g, p.x, p.y, r, GOLD, .7, 1, r * .5); lead(p, -r * 1.2, -r * .5 - 20, '拾光号', `冷冻舱 ${S.pods} 座有电`, war() ? ICE : GOLD); } }
  P.hud(g); if (S.mode === 'fight') {
    const q = View.at({ x: 0, y: 0, z: SHIP }); TY.block(q.x - 20, q.y - 20, 40, 40);
    for (const q of W) if (q.n > 0) { const p = View.at(q), r = p.px(8.5); TY.block(p.x - r, p.y - r * .72, 2 * r, 1.44 * r); }
    for (const e of E) if (e.n > 0 && e.go) { const p = View.at(e), t = e.to === 'ship' ? { x: 0, y: 0, z: SHIP } : W[e.to]; poly([e, t], HOT, 1, [2, 6], .8); if (!small) note(g, 'e' + E.indexOf(e), p.x + p.px(5) + 3, p.y, String(Math.round(e.n)), Z.m * .94, HOT, { q: 'left' }); }
    W.forEach((q, i) => { if (q.n <= 0) return; const p = View.at(q), on = i === sel, c = on ? WHT : ICE, r = p.px(8.5); if (q.path.length) { poly([q, ...q.path], WHT, on ? 2 : 1.1, [10, 6], .9); const d = View.at(q.path[q.path.length - 1]); diamond(d.x, d.y, 6, WHT); } bracket(g, p.x, p.y, r, c, on ? 1 : .55, on ? 1.6 : .9, r * .72); if (!small || on) note(g, 'w' + i, p.x - r, p.y + r * .72 + Z.m, small || (K > 1.3 && !on) ? WN[i] : `${WN[i]} ${Math.round(q.n)}`, Z.m * .94, c, { q: 'left', drop: !on, max: 2, or: [[p.x + r + 9, p.y + 5, 'left'], [p.x - r - 9, p.y + 5, 'right'], [p.x - r, p.y - r * .72 - 6, 'left'], [p.x - r - 9, p.y - r * .72 + 8 * K, 'right'], [p.x + r + 9, p.y - r * .72 + 8 * K, 'left']] }); });
    if (St.well) for (let i = 0; i < 3; i++) poly(Array.from({ length: 33 }, (_, j) => { const r = 15 * ((i / 3 - T * .4 % .333 + .333) % 1 + .02); return { x: St.well.x + Math.cos(j * .1964) * r, y: 0, z: St.well.z + Math.sin(j * .1964) * r }; }), GOLD, 1.4, null, .8);
    arc(q.x, q.y, 18, 0, TAU, ICE, .8, .4); arc(q.x, q.y, 18, -1.57, -1.57 + TAU * S.charge / 100, S.charge >= 100 ? WHT : GOLD, 2.2); if (aim && S.charge >= 100 && !drag) poly([{ x: 0, y: 0, z: SHIP }, far(aim)], WHT, .9, [2, 5], .6);
  }
  if (drag?.trail) { g.lineCap = 'round'; for (let i = 1; i < drag.trail.length; i++) { const k = i / drag.trail.length; stroke(g, [drag.trail[i - 1], drag.trail[i]], ICE, k * .3, 2 + 9 * k); stroke(g, [drag.trail[i - 1], drag.trail[i]], WHT, k * .9, .6 + 2.4 * k); } g.lineCap = 'butt'; }
  g.restore();
  // 指针落在看板上时的光标
  if (ptr && !paused) { const [x, y] = ptr, c = S.pos === 'strike' ? GOLD : ICE; arc(x, y, 14, T * .7, T * .7 + 4.6, c, .9, .9); arc(x, y, 9, -T, -T + 2.4, WHT, 1.6, .9); g.fillStyle = al(WHT, 1); g.fillRect(x - .8, y - .8, 1.6, 1.6); g.strokeStyle = al(c, .6); g.lineWidth = .7; g.beginPath(); for (let i = 0; i < 24; i++) { const a = i * .2618, R = i % 6 ? 19.5 : 24; g.moveTo(x + Math.cos(a) * 17.5, y + Math.sin(a) * 17.5); g.lineTo(x + Math.cos(a) * R, y + Math.sin(a) * R); } g.stroke(); }
  if (paused) { g.globalCompositeOperation = 'source-over'; g.fillStyle = 'rgba(0,4,10,.72)'; g.fillRect(0, 0, w, h); label(g, '已暂停', (x0 + x1) / 2, h / 2 + 14, 40, WHT, 1, 'center', 500); }
}

/* ---------- 舰长台的三块屏 ---------- */
function drawDesk() {
  const g = View.desk.getContext('2d'); g.setTransform(2, 0, 0, 2, 0, 0); g.globalCompositeOperation = 'source-over'; g.fillStyle = '#02070c'; g.fillRect(0, 0, 1536, 384); if (!started && !MR.on) { View.desk.dirty = true; return; }
  const pos = MR.on ? MR.pos : S.pos, strike = pos === 'strike', col = strike ? GOLD : ICE, bar = (x, y, n, v, c, t) => { label(g, n, x, y, 44, WHT, .95, 'left', 600); label(g, t, x + 440, y + 4, 60, c, 1, 'right', 600); for (let i = 0; i < 26; i++) { g.fillStyle = al(c, i / 26 < v ? .95 : .15); g.fillRect(x + i * 17, y + 22, 11, 50); } };
  for (let i = 0; i < 3; i++) { g.strokeStyle = al(col, .4); g.lineWidth = 3; g.strokeRect(i * 512 + 8, 8, 496, 368); bracket(g, i * 512 + 256, 192, 248, col, 1, 6, 184); }
  if (MR.on) MR.desk(g); else if (!C.desk(g)) { bar(36, 96, '舰体', S.hull / 100, S.hull < 40 ? HOT : ICE, Math.ceil(S.hull) + '%'); bar(36, 262, '护盾', S.shield / 100, S.shield < 25 ? HOT : ICE, Math.round(S.shield) + '%'); }
  Object.keys(PN).forEach((k, i) => { const x = 526 + i * 157, on = pos === k; g.fillStyle = al(on ? col : ICE, on ? .28 : .05); g.fillRect(x, 24, 146, 336); if (on) { g.strokeStyle = al(col, 1); g.lineWidth = 4; g.strokeRect(x, 24, 146, 336); } g.fillStyle = al(on ? WHT : ICE, on ? 1 : .6); for (let j = 0; j < (k === 'strike' ? 15 : 16); j++) { const [a, b] = dots[k](j); g.beginPath(); g.arc(x + 73 + (a - 30) * 2.3, 150 + (b - 30) * 2.7, 5.5, 0, 7); g.fill(); } label(g, PN[k], x + 73, 330, 50, on ? WHT : ICE, on ? 1 : .7, 'center', 600); });
  View.desk.dirty = true;
}

/* ---------- 规则 ---------- */
let spawn = 0, nag = 0, gT = 0, gz = -150, launch = 0, aim = null, drag = null;
const dist = (a, b) => Math.hypot(a.x - b.x, (a.y || 0) - (b.y || 0), a.z - b.z), left = () => W.reduce((a, w) => a + Math.max(0, w.n), 0);
const far = a => { const l = Math.hypot(a.x, a.z - SHIP) || 1; return { x: a.x / l * 110, y: 0, z: SHIP + (a.z - SHIP) / l * 110 }; };
// 一场战斗的全部数据。推演时换成一份拷贝，规则照旧，只是不出声、不画弹道
const real = { get S() { return S; }, get W() { return W; }, get E() { return E; }, get launch() { return launch; }, set launch(v) { launch = v; }, next: () => P.next(), get grit() { return P.grit; }, fx: true };
const war = () => S.mode === 'fight' || S.mode === 'plan';
function hurt(d, big) { const a = Math.min(S.shield, d); S.shield -= a; S.hull = Math.max(0, S.hull - (d - a)); if (big) { S.hits++; View.kick(.4 + d / 45); Snd.hit(); if (!View.calm) $('flash').animate([{ opacity: a < d ? .9 : .4 }, { opacity: 0 }], 500); } }
const lose = k => { S.dr = Math.max(0, Math.round(S.dr - k)); };
const steps = [{ x: -13, y: 2, z: 24 }, { x: 0, y: 5, z: 18 }, { x: 13, y: 2, z: 24 }];
function field() { W = steps.map((p, i) => ({ ...p, n: S.dr * S.split[i], path: [], yaw: Math.PI })); E = [0, 1, 2, 3].map(i => ({ n: 300, a: i * 1.571, x: CORE.x + Math.cos(i * 1.571) * 13, y: 4, z: CORE.z + Math.sin(i * 1.571) * 13, go: false, to: 'ship' })); View.foe.g.forEach((g, i) => { g.n = 300; g.x = CORE.x; g.y = CORE.y; g.z = gz; }); sel = 1; }
let R = null;
// 信号台干扰：冲出来的敌机掉头，下一波也推迟
function jam() { for (const e of E) e.go = false; launch = Math.max(launch, 7); }
// 战术台的全队指令
const goals = k => W.map((w, i) => { if (w.n <= 0) return null; const q = steps[i]; let t = { x: q.x * .8, y: 3, z: q.z + 4 }; if (k === 'core') t = { x: CORE.x + (i - 1) * 7, y: 3, z: CORE.z + 8 }; if (k === 'meet') { const e = E.filter(e => e.n > 0).sort((a, b) => (b.go - a.go) || dist(a, w) - dist(b, w))[0]; if (e) t = { x: e.x + (i - 1) * 3, y: 3, z: e.z }; } return t; });
const wingsGo = k => P.preset(k);
const pace = () => 21 * (.7 + .15 * S.pw.eng);
function fire() {
  if (S.charge < 100 || !(S.mode === 'belt' || S.mode === 'fight')) return; S.charge = 0; Snd.fire(); View.kick(.2);
  if (S.mode === 'belt') S.shots++;
  if (S.mode === 'belt' && S.gunm === 'fan') { View.bolt(V3(sx, sy, -5), V3(sx, sy, -60), 0xd8f8ff, .2); for (const r of View.rocks) if (r.visible && r.position.z < -4 && r.position.z > -80 && Math.hypot(r.position.x - sx, r.position.y - sy) < r.scale.x + 9) { View.bolt(V3(sx, sy, -5), r.position.clone(), 0xffd9a0, .16); View.boom(r.position, 0xffc08a, r.scale.x * 2.2); r.visible = false; Snd.hit(); } return; }
  if (S.mode === 'belt') {
    const r = View.rocks.filter(r => r.visible && r.position.z < -8 && Math.hypot(r.position.x - sx, r.position.y - sy) < r.scale.x + 5).sort((a, b) => b.position.z - a.position.z)[0], to = r ? r.position.clone() : V3(sx, sy, -200);
    for (const k of [-3, 0, 3]) View.bolt(V3(sx + k, sy, -5), to, 0xd8f8ff, .16, k ? null : () => { if (r && r.visible) { View.boom(r.position, 0xffc08a, r.scale.x * 2.6); r.visible = false; Snd.hit(); } }); return;
  }
  if (shoot(real, aim || CORE)) line('凯德', '主炮扫到了我们自己的编队！开火前先把线路让出来。');
}
// 主炮命中的结算，返回有没有打中自己人
function shoot(w0, aim) {
  const { S, W, E, fx } = w0; if (S.gunm === 'fan') { const a = aim; if (fx) for (let i = 0; i < 7; i++) View.bolt(V3(0, 0, SHIP - 4), V3(a.x + Math.cos(i * .9) * i * 1.6, 3, a.z + Math.sin(i * .9) * i * 1.6), 0xffd9a0, .3); for (const e of E) if (e.n > 0 && Math.hypot(e.x - a.x, e.z - a.z) < 17) { e.n *= .62; if (fx) View.boom(V3(e.x, e.y, e.z), 0xff8a4a, 6); } if (Math.hypot(CORE.x - a.x, CORE.z - a.z) < 17) { S.foe = Math.max(0, S.foe - 9); if (fx) Snd.hit(); } return false; }
  // 贯穿：一条直线打到底，线上的自己人也会被打中
  const a = { x: 0, z: SHIP }, b = far(aim), L = Math.hypot(b.x - a.x, b.z - a.z), off = p => { const k = clamp(((p.x - a.x) * (b.x - a.x) + (p.z - a.z) * (b.z - a.z)) / L / L, 0, 1); return Math.hypot(p.x - a.x - (b.x - a.x) * k, p.z - a.z - (b.z - a.z) * k); };
  if (fx) View.beam(V3(0, 0, SHIP - 4), V3(b.x, 1, b.z)); let own = false; for (const e of E) if (e.n > 0 && off(e) < 7) { e.n *= .4; if (fx) View.boom(V3(e.x, e.y, e.z), 0xff8a4a, 7); } for (const w of W) if (w.n > 0 && off(w) < 5 && Math.hypot(w.x, w.z - SHIP) > 9) { const n = w.n; w.n *= A.fixed('own') ? .9 : .55; own = true; if (fx) S.harm.own += n - w.n; }
  if (off(CORE) < 8) { S.foe = Math.max(0, S.foe - 20); if (fx) { View.boom(V3(CORE.x, CORE.y, CORE.z), 0xffb27a, 9); Snd.hit(); } } return own;
}
// 护盾、损管和主炮蓄能
function recover(w, dt) {
  const S = w.S, belt = S.mode === 'belt', fight = !belt && war(); S.shield = clamp(S.shield + (S.pos === 'guard' ? 3.2 : 2) * S.pw.shield / 2 * R.shield() * dt, 0, 100); if (fight) S.hull = Math.min(100, S.hull + R.mend() * dt);
  if (belt || fight) S.charge = clamp(S.charge + (belt ? 24 : 8.5) * (S.pos === 'strike' ? 1.3 : 1) * (.5 + .25 * S.pw.gun) * R.charge() * dt, 0, 100);
}
function sim(dt) {
  recover(real, dt);
  const belt = S.mode === 'belt', fight = S.mode === 'fight', en = .7 + .15 * S.pw.eng, k = clamp(3.4 * en * dt, 0, 1), vm = 23 * en * dt;
  px += clamp(((belt ? tx * RX : 0) - px) * k, -vm, vm); py += clamp(((belt ? ty * RY : 0) - py) * k, -vm, vm);
  const front = ['guard', 'fight', 'peace'].includes(S.scene); sz += ((front ? SHIP : 0) - sz) * Math.min(1, dt * .9); sx = px; sy = py;
  flow += ((belt ? 58 * R.belt() : S.cruise ? 24 : front ? 1 : 6) - flow) * Math.min(1, dt * 1.2);

  if (belt) {
    S.prog = Math.min(1, S.prog + .034 * R.belt() * dt); S.trip = S.prog; spawn -= dt;
    if (spawn <= 0 && S.prog < .92) { spawn = (rnd(.34, .64) - S.prog * .12) * R.rocks() / R.belt(); const r = View.rocks.find(r => !r.visible); if (r) { const at = Math.random() < .5; r.scale.setScalar(rnd(1.3, 3.8)); r.position.set(at ? sx + rnd(-3, 3) : rnd(-32, 32), at ? sy + rnd(-2, 2) : rnd(-16, 16), -230); r.userData = { sx: rnd(-1, 1), sy: rnd(-1, 1) }; r.visible = true; } }
  }
  // 展开时阵形大，容易被擦到；护卫阵形小，主炮蓄能则靠突击
  const wide = { open: 6.5, guard: 3.6, strike: 4.6 }[S.pos];
  for (const r of View.rocks) if (r.visible) { r.position.z += flow * dt; r.position.x += (r.userData.vx || 0) * dt; r.position.y += (r.userData.vy || 0) * dt; r.rotation.x += r.userData.sx * dt; r.rotation.y += r.userData.sy * dt; const d = Math.hypot(r.position.x - sx, r.position.y - sy), z0 = r.position.z - flow * dt; r.userData.bad = d < r.scale.x + wide * .6; if (belt && z0 < 0 && r.position.z >= 0) { if (d < r.scale.x + 1.6) { hurt(9 + r.scale.x * 5, true); lose(46); View.boom(V3(r.position.x, r.position.y, 0), 0xffb080, 3); r.visible = false; } else if (d < r.scale.x + wide) { lose((12 + r.scale.x * 7) * (A.fixed('rock') ? .5 : 1)); Snd.beep(170, .2, .1, 'triangle', 70); } } if (r.position.z > 24) r.visible = false; }

  if (View.guard.visible) { gT += dt; gz += (CORE.z - gz) * Math.min(1, dt * .8); View.guard.position.set(CORE.x + Math.sin(gT * .3) * .8, CORE.y + Math.sin(gT * .5) * .6, gz); View.guard.lookAt(0, 4, SHIP); View.eye(fight ? 0xff4a34 : S.scene === 'peace' ? 0xbff6ff : S.sus > 66 ? 0xff9a5c : 0xfff3dc); }
  if (S.mode === 'stand') {
    S.sus = clamp(S.sus + ({ open: -3, guard: 1.3, strike: 6.5 }[S.pos] + R.calm()) * dt, 0, 100);
    if ((nag -= dt) < 0) { nag = 9; line(...(S.pos === 'strike' ? ['伊莎', '它在读我们的阵形。突击队形只会让它更紧张。'] : S.pos === 'guard' ? ['沈砚', '我们还缩成一团。在它眼里，这是准备挨打，也是准备动手。'] : !S.saw ? (S.saw = 1, ['伊莎', '看清了：它的炮口一直背对残骸。它不是在埋伏，是在守着拾光号。']) : ['凯德', '敌意在下降。我不喜欢这样敞着门，但确实有效。'])); }
  }
  if (fight) { P.step(dt); battle(dt); } if (S.tuning) held = match() >= 92 ? held + dt : 0; V.tick(dt); St.step(dt); Snd.tune(S.tuning, sig.f, me.f); Snd.engine(belt ? 5 : fight ? 4 : 2);
}
function battle(dt, w0 = real) {
  const { S, W, E, fx } = w0, kill = { open: .1, guard: .11, strike: .17 }[S.pos], take = { open: 1, guard: .55, strike: 1.1 }[S.pos] * w0.grit, ship = { x: 0, y: 0, z: SHIP };
  for (const w of W) { let m = pace() * dt; while (m > 0 && w.path.length && w.n > 0) { const p = w.path[0], d = Math.hypot(p.x - w.x, p.z - w.z); w.y += (3 - w.y) * Math.min(1, dt); if (d > .01) w.yaw = Math.atan2(p.x - w.x, p.z - w.z); if (d <= m) { w.x = p.x; w.z = p.z; w.path.shift(); m -= d; } else { w.x += (p.x - w.x) / d * m; w.z += (p.z - w.z) / d * m; m = 0; } } w.hot = false; }
  if ((w0.launch -= dt) <= 0) { const q = w0.next(), L = E.filter(e => e.n > 110 && !e.go).sort((a, b) => b.n - a.n).slice(0, q.twin ? 2 : 1); w0.launch = q.dt; for (const e of L) { e.go = true; const c = W.map((w, i) => [w.n > 0 ? dist(w, CORE) : 1e9, i]).sort((a, b) => a[0] - b[0])[0]; e.to = c[0] < 34 && q.roll < .5 ? c[1] : 'ship'; if (fx) Snd.foe(); } }
  E.forEach((e, i) => { if (e.n <= 0) return; e.a += dt * .3; let t = e.go ? (e.to === 'ship' ? ship : W[e.to]) : { x: CORE.x + Math.cos(e.a) * 13, y: 4 + Math.sin(e.a * 2) * 4, z: CORE.z + Math.sin(e.a) * 13 }; if (e.go && t.n !== undefined && t.n <= 0) { e.to = 'ship'; t = ship; } const d = dist(t, e), m = Math.min((e.hot ? 3 : 9.5) * R.drag(e) * dt, Math.max(0, d - (e.go ? 4 : 0))); if (d > .01) { e.x += (t.x - e.x) / d * m; e.y += ((t.y || 0) - e.y) / d * m; e.z += (t.z - e.z) / d * m; } e.hot = false; if (e.go && e.to === 'ship' && d < 10) { const d = e.n * .034 * R.hit() * dt, a = Math.min(S.shield, d); S.shield -= a; S.hull = Math.max(0, S.hull - (d - a)); e.n -= 16 * dt; e.hot = true; if (fx && Math.random() < dt * 5) { View.bolt(V3(e.x + rnd(-4, 4), e.y + 2, e.z), V3(rnd(-1, 1), 0, SHIP), 0xff7a42, .2); View.kick(.06); } } });
  // 核心活着就会不断造出新的护卫机，所以只守不攻撑不久
  { const e = E.filter(e => !e.go || e.n <= 0).sort((a, b) => a.n - b.n)[0]; if (e && e.n < 300) { if (e.n <= 0) Object.assign(e, { n: 9, go: false, x: CORE.x, y: CORE.y, z: CORE.z }); e.n = Math.min(300, e.n + 26 * dt); } }
  for (const w of W) { if (w.n <= 0) continue; let near = 0; for (const e of E) if (e.n > 0 && dist(w, e) < 13) { const a = w.n, b = e.n; near += b; const l = b * .11 * take * (A.fixed('ram') ? .75 : 1) * dt; w.n -= l; if (fx) S.harm.ram += l; e.n -= a * kill * dt; w.hot = e.hot = true; if (fx && Math.random() < dt * 9) { const f = V3(w.x + rnd(-5, 5), w.y + rnd(-3, 3), w.z + rnd(-5, 5)), t = V3(e.x + rnd(-5, 5), e.y + rnd(-3, 3), e.z + rnd(-5, 5)); Math.random() < .5 ? View.bolt(f, t, 0xd8f8ff, .16) : View.bolt(t, f, 0xff7a42, .16); } }
    if (dist(w, CORE) < 15) { S.foe = Math.max(0, S.foe - w.n * (near > 60 ? .004 : .014) * (S.pos === 'strike' ? 1.3 : 1) / w0.grit * dt); const l = 9 * take * (A.fixed('beam') ? .5 : 1) * dt; w.n -= l; if (fx) S.harm.beam += l; if (fx && Math.random() < dt * 6) View.bolt(V3(w.x + rnd(-4, 4), w.y, w.z + rnd(-4, 4)), V3(CORE.x + rnd(-4, 4), CORE.y + rnd(-4, 4), CORE.z), 0xd8f8ff, .15); } if (w.n < 8) w.n = 0; }
  for (const e of E) if (e.n < 8) e.n = 0; if (!fx) return; S.dr = Math.round(left()); if (W[sel] && W[sel].n <= 0) { const i = W.findIndex(w => w.n > 0); if (i >= 0) sel = i; }
}
// 把规则里的编队交给画面
function stage() {
  const f = war(), O = View.own, F = View.foe, pe = S.scene === 'peace';
  // 平时三支编队围着望舒号列阵，交战时各自在战场上列阵。s 是疏密
  const belt = S.mode === 'belt';
  O.g.forEach((g, i) => { const w = W[i]; g.n = Math.round(w ? w.n : S.dr * S.split[i]); g.form = S.pos; g.ship = !(f && w); g.scout = g.ship && S.pos === 'open' && S.mode === 'idle'; g.k = belt ? .75 : 1;
    if (!g.ship) { g.x = w.x; g.y = w.y; g.z = w.z; g.yaw = w.yaw; g.s = View.SPREAD[S.pos]; return; }
    g.x = sx; g.y = sy; g.z = sz; g.yaw = Math.PI; g.s = (belt ? { open: .5, guard: 6, strike: .55 } : { open: 1, guard: 12, strike: 1.15 })[S.pos]; if (S.pos === 'strike') { const q = belt ? .5 : 1; g.x += (i - 1) * 14 * q; g.y += i === 1 ? 3 * q : 0; g.z -= (i === 1 ? 15 : 7) * q; } });
  // 守卫机平时是围着本体的四道环；交战时结成六角板朝外守着，冲锋时拧成锥
  F.g.forEach((g, i) => { const e = E[i]; if (!e) return; g.n = Math.round(e.n); if (f) { const t = !e.go ? { x: e.x * 2 - CORE.x, z: e.z * 2 - CORE.z } : e.to === 'ship' ? { x: 0, z: SHIP } : W[e.to]; g.x = e.x; g.y = e.y; g.z = e.z; g.form = e.go ? 'drill' : 'plate'; g.s = 1; if (dist(t, e) > 2) g.yaw = Math.atan2(t.x - e.x, t.z - e.z); } else { g.x = CORE.x; g.y = CORE.y; g.z = gz; g.yaw = 0; g.form = 'halo'; g.s = pe ? 17 + i * 2.6 : 12.5 + S.sus * .03 + i * 1.7 - (S.sus > 66 ? 3 : 0); } });
  View.flag.position.set(sx, sy, sz); View.flag.rotation.set((ty * RY - py) * .02, -(tx * RX - px) * (S.mode === 'belt' ? .022 : 0), -(tx * RX - px) * (S.mode === 'belt' ? .05 : 0));
}
const shot = n => { View.cam(...({ map: [0, 0, 0, 60, .1], cruise: [0, 1, -6, 62, .2], signal: [0, 13, -10, 92, .16], route: [4, -4, -30, 92, .3], stand: [0, 0, 2, 92, .22], fight: [0, 0, 1, 110, .54], plan: [0, 0, -3, 118, .86], peace: [0, 0, -6, 88, .2] }[n])); View.planet(...({ map: [900, 0, -200, .1], cruise: [14, -6, -165, 1.45], signal: [96, 0, -210, 1.35], route: [84, -14, -250, 1.6], stand: [66, -4, -240, 1.5], fight: [190, -40, -250, 1.35], plan: [190, -40, -250, 1.35], peace: [40, 0, -220, 1.6] }[n])); };

/* ---------- 剧本 ---------- */
const save = n => { S.scene = n; const c = JSON.parse(JSON.stringify(S)); c.mode = 'idle'; c.tuning = false; window.claude?.hot?.snapshot(() => ({ S: c })); };
async function tune(quit) { if (!S.sigSet) { newSig(); S.sigSet = 1; } S.tuning = true; held = 0; await until(() => held > .9 || quit()); const m = match(), ok = held > .9; S.tuning = false; return ok ? 100 : m; }
const arena = () => { View.wreck.visible = View.guard.visible = true; View.wreck.position.set(-36, 0, -66); View.foe.show(true); View.grid(1); S.cruise = false; S.trip = 1; };
const G = {
  chart: () => A.chart(), visit: () => A.visit(),
  async start() {
    if (!S.begun) { S.begun = 1; S.tech = A.data.kit.slice(); S.days = V.DAYS + ['shuo', 'lian'].filter(k => A.state(k) === 'lit').length; } save('start'); fleet(true); S.cruise = true; shot('cruise'); goal('例行巡航'); await say('沈砚', '主看板已接通，各舱室都在线上。舰长，您现在看到的，就是舰队看到的。'); await say('沈砚', '下面六个席位，点开就能直接指挥。哪个亮了，就是那边在等您的命令。'); await say('洛川', '前方是带环行星“霁”。无人机全部在位，今天很安静。'); if (S.days > V.DAYS) await say('洛川', S.days > V.DAYS + 1 ? '朔和涟的灯都照着来路，我们省下了两天。' : `${A.state('shuo') === 'lit' ? '朔' : '涟'}的灯照着来路，我们省下了一天。`); S.scene = 'contact';
    Snd.key(); await say('伊莎', '很远的地方有个重复信号。不是自然产生的，它在喊话，而且每天都在变弱。'); goal('决定如何处理未知信号');
    const go = [{ t: '先解析信号', h: '花 1 天，弄清对方是谁', v: 0, st: 'signal' }, { t: '直接出发', h: '省时间，但一无所知', v: 1, st: 'nav' }], c = await ask([...go, { t: '上报，继续巡航', h: '按章办事', v: 2, st: 'xo' }]);
    if (c === 0) return G.signal(); if (c === 1) { await say('沈砚', '明白。希望您的直觉是对的。'); V.begin(); return G.map(); }
    await say('沈砚', '总部回电要九天。而那个信号，每天都比前一天弱。'); const d = await ask([...go, { t: '维持原航线', h: '这不是我们的任务', v: 2, st: 'xo' }]); if (d === 0) return G.signal(); if (d === 1) { V.begin(); return G.map(); } return end('pass');
  },
  async signal() {
    save('signal'); shot('signal'); goal('在看板上拖动：左右改疏密，上下改高低'); line('伊莎', '橙色是它，白色是您。让两层波重合，到 92% 我就能锁定。');
    let quit = false; setOrders([{ t: '就用现在的结果', h: '匹配不足可能漏掉内容', st: 'signal', f: () => { quit = true; } }]); S.sigSet = 0; const m = await tune(() => quit); setOrders([]); S.key = m >= 88 ? 2 : m >= 50 ? 1 : 0; S.days--; goal('');
    if (S.key) { Snd.key(); await say('伊莎', '是求救信号。探测舰拾光号，失踪四十一年。船上 23 座冷冻舱，还有电。'); } else await say('伊莎', '噪声太大，我只能确定一件事：那里有电力反应。');
    if (S.key === 2) await say('伊莎', '底下还藏着一层，是三个音的问答口令。我存下来了，也许用得上。'); else if (S.key) await say('伊莎', '底下好像还有一层内容，但没能分离出来。'); V.begin(); return G.map();
  },
  map: () => V.map(), enc: () => V.enc(),
  async belt() {
    save('belt'); shot('cruise'); View.home(); goal('指针到哪里，舰队就到哪里'); if (S.pos === 'open') posture('guard', true); S.dr0 = S.dr; S.shots = 0; line('洛川', `${A.fixed('rock') ? '机库记下的碎石走向用上了，擦碰会轻一些。' : ''}舰队交给您。橙圈是会撞上的石头，绕开，或者按空格齐射击碎。`); tx = ty = 0; S.prog = 0; S.charge = 70; S.mode = 'belt';
    setOrders([{ k: '空格', t: '齐射', h: '击碎正前方的石头', st: 'tactical', f: fire, live: () => ({ off: S.charge < 100, pct: S.charge }) }]); let a = 0;
    await until(() => { View.cam(sx * .6, sy * .6 + .5, -8, 42, .16); if (!a && S.prog > .4) { a = 1; line('老葛', '护卫阵形最窄，不容易擦碰。嫌船不跟手，就在右手边的屏上给引擎加能源。'); } return S.prog >= 1 || S.hull <= 0; });
    setOrders([]); S.mode = 'idle'; A.spend(['rock']); S.harm.rock = S.dr0 - S.dr; S.log.push({ t: `穿过碎石带，剩 ${S.dr} 架无人机` }); if (S.hull <= 0) return end('lost'); shot('cruise'); await say('洛川', S.dr < S.dr0 ? `穿过来了。损失 ${S.dr0 - S.dr} 架，还有 ${S.dr} 架。` : '穿过来了，一架没少。舰长，您以前带过队？'); return G.wreck();
  },
  // 碎石带后面，一架长机掉队。可以花一天去机库查，也可以留到以后
  async wreck() {
    if (S.towed && !A.data.wreck) return G.guard(); if (!S.towed) { S.towed = 1; A.tow(blame({ rock: 30 + S.harm.rock, own: S.shots * 12, ram: 70 })); } save('wreck'); goal('决定要不要停下来查');
    await say('老葛', '有一架长机掉在队尾，刚拖进机库。机翼和机头都破了，我说不准是什么打的。');
    const d = Math.max(0, S.days - 1), lost = Math.max(0, S.pods - V.pods(d)); if (await ask([{ t: '去机库查伤', h: `花 1 天${lost ? `，冷冻舱可能再断 ${lost} 座` : '，信号还等得起'}`, v: 1, st: 'engine' }, { t: '继续前进', h: '伤机留到这趟回来再查', v: 0, st: 'nav' }])) {
      const r = await hangar('刚从碎石带拖回来的长机。点一处伤口，靠近看。'); S.days = d; S.pods -= lost; if (r) S.log.push({ t: r.ok ? `在机库查清了伤机：${HG.CAUSE[r.cause].n}` : '在机库查了伤机，判断错了' });
      if (r?.ok && r.cause === 'ram') await say('伊莎', '这附近有护卫机。它撞开了我们的长机，却没有追上来。更像是在拦路。'); if (lost) await say('伊莎', `多花了一天。冷冻舱又断了 ${lost} 座。`);
    }
    return G.guard();
  },
  async guard() {
    save('guard'); arena(); View.guard.visible = false; View.foe.show(false); goal('接近拾光号'); shot('stand'); View.home(); await say('伊莎', '看到拾光号了。舰首断开，生活舱还亮着灯。');
    gz = -130; S.sus = S.scouted === true ? 45 : 55; S.mode = 'idle'; field(); View.guard.visible = true; View.foe.show(true); View.foe.snap(); if (S.pos === 'open') posture('guard', true); Snd.beep(70, 1.6, .3, 'sine', 45);
    await say('凯德', S.scouted === true ? '静默目标动了，一千二百架护卫机，挡在我们和残骸之间！' : '残骸后面出来一群！一千二百架，没有识别码！'); await say('凯德', '建议切突击阵形，先发制人。'); await say('伊莎', '等等。它没有开火，只是在看我们。'); if (S.flags.qinghe) { S.sus -= 12; await say('沈砚', '“青禾”的轮机员想说句话：他父亲就在拾光号上，说船上那台机器只怕一件事，就是黑。把灯打开。'); } if (S.flags.letter) { S.sus -= 8; await say('伊莎', '我把那封没寄到的信放给它听了。它的炮口，好像低了一点。'); }
    if (S.darkAt === S.node) { S.sus += 10; await say('伊莎', '我们是熄着灯来的。它不喜欢看不清的东西。'); }
    S.mode = 'stand'; nag = 5; goal('它在读你的阵形'); let act = '', tuned = false;
    const menu = () => setOrders([S.key === 2 ? { t: '发送口令', h: '用信号里的三个音应答', st: 'signal', f: () => act = 'key' } : tuned ? { t: '正在解析', h: '在看板上拖动，对齐两层波', st: 'signal', f() { }, live: () => ({ off: true, pct: match() }) } : { t: '当场重解信号', h: '它似乎在等一句应答', st: 'signal', f: async () => { tuned = true; menu(); const m = await tune(() => S.mode !== 'stand'); if (S.mode !== 'stand') return; if (m === 100) { S.key = 2; Snd.key(); line('伊莎', '分离出来了！三个音的口令，随时可以发送。'); menu(); } } }, { t: '全队展开，亮灯', h: '让它看清楚我们是谁', st: 'xo', f: () => { S.path.push('全队展开'); posture('open'); line('沈砚', '全队展开，舷灯全亮。'); nag = 6; }, live: () => ({ off: S.pos === 'open' }) }, ...(S.tech.includes('name') && !S.named ? [{ t: `借用“${S.flags.qinghe ? '青禾' : '拾光号'}”的名字`, h: '只能用一次；被识破，它会更警惕', st: 'signal', f: () => { S.named = 1; S.path.push('借名'); nag = 8; if (S.flags.qinghe) { S.sus = Math.max(1, S.sus - 40); Snd.ok(); line('伊莎', '它认得“青禾”。它的船员名册里，有“青禾”轮机员的父亲。炮口低下去了。'); } else { S.sus = Math.min(99, S.sus + 25); Snd.alarm(); line('伊莎', '它守的就是拾光号。它知道我们在说谎。'); } menu(); } }] : []), ...(S.tech.includes('tide') && !S.waited ? [{ t: '用重力说“等”', h: `它会犹豫；要用掉剩下的 ${S.probes} 枚探针`, st: 'grav', f: () => { S.waited = 1; S.probes = 0; S.sus = Math.max(1, S.sus - 24); S.path.push('用重力说“等”'); nag = 8; Snd.beep(74, 2, .3, 'sine', 80); line('祁遥', '一座半高的峰，停住了。它没学过这个词，可是它停下来看了。'); menu(); }, live: () => ({ off: !S.probes }) }] : []), { t: '抢先开火', h: '不给它机会', st: 'tactical', f: () => act = 'fire' }]);
    menu(); await until(() => act || S.sus <= 0 || S.sus >= 100); setOrders([]);
    if (act === 'key') { S.path.push('发送口令'); S.mode = 'idle'; Snd.key(); await say('沈砚', '口令已发送。'); return G.peace(); } if (S.sus <= 0 && !act) { S.mode = 'idle'; return G.peace(); }
    if (act === 'fire') { S.path.push('抢先开火'); S.foe = 85; Snd.fire(); View.beam(V3(0, 0, SHIP - 4), V3(CORE.x, CORE.y, CORE.z)); View.boom(V3(CORE.x, CORE.y, CORE.z), 0xff9a6a, 12); } return G.fight(act === 'fire');
  },
  async fight(first) {
    save('fight'); arena(); gz = CORE.z; if (!S.fought || !W.length) field(); W.forEach((w, i) => Object.assign(w, steps[i], { path: [] })); S.fought = true; shot('fight'); View.home(); posture('strike', true); aim = { ...CORE }; launch = 4; S.charge = 40; const use = ['ram', 'beam', 'own'].filter(A.fixed); View.guard.position.set(CORE.x, CORE.y, gz); View.guard.lookAt(0, 4, SHIP); View.foe.snap(); let act = '', go = '', warn = 0; P.reset(); for (const k of use) await say('老葛', `机库查出的结论用上了：${HG.CAUSE[k].fix}。`);
    const gunO = { k: '空格', t: '主炮', h: '沿指针方向开火', st: 'tactical', f: fire, live: () => ({ off: S.charge < 100, pct: S.charge }) }, exits = [S.key === 2 ? { k: '2', t: '停火，发送口令', h: '现在停手还来得及', st: 'signal', f: () => act = 'key' } : { k: '2', t: '单方面停火', h: '赌它也会停', st: 'signal', f: () => act = 'cease' }, { k: '3', t: '撤离', h: '保住望舒号', st: 'nav', f: () => act = 'run' }];
    const over = () => { if (!warn && S.hull < 60) { warn = 1; line('老葛', P.phase === 'run' ? '舰体在掉！要改令就趁现在！' : '舰体在掉！调一支编队回来护住我们！'); } return act || S.foe <= 0 || S.hull <= 0; };
    for (let again = false; ;) {
      S.mode = 'plan'; drag = null; go = ''; $('wings').hidden = true; const told = P.round; P.freeze(again); shot('plan'); still(); goal('画出三支编队的路线，虚影会先走一遍');
      line('凯德', !left() ? '三支编队都打光了，只剩主炮。舰长，停火或者撤离吧。' : again ? '时间停住了。从现在的位置重新画，只有这一次。' : told ? P.last : (first ? '命中！它要还击了。' : '它要动手了！') + '我把这一刻停在推演台上。画好路线，看虚影走一遍，再下令。');
      setOrders([{ t: '执行计划', h: '时间恢复', st: 'tactical', f: () => go = 'run' }, ...exits, { k: '4', t: '临场指挥', h: '不推演，随时改道', st: 'xo', f: () => go = 'live' }]); await until(() => go || act); setOrders([]); if (act) break;
      S.path.push(go === 'run' ? '执行计划' : '临场指挥'); S.mode = 'fight'; shot('fight'); lights(S.pos); again = false;
      if (go === 'live') { P.live(); $('wings').hidden = false; goal('从编队划出一条线，它们就会沿线冲过去'); line('凯德', '那就临场打！选一支编队，直接在看板上划出路线。'); setOrders([gunO, ...exits]); await until(over); break; }
      P.run(); goal(`按计划执行，第 ${P.round} 轮`); line('凯德', '全队执行！'); setOrders([gunO, ...exits, { k: '4', t: '紧急改令', h: '每轮只有一次', st: 'tactical', f: () => again = true, live: () => ({ off: !P.redo || P.span - P.t < 2 }) }]); await until(() => over() || P.over || again); setOrders([]);
      if (over()) break; if (!again) { P.last = P.recap(); W.forEach(w => w.path = []); }
    }
    setOrders([]); P.reset(); lights(S.pos); S.mode = 'idle'; drag = null; $('wings').hidden = true; S.pods = Math.max(1, S.pods - 4);
    if (S.hull <= 0) { View.boom(V3(0, 0, SHIP), 0xff8a5a, 10); return end('lost'); } if (act === 'run') { S.path.push('撤离'); View.guard.visible = false; View.foe.show(false); await say('洛川', '全速脱离。它们没有追上来，只是退回了残骸旁边。'); return end('leave'); }
    if (S.foe <= 0) { for (const s of [18, 11, 7]) View.boom(V3(CORE.x, CORE.y, CORE.z), s > 12 ? 0xff8a5a : 0xffffff, s); View.kick(1.2); Snd.hit(); View.guard.visible = false; E.forEach(e => e.n = 0); posture('guard', true); await say('凯德', '核心摧毁。护卫机全部失去动力。'); await say('伊莎', '舰长，我拿到了它的日志。只有一句话，重复了 14975 天：“我还在这里，你们不要怕。”'); return end('win'); }
    if (act === 'key') { S.path.push('停火发送口令'); Snd.key(); await say('沈砚', '口令已发送，全队停火！'); return G.peace(); }
    S.path.push('单方面停火'); posture('open', true); await say('凯德', '全队停火。舰长，下一波我们挡不住的。'); await wait(1); if (S.foe < 60 || E.reduce((a, e) => a + e.n, 0) < 650) { await say('伊莎', '它们也停了。炮口在往下垂。'); return G.peace(); } hurt(130, true); await say('凯德', '它没有停！'); if (S.hull <= 0) return end('lost'); return G.fight();
  },
  async peace() {
    save('peace'); if (!E.length) field(); arena(); gz = CORE.z; shot('peace'); View.home(); posture('open', true); View.foe.tint(0xffdfae); View.grid(.4); goal('与守卫对话'); await say('守卫', S.key === 2 ? '应答正确。四十一年。终于有人记得这句话。' : '阵形展开，灯火全亮。拾光号教过我，朋友是这样靠近的。'); if (S.fought) await say('守卫', '你先开过火，也先停了手。我记录后者。');
    await say('伊莎', `它是拾光号的维护机，一直用自己的能源给冷冻舱供电。还有 ${S.pods} 座活着，全部可以转移。`); await say('守卫', '他们安全之后，我的任务就结束了。请给我下一个命令。'); goal('给守卫一个命令');
    S.fate = await ask([{ t: '跟我们一起回家', h: '带守卫登上望舒号', st: 'xo' }, { t: '你可以休息了', h: '让它安静关机', st: 'engine' }, { t: '留下，当一座灯塔', h: '为后来的船照亮碎石带', st: 'nav' }]); await say('守卫', ['回家。这个词，我需要学习一下。', '谢谢。请替我告诉他们，我没有睡着过。', '明白。我会把灯开着。'][S.fate]); return end('keeper');
  }
};
const ENDS = { keeper: '守灯人', win: '沉默的胜利', leave: '未解的问题', lost: '第二个信号', pass: '按章办事' };
function end(id) {
  A.record('ji', { state: id === 'keeper' && S.fate === 2 ? 'lit' : 'been', note: { keeper: ['带着守卫回了家', '让守卫安静地关了机', '守卫留下，当了一座灯塔'][S.fate || 0], win: '击毁了守卫，救回船员', leave: '撤离，没有弄清它在等什么', lost: '望舒号在这里失去了动力', pass: '收到求救信号，没有去' }[id] });
  if (S.fought) { A.spend(['ram', 'beam', 'own']); const c = id !== 'lost' && blame({ ram: S.harm.ram, beam: S.harm.beam, own: S.harm.own }); if (c) A.tow(c); }
  S.done = true; S.fin = id; S.mode = 'idle'; S.tuning = false; setOrders([]); goal(''); $('log').replaceChildren(); $('wings').hidden = true; const run = waits; let got = []; try { got = JSON.parse(localStorage.getItem('wangshu-ends') || '[]'); if (!got.includes(id)) got.push(id); localStorage.setItem('wangshu-ends', JSON.stringify(got)); } catch (e) { got = [id]; }
  const txt = {
    keeper: [`我们把拾光号的 ${S.pods} 名船员接上了船。其中一位醒来后，第一句话问的是那台维护机。`, ['它现在站在我们的机库里，每隔一小时去看一眼冷冻舱。没有人叫它这么做。', '它关机前把舷灯调到最亮。我让全舰熄灯一分钟。', '离开时，碎石带里亮着一盏灯。此后经过这里的船，都会在航图上看到它。'][S.fate || 0]],
    win: [`我们救回了 ${S.pods} 人。战术上无可挑剔。`, '那台机器守了他们四十一年，最后倒在来救他们的人手里。报告里我写了“威胁已清除”，然后又把这一行划掉了。'], leave: ['望舒号完好，全员平安。我把坐标交给了总部。', '它没有追我们，只是退回残骸旁边。我一直在想，它到底在等我说什么。'],
    lost: ['望舒号失去动力，在黑暗里飘着。全员进入冷冻舱，求救信号已经发出。', '希望收到它的人，愿意停下来听一听。'], pass: ['巡航按计划完成，没有异常。', '第三天，那个信号停了。伊莎没有再提起它，我也没有。']
  }[id];
  const log = V.report(), esc = t => t.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  window.claude?.hot?.snapshot(() => ({}));
  setTimeout(() => {
    if (run !== waits) return; const tow = A.data.wreck && id !== 'lost', saved = { keeper: S.pods, win: S.pods }[id] || 0;
    $('end').innerHTML = `<div><p class="q">舰长日志　望舒号</p><h2>${ENDS[id]}</h2>${txt.map(t => `<p>${t}</p>`).join('')}<dl><div><dt>一路救起</dt><dd>${saved + S.saved} 人</dd></div><div><dt>返航无人机</dt><dd>${S.dr}</dd></div><div><dt>舰体</dt><dd>${Math.round(S.hull)}%</dd></div><div><dt>拾光号</dt><dd>${saved} / 23</dd></div></dl>${log.length ? `<ol>${log.map(l => `<li>${esc(l.t)}${l.truth ? `<span>${esc(l.truth)}</span>` : ''}</li>`).join('')}</ol>` : ''}<ul>${Object.entries(ENDS).map(([k, n]) => `<li class="${got.includes(k) ? 'on' : ''}">${got.includes(k) ? n : '未发现'}</li>`).join('')}</ul><p class="q">${got.length < 5 ? '再次出发时，途中的真相会变，结局也不止这一种。' : '五篇日志，你都写过了。'}</p><button id="again">再次进入</button><button id="chart1" class="alt">星域图</button><button id="listen1" class="alt">去音乐室</button>${tow ? '<button id="tow1" class="alt">去机库查伤机</button>' : ''}</div>`;
    $('end').hidden = false; $('again').onclick = () => { reset(); S.at = 'ji'; G.start(); }; $('chart1').onclick = toChart; $('listen1').onclick = listen; if (tow) $('tow1').onclick = async () => { if (await hangar(S.fought ? '刚从这一战回来的长机。点一处伤口，靠近看。' : '')) $('tow1')?.remove(); else $('tow1')?.focus(); }; $('again').focus({ preventScroll: true });
  }, 1400);
}
// 是什么打伤了长机：按这一趟真实的损失抽一个，损失越多越可能；和上次查过的一样时机会小一些
function blame(harm) { const L = Object.entries(harm).filter(h => h[1] > 1).map(([k, v]) => [k, Math.sqrt(v) * (A.data.cause === k ? .35 : 1)]); let q = Math.random() * L.reduce((a, h) => a + h[1], 0); return (L.find(h => (q -= h[1]) <= 0) || L[0])?.[0]; }
// 进机库查停着的那架伤机，航程停住。离开后把结论记下来，下一战或下一次过碎石带时用掉
async function hangar(text) { for (const k in keys) delete keys[k]; drag = null; C.leave(); const w = A.data.wreck, r = await HG.visit(w.cause, text || (w.old ? '上次巡航带回来的长机，一直没人查清是什么打伤了它。点一处伤口，靠近看。' : '这架长机还等着查。点一处伤口，靠近看。')); if (r) A.settle(r); return r; }
// 到访结束时的日志，内容由星球模块给出
function finish(html) {
  S.done = true; S.mode = 'idle'; setOrders([]); goal(''); $('log').replaceChildren(); window.claude?.hot?.snapshot(() => ({})); const run = waits, at = S.at;
  setTimeout(() => { if (run !== waits) return; $('end').innerHTML = `<div>${html}<button id="chart1">回到星域图</button><button id="again" class="alt">再来一次</button></div>`; $('end').hidden = false; $('chart1').onclick = toChart; $('again').onclick = () => { reset(); S.at = at; G.visit(); }; $('chart1').focus({ preventScroll: true }); }, 900);
}
const toChart = () => { const at = S.at; reset(); if (at) S.at = at === 'shuo' && A.state('lian') !== 'dark' ? 'lian' : at; G.chart(); };
function reset() { story = 0; waits = []; V.reset(); A.reset(); St.reset(); P.reset(); fleet(true); S = fresh(); W = []; E = []; tx = ty = px = py = 0; gz = -150; drag = null; $('end').hidden = true; $('log').replaceChildren(); setOrders([]); View.wreck.visible = View.guard.visible = View.probe.visible = false; View.foe.show(false); View.foe.tint(0xff7d42); View.grid(0); View.home(); View.rocks.forEach(r => r.visible = false); $('wings').hidden = true; posture('open', true); }
const fleet = v => { View.own.show(v); View.flag.visible = v; if (!v) View.home(); };
P = makePlanner({ ...TY, get S() { return S; }, get T() { return T; }, get W() { return W; }, get E() { return E; }, get launch() { return launch; }, get paused() { return paused; }, real, battle, recover, shoot, far, goals, pace, fire, aim: p => { aim = { ...p }; }, WN, ICE, GOLD, HOT, WHT, al, font, label, stroke, gleam, bracket, clamp, Snd });
St = makeStations({ get plan() { return P; }, get S() { return S; }, get T() { return T; }, get orders() { return orders; }, get tool() { return V.tool; }, get ST() { return C.ST; }, get wings() { return W; }, get foes() { return E; }, get pos() { return [sx, sy]; }, get paused() { return paused; }, WHO, ICE, GOLD, HOT, WHT, al, label, stroke, gleam, Snd, line, clamp, give, power: i => C.power(i), refresh: () => V.refresh(), probe: () => V.probe(), canProbe: () => V.canProbe(), sense: () => V.sense(), jam, wingsGo });
R = St.rate;
V = makeVoyage({ ...TY, meter, rate: R, get orders() { return orders; }, get S() { return S; }, get T() { return T; }, get G() { return G; }, ICE, GOLD, HOT, WHT, al, font, stroke, label, bracket, gleam, clamp, say, line, ask, setOrders, until, wait, goal, Snd, give, tune, posture, hurt, lose, shot, save, fleet, end });
A = makeAtlas({ ...TY, get orders() { return orders; }, get S() { return S; }, get T() { return T; }, get G() { return G; }, ICE, GOLD, HOT, WHT, al, font, stroke, label, bracket, gleam, clamp, say, line, setOrders, until, wait, goal, Snd, shot, save, fleet, finish, hangar, dim(l, p) { root.dataset.pos = p; View.light(l); View.mood(p); } });
// 看板归谁画、谁响应：星域图和到访归 atlas.js，其余归 voyage.js
{ const voyage = V, own = ['side', 'center', 'down', 'move', 'up', 'cursor', 'keys', 'tick']; V = Object.create(voyage, Object.fromEntries(own.map(k => [k, { value: (...a) => (A.on() ? A : voyage)[k](...a) }]))); Object.defineProperty(V, 'on', { value: () => A.on() || voyage.on() }); }
C = makeConsoles({ get S() { return S; }, get T() { return T; }, get orders() { return orders; }, get tool() { return V.tool; }, ICE, GOLD, HOT, WHT, al, label, Snd, line, clamp, give, fire, panel: k => St.show(k), get open() { return St.open; } }); S = fresh();
HG = makeHangar({ Snd, calm: View.calm });
const lights = p => { root.dataset.pos = p; View.light({ open: 1, guard: .78, strike: .62 }[p]); View.mood(p); };
const MR = makeMusicRoom({ ICE, GOLD, HOT, WHT, al, label, font, dots, PN, clamp, Music, Snd, lights, closed() { lights(S.pos); if (!started) View.light(.8); else Snd.quiet(false); Snd.hold(paused); } });
let booting = false;
const listen = () => { if (MR.on) return MR.close(); if (booting && !started) return; Snd.init(); Snd.tune(false, 1, 1); drag = null; touch.clear(); C.leave(); MR.open(started && !S.done ? S.pos : 'open'); };
async function boot() {
  if (started || booting) return; booting = true; Snd.init(); Snd.quiet(false); $('m').classList.add('boot'); View.stage(0); View.light(.02); await wait(.7); await Promise.race([View.ready, new Promise(r => setTimeout(r, 15000))]);
  View.stage(1); Snd.beep(60, 2.2, .3, 'sine', 240); await wait(.8); View.stage(2); Snd.beep(520, .12, .06); await wait(.6); View.stage(3); Snd.beep(110, .7, .15, 'sine', 330); await wait(.7);
  started = true; shot('cruise'); posture('open', true); View.stage(4); Snd.key(); await wait(1.2); $('m').className = 'live'; G.chart();
}

/* ---------- 手势与按键 ---------- */
$('go').onclick = boot; $('log').onclick = () => skip = true;
$('pos').onclick = e => { const b = e.target.closest('button'); if (b && started && b.dataset.p !== S.pos) posture(b.dataset.p); };
$('wings').onclick = e => { const b = e.target.closest('button'); if (b) pick(+b.dataset.w); };
const pause = () => { if (!started) return; paused = !paused; $('pause').textContent = paused ? '继续' : '暂停'; Snd.tune(false, 1, 1); Snd.hold(paused); };
addEventListener('visibilitychange', () => Snd.hold(document.hidden || (MR.on ? !MR.playing : paused)));
for (const id of ['listen', 'listen0']) $(id).onclick = listen;
for (const n of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) addEventListener(n, () => { if (started && !Snd.bus()) { Snd.init(); Snd.hold(paused); } else Snd.wake(); }, true);   // 页面更新后直接续玩、或声音被系统停掉时，等下一次操作再出声
$('pause').onclick = pause;
const hqName = () => { $('hq').textContent = View.hq ? '4K 画质' : '标准画质'; }; $('hq').hidden = !View.can4k; $('hq').onclick = () => View.setHq(!View.hq); View.onquality = hqName; hqName(); 
// 按钮上写的是真实状态：声音被浏览器拦住时显示“开声音”，配乐还没取到时显示“载入中”
const sound = () => { const a = Snd.muted || started && Snd.blocked ? '开声音' : '静音', b = Music.label; if ($('mute').textContent !== a) $('mute').textContent = a; if ($('music').textContent !== b) $('music').textContent = b; }; setInterval(sound, 500);
$('mute').onclick = () => { if (Snd.muted || $('mute').textContent === '静音') Snd.mute(); sound(); };
$('music').onclick = () => { Music.toggle(); sound(); };
$('full').onclick = () => { try { const p = document.fullscreenElement ? document.exitFullscreen() : root.requestFullscreen(); p && p.catch(() => { $('full').hidden = true; }); } catch (e) { $('full').hidden = true; } };
const H = $('gl'), touch = new Map(); let pinch = 0;
// 原始像素用于拖动手感，看板坐标用于瞄准和划线
const spot = e => { const r = H.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; return [x, y, r.width, r.height, View.board(x, y)]; };
const deskKey = b => b.desk === 1 ? Object.keys(PN)[clamp(Math.floor((b.dx * 512 - 14) / 157), 0, 2)] : null;
H.addEventListener('contextmenu', e => e.preventDefault());
H.addEventListener('pointerdown', e => {
  if (MR.on) return MR.down(spot(e)[4]); if (!started || paused) return; const [x, y, , , b] = spot(e), dk = deskKey(b); if (e.button !== 2 && C.down(b, x, y, e.pointerType === 'touch')) return; if (dk) { if (dk !== S.pos) posture(dk); return; }
  if (V.down(b, x, y)) { try { H.setPointerCapture(e.pointerId); } catch (_) { } return; }
  touch.set(e.pointerId, [x, y]); try { H.setPointerCapture(e.pointerId); } catch (_) { }
  if (touch.size > 1 || e.button === 2) { drag = { orbit: true, x, y }; pinch = 0; return; }
  if (S.mode === 'plan' && b.on && P.sel === 3) { drag = { gun: true }; return move(e); }
  if (S.mode === 'fight' && P.phase === 'run') { if (b.on) { Snd.beep(150, .16, .1, 'square', 110); line('凯德', P.redo ? '路线已经锁定。真要改，用那一次紧急改令。' : '路线锁定，改令也用过了。撑到这一轮结束。'); } return; }
  if (war()) { if (!b.on) return; const lim = 38 * View.K; let c = lim; W.forEach((q, i) => { if (q.n <= 0) return; const p = View.at(q), d = Math.hypot(p.x - b.x, p.y - b.y); if (d < c) { c = d; S.mode === 'plan' ? P.choose(i) : sel = i; } }); const sel1 = S.mode === 'plan' ? P.sel : sel; drag = { path: [], trail: [[b.x, b.y]], w: sel1, near: c < lim, sx: x, sy: y }; Snd.tick(); }
  else drag = S.mode === 'belt' ? { lead: true } : S.tuning ? { tune: true, x, y } : { orbit: true, x, y };
  move(e);
});
const send = (i, p) => { if (!W[i]) return; if (S.mode === 'plan') P.route(i, p.slice()); else W[i].path = p.slice(); };
function move(e) {
  const [x, y, w, h, b] = spot(e), [x0, x1] = View.area(); mx = clamp(x / w * 2 - 1, -1, 1); my = clamp(y / h * 2 - 1, -1, 1); ptr = b.on || drag ? [b.x, b.y] : null; if (MR.on) { H.style.cursor = b.on || b.desk === 1 ? 'pointer' : 'default'; return; } V.move(b, x, y, w, h); if (e.pointerType !== 'touch') started && !drag && !paused ? C.hover(b, x, y) : C.leave(); H.style.cursor = deskKey(b) || C.over ? 'pointer' : b.on && started ? 'none' : 'default'; if (paused) return;
  if (S.mode === 'belt') { tx = clamp(((b.x - x0) / (x1 - x0) - .5) * 2.7, -1, 1); ty = clamp(-(b.y / BH - .46) * 2.7, -1, 1); }
  if (S.mode === 'fight' && !drag && b.on) aim = View.ground(b.x, b.y) || aim;
  if (touch.has(e.pointerId)) { const o = touch.get(e.pointerId); touch.set(e.pointerId, [x, y]); if (touch.size === 2) { const [a, c] = [...touch.values()], d = Math.hypot(a[0] - c[0], a[1] - c[1]); if (pinch) View.zoom(pinch / d); pinch = d; View.orbit(-(x - o[0]) * .003, (y - o[1]) * .003); return; } }
  if (!drag) return;
  if (drag.orbit) { View.orbit(-(x - drag.x) * .005, (y - drag.y) * .004); drag.x = x; drag.y = y; }
  if (drag.tune) { me.f = clamp(me.f + (x - drag.x) / w * 9, 1, 9); me.a = clamp(me.a - (y - drag.y) / h * 1.6, .1, 1.1); drag.x = x; drag.y = y; }
  if (drag.path) { drag.trail.push([b.x, b.y]); if (drag.trail.length > 26) drag.trail.shift(); if (Math.hypot(x - drag.sx, y - drag.sy) < 12) return; const p = View.ground(b.x, b.y), l = drag.path[drag.path.length - 1]; if (p && (!l || Math.hypot(p.x - l.x, p.z - l.z) > 2.5)) { drag.path.push({ x: p.x, z: p.z, y: 3 }); send(drag.w, drag.path); } }
  if (drag.gun) { const p = View.ground(b.x, b.y); if (p) P.setGun(p); }
}
H.addEventListener('pointermove', move); H.addEventListener('pointerleave', e => { if (e.pointerType !== 'touch') C.leave(); if (!drag) ptr = null; });
const lift = e => { V.up(); touch.delete(e.pointerId); if (drag?.path && war()) { const b = spot(e)[4]; if (!drag.path.length && !drag.near && b.on) { const p = View.ground(b.x, b.y); if (p) send(drag.w, [{ x: p.x, z: p.z, y: 3 }]); } if (S.mode === 'plan' ? P.routes[drag.w]?.length : W[drag.w]?.path.length) Snd.beep(240, .35, .1, 'sine', 720); } drag = null; pinch = 0; };
H.addEventListener('pointerup', lift); H.addEventListener('pointercancel', lift);
H.addEventListener('wheel', e => { e.preventDefault(); if (started && !MR.on && !V.on()) View.zoom(Math.exp(e.deltaY * .001)); }, { passive: false });
const keys = {};
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return; const c = e.code; if (HG.on) return c === 'KeyM' ? $('hg-mute').click() : HG.key(e); if (MR.on && c !== 'KeyM') return MR.key(e); if (c === 'KeyL' && !e.repeat) return listen(); if (c.startsWith('Arrow')) { e.preventDefault(); if (/Left|Right/.test(c) && !e.repeat && started && !paused && A.arrow(c === 'ArrowLeft' ? -1 : 1)) return; keys[c] = 1; return; }
  if (c === 'KeyP') return pause(); if (c === 'KeyM') return $('mute').click(); if (c === 'KeyN') return $('music').click(); if (!started || paused || !$('end').hidden) return;
  if (c === 'Space' && A.on() && A.space()) { e.preventDefault(); return; }
  if (c === 'Space' && (S.mode === 'belt' || S.mode === 'fight')) { e.preventDefault(); fire(); return; } if (c === 'Enter' && e.target.tagName !== 'BUTTON') { skip = true; return; }
  if (e.repeat) return; if (c === 'Escape' && St.open) return St.show(''); if (c === 'BracketLeft' || c === 'BracketRight' || c === 'KeyF') return St.next(c === 'BracketLeft' ? -1 : 1); const z = ['KeyZ', 'KeyX', 'KeyC'].indexOf(c); if (z >= 0) return C.power(z); const n = /^(?:Digit|Numpad)([0-9])$/.exec(c); if (n) return A.digit(+n[1]) || give(n[1] - 1); const i = WK.indexOf(c.slice(3)); if (i >= 0 && war()) return pick(i); if (c === 'KeyR' && S.mode === 'plan') return P.choose(3); const p = { KeyA: 'open', KeyS: 'guard', KeyD: 'strike' }[c]; if (p && p !== S.pos) posture(p);
});
addEventListener('keyup', e => { delete keys[e.code]; }); addEventListener('blur', () => { for (const k in keys) delete keys[k]; });

/* ---------- 主循环 ---------- */
let last = 0, tick = 1; const put = (id, v) => { const e = $(id); if (e.textContent !== v) e.textContent = v; };
function step(dt) {
  if (paused || MR.on || HG.on) return; if (drag?.path && S.mode === 'fight') dt *= .35;   // 划线时战场放慢
  else if (St.open && (S.mode === 'fight' || S.mode === 'belt')) dt *= .4;   // 看面板时也放慢
  T += dt; const k = dt * 1.8, X = (keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0), Y = (keys.ArrowUp ? 1 : 0) - (keys.ArrowDown ? 1 : 0);
  if (X || Y) { if (V.keys(X, Y, dt)) { } else if (S.tuning) { me.f = clamp(me.f + X * dt * 1.2, 1, 9); me.a = clamp(me.a + Y * dt * .25, .1, 1.1); } else if (S.mode === 'belt') { tx = clamp(tx + X * k, -1, 1); ty = clamp(ty + Y * k, -1, 1); } else if (!V.on()) View.orbit(X * dt * .8, Y * dt * .6); }
  if (started && S.mode !== 'plan') { sim(dt); View.move(dt); }   // 推演时连半空的弹道都停住
  for (const w of waits.slice()) if (w.f()) { const i = waits.indexOf(w); if (i >= 0) { waits.splice(i, 1); w.r(); } } return dt;
}
function paint(dt) {
  if (MR.on) return room(dt); if (HG.on) { if ((tick += dt) > .12) { tick = 0; Music.sync(S); } return HG.tick(performance.now(), dt); } stage(); story += (at() - story) * Math.min(1, dt * 1.5); if ((tick += dt) > .12) { tick = 0; drawSide(); drawDesk(); if (started) Music.sync(S); } drawHud(); C.tick(dt, started && !paused && $('end').hidden); St.tick(dt); P.tick(paused ? 0 : dt); View.draw(paused ? 0 : dt, flow, mx, my); put('t-hull', String(Math.ceil(S.hull))); put('t-shield', String(Math.round(S.shield))); put('t-dr', String(S.dr));
  for (const [k, v] of [['hull', S.hull / 100], ['shield', S.shield / 100], ['dr', S.dr / 1200]]) $('b-' + k).style.transform = `scaleX(${v})`;
  if (S.mode === 'fight') document.querySelectorAll('#wings button').forEach((b, i) => { b.setAttribute('aria-pressed', i === sel); const n = Math.round(W[i].n), t = b.firstChild, d = Math.ceil(n / 20); if (t.textContent !== String(n)) t.textContent = n; if (b.dataset.d !== String(d)) { b.dataset.d = d; b.lastChild.innerHTML = Array.from({ length: d }, (_, j) => `<rect x="${j * 6.4}" y="0" width="3.6" height="10"/>`).join(''); } });
  for (const o of orders) if (o.live) { const l = o.live(); o.b.disabled = !!l.off; o.m.style.width = (l.pct || 0) + '%'; }
}
// 音乐室开着时航程停住，只画音符、灯光和舰长台
function room(dt) {
  if ((tick += dt) > .12) { tick = 0; drawDesk(); Music.sync(S); } MR.tick(dt);
  const g = View.hud.getContext('2d'); g.setTransform(View.HS, 0, 0, View.HS, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, BW, BH); MR.hud(g); g.globalCompositeOperation = 'source-over'; C.tick(dt, false); View.draw(dt, 0, mx, my);
}
function loop(t) { const dt = Math.min(.05, (t - last) / 1000 || 0); last = t; const d = step(dt); paint(d || (paused && !MR.on ? 0 : dt)); requestAnimationFrame(loop); }
View.own.show(true); View.own.snap(); View.cam(-8, 0, 0, 50, .12); View.cut(); posture('open', true); View.stage(4); View.light(.8, true); View.planet(18, 6, -160, 1.05); View.cut(); requestAnimationFrame(loop);
window.bridge = { A, HG, blame, P, MR, listen, V, C, G, St, get T() { return T; }, get music() { return Music.now; }, get S() { return S; }, get W() { return W; }, get E() { return E; }, get sig() { return sig; }, get me() { return me; }, get p() { return [sx, sy]; }, CORE, step, paint, stage, get flow() { return flow; }, give, posture, orders: () => orders.map(o => o.t), steer: (x, y) => { tx = x; ty = y; }, send: (i, x, z) => { W[i].path = [{ x, z, y: 3 }]; }, aim: p => { aim = p; } };

// 页面更新后从最近的场景继续
const resume = d => { const n = d?.S?.scene === 'contact' ? 'start' : d?.S?.scene; if (!n || started || booting || !G[n]) return; started = true; $('m').className = 'live'; S = Object.assign(fresh(), d.S); S.pos = PN[S.pos] ? S.pos : 'open'; S.sigSet = 0; View.stage(4); posture(S.pos, true); sz = ['guard', 'fight', 'peace'].includes(n) ? SHIP : 0; if (n === 'fight' || n === 'peace') field(); G[n](); };
if (window.claude?.hot?.ready) window.claude.hot.ready(resume); else resume(window.claude?.hot?.data);
}
