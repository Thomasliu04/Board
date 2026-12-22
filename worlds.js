/* 世界内容表：星球、外星文明、科技各一份。加内容时先在这里填一张卡片，星域图会自动显示它。
   星球要能到访，还需要一个玩法模块：window.Visits[键] = kit => ({...})，接口见 docs/WORLDS.md。

   PLANETS  at 星域图上的位置（0 到 1 与上下偏移）；art 是 art/ 里的画面；after 是要先点亮哪颗星球的灯，航线才会接通；
            open 表示玩法已经做好；civ、tech 指向下面两张表
   CIVS     words 的键是词，值是它在仪器上的样子；set 是 glyphs.js 里的图形组。学会的词存在存档的 words 里
   TECHS    st 是归哪个席位；make 做法，cost 代价；open 表示已经能得到并能带上；say 是装上时船员的话 */
window.Worlds = {
  PLANETS: {
    ji: { n: '霁', ch: '第一章', at: [.05, 0], art: '', open: 1, env: '带环行星，环外有一片碎石带', lamp: '第四座浮标，还亮着', call: '一个每天都在变弱的求救信号', rule: '亲自掌舵，穿过碎石带', tech: [] },
    shuo: { n: '朔', ch: '第二章', at: [.25, 0], art: 'shuo', open: 1, env: '没有太阳的流浪行星，一片漆黑', lamp: '第五座灯，亮了八十多年', call: '“灯还亮着。你们还在吗？”', rule: '亮灯能看清，也会暴露自己', tech: ['dark', 'name'] },
    lian: { n: '涟', ch: '第三章', at: [.47, -1], art: 'lian', after: 'shuo', env: '没有陆地，海面每 11 小时隆起一次', lamp: '沉在海底，还亮着', call: '海水的重量在发问', rule: '用重力台说话，一句话花 1 天', civ: 'tide', tech: ['tide', 'flow'] },
    ai: { n: '霭', ch: '第三章', at: [.47, 1], art: 'ai', after: 'shuo', env: '浓云里没有上下，信号传不远', lamp: '悬在云中，被一层层裹住', call: '成千上万只小个体，朝望舒号冲来', rule: '看板失明，阵形就是语言', civ: 'swarm', tech: ['form', 'mend'] },
    shuang: { n: '霜', ch: '第四章', at: [.71, 0], art: 'shuang', after: 'lian', env: '冰封的旧殖民地，约 4000 人住在冰下', lamp: '完好，是他们自己关掉的', call: '“我们很好。请不要告诉任何人。”', rule: '完成任务和守住秘密，只能选一个', tech: ['heat', 'sleep'] },
    zhou: { n: '昼', ch: '第五章', at: [.93, 0], art: 'zhou', after: 'shuang', env: '一面永远是白天，一面永远是黑夜', lamp: '已知最古老的一座，已经熄灭', call: '没有声音，只有一明一灭的热', rule: '点灯会伤到住在暗面的人', civ: 'warm', tech: ['fold'] }
  },
  CIVS: {
    tide: { n: '潮民', set: 'tide', how: '搬动海水，改变重力', st: 'grav', words: { 活的: '一个峰，慢慢变高再变低', 重物: '一个不动的窄峰', 痛: '峰的边缘发抖', 一起: '两个峰合成一个', 等: '峰停在半高处', 不要: '峰变成谷' } },
    swarm: { n: '织群', set: 'swarm', how: '用整群的队形说话', st: 'tactical', words: { 进来: '散开，中间留空', 不行: '收成一团', 救我: '排成尖锥冲来', 少了: '队形缺一块', 跟着: '拉成一条线', 我们: '两群交错成一群' } },
    warm: { n: '背光者', set: 'warm', how: '在黑暗里一明一灭地发热', st: 'engine', words: { 在这里: '一次长热', 痛: '急促的三次', 停: '突然变冷', 靠近: '越来越热', 孩子: '一大一小两个热点', 记得: '重复对方刚才的热' } }
  },
  TECHS: {
    tide: { n: '潮汐译码', st: 'grav', make: '在别处也能用重力台说话', cost: '当次不能再用重力剖面' },
    heat: { n: '热源扫描', st: 'signal', make: '看出谁还活着', cost: '对方立刻知道您的位置' },
    echo: { n: '回声定位', st: 'signal', make: '听到另一种真相下的结果', cost: '花 1 天' },
    chart: { n: '断航前的航图', st: 'nav', make: '多出没有灯的旧航线', cost: '途中出事，伤势加重三成' },
    flow: { n: '顺潮', st: 'nav', make: '一段航程不花天数', cost: '启程后不能改道，少 1 份分析时间' },
    fold: { n: '折叠灯', st: 'nav', make: '临时点一座灯，开出近路', cost: '留下 200 架无人机守灯' },
    dark: { n: '熄灯航行', st: 'engine', open: 1, make: '一段航程不会遇袭', cost: '到站少 1 份分析时间，守卫会不安', how: '熄灯靠近朔，并得到原谅', say: ['老葛', '把灯关了走路，那是躲债的人干的事。我装，但我不喜欢。'] },
    mend: { n: '织补', st: 'tactical', make: '无人机每天恢复 60 架', cost: '偶尔有一支编队自作主张' },
    sleep: { n: '沉眠轮值', st: 'xo', make: '冷冻舱多撑 2 天', cost: '两个班组沉睡到航程结束' },
    form: { n: '阵形语', st: 'tactical', make: '在别处也能用阵形说话', cost: '交战变阵时可能说错话' },
    name: { n: '借名', st: 'signal', open: 1, make: '用另一艘船的名字通过一次盘问', cost: '被识破时，对方会更警惕', how: '承认舰队当年没有来', say: ['凯德', '上一次有人用假名靠近我们，我开了火。您最好想清楚。'] },
    vigil: { n: '守夜人', st: 'xo', make: '知道对方是否在害怕', cost: '熄灯时它会停止工作' }
  }
};
window.Visits = {};
