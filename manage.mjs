/** @file 小屋管理命令行。列出入住状态或通过预览确认退房，仅操作 DATA_DIR 下已有的数据库。 */

import { DatabaseSync } from 'node:sqlite'
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { statSync } from 'node:fs'

const towns = ['雪峰镇', '霞谷镇', '松岭镇']
const houses = ['松针小屋', '鹿角旅店', '石泉木屋', '雪绒花舍', '林间旅舍', '雪橇小屋']
const usage = `用法（先设置 DATA_DIR 为现有的数据目录）
  node manage.mjs list
  node manage.mjs release <镇编号 0–2> <房编号 0–23>
  node manage.mjs release <镇编号> <房编号> --confirm <预览确认码>`

/**
 * 可直接展示给操作者的参数或房态错误。其他异常只显示通用提示。
 * @author Alpenlicht contributors
 * @since 1.0.0（2026-12-24）
 */
class UsageError extends Error {}
/**
 * 将内部编号转换为和游戏一致的门牌。
 * @param {number} town 小镇编号，范围 0 至 2。
 * @param {number} room 房间编号，范围 0 至 23。
 * @returns {string} 小镇、楼名和门牌。
 */
function address(town, room) {
  return towns[town] + ' · ' + houses[Math.floor(room / 4)] + ' · ' + [201, 202, 101, 102][room % 4] + ' 室'
}
/**
 * 按预留截止时间判断显示状态，不触发过期清理。
 * @param {object} [record] 房间记录，expires 为毫秒时间戳或已点灯时的 null。
 * @returns {string} 当前状态文案。
 */
function status(record) {
  if (!record) return '空房'
  if (record.expires === null) return '已点亮'
  return record.expires <= Date.now() ? '预留已到期' : '布置中'
}
/**
 * 列出全部房间，省略住户标识、布置和留言。
 * @param {DatabaseSync} db 已打开的数据库连接。
 * @returns {void}
 */
function list(db) {
  const all = db.prepare('SELECT town,room,expires FROM homes ORDER BY town,room').all()
  const rooms = new Map(all.map((r) => [24 * r.town + r.room, r]))
  console.log('镇编号\t房编号\t地址\t状态')
  for (let t = 0; t < towns.length; t++)
    for (let r = 0; r < 24; r++) {
      console.log([t, r, address(t, r), status(rooms.get(t * 24 + r))].join('\t'))
    }
}

/**
 * 按地址预览或执行退房。确认码绑定预览时的行、房主与预留状态，防止误删刚换住户的房间。
 * @param {DatabaseSync} db 已打开的数据库连接。
 * @param {number} town 小镇编号。
 * @param {number} room 房间编号。
 * @param {string} [confirmation] 预览输出的确认码，省略时只读。
 * @returns {void}
 * @throws {UsageError} 目标空置、确认码失效或删除行数异常。
 */
function release(db, town, room, confirmation) {
  // 确认退房时先取得写锁，再检查当前占用，保证核对和删除在同一事务内完成。
  if (confirmation) db.exec('BEGIN IMMEDIATE')
  try {
    const record = db.prepare('SELECT rowid,owner,expires FROM homes WHERE town=? AND room=?').get(town, room)
    const label = address(town, room)
    if (!record) throw new UsageError(label + ' 当前为空房，未删除任何内容。')
    const code = createHash('sha256')
      .update(JSON.stringify(['release', town, room, record.rowid, record.owner, record.expires]))
      .digest('hex')
      .slice(0, 12)
    if (!confirmation) {
      console.log('仅预览，未执行删除。' + label + '（' + status(record) + '）')
      console.log('确认后将释放该房间，永久删除屋内布置、照片及房主收到和写下的留言。')
      console.log('核对地址后，在同一数据目录下执行以下命令。')
      console.log('node manage.mjs release ' + town + ' ' + room + ' --confirm ' + code)
      return
    }
    if (confirmation !== code) throw new UsageError('确认码不匹配或占用已变化。未删除任何内容，请重新预览。')
    // 与网页退房保持一致。外键级联删除布置及收到的留言，发到别人家的留言需单独清理。
    db.prepare('DELETE FROM notes WHERE author=?').run(record.owner)
    const deleted = db
      .prepare('DELETE FROM homes WHERE town=? AND room=? AND owner=?')
      .run(town, room, record.owner)
    if (deleted.changes !== 1) throw new UsageError('房间占用已变化，请重新预览。')
    db.exec('COMMIT')
    console.log('已退房并删除相关内容。' + label + '。请刷新小镇查看。')
  } catch (err) {
    if (confirmation && db.isTransaction) db.exec('ROLLBACK')
    throw err
  }
}

/**
 * 校验参数并按操作类型选择数据库打开模式。
 * @param {string[]} args 已移除 Node 和脚本路径的参数列表。
 * @returns {void}
 * @throws {UsageError} 参数错误、未指定数据目录或数据库不存在。
 */
function main(args) {
  const [action, town, room, flag, code] = args
  const listing = action === 'list' && args.length === 1
  const releasing =
    action === 'release' &&
    /^[012]$/.test(town) &&
    /^([0-9]|1[0-9]|2[0-3])$/.test(room) &&
    (args.length === 3 || (args.length === 5 && flag === '--confirm' && /^[a-f0-9]{12}$/.test(code)))
  if (!listing && !releasing) throw new UsageError(usage)
  if (!process.env.DATA_DIR) throw new UsageError('请设置 DATA_DIR，指向现有的数据库目录。')
  const path = join(process.env.DATA_DIR, 'village.sqlite')
  if (!statSync(path, { throwIfNoEntry: false })?.isFile())
    throw new UsageError('DATA_DIR 中找不到已有的 village.sqlite。')
  // 即使文件在检查之后被移动，rw 模式也不会意外创建空数据库。
  const uri = pathToFileURL(path).href + (code ? '?mode=rw' : '?mode=ro')
  const db = new DatabaseSync(uri, { readOnly: !code })
  try {
    db.exec('PRAGMA busy_timeout=2500; PRAGMA foreign_keys=ON; PRAGMA trusted_schema=OFF')
    if (listing) list(db)
    else release(db, Number(town), Number(room), code)
  } finally {
    db.close()
  }
}

try {
  main(process.argv.slice(2))
} catch (err) {
  console.error(
    err instanceof UsageError ? err.message : '操作失败，请检查 DATA_DIR、文件权限、数据库格式和写锁。'
  )
  process.exitCode = 1
}
