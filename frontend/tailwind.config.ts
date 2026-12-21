import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        cream: "var(--color-oyster-grey)",
        ink: "var(--color-brand-blue)",
        clay: "var(--color-terracotta)",
        olive: "var(--color-sage)",
        body: "var(--color-body-text)",
        border: "var(--color-sage)",
      },
      fontFamily: {
        sans: ["var(--font-body)", "sans-serif"],
        display: ["var(--font-display)"],
        body: ["var(--font-body)"],
        logo: ["var(--font-logo)", "serif"],
      },
      borderRadius: {
        card: "10px",
      },
    },
  },
  plugins: [],
};

export default config;
