const express = require("express");
const {db} = require("../config/firebase");

const router = new express.Router();

router.get("/", async (req, res) => {
  try {
    const [profileSnap, weightsSnap] = await Promise.all([
      db.collection("profile").doc("me").get(),
      db.collection("weights").orderBy("date", "asc").get(),
    ]);

    const profile = profileSnap.exists ? profileSnap.data() : null;
    const weights = weightsSnap.docs.map((doc) => {
      return {id: doc.id, ...doc.data()};
    });
    const latest = weights.length ? weights[weights.length - 1] : null;
    const first = weights.length ? weights[0] : null;

    const startWeightKg = profile && profile.startWeightKg != null ?
      profile.startWeightKg :
      (first && first.weightKg != null ? first.weightKg : null);
    const currentWeightKg = latest ? latest.weightKg : null;
    const goalWeightKg = profile && profile.goalWeightKg != null ?
      profile.goalWeightKg :
      null;

    res.json({
      ok: true,
      data: {
        entries: weights.length,
        startWeightKg,
        currentWeightKg,
        goalWeightKg,
        changeKg:
          startWeightKg !== null && currentWeightKg !== null ?
            Number((currentWeightKg - startWeightKg).toFixed(2)) :
            null,
        remainingKg:
          goalWeightKg !== null && currentWeightKg !== null ?
            Number((goalWeightKg - currentWeightKg).toFixed(2)) :
            null,
        latestEntry: latest,
      },
    });
  } catch (error) {
    res.status(500).json({ok: false, message: error.message});
  }
});

module.exports = router;
