import { useState } from 'react';
import {
  Gauge,
  Hash,
  AlignJustify,
  MessageSquareWarning,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Image as ImageIcon,
} from 'lucide-react';
import type { ReadabilityAudit } from '../types';

interface Props {
  readability: ReadabilityAudit;
  stylePack: Record<string, unknown>;
}

type FilterKey = 'long' | 'numeric' | 'wall' | 'jargon';

export function ReadabilityPanel({ readability, stylePack }: Props) {
  const defaultTab: FilterKey =
    readability.numericClutterParagraphs.length > 0
      ? 'numeric'
      : readability.longSentences.length > 0
        ? 'long'
        : readability.wallParagraphs.length > 0
          ? 'wall'
          : 'jargon';
  const [activeTab, setActiveTab] = useState<FilterKey>(defaultTab);

  const rules = (stylePack.readabilityRules as {
    terminologyWhitelist?: string[];
  }) ?? {};

  const [minIdeal, maxIdeal] = readability.idealSentenceRange;
  const avgOk =
    readability.avgSentenceWords >= minIdeal &&
    readability.avgSentenceWords <= maxIdeal;

  return (
    <div className="space-y-5">
      {/* Top 4 Cognitive-Load KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#D4DFEB] bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#5B7088]">全篇平均句长</span>
            <Gauge className="h-4 w-4 text-[#4B83BE]" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span
              className={`font-mono text-2xl font-extrabold ${
                avgOk ? 'text-[#265D4E]' : 'text-[#8B5614]'
              }`}
            >
              {readability.avgSentenceWords} 词
            </span>
            <span className="text-[11px] text-[#64788F]">
              理想 {minIdeal}–{maxIdeal} 词
            </span>
          </div>
          <div className="mt-1 text-[11px] text-[#64788F]">
            共扫描 {readability.totalSentences} 句 / {readability.totalParagraphs} 段
          </div>
        </div>

        <div className="rounded-2xl border border-[#D4DFEB] bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#5B7088]">
              憋死长句 (&gt;{readability.maxSentenceThreshold}词)
            </span>
            <AlignJustify className="h-4 w-4 text-[#D9903F]" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span
              className={`font-mono text-2xl font-extrabold ${
                readability.longSentences.length === 0 ? 'text-[#265D4E]' : 'text-[#8B5614]'
              }`}
            >
              {readability.longSentences.length} 句
            </span>
            <span className="text-[11px] text-[#64788F]">建议拆成 前因 + 后果</span>
          </div>
          <div className="mt-1 text-[11px] text-[#64788F]">
            双栏文字墙 (&gt;{readability.maxParagraphThreshold}词)：{readability.wallParagraphs.length} 段
          </div>
        </div>

        <div className="rounded-2xl border border-[#D4DFEB] bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#5B7088]">满篇数字 / 抄表段</span>
            <Hash className="h-4 w-4 text-[#C93A3A]" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span
              className={`font-mono text-2xl font-extrabold ${
                readability.numericClutterParagraphs.length === 0
                  ? 'text-[#265D4E]'
                  : 'text-[#A63434]'
              }`}
            >
              {readability.numericClutterParagraphs.length} 段
            </span>
            <span className="text-[11px] text-[#64788F]">数字密度 &gt; 6 / 百词</span>
          </div>
          <div className="mt-1 text-[11px] text-[#64788F]">
            铁律：明细放表格，正文只留 1–2 对锚点
          </div>
        </div>

        <div className="rounded-2xl border border-[#D4DFEB] bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#5B7088]">AI 黑话 / 自造词 / 括号</span>
            <MessageSquareWarning className="h-4 w-4 text-[#8468B4]" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span
              className={`font-mono text-2xl font-extrabold ${
                readability.jargonHits.length === 0 ? 'text-[#265D4E]' : 'text-[#8B5614]'
              }`}
            >
              {readability.jargonHits.length} 处
            </span>
            <span className="text-[11px] text-[#64788F]">说人话反向雷达</span>
          </div>
          <div className="mt-1 text-[11px] text-[#64788F]">
            白名单锁定 {(rules.terminologyWhitelist ?? []).length} 个核心术语
          </div>
        </div>
      </div>

      {/* Terminology Whitelist Strip */}
      {(rules.terminologyWhitelist ?? []).length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#DCECF9] bg-[#F2F9FE] px-4 py-3 text-xs">
          <span className="font-bold text-[#2D4259]">全篇锁定术语白名单（绝不换马甲造新词）：</span>
          {(rules.terminologyWhitelist ?? []).map((term) => (
            <span
              key={term}
              className="rounded-full border border-[#B8CAE0] bg-white px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#1E3A5F]"
            >
              {term}
            </span>
          ))}
        </div>
      )}

      {/* Figure-Text Grounding Matrix ("短图注 + 正文按图说话") */}
      <div className="overflow-hidden rounded-2xl border border-[#D4DFEB] bg-white shadow-xs">
        <div className="flex items-center justify-between border-b border-[#E2EAF2] bg-[#F7FAFD] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <ImageIcon className="h-4 w-4 text-[#4C9D92]" />
            <h3 className="text-sm font-bold text-[#162230]">
              「短图注 + 正文按图说话」图文耦合核查
            </h3>
          </div>
          <span className="text-[11px] text-[#5B7088]">
            图注只当门牌号（≤28词），图内机理与分区必须在正文按视觉顺序讲透
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F1F5F9] text-[#475569]">
              <tr>
                <th className="px-4 py-2.5 font-semibold">图标签</th>
                <th className="px-4 py-2.5 font-semibold">图注词数</th>
                <th className="px-4 py-2.5 font-semibold">正文引用 / 讲解词数</th>
                <th className="px-4 py-2.5 font-semibold">分区导游词</th>
                <th className="px-4 py-2.5 font-semibold">诊断结论</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDF2F7]">
              {readability.figureGrounding.map((fg) => (
                <tr key={fg.label} className="hover:bg-[#FAFBFD]">
                  <td className="px-4 py-2.5 font-mono font-bold text-[#2D4259]">{fg.label}</td>
                  <td className="px-4 py-2.5 font-mono">{fg.captionWords} 词</td>
                  <td className="px-4 py-2.5 font-mono">
                    {fg.bodyMentions} 次 / {fg.walkthroughWords} 词
                  </td>
                  <td className="px-4 py-2.5">
                    {fg.hasSpatialCues ? (
                      <span className="rounded-full bg-[#D4EFE8] px-2 py-0.5 text-[11px] font-semibold text-[#1E594A]">
                        已呼应分区
                      </span>
                    ) : (
                      <span className="rounded-full bg-[#FDE8BE] px-2 py-0.5 text-[11px] font-semibold text-[#8B5614]">
                        缺分区指代
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="flex items-center gap-1.5">
                      {fg.status === 'pass' ? (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#369A48]" />
                      ) : fg.status === 'fail' ? (
                        <XCircle className="h-3.5 w-3.5 shrink-0 text-[#C93A3A]" />
                      ) : (
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[#D9903F]" />
                      )}
                      <span className="text-[#2D4259]">{fg.advice}</span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Interactive Sentence & Paragraph Mirror ("原句照妖镜") */}
      <div className="rounded-2xl border border-[#D4DFEB] bg-white p-5 shadow-xs">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-[#162230]">原句照妖镜（直接定位最读累的段落与句子）</h3>
            <p className="text-xs text-[#5B7088]">
              切换不同维度，直接查看正文里超标的具体原句，改稿时逐条消掉即可大幅降低阅读负荷。
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['numeric', `满篇数字 (${readability.numericClutterParagraphs.length})`],
                ['long', `憋死长句 (${readability.longSentences.length})`],
                ['wall', `双栏文字墙 (${readability.wallParagraphs.length})`],
                ['jargon', `黑话/括号 (${readability.jargonHits.length})`],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setActiveTab(key)}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                  activeTab === key
                    ? 'bg-[#2D4259] text-white'
                    : 'border border-[#CBD8E6] bg-[#FAFBFD] text-[#2D4259] hover:bg-[#EDF2F7]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {activeTab === 'numeric' && (
          <div className="space-y-3">
            {readability.numericClutterParagraphs.length === 0 ? (
              <div className="rounded-xl bg-[#EEFAF7] p-4 text-xs font-medium text-[#1E594A]">
                ✓ 全文没有“满篇数字抄表”段落！数字克制，阅读非常轻松。
              </div>
            ) : (
              readability.numericClutterParagraphs.map((item, i) => (
                <div
                  key={`${item.section}-${i}`}
                  className="rounded-xl border border-[#F2C6C2] bg-[#FFF8F7] p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded bg-[#FADAD7] px-2 py-0.5 text-[11px] font-bold text-[#A63434]">
                      {item.section}
                    </span>
                    <span className="font-mono text-xs font-bold text-[#A63434]">
                      {item.numericCount} 个数字 / {item.words} 词（密度 {item.densityPer100}/百词）
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {item.tokens.map((tk, idx) => (
                      <span
                        key={`${tk}-${idx}`}
                        className="rounded border border-[#F2C6C2] bg-white px-1.5 py-0.5 font-mono text-[11px] text-[#A63434]"
                      >
                        {tk}
                      </span>
                    ))}
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-[#2D4259]">{item.excerpt}</p>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'long' && (
          <div className="space-y-3">
            {readability.longSentences.length === 0 ? (
              <div className="rounded-xl bg-[#EEFAF7] p-4 text-xs font-medium text-[#1E594A]">
                ✓ 全文没有超过 {readability.maxSentenceThreshold} 词的超长缠绕句！
              </div>
            ) : (
              readability.longSentences.slice(0, 12).map((item, i) => (
                <div
                  key={`${item.section}-${i}`}
                  className="rounded-xl border border-[#F2DFB4] bg-[#FFFDF6] p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded bg-[#FDE8BE] px-2 py-0.5 text-[11px] font-bold text-[#8B5614]">
                      {item.section}
                    </span>
                    <span className="font-mono text-xs font-bold text-[#8B5614]">
                      {item.words} 词（建议拆成 2 句）
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-[#1F2F42]">{item.excerpt}</p>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'wall' && (
          <div className="space-y-3">
            {readability.wallParagraphs.length === 0 ? (
              <div className="rounded-xl bg-[#EEFAF7] p-4 text-xs font-medium text-[#1E594A]">
                ✓ 全文没有超过 {readability.maxParagraphThreshold} 词的双栏文字墙段落！
              </div>
            ) : (
              readability.wallParagraphs.map((item, i) => (
                <div
                  key={`${item.section}-${i}`}
                  className="rounded-xl border border-[#F2DFB4] bg-[#FFFDF6] p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded bg-[#FDE8BE] px-2 py-0.5 text-[11px] font-bold text-[#8B5614]">
                      {item.section}
                    </span>
                    <span className="font-mono text-xs font-bold text-[#8B5614]">
                      {item.words} 词（IEEE 双栏建议拆成 2 段，每段 80–160 词）
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-[#2D4259]">{item.excerpt}</p>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'jargon' && (
          <div className="space-y-3">
            {readability.jargonHits.length === 0 ? (
              <div className="rounded-xl bg-[#EEFAF7] p-4 text-xs font-medium text-[#1E594A]">
                ✓ 全文 0 命中 AI 高频黑话、0 命中连字符自造长词、0 命中过度括号插话！非常像人话。
              </div>
            ) : (
              readability.jargonHits.map((hit, i) => (
                <div
                  key={`${hit.word}-${i}`}
                  className="rounded-xl border border-[#D8CEF6] bg-[#FAF8FF] p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-[#DFD3F2] px-2 py-0.5 text-[11px] font-bold text-[#523A82]">
                        {hit.kind === 'buzzword'
                          ? 'AI 黑话'
                          : hit.kind === 'coinage'
                            ? '连字符自造长词'
                            : '括号插话过多'}
                      </span>
                      <span className="font-mono text-xs font-bold text-[#2D4259]">{hit.word}</span>
                    </div>
                    <span className="text-[11px] text-[#5B7088]">{hit.section}</span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-[#2D4259]">{hit.excerpt}</p>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
