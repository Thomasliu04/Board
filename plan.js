/* 战前推演。交战分成一轮一轮：每轮开始时间静止，舰长给三支编队画路线、定出击顺序、给主炮定一个方向，
   虚影立刻把这一轮走一遍；下令执行后路线锁定，途中只能紧急改令一次。
   虚影用的就是 game.js 里真正的战斗规则（kit.battle），差别只在敌人：这一轮它会怎么出击已经定好（truth），
   推演并不知道，只能猜。情报越多，猜中得越多，几次猜测画出来的虚影也就越集中。 */
window.makePlanner = kit => {
  const { ICE, GOLD, HOT, WHT, al, label, stroke, gleam, bracket, clamp, Snd, Z, T_, fit, head, stat, width, note, block } = kit, TAU = 6.2832, SPAN = 18, STEP = .1, REC = 2, N = 6, W = 480, H = 178;
  const S = () => kit.S, $ = i => document.getElementById(i), el = $('plan'), cv = $('plan-c'), g = cv.getContext('2d'); cv.width = W * 2; cv.height = H * 2;
  const NAME = [...kit.WN, '主炮'], X0 = 78, X1 = 466, LY = 46, LH = 26;
  let on = false, phase = '', round = 0, span = SPAN, t = 0, redo = 1, truth = [], salt = 0, routes = [[], [], []], delay = [0, 0, 0], gun = null, sel = 1, runs = [], sig = '', play = 0, scrub = false, drag = null, sent = [], fired = false, fore = null, grit = 1, last = '', fs = 1, turn = 0;

  /* ---------- 情报：推演有几分把握 ---------- */
  const intel = () => { const s = S(); return [['侦察组看过位置', s.scouted === true], ['听过它的频道', s.heard?.stand === 'guard'], ['看清过炮口', !!s.saw], ['探针已校准', !!s.calib]]; };
  const sure = () => .4 + .14 * intel().filter(i => i[1]).length;
  const hash = (a, b = 0) => { const v = Math.sin(a * 91.7 + b * 47.3 + salt * 13.1) * 43758.5; return v - Math.floor(v); };

  /* ---------- 一轮里敌人的打算。twin：两群一起冲出来；grit：这一轮它守得多紧，决定我方损失和核心受损 ---------- */
  const deal = () => { const j = 1 + Math.floor(Math.random() * 2); truth = Array.from({ length: 8 }, (_, i) => ({ dt: 4.6 + Math.random() * 2.6, roll: Math.random(), twin: i === j })); turn = 0; salt = Math.random() * 900; grit = .7 + Math.random() * .7; };
  const guess = k => truth.map((q, i) => hash(k + 1, i + 1) < sure() ? q : { dt: 4.6 + hash(k + 31, i) * 2.6, roll: hash(k + 61, i), twin: hash(k + 91, i) < .3 });
  const next = () => phase === 'run' ? truth[turn++ % truth.length] : { dt: 6, roll: Math.random(), twin: false };

  // 到时间就放编队出去，主炮充满就朝定好的方向打。真打和虚影共用
  function drive(w, time, out) { routes.forEach((r, i) => { if (!out.sent[i] && r.length && time >= delay[i]) { out.sent[i] = 1; w.W[i].path = r.map(p => ({ ...p })); } }); if (gun && !out.fired && w.S.charge >= 100) { out.fired = time || .01; return true; } }

  function rehearse() {
    const s = S(), acc = sure(), all = []; for (let k = 0; k < N; k++) {
      const q = guess(k); let n = 0; const w = { S: { ...s }, W: kit.W.map(w => ({ ...w, path: [] })), E: kit.E.map(e => ({ ...e })), launch: Math.max(.3, kit.launch + (1 - acc) * 3 * (hash(k + 7, 3) - .5)), next: () => q[n++ % q.length], grit: clamp(grit + (1 - acc) * 1.1 * ((k + hash(k, 5)) / N - .5), .55, 1.6), fx: false }, out = { sent: [], fired: 0 }, F = [], hits = [], was = [0, 0, 0]; let own = false;
      for (let i = 0; i <= span / STEP; i++) {
        const time = i * STEP; if (drive(w, time, out)) { w.S.charge = 0; if (kit.shoot(w, gun)) own = true; } if (i % REC === 0) F.push({ W: w.W.map(a => [a.x, a.z, a.n]), E: w.E.map(e => [e.x, e.z, e.n, e.go]) });
        kit.recover(w, STEP); kit.battle(STEP, w); w.W.forEach((a, j) => { if (a.hot && a.n > 0) { if (time - was[j] > 1.2 || !was[j]) hits.push({ j, time, x: a.x, z: a.z }); was[j] = time; } }); if (w.S.foe <= 0 || w.S.hull <= 0) { while (F.length <= span / STEP / REC) F.push(F[F.length - 1]); break; }
      }
      all.push({ F, hits, own, fired: out.fired, foe: w.S.foe, hull: w.S.hull, dr: w.W.reduce((a, b) => a + Math.max(0, b.n), 0) });
    }
    // 去掉最好和最坏的一次，所以真打有时会落在范围外
    runs = all; const span2 = k => { const v = all.map(r => r[k]).sort((a, b) => a - b); return [v[1], v[N - 2]].map(Math.round); }; fore = { foe: span2('foe'), hull: span2('hull'), dr: span2('dr') };
  }
  const range = ([a, b]) => a === b ? String(a) : `${a} 到 ${b}`;

  /* ---------- 流程 ---------- */
  function reset() { on = false; phase = ''; round = 0; runs = []; drag = null; el.hidden = true; delete document.documentElement.dataset.plan; }
  function freeze(again) {
    // 紧急改令时，还在路上的航线、没出发的编队和没打的那一炮都留着
    const keep = again && { r: routes.map((r, i) => sent[i] ? kit.W[i].path.map(p => ({ ...p })) : r), d: delay.map((v, i) => sent[i] ? 0 : Math.max(0, Math.round((v - t) * 2) / 2)), g: fired ? null : gun };
    on = true; phase = 'plan'; drag = null; play = 0; sig = ''; sent = []; fired = false; if (again) { redo = 0; span = Math.max(9, span - t); } else { round++; redo = 1; span = SPAN; deal(); }
    t = 0; gun = keep ? keep.g : null; delay = keep ? keep.d : [0, 0, 0]; routes = keep ? keep.r : [[], [], []]; if (round === 1 && !again) { routes = [[{ x: -11, y: 3, z: 12 }, { x: -7, y: 3, z: 4 }], [{ x: 14, y: 3, z: 2 }, { x: 15, y: 3, z: -20 }, { x: 4, y: 3, z: -28 }], [{ x: 11, y: 3, z: 14 }]]; delay = [0, 5, 0]; }
    if (!(kit.W[sel]?.n > 0)) sel = Math.max(0, kit.W.findIndex(w => w.n > 0)); el.hidden = false; document.documentElement.dataset.plan = 1; Snd.beep(660, 1.1, .16, 'sine', 70); Snd.beep(1980, .5, .04, 'sine', 990, .1); tick(0);
  }
  function run() { phase = 'run'; t = 0; kit.W.forEach(w => w.path = []); el.hidden = true; delete document.documentElement.dataset.plan; Snd.beep(70, .9, .22, 'sine', 660); Snd.beep(990, .3, .08, 'triangle', 1320, .5); }
  function live() { reset(); on = true; phase = 'live'; }
  function step(dt) { if (phase !== 'run') return; const w = kit.real, out = { sent, fired }; if (drive(w, t, out)) { kit.aim(gun); kit.fire(); } fired = out.fired; t += dt; }
  function recap() { const s = S(), a = Math.round(s.foe), [lo, hi] = fore?.foe || [a, a]; return a < lo - 2 ? `第 ${round} 轮打完，核心只剩 ${a}，比推演的还好。` : a > hi + 2 ? `第 ${round} 轮打完，核心还剩 ${a}。它没有照推演走。` : `第 ${round} 轮打完，核心还剩 ${a}，和推演对上了。`; }

  // 战术台的全队指令：静止时替三支编队画好路线，执行中就当作那一次紧急改令
  function preset(k) {
    const T = kit.goals(k); if (phase === 'plan') { T.forEach((p, i) => { routes[i] = p ? [p] : []; }); delay = k === 'core' ? [0, 1.5, 3] : [0, 0, 0]; sig = ''; return true; }
    if (phase === 'run') { if (!redo) return false; redo = 0; T.forEach((p, i) => { sent[i] = 1; if (p) kit.W[i].path = [p]; }); return true; } T.forEach((p, i) => { if (p) kit.W[i].path = [p]; }); return true;
  }

  /* ---------- 看板上的虚影 ---------- */
  const frame = (r, time) => { const f = clamp(time / STEP / REC, 0, r.F.length - 1), i = Math.floor(f), j = Math.min(r.F.length - 1, i + 1), k = f - i, mix = (a, b) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, a[3]]; return { W: r.F[i].W.map((a, q) => mix(a, r.F[j].W[q])), E: r.F[i].E.map((a, q) => Math.hypot(a[0] - r.F[j].E[q][0], a[1] - r.F[j].E[q][1]) > 12 ? a : mix(a, r.F[j].E[q])) }; };
  const at = (x, z, y = 2) => View.at({ x, y, z });
  // 虚影用的是和真编队同一套阵位，每个小箭头也代表十架；太淡的残影只画点
  function swarm(c, x, z, n, R, col, a, yaw = Math.atan2(-x, 38 - z)) {
    const foe = col === HOT, form = foe ? R > 6 ? 'plate' : 'drill' : S().pos, k = foe ? R / 5.5 : View.SPREAD[form], m = Math.ceil(n / 10), sn = Math.sin(yaw), cs = Math.cos(yaw), put = (u, v, y) => at(x - u * cs + v * sn, z + u * sn + v * cs, y); c.fillStyle = al(col, a);
    for (let i = 0; i < m; i++) { const o = View.slot(form, i, m, k), y = 2 + o.y, p = put(o.x, o.z, y); if (!p.front) continue; if (foe || a < .3) { const s = clamp(p.px(.34), 1, 2.4); c.fillRect(p.x - s / 2, p.y - s / 2, s, s); continue; } const { x: X, z: Z } = o, A = put(X, Z + 1.3, y), L = put(X - 1, Z - .8, y), M = put(X, Z - .35, y), Q = put(X + 1, Z - .8, y); c.beginPath(); c.moveTo(A.x, A.y); c.lineTo(L.x, L.y); c.lineTo(M.x, M.y); c.lineTo(Q.x, Q.y); c.fill(); }
  }
  function ribbon(c, P, col, w, a) { const q = P.map(p => at(...p)).filter(p => p.front).map(p => [p.x, p.y]); if (q.length < 2) return; c.lineCap = c.lineJoin = 'round'; for (const [k, o] of [[w * 7, .05], [w * 3.6, .1], [w * 1.6, .28], [w, .95]]) stroke(c, q, col, o * a, k); c.lineCap = 'butt'; c.lineJoin = 'miter'; }
  function hud(c) {
    if (!runs.length) return; if (phase === 'run') return shadow(c); if (phase !== 'plan') return;
    const nar = View.narrow, r0 = runs[0], now = frame(r0, play), ship = at(0, 38, 0), circle = (r, col, a, w, dash) => stroke(c, Array.from({ length: 65 }, (_, i) => at(Math.sin(i / 64 * TAU) * r, 38 - Math.cos(i / 64 * TAU) * r, 0)).filter(p => p.front).map(p => [p.x, p.y]), col, a, w, dash);
    // 时间的波前：从舰上一圈圈推出去
    for (let i = 1; i < 6; i++) circle(i * 15, ICE, .13, .7, [2, 5]); circle(play / span * 82 + .5, WHT, .3, 1.4); circle(Math.max(.5, play / span * 82 - 2.5), ICE, .12, 4);
    // 敌机：每一次猜测都画，猜得越分散，影子就越虚
    runs.forEach(r => { for (let e = 0; e < 4; e++) { const P = []; r.F.forEach(f => { const q = f.E[e]; if (q[3] && q[2] > 0) P.push([q[0], q[1]]); }); if (P.length > 2) { const q = P.map(p => at(...p)).filter(p => p.front).map(p => [p.x, p.y]); stroke(c, q, HOT, .1, 5); stroke(c, q, HOT, .34, 1.1, [3, 4]); } } const f = frame(r, play); f.E.forEach(q => { if (q[2] > 8) { swarm(c, q[0], q[1], q[2] * (q[3] ? .9 : .4), q[3] ? 5.5 : 7, HOT, q[3] ? .42 : .16); if (q[3]) { const p = at(q[0], q[1]); if (p.front) gleam(c, p.x, p.y, p.px(5), HOT, .22); } } }); });
    // 编队和航线先占好位置，名字就不会压在上面
    routes.forEach((R, i) => { const w = kit.W[i], f = now.W[i]; if (!(w?.n > 0)) return; const p = at(f[0], f[1]), r = p.px(8); if (f[2] > 8) block(p.x - r, p.y - r * .7, 2 * r, 1.4 * r); [[w.x, w.z], ...R.map(p => [p.x, p.z])].reduce((a, b) => { const A = at(...a), B = at(...b), n = Math.ceil(Math.hypot(B.x - A.x, B.y - A.y) / 14); for (let j = 0; j <= n; j++) block(A.x + (B.x - A.x) * j / n - 3, A.y + (B.y - A.y) * j / n - 3, 6, 6); return b; }); });
    // 我方：航线、残影、正在走的虚影
    routes.forEach((R, i) => {
      const w = kit.W[i]; if (!(w?.n > 0)) return; const pick = sel === i, P = [[w.x, w.z], ...R.map(p => [p.x, p.z])], col = pick ? WHT : ICE; if (R.length) { ribbon(c, P, col, pick ? 1.9 : 1.3, pick ? 1 : .75); const e = at(...P[P.length - 1]), d = 7; if (e.front) stroke(c, [[e.x, e.y - d], [e.x + d, e.y], [e.x, e.y + d], [e.x - d, e.y], [e.x, e.y - d]], col, 1, 1.5); }
      for (let q = 1.5; q < span; q += 1.5) { const f = frame(r0, q).W[i], b = frame(r0, q - 1.5).W[i]; if (Math.hypot(f[0] - b[0], f[1] - b[1]) > 4 && f[2] > 8) swarm(c, f[0], f[1], f[2], 5, ICE, .13 + .1 * (q < play), Math.atan2(f[0] - b[0], f[1] - b[1])); }
      const f = now.W[i], b = frame(r0, Math.max(0, play - .3)).W[i], n = runs.reduce((a, r) => a + frame(r, play).W[i][2], 0) / N, yaw = Math.hypot(f[0] - b[0], f[1] - b[1]) > .2 ? Math.atan2(f[0] - b[0], f[1] - b[1]) : Math.PI; const p = at(f[0], f[1]); if (n > 8 && p.front) { gleam(c, p.x, p.y, p.px(9), ICE, .4); swarm(c, f[0], f[1], n, 5.6, WHT, .55, yaw); bracket(c, p.x, p.y, p.px(8), col, pick ? 1 : .6, pick ? 1.7 : 1, p.px(8) * .7); if (!nar || pick) { const r = p.px(8); note(c, 'p' + i, p.x + r + 9, p.y + 5, nar || View.K > 1.3 ? NAME[i] : `${NAME[i]} ${Math.round(n)}`, Z.m * .94, col, { q: 'left', drop: !pick, max: 4, or: [[p.x - r - 9, p.y + 5, 'right'], [p.x, p.y + r * .7 + Z.m, 'center'], [p.x, p.y - r * .7 - 6, 'center']] }); } } else if (p.front && n <= 8) note(c, 'p' + i, p.x, p.y, `${NAME[i]} 全损`, Z.m * .94, HOT, { q: 'left' });
    });
    r0.hits.slice(0, 7).forEach(h => { const p = at(h.x, h.z), d = play - h.time; if (!p.front) return; stroke(c, [[p.x - 5, p.y - 5], [p.x + 5, p.y + 5]], GOLD, .8, 1.4); stroke(c, [[p.x + 5, p.y - 5], [p.x - 5, p.y + 5]], GOLD, .8, 1.4); if (d > 0 && d < .9) { c.strokeStyle = al(GOLD, 1 - d / .9); c.lineWidth = 2; c.beginPath(); c.arc(p.x, p.y, 6 + d * 40, 0, TAU); c.stroke(); gleam(c, p.x, p.y, 26, GOLD, 1 - d / .9); } });
    if (gun) { const f = kit.far(gun), q = at(f.x, f.z), d = play - r0.fired, own = runs.some(r => r.own); if (S().gunm === 'fan') { const m = at(gun.x, gun.z), R = m.px(17); c.strokeStyle = al(own ? HOT : GOLD, .8); c.lineWidth = 1.3; c.setLineDash([5, 5]); c.beginPath(); c.ellipse(m.x, m.y, R, R * .5, 0, 0, TAU); c.stroke(); c.setLineDash([]); stroke(c, [[ship.x, ship.y], [m.x, m.y]], GOLD, .5, 1.2, [3, 6]); } else { const L = [[ship.x, ship.y], [q.x, q.y]]; stroke(c, L, own ? HOT : GOLD, .14, 12); stroke(c, L, own ? HOT : GOLD, .9, 1.4, [9, 6]); if (r0.fired && d > 0 && d < .7) { stroke(c, L, WHT, 1 - d / .7, 7); stroke(c, L, GOLD, .5 - d / 1.4, 22); } } const m = { x: ship.x + (q.x - ship.x) * .16, y: ship.y + (q.y - ship.y) * .16 }; note(c, 'gun', m.x + 14, m.y, own ? '主炮会打中自己人' : r0.fired ? `主炮 ${r0.fired.toFixed(0)} 秒开火` : '这一轮充不满', Z.m * .94, own ? HOT : GOLD, { q: 'left' }); }
  }
  // 执行时，预计的位置以淡影同行，一眼看出偏了多少
  function shadow(c) { const f = frame(runs[0], t), [a, b] = View.area(), m = (a + b) / 2, w = Math.min(340, (b - a) * .7), y = View.BH - 56, k = clamp(t / span, 0, 1); block(m - w / 2, y - 10 - Z.l, w, Z.l + 18); f.W.forEach((q, i) => { const w = kit.W[i]; if (!(w?.n > 0) || q[2] < 8) return; const p = at(q[0], q[1]); if (!p.front) return; swarm(c, q[0], q[1], q[2], 5.4, ICE, .28, w.yaw); c.strokeStyle = al(ICE, .5); c.lineWidth = 1; c.setLineDash([3, 4]); c.beginPath(); c.ellipse(p.x, p.y, p.px(7), p.px(7) * .6, 0, 0, TAU); c.stroke(); c.setLineDash([]); if (!sent[i] && routes[i].length) note(c, 'go' + i, p.x, p.y - p.px(7) * .6 - 5, `${Math.max(1, Math.ceil(delay[i] - t))} 秒后出击`, Z.s * 1.08, WHT, { up: 1 }); }); for (let i = 0; i < 54; i++) { c.fillStyle = al(i / 54 < k ? WHT : ICE, i / 54 < k ? .95 : .22); c.fillRect(m - w / 2 + i * w / 54, y, w / 54 * .55, 6); } T_(c, `第 ${round} 轮`, m - w / 2, y - 8, Z.s, ICE, .9, 'left', 600); T_(c, '秒', m + w / 2, y - 8, Z.s, ICE, .9, 'right'); T_(c, String(Math.max(0, Math.ceil(span - t))), m + w / 2 - width(c, '秒', Z.s) - 4, y - 8, Z.l, WHT, 1, 'right', 600); }

  // 看板右栏：推演的结果和依据
  function side(c, x, y, w, y1) {
    const K = View.K, big = Math.min(K, 1.25), s = S(); head(c, '推演结果', x, y, w, ICE, `把握 ${Math.round(sure() * 100)}%`); if (!fore) return; let X = x, Y = 0;
    // 核心最要紧，字最大。亮的一段是推演里最少剩下的，淡的一段是拿不准的
    for (const [n, [a, b], m, col, k, z] of [['核心还剩', fore.foe, 100, HOT, .36, 26], ['舰体', fore.hull, 100, WHT, .27, 19], ['无人机', fore.dr, Math.max(1, s.dr), WHT, .37, 19]]) {
      const W = w * k - 14, l = y + 27 * K, fill = col === HOT ? HOT : ICE; Y = l + 21 * big + 9 * K + 8; stat(c, n, a === b ? a : `${a}–${b}`, '', X, l, z * big, col);
      for (const [u, v, o] of [[0, 1, .16], [0, a / m, .95], [a / m, b / m, .5]]) { c.fillStyle = al(fill, o); c.fillRect(X + W * u, Y, W * (v - u), 6); } X += w * k;
    }
    intel().forEach(([n, ok], i) => { const q = Y + 30 * K + Math.floor(i / 2) * 20 * K, X = x + (i % 2) * w * .52; if (q > y1 + 4) return; c.fillStyle = al(ok ? WHT : ICE, ok ? 1 : .3); c.fillRect(X, q - 8 * K, 6 * K, 6 * K); fit(c, n, X + 12 * K, q, Z.s, w * .5 - 14 * K, ok ? WHT : ICE, ok ? .95 : .55); });
  }

  /* ---------- 时间表：编队的出击顺序 ---------- */
  const tx = v => X0 + (X1 - X0) * v / span, xt = x => clamp((x - X0) / (X1 - X0) * span, 0, span), T = (t, x, y, s = 14, c = WHT, a = 1, q = 'left', w = 500) => label(g, t, x, y, s * fs, c, a, q, w);
  const len = i => { let a = kit.W[i], d = 0; for (const p of routes[i]) { d += Math.hypot(p.x - a.x, p.z - a.z); a = p; } return d / kit.pace(); };
  function draw() {
    g.setTransform(2, 0, 0, 2, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, H); g.globalCompositeOperation = 'lighter'; T(`第 ${round} 轮推演`, 12, 21, 17, WHT, 1, 'left', 600); T(redo ? '拖动横条，改变出击时间' : '紧急改令', X1, 21, 14, redo ? ICE : GOLD, 1, 'right');
    for (let i = 0; i <= span; i++) { const x = tx(i), m = i % 3 === 0; stroke(g, [[x, m ? 31 : 35], [x, 40]], ICE, .6, 1); if (m && i) stroke(g, [[x, 42], [x, LY + 4 * LH - 4]], ICE, .1, 1); }
    NAME.forEach((n, i) => {
      const y = LY + i * LH, w = kit.W[i], dead = i < 3 && !(w?.n > 0), me = sel === i; g.fillStyle = al(me ? ICE : ICE, me ? .2 : .05); g.fillRect(8, y, W - 16, LH - 4); if (me) { g.fillStyle = al(WHT, 1); g.fillRect(8, y, 3, LH - 4); } T(n, 18, y + 16.5, 15, dead ? ICE : WHT, dead ? .4 : 1, 'left', 600); if (dead) return T('已全损', X0 + 6, y + 16, 13, HOT, .8);
      if (i === 3) { const f = runs[0]?.fired; if (!gun) return T(me ? '在看板上点一个方向' : '不预定', X0 + 6, y + 16, 13.5, ICE, .8); g.fillStyle = al(GOLD, .25); g.fillRect(X0, y + 8, tx(f || span) - X0, 6); if (f) { gleam(g, tx(f), y + 11, 13, GOLD); T(`${f.toFixed(0)} 秒开火`, f > span * .6 ? tx(f) - 14 : tx(f) + 14, y + 16, 13.5, GOLD, 1, f > span * .6 ? 'right' : 'left', 600); } else T('这一轮充不满', X0 + 6, y + 16, 13.5, GOLD); if (me) T('再点取消', X1 - 4, y + 16, 13, ICE, .85, 'right'); return; }
      if (!routes[i].length) return T(me ? '在看板上画出路线' : '原地待命', X0 + 6, y + 16, 13.5, ICE, .8); const a = tx(delay[i]), b = Math.max(a + 16, Math.min(X1, tx(delay[i] + len(i)))); g.fillStyle = al(ICE, .14); g.fillRect(b, y + 7, X1 - b, 8); g.fillStyle = al(me ? WHT : ICE, .9); g.fillRect(a, y + 3, b - a, LH - 10); g.fillStyle = al(GOLD, 1); runs[0]?.hits.filter(h => h.j === i).forEach(h => g.fillRect(tx(h.time) - 1.5, y + 2, 3, LH - 8));
      g.globalCompositeOperation = 'source-over'; g.fillStyle = '#03131e'; for (let q = 0; q < 2; q++) g.fillRect(a + 5 + q * 4, y + 7, 2, LH - 18); g.globalCompositeOperation = 'lighter';
    });
    const x = tx(play); g.fillStyle = al(WHT, .9); g.fillRect(x - 1, 30, 2, LY + 4 * LH - 34); g.beginPath(); g.moveTo(x - 6, 27); g.lineTo(x + 6, 27); g.lineTo(x, 36); g.fill();
    if (fore) { const z = View.narrow ? `核心剩 ${range(fore.foe)}，舰体剩 ${range(fore.hull)}，把握 ${Math.round(sure() * 100)}%` : `推演：核心剩 ${range(fore.foe)}，舰体剩 ${range(fore.hull)}`; T(z, 12, H - 9, 14.5, WHT, 1, 'left', 600); }
  }
  const spot = e => [clamp(e.offsetX / cv.clientWidth, 0, 1) * W, clamp(e.offsetY / cv.clientHeight, 0, 1) * H];
  const seek = x => { play = xt(x); scrub = true; };
  cv.addEventListener('pointerdown', e => {
    if (phase !== 'plan' || kit.paused) return; e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (_) { } const [x, y] = spot(e), i = Math.floor((y - LY) / LH); if (y < LY || i > 3) { drag = { seek: 1 }; return seek(x); }
    if (i === 3) { if (sel === 3 && gun) { gun = null; sig = ''; } choose(3); return; } choose(i); const a = tx(delay[i]), b = Math.max(a + 16, tx(delay[i] + len(i))); if (routes[i].length && x > a - 12 && x < b + 12) drag = { i, x, d: delay[i] }; else if (x > X0) { drag = { seek: 1 }; seek(x); }
  });
  cv.addEventListener('pointermove', e => { if (!drag) return; const [x] = spot(e); if (drag.seek) return seek(x); const v = clamp(Math.round((drag.d + (x - drag.x) / (X1 - X0) * span) * 2) / 2, 0, span - 4); if (v !== delay[drag.i]) { delay[drag.i] = v; Snd.tick(); } });
  for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, () => { drag = null; scrub = false; });
  cv.addEventListener('keydown', e => { const d = { ArrowLeft: -.5, ArrowRight: .5 }[e.code], v = { ArrowUp: -1, ArrowDown: 1 }[e.code]; if (d && sel < 3) delay[sel] = clamp(delay[sel] + d, 0, span - 4); if (v) choose((sel + v + 4) % 4); if (d || v) { e.preventDefault(); e.stopPropagation(); } });
  function choose(i) { if (i < 3 && !(kit.W[i]?.n > 0)) return; if (sel !== i) Snd.tick(); sel = i; }

  function tick(dt) {
    if (phase !== 'plan') return; const s = S(), k = JSON.stringify([routes, delay, gun, s.pos, s.pw, s.spd, s.crew, s.gunm, s.over, sure(), span]); if (k !== sig) { sig = k; rehearse(); }
    if (!scrub) { play += dt * 1.35; if (play > span + 1) play = 0; } fs = clamp(W / (cv.clientWidth || W) * .88, 1, 1.32); draw();
  }
  return {
    get on() { return on; }, get phase() { return phase; }, get t() { return t; }, get span() { return span; }, get redo() { return redo; }, get round() { return round; }, get sel() { return sel; }, get fore() { return fore; }, get routes() { return routes; }, get delay() { return delay; }, get gun() { return gun; }, get last() { return last; }, set last(v) { last = v; }, get truth() { return truth; }, get grit() { return phase === 'run' ? grit : 1; }, sure, intel, next,
    reset, freeze, run, live, step, recap, preset, hud, side, tick, choose, get over() { return phase === 'run' && t >= span; },
    route(i, P) { routes[i] = P.slice(0, 60); }, setGun(p) { gun = { x: p.x, z: p.z }; }, setDelay(i, v) { delay[i] = v; }, seek(v) { play = v; scrub = true; }
  };
};
