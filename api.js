import axios from "axios";

const BASE_URL = process.env.REACT_APP_API_URL || "http://localhost:8000";

const api = axios.create({
  baseURL: BASE_URL,
  headers: { "Content-Type": "application/json" },
});

// Attach JWT on every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Redirect to login on 401
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      window.location.href = "/login";
    }
    return Promise.reject(err);
  }
);

// ── Auth ──────────────────────────────────────────────────────────────────────
export const authAPI = {
  register: (data) => api.post("/auth/register", data),
  login: (data) => api.post("/auth/login", data),
  me: () => api.get("/auth/me"),
};

// ── Snippets ─────────────────────────────────────────────────────────────────
export const snippetAPI = {
  list: () => api.get("/snippets"),
  get: (id) => api.get(`/snippets/${id}`),
  create: (data) => api.post("/snippets", data),
  update: (id, data) => api.put(`/snippets/${id}`, data),
  delete: (id) => api.delete(`/snippets/${id}`),
};

// ── AI Suggestions ────────────────────────────────────────────────────────────
export const suggestionAPI = {
  list: (snippetId) => api.get(`/snippets/${snippetId}/suggestions`),
  generate: (snippetId, data) => api.post(`/snippets/${snippetId}/suggestions`, data),
  accept: (snippetId, suggestionId, accepted) =>
    api.patch(`/snippets/${snippetId}/suggestions/${suggestionId}`, { accepted }),
};

export default api;
