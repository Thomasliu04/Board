/* 巨幕下方的六个船员席位，和舰长台左右两块屏。
   命令（game.js、voyage.js、encounters.js 里的 orders）用 st 标明归哪个席位；有命令可下的席位会亮起来，点它等于点那条命令。
   没有对应命令时，点席位是听那位船员报告。 */
window.makeConsoles = kit => {
  const S = () => kit.S, { ICE, GOLD, HOT, WHT, al, label, Snd, line, clamp } = kit;
  // 席位在底图上的范围，单位是 2560×1600 底图的像素；右边三个与左边对称
  const LEFT = { signal: [[525, 1030], [735, 1014], [792, 1160], [545, 1198], [492, 1138]], grav: [[765, 1012], [955, 1002], [1012, 1046], [1026, 1138], [796, 1156]], nav: [[984, 1002], [1164, 996], [1176, 1076], [1012, 1082]] };
  const flip = p => p.map(([x, y]) => [2560 - x, y]).reverse();
  const ST = {
    signal: { n: '信号台', who: '伊莎', p: LEFT.signal }, grav: { n: '重力台', who: '伊莎', p: LEFT.grav }, nav: { n: '领航台', who: '洛川', p: LEFT.nav },
    xo: { n: '大副台', who: '沈砚', p: flip(LEFT.nav) }, engine: { n: '轮机台', who: '老葛', p: flip(LEFT.grav) }, tactical: { n: '战术台', who: '凯德', p: flip(LEFT.signal) }
  };
  const KEYROW = [[935, 1341, 160, 36], [1465, 1341, 230, 36]];   // 舰长台左右两排实体按键
  const lit = {}, hit = {}, keyLit = [0, 0]; for (const k in ST) lit[k] = hit[k] = 0;
  const tip = document.getElementById('tip'), g = View.glow.getContext('2d'), SX = View.glow.width / 2560, SY = View.glow.height / 1600; let over = '', armed = '', link = '', shown = '', dark = true;

  const inside = (P, x, y) => { let r = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, b] = P[i], [c, d] = P[j]; if ((b > y) !== (d > y) && x < (c - a) * (y - b) / (d - b) + a) r = !r; } return r; };
  const at = (cx, cy) => { const [u, v] = View.room(cx, cy); return Object.keys(ST).find(k => inside(ST[k].p, u * 2560, v * 1600)) || ''; };
  const order = k => { const i = kit.orders.findIndex(o => o.st === k); return i < 0 ? null : { i, o: kit.orders[i], off: kit.orders[i].b.disabled }; };
  const free = () => kit.orders.length > 0 && !S().done;

  function report(k) {
    const s = S(), pw = s.pw, far = s.scene === 'guard' || s.scene === 'fight' || s.scene === 'peace';
    line(ST[k].who, {
      signal: far ? s.key === 2 ? '口令还存着，三个音，随时能发。' : '它一直开着接收，好像在等谁先说话。' : s.key === 2 ? `信号还剩 ${Math.max(0, s.days)} 天。口令已经破译，存在我这里。` : `信号还剩 ${Math.max(0, s.days)} 天，内容还没有完全解开。`,
      grav: s.mode === 'belt' ? '前面的石头都在算着，橙圈的就是会撞上的。' : '附近的质量分布没有异常。有东西靠近，我会先看到。',
      nav: s.mode === 'belt' ? `已经穿过 ${Math.round(s.prog * 100)}%。引擎多给一点能源，船会更跟手。` : far ? '退路是空的，随时可以走。' : '航线都在看板上，亮着的路现在能去。',
      xo: s.saved ? `这一路已经救起 ${s.saved} 人。大家都看着您，舰长。` : '各舱室正常，全员就位。',
      engine: `舰体 ${Math.round(s.hull)}%。能源现在是护盾 ${pw.shield}、主炮 ${pw.gun}、引擎 ${pw.eng}。`,
      tactical: s.mode === 'stand' ? `它的敌意 ${Math.round(s.sus)}。到一百，它就会先动手。` : `无人机还有 ${s.dr} 架，${s.dr < 500 ? '再打一场会很勉强。' : '够打一场。'}`
    }[k]);
  }
  function press(k) {
    const q = order(k); hit[k] = 1; if (q) { if (q.off) { Snd.beep(150, .16, .12, 'square', 110); return; } Snd.beep(520, .06, .1, 'square', 380); kit.give(q.i); return; }
    if (!free()) { Snd.beep(150, .16, .08, 'square', 110); return; } Snd.beep(420, .06, .08, 'square', 330); report(k);
  }

  /* ---------- 能源：一共 6 格，点一路就加 1 格，从最多的另一路挪过来 ---------- */
  const PW = { shield: '护盾', gun: '主炮', eng: '引擎' }, PK = Object.keys(PW);
  function power(k) {
    const p = S().pw, from = PK.filter(q => q !== k && p[q] > 0).sort((a, b) => p[b] - p[a])[0]; keyLit[1] = 1; if (p[k] >= 4 || !from) { Snd.beep(150, .16, .12, 'square', 110); return; }
    p[k]++; p[from]--; Snd.beep(200 + p[k] * 90, .16, .14, 'triangle', 260 + p[k] * 110); draw();
    if (free() && !S().tuning && !kit.tool && S().mode !== 'fight') line('老葛', { shield: `护盾 ${p.shield} 格。恢复更快，遇袭也能多挡一点。`, gun: `主炮 ${p.gun} 格。蓄能更快。`, eng: `引擎 ${p.eng} 格。${S().mode === 'belt' ? '船会更跟手。' : '碎石带里更跟手，编队也飞得更快。'}` }[k]);
  }
  const box = document.getElementById('pw'); box.innerHTML = PK.map((k, i) => `<button data-k="${k}"><b></b><em>${PW[k]}</em></button>`).join(''); box.onclick = e => { const b = e.target.closest('button'); if (b) power(b.dataset.k); };
  function draw() { box.querySelectorAll('button').forEach(b => { const v = S().pw[b.dataset.k], t = '▮'.repeat(v) + '▯'.repeat(4 - v); if (b.firstChild.textContent !== t) { b.firstChild.textContent = t; b.setAttribute('aria-label', `${PW[b.dataset.k]}能源 ${v} 格，点击加一格`); } }); }
  // 舰长台的屏，坐标为 1536×384 画布
  function desk(c) {
    const s = S(), battle = s.mode === 'belt' || s.mode === 'fight';
    if (battle) { const r = s.charge >= 100; c.fillStyle = al(r ? WHT : GOLD, r ? .24 : .08); c.fillRect(24, 24, 464, 336); c.fillStyle = al(GOLD, r ? .5 : .32); c.fillRect(24, 360 - 336 * s.charge / 100, 464, 336 * s.charge / 100); label(c, r ? '开火' : '主炮蓄能', 256, 178, r ? 104 : 72, WHT, 1, 'center', 600); label(c, r ? '点这里，或按空格' : Math.round(s.charge) + '%', 256, 286, r ? 46 : 78, r ? WHT : GOLD, 1, 'center', 600); }
    PK.forEach((k, i) => { const x = 1038 + i * 157, v = s.pw[k], hot = k === 'gun' ? GOLD : ICE, on = over === 'pw' + i; c.fillStyle = al(ICE, on ? .2 : .05); c.fillRect(x, 24, 146, 336); if (on) { c.strokeStyle = al(WHT, 1); c.lineWidth = 4; c.strokeRect(x, 24, 146, 336); } for (let j = 0; j < 4; j++) { c.fillStyle = al(hot, j < v ? .95 : .14); c.fillRect(x + 22, 222 - j * 58, 102, 44); } label(c, PW[k], x + 73, 332, 50, WHT, 1, 'center', 600); });
    return battle;
  }
  const deskAt = b => b.desk === 2 ? 'pw' + clamp(Math.floor((b.dx * 512 - 14) / 157), 0, 2) : b.desk === 0 && (S().mode === 'belt' || S().mode === 'fight') ? 'fire' : '';

  /* ---------- 指针 ---------- */
  function hover(b, x, y) { over = b.on ? '' : deskAt(b) || at(x, y); return over; }
  function down(b, x, y, touch) {
    if (b.on) { armed = ''; return false; } const d = deskAt(b); if (d) { if (d === 'fire') { keyLit[0] = 1; if (S().charge >= 100) kit.fire(); else Snd.beep(150, .16, .12, 'square', 110); } else power(PK[+d[2]]); return true; }
    const k = at(x, y); if (!k) { armed = over = ''; return false; }
    // 触屏没有悬停：第一下先显示这个席位会做什么，第二下才执行
    if (touch && order(k) && armed !== k) { armed = over = k; hit[k] = .5; Snd.tick(); return true; } armed = ''; press(k); if (touch) over = ''; return true;
  }
  for (const e of ['pointerover', 'focusin']) document.getElementById('ords').addEventListener(e, ev => { const b = ev.target.closest('button'); link = b ? kit.orders.find(o => o.b === b)?.st || '' : ''; });
  for (const e of ['pointerleave', 'focusout']) document.getElementById('ords').addEventListener(e, () => link = '');

  /* ---------- 灯光：写进一张小图，由着色器去照亮底图里的屏和按键 ---------- */
  function tick(dt, live) {
    let any = false; for (const k in ST) { const q = live && order(k), t = !live ? 0 : over === k || armed === k ? 1 : link === k ? .9 : q && !q.off ? .62 + (View.calm ? 0 : .2 * Math.sin(kit.T * 3)) : 0; lit[k] += (t - lit[k]) * Math.min(1, dt * 9); hit[k] = Math.max(0, hit[k] - dt * 2.6); if (lit[k] > .01 || hit[k]) any = true; } keyLit.forEach((v, i) => { keyLit[i] = Math.max(0, v - dt * 2.4); if (v) any = true; });
    if (any || !dark) {
      g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; g.fillRect(0, 0, View.glow.width, View.glow.height); g.globalCompositeOperation = 'lighter'; const red = S().pos === 'strike';
      for (const k in ST) { const v = Math.min(1, lit[k] * .8 + hit[k] * .5); if (v < .01) continue; const c = red ? [255, 170, 90] : [170, 215, 255]; g.fillStyle = `rgb(${c.map(q => Math.round(q * v)).join()})`; g.beginPath(); ST[k].p.forEach(([x, y], i) => i ? g.lineTo(x * SX, y * SY) : g.moveTo(x * SX, y * SY)); g.closePath(); g.fill(); g.strokeStyle = g.fillStyle; g.lineWidth = 1.5; g.stroke(); }
      KEYROW.forEach(([x, y, w, h], i) => { if (keyLit[i]) { g.fillStyle = `rgba(255,220,160,${keyLit[i]})`; g.fillRect(x * SX, y * SY, w * SX, h * SY); } }); View.glow.dirty = true; dark = !any;
    }
    const k = live && ST[over] ? over : live && ST[link] ? link : ''; let t = ''; if (k) { const q = order(k); t = `${ST[k].n}　${ST[k].who}|${q ? q.o.t + (q.off ? '（现在不行）' : armed === k ? '　再点一次' : '') : free() ? '听取报告' : '正在通话'}`; const P = ST[k].p, [x, y] = View.roomAt(P.reduce((a, p) => a + p[0], 0) / P.length / 2560, Math.min(...P.map(p => p[1])) / 1600); tip.style.left = clamp(x, 90, innerWidth - 90) + 'px'; tip.style.top = y + 'px'; }
    if (t !== shown) { shown = t; tip.hidden = !t; if (t) { const [a, b] = t.split('|'); tip.firstChild.textContent = a; tip.lastChild.textContent = b; } } draw();
  }
  return { hover, down, tick, desk, power: i => power(PK[i]), leave() { over = armed = ''; }, press, at, ST, get over() { return over; } };
};
