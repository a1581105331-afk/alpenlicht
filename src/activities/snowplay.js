/** @file 街头玩雪的输入、准星预览、堆雪进度和命中反馈。 */

import { t as tr } from '../i18n.js'

import * as T from 'three'
import { snowFriends } from './snow-friends.js'
import { flightLimit, flightHeight, intercept, clearLength } from '../shared/snow-flight.js'
import { nickname } from '../world/visitors.js'

const $ = (id) => document.getElementById(id)
const names = { KeyF: 'pack', KeyB: 'build' }
const size = (m) => (m.big ? 1.6 : 1) * [0, 0.612, 0.823, 1][m.hp]
const stageName = [
  '',
  tr('滚底座', 'Roll the base', 'Basis rollen', 'Rouler la base', 'Crea la base'),
  tr('堆身体', 'Add the body', 'Körper bauen', 'Ajouter le corps', 'Aggiungi il corpo'),
  tr('装头和帽子', 'Add head and hat', 'Kopf und Hut', 'Tête et chapeau', 'Testa e cappello'),
]
const angle = (y) => Math.atan2(Math.sin(y), Math.cos(y))
const seenHints = new Set()

/**
 * 各镇和输入方式共用同一份雪球教学记录。
 * @param {'aim'|'miss'} kind 瞄准操作或投空提醒。
 * @returns {boolean} 仅首次触发该提示时返回 true。
 */
function firstHint(kind) {
  if (seenHints.has(kind)) return false
  seenHints.add(kind)
  try {
    const key = 'alpen.snowHint.v1.' + kind
    if (localStorage.getItem(key) === '1') return false
    localStorage.setItem(key, '1')
  } catch {
    // 禁用站点存储或配额已满时，内存记录仍能跨换镇和重连生效。
  }
  return true
}

/**
 * 为当前镇创建玩雪控制器。客户端预览弹道，实际命中、库存和雪人状态以服务端为准。
 * @param {Object} options 本镇场景和通讯接口。
 * @param {Object} options.world 场景、地表高度函数和建筑碰撞盒。
 * @param {Object} options.nav 判断雪人摆放点是否可通行。
 * @param {Object} options.people 当前镇在线旅人的位置集合。
 * @param {Function} options.send 发送玩雪动作并返回服务端响应。
 * @param {Function} options.notify 显示提示。
 * @param {Function} options.pose 读取自己的位置、朝向和动作。
 * @param {boolean} options.reduce 是否减少动态效果。
 * @param {Function} options.faceSnow 建成后调整镜头朝向。
 * @param {Function} [options.halt] 开始搭建时停止自动行走。
 * @param {Function} [options.nowMs] 用于计算搭建进度的毫秒时钟。
 * @returns {Object} 动作处理、事件同步和帧更新接口。换镇前调用 end 取消未完成步骤。
 */
export function snowPlay({
  world,
  nav,
  people,
  send,
  notify,
  pose,
  reduce,
  faceSnow,
  halt,
  nowMs = () => performance.now(),
}) {
  const { scene, heightAt } = world,
    draw = snowFriends(scene, heightAt)
  const men = new Map(),
    flights = new Map(),
    slow = new Map(),
    powder = []
  const walls = (world.colliders || []).map(({ x, z, rx, rz, cs, sn }) => [x, z, rx, rz, cs, sn])
  const workHud = $('snowWork'),
    sight = $('snowSight'),
    mark = $('snowImpact'),
    foot = $('onFoot')
  const point = new T.Vector3(),
    pose3d = new T.Object3D()
  const clouds = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 0),
    new T.MeshBasicMaterial({ color: 0xf2fbff }),
    384
  )
  clouds.frustumCulled = false
  clouds.count = 0
  scene.add(clouds)
  const label = $('snowAim'),
    status = $('snowStatus'),
    frost = $('frost'),
    bar = $('snowPlay')
  let shapes = null,
    id,
    balls = 3,
    busy = false,
    ready = 0,
    work = null,
    until = 0,
    held = '',
    message = '',
    target = null,
    ended = false
  function feedback(text, ms = 1450) {
    message = text
    until = performance.now() + ms
  }
  function inventory(n) {
    balls = n
    $('snowStock').textContent = n + ' / 6'
    $('pitchSnow').classList.toggle('out', !n)
  }
  function cancel() {
    work = null
    workHud.hidden = true
    sight.hidden = true
  }
  function reset(who) {
    id = who
    men.clear()
    shapes = null
    flights.clear()
    powder.length = 0
    slow.clear()
    cancel()
    ready = until = 0
    busy = false
    target = null
    held = ''
    inventory(3)
    label.hidden = status.hidden = frost.hidden = true
  }
  function scatter(x, z, y, amount = 12) {
    if (reduce) return
    for (let i = 0; i < amount; i++) {
      const a = Math.random() * Math.PI * 2,
        v = 0.55 + Math.random() * 2.75
      powder.push({
        x,
        y,
        z,
        vx: v * Math.sin(a),
        vy: Math.random() * 3.45,
        vz: v * Math.cos(a),
        start: performance.now(),
        r: 0.037 + Math.random() * 0.084,
      })
    }
    if (powder.length > 275) powder.splice(0, powder.length - 275)
  }
  function receive(e) {
    if (e.kind !== 'throw' && (e.kind !== 'hit' || e.man)) shapes = null
    if (e.kind === 'sync') {
      men.clear()
      for (const m of e.list) men.set(m.id, m)
    } else if (e.kind === 'melt') {
      men.delete(e.id)
      if (work?.man === e.id) cancel()
    } else if (e.kind === 'build') {
      const m = e.man
      men.set(m.id, m)
      scatter(m.x, m.z, heightAt(m.x, m.z) + [0, 0.4, 0.8, 1.23][m.stage || 3] * size(m), m.big ? 36 : 19)
      // 合作者已完成同一层时撤销本地倒计时，避免向服务端重复提交这一步。
      if (work?.man === m.id && e.from !== id && m.big && m.stage >= work.stage) cancel()
      if (e.from === id) {
        faceSnow(m)
        feedback(
          m.stage < 3
            ? (m.big ? tr('合作成功！ ', 'Teamwork! ', 'Teamarbeit! ', 'En équipe ! ', 'Insieme! ') : '') +
                tr(
                  '{0} / 3 · 再按 B 或点雪人{1}',
                  '{0} / 3 · Press B or tap · {1}',
                  '{0} / 3 · B oder antippen · {1}',
                  '{0} / 3 · B ou toucher · {1}',
                  '{0} / 3 · B o tocca · {1}',
                  m.stage,
                  stageName[m.stage + 1]
                )
            : m.big
              ? tr(
                  '合作完成 · 大雪人堆好啦！',
                  'You built a giant together!',
                  'Gemeinsam einen Riesen gebaut!',
                  'Vous avez créé un géant ensemble !',
                  'Un gigante fatto insieme!'
                )
              : tr(
                  '雪人堆好啦 · 打中 3 次会散开',
                  'Snowman ready · 3 hits break it',
                  'Fertig · 3 Treffer zerlegen ihn',
                  'Terminé · 3 coups le détruisent',
                  'Pupazzo pronto · 3 colpi lo disfano'
                ),
          2200
        )
      } else if (m.big && m.stage === 3 && Math.hypot(pose().x - m.x, pose().z - m.z) < 6) {
        feedback(
          tr(
            '合作完成 · 大雪人堆好啦！',
            'You built a giant together!',
            'Gemeinsam einen Riesen gebaut!',
            'Vous avez créé un géant ensemble !',
            'Un gigante fatto insieme!'
          ),
          2100
        )
      }
    } else if (e.kind === 'throw') {
      flights.set(e.id, { ...e, at: performance.now() })
    } else if (e.kind === 'hit') {
      flights.delete(e.id)
      const y = heightAt(e.x, e.z)
      scatter(e.x, e.z, y + (e.man || e.player ? 0.9 : 0.15), e.hp === 0 ? 41 : 14)
      if (e.player) {
        slow.set(e.player, performance.now() + e.slow)
        if (e.player === id)
          feedback(
            tr(
              '被 {0} 击中',
              'Hit by {0}',
              '{0} hat dich getroffen',
              '{0} t’a touché',
              '{0} ti ha colpito',
              nickname(e.from)
            ),
            1300
          )
        if (e.from === id)
          feedback(
            tr(
              '击中 {0} · 减速！',
              'Hit {0} · Slowed!',
              '{0} getroffen · Gebremst!',
              '{0} touché · Au ralenti !',
              '{0} colpito · Rallentato!',
              nickname(e.player)
            )
          )
      } else if (e.man) {
        const m = men.get(e.man)
        if (!e.hp) {
          men.delete(e.man)
          if (work?.man === e.man) cancel()
        } else if (m) m.hp = e.hp
        if (e.from === id)
          feedback(
            e.hp
              ? tr(
                  '击中！雪人还剩 {0} 格',
                  'Hit! Snowman · {0} HP',
                  'Treffer! Schneemann · {0} LP',
                  'Touché ! Bonhomme · {0} PV',
                  'Colpito! Pupazzo · {0} PV',
                  e.hp
                )
              : tr(
                  '雪人散成了一团雪！',
                  'The snowman crumbled!',
                  'Der Schneemann zerfällt!',
                  'Le bonhomme s’effondre !',
                  'Il pupazzo si è sgretolato!'
                )
          )
      } else if (e.from === id && firstHint('miss'))
        feedback(
          tr(
            '没打中 · 朝向目标再试试',
            'Missed · Face the target',
            'Daneben · Ziel anvisieren',
            'Raté · Vise la cible',
            'Mancato · Guarda il bersaglio'
          ),
          920
        )
    }
  }
  function aim(from, unfinished = false) {
    let best = null,
      score = Infinity
    for (const list of [men, people.remote])
      for (const o of list.values()) {
        if (o.action === 'ski' || (unfinished && !(o.stage < 3))) continue
        const x = from.x - o.x,
          z = from.z - o.z,
          d = Math.hypot(x, z)
        if (d > (unfinished ? 4.8 : 17.9)) continue
        const yaw = d > 0.05 ? Math.atan2(x, z) : from.yaw
        const err = Math.abs(angle(yaw - from.yaw))
        if (err > (unfinished ? 0.74 : Math.min(0.57, 0.23 + 0.41 / Math.max(0.4, d)))) continue
        if (err + d * 0.008 >= score || !nav.clear([from.x, from.z], [o.x, o.z])) continue
        best = { o, yaw }
        score = err + d * 0.008
      }
    return best
  }
  function placement(from) {
    // 在可通行的地面寻找落点，狭巷、桥面和坡道都可搭建。
    const { x, z, yaw } = from
    let fallback
    for (const offset of [0, 0.5, -0.5, 1.11, -1.11, 1.65, -1.65, Math.PI]) {
      const a = angle(yaw + offset)
      let d = 0
      while (d < 2.8 && nav.open(x - Math.sin(a) * (d + 0.15), z - Math.cos(a) * (d + 0.15))) d += 0.15
      if (d > 1.28) {
        const plan = { yaw: a, distance: Math.min(2.8, d - 0.2) }
        const u = x - Math.sin(a) * plan.distance,
          v = z - Math.cos(a) * plan.distance
        if (![...men.values(), ...people.remote.values()].some((o) => Math.hypot(o.x - u, o.z - v) < 0.96))
          return plan
        fallback ??= plan
      }
    }
    return fallback || { yaw: angle(yaw), distance: 0 }
  }
  // 按服务端的检测顺序先截断墙后的弹道，再找最先相交的目标。
  function preview(cam, control, dot, shoulder) {
    const { pitch } = control,
      { x, z, yaw } = pose(),
      dx = -Math.sin(yaw),
      dz = -Math.cos(yaw)
    const range = flightLimit(pitch),
      wall = clearLength(walls, x, z, dx, dz, range)
    let end = wall,
      hit
    for (const list of [people.remote, men])
      for (const o of list.values()) {
        if (o.action === 'ski') continue
        const d = intercept(x, z, dx, dz, o, list === men, 0, end, pitch)
        if (d <= end) {
          end = d
          hit = o
        }
      }
    for (let i = 1; i <= 19; i++) {
      const d = (end * i) / 19,
        px = x + dx * d,
        pz = z + dz * d
      const h = heightAt(px, pz) + flightHeight(d, pitch)
      if (d > 0.42) dot(px, h, pz, Math.min(0.056, 0.004 * d + 0.004))
      if (i === 19) point.set(px, h, pz).project(cam)
    }
    mark.hidden = !(point.z > 0 && point.z < 1 && Math.abs(point.x) < 1 && Math.abs(point.y) < 1)
    // 越肩镜头与发射点有视差。让十字准星和实际命中点共用一组投影坐标。
    sight.classList.toggle('shoulder', shoulder)
    if (!mark.hidden) {
      sight.style.setProperty('--impact-x', 50 + point.x * 50 + '%')
      sight.style.setProperty('--impact-y', 50 - point.y * 50 + '%')
    }
    const title = hit
      ? hit.hp
        ? (hit.big
            ? tr('大雪人', 'Giant', 'Riese', 'Géant', 'Gigante')
            : tr('雪人', 'Snowman', 'Schneemann', 'Bonhomme', 'Pupazzo')) +
          ' ' +
          '●'.repeat(hit.hp)
        : nickname(hit.id)
      : wall < range
        ? tr('前方有遮挡', 'Blocked', 'Versperrt', 'Obstacle', 'Ostacolo')
        : end < 18
          ? tr('落雪处', 'Landing spot', 'Landepunkt', 'Point de chute', 'Impatto')
          : tr('最远射程', 'Max range', 'Reichweite', 'Portée max.', 'Gittata max')
    const text =
      shoulder && mark.hidden
        ? tr(
            '落点在视野外',
            'Landing spot off screen',
            'Landepunkt außer Sicht',
            'Point de chute hors champ',
            'Impatto fuori campo'
          )
        : title + '  ·  ' + end.toFixed(1) + tr(' 米', ' m', ' m', ' m', ' m')
    if ($('snowRange').textContent !== text) $('snowRange').textContent = text
    sight.classList.toggle('locked', !!hit && !mark.hidden)
  }
  function showAimHint(keys) {
    const hint = $('snowHint')
    hint.hidden = !firstHint('aim')
    if (hint.hidden) return
    hint.textContent = keys
      ? tr(
          '鼠标或方向键瞄准　松开投出　Esc 取消',
          'Mouse or arrows to aim · Release to throw · Esc to cancel',
          'Maus oder Pfeile zielen · Loslassen wirft · Esc bricht ab',
          'Vise avec la souris ou les flèches · Relâche pour lancer · Échap annule',
          'Mira con mouse o frecce · Rilascia per lanciare · Esc annulla'
        )
      : tr(
          '拖动瞄准　松开投出',
          'Drag to aim · Release to throw',
          'Ziehen zum Zielen · Loslassen wirft',
          'Glisse pour viser · Relâche pour lancer',
          'Trascina per mirare · Rilascia per lanciare'
        )
  }
  // 客户端倒计时可能先结束。仅在服务端提示尚未到时且任务仍有效时短暂重试。
  async function finish(job) {
    job.finishing = true
    try {
      const result = await send({ kind: 'finish' })
      if (work === job) {
        inventory(result.balls)
        cancel()
      }
    } catch (err) {
      if (job !== work) return
      if (err.code === 'snow_wait' && job.retries++ < 3) {
        job.end = nowMs() + 100
        job.finishing = false
      } else {
        cancel()
        feedback(err.message)
      }
    }
  }
  // 每步持续两秒。移动超出允许距离时取消当前步骤，避免远程堆雪。
  function buildFrame(now, dot) {
    const job = work,
      p = pose()
    if (Math.hypot(p.x - job.px, p.z - job.pz) > 0.96) {
      cancel()
      feedback(
        tr(
          '停下脚步再堆吧',
          'Stop walking to build',
          'Zum Bauen stehen bleiben',
          'Arrête-toi pour construire',
          'Fermati per costruire'
        )
      )
      return
    }
    const { stage, x, z, scale } = job
    const left = Math.max(0, job.end - now),
      progress = 1 - Math.min(1, left / 2000)
    const text =
      stage +
      ' / 3　' +
      stageName[stage] +
      '　' +
      (left / 1000).toFixed(1) +
      tr(' 秒', ' s', ' s', ' s', ' s')
    if ($('snowStep').textContent !== text) $('snowStep').textContent = text
    $('snowProgress').style.transform = 'scaleX(' + progress + ')'
    workHud.hidden = false
    if (!reduce) {
      const h = heightAt(x, z) + [0, 0.37, 0.79, 1.22][stage] * scale
      const r = [0, 0.42, 0.32, 0.29][stage] * scale
      dot(x, h - r * (1 - progress), z, r * Math.sqrt(progress))
      for (let j = 0; j < 10; j++) {
        const a = j * 2.4 + now * 0.005,
          u = (j * 0.37 + now * 0.0017) % 1
        dot(
          x + Math.cos(a) * r * (1.42 - u),
          h + (0.68 - u) * r,
          z + Math.sin(a) * r * (1.42 - u),
          0.048 * (1 - u)
        )
      }
    }
    if (!left && !job.finishing) finish(job)
  }
  async function act(kind, manual) {
    const p = pose(),
      t = nowMs(),
      before = id
    if (p.action === 'ski' || p.action === 'away' || ended || busy) return
    if (!id) {
      notify(
        tr(
          '正在连接小镇，连上后就可以玩雪了。',
          'Connecting… Snow play starts once you’re online.',
          'Verbindung läuft… Gleich kannst du im Schnee spielen.',
          'Connexion en cours… Tu pourras bientôt jouer dans la neige.',
          'Connessione in corso… Presto potrai giocare nella neve.'
        )
      )
      return
    }
    if (work || (kind !== 'build' && t < ready)) return
    if (kind === 'pack' && balls >= 6) {
      feedback(
        tr(
          '已装满 6 个雪球',
          'Full · 6 snowballs',
          'Voll · 6 Schneebälle',
          'Plein · 6 boules de neige',
          'Pieno · 6 palle di neve'
        )
      )
      return
    }
    if (kind === 'throw' && !balls) {
      kind = 'pack'
      feedback(
        tr('正在团雪球…', 'Packing snow…', 'Schneeball formen…', 'Boule en cours…', 'Preparo una palla…'),
        430
      )
    }
    const data = { kind }
    let job
    if (kind === 'build') {
      halt?.()
      const o = manual || aim(p, true)?.o
      if (o) data.man = o.id
      else Object.assign(data, placement(p))
      const x = o ? o.x : p.x - Math.sin(data.yaw) * data.distance
      const z = o ? o.z : p.z - Math.cos(data.yaw) * data.distance
      job = work = {
        px: p.x,
        pz: p.z,
        stage: (o?.stage || 0) + 1,
        man: o?.id,
        x,
        z,
        scale: o ? size(o) : 1,
        end: 0,
        retries: 0,
      }
      faceSnow?.({ ...job, big: o?.big })
      until = 0
    }
    if (kind === 'throw') {
      const chosen = manual || aim(p)
      data.yaw = angle(chosen ? chosen.yaw : p.yaw)
      if (manual?.pitch !== undefined) data.pitch = manual.pitch
    }
    busy = true
    try {
      const result = await send(data)
      if (ended || id !== before) return
      inventory(result.balls)
      if (job) {
        if (job === work) job.end = nowMs() + Math.max(2000, result.wait || 0)
      } else {
        ready = t + (kind === 'pack' ? 425 : 414)
        if (kind === 'pack')
          feedback(
            tr(
              '团好了 · 现在有 {0} 个雪球',
              'Snowballs · {0} / 6',
              'Schneebälle · {0} / 6',
              'Boules de neige · {0} / 6',
              'Palle di neve · {0} / 6',
              balls
            )
          )
        const node = kind === 'pack' ? $('packSnow') : $('pitchSnow')
        if (!reduce)
          node.animate?.(
            [{ transform: 'scale(.87)' }, { transform: 'scale(1.07)' }, { transform: 'scale(1)' }],
            { duration: 290 }
          )
      }
    } catch (err) {
      if (job && work === job) cancel()
      if (!ended && id === before) feedback(err.message)
    } finally {
      if (id === before) busy = false
    }
  }
  function tap(ray) {
    const p = pose()
    for (const o of men.values()) {
      const h = size(o)
      point.set(o.x, heightAt(o.x, o.z) + 0.74 * h, o.z)
      const d = Math.hypot(o.x - p.x, o.z - p.z)
      if (
        d > 18 ||
        ![0.35, 0.81, 1.22]
          .slice(0, o.stage || 3)
          .some((y) => ray.distanceToPoint(point.setY(heightAt(o.x, o.z) + y * h)) < 0.46 * h)
      )
        continue
      if (!nav.clear([p.x, p.z], [o.x, o.z])) continue
      if (o.stage < 3) {
        if (d <= 4.8) act('build', o)
        else
          feedback(
            tr(
              '走近一点就能一起堆雪人',
              'Move closer to build together',
              'Komm näher zum Mitbauen',
              'Approche pour aider',
              'Avvicinati per aiutare'
            )
          )
      } else act('throw', { yaw: Math.atan2(p.x - o.x, p.z - o.z) })
      return true
    }
    return false
  }
  function speed() {
    return slow.get(id) > performance.now() ? 0.45 : 1
  }
  /**
   * 逐帧更新准星、进度、雪球和雪人。
   * @param {number} time 场景时间，单位秒。
   * @param {import("three").PerspectiveCamera} cam 当前相机，用于换算标签位置。
   * @param {boolean} outside 是否正在街上自由活动。
   * @param {Object|null} control 精确瞄准时的俯仰角与输入方式，未瞄准时为空。
   * @param {Object|null} figure 第三人称下画出的自己，第一人称时为空。
   * @returns {void}
   */
  function tick(time, cam, outside, control = null, figure = null) {
    const now = nowMs()
    if (!outside) {
      control = null
      if (work) cancel()
    }
    // 仅在准星刚出现时判断一次，让首次长按的整段瞄准过程都能看到说明。
    if (control && sight.hidden) showAimHint(control.keys)
    sight.hidden = !control
    foot.classList.toggle('aiming', !!control)
    for (const [key, until] of slow) if (now >= until) slow.delete(key)
    const left = (slow.get(id) || 0) - now
    frost.hidden = !outside || left <= 0
    bar.hidden = !outside
    const text = outside
      ? [
          now < until ? message : '',
          left > 0
            ? tr('移动减速 ', 'Slowed · ', 'Verlangsamt · ', 'Au ralenti · ', 'Rallentamento · ') +
              (left / 1000).toFixed(1) +
              tr(' 秒', ' s', ' s', ' s', ' s')
            : '',
        ]
          .filter(Boolean)
          .join(' · ')
      : ''
    if (held !== text) {
      status.textContent = text
      held = text
    }
    status.hidden = !text
    const candidate = outside && !control && !work ? aim(pose(), true) : null
    target = outside && !control && !work ? candidate || aim(pose()) : null
    const prompt = work
      ? tr('堆雪中', 'Building', 'Im Bau', 'En cours', 'In corso')
      : candidate
        ? tr('接着堆', 'Continue', 'Weiter', 'Suite', 'Continua')
        : tr('堆雪人', 'Build', 'Bauen', 'Bonhomme', 'Pupazzo')
    if ($('buildName').textContent !== prompt) $('buildName').textContent = prompt
    label.hidden = true
    if (target) {
      const { o } = target
      point
        .set(
          o.x,
          heightAt(o.x, o.z) + (o.hp ? [0, 0.78, 1.24, 1.74][o.stage || 3] * size(o) + 0.19 : 2.12),
          o.z
        )
        .project(cam)
      if (point.z > 0 && point.z < 1 && Math.abs(point.x) < 0.91 && Math.abs(point.y) < 0.96) {
        label.hidden = false
        label.style.left = 50 + point.x * 50 + '%'
        label.style.top = 50 - point.y * 50 + '%'
        const s = candidate
          ? (o.big
              ? tr('大雪人', 'Giant', 'Riese', 'Géant', 'Gigante')
              : tr('一起堆', 'Join in', 'Mitbauen', 'Aider', 'Aiuta')) +
            ' ' +
            o.stage +
            '/3 · ' +
            stageName[o.stage + 1]
          : o.hp
            ? (o.big
                ? tr('大雪人', 'Giant', 'Riese', 'Géant', 'Gigante')
                : tr('雪人', 'Snowman', 'Schneemann', 'Bonhomme', 'Pupazzo')) +
              '　' +
              '●'.repeat(o.hp) +
              '○'.repeat(3 - o.hp)
            : '◎  ' + nickname(o.id)
        if (label.textContent !== s) label.textContent = s
      }
    }
    draw([...men.values()], time, cam)
    let count = 0
    const dot = (x, y, z, r) => {
      if (count >= 384) return
      pose3d.position.set(x, y, z)
      pose3d.scale.setScalar(r)
      pose3d.updateMatrix()
      clouds.setMatrixAt(count++, pose3d.matrix)
    }
    if (control) preview(cam, control, dot, !!figure)
    if (work?.end) buildFrame(now, dot)
    for (const [key, o] of flights) {
      const f = (now - o.at) / 1000
      if (f > 1.28) {
        flights.delete(key)
        continue
      }
      for (let j = 0; j < (reduce ? 1 : 4); j++) {
        const d = Math.min(o.limit, 0.34 + f * o.speed - j * 0.174)
        if (d <= 0) continue
        const x = o.x + o.dx * d,
          z = o.z + o.dz * d
        const h = flightHeight(d, o.pitch)
        dot(x, heightAt(x, z) + h, z, j ? 0.074 - j * 0.012 : 0.148)
      }
    }
    for (let i = powder.length - 1; i >= 0; i--) {
      const p = powder[i],
        a = (now - p.start) / 1000
      if (a > 0.65) {
        powder.splice(i, 1)
        continue
      }
      dot(p.x + a * p.vx, p.y + a * p.vy - 6.9 * a * a, p.z + a * p.vz, p.r * (1 - a / 0.65))
    }
    for (const [key] of slow) {
      const o = key === id ? figure : people.remote.get(key)
      if (o && o.action !== 'ski')
        for (let i = 0; i < 8; i++) {
          const a = i * Math.PI * 0.25 + (reduce ? 0 : time * 2.5)
          dot(
            o.x + 0.52 * Math.sin(a),
            heightAt(o.x, o.z) + 0.42 + 0.175 * Math.cos(a * 3),
            o.z + 0.52 * Math.cos(a),
            0.067
          )
        }
    }
    clouds.count = count
    clouds.visible = count > 0
    if (count) clouds.instanceMatrix.needsUpdate = true
  }
  return {
    reset,
    receive,
    act,
    tap,
    speed,
    tick,
    cancel,
    // 快投已标注的旅人不再重复显示第二个名字。
    markedPlayer: () => (!label.hidden && target && !target.o.hp ? target.o.id : null),
    hasAmmo: () => !!id && balls > 0 && !work,
    // 仅在雪人增减、搭建或受击后更新圆柱，避免每帧重复分配和计算地形高度。
    shapes: () =>
      (shapes ??= Array.from(men.values(), (m) => ({
        x: m.x,
        z: m.z,
        r: 0.55 * size(m),
        top: heightAt(m.x, m.z) + [0, 0.95, 1.4, 1.95][m.stage || 3] * size(m),
      }))),
    end() {
      cancel()
      ended = true
    },
    key(e) {
      const kind = names[e.code]
      if (!kind) return false
      e.preventDefault()
      if (!e.repeat) act(kind)
      return true
    },
  }
}
