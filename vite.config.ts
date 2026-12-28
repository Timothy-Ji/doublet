import { defineConfig } from "vite";

export default defineConfig({
  build: {
    // For older versions, Vite rewrites light-dark() so that it follows only the system's theme, not the one chosen in Doublet.
    target: "chrome134",
    rollupOptions: {
      input: ["sidepanel.html", "options.html", "usage.html", "articles.html", "words.html", "reader.html", "src/background.ts"],
      // The manifest needs a fixed file name for the background script.
      output: { entryFileNames: "[name].js" },
    },
  },
});
