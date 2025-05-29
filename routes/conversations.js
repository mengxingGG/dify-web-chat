const express = require('express');
const axios = require('axios');
const API_CONFIG = require('../config/api');

const router = express.Router();

// 获取会话列表
router.get('/', async (req, res) => {
  try {
    const { user, last_id, limit = 20, sort_by = '-updated_at' } = req.query;

    if (!user) {
      return res.status(400).json({
        error: '缺少必要参数',
        message: 'user参数是必需的'
      });
    }

    const url = `${API_CONFIG.BASE_URL}${API_CONFIG.ENDPOINTS.CONVERSATIONS}`;
    const params = {
      user,
      limit: Math.min(parseInt(limit), 100), // 最大100条
      sort_by
    };

    if (last_id) {
      params.last_id = last_id;
    }

    const response = await axios({
      method: 'GET',
      url: url,
      params: params,
      headers: API_CONFIG.getHeaders()
    });

    res.json(response.data);

  } catch (error) {
    console.error('获取会话列表错误:', error);
    res.status(error.response?.status || 500).json({
      error: '获取会话列表失败',
      message: error.response?.data?.message || error.message
    });
  }
});

// 删除会话
router.delete('/:conversation_id', async (req, res) => {
  try {
    const { conversation_id } = req.params;
    const { user } = req.body;

    if (!user) {
      return res.status(400).json({
        error: '缺少必要参数',
        message: 'user参数是必需的'
      });
    }

    const url = `${API_CONFIG.BASE_URL}${API_CONFIG.ENDPOINTS.CONVERSATIONS}/${conversation_id}`;
    
    const response = await axios({
      method: 'DELETE',
      url: url,
      data: { user },
      headers: API_CONFIG.getHeaders()
    });

    res.status(204).send(); // 成功删除，返回204状态码

  } catch (error) {
    console.error('删除会话错误:', error);
    res.status(error.response?.status || 500).json({
      error: '删除会话失败',
      message: error.response?.data?.message || error.message
    });
  }
});

// 重命名会话
router.post('/:conversation_id/rename', async (req, res) => {
  try {
    const { conversation_id } = req.params;
    const { name, auto_generate = false, user } = req.body;

    if (!user) {
      return res.status(400).json({
        error: '缺少必要参数',
        message: 'user参数是必需的'
      });
    }

    if (!name && !auto_generate) {
      return res.status(400).json({
        error: '缺少必要参数',
        message: '需要提供name参数或设置auto_generate为true'
      });
    }

    const url = `${API_CONFIG.BASE_URL}${API_CONFIG.ENDPOINTS.CONVERSATIONS}/${conversation_id}/name`;
    
    const requestData = { user, auto_generate };
    if (name) {
      requestData.name = name;
    }

    const response = await axios({
      method: 'POST',
      url: url,
      data: requestData,
      headers: API_CONFIG.getHeaders()
    });

    res.json(response.data);

  } catch (error) {
    console.error('重命名会话错误:', error);
    res.status(error.response?.status || 500).json({
      error: '重命名会话失败',
      message: error.response?.data?.message || error.message
    });
  }
});

// 获取会话历史消息
router.get('/:conversation_id/messages', async (req, res) => {
  try {
    const { conversation_id } = req.params;
    const { user, first_id, limit = 20 } = req.query;

    if (!user) {
      return res.status(400).json({
        error: '缺少必要参数',
        message: 'user参数是必需的'
      });
    }

    const url = `${API_CONFIG.BASE_URL}${API_CONFIG.ENDPOINTS.MESSAGES}`;
    const params = {
      conversation_id,
      user,
      limit: Math.min(parseInt(limit), 100) // 最大100条
    };

    if (first_id) {
      params.first_id = first_id;
    }

    const response = await axios({
      method: 'GET',
      url: url,
      params: params,
      headers: API_CONFIG.getHeaders()
    });

    res.json(response.data);

  } catch (error) {
    console.error('获取会话消息错误:', error);
    res.status(error.response?.status || 500).json({
      error: '获取会话消息失败',
      message: error.response?.data?.message || error.message
    });
  }
});

// 获取会话变量
router.get('/:conversation_id/variables', async (req, res) => {
  try {
    const { conversation_id } = req.params;
    const { user, last_id, limit = 20, variable_name } = req.query;

    if (!user) {
      return res.status(400).json({
        error: '缺少必要参数',
        message: 'user参数是必需的'
      });
    }

    const url = `${API_CONFIG.BASE_URL}${API_CONFIG.ENDPOINTS.CONVERSATIONS}/${conversation_id}/variables`;
    const params = {
      user,
      limit: Math.min(parseInt(limit), 100)
    };

    if (last_id) {
      params.last_id = last_id;
    }

    if (variable_name) {
      params.variable_name = variable_name;
    }

    const response = await axios({
      method: 'GET',
      url: url,
      params: params,
      headers: API_CONFIG.getHeaders()
    });

    res.json(response.data);

  } catch (error) {
    console.error('获取会话变量错误:', error);
    res.status(error.response?.status || 500).json({
      error: '获取会话变量失败',
      message: error.response?.data?.message || error.message
    });
  }
});

// 获取消息建议问题
router.get('/messages/:message_id/suggested', async (req, res) => {
  try {
    const { message_id } = req.params;
    const { user } = req.query;

    if (!user) {
      return res.status(400).json({
        error: '缺少必要参数',
        message: 'user参数是必需的'
      });
    }

    const url = `${API_CONFIG.BASE_URL}/messages/${message_id}/suggested`;
    
    const response = await axios({
      method: 'GET',
      url: url,
      params: { user },
      headers: API_CONFIG.getHeaders()
    });

    res.json(response.data);

  } catch (error) {
    console.error('获取建议问题错误:', error);
    res.status(error.response?.status || 500).json({
      error: '获取建议问题失败',
      message: error.response?.data?.message || error.message
    });
  }
});

// 获取应用信息
router.get('/app/info', async (req, res) => {
  try {
    const url = `${API_CONFIG.BASE_URL}${API_CONFIG.ENDPOINTS.INFO}`;
    
    const response = await axios({
      method: 'GET',
      url: url,
      headers: API_CONFIG.getHeaders()
    });

    res.json(response.data);

  } catch (error) {
    console.error('获取应用信息错误:', error);
    res.status(error.response?.status || 500).json({
      error: '获取应用信息失败',
      message: error.response?.data?.message || error.message
    });
  }
});

// 获取应用参数
router.get('/app/parameters', async (req, res) => {
  try {
    const url = `${API_CONFIG.BASE_URL}${API_CONFIG.ENDPOINTS.PARAMETERS}`;
    
    const response = await axios({
      method: 'GET',
      url: url,
      headers: API_CONFIG.getHeaders()
    });

    res.json(response.data);

  } catch (error) {
    console.error('获取应用参数错误:', error);
    res.status(error.response?.status || 500).json({
      error: '获取应用参数失败',
      message: error.response?.data?.message || error.message
    });
  }
});

// 获取应用站点信息
router.get('/app/site', async (req, res) => {
  try {
    const url = `${API_CONFIG.BASE_URL}${API_CONFIG.ENDPOINTS.SITE}`;
    
    const response = await axios({
      method: 'GET',
      url: url,
      headers: API_CONFIG.getHeaders()
    });

    res.json(response.data);

  } catch (error) {
    console.error('获取应用站点信息错误:', error);
    res.status(error.response?.status || 500).json({
      error: '获取应用站点信息失败',
      message: error.response?.data?.message || error.message
    });
  }
});

module.exports = router;
