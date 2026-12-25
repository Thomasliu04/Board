# 控制室（Blender 离线渲染，4K）
环境：Python 3.11，`pip install bpy==4.5.18 pillow`（Cycles CPU）。脚本里的路径写死为 /tmp/bl/r（本目录的副本或软链接），字体用 npm 的 @fontsource/barlow-condensed 与 @fontsource-variable/noto-sans-sc，把 node_modules 链接到 /tmp/bl/r/F。
模型、材质、贴图全部由脚本生成，没有外部素材。

## 共用素材
1. `planet.py 5760 12 /tmp/bl/r/space2.png`：看板里的行星、环、卫星、星空
2. `node shots.js mon`：工位小屏的界面与面板丝印字；`node shots.js screen`：叠好战术图层的主看板 screen2.png

## 网页底图
- `room.py 3840 64 目录 layers`：看板光、小屏、灯带、顶灯四层，画幅 16:10，各自降噪，输出 EXR（4 核约 40 分钟）
- `room.py 3840 32 目录 mask`：遮罩，R 主看板，G 舰长台三块屏
- `planet.py 3840 14 目录/planet.webp alpha`：透明底的行星与完整的环
- `enc.py 目录 仓库/hd`：4K 底图；`enc.py 目录 仓库 2560`：标准底图。编码 y=(x/(1+x))^(1/2.2)，着色器里还原

舰长台三块屏的位置同时写在 room.py（bezel / flat）和 view.js（SL、DO、DZ、DESK）里，要一起改；实体按键的位置在 consoles.js 的 KEYROW。

## 静帧
- `room.py 3840 72 输出.exr`，再 `grade.py 输出.exr 输出.png 3840 2160`。第四个参数 x0,x1,y0,y1 可以只渲一块区域看细节

## 星球的看板画面
`art/shuo_lit.py` 渲染“朔”被探照灯照亮时的画面，机位与夜间那张一致，游戏里叠在一起用；`art/lib.py` 是共用函数。其余画面取自美术初稿，脚本在项目文件夹里，没有放进仓库。

“涟”的四张图也由脚本生成：`art/lian_sky.py`（夜海）、`art/lian_deep.py`（海底，环境变量 `LAMP=deep` 或 `shoal` 决定灯光落在深处还是浅海）、`art/lian_lamp.py`（透明底的灯）。`art/pn.py` 是噪声函数。水面不在图里，由 `lian.js` 实时画。

## 机库问诊的近景
`hangar/plates.sh` 渲染 `hangar.js` 用的 22 张图（4 核约 15 分钟）。`kit.py` 是工具，`hangar.py`、`hall.py`、`concept.py` 依次搭出机库和长机，`close.py` 加上伤口、灯光和近景机位，`grade2.py` 调色。贴图路径同样写死为 `/tmp/bl/r/`，`hall.py` 里的星空图 `space2.png` 要改成自己的路径。同一处伤口的手电、暗光、荧光三张机位完全一致，游戏里叠在一起用。
