/** @file 小镇 SQLite 存储。以房主标识关联布置、设备、钥匙与礼物，搬家仅修改地址。 */

import { createHash, randomBytes, randomInt } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { RoomResponse } from './http.mjs'
import { imageStore } from './images.mjs'
import { openScores } from './scores.mjs'
import { decorations, fail, fields, text, valid } from './validation.mjs'

/**
 * 为会话、备用钥匙及分镇排名生成稳定摘要。
 * @param {string} value 业务调用方提供的原始值或带用途前缀的值。
 * @returns {string} 小写十六进制 SHA-256 摘要。
 */
export const digest = (value) => createHash('sha256').update(value).digest('hex')
/**
 * 备用钥匙忽略大小写，单独加前缀以区分其他摘要用途。
 * @param {string} key 32 位十六进制钥匙。
 * @returns {string} 可持久化的钥匙摘要。
 */
const hashKey = (key) => digest('alpen-recovery:' + key.toLowerCase())

// 每镇 6 栋住宅，每栋 4 个房间。首次保存后解除 30 分钟预留期限。
const CAPACITY = 24
const HOLD = 30 * 60_000

/**
 * 打开小镇数据库并初始化房间、图片及榜单。服务实例关闭时调用返回对象的 close。
 * @param {string} dir 数据目录，首次启动时自动创建。
 * @returns {object} 与该 SQLite 连接绑定的房态、布置、设备、互动及计分操作。
 * @throws {Error} 数据目录不可用、打开数据库或初始化表结构失败。
 */
export function openStore(dir) {
  mkdirSync(dir, { recursive: true, mode: 0o700 })
  const db = new DatabaseSync(join(dir, 'village.sqlite'))
  db.exec(`PRAGMA auto_vacuum=FULL;
    PRAGMA journal_mode=WAL;
    PRAGMA wal_autocheckpoint=96;
    PRAGMA journal_size_limit=393216;
    PRAGMA temp_store=MEMORY;
    PRAGMA foreign_keys=ON;
    PRAGMA busy_timeout=1500;
    PRAGMA cache_size=-2048;
    PRAGMA synchronous=NORMAL;
    CREATE TABLE IF NOT EXISTS homes(
      owner TEXT PRIMARY KEY, town INTEGER NOT NULL CHECK(town BETWEEN 0 AND 2),
      room INTEGER NOT NULL CHECK(room BETWEEN 0 AND 23), expires INTEGER,
      UNIQUE(town,room)
    );
    CREATE TABLE IF NOT EXISTS home_keys(
      owner TEXT PRIMARY KEY REFERENCES homes(owner) ON DELETE CASCADE,
      key_hash TEXT NOT NULL UNIQUE
    );
    CREATE TABLE IF NOT EXISTS home_sessions(
      id INTEGER PRIMARY KEY,
      session_hash TEXT NOT NULL UNIQUE,
      owner TEXT NOT NULL REFERENCES homes(owner) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS sessions_by_owner ON home_sessions(owner,id);
    CREATE TABLE IF NOT EXISTS interiors(
      owner TEXT PRIMARY KEY REFERENCES homes(owner) ON DELETE CASCADE,
      theme INTEGER NOT NULL, objects TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS treats(
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner TEXT NOT NULL REFERENCES homes(owner) ON DELETE CASCADE,
      gift INTEGER NOT NULL, color INTEGER NOT NULL, pattern INTEGER NOT NULL, mark TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS treats_by_owner ON treats(owner,id);
    CREATE TABLE IF NOT EXISTS notes(
      id INTEGER PRIMARY KEY, host TEXT NOT NULL REFERENCES homes(owner) ON DELETE CASCADE,
      author TEXT NOT NULL, body TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS by_host ON notes(host,id);`)
  const images = imageStore(db)
  const sql = (str) => db.prepare(str)
  const all = sql('SELECT town,room,expires FROM homes ORDER BY town,room')
  const find = sql('SELECT owner,expires FROM homes WHERE town=? AND room=?')
  const mine = sql('SELECT town,room,expires FROM homes WHERE owner=?')
  const lookupSession = sql('SELECT owner FROM home_sessions WHERE session_hash=?')
  const lookupKey = sql('SELECT owner FROM home_keys WHERE key_hash=?')
  const keyStatus = sql('SELECT 1 FROM home_keys WHERE owner=?')
  const setKey = sql(`INSERT INTO home_keys(owner,key_hash) VALUES(?,?)
    ON CONFLICT(owner) DO UPDATE SET key_hash=excluded.key_hash`)
  const bindSession = sql('INSERT INTO home_sessions(session_hash,owner) VALUES(?,?)')
  const trimSessions = sql(`DELETE FROM home_sessions WHERE id IN (
    SELECT id FROM home_sessions WHERE owner=? ORDER BY id DESC LIMIT -1 OFFSET 12
  )`)
  const insert = sql('INSERT INTO homes VALUES(?,?,?,?)')
  const move = sql('UPDATE homes SET town=?,room=? WHERE owner=?')
  const light = sql('UPDATE homes SET expires=NULL WHERE owner=?')
  const save = sql('INSERT OR REPLACE INTO interiors VALUES(?,?,?)')
  // 表内只保存图片引用。按字节读取摆件，在需要完整布置时再展开照片。
  const inside = sql('SELECT theme,CAST(objects AS BLOB) AS objects FROM interiors WHERE owner=?')
  const erase = sql('DELETE FROM homes WHERE owner=?')
  const wipe = sql('DELETE FROM notes WHERE author=?')
  const expire = sql('DELETE FROM homes WHERE expires<=?')
  const list = sql('SELECT id,body FROM notes WHERE host=? ORDER BY id')
  const post = sql('INSERT INTO notes(host,author,body) VALUES(?,?,?)')
  const remove = sql('DELETE FROM notes WHERE id=?')
  const inventory = sql('SELECT id,gift,color,pattern,mark FROM treats WHERE owner=? ORDER BY id')
  const bake = sql('INSERT INTO treats(owner,gift,color,pattern,mark) VALUES(?,?,?,?,?)')
  const use = sql('DELETE FROM treats WHERE owner=? AND id=? AND gift=? RETURNING gift,color,pattern,mark')
  /**
   * 生成所有小镇的房态快照，不读取布置或住户身份。
   * @returns {Array<{busy: number[], lit: number[]}>} 按镇编号排列的占用和已点灯房间编号。
   */
  function towns() {
    const out = Array.from({ length: 3 }, () => ({ busy: [], lit: [] }))
    for (const { town, room, expires } of all.all()) {
      out[town].busy.push(room)
      if (expires === null) out[town].lit.push(room)
    }
    return out
  }
  /**
   * 为屋主状态或串门请求装配包含图片的房间响应。
   * @param {string} owner 目标房主标识。
   * @param {object} fields 地址或留言等元数据。
   * @param {object[]} [villages] 获取完整住户状态时附带的小镇摘要。
   * @returns {RoomResponse} 交给 HTTP 层分段发送的数据。
   */
  function interior(owner, fields, villages) {
    const row = inside.get(owner)
    return new RoomResponse(
      { ...fields, theme: row?.theme ?? 0 },
      images.unpack(owner, row?.objects),
      villages
    )
  }
  /**
   * 读取房态。首页使用摘要，避免每次刷新都传输全部照片。
   * @param {string} owner 已解析的访客或房主标识。
   * @param {boolean} [brief=false] 是否省略房间布置。
   * @returns {object} 含 towns 和 me 的状态或相应的分段响应，未入住时 me 为 null。
   */
  function state(owner, brief = false) {
    const h = mine.get(owner)
    const me = h ? { home: h.town, room: h.room, lit: h.expires === null } : null
    if (!me || brief) return { towns: towns(), me }
    return interior(owner, me, towns())
  }
  /**
   * 先申请写锁再执行业务检查和写入，失败时整批回滚。回调必须同步完成。
   * @template T
   * @param {() => T} fn 不跨越 await 的数据库工作。
   * @returns {T} 提交成功后的回调结果。
   * @throws {Error} 取锁、业务操作或提交失败。
   */
  function transaction(fn) {
    db.exec('BEGIN IMMEDIATE')
    try {
      const result = fn()
      db.exec('COMMIT')
      return result
    } catch (err) {
      db.exec('ROLLBACK')
      throw err
    }
  }
  /**
   * 解析设备对应的房主。首次入住沿用原会话摘要，找回小屋的设备通过绑定表映射。
   * @param {string} sessionHash 当前浏览器的会话摘要。
   * @returns {string} 房主标识或未绑定的会话摘要，是否入住需另查 homes。
   */
  const ownerFor = (sessionHash) => lookupSession.get(sessionHash)?.owner ?? sessionHash
  /**
   * 确认当前标识仍有房间。
   * @param {string} owner 房主标识。
   * @returns {void}
   * @throws {Error} 无房时返回 404。
   */
  function requireHome(owner) {
    if (!mine.get(owner)) fail(404, 'no_room', '请先入住一间小屋。')
  }
  /**
   * 查询房主是否已备份钥匙，不读取或返回钥匙明文。
   * @param {string} owner 房主标识。
   * @returns {boolean} 是否已设置钥匙。
   * @throws {Error} 当前用户尚未入住。
   */
  function hasKey(owner) {
    requireHome(owner)
    return Boolean(keyStatus.get(owner))
  }
  /**
   * 替换旧钥匙的摘要，不解除已有设备绑定。
   * @param {string} owner 房主标识。
   * @returns {{key: string}} 只在本次响应中返回的 32 位新钥匙。
   * @throws {Error} 当前用户尚未入住或写入失败。
   */
  function resetKey(owner) {
    return transaction(() => {
      requireHome(owner)
      const key = randomBytes(16).toString('hex')
      setKey.run(owner, hashKey(key))
      return { key }
    })
  }
  /**
   * 验证钥匙并将新会话绑定到原房主，最多保留最近 12 条附加绑定。调用方须在提交后再签发新 Cookie。
   * @param {string} sessionHash 当前会话摘要，用于防止覆盖已有小屋。
   * @param {{key: string}} body 找回请求。
   * @param {string} nextHash 新生成会话的摘要。
   * @returns {object} 原房主的摘要状态。
   * @throws {Error} 钥匙无效或当前设备已经入住。
   */
  function recover(sessionHash, body, nextHash) {
    fields(body, ['key'])
    if (typeof body.key !== 'string' || !/^[a-fA-F0-9]{32}$/.test(body.key)) {
      fail(400, 'invalid_key', '请输入完整的 32 位备用钥匙。')
    }
    return transaction(() => {
      if (mine.get(ownerFor(sessionHash))) fail(409, 'already_housed', '当前浏览器已有小屋，不能覆盖。')
      const record = lookupKey.get(hashKey(body.key))
      if (!record) fail(403, 'invalid_key', '备用钥匙不正确或已经失效。')
      bindSession.run(nextHash, record.owner)
      trimSessions.run(record.owner)
      return state(record.owner, true)
    })
  }
  /**
   * 在事务内随机分配空房。搬家保留原房主及预留状态，目标已满则保留原地址。
   * @param {string} owner 当前会话对应的房主标识。
   * @param {{town: number, house?: number, move?: boolean}} body 目标镇、可选楼号和搬家确认标识。
   * @param {number} now 用于计算新房预留期限的毫秒时间戳。
   * @returns {boolean} 占用是否发生变化，重复入住同一目标时返回 false。
   * @throws {Error} 目标无效、未确认搬家或目标已住满。
   */
  function assign(owner, body, now) {
    fields(body, ['town', 'move', 'house'])
    const slot = body.house
    valid(slot === undefined || (Number.isInteger(slot) && slot >= 0 && slot < 6))
    valid([0, 1, 2].includes(body.town) && (body.move === undefined || typeof body.move === 'boolean'))
    return transaction(() => {
      const old = mine.get(owner)
      if (old?.town === body.town && (slot === undefined || Math.floor(old.room / 4) === slot)) return false
      if (old && !body.move) fail(409, 'move_required', '请先确认搬家。')
      const busy = towns()[body.town].busy
      const free = Array.from({ length: CAPACITY }, (_, i) => i).filter(
        (i) => !busy.includes(i) && (slot === undefined || Math.floor(i / 4) === slot)
      )
      if (!free.length && slot !== undefined) fail(409, 'house_full', '这栋刚好住满了，看看其他小屋吧。')
      if (!free.length) fail(409, 'full', '这里已住满，原来的家会保留。')
      const room = free[randomInt(free.length)]
      if (old) move.run(body.town, room, owner)
      else insert.run(owner, body.town, room, now + HOLD)
      return true
    })
  }
  /**
   * 校验摆件后，在同一事务中更新图片引用、保存布置并解除预留期限。
   * @param {string} owner 房主标识。
   * @param {object} body 主题、摆件和点灯标识。
   * @returns {void}
   * @throws {Error} 房间已失效、布置非法或数据库写入失败。
   */
  function publish(owner, body) {
    if (!mine.get(owner)) fail(404, 'no_room', '房间未分配或预留已过期，请重新入住。')
    const objects = decorations(body)
    transaction(() => {
      save.run(owner, body.theme, images.pack(owner, objects))
      light.run(owner)
    })
  }
  /**
   * 查询礼物篮或制作一份手作，制作后按入篮顺序返回最新库存。
   * @param {string} owner 房主标识。
   * @param {object} [body] 礼物种类、配色、图案与可选印字，省略时只查询。
   * @returns {{treats: object[]}} 未送出的手作。
   * @throws {Error} 制作参数不符、未点灯或库存达到 12 份。
   */
  function treats(owner, body) {
    if (body === undefined) return { treats: inventory.all(owner) }
    fields(body, ['gift', 'color', 'pattern', 'mark'])
    const { gift, color, pattern, mark = '' } = body
    valid(
      [0, 1].includes(gift) &&
        [0, 1, 2, 3, 4].includes(color) &&
        [0, 1, 2, 3].includes(pattern) &&
        typeof mark === 'string' &&
        /^[A-Za-z0-9\p{Unified_Ideograph}]?$/u.test(mark)
    )
    return transaction(() => {
      if (mine.get(owner)?.expires !== null) fail(403, 'not_lit', '请先布置小屋并点灯。')
      if (inventory.all(owner).length >= 12) fail(409, 'basket_full', '礼物篮已满，先送几份给朋友吧。')
      bake.run(owner, gift, color, pattern, mark)
      return { treats: inventory.all(owner) }
    })
  }
  /**
   * 在扣减手作的事务中同步投递，写入接收方事件流失败则回滚。
   * @param {?string} owner 赠送者的房主标识。
   * @param {number} id 手作库存编号。
   * @param {number} gift 礼物种类，须与库存一致。
   * @param {(treat: object) => void} deliver 将手作放入对方事件流的回调。
   * @returns {void}
   * @throws {Error} 库存不存在或投递失败。
   */
  function give(owner, id, gift, deliver) {
    transaction(() => {
      const treat = use.get(owner, id, gift)
      if (!treat) fail(404, 'no_treat', '找不到这份礼物，可能已经送出了。')
      deliver(treat)
    })
  }
  /**
   * 读取布置或管理留言。未点灯的房间仅限屋主访问，删除留言也仅限屋主。
   * @param {string} owner 访问者标识。
   * @param {number} t 小镇编号。
   * @param {number} r 房间编号。
   * @param {string} method GET 访问、POST 留言、DELETE 删除。
   * @param {object} [body] 留言内容，仅 POST 使用。
   * @param {number} [index] 留言列表中的零基位置，仅 DELETE 使用。
   * @returns {object} 房间响应或更新后的留言列表。
   * @throws {Error} 访问受限、目标不存在、留言非法或留言已满。
   */
  function visit(owner, t, r, method, body, index) {
    const host = find.get(t, r)
    if (!host || (host.expires !== null && host.owner !== owner)) fail(404, 'no_room', '这间屋还没亮灯。')
    const id = host.owner
    if (method === 'POST') {
      fields(body, ['text'])
      const value = text(body.text, 42).trim()
      valid(value.length > 0)
      if (list.all(id).length >= 24) fail(409, 'note_limit', '留言已满，请屋主清理。')
      post.run(id, owner, value)
    } else if (method === 'DELETE') {
      if (owner !== id) fail(403, 'owner', '仅屋主可以移除留言。')
      const note = list.all(id)[index]
      if (!note) fail(404, 'no_note', '未找到这条留言。')
      remove.run(note.id)
    }
    const reply = { notes: list.all(id).map((row) => row.body) }
    return method === 'GET' ? interior(id, reply) : reply
  }
  return {
    state,
    towns,
    assign,
    publish,
    visit,
    ownerFor,
    hasKey,
    resetKey,
    recover,
    treats,
    give,
    scores: openScores(db, transaction, digest),
    /**
     * 在同一事务内清除住户发出的留言和住房记录，其他关联内容由外键级联清理。
     * @param {string} owner 房主标识。
     * @returns {number} 释放的房间数。
     */
    leave: (owner) =>
      transaction(() => {
        wipe.run(owner)
        return erase.run(owner).changes
      }),
    /**
     * 清理截止时间已到的预留，已点灯房间的截止时间为 NULL。
     * @param {number} now 当前毫秒时间戳。
     * @returns {number} 释放的房间数。
     */
    expire: (now) => expire.run(now).changes,
    /**
     * 关闭数据库连接。
     * @returns {void}
     */
    close: () => db.close(),
  }
}
