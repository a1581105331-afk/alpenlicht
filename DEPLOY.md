# 雪岭之夜部署指南

在 1 核、1 GB 内存的 Linux 主机上，推荐用 systemd 管理一个 Node.js 进程，数据保存在本机 SQLite。也可以选择 Docker Compose。两种方式都在宿主机的 `127.0.0.1:8787` 提供服务，一台主机上选一种即可。

## 1. 准备运行文件

仓库已包含构建好的 `dist/`。若修改了源码，请先在开发机执行 `npm ci`、`npm run build` 和 `npm test`。服务器运行预构建版本无需安装前端依赖。

将以下文件按原有目录放在服务器的 `/srv/alpenlicht`。

| 用途 | 文件 |
| --- | --- |
| 应用入口与房间管理 | `server.mjs`、`manage.mjs` |
| 服务端模块 | `server/` 下的全部 `.mjs` 模块及 `server/languages.dat` 离线语言索引 |
| 客户端和服务端共用的规则 | `src/shared/` 下的全部 `.js` 文件，包含滑雪、雪球和衣柜外观校验 |
| 前端及街道碰撞数据 | 完整的 `dist/`，保留 `.gz` 文件、`assets/camera-*.grid` 和 `street-bounds.dat` |
| 部署配置 | `deploy/`，使用容器时另带 `Dockerfile`、`.dockerignore` 和 `compose.yaml` |

无需上传开发机的 `data/`、`node_modules/`、日志和备份。新旧版本的街道和物理规则可能有差异，请将上表的文件作为一组发布。

语言识别复用当前的代理信任设置。只有反向代理独占后端入口且覆盖转发头时才使用 `TRUST_PROXY=1`。首次请求 `GET /api/language` 只返回语言代码。索引缺失、地址属于内网或无匹配地区时，由浏览器语言决定。服务器不需要调用外部定位服务。

更新地区数据时，从 [user-country 发布页](https://github.com/sapics/ip-location-db) 下载 `user-country-ipv4.csv`、`user-country-ipv6.csv`，以及对应的 `.csv.sha256` 校验文件。四个文件放在同一目录，在开发机运行 `python3 tools/build-language-map.py 目录路径`。校验成功后重新发布并重启服务，原始 CSV 无需上传。生产环境无需安装 Python。

## 2. 启动应用

### 方式 A · Node.js 与 systemd

使用 Node.js 24 或 22.13 及以上的 22.x 版本。先在服务器上试跑。

```sh
cd /srv/alpenlicht
node --version
HOST=127.0.0.1 PORT=8787 DATA_DIR="$PWD/data" node server.mjs
```

在另一个终端运行 `curl -fsS http://127.0.0.1:8787/ >/dev/null`。确认正常后按 Ctrl+C 结束试跑。

检查 `command -v node` 指向的可执行文件。若路径与 [服务文件](deploy/alpenlicht.service) 中的 `/usr/bin/node` 不同，请先调整 `ExecStart`。服务使用动态用户且启用 `ProtectHome`，Node.js 和项目文件都应位于该用户可读取的系统目录。

```sh
sudo install -m 0644 deploy/alpenlicht.service /etc/systemd/system/alpenlicht.service
sudo systemctl daemon-reload
sudo systemctl enable --now alpenlicht
sudo systemctl status alpenlicht --no-pager
sudo journalctl -u alpenlicht -n 50 --no-pager
```

systemd 将正式数据保存在 `/var/lib/alpenlicht/`。试跑目录 `data/` 与正式数据相互独立。

### 方式 B · Docker Compose

```sh
cd /srv/alpenlicht
docker compose config --quiet
docker compose up -d --build
docker compose ps
docker compose logs --tail 50 app
```

容器内的应用监听 `0.0.0.0:8787`，Compose 只映射到宿主机回环地址。数据保存在 `alpenlicht-village` 卷中，重建镜像时沿用原卷。**执行 `docker compose down -v` 会删除持久卷。**

## 3. 通过独立子域名提供 HTTPS

在开发机上执行 `SHARE_ORIGIN=https://village.example.com npm run build`，将域名换成自己的 HTTPS 地址，末尾不加斜杠。这样 X 和其他链接预览服务能直接从首页读取公开封面的绝对地址。默认构建保留相对路径。公开仓库提交前，请用不带站点地址的 `npm run build` 重新构建。

以下示例使用 `village.example.com`。请将所有示例域名替换为自己的完整主机名，确认 DNS 指向服务器，再为同机反向代理放行入站 TCP 80 和 443。保留 SSH 等管理连接，8787 只供本机访问。

在应用仅接受可信代理转发时，设置以下变量。systemd 读取 `/etc/alpenlicht.env`，Compose 读取项目根目录下的 `.env`。地址末尾不要加斜杠。

```ini
TRUST_PROXY=1
PUBLIC_ORIGIN=https://village.example.com
```

运行 `sudo systemctl restart alpenlicht` 或 `docker compose up -d` 应用配置。接下来选择一个代理。若已有其他网站，请将小镇作为单独的站点加入现有配置。

### Caddy

将 [Caddy 站点示例](deploy/Caddyfile.example) 的域名换成实际主机名，把站点块加入 `/etc/caddy/Caddyfile`。Caddy 负责证书签发、续期和 HTTP 跳转，所有请求转给同一个 Node.js 服务。保留事件流的即时转发，避免在代理或 CDN 缓存 `/api/`。

```sh
sudo caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile &&
sudo systemctl reload caddy
```

以上命令适用于已运行且支持重载的 Caddy 服务。若关闭了管理接口，请在验证通过后安排重启。

### Nginx

准备好证书和自动续期，再修改 [Nginx 示例](deploy/nginx.conf) 中的主机名、证书路径与站点目录。确认 Nginx 能读取 `dist/`，已加载 MIME 类型，并通过 `nginx -V` 确认支持 `--with-http_gzip_static_module`。若未启用该模块，可去掉 `gzip_static on;`。

下面的命令适用于在 `http` 块内加载 `conf.d/*.conf` 的主机。

```sh
sudo install -m 0644 deploy/nginx.conf /etc/nginx/conf.d/alpenlicht.conf
sudo nginx -t && sudo systemctl reload nginx
```

示例让 Nginx 直接提供静态文件，首页每次校验，带哈希的资源长期缓存。API 请求体上限为 220 KiB。实时事件流关闭代理缓冲和缓存。

## 4. 验收与排查

先检查本机服务，再通过正式 HTTPS 地址复测。第二个请求应返回 `text/event-stream` 并保持连接，按 Ctrl+C 退出。

```sh
curl -fsS http://127.0.0.1:8787/api/state >/dev/null
curl -iN https://village.example.com/api/events
```

在包含测试脚本的开发机上，可以用 Python 3 验证匿名会话、跨域限制、资源压缩和缓存，以及两位访客的移动和离场。测试会在第三个镇短暂显示两个访客，不占用房间。

```sh
python3 test/check-online.py https://village.example.com
```

| 现象 | 检查项目 |
| --- | --- |
| 首页可开，接口返回 403 | 检查浏览器地址与 `PUBLIC_ORIGIN` 的协议、域名和端口是否一致，确认代理传入正确的站点名与协议。 |
| 其他旅人不动或消息成批到达 | 检查 `/api/people?town=0` 等事件流是否被缓冲或缓存，确认所有请求都抵达同一进程。 |
| 找不到原来的小屋 | IP 和域名不共享浏览器身份。切换前在旧站保存点灯并备份小屋钥匙，换站后先选「找回小屋」，再考虑新入住。 |
| 更新后滑雪计分或投掷异常 | 确认共享模块、前端与街道碰撞数据来自同一次构建，刷新已打开的游戏页面。 |

上线前可用两个独立浏览器会话验证结伴堆雪人、互赠点心和小屋访问，再完成一次滑雪排位赛，核对积分榜。需要验证合放烟花时，请让三位玩家在同一个镇同时点燃呲呲花。

## 5. 容量与数据

- 每镇最多 32 条多人连接和 24 间住宅，两项独立计数。实际并发能力需在目标机器上测试。
- 在线位置、雪人、飞行中的雪球和烟花保存在进程内。服务重启后玩家会重连，临时场景会重置。每镇最多保留 48 个雪人，15 分钟后自动融化。
- 小屋、照片、留言、手作和成绩存入 SQLite。每户最多保存 12 份未送出的手作，每镇最多保留 100 个匿名滑雪成绩。服务端对排位赛输入重放验证，每次最多 9000 步，练习模式不提交成绩。
- SQLite 定期执行 WAL 检查点。写入期间 WAL 可能暂时超过 384 KiB，避免手动删除运行中的数据库或日志文件。Compose 限制应用日志为两份、每份 512 KiB。宿主机日志、镜像、证书和备份需另计空间。

## 6. 备份与升级

请在维护时段停止应用，备份整个数据目录，包括仍然存在的 SQLite 日志文件。备份中含有用户内容，请放在非公开位置，验证可读后再转存。不要把备份放入 Git 仓库。

**systemd** 可用下面的命令生成一次停服备份。使用目录末尾的斜杠进入 systemd 管理的数据目录。

```sh
sudo systemctl stop alpenlicht
sudo sh -c 'umask 077; tar -C /var/lib/alpenlicht/ -czf "/root/alpenlicht-$(date +%Y%m%d-%H%M%S).tar.gz" .'
sudo systemctl start alpenlicht
```

**Compose** 可在项目目录执行以下命令，将数据复制到用户主目录下的私有备份目录。

```sh
backup="$HOME/alpenlicht-backups/$(date +%Y%m%d-%H%M%S)"
mkdir -p -m 700 "$backup"
docker compose stop app
docker compose cp app:/var/lib/alpenlicht/. "$backup/"
docker compose start app
```

升级时先确认备份成功。停止旧应用，保留数据目录、卷和环境变量，同步替换第 1 节列出的运行文件。systemd 使用 `sudo systemctl start alpenlicht` 启动，若修改了服务单元请先运行 `sudo systemctl daemon-reload`。Compose 使用 `docker compose up -d --build`。完成后复测 HTTPS、实时同步和已保存的小屋。

## 7. 预览与释放房间

房间管理工具只在主机上运行，不需要对外开放管理端口。列表仅显示编号、地址和状态。下例预览镇编号 0 的房编号 3，实际编号请按列表选择。镇编号范围为 0–2，房编号范围为 0–23。

**systemd** 运行时使用服务身份。若 Node.js 路径不同，请和服务文件保持一致。

```sh
sudo -u alpenlicht env DATA_DIR=/var/lib/alpenlicht /usr/bin/node /srv/alpenlicht/manage.mjs list
sudo -u alpenlicht env DATA_DIR=/var/lib/alpenlicht /usr/bin/node /srv/alpenlicht/manage.mjs release 0 3
```

**Compose** 在项目目录执行以下命令。

```sh
docker compose exec app node manage.mjs list
docker compose exec app node manage.mjs release 0 3
```

**手动试跑** 时，指定已有数据库所在目录。工具不会创建新库。

```sh
DATA_DIR="$PWD/data" node manage.mjs list
DATA_DIR="$PWD/data" node manage.mjs release 0 3
```

**确认释放将删除布置、照片、未送出的手作和屋主收发的留言。** 先备份，再核对地址与状态。确需执行时，在原预览命令末尾加上 `--confirm` 和本次显示的 12 位确认码。若住户已变更，旧确认码会失效。操作后刷新浏览器查看新状态。
