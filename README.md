# Eagle 插件：多图合并为 PDF（Combine Images to PDF）

在 Eagle 中选中多张图片，一键导出为单个 PDF，并在导出完成后自动导入回 Eagle。

## 功能（MVP）

- 入口：在 Eagle 选中条目后，通过右键菜单 → 插件（Plugins）启动本插件
- 校验：至少需要 2 张可导出的图片
- 顺序：按 Eagle 当前显示顺序导出（所见即所得）
- 输出：每张图片一页；默认 `contain`（不裁切），支持 `cover`（铺满裁切）与页边距
- 路径：输出路径自动生成（同一来源文件夹则输出到该文件夹；来源多个文件夹则输出到 `Uncategorized`）
- 进度：导出进度可见，支持取消
- 后处理：导出成功后自动导入回 Eagle，可选导出后打开/在文件夹中显示

## 支持格式

- `jpg/jpeg/png/webp/gif`
  - GIF：默认取第一帧导出为静态页面
- `heic/heif`：当前版本未保证支持（会被跳过并提示）

## 安装与使用

1. 克隆或下载本仓库
2. 安装依赖并构建（生成 `dist/plugin.js`）：
   - `npm install`
   - `npm run build`
3. 在 Eagle 中安装本地插件（选择包含 `manifest.json` 的文件夹）
4. 在 Eagle 中选中 ≥2 张图片 → 右键 → 插件（Plugins）→ **多图合并为 PDF**
5. 在弹窗内调整导出设置 → 导出（输出路径会自动显示在“输出（自动）”里）

## 开发

- `npm run dev`：监听并增量构建到 `dist/plugin.js`
- 修改代码后，在 Eagle 里重新打开插件窗口即可加载最新脚本（不同版本的 Eagle 可能需要关闭窗口再打开）

## 日志

插件会将导出日志写入 Eagle 的 `userData` 目录下：

- `CombineImagesToPDF/export.log`

可用于反馈问题时定位原因（路径以 `eagle.app.getPath('userData')` 为准）。

## 第三方依赖

- PDF 生成使用 `pdf-lib`（MIT），详见 `THIRD_PARTY_NOTICES.md`。
