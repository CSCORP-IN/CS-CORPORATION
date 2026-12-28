import { isMySQLConnected, getPool, parseJsonSafe, toMysqlDateTime, generateId } from './mysql.js';
import CVResume from '../models/CVResume.js';

const MAX_RESUMES_PER_USER = 25;

const normalizeEmail = (email) => String(email || '').trim().toLowerCase();

const sanitizeCvId = (rawId) => {
    const clean = String(rawId || '')
        .trim()
        .replace(/[^a-zA-Z0-9_-]/g, '')
        .slice(0, 72);
    return clean || `cv-${generateId()}`;
};

const mapMysqlRowToRecord = (row) => ({
    id: row.id,
    title: row.title || 'Untitled CV',
    templateId: row.template_id || 'cscorp-signature',
    accentColor: row.accent_color || null,
    fontOverride: row.font_override || 'default',
    density: row.density || 'balanced',
    hiddenSections: parseJsonSafe(row.hidden_sections, []),
    data: parseJsonSafe(row.cv_data, {}),
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString(),
    updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : new Date().toISOString()
});

const mapMongoDocToRecord = (doc) => ({
    id: doc.cvId,
    title: doc.title || 'Untitled CV',
    templateId: doc.templateId || 'cscorp-signature',
    accentColor: doc.accentColor || null,
    fontOverride: doc.fontOverride || 'default',
    density: doc.density || 'balanced',
    hiddenSections: Array.isArray(doc.hiddenSections) ? doc.hiddenSections : [],
    data: doc.data || {},
    createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : new Date().toISOString(),
    updatedAt: doc.updatedAt ? new Date(doc.updatedAt).toISOString() : new Date().toISOString()
});

/**
 * List all saved CVs owned by the authenticated user (newest updated first).
 */
export const listUserResumes = async ({ userId, userEmail }) => {
    const email = normalizeEmail(userEmail);
    const uid = String(userId || email);

    if (isMySQLConnected()) {
        const pool = getPool();
        const [rows] = await pool.query(
            `SELECT * FROM cv_resumes
             WHERE user_email = ? OR user_id = ?
             ORDER BY updated_at DESC
             LIMIT ?`,
            [email, uid, MAX_RESUMES_PER_USER]
        );
        return rows.map(mapMysqlRowToRecord);
    }

    const docs = await CVResume.find({ $or: [{ userEmail: email }, { userId: uid }] })
        .sort({ updatedAt: -1 })
        .limit(MAX_RESUMES_PER_USER)
        .lean();
    return docs.map(mapMongoDocToRecord);
};

/**
 * Create or update a single CV record strictly scoped to the authenticated owner.
 */
export const upsertUserResume = async ({ userId, userEmail, record }) => {
    const email = normalizeEmail(userEmail);
    const uid = String(userId || email);
    const cvId = sanitizeCvId(record?.id);

    const title = String(record?.title || record?.data?.personal?.fullName || 'Untitled CV').slice(0, 240);
    const templateId = String(record?.templateId || 'cscorp-signature').slice(0, 72);
    const accentColor = record?.accentColor ? String(record.accentColor).slice(0, 32) : null;
    const fontOverride = String(record?.fontOverride || 'default').slice(0, 60);
    const density = ['compact', 'balanced', 'airy'].includes(record?.density) ? record.density : 'balanced';
    const hiddenSections = Array.isArray(record?.hiddenSections)
        ? record.hiddenSections.map((s) => String(s).slice(0, 40)).slice(0, 20)
        : [];
    const data = record?.data && typeof record.data === 'object' ? record.data : {};
    const nowIso = new Date().toISOString();

    if (isMySQLConnected()) {
        const pool = getPool();
        // Check if this ID already exists under a DIFFERENT user (prevent ID collision/hijack)
        const [existingRows] = await pool.query(
            'SELECT id, user_email, user_id FROM cv_resumes WHERE id = ? LIMIT 1',
            [cvId]
        );

        let targetId = cvId;
        if (existingRows.length > 0) {
            const ownerMatch =
                normalizeEmail(existingRows[0].user_email) === email ||
                String(existingRows[0].user_id) === uid;
            if (!ownerMatch) {
                // Assign a fresh unique ID owned by this user instead of colliding
                targetId = `cv-${generateId()}`;
            }
        } else {
            // Enforce per-user cap on new records
            const [countRows] = await pool.query(
                'SELECT COUNT(*) AS cnt FROM cv_resumes WHERE user_email = ? OR user_id = ?',
                [email, uid]
            );
            if ((countRows[0]?.cnt || 0) >= MAX_RESUMES_PER_USER) {
                const err = new Error(`Maximum limit of ${MAX_RESUMES_PER_USER} saved CVs reached. Please delete an older CV first.`);
                err.statusCode = 400;
                throw err;
            }
        }

        const nowSql = toMysqlDateTime(nowIso);
        await pool.query(
            `INSERT INTO cv_resumes
                (id, user_id, user_email, title, template_id, accent_color, font_override, density, hidden_sections, cv_data, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE
                title = VALUES(title),
                template_id = VALUES(template_id),
                accent_color = VALUES(accent_color),
                font_override = VALUES(font_override),
                density = VALUES(density),
                hidden_sections = VALUES(hidden_sections),
                cv_data = VALUES(cv_data),
                updated_at = VALUES(updated_at)`,
            [
                targetId,
                uid,
                email,
                title,
                templateId,
                accentColor,
                fontOverride,
                density,
                JSON.stringify(hiddenSections),
                JSON.stringify(data),
                nowSql,
                nowSql
            ]
        );

        return {
            id: targetId,
            title,
            templateId,
            accentColor,
            fontOverride,
            density,
            hiddenSections,
            data,
            updatedAt: nowIso
        };
    }

    // MongoDB fallback
    const existing = await CVResume.findOne({ cvId, userEmail: email });
    if (!existing) {
        const count = await CVResume.countDocuments({ userEmail: email });
        if (count >= MAX_RESUMES_PER_USER) {
            const err = new Error(`Maximum limit of ${MAX_RESUMES_PER_USER} saved CVs reached. Please delete an older CV first.`);
            err.statusCode = 400;
            throw err;
        }
    }

    const updated = await CVResume.findOneAndUpdate(
        { cvId, userEmail: email },
        {
            $set: {
                userId: uid,
                userEmail: email,
                title,
                templateId,
                accentColor,
                fontOverride,
                density,
                hiddenSections,
                data
            }
        },
        { new: true, upsert: true, setDefaultsOnInsert: true }
    ).lean();

    return mapMongoDocToRecord(updated);
};

/**
 * Delete a single CV strictly owned by the authenticated user.
 */
export const deleteUserResume = async ({ userId, userEmail, cvId }) => {
    const email = normalizeEmail(userEmail);
    const uid = String(userId || email);
    const cleanId = sanitizeCvId(cvId);

    if (isMySQLConnected()) {
        const pool = getPool();
        const [result] = await pool.query(
            'DELETE FROM cv_resumes WHERE id = ? AND (user_email = ? OR user_id = ?)',
            [cleanId, email, uid]
        );
        return result.affectedRows > 0;
    }

    const res = await CVResume.deleteOne({
        cvId: cleanId,
        $or: [{ userEmail: email }, { userId: uid }]
    });
    return res.deletedCount > 0;
};
