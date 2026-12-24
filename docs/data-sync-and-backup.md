# 数据提取、Git JSON 快照同步与恢复指导手册

本文档说明 **InterviewSkills** 如何将本地 `SQLite`（`data/interview.db`）中的高价值结构化知识资产提取为纯文本 `JSON` 快照进行 **Git 版本控制与多端同步**，以及如何在新环境或数据回滚时安全恢复数据库并**在征得用户同意后**按需补全本地图片与视频。

---

## 一、 为什么采用「SQLite 本地运行 + JSON 快照随 Git 同步」？

1. **避免二进制污染 Git 仓库**：
   - `data/interview.db` 是二进制 SQLite 文件，直接提交 Git 无法做行级 `git diff`，多人/多设备合并极易冲突。
   - `data/raw/<aweme_id>/` 中存放着高清无水印图集与数十兆的 `.mp4` 原视频，体量庞大（数百 MB 至数 GB），**绝不应上传至 GitHub**。
2. **结构化知识永久存档、可读可 Diff**：
   - 通过导出脚本将 `sources`（收藏源作品元数据、文案、长文正文与原链接）和 `questions`（全部面试真题、公司/轮次/日期标注、结构化知识点全文、以及你与 Agent 共创打磨的 `my_answer`）按主键确定性排序导出到 `data/snapshots/*.json`。
   - 每次同步新面经或与 Agent 讨论攻克几道真题后，导出一次快照即可在 `git diff` 中清晰审阅每一道题目的变更，并推送到 GitHub 云端永久备份（即便未来抖音原帖被博主删除或过期失效，已提取的题目、文案与知识正文也永不丢失！）。

---

## 二、 目录与 Git 追踪边界（`.gitignore` 策略）

| 路径 | 存储内容 | 是否纳入 Git 同步 | 说明 |
| :--- | :--- | :---: | :--- |
| **`data/snapshots/manifest.json`** | 快照导出时间、Schema 版本与真题/知识点计数清单 | ✅ **同步** | 快速核对快照版本与统计 |
| **`data/snapshots/sources.json`** | 所有抖音源作品的 `aweme_id`、链接、文案、长文正文与相对媒体清单（已脱敏去除本机绝对路径） | ✅ **同步** | 恢复源作品索引与后续媒体按需拉取的依据 |
| **`data/snapshots/questions.json`** | 全部面试真题（`question`）、结构化知识点（`knowledge`）、原帖参考与共创正式答案（`my_answer`） | ✅ **同步** | 核心知识资产，支持行级 `git diff` |
| `data/interview.db` | 本地高速查询使用的 SQLite 数据库文件 | ❌ 忽略 | 由快照一键恢复或日常运行生成 |
| `data/raw/<aweme_id>/` | 本地下载的无水印高清图片（`.jpg`/`.webp`）与视频（`.mp4`） | ❌ 忽略 | 体量大，仅存本地；新机器可在用户同意后自动重拉 |
| `.auth/` | 本地浏览器登录态与抖音 Cookie | ❌ **严格忽略** | 账号隐私凭证，严禁上传 Git |
| `vendor/TikTokDownloader/` | 第三方开源下载引擎源码 | ❌ 忽略 | 新机器按 README 执行 `git clone` 初始化 |

---

## 三、 日常提取存档（SQLite -> Git JSON 快照）

每当你完成了以下操作之一：
- 增量同步并让 Agent 用多模态提取了一批新面试题或新知识点；
- 与 Agent 讨论完若干道面试真题，调用了 `iskill answer save`（或在网页端保存了共创解析）；

请运行以下任一命令将最新 SQLite 数据导出至 `data/snapshots/`：

```bash
# 方式 1：直接运行独立导出脚本
python scripts/export_snapshot.py

# 方式 2：使用 iskill CLI 子命令
iskill snapshot export
```

导出完成后，即可像常规代码一样提交推送至 GitHub：

```bash
git status
git diff data/snapshots/
git add data/snapshots/
git commit -m "chore(data): update interview questions and knowledge snapshot"
git push
```

---

## 四、 数据恢复与媒体补全（Git JSON 快照 -> SQLite & 本地媒体）

当你克隆仓库到一台新电脑，或希望从 Git 历史版本恢复本地数据库时，请按以下步骤操作：

### 1. 仅恢复 SQLite 题库与知识点数据（零联网、秒级完成）

默认采用 **`merge`（幂等合并，只增不删）** 模式，不会误删你在本地刚刚新增但尚未导出的记录：

```bash
# 方式 1：独立恢复脚本（推荐）
python scripts/restore_snapshot.py

# 方式 2：iskill CLI 子命令
iskill snapshot restore
```

> 若希望**彻底清空**本地 `data/interview.db` 并严格按照 `data/snapshots/` 重建（例如回滚误操作），可使用 `replace` 模式（脚本会弹出二次确认提示）：
> ```bash
> python scripts/restore_snapshot.py --mode replace
> ```

恢复完成后，启动 `iskill serve --port 8765` 即可立即浏览全部 **面试真题、共创答案与结构化知识点全文**！

### 2. （可选，需经用户明确同意）通过抖音下载器自动补全本地图片与视频

由于 Git 不存储图片和 `.mp4` 视频，全新克隆的机器上 `data/raw/` 初始为空。恢复脚本会自动检测缺失媒体的作品数量并给出提示，**绝不会在未经你同意的情况下擅自联网下载**。

如果你希望在本地补齐原帖高清图集与视频以便在网页右侧对照查看：

1. 确保已克隆下载引擎并完成本地扫码登录：
   ```bash
   git clone --depth 1 https://github.com/JoeanAmier/TikTokDownloader.git vendor/TikTokDownloader
   iskill auth login
   ```
2. 运行带 `--download-media` 参数的恢复脚本，并在终端提示时输入 **`y`** 明确授权同意：
   ```bash
   # 补全全部缺失的无水印图片与视频（会交互询问确认）
   python scripts/restore_snapshot.py --download-media

   # 若只想补全图文与视频封面、跳过体积较大的 .mp4 视频文件：
   python scripts/restore_snapshot.py --download-media --no-include-video
   ```
3. **过期作品兜底机制**：如果抖音远端某条很久以前的作品已被原作者删除或失效，补全脚本会自动捕获并优雅跳过该作品的媒体下载，**绝不会覆盖或删除快照中已保存的题目、文案与知识笔记**。
