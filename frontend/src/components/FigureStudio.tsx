import { useState } from 'react';
import { Sparkles, RefreshCw, CheckCircle2, AlertTriangle, Maximize2, X } from 'lucide-react';
import { api } from '../api';
import type { FigureAsset } from '../types';

interface Props {
  projectId: string;
  figures: FigureAsset[];
  inkscapeAvailable: boolean;
  onRefresh: () => void;
}

export function FigureStudio({
  projectId,
  figures,
  inkscapeAvailable,
  onRefresh,
}: Props) {
  const [exporting, setExporting] = useState<string | null>(null);
  const [toast, setToast] = useState<string>('');
  const [zoomSrc, setZoomSrc] = useState<{ src: string; title: string } | null>(null);
  const [filter, setFilter] = useState<'all' | 'svg' | 'referenced'>('all');

  const filtered = figures.filter((f) => {
    if (filter === 'svg') return f.ext === 'svg';
    if (filter === 'referenced') return f.referencedInTex;
    return true;
  });

  async function handleExport(svgPath: string, name: string) {
    setExporting(svgPath);
    setToast('');
    try {
      const res = await api.exportSvg(projectId, svgPath);
      setToast(
        `Inkscape 已导出 ${name} → 纯矢量 PDF（${res.result.pdfSizeKb} KB）+ 220 DPI 预览图`,
      );
      onRefresh();
    } catch (e) {
      setToast(`导出失败：${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setExporting(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D4DFEB] bg-white p-4 shadow-xs">
        <div>
          <h3 className="text-base font-bold text-[#162230]">纯矢量配图资产墙（SVG + Inkscape 闭环）</h3>
          <p className="text-xs text-[#5B7088]">
            支持预览论文引用图与莫兰迪纯矢量 SVG 源码；点击 SVG 卡片上的导出按钮即可直接调用本地{' '}
            <code>inkscape.com</code> 生成最新 PDF 与 220 DPI 预览图。
          </p>
        </div>
        <div className="flex items-center gap-2">
          {(['all', 'svg', 'referenced'] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setFilter(k)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                filter === k
                  ? 'bg-[#2D4259] text-white'
                  : 'border border-[#CBD8E6] bg-[#FAFBFD] text-[#2D4259] hover:bg-[#EDF2F7]'
              }`}
            >
              {k === 'all'
                ? `全部 (${figures.length})`
                : k === 'svg'
                  ? `可编辑 SVG (${figures.filter((x) => x.ext === 'svg').length})`
                  : `正文实引 (${figures.filter((x) => x.referencedInTex).length})`}
            </button>
          ))}
        </div>
      </div>

      {toast && (
        <div className="rounded-xl border border-[#74ABA3] bg-[#EEFAF7] px-4 py-2.5 text-xs font-medium text-[#1E594A]">
          {toast}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((fig) => {
          const previewUrl = fig.previewPath
            ? api.assetUrl(fig.previewPath)
            : fig.ext === 'svg'
              ? api.assetUrl(fig.path)
              : '';
          return (
            <div
              key={fig.path}
              className="flex flex-col overflow-hidden rounded-2xl border border-[#D4DFEB] bg-white shadow-xs transition-shadow hover:shadow-md"
            >
              <div className="relative flex h-48 items-center justify-center bg-[#F6F8FB] p-3">
                {previewUrl ? (
                  <>
                    <img
                      src={`${previewUrl}&t=${fig.sizeKb}`}
                      alt={fig.name}
                      className="max-h-full max-w-full rounded object-contain"
                    />
                    <button
                      type="button"
                      onClick={() => setZoomSrc({ src: previewUrl, title: fig.name })}
                      className="absolute right-2.5 bottom-2.5 rounded-lg bg-white/90 p-1.5 text-[#2D4259] shadow-xs hover:bg-white"
                      title="放大查看"
                    >
                      <Maximize2 className="h-4 w-4" />
                    </button>
                  </>
                ) : (
                  <div className="text-center text-xs text-[#64788F]">
                    纯矢量 PDF（{fig.sizeKb} KB）
                  </div>
                )}

                <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1.5">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                      fig.isVector
                        ? 'bg-[#D4EFE8] text-[#1E594A]'
                        : 'bg-[#FDE8BE] text-[#8B5614]'
                    }`}
                  >
                    {fig.isVector ? `矢量 · ${fig.ext}` : `位图 · ${fig.ext}`}
                  </span>
                  {fig.referencedInTex && (
                    <span className="rounded-full bg-[#DCECF9] px-2 py-0.5 text-[10px] font-bold text-[#2D4259]">
                      正文引用
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-1 flex-col justify-between p-4">
                <div>
                  <div className="truncate font-mono text-xs font-bold text-[#162230]">
                    {fig.name}
                  </div>
                  <div className="mt-1 flex items-center justify-between text-[11px] text-[#5B7088]">
                    <span>目录：{fig.relDir}</span>
                    <span className="font-mono">{fig.sizeKb} KB</span>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#EDF2F7] pt-3">
                  {fig.ext === 'svg' ? (
                    <>
                      <span className="inline-flex items-center gap-1 text-[11px]">
                        {fig.svgHasForbiddenFilter ? (
                          <>
                            <AlertTriangle className="h-3.5 w-3.5 text-[#C93A3A]" />
                            <span className="text-[#A63434]">含 feDropShadow</span>
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="h-3.5 w-3.5 text-[#369A48]" />
                            <span className="text-[#1E594A]">SVG 1.1 纯矢量</span>
                          </>
                        )}
                      </span>
                      <button
                        type="button"
                        disabled={!inkscapeAvailable || exporting === fig.path}
                        onClick={() => handleExport(fig.path, fig.name)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#2D4259] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#1E2E40] disabled:opacity-50"
                      >
                        {exporting === fig.path ? (
                          <RefreshCw className="h-3 w-3 animate-spin" />
                        ) : (
                          <Sparkles className="h-3 w-3" />
                        )}
                        Inkscape 导 PDF
                      </button>
                    </>
                  ) : (
                    <span className="text-[11px] text-[#64788F]">
                      {fig.isVector
                        ? '纯矢量输出，可直接嵌 LaTeX'
                        : '实拍截屏或参考位图（概念图建议切 SVG）'}
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {zoomSrc && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-6"
          onClick={() => setZoomSrc(null)}
        >
          <div
            className="relative max-h-[90vh] max-w-5xl overflow-auto rounded-2xl bg-white p-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <span className="font-mono text-sm font-bold text-[#162230]">{zoomSrc.title}</span>
              <button
                type="button"
                onClick={() => setZoomSrc(null)}
                className="rounded-lg p-1 text-[#5B7088] hover:bg-[#EDF2F7]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <img src={zoomSrc.src} alt={zoomSrc.title} className="max-h-[78vh] w-auto rounded" />
          </div>
        </div>
      )}
    </div>
  );
}
