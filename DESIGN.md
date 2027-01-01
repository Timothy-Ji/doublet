# Design guide

Doublet's visual style is calm and plain: warm neutrals, one soft accent color, clear text and plenty of space.

## Color

Use color names, not raw values, so light and dark mode stay in step.

| Name | Light | Dark | Use |
|---|---|---|---|
| `--background` | `#ffffff` | `#1d1a19` | Page |
| `--box` | `#f1e9e5` | `#332d2a` | Grouped content, hover |
| `--popup` | `#ffffff` | `#2a2523` | What floats over the page |
| `--border` | `#cbbfba` | `#5a514d` | Dividers |
| `--control-border` | `#857b76` | `#8c817b` | Secondary buttons, text boxes, menus |
| `--text` | `#1f1b1a` | `#f3eeec` | Main text, instructions, status |
| `--quiet-text` | `#574f4c` | `#bdb3af` | Captions, credits, minor controls |
| `--accent` | `#c2410c` | `#f97352` | Focus, selection |
| `--button` | `#f9d3c3` | `#5c3526` | Primary button |
| `--button-text` | `#7c2d12` | `#ffd0bf` | Primary button text |
| `--good` | `#15803d` | `#6cd08d` | Success |
| `--missed` | `#b91c1c` | `#ff8f85` | Errors |
| `--listening` | `#6366f1` | same | Text being read aloud |
| `--note` | `#facc15` | `#eab308` | Fill of a chosen note |
| `--note-line` | `#b7860b` | `#eab308` | Text with a note |
| `--input` | `#6366f1` | same | Input tokens in charts |
| `--output` | `#dd5630` | same | Output tokens in charts |

- Most of the screen is neutral. Use the accent sparingly, for things people can interact with.
- Use the full accent for thin lines and tints, not large filled areas.
- Anything people need to read to know what to do uses `--text`. Use `--quiet-text` only for things they can safely skip.
- Pair color with text, a symbol or a line style, so meaning never depends on color alone.

## Typography

Use the system font for English and pinyin, and Noto Sans SC for Chinese, with a line height of 1.5.

| Size | Use |
|---|---|
| `2.5rem` | The word on a saved word's card |
| `2rem` | Article titles |
| `1.5rem` | Featured text, Chinese to read (the reader can choose `1.25rem` or `1.75rem`) |
| `1.25rem` | Headings |
| `1rem` | Body, buttons, fields |
| `0.8125rem` | Captions, tables, footers |
| `0.75rem` | Annotations, such as pinyin |

- Use regular weight for body text, and bold for headings, labels and key terms.
- Create hierarchy with size and space before adding weight or color.
- Give text with annotations above it a taller line height, about 2, so showing or hiding them moves nothing.

## Spacing

Use this scale for gaps and padding: `0.25`, `0.5`, `0.75`, `1`, `1.5`, `2rem`.

- Within a group: up to `0.5rem`
- Between groups: `1rem`
- Between sections: `1.5rem` or more

## Layout

- Align everything left.
- Full pages are up to `72rem` wide, with sections in two columns when there is `56rem` or more.
- A page for reading gives three fifths of the width to the text. The rest is for help with it, such as the original, level with what it explains and without a box, so opening it rarely moves the text. Its controls show only when pointed at.
- Keep English paragraphs to a maximum width of `36rem`. Large Chinese text can be wider, up to about 30 characters a line.
- Layouts work down to 320 px wide without scrolling sideways.
- Give content that changes in place a fixed height, so what's around it doesn't move.

## Shape

- Corners are `0.5rem`, `0.25rem` for small inline elements, or `0.75rem` for cards, popups, menus and dialogs.
- Borders are `1px`.
- Separate things with space first, then a box or a divider. No gradients.
- Only what floats over the page has a shadow, a soft one, so it stands apart from the text it covers. In dark mode it's also lighter than the page, where a shadow barely shows.

## Icons

- Use an icon for an action, a result or a state, not for decoration.
- Put it before a text label. Only small actions right next to what they act on, such as in the selection menu, are an icon alone. Those show their name when pointed at, have it for screen readers, and are at least 28 px wide and tall.
- Icons are thin, rounded outlines from [Lucide](https://lucide.dev). Draw missing ones on the same 24 px grid with a 2 px line.
- Sparkles marks what uses the AI, only where the reader chooses paragraph by paragraph, and goes away once that is done.
- They are `1rem`, or the size of the heading they sit in, in the color of their text.

## Components

**Buttons**

| Kind | Style | Use |
|---|---|---|
| Primary | `--button` background, no border | The main action, one per view |
| Secondary | `--control-border` outline, no background | Other actions |
| Quiet | Underlined `--quiet-text` | Minor controls |

Disabled buttons are at 50% opacity.

**Fields:** full width, with a `--control-border` outline. The label goes above in bold, and hints go below in `--text`. A text box in use has a `1px` accent edge.

**Sections:** a `--border` outline with `1rem` padding, to separate topics on a full page.

**Page links:** plain text in a row, `--quiet-text`, with the current one in bold `--text` and an accent underline.

**Switches:** a few choices joined in one outlined row, for changing a view. The chosen one has the `--button` colors.

**Figures:** a number in heading size over a caption, in a box.

**Charts:** thin bars with a `2px` gap, on pale `1px` lines. Only the bars are colored, never the text. Always show a legend, give exact numbers on hover, and have the same numbers in a table.

**Pictures:** at most the width of the text, with `0.5rem` corners and the caption below in body size. Always on white, because charts are often see-through with dark text.

**Boxes:** `--box` background, `0.75rem` padding and no border.

**Cards:** for a collection to browse, such as saved words, in as many columns as fit at `18rem` or wider. A `--border` outline with `0.75rem` corners and no shadow. The top is a 10% `--accent` tint with the word large, its pinyin and its buttons. Below are the meaning and an example, with the word tinted and its translated phrase underlined, then the source in caption size at the bottom.

**Popups:** for a short explanation of one thing on the screen. Attach it to what it explains, and highlight that. `--popup` with a `--border` outline and a shadow, like everything that floats, and at most `20rem` wide, so it hides as little as possible. For a word, the Chinese comes first in heading size, then its pinyin in `--quiet-text`, with the meaning below. It closes with Escape or a click anywhere else. If it has two parts, a switch at the top shows one at a time, without changing its height.

**Selection menu:** actions for the selected text, as icons in a row just above it. It closes when the selection is cleared.

**Stop listening:** a button floating at the bottom center of the window while the article is read aloud, so it stays in reach as the page scrolls.

**Notes:** boxes beside the paragraph they're about, or below it without room beside it, in the order of the text. The one the reader points at or clicked has a thicker line and a faint fill on its text, and a clicked one has an outline in the same color too. Edit and Delete show only then. Clicking any part of a word with a note chooses that note, and the shortest one where notes overlap. It stays chosen while a popup is used. If the text a note is about isn't in the article anymore, the note quotes it at the top in `--quiet-text`, and nothing is marked.

**Sidebar:** a list for switching between pages. It slides out along the left edge, under a top bar as wide as the window. From `64rem` it sits beside the page and stays open; below that it covers the page and closes after a choice. The current page is bold on `--box`.

**Dialogs:** only to confirm something that can't be undone. At most `26rem` wide with `1.5rem` padding, over a dimmed page. The heading asks the question, the text says what will be lost, and the main button names the action. A choice that the action needs goes between the text and the buttons. Cancel has the focus, and Escape or a click outside also cancels.

**Toolbar menu:** opens under the Doublet icon in Chrome's toolbar, `15rem` wide, and looks like a plain menu. Each row is an icon and a label, with `--box` on hover. Reading the current page comes first, in the primary button's colors. Below a divider are the full pages, with the number of articles and words in `--quiet-text` at the right. A message takes the place of the first row on a page Doublet can't read, and errors go below it.

**Menus of settings:** a popup below its button, with a bold label over each choice and switches as wide as the menu. Changes apply at once, and the menu stays open so they can be compared.

**Highlights:** what stays on the page is a line under the text, and what's happening right now is a fill. That way they can overlap without hiding each other, and a page at rest is easy to read.

| What | Look |
|---|---|
| Saved word | `2px` dotted `--accent` line, covered by the line of a note |
| Text with a note | `2px` `--note-line` line, or `4px` with a 25% `--note` fill for the note pointed at or clicked |
| Word pointed at | 25% `--accent` fill, with 10% for its phrase |
| Word looked up | 45% `--accent` fill, with 15% for its phrase |
| Text being read aloud | 20% `--listening` fill for the sentence, 50% for the word |
| Selected text | The system's selection color |

Fills are mixed with `--background`, not see-through, so one covers another instead of making a third color. From top to bottom: selected text, the word being spoken, the word looked up or pointed at, the sentence around the spoken word, the phrase, then the chosen note.

**Status:** `--text` for progress and instructions, with a spinner while something is loading. `--missed` with a warning icon for errors. All are placed near what they relate to.

## Motion

- New content fades in over 0.15 seconds. Only the sidebar slides, over 0.2 seconds, and the page scrolls along with text being read aloud. Nothing scales or bounces. Only the spinner keeps moving.
- Turn motion off when the system asks for reduced motion.

## Accessibility

- Text contrast is at least 4.5:1. Edges of buttons and fields, and focus outlines, are at least 3:1.
- Everything clickable works with the keyboard and shows a clear focus outline: `2px` in the accent color, except text boxes.
- Set `lang` on text in another language, so the right characters and pronunciation are used.
