/** @file 五语漫游说明，段落顺序与功能入口一致。 */
import { t } from '../i18n.js'

/**
 * 返回当前语言的操作和隐私说明。正文仅含静态文案，直接用于帮助弹窗。
 * @returns {string} 由段落标签包裹的帮助正文。
 */
export function gameHelp() {
  return [
    t(
      '点「雪山缆车」或在地图里选「缆车」上山。下车后沿步道找四个机位，最后一个能拍到本镇开场全景。点「步入小镇」沿雪路下到钟楼广场。按住拖动可以环顾，点路面可以自动绕行，点木屋可以走到门口。',
      'Choose Gondola here or on the map. At the top, follow the trail to four photo spots. The last one recreates the village’s opening view. Choose Enter village to follow the snowy path to the clock tower. Drag to look around, tap the ground to walk around obstacles or tap a chalet to walk to its door.',
      'Wähle hier oder auf der Karte die Seilbahn. Folge oben dem Weg zu vier Fotoplätzen. Der letzte zeigt das Dorf wie beim Start. Mit „Ins Dorf“ gelangst du zum Uhrturmplatz. Ziehe zum Umsehen, tippe zum Gehen auf den Boden oder auf ein Chalet, um zur Tür zu gelangen. Hindernisse umgehst du automatisch.',
      'Choisis la télécabine ici ou sur la carte. À l’arrivée, suis le sentier pour découvrir quatre points photo. Le dernier reprend le panorama d’accueil du village. Choisis « Entrer au village » pour descendre jusqu’à la place du clocher. Fais glisser la vue pour regarder autour de toi. Touche le sol pour contourner les obstacles ou un chalet pour aller à sa porte.',
      'Scegli Cabinovia qui o sulla mappa. All’arrivo segui il sentiero e cerca i quattro punti fotografici. L’ultimo riprende la vista iniziale del paese. Scegli «Entra in paese» per scendere fino alla piazza del campanile. Trascina per guardarti intorno. Tocca il terreno per aggirare gli ostacoli o una baita per raggiungerne la porta.'
    ),
    t(
      '电脑用 WASD 走动，左右方向键转身。手机用左下角的摇杆移动。按 V 或点屏幕上方的「第三人称」，可以从身后看见自己，再按一次换回来。在镇上任意位置按 G 或点「点呲呲花」，手里的火花会持续 12 秒。同镇有 3 个人同时点着呲呲花，天空就会绽放烟花。参与的人越多，烟花越壮观。点会挥手的雪人，或在它面前按 E，就能问路。',
      'Use WASD to walk and the left and right arrows to turn. On mobile, use the stick at the bottom left. Press V or select Third person at the top to see your character from behind. Repeat to switch back. Press G or tap Sparkler anywhere in town for 12 seconds of sparks. When three people light sparklers at once, fireworks begin. The more people join, the bigger the show. Tap a waving snowman or face it and press E for directions.',
      'Gehe mit WASD und drehe dich mit den Pfeiltasten links und rechts. Auf dem Handy nutzt du den Stick unten links. Mit V oder „Außenansicht“ oben siehst du dich von hinten. Noch einmal drücken, um zurückzuwechseln. Mit G oder „Wunderkerze“ sprühen überall im Dorf 12 Sekunden lang Funken. Ab drei gleichzeitig brennenden Wunderkerzen gibt es ein Feuerwerk. Je mehr mitmachen, desto größer wird es. Tippe auf einen winkenden Schneemann oder drücke vor ihm E, um nach dem Weg zu fragen.',
      'Marche avec WASD et tourne avec les flèches gauche et droite. Sur mobile, utilise le joystick en bas à gauche. Appuie sur V ou choisis « Vue externe » en haut pour voir ton personnage de dos. Recommence pour revenir. Avec G ou « Cierge magique », fais jaillir des étincelles pendant 12 secondes où que tu sois. Trois cierges allumés en même temps dans le village déclenchent un feu d’artifice. Plus vous êtes nombreux, plus le spectacle est grand. Touche un bonhomme de neige qui te salue ou appuie sur E face à lui pour demander ton chemin.',
      'Cammina con WASD e gira con le frecce sinistra e destra. Sul telefono usa la levetta in basso a sinistra. Premi V o scegli «Terza persona» in alto per vedere il personaggio di spalle. Ripeti per tornare indietro. Premi G o tocca «Stellina» ovunque in paese per 12 secondi di scintille. Tre stelline accese insieme fanno partire i fuochi d’artificio. Più persone partecipano, più grande è lo spettacolo. Tocca un pupazzo di neve che saluta o premi E davanti a lui per chiedere indicazioni.'
    ),
    t(
      '雪峰镇有热可可。霞谷镇点「七桥护灯」可以驾舟送灯，松岭镇点「月光冰壶」可以挑战电脑或两个人轮流投壶。想轻松散步，也可以在活动介绍里选放河灯或自由滑冰。',
      'Try the hot cocoa in Schneespitz. Ferry lanterns in Seven Bridges in Abendtal. In Tannenhöhe, play Moonlight Curling against the computer or take turns with a friend. For a quieter outing, launch a lantern or skate freely from the activity menu.',
      'In Schneespitz gibt es heißen Kakao. In Abendtal transportierst du bei „Sieben Brücken“ Laternen im Boot. In Tannenhöhe spielst du „Mondschein-Curling“ gegen den Computer oder abwechselnd zu zweit. Für eine ruhige Runde kannst du auch im Menü Laternen aussetzen oder frei Eislaufen.',
      'Savoure un chocolat chaud à Schneespitz. À Abendtal, transporte des lanternes en bateau dans « Sept ponts ». À Tannenhöhe, joue au « Curling au clair de lune » contre l’ordinateur ou à deux à tour de rôle. Pour te détendre, choisis de déposer une lanterne sur l’eau ou de patiner librement depuis le menu de l’activité.',
      'A Schneespitz ti aspetta una cioccolata calda. Ad Abendtal trasporta le lanterne in barca con «Sette ponti». A Tannenhöhe gioca a «Curling al chiaro di luna» contro il computer o a turni con un amico. Per rilassarti scegli dal menu dell’attività di lasciare una lanterna sul fiume o pattinare liberamente.'
    ),
    t(
      '按 M 或点「地图」，选择地标、小屋、雪人、同镇旅人或一处雪路，预览路线后出发。「特技滑雪」可参赛和查看本镇积分榜。',
      'Press M or tap Map. Pick a landmark, chalet, snowman, traveler or snow path, then preview your route before setting off. Choose Freestyle Skiing to race or see the local leaderboard.',
      'Mit M oder „Karte“ wählst du ein Ziel, ein Haus, einen Schneemann, einen Gast oder einen Schneeweg. Prüfe die Route und geh los. Unter „Ski Freestyle“ findest du Rennen und Ortsrangliste.',
      'Appuie sur M ou touche « Carte ». Choisis un lieu, un chalet, un bonhomme de neige, un visiteur ou un chemin enneigé et vérifie l’itinéraire avant le départ. « Ski freestyle » donne accès à la course et au classement du village.',
      'Premi M o tocca «Mappa». Scegli una meta, una baita, un pupazzo di neve, un viaggiatore o un sentiero innevato e controlla il percorso prima di partire. In «Sci freestyle» puoi gareggiare e vedere la classifica del paese.'
    ),
    t(
      '在街上按 F 团雪球，按 B 在身边滚底座，再按两次堆身体、装头和帽子。每一步都要 2 秒。走到别人没完成的雪人前按 B 或点它，一起堆出大雪人。',
      'Press F outside to pack snowballs. Press B to roll a base nearby, then twice more to add the body, head and hat. Each step takes 2 seconds. Go up to someone’s unfinished snowman and press B or tap it to build a giant together.',
      'Forme draußen mit F Schneebälle. Mit B rollst du die Basis eines Schneemanns. Drücke noch zweimal B für Körper, Kopf und Hut. Jeder Schritt dauert 2 Sekunden. Geh zu einem unfertigen Schneemann und drücke B oder tippe ihn an, um gemeinsam einen Riesen zu bauen.',
      'Dehors, appuie sur F pour former des boules de neige. Avec B, roule une base à tes pieds. Deux autres pressions ajoutent le corps, la tête et le chapeau. Chaque étape prend 2 secondes. Approche d’un bonhomme inachevé et appuie sur B ou touche-le pour créer un géant ensemble.',
      'In strada premi F per creare palle di neve. Premi B per creare la base vicino a te e altre due volte per aggiungere corpo, testa e cappello. Ogni fase dura 2 secondi. Avvicinati a un pupazzo incompleto e premi B o toccalo per costruire insieme un gigante.'
    ),
    t(
      '轻按空格快投，长按空格用鼠标或方向键瞄准，松开投出，按 Esc 取消。手机按住「投雪球」拖动瞄准，松开投出。也可以直接点自己或别人堆的雪人。击中玩家会减速 2.6 秒，堆出的雪人被击中 3 次会散开。向导会留下继续指路。',
      'Tap Space for a quick throw. Hold to aim with the mouse or arrows, release to throw or press Esc to cancel. On mobile, hold Throw, drag to aim and release. You can also tap any player-built snowman. A hit slows a player for 2.6 seconds. Three hits break a snowman. Guides stay put.',
      'Tippe für einen schnellen Wurf die Leertaste an. Halte sie zum Zielen mit Maus oder Pfeiltasten gedrückt. Loslassen wirft, Esc bricht ab. Halte auf dem Handy „Werfen“, ziehe zum Zielen und lass los. Du kannst auch gebaute Schneemänner antippen. Ein Treffer bremst Spieler für 2,6 Sekunden. Drei Treffer zerlegen einen Schneemann. Die Wegweiser bleiben da.',
      'Appuie brièvement sur Espace pour lancer vite. Maintiens pour viser avec la souris ou les flèches, relâche pour lancer ou annule avec Échap. Sur mobile, maintiens « Lancer », glisse pour viser et relâche. Tu peux aussi toucher un bonhomme construit par un joueur. Une boule ralentit un joueur pendant 2,6 secondes. Trois coups détruisent un bonhomme. Les guides restent en place.',
      'Tocca Spazio per un lancio rapido. Tieni premuto per mirare con mouse o frecce, rilascia per lanciare o premi Esc per annullare. Sul telefono tieni premuto «Lancia», trascina per mirare e rilascia. Puoi anche toccare un pupazzo costruito dai giocatori. Un colpo rallenta un giocatore per 2,6 secondi. Tre colpi disfano il pupazzo. Le guide restano al loro posto.'
    ),
    t(
      '「同镇」能找到其他旅人。在小屋的烘焙台做一份点心，走到对方 5 米内就能送礼。离开街道或进入小屋后，其他旅人就看不到你了。',
      'Open the list of people in town to find others. Bake a treat in your chalet and get within 5 m to give it away. Other players can’t see you once you leave the street or enter a chalet.',
      'Die Gästeliste zeigt dir andere im Ort. Backe etwas in deinem Chalet und verschenke es aus höchstens 5 m Entfernung. Sobald du die Straße verlässt oder ein Haus betrittst, bist du für andere unsichtbar.',
      'Retrouve les autres dans la liste des visiteurs. Prépare une douceur dans ton chalet et approche à 5 m ou moins pour l’offrir. Les autres ne te voient plus quand tu quittes la rue ou entres dans un chalet.',
      'Trova gli altri nell’elenco dei viaggiatori. Prepara un dolce nella tua baita e avvicinati entro 5 m per regalarlo. Gli altri non ti vedono più quando lasci la strada o entri in una baita.'
    ),
    t(
      '左下角可以翻看同镇聊天。按回车或点聊天栏开始输入，再按回车或点「发送」发给全镇。按 Esc 收起输入框。所有同镇在线旅人都能看到，不支持私聊。',
      'Scroll through village chat at the bottom left. Press Enter or tap the chat bar to type. Press Enter again or tap Send to post. Esc closes the input. Everyone online in this village can read the messages. There are no private chats.',
      'Unten links kannst du im Dorfchat scrollen. Drücke die Eingabetaste oder tippe auf den Chat, um zu schreiben. Drücke erneut die Eingabetaste oder tippe auf Senden. Esc schließt das Eingabefeld. Alle im Dorf können mitlesen. Es gibt keine privaten Nachrichten.',
      'Fais défiler les messages en bas à gauche. Appuie sur Entrée ou touche la discussion pour écrire, puis sur Entrée ou Envoyer pour publier. Échap ferme la saisie. Tout le village peut lire tes messages. Il n’y a pas de messages privés.',
      'Scorri la chat in basso a sinistra. Premi Invio o tocca la chat per scrivere. Premi di nuovo Invio o tocca Invia per pubblicare. Esc chiude il campo di testo. Tutti i presenti nel paese leggono i messaggi. Non ci sono chat private.'
    ),
    t(
      '可以点「挑小屋」对比六栋住宅的外观和室内样板，也可以点「入住」由系统随机分房。30 分钟内保存点灯。房间和留言对来访者可见。下次用同一浏览器会自动回家。换设备或清除浏览器数据前，请先点左上方的「钥匙」备份。',
      'Choose Chalets to compare all six buildings and their sample interiors, or Check in for a random room. Save and light the windows within 30 minutes. Visitors can see your room and notes. Return with the same browser to go home automatically. Before switching devices or clearing browser data, back up your key at the top left.',
      'Unter „Häuser“ kannst du sechs Gebäude und Musterzimmer vergleichen. Mit „Einziehen“ bekommst du ein zufälliges Zimmer. Speichere es und schalte innerhalb von 30 Minuten das Licht ein. Besucher sehen Zimmer und Nachrichten. Im selben Browser kehrst du automatisch nach Hause zurück. Sichere oben links deinen Schlüssel, bevor du das Gerät wechselst oder Browserdaten löschst.',
      'Choisis « Chalets » pour comparer les six bâtiments et leurs intérieurs ou « S’installer » pour une chambre au hasard. Enregistre et allume les lumières dans les 30 minutes. Les visiteurs voient ta chambre et les messages. Avec le même navigateur, tu retrouves automatiquement ton chalet. Sauvegarde ta clé en haut à gauche avant de changer d’appareil ou d’effacer tes données de navigation.',
      'Scegli «Baite» per confrontare i sei edifici e vedere gli interni oppure «Entra in casa» per una stanza a caso. Salva e accendi le luci entro 30 minuti. I visitatori vedono la stanza e i messaggi. Con lo stesso browser torni a casa in automatico. Prima di cambiare dispositivo o cancellare i dati del browser, salva la chiave in alto a sinistra.'
    ),
  ]
    .map((line) => '<p>' + line + '</p>')
    .join('')
}
