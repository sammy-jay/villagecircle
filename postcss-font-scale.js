/*
 * Text scale for the whole app.
 *
 * Every plain font size in the CSS (Tailwind's text-[17px], the theme sizes, globals.css) is rewritten to
 *   max(12px, 17px * var(--font-scale))
 * so one number, --font-scale in src/app/globals.css, makes all text larger or smaller. Class names in the
 * code keep the sizes from the design boards; the browser shows them times --font-scale.
 *
 * Sizes at or under 12px are left alone, and nothing is scaled below 12px, so small labels stay readable.
 * Sizes that are not a plain px or rem value (percentages, em, clamp(), max()) are left alone.
 */
const FLOOR_PX = 12;
const PLAIN = /^(\d*\.?\d+)(px|rem)$/;

module.exports = () => ({
  postcssPlugin: "font-scale",
  Declaration: {
    "font-size": (decl) => {
      const m = PLAIN.exec(decl.value.trim());
      if (!m) return;
      const px = m[2] === "rem" ? parseFloat(m[1]) * 16 : parseFloat(m[1]);
      if (px <= FLOOR_PX) return;
      decl.value = `max(${FLOOR_PX}px, ${m[1]}${m[2]} * var(--font-scale, 1))`;
    },
  },
});
module.exports.postcss = true;
