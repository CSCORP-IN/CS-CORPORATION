import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import QRCode from 'qrcode';
import {
    X, Copy, Check, QrCode, Smartphone, Upload, ShieldCheck, AlertCircle, Sparkles
} from 'lucide-react';
import API_BASE_URL from '../config';
import { getAuthHeaders } from '../utils/authToken';
import './StoreShared.css';

const resolveMediaUrl = (url) => {
    if (!url) return '';
    if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) return url;
    return `${API_BASE_URL}${url.startsWith('/') ? '' : '/'}${url}`;
};

const UpiPaymentModal = ({ order, isOpen, onClose, onPaymentSubmitted }) => {
    const [loading, setLoading] = useState(true);
    const [paymentInfo, setPaymentInfo] = useState(null);
    const [dynamicQrDataUrl, setDynamicQrDataUrl] = useState('');
    const [qrViewMode, setQrViewMode] = useState('dynamic'); // 'dynamic' | 'custom'
    const [copied, setCopied] = useState(false);

    const [utr, setUtr] = useState('');
    const [proofFile, setProofFile] = useState(null);
    const [proofPreview, setProofPreview] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        if (!isOpen || !order) return;

        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';

        setLoading(true);
        setError('');
        setUtr('');
        setProofFile(null);
        setProofPreview('');
        setDynamicQrDataUrl('');

        const loadQr = async () => {
            try {
                const res = await fetch(`${API_BASE_URL}/api/store/orders/${order.id || order._id}/payment-qr`, {
                    headers: getAuthHeaders()
                });
                const data = await res.json();
                if (!res.ok || !data.success) {
                    setError(data.message || 'Unable to load UPI QR details.');
                    return;
                }
                setPaymentInfo(data.payment);

                if (data.payment.upiUri) {
                    const dataUrl = await QRCode.toDataURL(data.payment.upiUri, {
                        width: 260,
                        margin: 2,
                        color: { dark: '#09090b', light: '#ffffff' }
                    });
                    setDynamicQrDataUrl(dataUrl);
                    setQrViewMode('dynamic');
                } else if (data.payment.customQrUrl) {
                    setQrViewMode('custom');
                }
            } catch (err) {
                setError('Network error while loading UPI QR details.');
            } finally {
                setLoading(false);
            }
        };

        loadQr();

        return () => {
            document.body.style.overflow = prevOverflow;
        };
    }, [isOpen, order?.id, order?._id]);

    if (!isOpen || !order) return null;

    const handleCopyUpi = async () => {
        if (!paymentInfo?.upiId) return;
        try {
            await navigator.clipboard.writeText(paymentInfo.upiId);
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
        } catch {
            // Ignore clipboard errors in unsupported contexts
        }
    };

    const handleFileChange = (e) => {
        const file = e.target.files?.[0];
        if (!file) {
            setProofFile(null);
            setProofPreview('');
            return;
        }
        if (file.size > 5 * 1024 * 1024) {
            setError('Payment screenshot must be under 5 MB.');
            return;
        }
        setError('');
        setProofFile(file);
        const reader = new FileReader();
        reader.onload = () => setProofPreview(String(reader.result || ''));
        reader.readAsDataURL(file);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        const cleanUtr = utr.trim();
        if (cleanUtr.length < 6) {
            setError('Please enter a valid 12-digit UPI UTR / Transaction Reference Number.');
            return;
        }

        setSubmitting(true);
        setError('');
        try {
            const formData = new FormData();
            formData.append('utr', cleanUtr);
            if (proofFile) {
                formData.append('proof', proofFile);
            }

            const res = await fetch(`${API_BASE_URL}/api/store/orders/${order.id || order._id}/payment/submit`, {
                method: 'POST',
                headers: getAuthHeaders(),
                body: formData
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
                setError(data.message || 'Could not submit payment details.');
                return;
            }
            if (onPaymentSubmitted) onPaymentSubmitted(data.order);
            onClose();
        } catch {
            setError('Server connection error while submitting payment.');
        } finally {
            setSubmitting(false);
        }
    };

    const hasBothQrs = Boolean(dynamicQrDataUrl && paymentInfo?.customQrUrl);
    const activeQrSrc = qrViewMode === 'custom' && paymentInfo?.customQrUrl
        ? resolveMediaUrl(paymentInfo.customQrUrl)
        : (dynamicQrDataUrl || resolveMediaUrl(paymentInfo?.customQrUrl));

    return createPortal(
        <div className="upi-modal-backdrop animate-fade-in" onClick={onClose}>
            <div className="upi-modal-card" onClick={(e) => e.stopPropagation()}>
                <div className="upi-modal-header">
                    <div className="upi-modal-title-group">
                        <h2>Pay via UPI QR</h2>
                        <p>{order.orderNumber} • {order.productTitle}</p>
                    </div>
                    <button type="button" className="upi-modal-close" onClick={onClose} aria-label="Close">
                        <X size={18} />
                    </button>
                </div>

                <div className="upi-amount-banner">
                    <div>
                        <div className="upi-amount-label">Exact Payable Amount</div>
                        <div style={{ fontSize: '0.82rem', color: '#7c2d12' }}>
                            Payee: <strong>{paymentInfo?.payeeName || 'Chaudhary & Sons'}</strong>
                        </div>
                    </div>
                    <div className="upi-amount-value">
                        ₹{Number(order.totalAmount || 0).toLocaleString('en-IN')}
                    </div>
                </div>

                {error && (
                    <div className="upi-error-alert">
                        <AlertCircle size={15} style={{ display: 'inline', marginRight: 6, verticalAlign: 'text-bottom' }} />
                        {error}
                    </div>
                )}

                {loading ? (
                    <div style={{ padding: '32px 0', textAlign: 'center', color: '#71717a' }}>
                        <Sparkles size={26} className="animate-spin" style={{ margin: '0 auto 10px', color: '#f97316' }} />
                        <p style={{ margin: 0, fontSize: '0.88rem' }}>Generating UPI QR code...</p>
                    </div>
                ) : paymentInfo ? (
                    <>
                        {hasBothQrs && (
                            <div className="upi-qr-mode-toggle">
                                <button
                                    type="button"
                                    className={`upi-qr-mode-btn ${qrViewMode === 'dynamic' ? 'active' : ''}`}
                                    onClick={() => setQrViewMode('dynamic')}
                                >
                                    <QrCode size={14} style={{ display: 'inline', marginRight: 5 }} />
                                    Auto Exact-Amount QR
                                </button>
                                <button
                                    type="button"
                                    className={`upi-qr-mode-btn ${qrViewMode === 'custom' ? 'active' : ''}`}
                                    onClick={() => setQrViewMode('custom')}
                                >
                                    Merchant Static QR
                                </button>
                            </div>
                        )}

                        <div className="upi-qr-stage">
                            {activeQrSrc && (
                                <div className="upi-qr-image-box">
                                    <img src={activeQrSrc} alt="UPI Payment QR Code" />
                                </div>
                            )}

                            <div className="upi-id-row">
                                {paymentInfo.upiId && (
                                    <>
                                        <span className="upi-id-chip">{paymentInfo.upiId}</span>
                                        <button type="button" className="upi-copy-btn" onClick={handleCopyUpi}>
                                            {copied ? <><Check size={14} /> Copied</> : <><Copy size={14} /> Copy UPI</>}
                                        </button>
                                    </>
                                )}
                                {paymentInfo.upiUri && (
                                    <a href={paymentInfo.upiUri} className="upi-app-link-btn">
                                        <Smartphone size={14} /> Open UPI App
                                    </a>
                                )}
                            </div>

                            {paymentInfo.paymentInstructions && (
                                <p className="upi-instructions">{paymentInfo.paymentInstructions}</p>
                            )}
                        </div>

                        <form onSubmit={handleSubmit} className="upi-submit-form">
                            <div className="upi-field">
                                <label htmlFor="upi-utr-input">UPI UTR / Transaction Reference ID *</label>
                                <input
                                    id="upi-utr-input"
                                    type="text"
                                    required
                                    value={utr}
                                    onChange={(e) => setUtr(e.target.value)}
                                    placeholder="e.g., 435612890123 (12-digit UTR from GPay/PhonePe/Paytm)"
                                    maxLength={60}
                                />
                            </div>

                            <div className="upi-field">
                                <label htmlFor="upi-proof-input">
                                    <Upload size={13} style={{ display: 'inline', marginRight: 5 }} />
                                    Payment Screenshot (Optional, recommended for faster verification)
                                </label>
                                <input
                                    id="upi-proof-input"
                                    type="file"
                                    accept="image/png,image/jpeg,image/webp,image/gif"
                                    onChange={handleFileChange}
                                />
                                {proofPreview && (
                                    <img src={proofPreview} alt="Payment proof preview" className="upi-proof-preview" />
                                )}
                            </div>

                            <div className="upi-submit-actions">
                                <button type="button" className="btn-secondary" onClick={onClose} disabled={submitting}>
                                    Cancel
                                </button>
                                <button type="submit" className="store-pay-now-btn" disabled={submitting}>
                                    <ShieldCheck size={16} />
                                    <span>{submitting ? 'Submitting...' : 'I Have Paid — Submit UTR'}</span>
                                </button>
                            </div>
                        </form>
                    </>
                ) : null}
            </div>
        </div>,
        document.body
    );
};

export default UpiPaymentModal;
