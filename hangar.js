/* 无人机机库：残骸问诊。一架受伤的长机停在甲板上，玩家用手电和荧光灯查伤、掀舱盖取记录仪，再判断是什么打伤了它。
   画面是预渲染的近景（暗光、手电光、荧光各一张，渲染脚本在 render/hangar/），光标处按灯光混合。
   这里只管查伤和下结论。伤是怎么来的、结论有什么用，由 game.js 决定。 */
window.makeHangar = ({ Snd, calm }) => {
const box0 = document.getElementById('hg'), $ = i => document.getElementById('hg-' + i), main = box0, cv = $('cv'), g = cv.getContext('2d');

/* ---------- 真相与线索 ---------- */
const CAUSE = {
  ram:  { n: '护卫机撞击', d: '带棱角的护卫机冲到跟前，切开了它。这种机器带着蓝色荧光粉末。', edge: 'torn', dir: 'front', dust: 1, near: 1, fix: '编队拉开了间距，被护卫机贴身时少损失四分之一', say: ['凯德', '是撞出来的。让编队拉开间距，它们就没那么容易贴上来。'] },
  beam: { n: '远处来的热光束', d: '从远处射来，烧穿外壳。光路上带着蓝色荧光粉末。', edge: 'melt', dir: 'front', dust: 1, near: 0, fix: '编队错开了光束的来路，靠近守卫核心时损失减半', say: ['凯德', '光束。靠近核心的时候错开走，别排成一条线让它打。'] },
  own:  { n: '望舒号的主炮', d: '我们自己的炮，从背后烧穿了它。不会留下荧光粉末。', edge: 'melt', dir: 'rear', dust: 0, near: 0, fix: '主炮开火前会先提醒编队让开，误伤从四成半降到一成', say: ['沈砚', '是我们自己打的。以后主炮开火前，先提醒编队让开。'] },
  rock: { n: '迎面撞上碎石', d: '飞得太快，没有躲开石头。不会留下荧光粉末。', edge: 'torn', dir: 'front', dust: 0, near: 1, fix: '编队记住了碎石的走向，擦碰的损失减半', say: ['洛川', '只是石头。我把这一带碎石的走向记下来，下次好走一些。'] }
};
const SEE = {
  edge: t => t.edge === 'torn' ? '边缘参差外翻，没有烧过。' : '边缘圆滑，金属熔化过。',
  dir:  t => t.dir === 'front' ? '黑痕拖向机尾，来物迎面而来。' : '黑痕拖向机头，来物从背后追上。',
  dust: t => t.dust ? '裂口里有蓝色荧光粉末。' : '荧光灯下什么也没有。',
  tape: t => t.near ? '接近警报越响越急，直到出事。' : '没有接近警报，只有一声啸叫。'
};
const CARD = [['edge', '机翼破口'], ['dir', '机头擦痕'], ['dust', '荧光检查'], ['tape', '飞行记录仪']];
/* 近景：焦点是伤口在画面里的位置（0-1），r 是照中它的范围 */
const SITE = {
  wing:  { n: '左翼破口', at: [.485, .46], r: .13, wide: [.447, .494] },
  side:  { n: '机头擦痕', at: [.52, .52], r: .13, wide: [.656, .53] },
  hatch: { n: '背脊舱盖', at: [.50, .43], r: .15, wide: [.622, .424] }
};

/* ---------- 状态 ---------- */
let T, key, found = {}, site = null, lamp = 'torch', open = 0, drag = null, img = {}, on = false, tell = '', leaveTo = null, result = null, zoom = null, loadId = 0;
const P = { x: .3, y: .3, tx: .3, ty: .3 };
const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = 'hangar/' + src + '.jpg'; });
const names = t => ({ wide: `wide-${t.edge}_${t.dir}`, ...Object.fromEntries(['torch', 'dim'].concat(t.dust ? ['uv'] : []).flatMap(l => [[`wing-${l}`, `wing-${t.edge}-${l}`], [`side-${l}`, `side-${t.dir}-${l}`]])), ...Object.fromEntries([0, 1, 2].flatMap(h => ['torch', 'dim'].map(l => [`hatch${h}-${l}`, `hatch-${h}-${l}`]))) });
async function start(cause) {
  const id = ++loadId; key = cause; T = CAUSE[key]; found = {}; site = null; zoom = null; drag = null; open = 0; lamp = 'torch'; result = null; img = {};
  for (const s of ['tape', 'judge', 'end']) $(s).hidden = true; $('load').hidden = false; $('load').textContent = '正在走进机库…'; ui(); hint(''); const E = Object.entries(names(T)); let n = 0;
  try { const L = await Promise.all(E.map(([a, s]) => load(s).then(i => { if (id === loadId) $('load').textContent = `正在走进机库… ${Math.round(++n / E.length * 100)}%`; return [a, i]; }))); if (id !== loadId) return; img = Object.fromEntries(L); }
  catch { if (id === loadId) $('load').textContent = '画面没有载入。可以先离开机库，过一会儿再来。'; return; }
  $('load').hidden = true; ui(); hint(tell);
}

/* ---------- 画面 ---------- */
let W = 1, H = 1, D = 1, box = { x: 0, y: 0, w: 1, h: 1 }; const lay = document.createElement('canvas'), q = lay.getContext('2d');
function size() { D = Math.min(devicePixelRatio || 1, 2); W = cv.clientWidth; H = cv.clientHeight; cv.width = lay.width = W * D; cv.height = lay.height = H * D; fit(); spots(); }
function fit() { // 铺满画面；窄屏时把焦点留在中间
  const f = site ? SITE[site].at : [.54, .48], s = Math.max(W / 16, H / 9), w = s * 16, h = s * 9, c = (v, a, b) => Math.min(Math.max(v, a), b);
  const lim = site ? w : Math.min(w, W * 2.05), k = lim / w, w2 = w * k, h2 = h * k; box = { w: w2, h: h2, x: w2 > W ? c(W / 2 - f[0] * w2, W - w2, 0) : (W - w2) / 2, y: h2 > H ? c(H / 2 - f[1] * h2, H - h2, 0) : (H - h2) / 2 };
}
const px = (x, y) => [box.x + x * box.w, box.y + y * box.h], rad = () => Math.max(120, Math.min(box.w * .15, W * .34));
function put(c, i, z = 1, a = 1) { if (!i) return; c.globalAlpha = a; const [fx, fy] = zoom ? px(...zoom.at) : [0, 0]; c.drawImage(i, fx + (box.x - fx) * z, fy + (box.y - fy) * z, box.w * z, box.h * z); c.globalAlpha = 1; }
let hot = 0;
function draw(now, dt, photo) {
  g.setTransform(D, 0, 0, D, 0, 0); g.fillStyle = '#04070b'; g.fillRect(0, 0, W, H); const k = calm ? 1 : 1 - Math.exp(-dt * 16); P.x += (P.tx - P.x) * k; P.y += (P.ty - P.y) * k;
  if (!site) { let z = 1, a = 1; if (zoom) { const t = Math.min(1, (now - zoom.t) / (calm ? 1 : 520)); z = 1 + t * t * 2.4; a = 1 - t; if (t >= 1) { const s = zoom.s; zoom = null; return enter(s); } } put(g, img.wide, z, a); return; }
  const pre = site === 'hatch' ? 'hatch' + (open > 1.4 ? 2 : open > .5 ? 1 : 0) : site, uv = lamp === 'uv', [x, y] = px(P.x, P.y), r = rad();
  put(g, img[pre + '-dim'], 1, uv ? .42 : .8);
  q.setTransform(D, 0, 0, D, 0, 0); q.globalCompositeOperation = 'source-over'; q.clearRect(0, 0, W, H);
  const m = q.createRadialGradient(x, y, 0, x, y, r * (uv ? 1.15 : 1)); m.addColorStop(0, '#fff'); m.addColorStop(.55, '#fffffff0'); m.addColorStop(.8, '#ffffff66'); m.addColorStop(1, '#fff0'); q.fillStyle = m; q.fillRect(0, 0, W, H); q.globalCompositeOperation = 'source-in';
  if (uv) { q.fillStyle = '#000'; q.fillRect(0, 0, W, H); q.globalCompositeOperation = 'source-atop'; put(q, img[pre + '-dim'], 1, .55); q.fillStyle = '#3a1fb86b'; q.fillRect(0, 0, W, H); if (img[pre + '-uv']) { q.globalCompositeOperation = 'lighter'; q.save(); q.beginPath(); q.arc(x, y, r * .98, 0, 7); q.clip(); put(q, img[pre + '-uv'], 1, .6); q.restore(); } }
  else put(q, img[pre + '-torch']);
  g.drawImage(lay, 0, 0, W, H);
  if (photo) return;
  // 对准伤口后出现取景框
  const S = SITE[site], ev = want(), on = ev && Math.hypot(P.x - S.at[0], (P.y - S.at[1]) * 9 / 16) < S.r; hot = Math.max(0, Math.min(1, hot + (on ? dt : -dt) * 3.5));
  if (hot > 0) { const [a, b] = px(...S.at), w = S.r * box.w * (1.18 - .1 * hot), h = w * .72, l = 22; g.globalAlpha = hot; g.strokeStyle = uv ? '#c9bfff' : '#ffb655'; g.lineWidth = 2.5; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { g.beginPath(); g.moveTo(a + i * w, b + j * h - j * l); g.lineTo(a + i * w, b + j * h); g.lineTo(a + i * w - i * l, b + j * h); g.stroke(); } g.globalAlpha = 1; }
  g.strokeStyle = uv ? '#c9bfff' : '#fff'; g.globalAlpha = .75; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, 9, 0, 7); g.stroke(); g.globalAlpha = 1;
}
/* 现在照着的地方能记下哪一条 */
const want = () => site === 'hatch' ? (open > 1.4 && !found.tape ? 'tape' : null) : lamp === 'uv' ? (found.dust ? null : 'dust') : site === 'wing' ? (found.edge ? null : 'edge') : found.dir ? null : 'dir';
function shoot(k) { // 拍下当前画面作证据
  const c = document.createElement('canvas'); c.width = 392; c.height = 176; const [a, b] = px(...SITE[site].at), w = SITE[site].r * box.w * 3.6, h = w * 176 / 392; c.getContext('2d').drawImage(cv, (a - w / 2) * D, (b - h / 2) * D, w * D, h * D, 0, 0, 392, 176); let url = ''; try { url = c.toDataURL('image/jpeg', .7); } catch {} found[k] = url || 1; snd.shot(); ui();
  const n = Object.keys(found).length; hint(SEE[k](T) + (n === 1 ? '至少要两条证据才能下结论。' : n < 4 ? '证据够下结论了，也可以继续查。' : '能查的都查完了。'));
}

/* ---------- 界面 ---------- */
const hint = t => { $('hint').textContent = t; };
function spots() { $('spots').innerHTML = site || !img.wide ? '' : Object.entries(SITE).map(([k, s]) => { const [x, y] = px(...s.wide), d = k === 'wing' ? found.edge && found.dust : k === 'side' ? found.dir : found.tape; return `<button class="spot${d ? ' done' : ''}" data-s="${k}" style="position:absolute;left:${x}px;top:${y}px"><span>${s.n}</span></button>`; }).join(''); }
function ui() {
  main.classList.toggle('wide', !site); $('back').hidden = !site; $('out').hidden = !!site; $('name').textContent = site ? SITE[site].n : '无人机机库'; $('tools').style.visibility = site ? '' : 'hidden';
  $('torch').setAttribute('aria-pressed', lamp === 'torch'); $('uv').setAttribute('aria-pressed', lamp === 'uv');
  $('cards').innerHTML = CARD.map(([k, n]) => `<li${found[k] ? '' : ' class="none"'}><b>${n}</b>${found[k] ? `<canvas data-k="${k}" width="392" height="176"></canvas><p>${SEE[k](T)}</p>` : '<p style="color:var(--dim)">还没查</p>'}</li>`).join('');
  for (const c of $('cards').querySelectorAll('canvas')) { const k = c.dataset.k, x = c.getContext('2d'); if (k === 'tape') wave(x, 392, 176, 1); else if (typeof found[k] === 'string') { const i = new Image(); i.onload = () => x.drawImage(i, 0, 0); i.src = found[k]; } }
  $('say').disabled = Object.keys(found).length < 2; fit(); spots();
}
const TIP = { wing: '移动手电照亮机翼。照到破口后点一下，把它拍下来。', side: '顺着擦痕照过去，看黑痕往哪边拖。点一下拍下来。', hatch: '按住橙色把手往上拖，掀开舱盖。' };
function enter(s) { site = s; hot = 0; P.x = P.tx = SITE[s].at[0] - .2; P.y = P.ty = SITE[s].at[1] - .14; ui(); hint(s === 'hatch' && open > 1.4 ? (found.tape ? '记录仪已经听过了。' : '点橙色的记录仪，听它最后八秒。') : TIP[s]); cv.focus({ preventScroll: true }); }
function leave() { site = null; ui(); hint(Object.keys(found).length > 1 ? '可以下结论，也可以再看看别处。' : '再选一处伤口。'); }
function lampTo(l) { lamp = l; snd.click(); ui(); if (site && site !== 'hatch') hint(l === 'uv' ? '荧光灯能照出守卫机留下的粉末。照着伤口点一下，记下结果。' : TIP[site]); else if (site) hint(open > 1.4 ? '点橙色的记录仪，听它最后八秒。' : TIP.hatch); }

const at = e => { const b = cv.getBoundingClientRect(); return [(e.clientX - b.left - box.x) / box.w, (e.clientY - b.top - box.y) / box.h]; };
cv.addEventListener('pointermove', e => { const [x, y] = at(e); P.tx = x; P.ty = y; if (drag) { const o = Math.max(drag.o, Math.min(2, drag.o + (drag.y - e.clientY) / Math.min(150, H * .22) * 2)); if ((o > 1.4) !== (open > 1.4) || (o > .5) !== (open > .5)) snd.click(); open = o; if (open >= 1.9) { drag = null; open = 2; snd.thud(); hint(lamp === 'uv' ? '换回手电，再点橙色的记录仪。' : '点橙色的记录仪，听它最后八秒。'); if (lamp === 'uv') lampTo('torch'); } } });
let down = null;
cv.addEventListener('pointerdown', e => { if (!site) return; snd.wake(); const [x, y] = at(e); P.tx = x; P.ty = y; down = { x: e.clientX, y: e.clientY }; try { cv.setPointerCapture(e.pointerId); } catch {} if (site === 'hatch' && open < 1.9 && near(x, y, 1.15)) { drag = { y: e.clientY, o: open }; down = null; } });
const near = (x, y, k = 1) => Math.hypot(x - SITE[site].at[0], (y - SITE[site].at[1]) * 9 / 16) < SITE[site].r * k;
const drop = () => { if (drag) { drag = null; if (open < 1.9) { open = 0; hint('松手太早，舱盖落回去了。再往上拖一点。'); } } };
cv.addEventListener('pointerup', e => { if (drag) return drop(); if (!down || !site) return; const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y) > 14; down = null; if (moved && e.pointerType === 'mouse') return; const [x, y] = at(e); if (!moved) act(x, y); });
cv.addEventListener('pointercancel', () => { drop(); down = null; });
function act(x, y) { if (!near(x, y)) return; const k = want(); if (!k) return; if (k === 'tape') return play(); P.x = P.tx = x; P.y = P.ty = y; draw(performance.now(), 0, true); shoot(k); }
function keydown(e) {
  if (['tape', 'judge', 'end'].some(i => !$(i).hidden)) { if (e.key === 'Escape') { if (!$('judge').hidden) $('judge').hidden = true; if (!$('tape').hidden) { stop(); $('tape').hidden = true; } } return; }
  if (e.key === 'Escape') return site ? leave() : close(); if (e.key === '1') return site && lampTo('torch'); if (e.key === '2') return site && lampTo('uv'); if (document.activeElement !== cv || !site) return;
  const m = { ArrowLeft: [-.03, 0], ArrowRight: [.03, 0], ArrowUp: [0, -.05], ArrowDown: [0, .05] }[e.key]; if (m) { P.tx = Math.min(1, Math.max(0, P.tx + m[0])); P.ty = Math.min(1, Math.max(0, P.ty + m[1])); e.preventDefault(); }
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); snd.wake(); if (site === 'hatch' && open < 1.9) { open = 2; snd.thud(); hint('点橙色的记录仪，听它最后八秒。'); } else act(P.tx, P.ty); }
}
$('spots').onclick = e => { const b = e.target.closest('.spot'); if (!b || zoom) return; snd.wake(); snd.click(); zoom = { s: b.dataset.s, at: SITE[b.dataset.s].wide, t: performance.now() }; $('spots').innerHTML = ''; hint(''); };
$('back').onclick = () => { snd.click(); leave(); }; $('torch').onclick = () => lampTo('torch'); $('uv').onclick = () => lampTo('uv');
$('out').onclick = $('next').onclick = () => close(); $('mute').onclick = () => { document.getElementById('mute').click(); muted(); };
const muted = () => { $('mute').textContent = document.getElementById('mute').textContent; };

/* ---------- 记录仪：能听也能看 ---------- */
let tape = null;
const alarm = t => { const a = []; for (let s = 1, d = .95; s < 6.6; s += d, d = Math.max(.085, d * .84)) a.push(s); return a; }, BEEP = alarm();
const amp = t => { let a = .05 + .03 * Math.sin(t * 61) * Math.sin(t * 13); if (T.near) for (const b of BEEP) { const u = t - b; if (u >= 0 && u < .06) a += .42; } else if (t > 3.4 && t < 6.6) a += .5 * ((t - 3.4) / 3.2) ** 2; if (t >= 6.6) a += Math.exp(-(t - 6.6) * 5) * .95; return a; };
function wave(c, w, h, p) { c.fillStyle = '#050b11'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffb655'; for (let x = 0; x < w * p; x += 3) { const t = x / w * 8, a = Math.min(1, amp(t)) * h * .46 * (.72 + .28 * Math.sin(x * 12.9898)); c.fillStyle = t >= 6.6 ? '#ff7a55' : '#ffb655'; c.fillRect(x, h / 2 - a, 2, a * 2); } }
function play() { $('tape').hidden = false; $('keep').disabled = true; $('heard').textContent = '正在播放…'; const c = $('wave'); c.width = Math.max(300, c.clientWidth * D); c.height = 150 * D; stop(); tape = { t: performance.now(), off: snd.tape(T.near) }; $('again').focus(); }
function stop() { if (tape) { tape.off(); tape = null; } }
function tick(now) { if (!tape) return; const t = (now - tape.t) / 8000, c = $('wave'); wave(c.getContext('2d'), c.width, c.height, Math.min(1, t)); if (t >= 1) { stop(); $('heard').textContent = SEE.tape(T); $('keep').disabled = false; $('keep').focus(); } }
$('again').onclick = play; $('keep').onclick = () => { $('tape').hidden = true; found.tape = 1; ui(); const n = Object.keys(found).length; hint(SEE.tape(T) + (n < 2 ? '至少要两条证据才能下结论。' : '证据够下结论了，也可以继续查。')); };

/* ---------- 下结论 ---------- */
$('say').onclick = () => { $('ev').innerHTML = CARD.filter(([k]) => found[k]).map(([k, n]) => `<li${found[k] ? '' : ' class="none"'}><b>${n}</b>${SEE[k](T)}</li>`).join(''); $('why').innerHTML = Object.entries(CAUSE).map(([k, c]) => `<button data-c="${k}"><b>${c.n}</b><span>${c.d}</span></button>`).join(''); $('judge').hidden = false; $('why').firstChild.focus(); };
$('more').onclick = () => { $('judge').hidden = true; };
/* 手上的证据能排除到只剩一个吗 */
const fits = () => Object.entries(CAUSE).filter(([, c]) => (!found.edge || c.edge === T.edge) && (!found.dir || c.dir === T.dir) && (!found.dust || c.dust === T.dust) && (!found.tape || c.near === T.near)).map(([k]) => k);
$('why').onclick = e => {
  const b = e.target.closest('button'); if (!b) return; const k = b.dataset.c, ok = k === key, left = fits(); result = { cause: key, ok }; $('judge').hidden = true;
  $('et').textContent = ok ? `判断正确：${T.n}` : `判断错了，真正的原因是${T.n}`;
  $('ep').textContent = ok ? (left.length === 1 ? '你的证据只指向这一个原因。' : `猜对了，不过手上的证据还排除不了${left.filter(q => q !== key).map(q => CAUSE[q].n).join('和')}。`) : left.includes(k) ? '你选的原因和手上的证据不矛盾，但证据还不够。再多查一处就能排除它。' : `手上的证据其实已经排除了${CAUSE[k].n}。`;
  $('el').innerHTML = CARD.map(([q, n]) => `<li>${n}：${SEE[q](T)}</li>`).join(''); $('en').innerHTML = ok ? `<b>${T.say[0]}</b>　${T.say[1]}` : '<b>老葛</b>　照错的结论去准备，下一战帮不上忙。下次多照两处再定。'; $('es').textContent = ok ? `下次用得上：${T.fix}。` : '这次没有收获。'; $('end').hidden = false; $('next').focus(); snd[ok ? 'good' : 'bad']();
};

/* ---------- 声音 ---------- */
const snd = { c: null, out: null, noise: null,
  wake() { const o = Snd.bus(); if (!o || this.c) return; const c = this.c = o.context, n = this.noise = c.createBuffer(1, c.sampleRate * 4, c.sampleRate), d = n.getChannelData(0); this.out = o; let v = 0; for (let i = 0; i < d.length; i++) { v = (v + (Math.random() * 2 - 1) * .02) / 1.02; d[i] = v * 3; } },
  tone(f, t, l, v = .15, type = 'sine', to) { const c = this.c; if (!c) return; const o = c.createOscillator(), k = c.createGain(), a = c.currentTime + t; o.type = type; o.frequency.setValueAtTime(f, a); if (to) o.frequency.exponentialRampToValueAtTime(to, a + l); k.gain.setValueAtTime(0, a); k.gain.linearRampToValueAtTime(v, a + .008); k.gain.exponentialRampToValueAtTime(.001, a + l); o.connect(k).connect(this.out); o.start(a); o.stop(a + l + .02); return o; },
  hiss(t, l, v, f, end) { const c = this.c; if (!c) return; const s = c.createBufferSource(), k = c.createGain(), b = c.createBiquadFilter(), a = c.currentTime + t; s.buffer = this.noise; s.loop = true; b.type = 'lowpass'; b.frequency.value = f; k.gain.setValueAtTime(v, a); k.gain.exponentialRampToValueAtTime(end || .001, a + l); s.connect(b).connect(k).connect(this.out); s.start(a); s.stop(a + l); return s; },
  click() { this.tone(1500, 0, .04, .06, 'square'); }, shot() { this.hiss(0, .09, 1, 5000); this.tone(900, .06, .05, .06, 'square'); }, thud() { this.tone(90, 0, .3, .4, 'sine', 45); this.hiss(0, .2, .8, 900); },
  good() { this.tone(440, 0, .5, .12); this.tone(660, .14, .7, .12); }, bad() { this.tone(220, 0, .5, .14); this.tone(165, .18, .8, .14); },
  tape(near) { const L = [this.hiss(0, 8, .35, 1400, .3)]; if (near) for (const b of BEEP) L.push(this.tone(1180, b, .06, .13, 'square')); else { const o = this.c && this.tone(300, 3.4, 3.2, .001, 'sawtooth', 2400); if (o) { L.push(o); L.push(this.swell()); } } L.push(this.hiss(6.6, 1.2, 2.2, 1600), this.tone(70, 6.6, .9, .5, 'sine', 32)); return () => L.forEach(s => { try { s?.stop(); } catch {} }); },
  swell() { const c = this.c, o = c.createOscillator(), k = c.createGain(), a = c.currentTime + 3.4; o.frequency.setValueAtTime(320, a); o.frequency.exponentialRampToValueAtTime(2600, a + 3.2); k.gain.setValueAtTime(.001, a); k.gain.exponentialRampToValueAtTime(.16, a + 3.15); k.gain.linearRampToValueAtTime(0, a + 3.22); o.connect(k).connect(this.out); o.start(a); o.stop(a + 3.25); return o; }
};

/* ---------- 进出 ---------- */
function close() { if (!on) return; on = false; loadId++; stop(); box0.hidden = true; img = {}; const f = leaveTo; leaveTo = null; f?.(result); }
new ResizeObserver(() => on && size()).observe($('view'));
return {
  CAUSE, get on() { return on; }, key: keydown, close,
  /* 打开机库。cause 是真相，text 是进门时的提示；离开后得到 { cause, ok }，没下结论就是 null */
  visit: (cause, text) => new Promise(done => { leaveTo = done; tell = text; on = true; box0.hidden = false; snd.wake(); muted(); size(); start(cause); $('out').focus({ preventScroll: true }); }),
  tick(now, dt) { if (T && img.wide) draw(now, dt); tick(now); },
  peek: () => ({ key, found: Object.keys(found), site, open, result })
};
};
