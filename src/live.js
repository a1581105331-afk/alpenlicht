/** @file 同镇实时通信。浏览器用 HTTP 上报动作，通过一条 SSE 连接接收灯光和街头事件。 */
import { tr } from './locales/entry.js'

/**
 * 创建页面级连接控制器。切镇时复用控制器，并用 connect 替换旧连接。
 * @param {object} options 页面提供的请求函数、状态读取器和事件回调。
 * @param {Function} options.api 同源 JSON 请求函数。
 * @param {Function} options.engine 读取当前场景，WebGL 初始化失败时可能为空。
 * @param {Function} options.town 读取当前游览的小镇编号。
 * @param {Function} options.isOutside 判断玩家是否离开了室内视图。
 * @param {Function} options.occupancy 合并各镇的入住和亮灯摘要。
 * @param {Function} options.online 更新连接状态和同镇的其他旅人数量。
 * @param {Function} options.receive 接收同镇玩家送来的礼物。
 * @param {Object} options.chat 本镇的公共频道，包含观景和在室内的玩家。
 * @param {Function} options.look 读取玩家自选的外观，从未选过时为空。
 * @returns {{connect: Function, visibility: Function, snow: Function, fire: Function, send: Function}}
 *   重连、页面可见性处理、玩雪、烟花和赠礼接口。
 */
export function live({ api, engine, town, isOutside, occupancy, online, receive, look, chat }) {
  let stream,
    token,
    interval,
    retry,
    hideTimer,
    sending = false,
    last = '',
    stamp = 0,
    worn = '',
    plain = false
  function status() {
    online(!!token, engine()?.friends().length || 0)
  }
  function reset() {
    clearInterval(interval)
    token = ''
    last = ''
    stamp = 0
    worn = ''
    plain = false
    sending = false
    engine()?.resetPeople()
    chat?.connection(null)
    status()
  }
  function close() {
    clearTimeout(retry)
    clearTimeout(hideTimer)
    stream?.close()
    stream = null
    reset()
  }
  /**
   * 每 200 毫秒检查一次位置，只在状态变化、换装或静止满 10 秒时上报。
   * 外观只随连接后的首次上报和换装发送。旧服务端拒绝这个字段时，本次连接不再发送，走动照常同步。
   * 旧请求可能在切镇之后才完成，只有相同令牌的响应可以更新上报时间。
   * @returns {Promise<void>} 当前帧已处理，令牌过期时发起重连。
   */
  async function report() {
    if (sending || !token) return
    const pose = engine() && isOutside() ? engine().pose() : { action: 'away' }
    const key = JSON.stringify(pose, (k, v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v))
    const outfit = plain ? null : look()
    const tag = outfit ? JSON.stringify(outfit) : ''
    const change = tag !== worn && tag
    if (!change && last === key && Date.now() - stamp < 10000) return
    sending = true
    const prev = token
    try {
      await api('/api/people', 'POST', { token, ...JSON.parse(key), ...(change && { look: outfit }) })
      if (token === prev) {
        last = key
        stamp = Date.now()
        if (change) worn = tag
      }
    } catch (e) {
      if (prev === token && change && e.code === 'invalid') plain = true
      if (prev === token && e.code === 'offline') connect()
    } finally {
      if (prev === token) sending = false
    }
  }
  /**
   * 建立当前镇的事件流。多人流失败时先保留窗灯同步，稍后错峰尝试恢复多人模式。
   * @param {boolean} [fallback=false] 暂时只订阅 /api/events 的镇级摘要。
   * @returns {void}
   */
  function connect(fallback = false) {
    close()
    if (document.hidden) return
    if (!window.EventSource || !EventSource.prototype.addEventListener) {
      api('/api/state')
        .then(({ towns }) => occupancy(towns))
        .catch(() => {})
      retry = setTimeout(connect, 18000)
      return
    }
    const mode = fallback ? 'events' : 'people'
    const s = (stream = new EventSource(mode === 'people' ? '/api/people?town=' + town() : '/api/events'))
    // 关闭连接后，旧流的事件仍可能排在浏览器任务队列中，不能让它覆盖新镇的状态。
    s.onmessage = (e) => {
      if (stream === s) occupancy(JSON.parse(e.data).towns)
    }
    s.onerror = () => {
      if (s !== stream) return
      close()
      if (mode === 'people') connect(true)
      else retry = setTimeout(connect, 12000 + Math.random() * 4000)
    }
    if (mode === 'events') {
      retry = setTimeout(connect, 24000 + Math.random() * 6000)
      return
    }
    s.addEventListener('hello', (e) => {
      if (s !== stream) return
      const hello = JSON.parse(e.data)
      reset()
      token = hello.token
      engine()?.resetPeople(hello.id)
      chat?.connection(hello.id)
      status()
      report()
      interval = setInterval(report, 200)
    })
    s.addEventListener('people', (e) => {
      if (s !== stream) return
      engine()?.receive(JSON.parse(e.data))
      status()
    })
    s.addEventListener('fireworks', (e) => {
      if (s === stream) engine()?.fireEvent(JSON.parse(e.data))
    })
    s.addEventListener('snow', (e) => {
      if (s === stream) engine()?.snowEvent(JSON.parse(e.data))
    })
    s.addEventListener('gift', (e) => {
      if (s === stream) receive(JSON.parse(e.data))
    })
    s.addEventListener('chatHistory', (e) => {
      if (s === stream) chat?.history(JSON.parse(e.data))
    })
    s.addEventListener('chat', (e) => {
      if (s === stream) chat?.receive(JSON.parse(e.data))
    })
  }
  /** 短暂切换标签页时保留连接，连续隐藏 30 秒后再离场。 */
  function visibility() {
    clearTimeout(hideTimer)
    if (document.hidden) hideTimer = setTimeout(close, 30000)
    else if (!stream) connect()
  }
  window.addEventListener('pagehide', close)
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) connect()
  })
  /**
   * 在街头动作前补报最近的位置，降低服务端按旧坐标判断投掷起点的概率。
   * @param {'snow'|'fireworks'} path 街头动作端点。
   * @param {object} [data] 玩雪动作及其参数，点火时可以省略。
   * @returns {Promise<object|undefined>} 雪球库存等状态，烟花结果由事件流通知。
   * @throws {Error} 连接未就绪、切换了小镇或服务端拒绝动作。
   */
  async function streetAction(path, data) {
    const current = token
    if (!current) throw Error(tr('小镇还在重连，请稍后再试。'))
    if (Date.now() - stamp > 135 || last.includes('"away"')) await report()
    if (current !== token) throw Error(tr('连接已切换，请再试一次。'))
    return api('/api/people/' + path, 'POST', { token, ...data })
  }
  return {
    connect,
    visibility,
    chat(text) {
      if (!token) throw Error(tr('小镇还在重连，请稍后再试。'))
      return api('/api/people/chat', 'POST', { token, text })
    },
    snow: (data) => streetAction('snow', data),
    fire: () => streetAction('fireworks'),
    /**
     * 向同镇旅人赠礼，距离和手作库存由服务端核对。
     * @param {string} to 收礼人本次连接的旅人编号。
     * @param {number} gift 礼物类型编号。
     * @param {number} [treatId] 自制点心在库存中的编号。
     * @returns {Promise<void>} 请求成功后由接收方的事件流展示礼物。
     * @throws {Error} 连接中断、目标不可达或礼物已用完。
     */
    send(to, gift, treatId) {
      if (!token) throw Error(tr('等小镇重新连上后再送吧。'))
      return api('/api/people/gift', 'POST', { token, to, gift, treatId })
    },
  }
}
