# 望舒号配乐
四套原创配乐：口令 countersign、轨道共振 resonance、静默推演 silent、前望舒 wangshu。
- `songs.py` 四套曲子的音符，`engine.py` 音色与混响，`render.py` 渲染与响度平衡，`export.py` 导出工程文件。
- 成品在 `out/`，分轨 MIDI 在 `midi/`。无损分轨和 REAPER 工程体积大，不在仓库里，可用 export.py 生成到 `project/<曲名>/`。
- 准备环境（Ubuntu）：`apt install ffmpeg fluidsynth musescore-general-soundfont-lossless`，`pip install numpy scipy pyfluidsynth pyloudnorm mido`。
- 重新渲染：`python3 render.py [曲名]`；重新导出工程：`python3 export.py [曲名]`。
- 播放逻辑在 game.js 的 Music 模块：三层同时开始、同步循环，loopStart=0.25，loopEnd=0.25+一圈的秒数。各层音量按阵形取 展开[1,0,0]、护卫[.85,1,0]、突击[.55,.8,1]。mp3 整体低 6 dB。改完的曲子要保持长度不变，并在前后各多录 0.25 秒。
- 采样：MuseScore General（MIT，部分 CC0/公有领域）。
