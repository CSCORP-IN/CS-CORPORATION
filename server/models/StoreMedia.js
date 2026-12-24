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
    data: {
        type: Buffer,
        required: true
    }
}, { timestamps: true });

export default mongoose.model('StoreMedia', storeMediaSchema);
