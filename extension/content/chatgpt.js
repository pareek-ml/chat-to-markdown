function extractChatGPT() {
  function stripNoise(el) {
    const clone = el.cloneNode(true);
    clone.querySelectorAll(
      'button, svg, [role="button"], [aria-hidden="true"], form, input, textarea'
    ).forEach(n => n.remove());
    return clone.innerHTML;
  }

  const turns = [...document.querySelectorAll('[data-message-author-role]')].map(el => {
    const role = el.getAttribute('data-message-author-role');
    const contentEl = role === 'user'
      ? (el.querySelector('.whitespace-pre-wrap') || el)
      : (el.querySelector('.markdown') || el);
    return { role: role === 'user' ? 'human' : 'assistant', html: stripNoise(contentEl) };
  });

  return { turns, url: location.href };
}

waitForElement('[data-message-author-role]', () => {
  injectButton('ChatGPT', '#10a37f', extractChatGPT);
});
