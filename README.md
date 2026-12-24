# InterviewSkills — 抖音「面试」收藏夹 × 多模态 Agent 共创面试知识库

**InterviewSkills** 是一个面向个人技术求职与持续学习的 **“抖音收藏夹增量采集 + 多模态 AI 客观提取 + 人机共创面试解析 + 三栏可调宽 Web 工作台”** 知识工程项目。

它旨在解决刷抖音收藏面经时的三大痛点：
1. **收藏即吃灰、过期即丢失**：散落在几十张图集、抖音长文与视频里的面经无法按公司/考点检索，且随时可能因原作者删帖失效；
2. **真题需要深度思考，而非 AI 无脑灌水八股**：面对真实的**面试真题**，Agent 只做“脏活累活”（识图拆题、标注公司/轮次/日期/原图页码、折叠摘录原帖参考），**严禁提取阶段代写答案**，必须留白等你我一起讨论推敲后才落库；
3. **知识点视频耗时费力，需要直接结构化直读**：面对技术解析、架构科普与反问式教学视频（**面试知识点**），无需讨论留白，Agent 直接下载无水印原视频并通过**画面抽帧 + 完整语音字幕**多模态提炼为详实的 Markdown 技术笔记，开箱即读并配右侧本地视频回看。

---

## 📚 核心必读文档导航

在开始使用或让任何 AI Agent 参与协作前，请优先阅读以下两份核心文档：

1. **[AGENTS.md — AI Agent 协作规范与双轨提取 SOP](AGENTS.md)**
   - **所有接入本仓库的 AI Agent 必须遵守的最高准则**：包含「面试真题留白共创 (`question`)」vs「面试知识点直接结构化 (`knowledge`)」的严格边界、反问式科普标题（如“面试官：xxx？”）防误判指南、增量同步工作流与苏格拉底式共创讨论流程。
2. **[docs/data-sync-and-backup.md — SQLite 数据提取、Git JSON 快照同步与恢复手册](docs/data-sync-and-backup.md)**
   - 详解如何通过 `scripts/export_snapshot.py` 与 `scripts/restore_snapshot.py` 将 SQLite 数据导出为 `data/snapshots/*.json` 随 Git 跨端同步备份（不同步图片与视频大文件，恢复后经用户确认再按需本地拉取）。

---

## ✨ 功能特性一览

- **增量同步 & 主动 URL 添源（严格只增不删）**
  - 底层桥接开源引擎 [`JoeanAmier/TikTokDownloader`](https://github.com/JoeanAmier/TikTokDownloader)（纯 Python `a_bogus` / `websign` 签名）+ Playwright 本地持久化浏览器扫码登录态；
  - 支持 `iskill sync --collection "面试"` 秒级增量同步收藏夹（支持图集、抖音长文 Markdown `article_info`、无水印 `.mp4` 视频）；
  - 支持 `iskill source add "<抖音URL / modal_id链接 / v.douyin.com短链 / App分享口令>"` 或网页端一键添加任意抖音作品；
  - **永久防过期保护**：同步严格只增不删，远端作品过期或取消收藏绝不删除或覆盖本地已存数据。
- **代码级双轨防越界模型（Pydantic + SQLite）**
  - **面试真题 (`question`)**：Schema 物理拦截答案字段，`my_answer` 初始强制为 `NULL`（待共创讨论），原帖博主自带回答独立存放于折叠的 `author_reference`（仅作参考）；
  - **面试知识点 (`knowledge`)**：多模态读取图集或视频（`frames` + `transcript`）直接输出完整结构化 Markdown 技术文档。
- **现代化三栏可调宽双主题 Web 工作台（React 19 + TailwindCSS v4 + FastAPI）**
  - **浅色 / 深色双主题**一键切换；
  - **100vh 锁定视口 · 左中右三栏各自内部独立滚动**（彻底告别整页瀑布屏），栏间配有**可拖拽调宽把手**（双击恢复默认比例），顶部三张统计/胶囊筛选/搜索工具卡均支持独立与一键折叠；
  - **高性能按需懒加载**：目录列表仅拉取轻量摘要，点击单条才按需请求正文；「收藏源归档」采用 `IntersectionObserver` 视口图片懒加载 + 滚动分批挂载，丝滑不卡顿；
  - **左题中解右原图自动定位**：点选任意真题自动跳转到原帖图集对应的第 N 张图片（支持全屏放大），知识点右侧直接内嵌本地无水印视频播放器。

---

## 🚀 快速开始

### 1. 环境准备与安装

环境要求：**Python 3.12+**、**Node.js 20+（推荐安装 `pnpm`）**、本地已安装 Chrome 或 Edge 浏览器。

```powershell
# 1. 克隆本项目
git clone https://github.com/Savlgoodman/interviewskills.git
cd interviewskills

# 2. 克隆开源抖音下载引擎至 vendor/ 目录
git clone --depth 1 https://github.com/JoeanAmier/TikTokDownloader.git vendor/TikTokDownloader

# 3. 安装 Python 核心包与依赖（注册 `iskill` 命令）
pip install curl_cffi aiofiles aiosqlite lxml emoji openpyxl pyperclip
pip install -e .

# 4. 安装前端依赖并构建生产静态包
cd web
pnpm install
pnpm run build
cd ..
```

### 2. 从 Git 快照一键恢复现有知识库（推荐新环境首步执行）

仓库 `data/snapshots/` 中已随 Git 同步了最新的结构化题库与知识点快照：

```powershell
# 将 JSON 快照恢复到本地 data/interview.db（默认不自动下载图片/视频）
python scripts/restore_snapshot.py

# 如需在登录后补下本地图片与视频（会交互询问征得你的同意）：
iskill auth login
python scripts/restore_snapshot.py --download-media
```

### 3. 启动本地 Web 知识库工作台

```powershell
iskill serve --port 8765
# 或直接运行 PowerShell 启动脚本：
.\start.ps1
```

打开浏览器访问 👉 **`http://127.0.0.1:8765`** 即可使用！

---

## 🛠️ 常用 CLI 命令速查（`iskill`）

```powershell
# 登录态与收藏夹查看
iskill auth login                                       # 启动可见浏览器扫码登录抖音（持久化保存在 .auth/）
iskill auth status                                      # 查看当前登录态与签名凭证
iskill auth collections                                 # 查看账号下所有收藏夹及作品总数

# 收藏夹增量同步 & 抖音 URL 主动添加来源（严格只增不删）
iskill sync --collection "面试"                         # 增量同步「面试」收藏夹新增作品
iskill source add "https://www.douyin.com/note/..."     # 通过抖音 URL / 短链 / 分享口令主动添加信息源

# 题库与知识点查询及 CRUD
iskill question stats                                   # 查看真题/知识点/公司/技术栈全景统计
iskill question list --type question --company "字节跳动" # 筛选某公司的面试真题
iskill question list --type knowledge                   # 查看全部结构化面试知识点
iskill question show 539                                # 查看单条完整详情

# 人机共创答案保存（与 Agent 讨论确认后调用）
iskill answer save <id> --answer-file ans.md --status done

# Git JSON 快照导出与恢复（详见 docs/data-sync-and-backup.md）
iskill snapshot export                                  # 导出 SQLite -> data/snapshots/*.json
iskill snapshot restore                                 # 从 data/snapshots/*.json 恢复至 SQLite
```

---

## 📁 项目目录结构

```text
interviewskills/
├── AGENTS.md                        # AI Agent 协作最高行为准则与双轨 SOP
├── README.md                        # 项目总览与快速上手文档
├── docs/
│   └── data-sync-and-backup.md      # SQLite <-> Git JSON 快照同步与恢复手册
├── scripts/
│   ├── export_snapshot.py           # 独立脚本：导出 SQLite 数据至 data/snapshots/
│   ├── restore_snapshot.py          # 独立脚本：从快照恢复 SQLite 并按需(经用户同意)补全媒体
│   └── probe_douyin_collection.py   # 可见浏览器登录与收藏夹被动探针脚本
├── data/
│   ├── snapshots/                   # [纳入 Git 同步] 结构化 JSON 快照 (sources / questions / manifest)
│   ├── interview.db                 # [Git 忽略] 本地 SQLite 主数据库
│   └── raw/                         # [Git 忽略] 本地无水印图集、长文与视频归档
├── iskill/                          # Python 核心包 (cli / db / models / douyin_sync / snapshot / server)
├── web/                             # React + Vite + TailwindCSS 三栏可调宽双主题前端
├── vendor/TikTokDownloader/         # [Git 忽略] 开源抖音签名与采集内核
└── start.ps1                        # Windows 一键启动服务脚本
```
