// Hand-authored pixel miniatures for the public gallery. No upstream website art.
export const characters = [
  {
    key: "comet-kite",
    name: "Comet kite",
    desc: "A paper kite on a windy afternoon.",
    fps: 5,
    palette: {
      d: "#453953",
      a: "#e56765",
      l: "#ffc486",
      c: "#ffeccc",
      b: "#70bab5"
    },
    rows: [
      ".......d.......",
      "......dld......",
      ".....dllad.....",
      "....dcllaad....",
      "...dcccaaaad...",
      "..dbbbddaaaad..",
      "...dbbbdaa ad...".replaceAll(" ", ""),
      "....dbbdadd....",
      ".....dbddd.....",
      "......ddd......",
      ".......d.......",
      "......d........",
      ".....dbb.......",
      ".....d.........",
      "......daa......",
      ".......d......."
    ],
    poses: [{}, { s: 0.94, y: -1 }, { s: 0.88, y: -2 }, { s: 0.94, y: -1 }]
  },
  {
    key: "post-snail",
    name: "Post snail",
    desc: "A courier with a letter tucked in its shell.",
    fps: 5,
    palette: {
      d: "#5a3744",
      p: "#d86667",
      c: "#ffb478",
      l: "#ffe1a0",
      g: "#80ba9e",
      e: "#e0eed6"
    },
    rows: [
      "............e..e",
      "....ddddd...d..d",
      "...dccccpd..g..g",
      "..dclllcppd.gggg",
      "..dclppdc pddgggg".replaceAll(" ", ""),
      "..dcpcclcpdggdgg",
      "..dcccdccpdggggd",
      "...dccc ppdggggd.".replaceAll(" ", ""),
      ".ddddddddggggd..",
      "dgggggggggggd...",
      ".dgggggggggd....",
      "..ddddddddd....."
    ],
    poses: [{}, { s: 1.05 }, { s: 1.1, h: 0.92, y: 1 }, { s: 1.05 }]
  },
  {
    key: "cloud-skiff",
    name: "Cloud skiff",
    desc: "A tiny airship drifting home.",
    fps: 4,
    palette: {
      d: "#343a50",
      b: "#787b95",
      g: "#65aba1",
      m: "#9de0bc",
      w: "#ffeabd",
      c: "#eca967"
    },
    rows: [
      ".......ddd......",
      "......dmwwd.....",
      ".....dmmwwgd....",
      "....dmmwwgggd...",
      "...dmmmwwggggd..",
      "..dmmmwwwgggggd.",
      ".dddddddddddddd.",
      "......d..d......",
      "..dd..d..d..dd..",
      "..dcddddddddcd..",
      "...dccccccccd...",
      "....dbbbbbb d....".replaceAll(" ", ""),
      ".....dddddd....."
    ],
    poses: [{}, { y: -1 }, { y: -2 }, { y: -1 }]
  }
];
export function handheld(s) {
  const shades = ["#233b34", "#50624a", "#8ca765", "#d4df98"];
  const entries = Object.entries(s.palette).sort(
    ([, a], [, b]) => luma(a) - luma(b)
  );
  return {
    ...s,
    key: "handheld-" + s.key,
    name: "Handheld " + s.name,
    category: "Gameboy retro",
    palette: Object.fromEntries(
      entries.map(([c], i) => [
        c,
        shades[Math.round((3 * i) / (entries.length - 1))]
      ])
    )
  };
}
function luma(hex) {
  const n = parseInt(hex.slice(1), 16);
  return ((n >> 16) * 3 + ((n >> 8) & 255) * 6 + (n & 255)) / 10;
}
function grid(w, h, fn) {
  return Array.from({ length: h }, (_, y) =>
    Array.from({ length: w }, (_, x) => fn(x, y))
  );
}
function landscape(key, name, tone, terrain) {
  const w = 64,
    h = 32,
    palette = Object.fromEntries(
      "abcdefghijkl".split("").map((c, i) => [c, tone[i]])
    );
  const sky = grid(w, h, (x, y) => {
    if ((x - 47) ** 2 + (y - 8) ** 2 <= 24) return "d";
    if (y < 12 && (x * 43 + y * 29) % 113 === 0) return "c";
    return y < 8 ? "a" : y < 15 ? "b" : "c";
  });
  const ridge = grid(w, h, (x, y) => {
    const peak =
      terrain === 0
        ? 14 + Math.floor(Math.abs((x % 24) - 12) * 0.65)
        : terrain === 1
          ? 11 + Math.floor(Math.abs((x % 19) - 9) * 0.8)
          : 12 + Math.floor((x % 28) / 7) * 2;
    return y >= peak ? (y < peak + 2 ? "f" : "e") : ".";
  });
  const near = grid(w, h, (x, y) => {
    if (terrain === 0) {
      const top = 19 + (x % 2) + Math.abs((x % 15) - 7);
      if (y >= top && y <= 29) return x % 15 < 7 ? "g" : "h";
      return y >= 29 ? "h" : ".";
    }
    if (terrain === 1) {
      const top = 17 + Math.floor((x % 37) / 8) * 3;
      if (y >= top) return y === top ? "i" : y < top + 3 ? "g" : "h";
      return ".";
    }
    const top = 19 + ((Math.floor(x / 6) * 17) % 10);
    return y >= top ? (x % 6 === 2 && (y - top) % 5 === 2 ? "j" : "h") : ".";
  });
  return {
    key,
    name,
    category: "Layered backgrounds",
    desc: name + " — three editable planes.",
    fps: 6,
    palette,
    layers: [
      { name: "Sky", frames: [sky] },
      { name: "Distant ridge", frames: [ridge] },
      { name: "Foreground", frames: [near] }
    ]
  };
}
function tileset(k, title, pal, kind) {
  const grid1 = grid(32, 32, (x, y) => {
    const X = x % 16,
      Y = y % 16,
      t = (x >> 4) + 2 * (y >> 4);
    if (!X || !Y) return "a";
    switch (kind) {
      case 0:
        return Y % 7 === 0 || (X + Math.floor(Y / 7) * 4 + t * 2) % 9 === 0
          ? "b"
          : Y % 7 === 1
            ? "d"
            : (X + Y + t) % 11 === 0
              ? "d"
              : "c";
      case 1:
        return Y < 3 + t
          ? "d"
          : (X * 3 + Y * 5 + t) % 19 < 3
            ? "b"
            : (X + Y * 2 + t) % 11 === 0
              ? "d"
              : "c";
      case 2:
        return (Y + t) % 6 === 2 && (X + t * 2) % 13 < 7
          ? "d"
          : (Y + t) % 6 === 3
            ? "b"
            : "c";
      case 3:
        return (X === 3 + t && Y > 3) || (Y === 10 - t && X >= 3 + t)
          ? "d"
          : X % 8 === 1 && Y % 8 === 1
            ? "b"
            : "c";
      case 4:
        return (X + Y + t * 3) % 13 < 2
          ? "d"
          : (X - Y + t) % 12 === 0
            ? "b"
            : "c";
      default:
        return (X < 3 && Y < 6 + t) || Y > 12 - t
          ? "b"
          : (X + 2 * Y + t) % 9 < 2
            ? "d"
            : "c";
    }
  });
  return {
    key: k,
    name: title,
    desc: title + " — four editable 16 × 16 tiles.",
    category: "Tilesets",
    fps: 6,
    palette: Object.fromEntries("abcd".split("").map((c, i) => [c, pal[i]])),
    layers: [{ name: "Tiles", frames: [grid1] }]
  };
}
export const scenes = [
  landscape(
    "fir-valley",
    "Fir valley",
    [
      "#38465b",
      "#597386",
      "#97afa1",
      "#fce4a1",
      "#4c716b",
      "#75a18a",
      "#305e53",
      "#203d42",
      "#adbb83",
      "#f6d679"
    ],
    0
  ),
  landscape(
    "red-mesa",
    "Red mesa",
    [
      "#9f6772",
      "#dd9380",
      "#f0bd8e",
      "#ffdd96",
      "#ad6870",
      "#df9381",
      "#934e5b",
      "#5a414b",
      "#ffbd8c",
      "#f4c46a"
    ],
    1
  ),
  landscape(
    "blue-hour",
    "Blue hour",
    [
      "#25314f",
      "#404d72",
      "#7c82a0",
      "#f2dfac",
      "#556082",
      "#9192ad",
      "#384665",
      "#26344d",
      "#b4b8bd",
      "#ffd78a"
    ],
    2
  ),
  ...[
    ["cobbles", "Canal cobbles", ["#37434e", "#53616b", "#86939a", "#b4c6c2"]],
    [
      "clover-bank",
      "Clover bank",
      ["#344535", "#507249", "#76aa64", "#a4cc76"]
    ],
    ["tide-pool", "Tide pool", ["#253f5a", "#366784", "#568fa2", "#92ccd0"]],
    [
      "brass-tracks",
      "Brass tracks",
      ["#383743", "#645363", "#957464", "#dfb77d"]
    ],
    ["ice-shards", "Ice shards", ["#425573", "#5d7899", "#8aa8c2", "#cbe1e4"]],
    ["clay-steps", "Clay steps", ["#523c42", "#87564d", "#ba7c5f", "#e4aa75"]]
  ].map(([k, t, p], i) => tileset(k, t, p, i))
];
