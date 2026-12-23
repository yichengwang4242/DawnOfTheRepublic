# 共和国的黎明 · Dawn of the Republic

**v0.4.0**　单人历史政治模拟。每回合一个月。处理公文，选择改革，争取社会各派支持，面对可能提前终结任期的危机。

| 剧本 | 短局 | 完整 | 关键抉择 |
| --- | ---: | ---: | --- |
| 魏玛德国 · 1919 | 18 个月 | 60 个月 | 在赔款、就业和通胀之间维持政府信用 |
| 韩国 · 1960 | 18 个月 | 48 个月 | 处理军中密谋、农村债务和经济发展 |
| 法国 · 1848 | 10 个月 | 51 个月 | 应对六月危机，争取乡村选票，面对总统选举 |
| 哥伦比亚 · 1948 | 20 个月 | 29 个月 | 在两党仇杀中压住乡间暴力，让自由党留在选举里 |
| 墨西哥 · 1911 | 16 个月 | 61 个月 | 在起义的农民与密谋的将军之间，活过1913年2月的首都兵变 |

## English / 简体中文

Select **English** above the title or in the in-game menu. Choose a country, select Short or Full, then press **New game**. Review all pending briefs, spend political capital on reforms if you wish, and end the month. Read the paper to see the consequences. You can change languages without restarting. Each scenario shares its autosave and manual save across both languages and campaign lengths.

标题页或局内菜单可切换语言。语言偏好保存在本机，切换不会重开本局。英文全部从中文逐条人工翻译（不使用机器翻译），术语和人名统一按 [docs/english-style.md](docs/english-style.md)。

The English catalog is split in two: `assets/scripts/core/English.ts` holds the interface and text that several scenarios share, and each scenario has its own `assets/resources/scenarios/<id>/english.json`, downloaded only when that scenario is opened in English. It is translated by hand from the Chinese, with no machine translation; terms, names and style follow [docs/english-style.md](docs/english-style.md). Entries may contain placeholders such as `{date}` or `{policy}`: the filled-in Chinese is matched to the whole English sentence, so word order follows the English. A scenario’s own entries take precedence over the shared ones (国会 is the National Assembly in Korea and Congress in Mexico). Keep canonical scenario data unchanged when editing translations, and add an English entry for every new Chinese string. Run `npm test` to check display strings, placeholders and save compatibility.

## 手机与桌面

五个剧本共用同一份 Web 构建。进入标题页，点选国名和年份，选择短局或完整模式，再点「新的执政」。横屏和竖屏的简介都可独立滚动。若载入失败，可改选其他剧本或重试。

每个剧本各有一个自动档和一个手动档。**同一剧本的短局与完整模式共用这两个存档位**。开始新局会更新该国自动档，保留旧进度请先手动存档。存档保存在当前浏览器的站点数据中，换设备、网址或浏览器不会自动同步。Mac 应用与网页使用不同的存档空间。

Web 发布包解压后可直接部署到静态网站，入口为根目录的 `index.html`。请使用 HTTP 或 HTTPS，直接双击 HTML 会影响资源加载。源代码包需要先构建。Git 仓库没有自动上线或发布脚本。

## 开发和检查

使用 Cocos Creator **3.8.8** 和 Node.js **24**。根目录安装开发依赖后即可测试核心逻辑，无需启动编辑器。

```sh
npm ci
npm run validate
npm run typecheck
npm test
```

`tests/title.test.cjs` 使用记录控件的模拟界面执行标题页布置和回调，不覆盖实际字体、渲染或真机触摸。其余测试包括六种模式的存档恢复、政策结算与事件判定。

用 Cocos 打开根目录即可导入工程，场景为 `assets/scenes/Main.scene`。在 macOS 可从工程根目录单独执行以下命令构建。

```sh
/Applications/Cocos/Creator/3.8.8/CocosCreator.app/Contents/MacOS/CocosCreator --project "$PWD" --build "platform=web-mobile;debug=false;startScene=49a3f6f3-595e-4ba6-95e6-33b20ab1edb3"
```

构建完成后，运行 `npm run verify:web` 核对剧本目录和全部剧本 JSON（五个剧本，共 31 份）。运行 `npm run serve` 仅在本机监听 8361 端口。如需在可信局域网内用手机试玩，可改用 `node tools/serve-web.cjs 8361 0.0.0.0`，在手机浏览器访问电脑局域网 IP 的 8361 端口。测试后用 Ctrl+C 停止。

桌面版需先生成 Web 包，再在 `desktop/` 执行 `npm ci` 和 `npm run build:mac`。输出到 `desktop/out/`，按需另行签名和公证。可通过环境变量 `ELECTRON_ZIP_DIR` 指向已有的 Electron 运行时压缩包目录。

## 工程结构

- `assets/scripts/core` 包含模拟、结局与存档逻辑。
- `assets/resources/scenarios` 包含剧本目录和每个国家的六类数据。
- `assets/scripts/ui` 和 `platform` 分别处理界面和 Cocos 适配。
- `docs/` 保留早期设计和模拟记录，历史版入口、截图、参数以对应版本为准。
- `build/`、`release/`、运行时、依赖和编辑器缓存仅在本机保留，分发时请把压缩包作为独立附件。
