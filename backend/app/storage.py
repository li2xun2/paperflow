from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any

from .models import ChecklistItem, CreateProjectRequest, PaperManifest, ProjectRegistration

BASE_DIR = Path(__file__).resolve().parents[2]
WORKSPACE_FILE = BASE_DIR / "workspace.json"
STYLE_PACKS_DIR = BASE_DIR / "style-packs"
VENUE_PRESETS_DIR = BASE_DIR / "venue-presets"
MANIFESTS_DIR = BASE_DIR / "manifests"
CACHE_DIR = BASE_DIR / ".cache"


DEFAULT_CHECKLIST_TEMPLATE: list[dict[str, str]] = [
    {"id": "s0-cfp", "stageId": "stage-0", "title": "核对目标会议/期刊 CFP（页数、单/双盲、摘要上限、AI声明政策）"},
    {"id": "s0-tpl", "stageId": "stage-0", "title": "下载并锁定官方 LaTeX / Word 模板，完成空白模板首次编译"},
    {"id": "s1-zotero", "stageId": "stage-1", "title": "完成理论+系统双翼文献调研并归档至团队 Zotero 共享库"},
    {"id": "s1-thesis", "stageId": "stage-1", "title": "定稿一句话核心破题命题与研究边界（前置正面声明）"},
    {"id": "s2-fig1", "stageId": "stage-2", "title": "先画出全局理论/范式主图（Fig. 1），确立全文从左到右叙事主线"},
    {"id": "s2-audit", "stageId": "stage-2", "title": "全部概念图完成纯矢量 SVG/PDF 导出并通过 6 项视觉自检"},
    {"id": "s3-data", "stageId": "stage-3", "title": "固化原始实验脚本与 JSON/CSV，核清样本层级、分母与重复测量口径"},
    {"id": "s3-neg", "stageId": "stage-3", "title": "提炼反例/失败案例并确认正反例双轨证成机制"},
    {"id": "s4-cn", "stageId": "stage-4", "title": "按 6 模块逻辑完成中文逐段定稿（看图说话、正文不抄表、去防御写作）"},
    {"id": "s4-en", "stageId": "stage-4", "title": "严格按中文原意直译英文（无自造词与冗余括号），摘要控 150–170 词"},
    {"id": "s5-cite", "stageId": "stage-5", "title": "逐条核验参考文献真伪、挂靠位置与首次出现顺序角标"},
    {"id": "s5-pdf", "stageId": "stage-5", "title": "终审 PDF 逐页目检（无大留白、无跨栏断层、全字体嵌入、作者与声明合规）"},
]


def _default_sample_registration() -> ProjectRegistration:
    sample_dir = BASE_DIR / "examples" / "sample-ieee-paper"
    sample_dir.mkdir(parents=True, exist_ok=True)
    figs_dir = sample_dir / "figures"
    figs_dir.mkdir(exist_ok=True)
    tex_path = sample_dir / "main.tex"
    bib_path = sample_dir / "references.bib"
    manifest_path = sample_dir / "paper.manifest.json"
    if not tex_path.exists():
        tex_path.write_text(
            "\\documentclass[conference]{IEEEtran}\n"
            "\\usepackage{cite,amsmath,amssymb,booktabs,graphicx}\n"
            "\\begin{document}\n"
            "\\title{Sample IEEE Paper for PaperFlow Studio}\n"
            "\\author{PaperFlow Contributors}\n"
            "\\maketitle\n\n"
            "\\begin{abstract}\n"
            "This sample paper demonstrates PaperFlow stage-gated research workflow checks.\n"
            "\\end{abstract}\n\n"
            "\\section{Introduction}\n"
            "Welcome to PaperFlow Studio. Click '+ 新建论文项目' to register your own local paper directory.\n"
            "\\end{document}\n",
            encoding="utf-8",
        )
    if not bib_path.exists():
        bib_path.write_text("% Verified BibTeX entries\n", encoding="utf-8")
    return ProjectRegistration(
        id="sample-ieee-paper",
        name="Sample IEEE Paper (Quickstart Demo)",
        subtitle="Built-in open-source demo project — click '+ 新建论文项目' to connect your own paper",
        rootDir=str(sample_dir),
        manuscriptTex=str(tex_path),
        manuscriptPdf=str(sample_dir / "main.pdf"),
        bibFile=str(bib_path),
        figuresDirs=[str(figs_dir)],
        venuePresetId="ieee-conference",
        stylePackId="orangeinno-ieee",
        manifestPath=str(manifest_path),
    )


def ensure_workspace() -> list[ProjectRegistration]:
    MANIFESTS_DIR.mkdir(parents=True, exist_ok=True)
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    if not WORKSPACE_FILE.exists():
        default_proj = _default_sample_registration()
        save_workspace([default_proj])
        manifest = PaperManifest(
            projectId=default_proj.id,
            title="Sample IEEE Paper for PaperFlow Studio",
            targetVenue="IEEE Conference (Demo)",
            deadline="",
            venuePresetId="ieee-conference",
            stylePackId="orangeinno-ieee",
            currentStageId="stage-0",
            templateLocked=True,
            checklist=[ChecklistItem(**item) for item in DEFAULT_CHECKLIST_TEMPLATE],
            notes="Built-in demo project. Register your own local LaTeX paper via '+ 新建论文项目'.",
        )
        save_manifest(Path(default_proj.manifestPath), manifest)
        return [default_proj]

    raw = json.loads(WORKSPACE_FILE.read_text(encoding="utf-8"))
    return [ProjectRegistration(**item) for item in raw.get("projects", [])]


def save_workspace(projects: list[ProjectRegistration]) -> None:
    WORKSPACE_FILE.write_text(
        json.dumps({"projects": [p.model_dump() for p in projects]}, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )


def load_manifest(project: ProjectRegistration) -> PaperManifest:
    path = Path(project.manifestPath)
    if path.exists():
        return PaperManifest(**json.loads(path.read_text(encoding="utf-8")))
    manifest = PaperManifest(
        projectId=project.id,
        title=project.name,
        targetVenue=project.venuePresetId,
        venuePresetId=project.venuePresetId,
        stylePackId=project.stylePackId,
        checklist=[ChecklistItem(**item) for item in DEFAULT_CHECKLIST_TEMPLATE],
    )
    save_manifest(path, manifest)
    return manifest


def save_manifest(path: Path, manifest: PaperManifest) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(
        json.dumps(manifest.model_dump(), ensure_ascii=False, indent=2),
        encoding="utf-8",
    )


def list_json_dir(directory: Path) -> list[dict[str, Any]]:
    if not directory.exists():
        return []
    out: list[dict[str, Any]] = []
    for p in sorted(directory.glob("*.json")):
        out.append(json.loads(p.read_text(encoding="utf-8")))
    return out


def load_style_pack(pack_id: str) -> dict[str, Any]:
    path = STYLE_PACKS_DIR / f"{pack_id}.json"
    if path.exists():
        return json.loads(path.read_text(encoding="utf-8"))
    packs = list_json_dir(STYLE_PACKS_DIR)
    return packs[0] if packs else {}


def load_venue_preset(preset_id: str) -> dict[str, Any]:
    path = VENUE_PRESETS_DIR / f"{preset_id}.json"
    if path.exists():
        return json.loads(path.read_text(encoding="utf-8"))
    presets = list_json_dir(VENUE_PRESETS_DIR)
    return presets[0] if presets else {}


def create_new_project(req: CreateProjectRequest) -> ProjectRegistration:
    projects = ensure_workspace()
    slug = re.sub(r"[^a-z0-9]+", "-", req.name.lower()).strip("-") or "paper-project"
    existing_ids = {p.id for p in projects}
    proj_id = slug
    idx = 2
    while proj_id in existing_ids:
        proj_id = f"{slug}-{idx}"
        idx += 1

    root = Path(req.targetDir)
    root.mkdir(parents=True, exist_ok=True)
    figures_dir = root / "figures"
    figures_dir.mkdir(exist_ok=True)
    (root / "experiments").mkdir(exist_ok=True)

    preset = load_venue_preset(req.venuePresetId)
    doc_class = preset.get("documentClass", "IEEEtran")
    tex_path = root / req.texFileName
    bib_path = root / req.bibFileName
    manifest_path = root / "paper.manifest.json"

    if not tex_path.exists():
        tex_skeleton = (
            f"\\documentclass[conference]{{{doc_class}}}\n"
            "\\usepackage{cite,amsmath,amssymb,booktabs,graphicx}\n"
            "\\graphicspath{{figures/}}\n"
            "\\begin{document}\n"
            f"\\title{{{req.name}}}\n"
            "\\author{Anonymous Authors}\n"
            "\\maketitle\n\n"
            "\\begin{abstract}\n"
            "% Slot 1 (~30w): Pain point & gap. Slot 2 (~20w): Core thesis. Slot 3 (~55w): Mechanism. Slot 4 (~50w): Prototype + anchor results.\n"
            "\\end{abstract}\n\n"
            "\\section{Introduction}\n"
            "\\section{Related Work}\n"
            "\\section{Methodology}\n"
            "\\section{Prototype System}\n"
            "\\section{Experiments}\n"
            "\\section{Discussion and Conclusion}\n\n"
            "\\section*{Acknowledgment}\n"
            "\\emph{Use of artificial intelligence.} TBD.\n\n"
            "\\bibliographystyle{IEEEtran}\n"
            f"\\bibliography{{{bib_path.stem}}}\n"
            "\\end{document}\n"
        )
        tex_path.write_text(tex_skeleton, encoding="utf-8")

    if not bib_path.exists():
        bib_path.write_text("% Verified BibTeX entries exported from Zotero / OpenAlex\n", encoding="utf-8")

    reg = ProjectRegistration(
        id=proj_id,
        name=req.name,
        subtitle=req.subtitle or f"Target: {req.targetVenue}",
        rootDir=str(root),
        manuscriptTex=str(tex_path),
        manuscriptPdf=str(tex_path.with_suffix(".pdf")),
        bibFile=str(bib_path),
        figuresDirs=[str(figures_dir)],
        venuePresetId=req.venuePresetId,
        stylePackId=req.stylePackId,
        manifestPath=str(manifest_path),
    )

    manifest = PaperManifest(
        projectId=proj_id,
        title=req.name,
        targetVenue=req.targetVenue,
        deadline=req.deadline,
        venuePresetId=req.venuePresetId,
        stylePackId=req.stylePackId,
        currentStageId="stage-0",
        templateLocked=False,
        checklist=[ChecklistItem(**item) for item in DEFAULT_CHECKLIST_TEMPLATE],
    )
    save_manifest(manifest_path, manifest)

    projects.append(reg)
    save_workspace(projects)
    return reg
