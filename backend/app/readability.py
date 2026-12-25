from __future__ import annotations

import re
from typing import Any

from .models import (
    FigureGroundingItem,
    GateStatus,
    JargonHit,
    LongSentenceItem,
    NumericClutterItem,
    ReadabilityAudit,
    WallParagraphItem,
)


def _strip_comments(tex: str) -> str:
    return re.sub(r"(?<!\\)%.*$", "", tex, flags=re.MULTILINE)


def _clean_plain(text: str) -> str:
    s = _strip_comments(text)
    s = re.sub(r"\\cite(?:\[[^\]]*\])?\{[^}]*\}", "", s)
    s = re.sub(r"\\ref\{[^}]*\}", "X", s)
    s = re.sub(r"\\label\{[^}]*\}", "", s)
    s = re.sub(r"\\(?:emph|textbf|textit|texttt|underline|textrm)\{([^}]*)\}", r"\1", s)
    s = re.sub(r"\$[^$]*\$", " MATH ", s)
    s = re.sub(r"\\[a-zA-Z]+\*?(\[[^\]]*\])?", " ", s)
    s = s.replace("{", "").replace("}", "").replace("~", " ").replace("---", " — ").replace("--", "–")
    s = re.sub(r"\s+", " ", s).strip()
    return s


def _count_words(plain: str) -> int:
    if not plain:
        return 0
    return len(re.findall(r"[A-Za-z0-9]+(?:[-'’][A-Za-z0-9]+)*|[\u4e00-\u9fff]", plain))


def _split_sentences(plain: str) -> list[str]:
    # Protect common academic abbreviations before sentence splitting
    protected = re.sub(
        r"\b(Fig|Figs|Tab|Eq|Sec|No|vs|e\.g|i\.e|et al|Dr|Prof|Mr|Ms)\.",
        r"\1<DOT>",
        plain,
    )
    raw = re.split(r"(?<=[.!?])\s+(?=[A-Z0-9(“\"])", protected)
    out: list[str] = []
    for sent in raw:
        s = sent.replace("<DOT>", ".").strip()
        if _count_words(s) >= 4:
            out.append(s)
    return out


def _extract_prose_paragraphs(tex: str) -> list[tuple[str, str, str]]:
    """Return list of (section_title, raw_latex_para, cleaned_plain_para)."""
    clean = _strip_comments(tex)
    body_m = re.search(r"\\begin\{document\}(.*)\\end\{document\}", clean, flags=re.DOTALL)
    body = body_m.group(1) if body_m else clean
    body = re.sub(r"\\bibliographystyle\{[^}]*\}.*$", "", body, flags=re.DOTALL)

    results: list[tuple[str, str, str]] = []

    # Include Abstract as first logical unit
    abs_m = re.search(r"\\begin\{abstract\}(.*?)\\end\{abstract\}", body, flags=re.DOTALL)
    if abs_m:
        raw_abs = abs_m.group(1).strip()
        plain_abs = _clean_plain(raw_abs)
        if _count_words(plain_abs) >= 15:
            results.append(("Abstract", raw_abs, plain_abs))

    sec_pat = re.compile(r"\\section\*?\{([^}]*)\}")
    matches = list(sec_pat.finditer(body))
    for i, m in enumerate(matches):
        sec_title = _clean_plain(m.group(1))
        if sec_title.lower().startswith("acknowledg"):
            continue
        start = m.end()
        end = matches[i + 1].start() if i + 1 < len(matches) else len(body)
        chunk = body[start:end]
        # Remove float blocks & subsection headings for clean prose splitting
        chunk = re.sub(r"\\begin\{figure\*?\}.*?\\end\{figure\*?\}", "\n\n", chunk, flags=re.DOTALL)
        chunk = re.sub(r"\\begin\{table\*?\}.*?\\end\{table\*?\}", "\n\n", chunk, flags=re.DOTALL)
        chunk = re.sub(r"\\subsection\*?\{[^}]*\}", "\n\n", chunk)
        chunk = re.sub(r"\\begin\{itemize\}|\\end\{itemize\}", "\n\n", chunk)
        chunk = re.sub(r"\\item\b", "\n\n", chunk)

        for para in re.split(r"\n\s*\n", chunk):
            raw_p = para.strip()
            if not raw_p:
                continue
            plain_p = _clean_plain(raw_p)
            if _count_words(plain_p) >= 20:
                results.append((sec_title, raw_p, plain_p))
    return results


def _audit_figure_grounding(
    tex: str,
    paragraphs: list[tuple[str, str, str]],
    caption_max_words: int,
    min_walkthrough_words: int,
) -> list[FigureGroundingItem]:
    clean = _strip_comments(tex)
    items: list[FigureGroundingItem] = []
    fig_pat = re.compile(r"\\begin\{figure\*?\}(.*?)\\end\{figure\*?\}", flags=re.DOTALL)
    spatial_pat = re.compile(
        r"\b(left|middle|right|top|bottom|upper|lower|panel|column|row|slide|\(a\)|\(b\)|\(c\))\b",
        flags=re.IGNORECASE,
    )

    for idx, m in enumerate(fig_pat.finditer(clean), start=1):
        block = m.group(1)
        cap_m = re.search(r"\\caption\{((?:[^{}]|\{[^{}]*\})*)\}", block, flags=re.DOTALL)
        lbl_m = re.search(r"\\label\{([^}]*)\}", block)
        label = lbl_m.group(1) if lbl_m else f"fig-{idx}"
        cap_plain = _clean_plain(cap_m.group(1)) if cap_m else ""
        cap_words = _count_words(cap_plain)

        # Find all body paragraphs referencing this figure label
        ref_pat = re.compile(rf"\\ref\{{{re.escape(label)}\}}")
        matched_paras = [(sec, plain) for sec, raw, plain in paragraphs if ref_pat.search(raw)]
        body_mentions = sum(len(ref_pat.findall(raw)) for _, raw, _ in paragraphs)
        walkthrough_words = sum(_count_words(plain) for _, plain in matched_paras)
        has_spatial = any(bool(spatial_pat.search(plain)) for _, plain in matched_paras)

        if body_mentions == 0:
            status: GateStatus = "fail"
            advice = "正文从未引用此图，存在孤立插图风险！"
        elif cap_words > caption_max_words:
            status = "warn"
            advice = f"图注偏长（{cap_words}词 > {caption_max_words}词），请把解释搬进正文按图说话"
        elif walkthrough_words < min_walkthrough_words:
            status = "warn"
            advice = f"正文仅一笔带过（{walkthrough_words}词），建议沿视觉动线把图讲透"
        elif not has_spatial:
            status = "warn"
            advice = "正文未明确呼应图中分区（如 left/right、top/bottom、(a)/(b)）"
        else:
            status = "pass"
            advice = f"图注极简（{cap_words}词）且正文结合分区充分按图说话（{walkthrough_words}词）"

        items.append(
            FigureGroundingItem(
                label=label,
                captionWords=cap_words,
                captionPreview=cap_plain,
                bodyMentions=body_mentions,
                walkthroughWords=walkthrough_words,
                hasSpatialCues=has_spatial,
                status=status,
                advice=advice,
            )
        )
    return items


def run_readability_audit(tex: str, style_pack: dict[str, Any]) -> ReadabilityAudit:
    rules = style_pack.get("readabilityRules", {})
    max_sent_words = int(rules.get("maxSentenceWords", 42))
    max_para_words = int(rules.get("maxParagraphWords", 200))
    max_num_density = float(rules.get("maxNumericTokensPer100Words", 6.0))
    max_parens = int(rules.get("maxParenthesesPerParagraph", 3))
    min_walk_words = int(rules.get("minFigureWalkthroughWords", 55))
    cap_max_words = int(style_pack.get("captionMaxWords", 28))
    banned = [w.lower() for w in rules.get("bannedBuzzwords", [])]

    paragraphs = _extract_prose_paragraphs(tex)
    all_sent_lengths: list[int] = []
    long_sentences: list[LongSentenceItem] = []
    wall_paragraphs: list[WallParagraphItem] = []
    numeric_clutter: list[NumericClutterItem] = []
    jargon_hits: list[JargonHit] = []

    # Numeric token pattern: fractions (36/36), percentages (82.5%), decimals/integers (>=10 or standalone counts), ranges (1--6)
    num_pat = re.compile(r"\b\d+(?:[.,/–-]\d+)*%?\b")

    for sec_title, raw_p, plain_p in paragraphs:
        p_words = _count_words(plain_p)

        # 1. Paragraph wall check
        if p_words > max_para_words:
            wall_paragraphs.append(
                WallParagraphItem(
                    section=sec_title,
                    words=p_words,
                    excerpt=plain_p[:180] + ("..." if len(plain_p) > 180 else ""),
                )
            )

        # 2. Numeric clutter ("满篇数字 / 抄表症")
        # Ignore section/table/figure single references already replaced with X; count remaining numeric tokens
        tokens = num_pat.findall(plain_p)
        density = round((len(tokens) / max(1, p_words)) * 100.0, 1)
        if len(tokens) >= 6 and density > max_num_density:
            numeric_clutter.append(
                NumericClutterItem(
                    section=sec_title,
                    words=p_words,
                    numericCount=len(tokens),
                    densityPer100=density,
                    tokens=tokens[:12],
                    excerpt=plain_p[:210] + ("..." if len(plain_p) > 210 else ""),
                )
            )

        # 3. Parenthetical interruption check (excluding simple panel markers like (a), (b), (c))
        parens = [
            m.group(0)
            for m in re.finditer(r"\([^)]{3,}\)", plain_p)
        ]
        if len(parens) > max_parens:
            jargon_hits.append(
                JargonHit(
                    word=f"{len(parens)} 处括号插话",
                    kind="parentheses",
                    section=sec_title,
                    excerpt=plain_p[:190] + ("..." if len(plain_p) > 190 else ""),
                )
            )

        # 4. Sentence-level length & buzzword scan
        for sent in _split_sentences(plain_p):
            sw = _count_words(sent)
            all_sent_lengths.append(sw)
            if sw > max_sent_words:
                long_sentences.append(
                    LongSentenceItem(
                        section=sec_title,
                        words=sw,
                        excerpt=sent,
                    )
                )
            low = sent.lower()
            for bw in banned:
                if re.search(rf"\b{re.escape(bw)}\b", low):
                    jargon_hits.append(
                        JargonHit(
                            word=bw,
                            kind="buzzword",
                            section=sec_title,
                            excerpt=sent,
                        )
                    )
            # Hyphenated coinage train (>= 3 hyphens in one compound like a-b-c-d)
            for hm in re.finditer(r"\b[A-Za-z]+(?:-[A-Za-z]+){3,}\b", sent):
                jargon_hits.append(
                    JargonHit(
                        word=hm.group(0),
                        kind="coinage",
                        section=sec_title,
                        excerpt=sent,
                    )
                )

    long_sentences.sort(key=lambda x: x.words, reverse=True)
    wall_paragraphs.sort(key=lambda x: x.words, reverse=True)
    numeric_clutter.sort(key=lambda x: x.densityPer100, reverse=True)

    avg_sent = round(sum(all_sent_lengths) / max(1, len(all_sent_lengths)), 1)
    fig_grounding = _audit_figure_grounding(tex, paragraphs, cap_max_words, min_walk_words)

    return ReadabilityAudit(
        avgSentenceWords=avg_sent,
        idealSentenceRange=[
            int(rules.get("idealSentenceWordsMin", 18)),
            int(rules.get("idealSentenceWordsMax", 28)),
        ],
        maxSentenceThreshold=max_sent_words,
        maxParagraphThreshold=max_para_words,
        totalSentences=len(all_sent_lengths),
        totalParagraphs=len(paragraphs),
        longSentences=long_sentences,
        wallParagraphs=wall_paragraphs,
        numericClutterParagraphs=numeric_clutter,
        jargonHits=jargon_hits,
        figureGrounding=fig_grounding,
    )
