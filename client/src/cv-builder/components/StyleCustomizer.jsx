import React, { useState } from 'react';
import { Palette, Type, SlidersHorizontal, LayoutTemplate, Check, RotateCcw } from 'lucide-react';
import {
  TEMPLATE_CATALOG,
  TEMPLATE_CATEGORIES,
  ACCENT_PRESETS,
  FONT_OPTIONS,
  DENSITY_OPTIONS,
  getTemplateById,
} from '../data/templateCatalog';

const StyleCustomizer = ({
  templateId,
  accentColor,
  fontOverride,
  density,
  onSelectTemplate,
  onChangeAccent,
  onChangeFont,
  onChangeDensity,
}) => {
  const [catFilter, setCatFilter] = useState('all');
  const activeTemplate = getTemplateById(templateId);
  const effectiveAccent = accentColor || activeTemplate.defaultAccent;

  const filteredTemplates =
    catFilter === 'all'
      ? TEMPLATE_CATALOG
      : TEMPLATE_CATALOG.filter((t) => t.category === catFilter);

  return (
    <div className="space-y-6 pb-16 lg:pb-8 overflow-y-auto h-full pr-1 animate-fade-in">
      {/* 1. Quick 20-Template Switcher */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-zinc-900">
            <LayoutTemplate size={14} className="text-orange-600" />
            <span>Switch Template (20 Built-In)</span>
          </div>
          <span className="text-[11px] font-bold text-orange-600">{activeTemplate.name}</span>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar -mx-1 px-1 pb-0.5">
          {TEMPLATE_CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCatFilter(c.id)}
              className={`min-h-[34px] px-3 py-1 rounded-full text-[11px] font-bold whitespace-nowrap shrink-0 transition-all active:scale-95 ${
                catFilter === c.id
                  ? 'bg-zinc-950 text-white'
                  : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2 max-h-[260px] overflow-y-auto pr-1">
          {filteredTemplates.map((t) => {
            const isSelected = t.id === templateId;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onSelectTemplate(t.id)}
                className={`text-left p-2.5 rounded-xl border transition-all ${
                  isSelected
                    ? 'border-orange-500 bg-orange-50/70 ring-2 ring-orange-500/20'
                    : 'border-zinc-200 bg-white hover:border-zinc-400'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-extrabold text-zinc-900 truncate">{t.name}</span>
                  {isSelected && <Check size={13} className="text-orange-600 shrink-0" />}
                </div>
                <div className="flex items-center justify-between mt-1">
                  <span className="text-[10px] text-zinc-500 truncate">{t.layout}</span>
                  <span className="text-[9.5px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 shrink-0">
                    ATS {t.atsScore}%
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Accent Color Picker */}
      <div className="space-y-2.5 pt-4 border-t border-zinc-200/80">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-zinc-900">
            <Palette size={14} className="text-orange-600" />
            <span>Accent Color</span>
          </div>
          {accentColor && (
            <button
              type="button"
              onClick={() => onChangeAccent(null)}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-zinc-500 hover:text-orange-600"
            >
              <RotateCcw size={11} /> Reset Default
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {ACCENT_PRESETS.map((preset) => {
            const selected = effectiveAccent.toLowerCase() === preset.hex.toLowerCase();
            return (
              <button
                key={preset.hex}
                type="button"
                onClick={() => onChangeAccent(preset.hex)}
                title={preset.name}
                className={`w-7 h-7 rounded-full flex items-center justify-center transition-transform hover:scale-110 ${
                  selected ? 'ring-2 ring-offset-2 ring-zinc-900 scale-110' : 'border border-black/10'
                }`}
                style={{ backgroundColor: preset.hex }}
              >
                {selected && <Check size={13} color="#ffffff" strokeWidth={3} />}
              </button>
            );
          })}
          <label
            title="Custom Color"
            className="w-7 h-7 rounded-full border border-dashed border-zinc-400 flex items-center justify-center cursor-pointer hover:border-orange-500 overflow-hidden relative"
          >
            <input
              type="color"
              value={effectiveAccent}
              onChange={(e) => onChangeAccent(e.target.value)}
              className="opacity-0 absolute inset-0 cursor-pointer"
            />
            <span className="text-[11px] font-extrabold text-zinc-600">+</span>
          </label>
        </div>
      </div>

      {/* 3. Typography Pairing */}
      <div className="space-y-2.5 pt-4 border-t border-zinc-200/80">
        <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-zinc-900">
          <Type size={14} className="text-orange-600" />
          <span>Typography Override</span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {FONT_OPTIONS.map((f) => {
            const selected = fontOverride === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => onChangeFont(f.id)}
                className={`px-3 py-2 rounded-xl border text-left text-xs font-bold transition-all ${
                  selected
                    ? 'border-orange-500 bg-orange-50 text-orange-800'
                    : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-400'
                }`}
                style={{ fontFamily: f.family || undefined }}
              >
                {f.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. Spacing / Density */}
      <div className="space-y-2.5 pt-4 border-t border-zinc-200/80">
        <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-zinc-900">
          <SlidersHorizontal size={14} className="text-orange-600" />
          <span>Page Density & Margins</span>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {DENSITY_OPTIONS.map((d) => {
            const selected = density === d.id;
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => onChangeDensity(d.id)}
                className={`py-2 rounded-xl border text-xs font-bold transition-all ${
                  selected
                    ? 'border-zinc-950 bg-zinc-950 text-white'
                    : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-400'
                }`}
              >
                {d.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default StyleCustomizer;
