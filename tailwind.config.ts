import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        ink: "#1a2e35",
        ledger: { 50: "#f2f7f5", 100: "#e0ede8", 500: "#2f7d5b", 600: "#256b4d", 700: "#1d5540" },
      },
    },
  },
  plugins: [],
};

export default config;
