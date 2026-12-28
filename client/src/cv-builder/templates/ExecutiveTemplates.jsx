import React from 'react';
import { formatRange, isSectionVisible, getContactItems, hexToRgba, getInitials, flattenSkills } from './templateHelpers';

/* ============================================================================
   9. EXECUTIVE SLATE (Obsidian Dark Banner + Core Competency Matrix)
   ============================================================================ */
export const ExecutiveSlateTemplate = ({ data, accent, fontFamily, density }) => {
  const p = data.personal || {};
  const contacts = getContactItems(p);
  const vis = (k) => isSectionVisible(data._hidden, k, data);
  const baseFont = fontFamily || "'Plus Jakarta Sans', 'Inter', sans-serif";

  const SecTitle = ({ text }) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '9px' }}>
      <span style={{ fontSize: '11.5px', fontWeight: 800, letterSpacing: '0.14em', textTransform: 'uppercase', color: '#09090b' }}>
        {text}
      </span>
      <div style={{ flex: 1, height: '1.5px', background: '#e4e4e7' }} />
    </div>
  );

  return (
    <div style={{ fontFamily: baseFont, color: '#18181b', fontSize: `${11 * density.scale}px`, lineHeight: 1.5 }}>
      {/* Commanding Dark Banner */}
      <div style={{ background: '#09090b', color: '#ffffff', padding: '32px 42px 26px', borderBottom: `4px solid ${accent}` }}>
        <div style={{ fontSize: '10px', fontWeight: 700, letterSpacing: '0.24em', textTransform: 'uppercase', color: accent, marginBottom: '6px' }}>
          Executive Profile
        </div>
        <h1 style={{ fontSize: '30px', fontWeight: 800, margin: 0, letterSpacing: '-0.02em', color: '#ffffff' }}>
          {p.fullName || 'Your Name'}
        </h1>
        {p.jobTitle && (
          <div style={{ fontSize: '14px', fontWeight: 500, color: '#d4d4d8', marginTop: '4px' }}>{p.jobTitle}</div>
        )}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 18px', marginTop: '14px', fontSize: '10.4px', color: '#a1a1aa' }}>
          {contacts.map((c) => (
            <span key={c.key} style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              <c.Icon size={11} color={accent} />
              <span>{c.label}</span>
            </span>
          ))}
        </div>
      </div>

      {/* White Executive Body */}
      <div style={{ padding: `26px ${density.padX} ${density.padY}`, display: 'flex', flexDirection: 'column', gap: density.gap }}>
        {vis('summary') && (
          <div style={{ padding: '12px 16px', background: hexToRgba(accent, 0.06), borderLeft: `3.5px solid ${accent}`, borderRadius: '0 8px 8px 0' }}>
            <p style={{ margin: 0, color: '#18181b', fontWeight: 500 }}>{data.summary}</p>
          </div>
        )}

        {vis('skills') && (
          <section>
            <SecTitle text="Executive Competencies" />
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px 14px' }}>
              {flattenSkills(data.skills).slice(0, 12).map((sk, idx) => (
                <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '10.6px', fontWeight: 600, color: '#27272a' }}>
                  <span style={{ width: '5px', height: '5px', borderRadius: '50%', background: accent, flexShrink: 0 }} />
                  <span>{sk}</span>
                </div>
              ))}
            </div>
          </section>
        )}

        {vis('experience') && (
          <section>
            <SecTitle text="Leadership Experience" />
            <div style={{ display: 'flex', flexDirection: 'column', gap: '13px' }}>
              {data.experience.map((exp) => (
                <div key={exp.id}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                    <strong style={{ fontSize: '12.6px', color: '#09090b' }}>{exp.role}</strong>
                    <span style={{ fontSize: '10.5px', fontWeight: 700, color: accent }}>
                      {formatRange(exp.startDate, exp.endDate, exp.current)}
                    </span>
                  </div>
                  <div style={{ fontSize: '11px', fontWeight: 600, color: '#52525b', marginBottom: '4px' }}>
                    {exp.company}{exp.location ? ` | ${exp.location}` : ''}
                  </div>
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

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
          {vis('education') && (
            <section>
              <SecTitle text="Education" />
              {data.education.map((edu) => (
                <div key={edu.id} style={{ marginBottom: '7px' }}>
                  <div style={{ fontWeight: 700 }}>{edu.degree}</div>
                  <div style={{ color: '#52525b', fontSize: '10.4px' }}>{edu.institution}</div>
                  <div style={{ fontSize: '10px', color: '#71717a' }}>{formatRange(edu.startDate, edu.endDate)}{edu.gpa ? ` · ${edu.gpa}` : ''}</div>
                </div>
              ))}
            </section>
          )}

          {(vis('certifications') || vis('awards')) && (
            <section>
              <SecTitle text="Credentials & Honors" />
              {vis('certifications') &&
                data.certifications.map((c) => (
                  <div key={c.id} style={{ marginBottom: '5px', fontSize: '10.4px' }}>
                    <strong>{c.name}</strong> — <span style={{ color: '#52525b' }}>{c.issuer} ({c.date})</span>
                  </div>
                ))}
              {vis('awards') &&
                data.awards.map((a) => (
                  <div key={a.id} style={{ marginBottom: '5px', fontSize: '10.4px' }}>
                    <strong>{a.title}</strong> — <span style={{ color: '#52525b' }}>{a.issuer} ({a.date})</span>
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
   10. BOARDROOM SERIF (Luxury Editorial Monogram Frame)
   ============================================================================ */
export const BoardroomSerifTemplate = ({ data, accent, fontFamily, density }) => {
  const p = data.personal || {};
  const contacts = getContactItems(p);
  const vis = (k) => isSectionVisible(data._hidden, k, data);
  const baseFont = fontFamily || "'Cormorant Garamond', 'EB Garamond', Georgia, serif";

  const SecHead = ({ title }) => (
    <div style={{ textAlign: 'center', marginBottom: '10px', position: 'relative' }}>
      <span
        style={{
          fontSize: '11.5px',
          fontWeight: 700,
          letterSpacing: '0.24em',
          textTransform: 'uppercase',
          color: accent,
          background: '#ffffff',
          padding: '0 12px',
          position: 'relative',
          zIndex: 1,
        }}
      >
        {title}
      </span>
      <div style={{ position: 'absolute', left: 0, right: 0, top: '50%', height: '1px', background: '#d4d4d8' }} />
    </div>
  );

  return (
    <div style={{ padding: '22px', minHeight: '1123px', boxSizing: 'border-box' }}>
      <div
        style={{
          border: `1px solid ${hexToRgba(accent, 0.35)}`,
          outline: `1px solid ${hexToRgba(accent, 0.15)}`,
          outlineOffset: '4px',
          padding: '30px 36px',
          minHeight: '1078px',
          fontFamily: baseFont,
          color: '#18181b',
          fontSize: `${12.8 * density.scale}px`,
          lineHeight: 1.46,
          display: 'flex',
          flexDirection: 'column',
          gap: '16px',
        }}
      >
        {/* Monogram & Editorial Title */}
        <div style={{ textAlign: 'center' }}>
          <div
            style={{
              width: '44px',
              height: '44px',
              margin: '0 auto 8px',
              border: `1.5px solid ${accent}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontFamily: "'Playfair Display', Georgia, serif",
              fontSize: '16px',
              fontWeight: 700,
              color: accent,
              letterSpacing: '0.08em',
            }}
          >
            {getInitials(p.fullName)}
          </div>
          <h1 style={{ fontFamily: "'Playfair Display', Georgia, serif", fontSize: '29px', fontWeight: 700, margin: 0, letterSpacing: '0.03em', color: '#09090b' }}>
            {p.fullName || 'Your Name'}
          </h1>
          {p.jobTitle && (
            <div style={{ fontSize: '13.5px', fontStyle: 'italic', color: accent, marginTop: '2px' }}>{p.jobTitle}</div>
          )}
          <div style={{ fontFamily: "'Inter', sans-serif", fontSize: '9.8px', color: '#52525b', marginTop: '8px', letterSpacing: '0.04em' }}>
            {contacts.map((c) => c.label).join('  •  ')}
          </div>
        </div>

        {vis('summary') && (
          <section>
            <SecHead title="Executive Profile" />
            <p style={{ margin: 0, textAlign: 'center', maxWidth: '92%', marginLeft: 'auto', marginRight: 'auto', color: '#27272a' }}>
              {data.summary}
            </p>
          </section>
        )}

        {vis('experience') && (
          <section>
            <SecHead title="Career History" />
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {data.experience.map((exp) => (
                <div key={exp.id}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                    <strong style={{ fontSize: '14px', color: '#09090b' }}>{exp.role}</strong>
                    <span style={{ fontFamily: "'Inter', sans-serif", fontSize: '10px', fontWeight: 600, color: accent }}>
                      {formatRange(exp.startDate, exp.endDate, exp.current)}
                    </span>
                  </div>
                  <div style={{ fontStyle: 'italic', color: '#52525b', marginBottom: '3px' }}>
                    {exp.company}{exp.location ? `, ${exp.location}` : ''}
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
            <SecHead title="Academic Background" />
            {data.education.map((edu) => (
              <div key={edu.id} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '5px' }}>
                <div>
                  <strong>{edu.degree}</strong> — <span style={{ fontStyle: 'italic' }}>{edu.institution}</span>
                  {edu.gpa && <span style={{ color: '#52525b' }}> ({edu.gpa})</span>}
                </div>
                <span style={{ fontFamily: "'Inter', sans-serif", fontSize: '10px', color: '#52525b' }}>{formatRange(edu.startDate, edu.endDate)}</span>
              </div>
            ))}
          </section>
        )}

        {vis('skills') && (
          <section>
            <SecHead title="Areas of Distinction" />
            <div style={{ textAlign: 'center', fontSize: '12px', color: '#27272a' }}>
              {flattenSkills(data.skills).join('  ◆  ')}
            </div>
          </section>
        )}

        {(vis('certifications') || vis('awards')) && (
          <section>
            <SecHead title="Honors & Credentials" />
            <div style={{ textAlign: 'center', fontSize: '11.8px' }}>
              {[
                ...(data.certifications || []).map((c) => `${c.name} (${c.issuer})`),
                ...(data.awards || []).map((a) => `${a.title} (${a.issuer})`),
              ].join('  •  ')}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};

/* ============================================================================
   11. VANGUARD DIRECTOR (Bold Vertical Accent + Career Metrics Strip)
   ============================================================================ */
export const VanguardDirectorTemplate = ({ data, accent, fontFamily, density }) => {
  const p = data.personal || {};
  const contacts = getContactItems(p);
  const vis = (k) => isSectionVisible(data._hidden, k, data);
  const baseFont = fontFamily || "'Plus Jakarta Sans', 'Inter', sans-serif";

  const Head = ({ title }) => (
    <h2 style={{ fontSize: '11.5px', fontWeight: 800, letterSpacing: '0.14em', textTransform: 'uppercase', color: accent, margin: '0 0 8px' }}>
      {title}
    </h2>
  );

  return (
    <div style={{ fontFamily: baseFont, padding: `${density.padY} ${density.padX}`, color: '#09090b', fontSize: `${11 * density.scale}px`, lineHeight: 1.5, display: 'flex', flexDirection: 'column', gap: density.gap }}>
      {/* Vanguard Vertical Block Header */}
      <div style={{ display: 'flex', gap: '18px', alignItems: 'stretch' }}>
        <div style={{ width: '8px', borderRadius: '4px', background: accent, flexShrink: 0 }} />
        <div style={{ flex: 1 }}>
          <h1 style={{ fontSize: '30px', fontWeight: 900, margin: 0, letterSpacing: '-0.03em' }}>
            {p.fullName || 'Your Name'}
          </h1>
          {p.jobTitle && (
            <div style={{ fontSize: '13.5px', fontWeight: 600, color: '#52525b', marginTop: '2px' }}>{p.jobTitle}</div>
          )}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 16px', marginTop: '9px', fontSize: '10.4px', color: '#52525b' }}>
            {contacts.map((c) => (
              <span key={c.key} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <c.Icon size={11} color={accent} />
                {c.label}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Executive Summary Banner */}
      {vis('summary') && (
        <div style={{ background: '#f4f4f8', padding: '13px 16px', borderRadius: '10px', border: '1px solid #e4e4e7' }}>
          <Head title="Leadership Thesis" />
          <p style={{ margin: 0, color: '#27272a' }}>{data.summary}</p>
        </div>
      )}

      {vis('experience') && (
        <section>
          <Head title="Career Track Record" />
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {data.experience.map((exp) => (
              <div key={exp.id} style={{ borderBottom: '1px solid #f4f4f5', paddingBottom: '10px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <strong style={{ fontSize: '12.6px' }}>{exp.role}</strong>
                    <span style={{ color: '#52525b', fontWeight: 600 }}> — {exp.company}</span>
                  </div>
                  <span style={{ fontSize: '10px', fontWeight: 700, padding: '2px 9px', borderRadius: '4px', background: '#09090b', color: '#ffffff' }}>
                    {formatRange(exp.startDate, exp.endDate, exp.current)}
                  </span>
                </div>
                {exp.location && <div style={{ fontSize: '10px', color: '#71717a', marginTop: '2px' }}>{exp.location}</div>}
                <ul style={{ margin: '5px 0 0 16px', padding: 0, color: '#27272a' }}>
                  {(exp.bullets || []).filter(Boolean).map((b, i) => (
                    <li key={i} style={{ marginBottom: '2.5px' }}>{b}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '1.15fr 0.85fr', gap: '20px' }}>
        {vis('skills') && (
          <section>
            <Head title="Strategic Domains" />
            <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
              {data.skills.map((s) => (
                <div key={s.id}>
                  <strong style={{ fontSize: '10.6px' }}>{s.category}: </strong>
                  <span style={{ color: '#3f3f46' }}>{(s.items || []).join(' · ')}</span>
                </div>
              ))}
            </div>
          </section>
        )}

        {vis('education') && (
          <section>
            <Head title="Education & Credentials" />
            {data.education.map((edu) => (
              <div key={edu.id} style={{ marginBottom: '7px' }}>
                <div style={{ fontWeight: 700 }}>{edu.degree}</div>
                <div style={{ color: '#52525b', fontSize: '10.4px' }}>{edu.institution}</div>
                <div style={{ fontSize: '9.8px', color: '#71717a' }}>{formatRange(edu.startDate, edu.endDate)}</div>
              </div>
            ))}
            {vis('certifications') &&
              data.certifications.map((c) => (
                <div key={c.id} style={{ fontSize: '10.2px', marginTop: '4px' }}>
                  <strong>{c.name}</strong> · {c.issuer}
                </div>
              ))}
          </section>
        )}
      </div>
    </div>
  );
};
