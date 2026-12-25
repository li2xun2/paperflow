import type {
  PresetsResponse,
  ProjectAuditResponse,
  ProjectRegistration,
} from './types';

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(errText || `HTTP ${res.status}`);
  }
  return (await res.json()) as T;
}

export const api = {
  health: () =>
    request<{ status: string; version: string; inkscapeAvailable: boolean }>(
      '/api/health',
    ),
  presets: () => request<PresetsResponse>('/api/presets'),
  projects: () => request<ProjectRegistration[]>('/api/projects'),
  audit: (projectId: string) =>
    request<ProjectAuditResponse>(`/api/projects/${encodeURIComponent(projectId)}/audit`),
  toggleChecklist: (projectId: string, itemId: string, done: boolean, note?: string) =>
    request<ProjectAuditResponse>(
      `/api/projects/${encodeURIComponent(projectId)}/checklist`,
      {
        method: 'POST',
        body: JSON.stringify({ itemId, done, note }),
      },
    ),
  setCurrentStage: (projectId: string, currentStageId: string) =>
    request<ProjectAuditResponse>(
      `/api/projects/${encodeURIComponent(projectId)}/stage`,
      {
        method: 'POST',
        body: JSON.stringify({ currentStageId }),
      },
    ),
  exportSvg: (projectId: string, svgPath: string) =>
    request<{ ok: boolean; result: Record<string, string> }>(
      `/api/projects/${encodeURIComponent(projectId)}/actions/export-svg`,
      {
        method: 'POST',
        body: JSON.stringify({ svgPath, dpi: 220 }),
      },
    ),
  renderPdfPages: (projectId: string) =>
    request<{ ok: boolean; pages: string[] }>(
      `/api/projects/${encodeURIComponent(projectId)}/actions/render-pdf-pages`,
      { method: 'POST' },
    ),
  createProject: (payload: {
    name: string;
    subtitle: string;
    targetDir: string;
    targetVenue: string;
    deadline: string;
    venuePresetId: string;
    stylePackId: string;
  }) =>
    request<ProjectRegistration>('/api/projects', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  assetUrl: (absPath: string) => `/api/asset?path=${encodeURIComponent(absPath)}`,
};
