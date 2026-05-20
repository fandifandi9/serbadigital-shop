export const ADMIN_SIDEBAR_COLLAPSED_KEY = "admin_sidebar_collapsed_v1"

export function readAdminSidebarCollapsed(): boolean {
  if (typeof window === "undefined") return false
  try {
    return window.localStorage.getItem(ADMIN_SIDEBAR_COLLAPSED_KEY) === "1"
  } catch {
    return false
  }
}

export function writeAdminSidebarCollapsed(collapsed: boolean) {
  if (typeof window === "undefined") return
  try {
    window.localStorage.setItem(ADMIN_SIDEBAR_COLLAPSED_KEY, collapsed ? "1" : "0")
  } catch {
    /* ignore */
  }
}
