/** @file 串门与赠礼、滑雪操作面板和排位结果。 */

import { course } from '../shared/ski.js'
import { nickname } from '../world/visitors.js'
import { treatArt } from '../room/treats.js'
import './activities.css'
const $ = (id) => document.getElementById(id)
const names = ['姜饼', '拐杖糖', '热可可']
const courses = ['雪峰回旋', '晚霞飞跃', '松岭追月']
const giftIcon = (t) => '<span class="sweet">' + treatArt(t) + '</span>'
const set = (id, s) => {
  if ($(id).textContent !== s) $(id).textContent = s
}

/**
 * 组装街头交互和滑雪界面，供主页面与实时连接共同调用。
 * @param {Object} options 小镇页面提供的依赖。
 * @param {Function} options.engine 获取当前三维场景的控制器。
 * @param {Function} options.api 请求背包和成绩接口。
 * @param {Function} options.town 获取当前镇编号。
 * @param {Function} options.selectTown 切换小镇。
 * @param {Function} options.onlineGift 向指定在线玩家送礼。
 * @param {Function} options.popup 显示活动对话框。
 * @param {Function} options.primary 生成主要操作按钮。
 * @param {Function} options.minor 生成次要操作按钮。
 * @param {Function} options.tile 生成带说明的活动入口。
 * @param {Function} options.notify 显示短提示。
 * @param {Function} options.home 获取用户的小屋状态。
 * @returns {Object} 活动分发、礼物接收、在线人数和比赛状态回调。
 */
export function activities({
  engine,
  api,
  town,
  selectTown,
  onlineGift,
  popup,
  primary,
  minor,
  tile,
  notify,
  home,
}) {
  let connected = false,
    visitors = 0,
    waiting,
    feedbackUntil = 0,
    recipient = '',
    incoming = [],
    last
  const panel = $('panel')
  function online(yes, n) {
    connected = yes
    visitors = n
    set('company', yes ? '同镇 ' + (n + 1) + ' 人' : '正在重连')
    $('company').classList.toggle('live', yes)
  }
  function onNearby(id) {
    const button = $('present')
    button.hidden = !id
    if (id) {
      button.dataset.go = 'gift:' + id
      button.textContent = '送礼给 ' + nickname(id)
    }
  }
  function company() {
    const people = engine().friends()
    const list = people
      .map(({ id, distance, action }) => {
        const close = distance <= 5 && action !== 'ski'
        return tile(
          nickname(id),
          action === 'ski' ? '滑雪中 · 观赛' : Math.ceil(distance) + ' 米 · ' + (close ? '送礼' : '去找他'),
          (close ? 'gift:' : 'meet:') + id
        )
      })
      .join('')
    popup(
      '同镇的旅人',
      !connected
        ? '<p>正在连接小镇，稍后再来看吧。你仍可以四处走走。</p>'
        : (visitors
            ? '<p>走到对方 5 米内，就能送出一份节日礼物。</p>'
            : '<p>街上暂时只有你。朋友打开同一地址、进入这座小镇后，就能在这里找彼此。</p>') +
            list +
            primary('看看我的礼袋', 'bag') +
            minor('刷新旅人列表', 'company')
    )
  }
  async function bag(id) {
    recipient = id
    const { treats } = await api('/api/treats')
    const title = id ? '送给 ' + nickname(id) : '我的礼袋'
    const item = (t) =>
      '<button class="confection" ' +
      (id ? 'data-go="send:' + t.gift + ':' + (t.id || '') + '"' : 'disabled') +
      '>' +
      giftIcon(t) +
      names[t.gift] +
      '</button>'
    const text = treats.length
      ? '手作点心 ' + treats.length + ' / 12 份。' + (id ? '点选一份送给对方。' : '靠近旅人即可送礼。')
      : '礼袋里还没有手作点心。在自己的小屋点灯后，打开烘焙台就能制作。'
    popup(
      title,
      '<p>' +
        text +
        '</p><div class="bag">' +
        treats.map(item).join('') +
        '</div>' +
        (id ? '<p>也可以送一杯免费的热可可。</p><div class="bag">' + item({ gift: 2 }) + '</div>' : '') +
        minor(home() ? '回小屋做点心' : '入住并布置小屋', 'home')
    )
  }
  async function give(kind, item) {
    await onlineGift(recipient, kind, item ? Number(item) : undefined)
    panel.close()
    notify('已把' + names[kind] + '送给 ' + nickname(recipient))
  }
  function receive(data) {
    incoming.push(data)
    incoming = incoming.slice(-12)
    nextParcel()
  }
  // 玩家正在编辑或滑雪时延后展示礼物，避免弹窗盖住操作区。
  function nextParcel() {
    if (
      waiting ||
      !incoming.length ||
      panel.open ||
      !$('room').hidden ||
      !$('race').hidden ||
      !$('winter').hidden
    )
      return
    const { from, gift, treat } = incoming.shift()
    $('parcel').innerHTML =
      giftIcon(treat || { gift }) +
      '<div><small>' +
      nickname(from) +
      ' 送来</small><b>' +
      names[gift] +
      '</b></div><button data-go="reply:' +
      from +
      '">回礼</button><button aria-label="收下" data-go="accept">×</button>'
    $('parcel').hidden = false
    waiting = setTimeout(accept, 12500)
  }
  function accept() {
    clearTimeout(waiting)
    waiting = 0
    $('parcel').hidden = true
    nextParcel()
  }
  panel.addEventListener('close', () => setTimeout(nextParcel, 60))
  function onRace(s) {
    if (!s) {
      $('world').classList.remove('racing')
      $('race').hidden = true
      last = null
      feedbackUntil = 0
      set('feedback', '')
      return
    }
    if (!last) {
      $('world').classList.add('racing')
      $('race').hidden = false
      const c = course(town())
      $('milestones').innerHTML = [
        ...c.ramps.map((r) => [r.z, r.gap ? 'drop' : 'jump']),
        ...c.bridges.map((b) => [b.begin, 'bridge']),
      ]
        .map(([z, k]) => '<i class="' + k + '" style="left:' + ((z - c.start) * 100) / c.length + '%"></i>')
        .join('')
    }
    set('score', s.score + ' 分')
    set('gates', '旗门 ' + s.gates + '/' + s.total + '　特技 ' + s.trick)
    set('clock', s.elapsed.toFixed(1) + ' s')
    set('stage', s.region + ' · 余 ' + Math.ceil(s.length - s.distance) + ' m')
    set('speed', s.elapsed ? String(Math.round(s.speed * 3.6)) : '0')
    set('rideDirection', s.backward ? '正滑 X' : '倒滑 X')
    set(
      'tries',
      (s.backward ? '倒滑 · ' : '') + (s.practice ? '练习 · 不限失误' : '容错 ' + (3 - s.crashes) + '/3')
    )
    set('chain', s.combo > 1 ? s.combo + ' 连击　×' + (1 + (s.combo - 1) * 0.125).toFixed(2) : '')
    $('skiProgress').style.transform = 'scaleX(' + s.distance / s.length + ')'
    $('power').style.transform = 'scaleX(' + s.charge + ')'
    $('power').parentElement.hidden = s.airborne || !s.charge || s.queued
    set('countdown', s.remaining > 0 ? String(Math.ceil(s.remaining)) : s.elapsed < 0.48 ? '出发' : '')
    if (last && s.alertId !== last.alertId) {
      feedbackUntil = s.elapsed + (s.points > 230 ? 1.54 : 1.14)
      set('feedback', s.latest + (s.points ? '  +' + s.points : ''))
      $('feedback').classList.toggle('bad', !!s.tumble || s.latest.includes('漏门'))
    } else if (s.elapsed > feedbackUntil) set('feedback', '')
    const ramp = s.nextRamp
    const dz = ramp ? ramp.z - s.z : Infinity
    const lead = dz / Math.max(6, s.vz)
    const gap = ramp?.gap > 0,
      arrow = ramp?.u > 0 ? '左' : '右'
    let tip = '',
      alert = false
    if (s.remaining > 0) tip = '空格起跳　·　J 转体　K 空翻　X 倒滑'
    else if (s.tumble) tip = '重新站稳后，先对准雪道中心'
    else if (s.airborne) {
      const angles = [
        Math.abs(s.spinDeg) > 8 ? '转体 ' + Math.abs(s.spinDeg) + '°' : '',
        Math.abs(s.flipDeg) > 8 ? (s.flipDeg > 0 ? '后翻 ' : '前翻 ') + Math.abs(s.flipDeg) + '°' : '',
        s.grab > 0.28 ? '抓板' : '',
      ].filter(Boolean)
      alert = !s.aligned || (s.grab > 0.65 && s.left < 0.4)
      const action = angles.join(' · ') || (s.left > 0.55 ? '点 J 转体 / K 空翻 / X 转身' : '准备着陆')
      tip =
        (s.overRock ? '跃过岩石 · ' : '') +
        action +
        '　' +
        (s.grab > 0.3 && s.left < 0.44
          ? '松开抓板'
          : s.left < 0.52
            ? '收板落地'
            : s.aligned && angles.length
              ? '已对正'
              : s.left.toFixed(1) + ' 秒')
    } else if (s.queued) tip = '已蓄力 · 到台边自动弹起'
    else if (s.danger && s.danger.z - s.z < 19) {
      const left = (s.danger.z - s.z) / Math.max(s.vz, 3)
      alert = true
      tip =
        s.speed < 10
          ? '前方岩石 · 速度低，向旁边避开'
          : left > 0.8
            ? '前方岩石 · 按住蓄力'
            : left > 0.38
              ? '现在松开起跳！'
              : '小心岩石'
    } else if (s.bridge) tip = '窄桥 · 贴近中线，入弯前减速'
    else if (dz < 32) {
      const at = ramp.x - (s.x + s.vx * Math.min(lead, 0.5))
      const aim = Math.abs(at) < ramp.half - 0.5 ? '' : at > 0 ? ' ↖' : ' ↗'
      if (lead < 0.25 && s.charge > 0.1) tip = '现在松开起跳'
      else if (lead < 1 && Math.abs(at) < ramp.half + 1)
        tip = s.charge > 0.22 ? '蓄力中 · 到跳台边缘松开' : '按住蓄力，靠近边缘松开'
      else if (gap) {
        tip = arrow + '侧断崖 · 蓄力飞跃，或从另侧绕行'
        alert = true
      } else tip = '跳台' + aim + '　' + Math.ceil(dz) + ' m　·　按住蓄力'
    } else if (s.ice) {
      tip = '蓝冰区 · 提前转弯'
      alert = true
    } else if (s.next) {
      const a = s.next.x - s.x
      tip =
        (Math.abs(a) < 1 ? '正前方' : a > 0 ? '↖ 左前方' : '右前方 ↗') +
        '　' +
        (s.passed + 1) +
        ' 号门　' +
        Math.ceil(s.next.z - s.z) +
        ' m'
    } else tip = '冲向终点'
    set('tip', tip)
    $('tip').classList.toggle('danger', alert)
    $('trick').classList.toggle('air', s.airborne)
    set('trickName', s.airborne ? '抓板' : s.charge ? '松开跳' : '起跳')
    set('trickTip', s.airborne ? '落地前松开' : '长按蓄力')
    last = s
  }
  function rankings(board) {
    const { me, scores } = board
    return (
      '<div class="ranklist"><h3>本镇积分榜</h3>' +
      (me ? '<p>我的最佳　' + me.name + ' · 第 ' + me.rank + ' 名 · ' + me.score + ' 分</p>' : '') +
      (scores.length
        ? '<ol>' +
          scores
            .map(
              (r) =>
                '<li' +
                (r.name === me?.name ? ' class="self"' : '') +
                '><b>' +
                r.name +
                '</b><small>' +
                r.trick +
                ' 次特技 · ' +
                (r.ms / 1000).toFixed(1) +
                ' 秒</small><strong>' +
                r.score +
                '</strong></li>'
            )
            .join('') +
          '</ol>'
        : '<p>这条雪道还没有成绩，等你来开赛。</p>') +
      '</div>'
    )
  }
  const scoreSlot = '<section id="scoreSlot"><p>正在同步成绩…</p></section>'
  // 只有达标的排位赛才传控制序列，由服务器重放计分。浏览榜单只传镇编号。
  async function board(inputs) {
    const target = $('scoreSlot')
    try {
      const data = await (inputs
        ? api('/api/scores', 'POST', { town: town(), inputs })
        : api('/api/scores?town=' + town()))
      if (target === $('scoreSlot'))
        target.innerHTML = (data.best ? '<p>刷新了你的本镇最佳成绩！</p>' : '') + rankings(data)
    } catch (e) {
      if (target !== $('scoreSlot')) return
      target.textContent = (inputs ? '此次成绩未上传。' : '暂时看不到积分榜。') + e.message
    }
  }
  function ski() {
    const c = course(town())
    const cards = courses
      .map(
        (label, i) =>
          '<button class="slope' +
          (i === town() ? ' chosen' : '') +
          '" data-go="slope:' +
          i +
          '"><b>' +
          label +
          '</b><small>' +
          course(i).length +
          ' m · ' +
          ['进阶', '险峰', '极限'][i] +
          '</small></button>'
      )
      .join('')
    popup(
      '高山特技滑雪',
      '<div class="slopeTabs">' +
        cards +
        '</div>' +
        '<p class="courseInfo">' +
        c.flags.length +
        ' 道旗门　·　' +
        c.ramps.length +
        ' 座跳台　·　' +
        c.bridges.length +
        ' 座高桥</p>' +
        '<div class="raceHelp"><p><b>雪地</b> 左右转向，上加速，下刹车。轻点空格或「起跳」就能平地跳。按住蓄力后松开跳得更高，速度够快可以飞越岩石。</p>' +
        '<p><b>特技</b> 点 J 转体、K 空翻、X 转身倒滑，再按 X 切回正滑。地面也可直接按。空中轻推方向做动作，空格抓板，落地前松开。</p>' +
        '<p><b>排位</b> 过 ' +
        c.quota +
        ' 道门并落稳 1 次特技才能上榜。失误 3 次出局。橙色断崖可从旁边绕行。</p></div>' +
        '<div class="snowStart">' +
        primary('开始排位赛', 'race') +
        primary('练习 · 不限失误', 'practice') +
        '</div>' +
        '<small class="howTo">方向键 / WASD 或左手摇杆　·　R 重新出发</small>' +
        scoreSlot
    )
    board()
  }
  function onFinish(run, inputs) {
    const title = run.practice
      ? '练习结束'
      : run.failed
        ? '本轮止步 ' + Math.round(run.distance) + ' 米'
        : run.qualified
          ? '成功完赛'
          : '抵达终点'
    const reason = run.failed
      ? '最后一次失误　' + run.latest
      : run.practice
        ? '练习成绩不计入排行榜'
        : run.qualified
          ? ''
          : '尚未达到排位要求，还需' +
            [
              run.gates < run.quota ? '过 ' + (run.quota - run.gates) + ' 道门' : '',
              !run.trick ? '落稳一次特技' : '',
            ]
              .filter(Boolean)
              .join('、')
    popup(
      title,
      '<div class="result"><b>' +
        run.score +
        ' 分</b><p>' +
        run.trick +
        ' 次特技　·　' +
        run.gates +
        ' 道门　·　越石 ' +
        run.cleared +
        ' 次　·　最高 ' +
        run.streak +
        ' 连击</p><small>特技 ' +
        run.trickScore +
        '　过门 ' +
        run.gateScore +
        '　速度 ' +
        run.bonus +
        '</small></div>' +
        (reason ? '<p>' + reason + '</p>' : '') +
        '<div class="snowStart">' +
        primary(run.practice ? '再练一趟' : '再滑一趟', run.practice ? 'practice' : 'race') +
        primary(run.practice ? '挑战排位' : '换赛道 / 练习', run.practice ? 'race' : 'ski') +
        '</div>' +
        minor('回雪场入口', 'close') +
        (run.qualified ? scoreSlot : '')
    )
    if (run.qualified) board(inputs)
  }
  async function action(cmd, arg, extra) {
    switch (cmd) {
      case 'company':
        company()
        break
      case 'meet':
        panel.close()
        engine().meet(arg)
        break
      case 'gift':
        await bag(arg)
        break
      case 'bag':
        await bag('')
        break
      case 'send':
        await give(Number(arg), extra)
        break
      case 'accept':
        accept()
        break
      case 'reply':
        accept()
        await bag(arg)
        break
      case 'route':
        panel.close()
        engine().somewhere(Number(arg))
        break
      case 'ski':
        ski()
        break
      case 'slope':
        selectTown(Number(arg))
        ski()
        break
      case 'practice':
      case 'race':
        panel.close()
        engine().startRace(cmd === 'practice')
        break
      case 'restart':
        engine().startRace(last?.practice)
        break
      case 'quit':
        engine().endRace()
        nextParcel()
        break
    }
  }
  return { action, receive, onRace, onFinish, online, onNearby, nextParcel }
}
