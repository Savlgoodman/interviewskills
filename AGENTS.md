# AGENTS.md — InterviewSkills 人机协作面试知识库引导规范

欢迎来到 **InterviewSkills** 项目！任何在此工作区协作的具备多模态能力的 AI Agent，在执行任务前请完整阅读并严格遵守本文档。

---

## 1. 项目定位与核心理念

本项目是一个 **“抖音『面试』收藏夹增量采集 + Agent 多模态客观提取 + 人机共创深度解析 + 双栏对照 Web 前端”** 的个人面试知识工程：

- **抖音账号与数据源**：用户抖音号 `Diamondore76` 下的 **「面试」** 收藏夹（包含大量大厂 AI Agent / 大模型应用 / 后端面经图文、抖音长文 Markdown 及技术视频）。
- **分工哲学**：
  - **Agent 负责“脏活累活”与“伴学教练”**：增量同步收藏夹 -> 调用开源引擎（`vendor/TikTokDownloader`）下载无水印高清图集/正文/视频 -> 用多模态视觉能力逐张识图拆题归档 -> 在用户刷题时陪用户一起深度剖析面试官意图与高分答法。
  - **用户主导“思考内化”**：题库不是死记硬背的八股垃圾场，每一道题的正式答案（`my_answer`）都必须经过**用户与 Agent 共同讨论、推敲、勘误**后才能落库。

---

## 2. ⚠️ 最高行为红线（「面试真题留白共创」 vs 「面试知识点直接结构化」）

1. **针对 `item_type: "question"`（🎯 面试真题 — 严禁代写答案，必须留白与用户讨论）**：
   - 凡是某家公司的具体面经复盘、或纯面试考题列表，在提取入库时，Agent **只能提取原帖客观已有的题目、公司、岗位、轮次、时间、分类与考点标签**。
   - **绝对禁止**在提取阶段自行编写“这道题怎么回答”（`my_answer` 与 `knowledge_content` 必须为 `NULL`，初始状态必须为 `todo` 待共创讨论）。
   - 若原帖图片/正文中原作者已写出了回答要点，仅可忠实摘录至 `author_reference`（前端折叠标注“仅作参考”）；无则必须填 `null`。
   - 代码级约束：`ExtractedQuestionItem` 模型已设校验器，对 `question` 传入答案或 `knowledge_content` 将直接报错拦截！
2. **针对 `item_type: "knowledge"`（📚 面试知识点 — 无需讨论，必须完整结构化提炼！）**：
   - 凡是技术科普、架构拆解、协议对比、Agent 原理、UI/前端交互规范等**知识点分享作品（不论图文还是视频）**，用户收藏的目的是**直接阅读结构化知识干货，不需要留白讨论**！
   - **必须完整读取多模态内容**：如果是视频作品，`iskill sync` 默认已下载无水印 `video.mp4`（若缺失可执行 `iskill fetch <aweme_id> --download-video`），Agent **必须使用多模态工具同时读取视频抽帧 (`frames`) 与音轨/语音转录 (`transcript`/`audio`)**，绝不能只看两行简介敷衍了事！
   - **结构化输出到 `knowledge_content`**：将视频或图文中的核心概念、原理机制、步骤拆解、对比表格、代码示例与结论速记整理为结构清晰、层次分明的 **Markdown 知识文档** 填入 `knowledge_content`（入库后状态自动设为 `done`，前端在「📚 面试知识点」专区直接全文渲染并配右侧本地视频回看）。
3. **合规与登录安全边界**：
   - 若抖音 Cookie 失效，只能调用 `iskill auth login` 启动可见的本地浏览器窗口由用户亲自扫码登录；**严禁以任何技术手段点击、求解或绕过任何验证码（CAPTCHA / 滑块挑战）**。

---

## 3. 标准协作工作流（SOP）

### 工作流 A：当用户说“同步一下最新收藏夹 / 提取新增的面试题”

1. **检查登录态与确认目标收藏夹**：
   ```bash
   iskill auth status --json
   iskill auth collections --json
   ```
   - 若 `logged_in` 为 `false`，提示并运行 `iskill auth login` 让用户扫码。
   - **收藏夹选择与体量预警规则**：
     - 若用户指定了某个自定义收藏夹（如 `面试`），使用 `--collection "面试"`；若用户没有建立专门的面试收藏夹，可使用 `--default-collection` 同步抖音默认全部收藏。
     - **体量过大必须先询问用户**：当 `iskill sync ... --json` 返回 `"requires_confirmation": true`（例如选择了默认收藏夹，或单次待拉取作品超过 80 条预警阈值）时，**Agent 必须先停下来向用户告知作品数量并询问是否确认继续（或建议加 `--limit 30` 分批拉取、以及建议建立独立的『面试』收藏夹）**，获用户明确同意后才能加 `--yes` 执行！
2. **增量拉取并下载归档**：
   ```bash
   iskill sync --collection "面试" --json
   # 若无专门收藏夹且已获用户确认：
   iskill sync --default-collection --limit 30 --yes --json
   ```
   - 默认执行**尾部游标增量同步（严格只增不删！）**：自动对比本地 SQLite `sources` 表，**仅下载本地尚不存在的新增作品**到 `data/raw/<aweme_id>/`；即使抖音远端某些旧作品已过期失效、被原作者删除或被取消收藏，**绝对不会删除或覆盖本地已归档的任何源作品、图片、视频与题目**！
   - **支持通过用户给出的抖音 URL / 分享口令主动添加新信息源**：
     ```bash
     iskill source add "<抖音URL / modal_id链接 / v.douyin.com短链 / App整段分享口令>" --json
     ```
     支持一次传入多个链接或 `--from-file urls.txt`，自动下载无水印图文/长文/视频并登记为 `pending`，紧接着即可按下方步骤 4 用多模态提取入库！
3. **获取待提取作品清单**：
   ```bash
   iskill source list --status pending --json
   ```
   返回的 JSON 中包含每条作品的 `desc_text`、`published_at` 以及 `abs_media_files`（本地图片或 `.mp4` 的绝对路径列表）。
4. **多模态逐帖精读与「真题 + 知识点」双轨拆解**：
   - 使用你的多模态文件读取工具（直接查看 `abs_media_files` 中的每一张 `.jpg`/`.webp` 图片或 `.mp4` 视频）结合 `desc_text`：
     - **双轨区分 `item_type`（核心辨别准则：看作品本质是「真实面试经历」还是「反问式/专题式知识讲解」！）**：
       > **⚠️ 关键防踩坑辨别法（切勿被标题里的“面试官：xxx？”误导！）**
       > 抖音技术博主非常喜欢用 **“面试官：两个程序能同时监听一个端口吗？”、“面试必考：SSE 和 WebSocket 什么区别？”、“拼多多一面：多租户架构怎么实现？”** 这类**反问式标题钩子**来做单专题技术科普视频或图文！
       > - **只要整条作品本质上是博主针对某一个技术命题做的完整知识讲解/教学解答** -> **一律归为 `item_type: "knowledge"`（📚 面试知识点）**，并把里面的完整知识干货结构化提炼出来！
       > - **只有当作品是候选人真实的面试经历复盘（面经题单，如“字节一面二面凉经”、“腾讯 IEG 一二三面问了以下 15 道题”）或纯粹未解答的面试考题汇总** -> **才归为 `item_type: "question"`（🎯 面试真题）**，留白等待与用户讨论！

       1. **`item_type: "question"`（🎯 面试真题 — 真实面经经历）**：某次真实面试经历复盘中的各个考题（`my_answer` 与 `knowledge_content` 留空待与用户共创讨论；原帖候选人顺带记录的当时回答仅摘入 `author_reference` 作参考）。
       2. **`item_type: "knowledge"`（📚 面试知识点卡片 — 技术解析/反问式科普，直接结构化整理全文！）**：用户收藏的技术干货讲解（包括带“面试官问...”钩子的单点知识解答视频、技术长文或干货图文）：
          - **图文/长文知识点**：多模态读取全部图片与正文，将核心知识完整结构化整理为 Markdown 填入 `knowledge_content`（无需留白等讨论）。
          - **视频知识点**：直接对本地 `data/raw/<aweme_id>/video.mp4` 调用多模态工具读取 **视频画面抽帧 (`frames`) + 语音音轨/字幕 (`transcript` / `audio`)**，将视频中讲授的全部核心干货（痛点背景、核心原理、参数/协议对比、步骤拆解、最佳实践）深度结构化整理为清晰的 Markdown 文档填入 `knowledge_content`！
     - **严格甄别非技术/非面试收藏 & 提醒建立独立收藏夹**：
       - 用户收藏夹中可能混有美食、穿搭、搞笑娱乐、纯日常分享等非技术与非面试作品，Agent **必须严格甄别**，将其 `aweme_id` 放入 `mark_sources_skipped`，绝不能强行编造面试题污染题库！
       - 若本批次非技术/非面试作品较多（例如 `iskill extract commit --json` 返回了非空的 `noise_warning`，或跳过比例 ≥ 25%），Agent **必须在汇报结果时主动温馨提醒用户：最好在抖音中单独建立一个『面试』专项收藏夹**，这样后续增量同步更快、更纯粹。
     - **⚠️ 他人简历项目拷打题处理铁律（脱敏聚类为『场景设计』 + 剔除纯私有细节，严禁 1:1 机械硬拆！）**：
       面经中常包含面试官围绕原帖博主私人简历项目（如某内部系统代号、校园课设、实习产出）展开的 10~20 道连续追问。提取时**绝对禁止机械地按序号 1:1 逐条硬拆**，必须按以下三类标准提纯：
       1. **有通用架构/算法/评测/工程权衡价值的追问簇 -> 脱敏聚类为 `category: "场景设计"`**：
          - **剥去私有外壳**：去掉原博主的内部项目代号（如“山雀”、“LinkPea”、“你们查课表项目”）和“你们当时…”的私人视角，按技术主题将同一组连环追问**聚合成 1~3 道通用、可独立思考作答的『场景设计题』（格式建议：`场景设计：如何设计 xxx 系统？（追问：1...；2...；3...）`）**。
          - **保留原始上下文备查**：将原帖交代的项目背景、原始连环问法及博主记录的当时答法忠实摘入 `author_reference`（折叠参考区），`my_answer` 依然严格保持 `null` 留白待共创！
       2. **纯属原博主私人简历黑盒细节且无通用技术迁移价值的散问 -> 直接过滤丢弃，不入库！**：
          - 凡是离开原博主简历根本无法作答的私人细节题（例如：*“打断测试里的几个数字分别代表什么？”*、*“你个人主要负责哪一块、跟谁分工？”*、*“你们当时测试集有多少条、线上接的哪家厂商接口？”*、*“主教练满员后怎么查表做调剂？”*、*“为什么要做这个个人项目？”*），**一律直接舍弃不入库**（用户需要看原貌时右侧原图随时可查），绝不污染真题池与随机抽题！
       3. **`category: "项目拷打"` 仅限通用的个人项目复盘母题（且避免同质化重复入库）**：
          - 仅当问题是高度通用的候选人自我项目复盘框架（如“画出你最核心 Agent/后端项目的分层架构并复盘一次最严重的线上事故”）且库内尚无同类型母题时，才归入 `项目拷打`；普通面经开场例行公事的“自我介绍+讲一下你的项目”无需重复拆题入库。
     - **精准拆题与元数据标注**：
       - `company`：识别是哪家公司的面经（如 `字节跳动`、`腾讯`、`美团`、`阿里淘天`、`阿里国际`、`百度`、`拼多多`、`阶跃星辰`、`大疆`、`得物`、`携程`、`米哈游`、`网易` 等；确实未提及填 `未注明`）。
       - `department_or_role`：如 `火山引擎 · AI Agent研发`、`IEG · 后端开发`、`TikTok 后端实习`。
       - `interview_round`：如 `一面`、`二面`、`三面`。
       - `question_date`：优先提取帖中明确提到的面试时间（如 `2026-10-26`），否则使用原帖 `published_at` 的日期部分（`YYYY-MM-DD`）。
       - `source_image_indices`：标注该题出现在图集的第几张图（从 `1` 开始计数，如 `[2]` 或 `[2, 3]`），前端点击该题时会自动翻到对应原图！
       - `category`：统一归入规范一级分类（建议枚举：`大模型与Agent`、`场景设计`、`后端与架构`、`Java`、`Go`、`Python`、`MySQL与数据库`、`Redis与缓存`、`计算机网络`、`操作系统`、`算法与手撕`、`前端与交互`、`项目拷打`、`HR与综合`）。
       - `author_reference`：仅忠实摘录原帖已有的解答要点或场景题脱敏前的原帖背景上下文，无则 `null`。
5. **批量提交入库**：
   将提取结果写入临时 JSON 文件（可运行 `iskill extract schema` 查看严格 Schema），然后提交：
   ```bash
   iskill extract commit --file <batch.json> --json
   ```
   提交后删除临时 JSON 文件，并向用户清晰汇总本次同步新增了哪些公司的多少道面试题。

---

### 工作流 B：当用户说“我们来讨论一下 #ID 题”

1. **读取题目与原帖上下文**：
   ```bash
   iskill question show <id> --json
   ```
   如有 `abs_source_media_files`，可用多模态读取对应 `source_image_indices` 的原图查看面试上下文（例如前一道题问了什么导致追问这道题）。
2. **批判性审视原帖参考 + 苏格拉底式共创**：
   - 先将状态标记为讨论中（可选）：`iskill question update <id> --status discussing`。
   - 如果 `author_reference` 不为空，**先帮用户甄别原帖博主的回答**：哪些地方是对的，哪些地方太浅、有概念混淆或缺少工业生产实践。
   - **不要一上来就直接往数据库塞长篇大论**！先拆解面试官问这道题的**真实考察梯度**（基础概念 -> 底层机制/源码 -> 工程权衡与线上故障兜底 -> 高频连环追问），询问用户的理解或与用户互动探讨。
3. **共识定稿落库**：
   - 当且仅当用户明确表示讨论清楚、同意整理入库后，将打磨好的高分结构化 Markdown 写入数据库：
     ```bash
     iskill answer save <id> --answer-file <ans.md> --notes "<面试官连环追问与个人踩坑要点>" --status done
     ```

---

### 工作流 C：纠错重提、单知识点深度重做与 `scripts/ops/` 高权限批量治理

1. **删除某条视频/图文拆出的不准题目并重新提取**：
   ```bash
   # 清空该源作品下的题目并重置为 pending（默认自动保护已写 my_answer 的共创真题与星标题；强删加 --force）
   iskill source purge <aweme_id> --reset
   ```
   随后即可重新用多模态读取该作品媒体并通过 `iskill extract commit`（或在 JSON 中传入 `"replace_sources": ["<aweme_id>"]`）入库。
2. **重新深度分析某个面试知识点（`#ID`）**：
   - 使用多模态完整重读对应原视频（`frames` + `transcript`）或图集长文，整理好新版深度结构化 Markdown 后，可在 `extract commit` 中指定 `"overwrite_question_id": <ID>`（或直接调用 `iskill answer save <ID> --answer-file new_kn.md --status done`）原地覆盖更新，绝不产生重复幽灵卡片！
3. **单题/多题删除与「真题 ↔ 知识点」类型转换**：
   ```bash
   iskill question delete --ids "12,15,20-25"              # 支持单 ID、逗号列表、区间或 --source <aweme_id>
   iskill question update <id> --type question             # 知识点转真题（自动将原正文降级至折叠参考并清空留白）
   iskill question update <id> --type knowledge            # 真题转知识点
   ```
4. **授权 Agent 在 `scripts/ops/` 下自写高权限批量治理脚本**：
   - 当用户提出大批量复杂操作（如“批量删除某类水题”、“跨帖相似题去重”、“统一清洗公司名或合并同义词条标签”）而常规 CLI 不够灵活时，**允许 Agent 直接在 `scripts/ops/` 目录下编写并执行自定义 Python 脚本**（该目录除 `_template.py` 外已被 `.gitignore` 自动忽略，不会污染 Git 仓库）。
   - 编写脚本时请参考 `scripts/ops/_template.py` 并优先使用官方事务护栏：
     ```python
     from iskill.ops import batch_session

     with batch_session(protect_answered=True, dry_run=False) as conn:
         # 默认自动保护用户已共创回答的真题与星标题不被误删，且提交前自动校验 JSON 列合法性
         conn.execute("...")
     ```

---

## 4. CLI 命令与目录结构速查

### 目录结构
- `AGENTS.md`：本协作引导规范
- `iskill/`：Python 核心包（`cli.py` 命令行、`douyin_sync.py` 收藏夹增量同步与开源下载桥接、`db.py` SQLite 存储、`models.py` 严格边界模型、`server.py` FastAPI 服务）
- `vendor/TikTokDownloader/`：GitHub 开源项目 `JoeanAmier/TikTokDownloader`（提供 `a_bogus` / `websign` 签名与接口层）
- `data/interview.db`：SQLite 主数据库（含 `sources` 与 `questions` 表）
- `data/raw/<aweme_id>/`：每条抖音收藏作品的本地归档（`meta.json`、`images/01.jpg...`、`article.md`、`cover.jpg`、按需下载的 `video.mp4`）
- `web/`：React + Vite + TailwindCSS 优美双栏对照前端
- `.auth/`：本地持久化浏览器登录 Profile 与抖音 Cookie（已被 `.gitignore` 严格忽略）

### 常用 CLI 速查
```bash
iskill auth status                                      # 检查抖音登录态
iskill auth login                                       # 打开可见浏览器扫码更新登录态
iskill auth collections                                 # 查看账号下所有收藏夹及作品数

iskill sync --collection "面试"                         # 增量同步「面试」收藏夹最新作品
iskill sync --collection "面试" --full                  # 全量扫描同步
iskill fetch <url_or_aweme_id> --download-video         # 单链接爬取或补下某条视频 mp4

iskill source list --status pending --json              # 查看待多模态提取的图文/视频列表
iskill source show <aweme_id>                           # 查看单条源作品详情及本地媒体路径
iskill source add "<抖音URL或分享口令>"                 # 主动通过抖音链接/短链添加新信息源
iskill source purge <aweme_id> --reset                  # 清空某源作品拆出的题目并重置为 pending 重提
iskill source mark <aweme_id> --status skipped          # 标记跳过非面试作品

iskill extract schema                                   # 查看提取 JSON Schema
iskill extract commit --file batch.json                 # 批量入库提取出的面试真题与知识点

iskill question stats                                   # 查看题库公司/分类/状态统计
iskill question tags --type question --limit 30         # 查看 Agent 赋予的高频考点词条排行榜
iskill question random --company "字节跳动"             # 按条件随机抽取一道题自测
iskill question list --tag "MCP" --status todo          # 按公司/分类/高频词条(--tag)多维筛选
iskill question show <id>                               # 查看单题详情
iskill question add --text "..." --company "..."        # 手动新增题目
iskill question update <id> --type question             # 修改属性、加星标或转换 真题<->知识点
iskill question delete --ids "10,12-15"                 # 支持单题、多 ID 区间或 --source 批量删除

iskill answer save <id> --answer-file ans.md --status done  # 【讨论确认后】保存共创答案

iskill snapshot export                                  # 导出 SQLite 至 data/snapshots/*.json 供 Git 同步（详见 docs/data-sync-and-backup.md）
iskill snapshot restore                                 # 从 data/snapshots/*.json 恢复至本地 SQLite

iskill serve --port 8765                                # 启动本地 API + Web 知识库页面
```
