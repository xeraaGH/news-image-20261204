// Friday 4 December 2026 - the world in one day.
// A deterministic broadsheet drawn with Node's standard library only:
// a hand-authored stroke font, simple shapes, and a PNG encoder.
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const W = 1024, H = 1024, SS = 2;
const px = new Uint8Array(W * SS * H * SS * 3);

type RGB = [number, number, number];
const PAPER: RGB = [247, 242, 231];
const INK: RGB = [20, 33, 61];
const NAVY: RGB = [13, 27, 56];
const RED: RGB = [179, 35, 42];
const TEAL: RGB = [15, 118, 110];
const AMBER: RGB = [196, 106, 8];
const SLATE: RGB = [71, 85, 105];
const SEA: RGB = [23, 84, 117];
const SEA2: RGB = [38, 122, 153];
const SAND: RGB = [222, 199, 155];
const WHITE: RGB = [255, 255, 255];
const CREAM: RGB = [255, 250, 238];
const GREEN: RGB = [22, 101, 52];
const PURPLE: RGB = [91, 52, 130];

function set(x: number, y: number, c: RGB) {
  const X = Math.round(x * SS), Y = Math.round(y * SS);
  if (X < 0 || Y < 0 || X >= W * SS || Y >= H * SS) return;
  const i = (Y * W * SS + X) * 3;
  px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2];
}
function rect(x: number, y: number, w: number, h: number, c: RGB) {
  for (let j = Math.round(y * SS); j < Math.round((y + h) * SS); j++)
    for (let i = Math.round(x * SS); i < Math.round((x + w) * SS); i++) {
      if (i < 0 || j < 0 || i >= W * SS || j >= H * SS) continue;
      const k = (j * W * SS + i) * 3;
      px[k] = c[0]; px[k + 1] = c[1]; px[k + 2] = c[2];
    }
}
function disc(cx: number, cy: number, r: number, c: RGB) {
  for (let y = cy - r; y <= cy + r; y += 0.5)
    for (let x = cx - r; x <= cx + r; x += 0.5)
      if ((x - cx) * (x - cx) + (y - cy) * (y - cy) <= r * r) set(x, y, c);
}
function ring(cx: number, cy: number, r: number, t: number, c: RGB) {
  for (let a = 0; a < Math.PI * 2; a += 0.01)
    disc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, t / 2, c);
}
function line(x1: number, y1: number, x2: number, y2: number, t: number, c: RGB) {
  const d = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1), 1);
  const steps = Math.ceil(d * 2);
  for (let i = 0; i <= steps; i++)
    disc(x1 + (x2 - x1) * i / steps, y1 + (y2 - y1) * i / steps, t / 2, c);
}
function tri(x1: number, y1: number, x2: number, y2: number, x3: number, y3: number, c: RGB) {
  const minX = Math.min(x1, x2, x3), maxX = Math.max(x1, x2, x3);
  const minY = Math.min(y1, y2, y3), maxY = Math.max(y1, y2, y3);
  const den = (y2 - y3) * (x1 - x3) + (x3 - x2) * (y1 - y3);
  for (let y = minY; y <= maxY; y += 0.5) for (let x = minX; x <= maxX; x += 0.5) {
    const a = ((y2 - y3) * (x - x3) + (x3 - x2) * (y - y3)) / den;
    const b = ((y3 - y1) * (x - x3) + (x1 - x3) * (y - y3)) / den;
    if (a >= 0 && b >= 0 && a + b <= 1) set(x, y, c);
  }
}
function poly(pts: [number, number][], c: RGB) {
  for (let i = 1; i < pts.length - 1; i++)
    tri(pts[0][0], pts[0][1], pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], c);
}

// Stroke glyphs on a 12 x 20 grid. Each segment: x1,y1,x2,y2 (y down).
const G: Record<string, string> = {
  A: "0,20,6,0;6,0,12,20;3,13,9,13",
  B: "1,0,1,20;1,0,8,0;8,0,11,3;11,3,11,7;11,7,8,10;1,10,8,10;8,10,11,13;11,13,11,17;11,17,8,20;1,20,8,20",
  C: "11,4,8,1;8,1,4,1;4,1,1,5;1,5,1,15;1,15,4,19;4,19,8,19;8,19,11,16",
  D: "1,0,1,20;1,0,7,0;7,0,11,5;11,5,11,15;11,15,7,20;1,20,7,20",
  E: "11,0,1,0;1,0,1,20;1,20,11,20;1,10,9,10",
  F: "11,0,1,0;1,0,1,20;1,10,9,10",
  G: "11,4,8,1;8,1,4,1;4,1,1,5;1,5,1,15;1,15,4,19;4,19,9,19;9,19,11,16;11,16,11,12;11,12,7,12",
  H: "1,0,1,20;11,0,11,20;1,10,11,10",
  I: "6,0,6,20;2,0,10,0;2,20,10,20",
  J: "11,0,11,15;11,15,8,19;8,19,4,19;4,19,1,16",
  K: "1,0,1,20;11,0,2,10;4,8,11,20",
  L: "1,0,1,20;1,20,11,20",
  M: "0,20,0,0;0,0,6,11;6,11,12,0;12,0,12,20",
  N: "1,20,1,0;1,0,11,20;11,20,11,0",
  O: "4,1,8,1;8,1,11,5;11,5,11,15;11,15,8,19;8,19,4,19;4,19,1,15;1,15,1,5;1,5,4,1",
  P: "1,20,1,0;1,0,8,0;8,0,11,3;11,3,11,8;11,8,8,11;1,11,8,11",
  Q: "4,1,8,1;8,1,11,5;11,5,11,15;11,15,8,19;8,19,4,19;4,19,1,15;1,15,1,5;1,5,4,1;7,14,12,20",
  R: "1,20,1,0;1,0,8,0;8,0,11,3;11,3,11,8;11,8,8,11;1,11,8,11;7,11,12,20",
  S: "11,4,8,1;8,1,4,1;4,1,1,4;1,4,1,8;1,8,4,10;4,10,8,10;8,10,11,13;11,13,11,16;11,16,8,19;8,19,4,19;4,19,1,16",
  T: "0,0,12,0;6,0,6,20",
  U: "1,0,1,15;1,15,4,19;4,19,8,19;8,19,11,15;11,15,11,0",
  V: "0,0,6,20;6,20,12,0",
  W: "0,0,3,20;3,20,6,8;6,8,9,20;9,20,12,0",
  X: "1,0,11,20;11,0,1,20",
  Y: "0,0,6,9;12,0,6,9;6,9,6,20",
  Z: "1,0,11,0;11,0,1,20;1,20,11,20",
  "0": "4,1,8,1;8,1,11,5;11,5,11,15;11,15,8,19;8,19,4,19;4,19,1,15;1,15,1,5;1,5,4,1;3,16,9,4",
  "1": "3,4,7,0;7,0,7,20;3,20,10,20",
  "2": "1,4,4,1;4,1,8,1;8,1,11,4;11,4,11,8;11,8,1,20;1,20,11,20",
  "3": "1,3,4,1;4,1,8,1;8,1,11,4;11,4,11,8;11,8,8,10;4,10,8,10;8,10,11,13;11,13,11,17;11,17,8,19;8,19,4,19;4,19,1,17",
  "4": "8,20,8,0;8,0,1,13;1,13,12,13",
  "5": "11,0,2,0;2,0,2,9;2,9,8,9;8,9,11,12;11,12,11,17;11,17,8,19;8,19,4,19;4,19,1,17",
  "6": "10,3,7,1;7,1,4,3;4,3,1,8;1,8,1,15;1,15,4,19;4,19,8,19;8,19,11,16;11,16,11,13;11,13,8,10;8,10,4,10;4,10,1,13",
  "7": "1,0,11,0;11,0,5,20",
  "8": "4,1,8,1;8,1,10,3;10,3,10,7;10,7,8,10;4,10,8,10;8,10,11,13;11,13,11,17;11,17,8,19;8,19,4,19;4,19,1,17;1,17,1,13;1,13,4,10;4,10,2,7;2,7,2,3;2,3,4,1",
  "9": "2,17,5,19;5,19,8,17;8,17,11,12;11,12,11,5;11,5,8,1;8,1,4,1;4,1,1,4;1,4,1,7;1,7,4,10;4,10,8,10;8,10,11,7",
  ".": "6,19,6,20", ",": "7,17,5,20", ":": "6,5,6,6;6,14,6,15",
  ";": "6,5,6,6;7,14,5,18", "'": "6,0,5,4", "-": "2,10,10,10",
  "/": "2,20,10,0", "%": "1,1,5,1;5,1,5,5;5,5,1,5;1,5,1,1;11,20,3,0;7,15,11,15;11,15,11,19;11,19,7,19;7,19,7,15",
  "$": "6,0,6,20;10,4,7,1;7,1,4,1;4,1,2,4;2,4,2,7;2,7,4,9;4,9,8,10;8,10,10,13;10,13,10,16;10,16,7,19;7,19,4,19;4,19,2,16",
  "+": "6,4,6,16;1,10,11,10", "(": "9,1,5,5;5,5,5,15;5,15,9,19",
  ")": "3,1,7,5;7,5,7,15;7,15,3,19", "!": "6,0,6,14;6,18,6,20",
  "?": "1,4,4,1;4,1,8,1;8,1,11,4;11,4,11,7;11,7,6,11;6,11,6,14;6,18,6,20",
  "&": "11,19,4,10;4,10,2,6;2,6,4,1;4,1,7,1;7,1,8,4;8,4,3,12;3,12,3,17;3,17,6,19;6,19,9,16;8,13,12,20",
  " ": "",
};
function charW(size: number) { return size * 0.72; }
function textW(s: string, size: number) { return s.length * charW(size); }
function text(s: string, x: number, y: number, size: number, c: RGB, bold = 1) {
  const t = Math.max(1.1, size * 0.13 * bold);
  let cx = x;
  for (const ch of s.toUpperCase()) {
    const g = G[ch] ?? "";
    const tt = ch === "%" ? t * 0.55 : t;
    for (const seg of g.split(";")) {
      if (!seg) continue;
      const [a, b, d, e] = seg.split(",").map(Number);
      line(cx + a / 12 * size * 0.6, y + b / 20 * size,
           cx + d / 12 * size * 0.6, y + e / 20 * size, tt, c);
    }
    cx += charW(size);
  }
  return cx;
}
function textC(s: string, cx: number, y: number, size: number, c: RGB, bold = 1) {
  text(s, cx - textW(s, size) / 2, y, size, c, bold);
}
function wrap(s: string, maxW: number, size: number): string[] {
  const words = s.split(" "), lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const next = cur ? cur + " " + w : w;
    if (textW(next, size) > maxW && cur) { lines.push(cur); cur = w; }
    else cur = next;
  }
  if (cur) lines.push(cur);
  return lines;
}
function para(s: string, x: number, y: number, maxW: number, size: number, c: RGB, lh = 1.32) {
  let yy = y;
  for (const ln of wrap(s, maxW, size)) { text(ln, x, yy, size, c); yy += size * lh; }
  return yy;
}
function panel(x: number, y: number, w: number, h: number, accent: RGB) {
  rect(x, y, w, h, CREAM);
  rect(x, y, w, 5, accent);
  line(x, y, x + w, y, 1.4, INK); line(x, y + h, x + w, y + h, 1.4, INK);
  line(x, y, x, y + h, 1.4, INK); line(x + w, y, x + w, y + h, 1.4, INK);
}
function kicker(s: string, x: number, y: number, c: RGB) {
  rect(x, y + 1, 10, 10, c);
  text(s, x + 16, y, 12.5, c, 1.25);
}

// ---------- page ----------
rect(0, 0, W, H, PAPER);

// Masthead
rect(0, 0, W, 98, NAVY);
textC("THE WORLD IN ONE DAY", 512, 10, 21, [245, 197, 66], 1.2);
textC("FRIDAY 4 DECEMBER 2026", 512, 34, 44, WHITE, 1.35);
textC("39 STORIES - 6 CONTINENTS - AS REPORTED THAT DAY", 512, 84, 11, [180, 200, 230]);

// Ticker
rect(0, 98, W, 26, RED);
textC("HORMUZ MINES  -  KYIV MOURNS  -  AI STOCKS ROUT  -  PAPUA: 62 DEAD  -  BOATS SINK OFF SENEGAL + TUNISIA",
  512, 104, 13.5, WHITE, 1.15);

// Lead panel: Hormuz
panel(24, 134, 624, 306, RED);
kicker("LEAD - STRAIT OF HORMUZ / ENERGY", 40, 146, RED);
// illustration: strait, tanker, mines
rect(40, 166, 592, 118, SEA);
rect(40, 166, 592, 26, SEA2);
poly([[40, 166], [300, 166], [210, 220], [40, 250]], SAND);          // Iran side
poly([[632, 284], [420, 284], [520, 226], [632, 210]], SAND);        // Oman side
text("IRAN", 66, 178, 15, INK, 1.2);
text("OMAN", 556, 258, 15, INK, 1.2);
for (let i = 0; i < 7; i++) line(90 + i * 74, 262 - i * 4, 128 + i * 74, 262 - i * 4, 2, [160, 210, 230]);
// tanker
poly([[268, 238], [428, 238], [404, 256], [292, 256]], INK);
rect(292, 224, 104, 14, RED);
rect(384, 206, 26, 32, WHITE);
rect(388, 211, 18, 6, SEA);
line(300, 224, 300, 206, 3, INK);
text("TANKER", 306, 242, 11, WHITE, 1.1);
// mines
for (const [mx, my] of [[238, 232], [462, 222], [512, 252]] as [number, number][]) {
  disc(mx, my, 9, [30, 30, 30]);
  for (let a = 0; a < 8; a++) {
    const t = a * Math.PI / 4;
    line(mx, my, mx + Math.cos(t) * 15, my + Math.sin(t) * 15, 2.6, [30, 30, 30]);
  }
  disc(mx, my, 3, RED);
}
text("MINES", 446, 192, 12, WHITE, 1.2);
// jet
poly([[150, 196], [196, 188], [176, 200], [196, 206], [158, 206]], WHITE);
text("US F-16 DOWN, PILOT RESCUED", 120, 212, 11, WHITE, 1.1);

text("THREE TANKERS HIT MINES", 40, 294, 31, INK, 1.35);
text("IN THE STRAIT OF HORMUZ", 40, 328, 31, RED, 1.35);
para("Iran's Revolutionary Guards said three tankers struck naval mines overnight and caught fire. The US destroyed a sea drone laying mines, its second strike this week. Late Friday a US F-16 went down near the strait; a drone boat rescued the pilot. Brent fell 1.6% to $91.44 anyway.",
  40, 364, 592, 13.5, SLATE, 1.28);

// Right column: Kyiv + AI rout
panel(664, 134, 336, 150, AMBER);
kicker("UKRAINE - KYIV", 680, 146, AMBER);
text("KYIV MOURNS,", 680, 166, 23, INK, 1.3);
text("THEN MISSILES AGAIN", 680, 192, 23, INK, 1.3);
para("A day of mourning for 13 killed in Dec 2-3 strikes. Friday evening ballistic missiles killed 2 more and wounded 11.",
  680, 222, 304, 12.5, SLATE, 1.28);

panel(664, 290, 336, 150, PURPLE);
kicker("MARKETS - AI ROUT", 680, 302, PURPLE);
text("NVIDIA -7.8%,", 680, 322, 23, INK, 1.3);
text("NASDAQ -2.4%", 680, 348, 23, RED, 1.3);
para("Nvidia delayed its filing, citing weak controls. OpenAI revenue lags its target, a report said. KOSPI -5.0%, S+P -1.5%.",
  680, 378, 304, 12.5, SLATE, 1.28);

// Middle row: four number panels
const mid: [string, string, string, string, RGB][] = [
  ["INDONESIA - PAPUA", "62 DEAD", "PAPUA RIOTS", "39 killed in Wamena, 69 hurt, 11,000+ fled after a Kendari dorm arson and a false rumour.", RED],
  ["MIGRATION - TWO BOATS", "23 + 100+", "DEAD AT SEA", "23 died off Tunisia, incl. 4 children; 15 rescued. 100+ feared dead off Senegal.", SEA],
  ["USA - JOBS", "-6,000", "JOBS IN NOVEMBER", "Vs +90,000 expected. Jobless rate 4.0%; prior months cut by 78,000.", TEAL],
  ["INDIA - CENTRAL BANK", "6.00%", "RBI RATE, +50 BP", "Surprise double hike; inflation 6.09%. Growth forecast up to 7.5%.", AMBER],
];
mid.forEach(([kick, big, head, body, accent], i) => {
  const x = 24 + i * 248;
  panel(x, 450, 232, 158, accent);
  kicker(kick, x + 14, 462, accent);
  text(big, x + 14, 482, 34, INK, 1.35);
  text(head, x + 14, 522, 16, accent, 1.25);
  para(body, x + 14, 543, 204, 11.5, SLATE, 1.26);
});

// Tiles: 20 more stories
rect(24, 618, 976, 24, NAVY);
text("AROUND THE WORLD - 20 MORE STORIES FROM THE SAME FRIDAY", 40, 624, 14.5, WHITE, 1.15);
const tiles: [string, string, string, RGB][] = [
  ["CHINA - FUJIAN", "Tunnel fire kills 26", "23:50 truck blaze traps cars in Jikeng tunnel.", RED],
  ["RUSSIA - SAROV", "Nuclear blast kills 5", "At Sarov centre; officials say no radiation.", RED],
  ["GAZA", "Floods swamp shelters", "2,800 shelters hit; WHO counts 570+ meningitis cases.", SEA],
  ["VENEZUELA", "Gonzalez home again", "Back after 27 months in Spain; warrant stands.", TEAL],
  ["NORTH KOREA", "Kim home from China", "Back by train after a rare state visit.", PURPLE],
  ["ITALY", "Strike halts travel", "24-hour walkout: trains, flights, ferries.", AMBER],
  ["EUROPE - DAVOS", "Lagarde offered WEF job", "ECB chief could chair forum from Mar 2027.", TEAL],
  ["ETHIOPIA", "Presidential shift OK'd", "First constitutional change since 1995.", GREEN],
  ["GAMBIA", "Barrow seeks 3rd term", "Saturday vote; ballots are marbles in drums.", GREEN],
  ["AUSTRALIA", "Heatwave opens summer", "Morawa 44.9C, Sydney near 40C, fire bans.", AMBER],
  ["CLIMATE - UN", "El Nino: strongest yet", "Strongest since 1950, UN weather agency says.", SEA],
  ["CRYPTO", "Bitcoin under $50,000", "Quantum-computing fears drive steep slide.", PURPLE],
  ["USA - JUSTICE", "Bolton: six months jail", "Ex-adviser kept classified diary entries.", SLATE],
  ["USA - FORT HOOD", "Firing squad Saturday", "Court won't halt Hasan execution, first since 1961.", SLATE],
  ["ISRAEL", "Eisenkot eyes govt", "To present one next week, no Netanyahu.", TEAL],
  ["PAKISTAN - REKO DIQ", "Hostages at Barrick mine", "Militants seize camp staff, incl. foreigners.", RED],
  ["CUBA - HAVANA", "Leaflets over Havana", "Planes call for free elections; jet scrambled.", AMBER],
  ["TAIWAN / USA - CHIPS", "TSMC adds $100bn US", "Arizona chip investment raised to $265bn.", PURPLE],
  ["USA - CALIFORNIA", "Wildlife bridge opens", "World's largest crossing, $114m, near Los Angeles.", GREEN],
  ["SPORT + HANUKKAH", "Pallister gold; Bondi", "1,500m title in Beijing; 6,200 Bondi lights.", TEAL],
];
tiles.forEach(([kick, head, body, accent], i) => {
  const col = i % 4, row = Math.floor(i / 4);
  const x = 24 + col * 248, y = 648 + row * 57;
  rect(x, y, 232, 54, CREAM);
  rect(x, y, 5, 54, accent);
  line(x, y + 54, x + 232, y + 54, 1.1, [203, 190, 165]);
  text(kick, x + 13, y + 4, 9.5, accent, 1.2);
  const hl = wrap(head, 212, 13.5);
  hl.slice(0, 1).forEach((ln) => text(ln, x + 13, y + 16, 13.5, INK, 1.22));
  para(body, x + 13, y + 32, 212, 10.5, SLATE, 1.18);
});

// Also-that-day index (11 more, named and dated)
text("ALSO THAT DAY:", 24, 940, 12, RED, 1.25);
text("Russia summons UK + French envoys over 'fake' transcript - Shadow-fleet clampdown vowed - Anthropic to join Nasdaq-100",
  24, 957, 11, INK);
text("Canada drops 2030 emissions target - Nepal declares 3,915 flood-missing dead - Yoon sentence cut to 23 years",
  24, 973, 11, INK);
text("Mercosur summit strains - Hong Kong: 3 get life for Abby Choi murder - India expands Lok Sabha to 850 seats",
  24, 989, 11, INK);
text("Yen past 160, Nikkei -2.7% - California: 25cm of rain floods roads",
  24, 1005, 11, INK);

// Footer
rect(0, 1024 - 0, W, 0, NAVY);

// ---------- PNG encode (downsample 2x for smooth edges) ----------
const raw = Buffer.alloc(H * (1 + W * 3));
for (let y = 0; y < H; y++) {
  raw[y * (1 + W * 3)] = 0;
  for (let x = 0; x < W; x++) {
    let r = 0, g = 0, b = 0;
    for (let dy = 0; dy < SS; dy++) for (let dx = 0; dx < SS; dx++) {
      const i = ((y * SS + dy) * W * SS + x * SS + dx) * 3;
      r += px[i]; g += px[i + 1]; b += px[i + 2];
    }
    const o = y * (1 + W * 3) + 1 + x * 3, n = SS * SS;
    raw[o] = Math.round(r / n); raw[o + 1] = Math.round(g / n); raw[o + 2] = Math.round(b / n);
  }
}
const crcTable = new Int32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
function crc32(buf: Buffer) {
  let c = 0xffffffff;
  for (const byte of buf) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8; ihdr[9] = 2; // 8-bit RGB
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", ihdr),
  chunk("IDAT", deflateSync(raw, { level: 9 })),
  chunk("IEND", Buffer.alloc(0)),
]);
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "entry.png"), png);
console.log(`wrote ${join(outDir, "entry.png")} ${png.length} bytes ${W}x${H}`);
