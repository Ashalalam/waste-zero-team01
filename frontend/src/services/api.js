import axios from "axios";

const API = axios.create({
  baseURL: "http://localhost:5000/api",
});

// Attach token automatically
API.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Add response error handler
API.interceptors.response.use(
  (response) => response,
  (error) => {
    console.error("API Error Details:", {
      status: error.response?.status,
      statusText: error.response?.statusText,
      message: error.response?.data?.message,
      data: error.response?.data,
      error: error.message,
    });
    return Promise.reject(error);
  }
);

export default API;

// ── AUTH ──────────────────────────────────────────────────────
export const registerUser = (data) => API.post("/auth/register", data);
export const loginUser = (data) => API.post("/auth/login", data);

// ── OPPORTUNITIES ─────────────────────────────────────────────
export const getAllOpportunities = () => API.get("/opportunities");

export const getAllOpportunitiesForNgo = () =>
  API.get("/opportunities/my-opportunities");

export const getMyOpportunities = () =>
  API.get("/opportunities/my-opportunities");

export const getOpportunityApplicants = (id) =>
  API.get(`/opportunities/${id}/applicants`);

export const getOpportunityById = (id) =>
  API.get(`/opportunities/${id}`);

export const createOpportunity = (data) =>
  API.post("/opportunities", data);

export const updateOpportunity = (id, data) =>
  API.put(`/opportunities/${id}`, data);

export const deleteOpportunity = (id) =>
  API.delete(`/opportunities/${id}`);

// ✅ KEEP ONLY THIS VERSION (supports formData also)
export const applyToOpportunity = (id, data = {}) =>
  API.post(`/opportunities/${id}/apply`, data);

export const getMyApplications = () =>
  API.get("/opportunities/my-applications");

// ── MESSAGING ─────────────────────────────────────────────
export const sendMessage = (payload) =>
  API.post("/messages", payload);

export const getMessages = (userId) =>
  API.get(`/messages/${userId}`);

export const getConversations = () =>
  API.get("/messages");

export const getMessageHistory = (userId, limit = 50, skip = 0) =>
  API.get(`/messages/${userId}?limit=${limit}&skip=${skip}`);

export const searchUsers = (query) =>
  API.get(`/users/search/${query}`);

// ── MATCHING ──────────────────────────────────────────────
export const getVolunteerMatches = () =>
  API.get("/matches");

export const getNgoMatchedVolunteers = (opportunityId) =>
  API.get(`/matches/${opportunityId}`);

export const getMatchingConfig = () =>
  API.get("/matches/config");