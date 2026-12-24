/** @file 小屋图片存储。按 WebP 内容去重，用房主与图片的引用关系回收闲置数据。 */

import { createHash } from 'node:crypto'

const prefix = 'data:image/webp;base64,'
const marker = Buffer.from('"src":')

/**
 * 初始化图片表和回收触发器，将已有房间中的内嵌 WebP 转成引用。
 * @param {import("node:sqlite").DatabaseSync} db 已创建 homes、interiors 并启用外键的数据库连接。
 * @returns {{pack: (owner: string, objects: object[]) => string, unpack: (owner: string, objectsBlob?: Uint8Array) => (Buffer | undefined)}} 共用该连接的存取方法。
 * @throws {Error} 建表或旧数据迁移失败，迁移错误会回滚到保存点。
 */
export function imageStore(db) {
  // 保存布置会替换 interiors 行，因此引用挂在 homes 上，管理工具退房也能触发回收。
  db.exec(`CREATE TABLE IF NOT EXISTS images(
      id INTEGER PRIMARY KEY, digest BLOB NOT NULL UNIQUE, webp BLOB NOT NULL
    );
    CREATE TABLE IF NOT EXISTS image_refs(
      owner TEXT NOT NULL REFERENCES homes(owner) ON DELETE CASCADE,
      image INTEGER NOT NULL REFERENCES images(id),
      PRIMARY KEY(owner,image)
    ) WITHOUT ROWID;
    CREATE INDEX IF NOT EXISTS image_users ON image_refs(image);
    CREATE TRIGGER IF NOT EXISTS collect_image AFTER DELETE ON image_refs
    WHEN NOT EXISTS(SELECT 1 FROM image_refs WHERE image=OLD.image)
    BEGIN
      DELETE FROM images WHERE id=OLD.image;
    END;`)

  const lookup = db.prepare('SELECT id FROM images WHERE digest=?')
  const add = db.prepare('INSERT INTO images(digest,webp) VALUES(?,?)')
  const linked = db.prepare('SELECT image FROM image_refs WHERE owner=?')
  const link = db.prepare('INSERT INTO image_refs(owner,image) VALUES(?,?)')
  const unlink = db.prepare('DELETE FROM image_refs WHERE owner=? AND image=?')
  const contents = db.prepare(`SELECT i.id,i.webp FROM image_refs r
    JOIN images i ON i.id=r.image WHERE r.owner=?`)

  /**
   * 在保存布置的事务中把图片地址替换为数字编号。先建立新引用，再移除旧引用。
   * @param {string} owner 持久房主标识。
   * @param {object[]} objects 已通过服务端校验的摆件列表。
   * @returns {string} 可写入 interiors.objects 的紧凑 JSON。
   * @throws {Error} 图片前缀异常或 SQL 操作失败。
   */
  function pack(owner, objects) {
    const before = new Set(linked.all(owner).map((r) => r.image))
    const after = new Set()
    const packed = objects.map((obj) => {
      if (obj.src === undefined) return obj
      if (!obj.src.startsWith(prefix)) throw new Error('Expected a WebP data URI')
      const bytes = Buffer.from(obj.src.slice(prefix.length), 'base64')
      const digest = createHash('sha256').update(bytes).digest()
      const id = lookup.get(digest)?.id ?? add.run(digest, bytes).lastInsertRowid
      if (!before.has(id) && !after.has(id)) link.run(owner, id)
      after.add(id)
      return { ...obj, src: id }
    })
    for (const id of before) if (!after.has(id)) unlink.run(owner, id)
    return JSON.stringify(packed)
  }

  /**
   * 按房主的引用表还原图片，保留未迁移的内嵌地址。
   * @param {string} owner 持久房主标识。
   * @param {Uint8Array} [objectsBlob] 从 SQLite 读取的摆件 JSON 字节。
   * @returns {Buffer | undefined} 可写入响应的 JSON 字节，未布置时原样返回空值。
   * @throws {Error} 摆件引用的图片不属于该房间或图片已丢失。
   */
  function unpack(owner, objectsBlob) {
    if (objectsBlob == null) return objectsBlob
    const bytes = Buffer.from(objectsBlob.buffer, objectsBlob.byteOffset, objectsBlob.byteLength)
    if (!bytes.includes(marker)) return bytes
    const photos = new Map()
    for (const { id, webp } of contents.all(owner)) {
      photos.set(id, prefix + Buffer.from(webp.buffer, webp.byteOffset, webp.byteLength).toString('base64'))
    }
    // 只展开 pack 生成的数字引用。贺卡正文里的引号经过 JSON 转义，不会被替换。
    const json = bytes.toString().replace(/"src":(\d+)(?=[,}])/g, (_, id) => {
      const src = photos.get(Number(id))
      if (!src) throw new Error('Missing room image')
      return '"src":"' + src + '"'
    })
    return Buffer.from(json)
  }

  // 逐间读取旧布置以控制内存峰值。成功迁移的图片不再含前缀，下次启动自然跳过。
  const legacy = db.prepare('SELECT owner FROM interiors WHERE instr(objects,?)>0')
  const read = db.prepare('SELECT objects FROM interiors WHERE owner=?')
  const write = db.prepare('UPDATE interiors SET objects=? WHERE owner=?')
  db.exec('SAVEPOINT migrate_images')
  try {
    for (const { owner } of legacy.all(prefix)) {
      const objects = JSON.parse(read.get(owner).objects)
      if (!Array.isArray(objects)) continue
      const uploads = objects.filter((o) => o?.src !== undefined)
      if (
        !uploads.length ||
        !uploads.every(
          ({ src }) =>
            typeof src === 'string' &&
            src.startsWith(prefix) &&
            Buffer.from(src.slice(prefix.length), 'base64').toString('base64') === src.slice(prefix.length)
        )
      )
        continue
      write.run(pack(owner, objects), owner)
    }
    db.exec('RELEASE migrate_images')
  } catch (err) {
    db.exec('ROLLBACK TO migrate_images; RELEASE migrate_images')
    throw err
  }
  return { pack, unpack }
}
