import mongoose from 'mongoose';
import Article from '../models/Article.js';
import Enquiry from '../models/Enquiry.js';
import ThankYouWish from '../models/ThankYouWish.js';
import {
    getPool,
    isMySQLConnected,
    generateId,
    toMysqlDateTime
} from './mysql.js';

// ==========================================================
// ARTICLES (Hostinger MySQL primary, MongoDB fallback)
// ==========================================================
const mapArticleRow = (row) => {
    if (!row) return null;
    return {
        _id: row.id,
        id: row.id,
        title: row.title,
        excerpt: row.excerpt,
        content: row.content,
        author: row.author,
        authorEmail: row.author_email || undefined,
        category: row.category,
        date: row.date,
        status: row.status || 'pending',
        createdAt: row.created_at ? new Date(row.created_at) : undefined,
        updatedAt: row.updated_at ? new Date(row.updated_at) : undefined
    };
};

export const listArticles = async () => {
    if (isMySQLConnected()) {
        const [rows] = await getPool().execute(
            'SELECT * FROM articles ORDER BY created_at DESC'
        );
        return rows.map(mapArticleRow);
    }
    return await Article.find().sort({ createdAt: -1 });
};

export const listArticlesForUser = async (email, fullName) => {
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanName = String(fullName || '').trim();

    if (isMySQLConnected()) {
        const conditions = [];
        const params = [];
        if (cleanEmail) {
            conditions.push('LOWER(author_email) = ?');
            params.push(cleanEmail);
        }
        if (cleanName) {
            conditions.push('author = ?');
            params.push(cleanName);
        }
        if (conditions.length === 0) return [];
        const [rows] = await getPool().execute(
            `SELECT * FROM articles WHERE ${conditions.join(' OR ')} ORDER BY created_at DESC`,
            params
        );
        return rows.map(mapArticleRow);
    }

    return await Article.find({
        $or: [
            { authorEmail: cleanEmail },
            { author: cleanName }
        ]
    }).sort({ createdAt: -1 });
};

export const createArticle = async (data) => {
    if (isMySQLConnected()) {
        const id = data.id ? String(data.id) : generateId();
        const now = toMysqlDateTime(new Date());
        const authorEmail = data.authorEmail ? String(data.authorEmail).trim().toLowerCase() : null;
        const dateStr = data.date || new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
        const status = ['pending', 'approved', 'rejected'].includes(data.status) ? data.status : 'pending';

        await getPool().execute(
            `INSERT INTO articles (
                id, title, excerpt, content, author, author_email, category, date, status, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                id,
                String(data.title || ''),
                String(data.excerpt || ''),
                String(data.content || ''),
                String(data.author || 'Anonymous'),
                authorEmail,
                String(data.category || 'General'),
                String(dateStr),
                status,
                now,
                now
            ]
        );

        const [rows] = await getPool().execute('SELECT * FROM articles WHERE id = ? LIMIT 1', [id]);
        return mapArticleRow(rows[0]);
    }

    return await Article.create({
        ...data,
        status: data.status || 'pending'
    });
};

export const updateArticleById = async (id, data) => {
    const cleanId = String(id || '').trim();
    if (!cleanId) return null;

    if (isMySQLConnected()) {
        const sets = [];
        const params = [];
        if (data.title !== undefined) { sets.push('title = ?'); params.push(String(data.title)); }
        if (data.excerpt !== undefined) { sets.push('excerpt = ?'); params.push(String(data.excerpt)); }
        if (data.content !== undefined) { sets.push('content = ?'); params.push(String(data.content)); }
        if (data.author !== undefined) { sets.push('author = ?'); params.push(String(data.author)); }
        if (data.authorEmail !== undefined) {
            sets.push('author_email = ?');
            params.push(data.authorEmail ? String(data.authorEmail).trim().toLowerCase() : null);
        }
        if (data.category !== undefined) { sets.push('category = ?'); params.push(String(data.category)); }
        if (data.date !== undefined) { sets.push('date = ?'); params.push(String(data.date)); }
        if (data.status !== undefined && ['pending', 'approved', 'rejected'].includes(data.status)) {
            sets.push('status = ?');
            params.push(data.status);
        }

        if (sets.length > 0) {
            params.push(cleanId);
            await getPool().execute(`UPDATE articles SET ${sets.join(', ')} WHERE id = ?`, params);
        }

        const [rows] = await getPool().execute('SELECT * FROM articles WHERE id = ? LIMIT 1', [cleanId]);
        return mapArticleRow(rows[0]);
    }

    if (!mongoose.Types.ObjectId.isValid(cleanId)) return null;
    return await Article.findByIdAndUpdate(cleanId, data, { new: true });
};

export const deleteArticleById = async (id) => {
    const cleanId = String(id || '').trim();
    if (!cleanId) return false;

    if (isMySQLConnected()) {
        const [result] = await getPool().execute('DELETE FROM articles WHERE id = ?', [cleanId]);
        return result.affectedRows > 0;
    }

    if (!mongoose.Types.ObjectId.isValid(cleanId)) return false;
    const deleted = await Article.findByIdAndDelete(cleanId);
    return Boolean(deleted);
};

// ==========================================================
// ENQUIRIES (Course Leads + Contact Form Submissions)
// ==========================================================
const mapEnquiryRow = (row) => {
    if (!row) return null;
    return {
        _id: row.id,
        id: row.id,
        name: row.name,
        email: row.email,
        phone: row.phone || undefined,
        selectedItem: row.selected_item,
        itemType: row.item_type || 'module',
        message: row.message || undefined,
        status: row.status || 'new',
        createdAt: row.created_at ? new Date(row.created_at) : undefined
    };
};

export const listEnquiries = async () => {
    if (isMySQLConnected()) {
        const [rows] = await getPool().execute(
            'SELECT * FROM enquiries ORDER BY created_at DESC'
        );
        return rows.map(mapEnquiryRow);
    }
    return await Enquiry.find().sort({ createdAt: -1 });
};

export const listEnquiriesByEmail = async (email) => {
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanEmail) return [];

    if (isMySQLConnected()) {
        const [rows] = await getPool().execute(
            'SELECT * FROM enquiries WHERE LOWER(email) = ? ORDER BY created_at DESC',
            [cleanEmail]
        );
        return rows.map(mapEnquiryRow);
    }
    return await Enquiry.find({ email: cleanEmail }).sort({ createdAt: -1 });
};

export const createEnquiry = async (data) => {
    if (isMySQLConnected()) {
        const id = data.id ? String(data.id) : generateId();
        const now = toMysqlDateTime(new Date());
        const status = ['new', 'contacted', 'enrolled', 'closed'].includes(data.status) ? data.status : 'new';

        await getPool().execute(
            `INSERT INTO enquiries (
                id, name, email, phone, selected_item, item_type, message, status, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                id,
                String(data.name || '').trim(),
                String(data.email || '').trim().toLowerCase(),
                data.phone ? String(data.phone).trim() : null,
                String(data.selectedItem || 'General Inquiry'),
                String(data.itemType || 'module'),
                data.message ? String(data.message).trim() : null,
                status,
                now
            ]
        );

        const [rows] = await getPool().execute('SELECT * FROM enquiries WHERE id = ? LIMIT 1', [id]);
        return mapEnquiryRow(rows[0]);
    }

    if (mongoose.connection.readyState === 1) {
        return await Enquiry.create({
            name: String(data.name || '').trim(),
            email: String(data.email || '').trim().toLowerCase(),
            phone: data.phone ? String(data.phone).trim() : undefined,
            selectedItem: data.selectedItem,
            itemType: data.itemType || 'module',
            message: data.message ? String(data.message).trim() : undefined,
            status: data.status || 'new'
        });
    }

    return null;
};

export const updateEnquiryById = async (id, data) => {
    const cleanId = String(id || '').trim();
    if (!cleanId) return null;

    if (isMySQLConnected()) {
        const sets = [];
        const params = [];
        if (data.name !== undefined) { sets.push('name = ?'); params.push(String(data.name).trim()); }
        if (data.email !== undefined) { sets.push('email = ?'); params.push(String(data.email).trim().toLowerCase()); }
        if (data.phone !== undefined) { sets.push('phone = ?'); params.push(data.phone ? String(data.phone).trim() : null); }
        if (data.selectedItem !== undefined) { sets.push('selected_item = ?'); params.push(String(data.selectedItem)); }
        if (data.itemType !== undefined) { sets.push('item_type = ?'); params.push(String(data.itemType)); }
        if (data.message !== undefined) { sets.push('message = ?'); params.push(data.message ? String(data.message).trim() : null); }
        if (data.status !== undefined && ['new', 'contacted', 'enrolled', 'closed'].includes(data.status)) {
            sets.push('status = ?');
            params.push(data.status);
        }

        if (sets.length > 0) {
            params.push(cleanId);
            await getPool().execute(`UPDATE enquiries SET ${sets.join(', ')} WHERE id = ?`, params);
        }

        const [rows] = await getPool().execute('SELECT * FROM enquiries WHERE id = ? LIMIT 1', [cleanId]);
        return mapEnquiryRow(rows[0]);
    }

    if (!mongoose.Types.ObjectId.isValid(cleanId)) return null;
    return await Enquiry.findByIdAndUpdate(cleanId, data, { new: true });
};

export const deleteEnquiryById = async (id) => {
    const cleanId = String(id || '').trim();
    if (!cleanId) return false;

    if (isMySQLConnected()) {
        const [result] = await getPool().execute('DELETE FROM enquiries WHERE id = ?', [cleanId]);
        return result.affectedRows > 0;
    }

    if (!mongoose.Types.ObjectId.isValid(cleanId)) return false;
    const deleted = await Enquiry.findByIdAndDelete(cleanId);
    return Boolean(deleted);
};

// ==========================================================
// THANK YOU WISHES
// ==========================================================
const mapWishRow = (row) => {
    if (!row) return null;
    return {
        _id: row.id,
        id: row.id,
        name: row.name || 'Dost',
        message: row.message,
        avatar: row.avatar || '🎉',
        createdAt: row.created_at ? new Date(row.created_at) : undefined
    };
};

export const listThankYouWishes = async (limit = 50) => {
    const safeLimit = Math.max(1, Math.min(200, Number(limit) || 50));

    if (isMySQLConnected()) {
        const [rows] = await getPool().execute(
            `SELECT * FROM thankyou_wishes ORDER BY created_at DESC LIMIT ${safeLimit}`
        );
        return rows.map(mapWishRow);
    }

    if (mongoose.connection.readyState === 1) {
        return await ThankYouWish.find().sort({ createdAt: -1 }).limit(safeLimit);
    }

    return null;
};

export const createThankYouWish = async ({ name, message, avatar }) => {
    if (isMySQLConnected()) {
        const id = generateId();
        const now = toMysqlDateTime(new Date());
        await getPool().execute(
            `INSERT INTO thankyou_wishes (id, name, message, avatar, created_at)
             VALUES (?, ?, ?, ?, ?)`,
            [id, name || 'Dost', message, avatar || '🎉', now]
        );
        const [rows] = await getPool().execute('SELECT * FROM thankyou_wishes WHERE id = ? LIMIT 1', [id]);
        return mapWishRow(rows[0]);
    }

    if (mongoose.connection.readyState === 1) {
        return await ThankYouWish.create({
            name: name || 'Dost',
            message,
            avatar: avatar || '🎉'
        });
    }

    return null;
};
