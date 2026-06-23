import type { Config } from "tailwindcss";

const config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          charcoal: "#141414",
          ink: "#1f2933",
          ivory: "#f7f3ea",
          gold: "#c8a85a",
          teal: "#2b8c8c",
        },
      },
      animation: {
        "fade-in": "fade-in 0.6s ease-out both",
        "fade-in-slow": "fade-in 1s ease-out both",
      },
      keyframes: {
        "fade-in": {
          from: { opacity: "0" },
          to: { opacity: "1" },
        },
      },
    },
  },
  plugins: []
} satisfies Config;

export default config;
