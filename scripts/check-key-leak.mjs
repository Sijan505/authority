// Acceptance 5: the Google Places API key must never reach the browser.
// Run after `next build` (npm run test:key-leak). Fails if the key's variable name, or the key
// itself (when GOOGLE_PLACES_API_KEY is set at build time), appears in any browser asset.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const root = join(process.cwd(), ".next", "static");
const needles = ["GOOGLE_PLACES_API_KEY", "X-Goog-Api-Key", process.env.GOOGLE_PLACES_API_KEY].filter(Boolean);

function* files(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* files(p);
    else yield p;
  }
}

let checked = 0;
const leaks = [];
try {
  for (const f of files(root)) {
    if (!/\.(js|css|html|json|txt|map)$/.test(f)) continue;
    checked++;
    const text = readFileSync(f, "utf8");
    for (const n of needles) if (text.includes(n)) leaks.push(`${f}: contains ${n === process.env.GOOGLE_PLACES_API_KEY ? "the API key" : n}`);
  }
} catch (err) {
  console.error(`Couldn't read ${root}. Run \`npm run build\` first.`, err.message);
  process.exit(1);
}

if (leaks.length) {
  console.error(`Google key leak check FAILED:\n${leaks.join("\n")}`);
  process.exit(1);
}
console.log(`Google key leak check passed: ${checked} browser files, none contain the key.`);
