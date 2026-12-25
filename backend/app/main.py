from __future__ import annotations

from pathlib import Path
from typing import Any

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse

from .actions import export_svg_to_pdf_and_png, find_inkscape_cli, render_pdf_thumbnails
from .gates import run_project_audit
from .models import (
    CreateProjectRequest,
    ExportSvgRequest,
    ProjectAuditResponse,
    ProjectRegistration,
    ToggleChecklistRequest,
    UpdateStageRequest,
)
from .storage import (
    CACHE_DIR,
    STYLE_PACKS_DIR,
    VENUE_PRESETS_DIR,
    create_new_project,
    ensure_workspace,
    list_json_dir,
    load_manifest,
    save_manifest,
)

app = FastAPI(title="PaperFlow Studio API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _get_project_or_404(project_id: str) -> ProjectRegistration:
    for p in ensure_workspace():
        if p.id == project_id:
            return p
    raise HTTPException(status_code=404, detail=f"Project '{project_id}' not found")


@app.get("/api/health")
def health() -> dict[str, Any]:
    return {
        "status": "ok",
        "version": "0.1.0",
        "inkscapeAvailable": bool(find_inkscape_cli()),
    }


@app.get("/api/presets")
def get_presets() -> dict[str, Any]:
    return {
        "venuePresets": list_json_dir(VENUE_PRESETS_DIR),
        "stylePacks": list_json_dir(STYLE_PACKS_DIR),
    }


@app.get("/api/projects", response_model=list[ProjectRegistration])
def get_projects() -> list[ProjectRegistration]:
    return ensure_workspace()


@app.post("/api/projects", response_model=ProjectRegistration)
def post_project(req: CreateProjectRequest) -> ProjectRegistration:
    return create_new_project(req)


@app.get("/api/projects/{project_id}/audit", response_model=ProjectAuditResponse)
def get_project_audit(project_id: str) -> ProjectAuditResponse:
    project = _get_project_or_404(project_id)
    manifest = load_manifest(project)
    return run_project_audit(project, manifest)


@app.post("/api/projects/{project_id}/checklist", response_model=ProjectAuditResponse)
def toggle_checklist(project_id: str, req: ToggleChecklistRequest) -> ProjectAuditResponse:
    project = _get_project_or_404(project_id)
    manifest = load_manifest(project)
    matched = False
    for item in manifest.checklist:
        if item.id == req.itemId:
            item.done = req.done
            if req.note is not None:
                item.note = req.note
            matched = True
            break
    if not matched:
        raise HTTPException(status_code=404, detail=f"Checklist item '{req.itemId}' not found")
    save_manifest(Path(project.manifestPath), manifest)
    return run_project_audit(project, manifest)


@app.post("/api/projects/{project_id}/stage", response_model=ProjectAuditResponse)
def set_current_stage(project_id: str, req: UpdateStageRequest) -> ProjectAuditResponse:
    project = _get_project_or_404(project_id)
    manifest = load_manifest(project)
    manifest.currentStageId = req.currentStageId
    save_manifest(Path(project.manifestPath), manifest)
    return run_project_audit(project, manifest)


@app.post("/api/projects/{project_id}/actions/export-svg")
def action_export_svg(project_id: str, req: ExportSvgRequest) -> dict[str, Any]:
    _get_project_or_404(project_id)
    try:
        res = export_svg_to_pdf_and_png(Path(req.svgPath), dpi=req.dpi)
        return {"ok": True, "result": res}
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc


@app.post("/api/projects/{project_id}/actions/render-pdf-pages")
def action_render_pdf(project_id: str) -> dict[str, Any]:
    project = _get_project_or_404(project_id)
    pdf_path = Path(project.manuscriptPdf)
    if not pdf_path.exists():
        raise HTTPException(status_code=404, detail=f"PDF not found: {pdf_path}")
    urls = render_pdf_thumbnails(pdf_path, project_id)
    return {"ok": True, "pages": urls}


@app.get("/api/projects/{project_id}/pdf-page/{page_num}")
def serve_pdf_page(project_id: str, page_num: int) -> FileResponse:
    target = CACHE_DIR / project_id / "pages" / f"page_{page_num}.png"
    if not target.exists():
        project = _get_project_or_404(project_id)
        render_pdf_thumbnails(Path(project.manuscriptPdf), project_id)
    if not target.exists():
        raise HTTPException(status_code=404, detail="Page thumbnail not found")
    return FileResponse(target, media_type="image/png")


@app.get("/api/asset")
def serve_local_asset(path: str = Query(..., description="Absolute path to figure image")) -> FileResponse:
    target = Path(path)
    if not target.exists() or not target.is_file():
        raise HTTPException(status_code=404, detail="Asset not found")
    allowed = {".png", ".jpg", ".jpeg", ".svg", ".pdf"}
    if target.suffix.lower() not in allowed:
        raise HTTPException(status_code=400, detail="Unsupported asset type")
    return FileResponse(target)
