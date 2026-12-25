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
