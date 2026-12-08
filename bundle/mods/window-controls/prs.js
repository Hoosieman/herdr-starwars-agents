// The pull requests waiting for your review: reads them every few minutes (mods/pr-reviews/prs.py), shares them as
// "pr-reviews", says when one arrives, and draws the count in the title strip. Click it for the list (pr-reviews).
// What to watch is in ~/.config/herdr-app/pr-reviews.json, kept out of the repo: { "azure": true, "github": ["owner/repo"] }.
// Without that file there is nothing to show.
import { div, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { run, exec, appHome, readTextFile, shared, setShared, notify, checking } from "herdr";

const KEY = "pr-reviews"; // { prs, errors, at }
const POLL_MS = 3 * 60000;
const SEEN = "prs.seen"; // localStorage: keys already announced

export class PrWatch {
  start(cx) {
    if (checking()) return;
    this.busy = false;
    this.poll(cx);
    cx.timer.every(POLL_MS, (cx) => this.poll(cx));
  }

  poll(cx) {
    if (this.busy) return;
    this.busy = true;
    cx.spawn(async (cx) => {
      try { await this.load(); } catch (e) {
        console.log(`window-controls PRs: ${e?.message ?? e}`);
        setShared(KEY, { prs: shared(KEY)?.prs ?? [], errors: [String(e?.message ?? e)], at: Date.now() });
      } finally { this.busy = false; }
      cx.notify();
    });
  }

  async load() {
    const config = await readTextFile(`${appHome()}/pr-reviews.json`);
    if (!config) return setShared(KEY, null);
    const r = await exec("python3", ["-I", `${appHome()}/mods/pr-reviews/prs.py`, config], { timeout: 120000 });
    if (r.code !== 0) throw new Error(String(r.stderr).trim().split("\n").at(-1));
    const { prs, errors } = JSON.parse(r.stdout);
    // A source that failed this time keeps what it had: an expired sign-in must not read as nothing to review.
    const had = errors.length ? (shared(KEY)?.prs ?? []).filter((p) => !prs.some((q) => q.key === p.key)
      && errors.some((e) => e.startsWith("Azure:") ? p.key.startsWith("azure/") : e.startsWith("GitHub:") ? p.key.startsWith("github/") : p.key.startsWith(`github/${e.split(":")[0]}#`))) : [];
    const all = [...prs, ...had];
    setShared(KEY, { prs: all, errors, at: Date.now() });
    this.announce(all);
  }

  // A toast for each PR not seen before; the first ever read is all old news.
  announce(prs) {
    const saved = localStorage.getItem(SEEN);
    const seen = new Set(JSON.parse(saved ?? "[]"));
    const fresh = prs.filter((p) => !seen.has(p.key));
    localStorage.setItem(SEEN, JSON.stringify([...seen, ...fresh.map((p) => p.key)].slice(-500)));
    if (saved == null || !fresh.length) return;
    const [p] = fresh;
    const action = { name: "mod.open", args: { name: "pr-reviews" } };
    if (fresh.length === 1) notify({ title: `${p.author} needs a review`, body: `${p.repo} #${p.number} · ${p.title}`, level: "info", timeout: 10000, action });
    else notify({ title: `${fresh.length} new PRs to review`, body: fresh.slice(0, 3).map((q) => `${q.repo} #${q.number}`).join(", "), level: "info", timeout: 10000, action });
  }

  // Gold while any wait, dim at none, a ! when a source couldn't be read.
  chip(t) {
    const s = shared(KEY);
    if (!s) return null;
    const n = s.prs.length, bad = s.errors.length > 0;
    return h_flex().id("prs").flex_none().whitespace_nowrap().h(24).px(7).gap(6).items_center().rounded(6).text_size(11.5).cursor_pointer()
      .text_color(n ? t.accent : t.dim).hover((el) => el.bg(t.hover))
      .tooltip(bad ? s.errors.join("\n") : "Pull requests waiting for your review")
      .on_mouse_down("left", (_e, cx) => cx.stop_propagation()).on_click(() => run("mod.open", { name: "pr-reviews" }))
      .child(svg("mods/workspace-chrome/git-compare.svg").size(13))
      .child(n ? `${n} PR${n === 1 ? "" : "s"} to review` : "No PRs")
      .when(bad, (el) => el.child(div().text_color(t.blocked).child("!")));
  }
}
