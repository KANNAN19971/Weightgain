const express = require("express");
const {
  signup,
  login,
  sendOtp,
  resendOtp,
  verifyOtp,
  forgotPassword,
  resetPassword,
} = require("../controller/authController");

const router = new express.Router();

router.post("/signup", signup);
router.post("/login", login);
router.post("/send-otp", sendOtp);
router.post("/resend-otp", resendOtp);
router.post("/verify-otp", verifyOtp);
router.post("/forgot-password", forgotPassword);
router.post("/reset-password", resetPassword);

module.exports = router;
