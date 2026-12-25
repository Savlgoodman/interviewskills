# InterviewSkills — 抖音「面试」收藏夹 × 多模态 Agent 共创面试知识库

**InterviewSkills** 是一个面向技术求职与持续学习的 **“抖音收藏夹增量采集 + 多模态 AI 客观提取 + 人机共创面试解析 + 三栏可调宽 Web 工作台”** 个人面试知识工程项目。

它把“刷抖音收藏吃灰”变成了一套真正能帮你拿 Offer 的人机协作闭环：
- **面试知识点（科普视频 / 技术干货图文）**：无需讨论，Agent 自动下载无水印原视频/图集，通过**视频画面抽帧 + 完整语音字幕**直接提炼为详实的结构化 Markdown 技术文档，在网页上开箱即读并配右侧原视频回看；
- **面试真题（真实面经经历题单）**：Agent 只负责“脏活累活”（逐张识图拆题、标注哪家公司/轮次/日期/原图页码、折叠摘录原帖参考），**提取阶段严禁代写答案**——必须留白等你看到题目先独立思考，再带着题号与 Agent 一起讨论推敲后，由 Agent 把你们共创的高分笔记写回网页！

---

## 📚 核心必读文档导航

1. **[docs/getting-started.md — 初始化上手与人机协作完整流程指南](docs/getting-started.md)**（🌟 **新手必读**：从安装、扫码选收藏夹、体量/非技术收藏预警甄别，到日常与 Agent 互动刷题的全流程详解）
2. **[AGENTS.md — AI Agent 协作规范与双轨提取 SOP](AGENTS.md)**（所有接入本项目的 AI Agent 自动读取的行为契约与红线约束）
3. **[docs/data-sync-and-backup.md — SQLite 数据提取、Git JSON 快照同步与恢复手册](docs/data-sync-and-backup.md)**（如何通过 `data/snapshots/*.json` 跨设备 Git 同步题库且不上传音视频大文件）

---

## 🤝 本项目标准用法（5 步与你的 AI Agent 互联学习）

你可以在当前项目文件夹的终端，或者使用 **Antigravity、Claude Code、Codex、ChatGPT App、Cursor** 等任意支持本地工作区的 AI Agent 终端或 GUI，**将目录选定到当前 `interviewskills` 项目文件夹**，即可直接用自然语言开启人机互联：

```mermaid
flowchart LR
    S1["1. 登录抖音 & 指定收藏夹<br/>(支持专项夹或默认夹+预警甄别)"] --> S2["2. 一句话同步 / 甩链接添源<br/>(只增不删 · 多模态双轨提取)"]
    S2 --> S3["3. 启动前后端 Web 工作台<br/>(http://127.0.0.1:8765)"]
    S3 --> S4["4. 网页直读知识点 & 审视真题<br/>(先自己独立思考怎么答)"]
    S4 --> S5["5. 复制题号回 Agent 共创讨论<br/>(讨论定稿后 Agent 自动记回网页)"]
```

### 第 1 步：扫码登录抖音 & 指定你的面试收藏夹
对你的 Agent 说：
> 💬 *“帮我登录一下抖音，看看我有哪些收藏夹，我的面经都在『面试』收藏夹里。”*

- Agent 会弹出本地可见浏览器供你扫码登录，并查看你的收藏夹列表；
- **没有专门建收藏夹？** 可以直接告诉 Agent 使用**默认收藏夹**（例如 *“我没分收藏夹，先从默认收藏夹拉最近 30 条”*）；
- **智能体量预警 & 非技术收藏甄别**：
  - 当收藏夹作品过多（默认单次超 80 条）或使用默认收藏夹时，系统会**先提醒你确认是否继续或分批拉取**；
  - 提取时 Agent 会严格甄别并自动跳过搞笑/美食/日常等**非技术与非面试收藏**（绝不污染题库）；若发现非技术收藏占比过高，会主动提醒你在抖音建立一个单独的「面试」收藏夹（详见 [初始化上手指南](docs/getting-started.md)）。

### 第 2 步：一句话增量同步收藏，或随手甩抖音链接入库
平时刷到好内容后，随时对 Agent 说：
- **增量同步收藏夹**：*“帮我同步一下我的抖音面试收藏夹并提取入库”*（**严格只增不删**，哪怕抖音原帖日后过期或取消收藏，本地已存档的数据也绝不删除）；
- **主动添加单条视频/图文链接**：*“帮我把这个作品 `https://www.douyin.com/xxxxxx`（或直接粘贴抖音 App 分享口令）加到库里面并提取”*（也可点击网页右上角 **「+ 添加抖音链接」** 按钮）。

### 第 3 步：启动后端与 Web / PWA 工作台（默认本地免密，部署服务器可按需开启单密码门禁）
- **默认本地免密直连**：直接执行 `.\start.ps1`（或 `iskill serve --port 8765`），打开 `http://127.0.0.1:8765` 即可直接使用全部功能。
- **可选单密码门禁（部署公网服务器 / 局域网分享时按需开启）**：开启后无需账号，仅输入一个访问密码才可使用功能，未验证时所有 `/api/*` 数据接口与 `/media/*` 媒体流全部 `401` 拦截：
```powershell
# 【可选】设置密码并开启单密码访问门禁（哈希保存在本地 .auth/，也可配环境变量 ISKILL_ACCESS_PASSWORD）
iskill auth set-password "你的访问密码"

# 随时关闭 / 重新开启门禁（关闭后恢复默认免密直连）
iskill auth disable-password
iskill auth enable-password

# 服务器部署（也可单次启动时通过 --auth / --no-auth / --password 临时指定开关）
iskill serve --host 0.0.0.0 --port 8765 --auth
```
- **手机端与 PWA 原生级适配**：手机浏览器打开后支持一键 **「安装应用 / 添加到主屏幕」**（独立全屏无地址栏运行），采用专门针对单手拇指设计的 **底部玻璃导航栏 + 丝滑虚拟目录 + 全屏沉浸详情页（`题目解析 / 原帖对照` 双段切换 + 底部 `上一题 / 随机下一题 / 下一题` 快捷坞 + 半屏多维筛选抽屉）**。

### 第 4 步：在优美的三栏网页中直读知识点、高频突击、随机抽题与二刷盲测
- 支持 **浅色 / 深色模式切换**、**顶部三张统计与筛选卡片独立折叠**、**下方左中右三栏各自内部独立滚动（零瀑布屏）** 以及 **栏间拖拽把手自由调宽**；
- **公司胶囊 / 高频考点词条双视图切换**：顶部筛选卡片可一键切换 **「按面试公司」** 与 **「高频考点词条」**（自动聚合 Agent 提取赋予的 `RAG`、`Function Calling`、`MCP`、`LangGraph` 等高频词条及频次，点击任意词条精准过滤对应真题）；
- **随机一题（快捷键 `R`）& 二刷盲测（快捷键 `Space`）**：
  - 点击搜索栏 **「随机一题」**（或按 `R`）在当前筛选范围内随机抽取一道真题模拟突击；
  - 开启右上角 **「二刷盲测」** 后，系统自动遮罩你的正式笔记与原帖参考，迫使先口述复盘，按 `Space` 揭晓答案后可一键自评「熟练掌握」或「卡壳待二刷」（还支持 `J / K` 键上下切题）；
- 在 **「面试知识点」** 专区：直接阅读多模态提炼好的完整技术笔记，右侧直接播放本地无水印视频；支持一键复制重分析指令覆盖更新；
- 在 **「面试真题」** 专区：按公司、时间、技术分类或高频考点筛选题目，右侧自动翻页对照原帖高清截图。

### 第 5 步：先独立思考 -> 复制题号回 Agent 共创讨论 -> 自动记回网页（及日常纠偏批处理）
1. 看到一道感兴趣的面试真题（如 `#42`），**先自己想一想这道题该怎么回答**；
2. 点击网页上的 **「复制与 Agent 讨论指令」**（或直接把题号 `#42` 和你的初步想法发给 Agent）；
3. 与 Agent 一同剖析面试官考察的技术要点、甄别原帖参考答案的优劣、打磨高分回答结构；
4. 讨论完毕后说一句：*“帮我把整理好的笔记记回网页上”* —— Agent 自动调用 CLI 将正式答案写回数据库，你切回浏览器窗口时网页会**自动无感刷新最新笔记**并点亮为 **「已共创攻克」**！
5. **日常纠偏与高权限批量清洗**：若某条视频拆题不准、某个知识点想重做深度分析、或想大批量归并分类标签，直接吩咐 Agent 即可——支持按源作品一键清空重提（`iskill source purge`）、单知识点原位覆盖重分析，以及允许 Agent 在 `scripts/ops/` 下编写受保护的批处理脚本（自动保护已共创答案，且被 `.gitignore` 忽略不污染仓库）。

---

## 🚀 快速安装与恢复

环境要求：**Python 3.12+**、**Node.js 20+（推荐 `pnpm`）**、本地 Chrome 或 Edge 浏览器。

```powershell
# 1. 克隆仓库与开源抖音下载内核
git clone https://github.com/Savlgoodman/interviewskills.git
cd interviewskills
git clone --depth 1 https://github.com/JoeanAmier/TikTokDownloader.git vendor/TikTokDownloader

# 2. 安装 Python 包（注册 `iskill` CLI）与构建前端
pip install curl_cffi aiofiles aiosqlite lxml emoji openpyxl pyperclip
pip install -e .
cd web && pnpm install && pnpm run build && cd ..

# 3. 从仓库自带的 Git JSON 快照一键恢复本地 SQLite 数据库（不含音视频大文件）
python scripts/restore_snapshot.py

# 4. 启动本地 Web 服务（访问 http://127.0.0.1:8765）
.\start.ps1
```

---

## 🛠️ `iskill` CLI 命令速查

```powershell
iskill auth login                                       # 启动可见浏览器扫码登录抖音
iskill auth status                                      # 检查登录态与签名凭证
iskill auth collections                                 # 查看账号下所有收藏夹及作品数
iskill auth set-password "你的密码"                     # 【可选】设置密码并开启 Web/PWA 单密码访问门禁
iskill auth disable-password                            # 关闭密码门禁（恢复默认免密直连）
iskill auth enable-password                             # 重新开启已配置的密码门禁
iskill auth password-status                             # 查看当前门禁开关状态

iskill sync --collection "面试"                         # 增量同步指定收藏夹（只增不删，超量自动预警）
iskill sync --default-collection --limit 30             # 无专项夹时，同步默认全部收藏最近 30 条
iskill source add "https://www.douyin.com/note/..."     # 通过抖音 URL / 短链 / 分享口令主动添加来源

iskill question stats                                   # 查看真题/知识点/公司/分类统计
iskill question tags --type question --limit 30         # 统计高频考点词条 Top 榜（支持按公司/分类过滤）
iskill question random --company "字节跳动"              # 在筛选范围内随机抽取一道真题自测
iskill question list --type question --tag "MCP"        # 按公司 / 分类 / 高频考点词条精确筛选题目
iskill question list --type knowledge                   # 查看全部结构化面试知识点
iskill question show <id>                               # 查看单条完整详情
iskill question update <id> --type knowledge            # 单题纠偏（支持真题 <-> 知识点安全互转）
iskill question delete 101 105-108                      # 批量/区间删除题目（自动保护已写正式答案的真题）
iskill source purge <aweme_id> --reset                  # 清空某条视频/图文的关联题目并重置为 pending 待重提
iskill answer save <id> --answer-file ans.md            # 【讨论确认后】将共创笔记写回网页数据库

iskill snapshot export                                  # 导出 SQLite -> data/snapshots/*.json 随 Git 同步
iskill snapshot restore                                 # 从 JSON 快照恢复 SQLite（详见 docs/data-sync-and-backup.md）
iskill serve --port 8765                                # 启动本地 API + Web 知识库工作台
```

---

## 📁 项目目录结构

```text
interviewskills/
├── AGENTS.md                        # AI Agent 协作最高行为准则与双轨提取/共创 SOP
├── README.md                        # 项目总览与 5 步人机互联用法说明
├── docs/
│   ├── getting-started.md           # 初始化上手、收藏夹预警与非技术内容甄别完整指南
│   └── data-sync-and-backup.md      # SQLite <-> Git JSON 快照同步与恢复手册
├── scripts/
│   ├── ops/                         # [Git 忽略，仅保留 _template.py] Agent 临时自写高权限批处理脚本目录
│   ├── export_snapshot.py           # 导出 SQLite 数据至 data/snapshots/
│   ├── restore_snapshot.py          # 从快照恢复 SQLite 并按需(经用户同意)补全本地媒体
│   └── probe_douyin_collection.py   # 可见浏览器登录与收藏夹探针脚本
├── data/
│   ├── snapshots/                   # [纳入 Git 同步] 结构化 JSON 快照 (sources / questions / manifest)
│   ├── interview.db                 # [Git 忽略] 本地 SQLite 主数据库
│   └── raw/                         # [Git 忽略] 本地无水印图集、长文与视频归档
├── iskill/                          # Python 核心包 (cli / db / models / douyin_sync / snapshot / server)
├── web/                             # React 19 + Vite + TailwindCSS v4 三栏可调宽双主题前端
├── vendor/TikTokDownloader/         # [Git 忽略] 开源抖音签名与采集内核
└── start.ps1                        # Windows 一键启动服务脚本
```
