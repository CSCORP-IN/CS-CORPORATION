import React from 'react';
import { formatRange, isSectionVisible, getContactItems, hexToRgba } from './templateHelpers';

/* ============================================================================
   12. SILICON VALLEY DEV (Monospace Metadata + Code-Pill Stack)
   ============================================================================ */
export const SiliconValleyDevTemplate = ({ data, accent, fontFamily, density }) => {
  const p = data.personal || {};
  const contacts = getContactItems(p);
  const vis = (k) => isSectionVisible(data._hidden, k, data);
  const baseFont = fontFamily || "'Inter', 'Plus Jakarta Sans', sans-serif";
  const monoFont = "'JetBrains Mono', monospace";

  const Head = ({ code, title }) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px', borderBottom: '1px solid #e4e4e7', paddingBottom: '4px' }}>
      <span style={{ fontFamily: monoFont, fontSize: '10px', fontWeight: 700, color: accent }}>{code}</span>
      <span style={{ fontSize: '12px', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#09090b' }}>
        {title}
      </span>
    </div>
  );

  return (
    <div style={{ fontFamily: baseFont, padding: `${density.padY} ${density.padX}`, color: '#18181b', fontSize: `${10.9 * density.scale}px`, lineHeight: 1.46, display: 'flex', flexDirection: 'column', gap: '15px' }}>
      {/* Developer Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '16px' }}>
        <div>
          <h1 style={{ fontSize: '28px', fontWeight: 800, margin: 0, letterSpacing: '-0.03em', color: '#09090b' }}>
            {p.fullName || 'Your Name'}
          </h1>
          {p.jobTitle && (
            <div style={{ fontFamily: monoFont, fontSize: '11.5px', fontWeight: 600, color: accent, marginTop: '3px' }}>
              &gt; {p.jobTitle}
            </div>
          )}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '2px', fontFamily: monoFont, fontSize: '9.4px', color: '#52525b' }}>
          {contacts.map((c) => (
            <div key={c.key}>{c.label}</div>
          ))}
        </div>
      </div>

      {vis('summary') && (
        <section>
          <Head code="01 //" title="Overview" />
          <p style={{ margin: 0, color: '#3f3f46' }}>{data.summary}</p>
        </section>
      )}

      {vis('skills') && (
        <section>
          <Head code="02 //" title="Technical Stack" />
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {data.skills.map((s) => (
              <div key={s.id} style={{ display: 'flex', alignItems: 'baseline', gap: '10px' }}>
                <span style={{ fontFamily: monoFont, fontSize: '9.8px', fontWeight: 700, minWidth: '140px', color: '#09090b' }}>
                  {s.category}:
                </span>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                  {(s.items || []).map((item, idx) => (
                    <span
                      key={idx}
                      style={{
                        fontFamily: monoFont,
                        fontSize: '9.4px',
                        padding: '1.5px 7px',
                        borderRadius: '4px',
                        background: '#f4f4f8',
                        border: '1px solid #e4e4e7',
                        color: '#18181b',
                        fontWeight: 500,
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

      {vis('experience') && (
        <section>
          <Head code="03 //" title="Engineering Experience" />
          <div style={{ display: 'flex', flexDirection: 'column', gap: '11px' }}>
            {data.experience.map((exp) => (
              <div key={exp.id}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                  <div>
                    <strong style={{ fontSize: '12.2px', color: '#09090b' }}>{exp.role}</strong>
                    <span style={{ color: accent, fontWeight: 700 }}> @ {exp.company}</span>
                  </div>
                  <span style={{ fontFamily: monoFont, fontSize: '9.6px', color: '#71717a' }}>
                    {formatRange(exp.startDate, exp.endDate, exp.current)}
                  </span>
                </div>
                {exp.location && <div style={{ fontSize: '10px', color: '#71717a', marginBottom: '3px' }}>{exp.location}</div>}
                <ul style={{ margin: '2px 0 0 16px', padding: 0, color: '#27272a' }}>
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
          <Head code="04 //" title="Systems & Open Source Projects" />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            {data.projects.map((pr) => (
              <div key={pr.id} style={{ padding: '9px 11px', border: '1px solid #e4e4e7', borderRadius: '8px', background: '#fafafc' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '6px' }}>
                  <strong style={{ fontSize: '11.2px', color: '#09090b' }}>{pr.name}</strong>
                  {pr.link && <span style={{ fontFamily: monoFont, fontSize: '8.8px', color: accent }}>{pr.link}</span>}
                </div>
                {pr.tech && <div style={{ fontFamily: monoFont, fontSize: '9px', color: '#71717a', marginTop: '2px' }}>{pr.tech}</div>}
                {pr.description && <p style={{ margin: '4px 0 0', fontSize: '10.1px', color: '#3f3f46' }}>{pr.description}</p>}
              </div>
            ))}
          </div>
        </section>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
        {vis('education') && (
          <section>
            <Head code="05 //" title="Education" />
            {data.education.map((edu) => (
              <div key={edu.id} style={{ marginBottom: '5px' }}>
                <strong style={{ fontSize: '11px' }}>{edu.degree}</strong>
                <div style={{ fontSize: '10.2px', color: '#52525b' }}>{edu.institution}</div>
                <div style={{ fontFamily: monoFont, fontSize: '9.4px', color: '#71717a' }}>
                  {formatRange(edu.startDate, edu.endDate)}{edu.gpa ? ` • ${edu.gpa}` : ''}
                </div>
              </div>
            ))}
          </section>
        )}

        {vis('certifications') && (
          <section>
            <Head code="06 //" title="Certifications" />
            {data.certifications.map((c) => (
              <div key={c.id} style={{ marginBottom: '4px', fontSize: '10.2px' }}>
                <strong>{c.name}</strong>
                <div style={{ fontFamily: monoFont, fontSize: '9.2px', color: '#71717a' }}>{c.issuer} · {c.date}</div>
              </div>
            ))}
          </section>
        )}
      </div>
    </div>
  );
};

/* ============================================================================
   13. TERMINAL CARBON (Dark Carbon Top Hero + High-Contrast Split Body)
   ============================================================================ */
export const TerminalCarbonTemplate = ({ data, accent, fontFamily, density }) => {
  const p = data.personal || {};
  const contacts = getContactItems(p);
  const vis = (k) => isSectionVisible(data._hidden, k, data);
  const baseFont = fontFamily || "'Space Grotesk', 'Plus Jakarta Sans', sans-serif";
  const monoFont = "'JetBrains Mono', monospace";

  const SecHead = ({ label }) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '8px' }}>
      <span style={{ fontFamily: monoFont, color: accent, fontWeight: 700, fontSize: '11px' }}>$</span>
      <span style={{ fontSize: '11.5px', fontWeight: 800, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#09090b' }}>
        {label}
      </span>
    </div>
  );

  return (
    <div style={{ fontFamily: baseFont, color: '#18181b', fontSize: `${10.8 * density.scale}px`, lineHeight: 1.48 }}>
      {/* Carbon Terminal Hero */}
      <div style={{ background: '#09090b', color: '#fafafa', padding: '28px 36px 24px', position: 'relative' }}>
        <div style={{ display: 'flex', gap: '6px', marginBottom: '12px' }}>
          <span style={{ width: '9px', height: '9px', borderRadius: '50%', background: '#ef4444' }} />
          <span style={{ width: '9px', height: '9px', borderRadius: '50%', background: '#f59e0b' }} />
          <span style={{ width: '9px', height: '9px', borderRadius: '50%', background: '#10b981' }} />
          <span style={{ fontFamily: monoFont, fontSize: '9.5px', color: '#71717a', marginLeft: '6px' }}>
            ~/profile/{(p.fullName || 'resume').toLowerCase().replace(/\s+/g, '-')}.cv
          </span>
        </div>
        <h1 style={{ fontSize: '29px', fontWeight: 800, margin: 0, letterSpacing: '-0.03em', color: '#ffffff' }}>
          {p.fullName || 'Your Name'}
        </h1>
        {p.jobTitle && (
          <div style={{ fontFamily: monoFont, fontSize: '12px', color: accent, marginTop: '4px', fontWeight: 600 }}>
            {p.jobTitle}
          </div>
        )}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 16px', marginTop: '12px', fontFamily: monoFont, fontSize: '9.5px', color: '#a1a1aa' }}>
          {contacts.map((c) => (
            <span key={c.key} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              <c.Icon size={11} color={accent} />
              {c.label}
            </span>
          ))}
        </div>
      </div>

      {/* Crisp Split White Body */}
      <div style={{ display: 'grid', gridTemplateColumns: '64% 36%', gap: '24px', padding: '26px 34px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {vis('summary') && (
            <section>
              <SecHead label="whoami" />
              <p style={{ margin: 0, color: '#3f3f46' }}>{data.summary}</p>
            </section>
          )}

          {vis('experience') && (
            <section>
              <SecHead label="experience" />
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {data.experience.map((exp) => (
                  <div key={exp.id}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                      <strong style={{ fontSize: '12px', color: '#09090b' }}>{exp.role}</strong>
                      <span style={{ fontFamily: monoFont, fontSize: '9.4px', color: accent }}>{formatRange(exp.startDate, exp.endDate, exp.current)}</span>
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

          {vis('projects') && (
            <section>
              <SecHead label="builds" />
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {data.projects.map((pr) => (
                  <div key={pr.id} style={{ borderLeft: `2px solid ${accent}`, paddingLeft: '10px' }}>
                    <div style={{ fontWeight: 700, fontSize: '11.4px' }}>{pr.name}</div>
                    {pr.tech && <div style={{ fontFamily: monoFont, fontSize: '9.2px', color: accent }}>{pr.tech}</div>}
                    <p style={{ margin: '2px 0 0', fontSize: '10.3px', color: '#3f3f46' }}>{pr.description}</p>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Right Technical Column */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', borderLeft: '1px solid #e4e4e7', paddingLeft: '20px' }}>
          {vis('skills') && (
            <section>
              <SecHead label="stack" />
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {data.skills.map((s) => (
                  <div key={s.id}>
                    <div style={{ fontFamily: monoFont, fontSize: '9.6px', fontWeight: 700, color: '#52525b', marginBottom: '4px' }}>
                      [{s.category}]
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                      {(s.items || []).map((item, idx) => (
                        <span key={idx} style={{ fontFamily: monoFont, fontSize: '9.2px', padding: '2px 6px', background: '#09090b', color: '#ffffff', borderRadius: '3px' }}>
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
              <SecHead label="education" />
              {data.education.map((edu) => (
                <div key={edu.id} style={{ marginBottom: '8px' }}>
                  <div style={{ fontWeight: 700, fontSize: '10.8px' }}>{edu.degree}</div>
                  <div style={{ fontSize: '10px', color: '#52525b' }}>{edu.institution}</div>
                  <div style={{ fontFamily: monoFont, fontSize: '9.2px', color: accent }}>{formatRange(edu.startDate, edu.endDate)}</div>
                </div>
              ))}
            </section>
          )}

          {vis('certifications') && (
            <section>
              <SecHead label="certs" />
              {data.certifications.map((c) => (
                <div key={c.id} style={{ marginBottom: '6px', fontSize: '10px' }}>
                  <strong>{c.name}</strong>
                  <div style={{ color: '#71717a', fontSize: '9.4px' }}>{c.issuer} · {c.date}</div>
                </div>
              ))}
            </section>
          )}

          {vis('languages') && (
            <section>
              <SecHead label="languages" />
              {data.languages.map((l) => (
                <div key={l.id} style={{ fontSize: '10.2px', marginBottom: '2px' }}>
                  <strong>{l.name}</strong>: <span style={{ color: '#52525b' }}>{l.proficiency}</span>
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
   14. CLOUD ARCHITECT (Enterprise Blueprint Modular Grid)
   ============================================================================ */
export const CloudArchitectTemplate = ({ data, accent, fontFamily, density }) => {
  const p = data.personal || {};
  const contacts = getContactItems(p);
  const vis = (k) => isSectionVisible(data._hidden, k, data);
  const baseFont = fontFamily || "'Plus Jakarta Sans', 'Inter', sans-serif";

  const SecHead = ({ title }) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
      <div style={{ width: '10px', height: '10px', borderRadius: '2px', border: `2px solid ${accent}` }} />
      <h2 style={{ margin: 0, fontSize: '11.5px', fontWeight: 800, letterSpacing: '0.12em', textTransform: 'uppercase', color: '#09090b' }}>
        {title}
      </h2>
      <div style={{ flex: 1, borderBottom: '1px dashed #d4d4d8' }} />
    </div>
  );

  return (
    <div style={{ fontFamily: baseFont, padding: `${density.padY} ${density.padX}`, color: '#09090b', fontSize: `${10.9 * density.scale}px`, lineHeight: 1.48, display: 'flex', flexDirection: 'column', gap: '15px' }}>
      {/* Blueprint Header */}
      <div style={{ border: `1.5px solid ${hexToRgba(accent, 0.35)}`, background: hexToRgba(accent, 0.04), borderRadius: '10px', padding: '16px 20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
          <div>
            <h1 style={{ fontSize: '26px', fontWeight: 800, margin: 0, letterSpacing: '-0.025em' }}>{p.fullName || 'Your Name'}</h1>
            {p.jobTitle && <div style={{ fontSize: '12.5px', fontWeight: 700, color: accent, marginTop: '2px' }}>{p.jobTitle}</div>}
          </div>
          <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: '9.2px', padding: '4px 10px', borderRadius: '6px', background: '#ffffff', border: `1px solid ${hexToRgba(accent, 0.3)}`, color: accent, fontWeight: 700 }}>
            ARCHITECTURE • DELIVERY
          </div>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 15px', marginTop: '10px', paddingTop: '10px', borderTop: `1px dashed ${hexToRgba(accent, 0.25)}`, fontSize: '10.2px', color: '#3f3f46' }}>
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
          <SecHead title="Architecture Summary" />
          <p style={{ margin: 0, color: '#3f3f46' }}>{data.summary}</p>
        </section>
      )}

      {vis('skills') && (
        <section>
          <SecHead title="Domain Architecture Matrix" />
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.min(data.skills.length || 1, 3)}, 1fr)`, gap: '10px' }}>
            {data.skills.map((s) => (
              <div key={s.id} style={{ padding: '9px 11px', borderRadius: '8px', border: '1px solid #e4e4e7', background: '#fafafc' }}>
                <div style={{ fontWeight: 800, fontSize: '10.4px', color: accent, marginBottom: '4px', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  {s.category}
                </div>
                <div style={{ fontSize: '10.2px', color: '#27272a', lineHeight: 1.5 }}>
                  {(s.items || []).join(' · ')}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {vis('experience') && (
        <section>
          <SecHead title="Enterprise Delivery Experience" />
          <div style={{ display: 'flex', flexDirection: 'column', gap: '11px' }}>
            {data.experience.map((exp) => (
              <div key={exp.id}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                  <div>
                    <strong style={{ fontSize: '12.2px' }}>{exp.role}</strong>
                    <span style={{ color: '#52525b', fontWeight: 600 }}> | {exp.company}</span>
                  </div>
                  <span style={{ fontSize: '10px', fontWeight: 700, color: accent }}>{formatRange(exp.startDate, exp.endDate, exp.current)}</span>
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

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '18px' }}>
        {vis('projects') && (
          <section>
            <SecHead title="Key Implementations" />
            {data.projects.map((pr) => (
              <div key={pr.id} style={{ marginBottom: '7px' }}>
                <strong style={{ fontSize: '11px' }}>{pr.name}</strong>
                {pr.tech && <div style={{ fontSize: '9.6px', color: accent, fontWeight: 600 }}>{pr.tech}</div>}
                <div style={{ fontSize: '10.2px', color: '#3f3f46' }}>{pr.description}</div>
              </div>
            ))}
          </section>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {vis('certifications') && (
            <section>
              <SecHead title="Certifications" />
              {data.certifications.map((c) => (
                <div key={c.id} style={{ marginBottom: '4px', fontSize: '10.3px' }}>
                  <strong>{c.name}</strong> · <span style={{ color: '#52525b' }}>{c.issuer} ({c.date})</span>
                </div>
              ))}
            </section>
          )}
          {vis('education') && (
            <section>
              <SecHead title="Education" />
              {data.education.map((edu) => (
                <div key={edu.id} style={{ fontSize: '10.3px' }}>
                  <strong>{edu.degree}</strong>
                  <div style={{ color: '#52525b' }}>{edu.institution} · {formatRange(edu.startDate, edu.endDate)}</div>
                </div>
              ))}
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
