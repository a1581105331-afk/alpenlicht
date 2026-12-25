/** @file 浏览器不支持 Canvas 原生 WebP 编码时，按需加载本地 WASM 编码器。 */
import { t } from '../i18n.js'

import init from '@jsquash/webp/codec/enc/webp_enc.js'
import wasmBinary from '@jsquash/webp/codec/enc/webp_enc.wasm'
import { defaultOptions } from '@jsquash/webp/meta.js'
let loading

/**
 * 复用首次加载的编解码器实例，只将压缩后的图片交给房间编辑器。
 * @param {ImageData} image 缩放后的像素数据，宽高以像素计。
 * @param {number} quality 质量系数，范围 0 至 1。
 * @returns {Promise<string>} WebP 数据地址，超过 48 KiB 时返回空串供调用方降低质量。
 * @throws {Error} 编码器初始化或压缩失败时拒绝 Promise。
 */
export async function encode({ data, width, height }, quality) {
  const lib = await (loading ??= init({ wasmBinary, noInitialRun: true }))
  const out = lib.encode(data, width, height, { ...defaultOptions, quality: Math.round(quality * 100) })
  if (!out)
    throw new Error(
      t(
        '这张照片无法压缩，请换一张。',
        'Can’t compress this photo. Choose another.',
        'Dieses Foto lässt sich nicht komprimieren. Wähle ein anderes.',
        'Compression impossible. Choisis une autre photo.',
        'Impossibile comprimere la foto. Scegline un’altra.'
      )
    )
  if (out.byteLength > 48 * 1024) return ''
  let str = ''
  for (let i = 0; i < out.length; i += 8192) str += String.fromCharCode(...out.subarray(i, i + 8192))
  return 'data:image/webp;base64,' + btoa(str)
}
