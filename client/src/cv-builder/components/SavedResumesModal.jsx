import React, { useRef } from 'react';
import {
  X,
  Plus,
  Copy,
  Trash2,
  Download,
  Upload,
  FileText,
  Sparkles,
  Check,
} from 'lucide-react';
import { SAMPLE_PROFILES } from '../data/sampleProfiles';
import { getTemplateById } from '../data/templateCatalog';

const SavedResumesModal = ({
  open,
  onClose,
  resumes,
  activeId,
  isCloudSynced = false,
  onSelectResume,
  onCreateBlank,
  onDuplicateResume,
  onDeleteResume,
  onLoadSampleProfile,
  onExportJson,
  onImportJson,
}) => {
  const fileInputRef = useRef(null);

  if (!open) return null;

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        if (parsed && parsed.data && parsed.data.personal) {
          onImportJson(parsed);
          onClose();
        } else {
          alert('Invalid ChaudharyCVBuilder JSON file.');
        }
      } catch {
        alert('Could not parse JSON file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div
      onClick={onClose}
      className="no-print fixed inset-0 z-[100] bg-zinc-950/50 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white border-t sm:border border-zinc-200 rounded-t-3xl sm:rounded-3xl max-w-2xl w-full shadow-2xl overflow-hidden animate-fade-in pb-safe"
      >
        {/* Mobile Sheet Grabber */}
        <div className="sm:hidden flex justify-center pt-2.5 pb-1">
          <div className="w-10 h-1 rounded-full bg-zinc-300" />
        </div>
        <div className="px-5 sm:px-6 py-3.5 sm:py-4 border-b border-zinc-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText size={20} className="text-orange-600" />
            <h3 className="text-base font-extrabold text-zinc-950">My Saved CVs &amp; Sample Profiles</h3>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-full hover:bg-zinc-100 text-zinc-500">
            <X size={18} />
          </button>
        </div>

        <div className="p-6 max-h-[75vh] overflow-y-auto space-y-6">
          {/* Quick Actions */}
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => {
                onCreateBlank();
                onClose();
              }}
              className="btn-primary !py-2 !px-4 !text-xs"
            >
              <Plus size={14} /> New Blank CV
            </button>
            <button
              onClick={onExportJson}
              className="btn-secondary !py-2 !px-4 !text-xs"
            >
              <Download size={14} className="text-orange-600" /> Backup Active CV (.json)
            </button>
            <button
              onClick={() => fileInputRef.current?.click()}
              className="btn-secondary !py-2 !px-4 !text-xs"
            >
              <Upload size={14} className="text-orange-600" /> Import Backup (.json)
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>

          {/* Saved Drafts List */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-zinc-500">
              {isCloudSynced
                ? `Synced to Your CSCORP Cloud Account (${resumes.length})`
                : `Saved on This Device (${resumes.length}) • Sign in for Cloud Sync`}
            </h4>
            <div className="space-y-2">
              {resumes.map((r) => {
                const isActive = r.id === activeId;
                const tpl = getTemplateById(r.templateId);
                return (
                  <div
                    key={r.id}
                    className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 transition-all ${
                      isActive
                        ? 'border-orange-500 bg-orange-50/50'
                        : 'border-zinc-200 bg-white hover:border-zinc-300'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelectResume(r.id);
                        onClose();
                      }}
                      className="flex-1 text-left min-w-0"
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-extrabold text-zinc-950 truncate">
                          {r.data?.personal?.fullName || r.title}
                        </span>
                        {isActive && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-orange-600 text-white text-[10px] font-bold">
                            <Check size={10} /> Active
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-zinc-500 mt-0.5">
                        Template: <strong className="text-zinc-700">{tpl.name}</strong> • Updated{' '}
                        {new Date(r.updatedAt).toLocaleDateString()}
                      </div>
                    </button>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onDuplicateResume(r.id)}
                        className="p-2 rounded-xl hover:bg-zinc-100 text-zinc-500 hover:text-zinc-900"
                        title="Duplicate CV"
                      >
                        <Copy size={14} />
                      </button>
                      {resumes.length > 1 && (
                        <button
                          type="button"
                          onClick={() => onDeleteResume(r.id)}
                          className="p-2 rounded-xl hover:bg-red-50 text-zinc-400 hover:text-red-600"
                          title="Delete CV"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 1-Click Sample Personas */}
          <div className="space-y-2.5 pt-4 border-t border-zinc-100">
            <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-zinc-500">
              <Sparkles size={13} className="text-orange-600" />
              <span>Load Realistic Sample Persona (Replaces Active CV Data)</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {Object.entries(SAMPLE_PROFILES).map(([key, profile]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    onLoadSampleProfile(key);
                    onClose();
                  }}
                  className="p-3.5 rounded-2xl border border-zinc-200 hover:border-orange-500 hover:bg-orange-50/40 text-left transition-all"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-zinc-950">{profile.label}</span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-zinc-100 text-zinc-700">
                      {profile.badge}
                    </span>
                  </div>
                  <div className="text-[11px] text-zinc-500 mt-1 truncate">
                    {profile.data.personal.fullName} — {profile.data.personal.jobTitle}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SavedResumesModal;
