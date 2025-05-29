# Dify Web Chat 应用

基于 Dify API 的 Web 聊天应用，支持 Agent 模式的智能对话。

## 快速开始

### 1. 安装依赖

```bash
npm install
```

### 2. 配置环境变量

复制 `.env.example` 文件并重命名为 `.env`：

```bash
cp .env.example .env
```

然后编辑 `.env` 文件，填入您的 Dify API 配置：

```env
# Dify API 基础URL
BASE_URL=http://your-dify-api-url/v1

# Dify API Key  
API_KEY=app-your-api-key-here

# 可选配置
REQUEST_TIMEOUT=60000
```

### 3. 启动应用

开发模式：
```bash
npm run dev
```

生产模式：
```bash
npm start
```

应用将在 `http://localhost:3000` 启动。

## 配置说明

- **BASE_URL**: 您的 Dify API 服务地址，格式为 `http://your-domain/v1`
- **API_KEY**: 您的 Dify 应用 API Key，格式为 `app-xxxxxxxxxx`
- **REQUEST_TIMEOUT**: 请求超时时间，单位毫秒，默认 60000 (60秒)

## 功能特性

-  支持 Dify Agent 模式对话
-  支持文件上传
-  流式响应
-  对话历史保存
-  语音转文字/文字转语音 #待开发
-  已知问题，模型思考信息会显示出来