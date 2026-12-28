import React from 'react';
import { formatRange, isSectionVisible, getContactItems, hexToRgba, flattenSkills } from './templateHelpers';

/* ============================================================================
   5. STOCKHOLM MINIMAL (Scandinavian Airy Grid)
   ============================================================================ */
export const StockholmMinimalTemplate = ({ data, accent, fontFamily, density }) => {
  const p = data.personal || {};
  const contacts = getContactItems(p);
  const vis = (k) => isSectionVisible(data._hidden, k, data);
  const baseFont = fontFamily || "'DM Sans', 'Plus Jakarta Sans', sans-serif";

  const Label = ({ text }) => (
    <div style={{ fontSize: '9.5px', fontWeight: 800, letterSpacing: '0.2em', textTransform: 'uppercase', color: accent, marginBottom: '8px' }}>
      {text}
    </div>
  );

  return (
    <div
      style={{
        fontFamily: baseFont,
        padding: `${density.padY} ${density.padX}`,
        color: '#18181b',
        fontSize: `${11 * density.scale}px`,
        lineHeight: 1.54,
        display: 'flex',
        flexDirection: 'column',
        gap: '18px',
      }}
    >
      {/* Airy Scandinavian Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', borderBottom: '1px solid #e4e4e7', paddingBottom: '16px' }}>
        <div>
          <h1 style={{ fontSize: '30px', fontWeight: 700, margin: 0, letterSpacing: '-0.03em', color: '#09090b' }}>
            {p.fullName || 'Your Name'}
          </h1>
          {p.jobTitle && (
            <div style={{ fontSize: '13px', fontWeight: 500, color: accent, marginTop: '3px' }}>{p.jobTitle}</div>
          )}
        </div>
        <div style={{ textAlign: 'right', fontSize: '10.2px', color: '#52525b', lineHeight: 1.65 }}>
          {contacts.slice(0, 4).map((c) => (
            <div key={c.key}>{c.label}</div>
          ))}
        </div>
      </div>

      {vis('summary') && (
        <section>
          <Label text="Profile" />
          <p style={{ margin: 0, color: '#3f3f46', fontSize: '11.4px' }}>{data.summary}</p>
        </section>
      )}

      {vis('experience') && (
        <section>
          <Label text="Experience" />
          <div style={{ display: 'flex', flexDirection: 'column', gap: '13px' }}>
            {data.experience.map((exp) => (
              <div key={exp.id} style={{ display: 'grid', gridTemplateColumns: '130px 1fr', gap: '16px' }}>
                <div style={{ fontSize: '10.3px', color: '#71717a', paddingTop: '2px' }}>
                  <div style={{ fontWeight: 600, color: '#3f3f46' }}>{formatRange(exp.startDate, exp.endDate, exp.current)}</div>
                  <div>{exp.location}</div>
                </div>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '12.2px', color: '#09090b' }}>{exp.role}</div>
                  <div style={{ color: accent, fontWeight: 600, fontSize: '11px', marginBottom: '4px' }}>{exp.company}</div>
                  <ul style={{ margin: '0 0 0 14px', padding: 0, color: '#3f3f46' }}>
                    {(exp.bullets || []).filter(Boolean).map((b, i) => (
                      <li key={i} style={{ marginBottom: '2.5px' }}>{b}</li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {vis('education') && (
        <section>
          <Label text="Education" />
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {data.education.map((edu) => (
              <div key={edu.id} style={{ display: 'grid', gridTemplateColumns: '130px 1fr', gap: '16px' }}>
                <div style={{ fontSize: '10.3px', color: '#71717a' }}>{formatRange(edu.startDate, edu.endDate)}</div>
                <div>
                  <div style={{ fontWeight: 700, color: '#09090b' }}>{edu.degree}</div>
                  <div style={{ color: '#52525b' }}>{edu.institution}{edu.gpa ? ` · ${edu.gpa}` : ''}</div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', borderTop: '1px solid #f4f4f5', paddingTop: '14px' }}>
        {vis('skills') && (
          <section>
            <Label text="Capabilities" />
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
              {flattenSkills(data.skills).map((sk, idx) => (
                <span
                  key={idx}
                  style={{
                    fontSize: '10px',
                    padding: '3px 9px',
                    borderRadius: '4px',
                    background: '#f4f4f5',
                    color: '#27272a',
                    fontWeight: 600,
                  }}
                >
                  {sk}
                </span>
              ))}
            </div>
          </section>
        )}

        {(vis('projects') || vis('certifications')) && (
          <section>
            <Label text={vis('projects') ? 'Selected Work' : 'Credentials'} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
              {vis('projects') &&
                data.projects.map((pr) => (
                  <div key={pr.id}>
                    <div style={{ fontWeight: 700, fontSize: '11px' }}>{pr.name}</div>
                    <div style={{ fontSize: '10.2px', color: '#52525b' }}>{pr.description}</div>
                  </div>
                ))}
              {vis('certifications') &&
                data.certifications.map((c) => (
                  <div key={c.id} style={{ fontSize: '10.4px' }}>
                    <strong>{c.name}</strong> · <span style={{ color: '#71717a' }}>{c.issuer}</span>
                  </div>
                ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};

/* ============================================================================
   6. CSCORP SIGNATURE (Flagship Branded Corporate Banded Template)
   ============================================================================ */
export const CSCorpSignatureTemplate = ({ data, accent, fontFamily, density }) => {
  const p = data.personal || {};
  const contacts = getContactItems(p);
  const vis = (k) => isSectionVisible(data._hidden, k, data);
  const baseFont = fontFamily || "'Plus Jakarta Sans', 'Inter', sans-serif";

  const SecHead = ({ title }) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '9px' }}>
      <span
        style={{
          fontSize: '11px',
          fontWeight: 800,
          letterSpacing: '0.13em',
          textTransform: 'uppercase',
          color: accent,
        }}
      >
        {title}
      </span>
      <div style={{ flex: 1, height: '1.5px', background: `linear-gradient(90deg, ${hexToRgba(accent, 0.4)}, #e4e4e7)` }} />
    </div>
  );

  return (
    <div style={{ fontFamily: baseFont, color: '#09090b', fontSize: `${11 * density.scale}px`, lineHeight: 1.5 }}>
      {/* Top Signature Gradient Bar */}
      <div style={{ height: '7px', background: `linear-gradient(90deg, ${accent}, #09090b)` }} />

      <div style={{ padding: `28px ${density.padX} ${density.padY}`, display: 'flex', flexDirection: 'column', gap: density.gap }}>
        {/* Branded Corporate Header */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '16px',
            padding: '16px 20px',
            background: '#fafafc',
            border: '1px solid #e4e4e7',
            borderRadius: '14px',
          }}
        >
          <div>
            <h1 style={{ fontSize: '26px', fontWeight: 800, margin: 0, letterSpacing: '-0.03em', color: '#09090b' }}>
              {p.fullName || 'Your Name'}
            </h1>
            {p.jobTitle && (
              <div style={{ fontSize: '13px', fontWeight: 700, color: accent, marginTop: '3px' }}>
                {p.jobTitle}
              </div>
            )}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '3px', fontSize: '10.2px', color: '#52525b' }}>
            {contacts.map((c) => (
              <div key={c.key} style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                <span>{c.label}</span>
                <c.Icon size={11} color={accent} />
              </div>
            ))}
          </div>
        </div>

        {vis('summary') && (
          <section>
            <SecHead title="Executive Summary" />
            <p style={{ margin: 0, color: '#3f3f46' }}>{data.summary}</p>
          </section>
        )}

        {vis('experience') && (
          <section>
            <SecHead title="Professional Experience" />
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {data.experience.map((exp) => (
                <div key={exp.id} style={{ paddingLeft: '12px', borderLeft: `2px solid ${hexToRgba(accent, 0.35)}` }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                    <div>
                      <strong style={{ fontSize: '12.5px', color: '#09090b' }}>{exp.role}</strong>
                      <span style={{ color: accent, fontWeight: 700 }}> · {exp.company}</span>
                    </div>
                    <span style={{ fontSize: '10.2px', fontWeight: 700, color: '#52525b' }}>
                      {formatRange(exp.startDate, exp.endDate, exp.current)}
                    </span>
                  </div>
                  {exp.location && <div style={{ fontSize: '10px', color: '#71717a', marginBottom: '4px' }}>{exp.location}</div>}
                  <ul style={{ margin: '2px 0 0 15px', padding: 0, color: '#27272a' }}>
                    {(exp.bullets || []).filter(Boolean).map((b, i) => (
                      <li key={i} style={{ marginBottom: '2.5px' }}>{b}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        )}

        {vis('skills') && (
          <section>
            <SecHead title="Core Expertise & Stack" />
            <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
              {data.skills.map((s) => (
                <div key={s.id} style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                  <span style={{ minWidth: '130px', fontWeight: 700, fontSize: '10.5px', color: '#09090b', paddingTop: '2px' }}>
                    {s.category}
                  </span>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
                    {(s.items || []).map((item, idx) => (
                      <span
                        key={idx}
                        style={{
                          fontSize: '10px',
                          fontWeight: 600,
                          padding: '2px 9px',
                          borderRadius: '999px',
                          background: hexToRgba(accent, 0.09),
                          color: accent,
                          border: `1px solid ${hexToRgba(accent, 0.2)}`,
                        }}
                      >
                        {item}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: vis('projects') && vis('education') ? '1.15fr 0.85fr' : '1fr', gap: '18px' }}>
          {vis('projects') && (
            <section>
              <SecHead title="Featured Projects" />
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {data.projects.map((pr) => (
                  <div key={pr.id} style={{ padding: '8px 10px', background: '#fafafc', border: '1px solid #ececef', borderRadius: '8px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                      <strong style={{ fontSize: '11.4px' }}>{pr.name}</strong>
                      <span style={{ fontSize: '9.8px', color: accent, fontWeight: 600 }}>{pr.link || formatRange(pr.startDate, pr.endDate)}</span>
                    </div>
                    {pr.tech && <div style={{ fontSize: '9.8px', color: '#71717a', marginTop: '1px' }}>{pr.tech}</div>}
                    {pr.description && <p style={{ margin: '3px 0 0', fontSize: '10.4px', color: '#3f3f46' }}>{pr.description}</p>}
                  </div>
                ))}
              </div>
            </section>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {vis('education') && (
              <section>
                <SecHead title="Education" />
                {data.education.map((edu) => (
                  <div key={edu.id} style={{ marginBottom: '6px' }}>
                    <div style={{ fontWeight: 700, fontSize: '11.2px' }}>{edu.degree}</div>
                    <div style={{ color: '#52525b', fontSize: '10.5px' }}>{edu.institution}</div>
                    <div style={{ fontSize: '10px', color: '#71717a' }}>
                      {formatRange(edu.startDate, edu.endDate)}{edu.gpa ? ` · ${edu.gpa}` : ''}
                    </div>
                  </div>
                ))}
              </section>
            )}

            {vis('certifications') && (
              <section>
                <SecHead title="Certifications" />
                {data.certifications.map((c) => (
                  <div key={c.id} style={{ marginBottom: '4px', fontSize: '10.4px' }}>
                    <strong>{c.name}</strong>
                    <div style={{ color: '#71717a', fontSize: '9.8px' }}>{c.issuer} · {c.date}</div>
                  </div>
                ))}
              </section>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   7. DUBLIN SPLIT (Right Tinted Sidebar 66/34 Corporate Layout)
   ============================================================================ */
export const DublinSplitTemplate = ({ data, accent, fontFamily, density }) => {
  const p = data.personal || {};
  const contacts = getContactItems(p);
  const vis = (k) => isSectionVisible(data._hidden, k, data);
  const baseFont = fontFamily || "'Plus Jakarta Sans', 'Inter', sans-serif";

  const SideHead = ({ title }) => (
    <div style={{ fontSize: '10.5px', fontWeight: 800, letterSpacing: '0.14em', textTransform: 'uppercase', color: accent, marginBottom: '8px', borderBottom: `1.5px solid ${hexToRgba(accent, 0.25)}`, paddingBottom: '4px' }}>
      {title}
    </div>
  );

  const MainHead = ({ title }) => (
    <div style={{ fontSize: '12px', fontWeight: 800, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#09090b', marginBottom: '9px', borderBottom: `2px solid ${accent}`, paddingBottom: '4px', display: 'inline-block' }}>
      {title}
    </div>
  );

  return (
    <div style={{ fontFamily: baseFont, display: 'grid', gridTemplateColumns: '65% 35%', minHeight: '1123px', fontSize: `${10.9 * density.scale}px`, lineHeight: 1.48, color: '#18181b' }}>
      {/* Main Left Column */}
      <div style={{ padding: '36px 30px', display: 'flex', flexDirection: 'column', gap: '17px' }}>
        <div>
          <h1 style={{ fontSize: '28px', fontWeight: 800, margin: 0, letterSpacing: '-0.025em', color: '#09090b' }}>
            {p.fullName || 'Your Name'}
          </h1>
          {p.jobTitle && (
            <div style={{ fontSize: '13px', fontWeight: 700, color: accent, marginTop: '3px' }}>{p.jobTitle}</div>
          )}
        </div>

        {vis('summary') && (
          <section>
            <MainHead title="About Me" />
            <p style={{ margin: 0, color: '#3f3f46' }}>{data.summary}</p>
          </section>
        )}

        {vis('experience') && (
          <section>
            <MainHead title="Work Experience" />
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {data.experience.map((exp) => (
                <div key={exp.id}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                    <strong style={{ fontSize: '12.2px', color: '#09090b' }}>{exp.role}</strong>
                    <span style={{ fontSize: '10px', fontWeight: 700, color: accent }}>{formatRange(exp.startDate, exp.endDate, exp.current)}</span>
                  </div>
                  <div style={{ fontSize: '10.8px', fontWeight: 600, color: '#52525b', marginBottom: '4px' }}>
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
            <MainHead title="Projects" />
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {data.projects.map((pr) => (
                <div key={pr.id}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <strong>{pr.name}</strong>
                    <span style={{ fontSize: '10px', color: accent }}>{pr.tech}</span>
                  </div>
                  <p style={{ margin: '2px 0 0', color: '#3f3f46', fontSize: '10.4px' }}>{pr.description}</p>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Tinted Right Sidebar */}
      <div style={{ background: hexToRgba(accent, 0.06), borderLeft: `1px solid ${hexToRgba(accent, 0.15)}`, padding: '36px 22px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
        <section>
          <SideHead title="Contact" />
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '10.2px', color: '#27272a' }}>
            {contacts.map((c) => (
              <div key={c.key} style={{ display: 'flex', alignItems: 'center', gap: '7px', wordBreak: 'break-word' }}>
                <c.Icon size={12} color={accent} style={{ flexShrink: 0 }} />
                <span>{c.label}</span>
              </div>
            ))}
          </div>
        </section>

        {vis('skills') && (
          <section>
            <SideHead title="Skills" />
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {data.skills.map((s) => (
                <div key={s.id}>
                  <div style={{ fontWeight: 700, fontSize: '10.5px', color: '#09090b', marginBottom: '4px' }}>{s.category}</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                    {(s.items || []).map((item, i) => (
                      <span key={i} style={{ fontSize: '9.8px', padding: '2px 7px', borderRadius: '4px', background: '#ffffff', border: '1px solid #e4e4e7', fontWeight: 600 }}>
                        {item}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {vis('education') && (
          <section>
            <SideHead title="Education" />
            <div style={{ display: 'flex', flexDirection: 'column', gap: '9px' }}>
              {data.education.map((edu) => (
                <div key={edu.id}>
                  <div style={{ fontWeight: 700, fontSize: '10.8px', color: '#09090b' }}>{edu.degree}</div>
                  <div style={{ fontSize: '10.2px', color: '#52525b' }}>{edu.institution}</div>
                  <div style={{ fontSize: '9.8px', color: accent, fontWeight: 600 }}>
                    {formatRange(edu.startDate, edu.endDate)}{edu.gpa ? ` · ${edu.gpa}` : ''}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {vis('certifications') && (
          <section>
            <SideHead title="Certifications" />
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {data.certifications.map((c) => (
                <div key={c.id} style={{ fontSize: '10.2px' }}>
                  <div style={{ fontWeight: 700 }}>{c.name}</div>
                  <div style={{ color: '#52525b', fontSize: '9.8px' }}>{c.issuer} ({c.date})</div>
                </div>
              ))}
            </div>
          </section>
        )}

        {vis('languages') && (
          <section>
            <SideHead title="Languages" />
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '10.3px' }}>
              {data.languages.map((l) => (
                <div key={l.id} style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <strong>{l.name}</strong>
                  <span style={{ color: '#52525b' }}>{l.proficiency}</span>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};

/* ============================================================================
   8. GENEVA SWISS GRID (International Typographic 26/74 Asymmetric Rail)
   ============================================================================ */
export const GenevaSwissTemplate = ({ data, accent, fontFamily, density }) => {
  const p = data.personal || {};
  const contacts = getContactItems(p);
  const vis = (k) => isSectionVisible(data._hidden, k, data);
  const baseFont = fontFamily || "'Inter', 'Helvetica Neue', Arial, sans-serif";

  const Row = ({ label, children }) => (
    <div style={{ display: 'grid', gridTemplateColumns: '175px 1fr', gap: '20px', borderTop: '1px solid #e4e4e7', paddingTop: '13px' }}>
      <div style={{ fontSize: '10px', fontWeight: 800, letterSpacing: '0.14em', textTransform: 'uppercase', color: accent }}>
        {label}
      </div>
      <div>{children}</div>
    </div>
  );

  return (
    <div
      style={{
        fontFamily: baseFont,
        padding: `${density.padY} ${density.padX}`,
        color: '#09090b',
        fontSize: `${10.9 * density.scale}px`,
        lineHeight: 1.48,
        display: 'flex',
        flexDirection: 'column',
        gap: '14px',
      }}
    >
      {/* Swiss Bold Grid Header */}
      <div style={{ display: 'grid', gridTemplateColumns: '175px 1fr', gap: '20px', alignItems: 'end', paddingBottom: '6px' }}>
        <div>
          <div style={{ width: '36px', height: '5px', background: accent, marginBottom: '10px' }} />
          <div style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.12em', color: '#71717a' }}>
            Curriculum Vitae
          </div>
        </div>
        <div>
          <h1 style={{ fontSize: '31px', fontWeight: 800, margin: 0, letterSpacing: '-0.04em', lineHeight: 1.05 }}>
            {p.fullName || 'Your Name'}
          </h1>
          {p.jobTitle && <div style={{ fontSize: '13.5px', fontWeight: 600, color: '#52525b', marginTop: '4px' }}>{p.jobTitle}</div>}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 14px', fontSize: '10.2px', color: '#52525b', marginTop: '8px' }}>
            {contacts.map((c) => <span key={c.key}>{c.label}</span>)}
          </div>
        </div>
      </div>

      {vis('summary') && (
        <Row label="Profile">
          <p style={{ margin: 0, color: '#27272a' }}>{data.summary}</p>
        </Row>
      )}

      {vis('experience') && (
        <Row label="Experience">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {data.experience.map((exp) => (
              <div key={exp.id}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                  <strong style={{ fontSize: '12px' }}>{exp.role}</strong>
                  <span style={{ fontSize: '10px', fontFamily: "'JetBrains Mono', monospace", color: '#71717a' }}>
                    {formatRange(exp.startDate, exp.endDate, exp.current)}
                  </span>
                </div>
                <div style={{ color: accent, fontWeight: 600, fontSize: '10.6px', marginBottom: '3px' }}>
                  {exp.company}{exp.location ? ` — ${exp.location}` : ''}
                </div>
                <ul style={{ margin: '2px 0 0 15px', padding: 0, color: '#3f3f46' }}>
                  {(exp.bullets || []).filter(Boolean).map((b, i) => (
                    <li key={i} style={{ marginBottom: '2px' }}>{b}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </Row>
      )}

      {vis('education') && (
        <Row label="Education">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
            {data.education.map((edu) => (
              <div key={edu.id} style={{ display: 'flex', justifyContent: 'space-between' }}>
                <div>
                  <strong>{edu.degree}</strong>
                  <div style={{ color: '#52525b' }}>{edu.institution}{edu.gpa ? ` · ${edu.gpa}` : ''}</div>
                </div>
                <span style={{ fontSize: '10px', fontFamily: "'JetBrains Mono', monospace", color: '#71717a' }}>
                  {formatRange(edu.startDate, edu.endDate)}
                </span>
              </div>
            ))}
          </div>
        </Row>
      )}

      {vis('skills') && (
        <Row label="Competencies">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
            {data.skills.map((s) => (
              <div key={s.id}>
                <strong>{s.category}: </strong>
                <span style={{ color: '#3f3f46' }}>{(s.items || []).join(', ')}</span>
              </div>
            ))}
          </div>
        </Row>
      )}

      {vis('projects') && (
        <Row label="Projects">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
            {data.projects.map((pr) => (
              <div key={pr.id}>
                <strong>{pr.name}</strong> {pr.tech && <span style={{ color: '#71717a', fontSize: '10px' }}>[{pr.tech}]</span>}
                <div style={{ color: '#3f3f46', fontSize: '10.4px' }}>{pr.description}</div>
              </div>
            ))}
          </div>
        </Row>
      )}

      {(vis('certifications') || vis('awards')) && (
        <Row label="Credentials">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', fontSize: '10.4px' }}>
            {vis('certifications') && data.certifications.map((c) => <div key={c.id}><strong>{c.name}</strong> · {c.issuer} ({c.date})</div>)}
            {vis('awards') && data.awards.map((a) => <div key={a.id}><strong>{a.title}</strong> · {a.issuer} ({a.date})</div>)}
          </div>
        </Row>
      )}
    </div>
  );
};
