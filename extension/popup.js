console.log('[Popup] Loaded');

document.addEventListener('DOMContentLoaded', function() {
  initPopup();
});

function initPopup() {
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    const tab = tabs[0];
    if (!tab?.url) {
      showUnsupported('无法检测当前网站');
      return;
    }

    // Check if current website is DeepSeek
    if (!tab.url.includes('chat.deepseek.com')) {
      showUnsupported('此扩展仅支持 DeepSeek 网站<br>请访问 <strong>chat.deepseek.com</strong> 使用此功能');
      return;
    }

    console.log('[Popup] DeepSeek detected, showing control interface');

    // DeepSeek detected - show control interface
    showControlInterface();
  });
}

function showUnsupported(message) {
  const content = document.getElementById('mainContent');
  content.innerHTML = '<div class="unsupported">' + message + '</div>';
}

function showControlInterface() {
  const content = document.getElementById('mainContent');
  content.innerHTML = `
    <div class="warning-box">⚠️ <strong>重要提示：</strong><br>收集过程中请不要点击页面其他位置，保持焦点在对话区域，否则无法正常滚动抓取数据！</div>

    <div class="control-buttons">
      <button class="btn-save" id="saveCurrentBtn">💾 保存当前</button>
      <button class="btn-start" id="startAllBtn">▶️ 收集所有</button>
      <button class="btn-from-current" id="fromCurrentBtn">⏩ 从当前开始</button>
      <button class="btn-stop" id="stopBtn" disabled>⏹️ 停止</button>
    </div>

    <div class="stats">
      <div class="stat-row">
        <span class="stat-label">状态:</span>
        <span class="stat-value" id="status">⏸️ 待机</span>
      </div>
      <div class="stat-row">
        <span class="stat-label">进度:</span>
        <span class="stat-value" id="progress">0/0</span>
      </div>
      <div class="stat-row">
        <span class="stat-label">已保存:</span>
        <span class="stat-value" id="exportCount">0</span>
      </div>
      <div class="stat-row">
        <span class="stat-label">消息:</span>
        <span class="stat-value" id="msgCount">0</span>
      </div>
    </div>

    <div class="progress-bar">
      <div class="progress-fill" id="progressFill"></div>
    </div>

    <div class="current-action" id="currentAction">准备就绪</div>

    <div class="log" id="log"></div>
  `;

  // Setup button event listeners
  document.getElementById('saveCurrentBtn').addEventListener('click', () => sendMessage('SAVE_CURRENT'));
  document.getElementById('startAllBtn').addEventListener('click', () => sendMessage('START_ALL'));
  document.getElementById('fromCurrentBtn').addEventListener('click', () => sendMessage('START_FROM_CURRENT'));
  document.getElementById('stopBtn').addEventListener('click', () => sendMessage('STOP'));

  // Get initial status - wait a bit for content script to be ready
  setTimeout(() => {
    sendMessage('GET_STATUS');
  }, 1000);

  // Listen for status updates from content script
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === 'COLLECTOR_STATUS') {
      handleStatusUpdate(message.data);
    }
    return true;
  });
}

function handleStatusUpdate(data) {
  if (data.status) {
    updateStatus(data.status);
  }

  if (data.log) {
    addLog(data.log.message, data.log.type);
  }

  if (data.buttons) {
    updateButtons(data.buttons);
  }

  if (data.progress) {
    updateProgress(data.progress);
  }
}

function sendMessage(action, data = {}) {
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    const tab = tabs[0];
    if (!tab?.id) return;

    console.log('[Popup] Sending message:', action, 'to tab:', tab.id);

    chrome.tabs.sendMessage(tab.id, {
      type: 'POPUP_ACTION',
      action: action,
      data: data
    }, (response) => {
      if (chrome.runtime.lastError) {
        console.error('[Popup] Error sending message:', chrome.runtime.lastError);

        // Only show error for user actions, not for GET_STATUS polling
        if (action !== 'GET_STATUS') {
          const errorMsg = chrome.runtime.lastError.message || 'Content script not ready';
          addLog('无法连接到页面: ' + errorMsg + '。请刷新DeepSeek页面', 'error');
        }
        return;
      }

      console.log('[Popup] Got response:', response);

      if (response && response.success) {
        handleResponse(action, response);
      } else if (response && response.error) {
        if (response.error.includes('not initialized')) {
          addLog('系统正在初始化，请稍等片刻或刷新页面', 'warning');
        } else {
          addLog('操作失败: ' + response.error, 'error');
        }
      }
    });
  });
}

function handleResponse(action, response) {
  if (response.status) {
    updateStatus(response.status);
  }

  if (response.log) {
    addLog(response.log.message, response.log.type);
  }

  if (response.buttons) {
    updateButtons(response.buttons);
  }

  if (response.progress) {
    updateProgress(response.progress);
  }
}

function updateStatus(status) {
  const statusEl = document.getElementById('status');
  if (statusEl) statusEl.textContent = status;
}

function updateProgress(progress) {
  const progressEl = document.getElementById('progress');
  const progressFill = document.getElementById('progressFill');
  const exportCountEl = document.getElementById('exportCount');
  const msgCountEl = document.getElementById('msgCount');
  const currentActionEl = document.getElementById('currentAction');

  if (progressEl) progressEl.textContent = progress.current + '/' + progress.total;
  if (progressFill) {
    const percent = progress.total > 0 ? (progress.current / progress.total * 100) : 0;
    progressFill.style.width = percent + '%';
  }
  if (exportCountEl) exportCountEl.textContent = progress.exportCount || 0;
  if (msgCountEl) msgCountEl.textContent = progress.msgCount || 0;
  if (currentActionEl && progress.currentAction) currentActionEl.textContent = progress.currentAction;
}

function updateButtons(buttons) {
  Object.keys(buttons).forEach(btnId => {
    const btn = document.getElementById(btnId);
    if (btn) {
      btn.disabled = buttons[btnId];
    }
  });
}

function addLog(message, type = 'info') {
  const logEl = document.getElementById('log');
  if (!logEl) return;

  const timestamp = new Date().toLocaleTimeString();
  const entry = document.createElement('div');
  entry.className = 'log-entry ' + type;
  entry.innerHTML = '<span class="timestamp">[' + timestamp + ']</span>' + escapeHtml(message);

  logEl.appendChild(entry);
  logEl.scrollTop = logEl.scrollHeight;
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}
