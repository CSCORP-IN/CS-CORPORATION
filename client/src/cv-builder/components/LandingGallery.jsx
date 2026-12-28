import React, { useState, useMemo, useEffect } from 'react';
import {
  Search,
  Sparkles,
  ShieldCheck,
  Download,
  Palette,
  ArrowRight,
  X,
  CheckCircle2,
  UserCheck,
} from 'lucide-react';
import { TEMPLATE_CATALOG, TEMPLATE_CATEGORIES } from '../data/templateCatalog';
import { SAMPLE_PROFILES } from '../data/sampleProfiles';
import TemplateThumbCard from './TemplateThumbCard';
import TemplateRenderer from '../templates/TemplateRenderer';

const LandingGallery = ({
  activeTemplateId,
  activeData,
  onUseTemplate,
  onOpenStudio,
  onLoadSampleProfile,
  embeddedInCscorp = false,
}) => {
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [atsOnly, setAtsOnly] = useState(false);
  const [previewPersona, setPreviewPersona] = useState('active');
  const [zoomedTemplate, setZoomedTemplate] = useState(null);
  const [modalScale, setModalScale] = useState(0.8);

  useEffect(() => {
    const updateScale = () => {
      const vw = window.innerWidth;
      const available = Math.min(vw - 28, 760);
      setModalScale(Number(Math.min(0.84, Math.max(0.36, available / 794)).toFixed(2)));
    };
    updateScale();
    window.addEventListener('resize', updateScale);
    return () => window.removeEventListener('resize', updateScale);
  }, []);

  const previewData = useMemo(() => {
    if (previewPersona === 'active') return activeData;
    return SAMPLE_PROFILES[previewPersona]?.data || activeData;
  }, [previewPersona, activeData]);

  const filteredTemplates = useMemo(() => {
    return TEMPLATE_CATALOG.filter((tpl) => {
      if (selectedCategory !== 'all' && tpl.category !== selectedCategory) return false;
      if (atsOnly && !tpl.atsFriendly) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hay = `${tpl.name} ${tpl.description} ${tpl.bestFor} ${tpl.layout} ${tpl.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [selectedCategory, atsOnly, searchQuery]);

  return (
    <div
      className={`no-print relative z-10 ${
        embeddedInCscorp ? 'pt-4 sm:pt-6' : 'pt-[76px] lg:pt-[96px]'
      } pb-8 px-3.5 sm:px-6 lg:px-8 max-w-[1440px] mx-auto animate-fade-in`}
    >
      {/* Mobile-First CSCORP Hero Section */}
      <section className="text-center max-w-4xl mx-auto pt-4 sm:pt-6 pb-8 sm:pb-12 space-y-4 sm:space-y-5">
        <div className="cs-status-pill mx-auto !text-[10.5px] sm:!text-[11.5px] !px-3.5 sm:!px-4">
          <span className="cs-live-dot" />
          <span>CHAUDHARY CV BUILDER</span>
          <span className="text-zinc-300">•</span>
          <span className="text-orange-600">20 TEMPLATES</span>
          <span className="hidden sm:inline text-zinc-300">•</span>
          <span className="hidden sm:inline text-zinc-500">CSCORP ECOSYSTEM</span>
        </div>

        <h1 className="text-[2rem] xs:text-4xl sm:text-6xl font-black tracking-tight leading-[1.06] text-zinc-950 px-1">
          Build an Interview-Winning{' '}
          <span className="cs-hero-gradient-text">Professional CV</span> in Minutes.
        </h1>

        <p className="text-sm sm:text-lg text-zinc-600 max-w-2xl mx-auto leading-relaxed px-1">
          Choose from <strong>20 built-in global resume templates</strong> — from Ivy League Harvard &amp; Jake’s LaTeX ATS standards to Executive Slate, Swiss Grid, and Tokyo Modern. Edit live on mobile or desktop and export crisp vector A4 PDFs free.
        </p>

        <div className="flex flex-col xs:flex-row items-stretch xs:items-center justify-center gap-2.5 sm:gap-3 pt-1 px-2 sm:px-0">
          <button
            type="button"
            onClick={onOpenStudio}
            className="btn-primary !py-3 !px-6 sm:!px-7 !text-sm min-h-[46px]"
          >
            <Sparkles size={16} />
            <span>Open Live CV Studio</span>
            <ArrowRight size={16} />
          </button>
          <a
            href="#template-gallery"
            className="btn-secondary !py-3 !px-6 sm:!px-7 !text-sm min-h-[46px]"
          >
            Explore All 20 Templates
          </a>
        </div>

        {/* Highlights Strip */}
        <div className="pt-4 sm:pt-6 grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3 max-w-3xl mx-auto">
          {[
            { Icon: ShieldCheck, title: 'ATS-Tested', sub: 'Up to 100% parser-safe' },
            { Icon: Palette, title: '20 Layouts', sub: 'Custom colors & fonts' },
            { Icon: Download, title: 'Vector A4 PDF', sub: 'Zero watermarks' },
            { Icon: UserCheck, title: '100% Private', sub: 'Saved on your device' },
          ].map((item) => (
            <div
              key={item.title}
              className="px-3 py-2.5 sm:px-3.5 sm:py-3 rounded-2xl bg-white/90 border border-zinc-200/80 shadow-sm text-left flex items-start gap-2"
            >
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-orange-50 border border-orange-200/70 flex items-center justify-center shrink-0">
                <item.Icon size={15} className="text-orange-600" />
              </div>
              <div className="min-w-0">
                <div className="text-[11.5px] sm:text-xs font-extrabold text-zinc-950 truncate">{item.title}</div>
                <div className="text-[10.5px] sm:text-[11px] text-zinc-500 leading-tight">{item.sub}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Mobile-First Template Gallery Filter Bar */}
      <section id="template-gallery" className="space-y-5 sm:space-y-6">
        <div className="glass-card p-3.5 sm:p-5 space-y-3.5">
          {/* Search + ATS Filter Row (Top on mobile for instant reach) */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <div className="relative flex-1">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search Harvard, Tech, Executive, Creative..."
                className="w-full min-h-[42px] pl-9 pr-3 py-2 text-base sm:text-xs bg-zinc-50 border border-zinc-200 rounded-full focus:outline-none focus:bg-white focus:border-orange-500"
              />
            </div>
            <button
              type="button"
              onClick={() => setAtsOnly((v) => !v)}
              className={`min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold border transition-all shrink-0 active:scale-95 ${
                atsOnly
                  ? 'bg-emerald-600 border-emerald-600 text-white shadow-sm'
                  : 'bg-white border-zinc-200 text-zinc-700 hover:border-emerald-400'
              }`}
            >
              <CheckCircle2 size={14} />
              <span>ATS-Friendly Only</span>
            </button>
          </div>

          {/* Horizontally Swipeable Category Strip on Mobile */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar -mx-1 px-1 pb-0.5">
            {TEMPLATE_CATEGORIES.map((cat) => {
              const active = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`min-h-[36px] px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 transition-all active:scale-95 ${
                    active
                      ? 'bg-zinc-950 text-white shadow-sm'
                      : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200 hover:text-zinc-950'
                  }`}
                >
                  {cat.label}{' '}
                  <span className={`ml-1 text-[10px] ${active ? 'text-orange-400' : 'text-zinc-400'}`}>
                    {cat.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Swipeable Live Preview Persona Switcher */}
          <div className="pt-2.5 border-t border-zinc-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar -mx-1 px-1">
              <span className="font-bold text-zinc-500 whitespace-nowrap shrink-0 mr-1">Preview with:</span>
              <button
                type="button"
                onClick={() => setPreviewPersona('active')}
                className={`px-3 py-1 rounded-full font-bold whitespace-nowrap shrink-0 transition-all ${
                  previewPersona === 'active'
                    ? 'bg-orange-100 text-orange-800 border border-orange-300'
                    : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
                }`}
              >
                My Active CV
              </button>
              {Object.entries(SAMPLE_PROFILES).map(([key, prof]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setPreviewPersona(key)}
                  className={`px-3 py-1 rounded-full font-bold whitespace-nowrap shrink-0 transition-all ${
                    previewPersona === key
                      ? 'bg-orange-100 text-orange-800 border border-orange-300'
                      : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
                  }`}
                >
                  {prof.badge}
                </button>
              ))}
            </div>
            <span className="text-[11px] sm:text-xs text-zinc-500 font-semibold shrink-0">
              Showing <strong className="text-zinc-900">{filteredTemplates.length}</strong> of 20 templates
            </span>
          </div>
        </div>

        {/* 20-Template Live Grid */}
        {filteredTemplates.length === 0 ? (
          <div className="glass-card p-10 text-center space-y-3">
            <p className="text-sm font-bold text-zinc-700">No templates match your filter.</p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('all');
                setSearchQuery('');
                setAtsOnly(false);
              }}
              className="btn-secondary !text-xs"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
            {filteredTemplates.map((tpl) => (
              <TemplateThumbCard
                key={tpl.id}
                template={tpl}
                previewData={previewData}
                isActive={tpl.id === activeTemplateId}
                onUseTemplate={(id) => {
                  if (previewPersona !== 'active') {
                    onLoadSampleProfile(previewPersona);
                  }
                  onUseTemplate(id);
                }}
                onPreviewFull={(t) => setZoomedTemplate(t)}
              />
            ))}
          </div>
        )}
      </section>

      {/* Mobile-Safe Full Zoom Lightbox Modal */}
      {zoomedTemplate && (
        <div
          className="fixed inset-0 z-[100] bg-zinc-950/70 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
          onClick={() => setZoomedTemplate(null)}
        >
          <div
            className="bg-white rounded-t-3xl sm:rounded-3xl max-w-4xl w-full max-h-[92dvh] overflow-hidden flex flex-col shadow-2xl animate-fade-in pb-safe"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 sm:px-6 py-3.5 border-b border-zinc-200 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm sm:text-base font-extrabold text-zinc-950 truncate">{zoomedTemplate.name}</h3>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-extrabold shrink-0">
                    ATS {zoomedTemplate.atsScore}%
                  </span>
                </div>
                <p className="text-[11px] text-zinc-500 truncate">{zoomedTemplate.bestFor}</p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    const id = zoomedTemplate.id;
                    setZoomedTemplate(null);
                    onUseTemplate(id);
                  }}
                  className="btn-primary !py-2 !px-3.5 !text-xs"
                >
                  <span>Use</span> <ArrowRight size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => setZoomedTemplate(null)}
                  className="p-2 rounded-full hover:bg-zinc-100 text-zinc-500"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto bg-zinc-100 p-3 sm:p-6 flex justify-center items-start">
              <div
                style={{
                  width: `${794 * modalScale}px`,
                  minHeight: `${1123 * modalScale}px`,
                  position: 'relative',
                }}
              >
                <div
                  className="shadow-2xl bg-white origin-top-left"
                  style={{
                    width: '794px',
                    transform: `scale(${modalScale})`,
                  }}
                >
                  <TemplateRenderer
                    templateId={zoomedTemplate.id}
                    data={previewData}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default LandingGallery;
