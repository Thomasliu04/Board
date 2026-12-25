/* 涟：海洋行星，潮民住在深海。改变的玩法是“重力台变成说话的工具”。
   看板上是海的剖面：上面是望舒号，下面是沉在海底的灯，中间的水面就是语言。
     hear  潮民先说一句，玩家给没见过的词猜意思
     scan  三种听法：拖听筒下去听灯，拖着船走看水丘跟不跟，把潮汐往回拖看十天
     talk  抓住水面拉出形状来造句。在灯上方拉就是说灯，在船下方拉就是说船；一句最多两个词，花 1 天
           也可以直接动手：拖无人机下去修灯，或把灯拖到浅海
   状态在 S.vis，刷新页面后接着玩。TRUE、LOOKS、GUESS、REPLY 是内容，改剧情只动这四处。
   词的形状由 form() 决定，玩家拉出的动作由 read() 认，两边要对得上。 */
window.Visits.lian = kit => {
  const { ICE, GOLD, HOT, WHT, al, stroke, bracket, gleam, clamp, say, line, setOrders, until, wait, goal, Snd, Z, cols, T_, width, fit, para, head, halo, note, block, frame, put, paint, pic, ok } = kit, TAU = 6.2832, { BW, BH } = View;
  const S = () => kit.S, v = () => S().vis, CIV = window.Worlds.CIVS.tide, WORDS = Object.keys(CIV.words);
  const LAMP = .36, SHIP = .68, SELF = .52, SEA = .46, RISE = .27, BED = [LAMP, .70], SHOAL = [.66, .535], AT = { lamp: LAMP, ship: SHIP, self: SELF }, PLACE = { lamp: '灯', ship: '船', self: '他们' };

  /* ---------- 内容 ---------- */
  const TRUE = {
    hello: { t: '他们在打招呼', ev: { signal: 'calm', grav: 'follow', track: 'fresh' } },
    warn: { t: '他们在警告灯快坏了', ev: { signal: 'shake', grav: 'guard', track: 'dense' } },
    leave: { t: '他们想让灯离开', ev: { signal: 'calm', grav: 'guard', track: 'even' } }
  }, KEYS = Object.keys(TRUE);
  const LOOKS = {   // s 是每种样子对三种真相的支持度，1 支持，-1 排除
    signal: { n: '灯的声音', who: '伊莎', ev: {
      calm: { t: '灯声平稳', say: '灯声很平稳。它在海底好好地亮着。', s: [1, -1, 1] },
      shake: { t: '灯声在发抖', say: '灯声在发抖。它撑不了太久。', s: [-1, 1, -1] } } },
    grav: { n: '水丘的位置', who: '祁遥', ev: {
      follow: { t: '水丘跟着望舒号走', say: '我们走到哪，它就跟到哪。它在看我们。', s: [1, -1, -1] },
      guard: { t: '水丘守着灯，不肯走远', say: '我们走开，它不跟。它一直守在灯的上方。', s: [-1, 1, 1] } } },
    track: { n: '十天的潮汐', who: '洛川', ev: {
      fresh: { t: '我们靠近后才开始隆起', say: '十天里都很平。我们到了，海面才开始隆起。', s: [1, -1, -1] },
      dense: { t: '一天比一天密', say: '隆起一天比一天密。它越来越急。', s: [-1, 1, -1] },
      even: { t: '十天来节律没有变过', say: '每 11 小时一次，十天来一点没变。这句话它说了很久。', s: [-1, -1, 1] } } }
  }, LK = Object.keys(LOOKS);
  // 没见过的词给三个意思选，第一个是对的
  const GUESS = { 活的: ['活的', '很远', '危险'], 重物: ['重物', '饿', '天黑了'], 痛: ['痛', '高兴', '很冷'], 一起: ['一起', '打架', '太多'], 等: ['等', '再见', '快走'], 不要: ['不要', '谢谢', '下面'] };
  const HINT = { 重物: '它在我们脚下顶起一个尖，一动不动。', 活的: '慢慢鼓起来，又慢慢落下去，像在呼吸。', 一起: '两座水丘靠到一块，变成了一座。', 痛: '水面的边缘一直在发抖。', 等: '升到一半，停住了。', 不要: '水面往下陷，成了一个坑。' };
  // 望舒号说“词@地方”时，潮民怎样回答。r 是他们的话；met 算打过招呼；grant 同意我们动灯；end 对话圆满；back 退回这一天；late 多花一天；cold 退开
  const REPLY = {
    '不要@lamp': { hello: { r: ['活的@lamp'], say: [['伊莎', '它不同意。它说，灯是活的。']] }, warn: { r: ['痛@lamp', '一起@lamp'], say: [['祁遥', '它急了。它不是不要灯，它要我们和它一起救灯。']] }, leave: { r: ['不要@lamp', '一起@lamp'], grant: 'move', met: 1, say: [['祁遥', '它和我们想的一样，它不要灯在那里。它往浅海那边让开了一条路。']] } },
    '不要@ship': { all: { r: ['等@self'], cold: 1, say: [['伊莎', '它退开了。它以为我们不想被打扰。']] } },
    '痛@lamp': { hello: { r: ['活的@lamp', '等@ship'], say: [['伊莎', '它愣住了。灯好好的，它不明白我们为什么这么问。']] }, warn: { r: ['痛@lamp', '一起@lamp'], grant: 'dive', met: 1, say: [['祁遥', '是，灯在痛。它守着灯，就像守着一个病人。它在求我们一起。']] }, leave: { r: ['不要@lamp'], say: [['祁遥', '灯没有坏。它只是不想要灯留在那里。']] } },
    '痛@ship': { all: { r: ['一起@ship'], met: 1, late: 1, say: [['沈砚', '它以为我们受伤了，把整片海抬起来接住我们。'], ['洛川', '花了一天才让它相信我们没事。']] } },
    '一起@lamp': { hello: { r: ['一起@lamp', '活的@ship'], end: 1, met: 1, say: [['祁遥', '它陪着我们绕灯走了一圈，像带客人看自己家里最老的东西。']] }, warn: { r: ['一起@lamp', '痛@lamp'], grant: 'dive', met: 1, say: [['祁遥', '它让开了灯上方的水。它同意我们下去。']] }, leave: { r: ['一起@lamp', '不要@lamp'], grant: 'move', met: 1, say: [['祁遥', '它愿意和我们一起动那座灯。它不要灯留在深处。']] } },
    '一起@ship': { hello: { r: ['一起@ship'], end: 1, met: 1, say: [['洛川', '整片海都靠过来了。它就想和我们待在一起。']] }, warn: { r: ['一起@ship', '痛@lamp'], met: 1, say: [['伊莎', '它靠过来碰了碰我们，马上又回到灯那边去了。']] }, leave: { r: ['一起@ship', '不要@lamp'], met: 1, say: [['伊莎', '它愿意和我们做伴，可它又说起了灯。']] } },
    '活的@ship': { hello: { r: ['一起@ship'], met: 1, say: [['祁遥', '它听懂了，它很高兴。它想要什么，舰长？']] }, warn: { r: ['痛@lamp', '一起@ship'], met: 1, late: 1, say: [['老葛', '寒暄花掉了时间，灯抖得更厉害了。']] }, leave: { r: ['一起@ship', '不要@lamp'], met: 1, say: [['伊莎', '它很高兴我们是活的。然后它说起了灯。']] } },
    '活的@lamp': { hello: { r: ['活的@lamp', '一起@ship'], met: 1, told: 1, say: [['祁遥', '它一直以为海底那个不动的重物死了。现在它知道，灯是活的。']] }, warn: { r: ['活的@lamp', '痛@lamp'], met: 1, told: 1, say: [['祁遥', '是活的，可是在痛。它就怕这个。']] }, leave: { r: ['活的@lamp', '不要@lamp'], met: 1, told: 1, say: [['伊莎', '原来它是活的。那它更不该困在这么深的地方。']] } },
    '等@lamp': { all: { r: ['等@self'], back: 1, say: [] } }, '等@ship': { all: { r: ['等@ship'], back: 1, say: [] } },
    '重物@lamp': { hello: { r: ['重物@lamp', '活的@lamp'], say: [['伊莎', '它也在问：下面那个重物，是活的吗？']] }, warn: { r: ['重物@lamp', '痛@lamp'], say: [['伊莎', '它说，下面那个重物在痛。']] }, leave: { r: ['重物@lamp', '不要@lamp'], say: [['伊莎', '它说，不要下面那个重物。']] } },
    '重物@ship': { all: { r: ['活的@ship'], say: [['伊莎', '它又问了一遍：上面的重物，是活的吗？']] } }
  }, ORDER = ['一起@lamp', '不要@lamp', '痛@lamp', '一起@ship', '活的@lamp', '活的@ship', '痛@ship', '不要@ship', '等@ship', '等@lamp', '重物@lamp', '重物@ship'];

  /* ---------- 状态 ---------- */
  const fresh = () => ({ phase: 'hear', truth: kit.truth('lian', KEYS), days: 6, ev: {}, gs: {}, bad: {}, said: 0, met: 0, grant: '', told: 0, lost: 0, last: [] });
  let ship, probe, scout, lamp, hump, me, drag, aim, hear, det, sent, talk, act, quit, send, want, pick, cards, tide, seenT, listen, busy, near, hover, calm, shoal, dim, seat, grab;
  const HOMEP = [.615, .33], HOMES = [.752, .335];
  const reset = () => { ship = SHIP; probe = HOMEP.slice(); scout = HOMES.slice(); lamp = v()?.shoal ? SHOAL.slice() : BED.slice(); hump = { u: SELF, h: .32, tu: SELF }; me = null; drag = ''; aim = null; hear = 0; det = null; sent = []; talk = null; act = ''; quit = send = want = false; pick = null; cards = null; tide = 1; seenT = 1; listen = 0; busy = false; near = ''; hover = ''; calm = 0; shoal = v()?.shoal ? 1 : 0; dim = 0; seat = 'ship'; grab = [0, 0]; }; reset();
  const wrong = w => (v().bad[w] || []).includes(v().gs[w]), known = () => kit.known('tide'), sure = w => known().includes(w), mean = w => sure(w) ? w : v().gs[w] === undefined ? '未知词' : GUESS[w][v().gs[w]] + (wrong(w) ? '？' : '');
  const used = () => Object.keys(v().ev).length, left = () => Math.max(0, { open: 3, guard: 2, strike: 1 }[S().pos] - used());
  const z = () => frame().k, D = (a, b) => { const p = put(...a), q = put(...b); return Math.hypot(p[0] - q[0], p[1] - q[1]); }, U = b => { const f = frame(); return [(b.x - f.x) / f.w, (b.y - f.y) / f.h]; }, sm = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
  const cut = q => q.split('@'), sayIt = L => L.map(q => { const [w, a] = cut(q); return `${PLACE[a]}，${mean(w)}`; }).join('；');

  /* ---------- 词的形状：同一套形状既给潮民用，也给自动代劳用 ---------- */
  const LONG = { 活的: 3, 重物: 2, 痛: 2.2, 一起: 2.8, 等: 2.2, 不要: 2.2 };
  function form(w, p, u) {   // p 是 0 到 1 的进度，返回水面上的峰
    const e = sm(p / .2) * sm((1 - p) / .12);
    if (w === '活的') return [{ u, h: .12 + .78 * (.5 - .5 * Math.cos(p * TAU)), w: .055 }]; if (w === '重物') return [{ u, h: .92 * e, w: .02 }]; if (w === '痛') return [{ u, h: .7 * e, w: .05, j: 1 }];
    if (w === '一起') { const d = .075 * (1 - sm((p - .15) / .5)); return [{ u: u - d, h: .5 * e, w: .034 }, { u: u + d, h: .5 * e, w: .034 }]; } if (w === '等') return [{ u, h: .46 * e, w: .05 }]; return [{ u, h: .5 - 1.05 * sm(p / .4) * 1 + .55 * sm((p - .85) / .15), w: .05 }];
  }
  function peaks() {
    const P = []; if (talk) P.push(...talk.now); else P.push({ u: hump.u, h: hump.h * (1 + .12 * Math.sin(kit.T * 1.1)) * (1 - calm), w: .062 });
    if (me) P.push({ u: me.u, h: me.h, w: .046 - .024 * sm((me.h - .62) / .3), j: me.sh }); return P;
  }
  let P_ = []; const level = u => { let h = .012 * Math.sin(u * 60 + kit.T * 1.3) + .009 * Math.sin(u * 131 - kit.T * 1.9); for (const p of P_) { const x = (u - p.u) / p.w, e = Math.exp(-x * x); h += p.h * e + (p.j ? p.j * e * (1 - e) * .5 * Math.sin(u * 520 + kit.T * 34) : 0); } return h; };
  const sea = u => SEA - level(u) * RISE;

  /* ---------- 认出玩家拉的是哪个词 ---------- */
  function read(dt) {
    const h = me.h, d = det, T = kit.T; d.max = Math.max(d.max, h); const du = me.u - d.tu; if (d.dir ? du * d.dir > 0 : Math.abs(du) > .006) { if (!d.dir) d.dir = Math.sign(du); d.tu = me.u; } else if (Math.abs(du) > .008) { d.dir = -d.dir; d.tu = me.u; d.turn = T - d.at < .7 ? d.turn + 1 : 1; d.at = T; } if (T - d.at > .7) d.turn = 0; me.sh = clamp(d.turn / 3, 0, 1);
    const q = {}; if (d.turn >= 2) { d.no = d.top = d.mid = 0; q.痛 = d.turn / 5; } else {
      const joined = Math.abs(me.u - hump.u) < .045 && h > .15; d.join = joined ? d.join + dt / .6 : 0; if (joined) { q.一起 = d.join; return q; }
      d.no = h < -.3 ? d.no + dt / .7 : 0; d.top = h > .8 ? d.top + dt / 1 : 0; if (h > .28 && h < .64) { if (Math.abs(h - d.h0) > .07) { d.h0 = h; d.mid = 0; } d.mid += dt / 1.15; } else { d.mid = 0; d.h0 = h; }
      if (d.no) q.不要 = d.no; if (d.top) q.重物 = d.top; if (d.mid > .2) q.等 = d.mid; if (d.max > .66 && h < d.max - .2 && d.mid < .35) q.活的 = clamp((d.max - h) / (d.max - .2), 0, 1);
    } return q;
  }
  const said = w => { if (sent.length < 2) sent.push(`${w}@${me.at}`); Snd.ok(); drag = ''; me.done = 1; };

  /* ---------- 流程 ---------- */
  async function speak(L, own) {   // 水面替潮民（或望舒号）把一句话演出来
    busy = true; cards = { L, own, i: -1 }; for (let i = 0; i < L.length; i++) { const [w, a] = cut(L[i]); if (!own) { hump.tu = AT[a]; await wait(.7); } cards.i = i; const t0 = kit.T, d = LONG[w] * (own ? .55 : 1), n = own ? null : { 活的: 98, 重物: 62, 痛: 130, 一起: 82, 等: 74, 不要: 55 }[w]; n ? Snd.beep(n, d, .3, 'sine', w === '不要' ? 36 : n * 1.15) : Snd.beep(220, .3, .07, 'triangle', 262);
      talk = { now: [] }; await until(() => { const p = (kit.T - t0) / d; talk.now = form(w, clamp(p, 0, 1), AT[a]); if (own) talk.now.push({ u: hump.u, h: .3, w: .062 }); return p >= 1; }); talk = null; } cards.i = 9; busy = false;
  }
  async function guess(L) {   // 给没见过、也没确认的词猜意思
    for (const q of L) { const [w, a] = cut(q), s = v(); if (sure(w) || s.gs[w] !== undefined && !wrong(w)) continue;
      const o = GUESS[w].map((t, i) => ({ t, i })).filter(e => !(s.bad[w] || []).includes(e.i)).sort((x, y) => (x.t.charCodeAt(0) * 7) % 13 - (y.t.charCodeAt(0) * 7) % 13); if (o.length === 1) { s.gs[w] = o[0].i; kit.learnWord('tide', w); Snd.key(); await say('伊莎', `别的意思都不对，那它只能是“${w}”。`); continue; }
      pick = { w, a, o, got: -1, t: kit.T }; goal('猜一猜，这个形状是什么意思'); line('祁遥', HINT[w]); await until(() => pick.got >= 0); s.gs[w] = o[pick.got].i; pick = null; goal(''); Snd.key(); kit.save('visit'); await wait(.3); }
  }
  async function run() {
    const s = S(), again = !!s.vis?.phase; if (!again) s.vis = fresh(); reset(); for (const k of ['sky', 'deep', 'shoal', 'lamp']) pic('lian-' + k); kit.save('visit'); kit.fleet(false); kit.shot('cruise'); kit.dim(.62, 'open'); s.mode = 'idle'; s.fin = 'leave';
    if (v().phase === 'hear') {
      goal('涟'); await say('洛川', '到了。整颗行星都是海，没有一块陆地。第六座灯沉在海底，还亮着。'); await say('祁遥', '海面在动。不是潮汐，那下面有东西在搬水。'); const hi = ['重物@ship', '活的@ship']; await speak(hi); await say('伊莎', '这是一句话，舰长。它用海水的重量在说话。');
      await guess(hi); await say('祁遥', `那它说的是：“${sayIt(hi)}？”`); v().phase = 'scan'; kit.save('visit');
    }
    if (v().phase === 'scan') { await scan(); v().phase = 'talk'; kit.save('visit'); } return chat();
  }
  async function scan() {
    hump.tu = SELF; quit = false; goal('先听清楚：拖听筒、拖船，或把潮汐往回拖'); line('伊莎', `回答之前先听一听。${{ open: '展开着，三样都听得过来。', guard: '护卫阵形，听得了两样。', strike: '突击阵形，只听得了一样。' }[S().pos]}听不花天数。`);
    setOrders([{ t: '不听了，去回答', h: '用手上的证据开口', st: 'xo', f: () => quit = true }]); listen = 1; await until(() => (quit || !left()) && !busy); listen = 0; drag = ''; aim = null; near = ''; setOrders([]);
  }
  async function look(k) { const s = v(), q = LOOKS[k], e = q.ev[TRUE[s.truth].ev[k]]; s.ev[k] = 1; busy = true; cards = null; drag = ''; aim = null; near = ''; Snd.key(); kit.save('visit'); await say(q.who, e.say); busy = false; }
  async function chat() {
    const s = v(); goal('抓住水面，拉出一个词');
    if (!s.said) { await say('祁遥', '重力台能拉动海水。抓住水面上的圆圈，照着左边的形状拉，就是在说话。'); line('祁遥', '在灯上面拉，说的是灯；在船下面拉，说的是我们。一句最多两个词，说一句要花一天。'); }
    for (; ;) {
      act = ''; quit = send = false; sent = []; aim = null; want = true; goal(s.days > 0 ? '抓住水面，拉出一个词' : '没有时间再说了，动手或者离开');
      setOrders([{ k: '空格', t: '说出去', h: '花 1 天', st: 'grav', f: () => { if (sent.length) send = true; }, live: () => ({ off: !sent.length || s.days <= 0 }) }, { k: '0', t: '重新拉', h: '把没说出去的词放掉', st: 'grav', f: () => { sent = []; }, live: () => ({ off: !sent.length }) }, { k: '9', t: '离开', h: '它们会继续发问', st: 'nav', f: () => quit = true }]);
      await until(() => send || act || quit); want = false; drag = ''; setOrders([]); goal(''); const k = act; act = ''; if (quit) return over('gone'); const e = k ? await touch(k) : await answer(sent.slice()); if (e) return over(e); kit.save('visit');
    }
  }
  async function answer(L) {
    const s = v(); s.days--; s.said++; s.last = L; S().path.push(`说“${sayIt(L)}”`); sent = []; me = null; await speak(L, true); const key = ORDER.find(q => L.includes(q)), R = REPLY[key][s.truth] || REPLY[key].all; await wait(.4); await speak(R.r);
    if (R.met) s.met = 1; if (R.told) s.told = 1; if (R.grant) s.grant = R.grant; if (R.cold) s.grant = ''; if (R.late) s.days = Math.max(0, s.days - 1);
    if (R.back) { if (!s.back) { s.back = 1; s.days++; await say('祁遥', '它停下来等我们了。这一天不算。'); } const k = LK.find(k => !s.ev[k]); if (k) await look(k); else await say('伊莎', '它在等。它很有耐心。'); }
    // 用过的词得到了回应：猜对的就确定下来，猜错的打上问号，再猜一次
    const W = [...new Set(L.map(q => cut(q)[0]))], miss = W.filter(w => !sure(w) && s.gs[w] > 0), hit = W.filter(w => !sure(w) && s.gs[w] === 0), blind = W.filter(w => !sure(w) && s.gs[w] === undefined);
    for (const l of R.say) await say(...l); for (const w of hit) kit.learnWord('tide', w); if (hit.length) { Snd.key(); line('伊莎', `“${hit.join('”“')}”，可以确定了。我们认得 ${known().length} 个词。`); await wait(1.6); }
    if (miss.length) { for (const w of miss) (s.bad[w] ||= []).push(s.gs[w]); await say('伊莎', '它的反应和我们想的不一样。有个词，我们大概猜错了。'); } await guess([...miss.map(w => w + '@self'), ...blind.map(w => w + '@self'), ...R.r]); for (const w of blind) if (s.gs[w] === 0) kit.learnWord('tide', w);
    if (R.end) return 'lit'; if (s.days <= 0) await say('沈砚', '没有时间再说了，舰长。要动手，就是现在。'); else if (s.days === 2) line('沈砚', '还剩两天。'); hump.tu = s.truth === 'hello' ? SHIP - .1 : LAMP + .12;
  }
  async function touch(k) {   // 动手：修灯或搬灯
    const s = v(), t = s.truth; S().path.push(k === 'dive' ? '派无人机下潜修灯' : '把灯移到浅海');
    if (k === 'dive') {
      if (t === 'warn') { s.fixed = 1; await say('老葛', '灯芯裂了一道缝，再晚几天就碎了。补上了。'); return s.met || s.grant ? 'lit' : 'been'; }
      s.lost += 80; S().dr = Math.max(0, S().dr - 80); s.days = Math.max(0, s.days - 1); Snd.hit(); hump.tu = LAMP; await say('凯德', '一堵水墙压下来，八十架没了！'); await speak(['不要@ship']); await say('老葛', '灯根本没坏。它把我们当成闯进来的了。'); await guess(['不要@ship']); s.grant = ''; return s.lost >= 160 ? 'cut' : '';
    }
    s.shoal = 1; if (t === 'leave') { await say('洛川', '灯落稳了。这里水浅，光能透上去。'); return s.met || s.grant ? 'lit' : 'been'; }
    if (t === 'warn') { s.shoal = 0; dim = .001; Snd.burst?.(1, .5, 400); await say('老葛', '灯芯裂开了！它本来就快坏了，经不起搬。'); return 'broke'; } await say('祁遥', '它绕着空出来的地方转圈。它不明白，我们为什么把灯拿走了。'); return 'moved';
  }
  function over(k) {
    const s = v(), T = TRUE[s.truth].t, n = known().length, good = k === 'lit', tech = !good ? '' : s.shoal && !kit.owns('flow') ? 'flow' : n >= 4 ? 'tide' : s.shoal ? 'flow' : '', isNew = tech && kit.learn(tech), Q = window.Worlds.TECHS[tech];
    const TX = { lit: { hello: ['水会一次次回来。它不懂什么叫告别，所以我们走的时候，它没有送。', '伊莎把录音放慢了听。“活的”这个词，节奏就是那三个音。它们说，那是心跳。'], warn: ['灯声稳住以后，海面平了整整一天。', '伊莎把录音放慢了听。“活的”这个词，节奏就是那三个音。它们说，那是心跳。'], leave: ['灯在浅海亮着，比从前暗一些，但航道能走。', '它送了我们很远。洛川说，那几天船一直在下坡。'] }[s.truth], been: s.shoal ? ['灯挪到了浅海。我们没有问过它，它也没有再说话。', '航线能走了。'] : ['灯修好了，航线能走了。', '我们始终没有回答它的问题：上面的重物，是活的吗？'], moved: ['灯在浅海亮着，暗了一些，航线还能走。', '它在原来的地方守着一个空位，守了很久。'], broke: ['灯只剩一点光，航线时断时续。', '海面隆起来，又落下去。那天之后，它没有再问我们任何话。'], cut: ['我们两次闯进它守着的地方。', '海面合上了。航线还在，只是没有人再和我们说话。'], gone: s.truth === 'warn' ? ['我们离开的时候，灯声还在发抖。', '海面隆起得越来越密。它还在问。'] : ['我们没有把话说完。', '往回走了很远，海面还在一次次隆起。它还在问。'] }[k];
    const note = { lit: { hello: '和潮民打了招呼，它们把我们当成活的', warn: '和潮民一起修好了海底的灯', leave: '把灯搬到了浅海，潮民送了我们一程' }[s.truth], been: '动了灯，没有和潮民说上话', moved: '把灯搬走了，潮民不明白为什么', broke: '灯在搬动时裂了，只剩一点光', cut: '两次闯进潮民守着的地方', gone: '听见了，没有把话说完' }[k];
    kit.record('lian', k === 'gone' ? { state: 'heard', note } : { state: good ? 'lit' : 'been', road: 1, truth: s.truth, note }); S().fin = good ? 'keeper' : 'leave';
    const nx = good ? '涟成了补给点：以后去“霁”，时间会多 1 天。' : k === 'gone' ? '' : '航线接通了，但涟不会给您补给。', more = good && !tech ? `再确定 ${Math.max(1, 4 - n)} 个词，就能和他们交谈，学到新的做法。` : '';
    kit.finish(`<p class="q">舰长日志　涟</p><h2>${{ lit: '水总会回来', been: '没有回答的问题', moved: '空出来的地方', broke: '裂开的灯', cut: '合上的海', gone: '还在问' }[k]}</h2>${TX.map(t => `<p>${t}</p>`).join('')}<dl><div><dt>真相</dt><dd class="s">${k === 'gone' && used() < 2 ? '没有查明' : T}</dd></div><div><dt>最后一句话</dt><dd class="s">${s.last.length ? sayIt(s.last) : '没有开口'}</dd></div><div><dt>说了</dt><dd>${s.said} 句</dd></div><div><dt>听懂的词</dt><dd>${n} / 6</dd></div></dl>${tech ? `<div class="gain"><svg viewBox="0 0 96 96" aria-hidden="true">${typeof Glyphs.tech[Q.n] === 'function' ? Glyphs.tech[Q.n](0) : Glyphs.tech[Q.n]}</svg><p><b>${isNew ? '学会了' : '已经学会'}“${Q.n}”</b>${Q.make}。代价：${Q.cost}。</p></div>` : more ? `<p class="q">${more}</p>` : ''}${nx ? `<p>${nx}</p>` : ''}<p class="q">听懂的词会留下来。再来一次，他们说话的原因会变。</p>`);
  }

  /* ---------- 每帧推进 ---------- */
  const fly = (p, to, sp, dt) => { const d = D(p, to), m = sp * z() * dt; if (d < 1) return; const k = Math.min(1, m / d); p[0] += (to[0] - p[0]) * k; p[1] += (to[1] - p[1]) * k; };
  const TICK = { fresh: [.965, .99], dense: [.08, .27, .44, .58, .70, .79, .86, .915, .955, .985], even: Array.from({ length: 11 }, (_, i) => .045 + i * .092) }, ticks = () => TICK[TRUE[v().truth].ev.track];
  const span = () => { const [a, b] = View.area(); return [a + 34, b - 34, BH - (View.narrow ? 62 : 46)]; };
  function tick(dt) {
    const s = v(); if (!s || S().done) return; P_ = peaks(); shoal += (clamp((lamp[0] - LAMP) / (SHOAL[0] - LAMP), 0, 1) - shoal) * Math.min(1, dt * 4); if (dim) dim = Math.min(1, dim + dt * .5);
    const tgt = s.phase === 'scan' && listen ? (s.truth === 'hello' ? clamp(ship - .07, .3, .7) : LAMP + .08) : hump.tu; hump.u += (tgt - hump.u) * Math.min(1, dt * (s.phase === 'scan' ? 1.5 : 2.4));
    if (listen && !busy) {
      if (drag === 'ship' && aim) { ship += clamp(aim[0] - ship, -dt * .16, dt * .16); if (Math.abs(ship - SHIP) > .16 && Math.abs(hump.u - tgt) < .035 && !s.ev.grav && left()) look('grav'); }
      if (drag === 'probe' && aim) fly(probe, [clamp(aim[0], .25, .75), clamp(aim[1], .2, .8)], 150, dt); const on = !s.ev.signal && left() && D(probe, [LAMP + .03, .62]) < 52 * z(); if (on) { hear += dt / 1.6; if (hear >= 1) look('signal'); } else hear = 0;
      if (drag === 'tide' && aim) { const [a, b] = span(), f = frame(), x = f.x + aim[0] * f.w, to = clamp((x - a) / (b - a), 0, 1), was = tide; tide += clamp(to - tide, -dt * .55, dt * .55); for (const q of ticks()) if ((q - was) * (q - tide) < 0) { Snd.beep(80, .35, .2, 'sine', 60); hump.h = .62; } seenT = Math.min(seenT, tide); if (seenT < .03 && !s.ev.track && left()) look('track'); }
    }
    hump.h += (.32 - hump.h) * Math.min(1, dt * 3); if (!drag || drag !== 'ship') if (!listen || s.ev.grav || busy) ship += clamp(SHIP - ship, -dt * .12, dt * .12); if (drag !== 'probe') fly(probe, HOMEP, 170, dt); if (drag !== 'tide' && !busy) tide += clamp(1 - tide, -dt, dt);
    if (drag === 'pull' && me && aim) {
      if (me.auto) { me.auto.t += dt; const e = me.auto, A = AT[me.at], t = e.t, to = { 活的: [A, t < 1 ? .95 : .05], 重物: [A, 1], 痛: [A + (Math.floor(t * 6) % 2 ? .02 : -.02), .55], 一起: [t < .5 ? A : hump.u, .45], 等: [A, .46], 不要: [A, -.6] }[e.w]; me.tu = to[0]; me.th = to[1]; } else { me.tu = clamp(aim[0] - grab[0], AT[me.at] - .21, AT[me.at] + .21); me.th = clamp((SEA - aim[1] + grab[1]) / RISE, -.62, 1.05); }
      me.u += clamp(me.tu - me.u, -dt * .55, dt * .55); me.h += clamp((me.th - me.h) * 9 * dt, -dt * 1.9, dt * 1.9); const q = read(dt); near = ''; me.q = 0; for (const w in q) if (q[w] > me.q) { me.q = q[w]; near = w; } if (me.q >= 1) { near = ''; said(w_(q)); }
    } else if (me) { me.h *= Math.exp(-dt * 6); me.sh = 0; if (Math.abs(me.h) < .015) me = null; }
    if (want) {
      if (drag === 'dive' && aim) { fly(scout, [clamp(aim[0], .24, .78), clamp(aim[1], .16, .82)], 165, dt); if (D(scout, lamp) < 40 * z()) { drag = ''; act = 'dive'; } }
      if (drag === 'lamp' && aim) { const to = [clamp(aim[0], LAMP, .72), clamp(aim[1], .5, .72)]; fly(lamp, to, 74, dt); lamp[1] = Math.min(lamp[1], .72 - .185 * sm((lamp[0] - .47) / .13)); if (D(lamp, SHOAL) < 22 * z()) { lamp = SHOAL.slice(); drag = ''; act = 'move'; } }
    }
    if (drag !== 'dive' && !(busy && act)) fly(scout, HOMES, 120, dt); if (drag !== 'lamp' && act !== 'move') fly(lamp, s.shoal ? SHOAL : BED, 90, dt);
  }
  const w_ = q => Object.keys(q).reduce((a, b) => q[a] >= q[b] ? a : b);

  /* ---------- 操作 ---------- */
  const away = (b, p) => { const q = put(...p); return Math.hypot(b.x - q[0], b.y - q[1]); }, R_ = () => View.narrow ? 1.25 : 1;
  const free = () => want && !busy && !talk, grip = a => [AT[a], me && me.at === a ? sea(me.u) : sea(AT[a])], shipV = () => Math.min(.255, sea(ship) - .1);
  const chips = () => { if (!pick) return []; const [a, b] = View.area(), n = pick.o.length, w = Math.min(150, (b - a - 40) / 3), x0 = (a + b) / 2 - n * (w + 10) / 2 + 5, y = View.narrow ? 262 : 236; return pick.o.map((o, i) => [x0 + i * (w + 10), y, w, View.narrow ? 46 : 40, o.t]); };
  const cardAt = b => { if (!sent.length || !want) return -1; return sent.findIndex((_, i) => { const c = slot(i); return b.x > c[0] && b.x < c[0] + c[2] && b.y > c[1] && b.y < c[1] + c[3]; }); };
  const slot = i => { const [x, y] = put(.525, View.narrow ? .56 : .665), w = (View.narrow ? 74 : 92), h = w * 110 / 160 + 20 * View.K; return [x + (i - 1) * (w + 8) + 4, y, w, h]; };
  const book = b => bookAt.find(q => b.x > q[0] && b.x < q[2] && b.y > q[1] && b.y < q[3])?.[4]; let bookAt = [];
  function pickAt(b) {
    const s = v(); if (!s) return ''; if (pick) return chips().some(c => b.x > c[0] && b.x < c[0] + c[2] && b.y > c[1] && b.y < c[1] + c[3]) ? 'chip' : ''; const r = R_();
    if (listen && !busy && left()) { const [a, c, y] = span(); if (!s.ev.track && Math.abs(b.y - y + 6) < 24 && b.x > a - 20 && b.x < c + 20) return 'tide'; if (!s.ev.signal && away(b, probe) < 30 * r) return 'probe'; if (!s.ev.grav && away(b, [ship, shipV()]) < 50 * r) return 'ship'; return ''; }
    if (!free()) return ''; if (book(b)) return 'book'; if (cardAt(b) >= 0) return 'card'; if (sent.length < 2 && s.days > 0) for (const a of ['lamp', 'ship']) if (away(b, grip(a)) < 34 * r) return a === 'lamp' ? 'g-lamp' : 'g-ship'; if (away(b, scout) < 34 * r) return 'dive'; if (away(b, lamp) < 58 * r) return 'lamp'; return '';
  }
  const pull = (at, w) => { seat = at; me = { u: AT[at], h: level(AT[at]) * .5, at, tu: AT[at], th: 0, sh: 0, q: 0, auto: w ? { w, t: 0 } : null }; det = { max: 0, tu: me.u, dir: 0, turn: 0, at: -9, no: 0, top: 0, mid: 0, h0: 9, join: 0 }; drag = 'pull'; aim = [me.u, SEA]; if (hump.tu === AT[at] || Math.abs(hump.u - AT[at]) < .12) hump.tu = SELF; Snd.beep(140, .2, .1, 'sine', 180); };
  const auto = w => { if (free() && sent.length < 2 && v().days > 0 && !me) pull(seat, w); };
  const self = {
    run, tick, reset() { reset(); }, posture() { kit.dim(.62, S().pos); if (listen) line('沈砚', { open: '展开。三样都听得过来。', guard: '收拢。只听得了两样。', strike: '突击阵形，只听得了一样。' }[S().pos]); },
    down(b) {
      const k = pickAt(b), q = U(b); if (!k) return true; if (k === 'chip') { pick.got = chips().findIndex(c => b.x > c[0] && b.x < c[0] + c[2] && b.y > c[1] && b.y < c[1] + c[3]); return true; } if (k === 'book') { auto(book(b)); return true; } if (k === 'card') { sent.splice(cardAt(b), 1); Snd.tick(); return true; }
      if (k[1] === '-') { pull(k.slice(2)); grab = [q[0] - me.u, q[1] - SEA]; aim = q; return true; } drag = k; aim = q; return true;
    },
    move(b) { if (!v()) return; hover = drag ? '' : pickAt(b); if (drag && !me?.auto) aim = U(b); }, up() { if (me?.auto) return; near = ''; drag = ''; aim = null; }, cursor: b => !!pickAt(b),
    keys(X, Y, dt) { if (listen && !busy && !v().ev.grav && left()) { drag = 'ship'; aim = [clamp(ship + X * .05, .4, .76), .3]; } else if (free() && !me && X) seat = X < 0 ? 'lamp' : 'ship'; },
    digit(n) {
      if (pick) { if (n <= pick.o.length) pick.got = n - 1; return true; } if (listen) { const k = [, , 'probe', 'ship', 'tide'][n]; if (!k) return false; const w = { probe: 'signal', ship: 'grav', tide: 'track' }[k]; if (!busy && left() && !v().ev[w]) { drag = k; const f = frame(); aim = k === 'probe' ? [LAMP + .03, .62] : k === 'ship' ? [.44, .3] : [(span()[0] - 5 - f.x) / f.w, .9]; } return true; }
      if (!free()) return false; if (n >= 1 && n <= 6) auto(WORDS[n - 1]); else if (!n) sent = []; else if (n === 9) quit = true; else if (n === 7) act = 'dive'; else if (n === 8) { lamp = SHOAL.slice(); act = 'move'; } else return false; return true;
    },
    space() { if (!free()) return false; if (sent.length && v().days > 0) send = true; return true; }, back, center, side, peek: () => ({ sent, busy, me, near, pick: pick && [GUESS[pick.w][0], ...pick.o.map(o => o.t)], grip: { lamp: grip('lamp')[1], ship: grip('ship')[1] } })
  };

  /* ---------- 画图 ---------- */
  const N = 180;
  function surface(g, off = 0, f = 1) { const F = frame(); g.beginPath(); for (let i = 0; i <= N; i++) { const u = i / N, x = F.x + u * F.w, y = F.y + (SEA - level(u) * RISE * f + off) * F.h; i ? g.lineTo(x, y) : g.moveTo(x, y); } }
  function back(g) {
    const s = v(), F = frame(), k = F.k; g.fillStyle = '#01040a'; g.fillRect(0, 0, BW, BH); if (!s) return; P_ = peaks(); paint(g, 'lian-deep'); if (shoal > .01) paint(g, 'lian-shoal', shoal);
    if (dim) { g.fillStyle = `rgba(0,6,10,${.5 * dim})`; g.fillRect(0, 0, BW, BH); }
    // 灯
    { const bad = s.truth === 'warn' && !s.fixed, j = bad ? Math.sin(kit.T * 31) * .8 : 0, [x, y] = put(...lamp), r = F.h * .172, m = pic('lian-lamp'), fl = (bad ? .72 + .28 * Math.sin(kit.T * 13) * Math.sin(kit.T * 5.3) : 1) * (1 - .8 * dim); g.globalCompositeOperation = 'lighter'; gleam(g, x + r * .1, y, r * 2.1, GOLD, .5 * fl); g.globalCompositeOperation = 'source-over'; if (ok(m)) g.drawImage(m, x - r + j, y - r, 2 * r, 2 * r); g.globalCompositeOperation = 'lighter'; gleam(g, x + r * .1 + j, y, r * .55, GOLD, .9 * fl); g.globalCompositeOperation = 'source-over'; }
    // 天空盖在水面以上
    g.save(); surface(g); g.lineTo(F.x + F.w, 0); g.lineTo(F.x, 0); g.closePath(); g.clip(); g.fillStyle = '#01040a'; g.fillRect(0, 0, BW, BH); paint(g, 'lian-sky'); for (let i = 0; i < 70; i++) { const x = F.x + F.w * ((i * .618) % 1), y = F.y + F.h * .36 * ((i * .7549) % 1); g.fillStyle = al(WHT, (.25 + .5 * ((i * .37) % 1)) * (.75 + .25 * Math.sin(kit.T * 1.4 + i))); g.fillRect(x, y, i % 9 ? 1.2 : 2, i % 9 ? 1.2 : 2); } g.restore();
    // 水面和下面几层等重线
    g.globalCompositeOperation = 'lighter'; for (let i = 9; i >= 1; i--) { surface(g, i * .024, 1 - i * .095); g.strokeStyle = al(ICE, .34 * (1 - i / 10.5)); g.lineWidth = 1; g.stroke(); } surface(g, .006); g.strokeStyle = al(ICE, .22); g.lineWidth = 9 * k; g.stroke(); surface(g); g.strokeStyle = al(WHT, .95); g.lineWidth = 1.8; g.stroke(); g.globalCompositeOperation = 'source-over';
    if (!View.narrow) for (const e of [0, 1]) { const c = g.createLinearGradient(e ? BW : 0, 0, e ? BW - 420 : 420, 0); c.addColorStop(0, 'rgba(1,5,11,.9)'); c.addColorStop(.66, 'rgba(1,5,11,.78)'); c.addColorStop(1, 'rgba(1,5,11,0)'); g.fillStyle = c; g.fillRect(e ? BW - 420 : 0, 0, 420, BH); }
    { const c = g.createLinearGradient(0, 0, 0, 74); c.addColorStop(0, 'rgba(1,5,11,.85)'); c.addColorStop(1, 'rgba(1,5,11,0)'); g.fillStyle = c; g.fillRect(0, 0, BW, 74); }
  }
  // 望舒号侧影，和下面的无人机
  function hull(g, x, y, s) { const t = P => P.map(([p, q]) => [x + p * s, y + q * s]), fill = (P, c, o) => { g.globalCompositeOperation = 'source-over'; g.beginPath(); t(P).forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.closePath(); g.fillStyle = '#060d16'; g.fill(); g.strokeStyle = al(c, o); g.lineWidth = 1.1; g.stroke(); g.globalCompositeOperation = 'lighter'; };
    fill([[-30, 6], [-22, 14], [18, 14], [28, 6]], ICE, .5); fill([[-66, -1], [-60, -8], [-34, -9], [-26, -15], [-4, -15], [4, -9], [40, -6], [70, 1], [42, 7], [-58, 8]], WHT, .85); stroke(g, t([[-56, 1], [58, 1]]), ICE, .6, 1); for (let i = 0; i < 9; i++) stroke(g, t([[-48 + i * 10, -3.5], [-43 + i * 10, -3.5]]), GOLD, .95, 1.5); gleam(g, x - 66 * s, y + 2 * s, 13 * s, ICE); gleam(g, x + 6 * s, y + 14 * s, 9 * s, ICE); }
  function drones(g, x, y, s, c) { for (let i = -4; i <= 4; i++) { const X = x + i * 11 * s, Y = y - (4 - Math.abs(i)) * -3.4 * s, P = [[-7, 0], [0, -2.4], [7, 0], [0, 3.4]].map(p => [X + p[0] * s, Y + p[1] * s]); g.globalCompositeOperation = 'source-over'; g.fillStyle = '#050b13'; g.beginPath(); P.forEach((p, j) => j ? g.lineTo(...p) : g.moveTo(...p)); g.closePath(); g.fill(); g.strokeStyle = al(c, .9); g.lineWidth = 1; g.stroke(); g.globalCompositeOperation = 'lighter'; gleam(g, X, Y, 4.5 * s, c); } }
  function card(g, x, y, w, word, at, o = 1, hot = 0) { const K = View.K, h = w * 110 / 160; g.globalCompositeOperation = 'source-over'; g.fillStyle = `rgba(2,8,15,${.8 * o})`; g.fillRect(x, y, w, h + 20 * K); g.strokeStyle = al(hot ? GOLD : ICE, hot ? .95 : .4 * o); g.lineWidth = hot ? 1.6 : 1; g.strokeRect(x, y, w, h + 20 * K); Glyphs.word(g, 'tide', word, x + 4, y + 1, w - 8, kit.T, o); fit(g, (at ? PLACE[at] + ' · ' : '') + mean(word), x + w / 2, y + h + 14 * K, Z.t, w - 8, sure(word) ? WHT : ICE, o, 'center', 600); g.globalCompositeOperation = 'lighter'; }
  // 画面里的提示：上面一行是东西或结果，下面一行是手势。互相会让开
  const tip = (g, x, y, t, c = WHT, sub = '', o = {}) => note(g, 'lian-' + t, x, y, t, Z.m, c, { sub, ...o });
  function center(g, a, b) {
    const s = v(), K = View.K, k = z(), nar = View.narrow; if (!s) return; g.globalCompositeOperation = 'lighter'; const [sx, sy] = put(ship, shipV()), [lx, ly] = put(...lamp), ask = free();
    hull(g, sx, sy, (nar ? .95 : 1) * Math.max(k, .72)); const [dx, dy] = put(...scout); drones(g, dx, dy, Math.max(k, .72), hover === 'dive' || drag === 'dive' ? GOLD : ICE);
    // 船、手机上的读数和词表先占好位置，提示会让开
    { const e = (nar ? .95 : 1) * Math.max(k, .72); block(sx - 66 * e, sy - 20 * e, 136 * e, 34 * e); } const wh = (b - a - 12) / 6 * 110 / 160 + 19 * K, wy = Math.min(frame().y + frame().h + 6, BH - 54 - wh); if (nar) { block(b - 90 * K, 46, 90 * K, 24); block(a, 46, 80 * K, 24 + 20 * K); if (s.phase === 'talk') block(a, wy, b - a, wh); }
    if (listen && !busy) {
      const n = left(); if (!s.ev.signal && n) { const [px, py] = put(...probe), [qx, qy] = put(HOMEP[0], shipV() + .03); stroke(g, [[qx, qy], [px, py]], ICE, .7, 1); g.strokeStyle = al(GOLD, 1); g.lineWidth = 1.6; g.beginPath(); g.arc(px, py, 8, 0, TAU); g.stroke(); gleam(g, px, py, 14, GOLD); block(px - 12, py - 12, 24, 24); if (drag !== 'probe') tip(g, px - 8, py + 14 + 16 * K, '听筒', GOLD, '拖到灯旁边'); else if (!hear) { const [tx, ty] = put(LAMP + .03, .62); g.setLineDash([5, 5]); g.beginPath(); g.arc(tx, ty, 40 * k, 0, TAU); g.strokeStyle = al(GOLD, .9); g.stroke(); g.setLineDash([]); } if (hear) { g.lineWidth = 3; g.strokeStyle = al(GOLD, 1); g.beginPath(); g.arc(px, py, 16, -TAU / 4, -TAU / 4 + TAU * hear); g.stroke(); voice(g, px + 22, py - 26, 96, s.truth === 'warn'); } }
      if (!s.ev.grav && n) { bracket(g, sx, sy, 76 * Math.max(k, .72), ICE, hover === 'ship' ? 1 : .6, 1.2, 26 * k); if (drag !== 'ship') tip(g, sx, sy - 32 * k - Z.s * 1.4, '望舒号', GOLD, nar ? '拖着走' : '拖着走，看水丘跟不跟', { up: 1, or: [[sx - 78 * Math.max(k, .72), sy - 6, 'right'], [sx - 78 * Math.max(k, .72), sy - 6 - 11 * K, 'right'], [sx, sy + 26 * k + Z.m, 'center']] }); else { const [hx, hy] = put(hump.u, sea(hump.u)); tip(g, hx, hy - 12, '水丘', GOLD); } }
      if (!s.ev.track && n) tideBar(g);
    }
    if (ask) {
      if (s.days > 0 && sent.length < 2) for (const q of ['lamp', 'ship']) { if (me && me.at !== q) continue; const [x, y] = put(me ? me.u : AT[q], me ? sea(me.u) : sea(AT[q])), on = hover === 'g-' + q || me?.at === q, sel = seat === q; gleam(g, x, y, 18, GOLD, on ? 1 : .7); g.strokeStyle = al(on ? WHT : GOLD, 1); g.lineWidth = on ? 2.4 : 1.7; g.beginPath(); g.arc(x, y, 11, 0, TAU); g.stroke(); if (!me) { block(x - 13, y - 26, 26, 52); for (const e of [-1, 1]) stroke(g, [[x - 5, y + e * (17 + 2 * Math.sin(kit.T * 3))], [x, y + e * (23 + 2 * Math.sin(kit.T * 3))], [x + 5, y + e * (17 + 2 * Math.sin(kit.T * 3))]], GOLD, .9, 1.5); tip(g, x, y - 34 - Z.s * 1.4, q === 'lamp' ? '说灯' : '说我们', sel ? GOLD : WHT, '拉这里', { up: 1, or: [[x - 20, y - 6, 'right'], [x + 20, y - 6, 'left']] }); }
        else { if (me.q > .12 && near) { g.lineWidth = 3.4; g.strokeStyle = al(GOLD, 1); g.beginPath(); g.arc(x, y, 19, -TAU / 4, -TAU / 4 + TAU * clamp(me.q, 0, 1)); g.stroke(); halo(g, x, me.h < 0 ? y + 44 * K : y - 28, mean(near), Z.l, GOLD); } } }
      if (!me && drag !== 'lamp' && s.phase === 'talk' && s.days < 6 && !(nar && sent.length)) { if (drag !== 'dive') { tip(g, dx + (nar ? -8 : 0), dy + 12 + 16 * K, '修灯', WHT, '把无人机拖下去'); if (!s.shoal) tip(g, lx + 2, ly + BH * .172 * k + 15 * K, '搬灯', WHT, '拖到浅海', { or: [[lx + 70 * k, ly + 6, 'left']] }); } }
      if (drag === 'dive') { g.setLineDash([5, 5]); g.strokeStyle = al(GOLD, .9); g.lineWidth = 1.5; g.beginPath(); g.arc(lx, ly, 62 * k, 0, TAU); g.stroke(); g.setLineDash([]); } if (drag === 'lamp') { const [x, y] = put(...SHOAL); g.setLineDash([5, 5]); g.strokeStyle = al(GOLD, .9); g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, 62 * k, 0, TAU); g.stroke(); g.setLineDash([]); tip(g, x, y + 80 * k, '浅海', GOLD); stroke(g, [[sx, sy + 14], [lx, ly - 40 * k]], ICE, .5, 1, [3, 6]); }
      if (sent.length) { const c = slot(0); halo(g, c[0] + (sent.length * (c[2] + 8) - 8) / 2, c[1] - 9, '我们要说', Z.t, GOLD); sent.forEach((q, i) => { const e = slot(i), [w, at] = cut(q); card(g, e[0], e[1], e[2], w, at, 1, 1); }); }
    }
    // 他们的话
    if (cards && !pick && !sent.length && !me && (busy || want || cards.i === 9)) { const w = nar ? 78 : 98, L = cards.L, x0 = put(.475, 0)[0] - L.length * (w + 8) / 2, y = nar ? 74 : 74; if (!(listen && drag)) { halo(g, x0 - 10, y + 16, cards.own ? '我们说' : '它们说', Z.m, cards.own ? GOLD : WHT, 'right'); block(x0 - 80, y, 80 + L.length * (w + 8), w * .6875 + 20 * K); L.forEach((q, i) => { const [c, at] = cut(q); if (i <= cards.i) card(g, x0 + i * (w + 8), y, w, c, at, 1, i === cards.i); }); } }
    if (pick) { const w = nar ? 118 : 132, x = (a + b) / 2 - w / 2, y = nar ? 100 : 92; g.globalCompositeOperation = 'source-over'; g.fillStyle = 'rgba(2,8,15,.86)'; g.fillRect(x - 6, y - 4, w + 12, w * 110 / 160 + 34 * K); g.strokeStyle = al(GOLD, .9); g.lineWidth = 1.4; g.strokeRect(x - 6, y - 4, w + 12, w * 110 / 160 + 34 * K); Glyphs.word(g, 'tide', pick.w, x, y, w, kit.T); fit(g, '这是什么意思？', x + w / 2, y + w * 110 / 160 + 20 * K, Z.m, w, GOLD, 1, 'center', 600);
      chips().forEach((c, i) => { g.fillStyle = 'rgba(3,14,24,.92)'; g.fillRect(...c.slice(0, 4)); g.strokeStyle = al(ICE, .95); g.lineWidth = 1.3; g.strokeRect(...c.slice(0, 4)); T_(g, `${i + 1}`, c[0] + 9, c[1] + c[3] / 2 + 5, Z.s, ICE, .8); T_(g, c[4], c[0] + c[2] / 2 + 6, c[1] + c[3] / 2 + 6 * K, Z.m, WHT, 1, 'center', 600); }); g.globalCompositeOperation = 'lighter'; }
    if (nar && s.phase === 'talk') words(g, a + 8, wy, (b - a - 12) / 6, wh, 6);
    if (nar) { T_(g, `还剩 ${s.days} 天`, b - 8, 66, Z.m, s.days < 3 ? HOT : WHT, 1, 'right', 600); T_(g, `听懂 ${known().length} / 6`, a + 8, 66, Z.s, ICE, .95); if (listen) T_(g, `还能听 ${left()} 样`, a + 8, 66 + 19 * K, Z.s, WHT, 1, 'left', 600); }
  }
  const voice = (g, x, y, w, bad) => { const p = []; for (let i = 0; i <= 60; i++) { const u = i / 60; p.push([x + u * w, y - Math.sin(u * 22 - kit.T * 7) * 9 * (bad ? .4 + .6 * Math.abs(Math.sin(u * 31 + kit.T * 17)) : 1) + (bad ? (Math.random() - .5) * 8 : 0)]); } stroke(g, p, bad ? HOT : GOLD, 1, 1.6); };
  function tideBar(g) {
    const [a, b, y] = span(), K = View.K, x = a + (b - a) * tide; g.globalCompositeOperation = 'source-over'; g.fillStyle = 'rgba(1,6,12,.62)'; g.fillRect(a - 20, y - 34, b - a + 40, 50); g.globalCompositeOperation = 'lighter'; stroke(g, [[a, y], [b, y]], ICE, .8, 1.2); for (let i = 0; i <= 10; i++) stroke(g, [[a + (b - a) * i / 10, y], [a + (b - a) * i / 10, y + 5]], ICE, .7, 1);
    for (const q of ticks()) if (q >= seenT - .004) { const X = a + (b - a) * q, p = []; for (let i = -12; i <= 12; i++) p.push([X + i * 1.1, y - 22 * Math.exp(-((i / 5) ** 2))]); stroke(g, p, GOLD, 1, 1.6); }
    gleam(g, x, y, 13, GOLD); g.strokeStyle = al(WHT, 1); g.lineWidth = 2; g.beginPath(); g.arc(x, y, 8, 0, TAU); g.stroke(); T_(g, '十天前', a - 14, y - 20, Z.s, ICE, .8); if (tide > .8) { const w = width(g, '往左拖，看过去十天', Z.s); T_(g, '往左拖，看过去十天', b - 24, y - 20, Z.s, ICE, .95, 'right'); T_(g, '潮汐', b - 24 - w - 9 * K, y - 20, Z.m, GOLD, 1, 'right', 600); }
  }
  function words(g, x0, y0, cw, h, n) {   // 六个词的形状，点一下就由祁遥代拉。n 是每行几个
    const K = View.K; bookAt = []; WORDS.forEach((w, i) => {
      const x = x0 + (i % n) * cw, y = y0 + Math.floor(i / n) * h, m = x + cw / 2 - 2, t = mean(w), on = me && near === w; if (on) { g.fillStyle = al(GOLD, .16); g.fillRect(x, y, cw - 4, h - 3); } Glyphs.word(g, 'tide', w, x + 6, y, cw - 16, kit.T + i * .4, 1); if (n < 6) T_(g, `${i + 1}`, x + 4, y + 13 * K, Z.s, ICE, .6);
      if (t !== '未知词') fit(g, t, m, y + h - 8, n < 6 ? Z.t : Z.s, cw - 6, on ? GOLD : sure(w) ? WHT : ICE, 1, 'center', 600); else stroke(g, [[m - 10, y + h - 12], [m + 10, y + h - 12]], ICE, .4, 1.2); bookAt.push([x, y, x + cw - 4, y + h - 3, w]);   // 没听懂的词只留一道空格
    });
  }
  function side(g, x0, x1, top) {
    const s = v(), K = View.K, tight = K > 1.2, { lx, lw, rx, rw } = cols(); if (!s) return; let y = top; bookAt = [];
    // 左栏：六个词
    head(g, '潮民的词', lx, y, lw, ICE, `听懂 ${known().length} / 6`); y += 16; const cw = lw / 3, h = (cw - 16) * 110 / 160 + 23 * K; words(g, lx, y, cw, h, 3); y += h * 2 + 20 * K;
    para(g, s.phase === 'talk' ? '照着形状拉水面，就是说这个词。点一下形状，祁遥会替您拉。' : '白色是确定的词，蓝色是我们的猜测。', lx, y, Z.s, lw, WHT, .8);
    // 右栏：还剩几天，字最大
    y = top; const c = s.days < 3 ? HOT : WHT, bars = (x, y, w, h) => { for (let i = 0; i < 6; i++) { g.fillStyle = al(i < s.days ? c === HOT ? HOT : ICE : ICE, i < s.days ? .95 : .18); g.fillRect(x + i * w / 6, y, w / 6 - 5, h); } };
    head(g, '还能停留', rx, y, rw, c === HOT ? HOT : ICE, tight ? `${s.days} 天` : ''); if (tight) { bars(rx, y + 17, rw, 8); y += 25; } else { y += 17 + Z.xl * .8; T_(g, String(s.days), rx, y, Z.xl, c, 1, 'left', 600); T_(g, '天', rx + width(g, String(s.days), Z.xl, 600) + 6, y, Z.n, c, .85); bars(rx + 88, y - 7, rw - 83, 7); }
    y += (tight ? 8 : 14) + (tight ? 20 : 22) * K; head(g, '听到的', rx, y, rw, ICE, listen ? `还能听 ${left()} 样` : tight && !LK.some(k => s.ev[k]) ? '还没有' : ''); y += 27 * K; for (const k of LK) { const e = s.ev[k] && LOOKS[k].ev[TRUE[s.truth].ev[k]]; if (tight && !e) continue; if (!tight) T_(g, LOOKS[k].n, rx, y, Z.s, ICE, e ? .85 : .55, 'left', 600); if (e) fit(g, e.t, tight ? rx : rx + 78 * K, y, Z.t, tight ? rw : rw - 78 * K, WHT, .95); y += (tight ? 20 : 23) * K; }
    y += (tight ? 8 : 12) * K; head(g, '他们为什么说话', rx, y, rw); y += 17; const ev = LK.filter(k => s.ev[k]).map(k => LOOKS[k].ev[TRUE[s.truth].ev[k]].s), H = Math.min(31 * K, (BH - 16 - y) / 3 - 5);
    const tag = KEYS.every(q => 23 * K + width(g, TRUE[q].t, Z.m, 600) + Z.s * 3 < rw); KEYS.forEach((q, i) => { const m = ev.map(e => e[i]), no = m.includes(-1), yes = m.length && !no, Y = y + i * (H + 5), b = Y + H * .5 + Z.m * .35, n = width(g, TRUE[q].t, Z.m, 600); g.fillStyle = al(ICE, yes ? .16 : no ? .03 : .08); g.fillRect(rx, Y, rw, H); g.fillStyle = al(yes ? WHT : ICE, yes ? 1 : no ? .25 : .6); g.fillRect(rx, Y, 2.5, H); T_(g, TRUE[q].t, rx + 13, b, Z.m, WHT, no ? .5 : 1, 'left', 600); if (no) stroke(g, [[rx + 10, b - Z.m * .32], [rx + 16 + n, b - Z.m * .32]], HOT, .9, 1.5); if (tag && (no || yes)) T_(g, no ? '已排除' : '说得通', rx + 13 + n + 10 * K, b, Z.s, ICE, no ? .6 : .95); });
  }
  return self;
};
