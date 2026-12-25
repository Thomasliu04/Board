/* 朔：没有太阳的行星。改变的玩法是“亮灯能看清，也会暴露”。
   整段都在看板上操作，不用文字选项：
     scan  拖动侦察组去三处倾听；开灯能照出一片地表并多看一处，但暴露加 1 格；巡逻艇的灯照到也会暴露
     ask   用动作应答：按住望舒号＝全舰亮灯，拖望舒号到城边＝熄灯靠近，点三道灯环＝回答三个音，拖侦察组到灯上＝只修灯
     ring  转动三道灯环，让缺口对准下一段航道
   状态在 S.vis，刷新页面后从 scan 或 ask 接着玩。TRUE、SITES、ACTS 是内容，改剧情只动这三处。 */
window.Visits.shuo = kit => {
  const { ICE, GOLD, HOT, WHT, al, stroke, bracket, gleam, clamp, say, line, setOrders, until, wait, goal, Snd, Z, cols, T_, width, fit, para, head, stat, halo, note, block, frame, put, paint, pic, ok, wave } = kit, TAU = 6.2832, { BW, BH } = View;
  const S = () => kit.S, v = () => S().vis, NOTE = [523, 784, 659];

  /* ---------- 内容 ---------- */
  const TRUE = {   // 三种真相。ev 是每处看到的样子
    leave: { t: '他们想被接走', ev: { signal: 'fewer', grav: 'town', track: 'tries' } },
    fix: { t: '他们只想修好灯', ev: { signal: 'fault', grav: 'town', track: 'none' } },
    reckon: { t: '他们要向舰队讨说法', ev: { signal: 'fault', grav: 'fleet', track: 'none' } }
  }, KEYS = Object.keys(TRUE);
  const SITES = {   // at 是画面上的比例位置；s 是每种样子对三种真相的支持度，1 支持，-1 排除
    signal: { n: '灯座', q: '听他们说了什么', at: [.385, .297], who: '伊莎', ev: {
      fewer: { t: '每次报的人数都在变少', say: '每次呼叫都会报人数。这个数一直在变小。', s: [1, -1, -1] },
      fault: { t: '呼叫里夹着一组故障码', say: '呼叫底下夹着一组故障码，是那座灯发出来的。', s: [-1, 1, 1] } } },
    grav: { n: '城后的低地', q: '看那里停着什么', at: [.475, .69], who: '祁遥', ev: {
      town: { t: '只有灯座和一座小城', say: '低地是空的。这里只有灯座和一座小城。', s: [1, 1, -1] },
      fleet: { t: '城后停着一排船', say: '一排船，船头全朝着我们来的方向。没有一艘开着灯。', s: [-1, -1, 1] } } },
    track: { n: '出港的航道', q: '看有没有船离开过', at: [.645, .33], who: '洛川', ev: {
      tries: { t: '有小船一次次试着往外开', say: '很多小船的航迹。每一条都往外走了一段，又折回来。', s: [1, -1, -1] },
      none: { t: '没有船离开过', say: '很干净。八十多年里，没有一艘船离开过。', s: [-1, 1, 1] } } }
  }, SK = Object.keys(SITES);
  const CITY = [.412, .43], HOME = [.68, .69], START = [.7, .44], LAMP = SITES.signal.at;
  // 每种动作在每种真相下的结果。say 对白；ok 当地人同意；more 还要再答一次；save 接走的人；lost 损失的无人机；set 灯环已经对好几道
  const ACTS = {
    light: { n: '全舰亮灯', out: {
      leave: { ok: 1, save: 61, say: [['洛川', '城里的窗户一扇接一扇亮了。他们跑到外面来，在朝我们挥手。'], ['沈砚', '想走的有六十一人。剩下的说，灯得有人守，他们留下。']] },
      fix: { ok: 1, say: [['老葛', '他们提着工具箱出来了。第一句话是问我，带没带三号扳手。'], ['沈砚', '他们不走。他们只想把灯修好。']] },
      reckon: { more: 1, lost: 120, say: [['凯德', '城后的船全动了，把我们围在中间！侦察组被扣下了。'], ['伊莎', '他们没有开火。他们在等一句话，还是那三个音。']] } } },
    dark: { n: '熄灯靠近', out: {
      leave: { more: 1, say: [['洛川', '到了城边，没有人发现。窗户里的人在收拾行李，行李已经落了很厚的灰。'], ['伊莎', '有个孩子看见我们了。他们在问：你们为什么躲着？']] },
      fix: { more: 1, set: 1, say: [['老葛', '贴近了看得很清楚，最外面那道灯环卡住了。我顺手把它拨正了。'], ['伊莎', '有个孩子看见我们了。他们在问：你们为什么躲着？']] },
      reckon: { more: 1, say: [['凯德', '那排船的炮口都擦得很亮，可是没有装弹。'], ['伊莎', '有个孩子看见我们了。他们在问：你们为什么躲着？']] } } },
    answer: { n: '回答三个音', out: {
      leave: { ok: 1, save: 38, say: [['沈砚', '我是望舒号的大副。断航那年，舰队收到过你们的呼叫，没有来。对不起。'], ['伊莎', '他们等的不是道歉，是船。有些人听完就回去了。愿意走的，有三十八人。']] },
      fix: { ok: 1, say: [['沈砚', '我是望舒号的大副。断航那年，舰队收到过你们的呼叫，没有来。对不起。'], ['老葛', '他们说，这句话记下了。现在能不能先把灯修好。']] },
      reckon: { ok: 1, say: [['沈砚', '我是望舒号的大副。断航那年，舰队收到过你们的呼叫，没有来。对不起。'], ['凯德', '那排船熄火了。有个老人说，他父亲等这句话，等了一辈子。']] } } },
    fix: { n: '只修灯，不见人', out: { leave: { say: [['老葛', '无人机到灯座了。城里有人出来看，又回去了。']] }, fix: { say: [['老葛', '无人机到灯座了。他们把工具放在门口，没有出来。']] }, reckon: { say: [['凯德', '那排船一直对着我们，没有动。老葛，手快一点。']] } } }
  };
  const PORT = [.2, .34];   // 灯环要对准的方向，朝看板右上

  /* ---------- 状态 ---------- */
  const fresh = () => ({ phase: 'scan', truth: kit.truth('shuo', KEYS), exp: 0, lit: 0, ev: {}, acts: [], caught: 0, set: 0 });
  let scout, ship, aim, drag, flash, boats, hold, scanning, hover, act, seq, demo, wash, moved, rings, pickR, solved, beam, quit, shut, hush, trail;
  const reset = () => { scout = START.slice(); ship = HOME.slice(); aim = null; drag = ''; flash = null; hold = 0; scanning = ''; hover = ''; act = ''; seq = []; demo = 3; wash = 0; moved = 0; rings = [2.1, -1.9, 1.3]; pickR = 0; solved = 0; beam = 0; quit = false; shut = 0; hush = 0; trail = 0; boats = [[0, .0], [1, .4], [2, .7]].map(([i, u]) => ({ i, u })); }; reset();
  const base = () => ({ open: 2, guard: 1, strike: 0 })[S().pos], used = () => Object.keys(v().ev).length, left = () => Math.max(0, base() + v().lit - used());
  const D = (a, b) => { const p = put(...a), q = put(...b); return Math.hypot(p[0] - q[0], p[1] - q[1]); }, U = b => { const f = frame(); return [clamp((b.x - f.x) / f.w, .2, .79), clamp((b.y - f.y) / f.h, .06, .9)]; }, z = () => View.narrow ? .8 : 1;
  const dimmed = () => wash > .5 ? kit.dim(.85, 'open') : kit.dim(v()?.exp >= 3 ? .34 : .26, 'guard');
  const expose = (n, why) => { const s = v(), a = Math.floor(s.exp); s.exp = Math.min(3, s.exp + n); if (Math.floor(s.exp) > a) { Snd.beep(180, .6, .16, 'sawtooth', 90); if (why && s.exp < 3) line(...why); } };

  /* ---------- 流程 ---------- */
  async function run() {
    const s = S(), again = !!s.vis?.phase; if (!again) s.vis = fresh(); reset(); kit.save('visit'); kit.fleet(false); kit.shot('cruise'); dimmed(); s.mode = 'idle'; s.fin = 'shut';
    if (!again) {
      goal('朔'); await say('洛川', '到了。这颗行星没有太阳，唯一的光是第五座灯。'); Snd.key(); await say('伊莎', '三个音，后面还有一句话：“灯还亮着。你们还在吗？”');
      await say('凯德', '我们没开灯，他们还没发现。先看清楚再说话。');
    }
    if (v().phase === 'ring') return ringPhase(); if (v().phase === 'scan') { await scan(); v().phase = 'ask'; kit.save('visit'); }
    const o = await respond(); return o;
  }
  async function scan() {
    goal('拖动侦察组，停在有波纹的地方'); line('祁遥', '侦察组熄灯下去了，拖着它走就行。躲开巡逻艇的灯，看不清就开一次灯。'); quit = false;
    setOrders([{ k: '空格', t: '开灯', h: '照亮一大片，多看一处；暴露加 1 格', st: 'engine', f: lamp, live: () => ({ off: !!flash || v().exp >= 3 }) }, { t: '不看了，去应答', h: '用手上的证据做决定', st: 'xo', f: () => quit = true }]);
    await until(() => (quit || used() >= SK.length || v().exp >= 3) && !hush); setOrders([]); drag = '';
    if (v().exp >= 3) { v().caught = 1; dimmed(); Snd.alarm(); await say('凯德', '四面都亮起了小灯。他们先围上来了，炮口没有抬。'); await say('沈砚', '他们知道我们在这里了。现在再躲，只会更难看。'); }
    else await say('沈砚', used() >= SK.length ? '三处都看过了。他们还在问那一句：你们还在吗？' : '好。他们还在问那一句：你们还在吗？');
  }
  function lamp() { if (flash || v().exp >= 3) return; v().lit++; flash = { at: scout.slice(), t: 0 }; Snd.beep(520, .5, .12, 'sine', 880); expose(1, ['老葛', '灯开了一下，已经关掉。城里有人抬头了。']); }
  async function look(k) { const s = v(), q = SITES[k], e = q.ev[TRUE[s.truth].ev[k]]; s.ev[k] = 1; hush = 1; Snd.key(); await say(q.who, e.say); hush = 0; if (v().phase === 'scan' && used() < SK.length && !left()) line('沈砚', '时间用完了。想再看一处，就得开灯。'); }
  const can = k => { const s = v(); if (s.acts.includes(k)) return false; if (k === 'dark') return !s.caught && !s.acts.length; if (k === 'fix') return !s.acts.length; return true; };
  async function respond() {
    const s = v();
    for (; ;) {
      act = ''; quit = false; seq = []; demo = 1.2; aim = null; goal(s.acts.length ? '他们在等您的回答' : '用动作回答他们'); line(...(s.acts.length ? ['伊莎', '点灯环，照着他们的三个音答回去。或者让他们看清楚我们。'] : ['伊莎', '望舒号、侦察组和那座灯，都可以动。您想让他们看见什么？']));
      setOrders(s.acts.length ? [] : [{ t: '不应答，离开', h: '他们会继续呼叫', st: 'nav', f: () => quit = true }]); want = true; await until(() => act || quit); want = false; setOrders([]); goal(''); if (quit && !act) return over('gone');
      const k = act, o = ACTS[k].out[s.truth]; s.acts.push(k); act = ''; S().path.push(ACTS[k].n); if (k === 'light') { wash = .001; dimmed(); Snd.on(); kit.dim(.85, 'open'); await wait(2.2); }
      if (o.lost && !s.caught) { s.took = o.lost; S().dr = Math.max(0, S().dr - o.lost); } if (o.save) s.save = Math.max(s.save || 0, o.save); if (o.set) s.set = o.set; if (o.ok) { s.ok = 1; S().dr = Math.min(1200, S().dr + (s.took || 0)); }
      for (const l of o.say) await say(...l); if (!o.more || s.ok) break;
      // 熄灯靠近之后再亮灯：想走和想修灯的人会原谅，要讨说法的人还要一句话
      kit.save('visit');
    }
    return ringPhase();
  }
  async function ringPhase() {
    const s = v(); s.phase = 'ring'; kit.save('visit'); rings = [2.1, -1.9, 1.3]; for (let i = 0; i < s.set; i++) rings[i] = 0; mode = 'ring'; dimmed(); goal('转动三道灯环，让缺口对准下一段航道');
    line('老葛', s.set ? '最外面那道已经正了。转一道，里面那道会跟着反转一点，从外往里来。' : '三道环都转歪了，光散着，照不远。转一道，里面那道会跟着反转一点，从外往里来。');
    setOrders([{ t: '让老葛来转', h: '花一点时间，结果一样', st: 'engine', f: () => auto = true }]); await until(() => solved > .9); setOrders([]); goal(''); mode = 'beam'; beam = 0; Snd.key(); Snd.on();
    if (s.ok) wash = Math.max(wash, .001); await wait(2.6); if (s.ok) await say('洛川', '光柱伸出去了……前面的航道稳住了。我看见两颗星球，在很远的地方。'); else { shut = 1; await say('洛川', '光柱伸出去了，航道能走了。可是城里的窗户，一扇一扇关上了。'); } await say('伊莎', '灯座的底下有刻痕。它的年纪，比人类所有的历史都久。'); return over(s.ok ? 'lit' : 'shut');
  }
  function over(k) {
    const s = v(), T = TRUE[s.truth].t, by = s.acts, tech = !s.ok ? '' : by.includes('dark') ? 'dark' : by.includes('answer') ? 'name' : '', isNew = tech && kit.learn(tech), Q = window.Worlds.TECHS[tech];
    const note = { lit: { leave: `接走了 ${s.save} 人，剩下的人守着灯`, fix: '和他们一起修好了灯', reckon: '说了那句迟到八十多年的话' }[s.truth], shut: '修好了灯，没有和他们说话', gone: '听见了，没有应答' }[k];
    kit.record('shuo', k === 'gone' ? { state: 'heard', note } : { state: k === 'lit' ? 'lit' : 'been', road: 1, truth: s.truth, note });
    const txt = { lit: { leave: ['守灯的老人不肯走。他说，灯亮着，就得有人在。', '船离港的时候，城里的人把所有窗户都打开了，好让我们看得久一点。'], fix: ['他们没有问舰队为什么没来，只问下一座灯修好了没有。', '我说还没有。他们把工具箱塞给了老葛。'], reckon: ['那排船后来跟了我们很久，没有靠近，也没有离开。', '洛川说，他们在替我们照着后面。'] }[s.truth], shut: ['灯比以前更亮，航道能走了。', '我们离开时，没有人出来。呼叫也停了，他们大概觉得，我们和当年一样。'], gone: ['我们没有开灯，也没有回答。', '往回走了很远，三个音还在响。每 6 小时一次，一次都没有漏。'] }[k];
    S().fin = k === 'lit' ? 'keeper' : 'leave'; const nx = k === 'lit' ? '朔成了补给点：以后去“霁”，时间会多 1 天。' : k === 'shut' ? '航线接通了，但朔不会给您补给。' : '';
    kit.finish(`<p class="q">舰长日志　朔</p><h2>${{ lit: '还有人在', shut: '关上的窗', gone: '没有回答' }[k]}</h2>${txt.map(t => `<p>${t}</p>`).join('')}<dl><div><dt>真相</dt><dd class="s">${k === 'gone' && used() < 2 ? '没有查明' : T}</dd></div><div><dt>您的应答</dt><dd class="s">${by.map(a => ACTS[a].n).join('，') || '没有应答'}</dd></div><div><dt>暴露</dt><dd>${Math.floor(s.exp)} / 3</dd></div><div><dt>接走</dt><dd>${s.save || 0} 人</dd></div></dl>${tech ? `<div class="gain"><svg viewBox="0 0 96 96" aria-hidden="true">${Glyphs.tech[Q.n]}</svg><p><b>${isNew ? '学会了' : '已经学会'}“${Q.n}”</b>${Q.make}。代价：${Q.cost}。</p></div>` : k === 'lit' ? '<p class="q">这次没有学到新做法。换一种方式应答，会有不同的收获。</p>' : ''}${nx ? `<p>${nx}</p>` : ''}<p class="q">再来一次，他们呼叫的原因会变。</p>`);
  }
  let mode = '', auto = false, want = false;

  /* ---------- 每帧推进 ---------- */
  const PATH = [[[.33, .52], [.42, .60], [.50, .52], [.47, .38], [.40, .56]], [[.55, .22], [.61, .42], [.68, .45], [.70, .27], [.62, .16]], [[.40, .80], [.52, .84], [.60, .72], [.53, .58], [.43, .66]]];
  const pos = q => { const P = PATH[q.i], n = P.length, f = q.u * n, i = Math.floor(f) % n, t = f - Math.floor(f), a = P[(i + n - 1) % n], b = P[i], c = P[(i + 1) % n], d = P[(i + 2) % n], h = j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3); return [h(0), h(1)]; };
  const CONE = 88, WIDE = .36, sees = (q, p) => { const a = put(...pos(q)), b = put(...p), dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy), k = frame().k; if (d > CONE * k) return false; let t = Math.atan2(dy, dx) - q.a; t = Math.atan2(Math.sin(t), Math.cos(t)); return Math.abs(t) < WIDE || d < 13 * k; };
  const fly = (p, to, sp, dt) => { const d = D(p, to), m = sp * frame().k * dt; if (d < 1) return 0; const k = Math.min(1, m / d); p[0] += (to[0] - p[0]) * k; p[1] += (to[1] - p[1]) * k; return d; };
  function tick(dt) {
    const s = v(); if (!s || S().done) return; if (wash) wash = Math.min(1, wash + dt * .5); if (shut) shut = Math.min(2, shut + dt * .4);
    if (flash && (flash.t += dt) > 4.2) flash = null;
    if (mode === 'ring') { if (auto) { const i = rings.findIndex(a => Math.abs(a) > .02); if (i >= 0) turn(i, clamp(-rings[i], -dt * 1.6, dt * 1.6)); } solved = rings.every(a => Math.abs(a) < .09) && !drag ? solved + dt : 0; if (solved && !drag) for (let i = 0; i < 3; i++) rings[i] *= Math.exp(-dt * 8); return; } if (mode === 'beam') { beam += dt; return; }
    for (const q of boats) { const a = pos(q); q.u = (q.u + dt * .03) % 1; const b = pos(q), p = put(...a), r = put(...b); if (b[0] !== a[0]) { const w = Math.atan2(r[1] - p[1], r[0] - p[0]) + Math.sin(kit.T * .8 + q.i * 2) * .5; q.a = q.a === undefined ? w : q.a + Math.atan2(Math.sin(w - q.a), Math.cos(w - q.a)) * Math.min(1, dt * 3); } }
    if (s.phase === 'scan') {
      if (aim) fly(scout, aim, 175, dt); if (!s.caught && !hush && D(scout, START) > 24 && boats.some(q => q.a !== undefined && sees(q, scout))) { trail = 1; expose(dt * { open: .8, guard: .5, strike: .35 }[S().pos], ['凯德', '被巡逻艇的灯扫到了，离它远一点！']); } else trail = Math.max(0, trail - dt * 2);
      const k = !quit && !hush && SK.find(k => !s.ev[k] && D(scout, SITES[k].at) < 34 * frame().k); if (k && left() > 0) { if (scanning !== k) { scanning = k; hold = 0; } const h0 = hold; hold += dt / 2; if (Math.floor(h0 * 6) !== Math.floor(hold * 6)) Snd.beep(420 + hold * 420, .06, .05); if (hold >= 1) { scanning = ''; hold = 0; look(k); } } else { scanning = ''; hold = 0; }
    } else if (asking()) {
      if ((demo -= dt) <= 0) { demo = 6.5; if (!seq.length) NOTE.forEach((f, i) => Snd.beep(f, .4, .07, 'triangle', f, i * .42)); }
      if (drag === 'hold' && can('light')) { hold += dt / 1.3; if (hold >= 1) { drag = ''; hold = 0; act = 'light'; } } else if (drag !== 'hold') hold = Math.max(0, hold - dt * 2);
      if (drag === 'ship' && aim) { fly(ship, aim, 92, dt); if (boats.some(q => q.a !== undefined && sees(q, ship))) { trail = 1; expose(dt * .8, ['凯德', '灯扫过来了，停一下，等它过去！']); if (s.exp >= 3) { drag = ''; s.caught = 1; act = ''; ship = HOME.slice(); Snd.alarm(); dimmed(); line('凯德', '被看见了，四面的小灯都亮了。躲不过去了，得说句话。'); } } if (D(ship, CITY) < 46 * frame().k) { drag = ''; act = 'dark'; } } else trail = Math.max(0, trail - dt * 2);
      if (!drag && !act && !s.acts.includes('dark') && D(ship, HOME) > 1 && !aim) fly(ship, HOME, 70, dt); if (!drag && !act && !v().acts.includes('fix')) fly(scout, START, 120, dt);
      if (drag === 'scout' && aim) { fly(scout, aim, 210, dt); if (D(scout, LAMP) < 34 * frame().k) { drag = ''; act = 'fix'; } }
    }
  }
  const asking = () => v()?.phase === 'ask' && !act && !mode && want;
  const turn = (i, d) => { const was = rings.map(a => Math.abs(a) < .09); rings[i] += d; if (i < 2) rings[i + 1] -= d * .5; rings = rings.map(a => Math.atan2(Math.sin(a), Math.cos(a))); rings.forEach((a, j) => { if (Math.abs(a) < .09 && !was[j]) Snd.beep(NOTE[j], .4, .1, 'triangle'); }); };

  /* ---------- 操作 ---------- */
  const RR = () => [150, 108, 66].map(r => r * (View.narrow ? .8 : 1)), RC = () => { const [a, b] = View.area(); return [(a + b) / 2, View.narrow ? 190 : BH * .5]; }, LR = [21, 37, 53];
  const dist = (b, p) => { const q = put(...p); return Math.hypot(b.x - q[0], b.y - q[1]); };
  const ringAt = b => { if (mode === 'ring') { const [x, y] = RC(), d = Math.hypot(b.x - x, b.y - y), i = RR().map(r => Math.abs(r - d)), m = Math.min(...i); return m < 24 ? i.indexOf(m) : -1; } const d = dist(b, LAMP); if (d > 66) return -1; const i = LR.map(r => Math.abs(r - d)); return i.indexOf(Math.min(...i)); };
  const pickAt = b => { if (mode === 'ring') return ringAt(b) >= 0 ? 'ring' : ''; if (v().phase === 'scan') return 'scout'; if (!asking()) return ''; if (dist(b, ship) < 44) return 'ship'; if (can('fix') && dist(b, scout) < 36) return 'scout'; if (can('answer') && ringAt(b) >= 0) return 'lamp'; return ''; };
  function tap(i) { demo = 7; seq.push(i); Snd.beep(NOTE[i], .5, .15, 'triangle'); if (seq[seq.length - 1] !== seq.length - 1) { seq = []; demo = 1.6; Snd.beep(150, .2, .1, 'square', 110); line('伊莎', '顺序不对。再听一遍，看哪道灯环先亮。'); } else if (seq.length === 3) act = 'answer'; }
  let start = null, ang = 0;
  const self = {
    run, tick, reset() { reset(); mode = ''; auto = want = false; }, posture() { if (v()?.phase === 'scan') line('沈砚', { open: '展开。不开灯也能看两处，但队形大，更容易被照到。', guard: '收拢。不开灯只能看一处，不容易被照到。', strike: '突击阵形。飞得最隐蔽，不开灯什么也看不清。' }[S().pos]); dimmed(); },
    down(b) { const k = pickAt(b); start = [b.x, b.y]; if (!k) return true; if (k === 'ring') { pickR = ringAt(b); drag = 'ring'; auto = false; const [x, y] = RC(); ang = Math.atan2(b.y - y, b.x - x); } else if (k === 'lamp') tap(ringAt(b)); else if (k === 'ship') { drag = 'hold'; aim = null; } else { drag = 'scout'; aim = U(b); } return true; },
    move(b) { if (!v()) return; hover = drag ? '' : pickAt(b); if (drag === 'ring') { const [x, y] = RC(), a = Math.atan2(b.y - y, b.x - x), d = Math.atan2(Math.sin(a - ang), Math.cos(a - ang)); ang = a; turn(pickR, d); return; } if (drag === 'hold' && start && Math.hypot(b.x - start[0], b.y - start[1]) > 10) { if (can('dark')) { drag = 'ship'; hold = 0; } else { start = null; line('洛川', v().caught ? '他们已经看见我们了，没法再悄悄靠过去。' : '已经在城边了。按住望舒号，就能亮灯。'); } } if (drag === 'ship' || drag === 'scout') aim = U(b); },
    up() { if (drag === 'ship') aim = null; if (v()?.phase !== 'scan' && drag === 'scout') aim = null; drag = ''; start = null; }, cursor: b => !!pickAt(b) && v().phase !== 'scan',
    keys(X, Y, dt) { if (mode === 'ring') { if (X) { auto = false; turn(pickR, X * dt * 1.1); } return; } const s = v(); if (!s) return; if (s.phase === 'scan') { const p = scout; aim = [clamp(p[0] + X * .05, .2, .79), clamp(p[1] - Y * .14, .06, .9)]; } else if (asking() && can('dark')) { drag = 'ship'; aim = [clamp(ship[0] + X * .05, .2, .79), clamp(ship[1] - Y * .14, .06, .9)]; } },
    digit(n) { if (mode === 'ring') { if (n <= 3 && !kit.orders[n - 1]) pickR = n - 1; return n > 1; } if (!asking() || n < 2) return false; const k = [, , 'light', 'answer', 'fix'][n]; if (k && can(k)) act = k; return true; },
    space() { if (v()?.phase !== 'scan' || !kit.orders.length) return false; lamp(); return true; },
    back, side, center
  };

  /* ---------- 画图 ---------- */
  const lc = document.createElement('canvas'); lc.width = lc.height = 512; const lg = lc.getContext('2d');
  // 用探照灯版地表照出一块圆形区域
  function shine(g, x, y, r, a) {
    const m = pic('shuo-lit'), f = frame(); if (!ok(m) || a <= 0 || r < 2) return; const kx = m.naturalWidth / f.w, ky = m.naturalHeight / f.h; lg.globalCompositeOperation = 'source-over'; lg.clearRect(0, 0, 512, 512);
    const X0 = Math.max(f.x, x - r), Y0 = Math.max(f.y, y - r), X1 = Math.min(f.x + f.w, x + r), Y1 = Math.min(f.y + f.h, y + r); if (X1 <= X0 || Y1 <= Y0) return; const q = 256 / r; lg.drawImage(m, (X0 - f.x) * kx, (Y0 - f.y) * ky, (X1 - X0) * kx, (Y1 - Y0) * ky, (X0 - x + r) * q, (Y0 - y + r) * q, (X1 - X0) * q, (Y1 - Y0) * q);
    lg.globalCompositeOperation = 'destination-in'; const c = lg.createRadialGradient(256, 256, 0, 256, 256, 256); c.addColorStop(0, 'rgba(0,0,0,1)'); c.addColorStop(.45, 'rgba(0,0,0,.85)'); c.addColorStop(.8, 'rgba(0,0,0,.28)'); c.addColorStop(1, 'rgba(0,0,0,0)'); lg.fillStyle = c; lg.fillRect(0, 0, 512, 512);
    g.globalAlpha = a; g.drawImage(lc, x - r, y - r, 2 * r, 2 * r); g.globalAlpha = 1;
  }
  const breath = t => t < .3 ? t / .3 : Math.max(0, 1 - Math.max(0, t - 2.2) / 2);   // 开灯：很快亮起，慢慢暗下去
  function back(g) {
    g.fillStyle = '#01040a'; g.fillRect(0, 0, BW, BH); if (mode === 'ring') { const m = pic('lamp'), f = View.narrow ? { x: BW / 2 - BW * .42, y: 40, w: BW * .84, h: BH * .84 } : { x: 0, y: 0, w: BW, h: BH }; if (ok(m)) g.drawImage(m, f.x, f.y, f.w, f.h); g.fillStyle = 'rgba(1,4,10,.5)'; g.fillRect(0, 0, BW, BH); return; }
    paint(g, 'shuo'); const s = v(), k = frame().k; if (!s) return; const [x, y] = put(...scout);
    if (!mode) shine(g, x, y, 58 * k, .55); if (flash) shine(g, ...put(...flash.at), 235 * k, breath(flash.t));
    if (wash) { const [a, b] = put(...ship), e = wash * wash * (3 - 2 * wash); shine(g, a, b, (80 + 760 * e) * k, .9); }
    if (shut) { const [a, b] = put(CITY[0] + .004, CITY[1]), r = 100 * k, c = g.createRadialGradient(a, b, 0, a, b, r), e = Math.min(1, shut - 1 > 0 ? shut - 1 : 0); c.addColorStop(0, `rgba(3,3,5,${.93 * e})`); c.addColorStop(.6, `rgba(3,3,5,${.8 * e})`); c.addColorStop(1, 'rgba(3,3,5,0)'); g.fillStyle = c; g.fillRect(a - r, b - r, 2 * r, 2 * r); }
    // 修好的灯：光柱横过整面看板
    if (mode === 'beam') { const e = Math.min(1, beam / 2.2), [lx, ly] = put(...LAMP); g.lineCap = 'round'; for (const [q, o] of [[30, .13], [13, .32], [3, .95]]) { g.strokeStyle = al(o > .9 ? WHT : GOLD, o); g.lineWidth = q * k; g.beginPath(); g.moveTo(lx, ly); g.lineTo(lx + (BW - lx) * e, ly - ly * .72 * e); g.stroke(); } g.lineCap = 'butt'; }
  }
  const pathOf = (g, P, c, a, w) => { g.beginPath(); P.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.closePath(); g.fillStyle = `rgba(3,9,16,${.9 * a})`; const m = g.globalCompositeOperation; g.globalCompositeOperation = 'source-over'; g.fill(); g.globalCompositeOperation = m; g.strokeStyle = al(c, a); g.lineWidth = w; g.stroke(); };
  // 望舒号俯视：长船身，两侧机库
  function hull(g, x, y, a, s, c, o = 1) { const C = Math.cos(a), N = Math.sin(a), t = P => P.map(([p, q]) => [x + (p * C - q * N) * s, y + (p * N + q * C) * s]); pathOf(g, t([[-20, -4], [-18, -11], [2, -11], [8, -6], [8, 6], [2, 11], [-18, 11], [-20, 4]]), c, o * .8, 1); pathOf(g, t([[-30, -4], [18, -5], [34, 0], [18, 5], [-30, 4]]), c, o, 1.4); stroke(g, t([[-24, 0], [26, 0]]), c, o * .55, .8); for (const q of [-14, -8, -2]) for (const e of [-1, 1]) stroke(g, t([[q, 7 * e], [q + 4, 7 * e]]), c, o * .8, 1.4); }
  // 侦察组：一支楔形，和美术初稿一致
  function wedge(g, x, y, a, s, c) { const C = Math.cos(a), N = Math.sin(a); for (let i = 0; i < 15; i++) { const r = Math.floor((Math.sqrt(8 * i + 1) - 1) / 2), q = i - r * (r + 1) / 2 - r / 2, p = 12 - r * 7, X = x + (p * C - q * 7 * N) * s, Y = y + (p * N + q * 7 * C) * s, t = ([u, w]) => [X + (u * C - w * N) * s, Y + (u * N + w * C) * s]; stroke(g, [t([-1.6, -2.2]), t([2.2, 0]), t([-1.6, 2.2])], c, 1, 1.4); } }
  let face = Math.PI;
  function boat(g, q, k) { if (q.a === undefined) return; const [x, y] = put(...pos(q)), r = CONE * k, c = g.createRadialGradient(x, y, 0, x, y, r); c.addColorStop(0, al(GOLD, .42)); c.addColorStop(1, al(GOLD, 0)); g.fillStyle = c; g.beginPath(); g.moveTo(x, y); g.arc(x, y, r, q.a - WIDE, q.a + WIDE); g.fill(); const C = Math.cos(q.a), N = Math.sin(q.a), t = ([p, w]) => [x + (p * C - w * N) * k, y + (p * N + w * C) * k]; pathOf(g, [[9, 0], [3, -3.6], [-8, -3.6], [-8, 3.6], [3, 3.6]].map(t), GOLD, 1, 1.3); }
  const lampRings = (g, x, y, R, A, c, w, lit) => R.forEach((r, i) => { const on = lit(i); g.strokeStyle = al(on ? WHT : c, on ? 1 : .8); g.lineWidth = on ? w * 1.7 : w; g.beginPath(); g.arc(x, y, r, A(i) + .42, A(i) - .42 + TAU); g.stroke(); });
  function evidence(g, k, K, n) {
    const s = v(), e = TRUE[s.truth].ev[k], [x, y] = put(...SITES[k].at), k_ = frame().k;
    if (k === 'signal') { const X = x - 176 * n, Y = y - 6; stroke(g, [[x - 60 * k_, y], [X + 118 * n, Y]], GOLD, .8, 1); for (let i = 0; i < 5; i++) { const yy = Y - 34 * n + i * 17 * n; if (e === 'fewer') { const c = [18, 15, 11, 8, 6][i]; for (let j = 0; j < c; j++) { g.fillStyle = al(i === 4 ? GOLD : WHT, .95); g.fillRect(X + j * 6 * n, yy, 3 * n, 10 * n); } } else for (let j = 0; j < 18; j++) { const bad = j === 7 || j === 8 || j === 12; g.fillStyle = al(bad ? HOT : WHT, bad ? 1 : .7); g.fillRect(X + j * 6 * n, yy + (bad ? -3 : 0) * n, 3 * n, (bad ? 16 : 10) * n); } } }
    if (k === 'grav') { if (e === 'fleet') for (let i = 0; i < 7; i++) { const X = x + (i - 3) * 27 * k_, Y = y + Math.abs(i - 3) * 4 * k_; pathOf(g, [[0, -17], [5, -5], [5, 13], [-5, 13], [-5, -5]].map(([a, b]) => [X + a * k_, Y + b * k_]), GOLD, 1, 1.4); } else { for (let i = 1; i < 5; i++) { g.strokeStyle = al(ICE, .75 - i * .13); g.lineWidth = 1; g.beginPath(); g.ellipse(x, y, i * 19 * k_, i * 9 * k_, 0, 0, TAU); g.stroke(); } } }
    if (k === 'track') { if (e === 'tries') for (let i = 0; i < 6; i++) { const L = (62 + (i * 29) % 50) * k_, a = -.75 + i * .24, X = x + Math.cos(a) * L, Y = y + Math.sin(a) * L * .7; g.strokeStyle = al(WHT, .9); g.lineWidth = 1.3; g.setLineDash([5, 4]); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + (X - x) * .5 - 8, y + (Y - y) * .5 - 14, X, Y); g.quadraticCurveTo(x + (X - x) * .5 + 8, y + (Y - y) * .5 + 12, x + 4, y + 5); g.stroke(); g.setLineDash([]); stroke(g, [[X - 4, Y - 4], [X + 4, Y + 4]], HOT, 1, 1.8); stroke(g, [[X + 4, Y - 4], [X - 4, Y + 4]], HOT, 1, 1.8); } else for (let i = 0; i < 3; i++) { g.strokeStyle = al(ICE, .6 - i * .15); g.lineWidth = 1; g.setLineDash([2, 7]); g.beginPath(); g.arc(x, y, (26 + i * 20) * k_, -1.2, 1.2); g.stroke(); g.setLineDash([]); } }
    if (View.narrow && s.phase === 'scan') note(g, 'ev-' + k, x + (k === 'signal' ? -120 * n : 0), y + (k === 'signal' ? 78 * n : k === 'grav' ? 46 * k_ : 66 * k_), SITES[k].ev[e].t, Z.t, GOLD);   // 宽屏的原话在左栏，画面里只留图形；手机到应答时也只留图形，给动作让地方
  }
  function center(g, a, b, K) {
    const s = v(); if (!s) return; const n = View.narrow ? .62 : 1, k = frame().k, T = kit.T, [lx, ly] = put(...LAMP); g.globalCompositeOperation = 'lighter';
    if (mode === 'ring') return ringBoard(g, a, b, K);
    if (mode === 'beam') { const e = Math.min(1, beam / 2.2); gleam(g, lx, ly, 70 * k, GOLD); lampRings(g, lx, ly, LR.map(r => r * k), () => -.33, GOLD, 1.6, () => true); if (e >= 1) for (const [q, m, u] of [[.735, '涟', 0], [.76, '霭', 1]]) { const X = View.narrow ? b - 30 : q * BW, Y = ly - ly * .72 * ((X - lx) / (BW - lx)) + (u ? 44 : -26); gleam(g, X, Y, 13, GOLD); halo(g, X, Y + (u ? 30 : -13), m, Z.l, WHT); } return; }
    // 动作的写法：宽屏分两行，上面是结果，下面是手势；手机地方小，并成一行
    const act_ = (key, x, y, how, t, o = {}, c = WHT) => View.narrow ? note(g, key, x, y, how ? `${how}：${t}` : t, Z.t, c, o) : note(g, key, x, y - (o.up && how ? Z.s * 1.4 : 0), t, Z.m, c, { ...o, sub: how });
    if (View.narrow) { block(a, 54, (b - a) * .54, 16); block(b - 92 * K, 54, 92 * K, 20); block(a, BH - 60 - 56 * K, b - a, 60 * K); }
    if (!wash) for (const q of boats) boat(g, q, k);
    if (s.caught && !wash || s.took && !s.ok) for (let i = 0; i < 9; i++) { const A_ = i / 9 * TAU + T * .05, [x, y] = put(...ship), X = x + Math.cos(A_) * 82 * k, Y = y + Math.sin(A_) * 48 * k; gleam(g, X, Y, 12 * k, GOLD); }
    const scan = s.phase === 'scan', ask = asking();
    if (scan) { for (const q of SK) { const [x, y] = put(...SITES[q].at); block(x - 13 * k, y - 13 * k, 26 * k, 26 * k); } if (!drag) { const [x, y] = put(...scout); block(x - 18 * k, y - 18 * k, 36 * k, 36 * k); } }
    // 三处可看的地方
    for (const q of SK) { if (s.ev[q]) { evidence(g, q, K, n); continue; } if (!scan) continue; const [x, y] = put(...SITES[q].at), c = left() > 0 ? ICE : HOT; for (let i = 0; i < 2; i++) { const u = (T * .4 + i / 2) % 1; g.strokeStyle = al(c, .85 * (1 - u)); g.lineWidth = 1.2; g.beginPath(); g.arc(x, y, (8 + u * 28) * k, 0, TAU); g.stroke(); } const up = q === 'signal', Y = up ? y - 46 * k : y + 52 * k; note(g, 'site-' + q, x, up && !View.narrow ? Y - Z.s * 1.4 : Y, SITES[q].n, Z.m, WHT, { sub: View.narrow ? '' : SITES[q].q, up, or: [[x, up ? y + 52 * k : y - 46 * k - (View.narrow ? 0 : Z.s * 1.4), 'center'], [x - 24 * k, y + 5, 'right'], [x + 24 * k, y + 5, 'left']] }); if (scanning === q) { g.strokeStyle = al(WHT, 1); g.lineWidth = 3; g.beginPath(); g.arc(x, y, 37 * k, -1.57, -1.57 + TAU * hold); g.stroke(); } else if (!left() && D(scout, SITES[q].at) < 34 * k) note(g, 'late', x, y + 52 * k + 36 * K, '时间用完了，先开灯', Z.t, HOT); }
    // 望舒号
    { const [x, y] = put(...ship), on = hover === 'ship' && ask, to = put(...CITY); if (drag === 'ship' && aim) face = Math.atan2(put(...aim)[1] - y, put(...aim)[0] - x); else if (!s.acts.includes('dark')) face = Math.atan2(to[1] - y, to[0] - x); if (wash) gleam(g, x, y, 90 * k * wash, WHT, .8); hull(g, x, y, face, .95 * k * (View.narrow ? 1.25 : 1), trail && drag === 'ship' ? HOT : on ? WHT : ICE); if (hold && drag === 'hold') { g.strokeStyle = al(WHT, 1); g.lineWidth = 3.4; g.beginPath(); g.arc(x, y, 44 * k, -1.57, -1.57 + TAU * hold); g.stroke(); gleam(g, x, y, 60 * hold * k, WHT, .8 * hold); }
      // 能做的动作：上面一行是结果，下面一行是手势
      if (ask && drag !== 'ship') { bracket(g, x, y, 42 * k, ICE, on ? 1 : .6, 1.2, 30 * k); block(x - 42 * k, y - 30 * k, 84 * k, 60 * k); if (can('light')) act_('light', x + (s.acts.includes('dark') ? 72 * k : 0), y - 39 * k, View.narrow ? '按住' : '按住望舒号', '全舰亮灯', { up: 1 }); if (can('dark')) { act_('dark', x, y + 34 * k + Z.m, '拖到城边', '熄灯靠近'); stroke(g, [[x + (to[0] - x) * .14, y + (to[1] - y) * .14], [x + (to[0] - x) * .82, y + (to[1] - y) * .82]], ICE, .4, 1.1, [3, 7]); } } else if (scan) halo(g, x, y + 32 * k + 7, '望舒号', Z.t, ICE, 'center', 500);
      if (drag === 'ship') { g.strokeStyle = al(GOLD, .9); g.lineWidth = 1.4; g.setLineDash([6, 5]); g.beginPath(); g.arc(...to, 46 * k, 0, TAU); g.stroke(); g.setLineDash([]); halo(g, to[0], to[1] + 66 * k, '城边', Z.m, GOLD); } }
    // 侦察组
    if (scan || (ask && can('fix'))) { const [x, y] = put(...scout), t = aim && drag === 'scout' ? put(...aim) : null; if (t && Math.hypot(t[0] - x, t[1] - y) > 3) self.a = Math.atan2(t[1] - y, t[0] - x); wedge(g, x, y, self.a ?? 3.5, (View.narrow ? 1.1 : 1.05) * Math.max(k, .7), trail && scan ? HOT : WHT); if (trail && scan) { bracket(g, x, y, 28, HOT, 1, 1.8); halo(g, x, y - 34, '被照到了', Z.m, HOT); } else if (scan && !drag && !scanning) note(g, 'scout', x, y - 26 * k - 5, '侦察组', Z.m, GOLD, { up: 1, or: [[x + 18 * k + 9, y + 5, 'left'], [x - 18 * k - 9, y + 5, 'right'], [x, y + 26 * k + Z.m, 'center']] }); if (ask && drag !== 'scout') { block(x - 18 * k, y - 18 * k, 36 * k, 36 * k); act_('fix', x, y - 25 * k, '拖到灯上', '只修灯', { up: 1 }); } if (flash) gleam(g, x, y, 40 * breath(flash.t), WHT, .9); }
    // 灯环与三个音
    if (ask && can('answer')) { const t = 6.5 - demo, d = seq.length ? -1 : Math.floor(t / .42), on = i => seq.includes(i) || (!seq.length && t < 1.26 && d === i); lampRings(g, lx, ly, LR.map(r => r * k * (View.narrow ? 1.3 : 1)), i => -.4 + i * 2.1, GOLD, 3, on); block(lx - 56 * k, ly - 56 * k, 112 * k, 112 * k); act_('answer', lx, View.narrow ? ly + 92 * k : ly + 60 * k + Z.m, seq.length ? '' : View.narrow ? '照着亮的顺序点' : '照着亮的顺序点灯环', seq.length ? `已答 ${seq.length} / 3` : '回答三个音', {}, seq.length ? GOLD : WHT); }
    if (View.narrow) { const w = b - a - 16; bars(g, a + 8, 58, w * .5, K); T_(g, scan ? `还能看 ${left()} 处` : '', b - 8, 58 + 13, Z.t, WHT, 1, 'right', 600); guesses(g, a + 8, BH - 46 - 56 * K, w, K, true); }
  }
  const bars = (g, x, y, w, K) => { const s = v(); for (let i = 0; i < 3; i++) { const q = clamp(s.exp - i, 0, 1), W = w / 3 - 5, X = x + i * w / 3, c = s.exp >= 2 ? HOT : GOLD; g.fillStyle = al(GOLD, .1); g.fillRect(X, y, W, 10); g.fillStyle = al(c, .9); g.fillRect(X, y, W * q, 10); g.strokeStyle = al(c, .6); g.lineWidth = .9; g.strokeRect(X, y, W, 10); } };
  const cardH = () => View.K > 1.2 ? 31 : 37;
  // small 是手机竖屏。返回最下面的纵坐标
  function guesses(g, x, y, w, K, small) {
    const s = v(), seen = SK.filter(k => s.ev[k]).map(k => SITES[k].ev[TRUE[s.truth].ev[k]].s), h = (small ? 19 : cardH()) * K, z = Z.m, pad = small ? 8 : 13, tag = KEYS.every(q => pad + width(g, TRUE[q].t, z, 600) + 11 * K + Z.s * 3 < w); KEYS.forEach((q, i) => {   // tag：每一行都放得下“已排除”才写
      const m = seen.map(e => e[i]), no = m.includes(-1), yes = m.length && !no, Y = y + i * h, ty = Y + (small ? 13 : cardH() / 2 + 2.5) * K, X = x + pad, n = width(g, TRUE[q].t, z, 600); if (!small) { g.fillStyle = al(ICE, yes ? .16 : no ? .03 : .08); g.fillRect(x, Y, w, h - 6); g.fillStyle = al(yes ? WHT : ICE, yes ? 1 : no ? .25 : .6); g.fillRect(x, Y, 2.5, h - 6); }
      T_(g, TRUE[q].t, X, ty, z, WHT, no ? .5 : 1, 'left', 600); if (no) stroke(g, [[X - 3, ty - z * .34], [X + n + 3, ty - z * .34]], HOT, .9, 1.5); if (tag && (no || yes)) T_(g, no ? '已排除' : '说得通', X + n + 11 * K, ty, Z.s, ICE, no ? .6 : .95);
    }); return y + 3 * h;
  }
  function side(g, x0, x1, top, ty) {
    const s = v(), K = View.K, tight = K > 1.2, { lx, lw, rx, rw } = cols(); if (!s) return; let y = top; const scan = s.phase === 'scan';
    const expo = y => { head(g, '暴露', lx, y, lw, s.exp >= 2 ? HOT : ICE, `${Math.floor(s.exp)} / 3 格`); bars(g, lx, y + 19, lw, K); return y + 29; };
    // two 是两行一处：地方在上，看到的在下。小窗口只写看到的
    const seen = (y, two) => { head(g, '看过的地方', lx, y, lw); y += 29 * K; for (const k of SK) { const e = s.ev[k] && SITES[k].ev[TRUE[s.truth].ev[k]]; if (two || !e) T_(g, SITES[k].n, lx, y, Z.s, ICE, e ? .85 : .55, 'left', 600); if (e) fit(g, e.t, lx, two ? y + 21 * K : y, two ? Z.m : Z.t, lw, WHT, .95); y += (two ? e ? 53 : 28 : 24) * K; } return y; };
    // 左栏：侦察时最要紧的是还能看几处；应答时是看到了什么
    if (scan) {
      if (tight) { head(g, '侦察', lx, y, lw, ICE, `还能看 ${left()} 处`); y += 27 * K; } else { head(g, '侦察', lx, y, lw, ICE, { open: '展开', guard: '护卫', strike: '突击' }[S().pos] + '阵形'); y = stat(g, '还能看', left(), '处', lx, y + 30 * K, Z.xl, left() ? WHT : HOT) + 25; }
      y = para(g, tight ? '开灯能多看一处，暴露加 1 格。' : '开一次灯，多看一处，暴露加 1 格。满 3 格，他们会先围上来。', lx, y, Z.s, lw, WHT, .8) + 12 * K; y = expo(y); seen(y + 28 * K);
    } else { y = seen(y, !tight); expo(y + 14 * K); }
    // 右栏：收到的呼叫，和它可能的原因
    y = top; head(g, '收到的呼叫', rx, y, rw, ICE, '每 6 小时一次'); const wh = Math.min(62 * K, BH - 29 - (92 + 3 * cardH()) * K - top); if (wh > 30 * K) { wave(g, rx, y + 14, rw, wh); y += wh + 56 * K; } else y += 29 * K;   // 窗口太小就不画波形，先保证三种可能都看得到
    fit(g, '“灯还亮着。你们还在吗？”', rx - 4, y, Z.n, rw + 4, WHT, 1, 'left', 600); y += 36 * K; head(g, '他们为什么呼叫', rx, y, rw); guesses(g, rx, y + 17, rw, K);
  }
  function ringBoard(g, a, b, K) {
    const [x, y] = RC(), R = RR(), dir = -Math.atan2(PORT[1], 1) - .15, T = kit.T, w = View.narrow ? 11 : 15; const m = g.createRadialGradient(x, y, 20, x, y, R[0] + 60); m.addColorStop(0, 'rgba(1,5,11,.75)'); m.addColorStop(.75, 'rgba(1,5,11,.55)'); m.addColorStop(1, 'rgba(1,5,11,0)'); g.globalCompositeOperation = 'source-over'; g.fillStyle = m; g.fillRect(x - 260, 0, 520, BH); g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 120; i++) { const t = i * TAU / 120, r = R[0] + 14; stroke(g, [[x + Math.cos(t) * r, y + Math.sin(t) * r], [x + Math.cos(t) * (r + (i % 10 ? 4 : 9)), y + Math.sin(t) * (r + (i % 10 ? 4 : 9))]], ICE, .5, .8); }
    const ex = x + Math.cos(dir) * 330, ey = y + Math.sin(dir) * 330, good = rings.filter(q => Math.abs(q) < .09).length; stroke(g, [[x + Math.cos(dir) * (R[0] + 28), y + Math.sin(dir) * (R[0] + 28)], [ex, ey]], GOLD, .9, 1.6, [8, 6]); { const X = x + Math.cos(dir) * (R[0] + 34), Y = y + Math.sin(dir) * (R[0] + 34), C = Math.cos(dir), N = Math.sin(dir); stroke(g, [[X - 9 * C + 7 * N, Y - 9 * N - 7 * C], [X, Y], [X - 9 * C - 7 * N, Y - 9 * N + 7 * C]], GOLD, 1, 2.4); } if (!View.narrow) note(g, 'port', Math.min(b - 70, ex), ey - 14, '下一段航道', Z.m, GOLD, { or: [[ex + 8, ey + Z.m + 12, 'left'], [ex - 8, ey + Z.m + 12, 'right']] });
    R.forEach((r, i) => { const q = dir + rings[i], on = Math.abs(rings[i]) < .09, h = i === pickR && drag === 'ring', c = on ? GOLD : h ? WHT : ICE; for (const [o, l] of [[.18, w + 8], [.5, w], [1, 1.6]]) { g.strokeStyle = al(c, o * (on ? 1 : .85)); g.lineWidth = l; g.beginPath(); g.arc(x, y, r, q + .36, q - .36 + TAU); g.stroke(); } for (let j = 0; j < 40; j++) { const t = q + .5 + j * (TAU - 1) / 39; stroke(g, [[x + Math.cos(t) * (r - w * .32), y + Math.sin(t) * (r - w * .32)], [x + Math.cos(t) * (r + w * .32), y + Math.sin(t) * (r + w * .32)]], c, .6, 1); } });
    // 光从内往外，遇到没对齐的环就散掉
    let reach = 24; for (let i = 2; i >= 0; i--) { if (Math.abs(rings[i]) < .16) reach = i ? (R[i] + R[i - 1]) / 2 : 330; else { reach = R[i] - 6; break; } } gleam(g, x, y, 40 + 5 * Math.sin(T * 3), GOLD); for (const [q, o] of [[18, .22], [7, .55], [2, 1]]) { g.strokeStyle = al(o === 1 ? WHT : GOLD, o); g.lineWidth = q; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(dir) * reach, y + Math.sin(dir) * reach); g.stroke(); }
    if (View.narrow) halo(g, x, 62, `对准 ${good} / 3`, Z.l, good === 3 ? GOLD : WHT); else stat(g, '对准', good, '/ 3', a + 20, 64 + 22 * K, Z.xl, good === 3 ? GOLD : WHT);
  }
  return self;
};
