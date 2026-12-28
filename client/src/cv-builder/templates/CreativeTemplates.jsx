import React from 'react';
import { formatRange, isSectionVisible, getContactItems, hexToRgba, flattenSkills, AvatarBadge } from './templateHelpers';

/* ============================================================================
   15. MILAN EDITORIAL (High-Fashion Magazine Asymmetric Layout)
   ============================================================================ */
export const MilanEditorialTemplate = ({ data, accent, fontFamily, density }) => {
  const p = data.personal || {};
  const contacts = getContactItems(p);
  const vis = (k) => isSectionVisible(data._hidden, k, data);
  const baseFont = fontFamily || "'DM Sans', 'Inter', sans-serif";
  const displayFont = "'Playfair Display', Georgia, serif";

  const nameParts = (p.fullName || 'Your Name').trim().split(/\s+/);
  const firstName = nameParts.slice(0, -1).join(' ') || nameParts[0];
  const lastName = nameParts.length > 1 ? nameParts[nameParts.length - 1] : '';

  const Head = ({ title }) => (
    <div style={{ fontFamily: displayFont, fontSize: '14px', fontWeight: 700, fontStyle: 'italic', color: accent, marginBottom: '8px', borderBottom: '1px solid #e4e4e7', paddingBottom: '3px' }}>
      {title}
    </div>
  );

  return (
    <div style={{ fontFamily: baseFont, padding: `${density.padY} ${density.padX}`, color: '#18181b', fontSize: `${10.9 * density.scale}px`, lineHeight: 1.52, display: 'flex', flexDirection: 'column', gap: '18px' }}>
      {/* Oversized Editorial Masthead */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', borderBottom: `2px solid #09090b`, paddingBottom: '16px' }}>
        <div>
          <h1 style={{ fontFamily: displayFont, fontSize: '38px', fontWeight: 800, margin: 0, lineHeight: 0.98, letterSpacing: '-0.02em', color: '#09090b' }}>
            {firstName}{' '}
            <span style={{ fontStyle: 'italic', color: accent }}>{lastName}</span>
          </h1>
          {p.jobTitle && (
            <div style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.2em', textTransform: 'uppercase', color: '#52525b', marginTop: '8px' }}>
              {p.jobTitle}
            </div>
          )}
        </div>
        <div style={{ textAlign: 'right', fontSize: '10px', color: '#52525b', lineHeight: 1.7 }}>
          {contacts.slice(0, 4).map((c) => <div key={c.key}>{c.label}</div>)}
        </div>
      </div>

      {vis('summary') && (
        <p style={{ margin: 0, fontFamily: displayFont, fontSize: '13px', fontStyle: 'italic', color: '#27272a', lineHeight: 1.55, paddingLeft: '14px', borderLeft: `2.5px solid ${accent}` }}>
          “{data.summary}”
        </p>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '64% 36%', gap: '26px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {vis('experience') && (
            <section>
              <Head title="Experience" />
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {data.experience.map((exp) => (
                  <div key={exp.id}>
                    <div style={{ fontSize: '12.2px', fontWeight: 800, color: '#09090b' }}>{exp.role}</div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10.2px', color: accent, fontWeight: 600, marginBottom: '4px' }}>
                      <span>{exp.company}</span>
                      <span style={{ color: '#71717a' }}>{formatRange(exp.startDate, exp.endDate, exp.current)}</span>
                    </div>
                    <ul style={{ margin: '0 0 0 14px', padding: 0, color: '#3f3f46' }}>
                      {(exp.bullets || []).filter(Boolean).map((b, i) => (
                        <li key={i} style={{ marginBottom: '2.5px' }}>{b}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </section>
          )}

          {vis('projects') && (
            <section>
              <Head title="Selected Portfolio" />
              {data.projects.map((pr) => (
                <div key={pr.id} style={{ marginBottom: '8px' }}>
                  <strong>{pr.name}</strong> {pr.link && <span style={{ fontSize: '9.8px', color: accent }}>— {pr.link}</span>}
                  <p style={{ margin: '2px 0 0', fontSize: '10.3px', color: '#3f3f46' }}>{pr.description}</p>
                </div>
              ))}
            </section>
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {vis('skills') && (
            <section>
              <Head title="Expertise" />
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {data.skills.map((s) => (
                  <div key={s.id}>
                    <div style={{ fontSize: '9.8px', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.1em', color: '#09090b', marginBottom: '3px' }}>
                      {s.category}
                    </div>
                    <div style={{ fontSize: '10.4px', color: '#52525b' }}>{(s.items || []).join(', ')}</div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {vis('education') && (
            <section>
              <Head title="Education" />
              {data.education.map((edu) => (
                <div key={edu.id} style={{ marginBottom: '8px' }}>
                  <div style={{ fontWeight: 700 }}>{edu.degree}</div>
                  <div style={{ color: '#52525b', fontSize: '10.2px' }}>{edu.institution}</div>
                  <div style={{ color: accent, fontSize: '9.8px', fontWeight: 600 }}>{formatRange(edu.startDate, edu.endDate)}</div>
                </div>
              ))}
            </section>
          )}

          {(vis('awards') || vis('certifications')) && (
            <section>
              <Head title="Recognition" />
              {data.awards.map((a) => (
                <div key={a.id} style={{ marginBottom: '5px', fontSize: '10.2px' }}>
                  <strong>{a.title}</strong> · <span style={{ color: '#71717a' }}>{a.issuer}</span>
                </div>
              ))}
              {data.certifications.map((c) => (
                <div key={c.id} style={{ marginBottom: '5px', fontSize: '10.2px' }}>
                  <strong>{c.name}</strong> · <span style={{ color: '#71717a' }}>{c.issuer}</span>
                </div>
              ))}
            </section>
          )}
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   16. TOKYO MODERN (Dark Architectural Left Sidebar + Avatar + Skill Bars)
   ============================================================================ */
export const TokyoModernTemplate = ({ data, accent, fontFamily, density }) => {
  const p = data.personal || {};
  const contacts = getContactItems(p);
  const vis = (k) => isSectionVisible(data._hidden, k, data);
  const baseFont = fontFamily || "'Plus Jakarta Sans', 'Inter', sans-serif";

  const SideTitle = ({ text }) => (
    <div style={{ fontSize: '9.8px', fontWeight: 800, letterSpacing: '0.18em', textTransform: 'uppercase', color: accent, marginBottom: '8px' }}>
      {text}
    </div>
  );

  const MainTitle = ({ text }) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '9px' }}>
      <span style={{ width: '16px', height: '3px', background: accent, borderRadius: '2px' }} />
      <h2 style={{ margin: 0, fontSize: '12px', fontWeight: 800, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#09090b' }}>
        {text}
      </h2>
    </div>
  );

  return (
    <div style={{ fontFamily: baseFont, display: 'grid', gridTemplateColumns: '33% 67%', minHeight: '1123px', fontSize: `${10.8 * density.scale}px`, lineHeight: 1.48 }}>
      {/* Dark Architectural Sidebar */}
      <div style={{ background: '#111114', color: '#e4e4e7', padding: '34px 24px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
          <AvatarBadge personal={p} accent={accent} size={86} rounded="18px" border={`2px solid ${accent}`} />
          <h1 style={{ fontSize: '20px', fontWeight: 800, color: '#ffffff', margin: '12px 0 3px', lineHeight: 1.15 }}>
            {p.fullName || 'Your Name'}
          </h1>
          {p.jobTitle && (
            <div style={{ fontSize: '10.6px', color: accent, fontWeight: 600 }}>{p.jobTitle}</div>
          )}
        </div>

        <section>
          <SideTitle text="Contact" />
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '10px', color: '#d4d4d8' }}>
            {contacts.map((c) => (
              <div key={c.key} style={{ display: 'flex', alignItems: 'center', gap: '7px', wordBreak: 'break-word' }}>
                <c.Icon size={11} color={accent} style={{ flexShrink: 0 }} />
                <span>{c.label}</span>
              </div>
            ))}
          </div>
        </section>

        {vis('skills') && (
          <section>
            <SideTitle text="Skill Proficiency" />
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {data.skills.map((s) => (
                <div key={s.id}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', fontWeight: 700, color: '#ffffff', marginBottom: '4px' }}>
                    <span>{s.category}</span>
                    <span style={{ color: accent }}>{s.level || 88}%</span>
                  </div>
                  <div style={{ height: '4px', background: '#27272a', borderRadius: '99px', overflow: 'hidden', marginBottom: '4px' }}>
                    <div style={{ width: `${s.level || 88}%`, height: '100%', background: accent, borderRadius: '99px' }} />
                  </div>
                  <div style={{ fontSize: '9.4px', color: '#a1a1aa' }}>{(s.items || []).join(' · ')}</div>
                </div>
              ))}
            </div>
          </section>
        )}

        {vis('languages') && (
          <section>
            <SideTitle text="Languages" />
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '10px' }}>
              {data.languages.map((l) => (
                <div key={l.id} style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#ffffff', fontWeight: 600 }}>{l.name}</span>
                  <span style={{ color: '#a1a1aa' }}>{l.proficiency}</span>
                </div>
              ))}
            </div>
          </section>
        )}

        {vis('certifications') && (
          <section>
            <SideTitle text="Certifications" />
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '9.8px' }}>
              {data.certifications.map((c) => (
                <div key={c.id}>
                  <div style={{ fontWeight: 700, color: '#ffffff' }}>{c.name}</div>
                  <div style={{ color: '#a1a1aa', fontSize: '9.2px' }}>{c.issuer} · {c.date}</div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Crisp White Story Canvas */}
      <div style={{ padding: '34px 32px', color: '#18181b', display: 'flex', flexDirection: 'column', gap: '18px' }}>
        {vis('summary') && (
          <section>
            <MainTitle text="About" />
            <p style={{ margin: 0, color: '#3f3f46' }}>{data.summary}</p>
          </section>
        )}

        {vis('experience') && (
          <section>
            <MainTitle text="Experience" />
            <div style={{ display: 'flex', flexDirection: 'column', gap: '13px' }}>
              {data.experience.map((exp) => (
                <div key={exp.id}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                    <strong style={{ fontSize: '12.4px', color: '#09090b' }}>{exp.role}</strong>
                    <span style={{ fontSize: '9.8px', fontWeight: 700, color: accent }}>{formatRange(exp.startDate, exp.endDate, exp.current)}</span>
                  </div>
                  <div style={{ fontSize: '10.6px', fontWeight: 600, color: '#52525b', marginBottom: '4px' }}>
                    {exp.company}{exp.location ? ` · ${exp.location}` : ''}
                  </div>
                  <ul style={{ margin: '0 0 0 15px', padding: 0, color: '#27272a' }}>
                    {(exp.bullets || []).filter(Boolean).map((b, i) => (
                      <li key={i} style={{ marginBottom: '2.5px' }}>{b}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        )}

        {vis('projects') && (
          <section>
            <MainTitle text="Featured Projects" />
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {data.projects.map((pr) => (
                <div key={pr.id} style={{ padding: '9px 12px', borderRadius: '8px', background: '#fafafc', border: '1px solid #e4e4e7' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <strong style={{ fontSize: '11.2px' }}>{pr.name}</strong>
                    <span style={{ fontSize: '9.6px', color: accent, fontWeight: 600 }}>{pr.tech}</span>
                  </div>
                  <p style={{ margin: '3px 0 0', fontSize: '10.2px', color: '#3f3f46' }}>{pr.description}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {vis('education') && (
          <section>
            <MainTitle text="Education" />
            {data.education.map((edu) => (
              <div key={edu.id} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                <div>
                  <strong>{edu.degree}</strong>
                  <div style={{ color: '#52525b', fontSize: '10.3px' }}>{edu.institution}{edu.gpa ? ` · ${edu.gpa}` : ''}</div>
                </div>
                <span style={{ fontSize: '10px', color: '#71717a' }}>{formatRange(edu.startDate, edu.endDate)}</span>
              </div>
            ))}
          </section>
        )}
      </div>
    </div>
  );
};

/* ============================================================================
   17. CORAL STUDIO (Warm Tinted Creative Hero Card + Rounded Pills)
   ============================================================================ */
export const CoralStudioTemplate = ({ data, accent, fontFamily, density }) => {
  const p = data.personal || {};
  const contacts = getContactItems(p);
  const vis = (k) => isSectionVisible(data._hidden, k, data);
  const baseFont = fontFamily || "'Plus Jakarta Sans', 'DM Sans', sans-serif";

  const Head = ({ title }) => (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '3px 11px', borderRadius: '999px', background: hexToRgba(accent, 0.1), color: accent, fontSize: '10px', fontWeight: 800, letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: '9px' }}>
      {title}
    </div>
  );

  return (
    <div style={{ fontFamily: baseFont, padding: '26px 32px', color: '#18181b', fontSize: `${10.9 * density.scale}px`, lineHeight: 1.5, display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Warm Tinted Hero Card */}
      <div
        style={{
          background: `linear-gradient(135deg, ${hexToRgba(accent, 0.12)} 0%, ${hexToRgba(accent, 0.03)} 100%)`,
          border: `1px solid ${hexToRgba(accent, 0.22)}`,
          borderRadius: '20px',
          padding: '22px 26px',
          display: 'flex',
          alignItems: 'center',
          gap: '20px',
        }}
      >
        <AvatarBadge personal={p} accent={accent} size={74} rounded="20px" border="3px solid #ffffff" />
        <div style={{ flex: 1 }}>
          <h1 style={{ fontSize: '26px', fontWeight: 800, margin: 0, letterSpacing: '-0.03em', color: '#09090b' }}>
            {p.fullName || 'Your Name'}
          </h1>
          {p.jobTitle && <div style={{ fontSize: '13px', fontWeight: 700, color: accent, marginTop: '2px' }}>{p.jobTitle}</div>}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px 12px', marginTop: '8px', fontSize: '10px', color: '#52525b' }}>
            {contacts.map((c) => (
              <span key={c.key} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <c.Icon size={11} color={accent} />
                {c.label}
              </span>
            ))}
          </div>
        </div>
      </div>

      {vis('summary') && (
        <section>
          <Head title="Creative Profile" />
          <p style={{ margin: 0, color: '#3f3f46' }}>{data.summary}</p>
        </section>
      )}

      {vis('experience') && (
        <section>
          <Head title="Work History" />
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {data.experience.map((exp) => (
              <div key={exp.id} style={{ padding: '12px 15px', borderRadius: '12px', border: '1px solid #ececef', background: '#ffffff' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                  <div>
                    <strong style={{ fontSize: '12.2px', color: '#09090b' }}>{exp.role}</strong>
                    <span style={{ color: accent, fontWeight: 700 }}> · {exp.company}</span>
                  </div>
                  <span style={{ fontSize: '10px', fontWeight: 700, color: '#71717a' }}>{formatRange(exp.startDate, exp.endDate, exp.current)}</span>
                </div>
                <ul style={{ margin: '5px 0 0 15px', padding: 0, color: '#3f3f46' }}>
                  {(exp.bullets || []).filter(Boolean).map((b, i) => (
                    <li key={i} style={{ marginBottom: '2px' }}>{b}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '18px' }}>
        {vis('skills') && (
          <section>
            <Head title="Toolkit & Skills" />
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
              {flattenSkills(data.skills).map((sk, idx) => (
                <span key={idx} style={{ fontSize: '10px', fontWeight: 700, padding: '3px 10px', borderRadius: '999px', background: '#f4f4f8', color: '#18181b', border: '1px solid #e4e4e7' }}>
                  {sk}
                </span>
              ))}
            </div>
          </section>
        )}

        {vis('education') && (
          <section>
            <Head title="Education & Honors" />
            {data.education.map((edu) => (
              <div key={edu.id} style={{ marginBottom: '6px' }}>
                <div style={{ fontWeight: 700 }}>{edu.degree}</div>
                <div style={{ fontSize: '10.2px', color: '#52525b' }}>{edu.institution} · {formatRange(edu.startDate, edu.endDate)}</div>
              </div>
            ))}
            {vis('awards') &&
              data.awards.map((a) => (
                <div key={a.id} style={{ fontSize: '10px', color: accent, fontWeight: 600, marginTop: '4px' }}>
                  ★ {a.title} ({a.date})
                </div>
              ))}
          </section>
        )}
      </div>
    </div>
  );
};

/* ============================================================================
   18. NORDIC TIMELINE (Visual Vertical Node Timeline + Crisp Lower Grid)
   ============================================================================ */
export const NordicTimelineTemplate = ({ data, accent, fontFamily, density }) => {
  const p = data.personal || {};
  const contacts = getContactItems(p);
  const vis = (k) => isSectionVisible(data._hidden, k, data);
  const baseFont = fontFamily || "'Inter', 'Plus Jakarta Sans', sans-serif";

  const SecTitle = ({ title }) => (
    <h2 style={{ fontSize: '11px', fontWeight: 800, letterSpacing: '0.16em', textTransform: 'uppercase', color: accent, margin: '0 0 10px' }}>
      {title}
    </h2>
  );

  return (
    <div style={{ fontFamily: baseFont, padding: `${density.padY} ${density.padX}`, color: '#18181b', fontSize: `${10.9 * density.scale}px`, lineHeight: 1.48, display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Clean Centered-Left Split Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: `2px solid ${accent}`, paddingBottom: '14px' }}>
        <div>
          <h1 style={{ fontSize: '28px', fontWeight: 800, margin: 0, letterSpacing: '-0.03em' }}>{p.fullName || 'Your Name'}</h1>
          {p.jobTitle && <div style={{ fontSize: '13px', fontWeight: 600, color: '#52525b', marginTop: '2px' }}>{p.jobTitle}</div>}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '3px', textAlign: 'right', fontSize: '10px', color: '#52525b' }}>
          {contacts.slice(0, 4).map((c) => <span key={c.key}>{c.label}</span>)}
        </div>
      </div>

      {vis('summary') && (
        <section>
          <SecTitle title="Profile" />
          <p style={{ margin: 0, color: '#3f3f46' }}>{data.summary}</p>
        </section>
      )}

      {vis('experience') && (
        <section>
          <SecTitle title="Career Timeline" />
          <div style={{ position: 'relative', paddingLeft: '22px', borderLeft: `2px solid ${hexToRgba(accent, 0.28)}`, display: 'flex', flexDirection: 'column', gap: '14px', marginLeft: '5px' }}>
            {data.experience.map((exp) => (
              <div key={exp.id} style={{ position: 'relative' }}>
                <span
                  style={{
                    position: 'absolute',
                    left: '-29px',
                    top: '4px',
                    width: '12px',
                    height: '12px',
                    borderRadius: '50%',
                    background: '#ffffff',
                    border: `3px solid ${accent}`,
                  }}
                />
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                  <strong style={{ fontSize: '12.4px', color: '#09090b' }}>{exp.role}</strong>
                  <span style={{ fontSize: '10px', fontWeight: 700, color: accent }}>{formatRange(exp.startDate, exp.endDate, exp.current)}</span>
                </div>
                <div style={{ fontSize: '10.6px', fontWeight: 600, color: '#52525b', marginBottom: '3px' }}>
                  {exp.company}{exp.location ? ` · ${exp.location}` : ''}
                </div>
                <ul style={{ margin: '2px 0 0 15px', padding: 0, color: '#27272a' }}>
                  {(exp.bullets || []).filter(Boolean).map((b, i) => (
                    <li key={i} style={{ marginBottom: '2px' }}>{b}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '22px', borderTop: '1px solid #e4e4e7', paddingTop: '14px' }}>
        {vis('education') && (
          <section>
            <SecTitle title="Education" />
            <div style={{ paddingLeft: '16px', borderLeft: `2px solid ${hexToRgba(accent, 0.25)}`, display: 'flex', flexDirection: 'column', gap: '9px' }}>
              {data.education.map((edu) => (
                <div key={edu.id}>
                  <div style={{ fontWeight: 700 }}>{edu.degree}</div>
                  <div style={{ color: '#52525b', fontSize: '10.3px' }}>{edu.institution}</div>
                  <div style={{ color: accent, fontSize: '9.8px', fontWeight: 600 }}>{formatRange(edu.startDate, edu.endDate)}{edu.gpa ? ` · ${edu.gpa}` : ''}</div>
                </div>
              ))}
            </div>
          </section>
        )}

        {vis('skills') && (
          <section>
            <SecTitle title="Core Skills" />
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {data.skills.map((s) => (
                <div key={s.id}>
                  <strong style={{ fontSize: '10.4px' }}>{s.category}: </strong>
                  <span style={{ color: '#3f3f46', fontSize: '10.3px' }}>{(s.items || []).join(', ')}</span>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
