# 望舒号配乐
- songs.py 四套曲子的音符，engine.py 音色与混响，render.py 渲染与响度平衡。成品在 out/。
- 重新渲染：`apt install fluidsynth musescore-general-soundfont-lossless`，`pip install numpy scipy pyfluidsynth pyloudnorm`，然后 `python3 render.py [曲名]`。
- 游戏里的播放逻辑在 game.js 的 Music 模块：三层同时开始、同步循环，loopStart=0.25，loopEnd=0.25+sec（见 <曲名>.json）。各层音量按阵形取 展开[1,0,0]、护卫[.85,1,0]、突击[.55,.8,1]，用 setTargetAtTime 过渡。mp3 整体低 6 dB。
- 采样：MuseScore General（MIT，部分 CC0/公有领域）。
