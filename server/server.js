import express from 'express';
import cors from 'cors';
import { existsSync, mkdirSync } from 'fs';
import path from 'path';
import multer from 'multer';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import dns from 'dns';
import bcrypt from 'bcryptjs';
import Article from './models/Article.js';
import User from './models/User.js';
import Enquiry from './models/Enquiry.js';
import ThankYouWish from './models/ThankYouWish.js';
import khatakitRoutes from './routes/khatakitRoutes.js';
import cslockerRoutes from './routes/cslockerRoutes.js';
import { sendOTPEmail, sendPasswordResetOTPEmail, sendContactEmail, sendEnquiryEmail } from './utils/emailService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '.env') });
dotenv.config();

// Ensure reliable Atlas DNS resolution
try {
    dns.setServers(['8.8.8.8', '1.1.1.1']);
} catch (e) {}

const CLIENT_DIST_DIR = path.resolve(__dirname, '..', 'client', 'dist');
const CLIENT_INDEX_HTML = path.join(CLIENT_DIST_DIR, 'index.html');

const isBrowserNavigation = (req) =>
    req.method === 'GET' &&
    !req.headers['x-user-id'] &&
    typeof req.headers.accept === 'string' &&
    req.headers.accept.includes('text/html') &&
    !req.headers.accept.startsWith('application/json');

const app = express();
app.set('trust proxy', 1);

const PORT = process.env.PORT || 5000;
const MONGODB_URI = process.env.MONGODB_URI;

// Dynamic CORS configuration supporting Netlify, custom domains, and local dev
const allowedOrigins = process.env.FRONTEND_URL
    ? process.env.FRONTEND_URL.split(',').map(url => url.trim().replace(/\/$/, ''))
    : [];

const corsOptions = {
    origin: (origin, callback) => {
        // Allow requests with no origin (like mobile apps, curl, server-to-server)
        if (!origin) return callback(null, true);

        // Allow localhost development origins
        if (origin.startsWith('http://localhost:') || origin.startsWith('http://127.0.0.1:')) {
            return callback(null, true);
        }

        // Allow any *.netlify.app origin, explicitly configured FRONTEND_URL, or fallback
        if (
            origin.endsWith('.netlify.app') ||
            allowedOrigins.includes(origin) ||
            allowedOrigins.includes('*') ||
            allowedOrigins.length === 0
        ) {
            return callback(null, true);
        }

        return callback(null, true);
    },
    credentials: true,
    methods: ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'X-User-Id']
};
app.use(cors(corsOptions));
app.use(express.json());

// Health check and status endpoints for deployment & uptime monitoring
app.get(['/health', '/api/health'], (req, res) => {
    res.status(200).json({
        status: 'ok',
        service: 'Chaudhary & Sons API',
        uptime: process.uptime(),
        timestamp: new Date().toISOString()
    });
});

// Serve built React SPA assets when running as a unified full-stack app
if (existsSync(CLIENT_DIST_DIR)) {
    app.use(express.static(CLIENT_DIST_DIR));
}

// Preserve JSON status on '/' for API/health checks, while serving React SPA for browsers
app.get('/', (req, res) => {
    if (existsSync(CLIENT_INDEX_HTML) && isBrowserNavigation(req)) {
        return res.sendFile(CLIENT_INDEX_HTML);
    }
    return res.status(200).json({
        status: 'ok',
        service: 'Chaudhary & Sons API',
        uptime: process.uptime(),
        timestamp: new Date().toISOString()
    });
});

// Prevent browser page navigations to SPA routes from colliding with legacy non-/api aliases
app.use((req, res, next) => {
    if (
        existsSync(CLIENT_INDEX_HTML) &&
        isBrowserNavigation(req) &&
        ['/thankyou', '/khatakit', '/cslocker'].includes(req.path)
    ) {
        return res.sendFile(CLIENT_INDEX_HTML);
    }
    return next();
});

// Logging middleware
app.use((req, res, next) => {
    const start = Date.now();
    res.on('finish', () => {
        const duration = Date.now() - start;
        console.log(`${new Date().toISOString()} - ${req.method} ${req.url} [${res.statusCode}] - ${duration}ms`);
        if (req.method === 'POST' || req.method === 'PUT') {
            const safeBody = { ...req.body };
            if (safeBody.password) safeBody.password = '****';
            console.log('Body:', safeBody);
        }
    });
    next();
});

// MongoDB Connection
const effectiveMongoUri = (MONGODB_URI && MONGODB_URI !== 'your_mongodb_connection_string')
    ? MONGODB_URI
    : 'mongodb://127.0.0.1:27017/chaudharyconnect';

mongoose.connect(effectiveMongoUri, { serverSelectionTimeoutMS: 5000 })
    .then(async () => {
        console.log(`✅ Connected to MongoDB (${MONGODB_URI ? 'Configured URI' : 'Local 127.0.0.1:27017'})`);
        try {
            // Clean up any empty string or null usernames in User collection so sparse unique index never collides
            try {
                await User.updateMany(
                    { username: { $in: ['', null] } },
                    { $unset: { username: 1 } }
                );
            } catch (cleanupErr) {
                console.error('User username index cleanup notice:', cleanupErr.message);
            }

            let targetUser = await User.findOne({
                $or: [
                    { email: /^bkankit32(@|$)/i },
                    { username: /^bkankit32$/i }
                ]
            });
            if (targetUser) {
                let needsSave = false;
                if (!targetUser.password) {
                    targetUser.password = '123456';
                    needsSave = true;
                }
                if (!targetUser.isVerified) {
                    targetUser.isVerified = true;
                    needsSave = true;
                }
                if (targetUser.status !== 'active') {
                    targetUser.status = 'active';
                    needsSave = true;
                }
                if (!targetUser.username) {
                    targetUser.username = 'bkankit32';
                    needsSave = true;
                }
                if (needsSave) {
                    await targetUser.save();
                }
                console.log(`✅ Admin account verified: ${targetUser.email} (username: ${targetUser.username})`);
            } else {
                targetUser = await User.create({
                    firstName: 'Ankit',
                    lastName: 'Chaudhary',
                    email: 'bkankit32@gmail.com',
                    username: 'bkankit32',
                    password: '123456',
                    role: 'admin',
                    status: 'active',
                    isVerified: true
                });
                console.log(`✅ Account ready for bkankit32 (${targetUser.email}) with password 123456`);
            }
        } catch (err) {
            console.error('Account password reset check error:', err.message);
        }
    })
    .catch(err => {
        console.warn('⚠️ MongoDB Connection Notice:', err.message);
        console.warn('Set MONGODB_URI in server/.env for MongoDB Atlas or start local mongod on 127.0.0.1:27017.');
    });

// Create uploads directory if it doesn't exist
const UPLOADS_DIR = path.join(__dirname, 'uploads');
const IMAGES_DIR = path.join(UPLOADS_DIR, 'images');
const CV_DIR = path.join(UPLOADS_DIR, 'CV');

if (!existsSync(IMAGES_DIR)) {
    mkdirSync(IMAGES_DIR, { recursive: true });
}
if (!existsSync(CV_DIR)) {
    mkdirSync(CV_DIR, { recursive: true });
}

// Serve static files from uploads folder
app.use('/uploads', express.static(UPLOADS_DIR));

// Configure Multer Storage
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, IMAGES_DIR);
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, uniqueSuffix + path.extname(file.originalname));
    }
});

const upload = multer({ storage: storage });

// Routes

// Signup (Initiates OTP Verification)
app.post('/api/signup', async (req, res) => {
    const { firstName, lastName, email, password, phone } = req.body;

    try {
        const existingUser = await User.findOne({ email });
        if (existingUser) {
            if (existingUser.isVerified) {
                return res.status(400).json({ success: false, message: 'An account with this email already exists. Please sign in.' });
            } else {
                // If user registered earlier but never verified OTP, generate a fresh OTP and resend
                const otp = Math.floor(100000 + Math.random() * 900000).toString();
                existingUser.otp = otp;
                existingUser.otpExpiry = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes
                if (firstName) existingUser.firstName = firstName;
                if (lastName) existingUser.lastName = lastName;
                if (password) existingUser.password = password;
                if (phone) existingUser.phone = phone;
                await existingUser.save();

                await sendOTPEmail(email, otp, firstName || existingUser.firstName);

                return res.status(200).json({
                    success: true,
                    requireOtp: true,
                    email: existingUser.email,
                    message: 'Account exists but is unverified. A fresh 6-digit OTP has been sent to your email.'
                });
            }
        }

        // Generate 6-digit OTP
        const otp = Math.floor(100000 + Math.random() * 900000).toString();
        const otpExpiry = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

        const newUser = await User.create({
            firstName,
            lastName,
            email,
            password,
            phone,
            role: 'user',
            isVerified: false,
            otp,
            otpExpiry
        });

        await sendOTPEmail(email, otp, firstName);

        res.status(201).json({
            success: true,
            requireOtp: true,
            email: newUser.email,
            message: 'Registration initiated! Please enter the 6-digit OTP sent to your email.'
        });
    } catch (error) {
        console.error('Signup error:', error);
        res.status(500).json({ success: false, message: 'Server error during signup', error: error.message });
    }
});

// Verify OTP
app.post('/api/verify-otp', async (req, res) => {
    const { email, otp } = req.body;

    try {
        const user = await User.findOne({ email });
        if (!user) {
            return res.status(404).json({ success: false, message: 'User not found. Please register first.' });
        }

        if (user.isVerified) {
            return res.status(400).json({ success: false, message: 'Account is already verified. Please sign in.' });
        }

        if (user.otp !== otp || (user.otpExpiry && user.otpExpiry < Date.now())) {
            return res.status(400).json({ success: false, message: 'Invalid or expired OTP code. Please try again or resend OTP.' });
        }

        // Mark user as verified
        user.isVerified = true;
        user.otp = undefined;
        user.otpExpiry = undefined;
        await user.save();

        res.json({
            success: true,
            message: 'Email successfully verified! Welcome aboard.',
            user: {
                firstName: user.firstName,
                lastName: user.lastName,
                email: user.email,
                role: user.role,
                enabledModules: user.enabledModules || [],
                hasChosenPreferences: Boolean(user.hasChosenPreferences)
            }
        });
    } catch (error) {
        console.error('Verify OTP error:', error);
        res.status(500).json({ success: false, message: 'Server error during OTP verification', error: error.message });
    }
});

// Resend OTP
app.post('/api/resend-otp', async (req, res) => {
    const { email } = req.body;

    try {
        const user = await User.findOne({ email });
        if (!user) {
            return res.status(404).json({ success: false, message: 'User not found.' });
        }

        if (user.isVerified) {
            return res.status(400).json({ success: false, message: 'Account is already verified.' });
        }

        // Generate a new 6-digit OTP
        const otp = Math.floor(100000 + Math.random() * 900000).toString();
        user.otp = otp;
        user.otpExpiry = new Date(Date.now() + 10 * 60 * 1000);
        await user.save();

        await sendOTPEmail(email, otp, user.firstName);

        res.json({ success: true, message: 'A fresh 6-digit OTP has been sent to your email.' });
    } catch (error) {
        console.error('Resend OTP error:', error);
        res.status(500).json({ success: false, message: 'Server error during OTP resend', error: error.message });
    }
});

// ==========================================
// FORGOT PASSWORD (3-STEP OTP VERIFICATION FLOW)
// ==========================================

// Step 1: Request Password Reset OTP (Only if user exists in MongoDB)
app.post('/api/forgot-password', async (req, res) => {
    const { email } = req.body;
    const cleanInput = (email || '').trim().toLowerCase();

    if (!cleanInput) {
        return res.status(400).json({ success: false, message: 'Please enter your registered email address.' });
    }

    try {
        const escaped = cleanInput.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const user = await User.findOne({
            $or: [
                { email: cleanInput },
                { username: cleanInput },
                { email: { $regex: new RegExp(`^${escaped}$`, 'i') } }
            ]
        });

        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'No account found with this email address in our database.'
            });
        }

        // Generate 6-digit Password Reset OTP valid for 10 minutes
        const otp = Math.floor(100000 + Math.random() * 900000).toString();
        user.otp = otp;
        user.otpExpiry = new Date(Date.now() + 10 * 60 * 1000);
        await user.save();

        await sendPasswordResetOTPEmail(user.email, otp, user.firstName || user.username || 'User');

        return res.json({
            success: true,
            email: user.email,
            message: `A 6-digit password reset OTP has been sent to ${user.email}.`
        });
    } catch (error) {
        console.error('Forgot password OTP error:', error);
        return res.status(500).json({
            success: false,
            message: 'Server error while sending password reset OTP.',
            error: error.message
        });
    }
});

// Step 2: Verify Password Reset OTP before allowing new password entry
app.post('/api/verify-reset-otp', async (req, res) => {
    const { email, otp } = req.body;
    const cleanEmail = (email || '').trim().toLowerCase();
    const cleanOtp = (otp || '').trim();

    if (!cleanEmail || !cleanOtp) {
        return res.status(400).json({ success: false, message: 'Email and 6-digit OTP are required.' });
    }

    try {
        const user = await User.findOne({ email: cleanEmail });
        if (!user) {
            return res.status(404).json({ success: false, message: 'Account not found.' });
        }

        if (!user.otp || user.otp !== cleanOtp || (user.otpExpiry && user.otpExpiry < Date.now())) {
            return res.status(400).json({
                success: false,
                message: 'Invalid or expired OTP code. Please check your email or request a new OTP.'
            });
        }

        return res.json({
            success: true,
            email: user.email,
            message: 'OTP verified! You can now set your new password.'
        });
    } catch (error) {
        console.error('Verify reset OTP error:', error);
        return res.status(500).json({
            success: false,
            message: 'Server error while verifying OTP.',
            error: error.message
        });
    }
});

// Step 3: Set New Password after OTP Verification
app.post('/api/reset-password', async (req, res) => {
    const { email, otp, newPassword } = req.body;
    const cleanEmail = (email || '').trim().toLowerCase();
    const cleanOtp = (otp || '').trim();

    if (!cleanEmail || !cleanOtp || !newPassword) {
        return res.status(400).json({ success: false, message: 'Email, verified OTP, and new password are required.' });
    }

    if (String(newPassword).length < 6) {
        return res.status(400).json({ success: false, message: 'Password must be at least 6 characters long.' });
    }

    try {
        const user = await User.findOne({ email: cleanEmail });
        if (!user) {
            return res.status(404).json({ success: false, message: 'Account not found.' });
        }

        if (!user.otp || user.otp !== cleanOtp || (user.otpExpiry && user.otpExpiry < Date.now())) {
            return res.status(400).json({
                success: false,
                message: 'Your OTP session has expired or is invalid. Please request a new OTP.'
            });
        }

        // Update password (pre-save hook automatically hashes with bcrypt)
        user.password = newPassword;
        user.isVerified = true;
        user.otp = undefined;
        user.otpExpiry = undefined;
        await user.save();

        return res.json({
            success: true,
            message: 'Password updated successfully! You can now sign in with your new password.'
        });
    } catch (error) {
        console.error('Reset password error:', error);
        return res.status(500).json({
            success: false,
            message: 'Server error while resetting password.',
            error: error.message
        });
    }
});

// Login
app.post('/api/login', async (req, res) => {
    const { username, password } = req.body;
    try {
        const cleanInput = (username || '').trim().toLowerCase();
        const escaped = cleanInput.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        // Find user by email, username, or email prefix before @
        const user = await User.findOne({
            $or: [
                { email: cleanInput },
                { username: cleanInput },
                { email: { $regex: new RegExp(`^${escaped}@`, 'i') } }
            ]
        });

        if (user && (await user.matchPassword(password))) {
            // Check if user account is verified (admin accounts or verified users)
            if (user.role !== 'admin' && user.isVerified === false) {
                // Generate and send new OTP
                const otp = Math.floor(100000 + Math.random() * 900000).toString();
                user.otp = otp;
                user.otpExpiry = new Date(Date.now() + 10 * 60 * 1000);
                await user.save();
                await sendOTPEmail(user.email, otp, user.firstName);

                return res.status(401).json({
                    success: false,
                    requireOtp: true,
                    email: user.email,
                    message: 'Your account is not verified yet. A new OTP has been sent to your email.'
                });
            }

            return res.json({
                success: true,
                user: {
                    firstName: user.firstName || 'Admin',
                    lastName: user.lastName || 'User',
                    email: user.email,
                    role: user.role,
                    enabledModules: user.enabledModules || [],
                    hasChosenPreferences: Boolean(user.hasChosenPreferences)
                }
            });
        }

        res.status(401).json({ success: false, message: 'Invalid username/email or password' });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
});

// Get Articles
app.get('/api/articles', async (req, res) => {
    try {
        const articles = await Article.find().sort({ createdAt: -1 });
        res.json(articles); // Schema toJSON handles mapping _id to id
    } catch (error) {
        res.status(500).json({ message: 'Error fetching articles' });
    }
});

// Create Article
app.post('/api/articles', async (req, res) => {
    try {
        const newArticle = await Article.create({
            ...req.body,
            status: 'pending'
        });
        res.status(201).json(newArticle);
    } catch (error) {
        res.status(500).json({ message: 'Error creating article' });
    }
});

// Update Article
app.put('/api/articles/:id', async (req, res) => {
    const { id } = req.params;
    try {
        // Check if id is valid MongoDB ObjectId
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ message: 'Invalid article ID' });
        }
        await Article.findByIdAndUpdate(id, req.body);
        res.json({ message: 'Article updated' });
    } catch (error) {
        res.status(500).json({ message: 'Error updating article' });
    }
});

// Approve Article (Admin Action)
app.patch('/api/articles/:id/approve', async (req, res) => {
    const { id } = req.params;
    try {
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ success: false, message: 'Invalid article ID' });
        }
        const updatedArticle = await Article.findByIdAndUpdate(
            id, 
            { status: 'approved' }, 
            { new: true }
        );
        if (!updatedArticle) {
            return res.status(404).json({ success: false, message: 'Article not found' });
        }
        res.json({ success: true, message: 'Article successfully approved and published!', article: updatedArticle });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error approving article', error: error.message });
    }
});

// Update Article Status (Admin Action: approve / reject / pending)
app.patch('/api/articles/:id/status', async (req, res) => {
    const { id } = req.params;
    const { status } = req.body;
    if (!['pending', 'approved', 'rejected'].includes(status)) {
        return res.status(400).json({ success: false, message: 'Invalid status. Must be pending, approved, or rejected.' });
    }
    try {
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ success: false, message: 'Invalid article ID' });
        }
        const updatedArticle = await Article.findByIdAndUpdate(id, { status }, { new: true });
        res.json({ success: true, message: `Article status updated to ${status}`, article: updatedArticle });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error updating article status', error: error.message });
    }
});

// Delete Article
app.delete('/api/articles/:id', async (req, res) => {
    const { id } = req.params;
    try {
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ message: 'Invalid article ID' });
        }
        await Article.findByIdAndDelete(id);
        res.json({ message: 'Article deleted' });
    } catch (error) {
        res.status(500).json({ message: 'Error deleting article' });
    }
});

// User Management Routes

// Get all users (Admin only role check could be here, but using basic route for now)
app.get('/api/users', async (req, res) => {
    try {
        const users = await User.find({}, '-password'); // Exclude passwords
        res.json(users);
    } catch (error) {
        res.status(500).json({ message: 'Error fetching users', error: error.message });
    }
});

// Create User (Admin)
app.post('/api/users', async (req, res) => {
    const { firstName, lastName, email, username, password, phone, role } = req.body;
    try {
        const cleanEmail = (email || '').trim().toLowerCase();
        const cleanUsername = (username || '').trim().toLowerCase();

        if (!cleanEmail) {
            return res.status(400).json({ message: 'Email address is required' });
        }

        const orConditions = [{ email: cleanEmail }];
        if (cleanUsername) {
            orConditions.push({ username: cleanUsername });
        }
        const existing = await User.findOne({ $or: orConditions });
        if (existing) {
            return res.status(400).json({
                message: existing.email === cleanEmail
                    ? 'A user with this email address already exists'
                    : 'This username is already taken by another account'
            });
        }

        const userData = {
            firstName: (firstName || '').trim(),
            lastName: (lastName || '').trim(),
            email: cleanEmail,
            phone: (phone || '').trim(),
            role: role || 'user',
            status: 'active',
            isVerified: true
        };
        if (cleanUsername) {
            userData.username = cleanUsername;
        }
        if (password && password.trim()) {
            userData.password = password.trim();
        } else {
            userData.password = '123456';
        }

        const newUser = await User.create(userData);
        const safeUser = newUser.toJSON ? newUser.toJSON() : newUser.toObject();
        delete safeUser.password;
        res.status(201).json(safeUser);
    } catch (error) {
        if (error.code === 11000) {
            const field = Object.keys(error.keyPattern || {})[0] || 'field';
            return res.status(400).json({ message: `A user with this ${field} already exists.` });
        }
        res.status(500).json({ message: error.message || 'Error creating user', error: error.message });
    }
});

// Update User (Admin)
app.put('/api/users/:id', async (req, res) => {
    const { id } = req.params;
    const reqData = { ...req.body };
    try {
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ message: 'Invalid user ID' });
        }

        const existingUser = await User.findById(id);
        if (!existingUser) {
            return res.status(404).json({ message: 'User not found' });
        }

        const updateOps = { $set: {} };
        const unsetOps = {};

        if (reqData.firstName !== undefined) updateOps.$set.firstName = String(reqData.firstName).trim();
        if (reqData.lastName !== undefined) updateOps.$set.lastName = String(reqData.lastName).trim();
        if (reqData.phone !== undefined) updateOps.$set.phone = String(reqData.phone).trim();
        if (reqData.role !== undefined) updateOps.$set.role = reqData.role;
        if (reqData.status !== undefined) updateOps.$set.status = reqData.status;
        if (reqData.designation !== undefined) updateOps.$set.designation = reqData.designation;

        // Email validation & uniqueness check
        if (reqData.email !== undefined) {
            const cleanEmail = String(reqData.email).trim().toLowerCase();
            if (!cleanEmail) {
                return res.status(400).json({ message: 'Email address cannot be empty' });
            }
            const duplicateEmail = await User.findOne({ email: cleanEmail, _id: { $ne: id } });
            if (duplicateEmail) {
                return res.status(400).json({ message: 'Email address is already in use by another user' });
            }
            updateOps.$set.email = cleanEmail;
        }

        // Username handling: if provided and not empty, check uniqueness; if blank, unset it so sparse index doesn't conflict
        if (reqData.username !== undefined) {
            const cleanUsername = String(reqData.username).trim().toLowerCase();
            if (cleanUsername) {
                const duplicateUsername = await User.findOne({ username: cleanUsername, _id: { $ne: id } });
                if (duplicateUsername) {
                    return res.status(400).json({ message: 'Username is already taken by another user' });
                }
                updateOps.$set.username = cleanUsername;
            } else {
                // Remove username field so sparse index avoids duplicate empty string errors
                unsetOps.username = 1;
            }
        }

        // Password hashing
        if (reqData.password && String(reqData.password).trim()) {
            const salt = await bcrypt.genSalt(10);
            updateOps.$set.password = await bcrypt.hash(String(reqData.password).trim(), salt);
        }

        if (Object.keys(unsetOps).length > 0) {
            updateOps.$unset = unsetOps;
        }

        const updatedUser = await User.findByIdAndUpdate(id, updateOps, { new: true, runValidators: true }).select('-password');
        res.json(updatedUser);
    } catch (error) {
        if (error.code === 11000) {
            const field = Object.keys(error.keyPattern || {})[0] || 'field';
            return res.status(400).json({ message: `A user with this ${field} already exists.` });
        }
        res.status(500).json({ message: error.message || 'Error updating user', error: error.message });
    }
});

// Delete user
app.delete('/api/users/:id', async (req, res) => {
    const { id } = req.params;
    try {
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ message: 'Invalid user ID' });
        }
        await User.findByIdAndDelete(id);
        res.json({ message: 'User deleted successfully' });
    } catch (error) {
        res.status(500).json({ message: 'Error deleting user', error: error.message });
    }
});

// ==========================================
// USER SELF-SERVICE PROFILE & ACTIVITY ROUTES
// ==========================================

// Get Current User Profile, Submitted Articles, and Purchases
app.get('/api/user/profile', async (req, res) => {
    const { email } = req.query;
    if (!email) {
        return res.status(400).json({ success: false, message: 'User email is required' });
    }

    try {
        const user = await User.findOne({ email }).select('-password -otp -otpExpiry');
        if (!user) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }

        // Fetch articles submitted by this user (by authorEmail or author name)
        const userArticles = await Article.find({
            $or: [
                { authorEmail: user.email },
                { author: `${user.firstName || ''} ${user.lastName || ''}`.trim() }
            ]
        }).sort({ createdAt: -1 });

        // Fetch purchases / enrolled courses (from Enquiries collection)
        const userPurchases = await Enquiry.find({ email: user.email }).sort({ createdAt: -1 });

        res.json({
            success: true,
            user,
            articles: userArticles,
            purchases: userPurchases,
            stats: {
                totalArticles: userArticles.length,
                publishedArticles: userArticles.filter(a => a.status === 'approved').length,
                pendingArticles: userArticles.filter(a => a.status === 'pending').length,
                totalPurchases: userPurchases.length
            }
        });
    } catch (error) {
        console.error('Error fetching user profile:', error);
        res.status(500).json({ success: false, message: 'Error loading user profile', error: error.message });
    }
});

// Update User Workspace Module Preferences
app.put('/api/user/preferences', async (req, res) => {
    const { email, enabledModules } = req.body;
    if (!email) {
        return res.status(400).json({ success: false, message: 'User email is required' });
    }

    try {
        const cleanModules = Array.isArray(enabledModules)
            ? enabledModules.filter(m => ['khatakit', 'cslocker', 'hub'].includes(m))
            : [];

        const updatedUser = await User.findOneAndUpdate(
            { email },
            {
                enabledModules: cleanModules,
                hasChosenPreferences: true
            },
            { new: true }
        ).select('-password -otp -otpExpiry');

        if (!updatedUser) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }

        res.json({
            success: true,
            message: 'Workspace preferences updated successfully!',
            user: {
                firstName: updatedUser.firstName,
                lastName: updatedUser.lastName,
                email: updatedUser.email,
                role: updatedUser.role,
                enabledModules: updatedUser.enabledModules || [],
                hasChosenPreferences: true
            }
        });
    } catch (error) {
        console.error('Error updating user preferences:', error);
        res.status(500).json({ success: false, message: 'Error updating preferences', error: error.message });
    }
});

// Update User Profile Information
app.put('/api/user/profile', async (req, res) => {
    const { email, firstName, lastName, phone, designation, bio, socialLinks } = req.body;
    if (!email) {
        return res.status(400).json({ success: false, message: 'User email is required' });
    }

    try {
        const updatedUser = await User.findOneAndUpdate(
            { email },
            { 
                firstName, 
                lastName, 
                phone, 
                designation, 
                bio, 
                socialLinks: socialLinks || {} 
            },
            { new: true }
        ).select('-password -otp -otpExpiry');

        if (!updatedUser) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }

        res.json({ success: true, message: 'Profile updated successfully!', user: updatedUser });
    } catch (error) {
        console.error('Error updating user profile:', error);
        res.status(500).json({ success: false, message: 'Error updating profile', error: error.message });
    }
});

// Change User Password
app.put('/api/user/change-password', async (req, res) => {
    const { email, currentPassword, newPassword } = req.body;
    if (!email || !currentPassword || !newPassword) {
        return res.status(400).json({ success: false, message: 'All password fields are required' });
    }

    if (newPassword.length < 6) {
        return res.status(400).json({ success: false, message: 'New password must be at least 6 characters long' });
    }

    try {
        const user = await User.findOne({ email });
        if (!user) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }

        const isMatch = await user.matchPassword(currentPassword);
        if (!isMatch) {
            return res.status(400).json({ success: false, message: 'Current password is incorrect' });
        }

        user.password = newPassword;
        await user.save(); // Pre-save hook hashes with bcrypt automatically

        res.json({ success: true, message: 'Password changed successfully! Please use your new password next time.' });
    } catch (error) {
        console.error('Error changing password:', error);
        res.status(500).json({ success: false, message: 'Error changing password', error: error.message });
    }
});

// Contact Form Route (Connect with us & general inquiries)
app.post('/api/contact', async (req, res) => {
    try {
        const { name, email, phone, subject, message } = req.body;
        if (!name || !email || !message) {
            return res.status(400).json({ 
                success: false, 
                message: 'Name, email, and message are required.' 
            });
        }

        const formattedSubject = subject || 'General Portal Connect';
        let savedId = null;

        // Persist message in MongoDB if connected
        if (mongoose.connection.readyState === 1) {
            try {
                const savedEnquiry = await Enquiry.create({
                    name: name.trim(),
                    email: email.trim().toLowerCase(),
                    phone: phone ? phone.trim() : undefined,
                    selectedItem: formattedSubject,
                    itemType: 'contact',
                    message: message.trim()
                });
                savedId = savedEnquiry._id;
            } catch (dbErr) {
                console.error('Database write error (Enquiry.create):', dbErr.message);
            }
        }

        // Trigger email dispatch to admin@cscorp.in and auto-confirmation to user
        sendContactEmail({
            name: name.trim(),
            email: email.trim(),
            phone: phone ? phone.trim() : undefined,
            subject: formattedSubject,
            message: message.trim()
        }).catch(err => console.error('Background contact email error:', err));

        res.status(200).json({
            success: true,
            message: 'Your message has been sent successfully! Our team will contact you soon.',
            id: savedId
        });
    } catch (error) {
        console.error('Contact submission error:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Server error while sending message. Please try again later.' 
        });
    }
});

// Course Enquiry Routes
app.post('/api/enquiries', async (req, res) => {
    try {
        const { name, email, phone, selectedItem, itemType, message } = req.body;
        if (!name || !email || !selectedItem) {
            return res.status(400).json({ success: false, message: 'Name, email, and course selection are required.' });
        }

        let newEnquiry = null;
        if (mongoose.connection.readyState === 1) {
            try {
                newEnquiry = await Enquiry.create({
                    name: name.trim(),
                    email: email.trim().toLowerCase(),
                    phone: phone ? phone.trim() : undefined,
                    selectedItem,
                    itemType: itemType || 'module',
                    message: message ? message.trim() : undefined
                });
            } catch (dbErr) {
                console.error('Database write error (Enquiry.create):', dbErr.message);
            }
        }

        // Send email notification to admin & student
        sendEnquiryEmail({
            name: name.trim(),
            email: email.trim(),
            phone: phone ? phone.trim() : undefined,
            selectedItem,
            itemType: itemType || 'module',
            message: message ? message.trim() : undefined
        }).catch(err => console.error('Background enquiry email error:', err));

        res.status(201).json({ 
            success: true, 
            enquiry: newEnquiry, 
            message: 'Enquiry submitted successfully!' 
        });
    } catch (error) {
        console.error('Enquiry submission error:', error);
        res.status(500).json({ success: false, message: 'Server error while submitting enquiry.' });
    }
});

app.get('/api/enquiries', async (req, res) => {
    try {
        const enquiries = await Enquiry.find().sort({ createdAt: -1 });
        res.json(enquiries);
    } catch (error) {
        res.status(500).json({ message: 'Error fetching enquiries' });
    }
});

app.put('/api/enquiries/:id', async (req, res) => {
    const { id } = req.params;
    try {
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ message: 'Invalid enquiry ID' });
        }
        const updated = await Enquiry.findByIdAndUpdate(id, req.body, { new: true });
        res.json(updated);
    } catch (error) {
        res.status(500).json({ message: 'Error updating enquiry' });
    }
});

app.delete('/api/enquiries/:id', async (req, res) => {
    const { id } = req.params;
    try {
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ message: 'Invalid enquiry ID' });
        }
        await Enquiry.findByIdAndDelete(id);
        res.json({ message: 'Enquiry deleted' });
    } catch (error) {
        res.status(500).json({ message: 'Error deleting enquiry' });
    }
});

// Image Upload Endpoint
app.post('/api/upload', upload.single('image'), (req, res) => {
    if (!req.file) {
        return res.status(400).json({ success: false, message: 'No file uploaded' });
    }
    // Respect explicit SERVER_URL or construct from request proxy headers
    const serverBase = process.env.SERVER_URL
        ? process.env.SERVER_URL.replace(/\/$/, '')
        : `${req.protocol}://${req.get('host')}`;
    const imageUrl = `${serverBase}/uploads/images/${req.file.filename}`;
    res.json({ success: true, url: imageUrl });
});

// ==========================================================
// BIRTHDAY THANK YOU API & CELEBRATION PORTAL (/thankyou)
// ==========================================================
const THANK_YOU_MESSAGES = {
    friends: {
        id: "friends",
        tabLabel: "Dosti 🍻",
        label: "🍻 Yaaron Ke Group Ke Liye (Cool & Fun)",
        text: `Bas ek notification check karne gaya tha, aur yahan inbox me pyaar ka toofan aaya hua hai! 🌪️❤️\n\nBirthday wishes, bezzati bhare stickers aur warm messages ke liye dil se shukriya sabhi ko! 🎉\n\nP.S. Cake to main akele kha gaya, par party ka venue decide karne ke liye meeting kal rakhte hain! 🍻🥳`
    },
    stats: {
        id: "stats",
        tabLabel: "Tech & Funky 📊",
        label: "📊 Tech & Funky Stats Style",
        text: `📊 TODAY'S BIRTHDAY REPORT:\n• Wishes received: 100% Pure Love ❤️\n• Smile level: Maxed out 😄\n• Age: +1 (Wisdom level still buffering... ⏳🧠)\n\nThank you everyone for making my day super special with your lovely wishes and calls! Aap sab rock karte ho! 🥂🎂✨`
    },
    shayari: {
        id: "shayari",
        tabLabel: "Shayari 🎭",
        label: "🎭 Filmy / Shayari Style",
        text: `"Alfaaz kam pad gaye shukriya kehne ko,\nItna pyaar diya aap sab ne mere is khaas din ko." 💖\n\nSaal me ek din aata hai, par aap sab ke messages ne ise hamesha ke liye yaadgar bana diya! Dil ki gehraiyon se thank you so much dosto! 🙌🎈`
    },
    family: {
        id: "family",
        tabLabel: "Family 🙏",
        label: "🙏 Family & Relatives (Warm & Respectful)",
        text: `Aap sab ki pyaari wishes, duayein aur aashirwad ne mera janamdin sach me bohot khaas bana diya hai! 🙏✨\n\nItne sundar shabdon aur pyaar ke liye aap sabhi ka tahe dil se shukriya. Hamesha aise hi apna aashirwad banaye rakhein! 🌸❤️`
    },
    office: {
        id: "office",
        tabLabel: "Office 💼",
        label: "💼 Office / Formal Colleague Group",
        text: `Thank you everyone for the warm and wonderful birthday wishes! 🌟\n\nWorking with such an amazing team makes every year even more special. Truly grateful for your kind words and support! ☕🎉`
    }
};

let thankYouReactions = {
    love: 142,
    cake: 98,
    cheers: 120,
    fire: 86,
    crown: 74
};

// In-memory fallback wishes (populated only when users submit wishes)
let inMemoryThankYouWishes = [];

// Helper to get wishes
async function getThankYouWishes() {
    if (mongoose.connection.readyState === 1) {
        try {
            const dbWishes = await ThankYouWish.find().sort({ createdAt: -1 }).limit(50);
            return dbWishes || [];
        } catch (e) {
            console.error('Error fetching wishes from MongoDB:', e.message);
        }
    }
    return inMemoryThankYouWishes;
}

// 1. GET /api/thankyou & /thankyou (Full Data Endpoint)
app.get(['/api/thankyou', '/thankyou'], async (req, res) => {
    const wantsJson = req.xhr || (req.headers.accept && req.headers.accept.includes('application/json')) || req.path.startsWith('/api/');
    
    const wishes = await getThankYouWishes();
    const data = {
        success: true,
        brand: "Chaudhary & Sons (CS Corp)",
        celebrant: "Ankit Chaudhary",
        title: "A Big THANK YOU from Ankit Chaudhary! 🎉 | CS Corp Birthday Special",
        tagline: "OFFICIAL BIRTHDAY THANKS • ANKIT CHAUDHARY",
        hero: {
            title: "Ankit Chaudhary Ki Taraf Se Dil Se Thank You! ❤️",
            subtitle: "Aap sabke messages, phone calls, warm blessings aur stickers ne mere is birthday ko bohot khaas aur memorable bana diya! ✨",
            signature: "Ankit Chaudhary ⭐"
        },
        stats: {
            lovePercent: 100,
            sweetCalories: 999,
            happinessLevel: 100,
            partyMode: "Active 🍻"
        },
        messages: THANK_YOU_MESSAGES,
        reactions: thankYouReactions,
        wishes: wishes
    };

    if (wantsJson) {
        return res.json(data);
    }

    // Direct browser hit: if FRONTEND_URL configured, redirect to frontend /thankyou
    if (process.env.FRONTEND_URL) {
        const primaryFrontend = process.env.FRONTEND_URL.split(',')[0].trim().replace(/\/$/, '');
        return res.redirect(`${primaryFrontend}/thankyou`);
    }
    return res.json(data);
});

// 2. POST /api/thankyou/react (Increment reactions)
app.post(['/api/thankyou/react', '/thankyou/react'], (req, res) => {
    const { reaction } = req.body;
    if (reaction && thankYouReactions[reaction] !== undefined) {
        thankYouReactions[reaction] += 1;
        return res.json({
            success: true,
            reaction,
            count: thankYouReactions[reaction],
            reactions: thankYouReactions
        });
    }
    return res.status(400).json({ success: false, message: 'Invalid reaction type. Valid types: love, cake, cheers, fire, crown' });
});

// 3. POST /api/thankyou/wish (Post wish)
app.post(['/api/thankyou/wish', '/thankyou/wish'], async (req, res) => {
    const { name, message } = req.body;
    if (!message || !message.trim()) {
        return res.status(400).json({ success: false, message: 'Wish message is required.' });
    }

    const avatars = ['🎉', '✨', '🕶️', '👑', '🎂', '🥳', '🌟', '🥂', '💖'];
    const randomAvatar = avatars[Math.floor(Math.random() * avatars.length)];

    let newWish = {
        id: 'w_' + Date.now(),
        name: (name && name.trim()) ? name.trim() : 'Dost',
        message: message.trim(),
        avatar: randomAvatar,
        createdAt: new Date()
    };

    if (mongoose.connection.readyState === 1) {
        try {
            const saved = await ThankYouWish.create({
                name: newWish.name,
                message: newWish.message,
                avatar: newWish.avatar
            });
            newWish = saved;
        } catch (dbErr) {
            console.error('Error saving wish to MongoDB:', dbErr.message);
            inMemoryThankYouWishes.unshift(newWish);
        }
    } else {
        inMemoryThankYouWishes.unshift(newWish);
    }

    return res.status(201).json({
        success: true,
        wish: newWish,
        message: 'Wish added successfully! 🎉'
    });
});

// 4. GET /api/thankyou/wishes
app.get(['/api/thankyou/wishes', '/thankyou/wishes'], async (req, res) => {
    const wishes = await getThankYouWishes();
    res.json({ success: true, wishes });
});

// ==========================================================
// KHATAKIT EXPENSE & EMI MANAGER API (/khatakit & /api/khatakit)
// ==========================================================
app.use(['/api/khatakit', '/khatakit'], khatakitRoutes);

// ==========================================================
// CS LOCKER CENTRALIZED DOCUMENT MANAGEMENT API (/cslocker & /api/cslocker)
// ==========================================================
app.use(['/api/cslocker', '/cslocker'], cslockerRoutes);

// ==========================================================
// SPA FALLBACK (Serve React index.html for client-side routes)
// ==========================================================
app.use((req, res, next) => {
    if (
        req.method === 'GET' &&
        !req.path.startsWith('/api') &&
        !req.path.startsWith('/uploads') &&
        existsSync(CLIENT_INDEX_HTML)
    ) {
        return res.sendFile(CLIENT_INDEX_HTML);
    }
    return next();
});

app.listen(PORT, () => {
    console.log(`✅ Server successfully started and running on port ${PORT}`);
    if (process.env.SERVER_URL) {
        console.log(`🌐 Public API URL: ${process.env.SERVER_URL}`);
    }
});

