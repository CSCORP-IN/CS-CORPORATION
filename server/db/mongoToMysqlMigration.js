import mongoose from 'mongoose';
import User from '../models/User.js';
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

const MIGRATION_NAME = 'mongo_to_mysql_users_khatakit_v1';

let migrationInFlight = null;
let migrationState = {
    name: MIGRATION_NAME,
    applied: false,
    appliedAt: null,
    counts: null,
    error: null
};

export const getMigrationStatus = () => ({ ...migrationState });

const normalizeUserId = (val) => String(val || '').toLowerCase().trim();

/**
 * Idempotent one-time migration copying existing Users + all 8 KhataKit collections
 * from MongoDB into Hostinger MySQL (non-destructive: MongoDB data remains untouched).
 */
export const runMongoToMysqlMigrationIfNeeded = async () => {
    if (!isMySQLConnected()) {
        return { skipped: true, reason: 'mysql_not_connected' };
    }

    const pool = getPool();

    // Check if migration already recorded in MySQL
    try {
        const [existing] = await pool.execute(
            'SELECT details, applied_at FROM system_migrations WHERE name = ? LIMIT 1',
            [MIGRATION_NAME]
        );
        if (existing.length > 0) {
            migrationState = {
                name: MIGRATION_NAME,
                applied: true,
                appliedAt: existing[0].applied_at,
                counts: parseJsonSafe(existing[0].details, null),
                error: null
            };
            return { skipped: true, reason: 'already_applied', state: migrationState };
        }
    } catch (err) {
        migrationState.error = err.message;
        return { skipped: true, reason: 'check_failed', error: err.message };
    }

    if (mongoose.connection.readyState !== 1) {
        return { skipped: true, reason: 'mongodb_not_connected' };
    }

    if (migrationInFlight) {
        return migrationInFlight;
    }

    migrationInFlight = (async () => {
        console.log('🚀 Starting one-time MongoDB -> Hostinger MySQL migration (Users & KhataKit)...');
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

            const now = toMysqlDateTime(new Date());

            // 1. Migrate Users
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

            // 2. Migrate KhataKit Settings
            for (const s of mongoSettings) {
                const uid = normalizeUserId(s.user_id);
                if (!uid || !s.key) continue;
                await pool.execute(
                    `INSERT IGNORE INTO khatakit_settings (id, user_id, setting_key, setting_value, created_at, updated_at)
                     VALUES (?, ?, ?, ?, ?, ?)`,
                    [
                        String(s._id),
                        uid,
                        String(s.key).trim(),
                        String(s.value ?? ''),
                        toMysqlDateTime(s.createdAt) || now,
                        toMysqlDateTime(s.updatedAt) || now
                    ]
                );
                counts.khatakit_settings++;
            }

            // 3. Migrate KhataKit Cards
            for (const c of mongoCards) {
                const uid = normalizeUserId(c.user_id);
                if (!uid) continue;
                await pool.execute(
                    `INSERT IGNORE INTO khatakit_cards (
                        id, user_id, name, bank, last4, card_type, credit_limit,
                        billing_day, due_day, color, notes, created_at, updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                    [
                        String(c._id),
                        uid,
                        String(c.name || 'Unnamed Card'),
                        String(c.bank || ''),
                        String(c.last4 || ''),
                        String(c.card_type || 'Credit Card'),
                        Number(c.credit_limit) || 0,
                        Number(c.billing_day) || 15,
                        Number(c.due_day) || 5,
                        String(c.color || '#f97316'),
                        String(c.notes || ''),
                        toMysqlDateTime(c.created_at || c.createdAt) || now,
                        toMysqlDateTime(c.updated_at || c.updatedAt) || now
                    ]
                );
                counts.khatakit_cards++;
            }

            // 4. Migrate KhataKit EMIs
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
                        String(e._id),
                        uid,
                        String(e.title || 'EMI'),
                        e.card_id ? String(e.card_id) : null,
                        String(e.category || 'Electronics'),
                        Number(e.total_principal) || 0,
                        Number(e.monthly_emi) || 0,
                        Number(e.interest_rate) || 0,
                        Number(e.processing_fee) || 0,
                        Number(e.total_months) || 6,
                        String(e.start_month || '2026-01'),
                        Number(e.due_day) || 5,
                        ['active', 'completed', 'foreclosed'].includes(e.status) ? e.status : 'active',
                        String(e.notes || ''),
                        toMysqlDateTime(e.created_at || e.createdAt) || now,
                        toMysqlDateTime(e.updated_at || e.updatedAt) || now
                    ]
                );
                counts.khatakit_emis++;
            }

            // 5. Migrate KhataKit Fixed Expenses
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
                        String(f._id),
                        uid,
                        String(f.title || 'Fixed Expense'),
                        String(f.category || 'Rent & Housing'),
                        Number(f.amount) || 0,
                        String(f.frequency || 'monthly'),
                        String(f.start_month || '2026-01'),
                        Number(f.due_day) || 5,
                        String(f.payment_method || 'UPI / Bank Transfer'),
                        f.card_id ? String(f.card_id) : null,
                        f.investment_id ? String(f.investment_id) : null,
                        f.auto_pay ? 1 : 0,
                        f.active !== undefined ? (f.active ? 1 : 0) : 1,
                        String(f.notes || ''),
                        toMysqlDateTime(f.created_at || f.createdAt) || now,
                        toMysqlDateTime(f.updated_at || f.updatedAt) || now
                    ]
                );
                counts.khatakit_fixed_expenses++;
            }

            // 6. Migrate KhataKit Card Spends
            for (const s of mongoSpends) {
                const uid = normalizeUserId(s.user_id);
                if (!uid) continue;
                await pool.execute(
                    `INSERT IGNORE INTO khatakit_card_spends (
                        id, user_id, card_id, payment_method, title, category, amount,
                        month, spend_date, notes, created_at, updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                    [
                        String(s._id),
                        uid,
                        s.card_id ? String(s.card_id) : null,
                        String(s.payment_method || (s.card_id ? 'Credit Card' : 'UPI / Cash / Bank')),
                        String(s.title || 'Spend'),
                        String(s.category || 'Shopping'),
                        Number(s.amount) || 0,
                        String(s.month || '2026-01'),
                        String(s.spend_date || ''),
                        String(s.notes || ''),
                        toMysqlDateTime(s.created_at || s.createdAt) || now,
                        toMysqlDateTime(s.updated_at || s.updatedAt) || now
                    ]
                );
                counts.khatakit_card_spends++;
            }

            // 7. Migrate KhataKit Incomes
            for (const inc of mongoIncomes) {
                const uid = normalizeUserId(inc.user_id);
                if (!uid) continue;
                await pool.execute(
                    `INSERT IGNORE INTO khatakit_incomes (
                        id, user_id, title, category, amount, month, income_date,
                        payment_mode, notes, created_at, updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                    [
                        String(inc._id),
                        uid,
                        String(inc.title || 'Income'),
                        String(inc.category || 'Salary / Business'),
                        Number(inc.amount) || 0,
                        String(inc.month || '2026-01'),
                        String(inc.income_date || ''),
                        String(inc.payment_mode || 'Bank / UPI'),
                        String(inc.notes || ''),
                        toMysqlDateTime(inc.created_at || inc.createdAt) || now,
                        toMysqlDateTime(inc.updated_at || inc.updatedAt) || now
                    ]
                );
                counts.khatakit_incomes++;
            }

            // 8. Migrate KhataKit Investments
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
                        String(inv._id),
                        uid,
                        String(inv.title || 'Investment'),
                        String(inv.asset_type || 'Mutual Fund / SIP'),
                        String(inv.investment_mode || 'SIP (Monthly)'),
                        Number(inv.monthly_sip_amount) || 0,
                        Number(inv.total_invested) || 0,
                        Number(inv.current_value) || 0,
                        Number(inv.expected_return_rate) || 12,
                        String(inv.platform || ''),
                        Number(inv.sip_day) || 5,
                        String(inv.start_date || ''),
                        ['active', 'paused', 'redeemed'].includes(inv.status) ? inv.status : 'active',
                        String(inv.notes || ''),
                        toMysqlDateTime(inv.created_at || inv.createdAt) || now,
                        toMysqlDateTime(inv.updated_at || inv.updatedAt) || now
                    ]
                );
                counts.khatakit_investments++;
            }

            // 9. Migrate KhataKit Monthly Payments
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
                        String(p._id),
                        uid,
                        String(p.month),
                        p.item_type,
                        String(p.item_id),
                        Number(p.paid_amount) || 0,
                        p.is_paid ? 1 : 0,
                        String(p.paid_date || ''),
                        String(p.notes || ''),
                        toMysqlDateTime(p.createdAt) || now,
                        toMysqlDateTime(p.updatedAt) || now
                    ]
                );
                counts.khatakit_monthly_payments++;
            }

            await pool.execute(
                `INSERT INTO system_migrations (name, details, applied_at)
                 VALUES (?, ?, NOW())
                 ON DUPLICATE KEY UPDATE details = VALUES(details)`,
                [MIGRATION_NAME, JSON.stringify(counts)]
            );

            migrationState = {
                name: MIGRATION_NAME,
                applied: true,
                appliedAt: new Date().toISOString(),
                counts,
                error: null
            };
            console.log('✅ MongoDB -> Hostinger MySQL migration complete:', JSON.stringify(counts));
            return { migrated: true, counts };
        } catch (err) {
            migrationState.error = err.message;
            console.error('❌ MongoDB -> Hostinger MySQL migration error:', err.message);
            return { migrated: false, error: err.message };
        } finally {
            migrationInFlight = null;
        }
    })();

    return migrationInFlight;
};
