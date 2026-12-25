from __future__ import annotations

import shutil
import subprocess
from pathlib import Path

import pypdfium2 as pdfium

from .storage import CACHE_DIR


def find_inkscape_cli() -> str | None:
    default_win = Path(r"C:\Program Files\Inkscape\bin\inkscape.com")
    if default_win.exists():
        return str(default_win)
    found = shutil.which("inkscape.com") or shutil.which("inkscape")
    return found


def export_svg_to_pdf_and_png(svg_path: Path, dpi: int = 220) -> dict[str, str]:
    if not svg_path.exists():
        raise FileNotFoundError(f"SVG file not found: {svg_path}")
    cli = find_inkscape_cli()
    if not cli:
        raise RuntimeError("Local Inkscape CLI (inkscape.com) not found.")

    pdf_out = svg_path.with_suffix(".pdf")
    png_out = svg_path.with_name(f"{svg_path.stem}_preview.png")
    pdf_posix = str(pdf_out).replace("\\", "/")
    png_posix = str(png_out).replace("\\", "/")

    actions = (
        f"export-type:pdf;export-filename:{pdf_posix};export-do;"
        f"export-type:png;export-dpi:{dpi};export-filename:{png_posix};export-do"
    )
    proc = subprocess.run(
        [cli, str(svg_path), f"--actions={actions}"],
        capture_output=True,
        text=True,
        timeout=45,
        check=False,
    )
    if proc.returncode != 0:
        raise RuntimeError(f"Inkscape export failed: {proc.stderr or proc.stdout}")
    return {
        "svg": str(svg_path),
        "pdf": str(pdf_out),
        "png": str(png_out),
        "pdfSizeKb": f"{pdf_out.stat().st_size / 1024:.1f}",
    }


def render_pdf_thumbnails(pdf_path: Path, project_id: str, scale: float = 1.15) -> list[str]:
    if not pdf_path.exists():
        return []
    out_dir = CACHE_DIR / project_id / "pages"
    out_dir.mkdir(parents=True, exist_ok=True)
    doc = pdfium.PdfDocument(str(pdf_path))
    urls: list[str] = []
    try:
        for i in range(len(doc)):
            page = doc[i]
            bitmap = page.render(scale=scale)
            pil_img = bitmap.to_pil()
            target = out_dir / f"page_{i + 1}.png"
            pil_img.save(target, format="PNG", optimize=True)
            urls.append(f"/api/projects/{project_id}/pdf-page/{i + 1}")
    finally:
        doc.close()
    return urls
