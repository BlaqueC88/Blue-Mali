// Copies Chart.js into public/ so it is served from our own site (and Vercel's CDN) instead of a third-party CDN.
import { copyFileSync, existsSync, mkdirSync } from "node:fs";

const dist = "node_modules/chart.js/dist/";
const file = ["chart.umd.min.js", "chart.umd.js"].find((f) => existsSync(dist + f));
if (!file) throw new Error("chart.js is not installed. Run npm install first.");

mkdirSync("public/vendor", { recursive: true });
copyFileSync(dist + file, "public/vendor/chart.js");
console.log(`Copied ${file} to public/vendor/chart.js`);
