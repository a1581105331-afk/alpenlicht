/** @file 串门与赠礼、滑雪操作面板和排位结果。 */

import { t as tr } from '../i18n.js'

import { skiLabel } from './ski-labels.js'
import { course } from '../shared/ski.js'
import { nickname, racerName } from '../world/visitors.js'
import { treatArt } from '../room/treats.js'
import './activities.css'
const $ = (id) => document.getElementById(id)
const names = [
  tr('姜饼', 'Gingerbread', 'Lebkuchen', 'Pain d’épices', 'Pan di zenzero'),
  tr('拐杖糖', 'Candy cane', 'Zuckerstange', 'Sucre d’orge', 'Bastoncino'),
  tr('热可可', 'Hot cocoa', 'Heißer Kakao', 'Chocolat chaud', 'Cioccolata calda'),
]
const courses = [
  tr('雪峰回旋', 'Peak Slalom', 'Gipfelslalom', 'Slalom des pics', 'Slalom in vetta'),
  tr('晚霞飞跃', 'Sunset Leap', 'Abendsprung', 'Saut du soir', 'Salto al tramonto'),
  tr('松岭追月', 'Moon Chase', 'Mondjagd', 'Pleine lune', 'Luna piena'),
]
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
    set(
      'company',
      yes
        ? tr('同镇 {0} 人', 'In town · {0}', 'Im Ort · {0}', 'Au village · {0}', 'In paese · {0}', n + 1)
        : tr('正在重连', 'Reconnecting', 'Verbinde…', 'Reconnexion', 'Riconnessione')
    )
    $('company').classList.toggle('live', yes)
  }
  function onNearby(id) {
    const button = $('present')
    button.hidden = !id
    if (id) {
      button.dataset.go = 'gift:' + id
      button.textContent = tr('送礼给 ', 'Gift to ', 'Geschenk für ', 'Offrir à ', 'Regala a ') + nickname(id)
    }
  }
  function company() {
    const people = engine().friends()
    const list = people
      .map(({ id, distance, action }) => {
        const close = distance <= 5 && action !== 'ski'
        return tile(
          nickname(id),
          action === 'ski'
            ? tr(
                '滑雪中 · 观赛',
                'Skiing · Watch',
                'Auf der Piste · Zusehen',
                'Sur les pistes · Voir',
                'In pista · Guarda'
              )
            : Math.ceil(distance) +
                tr(' 米 · ', ' m · ', ' m · ', ' m · ', ' m · ') +
                (close
                  ? tr('送礼', 'Gift', 'Schenken', 'Offrir', 'Regala')
                  : tr('去找他', 'Meet', 'Treffen', 'Rejoindre', 'Incontra')),
          (close ? 'gift:' : 'meet:') + id
        )
      })
      .join('')
    popup(
      tr('同镇的旅人', 'People in town', 'Gäste im Ort', 'Visiteurs du village', 'Viaggiatori in paese'),
      !connected
        ? '<p>' +
            tr(
              '正在连接小镇，稍后再来看吧。你仍可以四处走走。',
              'Connecting… Keep exploring and check back soon.',
              'Verbindung läuft… Schau dich um und komm gleich wieder.',
              'Connexion en cours… Continue ta balade et reviens bientôt.',
              'Connessione in corso… Continua a esplorare e riprova tra poco.'
            ) +
            '</p>'
        : (visitors
            ? '<p>' +
              tr(
                '走到对方 5 米内，就能送出一份节日礼物。',
                'Come within 5 m of someone to give them a holiday gift.',
                'Aus bis zu 5 m Entfernung kannst du ein Geschenk überreichen.',
                'Approche-toi à 5 m ou moins pour offrir un cadeau de Noël.',
                'Avvicinati entro 5 m per fare un regalo di Natale.'
              ) +
              '</p>'
            : '<p>' +
              tr(
                '街上暂时只有你。朋友打开同一地址、进入这座小镇后，就能在这里找彼此。',
                'You’re the only one outside. Ask friends to open this link and join this town to find each other here.',
                'Die Straße ist leer. Wenn Freunde denselben Link öffnen und diesen Ort wählen, könnt ihr euch hier finden.',
                'La rue est déserte. Invite tes amis à ouvrir ce lien et à choisir ce village pour vous retrouver ici.',
                'La strada è deserta. Invita gli amici ad aprire questo link e scegliere lo stesso paese per ritrovarvi qui.'
              ) +
              '</p>') +
            list +
            primary(
              tr('看看我的礼袋', 'View gifts', 'Geschenke ansehen', 'Mes cadeaux', 'I miei regali'),
              'bag'
            ) +
            minor(
              tr('刷新旅人列表', 'Refresh list', 'Liste aktualisieren', 'Actualiser', 'Aggiorna elenco'),
              'company'
            )
    )
  }
  async function bag(id) {
    recipient = id
    const { treats } = await api('/api/treats')
    const title = id
      ? tr('送给 ', 'For ', 'Für ', 'Pour ', 'Per ') + nickname(id)
      : tr('我的礼袋', 'Gift bag', 'Geschenkbeutel', 'Mes cadeaux', 'I miei regali')
    const item = (t) =>
      '<button class="confection" ' +
      (id ? 'data-go="send:' + t.gift + ':' + (t.id || '') + '"' : 'disabled') +
      '>' +
      giftIcon(t) +
      names[t.gift] +
      '</button>'
    const text = treats.length
      ? tr(
          '手作点心 {0} / 12 份。',
          'Treats · {0}/12. ',
          'Gebäck · {0}/12. ',
          'Douceurs · {0}/12. ',
          'Dolci · {0}/12. ',
          treats.length
        ) +
        (id
          ? tr(
              '点选一份送给对方。',
              'Pick one to send.',
              'Wähle ein Geschenk.',
              'Choisis un cadeau à envoyer.',
              'Scegli un dolce da inviare.'
            )
          : tr(
              '靠近旅人即可送礼。',
              'Get close to a traveler to give a gift.',
              'Geh zu einem Gast, um etwas zu schenken.',
              'Approche-toi d’un visiteur pour offrir un cadeau.',
              'Avvicinati a un viaggiatore per fargli un regalo.'
            ))
      : tr(
          '礼袋里还没有手作点心。在自己的小屋点灯后，打开烘焙台就能制作。',
          'No homemade treats yet. Light up your chalet and open the bakery to make some.',
          'Noch nichts gebacken? Mach im Chalet das Licht an und öffne die Backstube.',
          'Pas encore de douceurs maison. Illumine ton chalet et ouvre l’atelier pour en préparer.',
          'Non hai ancora dolci fatti in casa. Accendi le luci nello chalet e apri il laboratorio per prepararli.'
        )
    popup(
      title,
      '<p>' +
        text +
        '</p><div class="bag">' +
        treats.map(item).join('') +
        '</div>' +
        (id
          ? '<p>' +
            tr(
              '也可以送一杯免费的热可可。',
              'You can also give a free cup of cocoa.',
              'Du kannst auch kostenlos Kakao verschenken.',
              'Tu peux aussi offrir un chocolat chaud gratuit.',
              'Puoi anche offrire una cioccolata calda gratis.'
            ) +
            '</p><div class="bag">' +
            item({ gift: 2 }) +
            '</div>'
          : '') +
        minor(
          home()
            ? tr(
                '回小屋做点心',
                'Bake at home',
                'Zu Hause backen',
                'Pâtisser chez moi',
                'Prepara dolci a casa'
              )
            : tr(
                '入住并布置小屋',
                'Move in and decorate',
                'Einziehen und einrichten',
                'S’installer et décorer',
                'Entra e decora'
              ),
          'home'
        )
    )
  }
  async function give(kind, item) {
    await onlineGift(recipient, kind, item ? Number(item) : undefined)
    panel.close()
    notify(
      tr(
        '已把{0}送给 {1}',
        'Sent {0} to {1}',
        '{0} an {1} verschenkt',
        '{0} offert à {1}',
        '{0} per {1}',
        names[kind],
        nickname(recipient)
      )
    )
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
      tr('{0} 送来', 'From {0}', 'Von {0}', 'De {0}', 'Da {0}', nickname(from)) +
      '</small><b>' +
      names[gift] +
      '</b></div><button data-go="reply:' +
      from +
      '">' +
      tr('回礼', 'Gift back', 'Erwidern', 'Offrir aussi', 'Ricambia') +
      '</button><button aria-label="' +
      tr('收下', 'Accept', 'Annehmen', 'Accepter', 'Accetta') +
      '" data-go="accept">×</button>'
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
    set('score', tr('{0} 分', '{0} pts', '{0} P.', '{0} pts', '{0} pt', s.score))
    set(
      'gates',
      tr(
        '旗门 {0}/{1}　特技 {2}',
        'Gates {0}/{1} · Tricks {2}',
        'Tore {0}/{1} · Tricks {2}',
        'Portes {0}/{1} · Figures {2}',
        'Porte {0}/{1} · Trick {2}',
        s.gates,
        s.total,
        s.trick
      )
    )
    set('clock', s.elapsed.toFixed(1) + ' s')
    set(
      'stage',
      tr(
        '{0} · 余 {1} m',
        '{0} · {1} m left',
        '{0} · noch {1} m',
        '{0} · reste {1} m',
        '{0} · restano {1} m',
        skiLabel(s.region),
        Math.ceil(s.length - s.distance)
      )
    )
    set('speed', s.elapsed ? String(Math.round(s.speed * 3.6)) : '0')
    set(
      'rideDirection',
      s.backward
        ? tr('正滑 X', 'Forward X', 'Vorwärts X', 'Avant X', 'Avanti X')
        : tr('倒滑 X', 'Switch X', 'Rückwärts X', 'Arrière X', 'Indietro X')
    )
    set(
      'tries',
      (s.backward ? tr('倒滑 · ', 'Switch · ', 'Rückwärts · ', 'Arrière · ', 'Indietro · ') : '') +
        (s.practice
          ? tr(
              '练习 · 不限失误',
              'Practice · No limit',
              'Üben · Ohne Limit',
              'Essai · Sans limite',
              'Prova · Illimitata'
            )
          : tr('容错 ', 'Lives ', 'Leben ', 'Vies ', 'Vite ') + (3 - s.crashes) + '/3')
    )
    set(
      'chain',
      s.combo > 1
        ? s.combo +
            tr(' 连击　×', ' combo ×', ' Serie ×', ' en série ×', ' in serie ×') +
            (1 + (s.combo - 1) * 0.125).toFixed(2)
        : ''
    )
    $('skiProgress').style.transform = 'scaleX(' + s.distance / s.length + ')'
    $('power').style.transform = 'scaleX(' + s.charge + ')'
    $('power').parentElement.hidden = s.airborne || !s.charge || s.queued
    set(
      'countdown',
      s.remaining > 0
        ? String(Math.ceil(s.remaining))
        : s.elapsed < 0.48
          ? tr('出发', 'Go!', 'Los!', 'Go !', 'Via!')
          : ''
    )
    if (last && s.alertId !== last.alertId) {
      feedbackUntil = s.elapsed + (s.points > 230 ? 1.54 : 1.14)
      set('feedback', skiLabel(s.latest) + (s.points ? '  +' + s.points : ''))
      $('feedback').classList.toggle('bad', !!s.tumble || s.latest.includes('漏门'))
    } else if (s.elapsed > feedbackUntil) set('feedback', '')
    const ramp = s.nextRamp
    const dz = ramp ? ramp.z - s.z : Infinity
    const lead = dz / Math.max(6, s.vz)
    const gap = ramp?.gap > 0,
      arrow =
        ramp?.u > 0
          ? tr('左', 'Left', 'links', 'gauche', 'sinistra')
          : tr('右', 'Right', 'rechts', 'droite', 'destra')
    let tip = '',
      alert = false
    if (s.remaining > 0)
      tip = tr(
        '空格起跳　·　J 转体　K 空翻　X 倒滑',
        'Space jump · J spin · K flip · X switch',
        'Leertaste Sprung · J Drehung · K Salto · X Wechsel',
        'Espace saut · J rotation · K salto · X demi-tour',
        'Spazio salto · J giro · K flip · X inversione'
      )
    else if (s.tumble)
      tip = tr(
        '重新站稳后，先对准雪道中心',
        'Regain balance and aim for the center',
        'Aufrichten und zur Mitte lenken',
        'Reprends l’équilibre et vise le centre',
        'Ritrova l’equilibrio e punta al centro'
      )
    else if (s.airborne) {
      const angles = [
        Math.abs(s.spinDeg) > 8
          ? tr('转体 ', 'Spin ', 'Drehung ', 'Rotation ', 'Giro ') + Math.abs(s.spinDeg) + '°'
          : '',
        Math.abs(s.flipDeg) > 8
          ? (s.flipDeg > 0
              ? tr('后翻 ', 'Backflip ', 'Salto rückw. ', 'Salto arrière ', 'Flip indietro ')
              : tr('前翻 ', 'Front flip ', 'Salto vorw. ', 'Salto avant ', 'Flip avanti ')) +
            Math.abs(s.flipDeg) +
            '°'
          : '',
        s.grab > 0.28 ? tr('抓板', 'Grab', 'Grab', 'Grab', 'Grab') : '',
      ].filter(Boolean)
      alert = !s.aligned || (s.grab > 0.65 && s.left < 0.4)
      const action =
        angles.join(' · ') ||
        (s.left > 0.55
          ? tr(
              '点 J 转体 / K 空翻 / X 转身',
              'J spin / K flip / X turn',
              'J Drehung / K Salto / X Wechsel',
              'J rotation / K salto / X demi-tour',
              'J giro / K flip / X inversione'
            )
          : tr(
              '准备着陆',
              'Prepare to land',
              'Landung vorbereiten',
              'Prépare la réception',
              'Preparati ad atterrare'
            ))
      tip =
        (s.overRock
          ? tr('跃过岩石 · ', 'Rock jump · ', 'Felssprung · ', 'Rocher franchi · ', 'Roccia superata · ')
          : '') +
        action +
        '　' +
        (s.grab > 0.3 && s.left < 0.44
          ? tr('松开抓板', 'Release grab', 'Grab lösen', 'Lâche le ski', 'Lascia lo sci')
          : s.left < 0.52
            ? tr('收板落地', 'Line up to land', 'Ski ausrichten', 'Aligne les skis', 'Allinea gli sci')
            : s.aligned && angles.length
              ? tr('已对正', 'Aligned', 'Gerade', 'En ligne', 'In linea')
              : s.left.toFixed(1) + tr(' 秒', ' s', ' s', ' s', ' s'))
    } else if (s.queued)
      tip = tr(
        '已蓄力 · 到台边自动弹起',
        'Charged · Auto-jump at lip',
        'Bereit · Automatischer Absprung',
        'Chargé · Saut auto au bord',
        'Pronto · Salto automatico al bordo'
      )
    else if (s.danger && s.danger.z - s.z < 19) {
      const left = (s.danger.z - s.z) / Math.max(s.vz, 3)
      alert = true
      tip =
        s.speed < 10
          ? tr(
              '前方岩石 · 速度低，向旁边避开',
              'Rock · Too slow, go around',
              'Fels · Zu langsam, ausweichen',
              'Rocher · Trop lent, évite-le',
              'Roccia · Sei lento, aggirala'
            )
          : left > 0.8
            ? tr(
                '前方岩石 · 按住蓄力',
                'Rock · Hold to charge',
                'Fels · Halten zum Laden',
                'Rocher · Maintiens pour charger',
                'Roccia · Tieni per caricare'
              )
            : left > 0.38
              ? tr('现在松开起跳！', 'Release now!', 'Jetzt loslassen!', 'Relâche !', 'Rilascia ora!')
              : tr(
                  '小心岩石',
                  'Watch the rocks',
                  'Achtung, Fels',
                  'Attention au rocher',
                  'Attenzione alle rocce'
                )
    } else if (s.bridge)
      tip = tr(
        '窄桥 · 贴近中线，入弯前减速',
        'Narrow bridge · Center up, slow before bends',
        'Schmaler Steg · Mittig fahren, vor Kurven bremsen',
        'Pont étroit · Reste au centre, freine avant le virage',
        'Ponte stretto · Stai al centro e frena prima della curva'
      )
    else if (dz < 32) {
      const at = ramp.x - (s.x + s.vx * Math.min(lead, 0.5))
      const aim = Math.abs(at) < ramp.half - 0.5 ? '' : at > 0 ? ' ↖' : ' ↗'
      if (lead < 0.25 && s.charge > 0.1)
        tip = tr('现在松开起跳', 'Release now', 'Jetzt loslassen', 'Relâche maintenant', 'Rilascia ora')
      else if (lead < 1 && Math.abs(at) < ramp.half + 1)
        tip =
          s.charge > 0.22
            ? tr(
                '蓄力中 · 到跳台边缘松开',
                'Charging · Release at the lip',
                'Lädt · Am Rand loslassen',
                'En charge · Relâche au bord',
                'In carica · Rilascia al bordo'
              )
            : tr(
                '按住蓄力，靠近边缘松开',
                'Hold to charge, release near the lip',
                'Halten und kurz vor dem Rand loslassen',
                'Maintiens puis relâche près du bord',
                'Tieni premuto e rilascia vicino al bordo'
              )
      else if (gap) {
        tip = tr(
          '{0}侧断崖 · 蓄力飞跃，或从另侧绕行',
          '{0} drop · Charge or go around',
          'Abgrund {0} · Laden oder ausweichen',
          'Vide à {0} · Charge ou évite',
          'Vuoto a {0} · Carica o aggira',
          arrow
        )
        alert = true
      } else
        tip = tr(
          '跳台{0}　{1} m　·　按住蓄力',
          'Ramp{0} {1} m · Hold to charge',
          'Schanze{0} {1} m · Halten zum Laden',
          'Rampe{0} {1} m · Maintiens pour charger',
          'Rampa{0} {1} m · Tieni per caricare',
          aim,
          Math.ceil(dz)
        )
    } else if (s.ice) {
      tip = tr(
        '蓝冰区 · 提前转弯',
        'Blue ice · Turn early',
        'Blaues Eis · Früh einlenken',
        'Glace bleue · Anticipe le virage',
        'Ghiaccio blu · Anticipa la curva'
      )
      alert = true
    } else if (s.next) {
      const a = s.next.x - s.x
      tip = tr(
        '{0}　{1} 号门　{2} m',
        '{0} · Gate {1} · {2} m',
        '{0} · Tor {1} · {2} m',
        '{0} · Porte {1} · {2} m',
        '{0} · Porta {1} · {2} m',
        Math.abs(a) < 1
          ? tr('正前方', 'Ahead', 'Geradeaus', 'En face', 'Avanti')
          : a > 0
            ? tr('↖ 左前方', '↖ Left', '↖ Links', '↖ Gauche', '↖ Sinistra')
            : tr('右前方 ↗', 'Right ↗', 'Rechts ↗', 'Droite ↗', 'Destra ↗'),
        s.passed + 1,
        Math.ceil(s.next.z - s.z)
      )
    } else tip = tr('冲向终点', 'Sprint to the finish', 'Endspurt', 'Sprint final', 'Sprint finale')
    set('tip', tip)
    $('tip').classList.toggle('danger', alert)
    $('trick').classList.toggle('air', s.airborne)
    set(
      'trickName',
      s.airborne
        ? tr('抓板', 'Grab', 'Grab', 'Grab', 'Grab')
        : s.charge
          ? tr('松开跳', 'Release', 'Loslassen', 'Relâche', 'Rilascia')
          : tr('起跳', 'Jump', 'Sprung', 'Saut', 'Salto')
    )
    set(
      'trickTip',
      s.airborne
        ? tr('落地前松开', 'Let go early', 'Früh lösen', 'Lâche tôt', 'Lascia prima')
        : tr('长按蓄力', 'Hold', 'Halten', 'Maintiens', 'Tieni')
    )
    last = s
  }
  function rankings(board) {
    const { me, scores } = board
    return (
      '<div class="ranklist"><h3>' +
      tr('本镇积分榜', 'Town leaderboard', 'Ortsrangliste', 'Classement du village', 'Classifica del paese') +
      '</h3>' +
      (me
        ? '<p>' +
          tr(
            '我的最佳　{0} · 第 {1} 名 · {2} 分',
            'My best · {0} · #{1} · {2} pts',
            'Mein Rekord · {0} · Platz {1} · {2} P.',
            'Mon record · {0} · № {1} · {2} pts',
            'Record · {0} · n. {1} · {2} pt',
            racerName(me.name),
            me.rank,
            me.score
          ) +
          '</p>'
        : '') +
      (scores.length
        ? '<ol>' +
          scores
            .map(
              (r) =>
                '<li' +
                (r.name === me?.name ? ' class="self"' : '') +
                '><b>' +
                racerName(r.name) +
                '</b><small>' +
                tr(
                  '{0} 次特技 · {1} 秒',
                  'Tricks {0} · {1} s',
                  'Tricks {0} · {1} s',
                  'Figures {0} · {1} s',
                  'Trick {0} · {1} s',
                  r.trick,
                  (r.ms / 1000).toFixed(1)
                ) +
                '</small><strong>' +
                r.score +
                '</strong></li>'
            )
            .join('') +
          '</ol>'
        : '<p>' +
          tr(
            '这条雪道还没有成绩，等你来开赛。',
            'No scores yet. Set the first one!',
            'Noch kein Ergebnis. Leg vor!',
            'Aucun score. À toi d’ouvrir la piste !',
            'Nessun punteggio. Inaugura la pista!'
          ) +
          '</p>') +
      '</div>'
    )
  }
  const scoreSlot =
    '<section id="scoreSlot"><p>' +
    tr(
      '正在同步成绩…',
      'Syncing scores…',
      'Ergebnisse werden geladen…',
      'Synchronisation des scores…',
      'Sincronizzazione punteggi…'
    ) +
    '</p></section>'
  // 只有达标的排位赛才传控制序列，由服务器重放计分。浏览榜单只传镇编号。
  async function board(inputs) {
    const target = $('scoreSlot')
    try {
      const data = await (inputs
        ? api('/api/scores', 'POST', { town: town(), inputs })
        : api('/api/scores?town=' + town()))
      if (target === $('scoreSlot'))
        target.innerHTML =
          (data.best
            ? '<p>' +
              tr(
                '刷新了你的本镇最佳成绩！',
                'New personal best in this town!',
                'Neuer persönlicher Rekord in diesem Ort!',
                'Nouveau record personnel dans ce village !',
                'Nuovo record personale in questo paese!'
              ) +
              '</p>'
            : '') + rankings(data)
    } catch (e) {
      if (target !== $('scoreSlot')) return
      target.textContent =
        (inputs
          ? tr(
              '此次成绩未上传。',
              'Score not submitted. ',
              'Ergebnis nicht gesendet. ',
              'Score non envoyé. ',
              'Punteggio non inviato. '
            )
          : tr(
              '暂时看不到积分榜。',
              'Rankings unavailable. ',
              'Rangliste nicht verfügbar. ',
              'Classement indisponible. ',
              'Classifica non disponibile. '
            )) + e.message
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
          [
            tr('进阶', 'Advanced', 'Fortgeschritten', 'Avancé', 'Avanzato'),
            tr('险峰', 'Expert', 'Profi', 'Expert', 'Esperto'),
            tr('极限', 'Extreme', 'Extrem', 'Extrême', 'Estremo'),
          ][i] +
          '</small></button>'
      )
      .join('')
    popup(
      tr('高山特技滑雪', 'Freestyle Skiing', 'Ski Freestyle', 'Ski freestyle', 'Sci freestyle'),
      '<div class="slopeTabs">' +
        cards +
        '</div>' +
        '<p class="courseInfo">' +
        tr(
          '{0} 道旗门　·　{1} 座跳台　·　{2} 座高桥',
          '{0} gates · {1} ramps · {2} bridges',
          '{0} Tore · {1} Schanzen · {2} Brücken',
          '{0} portes · {1} tremplins · {2} ponts',
          '{0} porte · {1} rampe · {2} ponti',
          c.flags.length,
          c.ramps.length,
          c.bridges.length
        ) +
        '</p>' +
        tr(
          '<div class="raceHelp"><p><b>雪地</b> 左右转向，上加速，下刹车。轻点空格或「起跳」就能平地跳。按住蓄力后松开跳得更高，速度够快可以飞越岩石。</p>',
          '<div class="raceHelp"><p><b>On snow</b> Turn left or right, press up to speed up and down to brake. Tap Space or Jump even on flat snow. Hold and release for height. With speed you can clear rocks.</p>',
          '<div class="raceHelp"><p><b>Fahren</b> Links und rechts lenken, hoch beschleunigt, runter bremst. Leertaste oder Sprung geht auch im Flachen. Halten und loslassen für mehr Höhe. Mit genug Tempo schaffst du es über Felsen.</p>',
          '<div class="raceHelp"><p><b>Sur la neige</b> Gauche et droite pour tourner, haut pour accélérer, bas pour freiner. Espace ou Saut fonctionne même à plat. Maintiens puis relâche pour sauter plus haut. Avec de la vitesse, franchis les rochers.</p>',
          '<div class="raceHelp"><p><b>Sulla neve</b> Svolta a destra o sinistra, accelera con su e frena con giù. Tocca Spazio o Salto anche in piano. Tieni e rilascia per saltare più in alto. Con la giusta velocità superi le rocce.</p>'
        ) +
        tr(
          '<p><b>特技</b> 点 J 转体、K 空翻、X 转身倒滑，再按 X 切回正滑。地面也可直接按。空中轻推方向做动作，空格抓板，落地前松开。</p>',
          '<p><b>Tricks</b> J spins, K flips and X switches direction. Tap X again to face forward. These also work on snow. In the air, steer gently and hold Space to grab. Release before landing.</p>',
          '<p><b>Tricks</b> J dreht, K macht einen Salto. Mit X rückwärts fahren, noch mal X für vorwärts. Das geht auch am Boden. In der Luft leicht lenken, Leertaste für Grab, vor der Landung loslassen.</p>',
          '<p><b>Figures</b> J pour tourner, K pour un salto, X pour skier en arrière et à nouveau X pour revenir. Essaie aussi au sol. En l’air, dirige doucement et maintiens Espace pour le grab. Relâche avant de te poser.</p>',
          '<p><b>Trick</b> J per girare, K per il salto mortale, X per sciare all’indietro e ancora X per tornare avanti. Funzionano anche a terra. In aria sterza piano, premi Spazio per il grab e rilascialo prima di atterrare.</p>'
        ) +
        '<p><b>' +
        tr('排位', 'Ranked', 'Rangliste', 'Classement', 'Classifica') +
        '</b> ' +
        tr(
          '过 {0} 道门并落稳 1 次特技才能上榜。失误 3 次出局。橙色断崖可从旁边绕行。',
          'Clear {0} gates and land a trick to qualify. Three crashes end your run. You can ski around orange drops.',
          'Für die Rangliste musst du {0} Tore passieren und einen Trick landen. Nach drei Stürzen ist Schluss. Orange Abgründe kannst du umfahren.',
          'Passe {0} portes et réussis une figure pour te classer. Trois chutes et c’est fini. Tu peux éviter les ravins orange.',
          'Supera {0} porte e completa un trick per entrare in classifica. Dopo tre cadute sei fuori. Puoi aggirare i precipizi arancioni.',
          c.quota
        ) +
        '</p></div>' +
        '<div class="snowStart">' +
        primary(tr('开始排位赛', 'Ranked run', 'Wertungslauf', 'Course classée', 'Gara a punti'), 'race') +
        primary(
          tr(
            '练习 · 不限失误',
            'Practice · No limit',
            'Üben · Ohne Limit',
            'Essai · Sans limite',
            'Prova · Illimitata'
          ),
          'practice'
        ) +
        '</div>' +
        '<small class="howTo">' +
        tr(
          '方向键 / WASD 或左手摇杆　·　R 重新出发',
          'Arrows / WASD or left stick · R to restart',
          'Pfeile / WASD oder linker Stick · R Neustart',
          'Flèches / WASD ou joystick gauche · R pour recommencer',
          'Frecce / WASD o levetta sinistra · R per ricominciare'
        ) +
        '</small>' +
        scoreSlot
    )
    board()
  }
  function onFinish(run, inputs) {
    const title = run.practice
      ? tr('练习结束', 'Practice complete', 'Training beendet', 'Essai terminé', 'Prova finita')
      : run.failed
        ? tr(
            '本轮止步 {0} 米',
            'Run ended at {0} m',
            'Ende nach {0} m',
            'Arrêt à {0} m',
            'Fine a {0} m',
            Math.round(run.distance)
          )
        : run.qualified
          ? tr('成功完赛', 'Qualified!', 'Qualifiziert!', 'Qualification réussie !', 'Qualifica riuscita!')
          : tr('抵达终点', 'Finish reached', 'Im Ziel', 'Arrivée', 'Traguardo raggiunto')
    const reason = run.failed
      ? tr('最后一次失误　', 'Last crash · ', 'Letzter Sturz · ', 'Dernière chute · ', 'Ultima caduta · ') +
        skiLabel(run.latest)
      : run.practice
        ? tr(
            '练习成绩不计入排行榜',
            'Practice scores don’t count toward rankings.',
            'Trainingsläufe zählen nicht für die Rangliste.',
            'Les essais ne comptent pas pour le classement.',
            'Le prove non contano per la classifica.'
          )
        : run.qualified
          ? ''
          : tr(
              '尚未达到排位要求，还需',
              'Not yet qualified · ',
              'Für die Wertung fehlt noch · ',
              'Pour te classer, il te manque · ',
              'Per la classifica manca · '
            ) +
            [
              run.gates < run.quota
                ? tr(
                    '过 {0} 道门',
                    'gates remaining · {0}',
                    'fehlende Tore · {0}',
                    'portes restantes · {0}',
                    'porte mancanti · {0}',
                    run.quota - run.gates
                  )
                : '',
              !run.trick
                ? tr(
                    '落稳一次特技',
                    'land a trick',
                    'ein gelandeter Trick',
                    'une figure réussie',
                    'un trick riuscito'
                  )
                : '',
            ]
              .filter(Boolean)
              .join(tr('、', ' + ', ' + ', ' + ', ' + '))
    popup(
      title,
      '<div class="result"><b>' +
        tr('{0} 分', '{0} pts', '{0} P.', '{0} pts', '{0} pt', run.score) +
        '</b><p>' +
        tr(
          '{0} 次特技　·　{1} 道门　·　越石 {2} 次　·　最高 {3} 连击',
          'Tricks {0} · Gates {1} · Rocks cleared {2} · Best combo {3}',
          'Tricks {0} · Tore {1} · Felsen übersprungen {2} · Beste Serie {3}',
          'Figures {0} · Portes {1} · Rochers franchis {2} · Meilleure série {3}',
          'Trick {0} · Porte {1} · Rocce superate {2} · Serie migliore {3}',
          run.trick,
          run.gates,
          run.cleared,
          run.streak
        ) +
        '</p><small>' +
        tr(
          '特技 {0}　过门 {1}　速度 {2}',
          'Tricks {0} · Gates {1} · Speed {2}',
          'Tricks {0} · Tore {1} · Tempo {2}',
          'Figures {0} · Portes {1} · Vitesse {2}',
          'Trick {0} · Porte {1} · Velocità {2}',
          run.trickScore,
          run.gateScore,
          run.bonus
        ) +
        '</small></div>' +
        (reason ? '<p>' + reason + '</p>' : '') +
        '<div class="snowStart">' +
        primary(
          run.practice
            ? tr('再练一趟', 'Practice again', 'Weiter üben', 'Autre essai', 'Altra prova')
            : tr('再滑一趟', 'Race again', 'Noch ein Lauf', 'Autre course', 'Altra gara'),
          run.practice ? 'practice' : 'race'
        ) +
        primary(
          run.practice
            ? tr('挑战排位', 'Ranked run', 'Wertungslauf', 'Course classée', 'Gara a punti')
            : tr('换赛道 / 练习', 'Course / Practice', 'Piste / Üben', 'Piste / Essai', 'Pista / Prova'),
          run.practice ? 'race' : 'ski'
        ) +
        '</div>' +
        minor(
          tr('回雪场入口', 'Back to the slopes', 'Zurück zur Piste', 'Retour aux pistes', 'Torna alle piste'),
          'close'
        ) +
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
