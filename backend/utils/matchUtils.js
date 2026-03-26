// utils/matchUtils.js

/**
 * MATCHING CONFIGURATION
 * Adjust these values to fine-tune matching behavior
 */
const MATCHING_CONFIG = {
  // Score weights (out of 100)
  SKILL_WEIGHT: 50,           // Skills matching: 50 points max
  LOCATION_WEIGHT: 30,        // Location proximity: 30 points max
  WASTE_TYPE_WEIGHT: 20,      // Waste type expertise: 20 points max
  
  // Thresholds
  MINIMUM_MATCH_SCORE: 20,    // Minimum score to be considered a match
  MINIMUM_SKILL_MATCH: 1,     // Minimum overlapping skills required
  
  // Skill matching
  EXACT_SKILL_POINT: 10,      // Points per exact skill match
  PARTIAL_SKILL_POINT: 5,     // Points for partial/similar skill
  
  // Location proximity
  EXACT_LOCATION_POINT: 30,   // Points for exact location match
  NEARBY_LOCATION_POINT: 15,  // Points for nearby location
  SAME_REGION_POINT: 5,       // Points for same region match
};

/**
 * Calculate similarity between two strings (for fuzzy matching)
 * @param {string} str1 
 * @param {string} str2 
 * @returns {number} Similarity score 0-1
 */
function stringSimilarity(str1, str2) {
  if (!str1 || !str2) return 0;
  
  const s1 = str1.toLowerCase().trim();
  const s2 = str2.toLowerCase().trim();
  
  if (s1 === s2) return 1;
  
  // Simple Levenshtein-like distance approximation
  const longer = s1.length > s2.length ? s1 : s2;
  const shorter = s1.length > s2.length ? s2 : s1;
  
  if (longer.length === 0) return 1;
  
  const editDistance = levenshteinDistance(longer, shorter);
  return (longer.length - editDistance) / longer.length;
}

/**
 * Calculate Levenshtein distance between two strings
 * @param {string} s1 
 * @param {string} s2 
 * @returns {number}
 */
function levenshteinDistance(s1, s2) {
  const costs = [];
  for (let i = 0; i <= s1.length; i++) {
    let lastValue = i;
    for (let j = 0; j <= s2.length; j++) {
      if (i === 0) {
        costs[j] = j;
      } else if (j > 0) {
        let newValue = costs[j - 1];
        if (s1.charAt(i - 1) !== s2.charAt(j - 1)) {
          newValue = Math.min(Math.min(newValue, lastValue), costs[j]) + 1;
        }
        costs[j - 1] = lastValue;
        lastValue = newValue;
      }
    }
    if (i > 0) costs[s2.length] = lastValue;
  }
  return costs[s2.length];
}

/**
 * Calculate location proximity score
 * @param {string} volunteerLocation 
 * @param {string} opportunityLocation 
 * @returns {number} Score 0-LOCATION_WEIGHT
 */
function calculateLocationScore(volunteerLocation, opportunityLocation) {
  if (!volunteerLocation || !opportunityLocation) {
    return 0;
  }

  const vol = volunteerLocation.toLowerCase().trim();
  const opp = opportunityLocation.toLowerCase().trim();

  // Exact location match
  if (vol === opp) {
    return MATCHING_CONFIG.EXACT_LOCATION_POINT;
  }

  // Extract city/state parts for regional matching
  const volParts = vol.split(',').map(p => p.trim());
  const oppParts = opp.split(',').map(p => p.trim());

  // Same city match (first part)
  if (volParts[0] === oppParts[0]) {
    return MATCHING_CONFIG.NEARBY_LOCATION_POINT;
  }

  // Same state/region match (second part if exists)
  if (volParts.length > 1 && oppParts.length > 1 && volParts[1] === oppParts[1]) {
    return MATCHING_CONFIG.SAME_REGION_POINT;
  }

  // Fuzzy location match
  const similarity = stringSimilarity(volParts[0], oppParts[0]);
  if (similarity > 0.8) {
    return MATCHING_CONFIG.NEARBY_LOCATION_POINT * similarity;
  }

  return 0;
}

/**
 * Calculate skill overlap score
 * @param {array} volunteerSkills 
 * @param {array} requiredSkills 
 * @returns {object} { score, matchingSkills, breakdown }
 */
function calculateSkillScore(volunteerSkills, requiredSkills) {
  let score = 0;
  const matchingSkills = [];
  const partialMatches = [];

  if (!volunteerSkills || !requiredSkills || requiredSkills.length === 0) {
    return { score: 0, matchingSkills: [], partialMatches: [], breakdown: {} };
  }

  // Check for exact skill matches
  volunteerSkills.forEach(volSkill => {
    requiredSkills.forEach(reqSkill => {
      if (volSkill.toLowerCase() === reqSkill.toLowerCase()) {
        score += MATCHING_CONFIG.EXACT_SKILL_POINT;
        matchingSkills.push(volSkill);
      } else {
        // Check for similarity
        const similarity = stringSimilarity(volSkill, reqSkill);
        if (similarity > 0.7) {
          score += Math.floor(MATCHING_CONFIG.PARTIAL_SKILL_POINT * similarity);
          partialMatches.push({ volunteer: volSkill, required: reqSkill, similarity });
        }
      }
    });
  });

  // Cap skill score at SKILL_WEIGHT
  score = Math.min(score, MATCHING_CONFIG.SKILL_WEIGHT);

  return {
    score,
    matchingSkills,
    partialMatches,
    breakdown: {
      exactMatches: matchingSkills.length,
      partialMatches: partialMatches.length,
      maxPossible: MATCHING_CONFIG.SKILL_WEIGHT,
    },
  };
}

/**
 * Calculate waste type expertise score
 * (This can be enhanced when waste type field is added to User model)
 * @param {object} volunteer 
 * @param {object} opportunity 
 * @returns {number}
 */
function calculateWasteTypeScore(volunteer, opportunity) {
  // Placeholder for future waste type expertise scoring
  // Once User.wasteTypeExpertise is added to schema:
  // const volunteerWasteTypes = volunteer.wasteTypeExpertise || [];
  // const opportunityWasteTypes = opportunity.wasteTypes || [];
  
  return 0; // Currently unused, returns 0
}

/**
 * MAIN MATCHING FUNCTION
 * Calculate comprehensive match score between volunteer and opportunity
 * @param {object} volunteer - User document (volunteer)
 * @param {object} opportunity - Opportunity document
 * @returns {object} Detailed match result
 */
function calculateMatchScore(volunteer, opportunity) {
  if (!volunteer || !opportunity) {
    return {
      score: 0,
      isMatch: false,
      breakdown: {},
      error: "Invalid volunteer or opportunity",
    };
  }

  // Calculate individual scores
  const skillResult = calculateSkillScore(
    volunteer.skills || [],
    opportunity.requiredSkills || []
  );

  const locationScore = calculateLocationScore(
    volunteer.location,
    opportunity.location
  );

  const wasteTypeScore = calculateWasteTypeScore(volunteer, opportunity);

  // Total score calculation
  const totalScore = skillResult.score + locationScore + wasteTypeScore;

  // Determine if this is a valid match
  const hasMinimumSkills = skillResult.matchingSkills.length >= MATCHING_CONFIG.MINIMUM_SKILL_MATCH;
  const meetsThreshold = totalScore >= MATCHING_CONFIG.MINIMUM_MATCH_SCORE;
  const isMatch = meetsThreshold || hasMinimumSkills;

  return {
    score: Math.round(totalScore),
    isMatch,
    matchingSkills: skillResult.matchingSkills,
    partialMatches: skillResult.partialMatches,
    breakdown: {
      skills: {
        score: skillResult.score,
        weight: MATCHING_CONFIG.SKILL_WEIGHT,
        percentage: Math.round((skillResult.score / MATCHING_CONFIG.SKILL_WEIGHT) * 100),
        details: skillResult.breakdown,
      },
      location: {
        score: locationScore,
        weight: MATCHING_CONFIG.LOCATION_WEIGHT,
        percentage: Math.round((locationScore / MATCHING_CONFIG.LOCATION_WEIGHT) * 100),
        volunteerLocation: volunteer.location,
        opportunityLocation: opportunity.location,
      },
      wasteType: {
        score: wasteTypeScore,
        weight: MATCHING_CONFIG.WASTE_TYPE_WEIGHT,
        percentage: 0,
      },
      total: {
        score: Math.round(totalScore),
        maxPossible: 100,
        percentage: Math.round((totalScore / 100) * 100),
        threshold: MATCHING_CONFIG.MINIMUM_MATCH_SCORE,
        meetsThreshold,
      },
    },
  };
}

/**
 * Filter and rank matches based on minimum threshold
 * @param {array} matches - Array of match results
 * @param {number} minScore - Minimum score threshold (optional)
 * @returns {array} Filtered and sorted matches
 */
function filterAndRankMatches(matches, minScore = MATCHING_CONFIG.MINIMUM_MATCH_SCORE) {
  return matches
    .filter(match => match.score >= minScore)
    .sort((a, b) => b.score - a.score);
}

/**
 * Get matching configuration
 * @returns {object} Current matching configuration
 */
function getMatchingConfig() {
  return MATCHING_CONFIG;
}

/**
 * Update matching configuration (for admin purposes)
 * @param {object} newConfig - New configuration values
 * @returns {object} Updated configuration
 */
function updateMatchingConfig(newConfig) {
  Object.assign(MATCHING_CONFIG, newConfig);
  return MATCHING_CONFIG;
}

module.exports = {
  calculateMatchScore,
  calculateSkillScore,
  calculateLocationScore,
  calculateWasteTypeScore,
  filterAndRankMatches,
  stringSimilarity,
  levenshteinDistance,
  getMatchingConfig,
  updateMatchingConfig,
  MATCHING_CONFIG,
};