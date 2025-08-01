const mongoose = require("mongoose");

const orderSchema = new mongoose.Schema(
  {
    
    orderNumber: {
      type: String,
      unique: true,
      required: true,
    },

    
    buyerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    
    artisanId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    
    items: [
      {
        productId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Product",
          required: true,
        },
        title: { type: String, required: true },
        images: [String],
        quantity: { type: Number, required: true },
        price: { type: Number, required: true },
        discountPrice: { type: Number, default: 0 },
        subtotal: { type: Number, required: true },
      },
    ],

    
    subtotal: { type: Number, required: true },
    discountAmount: { type: Number, default: 0 },
    shippingCost: { type: Number, default: 100 },
    totalAmount: { type: Number, required: true },

    
    shippingAddress: {
      fullName: { type: String, required: true },
      phone: { type: String, required: true },
      address: { type: String, required: true },
      city: { type: String },
      state: { type: String },
      zipCode: { type: String },
      country: { type: String, default: "Nepal" },
    },

    
    status: {
      type: String,
      enum: [
        "pending",
        "confirmed",
        "processing",
        "shipped",
        "delivered",
        "cancelled",
        "refunded",
      ],
      default: "pending",
    },

    
    paymentStatus: {
      type: String,
      enum: ["pending", "paid", "failed", "refunded"],
      default: "pending",
    },
    paymentMethod: {
      type: String,
      enum: ["khalti", "esewa", "bank_transfer", "cash_on_delivery"],
      default: "khalti",
    },

    
    paymentDetails: {
      pidx: String, 
      transaction_id: String, 
      tidx: String, 
      amount: Number, 
      mobile: String, 
      status: String, 
      purchase_order_id: String, 
    },

    
    orderDate: { type: Date, default: Date.now },
    estimatedDelivery: { type: Date },
    deliveredAt: { type: Date },

    
    buyerNotes: { type: String },
    artisanNotes: { type: String },

    
    trackingNumber: { type: String },
  },
  {
    timestamps: true,
  }
);


orderSchema.index({ buyerId: 1 });
orderSchema.index({ artisanId: 1 });
orderSchema.index({ orderNumber: 1 });
orderSchema.index({ status: 1 });
orderSchema.index({ paymentStatus: 1 });
orderSchema.index({ orderDate: -1 });
orderSchema.index({ "paymentDetails.pidx": 1 });

module.exports = mongoose.model("Order", orderSchema);
