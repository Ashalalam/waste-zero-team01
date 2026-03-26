const Opportunity = require("../models/Opportunity");
const User = require("../models/User");
const { calculateMatchScore, filterAndRankMatches, getMatchingConfig } = require("../utils/matchUtils");

/* ─────────────────────────────
   GET MATCHES FOR VOLUNTEER
   GET /matches
───────────────────────────── */

exports.getMatches = async (req, res) => {
  try {
    const volunteer = await User.findById(req.user._id);

    if (!volunteer || volunteer.role !== "volunteer") {
      return res.status(403).json({
        success: false,
        message: "Only volunteers can view matches",
      });
    }

    const opportunities = await Opportunity.find({ status: "open" })
      .populate("createdBy", "name email");

    // Calculate match scores for all opportunities
    const matchResults = opportunities.map((opp) => {
      const scoreResult = calculateMatchScore(volunteer, opp);

      return {
        opportunity: opp,
        matchScore: scoreResult.score,
        isMatch: scoreResult.isMatch,
        matchingSkills: scoreResult.matchingSkills,
        partialMatches: scoreResult.partialMatches,
        breakdown: scoreResult.breakdown,
      };
    });

    // Filter and rank matches using utility function
    const matched = filterAndRankMatches(matchResults);

    // Get config for frontend display
    const config = getMatchingConfig();

    // 🔥 SOCKET EMIT (NEW MATCH EVENT)
    const io = req.app.get("io");

    io.emit("newMatch", {
      userId: req.user._id,
      count: matched.length,
    });

    // 🔔 NOTIFICATION
    io.emit("notification", {
      type: "match",
      to: req.user._id,
      message: `You have ${matched.length} new matches`,
    });

    console.log(`✅ Found ${matched.length} matches for volunteer ${volunteer.name}`);

    res.status(200).json({
      success: true,
      matchCount: matched.length,
      config: {
        thresholds: {
          minimum: config.MINIMUM_MATCH_SCORE,
          minimumSkills: config.MINIMUM_SKILL_MATCH,
        },
        weights: {
          skills: config.SKILL_WEIGHT,
          location: config.LOCATION_WEIGHT,
          wasteType: config.WASTE_TYPE_WEIGHT,
        },
      },
      matches: matched,
    });

  } catch (error) {
    console.error("Get Matches Error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};


/* ─────────────────────────────
   GET MATCHED VOLUNTEERS FOR NGO
   GET /matches/:opportunityId
───────────────────────────── */

exports.getMatchedVolunteers = async (req, res) => {
  try {
    const { opportunityId } = req.params;

    const opportunity = await Opportunity.findById(opportunityId);

    if (!opportunity) {
      return res.status(404).json({
        success: false,
        message: "Opportunity not found",
      });
    }

    if (opportunity.createdBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: "Not authorized to view matches for this opportunity",
      });
    }

    const volunteers = await User.find({ role: "volunteer" });

    // Calculate match scores for all volunteers
    const matchResults = volunteers.map((vol) => {
      const scoreResult = calculateMatchScore(vol, opportunity);

      return {
        volunteer: {
          _id: vol._id,
          name: vol.name,
          email: vol.email,
          skills: vol.skills,
          location: vol.location,
        },
        matchScore: scoreResult.score,
        isMatch: scoreResult.isMatch,
        matchingSkills: scoreResult.matchingSkills,
        partialMatches: scoreResult.partialMatches,
        breakdown: scoreResult.breakdown,
      };
    });

    // Filter and rank matches using utility function
    const matched = filterAndRankMatches(matchResults);

    // Get config for frontend display
    const config = getMatchingConfig();

    // 🔥 SOCKET EMIT (NGO side match)
    const io = req.app.get("io");

    io.emit("newMatch", {
      opportunityId,
      count: matched.length,
    });

    // 🔔 NOTIFICATION
    io.emit("notification", {
      type: "match",
      to: req.user._id,
      message: `Found ${matched.length} matching volunteers for "${opportunity.title}"`,
    });

    console.log(`✅ Found ${matched.length} matching volunteers for opportunity "${opportunity.title}"`);

    res.status(200).json({
      success: true,
      opportunityId,
      opportunityTitle: opportunity.title,
      matchCount: matched.length,
      config: {
        thresholds: {
          minimum: config.MINIMUM_MATCH_SCORE,
          minimumSkills: config.MINIMUM_SKILL_MATCH,
        },
        weights: {
          skills: config.SKILL_WEIGHT,
          location: config.LOCATION_WEIGHT,
          wasteType: config.WASTE_TYPE_WEIGHT,
        },
      },
      matches: matched,
    });

  } catch (error) {
    console.error("Get Matched Volunteers Error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

/* ─────────────────────────────
   GET MATCHING CONFIGURATION
   GET /matches/config
───────────────────────────── */

exports.getMatchingConfiguration = async (req, res) => {
  try {
    const { getMatchingConfig } = require("../utils/matchUtils");
    const config = getMatchingConfig();

    res.status(200).json({
      success: true,
      config: {
        weights: {
          skill: config.SKILL_WEIGHT,
          location: config.LOCATION_WEIGHT,
          wasteType: config.WASTE_TYPE_WEIGHT,
        },
        thresholds: {
          minimumScore: config.MINIMUM_MATCH_SCORE,
          minimumSkillCount: config.MINIMUM_SKILL_MATCH,
        },
        skillPoints: {
          exact: config.EXACT_SKILL_POINT,
          partial: config.PARTIAL_SKILL_POINT,
        },
        locationPoints: {
          exact: config.EXACT_LOCATION_POINT,
          nearby: config.NEARBY_LOCATION_POINT,
          region: config.SAME_REGION_POINT,
        },
      },
    });
  } catch (error) {
    console.error("Get Configuration Error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

/* ─────────────────────────────
   UPDATE MATCHING CONFIGURATION (ADMIN ONLY)
   PUT /matches/config
───────────────────────────── */

exports.updateMatchingConfiguration = async (req, res) => {
  try {
    // Future: Add admin role check
    // if (req.user.role !== 'admin') {
    //   return res.status(403).json({ success: false, message: 'Admin only' });
    // }

    const { updateMatchingConfig } = require("../utils/matchUtils");
    const newConfig = req.body;

    // Validate configuration
    if (newConfig.MINIMUM_MATCH_SCORE !== undefined && newConfig.MINIMUM_MATCH_SCORE < 0) {
      return res.status(400).json({
        success: false,
        message: "Minimum match score cannot be negative",
      });
    }

    if (newConfig.SKILL_WEIGHT !== undefined && (newConfig.SKILL_WEIGHT < 0 || newConfig.SKILL_WEIGHT > 100)) {
      return res.status(400).json({
        success: false,
        message: "Skill weight must be between 0 and 100",
      });
    }

    const updatedConfig = updateMatchingConfig(newConfig);

    console.log("✅ Matching configuration updated:", updatedConfig);

    res.status(200).json({
      success: true,
      message: "Matching configuration updated successfully",
      config: updatedConfig,
    });
  } catch (error) {
    console.error("Update Configuration Error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};