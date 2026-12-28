import React, { useState } from 'react';
import {
  User,
  FileText,
  Briefcase,
  GraduationCap,
  Wrench,
  FolderGit2,
  Award,
  Languages,
  Sparkles,
  Plus,
  Trash2,
  ChevronUp,
  ChevronDown,
  Upload,
  X,
  Eye,
  EyeOff,
} from 'lucide-react';

const EDITOR_TABS = [
  { id: 'personal', label: 'Personal', Icon: User },
  { id: 'summary', label: 'Summary', Icon: FileText },
  { id: 'experience', label: 'Experience', Icon: Briefcase },
  { id: 'education', label: 'Education', Icon: GraduationCap },
  { id: 'skills', label: 'Skills', Icon: Wrench },
  { id: 'projects', label: 'Projects', Icon: FolderGit2 },
  { id: 'more', label: 'More', Icon: Award },
];

const SUMMARY_SNIPPETS = [
  {
    label: 'Senior Tech',
    text: 'Results-driven Software Architect with 8+ years of experience building scalable cloud platforms, microservices, and modern web applications. Recognized for cutting system latency by 40%+ and mentoring high-performing engineering teams.',
  },
  {
    label: 'Executive Leader',
    text: 'Strategic Operations & Business Leader with 12+ years of P&L ownership, cross-functional transformation, and operational excellence. Proven ability to scale revenue, streamline global supply networks, and align enterprise technology with business growth.',
  },
  {
    label: 'Product / Design',
    text: 'Human-centered Product Designer specializing in B2B SaaS workflows, scalable design systems, and high-converting digital interfaces. Combines user research rigor with crisp visual craft to lift activation and retention.',
  },
  {
    label: 'Graduate / Fresher',
    text: 'Motivated Computer Science graduate with strong foundations in Data Structures, Full-Stack Web Development, and Cloud Systems. Passionate about shipping clean, reliable software and solving real-world engineering problems.',
  },
];

const InputField = ({ label, value, onChange, placeholder, type = 'text', className = '' }) => (
  <div className={className}>
    <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-500 mb-1">
      {label}
    </label>
    <input
      type={type}
      value={value || ''}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="w-full min-h-[44px] sm:min-h-[38px] px-3 py-2 text-base sm:text-sm bg-zinc-50 border border-zinc-200 rounded-xl text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:bg-white focus:border-orange-500 focus:ring-2 focus:ring-orange-500/15 transition-all"
    />
  </div>
);

const EditorPanel = ({
  data,
  onChange,
  hiddenSections = [],
  onToggleSection,
}) => {
  const [activeTab, setActiveTab] = useState('personal');

  const updatePersonal = (key, val) => {
    onChange({
      ...data,
      personal: { ...(data.personal || {}), [key]: val },
    });
  };

  const handlePhotoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      alert('Please choose an image smaller than 2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => updatePersonal('photo', reader.result);
    reader.readAsDataURL(file);
  };

  const updateListItem = (field, index, patch) => {
    const arr = [...(data[field] || [])];
    arr[index] = { ...arr[index], ...patch };
    onChange({ ...data, [field]: arr });
  };

  const removeListItem = (field, index) => {
    const arr = (data[field] || []).filter((_, i) => i !== index);
    onChange({ ...data, [field]: arr });
  };

  const moveListItem = (field, index, dir) => {
    const arr = [...(data[field] || [])];
    const target = index + dir;
    if (target < 0 || target >= arr.length) return;
    [arr[index], arr[target]] = [arr[target], arr[index]];
    onChange({ ...data, [field]: arr });
  };

  const addListItem = (field, templateObj) => {
    onChange({
      ...data,
      [field]: [...(data[field] || []), { id: `${field}-${Date.now()}`, ...templateObj }],
    });
  };

  const SectionVisibilityToggle = ({ sectionKey, title }) => {
    const isHidden = hiddenSections.includes(sectionKey);
    return (
      <div className="flex items-center justify-between mb-3 pb-2 border-b border-zinc-100">
        <h3 className="text-sm font-extrabold text-zinc-900">{title}</h3>
        <button
          type="button"
          onClick={() => onToggleSection(sectionKey)}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border transition-all ${
            isHidden
              ? 'bg-zinc-100 border-zinc-200 text-zinc-500'
              : 'bg-emerald-50 border-emerald-200 text-emerald-700'
          }`}
        >
          {isHidden ? <EyeOff size={12} /> : <Eye size={12} />}
          {isHidden ? 'Hidden' : 'Visible'}
        </button>
      </div>
    );
  };

  return (
    <div className="flex flex-col h-full">
      {/* Sticky Section Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-2.5 mb-3 border-b border-zinc-200/80 no-scrollbar -mx-1 px-1">
        {EDITOR_TABS.map(({ id, label, Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 transition-all active:scale-95 ${
                active
                  ? 'bg-zinc-950 text-white shadow-sm'
                  : 'bg-zinc-100/80 text-zinc-600 hover:bg-zinc-200/70 hover:text-zinc-900'
              }`}
            >
              <Icon size={13} className={active ? 'text-orange-400' : ''} />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Body */}
      <div className="flex-1 overflow-y-auto pr-1 space-y-4 pb-16 lg:pb-8">
        {/* 1. PERSONAL */}
        {activeTab === 'personal' && (
          <div className="space-y-4 animate-fade-in">
            {/* Optional Photo Upload (used by Tokyo Modern, Coral Studio, etc.) */}
            <div className="flex items-center gap-4 p-3.5 rounded-2xl bg-zinc-50 border border-zinc-200/80">
              {data.personal?.photo ? (
                <div className="relative">
                  <img
                    src={data.personal.photo}
                    alt="Avatar"
                    className="w-14 h-14 rounded-xl object-cover border border-zinc-200"
                  />
                  <button
                    type="button"
                    onClick={() => updatePersonal('photo', '')}
                    className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-zinc-900 text-white flex items-center justify-center hover:bg-red-600"
                    title="Remove photo"
                  >
                    <X size={11} />
                  </button>
                </div>
              ) : (
                <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-orange-500 to-orange-700 text-white flex items-center justify-center font-extrabold text-lg">
                  {(data.personal?.fullName || 'CV').slice(0, 2).toUpperCase()}
                </div>
              )}
              <div className="flex-1 min-w-0">
                <div className="text-xs font-bold text-zinc-900">Profile Photo (Optional)</div>
                <p className="text-[11px] text-zinc-500 leading-snug">
                  Shown automatically on creative templates (Tokyo Modern, Coral Studio). Skipped on strict ATS templates.
                </p>
                <label className="inline-flex items-center gap-1.5 mt-1.5 px-3 py-1 rounded-full bg-white border border-zinc-200 hover:border-orange-400 text-[11px] font-bold text-zinc-800 cursor-pointer transition-all">
                  <Upload size={12} className="text-orange-600" />
                  <span>{data.personal?.photo ? 'Change Photo' : 'Upload Photo'}</span>
                  <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                </label>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <InputField
                label="Full Name *"
                value={data.personal?.fullName}
                onChange={(v) => updatePersonal('fullName', v)}
                placeholder="e.g., Aarav Chaudhary"
                className="sm:col-span-2"
              />
              <InputField
                label="Professional Headline / Role *"
                value={data.personal?.jobTitle}
                onChange={(v) => updatePersonal('jobTitle', v)}
                placeholder="e.g., Principal Software Architect"
                className="sm:col-span-2"
              />
              <InputField
                label="Email Address *"
                value={data.personal?.email}
                onChange={(v) => updatePersonal('email', v)}
                placeholder="you@cscorp.in"
              />
              <InputField
                label="Phone Number *"
                value={data.personal?.phone}
                onChange={(v) => updatePersonal('phone', v)}
                placeholder="+91 98110 00000"
              />
              <InputField
                label="Location"
                value={data.personal?.location}
                onChange={(v) => updatePersonal('location', v)}
                placeholder="Noida, India"
              />
              <InputField
                label="Website / Portfolio"
                value={data.personal?.website}
                onChange={(v) => updatePersonal('website', v)}
                placeholder="cscorp.in"
              />
              <InputField
                label="LinkedIn"
                value={data.personal?.linkedin}
                onChange={(v) => updatePersonal('linkedin', v)}
                placeholder="linkedin.com/in/yourprofile"
              />
              <InputField
                label="GitHub / Dribbble"
                value={data.personal?.github}
                onChange={(v) => updatePersonal('github', v)}
                placeholder="github.com/username"
              />
            </div>
          </div>
        )}

        {/* 2. SUMMARY */}
        {activeTab === 'summary' && (
          <div className="space-y-4 animate-fade-in">
            <SectionVisibilityToggle sectionKey="summary" title="Professional Summary" />
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-500 mb-1.5">
                Executive Bio / Objective
              </label>
              <textarea
                rows={5}
                value={data.summary || ''}
                onChange={(e) => onChange({ ...data, summary: e.target.value })}
                placeholder="Summarize your core strengths, years of impact, and key measurable outcomes..."
                className="w-full p-3 text-base sm:text-sm bg-zinc-50 border border-zinc-200 rounded-xl text-zinc-900 focus:outline-none focus:bg-white focus:border-orange-500 focus:ring-2 focus:ring-orange-500/15 transition-all"
              />
              <div className="flex justify-between text-[11px] text-zinc-500 mt-1">
                <span>Ideal length: 30–75 words for quick recruiter scanning.</span>
                <span className="font-mono font-semibold text-zinc-700">
                  {(data.summary || '').trim().split(/\s+/).filter(Boolean).length} words
                </span>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-orange-50/60 border border-orange-200/70 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-orange-800">
                <Sparkles size={13} />
                <span>Quick Professional Starters</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {SUMMARY_SNIPPETS.map((s) => (
                  <button
                    key={s.label}
                    type="button"
                    onClick={() => onChange({ ...data, summary: s.text })}
                    className="px-2.5 py-1 rounded-full bg-white border border-orange-200 hover:border-orange-500 text-[11px] font-bold text-zinc-800 transition-all"
                  >
                    + {s.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 3. EXPERIENCE */}
        {activeTab === 'experience' && (
          <div className="space-y-4 animate-fade-in">
            <SectionVisibilityToggle sectionKey="experience" title="Work Experience" />
            {(data.experience || []).map((exp, idx) => (
              <div key={exp.id || idx} className="p-4 rounded-2xl bg-white border border-zinc-200/90 shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-orange-600 uppercase tracking-wider">
                    Role #{idx + 1}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => moveListItem('experience', idx, -1)}
                      className="p-1 rounded-lg hover:bg-zinc-100 text-zinc-500"
                      title="Move up"
                    >
                      <ChevronUp size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveListItem('experience', idx, 1)}
                      className="p-1 rounded-lg hover:bg-zinc-100 text-zinc-500"
                      title="Move down"
                    >
                      <ChevronDown size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeListItem('experience', idx)}
                      className="p-1 rounded-lg hover:bg-red-50 text-zinc-400 hover:text-red-600"
                      title="Delete role"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <InputField
                    label="Job Title"
                    value={exp.role}
                    onChange={(v) => updateListItem('experience', idx, { role: v })}
                    placeholder="Senior Software Engineer"
                  />
                  <InputField
                    label="Company"
                    value={exp.company}
                    onChange={(v) => updateListItem('experience', idx, { company: v })}
                    placeholder="CS Corporation"
                  />
                  <InputField
                    label="Location"
                    value={exp.location}
                    onChange={(v) => updateListItem('experience', idx, { location: v })}
                    placeholder="Noida, India"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <InputField
                      label="Start"
                      value={exp.startDate}
                      onChange={(v) => updateListItem('experience', idx, { startDate: v })}
                      placeholder="Jan 2023"
                    />
                    <InputField
                      label="End"
                      value={exp.current ? 'Present' : exp.endDate}
                      onChange={(v) => updateListItem('experience', idx, { endDate: v, current: false })}
                      placeholder="Present"
                    />
                  </div>
                </div>

                <label className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(exp.current)}
                    onChange={(e) =>
                      updateListItem('experience', idx, {
                        current: e.target.checked,
                        endDate: e.target.checked ? 'Present' : '',
                      })
                    }
                    className="rounded accent-orange-600"
                  />
                  Currently working here
                </label>

                {/* Bullet Points */}
                <div className="space-y-2 pt-1">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                    Key Achievements (1 bullet per box — quantify impact!)
                  </label>
                  {(exp.bullets || []).map((b, bIdx) => (
                    <div key={bIdx} className="flex items-start gap-1.5">
                      <textarea
                        rows={2}
                        value={b}
                        onChange={(e) => {
                          const nextBullets = [...(exp.bullets || [])];
                          nextBullets[bIdx] = e.target.value;
                          updateListItem('experience', idx, { bullets: nextBullets });
                        }}
                        placeholder="Achieved X% improvement by building Y..."
                        className="flex-1 px-3 py-2 text-base sm:text-xs bg-zinc-50 border border-zinc-200 rounded-xl focus:outline-none focus:bg-white focus:border-orange-500"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const nextBullets = (exp.bullets || []).filter((_, i) => i !== bIdx);
                          updateListItem('experience', idx, { bullets: nextBullets });
                        }}
                        className="p-1.5 text-zinc-400 hover:text-red-600"
                      >
                        <X size={13} />
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      updateListItem('experience', idx, { bullets: [...(exp.bullets || []), ''] })
                    }
                    className="inline-flex items-center gap-1 text-xs font-bold text-orange-600 hover:text-orange-700"
                  >
                    <Plus size={13} /> Add Achievement Bullet
                  </button>
                </div>
              </div>
            ))}

            <button
              type="button"
              onClick={() =>
                addListItem('experience', {
                  role: '',
                  company: '',
                  location: '',
                  startDate: '',
                  endDate: 'Present',
                  current: true,
                  bullets: [''],
                })
              }
              className="w-full py-2.5 rounded-2xl border-2 border-dashed border-zinc-300 hover:border-orange-400 text-xs font-bold text-zinc-700 hover:text-orange-600 flex items-center justify-center gap-1.5 transition-all"
            >
              <Plus size={15} /> Add Work Experience
            </button>
          </div>
        )}

        {/* 4. EDUCATION */}
        {activeTab === 'education' && (
          <div className="space-y-4 animate-fade-in">
            <SectionVisibilityToggle sectionKey="education" title="Education" />
            {(data.education || []).map((edu, idx) => (
              <div key={edu.id || idx} className="p-4 rounded-2xl bg-white border border-zinc-200/90 shadow-sm space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-orange-600 uppercase tracking-wider">
                    Education #{idx + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeListItem('education', idx)}
                    className="p-1 rounded-lg hover:bg-red-50 text-zinc-400 hover:text-red-600"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <InputField
                    label="Degree / Qualification"
                    value={edu.degree}
                    onChange={(v) => updateListItem('education', idx, { degree: v })}
                    placeholder="B.Tech in Computer Science"
                    className="sm:col-span-2"
                  />
                  <InputField
                    label="Institution / University"
                    value={edu.institution}
                    onChange={(v) => updateListItem('education', idx, { institution: v })}
                    placeholder="Delhi Technological University"
                    className="sm:col-span-2"
                  />
                  <InputField
                    label="Location"
                    value={edu.location}
                    onChange={(v) => updateListItem('education', idx, { location: v })}
                    placeholder="New Delhi, India"
                  />
                  <InputField
                    label="GPA / Percentage"
                    value={edu.gpa}
                    onChange={(v) => updateListItem('education', idx, { gpa: v })}
                    placeholder="8.9 / 10.0 CGPA"
                  />
                  <InputField
                    label="Start Year"
                    value={edu.startDate}
                    onChange={(v) => updateListItem('education', idx, { startDate: v })}
                    placeholder="2020"
                  />
                  <InputField
                    label="End Year"
                    value={edu.endDate}
                    onChange={(v) => updateListItem('education', idx, { endDate: v })}
                    placeholder="2024"
                  />
                  <InputField
                    label="Honors / Coursework"
                    value={edu.highlights}
                    onChange={(v) => updateListItem('education', idx, { highlights: v })}
                    placeholder="Dean’s Merit List • Key Coursework"
                    className="sm:col-span-2"
                  />
                </div>
              </div>
            ))}

            <button
              type="button"
              onClick={() =>
                addListItem('education', {
                  degree: '',
                  institution: '',
                  location: '',
                  startDate: '',
                  endDate: '',
                  gpa: '',
                  highlights: '',
                })
              }
              className="w-full py-2.5 rounded-2xl border-2 border-dashed border-zinc-300 hover:border-orange-400 text-xs font-bold text-zinc-700 hover:text-orange-600 flex items-center justify-center gap-1.5 transition-all"
            >
              <Plus size={15} /> Add Education
            </button>
          </div>
        )}

        {/* 5. SKILLS */}
        {activeTab === 'skills' && (
          <div className="space-y-4 animate-fade-in">
            <SectionVisibilityToggle sectionKey="skills" title="Skills & Competencies" />
            {(data.skills || []).map((sk, idx) => (
              <div key={sk.id || idx} className="p-4 rounded-2xl bg-white border border-zinc-200/90 shadow-sm space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-orange-600 uppercase tracking-wider">
                    Skill Group #{idx + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeListItem('skills', idx)}
                    className="p-1 rounded-lg hover:bg-red-50 text-zinc-400 hover:text-red-600"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
                <InputField
                  label="Category Name"
                  value={sk.category}
                  onChange={(v) => updateListItem('skills', idx, { category: v })}
                  placeholder="e.g., Languages & Frameworks"
                />
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-500 mb-1">
                    Skills (Comma-separated)
                  </label>
                  <textarea
                    rows={2}
                    value={(sk.items || []).join(', ')}
                    onChange={(e) =>
                      updateListItem('skills', idx, {
                        items: e.target.value
                          .split(',')
                          .map((x) => x.trim())
                          .filter(Boolean),
                      })
                    }
                    placeholder="React, TypeScript, Node.js, AWS, Docker"
                    className="w-full px-3 py-2 text-base sm:text-xs bg-zinc-50 border border-zinc-200 rounded-xl focus:outline-none focus:bg-white focus:border-orange-500"
                  />
                </div>
                <div className="flex items-center gap-3">
                  <label className="text-[11px] font-bold text-zinc-500 whitespace-nowrap">
                    Proficiency Bar ({sk.level || 85}%)
                  </label>
                  <input
                    type="range"
                    min="40"
                    max="100"
                    value={sk.level || 85}
                    onChange={(e) => updateListItem('skills', idx, { level: Number(e.target.value) })}
                    className="flex-1 accent-orange-600"
                  />
                </div>
              </div>
            ))}

            <button
              type="button"
              onClick={() =>
                addListItem('skills', {
                  category: 'New Skill Group',
                  items: ['Skill 1', 'Skill 2'],
                  level: 85,
                })
              }
              className="w-full py-2.5 rounded-2xl border-2 border-dashed border-zinc-300 hover:border-orange-400 text-xs font-bold text-zinc-700 hover:text-orange-600 flex items-center justify-center gap-1.5 transition-all"
            >
              <Plus size={15} /> Add Skill Category
            </button>
          </div>
        )}

        {/* 6. PROJECTS */}
        {activeTab === 'projects' && (
          <div className="space-y-4 animate-fade-in">
            <SectionVisibilityToggle sectionKey="projects" title="Projects & Portfolio" />
            {(data.projects || []).map((pr, idx) => (
              <div key={pr.id || idx} className="p-4 rounded-2xl bg-white border border-zinc-200/90 shadow-sm space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-orange-600 uppercase tracking-wider">
                    Project #{idx + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeListItem('projects', idx)}
                    className="p-1 rounded-lg hover:bg-red-50 text-zinc-400 hover:text-red-600"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <InputField
                    label="Project Name"
                    value={pr.name}
                    onChange={(v) => updateListItem('projects', idx, { name: v })}
                    placeholder="CSCorp Knowledge Hub"
                  />
                  <InputField
                    label="Tech Stack / Tools"
                    value={pr.tech}
                    onChange={(v) => updateListItem('projects', idx, { tech: v })}
                    placeholder="React, Node.js, MongoDB"
                  />
                  <InputField
                    label="Link (Live / GitHub)"
                    value={pr.link}
                    onChange={(v) => updateListItem('projects', idx, { link: v })}
                    placeholder="github.com/..."
                    className="sm:col-span-2"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-500 mb-1">
                    Description & Impact
                  </label>
                  <textarea
                    rows={2}
                    value={pr.description || ''}
                    onChange={(e) => updateListItem('projects', idx, { description: e.target.value })}
                    placeholder="What problem did you solve and what was the measurable result?"
                    className="w-full px-3 py-2 text-base sm:text-xs bg-zinc-50 border border-zinc-200 rounded-xl focus:outline-none focus:bg-white focus:border-orange-500"
                  />
                </div>
              </div>
            ))}

            <button
              type="button"
              onClick={() =>
                addListItem('projects', {
                  name: '',
                  role: '',
                  tech: '',
                  link: '',
                  startDate: '',
                  endDate: '',
                  description: '',
                })
              }
              className="w-full py-2.5 rounded-2xl border-2 border-dashed border-zinc-300 hover:border-orange-400 text-xs font-bold text-zinc-700 hover:text-orange-600 flex items-center justify-center gap-1.5 transition-all"
            >
              <Plus size={15} /> Add Project
            </button>
          </div>
        )}

        {/* 7. MORE (Certifications, Awards, Languages, Custom Section) */}
        {activeTab === 'more' && (
          <div className="space-y-6 animate-fade-in">
            {/* Certifications */}
            <div className="space-y-2.5">
              <SectionVisibilityToggle sectionKey="certifications" title="Certifications" />
              {(data.certifications || []).map((c, idx) => (
                <div key={c.id || idx} className="p-3 rounded-xl bg-white border border-zinc-200 space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-[11px] font-bold text-zinc-500">Certification #{idx + 1}</span>
                    <button type="button" onClick={() => removeListItem('certifications', idx)} className="text-zinc-400 hover:text-red-600">
                      <Trash2 size={13} />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <InputField label="Name" value={c.name} onChange={(v) => updateListItem('certifications', idx, { name: v })} className="sm:col-span-2" />
                    <InputField label="Issuer" value={c.issuer} onChange={(v) => updateListItem('certifications', idx, { issuer: v })} />
                    <InputField label="Year" value={c.date} onChange={(v) => updateListItem('certifications', idx, { date: v })} />
                  </div>
                </div>
              ))}
              <button
                type="button"
                onClick={() => addListItem('certifications', { name: '', issuer: '', date: '', credentialId: '' })}
                className="inline-flex items-center gap-1 text-xs font-bold text-orange-600 hover:text-orange-700"
              >
                <Plus size={13} /> Add Certification
              </button>
            </div>

            {/* Awards */}
            <div className="space-y-2.5">
              <SectionVisibilityToggle sectionKey="awards" title="Honors & Awards" />
              {(data.awards || []).map((a, idx) => (
                <div key={a.id || idx} className="p-3 rounded-xl bg-white border border-zinc-200 space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-[11px] font-bold text-zinc-500">Award #{idx + 1}</span>
                    <button type="button" onClick={() => removeListItem('awards', idx)} className="text-zinc-400 hover:text-red-600">
                      <Trash2 size={13} />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <InputField label="Title" value={a.title} onChange={(v) => updateListItem('awards', idx, { title: v })} className="sm:col-span-2" />
                    <InputField label="Issuer" value={a.issuer} onChange={(v) => updateListItem('awards', idx, { issuer: v })} />
                    <InputField label="Year" value={a.date} onChange={(v) => updateListItem('awards', idx, { date: v })} />
                  </div>
                </div>
              ))}
              <button
                type="button"
                onClick={() => addListItem('awards', { title: '', issuer: '', date: '', description: '' })}
                className="inline-flex items-center gap-1 text-xs font-bold text-orange-600 hover:text-orange-700"
              >
                <Plus size={13} /> Add Award
              </button>
            </div>

            {/* Languages */}
            <div className="space-y-2.5">
              <SectionVisibilityToggle sectionKey="languages" title="Languages" />
              {(data.languages || []).map((l, idx) => (
                <div key={l.id || idx} className="flex items-end gap-2">
                  <InputField label="Language" value={l.name} onChange={(v) => updateListItem('languages', idx, { name: v })} className="flex-1" />
                  <InputField label="Proficiency" value={l.proficiency} onChange={(v) => updateListItem('languages', idx, { proficiency: v })} className="flex-1" />
                  <button type="button" onClick={() => removeListItem('languages', idx)} className="p-2 mb-0.5 text-zinc-400 hover:text-red-600">
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() => addListItem('languages', { name: '', proficiency: 'Fluent' })}
                className="inline-flex items-center gap-1 text-xs font-bold text-orange-600 hover:text-orange-700"
              >
                <Plus size={13} /> Add Language
              </button>
            </div>

            {/* Custom Section */}
            <div className="space-y-2.5">
              <SectionVisibilityToggle sectionKey="custom" title="Custom Section (Publications / Volunteering)" />
              <InputField
                label="Section Heading"
                value={data.customSection?.title}
                onChange={(v) =>
                  onChange({
                    ...data,
                    customSection: { ...(data.customSection || { items: [] }), title: v },
                  })
                }
                placeholder="Publications & Speaking"
              />
              {(data.customSection?.items || []).map((it, idx) => (
                <div key={it.id || idx} className="p-3 rounded-xl bg-white border border-zinc-200 space-y-2">
                  <div className="flex justify-between">
                    <span className="text-[11px] font-bold text-zinc-500">Item #{idx + 1}</span>
                    <button
                      type="button"
                      onClick={() => {
                        const next = (data.customSection?.items || []).filter((_, i) => i !== idx);
                        onChange({ ...data, customSection: { ...data.customSection, items: next } });
                      }}
                      className="text-zinc-400 hover:text-red-600"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                  <InputField
                    label="Heading"
                    value={it.heading}
                    onChange={(v) => {
                      const next = [...(data.customSection?.items || [])];
                      next[idx] = { ...next[idx], heading: v };
                      onChange({ ...data, customSection: { ...data.customSection, items: next } });
                    }}
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <InputField
                      label="Subtitle / Org"
                      value={it.subheading}
                      onChange={(v) => {
                        const next = [...(data.customSection?.items || [])];
                        next[idx] = { ...next[idx], subheading: v };
                        onChange({ ...data, customSection: { ...data.customSection, items: next } });
                      }}
                    />
                    <InputField
                      label="Date"
                      value={it.date}
                      onChange={(v) => {
                        const next = [...(data.customSection?.items || [])];
                        next[idx] = { ...next[idx], date: v };
                        onChange({ ...data, customSection: { ...data.customSection, items: next } });
                      }}
                    />
                  </div>
                  <InputField
                    label="Description"
                    value={it.description}
                    onChange={(v) => {
                      const next = [...(data.customSection?.items || [])];
                      next[idx] = { ...next[idx], description: v };
                      onChange({ ...data, customSection: { ...data.customSection, items: next } });
                    }}
                  />
                </div>
              ))}
              <button
                type="button"
                onClick={() => {
                  const next = [
                    ...(data.customSection?.items || []),
                    { id: `cust-${Date.now()}`, heading: '', subheading: '', date: '', description: '' },
                  ];
                  onChange({
                    ...data,
                    customSection: { title: data.customSection?.title || 'Additional Information', items: next },
                  });
                }}
                className="inline-flex items-center gap-1 text-xs font-bold text-orange-600 hover:text-orange-700"
              >
                <Plus size={13} /> Add Custom Entry
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default EditorPanel;
