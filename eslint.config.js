import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import tseslint from "typescript-eslint";

export default defineConfig(
  globalIgnores(["dist/", ".claude/worktrees/"]),
  js.configs.recommended,
  tseslint.configs.recommended,
);
