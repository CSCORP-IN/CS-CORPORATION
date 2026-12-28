import React from 'react';
import { formatRange, isSectionVisible, getContactItems, hexToRgba } from './templateHelpers';

/* ============================================================================
   19. OXFORD ACADEMIC CV (Scholarly Research & Publications First)
   ============================================================================ */
export const OxfordAcademicTemplate = ({ data, accent, fontFamily, density }) => {
  const p = data.personal || {};
  const contacts = getContactItems(p);
  const vis = (k) => isSectionVisible(data._hidden, k, data);
  const baseFont = fontFamily || "'EB Garamond', 'Merriweather', Georgia, serif";

  const Head = ({ title }) => (
    <div style={{ fontSize: '13px', fontWeight: 700, color: accent, borderBottom: `1px solid ${hexToRgba(accent, 0.45)}`, paddingBottom: '2px', marginBottom: '7px', letterSpacing: '0.04em' }}>
      {title}
    </div>
  );

  return (
    <div style={{ fontFamily: baseFont, padding: `${density.padY} ${density.padX}`, color: '#111827', fontSize: `${12.2 * density.scale}px`, lineHeight: 1.44, display: 'flex', flexDirection: 'column', gap: '14px' }}>
      {/* Formal Academic Header */}
      <div style={{ borderBottom: `2px solid ${accent}`, paddingBottom: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <div>
          <div style={{ fontSize: '10px', letterSpacing: '0.2em', textTransform: 'uppercase', color: accent, fontFamily: "'Inter', sans-serif", fontWeight: 700 }}>
            Curriculum Vitae
          </div>
          <h1 style={{ fontSize: '28px', fontWeight: 700, margin: '2px 0 0', color: '#09090b' }}>{p.fullName || 'Your Name'}</h1>
          {p.jobTitle && <div style={{ fontSize: '13.5px', fontStyle: 'italic', color: '#3f3f46' }}>{p.jobTitle}</div>}
        </div>
        <div style={{ textAlign: 'right', fontSize: '11px', color: '#374151', lineHeight: 1.45 }}>
          {contacts.slice(0, 4).map((c) => <div key={c.key}>{c.label}</div>)}
        </div>
      </div>

      {vis('summary') && (
        <section>
          <Head title="Research & Professional Statement" />
          <p style={{ margin: 0 }}>{data.summary}</p>
        </section>
      )}

      {/* Education First for Academic CV */}
      {vis('education') && (
        <section>
          <Head title="Education" />
          <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
            {data.education.map((edu) => (
              <div key={edu.id} style={{ display: 'grid', gridTemplateColumns: '105px 1fr', gap: '12px' }}>
                <div style={{ fontWeight: 600, color: '#4b5563', fontSize: '11.4px' }}>{formatRange(edu.startDate, edu.endDate)}</div>
                <div>
                  <strong>{edu.degree}</strong>, {edu.institution}{edu.location ? ` (${edu.location})` : ''}
                  {edu.gpa && <div style={{ fontStyle: 'italic', fontSize: '11.4px' }}>Academic Standing: {edu.gpa}</div>}
                  {edu.highlights && <div style={{ fontSize: '11.2px', color: '#4b5563' }}>{edu.highlights}</div>}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {vis('experience') && (
        <section>
          <Head title="Appointments & Professional Experience" />
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {data.experience.map((exp) => (
              <div key={exp.id} style={{ display: 'grid', gridTemplateColumns: '105px 1fr', gap: '12px' }}>
                <div style={{ fontWeight: 600, color: '#4b5563', fontSize: '11.2px' }}>{formatRange(exp.startDate, exp.endDate, exp.current)}</div>
                <div>
                  <strong>{exp.role}</strong> — <span style={{ fontStyle: 'italic' }}>{exp.company}</span>
                  {exp.location && <span style={{ color: '#4b5563' }}>, {exp.location}</span>}
                  <ul style={{ margin: '2px 0 0 16px', padding: 0 }}>
                    {(exp.bullets || []).filter(Boolean).map((b, i) => (
                      <li key={i} style={{ marginBottom: '2px' }}>{b}</li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {vis('projects') && (
        <section>
          <Head title="Research Projects & Key Works" />
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {data.projects.map((pr) => (
              <div key={pr.id}>
                <strong>{pr.name}</strong>{pr.tech ? ` (${pr.tech})` : ''}. {pr.description} {pr.link && <span style={{ color: accent }}>[{pr.link}]</span>}
              </div>
            ))}
          </div>
        </section>
      )}

      {vis('custom') && (
        <section>
          <Head title={data.customSection.title || 'Publications & Conferences'} />
          {data.customSection.items.map((it) => (
            <div key={it.id} style={{ marginBottom: '4px' }}>
              <strong>{it.heading}</strong>{it.subheading ? `, ${it.subheading}` : ''}{it.date ? ` (${it.date})` : ''}. {it.description}
            </div>
          ))}
        </section>
      )}

      {(vis('awards') || vis('certifications') || vis('skills') || vis('languages')) && (
        <section>
          <Head title="Honors, Skills & Credentials" />
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '11.6px' }}>
            {vis('awards') && (
              <div><strong>Honors & Grants: </strong>{data.awards.map((a) => `${a.title} (${a.issuer}, ${a.date})`).join('; ')}</div>
            )}
            {vis('certifications') && (
              <div><strong>Certifications: </strong>{data.certifications.map((c) => `${c.name} — ${c.issuer} (${c.date})`).join('; ')}</div>
            )}
            {vis('skills') && (
              <div><strong>Technical Methods: </strong>{data.skills.map((s) => `${s.category}: ${(s.items || []).join(', ')}`).join(' | ')}</div>
            )}
            {vis('languages') && (
              <div><strong>Languages: </strong>{data.languages.map((l) => `${l.name} (${l.proficiency})`).join(', ')}</div>
            )}
          </div>
        </section>
      )}
    </div>
  );
};

/* ============================================================================
   20. FRESHER CAMPUS PRO (Education & Projects Spotlight for Graduates)
   ============================================================================ */
export const FresherCampusProTemplate = ({ data, accent, fontFamily, density }) => {
  const p = data.personal || {};
  const contacts = getContactItems(p);
  const vis = (k) => isSectionVisible(data._hidden, k, data);
  const baseFont = fontFamily || "'Plus Jakarta Sans', 'Inter', sans-serif";

  const Head = ({ title }) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
      <span style={{ fontSize: '11.2px', fontWeight: 800, letterSpacing: '0.12em', textTransform: 'uppercase', color: accent }}>
        {title}
      </span>
      <div style={{ flex: 1, height: '1.5px', background: hexToRgba(accent, 0.2) }} />
    </div>
  );

  return (
    <div style={{ fontFamily: baseFont, color: '#09090b', fontSize: `${10.9 * density.scale}px`, lineHeight: 1.48 }}>
      {/* Vibrant Clean Top Band */}
      <div style={{ background: hexToRgba(accent, 0.08), borderBottom: `3px solid ${accent}`, padding: '24px 38px 18px' }}>
        <h1 style={{ fontSize: '28px', fontWeight: 900, margin: 0, letterSpacing: '-0.03em' }}>{p.fullName || 'Your Name'}</h1>
        {p.jobTitle && <div style={{ fontSize: '13px', fontWeight: 700, color: accent, marginTop: '2px' }}>{p.jobTitle}</div>}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 16px', marginTop: '10px', fontSize: '10.3px', color: '#3f3f46' }}>
          {contacts.map((c) => (
            <span key={c.key} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              <c.Icon size={11} color={accent} />
              {c.label}
            </span>
          ))}
        </div>
      </div>

      <div style={{ padding: `22px ${density.padX} ${density.padY}`, display: 'flex', flexDirection: 'column', gap: '15px' }}>
        {vis('summary') && (
          <section>
            <Head title="Career Objective" />
            <p style={{ margin: 0, color: '#3f3f46' }}>{data.summary}</p>
          </section>
        )}

        {/* Education First for Freshers */}
        {vis('education') && (
          <section>
            <Head title="Education" />
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {data.education.map((edu) => (
                <div key={edu.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', padding: '8px 12px', background: '#fafafc', borderRadius: '8px', border: '1px solid #ececef' }}>
                  <div>
                    <strong style={{ fontSize: '11.8px' }}>{edu.degree}</strong>
                    <div style={{ color: '#52525b', fontSize: '10.5px' }}>{edu.institution}{edu.location ? ` · ${edu.location}` : ''}</div>
                    {edu.highlights && <div style={{ fontSize: '10px', color: '#71717a', marginTop: '2px' }}>{edu.highlights}</div>}
                  </div>
                  <div style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                    {edu.gpa && (
                      <div style={{ fontSize: '10.4px', fontWeight: 800, color: accent }}>{edu.gpa}</div>
                    )}
                    <div style={{ fontSize: '9.8px', color: '#71717a' }}>{formatRange(edu.startDate, edu.endDate)}</div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Projects Spotlight */}
        {vis('projects') && (
          <section>
            <Head title="Academic & Technical Projects" />
            <div style={{ display: 'flex', flexDirection: 'column', gap: '9px' }}>
              {data.projects.map((pr) => (
                <div key={pr.id}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                    <div>
                      <strong style={{ fontSize: '11.8px' }}>{pr.name}</strong>
                      {pr.tech && (
                        <span style={{ marginLeft: '8px', fontSize: '9.6px', fontWeight: 700, padding: '1px 7px', borderRadius: '999px', background: hexToRgba(accent, 0.1), color: accent }}>
                          {pr.tech}
                        </span>
                      )}
                    </div>
                    <span style={{ fontSize: '9.8px', color: '#71717a' }}>{pr.link || formatRange(pr.startDate, pr.endDate)}</span>
                  </div>
                  {pr.description && <p style={{ margin: '3px 0 0', color: '#3f3f46', fontSize: '10.5px' }}>{pr.description}</p>}
                </div>
              ))}
            </div>
          </section>
        )}

        {vis('skills') && (
          <section>
            <Head title="Technical Skills" />
            <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
              {data.skills.map((s) => (
                <div key={s.id}>
                  <strong style={{ color: '#09090b' }}>{s.category}: </strong>
                  <span style={{ color: '#3f3f46' }}>{(s.items || []).join(', ')}</span>
                </div>
              ))}
            </div>
          </section>
        )}

        {vis('experience') && (
          <section>
            <Head title="Internships & Experience" />
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {data.experience.map((exp) => (
                <div key={exp.id}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <strong>{exp.role} · <span style={{ color: accent }}>{exp.company}</span></strong>
                    <span style={{ fontSize: '10px', color: '#71717a' }}>{formatRange(exp.startDate, exp.endDate, exp.current)}</span>
                  </div>
                  <ul style={{ margin: '3px 0 0 16px', padding: 0, color: '#27272a' }}>
                    {(exp.bullets || []).filter(Boolean).map((b, i) => (
                      <li key={i} style={{ marginBottom: '2px' }}>{b}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        )}

        {(vis('awards') || vis('certifications') || vis('custom')) && (
          <section>
            <Head title="Achievements, Certifications & Leadership" />
            <ul style={{ margin: '2px 0 0 16px', padding: 0, fontSize: '10.4px', color: '#27272a' }}>
              {vis('awards') && data.awards.map((a) => <li key={a.id}><strong>{a.title}</strong> — {a.issuer} ({a.date}){a.description ? `: ${a.description}` : ''}</li>)}
              {vis('certifications') && data.certifications.map((c) => <li key={c.id}><strong>{c.name}</strong> — {c.issuer} ({c.date})</li>)}
              {vis('custom') && data.customSection.items.map((it) => <li key={it.id}><strong>{it.heading}</strong> ({it.subheading}, {it.date}) — {it.description}</li>)}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
};
