# Doublet

A Chrome extension that helps you learn Chinese from what you're already reading online. It turns an English article into Chinese on a clean page, or shows one that's already in Chinese, with help for the words and phrases you don't know.

![An article in Chinese, with the meaning of a clicked word in a popup and a note beside the text](docs/images/reading.png)

- **Read any article in Chinese.** English articles are translated as you read, in Simplified or Traditional Chinese. Articles already in Chinese are shown as they're written, without AI.
- **Click a word you don't know** for its pinyin and meaning, and what the phrase around it means in this article.
- **Check the original** beside any paragraph.
- **Listen** to the text in Mandarin, with each sentence highlighted as it's read.
- **Save words and add notes.** Each word is kept with the sentence you found it in.
- **Use your own AI model**, from OpenAI, OpenRouter or another compatible server, or on your computer with Ollama.

It's at an early stage.

[Get started](#get-started) · [Read an article](#read-an-article) · [Words and notes](#words-and-notes) · [Your own text](#read-your-own-text) · [AI models](#ai-models) · [Privacy](#privacy) · [Development](#development) · [Credits](#credits)

## Get started

You need Chrome, Node.js and [pnpm](https://pnpm.io/installation).

1. In this folder, build the extension:

   ```bash
   pnpm install
   pnpm build
   ```

2. Open `chrome://extensions`, turn on Developer mode, choose "Load unpacked" and select `dist/`.
3. Click the Doublet icon, then Settings, and [add an AI model](#ai-models). You can skip this to read articles that are already in Chinese.
4. Open an article in English or Chinese, click the Doublet icon, then click Read in Chinese.

## Read an article

Read in Chinese opens a new tab with the article, without the site's menus and ads. Pictures keep their place, with translated captions, and code is shown unchanged.

- **Word meanings:** click a word for its pinyin and meaning. In this article, at the top of the popup, shows what the phrase around it means here. The AI writes the phrase's English, so it can be wrong now and then.
- **Original text:** point at a paragraph and click Show original to see its original text, and which AI model translated it. Translate again there redoes only that paragraph. If you've added several AI models, you can choose which one to use for it.
- **Listening:** select some of the Chinese text and click the speaker. Doublet highlights each sentence as it's read, and with some voices each word. A word's popup has a speaker too, for the word or its phrase. A word heard on its own can sound different from its pinyin if it has more than one reading.
- **Display:** click Reading at the top to show the pinyin for the whole article, change the text size, choose a light or dark theme, or choose the voice and its speed. Doublet remembers your choices. The same choices are in Settings, and the theme applies to all of Doublet.

![The same article in the dark theme, with pinyin above every word and the original English beside a paragraph](docs/images/pinyin-and-original.png)

Doublet translates a little ahead of where you're reading, one paragraph per request, so you don't pay for the rest of an article you leave.

### Articles already in Chinese

An article that's already in Chinese, Simplified or Traditional, is shown as it's written, all at once and without using AI.

To translate a paragraph, click one of its words and choose In this article, or point at the paragraph and click Show English. Either one gets both, and can also correct how the paragraph is split into words. Until then, both have an icon that means they use AI.

Reset translations, above the title, removes the English and phrases, for example to use a better model. Paragraphs are then translated again only when you ask.

### Your articles

Doublet keeps every article you open, with its translation and your place in it. Click Articles while reading to switch to another one or remove one, or click the Doublet icon, then Articles, to see them all. If the site has changed an article since, clicking Continue in Chinese there translates only what's new.

Above the title, and on the Articles page, you can see which AI model translated the article and when. If you changed models partway through, it lists each one.

To get a new translation, for example from a better model, click Translate again above the title and choose the AI model. Doublet starts over from the beginning and translates as you read. The old translation is deleted. Notes stay beside their paragraphs: if the new translation has the same words, they stay marked, and if not, the note shows the Chinese it was about. Saved words keep their old sentence.

### What doesn't work

Finding the article's text doesn't work on every page. Tables, videos and interactive charts are always left out, and some pages lose a picture or a paragraph, or keep a stray line.

## Words and notes

Click the bookmark in a word's popup to save the word with its sentence. Saved words have a dotted line under them in every article. Click Words at the top of the Articles page to see them all. They stay even after you remove the article.

![The Words page, with a card for each saved word showing its pinyin, meaning and the sentence it was found in](docs/images/words.png)

To write a note, select some of the Chinese text and click the note icon. The text stays marked in yellow, with the note and its date beside the paragraph. Point at a note to edit or delete it. If the site has changed the paragraph since, the note moves to the end of the article. Removing an article deletes its notes.

## Read your own text

To read something that isn't on a web page, such as a message or part of a book, click Add text on the Articles page and write or paste it, in English or Chinese. Each line becomes a paragraph, so join lines that were broken in the middle of a sentence, as text copied from a PDF often is. It opens like any other article.

Click Edit text while reading to change it. Paragraphs you don't change keep their translation and notes. Notes on the ones you do change move to the end. Removing the text deletes it for good. Articles from websites can't be edited.

## AI models

Click the Doublet icon, then Settings. Doublet works with OpenAI, a local Ollama server, OpenRouter, or any other server with an OpenAI-compatible chat completions API. The model needs to support structured output (JSON Schema), which most current ones do.

Pick your server, enter its API key if it needs one, and click Refresh to choose a model it offers. Doublet hides models that can't translate articles, such as image and speech models. OpenRouter says what each model can do; for other servers Doublet goes by the name, so the list can still include some that don't work. If one you want is missing, click Show all.

You can add several AI models, such as a cheap one and a better one, and give each a name. Doublet translates with the default. To use another one for an article, choose it under Read in Chinese when you click the Doublet icon. The article keeps using it until you choose another. If you've read part of the article already, only the rest is translated with the new choice.

The Usage page, next to Settings, shows how many tokens Doublet has used, by task and model for each day, week or month, and lists the latest 200 requests.

### Ollama

Ollama doesn't need an API key, but it blocks browser extensions by default. To allow only Doublet, set this environment variable for Ollama and restart it:

```
OLLAMA_ORIGINS=chrome-extension://<Doublet's ID>
```

The ID is on Doublet's card in `chrome://extensions`. It changes if you move the project folder, so update the variable if you do.

The [Ollama FAQ](https://docs.ollama.com/faq) explains how to set it on each system.

## Privacy

Your articles, translations, saved words and notes are kept on this computer. Some things do leave it:

- **Text to translate** goes to the AI server you chose. Each request sends one paragraph, the one before it and the title, so don't use Doublet on private pages.
- **Text read aloud** goes to the voice's provider if the voice is marked "online", which is Google in Chrome. Unless you choose a voice, Doublet uses one from your computer if there is one.
- **Pictures** load from the original site.

Your API keys are stored unencrypted in your browser profile, and each is sent only to the AI server URL you enter with it. The Usage page's list has no text from your articles.

## Development

```bash
pnpm build   # check the types, then write the extension to dist/
pnpm test
pnpm lint
```

After rebuilding, click the reload button on Doublet's card in `chrome://extensions`. Otherwise Chrome keeps using the old manifest, and new pages or permissions won't work.

[AGENTS.md](AGENTS.md) lists what each file does, and [DESIGN.md](DESIGN.md) is the guide to the visual style.

## Credits

- **Dictionary:** pinyin and word meanings come from [CC-CEDICT](https://cc-cedict.org/), licensed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). `public/cedict.txt` is an unmodified copy. To update it, download a new one from [MDBG](https://www.mdbg.net/chinese/dictionary?page=cc-cedict).
- **Finding the article:** [Readability](https://github.com/mozilla/readability), the library behind Firefox's reader view, finds the text of an article.
- **Chinese font:** Simplified Chinese is shown in [Noto Sans SC](https://fonts.google.com/noto/specimen/Noto+Sans+SC), through the `@fontsource-variable/noto-sans-sc` package, under the SIL Open Font License.
- **Icons:** [Lucide](https://lucide.dev), through the `lucide-static` package.

The licenses of Readability, Noto Sans SC and Lucide are copied to `public/`, so that they ship with the extension.
