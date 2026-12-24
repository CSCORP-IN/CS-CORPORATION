import mongoose from 'mongoose';

const storeProductSchema = new mongoose.Schema({
    title: {
        type: String,
        required: true,
        trim: true
    },
    slug: {
        type: String,
        required: true,
        unique: true,
        trim: true
    },
    description: {
        type: String,
        required: true,
        trim: true
    },
    category: {
        type: String,
        trim: true,
        default: 'Digital Services'
    },
    productType: {
        type: String,
        enum: ['service', 'subscription', 'digital', 'physical'],
        default: 'service'
    },
    billingCycle: {
        type: String,
        enum: ['month', 'hour', 'year', null],
        default: null
    },
    deliveryTimeline: {
        type: String,
        trim: true,
        default: '24-48 Hours'
    },
    price: {
        type: Number,
        required: true,
        min: 0
    },
    originalPrice: {
        type: Number,
        default: null
    },
    imageUrl: {
        type: String,
        trim: true,
        default: ''
    },
    stockQty: {
        type: Number,
        default: -1
    },
    isActive: {
        type: Boolean,
        default: true
    },
    visibility: {
        type: String,
        enum: ['active', 'coming_soon', 'hidden'],
        default: 'active'
    },
    createdBy: {
        type: String,
        trim: true,
        default: ''
    }
}, { timestamps: true });

storeProductSchema.set('toJSON', {
    transform: (doc, ret) => {
        ret.id = ret._id.toString();
        delete ret.__v;
    }
});

export default mongoose.model('StoreProduct', storeProductSchema);
