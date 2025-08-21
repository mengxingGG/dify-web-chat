// 聊天功能核心类

class ChatManager {
    constructor() {
        this.currentConversationId = null; // 将存储 Dify 生成的 ID
        this.currentEventSource = null;
        this.isLoading = false;
        this.uploadedFiles = [];
        // 语音录制相关移交给 VoiceManager
        // this.mediaRecorder = null;
        // this.audioChunks = [];
        // this.isRecording = false;
        this.isNewConversationAttempt = false; // 标记是否正在尝试开始一个新的 Dify 对话
        
        // 初始化
        this.init();
    }

    /**
     * 初始化聊天管理器
     */
    init() {
        this.loadCurrentConversation(); // 会尝试加载上次的会话ID
        this.bindEvents();
        this.loadConversationsList(); // 加载侧边栏列表
    }

    /**
     * 绑定事件监听器
     */
    bindEvents() {
        // 发送消息
        const sendBtn = document.getElementById('sendBtn');
        const messageInput = document.getElementById('messageInput');
        
        sendBtn.addEventListener('click', () => this.sendMessage());
        messageInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                this.sendMessage();
            }
        });

        // 输入框自动调整高度
        messageInput.addEventListener('input', () => {
            this.adjustTextareaHeight(messageInput);
            this.updateSendButton();
        });

        // 新对话按钮
        document.getElementById('newChatBtn').addEventListener('click', () => {
            this.startNewConversation();
        });

        // 文件上传
        document.getElementById('fileUploadBtn').addEventListener('click', () => {
            document.getElementById('fileInput').click();
        });

        document.getElementById('fileInput').addEventListener('change', (e) => {
            this.handleFileUpload(e.target.files[0]);
        });

        // 文件移除
        document.getElementById('fileRemove').addEventListener('click', () => {
            this.removeUploadedFile();
        });

        // 语音录制现在使用长按模式，由 VoiceManager 独立处理，无需在此绑定点击事件

        // 侧边栏切换
        document.getElementById('sidebarToggle').addEventListener('click', () => {
            this.toggleSidebar();
        });

        // 点击模态框背景关闭由 VoiceManager 处理
    }

    /**
     * 加载当前会话
     */
    loadCurrentConversation() {
        const conversationId = chatStorage.getCurrentConversationId();
        if (conversationId) {
            // 这里假设 conversationId 是一个有效的 Dify ID
            // 如果应用刚启动，且之前有会话，则加载它
            this.currentConversationId = conversationId; // 确保 ChatManager 实例也拥有此ID
            this.isNewConversationAttempt = false; // 不是新对话尝试
            this.switchToConversation(conversationId);
        } else {
            this.showWelcomeMessage();
            this.isNewConversationAttempt = true; // 没有已存储的ID，下一个将是新对话尝试
        }
    }

    /**
     * 显示欢迎消息
     */
    showWelcomeMessage() {
        const messagesContainer = document.getElementById('messagesContainer');
        const welcomeMessage = document.getElementById('welcomeMessage');
        
        messagesContainer.innerHTML = ''; // 清空消息
        if (welcomeMessage) { // 确保元素存在
            messagesContainer.appendChild(welcomeMessage);
            welcomeMessage.style.display = 'block';
        }
        
        this.currentConversationId = null; // 清除当前会话ID
        chatStorage.setCurrentConversationId(null); // 清除本地存储的当前会话ID
        // this.isNewConversationAttempt = true; // 在 startNewConversation 中明确设置
    }

    /**
     * 开始新对话
     */
    startNewConversation() {
        this.showWelcomeMessage(); // 这会设置 this.currentConversationId = null
        this.clearInput();
        this.isNewConversationAttempt = true; // 标记下一次发送是新对话的开始
        this.updateConversationsList(); // 更新列表以反映没有选中任何会话
    }

    /**
     * 切换到指定会话
     * @param {string} conversationId - 会话ID
     */
    switchToConversation(conversationId) {
        if (this.isLoading) {
            showNotification('请等待当前消息处理完成', 'warning');
            return;
        }
        this.currentConversationId = conversationId;
        chatStorage.setCurrentConversationId(conversationId);
        this.isNewConversationAttempt = false; // 切换到已有会话，不是新对话尝试
        
        const welcomeMessage = document.getElementById('welcomeMessage');
        if (welcomeMessage) welcomeMessage.style.display = 'none';
        
        this.loadConversationMessages(conversationId);
        this.updateConversationsList(); // 高亮选中的会话
        this.clearInput(); // 清空输入框和文件
    }

    /**
     * 加载会话消息
     * @param {string} conversationId - 会话ID
     */
    loadConversationMessages(conversationId) {
        const messages = chatStorage.getConversationMessages(conversationId);
        const messagesContainer = document.getElementById('messagesContainer');
        
        messagesContainer.innerHTML = '';
        
        messages.forEach(message => {
            this.displayMessage(message);
        });
        
        this.scrollToBottom();
    }

    /**
     * 发送消息
     */
      async sendMessage() {
        console.log('sendMessage function called'); // <--- 添加这行
        const messageInput = document.getElementById('messageInput');
        const query = messageInput.value.trim();
        
        if (!query && this.uploadedFiles.length === 0) {
            return;
        }

        if (this.isLoading) {
            showNotification('请等待当前消息发送完成', 'warning');
            return;
        }

        try {
            this.isLoading = true;
            this.updateSendButton();

            const userMessage = {
                id: generateId(), // 本地前端生成的消息ID
                role: 'user',
                content: query,
                files: this.uploadedFiles.map(f => ({ // 确保文件结构符合后端预期
                    id: f.id, // 这是 /api/upload 返回的 upload_file_id
                    name: f.name,
                    type: 'image', // 规范仅支持 image
                    url: f.url, // 可选，用于前端预览
                    preview: f.preview // 可选，用于前端预览
                })),
                timestamp: Math.floor(Date.now() / 1000)
            };
            
            // 如果是新对话尝试，隐藏欢迎消息
            if (this.isNewConversationAttempt || !this.currentConversationId) {
                const welcomeMessage = document.getElementById('welcomeMessage');
                if (welcomeMessage) welcomeMessage.style.display = 'none';
            }
            
            this.displayMessage(userMessage);
            
            // 如果是新对话，暂时不存入 chatStorage，等待 Dify 返回 conversation_id
            // 如果是已有对话，则存入
            if (this.currentConversationId && !this.isNewConversationAttempt) {
                chatStorage.addMessage(this.currentConversationId, userMessage);
            }

            const aiMessagePlaceholder = {
                id: generateId(),
                role: 'assistant',
                content: '',
                timestamp: Math.floor(Date.now() / 1000),
                loading: true
            };

            this.displayMessage(aiMessagePlaceholder);
            this.scrollToBottom();
            
            // 清空输入框和已上传文件列表（因为它们已经包含在userMessage中）
            const originalUploadedFiles = [...this.uploadedFiles]; // 保存副本以备发送
            this.clearInput(); // 这会清空 this.uploadedFiles

            await this.sendToAPI(userMessage, aiMessagePlaceholder, originalUploadedFiles);

        } catch (error) {
            console.error('发送消息失败:', error);
            showNotification('发送消息失败: ' + getErrorMessage(error), 'error');
            // 可以在这里恢复AI消息占位符为错误状态
        } finally {
            this.isLoading = false;
            this.updateSendButton();
        }
    }

    /**
     * 发送消息到API
     * @param {Object} userMessage - 用户消息对象
     * @param {Object} aiMessagePlaceholder - AI消息占位符对象
     * @param {Array} filesToSend - 实际要发送的文件列表 (包含upload_file_id)
     */
    async sendToAPI(userMessage, aiMessagePlaceholder, filesToSend) {
        try {
            const requestData = {
                query: userMessage.content,
                inputs: {}, 
                response_mode: 'streaming',
                user: chatStorage.getUserId(),
                auto_generate_name: true,
                auto_play: (window.voiceManager && typeof window.voiceManager.getTTSEnabled === 'function') ? window.voiceManager.getTTSEnabled() : false
            };

            // 关键：只在不是新对话尝试且 currentConversationId 已有时才发送
            if (this.currentConversationId && !this.isNewConversationAttempt) {
                requestData.conversation_id = this.currentConversationId;
            }
            // 如果 isNewConversationAttempt 为 true，则不发送 conversation_id，Dify会创建新的

            if (filesToSend && filesToSend.length > 0) {
                requestData.files = filesToSend.map(file => ({
                    type: 'image', // 统一按规范使用 image
                    transfer_method: 'local_file',
                    upload_file_id: file.id
                }));
            }

            console.log('发送请求数据到后端 /api/chat/messages:', JSON.stringify(requestData));

            const response = await fetch('/api/chat/messages', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(requestData)
            });

            if (!response.ok) {
                const errorData = await response.json().catch(() => ({ message: response.statusText, code: 'unknown_error' }));
                console.error('后端API响应错误:', response.status, errorData);
                throw new Error(`HTTP ${response.status}: ${errorData.message || response.statusText} (Code: ${errorData.code})`);
            }
            
            // 将 userMessage (包含初始query) 传递给 handleStreamResponse，用于创建会话名称
            await this.handleStreamResponse(response, aiMessagePlaceholder, userMessage);

        } catch (error) {
            console.error('API请求失败:', error);
            aiMessagePlaceholder.content = `抱歉，与服务器通信失败: ${getErrorMessage(error)}`;
            aiMessagePlaceholder.error = true;
            aiMessagePlaceholder.loading = false;
            this.updateMessage(aiMessagePlaceholder);
            
            // 如果是新对话失败，没有 conversation_id 可用
            // 如果是旧对话，可以用 this.currentConversationId 更新存储
            if (this.currentConversationId && !this.isNewConversationAttempt) {
                chatStorage.updateMessage(this.currentConversationId, aiMessagePlaceholder.id, aiMessagePlaceholder);
            }
        }
    }

    /**
     * 处理流式响应
     * @param {Response} response - 响应对象
     * @param {Object} aiMessage - AI消息对象
     * @param {Object} userMessage - 对应的用户消息，用于提取会话名等
     */
    async handleStreamResponse(response, aiMessage, userMessage) {
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let firstEventProcessed = false; // 用于确保只在第一次事件时处理会话ID

        // 存储用户消息和AI占位符，如果这是一个新会话，ID将在第一个事件后确定
        let tempLocalConversationIdForStorage = this.currentConversationId;

        if (this.isNewConversationAttempt && !this.currentConversationId) {
            // 对于全新的对话，我们还没有Dify的ID，用户消息和AI消息暂时不存入特定ID的对话记录
            // 或者我们可以用一个临时的本地ID来聚合它们，直到Dify ID返回
            // 为了简单起见，我们等待Dify ID返回后再统一处理存储
        } else if (this.currentConversationId) {
             // 对于已有对话，AI消息占位符可以先存入
            chatStorage.addMessage(this.currentConversationId, aiMessage);
        }


        try {
            while (true) {
                const { done, value } = await reader.read();
                if (done) {
                    // 流结束时，如果buffer中还有未处理的SSE事件行，处理它
                    if (buffer.trim().startsWith('data: ')) {
                        const data = buffer.slice(6).trim();
                        if (data && data !== '[DONE]') {
                            try {
                                const event = JSON.parse(data);
                                console.log('收到SSE事件 (on done):', event);
                                await this.handleStreamEvent(event, aiMessage, userMessage, tempLocalConversationIdForStorage, firstEventProcessed);
                                if (event.conversation_id && !firstEventProcessed && this.isNewConversationAttempt) {
                                     tempLocalConversationIdForStorage = event.conversation_id; // 更新临时ID为Dify ID
                                     firstEventProcessed = true; // 标记已处理过第一个事件中的conversation_id
                                }
                            } catch (e) {
                                console.warn('解析SSE数据失败 (on done):', e, data);
                            }
                        }
                    }
                    break;
                }
                
                buffer += decoder.decode(value, { stream: true });
                const lines = buffer.split('\n'); // Dify SSE 使用 \n 分隔
                buffer = lines.pop() || ''; // 保留不完整的行
                
                for (const line of lines) {
                    if (line.trim().startsWith('data: ')) {
                        const data = line.slice(6).trim(); // 去掉 "data: " 前缀和可能的尾部空格
                        if (data === '' || data === '[DONE]') continue; // 忽略空数据或结束标记
                        
                        try {
                            const event = JSON.parse(data);
                            console.log('收到SSE事件:', event);
                            // 在 handleStreamEvent 中处理 conversation_id 的设置
                            await this.handleStreamEvent(event, aiMessage, userMessage, tempLocalConversationIdForStorage, firstEventProcessed);
                            if (event.conversation_id && !firstEventProcessed && this.isNewConversationAttempt) {
                                tempLocalConversationIdForStorage = event.conversation_id; // 更新临时ID为Dify ID
                                firstEventProcessed = true; // 标记已处理过第一个事件中的conversation_id
                            }

                        } catch (e) {
                            console.warn('解析SSE数据失败:', e, data);
                        }
                    } else if (line.trim()) {
                        console.log('收到非SSE数据行:', line); // 记录非标准SSE行
                    }
                }
            }
        } finally {
            reader.releaseLock();
            // 确保在流结束后，如果AI消息有内容，即使没有message_end也保存
            if (aiMessage.content && this.currentConversationId) {
                 // 如果是新对话，this.currentConversationId此时应该已经被设置了
                chatStorage.updateMessage(this.currentConversationId, aiMessage.id, aiMessage);
            }
            console.log('SSE流处理结束');
        }
    }

    /**
     * 处理流式事件 - 支持Agent类型应用
     * @param {Object} event - 事件对象
     * @param {Object} aiMessage - AI消息对象
     * @param {Object} userMessage - 对应的用户消息
     * @param {string} currentStorageConversationId - 当前用于存储的会话ID (可能是临时的或已确认的Dify ID)
     * @param {boolean} firstEventProcessedFlag - 引用，标记是否已处理过第一个含conversation_id的事件
     */
    async handleStreamEvent(event, aiMessage, userMessage, currentStorageConversationId, firstEventProcessedFlag) {
        // 核心逻辑：处理 Dify 返回的 conversation_id
        if (event.conversation_id && this.isNewConversationAttempt && !this.currentConversationId) {
            console.log(`[ChatManager] handleStreamEvent - Dify返回新的会话ID: ${event.conversation_id}`);
            this.currentConversationId = event.conversation_id;
            this.isNewConversationAttempt = false; // 新对话尝试成功，已获取Dify ID
            chatStorage.setCurrentConversationId(this.currentConversationId);

            const conversationName = userMessage.content.substring(0, 30) || '新对话';
            const newConversationData = {
                id: this.currentConversationId,
                name: conversationName,
                created_at: Math.floor(Date.now() / 1000),
                updated_at: Math.floor(Date.now() / 1000)
            };
            console.log('[ChatManager] handleStreamEvent - Calling chatStorage.addConversation with:', newConversationData);
            chatStorage.addConversation(newConversationData);
            
            // 将用户消息和AI占位符消息存入这个新的 Dify conversation_id
            console.log(`[ChatManager] handleStreamEvent - Adding userMessage and aiMessage to new conversation ${this.currentConversationId}`);
            chatStorage.addMessage(this.currentConversationId, userMessage);
            chatStorage.addMessage(this.currentConversationId, aiMessage); // aiMessage此时通常还是空的或loading

            this.updateConversationsList(); // 更新侧边栏列表并高亮新会话
        }
        
        // 更新 currentStorageConversationId，如果它之前是临时的
        if (this.currentConversationId && currentStorageConversationId !== this.currentConversationId) {
            currentStorageConversationId = this.currentConversationId;
        }


        switch (event.event) {
            case 'agent_message':
            case 'message':
                aiMessage.content += event.answer || '';
                aiMessage.loading = false; // 收到内容，不再是初始loading状态
                this.updateMessage(aiMessage);
                this.scrollToBottom();
                // 实时更新存储中的AI消息 (如果会话ID已知)
                if (currentStorageConversationId) {
                    chatStorage.updateMessage(currentStorageConversationId, aiMessage.id, aiMessage);
                }
                break;
            
            case 'tts_message':
                // 转发TTS分片给 VoiceManager
                if (window.voiceManager && typeof window.voiceManager.handleTTSMessage === 'function') {
                    window.voiceManager.handleTTSMessage(event);
                }
                break;
            case 'tts_message_end':
                // TTS 分片结束，通知 VoiceManager 进行播放或收尾
                if (window.voiceManager && typeof window.voiceManager.handleTTSMessageEnd === 'function') {
                    window.voiceManager.handleTTSMessageEnd();
                }
                break;
            case 'message_end':
                aiMessage.loading = false;
                aiMessage.message_id = event.message_id; // Dify 返回的message_id
                // event.conversation_id 应该在上面已经处理过了
                if (event.conversation_id && !this.currentConversationId) {
                     // 以防万一，如果上面没处理到，这里再处理一次
                    this.currentConversationId = event.conversation_id;
                    chatStorage.setCurrentConversationId(this.currentConversationId);
                    if (this.isNewConversationAttempt) {
                         this.isNewConversationAttempt = false;
                         // ... (可能需要再次检查是否要创建会话记录)
                    }
                }

                this.updateMessage(aiMessage);
                // TTS: 触发播放
                if (window.voiceManager && typeof window.voiceManager.handleTTSMessageEnd === 'function') {
                    window.voiceManager.handleTTSMessageEnd();
                }
                // 如果当前会话ID已知，保存AI消息
                if (this.currentConversationId) {
                    chatStorage.updateMessage(this.currentConversationId, aiMessage.id, aiMessage);
                }

                this.scrollToBottom();
                break;
                
            case 'agent_thought':
                console.log('Agent思考:', event); // 记录完整的思考事件
                // 可以在UI上显示思考过程，如果需要
                break;
                
            case 'error':
                aiMessage.content = '抱歉，发生了错误: ' + (event.message || '未知错误');
                aiMessage.error = true;
                aiMessage.loading = false;
                this.updateMessage(aiMessage);
                if (currentStorageConversationId) {
                    chatStorage.updateMessage(currentStorageConversationId, aiMessage.id, aiMessage);
                }
                break;
                
            case 'message_file':
                if (event.type === 'image' && event.url) {
                    aiMessage.files = aiMessage.files || [];
                    // 避免重复添加相同文件
                    if (!aiMessage.files.find(f => f.id === event.id || f.url === event.url)) {
                        aiMessage.files.push({
                            id: event.id, // Dify file ID
                            type: event.type,
                            url: event.url,
                            belongs_to: event.belongs_to // 'assistant' or 'user'
                        });
                    }
                    this.updateMessage(aiMessage); // 更新消息以显示图片
                }
                // 新增: 处理音频文件
                if (event.type === 'audio' && event.url) {
                    aiMessage.files = aiMessage.files || [];
                    if (!aiMessage.files.find(f => f.id === event.id || f.url === event.url)) {
                        aiMessage.files.push({
                            id: event.id,
                            type: event.type,
                            url: event.url,
                            name: event.name || '语音回复',
                            belongs_to: event.belongs_to
                        });
                    }
                    this.updateMessage(aiMessage);
                }
                if (currentStorageConversationId) {
                    chatStorage.updateMessage(currentStorageConversationId, aiMessage.id, aiMessage);
                }
                break;
            
            case 'ping':
                // console.log('Dify ping event received');
                break;

            default:
                console.warn('未处理的SSE事件类型:', event.event, event);
        }
    }

    /**
     * 显示消息
     * @param {Object} message - 消息对象
     */
    displayMessage(message) {
        const messagesContainer = document.getElementById('messagesContainer');
        const messageElement = this.createMessageElement(message);
        messagesContainer.appendChild(messageElement);
    }

    /**
     * 创建消息元素
     * @param {Object} message - 消息对象
     * @returns {HTMLElement} 消息元素
     */
    createMessageElement(message) {
        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${message.role}`;
        messageDiv.dataset.messageId = message.id;

        const avatar = document.createElement('div');
        avatar.className = 'message-avatar';
        avatar.textContent = message.role === 'user' ? '👤' : '🤖';

        const contentDiv = document.createElement('div');
        contentDiv.className = 'message-content';

        const bubble = document.createElement('div');
        bubble.className = 'message-bubble';

        if (message.loading) {
            bubble.innerHTML = `
                <div class="typing-indicator">
                    <div class="typing-dot"></div>
                    <div class="typing-dot"></div>
                    <div class="typing-dot"></div>
                </div>
                <span>正在思考...</span>
            `;
        } else {
            // 使用 Markdown 渲染
            bubble.innerHTML = renderMarkdown(message.content || '');
            
            // 为AI消息添加播放按钮
            if (message.role === 'assistant' && message.content && message.content.trim() !== '') {
                this.addPlayButtonToMessageBubble(bubble, message);
            }
        }

        // 添加文件显示
        if (message.files && message.files.length > 0) {
            message.files.forEach(file => {
                // 统一将 Dify 返回的绝对URL规范为本服务的 /files 代理路径
                if (file.url && file.url.includes('/files/')) {
                    try {
                        const u = new URL(file.url, window.location.origin);
                        const idx = u.pathname.indexOf('/files/');
                        if (idx >= 0) {
                            file.url = u.pathname.substring(idx) + (u.search || '');
                        }
                    } catch (e) {
                        // ignore URL parse error, keep original
                    }
                }

                if (file.type === 'image' || file.url) {
                    const img = document.createElement('img');
                    img.src = file.url || file.preview;
                    img.className = 'message-image';
                    img.alt = file.name || '图片';
                    img.onclick = () => this.showImageModal(img.src);
                    bubble.appendChild(img);
                }
                // 新增: 展示音频播放器
                if (file.type === 'audio' && file.url) {
                    const audio = document.createElement('audio');
                    audio.controls = true;
                    audio.preload = 'none';
                    audio.src = file.url;
                    audio.style.marginTop = '8px';
                    bubble.appendChild(audio);
                }
            });
        }

        const timeDiv = document.createElement('div');
        timeDiv.className = 'message-time';
        timeDiv.textContent = formatTime(message.timestamp);

        contentDiv.appendChild(bubble);
        contentDiv.appendChild(timeDiv);

        messageDiv.appendChild(avatar);
        messageDiv.appendChild(contentDiv);

        return messageDiv;
    }

    /**
     * 为消息气泡添加播放按钮
     * @param {HTMLElement} bubble - 消息气泡元素
     * @param {Object} message - 消息对象
     */
    addPlayButtonToMessageBubble(bubble, message) {
        const playButton = document.createElement('button');
        playButton.className = 'message-play-btn';
        playButton.innerHTML = '▶️';
        playButton.title = '播放语音';
        playButton.onclick = async (e) => {
            e.stopPropagation();
            
            // 更新按钮状态
            playButton.innerHTML = '⏸️';
            playButton.disabled = true;
            playButton.title = '正在播放...';
            
            try {
                if (window.voiceManager) {
                    await window.voiceManager.playTextAudio(message.content, message.id);
                }
            } catch (error) {
                console.error('播放失败:', error);
            } finally {
                // 恢复按钮状态
                playButton.innerHTML = '▶️';
                playButton.disabled = false;
                playButton.title = '播放语音';
            }
        };
        
        bubble.appendChild(playButton);
    }

    /**
     * 更新消息
     * @param {Object} message - 消息对象
     */
    updateMessage(message) {
        const messageElement = document.querySelector(`[data-message-id="${message.id}"]`);
        if (messageElement) {
            const bubble = messageElement.querySelector('.message-bubble');
            
            if (message.loading) {
                bubble.innerHTML = `
                    <div class="typing-indicator">
                        <div class="typing-dot"></div>
                        <div class="typing-dot"></div>
                        <div class="typing-dot"></div>
                    </div>
                    <span>正在思考...</span>
                `;
            } else {
                // 使用 Markdown 渲染
                bubble.innerHTML = renderMarkdown(message.content || '');
                
                // 为AI消息添加播放按钮
                if (message.role === 'assistant' && message.content && message.content.trim() !== '') {
                    this.addPlayButtonToMessageBubble(bubble, message);
                }
                
                // 添加文件显示
                if (message.files && message.files.length > 0) {
                    message.files.forEach(file => {
                        if (file.type === 'image' || file.url) {
                            const img = document.createElement('img');
                            img.src = file.url || file.preview;
                            img.className = 'message-image';
                            img.alt = file.name || '图片';
                            img.onclick = () => this.showImageModal(img.src);
                            bubble.appendChild(img);
                        }
                    });
                }
            }
        }
    }

    /**
     * 处理文件上传
     * @param {File} file - 文件对象
     */
    async handleFileUpload(file) {
        if (!file) return;

        // 验证文件类型
        if (!isFileTypeSupported(file)) {
            showNotification('不支持的文件类型', 'error');
            return;
        }

        // 验证文件大小
        if (!isFileSizeValid(file)) {
            const maxSize = file.type.startsWith('image/') ? '10MB' : '15MB';
            showNotification(`文件大小不能超过${maxSize}`, 'error');
            return;
        }

        try {
            // 显示上传进度
            showNotification('正在上传文件...', 'info');

            // 创建预览
            if (file.type.startsWith('image/')) {
                const preview = await createImagePreview(file);
                
                // 上传到服务器
                const formData = new FormData();
                formData.append('file', file);
                formData.append('user', chatStorage.getUserId());

                const response = await fetch('/api/upload', {
                    method: 'POST',
                    body: formData
                });

                if (!response.ok) {
                    throw new Error('上传失败');
                }

                const result = await response.json();
                
                // 保存文件信息
                const fileInfo = {
                    id: result.data.id,
                    name: file.name,
                    size: file.size,
                    type: 'image', // 规范要求，仅支持 image
                    preview: preview,
                    url: result.data.url || preview
                };

                this.uploadedFiles = [fileInfo]; // 目前只支持单文件
                this.showFilePreview(fileInfo);
                
                showNotification('文件上传成功', 'success');
            }

        } catch (error) {
            console.error('文件上传失败:', error);
            showNotification('文件上传失败: ' + getErrorMessage(error), 'error');
        }

        // 清空文件输入
        document.getElementById('fileInput').value = '';
    }

    /**
     * 显示文件预览
     * @param {Object} fileInfo - 文件信息
     */
    showFilePreview(fileInfo) {
        const filePreview = document.getElementById('filePreview');
        const fileThumbnail = document.getElementById('fileThumbnail');
        const fileName = document.getElementById('fileName');
        const fileSize = document.getElementById('fileSize');

        fileThumbnail.src = fileInfo.preview;
        fileName.textContent = fileInfo.name;
        fileSize.textContent = formatFileSize(fileInfo.size);

        filePreview.style.display = 'block';
    }

    /**
     * 移除上传的文件
     */
    removeUploadedFile() {
        this.uploadedFiles = [];
        document.getElementById('filePreview').style.display = 'none';
    }

    /**
     * 显示语音模态框
     */
    showVoiceModal() {
        document.getElementById('voiceModal').style.display = 'flex';
    }

    /**
     * 隐藏语音模态框
     */
    hideVoiceModal() {
        document.getElementById('voiceModal').style.display = 'none';
        if (this.isRecording) {
            this.cancelRecording();
        }
    }

    /**
     * 开始录音
     */
    async startRecording() {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            
            this.mediaRecorder = new MediaRecorder(stream);
            this.audioChunks = [];
            this.isRecording = true;

            this.mediaRecorder.ondataavailable = (event) => {
                this.audioChunks.push(event.data);
            };

            this.mediaRecorder.onstop = () => {
                this.processRecording();
            };

            this.mediaRecorder.start();

            // 更新UI
            document.getElementById('startRecording').style.display = 'none';
            document.getElementById('stopRecording').style.display = 'inline-block';
            document.getElementById('voiceStatus').textContent = '正在录音...';
            document.querySelector('.voice-circle').classList.add('recording');

        } catch (error) {
            console.error('录音失败:', error);
            showNotification('无法访问麦克风，请检查权限设置', 'error');
        }
    }

    /**
     * 停止录音
     */
    stopRecording() {
        if (this.mediaRecorder && this.isRecording) {
            this.mediaRecorder.stop();
            this.mediaRecorder.stream.getTracks().forEach(track => track.stop());
            this.isRecording = false;

            // 更新UI
            document.getElementById('startRecording').style.display = 'inline-block';
            document.getElementById('stopRecording').style.display = 'none';
            document.getElementById('voiceStatus').textContent = '正在处理录音...';
            document.querySelector('.voice-circle').classList.remove('recording');
        }
    }

    /**
     * 取消录音
     */
    cancelRecording() {
        if (this.mediaRecorder && this.isRecording) {
            this.mediaRecorder.stop();
            this.mediaRecorder.stream.getTracks().forEach(track => track.stop());
            this.isRecording = false;
        }

        this.audioChunks = [];
        this.hideVoiceModal();
    }

    /**
     * 处理录音
     */
    async processRecording() {
        try {
            const audioBlob = new Blob(this.audioChunks, { type: 'audio/wav' });
            
            // 上传音频并转换为文字
            const formData = new FormData();
            formData.append('audio', audioBlob, 'recording.wav');
            formData.append('user', chatStorage.getUserId());

            const response = await fetch('/api/upload/audio', {
                method: 'POST',
                body: formData
            });

            if (!response.ok) {
                throw new Error('语音处理失败');
            }

            const result = await response.json();
            
            // 将转换的文字填入输入框
            const messageInput = document.getElementById('messageInput');
            messageInput.value = result.text;
            this.adjustTextareaHeight(messageInput);
            this.updateSendButton();

            this.hideVoiceModal();
            showNotification('语音转换成功', 'success');

        } catch (error) {
            console.error('语音处理失败:', error);
            showNotification('语音处理失败: ' + getErrorMessage(error), 'error');
            this.hideVoiceModal();
        }
    }

    /**
     * 加载会话列表
     */
    loadConversationsList() {
        console.log('[ChatManager] loadConversationsList - Calling chatStorage.getConversations()');
        const conversations = chatStorage.getConversations();
        console.log('[ChatManager] loadConversationsList - Conversations from storage:', conversations);
        this.renderConversationsList(conversations);
    }

    /**
     * 更新会话列表
     */
    updateConversationsList() {
        console.log('[ChatManager] updateConversationsList - Called');
        this.loadConversationsList();
    }

    /**
     * 渲染会话列表
     * @param {Array} conversations - 会话列表
     */
    renderConversationsList(conversations) {
        const conversationsList = document.getElementById('conversationsList');
        conversationsList.innerHTML = '';

        conversations.forEach(conversation => {
            const item = this.createConversationItem(conversation);
            conversationsList.appendChild(item);
        });
    }

    /**
     * 创建会话项元素
     * @param {Object} conversation - 会话对象
     * @returns {HTMLElement} 会话项元素
     */
    createConversationItem(conversation) {
        const item = document.createElement('div');
        item.className = 'conversation-item';
        item.dataset.conversationId = conversation.id;
        
        if (conversation.id === this.currentConversationId) {
            item.classList.add('active');
        }

        item.innerHTML = `
            <div class="conversation-title">${escapeHtml(conversation.name)}</div>
            <div class="conversation-actions">
                <button class="conversation-action" title="重命名" onclick="chatManager.renameConversation('${conversation.id}')">
                    <svg width="12" height="12" viewBox="0 0 16 16" fill="none">
                        <path d="M12.146 1.854a.5.5 0 0 1 .708 0l1.292 1.292a.5.5 0 0 1 0 .708L6.5 11.5H4v-2.5l7.646-7.646z" stroke="currentColor" stroke-width="1"/>
                    </svg>
                </button>
                <button class="conversation-action" title="删除" onclick="chatManager.deleteConversation('${conversation.id}')">
                    <svg width="12" height="12" viewBox="0 0 16 16" fill="none">
                        <path d="M6.5 1h3a.5.5 0 0 1 .5.5v1H6v-1a.5.5 0 0 1 .5-.5zM11 2.5v-1A1.5 1.5 0 0 0 9.5 0h-3A1.5 1.5 0 0 0 5 1.5v1H2.5a.5.5 0 0 0 0 1h.5v9a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2v-9h.5a.5.5 0 0 0 0-1H11z" stroke="currentColor" stroke-width="1"/>
                    </svg>
                </button>
            </div>
        `;

        // 点击切换会话
        item.addEventListener('click', (e) => {
            if (!e.target.closest('.conversation-actions')) {
                this.switchToConversation(conversation.id);
            }
        });

        return item;
    }

    /**
     * 重命名会话
     * @param {string} conversationId - 会话ID
     */
    renameConversation(conversationId) {
        const conversation = chatStorage.getConversations().find(c => c.id === conversationId);
        if (!conversation) return;

        const newName = prompt('请输入新的会话名称:', conversation.name);
        if (newName && newName.trim() && newName.trim() !== conversation.name) {
            chatStorage.updateConversation(conversationId, { name: newName.trim() });
            this.updateConversationsList();
            showNotification('会话重命名成功', 'success');
        }
    }

    /**
     * 删除会话
     * @param {string} conversationId - 会话ID
     */
    deleteConversation(conversationId) {
        if (confirm('确定要删除这个会话吗？此操作无法撤销。')) {
            chatStorage.deleteConversation(conversationId);
            
            if (conversationId === this.currentConversationId) {
                this.startNewConversation();
            }
            
            this.updateConversationsList();
            showNotification('会话已删除', 'success');
        }
    }

    /**
     * 调整文本框高度
     * @param {HTMLTextAreaElement} textarea - 文本框元素
     */
    adjustTextareaHeight(textarea) {
        textarea.style.height = 'auto';
        textarea.style.height = Math.min(textarea.scrollHeight, 120) + 'px';
    }

    /**
     * 更新发送按钮状态
     */
    updateSendButton() {
        const sendBtn = document.getElementById('sendBtn');
        const messageInput = document.getElementById('messageInput');
        const hasText = messageInput.value.trim().length > 0;
        const hasFiles = this.uploadedFiles.length > 0;
        
        sendBtn.disabled = this.isLoading || (!hasText && !hasFiles);
    }

    /**
     * 清空输入
     */
    clearInput() {
        const messageInput = document.getElementById('messageInput');
        messageInput.value = '';
        this.adjustTextareaHeight(messageInput);
        this.removeUploadedFile();
        this.updateSendButton();
    }

    /**
     * 滚动到底部
     */
    scrollToBottom() {
        const messagesContainer = document.getElementById('messagesContainer');
        scrollToBottom(messagesContainer);
    }

    /**
     * 切换侧边栏
     */
    toggleSidebar() {
        const sidebar = document.getElementById('sidebar');
        sidebar.classList.toggle('open');
    }

    /**
     * 显示图片模态框
     * @param {string} src - 图片地址
     */
    showImageModal(src) {
        // 创建图片模态框
        const modal = document.createElement('div');
        modal.className = 'modal';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 90vw; max-height: 90vh;">
                <div class="modal-header">
                    <h3>图片预览</h3>
                    <button class="modal-close">&times;</button>
                </div>
                <div class="modal-body" style="text-align: center;">
                    <img src="${src}" style="max-width: 100%; max-height: 70vh; object-fit: contain;">
                </div>
            </div>
        `;

        document.body.appendChild(modal);

        // 绑定关闭事件
        modal.querySelector('.modal-close').onclick = () => {
            document.body.removeChild(modal);
        };

        modal.onclick = (e) => {if (e.target === modal) {
                document.body.removeChild(modal);
            }
        };
    }
}

// 创建全局聊天管理器实例
window.chatManager = new ChatManager();
