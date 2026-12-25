import { X, Palette, BookOpen } from 'lucide-react';

interface Props {
  open: boolean;
  stylePack: Record<string, unknown>;
  onClose: () => void;
}

export function StylePackDrawer({ open, stylePack, onClose }: Props) {
  if (!open) return null;

  const playbook = (stylePack.sectionPlaybook as Array<{
    id: string;
    title: string;
    budget: string;
    logic: string;
    redlines: string[];
  }>) ?? [];

  const figSys = (stylePack.figureDesignSystem as {
    preferredEngine?: string;
    primaryInk?: string;
    palette?: Array<{ name: string; fill: string; stroke: string }>;
    rules?: string[];
  }) ?? {};

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40" onClick={onClose}>
      <div
        className="flex h-full w-full max-w-xl flex-col bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#E2EAF2] px-6 py-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-[#4C9D92]">
              Pluggable Style Pack · 可插拔科研风格包
            </div>
            <h2 className="text-lg font-bold text-[#162230]">
              {String(stylePack.name ?? '默认风格包')}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#5B7088] hover:bg-[#EDF2F7]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto p-6">
          <p className="rounded-xl border border-[#DCECF9] bg-[#F1F8FE] p-3.5 text-xs leading-relaxed text-[#2D4259]">
            {String(stylePack.description ?? '')}
          </p>

          <div>
            <div className="mb-3 flex items-center gap-2 text-sm font-bold text-[#162230]">
              <BookOpen className="h-4 w-4 text-[#4B83BE]" /> 6 大模块书写逻辑与红线
            </div>
            <div className="space-y-3">
              {playbook.map((sec) => (
                <div
                  key={sec.id}
                  className="rounded-xl border border-[#E2EAF2] bg-[#FAFBFD] p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#162230]">{sec.title}</span>
                    <span className="rounded-full bg-[#E7EEF6] px-2 py-0.5 text-[10px] font-semibold text-[#2D4259]">
                      {sec.budget}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-[#2D4259]">{sec.logic}</p>
                  <ul className="mt-2 space-y-1">
                    {sec.redlines.map((r) => (
                      <li key={r} className="text-[11px] text-[#8B5614]">
                        • {r}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-3 flex items-center gap-2 text-sm font-bold text-[#162230]">
              <Palette className="h-4 w-4 text-[#D9903F]" /> 莫兰迪纯矢量插画色板
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {(figSys.palette ?? []).map((p) => (
                <div
                  key={p.name}
                  className="flex items-center gap-2.5 rounded-xl border border-[#E2EAF2] p-2.5"
                >
                  <span
                    className="h-7 w-7 shrink-0 rounded-full border-2"
                    style={{ backgroundColor: p.fill, borderColor: p.stroke }}
                  />
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold text-[#162230]">{p.name}</div>
                    <div className="font-mono text-[10px] text-[#64788F]">
                      {p.fill} / {p.stroke}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
