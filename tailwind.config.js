/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./**/*.{html,js}", "!./node_modules/**"],
  theme: {
    extend: {
      // Site palette: navy, the same as the free games list (free-games/page.js)
      // and the email's dark mode (email-v2/template.js).
      colors: {
        navy: {
          DEFAULT: "#0E1424", // page background
          raised: "#111A2E", // cards, inputs
          hover: "#17223A", // hover, chips
          line: "#1F2A44", // borders
        },
        ink: "#D5DCE6", // headings
        body: "#98A4B6", // text
        muted: "#8A97AD", // secondary text
        link: "#6EA8FF", // links on navy
        brand: "#2F6FE0", // buttons (same blue as the email)
      },
      fontFamily: {
        sans: ["-apple-system", "BlinkMacSystemFont", '"Segoe UI"', "Helvetica", "Arial", "sans-serif"],
      },
    },
  },
  plugins: [],
};
