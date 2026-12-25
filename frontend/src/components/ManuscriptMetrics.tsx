import { BookOpenCheck, CheckCircle2, AlertTriangle, FileText } from 'lucide-react';
import type { ProjectAuditResponse } from '../types';

interface Props {
  audit: ProjectAuditResponse;
}

export function ManuscriptMetrics({ audit }: Props) {
  const abs = audit.abstractStats;
  const charPct = Math.min(100, Math.round((abs.chars / Math.max(1, abs.maxChars)) * 100));
  const wordPct = Math.min(100, Math.round((abs.words / Math.max(1, abs.idealWordsMax)) * 100));
  const topSections = audit.sections.filter((s) => s.level === 1);
  const maxWords = Math.max(1, ...topSections.map((s) => s.words));
  const formula = (audit.stylePack?.abstractFormula as {
    beats?: Array<{ slot: string; rule: string }>;
  }) ?? { beats: [] };

  return (
    <div className="space-y-5">
      {/* Abstract Dual Redline Card */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#D4DFEB] bg-white p-5 shadow-xs lg:col-span-7">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-[#4B83BE]" />
              <h3 className="text-base font-bold text-[#162230]">摘要双红线体检</h3>
            </div>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                abs.chars > abs.maxChars
                  ? 'bg-[#FADAD7] text-[#A63434]'
                  : abs.words > abs.idealWordsMax
                    ? 'bg-[#FDE8BE] text-[#8B5614]'
                    : 'bg-[#D4EFE8] text-[#1E594A]'
              }`}
            >
              {abs.chars > abs.maxChars
                ? '超投稿系统字符上限'
                : abs.words > abs.idealWordsMax
                  ? '字符合规 · 词数建议精炼'
                  : '双项完美达标'}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-[#E2E8F0] bg-[#FAFBFD] p-3.5">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-medium text-[#5B7088]">投稿系统硬上限（字符）</span>
                <span className="font-mono text-sm font-bold text-[#162230]">
                  {abs.chars} / {abs.maxChars}
                </span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
                <div
                  className={`h-full rounded-full ${
                    abs.chars > abs.maxChars ? 'bg-[#C93A3A]' : 'bg-[#4C9D92]'
                  }`}
                  style={{ width: `${charPct}%` }}
                />
              </div>
            </div>

            <div className="rounded-xl border border-[#E2E8F0] bg-[#FAFBFD] p-3.5">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-medium text-[#5B7088]">团队精炼目标（英文词数）</span>
                <span className="font-mono text-sm font-bold text-[#162230]">
                  {abs.words} / ≤ {abs.idealWordsMax} 词
                </span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
                <div
                  className={`h-full rounded-full ${
                    abs.words > abs.idealWordsMax ? 'bg-[#D9903F]' : 'bg-[#4C9D92]'
                  }`}
                  style={{ width: `${wordPct}%` }}
                />
              </div>
            </div>
          </div>

          <div className="mt-4 rounded-xl border border-[#E4ECF4] bg-[#F7FAFD] p-3.5 text-xs leading-relaxed text-[#2D4259]">
            {abs.plain || '尚未在 LaTeX 中检测到 \\begin{abstract} 内容。'}
          </div>
        </div>

        {/* 4-Slot Abstract Formula from Style Pack */}
        <div className="rounded-2xl border border-[#DEBA6B] bg-[#FFFDF6] p-5 shadow-xs lg:col-span-5">
          <div className="mb-3 flex items-center gap-2">
            <BookOpenCheck className="h-5 w-5 text-[#D9903F]" />
            <h3 className="text-base font-bold text-[#162230]">
              当前风格包 · 摘要 4 槽位黄金公式
            </h3>
          </div>
          <div className="space-y-2.5">
            {(formula.beats ?? []).map((b) => (
              <div
                key={b.slot}
                className="rounded-xl border border-[#F2DFB4] bg-white p-3"
              >
                <div className="text-xs font-bold text-[#8B5614]">{b.slot}</div>
                <div className="mt-1 text-xs text-[#415368]">{b.rule}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Section Balance & Caption Conciseness */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#D4DFEB] bg-white p-5 shadow-xs lg:col-span-6">
          <h3 className="mb-3 text-base font-bold text-[#162230]">
            各一级章节篇幅分布（词数）
          </h3>
          <div className="space-y-3">
            {topSections.map((sec) => (
              <div key={sec.title}>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#1E2E40]">{sec.title}</span>
                  <span className="font-mono text-[#5B7088]">{sec.words} words</span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#EDF2F7]">
                  <div
                    className="h-full rounded-full bg-[#699BE0]"
                    style={{ width: `${Math.max(4, Math.round((sec.words / maxWords) * 100))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-[#D4DFEB] bg-white p-5 shadow-xs lg:col-span-6">
          <h3 className="mb-3 text-base font-bold text-[#162230]">
            图注 / 表注极简度核查（≤ 28 词）
          </h3>
          <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
            {audit.captions.map((cap, idx) => (
              <div
                key={`${cap.label}-${idx}`}
                className="flex items-start justify-between gap-3 rounded-xl border border-[#E2EAF2] bg-[#FAFBFD] p-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-[#E7EEF6] px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase text-[#2D4259]">
                      {cap.kind}
                    </span>
                    <span className="truncate font-mono text-xs text-[#5B7088]">
                      {cap.label}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#2D4259]">{cap.text}</p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {cap.status === 'pass' ? (
                    <CheckCircle2 className="h-4 w-4 text-[#369A48]" />
                  ) : (
                    <AlertTriangle className="h-4 w-4 text-[#D9903F]" />
                  )}
                  <span className="font-mono text-xs font-semibold text-[#2D4259]">
                    {cap.words}w
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
