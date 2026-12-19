const {auth} = require("../config/firebase");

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
    }

    if (hasMobile) {
      userPayload.phoneNumber = mobileNumber;
    }

    const user = await auth.createUser(userPayload);
    const token = await auth.createCustomToken(user.uid);

    res.status(201).json({
      ok: true,
      data: {
        uid: user.uid,
        email: user.email || null,
        mobileNumber: user.phoneNumber || null,
        name: user.displayName || "",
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

    res.json({
      ok: true,
      data: {
        uid: user.uid,
        email: user.email,
        name: user.displayName || "",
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

module.exports = {signup, login};
