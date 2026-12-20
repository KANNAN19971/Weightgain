const path = require("path");
const fs = require("fs");
const admin = require("firebase-admin");

/**
 * Build Firebase Admin credentials for local, Render, or Cloud Functions.
 * @return {?object} Credential config or null to use default credentials.
 */
function getCredential() {
  if (process.env.FIREBASE_SERVICE_ACCOUNT) {
    const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
    return admin.credential.cert(serviceAccount);
  }

  if (
    process.env.FIREBASE_PROJECT_ID &&
    process.env.FIREBASE_CLIENT_EMAIL &&
    process.env.FIREBASE_PRIVATE_KEY
  ) {
    return admin.credential.cert({
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, "\n"),
    });
  }

  const serviceAccountPath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH;
  if (serviceAccountPath) {
    const projectRoot = path.resolve(__dirname, "../..");
    const resolvedPath = path.resolve(projectRoot, serviceAccountPath);

    if (fs.existsSync(resolvedPath)) {
      return admin.credential.cert(resolvedPath);
    }
  }

  return null;
}

if (!admin.apps.length) {
  const credential = getCredential();

  if (credential) {
    admin.initializeApp({credential});
  } else {
    admin.initializeApp();
  }
}

const db = admin.firestore();
const auth = admin.auth();

module.exports = {admin, db, auth};
