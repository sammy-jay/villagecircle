// font-scale runs after Tailwind so it sees every generated text size (see postcss-font-scale.js).
module.exports = { plugins: { tailwindcss: {}, "./postcss-font-scale.js": {}, autoprefixer: {} } };
