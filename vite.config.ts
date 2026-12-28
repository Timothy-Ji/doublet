import { defineConfig } from "vite";

export default defineConfig({
  build: {
    rollupOptions: {
      input: ["sidepanel.html", "options.html", "usage.html", "articles.html", "reader.html", "src/background.ts"],
      // The manifest needs a fixed file name for the background script.
      output: { entryFileNames: "[name].js" },
    },
  },
});
