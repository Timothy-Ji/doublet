# Doublet

A Chrome extension that helps you learn a language from what you're already reading online. Chinese is the first supported language.

It's at an early stage: you can connect it to an AI model, but there are no exercises yet.

## Install

You need Node.js and pnpm.

```bash
pnpm install
pnpm build
```

Then open `chrome://extensions`, turn on Developer mode, choose "Load unpacked" and select `dist/`.

After rebuilding, click the reload button on Doublet's card in `chrome://extensions`. Otherwise Chrome keeps using the old manifest, and new pages or permissions won't work.

## Connect an AI model

Click the Doublet icon, then Settings. Doublet works with OpenAI, a local Ollama server, or any other server with an OpenAI-compatible chat completions API.

Your API key is stored unencrypted in your browser profile and sent only to the AI server URL you enter.

### Ollama

Ollama doesn't need an API key, but it blocks browser extensions by default. To allow only Doublet, set this environment variable for Ollama and restart it:

```
OLLAMA_ORIGINS=chrome-extension://<Doublet's ID>
```

The ID is on Doublet's card in `chrome://extensions`. It changes if you move the project folder, so update the variable if you do.

The [Ollama FAQ](https://docs.ollama.com/faq) explains how to set it on each system.
