# 控制室静帧（Blender 离线渲染）
环境：Python 3.11，`pip install bpy==4.5.18`（Cycles CPU）。
1. `planet.py 4800 16 space.png`：看板里的行星、环、卫星、星空（约 4 分钟，4 核）
2. `screen.html?bg=space.png`：在上面叠加战术图层，画布导出 5760x1670 的 screen.png
3. `room.py 1920 40 输出.png`：弧形看板、控制台、舰长台、灯光与相机
模型、材质、贴图全部由脚本生成，没有外部素材。字体 Barlow Condensed、Noto Sans SC（SIL OFL）。
脚本里的路径指向 /tmp/bl/r（本目录的软链接）和 /tmp/pk/f（npm 的 @fontsource 字体包），换机器时要重建。

## 网页用的分层底图（v4）
- `room.py 2560 56 目录 layers`：看板光、小屏、灯带、暖光四层，各自降噪，输出 EXR（约 18 分钟）
- `room.py 2560 32 目录 mask`：遮罩，R 主看板，G 舰长台三块屏
- `enc.py EXR目录 输出目录`：编码为 plate-*.jpg 和 mask.png，编码 y=(x/(1+x))^(1/2.2)，着色器里还原
- `planet.py 2800 20 planet.webp alpha`：透明底的行星与完整的环
