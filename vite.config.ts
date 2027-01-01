import { defineConfig } from "vite";

export default defineConfig({
  build: {
    // For older versions, Vite rewrites light-dark() so that it follows only the system's theme, not the one chosen in Doublet.
    target: "chrome134",
    rollupOptions: {
      input: ["toolbar-menu.html", "options.html", "usage.html", "articles.html", "words.html", "reader.html", "own-text.html"],
    },
  },
});
