// Generates the product artwork as local SVGs (one colourway per product).
// Self-hosted so images can never break on a third-party CDN.
// Run: node tools/generate-assets.mjs
import { writeFileSync, mkdirSync } from "node:fs";

const COLOURWAYS = {
  "velocity-red": ["#FF4D00", "#B91C1C", "#FFE8D6"],
  "court-white": ["#FFFFFF", "#141414", "#EDEAE2"],
  "solar-flare": ["#FFC800", "#FF4D00", "#FFF3C4"],
  "ocean-drift": ["#2563EB", "#0EA5E9", "#DBEAFE"],
  "street-cream": ["#E7DCC8", "#8A6D3B", "#F7F1E3"],
  "mono-black": ["#1F1F1F", "#D8FF3E", "#E5E5E0"],
  "trail-blaze": ["#365314", "#84CC16", "#ECFCCB"],
  "retro-high": ["#7C3AED", "#F472B6", "#EDE9FE"],
  "court-pro": ["#0F766E", "#2DD4BF", "#CCFBF1"],
  "daily-flex": ["#F97316", "#FDBA74", "#FFEDD5"],
  "apex-carbon": ["#111827", "#FF4D00", "#E5E7EB"],
  "pastel-pop": ["#F9A8D4", "#A78BFA", "#FDF2F8"],
  "ridge-hiker": ["#92400E", "#D97706", "#FEF3C7"],
  "flex-court": ["#DC2626", "#141414", "#FEE2E2"],
};

const svg = (main, accent, bg) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 675">
<rect width="900" height="675" fill="${bg}"/>
<circle cx="680" cy="180" r="210" fill="${accent}" opacity="0.28"/>
<circle cx="150" cy="540" r="150" fill="${main}" opacity="0.18"/>
<g stroke="${accent}" stroke-width="10" opacity="0.5">
  <line x1="-40" y1="620" x2="300" y2="280"/><line x1="20" y1="680" x2="360" y2="340"/>
</g>
<ellipse cx="470" cy="545" rx="350" ry="34" fill="#141414" opacity="0.16"/>
<path d="M130 452 C230 442 315 408 395 342 L478 272 C508 247 548 252 584 288 L656 360 C724 386 792 402 812 434 L812 472 L130 472 Z" fill="${main}" stroke="#141414" stroke-width="7" stroke-linejoin="round"/>
<path d="M656 360 C724 386 792 402 812 434 L812 472 L660 472 C648 430 648 392 656 360 Z" fill="${accent}" opacity="0.85"/>
<path d="M210 448 C330 420 470 372 610 330 L640 372 C500 420 350 458 240 470 Z" fill="${accent}"/>
<g stroke="#FFFFFF" stroke-width="13" stroke-linecap="round">
  <line x1="470" y1="300" x2="528" y2="282"/><line x1="500" y1="332" x2="560" y2="314"/>
  <line x1="532" y1="364" x2="592" y2="346"/>
</g>
<path d="M118 472 L824 472 L824 512 C824 530 810 542 790 542 L152 542 C132 542 118 530 118 512 Z" fill="#FFFFFF" stroke="#141414" stroke-width="7"/>
<rect x="118" y="496" width="706" height="14" fill="${accent}"/>
</svg>`;

mkdirSync(new URL("../assets", import.meta.url), { recursive: true });
for (const [id, [main, accent, bg]] of Object.entries(COLOURWAYS)) {
  writeFileSync(new URL(`../assets/${id}.svg`, import.meta.url), svg(main, accent, bg));
}
console.log(`Wrote ${Object.keys(COLOURWAYS).length} product SVGs`);
