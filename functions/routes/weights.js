const express = require("express");
const {db} = require("../config/firebase");

const router = new express.Router();
const weightsRef = db.collection("weights");

/**
 * Parse a weight value.
 * @param {*} value Candidate weight.
 * @return {?number} Parsed weight or null.
 */
function parseWeight(value) {
  const weightKg = Number(value);
  if (!Number.isFinite(weightKg) || weightKg <= 0) {
    return null;
  }
  return weightKg;
}

router.get("/", async (req, res) => {
  try {
    const snapshot = await weightsRef.orderBy("date", "desc").get();
    const data = snapshot.docs.map((doc) => ({id: doc.id, ...doc.data()}));

    res.json({ok: true, count: data.length, data});
  } catch (error) {
    res.status(500).json({ok: false, message: error.message});
  }
});

router.post("/", async (req, res) => {
  try {
    const weightKg = parseWeight(req.body.weightKg);

    if (weightKg === null) {
      return res.status(400).json({
        ok: false,
        message: "weightKg is required and must be a number greater than 0",
      });
    }

    const payload = {
      weightKg,
      date: req.body.date || new Date().toISOString().slice(0, 10),
      note: req.body.note || "",
      createdAt: new Date().toISOString(),
    };

    const docRef = await weightsRef.add(payload);

    res.status(201).json({
      ok: true,
      data: {id: docRef.id, ...payload},
    });
  } catch (error) {
    res.status(500).json({ok: false, message: error.message});
  }
});

router.get("/:id", async (req, res) => {
  try {
    const snapshot = await weightsRef.doc(req.params.id).get();

    if (!snapshot.exists) {
      return res.status(404).json({
        ok: false,
        message: "Weight entry not found",
      });
    }

    res.json({ok: true, data: {id: snapshot.id, ...snapshot.data()}});
  } catch (error) {
    res.status(500).json({ok: false, message: error.message});
  }
});

router.put("/:id", async (req, res) => {
  try {
    const docRef = weightsRef.doc(req.params.id);
    const snapshot = await docRef.get();

    if (!snapshot.exists) {
      return res.status(404).json({
        ok: false,
        message: "Weight entry not found",
      });
    }

    const updates = {
      updatedAt: new Date().toISOString(),
    };

    if (req.body.weightKg !== undefined) {
      const weightKg = parseWeight(req.body.weightKg);
      if (weightKg === null) {
        return res.status(400).json({
          ok: false,
          message: "weightKg must be a number greater than 0",
        });
      }
      updates.weightKg = weightKg;
    }

    if (req.body.date !== undefined) {
      updates.date = req.body.date;
    }

    if (req.body.note !== undefined) {
      updates.note = req.body.note;
    }

    await docRef.update(updates);
    const updated = await docRef.get();

    res.json({ok: true, data: {id: updated.id, ...updated.data()}});
  } catch (error) {
    res.status(500).json({ok: false, message: error.message});
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const docRef = weightsRef.doc(req.params.id);
    const snapshot = await docRef.get();

    if (!snapshot.exists) {
      return res.status(404).json({
        ok: false,
        message: "Weight entry not found",
      });
    }

    await docRef.delete();
    res.json({ok: true, message: "Weight entry deleted"});
  } catch (error) {
    res.status(500).json({ok: false, message: error.message});
  }
});

module.exports = router;
