# 代码导读

第一次看这个项目，建议先在本地运行 `node server.mjs`，打开 [小镇](http://127.0.0.1:8787/)。选一间空房，放一个摆件，再点「保存并点亮」。下面沿着这次操作读代码。

## 从哪里开始读

| 你想弄清什么 | 先打开这里 | 搜索这些函数 |
| --- | --- | --- |
| 页面怎样启动，按钮点下去会发生什么 | [src/main.js](../src/main.js) | `startup`、`dispatch`、`update` |
| 谁负责接收请求和识别访客 | [server.mjs](../server.mjs) | `createVillage`、`route` |
| 谁决定空房、预留时间和亮灯状态 | [server/store.mjs](../server/store.mjs) | `assign`、`publish`、`towns` |
| 另一位玩家怎样看到变化 | [src/live.js](../src/live.js) | `connect`、`report` |
| 街景怎样跟着变化 | [src/world/walk.js](../src/world/walk.js) | `regenerate`、`relight`、`render` |
| 同一份布置怎样变成 3D 房间 | [src/room/room3d.js](../src/room/room3d.js) | `walkRoom`、`buildCards`、`roomWheel` |
| 家具点下去会发生什么 | [src/room/room-use.js](../src/room/room-use.js) | `roomActions`、`use`、`seatFor` |
| 换好的衣服怎样让别人看到 | [src/shared/look.js](../src/shared/look.js) | `isLook`、`dressed`、`wear` |
| 缆车怎样接上步道、对准机位和拍照 | [src/activities/summit.js](../src/activities/summit.js) | `openSummit`、`hike`、`align`、`capture` |
| 如何进入七桥护灯和月光冰壶 | [src/activities/winter.js](../src/activities/winter.js) | `openWinter`、`prepare`、`frame`、`close` |

浏览器负责界面、Three.js 场景和输入。Node.js 在同一端口提供页面和 API，使用 SQLite 保存重启后仍要保留的内容。

```mermaid
flowchart LR
  subgraph browser["浏览器"]
    UI["main.js · 页面和操作"]
    Room["room/ · 布置和留言"]
    View["world/ · 街景与镜头"]
    Winter["activities/ · 雪山缆车、七桥护灯和月光冰壶"]
    Live["live.js · 实时连接"]
    UI --> Room
    UI --> View
    UI --> Winter
    View -->|"复用渲染器"| Winter
    Live --> UI
    Live --> View
  end
  subgraph node["单个 Node.js 进程"]
    API["server.mjs · 请求入口"]
    Store["store.mjs · 住户和存档"]
    Online["presence.mjs · 同镇互动"]
    API --> Store
    API --> Online
  end
  UI -->|"入住和查询"| API
  Room -->|"保存布置"| API
  Live -->|"上报位置和动作"| API
  API -->|"SSE 推送"| Live
  Store --> DB[("SQLite")]
```

## 一间小屋是怎么亮起来的

1. **打开页面。** `startup()` 请求 `GET /api/state?brief=1`。返回的 `towns` 包含各镇的 `busy` 和 `lit` 房号列表，`me` 表示这位访客的住址。首屏省去了室内照片。浏览器只要保留本站的身份 Cookie，下次就能找回住址。
2. **选房。** `dispatch()` 根据按钮的 `data-go` 分派操作。`checkIn()` 调用 `POST /api/join`。服务端的 `assign()` 在事务中确认空位。选了楼就从这栋楼的空房抽取，否则从全镇抽取。新住户有 30 分钟完成第一次保存。
3. **布置。** `open()` 按需加载 [room.js](../src/room/room.js)。`openRoom()` 维护编辑中的摆件，照片先在浏览器压缩。移动家具不会逐帧写入数据库。
4. **保存。** `PUT /api/room` 进入 `publish()`。[validation.mjs](../server/validation.mjs) 校验摆件和图片，[images.mjs](../server/images.mjs) 处理图片引用和去重。写入布置和清除预留期限在同一事务内完成。期限为空就表示这间房已点亮。
5. **邻居看到灯亮。** `broadcast()` 通过 SSE（服务器发送事件）把镇级摘要推给已连接的浏览器。`live.js` 把摘要交给 `main.js`，`update()` 比较前后的亮灯列表，调用 `relight()` 更新受影响的楼。想看室内陈设时才读取 `GET /api/room/{town}/{room}`。

**读房号时注意下标。** 镇编号为 0 到 2，每镇房号为 0 到 23。例子里的房号 9 属于第 3 栋楼，因为楼下标为 `Math.floor(9 / 4) = 2`，楼内窗位为 `9 % 4 = 1`。页面用 `address()` 把内部编号转换成门牌。看房、点灯和地图标记都要遵循同一编号规则。

## 一颗雪球怎样击中另一位玩家

打开普通窗口和无痕窗口，进入同一镇。一个窗口按住空格瞄准，在另一个窗口观察命中结果。可以在开发者工具的网络面板里筛选 `people`。

1. [snow-input.js](../src/activities/snow-input.js) 区分快投和长按瞄准。[snowplay.js](../src/activities/snowplay.js) 的 `preview()` 预测弹道，`act()` 在松手时发起投掷。
2. [live.js](../src/live.js) 通过 `GET /api/people?town=0` 这样的长连接取得 `hello` 事件。事件中的令牌只代表本次连接。投掷请求通过 `POST /api/people/snow` 发出。
3. [presence.mjs](../server/presence.mjs) 的 `snow()` 处理投掷，`tickSnow()` 判定墙壁和目标。客户端和服务端都调用 [snow-flight.js](../src/shared/snow-flight.js)。实际命中由服务端确认，再通过 `snow` 事件通知同镇玩家。
4. 浏览器根据事件绘制飞行、雪雾和减速效果。在线位置、飞行中的雪球、雪人和烟花保存在进程内存，重启后清空。小屋、留言、手作库存、小屋图片和排行榜存在 SQLite 中。

**为什么有两种身份？** 住户由 Cookie 识别，街头的旅人由连接令牌识别。同一浏览器的两个标签页可以操作同一间房，却有各自的街头位置。测试两户人家时请使用隔离的浏览器会话。

## 3D 小屋怎样显示同一份布置

存档格式只有一种，坐标始终是平面图上的百分比。[room.js](../src/room/room.js) 读取存档后，已点亮的小屋直接进入 3D 房间，「布置小屋」和「走进 3D 房间」在两种画面之间切换。未保存的改动也能先走进去看看。六栋住宅的户型按楼栋区分，切换主题色、整屋搭配或单件摆设时保留原有户型。改动侧窗凹间时，需同时检查墙面开口与可行走范围。

| 模块 | 职责 |
| --- | --- |
| [stroll.js](../src/room/stroll.js) | 搭起界面并按需加载 3D 模块。模块加载失败、无法创建 WebGL 或画面中断时回到平面小屋，并在本次访问中默认使用平面 |
| [room-plan.js](../src/room/room-plan.js) | 六种楼栋的主厅尺寸、窗间折角和屋脊高度。修改户型时让通行边界与墙面继续共用 `spanAt()` |
| [room-structure.js](../src/room/room-structure.js) | 将户型轮廓拼成实体墙、地面与屋顶，挂上灯线、[窗幔](../src/room/models/garland.js) 和 [壁灯](../src/room/models/sconce.js)。点击地面时与可见地板求交 |
| [room-space.js](../src/room/room-space.js) | `arrange()` 把百分比坐标换算成挂墙、落地、地毯和放在家具上的小物四类位置。`roomPaths()` 按物件占地寻路，`blockedWalls()` 判断哪面墙挡住镜头 |
| [room-shell.js](../src/room/room-shell.js) | 后墙沿用 `drawWall()` 的插画，侧墙、门墙、天花板和地面按楼栋与主题补画。镜头退到墙外时复用窗景里的山谷 |
| [models/kit.js](../src/room/models/kit.js) | `modelGeometry()` 把基础形体合并为带顶点色的网格。造型按类别分在 [furniture.js](../src/room/models/furniture.js)、[friends.js](../src/room/models/friends.js)、[bakery.js](../src/room/models/bakery.js) 与 [ornaments.js](../src/room/models/ornaments.js) |
| [models/place.js](../src/room/models/place.js) | `placeModel()` 根据模型包围盒计算实际尺寸与朝向。落地物件绕竖轴转，挂件在墙面内转。桌上的小物跟随桌面高度与朝向，圣诞袜可挂在炉沿 |
| [room-cards.js](../src/room/room-cards.js) | `buildCards()` 在同一房间内复用同款同色的几何，每件单独控制遮挡和点选。47 件目录摆件用立体模型，地毯、照片、贴纸和贺卡保留贴图 |
| [room3d.js](../src/room/room3d.js) | 输入、镜头和渲染。角色来自 [visitors.js](../src/world/visitors.js)，跟随镜头来自 [camera.js](../src/world/camera.js)，都与街上共用。离开房间时释放渲染器和贴图 |

**滚动由当前界面处理。** 平面小屋由 `#room` 滚动。[room.css](../src/room/room.css) 只在选中的可编辑摆件上禁用触摸滚动，[room.js](../src/room/room.js) 等触屏点击确认后再选中物件。进入 3D 后，`roomWheel()` 在画布上把滚轮或触控板输入换算为俯仰角变化。衣柜的纵向滚动和试衣镜的横向旋转分别由 [wardrobe.css](../src/room/wardrobe.css) 和 [fitting.js](../src/room/fitting.js) 处理。返回编辑器时，子面板恢复原来的滚动位置并用 `preventScroll` 还原焦点。

## 家具怎样响应玩家

[room-use.js](../src/room/room-use.js) 的 `roomActions()` 从实际摆放的物件生成「家具互动」列表。点模型和从列表选动作都进入 `use()`。切回平面或离开房间时结束本次漫游。座位、书页、灯火和观星状态只在当前客户端生效，不写入小屋存档，也不向同镇玩家广播。

- **坐下与读书。** `seatFor()` 将座面高度、朝向和起身位置换算到房间坐标。点书架时先找最近的座位，没有座位也能翻页。[visitors.js](../src/world/visitors.js) 根据坐姿与阅读状态绘制角色。坐下时的临时镜头独立于 [view.js](../src/world/view.js) 记住的步行视角。
- **开关灯火。** [models/lights.js](../src/room/models/lights.js) 的 `roomLights()` 分离发光部分，给每个灯具单独设置开关。地面光斑共享一张渐隐贴图，最多两盏点光源照亮附近模型。壁炉、树灯、落地灯和提灯的亮灭不会调用 `publish()`。
- **望远镜。** [telescope.js](../src/room/telescope.js) 在 `.walk-space` 内绘制冬季星空示意图。底图只生成一次，操作和切换星座时按需重绘。观星期间 `room3d.js` 暂停室内绘制，退出时清理事件、动画帧和面板。
- **烘焙。** 只有已点亮小屋的房主能从木餐桌或厨师机进入烘焙台。[room.js](../src/room/room.js) 把 `bake` 回调传给漫游模块，平面入口与家具入口都使用 [treats.js](../src/room/treats.js) 的 `openBakery()`。玩家确认制作后通过 `POST /api/treats` 保存礼袋库存。

修改小屋后，可先运行 `node --test test/room-*.test.mjs`。再用鼠标和触屏检查选中前后的拖动、观星时的变焦、退出互动后的行走，以及访客能否看到留言栏。

## 衣柜里的选择怎样让同镇玩家看到

[look.js](../src/shared/look.js) 是外套、围巾和帽子的白名单，浏览器和服务端共用。一套外观写成 `{ coat, scarf, hat }`，值是白名单里的编号，不传颜色数值。

1. [wardrobe.js](../src/room/wardrobe.js) 提供选项，[fitting.js](../src/room/fitting.js) 用街上的角色模型画预览。点选后由 [closet.js](../src/world/closet.js) 的 `wear()` 写入 `localStorage`。若浏览器拒绝写入，当前页面仍会应用搭配，衣柜会提示刷新后丢失。
2. [live.js](../src/live.js) 的 `report()` 在连接后首次上报和换装时附带 `look`，平时的位置上报不变。没有选过时不发送。
3. [presence.mjs](../server/presence.mjs) 的 `move()` 用 `isLook()` 检查整套外观。任何一项不在白名单内就拒绝整个请求，位置和外观都不改变。外观只保存在进程内存，断开后清除。
4. `people` 事件在 `up` 和 `gone` 之外增加可选的 `looks`，每行为 `[id, coat, scarf, hat]`，只在进入街道、换装和新连接的快照里出现。
5. [visitors.js](../src/world/visitors.js) 的 `receive()` 记下外观，走路和滑雪都通过 `dressed()` 取色，并共用 `headwear()` 画帽子。

**新旧版本怎样共存？** `up` 每行的字段和次序没有变化，旧页面会忽略 `looks`，所有人按原来的默认配色显示。旧页面不发送 `look`，新页面同样按默认配色画它。更新期间，新页面若连到不认识 `look` 的旧服务端，会在第一次被拒绝后停止发送外观，走动照常同步。新编号传到旧页面时，只有不认识的那一项改用默认值。

## 缆车、步道和取景怎样衔接

观景台、地图和站长「栗子」共用 `data-go="summit"`。[main.js](../src/main.js) 按需加载 [summit.js](../src/activities/summit.js)，由 [walk.js](../src/world/walk.js) 的 `showSummit()` 将观光物件挂到当前镇，复用街景、相机和渲染器。单人观光期间街头状态为 `away`，音乐沿用本镇曲目。退出时移除临时物件、释放共享资源并恢复原场景。

- **乘车与徒步。** [summit-line.js](../src/activities/summit-line.js) 的 `cableAt()` 给出车厢地板中心。上下行两车共享 [summit-car.js](../src/activities/summit-car.js) 的网格。上站与步道起点重合。开始乘车前，[summit-trail.js](../src/activities/summit-trail.js) 按路线样本生成步道，行走和侧移使用同一组样本。
- **机位。** [summit-route.js](../src/activities/summit-route.js) 按弧长定位。[summit-camera.js](../src/activities/summit-camera.js) 沿最短转向平滑对准场景内的目标，玩家可随时接管。前三处机位沿用行走时的渲染器和相机。第四处直接复制 `districts[town].view`。手动构图由 `composed()` 校验眼睛位置、水平夹角、俯仰角和视场角，只有第一人称计入机位进度。
- **沿途景物。** `summit-spurs.js` 生成山脊、岩阶与冲沟。雪峰镇的坡地村落和湖岸由 `summit-village.js`、`summit-tarn.js` 生成。霞谷镇的冰川和山口旅馆在 `summit-oberland.js`，松岭镇的阶梯湖群和松林在 `summit-engadin.js`。远处天际线继续使用 [peaks.js](../src/world/peaks.js) 的[全景](../MOUNTAINS.md)。
- **照片与进度。** `capture()` 在渲染后直接从画布导出 JPEG，界面按钮不会入镜。关闭预览时清除图片与下载链接。对齐后拍摄成功就设置对应位，四个机位共用 `localStorage` 中的 `alpen.summit.v1.<镇号>`。禁用存储时只在本次观光中记住进度。照片和进度均不提交给服务端。

修改索道或机位后，运行 `npm run build && node --test test/summit*.test.mjs` 检查车窗视野、两车交会、路线长度、侧移边界与开场构图。替换远景时还要在浏览器中逐镇检查峰顶、冰瀑和月亮是否入镜，并试拍和下载。

## 两个小镇挑战怎样运行

街头按钮、地图地标和雪人「铃铛」共用 `data-go="explore"`。[main.js](../src/main.js) 的 `dispatch()` 根据镇号按需加载 [winter.js](../src/activities/winter.js) 和对应玩法。雪峰镇的热可可、挑战首页的「只去桥边放河灯」「只去冰场滑冰」仍走 [walk.js](../src/world/walk.js) 的 `explore()`。

| 玩法 | 输入与界面 | 规则与自动化测试 | 三维画面 |
| --- | --- | --- | --- |
| 七桥护灯 | [river.js](../src/activities/river.js) 处理转舵、倒划、冲刺和雷达 | [river-game.js](../src/activities/river-game.js) 的 `createRiver()` 按种子生成航道，每秒模拟 60 步。[航道测试](../test/river-game.test.mjs) 覆盖漂移、碰撞、择洞和交付 | [river-stage.js](../src/activities/river-stage.js) 建河岸和桥，[river-view.js](../src/activities/river-view.js) 绘制船、漂灯和障碍 |
| 月光冰壶 | [curl.js](../src/activities/curl.js) 处理瞄准、擦冰、电脑回合和同屏轮流操作 | [curl-game.js](../src/activities/curl-game.js) 的 `createCurlGame()` 每秒模拟 100 步。准线、电脑试投和实际出手共用物理规则。[冰壶测试](../test/curl-game.test.mjs) 覆盖旋向、守卫复位、连撞、计分和加赛 | [curl-view.js](../src/activities/curl-view.js) 绘制冰道、石壶与准线，并将指针位置投影到冰面 |

`openWinter()` 管理选项、暂停和结算。每个玩法导出 `guide` 与 `createRound()`，通过 `showChallenge(frame)` 复用漫游画布、WebGL 渲染器和帧循环。挑战期间街景停止推进，实时位置上报为 `away`。退出时解绑输入，释放 [winter-kit.js](../src/activities/winter-kit.js) 管理的场景资源，恢复街景和待收礼物。

两个挑战的物理、对手与计分都在浏览器运行。`record()` 按玩法和难度向 `localStorage` 写入一个数值，分别为护灯通关最高分和冰壶单人胜场。同屏双人不计入战绩。禁用存储仍能游玩。两项挑战均不提交滑雪榜，也不写入 SQLite。

只改玩法规则时，可先运行 `node --test test/river-game.test.mjs test/curl-game.test.mjs`。改动界面或场景时，还要用键盘和触屏检查暂停、重开、切换小镇和退出后的街头操作。

## 配乐如何切换

[music.js](../src/music.js) 监听小屋、滑雪和冬季挑战容器的显隐，切镇时由 `selectTown()` 主动同步。[music-player.js](../src/music-player.js) 在用户首次操作后创建一个 Web Audio 上下文。每次只请求当前场景的 MP3，切换时交叉淡化 1.4 秒。短时间返回可复用淡出中的缓冲区，其余场景只保留播放位置。切到后台或静音时暂停上下文并取消未完成的请求，已过期的解码结果会被丢弃。[music-controls.js](../src/music-controls.js) 在不同界面复用同一组按钮。

七首无歌词配乐由 Sound 生成，经过循环衔接、响度调整和压缩。`src/assets/music/` 保存 32 kHz、96 kbps 的立体声 MP3。更新时保留文件名，运行 `npm run check` 生成带指纹的资源并检查[切换、静音与异常恢复](../test/music-player.test.mjs)。服务器只需分发 `dist/` 中的版本。原始录音和续作文件保存在仓库外。

## 第三人称如何避让障碍

[build.mjs](../build.mjs) 从三个镇的静态模型生成分层占用格，每镇保存一份带内容指纹的 `camera-*.grid`。文件内容已经 gzip 压缩，按二进制原样分发。[solids.js](../src/world/solids.js) 在玩家选择第三人称时才获取当前镇的文件，解压后只保留一份约 1.4 MiB 的位图。切镇会取消旧请求，加载期间仍可用第一人称走动。浏览器不支持解压、请求超时或文件损坏时会从当前模型重新计算。

[walk.js](../src/world/walk.js) 把邻近的雪人加入本帧避障检查。[camera.js](../src/world/camera.js) 沿角色到镜头的路径检查中心和四周，收镜、转身和瞄准时也检查最终位置。越肩投掷的准星使用本帧镜头投影预计命中点。

## 常见修改怎么下手

| 想做的事 | 改动入口 | 要一起检查的地方 |
| --- | --- | --- |
| 调整上下拖动方向 | [camera.js](../src/world/camera.js) 的 `dragPitch` | 屏幕向下为正，相机抬头为正。[相机测试](../test/camera.test.mjs) 覆盖三个镇的观景台和街道 |
| 调整第三人称镜头 | [camera.js](../src/world/camera.js) 的 `chaseCamera` | [solids.js](../src/world/solids.js) 把建筑和树木压成占用格，镜头据此避让。新增网格要进入 [world.js](../src/world/world.js) 的 `solids()`，再用 [避让测试](../test/solids.test.mjs) 检查三个镇 |
| 改变楼的位置 | [districts.js](../src/world/districts.js) 的 `houses` | [门口和寻路](../src/world/paths.js)、[地图](../src/atlas/atlas-art.js) 和 [路径测试](../test/paths.test.mjs) |
| 新增摆件 | [lumi-objects.js](../src/room/lumi-objects.js) 的 `makeOrnaments` | 同步 [立体模型](../src/room/models/kit.js)、[布局约束](../src/room/room-layout.js) 和服务端 `IDS` 允许列表。挂件加入 `wallItems`，检查[模型测试](../test/room-models.test.mjs)与[保存测试](../test/server.test.mjs) |
| 新增外套、围巾或帽子 | [look.js](../src/shared/look.js) 的 `coats`、`scarves`、`hats` | 编号发布后不再改名。新帽子要在 [visitors.js](../src/world/visitors.js) 的 `headwear` 和 [wardrobe.js](../src/room/wardrobe.js) 的 `hatArt` 各画一次，再用 [外观测试](../test/look.test.mjs) 检查合批上限 |
| 改滑雪得分 | [ski.js](../src/shared/ski.js) 的 `createRace` | 浏览器提交按键记录，服务端 [scores.mjs](../server/scores.mjs) 用 `replay()` 重演。用 [滑雪测试](../test/ski.test.mjs) 检查两端结果 |
| 修改多人事件 | [presence.mjs](../server/presence.mjs) 和 [live.js](../src/live.js) | 新旧客户端的兼容性、断线重连和 [多人测试](../test/presence.test.mjs) |

修改源码后运行 `npm run check`。[build.mjs](../build.mjs) 会生成浏览器资源和 `dist/street-bounds.dat`，后者让服务端在不加载 Three.js 场景的情况下判断雪球是否撞墙。重启本地进程，让静态文件索引和碰撞数据一同更新。

继续阅读 [如何参与开发](../CONTRIBUTING.md) · [玩家操作](PLAY.md) · [部署与备份](../DEPLOY.md)
