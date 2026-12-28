import express from 'express';
import { requireAuth } from '../middleware/auth.js';
import {
    listUserResumes,
    upsertUserResume,
    deleteUserResume
} from '../db/cvRepository.js';

const router = express.Router();

// All CV Builder cloud storage endpoints require a valid CSCORP session
router.use(requireAuth);

// GET /api/cv-builder/resumes — List all saved CVs for the logged-in user
router.get('/resumes', async (req, res) => {
    try {
        const resumes = await listUserResumes({
            userId: req.authUser.id,
            userEmail: req.authUser.email
        });
        return res.json({
            success: true,
            count: resumes.length,
            resumes
        });
    } catch (err) {
        console.error('CV Builder list error:', err.message);
        return res.status(500).json({
            success: false,
            message: 'Failed to load saved CVs from cloud.'
        });
    }
});

// PUT /api/cv-builder/resumes/:id — Create or update a single CV
router.put('/resumes/:id', async (req, res) => {
    try {
        const payload = req.body && typeof req.body === 'object' ? req.body : {};
        if (!payload.data || typeof payload.data !== 'object') {
            return res.status(400).json({
                success: false,
                message: 'Invalid CV data payload.'
            });
        }

        const saved = await upsertUserResume({
            userId: req.authUser.id,
            userEmail: req.authUser.email,
            record: {
                ...payload,
                id: req.params.id
            }
        });

        return res.json({
            success: true,
            resume: saved
        });
    } catch (err) {
        const status = err.statusCode || 500;
        console.error('CV Builder upsert error:', err.message);
        return res.status(status).json({
            success: false,
            message: err.statusCode ? err.message : 'Failed to save CV to cloud.'
        });
    }
});

// POST /api/cv-builder/resumes/sync — Bulk-sync local CVs into cloud account
router.post('/resumes/sync', async (req, res) => {
    try {
        const incoming = Array.isArray(req.body?.resumes) ? req.body.resumes.slice(0, 15) : [];
        for (const item of incoming) {
            if (item && typeof item === 'object' && item.data && typeof item.data === 'object') {
                try {
                    await upsertUserResume({
                        userId: req.authUser.id,
                        userEmail: req.authUser.email,
                        record: item
                    });
                } catch (innerErr) {
                    if (innerErr.statusCode === 400) break; // Respect max per-user cap
                }
            }
        }

        const resumes = await listUserResumes({
            userId: req.authUser.id,
            userEmail: req.authUser.email
        });

        return res.json({
            success: true,
            count: resumes.length,
            resumes
        });
    } catch (err) {
        console.error('CV Builder sync error:', err.message);
        return res.status(500).json({
            success: false,
            message: 'Failed to sync CVs with cloud.'
        });
    }
});

// DELETE /api/cv-builder/resumes/:id — Delete a CV owned by the user
router.delete('/resumes/:id', async (req, res) => {
    try {
        const deleted = await deleteUserResume({
            userId: req.authUser.id,
            userEmail: req.authUser.email,
            cvId: req.params.id
        });
        return res.json({
            success: true,
            deleted
        });
    } catch (err) {
        console.error('CV Builder delete error:', err.message);
        return res.status(500).json({
            success: false,
            message: 'Failed to delete CV from cloud.'
        });
    }
});

export default router;
