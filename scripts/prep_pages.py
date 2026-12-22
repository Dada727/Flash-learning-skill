"""ai阅读 预处理：把源 PDF 逐页渲染成整页 PNG + 导出 raw 文本 + 对照表。

用法：改下面「配置」常量，然后 `python prep_pages.py`。
- 先对 ppt/ 跑一遍；再把 SRC_DIR 改成 试卷/、OUT_DIR 改成 ai阅读/试卷 跑第二遍。
- 输出：
  OUT_DIR/图片页/<短名>/pNN.png   （每页一张，已有则跳过）
  RAW_DIR/<短名>.txt              （pymupdf 抽的原始文本，仅作打字辅助）
  RAW_DIR/_mapping.md             （源文件 → 短名 → 页数 对照表，复制进 SPEC）
"""
import os
import re
import pymupdf

# ===================== 配置（每门课改这里）=====================
COURSE_DIR = r"D:\复习\操作系统"
SRC_DIR = os.path.join(COURSE_DIR, "ppt")            # 转试卷时改为 os.path.join(COURSE_DIR, "试卷")
OUT_DIR = os.path.join(COURSE_DIR, "ai阅读", "ppt")  # 转试卷时改为 os.path.join(COURSE_DIR, "ai阅读", "试卷")
RAW_DIR = os.path.join(os.path.dirname(COURSE_DIR), "tem", os.path.basename(COURSE_DIR), "raw")
ZOOM = 2.0  # 2.0 ≈ 144 DPI，保证图里公式/标注可读
# 源文件名 → 短名 的清理规则（按顺序删掉后缀，可自行增删）
STRIP_RE = [r"-中译版$", r"-\d{4}\.\d{2}\.\d{2}$"]
# =============================================================


def short_name(filename):
    stem = os.path.splitext(filename)[0]
    for pat in STRIP_RE:
        stem = re.sub(pat, "", stem)
    return stem


def main():
    img_root = os.path.join(OUT_DIR, "图片页")
    os.makedirs(img_root, exist_ok=True)
    os.makedirs(RAW_DIR, exist_ok=True)

    rows = []
    skipped = []
    for name in sorted(os.listdir(SRC_DIR)):
        if not name.lower().endswith(".pdf"):
            continue
        src = os.path.join(SRC_DIR, name)
        short = short_name(name)
        doc = pymupdf.open(src)
        img_dir = os.path.join(img_root, short)
        os.makedirs(img_dir, exist_ok=True)

        raw_parts = [f"# {short}（源：{name}，共 {len(doc)} 页）\n"]
        rendered = 0
        for i, page in enumerate(doc, 1):
            png = os.path.join(img_dir, f"p{i:02d}.png")
            if not os.path.exists(png):
                pix = page.get_pixmap(matrix=pymupdf.Matrix(ZOOM, ZOOM))
                pix.save(png)
                rendered += 1
            raw_parts.append(f"\n===== 第 {i} 页 =====\n{page.get_text().strip()}\n")

        with open(os.path.join(RAW_DIR, short + ".txt"), "w", encoding="utf-8") as f:
            f.write("".join(raw_parts))

        pages = len(doc)
        doc.close()
        rows.append(f"| {name} | {short}.md | 图片页/{short}/ | {pages} |")
        print(f"{name} -> {short}.md | pages={pages} | rendered={rendered}")
        if pages == 0:
            skipped.append(name)

    mapping = (
        "# 文件对照表（prep_pages.py 生成）\n\n"
        "| 源文件 | 输出 md | 图片目录 | 页数 |\n"
        "| --- | --- | --- | --- |\n"
        + "\n".join(rows) + "\n"
    )
    with open(os.path.join(RAW_DIR, "_mapping.md"), "w", encoding="utf-8") as f:
        f.write(mapping)
    print("---- mapping ----")
    print(mapping)
    if skipped:
        print("WARN empty pdf:", skipped)
    print("DONE")


if __name__ == "__main__":
    main()
