const express = require("express");
const router = express.Router();

const {
  getMatches,
  getMatchedVolunteers,
  getMatchingConfiguration,
  updateMatchingConfiguration,
} = require("../controllers/matchController");

const authMiddleware = require("../middleware/authMiddleware");

// Configuration endpoints
router.get("/config", getMatchingConfiguration);
router.put("/config", authMiddleware, updateMatchingConfiguration);

// Volunteer matches
router.get("/", authMiddleware, getMatches);

// NGO matches
router.get("/:opportunityId", authMiddleware, getMatchedVolunteers);

module.exports = router;