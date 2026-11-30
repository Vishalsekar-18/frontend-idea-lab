/**
 * HTTP client for the Django backend.
 * IDEA.html runs inside an iframe and reaches this instance as window.parent.ideaApi.
 *
 * VITE_API_BASE sets the backend, e.g. https://example.onrender.com/api.
 * Without it, requests go to /api on the same origin (proxied to Django by `npm run dev`).
 */
const BASE = (import.meta.env.VITE_API_BASE || "/api").replace(/\/+$/, "");
// Kept per tab, so different accounts can be open side by side.
const TOKEN_KEY = "ideaAuthToken";

try { localStorage.removeItem(TOKEN_KEY); } catch { /* old shared login; nothing to clear */ }

function readToken() {
  try { return sessionStorage.getItem(TOKEN_KEY); } catch { return null; }
}

let token = readToken();

function setToken(value) {
  token = value || null;
  try {
    if (token) sessionStorage.setItem(TOKEN_KEY, token);
    else sessionStorage.removeItem(TOKEN_KEY);
  } catch { /* storage unavailable: the session lasts until reload */ }
}

function fail(message, status = 0) {
  return Object.assign(new Error(message), { status });
}

async function send(method, path, body) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  // The iframe has its own FormData class, so instanceof would not match here.
  const isForm = typeof body?.append === "function";
  if (body && !isForm) headers["Content-Type"] = "application/json";
  let response;
  try {
    response = await fetch(BASE + path, {
      method, headers, credentials: "omit", cache: "no-store",
      body: body ? (isForm ? body : JSON.stringify(body)) : undefined
    });
  } catch {
    throw fail("Cannot reach the server. Check your connection and try again.");
  }
  if (response.ok) return response;
  const data = await response.json().catch(() => ({}));
  const details = Object.values(data.errors || {}).flat().join(" ");
  throw fail(details || data.message || data.error || `The server could not complete this request (${response.status}).`, response.status);
}

async function json(method, path, body) {
  const response = await send(method, path, body);
  try { return await response.json(); }
  catch { throw fail("The backend API was not found at this address."); }
}

async function signIn(path, payload) {
  setToken(null);
  const data = await json("POST", path, payload);
  if (!data.token) throw fail("The server did not return a session.");
  setToken(data.token);
}

const api = {
  hasToken: () => Boolean(token),
  clearToken: () => setToken(null),
  register: payload => signIn("/auth/register/", payload),
  login: (email, password) => signIn("/auth/login/", { email, password }),
  async logout() {
    const done = json("POST", "/auth/logout/", {}).catch(() => {});
    setToken(null);
    await done;
  },
  request: (method, path, body) => json(method, `/portal${path}`, body),
  /** Paths come from the API and already start with /portal. */
  file: async path => (await send("GET", path)).blob()
};

window.ideaApi = api;

export default api;
