import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import mongoose from 'mongoose';
import User from '../models/User.js';
import {
    getPool,
    isMySQLConnected,
    generateId,
    toMysqlDateTime,
    parseJsonSafe
} from './mysql.js';

const MEMBER_ID_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export const generateMemberId = () => {
    let code = '';
    for (let i = 0; i < 6; i++) {
        code += MEMBER_ID_ALPHABET[crypto.randomInt(0, MEMBER_ID_ALPHABET.length)];
    }
    return `CS-${code}`;
};

const allocateUniqueMemberId = async () => {
    for (let attempt = 0; attempt < 10; attempt++) {
        const candidate = generateMemberId();
        if (isMySQLConnected()) {
            const [rows] = await getPool().execute(
                'SELECT id FROM users WHERE member_id = ? LIMIT 1',
                [candidate]
            );
            if (!rows.length) return candidate;
        } else {
            const existing = await User.findOne({ memberId: candidate }).select('_id').lean();
            if (!existing) return candidate;
        }
    }
    return `CS-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
};

const DEFAULT_SOCIAL_LINKS = {
    linkedin: '',
    github: '',
    twitter: '',
    website: ''
};

const hashPasswordIfNeeded = async (password) => {
    const raw = String(password || '');
    if (!raw) return '';
    if (raw.startsWith('$2a$') || raw.startsWith('$2b$')) {
        return raw;
    }
    const salt = await bcrypt.genSalt(10);
    return await bcrypt.hash(raw, salt);
};

export const verifyPassword = async (user, enteredPassword) => {
    if (!user || !user.password) return false;
    const stored = String(user.password);
    if (!stored.startsWith('$2a$') && !stored.startsWith('$2b$')) {
        const a = Buffer.from(stored, 'utf8');
        const b = Buffer.from(String(enteredPassword || ''), 'utf8');
        if (a.length === 0 || a.length !== b.length) return false;
        return crypto.timingSafeEqual(a, b);
    }
    return await bcrypt.compare(String(enteredPassword || ''), stored);
};

const mapMysqlRowToUser = (row) => {
    if (!row) return null;
    const enabledModules = parseJsonSafe(row.enabled_modules, []);
    const socialLinks = {
        ...DEFAULT_SOCIAL_LINKS,
        ...(parseJsonSafe(row.social_links, {}) || {})
    };
    const fullName = `${row.first_name || ''} ${row.last_name || ''}`.trim() || row.username || row.email;

    return {
        _id: row.id,
        id: row.id,
        memberId: row.member_id || '',
        firstName: row.first_name || '',
        lastName: row.last_name || '',
        fullName,
        email: row.email,
        username: row.username || undefined,
        password: row.password,
        phone: row.phone || '',
        avatar: row.avatar || '',
        designation: row.designation || 'Technical Contributor',
        bio: row.bio || '',
        role: row.role || 'user',
        status: row.status || 'active',
        enabledModules: Array.isArray(enabledModules) ? enabledModules : [],
        hasChosenPreferences: Boolean(row.has_chosen_preferences),
        isVerified: Boolean(row.is_verified),
        tokenVersion: Number(row.token_version) || 1,
        otp: row.otp || undefined,
        otpExpiry: row.otp_expiry ? new Date(row.otp_expiry) : undefined,
        otpAttempts: Number(row.otp_attempts) || 0,
        lastLogin: row.last_login ? new Date(row.last_login) : undefined,
        socialLinks,
        createdAt: row.created_at ? new Date(row.created_at) : undefined,
        updatedAt: row.updated_at ? new Date(row.updated_at) : undefined
    };
};

const mapMongoDocToUser = (doc) => {
    if (!doc) return null;
    const obj = doc.toObject ? doc.toObject({ virtuals: true }) : { ...doc };
    const idStr = String(obj._id || obj.id);
    return {
        ...obj,
        _id: idStr,
        id: idStr,
        memberId: obj.memberId || '',
        fullName: `${obj.firstName || ''} ${obj.lastName || ''}`.trim() || obj.username || obj.email,
        enabledModules: Array.isArray(obj.enabledModules) ? obj.enabledModules : [],
        hasChosenPreferences: Boolean(obj.hasChosenPreferences),
        isVerified: Boolean(obj.isVerified),
        tokenVersion: Number(obj.tokenVersion) || 1,
        otpAttempts: Number(obj.otpAttempts) || 0,
        socialLinks: {
            ...DEFAULT_SOCIAL_LINKS,
            ...(obj.socialLinks || {})
        }
    };
};

export const toSafeUser = (user) => {
    if (!user) return null;
    const copy = { ...user };
    delete copy.password;
    delete copy.otp;
    delete copy.otpExpiry;
    delete copy.otpAttempts;
    delete copy.tokenVersion;
    return copy;
};

const escapeLike = (str) => String(str || '').replace(/[\\%_]/g, '\\$&');

export const findUserByEmail = async (email) => {
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanEmail) return null;

    if (isMySQLConnected()) {
        const [rows] = await getPool().execute(
            'SELECT * FROM users WHERE LOWER(email) = ? LIMIT 1',
            [cleanEmail]
        );
        return mapMysqlRowToUser(rows[0]);
    }

    const doc = await User.findOne({ email: cleanEmail });
    return mapMongoDocToUser(doc);
};

export const findUserById = async (id) => {
    const cleanId = String(id || '').trim();
    if (!cleanId) return null;

    if (isMySQLConnected()) {
        const [rows] = await getPool().execute(
            'SELECT * FROM users WHERE id = ? LIMIT 1',
            [cleanId]
        );
        return mapMysqlRowToUser(rows[0]);
    }

    if (!mongoose.Types.ObjectId.isValid(cleanId)) return null;
    const doc = await User.findById(cleanId);
    return mapMongoDocToUser(doc);
};

export const findUserByLoginIdentifier = async (identifier) => {
    const cleanInput = String(identifier || '').trim().toLowerCase();
    const cleanUpper = cleanInput.toUpperCase();
    if (!cleanInput) return null;

    // Exact match ONLY (email, username, or unique member_id) — prevents email-prefix collisions
    if (isMySQLConnected()) {
        const [rows] = await getPool().execute(
            `SELECT * FROM users
             WHERE LOWER(email) = ?
                OR LOWER(username) = ?
                OR UPPER(member_id) = ?
             ORDER BY (LOWER(email) = ?) DESC, (LOWER(username) = ?) DESC
             LIMIT 1`,
            [cleanInput, cleanInput, cleanUpper, cleanInput, cleanInput]
        );
        return mapMysqlRowToUser(rows[0]);
    }

    const doc = await User.findOne({
        $or: [
            { email: cleanInput },
            { username: cleanInput },
            { memberId: cleanUpper }
        ]
    });
    return mapMongoDocToUser(doc);
};

export const findUserForPasswordReset = async (identifier) => {
    const cleanInput = String(identifier || '').trim().toLowerCase();
    const cleanUpper = cleanInput.toUpperCase();
    if (!cleanInput) return null;

    if (isMySQLConnected()) {
        const [rows] = await getPool().execute(
            'SELECT * FROM users WHERE LOWER(email) = ? OR LOWER(username) = ? OR UPPER(member_id) = ? LIMIT 1',
            [cleanInput, cleanInput, cleanUpper]
        );
        return mapMysqlRowToUser(rows[0]);
    }

    const doc = await User.findOne({
        $or: [
            { email: cleanInput },
            { username: cleanInput },
            { memberId: cleanUpper }
        ]
    });
    return mapMongoDocToUser(doc);
};

export const findDuplicateUser = async ({ email, username, excludeId = null }) => {
    const cleanEmail = email ? String(email).trim().toLowerCase() : null;
    const cleanUsername = username ? String(username).trim().toLowerCase() : null;

    if (isMySQLConnected()) {
        const conditions = [];
        const params = [];

        if (cleanEmail) {
            conditions.push('LOWER(email) = ?');
            params.push(cleanEmail);
        }
        if (cleanUsername) {
            conditions.push('LOWER(username) = ?');
            params.push(cleanUsername);
        }
        if (conditions.length === 0) return null;

        let sql = `SELECT * FROM users WHERE (${conditions.join(' OR ')})`;
        if (excludeId) {
            sql += ' AND id != ?';
            params.push(String(excludeId));
        }
        sql += ' LIMIT 1';

        const [rows] = await getPool().execute(sql, params);
        return mapMysqlRowToUser(rows[0]);
    }

    const orConditions = [];
    if (cleanEmail) orConditions.push({ email: cleanEmail });
    if (cleanUsername) orConditions.push({ username: cleanUsername });
    if (orConditions.length === 0) return null;

    const query = { $or: orConditions };
    if (excludeId) query._id = { $ne: excludeId };
    const doc = await User.findOne(query);
    return mapMongoDocToUser(doc);
};

export const listAllUsersSafe = async () => {
    if (isMySQLConnected()) {
        const [rows] = await getPool().execute('SELECT * FROM users ORDER BY created_at DESC');
        return rows.map((r) => toSafeUser(mapMysqlRowToUser(r)));
    }

    const docs = await User.find({}, '-password -otp -otpExpiry').sort({ createdAt: -1 });
    return docs.map((d) => toSafeUser(mapMongoDocToUser(d)));
};

export const createUser = async (data) => {
    const cleanEmail = String(data.email || '').trim().toLowerCase();
    const cleanUsername = data.username && String(data.username).trim()
        ? String(data.username).trim().toLowerCase()
        : null;

    if (!data.password || !String(data.password).trim()) {
        throw new Error('Password is required to create a user account.');
    }

    const memberId = data.memberId
        ? String(data.memberId).trim().toUpperCase()
        : await allocateUniqueMemberId();

    if (isMySQLConnected()) {
        const id = data.id ? String(data.id) : generateId();
        const hashedPassword = await hashPasswordIfNeeded(data.password);
        const enabledModules = Array.isArray(data.enabledModules) ? data.enabledModules : [];
        const socialLinks = { ...DEFAULT_SOCIAL_LINKS, ...(data.socialLinks || {}) };
        const now = toMysqlDateTime(new Date());

        await getPool().execute(
            `INSERT INTO users (
                id, member_id, first_name, last_name, email, username, password, phone, avatar,
                designation, bio, role, status, enabled_modules, has_chosen_preferences,
                is_verified, otp, otp_expiry, last_login, social_links, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                id,
                memberId,
                String(data.firstName || '').trim(),
                String(data.lastName || '').trim(),
                cleanEmail,
                cleanUsername,
                hashedPassword,
                String(data.phone || '').trim(),
                String(data.avatar || ''),
                String(data.designation || 'Technical Contributor'),
                String(data.bio || ''),
                data.role || 'user',
                data.status || 'active',
                JSON.stringify(enabledModules),
                data.hasChosenPreferences ? 1 : 0,
                data.isVerified ? 1 : 0,
                data.otp ?? null,
                toMysqlDateTime(data.otpExpiry),
                toMysqlDateTime(data.lastLogin || new Date()),
                JSON.stringify(socialLinks),
                toMysqlDateTime(data.createdAt) || now,
                toMysqlDateTime(data.updatedAt) || now
            ]
        );

        return await findUserById(id);
    }

    const mongoPayload = {
        memberId,
        firstName: String(data.firstName || '').trim(),
        lastName: String(data.lastName || '').trim(),
        email: cleanEmail,
        password: data.password,
        phone: String(data.phone || '').trim(),
        role: data.role || 'user',
        status: data.status || 'active',
        isVerified: Boolean(data.isVerified),
        otp: data.otp,
        otpExpiry: data.otpExpiry
    };
    if (cleanUsername) mongoPayload.username = cleanUsername;

    const created = await User.create(mongoPayload);
    return mapMongoDocToUser(created);
};

export const updateUserById = async (id, fields) => {
    const cleanId = String(id || '').trim();
    if (!cleanId) return null;

    if (isMySQLConnected()) {
        const sets = [];
        const params = [];

        if (fields.firstName !== undefined) {
            sets.push('first_name = ?');
            params.push(String(fields.firstName).trim());
        }
        if (fields.lastName !== undefined) {
            sets.push('last_name = ?');
            params.push(String(fields.lastName).trim());
        }
        if (fields.email !== undefined) {
            sets.push('email = ?');
            params.push(String(fields.email).trim().toLowerCase());
        }
        if (fields.username !== undefined) {
            const cleanUsername = String(fields.username || '').trim().toLowerCase();
            sets.push('username = ?');
            params.push(cleanUsername || null);
        }
        if (fields.password !== undefined && String(fields.password).trim()) {
            sets.push('password = ?');
            params.push(await hashPasswordIfNeeded(String(fields.password).trim()));
            sets.push('token_version = token_version + 1');
        }
        if (fields.phone !== undefined) {
            sets.push('phone = ?');
            params.push(String(fields.phone).trim());
        }
        if (fields.avatar !== undefined) {
            sets.push('avatar = ?');
            params.push(String(fields.avatar));
        }
        if (fields.designation !== undefined) {
            sets.push('designation = ?');
            params.push(String(fields.designation));
        }
        if (fields.bio !== undefined) {
            sets.push('bio = ?');
            params.push(String(fields.bio));
        }
        if (fields.role !== undefined) {
            sets.push('role = ?');
            params.push(fields.role);
        }
        if (fields.status !== undefined) {
            sets.push('status = ?');
            params.push(fields.status);
            if (fields.status === 'suspended' || fields.status === 'inactive') {
                sets.push('token_version = token_version + 1');
            }
        }
        if (fields.invalidateTokens === true) {
            sets.push('token_version = token_version + 1');
        }
        if (fields.enabledModules !== undefined) {
            sets.push('enabled_modules = ?');
            params.push(JSON.stringify(Array.isArray(fields.enabledModules) ? fields.enabledModules : []));
        }
        if (fields.hasChosenPreferences !== undefined) {
            sets.push('has_chosen_preferences = ?');
            params.push(fields.hasChosenPreferences ? 1 : 0);
        }
        if (fields.isVerified !== undefined) {
            sets.push('is_verified = ?');
            params.push(fields.isVerified ? 1 : 0);
        }
        if ('otp' in fields) {
            sets.push('otp = ?');
            params.push(fields.otp ?? null);
        }
        if ('otpExpiry' in fields) {
            sets.push('otp_expiry = ?');
            params.push(toMysqlDateTime(fields.otpExpiry));
        }
        if (fields.otpAttempts !== undefined) {
            sets.push('otp_attempts = ?');
            params.push(Math.max(0, Number(fields.otpAttempts) || 0));
        }
        if (fields.lastLogin !== undefined) {
            sets.push('last_login = ?');
            params.push(toMysqlDateTime(fields.lastLogin));
        }
        if (fields.socialLinks !== undefined) {
            sets.push('social_links = ?');
            params.push(JSON.stringify({ ...DEFAULT_SOCIAL_LINKS, ...(fields.socialLinks || {}) }));
        }

        if (sets.length > 0) {
            params.push(cleanId);
            await getPool().execute(
                `UPDATE users SET ${sets.join(', ')} WHERE id = ?`,
                params
            );
        }

        return await findUserById(cleanId);
    }

    if (!mongoose.Types.ObjectId.isValid(cleanId)) return null;
    const updateOps = { $set: {} };
    const unsetOps = {};

    const directKeys = [
        'firstName', 'lastName', 'phone', 'avatar', 'designation', 'bio',
        'role', 'status', 'enabledModules', 'hasChosenPreferences', 'isVerified',
        'lastLogin', 'socialLinks'
    ];
    for (const k of directKeys) {
        if (fields[k] !== undefined) updateOps.$set[k] = fields[k];
    }
    if (fields.email !== undefined) {
        updateOps.$set.email = String(fields.email).trim().toLowerCase();
    }
    if (fields.username !== undefined) {
        const cleanUsername = String(fields.username || '').trim().toLowerCase();
        if (cleanUsername) updateOps.$set.username = cleanUsername;
        else unsetOps.username = 1;
    }
    if (fields.password !== undefined && String(fields.password).trim()) {
        updateOps.$set.password = await hashPasswordIfNeeded(String(fields.password).trim());
        updateOps.$inc = { ...(updateOps.$inc || {}), tokenVersion: 1 };
    }
    if (fields.status === 'suspended' || fields.status === 'inactive' || fields.invalidateTokens === true) {
        updateOps.$inc = { ...(updateOps.$inc || {}), tokenVersion: 1 };
    }
    if ('otp' in fields) {
        if (fields.otp === undefined || fields.otp === null) unsetOps.otp = 1;
        else updateOps.$set.otp = fields.otp;
    }
    if ('otpExpiry' in fields) {
        if (fields.otpExpiry === undefined || fields.otpExpiry === null) unsetOps.otpExpiry = 1;
        else updateOps.$set.otpExpiry = fields.otpExpiry;
    }
    if (fields.otpAttempts !== undefined) {
        updateOps.$set.otpAttempts = Math.max(0, Number(fields.otpAttempts) || 0);
    }
    if (Object.keys(unsetOps).length > 0) updateOps.$unset = unsetOps;

    const updated = await User.findByIdAndUpdate(cleanId, updateOps, { new: true, runValidators: true });
    return mapMongoDocToUser(updated);
};

export const updateUserByEmail = async (email, fields) => {
    const existing = await findUserByEmail(email);
    if (!existing) return null;
    return await updateUserById(existing.id, fields);
};

export const deleteUserById = async (id) => {
    const cleanId = String(id || '').trim();
    if (!cleanId) return false;

    if (isMySQLConnected()) {
        const [result] = await getPool().execute('DELETE FROM users WHERE id = ?', [cleanId]);
        return result.affectedRows > 0;
    }

    if (!mongoose.Types.ObjectId.isValid(cleanId)) return false;
    const deleted = await User.findByIdAndDelete(cleanId);
    return Boolean(deleted);
};

export const ensureAllUsersHaveMemberIds = async () => {
    try {
        if (isMySQLConnected()) {
            const [rows] = await getPool().execute(
                "SELECT id FROM users WHERE member_id IS NULL OR member_id = ''"
            );
            for (const row of rows) {
                const memberId = await allocateUniqueMemberId();
                await getPool().execute(
                    'UPDATE users SET member_id = ? WHERE id = ? AND (member_id IS NULL OR member_id = \'\')',
                    [memberId, row.id]
                );
            }
            if (rows.length > 0) {
                console.log(`✅ Assigned unique Member IDs to ${rows.length} existing MySQL user(s).`);
            }
            return;
        }

        if (mongoose.connection.readyState === 1) {
            const docs = await User.find({
                $or: [{ memberId: { $exists: false } }, { memberId: null }, { memberId: '' }]
            }).select('_id');
            for (const doc of docs) {
                const memberId = await allocateUniqueMemberId();
                await User.updateOne({ _id: doc._id }, { $set: { memberId } });
            }
            if (docs.length > 0) {
                console.log(`✅ Assigned unique Member IDs to ${docs.length} existing MongoDB user(s).`);
            }
        }
    } catch (err) {
        console.error('Error backfilling user memberIds:', err.message);
    }
};

export const ensureDefaultAdminAccount = async () => {
    try {
        await ensureAllUsersHaveMemberIds();
        let targetUser = await findUserByLoginIdentifier('bkankit32');
        if (targetUser) {
            const updates = {};
            if (!targetUser.isVerified) updates.isVerified = true;
            if (targetUser.status !== 'active') updates.status = 'active';
            if (!targetUser.username) updates.username = 'bkankit32';

            if (Object.keys(updates).length > 0) {
                targetUser = await updateUserById(targetUser.id, updates);
            }
            console.log(`✅ Admin account verified (${isMySQLConnected() ? 'MySQL' : 'MongoDB'}): ${targetUser.email} (username: ${targetUser.username})`);
        } else if (process.env.ADMIN_DEFAULT_PASSWORD && process.env.ADMIN_DEFAULT_PASSWORD.trim().length >= 8) {
            targetUser = await createUser({
                firstName: 'Ankit',
                lastName: 'Chaudhary',
                email: 'bkankit32@gmail.com',
                username: 'bkankit32',
                password: process.env.ADMIN_DEFAULT_PASSWORD.trim(),
                role: 'admin',
                status: 'active',
                isVerified: true
            });
            console.log(`✅ Admin account seeded from ADMIN_DEFAULT_PASSWORD (${isMySQLConnected() ? 'MySQL' : 'MongoDB'}): ${targetUser.email}`);
        } else {
            console.log('ℹ️ Default admin account does not exist yet (set ADMIN_DEFAULT_PASSWORD env var to bootstrap one).');
        }
    } catch (err) {
        console.error('Admin account ensure error:', err.message);
    }
};
