const crypto = require("crypto");

const OTP_TTL_MS = 10 * 60 * 1000;
const RESEND_WAIT_MS = 60 * 1000;
const MAX_ATTEMPTS = 5;

/**
 * Create a 6-digit OTP.
 * @return {string} OTP value.
 */
function generateOtp() {
  return String(crypto.randomInt(100000, 1000000));
}

/**
 * Hash an OTP for storage.
 * @param {string} otp Plain OTP.
 * @param {string} uid User id.
 * @return {string} SHA-256 hash.
 */
function hashOtp(otp, uid) {
  return crypto.createHash("sha256").update(otp + uid).digest("hex");
}

module.exports = {
  OTP_TTL_MS,
  RESEND_WAIT_MS,
  MAX_ATTEMPTS,
  generateOtp,
  hashOtp,
};
