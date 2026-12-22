"""把大纲 / 课程说明 .docx 转成 markdown（段落 + 表格；Heading 样式转 ##）。

用法：改顶部 SRC / OUT 后 `python docx_to_md.py`。
"""
import os
import docx

# ===== 配置 =====
SRC = r"D:\复习\操作系统\资料\教学主页\408考试大纲.docx"
OUT = r"D:\复习\操作系统\ai阅读\408考试大纲.md"
# ================


def convert_docx(src, out):
    d = docx.Document(src)
    parts = []
    for p in d.paragraphs:
        t = p.text.strip()
        if not t:
            continue
        style = (p.style.name or "") if p.style is not None else ""
        if style.startswith("Heading") or style.startswith("标题"):
            parts.append("## " + t)
        else:
            parts.append(t)
    for tbl in d.tables:
        parts.append("\n[表格]")
        for row in tbl.rows:
            parts.append(" | ".join(c.text.strip() for c in row.cells))
        parts.append("")
    text = "\n\n".join(parts)
    stem = os.path.splitext(os.path.basename(src))[0]
    header = f"# {stem}\n\n> 来源：`{os.path.basename(src)}`（由 docx 转为文本）\n\n"
    os.makedirs(os.path.dirname(out), exist_ok=True)
    with open(out, "w", encoding="utf-8") as f:
        f.write(header + text + "\n")
    return len(text)


if __name__ == "__main__":
    n = convert_docx(SRC, OUT)
    print(f"{SRC} -> {OUT} | {n} chars")
