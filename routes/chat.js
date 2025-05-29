const express = require('express');
const axios = require('axios');
const API_CONFIG = require('../config/api');

const router = express.Router();

// Agent模式发送聊天消息
router.post('/messages', async (req, res) => {
  try {
    const {
      query,
      conversation_id,
      user,
      files = [],
      inputs = {}
    } = req.body;

    // 参数验证
    if (!query || !user) {
      return res.status(400).json({
        error: '缺少必要参数',
        message: 'query 和 user 参数是必需的'
      });
    }

    // 构建请求数据 - 强制流式模式，这是Agent模式的要求
    const requestData = {
      query,
      inputs,
      response_mode: 'streaming', // Agent模式必须是 streaming
      user,
      auto_generate_name: true // 根据需要看是否保留或由前端控制
    };

    if (conversation_id) {
      requestData.conversation_id = conversation_id;
    }

    if (files && files.length > 0) {
      // 根据API规范，files的结构需要注意
      // type: 'image', 'file'等
      // transfer_method: 'remote_url' 或 'local_file'
      // url: (if remote_url)
      // upload_file_id: (if local_file)
      requestData.files = files.map(file => ({
        type: file.type || 'image', // 默认为image，前端应明确指定
        transfer_method: file.transfer_method || (file.url ? 'remote_url' : 'local_file'),
        url: file.url,
        upload_file_id: file.upload_file_id
      }));
    }

    const url = `${API_CONFIG.BASE_URL}${API_CONFIG.ENDPOINTS.CHAT_MESSAGES}`;

    console.log('向Dify API发送请求:', url, JSON.stringify(requestData));

    const difyResponse = await axios({
      method: 'POST',
      url: url,
      data: requestData,
      headers: API_CONFIG.getHeaders(),
      responseType: 'stream',
      timeout: API_CONFIG.REQUEST_TIMEOUT || 60000 // 使用配置的超时时间
    });

    // 设置SSE响应头
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'Access-Control-Allow-Origin': '*', // 实际部署时应配置具体的域名
      'Access-Control-Allow-Headers': 'Cache-Control, Authorization' // 确保Authorization被允许
    });

    let buffer = '';
    difyResponse.data.on('data', (chunk) => {
      buffer += chunk.toString();
      const lines = buffer.split('\n'); // SSE事件以\n分隔
      buffer = lines.pop() || ''; // 保留不完整的行

      for (const line of lines) {
        if (line.trim().startsWith('data:')) { // 确保只转发SSE数据行
          // API规范中 Agent 模式会产生 agent_message, agent_thought 等事件
          // 这里直接转发Dify API返回的SSE事件
          res.write(line + '\n');
        } else if (line.trim()) {
          // 如果有非 data: 开头的行且不为空，可以记录一下，但不直接转发
          console.log('收到非SSE数据行:', line);
        }
      }
    });

    difyResponse.data.on('end', () => {
      if (buffer.trim().startsWith('data:')) {
        res.write(buffer + '\n');
      }
      res.end();
      console.log('Dify API流结束');
    });

    difyResponse.data.on('error', (streamError) => {
      console.error('Dify API流式响应错误:', streamError);
      // 尝试向客户端发送一个错误事件
      if (!res.headersSent) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
            event: 'error',
            message: 'Dify API流处理失败',
            code: 'dify_stream_error',
            details: streamError.message
        }));
      } else if (!res.writableEnded) {
        // 如果头部已发送，尝试写入SSE错误事件
        res.write(`data: ${JSON.stringify({
          event: 'error',
          message: 'Dify API流处理中断',
          code: 'dify_stream_interrupted',
          details: streamError.message
        })}\n\n`);
        res.end();
      }
    });

    req.on('close', () => {
      console.log('客户端断开连接，尝试终止Dify API流');
      if (difyResponse && difyResponse.data && typeof difyResponse.data.destroy === 'function') {
        difyResponse.data.destroy();
      }
    });

  } catch (error) {
    console.error('处理 /messages 请求时发生错误:', error.message);
    // 这个catch块主要处理axios请求本身失败的情况 (例如网络问题，或非2xx响应且responseType不是stream时的错误)
    // 对于 responseType: 'stream'，HTTP错误通常在 difyResponse.data.on('error') 或 difyResponse.data.on('response') 中处理
    
    if (!res.headersSent) {
        let statusCode = 500;
        let errorCode = 'internal_server_error';
        let errorMessage = error.message;

        if (error.isAxiosError) {
            if (error.response) {
                statusCode = error.response.status;
                errorMessage = error.response.data?.message || error.response.statusText || 'Dify API请求失败';
                errorCode = error.response.data?.code || `dify_api_error_${statusCode}`;
                console.error('Dify API响应错误:', statusCode, error.response.data);
            } else if (error.request) {
                statusCode = 503; // Service Unavailable
                errorMessage = '无法连接到Dify服务或请求超时';
                errorCode = 'dify_network_error';
                console.error('Dify API请求错误 (无响应):', error.request);
            }
        }
        
        res.status(statusCode).json({
            event: 'error',
            error: '请求处理失败',
            message: errorMessage,
            code: errorCode,
            details: error.stack // 可选，生产环境慎用
        });
    } else if (!res.writableEnded) {
        // 如果头部已发送，尝试写入SSE错误事件
        res.write(`data: ${JSON.stringify({
          event: 'error',
          message: '服务器内部错误',
          code: 'internal_server_error_after_stream_start',
          details: error.message
        })}\n\n`);
        res.end();
    }
  }
});

// 停止Agent响应
router.post('/stop/:task_id', async (req, res) => {
  try {
    const { task_id } = req.params;
    const { user } = req.body;

    if (!user) {
      return res.status(400).json({
        error: '缺少必要参数',
        message: 'user 参数是必需的'
      });
    }
    if (!task_id) {
        return res.status(400).json({
            error: '缺少必要参数',
            message: 'task_id 参数是必需的'
        });
    }

    const url = `${API_CONFIG.BASE_URL}${API_CONFIG.ENDPOINTS.STOP_CHAT.replace(':task_id', task_id)}`;
    
    console.log('向Dify API发送停止请求:', url, JSON.stringify({ user }));

    const response = await axios({
      method: 'POST',
      url: url,
      data: { user }, // API规范要求user在body中
      headers: API_CONFIG.getHeaders(),
      timeout: API_CONFIG.REQUEST_TIMEOUT || 10000 // 使用配置的超时或默认
    });

    // API规范中停止响应成功返回 {"result": "success"}
    res.json(response.data);
    console.log('Dify API停止响应成功:', response.data);

  } catch (error) {
    console.error('停止Agent响应错误:', error.message);
    const statusCode = error.response?.status || 500;
    const errorMessage = error.response?.data?.message || error.message;
    const errorCode = error.response?.data?.code || 'stop_agent_error';
    res.status(statusCode).json({
      error: '停止Agent响应失败',
      message: errorMessage,
      code: errorCode
    });
  }
});

// 如果您的Agent应用需要这些功能，请取消注释并确保它们符合Agent模式的上下文。

// 语音转文字 (如果Agent需要处理语音输入)
router.post('/audio-to-text', async (req, res) => {
  try {
    const { user } = req.body; // user 从 body 中获取
    // 注意：API规范中，语音转文字是通过 multipart/form-data 发送文件和 user
    // Express 中处理 multipart/form-data 通常需要 multer 这样的中间件
    // 这里假设前端已经正确地将文件和 user 字段发送过来，并且有相应的中间件处理文件上传
    // 如果没有中间件，req.file 可能未定义，req.body.user 也可能不在 body 中，取决于前端如何发送

    // 假设 multer 中间件将文件信息放在 req.file，其他字段在 req.body
    if (!req.file || !user) {
      return res.status(400).json({
        error: '缺少必要参数',
        message: "需要 'file' (音频文件) 和 'user' (用户标识) 参数" // 修正引号使用
      });
    }

    const url = `${API_CONFIG.BASE_URL}${API_CONFIG.ENDPOINTS.AUDIO_TO_TEXT}`;
    
    const FormData = require('form-data');
    const form = new FormData();
    
    form.append('file', req.file.buffer, { 
      filename: req.file.originalname, 
      contentType: req.file.mimetype 
    });
    form.append('user', user);

    console.log('向Dify API发送语音转文字请求:', url);

    const response = await axios({
      method: 'POST',
      url: url,
      data: form,
      headers: {
        ...API_CONFIG.getFileUploadHeaders(), // 只包含 Authorization
        ...form.getHeaders() // 包含 Content-Type: multipart/form-data; boundary=...
      },
      timeout: API_CONFIG.REQUEST_TIMEOUT || 30000
    });

    res.json(response.data); // API 返回 {"text": "输出文字"}

  } catch (error) {
    console.error('语音转文字错误:', error.message);
    const statusCode = error.response?.status || 500;
    const errorMessage = error.response?.data?.message || error.message;
    const errorCode = error.response?.data?.code || 'audio_to_text_error';
    res.status(statusCode).json({
      error: '语音转文字失败',
      message: errorMessage,
      code: errorCode
    });
  }
});

// 文字转语音 (如果Agent需要语音输出)
router.post('/text-to-audio', async (req, res) => {
  try {
    const { text, message_id, user } = req.body;

    if (!user || (!text && !message_id)) {
      return res.status(400).json({
        error: '缺少必要参数',
        message: 'user参数和text或message_id参数是必需的'
      });
    }

    const url = `${API_CONFIG.BASE_URL}${API_CONFIG.ENDPOINTS.TEXT_TO_AUDIO}`;
    
    const requestData = { user };
    if (message_id) {
      requestData.message_id = message_id;
    } else {
      requestData.text = text;
    }
    
    console.log('向Dify API发送文字转语音请求:', url, JSON.stringify(requestData));

    const response = await axios({
      method: 'POST',
      url: url,
      data: requestData, 
      headers: API_CONFIG.getHeaders(), 
      responseType: 'arraybuffer', 
      timeout: API_CONFIG.REQUEST_TIMEOUT || 30000
    });

    res.set({
      'Content-Type': response.headers['content-type'] || 'audio/mpeg',
      'Content-Length': response.data.length
    });
    res.send(response.data);

  } catch (error) {
    console.error('文字转语音错误:', error.message);
    let errorMessage = error.message;
    let errorCode = 'text_to_audio_error';
    const statusCode = error.response?.status || 500;

    if (error.response && error.response.data) {
        try {
            const errorResponseData = JSON.parse(Buffer.from(error.response.data).toString('utf8'));
            errorMessage = errorResponseData.message || errorMessage;
            errorCode = errorResponseData.code || errorCode;
        } catch (e) {
            console.error('无法解析TTS错误响应的data部分', e);
        }
    }

    res.status(statusCode).json({
      error: '文字转语音失败',
      message: errorMessage,
      code: errorCode
    });
  }
});

// 消息反馈 (Agent模式下依然可以对消息进行反馈)
router.post('/feedback/:message_id', async (req, res) => {
  try {
    const { message_id } = req.params;
    const { rating, user, content } = req.body;

    if (!user || !rating || !message_id) { 
      return res.status(400).json({ error: '缺少必要参数', message: 'user, rating 和 message_id 是必需的' });
    }

    const url = `${API_CONFIG.BASE_URL}${API_CONFIG.ENDPOINTS.FEEDBACK.replace(':message_id', message_id)}`;
    
    console.log('向Dify API发送消息反馈请求:', url, JSON.stringify({ rating, user, content }));

    const response = await axios({
      method: 'POST',
      url: url,
      data: { rating, user, content },
      headers: API_CONFIG.getHeaders(),
      timeout: API_CONFIG.REQUEST_TIMEOUT || 10000
    });
    res.json(response.data); 
  } catch (error) {
    console.error('消息反馈错误:', error.message);
    const statusCode = error.response?.status || 500;
    const errorMessage = error.response?.data?.message || error.message;
    const errorCode = error.response?.data?.code || 'feedback_error';
    res.status(statusCode).json({
      error: '消息反馈失败',
      message: errorMessage,
      code: errorCode
    });
  }
});

// 获取建议问题 (Agent模式下也可能需要)
router.get('/suggested/:message_id', async (req, res) => {
  try {
    const { message_id } = req.params;
    const { user } = req.query; 

    if (!user || !message_id) { 
      return res.status(400).json({ error: '缺少必要参数', message: 'user 和 message_id 是必需的' });
    }

    const url = `${API_CONFIG.BASE_URL}${API_CONFIG.ENDPOINTS.SUGGESTED_QUESTIONS.replace(':message_id', message_id)}`;
    
    console.log('向Dify API获取建议问题请求:', url, 'User:', user);

    const response = await axios({
      method: 'GET',
      url: url,
      params: { user },
      headers: API_CONFIG.getHeaders(),
      timeout: API_CONFIG.REQUEST_TIMEOUT || 10000
    });
    res.json(response.data); 
  } catch (error) {
    console.error('获取建议问题错误:', error.message);
    const statusCode = error.response?.status || 500;
    const errorMessage = error.response?.data?.message || error.message;
    const errorCode = error.response?.data?.code || 'suggested_error';
    res.status(statusCode).json({
      error: '获取建议问题失败',
      message: errorMessage,
      code: errorCode
    });
  }
});

module.exports = router;
