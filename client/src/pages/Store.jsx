import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
    ShoppingBag, Search, Clock, Sparkles, CheckCircle2, AlertCircle,
    ArrowRight, Shield, RefreshCw, Package, X, Layers, LogIn, Eye
} from 'lucide-react';
import API_BASE_URL from '../config';
import { useAuth } from '../context/AuthContext';
import { getAuthHeaders } from '../utils/authToken';
import StoreOrderCard from '../components/StoreOrderCard';
import UpiPaymentModal from '../components/UpiPaymentModal';
import './Store.css';

const resolveMediaUrl = (url) => {
    if (!url) return '';
    if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) return url;
    return `${API_BASE_URL}${url.startsWith('/') ? '' : '/'}${url}`;
};

const formatBillingSuffix = (item) => {
    if (item?.productType !== 'subscription' || !item?.billingCycle) return '';
    return `/${item.billingCycle}`;
};

const getQuantityLabel = (item) => {
    if (item?.productType !== 'subscription') return 'Quantity / Units';
    if (item.billingCycle === 'hour') return 'Hours';
    if (item.billingCycle === 'year') return 'Years';
    return 'Months';
};

const Store = () => {
    const { isAuthenticated, user } = useAuth();
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();

    const initialTab = searchParams.get('tab') === 'orders' ? 'orders' : 'browse';
    const [activeTab, setActiveTab] = useState(initialTab);

    const [products, setProducts] = useState([]);
    const [loadingProducts, setLoadingProducts] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedCategory, setSelectedCategory] = useState('All');

    const [orders, setOrders] = useState([]);
    const [loadingOrders, setLoadingOrders] = useState(false);

    // Service Detail Modal State
    const [detailProduct, setDetailProduct] = useState(null);

    // Purchase Request Modal State
    const [requestingProduct, setRequestingProduct] = useState(null);
    const [reqQuantity, setReqQuantity] = useState(1);
    const [reqPhone, setReqPhone] = useState('');
    const [reqNote, setReqNote] = useState('');
    const [submittingReq, setSubmittingReq] = useState(false);

    // UPI QR Payment Modal State
    const [payingOrder, setPayingOrder] = useState(null);
    const [cancellingId, setCancellingId] = useState(null);
    const [brokenImgs, setBrokenImgs] = useState({});

    const [feedback, setFeedback] = useState({ type: '', message: '' });

    useEffect(() => {
        fetchProducts();
    }, []);

    useEffect(() => {
        if (isAuthenticated) {
            fetchMyOrders();
        } else {
            setOrders([]);
        }
    }, [isAuthenticated]);

    useEffect(() => {
        const tabParam = searchParams.get('tab');
        if (tabParam === 'orders') setActiveTab('orders');
        else if (tabParam === 'browse') setActiveTab('browse');
    }, [searchParams]);

    const switchTab = (tab) => {
        setActiveTab(tab);
        setSearchParams(tab === 'orders' ? { tab: 'orders' } : {});
    };

    const fetchProducts = async () => {
        setLoadingProducts(true);
        try {
            const res = await fetch(`${API_BASE_URL}/api/store/products`);
            const data = await res.json();
            if (data.success && Array.isArray(data.products)) {
                setProducts(data.products);
            }
        } catch (err) {
            console.error('Failed to load store products:', err);
        } finally {
            setLoadingProducts(false);
        }
    };

    const fetchMyOrders = async () => {
        if (!isAuthenticated) return;
        setLoadingOrders(true);
        try {
            const res = await fetch(`${API_BASE_URL}/api/store/orders/my`, {
                headers: getAuthHeaders()
            });
            const data = await res.json();
            if (data.success && Array.isArray(data.orders)) {
                setOrders(data.orders);
            }
        } catch (err) {
            console.error('Failed to load user orders:', err);
        } finally {
            setLoadingOrders(false);
        }
    };

    const categories = useMemo(() => {
        const set = new Set(['All']);
        products.forEach((p) => {
            if (p.category) set.add(p.category);
        });
        return Array.from(set);
    }, [products]);

    const filteredProducts = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return products.filter((p) => {
            const matchesCat = selectedCategory === 'All' || p.category === selectedCategory;
            const matchesSearch = !q ||
                p.title?.toLowerCase().includes(q) ||
                p.description?.toLowerCase().includes(q) ||
                p.category?.toLowerCase().includes(q);
            return matchesCat && matchesSearch;
        });
    }, [products, selectedCategory, searchQuery]);

    const awaitingPaymentCount = useMemo(
        () => orders.filter((o) => o.status === 'accepted').length,
        [orders]
    );

    const handleOpenRequestModal = (product) => {
        if (!isAuthenticated) {
            navigate('/login');
            return;
        }
        setFeedback({ type: '', message: '' });
        setRequestingProduct(product);
        setReqQuantity(1);
        setReqPhone(user?.phone || '');
        setReqNote('');
    };

    const handleSubmitOrderRequest = async (e) => {
        e.preventDefault();
        if (!requestingProduct) return;

        setSubmittingReq(true);
        setFeedback({ type: '', message: '' });
        try {
            const res = await fetch(`${API_BASE_URL}/api/store/orders`, {
                method: 'POST',
                headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
                body: JSON.stringify({
                    productId: requestingProduct.id || requestingProduct._id,
                    quantity: reqQuantity,
                    phone: reqPhone,
                    customerNote: reqNote
                })
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
                setFeedback({ type: 'error', message: data.message || 'Could not submit order request.' });
                return;
            }

            setOrders((prev) => [data.order, ...prev]);
            setRequestingProduct(null);
            switchTab('orders');
            setFeedback({
                type: 'success',
                message: `Order ${data.order.orderNumber} submitted! Status: Order Requested. Once Admin accepts, you will see the UPI QR Pay Now option here.`
            });
        } catch {
            setFeedback({ type: 'error', message: 'Network error while submitting order request.' });
        } finally {
            setSubmittingReq(false);
        }
    };

    const handleCancelOrder = async (orderId) => {
        if (!window.confirm('Are you sure you want to cancel this order request?')) return;
        setCancellingId(orderId);
        try {
            const res = await fetch(`${API_BASE_URL}/api/store/orders/${orderId}/cancel`, {
                method: 'POST',
                headers: getAuthHeaders()
            });
            const data = await res.json();
            if (res.ok && data.success) {
                setOrders((prev) => prev.map((o) => ((o.id || o._id) === orderId ? data.order : o)));
                setFeedback({ type: 'success', message: 'Order request cancelled.' });
            } else {
                setFeedback({ type: 'error', message: data.message || 'Could not cancel order.' });
            }
        } catch {
            setFeedback({ type: 'error', message: 'Network error while cancelling order.' });
        } finally {
            setCancellingId(null);
        }
    };

    const handlePaymentSubmitted = (updatedOrder) => {
        setOrders((prev) => prev.map((o) => ((o.id || o._id) === (updatedOrder.id || updatedOrder._id) ? updatedOrder : o)));
        setFeedback({
            type: 'success',
            message: `UPI UTR submitted for ${updatedOrder.orderNumber}! Admin will verify your payment shortly.`
        });
    };

    return (
        <div className="store-page-wrap animate-fade-in">
            <div className="store-ambient-mesh">
                <div className="store-orb store-orb-orange"></div>
                <div className="store-orb store-orb-emerald"></div>
            </div>

            <div className="store-container">
                {/* Hero Header */}
                <header className="store-hero">
                    <div className="store-hero-top">
                        <div>
                            <div className="store-pill-badge">
                                <ShoppingBag size={13} />
                                <span>CHAUDHARY &amp; SONS • DIGITAL SERVICES</span>
                            </div>
                            <h1 className="store-hero-title">
                                Chaudhary<span>Store</span>
                            </h1>
                            <p className="store-hero-sub">
                                Browse curated digital services, automation packages, and advisory deliverables. Submit a purchase request, pay via UPI QR once approved, and track fulfillment in real time.
                            </p>
                        </div>

                        {user?.role === 'admin' && (
                            <Link to="/admin?tab=store_orders" className="store-admin-shortcut">
                                <Shield size={15} />
                                <span>Manage Store &amp; Orders</span>
                            </Link>
                        )}
                    </div>

                    <div className="store-flow-strip">
                        <div className="store-flow-chip">
                            <span className="store-flow-num">1</span>
                            <span>Request Order</span>
                        </div>
                        <div className="store-flow-chip">
                            <span className="store-flow-num">2</span>
                            <span>Admin Approves</span>
                        </div>
                        <div className="store-flow-chip">
                            <span className="store-flow-num">3</span>
                            <span>Pay via UPI QR</span>
                        </div>
                        <div className="store-flow-chip">
                            <span className="store-flow-num">4</span>
                            <span>Order Fulfilled</span>
                        </div>
                    </div>
                </header>

                {/* Tabs + Refresh Row */}
                <div className="store-tabs-row">
                    <div className="store-segmented-tabs">
                        <button
                            type="button"
                            className={`store-tab-btn ${activeTab === 'browse' ? 'active' : ''}`}
                            onClick={() => switchTab('browse')}
                        >
                            <Layers size={16} />
                            <span>Browse Services</span>
                            <span className="store-tab-badge">{products.length}</span>
                        </button>
                        <button
                            type="button"
                            className={`store-tab-btn ${activeTab === 'orders' ? 'active' : ''}`}
                            onClick={() => switchTab('orders')}
                        >
                            <Package size={16} />
                            <span>My Orders</span>
                            {isAuthenticated && <span className="store-tab-badge">{orders.length}</span>}
                            {awaitingPaymentCount > 0 && <span className="store-action-dot" title="Orders ready for payment"></span>}
                        </button>
                    </div>

                    {activeTab === 'orders' && isAuthenticated && (
                        <button
                            type="button"
                            className="btn-secondary"
                            onClick={fetchMyOrders}
                            disabled={loadingOrders}
                            style={{ padding: '9px 14px', fontSize: '0.84rem' }}
                        >
                            <RefreshCw size={14} className={loadingOrders ? 'animate-spin' : ''} />
                            <span>Refresh Orders</span>
                        </button>
                    )}
                </div>

                {/* Feedback Alert */}
                {feedback.message && (
                    <div className={`store-feedback-banner ${feedback.type} animate-fade-in`}>
                        {feedback.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
                        <span>{feedback.message}</span>
                    </div>
                )}

                {/* TAB 1: BROWSE SERVICES */}
                {activeTab === 'browse' && (
                    <>
                        <div className="store-filter-bar">
                            <div className="store-search-box">
                                <Search size={16} />
                                <input
                                    type="text"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    placeholder="Search digital services, packages..."
                                />
                            </div>
                            <div className="store-category-pills">
                                {categories.map((cat) => (
                                    <button
                                        key={cat}
                                        type="button"
                                        className={`store-cat-pill ${selectedCategory === cat ? 'active' : ''}`}
                                        onClick={() => setSelectedCategory(cat)}
                                    >
                                        {cat}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {loadingProducts ? (
                            <div className="store-empty-box">
                                <Sparkles size={32} className="animate-spin" color="#f97316" />
                                <p>Loading ChaudharyStore services...</p>
                            </div>
                        ) : filteredProducts.length === 0 ? (
                            <div className="store-empty-box">
                                <ShoppingBag size={42} color="#f97316" />
                                <h3>No digital services available yet</h3>
                                <p>
                                    {products.length === 0
                                        ? 'New digital services will appear here as soon as they are published in ChaudharyStore.'
                                        : 'Try clearing your search or selecting another category.'}
                                </p>
                                {user?.role === 'admin' && products.length === 0 && (
                                    <Link to="/admin?tab=store_products" className="btn-primary" style={{ marginTop: 8 }}>
                                        <span>+ Add First Service in Admin</span>
                                        <ArrowRight size={15} />
                                    </Link>
                                )}
                            </div>
                        ) : (
                            <div className="store-products-grid">
                                {filteredProducts.map((product) => {
                                    const isComingSoon = product.visibility === 'coming_soon';
                                    const outOfStock = product.stockQty === 0;
                                    const isDisabled = isComingSoon || outOfStock;
                                    const hasDiscount = product.originalPrice && product.originalPrice > product.price;
                                    const discountPct = hasDiscount
                                        ? Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100)
                                        : 0;

                                    return (
                                        <article key={product.id || product._id} className={`store-product-card ${isComingSoon ? 'is-coming-soon' : ''}`}>
                                            <div
                                                className="store-product-media store-clickable"
                                                onClick={() => setDetailProduct(product)}
                                                role="button"
                                                tabIndex={0}
                                                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setDetailProduct(product); }}
                                            >
                                                {product.imageUrl && !brokenImgs[product.id || product._id] ? (
                                                    <img
                                                        src={resolveMediaUrl(product.imageUrl)}
                                                        alt={product.title}
                                                        onError={() => setBrokenImgs((prev) => ({ ...prev, [product.id || product._id]: true }))}
                                                    />
                                                ) : (
                                                    <div className="store-product-placeholder">
                                                        <ShoppingBag size={38} />
                                                        <span style={{ fontSize: '0.78rem', fontWeight: 700 }}>CS Digital Service</span>
                                                    </div>
                                                )}
                                                <div className="store-product-badges">
                                                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                                                        <span className="store-cat-badge">{product.category || 'Digital Service'}</span>
                                                        {product.productType === 'subscription' && (
                                                            <span className="store-sub-badge">Subscription</span>
                                                        )}
                                                        {isComingSoon && (
                                                            <span className="store-coming-soon-badge">Coming Soon</span>
                                                        )}
                                                    </div>
                                                    {!isComingSoon && discountPct > 0 && (
                                                        <span className="store-discount-badge">{discountPct}% OFF</span>
                                                    )}
                                                </div>
                                            </div>

                                            <div className="store-product-body">
                                                <div className="store-product-timeline">
                                                    <Clock size={13} />
                                                    <span>{isComingSoon ? 'Launching Soon' : (product.deliveryTimeline || '24-48 Hours')}</span>
                                                    {!isComingSoon && product.stockQty > 0 && (
                                                        <span style={{ color: '#ea580c', marginLeft: 'auto' }}>
                                                            • {product.stockQty} slot{product.stockQty > 1 ? 's' : ''} left
                                                        </span>
                                                    )}
                                                </div>
                                                <h3
                                                    className="store-product-title store-clickable"
                                                    onClick={() => setDetailProduct(product)}
                                                >
                                                    {product.title}
                                                </h3>
                                                <p className="store-product-desc">{product.description}</p>
                                                <button
                                                    type="button"
                                                    className="store-view-details-link"
                                                    onClick={() => setDetailProduct(product)}
                                                >
                                                    <Eye size={14} />
                                                    <span>View Full Details</span>
                                                </button>

                                                <div className="store-product-footer">
                                                    <div className="store-price-block">
                                                        <span className="store-price-current">
                                                            ₹{Number(product.price || 0).toLocaleString('en-IN')}
                                                            {formatBillingSuffix(product) && (
                                                                <span className="store-price-cycle">{formatBillingSuffix(product)}</span>
                                                            )}
                                                        </span>
                                                        {hasDiscount && (
                                                            <span className="store-price-mrp">
                                                                ₹{Number(product.originalPrice).toLocaleString('en-IN')}{formatBillingSuffix(product)}
                                                            </span>
                                                        )}
                                                    </div>

                                                    <button
                                                        type="button"
                                                        className={`store-request-btn ${isComingSoon ? 'coming-soon-btn' : ''}`}
                                                        disabled={isDisabled}
                                                        onClick={() => !isDisabled && handleOpenRequestModal(product)}
                                                    >
                                                        <span>
                                                            {isComingSoon
                                                                ? 'Coming Soon'
                                                                : outOfStock
                                                                    ? 'Slots Full'
                                                                    : (isAuthenticated ? 'Request Order' : 'Sign In to Order')}
                                                        </span>
                                                        {!isDisabled && <ArrowRight size={15} />}
                                                    </button>
                                                </div>
                                            </div>
                                        </article>
                                    );
                                })}
                            </div>
                        )}
                    </>
                )}

                {/* TAB 2: MY ORDERS */}
                {activeTab === 'orders' && (
                    <>
                        {!isAuthenticated ? (
                            <div className="store-empty-box">
                                <LogIn size={40} color="#f97316" />
                                <h3>Sign in to view your orders</h3>
                                <p>Log in to track your Order Requests, pay via UPI QR when accepted, and access fulfilled digital deliveries.</p>
                                <Link to="/login" className="btn-primary" style={{ marginTop: 8 }}>
                                    <span>Sign In / Register</span>
                                    <ArrowRight size={15} />
                                </Link>
                            </div>
                        ) : loadingOrders ? (
                            <div className="store-empty-box">
                                <Sparkles size={32} className="animate-spin" color="#f97316" />
                                <p>Loading your ChaudharyStore orders...</p>
                            </div>
                        ) : orders.length === 0 ? (
                            <div className="store-empty-box">
                                <Package size={42} color="#0284c7" />
                                <h3>No orders placed yet</h3>
                                <p>Request your first digital service from ChaudharyStore and track every step right here.</p>
                                <button
                                    type="button"
                                    className="btn-primary"
                                    style={{ marginTop: 8 }}
                                    onClick={() => switchTab('browse')}
                                >
                                    <span>Browse Digital Services</span>
                                    <ArrowRight size={15} />
                                </button>
                            </div>
                        ) : (
                            <div className="store-orders-stack">
                                {orders.map((order) => (
                                    <StoreOrderCard
                                        key={order.id || order._id}
                                        order={order}
                                        onPayClick={(ord) => setPayingOrder(ord)}
                                        onCancelClick={handleCancelOrder}
                                        cancellingId={cancellingId}
                                    />
                                ))}
                            </div>
                        )}
                    </>
                )}
            </div>

            {/* Full Service Details Modal */}
            {detailProduct && createPortal(
                <div className="upi-modal-backdrop animate-fade-in" onClick={() => setDetailProduct(null)}>
                    <div className="detail-modal-card" onClick={(e) => e.stopPropagation()}>
                        <div className="detail-modal-media">
                            {detailProduct.imageUrl && !brokenImgs[detailProduct.id || detailProduct._id] ? (
                                <img
                                    src={resolveMediaUrl(detailProduct.imageUrl)}
                                    alt={detailProduct.title}
                                    onError={() => setBrokenImgs((prev) => ({ ...prev, [detailProduct.id || detailProduct._id]: true }))}
                                />
                            ) : (
                                <div className="store-product-placeholder">
                                    <ShoppingBag size={46} />
                                    <span style={{ fontSize: '0.84rem', fontWeight: 700 }}>CS Digital Service</span>
                                </div>
                            )}
                            <button
                                type="button"
                                className="detail-modal-close-btn"
                                onClick={() => setDetailProduct(null)}
                                aria-label="Close"
                            >
                                <X size={18} />
                            </button>
                            <div className="store-product-badges" style={{ right: 56 }}>
                                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                                    <span className="store-cat-badge">{detailProduct.category || 'Digital Service'}</span>
                                    {detailProduct.productType === 'subscription' && (
                                        <span className="store-sub-badge">Subscription</span>
                                    )}
                                    {detailProduct.visibility === 'coming_soon' && (
                                        <span className="store-coming-soon-badge">Coming Soon</span>
                                    )}
                                </div>
                                {detailProduct.visibility !== 'coming_soon' && detailProduct.originalPrice > detailProduct.price && (
                                    <span className="store-discount-badge">
                                        {Math.round(((detailProduct.originalPrice - detailProduct.price) / detailProduct.originalPrice) * 100)}% OFF
                                    </span>
                                )}
                            </div>
                        </div>

                        <div className="detail-modal-body">
                            <div className="store-product-timeline">
                                <Clock size={14} />
                                <span>Delivery: {detailProduct.deliveryTimeline || '24-48 Hours'}</span>
                                {detailProduct.stockQty > 0 && (
                                    <span style={{ color: '#ea580c', marginLeft: 'auto' }}>
                                        • {detailProduct.stockQty} slot{detailProduct.stockQty > 1 ? 's' : ''} left
                                    </span>
                                )}
                            </div>

                            <h2 className="detail-modal-title">{detailProduct.title}</h2>

                            <div className="detail-modal-desc-box">
                                <div className="detail-modal-desc-label">Full Service Description</div>
                                <div className="detail-modal-desc-text">{detailProduct.description}</div>
                            </div>

                            <div className="detail-modal-footer">
                                <div className="store-price-block">
                                    <span className="store-price-current" style={{ fontSize: '1.5rem' }}>
                                        ₹{Number(detailProduct.price || 0).toLocaleString('en-IN')}
                                        {formatBillingSuffix(detailProduct) && (
                                            <span className="store-price-cycle" style={{ fontSize: '0.9rem' }}>
                                                {formatBillingSuffix(detailProduct)}
                                            </span>
                                        )}
                                    </span>
                                    {detailProduct.originalPrice > detailProduct.price && (
                                        <span className="store-price-mrp">
                                            MRP ₹{Number(detailProduct.originalPrice).toLocaleString('en-IN')}{formatBillingSuffix(detailProduct)}
                                        </span>
                                    )}
                                </div>

                                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                                    <button
                                        type="button"
                                        className="btn-secondary"
                                        onClick={() => setDetailProduct(null)}
                                    >
                                        Close
                                    </button>
                                    <button
                                        type="button"
                                        className={`store-request-btn ${detailProduct.visibility === 'coming_soon' ? 'coming-soon-btn' : ''}`}
                                        disabled={detailProduct.visibility === 'coming_soon' || detailProduct.stockQty === 0}
                                        onClick={() => {
                                            if (detailProduct.visibility === 'coming_soon' || detailProduct.stockQty === 0) return;
                                            const chosen = detailProduct;
                                            setDetailProduct(null);
                                            handleOpenRequestModal(chosen);
                                        }}
                                    >
                                        <span>
                                            {detailProduct.visibility === 'coming_soon'
                                                ? 'Coming Soon'
                                                : detailProduct.stockQty === 0
                                                    ? 'Slots Full'
                                                    : (isAuthenticated ? 'Request Order' : 'Sign In to Order')}
                                        </span>
                                        {detailProduct.visibility !== 'coming_soon' && detailProduct.stockQty !== 0 && <ArrowRight size={15} />}
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>,
                document.body
            )}

            {/* Purchase Request Modal */}
            {requestingProduct && createPortal(
                <div className="upi-modal-backdrop animate-fade-in" onClick={() => setRequestingProduct(null)}>
                    <div className="req-modal-card" onClick={(e) => e.stopPropagation()}>
                        <div className="upi-modal-header">
                            <div className="upi-modal-title-group">
                                <h2>Request Service Order</h2>
                                <p>No payment required now — pay via UPI QR after Admin accepts.</p>
                            </div>
                            <button
                                type="button"
                                className="upi-modal-close"
                                onClick={() => setRequestingProduct(null)}
                                aria-label="Close"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <div className="req-product-summary">
                            <div>
                                <div style={{ fontWeight: 800, fontSize: '0.98rem' }}>{requestingProduct.title}</div>
                                <div style={{ fontSize: '0.8rem', color: '#52525b' }}>
                                    ₹{Number(requestingProduct.price || 0).toLocaleString('en-IN')}{formatBillingSuffix(requestingProduct) || ' / unit'} • {requestingProduct.deliveryTimeline || '24-48 Hours'}
                                </div>
                            </div>
                            <div style={{ fontWeight: 900, fontSize: '1.2rem', color: '#ea580c' }}>
                                ₹{Number((requestingProduct.price || 0) * reqQuantity).toLocaleString('en-IN')}
                            </div>
                        </div>

                        <form onSubmit={handleSubmitOrderRequest} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                            <div className="req-qty-row">
                                <span style={{ fontWeight: 700, fontSize: '0.88rem' }}>{getQuantityLabel(requestingProduct)}</span>
                                <div className="req-qty-controls">
                                    <button
                                        type="button"
                                        onClick={() => setReqQuantity((q) => Math.max(1, q - 1))}
                                    >
                                        −
                                    </button>
                                    <span style={{ minWidth: 24, textAlign: 'center', fontWeight: 800 }}>{reqQuantity}</span>
                                    <button
                                        type="button"
                                        onClick={() => setReqQuantity((q) => {
                                            const max = requestingProduct.stockQty > 0 ? requestingProduct.stockQty : 20;
                                            return Math.min(max, q + 1);
                                        })}
                                    >
                                        +
                                    </button>
                                </div>
                            </div>

                            <div className="req-field">
                                <label htmlFor="req-phone">Phone / WhatsApp Number *</label>
                                <input
                                    id="req-phone"
                                    type="tel"
                                    required
                                    value={reqPhone}
                                    onChange={(e) => setReqPhone(e.target.value)}
                                    placeholder="+91 98765 43210"
                                />
                            </div>

                            <div className="req-field">
                                <label htmlFor="req-note">Service Requirements / Brief (Optional)</label>
                                <textarea
                                    id="req-note"
                                    rows={3}
                                    value={reqNote}
                                    onChange={(e) => setReqNote(e.target.value)}
                                    placeholder="Share any details, timeline preferences, or requirements for this service..."
                                    maxLength={1500}
                                />
                            </div>

                            <div className="upi-submit-actions">
                                <button
                                    type="button"
                                    className="btn-secondary"
                                    onClick={() => setRequestingProduct(null)}
                                    disabled={submittingReq}
                                >
                                    Cancel
                                </button>
                                <button type="submit" className="store-pay-now-btn" disabled={submittingReq}>
                                    <ShoppingBag size={16} />
                                    <span>{submittingReq ? 'Submitting...' : 'Submit Order Request'}</span>
                                </button>
                            </div>
                        </form>
                    </div>
                </div>,
                document.body
            )}

            {/* UPI QR Payment Modal */}
            <UpiPaymentModal
                order={payingOrder}
                isOpen={Boolean(payingOrder)}
                onClose={() => setPayingOrder(null)}
                onPaymentSubmitted={handlePaymentSubmitted}
            />
        </div>
    );
};

export default Store;
