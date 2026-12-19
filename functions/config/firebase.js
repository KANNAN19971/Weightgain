const path = require("path");
const fs = require("fs");
const {initializeApp, cert, getApps} = require("firebase-admin/app");
const {getFirestore} = require("firebase-admin/firestore");
const {getAuth} = require("firebase-admin/auth");

if (!getApps().length) {
  const serviceAccountPath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH;
  const projectRoot = path.resolve(__dirname, "../..");
  const resolvedPath = serviceAccountPath ?
    path.resolve(projectRoot, serviceAccountPath) :
    null;

  if (resolvedPath && fs.existsSync(resolvedPath)) {
    initializeApp({
      credential: cert(resolvedPath),
    });
  } else {
    initializeApp();
  }
}

const db = getFirestore();
const auth = getAuth();

module.exports = {db, auth};
