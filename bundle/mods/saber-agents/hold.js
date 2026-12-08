// Looking at a finished agent turns it from done to idle, which would drop its row to Docked under the pointer. The one
// being looked at stays done until focus leaves it or it goes back to work. No Herdr imports, so `node --test` can load
// this file.
const GRACE_MS = 1000; // the state can change a moment before the focus does

// `mem` is kept by the caller between calls ({} at first). Returns the list with the held agent's status put back to done.
export function holdDone(mem, list, now) {
  const last = mem.last ?? new Map();
  for (const a of list) if (last.get(a.address) === "done" && a.status === "idle") mem.held = { address: a.address, at: now };
  mem.last = new Map(list.map((a) => [a.address, a.status]));
  const held = mem.held && list.find((a) => a.address === mem.held.address);
  if (!held || held.status !== "idle" || (!held.focused && now - mem.held.at >= GRACE_MS)) mem.held = null;
  return mem.held ? list.map((a) => (a === held ? { ...a, status: "done" } : a)) : list;
}
