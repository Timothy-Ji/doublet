# Doublet

A Chrome extension that helps you learn a language from what you're already reading online. Chinese is the first supported language.

It's at an early stage. You can practice single sentences inside an English article, or read the whole article in Chinese.

## Install

You need Node.js and pnpm.

```bash
pnpm install
pnpm build
```

Then open `chrome://extensions`, turn on Developer mode, choose "Load unpacked" and select `dist/`.

After rebuilding, click the reload button on Doublet's card in `chrome://extensions`. Otherwise Chrome keeps using the old manifest, and new pages or permissions won't work.

## Practice

1. Open an article in English and click the Doublet icon. The side panel opens for that tab.
2. Click Find sentences. The AI chooses up to five good ones, spread from where you are to the end of the article, and Doublet swaps each for its translation in the language you're learning.
3. Keep reading. When you reach an underlined sentence, use the text around it to work out what it means, then click it.
4. In the side panel, click any word for its main meanings, with the rest under More, or show the pinyin if you need it.
5. Write what the sentence means, or click Show answer. You get a verdict, the parts you understood or missed, and the original sentence.

Finished sentences are colored by how well you did, from green to rose, or gray if you only looked at the answer. Click one to see your result, or Try again to redo it. Add more swaps extra sentences further down. Refreshing or leaving the page clears the panel.

To choose sentences yourself, select up to three, right-click and choose "Swap with Doublet". Each is swapped separately. Selecting part of a sentence swaps all of it. Your picks go ahead of any sentences Doublet is still adding. Very long sentences, and ones with links or formatting in them, can't be swapped.

Each click on Find sentences sends up to 6,000 characters of sentences from the page to your AI server, then the full paragraph around each chosen sentence. Checking an answer sends that paragraph again. Swapping a selection sends the sentences you selected and the paragraphs around them. Don't use Doublet on private pages.

## Read a whole article

Click Read in Chinese in the side panel. A new tab opens with the article translated in full, without the site's menus and ads. Pictures keep their place, with translated captions, and code is shown unchanged.

- Click a word for its pinyin and meaning, and what the phrase around it means here. The AI writes the phrase's English, so it can be wrong now and then.
- Click Display at the top to show the pinyin for the whole article or change the text size. Doublet remembers your choices.
- Point at a paragraph and click Show original to see its original text.

Doublet translates a little ahead of where you're reading, one paragraph per request, so you don't pay for the rest of an article you leave. Each request sends that paragraph, the one before it and the title to your AI server. Translations are kept until you close the browser, so refreshing or reopening the article doesn't translate it again.

Finding the article's text doesn't work on every page. Tables, videos and interactive charts are always left out, and some pages lose a picture or a paragraph, or keep a stray line. Pictures load from the original site.

## Connect an AI model

Click the Doublet icon, then Settings in the side panel. Doublet works with OpenAI, a local Ollama server, OpenRouter, or any other server with an OpenAI-compatible chat completions API. The model needs to support structured output (JSON Schema), which most current ones do.

Pick your server, enter its API key if it needs one, and click Refresh to choose one it offers. The list can include models that don't do chat, such as image or speech models.

Your API key is stored unencrypted in your browser profile and sent only to the AI server URL you enter.

The Usage page, next to Settings, shows how many tokens Doublet has used, by task and model for each day, week or month, and lists the latest 200 requests. The list has no text from your articles or answers.

### Ollama

Ollama doesn't need an API key, but it blocks browser extensions by default. To allow only Doublet, set this environment variable for Ollama and restart it:

```
OLLAMA_ORIGINS=chrome-extension://<Doublet's ID>
```

The ID is on Doublet's card in `chrome://extensions`. It changes if you move the project folder, so update the variable if you do.

The [Ollama FAQ](https://docs.ollama.com/faq) explains how to set it on each system.

## Dictionary

Pinyin and word meanings come from [CC-CEDICT](https://cc-cedict.org/), licensed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). `public/cedict.txt` is an unmodified copy. To update it, download a new one from [MDBG](https://www.mdbg.net/chinese/dictionary?page=cc-cedict).

## Finding the article

[Readability](https://github.com/mozilla/readability), the library behind Firefox's reader view, finds the text of an article. Its license is copied to `public/readability-license.txt`, so that it ships with the extension.

## Chinese font

Simplified Chinese is shown in [Noto Sans SC](https://fonts.google.com/noto/specimen/Noto+Sans+SC), through the `@fontsource-variable/noto-sans-sc` package. It's licensed under the SIL Open Font License, copied to `public/noto-sans-sc-license.txt` so that it ships with the extension.

## Icons

Icons come from [Lucide](https://lucide.dev), through the `lucide-static` package. Its license is copied to `public/lucide-license.txt`, so that it ships with the extension. The pinyin icon is our own.
