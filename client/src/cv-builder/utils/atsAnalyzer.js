import { getTemplateById } from '../data/templateCatalog';

export function analyzeResumeAts(data, templateId) {
  const checks = [];
  let earned = 0;
  let total = 0;

  const addCheck = (label, passed, weight, tip) => {
    total += weight;
    if (passed) earned += weight;
    checks.push({ label, passed, weight, tip });
  };

  const p = data?.personal || {};
  addCheck(
    'Complete Contact Header (Name, Email, Phone)',
    Boolean(p.fullName?.trim() && p.email?.includes('@') && p.phone?.trim()),
    15,
    'Add your full name, valid email address, and phone number so recruiters can reach you immediately.'
  );

  addCheck(
    'Professional Headline / Target Role',
    Boolean(p.jobTitle?.trim() && p.jobTitle.trim().length >= 4),
    8,
    'Include a clear job title matching the role you are applying for.'
  );

  const summaryWords = (data?.summary || '').trim().split(/\s+/).filter(Boolean).length;
  addCheck(
    'Impactful Professional Summary (25–75 words)',
    summaryWords >= 20 && summaryWords <= 95,
    12,
    summaryWords < 20
      ? 'Expand your summary to 2–4 concise sentences highlighting core expertise and measurable impact.'
      : 'Keep your summary crisp (under 85 words) for rapid 6-second recruiter scanning.'
  );

  const exp = data?.experience || [];
  const allBullets = exp.flatMap((e) => (e.bullets || []).filter((b) => b.trim().length > 0));
  addCheck(
    'Work Experience with Structured Bullet Points',
    exp.length >= 1 && allBullets.length >= 3,
    15,
    'Add at least 1 role (or internship) with 3+ achievement-oriented bullet points.'
  );

  const quantifiedBullets = allBullets.filter((b) =>
    /(\d+%|\$\d+|₹\d+|\d+\+|\d+x|\d+\s*(users|engineers|hours|days|months|clients|projects|cr|k|m))/i.test(b)
  );
  addCheck(
    'Quantified Metrics & Impact Numbers',
    quantifiedBullets.length >= 2,
    15,
    'Include hard numbers (%, $, ₹, team size, latency, revenue) in at least 2 experience bullets.'
  );

  const edu = data?.education || [];
  addCheck(
    'Education Credentials Listed',
    edu.length >= 1 && Boolean(edu[0]?.degree?.trim() && edu[0]?.institution?.trim()),
    10,
    'Include your highest degree and institution with graduation year.'
  );

  const totalSkills = (data?.skills || []).reduce(
    (sum, s) => sum + (s.items || []).filter(Boolean).length,
    0
  );
  addCheck(
    'Structured Keywords & Skills (6+ skills)',
    totalSkills >= 6,
    10,
    'Add 6–18 relevant industry keywords grouped into clear skill categories.'
  );

  addCheck(
    'Portfolio / LinkedIn / GitHub Link',
    Boolean(p.linkedin?.trim() || p.github?.trim() || p.website?.trim()),
    5,
    'Include a LinkedIn, GitHub, or portfolio URL to boost recruiter trust.'
  );

  const tpl = getTemplateById(templateId);
  addCheck(
    `ATS-Compatible Template Layout (${tpl.name}: ${tpl.atsScore}% ATS)`,
    tpl.atsScore >= 92,
    10,
    'For strict automated portals (Workday/Taleo), prefer single-column ATS templates like Harvard Classic, Jake’s LaTeX, or ATS Clean Pro.'
  );

  const score = total > 0 ? Math.round((earned / total) * 100) : 0;
  return {
    score,
    checks,
    quantifiedCount: quantifiedBullets.length,
    totalBullets: allBullets.length,
    totalSkills,
    templateAtsScore: tpl.atsScore,
  };
}
