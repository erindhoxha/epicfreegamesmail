// Draws img/holiday-banner.png, the top of the holiday emails (email-v2/template.js): a green
// garland swagging across the width, with red and green baubles hanging from it and a red bow
// where the swags meet. Transparent, so it sits on the white (light) or navy (dark) email.
// Usage: node email-v2/holiday-banner.js
const path = require("path");
const sharp = require("sharp");

const W = 1104; // 2x of the 552 it's shown at
const H = 150;
const OUT = path.join(__dirname, "..", "img", "holiday-banner.png");

const SWAGS = 5;
const TOP = 14; // where the swags meet
const DIP = 50; // how far each swag hangs down
const step = (W - 40) / SWAGS;
const xAt = (t) => 20 + step * t; // t counts swags from the left

function garland() {
  let d = `M${xAt(0)} ${TOP}`;
  for (let i = 0; i < SWAGS; i++) d += ` Q${xAt(i + 0.5)} ${TOP + DIP * 2} ${xAt(i + 1)} ${TOP}`;
  return `<path d="${d}" fill="none" stroke="#1f7a4d" stroke-width="9" stroke-linecap="round"/>
<path d="${d}" fill="none" stroke="#2f9e65" stroke-width="3" stroke-dasharray="2 10" stroke-linecap="round"/>`;
}

function bauble(t, len, colour) {
  const x = xAt(t);
  const y = t % 1 === 0.5 ? TOP + DIP : TOP; // bottom of a swag, or where two swags meet
  const cy = y + len + 16;
  return `<line x1="${x}" y1="${y}" x2="${x}" y2="${cy - 15}" stroke="#c9a54a" stroke-width="2"/>
<rect x="${x - 6}" y="${cy - 19}" width="12" height="7" rx="2" fill="#d9b45a"/>
<circle cx="${x}" cy="${cy}" r="14" fill="${colour}"/>
<circle cx="${x - 5}" cy="${cy - 5}" r="4" fill="#ffffff" opacity=".55"/>`;
}

function bow(x) {
  return `<path d="M${x} ${TOP} l-18 -9 l0 18 Z M${x} ${TOP} l18 -9 l0 18 Z" fill="#c8323c"/>
<path d="M${x} ${TOP} l-8 22 l5 0 Z M${x} ${TOP} l8 22 l-5 0 Z" fill="#9e2430"/>
<circle cx="${x}" cy="${TOP}" r="5" fill="#9e2430"/>`;
}

const RED = "#c8323c";
const GREEN = "#1f9e5a";
// A bauble at the bottom of each swag and between them, alternating red and green, at varied lengths.
const baubles = [
  [0.5, 18, RED], [1, 44, GREEN], [1.5, 30, GREEN], [2, 52, RED], [2.5, 14, RED],
  [3, 46, GREEN], [3.5, 28, GREEN], [4, 40, RED], [4.5, 20, RED],
];

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
${garland()}
${baubles.map(([t, len, c]) => bauble(t, len, c)).join("\n")}
${Array.from({ length: SWAGS + 1 }, (_, i) => bow(xAt(i))).join("\n")}
</svg>`;

sharp(Buffer.from(svg))
  .png({ compressionLevel: 9 })
  .toFile(OUT)
  .then((info) => console.log(`${info.width}x${info.height}, ${info.size} bytes -> img/holiday-banner.png`));
