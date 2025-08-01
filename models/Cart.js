const mongoose = require("mongoose");

const cartSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
    unique: true,
  },
  items: [
    {
      productId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Product",
        required: true,
      },
      quantity: {
        type: Number,
        required: true,
        min: 1,
      },
      price: {
        type: Number,
        required: true,
      },
      discountPrice: {
        type: Number,
        default: 0,
      },
      addedAt: {
        type: Date,
        default: Date.now,
      },
    },
  ],
  totalItems: {
    type: Number,
    default: 0,
  },
  totalPrice: {
    type: Number,
    default: 0,
  },
  totalDiscountPrice: {
    type: Number,
    default: 0,
  },
},
{
  timestamps: true,
});


cartSchema.index({ userId: 1 });
cartSchema.index({ "items.productId": 1 });

module.exports = mongoose.model("Cart", cartSchema);
