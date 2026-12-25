# 参与雪岭之夜开发

欢迎提交问题、改进文档和贡献代码。任何人都可以通过 Fork 和 Pull Request（PR）参与，无需仓库邀请。请遵守[行为准则](CODE_OF_CONDUCT.md)。

- 报告问题或讨论新玩法前，先搜索[已有 Issues](https://github.com/a1581105331-afk/alpenlicht/issues)。较大的改动建议先讨论方案。
- 如发现安全漏洞，请按[安全政策](SECURITY.md)私下报告，避免在公开的 Issue、分支或 PR 中披露细节。
- 提交前请确认你有权按项目的 [MIT 许可](LICENSE)分享原创贡献。引入第三方代码或素材时，在 PR 中注明来源和许可，保留相关版权声明。

## 首次参与

安装 Git 和 Node.js 24 或 22.13 及以上的 22.x 版本。将[项目 Fork 到自己的账号](https://github.com/a1581105331-afk/alpenlicht/fork)，保留仓库名 `alpenlicht`。将下面的 `YOUR-USERNAME` 换成你的 GitHub 用户名。

```sh
git clone https://github.com/YOUR-USERNAME/alpenlicht.git
cd alpenlicht
git remote add upstream https://github.com/a1581105331-afk/alpenlicht.git
```

`origin` 指向你的 Fork，`upstream` 指向原仓库。用 `git remote -v` 可以核对地址。推送时使用自己的 Git 凭据，切勿共享账号、访问令牌、SSH 私钥或服务器密码。

## 开始一项改动

确认当前工作区干净后，从原仓库最新的 `main` 新建分支。下面以修复相机拖动为例，每项改动请使用独立的分支名。

```sh
git fetch upstream
git switch --no-track -c fix/camera-drag upstream/main
npm ci
npm start
```

打开 [本地小镇](http://127.0.0.1:8787/)。启动时使用已有的 `dist/`，数据写入本地 `data/`。按 Ctrl+C 停止服务。修改前端后执行 `npm run build`，再启动服务并刷新页面。

## 在哪里改

| 任务 | 入口 |
| --- | --- |
| 页面与实时连接 | `src/main.js`、`src/live.js` |
| 三维街景、镜头、地图 | `src/world/`、`src/atlas/` |
| 小屋、烘焙、雪地活动 | `src/room/`、`src/activities/` |
| 七桥护灯、月光冰壶 | `src/activities/river-game.js`、`curl-game.js` 负责规则，`winter.js` 管理开局、暂停与退出 |
| 滑雪、雪球物理与衣柜外观 | `src/shared/` |
| API、存储与多人同步 | `server.mjs`、`server/` |
| 自动化测试与负载脚本 | `test/` |

滑雪计分和雪球命中由浏览器与服务端共用一套计算逻辑。修改 `src/shared/` 时，对照检查客户端预览、服务端重放或命中判定，给受影响的场景补测试。街道、建筑碰撞范围变化后，重新构建可同步生成 `dist/street-bounds.dat`。

修改实时事件时，一起检查 `server/presence.mjs` 与 `src/live.js`。新增字段尽量提供默认值，考虑仍在运行的旧页面。变更事件格式或存档结构时，在 PR 中说明兼容性、升级步骤和是否需要刷新。

## 注释约定

本项目参照[阿里巴巴《Java 开发手册》的注释规约](https://github.com/alibaba/p3c/blob/master/p3c-gitbook/编程规约/注释规约.md)，在 JavaScript 中使用 [JSDoc](https://jsdoc.app/tags-param)。示例见[相机俯仰](src/world/camera.js)和[实时连接](src/live.js)。

- 文件开头用 `@file` 说明模块负责什么。类标明维护者和创建日期，成员字段注明业务含义。
- 公共函数用 `/** … */` 说明用途，按实际签名填写 `@param` 和 `@returns`。可能失败的接口补充 `@throws`。坐标、时长和房号写清单位与取值范围。
- 复杂判断要说明原因。例如，为什么重连后必须丢弃旧连接的回复。单行说明写在对应语句上方，多行说明使用块注释。
- 修改接口时同步更新说明和测试。废弃代码交由 Git 保留。需要跟进的 TODO 或 FIXME 注明负责人、记录日期和预计处理时间。

## 提交前验证

```sh
npm run format
npm run check
npm start
```

`check` 依次执行格式检查、构建和自动化测试。再按改动范围选择浏览器验证。

- **画面与操作**　试试步入小镇、拖动视角和打开地图。上拖应抬头，下拖应低头。触控改动用手机复测。
- **多人互动**　普通窗口和无痕窗口进入同一镇，确认能互相看到移动、离场和重新加入。按需测试雪球、赠礼和烟花。
- **持久化与计分**　试用测试素材布置小屋，保存、刷新后核对摆件。改动雪道时，检查练习、排位和排行榜。

## 发起 Pull Request

1. 用 `git status --short` 和 `git diff` 查看改动。用 `git add` 选取本次源码、测试与文档。如构建结果有变化，运行 `git add -A -- dist/`，把新文件和旧文件的删除一起提交。直接修改 `dist/` 会在下次构建时被覆盖。
2. 用 `git diff --cached --stat` 和 `git diff --cached --check` 核对暂存内容。排除 `data/`、SQLite 文件、玩家照片和小屋钥匙、`.env`、凭据、日志、备份、部署压缩包及 `node_modules/`。保留构建生成的 `dist/` 内的 `.gz` 文件。
3. 运行 `git commit -m "修复街道相机拖动方向"`，将示例描述换成本次改动，再运行 `git push -u origin HEAD`。
4. 在 GitHub 上打开你的 Fork，点击 **Compare & pull request**。确认目标是 `a1581105331-afk/alpenlicht` 的 `main`，来源是你的改动分支。按模板说明改动目的、验证步骤和结果。界面改动可附不含玩家信息的截图。
5. 收到反馈后，在同一分支继续提交并运行 `git push`。已有的 PR 会自动更新。

面向 `main` 的 PR 会通过 GitHub Actions 运行 `npm run check`。首次贡献可能需要等待维护者批准运行。可以在 PR 的 **Checks** 页查看结果。

多人同时改动前端时，优先合并源码并解决冲突，再运行 `npm run check` 生成统一的构建结果。更多信息见[项目首页](README.md)和[玩家指南](docs/PLAY.md)。
