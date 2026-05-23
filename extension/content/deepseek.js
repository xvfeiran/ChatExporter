console.log('[DeepSeek] Content script loaded');

class DeepSeekMessageCapture {
  constructor() {
    this.capturedMessages = new Set();
    this.init();
  }

  init() {
    setTimeout(() => this.captureMessages(), 1000);
    this.setupObserver();
    window.captureDeepSeekMessages = () => this.captureMessages();
  }

  setupObserver() {
    const observer = new MutationObserver(() => {
      this.captureMessages();
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  captureMessages() {
    const visibleItems = document.querySelector('.ds-virtual-list-visible-items');
    if (!visibleItems) return;

    const messages = [];
    const messageItems = Array.from(visibleItems.children);

    messageItems.forEach((item, index) => {
      const className = item.className;
      const isUserMessage = className.includes('_9663006') && !className.includes('_4f9bf79');
      const isAIMessage = className.includes('_4f9bf79');

      if (!isUserMessage && !isAIMessage) return;

      const messageElement = item.querySelector('.ds-message._63c77b1');
      if (!messageElement) return;

      const content = messageElement.textContent?.trim();
      if (!content) return;

      const messageId = `${index}-${content.slice(0, 20)}`;
      if (this.capturedMessages.has(messageId)) return;

      this.capturedMessages.add(messageId);

      messages.push({
        role: isUserMessage ? 'user' : 'assistant',
        content,
        timestamp: Date.now(),
        index
      });
    });

    if (messages.length > 0) {
      console.log('[DeepSeek] Captured', messages.length, 'messages');
      if (typeof chrome !== 'undefined' && chrome.runtime) {
        chrome.runtime.sendMessage({
          type: 'CAPTURE_CHAT',
          platform: 'deepseek',
          messages
        });
      }
    }
  }
}

new DeepSeekMessageCapture();
