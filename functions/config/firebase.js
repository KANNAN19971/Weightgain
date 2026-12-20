const path = require("path");
const fs = require("fs");
const {initializeApp, cert, getApps} = require("firebase-admin/app");
const {getFirestore} = require("firebase-admin/firestore");
const {getAuth} = require("firebase-admin/auth");

/**
 * Build Firebase Admin credentials for local, Render, or Cloud Functions.
 * @return {?object} Credential config or null to use default credentials.
 */
function getCredential() {
  if (process.env.FIREBASE_SERVICE_ACCOUNT) {
    const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
    return cert(serviceAccount);
  }

  if (
    process.env.FIREBASE_PROJECT_ID &&
    process.env.FIREBASE_CLIENT_EMAIL &&
    process.env.FIREBASE_PRIVATE_KEY
  ) {
    return cert({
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
      return cert(resolvedPath);
    }
  }

  return null;
}

if (!getApps().length) {
  const credential = getCredential();

  if (credential) {
    initializeApp({credential});
  } else {
    initializeApp();
  }
}

const db = getFirestore();
const auth = getAuth();

module.exports = {db, auth};
