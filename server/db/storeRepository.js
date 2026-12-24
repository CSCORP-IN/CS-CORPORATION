import crypto from 'crypto';
import mongoose from 'mongoose';
import StoreSettings from '../models/StoreSettings.js';
import StoreProduct from '../models/StoreProduct.js';
import StoreOrder from '../models/StoreOrder.js';
import StoreMedia from '../models/StoreMedia.js';
import {
    getPool,
    isMySQLConnected,
    generateId,
    toMysqlDateTime
} from './mysql.js';

const UPI_SETTING_KEY = 'upi_config';

const buildSlug = (title) => {
    const base = String(title || 'service')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 80) || 'service';
    return `${base}-${crypto.randomBytes(3).toString('hex')}`;
};

export const generateOrderNumber = () => {
    const year = new Date().getFullYear();
    const rand = crypto.randomInt(10000, 99999);
    return `CS-${year}-${rand}`;
};

// ==========================================================
// STORE MEDIA (Persistent Binary Images in MongoDB ONLY)
// ==========================================================
export const saveStoreMedia = async ({
    buffer,
    mimeType,
    originalName = '',
    visibility = 'public',
    ownerUserId = '',
    ownerEmail = '',
    orderId = ''
}) => {
    if (mongoose.connection.readyState !== 1) {
        throw new Error('MongoDB is not connected. Cannot store cover/proof image right now.');
    }
    const cleanMime = String(mimeType || 'image/png').trim().slice(0, 100);
    const cleanName = String(originalName || '').trim().slice(0, 255);
    const cleanVis = visibility === 'private' ? 'private' : 'public';

    const doc = await StoreMedia.create({
        mimeType: cleanMime,
        originalName: cleanName,
        visibility: cleanVis,
        ownerUserId: String(ownerUserId || '').trim(),
        ownerEmail: String(ownerEmail || '').trim().toLowerCase(),
        orderId: String(orderId || '').trim(),
        data: buffer
    });
    return { id: doc._id.toString(), mimeType: cleanMime, originalName: cleanName, visibility: cleanVis };
};

export const findStoreMediaById = async (id) => {
    const cleanId = String(id || '').trim();
    if (!cleanId || mongoose.connection.readyState !== 1) return null;
    if (!mongoose.Types.ObjectId.isValid(cleanId)) return null;

    const doc = await StoreMedia.findById(cleanId);
    if (!doc) return null;
    return {
        id: doc._id.toString(),
        mimeType: doc.mimeType,
        originalName: doc.originalName,
        visibility: doc.visibility === 'private' ? 'private' : 'public',
        ownerUserId: doc.ownerUserId || '',
        ownerEmail: doc.ownerEmail || '',
        orderId: doc.orderId || '',
        data: doc.data
    };
};

export const deleteStoreMediaById = async (id) => {
    const cleanId = String(id || '').trim();
    if (!cleanId || mongoose.connection.readyState !== 1) return false;
    if (!mongoose.Types.ObjectId.isValid(cleanId)) return false;
    const deleted = await StoreMedia.findByIdAndDelete(cleanId);
    return Boolean(deleted);
};

/**
 * Ensures any pre-existing payment proof screenshots referenced in store_orders
 * are explicitly locked to visibility='private' in MongoDB.
 */
export const enforcePrivatePaymentProofs = async () => {
    try {
        if (mongoose.connection.readyState !== 1) return;
        const orders = await listAllStoreOrders();
        let updatedCount = 0;
        for (const o of orders) {
            const match = String(o.paymentProofUrl || '').trim().match(/^\/api\/store\/media\/([a-f0-9]{24})$/i);
            if (!match) continue;
            const res = await StoreMedia.updateOne(
                { _id: match[1], visibility: { $ne: 'private' } },
                {
                    $set: {
                        visibility: 'private',
                        ownerUserId: String(o.userId || ''),
                        ownerEmail: String(o.userEmail || '').toLowerCase(),
                        orderId: String(o.id || '')
                    }
                }
            );
            if (res.modifiedCount > 0) updatedCount += 1;
        }
        if (updatedCount > 0) {
            console.log(`🔒 Locked ${updatedCount} existing payment proof screenshot(s) to private visibility.`);
        }
    } catch (err) {
        console.error('Error enforcing private payment proofs:', err.message);
    }
};

// ==========================================================
// STORE UPI SETTINGS (Stores UPI ID only — QR generated at runtime)
// ==========================================================
const DEFAULT_UPI_SETTINGS = {
    upiId: '',
    payeeName: 'Chaudhary & Sons',
    paymentInstructions: 'Scan the UPI QR code using GPay, PhonePe, Paytm, or BHIM. After completing the payment, submit your 12-digit UTR / Reference Number below for instant verification.',
    updatedAt: null
};

const mapSettingsRow = (row) => {
    if (!row) return { ...DEFAULT_UPI_SETTINGS };
    return {
        upiId: row.upi_id || '',
        payeeName: row.payee_name || 'Chaudhary & Sons',
        paymentInstructions: row.payment_instructions || DEFAULT_UPI_SETTINGS.paymentInstructions,
        updatedAt: row.updated_at ? new Date(row.updated_at) : null
    };
};

export const getStoreUpiSettings = async () => {
    if (isMySQLConnected()) {
        const [rows] = await getPool().execute(
            'SELECT * FROM store_settings WHERE setting_key = ? LIMIT 1',
            [UPI_SETTING_KEY]
        );
        return mapSettingsRow(rows[0]);
    }

    const doc = await StoreSettings.findOne({ settingKey: UPI_SETTING_KEY }).lean();
    if (!doc) return { ...DEFAULT_UPI_SETTINGS };
    return {
        upiId: doc.upiId || '',
        payeeName: doc.payeeName || 'Chaudhary & Sons',
        paymentInstructions: doc.paymentInstructions || DEFAULT_UPI_SETTINGS.paymentInstructions,
        updatedAt: doc.updatedAt || null
    };
};

export const saveStoreUpiSettings = async (data) => {
    const upiId = String(data.upiId ?? '').trim();
    const payeeName = String(data.payeeName ?? 'Chaudhary & Sons').trim() || 'Chaudhary & Sons';
    const paymentInstructions = String(data.paymentInstructions ?? '').trim();

    if (isMySQLConnected()) {
        const now = toMysqlDateTime(new Date());
        await getPool().execute(
            `INSERT INTO store_settings (
                setting_key, upi_id, payee_name, payment_instructions, updated_at
            ) VALUES (?, ?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE
                upi_id = VALUES(upi_id),
                payee_name = VALUES(payee_name),
                payment_instructions = VALUES(payment_instructions),
                updated_at = VALUES(updated_at)`,
            [UPI_SETTING_KEY, upiId, payeeName, paymentInstructions || null, now]
        );
        return await getStoreUpiSettings();
    }

    const updated = await StoreSettings.findOneAndUpdate(
        { settingKey: UPI_SETTING_KEY },
        {
            settingKey: UPI_SETTING_KEY,
            upiId,
            payeeName,
            paymentInstructions
        },
        { new: true, upsert: true, setDefaultsOnInsert: true }
    ).lean();

    return {
        upiId: updated.upiId || '',
        payeeName: updated.payeeName || 'Chaudhary & Sons',
        paymentInstructions: updated.paymentInstructions || DEFAULT_UPI_SETTINGS.paymentInstructions,
        updatedAt: updated.updatedAt || new Date()
    };
};

// ==========================================================
// STORE PRODUCTS (MySQL primary, MongoDB fallback)
// ==========================================================
const VALID_PRODUCT_TYPES = new Set(['service', 'subscription', 'digital', 'physical']);
const VALID_BILLING_CYCLES = new Set(['month', 'hour', 'year']);
const VALID_VISIBILITIES = new Set(['active', 'coming_soon', 'hidden']);

const normalizeVisibility = (visibility, isActive) => {
    if (visibility && VALID_VISIBILITIES.has(visibility)) return visibility;
    if (isActive === false) return 'hidden';
    return 'active';
};

const normalizeBillingCycle = (productType, billingCycle) => {
    if (productType !== 'subscription') return null;
    const clean = String(billingCycle || '').trim().toLowerCase();
    return VALID_BILLING_CYCLES.has(clean) ? clean : 'month';
};

const mapProductRow = (row) => {
    if (!row) return null;
    return {
        _id: row.id,
        id: row.id,
        title: row.title,
        slug: row.slug,
        description: row.description,
        category: row.category || 'Digital Services',
        productType: row.product_type || 'service',
        billingCycle: row.billing_cycle || null,
        deliveryTimeline: row.delivery_timeline || '24-48 Hours',
        price: Number(row.price) || 0,
        originalPrice: row.original_price !== null && row.original_price !== undefined ? Number(row.original_price) : null,
        imageUrl: row.image_url || '',
        stockQty: row.stock_qty !== undefined && row.stock_qty !== null ? Number(row.stock_qty) : -1,
        isActive: (row.visibility ? row.visibility === 'active' : Boolean(row.is_active)),
        visibility: row.visibility || (row.is_active ? 'active' : 'hidden'),
        createdBy: row.created_by || '',
        createdAt: row.created_at ? new Date(row.created_at) : undefined,
        updatedAt: row.updated_at ? new Date(row.updated_at) : undefined
    };
};

const mapProductDoc = (doc) => {
    if (!doc) return null;
    const obj = typeof doc.toObject === 'function' ? doc.toObject() : doc;
    return {
        _id: String(obj._id || obj.id),
        id: String(obj._id || obj.id),
        title: obj.title,
        slug: obj.slug,
        description: obj.description,
        category: obj.category || 'Digital Services',
        productType: obj.productType || 'service',
        billingCycle: obj.billingCycle || null,
        deliveryTimeline: obj.deliveryTimeline || '24-48 Hours',
        price: Number(obj.price) || 0,
        originalPrice: obj.originalPrice !== null && obj.originalPrice !== undefined ? Number(obj.originalPrice) : null,
        imageUrl: obj.imageUrl || '',
        stockQty: obj.stockQty !== undefined && obj.stockQty !== null ? Number(obj.stockQty) : -1,
        isActive: obj.visibility ? obj.visibility === 'active' : obj.isActive !== false,
        visibility: obj.visibility || (obj.isActive === false ? 'hidden' : 'active'),
        createdBy: obj.createdBy || '',
        createdAt: obj.createdAt,
        updatedAt: obj.updatedAt
    };
};

export const listStoreProducts = async ({ includeInactive = false } = {}) => {
    if (isMySQLConnected()) {
        const sql = includeInactive
            ? 'SELECT * FROM store_products ORDER BY created_at DESC'
            : "SELECT * FROM store_products WHERE visibility IN ('active', 'coming_soon') ORDER BY created_at DESC";
        const [rows] = await getPool().execute(sql);
        return rows.map(mapProductRow);
    }

    const query = includeInactive
        ? {}
        : {
            $or: [
                { visibility: { $in: ['active', 'coming_soon'] } },
                { visibility: { $exists: false }, isActive: true }
            ]
        };
    const docs = await StoreProduct.find(query).sort({ createdAt: -1 });
    return docs.map(mapProductDoc);
};

export const findStoreProductById = async (id) => {
    const cleanId = String(id || '').trim();
    if (!cleanId) return null;

    if (isMySQLConnected()) {
        const [rows] = await getPool().execute(
            'SELECT * FROM store_products WHERE id = ? LIMIT 1',
            [cleanId]
        );
        return mapProductRow(rows[0]);
    }

    if (!mongoose.Types.ObjectId.isValid(cleanId)) return null;
    const doc = await StoreProduct.findById(cleanId);
    return mapProductDoc(doc);
};

export const createStoreProduct = async (data) => {
    const title = String(data.title || '').trim();
    const slug = data.slug ? String(data.slug).trim() : buildSlug(title);
    const description = String(data.description || '').trim();
    const category = String(data.category || 'Digital Services').trim() || 'Digital Services';
    const productType = VALID_PRODUCT_TYPES.has(data.productType) ? data.productType : 'service';
    const billingCycle = normalizeBillingCycle(productType, data.billingCycle);
    const deliveryTimeline = String(data.deliveryTimeline || '24-48 Hours').trim() || '24-48 Hours';
    const price = Math.max(0, Number(data.price) || 0);
    const originalPrice = (data.originalPrice !== undefined && data.originalPrice !== null && data.originalPrice !== '')
        ? Math.max(0, Number(data.originalPrice) || 0)
        : null;
    const imageUrl = String(data.imageUrl || '').trim();
    const stockQty = (data.stockQty !== undefined && data.stockQty !== null && data.stockQty !== '')
        ? Number(data.stockQty)
        : -1;
    const visibility = normalizeVisibility(data.visibility, data.isActive);
    const isActive = visibility === 'active';
    const createdBy = String(data.createdBy || '').trim().toLowerCase();

    if (isMySQLConnected()) {
        const id = generateId();
        const now = toMysqlDateTime(new Date());
        await getPool().execute(
            `INSERT INTO store_products (
                id, title, slug, description, category, product_type, billing_cycle, delivery_timeline,
                price, original_price, image_url, stock_qty, is_active, visibility, created_by, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                id, title, slug, description, category, productType, billingCycle, deliveryTimeline,
                price, originalPrice, imageUrl || null, Number.isNaN(stockQty) ? -1 : stockQty,
                isActive ? 1 : 0, visibility, createdBy || null, now, now
            ]
        );
        return await findStoreProductById(id);
    }

    const doc = await StoreProduct.create({
        title,
        slug,
        description,
        category,
        productType,
        billingCycle,
        deliveryTimeline,
        price,
        originalPrice,
        imageUrl,
        stockQty: Number.isNaN(stockQty) ? -1 : stockQty,
        isActive,
        visibility,
        createdBy
    });
    return mapProductDoc(doc);
};

export const updateStoreProductById = async (id, data) => {
    const cleanId = String(id || '').trim();
    if (!cleanId) return null;

    if (isMySQLConnected()) {
        const sets = [];
        const params = [];

        if (data.title !== undefined) { sets.push('title = ?'); params.push(String(data.title).trim()); }
        if (data.description !== undefined) { sets.push('description = ?'); params.push(String(data.description).trim()); }
        if (data.category !== undefined) { sets.push('category = ?'); params.push(String(data.category).trim() || 'Digital Services'); }
        if (data.productType !== undefined && VALID_PRODUCT_TYPES.has(data.productType)) {
            sets.push('product_type = ?');
            params.push(data.productType);
            sets.push('billing_cycle = ?');
            params.push(normalizeBillingCycle(data.productType, data.billingCycle));
        } else if (data.billingCycle !== undefined) {
            const cleanCycle = String(data.billingCycle || '').trim().toLowerCase();
            sets.push('billing_cycle = ?');
            params.push(VALID_BILLING_CYCLES.has(cleanCycle) ? cleanCycle : null);
        }
        if (data.deliveryTimeline !== undefined) {
            sets.push('delivery_timeline = ?');
            params.push(String(data.deliveryTimeline).trim() || '24-48 Hours');
        }
        if (data.price !== undefined) { sets.push('price = ?'); params.push(Math.max(0, Number(data.price) || 0)); }
        if (data.originalPrice !== undefined) {
            const val = (data.originalPrice === '' || data.originalPrice === null) ? null : Math.max(0, Number(data.originalPrice) || 0);
            sets.push('original_price = ?');
            params.push(val);
        }
        if (data.imageUrl !== undefined) { sets.push('image_url = ?'); params.push(String(data.imageUrl || '').trim() || null); }
        if (data.stockQty !== undefined) {
            const val = (data.stockQty === '' || data.stockQty === null) ? -1 : Number(data.stockQty);
            sets.push('stock_qty = ?');
            params.push(Number.isNaN(val) ? -1 : val);
        }
        if (data.visibility !== undefined && VALID_VISIBILITIES.has(data.visibility)) {
            sets.push('visibility = ?');
            params.push(data.visibility);
            sets.push('is_active = ?');
            params.push(data.visibility === 'active' ? 1 : 0);
        } else if (data.isActive !== undefined) {
            sets.push('is_active = ?');
            params.push(data.isActive ? 1 : 0);
            sets.push('visibility = ?');
            params.push(data.isActive ? 'active' : 'hidden');
        }

        if (sets.length > 0) {
            params.push(cleanId);
            await getPool().execute(`UPDATE store_products SET ${sets.join(', ')} WHERE id = ?`, params);
        }
        return await findStoreProductById(cleanId);
    }

    if (!mongoose.Types.ObjectId.isValid(cleanId)) return null;
    const updates = {};
    if (data.title !== undefined) updates.title = String(data.title).trim();
    if (data.description !== undefined) updates.description = String(data.description).trim();
    if (data.category !== undefined) updates.category = String(data.category).trim() || 'Digital Services';
    if (data.productType !== undefined && VALID_PRODUCT_TYPES.has(data.productType)) {
        updates.productType = data.productType;
        updates.billingCycle = normalizeBillingCycle(data.productType, data.billingCycle);
    } else if (data.billingCycle !== undefined) {
        const cleanCycle = String(data.billingCycle || '').trim().toLowerCase();
        updates.billingCycle = VALID_BILLING_CYCLES.has(cleanCycle) ? cleanCycle : null;
    }
    if (data.deliveryTimeline !== undefined) updates.deliveryTimeline = String(data.deliveryTimeline).trim() || '24-48 Hours';
    if (data.price !== undefined) updates.price = Math.max(0, Number(data.price) || 0);
    if (data.originalPrice !== undefined) {
        updates.originalPrice = (data.originalPrice === '' || data.originalPrice === null) ? null : Math.max(0, Number(data.originalPrice) || 0);
    }
    if (data.imageUrl !== undefined) updates.imageUrl = String(data.imageUrl || '').trim();
    if (data.stockQty !== undefined) {
        const val = (data.stockQty === '' || data.stockQty === null) ? -1 : Number(data.stockQty);
        updates.stockQty = Number.isNaN(val) ? -1 : val;
    }
    if (data.visibility !== undefined && VALID_VISIBILITIES.has(data.visibility)) {
        updates.visibility = data.visibility;
        updates.isActive = data.visibility === 'active';
    } else if (data.isActive !== undefined) {
        updates.isActive = Boolean(data.isActive);
        updates.visibility = data.isActive ? 'active' : 'hidden';
    }

    const updated = await StoreProduct.findByIdAndUpdate(cleanId, updates, { new: true });
    return mapProductDoc(updated);
};

export const deleteStoreProductById = async (id) => {
    const cleanId = String(id || '').trim();
    if (!cleanId) return false;

    if (isMySQLConnected()) {
        const [result] = await getPool().execute('DELETE FROM store_products WHERE id = ?', [cleanId]);
        return result.affectedRows > 0;
    }

    if (!mongoose.Types.ObjectId.isValid(cleanId)) return false;
    const deleted = await StoreProduct.findByIdAndDelete(cleanId);
    return Boolean(deleted);
};

export const decrementStoreProductStockAtomic = async (productId, qty = 1) => {
    const cleanId = String(productId || '').trim();
    const amount = Math.max(1, Math.floor(Number(qty) || 1));
    if (!cleanId) return false;

    if (isMySQLConnected()) {
        const [result] = await getPool().execute(
            'UPDATE store_products SET stock_qty = GREATEST(0, stock_qty - ?) WHERE id = ? AND stock_qty > 0',
            [amount, cleanId]
        );
        return result.affectedRows > 0;
    }

    if (!mongoose.Types.ObjectId.isValid(cleanId)) return false;
    const res = await StoreProduct.updateOne(
        { _id: cleanId, stockQty: { $gt: 0 } },
        [{ $set: { stockQty: { $max: [0, { $subtract: ['$stockQty', amount] }] } } }]
    );
    return res.modifiedCount > 0;
};

// ==========================================================
// STORE ORDERS (MySQL primary, MongoDB fallback)
// ==========================================================
const VALID_ORDER_STATUSES = new Set([
    'requested', 'accepted', 'rejected', 'payment_submitted', 'paid', 'fulfilled', 'cancelled'
]);

const VALID_PAYMENT_STATUSES = new Set(['unpaid', 'submitted', 'verified', 'rejected']);

const mapOrderRow = (row) => {
    if (!row) return null;
    return {
        _id: row.id,
        id: row.id,
        orderNumber: row.order_number,
        userId: row.user_id,
        userEmail: row.user_email,
        userName: row.user_name || '',
        userPhone: row.user_phone || '',
        customerNote: row.customer_note || '',
        productId: row.product_id,
        productTitle: row.product_title,
        productImage: row.product_image || '',
        productType: row.product_type || 'service',
        billingCycle: row.billing_cycle || null,
        unitPrice: Number(row.unit_price) || 0,
        quantity: Number(row.quantity) || 1,
        totalAmount: Number(row.total_amount) || 0,
        status: row.status || 'requested',
        adminNote: row.admin_note || '',
        paymentProvider: row.payment_provider || null,
        paymentUtr: row.payment_utr || '',
        paymentProofUrl: row.payment_proof_url || '',
        paymentStatus: row.payment_status || 'unpaid',
        paymentSubmittedAt: row.payment_submitted_at ? new Date(row.payment_submitted_at) : null,
        paidAt: row.paid_at ? new Date(row.paid_at) : null,
        fulfillmentLink: row.fulfillment_link || '',
        fulfillmentNote: row.fulfillment_note || '',
        fulfilledAt: row.fulfilled_at ? new Date(row.fulfilled_at) : null,
        createdAt: row.created_at ? new Date(row.created_at) : undefined,
        updatedAt: row.updated_at ? new Date(row.updated_at) : undefined
    };
};

const mapOrderDoc = (doc) => {
    if (!doc) return null;
    const obj = typeof doc.toObject === 'function' ? doc.toObject() : doc;
    return {
        _id: String(obj._id || obj.id),
        id: String(obj._id || obj.id),
        orderNumber: obj.orderNumber,
        userId: String(obj.userId || ''),
        userEmail: obj.userEmail || '',
        userName: obj.userName || '',
        userPhone: obj.userPhone || '',
        customerNote: obj.customerNote || '',
        productId: String(obj.productId || ''),
        productTitle: obj.productTitle || '',
        productImage: obj.productImage || '',
        productType: obj.productType || 'service',
        billingCycle: obj.billingCycle || null,
        unitPrice: Number(obj.unitPrice) || 0,
        quantity: Number(obj.quantity) || 1,
        totalAmount: Number(obj.totalAmount) || 0,
        status: obj.status || 'requested',
        adminNote: obj.adminNote || '',
        paymentProvider: obj.paymentProvider || null,
        paymentUtr: obj.paymentUtr || '',
        paymentProofUrl: obj.paymentProofUrl || '',
        paymentStatus: obj.paymentStatus || 'unpaid',
        paymentSubmittedAt: obj.paymentSubmittedAt || null,
        paidAt: obj.paidAt || null,
        fulfillmentLink: obj.fulfillmentLink || '',
        fulfillmentNote: obj.fulfillmentNote || '',
        fulfilledAt: obj.fulfilledAt || null,
        createdAt: obj.createdAt,
        updatedAt: obj.updatedAt
    };
};

export const createStoreOrder = async (data) => {
    const orderNumber = data.orderNumber || generateOrderNumber();
    const userId = String(data.userId || '');
    const userEmail = String(data.userEmail || '').trim().toLowerCase();
    const userName = String(data.userName || '').trim();
    const userPhone = String(data.userPhone || '').trim();
    const customerNote = String(data.customerNote || '').trim();
    const productId = String(data.productId || '');
    const productTitle = String(data.productTitle || '').trim();
    const productImage = String(data.productImage || '').trim();
    const productType = String(data.productType || 'service').trim();
    const billingCycle = normalizeBillingCycle(productType, data.billingCycle);
    const unitPrice = Math.max(0, Number(data.unitPrice) || 0);
    const quantity = Math.max(1, Math.min(100, Math.floor(Number(data.quantity) || 1)));
    const totalAmount = Number((unitPrice * quantity).toFixed(2));

    if (isMySQLConnected()) {
        const id = generateId();
        const now = toMysqlDateTime(new Date());
        await getPool().execute(
            `INSERT INTO store_orders (
                id, order_number, user_id, user_email, user_name, user_phone, customer_note,
                product_id, product_title, product_image, product_type, billing_cycle,
                unit_price, quantity, total_amount, status, payment_status, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'requested', 'unpaid', ?, ?)`,
            [
                id, orderNumber, userId, userEmail, userName, userPhone, customerNote || null,
                productId, productTitle, productImage || null, productType, billingCycle,
                unitPrice, quantity, totalAmount, now, now
            ]
        );
        return await findStoreOrderById(id);
    }

    const doc = await StoreOrder.create({
        orderNumber,
        userId,
        userEmail,
        userName,
        userPhone,
        customerNote,
        productId,
        productTitle,
        productImage,
        productType,
        billingCycle,
        unitPrice,
        quantity,
        totalAmount,
        status: 'requested',
        paymentStatus: 'unpaid'
    });
    return mapOrderDoc(doc);
};

export const findExistingOrderByUtr = async (utr, excludeOrderId = '') => {
    const cleanUtr = String(utr || '').trim().toLowerCase();
    const cleanExclude = String(excludeOrderId || '').trim();
    if (!cleanUtr) return null;

    if (isMySQLConnected()) {
        const [rows] = await getPool().execute(
            `SELECT id, order_number, status FROM store_orders
             WHERE LOWER(payment_utr) = ?
               AND status IN ('payment_submitted', 'paid', 'fulfilled')
               AND id <> ?
             LIMIT 1`,
            [cleanUtr, cleanExclude]
        );
        return rows[0] ? { id: rows[0].id, orderNumber: rows[0].order_number, status: rows[0].status } : null;
    }

    const escaped = cleanUtr.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const query = {
        paymentUtr: { $regex: new RegExp(`^${escaped}$`, 'i') },
        status: { $in: ['payment_submitted', 'paid', 'fulfilled'] }
    };
    if (cleanExclude && mongoose.Types.ObjectId.isValid(cleanExclude)) {
        query._id = { $ne: cleanExclude };
    }
    const doc = await StoreOrder.findOne(query).select('_id orderNumber status');
    return doc ? { id: doc._id.toString(), orderNumber: doc.orderNumber, status: doc.status } : null;
};

export const countOpenRequestedOrdersForUser = async ({ userId, email }) => {
    const cleanUserId = String(userId || '').trim();
    const cleanEmail = String(email || '').trim().toLowerCase();

    if (isMySQLConnected()) {
        const conditions = [];
        const params = [];
        if (cleanUserId) {
            conditions.push('user_id = ?');
            params.push(cleanUserId);
        }
        if (cleanEmail) {
            conditions.push('LOWER(user_email) = ?');
            params.push(cleanEmail);
        }
        if (conditions.length === 0) return 0;
        const [rows] = await getPool().execute(
            `SELECT COUNT(*) AS cnt FROM store_orders WHERE status = 'requested' AND (${conditions.join(' OR ')})`,
            params
        );
        return Number(rows[0]?.cnt || 0);
    }

    const orClauses = [];
    if (cleanUserId) orClauses.push({ userId: cleanUserId });
    if (cleanEmail) orClauses.push({ userEmail: cleanEmail });
    if (orClauses.length === 0) return 0;
    return await StoreOrder.countDocuments({ status: 'requested', $or: orClauses });
};

export const findStoreOrderById = async (id) => {
    const cleanId = String(id || '').trim();
    if (!cleanId) return null;

    if (isMySQLConnected()) {
        const [rows] = await getPool().execute(
            'SELECT * FROM store_orders WHERE id = ? LIMIT 1',
            [cleanId]
        );
        return mapOrderRow(rows[0]);
    }

    if (!mongoose.Types.ObjectId.isValid(cleanId)) return null;
    const doc = await StoreOrder.findById(cleanId);
    return mapOrderDoc(doc);
};

export const listStoreOrdersForUser = async ({ userId, email }) => {
    const cleanUserId = String(userId || '').trim();
    const cleanEmail = String(email || '').trim().toLowerCase();

    if (isMySQLConnected()) {
        const conditions = [];
        const params = [];
        if (cleanUserId) {
            conditions.push('user_id = ?');
            params.push(cleanUserId);
        }
        if (cleanEmail) {
            conditions.push('LOWER(user_email) = ?');
            params.push(cleanEmail);
        }
        if (conditions.length === 0) return [];
        const [rows] = await getPool().execute(
            `SELECT * FROM store_orders WHERE ${conditions.join(' OR ')} ORDER BY created_at DESC`,
            params
        );
        return rows.map(mapOrderRow);
    }

    const orClauses = [];
    if (cleanUserId) orClauses.push({ userId: cleanUserId });
    if (cleanEmail) orClauses.push({ userEmail: cleanEmail });
    if (orClauses.length === 0) return [];
    const docs = await StoreOrder.find({ $or: orClauses }).sort({ createdAt: -1 });
    return docs.map(mapOrderDoc);
};

export const listAllStoreOrders = async ({ status } = {}) => {
    const filterStatus = status && VALID_ORDER_STATUSES.has(status) ? status : null;

    if (isMySQLConnected()) {
        if (filterStatus) {
            const [rows] = await getPool().execute(
                'SELECT * FROM store_orders WHERE status = ? ORDER BY created_at DESC',
                [filterStatus]
            );
            return rows.map(mapOrderRow);
        }
        const [rows] = await getPool().execute('SELECT * FROM store_orders ORDER BY created_at DESC');
        return rows.map(mapOrderRow);
    }

    const query = filterStatus ? { status: filterStatus } : {};
    const docs = await StoreOrder.find(query).sort({ createdAt: -1 });
    return docs.map(mapOrderDoc);
};

export const updateStoreOrderById = async (id, data) => {
    const cleanId = String(id || '').trim();
    if (!cleanId) return null;

    if (isMySQLConnected()) {
        const sets = [];
        const params = [];

        if (data.status !== undefined && VALID_ORDER_STATUSES.has(data.status)) {
            sets.push('status = ?');
            params.push(data.status);
        }
        if (data.adminNote !== undefined) {
            sets.push('admin_note = ?');
            params.push(data.adminNote ? String(data.adminNote).trim() : null);
        }
        if (data.paymentProvider !== undefined) {
            sets.push('payment_provider = ?');
            params.push(data.paymentProvider || null);
        }
        if (data.paymentUtr !== undefined) {
            sets.push('payment_utr = ?');
            params.push(data.paymentUtr ? String(data.paymentUtr).trim() : null);
        }
        if (data.paymentProofUrl !== undefined) {
            sets.push('payment_proof_url = ?');
            params.push(data.paymentProofUrl ? String(data.paymentProofUrl).trim() : null);
        }
        if (data.paymentStatus !== undefined && VALID_PAYMENT_STATUSES.has(data.paymentStatus)) {
            sets.push('payment_status = ?');
            params.push(data.paymentStatus);
        }
        if (data.paymentSubmittedAt !== undefined) {
            sets.push('payment_submitted_at = ?');
            params.push(toMysqlDateTime(data.paymentSubmittedAt));
        }
        if (data.paidAt !== undefined) {
            sets.push('paid_at = ?');
            params.push(toMysqlDateTime(data.paidAt));
        }
        if (data.fulfillmentLink !== undefined) {
            sets.push('fulfillment_link = ?');
            params.push(data.fulfillmentLink ? String(data.fulfillmentLink).trim() : null);
        }
        if (data.fulfillmentNote !== undefined) {
            sets.push('fulfillment_note = ?');
            params.push(data.fulfillmentNote ? String(data.fulfillmentNote).trim() : null);
        }
        if (data.fulfilledAt !== undefined) {
            sets.push('fulfilled_at = ?');
            params.push(toMysqlDateTime(data.fulfilledAt));
        }

        if (sets.length > 0) {
            params.push(cleanId);
            await getPool().execute(`UPDATE store_orders SET ${sets.join(', ')} WHERE id = ?`, params);
        }
        return await findStoreOrderById(cleanId);
    }

    if (!mongoose.Types.ObjectId.isValid(cleanId)) return null;
    const updates = {};
    if (data.status !== undefined && VALID_ORDER_STATUSES.has(data.status)) updates.status = data.status;
    if (data.adminNote !== undefined) updates.adminNote = String(data.adminNote || '').trim();
    if (data.paymentProvider !== undefined) updates.paymentProvider = data.paymentProvider;
    if (data.paymentUtr !== undefined) updates.paymentUtr = String(data.paymentUtr || '').trim();
    if (data.paymentProofUrl !== undefined) updates.paymentProofUrl = String(data.paymentProofUrl || '').trim();
    if (data.paymentStatus !== undefined && VALID_PAYMENT_STATUSES.has(data.paymentStatus)) updates.paymentStatus = data.paymentStatus;
    if (data.paymentSubmittedAt !== undefined) updates.paymentSubmittedAt = data.paymentSubmittedAt;
    if (data.paidAt !== undefined) updates.paidAt = data.paidAt;
    if (data.fulfillmentLink !== undefined) updates.fulfillmentLink = String(data.fulfillmentLink || '').trim();
    if (data.fulfillmentNote !== undefined) updates.fulfillmentNote = String(data.fulfillmentNote || '').trim();
    if (data.fulfilledAt !== undefined) updates.fulfilledAt = data.fulfilledAt;

    const updated = await StoreOrder.findByIdAndUpdate(cleanId, updates, { new: true });
    return mapOrderDoc(updated);
};
