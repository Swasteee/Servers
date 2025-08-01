const mongoose = require("mongoose");

const productSchema = new mongoose.Schema(
  {
    artisanId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    description: {
      type: String,
      required: true,
      maxlength: 2000,
    },
    images: {
      type: [String],
      validate: {
        validator: function (v) {
          return v.length <= 10; 
        },
        message: "Maximum 10 images allowed per product",
      },
    },
    price: {
      type: Number,
      required: true,
      min: [0, "Price cannot be negative"],
    },
    discountPrice: {
      type: Number,
      default: 0,
      min: [0, "Discount price cannot be negative"],
    },
    category: {
      type: String,
      required: true,
      enum: [
        "Textiles",
        "Pottery",
        "Jewelry",
        "Wood Crafts",
        "Metal Works",
        "Paintings",
        "Sculptures",
        "Home Decor",
        "Bags & Accessories",
        "Traditional Wear",
        "Other",
      ],
    },
    tags: [
      {
        type: String,
        lowercase: true,
        trim: true,
      },
    ],
    stock: {
      type: Number,
      required: true,
      min: [0, "Stock cannot be negative"],
      validate: {
        validator: Number.isInteger,
        message: "Stock must be a whole number",
      },
    },
    isFairTrade: {
      type: Boolean,
      default: false,
    },
    isEcoFriendly: {
      type: Boolean,
      default: false,
    },
    materials: [
      {
        type: String,
        trim: true,
      },
    ],
    dimensions: {
      length: { type: Number, min: 0 },
      width: { type: Number, min: 0 },
      height: { type: Number, min: 0 },
      weight: { type: Number, min: 0 },
      unit: { type: String, default: "cm", enum: ["cm", "inch", "m"] },
    },
    status: {
      type: String,
      enum: ["active", "inactive", "out_of_stock"],
      default: "active",
    },
    isApproved: {
      type: Boolean,
      default: false,
    },
    rejectionReason: {
      type: String,
      default: "",
    },
    views: {
      type: Number,
      default: 0,
    },
    sales: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);


productSchema.virtual("discountPercentage").get(function () {
  if (this.discountPrice > 0 && this.price > 0) {
    return Math.round(((this.price - this.discountPrice) / this.price) * 100);
  }
  return 0;
});


productSchema.virtual("effectivePrice").get(function () {
  return this.discountPrice > 0 ? this.discountPrice : this.price;
});


productSchema.virtual("stockStatus").get(function () {
  if (this.stock === 0) return "out_of_stock";
  if (this.stock <= 5) return "low_stock";
  return "in_stock";
});


productSchema.index({ artisanId: 1 });
productSchema.index({ category: 1 });
productSchema.index({ status: 1, isApproved: 1 });
productSchema.index({ title: "text", description: "text", tags: "text" });
productSchema.index({ price: 1 });
productSchema.index({ createdAt: -1 });
productSchema.index({ views: -1 });
productSchema.index({ sales: -1 });


productSchema.pre("save", function (next) {
  if (this.stock === 0 && this.status === "active") {
    this.status = "out_of_stock";
  } else if (this.stock > 0 && this.status === "out_of_stock") {
    this.status = "active";
  }
  next();
});

module.exports = mongoose.model("Product", productSchema);
