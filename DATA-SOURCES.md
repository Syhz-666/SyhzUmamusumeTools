# 数据来源与整理规则

资料快照为 **2026-12-27 的《闪耀！优俊少女》国服 Ver2.6.0**。数据随应用离线打包，运行时不联网更新。

- 93 位可养成角色，每位马娘只计一次。
- 155 种 G1～G3 奖杯：G1 35、G2 44、G3 76。
- 216 个举办日期，同一奖杯跨年重复举办只统计一座。
- 159 条已实装衣装路线，包含固定目标和草地、泥地、距离初始适性。同一马娘的不同衣装共享奖杯。
- 400 张离线图片，包括 93 张角色头像、155 张奖杯和 152 张赛事横幅。

## 国服增量

角色范围按 [国服卡池记录](https://wiki.biligame.com/umamusume/简中卡池) 中的已实装优俊少女招募核对，适性与名称取自 [国服角色图鉴](https://wiki.biligame.com/umamusume/简中赛马娘图鉴)。仅出现于剧情、协助卡、角色档案和未来预告的角色不计入。

| 开放日期   | 国服官方公告                                                            | 新增内容                |
| ---------- | ----------------------------------------------------------------------- | ----------------------- |
| 2026-11-05 | [里见皇冠](https://www.taptap.cn/moment/865273034393519691)             | 新角色                  |
| 2026-11-14 | [高尚骏逸](https://www.taptap.cn/moment/869191970038219302)             | 新角色                  |
| 2026-11-16 | [北部玄驹](https://www.taptap.cn/moment/870428505911857070)             | 满愿终舞花              |
| 2026-11-23 | [优秀素质](https://www.taptap.cn/moment/873880613591976605)             | 重叠交织的心意          |
| 2026-12-02 | [维普露斯](https://www.taptap.cn/moment/877150370919350286)             | 新角色                  |
| 2026-12-09 | [雪之美人和曼城茶座](https://www.taptap.cn/moment/879428117624522473)   | 茶点雪女、柳绿小夜      |
| 2026-12-13 | [微光飞驹](https://www.taptap.cn/moment/880428217675023878)             | 新角色，初始 2★         |
| 2026-12-23 | [鸣声雷动和生野狄杜斯](https://www.taptap.cn/moment/882951067929674665) | 新角色，分别为 3★ 和 2★ |

[国服本地化笔记第七期](https://www.taptap.cn/moment/882282373893328142) 公布了「我的参赛计划」自动读取。工具只提供对照清单和本地录入进度，游戏里的计划需要在游戏内保存。工具导出的 TXT 用于对照，不能导入游戏。

## 赛事与剧本

核对 152 项常规赛事、16 条同名改场和 3 项凯旋门限定赛事后，保留 155 座奖杯、212 个常规赛期和 4 个海外赛期。以 [国服平衡性调整公告](https://www.taptap.cn/moment/884467820786618262) 为据，在朱鹭夏季冲刺赛详情显示新潟草地 1000 米直线赛道的调整提示。赛道机制不改变预约日期。

国服于 12 月 23 日开放 [U.A.F. Ready GO！～运动员闪耀时刻～](https://www.taptap.cn/moment/883100422464603019)。参考 [剧本说明](https://umamusume.jp/contents/game/scenario/uaf/) 和 [大会日程与综合优胜条件](https://gamewith.jp/uma-musume/article/show/437881)，并核对公开主数据 `single_mode_sport_competition`。大会在回合后举行，沿用个人目标。15 个项目中至少 12 项达到当期等级可获综合优胜。工具仅提示阈值，不推算实际训练等级。

| 举行回合         | 阶段       | 各项目优胜所需等级 |
| ---------------- | ---------- | ------------------ |
| 初级 12 月后半   | TEST STAGE | 10                 |
| 经典级 6 月后半  | TRIALS 1st | 20                 |
| 经典级 12 月后半 | TRIALS 2nd | 30                 |
| 高级 6 月后半    | TRIALS 3rd | 40                 |
| 高级 12 月后半   | SHOW DOWN  | 50                 |

赛事及图片主要来自 [BWIKI 赛事资料](https://wiki.biligame.com/umamusume/比赛)、[BWIKI 奖杯资料](https://wiki.biligame.com/umamusume/奖杯)；每项赛事的实际来源 URL、原始图片 URL 均保留在目录中。葵锦标的 G3 奖杯图使用 GameWith 的公开图片。角色头像、奖杯和横幅归原权利方所有，本项目为非官方辅助工具。

奖杯陈列顺序采用[公开游戏主数据快照](https://github.com/SimpleSandman/UmaMusumeMetaMasterMDB/blob/master/master/master.mdb)的 `race_trophy.disp_order`，不再按赛事编号排序；保留国服目录的 155 项，海外三赛映射到现有稳定赛事 ID。映射表及原数据库 SHA-256 保存在 `app/public/trophy-order.json`，用 `python scripts/trophy-order.py` 可重新应用，用 `python scripts/trophy-order.py <master.mdb>` 可从数据库重新提取。该字段修正泥地 G1 倒序、升格赛事及葵锦标的位置，收藏 ID 不变。

## 育成目标

育成目标采用每条路线对应的 BWIKI 角色页面。忽略隐藏空白行，区分粉丝数、累计成绩和固定比赛。新增 10 条路线的 103 项目标还与公开主数据 `single_mode_route_race` 和 `single_mode_program` 交叉核对。

- [生野狄杜斯](https://gametora.com/ja/umamusume/characters/106301-ikuno-dictus)在简中资料页只显示前 12 项。对照 [GameWith 目标表](https://gamewith.jp/uma-musume/article/show/437715)，补入高级 11 月后半英里冠军赛第 1 名和 12 月后半参加中山大奖赛。
- [高尚骏逸](https://gamewith.jp/uma-musume/article/show/430843)的经典级 12 月前半目标为 G3 及以上累计 3 次进入前 3，期限本身不锁定预约格。
- [微光飞驹](https://gametora.com/ja/umamusume/characters/105401-biko-pegasus)的高级 2 月后半目标是参加二月锦标赛。
- 按 [个人目标及出赛限制表](https://wikiwiki.jp/vip_umamusu/育成目標) 和公开主数据 `single_mode_race_restrict_turn` 核对个人剧情限制。东商变革经典 6 月后半、谷水琴蕾经典 6 月前后半、山人西风经典 10 月后半、葛城荣主经典 11 月后半、大拓太阳神高级 9 月后半均不能安排比赛。巅峰杯和凯旋门计划采用其各自的共通规则。

- [醒目飞鹰](https://gametora.com/ja/umamusume/characters/104601-smart-falcon)：补全资料站空标题的 Pre-OP 累计两胜目标。
- [大和赤骥](https://gamerch.com/umamusume/231593)：奥克斯／全国德比分支。
- [富士奇石、爱丽速子、待兼福来等目标分支](https://wikiwiki.jp/sppenpen/目標一覧)：联动路线、干劲分支及随机目标的日期。
- [美妙姿势](https://kamigame.jp/umamusume/page/207286010554354470.html)：最终目标四选一。
- [樱花千代王](https://kamigame.jp/umamusume/page/208012462212009556.html)：高级年东京英里赛／宝冢纪念分支。
- [目白雅丹](https://altema.jp/umamusume/chara/69/mokuhyou4)：经典年菊花奖／天王奖（秋）分支。
- [喜嘉奇迹](https://gametora.com/ja/umamusume/characters/ksmiracle)：经典年 9 月后半强制休息及高级年短途者锦标赛。
- [待兼唐怀瑟](https://wikiwiki.jp/vip_umamusu/マチカネタンホイザ【ぱんぱかティルトット】)：高级年全国杯剧情取消出赛，该回合不贡献奖杯。

剧本规则参考 [巅峰杯官方说明](https://umamusume.jp/contents/game/scenario/climax)、[凯旋门计划官方说明](https://umamusume.jp/contents/game/scenario/projectlarc/)，及 [凯旋门目标表](https://gamewith.jp/uma-musume/article/show/409161)、[青春杯赛程](https://gamewith.jp/uma-musume/article/show/287164)、[闪耀舞台演出时间](https://umamusumeschool.com/grandlive_memo/)、[荣耀女神杯年末赛说明](https://game.watch.impress.co.jp/docs/kikaku/1478459.html)。巅峰杯年末检查成绩点数；凯旋门检查支持者点数，不应混同普通粉丝数。

目标分支由使用者按照实际游戏事件选择。普通预约不会覆盖固定目标；更改目标分支时，仅移除因此发生冲突的普通预约并显示提示。参赛粉丝数只展示门槛，不模拟育成过程、继承、比赛输赢或随机事件。本工具的建议为日期与适性约束下的启发式排程，不保证单次育成取得所有目标或得到最大收益。

## 离线复现

运行 `python scripts/prepare-data.py --check` 可离线校验已打包的目录和图片，校验过程不会修改文件。需要重建时，在源码根目录运行 `python scripts/prepare-data.py`，再运行 `npm test` 和 `npm run build`。数据整理只依赖 Python 标准库。随源码打包的输入包括以下文件。

- `outputs/character-research/tables.json`、`outputs/race-research/tables.json` 和 `outputs/syyjsn-20261102/*.json` 保存原始图鉴和基线数据。
- `scripts/data/cn-updates.json` 记录截至日期、版本号、增量卡片编号和官方公告。卡池按开放日期纳入。
- `scripts/data/cn-goals.json` 保留目标序号、标题、时间和条件。按基本款卡片编号存储，目标完全相同的衣装共用一份原始资料。
- `app/public/trophy-order.json` 和 `app/public/assets` 保存陈列顺序与离线图片。输出文件为 `app/public/catalog.json`。

维护者可通过 `python scripts/prepare-data.py --refresh-goals` 重新解析全部路线。脚本复用 `outputs/character-research/goals` 内的缓存，缺页时下载。要重新获取某一条已缓存路线，先移走对应的 `<卡片编号>.html`。更新后应审核快照差异，确认所有旧存档编号和预约约束仍兼容。应用本身不会执行整理脚本。
