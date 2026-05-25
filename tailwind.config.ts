import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./app/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Core palette
        void: "#070711",
        abyss: "#0a0a14",
        surface: "#0f0f1a",
        panel: "#13131f",
        card: "#17172a",
        border: "#252538",
        "border-bright": "#3a3a5c",
        // Accent system
        cyan: {
          DEFAULT: "#22d3ee",
          dim: "#0e7490",
          glow: "rgba(34, 211, 238, 0.15)",
        },
        indigo: {
          DEFAULT: "#818cf8",
          dim: "#4338ca",
          glow: "rgba(129, 140, 248, 0.15)",
        },
        violet: {
          DEFAULT: "#a78bfa",
          dim: "#6d28d9",
          glow: "rgba(167, 139, 250, 0.15)",
        },
        emerald: {
          DEFAULT: "#34d399",
          dim: "#065f46",
          glow: "rgba(52, 211, 153, 0.12)",
        },
        amber: {
          DEFAULT: "#fbbf24",
          dim: "#92400e",
          glow: "rgba(251, 191, 36, 0.12)",
        },
        rose: {
          DEFAULT: "#fb7185",
          dim: "#9f1239",
          glow: "rgba(251, 113, 133, 0.12)",
        },
        // Text
        "text-primary": "#e2e8f0",
        "text-secondary": "#94a3b8",
        "text-muted": "#475569",
        "text-dim": "#2d3748",
      },
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
        mono: ["var(--font-geist-mono)", "Menlo", "monospace"],
      },
      backgroundImage: {
        "gradient-radial": "radial-gradient(var(--tw-gradient-stops))",
        "gradient-conic": "conic-gradient(from 180deg at 50% 50%, var(--tw-gradient-stops))",
        "grid-pattern":
          "linear-gradient(rgba(255,255,255,.03) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.03) 1px, transparent 1px)",
      },
      animation: {
        "pulse-slow": "pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite",
        "spin-slow": "spin 8s linear infinite",
        "ping-slow": "ping 3s cubic-bezier(0, 0, 0.2, 1) infinite",
        scanline: "scanline 2s ease-in-out infinite",
        glow: "glow 2s ease-in-out infinite alternate",
        "fade-in": "fadeIn 0.5s ease-out forwards",
        "slide-up": "slideUp 0.4s ease-out forwards",
        "slide-right": "slideRight 0.4s ease-out forwards",
        shimmer: "shimmer 2s linear infinite",
        float: "float 6s ease-in-out infinite",
      },
      keyframes: {
        scanline: {
          "0%, 100%": { transform: "translateY(-100%)" },
          "50%": { transform: "translateY(100%)" },
        },
        glow: {
          "0%": { boxShadow: "0 0 5px rgba(34, 211, 238, 0.3)" },
          "100%": { boxShadow: "0 0 20px rgba(34, 211, 238, 0.6), 0 0 40px rgba(34, 211, 238, 0.2)" },
        },
        fadeIn: {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        slideUp: {
          "0%": { opacity: "0", transform: "translateY(20px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        slideRight: {
          "0%": { opacity: "0", transform: "translateX(-20px)" },
          "100%": { opacity: "1", transform: "translateX(0)" },
        },
        shimmer: {
          "0%": { backgroundPosition: "-1000px 0" },
          "100%": { backgroundPosition: "1000px 0" },
        },
        float: {
          "0%, 100%": { transform: "translateY(0px)" },
          "50%": { transform: "translateY(-10px)" },
        },
      },
      boxShadow: {
        "glow-cyan": "0 0 20px rgba(34, 211, 238, 0.3)",
        "glow-indigo": "0 0 20px rgba(129, 140, 248, 0.3)",
        "glow-violet": "0 0 20px rgba(167, 139, 250, 0.3)",
        "glow-sm": "0 0 10px rgba(34, 211, 238, 0.2)",
        "inner-glow": "inset 0 0 30px rgba(34, 211, 238, 0.05)",
        panel: "0 0 0 1px rgba(255,255,255,0.05), 0 4px 24px rgba(0,0,0,0.4)",
        card: "0 0 0 1px rgba(255,255,255,0.06), 0 2px 12px rgba(0,0,0,0.3)",
      },
    },
  },
  plugins: [],
};

export default config;
