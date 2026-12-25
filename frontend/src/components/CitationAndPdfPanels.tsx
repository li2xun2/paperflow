import { useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  FileSearch,
  RefreshCw,
  BookMarked,
} from 'lucide-react';
import { api } from '../api';
import type { CitationAudit, PdfAudit } from '../types';

export function CitationPanel({ citations }: { citations: CitationAudit }) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <div className="rounded-xl border border-[#D4DFEB] bg-white p-4">
          <div className="text-xs text-[#5B7088]">正文实引去重数</div>
          <div className="mt-1 text-2xl font-bold text-[#162230]">{citations.totalCitedUnique}</div>
        </div>
        <div className="rounded-xl border border-[#D4DFEB] bg-white p-4">
          <div className="text-xs text-[#5B7088]">.bib 条目总数</div>
          <div className="mt-1 text-2xl font-bold text-[#162230]">{citations.totalBibEntries}</div>
        </div>
        <div className="rounded-xl border border-[#D4DFEB] bg-white p-4">
          <div className="text-xs text-[#5B7088]">缺失条目（红线）</div>
          <div
            className={`mt-1 text-2xl font-bold ${
              citations.missingInBib.length > 0 ? 'text-[#C93A3A]' : 'text-[#369A48]'
            }`}
          >
            {citations.missingInBib.length}
          </div>
        </div>
        <div className="rounded-xl border border-[#D4DFEB] bg-white p-4">
          <div className="text-xs text-[#5B7088]">未引用冗余条目</div>
          <div
            className={`mt-1 text-2xl font-bold ${
              citations.unusedInBib.length > 0 ? 'text-[#D9903F]' : 'text-[#369A48]'
            }`}
          >
            {citations.unusedInBib.length}
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#D4DFEB] bg-white shadow-xs">
        <div className="flex items-center gap-2 border-b border-[#E2EAF2] bg-[#F7FAFD] px-5 py-3">
          <BookMarked className="h-4 w-4 text-[#4B83BE]" />
          <h3 className="text-sm font-bold text-[#162230]">
            正文首次出现引用顺序清单（IEEE 顺序角标核验）
          </h3>
        </div>
        <div className="max-h-[480px] overflow-auto">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-[#F1F5F9] text-[#475569]">
              <tr>
                <th className="px-4 py-2.5 font-semibold">角标</th>
                <th className="px-4 py-2.5 font-semibold">Cite Key</th>
                <th className="px-4 py-2.5 font-semibold">题名 / 会议期刊</th>
                <th className="px-4 py-2.5 font-semibold">年份</th>
                <th className="px-4 py-2.5 font-semibold">核验状态</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDF2F7]">
              {citations.orderedCitations.map((c) => (
                <tr key={c.key} className="hover:bg-[#FAFBFD]">
                  <td className="px-4 py-2.5 font-mono font-bold text-[#2D4259]">[{c.order}]</td>
                  <td className="px-4 py-2.5 font-mono text-[#4B83BE]">{c.key}</td>
                  <td className="max-w-md px-4 py-2.5">
                    <div className="font-medium text-[#162230]">{c.title || '—'}</div>
                    <div className="mt-0.5 text-[11px] text-[#64788F]">
                      {c.authors} {c.venue ? `· ${c.venue}` : ''}
                    </div>
                  </td>
                  <td className="px-4 py-2.5 font-mono text-[#2D4259]">{c.year || '—'}</td>
                  <td className="px-4 py-2.5">
                    {!c.inBib ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#FADAD7] px-2 py-0.5 font-semibold text-[#A63434]">
                        <XCircle className="h-3.5 w-3.5" /> 缺失
                      </span>
                    ) : c.hasDoiOrUrl ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#D4EFE8] px-2 py-0.5 font-semibold text-[#1E594A]">
                        <CheckCircle2 className="h-3.5 w-3.5" /> 完整 + DOI
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#FDE8BE] px-2 py-0.5 font-semibold text-[#8B5614]">
                        <AlertTriangle className="h-3.5 w-3.5" /> 已匹配（无DOI）
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function PdfPreviewPanel({
  projectId,
  pdf,
  onRefresh,
}: {
  projectId: string;
  pdf: PdfAudit;
  onRefresh: () => void;
}) {
  const [rendering, setRendering] = useState(false);

  async function handleRender() {
    setRendering(true);
    try {
      await api.renderPdfPages(projectId);
      onRefresh();
    } finally {
      setRendering(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D4DFEB] bg-white p-5 shadow-xs">
        <div className="flex items-center gap-3">
          <FileSearch className="h-5 w-5 text-[#4B83BE]" />
          <div>
            <h3 className="text-base font-bold text-[#162230]">
              终稿 PDF 逐页视觉目检（pypdfium2 + pypdf 宽松协议引擎）
            </h3>
            <p className="text-xs text-[#5B7088]">
              {pdf.exists
                ? `${pdf.pageCount} 页 · ${pdf.sizeMb} MB · 字体嵌入 ${pdf.embeddedFonts}/${pdf.totalFonts} · 注释/外链 ${pdf.annotationCount}`
                : '尚未检测到已编译 PDF 文件'}
            </p>
          </div>
        </div>
        {pdf.exists && (
          <button
            type="button"
            disabled={rendering}
            onClick={handleRender}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#2D4259] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E2E40] disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${rendering ? 'animate-spin' : ''}`} />
            {pdf.pageThumbnails.length > 0 ? '重新渲染全部页缩略图' : '一键渲染逐页缩略图'}
          </button>
        )}
      </div>

      {pdf.pageThumbnails.length > 0 ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {pdf.pageThumbnails.map((url, idx) => (
            <div
              key={url}
              className="overflow-hidden rounded-2xl border border-[#D4DFEB] bg-white p-3 shadow-xs"
            >
              <div className="mb-2 flex items-center justify-between text-xs font-semibold text-[#2D4259]">
                <span>Page {idx + 1}</span>
                <span className="text-[11px] font-normal text-[#64788F]">双栏版面目检</span>
              </div>
              <img
                src={`${url}?t=${pdf.sizeMb}`}
                alt={`Page ${idx + 1}`}
                className="w-full rounded border border-[#E2E8F0]"
              />
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-[#B8CAE0] bg-white p-10 text-center text-sm text-[#5B7088]">
          点击右上角「一键渲染逐页缩略图」，即可在页面内并排检查每一页的排版留白与图文对齐。
        </div>
      )}
    </div>
  );
}
