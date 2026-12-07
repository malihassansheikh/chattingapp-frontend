/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "Segoe UI", "Roboto", "sans-serif"],
      },
      colors: {
        // neutral blue-slate surfaces
        ink: {
          950: "#090b11",
          900: "#0e1118",
          850: "#12151e",
          800: "#171b26",
          700: "#1e2330",
          600: "#2a3040",
          500: "#3a4257",
        },
        // refined indigo-violet accent
        brand: {
          300: "#b4a9ff",
          400: "#9a8cfb",
          500: "#7c6cf2",
          600: "#6a58e0",
          700: "#5646c2",
        },
        seen: "#6fd3ff",
        online: "#22c55e",
      },
      keyframes: {
        pop: { from: { opacity: "0", transform: "translateY(6px) scale(0.985)" } },
        rise: { from: { opacity: "0", transform: "translateY(12px)" } },
        fade: { from: { opacity: "0" } },
        slide: { from: { opacity: "0", transform: "translateX(20px)" } },
        toast: { from: { opacity: "0", transform: "translate(-50%, 10px)" } },
        dot: {
          "0%, 60%, 100%": { transform: "translateY(0)", opacity: "0.45" },
          "30%": { transform: "translateY(-4px)", opacity: "1" },
        },
        ring: {
          "0%": { boxShadow: "0 0 0 0 rgba(34,197,94,0.55)" },
          "70%, 100%": { boxShadow: "0 0 0 6px rgba(34,197,94,0)" },
        },
        callring: {
          "0%": { boxShadow: "0 0 0 0 rgba(124,108,242,0.55)" },
          "70%, 100%": { boxShadow: "0 0 0 34px rgba(124,108,242,0)" },
        },
      },
      animation: {
        pop: "pop 0.2s ease-out both",
        rise: "rise 0.4s ease-out both",
        fade: "fade 0.2s ease-out both",
        slide: "slide 0.25s ease-out both",
        toast: "toast 0.25s ease-out both",
        dot: "dot 1.2s infinite ease-in-out",
        ring: "ring 2.4s ease-out infinite",
        callring: "callring 1.8s ease-out infinite",
      },
    },
  },
  plugins: [],
};
