import mongoose from 'mongoose';

const storeMediaSchema = new mongoose.Schema({
    mimeType: {
        type: String,
        required: true
    },
    originalName: {
        type: String,
        default: ''
    },
    visibility: {
        type: String,
        enum: ['public', 'private'],
        default: 'public',
        index: true
    },
    ownerUserId: {
        type: String,
        default: ''
    },
    ownerEmail: {
        type: String,
        lowercase: true,
        trim: true,
        default: ''
    },
    orderId: {
        type: String,
        default: ''
    },
    data: {
        type: Buffer,
        required: true
    }
}, { timestamps: true });

export default mongoose.model('StoreMedia', storeMediaSchema);
