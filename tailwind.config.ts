import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        cocoa: {
          50: "#fbf6f3",
          100: "#f5e9e2",
          200: "#e9d2c4",
          300: "#d8b09a",
          400: "#c38a6d",
          500: "#a96a4b",
          600: "#8a5239",
          700: "#6b3e2c",
          800: "#4a2a1e",
          900: "#2e1a12",
        },
        cream: "#fffaf5",
        gold: {
          400: "#f0b95c",
          500: "#e0a03a",
          600: "#c5862a",
        },
        berry: "#b4235a",
      },
      fontFamily: {
        display: ["var(--font-display)", "Georgia", "serif"],
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
      },
      boxShadow: {
        soft: "0 10px 40px -12px rgba(74, 42, 30, 0.18)",
      },
      keyframes: {
        "slide-up": {
          "0%": { opacity: "0", transform: "translateY(12px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: {
        "slide-up": "slide-up 0.4s ease-out both",
      },
    },
  },
  plugins: [],
};

export default config;
