const express = require('express');
const cors = require('cors');
const path = require('path');
const multer = require('multer');

// 导入路由
const chatRoutes = require('./routes/chat');
const uploadRoutes = require('./routes/upload');
const conversationRoutes = require('./routes/conversations');

const app = express();
const PORT = process.env.PORT || 3000;

// 中间件配置
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// 静态文件服务
app.use(express.static(path.join(__dirname, 'public')));

// 上传文件静态服务
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// API路由
app.use('/api/chat', chatRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/conversations', conversationRoutes);

// 代理 /files 路径到云端 Dify
app.use('/files', (req, res) => {
  const API_CONFIG = require('./config/api');
  const axios = require('axios');

  const query = req.url.includes('?') ? req.url.substring(req.url.indexOf('?')) : '';
  const url = `${API_CONFIG.BASE_URL}/files${req.path}${query}`;

  axios({
    method: req.method,
    url: url,
    responseType: 'stream',
    headers: {
      ...API_CONFIG.getHeaders(),
      accept: req.headers.accept || '*/*',
      range: req.headers.range,
      'accept-encoding': 'identity' // 禁用gzip，避免浏览器Range解析问题
    },
    validateStatus: () => true
  }).then(response => {
    // 透传状态码与关键头部
    res.status(response.status);
    const headers = { ...response.headers };
    delete headers['transfer-encoding'];
    // 避免双重压缩/编码问题
    delete headers['content-encoding'];
    res.set(headers);

    // 如果是非音频很小的JSON错误（例如5字节），仍然原样转发，方便前端Network识别
    response.data.pipe(res);
  }).catch(error => {
    console.error('文件代理错误:', error.message);
    if (!res.headersSent) {
      res.status(500).json({
        error: '文件访问失败',
        message: error.message
      });
    }
  });
});

// 健康检查端点
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    message: 'Dify Web Chat服务运行正常',
    timestamp: new Date().toISOString()
  });
});

// 根路径重定向到主页
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// 404处理
app.use('*', (req, res) => {
  if (req.originalUrl.startsWith('/api/')) {
    res.status(404).json({ 
      error: 'API端点不存在',
      path: req.originalUrl 
    });
  } else {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
  }
});

// 全局错误处理中间件
app.use((err, req, res, next) => {
  console.error('服务器错误:', err);
  
  // Multer错误处理
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ 
        error: '文件大小超出限制',
        message: '请上传小于15MB的文件'
      });
    }
    if (err.code === 'LIMIT_FILE_COUNT') {
      return res.status(400).json({ 
        error: '文件数量超出限制',
        message: '一次只能上传一个文件'
      });
    }
  }
  
  // 其他错误
  res.status(500).json({ 
    error: '服务器内部错误',
    message: process.env.NODE_ENV === 'development' ? err.message : '请稍后重试'
  });
});

// 启动服务器
app.listen(PORT, () => {
  console.log(`🚀 Dify Web Chat服务器启动成功!`);
  console.log(`📱 访问地址: http://localhost:${PORT}`);
  console.log(`🔧 API健康检查: http://localhost:${PORT}/api/health`);
  console.log(`📁 静态文件目录: ${path.join(__dirname, 'public')}`);
  console.log(`⏰ 启动时间: ${new Date().toLocaleString('zh-CN')}`);
});

// 优雅关闭处理
process.on('SIGTERM', () => {
  console.log('收到SIGTERM信号，正在优雅关闭服务器...');
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('收到SIGINT信号，正在优雅关闭服务器...');
  process.exit(0);
});
