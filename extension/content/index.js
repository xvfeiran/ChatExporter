console.log('[ChatHistory] Content script v6.0 loaded - Clean communication setup ' + new Date().toISOString());

// Debug chrome availability in content script context
console.log('[ChatHistory] Debug CONTENT CONTEXT - chrome:', typeof chrome);
console.log('[ChatHistory] Debug CONTENT CONTEXT - chrome.runtime:', typeof chrome?.runtime);
console.log('[ChatHistory] Debug CONTENT CONTEXT - chrome.runtime.onMessage:', typeof chrome?.runtime?.onMessage);

// Test if we can access chrome.runtime
try {
  if (chrome && chrome.runtime) {
    console.log('[ChatHistory] ✅ chrome.runtime is available in content script!');
    console.log('[ChatHistory] chrome.runtime.id:', chrome.runtime?.id);
  } else {
    console.error('[ChatHistory] ❌ chrome.runtime is NOT available in content script!');
  }
} catch (error) {
  console.error('[ChatHistory] Error checking chrome.runtime:', error);
}

// AutoCollector is loaded via manifest.json as content script
// It should already be available in chrome.runtime context

// Simple bridge for page script downloads (legacy support)
window.addEventListener('message', function(event) {
  // Only accept messages from same origin
  if (event.source !== window) return;

  var data = event.data;

  if (data.type === 'EXPORT_SINGLE_CONVERSATION') {
    console.log('[Bridge] Received single conversation export request from page script');

    var exportData = JSON.stringify(data.data, null, 2);
    var mimeType = 'application/json;charset=utf-8';

    // Create data URL
    var base64Data;
    try {
      base64Data = btoa(exportData);
    } catch (e) {
      base64Data = btoa(unescape(encodeURIComponent(exportData)));
    }
    var dataUrl = 'data:' + mimeType + ';base64,' + base64Data;

    // Use chrome.downloads.download
    if (chrome && chrome.downloads) {
      chrome.downloads.download({
        url: dataUrl,
        filename: data.filename,
        saveAs: false,
        conflictAction: 'uniquify'
      }, function(downloadId) {
        if (chrome.runtime.lastError) {
          console.error('[Bridge] Download failed:', chrome.runtime.lastError);
          window.postMessage({
            type: 'EXPORT_SINGLE_CONV_RESPONSE',
            success: false,
            error: chrome.runtime.lastError.message
          }, '*');
        } else {
          console.log('[Bridge] Download started successfully:', downloadId);
          window.postMessage({
            type: 'EXPORT_SINGLE_CONV_RESPONSE',
            success: true,
            downloadId: downloadId,
            filename: data.filename
          }, '*');
        }
      });
    } else {
      console.error('[Bridge] chrome.downloads not available');
      window.postMessage({
        type: 'EXPORT_SINGLE_CONV_RESPONSE',
        success: false,
        error: 'Chrome downloads API not available'
      }, '*');
    }
  }
});

console.log('[ChatHistory] Content script ready, chrome.runtime context verified');
