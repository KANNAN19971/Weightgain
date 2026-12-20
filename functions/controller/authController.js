const {auth, db} = require("../config/firebase");
const {sendOtpEmail, sendPasswordResetEmail} = require("../config/mail");
const {
  OTP_TTL_MS,
  RESEND_WAIT_MS,
  MAX_ATTEMPTS,
  generateOtp,
  hashOtp,
} = require("../utils/otp");

/**
 * Save a user record in Firestore.
 * @param {object} user Firebase Auth user record.
 * @param {object} extra Extra fields to merge.
 * @return {Promise<void>}
 */
async function saveUserToFirestore(user, extra) {
  await db.collection("users").doc(user.uid).set({
    uid: user.uid,
    email: user.email || null,
    mobileNumber: user.phoneNumber || null,
    name: user.displayName || "",
    updatedAt: new Date().toISOString(),
    ...extra,
  }, {merge: true});
}

/**
 * Check whether a value looks like an email address.
 * @param {*} email Candidate email value.
 * @return {boolean} True when the value contains @.
 */
function isValidEmail(email) {
  return typeof email === "string" && email.includes("@");
}

/**
 * Check whether a mobile number includes a country code.
 * @param {*} mobileNumber Candidate mobile number.
 * @return {boolean} True when the number starts with + and a country code.
 */
function isValidMobileNumber(mobileNumber) {
  return typeof mobileNumber === "string" &&
    /^\+[1-9]\d{7,14}$/.test(mobileNumber);
}

/**
 * Create a Firebase Auth user with email or mobile number.
 * @param {object} req Express request.
 * @param {object} res Express response.
 * @return {Promise<void>}
 */
async function signup(req, res) {
  try {
    const {email, mobileNumber, password, name} = req.body;
    const hasEmail = typeof email === "string" && email.trim() !== "";
    const hasMobile = typeof mobileNumber === "string" &&
      mobileNumber.trim() !== "";

    if (!hasEmail && !hasMobile) {
      return res.status(400).json({
        ok: false,
        message: "email or mobileNumber is required",
      });
    }

    if (hasEmail && !isValidEmail(email)) {
      return res.status(400).json({
        ok: false,
        message: "email must be a valid email address",
      });
    }

    if (hasMobile && !isValidMobileNumber(mobileNumber)) {
      return res.status(400).json({
        ok: false,
        message: "mobileNumber must include country code and start with +",
      });
    }

    if (hasEmail && (typeof password !== "string" || password.length < 6)) {
      return res.status(400).json({
        ok: false,
        message: "password is required for email signup",
      });
    }

    const userPayload = {
      displayName: name || "",
    };

    if (hasEmail) {
      userPayload.email = email;
      userPayload.password = password;
      userPayload.emailVerified = false;
    }

    if (hasMobile) {
      userPayload.phoneNumber = mobileNumber;
    }

    const user = await auth.createUser(userPayload);
    await saveUserToFirestore(user, {
      createdAt: new Date().toISOString(),
      emailVerified: false,
    });

    let otpSent = false;
    if (user.email) {
      try {
        await issueAndSendOtp(user);
        otpSent = true;
      } catch (mailError) {
        otpSent = false;
        console.error(mailError.message);
      }
    }

    const token = await auth.createCustomToken(user.uid);

    res.status(201).json({
      ok: true,
      data: {
        uid: user.uid,
        email: user.email || null,
        mobileNumber: user.phoneNumber || null,
        name: user.displayName || "",
        emailVerified: false,
        otpSent,
        token,
      },
    });
  } catch (error) {
    const duplicate =
      error.code === "auth/email-already-exists" ||
      error.code === "auth/phone-number-already-exists";
    const status = duplicate ? 409 : 500;

    res.status(status).json({
      ok: false,
      message: error.message,
    });
  }
}

/**
 * Sign in with email and password.
 * @param {object} req Express request.
 * @param {object} res Express response.
 * @return {Promise<void>}
 */
async function login(req, res) {
  try {
    const {email, password} = req.body;

    if (!isValidEmail(email) || typeof password !== "string" || !password) {
      return res.status(400).json({
        ok: false,
        message: "email and password are required",
      });
    }

    const apiKey = process.env.FIREBASE_API_KEY;

    if (!apiKey) {
      return res.status(500).json({
        ok: false,
        message: "FIREBASE_API_KEY is missing in .env",
      });
    }

    const response = await fetch(
        "https://identitytoolkit.googleapis.com/v1/accounts:" +
        `signInWithPassword?key=${apiKey}`,
        {
          method: "POST",
          headers: {"Content-Type": "application/json"},
          body: JSON.stringify({
            email,
            password,
            returnSecureToken: true,
          }),
        },
    );

    const result = await response.json();

    if (!response.ok) {
      return res.status(401).json({
        ok: false,
        message: (result.error && result.error.message) ||
          "Invalid email or password",
      });
    }

    const user = await auth.getUser(result.localId);
    await saveUserToFirestore(user, {
      lastLoginAt: new Date().toISOString(),
    });

    res.json({
      ok: true,
      data: {
        uid: user.uid,
        email: user.email,
        name: user.displayName || "",
        emailVerified: user.emailVerified,
        token: result.idToken,
        refreshToken: result.refreshToken,
      },
    });
  } catch (error) {
    res.status(500).json({
      ok: false,
      message: error.message,
    });
  }
}

/**
 * Create, store, and email a fresh OTP.
 * @param {object} user Firebase Auth user.
 * @return {Promise<void>}
 */
async function issueAndSendOtp(user) {
  const otp = generateOtp();
  const now = Date.now();

  await db.collection("emailOtps").doc(user.uid).set({
    uid: user.uid,
    email: user.email,
    otpHash: hashOtp(otp, user.uid),
    expiresAt: now + OTP_TTL_MS,
    lastSentAt: now,
    attempts: 0,
  });

  await sendOtpEmail({
    to: user.email,
    name: user.displayName || "",
    otp,
  });
}

/**
 * Find an Auth user by email.
 * @param {string} email User email.
 * @return {Promise<object>} Firebase Auth user.
 */
async function getUserByEmail(email) {
  return auth.getUserByEmail(email);
}

/**
 * Send an OTP to a signed-up email.
 * @param {object} req Express request.
 * @param {object} res Express response.
 * @return {Promise<void>}
 */
async function sendOtp(req, res) {
  try {
    const {email} = req.body;

    if (!isValidEmail(email)) {
      return res.status(400).json({
        ok: false,
        message: "email is required",
      });
    }

    const user = await getUserByEmail(email);

    if (user.emailVerified) {
      return res.status(400).json({
        ok: false,
        message: "Email is already verified",
      });
    }

    await issueAndSendOtp(user);

    res.json({
      ok: true,
      message: "OTP sent to email",
    });
  } catch (error) {
    const status = error.code === "auth/user-not-found" ? 404 : 500;
    res.status(status).json({
      ok: false,
      message: error.code === "auth/user-not-found" ?
        "No account found for this email" :
        error.message,
    });
  }
}

/**
 * Resend an OTP after the cooldown period.
 * @param {object} req Express request.
 * @param {object} res Express response.
 * @return {Promise<void>}
 */
async function resendOtp(req, res) {
  try {
    const {email} = req.body;

    if (!isValidEmail(email)) {
      return res.status(400).json({
        ok: false,
        message: "email is required",
      });
    }

    const user = await getUserByEmail(email);

    if (user.emailVerified) {
      return res.status(400).json({
        ok: false,
        message: "Email is already verified",
      });
    }

    const otpSnap = await db.collection("emailOtps").doc(user.uid).get();
    if (otpSnap.exists) {
      const lastSentAt = otpSnap.data().lastSentAt || 0;
      const waitMs = RESEND_WAIT_MS - (Date.now() - lastSentAt);

      if (waitMs > 0) {
        return res.status(429).json({
          ok: false,
          message: "Please wait before requesting another OTP",
          retryAfterSec: Math.ceil(waitMs / 1000),
        });
      }
    }

    await issueAndSendOtp(user);

    res.json({
      ok: true,
      message: "OTP resent to email",
    });
  } catch (error) {
    const status = error.code === "auth/user-not-found" ? 404 : 500;
    res.status(status).json({
      ok: false,
      message: error.code === "auth/user-not-found" ?
        "No account found for this email" :
        error.message,
    });
  }
}

/**
 * Verify an OTP and mark the email as verified.
 * @param {object} req Express request.
 * @param {object} res Express response.
 * @return {Promise<void>}
 */
async function verifyOtp(req, res) {
  try {
    const {email, otp} = req.body;

    if (!isValidEmail(email) || typeof otp !== "string" || !otp.trim()) {
      return res.status(400).json({
        ok: false,
        message: "email and otp are required",
      });
    }

    const user = await getUserByEmail(email);
    const otpRef = db.collection("emailOtps").doc(user.uid);
    const otpSnap = await otpRef.get();

    if (!otpSnap.exists) {
      return res.status(400).json({
        ok: false,
        message: "No OTP found. Request a new one",
      });
    }

    const otpData = otpSnap.data();

    if (Date.now() > otpData.expiresAt) {
      await otpRef.delete();
      return res.status(400).json({
        ok: false,
        message: "OTP expired. Request a new one",
      });
    }

    if ((otpData.attempts || 0) >= MAX_ATTEMPTS) {
      await otpRef.delete();
      return res.status(429).json({
        ok: false,
        message: "Too many invalid attempts. Request a new OTP",
      });
    }

    if (otpData.otpHash !== hashOtp(otp.trim(), user.uid)) {
      await otpRef.update({
        attempts: (otpData.attempts || 0) + 1,
      });
      return res.status(400).json({
        ok: false,
        message: "Invalid OTP",
      });
    }

    const updatedUser = await auth.updateUser(user.uid, {
      emailVerified: true,
    });
    await saveUserToFirestore(updatedUser, {
      emailVerified: true,
      emailVerifiedAt: new Date().toISOString(),
    });
    await otpRef.delete();

    res.json({
      ok: true,
      message: "Email verified",
      data: {
        uid: updatedUser.uid,
        email: updatedUser.email,
        emailVerified: true,
      },
    });
  } catch (error) {
    const status = error.code === "auth/user-not-found" ? 404 : 500;
    res.status(status).json({
      ok: false,
      message: error.code === "auth/user-not-found" ?
        "No account found for this email" :
        error.message,
    });
  }
}

/**
 * Create, store, and email a password reset OTP.
 * @param {object} user Firebase Auth user.
 * @return {Promise<void>}
 */
async function issueAndSendResetOtp(user) {
  const otp = generateOtp();
  const now = Date.now();

  await db.collection("passwordResetOtps").doc(user.uid).set({
    uid: user.uid,
    email: user.email,
    otpHash: hashOtp(otp, user.uid),
    expiresAt: now + OTP_TTL_MS,
    lastSentAt: now,
    attempts: 0,
  });

  await sendPasswordResetEmail({
    to: user.email,
    name: user.displayName || "",
    otp,
  });
}

/**
 * Send a forgot-password OTP to the account email.
 * @param {object} req Express request.
 * @param {object} res Express response.
 * @return {Promise<void>}
 */
async function forgotPassword(req, res) {
  try {
    const {email} = req.body;

    if (!isValidEmail(email)) {
      return res.status(400).json({
        ok: false,
        message: "email is required",
      });
    }

    const user = await getUserByEmail(email);

    if (!user.email) {
      return res.status(400).json({
        ok: false,
        message: "This account does not have an email address",
      });
    }

    const otpSnap = await db.collection("passwordResetOtps")
        .doc(user.uid).get();
    if (otpSnap.exists) {
      const lastSentAt = otpSnap.data().lastSentAt || 0;
      const waitMs = RESEND_WAIT_MS - (Date.now() - lastSentAt);

      if (waitMs > 0) {
        return res.status(429).json({
          ok: false,
          message: "Please wait before requesting another OTP",
          retryAfterSec: Math.ceil(waitMs / 1000),
        });
      }
    }

    await issueAndSendResetOtp(user);

    res.json({
      ok: true,
      message: "Password reset OTP sent to email",
    });
  } catch (error) {
    const status = error.code === "auth/user-not-found" ? 404 : 500;
    res.status(status).json({
      ok: false,
      message: error.code === "auth/user-not-found" ?
        "No account found for this email" :
        error.message,
    });
  }
}

/**
 * Verify the reset OTP and set a new password.
 * @param {object} req Express request.
 * @param {object} res Express response.
 * @return {Promise<void>}
 */
async function resetPassword(req, res) {
  try {
    const {email, otp, newPassword} = req.body;

    if (!isValidEmail(email) || typeof otp !== "string" || !otp.trim()) {
      return res.status(400).json({
        ok: false,
        message: "email and otp are required",
      });
    }

    if (typeof newPassword !== "string" || newPassword.length < 6) {
      return res.status(400).json({
        ok: false,
        message: "newPassword is required and must be at least 6 characters",
      });
    }

    const user = await getUserByEmail(email);
    const otpRef = db.collection("passwordResetOtps").doc(user.uid);
    const otpSnap = await otpRef.get();

    if (!otpSnap.exists) {
      return res.status(400).json({
        ok: false,
        message: "No OTP found. Request a new one",
      });
    }

    const otpData = otpSnap.data();

    if (Date.now() > otpData.expiresAt) {
      await otpRef.delete();
      return res.status(400).json({
        ok: false,
        message: "OTP expired. Request a new one",
      });
    }

    if ((otpData.attempts || 0) >= MAX_ATTEMPTS) {
      await otpRef.delete();
      return res.status(429).json({
        ok: false,
        message: "Too many invalid attempts. Request a new OTP",
      });
    }

    if (otpData.otpHash !== hashOtp(otp.trim(), user.uid)) {
      await otpRef.update({
        attempts: (otpData.attempts || 0) + 1,
      });
      return res.status(400).json({
        ok: false,
        message: "Invalid OTP",
      });
    }

    const updatedUser = await auth.updateUser(user.uid, {
      password: newPassword,
    });
    await saveUserToFirestore(updatedUser, {
      passwordUpdatedAt: new Date().toISOString(),
    });
    await otpRef.delete();

    res.json({
      ok: true,
      message: "Password reset successful",
      data: {
        uid: updatedUser.uid,
        email: updatedUser.email,
      },
    });
  } catch (error) {
    const status = error.code === "auth/user-not-found" ? 404 : 500;
    res.status(status).json({
      ok: false,
      message: error.code === "auth/user-not-found" ?
        "No account found for this email" :
        error.message,
    });
  }
}

module.exports = {
  signup,
  login,
  sendOtp,
  resendOtp,
  verifyOtp,
  forgotPassword,
  resetPassword,
};
