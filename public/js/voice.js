// 语音功能模块 - 包含TTS播放和ASR录音功能

class VoiceManager {
    constructor() {
        // TTS 相关属性
        this.ttsBuffers = [];
        this.isTTSEnabled = true; // 默认开启自动播放
        this.isMuted = false; // 静音控制
        this.audioElement = null; // 复用的 <audio> 元素
        
        // ASR 相关属性
        this.mediaRecorder = null;
        this.audioChunks = [];
        this.isRecording = false;
        
        this.init();
    }

    /**
     * 初始化语音管理器
     */
    init() {
        this.createAudioElement();
        this.bindVoiceEvents();
    }

    /**
     * 创建音频播放元素
     */
    createAudioElement() {
        this.audioElement = document.createElement('audio');
        this.audioElement.style.display = 'none';
        document.body.appendChild(this.audioElement);
    }

    /**
     * 绑定语音相关事件
     */
    bindVoiceEvents() {
        // 语音录制按钮 - 点击切换到长按说话模式
        const voiceBtn = document.getElementById('voiceBtn');
        const longPressVoiceBtn = document.getElementById('longPressVoiceBtn');
        const messageInput = document.getElementById('messageInput');
        
        if (voiceBtn && longPressVoiceBtn && messageInput) {
            // 点击语音按钮，切换到长按说话模式
            voiceBtn.addEventListener('click', () => {
                this.switchToLongPressMode();
            });
            
            // 长按说话按钮的事件处理
            let longPressTimer = null;
            let recordingStartTime = null;
            let isLongPress = false;

            // 鼠标/触摸开始 - 开始长按检测
            const startLongPress = (e) => {
                e.preventDefault();
                isLongPress = false;
                recordingStartTime = Date.now();
                
                // 立即开始录音
                this.startLongPressRecording();
                isLongPress = true;
                
                // 更新按钮状态
                longPressVoiceBtn.classList.add('recording');
                longPressVoiceBtn.textContent = '正在录音...';
            };

            // 鼠标/触摸结束 - 结束长按
            const endLongPress = (e) => {
                e.preventDefault();
                
                // 如果正在录音，停止并处理
                if (isLongPress && this.isRecording && recordingStartTime) {
                    const recordingDuration = Date.now() - recordingStartTime;
                    this.stopLongPressRecording(recordingDuration);
                }
                
                // 恢复按钮状态
                longPressVoiceBtn.classList.remove('recording');
                longPressVoiceBtn.textContent = '长按说话';
                
                isLongPress = false;
                recordingStartTime = null;
            };

            // 鼠标事件
            longPressVoiceBtn.addEventListener('mousedown', startLongPress);
            longPressVoiceBtn.addEventListener('mouseup', endLongPress);
            longPressVoiceBtn.addEventListener('mouseleave', endLongPress);
            
            // 触摸事件
            longPressVoiceBtn.addEventListener('touchstart', startLongPress);
            longPressVoiceBtn.addEventListener('touchend', endLongPress);
            longPressVoiceBtn.addEventListener('touchcancel', endLongPress);
            
            // 点击其他地方退出长按说话模式
            document.addEventListener('click', (e) => {
                if (!longPressVoiceBtn.contains(e.target) && !voiceBtn.contains(e.target)) {
                    this.switchToNormalMode();
                }
            });
        }

        // TTS和静音按钮已移除，不再需要绑定事件

        // 语音模态框背景点击关闭
        const voiceModal = document.getElementById('voiceModal');
        if (voiceModal) {
            voiceModal.addEventListener('click', (e) => {
                if (e.target.id === 'voiceModal') {
                    this.hideVoiceModal();
                }
            });
        }
    }

    // ==================== TTS 播放功能 ====================

    /**
     * 处理 TTS 消息事件
     * @param {Object} event - TTS事件对象
     */
    handleTTSMessage(event) {
        if (!this.isTTSEnabled || this.isMuted) {
            return;
        }

        if (event.audio) {
            // 将 base64 音频数据添加到缓冲区
            this.ttsBuffers.push(event.audio);
        }
    }

    /**
     * 处理 TTS 消息结束事件
     */
    handleTTSMessageEnd() {
        if (!this.isTTSEnabled || this.isMuted || this.ttsBuffers.length === 0) {
            return;
        }

        this.playTTSBuffer();
    }

    /**
     * 播放 TTS 音频缓冲区
     */
    async playTTSBuffer() {
        if (this.ttsBuffers.length === 0) {
            return;
        }

        try {
            // 将所有 base64 音频片段合并
            const combinedAudio = this.ttsBuffers.join('');
            
            // 转换 base64 为 blob
            const audioData = atob(combinedAudio);
            const audioArray = new Uint8Array(audioData.length);
            for (let i = 0; i < audioData.length; i++) {
                audioArray[i] = audioData.charCodeAt(i);
            }
            
            const audioBlob = new Blob([audioArray], { type: 'audio/mp3' });
            const audioUrl = URL.createObjectURL(audioBlob);
            
            // 播放音频
            this.audioElement.src = audioUrl;
            await this.audioElement.play();
            
            // 播放完成后清理
            this.audioElement.addEventListener('ended', () => {
                URL.revokeObjectURL(audioUrl);
            }, { once: true });
            
        } catch (error) {
            console.error('TTS播放失败:', error);
            showNotification('语音播放失败', 'error');
        } finally {
            this.clearTTSBuffer();
        }
    }

    /**
     * 清空 TTS 缓冲区
     */
    clearTTSBuffer() {
        this.ttsBuffers = [];
    }

    /**
     * 切换 TTS 开关
     */
    toggleTTS() {
        this.isTTSEnabled = !this.isTTSEnabled;
        const ttsToggle = document.getElementById('ttsToggle');
        if (ttsToggle) {
            ttsToggle.textContent = this.isTTSEnabled ? '🔊' : '🔇';
            ttsToggle.title = this.isTTSEnabled ? '关闭语音播放' : '开启语音播放';
        }
        
        showNotification(
            this.isTTSEnabled ? '已开启语音播放' : '已关闭语音播放', 
            'info'
        );
    }

    /**
     * 切换静音
     */
    toggleMute() {
        this.isMuted = !this.isMuted;
        const muteToggle = document.getElementById('muteToggle');
        if (muteToggle) {
            muteToggle.textContent = this.isMuted ? '🔇' : '🔊';
            muteToggle.title = this.isMuted ? '取消静音' : '静音';
        }
        
        if (this.isMuted && this.audioElement && !this.audioElement.paused) {
            this.audioElement.pause();
        }
    }

    /**
     * 获取TTS状态，用于请求参数
     */
    getTTSEnabled() {
        return this.isTTSEnabled;
    }
    
    /**
     * 切换到长按说话模式
     */
    switchToLongPressMode() {
        const messageInput = document.getElementById('messageInput');
        const longPressVoiceBtn = document.getElementById('longPressVoiceBtn');
        
        if (messageInput && longPressVoiceBtn) {
            messageInput.style.display = 'none';
            longPressVoiceBtn.style.display = 'block';
        }
    }
    
    /**
     * 切换回正常输入模式
     */
    switchToNormalMode() {
        const messageInput = document.getElementById('messageInput');
        const longPressVoiceBtn = document.getElementById('longPressVoiceBtn');
        
        if (messageInput && longPressVoiceBtn) {
            messageInput.style.display = 'block';
            longPressVoiceBtn.style.display = 'none';
            longPressVoiceBtn.classList.remove('recording');
            longPressVoiceBtn.textContent = '长按说话';
        }
    }

    /**
     * 按文本合成并播放语音（用于单条消息播放）
     * @param {string} text - 要播放的文本内容
     * @param {string} messageId - 消息ID（可选）
     */
    async playTextAudio(text, messageId = null) {
        if (!text || text.trim() === '') {
            showNotification('没有可播放的内容', 'warning');
            return;
        }

        try {
            // 构建请求体（通过服务端代理到云端）
            const requestData = {
                user: window.chatStorage ? window.chatStorage.getUserId() : 'user'
            };

            if (messageId) {
                requestData.message_id = messageId;
            } else {
                requestData.text = text;
            }

            // 调用文本转语音API（改为POST到服务端路由 /api/chat/text-to-audio）
            const response = await fetch('/api/chat/text-to-audio', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'audio/*'
                },
                body: JSON.stringify(requestData)
            });

            if (!response.ok) {
                throw new Error(`TTS请求失败: ${response.status} ${response.statusText || ''}`.trim());
            }

            // 获取音频数据并播放
            const audioBlob = await response.blob();
            const contentType = response.headers.get('Content-Type') || audioBlob.type || 'audio/mpeg';
            const audioUrl = URL.createObjectURL(audioBlob);
            
            // 设置 <audio> 源，包含回退类型
            this.audioElement.innerHTML = '';
            const source = document.createElement('source');
            source.src = audioUrl;
            source.type = contentType;
            this.audioElement.appendChild(source);
            
            // 日志辅助定位
            console.log('TTS content-type:', contentType);
            
            // 播放音频
            this.audioElement.src = audioUrl; // 兼容某些浏览器
            try {
                await this.audioElement.play();
            } catch (e) {
                console.error('audio.play() 失败，尝试强制加载后再次播放', e);
                try {
                    this.audioElement.load();
                    await this.audioElement.play();
                } catch (e2) {
                    throw e2;
                }
            }
            
            // 播放完成后清理
            this.audioElement.addEventListener('ended', () => {
                URL.revokeObjectURL(audioUrl);
            }, { once: true });
            
        } catch (error) {
            console.error('文本转语音播放失败:', error);
            showNotification('语音播放失败: ' + (error.message || '未知错误'), 'error');
        }
    }

    // ==================== ASR 录音功能 ====================

    /**
     * 开始长按录音
     */
    async startLongPressRecording() {
        try {
            // 检查浏览器是否支持录音
            if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
                showNotification('当前浏览器不支持录音功能', 'error');
                return;
            }

            console.log('开始长按录音...');
            
            // 直接请求麦克风权限，不依赖权限查询API
            let stream;
            try {
                stream = await navigator.mediaDevices.getUserMedia({ 
                    audio: {
                        echoCancellation: true,
                        noiseSuppression: true,
                        autoGainControl: true
                    } 
                });
                console.log('成功获取麦克风流:', stream);
            } catch (error) {
                console.error('获取麦克风权限失败:', error);
                if (error.name === 'NotAllowedError') {
                    showNotification('麦克风权限被拒绝，请在浏览器地址栏点击权限图标允许麦克风访问', 'error');
                } else if (error.name === 'NotFoundError') {
                    showNotification('未找到麦克风设备', 'error');
                } else {
                    showNotification('无法访问麦克风: ' + error.message, 'error');
                }
                return;
            }
            
            // 检查 MediaRecorder 支持
            const mimeType = 'audio/webm;codecs=opus';
            if (!MediaRecorder.isTypeSupported(mimeType)) {
                console.warn('不支持 webm/opus，尝试使用默认格式');
                this.mediaRecorder = new MediaRecorder(stream);
            } else {
                this.mediaRecorder = new MediaRecorder(stream, { mimeType });
            }
            
            this.audioChunks = [];
            this.isRecording = true;

            this.mediaRecorder.ondataavailable = (event) => {
                if (event.data.size > 0) {
                    this.audioChunks.push(event.data);
                }
            };

            this.mediaRecorder.onstop = () => {
                console.log('长按录音停止，关闭音频流...');
                stream.getTracks().forEach(track => track.stop());
            };

            this.mediaRecorder.start(100); // 每100ms收集一次数据
            
            // 更新按钮状态显示正在录音
            const voiceBtn = document.getElementById('voiceBtn');
            if (voiceBtn) {
                voiceBtn.style.backgroundColor = '#ef4444';
                voiceBtn.style.color = 'white';
                voiceBtn.innerHTML = '🎙️';
            }
            
            console.log('长按录音已开始');
            
        } catch (error) {
            console.error('开始长按录音失败:', error);
            
            let msg = '录音失败：';
            if (error.name === 'NotAllowedError') {
                msg += '麦克风权限被拒绝，请允许麦克风访问后重试';
            } else if (error.name === 'NotFoundError') {
                msg += '未找到麦克风设备，请检查设备连接';
            } else if (error.name === 'NotReadableError') {
                msg += '麦克风被其他应用占用，请关闭其他使用麦克风的程序';
            } else if (error.name === 'SecurityError') {
                msg += '安全限制，请确保网站通过 HTTPS 访问';
            } else {
                msg += error.message || '未知错误';
            }
            
            showAutoOnlyNotification(msg, 'error');
        }
    }

    /**
     * 停止长按录音并处理音频
     * @param {number} recordingDuration - 录音持续时间（毫秒）
     */
    async stopLongPressRecording(recordingDuration) {
        if (!this.mediaRecorder || !this.isRecording) {
            return;
        }

        console.log('停止长按录音，录音时长:', recordingDuration, 'ms');

        // 停止录音
        this.mediaRecorder.stop();
        this.isRecording = false;

        // 恢复按钮状态
        const voiceBtn = document.getElementById('voiceBtn');
        if (voiceBtn) {
            voiceBtn.style.backgroundColor = '';
            voiceBtn.style.color = '';
            voiceBtn.innerHTML = '🎤';
        }

        // 检查录音时长
        if (recordingDuration < 2000) { // 小于2秒
            showNotification('说话时间需要2秒以上', 'warning');
            this.audioChunks = []; // 清空录音数据
            // 保持在长按说话模式，不切换回去
            return;
        }

        // 处理录音数据
        await this.processLongPressRecording();
        // 录音成功后切换回正常模式
        this.switchToNormalMode();
    }

    /**
     * 处理长按录音数据并自动发送
     */
    async processLongPressRecording() {
        if (this.audioChunks.length === 0) {
            return;
        }

        try {
            const audioBlob = new Blob(this.audioChunks, { type: 'audio/webm' });
            
            // 转换为支持的格式
            const formData = new FormData();
            formData.append('audio', audioBlob, 'recording.webm');
            
            // 显示处理状态（临时显示在按钮上）
            const voiceBtn = document.getElementById('voiceBtn');
            if (voiceBtn) {
                voiceBtn.innerHTML = '⏳';
                voiceBtn.style.opacity = '0.6';
            }
            
            const response = await fetch('/api/upload/audio', {
                method: 'POST',
                body: formData
            });

            if (!response.ok) {
                throw new Error(`语音上传失败: ${response.status}`);
            }

            const result = await response.json();
            
            if (result.success && result.text) {
                // 将识别的文本填入输入框
                this.fillTextToInput(result.text);
                
                // 自动发送消息
                const sendBtn = document.getElementById('sendBtn');
                if (sendBtn && !sendBtn.disabled) {
                    sendBtn.click();
                }
                
                showAutoOnlyNotification('语音识别成功并已发送', 'success');
            } else {
                throw new Error(result.message || '语音识别失败');
            }
            
        } catch (error) {
            console.error('处理长按录音失败:', error);
            showAutoOnlyNotification('语音处理失败: ' + (error.message || '未知错误'), 'error');
        } finally {
            this.audioChunks = [];
            
            // 恢复按钮状态
            if (voiceBtn) {
                voiceBtn.innerHTML = '🎤';
                voiceBtn.style.opacity = '';
            }
        }
    }

    /**
     * 显示语音模态框
     */
    showVoiceModal() {
        const modal = document.getElementById('voiceModal');
        if (modal) {
            modal.style.display = 'flex';
        }
    }

    /**
     * 隐藏语音模态框
     */
    hideVoiceModal() {
        const modal = document.getElementById('voiceModal');
        if (modal) {
            modal.style.display = 'none';
        }
        
        // 如果正在录音，停止录音
        if (this.isRecording) {
            this.cancelRecording();
        }
    }

    /**
     * 开始录音
     */
    async startRecording() {
        try {
            // 检查浏览器是否支持录音
            if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
                showNotification('当前浏览器不支持录音功能', 'error');
                return;
            }

            console.log('开始录音权限检查...');
            
            // 检查当前权限状态
            try {
                const perm = await navigator.permissions.query({ name: 'microphone' });
                console.log('麦克风权限状态:', perm.state);
                
                if (perm.state === 'denied') {
                    showNotification('麦克风权限被阻止，请在浏览器地址栏点击"权限/小锁"图标，允许麦克风访问并刷新页面', 'error');
                    return;
                }
            } catch (permError) {
                console.log('无法查询权限状态（某些浏览器不支持）:', permError);
            }

            console.log('请求麦克风访问权限...');
            const stream = await navigator.mediaDevices.getUserMedia({ 
                audio: {
                    echoCancellation: true,
                    noiseSuppression: true,
                    autoGainControl: true
                } 
            });
            
            console.log('成功获取麦克风流:', stream);
            
            // 检查 MediaRecorder 支持
            const mimeType = 'audio/webm;codecs=opus';
            if (!MediaRecorder.isTypeSupported(mimeType)) {
                console.warn('不支持 webm/opus，尝试使用默认格式');
                this.mediaRecorder = new MediaRecorder(stream);
            } else {
                this.mediaRecorder = new MediaRecorder(stream, { mimeType });
            }
            
            this.audioChunks = [];
            this.isRecording = true;

            this.mediaRecorder.ondataavailable = (event) => {
                if (event.data.size > 0) {
                    this.audioChunks.push(event.data);
                }
            };

            this.mediaRecorder.onstop = () => {
                console.log('录音停止，处理音频数据...');
                stream.getTracks().forEach(track => track.stop());
            };

            this.mediaRecorder.start(100); // 每100ms收集一次数据
            this.updateRecordingUI(true);
            this.updateRecordingStatus('正在录音...');
            console.log('录音已开始');
            
        } catch (error) {
            console.error('开始录音失败:', error);
            console.error('错误详情:', {
                name: error.name,
                message: error.message,
                stack: error.stack
            });
            
            let msg = '录音失败：';
            if (error.name === 'NotAllowedError') {
                msg += '麦克风权限被拒绝，请点击浏览器地址栏的"权限"按钮，允许麦克风访问后刷新页面';
            } else if (error.name === 'NotFoundError') {
                msg += '未找到麦克风设备，请检查设备连接';
            } else if (error.name === 'NotReadableError') {
                msg += '麦克风被其他应用占用，请关闭其他使用麦克风的程序';
            } else if (error.name === 'SecurityError') {
                msg += '安全限制，请确保网站通过 HTTPS 访问';
            } else {
                msg += error.message || '未知错误';
            }
            
            showNotification(msg, 'error');
        }
    }

    /**
     * 停止录音
     */
    stopRecording() {
        if (this.mediaRecorder && this.isRecording) {
            this.mediaRecorder.stop();
            this.isRecording = false;
            this.updateRecordingUI(false);
        }
    }

    /**
     * 取消录音
     */
    cancelRecording() {
        if (this.mediaRecorder && this.isRecording) {
            this.mediaRecorder.stop();
            this.isRecording = false;
            this.audioChunks = []; // 清空录音数据
            this.updateRecordingUI(false);
        }
        this.hideVoiceModal();
    }

    /**
     * 处理录音数据
     */
    async processRecording() {
        if (this.audioChunks.length === 0) {
            return;
        }

        try {
            const audioBlob = new Blob(this.audioChunks, { type: 'audio/webm' });
            
            // 转换为支持的格式（WAV）
            const formData = new FormData();
            formData.append('audio', audioBlob, 'recording.webm');
            
            // 显示上传状态
            this.updateRecordingStatus('正在转换语音...');
            
            const response = await fetch('/api/upload/audio', {
                method: 'POST',
                body: formData
            });

            if (!response.ok) {
                throw new Error(`语音上传失败: ${response.status}`);
            }

            const result = await response.json();
            
            if (result.success && result.text) {
                // 将识别的文本填入输入框
                this.fillTextToInput(result.text);
                this.hideVoiceModal();
                showNotification('语音识别成功', 'success');
            } else {
                throw new Error(result.message || '语音识别失败');
            }
            
        } catch (error) {
            console.error('处理录音失败:', error);
            showNotification('语音处理失败: ' + getErrorMessage(error), 'error');
        } finally {
            this.audioChunks = [];
            this.updateRecordingStatus('');
        }
    }

    /**
     * 将文本填入输入框
     * @param {string} text - 识别的文本
     */
    fillTextToInput(text) {
        const messageInput = document.getElementById('messageInput');
        if (messageInput) {
            const currentText = messageInput.value.trim();
            const newText = currentText ? `${currentText} ${text}` : text;
            messageInput.value = newText;
            
            // 触发输入事件以更新UI
            messageInput.dispatchEvent(new Event('input'));
            messageInput.focus();
        }
    }

    /**
     * 更新录音UI状态
     * @param {boolean} isRecording - 是否正在录音
     */
    updateRecordingUI(isRecording) {
        const startBtn = document.getElementById('startRecording');
        const stopBtn = document.getElementById('stopRecording');
        const cancelBtn = document.getElementById('cancelRecording');
        const status = document.querySelector('.recording-status');

        if (startBtn) startBtn.style.display = isRecording ? 'none' : 'block';
        if (stopBtn) stopBtn.style.display = isRecording ? 'block' : 'none';
        if (cancelBtn) cancelBtn.style.display = isRecording ? 'block' : 'none';
        
        if (status) {
            status.textContent = isRecording ? '正在录音...' : '';
            status.style.display = isRecording ? 'block' : 'none';
        }
    }

    /**
     * 更新录音状态文本
     * @param {string} text - 状态文本
     */
    updateRecordingStatus(text) {
        const status = document.querySelector('.recording-status');
        if (status) {
            status.textContent = text;
            status.style.display = text ? 'block' : 'none';
        }
    }

    // ==================== 工具方法 ====================

    /**
     * 销毁语音管理器
     */
    destroy() {
        // 停止录音
        if (this.isRecording) {
            this.cancelRecording();
        }
        
        // 停止音频播放
        if (this.audioElement) {
            this.audioElement.pause();
            this.audioElement.remove();
        }
        
        // 清空缓冲区
        this.clearTTSBuffer();
        this.audioChunks = [];
    }
}

// 创建全局语音管理器实例
window.voiceManager = new VoiceManager();