// An agent's load as a portrait: the head of its Star Wars character (the one on the strip, starwars-agents) in a glowing
// ring. Memory sets the ring's colour, CPU how fast it pulses; the face itself stays clear. The heads are cut by
// starwars-agents' tools/make_heads.py, for drawing at HEAD px.
import { div, image } from "gpui-kit";

const BOX = 40;
const RING = 34;
const HEAD = 30;
const BACKDROP = "#3a4250"; // light enough for black hoods and visors to show
const HEADS = new Set(["starkiller", "anakin", "obiwan", "grievous", "dooku", "mace", "padme", "clone", "commander", "cody",
  "magnaguard", "battledroid", "superdroid", "destroyer", "assault", "fallen", "kota", "quigon", "maul", "luke"]);

// Kyber blue, orange from 1.5 GB (a fresh agent with its MCP servers is about 1), red from 4.
export const memoryColor = (gb) => (gb >= 4 ? "#ff4a4a" : gb >= 1.5 ? "#ff9a3d" : "#5cc8ff");

// The pulse's period in ms by CPU (% of all cores); null under 1%, a steady glow.
const PULSE = [[50, 350], [25, 600], [10, 900], [4, 1500], [1, 2400]];
export const pulseMs = (cpu) => PULSE.find(([from]) => cpu >= from)?.[1] ?? null;

// `character` is the cast key, or undefined: the ring then holds a plain glowing core. `l` is { cpu, gb }, or undefined
// before the first reading: the head alone.
export function portrait(t, id, character, l) {
  const at = (size) => div().absolute().left((BOX - size) / 2).top((BOX - size) / 2).size(size).rounded_full();
  const color = l ? memoryColor(l.gb) : t.input;
  const ms = l ? pulseMs(l.cpu) : null;
  // The ids carry the period: a changed beat starts a new animation.
  const glow = (key, el, from, to) => {
    const g = el.id(`${id}-${key}-${ms ?? 0}`);
    return ms ? g.loop("opacity", { from, to, period: ms }) : g.opacity(from);
  };
  const face = HEADS.has(character)
    ? image(`mods/saber-agents/portraits/${character}.png`).absolute().left((BOX - HEAD) / 2).top((BOX - HEAD) / 2).w(HEAD).h(HEAD)
    : at(10).bg(color);
  return div().id(id).size(BOX).flex_none().relative()
    .when(Boolean(l), (el) => el.tooltip(`CPU ${l.cpu}% · Memory ${l.gb.toFixed(1)} GB`)
      .child(glow("haze", at(BOX).bg(color), 0.12, 0.45)))
    .child(at(RING).bg(BACKDROP))
    .child(face)
    .child(glow("ring", at(RING).border(2).border_color(color), 0.55, 1));
}
