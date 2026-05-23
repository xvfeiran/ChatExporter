// Minimal Service Worker - v2.3
console.log('[ChatHistory] Background v2.3 minimal loaded - ' + new Date().toISOString());

// Simple storage
const conversations = new Map();

// Message listener
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('[ChatHistory] Received:', message.type);

  if (message.type === 'GET_STATUS') {
    const url = sender.tab?.url;
    const conversation = url ? conversations.get(url) : null;

    sendResponse({
      success: true,
      status: {
        connected: true,
        currentUrl: url,
        messageCount: conversation?.messages.length || 0,
        platform: conversation?.platform || 'unknown',
        totalConversations: conversations.size
      }
    });
    return true;
  }

  if (message.type === 'CAPTURE_CHAT') {
    const url = sender.tab?.url;
    if (!url) {
      sendResponse({ success: false, error: 'No tab information' });
      return true;
    }

    let conversation = conversations.get(url);
    if (!conversation) {
      conversation = {
        url: url,
        platform: message.platform || 'unknown',
        title: sender.tab?.title || 'Untitled',
        messages: [],
        capturedAt: Date.now()
      };
      conversations.set(url, conversation);
    }

    const newMessages = message.messages || [];
    newMessages.forEach(msg => {
      msg.platform = message.platform;
      conversation.messages.push(msg);
    });

    console.log('[ChatHistory] Captured', newMessages.length, 'messages');
    sendResponse({ success: true, messageCount: conversation.messages.length });
    return true;
  }

  sendResponse({ success: false, error: 'Unknown message type' });
  return true;
});

// Heartbeat
setInterval(() => {
  console.log('[ChatHistory] 💓 Heartbeat - Conversations:', conversations.size);
}, 30000);

console.log('[ChatHistory] Background ready - v2.3 minimal');
