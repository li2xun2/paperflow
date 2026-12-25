import { useEffect, useState, useCallback } from 'react';
import {
  Layers,
  RefreshCw,
  Plus,
  Palette,
  ShieldCheck,
  FileText,
  Image as ImageIcon,
  BookMarked,
  FileSearch,
  Sparkles,
} from 'lucide-react';
import { api } from './api';
import type {
  PresetsResponse,
  ProjectAuditResponse,
  ProjectRegistration,
} from './types';
import { StagePipeline } from './components/StagePipeline';
import { StageDetailPanel } from './components/StageDetailPanel';
import { ManuscriptMetrics } from './components/ManuscriptMetrics';
import { ReadabilityPanel } from './components/ReadabilityPanel';
import { FigureStudio } from './components/FigureStudio';
import { CitationPanel, PdfPreviewPanel } from './components/CitationAndPdfPanels';
import { StylePackDrawer } from './components/StylePackDrawer';
import { NewProjectModal } from './components/NewProjectModal';

type TabId = 'pipeline' | 'metrics' | 'readability' | 'figures' | 'citations' | 'pdf';

export default function App() {
  const [projects, setProjects] = useState<ProjectRegistration[]>([]);
  const [activeId, setActiveId] = useState<string>('');
  const [audit, setAudit] = useState<ProjectAuditResponse | null>(null);
  const [presets, setPresets] = useState<PresetsResponse | null>(null);
  const [inkscapeOk, setInkscapeOk] = useState(false);
  const [selectedStageId, setSelectedStageId] = useState<string>('stage-5');
  const [tab, setTab] = useState<TabId>('pipeline');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [styleOpen, setStyleOpen] = useState(false);
  const [newOpen, setNewOpen] = useState(false);
  const [error, setError] = useState('');

  const loadAudit = useCallback(async (projectId: string) => {
    setBusy(true);
    setError('');
    try {
      const data = await api.audit(projectId);
      setAudit(data);
      setSelectedStageId((prev) =>
        data.stages.some((s) => s.id === prev) ? prev : data.manifest.currentStageId,
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const [h, pr, ps] = await Promise.all([
          api.health(),
          api.presets(),
          api.projects(),
        ]);
        setInkscapeOk(h.inkscapeAvailable);
        setPresets(pr);
        setProjects(ps);
        if (ps.length > 0) {
          setActiveId(ps[0].id);
          await loadAudit(ps[0].id);
        } else {
          setLoading(false);
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
        setLoading(false);
      }
    })();
  }, [loadAudit]);

  async function handleToggleChecklist(itemId: string, done: boolean) {
    if (!activeId) return;
    setBusy(true);
    try {
      const updated = await api.toggleChecklist(activeId, itemId, done);
      setAudit(updated);
    } finally {
      setBusy(false);
    }
  }

  async function handleSetCurrentStage(stageId: string) {
    if (!activeId) return;
    setBusy(true);
    try {
      const updated = await api.setCurrentStage(activeId, stageId);
      setAudit(updated);
    } finally {
      setBusy(false);
    }
  }

  const selectedStage =
    audit?.stages.find((s) => s.id === selectedStageId) ?? audit?.stages[0];

  return (
    <div className="min-h-screen bg-[#F6F8FB]">
      {/* Top Studio Header */}
      <header className="sticky top-0 z-30 border-b border-[#D4DFEB] bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#2D4259] text-white shadow-xs">
              <Layers className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-extrabold tracking-tight text-[#151F2B]">
                  PaperFlow Studio
                </h1>
                <span className="rounded-full bg-[#EEFAF7] px-2 py-0.5 text-[10px] font-bold text-[#1E594A]">
                  MIT Open Source
                </span>
              </div>
              <p className="text-[11px] text-[#5B7088]">
                有顺序 · 有门禁 · 可视化的团队科研论文工程控制台
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={activeId}
              onChange={(e) => {
                setActiveId(e.target.value);
                loadAudit(e.target.value);
              }}
              className="rounded-xl border border-[#CBD8E6] bg-[#FAFBFD] px-3 py-1.5 text-xs font-semibold text-[#162230] outline-none focus:border-[#4B83BE]"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setStyleOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#DEBA6B] bg-[#FFF9E8] px-3 py-1.5 text-xs font-semibold text-[#8B5614] hover:bg-[#FDE8BE]"
            >
              <Palette className="h-3.5 w-3.5" /> 团队风格包
            </button>

            <button
              type="button"
              onClick={() => setNewOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#CBD8E6] bg-white px-3 py-1.5 text-xs font-semibold text-[#2D4259] hover:bg-[#EDF2F7]"
            >
              <Plus className="h-3.5 w-3.5" /> 新建论文项目
            </button>

            <button
              type="button"
              disabled={busy || !activeId}
              onClick={() => activeId && loadAudit(activeId)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#2D4259] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#1E2E40] disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} /> 重新体检
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-5 px-5 py-6">
        {error && (
          <div className="rounded-xl border border-[#D97878] bg-[#FEF2F2] px-4 py-3 text-sm text-[#A63434]">
            后端连接或体检异常：{error}
          </div>
        )}

        {loading || !audit ? (
          <div className="rounded-2xl border border-[#D4DFEB] bg-white p-12 text-center text-sm text-[#5B7088]">
            正在加载论文工作流与实时门禁体检...
          </div>
        ) : (
          <>
            {/* Project Overview Banner */}
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#C9DCF0] bg-gradient-to-r from-[#F2F9FE] via-white to-[#EEFAF7] p-5 shadow-xs">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="rounded-full bg-[#2D4259] px-2.5 py-0.5 font-semibold text-white">
                    {audit.manifest.targetVenue}
                  </span>
                  <span className="rounded-full border border-[#B8CAE0] bg-white px-2.5 py-0.5 font-medium text-[#2D4259]">
                    模板：{String(audit.venuePreset.documentClass ?? 'IEEEtran')}
                  </span>
                  <span className="rounded-full border border-[#B6E0D7] bg-white px-2.5 py-0.5 font-medium text-[#1E594A]">
                    风格：{String(audit.stylePack.id ?? 'orangeinno-ieee')}
                  </span>
                </div>
                <h2 className="mt-2 text-lg font-bold text-[#151F2B]">{audit.manifest.title}</h2>
                {audit.manifest.notes && (
                  <p className="mt-1 text-xs text-[#5B7088]">{audit.manifest.notes}</p>
                )}
              </div>

              <div className="flex items-center gap-4">
                <div className="text-right">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[#5B7088]">
                    投稿就绪度
                  </div>
                  <div className="text-3xl font-extrabold text-[#162230]">
                    {audit.overallScore}%
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 text-center text-xs">
                  <div className="rounded-xl border border-[#D4DFEB] bg-white px-3 py-1.5">
                    <div className="font-mono font-bold text-[#162230]">
                      {audit.pdf.exists ? `${audit.pdf.pageCount} 页` : '—'}
                    </div>
                    <div className="text-[10px] text-[#64788F]">PDF 页数</div>
                  </div>
                  <div className="rounded-xl border border-[#D4DFEB] bg-white px-3 py-1.5">
                    <div className="font-mono font-bold text-[#162230]">
                      {audit.citations.totalCitedUnique} 篇
                    </div>
                    <div className="text-[10px] text-[#64788F]">引用文献</div>
                  </div>
                </div>
              </div>
            </div>

            {/* 6-Stage Interactive Pipeline */}
            <StagePipeline
              stages={audit.stages}
              selectedStageId={selectedStageId}
              currentStageId={audit.manifest.currentStageId}
              onSelect={(id) => {
                setSelectedStageId(id);
                setTab('pipeline');
              }}
            />

            {/* Sub-Workspace Navigation Tabs */}
            <div className="flex flex-wrap items-center gap-2 border-b border-[#D4DFEB] pb-2">
              {[
                { id: 'pipeline', label: '阶段门禁与清单', icon: ShieldCheck },
                { id: 'metrics', label: '6 模块与摘要体检', icon: FileText },
                {
                  id: 'readability',
                  label: `说人话与可读性 (均${audit.readability.avgSentenceWords}词)`,
                  icon: Sparkles,
                },
                {
                  id: 'figures',
                  label: `纯矢量配图墙 (${audit.figures.length})`,
                  icon: ImageIcon,
                },
                {
                  id: 'citations',
                  label: `引用核验台 (${audit.citations.totalCitedUnique})`,
                  icon: BookMarked,
                },
                {
                  id: 'pdf',
                  label: `PDF 逐页目检 (${audit.pdf.pageCount}页)`,
                  icon: FileSearch,
                },
              ].map((t) => {
                const Icon = t.icon;
                const active = tab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id as TabId)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-all ${
                      active
                        ? 'bg-[#2D4259] text-white shadow-xs'
                        : 'bg-white text-[#415368] hover:bg-[#EBF2F8]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" /> {t.label}
                  </button>
                );
              })}
            </div>

            {/* Active Workspace View */}
            {tab === 'pipeline' && selectedStage && (
              <StageDetailPanel
                stage={selectedStage}
                isCurrentStage={selectedStage.id === audit.manifest.currentStageId}
                busy={busy}
                onToggleItem={handleToggleChecklist}
                onSetCurrentStage={handleSetCurrentStage}
              />
            )}
            {tab === 'metrics' && <ManuscriptMetrics audit={audit} />}
            {tab === 'readability' && (
              <ReadabilityPanel
                readability={audit.readability}
                stylePack={audit.stylePack}
              />
            )}
            {tab === 'figures' && (
              <FigureStudio
                projectId={audit.project.id}
                figures={audit.figures}
                inkscapeAvailable={inkscapeOk}
                onRefresh={() => loadAudit(audit.project.id)}
              />
            )}
            {tab === 'citations' && <CitationPanel citations={audit.citations} />}
            {tab === 'pdf' && (
              <PdfPreviewPanel
                projectId={audit.project.id}
                pdf={audit.pdf}
                onRefresh={() => loadAudit(audit.project.id)}
              />
            )}
          </>
        )}
      </main>

      <StylePackDrawer
        open={styleOpen}
        stylePack={audit?.stylePack ?? {}}
        onClose={() => setStyleOpen(false)}
      />

      <NewProjectModal
        open={newOpen}
        presets={presets}
        onClose={() => setNewOpen(false)}
        onCreated={async (created) => {
          const ps = await api.projects();
          setProjects(ps);
          setActiveId(created.id);
          await loadAudit(created.id);
          setSelectedStageId('stage-0');
          setTab('pipeline');
        }}
      />
    </div>
  );
}
