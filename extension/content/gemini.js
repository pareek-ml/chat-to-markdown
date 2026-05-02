function extractGemini() {
  function stripNoise(el) {
    const clone = el.cloneNode(true);
    clone.querySelectorAll(
      'button, svg, [role="button"], [aria-hidden="true"], form, input, textarea'
    ).forEach(n => n.remove());
    return clone.innerHTML;
  }

  const turns = [];
  document.querySelectorAll('.share-turn-viewer').forEach(turn => {
    const queryEl = turn.querySelector('.query-text');
    if (queryEl) {
      const text = queryEl.innerText.replace(/^You said\s*/i, '').trim();
      turns.push({ role: 'human', html: '<p>' + text.replace(/\n/g, '<br>') + '</p>' });
    }
    const markdownEl = turn.querySelector('message-content .markdown');
    if (markdownEl) {
      turns.push({ role: 'assistant', html: stripNoise(markdownEl) });
    }
  });

  return { turns, url: location.href };
}

waitForElement('.share-turn-viewer', () => {
  injectButton('Gemini', '#1a73e8', extractGemini);
});
