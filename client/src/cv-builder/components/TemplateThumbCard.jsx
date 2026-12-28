import React, { useMemo } from 'react';
import { ArrowRight, Check, ShieldCheck, Sparkles, ZoomIn } from 'lucide-react';
import TemplateRenderer from '../templates/TemplateRenderer';

const TemplateThumbCard = ({
  template,
  previewData,
  isActive,
  onUseTemplate,
  onPreviewFull,
}) => {
  const renderedPreview = useMemo(
    () => (
      <TemplateRenderer
        templateId={template.id}
        data={previewData}
        accentColor={null}
        fontOverride="default"
        densityId="balanced"
      />
    ),
    [template.id, previewData]
  );

  return (
    <div
      className={`group glass-card overflow-hidden flex flex-col transition-all duration-300 ${
        isActive ? 'ring-2 ring-orange-500 border-orange-400' : ''
      }`}
    >
      {/* Scaled Live A4 Viewport */}
      <div
        onClick={() => onUseTemplate(template.id)}
        className="relative bg-zinc-100/90 border-b border-zinc-200/80 overflow-hidden cursor-pointer select-none h-[300px] sm:h-[330px]"
      >
        {/* Top Badges */}
        <div className="absolute top-2.5 left-2.5 right-2.5 z-20 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/95 backdrop-blur-sm border border-zinc-200/90 text-[10px] font-extrabold text-zinc-900 shadow-sm pointer-events-none">
            <ShieldCheck size={11} className="text-emerald-600" />
            ATS {template.atsScore}%
          </span>

          <div className="flex items-center gap-1.5">
            {template.popular && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-orange-600 text-white text-[10px] font-extrabold shadow-sm pointer-events-none">
                <Sparkles size={10} /> Popular
              </span>
            )}
            {/* Always-tappable mobile zoom icon (no hover needed on phones) */}
            {onPreviewFull && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onPreviewFull(template);
                }}
                className="lg:hidden w-7 h-7 rounded-full bg-white/95 border border-zinc-200 shadow-sm flex items-center justify-center text-zinc-700 active:scale-95"
                aria-label={`Zoom ${template.name}`}
              >
                <ZoomIn size={13} />
              </button>
            )}
          </div>
        </div>

        {/* Exact Scaled A4 Render */}
        <div className="w-full h-full flex justify-center pt-5">
          <div
            className="shadow-[0_12px_32px_rgba(0,0,0,0.12)] rounded-sm overflow-hidden bg-white origin-top transition-transform duration-500 lg:group-hover:scale-[0.355]"
            style={{
              width: '794px',
              height: '1123px',
              transform: 'scale(0.32)',
              flexShrink: 0,
              pointerEvents: 'none',
            }}
          >
            {renderedPreview}
          </div>
        </div>

        {/* Desktop Hover Overlay */}
        <div className="hidden lg:flex absolute inset-0 bg-zinc-950/0 group-hover:bg-zinc-950/40 transition-all duration-300 items-center justify-center gap-2 opacity-0 group-hover:opacity-100 z-30">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onUseTemplate(template.id);
            }}
            className="btn-primary !py-2.5 !px-5 !text-xs shadow-xl"
          >
            <span>Use Template</span>
            <ArrowRight size={14} />
          </button>
          {onPreviewFull && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onPreviewFull(template);
              }}
              className="btn-secondary !py-2.5 !px-4 !text-xs"
            >
              Zoom
            </button>
          )}
        </div>
      </div>

      {/* Card Metadata & Touch-First Action Row */}
      <div className="p-3.5 sm:p-4 flex-1 flex flex-col justify-between gap-2.5 bg-white">
        <div>
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-zinc-950 tracking-tight truncate">
              {template.name}
            </h3>
            {isActive && (
              <span className="inline-flex items-center gap-0.5 text-[10px] font-extrabold text-orange-600 bg-orange-50 px-2 py-0.5 rounded-full border border-orange-200 shrink-0">
                <Check size={10} /> Active
              </span>
            )}
          </div>
          <p className="text-[11.5px] text-zinc-500 mt-1 line-clamp-2 leading-relaxed">
            {template.description}
          </p>
        </div>

        <div className="pt-2 border-t border-zinc-100 flex items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1 min-w-0">
            {template.tags.slice(0, 2).map((tag) => (
              <span
                key={tag}
                className="px-2 py-0.5 rounded-md bg-zinc-100 text-zinc-600 text-[10px] font-bold"
              >
                {tag}
              </span>
            ))}
          </div>
          <button
            type="button"
            onClick={() => onUseTemplate(template.id)}
            className="min-h-[34px] px-3 py-1 rounded-full bg-orange-50 lg:bg-transparent hover:bg-orange-100 lg:hover:bg-transparent text-xs font-extrabold text-orange-600 hover:text-orange-700 inline-flex items-center gap-1 shrink-0 active:scale-95 transition-all"
          >
            <span>Use</span>
            <ArrowRight size={12} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default TemplateThumbCard;
