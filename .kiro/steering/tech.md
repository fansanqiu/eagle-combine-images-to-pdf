# 技术栈

## 构建系统

- **打包工具**：esbuild
- **目标平台**：Node.js (IIFE 格式)
- **目标版本**：ES2020

## 核心依赖

- **pdf-lib** (^1.17.1)：PDF 生成和图片嵌入
- **esbuild** (^0.27.3)：构建工具

## 运行环境

- Eagle 插件 API（全局对象：`eagle`, `i18next`）
- Node.js 内置模块：`fs`, `path`
- 浏览器 API：Canvas 2D, ImageBitmap, Blob

## 常用命令

```bash
# 安装依赖
npm install

# 开发模式（监听文件变化）
npm run dev

# 生产构建
npm run build

# 清理构建产物
npm run clean
```

## 构建产物

- 输出目录：`dist/`
- 主文件：`dist/plugin.js`（包含 sourcemap）
- 构建模式：bundle + minify

## 代码规范

- 使用 ESLint（禁用 `no-await-in-loop` 等规则）
- 使用 IIFE 包裹避免全局污染
- 使用 `/* global eagle, i18next */` 声明全局变量
