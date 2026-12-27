# Doublet

An AI-powered language learning assistant, built as a Chrome extension.

Written in TypeScript and built with Vite. So far it is only a placeholder popup:

- `public/manifest.json`: the extension manifest, copied into `dist/` as is
- `popup.html` and `src/popup.ts`: the toolbar popup

Keep TypeScript on 6.0 until typescript-eslint supports 7.

## AI provider

- Call models through the OpenAI-compatible chat completions API, so the same code works with OpenAI and a local Ollama server (`http://localhost:11434/v1` by default). Avoid provider-specific features.
- The base URL, model and API key are user settings. Ollama doesn't need a key.
- Never bundle an API key in the extension: anyone who installs it can extract it.

## Commands

- Install: `pnpm install`
- Build: `pnpm build` (type-checks, then writes the extension to `dist/`)
- Test: `pnpm test` (passes when there are no tests; remove `--passWithNoTests` from `package.json` when adding the first one)
- Lint: `pnpm lint`

To try it in Chrome, open `chrome://extensions`, turn on Developer mode, choose "Load unpacked" and select `dist/`.

## Working rules

- Write the plainest code that solves the current problem. No abstractions, options or configuration for future needs.
- Prefer the standard library and existing dependencies.
- Use clear names and structure. Comments explain why, not what.
- Reject bad input with a plain message instead of guessing.
- Keep changes small and scoped to the task. No unrelated refactoring.
- Ask before design choices that are hard to reverse. Otherwise pick the simplest option and say what you chose.
- Never read or commit secrets or real user data.
- For code changes, run the build, tests and linter before saying work is done. Report failures honestly.
- Leave changes uncommitted for review.

## Tests

Write a test only for a bug that would matter, and name that bug before writing it.

- Test behaviour through public interfaces, not wording, layout or internals.
- Use fast local dependencies for real. Use simple in-memory fakes for external services.
- When fixing a bug that would matter, first write a test that reproduces it.
- Don't depend on real time: pass in the clock and sleep functions.
- Check that a new test fails when you break the code it guards.
