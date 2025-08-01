const mongoose = require("mongoose");


console.log("OTP_EXPIRY from environment:", process.env.OTP_EXPIRY);
console.log("OTP_EXPIRY type:", typeof process.env.OTP_EXPIRY);


const OTP_EXPIRY_SECONDS = parseInt(process.env.OTP_EXPIRY, 10) || 900; 
console.log("Using OTP_EXPIRY_SECONDS:", OTP_EXPIRY_SECONDS);

const otpSchema = new mongoose.Schema({
  email: { type: String, required: true },
  otp: { type: String, required: true },
  purpose: {
    type: String,
    enum: ["verification", "password_reset"],
    required: true,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
  expiresAt: {
    type: Date,
    default: function () {
      return new Date(Date.now() + OTP_EXPIRY_SECONDS * 1000);
    },
  },
});


otpSchema.index({ email: 1, purpose: 1 }, { unique: true });


otpSchema.methods.isExpired = function () {
  return this.expiresAt < new Date();
};

const OTP = mongoose.model("OTP", otpSchema);


OTP.collection
  .getIndexes()
  .then((indexes) => {
    
  })
  .catch((err) => {
    
  });

module.exports = OTP;
