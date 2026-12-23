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

    // Local development without env secrets: ephemeral random secret per process
    console.warn('⚠️ JWT_SECRET not set — using ephemeral local dev secret.');
    cachedSecret = crypto.randomBytes(48).toString('hex');
    return cachedSecret;
};

export const signAuthToken = (user) => {
    const payload = {
        sub: String(user.id || user._id || user.email),
        email: String(user.email || '').trim().toLowerCase(),
        role: user.role || 'user'
    };
    return jwt.sign(payload, getJwtSecret(), {
        algorithm: 'HS256',
        expiresIn: '30d'
    });
};

export const extractTokenFromRequest = (req, { allowQueryToken = false } = {}) => {
    const authHeader = req.headers.authorization || req.headers.Authorization;
    if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
        const token = authHeader.slice(7).trim();
        if (token) return token;
    }
    if (allowQueryToken && typeof req.query?.token === 'string' && req.query.token.trim()) {
        return req.query.token.trim();
    }
    return null;
};

export const verifyTokenString = (token) => {
    if (!token || typeof token !== 'string') return null;
    try {
        const decoded = jwt.verify(token, getJwtSecret(), { algorithms: ['HS256'] });
        if (!decoded || !decoded.email) return null;
        return {
            id: String(decoded.sub || ''),
            email: String(decoded.email).trim().toLowerCase(),
            role: decoded.role || 'user'
        };
    } catch {
        return null;
    }
};

/**
 * Middleware: Requires a valid signed JWT Bearer token.
 * Attaches req.authUser = { id, email, role }.
 */
export const requireAuth = (req, res, next) => {
    const token = extractTokenFromRequest(req, { allowQueryToken: false });
    const authUser = verifyTokenString(token);
    if (!authUser) {
        return res.status(401).json({
            success: false,
            error: 'Authentication required. Please sign in to continue.',
            message: 'Authentication required. Please sign in to continue.'
        });
    }
    req.authUser = authUser;
    return next();
};

/**
 * Middleware factory: Allows JWT in Authorization header OR ?token= query param
 * (used strictly for browser file streaming routes like <img src>, <iframe src>, and downloads).
 */
export const requireAuthWithQueryFallback = (req, res, next) => {
    const token = extractTokenFromRequest(req, { allowQueryToken: true });
    const authUser = verifyTokenString(token);
    if (!authUser) {
        return res.status(401).json({
            success: false,
            error: 'Authentication required. Please sign in to access this resource.',
            message: 'Authentication required. Please sign in to access this resource.'
        });
    }
    req.authUser = authUser;
    return next();
};

/**
 * Middleware: Requires a valid JWT AND verifies live DB admin role + active status.
 */
export const requireAdmin = async (req, res, next) => {
    const token = extractTokenFromRequest(req, { allowQueryToken: false });
    const authUser = verifyTokenString(token);
    if (!authUser) {
        return res.status(401).json({
            success: false,
            message: 'Authentication required. Please sign in as an administrator.'
        });
    }

    try {
        let dbUser = authUser.id ? await findUserById(authUser.id) : null;
        if (!dbUser && authUser.email) {
            dbUser = await findUserByEmail(authUser.email);
        }

        if (!dbUser || dbUser.role !== 'admin' || dbUser.status === 'suspended' || dbUser.status === 'inactive') {
            return res.status(403).json({
                success: false,
                message: 'Forbidden: Admin privileges required.'
            });
        }

        req.authUser = {
            id: dbUser.id,
            email: dbUser.email.toLowerCase(),
            role: dbUser.role
        };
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
 * Helper: Returns true if the request carries a valid JWT belonging to an active admin in DB.
 * Does not reject unauthenticated callers — ideal for endpoints that filter fields by role.
 */
export const isRequestFromAdmin = async (req) => {
    const token = extractTokenFromRequest(req, { allowQueryToken: false });
    const authUser = verifyTokenString(token);
    if (!authUser || authUser.role !== 'admin') return false;
    try {
        let dbUser = authUser.id ? await findUserById(authUser.id) : null;
        if (!dbUser && authUser.email) {
            dbUser = await findUserByEmail(authUser.email);
        }
        return Boolean(
            dbUser &&
            dbUser.role === 'admin' &&
            dbUser.status !== 'suspended' &&
            dbUser.status !== 'inactive'
        );
    } catch {
        return false;
    }
};
