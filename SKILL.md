---
name: prep-course-review
description: 大学课程期末复习准备工作流：收集课程资料（PPT、课程说明、考试大纲、往年试卷、评课社区/课程主页，引导用户登录后由 AI 自动搜集）→ 用并行子智能体生成 ai阅读 版 Markdown（课件逐页切片+渲染图；试卷内嵌答案/校勘/图示转写，有官方答案时答案另存独立 md；大纲）并由独立子智能体审查 → 按「数理逻辑与图论」风格撰写教学 HTML 课件（以考试大纲为范围、按 PPT 顺序、穿插例题与真题、大量 SVG 图、难点配交互小模块）→ 无官方答案的试卷在课程 HTML 做完后询问用户，同意后每卷一子智能体按步骤给分制作标答 HTML（画图有助理解必须画 SVG）+ ai阅读 md 并独立审查 → 统计各章分值占比更新 index 导航按钮旁徽标 → 询问用户后草拟或合并 AGENTS.md（背景/现状/路由/回答流程）。Use when starting exam review for a new course, importing course materials, building ai阅读 markdown, writing 课件HTML teaching pages, making past-paper answer pages, or drafting/merging AGENTS.md.
---

# 课程期末复习准备工作流（prep-course-review）

把一门课的期末复习从零搭好：资料收集 → ai阅读（AI 速查版 md）→ 教学 HTML 课件 →（可选）往年试卷标答 HTML+md 与分值占比徽标 → AGENTS.md。
每阶段结束向用户汇报进展，再进入下一阶段。

## 目录约定（工作区）

```
<工作区>/
├── <科目>/                 # 每门课一个文件夹
│   ├── ppt/                # 课件源文件（PDF/PPT/DOCX）
│   ├── 试卷/               # 往年真题 PDF（含答案版优先）+ 自产 <卷名>（答案）.html
│   ├── 资料/               # 评课社区整理与附件、教学主页资料、考试大纲等
│   ├── ai阅读/             # 【派生】AI 速查版 md + 图片页 + README（脚本+子智能体生成，不手改）
│   └── 课件HTML/           # 【派生】自制教学 HTML（index.html + 第X章.html + 进度）
├── tem/<科目>/             # 临时文件：SPEC、raw、审计输出、截图（一律放这里，不散落）
└── tools/                  # 可复用的跨科目脚本
```

## 阶段 1 · 收集课程信息
详细手册：`references/collection.md`

1. 先问用户：课程名、教师/学期、考试时间与形式（闭卷？可带 A4 小抄？题型）、已有资料在哪、有没有评课社区/课程主页链接、有没有考试大纲。缺什么就说明后果（如没有大纲 → 后续 HTML 范围以 PPT 为准）。
2. 让用户在浏览器里自行登录需要登录的网站（评课社区 icourse.club、课程主页/教学主页、云盘），登录完成后由 AI 接管页面自动搜集并下载：
   - 课件 → `<科目>/ppt/`；往年试卷 → `<科目>/试卷/`
   - 评课社区点评与附件（复习练习题、小抄、模拟卷）、教学主页资料（练习题+答案、讲解视频、大纲）→ `<科目>/资料/`
3. 整理出 `资料/评课社区_<教师>_<课程>_考试信息整理.md`（只提炼事实：考试形式、题型与命题规律、复习建议、资料清单、外部资源；每条关键事实标点评编号）；点评原文存 `资料/评课社区/评课原文.md`；大纲/课程说明 docx→md 用 `scripts/docx_to_md.py`。
4. 安全红线：不向用户索要密码，不把凭据写入任何文件；登录（含扫码/验证码）永远由用户自己在浏览器完成。
5. 汇报：已收集清单 + 仍缺的资料。

## 阶段 2 · 生成 ai阅读 版（`.md`）
详细规范、子智能体提示词：`references/ai-reading.md`

1. 准备页图与 raw 文本：改 `scripts/prep_pages.py` 顶部配置（源目录/输出目录/raw 目录/短名规则），对 `ppt/` 和 `试卷/` 各跑一遍 → `图片页/<短名>/pNN.png`、`tem/<科目>/raw/<短名>.txt`、对照表 `_mapping.md`。
2. 写 `tem/<科目>/ai_read_SPEC.md`：文件对照表（源文件 | 输出 md | 图片目录 | 页数）+ 课件/试卷 md 规范 + 子智能体回报要求；让起草与审阅子智能体都先读它。
3. **并行起草**：每个源文件（一份 PPT、一份试卷）一个子智能体，一次性同时派出（文件多时分批）；提示词必须自包含（子智能体看不到当前对话）：源文件/输出路径、PNG 目录（ground truth，用 Read 逐页看图）、raw txt（仅打字辅助）、页数、短名、回报格式。
   - 试卷**有官方答案**：试卷 md 内嵌 `**答案**`/`**解析**`，同时把答案本身另存为独立文件 `ai阅读/试卷/<卷名>（答案）.md`（逐题答案 + 步骤分 + 解析 + 图示转写）。
   - 试卷**没有官方答案**：试卷 md 只写题目 + 校勘 + 图示转写，**不写答案**，在 SPEC / README 标记「无官方答案」，留到阶段 3 收尾时询问用户是否补标答。
4. **独立审查**：全部写完后，每个 md 派一个**只读、不得修改文件**的审查子智能体，逐页对照 PNG 按清单核对，输出 `VERDICT: PASS` 或 `NEEDS_FIX` + 必改/可选问题（落到 `第 N 页`）。主智能体逐条落实必改并复核。
5. 跑 `scripts/check_ai_md.py`（改顶部常量）至 `TOTAL_ISSUES 0`；写 `ai阅读/README.md` 索引（课件/试卷/答案/大纲表 + 重新生成说明，标注哪些试卷无答案）。
6. 汇报：份数、页数、审查结论、仍存疑的页、无答案试卷清单。

## 阶段 3 · 撰写教学 HTML 课件
详细规范：`references/html-courseware.md`；模板：`assets/template.html`

风格参照「数理逻辑与图论」课件HTML：**取代 PPT 的教学网页**（不是复习宝典），按老师讲课顺序讲解考点，配内联 SVG 图，真题/例题就地完整讲解，易错点黄色框就近提醒。

1. **范围与顺序**：以考试大纲/复习纲要/考试范围为准；没有大纲就以 PPT 内容为准。顺序按 PPT。大纲不列且往年真题不考的细节删掉或压成一句（真题×纲要裁剪）。
2. **主智能体先备课**：
   - 章节划分 + 每章考点 / 必收真题（年份题号·分值）/ 最少配图数 → `课件HTML/CHECKLIST.md` + `tem/<科目>/html/SPEC.md` + `_进度.md`；
   - 从 `assets/template.html` 复制模板并替换课程名；把 `audit_html.js`、`tagcheck.js`、`shot.js` 复制到 `tem/<科目>/html/` 并改顶部常量（课程名、课件目录、Edge 路径按需）；
   - 建 `index.html`（只放各章入口，可加真题分值占比徽标）。
3. **并行起草**：一章（或一组章）一个子智能体，提示词自包含（SPEC/模板/源 md 路径/真题清单/最少图数/审计命令/回报格式）。页面要求：
   - 按知识点分节（`section.sec`，删去 PPT 的无关铺垫与重复页）；代表例题 + 往年真题做成 `details.qa` 就近完整讲解（结论→依据→步骤→结论）；
   - 重点概念配**内联 SVG 图**（`figure.fig`，编号 图 X-N，正文引用）；**难以理解的做 HTML 交互小模块**（`.tool`，按钮/滑块/下拉分步演示 + 状态显示 + SVG 高亮），形象解释；
   - 易错点 `.warnbox` 紧跟知识点；`.tip`/`.hint`/`.why` 辅助；禁止 `前置/直觉/自测/真题一览/了解区/独立易错点节` 等板块；
   - Unicode 数学（`<span class="f">`、`<div class="eq">`），禁止 `$...$`/LaTeX；单文件离线、无外部引用。
4. **自检与独立审查**：起草者自跑 `node audit_html.js <file>`、`tagcheck.js`、`shot.js` 并 Read 截图目视；再派独立只读审查子智能体重算数学、逐题核对真题答案、检查 SVG 与结论表述；主智能体落实修正，复跑审计（consoleErrors=[]、桌面/390px 无横向溢出、clippedText=[]、svgTextOverlaps=[]、无坏锚点）。
5. 低分值章可向用户提议改写为「考前结论版」（按考法而非 PPT 重组）。
6. **收尾 A · 无答案试卷补标答（仅当有没有官方答案的试卷）**：先问用户「有 N 套试卷没有官方答案，要不要制作标答？」不同意就跳过。同意 → 按 `references/exam-answers.md`：
   - 一套卷子一个子智能体（并行），**按步骤给分**产出两个文件：
     - `<科目>/试卷/<卷名>（答案）.html`（给用户读；题干+标答对照；每步带 `（n）` 步骤分徽标、合计=题分；**画图能辅助理解就必须画内联 SVG**）
     - `<科目>/ai阅读/试卷/<卷名>（答案）.md`（ai阅读版答案）
   - 回填 `ai阅读/试卷/<卷名>.md` 的 `**答案**`/`**解析**`；
   - 每卷一个**只读独立审查子智能体**（重算答案、核步骤分合计=题分、卷面总分核对、检查图与备注）→ 主智能体落实必改 → 跑 `audit_html.js`（给绝对路径）、`tagcheck.js`、`shot.js` 目视。
7. **收尾 B · 各章分值占比徽标**：统计每套往年试卷各题分值→所属章节（`tem/<科目>/score_map.md`：年份 | 题号 | 分值 | 章节），算每章合计与百分比 → 更新 `课件HTML/index.html`：每个章节 entry 的「进入 →」按钮旁加 `.share` 徽标（如 `<b>14.6%</b><small>近五年分值</small>`，`title` 放分年明细），header 写明口径（统计了哪些年份、合计多少分、补编/选做/改分等例外）→ 复跑 `audit_html.js` 校验 index。

## 阶段 4 · 草拟 / 合并 AGENTS.md
详细模板与合并规则：`references/agents-md.md`

1. **先问用户**：「要不要把现状与约定写进 AGENTS.md？」用户不同意就停。
2. 已有 AGENTS.md → **合并**：读原文，保留既有内容与措辞，只更新目录约定/现状/路由表/回答流程，不删无关科目和旧约定。没有 → **新建**，包含：
   - **用户/背景**：用户身份、当前任务、考试时间表（按考试时间排序优先级）；
   - **现状**：已完成产物（ai阅读 覆盖、课件HTML 章节、标答与分值占比、资料清单、未完成项）；
   - **路由表**：主题/关键词 → 章节 → ai阅读课件 / 试卷 / 教学HTML 的映射表；
   - **回答流程**：
     - 能直接解决的问题（解释某个名词、解答某道题这类死命题）→ 直接思考并回答；
     - 可能涉及定义冲突的（符号定义、记号约定、卷面口径等）→ 先按路由表查阅对应章节内容核对本课口径，再系统回答（先定义/记号，再推导，最后结论）。
3. 写完 Read 一遍给用户确认。

## 环境备忘

- Windows 上用 Anaconda Python 跑 `pymupdf` / `python-docx`（缺库直接 `pip install`）。
- **配置写成脚本顶部常量**（不用命令行参数）；换课时只改配置块。
- 无头 Edge 默认 `C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe`（`audit_html.js` / `shot.js` 支持 `EDGE_PATH` 环境变量覆盖）；`file:///` URL 用正斜杠 + 唯一调试端口 + 独立 profile。
- 审计标答 HTML 时 `audit_html.js` 直接传**绝对路径**（其 `COURSE_HTML_ROOT` 默认指向 `课件HTML`）。
- 子智能体并行用 Agent 工具；每个子智能体的提示词必须自包含。

## 资源

- `scripts/prep_pages.py` — PDF → 整页 PNG + raw 文本 + 对照表
- `scripts/check_ai_md.py` — 课件 md 结构检查
- `scripts/docx_to_md.py` — 大纲/课程说明 docx → md
- `scripts/audit_html.js` — 无头 Edge 审计（console 报错 / 横向溢出 / SVG 文字重叠与裁切 / 坏锚点 / 外部引用）
- `scripts/tagcheck.js` — HTML 标签平衡检查
- `scripts/shot.js` — 整页与逐 SVG 截图
- `assets/template.html` — 教学 HTML 模板（来自「数理逻辑与图论」课件HTML）
- `assets/answer_template.html` — 往年试卷标答 HTML 模板（步骤分徽标 / 备注 / 图）
- `references/collection.md` — 阶段 1 手册
- `references/ai-reading.md` — 阶段 2 规范 + 子智能体提示词
- `references/html-courseware.md` — 阶段 3 规范
- `references/exam-answers.md` — 无官方答案试卷的标答 HTML+md 规范与审查、分值占比徽标
- `references/agents-md.md` — 阶段 4 模板与合并规则
