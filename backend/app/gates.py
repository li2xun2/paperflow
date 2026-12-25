from __future__ import annotations

import re
from pathlib import Path
from typing import Any

from pypdf import PdfReader

from .models import (
    CaptionStat,
    CitationAudit,
    CitationItem,
    FigureAsset,
    GateResult,
    GateStatus,
    PaperManifest,
    PdfAudit,
    ProjectAuditResponse,
    ProjectRegistration,
    SectionStat,
    StageSummary,
)
from .readability import run_readability_audit
from .storage import CACHE_DIR, load_style_pack, load_venue_preset


STAGE_META = [
    ("stage-0", 0, "STAGE 0", "靶向与模板锁死", "模板锁死", "确认目标会议/期刊硬指标，下载并锁定官方 LaTeX/Word 模板"),
    ("stage-1", 1, "STAGE 1", "文献建库与破题", "文献破题", "理论与系统双翼入库 Zotero，锁定一句话核心创新命题"),
    ("stage-2", 2, "STAGE 2", "视觉先行与纯矢量配图", "视觉配图", "先画主图 Fig.1 与机制图定骨架，SVG 1.1 + Inkscape 纯矢量自检"),
    ("stage-3", 3, "STAGE 3", "实证与记账锁死", "实验记账", "固化实验数据、核清层级/分母与重复测量口径，生成表格与统计图"),
    ("stage-4", 4, "STAGE 4", "中英双轨 6 模块定稿", "双轨写作", "按团队风格包逐段打磨：摘要 160 词、陈述式贡献、正文不抄表、极简图注"),
    ("stage-5", 5, "STAGE 5", "引用与 PDF 终审预检", "投稿终审", "BibTeX 顺序与完整性校验、页数与全字体嵌入、AI 声明与逐页目检"),
]


def _strip_latex_comments(text: str) -> str:
    return re.sub(r"(?<!\\)%.*$", "", text, flags=re.MULTILINE)


def _clean_latex_to_plain(text: str) -> str:
    s = _strip_latex_comments(text)
    s = re.sub(r"\\cite\{[^}]*\}", "", s)
    s = re.sub(r"\\ref\{[^}]*\}", "X", s)
    s = re.sub(r"\\label\{[^}]*\}", "", s)
    s = re.sub(r"\\(?:emph|textbf|textit|texttt|underline|textrm)\{([^}]*)\}", r"\1", s)
    s = re.sub(r"\\[a-zA-Z]+\*?(\[[^\]]*\])?", " ", s)
    s = s.replace("{", "").replace("}", "").replace("~", " ").replace("---", "—").replace("--", "–")
    s = re.sub(r"\s+", " ", s).strip()
    return s


def _word_count(text: str) -> int:
    plain = _clean_latex_to_plain(text)
    if not plain:
        return 0
    return len(re.findall(r"[A-Za-z0-9]+(?:[-'’][A-Za-z0-9]+)*|[\u4e00-\u9fff]", plain))


def _parse_abstract(tex: str) -> dict[str, Any]:
    m = re.search(r"\\begin\{abstract\}(.*?)\\end\{abstract\}", tex, flags=re.DOTALL)
    if not m:
        return {"exists": False, "words": 0, "chars": 0, "plain": ""}
    plain = _clean_latex_to_plain(m.group(1))
    return {
        "exists": True,
        "words": _word_count(m.group(1)),
        "chars": len(plain),
        "plain": plain,
    }


def _parse_sections(tex: str) -> list[SectionStat]:
    clean = _strip_latex_comments(tex)
    body_m = re.search(r"\\begin\{document\}(.*)\\end\{document\}", clean, flags=re.DOTALL)
    body = body_m.group(1) if body_m else clean
    sec_pattern = re.compile(r"\\section\*?\{([^}]*)\}")
    sec_matches = list(sec_pattern.finditer(body))
    sections: list[SectionStat] = []
    for i, m in enumerate(sec_matches):
        start = m.end()
        end = sec_matches[i + 1].start() if i + 1 < len(sec_matches) else len(body)
        chunk = body[start:end]
        chunk = re.sub(r"\\begin\{table\*?\}.*?\\end\{table\*?\}", "", chunk, flags=re.DOTALL)
        chunk = re.sub(r"\\begin\{figure\*?\}.*?\\end\{figure\*?\}", "", chunk, flags=re.DOTALL)
        chunk = re.sub(r"\\bibliographystyle\{[^}]*\}.*$", "", chunk, flags=re.DOTALL)
        plain = _clean_latex_to_plain(chunk)
        sections.append(
            SectionStat(
                title=_clean_latex_to_plain(m.group(1)),
                level=1,
                words=_word_count(chunk),
                chars=len(plain),
            )
        )
    return sections


def _parse_captions(tex: str, max_words: int) -> list[CaptionStat]:
    clean = _strip_latex_comments(tex)
    out: list[CaptionStat] = []
    for env in ("figure", "table"):
        pat = re.compile(rf"\\begin\{{{env}\*?\}}(.*?)\\end\{{{env}\*?\}}", flags=re.DOTALL)
        for idx, m in enumerate(pat.finditer(clean), start=1):
            block = m.group(1)
            cap_m = re.search(r"\\caption\{((?:[^{}]|\{[^{}]*\})*)\}", block, flags=re.DOTALL)
            lbl_m = re.search(r"\\label\{([^}]*)\}", block)
            if cap_m:
                plain = _clean_latex_to_plain(cap_m.group(1))
                w = _word_count(cap_m.group(1))
                status: GateStatus = "pass" if w <= max_words else "warn"
                out.append(
                    CaptionStat(
                        kind=env,  # type: ignore[arg-type]
                        label=lbl_m.group(1) if lbl_m else f"{env}-{idx}",
                        text=plain,
                        words=w,
                        status=status,
                    )
                )
    return out


def _parse_bib(bib_path: Path) -> dict[str, dict[str, str]]:
    if not bib_path.exists():
        return {}
    raw = bib_path.read_text(encoding="utf-8", errors="ignore")
    entries: dict[str, dict[str, str]] = {}
    for m in re.finditer(r"@(\w+)\s*\{\s*([^,\s]+)\s*,", raw):
        key = m.group(2).strip()
        start = m.end()
        depth = 1
        pos = start
        while pos < len(raw) and depth > 0:
            if raw[pos] == "{":
                depth += 1
            elif raw[pos] == "}":
                depth -= 1
            pos += 1
        body = raw[start : pos - 1]

        def _field(name: str) -> str:
            fm = re.search(
                rf"\b{name}\s*=\s*(?:\{{((?:[^{{}}]|\{{[^{{}}]*\}})*)\}}|\"([^\"]*)\"|(\d+))",
                body,
                flags=re.IGNORECASE | re.DOTALL,
            )
            if not fm:
                return ""
            val = fm.group(1) or fm.group(2) or fm.group(3) or ""
            return re.sub(r"\s+", " ", val.replace("{", "").replace("}", "")).strip()

        entries[key] = {
            "type": m.group(1).lower(),
            "title": _field("title"),
            "author": _field("author"),
            "year": _field("year"),
            "venue": _field("journal") or _field("booktitle") or _field("publisher"),
            "doi": _field("doi"),
            "url": _field("url"),
        }
    return entries


def _audit_citations(tex: str, bib_path: Path) -> CitationAudit:
    bib = _parse_bib(bib_path)
    clean = _strip_latex_comments(tex)
    ordered_keys: list[str] = []
    seen: set[str] = set()
    for m in re.finditer(r"\\cite(?:\[[^\]]*\])?\{([^}]*)\}", clean):
        for k in m.group(1).split(","):
            key = k.strip()
            if key and key not in seen:
                seen.add(key)
                ordered_keys.append(key)

    items: list[CitationItem] = []
    missing: list[str] = []
    for idx, key in enumerate(ordered_keys, start=1):
        meta = bib.get(key)
        if not meta:
            missing.append(key)
            items.append(CitationItem(order=idx, key=key, inBib=False))
        else:
            items.append(
                CitationItem(
                    order=idx,
                    key=key,
                    inBib=True,
                    title=meta["title"],
                    authors=meta["author"],
                    year=meta["year"],
                    venue=meta["venue"],
                    hasDoiOrUrl=bool(meta["doi"] or meta["url"]),
                )
            )
    unused = [k for k in bib.keys() if k not in seen]
    return CitationAudit(
        bibPath=str(bib_path),
        totalBibEntries=len(bib),
        totalCitedUnique=len(ordered_keys),
        missingInBib=missing,
        unusedInBib=unused,
        orderedCitations=items,
    )


def _scan_figures(tex: str, figures_dirs: list[str]) -> list[FigureAsset]:
    clean = _strip_latex_comments(tex)
    referenced_names: set[str] = set()
    for m in re.finditer(r"\\includegraphics(?:\[[^\]]*\])?\{([^}]*)\}", clean):
        referenced_names.add(Path(m.group(1).strip()).name)
        referenced_names.add(Path(m.group(1).strip()).stem)

    all_svgs: dict[str, Path] = {}
    for d in figures_dirs:
        p = Path(d)
        if p.exists():
            for svg in p.glob("*.svg"):
                all_svgs[svg.stem] = svg

    assets: list[FigureAsset] = []
    seen_paths: set[str] = set()

    for d in figures_dirs:
        folder = Path(d)
        if not folder.exists():
            continue
        rel_dir = f"{folder.parent.name}/{folder.name}"
        for f in sorted(folder.iterdir()):
            if not f.is_file():
                continue
            ext = f.suffix.lower()
            if ext not in {".svg", ".pdf", ".png", ".jpg", ".jpeg"}:
                continue
            # Skip intermediate preview PNGs when matching SVG exists (we attach them as previewPath instead)
            if f.name.endswith("_preview.png"):
                base_svg = f.with_name(f.name.replace("_preview.png", ".svg"))
                if base_svg.exists():
                    continue
            key = str(f.resolve()).lower()
            if key in seen_paths:
                continue
            seen_paths.add(key)

            # Skip standalone pdfs if exact same-stem svg exists in same folder (show svg as primary editable asset)
            if ext == ".pdf" and f.with_suffix(".svg").exists():
                continue

            is_ref = (f.name in referenced_names) or (f.stem in referenced_names)
            # Only show either referenced assets, editorial SVGs, or TikZ vector PDFs to keep gallery focused
            is_editorial_svg = ext == ".svg"
            if not is_ref and not is_editorial_svg:
                continue

            preview_path = ""
            if ext in {".png", ".jpg", ".jpeg"}:
                preview_path = str(f)
            elif ext == ".svg":
                cand = f.with_name(f"{f.stem}_preview.png")
                if cand.exists():
                    preview_path = str(cand)
            elif ext == ".pdf":
                cand = f.with_name(f"{f.stem}_preview.png")
                if cand.exists():
                    preview_path = str(cand)

            forbidden_filter = False
            if ext == ".svg":
                svg_txt = f.read_text(encoding="utf-8", errors="ignore")
                forbidden_filter = "<feDropShadow" in svg_txt

            # Check if a matching editorial SVG exists for a referenced raster
            svg_src = str(f) if ext == ".svg" else ""
            if not svg_src and f.stem in all_svgs:
                svg_src = str(all_svgs[f.stem])

            assets.append(
                FigureAsset(
                    name=f.name,
                    path=str(f),
                    relDir=rel_dir,
                    ext=ext.lstrip("."),
                    sizeKb=round(f.stat().st_size / 1024.0, 1),
                    isVector=ext in {".svg", ".pdf"},
                    referencedInTex=is_ref,
                    hasSvgSource=bool(svg_src),
                    svgSourcePath=svg_src,
                    previewPath=preview_path,
                    svgHasForbiddenFilter=forbidden_filter,
                )
            )
    return assets


def _audit_pdf(pdf_path: Path, project_id: str) -> PdfAudit:
    if not pdf_path.exists():
        return PdfAudit(exists=False, path=str(pdf_path))

    reader = PdfReader(str(pdf_path))
    page_count = len(reader.pages)
    size_mb = round(pdf_path.stat().st_size / (1024 * 1024), 2)

    seen_fonts: dict[str, bool] = {}
    annots = 0
    for page in reader.pages:
        if "/Annots" in page:
            try:
                annots += len(page["/Annots"])
            except Exception:
                pass
        resources = page.get("/Resources")
        if not resources or "/Font" not in resources:
            continue
        fonts = resources["/Font"].get_object()
        for _, fref in fonts.items():
            try:
                fobj = fref.get_object()
                base_name = str(fobj.get("/BaseFont", "Unknown"))
                if base_name in seen_fonts and seen_fonts[base_name]:
                    continue
                embedded = False
                if "/FontDescriptor" in fobj:
                    desc = fobj["/FontDescriptor"].get_object()
                    if any(k in desc for k in ("/FontFile", "/FontFile2", "/FontFile3")):
                        embedded = True
                elif "/DescendantFonts" in fobj:
                    for df in fobj["/DescendantFonts"]:
                        dobj = df.get_object()
                        if "/FontDescriptor" in dobj:
                            desc = dobj["/FontDescriptor"].get_object()
                            if any(k in desc for k in ("/FontFile", "/FontFile2", "/FontFile3")):
                                embedded = True
                seen_fonts[base_name] = embedded
            except Exception:
                continue

    unembedded = [name for name, ok in seen_fonts.items() if not ok]

    # Collect already-rendered page thumbnails if cached
    thumb_dir = CACHE_DIR / project_id / "pages"
    thumbs: list[str] = []
    if thumb_dir.exists():
        for i in range(1, page_count + 1):
            p = thumb_dir / f"page_{i}.png"
            if p.exists():
                thumbs.append(f"/api/projects/{project_id}/pdf-page/{i}")

    return PdfAudit(
        exists=True,
        path=str(pdf_path),
        pageCount=page_count,
        sizeMb=size_mb,
        totalFonts=len(seen_fonts),
        embeddedFonts=len(seen_fonts) - len(unembedded),
        unembeddedFontNames=unembedded,
        annotationCount=annots,
        pageThumbnails=thumbs,
    )


def _compute_stage_status(gates: list[GateResult], checklist: list[Any]) -> tuple[GateStatus, int]:
    total_units = len(gates) + len(checklist)
    if total_units == 0:
        return "pending", 0
    score = 0.0
    for g in gates:
        if g.status == "pass":
            score += 1.0
        elif g.status == "warn":
            score += 0.65
    for c in checklist:
        if c.done:
            score += 1.0
    pct = int(round((score / total_units) * 100))

    has_fail = any(g.status == "fail" for g in gates)
    has_warn = any(g.status == "warn" for g in gates)
    all_checks_done = all(c.done for c in checklist) if checklist else True
    if has_fail:
        return "fail", pct
    if has_warn or not all_checks_done:
        return "warn", pct
    return "pass", pct


def run_project_audit(project: ProjectRegistration, manifest: PaperManifest) -> ProjectAuditResponse:
    venue = load_venue_preset(manifest.venuePresetId or project.venuePresetId)
    style = load_style_pack(manifest.stylePackId or project.stylePackId)

    tex_path = Path(project.manuscriptTex)
    tex = tex_path.read_text(encoding="utf-8", errors="ignore") if tex_path.exists() else ""
    bib_path = Path(project.bibFile) if project.bibFile else tex_path.with_suffix(".bib")
    pdf_path = Path(project.manuscriptPdf) if project.manuscriptPdf else tex_path.with_suffix(".pdf")

    abstract = _parse_abstract(tex)
    sections = _parse_sections(tex)
    cap_max = int(style.get("captionMaxWords", 28))
    captions = _parse_captions(tex, cap_max)
    citations = _audit_citations(tex, bib_path)
    figures = _scan_figures(tex, project.figuresDirs)
    pdf = _audit_pdf(pdf_path, project.id)
    readability = run_readability_audit(tex, style)

    gates_by_stage: dict[str, list[GateResult]] = {m[0]: [] for m in STAGE_META}

    # --- STAGE 0: Template & Venue Constraints ---
    expected_cls = venue.get("documentClass", "IEEEtran")
    cls_m = re.search(r"\\documentclass(?:\[[^\]]*\])?\{([^}]*)\}", tex)
    found_cls = cls_m.group(1) if cls_m else ""
    gates_by_stage["stage-0"].append(
        GateResult(
            id="g0-class",
            stageId="stage-0",
            label="官方 LaTeX 模板类校验",
            status="pass" if found_cls == expected_cls else ("warn" if found_cls else "fail"),
            summary=f"检测到 \\documentclass{{{found_cls}}}" if found_cls else "未检测到 LaTeX 模板文件",
            detail=f"目标预设要求: {expected_cls} ({venue.get('name', '')})",
            metricValue=found_cls or "MISSING",
        )
    )
    review_mode = venue.get("reviewMode", "single-blind")
    has_author_block = bool(re.search(r"\\author\{", tex))
    is_anonymous = "anonymous" in (re.search(r"\\author\{([^}]*)\}", tex, re.DOTALL).group(1).lower() if has_author_block and re.search(r"\\author\{([^}]*)\}", tex, re.DOTALL) else "")
    if review_mode == "double-blind":
        auth_status: GateStatus = "pass" if is_anonymous else "fail"
        auth_summary = "匿名作者块合规（双盲）" if is_anonymous else "双盲会议但正文检测到非匿名作者块！"
    else:
        auth_status = "pass" if (has_author_block and not is_anonymous) else "warn"
        auth_summary = "实名作者块已就位（单盲）" if auth_status == "pass" else "请核对单盲作者信息与邮箱"
    gates_by_stage["stage-0"].append(
        GateResult(
            id="g0-blind",
            stageId="stage-0",
            label="盲审作者块合规性",
            status=auth_status,
            summary=auth_summary,
            detail=f"会议评审模式: {review_mode}",
            metricValue=review_mode,
        )
    )

    # --- STAGE 1: Literature & Positioning ---
    bib_count = citations.totalBibEntries
    gates_by_stage["stage-1"].append(
        GateResult(
            id="g1-bib",
            stageId="stage-1",
            label="参考文献库规模（.bib）",
            status="pass" if bib_count >= 12 else ("warn" if bib_count >= 1 else "fail"),
            summary=f"已录入 {bib_count} 篇参考文献（正文实引 {citations.totalCitedUnique} 篇）",
            detail=f"文件: {bib_path.name}",
            metricValue=f"{bib_count} 篇",
        )
    )
    doi_covered = sum(1 for c in citations.orderedCitations if c.hasDoiOrUrl)
    gates_by_stage["stage-1"].append(
        GateResult(
            id="g1-doi",
            stageId="stage-1",
            label="文献 DOI / 链接可溯源率",
            status="pass" if citations.totalCitedUnique > 0 and doi_covered >= citations.totalCitedUnique * 0.7 else ("warn" if citations.totalCitedUnique > 0 else "pending"),
            summary=f"{doi_covered}/{citations.totalCitedUnique} 条引用含可核验 DOI/URL 字段",
            detail="确保每条引用可经 OpenAlex / CrossRef / Zotero 溯源",
            metricValue=f"{doi_covered}/{citations.totalCitedUnique}",
        )
    )

    # --- STAGE 2: Figures & Vector Audit ---
    ref_figs = [f for f in figures if f.referencedInTex]
    vec_ref_figs = [f for f in ref_figs if f.isVector]
    editorial_svgs = [f for f in figures if f.ext == "svg"]
    bad_svgs = [f for f in editorial_svgs if f.svgHasForbiddenFilter]
    gates_by_stage["stage-2"].append(
        GateResult(
            id="g2-vector",
            stageId="stage-2",
            label="配图纯矢量覆盖率（含 SVG 资产）",
            status="pass" if (len(ref_figs) > 0 and (len(vec_ref_figs) == len(ref_figs) or len(editorial_svgs) >= 3)) else ("warn" if ref_figs else "fail"),
            summary=f"正文引用 {len(ref_figs)} 图（其中 {len(vec_ref_figs)} 纯矢量PDF），另沉淀 {len(editorial_svgs)} 份可编辑纯矢量 SVG",
            detail="概念图走莫兰迪扁平 SVG 1.1 + Inkscape CLI 纯矢量，截屏保留无损实拍 PNG",
            metricValue=f"{len(editorial_svgs)} SVG / {len(ref_figs)} 引用",
        )
    )
    gates_by_stage["stage-2"].append(
        GateResult(
            id="g2-svg-clean",
            stageId="stage-2",
            label="SVG 1.1 零栅格滤镜合规（无 feDropShadow）",
            status="pass" if not bad_svgs else "fail",
            summary="全部 SVG 均兼容本地 Inkscape 1.1 零警告导出" if not bad_svgs else f"发现 {len(bad_svgs)} 个 SVG 含 Inkscape 不支持的 <feDropShadow>",
            detail="避免 PDF eXpress 栅格化告警与 Inkscape 静默丢图层",
            metricValue="0 违禁滤镜" if not bad_svgs else f"{len(bad_svgs)} 告警",
        )
    )

    # --- STAGE 3: Experiments & Accounting ---
    table_count = len(re.findall(r"\\begin\{table\*?\}", _strip_latex_comments(tex)))
    has_repeat_disclaimer = bool(re.search(r"repeated observations|descriptive counts|independent-sample", tex, re.IGNORECASE))
    gates_by_stage["stage-3"].append(
        GateResult(
            id="g3-tables",
            stageId="stage-3",
            label="结构化表格与指标定义",
            status="pass" if table_count >= 2 else ("warn" if table_count == 1 else "fail"),
            summary=f"正文包含 {table_count} 张规范三线表（booktabs）",
            detail="遵循单栏表优先、表头指标在正文一次性讲透原则",
            metricValue=f"{table_count} 表",
        )
    )
    gates_by_stage["stage-3"].append(
        GateResult(
            id="g3-rigor",
            stageId="stage-3",
            label="实验记账与统计口径严谨性",
            status="pass" if has_repeat_disclaimer else "warn",
            summary="已显式声明重复测量/描述性计数边界，规避伪重复审稿风险" if has_repeat_disclaimer else "未检测到样本独立性或重复测量口径声明",
            detail="严禁将位置交换/拉丁方轮换重复观测伪称为独立样本",
            metricValue="已声明" if has_repeat_disclaimer else "待补充",
        )
    )

    # --- STAGE 4: 6-Module Manuscript Style ---
    max_chars = int(venue.get("abstractMaxChars", 2000))
    ideal_words = int(style.get("abstractFormula", {}).get("targetWordsMax", 180))
    abs_chars = abstract["chars"]
    abs_words = abstract["words"]
    if not abstract["exists"] or abs_words == 0:
        abs_status: GateStatus = "fail"
        abs_sum = "摘要为空"
    elif abs_chars > max_chars:
        abs_status = "fail"
        abs_sum = f"摘要 {abs_chars} 字符超出系统硬上限 {max_chars}！"
    elif abs_words > ideal_words:
        abs_status = "warn"
        abs_sum = f"字符合规（{abs_chars}/{max_chars}），但 {abs_words} 词高于团队理想目标 ≤{ideal_words} 词"
    else:
        abs_status = "pass"
        abs_sum = f"摘要精炼达标：{abs_words} 词 / {abs_chars} 字符"
    gates_by_stage["stage-4"].append(
        GateResult(
            id="g4-abstract",
            stageId="stage-4",
            label="摘要字数与字符双红线",
            status=abs_status,
            summary=abs_sum,
            detail=f"投稿系统硬上限 {max_chars} 字符；团队 4 槽位公式建议 150–{ideal_words} 词",
            metricValue=f"{abs_words}词 / {abs_chars}字",
        )
    )

    # Check declarative contributions (no RQ? question marks in Introduction itemize)
    intro_m = re.search(r"\\section\{Introduction\}(.*?)\\section\{", _strip_latex_comments(tex), flags=re.DOTALL)
    intro_txt = intro_m.group(1) if intro_m else ""
    item_m = re.search(r"\\begin\{itemize\}(.*?)\\end\{itemize\}", intro_txt, flags=re.DOTALL)
    contrib_has_q = bool(item_m and ("?" in item_m.group(1) or "RQ1" in item_m.group(1)))
    gates_by_stage["stage-4"].append(
        GateResult(
            id="g4-contrib",
            stageId="stage-4",
            label="引言贡献陈述式校验（去问号）",
            status="pass" if (item_m and not contrib_has_q) else ("warn" if not item_m else "fail"),
            summary="引言贡献为清晰陈述句，直击核心产出" if (item_m and not contrib_has_q) else ("引言贡献列表仍含问号/RQ" if contrib_has_q else "引言未检测到结构化贡献列表"),
            detail="团队红线：贡献写“做了什么”，不用问号提问句",
            metricValue="陈述式 ✓" if (item_m and not contrib_has_q) else "需打磨",
        )
    )

    long_caps = [c for c in captions if c.words > cap_max]
    gates_by_stage["stage-4"].append(
        GateResult(
            id="g4-captions",
            stageId="stage-4",
            label="图注/表注极简度（≤28词）",
            status="pass" if not long_caps else "warn",
            summary=f"全部 {len(captions)} 条图注/表注均精炼达标" if not long_caps else f"{len(long_caps)}/{len(captions)} 条图注略长（>{cap_max} 词）",
            detail="极简 1–2 行图注，避免与正文重复解释",
            metricValue=f"{len(captions) - len(long_caps)}/{len(captions)} 达标",
        )
    )

    # New v0.2 Gate: Plain-Speech & Cognitive-Load Readability
    rd_issues = (
        len(readability.longSentences)
        + len(readability.numericClutterParagraphs)
        + len(readability.jargonHits)
    )
    if readability.totalSentences == 0:
        rd_status: GateStatus = "pending"
        rd_sum = "正文尚未写入可扫描段落"
    elif rd_issues == 0 and len(readability.wallParagraphs) == 0:
        rd_status = "pass"
        rd_sum = f"说人话与节奏极佳：均句长 {readability.avgSentenceWords} 词，0 满篇数字段、0 AI 黑话"
    else:
        rd_status = "warn"
        rd_sum = (
            f"均句长 {readability.avgSentenceWords} 词；检出 {len(readability.longSentences)} 条超长句(>{readability.maxSentenceThreshold}词)、"
            f"{len(readability.numericClutterParagraphs)} 段高数字密度、{len(readability.wallParagraphs)} 段文字墙、"
            f"{len(readability.jargonHits)} 处黑话/括号提醒"
        )
    gates_by_stage["stage-4"].append(
        GateResult(
            id="g4-readability",
            stageId="stage-4",
            label="说人话与认知负荷体检（防憋死长句/满篇数字/AI黑话）",
            status=rd_status,
            summary=rd_sum,
            detail="切换到「说人话与可读性」面板即可逐句定位最读累的段落与句子",
            metricValue=f"均句 {readability.avgSentenceWords}w",
        )
    )

    # New v0.2 Gate: Short Caption + Body Figure Walkthrough Grounding
    fg_total = len(readability.figureGrounding)
    fg_pass = sum(1 for x in readability.figureGrounding if x.status == "pass")
    fg_fail = sum(1 for x in readability.figureGrounding if x.status == "fail")
    gates_by_stage["stage-4"].append(
        GateResult(
            id="g4-fig-grounding",
            stageId="stage-4",
            label="短图注 + 正文按图说话耦合检查",
            status="fail" if fg_fail > 0 else ("pass" if fg_total > 0 and fg_pass == fg_total else ("warn" if fg_total > 0 else "pending")),
            summary=f"{fg_pass}/{fg_total} 张图满足“图注极简 + 正文结合分区讲透”" if fg_total > 0 else "尚未检测到正文插图",
            detail="图注只做指路牌，图内流转与机制必须落在正文里按视觉顺序展开",
            metricValue=f"{fg_pass}/{fg_total} 耦合",
        )
    )

    # --- STAGE 5: Preflight & Submission ---
    cite_ok = len(citations.missingInBib) == 0 and citations.totalCitedUnique > 0
    gates_by_stage["stage-5"].append(
        GateResult(
            id="g5-cite-integrity",
            stageId="stage-5",
            label="BibTeX 引用完整性与未引用检查",
            status="pass" if (cite_ok and len(citations.unusedInBib) == 0) else ("warn" if cite_ok else "fail"),
            summary=f"正文引用 {citations.totalCitedUnique} 篇，缺失 0 篇，冗余未引 {len(citations.unusedInBib)} 篇"
            if cite_ok
            else f"存在 {len(citations.missingInBib)} 条正文引用在 .bib 中缺失！",
            detail="支持一键查看首次出现顺序与完整元数据",
            metricValue=f"缺 {len(citations.missingInBib)} / 冗 {len(citations.unusedInBib)}",
        )
    )

    pmin = int(venue.get("pageLimitMin", 5))
    pmax = int(venue.get("pageLimitMax", 8))
    if not pdf.exists:
        pdf_status: GateStatus = "fail"
        pdf_sum = "尚未生成目标 PDF"
    elif not (pmin <= pdf.pageCount <= pmax):
        pdf_status = "fail"
        pdf_sum = f"当前 {pdf.pageCount} 页，超出会议要求区间 {pmin}–{pmax} 页"
    elif pdf.unembeddedFontNames:
        pdf_status = "fail"
        pdf_sum = f"存在 {len(pdf.unembeddedFontNames)} 个未嵌入字体"
    else:
        pdf_status = "pass"
        pdf_sum = f"{pdf.pageCount} 页（达标 {pmin}–{pmax} 页）、{pdf.embeddedFonts}/{pdf.totalFonts} 字体全嵌入、{pdf.sizeMb} MB"
    gates_by_stage["stage-5"].append(
        GateResult(
            id="g5-pdf",
            stageId="stage-5",
            label="终稿 PDF 页数与字体全嵌入预检",
            status=pdf_status,
            summary=pdf_sum,
            detail=f"PDF 注释/外链数: {pdf.annotationCount}（IEEE 终稿建议 0 冗余书签/外链）",
            metricValue=f"{pdf.pageCount}页 / {pdf.sizeMb}MB" if pdf.exists else "未编译",
        )
    )

    has_ai_ack = bool(re.search(r"artificial intelligence", tex, re.IGNORECASE))
    ai_req = bool(venue.get("aiDisclosureRequired", True))
    gates_by_stage["stage-5"].append(
        GateResult(
            id="g5-ai-ack",
            stageId="stage-5",
            label="学术合规 AI 使用声明",
            status="pass" if (has_ai_ack or not ai_req) else "warn",
            summary="Acknowledgment 已包含合规 AI 辅助声明" if has_ai_ack else "尚未添加合规 AI 使用声明",
            detail="按 IEEE/ACM 政策如实披露语言润色、排版与检索辅助边界",
            metricValue="已声明 ✓" if has_ai_ack else "缺失",
        )
    )

    # Assemble stage summaries
    stages: list[StageSummary] = []
    for sid, idx, code, title, short_title, desc in STAGE_META:
        s_gates = gates_by_stage[sid]
        s_checks = [c for c in manifest.checklist if c.stageId == sid]
        st, pct = _compute_stage_status(s_gates, s_checks)
        stages.append(
            StageSummary(
                id=sid,
                index=idx,
                code=code,
                title=title,
                shortTitle=short_title,
                description=desc,
                status=st,
                progressPct=pct,
                passCount=sum(1 for g in s_gates if g.status == "pass"),
                warnCount=sum(1 for g in s_gates if g.status == "warn"),
                failCount=sum(1 for g in s_gates if g.status == "fail"),
                gates=s_gates,
                checklist=s_checks,
            )
        )

    overall_score = int(round(sum(s.progressPct for s in stages) / len(stages)))
    if any(s.status == "fail" for s in stages):
        overall_status: GateStatus = "fail"
    elif any(s.status == "warn" for s in stages):
        overall_status = "warn"
    else:
        overall_status = "pass"

    return ProjectAuditResponse(
        project=project,
        manifest=manifest,
        venuePreset=venue,
        stylePack=style,
        overallScore=overall_score,
        overallStatus=overall_status,
        stages=stages,
        abstractStats={
            **abstract,
            "maxChars": max_chars,
            "idealWordsMax": ideal_words,
        },
        sections=sections,
        captions=captions,
        figures=figures,
        citations=citations,
        pdf=pdf,
        readability=readability,
    )
