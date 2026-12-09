import type { Config } from "tailwindcss";
import animate from "tailwindcss-animate";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: { DEFAULT: "#0B1F4B", 700: "#0F2A63", 800: "#12306E", 900: "#081738" },
        accent: { DEFAULT: "#2F6BFF", 50: "#EEF3FF", 100: "#DCE7FF", 600: "#2559E0" },
        canvas: "#F6F8FC",
        ok: "#16A34A",
        warn: "#F59E0B",
        danger: "#DC2626",
      },
      fontFamily: { sans: ["var(--font-inter)", "ui-sans-serif", "system-ui", "sans-serif"] },
      borderRadius: { "2xl": "1rem", xl: "0.75rem" },
      boxShadow: {
        card: "0 1px 2px rgba(11,31,75,.04), 0 8px 24px -8px rgba(11,31,75,.08)",
        lift: "0 2px 4px rgba(11,31,75,.05), 0 18px 40px -12px rgba(11,31,75,.18)",
      },
      keyframes: {
        shimmer: { "100%": { transform: "translateX(100%)" } },
      },
      animation: { shimmer: "shimmer 1.6s infinite" },
    },
  },
  plugins: [animate],
};

export default config;
