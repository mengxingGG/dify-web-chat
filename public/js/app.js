// 主应用入口文件

class App {
    constructor() {
        this.isInitialized = false;
        this.init();
    }

    /**
     * 初始化应用
     */
    async init() {
        try {
            // 等待DOM加载完成
            if (document.readyState === 'loading') {
                document.addEventListener('DOMContentLoaded', () => this.initApp());
            } else {
                this.initApp();
            }
        } catch (error) {
            console.error('应用初始化失败:', error);
            this.showError('应用初始化失败，请刷新页面重试');
        }
    }

    /**
     * 初始化应用核心功能
     */
    async initApp() {
        try {
            console.log('🚀 Dify Web Chat 应用启动中...');

            // 检查浏览器兼容性
            this.checkBrowserCompatibility();

            // 初始化全局错误处理
            this.initErrorHandling();

            // 初始化网络状态监听
            this.initNetworkMonitoring();

            // 初始化键盘快捷键
            this.initKeyboardShortcuts();

            // 初始化主题
            this.initTheme();

            // 初始化响应式设计
            this.initResponsiveDesign();

            // 检查API连接
            await this.checkAPIConnection();

            // 标记为已初始化
            this.isInitialized = true;

            console.log('✅ Dify Web Chat 应用启动成功');
            
            // 显示启动成功提示
            setTimeout(() => {
                showNotification('应用启动成功', 'success', 2000);
            }, 500);

        } catch (error) {
            console.error('应用初始化失败:', error);
            this.showError('应用初始化失败: ' + getErrorMessage(error));
        }
    }

    /**
     * 检查浏览器兼容性
     */
    checkBrowserCompatibility() {
        const requiredFeatures = [
            'fetch',
            'localStorage',
            'addEventListener',
            'querySelector',
            'JSON'
        ];

        const missingFeatures = requiredFeatures.filter(feature => {
            return !(feature in window) && !(feature in document);
        });

        if (missingFeatures.length > 0) {
            throw new Error(`浏览器不支持以下功能: ${missingFeatures.join(', ')}`);
        }

        // 检查ES6支持
        try {
            eval('const test = () => {};');
        } catch (e) {
            throw new Error('浏览器不支持ES6语法，请使用现代浏览器');
        }

        console.log('✅ 浏览器兼容性检查通过');
    }

    /**
     * 初始化全局错误处理
     */
    initErrorHandling() {
        // 捕获未处理的Promise错误
        window.addEventListener('unhandledrejection', (event) => {
            console.error('未处理的Promise错误:', event.reason);
            showNotification('发生了未知错误，请稍后重试', 'error');
            event.preventDefault();
        });

        // 捕获全局JavaScript错误
        window.addEventListener('error', (event) => {
            console.error('全局JavaScript错误:', event.error);
            
            // 避免显示过多错误提示
            if (!this.lastErrorTime || Date.now() - this.lastErrorTime > 5000) {
                showNotification('页面发生错误，部分功能可能受影响', 'warning');
                this.lastErrorTime = Date.now();
            }
        });

        console.log('✅ 全局错误处理初始化完成');
    }

    /**
     * 初始化网络状态监听
     */
    initNetworkMonitoring() {
        // 监听网络状态变化
        window.addEventListener('online', () => {
            showNotification('网络连接已恢复', 'success');
            console.log('📶 网络连接已恢复');
        });

        window.addEventListener('offline', () => {
            showNotification('网络连接已断开，请检查网络设置', 'warning', 5000);
            console.log('📵 网络连接已断开');
        });

        // 初始网络状态检查
        if (!navigator.onLine) {
            showNotification('当前无网络连接', 'warning');
        }

        console.log('✅ 网络状态监听初始化完成');
    }

    /**
     * 初始化键盘快捷键
     */
    initKeyboardShortcuts() {
        document.addEventListener('keydown', (event) => {
            // Ctrl/Cmd + K: 聚焦到输入框
            if ((event.ctrlKey || event.metaKey) && event.key === 'k') {
                event.preventDefault();
                const messageInput = document.getElementById('messageInput');
                if (messageInput) {
                    messageInput.focus();
                }
            }

            // Ctrl/Cmd + N: 新建对话
            if ((event.ctrlKey || event.metaKey) && event.key === 'n') {
                event.preventDefault();
                if (window.chatManager) {
                    chatManager.startNewConversation();
                }
            }

            // Ctrl/Cmd + /: 显示快捷键帮助
            if ((event.ctrlKey || event.metaKey) && event.key === '/') {
                event.preventDefault();
                this.showKeyboardShortcuts();
            }

            // ESC: 关闭模态框
            if (event.key === 'Escape') {
                const modals = document.querySelectorAll('.modal');
                modals.forEach(modal => {
                    if (modal.style.display !== 'none') {
                        modal.style.display = 'none';
                    }
                });
            }
        });

        console.log('✅ 键盘快捷键初始化完成');
    }

    /**
     * 显示键盘快捷键帮助
     */
    showKeyboardShortcuts() {
        const shortcuts = [
            { key: 'Ctrl/Cmd + K', desc: '聚焦到输入框' },
            { key: 'Ctrl/Cmd + N', desc: '开始新对话' },
            { key: 'Ctrl/Cmd + /', desc: '显示快捷键帮助' },
            { key: 'Enter', desc: '发送消息' },
            { key: 'Shift + Enter', desc: '换行' },
            { key: 'ESC', desc: '关闭模态框' }
        ];

        const modal = document.createElement('div');
        modal.className = 'modal';
        modal.innerHTML = `
            <div class="modal-content">
                <div class="modal-header">
                    <h3>键盘快捷键</h3>
                    <button class="modal-close">&times;</button>
                </div>
                <div class="modal-body">
                    <div style="display: grid; gap: 12px;">
                        ${shortcuts.map(shortcut => `
                            <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 0; border-bottom: 1px solid #e5e7eb;">
                                <span style="font-family: monospace; background: #f3f4f6; padding: 4px 8px; border-radius: 4px; font-size: 12px;">${shortcut.key}</span>
                                <span style="color: #6b7280;">${shortcut.desc}</span>
                            </div>
                        `).join('')}
                    </div>
                </div>
            </div>
        `;

        document.body.appendChild(modal);

        // 绑定关闭事件
        modal.querySelector('.modal-close').onclick = () => {
            document.body.removeChild(modal);
        };

        modal.onclick = (e) => {
            if (e.target === modal) {
                document.body.removeChild(modal);
            }
        };
    }

    /**
     * 初始化主题
     */
    initTheme() {
        const settings = chatStorage.getSettings();
        const theme = settings.theme || 'light';
        
        document.documentElement.setAttribute('data-theme', theme);
        
        // 监听系统主题变化
        if (window.matchMedia) {
            const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
            mediaQuery.addListener((e) => {
                if (settings.theme === 'auto') {
                    document.documentElement.setAttribute('data-theme', e.matches ? 'dark' : 'light');
                }
            });
        }

        console.log('✅ 主题初始化完成:', theme);
    }

    /**
     * 初始化响应式设计
     */
    initResponsiveDesign() {
        // 监听窗口大小变化
        const handleResize = debounce(() => {
            const isMobile = window.innerWidth <= 768;
            document.body.classList.toggle('mobile', isMobile);
            
            // 移动端自动关闭侧边栏
            if (isMobile) {
                const sidebar = document.getElementById('sidebar');
                if (sidebar && sidebar.classList.contains('open')) {
                    sidebar.classList.remove('open');
                }
            }
        }, 250);

        window.addEventListener('resize', handleResize);
        handleResize(); // 初始调用

        console.log('✅ 响应式设计初始化完成');
    }

    /**
     * 检查API连接
     */
    async checkAPIConnection() {
        try {
            const response = await fetch('/api/health', {
                method: 'GET',
                timeout: 5000
            });

            if (!response.ok) {
                throw new Error(`API服务器响应错误: ${response.status}`);
            }

            const data = await response.json();
            console.log('✅ API连接检查通过:', data.message);

        } catch (error) {
            console.warn('⚠️ API连接检查失败:', error);
            showNotification('API服务连接异常，部分功能可能不可用', 'warning', 5000);
        }
    }

    /**
     * 显示错误信息
     * @param {string} message - 错误消息
     */
    showError(message) {
        // 创建错误显示元素
        const errorDiv = document.createElement('div');
        errorDiv.style.cssText = `
            position: fixed;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            background: #fee2e2;
            border: 1px solid #fecaca;
            color: #dc2626;
            padding: 20px;
            border-radius: 8px;
            max-width: 400px;
            text-align: center;
            z-index: 10000;
            box-shadow: 0 10px 25px rgba(0, 0, 0, 0.1);
        `;
        
        errorDiv.innerHTML = `
            <h3 style="margin: 0 0 10px 0; font-size: 16px;">应用启动失败</h3>
            <p style="margin: 0 0 15px 0; font-size: 14px;">${escapeHtml(message)}</p>
            <button onclick="location.reload()" style="
                background: #dc2626;
                color: white;
                border: none;
                padding: 8px 16px;
                border-radius: 4px;
                cursor: pointer;
                font-size: 14px;
            ">刷新页面</button>
        `;

        document.body.appendChild(errorDiv);
    }

    /**
     * 获取应用状态
     * @returns {Object} 应用状态信息
     */
    getStatus() {
        return {
            initialized: this.isInitialized,
            online: navigator.onLine,
            userAgent: navigator.userAgent,
            timestamp: new Date().toISOString(),
            storage: chatStorage.getStorageUsage(),
            conversations: chatStorage.getConversations().length
        };
    }

    /**
     * 清理应用数据
     */
    cleanup() {
        if (confirm('确定要清除所有应用数据吗？这将删除所有对话记录和设置。')) {
            chatStorage.clearAll();
            showNotification('应用数据已清除', 'success');
            setTimeout(() => {
                location.reload();
            }, 1000);
        }
    }

    /**
     * 导出应用数据
     */
    exportData() {
        try {
            const data = chatStorage.exportData();
            const blob = new Blob([JSON.stringify(data, null, 2)], { 
                type: 'application/json' 
            });
            
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `dify-chat-backup-${new Date().toISOString().split('T')[0]}.json`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
            
            showNotification('数据导出成功', 'success');
        } catch (error) {
            console.error('数据导出失败:', error);
            showNotification('数据导出失败: ' + getErrorMessage(error), 'error');
        }
    }

    /**
     * 导入应用数据
     */
    importData() {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.json';
        
        input.onchange = async (e) => {
            const file = e.target.files[0];
            if (!file) return;
            
            try {
                const text = await file.text();
                const data = JSON.parse(text);
                
                if (chatStorage.importData(data)) {
                    showNotification('数据导入成功，即将刷新页面', 'success');
                    setTimeout(() => {
                        location.reload();
                    }, 2000);
                } else {
                    showNotification('数据导入失败，请检查文件格式', 'error');
                }
            } catch (error) {
                console.error('数据导入失败:', error);
                showNotification('数据导入失败: ' + getErrorMessage(error), 'error');
            }
        };
        
        input.click();
    }
}

// 创建全局应用实例
const app = new App();

// 将应用实例暴露到全局作用域（用于调试）
window.app = app;

// 页面卸载时的清理工作
window.addEventListener('beforeunload', () => {
    console.log('📱 Dify Web Chat 应用正在关闭...');
});

// 开发模式下的调试功能
if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
    console.log('🔧 开发模式已启用');
    
    // 添加调试快捷键
    document.addEventListener('keydown', (event) => {
        // Ctrl + Shift + D: 显示调试信息
        if (event.ctrlKey && event.shiftKey && event.key === 'D') {
            event.preventDefault();
            console.log('📊 应用状态:', app.getStatus());
            console.log('💾 存储数据:', chatStorage.exportData());
        }
        
        // Ctrl + Shift + C: 清除数据
        if (event.ctrlKey && event.shiftKey && event.key === 'C') {
            event.preventDefault();
            app.cleanup();
        }
    });
}

console.log('🎉 Dify Web Chat 应用脚本加载完成');
