# Snowletter · 雪中来信

[制作一个水晶球](https://zhinxinliu666-cmd.github.io/snowletter/) · [拆开一封示例](https://zhinxinliu666-cmd.github.io/snowletter/#example)

上传照片，写下祝福，生成可以发给朋友的二维码贺卡。拖动水晶球可以旋转视角，按住再松手可以扬雪，还可以依次点亮照片、小屋和火车。支持触屏、鼠标和键盘。

## 分享

- 使用示例照片并写一段短祝福时，浏览器会直接生成链接。文字编码在地址的片段中，没有加密。
- 选择自己的照片或写长信时，GitHub Pages 版会在本地压缩照片、加密内容，将密文发到现有的 Snowletter 存储服务。解密密钥在链接的片段中。接收人需要能访问这项服务。
- 拿到完整链接或二维码的人都可以查看内容。请只发给希望分享的人。分享时要保留井号后面的完整内容。
- 可以保存包含正文的图片或独立的互动 HTML 文件。这两种方式无需在线寄存。服务不可用时也能用。主动选择旧站表单寄出时会将原稿提交给旧站，由旧站保存并生成收信地址。

## 开发

推荐 Node.js 24。项目没有需要安装的依赖。

```sh
npm run build
npm test
npm run dev
```

本地预览地址为 `http://localhost:5173/`。本地模拟存储写入已被 Git 忽略的 `.preview-data/`。预览项目子路径可以用静态服务器打开 `dist/pages/`。这个静态版本默认连接现有服务，测试请使用示例素材。

## 发布

在分支上改代码并向 `main` 提交 Pull Request。工作流先构建并运行测试，合并到 `main` 后发布 `dist/pages/index.html`。只部署静态前端。存储服务独立运行，修改 `server/` 后需要单独更新服务。

| 目录 | 内容 |
| --- | --- |
| `web/` | 交互、WebGL 着色器、Canvas 回退、二维码、贺卡导出 |
| `art/` | 公开示例素材和字体 |
| `server/` | 原有寄信接口与存储逻辑 |
| `scripts/` | 离线打包与本地预览 |
| `tests/` | 动画、收信、二维码和存储回归测试 |

字体授权见 [art/font-licenses.txt](art/font-licenses.txt)。二维码实现及 MIT 许可见 [web/vendor/qr.js](web/vendor/qr.js)。
