import { useState, useEffect, useCallback, createContext, useContext } from "react";

// ── Inline mock API (replace with real axios calls in production) ─────────────
const MOCK_DELAY = 600;
const delay = (ms) => new Promise((r) => setTimeout(r, ms));

let _users = [{ id: "u1", name: "Dev User", email: "dev@umtech.io", role: "developer", created_at: new Date().toISOString() }];
let _snippets = [
  { id: "s1", user_id: "u1", title: "Fibonacci Sequence", language: "python", content: "def fib(n):\n    if n <= 1:\n        return n\n    a, b = 0, 1\n    for _ in range(2, n+1):\n        a, b = b, a + b\n    return b\n\nprint([fib(i) for i in range(10)])", description: "Iterative fibonacci", tags: "math,algorithms", created_at: new Date(Date.now()-86400000).toISOString(), updated_at: new Date(Date.now()-86400000).toISOString(), suggestion_count: 2 },
  { id: "s2", user_id: "u1", title: "Fetch with Error Handling", language: "javascript", content: "async function fetchData(url) {\n  const res = await fetch(url)\n  const data = await res.json()\n  return data\n}", description: "Simple fetch wrapper", tags: "async,http", created_at: new Date(Date.now()-3600000).toISOString(), updated_at: new Date(Date.now()-3600000).toISOString(), suggestion_count: 0 },
];
let _suggestions = [
  { id: "sg1", snippet_id: "s1", suggestion_type: "optimize", suggestion_content: "from functools import lru_cache\n\n@lru_cache(maxsize=None)\ndef fib(n: int) -> int:\n    \"\"\"Compute nth Fibonacci number with memoization.\"\"\"\n    if n <= 1:\n        return n\n    return fib(n - 1) + fib(n - 2)\n\nif __name__ == '__main__':\n    print([fib(i) for i in range(10)])", explanation: "Added LRU cache decorator for memoization, reducing time complexity from O(n) to O(1) for repeated calls. Added type hints and docstring.", ai_model: "claude-sonnet-4-20250514", ai_provider: "anthropic", accepted: null, created_at: new Date(Date.now()-3000000).toISOString() },
  { id: "sg2", snippet_id: "s1", suggestion_type: "docstring", suggestion_content: "def fib(n: int) -> int:\n    \"\"\"\n    Compute the nth Fibonacci number iteratively.\n    \n    Args:\n        n: Non-negative integer index in the sequence.\n    \n    Returns:\n        The nth Fibonacci number.\n    \n    Example:\n        >>> fib(10)\n        55\n    \"\"\"\n    if n <= 1:\n        return n\n    a, b = 0, 1\n    for _ in range(2, n + 1):\n        a, b = b, a + b\n    return b", explanation: "Added comprehensive docstring with type hints, parameter descriptions, return value, and a usage example.", ai_model: "claude-sonnet-4-20250514", ai_provider: "anthropic", accepted: null, created_at: new Date(Date.now()-1800000).toISOString() },
];

const mockAuth = {
  login: async (email, password) => {
    await delay(MOCK_DELAY);
    const user = _users.find(u => u.email === email);
    if (!user || password !== "password123") throw new Error("Invalid credentials");
    return { access_token: "mock-jwt-token", user };
  },
  register: async (name, email, password) => {
    await delay(MOCK_DELAY);
    if (_users.find(u => u.email === email)) throw new Error("Email already registered");
    const user = { id: `u${Date.now()}`, name, email, role: "developer", created_at: new Date().toISOString() };
    _users.push(user);
    return { access_token: "mock-jwt-token", user };
  },
};

const mockSnippets = {
  list: async () => { await delay(MOCK_DELAY); return _snippets.filter(s => s.user_id === "u1"); },
  get: async (id) => { await delay(MOCK_DELAY/2); return _snippets.find(s => s.id === id); },
  create: async (data) => {
    await delay(MOCK_DELAY);
    const s = { id: `s${Date.now()}`, user_id: "u1", ...data, created_at: new Date().toISOString(), updated_at: new Date().toISOString(), suggestion_count: 0 };
    _snippets.unshift(s); return s;
  },
  update: async (id, data) => {
    await delay(MOCK_DELAY);
    const idx = _snippets.findIndex(s => s.id === id);
    _snippets[idx] = { ..._snippets[idx], ...data, updated_at: new Date().toISOString() };
    return _snippets[idx];
  },
  delete: async (id) => { await delay(MOCK_DELAY); _snippets = _snippets.filter(s => s.id !== id); },
};

const mockSuggestions = {
  list: async (sid) => { await delay(MOCK_DELAY/2); return _suggestions.filter(s => s.snippet_id === sid); },
  generate: async (sid, { suggestion_type, ai_provider }) => {
    await delay(MOCK_DELAY * 3); // simulate AI
    const snippet = _snippets.find(s => s.id === sid);
    const sg = {
      id: `sg${Date.now()}`, snippet_id: sid, suggestion_type,
      suggestion_content: `// ✨ AI-generated ${suggestion_type}\n// Provider: ${ai_provider}\n\n${snippet.content}`,
      explanation: `This is a mock AI ${suggestion_type} suggestion. In production, this would call the ${ai_provider} API with your real code.`,
      ai_model: ai_provider === "anthropic" ? "claude-sonnet-4-20250514" : "gpt-4o",
      ai_provider, accepted: null, created_at: new Date().toISOString(),
    };
    _suggestions.unshift(sg);
    const s = _snippets.find(x => x.id === sid);
    if (s) s.suggestion_count = (s.suggestion_count || 0) + 1;
    return sg;
  },
  accept: async (sid, sgid, accepted) => {
    await delay(MOCK_DELAY);
    const idx = _suggestions.findIndex(s => s.id === sgid);
    _suggestions[idx] = { ..._suggestions[idx], accepted };
    if (accepted) {
      const si = _snippets.findIndex(s => s.id === sid);
      if (si >= 0) _snippets[si].content = _suggestions[idx].suggestion_content;
    }
    return _suggestions[idx];
  },
};

// ── Auth Context ──────────────────────────────────────────────────────────────
const AuthContext = createContext(null);
function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(false);

  const login = useCallback(async (email, password) => {
    const res = await mockAuth.login(email, password);
    setUser(res.user); return res.user;
  }, []);
  const register = useCallback(async (name, email, password) => {
    const res = await mockAuth.register(name, email, password);
    setUser(res.user); return res.user;
  }, []);
  const logout = useCallback(() => setUser(null), []);

  return <AuthContext.Provider value={{ user, loading, login, register, logout }}>{children}</AuthContext.Provider>;
}
const useAuth = () => useContext(AuthContext);

// ── Toast ─────────────────────────────────────────────────────────────────────
function useToast() {
  const [toasts, setToasts] = useState([]);
  const show = useCallback((msg, type = "success") => {
    const id = Date.now();
    setToasts(t => [...t, { id, msg, type }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 3500);
  }, []);
  return { toasts, show };
}

function ToastContainer({ toasts }) {
  return (
    <div style={{ position: "fixed", bottom: 24, right: 24, zIndex: 9999, display: "flex", flexDirection: "column", gap: 8 }}>
      {toasts.map(t => (
        <div key={t.id} style={{
          padding: "12px 20px", borderRadius: 10, fontFamily: "'DM Sans', sans-serif", fontSize: 14,
          fontWeight: 500, maxWidth: 340, boxShadow: "0 8px 32px rgba(0,0,0,0.3)",
          background: t.type === "error" ? "#ef4444" : t.type === "warning" ? "#f59e0b" : "#14b8a6",
          color: "#fff", animation: "slideIn 0.3s ease",
        }}>
          {t.msg}
        </div>
      ))}
    </div>
  );
}

// ── Language Badge ────────────────────────────────────────────────────────────
const LANG_COLORS = {
  python: "#3b82f6", javascript: "#f59e0b", typescript: "#6366f1",
  java: "#ef4444", rust: "#f97316", go: "#06b6d4", cpp: "#8b5cf6",
  default: "#6b7280",
};
function LangBadge({ lang }) {
  const color = LANG_COLORS[lang?.toLowerCase()] || LANG_COLORS.default;
  return (
    <span style={{ background: color + "22", color, border: `1px solid ${color}44`, borderRadius: 6, padding: "2px 8px", fontSize: 12, fontFamily: "monospace", fontWeight: 600 }}>
      {lang || "text"}
    </span>
  );
}

// ── Type Badge ────────────────────────────────────────────────────────────────
const TYPE_STYLES = {
  refactor: { bg: "#14b8a644", color: "#14b8a6", label: "⚙ Refactor" },
  bugfix: { bg: "#ef444444", color: "#ef4444", label: "🐛 Bug Fix" },
  optimize: { bg: "#f59e0b44", color: "#f59e0b", label: "⚡ Optimize" },
  docstring: { bg: "#8b5cf644", color: "#8b5cf6", label: "📝 Docstring" },
  explain: { bg: "#06b6d444", color: "#06b6d4", label: "💡 Explain" },
};
function TypeBadge({ type }) {
  const s = TYPE_STYLES[type] || { bg: "#6b728044", color: "#6b7280", label: type };
  return <span style={{ background: s.bg, color: s.color, borderRadius: 6, padding: "3px 10px", fontSize: 12, fontWeight: 700 }}>{s.label}</span>;
}

// ── Code Block ────────────────────────────────────────────────────────────────
function CodeBlock({ code, lang, maxHeight = 320 }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  };
  return (
    <div style={{ position: "relative", borderRadius: 10, overflow: "hidden", background: "#0d1117", border: "1px solid #30363d" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 16px", background: "#161b22", borderBottom: "1px solid #30363d" }}>
        <LangBadge lang={lang} />
        <button onClick={copy} style={{ background: copied ? "#14b8a633" : "transparent", color: copied ? "#14b8a6" : "#8b949e", border: "none", cursor: "pointer", padding: "4px 12px", borderRadius: 6, fontSize: 12, fontFamily: "'DM Sans', sans-serif", fontWeight: 600 }}>
          {copied ? "✓ Copied" : "Copy"}
        </button>
      </div>
      <pre style={{ margin: 0, padding: 16, overflow: "auto", maxHeight, fontSize: 13, lineHeight: 1.6, fontFamily: "'JetBrains Mono', 'Fira Code', monospace", color: "#e6edf3", whiteSpace: "pre-wrap", wordBreak: "break-all" }}>
        {code}
      </pre>
    </div>
  );
}

// ── Spinner ───────────────────────────────────────────────────────────────────
function Spinner({ size = 20 }) {
  return (
    <div style={{ width: size, height: size, border: `2px solid #14b8a633`, borderTop: `2px solid #14b8a6`, borderRadius: "50%", animation: "spin 0.8s linear infinite" }} />
  );
}

// ── Modal ─────────────────────────────────────────────────────────────────────
function Modal({ open, onClose, title, children, width = 560 }) {
  useEffect(() => {
    const h = (e) => { if (e.key === "Escape") onClose(); };
    if (open) document.addEventListener("keydown", h);
    return () => document.removeEventListener("keydown", h);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(10,15,30,0.85)", backdropFilter: "blur(4px)", padding: 16 }} onClick={onClose}>
      <div style={{ background: "#0f172a", border: "1px solid #1e293b", borderRadius: 16, width: "100%", maxWidth: width, boxShadow: "0 25px 80px rgba(0,0,0,0.6)", animation: "modalIn 0.2s ease" }} onClick={e => e.stopPropagation()}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "20px 24px", borderBottom: "1px solid #1e293b" }}>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: "#f1f5f9", fontFamily: "'Space Grotesk', sans-serif" }}>{title}</h2>
          <button onClick={onClose} style={{ background: "none", border: "none", color: "#64748b", cursor: "pointer", fontSize: 22, lineHeight: 1 }}>×</button>
        </div>
        <div style={{ padding: 24 }}>{children}</div>
      </div>
    </div>
  );
}

// ── Input ─────────────────────────────────────────────────────────────────────
function Input({ label, error, ...props }) {
  return (
    <div style={{ marginBottom: 16 }}>
      {label && <label style={{ display: "block", marginBottom: 6, fontSize: 13, fontWeight: 600, color: "#94a3b8" }}>{label}</label>}
      {props.type === "textarea" ? (
        <textarea {...props} type={undefined} style={{ width: "100%", padding: "10px 14px", background: "#1e293b", border: `1px solid ${error ? "#ef4444" : "#334155"}`, borderRadius: 8, color: "#f1f5f9", fontSize: 14, fontFamily: "inherit", outline: "none", resize: "vertical", minHeight: 90, boxSizing: "border-box" }} />
      ) : (
        <input {...props} style={{ width: "100%", padding: "10px 14px", background: "#1e293b", border: `1px solid ${error ? "#ef4444" : "#334155"}`, borderRadius: 8, color: "#f1f5f9", fontSize: 14, fontFamily: "inherit", outline: "none", boxSizing: "border-box" }} />
      )}
      {error && <p style={{ margin: "4px 0 0", fontSize: 12, color: "#ef4444" }}>{error}</p>}
    </div>
  );
}

function Select({ label, children, ...props }) {
  return (
    <div style={{ marginBottom: 16 }}>
      {label && <label style={{ display: "block", marginBottom: 6, fontSize: 13, fontWeight: 600, color: "#94a3b8" }}>{label}</label>}
      <select {...props} style={{ width: "100%", padding: "10px 14px", background: "#1e293b", border: "1px solid #334155", borderRadius: 8, color: "#f1f5f9", fontSize: 14, fontFamily: "inherit", outline: "none", cursor: "pointer" }}>
        {children}
      </select>
    </div>
  );
}

function Button({ children, variant = "primary", loading, disabled, ...props }) {
  const styles = {
    primary: { background: "linear-gradient(135deg, #14b8a6, #0d9488)", color: "#fff", border: "none" },
    secondary: { background: "#1e293b", color: "#94a3b8", border: "1px solid #334155" },
    danger: { background: "#ef444420", color: "#ef4444", border: "1px solid #ef444440" },
    ghost: { background: "transparent", color: "#64748b", border: "none" },
  };
  return (
    <button {...props} disabled={disabled || loading} style={{
      ...styles[variant], padding: "10px 20px", borderRadius: 8, fontFamily: "'DM Sans', sans-serif",
      fontWeight: 600, fontSize: 14, cursor: disabled || loading ? "not-allowed" : "pointer",
      opacity: disabled ? 0.5 : 1, display: "inline-flex", alignItems: "center", gap: 8, transition: "opacity 0.2s",
    }}>
      {loading && <Spinner size={14} />}
      {children}
    </button>
  );
}

// ── Navbar ────────────────────────────────────────────────────────────────────
function Navbar({ page, setPage }) {
  const { user, logout } = useAuth();
  return (
    <nav style={{ background: "#0f172a", borderBottom: "1px solid #1e293b", padding: "0 24px", height: 60, display: "flex", alignItems: "center", justifyContent: "space-between", position: "sticky", top: 0, zIndex: 100 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 32 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer" }} onClick={() => setPage("dashboard")}>
          <div style={{ width: 32, height: 32, background: "linear-gradient(135deg, #14b8a6, #6366f1)", borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16 }}>⚡</div>
          <span style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: 16, color: "#f1f5f9" }}>UM Tech <span style={{ color: "#14b8a6" }}>DevFlow</span></span>
        </div>
        <div style={{ display: "flex", gap: 4 }}>
          {["dashboard", "snippets"].map(p => (
            <button key={p} onClick={() => setPage(p)} style={{ background: page === p ? "#1e293b" : "transparent", color: page === p ? "#14b8a6" : "#64748b", border: "none", padding: "6px 14px", borderRadius: 7, cursor: "pointer", fontFamily: "'DM Sans', sans-serif", fontWeight: 600, fontSize: 13, textTransform: "capitalize" }}>
              {p}
            </button>
          ))}
        </div>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <div style={{ width: 32, height: 32, borderRadius: "50%", background: "linear-gradient(135deg, #14b8a6, #6366f1)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 700, color: "#fff" }}>
            {user?.name?.[0]?.toUpperCase()}
          </div>
          <span style={{ color: "#94a3b8", fontSize: 13, fontWeight: 600 }}>{user?.name}</span>
        </div>
        <Button variant="ghost" onClick={logout} style={{ color: "#64748b", fontSize: 13 }}>Logout</Button>
      </div>
    </nav>
  );
}

// ── Dashboard Page ────────────────────────────────────────────────────────────
function Dashboard({ snippets, loading, setPage, setSelectedSnippet }) {
  const stats = [
    { label: "Total Snippets", value: snippets.length, icon: "📄", color: "#14b8a6" },
    { label: "AI Suggestions", value: snippets.reduce((a, s) => a + (s.suggestion_count || 0), 0), icon: "✨", color: "#6366f1" },
    { label: "Languages Used", value: new Set(snippets.map(s => s.language).filter(Boolean)).size, icon: "🔤", color: "#f59e0b" },
  ];

  const recent = snippets.slice(0, 5);

  return (
    <div style={{ padding: "32px 24px", maxWidth: 1100, margin: "0 auto" }}>
      <div style={{ marginBottom: 32 }}>
        <h1 style={{ margin: "0 0 6px", fontSize: 28, fontWeight: 800, color: "#f1f5f9", fontFamily: "'Space Grotesk', sans-serif" }}>Developer Dashboard</h1>
        <p style={{ margin: 0, color: "#64748b", fontSize: 15 }}>Manage your code snippets and AI-powered insights</p>
      </div>

      {/* Stats */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16, marginBottom: 32 }}>
        {stats.map(s => (
          <div key={s.label} style={{ background: "#0f172a", border: "1px solid #1e293b", borderRadius: 14, padding: 24 }}>
            <div style={{ fontSize: 28, marginBottom: 8 }}>{s.icon}</div>
            <div style={{ fontSize: 36, fontWeight: 800, color: s.color, fontFamily: "'Space Grotesk', sans-serif" }}>{loading ? "—" : s.value}</div>
            <div style={{ fontSize: 13, color: "#64748b", marginTop: 4, fontWeight: 600 }}>{s.label}</div>
          </div>
        ))}
      </div>

      {/* Recent Snippets */}
      <div style={{ background: "#0f172a", border: "1px solid #1e293b", borderRadius: 14, overflow: "hidden" }}>
        <div style={{ padding: "16px 24px", borderBottom: "1px solid #1e293b", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: "#f1f5f9", fontFamily: "'Space Grotesk', sans-serif" }}>Recent Snippets</h2>
          <Button variant="secondary" onClick={() => setPage("snippets")} style={{ fontSize: 13, padding: "6px 14px" }}>View All →</Button>
        </div>
        {loading ? (
          <div style={{ padding: 48, display: "flex", justifyContent: "center" }}><Spinner size={32} /></div>
        ) : recent.length === 0 ? (
          <div style={{ padding: 48, textAlign: "center", color: "#475569" }}>
            <div style={{ fontSize: 40, marginBottom: 12 }}>📭</div>
            <p>No snippets yet. Create your first one!</p>
          </div>
        ) : (
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ borderBottom: "1px solid #1e293b" }}>
                {["Title", "Language", "AI Suggestions", "Updated"].map(h => (
                  <th key={h} style={{ padding: "12px 24px", textAlign: "left", fontSize: 12, fontWeight: 700, color: "#475569", textTransform: "uppercase", letterSpacing: "0.05em" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {recent.map(s => (
                <tr key={s.id} onClick={() => { setSelectedSnippet(s); setPage("snippet-detail"); }}
                  style={{ borderBottom: "1px solid #0f172a", cursor: "pointer" }}
                  onMouseEnter={e => e.currentTarget.style.background = "#1e293b20"}
                  onMouseLeave={e => e.currentTarget.style.background = ""}>
                  <td style={{ padding: "14px 24px", color: "#e2e8f0", fontWeight: 600, fontSize: 14 }}>{s.title}</td>
                  <td style={{ padding: "14px 24px" }}><LangBadge lang={s.language} /></td>
                  <td style={{ padding: "14px 24px", color: s.suggestion_count > 0 ? "#14b8a6" : "#475569", fontWeight: 700 }}>
                    {s.suggestion_count > 0 ? `✨ ${s.suggestion_count}` : "—"}
                  </td>
                  <td style={{ padding: "14px 24px", color: "#475569", fontSize: 13 }}>{new Date(s.updated_at).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

// ── Snippets List Page ────────────────────────────────────────────────────────
function SnippetsList({ snippets, loading, onDelete, onCreate, setPage, setSelectedSnippet }) {
  const [search, setSearch] = useState("");
  const [langFilter, setLangFilter] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ title: "", language: "python", content: "", description: "", tags: "" });
  const [creating, setCreating] = useState(false);
  const { toasts, show: showToast } = useToast();

  const langs = [...new Set(snippets.map(s => s.language).filter(Boolean))];
  const filtered = snippets.filter(s =>
    (s.title.toLowerCase().includes(search.toLowerCase()) || (s.description || "").toLowerCase().includes(search.toLowerCase())) &&
    (!langFilter || s.language === langFilter)
  );

  const handleCreate = async () => {
    if (!form.title.trim() || !form.content.trim()) { showToast("Title and content required", "error"); return; }
    setCreating(true);
    try {
      await onCreate(form);
      setShowCreate(false);
      setForm({ title: "", language: "python", content: "", description: "", tags: "" });
      showToast("Snippet created! 🎉");
    } catch (e) { showToast(e.message, "error"); }
    finally { setCreating(false); }
  };

  return (
    <div style={{ padding: "32px 24px", maxWidth: 1100, margin: "0 auto" }}>
      <ToastContainer toasts={toasts} />
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 24 }}>
        <div>
          <h1 style={{ margin: "0 0 4px", fontSize: 26, fontWeight: 800, color: "#f1f5f9", fontFamily: "'Space Grotesk', sans-serif" }}>Code Snippets</h1>
          <p style={{ margin: 0, color: "#64748b", fontSize: 14 }}>{snippets.length} snippets</p>
        </div>
        <Button onClick={() => setShowCreate(true)}>+ New Snippet</Button>
      </div>

      {/* Filters */}
      <div style={{ display: "flex", gap: 12, marginBottom: 20 }}>
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search snippets..."
          style={{ flex: 1, padding: "10px 16px", background: "#0f172a", border: "1px solid #1e293b", borderRadius: 10, color: "#f1f5f9", fontSize: 14, fontFamily: "inherit", outline: "none" }} />
        <select value={langFilter} onChange={e => setLangFilter(e.target.value)}
          style={{ padding: "10px 14px", background: "#0f172a", border: "1px solid #1e293b", borderRadius: 10, color: langFilter ? "#f1f5f9" : "#64748b", fontSize: 14, fontFamily: "inherit", cursor: "pointer" }}>
          <option value="">All Languages</option>
          {langs.map(l => <option key={l} value={l}>{l}</option>)}
        </select>
      </div>

      {/* Grid */}
      {loading ? (
        <div style={{ display: "flex", justifyContent: "center", padding: 64 }}><Spinner size={36} /></div>
      ) : filtered.length === 0 ? (
        <div style={{ textAlign: "center", padding: 64, color: "#475569" }}>
          <div style={{ fontSize: 48, marginBottom: 12 }}>🔍</div>
          <p style={{ fontSize: 16 }}>No snippets found</p>
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: 16 }}>
          {filtered.map(s => (
            <div key={s.id} style={{ background: "#0f172a", border: "1px solid #1e293b", borderRadius: 14, overflow: "hidden", cursor: "pointer", transition: "border-color 0.2s, transform 0.2s" }}
              onClick={() => { setSelectedSnippet(s); setPage("snippet-detail"); }}
              onMouseEnter={e => { e.currentTarget.style.borderColor = "#14b8a666"; e.currentTarget.style.transform = "translateY(-2px)"; }}
              onMouseLeave={e => { e.currentTarget.style.borderColor = "#1e293b"; e.currentTarget.style.transform = ""; }}>
              <div style={{ padding: "16px 20px", borderBottom: "1px solid #1e293b" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 }}>
                  <span style={{ fontWeight: 700, color: "#f1f5f9", fontSize: 15, fontFamily: "'Space Grotesk', sans-serif" }}>{s.title}</span>
                  <LangBadge lang={s.language} />
                </div>
                {s.description && <p style={{ margin: 0, fontSize: 13, color: "#64748b", lineHeight: 1.5 }}>{s.description}</p>}
              </div>
              <pre style={{ margin: 0, padding: "12px 20px", fontSize: 12, color: "#94a3b8", fontFamily: "monospace", overflow: "hidden", maxHeight: 80, background: "#080d1a", lineHeight: 1.5, whiteSpace: "pre-wrap" }}>
                {s.content.slice(0, 200)}
              </pre>
              <div style={{ padding: "10px 20px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <span style={{ fontSize: 12, color: "#475569" }}>{new Date(s.created_at).toLocaleDateString()}</span>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  {s.suggestion_count > 0 && (
                    <span style={{ fontSize: 12, color: "#14b8a6", fontWeight: 700 }}>✨ {s.suggestion_count} suggestions</span>
                  )}
                  <button onClick={e => { e.stopPropagation(); onDelete(s.id); }}
                    style={{ background: "none", border: "none", cursor: "pointer", color: "#475569", fontSize: 14, padding: "2px 6px", borderRadius: 4 }}
                    onMouseEnter={e => e.target.style.color = "#ef4444"}
                    onMouseLeave={e => e.target.style.color = "#475569"}>
                    🗑
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Modal */}
      <Modal open={showCreate} onClose={() => setShowCreate(false)} title="New Code Snippet" width={600}>
        <Input label="Title *" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="e.g. Binary Search" />
        <Select label="Language" value={form.language} onChange={e => setForm({ ...form, language: e.target.value })}>
          {["python", "javascript", "typescript", "java", "go", "rust", "cpp", "csharp", "ruby", "php", "swift", "kotlin", "sql", "bash"].map(l => <option key={l} value={l}>{l}</option>)}
        </Select>
        <div style={{ marginBottom: 16 }}>
          <label style={{ display: "block", marginBottom: 6, fontSize: 13, fontWeight: 600, color: "#94a3b8" }}>Code *</label>
          <textarea value={form.content} onChange={e => setForm({ ...form, content: e.target.value })} placeholder="Paste your code here..."
            style={{ width: "100%", minHeight: 160, padding: "10px 14px", background: "#080d1a", border: "1px solid #334155", borderRadius: 8, color: "#e6edf3", fontSize: 13, fontFamily: "monospace", outline: "none", resize: "vertical", boxSizing: "border-box" }} />
        </div>
        <Input label="Description" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="What does this code do?" />
        <Input label="Tags (comma-separated)" value={form.tags} onChange={e => setForm({ ...form, tags: e.target.value })} placeholder="e.g. algorithms,sorting" />
        <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 8 }}>
          <Button variant="secondary" onClick={() => setShowCreate(false)}>Cancel</Button>
          <Button loading={creating} onClick={handleCreate}>Create Snippet</Button>
        </div>
      </Modal>
    </div>
  );
}

// ── Snippet Detail Page ───────────────────────────────────────────────────────
function SnippetDetail({ snippet: initialSnippet, onBack, showToast }) {
  const [snippet, setSnippet] = useState(initialSnippet);
  const [suggestions, setSuggestions] = useState([]);
  const [loadingSugs, setLoadingSugs] = useState(true);
  const [showAIModal, setShowAIModal] = useState(false);
  const [aiForm, setAIForm] = useState({ suggestion_type: "refactor", ai_provider: "anthropic" });
  const [generating, setGenerating] = useState(false);
  const [selectedSug, setSelectedSug] = useState(null);
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState({ title: snippet.title, description: snippet.description || "", tags: snippet.tags || "" });

  useEffect(() => {
    mockSuggestions.list(snippet.id).then(setSuggestions).finally(() => setLoadingSugs(false));
  }, [snippet.id]);

  const generate = async () => {
    setGenerating(true);
    try {
      const sg = await mockSuggestions.generate(snippet.id, aiForm);
      setSuggestions(prev => [sg, ...prev]);
      setSnippet(prev => ({ ...prev, suggestion_count: (prev.suggestion_count || 0) + 1 }));
      setShowAIModal(false);
      setSelectedSug(sg);
      showToast("AI suggestion generated! ✨");
    } catch (e) { showToast(e.message, "error"); }
    finally { setGenerating(false); }
  };

  const handleAccept = async (sg, accepted) => {
    try {
      const updated = await mockSuggestions.accept(snippet.id, sg.id, accepted);
      setSuggestions(prev => prev.map(s => s.id === sg.id ? updated : s));
      if (accepted) {
        setSnippet(prev => ({ ...prev, content: sg.suggestion_content }));
        showToast("Suggestion accepted and applied! 🎉");
      } else {
        showToast("Suggestion rejected");
      }
    } catch (e) { showToast(e.message, "error"); }
  };

  return (
    <div style={{ padding: "32px 24px", maxWidth: 1200, margin: "0 auto" }}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 28 }}>
        <div>
          <button onClick={onBack} style={{ background: "none", border: "none", color: "#64748b", cursor: "pointer", fontSize: 13, marginBottom: 8, padding: 0, fontFamily: "inherit" }}>← Back to Snippets</button>
          <h1 style={{ margin: "0 0 6px", fontSize: 24, fontWeight: 800, color: "#f1f5f9", fontFamily: "'Space Grotesk', sans-serif" }}>{snippet.title}</h1>
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            <LangBadge lang={snippet.language} />
            {snippet.tags?.split(",").filter(Boolean).map(t => (
              <span key={t} style={{ fontSize: 12, color: "#64748b", background: "#1e293b", padding: "2px 8px", borderRadius: 5 }}>#{t.trim()}</span>
            ))}
          </div>
        </div>
        <Button onClick={() => setShowAIModal(true)}>✨ Generate AI Suggestion</Button>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 380px", gap: 20 }}>
        {/* Left: Code */}
        <div>
          <div style={{ background: "#0f172a", border: "1px solid #1e293b", borderRadius: 14, overflow: "hidden" }}>
            <div style={{ padding: "14px 20px", borderBottom: "1px solid #1e293b", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontWeight: 700, color: "#94a3b8", fontSize: 13, textTransform: "uppercase", letterSpacing: "0.05em" }}>Current Code</span>
              <span style={{ fontSize: 12, color: "#475569" }}>Updated {new Date(snippet.updated_at).toLocaleString()}</span>
            </div>
            <CodeBlock code={snippet.content} lang={snippet.language} maxHeight={500} />
          </div>

          {/* Selected Suggestion Diff */}
          {selectedSug && (
            <div style={{ background: "#0f172a", border: "1px solid #1e293b", borderRadius: 14, overflow: "hidden", marginTop: 16 }}>
              <div style={{ padding: "14px 20px", borderBottom: "1px solid #1e293b", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <TypeBadge type={selectedSug.suggestion_type} />
                  <span style={{ fontSize: 12, color: "#64748b" }}>by {selectedSug.ai_provider}</span>
                </div>
                {selectedSug.accepted === null && (
                  <div style={{ display: "flex", gap: 8 }}>
                    <Button variant="danger" onClick={() => handleAccept(selectedSug, false)} style={{ padding: "6px 14px", fontSize: 13 }}>✕ Reject</Button>
                    <Button onClick={() => handleAccept(selectedSug, true)} style={{ padding: "6px 14px", fontSize: 13 }}>✓ Accept & Apply</Button>
                  </div>
                )}
                {selectedSug.accepted === true && <span style={{ color: "#14b8a6", fontWeight: 700, fontSize: 13 }}>✓ Applied</span>}
                {selectedSug.accepted === false && <span style={{ color: "#ef4444", fontWeight: 700, fontSize: 13 }}>✕ Rejected</span>}
              </div>
              {selectedSug.explanation && (
                <div style={{ padding: "14px 20px", background: "#0a0f1e", borderBottom: "1px solid #1e293b" }}>
                  <p style={{ margin: 0, fontSize: 13, color: "#94a3b8", lineHeight: 1.6 }}>💡 {selectedSug.explanation}</p>
                </div>
              )}
              <CodeBlock code={selectedSug.suggestion_content} lang={snippet.language} maxHeight={400} />
            </div>
          )}
        </div>

        {/* Right: Suggestions Panel */}
        <div>
          <div style={{ background: "#0f172a", border: "1px solid #1e293b", borderRadius: 14, overflow: "hidden" }}>
            <div style={{ padding: "14px 20px", borderBottom: "1px solid #1e293b" }}>
              <h3 style={{ margin: 0, fontSize: 14, fontWeight: 700, color: "#94a3b8", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                AI Suggestions ({suggestions.length})
              </h3>
            </div>
            {loadingSugs ? (
              <div style={{ padding: 32, display: "flex", justifyContent: "center" }}><Spinner /></div>
            ) : suggestions.length === 0 ? (
              <div style={{ padding: 32, textAlign: "center", color: "#475569" }}>
                <div style={{ fontSize: 32, marginBottom: 8 }}>✨</div>
                <p style={{ fontSize: 13, margin: 0 }}>No suggestions yet.<br />Generate your first AI suggestion!</p>
              </div>
            ) : (
              <div style={{ maxHeight: 600, overflowY: "auto" }}>
                {suggestions.map(sg => (
                  <div key={sg.id}
                    onClick={() => setSelectedSug(selectedSug?.id === sg.id ? null : sg)}
                    style={{
                      padding: "14px 20px", borderBottom: "1px solid #1e293b", cursor: "pointer",
                      background: selectedSug?.id === sg.id ? "#1e293b" : "transparent",
                      borderLeft: selectedSug?.id === sg.id ? "3px solid #14b8a6" : "3px solid transparent",
                    }}
                    onMouseEnter={e => { if (selectedSug?.id !== sg.id) e.currentTarget.style.background = "#1e293b40"; }}
                    onMouseLeave={e => { if (selectedSug?.id !== sg.id) e.currentTarget.style.background = "transparent"; }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                      <TypeBadge type={sg.suggestion_type} />
                      <span style={{ fontSize: 11, color: sg.accepted === true ? "#14b8a6" : sg.accepted === false ? "#ef4444" : "#475569", fontWeight: 700 }}>
                        {sg.accepted === true ? "✓ Applied" : sg.accepted === false ? "✕ Rejected" : "Pending"}
                      </span>
                    </div>
                    <div style={{ fontSize: 12, color: "#475569" }}>{new Date(sg.created_at).toLocaleString()}</div>
                    <div style={{ fontSize: 12, color: "#475569", marginTop: 2 }}>via {sg.ai_model}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* AI Modal */}
      <Modal open={showAIModal} onClose={() => setShowAIModal(false)} title="Generate AI Suggestion" width={480}>
        <div style={{ marginBottom: 20, padding: 16, background: "#080d1a", borderRadius: 10, border: "1px solid #1e293b" }}>
          <p style={{ margin: 0, fontSize: 12, color: "#64748b", lineHeight: 1.6 }}>AI will analyze your code and generate a suggestion based on the selected type. This uses real AI in production; the demo shows mock results.</p>
        </div>
        <Select label="Suggestion Type" value={aiForm.suggestion_type} onChange={e => setAIForm({ ...aiForm, suggestion_type: e.target.value })}>
          <option value="refactor">⚙ Refactor — Improve code structure & readability</option>
          <option value="bugfix">🐛 Bug Fix — Identify and fix issues</option>
          <option value="optimize">⚡ Optimize — Improve performance & complexity</option>
          <option value="docstring">📝 Add Docstrings — Generate documentation</option>
          <option value="explain">💡 Explain — Plain-English explanation</option>
        </Select>
        <Select label="AI Provider" value={aiForm.ai_provider} onChange={e => setAIForm({ ...aiForm, ai_provider: e.target.value })}>
          <option value="anthropic">🤖 Anthropic Claude (Sonnet)</option>
          <option value="openai">🧠 OpenAI GPT-4o</option>
        </Select>
        <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 8 }}>
          <Button variant="secondary" onClick={() => setShowAIModal(false)}>Cancel</Button>
          <Button loading={generating} onClick={generate}>
            {generating ? "Generating..." : "✨ Generate"}
          </Button>
        </div>
      </Modal>
    </div>
  );
}

// ── Auth Pages ────────────────────────────────────────────────────────────────
function AuthPage() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({ name: "", email: "dev@umtech.io", password: "password123" });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const submit = async () => {
    setError(""); setLoading(true);
    try {
      if (mode === "login") await login(form.email, form.password);
      else await register(form.name, form.email, form.password);
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  };

  return (
    <div style={{ minHeight: "100vh", background: "#080d1a", display: "flex", alignItems: "center", justifyContent: "center", padding: 16, position: "relative", overflow: "hidden" }}>
      {/* Background glow */}
      <div style={{ position: "absolute", width: 600, height: 600, borderRadius: "50%", background: "radial-gradient(circle, #14b8a615 0%, transparent 70%)", top: "50%", left: "50%", transform: "translate(-50%, -50%)", pointerEvents: "none" }} />

      <div style={{ width: "100%", maxWidth: 420, position: "relative" }}>
        {/* Logo */}
        <div style={{ textAlign: "center", marginBottom: 32 }}>
          <div style={{ width: 56, height: 56, background: "linear-gradient(135deg, #14b8a6, #6366f1)", borderRadius: 16, margin: "0 auto 16px", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 24 }}>⚡</div>
          <h1 style={{ margin: "0 0 4px", fontFamily: "'Space Grotesk', sans-serif", fontSize: 26, fontWeight: 800, color: "#f1f5f9" }}>UM Tech <span style={{ color: "#14b8a6" }}>DevFlow</span></h1>
          <p style={{ margin: 0, color: "#64748b", fontSize: 14 }}>AI-First Developer Workflow</p>
        </div>

        <div style={{ background: "#0f172a", border: "1px solid #1e293b", borderRadius: 20, padding: 32, boxShadow: "0 25px 80px rgba(0,0,0,0.5)" }}>
          {/* Tabs */}
          <div style={{ display: "flex", background: "#080d1a", borderRadius: 10, padding: 4, marginBottom: 28 }}>
            {["login", "register"].map(m => (
              <button key={m} onClick={() => { setMode(m); setError(""); }}
                style={{ flex: 1, padding: "8px 0", borderRadius: 8, border: "none", cursor: "pointer", fontFamily: "'DM Sans', sans-serif", fontWeight: 700, fontSize: 14, textTransform: "capitalize",
                  background: mode === m ? "#1e293b" : "transparent", color: mode === m ? "#14b8a6" : "#475569" }}>
                {m}
              </button>
            ))}
          </div>

          {error && <div style={{ marginBottom: 16, padding: "10px 14px", background: "#ef444420", border: "1px solid #ef444440", borderRadius: 8, color: "#ef4444", fontSize: 13 }}>{error}</div>}

          {mode === "register" && <Input label="Full Name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="John Doe" />}
          <Input label="Email" type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} placeholder="dev@company.io" />
          <Input label="Password" type="password" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} placeholder="••••••••" />

          <Button loading={loading} onClick={submit} style={{ width: "100%", justifyContent: "center", padding: "12px 20px", marginTop: 4 }}>
            {mode === "login" ? "Sign In" : "Create Account"}
          </Button>

          {mode === "login" && (
            <p style={{ margin: "16px 0 0", textAlign: "center", fontSize: 12, color: "#475569" }}>
              Demo: <code style={{ color: "#14b8a6" }}>dev@umtech.io / password123</code>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

// ── App Shell ─────────────────────────────────────────────────────────────────
function AppShell() {
  const { user, loading: authLoading } = useAuth();
  const [page, setPage] = useState("dashboard");
  const [snippets, setSnippets] = useState([]);
  const [loadingSnippets, setLoadingSnippets] = useState(true);
  const [selectedSnippet, setSelectedSnippet] = useState(null);
  const { toasts, show: showToast } = useToast();

  useEffect(() => {
    if (user) {
      setLoadingSnippets(true);
      mockSnippets.list().then(setSnippets).finally(() => setLoadingSnippets(false));
    }
  }, [user]);

  const onDelete = async (id) => {
    await mockSnippets.delete(id);
    setSnippets(prev => prev.filter(s => s.id !== id));
    showToast("Snippet deleted");
  };

  const onCreate = async (data) => {
    const s = await mockSnippets.create(data);
    setSnippets(prev => [s, ...prev]);
  };

  if (authLoading) return <div style={{ minHeight: "100vh", background: "#080d1a", display: "flex", alignItems: "center", justifyContent: "center" }}><Spinner size={40} /></div>;
  if (!user) return <AuthPage />;

  return (
    <div style={{ minHeight: "100vh", background: "#080d1a", fontFamily: "'DM Sans', sans-serif" }}>
      <ToastContainer toasts={toasts} />
      <Navbar page={page} setPage={(p) => { setPage(p); if (p !== "snippet-detail") setSelectedSnippet(null); }} />
      {page === "dashboard" && <Dashboard snippets={snippets} loading={loadingSnippets} setPage={setPage} setSelectedSnippet={setSelectedSnippet} />}
      {page === "snippets" && <SnippetsList snippets={snippets} loading={loadingSnippets} onDelete={onDelete} onCreate={onCreate} setPage={setPage} setSelectedSnippet={setSelectedSnippet} />}
      {page === "snippet-detail" && selectedSnippet && (
        <SnippetDetail snippet={selectedSnippet} onBack={() => setPage("snippets")} showToast={showToast} />
      )}
    </div>
  );
}

// ── CSS Keyframes ─────────────────────────────────────────────────────────────
const css = `
  @import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;700;800&family=DM+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap');
  * { box-sizing: border-box; }
  body { margin: 0; }
  @keyframes spin { to { transform: rotate(360deg); } }
  @keyframes slideIn { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
  @keyframes modalIn { from { opacity: 0; transform: scale(0.95); } to { opacity: 1; transform: scale(1); } }
  ::-webkit-scrollbar { width: 6px; height: 6px; }
  ::-webkit-scrollbar-track { background: #080d1a; }
  ::-webkit-scrollbar-thumb { background: #1e293b; border-radius: 3px; }
  ::-webkit-scrollbar-thumb:hover { background: #334155; }
  input:focus, select:focus, textarea:focus { border-color: #14b8a6 !important; box-shadow: 0 0 0 2px #14b8a620; }
`;

export default function App() {
  return (
    <>
      <style>{css}</style>
      <AuthProvider>
        <AppShell />
      </AuthProvider>
    </>
  );
}
