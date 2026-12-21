// The chat background (wallpaper behind messages, the members' group and concierge threads).
// Stored on this device only, like the app theme (lib/app-theme.ts). The CSS lives in app/globals.css
// under html[data-chat-bg].
export const CHAT_BG_KEY = "authority-chat-bg";
export const CHAT_BGS = ["plain", "logo", "wine", "slate"] as const;
export type ChatBg = (typeof CHAT_BGS)[number];

export const isChatBg = (v: unknown): v is ChatBg => typeof v === "string" && (CHAT_BGS as readonly string[]).includes(v);

/** Runs before the first paint so a chat never flashes the wrong background. */
export const chatBgScript = `try{var b=localStorage.getItem("${CHAT_BG_KEY}");if(${JSON.stringify(CHAT_BGS)}.indexOf(b)>0)document.documentElement.dataset.chatBg=b}catch(e){}`;
