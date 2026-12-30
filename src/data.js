// Studio.Kambli content: the one source for the home page, the seven per-game pages, the tools and the share images.
// Plain data in CommonJS, so `node build.mjs` loads it on any Node 20+ with no package.json.
//
// Art: names refer to files in public/art/ called <name>-<width>.<webp|png|jpg>. The build finds every
// width and format and writes the srcsets. All art is pre-cropped: "shelf" is 4:3, "feat" is the art's own
// ratio clamped between 16:9 and 2:1, "slice" is the 68 x 48 crop for the phone stack, "file" is 4:3.
// Clips: set `clip` to a name and put public/clips/<name>.mp4 (and optionally <name>.webm) in place.
// Nothing shows until both exist (spec 3.1).
"use strict";

const site = {
  name: "Studio.Kambli",
  origin: "https://studio.angadkambli.com",
  host: "studio.angadkambli.com",
  line: "Games, tools and experiments by Angad Kambli and friends. Pick a box and play.",
  note: "No cookies, no ads. A static page; every game and tool opens on its own site.",
  repo: "https://github.com/angad-k/studio",
};

const filters = [
  { id: "all", label: "All", short: "All" },
  { id: "friends", label: "Play with friends", short: "With friends" },
  { id: "solo", label: "Solo", short: "Solo" },
];

// Catalogue order. The first game is featured on "/". Each `id` is also the page's address: /skybonk/.
const games = [
  {
    id: "skybonk",
    title: "SKYBONK!",
    url: "https://skybonk.angadkambli.com",
    pitch: "Bonk your friends off a floating island. A free pixel party brawler in your browser: make a room, send the link, play.",
    blurb: "Bonk your friends off a floating island. Make a room, send the link, play.",
    shareLine: "Bonk your friends off a floating island.",
    players: "1–6 players",
    chip: "1–6",
    tags: ["Online + quick-match", "Party TV, phones as gamepads", "Phone, desktop, gamepad"],
    // Solo works against bots: the live lobby has "ADD + BOT" (checked 7 Dec 2026).
    in: ["friends", "solo"],
    credits: [{ role: "Developer", names: ["Angad Kambli"] }],
    links: [], // private repository: no Source link (spec 5.3)
    art: { shelf: "skybonk-shelf", feat: "skybonk-feat", pixel: true },
    back: [
      { art: "skybonk-back-1", name: "SKYBONK", what: "ring-out brawler" },
      { art: "skybonk-back-2", name: "BONKRACE", what: "elimination kart racer" },
      { art: "skybonk-back-3", name: "BONKBUSTERS", what: "co-op horde survival" },
    ],
    slice: "skybonk-slice",
    logo: null,
    clip: "skybonk",
    band: "#4FC4E8",
    onBand: "#2A1E3F",
  },
  {
    id: "outrun",
    title: "Outrun Chase",
    url: "https://outrunchase.angadkambli.com",
    pitch: "Retrowave neon racing and shooting. Death Race or Death Match on three maps, in online rooms straight from the browser.",
    blurb: "Neon plane racing with stun missiles. Death Race or Death Match, three maps.",
    shareLine: "Neon plane racing with stun missiles.",
    players: "Up to 4 players",
    chip: "Up to 4",
    tags: ["Online rooms", "2 modes, 3 maps", "Started at SDSLabs"],
    // No solo mode: a room leader can start a match alone only as a test drive, with no bots.
    in: ["friends"],
    credits: [
      { role: "Developers", names: ["Angad Kambli", "Twarit Waikar", "Meet Shah", "Manas Chaudhary", "Pragyansh Chaturvedi", "Smith “Rebel” Pereira"] },
      { role: "Design", names: ["Saurabh “Zedd” Sangam"] },
    ],
    // 2:13:13 into GodotCon Online, July 2021: the "Outrun Chase" flash talk by Angad Kambli.
    links: [{ label: "GodotCon talk", url: "https://www.youtube.com/watch?v=CrOI5HUAPCg&t=7993s" }],
    art: { shelf: "outrun-shelf", feat: "outrun-feat" },
    slice: "outrun-slice",
    logo: null,
    clip: "outrun",
    band: "#12041C",
    onBand: "#FFFFFF",
  },
  {
    id: "molotov",
    title: "Molotov Madness",
    // The web port is live (checked 7 December 2026). Set `live` to false if https://molotovmadness.angadkambli.com
    // stops serving the game: the Trailer button then replaces Play, and the `offline` copy and share image are used.
    live: true,
    url: "https://molotovmadness.angadkambli.com",
    pitch: "You are the wildest pest control service in the galaxy. Top-down 3D chaos: alien pests, Molotov cocktails, and an oxygen supply that runs out.",
    blurb: "The wildest pest control service in the galaxy. Alien pests, Molotov cocktails, and oxygen that runs out.",
    // Used while `live` is false: the watch-only state (spec 2.5 and 9.6).
    offline: {
      watch: { label: "Trailer", url: "https://www.youtube.com/watch?v=i5tFCnq7b2c", name: "Watch the Molotov Madness trailer", share: "Watch the trailer" },
      pitch: "You are the wildest pest control service in the galaxy: alien pests, Molotov cocktails, oxygen that runs out. Not in the browser yet: watch the trailer.",
      blurb: "The wildest pest control service in the galaxy. Not in the browser yet: watch the trailer.",
    },
    shareLine: "The wildest pest control service in the galaxy.",
    players: "Solo",
    chip: "Solo",
    // Desktop: keyboard and mouse, or a gamepad. Phones: touch twin sticks in landscape (portrait shows a turn-sideways hint).
    tags: ["Top-down 3D", "WTF x IGDC Game Jam 2024", "Desktop, gamepad, phone (landscape)"],
    // Single-player: tagged "Singleplayer" on its itch.io page.
    in: ["solo"],
    credits: [
      { role: "Developers", names: ["Twarit Waikar", "Angad Kambli", "Nishanth"] },
      { role: "Design", names: ["Nitya Meshram"] },
    ],
    links: [
      { label: "Trailer", url: "https://www.youtube.com/watch?v=i5tFCnq7b2c" },
      { label: "Source (MIT)", url: "https://github.com/twaritwaikar/molotov-madness" },
      { label: "itch.io", url: "https://twaritwaikar.itch.io/molotov-madness" },
    ],
    art: { shelf: "molotov-shelf", feat: "molotov-feat" },
    slice: "molotov-slice",
    logo: null,
    clip: "molotov",
    band: "#0A1C5C",
    onBand: "#FFE6B0",
  },
  {
    id: "arcade",
    title: "Lazy Arcade",
    url: "https://arcade.angadkambli.com",
    pitch: "A pocket arcade of 10 tiny phone-first games. Installable, works offline, no sound, no ads.",
    blurb: "A pocket arcade of 10 tiny phone-first games. Works offline, no sound, no ads.",
    shareLine: "A pocket arcade of 10 tiny phone-first games.",
    players: "Solo",
    chip: "Solo",
    tags: ["10 games in 1", "Phone-first", "Installable"],
    in: ["solo"],
    list: ["NIGHT LOOP", "GUM DROP", "SNACK ZIG", "PIXEL PUTT", "SWARM", "ASCENT", "PLUCK", "MURMUR", "OUROBOROS", "HIGH RISE"],
    credits: [
      { role: "Developer", names: ["Angad Kambli"] },
      { role: "Playtesting", names: ["Krishna Pandey"] },
    ],
    links: [], // private repository: no Source link (spec 5.3)
    art: { shelf: "arcade-shelf", feat: "arcade-feat", pixel: true },
    slice: "arcade-slice",
    logo: null,
    clip: "arcade",
    band: "#141732",
    onBand: "#8DF2FF",
  },
  {
    id: "vibe",
    title: "VIBE",
    url: "https://www.angadkambli.com/VibeWeb/",
    pitch: "A musical, minimalistic game. In its own words: a seminal minimal musical experience.",
    blurb: "A musical, minimalistic game. In its own words: a seminal minimal musical experience.",
    shareLine: "A musical, minimalistic game.",
    players: "Solo",
    chip: "Solo",
    tags: ["Music", "Godot"],
    in: ["solo"],
    credits: [
      { role: "Developers", names: ["Angad Kambli", "Pragyansh Chaturvedi"] },
      { role: "Design", names: ["Stuti Lilani"] },
    ],
    links: [{ label: "Source (CC0)", url: "https://github.com/r41k0u/Vibe" }],
    art: { shelf: "vibe-shelf", feat: "vibe-feat" },
    slice: "vibe-slice",
    logo: null,
    clip: "vibe",
    band: "#FFFFFF",
    onBand: "#000000",
  },
  {
    id: "enchant",
    title: "Enchant",
    url: "https://mayankmittal1.github.io/enchant.github.io/",
    pitch: "A procedurally generated endless 2D runner.",
    blurb: "A procedurally generated endless 2D runner.",
    shareLine: "A procedurally generated endless 2D runner.",
    players: "Solo",
    chip: "Solo",
    tags: ["Endless runner", "Godot"],
    in: ["solo"],
    credits: [
      { role: "Developers", names: ["Angad Kambli", "Mayank Mittal"] },
      { role: "Design", names: ["Sudanshu Patel"] },
    ],
    links: [
      { label: "Gameplay video", url: "https://www.youtube.com/watch?v=JnJ-akRGS8A" },
      { label: "Source", url: "https://github.com/angad-k/Enchant" },
    ],
    art: { shelf: "enchant-shelf", feat: "enchant-feat" },
    slice: "enchant-slice",
    logo: null,
    clip: "enchant",
    band: "#66B6DB",
    onBand: "#142958",
  },
  {
    id: "sentience",
    title: "Sentience",
    // Watch-only: it does not run in the browser (spec 2.5).
    watch: { label: "Watch demo", url: "https://www.youtube.com/watch?v=a57FwxNgt0s", name: "Watch the Sentience demo", share: "Watch the demo" },
    pitch: "A sci-fi 2D platformer. It does not run in the browser: watch the demo or download the build.",
    blurb: "A sci-fi 2D platformer. Not playable in the browser: watch the demo or download it.",
    shareLine: "A sci-fi 2D platformer.",
    players: "Solo",
    chip: "Solo",
    // Release 1.0 ships windows.zip, macosx.zip and linux.zip (checked 7 Dec 2026).
    tags: ["Platformer", "Godot + Effekseer VFX", "Windows, macOS, Linux"],
    in: ["solo"],
    credits: [{ role: "Developers", names: ["Angad Kambli", "Chirag Wadhwa", "Ayush Gupta", "Devanshu Chaudhari", "Shubham Bansode", "Varun Gupta"] }],
    links: [
      { label: "Download 1.0", url: "https://github.com/Org-Placeholder/Sentience/releases/tag/1.0" },
      { label: "Source", url: "https://github.com/Org-Placeholder/Sentience" },
    ],
    art: { shelf: "sentience-shelf", feat: "sentience-feat" },
    slice: "sentience-slice",
    logo: null,
    clip: null, // no approved clip yet
    band: "#000000",
    onBand: "#B3FFFF",
  },
];

// Between the games and the experiments. A tool has a wide tile with two ways in: `url` opens it, and its own page at
// /<id>/ explains it (for ProcSDF that is src/procsdf.mjs).
const tools = [
  {
    id: "procsdf",
    title: "ProcSDF",
    url: "https://sdf.angadkambli.com",
    pitch: "Melt, twist and animate 3D shapes in your browser.",
    shareLine: "Melt, twist and animate 3D shapes.",
    kind: "3D editor",
    credits: [{ role: "Developers", names: ["Angad Kambli", "Ayush Gupta", "Shubham Bansode"] }],
    art: { feat: "procsdf-feat" },
    clip: "procsdf",
  },
];

const experiments = [
  {
    id: "wasm-particle-system",
    name: "WASM Particle System",
    path: "/WASM-particle-system/",
    kind: "C++ to WebAssembly",
    what: "C++ compiled to WebAssembly with Emscripten. Episode 1 of the WASM experiments; runs up to about 1,000 particles live.",
    credits: [{ role: "Developer", names: ["Angad Kambli"] }],
    open: "https://www.angadkambli.com/WASM-particle-system/",
    source: { label: "Source", url: "https://github.com/angad-k/WASM-particle-system" },
    art: "wasm-file",
  },
  {
    id: "roshni",
    name: "Roshni",
    path: "github.com/angad-k/Roshni",
    kind: "Rust, raytracing",
    what: "A raytracer in Rust, following Ray Tracing in One Weekend, book 1.",
    credits: [{ role: "Developer", names: ["Angad Kambli"] }],
    open: null,
    source: { label: "Source", url: "https://github.com/angad-k/Roshni" },
    art: "roshni-file",
  },
  {
    id: "blender-renders",
    name: "Blender renders",
    path: "/Blender-miscellaneous/",
    kind: "Blender",
    what: "Shader-graph studies, volumetrics, and Default Cube Abduction.",
    credits: [{ role: "Made by", names: ["Angad Kambli"] }],
    open: "https://www.angadkambli.com/Blender-miscellaneous/",
    source: null,
    art: "blender-file",
  },
];

const footer = [
  { label: "angadkambli.com", note: "Personal site", url: "https://www.angadkambli.com" },
  { label: "GitHub", note: "github.com/angad-k", url: "https://github.com/angad-k" },
  { label: "Substack", note: "kambli.substack.com", url: "https://kambli.substack.com" },
];

// The five boxes on the studio's share image (spec 4.2).
const shareBoxes = ["skybonk", "outrun", "molotov", "arcade", "sentience"];

module.exports = { site, filters, games, tools, experiments, footer, shareBoxes };
