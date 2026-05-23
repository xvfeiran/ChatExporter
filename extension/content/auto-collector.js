console.log('[AutoCollector] Version 6.0 loaded - Content script context enforcement ' + new Date().toISOString());

class AutoCollector {
  constructor() {
    this.isCollecting = false;
    this.currentMessageCount = 0;
    this.exportCounter = 0;
    this.currentAction = '准备就绪';
    this.latestStatus = {};
    this.setupUI();

    // Delay initial log to ensure chrome.runtime is available
    setTimeout(() => {
      this.log('Ready to start. Use popup controls.', 'info');
    }, 100);
  }

  setupUI() {
    // UI is now handled by popup - no need for page UI
    console.log('[AutoCollector] UI-less mode - controlled by popup');
    this.startTime = null;
    this.timerInterval = null;

    // Button state management (for popup)
    this.buttonStates = {
      saveCurrent: { id: 'saveCurrentBtn', canRunIndependently: true },
      startAll: { id: 'startAllBtn', canRunIndependently: false, conflicts: ['fromCurrentBtn', 'saveCurrentBtn'] },
      fromCurrent: { id: 'fromCurrentBtn', canRunIndependently: false, conflicts: ['startAllBtn', 'saveCurrentBtn'] },
      stop: { id: 'stopBtn', isStopButton: true }
    };

    window.autoCollector = this;
  }

  // 统一的按钮状态管理 - 现在发送状态到 popup
  setButtonState(action, isRunning) {
    const buttons = this.buttonStates;
    const buttonUpdates = {};

    if (action === 'start' || action === 'from-current') {
      const actionButton = action === 'start' ? buttons.startAll : buttons.fromCurrent;

      actionButton.conflicts.forEach(btnId => {
        buttonUpdates[btnId] = true;
      });

      buttonUpdates[buttons.stop.id] = false;
      buttonUpdates[actionButton.id] = true;

    } else if (action === 'save-current') {
      Object.values(buttons).forEach(btn => {
        if (!btn.isStopButton) {
          buttonUpdates[btn.id] = true;
        }
      });

    } else if (action === 'stop') {
      Object.values(buttons).forEach(btn => {
        if (btn.isStopButton) {
          buttonUpdates[btn.id] = true;
        } else {
          buttonUpdates[btn.id] = false;
        }
      });

    } else if (action === 'save-complete') {
      Object.values(buttons).forEach(btn => {
        if (btn.isStopButton) {
          buttonUpdates[btn.id] = true;
        } else {
          buttonUpdates[btn.id] = false;
        }
      });

    } else if (action === 'running') {
      Object.values(buttons).forEach(btn => {
        if (btn.isStopButton) {
          buttonUpdates[btn.id] = false;
        } else {
          buttonUpdates[btn.id] = true;
        }
      });
    }

    // Send button state to popup
    this.sendToPopup({ buttons: buttonUpdates });
  }

  // Send status update to popup
  sendToPopup(data) {
    // Store latest status for popup queries
    this.latestStatus = { ...this.latestStatus, ...data };

    // Try to send to active popup, but don't fail if none is open
    try {
      if (chrome && chrome.runtime && chrome.runtime.sendMessage) {
        chrome.runtime.sendMessage({
          type: 'COLLECTOR_STATUS',
          data: data
        }).catch(() => {
          // Popup might not be open, that's fine
        });
      }
    } catch (error) {
      // Chrome runtime might not be available yet, that's fine
      console.debug('[AutoCollector] Chrome runtime not available yet:', error.message);
    }
  }

  // Get current status for popup queries
  getStatus() {
    return {
      success: true,
      status: this.isCollecting ? '▶️ 运行中' : '⏸️ 待机',
      progress: {
        current: this.currentConversationIndex || 0,
        total: this.totalConversations || 0,
        exportCount: this.exportCounter || 0,
        msgCount: this.currentMessageCount || 0,
        currentAction: this.currentAction || '准备就绪'
      },
      buttons: this.getButtonStates()
    };
  }

  getButtonStates() {
    const states = {};
    try {
      Object.values(this.buttonStates).forEach(btn => {
        const element = document.getElementById(btn.id);
        states[btn.id] = element ? element.disabled : false;
      });
    } catch (error) {
      // DOM might not be ready yet, return default states
      console.debug('[AutoCollector] DOM not ready for button states:', error.message);
    }
    return states;
  }

  log(msg, type) {
    type = type || 'info';
    console.log('[AutoCollector] ' + msg);

    // Send to popup
    this.sendToPopup({
      log: {
        message: msg,
        type: type
      }
    });
  }

  updateAction(action) {
    this.currentAction = action;
    this.sendToPopup({
      progress: {
        currentAction: '🔄 ' + action
      }
    });
  }

  updateProgress(current, total) {
    this.currentConversationIndex = current;
    this.totalConversations = total;

    this.sendToPopup({
      progress: {
        current: current,
        total: total,
        exportCount: this.exportCounter,
        msgCount: this.currentMessageCount,
        currentAction: this.currentAction || '准备就绪'
      }
    });
  }

  updateExportCount(count) {
    this.exportCounter = count;
    this.sendToPopup({
      progress: {
        exportCount: count
      }
    });
  }

  updateMessageCount(count) {
    this.currentMessageCount = count;
    this.sendToPopup({
      progress: {
        msgCount: count
      }
    });
  }

  updateStatus(status) {
    this.sendToPopup({
      status: status
    });
  }

  startTimer() {
    this.startTime = Date.now();
    this.timerInterval = setInterval(() => {
      const elapsed = Math.floor((Date.now() - this.startTime) / 1000);
      document.getElementById('time-elapsed').textContent = elapsed + 's';
    }, 1000);
  }

  stopTimer() {
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
      this.timerInterval = null;
    }
  }

  async startCollection() {
    if (this.isCollecting) return;

    this.isCollecting = true;
    this.currentMessageCount = 0;
    this.exportCounter = 0;
    this.startTimer();

    // 使用统一的状态管理
    this.setButtonState('from-current', true);

    this.updateStatus('▶️ 运行中');
    this.log('User started collection from current', 'success');

    try {
      this.updateAction('Scanning conversations...');
      this.log('Scanning sidebar for conversations', 'info');

      await this.sleep(2000);

      const links = Array.from(document.querySelectorAll('a[href*="/a/chat/s/"]'));

      if (links.length === 0) {
        this.log('ERROR: No conversations found! Please login to DeepSeek', 'error');
        this.updateStatus('❌ 无对话');
        this.resetButtons();
        this.isCollecting = false;
        return;
      }

      this.log('Found ' + links.length + ' conversations (initial)', 'success');
      this.log('Strategy: Save each conversation individually', 'info');
      this.log('Note: Total may increase due to lazy loading', 'info');

      var totalMessages = 0;
      var processedCount = 0;
      var currentTotal = links.length;

      // 使用while循环而不是for循环，以便动态处理新的会话
      while (this.isCollecting && processedCount < currentTotal) {
        // 每次循环都重新检查会话列表（可能因懒加载而增加）
        const updatedLinks = Array.from(document.querySelectorAll('a[href*="/a/chat/s/"]'));

        // 如果发现了新的会话，更新总数
        if (updatedLinks.length > currentTotal) {
          const newConversations = updatedLinks.length - currentTotal;
          this.log('发现 ' + newConversations + ' 个新会话 (懒加载)', 'info');
          currentTotal = updatedLinks.length;
        }

        const link = updatedLinks[processedCount];
        const title = link.textContent ? link.textContent.trim() : 'Untitled';
        const url = link.href;

        // Try to extract timestamp from conversation item
        const timestamp = this.extractConversationTimestamp(link);

        // 动态更新进度，使用当前最新的总数
        this.updateProgress(processedCount + 1, currentTotal);
        this.updateAction('Processing [' + (processedCount + 1) + '/' + currentTotal + '] ' + title.substring(0, 12) + '...');
        this.log('[' + (processedCount + 1) + '/' + currentTotal + '] ' + title + (timestamp ? ' (' + timestamp + ')' : ''), 'info');

        link.click();
        await this.sleep(2000);

        const messages = await this.captureAllMessages(title);
        totalMessages += messages.length;
        this.updateMessageCount(totalMessages);

        this.exportCounter++;
        this.log('Saving conversation ' + this.exportCounter + '...', 'warning');

        const success = await this.exportSingleConversation({
          title: title,
          url: url,
          messages: messages,
          capturedAt: Date.now(),
          timestamp: timestamp
        });

        if (success) {
          this.updateExportCount(this.exportCounter);
          this.log('File saved successfully', 'success');
          this.log('Messages: ' + messages.length, 'info');
        } else {
          this.log('Save failed, continuing...', 'warning');
        }

        // 处理计数增加
        processedCount++;
      }

      this.log('Collection completed!', 'success');
      this.updateAction('✅ 完成');
      this.updateStatus('✅ 完成');

      const elapsed = Math.floor((Date.now() - this.startTime) / 1000);
      this.log('Final stats:', 'success');
      this.log('Conversations processed: ' + processedCount, 'info');
      this.log('Total conversations found: ' + currentTotal, 'info');
      this.log('Total messages: ' + totalMessages, 'info');
      this.log('Exports: ' + this.exportCounter, 'info');
      this.log('Time: ' + elapsed + 's', 'info');

    } catch (error) {
      this.log('ERROR: ' + error.message, 'error');
      this.updateStatus('❌ 出错');
    } finally {
      this.resetButtons();
      this.isCollecting = false;
    }
  }

  stopCollection() {
    if (!this.isCollecting) return;

    this.isCollecting = false;
    this.log('User stopped collection', 'warning');
    this.updateAction('⏸️ Stopping...');
    this.updateStatus('⏸️ 已停止');

    this.resetButtons();
  }

  async startCollectionFromCurrent() {
    if (this.isCollecting) return;

    this.isCollecting = true;
    this.currentMessageCount = 0;
    this.exportCounter = 0;
    this.startTimer();

    // 使用统一的状态管理
    this.setButtonState('start', true);

    this.updateStatus('▶️ 运行中');
    this.log('Starting collection from current conversation', 'success');

    try {
      this.updateAction('Finding current conversation position...');
      this.log('Locating current conversation in sidebar', 'info');

      await this.sleep(2000);

      // 获取所有对话链接
      const allLinks = Array.from(document.querySelectorAll('a[href*="/a/chat/s/"]'));

      if (allLinks.length === 0) {
        this.log('ERROR: No conversations found! Please login to DeepSeek', 'error');
        this.updateStatus('❌ 无对话');
        this.resetButtons();
        this.isCollecting = false;
        return;
      }

      // 找到当前对话在列表中的位置
      let currentIndex = -1;
      const currentUrl = window.location.href;

      for (let i = 0; i < allLinks.length; i++) {
        if (allLinks[i].href === currentUrl) {
          currentIndex = i;
          break;
        }
      }

      if (currentIndex === -1) {
        this.log('WARNING: Current conversation not found in list, starting from first one', 'warning');
        currentIndex = 0;
      }

      this.log('Current position: ' + (currentIndex + 1) + '/' + allLinks.length, 'info');
      this.log('Strategy: Save from current to end (including lazy loaded)', 'info');

      var totalMessages = 0;
      var processedCount = 0;
      var currentTotal = allLinks.length;

      // 从当前位置开始处理，使用无限循环直到到达列表末尾
      while (this.isCollecting) {
        // 每次循环都重新检查会话列表（可能因懒加载而增加）
        const updatedLinks = Array.from(document.querySelectorAll('a[href*="/a/chat/s/"]'));

        // 如果发现了新的会话，更新总数
        if (updatedLinks.length > currentTotal) {
          const newConversations = updatedLinks.length - currentTotal;
          this.log('发现 ' + newConversations + ' 个新会话 (懒加载)', 'info');
          currentTotal = updatedLinks.length;
        }

        const actualIndex = currentIndex + processedCount;

        // 检查是否已经到达列表末尾
        if (actualIndex >= updatedLinks.length) {
          this.log('Reached end of conversation list', 'success');
          break;
        }

        const link = updatedLinks[actualIndex];
        const title = link.textContent ? link.textContent.trim() : 'Untitled';
        const url = link.href;

        // Try to extract timestamp from conversation item
        const timestamp = this.extractConversationTimestamp(link);

        // 动态计算剩余数量
        const remainingCount = currentTotal - currentIndex;
        const progressInSubset = processedCount + 1;

        this.updateProgress(progressInSubset, remainingCount);
        this.updateAction('Processing [' + progressInSubset + '/' + remainingCount + '] ' + title.substring(0, 12) + '...');
        this.log('[' + progressInSubset + '/' + remainingCount + '] ' + title + (timestamp ? ' (' + new Date(timestamp).toLocaleString() + ')' : ''), 'info');

        link.click();
        await this.sleep(2000);

        const messages = await this.captureAllMessages(title);
        totalMessages += messages.length;
        this.updateMessageCount(totalMessages);

        this.exportCounter++;
        this.log('Saving conversation ' + this.exportCounter + '...', 'warning');

        const success = await this.exportSingleConversation({
          title: title,
          url: url,
          messages: messages,
          capturedAt: Date.now(),
          timestamp: timestamp
        });

        if (success) {
          this.updateExportCount(this.exportCounter);
          this.log('File saved successfully', 'success');
          this.log('Messages: ' + messages.length, 'info');
        } else {
          this.log('Save failed, continuing...', 'warning');
        }

        // 处理计数增加
        processedCount++;
      }

      this.log('Collection from current completed!', 'success');
      this.updateAction('✅ 完成');
      this.updateStatus('✅ 完成');

      const elapsed = Math.floor((Date.now() - this.startTime) / 1000);
      this.log('Final stats:', 'success');
      this.log('Starting position: ' + (currentIndex + 1), 'info');
      this.log('Conversations processed: ' + processedCount, 'info');
      this.log('Total conversations available: ' + currentTotal, 'info');
      this.log('Total messages: ' + totalMessages, 'info');
      this.log('Exports: ' + this.exportCounter, 'info');
      this.log('Time: ' + elapsed + 's', 'info');

    } catch (error) {
      this.log('ERROR: ' + error.message, 'error');
      this.updateStatus('❌ 出错');
    } finally {
      this.resetButtons();
      this.isCollecting = false;
    }
  }

  resetButtons() {
    // 使用统一的状态管理恢复按钮状态
    this.setButtonState('stop', false);
    this.stopTimer();
  }

  async captureAllMessages(title) {
    this.log('Extracting all messages from conversation: ' + title, 'info');

    // 先滚动到顶部加载所有消息
    await this.scrollToTopAndLoadMessages();

    // 然后提取所有消息
    const messages = this.extractCurrentMessages();

    this.log('Total messages found: ' + messages.length, 'success');
    return messages;
  }

  async scrollToTopAndLoadMessages() {
    // 智能滚动到顶部，先点击聚焦再滚动
    this.log('开始向上滚动以加载所有消息...', 'info');

    // 找到主容器
    const mainContainer = document.querySelector('.ds-virtual-list-visible-items') ||
                          document.querySelector('main') ||
                          document.body;

    if (!mainContainer) {
      this.log('无法找到滚动容器', 'error');
    } else {
      this.log('找到容器: ' + mainContainer.className, 'info');

      // 模拟真实用户点击来获得焦点
      this.log('模拟点击容器以获得焦点...', 'info');

      const clickEvent = new MouseEvent('click', {
        bubbles: true,
        cancelable: true,
        view: window
      });

      mainContainer.dispatchEvent(clickEvent);

      // 确保获得焦点
      mainContainer.focus();

      this.log('已点击并聚焦容器', 'success');

      // 等待焦点生效
      await this.sleep(1000);

      let previousMessageCount = 0;
      let noChangeCount = 0;
      const maxNoChange = 5;

      this.log('开始向上滚动...', 'info');

      for (let i = 0; i < 20; i++) {
        // 统计当前消息数量
        const userMessages = document.querySelectorAll('[class*="9663006"]').length;
        const aiMessages = document.querySelectorAll('[class*="4f9bf79"]').length;
        const totalMessages = userMessages + aiMessages;

        this.log('滚动 ' + (i + 1) + ': 总消息=' + totalMessages + ' (用户:' + userMessages + ', AI:' + aiMessages + ')', 'info');

        // 检查消息数量是否稳定
        if (totalMessages === previousMessageCount && totalMessages > 0) {
          noChangeCount++;
          if (noChangeCount >= maxNoChange) {
            this.log('消息数量不再增加，滚动完成', 'success');
            break;
          }
        } else {
          noChangeCount = 0;
        }

        previousMessageCount = totalMessages;

        // 现在容器已经聚焦，使用多种方式滚动

        // 1. 模拟Home键
        const homeEvent = new KeyboardEvent('keydown', {
          key: 'Home',
          keyCode: 36,
          bubbles: true,
          cancelable: true
        });
        mainContainer.dispatchEvent(homeEvent);

        // 2. 模拟滚轮事件
        const wheelEvent = new WheelEvent('wheel', {
          deltaY: -300,
          deltaMode: 0,
          bubbles: true,
          cancelable: true
        });
        mainContainer.dispatchEvent(wheelEvent);

        // 3. 直接滚动（备用）
        if (mainContainer.scrollTop > 0) {
          mainContainer.scrollTop = 0;
        }

        // 等待DOM更新
        await this.sleep(500);
      }

      this.log('滚动完成，最终消息数: ' + previousMessageCount, 'success');
    }

    // 额外等待确保所有消息渲染完成
    await this.sleep(1000);
  }

  extractCurrentMessages() {
    const messages = [];

    // 首先等待页面完全加载
    this.log('Waiting for page to fully load messages...', 'info');

    // 重新设计：分别查找用户和AI消息
    const extractMessagesFromDOM = () => {
      const messages = [];

      // 找到聊天主容器
      const chatContainer = document.querySelector('.ds-virtual-list-visible-items') ||
                            document.querySelector('[class*="chat"]') ||
                            document.querySelector('main');

      if (!chatContainer) {
        console.log('[AutoCollector] No chat container found');
        return messages;
      }

      console.log('[AutoCollector] Found chat container:', chatContainer.className);

      // 分别查找用户消息和AI消息
      const userElements = Array.from(chatContainer.querySelectorAll('*')).filter(el => {
        const className = el.className ? String(el.className) : '';
        const textContent = el.textContent ? el.textContent.trim() : '';
        return className.includes('9663006') && textContent.length > 0;
      });

      const aiElements = Array.from(chatContainer.querySelectorAll('*')).filter(el => {
        const className = el.className ? String(el.className) : '';
        const textContent = el.textContent ? el.textContent.trim() : '';
        return className.includes('4f9bf79') && textContent.length > 0;
      });

      console.log('[AutoCollector] User messages found:', userElements.length);
      console.log('[AutoCollector] AI messages found:', aiElements.length);

      // 合并并按DOM顺序排序
      const allElements = [...userElements, ...aiElements];
      allElements.sort((a, b) => {
        const positionA = Array.from(a.parentNode && a.parentNode.children || []).indexOf(a);
        const positionB = Array.from(b.parentNode && b.parentNode.children || []).indexOf(b);
        return positionA - positionB;
      });

      console.log('[AutoCollector] Total message elements:', allElements.length);
      console.log('[AutoCollector] Starting to process each element...');

      allElements.forEach((element, index) => {
        try {
          const className = element.className ? String(element.className) : '';
          const textContent = element.textContent ? element.textContent.trim() : '';

          if (textContent.length < 1) {
            console.log('[AutoCollector] Element ' + index + ' skipped: empty content');
            return;
          }

          // 简单直接的角色判断：基于class
          let role = 'unknown';
          if (className.includes('9663006') && !className.includes('4f9bf79')) {
            role = 'user';
          } else if (className.includes('4f9bf79') && !className.includes('9663006')) {
            role = 'assistant';
          } else if (className.includes('9663006')) {
            // 包含用户class，优先判定为用户
            role = 'user';
          } else if (className.includes('4f9bf79')) {
            // 包含AI class，优先判定为AI
            role = 'assistant';
          }

          // 对所有消息输出详细调试信息（帮助找出遗漏原因）
          if (index < 10) { // 增加到前10条
            console.log('[AutoCollector] Message ' + index + ' details:');
            console.log('  Role:', role);
            console.log('  Class:', className);
            console.log('  Text length:', textContent.length);
            console.log('  Text preview:', textContent.substring(0, 50));
            console.log('  DOM position:', Array.from(element.parentNode && element.parentNode.children || []).indexOf(element));
            console.log('  Full class name:', className);
          }

          if (role !== 'unknown') {
            messages.push({
              element: element,
              role: role,
              content: textContent,
              className: className,
              domPosition: index
            });
          } else {
            console.log('[AutoCollector] Element ' + index + ' skipped: role unknown');
          }
        } catch (e) {
          console.log('[AutoCollector] Error processing element ' + index + ':', e.message);
        }
      });

      return messages;
    };

    const foundMessages = extractMessagesFromDOM();
    console.log('[AutoCollector] Total message elements extracted: ' + foundMessages.length);

    if (foundMessages.length === 0) {
      console.log('[AutoCollector] No messages found, using fallback...');
      return messages;
    }

    // 更智能的消息清理和验证
    const seenContent = new Set();
    let duplicateCount = 0;
    let emptyCount = 0;
    let roleCorrectionCount = 0;

    foundMessages.forEach((msgData, index) => {
      try {
        // 更彻底的内容清理
        let content = msgData.content;

        // 移除按钮和UI元素文本
        const unwantedPatterns = [
          /^复制$/, /^Copy$/, /^分享$/, /^Share$/,
          /^点赞$/, /^Like$/, /^回复$/, /^Reply$/,
          /^\d+$/, // 纯数字
          /^[^一-龥a-zA-Z]{1,5}$/ // 短的无意义字符
        ];

        let cleaned = false;
        unwantedPatterns.forEach(pattern => {
          if (pattern.test(content)) {
            content = '';
            cleaned = true;
          }
        });

        if (cleaned || content.length < 2) {
          emptyCount++;
          console.log('[AutoCollector] Empty/UI message skipped:', content.substring(0, 20));
          return;
        }

        // 验证角色是否合理（通过内容特征二次确认）
        let finalRole = msgData.role;

        // 如果内容很短且像用户输入，重新确认角色
        if (content.length < 100 && msgData.role === 'assistant') {
          // 检查是否像用户消息（简短、第一人称、具体问题）
          const userPatterns = [
            /^我?需要?/,
            /^你?错?了/,
            /^可以/,
            /^希望/,
            /^请/
          ];

          const isLikelyUser = userPatterns.some(pattern => pattern.test(content));
          const className = msgData.className ? String(msgData.className) : '';
          if (isLikelyUser && className.includes('9663006')) {
            finalRole = 'user';
            roleCorrectionCount++;
            console.log('[AutoCollector] Role corrected: assistant→user for:', content.substring(0, 30));
          }
        }

        // 创建内容指纹用于去重（只使用内容的前100字符）
        const contentFingerprint = content.substring(0, 100);

        if (seenContent.has(contentFingerprint)) {
          duplicateCount++;
          console.log('[AutoCollector] Duplicate skipped:', finalRole, content.substring(0, 30));
          return;
        }
        seenContent.add(contentFingerprint);

        messages.push({
          role: finalRole,
          content: content,
          timestamp: Date.now(),
          index: index,
          sourceElement: String(msgData.className || ''),
          domPosition: msgData.domPosition
        });

      } catch (e) {
        console.log('[AutoCollector] Error processing message ' + index + ':', e.message);
      }
    });

    console.log('[AutoCollector] Enhanced extraction complete:');
    console.log('  Raw elements found: ' + foundMessages.length);
    console.log('  Empty/UI messages skipped: ' + emptyCount);
    console.log('  Duplicates skipped: ' + duplicateCount);
    console.log('  Role corrections made: ' + roleCorrectionCount);
    console.log('  Final messages: ' + messages.length);

    // 最终的角色统计
    let userMessageCount = 0;
    let assistantMessageCount = 0;

    messages.forEach(msg => {
      if (msg.role === 'user') userMessageCount++;
      if (msg.role === 'assistant') assistantMessageCount++;
    });

    console.log('[AutoCollector] Final role breakdown:');
    console.log('  User messages: ' + userMessageCount);
    console.log('  Assistant messages: ' + assistantMessageCount);

    // 验证消息顺序是否合理
    if (messages.length > 0 && messages[0].role !== 'user') {
      console.log('[AutoCollector] WARNING: First message is not from user!');
    }

    return messages;
  }

  // 保存当前对话的新方法
  async saveCurrentConversation() {
    this.log('开始保存当前对话...', 'info');
    this.updateStatus('💾 保存中...');
    this.updateAction('正在滚动到顶部加载所有消息...');

    // 设置按钮状态
    this.setButtonState('save-current', true);

    try {
      // 使用统一的滚动函数
      await this.scrollToTopAndLoadMessages();

      this.updateAction('正在提取当前对话的消息...');

      // 获取当前对话的标题和URL
      const title = document.title || 'DeepSeek对话';
      const url = window.location.href;

      // Try to extract timestamp from current conversation link in sidebar
      const currentConversationLink = this.getCurrentConversationLink(url);
      const timestamp = currentConversationLink ? this.extractConversationTimestamp(currentConversationLink) : null;

      // 提取当前页面的所有消息
      const messages = await this.extractCurrentMessages();

      if (messages.length === 0) {
        this.log('ERROR: 没有找到任何消息!', 'error');
        this.updateStatus('❌ 无消息');
        this.updateAction('未找到消息内容');
        // 恢复按钮状态
        this.setButtonState('save-complete', false);
        return;
      }

      this.log('找到 ' + messages.length + ' 条消息', 'success');

      // 构建对话数据
      const conversation = {
        title: title,
        url: url,
        messages: messages,
        capturedAt: Date.now(),
        timestamp: timestamp
      };

      // 导出文件
      this.updateAction('正在导出文件...');
      const success = await this.exportSingleConversation(conversation);

      if (success) {
        this.exportCounter = (this.exportCounter || 0) + 1;
        this.updateExportCount(this.exportCounter);
        this.updateStatus('✅ 完成');
        this.updateAction('✅ 当前对话已保存');
        this.log('✅ 当前对话保存成功!', 'success');
        this.log('文件名: ' + this.getFilename(conversation), 'info');
        this.log('消息数: ' + messages.length, 'info');
      } else {
        this.updateStatus('❌ 失败');
        this.updateAction('❌ 导出失败');
        this.log('❌ 导出失败', 'error');
      }

    } catch (error) {
      this.log('ERROR: ' + error.message, 'error');
      this.updateStatus('❌ 出错');
      this.updateAction('❌ 保存失败: ' + error.message);
      console.error('[AutoCollector] Save current conversation error:', error);
    } finally {
      // 恢复按钮状态
      this.setButtonState('save-complete', false);
    }
  }

  // 辅助方法：生成文件名
  getFilename(conversation) {
    // Priority: 1. conversation.timestamp (from sidebar), 2. last message timestamp, 3. capturedAt
    let lastUpdateTime = conversation.timestamp ||
                         (conversation.messages && conversation.messages.length > 0 ?
                          (conversation.messages[conversation.messages.length - 1].timestamp) : null) ||
                         conversation.capturedAt;

    const date = new Date(lastUpdateTime);
    const timestamp = date.getFullYear() +
      String(date.getMonth() + 1).padStart(2, '0') +
      String(date.getDate()).padStart(2, '0') + '_' +
      String(date.getHours()).padStart(2, '0') +
      String(date.getMinutes()).padStart(2, '0') +
      String(date.getSeconds()).padStart(2, '0');

    const cleanTitle = conversation.title
      .replace(/[<>:"/\\|?*\[\]]/g, '_')
      .replace(/\s+/g, '_')
      .substring(0, 50);

    return timestamp + '_' + cleanTitle + '.json';
  }

  // Extract conversation ID from URL
  extractConversationId(url) {
    try {
      const match = url.match(/\/a\/chat\/s\/([a-f0-9-]+)/);
      return match ? match[1] : null;
    } catch (error) {
      console.error('[AutoCollector] Error extracting conversation ID:', error);
      return null;
    }
  }

  // Extract timestamp from conversation list item
  extractConversationTimestamp(conversationLink) {
    try {
      // Look for timestamp in various possible locations
      const conversationItem = conversationLink.closest('div[class*="conversation"], li, div[class*="item"], div[class*="chat"]');

      if (!conversationItem) {
        return null;
      }

      // Try to find timestamp in different formats and elements
      const timeSelectors = [
        'time',
        '[datetime]',
        'span[class*="time"]',
        'div[class*="time"]',
        'span[class*="date"]',
        'div[class*="date"]',
        '.timestamp',
        '.date',
        '.time'
      ];

      for (const selector of timeSelectors) {
        const timeElement = conversationItem.querySelector(selector);
        if (timeElement) {
          const text = timeElement.textContent.trim();
          const timestamp = this.parseTimestamp(text);
          if (timestamp) {
            console.log('[AutoCollector] Found timestamp:', text, '->', timestamp);
            return timestamp;
          }
        }
      }

      // Try to get datetime attribute from time element
      const timeElement = conversationItem.querySelector('time[datetime]');
      if (timeElement) {
        const datetime = timeElement.getAttribute('datetime');
        if (datetime) {
          const timestamp = new Date(datetime).getTime();
          if (!isNaN(timestamp)) {
            console.log('[AutoCollector] Found datetime attribute:', datetime, '->', timestamp);
            return timestamp;
          }
        }
      }

      console.log('[AutoCollector] No timestamp found for conversation');
      return null;
    } catch (error) {
      console.error('[AutoCollector] Error extracting timestamp:', error);
      return null;
    }
  }

  // Parse various timestamp formats
  parseTimestamp(text) {
    // Try different formats
    const formats = [
      // "2024-01-15 14:30"
      /(\d{4})-(\d{1,2})-(\d{1,2})\s+(\d{1,2}):(\d{1,2})/,
      // "15/01/2024 14:30"
      /(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{1,2})/,
      // "2小时前", "3天前"
      /(\d+)(小时|天|周|月|年)前/,
      // "14:30", "02:30 PM"
      /(\d{1,2}):(\d{1,2})(\s*(AM|PM))?/i
    ];

    for (const format of formats) {
      const match = text.match(format);
      if (match) {
        try {
          if (format.source.includes('小时') || format.source.includes('天')) {
            // Relative time like "2小时前"
            const value = parseInt(match[1]);
            const unit = match[2];
            const now = Date.now();

            if (unit.includes('小时')) {
              return now - (value * 60 * 60 * 1000);
            } else if (unit.includes('天')) {
              return now - (value * 24 * 60 * 60 * 1000);
            } else if (unit.includes('周')) {
              return now - (value * 7 * 24 * 60 * 60 * 1000);
            } else if (unit.includes('月')) {
              return now - (value * 30 * 24 * 60 * 60 * 1000);
            } else if (unit.includes('年')) {
              return now - (value * 365 * 24 * 60 * 60 * 1000);
            }
          } else if (match.length >= 6) {
            // Absolute date/time
            if (format.source.includes('\\/')) {
              // DD/MM/YYYY format
              const [, day, month, year, hour, minute] = match;
              return new Date(year, month - 1, day, hour, minute).getTime();
            } else {
              // YYYY-MM-DD format
              const [, year, month, day, hour, minute] = match;
              return new Date(year, month - 1, day, hour, minute).getTime();
            }
          } else if (match.length >= 3) {
            // Time only - assume today
            const [, hour, minute] = match;
            const now = new Date();
            return new Date(now.getFullYear(), now.getMonth(), now.getDate(), hour, minute).getTime();
          }
        } catch (e) {
          console.error('[AutoCollector] Error parsing timestamp:', text, e);
          continue;
        }
      }
    }

    return null;
  }

  // Get current conversation link from sidebar
  getCurrentConversationLink(url) {
    try {
      const conversationId = this.extractConversationId(url);
      const links = Array.from(document.querySelectorAll('a[href*="/a/chat/s/"]'));

      for (const link of links) {
        const linkUrl = link.href;
        const linkId = this.extractConversationId(linkUrl);
        if (linkId === conversationId) {
          return link;
        }
      }

      return null;
    } catch (error) {
      console.error('[AutoCollector] Error getting current conversation link:', error);
      return null;
    }
  }

  sleep(ms) {
    return new Promise(function(resolve) {
      setTimeout(resolve, ms);
    });
  }

  async exportSingleConversation(conversation) {
    try {
      // Get last update time from messages or capture time
      let lastUpdateTime = conversation.capturedAt;
      if (conversation.messages && conversation.messages.length > 0) {
        const lastMessage = conversation.messages[conversation.messages.length - 1];
        if (lastMessage.timestamp) {
          lastUpdateTime = lastMessage.timestamp;
        }
      }

      // Format timestamp as: YYYYMMDD_HHMMSS
      const date = new Date(lastUpdateTime);
      const timestamp = date.getFullYear() +
        String(date.getMonth() + 1).padStart(2, '0') +
        String(date.getDate()).padStart(2, '0') + '_' +
        String(date.getHours()).padStart(2, '0') +
        String(date.getMinutes()).padStart(2, '0') +
        String(date.getSeconds()).padStart(2, '0');

      // Clean filename - remove invalid characters and spaces
      const cleanTitle = conversation.title
        .replace(/[<>:"/\\|?*\[\]]/g, '_')  // Remove brackets too
        .replace(/\s+/g, '_')                 // Replace spaces with underscores
        .substring(0, 50);                    // Limit length

      const filename = timestamp + '_' + cleanTitle + '.json';

      this.log('Last update: ' + new Date(lastUpdateTime).toLocaleString(), 'info');
      this.log('Filename: ' + filename, 'info');
      this.log('Data size: ' + JSON.stringify(conversation).length + ' bytes', 'info');

      // Check if chrome.downloads is available (content script context)
      if (typeof chrome !== 'undefined' && chrome.downloads && chrome.downloads.download) {
        this.log('Using chrome.downloads API from content script...', 'info');

        const exportData = JSON.stringify(conversation, null, 2);
        const mimeType = 'application/json;charset=utf-8';

        // Create data URL
        let base64Data;
        try {
          base64Data = btoa(exportData);
        } catch (e) {
          base64Data = btoa(unescape(encodeURIComponent(exportData)));
        }

        const dataUrl = 'data:' + mimeType + ';base64,' + base64Data;

        // Use chrome.downloads.download to ensure proper directory
        const downloadResult = await new Promise(function(resolve) {
          chrome.downloads.download({
            url: dataUrl,
            filename: filename,
            saveAs: false,
            conflictAction: 'uniquify'
          }, function(downloadId) {
            if (chrome.runtime.lastError) {
              console.error('[AutoCollector] Download error:', chrome.runtime.lastError);
              resolve({ success: false, error: chrome.runtime.lastError.message });
            } else {
              console.log('[AutoCollector] Download started:', downloadId);
              resolve({ success: true, downloadId: downloadId });
            }
          });
        });

        if (downloadResult.success) {
          this.log('File download started! ID: ' + downloadResult.downloadId, 'success');
          this.log('Filename: ' + filename, 'info');
          return true;
        } else {
          this.log('chrome.downloads failed: ' + downloadResult.error, 'warning');
          // Fall through to blob download
        }
      } else {
        this.log('chrome.downloads API not available, using blob download', 'info');
      }

      // Blob download method (reliable fallback)
      this.log('Using blob download method...', 'info');

      const exportData = JSON.stringify(conversation, null, 2);
      const blob = new Blob([exportData], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);

      // Create download link
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.style.display = 'none';

      // Trigger download
      document.body.appendChild(a);
      a.click();

      // Cleanup
      await new Promise(function(resolve) {
        setTimeout(function() {
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
          resolve();
        }, 200);
      });

      this.log('File download initiated via blob!', 'success');
      this.log('Filename: ' + filename, 'info');
      return true;

    } catch (error) {
      this.log('Export failed: ' + error.message, 'error');
      console.error('[AutoCollector] Export error:', error);
      return false;
    }
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', function() {
    console.log('[AutoCollector] DOM loaded, initializing...');
    new AutoCollector();
  });
} else {
  console.log('[AutoCollector] DOM already loaded, initializing...');
  new AutoCollector();
}

// Setup message listener immediately when script loads
console.log('[AutoCollector] Setting up message listener...');

// Check if we're in content script context (chrome.runtime available) or page context
const isContentScriptContext = typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage;

if (isContentScriptContext) {
  // Content script context - use chrome.runtime
  console.log('[AutoCollector] ✅ Running in CONTENT SCRIPT context - chrome.runtime available');

  chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    console.log('[AutoCollector] Received chrome.runtime message:', request.type, request.action);

    if (request.type === 'POPUP_ACTION') {
      const action = request.action;
      console.log('[AutoCollector] Processing action:', action);

      // Wait for collector to be initialized
      const waitForCollector = () => {
        const collector = window.autoCollector;
        if (!collector) {
          console.log('[AutoCollector] Waiting for collector initialization...');
          setTimeout(() => waitForCollector(), 100);
          return;
        }

        console.log('[AutoCollector] Collector found, processing action:', action);

        switch (action) {
          case 'SAVE_CURRENT':
            collector.saveCurrentConversation().then(() => {
              sendResponse({ success: true });
            }).catch(error => {
              sendResponse({ success: false, error: error.message });
            });
            break;

          case 'START_ALL':
            collector.startCollection().then(() => {
              sendResponse({ success: true });
            }).catch(error => {
              sendResponse({ success: false, error: error.message });
            });
            break;

          case 'START_FROM_CURRENT':
            collector.startCollectionFromCurrent().then(() => {
              sendResponse({ success: true });
            }).catch(error => {
              sendResponse({ success: false, error: error.message });
            });
            break;

          case 'STOP':
            collector.stopCollection();
            sendResponse({ success: true });
            break;

          case 'GET_STATUS':
            const status = collector.getStatus();
            console.log('[AutoCollector] Status:', status);
            sendResponse(status);
            break;

          default:
            sendResponse({ success: false, error: 'Unknown action: ' + action });
        }
      };

      waitForCollector();
    }

    return true; // Keep message channel open for async response
  });
  console.log('[AutoCollector] chrome.runtime message listener registered successfully');
} else {
  // Page context - chrome.runtime not available
  console.error('[AutoCollector] ❌ Running in PAGE context - chrome.runtime NOT available');
  console.error('[AutoCollector] This script should only run in content script context!');
  console.error('[AutoCollector] Please check manifest.json content_scripts configuration');

  // Don't initialize AutoCollector in wrong context
  console.error('[AutoCollector] Skipping AutoCollector initialization');
}

// Initialize AutoCollector when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', function() {
    console.log('[AutoCollector] DOM loaded, initializing...');
    new AutoCollector();
    console.log('[AutoCollector] Initialization complete, window.autoCollector available');
  });
} else {
  console.log('[AutoCollector] DOM already loaded, initializing...');
  new AutoCollector();
  console.log('[AutoCollector] Initialization complete, window.autoCollector available');
}
