/** @file 排位赛重放与排行榜。成绩由服务端根据共享物理规则计算，每镇保留最多 100 条个人最好成绩。 */

import { createRace, MAX_STEPS, MAX_BUTTONS, HZ } from '../src/shared/ski.js'
import { fail, valid } from './validation.mjs'

/**
 * 用固定步长重放压缩后的控制序列。客户端仅提供操作，赛事计时由模拟器确定。
 * @param {object} run 本次比赛记录。
 * @param {number} run.town 已校验的小镇编号。
 * @param {number[][]} run.inputs 每段依次为转向百分比、按键位掩码与持续帧数。
 * @returns {{score: number, trick: number, gates: number, ms: number}} 总分、特技分、过门数和完赛毫秒数。
 * @throws {Error} 输入非法、帧数不匹配或比赛未达到排位条件。
 */
export function replay({ town, inputs }) {
  valid(Array.isArray(inputs) && inputs.length > 0 && inputs.length <= MAX_STEPS)
  const race = createRace(town)
  let state,
    frames = 0
  for (const input of inputs) {
    valid(Array.isArray(input) && input.length === 3)
    const [axis, buttons, repeats] = input
    valid(
      Number.isInteger(axis) &&
        Math.abs(axis) <= 100 &&
        Number.isInteger(buttons) &&
        buttons >= 0 &&
        buttons <= MAX_BUTTONS &&
        Number.isInteger(repeats) &&
        repeats >= 1 &&
        repeats <= MAX_STEPS - frames
    )
    frames += repeats
    valid(!state?.finished)
    state = race.step(repeats / HZ, axis / 100, buttons)
  }
  // 记录包含开赛前的三秒倒计时，完赛用时不包含这部分帧数。
  if (state.finished) valid(Math.round(state.elapsed * HZ) + 3 * HZ === frames)
  if (!state.qualified) fail(400, 'unfinished', '需要完成比赛、达到过门要求并落稳一次特技。')
  const { score, trick, gates, elapsed } = state
  return { score, trick, gates, ms: Math.round(elapsed * 1000) }
}

/**
 * 初始化排名表并创建读写函数。提交成绩时在同一事务中比较个人纪录和淘汰末位。
 * @param {import("node:sqlite").DatabaseSync} db 小镇数据库连接。
 * @param {Function} transaction 执行同步写事务的函数。
 * @param {(value: string) => string} digest 为会话派生分镇化名的摘要函数。
 * @returns {function(number, string, object=): object} 按小镇、会话摘要和可选重放结果返回前十名及个人名次。
 */
export function openScores(db, transaction, digest) {
  db.exec(`CREATE TABLE IF NOT EXISTS ski_downhill_v2(
    id INTEGER PRIMARY KEY, town INTEGER NOT NULL CHECK(town BETWEEN 0 AND 2),
    racer TEXT NOT NULL, score INTEGER NOT NULL, trick INTEGER NOT NULL,
    gates INTEGER NOT NULL, ms INTEGER NOT NULL, UNIQUE(town,racer)
  )`)
  const board = db.prepare(`SELECT id,racer,score,trick,gates,ms FROM ski_downhill_v2 WHERE town=?
    ORDER BY score DESC,trick DESC,ms,id`)
  const save = db.prepare(`INSERT OR REPLACE INTO ski_downhill_v2(town,racer,score,trick,gates,ms)
    VALUES(?,?,?,?,?,?)`)
  const drop = db.prepare('DELETE FROM ski_downhill_v2 WHERE id=?')
  const animals = ['雪狐', '松鼠', '白熊', '冬鹿', '雪兔', '山雀', '海豹', '企鹅']
  /**
   * 生成公开榜单条目，避免下发完整的参赛者标识。
   * @param {object} row 排行榜记录。
   * @returns {object} 参赛化名及成绩。
   */
  function entry({ racer, score, trick, gates, ms }) {
    const name = animals[parseInt(racer[0], 16) % animals.length] + '·' + racer.slice(1, 6).toUpperCase()
    return { name, score, trick, gates, ms }
  }
  /**
   * 总分相同时先比较特技分，再比较用时。完全相同则保留原纪录。
   * @param {object} a 新成绩。
   * @param {object} b 个人纪录或入榜门槛。
   * @returns {boolean} 是否可替换原成绩。
   */
  function better(a, b) {
    return (
      a.score > b.score ||
      (a.score === b.score && (a.trick > b.trick || (a.trick === b.trick && a.ms < b.ms)))
    )
  }
  return (town, sessionHash, result) => {
    // 排名绑定当前浏览器会话与小镇。找回房间不会合并不同设备的成绩。
    const racer = digest('ski:' + town + ':' + sessionHash)
    function read() {
      let rows = board.all(town),
        best = false
      if (result) {
        const previous = rows.find((row) => row.racer === racer)
        const cutoff = previous || (rows.length === 100 && rows.at(-1))
        if (!cutoff || better(result, cutoff)) {
          best = true
          save.run(town, racer, result.score, result.trick, result.gates, result.ms)
          rows = board.all(town)
          if (rows.length > 100) drop.run(rows.pop().id)
        }
      }
      const index = rows.findIndex((row) => row.racer === racer)
      const me = index < 0 ? null : { rank: index + 1, ...entry(rows[index]) }
      const data = { scores: rows.slice(0, 10).map(entry), me }
      if (result) Object.assign(data, { best, result: entry({ racer, ...result }) })
      return data
    }
    return result ? transaction(read) : read()
  }
}
