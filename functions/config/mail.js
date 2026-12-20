const nodemailer = require("nodemailer");

/**
 * Build the Gmail SMTP transporter.
 * @return {object} Nodemailer transporter.
 */
function getTransporter() {
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!user || !pass) {
    throw new Error("SMTP_USER or SMTP_PASS is missing in .env");
  }

  return nodemailer.createTransport({
    host: process.env.SMTP_HOST || "smtp.gmail.com",
    port: Number(process.env.SMTP_PORT || 587),
    secure: false,
    auth: {
      user,
      pass: pass.replace(/\s+/g, ""),
    },
  });
}

/**
 * Build the OTP email HTML.
 * @param {string} name Recipient name.
 * @param {string} otp One-time password.
 * @return {string} HTML email body.
 */
function buildOtpTemplate(name, otp) {
  const safeName = name || "there";

  return `
  <div style="margin:0;padding:0;background:#f4efe8;
    font-family:Georgia,serif;">
    <table width="100%" cellpadding="0" cellspacing="0"
      style="padding:32px 12px;">
      <tr>
        <td align="center">
          <table width="560" cellpadding="0" cellspacing="0"
            style="background:#fffdf9;border-radius:20px;overflow:hidden;
            box-shadow:0 12px 40px rgba(62,46,32,0.12);">
            <tr>
              <td style="background:#2f4a3c;padding:28px 36px;color:#f7f1e8;">
                <div style="letter-spacing:3px;font-size:12px;">WEIGHTGAIN</div>
                <div style="font-size:28px;margin-top:8px;">
                  Verify your email
                </div>
              </td>
            </tr>
            <tr>
              <td style="padding:36px;color:#3d342c;line-height:1.7;">
                <p style="margin:0 0 16px;font-size:18px;">
                  Hello ${safeName},
                </p>
                <p style="margin:0 0 24px;">
                  Welcome to Weightgain. Use this one-time code to confirm
                  your email and continue your journey.
                </p>
                <div style="text-align:center;margin:28px 0;">
                  <div style="display:inline-block;padding:16px 28px;
                    background:#f4efe8;border-radius:14px;letter-spacing:10px;
                    font-size:32px;color:#2f4a3c;font-weight:bold;">
                    ${otp}
                  </div>
                </div>
                <p style="margin:0 0 8px;">This code expires in 10 minutes.</p>
                <p style="margin:0;color:#7a6d62;font-size:14px;">
                  If you did not create a Weightgain account, you can ignore
                  this email.
                </p>
              </td>
            </tr>
            <tr>
              <td style="padding:18px 36px;background:#f7f1e8;color:#7a6d62;
                font-size:12px;text-align:center;">
                Weightgain · A calmer way to track your progress
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </div>`;
}

/**
 * Build the password reset email HTML.
 * @param {string} name Recipient name.
 * @param {string} otp One-time password.
 * @return {string} HTML email body.
 */
function buildResetTemplate(name, otp) {
  const safeName = name || "there";

  return `
  <div style="margin:0;padding:0;background:#f4efe8;
    font-family:Georgia,serif;">
    <table width="100%" cellpadding="0" cellspacing="0"
      style="padding:32px 12px;">
      <tr>
        <td align="center">
          <table width="560" cellpadding="0" cellspacing="0"
            style="background:#fffdf9;border-radius:20px;overflow:hidden;
            box-shadow:0 12px 40px rgba(62,46,32,0.12);">
            <tr>
              <td style="background:#2f4a3c;padding:28px 36px;color:#f7f1e8;">
                <div style="letter-spacing:3px;font-size:12px;">WEIGHTGAIN</div>
                <div style="font-size:28px;margin-top:8px;">
                  Reset your password
                </div>
              </td>
            </tr>
            <tr>
              <td style="padding:36px;color:#3d342c;line-height:1.7;">
                <p style="margin:0 0 16px;font-size:18px;">
                  Hello ${safeName},
                </p>
                <p style="margin:0 0 24px;">
                  We received a request to reset your Weightgain password.
                  Use this one-time code to choose a new password.
                </p>
                <div style="text-align:center;margin:28px 0;">
                  <div style="display:inline-block;padding:16px 28px;
                    background:#f4efe8;border-radius:14px;letter-spacing:10px;
                    font-size:32px;color:#2f4a3c;font-weight:bold;">
                    ${otp}
                  </div>
                </div>
                <p style="margin:0 0 8px;">This code expires in 10 minutes.</p>
                <p style="margin:0;color:#7a6d62;font-size:14px;">
                  If you did not ask to reset your password, you can ignore
                  this email.
                </p>
              </td>
            </tr>
            <tr>
              <td style="padding:18px 36px;background:#f7f1e8;color:#7a6d62;
                font-size:12px;text-align:center;">
                Weightgain · A calmer way to track your progress
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </div>`;
}

/**
 * Send an OTP email.
 * @param {object} options Mail options.
 * @param {string} options.to Recipient email.
 * @param {string} options.name Recipient name.
 * @param {string} options.otp One-time password.
 * @return {Promise<void>}
 */
async function sendOtpEmail({to, name, otp}) {
  const transporter = getTransporter();
  const fromName = process.env.SMTP_FROM_NAME || "Weightgain";
  const fromEmail = process.env.SMTP_USER;

  await transporter.sendMail({
    from: `"${fromName}" <${fromEmail}>`,
    to,
    subject: "Your Weightgain verification code",
    text: `Hello ${name || "there"}, your Weightgain OTP is ${otp}. ` +
      "It expires in 10 minutes.",
    html: buildOtpTemplate(name, otp),
  });
}

/**
 * Send a password reset OTP email.
 * @param {object} options Mail options.
 * @param {string} options.to Recipient email.
 * @param {string} options.name Recipient name.
 * @param {string} options.otp One-time password.
 * @return {Promise<void>}
 */
async function sendPasswordResetEmail({to, name, otp}) {
  const transporter = getTransporter();
  const fromName = process.env.SMTP_FROM_NAME || "Weightgain";
  const fromEmail = process.env.SMTP_USER;

  await transporter.sendMail({
    from: `"${fromName}" <${fromEmail}>`,
    to,
    subject: "Your Weightgain password reset code",
    text: `Hello ${name || "there"}, your Weightgain password reset OTP ` +
      `is ${otp}. It expires in 10 minutes.`,
    html: buildResetTemplate(name, otp),
  });
}

module.exports = {sendOtpEmail, sendPasswordResetEmail, getTransporter};
