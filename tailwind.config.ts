import type { Config } from "tailwindcss";
const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: { extend: { colors: { ink: "#172033", brand: "#5B5BD6", mint: "#16A085" } } },
  plugins: []
};
export default config;
