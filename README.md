# Chat to Markdown

Save shared **Claude**, **ChatGPT**, and **Gemini** conversations as clean Markdown files.

Two ways to use it: a **browser extension** (one click, no setup) or a **Python CLI** (scriptable, works headlessly).

---

## Browser Extension

Load it unpacked in Chrome/Edge — no store required.

1. Clone or download this repo
2. Go to `chrome://extensions` → enable **Developer mode**
3. Click **Load unpacked** → select the `extension/` folder
4. Open any share link — a **↓ MD** button appears in the bottom-right corner
5. Click it to download the conversation as a `.md` file

Supports:
- `https://claude.ai/share/*`
- `https://chatgpt.com/share/*`
- `https://gemini.google.com/share/*`

---

## Python CLI

### Install dependencies

```bash
pip install playwright markdownify
playwright install chromium
```

### Usage

```bash
python claude_to_md.py <share-url> [output.md]
```

### Examples

```bash
python claude_to_md.py https://claude.ai/share/c23d1b77-...
python claude_to_md.py https://chatgpt.com/share/69f5c6b4-...
python claude_to_md.py https://gemini.google.com/share/6d0eb52b...
python claude_to_md.py https://claude.ai/share/c23d1b77-... my_conversation.md
```

The platform is detected automatically from the URL. Output is saved to `{platform}_share_{id}.md` if no output file is specified.

---

## License

MIT
