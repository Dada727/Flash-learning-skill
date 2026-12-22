"""ai阅读 课件 md 结构检查（逐页切片格式）。

用法：改顶部常量后 `python check_ai_md.py [短名 ...]`。
"""
import os
import re
import sys

# ===================== 配置（每门课改这里）=====================
MD_DIR = r"D:\复习\操作系统\ai阅读\ppt"
IMG_ROOT = os.path.join(MD_DIR, "图片页")
# 显式页数表，例如 {"02-硬件支持": 34, ...}；留空 = 按 图片页/<短名>/pNN.png 数量自动推断
PAGES = {}
# 页脚特征串：某页出现即报错，按课程改
FOOTERS = []
MIN_BODY = 15  # 每页正文（去掉图片链接后）最少字符数
# =============================================================

BAD_CHARS = re.compile(r"[\uf000-\uf0ff\ue000-\uf8ff]")


def detect_pages(short):
    d = os.path.join(IMG_ROOT, short)
    if not os.path.isdir(d):
        return 0
    return len([n for n in os.listdir(d) if re.match(r"^p\d+\.png$", n)])


def check(short, pages):
    path = os.path.join(MD_DIR, short + ".md")
    issues = []
    if not os.path.exists(path):
        return ["MISSING file"]
    txt = open(path, encoding="utf-8").read()
    lines = txt.splitlines()
    if not lines or lines[0].strip() != f"# {short}":
        issues.append(f"bad H1: {lines[0] if lines else '(empty)'!r}")
    heads = [(i, int(m.group(1))) for i, l in enumerate(lines)
             for m in [re.match(r"^## 第 (\d+) 页\s*$", l)] if m]
    nums = [n for _, n in heads]
    if nums != list(range(1, pages + 1)):
        issues.append(f"page headings mismatch: got {len(nums)} "
                      f"[{nums[:3]}..{nums[-3:] if nums else ''}] expect 1..{pages}")
    for idx, (li, n) in enumerate(heads):
        end = heads[idx + 1][0] if idx + 1 < len(heads) else len(lines)
        seg = "\n".join(lines[li + 1:end])
        link = f"![第 {n} 页](图片页/{short}/p{n:02d}.png)"
        if link not in seg:
            issues.append(f"p{n}: missing image link")
        if not os.path.exists(os.path.join(IMG_ROOT, short, f"p{n:02d}.png")):
            issues.append(f"p{n}: image file not found")
        body = seg.replace(link, "").strip()
        if len(body) < MIN_BODY:
            issues.append(f"p{n}: nearly empty body ({len(body)} chars)")
        last_nonempty = [l for l in seg.splitlines() if l.strip()]
        if not last_nonempty or last_nonempty[-1].strip() != link:
            issues.append(f"p{n}: image link is not the last line")
        for f in FOOTERS:
            if f in seg:
                issues.append(f"p{n}: footer text remains: {f!r}")
        m = BAD_CHARS.search(seg)
        if m:
            issues.append(f"p{n}: PUA char U+{ord(m.group(0)):04X}")
    return issues


def main():
    only = sys.argv[1:]
    if only:
        shorts = only
    elif PAGES:
        shorts = sorted(PAGES)
    elif os.path.isdir(IMG_ROOT):
        shorts = sorted(n for n in os.listdir(IMG_ROOT)
                        if os.path.isdir(os.path.join(IMG_ROOT, n)))
    else:
        print("NO_IMG_ROOT", IMG_ROOT)
        sys.exit(1)
    total = 0
    for short in shorts:
        pages = PAGES.get(short) or detect_pages(short)
        if pages == 0:
            print(f"[SKIP] {short}: cannot determine page count (no PNG dir / PAGES entry)")
            continue
        issues = check(short, pages)
        total += len(issues)
        status = "OK" if not issues else f"{len(issues)} issues"
        print(f"[{status}] {short} ({pages}p)")
        for it in issues[:25]:
            print("   -", it)
        if len(issues) > 25:
            print(f"   ... +{len(issues)-25} more")
    print("TOTAL_ISSUES", total)


if __name__ == "__main__":
    main()
