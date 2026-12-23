# English text: style guide and glossary

The English version is a display layer. The simulation, saves and the six scenario files stay in Chinese; two kinds of table map each Chinese string to English, and `assets/scripts/core/Locale.ts` looks strings up when they are drawn:

- **Shared:** `assets/scripts/core/English.ts`, for the interface and for text that several scenarios use.
- **Per scenario:** `assets/resources/scenarios/<id>/english.json`, for everything only that scenario shows. The game downloads it only when that scenario is opened in English.

A new scenario needs its own `english.json`; put an entry in `English.ts` only if the code or a second scenario uses the same Chinese.

Translate by hand from the Chinese. Do not run text through machine translation.

## How lookup works

1. **Whole string.** Most strings (event descriptions, options, news, history notes) are looked up whole.
2. **Templates.** Entries may contain placeholders such as `{date}`, `{unemployment}`, `{policy}`, `{remaining}`. When the game fills them in, the filled text is still matched to the whole entry, and the values are inserted into the English in whatever position the translation puts them. So write natural English word order, and keep every placeholder exactly once per occurrence in the Chinese (same spelling, same count).
3. **Per scenario.** An entry in the scenario’s `english.json` takes precedence over the shared table, so the same Chinese can have different English in different scenarios (国会: “National Assembly” in Korea, “Congress” in Mexico).
4. **Fallback.** Anything else is taken apart and each part looked up again, in this order:
   - leading marks the code adds (“□ ”, “! ”, “• ”) and trailing arrows (“ ▾”) are kept and the text between them is translated;
   - text inside “ ”, 「 」, 《 》 or （ ） is translated and rewrapped;
   - lines;
   - parts joined by “ · ” or a full-width space (they come out joined by “ · ”), unless the text before the first full-width space is itself an entry such as `"诉求　": "Demands: "`;
   - “label：text” pairs;
   - sentences;
   - finally, short entries pieced together. That last step reads badly, so any composite string players see often should get a whole-string or template entry.

What placeholders become on screen: `{date}` → “Mar 1848”; percentages → “12.3%”; money → “40M francs”, “1.5B gold marks”, “$2.1M”; `{policy}` → the policy’s English name; `{remaining}` → a number of months.

- A year and month written as two placeholders, `{a}年{b}月`, are filled with the year and the month’s abbreviation: write them as “{b} {a}” (→ “Mar 1848”).
- After a template is filled, “1 months”, “1 more turns”, “1 briefs” and the like are turned into the singular automatically.
- Interface text that code assembles from parts can be given a whole-sentence entry with named placeholders, e.g. `"危机：{a}（{b} 个月内）": "Crisis: {a} (within {b} months)"`. Placeholders need at least two Chinese characters of fixed text around them and cannot sit side by side.
- A template is used only if every value it captures translates with no Chinese left; otherwise the lookup moves on. So a short template such as `"{a}支持度": "{a} support"` cannot swallow a longer sentence that merely ends the same way.

## Style

- **American spelling** (labor, center, defense, -ize). Curly quotes “ ” and apostrophes ’.
- **Plain, sober, period-aware English.** Government memos, newspapers and archive notes of the time, written for a modern reader. No modern jargon (stakeholders, optics, narrative), no clichés, no slang, no exclamation marks unless the Chinese shouts.
- **Say exactly what the Chinese says.** Do not add facts, drop facts, soften or sharpen. Keep numbers, dates and names. Chinese often omits the subject; supply the natural one.
- **Tense and voice by field:**
  - Event description: present tense, as a situation report (“Thousands of unemployed workers rally in the Lustgarten.”).
  - Historical note: past tense, factual (“The rising was crushed by 12 January 1919.”).
  - Option text: a short imperative decision (“Send in the Freikorps”, “Negotiate with the Independents”). Aim for 45 characters or fewer.
  - Option hint: a short consequence note, sentences or semicolon-separated clauses, under about 120 characters where the Chinese allows.
  - Effect labels and modifier labels: short noun phrases (“Memory of the bloody repression”).
  - Event, ending and newspaper titles and headlines: Title Case, concise. Policy names, buttons, menu items: sentence case.
- **Numbers in prose:** “1919年1月” → “January 1919”; “1.5亿金马克” → “150 million gold marks”; “4000万法郎” → “40 million francs”; “十万” → “100,000”; “六成” → “60 percent” or “three in five”.
- **American usage, not only spelling:** dockworkers (not dockers), election day, electoral district, passersby, in line, effective immediately, half-staff, “secured by” customs revenue, one fewer. Cavalry and audiences take a singular verb.
- **News text** reports finished events in the past or perfect (“The President has declared neutrality …”, “The voting lasted into the early hours”). Only headlines use the present tense.
- **“The States”** on its own means the United States to an American reader: write “the state governments”, “other states” or “state after state”.
- **Policies named inside advice or hints** read as ordinary phrases with a verb (“Settling the revolutionary veterans works within the month”), not as bare titles (“Settlement of revolutionary veterans hands out money”).
- **Conditions** say what must hold and what happens otherwise: “If you entrust the city to General Huerta, the plot must be below 35 for the city to hold”, not “To entrust the city …, the plot must be below 35”.
- **Set phrases** (养虎, 一笔勾销, 形同虚设, 口子一开) are translated by meaning, not image by image.
- **Targets.** 目标 for an indicator that drifts toward a value: “settles at a lower level”, “settles 4 points lower”. “The rural violence target” sounds like a government goal.
- **Buttons and condition labels stand alone.** No “it” or “them” without a referent on a button. A condition label follows “Conditions not met:”, so write a lower-case clause that says what must hold (“the 45-centime surtax has been levied”), not a fragment that reads as the reason.
- **One name each.** Newspaper sections 国内 / 国际 are National / International in every scenario. 宪法 is “the constitution” (lower case) in running text; capitalize it only in titles and full names (“the Constitution of 1886”).
- **Dates** are written day first, except in the South Korea scenario, where April 19, May 16 and June 3 are names of events: write all its dates month first (“May 16, 1961”).
- **Railways** in Germany, France and Korea, **railroads** in Colombia and Mexico.
- **Length.** Labels and buttons have fixed widths and shrink to fit; keep them short. Long prose wraps freely.
- **Leading or trailing spaces and punctuation** in a source string are there because code joins it to other text: keep the English equivalent (a trailing “（” becomes “ (”, a leading “，” becomes “, ”).

## Shared terms (all scenarios)

| Chinese | English |
|---|---|
| 公文 / 待批公文 | brief / pending briefs |
| 批阅 | Review |
| 结束本月 | End month |
| 政治资本 | political capital |
| 推行 / 撤销 | enact / repeal |
| 紧急法令 / 政府法令 / 紧急命令 | emergency decree / government decree / emergency order |
| 实施中 | In force |
| 号外 | Extra |
| 国势 (tab) | Nation |
| 办公室 (tab) | Office |
| 派系 (tab) | Groups |
| 史料 / 历史 | Historical note / History |
| 短局 / 完整 | Short / Full |
| 新的执政 | New game |
| 自动存档 / 手动存档 | autosave / manual save |
| 回合 | turn (on screen “Turn 3”) |
| 支持度 | support |
| 合法性 | legitimacy |
| 社会稳定度 | social stability |
| 政变风险 | coup risk |
| 议会支持率 | parliamentary support |
| 国库 | treasury (lower case) |
| 赤字 | deficit |
| 银行垫款 | central-bank advances (France: Bank of France advances) |
| 印钞 | printing money |
| 通胀 / 通货膨胀 | inflation |
| 失业率 | unemployment |
| 实际工资 | real wages |
| 结局 | ending |

## Germany 1919 (`weimar1919`)

Currency 金马克 gold marks, 纸马克 paper marks. Newspaper 共和国日报 *The Republic Daily*. Player: the Chancellor (总理) of the Reich government.

Groups: 产业工人 Industrial workers · 农民 Farmers · 工商资本家 Business owners · 城市中产阶级 Urban middle class · 军官集团 Officer corps · 公务员与传统官僚 Civil servants and traditional elites.

Names: 国会 Reichstag · 国民议会 National Assembly · 总统 Reich President · 总理 Chancellor · 国防军 Reichswehr · 自由军团 Freikorps · 帝国银行 Reichsbank · 协约国 the Allies · 凡尔赛和约 Treaty of Versailles · 赔款委员会 Reparation Commission · 鲁尔 the Ruhr · 上西里西亚 Upper Silesia · 莱茵兰 Rhineland · 斯巴达克同盟 Spartacist League · 工人士兵委员会 workers’ and soldiers’ councils · 社会民主党 / 社民党 Social Democrats (SPD) · 独立社会民主党 / 独立社民党 Independent Social Democrats (USPD) · 共产党 Communists (KPD) · 中央党 Center Party · 民主党 Democrats (DDP) · 人民党 People’s Party (DVP) · 民族人民党 Nationalists (DNVP) · 艾伯特 Ebert · 谢德曼 Scheidemann · 诺斯克 Noske · 埃茨贝格尔 Erzberger · 拉特瑙 Rathenau · 施特雷泽曼 Stresemann · 卡普 Kapp · 吕特维茨 Lüttwitz · 兴登堡 Hindenburg · 鲁登道夫 Ludendorff · 李卜克内西 Karl Liebknecht · 罗莎·卢森堡 Rosa Luxemburg · 卢斯特花园 Lustgarten · 镜厅 Hall of Mirrors.

## South Korea 1960 (`korea1960`)

Currency 圜 hwan; amounts mostly in 美元 US dollars. Newspaper 汉城日报 *The Seoul Daily*. Player: the Prime Minister (总理) of the Second Republic. Romanize Korean names in McCune–Reischauer style as used in the period English press, family name first.

Groups: 农民 Farmers · 城市劳工 Urban workers · 学生与市民 Students and citizens · 企业家 Business · 军队 Military · 官僚与警察 Bureaucrats and police.

Names: 国会 National Assembly · 民议院 House of Representatives · 参议院 House of Councillors · 总理府 Prime Minister’s Office · 总统 President · 四月革命 April Revolution · 3·15 舞弊选举 rigged March 15 election · 民主党 Democratic Party · 新派 / 旧派 New Faction / Old Faction · 新民党 New Democratic Party · 自由党 Liberal Party · 汉城 Seoul · 美援 US aid · 对等资金 counterpart funds · 美国剩余农产品 US surplus farm goods (PL 480) · 春荒 spring hunger · 高利债 usurious debt · 不正蓄财 illicit wealth · 教员工会 teachers’ union · 张勉 Chang Myon · 尹潽善 Yun Po-sun · 李承晚 Syngman Rhee · 朴正熙 Park Chung-hee · 金钟泌 Kim Jong-pil · 张都暎 Chang Do-yong · 许政 Huh Chung · 陆军参谋总长 Army Chief of Staff · 少壮派军官 young officers · 整军运动 the purification-of-the-army movement · 板门店 Panmunjom · 韩日会谈 Korea–Japan talks.

Indicator names: 圜的信用 Confidence in the hwan (short: Hwan) · 美国援助 US aid · 对美关系 Relations with the US (short: US ties) · 国会支持率 Assembly support · 战后复兴进度 Postwar reconstruction.

## France 1848 (`france1848`)

Currency 法郎 francs, 生丁 centimes. Newspaper 总汇通报 *Le Moniteur universel*. Player: the head of the Provisional Government (政府首脑), later of the government of the Republic.

戒严 is the French *état de siège*: write “state of siege” (“Paris is under a state of siege”, “Declare a state of siege”), never “martial law”. In Korea 戒严 (비상계엄) stays “martial law”.

Groups: 农民 Farmers · 巴黎与城市工人 Paris and urban workers · 小资产者与国民自卫军 Small proprietors and the National Guard · 银行家与名流 Bankers and notables · 军队 Army · 官员与教士 Officials and clergy.

Names: 临时政府 Provisional Government · 执行委员会 Executive Commission · 国民议会 / 制宪议会 National Assembly / Constituent Assembly · 立法议会 Legislative Assembly · 国家工场 National Workshops · 卢森堡委员会 Luxembourg Commission · 45 生丁（附加税） the 45-centime surtax · 法兰西银行 Bank of France · 银行券 banknotes · 国民自卫军 National Guard · 机动国民卫队 Mobile Guard · 六月起义 / 六月事件 June Days · 街垒 barricades · 俱乐部 clubs · 秩序党 Party of Order · 山岳派 the Mountain · 民主社会党 Democratic Socialists · 正统派 Legitimists · 奥尔良派 Orléanists · 波拿巴派 Bonapartists · 路易-拿破仑 Louis-Napoléon (Bonaparte) · 亲王 the Prince · 亲王总统 the Prince-President · 拉马丁 Lamartine · 赖德律-洛兰 Ledru-Rollin · 路易·勃朗 Louis Blanc · 阿尔贝 Albert · 卡芬雅克 Cavaignac · 梯也尔 Thiers · 尚加尼耶 Changarnier · 法卢 Falloux · 奥迪隆·巴罗 Odilon Barrot · 格雷维 Grévy · 庇护九世 Pius IX · 罗马共和国 Roman Republic · 爱丽舍宫 the Élysée · 市政厅 Hôtel de Ville · 拿破仑传奇 the Napoleonic legend.

Indicator names: 路易-拿破仑的声望 Louis-Napoléon’s popularity (short: Bonaparte) · 工人骚动 Worker unrest (short: Unrest) · 列强关系 Relations with the Powers (short: Powers) · 共和制度巩固度 Republican consolidation (short: Republic) · 国家信用 Public credit (short: Credit) · 工商业信用恢复 Recovery of business credit.

## Colombia 1948 (`colombia1948`)

Currency 比索 pesos, 分 centavos. Newspaper 波哥大日报 *The Bogotá Daily* (fictional). Player: the President (总统) of the Republic. Keep Spanish accents in names (Gaitán, Bogotá, Medellín, Boyacá).

戒严 is the Colombian *estado de sitio* under Article 121 of the constitution: write “state of siege”, never “martial law”; 戒严法令 → “state-of-siege decree”.

Colombia’s provinces are *departamentos*: 省 → department, 省长 → governor, 省城 → departmental capital; 各省 in the general sense of “outside the capital” → the provinces. Dates with a day are written day first (“9 April 1948”). 总统府 as the office header → Presidential Palace.

Groups: 自由党人 Liberals · 保守党人与教会 Conservatives and the Church (short: Conservatives) · 城市中产与报界 Urban middle class and press (short: Middle class) · 咖啡商与实业家 Coffee growers and industrialists (short: Business; 咖啡商 on its own → coffee merchants) · 军队 Army · 警察与地方官员 Police and local officials (short: Police).

Names: 国会 Congress · 众议院 House of Representatives · 参议院 Senate · 总统府 Presidential Palace (never San Carlos Palace, which was the presidential seat only from 1954) · 内政部（长） Ministry (Minister) of Government · 自由党 Liberal Party · 保守党 Conservative Party · “红色”/“蓝色”村庄 “red”/“blue” villages · 盖坦 Jorge Eliécer Gaitán · 盖坦派 Gaitanistas · 奥斯皮纳·佩雷斯 Ospina Pérez · 劳雷亚诺·戈麦斯 Laureano Gómez · 劳雷亚诺派 Laureanistas · 埃昌迪亚 Darío Echandía · 图尔瓦伊 Turbay · 罗亚·谢拉 Roa Sierra · 罗哈斯·皮尼利亚 Rojas Pinilla · 劳克林·柯里 Lauchlin Currie · 古斯塔沃·希门尼斯 Gustavo Jiménez · 埃利塞奥·贝拉斯克斯 Eliseo Velásquez · 瓜达卢佩·萨尔塞多 Guadalupe Salcedo · 波哥大事件 the Bogotazo · 暴力时期 La Violencia · 民族阵线 the National Front · 全国联合（政府） National Union (government) · 第七大道 Carrera Séptima · 第九届泛美会议 Ninth Pan-American Conference · 美洲国家组织 Organization of American States · 苏格兰场 Scotland Yard · 劳工联合会 Confederation of Colombian Workers (CTC) · 天主教工会联合会 Union of Colombian Workers (UTC) · 咖啡种植者联合会 National Federation of Coffee Growers · 工业家协会 National Association of Industrialists (ANDI) · 农业信贷银行 Caja Agraria · 国际复兴开发银行 International Bank for Reconstruction and Development (World Bank) · 选举登记处 national electoral registry · 新身份证 new identity card (cédula) · 朱拉维塔（警察） chulavitas · 自卫队 self-defense groups · 游击队 guerrillas · 公民卫队 civil guards · 东部平原 the Llanos (Eastern Plains) · 巴兰卡韦梅哈 Barrancabermeja · 博亚卡 Boyacá · 托利马 Tolima · 桑坦德 Santander · 考卡山谷 Valle del Cauca · 卡尔达斯 Caldas · 安蒂奥基亚 Antioquia · 麦德林 Medellín · 卡利 Cali · 马尼萨莱斯 Manizales · 帕斯德尔里奥 Paz del Río · 苏马帕斯 Sumapaz · 马格达莱纳河 Magdalena River · 比亚维森西奥 Villavicencio.

Indicator names: 乡间暴力 Rural violence (short: Violence) · 比索与外汇 Peso and reserves (short: Reserves) · 对美关系 Relations with the US (short: US ties) · 罢工与骚乱 Strikes and unrest (short: Unrest) · 宪政秩序 Constitutional order (short: Constitution) · 国会支持率 Congressional support · 波哥大重建与商业恢复 Rebuilding Bogotá and business recovery · 流入城市的逃难农民 Displaced peasants in the cities.

## Mexico 1911 (`mexico1911`)

Currency 比索 pesos, 分 centavos. Newspaper 墨西哥城日报 *The Mexico City Daily* (fictional). Player: the President (总统) of the Republic. Keep Spanish accents in names (Ángeles, Félix Díaz, Torreón, Juárez), but write “Mexico” and “Mexico City” without them.

中止宪法保障 is *suspensión de garantías*: write “suspension of constitutional guarantees”, never “martial law”. 庄园 → hacienda, 庄园主 → hacendados (group: Hacendados and industrialists), 雇农 → peons or hacienda laborers, 村社土地 / 公地 → village lands (*ejidos*), 村社农民 → villagers. 州 → state, 州长 → governor. 革命军 → revolutionary troops, 联邦军 → Federal Army, 乡村警备队 → *rurales* (Rural Guard on first use), 非正规部队 → irregulars. 兵变 → army uprising or mutiny; 政变 → coup. Dates with a day are written day first (“9 February 1913”). 总统法令 → presidential decree. 国民宫 as the office header → National Palace.

Groups: 工人 Workers · 村社农民 Villagers · 城市中产与报界 Urban middle class and press (short: Middle class) · 庄园主与实业家 Hacendados and industrialists (short: Hacendados) · 联邦军 Federal Army · 革命老兵与各州州长 Revolutionary veterans and state governors (short: Veterans).

Names: 国会 Congress · 众议院 Chamber of Deputies · 参议院 Senate · 最高法院 Supreme Court · 国防部长 Minister of War · 内政部长 Minister of the Interior · 发展部 Ministry of Development (Fomento) · 劳工司 Department of Labor · 全国农业委员会 National Agrarian Commission · 马德罗 Madero · 波菲里奥·迪亚斯 Porfirio Díaz · 皮诺·苏亚雷斯 Pino Suárez · 德拉巴拉 De la Barra · 萨帕塔 Zapata · 奥罗斯科 Orozco · 韦尔塔 Huerta · 安赫莱斯 Ángeles · 比利亚 Villa · 雷耶斯 Reyes · 费利克斯·迪亚斯 Félix Díaz · 蒙德拉贡 Mondragón · 比利亚尔 Villar · 罗夫莱斯 Robles · 冈萨雷斯·萨拉斯 González Salas · 巴斯克斯·戈麦斯 Vázquez Gómez · 卡夫雷拉 Luis Cabrera · 卡兰萨 Venustiano Carranza · 亨利·莱恩·威尔逊 Henry Lane Wilson · 伍德罗·威尔逊 Woodrow Wilson · 塔夫脱 Taft · 潘兴 Pershing · 斯派尔公司 Speyer & Co. · 悲惨的十日 the Ten Tragic Days · 《阿亚拉计划》 Plan of Ayala · 《恩帕卡多拉协定》 Pact of the Empacadora · 《华雷斯城条约》 Treaty of Ciudad Juárez · 革新派 Renovators (*Renovadores*) · 天主教党 Catholic Party · 立宪进步党 Constitutional Progressive Party · 世界工人之家 House of the World Worker (Casa del Obrero Mundial) · 真正的选举，不得连任 “Effective suffrage, no reelection” · 城堡军械库 the Ciudadela arsenal · 查普尔特佩克城堡 Chapultepec Castle · 特拉特洛尔科军事监狱 Tlatelolco military prison · 华雷斯城 Ciudad Juárez · 库埃纳瓦卡 Cuernavaca · 奥里萨巴 Orizaba · 普埃布拉 Puebla · 韦拉克鲁斯 Veracruz · 坦皮科 Tampico · 雷利亚诺 Rellano · 巴奇姆巴 Bachimba · 利纳雷斯 Linares · 拉古纳 the Laguna.

Indicator names: 各地叛乱 Rebellion (short: Rebellion) · 旧势力密谋 Old-regime plot (short: Plot) · 比索与金银储备 Peso and specie reserves (short: Reserves) · 对美关系 Relations with the US (short: US ties) · 罢工 Strikes · 宪政秩序 Constitutional order (short: Constitution) · 国会支持率 Congressional support · 革命后的恢复 Recovery from the revolution · 待遣散的革命军 Revolutionary troops awaiting discharge.

## Further names used in the translation

- Germany: 全德工会联合会 General German Trade Union Federation · 德国工业联合会 Reich Association of German Industry · 协约国军事监督委员会 Inter-Allied Military Control Commission · 共和国保护法 Law for the Protection of the Republic · 比勒费尔德协议 Bielefeld Agreement · 地产抵押马克 Rentenmark · 拉帕洛条约 Treaty of Rapallo · 履约政策 policy of fulfillment · 十一月罪人 November criminals · 工厂代表会 works councils · 容克 Junkers.
- South Korea: 釜山 Pusan · 大邱 Taegu · 光州 Kwangju · 仁川 Inchon · 光化门 Kwanghwamun · 社会大众党 Socialist Mass Party · 反谍部队 Counter Intelligence Corps · 军事革命委员会 Military Revolutionary Committee · 产业银行 Korea Reconstruction Bank · 内务部 Home Ministry · 财务部 Finance Ministry · 文教部 Ministry of Education.
- France: 十二月十日会 Society of December 10 · 非洲军团 Army of Africa · 年金 rentes · 指券 assignats · 入市税 octroi · 保证金 caution money · 混合委员会 mixed commissions · 财务官 questors · 法兰西土地信贷银行 Crédit Foncier · 《致欧洲宣言》 Manifesto to Europe · 乌迪诺 Oudinot · 巴尔贝斯 Barbès · 布朗基 Blanqui · 拉斯拜尔 Raspail · 莫尔尼 Morny · 尚博尔伯爵 Count of Chambord · 尚加尼耶 Changarnier.
- Mexico: 天主教民族党 National Catholic Party · 革新派 Renovators · 革新派议员上书 the Renovators’ petition · 糖厂主协会 sugar mill owners’ association · 世界工人之家 House of the World Worker · 国营铁路 National Railways · 民团 state militias (Texas: local posses) · 起义者 insurgents (as a movement), rebels (as fighters) · 护宪军 Constitutionalist Army · 第一首领 “First Chief” · 修宪会议 constitutional convention · 制宪会议（1916—1917年） constituent congress · 国有荒地 national lands · 土地委员会 land commission · 龙舌兰纤维 henequen fiber · 县 district · 斯派尔公司 Speyer & Co. · 国防部 Ministry of War · 财政部 Ministry of Finance · 内政部 Ministry of the Interior · 外交部 Foreign Ministry.

## Checking

`npm test` fails if any displayed string keeps Chinese characters or loses a placeholder.
