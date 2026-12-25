/* 音乐室：在控制室里听四套配乐。打开时航程停住，主看板改画音符，灯光跟着音乐的层次变；关闭后一切回到原处。
   音符数据来自 music/out/<曲名>.json，声音由 game.js 的 Music 播放。 */
window.makeMusicRoom = kit => {
  const $ = i => document.getElementById(i), { ICE, GOLD, HOT, WHT, al, label, font, dots, PN, clamp, Music, Snd } = kit, PK = Object.keys(PN);
  const SONGS = [
    { k: 'resonance', n: '轨道共振', s: '马林巴、颤音琴与木管', at: '巡航、航路图、碎石带', why: '木卫一、二、三的公转周期恰好是 1 比 2 比 4，隔一段时间就会重新排成队列。这里让三件乐器各绕各的圈，不断错开，每 16 秒对齐一次，对齐的瞬间和声就换一个颜色。绕得最快的那颗“卫星”，唱的正是 C、G、E。',
      l: ['三件敲击乐器互相错开，像一台运转精确的仪器。', '低音拨弦、单簧管和竖琴加入，轨道有了重量。', '铜管和鼓沿用同样的三种周期，重音交错着砸下来。'] },
    { k: 'countersign', n: '口令', s: '钢琴与弦乐', at: '破译信号、与守卫和解', why: '守卫独自等了四十一年，只为等一句正确的应答。钢琴反复问出 C、G、E 三个音，后面留出长长的空白。远处的钢片琴起初只回一个音，后来回两个，最后才把三个音答全。',
      l: ['钢琴独奏，弦乐很轻地托着，远处有钢片琴回应。', '大提琴开始行进，低音拨弦和定音鼓像心跳。', '小提琴快速分弓，太鼓进入，圆号把三个音吹成号令。'] },
    { k: 'silent', n: '静默推演', s: '电子脉冲与低频', at: '途中遭遇、与守卫对峙、战前推演', why: '外面在打仗，指挥室里只有机器声和自己的心跳。最紧张的时刻，往往是还没有下令的时候。低音脉冲的明暗每四小节转一整圈，像雷达扫描；那三个音变成声呐，发出去，再一层层弹回来。',
      l: ['低频底噪、声呐和零星的数据声，几乎没有旋律。', '低音脉冲一明一暗地扫过，加上细小的计时声。', '心跳般的低鼓、太鼓，加上铜管与合成器的低音轰鸣。'] },
    { k: 'wangshu', n: '前望舒', s: '箫、筝与大鼓', at: '交战', why: '望舒是神话里为月亮驾车的神，《离骚》写道：“前望舒使先驱兮，后飞廉使奔属。”这艘船本来就走在最前面。C、G、E 恰好是五声音阶里的宫、徵、角，同一句口令放进中国调式也毫不违和。',
      l: ['箫声独奏，筝在低处偶尔应和，人声在远处哼鸣。', '拨弦行进，扬琴铺底，小鼓点出步伐。', '大鼓齐奏，圆号和小提琴合奏箫的旋律，合唱加入。'] }
  ];
  const TOUR = [['open', 0], ['guard', 14], ['strike', 28], ['open', 46]], TOUR_END = 58, COL = [ICE, WHT, HOT];
  let on = false, i = 0, pos = 'open', playing = false, tour = -1, data = {}, shape = null, shown = '', back = null, amt = [1, 0, 0];

  /* ---------- 界面 ---------- */
  const el = $('room');
  el.innerHTML = `<div id="mr-t" role="group" aria-label="曲目">${SONGS.map((s, j) => `<button data-i="${j}"><b>${s.n}</b><small>${s.s}</small></button>`).join('')}</div>
   <div id="mr-b"><div><p id="mr-w"></p><p id="mr-a"></p></div><dl>${PK.map(p => `<dt data-p="${p}">${PN[p]}</dt><dd data-p="${p}"></dd>`).join('')}</dl></div>
   <div id="mr-c"><button id="mr-play"></button><div id="mr-p" role="group" aria-label="阵形">${PK.map(p => `<button data-p="${p}">${PN[p]}</button>`).join('')}</div><button id="mr-tour">自动走一遍局势</button><span id="mr-s" role="status"></span><button id="mr-x">返回舰桥</button></div>`;
  function ui() {
    const s = SONGS[i]; el.querySelectorAll('#mr-t button').forEach((b, j) => b.setAttribute('aria-pressed', j === i)); el.querySelectorAll('#mr-p button').forEach(b => b.setAttribute('aria-pressed', b.dataset.p === pos));
    el.querySelectorAll('dt,dd').forEach(d => { d.classList.toggle('on', d.dataset.p === pos); if (d.tagName === 'DD') d.textContent = s.l[PK.indexOf(d.dataset.p)]; });
    $('mr-w').textContent = s.why; $('mr-a').textContent = '出现在：' + s.at; $('mr-play').textContent = playing ? '暂停' : '播放'; $('mr-tour').setAttribute('aria-pressed', tour >= 0);
  }
  function status() { const t = !playing ? '' : Music.now?.k !== SONGS[i].k ? '正在载入…' : Snd.muted ? '现在是静音' : ''; if (t !== shown) { shown = t; $('mr-s').textContent = t; } }

  /* ---------- 播放 ---------- */
  function load() { const k = SONGS[i].k; shape = null; if (data[k]) return layout(); fetch(`music/out/${k}.json`).then(r => r.json()).then(d => { data[k] = d; if (on && SONGS[i].k === k) layout(); }).catch(() => { }); }
  const go = () => { playing = true; Snd.hold(document.hidden); };
  function mood(p) { pos = p; kit.lights(p); Music.room(SONGS[i].k, p); ui(); }
  function song(j) { i = (j + SONGS.length) % SONGS.length; if (tour >= 0) tour = 0; load(); go(); mood(tour >= 0 ? 'open' : pos); }
  function toggle() { if (playing) { playing = false; Snd.hold(true); } else go(); ui(); }
  function walk() { if (tour >= 0) tour = -1; else { tour = 0; go(); Music.seek(0); mood('open'); } ui(); }
  function set(p) { tour = -1; mood(p); }

  function open(cur) {
    if (on) return; on = true; tour = -1; back = document.activeElement; const n = Music.now; i = Math.max(0, SONGS.findIndex(s => s.k === (n?.k || 'resonance'))); pos = cur; document.getElementById('m').classList.add('room'); el.hidden = false;
    Snd.quiet(true); load(); go(); mood(pos); $('mr-play').focus({ preventScroll: true });
  }
  function close() { if (!on) return; on = false; tour = -1; el.hidden = true; document.getElementById('m').classList.remove('room'); Music.leave(); kit.closed(); if (back?.isConnected) back.focus({ preventScroll: true }); }

  $('mr-t').onclick = e => { const b = e.target.closest('button'); if (b) song(+b.dataset.i); };
  $('mr-p').onclick = e => { const b = e.target.closest('button'); if (b) set(b.dataset.p); };
  $('mr-play').onclick = toggle; $('mr-tour').onclick = walk; $('mr-x').onclick = close;
  function key(e) {
    const c = e.code, p = { KeyA: 'open', KeyS: 'guard', KeyD: 'strike' }[c], n = /^(?:Digit|Numpad)([1-4])$/.exec(c);
    if (c === 'Escape' || c === 'KeyL') close(); else if (p) set(p); else if (n) song(n[1] - 1); else if (c === 'ArrowRight' || c === 'ArrowLeft') song(i + (c === 'ArrowRight' ? 1 : -1)); else if (c === 'Space' && e.target.tagName !== 'BUTTON') toggle(); else return; if (c !== 'Escape') e.preventDefault();
  }

  /* ---------- 主看板：整首曲子的音符，横向时间，纵向音高 ---------- */
  function layout() {
    const d = data[SONGS[i].k], ps = d.roll.flat().filter(n => n[2] > 0).map(n => n[2]), lo = Math.min(...ps), hi = Math.max(...ps);
    shape = d.roll.flatMap((r, j) => r.map(n => ({ u: n[0] / d.beats, w: Math.min(n[1], d.beats - n[0]) / d.beats, v: n[2] > 0 ? .9 - (n[2] - lo) / (hi - lo) * .88 : .955 + j * .02, j, t: n[0], l: n[1], s: n[3] })));
  }
  const box = () => { const [a, b] = View.area(), top = 30 + 30 * View.K; return View.narrow ? [a + 6, b - 6, top + 8, View.BH - 24] : [44, View.BW - 44, top, View.BH - 24]; };
  function hud(g) {
    const [x0, x1, y0, y1] = box(), d = data[SONGS[i].k], s = SONGS[i], K = View.K, W = x1 - x0, H = y1 - y0, strike = pos === 'strike', C = strike ? HOT : ICE;
    g.fillStyle = 'rgba(1,5,10,.93)'; g.fillRect(0, 0, View.BW, View.BH);
    label(g, s.n, x0, 20 + 17 * K, 25 * K, WHT, 1, 'left', 600); g.font = font(25 * K, 600); const tw = g.measureText(s.n).width; label(g, PN[pos], x0 + tw + 16, 20 + 16 * K, 17 * K, C, 1, 'left', 600);
    if (!d || !shape) return; label(g, `${Math.round(d.bpm)} BPM`, x1, 20 + 16 * K, 17 * K, ICE, .8, 'right');
    const live = Music.now?.k === s.k, b = live ? Music.at() / d.sec * d.beats : -9;
    for (let k = 0; k <= d.beats; k += 4) { g.fillStyle = al(ICE, k % 16 ? .06 : .2); g.fillRect(x0 + k / d.beats * W, y0, 1, H); }
    g.globalCompositeOperation = 'lighter';
    for (const n of shape) {
      const age = b - n.t, A = amt[n.j], hit = live && A > .3 && age >= 0 && age < Math.max(n.l, .4), h = hit ? 5.5 : 3.4;
      g.fillStyle = al(hit ? WHT : COL[n.j], .07 + A * (hit ? (n.l > 6 ? .6 : 1) : n.l > 6 ? .2 : .32 + .34 * n.s)); g.fillRect(x0 + n.u * W, y0 + n.v * H - h / 2, Math.max(2, n.w * W - 1.4), h);
    }
    if (live) { const x = x0 + b / d.beats * W; g.fillStyle = al(WHT, .9); g.fillRect(x - .8, y0 - 4, 1.6, H + 8); }
  }
  // 点看板跳到那个位置，点舰长台中屏换阵形
  function down(b) {
    if (b.desk === 1) return set(PK[clamp(Math.floor((b.dx * 512 - 14) / 157), 0, 2)]); if (!b.on) return;
    const [x0, x1, y0] = box(), d = data[SONGS[i].k]; if (!d || b.y < y0 - 8) return; tour = -1; go(); Music.seek(clamp((b.x - x0) / (x1 - x0), 0, .999) * d.sec); ui();
  }

  /* ---------- 舰长台：左屏曲名，右屏三层的强弱 ---------- */
  function desk(g) {
    const s = SONGS[i]; label(g, s.n, 256, 178, 92, WHT, 1, 'center', 600); label(g, playing ? '播放中' : '已暂停', 256, 286, 56, ICE, 1, 'center', 600);
    PK.forEach((p, j) => { const x = 1038 + j * 157, c = j === 2 ? GOLD : ICE; for (let k = 0; k < 8; k++) { g.fillStyle = al(c, k / 8 < amt[j] - .02 ? .95 : .14); g.fillRect(x + 22, 250 - k * 29, 102, 21); } label(g, PN[p], x + 73, 332, 50, WHT, 1, 'center', 600); });
  }
  function tick(dt) {
    const m = Music.MIX[pos]; amt = amt.map((v, j) => v + (m[j] - v) * Math.min(1, dt * 3)); status();
    if (tour >= 0 && playing && Music.now?.k === SONGS[i].k) { tour += dt; const p = TOUR.filter(q => q[1] <= tour).pop()[0]; if (tour > TOUR_END) { tour = -1; ui(); } else if (p !== pos) mood(p); }
  }
  return { open, close, tick, hud, desk, down, key, get on() { return on; }, get playing() { return playing; }, get pos() { return pos; }, get tour() { return tour; } };
};
