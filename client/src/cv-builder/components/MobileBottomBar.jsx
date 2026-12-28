import React from 'react';
import { LayoutGrid, FileEdit, Palette, Eye, Download } from 'lucide-react';

const MobileBottomBar = ({
  activeView,
  studioMode,
  onSelectGallery,
  onSelectStudioMode,
  onDownloadPdf,
}) => {
  const isGallery = activeView === 'gallery';
  const isContent = activeView === 'studio' && studioMode === 'content';
  const isDesign = activeView === 'studio' && studioMode === 'design';
  const isPreview = activeView === 'studio' && studioMode === 'preview';

  const navItems = [
    {
      id: 'gallery',
      label: 'Templates',
      Icon: LayoutGrid,
      active: isGallery,
      onClick: onSelectGallery,
    },
    {
      id: 'content',
      label: 'Edit CV',
      Icon: FileEdit,
      active: isContent,
      onClick: () => onSelectStudioMode('content'),
    },
    {
      id: 'design',
      label: 'Style',
      Icon: Palette,
      active: isDesign,
      onClick: () => onSelectStudioMode('design'),
    },
    {
      id: 'preview',
      label: 'Preview',
      Icon: Eye,
      active: isPreview,
      onClick: () => onSelectStudioMode('preview'),
    },
  ];

  return (
    <nav
      aria-label="Mobile Navigation"
      className="no-print lg:hidden fixed bottom-0 left-0 right-0 z-50 bg-white/95 backdrop-blur-xl border-t border-zinc-200/90 shadow-[0_-6px_24px_rgba(0,0,0,0.06)] pb-safe"
    >
      <div className="grid grid-cols-5 items-center max-w-lg mx-auto px-1.5 pt-1.5">
        {navItems.map(({ id, label, Icon, active, onClick }) => (
          <button
            key={id}
            type="button"
            onClick={onClick}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-2xl transition-all active:scale-95 ${
              active
                ? 'text-orange-600 bg-orange-50/80'
                : 'text-zinc-500 hover:text-zinc-900'
            }`}
          >
            <Icon size={19} strokeWidth={active ? 2.4 : 2} />
            <span className="text-[10px] font-extrabold tracking-tight leading-none">
              {label}
            </span>
          </button>
        ))}

        {/* Primary Export PDF Action */}
        <button
          type="button"
          onClick={onDownloadPdf}
          className="min-h-[48px] mx-0.5 flex flex-col items-center justify-center gap-0.5 rounded-2xl bg-gradient-to-br from-orange-500 to-orange-600 text-white shadow-md shadow-orange-500/25 active:scale-95 transition-all"
        >
          <Download size={18} strokeWidth={2.4} />
          <span className="text-[10px] font-extrabold tracking-tight leading-none">
            PDF
          </span>
        </button>
      </div>
    </nav>
  );
};

export default MobileBottomBar;
