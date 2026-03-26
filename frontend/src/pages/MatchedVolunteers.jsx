import { useState, useEffect } from "react";
import { useParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { getNgoMatchedVolunteers } from "../services/api";
import Sidebar from "../components/layout/Sidebar";

const MatchedVolunteers = () => {
  const { opportunityId } = useParams();
  const { user } = useAuth();
  const [matches, setMatches] = useState([]);
  const [opportunity, setOpportunity] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [darkMode, setDarkMode] = useState(false);
  const [expandedIndex, setExpandedIndex] = useState(null);

  useEffect(() => {
    fetchMatches();
  }, [opportunityId]);

  const fetchMatches = async () => {
    try {
      setLoading(true);
      const res = await getNgoMatchedVolunteers(opportunityId);
      setMatches(res.data.matches || []);
      setOpportunity({
        id: res.data.opportunityId,
        title: res.data.opportunityTitle,
      });
      setError(null);
    } catch (err) {
      console.error("Error fetching matched volunteers:", err);
      setError(err.response?.data?.message || "Failed to load matches. You may not be authorized to view this opportunity.");
    } finally {
      setLoading(false);
    }
  };

  if (!user || user.role?.toLowerCase() !== "ngo") {
    return (
      <div style={{ display: "flex" }}>
        <Sidebar />
        <main style={{ padding: 30, width: "100%" }}>
          <p>❌ Only NGOs can view matched volunteers.</p>
        </main>
      </div>
    );
  }

  return (
    <div style={{ display: "flex" }}>
      <Sidebar />

      <main
        style={{
          padding: 30,
          width: "100%",
          minHeight: "100vh",
          background: darkMode ? "#121212" : "#f3f4f6",
          color: darkMode ? "#fff" : "#000",
        }}
      >
        {/* HEADER */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 30 }}>
          <div>
            <h2 style={{ fontSize: 28, fontWeight: "bold", margin: 0 }}>
              👥 Matched Volunteers
            </h2>
            {opportunity && (
              <p style={{ opacity: 0.6, marginTop: 8 }}>
                for <strong>"{opportunity.title}"</strong>
              </p>
            )}
          </div>
          <button
            onClick={() => setDarkMode(!darkMode)}
            style={{
              padding: "10px 16px",
              borderRadius: 8,
              background: "#2e7d32",
              color: "#fff",
              border: "none",
              cursor: "pointer",
              fontSize: 14,
              fontWeight: 500,
            }}
          >
            {darkMode ? "☀️ Light" : "🌙 Dark"}
          </button>
        </div>

        {/* LOADING */}
        {loading && <p style={{ fontSize: 16, textAlign: "center", opacity: 0.6 }}>⏳ Loading volunteers...</p>}

        {/* ERROR */}
        {error && (
          <div
            style={{
              padding: 20,
              background: "#ffebee",
              color: "#c62828",
              borderRadius: 12,
              marginBottom: 20,
            }}
          >
            ❌ {error}
          </div>
        )}

        {/* NO MATCHES */}
        {!loading && matches.length === 0 && (
          <div
            style={{
              padding: 40,
              textAlign: "center",
              background: darkMode ? "#1e1e1e" : "#fff",
              borderRadius: 12,
              opacity: 0.6,
            }}
          >
            <p style={{ fontSize: 18 }}>No matching volunteers found</p>
            <p style={{ fontSize: 14, marginTop: 8 }}>
              Volunteers with matching skills and location will appear here
            </p>
          </div>
        )}

        {/* VOLUNTEERS LIST */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(450px, 1fr))",
            gap: 20,
          }}
        >
          {matches.map((match, idx) => (
            <VolunteerCard
              key={idx}
              match={match}
              expanded={expandedIndex === idx}
              onToggle={() => setExpandedIndex(expandedIndex === idx ? null : idx)}
              darkMode={darkMode}
            />
          ))}
        </div>
      </main>
    </div>
  );
};

const VolunteerCard = ({ match, expanded, onToggle, darkMode }) => {
  const { volunteer, matchScore, breakdown, matchingSkills } = match;
  const totalScore = breakdown?.total?.score || 0;

  // Score color indicator
  const getScoreColor = (score) => {
    if (score >= 80) return "#4caf50"; // Green
    if (score >= 60) return "#ff9800"; // Orange
    return "#f44336"; // Red
  };

  return (
    <div
      style={{
        background: darkMode ? "#1e1e1e" : "#fff",
        borderRadius: 16,
        overflow: "hidden",
        boxShadow: "0 4px 12px rgba(0,0,0,0.1)",
        transition: "transform 0.2s, box-shadow 0.2s",
        border: `2px solid ${getScoreColor(totalScore)}`,
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.transform = "translateY(-4px)";
        e.currentTarget.style.boxShadow = "0 8px 20px rgba(0,0,0,0.15)";
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.transform = "translateY(0)";
        e.currentTarget.style.boxShadow = "0 4px 12px rgba(0,0,0,0.1)";
      }}
    >
      {/* Header with Name and Score */}
      <div
        style={{
          padding: 20,
          borderBottom: `1px solid ${darkMode ? "#333" : "#eee"}`,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "start",
        }}
      >
        <div style={{ flex: 1 }}>
          <h3 style={{ margin: "0 0 8px 0", fontSize: 18, fontWeight: "bold" }}>
            {volunteer.name}
          </h3>
          <p style={{ margin: 0, fontSize: 12, opacity: 0.6 }}>
            📧 {volunteer.email}
          </p>
          <p style={{ margin: "8px 0 0 0", fontSize: 14, opacity: 0.7 }}>
            📍 {volunteer.location}
          </p>
        </div>

        {/* Score Badge */}
        <div
          style={{
            width: 70,
            height: 70,
            borderRadius: "50%",
            background: getScoreColor(totalScore),
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            color: "#fff",
            fontWeight: "bold",
            marginLeft: 16,
            flexShrink: 0,
          }}
        >
          <div style={{ fontSize: 24 }}>{totalScore}</div>
          <div style={{ fontSize: 10, opacity: 0.8 }}>Match %</div>
        </div>
      </div>

      {/* Skills */}
      <div
        style={{
          padding: 16,
          borderBottom: `1px solid ${darkMode ? "#333" : "#eee"}`,
        }}
      >
        <h4 style={{ margin: "0 0 12px 0", fontSize: 13, fontWeight: 600, opacity: 0.7 }}>
          💼 SKILLS
        </h4>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {volunteer.skills.length > 0 ? (
            volunteer.skills.map((skill, i) => (
              <div
                key={i}
                style={{
                  background: matchingSkills.includes(skill) ? "#e8f5e9" : darkMode ? "#333" : "#f0f0f0",
                  color: matchingSkills.includes(skill) ? "#2e7d32" : darkMode ? "#fff" : "#000",
                  padding: "6px 12px",
                  borderRadius: 20,
                  fontSize: 12,
                  fontWeight: 500,
                  border: matchingSkills.includes(skill) ? "1px solid #2e7d32" : "none",
                }}
              >
                {matchingSkills.includes(skill) ? "✓ " : ""}{skill}
              </div>
            ))
          ) : (
            <p style={{ fontSize: 12, opacity: 0.5 }}>No skills listed</p>
          )}
        </div>
      </div>

      {/* Quick Indicators */}
      <div
        style={{
          padding: 16,
          borderBottom: `1px solid ${darkMode ? "#333" : "#eee"}`,
          display: "flex",
          gap: 12,
          flexWrap: "wrap",
        }}
      >
        {matchingSkills.length > 0 && (
          <div
            style={{
              background: "#e8f5e9",
              color: "#2e7d32",
              padding: "6px 12px",
              borderRadius: 20,
              fontSize: 12,
              fontWeight: 500,
            }}
          >
            ✓ {matchingSkills.length} skill match{matchingSkills.length !== 1 ? "es" : ""}
          </div>
        )}

        {breakdown?.location?.score > 0 && (
          <div
            style={{
              background: "#e3f2fd",
              color: "#1565c0",
              padding: "6px 12px",
              borderRadius: 20,
              fontSize: 12,
              fontWeight: 500,
            }}
          >
            📍 Location match
          </div>
        )}
      </div>

      {/* Expandable Details */}
      <div
        style={{
          maxHeight: expanded ? 500 : 0,
          overflow: "hidden",
          transition: "max-height 0.3s",
          borderBottom: expanded ? `1px solid ${darkMode ? "#333" : "#eee"}` : "none",
        }}
      >
        <div style={{ padding: 16 }}>
          <h4 style={{ margin: "0 0 12px 0" }}>📊 Match Breakdown</h4>

          {/* Skills Score */}
          <div style={{ marginBottom: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
              <span style={{ fontWeight: 500 }}>Skills Match</span>
              <span style={{ fontWeight: 600 }}>
                {breakdown?.skills?.score}/{breakdown?.skills?.weight} pts
              </span>
            </div>
            <ProgressBar
              percentage={breakdown?.skills?.percentage || 0}
              color="#4caf50"
            />
            {matchingSkills.length > 0 && (
              <p style={{ fontSize: 12, margin: "8px 0 0 0", opacity: 0.7 }}>
                Matched: {matchingSkills.join(", ")}
              </p>
            )}
          </div>

          {/* Location Score */}
          <div style={{ marginBottom: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
              <span style={{ fontWeight: 500 }}>Location Match</span>
              <span style={{ fontWeight: 600 }}>
                {breakdown?.location?.score}/{breakdown?.location?.weight} pts
              </span>
            </div>
            <ProgressBar
              percentage={breakdown?.location?.percentage || 0}
              color="#2196f3"
            />
          </div>

          {/* Total Score */}
          <div
            style={{
              padding: 12,
              background: darkMode ? "#333" : "#f5f5f5",
              borderRadius: 8,
              textAlign: "center",
            }}
          >
            <strong>Total Score: {breakdown?.total?.score}/100</strong>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div
        style={{
          padding: 16,
          display: "flex",
          gap: 12,
          justifyContent: "space-between",
        }}
      >
        <button
          onClick={onToggle}
          style={{
            flex: 1,
            padding: "10px 16px",
            borderRadius: 8,
            background: "transparent",
            color: "#2e7d32",
            border: "2px solid #2e7d32",
            cursor: "pointer",
            fontWeight: 500,
          }}
        >
          {expanded ? "Hide Details" : "View Breakdown"}
        </button>

        <button
          style={{
            flex: 1,
            padding: "10px 16px",
            borderRadius: 8,
            background: "#2e7d32",
            color: "#fff",
            border: "none",
            cursor: "pointer",
            fontWeight: 500,
          }}
        >
          Contact
        </button>
      </div>
    </div>
  );
};

const ProgressBar = ({ percentage, color }) => {
  return (
    <div
      style={{
        height: 8,
        background: "#e0e0e0",
        borderRadius: 4,
        overflow: "hidden",
      }}
    >
      <div
        style={{
          height: "100%",
          width: `${Math.min(percentage, 100)}%`,
          background: color,
          transition: "width 0.3s",
        }}
      />
    </div>
  );
};

export default MatchedVolunteers;
