# 书籍人物关系网生成工具

输入一本书的书名，AI 自动分析书中人物关系，生成可交互的蜘蛛网/知识图谱可视化页面。

## 功能特性

- 输入书名，AI 自动分析人物关系
- 蜘蛛网式可视化展示，支持缩放、拖拽
- 人物节点大小反映重要程度，不同阵营用不同颜色区分
- 点击人物节点查看详情（简介、关键事件、相关人物）
- 点击关系线查看关系说明
- 本地缓存，避免重复生成
- 支持导入/导出 JSON 数据
- 深色主题，玻璃拟态风格

## 环境要求

- Node.js >= 18
- npm >= 9

## 安装步骤

```bash
# 1. 安装根目录依赖
npm install

# 2. 安装前端和后端依赖
npm run install:all
```

## API Key 配置

本工具需要配置一个 AI 大模型的 API Key 才能使用分析功能。

```bash
# 1. 复制环境变量模板
cp backend/.env.example backend/.env

# 2. 编辑 backend/.env，填写你的 API Key
```

### 支持的 AI 服务商

在 `backend/.env` 中配置：

| 服务商 | AI_PROVIDER | AI_BASE_URL | AI_MODEL |
|--------|------------|-------------|----------|
| OpenAI | openai | https://api.openai.com/v1 | gpt-4o-mini |
| DeepSeek | openai | https://api.deepseek.com | deepseek-chat |
| 其他兼容 OpenAI 的服务 | openai | 对应的 API 地址 | 对应的模型名 |

示例配置（使用 DeepSeek）：
```
AI_PROVIDER=openai
AI_API_KEY=sk-your-deepseek-key
AI_BASE_URL=https://api.deepseek.com
AI_MODEL=deepseek-chat
PORT=3001
```

## 启动方法

```bash
# 同时启动前端和后端
npm run dev
```

启动后：
- 前端页面：http://localhost:5173
- 后端 API：http://localhost:3001

也可以分别启动：
```bash
npm run dev:frontend   # 仅启动前端
npm run dev:backend    # 仅启动后端
```

## 使用说明

1. 在顶部输入框输入书名（如"红楼梦"、"三国演义"）
2. 点击「生成关系网」按钮
3. 等待 AI 分析完成（约 10-30 秒）
4. 在左侧人物列表中点击人物查看详情
5. 在中间图谱中点击节点查看详情
6. 点击关系线查看关系说明
7. 使用鼠标滚轮缩放，拖拽移动画布
8. 点击右下角按钮重新布局或适应画布

## 项目结构

```
book-character-map/
├── frontend/              # 前端（React + Vite + TypeScript）
│   ├── src/
│   │   ├── components/    # React 组件
│   │   ├── types/         # TypeScript 类型定义
│   │   ├── utils/         # 工具函数
│   │   ├── App.tsx        # 主应用组件
│   │   └── main.tsx       # 入口文件
│   └── package.json
├── backend/               # 后端（Express + TypeScript）
│   ├── src/
│   │   ├── routes/        # API 路由
│   │   ├── services/      # AI 服务
│   │   ├── prompts/       # AI 提示词模板
│   │   ├── storage/       # 本地缓存
│   │   └── index.ts       # 服务入口
│   └── package.json
├── data/cache/            # 本地缓存目录
├── package.json           # 根配置
└── README.md
```

## 常见问题

### Q: 启动后提示 AI_API_KEY 未配置
A: 请复制 `backend/.env.example` 为 `backend/.env`，并填入你的 API Key。

### Q: 分析时报错 "请求失败"
A: 请检查：
1. API Key 是否正确
2. 网络是否能访问对应的 AI 服务
3. API 账户是否有余额

### Q: 如何切换 AI 服务商？
A: 修改 `backend/.env` 中的 `AI_BASE_URL` 和 `AI_MODEL` 即可。

### Q: 已生成的数据如何重新分析？
A: 在输入框输入同一书名，点击「重新生成」按钮即可。

### Q: 如何导入别人分享的数据？
A: 将 JSON 文件放到 `data/cache/` 目录下，或使用页面上的导入功能（开发中）。
