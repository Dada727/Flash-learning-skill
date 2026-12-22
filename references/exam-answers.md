# 阶段 3 收尾 · 无答案试卷标答 + 各章分值占比徽标

## 1. 触发与询问顺序

- 阶段 2 的 `ai阅读` 里若**有试卷没有官方答案**，记下清单；等阶段 3 课程 HTML 各章完成后，**先问用户**：「有 N 套往年试卷没有官方答案，要不要制作标答（HTML + ai阅读 md）？」
- 用户不同意 → 跳过标答，只做第 4 节「分值占比徽标」（分值可直接从题目 md 的题头取）。
- 用户同意 → 按下文制作；一套卷子一个子智能体并行起草，再每卷一**只读独立审查子智能体**，主智能体落实必改。

## 2. 产物

| 位置 | 内容 |
| --- | --- |
| `<科目>/试卷/<卷名>（答案）.html` | 卷面标答页（给用户读）= 题干与标答两列对照 + 步骤分 + 备注 + SVG 图 |
| `<科目>/ai阅读/试卷/<卷名>（答案）.md` | ai阅读 版答案（逐题答案/解析/步骤分/备注/图示转写） |
| `<科目>/ai阅读/试卷/<卷名>.md` | 回填 `**答案**`/`**解析**`（与答案 md 一致） |
| `<科目>/ai阅读/README.md` | 更新试卷表说明（有答案） |

## 3. 标答 HTML 规范

模板：`assets/answer_template.html`（样式取自「数理逻辑与图论」`试卷/<年>（答案）.html`）。单文件、离线、UTF-8。

### 结构

```html
<header class="hero">
  <div class="kicker">〈课程名〉 · 期末考试真题</div>
  <h1>〈卷名〉 · 试卷答案与解析</h1>
  <p>原卷：<code>试卷/〈卷名〉.pdf</code> ｜ 满分 100 分（题型分值构成）｜ 黑色为标准作答；行末（n）为步骤分；灰色小字为备注。</p>
  <div class="legend"><span><span class="sw pt"></span>步骤分徽标（n）= n 分</span><span><span class="sw memo"></span>备注：易错点 / 替代解法 / 校验 / 题面说明</span></div>
</header>

<section class="sec">
  <h2><span class="num">一</span>选择题（多选题）<span class="pts">4×3 = 12 分</span></h2>
  <div class="q">
    <div class="qmain">   <!-- 左列：题干 -->
      <div class="qh"><span class="qno">1(a)</span><span class="qt">题型/考点短名</span><span class="qpts">3 分</span></div>
      <div class="qstem">…题干…<div class="qopt"><b>(A)</b><span>…</span></div></div>
    </div>
    <div class="qans">   <!-- 右列：答案 -->
      <div class="ans">答案：A、D</div>
      <ul>…逐项说明（<span class="ok">✓</span>/<span class="bad">✗</span>）…</ul>
      <div class="step"><div class="stxt">第 1 步…</div><div class="spt">（1）</div></div>
      <div class="spsum">步骤分合计：6 分</div>
      <p class="memo"><b>备注：</b>…</p>
    </div>
  </div>
</section>
```

- 每个大题一个 `<section class="sec">`，`<h2>` 用 `<span class="pts">` 写满分构成。
- 每题 `.q` 两列：`.qmain` 题干（`.qh`：`.qno` 题号 / `.qt` 考点 / `.qpts` 分值；`.qstem` 题干，选项 `.qopt`，小问 `.qsub`，公式 `.qeq`，表格 `.tblwrap > table.tbl`）；`.qans` 答案与解析。
- **选择/填空/判断**：`<div class="ans">答案：…</div>` 加要点的 `ul/li`；选择题逐项标 `.ok`（✓）/`.bad`（✗）。
- **计算/证明/简答**：每一步一个 `<div class="step"><div class="stxt">…</div><div class="spt">（n）</div></div>`，`（n）` = 该步得分；**按步骤给分**，每步只写一个可得分动作（结论→依据→步骤→结论）；最后一步收尾（`▌`）；末尾 `<div class="spsum">步骤分合计：N 分</div>`，**合计必须等于该题分值**。
- **备注** `<p class="memo"><b>备注：</b>…</p>`：易错点、替代解法、校验（如 Python 穷举）、题面说明/校勘；卷面缺陷不改题面，在备注说明。
- **图（硬要求）**：凡「画图能辅助理解」的题（图/树/集合文氏图/波形/Gantt/内存布局/页表/地址转换/RAG/状态机/协议时序/对比表等）**必须画内联 SVG**：`<figure class="fig"><svg id="fX1" viewBox="0 0 620 300" role="img" aria-label="…">…</svg><figcaption>图 X-1　说明</figcaption></figure>`；编号按卷连续，正文用「图 X-N」引用；SVG 规范同教学 HTML（`<defs><marker>` 箭头、配色、**SVG 内 id 带本图唯一前缀**、文字不重叠不出框、不引用外部图片/PNG）。
- 数学：`<span class="m">…</span>`（斜体）、`<sub>/<sup>`、`<span class="ov">` 上划线、`.eq` 独立公式；**禁止 `$...$` 与 LaTeX 命令**。
- 单文件、离线；无 `http(s)://`、`<link>`、`<script src>`、`<img>`、MathJax。可选内联脚本（模板自带 `.qmain.stick` 吸附增强）。
- 题干/题号/分值必须与 `ai阅读/试卷/<卷名>.md` 一致（含 `### 校勘` 的修正口径）。

### 子智能体提示词（每卷一个，自包含，并行派出）

```
你是「〈课程〉〈卷名〉」标答起草子智能体（只写 2 个文件：答案 HTML 与答案 md）。
先 Read：课程 SPEC <tem/课程/html/SPEC.md>、标答模板 <assets/answer_template.html>、
题目 md <ai阅读/试卷/卷名.md>、卷面 PNG 目录 <ai阅读/试卷/图片页/卷名/>（题干/图/分值对不上时看原图）。
要求：
1. 写 <科目>/试卷/<卷名>（答案）.html（按模板的类与结构）：左题干右标答；
   选择/填空/判断给答案+逐项说明；计算/证明分步写，每步一个 .step（.stxt + .spt 步骤分（n）），
   .spsum 合计 = 该题分值；.memo 写易错/替代解法/校验/校勘。
2. 按步骤给分：步骤分合理、能对照卷面；每步一件事。
3. 凡画图能辅助理解必须画内联 SVG（figure.fig + figcaption，编号 图 X-N），不得引用外部图片。
4. 写 <ai阅读>/试卷/<卷名>（答案）.md：逐题 题号（分值）→ **答案** → **解析**（分步标（n））→ 步骤分合计 → **备注** → 图示转写；与 HTML 内容一致。
5. 自检：node <audit_html.js 绝对路径> <答案html 绝对路径>；node <tagcheck.js 绝对路径> <答案html 绝对路径>；
   确保 consoleErrors=[]、desktop/mobile hOverflow=0、clippedText=[]、svgTextOverlaps=[]、badRefs=[]、无 $/LaTeX 残留。
回报（≤200 字）：文件路径、题数、各题步骤分合计与卷面总分核对、图数、审计结果、存疑点。
```

### 独立审查（每卷一个只读子智能体）

```
你是独立审查子智能体（只读，不得修改任何文件）。
审查：<答案 HTML 绝对路径>、<答案 md 绝对路径>；题目与校勘：<ai阅读/试卷/卷名.md>；卷面图：<图片页/卷名/>。
逐项检查：
1. 独立重算每道题：选择逐项对错、填空答案、计算/证明每一步的数学正确性；与原卷题目一致（含校勘）。
2. 步骤分：每步的（n）合理；每卷 .spsum 合计 == 该题分值；全卷题分之和 == 卷面满分。
3. 图：SVG 的标注/数值与题干一致、图注清楚、确实有图（该画图的题不得只有文字）。
4. 备注：校验/替代解法/易错点正确，无错引。
5. 覆盖：无漏题、无重复、题号与分值对应。
输出：`VERDICT: PASS` 或 `NEEDS_FIX`；问题清单每条 `题号：问题｜一句证据`，分 `必改` / `可选`。
```

- 主智能体汇总 NEEDS_FIX，逐条落实 → 复跑 audit/tagcheck/shot（Read 截图目视）→ 必要时二次审阅。
- 回填：把 `ai阅读/试卷/<卷名>.md` 每题补上 `**答案**`/`**解析**`（与答案 md 一致）；更新 `ai阅读/README.md` 与 `_进度.md`。

## 4. 各章分值占比徽标（更新 `课件HTML/index.html`）

在阶段 3 各章完成后（无论是否做了标答）执行；数据取自各试卷 md 的题头分值。

1. 建 `tem/<科目>/score_map.md`：`年份 | 题号 | 分值 | 章节 | 依据`，逐卷一题一行；每题归一章（跨章按主考点归章并注明）。
2. 汇总每章各年得分、合计、百分比（保留一位小数）；口径示例：`近五年（20/21/22/24/25 秋，卷面合计 500 分）累计 73 分：20秋 15 · 21秋 12 · 22秋 15 · 24秋 16 · 25秋 15`。例外（补编、选做未计入、改分）在 header 说明。
3. `index.html` 每个 entry 的 `.right` 里、「进入 →」按钮（`.go`）右侧加徽标（复制 MLGT 的 index.html / 模板写法）：

```html
<span class="share" title="近五年真题（20/21/22/24/25 秋，卷面合计 500 分）累计 73 分：20秋 15 · 21秋 12 · …"><b>14.6%</b><small>近五年分值</small></span>
```

4. 在 index 的 header `<p>` 补口径说明（统计年份、合计分、例外）。
5. 复跑 `audit_html.js index.html`（0 溢出、无坏锚点）+ `shot.js` 目视（桌面/移动端徽标换行正常）；更新 `_进度.md`。
6. （可选）章页 hero kicker 旁同款徽标（MLGT 有）；默认只做导航页按钮旁。

## 5. 完成标准

- [ ] 无答案试卷：每卷 `试卷/<卷名>（答案）.html` + `ai阅读/试卷/<卷名>（答案）.md`；只读审查 PASS；audit/tagcheck 通过；步骤分/满分核对一致
- [ ] 试卷 md 答案回填、README 更新
- [ ] `index.html` 每章占比徽标 + header 口径；占比合计 ≈ 100%；audit 通过
