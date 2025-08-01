
exports.getAllUsers = async (req, res) => {
  try {
    const { page = 1, limit = 20, role, search } = req.query;
    const query = {};
    if (role) query.role = role;
    if (search) {
      query.$or = [
        { fullName: { $regex: search, $options: "i" } },
        { email: { $regex: search, $options: "i" } },
        { phone: { $regex: search, $options: "i" } },
      ];
    }
    const users = await User.find(query)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));
    const total = await User.countDocuments(query);
    res.json({
      users,
      totalUsers: total,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      hasNext: page < Math.ceil(total / limit),
      hasPrev: page > 1,
    });
  } catch (err) {
    res
      .status(500)
      .json({ message: "Failed to retrieve users", error: err.message });
  }
};
const User = require("../models/User");
const OTP = require("../models/Otp");
const sendEmail = require("../utils/sendEmail");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const fs = require("fs");
const path = require("path");

const generateToken = (id, role) =>
  jwt.sign({ id, role }, process.env.JWT_SECRET, { expiresIn: "7d" });

const generateOTP = () => Math.floor(1000 + Math.random() * 9000).toString();


exports.registerUser = async (req, res) => {
  console.log("Registering user with data:", req.body);
  console.log("Uploaded file:", req.file);
  const { fullName, email, password, phone, address, role } = req.body;

  try {
    const exists = await User.findOne({ email });
    if (exists)
      return res.status(400).json({ message: "Email already in use" });

    const hashedPassword = await bcrypt.hash(password, 10);
    const otp = generateOTP();

    const avatar = req.file ? req.file.filename : "";

    
    const user = await User.create({
      fullName,
      email,
      password: hashedPassword,
      phone,
      address,
      role: role || "buyer", 
      isVerified: false,
      avatar,
    });

    
    const otpResult = await OTP.findOneAndUpdate(
      { email, purpose: "verification" },
      {
        email,
        otp,
        purpose: "verification",
        createdAt: new Date(), 
        expiresAt: new Date(
          Date.now() + parseInt(process.env.OTP_EXPIRY, 10) * 1000
        ),
      },
      { upsert: true, new: true }
    );

    console.log(
      `OTP created for ${email}: ${otp} with expiry in ${process.env.OTP_EXPIRY} seconds`
    );
    console.log(`OTP document:`, otpResult);

    await sendEmail(
      email,
      "FairCircle OTP Verification",
      `Welcome to FairCircle! Your verification OTP is: ${otp}\n\nThis OTP will expire in ${
        process.env.OTP_EXPIRY / 60
      } minutes.`
    );

    res.status(201).json({
      message:
        "Registration successful. Please verify your email with the OTP sent.",
      userId: user._id,
    });
  } catch (err) {
    res
      .status(500)
      .json({ message: "Registration failed", error: err.message });
  }
};


exports.verifyOTP = async (req, res) => {
  const { email, otp } = req.body;

  try {
    
    const user = await User.findOne({ email });
    if (!user) return res.status(404).json({ message: "User not found" });

    
    if (user.isVerified)
      return res.status(400).json({ message: "User already verified" });

    
    const otpDoc = await OTP.findOne({ email, purpose: "verification" });
    console.log(`Verifying OTP for ${email}: found OTP document:`, otpDoc);

    if (!otpDoc) {
      console.log(
        `No OTP document found for ${email} with purpose "verification"`
      );
      return res.status(400).json({ message: "OTP expired or not found" });
    }

    
    console.log(`OTP expires at: ${otpDoc.expiresAt}`);
    console.log(`Current time: ${new Date()}`);
    console.log(`Is expired: ${otpDoc.isExpired()}`);

    
    if (otpDoc.isExpired()) {
      console.log(`OTP for ${email} has expired`);
      return res
        .status(400)
        .json({ message: "OTP has expired, please request a new one" });
    }

    
    if (otpDoc.otp !== otp) {
      console.log(
        `Invalid OTP provided for ${email}: expected ${otpDoc.otp}, got ${otp}`
      );
      return res.status(400).json({ message: "Invalid OTP" });
    }

    
    user.isVerified = true;
    await user.save();

    
    await OTP.deleteOne({ _id: otpDoc._id });

    
    const token = generateToken(user._id, user.role);

    res.json({
      message: "Account verified successfully. You can now login.",
      token,
      user: {
        _id: user._id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        avatar: user.avatar,
      },
    });
  } catch (err) {
    res
      .status(500)
      .json({ message: "OTP verification failed", error: err.message });
  }
};


exports.loginUser = async (req, res) => {
  const { email, password } = req.body;

  try {
    const user = await User.findOne({ email });
    if (!user || !user.isVerified)
      return res.status(403).json({ message: "Verify your account first" });

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch)
      return res.status(401).json({ message: "Incorrect credentials" });

    const token = generateToken(user._id, user.role);
    res.json({
      _id: user._id,
      fullName: user.fullName,
      email: user.email,
      role: user.role,
      avatar: user.avatar,
      token,
    });
  } catch (err) {
    res.status(500).json({ message: "Login failed", error: err.message });
  }
};


exports.sendForgotPasswordOTP = async (req, res) => {
  const { email } = req.body;

  try {
    
    const user = await User.findOne({ email });
    if (!user) return res.status(404).json({ message: "User not found" });
    if (!user.isVerified)
      return res
        .status(400)
        .json({ message: "Please verify your account first" });

    
    const otp = generateOTP();
    const otpDoc = await OTP.findOneAndUpdate(
      { email, purpose: "password_reset" },
      {
        email,
        otp,
        purpose: "password_reset",
        createdAt: new Date(), 
        expiresAt: new Date(
          Date.now() + parseInt(process.env.OTP_EXPIRY, 10) * 1000
        ),
      },
      { upsert: true, new: true }
    );

    console.log(`Password reset OTP created for ${email}: ${otp}`);
    console.log(`OTP will expire at: ${otpDoc.expiresAt}`);

    await sendEmail(
      email,
      "FairCircle Password Reset",
      `Your password reset OTP is: ${otp}\n\nThis OTP will expire in ${
        process.env.OTP_EXPIRY / 60
      } minutes.`
    );

    res.json({ message: "Password reset OTP sent to your email." });
  } catch (err) {
    res.status(500).json({ message: "Failed to send OTP", error: err.message });
  }
};


exports.resetPassword = async (req, res) => {
  const { email, otp, newPassword } = req.body;

  try {
    
    const user = await User.findOne({ email });
    if (!user) return res.status(404).json({ message: "User not found" });

    
    const otpDoc = await OTP.findOne({ email, purpose: "password_reset" });

    if (!otpDoc) {
      console.log(`No password reset OTP found for ${email}`);
      return res.status(400).json({ message: "OTP expired or not found" });
    }

    console.log(
      `Password reset OTP found for ${email}, expires at: ${otpDoc.expiresAt}`
    );

    
    if (otpDoc.isExpired()) {
      console.log(`Password reset OTP for ${email} has expired`);
      return res
        .status(400)
        .json({ message: "OTP has expired, please request a new one" });
    }

    
    if (otpDoc.otp !== otp) {
      console.log(`Invalid password reset OTP for ${email}`);
      return res.status(400).json({ message: "Invalid OTP" });
    }

    
    user.password = await bcrypt.hash(newPassword, 10);
    await user.save();

    
    await OTP.deleteOne({ _id: otpDoc._id });

    res.json({
      message:
        "Password reset successful. You can now login with your new password.",
    });
  } catch (err) {
    res
      .status(500)
      .json({ message: "Failed to reset password", error: err.message });
  }
};


exports.updateProfile = async (req, res) => {
  const { fullName, phone, address } = req.body;
  const userId = req.user._id;

  try {
    const user = await User.findById(userId);

    if (req.file) {
      if (user.avatar && fs.existsSync(path.join("public", user.avatar))) {
        fs.unlinkSync(path.join("public", user.avatar));
      }
      user.avatar = req.file.filename;
    }

    user.fullName = fullName || user.fullName;
    user.phone = phone || user.phone;
    user.address = address || user.address;

    await user.save();

    res.json({
      message: "Profile updated",
      user: { ...user._doc, password: undefined },
    });
  } catch (err) {
    res.status(500).json({ message: "Update failed", error: err.message });
  }
};

exports.getUserProfile = async (req, res) => {
  const userId = req.user._id;

  try {
    const user = await User.findById(userId).select("-password");
    if (!user) return res.status(404).json({ message: "User not found" });

    
    let artisanProfile = null;
    if (user.role === "artisan") {
      const ArtisanProfile = require("../models/ArtisanProfile");
      artisanProfile = await ArtisanProfile.findOne({ userId: user._id });
    }

    res.json({
      user,
      artisanProfile,
    });
  } catch (err) {
    res
      .status(500)
      .json({ message: "Failed to fetch profile", error: err.message });
  }
};
