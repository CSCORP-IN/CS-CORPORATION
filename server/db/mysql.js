import mysql from 'mysql2/promise';
import crypto from 'crypto';

let pool = null;
let mysqlReady = false;
let lastMysqlError = null;
let initPromise = null;

export const generateId = () => crypto.randomBytes(12).toString('hex');

export const toMysqlDateTime = (value) => {
    if (!value) return null;
    const d = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(d.getTime())) return null;
    return d.toISOString().slice(0, 19).replace('T', ' ');
};

export const parseJsonSafe = (value, fallback) => {
    if (value === null || value === undefined || value === '') return fallback;
    if (typeof value === 'object') return value;
    try {
        return JSON.parse(value);
    } catch {
        return fallback;
    }
};

export const isMySQLConfigured = () => {
    return Boolean(
        process.env.MYSQL_DATABASE &&
        process.env.MYSQL_USER &&
        process.env.MYSQL_PASSWORD
    );
};

export const isMySQLConnected = () => mysqlReady && pool !== null;

export const getPool = () => {
    if (!pool || !mysqlReady) {
        throw new Error('MySQL pool is not initialized.');
    }
    return pool;
};

export const getMySQLStatus = () => ({
    configured: isMySQLConfigured(),
    connected: isMySQLConnected(),
    host: process.env.MYSQL_HOST || '127.0.0.1',
    port: Number(process.env.MYSQL_PORT || 3306),
    database: process.env.MYSQL_DATABASE || null,
    error: lastMysqlError
});

const SCHEMA_STATEMENTS = [
    `CREATE TABLE IF NOT EXISTS system_migrations (
        name VARCHAR(120) NOT NULL PRIMARY KEY,
        details TEXT NULL,
        applied_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS users (
        id VARCHAR(64) NOT NULL PRIMARY KEY,
        member_id VARCHAR(32) NULL,
        first_name VARCHAR(150) NOT NULL DEFAULT '',
        last_name VARCHAR(150) NOT NULL DEFAULT '',
        email VARCHAR(191) NOT NULL,
        username VARCHAR(150) NULL,
        password VARCHAR(255) NOT NULL,
        phone VARCHAR(50) NOT NULL DEFAULT '',
        avatar TEXT NULL,
        designation VARCHAR(255) NOT NULL DEFAULT 'Technical Contributor',
        bio TEXT NULL,
        role ENUM('user', 'contributor', 'moderator', 'admin') NOT NULL DEFAULT 'user',
        status ENUM('active', 'pending', 'suspended', 'inactive') NOT NULL DEFAULT 'active',
        enabled_modules TEXT NULL,
        has_chosen_preferences TINYINT(1) NOT NULL DEFAULT 0,
        is_verified TINYINT(1) NOT NULL DEFAULT 0,
        token_version INT NOT NULL DEFAULT 1,
        otp VARCHAR(20) NULL,
        otp_expiry DATETIME NULL,
        otp_attempts INT NOT NULL DEFAULT 0,
        last_login DATETIME NULL,
        social_links TEXT NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY uq_users_member_id (member_id),
        UNIQUE KEY uq_users_email (email),
        UNIQUE KEY uq_users_username (username),
        KEY idx_users_role (role),
        KEY idx_users_status (status),
        KEY idx_users_verified (is_verified)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS khatakit_settings (
        id VARCHAR(64) NOT NULL PRIMARY KEY,
        user_id VARCHAR(191) NOT NULL,
        setting_key VARCHAR(100) NOT NULL,
        setting_value TEXT NOT NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY uq_kk_user_key (user_id, setting_key),
        KEY idx_kk_settings_user (user_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS khatakit_cards (
        id VARCHAR(64) NOT NULL PRIMARY KEY,
        user_id VARCHAR(191) NOT NULL,
        name VARCHAR(255) NOT NULL,
        bank VARCHAR(150) NOT NULL DEFAULT '',
        last4 VARCHAR(16) NOT NULL DEFAULT '',
        card_type VARCHAR(100) NOT NULL DEFAULT 'Credit Card',
        credit_limit DOUBLE NOT NULL DEFAULT 0,
        billing_day INT NOT NULL DEFAULT 15,
        due_day INT NOT NULL DEFAULT 5,
        color VARCHAR(32) NOT NULL DEFAULT '#f97316',
        notes TEXT NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        KEY idx_kk_cards_user (user_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS khatakit_emis (
        id VARCHAR(64) NOT NULL PRIMARY KEY,
        user_id VARCHAR(191) NOT NULL,
        title VARCHAR(255) NOT NULL,
        card_id VARCHAR(64) NULL,
        category VARCHAR(100) NOT NULL DEFAULT 'Electronics',
        total_principal DOUBLE NOT NULL DEFAULT 0,
        monthly_emi DOUBLE NOT NULL DEFAULT 0,
        interest_rate DOUBLE NOT NULL DEFAULT 0,
        processing_fee DOUBLE NOT NULL DEFAULT 0,
        total_months INT NOT NULL DEFAULT 6,
        start_month VARCHAR(16) NOT NULL,
        due_day INT NOT NULL DEFAULT 5,
        status ENUM('active', 'completed', 'foreclosed') NOT NULL DEFAULT 'active',
        notes TEXT NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        KEY idx_kk_emis_user (user_id),
        KEY idx_kk_emis_card (card_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS khatakit_fixed_expenses (
        id VARCHAR(64) NOT NULL PRIMARY KEY,
        user_id VARCHAR(191) NOT NULL,
        title VARCHAR(255) NOT NULL,
        category VARCHAR(100) NOT NULL DEFAULT 'Rent & Housing',
        amount DOUBLE NOT NULL DEFAULT 0,
        frequency VARCHAR(50) NOT NULL DEFAULT 'monthly',
        start_month VARCHAR(16) NOT NULL DEFAULT '2026-01',
        due_day INT NOT NULL DEFAULT 5,
        payment_method VARCHAR(100) NOT NULL DEFAULT 'UPI / Bank Transfer',
        card_id VARCHAR(64) NULL,
        investment_id VARCHAR(64) NULL,
        auto_pay TINYINT(1) NOT NULL DEFAULT 0,
        active TINYINT(1) NOT NULL DEFAULT 1,
        notes TEXT NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        KEY idx_kk_fixed_user (user_id),
        KEY idx_kk_fixed_card (card_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS khatakit_card_spends (
        id VARCHAR(64) NOT NULL PRIMARY KEY,
        user_id VARCHAR(191) NOT NULL,
        card_id VARCHAR(64) NULL,
        payment_method VARCHAR(100) NOT NULL DEFAULT 'UPI / Cash / Bank',
        title VARCHAR(255) NOT NULL,
        category VARCHAR(100) NOT NULL DEFAULT 'Shopping',
        amount DOUBLE NOT NULL DEFAULT 0,
        month VARCHAR(16) NOT NULL,
        spend_date VARCHAR(32) NOT NULL DEFAULT '',
        notes TEXT NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        KEY idx_kk_spends_user_month (user_id, month),
        KEY idx_kk_spends_card (card_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS khatakit_incomes (
        id VARCHAR(64) NOT NULL PRIMARY KEY,
        user_id VARCHAR(191) NOT NULL,
        title VARCHAR(255) NOT NULL,
        category VARCHAR(100) NOT NULL DEFAULT 'Salary / Business',
        amount DOUBLE NOT NULL DEFAULT 0,
        month VARCHAR(16) NOT NULL,
        income_date VARCHAR(32) NOT NULL DEFAULT '',
        payment_mode VARCHAR(100) NOT NULL DEFAULT 'Bank / UPI',
        notes TEXT NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        KEY idx_kk_incomes_user_month (user_id, month)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS khatakit_investments (
        id VARCHAR(64) NOT NULL PRIMARY KEY,
        user_id VARCHAR(191) NOT NULL,
        title VARCHAR(255) NOT NULL,
        asset_type VARCHAR(100) NOT NULL DEFAULT 'Mutual Fund / SIP',
        investment_mode VARCHAR(100) NOT NULL DEFAULT 'SIP (Monthly)',
        monthly_sip_amount DOUBLE NOT NULL DEFAULT 0,
        total_invested DOUBLE NOT NULL DEFAULT 0,
        current_value DOUBLE NOT NULL DEFAULT 0,
        expected_return_rate DOUBLE NOT NULL DEFAULT 12,
        platform VARCHAR(150) NOT NULL DEFAULT '',
        sip_day INT NOT NULL DEFAULT 5,
        start_date VARCHAR(32) NOT NULL DEFAULT '',
        status ENUM('active', 'paused', 'redeemed') NOT NULL DEFAULT 'active',
        notes TEXT NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        KEY idx_kk_investments_user (user_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS khatakit_monthly_payments (
        id VARCHAR(64) NOT NULL PRIMARY KEY,
        user_id VARCHAR(191) NOT NULL,
        month VARCHAR(16) NOT NULL,
        item_type ENUM('emi', 'fixed', 'card_bill', 'sip') NOT NULL,
        item_id VARCHAR(64) NOT NULL,
        paid_amount DOUBLE NOT NULL DEFAULT 0,
        is_paid TINYINT(1) NOT NULL DEFAULT 0,
        paid_date VARCHAR(32) NOT NULL DEFAULT '',
        notes TEXT NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY uq_kk_payment (user_id, month, item_type, item_id),
        KEY idx_kk_payments_user_month (user_id, month)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS articles (
        id VARCHAR(64) NOT NULL PRIMARY KEY,
        title VARCHAR(500) NOT NULL,
        excerpt TEXT NOT NULL,
        content LONGTEXT NOT NULL,
        author VARCHAR(255) NOT NULL,
        author_email VARCHAR(191) NULL,
        category VARCHAR(150) NOT NULL,
        date VARCHAR(64) NOT NULL,
        status ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        KEY idx_articles_status (status),
        KEY idx_articles_author_email (author_email),
        KEY idx_articles_created (created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS enquiries (
        id VARCHAR(64) NOT NULL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        email VARCHAR(191) NOT NULL,
        phone VARCHAR(50) NULL,
        selected_item VARCHAR(500) NOT NULL,
        item_type VARCHAR(100) NOT NULL DEFAULT 'module',
        message TEXT NULL,
        status ENUM('new', 'contacted', 'enrolled', 'closed') NOT NULL DEFAULT 'new',
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        KEY idx_enquiries_email (email),
        KEY idx_enquiries_status (status),
        KEY idx_enquiries_created (created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS thankyou_wishes (
        id VARCHAR(64) NOT NULL PRIMARY KEY,
        name VARCHAR(255) NOT NULL DEFAULT 'Dost',
        message TEXT NOT NULL,
        avatar VARCHAR(32) NOT NULL DEFAULT '🎉',
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        KEY idx_wishes_created (created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS store_settings (
        setting_key VARCHAR(100) NOT NULL PRIMARY KEY,
        upi_id VARCHAR(150) NOT NULL DEFAULT '',
        payee_name VARCHAR(150) NOT NULL DEFAULT 'Chaudhary & Sons',
        payment_instructions TEXT NULL,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS store_products (
        id VARCHAR(64) NOT NULL PRIMARY KEY,
        title VARCHAR(255) NOT NULL,
        slug VARCHAR(255) NOT NULL,
        description TEXT NOT NULL,
        category VARCHAR(100) NOT NULL DEFAULT 'Digital Services',
        product_type ENUM('service', 'subscription', 'digital', 'physical') NOT NULL DEFAULT 'service',
        billing_cycle VARCHAR(32) NULL,
        delivery_timeline VARCHAR(100) NOT NULL DEFAULT '24-48 Hours',
        price DOUBLE NOT NULL DEFAULT 0,
        original_price DOUBLE NULL,
        image_url TEXT NULL,
        stock_qty INT NOT NULL DEFAULT -1,
        is_active TINYINT(1) NOT NULL DEFAULT 1,
        visibility ENUM('active', 'coming_soon', 'hidden') NOT NULL DEFAULT 'active',
        created_by VARCHAR(191) NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY uq_store_products_slug (slug),
        KEY idx_store_products_active (is_active),
        KEY idx_store_products_category (category),
        KEY idx_store_products_created (created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS store_orders (
        id VARCHAR(64) NOT NULL PRIMARY KEY,
        order_number VARCHAR(40) NOT NULL,
        user_id VARCHAR(64) NOT NULL,
        user_email VARCHAR(191) NOT NULL,
        user_name VARCHAR(255) NOT NULL DEFAULT '',
        user_phone VARCHAR(50) NOT NULL DEFAULT '',
        customer_note TEXT NULL,
        product_id VARCHAR(64) NOT NULL,
        product_title VARCHAR(255) NOT NULL,
        product_image TEXT NULL,
        product_type VARCHAR(32) NOT NULL DEFAULT 'service',
        billing_cycle VARCHAR(32) NULL,
        unit_price DOUBLE NOT NULL DEFAULT 0,
        quantity INT NOT NULL DEFAULT 1,
        total_amount DOUBLE NOT NULL DEFAULT 0,
        status ENUM('requested', 'accepted', 'rejected', 'payment_submitted', 'paid', 'fulfilled', 'cancelled') NOT NULL DEFAULT 'requested',
        admin_note TEXT NULL,
        payment_provider VARCHAR(50) NULL,
        payment_utr VARCHAR(120) NULL,
        payment_proof_url TEXT NULL,
        payment_status ENUM('unpaid', 'submitted', 'verified', 'rejected') NOT NULL DEFAULT 'unpaid',
        payment_submitted_at DATETIME NULL,
        paid_at DATETIME NULL,
        fulfillment_link TEXT NULL,
        fulfillment_note TEXT NULL,
        fulfilled_at DATETIME NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY uq_store_orders_number (order_number),
        KEY idx_store_orders_user_id (user_id),
        KEY idx_store_orders_user_email (user_email),
        KEY idx_store_orders_status (status),
        KEY idx_store_orders_created (created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS cv_resumes (
        id VARCHAR(80) NOT NULL PRIMARY KEY,
        user_id VARCHAR(64) NOT NULL,
        user_email VARCHAR(191) NOT NULL,
        title VARCHAR(255) NOT NULL DEFAULT 'Untitled CV',
        template_id VARCHAR(80) NOT NULL DEFAULT 'cscorp-signature',
        accent_color VARCHAR(32) NULL,
        font_override VARCHAR(64) NOT NULL DEFAULT 'default',
        density VARCHAR(32) NOT NULL DEFAULT 'balanced',
        hidden_sections TEXT NULL,
        cv_data LONGTEXT NOT NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        KEY idx_cv_resumes_user_id (user_id),
        KEY idx_cv_resumes_user_email (user_email),
        KEY idx_cv_resumes_updated (updated_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS announcement_templates (
        id VARCHAR(80) NOT NULL PRIMARY KEY,
        name VARCHAR(150) NOT NULL,
        category VARCHAR(80) NOT NULL DEFAULT 'General',
        email_theme VARCHAR(40) NOT NULL DEFAULT 'launch-orange',
        subject VARCHAR(200) NOT NULL,
        badge_text VARCHAR(80) NOT NULL DEFAULT 'NEW FEATURE LAUNCH',
        headline VARCHAR(220) NOT NULL,
        message LONGTEXT NOT NULL,
        highlights_title VARCHAR(120) NOT NULL DEFAULT 'What is New on CS Corporation',
        highlights_text LONGTEXT NULL,
        cta_label VARCHAR(80) NOT NULL DEFAULT 'Explore Now',
        cta_url VARCHAR(500) NOT NULL DEFAULT 'https://cscorp.in',
        is_system TINYINT(1) NOT NULL DEFAULT 0,
        created_by VARCHAR(191) NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        KEY idx_ann_tpl_category (category),
        KEY idx_ann_tpl_updated (updated_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`
];

export const initMySQL = async () => {
    if (mysqlReady && pool) return true;
    if (initPromise) return initPromise;

    initPromise = (async () => {
        if (!isMySQLConfigured()) {
            lastMysqlError = 'MYSQL_DATABASE, MYSQL_USER, or MYSQL_PASSWORD not configured';
            console.warn('⚠️ Hostinger MySQL not configured — Users & KhataKit will fall back to MongoDB until MYSQL_* env vars are set.');
            return false;
        }

        const host = process.env.MYSQL_HOST || '127.0.0.1';
        const port = Number(process.env.MYSQL_PORT || 3306);
        const user = process.env.MYSQL_USER;
        const password = process.env.MYSQL_PASSWORD;
        const database = process.env.MYSQL_DATABASE;

        try {
            pool = mysql.createPool({
                host,
                port,
                user,
                password,
                database,
                waitForConnections: true,
                connectionLimit: 10,
                queueLimit: 0,
                decimalNumbers: true,
                charset: 'utf8mb4',
                connectTimeout: 10000
            });

            const conn = await pool.getConnection();
            try {
                await conn.ping();
                for (const ddl of SCHEMA_STATEMENTS) {
                    await conn.query(ddl);
                }
                // Ensure token_version column exists on pre-existing users tables (safe on both MySQL 8 and MariaDB)
                const [tvCols] = await conn.query("SHOW COLUMNS FROM users LIKE 'token_version'");
                if (!Array.isArray(tvCols) || tvCols.length === 0) {
                    await conn.query('ALTER TABLE users ADD COLUMN token_version INT NOT NULL DEFAULT 1 AFTER is_verified');
                }
                // Ensure unique member_id column exists on pre-existing users tables
                const [midCols] = await conn.query("SHOW COLUMNS FROM users LIKE 'member_id'");
                if (!Array.isArray(midCols) || midCols.length === 0) {
                    await conn.query('ALTER TABLE users ADD COLUMN member_id VARCHAR(32) NULL AFTER id');
                    try {
                        await conn.query('ALTER TABLE users ADD UNIQUE KEY uq_users_member_id (member_id)');
                    } catch {}
                }
                // Ensure otp_attempts column exists on pre-existing users tables (DB-backed OTP lockout)
                const [oaCols] = await conn.query("SHOW COLUMNS FROM users LIKE 'otp_attempts'");
                if (!Array.isArray(oaCols) || oaCols.length === 0) {
                    await conn.query('ALTER TABLE users ADD COLUMN otp_attempts INT NOT NULL DEFAULT 0 AFTER otp_expiry');
                }
                // Ensure store_products supports 'subscription' type & billing_cycle on pre-existing tables
                const [spTypeCols] = await conn.query("SHOW COLUMNS FROM store_products LIKE 'product_type'");
                if (Array.isArray(spTypeCols) && spTypeCols[0] && !String(spTypeCols[0].Type || '').includes('subscription')) {
                    await conn.query("ALTER TABLE store_products MODIFY COLUMN product_type ENUM('service', 'subscription', 'digital', 'physical') NOT NULL DEFAULT 'service'");
                }
                const [spBillingCols] = await conn.query("SHOW COLUMNS FROM store_products LIKE 'billing_cycle'");
                if (!Array.isArray(spBillingCols) || spBillingCols.length === 0) {
                    await conn.query('ALTER TABLE store_products ADD COLUMN billing_cycle VARCHAR(32) NULL AFTER product_type');
                }
                const [spVisCols] = await conn.query("SHOW COLUMNS FROM store_products LIKE 'visibility'");
                if (!Array.isArray(spVisCols) || spVisCols.length === 0) {
                    await conn.query("ALTER TABLE store_products ADD COLUMN visibility ENUM('active', 'coming_soon', 'hidden') NOT NULL DEFAULT 'active' AFTER is_active");
                    await conn.query("UPDATE store_products SET visibility = 'hidden' WHERE is_active = 0");
                }
                // Ensure KhataKit monthly payments support SIP / RD checklist items on pre-existing tables
                const [kkItemTypeCols] = await conn.query("SHOW COLUMNS FROM khatakit_monthly_payments LIKE 'item_type'");
                if (Array.isArray(kkItemTypeCols) && kkItemTypeCols[0] && !String(kkItemTypeCols[0].Type || '').includes("'sip'")) {
                    await conn.query("ALTER TABLE khatakit_monthly_payments MODIFY COLUMN item_type ENUM('emi', 'fixed', 'card_bill', 'sip') NOT NULL");
                }
                const [soBillingCols] = await conn.query("SHOW COLUMNS FROM store_orders LIKE 'billing_cycle'");
                if (!Array.isArray(soBillingCols) || soBillingCols.length === 0) {
                    await conn.query('ALTER TABLE store_orders ADD COLUMN billing_cycle VARCHAR(32) NULL AFTER product_type');
                }
            } finally {
                conn.release();
            }

            mysqlReady = true;
            lastMysqlError = null;
            console.log(`✅ Connected to Hostinger MySQL (${host}:${port}/${database}) & verified ${SCHEMA_STATEMENTS.length} tables.`);
            return true;
        } catch (err) {
            lastMysqlError = err.message;
            mysqlReady = false;
            if (pool) {
                try { await pool.end(); } catch {}
                pool = null;
            }
            console.error('❌ Hostinger MySQL connection failed:', err.message);
            return false;
        } finally {
            initPromise = null;
        }
    })();

    return initPromise;
};
