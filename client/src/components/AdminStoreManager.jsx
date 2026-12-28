import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import QRCode from 'qrcode';
import {
    ShoppingBag, Plus, Edit, Trash2, Check, X, QrCode, Upload, Save,
    CheckCircle2, AlertCircle, PackageCheck, ShieldCheck, RefreshCw,
    ExternalLink, Eye, EyeOff, Clock, Sparkles, Link as LinkIcon, Megaphone, Send
} from 'lucide-react';
import API_BASE_URL from '../config';
import { getAuthHeaders } from '../utils/authToken';
import './AdminStoreManager.css';

const resolveMediaUrl = (url) => {
    if (!url) return '';
    if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) return url;
    return `${API_BASE_URL}${url.startsWith('/') ? '' : '/'}${url}`;
};

const isSafeHttpUrl = (url) => /^https?:\/\//i.test(String(url || '').trim());

const STATUS_LABELS = {
    requested: 'Order Requested',
    accepted: 'Accepted • Awaiting Payment',
    payment_submitted: 'Verify UPI Payment',
    paid: 'Payment Success',
    fulfilled: 'Order Fulfilled',
    rejected: 'Rejected',
    cancelled: 'Cancelled'
};

const formatBillingSuffix = (item) => {
    if (item?.productType !== 'subscription' || !item?.billingCycle) return '';
    return `/${item.billingCycle}`;
};

const AdminStoreManager = ({ mode = 'orders', onCountsChange }) => {
    const [feedback, setFeedback] = useState({ type: '', message: '' });

    // Orders State
    const [orders, setOrders] = useState([]);
    const [counts, setCounts] = useState({
        all: 0, requested: 0, accepted: 0, payment_submitted: 0, paid: 0, fulfilled: 0, rejected: 0
    });
    const [orderFilter, setOrderFilter] = useState('all');
    const [loadingOrders, setLoadingOrders] = useState(false);
    const [busyOrderId, setBusyOrderId] = useState(null);
    const [openingProofOrderId, setOpeningProofOrderId] = useState(null);

    // Order Decision / Fulfill Modals
    const [actionModal, setActionModal] = useState(null); // { type: 'reject_order' | 'reject_payment' | 'fulfill', order }
    const [modalNote, setModalNote] = useState('');
    const [modalLink, setModalLink] = useState('');

    // Products State
    const [products, setProducts] = useState([]);
    const [loadingProducts, setLoadingProducts] = useState(false);
    const [showProductModal, setShowProductModal] = useState(false);
    const [editingProduct, setEditingProduct] = useState(null);
    const [uploadingProductImg, setUploadingProductImg] = useState(false);
    const [savingProduct, setSavingProduct] = useState(false);
    const [productForm, setProductForm] = useState({
        title: '',
        description: '',
        category: 'Digital Services',
        productType: 'service',
        billingCycle: 'month',
        deliveryTimeline: '24-48 Hours',
        price: '',
        originalPrice: '',
        imageUrl: '',
        stockQty: '-1',
        visibility: 'active'
    });

    // UPI Settings State (UPI ID only — QR is generated dynamically at runtime)
    const [upiSettings, setUpiSettings] = useState({
        upiId: '',
        payeeName: 'Chaudhary & Sons',
        paymentInstructions: ''
    });
    const [sampleQrDataUrl, setSampleQrDataUrl] = useState('');
    const [savingUpi, setSavingUpi] = useState(false);

    // Fallback starter templates (auto-replaced by live DB templates when modal opens)
    const FALLBACK_ANNOUNCEMENT_TEMPLATES = [
        {
            id: 'tpl-cvbuilder-launch',
            name: 'ChaudharyCVBuilder — Launch Spotlight',
            category: 'CV Builder',
            emailTheme: 'launch-orange',
            subject: '🎉 Introducing ChaudharyCVBuilder — 20 Pro Resume Templates Now Live on cscorp.in!',
            badgeText: 'NEW LAUNCH • FREE FOR MEMBERS',
            headline: 'Build an Interview-Winning CV in Minutes with ChaudharyCVBuilder!',
            message: 'We are thrilled to introduce ChaudharyCVBuilder — our brand-new, mobile-first Professional CV & Resume Studio built right into your CS Corporation (cscorp.in) account.\n\nChoose from 20 global recruiter-approved templates, customize colors and fonts live, check your instant ATS Readiness Score, and export crisp vector A4 PDFs with zero watermarks. Plus, your CVs automatically sync to your CSCORP cloud account across phone and laptop!',
            highlightsTitle: 'What You Get Inside ChaudharyCVBuilder',
            highlightsText: '20 Built-In Pro Templates: Harvard Classic, Jake’s LaTeX, Executive Slate, Swiss Grid, Tokyo Modern & more\nLive Split-Screen Studio & Mobile-First Editor — edit from phone or laptop seamlessly\nReal-Time ATS Readiness Score & Actionable Recruiter Audit\nAutomatic CSCORP Cloud Sync + Instant Watermark-Free Vector A4 PDF Export',
            ctaLabel: 'Launch ChaudharyCVBuilder',
            ctaUrl: 'https://cscorp.in/cv-builder',
            isSystem: true
        },
        {
            id: 'tpl-cvbuilder-ats',
            name: 'ChaudharyCVBuilder — ATS Career Upgrade',
            category: 'CV Builder',
            emailTheme: 'dark-executive',
            subject: '🚀 Upgrade Your Resume Today — 20 ATS-Ready CV Templates + Cloud Sync Live!',
            badgeText: 'CAREER STUDIO • ATS-OPTIMIZED',
            headline: 'Stop Losing Interviews to Bad Formatting. Build an ATS-Ready CV Now.',
            message: 'Did you know most enterprise hiring portals reject resumes before a human recruiter even sees them? That’s why we built ChaudharyCVBuilder on cscorp.in.\n\nSwitch between 20 industry-standard layouts in 1 click without retyping a single word — whether you are applying for Software Engineering, Finance, Executive Leadership, UI/UX Design, or Campus Placements.',
            highlightsTitle: '4 Reasons Your Next Resume Belongs on ChaudharyCVBuilder',
            highlightsText: 'Up to 100% ATS-Safe Single-Column Layouts (Harvard Classic, Jake’s LaTeX, Wall Street Finance, ATS Clean Pro)\n1-Click Template Switching & Custom Accent Palettes — zero reformatting hassle\nBuilt-In ATS Checker highlights missing metrics, keywords, and structure gaps instantly\nAuto-Saved to Your CSCORP Cloud Account — edit anytime on mobile or desktop & export clean A4 PDF',
            ctaLabel: 'Create My Professional CV',
            ctaUrl: 'https://cscorp.in/cv-builder',
            isSystem: true
        }
    ];

    // Feature Announcement Broadcast Email State
    const [showBroadcastModal, setShowBroadcastModal] = useState(false);
    const [sendingBroadcast, setSendingBroadcast] = useState(false);
    const [confirmBroadcastSend, setConfirmBroadcastSend] = useState(false);
    const [broadcastFeedback, setBroadcastFeedback] = useState({ type: '', message: '' });
    const [broadcastUsers, setBroadcastUsers] = useState([]);
    const [loadingBroadcastUsers, setLoadingBroadcastUsers] = useState(false);
    const [selectedRecipientEmails, setSelectedRecipientEmails] = useState([]);
    const [recipientSearch, setRecipientSearch] = useState('');

    // DB-Backed Announcement Templates State
    const [dbAnnouncementTemplates, setDbAnnouncementTemplates] = useState(FALLBACK_ANNOUNCEMENT_TEMPLATES);
    const [loadingAnnouncementTemplates, setLoadingAnnouncementTemplates] = useState(false);
    const [selectedAnnouncementTpl, setSelectedAnnouncementTpl] = useState('tpl-cvbuilder-launch');
    const [showSaveTemplateBar, setShowSaveTemplateBar] = useState(false);
    const [newTemplateName, setNewTemplateName] = useState('');
    const [newTemplateCategory, setNewTemplateCategory] = useState('CV Builder');
    const [savingTemplate, setSavingTemplate] = useState(false);

    const [broadcastForm, setBroadcastForm] = useState(() => ({
        emailTheme: FALLBACK_ANNOUNCEMENT_TEMPLATES[0].emailTheme,
        subject: FALLBACK_ANNOUNCEMENT_TEMPLATES[0].subject,
        badgeText: FALLBACK_ANNOUNCEMENT_TEMPLATES[0].badgeText,
        headline: FALLBACK_ANNOUNCEMENT_TEMPLATES[0].headline,
        message: FALLBACK_ANNOUNCEMENT_TEMPLATES[0].message,
        highlightsTitle: FALLBACK_ANNOUNCEMENT_TEMPLATES[0].highlightsTitle,
        highlightsText: FALLBACK_ANNOUNCEMENT_TEMPLATES[0].highlightsText,
        ctaLabel: FALLBACK_ANNOUNCEMENT_TEMPLATES[0].ctaLabel,
        ctaUrl: FALLBACK_ANNOUNCEMENT_TEMPLATES[0].ctaUrl
    }));

    const applyAnnouncementTemplate = (tpl) => {
        if (!tpl) return;
        setSelectedAnnouncementTpl(tpl.id);
        setConfirmBroadcastSend(false);
        setBroadcastFeedback({ type: '', message: '' });
        setBroadcastForm({
            emailTheme: tpl.emailTheme || 'launch-orange',
            subject: tpl.subject || '',
            badgeText: tpl.badgeText || 'NEW FEATURE LAUNCH',
            headline: tpl.headline || '',
            message: tpl.message || '',
            highlightsTitle: tpl.highlightsTitle || "What's New on CS Corporation",
            highlightsText: tpl.highlightsText || '',
            ctaLabel: tpl.ctaLabel || 'Explore Now',
            ctaUrl: tpl.ctaUrl || 'https://cscorp.in'
        });
    };

    const handleAnnouncementDropdownChange = (tplId) => {
        if (tplId === '__new_blank__') {
            setSelectedAnnouncementTpl('');
            setShowSaveTemplateBar(true);
            setNewTemplateName('');
            setNewTemplateCategory('General');
            setBroadcastForm({
                emailTheme: 'launch-orange',
                subject: '',
                badgeText: 'NEW UPDATE',
                headline: '',
                message: '',
                highlightsTitle: "What's New on CS Corporation",
                highlightsText: '',
                ctaLabel: 'Explore Now',
                ctaUrl: 'https://cscorp.in'
            });
            setBroadcastFeedback({ type: 'success', message: 'Cleared fields! Fill your announcement details and click "Save to DB" to store it as a reusable template.' });
            return;
        }
        const found = dbAnnouncementTemplates.find((t) => t.id === tplId);
        if (found) {
            applyAnnouncementTemplate(found);
        }
    };

    const fetchAnnouncementTemplates = async () => {
        setLoadingAnnouncementTemplates(true);
        try {
            const res = await fetch(`${API_BASE_URL}/api/store/admin/announcement-templates`, {
                headers: getAuthHeaders()
            });
            const data = await res.json();
            if (res.ok && data.success && Array.isArray(data.templates) && data.templates.length > 0) {
                setDbAnnouncementTemplates(data.templates);
                const current = data.templates.find((t) => t.id === selectedAnnouncementTpl) || data.templates[0];
                if (current) {
                    applyAnnouncementTemplate(current);
                }
            }
        } catch (err) {
            console.error('Failed to load DB announcement templates:', err);
        } finally {
            setLoadingAnnouncementTemplates(false);
        }
    };

    const handleSaveNewAnnouncementTemplate = async () => {
        const cleanName = newTemplateName.trim();
        if (!cleanName) {
            setBroadcastFeedback({ type: 'error', message: 'Please enter a Template Name first.' });
            return;
        }
        if (!broadcastForm.subject.trim() || !broadcastForm.headline.trim() || !broadcastForm.message.trim()) {
            setBroadcastFeedback({ type: 'error', message: 'Subject, Headline, and Message Body are required to save a template.' });
            return;
        }
        setSavingTemplate(true);
        setBroadcastFeedback({ type: '', message: '' });
        try {
            const res = await fetch(`${API_BASE_URL}/api/store/admin/announcement-templates`, {
                method: 'POST',
                headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
                body: JSON.stringify({
                    name: cleanName,
                    category: newTemplateCategory.trim() || 'Custom',
                    ...broadcastForm
                })
            });
            const data = await res.json();
            if (res.ok && data.success && data.template) {
                setDbAnnouncementTemplates((prev) => [data.template, ...prev]);
                setSelectedAnnouncementTpl(data.template.id);
                setShowSaveTemplateBar(false);
                setNewTemplateName('');
                setBroadcastFeedback({ type: 'success', message: data.message || `Template "${data.template.name}" saved to DB!` });
            } else {
                setBroadcastFeedback({ type: 'error', message: data.message || 'Failed to save template.' });
            }
        } catch {
            setBroadcastFeedback({ type: 'error', message: 'Network error while saving template.' });
        } finally {
            setSavingTemplate(false);
        }
    };

    const handleUpdateCurrentAnnouncementTemplate = async () => {
        const activeTpl = dbAnnouncementTemplates.find((t) => t.id === selectedAnnouncementTpl);
        if (!activeTpl) return;
        setSavingTemplate(true);
        setBroadcastFeedback({ type: '', message: '' });
        try {
            const res = await fetch(`${API_BASE_URL}/api/store/admin/announcement-templates/${encodeURIComponent(activeTpl.id)}`, {
                method: 'PUT',
                headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
                body: JSON.stringify({
                    name: activeTpl.name,
                    category: activeTpl.category,
                    ...broadcastForm
                })
            });
            const data = await res.json();
            if (res.ok && data.success && data.template) {
                setDbAnnouncementTemplates((prev) =>
                    prev.map((t) => (t.id === data.template.id ? data.template : t))
                );
                setBroadcastFeedback({ type: 'success', message: data.message || `Updated "${data.template.name}" in DB!` });
            } else {
                setBroadcastFeedback({ type: 'error', message: data.message || 'Failed to update template.' });
            }
        } catch {
            setBroadcastFeedback({ type: 'error', message: 'Network error while updating template.' });
        } finally {
            setSavingTemplate(false);
        }
    };

    const handleDeleteCurrentAnnouncementTemplate = async () => {
        const activeTpl = dbAnnouncementTemplates.find((t) => t.id === selectedAnnouncementTpl);
        if (!activeTpl) return;
        if (!window.confirm(`Delete announcement template "${activeTpl.name}" from database?`)) return;
        setSavingTemplate(true);
        setBroadcastFeedback({ type: '', message: '' });
        try {
            const res = await fetch(`${API_BASE_URL}/api/store/admin/announcement-templates/${encodeURIComponent(activeTpl.id)}`, {
                method: 'DELETE',
                headers: getAuthHeaders()
            });
            const data = await res.json();
            if (res.ok && data.success) {
                const remaining = dbAnnouncementTemplates.filter((t) => t.id !== activeTpl.id);
                setDbAnnouncementTemplates(remaining);
                if (remaining.length > 0) {
                    applyAnnouncementTemplate(remaining[0]);
                } else {
                    setSelectedAnnouncementTpl('');
                }
                setBroadcastFeedback({ type: 'success', message: `Deleted "${activeTpl.name}" from DB.` });
            } else {
                setBroadcastFeedback({ type: 'error', message: data.message || 'Failed to delete template.' });
            }
        } catch {
            setBroadcastFeedback({ type: 'error', message: 'Network error while deleting template.' });
        } finally {
            setSavingTemplate(false);
        }
    };

    useEffect(() => {
        if (mode === 'orders') {
            fetchOrders(orderFilter);
        } else {
            fetchProducts();
            fetchUpiSettings();
        }
    }, [mode, orderFilter]);

    useEffect(() => {
        let cancelled = false;
        const buildSampleQr = async () => {
            if (!upiSettings.upiId?.trim()) {
                setSampleQrDataUrl('');
                return;
            }
            const params = new URLSearchParams({
                pa: upiSettings.upiId.trim(),
                pn: (upiSettings.payeeName || 'Chaudhary & Sons').trim(),
                cu: 'INR',
                tn: 'ChaudharyStore Payment'
            });
            try {
                const url = await QRCode.toDataURL(`upi://pay?${params.toString()}`, { width: 200, margin: 2 });
                if (!cancelled) setSampleQrDataUrl(url);
            } catch {
                if (!cancelled) setSampleQrDataUrl('');
            }
        };
        buildSampleQr();
        return () => { cancelled = true; };
    }, [upiSettings.upiId, upiSettings.payeeName]);

    const fetchOrders = async (status = 'all') => {
        setLoadingOrders(true);
        try {
            const qs = status && status !== 'all' ? `?status=${encodeURIComponent(status)}` : '';
            const res = await fetch(`${API_BASE_URL}/api/store/admin/orders${qs}`, {
                headers: getAuthHeaders()
            });
            const data = await res.json();
            if (data.success) {
                setOrders(Array.isArray(data.orders) ? data.orders : []);
                if (data.counts) {
                    setCounts(data.counts);
                    if (onCountsChange) onCountsChange(data.counts);
                }
            }
        } catch (err) {
            console.error('Error loading admin orders:', err);
        } finally {
            setLoadingOrders(false);
        }
    };

    const fetchProducts = async () => {
        setLoadingProducts(true);
        try {
            const res = await fetch(`${API_BASE_URL}/api/store/admin/products`, {
                headers: getAuthHeaders()
            });
            const data = await res.json();
            if (data.success) {
                setProducts(Array.isArray(data.products) ? data.products : []);
            }
        } catch (err) {
            console.error('Error loading admin products:', err);
        } finally {
            setLoadingProducts(false);
        }
    };

    const fetchUpiSettings = async () => {
        try {
            const res = await fetch(`${API_BASE_URL}/api/store/admin/settings`, {
                headers: getAuthHeaders()
            });
            const data = await res.json();
            if (data.success && data.settings) {
                setUpiSettings({
                    upiId: data.settings.upiId || '',
                    payeeName: data.settings.payeeName || 'Chaudhary & Sons',
                    paymentInstructions: data.settings.paymentInstructions || ''
                });
            }
        } catch (err) {
            console.error('Error loading UPI settings:', err);
        }
    };

    // Order Actions
    const handleOpenAdminPaymentProof = async (order) => {
        const orderId = order.id || order._id;
        if (!orderId || openingProofOrderId) return;
        setOpeningProofOrderId(orderId);
        try {
            const res = await fetch(`${API_BASE_URL}/api/store/orders/${orderId}/proof-token`, {
                method: 'POST',
                headers: getAuthHeaders()
            });
            const data = await res.json();
            if (res.ok && data.success && data.url) {
                window.open(resolveMediaUrl(data.url), '_blank', 'noopener,noreferrer');
            } else {
                setFeedback({ type: 'error', message: data.message || 'Unable to open payment screenshot.' });
            }
        } catch {
            setFeedback({ type: 'error', message: 'Network error while opening payment screenshot.' });
        } finally {
            setOpeningProofOrderId(null);
        }
    };

    const handleAcceptOrder = async (order) => {
        const orderId = order.id || order._id;
        setBusyOrderId(orderId);
        setFeedback({ type: '', message: '' });
        try {
            const res = await fetch(`${API_BASE_URL}/api/store/admin/orders/${orderId}/decision`, {
                method: 'PUT',
                headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
                body: JSON.stringify({ decision: 'accept' })
            });
            const data = await res.json();
            if (res.ok && data.success) {
                setFeedback({ type: 'success', message: `${order.orderNumber} accepted! User now sees the Pay via UPI QR option.` });
                fetchOrders(orderFilter);
            } else {
                setFeedback({ type: 'error', message: data.message || 'Failed to accept order.' });
            }
        } catch {
            setFeedback({ type: 'error', message: 'Network error while accepting order.' });
        } finally {
            setBusyOrderId(null);
        }
    };

    const handleApprovePayment = async (order) => {
        const orderId = order.id || order._id;
        setBusyOrderId(orderId);
        setFeedback({ type: '', message: '' });
        try {
            const res = await fetch(`${API_BASE_URL}/api/store/admin/orders/${orderId}/payment-verify`, {
                method: 'PUT',
                headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
                body: JSON.stringify({ decision: 'approve' })
            });
            const data = await res.json();
            if (res.ok && data.success) {
                setFeedback({ type: 'success', message: `Payment verified for ${order.orderNumber}! You can now Fulfill this order.` });
                fetchOrders(orderFilter);
            } else {
                setFeedback({ type: 'error', message: data.message || 'Failed to verify payment.' });
            }
        } catch {
            setFeedback({ type: 'error', message: 'Network error while verifying payment.' });
        } finally {
            setBusyOrderId(null);
        }
    };

    const openActionModal = (type, order) => {
        setActionModal({ type, order });
        setModalNote('');
        setModalLink('');
    };

    const handleSubmitActionModal = async (e) => {
        e.preventDefault();
        if (!actionModal) return;
        const { type, order } = actionModal;
        const orderId = order.id || order._id;
        setBusyOrderId(orderId);
        setFeedback({ type: '', message: '' });

        try {
            let endpoint = '';
            let body = {};
            if (type === 'reject_order') {
                endpoint = `/api/store/admin/orders/${orderId}/decision`;
                body = { decision: 'reject', adminNote: modalNote };
            } else if (type === 'reject_payment') {
                endpoint = `/api/store/admin/orders/${orderId}/payment-verify`;
                body = { decision: 'reject', adminNote: modalNote };
            } else if (type === 'fulfill') {
                endpoint = `/api/store/admin/orders/${orderId}/fulfill`;
                body = { fulfillmentLink: modalLink, fulfillmentNote: modalNote };
            }

            const res = await fetch(`${API_BASE_URL}${endpoint}`, {
                method: 'PUT',
                headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
                body: JSON.stringify(body)
            });
            const data = await res.json();
            if (res.ok && data.success) {
                setFeedback({ type: 'success', message: data.message || 'Order updated!' });
                setActionModal(null);
                fetchOrders(orderFilter);
            } else {
                setFeedback({ type: 'error', message: data.message || 'Action failed.' });
            }
        } catch {
            setFeedback({ type: 'error', message: 'Network error while updating order.' });
        } finally {
            setBusyOrderId(null);
        }
    };

    // UPI Settings Save (JSON only — no QR image stored)
    const handleSaveUpiSettings = async (e) => {
        e.preventDefault();
        setSavingUpi(true);
        setFeedback({ type: '', message: '' });
        try {
            const res = await fetch(`${API_BASE_URL}/api/store/admin/settings`, {
                method: 'PUT',
                headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
                body: JSON.stringify({
                    upiId: upiSettings.upiId.trim(),
                    payeeName: upiSettings.payeeName.trim(),
                    paymentInstructions: upiSettings.paymentInstructions.trim()
                })
            });
            const data = await res.json();
            if (res.ok && data.success) {
                setUpiSettings({
                    upiId: data.settings.upiId || '',
                    payeeName: data.settings.payeeName || 'Chaudhary & Sons',
                    paymentInstructions: data.settings.paymentInstructions || ''
                });
                setFeedback({ type: 'success', message: 'UPI ID saved! Exact-amount QR will be generated at runtime when users pay.' });
            } else {
                setFeedback({ type: 'error', message: data.message || 'Failed to save UPI settings.' });
            }
        } catch {
            setFeedback({ type: 'error', message: 'Network error while saving UPI settings.' });
        } finally {
            setSavingUpi(false);
        }
    };

    // Product CRUD
    const openProductModal = (prod = null) => {
        if (prod) {
            setEditingProduct(prod);
            const vis = prod.visibility || (prod.isActive === false ? 'hidden' : 'active');
            setProductForm({
                title: prod.title || '',
                description: prod.description || '',
                category: prod.category || 'Digital Services',
                productType: prod.productType || 'service',
                billingCycle: prod.billingCycle || 'month',
                deliveryTimeline: prod.deliveryTimeline || '24-48 Hours',
                price: String(prod.price ?? ''),
                originalPrice: prod.originalPrice !== null && prod.originalPrice !== undefined ? String(prod.originalPrice) : '',
                imageUrl: prod.imageUrl || '',
                stockQty: String(prod.stockQty ?? -1),
                visibility: vis
            });
        } else {
            setEditingProduct(null);
            setProductForm({
                title: '',
                description: '',
                category: 'Digital Services',
                productType: 'service',
                billingCycle: 'month',
                deliveryTimeline: '24-48 Hours',
                price: '',
                originalPrice: '',
                imageUrl: '',
                stockQty: '-1',
                visibility: 'active'
            });
        }
        setShowProductModal(true);
    };

    const handleProductImageUpload = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setUploadingProductImg(true);
        try {
            const formData = new FormData();
            formData.append('image', file);
            const res = await fetch(`${API_BASE_URL}/api/store/admin/upload-image`, {
                method: 'POST',
                headers: getAuthHeaders(),
                body: formData
            });
            const data = await res.json();
            if (res.ok && data.success) {
                setProductForm((prev) => ({ ...prev, imageUrl: data.imageUrl }));
            } else {
                alert(data.message || 'Image upload failed');
            }
        } catch {
            alert('Error uploading image');
        } finally {
            setUploadingProductImg(false);
        }
    };

    const handleSaveProduct = async (e) => {
        e.preventDefault();
        setSavingProduct(true);
        setFeedback({ type: '', message: '' });
        try {
            const targetId = editingProduct ? (editingProduct.id || editingProduct._id) : null;
            const url = targetId
                ? `${API_BASE_URL}/api/store/admin/products/${targetId}`
                : `${API_BASE_URL}/api/store/admin/products`;
            const method = targetId ? 'PUT' : 'POST';

            const res = await fetch(url, {
                method,
                headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
                body: JSON.stringify({
                    title: productForm.title.trim(),
                    description: productForm.description.trim(),
                    category: productForm.category.trim() || 'Digital Services',
                    productType: productForm.productType || 'service',
                    billingCycle: productForm.productType === 'subscription' ? (productForm.billingCycle || 'month') : null,
                    deliveryTimeline: productForm.deliveryTimeline.trim() || '24-48 Hours',
                    price: Number(productForm.price),
                    originalPrice: productForm.originalPrice === '' ? null : Number(productForm.originalPrice),
                    imageUrl: productForm.imageUrl.trim(),
                    stockQty: productForm.stockQty === '' ? -1 : Number(productForm.stockQty),
                    visibility: productForm.visibility || 'active',
                    isActive: (productForm.visibility || 'active') === 'active'
                })
            });
            const data = await res.json();
            if (res.ok && data.success) {
                setShowProductModal(false);
                setFeedback({ type: 'success', message: data.message || 'Service saved!' });
                fetchProducts();
            } else {
                alert(data.message || 'Failed to save service');
            }
        } catch {
            alert('Network error while saving service');
        } finally {
            setSavingProduct(false);
        }
    };

    const handleToggleProductActive = async (prod) => {
        const id = prod.id || prod._id;
        const currentVis = prod.visibility || (prod.isActive ? 'active' : 'hidden');
        const nextVis = currentVis === 'active' ? 'hidden' : 'active';
        try {
            const res = await fetch(`${API_BASE_URL}/api/store/admin/products/${id}`, {
                method: 'PUT',
                headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
                body: JSON.stringify({ visibility: nextVis, isActive: nextVis === 'active' })
            });
            if (res.ok) fetchProducts();
        } catch {}
    };

    const handleDeleteProduct = async (prod) => {
        if (!window.confirm(`Delete "${prod.title}" from ChaudharyStore? Existing orders will remain intact.`)) return;
        const id = prod.id || prod._id;
        try {
            const res = await fetch(`${API_BASE_URL}/api/store/admin/products/${id}`, {
                method: 'DELETE',
                headers: getAuthHeaders()
            });
            if (res.ok) {
                setFeedback({ type: 'success', message: 'Service deleted.' });
                fetchProducts();
            }
        } catch {}
    };

    const openBroadcastModal = async () => {
        setShowBroadcastModal(true);
        setConfirmBroadcastSend(false);
        setShowSaveTemplateBar(false);
        setBroadcastFeedback({ type: '', message: '' });
        setRecipientSearch('');
        setLoadingBroadcastUsers(true);
        fetchAnnouncementTemplates();
        try {
            const res = await fetch(`${API_BASE_URL}/api/users`, {
                headers: getAuthHeaders()
            });
            const data = await res.json();
            const activeUsers = (Array.isArray(data) ? data : []).filter(
                (u) => u.email && u.status !== 'suspended' && u.status !== 'inactive'
            );
            setBroadcastUsers(activeUsers);
            setSelectedRecipientEmails(
                Array.from(new Set(activeUsers.map((u) => String(u.email).trim().toLowerCase())))
            );
        } catch {
            setBroadcastUsers([]);
        } finally {
            setLoadingBroadcastUsers(false);
        }
    };

    const toggleRecipientEmail = (email) => {
        const clean = String(email || '').trim().toLowerCase();
        setConfirmBroadcastSend(false);
        setSelectedRecipientEmails((prev) =>
            prev.includes(clean) ? prev.filter((e) => e !== clean) : [...prev, clean]
        );
    };

    const handleSendBroadcast = async (mode) => {
        if (mode === 'selected') {
            if (selectedRecipientEmails.length === 0) {
                setBroadcastFeedback({ type: 'error', message: 'Please select at least one user first.' });
                return;
            }
            if (!confirmBroadcastSend) {
                setConfirmBroadcastSend(true);
                setBroadcastFeedback({
                    type: 'success',
                    message: `Ready to email ${selectedRecipientEmails.length} selected user(s). Click "Confirm & Send Now" below to dispatch.`
                });
                return;
            }
        }
        setConfirmBroadcastSend(false);
        setSendingBroadcast(true);
        setFeedback({ type: '', message: '' });
        setBroadcastFeedback({ type: '', message: '' });
        try {
            const highlights = broadcastForm.highlightsText
                .split('\n')
                .map((line) => line.trim())
                .filter(Boolean);

            const res = await fetch(`${API_BASE_URL}/api/store/admin/broadcast-email`, {
                method: 'POST',
                headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
                body: JSON.stringify({
                    mode,
                    recipientEmails: mode === 'selected' ? selectedRecipientEmails : [],
                    emailTheme: broadcastForm.emailTheme,
                    subject: broadcastForm.subject,
                    badgeText: broadcastForm.badgeText,
                    headline: broadcastForm.headline,
                    message: broadcastForm.message,
                    highlightsTitle: broadcastForm.highlightsTitle,
                    highlights,
                    ctaLabel: broadcastForm.ctaLabel,
                    ctaUrl: broadcastForm.ctaUrl
                })
            });
            const data = await res.json();
            if (res.ok && data.success) {
                setFeedback({ type: 'success', message: data.message });
                setBroadcastFeedback({ type: 'success', message: data.message });
            } else {
                const errMsg = data.message || 'Failed to send announcement email.';
                setFeedback({ type: 'error', message: errMsg });
                setBroadcastFeedback({ type: 'error', message: errMsg });
            }
        } catch {
            setFeedback({ type: 'error', message: 'Network error while sending announcement email.' });
            setBroadcastFeedback({ type: 'error', message: 'Network error while sending announcement email.' });
        } finally {
            setSendingBroadcast(false);
        }
    };

    return (
        <div className="adm-store-wrap animate-fade-in">
            {feedback.message && (
                <div className={`adm-store-banner ${feedback.type}`}>
                    {feedback.type === 'success' ? <CheckCircle2 size={17} /> : <AlertCircle size={17} />}
                    <span>{feedback.message}</span>
                </div>
            )}

            {/* MODE 1: ORDER MANAGEMENT */}
            {mode === 'orders' && (
                <>
                    <div className="mod-section-header">
                        <div className="section-title-wrap">
                            <PackageCheck size={19} style={{ color: '#ea580c' }} />
                            <h2>ChaudharyStore Order Management ({counts.all})</h2>
                        </div>
                        <button
                            type="button"
                            className="action-icon-btn edit"
                            onClick={() => fetchOrders(orderFilter)}
                            title="Refresh Orders"
                        >
                            <RefreshCw size={15} className={loadingOrders ? 'animate-spin' : ''} />
                            <span>Refresh</span>
                        </button>
                    </div>

                    <div className="adm-order-filters">
                        {[
                            { key: 'all', label: 'All Orders', count: counts.all },
                            { key: 'requested', label: 'Order Requested', count: counts.requested },
                            { key: 'accepted', label: 'Awaiting Payment', count: counts.accepted },
                            { key: 'payment_submitted', label: 'Verify Payment', count: counts.payment_submitted },
                            { key: 'paid', label: 'Paid • Ready to Fulfill', count: counts.paid },
                            { key: 'fulfilled', label: 'Fulfilled', count: counts.fulfilled },
                            { key: 'rejected', label: 'Rejected', count: counts.rejected }
                        ].map((f) => (
                            <button
                                key={f.key}
                                type="button"
                                className={`adm-filter-pill ${orderFilter === f.key ? 'active' : ''}`}
                                onClick={() => setOrderFilter(f.key)}
                            >
                                <span>{f.label}</span>
                                <span className="adm-filter-count">{f.count}</span>
                            </button>
                        ))}
                    </div>

                    {loadingOrders ? (
                        <div className="empty-panel glass-card">
                            <Sparkles size={28} className="animate-spin" color="#ea580c" />
                            <p>Loading store orders...</p>
                        </div>
                    ) : orders.length === 0 ? (
                        <div className="empty-panel glass-card">
                            <ShoppingBag size={36} color="#94a3b8" />
                            <p>No orders found for this filter.</p>
                        </div>
                    ) : (
                        <div className="adm-orders-list">
                            {orders.map((order) => {
                                const orderId = order.id || order._id;
                                const isBusy = busyOrderId === orderId;
                                const cardHighlight =
                                    order.status === 'requested' ? 'highlight-requested' :
                                    order.status === 'payment_submitted' ? 'highlight-verify' :
                                    order.status === 'paid' ? 'highlight-paid' : '';

                                return (
                                    <div key={orderId} className={`adm-order-card ${cardHighlight}`}>
                                        <div className="adm-order-head">
                                            <div className="adm-order-title-group">
                                                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                                                    <span className="store-order-number">{order.orderNumber}</span>
                                                    <span className="store-order-date">
                                                        {order.createdAt ? new Date(order.createdAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''}
                                                    </span>
                                                </div>
                                                <h3>
                                                    {order.productTitle} (×{order.quantity || 1}{formatBillingSuffix(order) ? ` • ${formatBillingSuffix(order)}` : ''})
                                                </h3>
                                            </div>
                                            <span className={`store-status-pill ${order.status}`}>
                                                {STATUS_LABELS[order.status] || order.status}
                                            </span>
                                        </div>

                                        <div className="adm-order-meta-grid">
                                            <div className="adm-meta-cell">
                                                <span className="adm-meta-label">Customer</span>
                                                <span className="adm-meta-val">{order.userName || 'Member'}</span>
                                            </div>
                                            <div className="adm-meta-cell">
                                                <span className="adm-meta-label">Email</span>
                                                <span className="adm-meta-val">{order.userEmail}</span>
                                            </div>
                                            <div className="adm-meta-cell">
                                                <span className="adm-meta-label">Phone / WhatsApp</span>
                                                <span className="adm-meta-val">{order.userPhone || 'Not provided'}</span>
                                            </div>
                                            <div className="adm-meta-cell">
                                                <span className="adm-meta-label">Total Payable</span>
                                                <span className="adm-meta-val" style={{ color: '#ea580c', fontSize: '1rem', fontWeight: 800 }}>
                                                    ₹{Number(order.totalAmount || 0).toLocaleString('en-IN')}
                                                </span>
                                            </div>
                                        </div>

                                        {order.customerNote && (
                                            <div className="store-order-note-box neutral">
                                                <strong>Customer Brief / Requirements:</strong>
                                                <span>{order.customerNote}</span>
                                            </div>
                                        )}

                                        {order.paymentUtr && (
                                            <div className="adm-payment-proof-box">
                                                <div>
                                                    <div style={{ fontSize: '0.74rem', fontWeight: 700, textTransform: 'uppercase' }}>
                                                        UPI Payment Reference ({order.paymentStatus})
                                                    </div>
                                                    <div style={{ fontFamily: 'monospace', fontSize: '1rem', fontWeight: 800 }}>
                                                        UTR: {order.paymentUtr}
                                                    </div>
                                                </div>
                                                {order.paymentProofUrl && (
                                                    <button
                                                        type="button"
                                                        className="adm-proof-thumb-link"
                                                        style={{ cursor: 'pointer' }}
                                                        disabled={openingProofOrderId === orderId}
                                                        onClick={() => handleOpenAdminPaymentProof(order)}
                                                    >
                                                        <ExternalLink size={14} />
                                                        <span>{openingProofOrderId === orderId ? 'Opening...' : 'View Payment Screenshot'}</span>
                                                    </button>
                                                )}
                                            </div>
                                        )}

                                        {order.adminNote && (
                                            <div className="store-order-note-box warning">
                                                <strong>Admin Note:</strong>
                                                <span>{order.adminNote}</span>
                                            </div>
                                        )}

                                        {order.status === 'fulfilled' && (order.fulfillmentNote || order.fulfillmentLink) && (
                                            <div className="store-order-note-box success">
                                                <strong>Fulfillment Delivery Sent:</strong>
                                                {order.fulfillmentNote && <span>{order.fulfillmentNote}</span>}
                                                {order.fulfillmentLink && isSafeHttpUrl(order.fulfillmentLink) && (
                                                    <a href={order.fulfillmentLink} target="_blank" rel="noopener noreferrer" className="store-fulfillment-link">
                                                        {order.fulfillmentLink} <ExternalLink size={13} />
                                                    </a>
                                                )}
                                            </div>
                                        )}

                                        <div className="adm-order-actions">
                                            {order.status === 'requested' && (
                                                <>
                                                    <button
                                                        type="button"
                                                        className="adm-btn adm-btn-reject"
                                                        disabled={isBusy}
                                                        onClick={() => openActionModal('reject_order', order)}
                                                    >
                                                        <X size={15} />
                                                        <span>Reject</span>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="adm-btn adm-btn-accept"
                                                        disabled={isBusy}
                                                        onClick={() => handleAcceptOrder(order)}
                                                    >
                                                        <Check size={15} />
                                                        <span>{isBusy ? 'Processing...' : 'Accept Order'}</span>
                                                    </button>
                                                </>
                                            )}

                                            {order.status === 'accepted' && (
                                                <>
                                                    <span style={{ fontSize: '0.82rem', color: '#71717a', marginRight: 'auto' }}>
                                                        <Clock size={13} style={{ display: 'inline', marginRight: 5 }} />
                                                        Waiting for user to scan UPI QR &amp; submit UTR.
                                                    </span>
                                                    <button
                                                        type="button"
                                                        className="adm-btn adm-btn-reject"
                                                        disabled={isBusy}
                                                        onClick={() => openActionModal('reject_order', order)}
                                                    >
                                                        <X size={15} />
                                                        <span>Reject / Close</span>
                                                    </button>
                                                </>
                                            )}

                                            {order.status === 'payment_submitted' && (
                                                <>
                                                    <button
                                                        type="button"
                                                        className="adm-btn adm-btn-reject"
                                                        disabled={isBusy}
                                                        onClick={() => openActionModal('reject_payment', order)}
                                                    >
                                                        <X size={15} />
                                                        <span>Reject Payment (Retry)</span>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="adm-btn adm-btn-accept"
                                                        disabled={isBusy}
                                                        onClick={() => handleApprovePayment(order)}
                                                    >
                                                        <ShieldCheck size={15} />
                                                        <span>{isBusy ? 'Confirming...' : 'Confirm Payment Success'}</span>
                                                    </button>
                                                </>
                                            )}

                                            {order.status === 'paid' && (
                                                <button
                                                    type="button"
                                                    className="adm-btn adm-btn-fulfill"
                                                    disabled={isBusy}
                                                    onClick={() => openActionModal('fulfill', order)}
                                                >
                                                    <PackageCheck size={15} />
                                                    <span>Fulfill Order</span>
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </>
            )}

            {/* MODE 2: STORE PRODUCTS & UPI QR SETTINGS */}
            {mode === 'products' && (
                <>
                    {/* UPI QR Configuration Card */}
                    <section className="adm-upi-card">
                        <div className="mod-section-header" style={{ marginBottom: 0 }}>
                            <div className="section-title-wrap">
                                <QrCode size={19} style={{ color: '#ea580c' }} />
                                <h2>UPI QR Payment Settings</h2>
                            </div>
                            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                                <button
                                    type="button"
                                    className="adm-btn adm-btn-fulfill"
                                    onClick={openBroadcastModal}
                                >
                                    <Megaphone size={14} />
                                    <span>Email Announcement to Users</span>
                                </button>
                                <Link to="/store" className="adm-btn adm-btn-secondary" style={{ textDecoration: 'none' }}>
                                    <ExternalLink size={14} />
                                    <span>Preview ChaudharyStore</span>
                                </Link>
                            </div>
                        </div>

                        <form onSubmit={handleSaveUpiSettings} className="adm-upi-grid">
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                                <div className="modal-form-grid" style={{ marginBottom: 0 }}>
                                    <div className="modal-field">
                                        <label>Merchant / Owner UPI ID *</label>
                                        <input
                                            type="text"
                                            value={upiSettings.upiId}
                                            onChange={(e) => setUpiSettings({ ...upiSettings, upiId: e.target.value })}
                                            placeholder="yourname@okaxis / yourname@ybl"
                                        />
                                    </div>
                                    <div className="modal-field">
                                        <label>Payee Display Name</label>
                                        <input
                                            type="text"
                                            value={upiSettings.payeeName}
                                            onChange={(e) => setUpiSettings({ ...upiSettings, payeeName: e.target.value })}
                                            placeholder="Chaudhary & Sons"
                                        />
                                    </div>
                                    <div className="modal-field full-width">
                                        <label>Payment Instructions Shown to Users</label>
                                        <textarea
                                            rows={2}
                                            className="adm-modal-textarea"
                                            value={upiSettings.paymentInstructions}
                                            onChange={(e) => setUpiSettings({ ...upiSettings, paymentInstructions: e.target.value })}
                                            placeholder="Scan QR with any UPI app and submit your 12-digit UTR..."
                                        />
                                    </div>
                                </div>
                                <div>
                                    <button type="submit" className="adm-btn adm-btn-fulfill" disabled={savingUpi}>
                                        <Save size={15} />
                                        <span>{savingUpi ? 'Saving UPI Settings...' : 'Save UPI ID'}</span>
                                    </button>
                                </div>
                            </div>

                            <div className="adm-upi-preview-box">
                                <span style={{ fontSize: '0.76rem', fontWeight: 800, textTransform: 'uppercase', color: '#52525b' }}>
                                    Runtime UPI QR Preview
                                </span>
                                {sampleQrDataUrl ? (
                                    <img src={sampleQrDataUrl} alt="Runtime Generated UPI QR" />
                                ) : (
                                    <div style={{ padding: '26px 12px', color: '#71717a', fontSize: '0.82rem' }}>
                                        Enter your UPI ID — exact-amount QR codes are generated automatically at runtime for each user order (nothing stored).
                                    </div>
                                )}
                                <small style={{ color: '#52525b', fontSize: '0.78rem' }}>
                                    {upiSettings.upiId
                                        ? `Generated live at runtime for ${upiSettings.upiId}`
                                        : 'No UPI ID configured yet'}
                                </small>
                            </div>
                        </form>
                    </section>

                    {/* Products Catalog Section */}
                    <section>
                        <div className="mod-section-header">
                            <div className="section-title-wrap">
                                <ShoppingBag size={19} style={{ color: '#ea580c' }} />
                                <h2>Digital Services Catalog ({products.length})</h2>
                            </div>
                            <button
                                type="button"
                                className="btn-primary add-user-btn"
                                onClick={() => openProductModal()}
                            >
                                <Plus size={16} />
                                <span>Add New Service</span>
                            </button>
                        </div>

                        {loadingProducts ? (
                            <div className="empty-panel glass-card">
                                <Sparkles size={28} className="animate-spin" color="#ea580c" />
                                <p>Loading store services...</p>
                            </div>
                        ) : products.length === 0 ? (
                            <div className="empty-panel glass-card">
                                <ShoppingBag size={36} color="#ea580c" />
                                <p>No digital services added yet. Click "Add New Service" to publish your first listing on ChaudharyStore.</p>
                            </div>
                        ) : (
                            <div className="adm-products-grid">
                                {products.map((prod) => {
                                    const vis = prod.visibility || (prod.isActive === false ? 'hidden' : 'active');
                                    return (
                                    <div key={prod.id || prod._id} className={`adm-product-card ${vis === 'hidden' ? 'is-hidden' : ''}`}>
                                        <div className="adm-product-img">
                                            {prod.imageUrl ? (
                                                <img src={resolveMediaUrl(prod.imageUrl)} alt={prod.title} />
                                            ) : (
                                                <ShoppingBag size={34} color="#ea580c" />
                                            )}
                                        </div>
                                        <div className="adm-product-body">
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                                                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                                                    <span className="badge-pill cyan">{prod.category}</span>
                                                    {prod.productType === 'subscription' && (
                                                        <span className="badge-pill amber">Subscription</span>
                                                    )}
                                                </div>
                                                <span className={`badge-pill ${vis === 'active' ? 'emerald' : vis === 'coming_soon' ? 'cyan' : 'amber'}`}>
                                                    {vis === 'active' ? 'Live' : vis === 'coming_soon' ? 'Coming Soon' : 'Hidden'}
                                                </span>
                                            </div>
                                            <h3 style={{ margin: '2px 0', fontSize: '1.02rem' }}>{prod.title}</h3>
                                            <p style={{ margin: 0, fontSize: '0.82rem', color: '#52525b', lineHeight: 1.45 }}>
                                                {prod.description.slice(0, 120)}{prod.description.length > 120 ? '...' : ''}
                                            </p>
                                            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginTop: 4 }}>
                                                <strong style={{ fontSize: '1.15rem', color: '#09090b' }}>
                                                    ₹{Number(prod.price || 0).toLocaleString('en-IN')}
                                                    {formatBillingSuffix(prod) && (
                                                        <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#ea580c', marginLeft: 3 }}>
                                                            {formatBillingSuffix(prod)}
                                                        </span>
                                                    )}
                                                </strong>
                                                {prod.originalPrice > prod.price && (
                                                    <span style={{ fontSize: '0.8rem', color: '#71717a', textDecoration: 'line-through' }}>
                                                        ₹{Number(prod.originalPrice).toLocaleString('en-IN')}
                                                    </span>
                                                )}
                                                <span style={{ marginLeft: 'auto', fontSize: '0.76rem', color: '#0284c7', fontWeight: 700 }}>
                                                    {prod.deliveryTimeline}
                                                </span>
                                            </div>
                                            <div className="adm-product-actions">
                                                <button type="button" className="adm-btn adm-btn-secondary" onClick={() => openProductModal(prod)}>
                                                    <Edit size={14} /> Edit
                                                </button>
                                                <button type="button" className="adm-btn adm-btn-secondary" onClick={() => handleToggleProductActive(prod)}>
                                                    {vis === 'active' ? <><EyeOff size={14} /> Hide</> : <><Eye size={14} /> Make Live</>}
                                                </button>
                                                <button type="button" className="adm-btn adm-btn-reject" onClick={() => handleDeleteProduct(prod)}>
                                                    <Trash2 size={14} />
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                    );
                                })}
                            </div>
                        )}
                    </section>
                </>
            )}

            {/* Announcement Email Broadcast Modal */}
            {showBroadcastModal && createPortal(
                <div className="modal-backdrop-blur animate-fade-in" onClick={() => !sendingBroadcast && setShowBroadcastModal(false)}>
                    <div className="modal-glass-card glass-card" style={{ maxWidth: 620 }} onClick={(e) => e.stopPropagation()}>
                        <div className="modal-head">
                            <h2>
                                <Megaphone size={20} style={{ display: 'inline', marginRight: 8, color: '#ea580c', verticalAlign: 'text-bottom' }} />
                                Send CSCORP Announcement Email
                            </h2>
                            <button
                                type="button"
                                className="modal-close-icon"
                                onClick={() => !sendingBroadcast && setShowBroadcastModal(false)}
                            >
                                <X size={20} />
                            </button>
                        </div>

                        <p style={{ fontSize: '0.84rem', color: '#52525b', marginTop: -8, marginBottom: 12 }}>
                            Pick a ready-made announcement template below or customize every field. Send a <strong>Test Email</strong> to yourself first to preview the HTML design.
                        </p>

                        {/* DB-Backed Announcement Template Dropdown + Create / Update / Delete Controls */}
                        <div style={{ marginBottom: 14, padding: '12px 14px', borderRadius: 14, background: '#fafafa', border: '1px solid #e4e4e7' }}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
                                <label style={{ fontSize: '0.76rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#27272a', margin: 0 }}>
                                    Announcement Template ({dbAnnouncementTemplates.length} Saved in DB)
                                </label>
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                                    <button
                                        type="button"
                                        className="adm-mini-link-btn"
                                        onClick={() => {
                                            setShowSaveTemplateBar((v) => !v);
                                            if (!showSaveTemplateBar) {
                                                setNewTemplateName('');
                                            }
                                        }}
                                        style={{ color: '#ea580c', fontWeight: 800 }}
                                    >
                                        {showSaveTemplateBar ? 'Close New Form' : '+ Save as New Template'}
                                    </button>
                                    {selectedAnnouncementTpl && (
                                        <>
                                            <button
                                                type="button"
                                                className="adm-mini-link-btn"
                                                disabled={savingTemplate}
                                                onClick={handleUpdateCurrentAnnouncementTemplate}
                                            >
                                                Update Saved
                                            </button>
                                            <button
                                                type="button"
                                                className="adm-mini-link-btn"
                                                disabled={savingTemplate}
                                                onClick={handleDeleteCurrentAnnouncementTemplate}
                                                style={{ color: '#dc2626' }}
                                            >
                                                Delete
                                            </button>
                                        </>
                                    )}
                                </div>
                            </div>

                            <select
                                value={selectedAnnouncementTpl}
                                onChange={(e) => handleAnnouncementDropdownChange(e.target.value)}
                                disabled={loadingAnnouncementTemplates}
                                style={{
                                    width: '100%',
                                    padding: '10px 12px',
                                    borderRadius: 10,
                                    border: '1px solid #d4d4d8',
                                    background: '#ffffff',
                                    fontSize: '0.86rem',
                                    fontWeight: 700,
                                    color: '#09090b',
                                    cursor: 'pointer'
                                }}
                            >
                                <option value="__new_blank__">＋ Create Blank New Announcement...</option>
                                {dbAnnouncementTemplates.some((t) => !t.isSystem) && (
                                    <optgroup label="⭐ Custom Saved Templates (DB)">
                                        {dbAnnouncementTemplates
                                            .filter((t) => !t.isSystem)
                                            .map((tpl) => (
                                                <option key={tpl.id} value={tpl.id}>
                                                    [{tpl.category}] {tpl.name}
                                                </option>
                                            ))}
                                    </optgroup>
                                )}
                                <optgroup label="🚀 CSCORP Platform Announcement Templates">
                                    {dbAnnouncementTemplates
                                        .filter((t) => t.isSystem)
                                        .map((tpl) => (
                                            <option key={tpl.id} value={tpl.id}>
                                                [{tpl.category}] {tpl.name}
                                            </option>
                                        ))}
                                </optgroup>
                            </select>

                            {/* Inline Save New Template to DB Bar */}
                            {showSaveTemplateBar && (
                                <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px dashed #d4d4d8', display: 'grid', gridTemplateColumns: '1.3fr 0.9fr auto', gap: 8, alignItems: 'end' }}>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: 800, color: '#52525b', marginBottom: 4 }}>
                                            New Template Name *
                                        </label>
                                        <input
                                            type="text"
                                            value={newTemplateName}
                                            onChange={(e) => setNewTemplateName(e.target.value)}
                                            placeholder="e.g., Diwali Offer / New Feature"
                                            style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid #d4d4d8', fontSize: '0.82rem' }}
                                        />
                                    </div>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: 800, color: '#52525b', marginBottom: 4 }}>
                                            Platform / Category
                                        </label>
                                        <input
                                            type="text"
                                            value={newTemplateCategory}
                                            onChange={(e) => setNewTemplateCategory(e.target.value)}
                                            placeholder="CV Builder, Store, Offer..."
                                            style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid #d4d4d8', fontSize: '0.82rem' }}
                                        />
                                    </div>
                                    <button
                                        type="button"
                                        disabled={savingTemplate}
                                        onClick={handleSaveNewAnnouncementTemplate}
                                        className="btn-primary"
                                        style={{ padding: '8px 14px', fontSize: '0.78rem', borderRadius: 10 }}
                                    >
                                        {savingTemplate ? 'Saving...' : 'Save to DB'}
                                    </button>
                                </div>
                            )}
                        </div>

                        <div className="modal-form-grid" style={{ marginBottom: 14 }}>
                            <div className="modal-field">
                                <label>Email Visual Layout</label>
                                <select
                                    value={broadcastForm.emailTheme}
                                    onChange={(e) => setBroadcastForm({ ...broadcastForm, emailTheme: e.target.value })}
                                >
                                    <option value="launch-orange">Template A — Warm Orange Launch Spotlight</option>
                                    <option value="dark-executive">Template B — Dark Obsidian Executive Hero</option>
                                </select>
                            </div>
                            <div className="modal-field">
                                <label>Highlights Box Heading</label>
                                <input
                                    type="text"
                                    value={broadcastForm.highlightsTitle}
                                    onChange={(e) => setBroadcastForm({ ...broadcastForm, highlightsTitle: e.target.value })}
                                    maxLength={100}
                                />
                            </div>
                            <div className="modal-field full-width">
                                <label>Email Subject *</label>
                                <input
                                    type="text"
                                    value={broadcastForm.subject}
                                    onChange={(e) => setBroadcastForm({ ...broadcastForm, subject: e.target.value })}
                                    maxLength={180}
                                />
                            </div>
                            <div className="modal-field">
                                <label>Top Pill Badge</label>
                                <input
                                    type="text"
                                    value={broadcastForm.badgeText}
                                    onChange={(e) => setBroadcastForm({ ...broadcastForm, badgeText: e.target.value })}
                                    maxLength={60}
                                />
                            </div>
                            <div className="modal-field">
                                <label>Headline *</label>
                                <input
                                    type="text"
                                    value={broadcastForm.headline}
                                    onChange={(e) => setBroadcastForm({ ...broadcastForm, headline: e.target.value })}
                                    maxLength={200}
                                />
                            </div>
                            <div className="modal-field full-width">
                                <label>Main Message Body *</label>
                                <textarea
                                    rows={4}
                                    className="adm-modal-textarea"
                                    value={broadcastForm.message}
                                    onChange={(e) => setBroadcastForm({ ...broadcastForm, message: e.target.value })}
                                />
                            </div>
                            <div className="modal-field full-width">
                                <label>Feature Highlights (one bullet per line)</label>
                                <textarea
                                    rows={3}
                                    className="adm-modal-textarea"
                                    value={broadcastForm.highlightsText}
                                    onChange={(e) => setBroadcastForm({ ...broadcastForm, highlightsText: e.target.value })}
                                />
                            </div>
                            <div className="modal-field">
                                <label>Button Text</label>
                                <input
                                    type="text"
                                    value={broadcastForm.ctaLabel}
                                    onChange={(e) => setBroadcastForm({ ...broadcastForm, ctaLabel: e.target.value })}
                                />
                            </div>
                            <div className="modal-field">
                                <label>Button URL (https://...)</label>
                                <input
                                    type="url"
                                    value={broadcastForm.ctaUrl}
                                    onChange={(e) => setBroadcastForm({ ...broadcastForm, ctaUrl: e.target.value })}
                                />
                            </div>
                            <div className="modal-field full-width">
                                <div className="adm-recipient-head">
                                    <label>
                                        Select Recipients ({selectedRecipientEmails.length} of {broadcastUsers.length} selected)
                                    </label>
                                    <div style={{ display: 'flex', gap: 6 }}>
                                        <button
                                            type="button"
                                            className="adm-mini-link-btn"
                                            onClick={() => setSelectedRecipientEmails(
                                                Array.from(new Set(broadcastUsers.map((u) => String(u.email).trim().toLowerCase())))
                                            )}
                                        >
                                            Select All
                                        </button>
                                        <button
                                            type="button"
                                            className="adm-mini-link-btn"
                                            onClick={() => setSelectedRecipientEmails([])}
                                        >
                                            Clear
                                        </button>
                                    </div>
                                </div>

                                <input
                                    type="text"
                                    value={recipientSearch}
                                    onChange={(e) => setRecipientSearch(e.target.value)}
                                    placeholder="Search user by name or email..."
                                    style={{ marginBottom: 8 }}
                                />

                                <div className="adm-recipient-list">
                                    {loadingBroadcastUsers ? (
                                        <div className="adm-recipient-empty">Loading users...</div>
                                    ) : broadcastUsers.length === 0 ? (
                                        <div className="adm-recipient-empty">No active users found.</div>
                                    ) : (
                                        broadcastUsers
                                            .filter((u) => {
                                                const q = recipientSearch.trim().toLowerCase();
                                                if (!q) return true;
                                                const fullName = `${u.firstName || ''} ${u.lastName || ''}`.toLowerCase();
                                                return fullName.includes(q) || String(u.email || '').toLowerCase().includes(q);
                                            })
                                            .map((u) => {
                                                const cleanEmail = String(u.email).trim().toLowerCase();
                                                const checked = selectedRecipientEmails.includes(cleanEmail);
                                                const fullName = `${u.firstName || ''} ${u.lastName || ''}`.trim() || u.username || 'Member';
                                                return (
                                                    <label
                                                        key={u._id || u.id || cleanEmail}
                                                        className={`adm-recipient-item ${checked ? 'is-checked' : ''}`}
                                                    >
                                                        <input
                                                            type="checkbox"
                                                            checked={checked}
                                                            onChange={() => toggleRecipientEmail(cleanEmail)}
                                                        />
                                                        <div className="adm-recipient-info">
                                                            <span className="adm-recipient-name">
                                                                {fullName}
                                                                {u.role === 'admin' && <span className="adm-recipient-role">ADMIN</span>}
                                                            </span>
                                                            <span className="adm-recipient-email">{cleanEmail}</span>
                                                        </div>
                                                    </label>
                                                );
                                            })
                                    )}
                                </div>
                            </div>
                        </div>

                        {broadcastFeedback.message && (
                            <div className={`adm-store-banner ${broadcastFeedback.type}`} style={{ marginBottom: 14 }}>
                                {broadcastFeedback.type === 'success' ? <CheckCircle2 size={17} /> : <AlertCircle size={17} />}
                                <span>{broadcastFeedback.message}</span>
                            </div>
                        )}

                        <div className="modal-actions-foot" style={{ flexWrap: 'wrap' }}>
                            <button
                                type="button"
                                className="btn-secondary"
                                disabled={sendingBroadcast}
                                onClick={() => setShowBroadcastModal(false)}
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                className="adm-btn adm-btn-secondary"
                                disabled={sendingBroadcast}
                                onClick={() => handleSendBroadcast('test')}
                            >
                                <Send size={15} />
                                <span>{sendingBroadcast ? 'Sending...' : 'Send Test to Me'}</span>
                            </button>
                            <button
                                type="button"
                                className={`adm-btn ${confirmBroadcastSend ? 'adm-btn-accept' : 'adm-btn-fulfill'}`}
                                disabled={sendingBroadcast || selectedRecipientEmails.length === 0}
                                onClick={() => handleSendBroadcast('selected')}
                            >
                                <Megaphone size={15} />
                                <span>
                                    {sendingBroadcast
                                        ? 'Sending...'
                                        : confirmBroadcastSend
                                            ? `Confirm & Send Now (${selectedRecipientEmails.length})`
                                            : `Send to Selected (${selectedRecipientEmails.length})`}
                                </span>
                            </button>
                        </div>
                    </div>
                </div>,
                document.body
            )}

            {/* Add / Edit Product Modal */}
            {showProductModal && createPortal(
                <div className="modal-backdrop-blur animate-fade-in" onClick={() => setShowProductModal(false)}>
                    <div className="modal-glass-card glass-card" onClick={(e) => e.stopPropagation()}>
                        <div className="modal-head">
                            <h2>{editingProduct ? 'Edit Digital Service' : 'Add Digital Service to ChaudharyStore'}</h2>
                            <button type="button" className="modal-close-icon" onClick={() => setShowProductModal(false)}>
                                <X size={20} />
                            </button>
                        </div>

                        <form onSubmit={handleSaveProduct}>
                            <div className="modal-form-grid">
                                <div className="modal-field full-width">
                                    <label>Service Title *</label>
                                    <input
                                        type="text"
                                        required
                                        value={productForm.title}
                                        onChange={(e) => setProductForm({ ...productForm, title: e.target.value })}
                                        placeholder="e.g., IBM Maximo Automation Script Audit & Setup"
                                    />
                                </div>
                                <div className="modal-field">
                                    <label>Category</label>
                                    <input
                                        type="text"
                                        value={productForm.category}
                                        onChange={(e) => setProductForm({ ...productForm, category: e.target.value })}
                                        placeholder="Digital Services / Consulting / Tools"
                                    />
                                </div>
                                <div className="modal-field">
                                    <label>Service Type *</label>
                                    <select
                                        value={productForm.productType}
                                        onChange={(e) => setProductForm({
                                            ...productForm,
                                            productType: e.target.value,
                                            billingCycle: e.target.value === 'subscription' ? (productForm.billingCycle || 'month') : 'month'
                                        })}
                                    >
                                        <option value="service">One-Time Service</option>
                                        <option value="subscription">Subscription (Recurring)</option>
                                        <option value="digital">Digital Product / Download</option>
                                    </select>
                                </div>
                                {productForm.productType === 'subscription' && (
                                    <div className="modal-field">
                                        <label>Subscription Duration *</label>
                                        <select
                                            value={productForm.billingCycle}
                                            onChange={(e) => setProductForm({ ...productForm, billingCycle: e.target.value })}
                                        >
                                            <option value="month">Per Month (/month)</option>
                                            <option value="hour">Per Hour (/hour)</option>
                                            <option value="year">Per Year (/year)</option>
                                        </select>
                                    </div>
                                )}
                                <div className="modal-field">
                                    <label>Delivery Timeline</label>
                                    <input
                                        type="text"
                                        value={productForm.deliveryTimeline}
                                        onChange={(e) => setProductForm({ ...productForm, deliveryTimeline: e.target.value })}
                                        placeholder="e.g., 24-48 Hours / Instant"
                                    />
                                </div>
                                <div className="modal-field">
                                    <label>Price (₹ INR) *</label>
                                    <input
                                        type="number"
                                        min="0"
                                        step="1"
                                        required
                                        value={productForm.price}
                                        onChange={(e) => setProductForm({ ...productForm, price: e.target.value })}
                                        placeholder="1999"
                                    />
                                </div>
                                <div className="modal-field">
                                    <label>Original MRP (₹ Optional)</label>
                                    <input
                                        type="number"
                                        min="0"
                                        step="1"
                                        value={productForm.originalPrice}
                                        onChange={(e) => setProductForm({ ...productForm, originalPrice: e.target.value })}
                                        placeholder="2999"
                                    />
                                </div>
                                <div className="modal-field">
                                    <label>Available Slots (-1 = Unlimited)</label>
                                    <input
                                        type="number"
                                        min="-1"
                                        value={productForm.stockQty}
                                        onChange={(e) => setProductForm({ ...productForm, stockQty: e.target.value })}
                                    />
                                </div>
                                <div className="modal-field">
                                    <label>Visibility</label>
                                    <select
                                        value={productForm.visibility}
                                        onChange={(e) => setProductForm({ ...productForm, visibility: e.target.value })}
                                    >
                                        <option value="active">Live on ChaudharyStore</option>
                                        <option value="coming_soon">Coming Soon</option>
                                        <option value="hidden">Hidden (Draft)</option>
                                    </select>
                                </div>
                                <div className="modal-field full-width">
                                    <label>Cover Image (Upload or Paste Image URL)</label>
                                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                                        <input
                                            type="text"
                                            style={{ flex: 1, minWidth: 200 }}
                                            value={productForm.imageUrl}
                                            onChange={(e) => setProductForm({ ...productForm, imageUrl: e.target.value })}
                                            placeholder="/uploads/images/... or https://..."
                                        />
                                        <label className="adm-btn adm-btn-secondary" style={{ cursor: 'pointer' }}>
                                            <Upload size={14} />
                                            <span>{uploadingProductImg ? 'Uploading...' : 'Upload'}</span>
                                            <input
                                                type="file"
                                                accept="image/png,image/jpeg,image/webp,image/gif"
                                                onChange={handleProductImageUpload}
                                                style={{ display: 'none' }}
                                            />
                                        </label>
                                    </div>
                                </div>
                                <div className="modal-field full-width">
                                    <label>Service Description *</label>
                                    <textarea
                                        rows={4}
                                        required
                                        className="adm-modal-textarea"
                                        value={productForm.description}
                                        onChange={(e) => setProductForm({ ...productForm, description: e.target.value })}
                                        placeholder="Describe what's included in this digital service, deliverables, and support..."
                                    />
                                </div>
                            </div>

                            <div className="modal-actions-foot">
                                <button type="button" className="btn-secondary" onClick={() => setShowProductModal(false)}>
                                    Cancel
                                </button>
                                <button type="submit" className="btn-primary" disabled={savingProduct}>
                                    <Save size={16} />
                                    <span>{savingProduct ? 'Saving...' : (editingProduct ? 'Update Service' : 'Publish Service')}</span>
                                </button>
                            </div>
                        </form>
                    </div>
                </div>,
                document.body
            )}

            {/* Order Action Modal (Reject Order / Reject Payment / Fulfill Order) */}
            {actionModal && createPortal(
                <div className="modal-backdrop-blur animate-fade-in" onClick={() => setActionModal(null)}>
                    <div className="modal-glass-card glass-card" style={{ maxWidth: 500 }} onClick={(e) => e.stopPropagation()}>
                        <div className="modal-head">
                            <h2>
                                {actionModal.type === 'fulfill' && `Fulfill Order ${actionModal.order.orderNumber}`}
                                {actionModal.type === 'reject_order' && `Reject Order ${actionModal.order.orderNumber}`}
                                {actionModal.type === 'reject_payment' && `Reject UPI Payment (${actionModal.order.orderNumber})`}
                            </h2>
                            <button type="button" className="modal-close-icon" onClick={() => setActionModal(null)}>
                                <X size={20} />
                            </button>
                        </div>

                        <form onSubmit={handleSubmitActionModal} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                            {actionModal.type === 'fulfill' && (
                                <div className="modal-field">
                                    <label>
                                        <LinkIcon size={13} style={{ display: 'inline', marginRight: 5 }} />
                                        Delivery / Access Link (Optional — Drive, GitHub, PDF, Meeting URL)
                                    </label>
                                    <input
                                        type="url"
                                        value={modalLink}
                                        onChange={(e) => setModalLink(e.target.value)}
                                        placeholder="https://..."
                                    />
                                </div>
                            )}

                            <div className="modal-field">
                                <label>
                                    {actionModal.type === 'fulfill'
                                        ? 'Fulfillment Note / Instructions for Customer *'
                                        : actionModal.type === 'reject_payment'
                                            ? 'Reason for Payment Rejection (User can re-submit UTR) *'
                                            : 'Rejection Reason (Optional, shown to customer)'}
                                </label>
                                <textarea
                                    rows={3}
                                    required={actionModal.type !== 'reject_order'}
                                    className="adm-modal-textarea"
                                    value={modalNote}
                                    onChange={(e) => setModalNote(e.target.value)}
                                    placeholder={
                                        actionModal.type === 'fulfill'
                                            ? 'Share delivery notes, access steps, or confirmation details...'
                                            : actionModal.type === 'reject_payment'
                                                ? 'e.g., UTR not received in bank statement. Please verify and re-submit.'
                                                : 'e.g., Currently out of slots for this week.'
                                    }
                                />
                            </div>

                            <div className="modal-actions-foot">
                                <button type="button" className="btn-secondary" onClick={() => setActionModal(null)}>
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className={`adm-btn ${actionModal.type === 'fulfill' ? 'adm-btn-fulfill' : 'adm-btn-reject'}`}
                                    disabled={busyOrderId === (actionModal.order.id || actionModal.order._id)}
                                >
                                    {actionModal.type === 'fulfill' ? <PackageCheck size={16} /> : <X size={16} />}
                                    <span>
                                        {actionModal.type === 'fulfill'
                                            ? 'Mark Order Fulfilled'
                                            : actionModal.type === 'reject_payment'
                                                ? 'Reject Payment & Request Retry'
                                                : 'Confirm Reject Order'}
                                    </span>
                                </button>
                            </div>
                        </form>
                    </div>
                </div>,
                document.body
            )}
        </div>
    );
};

export default AdminStoreManager;
