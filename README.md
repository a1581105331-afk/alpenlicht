# 雪岭之夜 · Alpenlicht

一款无需注册的多人圣诞小镇网页游戏。布置木屋、点亮窗户，和朋友在街头堆雪人、放烟花。还可以去雪场比特技，沿霞谷镇的急流划船送灯，或在松岭镇的露天冰场对弈。

[代码导读](docs/ARCHITECTURE.md) · [协作开发](CONTRIBUTING.md) · [玩家指南](docs/PLAY.md) · [Linux 部署与备份](DEPLOY.md) · [雪山素材说明](MOUNTAINS.md)

| 雪峰镇 | 霞谷镇 | 松岭镇 |
| :---: | :---: | :---: |
| ![雪峰下的钟楼和缆车](src/assets/lookout.webp) | ![晚霞中的河道与石桥](src/assets/bridge.webp) | ![灯光下的露天冰场](src/assets/rink.webp) |

## 本地运行

安装 Node.js 24 或 22.13 及以上的 22.x 版本。仓库已包含构建好的 `dist/`，运行游戏无需安装 npm 依赖。已经下载项目的用户可直接在项目根目录执行最后一行。

```sh
git clone https://github.com/a1581105331-afk/alpenlicht.git
cd alpenlicht
node server.mjs
```

打开 [本地小镇](http://127.0.0.1:8787/)。macOS 也可以双击 `start-demo.command`。保留终端窗口，按 Ctrl+C 停止服务。默认只监听本机，数据保存在 `data/village.sqlite`。网页依赖同源 API，请通过服务地址访问。

## 第一次进镇

1. 点「步入小镇」，用 WASD 或手机摇杆移动，点雪路可自动绕行。拖动视角时，**上拖抬头，下拖低头**。按 V 或点「第三人称」切换视角。按 M 打开地图，走近雪人按 E 问路。
2. 点「入住」随机分房，或用「挑小屋」选楼。每镇有 6 栋住宅、24 间房。请在 30 分钟内「保存并点亮」，再通过「钥匙」备份小屋钥匙。点亮后再回屋，就能在 [3D 房间](docs/PLAY.md#走进小屋)里走动。打开自己屋里的[衣柜](docs/PLAY.md#衣柜)，可以换外套、围巾和帽子。
3. 用另一款浏览器或无痕窗口进入同一镇，试试串门和送礼。街头按 B 合作堆雪人，长按空格瞄准雪球。按 G 点亮呲呲花。同镇街上同时有至少三支亮着，就能一起看烟花。
4. 点「换小镇」再步入街道。霞谷镇的[七桥护灯](docs/PLAY.md#七桥护灯)要在修船与双倍得分之间选航线。松岭镇的[月光冰壶](docs/PLAY.md#月光冰壶)可以挑战三档电脑，或两个人共用一台设备轮流投壶。也可以在活动介绍页选择放河灯或自由滑冰。
5. 第一次点击、触摸或按键时开启[场景音乐](docs/PLAY.md#场景音乐)。点扬声器静音，点旁边的箭头查看曲名和调整音量。静音、音量和战绩都保存在当前浏览器。

**已保存的照片、贺卡和留言对访客可见。** 同一站点通过 Cookie 记住住户。换设备、清理站点数据或切换域名前，请先[备份小屋钥匙](docs/PLAY.md#钥匙与隐私)。不要分享钥匙。

## 参与项目

欢迎[反馈问题或建议](https://github.com/a1581105331-afk/alpenlicht/issues/new/choose)，也可以 [Fork 仓库](https://github.com/a1581105331-afk/alpenlicht/fork)并提交 Pull Request。参与前请阅读[贡献指南](CONTRIBUTING.md)和[行为准则](CODE_OF_CONDUCT.md)。发现安全漏洞时，请按[安全政策](SECURITY.md)私下报告。

## 开发与测试

先读[代码导读](docs/ARCHITECTURE.md)了解模块如何协作，再看[分支与提交流程](CONTRIBUTING.md)。在项目根目录运行 `npm ci` 安装依赖，再用 `npm run check` 依次检查格式、构建并运行测试。

| 命令 | 用途 |
| --- | --- |
| `npm run format` | 统一源码格式 |
| `npm run build` | 重建 `dist/`，预压缩静态文件并从街区生成雪球碰撞和镜头避障数据 |
| `npm test` | 测试入住与存储、布置与留言、室内漫游、导航、多人交互、衣柜外观、雪球命中、滑雪重放、航道通关及冰壶对局 |
| `node test/load.mjs` | 24 个独立会话和事件流，模拟 24 人并发入住、6 人并发保存、8 人并发拜访 |
| `node test/movement-load.mjs` | 24 人同镇以 5 Hz 移动 12 秒，需 macOS 或带 `/bin/ps` 的 Linux |
| `node test/storage.mjs` | 测量大量不同图片、重复图片与全部退房后的数据库空间 |

构建不影响 `data/`。完成后重启本地服务并刷新页面，将构建结果与源码一起提交。发布前还应在手机和电脑上检查 WebGL、图片选择器和拖动操作。

三个负载脚本都使用本地临时数据库。可给 `test/load.mjs` 传入一张最长边不超过 512 像素、大小不超过 48 KiB 的静态 WebP，模拟每间房保存三份相同图片。

## 目录

| 路径 | 职责 |
| --- | --- |
| `server.mjs`、`server/`、`manage.mjs` | HTTP 与 SQLite、图片存储、实时互动和房间管理 |
| `src/index.html`、`src/main.js`、`src/live.js` | 页面入口、界面交互、事件订阅与重连 |
| `src/world/` | Three.js 街区、木屋、山林、人物、相机和寻路 |
| `src/atlas/` | 步行地图绘制、坐标投影、缩放和目的地 |
| `src/room/` | 房间编辑、可走动的 3D 小屋、衣柜、照片压缩、节日摆件和烘焙 |
| `src/activities/` | 雪人向导、街头玩雪、烟花、雪道与滑雪镜头、七桥护灯和月光冰壶 |
| `src/shared/` | 浏览器与服务端共用的滑雪模拟、雪球飞行判定和外观白名单 |
| `src/music.js`、`src/music-player.js`、`src/music-controls.js` | 场景识别、音频加载与切换、音乐按钮和音量面板 |
| `src/assets/` | 雪山全景、小镇明信片、分享封面与七首场景配乐 |
| `build.mjs`、`dist/` | 构建脚本、可运行的前端资源与第三方许可 |
| `test/`、`deploy/` | 功能与负载测试、Linux 部署示例 |

## 部署与资源占用

小内存 Linux 主机可直接运行一个 Node.js 进程，由同机反向代理提供 HTTPS。SQLite 使用 WAL、事务与唯一约束。在线位置、礼物投递、雪人与烟花依赖进程内状态，多进程之间不共享这些信息。详见[部署指南](DEPLOY.md)。

- **同步**　入住、点灯、位置和街头互动复用一条 SSE 连接。移动时每 200 毫秒最多上报一次变化，静止时每 10 秒保活。服务合并位置增量，限制并发和请求体大小。客户端切到后台后暂停绘制，30 秒后断开事件流。
- **加载**　状态摘要使用 `?brief=1`，进屋才读取照片和物品。地图、布置编辑器、3D 小屋、衣柜、护灯和冰壶脚本、兼容旧浏览器的 WebP 编码器按需加载。浏览器生成街道与建筑，首次开滑时构建山顶赛段，按距离分段显示。持续低帧率时自动降低分辨率。
- **存储**　服务只保存最终布置和压缩图片。同图去重，换图或退房会回收未引用的图片。每间房最多 3 张图，每张最多 48 KiB。72 间房的图片净载荷上限为 10.125 MiB，另需为索引、留言、预写日志、程序和备份留出空间。

<details>
<summary>本地参考测量与适用范围</summary>

- 初始 HTML、CSS 和脚本合计约 297 KiB（gzip），另按所在小镇加载一张约 125–271 KiB 的 WebP 雪山远景。首次进入七桥护灯或月光冰壶时分别追加约 19 KiB 或 15 KiB 的压缩脚本。第三人称视角按需加载所在镇的约 64–69 KiB 避障数据。七首音乐合计约 3.5 MiB，只按需获取当前曲目，每首约 424–580 KiB。
- 在 Apple M1 和 Node.js 22.23.1 上进行的一次移动测试中，1,440 次上报全部成功。服务端采样峰值 RSS 为 66.09 MiB，平均 CPU 占用约为单核的 4.91%，位置同步延迟 p95 约 210 毫秒，数据库没有增长。此测试不含 TLS、反向代理、图片操作或浏览器渲染。
- 写入 216 张不同的 WebP（平均约 45.5 KiB）时，临时数据库目录约 10.47 MiB。216 个位置共用一张图时约 0.58 MiB，全部退房后约 0.75 MiB。包括 WAL 与共享内存文件，结果随写入和检查点时机变化。

实际并发能力需在目标服务器复测。部署时只需运行包和 Node.js，保留同一版本的 `src/shared/`，不要复制开发依赖、测试数据或本地数据库。

</details>

## 场景参考

建筑与街巷参考了[采尔马特老村](https://zermatt.swiss/en/p/viewpoint-old-part-of-the-village-01tVj000005DpoLIAS)和[格里门茨](https://www.myswitzerland.com/en-ch/destinations/grimentz/)，雪峰、山谷和缆车参考了[格林德尔瓦尔德](https://www.myswitzerland.com/en-ch/destinations/grindelwald/)和[文根](https://www.myswitzerland.com/en-ch/destinations/wengen/)。三维建筑、近景地形和房间插画由代码绘制。远处雪山采用内置图像生成工具制作的全景素材，[素材说明](MOUNTAINS.md)记录了文件名和提示词。

## 许可证

项目使用 [MIT 许可证](LICENSE)。复制或分发本项目或其实质性部分时，请保留版权和许可声明。随构建产物提供的 [Three.js](dist/THREE-LICENSE.txt)、[@jsquash/webp](dist/JSQUASH-LICENSE.txt) 和 [libwebp](dist/LIBWEBP-LICENSE.txt) 各自沿用原许可。部署和分发时，请保留 `dist/` 中的所有许可文件。
