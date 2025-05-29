// 本地存储管理类

class ChatStorage {
    constructor() {
        this.STORAGE_KEYS = {
            USER_ID: 'dify_chat_user_id',
            CONVERSATIONS: 'dify_chat_conversations',
            CURRENT_CONVERSATION: 'dify_chat_current_conversation',
            SETTINGS: 'dify_chat_settings',
            MESSAGES: 'dify_chat_messages_'
        };
        
        // 初始化用户ID
        this.initUserId();
        
        // 初始化设置
        this.initSettings();
    }

    /**
     * 初始化用户ID
     */
    initUserId() {
        let userId = this.getUserId();
        if (!userId) {
            userId = generateUserId();
            this.setUserId(userId);
        }
    }

    /**
     * 初始化默认设置
     */
    initSettings() {
        const defaultSettings = {
            theme: 'light',
            autoScroll: true,
            showTimestamp: true,
            enableNotifications: true,
            maxConversations: 50,
            maxMessagesPerConversation: 1000
        };
        
        const currentSettings = this.getSettings();
        if (!currentSettings) {
            this.setSettings(defaultSettings);
        } else {
            // 合并新的默认设置
            this.setSettings({ ...defaultSettings, ...currentSettings });
        }
    }

    /**
     * 获取用户ID
     * @returns {string|null} 用户ID
     */
    getUserId() {
        return localStorage.getItem(this.STORAGE_KEYS.USER_ID);
    }

    /**
     * 设置用户ID
     * @param {string} userId - 用户ID
     */
    setUserId(userId) {
        localStorage.setItem(this.STORAGE_KEYS.USER_ID, userId);
    }

    /**
     * 获取所有会话
     * @returns {Array} 会话列表
     */
    getConversations() {
        try {
            const conversationsJSON = localStorage.getItem(this.STORAGE_KEYS.CONVERSATIONS);
            console.log('[ChatStorage] getConversations - JSON from localStorage:', conversationsJSON);
            const conversations = conversationsJSON ? JSON.parse(conversationsJSON) : [];
            console.log('[ChatStorage] getConversations - Parsed conversations:', conversations);
            return conversations;
        } catch (error) {
            console.error('[ChatStorage] 获取会话列表失败:', error);
            return [];
        }
    }

    /**
     * 保存会话列表
     * @param {Array} conversations - 会话列表
     */
    setConversations(conversations) {
        try {
            console.log('[ChatStorage] setConversations - Attempting to save:', conversations);
            const settings = this.getSettings();
            const maxConversations = settings.maxConversations || 50;
            let conversationsToSave = [...conversations]; // Create a copy to avoid modifying the input array directly

            if (conversationsToSave.length > maxConversations) {
                console.warn(`[ChatStorage] 会话数量 (${conversationsToSave.length}) 超出限制 (${maxConversations})，将进行清理。`);
                const toDelete = conversationsToSave.slice(0, conversationsToSave.length - maxConversations);
                toDelete.forEach(conv => {
                    console.log('[ChatStorage] Cleaning up messages for old conversation:', conv.id);
                    this.deleteConversationMessages(conv.id);
                });
                conversationsToSave = conversationsToSave.slice(-maxConversations);
                console.log('[ChatStorage] Cleaned conversations to save:', conversationsToSave);
            }
            
            localStorage.setItem(this.STORAGE_KEYS.CONVERSATIONS, JSON.stringify(conversationsToSave));
            console.log('[ChatStorage] setConversations - Successfully saved to localStorage.');
        } catch (error) {
            console.error('[ChatStorage] 保存会话列表失败:', error);
        }
    }

    /**
     * 添加新会话
     * @param {Object} conversation - 会话对象
     */
    addConversation(conversation) {
        const conversations = this.getConversations();
        
        // 检查是否已存在
        const existingIndex = conversations.findIndex(c => c.id === conversation.id);
        if (existingIndex !== -1) {
            // 更新现有会话
            conversations[existingIndex] = { ...conversations[existingIndex], ...conversation };
        } else {
            // 添加新会话
            conversations.unshift(conversation);
        }
        
        this.setConversations(conversations);
    }

    /**
     * 更新会话
     * @param {string} conversationId - 会话ID
     * @param {Object} updates - 更新内容
     */
    updateConversation(conversationId, updates) {
        const conversations = this.getConversations();
        const index = conversations.findIndex(c => c.id === conversationId);
        
        if (index !== -1) {
            conversations[index] = { ...conversations[index], ...updates };
            this.setConversations(conversations);
        }
    }

    /**
     * 删除会话
     * @param {string} conversationId - 会话ID
     */
    deleteConversation(conversationId) {
        const conversations = this.getConversations();
        const filteredConversations = conversations.filter(c => c.id !== conversationId);
        this.setConversations(filteredConversations);
        
        // 删除会话消息
        this.deleteConversationMessages(conversationId);
        
        // 如果删除的是当前会话，清除当前会话
        if (this.getCurrentConversationId() === conversationId) {
            this.setCurrentConversationId(null);
        }
    }

    /**
     * 获取当前会话ID
     * @returns {string|null} 当前会话ID
     */
    getCurrentConversationId() {
        return localStorage.getItem(this.STORAGE_KEYS.CURRENT_CONVERSATION);
    }

    /**
     * 设置当前会话ID
     * @param {string|null} conversationId - 会话ID
     */
    setCurrentConversationId(conversationId) {
        if (conversationId) {
            localStorage.setItem(this.STORAGE_KEYS.CURRENT_CONVERSATION, conversationId);
        } else {
            localStorage.removeItem(this.STORAGE_KEYS.CURRENT_CONVERSATION);
        }
    }

    /**
     * 获取会话消息
     * @param {string} conversationId - 会话ID
     * @returns {Array} 消息列表
     */
    getConversationMessages(conversationId) {
        try {
            const messages = localStorage.getItem(this.STORAGE_KEYS.MESSAGES + conversationId);
            return messages ? JSON.parse(messages) : [];
        } catch (error) {
            console.error('获取会话消息失败:', error);
            return [];
        }
    }

    /**
     * 保存会话消息
     * @param {string} conversationId - 会话ID
     * @param {Array} messages - 消息列表
     */
    setConversationMessages(conversationId, messages) {
        try {
            // 限制消息数量
            const settings = this.getSettings();
            const maxMessages = settings.maxMessagesPerConversation || 1000;
            
            if (messages.length > maxMessages) {
                messages = messages.slice(-maxMessages);
            }
            
            localStorage.setItem(this.STORAGE_KEYS.MESSAGES + conversationId, JSON.stringify(messages));
        } catch (error) {
            console.error('保存会话消息失败:', error);
        }
    }

    /**
     * 添加消息到会话
     * @param {string} conversationId - 会话ID
     * @param {Object} message - 消息对象
     */
    addMessage(conversationId, message) {
        const messages = this.getConversationMessages(conversationId);
        messages.push(message);
        this.setConversationMessages(conversationId, messages);
        
        // 更新会话的最后消息时间
        this.updateConversation(conversationId, {
            updated_at: Math.floor(Date.now() / 1000),
            last_message: message.content || message.query || ''
        });
    }

    /**
     * 更新消息
     * @param {string} conversationId - 会话ID
     * @param {string} messageId - 消息ID
     * @param {Object} updates - 更新内容
     */
    updateMessage(conversationId, messageId, updates) {
        const messages = this.getConversationMessages(conversationId);
        const index = messages.findIndex(m => m.id === messageId);
        
        if (index !== -1) {
            messages[index] = { ...messages[index], ...updates };
            this.setConversationMessages(conversationId, messages);
        }
    }

    /**
     * 删除会话的所有消息
     * @param {string} conversationId - 会话ID
     */
    deleteConversationMessages(conversationId) {
        localStorage.removeItem(this.STORAGE_KEYS.MESSAGES + conversationId);
    }

    /**
     * 获取设置
     * @returns {Object} 设置对象
     */
    getSettings() {
        try {
            const settings = localStorage.getItem(this.STORAGE_KEYS.SETTINGS);
            return settings ? JSON.parse(settings) : null;
        } catch (error) {
            console.error('获取设置失败:', error);
            return null;
        }
    }

    /**
     * 保存设置
     * @param {Object} settings - 设置对象
     */
    setSettings(settings) {
        try {
            localStorage.setItem(this.STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
        } catch (error) {
            console.error('保存设置失败:', error);
        }
    }

    /**
     * 更新设置
     * @param {Object} updates - 更新内容
     */
    updateSettings(updates) {
        const currentSettings = this.getSettings() || {};
        this.setSettings({ ...currentSettings, ...updates });
    }

    /**
     * 清除所有数据
     */
    clearAll() {
        Object.values(this.STORAGE_KEYS).forEach(key => {
            if (key === this.STORAGE_KEYS.MESSAGES) {
                // 清除所有消息存储
                const keys = Object.keys(localStorage);
                keys.forEach(k => {
                    if (k.startsWith(key)) {
                        localStorage.removeItem(k);
                    }
                });
            } else {
                localStorage.removeItem(key);
            }
        });
        
        // 重新初始化
        this.initUserId();
        this.initSettings();
    }

    /**
     * 导出数据
     * @returns {Object} 导出的数据
     */
    exportData() {
        const data = {
            userId: this.getUserId(),
            conversations: this.getConversations(),
            settings: this.getSettings(),
            messages: {}
        };
        
        // 导出所有会话的消息
        data.conversations.forEach(conv => {
            data.messages[conv.id] = this.getConversationMessages(conv.id);
        });
        
        return data;
    }

    /**
     * 导入数据
     * @param {Object} data - 要导入的数据
     */
    importData(data) {
        try {
            if (data.userId) {
                this.setUserId(data.userId);
            }
            
            if (data.conversations) {
                this.setConversations(data.conversations);
            }
            
            if (data.settings) {
                this.setSettings(data.settings);
            }
            
            if (data.messages) {
                Object.keys(data.messages).forEach(conversationId => {
                    this.setConversationMessages(conversationId, data.messages[conversationId]);
                });
            }
            
            return true;
        } catch (error) {
            console.error('导入数据失败:', error);
            return false;
        }
    }

    /**
     * 获取存储使用情况
     * @returns {Object} 存储使用情况
     */
    getStorageUsage() {
        let totalSize = 0;
        let itemCount = 0;
        
        for (let key in localStorage) {
            if (localStorage.hasOwnProperty(key)) {
                const value = localStorage.getItem(key);
                totalSize += key.length + (value ? value.length : 0);
                itemCount++;
            }
        }
        
        return {
            totalSize,
            itemCount,
            totalSizeFormatted: formatFileSize(totalSize * 2), // 大概估算，每个字符2字节
            quota: this.getStorageQuota()
        };
    }

    /**
     * 获取存储配额
     * @returns {Object} 存储配额信息
     */
    getStorageQuota() {
        if ('storage' in navigator && 'estimate' in navigator.storage) {
            return navigator.storage.estimate().then(estimate => ({
                quota: estimate.quota,
                usage: estimate.usage,
                quotaFormatted: formatFileSize(estimate.quota),
                usageFormatted: formatFileSize(estimate.usage)
            }));
        }
        
        return Promise.resolve({
            quota: 5 * 1024 * 1024, // 默认5MB估算
            usage: 0,
            quotaFormatted: '5 MB',
            usageFormatted: '0 B'
        });
    }

    /**
     * 清理旧数据
     * @param {number} daysOld - 清理多少天前的数据
     */
    cleanupOldData(daysOld = 30) {
        const cutoffTime = Math.floor(Date.now() / 1000) - (daysOld * 24 * 60 * 60);
        const conversations = this.getConversations();
        
        const toDelete = conversations.filter(conv => 
            conv.updated_at && conv.updated_at < cutoffTime
        );
        
        toDelete.forEach(conv => {
            this.deleteConversation(conv.id);
        });
        
        return toDelete.length;
    }
}

// 创建全局存储实例
const chatStorage = new ChatStorage();

// 导出存储实例
if (typeof module !== 'undefined' && module.exports) {
    module.exports = ChatStorage;
}
