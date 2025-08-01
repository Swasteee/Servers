const express = require("express");
const router = express.Router();
const auth = require("../controllers/authController");
const { authenticateToken } = require("../middleware/auth");
const upload = require("../middleware/upload");


router.post("/register", upload.single("avatar"), auth.registerUser);
router.post("/verify", auth.verifyOTP);
router.post("/login", auth.loginUser);
router.post("/forgot-password", auth.sendForgotPasswordOTP);
router.post("/reset-password", auth.resetPassword);
router.put(
  "/update-profile",
  authenticateToken,
  upload.single("avatar"),
  auth.updateProfile
);
router.get("/profile", authenticateToken, auth.getUserProfile);


router.get(
  "/admin/users",
  authenticateToken,
  require("../middleware/auth").authorizeRole("admin"),
  auth.getAllUsers
);

module.exports = router;
