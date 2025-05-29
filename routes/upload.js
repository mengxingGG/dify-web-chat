const express = require('express');
const multer = require('multer');
const axios = require('axios');
const FormData = require('form-data');
const path = require('path');
const fs = require('fs');
const API_CONFIG = require('../config/api');

const router = express.Router();

// 配置multer用于文件上传
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, '../uploads');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    // 生成唯一文件名
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname);
    cb(null, file.fieldname + '-' + uniqueSuffix + ext);
  }
});

// 文件过滤器
const fileFilter = (req, file, cb) => {
  const allowedTypes = [
    ...API_CONFIG.SUPPORTED_IMAGE_FORMATS.map(ext => `image/${ext === 'jpg' ? 'jpeg' : ext}`),
    ...API_CONFIG.SUPPORTED_AUDIO_FORMATS.map(ext => `audio/${ext}`)
  ];
  
  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error(`不支持的文件类型: ${file.mimetype}`), false);
  }
};

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 15 * 1024 * 1024, // 15MB
    files: 1 // 一次只能上传一个文件
  },
  fileFilter: fileFilter
});

// 上传文件到Dify
router.post('/', upload.single('file'), async (req, res) => {
  try {
    const { user } = req.body;
    
    if (!user) {
      return res.status(400).json({
        error: '缺少必要参数',
        message: 'user参数是必需的'
      });
    }

    if (!req.file) {
      return res.status(400).json({
        error: '没有上传文件',
        message: '请选择要上传的文件'
      });
    }

    // 验证文件大小
    const fileSizeLimit = req.file.mimetype.startsWith('image/') 
      ? API_CONFIG.FILE_SIZE_LIMITS.IMAGE 
      : API_CONFIG.FILE_SIZE_LIMITS.AUDIO;
    
    if (req.file.size > fileSizeLimit * 1024 * 1024) {
      // 删除临时文件
      fs.unlinkSync(req.file.path);
      return res.status(400).json({
        error: '文件大小超出限制',
        message: `文件大小不能超过${fileSizeLimit}MB`
      });
    }

    // 创建FormData发送到Dify API
    const form = new FormData();
    form.append('file', fs.createReadStream(req.file.path), {
      filename: req.file.originalname,
      contentType: req.file.mimetype
    });
    form.append('user', user);

    const url = `${API_CONFIG.BASE_URL}${API_CONFIG.ENDPOINTS.FILE_UPLOAD}`;
    
    const response = await axios({
      method: 'POST',
      url: url,
      data: form,
      headers: {
        ...API_CONFIG.getFileUploadHeaders(),
        ...form.getHeaders()
      },
      maxContentLength: Infinity,
      maxBodyLength: Infinity
    });

    // 删除临时文件
    fs.unlinkSync(req.file.path);

    // 返回Dify API的响应
    res.json({
      success: true,
      data: response.data,
      local_info: {
        original_name: req.file.originalname,
        size: req.file.size,
        mimetype: req.file.mimetype
      }
    });

  } catch (error) {
    console.error('文件上传错误:', error);
    
    // 清理临时文件
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    
    if (error.response) {
      // Dify API返回的错误
      res.status(error.response.status).json({
        error: '文件上传失败',
        message: error.response.data?.message || '上传到服务器失败',
        details: error.response.data
      });
    } else if (error.request) {
      // 网络错误
      res.status(503).json({
        error: '网络连接失败',
        message: '无法连接到文件服务器，请检查网络连接'
      });
    } else {
      // 其他错误
      res.status(500).json({
        error: '服务器内部错误',
        message: error.message
      });
    }
  }
});

// 上传音频文件（用于语音转文字）
router.post('/audio', upload.single('audio'), async (req, res) => {
  try {
    const { user } = req.body;
    
    if (!user) {
      return res.status(400).json({
        error: '缺少必要参数',
        message: 'user参数是必需的'
      });
    }

    if (!req.file) {
      return res.status(400).json({
        error: '没有上传音频文件',
        message: '请选择要上传的音频文件'
      });
    }

    // 验证是否为音频文件
    if (!req.file.mimetype.startsWith('audio/')) {
      fs.unlinkSync(req.file.path);
      return res.status(400).json({
        error: '文件类型错误',
        message: '请上传音频文件'
      });
    }

    // 创建FormData发送到Dify语音转文字API
    const form = new FormData();
    form.append('file', fs.createReadStream(req.file.path), {
      filename: req.file.originalname,
      contentType: req.file.mimetype
    });
    form.append('user', user);

    const url = `${API_CONFIG.BASE_URL}${API_CONFIG.ENDPOINTS.AUDIO_TO_TEXT}`;
    
    const response = await axios({
      method: 'POST',
      url: url,
      data: form,
      headers: {
        ...API_CONFIG.getFileUploadHeaders(),
        ...form.getHeaders()
      }
    });

    // 删除临时文件
    fs.unlinkSync(req.file.path);

    // 返回转换结果
    res.json({
      success: true,
      text: response.data.text,
      audio_info: {
        original_name: req.file.originalname,
        size: req.file.size,
        duration: req.file.duration || null
      }
    });

  } catch (error) {
    console.error('音频上传错误:', error);
    
    // 清理临时文件
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    
    res.status(error.response?.status || 500).json({
      error: '音频处理失败',
      message: error.response?.data?.message || error.message
    });
  }
});

// 获取支持的文件格式信息
router.get('/formats', (req, res) => {
  res.json({
    supported_formats: {
      images: API_CONFIG.SUPPORTED_IMAGE_FORMATS,
      audio: API_CONFIG.SUPPORTED_AUDIO_FORMATS
    },
    size_limits: API_CONFIG.FILE_SIZE_LIMITS,
    max_files: 1
  });
});

// 错误处理中间件
router.use((error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        error: '文件大小超出限制',
        message: '文件大小不能超过15MB'
      });
    }
    if (error.code === 'LIMIT_FILE_COUNT') {
      return res.status(400).json({
        error: '文件数量超出限制',
        message: '一次只能上传一个文件'
      });
    }
    if (error.code === 'LIMIT_UNEXPECTED_FILE') {
      return res.status(400).json({
        error: '意外的文件字段',
        message: '请使用正确的文件字段名'
      });
    }
  }
  
  if (error.message.includes('不支持的文件类型')) {
    return res.status(400).json({
      error: '文件类型不支持',
      message: error.message
    });
  }
  
  next(error);
});

module.exports = router;
