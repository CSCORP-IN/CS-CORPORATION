import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { findUserById, findUserByEmail } from '../db/userRepository.js';

let cachedSecret = null;

/**
 * Returns the JWT signing secret.
 * Uses process.env.JWT_SECRET when set; otherwise derives a deterministic high-entropy secret
 * from existing server secrets so production never crashes or uses a weak literal string.
 */
const getJwtSecret = () => {
    if (cachedSecret) return cachedSecret;

    if (process.env.JWT_SECRET && process.env.JWT_SECRET.trim().length >= 24) {
        cachedSecret = process.env.JWT_SECRET.trim();
        return cachedSecret;
    }

    const entropySeed = [
        process.env.MYSQL_PASSWORD || '',
        process.env.MONGODB_URI || '',
        process.env.HOSTINGER_MAIL_API_TOKEN || ''
    ].join('|');

    if (entropySeed.replace(/\|/g, '').length > 0) {
        console.warn('⚠️ JWT_SECRET not set in env — using derived secret. Set a dedicated JWT_SECRET in Hostinger env vars for best security.');
        cachedSecret = crypto
            .createHmac('sha256', 'cscorp-jwt-derivation-v1')
            .update(entropySeed)
            .digest('hex');
        return cachedSecret;
    }

    console.warn('⚠️ JWT_SECRET not set — using ephemeral local dev secret.');
    cachedSecret = crypto.randomBytes(48).toString('hex');
    return cachedSecret;
};

export const signAuthToken = (user) => {
    const role = user.role || 'user';
    const payload = {
        sub: String(user.id || user._id || user.email),
        email: String(user.email || '').trim().toLowerCase(),
        role,
        tv: Number(user.tokenVersion) || 1
    };
    return jwt.sign(payload, getJwtSecret(), {
        algorithm: 'HS256',
        expiresIn: role === 'admin' ? '7d' : '30d'
    });
};

/**
 * Short-lived (3 min), single-document scoped JWT for CS Locker browser preview/download URLs.
 * Cannot be used on any general API endpoint or any other document ID.
 */
export const signFileAccessToken = ({ email, docId }) => {
    return jwt.sign(
        {
            purpose: 'cslocker_file',
            email: String(email || '').trim().toLowerCase(),
            docId: String(docId)
        },
        getJwtSecret(),
        {
            algorithm: 'HS256',
            expiresIn: '3m'
        }
    );
};

export const verifyFileAccessToken = (token, expectedDocId) => {
    if (!token || typeof token !== 'string') return null;
    try {
        const decoded = jwt.verify(token, getJwtSecret(), { algorithms: ['HS256'] });
        if (!decoded || decoded.purpose !== 'cslocker_file') return null;
        if (!decoded.email || String(decoded.docId) !== String(expectedDocId)) return null;
        return {
            email: String(decoded.email).trim().toLowerCase(),
            docId: String(decoded.docId)
        };
    } catch {
        return null;
    }
};

/**
 * Short-lived (3 min), single-image scoped JWT for private ChaudharyStore payment proof previews.
 */
export const signStoreProofToken = ({ mediaId, orderId, email, role }) => {
    return jwt.sign(
        {
            purpose: 'store_proof',
            mediaId: String(mediaId),
            orderId: String(orderId || ''),
            email: String(email || '').trim().toLowerCase(),
            role: role || 'user'
        },
        getJwtSecret(),
        {
            algorithm: 'HS256',
            expiresIn: '3m'
        }
    );
};

export const verifyStoreProofToken = (token, expectedMediaId) => {
    if (!token || typeof token !== 'string') return null;
    try {
        const decoded = jwt.verify(token, getJwtSecret(), { algorithms: ['HS256'] });
        if (!decoded || decoded.purpose !== 'store_proof') return null;
        if (!decoded.email || String(decoded.mediaId) !== String(expectedMediaId)) return null;
        return {
            mediaId: String(decoded.mediaId),
            orderId: String(decoded.orderId || ''),
            email: String(decoded.email).trim().toLowerCase(),
            role: decoded.role || 'user'
        };
    } catch {
        return null;
    }
};

export const extractTokenFromRequest = (req) => {
    const authHeader = req.headers.authorization || req.headers.Authorization;
    if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
        const token = authHeader.slice(7).trim();
        if (token) return token;
    }
    return null;
};

export const verifyTokenString = (token) => {
    if (!token || typeof token !== 'string') return null;
    try {
        const decoded = jwt.verify(token, getJwtSecret(), { algorithms: ['HS256'] });
        if (!decoded || !decoded.email || decoded.purpose === 'cslocker_file' || decoded.purpose === 'store_proof') return null;
        return {
            id: String(decoded.sub || ''),
            email: String(decoded.email).trim().toLowerCase(),
            role: decoded.role || 'user',
            tv: decoded.tv !== undefined ? Number(decoded.tv) : 1
        };
    } catch {
        return null;
    }
};

const verifyActiveDbSession = async (authUser) => {
    let dbUser = authUser.id ? await findUserById(authUser.id) : null;
    if (!dbUser && authUser.email) {
        dbUser = await findUserByEmail(authUser.email);
    }
    if (!dbUser) return null;
    if (dbUser.status === 'suspended' || dbUser.status === 'inactive') return null;

    // Instant session revocation check: if password changed/reset or suspended, token_version increments
    const currentVersion = Number(dbUser.tokenVersion) || 1;
    if (currentVersion !== Number(authUser.tv || 1)) {
        return null;
    }

    return {
        id: dbUser.id,
        email: dbUser.email.toLowerCase(),
        role: dbUser.role,
        tokenVersion: currentVersion
    };
};

/**
 * Middleware: Requires a valid, non-revoked signed JWT Bearer token.
 * Attaches req.authUser = { id, email, role, tokenVersion }.
 */
export const requireAuth = async (req, res, next) => {
    const token = extractTokenFromRequest(req);
    const decoded = verifyTokenString(token);
    if (!decoded) {
        return res.status(401).json({
            success: false,
            error: 'Authentication required. Please sign in to continue.',
            message: 'Authentication required. Please sign in to continue.'
        });
    }

    try {
        const activeUser = await verifyActiveDbSession(decoded);
        if (!activeUser) {
            return res.status(401).json({
                success: false,
                error: 'Your session has expired or been revoked. Please sign in again.',
                message: 'Your session has expired or been revoked. Please sign in again.'
            });
        }
        req.authUser = activeUser;
        return next();
    } catch (err) {
        console.error('Auth verification error:', err.message);
        return res.status(500).json({
            success: false,
            error: 'Error verifying authentication session.',
            message: 'Error verifying authentication session.'
        });
    }
};

/**
 * Middleware: Requires a valid, non-revoked JWT AND verifies live DB admin role + active status.
 */
export const requireAdmin = async (req, res, next) => {
    const token = extractTokenFromRequest(req);
    const decoded = verifyTokenString(token);
    if (!decoded) {
        return res.status(401).json({
            success: false,
            message: 'Authentication required. Please sign in as an administrator.'
        });
    }

    try {
        const activeUser = await verifyActiveDbSession(decoded);
        if (!activeUser || activeUser.role !== 'admin') {
            return res.status(403).json({
                success: false,
                message: 'Forbidden: Admin privileges required.'
            });
        }

        req.authUser = activeUser;
        return next();
    } catch (err) {
        console.error('Admin auth verification error:', err.message);
        return res.status(500).json({
            success: false,
            message: 'Error verifying administrator session.'
        });
    }
};

/**
 * Helper: Returns true if the request carries a valid, non-revoked JWT belonging to an active admin in DB.
 */
export const isRequestFromAdmin = async (req) => {
    const token = extractTokenFromRequest(req);
    const decoded = verifyTokenString(token);
    if (!decoded || decoded.role !== 'admin') return false;
    try {
        const activeUser = await verifyActiveDbSession(decoded);
        return Boolean(activeUser && activeUser.role === 'admin');
    } catch {
        return false;
    }
};
