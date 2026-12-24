import React, { useState } from 'react';
import {
    Clock, CheckCircle2, XCircle, QrCode, ShieldCheck, PackageCheck,
    ExternalLink, AlertCircle, ShoppingBag, Ban
} from 'lucide-react';
import API_BASE_URL from '../config';
import { getAuthHeaders } from '../utils/authToken';
import './StoreShared.css';

const resolveMediaUrl = (url) => {
    if (!url) return '';
    if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) return url;
    return `${API_BASE_URL}${url.startsWith('/') ? '' : '/'}${url}`;
};

const isSafeHttpUrl = (url) => {
    const val = String(url || '').trim();
    return /^https?:\/\//i.test(val);
};

const STATUS_META = {
    requested: { label: 'Order Requested', icon: Clock },
    accepted: { label: 'Accepted • Pay via UPI QR', icon: QrCode },
    payment_submitted: { label: 'Payment Verifying', icon: ShieldCheck },
    paid: { label: 'Payment Success', icon: CheckCircle2 },
    fulfilled: { label: 'Order Fulfilled', icon: PackageCheck },
    rejected: { label: 'Rejected', icon: XCircle },
    cancelled: { label: 'Cancelled', icon: Ban }
};

const StoreOrderCard = ({ order, onPayClick, onCancelClick, cancellingId }) => {
    const [imgFailed, setImgFailed] = useState(false);
    const [openingProof, setOpeningProof] = useState(false);
    const status = order.status || 'requested';

    const handleOpenPaymentProof = async () => {
        const orderId = order.id || order._id;
        if (!orderId || openingProof) return;
        setOpeningProof(true);
        try {
            const res = await fetch(`${API_BASE_URL}/api/store/orders/${orderId}/proof-token`, {
                method: 'POST',
                headers: getAuthHeaders()
            });
            const data = await res.json();
            if (res.ok && data.success && data.url) {
                window.open(resolveMediaUrl(data.url), '_blank', 'noopener,noreferrer');
            } else {
                alert(data.message || 'Unable to open payment screenshot.');
            }
        } catch {
            alert('Network error while opening payment screenshot.');
        } finally {
            setOpeningProof(false);
        }
    };
    const meta = STATUS_META[status] || STATUS_META.requested;
    const StatusIcon = meta.icon;

    const isTerminalNegative = status === 'rejected' || status === 'cancelled';

    const stepState = (stepIndex) => {
        if (isTerminalNegative) return stepIndex === 0 ? 'done' : '';
        if (status === 'requested') return stepIndex === 0 ? 'active' : '';
        if (status === 'accepted') return stepIndex === 0 ? 'done' : stepIndex === 1 ? 'active' : '';
        if (status === 'payment_submitted') return stepIndex <= 1 ? 'done' : stepIndex === 2 ? 'verifying' : '';
        if (status === 'paid') return stepIndex <= 2 ? 'done' : stepIndex === 3 ? 'active' : '';
        if (status === 'fulfilled') return 'done';
        return '';
    };

    const steps = [
        { label: 'Requested', fullLabel: 'Order Requested' },
        { label: 'Accepted', fullLabel: 'Admin Accepted' },
        { label: status === 'payment_submitted' ? 'Verifying' : 'Paid', fullLabel: status === 'payment_submitted' ? 'Verifying UPI' : 'Payment Success' },
        { label: 'Fulfilled', fullLabel: 'Order Fulfilled' }
    ];

    const createdLabel = order.createdAt
        ? new Date(order.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
        : 'Recent';

    return (
        <div className={`store-order-card ${status === 'accepted' ? 'needs-payment' : ''}`}>
            {/* Row 1: Order ID + Date on left, Status Pill on right (cleanly stacks on tiny screens, never overlaps) */}
            <div className="store-order-header-bar">
                <div className="store-order-meta-top">
                    <span className="store-order-number">{order.orderNumber}</span>
                    <span className="store-order-date">{createdLabel}</span>
                </div>
                <span className={`store-status-pill ${status}`}>
                    <StatusIcon size={13} />
                    <span>{meta.label}</span>
                </span>
            </div>

            {/* Row 2: Product Thumbnail + Full-Width Title & Price */}
            <div className="store-order-product-info">
                <div className="store-order-thumb">
                    {order.productImage && !imgFailed ? (
                        <img
                            src={resolveMediaUrl(order.productImage)}
                            alt={order.productTitle}
                            onError={() => setImgFailed(true)}
                        />
                    ) : (
                        <ShoppingBag size={24} />
                    )}
                </div>
                <div className="store-order-meta">
                    <h3 className="store-order-title">{order.productTitle}</h3>
                    <div className="store-order-price-row">
                        <span className="store-order-total">₹{Number(order.totalAmount || 0).toLocaleString('en-IN')}</span>
                        <span className="store-order-qty-chip">
                            {order.productType === 'subscription' && order.billingCycle
                                ? `${order.quantity || 1} × ₹${Number(order.unitPrice || 0).toLocaleString('en-IN')}/${order.billingCycle}`
                                : `Qty: ${order.quantity || 1} × ₹${Number(order.unitPrice || 0).toLocaleString('en-IN')}`}
                        </span>
                    </div>
                </div>
            </div>

            {/* Row 3: 4-Step Progress Stepper */}
            {!isTerminalNegative && (
                <div className="store-stepper">
                    {steps.map((s, idx) => {
                        const state = stepState(idx);
                        return (
                            <div key={s.fullLabel} className={`store-step ${state}`}>
                                <div className="store-step-dot">
                                    {state === 'done' ? '✓' : idx + 1}
                                </div>
                                <span className="store-step-label step-label-desktop">{s.fullLabel}</span>
                                <span className="store-step-label step-label-mobile">{s.label}</span>
                            </div>
                        );
                    })}
                </div>
            )}

            {order.customerNote && (
                <div className="store-order-note-box neutral">
                    <strong>Your Requirements / Note:</strong>
                    <span>{order.customerNote}</span>
                </div>
            )}

            {order.adminNote && status === 'rejected' && (
                <div className="store-order-note-box danger">
                    <strong><AlertCircle size={14} style={{ display: 'inline', marginRight: 5 }} />Rejection Reason:</strong>
                    <span>{order.adminNote}</span>
                </div>
            )}

            {order.adminNote && status === 'accepted' && (
                <div className="store-order-note-box warning">
                    <strong>Admin Note:</strong>
                    <span>{order.adminNote}</span>
                </div>
            )}

            {order.paymentUtr && ['payment_submitted', 'paid', 'fulfilled'].includes(status) && (
                <div className={`store-order-note-box ${status === 'payment_submitted' ? 'info' : 'success'}`}>
                    <strong>
                        {status === 'payment_submitted' ? 'Submitted UPI Payment Details:' : 'Verified UPI Payment Receipt:'}
                    </strong>
                    <span>
                        UTR / Ref ID: <code>{order.paymentUtr}</code>
                        {order.paymentProofUrl && (
                            <>
                                {' • '}
                                <button
                                    type="button"
                                    onClick={handleOpenPaymentProof}
                                    disabled={openingProof}
                                    style={{
                                        background: 'none',
                                        border: 'none',
                                        padding: 0,
                                        color: 'inherit',
                                        fontWeight: 700,
                                        textDecoration: 'underline',
                                        cursor: 'pointer',
                                        fontSize: 'inherit'
                                    }}
                                >
                                    {openingProof ? 'Opening...' : 'View Screenshot'}
                                </button>
                            </>
                        )}
                    </span>
                </div>
            )}

            {status === 'fulfilled' && (order.fulfillmentNote || order.fulfillmentLink) && (
                <div className="store-order-note-box success">
                    <strong><PackageCheck size={15} style={{ display: 'inline', marginRight: 5 }} />Fulfillment &amp; Delivery Details:</strong>
                    {order.fulfillmentNote && <span style={{ whiteSpace: 'pre-wrap' }}>{order.fulfillmentNote}</span>}
                    {order.fulfillmentLink && isSafeHttpUrl(order.fulfillmentLink) && (
                        <a
                            href={order.fulfillmentLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="store-fulfillment-link"
                        >
                            <span>Open Delivery / Access Link</span>
                            <ExternalLink size={14} />
                        </a>
                    )}
                </div>
            )}

            <div className="store-order-footer">
                {status === 'requested' && (
                    <>
                        <span className="store-order-footer-hint">
                            <Clock size={14} /> Waiting for Admin to review &amp; accept your order request.
                        </span>
                        {onCancelClick && (
                            <button
                                type="button"
                                className="store-cancel-btn"
                                disabled={cancellingId === (order.id || order._id)}
                                onClick={() => onCancelClick(order.id || order._id)}
                            >
                                <Ban size={13} />
                                <span>{cancellingId === (order.id || order._id) ? 'Cancelling...' : 'Cancel Request'}</span>
                            </button>
                        )}
                    </>
                )}

                {status === 'accepted' && (
                    <>
                        <span className="store-order-footer-hint" style={{ color: '#c2410c', fontWeight: 600 }}>
                            <QrCode size={15} /> Order accepted! Scan UPI QR &amp; submit UTR to proceed.
                        </span>
                        <button
                            type="button"
                            className="store-pay-now-btn"
                            onClick={() => onPayClick && onPayClick(order)}
                        >
                            <QrCode size={16} />
                            <span>Pay ₹{Number(order.totalAmount || 0).toLocaleString('en-IN')} via UPI QR</span>
                        </button>
                    </>
                )}

                {status === 'payment_submitted' && (
                    <span className="store-order-footer-hint" style={{ color: '#0369a1', fontWeight: 600 }}>
                        <ShieldCheck size={15} /> Payment submitted — Admin is verifying your UTR.
                    </span>
                )}

                {status === 'paid' && (
                    <span className="store-order-footer-hint" style={{ color: '#047857', fontWeight: 600 }}>
                        <CheckCircle2 size={15} /> Payment verified! Admin will fulfill your service shortly.
                    </span>
                )}

                {status === 'fulfilled' && (
                    <span className="store-order-footer-hint" style={{ color: '#047857', fontWeight: 700 }}>
                        <PackageCheck size={15} /> Completed{order.fulfilledAt ? ` on ${new Date(order.fulfilledAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}` : ''}.
                    </span>
                )}

                {isTerminalNegative && (
                    <span className="store-order-footer-hint" style={{ color: '#b91c1c' }}>
                        <XCircle size={14} /> This order is closed ({status}).
                    </span>
                )}
            </div>
        </div>
    );
};

export default StoreOrderCard;
