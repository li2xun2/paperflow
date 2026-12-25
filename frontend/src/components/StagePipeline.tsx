import { CheckCircle2, AlertTriangle, XCircle, CircleDashed } from 'lucide-react';
import type { GateStatus, StageSummary } from '../types';

interface Props {
  stages: StageSummary[];
  selectedStageId: string;
  currentStageId: string;
  onSelect: (id: string) => void;
}

const statusMeta: Record<
  GateStatus,
  {
    ring: string;
    bg: string;
    badge: string;
    bar: string;
    label: string;
    Icon: typeof CheckCircle2;
  }
> = {
  pass: {
    ring: 'border-[#74ABA3]',
    bg: 'bg-[#EEFAF7]',
    badge: 'bg-[#D4EFE8] text-[#1E594A]',
    bar: 'bg-[#4C9D92]',
    label: '已过门禁',
    Icon: CheckCircle2,
  },
  warn: {
    ring: 'border-[#DEBA6B]',
    bg: 'bg-[#FFF9E8]',
    badge: 'bg-[#FDE8BE] text-[#8B5614]',
    bar: 'bg-[#D9903F]',
    label: '需关注',
    Icon: AlertTriangle,
  },
  fail: {
    ring: 'border-[#D97878]',
    bg: 'bg-[#FEF2F2]',
    badge: 'bg-[#FADAD7] text-[#A63434]',
    bar: 'bg-[#C93A3A]',
    label: '门禁阻塞',
    Icon: XCircle,
  },
  pending: {
    ring: 'border-[#CBD5E1]',
    bg: 'bg-white',
    badge: 'bg-[#EDF2F7] text-[#475569]',
    bar: 'bg-[#94A3B8]',
    label: '待开始',
    Icon: CircleDashed,
  },
};

export function StagePipeline({
  stages,
  selectedStageId,
  currentStageId,
  onSelect,
}: Props) {
  return (
    <div className="rounded-2xl border border-[#D4DFEB] bg-white p-5 shadow-xs">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold tracking-wide text-[#2D4259] uppercase">
            研究论文工程流水线 · Stage 0 → Stage 5
          </h2>
          <p className="mt-0.5 text-xs text-[#5B7088]">
            点击任意阶段查看必做清单、自动体检门禁与一键执行动作；实线框标注当前推进焦点。
          </p>
        </div>
        <div className="hidden items-center gap-3 text-xs text-[#5B7088] sm:flex">
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-[#4C9D92]" /> 通过
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-[#D9903F]" /> 提示/待勾
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-[#C93A3A]" /> 阻塞
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-6">
        {stages.map((st) => {
          const meta = statusMeta[st.status];
          const Icon = meta.Icon;
          const isSelected = st.id === selectedStageId;
          const isCurrent = st.id === currentStageId;
          return (
            <button
              key={st.id}
              type="button"
              onClick={() => onSelect(st.id)}
              className={`group relative flex flex-col justify-between rounded-xl border-2 p-3.5 text-left transition-all ${
                isSelected
                  ? `${meta.ring} ${meta.bg} shadow-sm`
                  : 'border-[#E2E8F0] bg-[#FAFBFD] hover:border-[#94ADC6] hover:bg-white'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-bold tracking-wider text-[#5B7088]">
                    {st.code}
                  </span>
                  <Icon
                    className={`h-4 w-4 ${
                      st.status === 'pass'
                        ? 'text-[#369A48]'
                        : st.status === 'warn'
                          ? 'text-[#D9903F]'
                          : st.status === 'fail'
                            ? 'text-[#C93A3A]'
                            : 'text-[#94A3B8]'
                    }`}
                  />
                </div>
                <div className="mt-1.5 text-sm font-bold text-[#162230]">
                  {st.shortTitle}
                </div>
                <div className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-[#5B7088]">
                  {st.description}
                </div>
              </div>

              <div className="mt-3">
                <div className="mb-1 flex items-center justify-between text-[11px]">
                  <span className={`rounded-full px-2 py-0.5 font-medium ${meta.badge}`}>
                    {meta.label}
                  </span>
                  <span className="font-semibold text-[#2D4259]">{st.progressPct}%</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${meta.bar}`}
                    style={{ width: `${st.progressPct}%` }}
                  />
                </div>
              </div>

              {isCurrent && (
                <span className="absolute -top-2.5 right-3 rounded-full bg-[#2D4259] px-2 py-0.5 text-[10px] font-semibold text-white">
                  当前焦点
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
