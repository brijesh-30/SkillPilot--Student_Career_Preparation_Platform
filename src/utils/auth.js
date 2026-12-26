import { apiRequest, getAuthToken, setAuthToken } from "./api";
import { saveUserProfile } from "./careerTracks";
import { recordActivity } from "./recentActivity";
import { hydrateFromBackend } from "./sync";

const AUTH_KEY = "skillpilot-auth-session";
export const AUTH_EVENT = "skillpilot-auth-changed";

const guestAuth = {
  isLoggedIn: false,
  email: "",
  loginTime: null,
};

export function getAuthStatus() {
  try {
    const token = getAuthToken();
    const saved = localStorage.getItem(AUTH_KEY);
    if (saved && token) {
      const parsed = JSON.parse(saved);
      if (parsed && typeof parsed === "object") {
        return { ...parsed, isLoggedIn: true };
      }
    }
  } catch (e) {
    console.error("Unable to read auth status:", e);
  }
  return guestAuth;
}

export function saveAuthStatus(status) {
  try {
    const updated = { ...guestAuth, ...status };
    localStorage.setItem(AUTH_KEY, JSON.stringify(updated));
    window.dispatchEvent(new CustomEvent(AUTH_EVENT, { detail: updated }));
    return updated;
  } catch (e) {
    console.error("Unable to save auth status:", e);
    return guestAuth;
  }
}

async function applyAuthenticatedSession({ token, user }, seedDefaultTrackIfEmpty = false) {
  setAuthToken(token);
  if (user) {
    saveUserProfile(user);
  }
  const session = saveAuthStatus({
    isLoggedIn: true,
    email: user?.email || "",
    loginTime: new Date().toISOString(),
  });
  await hydrateFromBackend({ seedDefaultTrackIfEmpty });
  return session;
}

export async function loginWithBackend({ email, password }) {
  const data = await apiRequest("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
  return applyAuthenticatedSession(data, false);
}

export async function registerWithBackend({
  name,
  email,
  password,
  college,
  targetRole,
}) {
  const data = await apiRequest("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({
      name,
      email,
      password,
      college,
      targetRole,
      targetGoal: "Frontend Developer",
    }),
  });
  return applyAuthenticatedSession(data, true);
}

export async function demoLoginWithBackend() {
  const demoCredentials = {
    name: "Brijesh Sevra",
    email: "brijesh.sevra@skillpilot.dev",
    password: "password123",
    college: "Computer Science Student",
    targetRole: "Frontend Engineer",
  };

  try {
    return await loginWithBackend({
      email: demoCredentials.email,
      password: demoCredentials.password,
    });
  } catch {
    return registerWithBackend(demoCredentials);
  }
}

export function logoutUser() {
  setAuthToken("");
  const session = saveAuthStatus(guestAuth);
  recordActivity("Logged out of session", "task");
  return session;
}
