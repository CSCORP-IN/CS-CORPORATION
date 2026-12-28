import mongoose from 'mongoose';

const announcementTemplateSchema = new mongoose.Schema(
    {
        templateId: { type: String, required: true, unique: true, index: true },
        name: { type: String, required: true, trim: true },
        category: { type: String, default: 'General', trim: true },
        emailTheme: { type: String, default: 'launch-orange' },
        subject: { type: String, required: true, trim: true },
        badgeText: { type: String, default: 'NEW FEATURE LAUNCH' },
        headline: { type: String, required: true, trim: true },
        message: { type: String, required: true },
        highlightsTitle: { type: String, default: "What's New on CS Corporation" },
        highlightsText: { type: String, default: '' },
        ctaLabel: { type: String, default: 'Explore Now' },
        ctaUrl: { type: String, default: 'https://cscorp.in' },
        isSystem: { type: Boolean, default: false },
        createdBy: { type: String, default: 'system' }
    },
    { timestamps: true }
);

export default mongoose.models.AnnouncementTemplate ||
    mongoose.model('AnnouncementTemplate', announcementTemplateSchema);
