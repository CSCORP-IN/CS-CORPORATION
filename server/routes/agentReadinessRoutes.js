import express from 'express';
import { listArticles } from '../db/contentRepository.js';

const SITE_ORIGIN = 'https://cscorp.in';

export const AGENT_LINK_HEADER = [
    `<${SITE_ORIGIN}/llms.txt>; rel="describedby"; type="text/plain"`,
    `<${SITE_ORIGIN}/sitemap.xml>; rel="sitemap"; type="application/xml"`,
    `<${SITE_ORIGIN}/.well-known/mcp/server-card.json>; rel="service-desc"; type="application/json"`,
    `<${SITE_ORIGIN}/>; rel="alternate"; type="text/markdown"`
].join(', ');

export const attachAgentLinkHeaders = (res) => {
    res.setHeader('Link', AGENT_LINK_HEADER);
    res.vary('Accept');
};

/**
 * Returns true when the client explicitly asks for Markdown (e.g. Accept: text/markdown).
 */
export const prefersMarkdown = (req) => {
    const accept = String(req.headers.accept || '').toLowerCase();
    if (!accept.includes('text/markdown')) return false;
    // If client explicitly prefers text/html with higher quality than text/markdown, honor HTML
    const mdIdx = accept.indexOf('text/markdown');
    const htmlIdx = accept.indexOf('text/html');
    if (htmlIdx !== -1 && htmlIdx < mdIdx && !accept.includes('text/markdown;q=1')) {
        return false;
    }
    return true;
};

/**
 * Strict allowlist of real React SPA routes so missing URLs return a genuine HTTP 404.
 */
const EXACT_SPA_ROUTES = new Set([
    '/',
    '/dashboard',
    '/guest',
    '/chaudhary-and-sons',
    '/about',
    '/contact',
    '/ankit-chaudhary',
    '/ankit',
    '/anant-chaudhary',
    '/anant',
    '/docs',
    '/courses',
    '/connect',
    '/articles',
    '/resume',
    '/post',
    '/admin',
    '/login',
    '/profile',
    '/thankyou',
    '/thank-you',
    '/khatakit',
    '/cslocker',
    '/store',
    '/cv-builder',
    '/cvbuilder',
    '/privacy-policy',
    '/privacy',
    '/terms'
]);

const DYNAMIC_SPA_PATTERNS = [
    /^\/articles\/[a-zA-Z0-9_-]+\/?$/,
    /^\/admin\/edit\/[a-zA-Z0-9_-]+\/?$/
];

export const isKnownSpaRoute = (rawPath) => {
    const cleanPath = (String(rawPath || '/').replace(/\/+$/, '') || '/').toLowerCase();
    if (EXACT_SPA_ROUTES.has(cleanPath)) return true;
    return DYNAMIC_SPA_PATTERNS.some((rx) => rx.test(cleanPath));
};

const LLMS_TXT_CONTENT = `# CS Corporation (Chaudhary & Sons) — cscorp.in

> CS Corporation (Chaudhary & Sons Corporation) is an enterprise architecture, IBM Maximo EAM / MAS 8 & 9 advisory, technical education, and digital productivity ecosystem founded by Ankit Chaudhary.

## Core Pages

- [Home & Enterprise Overview](https://cscorp.in/): Official portal for CS Corporation (Chaudhary & Sons) and its digital platforms.
- [About Chaudhary & Sons](https://cscorp.in/about): Parent enterprise holding overview, leadership, mission, and strategic advisory.
- [Ankit Chaudhary — Maximo EAM & Architecture](https://cscorp.in/ankit-chaudhary): IBM Maximo 7.6 / MAS 8 & 9 architecture portfolio, consulting background, and engineering showcase.
- [Anant Chaudhary — Supply Chain & Logistics](https://cscorp.in/anant-chaudhary): Supply chain distribution, operations leadership, and regional logistics advisory.
- [Contact CS Corporation](https://cscorp.in/contact): Direct enterprise inquiries, consulting requests, and support via support@cscorp.in.

## Documentation, Learning & Knowledge Base

- [ChaudharyDocs](https://cscorp.in/docs): Comprehensive IBM Maximo EAM, MAS 8/9, MAF, MIF REST/JSON, automation script, and deployment documentation.
- [ChaudharyConnect Courses](https://cscorp.in/courses): Live IBM Maximo bootcamps, hands-on architectural training modules, and certification mentorship.
- [ChaudharyArticles](https://cscorp.in/articles): Peer-reviewed technical publications, engineering deep dives, and community articles.
- [Resume & Credentials](https://cscorp.in/resume): Detailed professional experience and enterprise delivery track record.

## Digital Products (Authenticated Members)

- [Chaudhary KhataKit](https://cscorp.in/khatakit): Personal finance, credit card EMI, monthly fixed expense, and SIP portfolio manager.
- [Chaudhary CS Locker](https://cscorp.in/cslocker): Centralized private document vault for personal KYC, tax, academic, and property files.

## Legal & Policies

- [Privacy Policy](https://cscorp.in/privacy-policy): Data collection, storage, security practices, and user privacy rights.
- [Terms of Service](https://cscorp.in/terms): Platform usage guidelines, intellectual property, and service terms.

## Machine-Readable Discovery

- [Sitemap XML](https://cscorp.in/sitemap.xml): Canonical list of indexable pages on cscorp.in.
- [MCP Server Card](https://cscorp.in/.well-known/mcp/server-card.json): Model Context Protocol server metadata (SEP-1649).
- [Public Articles JSON API](https://cscorp.in/api/articles): Approved technical articles feed in JSON format.
- [Contact Email](mailto:support@cscorp.in): Direct machine-readable support and inquiry address.
`;

const MARKDOWN_PAGES = {
    '/': `# CS Corporation (Chaudhary & Sons)

> Foundational enterprise holding, IBM Maximo EAM / MAS architecture advisory, technical documentation, live bootcamps, and digital ecosystems at [cscorp.in](https://cscorp.in/).

## About CS Corporation

CS Corporation (Chaudhary & Sons Corporation) builds enterprise software architectures, technical knowledge hubs, and personal productivity tools. Led by **Ankit Chaudhary** (Enterprise Asset Management & Full-Stack Architect) and **Anant Chaudhary** (Supply Chain & Logistics), the platform serves engineers, learners, and enterprise teams worldwide.

## Key Platforms & Resources

- **[ChaudharyDocs](https://cscorp.in/docs)** — Production-ready IBM Maximo 7.6, MAS 8/9, Maximo Application Framework (MAF), MIF REST APIs, and automation script documentation.
- **[ChaudharyConnect](https://cscorp.in/courses)** — Live IBM Maximo bootcamps, hands-on modules, and architectural mentorship.
- **[ChaudharyArticles](https://cscorp.in/articles)** — Technical engineering articles, case studies, and contributor publications.
- **[About Chaudhary & Sons](https://cscorp.in/about)** — Company mission, enterprise verticals, and leadership profiles.
- **[Ankit Chaudhary](https://cscorp.in/ankit-chaudhary)** — EAM architecture portfolio & consulting profile.
- **[Anant Chaudhary](https://cscorp.in/anant-chaudhary)** — Supply chain & logistics leadership profile.
- **[Chaudhary KhataKit](https://cscorp.in/khatakit)** — Card-wise EMIs, monthly fixed expenses, and SIP portfolio tracking for registered members.
- **[Chaudhary CS Locker](https://cscorp.in/cslocker)** — Secure personal document vault for registered members.

## Contact & Legal

- **Email:** [support@cscorp.in](mailto:support@cscorp.in)
- **Contact Page:** [https://cscorp.in/contact](https://cscorp.in/contact)
- **Privacy Policy:** [https://cscorp.in/privacy-policy](https://cscorp.in/privacy-policy)
- **Terms of Service:** [https://cscorp.in/terms](https://cscorp.in/terms)
- **GitHub:** [https://github.com/CSCORP-IN](https://github.com/CSCORP-IN)
- **LLMs Directory:** [https://cscorp.in/llms.txt](https://cscorp.in/llms.txt)
`,
    '/about': `# About CS Corporation (Chaudhary & Sons)

CS Corporation (Chaudhary & Sons Corporation) operates at [cscorp.in](https://cscorp.in/) as a foundational holding and technology ecosystem spanning IBM Maximo EAM / MAS architecture consulting, developer documentation (**ChaudharyDocs**), live technical mentorship (**ChaudharyConnect**), and personal digital tools (**KhataKit** and **CS Locker**).

- **Website:** https://cscorp.in/about
- **Contact:** [support@cscorp.in](mailto:support@cscorp.in)
- **Privacy Policy:** https://cscorp.in/privacy-policy
- **Terms of Service:** https://cscorp.in/terms
`,
    '/contact': `# Contact CS Corporation (Chaudhary & Sons)

Reach out for enterprise IBM Maximo / MAS consulting, training enrollments, or support:

- **Support & Inquiries Email:** [support@cscorp.in](mailto:support@cscorp.in)
- **Interactive Contact Form:** https://cscorp.in/contact
- **Contact API Endpoint:** \`POST https://cscorp.in/api/contact\` (fields: \`name\`, \`email\`, \`subject\`, \`message\`)
`,
    '/docs': `# ChaudharyDocs — IBM Maximo & MAS Architecture Documentation

Browse complete technical playbooks, MIF REST integration guides, Maximo Application Framework (MAF) deep dives, automation scripts, and troubleshooting references at [https://cscorp.in/docs](https://cscorp.in/docs).
`,
    '/courses': `# ChaudharyConnect — Live IBM Maximo Bootcamps & Training

Explore structured live training modules, enterprise architecture bundles, and hands-on mentorship programs at [https://cscorp.in/courses](https://cscorp.in/courses).
`,
    '/articles': `# ChaudharyArticles — Technical Engineering Publications

Read approved engineering articles and architecture guides at [https://cscorp.in/articles](https://cscorp.in/articles) or fetch JSON via \`GET https://cscorp.in/api/articles\`.
`,
    '/privacy-policy': `# Privacy Policy — CS Corporation (cscorp.in)

CS Corporation respects user privacy. Account data is authenticated with signed JWT tokens, passwords are encrypted using bcrypt, and private CS Locker documents are restricted exclusively to the authenticated owner. Read the full policy at [https://cscorp.in/privacy-policy](https://cscorp.in/privacy-policy) or email [support@cscorp.in](mailto:support@cscorp.in).
`,
    '/terms': `# Terms of Service — CS Corporation (cscorp.in)

By accessing cscorp.in, ChaudharyDocs, ChaudharyConnect, KhataKit, or CS Locker, you agree to use the platform lawfully and respect CS Corporation's intellectual property and privacy policies. Full legal & privacy details are available at [https://cscorp.in/terms](https://cscorp.in/terms) and [https://cscorp.in/privacy-policy](https://cscorp.in/privacy-policy). Contact: [support@cscorp.in](mailto:support@cscorp.in).
`
};

export const sendMarkdownForPath = (req, res) => {
    const cleanPath = (String(req.path || '/').replace(/\/+$/, '') || '/').toLowerCase();
    const md = MARKDOWN_PAGES[cleanPath] || MARKDOWN_PAGES['/'];
    attachAgentLinkHeaders(res);
    res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
    return res.status(200).send(md);
};

export const sendNotFoundResponse = (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (req.path.startsWith('/api') || (req.headers.accept && req.headers.accept.includes('application/json') && !req.headers.accept.includes('text/html'))) {
        return res.status(404).json({
            success: false,
            error: 'Not Found',
            message: `Resource '${req.path}' does not exist.`
        });
    }
    if (prefersMarkdown(req)) {
        res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
        return res.status(404).send(`# 404 — Page Not Found\n\nThe requested page \`${req.path}\` does not exist on [cscorp.in](https://cscorp.in/).\n\nSee [llms.txt](https://cscorp.in/llms.txt) or [sitemap.xml](https://cscorp.in/sitemap.xml) for valid pages.\n`);
    }
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.status(404).send(`<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>404 Page Not Found | CS Corporation (cscorp.in)</title>
  <meta name="robots" content="noindex" />
</head>
<body style="font-family: system-ui, -apple-system, sans-serif; max-width: 640px; margin: 80px auto; padding: 24px; color: #09090b;">
  <h1 style="font-size: 2rem; margin-bottom: 12px;">404 — Page Not Found</h1>
  <p style="color: #52525b; line-height: 1.6;">The page you requested could not be found on <strong>cscorp.in</strong>.</p>
  <p style="margin-top: 24px;">
    <a href="/" style="color: #ea580c; font-weight: 700; text-decoration: none;">Return to CS Corporation Home</a> ·
    <a href="/docs" style="color: #ea580c; font-weight: 700; text-decoration: none;">ChaudharyDocs</a> ·
    <a href="/contact" style="color: #ea580c; font-weight: 700; text-decoration: none;">Contact</a>
  </p>
</body>
</html>`);
};

const router = express.Router();

// 1. SEP-1649 MCP Server Card (/.well-known/mcp/server-card.json)
router.get('/.well-known/mcp/server-card.json', (req, res) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.status(200).json({
        name: 'cscorp-in',
        version: '1.0.0',
        endpoint: `${SITE_ORIGIN}/api`,
        protocolVersion: '2025-06-18',
        serverInfo: {
            name: 'cscorp-in',
            title: 'CS Corporation (Chaudhary & Sons)',
            version: '1.0.0',
            description: 'Official knowledge base, IBM Maximo / MAS architecture docs, training courses, and contact API for CS Corporation (cscorp.in).'
        },
        transport: {
            type: 'streamable-http',
            endpoint: `${SITE_ORIGIN}/api`
        },
        capabilities: {
            resources: {
                subscribe: false,
                listChanged: false
            },
            tools: {
                listChanged: false
            }
        },
        resources: [
            {
                uri: `${SITE_ORIGIN}/llms.txt`,
                name: 'llms.txt',
                description: 'AI agent index of cscorp.in pages and documentation',
                mimeType: 'text/plain'
            },
            {
                uri: `${SITE_ORIGIN}/sitemap.xml`,
                name: 'sitemap.xml',
                description: 'XML sitemap of public cscorp.in URLs',
                mimeType: 'application/xml'
            },
            {
                uri: `${SITE_ORIGIN}/api/articles`,
                name: 'ChaudharyArticles',
                description: 'Approved technical publications JSON feed',
                mimeType: 'application/json'
            }
        ],
        contact: {
            email: 'support@cscorp.in',
            url: `${SITE_ORIGIN}/contact`
        }
    });
});

// 2. robots.txt with Sitemap + Content-Signal directives
router.get('/robots.txt', (req, res) => {
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.status(200).send(
`User-agent: *
Allow: /
Disallow: /admin
Disallow: /api/users
Disallow: /api/khatakit
Disallow: /api/cslocker

Content-Signal: search=yes, ai-input=yes, ai-train=no
Sitemap: ${SITE_ORIGIN}/sitemap.xml
`
    );
});

// 3. Well-formed llms.txt (plain text, never HTML)
router.get('/llms.txt', (req, res) => {
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.status(200).send(LLMS_TXT_CONTENT);
});

// 4. Dynamic XML sitemap (/sitemap.xml)
router.get('/sitemap.xml', async (req, res) => {
    const today = new Date().toISOString().slice(0, 10);
    const staticUrls = [
        { loc: `${SITE_ORIGIN}/`, changefreq: 'weekly', priority: '1.0' },
        { loc: `${SITE_ORIGIN}/about`, changefreq: 'monthly', priority: '0.9' },
        { loc: `${SITE_ORIGIN}/chaudhary-and-sons`, changefreq: 'monthly', priority: '0.9' },
        { loc: `${SITE_ORIGIN}/docs`, changefreq: 'weekly', priority: '0.9' },
        { loc: `${SITE_ORIGIN}/courses`, changefreq: 'weekly', priority: '0.9' },
        { loc: `${SITE_ORIGIN}/articles`, changefreq: 'daily', priority: '0.9' },
        { loc: `${SITE_ORIGIN}/ankit-chaudhary`, changefreq: 'monthly', priority: '0.8' },
        { loc: `${SITE_ORIGIN}/anant-chaudhary`, changefreq: 'monthly', priority: '0.8' },
        { loc: `${SITE_ORIGIN}/resume`, changefreq: 'monthly', priority: '0.7' },
        { loc: `${SITE_ORIGIN}/contact`, changefreq: 'monthly', priority: '0.8' },
        { loc: `${SITE_ORIGIN}/privacy-policy`, changefreq: 'yearly', priority: '0.5' },
        { loc: `${SITE_ORIGIN}/terms`, changefreq: 'yearly', priority: '0.5' }
    ];

    let articleUrls = [];
    try {
        const allArticles = await listArticles();
        articleUrls = (allArticles || [])
            .filter((a) => a && a.status === 'approved' && (a.id || a._id))
            .map((a) => ({
                loc: `${SITE_ORIGIN}/articles/${encodeURIComponent(String(a.id || a._id))}`,
                lastmod: a.updatedAt ? new Date(a.updatedAt).toISOString().slice(0, 10) : today,
                changefreq: 'monthly',
                priority: '0.7'
            }));
    } catch {}

    const allUrls = [...staticUrls, ...articleUrls];
    const xmlEntries = allUrls.map((u) => `  <url>
    <loc>${u.loc}</loc>
    <lastmod>${u.lastmod || today}</lastmod>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`).join('\n');

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${xmlEntries}
</urlset>
`;

    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.status(200).send(xml);
});

export default router;
