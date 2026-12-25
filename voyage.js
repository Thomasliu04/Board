/* 航程：航路图、分析、下令与后果。game.js 通过 kit 把状态、画线工具和对白工具借给这里。
   遭遇本身写在 encounters.js。 */
window.makeVoyage = kit => {
  const { ICE, GOLD, HOT, WHT, al, stroke, bracket, gleam, clamp, say, line, ask, setOrders, until, wait, goal, Snd, Z, cols, T_, width, fit, para, halo, head, stat, crew, note, meter } = kit, TAU = 6.2832, { BW, BH } = View, Enc = window.Encounters;
  const DAYS = 9, FULL = 5, planet = new Image(); planet.src = 'planet.webp';
  const S = () => kit.S, on = () => S().scene === 'map' || S().scene === 'enc';
  const store = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } } };

  /* ---------- 状态 ---------- */
  const fresh = () => {
    const last = store.get('wangshu-truths', {}), truth = {};
    for (const k in Enc) { const all = Object.keys(Enc[k].guess), p = all.filter(t => t !== last[k]); truth[k] = p[Math.floor(Math.random() * p.length)]; }
    return { days: DAYS, saved: 0, node: 'start', seen: ['start'], flags: {}, log: [], truth, enc: '', an: null };
  };
  const R = kit.rate;
  const begin = () => store.set('wangshu-truths', S().truth);
  const pods = d => 23 - Math.max(0, FULL - Math.max(0, d)) * 4;      // 信号还能撑几天，决定有几座冷冻舱等得到

  /* ---------- 航路图：位置按看板中央区域的比例，cost 是花费天数 ---------- */
  const NODE = {
    start: { x: .04, y: .54, n: '出发' }, calls: { x: .28, y: .3, up: 1, n: '两个求救信号', tag: '方向相反', enc: 'calls' }, buoy: { x: .28, y: .7, n: '第四座浮标', tag: '仍在报平安', enc: 'buoy' },
    belt: { x: .58, y: .3, up: 1, n: '碎石带', tag: '近路，亲自掌舵', facts: ['直穿行星环外的碎石带', '由您亲手带队，可能损失无人机'], crew: [['洛川', '最快。石头交给您，我只管报数。'], ['老葛', '护卫阵形最窄，不容易擦碰。']] },
    outer: { x: .58, y: .74, n: '外缘绕行', tag: '安全，但远', facts: ['从碎石带外侧绕过去', '没有危险，只是慢'], crew: [['洛川', '安全，只是远。'], ['伊莎', '那边的电，等不起太久。']] },
    goal: { x: .9, y: .45, n: '微弱信号' }
  };
  const LINK = [['start', 'calls', 1], ['start', 'buoy', 1], ['calls', 'buoy', 2], ['calls', 'belt', 1], ['calls', 'outer', 3], ['buoy', 'belt', 1], ['buoy', 'outer', 3], ['belt', 'goal', 0], ['outer', 'goal', 0]];
  const cost = (a, b) => { const l = LINK.find(l => (l[0] === a && l[1] === b) || (l[0] === b && l[1] === a)); return !l ? null : R.days(b === 'outer' && S().flags.lane ? 1 : l[2]); };
  const reach = () => ['calls', 'buoy', 'belt', 'outer'].filter(k => k !== S().node && !S().seen.includes(k) && cost(S().node, k) !== null);
  const info = k => k === 'outer' && S().flags.lane ? { ...NODE.outer, n: '外侧航道', tag: '浮标指出的路', facts: ['浮标守着的一条干净航道', '航图上没有，只有它知道'], crew: [['洛川', '又近又安全。多亏那座浮标。']] } : NODE[k].enc ? { ...NODE[k], ...Enc[NODE[k].enc], n: NODE[k].n } : NODE[k];
  const area = () => { const [a, b] = View.area(); return [a, b, View.narrow]; };
  const spot = k => { const [a, b] = area(), q = NODE[k]; return [a + 26 + (b - a - 52) * q.x, 62 + (BH - 122) * q.y]; };
  let act = null, asking = false, pick = '', pend = null, ship = null, shown = {};

  function choose(k) { if (!reach().includes(k) || pick === k) return; pick = k; Snd.tick(); menu(); }
  function menu() {
    const s = S(), r = reach(), q = info(pick), c = s.flow ? 0 : cost(s.node, pick), L = [{ t: `前往${q.n}`, h: `花 ${c} 天，信号还剩 ${Math.max(0, s.days - c)} 天`, st: 'nav', f: () => pend = { go: pick } }];
    if (r.length > 1) L.push({ t: '看另一条路', h: r.filter(k => k !== pick).map(k => info(k).n).join('、'), st: 'xo', f: () => choose(r[(r.indexOf(pick) + 1) % r.length]) });
    if (!s.scouted && s.node !== 'start') L.push({ t: '派侦察组前出', h: '花 40 架无人机，看清信号源', st: 'tactical', f: () => pend = { scout: 1 } });
    if (s.hull < 80) L.push({ t: '停下来维修', h: '花 1 天，舰体恢复 25%', st: 'engine', f: () => pend = { fix: 1 } });
    if (s.tech.includes('dark') && !s.darkAt) L.push({ t: s.dark ? '重新开灯' : '熄灯启程', h: s.dark ? '下一段已经熄灯' : '下一段不会遇袭；到站少 1 份分析时间', st: 'engine', f: () => { s.dark = !s.dark; s.flow = false; Snd.tick(); line('老葛', s.dark ? '灯都关了。这一段没人看得见我们，我们也看不清别人。' : '灯开了。这样走路踏实。'); menu(); } });
    if (s.tech.includes('flow') && !s.flowAt) L.push({ t: s.flow ? '不顺潮了' : '顺潮启程', h: s.flow ? '下一段顺着潮走' : '下一段不花天数；到站少 1 份分析时间', st: 'nav', f: () => { s.flow = !s.flow; s.dark = false; Snd.tick(); line('洛川', s.flow ? '重力台把前面压低了一点，船会自己往下滑。滑起来就停不住了。' : '好，还是用引擎走。'); menu(); } });
    setOrders(L);
  }
  async function map() {
    kit.save('map'); kit.shot('map'); kit.fleet(false); const s = S(); pick = reach()[0]; goal('在航路图上点选下一站');
    if (s.node === 'start') { await say('洛川', '航路图已经打开。去信号源有几条路，亮着的是我们现在能去的。'); line('沈砚', `那个信号还能撑 ${s.days} 天左右。路上每停一次，等我们的人就少一些。`); }
    else line(...(s.days < FULL ? ['伊莎', `信号又弱了。照这个速度，还能撑 ${s.days} 天。`] : ['洛川', '接下来往哪走，舰长？']));
    for (; ;) {
      menu(); asking = true; pend = null; await until(() => pend); asking = false; setOrders([]); const p = pend; pend = null;
      if (p.scout) { s.scouted = true; s.dr = Math.max(0, s.dr - 40); s.path.push('派侦察组前出'); await say('伊莎', '侦察组传回来了。信号源旁边有个静默目标，体积不小，没有识别码。碎石的位置也看得更远了。'); line('凯德', '埋伏。去的时候最好有准备。'); continue; }
      if (p.fix) { s.days--; s.hull = Math.min(100, s.hull + 25); s.path.push('停船维修'); s.log.push({ t: '停船维修一天' }); line('老葛', '补好了，能撑一阵。外面的漆就别挑了。'); continue; }
      const k = p.go, c = s.flow ? 0 : cost(s.node, k), t0 = kit.T, dur = View.calm ? .6 : 1.4 + c * .5, d0 = s.days, fast = s.spd === 'fast'; s.path.push(`前往${info(k).n}`); goal('航行中'); line('洛川', c ? `航向已设定，${c} 天后到。` : '航向已设定，今天就到。');
      ship = { a: s.node, b: k, k: 0 }; await until(() => { ship.k = Math.min(1, (kit.T - t0) / dur); s.days = d0 - Math.round(c * ship.k); return ship.k >= 1; }); ship = null; s.days = d0 - c; s.node = k; s.seen.push(k); if (s.dark) { s.dark = false; s.darkAt = k; } if (s.flow) { s.flow = false; s.flowAt = k; s.path.push('顺潮'); } { const h = R.heal(c); s.hull = Math.max(5, Math.min(100, s.hull + h.hull) - (fast ? R.burn : 0)); s.dr = Math.min(1200, s.dr + h.dr); }
      if (NODE[k].enc) { s.enc = NODE[k].enc; s.an = null; return kit.G.enc(); }
      s.pods = pods(s.days); if (s.flags.chart) s.scouted = s.scouted || 'chart'; kit.fleet(true); if (k === 'belt') { s.route = 'belt'; return kit.G.belt(); }
      s.route = 'detour'; s.scene = 'detour'; s.cruise = true; kit.shot('cruise'); goal('绕行中'); line('洛川', s.flags.lane ? '走外侧航道，一路都是空的。' : '走外缘。这段路有点长。'); await wait(4); await say('伊莎', s.pods < 23 ? `抵达。冷冻舱已经断了 ${23 - s.pods} 座。` : '抵达。信号还在。'); return kit.G.guard();
    }
  }

  /* ---------- 分析 ---------- */
  const TOOL = { signal: ['信号解析', '听清对方在说什么'], grav: ['重力剖面', '找看不见的东西'], track: ['航迹回放', '倒看过去十天'] }, KEYS = Object.keys(TOOL);
  const budget = () => Math.max(0, Math.min(3, { open: 3, guard: 2, strike: 1 }[S().pos] + R.look()) - (S().darkAt === S().node ? 1 : 0) - (S().flowAt === S().node ? 1 : 0)), spent = () => (S().an?.used.length || 0) - (S().an?.free || 0), left = () => Math.max(0, budget() - spent());
  let tool = null, hold = 0;
  const D = () => Enc[S().enc], truth = () => S().truth[S().enc];
  const near = () => { const g = tool.aim; return 100 * Math.exp(-(Math.abs(tool.me.m - g.m) * 3.4 + Math.abs(tool.me.c - g.c) * 3.4 * Math.min(1, g.m * 3))); };
  async function run(k) {
    const s = S(); let quit = false; s.an.used.push(k); if (s.pos === 'open') s.an.exp++; let ok = true;
    if (k === 'signal') { goal('左右改疏密，上下改高低，让两层波重合'); setOrders([{ t: '就用现在的结果', h: '匹配不足，可能什么都听不出来', st: 'signal', f: () => quit = true }]); s.sigSet = 0; ok = await kit.tune(() => quit) >= 60; }
    if (k === 'grav') { tool = { k, me: { c: .25, m: .55 }, aim: D().sense[truth()].grav }; hold = 0; goal('左右移动质量，上下改大小，让白线贴合橙线'); setOrders([{ t: '就用现在的结果', h: '贴合不足，可能看不出来', st: 'grav', f: () => quit = true }]); await until(() => hold > .9 || quit); ok = near() >= 60; }
    if (k === 'track') { tool = { k, u: 1, to: 1, seen: new Uint8Array(40), found: [], tr: D().sense[truth()].track }; goal('拖动底部时间轴，把过去十天看完'); setOrders([{ t: '停止回放', h: '没看完，可能漏掉什么', st: 'nav', f: () => quit = true }]); await until(() => quit || tool.seen.every(Boolean)); ok = tool.seen.reduce((a, b) => a + b, 0) >= 38; if (ok) await wait(.8); }
    tool = null; setOrders([]); goal(''); if (ok) { s.an.ev[k] = truth(); Snd.key(); await say('伊莎', D().clue[k][truth()].say); } else { s.an.ev[k] = ''; await say('伊莎', '太乱了，这次读不出东西。时间已经花掉了。'); }
  }
  // 探针读出的重力，不占分析时间
  async function free() { const a = S().an, t = truth(); if (a.used.includes('grav')) return; a.used.push('grav'); a.free = 1; a.ev.grav = t; Snd.key(); await say('祁遥', `探针有读数了。${D().clue.grav[t].say}`); }
  async function enc() {
    kit.save('enc'); kit.shot('map'); kit.fleet(false); const s = S(), d = D(); goal(d.ask);
    if (!s.an) { s.an = { used: [], ev: {}, exp: 0 }; for (const l of d.intro) await say(...l); if (s.probed[s.enc]) await free(); }
    act = null; let told = false;
    while (left() > 0 && s.an.used.length < KEYS.length) {
      act = null; goal(d.ask); if (!told) { told = true; line('沈砚', `护卫阵形下来得及查两样。展开能多查一样，但更容易挨打。`); }
      setOrders([...KEYS.map(k => ({ t: TOOL[k][0], h: s.an.used.includes(k) ? s.an.ev[k] ? d.clue[k][s.an.ev[k]].t : '没有读出结果' : TOOL[k][1], st: k === 'track' ? 'nav' : k, f: () => act = k, live: () => ({ off: s.an.used.includes(k) || left() < 1 }) })), { t: '不查了，下令', h: '用手上的证据做决定', st: 'xo', f: () => act = 'go' }]);
      await until(() => act || left() < 1); setOrders([]); if (act === 'probe') { await free(); continue; } if (!act || act === 'go') break; await run(act);
    }
    goal('下令'); s.an.ready = true; line('沈砚', s.an.used.length ? '能查的就这些。请下令。' : '什么都没查。您确定吗，舰长？');
    const i = await ask(d.orders), o = d.orders[i], safe = s.darkAt === s.node; let r = o.out[truth()]; await wait(.5);
    if (r.dmg && safe) r = { ...r, dmg: 0, say: [['凯德', '有船埋伏在这里。它们从旁边开过去了，没看见我们。灯是关着的。']], log: '熄灯经过一处埋伏，没有被发现' };
    if (r.dmg) { const n = Math.round(r.dmg * { open: 1.35, guard: .6, strike: .85 }[s.pos] * (1.2 - .1 * s.pw.shield) * R.ambush() + s.an.exp * 4); kit.posture('strike', true); Snd.alarm(); s.shield = 0; kit.hurt(n, true); kit.lose(n * 3); goal('遭到伏击'); }
    for (const l of r.say) await say(...l); if (s.hull <= 0) { s.log.push({ e: s.enc, t: r.log }); return kit.end('lost'); }
    if (r.dmg) await say('老葛', `舰体还剩 ${Math.round(s.hull)}%。${s.an.exp ? '刚才全队展开着，挨得更重。' : '还好队形收得紧。'}`);
    if (r.days) s.days -= r.days; if (r.dr) s.dr = clamp(s.dr + r.dr, 0, 1200); if (r.save) s.saved += r.save; if (r.flag) s.flags[r.flag] = 1;
    s.log.push({ e: s.enc, t: r.log, hide: !!r.hide }); s.enc = ''; s.an = null; if (r.dmg) kit.posture('guard', true); return kit.G.map();
  }

  /* ---------- 画图 ---------- */
  const globe = (g, x, y, w, a) => { if (!planet.naturalWidth) return; const h = w * planet.naturalHeight / planet.naturalWidth, m = g.globalCompositeOperation; g.globalCompositeOperation = 'source-over'; g.globalAlpha = a; g.drawImage(planet, x - w / 2, y - h / 2, w, h); g.globalAlpha = 1; g.globalCompositeOperation = m; };
  const gem = (g, x, y, r, c) => { gleam(g, x, y, r * 2, c, .9); stroke(g, [[x, y - r], [x + r, y], [x, y + r], [x - r, y], [x, y - r]], c, 1, 1.5); };
  let hot = [];   // 看板上可以点的区域：[x0, y0, x1, y1, 做什么]
  const tags = {};   // 航路图上每个站名占的地方：[x0, y0, x1, y1]

  // 左右两栏，随固定版面一起约每秒重画 8 次。字号和版面规则见 type.js；tight 是小窗口，正文放大后要省掉一些装饰
  function side(g, x0, x1, top, ty) {
    const K = View.K, tight = K > 1.2, s = S(), { lx, lw, rx, rw } = cols(); hot = [];
    if (s.scene === 'map') {
      // 左栏：信号还能撑几天，字最大；一排柱子是它一天天变弱，橙红的几天会有冷冻舱断电
      const d = Math.max(0, s.days), now = Math.max(0, DAYS - d), n = now + d + 1; let y;   // 修好的灯会多给几天，柱子跟着加
      head(g, '微弱信号', lx, top, lw, ICE, '每天变弱'); y = stat(g, '还能撑', Math.max(0, s.days), '天', lx, top + 30 * K, Z.xl, s.days < FULL ? HOT : WHT);
      if (!tight) { y += 14; for (let i = 0; i < n; i++) { const h = 30 * Math.pow(.84, i), c = i === now ? WHT : d - i + now < FULL ? HOT : ICE; g.fillStyle = al(c, i < now ? .22 : i === now ? 1 : .55); g.fillRect(lx + i * lw / n, y + 30 - h, lw / n * .7, h); } y += 30; }
      y += 6 + 22 * K; let Y = y; [['舰体', Math.round(s.hull), '%', s.hull < 40], ['无人机', s.dr, '架', s.dr < 500], ['已救起', s.saved, '人', 0]].forEach(([n, v, u, bad], i) => { Y = stat(g, n, v, u, lx + i * lw / 3, y, Z.n, bad ? HOT : WHT); });
      y = Y + 14 + 22 * K; head(g, '航程日志', lx, y, lw); y += 27 * K; const L = s.log.length ? s.log : [{ t: '刚刚出发' }], m = Math.max(1, Math.floor((ty - 22 - y) / (23 * K)) + 1); L.slice(-m).forEach((l, i, a) => { const on = i === a.length - 1; g.fillStyle = al(on ? WHT : ICE, on ? .95 : .5); g.fillRect(lx, y - 10 * K, 2.5, 12 * K); fit(g, l.t, lx + 11, y, Z.t, lw - 12, WHT, on ? .95 : .66); y += 23 * K; });
      // 右栏：选中的一站
      const q = info(pick || 'calls'), c = s.flow ? 0 : cost(s.node, pick); head(g, '下一站', rx, top, rw, GOLD); y = top + 20 * K + Z.l * 1.15; fit(g, q.n, rx, y, Z.l, rw, WHT, 1, 'left', 600);
      y += 10 + Z.m; if (c !== null) { const t = c ? `花 ${c} 天` : '不花天数'; T_(g, t, rx, y, Z.m, GOLD, 1, 'left', 600); if (q.tag) fit(g, q.tag, rx + width(g, t, Z.m, 600) + 11 * K, y, Z.s, rw - width(g, t, Z.m, 600) - 11 * K, ICE, .85); }
      y += 15 + 16 * K; for (const t of q.facts || []) y = para(g, t, rx, y, Z.t, rw, WHT, .9) + 1; y += 9 + 14 * K; if (q.crew) crew(g, q.crew, rx, y, rw, ty - 14);
      return;
    }
    const d = D(); if (!d || !s.an) return;
    // 左栏：还剩几份分析时间，三台仪器，暴露程度
    const B = budget(), n = spent(), m = Math.max(B, n, 1), cells = (x, y, w, h) => { for (let i = 0; i < m; i++) { g.fillStyle = al(ICE, i < n ? .2 : .95); g.fillRect(x + i * w / m, y, w / m - 6, h); } }; let y = top;
    head(g, '分析时间', lx, y, lw, ICE, s.an.ready ? '等待下令' : tight ? `还剩 ${left()} 份` : ''); if (tight) { cells(lx, y + 17, lw, 8); y += 36; } else { y = stat(g, '还剩', left(), '份', lx, y + 30 * K, Z.xl, left() && !tool && !s.tuning ? WHT : ICE); cells(lx + 88, y - 7, lw - 82, 7); y += 28; fit(g, { open: '展开：多一份时间，遇袭伤得最重', guard: '护卫：遇袭时最安全', strike: '突击：少一份时间，伤势居中' }[s.pos], lx, y, Z.s, lw, WHT, .78); y += 15; }
    const h = Math.min(46 * K, (ty - 14 - 30 * K - y) / 3 - 6); KEYS.forEach((k, i) => {
      const u = s.an.used.includes(k), act = tool?.k === k || (k === 'signal' && s.tuning), can = !u && left() > 0 && !s.an.ready && !tool && !s.tuning; g.fillStyle = al(ICE, act ? .2 : u ? .13 : can ? .08 : .02); g.fillRect(lx, y, lw, h); g.strokeStyle = al(act ? WHT : ICE, act ? 1 : can ? .7 : u ? 0 : .2); g.lineWidth = act ? 1.8 : .9; g.strokeRect(lx, y, lw, h); if (u) { g.fillStyle = al(WHT, .9); g.fillRect(lx, y, 2.5, h); }
      const z = u && h - .92 * (Z.m + Z.t) > 8 ? Z.t : Z.s, q = (h - .92 * (Z.m + z)) / 3;   // 两行字的上、中、下留一样的空
      T_(g, TOOL[k][0], lx + 13, y + q + .84 * Z.m, Z.m, WHT, u || can || act ? 1 : .5, 'left', 600); fit(g, act ? '进行中' : u ? s.an.ev[k] ? d.clue[k][s.an.ev[k]].t : '没有读出结果' : TOOL[k][1], lx + 13, y + h - q - .08 * z, z, lw - 24, u || act ? WHT : ICE, u || act ? .95 : can ? .8 : .45); if (can) hot.push([lx, y, lx + lw, y + h, i]); y += h + 6;
    });
    head(g, '暴露程度', lx, y + 22 * K, lw, s.an.exp ? HOT : ICE, s.an.exp ? `展开时查了 ${s.an.exp} 样` : '低');
    // 右栏：三种推断，证据只标是哪台仪器给的，原话在左栏
    y = top; head(g, '推断', rx, y, rw, ICE, KEYS.some(k => s.an.ev[k]) ? '由您判断' : '还没有证据'); y = guesses(g, rx, y + 17, rw, K) + 12 + 14 * K; crew(g, d.crew, rx, y, rw, ty - 14);
  }
  // full 是手机竖屏：没有左栏，证据要写原话。返回最下面的纵坐标
  function guesses(g, x, y, w, K, full) {
    const s = S(), d = D(), k_ = full ? Math.min(K, 1.12) : K, got = KEYS.filter(k => s.an.ev[k]), H = full ? 74 * k_ : (got.length ? 57 : 38) * K; Object.entries(d.guess).forEach(([id, n], i) => {
      const Y = y + i * H, ev = got.map(k => ({ k, t: d.clue[k][s.an.ev[k]].t, v: d.clue[k][s.an.ev[k]].s[i] })).filter(e => e.v).sort((a, b) => a.v - b.v), no = ev.some(e => e.v < 0), yes = ev.length && !no, z = Z.m, b = Y + (full ? 20 * k_ : 23 * K); g.fillStyle = al(ICE, no ? .03 : yes ? .16 : .08); g.fillRect(x, Y, w, H - 7); g.fillStyle = al(yes ? WHT : ICE, no ? .25 : yes ? 1 : .6); g.fillRect(x, Y, 2.5, H - 7);
      T_(g, n, x + 13, b, z, WHT, no ? .5 : 1, 'left', 600); if (no) stroke(g, [[x + 10, b - z * .34], [x + 16 + width(g, n, z, 600), b - z * .34]], HOT, .9, 1.5);
      if (full) { if (!ev.length) T_(g, '还没有证据', x + 13, Y + 40 * k_, Z.t, WHT, .6); ev.slice(0, 2).forEach((e, j) => { const q = Y + (39 + j * 18) * k_; T_(g, e.v < 0 ? '×' : '+', x + 13, q, Z.t, e.v < 0 ? HOT : ICE, 1, 'left', 600); fit(g, e.t, x + 28 * K, q, Z.t, w - 32 * K); }); return; }
      let X = x + 13; for (const e of ev) { const c = e.v < 0 ? HOT : WHT; { const r = 3.6 * K, x = X + r, y = b + 15.5 * K, d = e.v < 0 ? r * .8 : 0; if (d) { stroke(g, [[x - d, y - d], [x + d, y + d]], c, 1, 2); stroke(g, [[x + d, y - d], [x - d, y + d]], c, 1, 2); } else { stroke(g, [[x - r, y], [x + r, y]], c, 1, 2); stroke(g, [[x, y - r], [x, y + r]], c, 1, 2); } } X += 12 * K; T_(g, TOOL[e.k][0], X, b + 20 * K, Z.s, c, .85); X += width(g, TOOL[e.k][0], Z.s) + 13 * K; }
    }); return y + 3 * H;
  }

  function buoy(g, x, y, s) {
    const e = (cy, rx, ry, o, lw = 1) => { g.strokeStyle = al(GOLD, o); g.lineWidth = lw; g.beginPath(); g.ellipse(x, y + cy * s, rx * s, ry * s, 0, 0, TAU); g.stroke(); }, L = (a, o = .9, w = 1) => stroke(g, a.map(([p, q]) => [x + p * s, y + q * s]), GOLD, o, w);
    g.globalCompositeOperation = 'source-over'; g.fillStyle = 'rgba(16,12,8,.82)'; g.beginPath(); g.moveTo(x - 9 * s, y - 14 * s); g.lineTo(x + 9 * s, y - 14 * s); g.lineTo(x + 14 * s, y + 12 * s); g.lineTo(x - 14 * s, y + 12 * s); g.fill(); g.globalCompositeOperation = 'lighter';
    e(-14, 9, 2.6, 1, 1.4); e(-5, 10.8, 3, .7); e(4, 12.4, 3.4, .7); e(12, 14, 3.8, 1, 1.4); for (let i = 0; i < 14; i++) { const a = i / 14 * TAU + kit.T * .2, c = Math.cos(a), q = Math.sin(a); L([[c * 9, -14 + q * 2.6], [c * 14, 12 + q * 3.8]], q > 0 ? .8 : .28, .8); }
    for (const d of [-1, 1]) { L([[d * 11, -1], [d * 17, -1]], 1, 1.4); L([[d * 17, -8], [d * 40, -11], [d * 40, 5], [d * 17, 6], [d * 17, -8]], 1, 1.2); for (let i = 1; i < 6; i++) { const u = 17 + 23 * i / 6; L([[d * u, -8 - 3 * i / 6], [d * u, 6 - i / 6]], .5, .7); } L([[d * 17, -1], [d * 40, -3]], .5, .7); }
    L([[0, -16], [0, -34]], 1, 1.4); L([[-7, -30], [0, -24], [7, -30]], .9, 1.1); e(-34, 3, 1, .9); L([[-8, 15], [-5, 21], [5, 21], [8, 15]], 1, 1.2); gleam(g, x, y - 34 * s, 9 + 6 * Math.max(0, Math.sin(kit.T * 2.2)), WHT, 1);
  }
  function hulk(g, x, y, s, c) {
    const L = (a, o = .9, w = 1) => stroke(g, a.map(([p, q]) => [x + p * s, y + q * s]), c, o, w); g.globalCompositeOperation = 'source-over'; g.fillStyle = 'rgba(8,12,18,.85)'; g.fillRect(x - 40 * s, y - 9 * s, 66 * s, 18 * s); g.globalCompositeOperation = 'lighter';
    L([[-40, -6], [-34, -9], [20, -9], [38, -3], [44, 0], [38, 4], [20, 9], [-34, 9], [-40, 6], [-40, -6]], 1, 1.4); L([[-34, 0], [40, 0]], .4, .7); for (const p of [-24, -12, 0, 12]) L([[p, -9], [p, 9]], .55, .7); L([[-40, -4], [-48, -7], [-48, 7], [-40, 4]], .9, 1.1); L([[-14, -9], [-10, -15], [4, -15], [8, -9]], .9, 1.1); for (let i = 0; i < 9; i++) { g.fillStyle = al(WHT, .5 + .4 * Math.sin(kit.T * 2 + i * 2)); g.fillRect(x + (-30 + i * 6) * s, y - 5 * s, 1.6, 1.6); }
  }

  // 航迹的形状：u 从十天前到今天，返回 [横向 0..1, 纵向偏移 0..1]
  const PATH = { steer: u => [u, .12 * u + .62 * u ** 3], drift: u => [u * .8, .6 * u * u], still: () => [.62, .3], turn: u => u < .8 ? [u, .08 * u] : [.8 + (u - .8) * .25, .064 + (u - .8) * 2.4], arrive: u => u < .2 ? [.02, .85] : u < .9 ? [.02 + (u - .2) / .7 * .74, .85 - .6 * (u - .2) / .7] : [.76, .25] };
  function track(g, a, b, K) {
    const { tr, u } = tool, L = a + 40, R = b - 70, y0 = 258, P = v => { const [x, y] = PATH[tr.path](v); return [L + (R - L) * x, y0 - 142 * y]; }, pts = []; for (let i = 0; i <= 90; i++) pts.push(P(i / 90));
    stroke(g, [[L, y0], [R, y0]], ICE, .4, 1, [2, 5]); stroke(g, pts, ICE, .28, 1.2, [3, 6]); let run = []; for (let i = 0; i < 40; i++) { if (tool.seen[i]) { run.push(P(i / 39)); } else { if (run.length > 1) stroke(g, run, WHT, .95, 1.9, [8, 5]); run = []; } } if (run.length > 1) stroke(g, run, WHT, .95, 1.9, [8, 5]);
    tool.found.forEach((v, i, F) => { const [x, y] = P(v); gleam(g, x, y, 17, GOLD); stroke(g, [[x, y], [x - 14, y + 24]], GOLD, .9, 2.4); g.strokeStyle = al(GOLD, .9); g.lineWidth = 1.2; g.beginPath(); g.arc(x, y, 9, 0, TAU); g.stroke(); if (i === F.length - 1) note(g, 'burn', x, y - 17, `点火 ${F.length} 次`, Z.m, GOLD); });
    const [sx, sy] = P(u); S().enc === 'buoy' ? buoy(g, sx, sy - 6, .95) : hulk(g, sx, sy, .9, GOLD); bracket(g, sx, sy - 4, 46, WHT, .9, 1.3, 42);
    // 仪器自己的时间轴，这时不画剧情时间轴。指着哪一天，那一天的字最大
    const l = a + 14, r = b - 14, ty = BH - 64, X = l + (r - l) * u; stroke(g, [[l, ty], [r, ty]], ICE, .7, 1); for (let i = 0; i <= 100; i++) stroke(g, [[l + (r - l) * i / 100, ty], [l + (r - l) * i / 100, ty + (i % 10 ? 4 : 9)]], ICE, .5, .7); for (let i = 0; i < 40; i++) if (tool.seen[i]) { g.fillStyle = al(ICE, .35); g.fillRect(l + (r - l) * i / 40, ty - 11, (r - l) / 40 - .6, 11); } tool.found.forEach(v => gleam(g, l + (r - l) * v, ty, 10, GOLD)); stroke(g, [[X, ty - 24], [X, ty + 12]], WHT, 1, 2.6); g.fillStyle = al(WHT, 1); g.fillRect(X - 6, ty - 28, 12, 7);
    const d = Math.round((1 - u) * 10); T_(g, '10 天前', l, ty + 8 + 12 * K, Z.s, ICE, .78); T_(g, '今天', r, ty + 8 + 12 * K, Z.s, ICE, .78, 'right'); T_(g, d ? `${d} 天前` : '今天', clamp(X, l + 40, r - 40), ty - 36, Z.l, WHT, 1, 'center', 600);
  }
  function grav(g, a, b, K) {
    const m = near() / 100, w = (b - a) * .82, x0 = a + (b - a) * .06, base = BH * .655, peak = (u, q, W) => q.m * Math.exp(-(((u - q.c) / W) ** 2)), W = tool.aim.w;
    const sheet = (q, col, a0, lw, noise) => { for (let k = 12; k >= 0; k--) { g.strokeStyle = al(col, a0 * Math.pow(1 - k / 14, 1.4)); g.lineWidth = lw; g.beginPath(); for (let i = 0; i <= 130; i++) { const u = i / 130, z = (peak(u, q, W * (1 + k * .05)) * (1 - k * .05) * 190 + (noise ? Math.sin(u * 47 + k * 1.7 + kit.T * 1.4) * 2.2 : 0)), X = x0 + k * (b - a) * .008 + u * w, Y = base - k * 7 - z; i ? g.lineTo(X, Y) : g.moveTo(X, Y); } g.stroke(); } };
    sheet(tool.aim, GOLD, .95 * (1 - m * .5), 1.3, 1); sheet(tool.me, WHT, .8, 1.5, 0); const X = x0 + tool.me.c * w; stroke(g, [[X, base + 6], [X, base + 22]], WHT, 1, 2); g.strokeStyle = al(WHT, 1); g.lineWidth = 1.5; g.beginPath(); g.arc(X, base + 24, 5 + tool.me.m * 13, 0, TAU); g.stroke();
    meter(g, (a + b) / 2, Math.min(420, w), m, '贴合度');
  }
  // 看板中央，每帧重画
  function center(g, a, b, K) {
    const s = S(), nar = View.narrow; if (s.scene === 'enc') {
      const d = D(); if (!d || s.tuning) return; if (tool?.k === 'track') return track(g, a, b, K); if (tool?.k === 'grav') return grav(g, a, b, K);
      const cx = (a + b) / 2, cy = nar ? 150 : 206; if (nar && s.an) { d.art === 'buoy' ? buoy(g, cx, 96, 1) : hulk(g, cx, 96, 1.1, GOLD); guesses(g, a + 6, 146, b - a - 12, Math.min(K, 1.15), true); return; }
      globe(g, cx - (b - a) * .25, cy - 24, (b - a) * .5, d.art === 'calls' ? .26 : .45);
      if (d.art === 'buoy') {   // 引线标注：名字和它的三条事实写在旁边
        const X = cx + 10, Y = cy - 4, tx = X + 128, w = b - 12 - tx, zf = d.facts.some(t => width(g, t, Z.t) > w) ? Z.s : Z.t; let y = Y - 42; bracket(g, X, Y, 92, WHT, .85, 1.3, 88); buoy(g, X, Y + 8, 2.1); stroke(g, [[X + 48, Y - 6], [tx - 22, y], [tx + w, y]], GOLD, .85, 1); fit(g, d.name, tx, y - 9, Z.l, w, GOLD, 1, 'left', 600); y += 8 + zf; for (const t of d.facts) y = para(g, t, tx, y, zf, w, WHT, .9) + 2;
      }
      else { const w = (b - a) * .3, A = [cx - w, cy + 66], B = [cx + w * .82, cy - 26], O = [cx - 10, cy + 128]; for (const [p, c, n, t, hz] of [[A, ICE, '“青禾”', '运输船，6 人，冷却失灵', .9], [B, GOLD, '无名信号', '没有船名，功率更强', 1.5]]) { stroke(g, [O, p], c, .75, 1.2, [3, 6]); for (let i = 0; i < 3; i++) { const k = (kit.T * .3 * hz + i / 3) % 1; g.strokeStyle = al(c, .7 * (1 - k)); g.lineWidth = 1.1; g.beginPath(); g.ellipse(...p, 40 + k * 70, 18 + k * 34, 0, 0, TAU); g.stroke(); } hulk(g, ...p, c === GOLD ? 1.5 : 1.05, c); T_(g, n, p[0], p[1] - 34 * (c === GOLD ? 1.3 : 1), c === GOLD ? Z.l : Z.n, c, 1, 'center', 600); T_(g, t, p[0], p[1] + 32 * (c === GOLD ? 1.1 : 1) + 11 * K, Z.t, WHT, .92, 'center'); } gem(g, ...O, 7, WHT); T_(g, '望舒号', O[0] + 16, O[1] + 5, Z.t, WHT, .9, 'left', 600); }
      return;
    }
    const G = spot('goal'), can = reach(), w = b - a; globe(g, G[0] - w * .1, G[1] + 14, Math.min(330, w * .42), .8); g.strokeStyle = al(ICE, .14); g.lineWidth = .7; for (const r of [.2, .4, .6, .8]) { g.beginPath(); g.ellipse(G[0] - w * .1, G[1] + 14, r * w, r * w * .42, -.12, 0, TAU); g.stroke(); }
    const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - (Math.abs(p[0] - q[0]) < 5 ? 0 : 10)], link = (p, q, c, o, lw, dash) => { g.strokeStyle = al(c, o); g.lineWidth = lw; g.setLineDash(dash || []); g.lineDashOffset = -kit.T * 14; g.beginPath(); g.moveTo(...p); g.quadraticCurveTo(...mid(p, q), ...q); g.stroke(); g.setLineDash([]); };
    for (const [p, q] of LINK) { const A = s.node === p ? q : s.node === q ? p : '', live = A && can.includes(A), i = s.seen.indexOf(p), j = s.seen.indexOf(q), past = i >= 0 && j >= 0 && Math.abs(i - j) === 1; if (past) link(spot(p), spot(q), WHT, 1, 2.2); else if (live && !ship) link(spot(p), spot(q), A === pick ? GOLD : WHT, 1, A === pick ? 2.4 : 1.4, [9, 5]); else link(spot(p), spot(q), ICE, .4, 1, [2, 5]); }
    for (const k in NODE) {
      const [x, y] = spot(k), q = info(k), goalN = k === 'goal', live = can.includes(k), past = s.seen.includes(k), c = goalN ? HOT : live ? k === pick ? GOLD : WHT : ICE, n = goalN ? s.key ? '拾光号' : '微弱信号' : q.n, on = k === pick && live, z = nar ? Z.t : Z.m, up = q.up, y1 = up ? y - 38 : y + 37; gem(g, x, y, live || goalN ? 10 : 7, c); if (goalN) { const p = kit.T * .5 % 1; g.strokeStyle = al(HOT, 1 - p); g.beginPath(); g.arc(x, y, 8 + p * 26, 0, TAU); g.stroke(); }
      const al_ = x > b - 70 ? 'right' : x < a + 60 ? 'left' : 'center', X = al_ === 'right' ? x + 20 : al_ === 'left' ? x - 14 : x; const t = live ? s.flow ? '不花天数' : `${cost(s.node, k)} 天` : past && k !== 'start' ? '去过' : '', D = t && !nar ? 17 * K : 0; halo(g, X, up ? y1 + 10 - D : y1, n, z, c, al_, live || goalN ? 600 : 500, live || goalN ? 1 : .62); if (D) T_(g, t, X, up ? y1 + 10 : y1 + D, Z.s, live ? WHT : ICE, live ? .9 : .6, al_); if (on) bracket(g, x, y, 19, GOLD, 1, 1.6);
      { const W = width(g, n, z, 600), x0 = al_ === 'right' ? X - W : al_ === 'left' ? X : X - W / 2; tags[k] = [x0 - 8, (up ? y1 + 10 - D : y1) - z - 4, x0 + W + 8, (up ? y1 + 10 : y1 + D) + 8]; }
    }
    let [x, y] = spot(s.node); if (ship) { const p = spot(ship.a), q = spot(ship.b), m = mid(p, q), k = ship.k * ship.k * (3 - 2 * ship.k); x = (1 - k) ** 2 * p[0] + 2 * k * (1 - k) * m[0] + k * k * q[0]; y = (1 - k) ** 2 * p[1] + 2 * k * (1 - k) * m[1] + k * k * q[1]; } gleam(g, x, y, 20, WHT, 1); for (let i = 0; i < 15; i++) { const r = Math.floor((Math.sqrt(8 * i + 1) - 1) / 2), c = i - r * (r + 1) / 2; g.fillStyle = al(WHT, 1); g.fillRect(x - r * 5 + 8, y + (c - r / 2) * 5, 2, 2); }
  }

  /* ---------- 操作 ---------- */
  const inHot = b => hot.find(h => b.x >= h[0] && b.x <= h[2] && b.y >= h[1] && b.y <= h[3]);
  // 点中站点的圆点或它的名字都算
  const nodeAt = b => reach().find(k => { const [x, y] = spot(k), t = tags[k]; return Math.hypot(b.x - x, (b.y - y - (NODE[k].up ? -14 : 14)) * 1.1) < 46 || (t && b.x > t[0] && b.x < t[2] && b.y > t[1] && b.y < t[3]); });
  const scrub = b => { const [a, z] = View.area(); tool.to = clamp((b.x - a - 14) / (z - a - 28), 0, 1); };
  let grab = null;
  return {
    fresh, begin, map, enc, pods, refresh() { if (asking && S().scene === 'map') menu(); }, probe() { act = 'probe'; }, canProbe: () => S().scene === 'enc' && !!S().an && kit.orders.length > 0 && !tool && !S().tuning && !S().an.ready && !act, sense: () => D() ? D().sense[truth()].grav : { c: .5, m: 0, w: .1 }, side, center, on, DAYS, truths: Enc, get tool() { return tool; }, near,
    reset() { tool = ship = pend = grab = act = null; asking = false; pick = ''; hot = []; },
    down(b, x, y) { if (!on() || !b.on) return false; if (tool) { grab = [x, y]; if (tool.k === 'track') scrub(b); return true; } if (S().scene === 'map' && !ship) { const k = nodeAt(b); if (k) choose(k); return true; } const h = !View.narrow && inHot(b); if (h) { kit.give(h[4]); return true; } return !S().tuning; },
    move(b, x, y, w, h) { if (!grab || !tool) return; if (tool.k === 'track') scrub(b); else { tool.me.c = clamp(tool.me.c + (x - grab[0]) / w * 1.7, 0, 1); tool.me.m = clamp(tool.me.m - (y - grab[1]) / h * 1.9, 0, 1); grab = [x, y]; } },
    up() { grab = null; }, cursor: b => on() && !tool && !S().tuning && b.on && (S().scene === 'map' ? !!nodeAt(b) : !View.narrow && !!inHot(b)),
    keys(X, Y, dt) { if (!tool) return false; if (tool.k === 'track') tool.to = clamp(tool.to + X * dt * .5, 0, 1); else { tool.me.c = clamp(tool.me.c + X * dt * .25, 0, 1); tool.me.m = clamp(tool.me.m + Y * dt * .3, 0, 1); } return true; },
    tick(dt) { if (!tool) return; if (tool.k === 'grav') { hold = near() >= 92 ? hold + dt : 0; return; } const v = clamp(tool.to - tool.u, -.42 * dt, .42 * dt), u0 = tool.u; tool.u += v; for (let i = Math.floor(Math.min(u0, tool.u) * 39.99); i <= Math.floor(Math.max(u0, tool.u) * 39.99); i++) if (Math.abs(v) > 0) tool.seen[i] = 1; for (const q of tool.tr.burn) if (!tool.found.includes(q) && Math.abs(tool.u - q) < .015) { tool.found.push(q); Snd.beep(190, .5, .16, 'sawtooth', 90); } },
    report: () => S().log.map(l => ({ ...l, name: l.e ? Enc[l.e].name : '', truth: !l.e ? '' : l.hide ? '真相：没有查明' : `真相：${Enc[l.e].guess[S().truth[l.e]]}` }))
  };
};
