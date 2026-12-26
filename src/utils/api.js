const TOKEN_KEY = "skillpilot-auth-token";

export function getAuthToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || "";
  } catch {
    return "";
  }
}

export function setAuthToken(token) {
  try {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }
  } catch (error) {
    console.error("Unable to store auth token:", error);
  }
}

/**
 * Shared fetch wrapper for SkillPilot REST API endpoints.
 * Automatically attaches Bearer JWT when present and parses JSON responses.
 */
export async function apiRequest(path, options = {}) {
  const token = getAuthToken();
  const headers = {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  const response = await fetch(path, { ...options, headers });

  if (response.status === 204) {
    return null;
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 502 || response.status === 504) {
      throw new Error(
        "Cannot reach the backend server (port 5000). Start it with: cd server && npm run dev",
      );
    }
    throw new Error(data.error || `Request failed with status ${response.status}`);
  }

  return data;
}
