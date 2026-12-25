/* 看板文字：所有画面共用的字号、颜色和版面，规则见 docs/INTERFACE.md 的“看板文字规范”。
   字号只有七档，写在 Z 里：s 标签，t 成句的话，m 选项和状态，n 目标和读数，l 名字，x 舰体和护盾，xl 这一屏最要紧的数字。
   颜色按意思分：白是内容，淡蓝是标签和结构，金色只给“现在要您处理”或“已选中”，橙红只给危险和敌人。
   墙面是弯的，越靠上、越靠两边越斜，所以标签和读数上下放或紧挨着放，不分在一行的两头；长文字放低一些，大字放在上面。 */
window.makeType = ({ ICE, GOLD, HOT, WHT, al, font, stroke }) => {
  const { BW, BH } = View, big = () => Math.min(View.K, 1.25);   // 小窗口里正文放大，大字已经够大，少放一点
  const Z = { get s() { return 13 * View.K; }, get t() { return 14.5 * View.K; }, get m() { return 16 * View.K; }, get n() { return 21 * big(); }, get l() { return 26 * big(); }, get x() { return 34 * big(); }, get xl() { return 48 * big(); } };
  // 左右两栏：各离边 34，宽度相同
  const cols = () => { const [a, b] = View.area(), M = 34; return { lx: M, lw: a - 40 - M, rx: b + 40, rw: BW - M - b - 40 }; };

  /* ---------- 写字 ---------- */
  const over = (g, f) => { const m = g.globalCompositeOperation; g.globalCompositeOperation = 'source-over'; f(); g.textAlign = 'left'; g.globalCompositeOperation = m; };
  const T_ = (g, t, x, y, s, c = WHT, a = 1, q = 'left', w = 500) => over(g, () => { g.font = font(s, w); g.textAlign = q; g.fillStyle = al(c, a); g.fillText(t, x, y); });
  const width = (g, t, s, w = 500) => { g.font = font(s, w); return g.measureText(t).width; };
  const fit = (g, t, x, y, s, W, c = WHT, a = 1, q = 'left', w = 500) => T_(g, t, x, y, s * Math.min(1, W / width(g, t, s, w)), c, a, q, w);   // 放不下就缩小
  // 折行：标点不放行首，数字不拆开。能分成两行的，先在标点处断，再求两行差不多长
  function wrap(g, t, s, W, w = 500) {
    g.font = font(s, w); const bits = t.match(/[“（]?(?:[\w.%]+|[^“（])[，。？！”、；：）]*/gu) || [t], len = l => g.measureText(l.replace(/[，。；：、]$/, '')).width, L = [''];
    for (const b of bits) { const l = L[L.length - 1]; if (l && len(l + b) > W) L.push(b); else L[L.length - 1] += b; } if (L.length !== 2) return L;
    let best = L, d = 1e9; for (let i = 1; i < bits.length; i++) { const p = bits.slice(0, i).join(''), q = bits.slice(i).join(''), a = len(p), b = len(q); if (a > W || b > W) continue; const e = Math.abs(a - b) + (/[，。？！；：]$/.test(p) ? 0 : W * .6) + (a < b ? 8 : 0); if (e < d) { d = e; best = [p, q]; } } return best;
  }
  const para = (g, t, x, y, s, W, c = WHT, a = 1, w = 500) => { for (const l of wrap(g, t, s, W, w)) { T_(g, l, x, y, s, c, a, 'left', w); y += s * 1.42; } return y; };   // 返回下一行的纵坐标
  // 压在画面上的字：描一圈暗边
  const halo = (g, x, y, t, s, c = WHT, q = 'center', w = 600, a = 1) => over(g, () => { g.font = font(s, w); g.textAlign = q; g.strokeStyle = `rgba(2,8,14,${.8 * a})`; g.lineWidth = s * .26; g.lineJoin = 'round'; g.strokeText(t, x, y); g.fillStyle = al(c, a); g.fillText(t, x, y); });

  /* ---------- 版面零件 ---------- */
  // 栏目标题：小而暗，状态紧跟在后面，亮一级
  function head(g, s, x, y, W, c = ICE, v = '') {
    T_(g, s, x, y, Z.s, ICE, .82, 'left', 600); if (v) { const w = width(g, s, Z.s, 600) + 9 * View.K; fit(g, v, x + w, y, Z.m, W - w, c === ICE ? WHT : c, 1, 'left', 600); }
    stroke(g, [[x, y + 8], [x + W, y + 8]], ICE, .32, .7); stroke(g, [[x, y + 8], [x + 24, y + 8]], c, 1, 2);
  }
  // 一格读数：标签在上，数字在下，单位缩小跟在后面。y 是标签的基线，返回数字的基线
  function stat(g, n, v, u, x, y, s, c = WHT) {
    const Y = y + s * .8 + 9 * View.K; T_(g, n, x, y, Z.s, ICE, .78); T_(g, String(v), x, Y, s, c, 1, 'left', 600); if (u) T_(g, u, x + width(g, String(v), s, 600) + s * .1, Y, s > Z.x ? Z.n : s > Z.l ? Z.m : Z.s, c, .85); return Y;
  }
  const bar = (g, x, y, W, v, c = ICE, h = 8, n = Math.round(W / 6)) => { for (let i = 0; i < n; i++) { g.fillStyle = al(c, i / n < v ? .9 : .15); g.fillRect(x + i * W / n, y, W / n * .58, h); } };
  // 船员的话：名字在左边一列，话可以折行。max 是最低能写到哪里，放不下的人不出现，一个都放不下时连标题也不画
  function crew(g, L, x, y, W, max) {
    const q = Z.s * 2 + 12 * View.K, s = Z.t; let Y = y + 27 * View.K, n = 0;
    for (const [who, t] of L) { if (Y + (wrap(g, t, s, W - q).length - 1) * s * 1.42 > max) break; if (!n++) head(g, '船员意见', x, y, W); T_(g, who, x, Y, Z.s, ICE, .8, 'left', 600); Y = para(g, t, x + q, Y, s, W - q, WHT, .86) + 6 * View.K; } return n ? Y : y;
  }

  /* ---------- 画面里的标注：先放的占位，后放的自动让开。每帧开头先 clear，y 是标注最低能放到哪里 ---------- */
  let boxes = [], floor = BH - 42; const last = {};
  const clear = y => { boxes = []; floor = y; }, block = (x, y, w, h) => { boxes.push([x, y, x + w, y + h]); };
  const free = r => boxes.every(b => r[2] <= b[0] || r[0] >= b[2] || r[3] <= b[1] || r[1] >= b[3]);
  // 每条标注左右各留 7 像素，所以紧挨着 block 放的，要离它的边 9 像素。
  // key 是这条标注的名字，用来记住上次放在哪里。o：q 对齐，w 字重，sub 第二行，sc 第二行颜色，or 别的可放的位置 [[x, y, 对齐]]，up 挪动时先往上，max 最多挪几个半行，drop 实在没地方就先不显示
  function note(g, key, x, y, t, s, c = WHT, o = {}) {
    const [a, b] = View.area(), { q = 'center', w = 600, sub = '', sc = ICE, or = [], up = 0, max = 6, drop = 0 } = o, z = Math.min(s, Z.t), W = Math.max(width(g, t, s, w), sub ? width(g, sub, z) : 0), D = sub ? z * 1.35 : 0, H = s * 1.12 + D, S = [[x, y, q], ...or], M = Array.from({ length: max }, (_, i) => up ? [-(i + 1) / 2, (i + 1) / 2] : [(i + 1) / 2, -(i + 1) / 2]).flat();
    const at = i => { const [u, v, q] = S[i] || S[0], dy = i < S.length ? 0 : (M[i - S.length] || 0) * (H + 3), off = q === 'center' ? W / 2 : q === 'right' ? W : 0, X = Math.max(a + 6 + off, Math.min(b - 6 - W + off, u)), Y = Math.max(View.narrow ? 20 + 30 * View.K : 32 + 14 * View.K + s * .9, Math.min(floor - D, v + dy)); return { X, Y, q, r: [X - off - 7, Y - s * .9, X - off + W + 7, Y - s * .9 + H] }; };
    const m = last[key] ||= { i: 0, n: 0, off: 0 }; let p = at(m.i);
    if (!free(p.r)) { const j = [...S, ...M].findIndex((_, j) => free(at(j).r)); if (j >= 0) p = at(m.i = j); else if (drop) m.off = 20; m.n = 0; } else if (m.i && (m.n = free(at(0).r) ? m.n + 1 : 0) > 40) p = at(m.i = m.n = 0);   // 原来的位置空出来一会儿才挪回去，免得来回跳
    if (m.off) { m.off--; return; } boxes.push(p.r); halo(g, p.X, p.Y, t, s, c, p.q, w); if (sub) halo(g, p.X, p.Y + D, sub, z, sc, p.q, 500);
  }
  return { Z, cols, T_, width, fit, wrap, para, halo, head, stat, bar, crew, clear, block, note };
};
