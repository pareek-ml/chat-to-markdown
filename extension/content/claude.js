function extractClaude() {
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

  const assistant = [...document.querySelectorAll('[class*="font-claude-response"]')]
    .filter(el => !el.parentElement.closest('[class*="font-claude-response"]'))
    .map(el => ({ role: 'assistant', el, html: stripNoise(el) }));

  const all = [...human, ...assistant];
  all.sort((a, b) =>
    a.el.compareDocumentPosition(b.el) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1
  );

  return { turns: all.map(({ role, html }) => ({ role, html })), url: location.href };
}

waitForElement('[data-testid="user-message"]', () => {
  injectButton('Claude', '#c9601e', extractClaude);
});
