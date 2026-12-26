export const PAGE_ROUTES = {
  Dashboard: "/",
  "Career Roadmap": "/roadmap",
  "Daily Planner": "/planner",
  "Job Analyzer": "/job-analyzer",
  "Application Tracker": "/applications",
  "Interview Practice": "/interview-practice",
  Analytics: "/analytics",
};

const PATH_TO_PAGE = Object.fromEntries(
  Object.entries(PAGE_ROUTES).map(([page, path]) => [path, page]),
);

export function getPathFromPage(page) {
  return PAGE_ROUTES[page] || "/";
}

export function getPageFromPath(pathname) {
  return PATH_TO_PAGE[pathname] || "Dashboard";
}
