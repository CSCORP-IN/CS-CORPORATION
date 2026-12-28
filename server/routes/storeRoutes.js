import express from 'express';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import path from 'path';
import {
    requireAuth,
    requireAdmin,
    signStoreProofToken,
    verifyStoreProofToken,
    extractTokenFromRequest,
    verifyTokenString,
    isRequestFromAdmin
} from '../middleware/auth.js';
import { findUserById, findUserByEmail, listAllUsersSafe } from '../db/userRepository.js';
import {
    saveStoreMedia,
    findStoreMediaById,
    deleteStoreMediaById,
    getStoreUpiSettings,
    saveStoreUpiSettings,
    listStoreProducts,
    findStoreProductById,
    createStoreProduct,
    updateStoreProductById,
    deleteStoreProductById,
    decrementStoreProductStockAtomic,
    createStoreOrder,
    findStoreOrderById,
    findExistingOrderByUtr,
    countOpenRequestedOrdersForUser,
    listStoreOrdersForUser,
    listAllStoreOrders,
    updateStoreOrderById
} from '../db/storeRepository.js';
import {
    sendStoreOrderRequestedEmails,
    sendStoreOrderDecisionEmail,
    sendStorePaymentSubmittedEmail,
    sendStorePaymentDecisionEmail,
    sendStoreOrderFulfilledEmail,
    sendStoreAnnouncementEmail
} from '../utils/emailService.js';
import {
    listAnnouncementTemplates,
    createAnnouncementTemplate,
    updateAnnouncementTemplate,
    deleteAnnouncementTemplate
} from '../db/announcementTemplateRepository.js';

const router = express.Router();

const ALLOWED_IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif']);
const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
const MAX_OPEN_REQUESTED_ORDERS = 5;

const storeOrderRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 15,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { success: false, message: 'Too many order requests. Please wait a few minutes before trying again.' }
});

const storePaymentRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 15,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { success: false, message: 'Too many payment submission attempts. Please try again shortly.' }
});

const storeBroadcastRateLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: 10,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { success: false, message: 'Broadcast email limit reached for this hour. Please try again later.' }
});

/**
 * Inspect actual binary magic bytes to prevent MIME/extension spoofing (e.g., HTML/SVG masquerading as PNG).
 */
const detectImageMimeFromBuffer = (buf) => {
    if (!Buffer.isBuffer(buf) || buf.length < 12) return null;
    // JPEG: FF D8 FF
    if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
    // PNG: 89 50 4E 47 0D 0A 1A 0A
    if (
        buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47 &&
        buf[4] === 0x0d && buf[5] === 0x0a && buf[6] === 0x1a && buf[7] === 0x0a
    ) return 'image/png';
    // GIF: GIF87a or GIF89a
    if (
        buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38 &&
        (buf[4] === 0x37 || buf[4] === 0x39) && buf[5] === 0x61
    ) return 'image/gif';
    // WEBP: RIFF....WEBP
    if (
        buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46 &&
        buf[8] === 0x57 && buf[9] === 0x45 && buf[10] === 0x42 && buf[11] === 0x50
    ) return 'image/webp';
    return null;
};

const isSafeHttpUrl = (raw) => {
    const val = String(raw || '').trim();
    if (!val) return true;
    try {
        const parsed = new URL(val);
        return parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch {
        return false;
    }
};

const isSafeImageUrl = (raw) => {
    const val = String(raw || '').trim();
    if (!val) return true;
    if (/^\/api\/store\/media\/[a-f0-9]{24}$/i.test(val)) return true;
    if (/^\/uploads\/images\/[a-zA-Z0-9._-]+$/.test(val)) return true;
    return isSafeHttpUrl(val);
};

// Use memory storage and persist product cover & payment proof images in MongoDB
// so uploaded media survives every git redeploy without bloating MySQL.
const storeImageUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024, files: 1 },
    fileFilter: (req, file, cb) => {
        const ext = path.extname(file.originalname || '').toLowerCase();
        const mime = String(file.mimetype || '').toLowerCase();
        if (!ALLOWED_IMAGE_EXTS.has(ext) || !ALLOWED_IMAGE_MIMES.has(mime)) {
            return cb(new Error('Only JPG, PNG, WEBP, and GIF images are allowed (max 5 MB).'));
        }
        return cb(null, true);
    }
});

// Serve persistent store images stored in MongoDB:
// - Public covers: freely accessible with sandbox CSP + immutable cache
// - Private payment proof screenshots: require valid scoped proof token (?pt=) OR verified owner/admin Bearer token
router.get('/media/:id', async (req, res) => {
    try {
        const media = await findStoreMediaById(req.params.id);
        if (!media || !media.data) {
            return res.status(404).json({ success: false, message: 'Image not found.' });
        }

        if (media.visibility === 'private') {
            let authorized = false;
            const proofToken = typeof req.query?.pt === 'string' ? req.query.pt.trim() : '';

            if (proofToken) {
                const decoded = verifyStoreProofToken(proofToken, media.id);
                if (decoded) {
                    const isOwner = media.ownerEmail && decoded.email === media.ownerEmail.toLowerCase();
                    const isAdminViewer = decoded.role === 'admin';
                    if (isOwner || isAdminViewer) {
                        authorized = true;
                    }
                }
            } else {
                const bearer = extractTokenFromRequest(req);
                const decoded = verifyTokenString(bearer);
                if (decoded) {
                    if (media.ownerEmail && decoded.email === media.ownerEmail.toLowerCase()) {
                        authorized = true;
                    } else if (await isRequestFromAdmin(req)) {
                        authorized = true;
                    }
                }
            }

            if (!authorized) {
                return res.status(403).json({
                    success: false,
                    message: 'Forbidden: Private payment proof requires authorization.'
                });
            }

            res.setHeader('Cache-Control', 'private, no-store');
        } else {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        }

        res.setHeader('Content-Type', media.mimeType || 'image/png');
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
        res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
        return res.send(media.data);
    } catch (err) {
        console.error('Error serving store media:', err.message);
        return res.status(500).json({ success: false, message: 'Error loading image.' });
    }
});

const handleOptionalImageUpload = (fieldName) => (req, res, next) => {
    if (!req.is('multipart/form-data')) return next();
    storeImageUpload.single(fieldName)(req, res, (err) => {
        if (err) {
            return res.status(400).json({ success: false, message: err.message || 'Image upload failed' });
        }
        return next();
    });
};

const isOrderOwnedByAuthUser = (order, authUser) => {
    if (!order || !authUser) return false;
    if (order.userId && authUser.id && String(order.userId) === String(authUser.id)) return true;
    if (order.userEmail && authUser.email && order.userEmail.toLowerCase() === authUser.email.toLowerCase()) return true;
    return false;
};

const buildUpiUri = ({ upiId, payeeName, amount, orderNumber }) => {
    if (!upiId) return '';
    const params = new URLSearchParams({
        pa: upiId.trim(),
        pn: (payeeName || 'Chaudhary & Sons').trim(),
        am: Number(amount || 0).toFixed(2),
        cu: 'INR',
        tn: `ChaudharyStore ${orderNumber}`
    });
    return `upi://pay?${params.toString()}`;
};

// ==========================================================
// PUBLIC STOREFRONT ENDPOINTS
// ==========================================================
router.get('/products', async (req, res) => {
    try {
        const products = await listStoreProducts({ includeInactive: false });
        return res.json({ success: true, products });
    } catch (err) {
        console.error('Error listing store products:', err.message);
        return res.status(500).json({ success: false, message: 'Failed to load store services.' });
    }
});

router.get('/products/:id', async (req, res) => {
    try {
        const product = await findStoreProductById(req.params.id);
        if (!product || product.visibility === 'hidden') {
            return res.status(404).json({ success: false, message: 'Service not found.' });
        }
        return res.json({ success: true, product });
    } catch (err) {
        console.error('Error getting store product:', err.message);
        return res.status(500).json({ success: false, message: 'Failed to load service details.' });
    }
});

// ==========================================================
// LOGGED-IN USER ORDER & UPI QR PAYMENT ENDPOINTS
// ==========================================================
router.post('/orders', requireAuth, storeOrderRateLimiter, async (req, res) => {
    try {
        const { productId, quantity = 1, phone = '', customerNote = '' } = req.body || {};
        if (!productId) {
            return res.status(400).json({ success: false, message: 'Product ID is required.' });
        }

        const qty = Math.floor(Number(quantity) || 1);
        if (qty < 1 || qty > 50) {
            return res.status(400).json({ success: false, message: 'Quantity must be between 1 and 50.' });
        }

        // Prevent order request spam / Admin email flooding
        const openRequests = await countOpenRequestedOrdersForUser({
            userId: req.authUser.id,
            email: req.authUser.email
        });
        if (openRequests >= MAX_OPEN_REQUESTED_ORDERS) {
            return res.status(429).json({
                success: false,
                message: `You already have ${MAX_OPEN_REQUESTED_ORDERS} pending order requests awaiting review. Please wait for approval or cancel an existing request.`
            });
        }

        const product = await findStoreProductById(productId);
        if (!product || product.visibility === 'hidden') {
            return res.status(404).json({ success: false, message: 'This service is no longer available.' });
        }
        if (product.visibility === 'coming_soon') {
            return res.status(400).json({ success: false, message: 'This service is Coming Soon and not open for orders yet.' });
        }

        if (product.stockQty >= 0 && product.stockQty < qty) {
            return res.status(400).json({
                success: false,
                message: product.stockQty === 0
                    ? 'This service is currently out of slots.'
                    : `Only ${product.stockQty} slot(s) available right now.`
            });
        }

        let dbUser = req.authUser.id ? await findUserById(req.authUser.id) : null;
        if (!dbUser && req.authUser.email) {
            dbUser = await findUserByEmail(req.authUser.email);
        }

        const fullName = dbUser
            ? `${dbUser.firstName || ''} ${dbUser.lastName || ''}`.trim() || dbUser.username || dbUser.email
            : req.authUser.email;

        const cleanPhone = String(phone || dbUser?.phone || '').trim().slice(0, 50);
        const cleanNote = String(customerNote || '').trim().slice(0, 1500);

        const order = await createStoreOrder({
            userId: req.authUser.id || dbUser?.id || req.authUser.email,
            userEmail: req.authUser.email,
            userName: fullName,
            userPhone: cleanPhone,
            customerNote: cleanNote,
            productId: product.id,
            productTitle: product.title,
            productImage: product.imageUrl || '',
            productType: product.productType || 'service',
            billingCycle: product.billingCycle || null,
            unitPrice: product.price,
            quantity: qty
        });

        sendStoreOrderRequestedEmails(order).catch(() => {});

        return res.status(201).json({
            success: true,
            message: 'Order request submitted! Status: Order Requested.',
            order
        });
    } catch (err) {
        console.error('Error creating store order:', err.message);
        return res.status(500).json({ success: false, message: 'Failed to submit order request.' });
    }
});

router.get('/orders/my', requireAuth, async (req, res) => {
    try {
        const orders = await listStoreOrdersForUser({
            userId: req.authUser.id,
            email: req.authUser.email
        });
        return res.json({ success: true, orders });
    } catch (err) {
        console.error('Error fetching user store orders:', err.message);
        return res.status(500).json({ success: false, message: 'Failed to load your orders.' });
    }
});

router.post('/orders/:id/cancel', requireAuth, async (req, res) => {
    try {
        const order = await findStoreOrderById(req.params.id);
        if (!order || !isOrderOwnedByAuthUser(order, req.authUser)) {
            return res.status(404).json({ success: false, message: 'Order not found.' });
        }
        if (order.status !== 'requested') {
            return res.status(400).json({
                success: false,
                message: 'Only pending Order Requests can be cancelled.'
            });
        }

        const updated = await updateStoreOrderById(order.id, { status: 'cancelled' });
        return res.json({ success: true, message: 'Order request cancelled.', order: updated });
    } catch (err) {
        console.error('Error cancelling order:', err.message);
        return res.status(500).json({ success: false, message: 'Failed to cancel order.' });
    }
});

// Issue short-lived (3 min) signed preview URL for a private payment proof screenshot (owner or admin only)
router.post('/orders/:id/proof-token', requireAuth, async (req, res) => {
    try {
        const order = await findStoreOrderById(req.params.id);
        if (!order) {
            return res.status(404).json({ success: false, message: 'Order not found.' });
        }

        const isOwner = isOrderOwnedByAuthUser(order, req.authUser);
        const isAdmin = req.authUser.role === 'admin';
        if (!isOwner && !isAdmin) {
            return res.status(403).json({ success: false, message: 'Access denied.' });
        }

        const rawUrl = String(order.paymentProofUrl || '').trim();
        const match = rawUrl.match(/^\/api\/store\/media\/([a-f0-9]{24})$/i);
        if (!match) {
            return res.status(404).json({ success: false, message: 'No stored payment screenshot found for this order.' });
        }

        const mediaId = match[1];
        const token = signStoreProofToken({
            mediaId,
            orderId: order.id,
            email: req.authUser.email,
            role: req.authUser.role
        });

        return res.json({
            success: true,
            url: `/api/store/media/${mediaId}?pt=${encodeURIComponent(token)}`,
            expiresInSeconds: 180
        });
    } catch (err) {
        console.error('Error issuing proof token:', err.message);
        return res.status(500).json({ success: false, message: 'Failed to generate screenshot preview link.' });
    }
});

// Get UPI QR details for an Accepted order (only when status === 'accepted')
router.get('/orders/:id/payment-qr', requireAuth, async (req, res) => {
    try {
        const order = await findStoreOrderById(req.params.id);
        if (!order || !isOrderOwnedByAuthUser(order, req.authUser)) {
            return res.status(404).json({ success: false, message: 'Order not found.' });
        }
        if (order.status !== 'accepted') {
            return res.status(400).json({
                success: false,
                message: 'Payment is only available after Admin accepts your order.'
            });
        }

        const settings = await getStoreUpiSettings();
        if (!settings.upiId) {
            return res.status(503).json({
                success: false,
                message: 'Store UPI ID is not configured yet. Please contact the administrator.'
            });
        }

        const upiUri = buildUpiUri({
            upiId: settings.upiId,
            payeeName: settings.payeeName,
            amount: order.totalAmount,
            orderNumber: order.orderNumber
        });

        return res.json({
            success: true,
            payment: {
                orderId: order.id,
                orderNumber: order.orderNumber,
                productTitle: order.productTitle,
                amount: order.totalAmount,
                upiId: settings.upiId,
                payeeName: settings.payeeName,
                paymentInstructions: settings.paymentInstructions,
                upiUri
            }
        });
    } catch (err) {
        console.error('Error loading payment QR:', err.message);
        return res.status(500).json({ success: false, message: 'Failed to load UPI QR details.' });
    }
});

// Submit UPI UTR + MANDATORY payment screenshot (stored privately in MongoDB, never accepts client-supplied proof URL)
router.post('/orders/:id/payment/submit', requireAuth, storePaymentRateLimiter, handleOptionalImageUpload('proof'), async (req, res) => {
    try {
        const order = await findStoreOrderById(req.params.id);
        if (!order || !isOrderOwnedByAuthUser(order, req.authUser)) {
            return res.status(404).json({ success: false, message: 'Order not found.' });
        }
        if (order.status !== 'accepted') {
            return res.status(400).json({
                success: false,
                message: 'Payment can only be submitted for Accepted orders.'
            });
        }

        const rawUtr = String(req.body?.utr || req.body?.paymentUtr || '').trim();
        if (!/^[a-zA-Z0-9_-]{6,60}$/.test(rawUtr)) {
            return res.status(400).json({
                success: false,
                message: 'Please enter a valid UPI UTR / Transaction Reference ID (6–60 alphanumeric characters).'
            });
        }

        // Prevent UTR replay across multiple orders
        const duplicateUtrOrder = await findExistingOrderByUtr(rawUtr, order.id);
        if (duplicateUtrOrder) {
            return res.status(409).json({
                success: false,
                message: 'This UTR / Transaction Reference ID has already been submitted for another order.'
            });
        }

        if (!req.file || !req.file.buffer) {
            return res.status(400).json({
                success: false,
                message: 'Payment screenshot is required. Please upload your UPI payment screenshot.'
            });
        }

        const realMime = detectImageMimeFromBuffer(req.file.buffer);
        if (!realMime) {
            return res.status(400).json({
                success: false,
                message: 'Invalid image file. Only genuine JPG, PNG, WEBP, or GIF screenshots are accepted.'
            });
        }

        const savedMedia = await saveStoreMedia({
            buffer: req.file.buffer,
            mimeType: realMime,
            originalName: req.file.originalname,
            visibility: 'private',
            ownerUserId: req.authUser.id,
            ownerEmail: req.authUser.email,
            orderId: order.id
        });
        const proofUrl = `/api/store/media/${savedMedia.id}`;
        const previousProofUrl = String(order.paymentProofUrl || '').trim();

        const updated = await updateStoreOrderById(order.id, {
            status: 'payment_submitted',
            paymentProvider: 'upi_qr',
            paymentUtr: rawUtr,
            paymentProofUrl: proofUrl,
            paymentStatus: 'submitted',
            paymentSubmittedAt: new Date(),
            adminNote: ''
        });

        // Clean up previous rejected/superseded proof blob so MongoDB doesn't accumulate orphaned screenshots
        const prevMatch = previousProofUrl.match(/^\/api\/store\/media\/([a-f0-9]{24})$/i);
        if (prevMatch && prevMatch[1] !== savedMedia.id) {
            deleteStoreMediaById(prevMatch[1]).catch(() => {});
        }

        sendStorePaymentSubmittedEmail(updated).catch(() => {});

        return res.json({
            success: true,
            message: 'Payment details submitted! Admin will verify your UTR shortly.',
            order: updated
        });
    } catch (err) {
        console.error('Error submitting UPI payment:', err.message);
        return res.status(500).json({ success: false, message: 'Failed to submit payment details.' });
    }
});

// ==========================================================
// ADMIN STORE SETTINGS, PRODUCTS & ORDER MANAGEMENT
// ==========================================================
router.post('/admin/upload-image', requireAdmin, (req, res) => {
    storeImageUpload.single('image')(req, res, async (err) => {
        if (err) {
            return res.status(400).json({ success: false, message: err.message || 'Image upload failed' });
        }
        if (!req.file || !req.file.buffer) {
            return res.status(400).json({ success: false, message: 'No image file provided.' });
        }
        const realMime = detectImageMimeFromBuffer(req.file.buffer);
        if (!realMime) {
            return res.status(400).json({
                success: false,
                message: 'Invalid image file. Only genuine JPG, PNG, WEBP, or GIF images are allowed.'
            });
        }
        try {
            const savedMedia = await saveStoreMedia({
                buffer: req.file.buffer,
                mimeType: realMime,
                originalName: req.file.originalname,
                visibility: 'public',
                ownerUserId: req.authUser.id,
                ownerEmail: req.authUser.email
            });
            return res.json({
                success: true,
                imageUrl: `/api/store/media/${savedMedia.id}`
            });
        } catch (saveErr) {
            console.error('Error saving store media:', saveErr.message);
            return res.status(500).json({ success: false, message: 'Failed to store uploaded image.' });
        }
    });
});

router.get('/admin/settings', requireAdmin, async (req, res) => {
    try {
        const settings = await getStoreUpiSettings();
        return res.json({ success: true, settings });
    } catch (err) {
        console.error('Error fetching store UPI settings:', err.message);
        return res.status(500).json({ success: false, message: 'Failed to load UPI settings.' });
    }
});

router.put('/admin/settings', requireAdmin, async (req, res) => {
    try {
        const existing = await getStoreUpiSettings();
        const settings = await saveStoreUpiSettings({
            upiId: req.body?.upiId !== undefined ? req.body.upiId : existing.upiId,
            payeeName: req.body?.payeeName !== undefined ? req.body.payeeName : existing.payeeName,
            paymentInstructions: req.body?.paymentInstructions !== undefined ? req.body.paymentInstructions : existing.paymentInstructions
        });

        return res.json({ success: true, message: 'UPI payment settings saved! QR will be generated at runtime for each order.', settings });
    } catch (err) {
        console.error('Error saving store UPI settings:', err.message);
        return res.status(500).json({ success: false, message: 'Failed to save UPI settings.' });
    }
});

router.get('/admin/products', requireAdmin, async (req, res) => {
    try {
        const products = await listStoreProducts({ includeInactive: true });
        return res.json({ success: true, products });
    } catch (err) {
        console.error('Error listing admin store products:', err.message);
        return res.status(500).json({ success: false, message: 'Failed to load products.' });
    }
});

router.post('/admin/products', requireAdmin, async (req, res) => {
    try {
        const { title, description, category, productType, billingCycle, deliveryTimeline, price, originalPrice, imageUrl, stockQty, isActive, visibility } = req.body || {};
        if (!title || !String(title).trim()) {
            return res.status(400).json({ success: false, message: 'Service title is required.' });
        }
        if (!description || !String(description).trim()) {
            return res.status(400).json({ success: false, message: 'Service description is required.' });
        }
        const numericPrice = Number(price);
        if (Number.isNaN(numericPrice) || numericPrice < 0) {
            return res.status(400).json({ success: false, message: 'Valid price is required.' });
        }
        if (imageUrl && !isSafeImageUrl(imageUrl)) {
            return res.status(400).json({ success: false, message: 'Cover image URL must use https://, http://, or an uploaded store image.' });
        }

        const product = await createStoreProduct({
            title,
            description,
            category: category || 'Digital Services',
            productType: productType || 'service',
            billingCycle: productType === 'subscription' ? (billingCycle || 'month') : null,
            deliveryTimeline: deliveryTimeline || '24-48 Hours',
            price: numericPrice,
            originalPrice,
            imageUrl,
            stockQty,
            visibility: visibility || (isActive === false ? 'hidden' : 'active'),
            isActive: visibility ? visibility === 'active' : (isActive !== undefined ? Boolean(isActive) : true),
            createdBy: req.authUser.email
        });

        return res.status(201).json({ success: true, message: 'Service added to ChaudharyStore!', product });
    } catch (err) {
        console.error('Error creating store product:', err.message);
        return res.status(500).json({ success: false, message: 'Failed to add service.' });
    }
});

router.put('/admin/products/:id', requireAdmin, async (req, res) => {
    try {
        const existing = await findStoreProductById(req.params.id);
        if (!existing) {
            return res.status(404).json({ success: false, message: 'Service not found.' });
        }
        if (req.body?.imageUrl && !isSafeImageUrl(req.body.imageUrl)) {
            return res.status(400).json({ success: false, message: 'Cover image URL must use https://, http://, or an uploaded store image.' });
        }
        const updated = await updateStoreProductById(req.params.id, req.body || {});
        return res.json({ success: true, message: 'Service updated!', product: updated });
    } catch (err) {
        console.error('Error updating store product:', err.message);
        return res.status(500).json({ success: false, message: 'Failed to update service.' });
    }
});

router.delete('/admin/products/:id', requireAdmin, async (req, res) => {
    try {
        const deleted = await deleteStoreProductById(req.params.id);
        if (!deleted) {
            return res.status(404).json({ success: false, message: 'Service not found.' });
        }
        return res.json({ success: true, message: 'Service deleted.' });
    } catch (err) {
        console.error('Error deleting store product:', err.message);
        return res.status(500).json({ success: false, message: 'Failed to delete service.' });
    }
});

router.get('/admin/orders', requireAdmin, async (req, res) => {
    try {
        const statusFilter = req.query.status ? String(req.query.status) : undefined;
        const [allOrders, filteredOrders] = await Promise.all([
            listAllStoreOrders(),
            statusFilter && statusFilter !== 'all' ? listAllStoreOrders({ status: statusFilter }) : null
        ]);

        const counts = {
            all: allOrders.length,
            requested: 0,
            accepted: 0,
            payment_submitted: 0,
            paid: 0,
            fulfilled: 0,
            rejected: 0,
            cancelled: 0
        };
        for (const o of allOrders) {
            if (counts[o.status] !== undefined) counts[o.status] += 1;
        }

        return res.json({
            success: true,
            orders: filteredOrders || allOrders,
            counts
        });
    } catch (err) {
        console.error('Error listing admin store orders:', err.message);
        return res.status(500).json({ success: false, message: 'Failed to load store orders.' });
    }
});

// Admin Accept or Reject an Order Request
router.put('/admin/orders/:id/decision', requireAdmin, async (req, res) => {
    try {
        const { decision, adminNote = '' } = req.body || {};
        if (!['accept', 'reject'].includes(decision)) {
            return res.status(400).json({ success: false, message: 'Decision must be "accept" or "reject".' });
        }

        const order = await findStoreOrderById(req.params.id);
        if (!order) {
            return res.status(404).json({ success: false, message: 'Order not found.' });
        }

        if (decision === 'accept') {
            if (order.status !== 'requested') {
                return res.status(400).json({ success: false, message: 'Only requested orders can be accepted.' });
            }
            if (order.productId) {
                const product = await findStoreProductById(order.productId);
                if (product && product.stockQty >= 0 && product.stockQty < (order.quantity || 1)) {
                    return res.status(400).json({
                        success: false,
                        message: product.stockQty === 0
                            ? 'Cannot accept: this service currently has 0 slots remaining. Increase slots first.'
                            : `Cannot accept: only ${product.stockQty} slot(s) remaining for requested qty ${order.quantity || 1}.`
                    });
                }
            }
            const updated = await updateStoreOrderById(order.id, {
                status: 'accepted',
                adminNote: String(adminNote || '').trim()
            });
            sendStoreOrderDecisionEmail(updated).catch(() => {});
            return res.json({
                success: true,
                message: 'Order accepted! User can now pay via UPI QR.',
                order: updated
            });
        }

        if (!['requested', 'accepted'].includes(order.status)) {
            return res.status(400).json({
                success: false,
                message: 'Cannot reject an order once payment has been submitted or fulfilled.'
            });
        }

        const updated = await updateStoreOrderById(order.id, {
            status: 'rejected',
            adminNote: String(adminNote || '').trim()
        });
        sendStoreOrderDecisionEmail(updated).catch(() => {});
        return res.json({
            success: true,
            message: 'Order rejected.',
            order: updated
        });
    } catch (err) {
        console.error('Error updating order decision:', err.message);
        return res.status(500).json({ success: false, message: 'Failed to update order decision.' });
    }
});

// Admin Verify (Confirm or Reject) User's Submitted UPI Payment
router.put('/admin/orders/:id/payment-verify', requireAdmin, async (req, res) => {
    try {
        const { decision, adminNote = '' } = req.body || {};
        if (!['approve', 'reject'].includes(decision)) {
            return res.status(400).json({ success: false, message: 'Decision must be "approve" or "reject".' });
        }

        const order = await findStoreOrderById(req.params.id);
        if (!order) {
            return res.status(404).json({ success: false, message: 'Order not found.' });
        }
        if (order.status !== 'payment_submitted') {
            return res.status(400).json({
                success: false,
                message: 'Only orders with submitted payment proof can be verified.'
            });
        }

        if (decision === 'approve') {
            const updated = await updateStoreOrderById(order.id, {
                status: 'paid',
                paymentStatus: 'verified',
                paidAt: new Date(),
                adminNote: String(adminNote || '').trim()
            });

            if (order.productId) {
                try {
                    await decrementStoreProductStockAtomic(order.productId, order.quantity || 1);
                } catch {}
            }

            sendStorePaymentDecisionEmail(updated, true).catch(() => {});
            return res.json({
                success: true,
                message: 'Payment marked as Success! You can now Fulfill this order.',
                order: updated
            });
        }

        const updated = await updateStoreOrderById(order.id, {
            status: 'accepted',
            paymentStatus: 'rejected',
            adminNote: String(adminNote || 'UTR could not be verified. Please check and submit again.').trim()
        });
        sendStorePaymentDecisionEmail(updated, false).catch(() => {});
        return res.json({
            success: true,
            message: 'Payment rejected. Order returned to Awaiting Payment so user can retry.',
            order: updated
        });
    } catch (err) {
        console.error('Error verifying payment:', err.message);
        return res.status(500).json({ success: false, message: 'Failed to verify payment.' });
    }
});

// Admin Fulfill a Paid Order
router.put('/admin/orders/:id/fulfill', requireAdmin, async (req, res) => {
    try {
        const { fulfillmentLink = '', fulfillmentNote = '' } = req.body || {};
        const cleanLink = String(fulfillmentLink || '').trim();
        if (cleanLink && !isSafeHttpUrl(cleanLink)) {
            return res.status(400).json({
                success: false,
                message: 'Delivery / Access link must start with https:// or http://'
            });
        }

        const order = await findStoreOrderById(req.params.id);
        if (!order) {
            return res.status(404).json({ success: false, message: 'Order not found.' });
        }
        if (order.status !== 'paid') {
            return res.status(400).json({
                success: false,
                message: 'Order can only be fulfilled after Payment Success.'
            });
        }

        const updated = await updateStoreOrderById(order.id, {
            status: 'fulfilled',
            fulfillmentLink: cleanLink,
            fulfillmentNote: String(fulfillmentNote || 'Your order has been successfully fulfilled.').trim(),
            fulfilledAt: new Date()
        });

        sendStoreOrderFulfilledEmail(updated).catch(() => {});

        return res.json({
            success: true,
            message: 'Order fulfilled successfully!',
            order: updated
        });
    } catch (err) {
        console.error('Error fulfilling order:', err.message);
        return res.status(500).json({ success: false, message: 'Failed to fulfill order.' });
    }
});

// ==========================================================
// ADMIN ANNOUNCEMENT TEMPLATES CRUD (MySQL / MongoDB)
// ==========================================================
router.get('/admin/announcement-templates', requireAdmin, async (req, res) => {
    try {
        const templates = await listAnnouncementTemplates();
        return res.json({ success: true, templates });
    } catch (err) {
        console.error('Error listing announcement templates:', err.message);
        return res.status(500).json({ success: false, message: 'Failed to load announcement templates.' });
    }
});

router.post('/admin/announcement-templates', requireAdmin, async (req, res) => {
    try {
        const body = req.body || {};
        if (body.ctaUrl && !isSafeHttpUrl(body.ctaUrl)) {
            return res.status(400).json({ success: false, message: 'Button URL must start with https:// or http://' });
        }
        const template = await createAnnouncementTemplate(body, req.authUser.email);
        return res.status(201).json({ success: true, template, message: `Template "${template.name}" saved to database!` });
    } catch (err) {
        console.error('Error creating announcement template:', err.message);
        return res.status(err.statusCode || 500).json({
            success: false,
            message: err.statusCode ? err.message : 'Failed to create announcement template.'
        });
    }
});

router.put('/admin/announcement-templates/:id', requireAdmin, async (req, res) => {
    try {
        const body = req.body || {};
        if (body.ctaUrl && !isSafeHttpUrl(body.ctaUrl)) {
            return res.status(400).json({ success: false, message: 'Button URL must start with https:// or http://' });
        }
        const template = await updateAnnouncementTemplate(req.params.id, body);
        return res.json({ success: true, template, message: `Template "${template.name}" updated in database!` });
    } catch (err) {
        console.error('Error updating announcement template:', err.message);
        return res.status(err.statusCode || 500).json({
            success: false,
            message: err.statusCode ? err.message : 'Failed to update announcement template.'
        });
    }
});

router.delete('/admin/announcement-templates/:id', requireAdmin, async (req, res) => {
    try {
        const deleted = await deleteAnnouncementTemplate(req.params.id);
        if (!deleted) {
            return res.status(404).json({ success: false, message: 'Announcement template not found.' });
        }
        return res.json({ success: true, message: 'Announcement template deleted from database.' });
    } catch (err) {
        console.error('Error deleting announcement template:', err.message);
        return res.status(500).json({ success: false, message: 'Failed to delete announcement template.' });
    }
});

// Admin Broadcast / Feature Announcement Email (Test to self, Selected users, OR All active users)
router.post('/admin/broadcast-email', requireAdmin, storeBroadcastRateLimiter, async (req, res) => {
    try {
        const {
            mode = 'test',
            recipientEmails = [],
            subject = '',
            badgeText = 'NEW FEATURE LAUNCH',
            headline = '',
            message = '',
            highlights = [],
            highlightsTitle = "What's New on CS Corporation",
            emailTheme = 'launch-orange',
            ctaLabel = 'Explore Now',
            ctaUrl = 'https://cscorp.in/cv-builder'
        } = req.body || {};

        if (!['test', 'selected', 'all'].includes(mode)) {
            return res.status(400).json({ success: false, message: 'Mode must be "test", "selected", or "all".' });
        }

        const cleanSubject = String(subject || '').replace(/[\r\n]+/g, ' ').trim().slice(0, 180);
        const cleanHeadline = String(headline || '').replace(/[\r\n]+/g, ' ').trim().slice(0, 200);
        const cleanBadge = String(badgeText || 'NEW FEATURE LAUNCH').replace(/[\r\n]+/g, ' ').trim().slice(0, 60);
        const cleanMessage = String(message || '').trim().slice(0, 4000);
        const cleanHighlightsTitle = String(highlightsTitle || "What's New on CS Corporation").replace(/[\r\n]+/g, ' ').trim().slice(0, 100);
        const cleanEmailTheme = emailTheme === 'dark-executive' ? 'dark-executive' : 'launch-orange';
        const cleanCtaLabel = String(ctaLabel || 'Explore Now').trim().slice(0, 60);
        const cleanCtaUrl = String(ctaUrl || 'https://cscorp.in/cv-builder').trim();

        if (!cleanSubject || !cleanHeadline || !cleanMessage) {
            return res.status(400).json({
                success: false,
                message: 'Subject, headline, and message body are required.'
            });
        }
        if (cleanCtaUrl && !isSafeHttpUrl(cleanCtaUrl)) {
            return res.status(400).json({
                success: false,
                message: 'CTA link must start with https:// or http://'
            });
        }

        let recipients = [];
        if (mode === 'test') {
            const adminUser = await findUserByEmail(req.authUser.email);
            recipients = [{
                email: req.authUser.email,
                name: adminUser?.firstName || 'Admin'
            }];
        } else {
            const allUsers = await listAllUsersSafe();
            const allowedSelection = mode === 'selected'
                ? new Set(
                    (Array.isArray(recipientEmails) ? recipientEmails : [])
                        .map((e) => String(e || '').trim().toLowerCase())
                        .filter(Boolean)
                )
                : null;

            if (mode === 'selected' && allowedSelection.size === 0) {
                return res.status(400).json({ success: false, message: 'Please select at least one user to send the email.' });
            }

            const seen = new Set();
            for (const u of allUsers) {
                const email = String(u.email || '').trim().toLowerCase();
                if (!email || seen.has(email)) continue;
                if (u.status === 'suspended' || u.status === 'inactive') continue;
                if (allowedSelection && !allowedSelection.has(email)) continue;
                seen.add(email);
                recipients.push({
                    email,
                    name: u.firstName || u.username || 'Member'
                });
            }
        }

        if (recipients.length === 0) {
            return res.status(400).json({ success: false, message: 'No eligible active users found to email.' });
        }

        let sentCount = 0;
        const failedEmails = [];

        for (let i = 0; i < recipients.length; i++) {
            const r = recipients[i];
            try {
                const result = await sendStoreAnnouncementEmail({
                    toEmail: r.email,
                    recipientName: r.name,
                    subject: mode === 'test' ? `[TEST] ${cleanSubject}` : cleanSubject,
                    badgeText: cleanBadge,
                    headline: cleanHeadline,
                    message: cleanMessage,
                    highlights,
                    highlightsTitle: cleanHighlightsTitle,
                    emailTheme: cleanEmailTheme,
                    ctaLabel: cleanCtaLabel,
                    ctaUrl: cleanCtaUrl
                });
                if (result?.sent) {
                    sentCount += 1;
                } else {
                    failedEmails.push({ email: r.email, error: result?.error || 'Send failed' });
                }
            } catch (sendErr) {
                failedEmails.push({ email: r.email, error: sendErr.message });
            }

            // Gentle throttle between emails to stay within mail API rate limits
            if (i < recipients.length - 1) {
                await new Promise((resolve) => setTimeout(resolve, 250));
            }
        }

        return res.json({
            success: sentCount > 0,
            mode,
            totalTargeted: recipients.length,
            sentCount,
            failedCount: failedEmails.length,
            failedEmails,
            message: mode === 'test'
                ? (sentCount > 0
                    ? `Test announcement email sent to ${req.authUser.email}! Check your inbox.`
                    : `Failed to send test email to ${req.authUser.email}.`)
                : `Announcement sent to ${sentCount} of ${recipients.length} users${failedEmails.length ? ` (${failedEmails.length} failed)` : ''}!`
        });
    } catch (err) {
        console.error('Error broadcasting announcement email:', err.message);
        return res.status(500).json({ success: false, message: 'Failed to broadcast announcement email.' });
    }
});

export default router;
