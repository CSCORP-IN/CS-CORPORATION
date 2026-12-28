import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import API_BASE_URL from '../config';
import { useAuth } from '../context/AuthContext';
import { getAuthHeaders } from '../utils/authToken';
import {
    Wallet, FolderLock, FileText, BookOpen, GraduationCap,
    Layers, Plus, ArrowRight, ShieldCheck, TrendingUp, Sparkles,
    Calendar, CheckCircle2, AlertCircle, RefreshCw, Sliders, ChevronRight, ShoppingBag, FileBadge
} from 'lucide-react';
import WorkspacePreferencesModal, { AVAILABLE_MODULES } from '../components/WorkspacePreferencesModal';
import './AppDashboard.css';

const AppDashboard = () => {
    const { user } = useAuth();

    const userKey = user?.email || user?.username || 'user';
    const currentMonth = new Date().toISOString().slice(0, 7);

    // Instant local cache (Stale-While-Revalidate)
    const [khataSummary, setKhataSummary] = useState(() => {
        try {
            const raw = localStorage.getItem(`cache_dash_khata_${userKey}`);
            return raw ? JSON.parse(raw) : null;
        } catch { return null; }
    });
    const [lockerSummary, setLockerSummary] = useState(() => {
        try {
            const raw = localStorage.getItem(`cache_dash_locker_${userKey}`);
            return raw ? JSON.parse(raw) : null;
        } catch { return null; }
    });
    const [profileStats, setProfileStats] = useState(() => {
        try {
            const raw = localStorage.getItem(`cache_dash_profile_${userKey}`);
            return raw ? JSON.parse(raw) : null;
        } catch { return null; }
    });
    const [storeOrders, setStoreOrders] = useState([]);
    const [cvCount, setCvCount] = useState(null);
    const [loading, setLoading] = useState(() => !(khataSummary || lockerSummary || profileStats));
    const [showPrefModal, setShowPrefModal] = useState(false);

    // Modules enabled for this user
    const userModules = Array.isArray(user?.enabledModules) ? user.enabledModules : [];
    const showAll = userModules.length === 0;
    const isModuleActive = (id) => showAll || userModules.includes(id);

    const loadDashboardData = async () => {
        // Only trigger full loading spinner if there is no cached data yet
        if (!khataSummary && !lockerSummary && !profileStats) {
            setLoading(true);
        }
        try {
            // 1. Fetch KhataKit summary if module active
            if (isModuleActive('khatakit')) {
                const khataRes = await fetch(`${API_BASE_URL}/api/khatakit?month=${currentMonth}`, {
                    headers: getAuthHeaders({ 'X-User-Id': userKey })
                });
                if (khataRes.ok) {
                    const kData = await khataRes.json();
                    const summ = kData.summary || null;
                    setKhataSummary(summ);
                    if (summ) {
                        try { localStorage.setItem(`cache_dash_khata_${userKey}`, JSON.stringify(summ)); } catch { }
                    }
                }
            }

            // 2. Fetch CS Locker summary if module active
            if (isModuleActive('cslocker')) {
                const lockRes = await fetch(`${API_BASE_URL}/api/cslocker/stats`, {
                    headers: getAuthHeaders({ 'X-User-Id': userKey })
                });
                if (lockRes.ok) {
                    const lData = await lockRes.json();
                    const lStats = lData.stats || null;
                    setLockerSummary(lStats);
                    if (lStats) {
                        try { localStorage.setItem(`cache_dash_locker_${userKey}`, JSON.stringify(lStats)); } catch { }
                    }
                }
            }

            // 3. Fetch User Profile Stats
            if (user?.email) {
                const profRes = await fetch(`${API_BASE_URL}/api/user/profile?email=${encodeURIComponent(user.email)}`, {
                    headers: getAuthHeaders()
                });
                if (profRes.ok) {
                    const pData = await profRes.json();
                    const pStats = pData.stats || null;
                    setProfileStats(pStats);
                    if (pStats) {
                        try { localStorage.setItem(`cache_dash_profile_${userKey}`, JSON.stringify(pStats)); } catch { }
                    }
                }
            }

            // 4. Fetch CS Store Orders summary if module active
            if (isModuleActive('store')) {
                const storeRes = await fetch(`${API_BASE_URL}/api/store/orders/my`, {
                    headers: getAuthHeaders()
                });
                if (storeRes.ok) {
                    const sData = await storeRes.json();
                    if (sData.success && Array.isArray(sData.orders)) {
                        setStoreOrders(sData.orders);
                    }
                }
            }

            // 5. Fetch Cloud Saved CVs count if module active
            if (isModuleActive('cvbuilder')) {
                const cvRes = await fetch(`${API_BASE_URL}/api/cv-builder/resumes`, {
                    headers: getAuthHeaders()
                });
                if (cvRes.ok) {
                    const cData = await cvRes.json();
                    if (cData.success && typeof cData.count === 'number') {
                        setCvCount(cData.count);
                    }
                }
            }
        } catch (e) {
            console.error('App Dashboard load error:', e);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadDashboardData();
    }, [userKey, user?.enabledModules]);

    const formatCurrency = (val) => `₹${Math.round(val || 0).toLocaleString('en-IN')}`;

    const greetingTime = () => {
        const hour = new Date().getHours();
        if (hour < 12) return 'Good Morning';
        if (hour < 17) return 'Good Afternoon';
        return 'Good Evening';
    };

    return (
        <div className="app-dash-container animate-fade-in">
            {/* Top Personalized Greeting Strip */}
            <div className="app-dash-user-head">
                <div className="app-dash-greeting">
                    <span className="app-dash-salute">{greetingTime()},</span>
                    <h1 className="app-dash-name">
                        {user?.firstName ? `${user.firstName} ${user.lastName || ''}`.trim() : (user?.name || user?.username || 'Member')}
                    </h1>
                    <span className="app-dash-email">{user?.email}</span>
                </div>
                <button
                    type="button"
                    className="app-dash-pref-pill"
                    onClick={() => setShowPrefModal(true)}
                    title="Customize Visible Cards & Navigation"
                >
                    <Sliders size={14} />
                    <span>Customize</span>
                </button>
            </div>

            {/* Quick Action Hub Carousel / Pill Bar */}
            <div className="app-dash-quick-actions">
                {isModuleActive('khatakit') && (
                    <Link to="/khatakit" className="quick-action-chip orange">
                        <Wallet size={15} />
                        <span>KhataKit</span>
                    </Link>
                )}
                {isModuleActive('cslocker') && (
                    <Link to="/cslocker" className="quick-action-chip amber">
                        <FolderLock size={15} />
                        <span>ChaudharyVault</span>
                    </Link>
                )}
                {isModuleActive('articles') && (
                    <Link to="/post" className="quick-action-chip blue">
                        <FileText size={15} />
                        <span>Write Article</span>
                    </Link>
                )}
                {isModuleActive('csdocs') && (
                    <Link to="/docs" className="quick-action-chip emerald">
                        <BookOpen size={15} />
                        <span>CS Docs</span>
                    </Link>
                )}
                {isModuleActive('csconnect') && (
                    <Link to="/courses" className="quick-action-chip purple">
                        <GraduationCap size={15} />
                        <span>Courses</span>
                    </Link>
                )}
                {isModuleActive('store') && (
                    <Link to="/store" className="quick-action-chip orange">
                        <ShoppingBag size={15} />
                        <span>ChaudharyStore</span>
                    </Link>
                )}
                {isModuleActive('cvbuilder') && (
                    <Link to="/cv-builder" className="quick-action-chip orange">
                        <FileBadge size={15} />
                        <span>CV Builder</span>
                    </Link>
                )}
            </div>

            {/* SUMMARY CARDS STACK (Vertical Mobile-First Layout) */}
            <div className="app-dash-cards-stack">
                {/* 0. CS STORE & ORDERS SUMMARY */}
                {isModuleActive('store') && (
                    <div className="app-dash-card card-khatakit">
                        <div className="app-dash-card-header">
                            <div className="app-dash-card-title-group">
                                <div className="app-dash-icon-circle orange">
                                    <ShoppingBag size={18} />
                                </div>
                                <div>
                                    <h3>ChaudharyStore &amp; Orders</h3>
                                    <span className="card-sub-tag">Digital Services &amp; UPI QR Orders</span>
                                </div>
                            </div>
                            <Link to="/store" className="card-action-arrow">
                                <span>Store</span>
                                <ChevronRight size={16} />
                            </Link>
                        </div>

                        <div className="app-dash-metrics-grid">
                            <div className="dash-metric-item">
                                <span className="metric-label">My Orders</span>
                                <strong className="metric-val text-orange">{storeOrders.length}</strong>
                                <small className="metric-sub">Total Requests</small>
                            </div>
                            <div className="dash-metric-item">
                                <span className="metric-label">Ready to Pay</span>
                                <strong className="metric-val text-rose">
                                    {storeOrders.filter((o) => o.status === 'accepted').length}
                                </strong>
                                <small className="metric-sub">Pay via UPI QR</small>
                            </div>
                            <div className="dash-metric-item">
                                <span className="metric-label">In Progress</span>
                                <strong className="metric-val">
                                    {storeOrders.filter((o) => ['requested', 'payment_submitted', 'paid'].includes(o.status)).length}
                                </strong>
                                <small className="metric-sub">Pending / Paid</small>
                            </div>
                            <div className="dash-metric-item">
                                <span className="metric-label">Fulfilled</span>
                                <strong className="metric-val text-emerald">
                                    {storeOrders.filter((o) => o.status === 'fulfilled').length}
                                </strong>
                                <small className="metric-sub">Delivered Services</small>
                            </div>
                        </div>

                        <div className="card-mini-action-row">
                            <Link to="/store?tab=orders" className="card-inline-link">
                                Track My Orders <ChevronRight size={14} />
                            </Link>
                        </div>
                    </div>
                )}

                {/* 1. KHATAKIT EXPENSE, EMI & SIP SUMMARY */}
                {isModuleActive('khatakit') && (
                    <div className="app-dash-card card-khatakit">
                        <div className="app-dash-card-header">
                            <div className="app-dash-card-title-group">
                                <div className="app-dash-icon-circle orange">
                                    <Wallet size={18} />
                                </div>
                                <div>
                                    <h3>Chaudhary KhataKit</h3>
                                    <span className="card-sub-tag">Personal Finance • {new Date().toLocaleString('en-US', { month: 'short', year: 'numeric' })}</span>
                                </div>
                            </div>
                            <Link to="/khatakit" className="card-action-arrow">
                                <span>Open</span>
                                <ChevronRight size={16} />
                            </Link>
                        </div>

                        {loading ? (
                            <div className="app-dash-card-loading">Loading KhataKit metrics...</div>
                        ) : khataSummary ? (
                            <div className="app-dash-metrics-grid">
                                <div className="dash-metric-item">
                                    <span className="metric-label">Month Outflow</span>
                                    <strong className="metric-val text-orange">
                                        {formatCurrency(khataSummary.total_monthly_outflow)}
                                    </strong>
                                    <small className="metric-sub">EMIs + Fixed + Spends + SIPs</small>
                                </div>
                                <div className="dash-metric-item">
                                    <span className="metric-label">Unpaid Dues</span>
                                    <strong className="metric-val text-rose">
                                        {formatCurrency(khataSummary.total_unpaid)}
                                    </strong>
                                    <small className="metric-sub">{khataSummary.paid_items_count}/{khataSummary.total_items_count} Bills Paid</small>
                                </div>
                                <div className="dash-metric-item">
                                    <span className="metric-label">Monthly EMIs</span>
                                    <strong className="metric-val">
                                        {formatCurrency(khataSummary.total_emi_outflow)}
                                    </strong>
                                    <small className="metric-sub">{khataSummary.active_emis_count} Active EMIs</small>
                                </div>
                                <div className="dash-metric-item">
                                    <span className="metric-label">Monthly SIP</span>
                                    <strong className="metric-val text-emerald">
                                        {formatCurrency(khataSummary.total_monthly_sip)}
                                    </strong>
                                    <small className="metric-sub">{khataSummary.active_investments_count || 0} Assets Deployed</small>
                                </div>
                            </div>
                        ) : (
                            <div className="dash-card-empty">
                                <p>No expense data added for this month.</p>
                                <Link to="/khatakit" className="dash-empty-btn">+ Add Card, EMI or Spend</Link>
                            </div>
                        )}
                    </div>
                )}

                {/* 2. CS LOCKER DOCUMENT VAULT SUMMARY */}
                {isModuleActive('cslocker') && (
                    <div className="app-dash-card card-cslocker">
                        <div className="app-dash-card-header">
                            <div className="app-dash-card-title-group">
                                <div className="app-dash-icon-circle amber">
                                    <FolderLock size={18} />
                                </div>
                                <div>
                                    <h3>ChaudharyVault</h3>
                                    <span className="card-sub-tag">Secure Document Vault</span>
                                </div>
                            </div>
                            <Link to="/cslocker" className="card-action-arrow">
                                <span>Vault</span>
                                <ChevronRight size={16} />
                            </Link>
                        </div>

                        {loading ? (
                            <div className="app-dash-card-loading">Loading Locker vault status...</div>
                        ) : lockerSummary ? (
                            <div className="app-dash-metrics-grid">
                                <div className="dash-metric-item">
                                    <span className="metric-label">Stored Documents</span>
                                    <strong className="metric-val text-amber">{lockerSummary.total_documents || 0}</strong>
                                    <small className="metric-sub">Encrypted in Vault</small>
                                </div>
                                <div className="dash-metric-item">
                                    <span className="metric-label">Vault Storage</span>
                                    <strong className="metric-val">{lockerSummary.total_storage_formatted || '0 B'}</strong>
                                    <small className="metric-sub">Permanent GridFS</small>
                                </div>
                                <div className="dash-metric-item">
                                    <span className="metric-label">Starred / Priority</span>
                                    <strong className="metric-val text-orange">{lockerSummary.starred_documents || 0}</strong>
                                    <small className="metric-sub">Quick Access Docs</small>
                                </div>
                                <div className="dash-metric-item">
                                    <span className="metric-label">Categories</span>
                                    <strong className="metric-val">{lockerSummary.categories_count || 0}</strong>
                                    <small className="metric-sub">KYC, Tax, Property</small>
                                </div>
                            </div>
                        ) : (
                            <div className="dash-card-empty">
                                <p>Vault is empty. Upload your first document.</p>
                                <Link to="/cslocker" className="dash-empty-btn">+ Upload Documents</Link>
                            </div>
                        )}
                    </div>
                )}

                {/* 3. CHAUDHARY CV BUILDER SUMMARY */}
                {isModuleActive('cvbuilder') && (
                    <div className="app-dash-card card-khatakit">
                        <div className="app-dash-card-header">
                            <div className="app-dash-card-title-group">
                                <div className="app-dash-icon-circle orange">
                                    <FileBadge size={18} />
                                </div>
                                <div>
                                    <h3>ChaudharyCVBuilder</h3>
                                    <span className="card-sub-tag">20 Pro Templates • ATS &amp; Vector PDF</span>
                                </div>
                            </div>
                            <Link to="/cv-builder" className="card-action-arrow">
                                <span>Open Studio</span>
                                <ChevronRight size={16} />
                            </Link>
                        </div>

                        <div className="app-dash-metrics-grid">
                            <div className="dash-metric-item">
                                <span className="metric-label">Saved in Cloud</span>
                                <strong className="metric-val text-orange">{cvCount !== null ? cvCount : '—'}</strong>
                                <small className="metric-sub">Synced across your devices</small>
                            </div>
                            <div className="dash-metric-item">
                                <span className="metric-label">Built-In Templates</span>
                                <strong className="metric-val">20</strong>
                                <small className="metric-sub">ATS, Executive, Tech &amp; Creative</small>
                            </div>
                        </div>

                        <div className="card-mini-action-row">
                            <Link to="/cv-builder" className="card-inline-link">
                                <Plus size={14} /> Build or Edit Your CV
                            </Link>
                        </div>
                    </div>
                )}

                {/* 3. CHAUDHARY ARTICLES SUMMARY */}
                {isModuleActive('articles') && (
                    <div className="app-dash-card card-articles">
                        <div className="app-dash-card-header">
                            <div className="app-dash-card-title-group">
                                <div className="app-dash-icon-circle blue">
                                    <FileText size={18} />
                                </div>
                                <div>
                                    <h3>Chaudhary Articles</h3>
                                    <span className="card-sub-tag">Knowledge Contributions</span>
                                </div>
                            </div>
                            <Link to="/articles" className="card-action-arrow">
                                <span>Browse</span>
                                <ChevronRight size={16} />
                            </Link>
                        </div>

                        <div className="app-dash-metrics-grid">
                            <div className="dash-metric-item">
                                <span className="metric-label">My Articles</span>
                                <strong className="metric-val text-blue">{profileStats?.totalArticles || 0}</strong>
                                <small className="metric-sub">{profileStats?.publishedArticles || 0} Published</small>
                            </div>
                            <div className="dash-metric-item">
                                <span className="metric-label">Pending Review</span>
                                <strong className="metric-val text-amber">{profileStats?.pendingArticles || 0}</strong>
                                <small className="metric-sub">In editorial review</small>
                            </div>
                        </div>

                        <div className="card-mini-action-row">
                            <Link to="/post" className="card-inline-link">
                                <Plus size={14} /> Write New Article
                            </Link>
                        </div>
                    </div>
                )}

                {/* 4. CS CONNECT & DOCS LEARNING CARDS */}
                {(isModuleActive('csconnect') || isModuleActive('csdocs')) && (
                    <div className="app-dash-card card-learning">
                        <div className="app-dash-card-header">
                            <div className="app-dash-card-title-group">
                                <div className="app-dash-icon-circle purple">
                                    <GraduationCap size={18} />
                                </div>
                                <div>
                                    <h3>Learning &amp; Architecture Hub</h3>
                                    <span className="card-sub-tag">Documentation &amp; Training</span>
                                </div>
                            </div>
                        </div>

                        <div className="learning-links-list">
                            {isModuleActive('csconnect') && (
                                <Link to="/courses" className="learning-chip-item">
                                    <div className="chip-left">
                                        <GraduationCap size={16} />
                                        <span>IBM Maximo Live Bootcamp Modules</span>
                                    </div>
                                    <ChevronRight size={15} />
                                </Link>
                            )}
                            {isModuleActive('csdocs') && (
                                <Link to="/docs" className="learning-chip-item">
                                    <div className="chip-left">
                                        <BookOpen size={16} />
                                        <span>ChaudharyDocs Script &amp; Config References</span>
                                    </div>
                                    <ChevronRight size={15} />
                                </Link>
                            )}
                        </div>
                    </div>
                )}
            </div>

            {/* Bottom Floating Preferences Modal */}
            <WorkspacePreferencesModal
                isOpen={showPrefModal}
                onClose={() => setShowPrefModal(false)}
            />
        </div>
    );
};

export default AppDashboard;
