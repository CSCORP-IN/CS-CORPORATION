import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  FileEdit,
  Palette,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Download,
  ShieldCheck,
  LayoutGrid,
} from 'lucide-react';
import EditorPanel from './EditorPanel';
import StyleCustomizer from './StyleCustomizer';
import TemplateRenderer from '../templates/TemplateRenderer';
import { getTemplateById } from '../data/templateCatalog';

const StudioWorkspace = ({
  resumeRecord,
  studioMode = 'content', // 'content' | 'design' | 'preview'
  onChangeStudioMode,
  onUpdateData,
  onUpdateMeta,
  onToggleSection,
  onDownloadPdf,
  onOpenGallery,
  onOpenAtsModal,
  atsScore,
  embeddedInCscorp = false,
}) => {
  const [zoom, setZoom] = useState(0.72);
  const previewContainerRef = useRef(null);

  const activeTemplate = getTemplateById(resumeRecord.templateId);

  // Desktop left tab mirrors 'content' or 'design' (defaults to 'content' if mobile is on 'preview')
  const desktopLeftTab = studioMode === 'design' ? 'design' : 'content';
  const showMobileEditor = studioMode === 'content' || studioMode === 'design';
  const showMobilePreview = studioMode === 'preview';

  // Zero-overflow mobile-first A4 auto-fit (works cleanly down to 320px/360px phones)
  const fitPreviewToContainer = useCallback(() => {
    const el = previewContainerRef.current;
    if (!el || el.clientWidth === 0) return;
    const isSmall = window.innerWidth < 640;
    const horizontalPad = isSmall ? 24 : 48;
    const availableWidth = el.clientWidth - horizontalPad;
    const idealScale = Math.min(0.95, Math.max(0.32, availableWidth / 794));
    setZoom(Number(idealScale.toFixed(2)));
  }, []);

  useEffect(() => {
    // Re-fit after paint whenever preview pane becomes visible or window resizes
    const raf = requestAnimationFrame(fitPreviewToContainer);
    window.addEventListener('resize', fitPreviewToContainer);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', fitPreviewToContainer);
    };
  }, [studioMode, fitPreviewToContainer]);

  return (
    <div
      className={
        embeddedInCscorp
          ? 'no-print relative z-10 flex-1 min-h-0 flex flex-col overflow-hidden'
          : 'no-print relative z-10 pt-[64px] lg:pt-[76px] pb-[70px] lg:pb-0 h-[100dvh] flex flex-col overflow-hidden'
      }
    >
      {/* Main Split Workspace */}
      <div className="flex-1 flex overflow-hidden">
        {/* LEFT PANE: Content Editor & Design Customizer */}
        <aside
          className={`${
            showMobileEditor ? 'flex' : 'hidden'
          } lg:flex flex-col w-full lg:w-[460px] xl:w-[500px] shrink-0 bg-white border-r border-zinc-200/90 overflow-hidden`}
        >
          {/* Desktop Mode Switcher (Mobile switches directly via Bottom Bar) */}
          <div className="hidden lg:flex px-4 pt-3.5 pb-3 border-b border-zinc-100 items-center justify-between gap-2">
            <div className="flex bg-zinc-100 p-1 rounded-xl flex-1">
              <button
                type="button"
                onClick={() => onChangeStudioMode('content')}
                className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-extrabold transition-all ${
                  desktopLeftTab === 'content'
                    ? 'bg-white text-zinc-950 shadow-sm'
                    : 'text-zinc-600 hover:text-zinc-950'
                }`}
              >
                <FileEdit size={14} className={desktopLeftTab === 'content' ? 'text-orange-600' : ''} />
                <span>Content Editor</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeStudioMode('design')}
                className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-extrabold transition-all ${
                  desktopLeftTab === 'design'
                    ? 'bg-white text-zinc-950 shadow-sm'
                    : 'text-zinc-600 hover:text-zinc-950'
                }`}
              >
                <Palette size={14} className={desktopLeftTab === 'design' ? 'text-orange-600' : ''} />
                <span>Templates &amp; Style</span>
              </button>
            </div>
          </div>

          {/* Mobile Compact Section Header */}
          <div className="lg:hidden px-4 py-2.5 bg-zinc-50/90 border-b border-zinc-200/80 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              {studioMode === 'design' ? (
                <Palette size={15} className="text-orange-600 shrink-0" />
              ) : (
                <FileEdit size={15} className="text-orange-600 shrink-0" />
              )}
              <span className="text-xs font-extrabold text-zinc-950 truncate">
                {studioMode === 'design' ? 'Templates & Style' : 'Edit Resume Content'}
              </span>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-orange-50 border border-orange-200 text-[10px] font-extrabold text-orange-700 truncate max-w-[140px]">
              {activeTemplate.name}
            </span>
          </div>

          {/* Left Pane Body */}
          <div className="flex-1 overflow-hidden px-3.5 sm:px-4 pt-3">
            {desktopLeftTab === 'content' ? (
              <EditorPanel
                data={resumeRecord.data}
                onChange={onUpdateData}
                hiddenSections={resumeRecord.hiddenSections}
                onToggleSection={onToggleSection}
              />
            ) : (
              <StyleCustomizer
                templateId={resumeRecord.templateId}
                accentColor={resumeRecord.accentColor}
                fontOverride={resumeRecord.fontOverride}
                density={resumeRecord.density}
                onSelectTemplate={(id) => onUpdateMeta({ templateId: id })}
                onChangeAccent={(hex) => onUpdateMeta({ accentColor: hex })}
                onChangeFont={(fontId) => onUpdateMeta({ fontOverride: fontId })}
                onChangeDensity={(dens) => onUpdateMeta({ density: dens })}
              />
            )}
          </div>
        </aside>

        {/* RIGHT PANE: Live Real-Time A4 Canvas */}
        <main
          ref={previewContainerRef}
          className={`${
            showMobilePreview ? 'flex' : 'hidden'
          } lg:flex flex-1 flex-col bg-[#f1f1f5] overflow-hidden relative`}
        >
          {/* Compact Mobile-First Canvas Toolbar */}
          <div className="px-3 sm:px-6 py-2 bg-white/90 backdrop-blur-md border-b border-zinc-200/80 flex items-center justify-between gap-2 z-20">
            <div className="flex items-center gap-2 min-w-0">
              <span className="px-2.5 py-1 rounded-full bg-orange-50 border border-orange-200 text-[11px] font-extrabold text-orange-700 truncate">
                {activeTemplate.name}
              </span>
              <span className="hidden md:inline text-xs text-zinc-500 font-medium">
                {activeTemplate.layout} • A4
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {/* Zoom Controls */}
              <div className="flex items-center bg-zinc-100 rounded-full p-0.5 border border-zinc-200/80">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.32, Number((z - 0.08).toFixed(2))))}
                  className="p-1.5 rounded-full hover:bg-white text-zinc-600 active:scale-95"
                  title="Zoom Out"
                >
                  <ZoomOut size={13} />
                </button>
                <span className="px-1.5 text-[11px] font-mono font-bold text-zinc-800 min-w-[40px] text-center">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(1.25, Number((z + 0.08).toFixed(2))))}
                  className="p-1.5 rounded-full hover:bg-white text-zinc-600 active:scale-95"
                  title="Zoom In"
                >
                  <ZoomIn size={13} />
                </button>
                <button
                  type="button"
                  onClick={fitPreviewToContainer}
                  className="p-1.5 rounded-full hover:bg-white text-zinc-600 active:scale-95"
                  title="Fit to Screen"
                >
                  <Maximize2 size={12} />
                </button>
              </div>

              {!embeddedInCscorp && (
                <>
                  <button
                    type="button"
                    onClick={onOpenGallery}
                    className="hidden xl:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-zinc-200 hover:border-zinc-400 text-[11px] font-bold text-zinc-700"
                  >
                    <LayoutGrid size={12} className="text-orange-600" />
                    <span>Browse All 20</span>
                  </button>

                  <button
                    type="button"
                    onClick={onOpenAtsModal}
                    className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-extrabold text-emerald-700"
                  >
                    <ShieldCheck size={12} />
                    <span>{atsScore}%</span>
                  </button>

                  <button
                    type="button"
                    onClick={onDownloadPdf}
                    className="hidden lg:inline-flex btn-primary !py-1.5 !px-3.5 !text-xs"
                  >
                    <Download size={13} />
                    <span>Print / Save PDF</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Scrollable Scaled A4 Paper Stage */}
          <div className="flex-1 overflow-auto p-3 sm:p-6 flex justify-center items-start">
            <div
              style={{
                width: `${794 * zoom}px`,
                minHeight: `${1123 * zoom}px`,
                position: 'relative',
              }}
            >
              <div
                className="shadow-[0_18px_48px_rgba(9,9,11,0.16)] rounded-[2px] overflow-hidden bg-white origin-top-left transition-transform duration-150"
                style={{
                  width: '794px',
                  transform: `scale(${zoom})`,
                }}
              >
                <TemplateRenderer
                  templateId={resumeRecord.templateId}
                  data={resumeRecord.data}
                  accentColor={resumeRecord.accentColor}
                  fontOverride={resumeRecord.fontOverride}
                  densityId={resumeRecord.density}
                  hiddenSections={resumeRecord.hiddenSections}
                />
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
};

export default StudioWorkspace;
