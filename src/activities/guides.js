/** @file 固定雪人向导的位置、造型和路线对话。 */

import { t as tr } from '../i18n.js'

/**
 * 向导不占用真人连接。x、z 是站位，at 为玩家靠近向导时的停靠点，单位米。
 * @type {Object[]}
 */
export const guides = [
  {
    name: tr('小雪', 'Snowy', 'Flöckchen', 'Flocon', 'Fiocco'),
    role: tr('迎宾', 'Greeter', 'Empfang', 'Accueil', 'Accoglienza'),
    x: -1.38,
    z: 17.35,
    at: [-0.18, 20],
    tone: 0xca2930,
    hat: 'wool',
  },
  {
    name: tr('铃铛', 'Jingle', 'Glöckchen', 'Grelot', 'Trillo'),
    role: tr('钟楼', 'Clock tower', 'Uhrturm', 'Clocher', 'Campanile'),
    x: -2.3,
    z: 5,
    at: [0.65, 6.4],
    tone: 0x167258,
    hat: 'top',
  },
  {
    name: tr('糖霜', 'Icing', 'Zuckerfee', 'Glaçage', 'Glassa'),
    role: tr('烘焙师', 'Baker', 'Bäckerei', 'Pâtisserie', 'Pasticceria'),
    x: -33.3,
    z: -9.4,
    at: [-30, -10],
    tone: 0xb7382f,
    hat: 'chef',
  },
  {
    name: tr('栗子', 'Chestnut', 'Kastanie', 'Marron', 'Castagna'),
    role: tr('站长', 'Stationmaster', 'Bahnhof', 'Chef de gare', 'Capostazione'),
    x: 3.9,
    z: 53.65,
    at: [1.35, 52],
    tone: 0x204470,
    hat: 'rail',
  },
  {
    name: tr('雪球', 'Snowball', 'Schneeball', 'Boule de neige', 'Palla di neve'),
    role: tr('滑雪教练', 'Ski coach', 'Skilehrer', 'Moniteur de ski', 'Maestro di sci'),
    x: 2.4,
    z: -38,
    at: [0.1, -35],
    tone: 0xf36524,
    hat: 'ski',
  },
  {
    name: tr('松果', 'Pinecone', 'Zapfen', 'Pomme de pin', 'Pigna'),
    role: tr('花园', 'Garden', 'Garten', 'Jardin', 'Giardino'),
    x: 35.5,
    z: 26,
    at: [32.4, 26],
    tone: 0x8e4d97,
    hat: 'wool',
  },
]

/**
 * 按向导身份、当前镇和点灯状态选择对话。
 * @param {number} i 向导在 guides 中的下标。
 * @param {number} t 小镇编号 0 至 2。
 * @param {Object|null} me 已入住的房间摘要，未入住时为空。
 * @param {string} activity 当前镇的活动名。
 * @param {Function} tile 根据标题、提示和动作指令生成按钮。
 * @returns {string} 可直接放入对话框的文案和按钮 HTML。
 */
export function dialogue(i, t, me, activity, tile) {
  const go = (id, text) =>
    tile(text, tr('跟我走 →', 'Follow me →', 'Folge mir →', 'Suis-moi →', 'Seguimi →'), 'guideTo:' + id)
  const settle = me
    ? tile(
        tr('回我的小屋', 'My chalet', 'Mein Chalet', 'Mon chalet', 'Il mio chalet'),
        tr('回家', 'Go home', 'Nach Hause', 'Rentrer', 'A casa'),
        'home'
      )
    : tile(
        tr('随机入住', 'Surprise me', 'Zufälliges Zimmer', 'Chambre au hasard', 'Stanza a caso'),
        tr(
          '布置并点灯',
          'Decorate and light up',
          'Dekorieren und Licht an',
          'Décorer et illuminer',
          'Decora e illumina'
        ),
        'home'
      )
  const ask = tile(
    tr('找其他雪人', 'Other snowmen', 'Andere Schneemänner', 'Autres bonshommes', 'Altri pupazzi'),
    tr('六位向导', 'Six guides', 'Sechs Begleiter', 'Six guides', 'Sei guide'),
    'guides'
  )
  const sweets = me?.lit
    ? tile(
        tr('回小屋做点心', 'Bake at home', 'Zu Hause backen', 'Pâtisser chez moi', 'Prepara dolci a casa'),
        tr('打开烘焙台', 'Open bakery', 'Backstube öffnen', 'Ouvrir l’atelier', 'Apri il laboratorio'),
        'bake'
      )
    : settle
  const [line, buttons] = [
    [
      tr('欢迎来到', 'Welcome to ', 'Willkommen in ', 'Bienvenue à ', 'Benvenuto a ') +
        [
          tr('雪峰镇', 'Schneespitz', 'Schneespitz', 'Schneespitz', 'Schneespitz'),
          tr('霞谷镇', 'Abendtal', 'Abendtal', 'Abendtal', 'Abendtal'),
          tr('松岭镇', 'Tannenhöhe', 'Tannenhöhe', 'Tannenhöhe', 'Tannenhöhe'),
        ][t] +
        tr('！', '! ', '! ', ' ! ', '! ') +
        (me
          ? tr(
              '想去朋友家串门，还是找个地方玩雪？',
              'Visiting a friend or looking for a spot to play in the snow? ',
              'Möchtest du Freunde besuchen oder im Schnee spielen? ',
              'Tu veux rendre visite à un ami ou jouer dans la neige ? ',
              'Vuoi far visita a un amico o giocare nella neve? '
            )
          : tr(
              '点「随机入住」就有自己的房间了。摆好装饰，记得点亮窗灯。',
              'Pick “Surprise me” to move in. Decorate, then light up your windows. ',
              'Wähle „Zufälliges Zimmer“, richte dein Zimmer ein und schalte das Licht an. ',
              'Choisis « Chambre au hasard », décore-la et allume les lumières. ',
              'Scegli «Stanza a caso», decorala e accendi le luci. '
            )) +
        tr(
          '认准戴围巾的雪人，我们都会带路。',
          'Ask any snowman in a scarf for directions.',
          'Alle Schneemänner mit Schal zeigen dir den Weg.',
          'Les bonshommes de neige à écharpe te guideront.',
          'I pupazzi con la sciarpa ti indicheranno la strada.'
        ),
      settle +
        go(
          1,
          tr(
            '带我去钟楼广场',
            'Clock Tower Square',
            'Zum Uhrturmplatz',
            'Place du clocher',
            'Piazza del campanile'
          )
        ) +
        tile(
          tr('摊开地图', 'Open map', 'Karte öffnen', 'Ouvrir le plan', 'Apri la mappa'),
          tr(
            '逛街和看雪景',
            'Explore the snowy streets',
            'Verschneite Gassen',
            'Balade sous la neige',
            'Passeggia nella neve'
          ),
          'map'
        ) +
        ask,
    ],
    [
      [
        tr(
          '巧克力摊的可可刚煮好。喝一口暖暖手，再看看钟楼上的窗灯。',
          'The cocoa is ready at the chocolate stall. Warm your hands around a cup and watch the windows light up on the clock tower.',
          'Am Schokoladenstand gibt es frischen Kakao. Wärme deine Hände an einer Tasse und schau zu, wie im Uhrturm die Lichter angehen.',
          'Le chocolat chaud est prêt au stand. Réchauffe-toi les mains autour d’une tasse en regardant les fenêtres du clocher s’allumer.',
          'La cioccolata calda è pronta al chiosco. Scaldati le mani con una tazza e guarda accendersi le finestre del campanile.'
        ),
        tr(
          '河灯被急流卷走了！驾船靠近就能捞起，船上最多放三盏。带灯走青桥洞能修船，走金桥洞能拿双倍分。遇到漩涡，朝外划再冲刺。',
          'The rapids swept away the lanterns! Paddle close to collect up to three. With a lantern aboard, take the teal arch for repairs or the gold one for double points. Paddle out of whirlpools, then dash.',
          'Die Strömung reißt die Laternen mit! Paddel nah heran und sammle bis zu drei. Mit Laterne repariert der türkise Bogen dein Boot, der goldene verdoppelt die Punkte. Bei Strudeln erst nach außen paddeln, dann beschleunigen.',
          'Les rapides emportent les lanternes ! Approche-toi pour en récupérer trois au maximum. Avec une lanterne, passe sous l’arche turquoise pour réparer ou sous la dorée pour doubler les points. Dans un tourbillon, rame vers l’extérieur puis accélère.',
          'Le rapide trascinano le lanterne! Avvicinati per raccoglierne fino a tre. Con una lanterna a bordo, passa sotto l’arco turchese per riparare la barca o sotto quello dorato per raddoppiare i punti. Nei vortici rema verso l’esterno, poi accelera.'
        ),
        tr(
          '投第一壶别急着占圆心。把壶停在圆圈前挡住直线，再用弧线绕到它身后。开局前三投里，打飞对手的保护壶会被判无效哦。',
          'Try stopping your first stone in front of the rings to block a straight shot. Curl the next one around it. In the first three throws, knocking out an opposing guard voids your shot.',
          'Lege den ersten Stein vor die Ringe, um den direkten Weg zu blockieren. Spiele den nächsten in einem Bogen dahinter. Entfernst du bei den ersten drei Würfen eine gegnerische Guard, zählt dein Wurf nicht.',
          'Place ta première pierre devant les cercles pour bloquer le passage. Contourne-la avec la suivante. Lors des trois premiers lancers, sortir une garde adverse annule ton coup.',
          'Ferma la prima pietra davanti ai cerchi per bloccare il passaggio. Aggirala con la seconda. Nei primi tre lanci, se elimini una guardia avversaria il tiro è nullo.'
        ),
      ][t],
      tile(
        activity,
        tr('本镇活动', 'Town activity', 'Im Ort', 'Activité locale', 'Attività locale'),
        'explore'
      ) +
        tile(
          tr(
            '点呲呲花',
            'Light a sparkler',
            'Wunderkerze anzünden',
            'Allumer un cierge magique',
            'Accendi una stellina'
          ),
          tr(
            '同镇 3 人一起放烟花',
            '3 players spark fireworks',
            'Feuerwerk ab 3 Personen',
            'Feu d’artifice à 3',
            'Fuochi con 3 persone'
          ),
          'fire'
        ) +
        go(2, tr('去找烘焙师', 'Find the baker', 'Zur Bäckerei', 'À la pâtisserie', 'In pasticceria')) +
        ask,
    ],
    [
      tr(
        '把小屋的灯点亮，就能在屋里的烘焙台做姜饼人和拐杖糖。选糖霜、画花纹，再印个字。走到旅人身边，点「送礼」就能把它送出去。',
        'Light up your chalet to make gingerbread people and candy canes at home. Pick icing, draw a pattern and add a stamp. Walk up to a traveler and tap “Gift” to share.',
        'Schalte das Licht im Chalet an, um Lebkuchenfiguren und Zuckerstangen zu machen. Wähle Glasur, zeichne ein Muster und bringe einen Stempel an. Geh zu einem Gast und tippe auf „Schenken“.',
        'Illumine ton chalet pour y préparer des bonshommes en pain d’épices et des sucres d’orge. Choisis le glaçage, dessine un motif et ajoute un tampon. Approche d’un visiteur et touche « Offrir ».',
        'Illumina lo chalet per preparare omini di pan di zenzero e bastoncini. Scegli la glassa, disegna una decorazione e aggiungi un timbro. Avvicinati a un viaggiatore e tocca «Regala».'
      ),
      sweets +
        tile(
          tr('翻翻礼袋', 'Gift bag', 'Geschenkbeutel', 'Mes cadeaux', 'I miei regali'),
          tr('查看手作', 'My treats', 'Meine Süßigkeiten', 'Mes douceurs', 'I miei dolci'),
          'bag'
        ) +
        go(
          5,
          tr(
            '去东巷花园碰面',
            'Meet in East Garden',
            'Zum Ostgarten',
            'Au jardin de l’Est',
            'Al giardino est'
          )
        ) +
        ask,
    ],
    [
      tr(
        '一会儿红色列车就进站啦。想看雪山，可以坐缆车上山，沿路找四个拍照机位。要去别的镇子散步，选「换小镇」就行，钥匙和小屋都还在。',
        'The red train is due soon! Ride the gondola to the snowy peaks and find four photo spots along the trail. Switch towns to explore elsewhere. You keep your chalet and key.',
        'Der rote Zug fährt gleich ein! Mit der Seilbahn geht es zu den Gipfeln und vier Fotoplätzen am Wanderweg. Beim Ortswechsel behältst du Chalet und Schlüssel.',
        'Le train rouge arrive ! Prends la télécabine pour découvrir quatre points de vue le long du sentier. Tu peux visiter d’autres villages sans perdre ton chalet ni ta clé.',
        'Il treno rosso sta arrivando! Prendi la cabinovia e cerca i quattro punti fotografici lungo il sentiero. Puoi visitare altri paesi senza perdere lo chalet o la chiave.'
      ),
      tile(
        tr('雪山缆车', 'Gondola', 'Seilbahn', 'Télécabine', 'Cabinovia'),
        tr(
          '乘车与徒步',
          'Ride and hike',
          'Fahrt und Wanderung',
          'Trajet et randonnée',
          'Salita ed escursione'
        ),
        'summit'
      ) +
        tile(
          tr('换小镇', 'Switch towns', 'Ort wechseln', 'Changer de village', 'Cambia paese'),
          tr(
            '看三镇明信片',
            'Three town postcards',
            'Drei Ansichtskarten',
            'Trois cartes postales',
            'Tre cartoline'
          ),
          'towns'
        ) +
        go(4, tr('去北边雪场', 'North ski area', 'Zum Skigebiet', 'Pistes au nord', 'Piste a nord')) +
        go(
          0,
          tr('带我回入口', 'Back to the entrance', 'Zum Eingang', 'Retour à l’entrée', 'Torna all’ingresso')
        ) +
        ask,
    ],
    [
      tr(
        '轻点起跳就能在平地跳，按住蓄力再松开会跳得更高。速度够快，提前起跳还能越过岩石。试试转体、空翻或 180° 转身倒滑！电脑上用空格起跳，J 转体、K 空翻、X 转身。橙色跳台前是断崖，没把握就绕行。',
        'Tap to jump on flat snow or hold and release for height. With enough speed, jump early to clear rocks. Use Space to jump, J to spin, K to flip and X for a 180° turn to ski backward. Orange ramps lead to drops. Go around if unsure.',
        'Tippe zum Springen auch auf flachem Schnee. Halte gedrückt und lass los, um höher zu springen. Mit Tempo und frühem Absprung kommst du über Felsen. Leertaste zum Springen, J für Drehung, K für Salto und X für 180° zum Rückwärtsfahren. Hinter orangefarbenen Schanzen lauern Abgründe, die du umfahren kannst.',
        'Touche pour sauter même à plat, maintiens puis relâche pour gagner en hauteur. Avec de la vitesse, saute tôt pour franchir les rochers. Espace pour sauter, J pour tourner, K pour un salto, X pour pivoter de 180° et skier à reculons. Tu peux contourner les tremplins orange qui mènent au vide.',
        'Tocca per saltare anche in piano, tieni premuto e rilascia per salire più in alto. Con abbastanza velocità, salta in anticipo per superare le rocce. Spazio per saltare, J per ruotare, K per il salto mortale e X per girarti di 180° e sciare all’indietro. Puoi aggirare i trampolini arancioni che portano al precipizio.'
      ),
      tile(
        tr('参加特技滑雪', 'Freestyle Skiing', 'Ski Freestyle', 'Ski freestyle', 'Sci freestyle'),
        tr(
          '比赛和积分榜',
          'Race and rankings',
          'Rennen und Rangliste',
          'Course et classement',
          'Gara e classifica'
        ),
        'ski'
      ) +
        tile(
          tr('去山顶看台', 'Summit lookout', 'Zur Bergtribüne', 'Belvédère du sommet', 'Belvedere in vetta'),
          tr('步行上山', 'Hike up', 'Hochwandern', 'Monter à pied', 'Sali a piedi'),
          'route:4'
        ) +
        ask,
    ],
    [
      tr(
        '这里是约朋友碰面的好地方。打开「同镇」能看见街上的旅人，点名字去找他们。相距五米以内就能送礼，第一次见面也可以请对方喝热可可。',
        'This is a great place to meet friends. Open the list of people in town and tap a name to find them. Within five meters you can give a gift, even a free hot cocoa for someone you just met.',
        'Hier kannst du Freunde treffen. Öffne die Gästeliste und tippe auf einen Namen, um die Person zu finden. Innerhalb von fünf Metern kannst du ein Geschenk machen oder jemanden auf heißen Kakao einladen.',
        'C’est l’endroit idéal pour retrouver tes amis. Ouvre la liste des visiteurs et touche un nom pour le rejoindre. À cinq mètres ou moins, offre un cadeau ou un chocolat chaud, même à quelqu’un que tu viens de rencontrer.',
        'Qui puoi incontrare gli amici. Apri l’elenco dei viaggiatori e tocca un nome per raggiungerli. Entro cinque metri puoi fare un regalo o offrire una cioccolata calda anche a chi hai appena conosciuto.'
      ),
      tile(
        tr('找同镇旅人', 'Find travelers', 'Gäste finden', 'Trouver des visiteurs', 'Trova viaggiatori'),
        tr('看看谁在街上', 'Who’s outside', 'Wer ist unterwegs?', 'Qui se promène ?', 'Chi è in giro?'),
        'company'
      ) +
        go(
          2,
          tr(
            '去面包坊找糖霜',
            'Visit Icing’s bakery',
            'Zu Zuckerfees Bäckerei',
            'Voir Glaçage à la boulangerie',
            'Vai al forno di Glassa'
          )
        ) +
        go(3, tr('去车站看列车', 'Watch the trains', 'Zum Bahnhof', 'Voir les trains', 'Guarda i treni')) +
        ask,
    ],
  ][i]
  return '<p class="snowTalk">' + line + '</p>' + buttons
}
