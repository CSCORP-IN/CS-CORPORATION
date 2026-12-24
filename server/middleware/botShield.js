import rateLimit from 'express-rate-limit';

// ============================================================================
// CS CORP SMART ANTI-BOT SHIELD + AUTO-BAN + CLOUDFLARE TURNSTILE VERIFIER
// ============================================================================

const BAN_DURATION_TRAP_MS = 2 * 60 * 60 * 1000;       // 2 hours for hitting exploit/trap paths
const BAN_DURATION_404_FLOOD_MS = 60 * 60 * 1000;      // 1 hour for 404 directory brute-forcing
const NOT_FOUND_WINDOW_MS = 60 * 1000;                 // 1-minute sliding window
const NOT_FOUND_STRIKE_LIMIT = 8;                      // 8+ 404s in 60s => temp-ban
const MAX_TRACKED_IPS = 5000;

// In-memory IP ban & 404 strike tables (memory-bounded, auto-pruned)
const bannedIps = new Map();       // ip -> { expiresAt, reason, hits }
const notFoundStrikes = new Map(); // ip -> { count, resetAt }

let stats = {
    startedAt: new Date().toISOString(),
    blockedByBan: 0,
    blockedByBadUa: 0,
    blockedByTrapPath: 0,
    blockedByHoneypot: 0,
    blockedByTurnstile: 0
};

// Periodic cleanup every 10 minutes (.unref() so it never blocks Node shutdown)
setInterval(() => {
    const now = Date.now();
    for (const [ip, entry] of bannedIps.entries()) {
        if (entry.expiresAt <= now) bannedIps.delete(ip);
    }
    for (const [ip, entry] of notFoundStrikes.entries()) {
        if (entry.resetAt <= now) notFoundStrikes.delete(ip);
    }
}, 10 * 60 * 1000).unref();

export const getClientIp = (req) => {
    const raw = String(req.ip || req.socket?.remoteAddress || '').trim();
    return raw.startsWith('::ffff:') ? raw.slice(7) : raw;
};

// Trusted crawlers, monitoring, SSL/Hostinger verification & native app (never blocked/banned)
const TRUSTED_UA_REGEX = /(Googlebot|Google-InspectionTool|PlayStore-Google|Bingbot|DuckDuckBot|Applebot|UptimeRobot|Let's Encrypt|CSCorpNativeApp)/i;

const TRUSTED_PATH_PREFIXES = [
    '/.well-known/acme-challenge/',
    '/.well-known/hostinger-challenge/',
    '/.well-known/mcp/',
    '/llms.txt',
    '/robots.txt',
    '/sitemap.xml'
];

export const isTrustedRequest = (req) => {
    const ip = getClientIp(req);
    if (!ip || ip === '127.0.0.1' || ip === '::1' || ip === 'localhost') return true;
    const p = String(req.path || '').toLowerCase();
    if (TRUSTED_PATH_PREFIXES.some((prefix) => p === prefix || p.startsWith(prefix))) {
        return true;
    }
    const ua = String(req.headers['user-agent'] || '');
    if (TRUSTED_UA_REGEX.test(ua)) return true;
    return false;
};

// Known vulnerability scanners, exploit bots, and spoofed WordPress/Jetpack probes
const MALICIOUS_UA_PATTERNS = [
    /l9scan/i,
    /sqlmap/i,
    /nikto/i,
    /nmap/i,
    /masscan/i,
    /zgrab/i,
    /nuclei/i,
    /acunetix/i,
    /nessus/i,
    /openvas/i,
    /gobuster/i,
    /dirbuster/i,
    /\bdirb\b/i,
    /\bffuf\b/i,
    /feroxbuster/i,
    /wpscan/i,
    /joomscan/i,
    /havij/i,
    /w3af/i,
    /skipfish/i,
    /arachni/i,
    /metasploit/i,
    /DefaultsExposed/i,
    /CMS-Checker/i,
    /FaviconHash-API/i,
    /WordPress\.com/i,
    /Jetpack\//i,
    /Jetpack by WordPress/i,
    /^https?:\/\//i // Bot sending target URL inside User-Agent header
];

// Exploit / WordPress / Backup / Config / Literal-Route-Scraper Trap Paths
const TRAP_PATH_PATTERNS = [
    /^\/wp-(admin|login|content|includes|json|cron|signup|trackback)/i,
    /^\/(wordpress|wp|xmlrpc\.php|wp-config|wlwmanifest\.xml)(\/|$)/i,
    /\.(php|phtml|phar|asp|aspx|jsp|cgi|pl|sh|bak|sql|env|ini|log|swp|old)(\/|$)/i,
    /^\/(\.env|\.git|\.svn|\.hg|\.htaccess|\.htpasswd|\.DS_Store|docker-compose|composer\.(json|lock)|package-lock\.json)/i,
    /^\/(phpmyadmin|pma|adminer|dbadmin|mysql|cgi-bin|actuator|swagger|vendor\/phpunit|webshell|shell|eval-stdin)/i,
    /^\/(backup|backups|old|bk|bc|dump|db_backup|site-backup|new|main|home|staging|test-wp)(\/|$)/i,
    /\/:[a-zA-Z_][a-zA-Z0-9_]*/ // Automated JS bundle route scraper hitting literal "/:id"
];

const banIp = (ip, durationMs, reason) => {
    if (!ip || ip === '127.0.0.1' || ip === '::1') return;
    if (bannedIps.size >= MAX_TRACKED_IPS) {
        const oldestKey = bannedIps.keys().next().value;
        if (oldestKey) bannedIps.delete(oldestKey);
    }
    const existing = bannedIps.get(ip);
    bannedIps.set(ip, {
        expiresAt: Date.now() + durationMs,
        reason,
        hits: (existing?.hits || 0) + 1
    });
};

const sendBlockedResponse = (req, res, reason = 'Access denied by anti-bot protection.') => {
    res.setHeader('Cache-Control', 'no-store');
    if (req.path.startsWith('/api') || (req.headers.accept && req.headers.accept.includes('application/json'))) {
        return res.status(403).json({ success: false, message: reason });
    }
    return res.status(403).type('text/plain').send('403 Forbidden');
};

/**
 * Primary Express anti-bot shield middleware (mount right after helmet/cors).
 */
export const botShieldMiddleware = (req, res, next) => {
    if (isTrustedRequest(req)) return next();

    const ip = getClientIp(req);
    const now = Date.now();

    // 1. Check active temp-ban table
    const banEntry = bannedIps.get(ip);
    if (banEntry) {
        if (banEntry.expiresAt > now) {
            banEntry.hits += 1;
            stats.blockedByBan += 1;
            return sendBlockedResponse(req, res);
        }
        bannedIps.delete(ip);
    }

    // 2. Check known malicious scanner / exploit User-Agents
    const ua = String(req.headers['user-agent'] || '').trim();
    if (ua && MALICIOUS_UA_PATTERNS.some((rx) => rx.test(ua))) {
        stats.blockedByBadUa += 1;
        banIp(ip, BAN_DURATION_TRAP_MS, `malicious_ua:${ua.slice(0, 40)}`);
        return sendBlockedResponse(req, res);
    }

    // 3. Check exploit / scanner trap paths (auto-temp-ban immediately)
    const cleanPath = String(req.path || '/');
    if (TRAP_PATH_PATTERNS.some((rx) => rx.test(cleanPath))) {
        stats.blockedByTrapPath += 1;
        banIp(ip, BAN_DURATION_TRAP_MS, `trap_path:${cleanPath.slice(0, 50)}`);
        return sendBlockedResponse(req, res);
    }

    return next();
};

/**
 * Tracks 404 probes per IP; auto-temp-bans IPs doing rapid directory brute-forcing.
 */
const BENIGN_404_PATHS = new Set([
    '/favicon.ico',
    '/apple-touch-icon.png',
    '/apple-touch-icon-precomposed.png',
    '/browserconfig.xml'
]);

export const recordNotFoundStrike = (req) => {
    if (isTrustedRequest(req)) return;
    const p = String(req.path || '').toLowerCase();
    if (BENIGN_404_PATHS.has(p)) return;

    const ip = getClientIp(req);
    if (!ip) return;

    const now = Date.now();
    const existing = notFoundStrikes.get(ip);
    if (!existing || existing.resetAt <= now) {
        if (notFoundStrikes.size >= MAX_TRACKED_IPS) {
            const oldestKey = notFoundStrikes.keys().next().value;
            if (oldestKey) notFoundStrikes.delete(oldestKey);
        }
        notFoundStrikes.set(ip, { count: 1, resetAt: now + NOT_FOUND_WINDOW_MS });
        return;
    }

    existing.count += 1;
    if (existing.count >= NOT_FOUND_STRIKE_LIMIT) {
        notFoundStrikes.delete(ip);
        banIp(ip, BAN_DURATION_404_FLOOD_MS, '404_directory_scan');
    }
};

/**
 * Burst rate limiter for HTML/SPA page routes (stops fast scrapers like 48 reqs in 3s
 * while skipping static assets, APIs with their own limiters, and trusted crawlers/apps).
 */
export const pageBurstRateLimiter = rateLimit({
    windowMs: 60 * 1000, // 1 minute
    limit: 60,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skip: (req) => {
        if (isTrustedRequest(req)) return true;
        const p = String(req.path || '').toLowerCase();
        if (
            p.startsWith('/assets/') ||
            p.startsWith('/uploads/') ||
            p.startsWith('/api/') ||
            p.startsWith('/khatakit') ||
            p.startsWith('/cslocker') ||
            p === '/sw.js' ||
            p === '/manifest.json' ||
            p === '/appicon.png' ||
            p === '/favicon.ico'
        ) {
            return true;
        }
        return false;
    },
    message: 'Too many requests. Please slow down and try again shortly.'
});

/**
 * Invisible honeypot check for public/auth POST endpoints.
 * Real humans never fill hidden trap fields (`website_url` / `_hp_field`).
 */
export const rejectBotHoneypot = (req, res, next) => {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const hpVal = body.website_url || body._hp_field || body.company_website_hp;
    if (typeof hpVal === 'string' && hpVal.trim().length > 0) {
        stats.blockedByHoneypot += 1;
        banIp(getClientIp(req), BAN_DURATION_TRAP_MS, 'form_honeypot_triggered');
        return res.status(403).json({
            success: false,
            message: 'Submission rejected by anti-bot verification.'
        });
    }
    return next();
};

// ============================================================================
// CLOUDFLARE TURNSTILE RUNTIME CONFIG & SERVER-SIDE VERIFICATION
// ============================================================================

export const getTurnstileSiteKey = () => String(process.env.TURNSTILE_SITE_KEY || '').trim();
export const getTurnstileSecretKey = () => String(process.env.TURNSTILE_SECRET_KEY || '').trim();
export const isTurnstileEnabled = () => Boolean(getTurnstileSiteKey() && getTurnstileSecretKey());

/**
 * Express middleware that verifies Cloudflare Turnstile token when BOTH
 * TURNSTILE_SITE_KEY and TURNSTILE_SECRET_KEY are configured in environment variables.
 * Gracefully no-ops when not yet configured so existing flows never break.
 */
export const verifyTurnstileMiddleware = async (req, res, next) => {
    if (!isTurnstileEnabled()) {
        return next();
    }

    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const token = String(
        body.turnstileToken ||
        body['cf-turnstile-response'] ||
        req.headers['x-turnstile-token'] ||
        ''
    ).trim();

    if (!token) {
        stats.blockedByTurnstile += 1;
        return res.status(400).json({
            success: false,
            turnstileRequired: true,
            message: 'Please complete the human verification check before submitting.'
        });
    }

    try {
        const formData = new URLSearchParams();
        formData.append('secret', getTurnstileSecretKey());
        formData.append('response', token);
        const ip = getClientIp(req);
        if (ip) formData.append('remoteip', ip);

        const verifyRes = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: formData.toString(),
            signal: AbortSignal.timeout(6000)
        });

        const verifyData = await verifyRes.json();
        if (verifyData && verifyData.success === true) {
            return next();
        }

        stats.blockedByTurnstile += 1;
        return res.status(403).json({
            success: false,
            turnstileFailed: true,
            message: 'Human verification failed or expired. Please retry the verification check.'
        });
    } catch (err) {
        console.error('Cloudflare Turnstile verification error:', err.message);
        return res.status(503).json({
            success: false,
            message: 'Verification service temporarily unreachable. Please try again in a moment.'
        });
    }
};

export const getBotShieldStats = () => ({
    activeTempBans: bannedIps.size,
    turnstileEnabled: isTurnstileEnabled(),
    ...stats
});
