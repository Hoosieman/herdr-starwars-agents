// Blaster power cells: a short row of charge cells that light up with load. CPU is kyber blue and
// memory is violet, so neither reads as a context saber (green / orange / red); a heavy load turns its lit cells orange,
// then red.
import { div } from "gpui-kit";
import { h_flex } from "gpui-base";

export const CPU = "#5cc8ff";
export const MEM = "#b47cff";
const HOT = "#ff9a3d";
const CRITICAL = "#ff4a4a";

// How many cells are lit: one per step reached.
export const litCells = (value, steps) => steps.filter((s) => value >= s).length;

export const heat = (value, hot, critical, color) => (value >= critical ? CRITICAL : value >= hot ? HOT : color);

// label (optional), cells, value. `text` sits in a fixed slot (`slot` px) so nothing shifts as the numbers change.
export function cells(t, { label, text, lit, count, color, size = 9, w = 4, h = 7, slot = 26 }) {
  const bank = [];
  for (let i = 0; i < count; i++) {
    const on = i < lit;
    bank.push(div().w(w).h(h).flex_none().rounded(1).bg(on ? color : t.input).opacity(on ? 0.55 + 0.45 * ((i + 1) / count) : 0.35));
  }
  return h_flex().flex_none().gap(4).items_center().text_size(size)
    .when(Boolean(label), (el) => el.child(div().flex_none().text_color(t.dim).child(label)))
    .child(h_flex().flex_none().gap(1.5).items_center().children(bank))
    .child(div().w(slot).flex_none().whitespace_nowrap().text_color(color).child(text));
}
