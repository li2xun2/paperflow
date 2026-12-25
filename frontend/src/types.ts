export type GateStatus = 'pass' | 'warn' | 'fail' | 'pending';

export interface ChecklistItem {
  id: string;
  stageId: string;
  title: string;
  done: boolean;
  note: string;
}

export interface ProjectRegistration {
  id: string;
  name: string;
  subtitle: string;
  rootDir: string;
  manuscriptTex: string;
  manuscriptPdf: string;
  bibFile: string;
  figuresDirs: string[];
  venuePresetId: string;
  stylePackId: string;
  manifestPath: string;
}

export interface PaperManifest {
  projectId: string;
  title: string;
  targetVenue: string;
  deadline: string;
  venuePresetId: string;
  stylePackId: string;
  currentStageId: string;
  templateLocked: boolean;
  checklist: ChecklistItem[];
  notes: string;
}

export interface GateResult {
  id: string;
  stageId: string;
  label: string;
  status: GateStatus;
  summary: string;
  detail: string;
  metricValue: string;
}

export interface StageSummary {
  id: string;
  index: number;
  code: string;
  title: string;
  shortTitle: string;
  description: string;
  status: GateStatus;
  progressPct: number;
  passCount: number;
  warnCount: number;
  failCount: number;
  gates: GateResult[];
  checklist: ChecklistItem[];
}

export interface SectionStat {
  title: string;
  level: number;
  words: number;
  chars: number;
}

export interface CaptionStat {
  kind: 'figure' | 'table';
  label: string;
  text: string;
  words: number;
  status: GateStatus;
}

export interface FigureAsset {
  name: string;
  path: string;
  relDir: string;
  ext: string;
  sizeKb: number;
  isVector: boolean;
  referencedInTex: boolean;
  hasSvgSource: boolean;
  svgSourcePath: string;
  previewPath: string;
  svgHasForbiddenFilter: boolean;
}

export interface CitationItem {
  order: number;
  key: string;
  inBib: boolean;
  title: string;
  authors: string;
  year: string;
  venue: string;
  hasDoiOrUrl: boolean;
}

export interface CitationAudit {
  bibPath: string;
  totalBibEntries: number;
  totalCitedUnique: number;
  missingInBib: string[];
  unusedInBib: string[];
  orderedCitations: CitationItem[];
}

export interface PdfAudit {
  exists: boolean;
  path: string;
  pageCount: number;
  sizeMb: number;
  totalFonts: number;
  embeddedFonts: number;
  unembeddedFontNames: string[];
  annotationCount: number;
  pageThumbnails: string[];
}

export interface LongSentenceItem {
  section: string;
  words: number;
  excerpt: string;
}

export interface WallParagraphItem {
  section: string;
  words: number;
  excerpt: string;
}

export interface NumericClutterItem {
  section: string;
  words: number;
  numericCount: number;
  densityPer100: number;
  tokens: string[];
  excerpt: string;
}

export interface JargonHit {
  word: string;
  kind: 'buzzword' | 'coinage' | 'parentheses';
  section: string;
  excerpt: string;
}

export interface FigureGroundingItem {
  label: string;
  captionWords: number;
  captionPreview: string;
  bodyMentions: number;
  walkthroughWords: number;
  hasSpatialCues: boolean;
  status: GateStatus;
  advice: string;
}

export interface ReadabilityAudit {
  avgSentenceWords: number;
  idealSentenceRange: number[];
  maxSentenceThreshold: number;
  maxParagraphThreshold: number;
  totalSentences: number;
  totalParagraphs: number;
  longSentences: LongSentenceItem[];
  wallParagraphs: WallParagraphItem[];
  numericClutterParagraphs: NumericClutterItem[];
  jargonHits: JargonHit[];
  figureGrounding: FigureGroundingItem[];
}

export interface ProjectAuditResponse {
  project: ProjectRegistration;
  manifest: PaperManifest;
  venuePreset: Record<string, unknown>;
  stylePack: Record<string, unknown>;
  overallScore: number;
  overallStatus: GateStatus;
  stages: StageSummary[];
  abstractStats: {
    exists: boolean;
    words: number;
    chars: number;
    plain: string;
    maxChars: number;
    idealWordsMax: number;
  };
  sections: SectionStat[];
  captions: CaptionStat[];
  figures: FigureAsset[];
  citations: CitationAudit;
  pdf: PdfAudit;
  readability: ReadabilityAudit;
}

export interface PresetsResponse {
  venuePresets: Array<{
    id: string;
    name: string;
    documentClass: string;
    pageLimitMin: number;
    pageLimitMax: number;
    abstractMaxChars: number;
    reviewMode: string;
    notes: string;
  }>;
  stylePacks: Array<{
    id: string;
    name: string;
    version: string;
    description: string;
  }>;
}
