# 接口（view.js 与 game.js 之间）
页面只有一块可见画布 #gl。view.js 画控制室底图与弧形看板；game.js 只在 View.hud / View.desk 两张离屏画布上画图，并放 DOM 控件。
- View.BW=1440, View.BH=417.6：看板坐标（左上原点）。
- View.hud：2880x836 离屏画布（4K 画质时 3840x1114，画图时用 View.HS 当缩放倍率），看板图层，透明底，每帧由 game.js 重画，view.js 每帧上传。
- View.desk：3072x768 离屏画布，按 1536x384 的坐标画（缩放 2 倍），舰长台三块屏，左/中/右各 512 宽；改完置 View.desk.dirty=true。
- View.board(cx,cy)：#gl 内 css 像素转看板坐标，返回 {x,y,on,desk}；不在看板上时夹到边缘且 on=false；desk 为 -1 或 0/1/2，另有 dx,dy（该屏内 0..1）。
- View.glow：320x200 离屏画布，对应整张底图，画亮的地方会照亮底图里的屏和桌面；改完置 View.glow.dirty=true。由 consoles.js 使用。
- View.room(cx,cy) / View.roomAt(u,v)：#gl 内 css 像素与底图坐标（0..1）互换。
- View.area()：[x0,x1] 中央战场在看板上的可用范围（宽屏约 330..1110，竖屏为可见部分）。View.narrow：竖屏。View.K：看板文字倍率（1..1.6，窗口越小越大）。
- View.at(p)：世界坐标转看板坐标 {x,y,front,px(k)}。View.ground(bx,by)：看板坐标转战场平面点。View.planetAt()：{x,y,r}。
- View.light(k,now), View.mood(open|guard|strike), View.stage(n)：开场灯光 0 全黑 1 灯带 2 小屏 3 顶灯 4 看板亮。
- View.cam/home/cut/planet/orbit/zoom/kick/eye/grid/move/bolt/boom/beam/own/foe/rocks/wreck/guard/probe/flag/V/ok/calm/draw(dt,flow,mx,my) 同第三版。
- 已删除：hand, hands, slates, dome, screens。View.ready：贴图加载完的 Promise。
- 资源（仓库根目录）：plate-scr.jpg plate-mon.jpg plate-cool.jpg plate-warm.jpg（2560x1600 分层光），mask.png（R=主看板 G=舰长台屏），planet.webp（透明底行星和环）；hd/ 下是同名的 3840x2400 版本。
- 画质：View.hq 是否 4K，View.can4k 能否用 4K，View.setHq(v) 手动切换（记在 localStorage），View.onquality 切换时的回调。

## 无人机编队

- `View.own.g[i]` / `View.foe.g[i]`：`n` 实际架数，`x y z` 编队中心，`yaw` 朝向（`atan2(dx, dz)`），`form` 阵形，`s` 疏密，`k` 机体大小。我方另有 `ship`（围着主舰列阵）和 `scout`（展开时轮流派组探路）。
- `form`：我方 `open guard strike`；守卫机 `halo`（环绕本体）、`plate`（待命的六角板）、`drill`（冲锋的锥）。
- `View.slot(form, j, n, s)`：第 j 架的阵位，返回右、上、前三个分量，推演虚影用它。`View.SPREAD`：交战时各阵形的疏密。

## 看板文字规范

看板上的文字都用 type.js 里的字号、颜色和版面零件，不要自己写字号。`game.js` 用 `makeType(...)` 建一份，再随 `kit` 交给 voyage、atlas、shuo、lian、plan。音乐室（musicroom.js）单独排版，没有用这一套。

字号一共七档，写在 `Z` 里，都会随 `View.K` 放大。需要新的大小时先在这七档里挑：

| 名字 | 大小 | 用在哪里 |
| --- | --- | --- |
| `Z.xl` | 48 | 这一屏最要紧的一个数字，例如还能撑几天、还剩几份分析时间、核心装甲。仪器正在用时，中间的读数也用它，左栏那个数字改成淡蓝 |
| `Z.x` | 34 | 舰体和护盾 |
| `Z.l` | 26 | 名字：选中的一站、引线标注、拾光号。推演里核心还剩多少也用它 |
| `Z.n` | 21 | 顶上的目标、次要的读数、收到的呼叫 |
| `Z.m` | 16 | 选项、栏目标题后面的状态、画面里能点的名字 |
| `Z.t` | 14.5 | 成句的话：事实、证据、日志、船员意见。编队的名字也用它 |
| `Z.s` | 13 | 标签和说明，压暗 |

只有星域图上的星球名更大，是 84，小窗口是 58。小窗口里 `Z.n` 以上最多放大到 1.25 倍，小字全额放大。

颜色按意思分，不按位置分：

- 白是内容。淡蓝是标签和结构。
- 金色只给“现在要您处理”和“已选中”。橙红只给危险和敌人。
- 普通读数不要用金色，否则真正要处理的事就不显眼了。

排版：

- 看板是弯的，越靠上、越靠两边越斜，大约在 y=321 才是平的。标签和数字上下放或紧挨着放，不要分在一行的两头。
- 长文字放低一些，大字放在上面。
- 左右两栏的位置从 `cols()` 取，离边 34。
- 同一句话只写一遍。证据的原话在左栏，右栏的推断只标是哪台仪器给的。
- 词表里还不知道的词画一道短横，不写“未知词”。
- 剧情时间轴只有下一站亮着。画面里有自己的时间轴时，剧情时间轴收起来。
- `View.K` 大于 1.2 是小窗口，左右两栏改用紧凑排法：大数字并进标题，次要的说明不画。
- `View.narrow` 是手机竖屏，没有左右两栏，要紧的读数画在中间区域的边角。

零件（`kit` 里都有）：

- `T_(g, 字, x, y, 字号, 颜色, 透明度, 对齐, 字重)`：写一行。`fit` 多一个最大宽度，放不下就缩小。`para` 会折行，返回下一行的纵坐标。`halo` 描暗边，压在画面上时用。
- `head(g, 标题, x, y, 宽, 颜色, 状态)`：栏目标题，状态紧跟在后面。
- `stat(g, 标签, 数, 单位, x, y, 字号, 颜色)`：标签在上，数字在下，返回数字的基线。
- `bar`：分段的条。`crew`：船员的话，放不下的人不出现。
- `note(g, 名字, x, y, 字, 字号, 颜色, 选项)`：画面里的标注。先放的占位，后放的自动让开，不会互相压住。每帧开头 `TY.clear(最低能放到哪里)`。飞船、灯这些不想被挡住的东西，用 `block(x, y, 宽, 高)` 先占好位置。
