/** @file 固定雪人向导的位置、造型和路线对话。 */

/**
 * 向导不占用真人连接。x、z 是站位，at 为玩家靠近向导时的停靠点，单位米。
 * @type {Object[]}
 */
export const guides = [
  { name: '小雪', role: '迎宾', x: -1.38, z: 17.35, at: [-0.18, 20], tone: 0xca2930, hat: 'wool' },
  { name: '铃铛', role: '钟楼', x: -2.3, z: 5, at: [0.65, 6.4], tone: 0x167258, hat: 'top' },
  { name: '糖霜', role: '烘焙师', x: -33.3, z: -9.4, at: [-30, -10], tone: 0xb7382f, hat: 'chef' },
  { name: '栗子', role: '站长', x: 3.9, z: 53.65, at: [1.35, 52], tone: 0x204470, hat: 'rail' },
  { name: '雪球', role: '滑雪教练', x: 2.4, z: -38, at: [0.1, -35], tone: 0xf36524, hat: 'ski' },
  { name: '松果', role: '花园', x: 35.5, z: 26, at: [32.4, 26], tone: 0x8e4d97, hat: 'wool' },
]

/**
 * 按向导身份、当前镇和点灯状态选择对话。
 * @param {number} i 向导在 guides 中的下标。
 * @param {number} t 小镇编号 0 至 2。
 * @param {Object|null} me 已入住的房间摘要，未入住时为空。
 * @param {string} activity 当前镇的活动名。
 * @param {Function} tile 根据标题、提示和动作指令生成按钮。
 * @returns {string} 可直接放入对话框的文案和按钮 HTML。
 */
export function dialogue(i, t, me, activity, tile) {
  const go = (id, text) => tile(text, '跟我走 →', 'guideTo:' + id)
  const settle = me ? tile('回我的小屋', '回家', 'home') : tile('随机入住', '布置并点灯', 'home')
  const ask = tile('找其他雪人', '六位向导', 'guides')
  const sweets = me?.lit ? tile('回小屋做点心', '打开烘焙台', 'bake') : settle
  const [line, buttons] = [
    [
      '欢迎来到' +
        ['雪峰镇', '霞谷镇', '松岭镇'][t] +
        '！' +
        (me
          ? '想去朋友家串门，还是找个地方玩雪？'
          : '点「随机入住」就有自己的房间了。摆好装饰，记得点亮窗灯。') +
        '认准戴围巾的雪人，我们都会带路。',
      settle + go(1, '带我去钟楼广场') + tile('摊开地图', '逛街和看雪景', 'map') + ask,
    ],
    [
      [
        '巧克力摊的可可刚煮好。喝一口暖暖手，再看看钟楼上的窗灯。',
        '桥下的溪水还在流，放一盏河灯，看看它能漂到哪儿。',
        '穿过广场就是冰场，沿着企鹅的脚印滑一圈吧。',
      ][t],
      tile(activity, '本镇活动', 'explore') +
        tile('点呲呲花', '同镇 3 人一起放烟花', 'fire') +
        go(2, '去找烘焙师') +
        ask,
    ],
    [
      '把小屋的灯点亮，就能在屋里的烘焙台做姜饼人和拐杖糖。选糖霜、画花纹，再印个字。走到旅人身边，点「送礼」就能把它送出去。',
      sweets + tile('翻翻礼袋', '查看手作', 'bag') + go(5, '去东巷花园碰面') + ask,
    ],
    [
      '一会儿红色列车就进站啦。要去别的镇子散步，选「换小镇」就行，钥匙和小屋都还在。',
      tile('换小镇', '看三镇明信片', 'towns') + go(4, '去北边雪场') + go(0, '带我回入口') + ask,
    ],
    [
      '轻点起跳就能在平地跳，按住蓄力再松开会跳得更高。速度够快，提前起跳还能越过岩石。试试转体、空翻或 180° 转身倒滑！电脑上用空格起跳，J 转体、K 空翻、X 转身。橙色跳台前是断崖，没把握就绕行。',
      tile('参加特技滑雪', '比赛和积分榜', 'ski') + tile('去山顶看台', '步行上山', 'route:4') + ask,
    ],
    [
      '这里是约朋友碰面的好地方。打开「同镇」能看见街上的旅人，点名字去找他们。相距五米以内就能送礼，第一次见面也可以请对方喝热可可。',
      tile('找同镇旅人', '看看谁在街上', 'company') + go(2, '去面包坊找糖霜') + go(3, '去车站看列车') + ask,
    ],
  ][i]
  return '<p class="snowTalk">' + line + '</p>' + buttons
}
