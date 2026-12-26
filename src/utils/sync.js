import { apiRequest, getAuthToken } from "./api";
import { CAREER_TRACKS, saveUserProfile } from "./careerTracks";

export const SYNC_EVENT = "skillpilot-data-synced";

export function isBackendAuthenticated() {
  return Boolean(getAuthToken());
}

export function broadcastSyncEvents() {
  window.dispatchEvent(new CustomEvent("skillpilot-progress-updated"));
  window.dispatchEvent(new CustomEvent("skillpilot-streak-updated"));
  window.dispatchEvent(new CustomEvent("skillpilot-activity-updated"));
  window.dispatchEvent(new CustomEvent("skillpilot-profile-updated"));
  window.dispatchEvent(new CustomEvent(SYNC_EVENT));
}

/**
 * Pulls all user-scoped data from MySQL and updates local caches so every
 * dashboard widget, roadmap, tracker, and analytics card reflects DB state.
 */
export async function hydrateFromBackend({ seedDefaultTrackIfEmpty = false } = {}) {
  if (!getAuthToken()) return null;

  const [meRes, roadmapRes, tasksRes, appsRes, interviewsRes, analyticsRes] =
    await Promise.all([
      apiRequest("/api/auth/me"),
      apiRequest("/api/roadmap"),
      apiRequest("/api/tasks"),
      apiRequest("/api/applications"),
      apiRequest("/api/interviews/progress"),
      apiRequest("/api/analytics"),
    ]);

  if (meRes?.user) {
    saveUserProfile(meRes.user);
  }

  let activeRoadmap = roadmapRes;
  if (
    seedDefaultTrackIfEmpty &&
    (!activeRoadmap?.stages || activeRoadmap.stages.length === 0)
  ) {
    const defaultTrack = CAREER_TRACKS[0];
    activeRoadmap = await apiRequest("/api/roadmap/load-track", {
      method: "POST",
      body: JSON.stringify({
        trackName: defaultTrack.name,
        stages: defaultTrack.stages,
      }),
    });
  }

  if (activeRoadmap?.stages) {
    const roadmapPayload = {
      name: `${meRes?.user?.targetGoal || "My Career"} Roadmap`,
      stages: activeRoadmap.stages,
    };
    localStorage.setItem("skillpilot-custom-roadmap", JSON.stringify(roadmapPayload));
    localStorage.setItem(
      "skillpilot-roadmap-progress",
      String(activeRoadmap.progress?.percentage ?? 0),
    );
  }

  if (Array.isArray(tasksRes?.tasks)) {
    localStorage.setItem("skillpilot-daily-tasks", JSON.stringify(tasksRes.tasks));
  }

  if (tasksRes?.streak) {
    localStorage.setItem(
      "skillpilot-learning-streak",
      JSON.stringify({
        activityDates: tasksRes.streak.activityDates || [],
        lastActivityDate: tasksRes.streak.lastActivityDate || "",
      }),
    );
  }

  if (Array.isArray(appsRes?.applications)) {
    localStorage.setItem(
      "skillpilot-applications",
      JSON.stringify(appsRes.applications),
    );
  }

  if (interviewsRes?.progress) {
    localStorage.setItem(
      "skillpilot-interview-progress",
      JSON.stringify(interviewsRes.progress),
    );
  }

  if (Array.isArray(analyticsRes?.recentActivities)) {
    localStorage.setItem(
      "skillpilot-recent-activity",
      JSON.stringify(analyticsRes.recentActivities),
    );
  }

  broadcastSyncEvents();
  return {
    user: meRes?.user,
    roadmap: activeRoadmap,
    tasks: tasksRes?.tasks || [],
    applications: appsRes?.applications || [],
    interviews: interviewsRes?.progress || {},
    analytics: analyticsRes,
  };
}

export async function refreshActivityAndStreakFromBackend() {
  if (!getAuthToken()) return;
  try {
    const analytics = await apiRequest("/api/analytics");
    if (Array.isArray(analytics?.recentActivities)) {
      localStorage.setItem(
        "skillpilot-recent-activity",
        JSON.stringify(analytics.recentActivities),
      );
      window.dispatchEvent(new CustomEvent("skillpilot-activity-updated"));
    }
    if (analytics?.streak) {
      localStorage.setItem(
        "skillpilot-learning-streak",
        JSON.stringify({
          activityDates: analytics.streak.activityDates || [],
          lastActivityDate: analytics.streak.lastActivityDate || "",
        }),
      );
      window.dispatchEvent(new CustomEvent("skillpilot-streak-updated"));
    }
  } catch (error) {
    console.error("Failed to refresh activity/streak:", error);
  }
}
