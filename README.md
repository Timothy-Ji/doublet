# Doublet

A Chrome extension that helps you learn Chinese from what you're already reading online. It turns an English article into Chinese on a clean page, or shows one that's already in Chinese, with help for the words and phrases you don't know.

It's at an early stage.

## Install

You need Node.js and pnpm.

```bash
pnpm install
pnpm build
```

Then open `chrome://extensions`, turn on Developer mode, choose "Load unpacked" and select `dist/`.

After rebuilding, click the reload button on Doublet's card in `chrome://extensions`. Otherwise Chrome keeps using the old manifest, and new pages or permissions won't work.

## Read an article

Open an article in English or Chinese, click the Doublet icon, then click Read in Chinese. A new tab opens with the article translated in full, without the site's menus and ads. Pictures keep their place, with translated captions, and code is shown unchanged.

An article that's already in Chinese, Simplified or Traditional, is shown as it's written, all at once and without using AI. To translate a paragraph, click one of its words and choose In this article, which shows what the phrase around it means, or point at the paragraph and click Show English. Either one gets both, and can also correct how the paragraph is split into words. Until then, both have an icon that means they use AI. Reset translations, above the title, removes the English and phrases, for example to use a better model. Paragraphs are then translated again only when you ask.

- Click a word for its pinyin and meaning. In this article, at the top of the popup, shows what the phrase around it means here. The AI writes the phrase's English, so it can be wrong now and then.
- Click Reading at the top to show the pinyin for the whole article, change the text size, choose a light or dark theme, or choose the voice for listening and its speed. Doublet remembers your choices. The same choices are in Settings, and the theme applies to all of Doublet.
- Point at a paragraph and click Show original to see its original text, and which AI model translated it. Translate again there redoes only that paragraph. If you've added several AI models, you can choose which one to use for it. In an article that's already in Chinese, it's under Show English.
- Select some of the Chinese text and click the speaker to hear it in Mandarin. Doublet highlights each sentence as it's read, and with some voices each word. A word's popup has a speaker too, for the word or its phrase. Unless you choose a voice, Doublet uses one from your computer if there is one. Voices marked "online" send the text to their provider, which is Google in Chrome. A word heard on its own can sound different from its pinyin if it has more than one reading.
- Click the bookmark in a word's popup to save the word with its sentence. Saved words have a dotted line under them in every article. Click Words at the top of the Articles page to see all your saved words. They stay on this computer, even after you remove the article.
- Select some of the Chinese text and click the note icon to write a note about it. The text stays marked in yellow, with the note and its date beside the paragraph. Point at a note to edit or delete it. If the site has changed the paragraph since, the note moves to the end of the article. Notes stay on this computer, and removing an article deletes them.

Doublet translates a little ahead of where you're reading, one paragraph per request, so you don't pay for the rest of an article you leave. Each request sends that paragraph, the one before it and the title to your AI server, so don't use Doublet on private pages.

Doublet keeps every article you open, with its translation and your place in it, on this computer. Click Articles while reading to switch to another one or remove one, or click the Doublet icon, then Articles, to see them all. If the site has changed an article since, clicking Continue in Chinese there translates only what's new.

Above the title, and on the Articles page, you can see which AI model translated the article and when. If you changed models partway through, it lists each one.

To get a new translation, for example from a better model, click Translate again above the title and choose the AI model. Doublet starts over from the beginning and translates as you read. The old translation is deleted. Notes stay beside their paragraphs: if the new translation has the same words, they stay marked, and if not, the note shows the Chinese it was about. Saved words keep their old sentence.

Finding the article's text doesn't work on every page. Tables, videos and interactive charts are always left out, and some pages lose a picture or a paragraph, or keep a stray line. Pictures load from the original site.

## Read your own text

To read something that isn't on a web page, such as a message or part of a book, click Add text on the Articles page and write or paste it, in English or Chinese. Each line becomes a paragraph, so join lines that were broken in the middle of a sentence, as text copied from a PDF often is. It opens like any other article, and is sent to your AI server in the same way.

Click Edit text while reading to change it. Paragraphs you don't change keep their translation and notes. Notes on the ones you do change move to the end. Removing the text deletes it for good. Articles from websites can't be edited.

## Connect an AI model

Click the Doublet icon, then Settings. Doublet works with OpenAI, a local Ollama server, OpenRouter, or any other server with an OpenAI-compatible chat completions API. The model needs to support structured output (JSON Schema), which most current ones do.

Pick your server, enter its API key if it needs one, and click Refresh to choose one it offers. Doublet hides models that can't translate articles, such as image and speech models. OpenRouter says what each model can do; for other servers Doublet goes by the name, so the list can still include some that don't work. If one you want is missing, click Show all.

You can add several AI models, such as a cheap one and a better one, and give each a name. Doublet translates with the default. To use another one for an article, choose it under Read in Chinese when you click the Doublet icon. The article keeps using it until you choose another. If you've read part of the article already, only the rest is translated with the new choice.

Your API keys are stored unencrypted in your browser profile, and each is sent only to the AI server URL you enter with it.

The Usage page, next to Settings, shows how many tokens Doublet has used, by task and model for each day, week or month, and lists the latest 200 requests. The list has no text from your articles.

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

Icons come from [Lucide](https://lucide.dev), through the `lucide-static` package. Its license is copied to `public/lucide-license.txt`, so that it ships with the extension.
