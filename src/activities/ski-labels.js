/** @file 翻译共享滑雪模拟发出的赛段名与动作片段。原始事件仍用于判定与回放。 */

import { messages } from '../i18n.js'

const labels = messages([
  ['峡谷栈桥', 'Gorge bridge', 'Schluchtsteg', 'Pont du canyon', 'Ponte sul canyon'],
  ['断崖双线', 'Cliff fork', 'Klippenweg', 'Bifurcation', 'Bivio sulla rupe'],
  ['钟楼冲刺', 'Tower sprint', 'Turmsprint', 'Sprint final', 'Sprint finale'],
  ['蓝冰陡坡', 'Blue ice', 'Blaues Eis', 'Glace bleue', 'Ghiaccio blu'],
  ['林海出发', 'Forest start', 'Waldstart', 'Départ en forêt', 'Partenza nel bosco'],
  ['完美起跳', 'Perfect takeoff', 'Perfekter Absprung', 'Envol parfait', 'Stacco perfetto'],
  ['蓄力腾空', 'Charged launch', 'Kraftsprung', 'Envol puissant', 'Stacco potente'],
  ['跳台腾空', 'Ramp jump', 'Schanzensprung', 'Saut du tremplin', 'Salto dal trampolino'],
  ['蓄力起跳', 'Power jump', 'Kraftsprung', 'Saut chargé', 'Salto caricato'],
  ['平地起跳', 'Flat jump', 'Sprung aus dem Stand', 'Saut à plat', 'Salto in piano'],
  ['抓板没有松开', 'Held grab too long', 'Grab zu lange gehalten', 'Grab trop long', 'Grab troppo lungo'],
  ['落地失衡', 'Lost balance', 'Gleichgewicht verloren', 'Perte d’équilibre', 'Equilibrio perso'],
  ['左旋', 'Left ', 'Links ', 'Gauche ', 'Sinistra '],
  ['右旋', 'Right ', 'Rechts ', 'Droite ', 'Destra '],
  ['倒滑', 'Switch', 'Rückwärts', 'Arrière', 'Indietro'],
  ['正滑', 'Forward', 'Vorwärts', 'Avant', 'Avanti'],
  ['后空翻', 'Backflip', 'Rückwärtssalto', 'Salto arrière', 'Salto indietro'],
  ['前空翻', 'Front flip', 'Vorwärtssalto', 'Salto avant', 'Salto avanti'],
  ['抓板', 'Grab', 'Grab', 'Grab', 'Grab'],
  ['跃过岩石', 'Rock jump', 'Felssprung', 'Rocher franchi', 'Roccia superata'],
  ['飞越断崖', 'Gap cleared', 'Abgrund geschafft', 'Gouffre franchi', 'Salto nel vuoto'],
  ['重复', 'Repeat', 'Wiederholung', 'Répété', 'Ripetuto'],
  ['稳落', 'Clean', 'Sauber', 'Net', 'Pulito'],
  ['踉跄', 'Wobble', 'Wacklig', 'Instable', 'Incerto'],
  ['近距离连跳', 'Jumps too close', 'Zu kurze Sprungfolge', 'Sauts trop proches', 'Salti ravvicinati'],
  ['平稳落地', 'Clean landing', 'Sichere Landung', 'Belle réception', 'Atterraggio preciso'],
  ['落地踉跄', 'Shaky landing', 'Unsichere Landung', 'Réception instable', 'Atterraggio incerto'],
  ['超过限时', 'Time’s up', 'Zeit abgelaufen', 'Temps écoulé', 'Tempo scaduto'],
  ['滑出栈桥', 'Off the bridge', 'Vom Steg gerutscht', 'Hors du pont', 'Fuori dal ponte'],
  ['撞上护网', 'Hit the net', 'Im Fangnetz', 'Filet heurté', 'Urto con la rete'],
  ['撞上岩石', 'Hit a rock', 'Fels getroffen', 'Rocher heurté', 'Urto con una roccia'],
  ['没能越过断崖', 'Jump too short', 'Sprung zu kurz', 'Saut trop court', 'Salto troppo corto'],
  ['滑入断崖', 'Fell into the gap', 'Abgestürzt', 'Chute dans le vide', 'Caduta nel vuoto'],
  ['精准过门', 'Perfect gate', 'Tor perfekt', 'Porte parfaite', 'Porta perfetta'],
  ['过门', 'Gate', 'Tor', 'Porte', 'Porta'],
  ['漏门', 'Missed gate', 'Tor verpasst', 'Porte manquée', 'Porta mancata'],
  ['连击中断', 'Combo broken', 'Serie beendet', 'Série perdue', 'Serie interrotta'],
])

/**
 * 只接收滑雪模拟的事件文本，不处理玩家昵称。保留动作之间的分隔符、角度与次数。
 * @param {string} value 比赛事件或赛段。
 * @returns {string} 当前语言的文字。
 */
export function skiLabel(value) {
  return value.replace(/\p{Script=Han}+/gu, (key) => labels(key))
}
