// The pull requests waiting for your review, as a dialog: click one to open it. Window-controls reads them (prs.py) and
// shows how many in the title strip.
import { View, div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { theme, shared, props, closeOverlay } from "herdr";

export default class PrReviews extends View {
  render() {
    const t = theme();
    const s = shared("pr-reviews") ?? { prs: [], errors: [] };
    const repos = [...new Set(s.prs.map((p) => p.repo))];
    const row = (p) => h_flex().id(p.key).px(10).py(6).gap(10).rounded(7).items_center().cursor_pointer()
      .hover((el) => el.bg(t.hover))
      .on_click((_e, cx) => { cx.open_url(p.url); closeOverlay(props().overlay); })
      .child(div().w(52).flex_none().text_color(t.dim).child(`#${p.number}`))
      .child(div().flex_1().min_w(0).truncate().text_color(t.foreground).child(p.title))
      .child(div().flex_none().text_size(11.5).text_color(t.dim).child(p.author));
    return v_flex().size_full().min_h(0).bg(t.popover).text_size(13)
      .child(div().px(18).pt(16).pb(6).flex_none().text_size(15).font_semibold().text_color(s.prs.length ? t.accent : t.foreground)
        .child(s.prs.length ? `${s.prs.length} PR${s.prs.length === 1 ? "" : "s"} to review` : "No PRs to review"))
      .children(s.errors.map((e) => div().px(18).pb(4).flex_none().text_size(11.5).text_color(t.blocked).child(e)))
      .child(v_flex().id("pr-list").flex_1().min_h(0).px(8).pb(10).overflow_y_scrollbar()
        .children(repos.flatMap((r) => [
          div().px(10).pt(10).pb(4).text_size(11.5).font_medium().text_color(t.dim).child(r),
          ...s.prs.filter((p) => p.repo === r).map(row),
        ])));
  }
}
