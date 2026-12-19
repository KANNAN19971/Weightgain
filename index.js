require("dotenv").config();

const app = require("./functions/app");

const PORT = process.env.API_PORT || 3000;

app.listen(PORT, () => {
  console.log(`Weightgain API running on http://localhost:${PORT}`);
});
