# PaperFlow — 开源可视化科研论文工作流与门禁控制台

**PaperFlow** 是一个 100% 宽松开源协议（MIT / BSD / Apache-2.0，零 GPL/AGPL 依赖）的本地科研论文工程化控制台。它将论文写作从“零散文档 + 无状态提示词”升级为 **有严格先后顺序（Stage 0 → Stage 5）、有自动红绿灯门禁、有可插拔团队风格包、有可视化进度控制台** 的开源工程项目。

## 核心架构

- **状态机与门禁引擎（`backend/`，Python FastAPI + `pypdf` + `pypdfium2`）**：
  - `Stage 0 · 模板锁死`：校验目标会议/期刊官方 LaTeX `\documentclass`、单/双盲作者块合规性。
  - `Stage 1 · 文献破题`：扫描 `.bib` 规模、DOI/URL 可溯源率。
  - `Stage 2 · 视觉配图`：扫描正文引用图与莫兰迪纯矢量 SVG 资产，校验无 `<feDropShadow>` 违禁滤镜，并支持一键调本地 `inkscape.com` 导出纯矢量 PDF + 220 DPI PNG。
  - `Stage 3 · 实验记账`：校验三线表结构与重复测量/统计口径声明。
  - `Stage 4 · 双轨写作`：自动提取摘要双红线（字符硬上限 + 团队 180 词精炼目标）、各一级章篇幅分布、引言贡献陈述式去问号校验、图注/表注极简度（≤ 28 词）。
  - `Stage 5 · 投稿终审`：BibTeX 首次出现顺序与缺失/冗余核验、PDF 页数/100%字体嵌入/外链预检、合规 AI 声明检查，以及 `pypdfium2` 逐页缩略图目检。
- **可插拔科研风格包（`style-packs/`）**：
  - 内置 `orangeinno-ieee.json`（摘要 4 槽位 160 词公式、6 模块书写红线、莫兰迪纯矢量插画色板），任何团队只需新增一份 JSON 即可切换自家科研风格。
- **官方会议/期刊预设（`venue-presets/`）**：
  - 内置 `ieee-conference.json`、`acm-sigconf.json`、`springer-lncs.json`，新建论文项目时一键生成规范目录、`paper.manifest.json` 和官方模板骨架。

## 一键本地启动

```powershell
# 方式 1：使用一键启动脚本（同时起 8765 后端与 5178 前端）
powershell -ExecutionPolicy Bypass -File d:\paperflow\start.ps1

# 方式 2：分终端手动启动
cd d:\paperflow\backend; uv run uvicorn app.main:app --host 127.0.0.1 --port 8765 --reload
cd d:\paperflow\frontend; npm run dev
```

启动后访问：`http://127.0.0.1:5178`

## 开源许可证

本项目采用 **MIT License**，全部前后端依赖均经过宽松协议核查（MIT / Apache-2.0 / BSD-3-Clause / ISC）。
