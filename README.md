# Flash-learning

一门课从零搭好期末复习的 Skill：搜集课程资料 → 生成 `ai阅读` 版 Markdown → 撰写教学 HTML 课件 →（可选）补往年试卷标答与分值占比 → 草拟/合并 `AGENTS.md`。

## 安装

把本仓库克隆为 skills 下的 `flash-learning` 文件夹（任选其一）：

- 用户级：`~/.qoder-cn/skills/flash-learning/`（Windows：`C:\Users\<你>\.qoder-cn\skills\flash-learning\`）
- 项目级：`<项目>/.qoder/skills/flash-learning/`

重启会话或 `/skills reload` 后，用 `/flash-learning` 调用。

## 用法

直接说「开始某门课的期末复习」，并告诉已有资料在哪即可。Skill 按四阶段推进，每阶段结束会向你汇报：

1. **收集课程信息**
   问清课程/考试信息（时间、形式、题型、有无大纲）；引导你在浏览器里自行登录评课社区（icourse.club）、课程主页/教学主页，再由 AI 接管页面自动搜集下载；整理出评课社区考试信息 md、大纲 md。
2. **ai阅读 版 Markdown**
   课件逐页切片成 md（每页附渲染 PNG、图示转写）；往年试卷逐页 md（内嵌答案/解析、`### 校勘`、`### 图示转写`；有官方答案时答案另存独立 md）；大纲 md。每个源文件一个子智能体并行起草，完成后每个文件一个只读子智能体独立审查，脚本做结构检查。
3. **教学 HTML 课件**
   仿「数理逻辑与图论」课件HTML 风格：以考试大纲为范围（无大纲则以 PPT 为准）、按 PPT 顺序、穿插代表例题与往年真题、大量内联 SVG 图、难以理解的知识点配交互小模块；按章并行起草、独立审查、无头浏览器审计。各章完成后：
   - 若有往年试卷没有官方答案，询问你是否制作标答 → 每套卷一个子智能体、按步骤给分产出 `<卷名>（答案）.html`（画图有助理解必须画图）+ `ai阅读` 答案 md → 独立审查；
   - 统计各章分值占比，写进 `index.html` 各章入口按钮旁（同数理逻辑与图论）。
4. **AGENTS.md**
   询问你是否写入现状与约定：已有则合并；没有则按 背景 / 现状 / 路由表 / 回答流程 新建——能直接解决的问题直接回答，可能涉及定义冲突（符号定义、记号约定等）的先按路由表查阅对应章节再系统回答。

## 仓库结构

| 路径 | 内容 |
| --- | --- |
| `SKILL.md` | 主流程与工作区目录约定 |
| `references/collection.md` | 阶段 1：资料清单、登录与抓取、整理 md 模板 |
| `references/ai-reading.md` | 阶段 2：课件/试卷 md 规范、子智能体提示词 |
| `references/html-courseware.md` | 阶段 3：教学 HTML 规范（SVG、交互小模块、审计） |
| `references/exam-answers.md` | 阶段 3 收尾：无答案试卷标答 HTML+md、分值占比徽标 |
| `references/agents-md.md` | 阶段 4：AGENTS.md 模板与合并规则 |
| `assets/template.html` | 教学 HTML 模板 |
| `assets/answer_template.html` | 试卷标答 HTML 模板 |
| `scripts/prep_pages.py` | PDF → 整页 PNG + raw 文本 + 对照表（配置在顶部常量） |
| `scripts/check_ai_md.py` | 课件 md 结构检查 |
| `scripts/docx_to_md.py` | 大纲/说明 docx → md |
| `scripts/audit_html.js` | 无头浏览器审计：console 报错 / 横向溢出 / SVG 文字重叠与裁切 / 坏锚点 / 外部引用 |
| `scripts/tagcheck.js` | HTML 标签平衡检查 |
| `scripts/shot.js` | 整页与逐 SVG 截图 |

## 环境要求

- Python 3 + `pymupdf`、`python-docx`
- Node.js + 无头 Edge/Chrome（`audit_html.js`、`shot.js` 可用 `EDGE_PATH` 覆盖浏览器路径）
- 浏览器自动化（评课社区 / 课程主页抓取）使用宿主提供的 browser-use / computer-use 能力
