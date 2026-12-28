import mongoose from 'mongoose';

const cvResumeSchema = new mongoose.Schema(
    {
        cvId: { type: String, required: true, index: true },
        userId: { type: String, required: true, index: true },
        userEmail: { type: String, required: true, lowercase: true, trim: true, index: true },
        title: { type: String, default: 'Untitled CV' },
        templateId: { type: String, default: 'cscorp-signature' },
        accentColor: { type: String, default: null },
        fontOverride: { type: String, default: 'default' },
        density: { type: String, default: 'balanced' },
        hiddenSections: { type: [String], default: [] },
        data: { type: mongoose.Schema.Types.Mixed, required: true }
    },
    { timestamps: true }
);

cvResumeSchema.index({ userEmail: 1, cvId: 1 }, { unique: true });

export default mongoose.models.CVResume || mongoose.model('CVResume', cvResumeSchema);
