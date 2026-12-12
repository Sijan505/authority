// The app's one look: velvet maroon and antique gold, the globals.css rules under
// html[data-app-theme="dark"]. Set before the first paint so the app never flashes cream.
export const THEME_COLOR = "#2b0911";

export const themeScript = `try{document.documentElement.dataset.appTheme="dark";var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute("content","${THEME_COLOR}")}catch(e){}`;
