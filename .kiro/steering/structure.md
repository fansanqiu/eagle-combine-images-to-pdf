# 项目结构

## 目录组织

```
.
├── src/
│   └── plugin.js          # 主逻辑（导出、UI 交互、状态管理）
├── css/
│   └── style.css          # 样式文件
├── _locales/
│   ├── en.json            # 英文翻译
│   └── zh_CN.json         # 中文翻译
├── dist/                  # 构建产物（自动生成）
│   └── plugin.js
├── index.html             # 插件 UI 入口
├── manifest.json          # Eagle 插件配置
├── logo.png               # 插件图标
├── package.json           # 依赖和脚本
├── PRD.md                 # 产品需求文档
└── README.md              # 使用说明

```

## 核心文件说明

### manifest.json
- 插件元数据（ID、版本、名称、描述）
- 多语言配置（en/zh_CN）
- 主窗口配置（尺寸：560x640）

### src/plugin.js
- **状态管理**：`state` 对象（选中项、可导出项、导出状态）
- **DOM 引用**：`dom` 对象（UI 元素缓存）
- **核心功能**：
  - `refreshSelection()`：刷新选中项并校验
  - `exportPdf()`：导出 PDF 主流程
  - `decodeImageToPngBytes()`：图片格式转换
  - `computePlacement()`：计算图片在页面中的位置（contain 模式）
- **工具函数**：路径处理、文件冲突解决、日志记录

### index.html
- 卡片式布局：选择信息、进度、结果
- 数据绑定：`data-i18n` 属性用于多语言
- 按钮：刷新、导出、取消、关闭、打开 PDF、在文件夹中显示

## 约定

- **支持格式**：`SUPPORTED_EXTS` 常量定义（jpg/jpeg/png/webp/gif）
- **文件命名**：`Eagle Export YYYY-MM-DD HHmm.pdf`
- **日志路径**：`{userData}/CombineImagesToPDF/export.log`
- **Uncategorized 路径**：`{userData}/CombineImagesToPDF/Uncategorized`
- **错误处理**：统一使用 `humanizeError()` 转换错误信息
