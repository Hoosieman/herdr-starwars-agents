// An agent's load as a reactor core: a glowing orb that pulses faster as CPU climbs and swells with memory. Kyber blue,
// then orange and red as CPU gets heavy; a ring around it warns the same way about memory.
import { div } from "gpui-kit";

const BOX = 34;
const BLUE = "#5cc8ff";
const ORANGE = "#ff9a3d";
const RED = "#ff4a4a";
// From this CPU (% of all cores): the pulse's period in ms, and the colour. An idle core (under 1%) glows without pulsing.
const PULSE = [
  { cpu: 50, ms: 350, color: RED },
  { cpu: 25, ms: 600, color: ORANGE },
  { cpu: 10, ms: 900, color: BLUE },
  { cpu: 4, ms: 1500, color: BLUE },
  { cpu: 1, ms: 2400, color: BLUE },
];
const FULL_GB = 8;

// The core's diameter in px: 7 with no memory to 18 at FULL_GB. A log scale, so 0.2, 1 and 3 GB look different.
export const coreSize = (gb) => Math.round(7 + 11 * Math.min(1, Math.log2(1 + gb) / Math.log2(1 + FULL_GB)));

export function reactor(id, l) {
  const box = div().id(id).size(BOX).flex_none().relative();
  if (!l) return box;
  const p = PULSE.find((s) => l.cpu >= s.cpu);
  const color = p?.color ?? BLUE;
  const d = coreSize(l.gb);
  const disc = (size) => div().absolute().left((BOX - size) / 2).top((BOX - size) / 2).size(size).rounded_full();
  // The ids carry the period: a changed beat starts a new animation.
  const glow = (key, size, from, to) => {
    const el = disc(size).id(`${id}-${key}-${p?.ms ?? 0}`).bg(color);
    return p ? el.loop("opacity", { from, to, period: p.ms }) : el.opacity(from);
  };
  const ring = l.gb >= 8 ? RED : l.gb >= 4 ? ORANGE : null;
  return box.tooltip(`CPU ${l.cpu}% · Memory ${l.gb.toFixed(1)} GB`)
    .child(glow("haze", d + 14, 0.05, 0.22))
    .child(glow("halo", d + 7, 0.12, 0.42))
    .child(glow("core", d, 0.5, 1))
    .child(glow("hot", Math.max(3, Math.round(d * 0.45)), 0.4, 0.9).bg("#ffffff"))
    .children(ring ? [disc(d + 10).border(1).border_color(ring)] : []);
}
