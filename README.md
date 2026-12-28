# Doublet

A Chrome extension that helps you learn a language from what you're already reading online. Chinese is the first supported language.

It's at an early stage: there is one exercise, written for beginners.

## Install

You need Node.js and pnpm.

```bash
pnpm install
pnpm build
```

Then open `chrome://extensions`, turn on Developer mode, choose "Load unpacked" and select `dist/`.

After rebuilding, click the reload button on Doublet's card in `chrome://extensions`. Otherwise Chrome keeps using the old manifest, and new pages or permissions won't work.

## Practice

1. Open an article in English and click the Doublet icon. The side panel opens for that tab. Click Find sentences, and the AI chooses up to five good ones from the page. Doublet swaps each for a simpler one in the language you're learning, and lists them in the side panel.
2. Pick a sentence in the side panel, or keep reading and click a highlighted one when you reach it.
3. Click any word in the sentence for its main meanings, with the rest under More, or open Pinyin if you need it.
4. Write what it means in the side panel. You get a verdict, the parts you understood or missed, the meaning of the simplified sentence, and the original with a full translation.

To practice something specific, select one or two English sentences, right-click and choose "Practice with Doublet". The exercise opens in the side panel straight away.

Each click on Find sentences sends up to 6,000 characters of sentences from the page to your AI server, then the full paragraph around each chosen sentence, and practicing a selection sends the text you selected. Don't use Doublet on private pages.

## Connect an AI model

Click the Doublet icon, then Settings in the side panel. Doublet works with OpenAI, a local Ollama server, OpenRouter, or any other server with an OpenAI-compatible chat completions API.

Pick your server, enter its API key if it needs one, and click Find models to choose one it offers. The list can include models that don't do chat, such as image or speech models.

Your API key is stored unencrypted in your browser profile and sent only to the AI server URL you enter.

Settings also shows how many tokens Doublet has used, by day, task and model.

### Ollama

Ollama doesn't need an API key, but it blocks browser extensions by default. To allow only Doublet, set this environment variable for Ollama and restart it:

```
OLLAMA_ORIGINS=chrome-extension://<Doublet's ID>
```

The ID is on Doublet's card in `chrome://extensions`. It changes if you move the project folder, so update the variable if you do.

The [Ollama FAQ](https://docs.ollama.com/faq) explains how to set it on each system.

## Dictionary

Pinyin and word meanings come from [CC-CEDICT](https://cc-cedict.org/), licensed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). `public/cedict.txt` is an unmodified copy. To update it, download a new one from [MDBG](https://www.mdbg.net/chinese/dictionary?page=cc-cedict).
