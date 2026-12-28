import { SAMPLE_PROFILES, cloneData } from '../data/sampleProfiles';

const STORAGE_PREFIX = 'chaudhary_cv_builder_workspace_v1';

const getStorageKey = (scopeKey) => {
  const clean = String(scopeKey || 'guest')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9@._-]/g, '_');
  return `${STORAGE_PREFIX}_${clean || 'guest'}`;
};

export const createDefaultResumeRecord = (
  title = 'Aarav Chaudhary — Architect CV',
  templateId = 'cscorp-signature',
  data = cloneData(SAMPLE_PROFILES.architect.data)
) => ({
  id: `cv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
  title,
  updatedAt: new Date().toISOString(),
  templateId,
  accentColor: null,
  fontOverride: 'default',
  density: 'balanced',
  hiddenSections: [],
  data,
});

export function loadWorkspaceState(scopeKey = 'guest') {
  try {
    // Check user-scoped key first, fallback to legacy unscoped key for seamless upgrade
    const scopedRaw = localStorage.getItem(getStorageKey(scopeKey));
    const raw = scopedRaw || (scopeKey === 'guest' ? localStorage.getItem(STORAGE_PREFIX) : null);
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

export function saveWorkspaceState(state, scopeKey = 'guest') {
  try {
    localStorage.setItem(getStorageKey(scopeKey), JSON.stringify(state));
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
