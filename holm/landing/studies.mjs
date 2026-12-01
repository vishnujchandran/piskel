// Original animation studies, shared by the landing previews and editable model-v2 examples.
// Rasterize once during the build. No renderer, CDN or account required on the landing page.
import fs from "node:fs";
import path from "node:path";
import { crc32, deflateSync } from "node:zlib";

const SIZE = 24;
const studies = [
  {
    key: "moon-moth",
    name: "Moon moth",
    fps: 6,
    bg: "#24413e",
    desc: "A mint-green moth in flight.",
    palette: {
      d: "#17302f",
      s: "#4f9d81",
      m: "#94deab",
      l: "#daf2aa",
      w: "#fff1cc",
      a: "#eaa652",
      e: "#39444b"
    },
    rows: [
      ".......d..d.......",
      "m......da.d......m",
      "mm.....daad.....mm",
      "lmmms..aawa..smmml",
      "wllmms.awwa.sm mllw".replaceAll(" ", ""),
      "mlllmmsswwssmmlllm",
      "smwlammmaammmalwms",
      "dsmadlmmaamml damsd".replaceAll(" ", ""),
      ".dsmammmaammmamsd.",
      "..dssmmmaammmssd..",
      "...smlmsaasmlms...",
      "...smllsddsllms...",
      "..smlmsd..dsmlms..",
      "..lmmsd....dsmml..",
      "..msd........dsm..",
      ".sd............ds."
    ],
    poses: [
      { s: 1 },
      { s: 0.87, y: -1 },
      { s: 0.62, y: -2 },
      { s: 0.87, y: -1 }
    ]
  },
  {
    key: "pond-scout",
    name: "Pond scout",
    fps: 5,
    bg: "#293b38",
    desc: "A pocket-size frog, ready to hop.",
    palette: {
      d: "#23392f",
      g: "#569956",
      l: "#ade477",
      w: "#fff5d4",
      p: "#284452",
      b: "#ebbc70",
      c: "#db9165"
    },
    rows: [
      "...ddd....ddd...",
      "..dlll d..dlll d..".replaceAll(" ", ""),
      "..dlwpd..dlwpd..",
      ".dglllgddglllgd.",
      ".dllllgllglllld.",
      "dgllc llllllcllgd".replaceAll(" ", ""),
      "dggllldddlllgggd",
      ".dggllbbbbbllgd.",
      "..dg lbbbbbb lgd..".replaceAll(" ", ""),
      "..dgllbbbbllgd..",
      ".dggggllllggggd.",
      "dgllgdggggdgllgd",
      "dddddd....dddddd"
    ],
    poses: [{}, { y: 0 }, { s: 1.06, h: 0.87, y: 1 }, { s: 0.95, y: -2 }]
  },
  {
    key: "ember-lamp",
    name: "Ember lamp",
    fps: 5,
    bg: "#443638",
    desc: "A brass lantern with a flickering flame.",
    palette: {
      d: "#392a30",
      b: "#9a6641",
      c: "#e2a354",
      w: "#fff0ad",
      g: "#69716b",
      a: "#ffe072",
      f: "#f47644",
      s: "#635554"
    },
    rows: [
      ".....dddd.....",
      "....dbccbd....",
      "....dc..cd....",
      "....db..bd....",
      "...dbccccbd...",
      "..dbccwwccbd..",
      ".dbbbbbbbbbb d.".replaceAll(" ", ""),
      "..dgssssssgd..",
      "..dgsssfssgd..",
      "..dgssffssgd..",
      "..dgsfaffsgd..",
      "..dgsfaafsgd..",
      "..dgsfaafsgd..",
      "..dgsswwssgd..",
      ".dbccccccccbd.",
      ".dcccwwwwcccd.",
      "..dddddddddd.."
    ],
    poses: [{}, { f: 1 }, { f: 2 }, { f: 1 }]
  }
];
function pixels(study, pose) {
  const grid = Array.from({ length: SIZE }, () => Array(SIZE).fill("."));
  const sw = Math.max(...study.rows.map((r) => r.length)),
    sh = study.rows.length;
  const sx = pose.s ?? 1,
    sy = pose.h ?? 1,
    w = Math.round(sw * sx),
    h = Math.round(sh * sy),
    dx = Math.floor((SIZE - w) / 2),
    dy = Math.floor((SIZE - h) / 2) + (pose.y ?? 0);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let c =
        study.rows[Math.floor((y * sh) / h)][Math.floor((x * sw) / w)] || ".";
      if (pose.f && y === 8 && x === 7) c = pose.f === 1 ? "s" : "f";
      if (pose.f && y === 9 && x === 8) c = "a";
      if (c !== "." && !study.palette[c])
        throw Error(`Unknown color: ${study.key} ${c}`);
      grid[dy + y][dx + x] = c;
    }
  return grid;
}
function chunk(type, bytes) {
  const tag = Buffer.from(type),
    block = Buffer.alloc(12 + bytes.length);
  block.writeUInt32BE(bytes.length);
  tag.copy(block, 4);
  bytes.copy(block, 8);
  block.writeUInt32BE(crc32(Buffer.concat([tag, bytes])), block.length - 4);
  return block;
}
function png(frames, palette) {
  const width = SIZE * frames.length,
    stride = 1 + width * 4,
    scan = Buffer.alloc(stride * SIZE);
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < width; x++) {
      const hex = palette[frames[Math.floor(x / SIZE)][y][x % SIZE]];
      if (hex) {
        const i = y * stride + 1 + x * 4;
        Buffer.from(hex.slice(1), "hex").copy(scan, i);
        scan[i + 3] = 255;
      }
    }
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width);
  head.writeUInt32BE(SIZE, 4);
  head[8] = 8;
  head[9] = 6;
  return Buffer.concat([
    Buffer.from("89504e470d0a1a0a", "hex"),
    chunk("IHDR", head),
    chunk("IDAT", deflateSync(scan)),
    chunk("IEND", Buffer.alloc(0))
  ]);
}
export function buildStudies(web) {
  const dir = path.join(web, "examples");
  fs.mkdirSync(dir);
  for (const s of studies) {
    const frames = s.poses.map((p) => pixels(s, p));
    const sheet = png(frames, s.palette);
    fs.writeFileSync(path.join(dir, s.key + ".png"), sheet);
    const layer = {
      name: "Pixels",
      opacity: 1,
      frameCount: frames.length,
      chunks: [
        {
          layout: frames.map((_, i) => [i]),
          base64PNG: "data:image/png;base64," + sheet.toString("base64")
        }
      ]
    };
    fs.writeFileSync(
      path.join(dir, s.key + ".piskel"),
      JSON.stringify({
        modelVersion: 2,
        piskel: {
          name: s.name,
          description: s.desc,
          width: SIZE,
          height: SIZE,
          fps: s.fps,
          layers: [JSON.stringify(layer)],
          hiddenFrames: []
        }
      })
    );
  }
  return studies;
}
