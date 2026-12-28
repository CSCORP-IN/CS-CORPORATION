import { isMySQLConnected, getPool, generateId, toMysqlDateTime } from './mysql.js';
import AnnouncementTemplate from '../models/AnnouncementTemplate.js';

export const DEFAULT_ANNOUNCEMENT_TEMPLATES = [
    {
        id: 'tpl-cvbuilder-launch',
        name: 'ChaudharyCVBuilder — Launch Spotlight',
        category: 'CV Builder',
        emailTheme: 'launch-orange',
        subject: '🎉 Introducing ChaudharyCVBuilder — 20 Pro Resume Templates Now Live on cscorp.in!',
        badgeText: 'NEW LAUNCH • FREE FOR MEMBERS',
        headline: 'Build an Interview-Winning CV in Minutes with ChaudharyCVBuilder!',
        message: 'We are thrilled to introduce ChaudharyCVBuilder — our brand-new, mobile-first Professional CV & Resume Studio built right into your CS Corporation (cscorp.in) account.\n\nChoose from 20 global recruiter-approved templates, customize colors and fonts live, check your instant ATS Readiness Score, and export crisp vector A4 PDFs with zero watermarks. Plus, your CVs automatically sync to your CSCORP cloud account across phone and laptop!',
        highlightsTitle: 'What You Get Inside ChaudharyCVBuilder',
        highlightsText: '20 Built-In Pro Templates: Harvard Classic, Jake’s LaTeX, Executive Slate, Swiss Grid, Tokyo Modern & more\nLive Split-Screen Studio & Mobile-First Editor — edit from phone or laptop seamlessly\nReal-Time ATS Readiness Score & Actionable Recruiter Audit\nAutomatic CSCORP Cloud Sync + Instant Watermark-Free Vector A4 PDF Export',
        ctaLabel: 'Launch ChaudharyCVBuilder',
        ctaUrl: 'https://cscorp.in/cv-builder',
        isSystem: true
    },
    {
        id: 'tpl-cvbuilder-ats',
        name: 'ChaudharyCVBuilder — ATS Career Upgrade',
        category: 'CV Builder',
        emailTheme: 'dark-executive',
        subject: '🚀 Upgrade Your Resume Today — 20 ATS-Ready CV Templates + Cloud Sync Live!',
        badgeText: 'CAREER STUDIO • ATS-OPTIMIZED',
        headline: 'Stop Losing Interviews to Bad Formatting. Build an ATS-Ready CV Now.',
        message: 'Did you know most enterprise hiring portals reject resumes before a human recruiter even sees them? That’s why we built ChaudharyCVBuilder on cscorp.in.\n\nSwitch between 20 industry-standard layouts in 1 click without retyping a single word — whether you are applying for Software Engineering, Finance, Executive Leadership, UI/UX Design, or Campus Placements.',
        highlightsTitle: '4 Reasons Your Next Resume Belongs on ChaudharyCVBuilder',
        highlightsText: 'Up to 100% ATS-Safe Single-Column Layouts (Harvard Classic, Jake’s LaTeX, Wall Street Finance, ATS Clean Pro)\n1-Click Template Switching & Custom Accent Palettes — zero reformatting hassle\nBuilt-In ATS Checker highlights missing metrics, keywords, and structure gaps instantly\nAuto-Saved to Your CSCORP Cloud Account — edit anytime on mobile or desktop & export clean A4 PDF',
        ctaLabel: 'Create My Professional CV',
        ctaUrl: 'https://cscorp.in/cv-builder',
        isSystem: true
    },
    {
        id: 'tpl-store-launch',
        name: 'ChaudharyStore — Digital Services & Subscriptions',
        category: 'Store',
        emailTheme: 'launch-orange',
        subject: '🚀 Introducing ChaudharyStore — Digital Services & Subscriptions Now Live!',
        badgeText: 'NEW FEATURE LAUNCH',
        headline: 'ChaudharyStore Is Now Live on cscorp.in!',
        message: 'We are excited to launch ChaudharyStore — your new destination for curated digital services, subscriptions, and technical packages right inside your Chaudhary & Sons account.\n\nBrowse available services, submit an order request in seconds, pay effortlessly via UPI QR once approved, and track every step from your Profile.',
        highlightsTitle: "What's New on ChaudharyStore",
        highlightsText: 'Explore curated Digital Services & flexible Subscriptions (/month, /hour, /year)\nSimple 4-step workflow: Request Order → Admin Approval → UPI QR Payment → Fulfillment\nTrack live order progress, receipts, and delivery links directly in My Orders',
        ctaLabel: 'Explore ChaudharyStore',
        ctaUrl: 'https://cscorp.in/store',
        isSystem: true
    },
    {
        id: 'tpl-khatakit-update',
        name: 'ChaudharyKhataKit — Smart EMI & Expense Manager',
        category: 'KhataKit',
        emailTheme: 'dark-executive',
        subject: '💳 Take Full Control of Your EMIs, Bills & SIPs with ChaudharyKhataKit!',
        badgeText: 'PERSONAL FINANCE SUITE',
        headline: 'Track Credit Card EMIs, Monthly Bills & SIPs Effortlessly.',
        message: 'Managing multiple credit cards, recurring bills, and monthly investments shouldn’t require messy spreadsheets. ChaudharyKhataKit brings your entire personal finance dashboard right inside your cscorp.in account.\n\nMonitor statement cycles, due dates, one-time spends, and long-term SIP portfolios cleanly from mobile or desktop.',
        highlightsTitle: 'Why Members Love ChaudharyKhataKit',
        highlightsText: 'Card-wise Credit Limit, Billing Cycle & Due-Date Tracking across all your cards\nAutomated EMI Schedules, Monthly Fixed Expenses & Daily UPI/Cash Spend Logs\nSIP & Mutual Fund Portfolio Overview synced privately to your CSCORP account',
        ctaLabel: 'Open ChaudharyKhataKit',
        ctaUrl: 'https://cscorp.in/khatakit',
        isSystem: true
    },
    {
        id: 'tpl-vault-update',
        name: 'ChaudharyVault — Private Digital Document Locker',
        category: 'Vault',
        emailTheme: 'dark-executive',
        subject: '🔐 Keep Your Important KYC, Tax & Property Docs Safe in ChaudharyVault',
        badgeText: 'SECURE CLOUD LOCKER',
        headline: 'Your Private, Owner-Isolated Document Vault on cscorp.in',
        message: 'Tired of hunting through WhatsApp chats and scattered folders for your PAN, Aadhaar, tax receipts, or academic certificates? ChaudharyVault gives you a clean, organized, private document vault inside your CSCORP account.\n\nUpload PDFs and images by category, preview documents in-app securely, and access them anytime you need.',
        highlightsTitle: 'Built for Privacy & Instant Access',
        highlightsText: 'Strict Owner-Isolated Access — only your authenticated session can view or download files\nOrganize documents cleanly across KYC, Tax, Academic, Property & Custom folders\nInstant In-App Preview & Scoped Download Links from both web and mobile app',
        ctaLabel: 'Open ChaudharyVault',
        ctaUrl: 'https://cscorp.in/cslocker',
        isSystem: true
    },
    {
        id: 'tpl-docs-update',
        name: 'ChaudharyDocs — Maximo & Architecture Guides',
        category: 'Docs',
        emailTheme: 'launch-orange',
        subject: '📘 New Enterprise Architecture & IBM Maximo Guides Live on ChaudharyDocs!',
        badgeText: 'KNOWLEDGE BASE UPDATE',
        headline: 'Production-Ready IBM Maximo, MAS 8/9 & Automation Script Playbooks',
        message: 'We have updated ChaudharyDocs with fresh, battle-tested enterprise architecture references, Jython automation script patterns, and MIF REST/JSON integration blueprints.\n\nBookmark ChaudharyDocs as your daily engineering companion for clean, real-world implementation guidance.',
        highlightsTitle: 'Inside ChaudharyDocs',
        highlightsText: '30+ In-Depth Guides covering Maximo 7.6, MAS 8/9 & Maximo Application Framework (MAF)\nCopy-Ready Jython Automation Scripts, Launch Points & MIF Integration Patterns\nFast Searchable Documentation accessible free on desktop and mobile',
        ctaLabel: 'Browse ChaudharyDocs',
        ctaUrl: 'https://cscorp.in/docs',
        isSystem: true
    },
    {
        id: 'tpl-connect-bootcamp',
        name: 'ChaudharyConnect — Live Maximo Bootcamp Announcement',
        category: 'Connect / Courses',
        emailTheme: 'dark-executive',
        subject: '🎓 New Live IBM Maximo & MAS Mentorship Batch Open — ChaudharyConnect!',
        badgeText: 'LIVE BOOTCAMP • ENROLLING NOW',
        headline: 'Master IBM Maximo EAM & MAS 8/9 with Hands-On Live Mentorship.',
        message: 'Registrations are now open for our upcoming interactive ChaudharyConnect live training tracks! Learn directly from real-world enterprise architecture scenarios rather than outdated recorded slides.\n\nChoose modular tracks tailored to your exact role — from Database Configuration and MIF Integrations to Automation Scripting and MAS Cloud Architecture.',
        highlightsTitle: 'Program Highlights',
        highlightsText: '100% Live Interactive Masterclasses & Real-Time Architecture Q&A\n10 Focused Modular Tracks starting from ₹1,999/module — pay only for what you need\nHands-On Labs, Production Best Practices & Career Mentorship',
        ctaLabel: 'View Bootcamp Tracks',
        ctaUrl: 'https://cscorp.in/courses',
        isSystem: true
    },
    {
        id: 'tpl-articles-update',
        name: 'ChaudharyArticles — Read & Publish Technical Insights',
        category: 'Articles',
        emailTheme: 'launch-orange',
        subject: '✍️ Share Your Engineering Insights on ChaudharyArticles (cscorp.in)!',
        badgeText: 'COMMUNITY PUBLICATIONS',
        headline: 'Explore Fresh Technical Publications — Or Publish Your Own Article!',
        message: 'ChaudharyArticles is growing with peer-reviewed engineering playbooks, case studies, and real-world system design write-ups from practitioners across the industry.\n\nHave a technical lesson, script walkthrough, or architecture insight to share? Publish directly from your CSCORP account and build your professional portfolio.',
        highlightsTitle: 'What You Can Do on ChaudharyArticles',
        highlightsText: 'Read curated engineering articles, architecture case studies & practical guides\nWrite with our clean Markdown editor featuring direct image uploads & custom categories\nGet featured on cscorp.in under your contributor profile',
        ctaLabel: 'Explore ChaudharyArticles',
        ctaUrl: 'https://cscorp.in/articles',
        isSystem: true
    }
];

let defaultsEnsured = false;

const mapMysqlRow = (row) => ({
    id: row.id,
    name: row.name,
    category: row.category || 'General',
    emailTheme: row.email_theme === 'dark-executive' ? 'dark-executive' : 'launch-orange',
    subject: row.subject,
    badgeText: row.badge_text || 'NEW FEATURE LAUNCH',
    headline: row.headline,
    message: row.message || '',
    highlightsTitle: row.highlights_title || "What's New on CS Corporation",
    highlightsText: row.highlights_text || '',
    ctaLabel: row.cta_label || 'Explore Now',
    ctaUrl: row.cta_url || 'https://cscorp.in',
    isSystem: Boolean(row.is_system),
    createdBy: row.created_by || 'system',
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : null,
    updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : null
});

const mapMongoDoc = (doc) => ({
    id: doc.templateId,
    name: doc.name,
    category: doc.category || 'General',
    emailTheme: doc.emailTheme === 'dark-executive' ? 'dark-executive' : 'launch-orange',
    subject: doc.subject,
    badgeText: doc.badgeText || 'NEW FEATURE LAUNCH',
    headline: doc.headline,
    message: doc.message || '',
    highlightsTitle: doc.highlightsTitle || "What's New on CS Corporation",
    highlightsText: doc.highlightsText || '',
    ctaLabel: doc.ctaLabel || 'Explore Now',
    ctaUrl: doc.ctaUrl || 'https://cscorp.in',
    isSystem: Boolean(doc.isSystem),
    createdBy: doc.createdBy || 'system',
    createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : null,
    updatedAt: doc.updatedAt ? new Date(doc.updatedAt).toISOString() : null
});

/**
 * Ensures all default CSCORP ecosystem announcement templates exist in DB once (idempotent).
 */
export const ensureDefaultAnnouncementTemplates = async () => {
    if (defaultsEnsured) return;

    try {
        if (isMySQLConnected()) {
            const pool = getPool();
            const nowSql = toMysqlDateTime(new Date());
            for (const tpl of DEFAULT_ANNOUNCEMENT_TEMPLATES) {
                await pool.query(
                    `INSERT IGNORE INTO announcement_templates
                        (id, name, category, email_theme, subject, badge_text, headline, message, highlights_title, highlights_text, cta_label, cta_url, is_system, created_by, created_at, updated_at)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'system', ?, ?)`,
                    [
                        tpl.id,
                        tpl.name,
                        tpl.category,
                        tpl.emailTheme,
                        tpl.subject,
                        tpl.badgeText,
                        tpl.headline,
                        tpl.message,
                        tpl.highlightsTitle,
                        tpl.highlightsText,
                        tpl.ctaLabel,
                        tpl.ctaUrl,
                        nowSql,
                        nowSql
                    ]
                );
            }
            defaultsEnsured = true;
            return;
        }

        for (const tpl of DEFAULT_ANNOUNCEMENT_TEMPLATES) {
            await AnnouncementTemplate.updateOne(
                { templateId: tpl.id },
                {
                    $setOnInsert: {
                        templateId: tpl.id,
                        name: tpl.name,
                        category: tpl.category,
                        emailTheme: tpl.emailTheme,
                        subject: tpl.subject,
                        badgeText: tpl.badgeText,
                        headline: tpl.headline,
                        message: tpl.message,
                        highlightsTitle: tpl.highlightsTitle,
                        highlightsText: tpl.highlightsText,
                        ctaLabel: tpl.ctaLabel,
                        ctaUrl: tpl.ctaUrl,
                        isSystem: true,
                        createdBy: 'system'
                    }
                },
                { upsert: true }
            );
        }
        defaultsEnsured = true;
    } catch (err) {
        console.warn('Announcement template seeding skipped:', err.message);
    }
};

export const listAnnouncementTemplates = async () => {
    await ensureDefaultAnnouncementTemplates();

    if (isMySQLConnected()) {
        const pool = getPool();
        const [rows] = await pool.query(
            `SELECT * FROM announcement_templates
             ORDER BY is_system ASC, updated_at DESC, name ASC`
        );
        return rows.map(mapMysqlRow);
    }

    const docs = await AnnouncementTemplate.find({})
        .sort({ isSystem: 1, updatedAt: -1, name: 1 })
        .lean();
    return docs.map(mapMongoDoc);
};

export const createAnnouncementTemplate = async (payload, adminEmail = 'admin') => {
    const id = `tpl-${generateId()}`;
    const name = String(payload.name || '').trim().slice(0, 140);
    const category = String(payload.category || 'Custom').trim().slice(0, 75) || 'Custom';
    const emailTheme = payload.emailTheme === 'dark-executive' ? 'dark-executive' : 'launch-orange';
    const subject = String(payload.subject || '').replace(/[\r\n]+/g, ' ').trim().slice(0, 195);
    const badgeText = String(payload.badgeText || 'NEW FEATURE LAUNCH').replace(/[\r\n]+/g, ' ').trim().slice(0, 75);
    const headline = String(payload.headline || '').replace(/[\r\n]+/g, ' ').trim().slice(0, 210);
    const message = String(payload.message || '').trim().slice(0, 6000);
    const highlightsTitle = String(payload.highlightsTitle || "What's New on CS Corporation").replace(/[\r\n]+/g, ' ').trim().slice(0, 115);
    const highlightsText = String(payload.highlightsText || '').trim().slice(0, 4000);
    const ctaLabel = String(payload.ctaLabel || 'Explore Now').trim().slice(0, 75);
    const ctaUrl = String(payload.ctaUrl || 'https://cscorp.in').trim().slice(0, 480);

    if (!name || !subject || !headline || !message) {
        const err = new Error('Template name, subject, headline, and message are required.');
        err.statusCode = 400;
        throw err;
    }

    const nowIso = new Date().toISOString();

    if (isMySQLConnected()) {
        const pool = getPool();
        const nowSql = toMysqlDateTime(nowIso);
        await pool.query(
            `INSERT INTO announcement_templates
                (id, name, category, email_theme, subject, badge_text, headline, message, highlights_title, highlights_text, cta_label, cta_url, is_system, created_by, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)`,
            [
                id, name, category, emailTheme, subject, badgeText, headline,
                message, highlightsTitle, highlightsText, ctaLabel, ctaUrl,
                String(adminEmail || 'admin').slice(0, 190), nowSql, nowSql
            ]
        );
        return {
            id, name, category, emailTheme, subject, badgeText, headline,
            message, highlightsTitle, highlightsText, ctaLabel, ctaUrl,
            isSystem: false, createdBy: adminEmail, createdAt: nowIso, updatedAt: nowIso
        };
    }

    const created = await AnnouncementTemplate.create({
        templateId: id,
        name,
        category,
        emailTheme,
        subject,
        badgeText,
        headline,
        message,
        highlightsTitle,
        highlightsText,
        ctaLabel,
        ctaUrl,
        isSystem: false,
        createdBy: adminEmail
    });
    return mapMongoDoc(created.toObject());
};

export const updateAnnouncementTemplate = async (id, payload) => {
    const cleanId = String(id || '').trim().slice(0, 80);
    const name = String(payload.name || '').trim().slice(0, 140);
    const category = String(payload.category || 'General').trim().slice(0, 75) || 'General';
    const emailTheme = payload.emailTheme === 'dark-executive' ? 'dark-executive' : 'launch-orange';
    const subject = String(payload.subject || '').replace(/[\r\n]+/g, ' ').trim().slice(0, 195);
    const badgeText = String(payload.badgeText || 'NEW FEATURE LAUNCH').replace(/[\r\n]+/g, ' ').trim().slice(0, 75);
    const headline = String(payload.headline || '').replace(/[\r\n]+/g, ' ').trim().slice(0, 210);
    const message = String(payload.message || '').trim().slice(0, 6000);
    const highlightsTitle = String(payload.highlightsTitle || "What's New on CS Corporation").replace(/[\r\n]+/g, ' ').trim().slice(0, 115);
    const highlightsText = String(payload.highlightsText || '').trim().slice(0, 4000);
    const ctaLabel = String(payload.ctaLabel || 'Explore Now').trim().slice(0, 75);
    const ctaUrl = String(payload.ctaUrl || 'https://cscorp.in').trim().slice(0, 480);

    if (!cleanId || !name || !subject || !headline || !message) {
        const err = new Error('Template name, subject, headline, and message are required.');
        err.statusCode = 400;
        throw err;
    }

    const nowIso = new Date().toISOString();

    if (isMySQLConnected()) {
        const pool = getPool();
        const [result] = await pool.query(
            `UPDATE announcement_templates
             SET name = ?, category = ?, email_theme = ?, subject = ?, badge_text = ?, headline = ?, message = ?, highlights_title = ?, highlights_text = ?, cta_label = ?, cta_url = ?, updated_at = ?
             WHERE id = ?`,
            [
                name, category, emailTheme, subject, badgeText, headline,
                message, highlightsTitle, highlightsText, ctaLabel, ctaUrl,
                toMysqlDateTime(nowIso), cleanId
            ]
        );
        if (result.affectedRows === 0) {
            const err = new Error('Announcement template not found.');
            err.statusCode = 404;
            throw err;
        }
        const [rows] = await pool.query('SELECT * FROM announcement_templates WHERE id = ? LIMIT 1', [cleanId]);
        return rows[0] ? mapMysqlRow(rows[0]) : null;
    }

    const updated = await AnnouncementTemplate.findOneAndUpdate(
        { templateId: cleanId },
        {
            $set: {
                name, category, emailTheme, subject, badgeText, headline,
                message, highlightsTitle, highlightsText, ctaLabel, ctaUrl
            }
        },
        { new: true }
    ).lean();

    if (!updated) {
        const err = new Error('Announcement template not found.');
        err.statusCode = 404;
        throw err;
    }
    return mapMongoDoc(updated);
};

export const deleteAnnouncementTemplate = async (id) => {
    const cleanId = String(id || '').trim().slice(0, 80);
    if (!cleanId) return false;

    if (isMySQLConnected()) {
        const pool = getPool();
        const [result] = await pool.query('DELETE FROM announcement_templates WHERE id = ?', [cleanId]);
        return result.affectedRows > 0;
    }

    const res = await AnnouncementTemplate.deleteOne({ templateId: cleanId });
    return res.deletedCount > 0;
};
