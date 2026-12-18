// The admin console's light or dark look, saved on this device only and separate from the
// app's Appearance setting (lib/app-theme.ts). Read by app/admin/layout.tsx before the first
// paint and changed by components/AdminThemeToggle.tsx.
export const ADMIN_THEME_KEY = "authority-admin-theme";

/** Runs before the first paint so the console never flashes the wrong theme. */
export const adminThemeScript = `try{document.documentElement.dataset.adminTheme=localStorage.getItem("${ADMIN_THEME_KEY}")==="dark"?"dark":"light"}catch(e){}`;
