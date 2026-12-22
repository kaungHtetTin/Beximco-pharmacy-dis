import tailwind from "@tailwindcss/vite";
export default {
  plugins: [tailwind()],
  publicDir: "static",
  build: { outDir: "public", emptyOutDir: false },
};
