const path = require("path");
require("dotenv").config({path: path.resolve(__dirname, "../.env")});
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const {db} = require("./config/firebase");
const profileRoutes = require("./routes/profile");
const weightRoutes = require("./routes/weights");
const progressRoutes = require("./routes/progress");
const authRoutes = require("./routes/auth");
const dataRoutes = require("./routes/data");
const countryRoutes = require("./routes/countries");

const app = express();

app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
  res.json({
    ok: true,
    name: "Weightgain API",
    endpoints: {
      health: "GET /health",
      profile: "GET|PUT /api/profile",
      weights: "GET|POST /api/weights",
      weightById: "GET|PUT|DELETE /api/weights/:id",
      progress: "GET /api/progress",
      signup: "POST /api/auth/signup",
      login: "POST /api/auth/login",
      sendOtp: "POST /api/auth/send-otp",
      resendOtp: "POST /api/auth/resend-otp",
      verifyOtp: "POST /api/auth/verify-otp",
      forgotPassword: "POST /api/auth/forgot-password",
      resetPassword: "POST /api/auth/reset-password",
      data: "GET /api/data",
      countries: "GET /api/countries",
    },
  });
});

app.get("/health", async (req, res) => {
  try {
    const collections = await db.listCollections();

    res.json({
      ok: true,
      firebase: "connected",
      collections: collections.map((collection) => collection.id),
    });
  } catch (error) {
    res.status(500).json({
      ok: false,
      firebase: "error",
      message: error.message,
    });
  }
});

app.use("/api/profile", profileRoutes);
app.use("/api/weights", weightRoutes);
app.use("/api/progress", progressRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/data", dataRoutes);
app.use("/api/countries", countryRoutes);

module.exports = app;
