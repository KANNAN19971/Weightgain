const express = require("express");
const {db, auth} = require("../config/firebase");

const router = new express.Router();

/**
 * Copy Firebase Auth users into the Firestore users collection.
 * @return {Promise<void>}
 */
async function syncAuthUsersToFirestore() {
  let nextPageToken;

  do {
    const result = await auth.listUsers(100, nextPageToken);

    await Promise.all(result.users.map((user) => {
      return db.collection("users").doc(user.uid).set({
        uid: user.uid,
        email: user.email || null,
        mobileNumber: user.phoneNumber || null,
        name: user.displayName || "",
        updatedAt: new Date().toISOString(),
      }, {merge: true});
    }));

    nextPageToken = result.pageToken;
  } while (nextPageToken);
}

router.get("/", async (req, res) => {
  try {
    await syncAuthUsersToFirestore();

    const collections = await db.listCollections();
    const data = {};

    for (const collection of collections) {
      const snapshot = await collection.get();
      data[collection.id] = snapshot.docs.map((doc) => {
        return {id: doc.id, ...doc.data()};
      });
    }

    res.json({
      ok: true,
      collections: collections.map((collection) => collection.id),
      data,
    });
  } catch (error) {
    res.status(500).json({ok: false, message: error.message});
  }
});

module.exports = router;
