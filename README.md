# 望舒号舰桥

一个网页小游戏：你独自站在星际舰队的控制室里，面对一整面弧形主看板，调动一千二百架无人机，解析信号、穿过碎石带，决定如何面对一台沉默的守卫。一次遭遇，五种结局。

![平时](docs/preview.jpg)
![警报](docs/preview-alert.jpg)

## 运行

没有构建步骤，也不用安装依赖。浏览器不允许直接打开的本地文件读取贴图，所以要起一个本地服务器：

```
python3 -m http.server 8000
```

然后打开 http://localhost:8000 。

## 操作

- 数字键 1 到 3：下令。空格：齐射或主炮。回车：跳到下一句。
- A、S、D：展开、护卫、突击阵形，也可以点舰长台中间的屏。阵形会改变房间的灯光。
- 交战时用 Q、W、E 选编队，在看板上直接划出航线。
- P 暂停，M 静音。

## 文件

- `index.html`：界面与样式
- `game.js`：规则、剧本、看板上的数据图层
- `view.js`：控制室合成、行星与舰队的实时画面、灯光和辉光
- `plate-*.jpg`、`mask.png`、`planet.webp`：用 Blender 离线渲染的底图，按光源分层
- `render/`：生成底图的脚本和步骤
- `docs/INTERFACE.md`：`view.js` 与 `game.js` 之间的接口

## 素材与授权

控制室、行星和贴图全部由 `render/` 里的脚本生成，没有外部模型。[three.js](https://threejs.org) r128 使用 MIT 许可。字体 Barlow Condensed 和 Noto Sans SC 由 Google Fonts 加载，使用 SIL OFL 许可。
