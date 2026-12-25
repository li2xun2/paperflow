from __future__ import annotations

from typing import Any, Literal
from pydantic import BaseModel, Field


GateStatus = Literal["pass", "warn", "fail", "pending"]


class ChecklistItem(BaseModel):
    id: str
    stageId: str
    title: str
    done: bool = False
    note: str = ""


class ProjectRegistration(BaseModel):
    id: str
    name: str
    subtitle: str = ""
    rootDir: str
    manuscriptTex: str
    manuscriptPdf: str = ""
    bibFile: str = ""
    figuresDirs: list[str] = Field(default_factory=list)
    venuePresetId: str = "ieee-conference"
    stylePackId: str = "orangeinno-ieee"
    manifestPath: str


class PaperManifest(BaseModel):
    projectId: str
    title: str
    targetVenue: str
    deadline: str = ""
    venuePresetId: str = "ieee-conference"
    stylePackId: str = "orangeinno-ieee"
    currentStageId: str = "stage-0"
    templateLocked: bool = False
    checklist: list[ChecklistItem] = Field(default_factory=list)
    notes: str = ""


class GateResult(BaseModel):
    id: str
    stageId: str
    label: str
    status: GateStatus
    summary: str
    detail: str = ""
    metricValue: str = ""


class SectionStat(BaseModel):
    title: str
    level: int
    words: int
    chars: int


class CaptionStat(BaseModel):
    kind: Literal["figure", "table"]
    label: str
    text: str
    words: int
    status: GateStatus


class FigureAsset(BaseModel):
    name: str
    path: str
    relDir: str
    ext: str
    sizeKb: float
    isVector: bool
    referencedInTex: bool
    hasSvgSource: bool = False
    svgSourcePath: str = ""
    previewPath: str = ""
    svgHasForbiddenFilter: bool = False


class CitationItem(BaseModel):
    order: int
    key: str
    inBib: bool
    title: str = ""
    authors: str = ""
    year: str = ""
    venue: str = ""
    hasDoiOrUrl: bool = False


class CitationAudit(BaseModel):
    bibPath: str = ""
    totalBibEntries: int = 0
    totalCitedUnique: int = 0
    missingInBib: list[str] = Field(default_factory=list)
    unusedInBib: list[str] = Field(default_factory=list)
    orderedCitations: list[CitationItem] = Field(default_factory=list)


class PdfAudit(BaseModel):
    exists: bool = False
    path: str = ""
    pageCount: int = 0
    sizeMb: float = 0.0
    totalFonts: int = 0
    embeddedFonts: int = 0
    unembeddedFontNames: list[str] = Field(default_factory=list)
    annotationCount: int = 0
    pageThumbnails: list[str] = Field(default_factory=list)


class LongSentenceItem(BaseModel):
    section: str
    words: int
    excerpt: str


class WallParagraphItem(BaseModel):
    section: str
    words: int
    excerpt: str


class NumericClutterItem(BaseModel):
    section: str
    words: int
    numericCount: int
    densityPer100: float
    tokens: list[str]
    excerpt: str


class JargonHit(BaseModel):
    word: str
    kind: Literal["buzzword", "coinage", "parentheses"]
    section: str
    excerpt: str


class FigureGroundingItem(BaseModel):
    label: str
    captionWords: int
    captionPreview: str
    bodyMentions: int
    walkthroughWords: int
    hasSpatialCues: bool
    status: GateStatus
    advice: str


class ReadabilityAudit(BaseModel):
    avgSentenceWords: float = 0.0
    idealSentenceRange: list[int] = Field(default_factory=lambda: [18, 28])
    maxSentenceThreshold: int = 42
    maxParagraphThreshold: int = 200
    totalSentences: int = 0
    totalParagraphs: int = 0
    longSentences: list[LongSentenceItem] = Field(default_factory=list)
    wallParagraphs: list[WallParagraphItem] = Field(default_factory=list)
    numericClutterParagraphs: list[NumericClutterItem] = Field(default_factory=list)
    jargonHits: list[JargonHit] = Field(default_factory=list)
    figureGrounding: list[FigureGroundingItem] = Field(default_factory=list)


class StageSummary(BaseModel):
    id: str
    index: int
    code: str
    title: str
    shortTitle: str
    description: str
    status: GateStatus
    progressPct: int
    passCount: int
    warnCount: int
    failCount: int
    gates: list[GateResult]
    checklist: list[ChecklistItem]


class ProjectAuditResponse(BaseModel):
    project: ProjectRegistration
    manifest: PaperManifest
    venuePreset: dict[str, Any]
    stylePack: dict[str, Any]
    overallScore: int
    overallStatus: GateStatus
    stages: list[StageSummary]
    abstractStats: dict[str, Any]
    sections: list[SectionStat]
    captions: list[CaptionStat]
    figures: list[FigureAsset]
    citations: CitationAudit
    pdf: PdfAudit
    readability: ReadabilityAudit


class ToggleChecklistRequest(BaseModel):
    itemId: str
    done: bool
    note: str | None = None


class UpdateStageRequest(BaseModel):
    currentStageId: str


class CreateProjectRequest(BaseModel):
    name: str
    subtitle: str = ""
    targetDir: str
    targetVenue: str = "IEEE Conference 2027"
    deadline: str = ""
    venuePresetId: str = "ieee-conference"
    stylePackId: str = "orangeinno-ieee"
    texFileName: str = "main.tex"
    bibFileName: str = "references.bib"


class ExportSvgRequest(BaseModel):
    svgPath: str
    dpi: int = 220
