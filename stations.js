/* 六个船员席位的面板。点一个席位，它上方会投出一块全息面板：上面是这位船员和他的仪器，下面是能下的命令。
   每个席位只管一件事，操作方式也不同：
     signal   监听频段：拖指针找频道，每站只能录一段；交战时对准敌方频率就能干扰
     grav     引力探针：全程三枚，投在前方、碎石里或战场上
     nav      航速：静默、巡航、全速，换的是时间、伤势和隐蔽
     xo       值班：四个班组分到四个舱段
     engine   反应堆：能源分配，过载，焊补
     tactical 编队比例、主炮模式、全队指令
   规则的数值写在这里的 rate 里，由 game.js 和 voyage.js 取用；状态存在 S 的 spd crew split gunm tones probes probed heard heat over jam seed。 */
window.makeStations = kit => {
  const S = () => kit.S, { ICE, GOLD, HOT, WHT, al, label, stroke, gleam, Snd, line, clamp } = kit, TAU = 6.2832, W = 480, H = 236;
  const $ = i => document.getElementById(i), pan = $('pan'), beam = $('beam'), cv = $('pan-c'), g = cv.getContext('2d'); cv.width = W * 2; cv.height = H * 2;
  let open = '', note = '', noteT = 0, sig = '', acts = [], drag = null, hov = null, tune = .5, fs = 1, held = 0, pickN = '', well = null, still = 0;

  /* ---------- 状态与规则数值 ---------- */
  const fresh = () => ({ spd: 'mid', crew: { watch: 1, gun: 1, bay: 1, fix: 1 }, split: [1 / 3, 1 / 3, 1 / 3], gunm: 'line', tones: 0, probes: 3, probed: {}, heard: {}, heat: 0, over: false, jam: 0, seed: Math.floor(Math.random() * 997) });
  const rate = {
    days: c => !c ? 0 : { slow: c + 1, mid: c, fast: c - 1 }[S().spd],                       // 一段航程花几天
    ambush: () => ({ slow: .6, mid: 1, fast: 1.2 })[S().spd],                                // 途中遇袭的伤势
    burn: 10,                                                                                // 全速一段，舰体的损耗
    heal: d => ({ hull: 2 * S().crew.fix * d, dr: 10 * S().crew.bay * d }),                  // 航行时损管班和机库班修好的量
    look: () => S().crew.watch >= 3 ? 1 : 0,                                                 // 瞭望班多给的分析时间
    charge: () => (.85 + .15 * S().crew.gun) * (S().over ? 1.8 : 1) * (fight() ? { slow: 1.3, mid: 1, fast: .6 }[S().spd] : 1),
    shield: () => S().over ? 2.2 : 1,
    hit: () => ({ slow: 1.25, mid: 1, fast: .6 })[S().spd],                                  // 交战时望舒号挨打的伤势
    belt: () => ({ slow: .74, mid: 1, fast: 1.3 })[S().spd],                                 // 碎石带里的速度
    rocks: () => (S().probed.belt ? 1.35 : 1) * (S().flags.gap ? 1.35 : 1),                  // 石头之间的间隔
    calm: () => ({ slow: -1.2, mid: 0, fast: 1.8 })[S().spd],                                // 对峙时守卫的敌意
    mend: () => (S().crew.fix - 1) * .25,
    drag: e => well && Math.hypot(e.x - well.x, e.z - well.z) < 15 ? .2 : 1                  // 引力井里的敌机
  };
  const free = () => kit.orders.length > 0 && !S().done && !S().tuning && !kit.tool && !fight();
  const tell = (who, t, quiet) => { note = t; noteT = 5; if (!quiet && free()) line(who, t); }, no = () => Snd.beep(150, .16, .12, 'square', 110);
  const plan = () => S().mode === 'plan', fight = () => S().mode === 'fight' || plan(), belt = () => S().mode === 'belt', stand = () => S().mode === 'stand', away = () => ['guard', 'fight', 'peace'].includes(S().scene);

  /* ---------- 画图的小工具 ---------- */
  const T = (t, x, y, s = 15, c = WHT, a = 1, q = 'left', w = 500) => label(g, t, x, y, s * fs, c, a, q, w);
  const ring = (x, y, r, c, a = 1, w = 1, a0 = 0, a1 = TAU) => { g.strokeStyle = al(c, a); g.lineWidth = w; g.beginPath(); g.arc(x, y, Math.max(.5, r), a0, a1); g.stroke(); };
  const near = (p, x, y, r) => p && Math.hypot(p[0] - x, p[1] - y) < r, hash = n => { const v = Math.sin(n * 127.1 + S().seed * 3.7) * 43758.5; return v - Math.floor(v); };

  /* ---------- 信号台：监听频段 ---------- */
  const TAPE = {
    tone: { t: '……还在……有人……答……', e: () => `口令的一个音，已有 ${S().tones} / 3`, f(s) { s.tones++; if (s.tones >= 3) { s.key = 2; Snd.key(); return '三个音齐了，这是一句口令！遇到要应答的东西，随时能发。'; } return `录下了一个音。同一个来源，还差 ${3 - s.tones} 个。`; } },
    supply: { t: '货船“远星”：多出来的货运无人机留在航标旁，谁需要谁拿。', e: () => '无人机 +60', f(s) { s.dr = Math.min(1200, s.dr + 60); return '找到“远星”留下的无人机了，六十架，已经收编。'; } },
    gap: { t: '采矿船队：碎石带这两天松得很，中间有条缝。', e: () => '碎石带的石头变少', f(s) { s.flags.gap = 1; return '碎石带中间的缝，我标给洛川了。'; } },
    spare: { t: '修理站自动广播：备用装甲板，过路船只自取。', e: () => '舰体 +12%', f(s) { s.hull = Math.min(100, s.hull + 12); return '装甲板接回来了，老葛正在往上焊。'; } },
    letter: { t: '妈妈，今天我看见了带环的行星。灯都亮着，我不怕黑。', e: () => '一封没有寄到的信', f(s) { s.flags.letter = 1; return '这是四十一年前的录音。我想把它留着，也许有谁也想听。'; } },
    guard: { t: '……体温正常……体温正常……我还在这里……', e: () => '守卫的敌意 -14', f(s) { s.sus = Math.max(1, s.sus - 14); return '它每分钟都在给什么人报体温。舰长，它在照顾人。'; } }
  };
  const loc = () => stand() ? 'stand' : S().node;
  const chans = () => {
    const s = S(), n = loc(), i = ['start', 'calls', 'buoy', 'belt', 'outer', 'stand'].indexOf(n) + 1; if (n === 'stand') return [{ k: 'guard', u: .2 + .6 * hash(41) }];
    const P = ['supply', 'gap', 'spare', 'letter'].filter(k => !Object.values(s.heard).includes(k) || s.heard[n] === k), a = Math.floor(hash(i) * P.length), L = [P[a], P[(a + 1) % P.length]]; if (s.key !== 2 || s.heard[n] === 'tone') L.unshift('tone'); else L.push(P[(a + 2) % P.length]);
    return [...new Set(L)].filter(Boolean).map((k, j) => ({ k, u: .1 + .28 * ((j + Math.floor(hash(i + 9) * 3)) % 3) + .2 * hash(i * 7 + j) }));
  };
  const foeU = () => .5 + .3 * Math.sin(kit.T * .9) + .1 * Math.sin(kit.T * 2.3), clear = c => Math.exp(-(((tune - c.u) / .03) ** 2)), best = () => chans().map(c => ({ ...c, q: clear(c) })).sort((a, b) => b.q - a.q)[0];
  const signal = {
    bio: '能从噪声里听出人的呼吸。左耳总戴着一只旧耳机。',
    draw() {
      const s = S(), f = fight(), L = 16, R = W - 16, w = R - L, C = f ? [{ k: 'foe', u: foeU() }] : chans(), n = 116, base = 118; const E = u => C.reduce((a, c) => a + (c.k === 'tone' ? .62 : .9) * Math.exp(-(((u - c.u) / .02) ** 2)), 0);
      for (let i = 0; i < n; i++) { const u = i / n, e = E(u), h = 3 + e * 76 + Math.random() * 13, on = Math.abs(u - tune) < .03; g.fillStyle = al(f ? HOT : e > .3 ? GOLD : ICE, on ? 1 : .4 + Math.min(.4, e)); g.fillRect(L + u * w, base - h, w / n * .62, h); }
      for (let r = 0; r < 10; r++) for (let i = 0; i < 58; i++) { const u = i / 58, v = E(u + Math.sin(r * .6 - kit.T * 2) * .006) * (.4 + Math.random() * .5) * (1 - r / 13) + Math.random() * .14; if (v > .05) { g.fillStyle = al(f ? HOT : v > .3 ? GOLD : ICE, Math.min(.9, v)); g.fillRect(L + u * w, base + 5 + r * 4, w / 58 * .85, 3); } }
      const X = L + tune * w; g.fillStyle = al(WHT, .1); g.fillRect(X - .03 * w, 14, .06 * w, base + 30); stroke(g, [[X, 12], [X, base + 46]], WHT, 1, 2); g.fillStyle = al(WHT, 1); g.fillRect(X - 7, 8, 14, 7);
      if (f) { const q = plan() ? '时间停着，执行时才能干扰' : s.jam > 0 ? `正在恢复，还要 ${Math.ceil(s.jam)} 秒` : '跟住橙色的峰，压住它们的通讯'; T(q, L, 192, 17, s.jam > 0 ? ICE : WHT, 1, 'left', 600); g.fillStyle = al(ICE, .15); g.fillRect(L, 206, w, 9); g.fillStyle = al(GOLD, 1); g.fillRect(L, 206, w * Math.min(1, held), 9); return; }
      const b = best(), q = b ? b.q : 0, t = q > .06 ? [...TAPE[b.k].t].map((c, i) => hash(i + 60) < q * 1.25 ? c : '·').join('') : '只有噪声。拖动指针，找一个峰。'; T(t, L, 193, 16, q > .8 ? WHT : ICE, .95, 'left', 600); if (q > .8) T(TAPE[b.k].e(), L, 219, 15, GOLD); else T(s.heard[loc()] ? '这一站的磁带已经录过了' : '每到一站，磁带只够录一段', L, 219, 15, ICE, .8);
    },
    down(p) { drag = 1; this.move(p); }, move(p) { if (drag) { tune = clamp((p[0] - 16) / (W - 32), 0, 1); Snd.beep(300 + 900 * tune, .03, .025); } }, key(x) { tune = clamp(tune + x * .01, 0, 1); },
    tick(dt) { const s = S(); if (!fight()) return; if (s.jam <= 0 && Math.abs(tune - foeU()) < .055) { held += dt / .55; if (held >= 1) { held = 0; s.jam = 15; kit.jam(); Snd.key(); tell('伊莎', '压住了！它们听不到命令，冲过来的都掉头了。'); } } else held = Math.max(0, held - dt * 1.5); },
    acts() { const s = S(); if (fight() || s.scene === 'peace') return []; const b = best(), done = s.heard[loc()]; return [{ t: done ? '已经录好一段' : '录下这一段', h: done ? '下一站再听' : b && b.q > .8 ? TAPE[b.k].e() : '先对准一个峰', off: done || !b || b.q <= .8, f() { s.heard[loc()] = b.k; Snd.ok(); tell('伊莎', TAPE[b.k].f(s)); } }]; },
    say: () => fight() ? '它们靠一个频率协同，而且一直在换。' : S().key === 2 ? '口令在我这里，三个音。' : S().tones ? `那句口令，我已经听到 ${S().tones} 个音。` : '那个弱信号底下，好像藏着三个音。'
  };

  /* ---------- 重力台：引力探针 ---------- */
  const SEEK = { calls: ['两个求救信号', 128, 84], buoy: ['第四座浮标', 118, 176], belt: ['碎石带', 316, 92] };
  const grav = {
    bio: '舰上最年轻的人，第一次远航。手绘过两百张星图。',
    draw() {
      const s = S(), cx = 240, cy = 118; if (belt() || fight()) {
        const f = fight(), P = f ? p => [cx + p.x * 3.3, cy + (p.z + 2) * 2.05] : p => [cx + p.x * 6, cy - p.y * 5.4]; g.strokeStyle = al(ICE, .16); g.lineWidth = .7; g.beginPath(); for (let i = -7; i <= 7; i++) { g.moveTo(cx + i * 32, 8); g.lineTo(cx + i * 32, H - 8); } for (let i = -3; i <= 3; i++) { g.moveTo(12, cy + i * 32); g.lineTo(W - 12, cy + i * 32); } g.stroke();
        if (f) { for (const e of kit.foes) if (e.n > 0) { const [x, y] = P(e); gleam(g, x, y, 8 + e.n / 26, HOT); T(String(Math.round(e.n)), x + 12, y - 8, 13, HOT); } kit.wings.forEach(w => { if (w.n > 0) { const [x, y] = P(w); gleam(g, x, y, 7 + w.n / 40, ICE); } }); const [x, y] = P({ x: 0, z: 38 }); stroke(g, [[x, y - 8], [x + 6, y + 6], [x - 6, y + 6], [x, y - 8]], WHT, 1, 1.6); if (well) { const [a, b] = P(well); for (let i = 0; i < 4; i++) ring(a, b, 50 * ((i / 4 - kit.T * .5 % .25 + .25) % 1), GOLD, .8, 1.4); } }
        else { for (const r of View.rocks) if (r.visible && r.position.z < 0) { const [x, y] = P(r.position), k = clamp(1 + r.position.z / 230, 0, 1); ring(x, y, r.scale.x * 6, r.userData.bad ? HOT : ICE, .25 + .75 * k, 1 + k * 1.6); } const [x, y] = P({ x: kit.pos[0], y: kit.pos[1] }); gleam(g, x, y, 12, WHT); ring(x, y, 16, WHT, .9, 1.4); }
        if (hov && !plan()) { ring(...hov, f ? 48 : 58, GOLD, s.probes ? .9 : .3, 1.4); } T(plan() ? '投一枚探针，就能更准地猜到它的动向' : f ? '点一处，那里的敌机会被拖慢' : '点一处，附近的石头会被推开', 14, 24, 15, WHT, .95, 'left', 600); return this.left();
      }
      if (away()) { for (let k = 9; k >= 0; k--) stroke(g, Array.from({ length: 70 }, (_, i) => { const u = i / 69; return [40 + k * 5 + u * 350, 190 - k * 9 - 96 * Math.exp(-(((u - .6) / .07) ** 2)) - 44 * Math.exp(-(((u - .3) / .1) ** 2)) - Math.sin(u * 40 + k + kit.T) * 1.5]; }), k ? ICE : WHT, .9 - k * .08, 1); T('拾光号', 160, 116, 15, GOLD, 1, 'center', 600); T('守卫', 290, 64, 15, HOT, 1, 'center', 600); T('它的质量全压在残骸前面，像一面盾', 14, 24, 15, WHT, .95, 'left', 600); return this.left(); }
      if (s.scene === 'enc') { const a = s.an, on = a?.ev.grav, q = kit.sense(); for (let k = 9; k >= 0; k--) stroke(g, Array.from({ length: 80 }, (_, i) => { const u = i / 79; return [40 + k * 5 + u * 350, 190 - k * 9 - (on ? q.m * 120 * Math.exp(-(((u - q.c) / q.w) ** 2)) : Math.random() * 16) - Math.sin(u * 40 + k + kit.T) * 1.5]; }), k ? ICE : on ? GOLD : WHT, .9 - k * .08, 1); T(on ? '读数已经清楚' : '太远了，全是噪声', 14, 24, 15, on ? GOLD : WHT, 1, 'left', 600); return this.left(); }
      const o = [34, 130]; for (let r = 1; r < 6; r++) ring(...o, r * 74, ICE, .22, .8, -1.1, 1.1); const sw = Math.sin(kit.T * .7) * .75; g.fillStyle = al(ICE, .1); g.beginPath(); g.moveTo(...o); g.arc(...o, 400, sw - .1, sw + .1); g.fill(); gleam(g, ...o, 14, WHT);
      for (const k in SEEK) { const [n, x, y] = SEEK[k], past = s.seen.includes(k), set = s.probed[k], c = set ? GOLD : past ? ICE : WHT; gleam(g, x, y, 12, c, past ? .4 : 1); if (set) for (let i = 0; i < 3; i++) ring(x, y, 34 * ((kit.T * .5 + i / 3) % 1), GOLD, .7); if (pickN === k && !past && !set) { ring(x, y, 20, GOLD, 1, 2); stroke(g, [o, [x, y]], GOLD, .8, 1.2, [5, 5]); } T(n, x + 24, y + 1, 16, c, past ? .55 : 1, 'left', 600); T(set ? '探针已就位' : past ? '已去过' : near(hov, x, y, 60) || pickN === k ? k === 'belt' ? '标出石头，前路更松' : '到达前先测好重力' : '未探测', x + 24, y + 20, 14, c, past ? .5 : .85); }
      this.left();
    },
    left() { const n = S().probes; T('探针', W - 92, H - 12, 15, WHT, .9); for (let i = 0; i < 3; i++) { const x = W - 48 + i * 15, y = H - 17; stroke(g, [[x, y - 6], [x + 5, y], [x, y + 6], [x - 5, y], [x, y - 6]], i < n ? GOLD : ICE, i < n ? 1 : .35, 1.4); if (i < n) gleam(g, x, y, 7, GOLD); } },
    down(p) {
      const s = S(); if (plan()) return; if (belt() || fight()) { if (!s.probes) return no(); s.probes--; Snd.beep(90, .6, .25, 'sine', 40); if (fight()) { well = { x: (p[0] - 240) / 3.3, z: (p[1] - 118) / 2.05 - 2, t: 9 }; tell('祁遥', '引力井张开了，能拖住它们几秒！'); } else { const x = (p[0] - 240) / 6, y = (118 - p[1]) / 5.4; let n = 0; for (const r of View.rocks) if (r.visible && r.position.z < -6 && Math.hypot(r.position.x - x, r.position.y - y) < 10) { const a = Math.atan2(r.position.y - y, r.position.x - x); r.userData.vx = Math.cos(a) * 16; r.userData.vy = Math.sin(a) * 16; n++; } tell('祁遥', n ? `推开了 ${n} 块石头！` : '那里没有石头，白投了一枚。'); } return; }
      if (s.scene === 'enc' || away()) return; for (const k in SEEK) if (near(p, SEEK[k][1] + 40, SEEK[k][2], 78) && !s.seen.includes(k) && !s.probed[k]) { pickN = k; Snd.tick(); }
    },
    key(x) { const s = S(); if (belt() || fight() || away()) return; const L = Object.keys(SEEK).filter(k => !s.seen.includes(k) && !s.probed[k]); if (L.length) pickN = L[(L.indexOf(pickN) + x + L.length) % L.length] || L[0]; },
    acts() {
      const s = S(); if (plan()) return [{ t: s.calib ? '推演已经校准' : '投一枚探针校准推演', h: s.calib ? `把握 ${Math.round(kit.plan.sure() * 100)}%` : '推演的把握 +14%', off: s.calib || !s.probes, f() { s.probes--; s.calib = 1; Snd.beep(320, .7, .14, 'triangle', 90); tell('祁遥', '它的质量在往哪边移，我看得见了。'); } }]; if (belt() || fight() || away()) return []; if (s.scene === 'enc') { const can = kit.canProbe(); return s.an?.ev.grav ? [] : [{ t: '就近投一枚探针', h: '直接读出重力，不花分析时间', off: !can || !s.probes, f() { s.probes--; kit.probe(); } }]; }
      const ok = pickN && !s.seen.includes(pickN) && !s.probed[pickN]; return [{ t: ok ? `向${SEEK[pickN][0]}投放探针` : '先在图上选一个目标', h: ok ? `还剩 ${s.probes} 枚，全程不补充` : '全程只有三枚', off: !ok || !s.probes, f() { s.probes--; s.probed[pickN] = 1; Snd.beep(320, .7, .14, 'triangle', 90); tell('祁遥', pickN === 'belt' ? '探针进了碎石带，石头的轨迹会先传回来。' : '探针先飞过去了。等我们到，重力读数已经在桌上。'); pickN = ''; } }];
    },
    say: () => S().probes ? '探针只有三枚，我舍不得，可是您说投就投。' : '探针用完了。剩下的路，我们自己看。'
  };

  /* ---------- 领航台：车钟 ---------- */
  const SPD = { slow: ['静默', -2.5], mid: ['巡航', -1.571], fast: ['全速', -.64] }, SK = Object.keys(SPD);
  const spdTip = k => fight() ? { slow: '停住不动。主炮蓄能快三成，挨打更重', mid: '保持距离', fast: '不停转向。望舒号少受四成伤，主炮蓄能慢' }[k] : belt() ? { slow: '石头来得慢，穿越也慢', mid: '正常速度', fast: '很快穿过去，石头也更快' }[k] : stand() ? { slow: '引擎熄火。它会更放心', mid: '不远不近', fast: '引擎预热。它会更紧张' }[k] : { slow: '每段多花 1 天，遇袭伤势少四成', mid: '按航图上的天数走', fast: `每段省 1 天，舰体损耗 ${rate.burn}%，遇袭更重` }[k];
  const setSpd = k => { const s = S(); if (s.spd === k) return; if (k === 'fast' && s.hull <= 25) { no(); return tell('洛川', '舰体撑不住全速，先修一修。'); } s.spd = k; Snd.beep(k === 'fast' ? 330 : k === 'slow' ? 160 : 240, .3, .16, 'triangle', k === 'fast' ? 520 : k === 'slow' ? 90 : 260); Snd.beep(1500, .04, .08, 'square'); tell('洛川', { slow: '静默航行。熄掉尾灯。', mid: '恢复巡航。', fast: '全速。大家坐稳。' }[k]); kit.refresh(); };
  const nav = {
    bio: '从不看自动驾驶。口袋里有一枚不走的怀表。', ang: -1.571,
    draw() {
      const s = S(), cx = 240, cy = 190, R = 158; SK.forEach((k, i) => { const a0 = -2.95 + i * .93, on = s.spd === k, c = k === 'fast' ? HOT : k === 'slow' ? ICE : WHT; g.fillStyle = al(c, on ? .3 : .07); g.beginPath(); g.arc(cx, cy, R, a0, a0 + .9); g.arc(cx, cy, 70, a0 + .9, a0, true); g.fill(); ring(cx, cy, R, c, on ? 1 : .4, on ? 3 : 1.2, a0, a0 + .9); const a = a0 + .45; T(SPD[k][0], cx + Math.cos(a) * 129, cy + Math.sin(a) * 129 + 8, 23, on ? WHT : c, on ? 1 : .8, 'center', 600); });
      for (let i = 0; i <= 28; i++) { const a = -2.95 + i * .0987, q = i % 7 ? 6 : 12; stroke(g, [[cx + Math.cos(a) * (R + 5), cy + Math.sin(a) * (R + 5)], [cx + Math.cos(a) * (R + 5 + q), cy + Math.sin(a) * (R + 5 + q)]], ICE, .6, 1); }
      const a = this.ang, x = Math.cos(a), y = Math.sin(a); stroke(g, [[cx - y * 7, cy + x * 7], [cx + x * 104, cy + y * 104], [cx + y * 7, cy - x * 7]], GOLD, 1, 2.4); gleam(g, cx + x * 100, cy + y * 100, 14, GOLD); ring(cx, cy, 17, GOLD, 1, 2.4); ring(cx, cy, 58, ICE, .35, 1, -3.1, -.04);
      const h = hov && this.at(hov), k = h || s.spd; T(spdTip(k), cx, 226, 16, k === s.spd ? WHT : GOLD, 1, 'center', 600);
    },
    at(p) { const x = p[0] - 240, y = p[1] - 190, r = Math.hypot(x, y); if (y > 6 || r > 190 || r < 30) return ''; const a = Math.atan2(y, x); return SK[clamp(Math.floor((a + 2.95) / .93), 0, 2)]; },
    down(p) { const k = this.at(p); if (k) { drag = 1; setSpd(k); } }, move(p) { const k = drag && this.at(p); if (k) setSpd(k); }, key(x) { setSpd(SK[clamp(SK.indexOf(S().spd) + x, 0, 2)]); },
    tick(dt) { this.ang += (SPD[S().spd][1] - this.ang) * Math.min(1, dt * 9); }, acts: () => [],
    say: () => fight() ? '车钟给您，舵在我手里。' : '快一点，慢一点，都是拿别的东西换的。'
  };

  /* ---------- 大副台：值班表 ---------- */
  const BAY = { fix: ['损管', 62, 104], bay: ['机库', 116, 92], gun: ['炮位', 208, 88], watch: ['瞭望', 300, 74] }, BK = Object.keys(BAY), WIDE = { fix: 104, bay: 88, gun: 88, watch: 96 }, LEFT = { fix: 52, bay: 162, gun: 256, watch: 350 };
  const crewTip = { fix: n => fight() ? `舰体每秒 +${(Math.max(0, n - 1) * .25).toFixed(2)}%` : `每航行一天 舰体 +${2 * n}%`, bay: n => fight() ? '交战时帮不上忙' : `每航行一天 +${10 * n} 架`, gun: n => `主炮蓄能 ${Math.round(85 + 15 * n)}%`, watch: n => n >= 3 ? '多一份分析时间' : '满三组，多一份分析时间' };
  const seat = k => Array.from({ length: S().crew[k] }, (_, i) => [LEFT[k] + WIDE[k] / 2 + (i - (S().crew[k] - 1) / 2) * 25, 128]);
  const shift = (from, to) => { const c = S().crew; if (from === to) return; if (c[to] >= 3 || !c[from]) return no(); c[from]--; c[to]++; Snd.beep(420, .08, .12, 'triangle', 560); tell('沈砚', `${BAY[from][0]}一组调往${BAY[to][0]}。${crewTip[to](c[to])}。`); };
  const xo = {
    bio: '跟过三任舰长。记得每个人的生日，从不提自己的。',
    draw() {
      const s = S(), hull = [[30, 92], [46, 74], [150, 66], [330, 66], [446, 80], [474, 116], [446, 152], [330, 166], [150, 166], [46, 158], [30, 140], [30, 92]]; g.fillStyle = al(ICE, .05); g.beginPath(); hull.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.fill(); stroke(g, hull, ICE, .9, 1.6); stroke(g, [[190, 66], [204, 44], [270, 44], [286, 66]], ICE, .8, 1.2); for (const y of [92, 116, 140]) gleam(g, 26, y, 12 + 3 * Math.sin(kit.T * 5 + y), ICE);
      const ov = hov && this.at(hov); BK.forEach((k, i) => { const x = LEFT[k], w = WIDE[k], on = ov === k; g.fillStyle = al(on ? GOLD : ICE, on ? .22 : s.crew[k] ? .12 : .03); g.fillRect(x, 80, w - 6, 72); g.strokeStyle = al(on ? GOLD : ICE, on ? 1 : .5); g.lineWidth = 1; g.strokeRect(x, 80, w - 6, 72); T(BAY[k][0], x + w / 2 - 3, 101, 17, WHT, 1, 'center', 600); });
      BK.forEach(k => { let L = seat(k); if (drag?.from === k) L = L.slice(1); L.forEach(p => this.man(...p)); }); if (drag?.from && hov) this.man(...hov, 1);
      const k = ov || (drag && drag.from) || ''; if (k) { T(`${BAY[k][0]}　${s.crew[k]} 组`, 240, 194, 17, GOLD, 1, 'center', 600); T(crewTip[k](s.crew[k]), 240, 218, 15.5, WHT, 1, 'center'); } else { T('四个班组，拖到要紧的舱段去', 240, 194, 17, WHT, 1, 'center', 600); T('一个舱段最多三组', 240, 218, 15, ICE, .85, 'center'); } T('舰体剖面', 14, 22, 15, ICE, .85); T(fight() ? '战斗部署' : '值班表', W - 14, 22, 15, ICE, .85, 'right');
    },
    man(x, y, up) { g.fillStyle = al(up ? GOLD : WHT, 1); g.beginPath(); g.arc(x, y - 7, 4.6, 0, TAU); g.fill(); g.beginPath(); g.moveTo(x - 7.5, y + 11); g.quadraticCurveTo(x - 7, y - 1, x, y - 1); g.quadraticCurveTo(x + 7, y - 1, x + 7.5, y + 11); g.fill(); },
    at(p) { return p[1] > 60 && p[1] < 172 ? BK.find(k => p[0] >= LEFT[k] - 3 && p[0] < LEFT[k] + WIDE[k] - 3) || '' : ''; },
    down(p) { const k = this.at(p); if (!k) return; drag = { from: S().crew[k] ? k : '', p0: p, k }; }, move() { },
    up(p) { const d = drag, k = this.at(p); if (!d || !d.k) return; if (Math.hypot(p[0] - d.p0[0], p[1] - d.p0[1]) < 9) { const c = S().crew, f = BK.filter(q => q !== d.k && c[q]).sort((a, b) => c[b] - c[a])[0]; if (f) shift(f, d.k); } else if (d.from && k) shift(d.from, k); },
    acts: () => [], say: () => S().saved ? `这一路救起了 ${S().saved} 人。床位还够。` : '全员就位。您说调谁，我去叫。'
  };

  /* ---------- 轮机台：反应堆 ---------- */
  const PW = { shield: '护盾', gun: '主炮', eng: '引擎' }, PK = Object.keys(PW);
  const over = () => { const s = S(); if (!s.over && s.heat > 60) { no(); return tell('老葛', '还烫着呢，等它凉一凉。'); } s.over = !s.over; Snd.beep(s.over ? 80 : 200, .8, .2, 'sawtooth', s.over ? 240 : 60); if (s.over) tell('老葛', '过载！护盾和主炮都快起来了。盯着温度，到顶会伤到船。'); };
  const engine = {
    bio: '在这艘船上住了二十六年，听声音就知道哪颗螺丝松了。',
    draw() {
      const s = S(), cx = 112, cy = 112, h = s.heat / 100, c = h > .7 ? HOT : s.over ? GOLD : ICE; for (let i = 0; i < 26; i++) { const a = i * 2.399 + kit.T * (s.over ? 3 : .7), r = 14 + (i * 13 % 34); gleam(g, cx + Math.cos(a) * r, cy + Math.sin(a) * r * .94, s.over ? 9 : 6, c, .8); } gleam(g, cx, cy, 46 + (s.over ? 14 : 4) * Math.sin(kit.T * (s.over ? 14 : 2)), c, .9);
      ring(cx, cy, 66, ICE, near(hov, cx, cy, 78) ? 1 : .5, near(hov, cx, cy, 78) ? 2.4 : 1.2); for (let i = 0; i < 48; i++) { const a = 2.36 + i * .0982, on = i / 48 < h; stroke(g, [[cx + Math.cos(a) * 75, cy + Math.sin(a) * 75], [cx + Math.cos(a) * 87, cy + Math.sin(a) * 87]], on ? i > 33 ? HOT : GOLD : ICE, on ? 1 : .3, 3); }
      T(`温度 ${Math.round(s.heat)}%`, cx, 212, 16, h > .7 ? HOT : WHT, 1, 'center', 600);
      PK.forEach((k, i) => { const y = 52 + i * 60, on = hov && hov[0] > 220 && Math.abs(hov[1] - y) < 28, col = k === 'gun' ? GOLD : ICE; stroke(g, [[cx + 68, cy + (y - cy) * .35], [216, y], [232, y]], col, .35 + s.pw[k] * .16, 1 + s.pw[k]); if (s.pw[k]) gleam(g, 180 + (kit.T * 40 * (1 + s.pw[k]) + i * 17) % 50, cy + (y - cy) * .85, 6, col); T(PW[k], 240, y + 6, 18, WHT, 1, 'left', 600); for (let j = 0; j < 4; j++) { g.fillStyle = al(col, j < s.pw[k] ? 1 : .14); g.fillRect(290 + j * 32, y - 12, 26, 24); } if (on) { g.strokeStyle = al(WHT, 1); g.lineWidth = 1.4; g.strokeRect(284, y - 18, 134, 36); } T('+', 444, y + 9, 28, on ? WHT : ICE, 1, 'center', 600); });
      T('点一路，加一格', 350, 224, 15, ICE, .85, 'center');
    },
    down(p) { if (near(p, 112, 112, 80)) return over(); if (p[0] > 220) { const i = clamp(Math.round((p[1] - 52) / 60), 0, 2); kit.power(i); } },
    acts() { const s = S(); return [{ t: s.over ? '停止过载' : '反应堆过载', h: s.over ? '温度到顶会伤船' : '护盾、主炮大幅加快，会升温', on: s.over, f: over }, { t: '焊补舰体', h: '拆 60 架无人机，舰体 +12%', off: fight() || s.dr < 160 || s.hull >= 100, f() { s.dr -= 60; s.hull = Math.min(100, s.hull + 12); Snd.beep(1800, .3, .08, 'sawtooth', 700); tell('老葛', '拆了六十架，补上了。心疼归心疼。'); } }]; },
    say: () => S().hull < 50 ? '她在喊疼呢，舰长。' : '她今天心情不错。我是说船。'
  };

  /* ---------- 战术台：编队与主炮 ---------- */
  const VX = [[48, 190], [122, 40], [196, 190]], WN = ['苍鹭', '游隼', '夜鸦'], share = () => { if (!fight()) return S().split; const n = kit.wings.map(w => Math.max(0, w.n)), t = n.reduce((a, b) => a + b, 0) || 1; return n.map(v => v / t); };
  const setSplit = p => { const [a, b, c] = VX, d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]); let u = ((b[1] - c[1]) * (p[0] - c[0]) + (c[0] - b[0]) * (p[1] - c[1])) / d, v = ((c[1] - a[1]) * (p[0] - c[0]) + (a[0] - c[0]) * (p[1] - c[1])) / d, w = 1 - u - v; const q = [u, v, w].map(x => Math.max(.1, x)), t = q[0] + q[1] + q[2]; S().split = q.map(x => x / t); };
  const tactical = {
    bio: '打过四场仗，三场他本来想避免。讨厌被人叫英雄。',
    draw() {
      const s = S(), q = share(), P = [0, 1].map(i => VX.reduce((a, v, j) => a + v[i] * q[j], 0)); g.fillStyle = al(ICE, .06); g.beginPath(); VX.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.fill(); stroke(g, [...VX, VX[0]], ICE, .8, 1.4); for (const t of [.33, .66]) for (let i = 0; i < 3; i++) { const a = VX[i], b = VX[(i + 1) % 3], c = VX[(i + 2) % 3], m = (x, y) => [x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t]; stroke(g, [m(a, b), m(c, b)], ICE, .22, .7); }
      VX.forEach((v, i) => { stroke(g, [P, v], ICE, .15 + q[i] * .8, 1 + q[i] * 5); gleam(g, ...v, 6 + q[i] * 22, ICE); const n = Math.round((fight() ? kit.wings.reduce((a, w) => a + Math.max(0, w.n), 0) : s.dr) * q[i]), up = i === 1; T(WN[i], v[0] + (up ? 20 : 0), v[1] + (up ? -14 : 26), 15, WHT, 1, up ? 'left' : 'center', 600); T(String(n), v[0] + (up ? 60 : 0), v[1] + (up ? -14 : 43), 15, GOLD, 1, up ? 'left' : 'center', 600); }); gleam(g, ...P, 16, GOLD); ring(...P, 11, GOLD, 1, 2.2);
      const x0 = 268, y = 104, line = s.gunm === 'line'; T('主炮', 256, 28, 16, WHT, 1, 'left', 600); T(line ? '贯穿' : '散射', W - 16, 28, 16, GOLD, 1, 'right', 600); const k = kit.T * .8 % 1; stroke(g, [[x0 - 10, y - 12], [x0 + 14, y - 5], [x0 + 14, y + 5], [x0 - 10, y + 12], [x0 - 10, y - 12]], WHT, 1, 1.6);
      if (line) { g.fillStyle = al(GOLD, .16 + .2 * (1 - k)); g.fillRect(x0 + 16, y - 7, 180, 14); stroke(g, [[x0 + 16, y], [x0 + 196, y]], WHT, 1, 2.4); } else for (let i = -3; i <= 3; i++) { stroke(g, [[x0 + 16, y], [x0 + 150, y + i * 19]], GOLD, .5, 1.2); gleam(g, x0 + 16 + 134 * k, y + i * 19 * k, 8, GOLD); } for (const [a, b] of [[330, -34], [382, 0], [408, 40], [440, 0]]) { const hit = line ? !b : a > 340 && a < 420; ring(a, y + b, 10, hit ? HOT : ICE, hit ? 1 : .45, 1.6); }
      const L = belt() || !fight() ? line ? ['一条直线打到底', '线上的自己人也会中弹'] : ['打散瞄准点周围的一片', '不伤自己人，对核心较弱'] : line ? ['一条直线打到底', '开火前让出线路'] : ['打散瞄准点周围的一片', '不伤自己人']; T(L[0], 256, 186, 15, WHT); T(L[1], 256, 207, 15, ICE, .9); if (!fight()) T('拖金点，分配三支编队', 256, 228, 14, ICE, .8);
    },
    down(p) { if (p[0] > 240) return mode(S().gunm === 'line' ? 'fan' : 'line'); if (fight()) return; drag = 1; this.move(p); }, move(p) { if (drag === 1 && !fight()) { setSplit(p); if (!still) { Snd.tick(); still = .12; } } }, key(x) { if (!fight()) { const q = S().split.slice(); q[0] = clamp(q[0] - x * .03, .1, .8); q[2] = clamp(q[2] + x * .03, .1, .8); const t = q[0] + q[1] + q[2]; S().split = q.map(v => v / t); } },
    tick(dt) { still = Math.max(0, still - dt); },
    acts() { const s = S(), m = { t: s.gunm === 'line' ? '主炮改为散射' : '主炮改为贯穿', h: s.gunm === 'line' ? '打一片，不伤自己人' : '打一线，伤害更高', f: () => mode(s.gunm === 'line' ? 'fan' : 'line') }; if (!fight()) return [m]; const o = (t, h, k, l) => ({ t, h, off: kit.plan.phase === 'run' && !kit.plan.redo, f() { if (!kit.wingsGo(k)) return no(); Snd.ok(); tell('凯德', plan() ? '路线替您画好了，看看虚影。' : l); } }); return [o('全队回防', kit.plan.phase === 'run' ? '算作这一轮的紧急改令' : '三支编队护住望舒号', 'home', '全队回防，贴着船身打！'), o('拦截', '各自迎向最近的敌机', 'meet', '各编队，咬住离你最近的！'), o('强攻核心', '全部压向守卫', 'core', '全队，目标核心！'), m]; },
    say: () => fight() ? '下令吧，别等它们先选。' : S().dr < 500 ? '再打一场会很勉强。能谈就谈。' : '枪口朝下，保险开着。这样最好。'
  };
  function mode(m) { S().gunm = m; Snd.beep(700, .06, .1, 'square', 420); tell('凯德', m === 'fan' ? '散射装填。打一片，不伤自己人。' : '贯穿装填。开火前先让出线路。'); }

  const DO = { signal, grav, nav, xo, engine, tactical };

  /* ---------- 面板 ---------- */
  function show(k) {
    if (!k || k === open || S().done) { if (open) Snd.beep(500, .12, .08, 'sine', 180); open = ''; drag = hov = null; pan.hidden = beam.hidden = true; return; }
    open = k; drag = hov = null; note = ''; sig = ''; held = 0; const q = kit.ST[k]; $('pan-n').textContent = q.n; $('pan-w').textContent = `${kit.WHO[q.who]}　${q.who}`; $('pan-b').textContent = DO[k].bio; cv.setAttribute('aria-label', q.n + '的仪器'); pan.dataset.side = ['signal', 'grav', 'nav'].includes(k) ? 'l' : 'r'; pan.hidden = beam.hidden = false; place(); if (!View.calm) { pan.style.animation = 'none'; void pan.offsetWidth; pan.style.animation = ''; } Snd.beep(220, .28, .12, 'sine', 880); Snd.beep(1320, .1, .04, 'sine', 1320, .16); tick(0);
  }
  // 宽屏时面板浮在席位上方，竖屏时贴着底边
  function place() {
    const P = kit.ST[open].p, q = p => View.roomAt(p[0] / 2560, p[1] / 1600), top = q([0, Math.min(...P.map(p => p[1]))])[1], xs = P.map(p => q(p)[0]), a = Math.min(...xs), b = Math.max(...xs), w = pan.offsetWidth, h = pan.offsetHeight, nar = innerWidth < innerHeight; let x, y;
    if (nar) { x = (innerWidth - w) / 2; y = innerHeight - h - 10; } else { const low = innerHeight < 560; x = pan.dataset.side === 'l' ? Math.min(innerWidth * .022, a) : Math.max(innerWidth * .978 - w, b - w); y = low ? 8 : Math.max(8, top - 26 - h); }
    pan.style.left = x + 'px'; pan.style.top = y + 'px'; const Y = y + h, t = nar ? y : Y; beam.style.clipPath = nar ? `polygon(${a}px ${top + 40}px,${b}px ${top + 40}px,${x + w}px ${t}px,${x}px ${t}px)` : `polygon(${x}px ${t}px,${x + w}px ${t}px,${b}px ${Math.max(t, top + 46)}px,${a}px ${Math.max(t, top + 46)}px)`;
  }
  function buttons() {
    const L = kit.orders.filter(o => o.st === open).map(o => ({ t: o.t, h: o.h, off: o.b.disabled, main: 1, f: () => kit.give(kit.orders.indexOf(o)) })); acts = [...L, ...DO[open].acts()]; const key = acts.map(a => [a.t, a.h, !!a.off, a.on, a.main].join()).join('|'); if (key === sig) return; sig = key;
    const box = $('pan-a'), i = [...box.children].indexOf(document.activeElement); box.replaceChildren(...acts.map((a, j) => { const b = document.createElement('button'), t = document.createElement('strong'), h = document.createElement('small'); t.textContent = a.t; h.textContent = a.h || ''; b.append(t, h); b.disabled = !!a.off; b.className = (a.main ? 'main' : '') + (a.on ? ' on' : ''); b.onclick = () => { const q = acts[j]; if (q && !q.off) { q.f(); sig = ''; buttons(); } }; return b; })); if (i >= 0) box.children[Math.min(i, acts.length - 1)]?.focus();
  }
  function tick(dt) {
    noteT -= dt; if (S().done && open) show(''); if (!open) return; const t = noteT > 0 && note ? note : DO[open].say(); if ($('pan-s').textContent !== t) { $('pan-s').textContent = t; $('pan-s').className = noteT > 0 && note ? 'new' : ''; }
    buttons(); fs = clamp(W / (cv.clientWidth || W) * .9, 1, 1.3); g.setTransform(2, 0, 0, 2, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, H); g.globalCompositeOperation = 'lighter'; DO[open].draw(); place();
  }
  // 规则部分，跟着游戏时间走，面板关着也算
  function step(dt) {
    const s = S(); s.jam = Math.max(0, s.jam - dt); if (well && ((well.t -= dt) <= 0 || !fight())) well = null; if (open && DO[open].tick) DO[open].tick(dt);
    s.heat = clamp(s.heat + (s.over ? 11 : -6) * dt, 0, 100); if (s.over && s.heat >= 100) { s.over = false; s.hull = Math.max(1, s.hull - 10); Snd.hit(); View.kick(.5); tell('老葛', '烧穿了一段管路！舰体掉了一成，让它歇会儿。'); }
  }
  const at = e => { const w = cv.clientWidth, h = cv.clientHeight; return [clamp(e.offsetX / w, 0, 1) * W, clamp(e.offsetY / h, 0, 1) * H]; };
  cv.addEventListener('pointerdown', e => { if (!open || kit.paused) return; e.preventDefault(); cv.focus({ preventScroll: true }); try { cv.setPointerCapture(e.pointerId); } catch (_) { } hov = at(e); DO[open].down(hov); });
  cv.addEventListener('pointermove', e => { if (!open || kit.paused) return; hov = at(e); if (drag && DO[open].move) DO[open].move(hov); });
  for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, e => { if (!open) return; const p = at(e); if (n === 'pointerup' && DO[open].up) DO[open].up(p); drag = null; if (e.pointerType === 'touch') hov = null; });
  cv.addEventListener('pointerleave', () => { if (!drag) hov = null; }); $('pan-x').onclick = () => show('');
  cv.addEventListener('keydown', e => { const x = { ArrowLeft: -1, ArrowRight: 1 }[e.code]; if (x && DO[open]?.key) { DO[open].key(x); e.preventDefault(); e.stopPropagation(); } });
  return { fresh, rate, show, tick, step, DO, chans, get open() { return open; }, get well() { return well; }, set tune(v) { tune = v; }, foeU, reset() { show(''); well = null; tune = .5; pickN = note = ''; }, next(d) { const L = ['signal', 'grav', 'nav', 'xo', 'engine', 'tactical']; show(L[(L.indexOf(open) + d + 6) % 6]); } };
};
