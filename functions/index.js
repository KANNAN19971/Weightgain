const app = require("./app");

// Render and other Node hosts run this file directly.
if (require.main === module) {
  const PORT = process.env.PORT || process.env.API_PORT || 3000;

  app.listen(PORT, () => {
    console.log(`Weightgain API running on port ${PORT}`);
  });
} else {
  const {setGlobalOptions} = require("firebase-functions");
  const {onRequest} = require("firebase-functions/https");

  setGlobalOptions({maxInstances: 10});
  exports.api = onRequest(app);
}
