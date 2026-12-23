import mongoose from 'mongoose';
import User from '../models/User.js';
import Article from '../models/Article.js';
import Enquiry from '../models/Enquiry.js';
import ThankYouWish from '../models/ThankYouWish.js';
import {
    KhataKitSetting,
    KhataKitCard,
    KhataKitEmi,
    KhataKitFixedExpense,
    KhataKitCardSpend,
    KhataKitIncome,
    KhataKitInvestment,
    KhataKitMonthlyPayment
} from '../models/KhataKit.js';
import {
    getPool,
    isMySQLConnected,
    toMysqlDateTime,
    parseJsonSafe
} from './mysql.js';

const MIGRATION_NAME_V1 = 'mongo_to_mysql_users_khatakit_v1';
const MIGRATION_NAME_V2 = 'mongo_to_mysql_content_v2';

let migrationInFlight = null;
let migrationState = {
    v1_users_khatakit: {
        name: MIGRATION_NAME_V1,
        applied: false,
        appliedAt: null,
        counts: null,
        error: null
    },
    v2_articles_enquiries_wishes: {
        name: MIGRATION_NAME_V2,
        applied: false,
        appliedAt: null,
        counts: null,
        error: null
    }
};

export const getMigrationStatus = () => ({
    v1_users_khatakit: { ...migrationState.v1_users_khatakit },
    v2_articles_enquiries_wishes: { ...migrationState.v2_articles_enquiries_wishes }
});

const normalizeUserId = (val) => String(val || '').toLowerCase().trim();

/**
 * Idempotent one-time migrations copying Users, KhataKit (v1) and
 * Articles, Enquiries, ThankYouWishes (v2) from MongoDB into Hostinger MySQL.
 * Non-destructive: MongoDB data remains untouched as backup, and CS Locker stays in MongoDB GridFS.
 */
export const runMongoToMysqlMigrationIfNeeded = async () => {
    if (!isMySQLConnected()) {
        return { skipped: true, reason: 'mysql_not_connected' };
    }

    const pool = getPool();

    // Load already-applied migrations from MySQL
    try {
        const [rows] = await pool.execute(
            'SELECT name, details, applied_at FROM system_migrations WHERE name IN (?, ?)',
            [MIGRATION_NAME_V1, MIGRATION_NAME_V2]
        );
        const appliedMap = new Map(rows.map((r) => [r.name, r]));

        if (appliedMap.has(MIGRATION_NAME_V1)) {
            const r = appliedMap.get(MIGRATION_NAME_V1);
            migrationState.v1_users_khatakit = {
                name: MIGRATION_NAME_V1,
                applied: true,
                appliedAt: r.applied_at,
                counts: parseJsonSafe(r.details, null),
                error: null
            };
        }
        if (appliedMap.has(MIGRATION_NAME_V2)) {
            const r = appliedMap.get(MIGRATION_NAME_V2);
            migrationState.v2_articles_enquiries_wishes = {
                name: MIGRATION_NAME_V2,
                applied: true,
                appliedAt: r.applied_at,
                counts: parseJsonSafe(r.details, null),
                error: null
            };
        }

        if (appliedMap.has(MIGRATION_NAME_V1) && appliedMap.has(MIGRATION_NAME_V2)) {
            return { skipped: true, reason: 'all_already_applied', state: getMigrationStatus() };
        }
    } catch (err) {
        migrationState.v2_articles_enquiries_wishes.error = err.message;
        return { skipped: true, reason: 'check_failed', error: err.message };
    }

    if (mongoose.connection.readyState !== 1) {
        return { skipped: true, reason: 'mongodb_not_connected' };
    }

    if (migrationInFlight) {
        return migrationInFlight;
    }

    migrationInFlight = (async () => {
        const now = toMysqlDateTime(new Date());

        // ------------------------------------------------------------------
        // MIGRATION V1: Users & KhataKit (only if not yet applied)
        // ------------------------------------------------------------------
        if (!migrationState.v1_users_khatakit.applied) {
            console.log('🚀 Starting one-time MongoDB -> Hostinger MySQL migration v1 (Users & KhataKit)...');
            const counts = {
                users: 0,
                khatakit_settings: 0,
                khatakit_cards: 0,
                khatakit_emis: 0,
                khatakit_fixed_expenses: 0,
                khatakit_card_spends: 0,
                khatakit_incomes: 0,
                khatakit_investments: 0,
                khatakit_monthly_payments: 0
            };

            try {
                const [
                    mongoUsers,
                    mongoSettings,
                    mongoCards,
                    mongoEmis,
                    mongoFixed,
                    mongoSpends,
                    mongoIncomes,
                    mongoInvestments,
                    mongoPayments
                ] = await Promise.all([
                    User.find({}).lean(),
                    KhataKitSetting.find({ user_id: { $exists: true, $ne: '' } }).lean(),
                    KhataKitCard.find({ user_id: { $exists: true, $ne: '' } }).lean(),
                    KhataKitEmi.find({ user_id: { $exists: true, $ne: '' } }).lean(),
                    KhataKitFixedExpense.find({ user_id: { $exists: true, $ne: '' } }).lean(),
                    KhataKitCardSpend.find({ user_id: { $exists: true, $ne: '' } }).lean(),
                    KhataKitIncome.find({ user_id: { $exists: true, $ne: '' } }).lean(),
                    KhataKitInvestment.find({ user_id: { $exists: true, $ne: '' } }).lean(),
                    KhataKitMonthlyPayment.find({ user_id: { $exists: true, $ne: '' } }).lean()
                ]);

                for (const u of mongoUsers) {
                    const email = String(u.email || '').trim().toLowerCase();
                    if (!email) continue;
                    const username = u.username && String(u.username).trim()
                        ? String(u.username).trim().toLowerCase()
                        : null;

                    await pool.execute(
                        `INSERT IGNORE INTO users (
                            id, first_name, last_name, email, username, password, phone, avatar,
                            designation, bio, role, status, enabled_modules, has_chosen_preferences,
                            is_verified, otp, otp_expiry, last_login, social_links, created_at, updated_at
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                        [
                            String(u._id),
                            String(u.firstName || '').trim(),
                            String(u.lastName || '').trim(),
                            email,
                            username,
                            String(u.password || ''),
                            String(u.phone || '').trim(),
                            String(u.avatar || ''),
                            String(u.designation || 'Technical Contributor'),
                            String(u.bio || ''),
                            ['user', 'contributor', 'moderator', 'admin'].includes(u.role) ? u.role : 'user',
                            ['active', 'pending', 'suspended', 'inactive'].includes(u.status) ? u.status : 'active',
                            JSON.stringify(Array.isArray(u.enabledModules) ? u.enabledModules : []),
                            u.hasChosenPreferences ? 1 : 0,
                            u.isVerified ? 1 : 0,
                            u.otp ?? null,
                            toMysqlDateTime(u.otpExpiry),
                            toMysqlDateTime(u.lastLogin),
                            JSON.stringify(u.socialLinks || { linkedin: '', github: '', twitter: '', website: '' }),
                            toMysqlDateTime(u.createdAt) || now,
                            toMysqlDateTime(u.updatedAt) || now
                        ]
                    );
                    counts.users++;
                }

                for (const s of mongoSettings) {
                    const uid = normalizeUserId(s.user_id);
                    if (!uid || !s.key) continue;
                    await pool.execute(
                        `INSERT IGNORE INTO khatakit_settings (id, user_id, setting_key, setting_value, created_at, updated_at)
                         VALUES (?, ?, ?, ?, ?, ?)`,
                        [String(s._id), uid, String(s.key).trim(), String(s.value ?? ''), toMysqlDateTime(s.createdAt) || now, toMysqlDateTime(s.updatedAt) || now]
                    );
                    counts.khatakit_settings++;
                }

                for (const c of mongoCards) {
                    const uid = normalizeUserId(c.user_id);
                    if (!uid) continue;
                    await pool.execute(
                        `INSERT IGNORE INTO khatakit_cards (
                            id, user_id, name, bank, last4, card_type, credit_limit,
                            billing_day, due_day, color, notes, created_at, updated_at
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                        [
                            String(c._id), uid, String(c.name || 'Unnamed Card'), String(c.bank || ''),
                            String(c.last4 || ''), String(c.card_type || 'Credit Card'),
                            Number(c.credit_limit) || 0, Number(c.billing_day) || 15, Number(c.due_day) || 5,
                            String(c.color || '#f97316'), String(c.notes || ''),
                            toMysqlDateTime(c.created_at || c.createdAt) || now,
                            toMysqlDateTime(c.updated_at || c.updatedAt) || now
                        ]
                    );
                    counts.khatakit_cards++;
                }

                for (const e of mongoEmis) {
                    const uid = normalizeUserId(e.user_id);
                    if (!uid) continue;
                    await pool.execute(
                        `INSERT IGNORE INTO khatakit_emis (
                            id, user_id, title, card_id, category, total_principal, monthly_emi,
                            interest_rate, processing_fee, total_months, start_month, due_day,
                            status, notes, created_at, updated_at
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                        [
                            String(e._id), uid, String(e.title || 'EMI'), e.card_id ? String(e.card_id) : null,
                            String(e.category || 'Electronics'), Number(e.total_principal) || 0,
                            Number(e.monthly_emi) || 0, Number(e.interest_rate) || 0,
                            Number(e.processing_fee) || 0, Number(e.total_months) || 6,
                            String(e.start_month || '2026-01'), Number(e.due_day) || 5,
                            ['active', 'completed', 'foreclosed'].includes(e.status) ? e.status : 'active',
                            String(e.notes || ''),
                            toMysqlDateTime(e.created_at || e.createdAt) || now,
                            toMysqlDateTime(e.updated_at || e.updatedAt) || now
                        ]
                    );
                    counts.khatakit_emis++;
                }

                for (const f of mongoFixed) {
                    const uid = normalizeUserId(f.user_id);
                    if (!uid) continue;
                    await pool.execute(
                        `INSERT IGNORE INTO khatakit_fixed_expenses (
                            id, user_id, title, category, amount, frequency, start_month,
                            due_day, payment_method, card_id, investment_id, auto_pay, active,
                            notes, created_at, updated_at
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                        [
                            String(f._id), uid, String(f.title || 'Fixed Expense'),
                            String(f.category || 'Rent & Housing'), Number(f.amount) || 0,
                            String(f.frequency || 'monthly'), String(f.start_month || '2026-01'),
                            Number(f.due_day) || 5, String(f.payment_method || 'UPI / Bank Transfer'),
                            f.card_id ? String(f.card_id) : null, f.investment_id ? String(f.investment_id) : null,
                            f.auto_pay ? 1 : 0, f.active !== undefined ? (f.active ? 1 : 0) : 1,
                            String(f.notes || ''),
                            toMysqlDateTime(f.created_at || f.createdAt) || now,
                            toMysqlDateTime(f.updated_at || f.updatedAt) || now
                        ]
                    );
                    counts.khatakit_fixed_expenses++;
                }

                for (const s of mongoSpends) {
                    const uid = normalizeUserId(s.user_id);
                    if (!uid) continue;
                    await pool.execute(
                        `INSERT IGNORE INTO khatakit_card_spends (
                            id, user_id, card_id, payment_method, title, category, amount,
                            month, spend_date, notes, created_at, updated_at
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                        [
                            String(s._id), uid, s.card_id ? String(s.card_id) : null,
                            String(s.payment_method || (s.card_id ? 'Credit Card' : 'UPI / Cash / Bank')),
                            String(s.title || 'Spend'), String(s.category || 'Shopping'),
                            Number(s.amount) || 0, String(s.month || '2026-01'),
                            String(s.spend_date || ''), String(s.notes || ''),
                            toMysqlDateTime(s.created_at || s.createdAt) || now,
                            toMysqlDateTime(s.updated_at || s.updatedAt) || now
                        ]
                    );
                    counts.khatakit_card_spends++;
                }

                for (const inc of mongoIncomes) {
                    const uid = normalizeUserId(inc.user_id);
                    if (!uid) continue;
                    await pool.execute(
                        `INSERT IGNORE INTO khatakit_incomes (
                            id, user_id, title, category, amount, month, income_date,
                            payment_mode, notes, created_at, updated_at
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                        [
                            String(inc._id), uid, String(inc.title || 'Income'),
                            String(inc.category || 'Salary / Business'), Number(inc.amount) || 0,
                            String(inc.month || '2026-01'), String(inc.income_date || ''),
                            String(inc.payment_mode || 'Bank / UPI'), String(inc.notes || ''),
                            toMysqlDateTime(inc.created_at || inc.createdAt) || now,
                            toMysqlDateTime(inc.updated_at || inc.updatedAt) || now
                        ]
                    );
                    counts.khatakit_incomes++;
                }

                for (const inv of mongoInvestments) {
                    const uid = normalizeUserId(inv.user_id);
                    if (!uid) continue;
                    await pool.execute(
                        `INSERT IGNORE INTO khatakit_investments (
                            id, user_id, title, asset_type, investment_mode, monthly_sip_amount,
                            total_invested, current_value, expected_return_rate, platform,
                            sip_day, start_date, status, notes, created_at, updated_at
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                        [
                            String(inv._id), uid, String(inv.title || 'Investment'),
                            String(inv.asset_type || 'Mutual Fund / SIP'),
                            String(inv.investment_mode || 'SIP (Monthly)'),
                            Number(inv.monthly_sip_amount) || 0, Number(inv.total_invested) || 0,
                            Number(inv.current_value) || 0, Number(inv.expected_return_rate) || 12,
                            String(inv.platform || ''), Number(inv.sip_day) || 5,
                            String(inv.start_date || ''),
                            ['active', 'paused', 'redeemed'].includes(inv.status) ? inv.status : 'active',
                            String(inv.notes || ''),
                            toMysqlDateTime(inv.created_at || inv.createdAt) || now,
                            toMysqlDateTime(inv.updated_at || inv.updatedAt) || now
                        ]
                    );
                    counts.khatakit_investments++;
                }

                for (const p of mongoPayments) {
                    const uid = normalizeUserId(p.user_id);
                    if (!uid || !p.month || !p.item_type || !p.item_id) continue;
                    if (!['emi', 'fixed', 'card_bill'].includes(p.item_type)) continue;
                    await pool.execute(
                        `INSERT IGNORE INTO khatakit_monthly_payments (
                            id, user_id, month, item_type, item_id, paid_amount,
                            is_paid, paid_date, notes, created_at, updated_at
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                        [
                            String(p._id), uid, String(p.month), p.item_type, String(p.item_id),
                            Number(p.paid_amount) || 0, p.is_paid ? 1 : 0,
                            String(p.paid_date || ''), String(p.notes || ''),
                            toMysqlDateTime(p.createdAt) || now, toMysqlDateTime(p.updatedAt) || now
                        ]
                    );
                    counts.khatakit_monthly_payments++;
                }

                await pool.execute(
                    `INSERT INTO system_migrations (name, details, applied_at)
                     VALUES (?, ?, NOW())
                     ON DUPLICATE KEY UPDATE details = VALUES(details)`,
                    [MIGRATION_NAME_V1, JSON.stringify(counts)]
                );

                migrationState.v1_users_khatakit = {
                    name: MIGRATION_NAME_V1,
                    applied: true,
                    appliedAt: new Date().toISOString(),
                    counts,
                    error: null
                };
                console.log('✅ Migration v1 (Users & KhataKit) complete:', JSON.stringify(counts));
            } catch (err) {
                migrationState.v1_users_khatakit.error = err.message;
                console.error('❌ Migration v1 error:', err.message);
            }
        }

        // ------------------------------------------------------------------
        // MIGRATION V2: Articles, Enquiries, ThankYouWishes (only if not yet applied)
        // ------------------------------------------------------------------
        if (!migrationState.v2_articles_enquiries_wishes.applied) {
            console.log('🚀 Starting one-time MongoDB -> Hostinger MySQL migration v2 (Articles, Enquiries, Wishes)...');
            const counts = {
                articles: 0,
                enquiries: 0,
                thankyou_wishes: 0
            };

            try {
                const [mongoArticles, mongoEnquiries, mongoWishes] = await Promise.all([
                    Article.find({}).lean(),
                    Enquiry.find({}).lean(),
                    ThankYouWish.find({}).lean()
                ]);

                for (const a of mongoArticles) {
                    await pool.execute(
                        `INSERT IGNORE INTO articles (
                            id, title, excerpt, content, author, author_email,
                            category, date, status, created_at, updated_at
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                        [
                            String(a._id),
                            String(a.title || ''),
                            String(a.excerpt || ''),
                            String(a.content || ''),
                            String(a.author || 'Anonymous'),
                            a.authorEmail ? String(a.authorEmail).trim().toLowerCase() : null,
                            String(a.category || 'General'),
                            String(a.date || ''),
                            ['pending', 'approved', 'rejected'].includes(a.status) ? a.status : 'pending',
                            toMysqlDateTime(a.createdAt) || now,
                            toMysqlDateTime(a.updatedAt) || now
                        ]
                    );
                    counts.articles++;
                }

                for (const q of mongoEnquiries) {
                    await pool.execute(
                        `INSERT IGNORE INTO enquiries (
                            id, name, email, phone, selected_item, item_type, message, status, created_at
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                        [
                            String(q._id),
                            String(q.name || '').trim(),
                            String(q.email || '').trim().toLowerCase(),
                            q.phone ? String(q.phone).trim() : null,
                            String(q.selectedItem || 'General Inquiry'),
                            String(q.itemType || 'module'),
                            q.message ? String(q.message).trim() : null,
                            ['new', 'contacted', 'enrolled', 'closed'].includes(q.status) ? q.status : 'new',
                            toMysqlDateTime(q.createdAt) || now
                        ]
                    );
                    counts.enquiries++;
                }

                for (const w of mongoWishes) {
                    await pool.execute(
                        `INSERT IGNORE INTO thankyou_wishes (
                            id, name, message, avatar, created_at
                        ) VALUES (?, ?, ?, ?, ?)`,
                        [
                            String(w._id),
                            String(w.name || 'Dost').trim(),
                            String(w.message || '').trim(),
                            String(w.avatar || '🎉'),
                            toMysqlDateTime(w.createdAt) || now
                        ]
                    );
                    counts.thankyou_wishes++;
                }

                await pool.execute(
                    `INSERT INTO system_migrations (name, details, applied_at)
                     VALUES (?, ?, NOW())
                     ON DUPLICATE KEY UPDATE details = VALUES(details)`,
                    [MIGRATION_NAME_V2, JSON.stringify(counts)]
                );

                migrationState.v2_articles_enquiries_wishes = {
                    name: MIGRATION_NAME_V2,
                    applied: true,
                    appliedAt: new Date().toISOString(),
                    counts,
                    error: null
                };
                console.log('✅ Migration v2 (Articles, Enquiries, Wishes) complete:', JSON.stringify(counts));
            } catch (err) {
                migrationState.v2_articles_enquiries_wishes.error = err.message;
                console.error('❌ Migration v2 error:', err.message);
            }
        }

        migrationInFlight = null;
        return { migrated: true, state: getMigrationStatus() };
    })();

    return migrationInFlight;
};
