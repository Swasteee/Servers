const mongoose = require("mongoose");

const artisanProfileSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    shopName: { type: String, required: true },
    artisanStory: { type: String, required: true },
    location: { type: String, required: true },
    coverImage: { type: String, default: "" },
    specialty: { type: String, default: "" }, 
    socialLinks: {
      facebook: { type: String, default: "" },
      instagram: { type: String, default: "" },
      website: { type: String, default: "" },
    },
    isApproved: { type: Boolean, default: false },
    rejectionReason: { type: String, default: "" },
  },
  { timestamps: true }
);

module.exports = mongoose.model("ArtisanProfile", artisanProfileSchema);
