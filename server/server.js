import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import crypto from 'crypto';
import { existsSync, mkdirSync, writeFileSync } from 'fs';
import path from 'path';
import multer from 'multer';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import dns from 'dns';
import User from './models/User.js';
import khatakitRoutes from './routes/khatakitRoutes.js';
import cslockerRoutes from './routes/cslockerRoutes.js';
import storeRoutes from './routes/storeRoutes.js';
import cvBuilderRoutes from './routes/cvBuilderRoutes.js';
import agentReadinessRoutes, {
    attachAgentLinkHeaders,
    prefersMarkdown,
    sendMarkdownForPath,
    isKnownSpaRoute,
    sendNotFoundResponse
} from './routes/agentReadinessRoutes.js';
import { sendOTPEmail, sendPasswordResetOTPEmail, sendContactEmail, sendEnquiryEmail } from './utils/emailService.js';
import { initMySQL, isMySQLConnected, getMySQLStatus } from './db/mysql.js';
import { runMongoToMysqlMigrationIfNeeded, getMigrationStatus } from './db/mongoToMysqlMigration.js';
import { signAuthToken, requireAuth, requireAdmin, isRequestFromAdmin } from './middleware/auth.js';
import {
    botShieldMiddleware,
    pageBurstRateLimiter,
    recordNotFoundStrike,
    rejectBotHoneypot,
    verifyTurnstileMiddleware,
    getTurnstileSiteKey,
    isTurnstileEnabled,
    getBotShieldStats
} from './middleware/botShield.js';
import {
    findUserByEmail,
    findUserById,
    findUserByLoginIdentifier,
    findUserForPasswordReset,
    findDuplicateUser,
    listAllUsersSafe,
    createUser,
    updateUserById,
    updateUserByEmail,
    deleteUserById,
    verifyPassword,
    toSafeUser,
    ensureDefaultAdminAccount
} from './db/userRepository.js';
import {
    listArticles,
    listArticlesForUser,
    createArticle,
    updateArticleById,
    deleteArticleById,
    listEnquiries,
    listEnquiriesByEmail,
    createEnquiry,
    updateEnquiryById,
    deleteEnquiryById,
    listThankYouWishes,
    createThankYouWish
} from './db/contentRepository.js';
import { enforcePrivatePaymentProofs } from './db/storeRepository.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '.env') });
dotenv.config();

// Ensure reliable Atlas DNS resolution
try {
    dns.setServers(['8.8.8.8', '1.1.1.1']);
} catch (e) {}

const CLIENT_DIST_DIR = path.resolve(__dirname, '..', 'client', 'dist');
const CLIENT_INDEX_HTML = path.join(CLIENT_DIST_DIR, 'index.html');

const isBrowserNavigation = (req) =>
    req.method === 'GET' &&
    !req.headers['x-user-id'] &&
    typeof req.headers.accept === 'string' &&
    req.headers.accept.includes('text/html') &&
    !req.headers.accept.startsWith('application/json');

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');

const PORT = process.env.PORT || 5000;
const MONGODB_URI = process.env.MONGODB_URI;

// Security HTTP headers with tailored Content-Security-Policy (blocks clickjacking, <object>, untrusted scripts)
app.use(helmet({
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            scriptSrc: ["'self'", "'unsafe-inline'", 'https://challenges.cloudflare.com'],
            styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com', 'https://cdnjs.cloudflare.com'],
            fontSrc: ["'self'", 'data:', 'https://fonts.gstatic.com', 'https://cdnjs.cloudflare.com'],
            imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
            connectSrc: ["'self'", 'https://cscorp.in', 'https://*.cscorp.in', 'https://challenges.cloudflare.com'],
            frameSrc: ["'self'", 'blob:', 'https://challenges.cloudflare.com'],
            workerSrc: ["'self'", 'blob:'],
            objectSrc: ["'none'"],
            baseUri: ["'self'"],
            formAction: ["'self'"],
            frameAncestors: ["'none'"]
        }
    },
    crossOriginResourcePolicy: { policy: 'cross-origin' }
}));

// Strict CORS configuration allowing cscorp.in, *.cscorp.in, FRONTEND_URL, and local dev (no wildcard third-party hosts)
const allowedOrigins = process.env.FRONTEND_URL
    ? process.env.FRONTEND_URL.split(',').map(url => url.trim().replace(/\/$/, ''))
    : [];

const isAllowedOrigin = (origin) => {
    if (!origin) return true; // Mobile WebView, server-to-server, curl
    if (origin.startsWith('http://localhost:') || origin.startsWith('http://127.0.0.1:')) return true;
    if (allowedOrigins.includes(origin)) return true;
    try {
        const { hostname, protocol } = new URL(origin);
        if (protocol !== 'https:' && protocol !== 'http:') return false;
        if (hostname === 'cscorp.in' || hostname.endsWith('.cscorp.in')) return true;
    } catch {
        return false;
    }
    return false;
};

const corsOptions = {
    origin: (origin, callback) => {
        if (isAllowedOrigin(origin)) {
            return callback(null, true);
        }
        return callback(new Error('Origin not allowed by CORS policy'));
    },
    credentials: true,
    methods: ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'X-User-Id']
};
app.use(cors(corsOptions));
app.use(express.json({ limit: '2mb' }));

// Smart Anti-Bot Shield (bad scanner UAs, exploit trap paths, auto-temp-ban, burst scraper limiter)
app.use(botShieldMiddleware);
app.use(pageBurstRateLimiter);

// Rate Limiters (Brute-Force, Spam & DoS Protection — express-rate-limit v8+)
const globalApiRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    limit: 350,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { success: false, message: 'Too many requests from this IP. Please slow down and try again shortly.' }
});

app.use(['/api', '/khatakit', '/cslocker'], globalApiRateLimiter);

const authRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    limit: 25,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { success: false, message: 'Too many authentication attempts. Please try again after 15 minutes.' }
});

const otpVerifyRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    limit: 12,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { success: false, message: 'Too many OTP verification attempts. Please wait 15 minutes and request a new OTP.' }
});

const otpResendRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    limit: 5,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { success: false, message: 'Too many OTP resend requests. Please wait a few minutes.' }
});

const publicFormRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    limit: 15,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { success: false, message: 'Too many submissions. Please try again after a few minutes.' }
});

const thankYouReactLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 60,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { success: false, message: 'Too many reactions. Please try again in a few minutes.' }
});

const uploadRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 15,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { success: false, message: 'Too many file uploads. Please wait a few minutes before uploading more.' }
});

// Cryptographically secure 6-digit OTP generator + constant-time comparison + brute-force lockout tracker (max 5 failed attempts)
const generateSecureOtp = () => String(crypto.randomInt(100000, 1000000));
const isOtpEqual = (storedOtp, providedOtp) => {
    const a = Buffer.from(String(storedOtp || ''), 'utf8');
    const b = Buffer.from(String(providedOtp || '').trim(), 'utf8');
    if (a.length === 0 || a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
};
const sanitizeSafeSocialUrl = (raw) => {
    const val = String(raw || '').trim();
    if (!val) return '';
    try {
        const parsed = new URL(val);
        return (parsed.protocol === 'https:' || parsed.protocol === 'http:') ? val.slice(0, 500) : '';
    } catch {
        return '';
    }
};
const isValidEmail = (val) => {
    const clean = String(val || '').trim();
    return clean.length >= 5 && clean.length <= 191 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean);
};
const VALID_USER_ROLES = new Set(['user', 'contributor', 'moderator', 'admin']);
const VALID_USER_STATUSES = new Set(['active', 'pending', 'suspended', 'inactive']);
const MAX_OTP_ATTEMPTS = 5;

// DB-backed OTP failure counter (survives Node.js process restarts)
const recordOtpFailure = async (user) => {
    const attempts = (Number(user.otpAttempts) || 0) + 1;
    if (attempts >= MAX_OTP_ATTEMPTS) {
        await updateUserById(user.id, { otp: null, otpExpiry: null, otpAttempts: 0 });
        return true; // Locked & invalidated
    }
    await updateUserById(user.id, { otpAttempts: attempts });
    return false;
};

const clearOtpFailures = async (userId) => {
    if (!userId) return;
    try {
        await updateUserById(userId, { otpAttempts: 0 });
    } catch {}
};

// Health check endpoint (minimal info publicly; detailed DB/migration telemetry for verified Admins only)
app.get(['/health', '/api/health'], async (req, res) => {
    const basePayload = {
        status: 'ok',
        service: 'Chaudhary & Sons API',
        uptime: process.uptime(),
        timestamp: new Date().toISOString()
    };

    try {
        if (await isRequestFromAdmin(req)) {
            const mysqlStatus = getMySQLStatus();
            basePayload.databases = {
                primary: mysqlStatus.connected ? 'Hostinger MySQL (Users, KhataKit, Articles, Enquiries, Wishes)' : 'MongoDB',
                csLocker: 'MongoDB GridFS',
                mysql: {
                    configured: mysqlStatus.configured,
                    connected: mysqlStatus.connected
                },
                mongodb: {
                    connected: mongoose.connection.readyState === 1
                },
                migration: getMigrationStatus()
            };
            basePayload.botShield = getBotShieldStats();
        }
    } catch {}

    return res.status(200).json(basePayload);
});

// Public client security config (exposes only public Turnstile site key when Turnstile is active)
app.get('/api/security/config', (req, res) => {
    const enabled = isTurnstileEnabled();
    return res.status(200).json({
        success: true,
        turnstileEnabled: enabled,
        turnstileSiteKey: enabled ? getTurnstileSiteKey() : ''
    });
});

// Agent-readiness discovery endpoints (/.well-known/mcp/server-card.json, /robots.txt, /sitemap.xml, /llms.txt)
app.use(agentReadinessRoutes);

// Serve built React SPA static assets (index: false so '/' passes through Markdown negotiation & Link headers)
if (existsSync(CLIENT_DIST_DIR)) {
    app.use(express.static(CLIENT_DIST_DIR, { index: false }));
}

// Homepage: Markdown for Accept: text/markdown, JSON for explicit application/json, HTML + Link headers otherwise
app.get('/', (req, res) => {
    if (prefersMarkdown(req)) {
        return sendMarkdownForPath(req, res);
    }

    const accept = String(req.headers.accept || '').toLowerCase();
    const wantsJsonOnly =
        accept.includes('application/json') &&
        !accept.includes('text/html') &&
        !accept.includes('*/*');

    if (wantsJsonOnly || !existsSync(CLIENT_INDEX_HTML)) {
        attachAgentLinkHeaders(res);
        return res.status(200).json({
            status: 'ok',
            service: 'Chaudhary & Sons API',
            uptime: process.uptime(),
            timestamp: new Date().toISOString()
        });
    }

    attachAgentLinkHeaders(res);
    return res.sendFile(CLIENT_INDEX_HTML);
});

// Prevent browser page navigations to SPA routes from colliding with legacy non-/api aliases
app.use((req, res, next) => {
    if (
        existsSync(CLIENT_INDEX_HTML) &&
        isBrowserNavigation(req) &&
        ['/thankyou', '/khatakit', '/cslocker'].includes(req.path)
    ) {
        attachAgentLinkHeaders(res);
        return res.sendFile(CLIENT_INDEX_HTML);
    }
    return next();
});

// Logging middleware (redacts sensitive credentials & tokens)
app.use((req, res, next) => {
    const start = Date.now();
    res.on('finish', () => {
        const duration = Date.now() - start;
        const safeUrl = req.url.replace(/([?&](?:token|ft|pt)=)[^&]+/gi, '$1[REDACTED]');
        console.log(`${new Date().toISOString()} - ${req.method} ${safeUrl} [${res.statusCode}] - ${duration}ms`);
        if ((req.method === 'POST' || req.method === 'PUT') && req.body && typeof req.body === 'object') {
            const safeBody = { ...req.body };
            for (const key of [
                'password', 'newPassword', 'currentPassword', 'otp', 'token',
                'turnstileToken', 'cf-turnstile-response',
                'utr', 'paymentUtr', 'paymentProofUrl', 'upiId',
                'customerNote', 'fulfillmentNote', 'fulfillmentLink', 'phone',
                'recipientEmails'
            ]) {
                if (safeBody[key] !== undefined) safeBody[key] = '****';
            }
            console.log('Body:', safeBody);
        }
    });
    next();
});

// Initialize Hostinger MySQL (Users & KhataKit) + MongoDB (Articles, CS Locker, Enquiries, ThankYouWish)
const syncPostDatabaseBoot = async () => {
    try {
        if (isMySQLConnected() && mongoose.connection.readyState === 1) {
            await runMongoToMysqlMigrationIfNeeded();
        }
        if (isMySQLConnected() || mongoose.connection.readyState === 1) {
            await ensureDefaultAdminAccount();
            await enforcePrivatePaymentProofs();
        }
    } catch (err) {
        console.error('Post-database boot sync error:', err.message);
    }
};

// Connect Hostinger MySQL first
initMySQL()
    .then(async (connected) => {
        if (connected) {
            await syncPostDatabaseBoot();
        }
    })
    .catch((err) => {
        console.error('MySQL init error:', err.message);
    });

// MongoDB Connection
const effectiveMongoUri = (MONGODB_URI && MONGODB_URI !== 'your_mongodb_connection_string')
    ? MONGODB_URI
    : 'mongodb://127.0.0.1:27017/chaudharyconnect';

mongoose.connect(effectiveMongoUri, { serverSelectionTimeoutMS: 5000 })
    .then(async () => {
        console.log(`✅ Connected to MongoDB (${MONGODB_URI ? 'Configured URI' : 'Local 127.0.0.1:27017'})`);
        try {
            // Clean up any empty string or null usernames in legacy MongoDB User collection
            try {
                await User.updateMany(
                    { username: { $in: ['', null] } },
                    { $unset: { username: 1 } }
                );
            } catch (cleanupErr) {
                console.error('User username index cleanup notice:', cleanupErr.message);
            }

            await syncPostDatabaseBoot();
        } catch (err) {
            console.error('Post-MongoDB boot check error:', err.message);
        }
    })
    .catch(err => {
        console.warn('⚠️ MongoDB Connection Notice:', err.message);
        console.warn('Set MONGODB_URI in server/.env for MongoDB Atlas or start local mongod on 127.0.0.1:27017.');
    });

// Create uploads directory if it doesn't exist
const UPLOADS_DIR = path.join(__dirname, 'uploads');
const IMAGES_DIR = path.join(UPLOADS_DIR, 'images');
const CV_DIR = path.join(UPLOADS_DIR, 'CV');

if (!existsSync(IMAGES_DIR)) {
    mkdirSync(IMAGES_DIR, { recursive: true });
}
if (!existsSync(CV_DIR)) {
    mkdirSync(CV_DIR, { recursive: true });
}

// Serve ONLY public image & CV subdirectories with sandbox CSP + nosniff (never expose private folders)
const setStaticMediaSecurityHeaders = (res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
};
app.use('/uploads/images', express.static(IMAGES_DIR, { dotfiles: 'ignore', setHeaders: setStaticMediaSecurityHeaders }));
app.use('/uploads/CV', express.static(CV_DIR, { dotfiles: 'ignore', setHeaders: setStaticMediaSecurityHeaders }));

// Configure Multer with memory storage + binary magic-byte validation & 5 MB size limit
const ALLOWED_IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif']);
const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

const detectValidImageMagic = (buf) => {
    if (!Buffer.isBuffer(buf) || buf.length < 12) return null;
    if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { ext: '.jpg', mime: 'image/jpeg' };
    if (
        buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47 &&
        buf[4] === 0x0d && buf[5] === 0x0a && buf[6] === 0x1a && buf[7] === 0x0a
    ) return { ext: '.png', mime: 'image/png' };
    if (
        buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38 &&
        (buf[4] === 0x37 || buf[4] === 0x39) && buf[5] === 0x61
    ) return { ext: '.gif', mime: 'image/gif' };
    if (
        buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46 &&
        buf[8] === 0x57 && buf[9] === 0x45 && buf[10] === 0x42 && buf[11] === 0x50
    ) return { ext: '.webp', mime: 'image/webp' };
    return null;
};

const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024, files: 1 }, // 5 MB max
    fileFilter: (req, file, cb) => {
        const ext = path.extname(file.originalname || '').toLowerCase();
        const mime = String(file.mimetype || '').toLowerCase();
        if (!ALLOWED_IMAGE_EXTS.has(ext) || !ALLOWED_IMAGE_MIMES.has(mime)) {
            return cb(new Error('Only JPG, PNG, WEBP, and GIF images are allowed.'));
        }
        return cb(null, true);
    }
});

// Routes

// Signup (Initiates OTP Verification)
app.post('/api/signup', authRateLimiter, rejectBotHoneypot, verifyTurnstileMiddleware, async (req, res) => {
    const { firstName, lastName, email, password, phone } = req.body;
    const cleanEmail = (email || '').trim().toLowerCase();

    if (!isValidEmail(cleanEmail) || !password || String(password).length < 6) {
        return res.status(400).json({ success: false, message: 'Valid email address and password (minimum 6 characters) are required.' });
    }

    try {
        const existingUser = await findUserByEmail(cleanEmail);
        if (existingUser) {
            if (existingUser.isVerified) {
                return res.status(400).json({ success: false, message: 'An account with this email already exists. Please sign in.' });
            } else {
                const otp = generateSecureOtp();
                // Security: Never silently overwrite password of an existing unverified account
                // while an active OTP session exists (prevents pre-verification password takeover).
                const updates = {
                    otp,
                    otpExpiry: new Date(Date.now() + 10 * 60 * 1000),
                    otpAttempts: 0
                };

                await updateUserById(existingUser.id, updates);
                await sendOTPEmail(cleanEmail, otp, existingUser.firstName || firstName);

                return res.status(200).json({
                    success: true,
                    requireOtp: true,
                    email: existingUser.email,
                    message: 'Account exists but is unverified. A fresh 6-digit OTP has been sent to your email.'
                });
            }
        }

        const otp = generateSecureOtp();
        const otpExpiry = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

        const newUser = await createUser({
            firstName,
            lastName,
            email: cleanEmail,
            password,
            phone,
            role: 'user',
            isVerified: false,
            otp,
            otpExpiry
        });

        await sendOTPEmail(cleanEmail, otp, firstName);

        res.status(201).json({
            success: true,
            requireOtp: true,
            email: newUser.email,
            message: 'Registration initiated! Please enter the 6-digit OTP sent to your email.'
        });
    } catch (error) {
        console.error('Signup error:', error);
        res.status(500).json({ success: false, message: 'Server error during signup' });
    }
});

// Verify OTP
app.post('/api/verify-otp', otpVerifyRateLimiter, async (req, res) => {
    const { email, otp } = req.body;

    try {
        const user = await findUserByEmail(email);
        if (!user) {
            return res.status(404).json({ success: false, message: 'User not found. Please register first.' });
        }

        if (user.isVerified) {
            return res.status(400).json({ success: false, message: 'Account is already verified. Please sign in.' });
        }

        if (!user.otp || !isOtpEqual(user.otp, otp) || (user.otpExpiry && new Date(user.otpExpiry).getTime() < Date.now())) {
            const locked = await recordOtpFailure(user);
            return res.status(400).json({
                success: false,
                message: locked
                    ? 'Too many incorrect OTP attempts. This code has been invalidated — please request a new OTP.'
                    : 'Invalid or expired OTP code. Please try again or resend OTP.'
            });
        }

        // Mark user as verified & reset OTP attempts
        await updateUserById(user.id, {
            isVerified: true,
            otp: null,
            otpExpiry: null,
            otpAttempts: 0
        });

        const token = signAuthToken(user);

        res.json({
            success: true,
            token,
            message: 'Email successfully verified! Welcome aboard.',
            user: {
                id: user.id,
                memberId: user.memberId || '',
                firstName: user.firstName,
                lastName: user.lastName,
                email: user.email,
                role: user.role,
                enabledModules: user.enabledModules || [],
                hasChosenPreferences: Boolean(user.hasChosenPreferences)
            }
        });
    } catch (error) {
        console.error('Verify OTP error:', error);
        res.status(500).json({ success: false, message: 'Server error during OTP verification' });
    }
});

// Resend OTP (works for both Signup & Password Reset ONLY when a Turnstile-verified OTP session already exists + 45s cooldown)
app.post('/api/resend-otp', otpResendRateLimiter, rejectBotHoneypot, async (req, res) => {
    const { email, purpose = 'signup' } = req.body || {};
    const cleanInput = String(email || '').trim().toLowerCase();
    if (!cleanInput) {
        return res.status(400).json({ success: false, message: 'Email is required.' });
    }

    try {
        const user = purpose === 'reset'
            ? await findUserForPasswordReset(cleanInput)
            : await findUserByEmail(cleanInput);

        if (!user) {
            return res.status(200).json({ success: true, message: 'If an eligible OTP session exists, a fresh 6-digit OTP has been sent.' });
        }

        if (purpose !== 'reset' && user.isVerified) {
            return res.status(400).json({ success: false, message: 'Account is already verified.' });
        }

        // Enforce 45-second server-side cooldown between OTP emails (otpExpiry is set to now + 10 min)
        if (user.otpExpiry) {
            const issuedAtApprox = new Date(user.otpExpiry).getTime() - 10 * 60 * 1000;
            if (Date.now() - issuedAtApprox < 40 * 1000) {
                return res.status(429).json({
                    success: false,
                    message: 'Please wait a moment before requesting another OTP.'
                });
            }
        } else if (purpose === 'reset') {
            // Do not initiate a fresh password-reset OTP without passing Turnstile on /api/forgot-password
            return res.status(400).json({
                success: false,
                message: 'Please restart Forgot Password verification to request a new OTP.'
            });
        }

        const otp = generateSecureOtp();
        await updateUserById(user.id, {
            otp,
            otpExpiry: new Date(Date.now() + 10 * 60 * 1000),
            otpAttempts: 0
        });

        if (purpose === 'reset') {
            await sendPasswordResetOTPEmail(user.email, otp, user.firstName || user.username || 'User');
        } else {
            await sendOTPEmail(user.email, otp, user.firstName);
        }

        return res.json({ success: true, message: 'A fresh 6-digit OTP has been sent to your email.' });
    } catch (error) {
        console.error('Resend OTP error:', error);
        return res.status(500).json({ success: false, message: 'Server error during OTP resend' });
    }
});

// ==========================================
// FORGOT PASSWORD (3-STEP OTP VERIFICATION FLOW)
// ==========================================

// Step 1: Request Password Reset OTP
app.post('/api/forgot-password', authRateLimiter, rejectBotHoneypot, verifyTurnstileMiddleware, async (req, res) => {
    const { email } = req.body;
    const cleanInput = (email || '').trim().toLowerCase();

    if (!cleanInput) {
        return res.status(400).json({ success: false, message: 'Please enter your registered email address.' });
    }

    try {
        const user = await findUserForPasswordReset(cleanInput);

        if (user) {
            const otp = generateSecureOtp();
            await updateUserById(user.id, {
                otp,
                otpExpiry: new Date(Date.now() + 10 * 60 * 1000),
                otpAttempts: 0
            });

            await sendPasswordResetOTPEmail(user.email, otp, user.firstName || user.username || 'User');
        }

        // Uniform response prevents account/email enumeration
        return res.json({
            success: true,
            message: 'If an account exists for this email/username, a 6-digit password reset OTP has been sent to the registered email.'
        });
    } catch (error) {
        console.error('Forgot password OTP error:', error);
        return res.status(500).json({
            success: false,
            message: 'Server error while sending password reset OTP.'
        });
    }
});

// Step 2: Verify Password Reset OTP before allowing new password entry
app.post('/api/verify-reset-otp', otpVerifyRateLimiter, async (req, res) => {
    const { email, otp } = req.body;
    const cleanEmail = (email || '').trim().toLowerCase();
    const cleanOtp = (otp || '').trim();

    if (!cleanEmail || !cleanOtp) {
        return res.status(400).json({ success: false, message: 'Email and 6-digit OTP are required.' });
    }

    try {
        const user = await findUserForPasswordReset(cleanEmail);
        if (!user) {
            return res.status(400).json({ success: false, message: 'Invalid or expired OTP code. Please check your email or request a new OTP.' });
        }

        if (!user.otp || !isOtpEqual(user.otp, cleanOtp) || (user.otpExpiry && new Date(user.otpExpiry).getTime() < Date.now())) {
            const locked = await recordOtpFailure(user);
            return res.status(400).json({
                success: false,
                message: locked
                    ? 'Too many incorrect OTP attempts. This code has been invalidated — please request a new OTP.'
                    : 'Invalid or expired OTP code. Please check your email or request a new OTP.'
            });
        }

        return res.json({
            success: true,
            email: user.email,
            message: 'OTP verified! You can now set your new password.'
        });
    } catch (error) {
        console.error('Verify reset OTP error:', error);
        return res.status(500).json({
            success: false,
            message: 'Server error while verifying OTP.'
        });
    }
});

// Step 3: Set New Password after OTP Verification
app.post('/api/reset-password', otpVerifyRateLimiter, async (req, res) => {
    const { email, otp, newPassword } = req.body;
    const cleanEmail = (email || '').trim().toLowerCase();
    const cleanOtp = (otp || '').trim();

    if (!cleanEmail || !cleanOtp || !newPassword) {
        return res.status(400).json({ success: false, message: 'Email, verified OTP, and new password are required.' });
    }

    if (String(newPassword).length < 6) {
        return res.status(400).json({ success: false, message: 'Password must be at least 6 characters long.' });
    }

    try {
        const user = await findUserForPasswordReset(cleanEmail);
        if (!user) {
            return res.status(400).json({ success: false, message: 'Your OTP session has expired or is invalid. Please request a new OTP.' });
        }

        if (!user.otp || !isOtpEqual(user.otp, cleanOtp) || (user.otpExpiry && new Date(user.otpExpiry).getTime() < Date.now())) {
            const locked = await recordOtpFailure(user);
            return res.status(400).json({
                success: false,
                message: locked
                    ? 'Too many incorrect OTP attempts. Please request a new OTP.'
                    : 'Your OTP session has expired or is invalid. Please request a new OTP.'
            });
        }

        await updateUserById(user.id, {
            password: newPassword,
            isVerified: true,
            otp: null,
            otpExpiry: null,
            otpAttempts: 0
        });

        return res.json({
            success: true,
            message: 'Password updated successfully! You can now sign in with your new password.'
        });
    } catch (error) {
        console.error('Reset password error:', error);
        return res.status(500).json({
            success: false,
            message: 'Server error while resetting password.'
        });
    }
});

// Login
app.post('/api/login', authRateLimiter, rejectBotHoneypot, verifyTurnstileMiddleware, async (req, res) => {
    const { username, password } = req.body;
    try {
        const user = await findUserByLoginIdentifier(username);

        if (user && (await verifyPassword(user, password))) {
            if (user.status === 'suspended' || user.status === 'inactive') {
                return res.status(403).json({
                    success: false,
                    message: 'Your account is currently suspended or inactive. Please contact support@cscorp.in.'
                });
            }

            // Check if user account is verified (admin accounts or verified users)
            if (user.role !== 'admin' && user.isVerified === false) {
                const otp = generateSecureOtp();
                await updateUserById(user.id, {
                    otp,
                    otpExpiry: new Date(Date.now() + 10 * 60 * 1000),
                    otpAttempts: 0
                });
                await sendOTPEmail(user.email, otp, user.firstName);

                return res.status(401).json({
                    success: false,
                    requireOtp: true,
                    email: user.email,
                    message: 'Your account is not verified yet. A new OTP has been sent to your email.'
                });
            }

            // Update lastLogin timestamp (non-blocking)
            updateUserById(user.id, { lastLogin: new Date() }).catch(() => {});

            const token = signAuthToken(user);

            return res.json({
                success: true,
                token,
                user: {
                    id: user.id,
                    memberId: user.memberId || '',
                    firstName: user.firstName || 'Admin',
                    lastName: user.lastName || 'User',
                    email: user.email,
                    role: user.role,
                    enabledModules: user.enabledModules || [],
                    hasChosenPreferences: Boolean(user.hasChosenPreferences)
                }
            });
        }

        res.status(401).json({ success: false, message: 'Invalid username/email or password' });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

// Get Articles (Public sees approved articles without authorEmail; verified Admins see all)
app.get('/api/articles', async (req, res) => {
    try {
        const [articles, callerIsAdmin] = await Promise.all([
            listArticles(),
            isRequestFromAdmin(req)
        ]);
        if (callerIsAdmin) {
            return res.json(articles);
        }
        const publicArticles = articles
            .filter((a) => a.status === 'approved')
            .map((a) => {
                const plain = a.toJSON ? a.toJSON() : { ...a };
                delete plain.authorEmail;
                return plain;
            });
        return res.json(publicArticles);
    } catch (error) {
        res.status(500).json({ message: 'Error fetching articles' });
    }
});

// Create Article (Authenticated users)
app.post('/api/articles', requireAuth, async (req, res) => {
    try {
        const { title, excerpt, content, author, category, date } = req.body || {};
        if (!title || !excerpt || !content) {
            return res.status(400).json({ message: 'Title, excerpt, and content are required.' });
        }
        if (String(title).length > 300 || String(excerpt).length > 1500 || String(content).length > 250000) {
            return res.status(400).json({ message: 'Article field length exceeds allowed limits.' });
        }
        const newArticle = await createArticle({
            title: String(title).trim(),
            excerpt: String(excerpt).trim(),
            content: String(content),
            author: String(author || 'Member').trim().slice(0, 150),
            category: String(category || 'General').trim().slice(0, 100),
            date: date ? String(date).slice(0, 50) : undefined,
            authorEmail: req.authUser.email,
            status: 'pending'
        });
        res.status(201).json(newArticle);
    } catch (error) {
        res.status(500).json({ message: 'Error creating article' });
    }
});

// Update Article (Admin only)
app.put('/api/articles/:id', requireAdmin, async (req, res) => {
    const { id } = req.params;
    try {
        if (!id || !String(id).trim() || (!isMySQLConnected() && !mongoose.Types.ObjectId.isValid(id))) {
            return res.status(400).json({ message: 'Invalid article ID' });
        }
        const safeUpdates = {};
        for (const field of ['title', 'excerpt', 'content', 'author', 'authorEmail', 'category', 'date', 'status']) {
            if (req.body && req.body[field] !== undefined) {
                safeUpdates[field] = req.body[field];
            }
        }
        await updateArticleById(id, safeUpdates);
        res.json({ message: 'Article updated' });
    } catch (error) {
        res.status(500).json({ message: 'Error updating article' });
    }
});

// Approve Article (Admin only)
app.patch('/api/articles/:id/approve', requireAdmin, async (req, res) => {
    const { id } = req.params;
    try {
        if (!id || !String(id).trim() || (!isMySQLConnected() && !mongoose.Types.ObjectId.isValid(id))) {
            return res.status(400).json({ success: false, message: 'Invalid article ID' });
        }
        const updatedArticle = await updateArticleById(id, { status: 'approved' });
        if (!updatedArticle) {
            return res.status(404).json({ success: false, message: 'Article not found' });
        }
        res.json({ success: true, message: 'Article successfully approved and published!', article: updatedArticle });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error approving article' });
    }
});

// Update Article Status (Admin only: approve / reject / pending)
app.patch('/api/articles/:id/status', requireAdmin, async (req, res) => {
    const { id } = req.params;
    const { status } = req.body;
    if (!['pending', 'approved', 'rejected'].includes(status)) {
        return res.status(400).json({ success: false, message: 'Invalid status. Must be pending, approved, or rejected.' });
    }
    try {
        if (!id || !String(id).trim() || (!isMySQLConnected() && !mongoose.Types.ObjectId.isValid(id))) {
            return res.status(400).json({ success: false, message: 'Invalid article ID' });
        }
        const updatedArticle = await updateArticleById(id, { status });
        res.json({ success: true, message: `Article status updated to ${status}`, article: updatedArticle });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error updating article status' });
    }
});

// Delete Article (Admin only)
app.delete('/api/articles/:id', requireAdmin, async (req, res) => {
    const { id } = req.params;
    try {
        if (!id || !String(id).trim() || (!isMySQLConnected() && !mongoose.Types.ObjectId.isValid(id))) {
            return res.status(400).json({ message: 'Invalid article ID' });
        }
        await deleteArticleById(id);
        res.json({ message: 'Article deleted' });
    } catch (error) {
        res.status(500).json({ message: 'Error deleting article' });
    }
});

// User Management Routes (Admin only)

// Get all users (Admin)
app.get('/api/users', requireAdmin, async (req, res) => {
    try {
        const users = await listAllUsersSafe();
        res.json(users);
    } catch (error) {
        res.status(500).json({ message: 'Error fetching users' });
    }
});

// Create User (Admin)
app.post('/api/users', requireAdmin, async (req, res) => {
    const { firstName, lastName, email, username, password, phone, role } = req.body;
    try {
        const cleanEmail = (email || '').trim().toLowerCase();
        const cleanUsername = (username || '').trim().toLowerCase();

        if (!isValidEmail(cleanEmail)) {
            return res.status(400).json({ message: 'A valid email address is required' });
        }
        if (!password || String(password).trim().length < 6) {
            return res.status(400).json({ message: 'A password of at least 6 characters is required' });
        }
        const safeRole = VALID_USER_ROLES.has(role) ? role : 'user';

        const existing = await findDuplicateUser({ email: cleanEmail, username: cleanUsername || null });
        if (existing) {
            return res.status(400).json({
                message: existing.email === cleanEmail
                    ? 'A user with this email address already exists'
                    : 'This username is already taken by another account'
            });
        }

        const newUser = await createUser({
            firstName: (firstName || '').trim(),
            lastName: (lastName || '').trim(),
            email: cleanEmail,
            username: cleanUsername || undefined,
            phone: (phone || '').trim(),
            role: safeRole,
            status: 'active',
            isVerified: true,
            password: String(password).trim()
        });

        res.status(201).json(toSafeUser(newUser));
    } catch (error) {
        if (error.code === 11000 || error.code === 'ER_DUP_ENTRY') {
            return res.status(400).json({ message: 'A user with this email or username already exists.' });
        }
        res.status(500).json({ message: error.message || 'Error creating user' });
    }
});

// Update User (Admin)
app.put('/api/users/:id', requireAdmin, async (req, res) => {
    const { id } = req.params;
    const reqData = { ...req.body };
    try {
        if (!id || !String(id).trim() || (!isMySQLConnected() && !mongoose.Types.ObjectId.isValid(id))) {
            return res.status(400).json({ message: 'Invalid user ID' });
        }

        const existingUser = await findUserById(id);
        if (!existingUser) {
            return res.status(404).json({ message: 'User not found' });
        }

        const updates = {};
        if (reqData.firstName !== undefined) updates.firstName = String(reqData.firstName).trim();
        if (reqData.lastName !== undefined) updates.lastName = String(reqData.lastName).trim();
        if (reqData.phone !== undefined) updates.phone = String(reqData.phone).trim();
        if (reqData.role !== undefined && VALID_USER_ROLES.has(reqData.role)) {
            updates.role = reqData.role;
        }
        if (reqData.status !== undefined && VALID_USER_STATUSES.has(reqData.status)) {
            updates.status = reqData.status;
        }
        if (reqData.designation !== undefined) updates.designation = reqData.designation;

        // Email validation & uniqueness check
        if (reqData.email !== undefined) {
            const cleanEmail = String(reqData.email).trim().toLowerCase();
            if (!isValidEmail(cleanEmail)) {
                return res.status(400).json({ message: 'A valid email address is required' });
            }
            const duplicateEmail = await findDuplicateUser({ email: cleanEmail, excludeId: id });
            if (duplicateEmail) {
                return res.status(400).json({ message: 'Email address is already in use by another user' });
            }
            updates.email = cleanEmail;
        }

        // Username handling
        if (reqData.username !== undefined) {
            const cleanUsername = String(reqData.username).trim().toLowerCase();
            if (cleanUsername) {
                const duplicateUsername = await findDuplicateUser({ username: cleanUsername, excludeId: id });
                if (duplicateUsername) {
                    return res.status(400).json({ message: 'Username is already taken by another user' });
                }
                updates.username = cleanUsername;
            } else {
                updates.username = '';
            }
        }

        if (reqData.password && String(reqData.password).trim()) {
            updates.password = String(reqData.password).trim();
        }

        const updatedUser = await updateUserById(id, updates);
        res.json(toSafeUser(updatedUser));
    } catch (error) {
        if (error.code === 11000 || error.code === 'ER_DUP_ENTRY') {
            return res.status(400).json({ message: 'A user with this email or username already exists.' });
        }
        res.status(500).json({ message: error.message || 'Error updating user' });
    }
});

// Delete user (Admin)
app.delete('/api/users/:id', requireAdmin, async (req, res) => {
    const { id } = req.params;
    try {
        if (!id || !String(id).trim() || (!isMySQLConnected() && !mongoose.Types.ObjectId.isValid(id))) {
            return res.status(400).json({ message: 'Invalid user ID' });
        }
        if (String(id) === String(req.authUser.id)) {
            return res.status(400).json({ message: 'You cannot delete your own active administrator account.' });
        }
        await deleteUserById(id);
        res.json({ message: 'User deleted successfully' });
    } catch (error) {
        res.status(500).json({ message: 'Error deleting user' });
    }
});

// ==========================================
// USER SELF-SERVICE PROFILE & ACTIVITY ROUTES (JWT Authenticated)
// ==========================================

// Get Current User Profile, Submitted Articles, and Purchases (scoped to JWT user)
app.get('/api/user/profile', requireAuth, async (req, res) => {
    const email = req.authUser.email;

    try {
        const user = await findUserByEmail(email);
        if (!user) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }

        // Fetch articles submitted by this user (by authorEmail or author name)
        const userArticles = await listArticlesForUser(
            user.email,
            `${user.firstName || ''} ${user.lastName || ''}`.trim()
        );

        // Fetch purchases / enrolled courses (from Enquiries)
        const userPurchases = await listEnquiriesByEmail(user.email);

        res.json({
            success: true,
            user: toSafeUser(user),
            articles: userArticles,
            purchases: userPurchases,
            stats: {
                totalArticles: userArticles.length,
                publishedArticles: userArticles.filter(a => a.status === 'approved').length,
                pendingArticles: userArticles.filter(a => a.status === 'pending').length,
                totalPurchases: userPurchases.length
            }
        });
    } catch (error) {
        console.error('Error fetching user profile:', error);
        res.status(500).json({ success: false, message: 'Error loading user profile' });
    }
});

// Update User Workspace Module Preferences (scoped to JWT user)
app.put('/api/user/preferences', requireAuth, async (req, res) => {
    const email = req.authUser.email;
    const { enabledModules } = req.body;

    try {
        const VALID_WORKSPACE_MODULES = ['khatakit', 'cslocker', 'store', 'articles', 'csdocs', 'csconnect', 'hub'];
        const cleanModules = Array.isArray(enabledModules)
            ? [...new Set(enabledModules.filter(m => VALID_WORKSPACE_MODULES.includes(m)))]
            : [];

        const updatedUser = await updateUserByEmail(email, {
            enabledModules: cleanModules,
            hasChosenPreferences: true
        });

        if (!updatedUser) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }

        res.json({
            success: true,
            message: 'Workspace preferences updated successfully!',
            user: {
                id: updatedUser.id,
                memberId: updatedUser.memberId || '',
                firstName: updatedUser.firstName,
                lastName: updatedUser.lastName,
                email: updatedUser.email,
                role: updatedUser.role,
                enabledModules: updatedUser.enabledModules || [],
                hasChosenPreferences: true
            }
        });
    } catch (error) {
        console.error('Error updating user preferences:', error);
        res.status(500).json({ success: false, message: 'Error updating preferences' });
    }
});

// Update User Profile Information (scoped to JWT user)
app.put('/api/user/profile', requireAuth, async (req, res) => {
    const email = req.authUser.email;
    const { firstName, lastName, phone, designation, bio, socialLinks } = req.body;

    try {
        const rawSocial = (socialLinks && typeof socialLinks === 'object') ? socialLinks : {};
        const safeSocialLinks = {
            linkedin: sanitizeSafeSocialUrl(rawSocial.linkedin),
            github: sanitizeSafeSocialUrl(rawSocial.github),
            twitter: sanitizeSafeSocialUrl(rawSocial.twitter),
            website: sanitizeSafeSocialUrl(rawSocial.website)
        };
        const updatedUser = await updateUserByEmail(email, {
            firstName,
            lastName,
            phone,
            designation,
            bio,
            socialLinks: safeSocialLinks
        });

        if (!updatedUser) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }

        res.json({ success: true, message: 'Profile updated successfully!', user: toSafeUser(updatedUser) });
    } catch (error) {
        console.error('Error updating user profile:', error);
        res.status(500).json({ success: false, message: 'Error updating profile' });
    }
});

// Change User Password (scoped to JWT user)
app.put('/api/user/change-password', requireAuth, async (req, res) => {
    const email = req.authUser.email;
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
        return res.status(400).json({ success: false, message: 'All password fields are required' });
    }

    if (newPassword.length < 6) {
        return res.status(400).json({ success: false, message: 'New password must be at least 6 characters long' });
    }

    try {
        const user = await findUserByEmail(email);
        if (!user) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }

        const isMatch = await verifyPassword(user, currentPassword);
        if (!isMatch) {
            return res.status(400).json({ success: false, message: 'Current password is incorrect' });
        }

        const updatedUser = await updateUserById(user.id, { password: newPassword });
        const freshToken = signAuthToken(updatedUser);

        res.json({
            success: true,
            token: freshToken,
            message: 'Password changed successfully! All other active sessions have been signed out.'
        });
    } catch (error) {
        console.error('Error changing password:', error);
        res.status(500).json({ success: false, message: 'Error changing password' });
    }
});

// Contact Form Route (Connect with us & general inquiries)
app.post('/api/contact', publicFormRateLimiter, rejectBotHoneypot, verifyTurnstileMiddleware, async (req, res) => {
    try {
        const { name, email, phone, subject, message } = req.body;
        if (!name || !isValidEmail(email) || !message) {
            return res.status(400).json({ 
                success: false, 
                message: 'Name, valid email address, and message are required.' 
            });
        }
        if (String(name).length > 150 || String(email).length > 191 || String(subject || '').length > 300 || String(message).length > 5000) {
            return res.status(400).json({ success: false, message: 'Input exceeds allowed field length.' });
        }

        const formattedSubject = subject || 'General Portal Connect';
        let savedId = null;

        // Persist message in Hostinger MySQL (or MongoDB fallback)
        try {
            const savedEnquiry = await createEnquiry({
                name: name.trim(),
                email: email.trim().toLowerCase(),
                phone: phone ? phone.trim() : undefined,
                selectedItem: formattedSubject,
                itemType: 'contact',
                message: message.trim()
            });
            savedId = savedEnquiry ? (savedEnquiry.id || savedEnquiry._id) : null;
        } catch (dbErr) {
            console.error('Database write error (createEnquiry):', dbErr.message);
        }

        // Trigger email dispatch to support@cscorp.in and auto-confirmation to user
        sendContactEmail({
            name: name.trim(),
            email: email.trim(),
            phone: phone ? phone.trim() : undefined,
            subject: formattedSubject,
            message: message.trim()
        }).catch(err => console.error('Background contact email error:', err));

        res.status(200).json({
            success: true,
            message: 'Your message has been sent successfully! Our team will contact you soon.',
            id: savedId
        });
    } catch (error) {
        console.error('Contact submission error:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Server error while sending message. Please try again later.' 
        });
    }
});

// Course Enquiry Routes
app.post('/api/enquiries', publicFormRateLimiter, rejectBotHoneypot, verifyTurnstileMiddleware, async (req, res) => {
    try {
        const { name, email, phone, selectedItem, itemType, message } = req.body;
        if (!name || !isValidEmail(email) || !selectedItem) {
            return res.status(400).json({ success: false, message: 'Name, valid email address, and course selection are required.' });
        }
        if (String(name).length > 150 || String(email).length > 191 || String(selectedItem).length > 300 || String(message || '').length > 5000) {
            return res.status(400).json({ success: false, message: 'Input exceeds allowed field length.' });
        }

        let newEnquiry = null;
        try {
            newEnquiry = await createEnquiry({
                name: name.trim(),
                email: email.trim().toLowerCase(),
                phone: phone ? phone.trim() : undefined,
                selectedItem,
                itemType: itemType || 'module',
                message: message ? message.trim() : undefined
            });
        } catch (dbErr) {
            console.error('Database write error (createEnquiry):', dbErr.message);
        }

        // Send email notification to admin & student
        sendEnquiryEmail({
            name: name.trim(),
            email: email.trim(),
            phone: phone ? phone.trim() : undefined,
            selectedItem,
            itemType: itemType || 'module',
            message: message ? message.trim() : undefined
        }).catch(err => console.error('Background enquiry email error:', err));

        res.status(201).json({ 
            success: true, 
            enquiry: newEnquiry, 
            message: 'Enquiry submitted successfully!' 
        });
    } catch (error) {
        console.error('Enquiry submission error:', error);
        res.status(500).json({ success: false, message: 'Server error while submitting enquiry.' });
    }
});

app.get('/api/enquiries', requireAdmin, async (req, res) => {
    try {
        const enquiries = await listEnquiries();
        res.json(enquiries);
    } catch (error) {
        res.status(500).json({ message: 'Error fetching enquiries' });
    }
});

app.put('/api/enquiries/:id', requireAdmin, async (req, res) => {
    const { id } = req.params;
    try {
        if (!id || !String(id).trim() || (!isMySQLConnected() && !mongoose.Types.ObjectId.isValid(id))) {
            return res.status(400).json({ message: 'Invalid enquiry ID' });
        }
        const safeUpdates = {};
        if (req.body?.status !== undefined && ['new', 'contacted', 'enrolled', 'closed'].includes(req.body.status)) {
            safeUpdates.status = req.body.status;
        }
        const updated = await updateEnquiryById(id, safeUpdates);
        res.json(updated);
    } catch (error) {
        res.status(500).json({ message: 'Error updating enquiry' });
    }
});

app.delete('/api/enquiries/:id', requireAdmin, async (req, res) => {
    const { id } = req.params;
    try {
        if (!id || !String(id).trim() || (!isMySQLConnected() && !mongoose.Types.ObjectId.isValid(id))) {
            return res.status(400).json({ message: 'Invalid enquiry ID' });
        }
        await deleteEnquiryById(id);
        res.json({ message: 'Enquiry deleted' });
    } catch (error) {
        res.status(500).json({ message: 'Error deleting enquiry' });
    }
});

// Image Upload Endpoint (Authenticated, rate-limited, magic-byte verified, 5 MB max)
app.post('/api/upload', requireAuth, uploadRateLimiter, (req, res) => {
    upload.single('image')(req, res, (err) => {
        if (err) {
            return res.status(400).json({ success: false, message: err.message || 'Image upload failed' });
        }
        if (!req.file || !req.file.buffer) {
            return res.status(400).json({ success: false, message: 'No file uploaded' });
        }
        const detected = detectValidImageMagic(req.file.buffer);
        if (!detected) {
            return res.status(400).json({ success: false, message: 'Invalid image file. Only genuine JPG, PNG, WEBP, or GIF images are allowed.' });
        }
        const uniqueFilename = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${detected.ext}`;
        const targetPath = path.join(IMAGES_DIR, uniqueFilename);
        try {
            writeFileSync(targetPath, req.file.buffer);
        } catch (writeErr) {
            console.error('Error writing uploaded image:', writeErr.message);
            return res.status(500).json({ success: false, message: 'Failed to save uploaded image.' });
        }
        const imageUrl = `/uploads/images/${uniqueFilename}`;
        return res.json({ success: true, url: imageUrl });
    });
});

// ==========================================================
// BIRTHDAY THANK YOU API & CELEBRATION PORTAL (/thankyou)
// ==========================================================
const THANK_YOU_MESSAGES = {
    friends: {
        id: "friends",
        tabLabel: "Dosti 🍻",
        label: "🍻 Yaaron Ke Group Ke Liye (Cool & Fun)",
        text: `Bas ek notification check karne gaya tha, aur yahan inbox me pyaar ka toofan aaya hua hai! 🌪️❤️\n\nBirthday wishes, bezzati bhare stickers aur warm messages ke liye dil se shukriya sabhi ko! 🎉\n\nP.S. Cake to main akele kha gaya, par party ka venue decide karne ke liye meeting kal rakhte hain! 🍻🥳`
    },
    stats: {
        id: "stats",
        tabLabel: "Tech & Funky 📊",
        label: "📊 Tech & Funky Stats Style",
        text: `📊 TODAY'S BIRTHDAY REPORT:\n• Wishes received: 100% Pure Love ❤️\n• Smile level: Maxed out 😄\n• Age: +1 (Wisdom level still buffering... ⏳🧠)\n\nThank you everyone for making my day super special with your lovely wishes and calls! Aap sab rock karte ho! 🥂🎂✨`
    },
    shayari: {
        id: "shayari",
        tabLabel: "Shayari 🎭",
        label: "🎭 Filmy / Shayari Style",
        text: `"Alfaaz kam pad gaye shukriya kehne ko,\nItna pyaar diya aap sab ne mere is khaas din ko." 💖\n\nSaal me ek din aata hai, par aap sab ke messages ne ise hamesha ke liye yaadgar bana diya! Dil ki gehraiyon se thank you so much dosto! 🙌🎈`
    },
    family: {
        id: "family",
        tabLabel: "Family 🙏",
        label: "🙏 Family & Relatives (Warm & Respectful)",
        text: `Aap sab ki pyaari wishes, duayein aur aashirwad ne mera janamdin sach me bohot khaas bana diya hai! 🙏✨\n\nItne sundar shabdon aur pyaar ke liye aap sabhi ka tahe dil se shukriya. Hamesha aise hi apna aashirwad banaye rakhein! 🌸❤️`
    },
    office: {
        id: "office",
        tabLabel: "Office 💼",
        label: "💼 Office / Formal Colleague Group",
        text: `Thank you everyone for the warm and wonderful birthday wishes! 🌟\n\nWorking with such an amazing team makes every year even more special. Truly grateful for your kind words and support! ☕🎉`
    }
};

let thankYouReactions = {
    love: 142,
    cake: 98,
    cheers: 120,
    fire: 86,
    crown: 74
};

// In-memory fallback wishes (populated only when users submit wishes)
let inMemoryThankYouWishes = [];

// Helper to get wishes (Hostinger MySQL primary, MongoDB fallback)
async function getThankYouWishes() {
    try {
        const dbWishes = await listThankYouWishes(50);
        if (Array.isArray(dbWishes)) {
            return dbWishes;
        }
    } catch (e) {
        console.error('Error fetching wishes from DB:', e.message);
    }
    return inMemoryThankYouWishes;
}

// 1. GET /api/thankyou & /thankyou (Full Data Endpoint)
app.get(['/api/thankyou', '/thankyou'], async (req, res) => {
    const wantsJson = req.xhr || (req.headers.accept && req.headers.accept.includes('application/json')) || req.path.startsWith('/api/');
    
    const wishes = await getThankYouWishes();
    const data = {
        success: true,
        brand: "Chaudhary & Sons (CS Corp)",
        celebrant: "Ankit Chaudhary",
        title: "A Big THANK YOU from Ankit Chaudhary! 🎉 | CS Corp Birthday Special",
        tagline: "OFFICIAL BIRTHDAY THANKS • ANKIT CHAUDHARY",
        hero: {
            title: "Ankit Chaudhary Ki Taraf Se Dil Se Thank You! ❤️",
            subtitle: "Aap sabke messages, phone calls, warm blessings aur stickers ne mere is birthday ko bohot khaas aur memorable bana diya! ✨",
            signature: "Ankit Chaudhary ⭐"
        },
        stats: {
            lovePercent: 100,
            sweetCalories: 999,
            happinessLevel: 100,
            partyMode: "Active 🍻"
        },
        messages: THANK_YOU_MESSAGES,
        reactions: thankYouReactions,
        wishes: wishes
    };

    if (wantsJson) {
        return res.json(data);
    }

    // Direct browser hit: if FRONTEND_URL configured, redirect to frontend /thankyou
    if (process.env.FRONTEND_URL) {
        const primaryFrontend = process.env.FRONTEND_URL.split(',')[0].trim().replace(/\/$/, '');
        return res.redirect(`${primaryFrontend}/thankyou`);
    }
    return res.json(data);
});

// 2. POST /api/thankyou/react (Increment reactions)
app.post(['/api/thankyou/react', '/thankyou/react'], thankYouReactLimiter, (req, res) => {
    const { reaction } = req.body;
    if (reaction && thankYouReactions[reaction] !== undefined) {
        thankYouReactions[reaction] += 1;
        return res.json({
            success: true,
            reaction,
            count: thankYouReactions[reaction],
            reactions: thankYouReactions
        });
    }
    return res.status(400).json({ success: false, message: 'Invalid reaction type. Valid types: love, cake, cheers, fire, crown' });
});

// 3. POST /api/thankyou/wish (Post wish)
app.post(['/api/thankyou/wish', '/thankyou/wish'], publicFormRateLimiter, rejectBotHoneypot, verifyTurnstileMiddleware, async (req, res) => {
    const { name, message } = req.body;
    if (!message || !message.trim()) {
        return res.status(400).json({ success: false, message: 'Wish message is required.' });
    }
    if (String(name || '').length > 100 || String(message).length > 1000) {
        return res.status(400).json({ success: false, message: 'Wish name or message is too long.' });
    }

    const avatars = ['🎉', '✨', '🕶️', '👑', '🎂', '🥳', '🌟', '🥂', '💖'];
    const randomAvatar = avatars[Math.floor(Math.random() * avatars.length)];

    let newWish = {
        id: 'w_' + Date.now(),
        name: (name && name.trim()) ? name.trim() : 'Dost',
        message: message.trim(),
        avatar: randomAvatar,
        createdAt: new Date()
    };

    try {
        const saved = await createThankYouWish({
            name: newWish.name,
            message: newWish.message,
            avatar: newWish.avatar
        });
        if (saved) {
            newWish = saved;
        } else {
            inMemoryThankYouWishes.unshift(newWish);
        }
    } catch (dbErr) {
        console.error('Error saving wish to DB:', dbErr.message);
        inMemoryThankYouWishes.unshift(newWish);
    }

    return res.status(201).json({
        success: true,
        wish: newWish,
        message: 'Wish added successfully! 🎉'
    });
});

// 4. GET /api/thankyou/wishes
app.get(['/api/thankyou/wishes', '/thankyou/wishes'], async (req, res) => {
    const wishes = await getThankYouWishes();
    res.json({ success: true, wishes });
});

// ==========================================================
// KHATAKIT EXPENSE & EMI MANAGER API (/khatakit & /api/khatakit)
// ==========================================================
app.use(['/api/khatakit', '/khatakit'], khatakitRoutes);

// ==========================================================
// CS LOCKER CENTRALIZED DOCUMENT MANAGEMENT API (/cslocker & /api/cslocker)
// ==========================================================
app.use(['/api/cslocker', '/cslocker'], cslockerRoutes);

// ==========================================================
// CS STORE DIGITAL SERVICES & ORDER MANAGEMENT API (/api/store)
// ==========================================================
app.use('/api/store', storeRoutes);

// ==========================================================
// CHAUDHARY CV BUILDER CLOUD PERSISTENCE API (/api/cv-builder)
// ==========================================================
app.use('/api/cv-builder', cvBuilderRoutes);

// ==========================================================
// SPA FALLBACK (Known routes only) + REAL HTTP 404 FOR MISSING PAGES
// ==========================================================
app.use((req, res) => {
    if (
        req.method === 'GET' &&
        !req.path.startsWith('/api') &&
        !req.path.startsWith('/uploads') &&
        isKnownSpaRoute(req.path)
    ) {
        if (prefersMarkdown(req)) {
            return sendMarkdownForPath(req, res);
        }
        if (existsSync(CLIENT_INDEX_HTML)) {
            attachAgentLinkHeaders(res);
            return res.sendFile(CLIENT_INDEX_HTML);
        }
    }
    recordNotFoundStrike(req);
    return sendNotFoundResponse(req, res);
});

// Global JSON Error Handler (prevents stack trace leaks & cleanly formats CORS / malformed JSON errors)
app.use((err, req, res, next) => {
    if (!err) return next();
    if (err.message === 'Origin not allowed by CORS policy') {
        return res.status(403).json({ success: false, message: 'Origin not allowed by CORS policy' });
    }
    if (err.type === 'entity.parse.failed' || (err instanceof SyntaxError && err.status === 400)) {
        return res.status(400).json({ success: false, message: 'Invalid JSON request payload' });
    }
    if (err.type === 'entity.too.large') {
        return res.status(413).json({ success: false, message: 'Request payload too large' });
    }
    console.error('Unhandled server error:', err.message);
    return res.status(500).json({ success: false, message: 'Internal server error' });
});

app.listen(PORT, () => {
    console.log(`✅ Server successfully started and running on port ${PORT}`);
    if (process.env.SERVER_URL) {
        console.log(`🌐 Public API URL: ${process.env.SERVER_URL}`);
    }
});

