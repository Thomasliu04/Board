# 怎样加星球、文明和科技

内容写在 `worlds.js` 的三张表里，星域图照着表画，不用改界面。玩法写在各星球自己的文件里，例如 `shuo.js`。

## 加一颗星球

1. 在 `worlds.js` 的 `PLANETS` 里加一张卡片，字段说明在文件开头。这时星域图上就能看到它，但还不能去。
2. 把看板画面放进 `art/键.webp`（2400×696 左右）和 `art/hd/键.webp`（最宽 3840，同比例）。画面铺满整面看板，左右各四分之一会叠文字，上面要留暗。
3. 写玩法模块 `键.js`，在 `index.html` 里排在 `atlas.js` 之后引入，再给卡片加上 `open: 1`。

航线靠 `after` 连接：前一颗星球的记录里有 `road: 1`，这一颗才能去。

## 玩法模块

```js
window.Visits.键 = kit => ({
  run() {},                  // 到访的全过程，可以是 async；结束时调用 kit.finish(html)
  back(g) {},                // 看板底层：行星、灯光
  center(g, x0, x1) {},      // 中央战场上的标记
  side(g, x0, x1, top, bottom) {},   // 左右两栏，竖屏不显示
  down(b) {}, move(b) {}, up() {},   // 指针。b 是看板坐标 {x, y, on}；down 返回 true 表示已处理
  cursor(b) {},              // 指针在可操作的东西上时返回 true
  keys(dx, dy, dt) {},       // 方向键，每帧调用
  digit(n) {}, space() {},   // 数字键和空格，处理了就返回 true
  tick(dt) {}, posture(p) {}, reset() {}
});
```

`kit` 里有画图工具（`put paint shade bracket gleam`）、写字工具（`Z T_ head stat para halo note` 等，用法和字号、颜色的规矩见 `docs/INTERFACE.md` 的“看板文字规范”）、对白（`say line`）、命令（`setOrders`）、等待（`until wait`），以及：

- `kit.S.vis`：这次到访的状态。会随存档保存，只放能转成 JSON 的值。
- `kit.truth(键, 列表)`：抽一个真相，不会和上一次相同。
- `kit.record(键, { state, road, note })`：写进星域图。`state` 依次是 `heard been lit`，只升不降。`road` 表示灯修好了，`lit` 还要当地人同意。
- `kit.learn(科技键)`：学会一项做法，第一次学会时返回 true。
- `kit.known(文明)`、`kit.learnWord(文明, 词)`：读取和记下学会的词，跨航程保留。
- `kit.owns(科技键)`：是否已经学会。
- `kit.finish(html)`：结局页的内容。

`put(u, v)` 把画面上的比例换成看板坐标，竖屏时会自动缩进可见范围，标记都要用它定位。

尽量让玩家在看板上完成动作（拖、按住、点），命令按钮只留给退出和代劳。

## 加一个文明

在 `CIVS` 里加一张卡片，词汇的图形写进 `glyphs.js` 的 `SET`。每个图形是一个函数，参数从 0 到 1 循环一次。星球用 `civ` 字段指向它。没学会的词在星域图上显示为“未知词”，学会的词记在存档的 `words` 里。

潮民已经能对话，写法见 `lian.js`：`REPLY` 是“词@地方”对三种真相的回答，`form()` 画出词的形状，`read()` 认出玩家拉的是哪个词。织群和背光者只有词汇表。

## 加一项科技

在 `TECHS` 里加一张卡片，图标写进 `glyphs.js` 的 `tech`。规则写在它起作用的地方，用 `S.tech.includes('键')` 判断有没有带上。每次航程最多带三项，每项都要有代价。

已经能用的四项：`dark` 熄灯航行（`voyage.js` 的启程和分析时间，`game.js` 的守卫敌意）、`name` 借名（`game.js` 的对峙）、`tide` 潮汐译码（`game.js` 的对峙）、`flow` 顺潮（`voyage.js` 的启程和分析时间）。

## 存档

跨航程的进度在浏览器的 `wangshu-atlas` 里，和单次航程的存档分开。改字段时要能读旧存档。
