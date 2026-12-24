import mongoose from 'mongoose';

const storeOrderSchema = new mongoose.Schema({
    orderNumber: {
        type: String,
        required: true,
        unique: true,
        trim: true
    },
    userId: {
        type: String,
        required: true,
        index: true
    },
    userEmail: {
        type: String,
        required: true,
        lowercase: true,
        trim: true,
        index: true
    },
    userName: {
        type: String,
        trim: true,
        default: ''
    },
    userPhone: {
        type: String,
        trim: true,
        default: ''
    },
    customerNote: {
        type: String,
        trim: true,
        default: ''
    },
    productId: {
        type: String,
        required: true
    },
    productTitle: {
        type: String,
        required: true
    },
    productImage: {
        type: String,
        default: ''
    },
    productType: {
        type: String,
        default: 'service'
    },
    billingCycle: {
        type: String,
        default: null
    },
    unitPrice: {
        type: Number,
        required: true,
        min: 0
    },
    quantity: {
        type: Number,
        required: true,
        min: 1,
        default: 1
    },
    totalAmount: {
        type: Number,
        required: true,
        min: 0
    },
    status: {
        type: String,
        enum: ['requested', 'accepted', 'rejected', 'payment_submitted', 'paid', 'fulfilled', 'cancelled'],
        default: 'requested',
        index: true
    },
    adminNote: {
        type: String,
        trim: true,
        default: ''
    },
    paymentProvider: {
        type: String,
        default: null
    },
    paymentUtr: {
        type: String,
        trim: true,
        default: ''
    },
    paymentProofUrl: {
        type: String,
        trim: true,
        default: ''
    },
    paymentStatus: {
        type: String,
        enum: ['unpaid', 'submitted', 'verified', 'rejected'],
        default: 'unpaid'
    },
    paymentSubmittedAt: {
        type: Date,
        default: null
    },
    paidAt: {
        type: Date,
        default: null
    },
    fulfillmentLink: {
        type: String,
        trim: true,
        default: ''
    },
    fulfillmentNote: {
        type: String,
        trim: true,
        default: ''
    },
    fulfilledAt: {
        type: Date,
        default: null
    }
}, { timestamps: true });

storeOrderSchema.set('toJSON', {
    transform: (doc, ret) => {
        ret.id = ret._id.toString();
        delete ret.__v;
    }
});

export default mongoose.model('StoreOrder', storeOrderSchema);
