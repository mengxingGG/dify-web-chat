// Dify API配置文件
// 加载环境变量
require('dotenv').config();

const API_CONFIG = {
  // Dify API基础配置 - 从环境变量中读取
  BASE_URL: process.env.BASE_URL || 'http://localhost:3000/v1', // 从环境变量读取，如果没有则使用默认值
  API_KEY: process.env.API_KEY || '', // 从环境变量读取API Key
  REQUEST_TIMEOUT: parseInt(process.env.REQUEST_TIMEOUT) || 60000, // 从环境变量读取超时时间

  // API端点 - 仅Agent需要的
  ENDPOINTS: {
    CHAT_MESSAGES: '/chat-messages', // 发送对话消息 (Agent模式强制流式)
    STOP_CHAT: '/chat-messages/:task_id/stop', // 停止响应 (Agent模式下可用)
    // 根据API规范 Agent模式可能也需要文件上传、消息反馈、获取建议问题等，暂时保留
    FILE_UPLOAD: '/files/upload',
    AUDIO_TO_TEXT: '/audio-to-text', // 语音转文字
    TEXT_TO_AUDIO: '/text-to-audio', // 文字转语音
    FEEDBACK: '/messages/:message_id/feedbacks',
    SUGGESTED_QUESTIONS: '/messages/:message_id/suggested', // 根据规范文档补充
    // 其他如 /conversations, /messages 等根据具体Agent应用场景决定是否保留
    // 为简化，暂时只保留核心的chat-messages和stop
  },

  // 支持的文件格式（用于前后端统一校验）
  SUPPORTED_IMAGE_FORMATS: ['png', 'jpg', 'jpeg', 'webp', 'gif'],
  SUPPORTED_AUDIO_FORMATS: ['mp3', 'mp4', 'mpeg', 'mpga', 'm4a', 'wav', 'webm'],

  // 文件大小限制（单位：MB）- 按接入规范：图片10MB，音频15MB
  FILE_SIZE_LIMITS: {
    IMAGE: 10,
    AUDIO: 15,
  },

  // 请求头配置
  getHeaders: () => ({
    'Authorization': `Bearer ${API_CONFIG.API_KEY}`,
    'Content-Type': 'application/json'
  }),

  // 文件上传请求头
  getFileUploadHeaders: () => ({
    'Authorization': `Bearer ${API_CONFIG.API_KEY}`
    // Content-Type 通常由 FormData 自动设置
  }),

  // 默认用户ID生成 (如果前端不提供)
  generateUserId: () => {
    return 'agent_user_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
  }
};

module.exports = API_CONFIG;
