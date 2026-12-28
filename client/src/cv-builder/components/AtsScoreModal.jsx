import React from 'react';
import { X, CheckCircle2, AlertCircle, ShieldCheck } from 'lucide-react';

const AtsScoreModal = ({ open, onClose, analysis }) => {
  if (!open) return null;

  const { score, checks, quantifiedCount, totalBullets, totalSkills } = analysis;
  const ringColor = score >= 85 ? '#10b981' : score >= 65 ? '#f59e0b' : '#ef4444';

  return (
    <div
      onClick={onClose}
      className="no-print fixed inset-0 z-[100] bg-zinc-950/50 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white border-t sm:border border-zinc-200 rounded-t-3xl sm:rounded-3xl max-w-xl w-full shadow-2xl overflow-hidden animate-fade-in pb-safe"
      >
        {/* Mobile Sheet Grabber */}
        <div className="sm:hidden flex justify-center pt-2.5 pb-1">
          <div className="w-10 h-1 rounded-full bg-zinc-300" />
        </div>
        <div className="px-5 sm:px-6 py-3.5 sm:py-4 border-b border-zinc-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck size={20} className="text-orange-600" />
            <h3 className="text-base font-extrabold text-zinc-950">Live ATS &amp; Recruiter Readiness Audit</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-zinc-100 text-zinc-500 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-6 max-h-[75vh] overflow-y-auto space-y-5">
          {/* Score Hero */}
          <div className="flex items-center gap-5 p-4 rounded-2xl bg-zinc-50 border border-zinc-200/80">
            <div
              className="w-20 h-20 rounded-full flex items-center justify-center shrink-0 font-black text-2xl text-zinc-950 border-[6px]"
              style={{ borderColor: ringColor, backgroundColor: '#ffffff' }}
            >
              {score}%
            </div>
            <div>
              <div className="text-sm font-extrabold text-zinc-950">
                {score >= 85
                  ? 'Strong Interview-Ready CV!'
                  : score >= 65
                  ? 'Good Foundation — A Few Polish Wins Left'
                  : 'Needs Key Sections Before Submitting'}
              </div>
              <p className="text-xs text-zinc-600 mt-1">
                {quantifiedCount}/{totalBullets} bullets include hard metrics • {totalSkills} structured skills detected.
              </p>
            </div>
          </div>

          {/* Checklist */}
          <div className="space-y-2.5">
            {checks.map((c, idx) => (
              <div
                key={idx}
                className={`p-3 rounded-xl border flex items-start gap-3 ${
                  c.passed
                    ? 'bg-emerald-50/40 border-emerald-200/70'
                    : 'bg-amber-50/50 border-amber-200/80'
                }`}
              >
                {c.passed ? (
                  <CheckCircle2 size={17} className="text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle size={17} className="text-amber-600 shrink-0 mt-0.5" />
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-zinc-900">{c.label}</span>
                    <span className="text-[10px] font-extrabold text-zinc-500">+{c.weight} pts</span>
                  </div>
                  {!c.passed && <p className="text-[11px] text-zinc-600 mt-0.5">{c.tip}</p>}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="px-6 py-3.5 bg-zinc-50 border-t border-zinc-100 flex justify-end">
          <button onClick={onClose} className="btn-primary !py-2 !px-5 !text-xs">
            Got It
          </button>
        </div>
      </div>
    </div>
  );
};

export default AtsScoreModal;
