/** @file 多人街道状态。每个小镇独立维护在线旅人、雪人、飞行中的雪球和烟花，进程重启后清空。 */

import { randomBytes } from 'node:crypto'
import { text } from './validation.mjs'
import { clearLength, flightLimit, intercept } from '../src/shared/snow-flight.js'
import { isLook } from '../src/shared/look.js'

/** 单镇连接上限、连接保活期限和移动合并间隔。时间均以毫秒计。 */
const CAPACITY = 32,
  TTL = 30_000,
  BATCH = 200
const format = (event, data) => 'event: ' + event + '\ndata: ' + JSON.stringify(data) + '\n\n'
const round = (value) => Math.round(value * 1000) / 1000
// 外观单独成列，不改动 up 的字段次序。旧页面不读取 looks，仍按默认配色显示。
const people = (up, gone, looks) => format('people', looks.length ? { up, gone, looks } : { up, gone })
/**
 * 写入单条事件。若连接积压，断开后由客户端重新获取快照。
 * @param {object} player 接收者的连接状态。
 * @param {string} line 编码后的 SSE 报文。
 * @returns {boolean} 是否成功写入且没有背压。
 */
function send(player, line) {
  const { res } = player
  if (!res.destroyed && !res.writableEnded && res.write(line)) return true
  res.destroy()
  return false
}

/**
 * 创建进程内的多人状态。每次重连或换镇都分配新的公开编号和私有操作令牌。
 * @param {object} options 由 HTTP 服务注入的依赖。
 * @param {() => number} options.now 毫秒时钟。
 * @param {Function} options.stream 注册 SSE 响应并发送入住摘要。
 * @param {Function} options.fail 抛出带 HTTP 状态码的业务错误。
 * @param {Function} options.fields 请求字段白名单校验。
 * @param {Function} options.valid 条件校验。
 * @param {number[][][]} [options.bounds] 按镇排列的建筑碰撞盒，来自同版本的街道构建数据。
 * @returns {object} 提供连接、移动、赠礼、玩雪和烟花操作的实例。
 */
export function createPresence({ now, stream, fail, fields, valid, bounds = [] }) {
  const towns = Array.from({ length: 3 }, (_, i) => ({
    players: new Map(),
    gone: new Set(),
    snowmen: new Map(),
    shots: [],
    messages: [],
    walls: bounds[i] || [],
  }))
  const sessions = new Map()
  let timer

  /**
   * 进屋或回到观景台时移除街上姿态并中断堆雪，保留连接。
   * @param {object} p 当前旅人。
   * @returns {void}
   */
  function away(p) {
    if (p.pose) p.town.gone.add(p.id)
    p.pose = null
    // 同镇页面会随离场移除外观，重新上街时需要再发一次。
    p.restyled = !!p.look
    p.build = null
    p.dirty = false
  }
  /**
   * 注销连接。镇内无人时丢弃飞行中的雪球，所有连接结束后停止位置推送。
   * @param {object} p 离场的旅人。
   * @returns {void}
   */
  function leave(p) {
    if (!sessions.delete(p.token)) return
    away(p)
    p.town.players.delete(p.id)
    if (!p.town.players.size) {
      p.town.gone.clear()
      p.town.shots.length = 0
      p.town.messages.length = 0
    }
    if (!sessions.size) {
      clearInterval(timer)
      timer = null
    }
  }
  /**
   * 检查连接并清理过期会话。
   * @param {object} p 待检查的旅人。
   * @param {number} t 当前毫秒时间戳。
   * @returns {boolean} 是否仍能接收事件。
   */
  function online(p, t) {
    if (!p) return false
    if (t < p.expires && !p.res.destroyed && !p.res.writableEnded) return true
    leave(p)
    if (!p.res.destroyed) p.res.end()
    return false
  }
  /**
   * 按镇合并本轮有变化的位置、外观和离场编号。未移动的旅人无需重复广播。
   * @returns {void}
   */
  function flush() {
    const t = now()
    for (const town of towns) {
      expireSnow(town, t)
      while (town.messages.length && town.messages[0].at <= t - 300_000) town.messages.shift()
    }
    for (const { players, gone } of towns) {
      const up = [],
        looks = []
      for (const p of players.values()) {
        if (!online(p, t)) continue
        if (p.build && t >= p.build.until) p.build = null
        if (p.pose && p.restyled) {
          looks.push(p.look)
          p.restyled = false
        }
        if (!p.dirty) continue
        up.push(p.pose)
        p.dirty = false
      }
      if (!up.length && !gone.size && !looks.length) continue
      const line = people(up, [...gone], looks)
      gone.clear()
      for (const p of players.values()) send(p, line)
    }
  }

  /**
   * 注册本镇连接。只有新连接接收自己的操作令牌以及当前在场者、外观、雪人和烟花快照。
   * @param {number} index 已校验的小镇编号。
   * @param {import("node:http").ServerResponse} res 当前连接的 SSE 响应。
   * @param {string} ip 连接配额所用的客户端地址。
   * @returns {void}
   * @throws {Error} 本镇或服务连接配额已满。
   */
  function join(index, res, ip) {
    const town = towns[index],
      t = now(),
      up = [],
      looks = []
    for (const p of town.players.values()) {
      if (!online(p, t) || !p.pose) continue
      up.push(p.pose)
      if (p.look) looks.push(p.look)
    }
    if (town.players.size >= CAPACITY) fail(503, 'crowded', '小镇里散步的人太多了，请稍后再来。')
    // 复用入住摘要与心跳的连接，避免同一标签页重复占用 SSE 配额。
    stream(res, ip)
    const id = randomBytes(6).toString('hex'),
      token = randomBytes(16).toString('base64url')
    const p = {
      id,
      token,
      town,
      res,
      expires: t + TTL,
      pose: null,
      dirty: false,
      look: null,
      restyled: false,
      credits: 3,
      refill: t,
      nextGift: 0,
      nextChat: 0,
      sent: [],
      received: [],
      balls: 3,
      readyAt: 0,
      build: null,
      sparkUntil: 0,
    }
    sessions.set(token, p)
    expireSnow(town, t)
    town.players.set(id, p)
    res.once('close', () => leave(p))
    if (!timer) timer = setInterval(flush, BATCH).unref()
    send(
      p,
      format('hello', { id, token }) +
        people(up, [], looks) +
        format('snow', { kind: 'sync', list: [...town.snowmen.values()] })
    )
    const lights = display(town, t)
    if (lights) send(p, lights)
    const recent = town.messages.filter((m) => t - m.at < 300_000)
    if (recent.length) send(p, format('chatHistory', recent))
  }
  /**
   * 仅广播给连接所在小镇，包含发言者和室内旅人。客户端不能指定身份、收件人或目标镇。
   * @param {{token:string,text:string}} body 连接令牌和最多 120 个 Unicode 码点的纯文本。
   * @returns {void}
   */
  function chat(body) {
    fields(body, ['token', 'text'])
    const t = now()
    const p = player(body.token, t)
    const content = text(body.text, 120).replace(/\s+/gu, ' ').trim()
    valid(/[^\p{C}\p{Z}]/u.test(content) && !/[\u202a-\u202e\u2066-\u2069]/u.test(content))
    if (t < p.nextChat) fail(429, 'chat_wait', '请稍等两秒再发言。')
    p.nextChat = t + 2000
    const message = { from: p.id, at: t, text: content }
    const { town } = p
    town.messages.push(message)
    if (town.messages.length > 12) town.messages.shift()
    const line = format('chat', message)
    for (const visitor of town.players.values()) if (online(visitor, t)) send(visitor, line)
  }
  /**
   * 查找操作令牌对应的有效连接。
   * @param {string} token 私有操作令牌。
   * @param {number} t 当前毫秒时间戳。
   * @returns {object} 当前连接的状态。
   * @throws {Error} 连接无效或过期。
   */
  function player(token, t) {
    const p = sessions.get(token)
    if (!online(p, t)) fail(403, 'offline', '已离开小镇，请重新连接。')
    return p
  }
  /**
   * 更新旅人的最新姿态、外观和保活期限。滑雪姿态只用于显示，排位成绩另行重放。
   * @param {object} body 包含令牌、动作、米制坐标和弧度朝向的上报数据。
   *   look 可以省略，只在连接后首次上报和换装时出现，必须整套都在白名单内。
   * @returns {void}
   * @throws {Error} 令牌过期、姿态或外观无效、更新过快。
   */
  function move(body) {
    fields(body, [
      'token',
      'x',
      'z',
      'yaw',
      'action',
      'alt',
      'spin',
      'flip',
      'lean',
      'grab',
      'air',
      'skiPitch',
      'tumble',
      'charge',
      'isGap',
      'look',
    ])
    const { token, x, z, yaw, action, alt = 0, spin = 0, look } = body
    const t = now(),
      p = player(token, t)
    // 每 125 毫秒补充一次额度，允许短时积攒三次，持续上限为每秒八次。
    p.credits = Math.min(3, p.credits + Math.max(0, t - p.refill) / 125)
    p.refill = t
    if (p.credits < 1) fail(429, 'too_fast', '位置更新太频繁。')
    p.credits--
    if (look !== undefined) valid(isLook(look))
    const extra = [
      body.flip,
      body.lean,
      body.grab,
      body.air,
      body.skiPitch,
      body.tumble,
      body.charge,
      body.isGap,
    ]
    const poseData = extra.some((v) => v !== undefined)
    if (poseData)
      valid(
        action === 'ski' &&
          extra.every((v, i) => Number.isFinite(v) && Math.abs(v) <= [100, 1, 1, 35, 4, 1, 1, 1][i]) &&
          [body.grab, body.air, body.charge, body.tumble].every((v) => v >= 0) &&
          [0, 1].includes(body.isGap)
      )
    if (action === 'away') {
      away(p)
    } else {
      valid(
        ['idle', 'walk', 'ski'].includes(action) &&
          [x, z, yaw, alt, spin].every(Number.isFinite) &&
          Math.abs(x) <= 120 &&
          z <= 120 &&
          z >= (action === 'ski' ? -885 : -120) &&
          alt >= 0 &&
          alt <= 120 &&
          Math.abs(spin) <= 1e4
      )
      if (action === 'ski') p.build = null
      p.x = x
      p.z = z
      const pose = [p.id, round(x), round(z), round(yaw % (2 * Math.PI)), action, round(alt), round(spin)]
      if (poseData) pose.push(...extra.map(round))
      if (!p.pose || p.pose.length !== pose.length || pose.some((value, i) => p.pose[i] !== value)) {
        p.pose = pose
        p.dirty = true
        p.town.gone.delete(p.id)
      }
    }
    if (look) {
      p.look = [p.id, look.coat, look.scarf, look.hat]
      p.restyled = true
    }
    p.expires = t + TTL
  }
  /**
   * 核对双方在同镇且距离不超过五米。热可可直接送达，手作还需在存储层扣减库存。
   * @param {object} body 发送令牌、目标编号、礼物种类及可选库存编号。
   * @param {Function} give 接收库存编号、种类和同步投递回调的扣减函数。
   * @returns {void}
   * @throws {Error} 目标不可达、触发限流或库存不足。
   */
  function gift(body, give) {
    fields(body, ['token', 'to', 'gift', 'treatId'])
    const { token, to, gift, treatId } = body,
      t = now(),
      p = player(token, t)
    valid(typeof to === 'string' && to !== p.id && [0, 1, 2].includes(gift))
    valid(gift === 2 ? treatId === undefined : Number.isSafeInteger(treatId) && treatId > 0)
    const target = p.town.players.get(to)
    if (!p.pose || !online(target, t) || !target.pose) fail(404, 'unavailable', '对方或你已离开街道。')
    if (Math.hypot(p.x - target.x, p.z - target.z) > 5) {
      fail(409, 'too_far', '请走到对方 5 米以内再送礼物。')
    }
    p.sent = p.sent.filter((time) => time > t - 60_000)
    target.received = target.received.filter((time) => time > t - 60_000)
    if (p.nextGift > t || p.sent.length >= 8 || target.received.length >= 20) {
      fail(429, 'too_fast', '礼物送得太快啦，请稍后再试。')
    }
    const deliver = (treat) => {
      if (!send(target, format('gift', { from: p.id, gift, treat })))
        fail(404, 'unavailable', '对方已离开街道。')
    }
    if (gift === 2) deliver()
    else give(treatId, gift, deliver)
    p.sent.push(t)
    p.nextGift = t + 3_000
    target.received.push(t)
  }
  // 只在有雪球飞行时运行碰撞检测。网络仅推送起点和落点，客户端自行绘制中间轨迹。
  let ticker = null
  const speed = 19,
    buildTime = 2000
  // 首位建造者只用于识别协作，不进入快照。雪人被回收时关联信息一并释放。
  const firstBuilder = new WeakMap()
  const onStreet = (p) => p.pose && (p.pose[4] === 'walk' || p.pose[4] === 'idle')
  /**
   * 向本镇连接广播玩雪动作。
   * @param {object} town 小镇状态。
   * @param {object} event 玩雪事件载荷。
   * @returns {void}
   */
  function tell(town, event) {
    const line = format('snow', event)
    for (const p of town.players.values()) send(p, line)
  }
  /**
   * 移除雪人并通知本镇。
   * @param {object} town 小镇状态。
   * @param {string} id 雪人编号。
   * @returns {void}
   */
  function remove(town, id) {
    town.snowmen.delete(id)
    tell(town, { kind: 'melt', id })
  }
  /**
   * 按创建顺序回收雪人。固定存活十五分钟，遇到未到期的首项即可停止。
   * @param {object} town 小镇状态。
   * @param {number} t 当前毫秒时间戳。
   * @returns {void}
   */
  function expireSnow(town, t) {
    for (const snowman of town.snowmen.values()) {
      if (snowman.until > t) break
      remove(town, snowman.id)
    }
  }
  /**
   * 检查每颗雪球自上轮以来扫过的线段，取最近的命中点，避免高速穿越目标。
   * @returns {void}
   */
  function tickSnow() {
    ticker = null
    const t = now()
    for (const town of towns) {
      if (!town.shots.length) continue
      town.shots = town.shots.filter((q) => {
        const end = Math.min(q.limit, (Math.max(0, t - q.start) * speed) / 1000)
        let nearest = Infinity,
          target,
          man = false
        function test(o, isMan) {
          const at = intercept(q.x, q.z, q.dx, q.dz, o, isMan, q.travel, end, q.pitch)
          if (at >= nearest) return
          nearest = at
          target = o
          man = isMan
        }
        for (const v of town.players.values())
          if (v.id !== q.from && onStreet(v) && v.expires > t) test(v, false)
        for (const v of town.snowmen.values()) test(v, true)
        if (!target && end < q.limit) {
          q.travel = end
          return true
        }
        const d = target ? nearest : end
        const hit = {
          kind: 'hit',
          id: q.id,
          from: q.from,
          x: round(q.x + q.dx * d),
          z: round(q.z + q.dz * d),
        }
        if (man) {
          hit.man = target.id
          hit.hp = --target.hp
          if (!target.hp) town.snowmen.delete(target.id)
        } else if (target) {
          hit.player = target.id
          hit.slow = 2600
        }
        tell(town, hit)
        return false
      })
    }
    if (towns.some((town) => town.shots.length)) ticker = setTimeout(tickSnow, 40).unref()
  }
  /**
   * 检查雪人是否仍存在、可继续堆且距离足够近。
   * @param {object} p 建造者。
   * @param {string} man 雪人编号。
   * @param {number} t 当前毫秒时间戳。
   * @param {boolean} [finishing=false] 收尾时允许复核同伴刚完成的雪人。
   * @returns {object} 目标雪人。
   * @throws {Error} 雪人消失、距离超限或已完成。
   */
  function buildingTarget(p, man, t, finishing = false) {
    expireSnow(p.town, t)
    const item = p.town.snowmen.get(man)
    if (!item) fail(404, 'snow_gone', '这个雪人已经不在了，可以重新堆一个。')
    if (!finishing && item.stage >= 3) fail(409, 'snow_done', '这个雪人已经堆好了，试试再堆一个吧。')
    if (Math.hypot(p.x - item.x, p.z - item.z) > 4.8 + 1e-9)
      fail(409, 'too_far', '请走到雪人 4.8 米以内继续堆。')
    return item
  }
  /**
   * 记录起点和层数，服务端从此刻开始计时。
   * @param {object} p 建造者。
   * @param {string} man 续建目标，新建时未定义。
   * @param {number} yaw 新建朝向，单位为弧度。
   * @param {number} distance 新建距离，单位为米。
   * @param {number} t 当前毫秒时间戳。
   * @returns {{balls: number, wait: number}} 余球和本步骤的最短等待毫秒数。
   * @throws {Error} 上一步还未结束或续建目标无效。
   */
  function startBuild(p, man, yaw, distance, t) {
    if (p.build && t < p.build.ready) fail(429, 'snow_wait', '正在堆雪人，稍等一下。')
    const step = { x: p.x, z: p.z, ready: t + buildTime, until: t + 10000 }
    if (man !== undefined) {
      step.man = man
      step.stage = buildingTarget(p, man, t).stage
    } else {
      step.yaw = yaw
      step.distance = distance
    }
    p.build = step
    return { balls: p.balls, wait: buildTime }
  }
  /**
   * 在开始后两秒至十秒内结算一次建造。复核位移和当前层数，避免多人同时完成时跳层。
   * @param {object} p 建造者。
   * @param {number} t 当前毫秒时间戳。
   * @returns {{balls: number}} 当前雪球数。
   * @throws {Error} 计时无效、移动过远或目标状态冲突。
   */
  function finishBuild(p, t) {
    const step = p.build,
      town = p.town
    if (step && t < step.ready) fail(429, 'snow_wait', '还没堆好，再等一下。')
    p.build = null
    if (!step || t >= step.until) fail(409, 'snow_start', '这次堆雪已结束，请重新开始。')
    if (Math.hypot(p.x - step.x, p.z - step.z) > 1 + 1e-9)
      fail(409, 'too_far', '离开了刚才的位置，请重新堆雪。')
    let item
    if (step.man !== undefined) {
      item = buildingTarget(p, step.man, t, true)
      // 同伴刚完成同一层时，允许迟到的协作者放大雪人，但不能绕过下一层的两秒等待。
      if (item.stage === step.stage) item.stage++
      else if (item.stage !== step.stage + 1 || item.big || firstBuilder.get(item) === p.id)
        fail(409, 'snow_changed', '伙伴已堆好这一层，可以继续下一步。')
      if (firstBuilder.get(item) !== p.id) item.big = true
    } else {
      expireSnow(town, t)
      const { x, z, yaw, distance } = step,
        dx = -Math.sin(yaw),
        dz = -Math.cos(yaw)
      const reach = Math.max(0, clearLength(town.walls, x, z, dx, dz, distance + 0.38) - 0.38)
      const sx = round(x + dx * reach),
        sz = round(z + dz * reach)
      // 两人在同一时间段、同一位置滚底座时，合并成一座大雪人。
      for (const other of town.snowmen.values()) {
        if (
          other.stage === 1 &&
          other.until - 900000 >= step.ready - buildTime &&
          firstBuilder.get(other) !== p.id &&
          Math.hypot(sx - other.x, sz - other.z) < 0.68
        ) {
          item = other
          break
        }
      }
      if (item) item.big = true
      else {
        if (town.snowmen.size >= 48) remove(town, town.snowmen.keys().next().value)
        item = {
          id: randomBytes(6).toString('hex'),
          x: sx,
          z: sz,
          yaw: round(yaw + Math.PI),
          stage: 1,
          big: false,
          hp: 3,
          until: t + 900000,
        }
        firstBuilder.set(item, p.id)
        town.snowmen.set(item.id, item)
      }
    }
    tell(town, { kind: 'build', man: item, from: p.id })
    return { balls: p.balls }
  }
  /**
   * 执行团雪、开始堆雪、完成一层或投掷。发射时按建筑碰撞盒截断射程。
   * @param {object} body 操作令牌、种类及对应的朝向、俯仰角、距离或雪人编号。
   * @returns {{balls: number, wait?: number}} 余球和可选的等待毫秒数。
   * @throws {Error} 操作参数、街头状态、冷却时间或余球不符合条件。
   */
  function snow(body) {
    fields(body, ['token', 'kind', 'yaw', 'distance', 'pitch', 'man'])
    const { token, kind, yaw, distance, pitch, man } = body
    valid(['pack', 'build', 'finish', 'throw'].includes(kind))
    if (pitch !== undefined)
      valid(kind === 'throw' && Number.isFinite(pitch) && pitch >= -1.08 && pitch <= 1.12)
    if (man !== undefined) {
      if (
        kind !== 'build' ||
        typeof man !== 'string' ||
        !/^[a-f0-9]{12}$/.test(man) ||
        yaw !== undefined ||
        distance !== undefined
      )
        fail(400, 'invalid', '请选择身边还没堆好的雪人。')
    } else {
      if (kind === 'build' || kind === 'throw') valid(Number.isFinite(yaw) && Math.abs(yaw) <= 7)
      else valid(yaw === undefined)
      if (kind === 'build') valid(Number.isFinite(distance) && distance >= 0 && distance <= 3.4)
      else valid(distance === undefined)
    }
    const t = now(),
      p = player(token, t),
      town = p.town
    if (!onStreet(p)) fail(409, 'outside', '走到雪地上就能玩雪了。')
    if (kind === 'build') return startBuild(p, man, yaw, distance, t)
    if (kind === 'finish') return finishBuild(p, t)
    if (t < p.readyAt) fail(429, 'snow_wait', '下一团雪马上就好。')
    if (kind === 'pack') {
      p.balls = Math.min(6, p.balls + 3)
      p.readyAt = t + 380
    } else {
      if (!p.balls) fail(409, 'empty', '雪球用完了，先团几个吧。')
      p.balls--
      p.readyAt = t + 365
      const dx = -Math.sin(yaw),
        dz = -Math.cos(yaw)
      const limit = clearLength(town.walls, p.x, p.z, dx, dz, flightLimit(pitch))
      const q = {
        id: randomBytes(5).toString('hex'),
        from: p.id,
        x: p.x,
        z: p.z,
        dx,
        dz,
        pitch,
        limit,
        start: t,
        travel: 0,
      }
      town.shots.push(q)
      tell(town, {
        kind,
        id: q.id,
        from: q.from,
        x: round(p.x),
        z: round(p.z),
        dx: round(dx),
        dz: round(dz),
        speed,
        pitch,
        limit: round(limit),
      })
      if (!ticker) ticker = setTimeout(tickSnow, 40).unref()
    }
    return { balls: p.balls }
  }
  /**
   * 生成烟花快照。同镇三人同时点燃后开场，追加人数只提高规模，不重置表演进度。
   * @param {object} town 小镇状态。
   * @param {number} t 当前毫秒时间戳。
   * @param {boolean} [lighting=false] 是否由新的点火操作触发。
   * @returns {?string} 含手持火花剩余毫秒数和表演已过秒数的 SSE 报文，无活动时返回 null。
   */
  function display(town, t, lighting = false) {
    const holders = []
    for (const v of town.players.values()) {
      if (online(v, t) && onStreet(v) && v.sparkUntil > t) holders.push([v.id, v.sparkUntil - t])
    }
    if (town.show && t - town.show.at >= 9600) town.show = null
    if (lighting && holders.length >= 3) {
      town.show ??= { seed: randomBytes(4).readUInt32LE(), count: 0, at: t }
      town.show.count = Math.max(town.show.count, holders.length)
    }
    if (!holders.length && !town.show) return null
    const s = town.show
    return format('fireworks', {
      holders,
      show: s ? { seed: s.seed, count: s.count, elapsed: (t - s.at) / 1000 } : null,
    })
  }
  /**
   * 点燃持续十二秒的仙女棒，并向全镇同步表演种子、规模和进度。
   * @param {{token: string}} body 当前连接的操作令牌。
   * @returns {void}
   * @throws {Error} 连接过期、未在街道上或前一支尚未燃尽。
   */
  function fireworks(body) {
    fields(body, ['token'])
    const t = now(),
      p = player(body.token, t),
      town = p.town
    if (!onStreet(p)) fail(409, 'outside', '步入小镇后就能放烟花。')
    if (p.sparkUntil > t) {
      const wait = Math.ceil((p.sparkUntil - t) / 1000)
      fail(429, 'show_wait', '再等 ' + wait + ' 秒就可以点燃下一支仙女棒了。')
    }
    p.sparkUntil = t + 12000
    const line = display(town, t, true)
    for (const visitor of town.players.values()) send(visitor, line)
  }
  return { join, move, gift, snow, fireworks, chat }
}
