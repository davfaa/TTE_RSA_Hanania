/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,jsx}", "./public/index.html"],
  theme: {
    extend: {
      colors: {
        primary: { DEFAULT: "#2563EB", hover: "#1D4ED8", light: "#EFF6FF" },
        accent: { DEFAULT: "#8B5FBF", hover: "#704B99", light: "#F5F3F9" },
        navy: { DEFAULT: "#0F1F3D", hover: "#172E5A" },
        ink: "#172033",
      },
      fontFamily: {
        heading: ["Plus Jakarta Sans", "sans-serif"],
        sans: ["Inter", "sans-serif"],
      },
      boxShadow: {
        card: "0 2px 8px -2px rgba(15,31,61,0.08), 0 4px 16px -4px rgba(15,31,61,0.04)",
        dropdown: "0 4px 24px -4px rgba(15,31,61,0.12)",
        floating: "0 8px 32px -8px rgba(15,31,61,0.16)",
      },
    },
  },
  plugins: [],
};
