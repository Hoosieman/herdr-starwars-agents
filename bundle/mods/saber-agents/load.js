// Two load.py readings as percentages. No Herdr imports, so `node --test` can load this file.
const GB = 1024 ** 3;
const gb = (bytes) => Math.round((bytes / GB) * 10) / 10;

// `{ pc: { cpu, used, total }, trees: { pid: { cpu, gb } } }`: CPU as whole % of all the machine's cores, memory in GB.
// Null without an earlier reading to measure from. A tree first seen in `now` waits for the next one.
export function loadBetween(prev, now) {
  const span = now?.sys?.total - prev?.sys?.total;
  if (!(span > 0)) return null;
  const pct = (ticks) => Math.max(0, Math.min(100, Math.round((ticks / span) * 100)));
  const trees = {};
  for (const [pid, tree] of Object.entries(now.trees)) {
    const was = prev.trees[pid]?.procs;
    if (!was) continue;
    let ticks = 0;
    // A process not in the last reading started since, so all its time counts.
    for (const [k, time] of Object.entries(tree.procs)) ticks += time - (was[k] ?? 0);
    trees[pid] = { cpu: pct(ticks), gb: gb(tree.ram) };
  }
  return { pc: { cpu: pct(span - (now.sys.idle - prev.sys.idle)), used: gb(now.ram.used), total: gb(now.ram.total) }, trees };
}
