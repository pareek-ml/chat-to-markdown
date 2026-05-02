"""
ai_to_md.py
---------------
Scrapes a shared conversation URL (Claude, ChatGPT, or Gemini) and saves it as Markdown.

Requirements:
    pip install playwright markdownify
    playwright install chromium

Usage:
    python ai_to_md.py <url> [output_file.md]

Examples:
    python ai_to_md.py https://claude.ai/share/c23d1b77-...
    python ai_to_md.py https://chatgpt.com/share/69f5c6b4-...
    python ai_to_md.py https://gemini.google.com/share/6d0eb52bfddb
"""

import sys
import re
from pathlib import Path

try:
    from playwright.sync_api import sync_playwright, TimeoutError as PlaywrightTimeout
except ImportError:
    print("Missing dependency. Run: pip install playwright && playwright install chromium")
    sys.exit(1)

try:
    from markdownify import markdownify as md
except ImportError:
    print("Missing dependency. Run: pip install markdownify")
    sys.exit(1)


_USER_AGENT = (
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
    "AppleWebKit/537.36 (KHTML, like Gecko) "
    "Chrome/122.0.0.0 Safari/537.36"
)


def _scroll_to_load_all(page) -> None:
    prev_height = 0
    for _ in range(15):
        height = page.evaluate("document.body.scrollHeight")
        if height == prev_height:
            break
        page.evaluate("window.scrollTo(0, document.body.scrollHeight)")
        page.wait_for_timeout(800)
        prev_height = height


def _build_markdown(turns: list, url: str, platform: str, output_path: str | None) -> str:
    if not turns:
        print("Error: no conversation turns found.")
        sys.exit(1)

    human_count = sum(1 for t in turns if t["role"] == "human")
    print(f"Found {len(turns)} turns ({human_count} human, {len(turns) - human_count} {platform})")

    parts = [f"# {platform} Shared Conversation\n\nSource: {url}\n\n---\n\n"]
    for turn in turns:
        label = "## Human" if turn["role"] == "human" else f"## {platform}"
        body = md(turn["html"], heading_style="ATX", bullets="-")
        body = re.sub(r"\n{3,}", "\n\n", body).strip()
        if body:
            parts.append(f"{label}\n\n{body}\n\n")

    final_output = "".join(parts).strip()

    if output_path is None:
        url_id = url.rstrip("/").split("/")[-1][:12]
        slug = platform.lower().replace(" ", "_")
        output_path = f"{slug}_share_{url_id}.md"

    Path(output_path).write_text(final_output, encoding="utf-8")
    print(f"Saved to: {output_path} ({len(final_output)} chars)")
    return final_output


# ── Claude ───────────────────────────────────────────────────────────────────

_CLAUDE_EXTRACT_JS = """
() => {
    document.querySelectorAll('button').forEach(btn => {
        if (btn.innerText.trim() === 'Show more') btn.click();
    });

    function stripNoise(el) {
        const clone = el.cloneNode(true);
        clone.querySelectorAll(
            'button, svg, [role="button"], [aria-hidden="true"], ' +
            'form, input, textarea, [data-testid="action-bar-copy"]'
        ).forEach(n => n.remove());
        return clone.innerHTML;
    }

    const human = [...document.querySelectorAll('[data-testid="user-message"]')]
        .map(el => ({ role: 'human', el, html: stripNoise(el) }));

    const claude = [...document.querySelectorAll('[class*="font-claude-response"]')]
        .filter(el => !el.parentElement.closest('[class*="font-claude-response"]'))
        .map(el => ({ role: 'assistant', el, html: stripNoise(el) }));

    const all = [...human, ...claude];
    all.sort((a, b) =>
        a.el.compareDocumentPosition(b.el) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1
    );
    return all.map(({ role, html }) => ({ role, html }));
}
"""


def scrape_claude_share(url: str, output_path: str | None = None) -> str:
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page(user_agent=_USER_AGENT)

        try:
            print(f"Navigating to: {url}")
            page.goto(url, wait_until="load", timeout=30000)
        except PlaywrightTimeout:
            print("Warning: page load timed out — proceeding with what loaded.")

        try:
            page.wait_for_selector('[data-testid="user-message"]', timeout=15000)
        except PlaywrightTimeout:
            print("Error: conversation content never appeared. The URL may be invalid or private.")
            sys.exit(1)

        _scroll_to_load_all(page)
        turns = page.evaluate(_CLAUDE_EXTRACT_JS)
        browser.close()

    return _build_markdown(turns, url, "Claude", output_path)


# ── ChatGPT ──────────────────────────────────────────────────────────────────

_CHATGPT_EXTRACT_JS = """
() => {
    function stripNoise(el) {
        const clone = el.cloneNode(true);
        clone.querySelectorAll(
            'button, svg, [role="button"], [aria-hidden="true"], form, input, textarea'
        ).forEach(n => n.remove());
        return clone.innerHTML;
    }

    return [...document.querySelectorAll('[data-message-author-role]')].map(el => {
        const role = el.getAttribute('data-message-author-role');
        const contentEl = role === 'user'
            ? (el.querySelector('.whitespace-pre-wrap') || el)
            : (el.querySelector('.markdown') || el);
        return { role: role === 'user' ? 'human' : 'assistant', html: stripNoise(contentEl) };
    });
}
"""


def scrape_chatgpt_share(url: str, output_path: str | None = None) -> str:
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page(user_agent=_USER_AGENT)

        try:
            print(f"Navigating to: {url}")
            page.goto(url, wait_until="load", timeout=30000)
        except PlaywrightTimeout:
            print("Warning: page load timed out — proceeding with what loaded.")

        try:
            page.wait_for_selector('[data-message-author-role]', timeout=15000)
        except PlaywrightTimeout:
            print("Error: conversation content never appeared. The URL may be invalid or private.")
            sys.exit(1)

        _scroll_to_load_all(page)
        turns = page.evaluate(_CHATGPT_EXTRACT_JS)
        browser.close()

    return _build_markdown(turns, url, "ChatGPT", output_path)


# ── Gemini ───────────────────────────────────────────────────────────────────

_GEMINI_EXTRACT_JS = """
() => {
    function stripNoise(el) {
        const clone = el.cloneNode(true);
        clone.querySelectorAll(
            'button, svg, [role="button"], [aria-hidden="true"], form, input, textarea'
        ).forEach(n => n.remove());
        return clone.innerHTML;
    }

    const results = [];
    document.querySelectorAll('.share-turn-viewer').forEach(turn => {
        const queryEl = turn.querySelector('.query-text');
        if (queryEl) {
            const text = queryEl.innerText.replace(/^You said\\s*/i, '').trim();
            results.push({ role: 'human', html: '<p>' + text.replace(/\\n/g, '<br>') + '</p>' });
        }

        const markdownEl = turn.querySelector('message-content .markdown');
        if (markdownEl) {
            results.push({ role: 'assistant', html: stripNoise(markdownEl) });
        }
    });
    return results;
}
"""


def scrape_gemini_share(url: str, output_path: str | None = None) -> str:
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page(user_agent=_USER_AGENT)

        try:
            print(f"Navigating to: {url}")
            page.goto(url, wait_until="load", timeout=30000)
        except PlaywrightTimeout:
            print("Warning: page load timed out — proceeding with what loaded.")

        # Gemini may redirect through Google's consent page on first visit
        if "consent.google.com" in page.url:
            print("Handling Google consent page...")
            try:
                page.evaluate(
                    "const b = document.querySelector('button[aria-label=\"Accept all\"]');"
                    "if (b) b.click();"
                )
                page.wait_for_url("**/gemini.google.com/**", timeout=10000)
            except PlaywrightTimeout:
                print("Warning: consent redirect timed out — may not have content.")

        try:
            page.wait_for_selector('.share-turn-viewer', timeout=15000)
        except PlaywrightTimeout:
            print("Error: conversation content never appeared. The URL may be invalid or private.")
            sys.exit(1)

        _scroll_to_load_all(page)
        turns = page.evaluate(_GEMINI_EXTRACT_JS)
        browser.close()

    return _build_markdown(turns, url, "Gemini", output_path)


# ── Entry point ───────────────────────────────────────────────────────────────

def main():
    if len(sys.argv) < 2:
        print("Usage: python claude_to_md.py <share-url> [output.md]")
        print("Supports: claude.ai/share  |  chatgpt.com/share  |  gemini.google.com/share")
        sys.exit(1)

    url = sys.argv[1]
    output = sys.argv[2] if len(sys.argv) > 2 else None

    if "claude.ai/share" in url:
        scrape_claude_share(url, output)
    elif "chatgpt.com/share" in url:
        scrape_chatgpt_share(url, output)
    elif "gemini.google.com/share" in url:
        scrape_gemini_share(url, output)
    else:
        print("Warning: unrecognized URL format — trying Claude scraper as fallback.")
        scrape_claude_share(url, output)


if __name__ == "__main__":
    main()
