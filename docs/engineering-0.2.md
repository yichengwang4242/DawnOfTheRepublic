# 共和国的黎明 · 内阁版 0.2.0

2026-12-17 开发副本。新版发布包文件名含「内阁版」或 cabinet。旧版包和历史模拟记录保留供对照。Mac 使用独立应用名与标识符，默认从空存档开始。下方早期版本说明中的界面截图、种子结果与应用名称以本节为准。

- 办公室优先呈现剧本重点、首要危机和幕僚意见。点「完整报告」查看详细数据。
- 政策的 brief 两项分别为影响与风险。展开详情可查看成本、派系、条件与本月末推演。派系卡展开后可筛选其支持的政策，点击筛选栏恢复全列表。
- 号外在头条优先级达到 95 或临界危机首次计数时出现。其余月份到办公室或档案翻阅。配文独立随机，旧版种子对应的后续事件可能变化。
- 存档正文与日期合并写入，兼容读取旧格式。游戏结束时从实际决策记录回顾任期。
- 使用 Cocos Creator 3.8.8 重新打开工程可刷新临时目录。游戏脚本使用根 tsconfig，测试与工具使用 tests/tsconfig.json。执行 node --import tsx --test tests/*.test.ts 运行测试。
- 本机 Mac 构建使用 Apple Silicon，采用临时签名，未公证。早期版本的平衡统计未重新标定。

---

# 共和国的黎明（Dawn of the Republic）

一款 2D 单机历史政治模拟游戏，手机上以竖屏为主，每回合一个月。玩家要处理公文、推行或撤销政策，在各阶层之间权衡，最终走向由自己的决策形成的结局。目前有五个剧本，在标题页切换：

- **德意志国 · 1919**：1919 年 1 月接手新生的魏玛共和国，面对战败、革命、封锁、赔款和通货膨胀。**短局** 18 回合（至 1920 年 6 月的国会选举，默认），**完整** 60 回合（至 1923 年 12 月）。
- **大韩民国 · 1960**：四月革命之后，1960 年 8 月以第二共和国内阁总理的身份组阁，面对贫困、失业、春荒、对美援的依赖、清算旧政权的压力和军中的密谋。**短局** 18 回合（至 1962 年 1 月的预算与内阁信任表决，默认），**完整** 48 回合（至 1964 年 7 月的民议院选举）。
- **法兰西 · 1848**：二月革命之后，1848 年 3 月以临时政府首脑的身份接手第二共和国，面对银行挤兑、国库见底、巴黎的国家工场与失业工人、怨恨“45 生丁”的农民，以及一位姓波拿巴的候选人。**短局** 10 回合（至 1848 年 12 月的总统选举，默认），**完整** 51 回合（至 1852 年 5 月的大选）。
- **哥伦比亚 · 1948**：盖坦遇刺、波哥大燃烧之后，1948 年 4 月以保守党少数派总统的身份收拾残局，面对两党在乡间的仇杀、党派化的警察、咖啡与外汇，以及一次可能只有一位候选人的总统选举。**短局** 20 回合（至 1949 年 11 月的总统选举，默认），**完整** 29 回合（至 1950 年 8 月的总统交接）。设计见 [scenario-colombia1948.md](scenario-colombia1948.md)。
- **墨西哥 · 1911**：革命推翻波菲里奥·迪亚斯之后，1911 年 11 月以民选总统的身份就职，手里却只有旧政权的联邦军；面对要土地的村庄、被遣散的革命老兵、心怀不满的将军和美国大使馆。**短局** 16 回合（至 1913 年 2 月的首都兵变，默认），**完整** 61 回合（至 1916 年 11 月的总统交接）。设计见 [scenario-mexico1911.md](scenario-mexico1911.md)。

- 引擎：Cocos Creator **3.8.8**（3.8.x 均可），TypeScript
- 目标平台：微信小游戏（竖屏）；同时兼容桌面浏览器和移动浏览器（手机竖屏、横屏均可）
- 无联网、无服务器、无账号、无付费；存档只保存在本机

---

## 1. 启动方法

### 1.1 在 Cocos Creator 中运行

1. 用 Cocos Dashboard 选择“添加项目”，打开本目录（或直接用 Creator 3.8.8 打开）。第一次打开时，编辑器会导入资源并生成 `library/`、`temp/`，需要一两分钟。
2. 打开场景 `assets/scenes/Main.scene`。
3. 点击编辑器顶部的“预览”按钮，在浏览器中运行。

场景里只有 Canvas、UI 相机和挂在 Canvas 上的 `GameRoot` 组件，全部界面在运行时由代码生成。即使在编辑器里新建空场景，也只需要放一个 Canvas：若场景中没有 `GameRoot`，它会自动挂到 Canvas 上。

### 1.2 命令行构建并在浏览器中运行

```bash
/Applications/Cocos/Creator/3.8.8/CocosCreator.app/Contents/MacOS/CocosCreator --project "$PWD" --build "platform=web-mobile;debug=false;startScene=49a3f6f3-595e-4ba6-95e6-33b20ab1edb3"
```

```bash
node tools/serve-web.cjs 8360 127.0.0.1
```

然后在浏览器中打开 `http://localhost:8360`。如果要发布桌面网页版，把 `platform` 改为 `web-desktop`。

**用手机试玩（同一个 Wi-Fi）**：把地址改成 `0.0.0.0` 启动，手机打开 `http://<电脑的局域网 IP>:8361`。只在自己家或办公室的网络里这样做。

```bash
node tools/serve-web.cjs 8361 0.0.0.0
```

`serve-web.cjs` 只用 Node 自带模块，会用 gzip 压缩传输（裁剪后的引擎 `cc.js` 从 1.5 MB 降到约 0.4 MB），并在终端里打印每台设备的浏览器型号，以及哪些文件传到一半被断开（`ABORTED`）。手机或微信里打不开时，先看这里。`python3 -m http.server` 也能用，但不压缩，出了问题也看不出原因。

**启动提示**：同一个构建扩展还会在 `index.html` 里注入一段启动提示（`tools/patch-web-boot.cjs`）。加载时显示“正在加载……N 秒”；文件加载失败、脚本出错或 40 秒仍未进入游戏时，在屏幕上列出错误、浏览器型号和已加载的文件，试玩者截图即可反馈。游戏启动后由 `GameRoot.start()` 调用 `window.__dotrBooted()` 移除提示。

**手机网页的清晰度**：Cocos 3.8 的网页版把画布的像素密度上限写死为 2，而多数手机是 3 倍屏，画面会被浏览器放大 1.5 倍而发糊。项目自带的构建扩展 `extensions/sharp-web` 会在每次构建 web-mobile / web-desktop 之后，把这个上限改为 3（构建日志中有一行 `[sharp-web] 像素密度上限已改为 3`）。如果扩展没有加载，可以手动执行：

```bash
node tools/patch-web-dpr.cjs build/web-mobile
```

脚本可以重复执行；找不到要改的代码时会报错退出（返回值 2），升级引擎后请检查。微信小游戏使用真实像素密度，不需要这一步。文字按实际像素密度渲染（`GameRoot` 中的 `UI.textScale`，最高 4 倍）。

### 1.3 发布为微信小游戏（需要在编辑器中完成）

1. 菜单“项目 → 构建发布”，平台选择“微信小游戏”。
2. 设备方向选 **portrait**（竖屏），初始场景选 `Main`，填写自己的 AppID（没有可先用测试号）。
3. 点击“构建”，再用微信开发者工具打开 `build/wechatgame`。

游戏使用 `sys.localStorage` 存档（引擎在小游戏端会自动对应到 `wx.setStorageSync`），没有用到任何网络接口。

### 1.4 必须在 Cocos 编辑器中完成的操作

| 操作 | 说明 |
|---|---|
| 首次导入项目 | 生成 `library/`、`temp/` 和缺少的 `.meta` 文件（剧本 JSON、各脚本的 meta 会自动生成） |
| 微信小游戏的构建参数 | AppID、竖屏方向（portrait）、分包等，保存在构建面板中 |
| 替换占位美术 / 字体（可选） | 目前全部使用平涂色块（共享一张白色贴图的 Sprite）和系统衬线字体。若要用自定义字体或纸张纹理，需要在编辑器中导入资源 |
| 设计分辨率 | 不需要设置：`GameRoot` 会在运行时按屏幕设置。桌面和平板横屏用 1280×720；竖屏（高大于宽、宽小于 900 CSS 像素）用竖屏布局；手机横屏（短边小于 540 CSS 像素）用横屏手机布局。手机上设计尺寸 = 屏幕 CSS 尺寸 ÷ 0.9 |

### 1.5 核心逻辑测试与离线模拟（不需要 Cocos）

```bash
npm install
```

```bash
npm test
```

```bash
npm run typecheck
```

```bash
npm run simulate -- 100 planned 1000 short
```

`simulate` 的参数依次为：局数、策略、起始种子、模式（`short` 或 `full`，不填则用剧本的默认模式，即短局）。策略可选 `passive`（消极）、`first`（总选第一项）、`random`（随机，包括推行政策）、`planned`（按预设方案施政）。只跑一局时会逐月打印数据。`npx tsx tools/why.ts` 会统计提前结束的局是被哪条危机规则触发的。


### 1.6 桌面版（Mac，之后上 Steam 用）

桌面版用 Electron 给网页版套一个原生窗口，代码在 `desktop/`：

```bash
cd desktop && npm install
```

```bash
node make-icon.cjs
```

```bash
node build.cjs darwin arm64
```

- 先按 1.2 构建网页版（`build/web-mobile`），`build.cjs` 会把它复制到 `desktop/game` 再打包，产物在 `desktop/out/共和国的黎明-darwin-arm64/共和国的黎明.app`。参数可换成 `darwin x64`（Intel Mac）或 `win32 x64`（Windows，尚未测试）。第一次打某个平台会从 Electron 官方 GitHub 发布页下载该平台的运行时（Mac 约 115MB，Windows 约 151MB），之后走缓存。
- `make-icon.cjs` 生成占位图标（几何图形，不含文字，没有字体授权问题），正式美术完成后替换 `desktop/icon/icon.icns` 即可。
- 外壳做的事：通过 `app://dawn/` 提供游戏文件；存档（localStorage）保存在 `~/Library/Application Support/共和国的黎明/`；记住窗口位置、大小与全屏状态；中文原生菜单（Cmd+Q 退出、Ctrl+Cmd+F 全屏、Cmd+M 最小化）；深色标题栏；关掉窗口即退出游戏。
- 设置环境变量 `DOTR_DEV=1` 启动时，菜单里有“重新载入”和“开发者工具”。
- 游戏内的桌面适配（网页版同样生效）：鼠标移到可点击的元素上显示手形光标；Esc 关闭最上层弹窗（新手须知除外），没有弹窗时打开菜单；窗口很大（外接显示器、全屏）时界面最多放大 1.5 倍，多出的空间留给内容；标题页在高窗口里上下居中。
- 上架前还要做：换成自己的 Bundle ID（`build.cjs` 中的 `appBundleId`）；Mac 版用 Apple 开发者账号签名与公证；打包思源宋体（Windows 默认宋体效果差）；Windows 版在真机上测试。

### 1.7 引擎模块裁剪（包体大小）

游戏只用到引擎的 2D 界面部分，没用到的模块已在 `settings/v2/packages/engine.json`（编辑器里是“项目 → 项目设置 → 功能裁剪”）中关闭。构建时只打包剩下的模块：

| 保留 | 原因 |
|---|---|
| 2D、UI、仿射变换 | 节点、Label、Sprite、ScrollView、Canvas、Widget |
| 遮罩（Mask）、图形（Graphics） | 滚动列表的裁剪；Mask 内部依赖 Graphics，不能单独关掉 Graphics |
| 缓动（Tween） | 屏幕提示条的淡出、延时调用（`UIManager`） |
| WebGL / WebGL2、渲染管线 | 渲染必需 |

已关闭：动画、富文本、2D 物理（含 Box2D）、2D 碰撞检测、性能统计面板、粒子、音频、视频、网页视图、瓦片地图、Spine（含 3.8）、龙骨。

| | 裁剪前 | 裁剪后 |
|---|---|---|
| 引擎 `cocos-js/` | 3.0 MB | 1.5 MB |
| 网页版 `build/web-mobile` 合计 | 3.9 MB | 2.4 MB |
| 网页版 gzip 传输合计 | 约 950 KB | 约 620 KB |
| Mac 版 `app.asar` | 3.9 MB | 2.3 MB |

加入第三个剧本（法国 1848）后：网页版合计约 2.7 MB（其中三个剧本的数据约 0.6 MB），逐个文件 gzip 后约 730 KB；Mac 版 `app.asar` 约 2.7 MB。一个剧本的数据大约 0.2—0.3 MB，主要是事件文字。

裁剪后在 Mac 版里走过一遍：标题页、读档、办公室（滚动与提示框）、批阅公文、结束本月与报纸、政策、经济页与图表、历史档案、菜单，控制台没有报错。

**以后要用到被关闭的功能时**（例如加音效需要“音频”，加 `RichText` 需要“富文本”，用 `Animation` 组件需要“动画”），先在功能裁剪里把对应模块勾回来再构建。否则代码能通过类型检查，运行时却可能拿到 `undefined` 而报错。新加一个引擎组件或类之前，先确认它所属的模块没有被关闭。

---

## 2. 玩法

**游戏的核心**：你是总理，要让一个刚战败、濒临破产的共和国活过 18 个月（短局，以 1920 年国会选举收尾）或 60 个月（完整五年）。每个月做三件事——批阅公文（每个方案都有代价）、推行政策（花政治资本，几个月后见效）、结束本月（报纸报道后果）。难点在三种相互牵制的压力：**钱**（印钞能填补赤字，但会引发通胀）、**人**（六个阶层诉求冲突，讨好一方就得罪另一方）、**秩序**（合法性与社会稳定是底线）。五条红线（合法性崩溃、议会倒阁、货币崩溃、内战、军人政变）任何一条持续越线数月，游戏就提前结束；撑到最后一个月则按留下的国家状况评定结局。短局的最后一份公文是国会选举：如果用紧急法令推迟选举，结局必然是威权政府。

**韩国剧本**的结构相同，压力换成了另一组：**钱**是四成财政收入靠美援，而美援逐年缩减，对美关系变坏时缩得更快；春天青黄不接，粮食最紧。**人**是学生要求清算旧政权，官僚、警察和企业家怕被清算，农民占人口近六成。**枪**是一条军中密谋链：第 2 个月的“中校联名信”怎么处理，决定密谋是否萌芽；之后的传闻、情报、少壮派串联每一步都可以压下去或放任。放任到最后（或政变风险过高），第 9 个月以后会出现“五月政变”，玩家可以请美军平乱、号召市民抵抗、命令忠诚部队（须先整肃过军队）或与政变军谈判，成败按概率决定。按史实那样处处取最省事的选项，多数局会以军人政权收场。

**法国剧本**多了一个对手：右侧“重要指标”里的**路易-拿破仑的声望**，即他若现在参选能拿到的选票比例。6 月补选之后他回到法国，声望每月按一组因素向目标值靠拢：拿破仑传奇是基准，农民越不满、工人越怨恨、名流越想找“秩序的保证”、街头越乱、政府越没威信，目标就越高；事件和政策还会加减（悬停可看到每一项）。第 10 个月（1848 年 12 月）的总统选举按宪法判定：他的声望低于约 42% 时政府候选人当选；42%—50% 时无人过半，由国民议会决定（议会支持须达 55% 才稳）；过半则他当选，游戏以“亲王总统”结束。**钱**是开局只有 4000 万法郎、每月赤字约 2000 万：加征“45 生丁”来钱最快，却正好落在手握选票的农民头上。**人**是开局就在实施的国家工场：解散它，六月的街垒很可能竖起来；不解散，名流和外省都在骂。按史实那样做（加税、解散工场、镇压六月起义），路易-拿破仑几乎必然当选。完整模式里，赢下 12 月选举之后还有 1849—1852 年：秩序党占多数的立法议会、罗马问题、限制普选的选举法、修宪之争，以及一条波拿巴派政变密谋链，最后是 1852 年 5 月的大选。

**新手引导**（`ui/Guide.ts`、`ui/dialogs/GuideDialog.ts`）：
- 第一次进入游戏时弹出“总理就职须知”，一屏讲清上面这段内容。每个剧本各弹一次（内容来自剧本的 `guide` 字段）；之后的操作提示所有剧本共用，只出现一次。
- 之后按情境逐条出现一次性提示：遮罩压暗全屏，只留出被讲解的部件（顶栏五个数字、第一份公文、“结束本月”按钮、政治资本、“国势”标签等），旁边是说明卡片。各页面第一次打开时也各有一条。
- 已看过的提示记在本机（键 `dotr.guide.v1`），与存档无关；卡片上可以“跳过引导”，“菜单 → 重看新手引导”可以重新开启。
- 新增提示：在 `Guide.ts` 的 `TIPS` 中加一项（`when` 决定何时出现，`anchor` 是要高亮的部件）；部件在构建时调用 `ui.guide.anchor('名字', 节点)` 登记自己。

**每个回合的流程**：阅读国情报告 → 批示公文（事件）→ 调整政策 → 消耗政治资本 → 结束本月 → 月末结算经济、财政、社会和派系 → 检查新事件与危机 → 出版《共和国日报》→ 进入下个月。

**界面（桌面 / 平板）**
- 顶栏：年月、回合，以及国库、失业、通胀、合法性、政治资本。
- 左侧导航：政府办公室、国家经济、政策制定、社会派系、新闻报纸、历史档案。
- 右侧栏：危机预警、重要指标、各派系支持度。
- 底栏：本月待办事项和“结束本月”按钮。
- 悬停（触屏上点按）任意指标会弹出说明，列出上月变动来源、本月已发生的变化，以及决定长期走向的各项因素。

**界面（手机竖屏，主要目标）**

- 字号：1 个设计单位约 0.9 个 CSS 像素。正文约 14.4px，最小字约 11.7px。
- 顶栏两行：日期、回合和菜单；下面一行平铺五个关键数字（短名，省略单位）。
- 底部：上面一条显示本月状态（“待批公文 N 份”或“公文已批完 · 改革 x/y”）和主按钮——有待批公文时是“批阅公文”，批完后变成红色的“结束本月”；下面是标签栏。
- 只有五个标签：办公、国势、政策、派系、档案。“经济”是“国势”下的二级页面，“报纸”是“档案”下的二级页面（办公室的报纸卡片也能进入），二级页面的页眉左侧有返回按钮。
- 办公室单栏：待批公文 → 本月已作决定 → 本月要点 → 最新报纸。“本月要点”只列变化最大的四项（变坏的在前）和一条内阁意见，点“完整报告”展开全部指标。
- 政策页分两级：先是列表，点一项进入详情，“‹ 政策列表”返回；“推行 / 撤销”按钮固定在底部。
- 派系页默认每个阶层一张简卡，六个阶层一屏放得下：名称、支持度（数值、态度、上月升降）、支持度条，以及当前拉低和拉高支持度最多的因素各一项（不含固定的基本政治倾向）；阶层激进（激进程度 ≥ 55）或敌视（支持度 < 30）时，加一行红色警示，说明它正在对国家造成的影响（罢工、政变风险等）。点按卡片展开完整内容（简介、四项属性、核心诉求、态度成因），再点标题或底部“收起”合上。桌面布局仍直接显示完整卡片。
- 公文的方案上下排列；报纸单栏排版，页眉下一行翻页。
- 页眉的说明文字放不下时整段省略，不会缩成看不清的小字；弹窗标题与右侧日期挤不下时也省略日期。
- 刘海、状态栏和底部横条：按系统安全区留出边距。

**界面（手机横屏）**

在手机浏览器里横着拿时，使用这套布局：
- 顶栏更矮：日期、回合，加上五个关键数字。数字用短名，省略单位。
- 左侧竖条导航：与竖屏相同的五个标签。“办公”角标显示待批公文数，“国势”角标显示危机数。
- “结束本月”在竖条底部，方便左手拇指点按。
- 右侧栏和底栏不再常驻：危机、重要指标和派系支持并入“国势”页（宽屏时分两栏）。底栏的待办信息由角标和按钮上的“待批 N / 剩 N 个月”代替。
- 公文：选项并排成列，一屏内能看到全部方案。点选后需要再确认一次，避免滑动时误触。
- 政策页：“推行 / 撤销”按钮固定在详情底部，不必滚到最后。
- 弹窗：大弹窗占满屏幕宽度，标题栏和按钮栏更矮。
- 报纸：报头更小，翻页按钮并入页眉。
- 提示框：每节最多显示 4 行（按影响大小排序）。
- 刘海和底部横条：按系统安全区留出边距。

**指标**分为几类，并不全是 0–100 的进度条：
- 金额（国库、债务、收支、赔款）
- 指数（工业生产、物价、货币供应）
- 百分比（失业率）
- 月率（通胀，同时给出年化值）
- 评分（稳定、合法性、行政能力、货币信用）
- 带正负号的数值（国际关系，−100 到 +100）
- 点数（政治资本）

**政治资本**：每月收入 = 基础值 + 合法性加成 + 议会多数加成 + 稳定加成，有上限。推行或撤销政策、选择部分事件选项都要花费政治资本。改革数量每月受行政能力限制；撤销政策后有冷却期；在议会中不占多数时，只能用代价更高的紧急法令推行。这些规则保证政治资本无法被无限刷取，已有测试覆盖。

**财政部推演**：“国家经济”和“政策制定”页面会在当前状态的副本上试算一个月，显示“推行与不推行”的预期差别。推演不会改变真实游戏。

**结局**：一共有 11 种可能的结局：稳定民主、经济繁荣但政治分裂、高福利社会、保守主义政府、威权政府、财政崩溃、政府倒台、长期动荡、风雨飘摇的共和国，以及只会由危机或事件提前触发的军人政权和协约国占领。结局按多项因素加权打分，部分结局还有准入条件，单个指标满分并不能取胜。严重危机（恶性通胀、政府倒台、内战、政变）会先发出预警（桌面在右侧栏和底栏，手机在“国势”页和导航角标），并显示倒计时，持续若干个月仍未扭转才会提前结束游戏。

**开发者调试面板**（左下角，或“菜单 → 开发者调试面板”）提供：修改指标与派系属性、跳过回合、按策略自动模拟多回合、强制触发事件、查看所有事件的触发条件求值和后续事件、查看政策杠杆与来源、查看派系变化原因，以及重置游戏。

---

## 3. 项目结构

```
DawnOfTheRepublic/
├─ assets/
│  ├─ scenes/Main.scene              唯一场景：Canvas + UI 相机 + GameRoot
│  ├─ resources/                     resources 资源包（运行时用 resources.load 加载）
│  │  └─ scenarios/
│  │     ├─ index.json               剧本列表
│  │     ├─ france1848/              剧本：法兰西第二共和国 1848–1852（设计稿见 docs/scenario-france1848.md）
│  │     ├─ korea1960/               剧本：韩国第二共和国 1960–1964（设计稿见 docs/scenario-korea1960.md）
│  │     └─ weimar1919/              剧本：魏玛共和国 1919–1923
│  │        ├─ scenario.json         元信息、初始状态、经济与政治参数、历史日程、危机规则
│  │        ├─ factions.json         6 个社会派系
│  │        ├─ policies.json         14 项政策
│  │        ├─ events.json           30 个事件
│  │        ├─ news.json             报纸模板、补白、顾问意见
│  │        ├─ endings.json          结局
│  │        └─ english.json          本剧本的英文，只有用英文打开这个剧本时才下载
│  └─ scripts/
│     ├─ core/                       游戏逻辑：纯 TypeScript，不依赖引擎
│     ├─ platform/                   Cocos 适配：本地存储、剧本加载
│     └─ ui/                         界面（全部由代码构建）
│        ├─ GameRoot.ts              场景入口组件、分辨率适配、选择桌面或手机布局
│        ├─ UIManager.ts             界面总调度、弹窗层、自动存档
│        ├─ Guide.ts                 新手引导：一次性提示与高亮遮罩
│        ├─ UIKit.ts / Theme.ts      基础部件（面板、文字、按钮、滚动区）与配色
│        ├─ Present.ts / ViewIds.ts  展示格式辅助、视图列表与布局尺寸（LAYOUT）
│        ├─ frame/                   顶栏、导航（手机横屏为左侧竖条，竖屏为底部标签栏）、右侧栏、底栏
│        ├─ views/                   标题、政府办公室、国势概览（手机）、经济、政策、派系、报纸、档案
│        ├─ dialogs/                 公文、报纸、结局、菜单、就职须知、调试面板、通用弹窗
│        └─ widgets/                 工具提示、折线图、报纸排版
├─ extensions/sharp-web/             构建扩展：网页版构建后提高像素密度上限、注入启动提示（见 1.2）
├─ desktop/                          桌面版外壳（Electron）：main.js、打包 build.cjs、图标 make-icon.cjs（见 1.6）
├─ tests/core.test.ts                核心逻辑测试（node:test）
├─ tests/korea.test.ts               韩国剧本与多剧本切换的测试
├─ tests/france.test.ts              法国剧本的测试（开局政策、慢变量、强制日程、短局总统选举）
├─ tools/                            离线模拟（simulate.ts）、剧本校验（validate.ts）、诊断（why.ts）、Node 端剧本加载、
│                                    patch-web-dpr.cjs（网页版像素密度上限）、patch-web-boot.cjs（启动提示）、
│                                    serve-web.cjs（试玩用静态服务器，gzip、记录中断的请求）
├─ docs/screenshots/                 手机横屏截图
├─ settings/ profiles/               Cocos 项目设置
└─ package.json                      Cocos 项目描述，以及测试用脚本
```

### 3.1 核心模块（`assets/scripts/core/`）

| 模块 | 职责 |
|---|---|
| `GameManager` | 游戏生命周期和对外接口。UI 只通过它读取状态、执行操作、推演；它会发出 `changed`、`turnEnded`、`gameOver` 通知 |
| `TurnManager` | 月末结算的固定顺序：政策 → 持续修正 → 延迟效果 → 派系行为 → 经济 → 派系态度 → 政治 → 危机 → 历史 → 报纸 → 新回合（选事件、预警、国情报告） |
| `CountryState` | 国家指标的初始化和派生指标（实际工资、赤字率、政变风险、行政效率等） |
| `EconomySystem` | 税收、支出、融资（国库 → 国债 → 印钞）、货币需求与通胀、产出、失业、粮食 |
| `PolicySystem` | 政策的实施条件、成本、生效延迟、经济杠杆、撤销、互斥和改革数量上限 |
| `FactionSystem` | 派系支持度的目标与构成、激进程度、组织能力，以及罢工、怠工、密谋等实际行为 |
| `PoliticsSystem` | 稳定、合法性、行政能力、议会、民主巩固度和政治资本收入 |
| `EventSystem` | 由国家状态驱动的事件筛选（因果链 → 历史日程 → 危机 → 常规），处理选项和后续事件 |
| `EffectSystem` | **所有状态修改的唯一入口**：夹取范围、拦截 NaN、按（目标、来源、标签）写入账簿 |
| `ConditionEvaluator` | 数据驱动的条件求值，以及生成可读的条件说明 |
| `CrisisSystem` | 危机计数、预警（显示剩余月数），以及提前结束游戏 |
| `NewsSystem` | 根据模板和实际数据生成报纸、国情报告和顾问意见（不使用外部 AI） |
| `HistorySystem` | 逐月快照，供图表、大事记和结局总结使用 |
| `EndingSystem` | 结局综合评分与判定 |
| `Modes` | 游戏模式（短局 / 完整）：回合数，以及按模式覆盖的结局门槛与后记。旧存档没有模式字段时按完整五年处理 |
| `SaveSystem` | 序列化和反序列化（包含随机数状态），按槽位存档 |
| `ScenarioLoader` | 组装剧本并做完整的引用校验 |
| `RandomService` | 可设种子的随机数（mulberry32），状态保存在存档里 |
| `DebugTools` | 调试与自动模拟 |

**设计要点**
- 全部可变状态集中在一个可直接 JSON 序列化的 `GameState` 中，各系统本身不保存状态。所以相同种子加相同决策可以完全复现，存档后读档也和原状态完全一致。
- 每一次数值变化都带有来源和标签，记入账簿。工具提示里的“上月变动来源”就来自账簿；“长期趋向”来自各系统登记的目标构成（`state.drivers`）。
- UI 不做任何经济或政治计算，只负责格式化和着色（`Present.ts`）。

---

## 4. 如何增加新的历史剧本

剧本完全由数据驱动，新增剧本不需要改代码。

1. **新建目录** `assets/resources/scenarios/<剧本id>/`，复制 `weimar1919/` 的 6 个 JSON 文件作为起点。英文写在同目录的 `english.json`（中文原文 → 英文），写法见 [english-style.md](english-style.md)。
2. **登记剧本**：在 `assets/resources/scenarios/index.json` 中添加 `{ "id", "name", "subtitle", "description" }`。有多个剧本时，标题界面会出现剧本选择按钮；读档时会自动加载存档所属的剧本。
3. **按下面的格式修改各文件。**
4. **校验与平衡**：运行 `npx tsx tools/validate.ts <剧本id>` 检查数据，`SCENARIO=<剧本id> npm run simulate -- 300 random` 做批量模拟，再为新剧本写测试（参照 `tests/korea.test.ts`）。`ScenarioLoader.validate` 会检查重复 id、未知变量、未知修改目标、事件选项数量（2–4 个，且至少有一个无成本、无条件的选项）、后续事件、政策和结局的引用、历史日程和危机规则等。剧本有错误时，游戏会在加载时直接显示错误列表。

### 4.1 `scenario.json`

- `id`、`name`、`subtitle`、`description`、`country`、`newspaperName`、`currencyName`
- `startYear`、`startMonth`、`maxTurns`：起始年月和回合数（每回合一个月）。`maxTurns` 也是旧存档和没有定义 `modes` 的剧本使用的回合数
- `modes`（可选）：`[{ id, name, label, maxTurns, subtitle, goal, finale, endTitle, endingOverrides }]`。`label` 是标题页按钮文字；`goal` 接在简介后面；`finale` 是新手须知里对最后一个月的说明；`endTitle` 是期满时结局弹窗的标题；`endingOverrides` 按结局 id 覆盖 `requires`、`factors`、`scoreScale`、`description`、`epilogue`（不写的字段沿用 `endings.json`）。游戏越短，指标越来不及爬升，因此短局需要放低门槛
- `defaultMode`（可选）：标题页默认选中的模式 id
- `initialState`：国家指标的初始值，键名见 `core/Indicators.ts`（treasury、debt、industrialOutput、unemployment、inflation、stability、legitimacy、adminCapacity、internationalRelations、politicalCapital、parliamentSupport、democraticNorms 等）
- `initialFlags`：剧本标记，例如 `{"blockade": 1}`
- `economy`：经济参数（税率、各项支出基数、利率、国债容量、货币需求弹性、自然失业率、奥肯系数等），含义见 `types.ts` 中的 `EconomyParams`
- `politics`：`pcBase`、`pcCap`、`decreePcSurcharge`、`baseReformsPerTurn`、`revokeCooldown`、`maxEventsPerTurn`
- `scheduledEvents`：历史日程 `[{ "event": "id", "turn": 6 }]`。到期时仍需满足触发条件，因此允许出现架空历史。本月公文已满（`maxEventsPerTurn`）时日程事件会被跳过；选举这类不能错过的节点加 `"force": true`，满了也照样送达
- `crisisRules`：`{ id, name, condition, warnCondition, turnsToTrigger, ending, warning, advice }`。`warning` 中可以使用 `{remaining}` 占位
- `policyCategories`：`[{ "id": "economy", "name": "经济" }, ...]`

以下字段都是可选的，用来让同一套引擎讲另一个国家的故事（不写时沿用魏玛剧本的写法，韩国剧本 `korea1960/scenario.json` 是完整的例子）：

- `terms`：界面与经济解释里的术语。`office`（如“总理府”）、`memoHeader`、`guideTitle`；收支项目 `rev.<项>`、`exp.<项>`；各项指标“为什么变化”的解释项 `pi.*`（通胀）、`util.*`（产能利用）、`food.*`、`u.*`（失业）；派系行为 `behavior.middle/military/bureaucracy`；经济页说明 `economy.unitNote`、`economy.indexNote`；引导提示 `guide.factions`、`guide.economy`。把某个解释项设为空字符串，它就不显示、也不计入（例如韩国没有赔款，`exp.reparations` 为 `""`）。完整的键名见 `core/EconomySystem.ts` 中的 `term(...)` 调用
- `indicatorOverrides`：按指标覆盖 `name`、`short`、`unit`、`description`、`visible`、`min`、`max`，例如把 `internationalRelations` 改名为“对美关系”。指标的单位里可以写 `{currency}`，会替换成 `currencyName`
- `guide`：“就职须知”里的 `mission`（可用 `{months}`、`{endYear}`、`{endMonth}`）、`pressures`（`[["钱", "说明"], ...]`）、`redLinesTitle`、`redLines`
- `newspaperPrice`：`{ "base": 30, "unit": "圜" }`，物价指数为 100 时报纸的售价
- `economy.moneyScale`：本剧本一单位货币相当于魏玛剧本的多少（韩国以百万美元计，约为 0.04）。经济模型里少数写死的金额常数会乘上它
- `economy.season`：12 个数，1—12 月的粮食季节修正（不写则用欧洲的收获季）
- `economy.aidFoodFactor`、`economy.aidOutputFactor`：每单位外国援助（`state.foreignAid`）带来的粮食和产能利用率
- `economy.aidTrend`、`economy.aidFloor`：外国援助每月的自然变化（韩国为 -0.12，即每月到账额每年约减少 150 万美元）与下限
- `terms.decree`、`terms.parliament`：紧急法令和议会的叫法（韩国为“紧急命令”“国会”），用在政策页和结局总结里
- `initialPolicies`：开局即在实施的政策 id 列表（法国的国家工场）。不收推行费用、不触发即时效果，从第 1 回合起生效，可以正常撤销
- `sidePanel`：右侧（手机为“国势”页）“重要指标”显示哪些指标，按顺序列出指标键名；不写用引擎默认的九项
- `dynamics`：剧本自定义的慢变量。每项为 `{ target, label, speed, when?, components }`：每月先满足 `when` 条件，再把 `components` 相加得到目标值（常数项写 `value`；变量项写 `var`、`weight`、`ref`、`min`、`max`，即 weight ×（变量 − ref），并截在上下限内），然后以 `speed` 的比例向目标靠拢。构成写进指标的悬停说明。法国剧本用它驱动 `state.challenger`（路易-拿破仑的声望），构成项里的 `lever.challenger` 让事件与政策可以用持续修正去推它
- 引擎有一个默认隐藏的通用指标 `challenger`（“挑战者声望”，越高越不利），用 `indicatorOverrides` 改名并设 `visible: true` 即可启用；报纸、公文与结局文字里可用 `{challenger}` 占位
- `economy.moneyStep`：界面显示的最小金额（百万），默认 0.5；国库规模很小的剧本要设得更小（墨西哥 0.05），否则小额开支会显示成 0。
- `economy.strikeBase`：与工人支持度无关的罢工底数，默认 0（墨西哥 16）。
- 慢变量的 `feeds`（`{ into, label, weight, ref, min?, max? }`）把慢变量反馈到别处：`into` 可以是 `stability`、`legitimacy`、`admin`（进入目标值的构成），或 `coupRisk`（直接加到政变风险上）。哥伦比亚的“乡间暴力” `violence` 压低稳定与合法性；墨西哥的“旧势力密谋” `conspiracy` 推高政变风险。两个指标默认隐藏，用法与 `challenger` 相同，占位为 `{violence}`、`{conspiracy}`

外国援助 `state.foreignAid` 每月计入财政收入；政策与事件可以修改它，也可以用 `lever.foreignAid` 临时增减。`lever.coupRisk` 直接叠加到政变风险上，适合表现军中密谋的进展。

### 4.2 `factions.json`

每个派系包含：`id`、`role`、`name`、`shortName`、`description`、`populationShare`（各派系合计为 100）、`initial`（support、influence、organization、radicalism）、`baseSupport`、`baseRadicalism`、`baseOrganization`、`baseInfluence`、`interests`（核心诉求文字）、`sensitivities`。

- `role` 决定派系的行为：`labor` 会罢工，`agrarian` 影响粮食交售，`capital` 影响投资，`middle` 会激进化并影响选票，`military` 影响政变风险，`bureaucracy` 影响执行效率与税收征管，`other` 没有特殊行为。
- `note`、`noteRadical`（可选）：派系卡片上的一句话，可用 `{parliament}`、`{coupRisk}`、`{strike}`、`{food}`、`{output}`、`{efficiency}` 显示实时数值；激进程度 ≥ 55 时用 `noteRadical`。
- `sensitivities` 描述派系支持度对国家状态的反应：`{ "var": "state.unemployment", "weight": -2, "ref": 6, "min": -25, "max": 6, "label": "失业" }`，表示贡献 = 权重 ×（变量 − 参考值），并夹在 [min, max] 之间。

### 4.3 `policies.json`

每项政策包含：`id`、`name`、`category`、`description`、`conditions`（实施条件）、`pcCost`、`upfrontCost`、`delay`（生效所需月数）、`revocable`、`minDuration`、`revokePcCost`、`requiresParliament`、`exclusive`（互斥政策）、`levers`、`immediate`、`ongoing`、`conditional`、`delayed`、`onRevoke`、`factionReactions`、`sideEffects`、`summary`（即时、持续、长期三类文字说明）、`news`。

各字段的作用：
- **即时效果**：`immediate`（效果数组）
- **每回合持续效果**：`levers`（经济杠杆，生效后每月参与结算，非成本类杠杆会乘以行政执行效率）和 `ongoing`（每月直接执行的效果）
- **延迟效果**：`delayed: [{ "delay": 12, "effects": [...], "label": "...", "requiresActive": true }]`。`requiresActive` 为 true 时，政策中途被撤销，该效果就会取消
- **条件触发效果**：`conditional: [{ "condition": {...}, "effects": [...], "label": "..." }]`，政策生效期间每月检查一次

可用的经济杠杆：

| 类别 | 杠杆 |
|---|---|
| 支出（不受执行效率影响） | `spending.admin`、`spending.military`、`spending.pensions`、`spending.social`、`spending.reliefPerPoint`（按失业率计）、`spending.foodSubsidy`、`spending.publicWorks`、`spending.subsidies`、`spending.landReform`、`spending.diplomacy`、`spending.other` |
| 税率 | `incomeTaxRate`、`corporateTaxRate`、`consumptionTaxRate` |
| 货币 | `moneyCredit`（央行信贷）、`credibility`、`priceControl`、`inflation` |
| 经济 | `demand`、`investment`、`potentialGrowth`、`jobs`、`export`、`enterpriseIncome`、`food`、`wageGrowth`、`wageIndexation` |
| 政治 | `stability`、`legitimacy`、`admin`、`norms`、`intl` |
| 派系 | `strikes`、`strikeDampening`、`radicalism.<派系id>`、`organization.<派系id>`、`influence.<派系id>` |

### 4.4 `events.json`

每个事件包含：`id`、`title`、`category`、`description`（可用 `{realWage}`、`{inflation}`、`{treasury}` 等占位，完整列表见 `NewsSystem.templateVars`）、`trigger`、`earliestTurn`、`latestTurn`、`weight`、`weightModifiers`（`[{ condition, mul | add }]`，让国家状态影响权重）、`cooldown`、`repeatable`、`priority`（`normal` 或 `crisis`）、`chainOnly`（只能由其他事件或日程触发）、`historical`（史料注释）、`options`。

每个选项包含：`id`、`text`、`description`、`conditions`、`pcCost`、`fiscalCost`、`effects`、`followUps`（`[{ "event": "id", "delay": 2, "chance": 0.5 }]`，构成因果链）、`news`、`hint`。

### 4.5 条件表达式

```json
{ "all": [ { "var": "state.inflation", "gt": 5 }, { "not": { "var": "policy.austerity" , "eq": 1 } } ] }
```

条件可以写 `label`，方案不可用时显示“条件未满足：……”。`flag.*` 与 `event.<id>.choice` 的取值对玩家没有意义，写了 `label` 就只显示说明；`all` / `any` 组写了 `label`，也只显示组的说明，不再逐条列出。

- 比较运算：`gt`、`gte`、`lt`、`lte`、`eq`、`ne`、`in`；逻辑组合：`all`、`any`、`not`
- 可用变量：
  - 国家与派生指标：`state.<指标>`、`derived.<派生指标>`（realWage、deficit、deficitRatio、annualInflation、runwayMonths、popularSupport、powerSupport、powerRadicalism、coupRisk、debtToRevenue、outputGap、efficiency、maxReforms、printed、bonds）
  - 派系：`faction.<id>.<support|influence|organization|radicalism>`
  - 标记：`flag.<名称>`
  - 政策：`policy.<id>`（已生效）、`policy.<id>.active`（已推行）、`policy.<id>.turns`
  - 事件：`event.<id>.count`、`event.<id>.since`、`event.<id>.choice`
  - 其他：`lever.<杠杆>`、`delta.<指标>`（上月变化）、`turn`、`month`、`year`

### 4.6 效果

| 类型 | 写法 |
|---|---|
| 修改数值 | `{ "target": "state.stability", "add": -5 }`，也可以用 `mul` 或 `set`；目标可以是 `state.*`、`faction.<id>.<属性>`、`flag.*` |
| 持续修正 | `{ "type": "modifier", "target": "lever.strikes", "add": 10, "duration": 3, "label": "..." }`（目标为 `state.*` 时每月直接累加） |
| 派系看法 | `{ "type": "opinion", "faction": "workers", "value": -8, "duration": 12 }` |
| 安排事件 | `{ "type": "schedule", "event": "id", "delay": 2, "chance": 0.5 }` |
| 延迟效果 | `{ "type": "delayed", "delay": 3, "effects": [...] }` |
| 概率 / 条件分支 | `{ "type": "chance", "chance": 0.4, "effects": [...], "otherwise": [...] }`、`{ "type": "if", "condition": {...}, "effects": [...], "otherwise": [...] }` |
| 其他 | `{ "type": "revokePolicy", "policy": "id" }`、`{ "type": "gameOver", "ending": "id" }`、`{ "type": "news", "headline": "...", "body": "...", "priority": 80 }`、`{ "type": "election", "bias": 0 }` |

### 4.7 `news.json` 与 `endings.json`

- `news.json`
  - `rules`：`{ id, condition, priority, section, headline: [...], body: [...] }`，多个写法时随机选一条
  - `fillers`：版面不足时的补白
  - `policyEnacted`、`policyRevoked`：政策实施与撤销的报道模板
  - `advisors`：国情报告中的顾问意见 `{ id, condition, speaker, text, priority }`
- `endings.json`
  - 每个结局：`{ id, name, tone: good|mixed|bad, description, requires, factors: [{ var, weight, min, max, label }], epilogue, scoreScale, earlyOnly }`
  - 打分方式：每个因素先按 min→max 归一化到 0–1（min 可以大于 max，表示数值越低越好），再加权平均，最后乘以 `scoreScale`
  - 判定方式：取满足 `requires`、分数最高的结局；若都不满足，取最后一个（兜底结局）
  - `earlyOnly` 的结局只能由危机或事件触发

---

## 5. 测试

`npm test` 共 30 项：`tests/core.test.ts` 19 项（魏玛剧本），`tests/korea.test.ts` 5 项，`tests/france.test.ts` 6 项。

`tests/core.test.ts` 覆盖以下内容（除短局的三项外都按完整五年运行）：

- 剧本数据完整：6 个派系、至少 12 项政策、至少 20 个事件，每个事件有 2–4 个选项
- 三种策略、多个种子连续运行 60 回合，不出现 NaN 或无穷大（数值保护的拦截次数为 0）
- 财政收入、支出、融资与国库变化严格对应（账簿核对）
- 持续性政策每回合参与计算，撤销后停止；生效时间正确
- 延迟效果在正确的回合触发；要求政策存续的延迟效果在撤销后取消
- 后续事件（因果链）在安排的回合出现
- 事件只在满足条件、时间、冷却、重复限制时出现
- 相同种子加相同决策完全复现；不同种子结果不同
- 存档后读档状态完全一致，继续游戏的结果也一致
- 政治资本不越界，实施—撤销循环无法刷资本，每月改革数量受限，公文未批完时不能结束本月
- 因果链：扩大货币发行 → 通胀上升 → 实际工资下降 → 触发工会要求加薪
- 公共工程：失业下降、支出增加
- 危机预警先于提前结束出现
- 结局综合多项指标判定，有总结和各结局评分
- 每回合生成报纸，且没有未替换的模板占位符
- 推演不改变真实状态，且在没有其他操作时与实际结算一致
- 短局：18 个月后结束，最后一个月有国会选举，结局门槛按模式覆盖而不改动剧本原数据，存档后读档仍是短局
- 短局里用紧急法令推迟选举，结局为威权政府
- 旧存档没有模式字段时按完整五年处理

`tests/korea.test.ts` 覆盖：

- 韩国剧本数据完整：6 个派系、至少 15 项政策、至少 28 个事件、10 个结局，每个事件都有无成本的选项，历史日程里的事件都存在
- 在魏玛与韩国之间切换时，术语、货币名称、指标名称随之切换，不互相残留
- 三种策略、多个种子跑完整局不出现 NaN，美援计入财政收入，账簿核对一致
- 短局最多 18 个月；撑到最后时，第 18 个月有预算与信任表决
- 存档按剧本分开（`auto_<剧本id>`、`manual_<剧本id>`）；旧版不分剧本的存档会搬到所属剧本，且不覆盖已有存档

`tests/france.test.ts` 覆盖：

- 法国剧本数据完整：6 个派系、至少 20 项政策、至少 50 个事件、12 个结局，每个事件都有无成本的选项，没有残留的占位文字
- 国家工场开局即在实施，不收推行费用，可以撤销（撤销后记下“工场已解散”）
- 路易-拿破仑的声望在他回国前不变；回国后按构成项向目标值靠拢，并写入悬停说明
- 短局最多 10 个月；撑到第 10 个月时总统选举必然送达（日程的 `force`）
- 多种策略跑完整局不出现 NaN，货币单位为法郎
- 在法国与韩国之间切换时，挑战者指标、指标名称和重要指标栏不串到别的剧本；旧存档缺少新指标时自动补齐

### 当前的平衡情况

**短局**（`npm run simulate -- 300 <策略> 1000 short`，比例为 300 局中的占比）

| 策略 | 平均回合 | 主要结局 |
|---|---|---|
| passive（消极应对） | 17.0 | 政府倒台 42%、长期动荡 32%、风雨飘摇的共和国 25% |
| first（总选第一项） | 18.0 | 风雨飘摇的共和国 100% |
| planned（有计划地施政） | 17.8 | 高福利社会 85%、军人政权 9%、稳定民主 6% |
| random（随机操作） | 15.6 | 风雨飘摇 35%、威权政府 24%、协约国占领 17%、军人政权 8% |

另外按三种固定方案各跑了 300 局：偏劳工（失业救济、劳动保护、公共工程等）多数是高福利社会（82%）；中间路线（外交谈判、所得税、失业救济、扶持工业、公共工程、财政紧缩）多数是稳定民主（78%）；偏工商（降低企业税、扶持工业、紧缩、紧急法令）多数是经济繁荣但政治分裂（87%）。也就是说，短局里不同的施政方向会走到不同的结局。

**完整五年**（`npm run simulate -- 100 <策略> 1000 full`）

| 策略 | 平均回合 | 主要结局 |
|---|---|---|
| passive（消极应对） | 37.0 | 长期动荡 51、政府倒台 23、经济繁荣但分裂 22 |
| first（总选第一项） | 56.4 | 风雨飘摇的共和国 62、经济繁荣但分裂 21、军人政权 14 |
| planned（有计划地施政） | 49.6 | 稳定民主 63、军人政权 28、高福利社会 9 |
| random（随机操作） | 41.4 | 军人政权 33、威权政府 28、协约国占领 13、政府倒台 12 |

可以看到，没有哪一种意识形态路线被写死为最优：积极而一致地施政，多数会走向稳定民主；但若忽视军官集团，同样的路线也可能以军人政权收场。

**韩国剧本**（`SCENARIO=korea1960 npm run simulate -- <局数> <策略> 1000 <模式>`，短局 300 局，完整 100 局）

| 策略 | 短局（18 个月） | 完整（48 个月） |
|---|---|---|
| passive（处处取最省事的选项，接近史实） | 军人政权 63%、风雨飘摇的共和国 22%、增长中的分裂 15% | 军人政权 66、风雨飘摇 34 |
| first（总选第一项，不推行政策） | 风雨飘摇的共和国 73%、巩固的第二共和国 27% | 风雨飘摇的共和国 100 |
| planned（默认方案：整肃军队、国土建设、高利债整理、税务整顿、五年计划、警察中立化、出口奖励） | 风雨飘摇的共和国 92%、农村的共和国 8% | 农村的共和国 99 |
| random（随机操作） | 风雨飘摇 33%、文人威权 32%、军人政权 13%、农村的共和国 8%、增长中的分裂 6%、经济崩溃 5% | 军人政权 38、文人威权 29、经济崩溃 20、增长中的分裂 8 |

默认方案里有好几项要在国会不过半时以紧急命令推行，民主巩固度因此下降，短局多停在“风雨飘摇”。换成不动用紧急命令、偏建设与吏治的方案（国土建设、税务整顿、警察中立化、公务员考试、五年计划）时，短局 86% 走到“巩固的第二共和国”；再加上整肃军队，政治资本更紧，短局约一半、完整局 88% 是巩固的第二共和国（数据来自 300 局短局、100 局完整局的批量模拟）。完整局的结局门槛比短局高（`modes.full.endingOverrides`），例如巩固的第二共和国要求民主巩固度 ≥ 66、工业生产 ≥ 125。


**法国剧本**（`SCENARIO=france1848 npm run simulate -- <局数> <策略> 1000 <模式>`，短局各 300 局）

| 策略 | 短局（10 个月） |
|---|---|
| passive / first（按史实：45 生丁、解散工场、镇压六月起义） | 亲王总统 100% |
| planned（默认方案：国家贴现所、减盐税、劳工委员会、土地信贷、铁路、军队共和化、废酒税） | 风雨飘摇的共和国 71%、农民的共和国 15%、名流的共和国 12% |
| random（随机操作） | 戒严下的共和国 47%（随机选中了“推迟选举”）、风雨飘摇 29%、亲王总统 14%、政府倒台 5%、王政复辟之路 4% |

另外用固定的事件选择试了几条路线（各 100 局）：只在事件上选得好（卖王室地产代替加税、工场改计件、承认补选、六月谈判、争取教会）而不推行政策，约一半仍输给亲王；再加两三项照顾农民的政策（土地信贷、减盐税等），政府候选人每局都能当选，结局随路线分为民主与社会的共和国、农民的共和国或巩固的共和国。完整模式里按史实走法在 1848 年 12 月就已结束；积极施政的玩家多为名流的共和国或农民的共和国；只靠事件选择的玩家约一半在 1848 年输给亲王、少数后来遭遇政变；随机操作多以戒严或政变收场。调参细节见 `docs/scenario-france1848.md` 第 13 节。

**哥伦比亚剧本**（`SCENARIO=colombia1948 npm run simulate -- <局数> <策略> 1000 <模式>`，各 200 局）

| 策略 | 短局（20 个月） | 完整（29 个月） |
|---|---|---|
| passive（只选免费项，接近史实） | 无人竞争的总统 100% | 无人竞争的总统 100% |
| first / planned（事件多选缓和两党关系的一项；planned 另推行和平委员会、对等任命、警察改革等） | 两党轮替的共和国 100% | 两党轮替的共和国 100% |
| random（随机操作） | 戒严下的共和国 41%、无人竞争的总统 36%、两党轮替 11%、总统下台 10%、两党和解 4% | 无人竞争的总统 55%、戒严下的共和国 19%、总统下台 10%、两党轮替 9%、两党和解 7% |

乡间暴力是这个剧本的轴：它由党派化的警察、两党的激进程度、行政能力与社会稳定决定，又反过来压低稳定度与合法性；到总统选举时，暴力越过门槛（无选举保障 45、一级 55、两级 65）或自由党人的支持跌破 25，自由党就会撤回候选人。调参细节见 `docs/scenario-colombia1948.md` 第 13 节。

**墨西哥剧本**（`SCENARIO=mexico1911 npm run simulate -- <局数> <策略> 1000 <模式>`，各 200 局）

| 策略 | 短局（16 个月） | 完整（61 个月） |
|---|---|---|
| passive（只选免费项） | 悲惨的十日 100% | 悲惨的十日 100% |
| first / planned（守城一律交给韦尔塔将军，接近史实） | 悲惨的十日 76% / 97%，其余守住首都 | 悲惨的十日 76% / 97%，其余第一次和平交接或土地与自由 |
| random（随机操作） | 火车上的政府 44%、立宪的共和国 18%、悲惨的十日 15%、枪口下的共和国 14%、其余 9% | 铁腕总统 27%、悲惨的十日 15%、土地与自由 14%、总统辞职 14%、改革的共和国 11%、第一次和平交接 7%、其余 14% |

旧势力密谋是这个剧本的轴：1913 年 2 月（第 16 回合）首都兵变时，密谋低于 35 韦尔塔将军才守得住，低于 40 工人与老兵守得住，低于 50 安赫莱斯将军守得住，每级可靠驻军各放宽 8。按史实走的局密谋约 43，交给韦尔塔必败，召回安赫莱斯多半能活。各路线的结果与调参细节见 `docs/scenario-mexico1911.md` 第 13 节。

---

## 6. 已知限制与后续方向

- 美术是占位实现：全部使用平涂色块、细线和系统衬线字体（不同平台可用的中文字体不同，小游戏端会回退到系统默认字体）。替换为纸张纹理、印章和插图时，只需修改 `ui/` 层。
- 目前有五个剧本（魏玛 1919、韩国 1960、法国 1848、哥伦比亚 1948、墨西哥 1911）。新增剧本的流程见第 4 节；剧本可以只用数据文件和第 4.1 节的可选字段换掉术语、货币和指标名称，不需要改代码。
- 推演只预测下一个月，且不包含待批公文的影响。
- 竖屏布局已在浏览器中按 390×844（iPhone 14）和 360×640、360×680（常见安卓）检查过，横屏按 844×390 和 667×375 检查过，新手引导在竖屏和桌面走过一遍。安卓真机浏览器上看过一次，并据此修正了印章标签、顶栏和底部按钮区的重叠。尚未在微信开发者工具中测试；刘海安全区和 3 倍屏的清晰度修正也还没有在真机上验证。
- 新增界面时，用 `LAYOUT.compact` 区分手机布局（竖屏另有 `LAYOUT.portrait`），用 `Theme.fs` 取字号（手机布局会自动换成紧凑字号表）。不要写死桌面尺寸；宽度小于约 560 时请改为单栏。
- 不同平台的中文字体字形高度不同（安卓常见思源宋体，字形比 macOS 的宋体更靠上、更高）。排版时不要用“文字节点的高度”或写死的偏移把文字放进框里：小标签用 `stamp()`（固定框高、文字居中），按钮栏里的说明用 `textCentered()`，弹窗底部按钮用 `footerY()` 垂直居中，同一行放不下时改用短文案而不是让一两个字折到下一行。
- 在 Mac 上模拟安卓字体：浏览器控制台执行 `localStorage.setItem('dotr.font', '"Hiragino Mincho ProN"')` 后刷新（这款字体的字形高度接近思源宋体），用完执行 `localStorage.removeItem('dotr.font')`。
- 色块和线条没有使用引擎的 `Graphics` 组件，因为每个 `Graphics` 组件都会预分配约 2.3MB 顶点缓冲。实测改用 Sprite 后，GPU 缓冲占用从约 130MB 降到 0.1MB 以下。新增界面时请用 `UIKit` 中的 `paintOf()` / `drawRect()` / `drawLine()`，不要直接添加 `Graphics` 组件。
