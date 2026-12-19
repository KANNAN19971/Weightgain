const express = require("express");
const {db} = require("../config/firebase");

const router = new express.Router();
const profileRef = db.collection("profile").doc("me");

router.get("/", async (req, res) => {
  try {
    const snapshot = await profileRef.get();

    if (!snapshot.exists) {
      return res.status(404).json({
        ok: false,
        message: "Profile not found. Create it with PUT /api/profile",
      });
    }

    res.json({ok: true, data: snapshot.data()});
  } catch (error) {
    res.status(500).json({ok: false, message: error.message});
  }
});

router.put("/", async (req, res) => {
  try {
    const {name, heightCm, startWeightKg, goalWeightKg, unit} = req.body;

    const payload = {
      name: name || "",
      heightCm: heightCm === undefined ? null : heightCm,
      startWeightKg: startWeightKg === undefined ? null : startWeightKg,
      goalWeightKg: goalWeightKg === undefined ? null : goalWeightKg,
      unit: unit || "kg",
      updatedAt: new Date().toISOString(),
    };

    await profileRef.set(payload, {merge: true});
    const snapshot = await profileRef.get();

    res.json({ok: true, data: snapshot.data()});
  } catch (error) {
    res.status(500).json({ok: false, message: error.message});
  }
});

module.exports = router;
