# Doublet

A Chrome extension for learning Chinese by reading English articles in it, written in TypeScript and built with Vite. See `README.md` for setup and usage. Follow `DESIGN.md` for visual styling.

Sentence practice, which swaps sentences inside an article and checks the reader's answers, is hidden for now but still works. The Find sentences button and the "Swap with Doublet" right-click menu were its only ways in.

- `public/manifest.json`: the extension manifest, copied into `dist/` as is
- `src/background.ts`: opens the side panel when the toolbar icon is clicked, or for sentence practice
- `sidepanel.html` and `src/sidepanel.ts`: the side panel, which opens an article for reading and runs sentence practice
- `src/page.ts`: the functions Chrome runs inside the article
- `reader.html` and `src/reader.ts`: the reading page, which translates a whole article as the reader goes
- `src/article.ts`: finds the text of an article in a page, and keeps it with its translation until the reader removes it
- `src/translate.ts`: the AI prompt for translating one part of an article
- `src/words.ts` and `src/words.css`: Chinese text with clickable words, and the popup with their meanings
- `src/word-meaning.ts`: shows the meanings of a word, in the popup and on the Words page
- `src/listen.ts`: reads Chinese aloud with one of the browser's voices and highlights it, and the Listen button
- `src/selection-menu.ts`: the menu for selected text in an article, for listening to it or adding a note
- `src/notes.ts`: saves the notes of an article, and finds the text they're about
- `src/note-cards.ts`: shows, adds and edits notes on the reading page
- `src/saved-words.ts`: saves words with the sentence they were found in, apart from their article
- `src/bookmark-button.ts`: the button that saves or removes a word
- `src/exercise.ts`: the AI prompts for writing an exercise and reviewing an answer
- `src/token-usage.ts`: counts the tokens each AI request uses, and keeps a list of recent requests
- `src/dictionary.ts`: looks up the pinyin and meanings of a sentence's words, and splits it itself where the AI's word list is unusable
- `public/cedict.txt`: the CC-CEDICT dictionary, kept unmodified (10 MB, so don't read it whole)
- `src/panel-request.ts`: the message from the background script to the side panel
- `articles.html` and `src/articles.ts`: the list of kept articles
- `words.html` and `src/words-page.ts`: the list of saved words
- `src/article-sidebar.ts`: the reading page's sidebar, for switching between kept articles
- `src/remove-article.ts`: the Remove button for an article
- `src/confirm.ts`: the dialog that confirms something that can't be undone
- `src/article-links.ts`: what that list and the sidebar share
- `options.html` and `src/options.ts`: the settings page
- `usage.html` and `src/usage.ts`: the token usage page
- `src/settings-pages.css`: the layout the articles, words, settings and usage pages share
- `public/theme.js`: applies the light or dark theme the reader chose, on every page
- `src/display-choices.ts`: remembers the pinyin, text size, theme and voice choices, which the reading page and Settings share
- `src/style.css`: the colors and basic styles every screen shares
- `src/status.ts`: shows status messages, progress and errors
- `src/pinyin.svg`: the pinyin icon; the other icons come from the `lucide-static` package
- `src/settings.ts`: loads and saves the settings in `chrome.storage.local`
- `src/ai.ts`: the only place that calls the AI provider

Keep TypeScript on 6.0 until typescript-eslint supports 7.

## AI provider

- Call models through the OpenAI-compatible chat completions API, so the same code works with OpenAI and a local Ollama server (`http://localhost:11434/v1` by default). Avoid provider-specific features.
- The AI server URL, model and API key are user settings. Ollama doesn't need a key.
- Never bundle an API key in the extension: anyone who installs it can extract it.

## Commands

- Install: `pnpm install`
- Build: `pnpm build` (type-checks, then writes the extension to `dist/`)
- Test: `pnpm test`
- Lint: `pnpm lint`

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

- Test behavior through public interfaces, not wording, layout or internals.
- Use fast local dependencies for real. Use simple in-memory fakes for external services.
- When fixing a bug that would matter, first write a test that reproduces it.
- Don't depend on real time: pass in the clock and sleep functions.
- Check that a new test fails when you break the code it guards.
