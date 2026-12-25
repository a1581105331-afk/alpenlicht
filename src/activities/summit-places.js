/** @file 实景取景器共用的构图、来源和署名。照片单独授权，不随代码转为 MIT。 */
const share = ['CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0/']
const unsplash = ['Unsplash License', 'https://unsplash.com/license']
const pd = ['Public domain', 'https://creativecommons.org/publicdomain/mark/1.0/']

// center 是从原图左上角量起的构图重心。keep 是至少要保留的宽、高占比，
// 在过窄或过宽的屏幕上给照片留边，避免把山尖、列车或倒影切掉。
function place(file, name, local, subject, center, keep, side, light, author, license, url) {
  return {
    file,
    name,
    local,
    subject,
    center,
    keep,
    side,
    light,
    author,
    license: license[0],
    terms: license[1],
    url,
  }
}
export const places = [
  [
    place(
      'zermatt',
      '采尔马特暮色',
      'Zermatt',
      '马特洪峰下的灯火',
      [0.475, 0.302],
      [0.64, 0.59],
      1,
      'blue',
      'Alberto Aristeguieta',
      share,
      'https://commons.wikimedia.org/wiki/File:Matterhorn_at_nightfall.jpg'
    ),
    place(
      'gornergrat',
      '戈尔内格拉特齿轨列车',
      'Gornergrat Bahn',
      '让红色列车斜穿金松林',
      [0.5, 0.49],
      [0.82, 0.89],
      -1,
      'sun',
      'Patryk Hejduk',
      share,
      'https://commons.wikimedia.org/wiki/File:Gornergrat_Railway_with_Matterhorn_view.jpg'
    ),
    place(
      'spiegel',
      '马特洪峰倒影',
      'Matterhorn',
      '湖中的峰尖与星空',
      [0.4, 0.55],
      [0.5, 0.7],
      1,
      'night',
      'Maksym Karmazin',
      share,
      'https://commons.wikimedia.org/wiki/File:Matterhorn_by_the_dawn_of_the_night.jpg'
    ),
  ],
  [
    place(
      'staubbach',
      '劳特布龙嫩瀑布',
      'Lauterbrunnen',
      '星空下的教堂与施陶巴赫瀑布',
      [0.52, 0.56],
      [0.86, 0.5],
      1,
      'night',
      'Joshua Kettle',
      unsplash,
      'https://unsplash.com/photos/a-night-time-view-of-a-village-and-mountains-FEyuZ2OV-Yk'
    ),
    place(
      'scheidegg',
      '小夏戴克山口',
      'Kleine Scheidegg',
      '木屋屋脊与艾格峰北壁',
      [0.49, 0.42],
      [0.56, 0.83],
      1,
      'sun',
      'Barney Goodman',
      unsplash,
      'https://unsplash.com/photos/alpine-hotels-beside-a-ski-slope-with-towering-snow-capped-mountains-bU6FP2dIHcY'
    ),
    place(
      'jungfrau',
      '少女峰日芒',
      'Jungfrau',
      '阳光从雪峰顶端散开',
      [0.46, 0.423],
      [0.58, 0.75],
      -1,
      'frost',
      'Evan Qu',
      unsplash,
      'https://unsplash.com/photos/snow-covered-mountain-under-clear-blue-sky-gavHhTYBi5Y'
    ),
  ],
  [
    place(
      'moritz',
      '圣莫里茨湖',
      'St. Moritz',
      '冰湖畔亮起的第一排灯',
      [0.58, 0.474],
      [0.68, 0.72],
      -1,
      'blue',
      'Alps',
      pd,
      'https://commons.wikimedia.org/wiki/File:StMoritz.jpg'
    ),
    place(
      'bernina',
      '贝尔尼纳铁路',
      'Lej Pitschen',
      '小红车横穿雪原',
      [0.5, 0.497],
      [0.82, 0.68],
      1,
      'frost',
      'Kabelleger / David Gubler',
      pd,
      'https://commons.wikimedia.org/wiki/File:Berninabahn_Lej_Pitschen_im_Winter.jpg'
    ),
    place(
      'muragl',
      '恩加丁湖群',
      'Muottas Muragl',
      '日落时分，沿湖谷望向山口',
      [0.561, 0.59],
      [0.54, 0.81],
      -1,
      'blue',
      'Paradise Chronicle',
      share,
      'https://commons.wikimedia.org/wiki/File:Sunset_from_Muottas_Muragl.jpg'
    ),
  ],
]

/** 将出处连同再取景说明保存在可下载文件的 JPEG 注释段里，画面不叠加水印。 */
export function attribution(p) {
  return [
    p.local + ' / ' + p.author,
    p.url,
    p.license + ' ' + p.terms,
    'Resized WebP. Game photo: reframed, optional 3D foreground. Background adaptation retains the indicated license.',
  ].join('\n')
}

export function creditedJPEG(data, p) {
  const prefix = 'data:image/jpeg;base64,'
  if (!p || !data.startsWith(prefix)) return data
  const raw = atob(data.slice(prefix.length))
  const comment = new TextEncoder().encode(attribution(p))
  const n = comment.length + 2
  return (
    prefix + btoa(raw.slice(0, 2) + String.fromCharCode(255, 254, n >> 8, n & 255, ...comment) + raw.slice(2))
  )
}
