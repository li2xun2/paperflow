import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Circle,
  Flag,
  ShieldCheck,
  ListChecks,
} from 'lucide-react';
import type { GateStatus, StageSummary } from '../types';

interface Props {
  stage: StageSummary;
  isCurrentStage: boolean;
  busy: boolean;
  onToggleItem: (itemId: string, done: boolean) => void;
  onSetCurrentStage: (stageId: string) => void;
}

function StatusPill({ status }: { status: GateStatus }) {
  if (status === 'pass') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#D4EFE8] px-2.5 py-0.5 text-xs font-semibold text-[#1E594A]">
        <CheckCircle2 className="h-3.5 w-3.5" /> PASS
      </span>
    );
  }
  if (status === 'warn') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#FDE8BE] px-2.5 py-0.5 text-xs font-semibold text-[#8B5614]">
        <AlertTriangle className="h-3.5 w-3.5" /> WARN
      </span>
    );
  }
  if (status === 'fail') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#FADAD7] px-2.5 py-0.5 text-xs font-semibold text-[#A63434]">
        <XCircle className="h-3.5 w-3.5" /> FAIL
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-[#EDF2F7] px-2.5 py-0.5 text-xs font-semibold text-[#475569]">
      <Circle className="h-3.5 w-3.5" /> PENDING
    </span>
  );
}

export function StageDetailPanel({
  stage,
  isCurrentStage,
  busy,
  onToggleItem,
  onSetCurrentStage,
}: Props) {
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Automated Gates */}
      <div className="rounded-2xl border border-[#D4DFEB] bg-white p-5 shadow-xs lg:col-span-7">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-[#4B83BE]" />
            <div>
              <h3 className="text-base font-bold text-[#162230]">
                {stage.code} · {stage.title} — 自动门禁体检
              </h3>
              <p className="text-xs text-[#5B7088]">{stage.description}</p>
            </div>
          </div>
          {!isCurrentStage && (
            <button
              type="button"
              disabled={busy}
              onClick={() => onSetCurrentStage(stage.id)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#B8CAE0] bg-[#F1F8FE] px-3 py-1.5 text-xs font-semibold text-[#2D4259] hover:bg-[#DCECF9] disabled:opacity-50"
            >
              <Flag className="h-3.5 w-3.5" /> 设为当前推进阶段
            </button>
          )}
        </div>

        <div className="space-y-3">
          {stage.gates.map((g) => (
            <div
              key={g.id}
              className="rounded-xl border border-[#E2EAF2] bg-[#FAFBFD] p-4 transition-colors hover:bg-white"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <StatusPill status={g.status} />
                  <span className="text-sm font-bold text-[#162230]">{g.label}</span>
                </div>
                {g.metricValue && (
                  <span className="rounded-md border border-[#CBD8E6] bg-white px-2.5 py-0.5 font-mono text-xs font-semibold text-[#2D4259]">
                    {g.metricValue}
                  </span>
                )}
              </div>
              <p className="mt-2 text-sm text-[#1F2F42]">{g.summary}</p>
              {g.detail && (
                <p className="mt-1 text-xs text-[#64788F]">{g.detail}</p>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Human Checklist */}
      <div className="rounded-2xl border border-[#D4DFEB] bg-white p-5 shadow-xs lg:col-span-5">
        <div className="mb-4 flex items-center gap-2">
          <ListChecks className="h-5 w-5 text-[#4C9D92]" />
          <div>
            <h3 className="text-base font-bold text-[#162230]">阶段必做清单（持久保存）</h3>
            <p className="text-xs text-[#5B7088]">
              勾选状态直接写入 <code>paper.manifest.json</code>，团队协同同步进度
            </p>
          </div>
        </div>

        <div className="space-y-2.5">
          {stage.checklist.map((item) => (
            <label
              key={item.id}
              className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-all ${
                item.done
                  ? 'border-[#B6E0D7] bg-[#F1FAF7]'
                  : 'border-[#E2E8F0] bg-[#FAFBFD] hover:border-[#94ADC6]'
              }`}
            >
              <input
                type="checkbox"
                checked={item.done}
                disabled={busy}
                onChange={(e) => onToggleItem(item.id, e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-[#8FA8C2] accent-[#2D4259]"
              />
              <div className="flex-1">
                <div
                  className={`text-sm font-medium ${
                    item.done ? 'text-[#265D4E] line-through opacity-80' : 'text-[#162230]'
                  }`}
                >
                  {item.title}
                </div>
                {item.note && (
                  <div className="mt-1 rounded-md bg-[#FFF9E8] px-2 py-1 text-xs text-[#8B5614]">
                    复盘备注：{item.note}
                  </div>
                )}
              </div>
            </label>
          ))}
        </div>
      </div>
    </div>
  );
}
