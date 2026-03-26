# Waste Zero Matching System Guide

## Overview

The matching system uses a **rule-based, score-based approach** to match volunteers with opportunities and NGO opportunities with volunteers. It evaluates:

- **Skill overlap** (50 points max)
- **Geographic proximity** (30 points max)
- **Waste type expertise** (20 points max - for future use)

---

## Score Calculation

### Total Score: 0-100 points

```
Total Score = Skill Score + Location Score + Waste Type Score
```

### Minimum Match Threshold: 20 points

Matches with score < 20 are filtered out by default.

---

## 1. Skill Matching (50 points max)

### How It Works

1. **Exact Skill Match**: +10 points per matching skill
   - Compares volunteer skills with opportunity required skills
   - Case-insensitive comparison

2. **Partial Skill Match**: +5 points (weighted by similarity)
   - Uses fuzzy matching with similarity score > 0.7
   - Example: "Web Development" ≈ "Web Dev" gets 5 points

3. **Cap**: Maximum 50 points for skill score

### Example

```
Volunteer skills: ["JavaScript", "React", "Node.js", "CSS"]
Required skills: ["JavaScript", "React", "Web Development"]

Exact matches: JavaScript, React = 2 × 10 = 20 points
Partial matches: "Web Development" ≈ "Node.js" (0.65 similarity) = skip
Total: 20 points
```

---

## 2. Location Proximity (30 points max)

### Matching Levels

| Level | Points | Condition |
|-------|--------|-----------|
| Exact Match | 30 | Same city and state |
| Nearby (City) | 15 | Same city, possibly different state |
| Region | 5 | Same state/region |
| Fuzzy Match | 0-15 | String similarity > 0.8 |
| No Match | 0 | No similarity |

### Location Format

Recommended format: `"City, State"` or `"City, Country"`

Examples:
- ✅ `"San Francisco, CA"`
- ✅ `"New York, NY"`
- ✅ `"London, UK"`

### Example

```
Volunteer: "San Francisco, CA"
Opportunity: "San Francisco, CA"
→ 30 points (exact match)

---

Volunteer: "Oakland, CA"
Opportunity: "San Francisco, CA"
→ 15 points (same city region)

---

Volunteer: "Los Angeles, CA"
Opportunity: "San Francisco, CA"
→ 5 points (same state)
```

---

## 3. Waste Type Expertise (20 points max)

**Current Status**: Placeholder for future implementation

When `User.wasteTypeExpertise` field is added to schema:
- Points for matching waste type expertise
- Integration with opportunity waste types

---

## Configuration

### Current Matching Configuration

File: `backend/utils/matchUtils.js`

```javascript
const MATCHING_CONFIG = {
  // Score weights
  SKILL_WEIGHT: 50,
  LOCATION_WEIGHT: 30,
  WASTE_TYPE_WEIGHT: 20,
  
  // Thresholds
  MINIMUM_MATCH_SCORE: 20,
  MINIMUM_SKILL_MATCH: 1,
  
  // Points per action
  EXACT_SKILL_POINT: 10,
  PARTIAL_SKILL_POINT: 5,
  EXACT_LOCATION_POINT: 30,
  NEARBY_LOCATION_POINT: 15,
  SAME_REGION_POINT: 5,
};
```

### Adjust Configuration

**Via API** (PUT request):

```bash
curl -X PUT http://localhost:5000/matches/config \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "MINIMUM_MATCH_SCORE": 25,
    "SKILL_WEIGHT": 60
  }'
```

**Programmatically**:

```javascript
const { updateMatchingConfig } = require("../utils/matchUtils");

updateMatchingConfig({
  MINIMUM_MATCH_SCORE: 25,
  SKILL_WEIGHT: 60,
});
```

---

## API Endpoints

### 1. Get Volunteer Matches

**Endpoint**: `GET /matches`  
**Auth**: Required (Volunteer only)  
**Description**: Get all open opportunities matched to volunteer

**Response**:
```json
{
  "success": true,
  "matchCount": 5,
  "config": {
    "thresholds": { "minimum": 20, "minimumSkills": 1 },
    "weights": { "skills": 50, "location": 30, "wasteType": 20 }
  },
  "matches": [
    {
      "opportunity": { "_id": "...", "title": "...", ... },
      "matchScore": 65,
      "isMatch": true,
      "matchingSkills": ["JavaScript", "React"],
      "partialMatches": [
        { "volunteer": "Node.js", "required": "Web Development", "similarity": 0.75 }
      ],
      "breakdown": {
        "skills": { "score": 40, "weight": 50, "percentage": 80 },
        "location": { "score": 25, "weight": 30, "percentage": 83 },
        "total": { "score": 65, "percentage": 65, "threshold": 20, "meetsThreshold": true }
      }
    }
  ]
}
```

---

### 2. Get Opportunity Volunteers

**Endpoint**: `GET /matches/:opportunityId`  
**Auth**: Required (NGO who created opportunity)  
**Description**: Get all volunteers matched to opportunity

**Response**: Same structure as above, with volunteer data instead

---

### 3. Get Matching Configuration

**Endpoint**: `GET /matches/config`  
**Auth**: Not required  
**Description**: Get current matching configuration

**Response**:
```json
{
  "success": true,
  "config": {
    "weights": { "skill": 50, "location": 30, "wasteType": 20 },
    "thresholds": { "minimumScore": 20, "minimumSkillCount": 1 },
    "skillPoints": { "exact": 10, "partial": 5 },
    "locationPoints": { "exact": 30, "nearby": 15, "region": 5 }
  }
}
```

---

### 4. Update Configuration

**Endpoint**: `PUT /matches/config`  
**Auth**: Required (Admin only - future)  
**Description**: Update matching configuration

**Request Body**:
```json
{
  "MINIMUM_MATCH_SCORE": 25,
  "SKILL_WEIGHT": 60,
  "EXACT_SKILL_POINT": 12
}
```

---

## Utility Functions

File: `backend/utils/matchUtils.js`

### `calculateMatchScore(volunteer, opportunity)`

Calculate match score between a volunteer and opportunity.

```javascript
const { calculateMatchScore } = require("../utils/matchUtils");

const score = calculateMatchScore(volunteer, opportunity);

console.log(score);
// {
//   score: 65,
//   isMatch: true,
//   matchingSkills: ["JavaScript"],
//   breakdown: { ... }
// }
```

---

### `filterAndRankMatches(matches, minScore)`

Filter matches by minimum score and sort by score descending.

```javascript
const { filterAndRankMatches } = require("../utils/matchUtils");

const ranked = filterAndRankMatches(matchResults, 20);
```

---

### `calculateSkillScore(volunteerSkills, requiredSkills)`

Calculate skill overlap score with breakdown.

```javascript
const { calculateSkillScore } = require("../utils/matchUtils");

const result = calculateSkillScore(
  ["JavaScript", "React", "Node.js"],
  ["JavaScript", "React"]
);

// {
//   score: 20,
//   matchingSkills: ["JavaScript", "React"],
//   partialMatches: [],
//   breakdown: { exactMatches: 2, partialMatches: 0 }
// }
```

---

### `calculateLocationScore(volunteer, opportunity)`

Calculate location proximity score.

```javascript
const { calculateLocationScore } = require("../utils/matchUtils");

const score = calculateLocationScore(
  "San Francisco, CA",
  "Oakland, CA"
);
// Returns: 15 (nearby location)
```

---

### `stringSimilarity(str1, str2)`

Calculate string similarity using Levenshtein distance (0-1).

```javascript
const { stringSimilarity } = require("../utils/matchUtils");

stringSimilarity("JavaScript", "Java"); // 0.67
stringSimilarity("React", "React"); // 1.0
```

---

## Future Enhancements

### 1. Waste Type Expertise
- Add `wasteTypeExpertise` field to User model
- Add `wasteTypes` field to Opportunity model
- Implement waste type matching in `calculateWasteTypeScore()`

### 2. Availability Matching
- Add `availability` field to Volunteer profile
- Match with opportunity duration

### 3. Experience Level
- Add `experienceLevel` to User model
- Weight factors based on volunteer experience

### 4. Ratings & Reviews
- Factor in volunteer ratings in match score
- Boost score for highly-rated volunteers

### 5. Machine Learning
- Collect match acceptance/rejection data
- Train model to predict match quality
- Adjust weights based on historical data

### 6. Real-time Skill Endorsements
- Allow users to endorse each other's skills
- Boost score for endorsed skills

---

## Testing

### Manual Testing

**1. Get volunteer matches**:
```bash
curl -X GET http://localhost:5000/api/matches \
  -H "Authorization: Bearer YOUR_TOKEN"
```

**2. Get opportunity volunteers**:
```bash
curl -X GET http://localhost:5000/api/matches/OPPORTUNITY_ID \
  -H "Authorization: Bearer YOUR_TOKEN"
```

**3. Check configuration**:
```bash
curl -X GET http://localhost:5000/api/matches/config
```

### Automated Testing

File: `backend/test-matching.js` (create this)

```javascript
const { calculateMatchScore } = require("./utils/matchUtils");

// Test case 1: Perfect match
const volunteer = {
  skills: ["JavaScript", "React"],
  location: "San Francisco, CA"
};

const opportunity = {
  requiredSkills: ["JavaScript", "React"],
  location: "San Francisco, CA"
};

const result = calculateMatchScore(volunteer, opportunity);
console.log("Perfect match score:", result.score);
// Expected: 70 (20 + 30 + 20)

// Test case 2: Skill match only
const result2 = calculateMatchScore(volunteer, {
  requiredSkills: ["JavaScript"],
  location: "New York, NY"
});
console.log("Skill match only:", result2.score);
// Expected: 10 (10 + 0)
```

---

## Troubleshooting

### Matches Not Showing

1. **Check minimum score**: Default is 20
   - Get config: `GET /matches/config`
   - Reduce threshold if needed

2. **Check skill matching**:
   - Ensure skills in both volunteer and opportunity profiles
   - Use consistent skill names (case-insensitive)

3. **Check location**:
   - Use format: `"City, State"` or `"City, Country"`
   - Check for extra spaces or typos

### Low Match Scores

1. **Skills don't match**: Update volunteer or opportunity skills
2. **Location mismatch**: Update location information
3. **Weights too high**: Adjust weights lower in config

---

## Contact & Support

For issues or questions about the matching system, contact the development team.
