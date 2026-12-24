import mongoose from 'mongoose';

const storeSettingsSchema = new mongoose.Schema({
    settingKey: {
        type: String,
        required: true,
        unique: true,
        default: 'upi_config'
    },
    upiId: {
        type: String,
        trim: true,
        default: ''
    },
    payeeName: {
        type: String,
        trim: true,
        default: 'Chaudhary & Sons'
    },
    customQrUrl: {
        type: String,
        trim: true,
        default: ''
    },
    paymentInstructions: {
        type: String,
        trim: true,
        default: ''
    }
}, { timestamps: true });

storeSettingsSchema.set('toJSON', {
    transform: (doc, ret) => {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
    }
});

export default mongoose.model('StoreSettings', storeSettingsSchema);
