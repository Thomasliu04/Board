/* 星域图与跨航程存档。内容来自 worlds.js；每颗星球的玩法是 window.Visits 里的一个模块。
   这个文件提供和 voyage.js 相同的看板接口（on side center down move up cursor keys tick），由 game.js 按场景切换。 */
window.makeAtlas = kit => {
  const { ICE, GOLD, HOT, WHT, al, font, stroke, label, bracket, gleam, clamp, say, line, setOrders, until, goal, Snd } = kit, TAU = 6.2832, { BW, BH } = View, { PLANETS, CIVS, TECHS } = window.Worlds, S = () => kit.S;
  const MAX = 3, KEY = 'wangshu-atlas', RANK = { dark: 0, heard: 1, been: 2, lit: 3 }, NAME = { dark: '未知', heard: '听见呼叫', been: '到访过', lit: '已点亮' };

  /* ---------- 存档：跨航程保留 ---------- */
  const blank = () => ({ planets: {}, tech: [], kit: [], words: {}, truths: {}, fix: [], cause: '', wreck: { cause: ['ram', 'beam', 'own', 'rock'][Math.floor(Math.random() * 4)], old: 1 } });   // wreck：机库里等着查的伤机；fix：查对了、还没用掉的结论；cause：上次查的原因
  let A = blank(); try { A = { ...A, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch (e) { }
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(A)); } catch (e) { } };
  const linked = k => { const p = PLANETS[k]; return !p.after || !!A.planets[p.after]?.road; };              // 上一座灯修好了，航线才通
  const state = k => { const s = A.planets[k]?.state; return s || (linked(k) ? 'heard' : 'dark'); };
  // road 表示灯修好、航线能走；lit 还要当地人同意
  function record(k, o) { const p = A.planets[k] || {}; A.planets[k] = { ...p, ...o, state: RANK[o.state] >= RANK[p.state || 'dark'] ? o.state : p.state, road: p.road || o.road }; keep(); }
  function learn(id) { if (A.tech.includes(id)) return false; A.tech.push(id); if (A.kit.length < MAX) A.kit.push(id); keep(); return true; }
  function toggle(id) { if (!A.tech.includes(id)) return; const i = A.kit.indexOf(id); if (i >= 0) A.kit.splice(i, 1); else if (A.kit.length < MAX) { A.kit.push(id); line(...TECHS[id].say); } else { line('沈砚', '一次最多带三项。先放下一项。'); return; } keep(); Snd.tick(); menu(); }
  const truth = (k, all) => { const p = all.filter(t => t !== A.truths[k]), t = p[Math.floor(Math.random() * p.length)]; A.truths[k] = t; keep(); return t; };

  // 机库：拖回伤机、记下结论、用掉结论
  const fixed = k => A.fix.includes(k);
  function tow(cause) { A.wreck = { cause }; keep(); }
  function settle(r) { A.wreck = null; A.cause = r.cause; if (r.ok && !fixed(r.cause)) A.fix.push(r.cause); keep(); }
  function spend(L) { A.fix = A.fix.filter(k => !L.includes(k)); keep(); }

  /* ---------- 画面 ---------- */
  const imgs = {}, art = (k, hd) => { const u = `art/${hd ? 'hd/' : ''}${k}.webp`; let m = imgs[u]; if (!m) { m = imgs[u] = new Image(); m.src = u; } return m; };
  const ok = m => m.complete && m.naturalWidth > 0, pic = k => { if (View.hq) { const h = art(k, true); if (ok(h)) return h; } return art(k); };   // 4K 还没载好时先用标准的
  // 看板画面的位置：宽屏铺满，竖屏把行星所在的中段缩进看得见的范围。u、v 是画面上的比例
  const frame = () => { if (!View.narrow) return { x: 0, y: 0, w: BW, h: BH, k: 1 }; const [a, b] = View.area(), w = (b - a) / .54; return { x: a - w * .215, y: BH * .44 - w * .145, w, h: w * BH / BW, k: w / BW }; };
  const put = (u, v) => { const f = frame(); return [f.x + u * f.w, f.y + v * f.h]; };
  const paint = (g, k, a = 1) => { const m = pic(k), f = frame(); if (!ok(m) || a <= 0) return; g.globalAlpha = a; g.drawImage(m, f.x, f.y, f.w, f.h); g.globalAlpha = 1; };
  const T_ = (g, t, x, y, s, c = WHT, a = 1, q = 'left', w = 500) => { const m = g.globalCompositeOperation; g.globalCompositeOperation = 'source-over'; label(g, t, x, y, s, c, a, q, w); g.globalCompositeOperation = m; };
  const fit = (g, t, x, y, s, w, c = WHT, a = 1, q = 'left', b = 500) => { g.font = font(s, b); T_(g, t, x, y, s * Math.min(1, w / g.measureText(t).width), c, a, q, b); };
  // 折行，返回下一行的纵坐标
  const para = (g, t, x, y, s, w, c = WHT, a = 1, b = 500) => { g.font = font(s, b); let l = ''; for (const ch of t) { if (l && g.measureText(l + ch).width > w && !'，。？！”、'.includes(ch)) { T_(g, l, x, y, s, c, a, 'left', b); y += s * 1.38; l = ''; g.font = font(s, b); } l += ch; } T_(g, l, x, y, s, c, a, 'left', b); return y + s * 1.38; };
  const head = (g, s, x, y, W, c = ICE, v = '') => { const K = View.K; T_(g, s, x, y, 15 * K, WHT, .98, 'left', 600); if (v) T_(g, v, x + W, y, 15 * K, c, .95, 'right', 600); stroke(g, [[x, y + 6], [x + W, y + 6]], c, .5, .6); stroke(g, [[x, y + 6], [x + 24, y + 6]], c, 1, 1.8); };
  const halo = (g, x, y, t, s, c = WHT, q = 'center', w = 600) => { const m = g.globalCompositeOperation; g.globalCompositeOperation = 'source-over'; g.font = font(s, w); g.textAlign = q; g.strokeStyle = 'rgba(2,8,14,.78)'; g.lineWidth = 3.6; g.lineJoin = 'round'; g.strokeText(t, x, y); g.fillStyle = al(c, 1); g.fillText(t, x, y); g.textAlign = 'left'; g.globalCompositeOperation = m; };
  const shade = (g, y, h) => { const q = g.createLinearGradient(0, y, 0, y + h); q.addColorStop(0, 'rgba(1,5,11,0)'); q.addColorStop(.5, 'rgba(1,5,11,.74)'); q.addColorStop(1, 'rgba(1,5,11,.92)'); g.fillStyle = q; g.fillRect(0, y, BW, h); };

  /* ---------- 星域图 ---------- */
  let sel = '', from = '', mixT = 0, go = '', hot = [], asking = false;
  const RAIL = () => View.narrow ? BH - 96 : BH - 98;
  const spot = k => { const [a, b] = View.area(), [x, d] = PLANETS[k].at, nar = View.narrow; return [a + 24 + (b - a - 48) * x, RAIL() + d * (nar ? 26 : 19)]; };
  function choose(k) { if (k === sel) return; from = sel; sel = k; mixT = 0; Snd.tick(); if (PLANETS[k].art) pic(PLANETS[k].art); menu(); }
  function menu() {
    if (!asking) return; const p = PLANETS[sel], st = state(sel), un = st === 'dark', why = un ? `要先修好“${PLANETS[p.after].n}”的灯` : p.open ? p.rule : '听得见呼叫，但这一章还在制作';
    setOrders([{ t: `前往${p.n}`, h: why, st: 'nav', f: () => go = sel, live: () => ({ off: un || !p.open }) }, ...(A.wreck ? [{ t: '去机库', h: '有一架伤机，还没查清是什么打的', st: 'engine', f: () => go = 'hangar' }] : []), ...A.tech.map(id => ({ t: `${A.kit.includes(id) ? '放下' : '带上'}“${TECHS[id].n}”`, h: A.tech.length > 3 ? '' : TECHS[id].make, st: TECHS[id].st, f: () => toggle(id) })).slice(0, A.wreck ? 3 : 4)]);
    goal(`${p.ch}　${p.n}`);
  }
  async function chart() {
    kit.save('chart'); kit.fleet(false); kit.shot('cruise'); kit.dim(.92, 'open'); go = ''; from = ''; mixT = 1; const lit = state('shuo') === 'lit';
    sel = S().at || (A.planets.ji || A.planets.shuo ? 'shuo' : 'ji'); if (lit && !S().at) sel = 'lian'; for (const k in PLANETS) if (PLANETS[k].art) art(PLANETS[k].art);
    asking = true; menu(); line(...(A.planets.shuo?.road ? ['洛川', A.planets.lian?.road ? '第六座灯也接上了。再往前是“霜”，那里的灯是关着的。' : '第五座灯把航道照远了一段。前面有两颗星球，都在呼叫。'] : ['洛川', '这是灯路。一座灯照亮一段航道，灯没接上的地方，船过不去。在看板上选一颗星球。']));
    await until(() => go); asking = false; setOrders([]); const k = go; if (k === 'hangar') { S().at = sel; await kit.hangar(); return kit.G.chart(); } S().at = k; return k === 'ji' ? kit.G.start() : kit.G.visit();
  }
  function drawChart(g, a, b, K) {
    const nar = View.narrow, y0 = RAIL(), T = kit.T; g.globalCompositeOperation = 'lighter';
    for (const k in PLANETS) for (const q of PLANETS[k].after ? [PLANETS[k].after] : k === 'shuo' ? ['ji'] : []) { const A_ = spot(q), B = spot(k), on = linked(k), live = on || k === 'shuo'; stroke(g, [A_, B], live ? GOLD : ICE, live ? .95 : .3, live ? 1.8 : 1, live ? null : [2, 6]); if (live) for (let i = 0; i < 3; i++) { const u = (T * .16 + i / 3) % 1; gleam(g, A_[0] + (B[0] - A_[0]) * u, A_[1] + (B[1] - A_[1]) * u, 5, GOLD, .8); } }
    // 霜也从霭那边接过来
    stroke(g, [spot('ai'), spot('shuang')], ICE, .3, 1, [2, 6]);
    for (const k in PLANETS) {
      const p = PLANETS[k], [x, y] = spot(k), st = state(k), on = k === sel, c = st === 'dark' ? ICE : st === 'lit' ? GOLD : WHT; if (st === 'lit') gleam(g, x, y, 24, GOLD); g.strokeStyle = al(c, st === 'dark' ? .45 : 1); g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, st === 'dark' ? 4 : 7, 0, TAU); g.stroke(); if (st !== 'dark') { g.fillStyle = al(c, .9); g.beginPath(); g.arc(x, y, 3, 0, TAU); g.fill(); }
      if (st === 'heard') for (let i = 0; i < 2; i++) { const u = (T * .45 + i / 2) % 1; g.strokeStyle = al(GOLD, .8 * (1 - u)); g.lineWidth = 1; g.beginPath(); g.arc(x, y, 8 + u * 17, 0, TAU); g.stroke(); }
      if (on) bracket(g, x, y, 15, GOLD, 1, 1.7); const up = p.at[1] < 0, w = up ? y - 17 : y + 17 + 15 * K; halo(g, clamp(x, a + 16, b - 16), w, p.n, (on ? 21 : 17) * K, st === 'dark' ? ICE : on ? GOLD : WHT);
    }
    if (nar) { const p = PLANETS[sel], w = b - a - 16; let y = 62; y = para(g, p.call, a + 8, y, 17 * K, w, GOLD, 1, 600); para(g, p.env, a + 8, y + 2, 13.5 * K, w); }
    else { const p = PLANETS[sel]; halo(g, a + 16, 78 + 12 * K, p.n, 60 * K, WHT, 'left', 500); }
  }
  function sideChart(g, x0, x1, top, ty) {
    const K = View.K, lx = 27, lw = x0 - 62, rx = x1 + 35, rw = BW - 27 - rx, p = PLANETS[sel], st = state(sel), rec = A.planets[sel]; hot = []; if (!p) return; let y = top;
    head(g, `${p.ch}　${p.n}`, lx, y, lw, GOLD, st === 'dark' ? '还没有航线' : NAME[st]); y += 26 * K;
    for (const [n, t] of [['环境', p.env], ['灯', p.lamp], ['呼叫', p.call], ['玩法', p.rule]]) { T_(g, n, lx, y, 13.5 * K, ICE, 1, 'left', 600); y = para(g, t, lx + 40 * K, y, 14.5 * K, lw - 42 * K, n === '呼叫' ? GOLD : WHT) + 3 * K; }
    y += 14 * K; if (rec?.note) { head(g, '写进航图', lx, y, lw); para(g, rec.note, lx, y + 25 * K, 14.5 * K, lw); } else { head(g, '写进航图', lx, y, lw); T_(g, '还没有到过', lx, y + 25 * K, 14.5 * K, WHT, .75); }
    // 右栏：谁在呼叫、能学到什么
    y = top; const c = CIVS[p.civ];
    if (c) { const known = A.words[p.civ] || [], W = Object.keys(c.words), cw = rw / 3, h = cw * 110 / 160 + 15 * K; head(g, c.n, rx, y, rw, ICE, c.how); y += 14; W.forEach((w, i) => { const X = rx + (i % 3) * cw, Y = y + Math.floor(i / 3) * h; Glyphs.word(g, c.set, w, X + 5, Y, cw - 12, kit.T + i * .4, st === 'dark' ? .5 : 1); T_(g, known.includes(w) ? w : '未知词', X + cw / 2 - 2, Y + h - 5, 12.5 * K, known.includes(w) ? GOLD : ICE, .9, 'center'); }); y += h * 2 + 20 * K; }
    else if (sel === 'shuo') { head(g, '收到的呼叫', rx, y, rw, GOLD, '每 6 小时一次'); wave(g, rx, y + 12, rw, 74 * K); y += 126 * K; }
    if (p.tech.length) { head(g, '能学到的做法', rx, y, rw, GOLD, A.tech.length ? `携带 ${A.kit.length} / ${MAX}` : '每次到访最多一项'); y += 14; for (const id of p.tech) { const t = TECHS[id], own = A.tech.includes(id), on = A.kit.includes(id), z = 46 * K, tx = rx + z + 10, tw = rw - z - 12; if (y + z > ty - 6) break; if (on) { g.fillStyle = al(GOLD, .13); g.fillRect(rx, y, rw, z + 4); } Glyphs.icon(g, t.n, rx + 2, y + 2, z, own ? 1 : .55); T_(g, t.n, tx, y + 15 * K, 15 * K, own ? GOLD : WHT, 1, 'left', 600); T_(g, on ? '已带上' : own ? '点此带上' : '', rx + rw - 4, y + 15 * K, 12.5 * K, GOLD, 1, 'right'); fit(g, t.make, tx, y + 30 * K, 12.5 * K, tw); fit(g, '代价：' + t.cost, tx, y + 44 * K, 12.5 * K, tw, GOLD, .9); if (own) hot.push([rx, y, rx + rw, y + z + 4, id]); y += z + 10; } }
    else if (sel === 'ji') { head(g, '在这里', rx, y, rw); para(g, '一次约 12 分钟的航程：选路、读仪器、下令，最后面对一台沉默的守卫。', rx, y + 26 * K, 14.5 * K, rw); if (A.kit.length) { y += 100 * K; head(g, '带去的做法', rx, y, rw, GOLD, `${A.kit.length} / ${MAX}`); A.kit.forEach((id, i) => { Glyphs.icon(g, TECHS[id].n, rx + i * 88 * K, y + 14, 46 * K); T_(g, TECHS[id].n, rx + i * 88 * K, y + 76 * K, 13.5 * K, GOLD); }); } }
  }
  // 朔的呼叫：三个音，后面一句话
  const wave = (g, x, y, w, h) => { const n = 110, G = (u, c) => Math.exp(-(((u - c) / .016) ** 2)); for (let i = 0; i < n; i++) { const u = i / n, e = G(u, .14) + G(u, .27) + G(u, .40) + (u > .5 && u < .94 ? .5 * Math.abs(Math.sin(u * 70 + kit.T) * Math.sin(u * 23)) : 0); g.fillStyle = al(u < .46 && e > .3 ? GOLD : ICE, .4 + Math.min(.55, e)); const q = 2 + e * h * .8 + Math.random() * 4; g.fillRect(x + i * w / n, y + h - q, w / n * .6, q); } T_(g, '三个音', x + w * .27, y + h + 15 * View.K, 12.5 * View.K, GOLD, 1, 'center'); T_(g, '一句话', x + w * .72, y + h + 15 * View.K, 12.5 * View.K, ICE, 1, 'center'); };

  /* ---------- 到访：交给各星球的模块 ---------- */
  const tools = { ...kit, get S() { return kit.S; }, get T() { return kit.T; }, get orders() { return kit.orders; }, T_, fit, para, head, halo, shade, frame, put, paint, pic, ok, wave, truth, record, learn, state, known: c => A.words[c] || [], owns: id => A.tech.includes(id), learnWord(c, w) { const L = A.words[c] ||= []; if (!L.includes(w)) L.push(w); keep(); } };
  const mods = {}, mod = () => { const k = S().at; return mods[k] ||= window.Visits[k](tools); };
  const inChart = () => S().scene === 'chart', inVisit = () => S().scene === 'visit', on = () => inChart() || inVisit();
  const inHot = b => hot.find(h => b.x >= h[0] && b.x <= h[2] && b.y >= h[1] && b.y <= h[3]);
  const nodeAt = b => { let c = null, d = 40; for (const k in PLANETS) { const [x, y] = spot(k), q = Math.hypot(b.x - x, (b.y - y - (PLANETS[k].at[1] < 0 ? -12 : 14)) * 1.1); if (q < d) { d = q; c = k; } } return c; };
  return {
    fixed, tow, settle, spend, on, chart, visit: () => mod().run(), record, has: id => A.kit.includes(id), state, get data() { return A; }, peek: () => inVisit() && mod().peek?.(),   // peek 给测试看模块里面的状态
    wipe() { A = blank(); keep(); },
    back(g) { g.globalCompositeOperation = 'source-over'; if (inVisit()) return mod().back(g); const p = PLANETS[sel]; if (!p) return; const q = PLANETS[from], k = (p.art ? mixT : 0) + (q?.art ? 1 - mixT : 0); g.fillStyle = `rgba(1,4,10,${k})`; g.fillRect(0, 0, BW, BH); if (q?.art && mixT < 1) paint(g, q.art, 1 - mixT); if (p.art) paint(g, p.art, (state(sel) === 'dark' ? .55 : 1) * mixT); shade(g, RAIL() - 78, BH - RAIL() + 78); },
    side(g, ...a) { inVisit() ? mod().side(g, ...a) : sideChart(g, ...a); }, center(g, ...a) { inVisit() ? mod().center(g, ...a) : drawChart(g, ...a); },
    down(b, x, y) { if (!b.on) return false; if (inVisit()) return mod().down(b); if (!asking) return true; const h = !View.narrow && inHot(b); if (h) toggle(h[4]); else { const k = nodeAt(b); if (k) choose(k); } return true; },
    move(b) { if (inVisit()) mod().move(b); }, up() { if (inVisit()) mod().up(); }, cursor: b => b.on && (inVisit() ? mod().cursor(b) : !!nodeAt(b) || !View.narrow && !!inHot(b)),
    keys(X, Y, dt) { if (inVisit()) mod().keys(X, Y, dt); return true; }, digit: n => inVisit() && mod().digit(n), space: () => inVisit() && mod().space(), arrow(d) { if (!inChart() || !asking) return false; const L = Object.keys(PLANETS); choose(L[(L.indexOf(sel) + d + L.length) % L.length]); return true; },
    tick(dt) { if (inVisit()) mod().tick(dt); else mixT = Math.min(1, mixT + dt * 1.8); }, posture: p => inVisit() ? mod().posture(p) : kit.dim(.92, p),
    reset() { asking = false; go = ''; for (const k in mods) mods[k].reset(); }
  };
};
