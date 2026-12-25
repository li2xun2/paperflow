import { useState } from 'react';
import { X, FolderPlus } from 'lucide-react';
import { api } from '../api';
import type { PresetsResponse, ProjectRegistration } from '../types';

interface Props {
  open: boolean;
  presets: PresetsResponse | null;
  onClose: () => void;
  onCreated: (proj: ProjectRegistration) => void;
}

export function NewProjectModal({ open, presets, onClose, onCreated }: Props) {
  const [name, setName] = useState('');
  const [targetVenue, setTargetVenue] = useState('IEEE Conference 2027');
  const [targetDir, setTargetDir] = useState('d:\\paperflow\\projects\\my-next-paper');
  const [deadline, setDeadline] = useState('2027-03-15');
  const [venuePresetId, setVenuePresetId] = useState('ieee-conference');
  const [stylePackId, setStylePackId] = useState('orangeinno-ieee');
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState('');

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !targetDir.trim()) return;
    setSubmitting(true);
    setErr('');
    try {
      const created = await api.createProject({
        name: name.trim(),
        subtitle: `Target: ${targetVenue}`,
        targetDir: targetDir.trim(),
        targetVenue: targetVenue.trim(),
        deadline,
        venuePresetId,
        stylePackId,
      });
      onCreated(created);
      onClose();
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : String(ex));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div
        className="w-full max-w-lg rounded-2xl border border-[#D4DFEB] bg-white p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FolderPlus className="h-5 w-5 text-[#4B83BE]" />
            <h2 className="text-base font-bold text-[#162230]">
              初始化新论文项目（Stage 0 自动脚手架）
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-[#5B7088] hover:bg-[#EDF2F7]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          <div>
            <label className="mb-1 block font-semibold text-[#2D4259]">论文题目 / 项目名称</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="例如：AIED 2027 · 可控生成式交互白板"
              className="w-full rounded-xl border border-[#CBD8E6] px-3 py-2 text-sm outline-none focus:border-[#4B83BE]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block font-semibold text-[#2D4259]">官方模板预设</label>
              <select
                value={venuePresetId}
                onChange={(e) => setVenuePresetId(e.target.value)}
                className="w-full rounded-xl border border-[#CBD8E6] px-3 py-2 text-xs outline-none focus:border-[#4B83BE]"
              >
                {(presets?.venuePresets ?? []).map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold text-[#2D4259]">团队科研风格包</label>
              <select
                value={stylePackId}
                onChange={(e) => setStylePackId(e.target.value)}
                className="w-full rounded-xl border border-[#CBD8E6] px-3 py-2 text-xs outline-none focus:border-[#4B83BE]"
              >
                {(presets?.stylePacks ?? []).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block font-semibold text-[#2D4259]">目标会议 / 期刊</label>
              <input
                value={targetVenue}
                onChange={(e) => setTargetVenue(e.target.value)}
                className="w-full rounded-xl border border-[#CBD8E6] px-3 py-2 text-xs outline-none focus:border-[#4B83BE]"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-[#2D4259]">截稿日期</label>
              <input
                type="date"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className="w-full rounded-xl border border-[#CBD8E6] px-3 py-2 text-xs outline-none focus:border-[#4B83BE]"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block font-semibold text-[#2D4259]">本地工作目录</label>
            <input
              required
              value={targetDir}
              onChange={(e) => setTargetDir(e.target.value)}
              className="w-full rounded-xl border border-[#CBD8E6] px-3 py-2 font-mono text-xs outline-none focus:border-[#4B83BE]"
            />
            <p className="mt-1 text-[11px] text-[#64788F]">
              自动生成 <code>paper.manifest.json</code>、官方模板骨架 <code>main.tex</code>、
              <code>references.bib</code> 与 <code>figures/</code>、<code>experiments/</code>。
            </p>
          </div>

          {err && (
            <div className="rounded-lg bg-[#FADAD7] px-3 py-2 text-xs text-[#A63434]">{err}</div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#CBD8E6] px-4 py-2 font-semibold text-[#2D4259] hover:bg-[#EDF2F7]"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-[#2D4259] px-4 py-2 font-semibold text-white hover:bg-[#1E2E40] disabled:opacity-50"
            >
              {submitting ? '初始化中...' : '创建并进入 Stage 0'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
