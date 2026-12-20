const express = require("express");
const countryCodes = require("../data/countryCodes.json");

const router = new express.Router();

router.get("/", (req, res) => {
  const search = typeof req.query.search === "string" ?
    req.query.search.trim().toLowerCase() :
    "";

  const data = search ?
    countryCodes.filter((country) => {
      return country.name.toLowerCase().includes(search) ||
        country.code.toLowerCase().includes(search) ||
        country.dialCode.includes(search);
    }) :
    countryCodes;

  res.json({
    ok: true,
    count: data.length,
    data,
  });
});

module.exports = router;
