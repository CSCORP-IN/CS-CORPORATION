import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  LayoutGrid,
  FileEdit,
  Download,
  FolderOpen,
  ShieldCheck,
  Sparkles,
  Cloud,
  CloudOff,
  Loader2,
} from 'lucide-react';
import API_BASE_URL from '../config';
import { useAuth } from '../context/AuthContext';
import { getAuthHeaders } from '../utils/authToken';
import LandingGallery from '../cv-builder/components/LandingGallery';
import StudioWorkspace from '../cv-builder/components/StudioWorkspace';
import MobileBottomBar from '../cv-builder/components/MobileBottomBar';
import AtsScoreModal from '../cv-builder/components/AtsScoreModal';
import SavedResumesModal from '../cv-builder/components/SavedResumesModal';
import TemplateRenderer from '../cv-builder/templates/TemplateRenderer';
import {
  loadWorkspaceState,
  saveWorkspaceState,
  createDefaultResumeRecord,
  exportResumeJson,
} from '../cv-builder/utils/storage';
import {
  SAMPLE_PROFILES,
  createBlankResumeData,
  cloneData,
} from '../cv-builder/data/sampleProfiles';
import { analyzeResumeAts } from '../cv-builder/utils/atsAnalyzer';
import './CVBuilder.css';

const CVBuilder = () => {
  const { isAuthenticated, user } = useAuth();
  const scopeKey = isAuthenticated && user?.email ? user.email.toLowerCase() : 'guest';

  const [workspace, setWorkspace] = useState(() => loadWorkspaceState(scopeKey));
  const [activeView, setActiveView] = useState('gallery'); // 'gallery' | 'studio'
  const [studioMode, setStudioMode] = useState('content'); // 'content' | 'design' | 'preview'
  const [atsModalOpen, setAtsModalOpen] = useState(false);
  const [savedModalOpen, setSavedModalOpen] = useState(false);

  // Cloud sync state: 'guest' | 'loading' | 'saving' | 'saved' | 'error'
  const [syncStatus, setSyncStatus] = useState(isAuthenticated ? 'loading' : 'guest');
  const cloudHydratedRef = useRef(false);
  const saveTimerRef = useRef(null);

  // Switch local cache bucket cleanly if user logs in / switches account
  useEffect(() => {
    cloudHydratedRef.current = false;
    setWorkspace(loadWorkspaceState(scopeKey));
    setSyncStatus(isAuthenticated ? 'loading' : 'guest');
  }, [scopeKey, isAuthenticated]);

  // Persist locally on every workspace change (instant offline resilience)
  useEffect(() => {
    saveWorkspaceState(workspace, scopeKey);
  }, [workspace, scopeKey]);

  // Push a single CV record to CSCORP Cloud (MySQL/MongoDB)
  const saveResumeToCloud = useCallback(
    async (record) => {
      if (!isAuthenticated || !record?.id) return;
      setSyncStatus('saving');
      try {
        const res = await fetch(
          `${API_BASE_URL}/api/cv-builder/resumes/${encodeURIComponent(record.id)}`,
          {
            method: 'PUT',
            headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
            body: JSON.stringify(record),
          }
        );
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        if (json.success && json.resume?.id && json.resume.id !== record.id) {
          // If server assigned a fresh non-colliding ID, update locally
          setWorkspace((prev) => ({
            resumes: prev.resumes.map((r) => (r.id === record.id ? { ...r, id: json.resume.id } : r)),
            activeId: prev.activeId === record.id ? json.resume.id : prev.activeId,
          }));
        }
        setSyncStatus('saved');
      } catch (err) {
        console.error('CV cloud save error:', err);
        setSyncStatus('error');
      }
    },
    [isAuthenticated]
  );

  // Initial Cloud Hydrate on mount / login
  useEffect(() => {
    if (!isAuthenticated) {
      setSyncStatus('guest');
      return;
    }

    let cancelled = false;
    const hydrateFromCloud = async () => {
      setSyncStatus('loading');
      try {
        const res = await fetch(`${API_BASE_URL}/api/cv-builder/resumes`, {
          headers: getAuthHeaders(),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        if (cancelled) return;

        if (json.success && Array.isArray(json.resumes) && json.resumes.length > 0) {
          setWorkspace((prev) => {
            const activeStillExists = json.resumes.some((r) => r.id === prev.activeId);
            return {
              resumes: json.resumes,
              activeId: activeStillExists ? prev.activeId : json.resumes[0].id,
            };
          });
          cloudHydratedRef.current = true;
          setSyncStatus('saved');
        } else {
          // First-time cloud user: sync current local starter/draft CV(s) up to cloud
          const localState = loadWorkspaceState(scopeKey);
          const syncRes = await fetch(`${API_BASE_URL}/api/cv-builder/resumes/sync`, {
            method: 'POST',
            headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
            body: JSON.stringify({ resumes: localState.resumes }),
          });
          if (!cancelled && syncRes.ok) {
            const syncJson = await syncRes.json();
            if (syncJson.success && Array.isArray(syncJson.resumes) && syncJson.resumes.length > 0) {
              setWorkspace({
                resumes: syncJson.resumes,
                activeId: syncJson.resumes[0].id,
              });
            }
          }
          cloudHydratedRef.current = true;
          if (!cancelled) setSyncStatus('saved');
        }
      } catch (err) {
        console.error('CV cloud hydrate error:', err);
        cloudHydratedRef.current = true;
        if (!cancelled) setSyncStatus('error');
      }
    };

    hydrateFromCloud();
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, scopeKey]);

  const activeResume = useMemo(() => {
    return (
      workspace.resumes.find((r) => r.id === workspace.activeId) ||
      workspace.resumes[0]
    );
  }, [workspace]);

  const scheduleCloudSave = useCallback(
    (record) => {
      if (!isAuthenticated || !cloudHydratedRef.current || !record) return;
      setSyncStatus('saving');
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => {
        saveResumeToCloud(record);
      }, 900);
    },
    [isAuthenticated, saveResumeToCloud]
  );

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, []);

  const atsAnalysis = useMemo(
    () => analyzeResumeAts(activeResume.data, activeResume.templateId),
    [activeResume.data, activeResume.templateId]
  );

  const patchActiveResume = (updater) => {
    let updatedRecord = null;
    setWorkspace((prev) => {
      const nextResumes = prev.resumes.map((r) => {
        if (r.id !== prev.activeId) return r;
        updatedRecord = {
          ...r,
          ...(typeof updater === 'function' ? updater(r) : updater),
          updatedAt: new Date().toISOString(),
        };
        return updatedRecord;
      });
      return { ...prev, resumes: nextResumes };
    });
    if (updatedRecord) {
      scheduleCloudSave(updatedRecord);
    }
  };

  const handleUpdateData = (nextData) => {
    patchActiveResume({
      data: nextData,
      title: nextData?.personal?.fullName
        ? `${nextData.personal.fullName} — CV`
        : activeResume.title,
    });
  };

  const handleUpdateMeta = (patch) => {
    patchActiveResume(patch);
  };

  const handleToggleSection = (sectionKey) => {
    patchActiveResume((r) => {
      const current = r.hiddenSections || [];
      const next = current.includes(sectionKey)
        ? current.filter((k) => k !== sectionKey)
        : [...current, sectionKey];
      return { hiddenSections: next };
    });
  };

  const handleUseTemplate = (templateId) => {
    patchActiveResume({ templateId, accentColor: null });
    setStudioMode('content');
    setActiveView('studio');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectStudioMode = (mode) => {
    setStudioMode(mode);
    setActiveView('studio');
  };

  const handleCreateBlank = () => {
    const blank = createBlankResumeData();
    if (user) {
      const fullName = user.firstName
        ? `${user.firstName} ${user.lastName || ''}`.trim()
        : user.name || '';
      if (fullName) blank.personal.fullName = fullName;
      if (user.email) blank.personal.email = user.email;
      if (user.phone) blank.personal.phone = user.phone;
    }
    const rec = createDefaultResumeRecord(
      blank.personal.fullName && blank.personal.fullName !== 'Your Full Name'
        ? `${blank.personal.fullName} — CV`
        : 'Untitled Resume',
      activeResume.templateId,
      blank
    );
    setWorkspace((prev) => ({
      resumes: [rec, ...prev.resumes],
      activeId: rec.id,
    }));
    saveResumeToCloud(rec);
    setStudioMode('content');
    setActiveView('studio');
  };

  const handleDuplicateResume = (id) => {
    const target = workspace.resumes.find((r) => r.id === id);
    if (!target) return;
    const copy = {
      ...cloneData(target),
      id: `cv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: `${target.title} (Copy)`,
      updatedAt: new Date().toISOString(),
    };
    setWorkspace((prev) => ({
      resumes: [copy, ...prev.resumes],
      activeId: copy.id,
    }));
    saveResumeToCloud(copy);
  };

  const handleDeleteResume = async (id) => {
    setWorkspace((prev) => {
      const remaining = prev.resumes.filter((r) => r.id !== id);
      if (remaining.length === 0) return prev;
      return {
        resumes: remaining,
        activeId: prev.activeId === id ? remaining[0].id : prev.activeId,
      };
    });

    if (isAuthenticated) {
      try {
        await fetch(`${API_BASE_URL}/api/cv-builder/resumes/${encodeURIComponent(id)}`, {
          method: 'DELETE',
          headers: getAuthHeaders(),
        });
      } catch (err) {
        console.error('CV cloud delete error:', err);
      }
    }
  };

  const handleLoadSampleProfile = (profileKey) => {
    const prof = SAMPLE_PROFILES[profileKey];
    if (!prof) return;
    patchActiveResume({
      title: `${prof.data.personal.fullName} — ${prof.badge}`,
      data: cloneData(prof.data),
    });
  };

  const handleImportJson = (parsed) => {
    const rec = {
      ...createDefaultResumeRecord(),
      ...parsed,
      id: `cv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      updatedAt: new Date().toISOString(),
    };
    setWorkspace((prev) => ({
      resumes: [rec, ...prev.resumes],
      activeId: rec.id,
    }));
    saveResumeToCloud(rec);
    setStudioMode('content');
    setActiveView('studio');
  };

  const handleDownloadPdf = () => {
    const origTitle = document.title;
    const candidateName = (activeResume?.data?.personal?.fullName || 'ChaudharyCV')
      .replace(/[^a-z0-9\s-_]/gi, '')
      .trim()
      .replace(/\s+/g, '_');
    document.title = `${candidateName}_Resume_CSCorp`;
    window.print();
    setTimeout(() => {
      document.title = origTitle;
    }, 500);
  };

  const renderSyncBadge = () => {
    if (!isAuthenticated || syncStatus === 'guest') {
      return (
        <span
          title="Saved in this browser. Sign in to CSCORP to auto-sync across devices."
          className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-zinc-100 border border-zinc-200 text-[10.5px] font-bold text-zinc-600"
        >
          <CloudOff size={12} />
          <span>Local</span>
        </span>
      );
    }
    if (syncStatus === 'loading' || syncStatus === 'saving') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-[10.5px] font-bold text-amber-700">
          <Loader2 size={12} className="animate-spin" />
          <span className="hidden xs:inline">{syncStatus === 'loading' ? 'Syncing...' : 'Saving...'}</span>
        </span>
      );
    }
    if (syncStatus === 'error') {
      return (
        <button
          type="button"
          onClick={() => saveResumeToCloud(activeResume)}
          title="Cloud sync failed — click to retry"
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-red-50 border border-red-200 text-[10.5px] font-bold text-red-700 hover:bg-red-100"
        >
          <CloudOff size={12} />
          <span className="hidden xs:inline">Retry Sync</span>
        </button>
      );
    }
    return (
      <span
        title="Automatically saved to your CSCORP cloud account"
        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-[10.5px] font-bold text-emerald-700"
      >
        <Cloud size={12} />
        <span className="hidden sm:inline">Cloud Saved</span>
      </span>
    );
  };

  const SubToolbar = (
    <div className="no-print cvb-subbar">
      <div className="max-w-[1440px] min-h-[40px] mx-auto px-3.5 sm:px-6 lg:px-8 flex items-center justify-between gap-2">
        {/* Desktop View Switcher */}
        <div className="hidden lg:flex items-center bg-zinc-100 p-1 rounded-full border border-zinc-200/80">
          <button
            type="button"
            onClick={() => setActiveView('gallery')}
            className={`flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-bold transition-all ${
              activeView === 'gallery'
                ? 'bg-white text-zinc-950 shadow-sm'
                : 'text-zinc-600 hover:text-zinc-950'
            }`}
          >
            <LayoutGrid size={14} className={activeView === 'gallery' ? 'text-orange-600' : ''} />
            <span>Templates</span>
            <span className="px-1.5 py-0.5 text-[10px] font-extrabold rounded-full bg-orange-100 text-orange-700">
              20
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveView('studio')}
            className={`flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-bold transition-all ${
              activeView === 'studio'
                ? 'bg-white text-zinc-950 shadow-sm'
                : 'text-zinc-600 hover:text-zinc-950'
            }`}
          >
            <FileEdit size={14} className={activeView === 'studio' ? 'text-orange-600' : ''} />
            <span>CV Studio</span>
          </button>
        </div>

        {/* Mobile Active Draft Indicator */}
        <div className="lg:hidden flex items-center gap-2 min-w-0">
          <span className="w-2 h-2 rounded-full bg-orange-500 shrink-0" />
          <span className="text-xs font-extrabold text-zinc-900 truncate">
            {activeResume?.data?.personal?.fullName || 'ChaudharyCVBuilder'}
          </span>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {renderSyncBadge()}

          <button
            type="button"
            onClick={() => setSavedModalOpen(true)}
            className="min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-zinc-200 hover:border-zinc-400 text-[11px] sm:text-xs font-bold text-zinc-700 transition-all shadow-sm"
          >
            <FolderOpen size={13} className="text-orange-600" />
            <span>CVs ({workspace.resumes.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setAtsModalOpen(true)}
            className="min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-zinc-200 hover:border-emerald-400 text-[11px] sm:text-xs font-bold text-zinc-800 transition-all shadow-sm"
          >
            <ShieldCheck
              size={13}
              className={atsAnalysis.score >= 80 ? 'text-emerald-600' : 'text-amber-500'}
            />
            <span>ATS {atsAnalysis.score}%</span>
          </button>

          {activeView === 'studio' ? (
            <button
              type="button"
              onClick={handleDownloadPdf}
              className="hidden lg:inline-flex btn-primary !py-1.5 !px-4 !text-xs"
            >
              <Download size={14} />
              <span>Export PDF</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleSelectStudioMode('content')}
              className="hidden lg:inline-flex btn-primary !py-1.5 !px-4 !text-xs"
            >
              <Sparkles size={14} />
              <span>Open Studio</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <>
      <div className="no-print cvb-root">
        {/* CSCORP Signature Ambient Floating Mesh Background */}
        <div className="cs-ambient-mesh" aria-hidden="true">
          <div className="cs-orb cs-orb-orange" />
          <div className="cs-orb cs-orb-amber" />
          <div className="cs-grid-overlay" />
        </div>

        {activeView === 'gallery' ? (
          <div className="cvb-gallery-wrap cvb-mobile-footer-spacer">
            {SubToolbar}
            <LandingGallery
              activeTemplateId={activeResume.templateId}
              activeData={activeResume.data}
              onUseTemplate={handleUseTemplate}
              onOpenStudio={() => handleSelectStudioMode('content')}
              onLoadSampleProfile={handleLoadSampleProfile}
              embeddedInCscorp
            />
          </div>
        ) : (
          <div className="cvb-studio-shell">
            <div className="cvb-studio-nav-backdrop" aria-hidden="true" />
            {SubToolbar}
            <div className="cvb-studio-inner">
              <StudioWorkspace
                resumeRecord={activeResume}
                studioMode={studioMode}
                onChangeStudioMode={setStudioMode}
                onUpdateData={handleUpdateData}
                onUpdateMeta={handleUpdateMeta}
                onToggleSection={handleToggleSection}
                onDownloadPdf={handleDownloadPdf}
                onOpenGallery={() => setActiveView('gallery')}
                onOpenAtsModal={() => setAtsModalOpen(true)}
                atsScore={atsAnalysis.score}
                embeddedInCscorp
              />
            </div>
          </div>
        )}

        {/* Native-Feel Mobile-First Bottom Tab Bar */}
        <MobileBottomBar
          activeView={activeView}
          studioMode={studioMode}
          onSelectGallery={() => {
            setActiveView('gallery');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onSelectStudioMode={handleSelectStudioMode}
          onDownloadPdf={handleDownloadPdf}
        />

        <AtsScoreModal
          open={atsModalOpen}
          onClose={() => setAtsModalOpen(false)}
          analysis={atsAnalysis}
        />

        <SavedResumesModal
          open={savedModalOpen}
          onClose={() => setSavedModalOpen(false)}
          resumes={workspace.resumes}
          activeId={workspace.activeId}
          isCloudSynced={isAuthenticated}
          onSelectResume={(id) => setWorkspace((prev) => ({ ...prev, activeId: id }))}
          onCreateBlank={handleCreateBlank}
          onDuplicateResume={handleDuplicateResume}
          onDeleteResume={handleDeleteResume}
          onLoadSampleProfile={handleLoadSampleProfile}
          onExportJson={() => exportResumeJson(activeResume)}
          onImportJson={handleImportJson}
        />
      </div>

      {/* Dedicated Vector A4 Print / PDF Output Layer */}
      <div className="hidden print:block print-only-root">
        <TemplateRenderer
          templateId={activeResume.templateId}
          data={activeResume.data}
          accentColor={activeResume.accentColor}
          fontOverride={activeResume.fontOverride}
          densityId={activeResume.density}
          hiddenSections={activeResume.hiddenSections}
        />
      </div>
    </>
  );
};

export default CVBuilder;
