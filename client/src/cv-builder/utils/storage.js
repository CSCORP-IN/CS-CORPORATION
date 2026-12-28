import { SAMPLE_PROFILES, cloneData } from '../data/sampleProfiles';

const STORAGE_KEY = 'chaudhary_cv_builder_workspace_v1';

export const createDefaultResumeRecord = (
  title = 'Aarav Chaudhary — Architect CV',
  templateId = 'cscorp-signature',
  data = cloneData(SAMPLE_PROFILES.architect.data)
) => ({
  id: `cv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
  title,
  updatedAt: new Date().toISOString(),
  templateId,
  accentColor: null, // null means use template default accent
  fontOverride: 'default',
  density: 'balanced',
  hiddenSections: [],
  data,
});

export function loadWorkspaceState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.resumes) && parsed.resumes.length > 0) {
        const activeExists = parsed.resumes.some((r) => r.id === parsed.activeId);
        return {
          resumes: parsed.resumes,
          activeId: activeExists ? parsed.activeId : parsed.resumes[0].id,
        };
      }
    }
  } catch (err) {
    console.warn('ChaudharyCVBuilder: Failed to load workspace from storage', err);
  }

  const initial = createDefaultResumeRecord();
  return {
    resumes: [initial],
    activeId: initial.id,
  };
}

export function saveWorkspaceState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.warn('ChaudharyCVBuilder: Failed to persist workspace', err);
  }
}

export function exportResumeJson(resumeRecord) {
  const blob = new Blob([JSON.stringify(resumeRecord, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeName = (resumeRecord?.data?.personal?.fullName || resumeRecord?.title || 'ChaudharyCV')
    .replace(/[^a-z0-9-_]+/gi, '_')
    .toLowerCase();
  a.href = url;
  a.download = `${safeName}_chaudhary_cv.json`;
  a.click();
  URL.revokeObjectURL(url);
}
