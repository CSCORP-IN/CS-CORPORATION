import React from 'react';
import { formatRange, isSectionVisible, getContactItems, hexToRgba } from './templateHelpers';

/* ============================================================================
   1. HARVARD CLASSIC (Ivy League Serif Standard — 99% ATS)
   ============================================================================ */
export const HarvardClassicTemplate = ({ data, accent, fontFamily, density }) => {
  const p = data.personal || {};
  const contacts = getContactItems(p);
  const vis = (k) => isSectionVisible(data._hidden, k, data);
  const baseFont = fontFamily || "'EB Garamond', Georgia, 'Times New Roman', serif";

  const SectionHead = ({ title }) => (
    <div
      style={{
        fontSize: '12.5px',
        fontWeight: 700,
        letterSpacing: '0.12em',
        textTransform: 'uppercase',
        color: accent,
        borderBottom: `1.2px solid ${accent}`,
        paddingBottom: '3px',
        marginBottom: '8px',
      }}
    >
      {title}
    </div>
  );

  return (
    <div
      style={{
        fontFamily: baseFont,
        padding: `${density.padY} ${density.padX}`,
        color: '#111827',
        fontSize: `${12.2 * density.scale}px`,
        lineHeight: 1.44,
        display: 'flex',
        flexDirection: 'column',
        gap: density.gap,
      }}
    >
      {/* Centered Formal Ivy Header */}
      <div style={{ textAlign: 'center', paddingBottom: '6px' }}>
        <h1 style={{ fontSize: '28px', fontWeight: 700, letterSpacing: '0.04em', margin: 0, color: '#09090b' }}>
          {p.fullName || 'Your Name'}
        </h1>
        {p.jobTitle && (
          <div style={{ fontSize: '13.5px', fontStyle: 'italic', color: '#3f3f46', marginTop: '2px' }}>
            {p.jobTitle}
          </div>
        )}
        <div style={{ fontSize: '11px', color: '#374151', marginTop: '6px', display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '4px 10px' }}>
          {contacts.map((c, idx) => (
            <span key={c.key}>
              {idx > 0 && <span style={{ marginRight: '10px', color: '#9ca3af' }}>•</span>}
              {c.label}
            </span>
          ))}
        </div>
      </div>

      {vis('summary') && (
        <section>
          <SectionHead title="Executive Summary" />
          <p style={{ margin: 0, textAlign: 'justify' }}>{data.summary}</p>
        </section>
      )}

      {vis('experience') && (
        <section>
          <SectionHead title="Professional Experience" />
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {data.experience.map((exp) => (
              <div key={exp.id}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                  <strong style={{ fontSize: '13px', color: '#09090b' }}>{exp.company}</strong>
                  <span style={{ fontSize: '11.5px', color: '#374151' }}>{exp.location}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', fontStyle: 'italic', marginBottom: '3px' }}>
                  <span style={{ fontWeight: 600 }}>{exp.role}</span>
                  <span style={{ fontSize: '11.5px', color: '#374151' }}>{formatRange(exp.startDate, exp.endDate, exp.current)}</span>
                </div>
                <ul style={{ margin: '2px 0 0 18px', padding: 0 }}>
                  {(exp.bullets || []).filter(Boolean).map((b, i) => (
                    <li key={i} style={{ marginBottom: '2px' }}>{b}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      )}

      {vis('education') && (
        <section>
          <SectionHead title="Education" />
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {data.education.map((edu) => (
              <div key={edu.id}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                  <strong style={{ fontSize: '13px' }}>{edu.institution}</strong>
                  <span style={{ fontSize: '11.5px', color: '#374151' }}>{edu.location}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                  <span style={{ fontStyle: 'italic' }}>
                    {edu.degree}{edu.gpa ? ` — ${edu.gpa}` : ''}
                  </span>
                  <span style={{ fontSize: '11.5px', color: '#374151' }}>{formatRange(edu.startDate, edu.endDate)}</span>
                </div>
                {edu.highlights && <div style={{ fontSize: '11.2px', color: '#4b5563' }}>{edu.highlights}</div>}
              </div>
            ))}
          </div>
        </section>
      )}

      {vis('projects') && (
        <section>
          <SectionHead title="Selected Projects" />
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {data.projects.map((pr) => (
              <div key={pr.id}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                  <span>
                    <strong>{pr.name}</strong>
                    {pr.tech && <span style={{ fontStyle: 'italic', color: '#4b5563' }}> ({pr.tech})</span>}
                  </span>
                  <span style={{ fontSize: '11px', color: '#4b5563' }}>{pr.link || formatRange(pr.startDate, pr.endDate)}</span>
                </div>
                {pr.description && <p style={{ margin: '1px 0 0', fontSize: '11.6px' }}>{pr.description}</p>}
              </div>
            ))}
          </div>
        </section>
      )}

      {vis('skills') && (
        <section>
          <SectionHead title="Skills & Competencies" />
          <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
            {data.skills.map((s) => (
              <div key={s.id}>
                <strong>{s.category}: </strong>
                <span>{(s.items || []).join(', ')}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {(vis('certifications') || vis('awards') || vis('languages')) && (
        <section>
          <SectionHead title="Credentials & Additional" />
          <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', fontSize: '11.5px' }}>
            {vis('certifications') && (
              <div>
                <strong>Certifications: </strong>
                {data.certifications.map((c) => `${c.name} (${c.issuer}${c.date ? `, ${c.date}` : ''})`).join(' • ')}
              </div>
            )}
            {vis('awards') && (
              <div>
                <strong>Honors & Awards: </strong>
                {data.awards.map((a) => `${a.title} — ${a.issuer}${a.date ? ` (${a.date})` : ''}`).join(' • ')}
              </div>
            )}
            {vis('languages') && (
              <div>
                <strong>Languages: </strong>
                {data.languages.map((l) => `${l.name} (${l.proficiency})`).join(', ')}
              </div>
            )}
          </div>
        </section>
      )}

      {vis('custom') && (
        <section>
          <SectionHead title={data.customSection.title || 'Additional Information'} />
          {data.customSection.items.map((it) => (
            <div key={it.id} style={{ marginBottom: '4px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span><strong>{it.heading}</strong>{it.subheading ? ` — ${it.subheading}` : ''}</span>
                <span style={{ fontSize: '11px', color: '#4b5563' }}>{it.date}</span>
              </div>
              {it.description && <div style={{ fontSize: '11.4px' }}>{it.description}</div>}
            </div>
          ))}
        </section>
      )}
    </div>
  );
};

/* ============================================================================
   2. JAKE'S LATEX TECH (Iconic Overleaf Engineering Standard — 99% ATS)
   ============================================================================ */
export const JakesLatexTemplate = ({ data, accent, fontFamily, density }) => {
  const p = data.personal || {};
  const contacts = getContactItems(p);
  const vis = (k) => isSectionVisible(data._hidden, k, data);
  const baseFont = fontFamily || "'EB Garamond', 'Merriweather', Georgia, serif";

  const SecTitle = ({ children }) => (
    <div
      style={{
        fontSize: '12px',
        fontWeight: 700,
        letterSpacing: '0.09em',
        textTransform: 'uppercase',
        color: accent,
        borderBottom: `1px solid ${accent}`,
        paddingBottom: '2px',
        marginBottom: '6px',
      }}
    >
      {children}
    </div>
  );

  return (
    <div
      style={{
        fontFamily: baseFont,
        padding: '28px 34px',
        color: '#09090b',
        fontSize: `${11.6 * density.scale}px`,
        lineHeight: 1.38,
        display: 'flex',
        flexDirection: 'column',
        gap: '11px',
      }}
    >
      {/* Compact LaTeX Header */}
      <div style={{ textAlign: 'center' }}>
        <h1 style={{ fontSize: '26px', fontWeight: 800, margin: 0, letterSpacing: '0.02em' }}>
          {p.fullName || 'Your Name'}
        </h1>
        <div style={{ fontSize: '11px', color: '#27272a', marginTop: '4px', display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '4px 8px' }}>
          {contacts.map((c, i) => (
            <span key={c.key}>
              {i > 0 && <span style={{ marginRight: '8px', color: '#71717a' }}>|</span>}
              <span style={{ textDecoration: c.key === 'email' || c.key === 'website' || c.key === 'github' || c.key === 'linkedin' ? 'underline' : 'none' }}>
                {c.label}
              </span>
            </span>
          ))}
        </div>
      </div>

      {vis('summary') && (
        <section>
          <SecTitle>Summary</SecTitle>
          <p style={{ margin: 0 }}>{data.summary}</p>
        </section>
      )}

      {vis('education') && (
        <section>
          <SecTitle>Education</SecTitle>
          {data.education.map((edu) => (
            <div key={edu.id} style={{ marginBottom: '5px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <strong>{edu.institution}</strong>
                <span>{edu.location}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontStyle: 'italic' }}>
                <span>{edu.degree}{edu.gpa ? ` | ${edu.gpa}` : ''}</span>
                <span>{formatRange(edu.startDate, edu.endDate)}</span>
              </div>
              {edu.highlights && <div style={{ fontSize: '10.8px', color: '#3f3f46' }}>{edu.highlights}</div>}
            </div>
          ))}
        </section>
      )}

      {vis('experience') && (
        <section>
          <SecTitle>Experience</SecTitle>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {data.experience.map((exp) => (
              <div key={exp.id}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <strong>{exp.role}</strong>
                  <span style={{ fontWeight: 600 }}>{formatRange(exp.startDate, exp.endDate, exp.current)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontStyle: 'italic', color: '#27272a' }}>
                  <span>{exp.company}</span>
                  <span>{exp.location}</span>
                </div>
                <ul style={{ margin: '3px 0 0 16px', padding: 0 }}>
                  {(exp.bullets || []).filter(Boolean).map((b, i) => (
                    <li key={i} style={{ marginBottom: '2px' }}>{b}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      )}

      {vis('projects') && (
        <section>
          <SecTitle>Projects</SecTitle>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {data.projects.map((pr) => (
              <div key={pr.id}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>
                    <strong>{pr.name}</strong>
                    {pr.tech && <span style={{ fontStyle: 'italic' }}> | {pr.tech}</span>}
                  </span>
                  <span style={{ fontSize: '11px' }}>{formatRange(pr.startDate, pr.endDate) || pr.link}</span>
                </div>
                {pr.description && (
                  <ul style={{ margin: '2px 0 0 16px', padding: 0 }}>
                    <li>{pr.description}{pr.link ? ` (${pr.link})` : ''}</li>
                  </ul>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {vis('skills') && (
        <section>
          <SecTitle>Technical Skills</SecTitle>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
            {data.skills.map((s) => (
              <div key={s.id}>
                <strong>{s.category}: </strong>
                <span>{(s.items || []).join(', ')}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {(vis('certifications') || vis('awards')) && (
        <section>
          <SecTitle>Certifications &amp; Honors</SecTitle>
          <ul style={{ margin: '2px 0 0 16px', padding: 0 }}>
            {vis('certifications') &&
              data.certifications.map((c) => (
                <li key={c.id}>
                  <strong>{c.name}</strong> — {c.issuer} {c.date ? `(${c.date})` : ''}
                </li>
              ))}
            {vis('awards') &&
              data.awards.map((a) => (
                <li key={a.id}>
                  <strong>{a.title}</strong> — {a.issuer} {a.date ? `(${a.date})` : ''}
                </li>
              ))}
          </ul>
        </section>
      )}
    </div>
  );
};

/* ============================================================================
   3. WALL STREET FINANCE (Double-Rule Boardroom Classic — 98% ATS)
   ============================================================================ */
export const WallStreetFinanceTemplate = ({ data, accent, fontFamily, density }) => {
  const p = data.personal || {};
  const contacts = getContactItems(p);
  const vis = (k) => isSectionVisible(data._hidden, k, data);
  const baseFont = fontFamily || "'Merriweather', Georgia, serif";

  const Head = ({ title }) => (
    <div style={{ marginBottom: '7px' }}>
      <div style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase', color: accent }}>
        {title}
      </div>
      <div style={{ height: '1px', background: accent, marginTop: '3px' }} />
    </div>
  );

  return (
    <div
      style={{
        fontFamily: baseFont,
        padding: `${density.padY} ${density.padX}`,
        color: '#18181b',
        fontSize: `${10.6 * density.scale}px`,
        lineHeight: 1.5,
        display: 'flex',
        flexDirection: 'column',
        gap: density.gap,
      }}
    >
      {/* Double-rule Institutional Header */}
      <div style={{ borderTop: `3px solid ${accent}`, borderBottom: `1px solid ${accent}`, padding: '12px 0 10px', textAlign: 'center' }}>
        <h1 style={{ fontSize: '23px', fontWeight: 700, margin: 0, letterSpacing: '0.06em', textTransform: 'uppercase', color: '#09090b' }}>
          {p.fullName || 'Your Name'}
        </h1>
        {p.jobTitle && (
          <div style={{ fontSize: '11.5px', fontWeight: 600, color: accent, marginTop: '3px', letterSpacing: '0.05em' }}>
            {p.jobTitle}
          </div>
        )}
        <div style={{ fontSize: '10px', color: '#52525b', marginTop: '6px' }}>
          {contacts.map((c) => c.label).join('  |  ')}
        </div>
      </div>

      {vis('summary') && (
        <section>
          <Head title="Profile & Key Mandate" />
          <p style={{ margin: 0, color: '#27272a' }}>{data.summary}</p>
        </section>
      )}

      {vis('experience') && (
        <section>
          <Head title="Professional Experience" />
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {data.experience.map((exp) => (
              <div key={exp.id}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                  <span style={{ fontWeight: 700, fontSize: '11.5px', color: '#09090b' }}>{exp.company}</span>
                  <span style={{ fontSize: '10px', fontWeight: 700, color: accent }}>{formatRange(exp.startDate, exp.endDate, exp.current)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontStyle: 'italic', color: '#3f3f46', marginBottom: '3px' }}>
                  <span>{exp.role}</span>
                  <span>{exp.location}</span>
                </div>
                <ul style={{ margin: '2px 0 0 16px', padding: 0 }}>
                  {(exp.bullets || []).filter(Boolean).map((b, i) => (
                    <li key={i} style={{ marginBottom: '2.5px' }}>{b}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      )}

      {vis('education') && (
        <section>
          <Head title="Education" />
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {data.education.map((edu) => (
              <div key={edu.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <div style={{ fontWeight: 700 }}>{edu.institution}</div>
                  <div style={{ fontStyle: 'italic' }}>{edu.degree}{edu.gpa ? ` — ${edu.gpa}` : ''}</div>
                  {edu.highlights && <div style={{ fontSize: '10px', color: '#52525b' }}>{edu.highlights}</div>}
                </div>
                <div style={{ textAlign: 'right', fontSize: '10px', color: '#3f3f46', whiteSpace: 'nowrap' }}>
                  <div>{formatRange(edu.startDate, edu.endDate)}</div>
                  <div>{edu.location}</div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {vis('skills') && (
        <section>
          <Head title="Core Competencies & Technical Proficiency" />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '3px' }}>
            {data.skills.map((s) => (
              <div key={s.id}>
                <strong style={{ color: '#09090b' }}>{s.category}: </strong>
                <span style={{ color: '#3f3f46' }}>{(s.items || []).join(' • ')}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {(vis('certifications') || vis('awards') || vis('languages')) && (
        <section>
          <Head title="Certifications, Awards & Languages" />
          <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
            {vis('certifications') && (
              <div>
                <strong>Certifications: </strong>
                {data.certifications.map((c) => `${c.name} (${c.issuer}, ${c.date})`).join('; ')}
              </div>
            )}
            {vis('awards') && (
              <div>
                <strong>Awards: </strong>
                {data.awards.map((a) => `${a.title} (${a.issuer}, ${a.date})`).join('; ')}
              </div>
            )}
            {vis('languages') && (
              <div>
                <strong>Languages: </strong>
                {data.languages.map((l) => `${l.name} — ${l.proficiency}`).join(' | ')}
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
};

/* ============================================================================
   4. ATS CLEAN PRO (100% Parser-Safe Linear Modern Sans)
   ============================================================================ */
export const AtsCleanProTemplate = ({ data, accent, fontFamily, density }) => {
  const p = data.personal || {};
  const contacts = getContactItems(p);
  const vis = (k) => isSectionVisible(data._hidden, k, data);
  const baseFont = fontFamily || "'Inter', 'Plus Jakarta Sans', sans-serif";

  const Heading = ({ title }) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
      <span style={{ width: '4px', height: '14px', borderRadius: '2px', background: accent, display: 'inline-block' }} />
      <h2 style={{ margin: 0, fontSize: '12px', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.09em', color: '#09090b' }}>
        {title}
      </h2>
      <div style={{ flex: 1, height: '1px', background: '#e4e4e7' }} />
    </div>
  );

  return (
    <div
      style={{
        fontFamily: baseFont,
        padding: `${density.padY} ${density.padX}`,
        color: '#18181b',
        fontSize: `${11.2 * density.scale}px`,
        lineHeight: 1.48,
        display: 'flex',
        flexDirection: 'column',
        gap: density.gap,
      }}
    >
      {/* Crisp Left-Accent Header */}
      <div style={{ borderLeft: `4px solid ${accent}`, paddingLeft: '16px' }}>
        <h1 style={{ fontSize: '27px', fontWeight: 800, margin: 0, letterSpacing: '-0.02em', color: '#09090b' }}>
          {p.fullName || 'Your Name'}
        </h1>
        {p.jobTitle && (
          <div style={{ fontSize: '13px', fontWeight: 600, color: accent, marginTop: '2px' }}>{p.jobTitle}</div>
        )}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px 14px', fontSize: '10.6px', color: '#52525b', marginTop: '7px' }}>
          {contacts.map((c) => (
            <span key={c.key} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              <c.Icon size={11} color={accent} />
              {c.label}
            </span>
          ))}
        </div>
      </div>

      {vis('summary') && (
        <section>
          <Heading title="Professional Summary" />
          <p style={{ margin: 0, color: '#3f3f46' }}>{data.summary}</p>
        </section>
      )}

      {vis('skills') && (
        <section>
          <Heading title="Core Skills" />
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            {data.skills.map((s) => (
              <div key={s.id} style={{ display: 'flex', gap: '8px', alignItems: 'baseline' }}>
                <strong style={{ minWidth: '145px', color: '#09090b', fontSize: '11px' }}>{s.category}:</strong>
                <span style={{ color: '#3f3f46' }}>{(s.items || []).join(' • ')}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {vis('experience') && (
        <section>
          <Heading title="Work Experience" />
          <div style={{ display: 'flex', flexDirection: 'column', gap: '11px' }}>
            {data.experience.map((exp) => (
              <div key={exp.id}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                  <div>
                    <strong style={{ fontSize: '12.5px', color: '#09090b' }}>{exp.role}</strong>
                    <span style={{ color: '#52525b' }}> · {exp.company}</span>
                  </div>
                  <span style={{ fontSize: '10.6px', fontWeight: 700, color: accent, background: hexToRgba(accent, 0.08), padding: '1px 8px', borderRadius: '999px' }}>
                    {formatRange(exp.startDate, exp.endDate, exp.current)}
                  </span>
                </div>
                {exp.location && <div style={{ fontSize: '10.4px', color: '#71717a', marginBottom: '3px' }}>{exp.location}</div>}
                <ul style={{ margin: '3px 0 0 16px', padding: 0, color: '#27272a' }}>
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
          <Heading title="Key Projects" />
          <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
            {data.projects.map((pr) => (
              <div key={pr.id}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <strong>{pr.name} {pr.tech && <span style={{ fontWeight: 500, color: '#71717a' }}>({pr.tech})</span>}</strong>
                  <span style={{ fontSize: '10.4px', color: accent }}>{pr.link || formatRange(pr.startDate, pr.endDate)}</span>
                </div>
                {pr.description && <p style={{ margin: '2px 0 0', color: '#3f3f46' }}>{pr.description}</p>}
              </div>
            ))}
          </div>
        </section>
      )}

      {vis('education') && (
        <section>
          <Heading title="Education" />
          {data.education.map((edu) => (
            <div key={edu.id} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '5px' }}>
              <div>
                <strong style={{ color: '#09090b' }}>{edu.degree}</strong>
                <div style={{ color: '#52525b' }}>{edu.institution}{edu.gpa ? ` · ${edu.gpa}` : ''}</div>
              </div>
              <div style={{ textAlign: 'right', fontSize: '10.6px', color: '#52525b' }}>
                <div>{formatRange(edu.startDate, edu.endDate)}</div>
                <div>{edu.location}</div>
              </div>
            </div>
          ))}
        </section>
      )}

      {(vis('certifications') || vis('languages')) && (
        <section>
          <Heading title="Certifications & Languages" />
          <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', fontSize: '10.8px' }}>
            {vis('certifications') &&
              data.certifications.map((c) => (
                <div key={c.id}><strong>{c.name}</strong> — {c.issuer} ({c.date})</div>
              ))}
            {vis('languages') && (
              <div style={{ color: '#52525b' }}>
                <strong style={{ color: '#09090b' }}>Languages: </strong>
                {data.languages.map((l) => `${l.name} (${l.proficiency})`).join(' · ')}
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
};
