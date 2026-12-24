# Snowletter · 雪中来信

[制作一个水晶球](https://zhinxinliu666-cmd.github.io/snowletter/) · [拆开一封示例](https://zhinxinliu666-cmd.github.io/snowletter/#example)

[Make a card in English](https://zhinxinliu666-cmd.github.io/snowletter/en/?write=1) · [Open an English example](https://zhinxinliu666-cmd.github.io/snowletter/en/#example)

上传照片，写下祝福，生成可以发给朋友的二维码贺卡。拖动水晶球可以旋转视角，按住再松手可以扬雪，还可以依次点亮照片、小屋和火车。支持触屏、鼠标和键盘。

© 2026 刘芷欣 · Zhixin (Jasmine) Liu · [版权与署名 / Copyright & Attribution](#credits)

## 手机收信与回寄

点水晶球上方的「拆开贺卡」读信。点右上角「看照片」可单独查看和保存照片。贺卡大图和照片均可点按放大、拖动查看。点「保存来信」可保存含正文的图片。想给朋友送祝福，点水晶球下方或信末的「我也寄一张贺卡」，进入[空白写信页](https://zhinxinliu666-cmd.github.io/snowletter/?write=1)。新草稿独立保存，刷新后可继续写。制作时点「预览收礼效果」可以试读，点「返回继续编辑」保留原稿。

选好照片、写完祝福，点「生成贺卡并分享」。可以切换「扫码贺卡」和「高清图 · 含正文」。二维码尚未返回时，650 毫秒后开始绘制本地信纸，后续不会自动替换已经显示的图。如果寄存超时、网络短暂中断或服务端临时出错，页面会自动重试一次，复用同一份密文。收到二维码后点「查看二维码」。收信人长按识别即可打开。只想保存图片可直接点编辑区的「保存高清图」，无需寄存。

在手机上点贺卡可以放大，长按保存或用系统分享、复制、下载。按钮按浏览器支持情况显示。「单独看照片」显示制作时处理的照片。短笺和普通扫码图默认输出 1800 × 2400 JPEG，长信分页输出 1620 × 2160 JPEG。内存不足时会尝试降低一级分辨率。背景加载较慢时可先用内置素材，高清背景完成后可手动更新。

## 声音

收信页会尝试播放原创的 6/8 拍圣诞小曲。手机限制自动播放时，轻触水晶球、拆信或点「轻触播放圣诞音乐」即可尝试开启。右上角音符和信纸上的音乐按钮控制配乐，扬声器单独控制互动音效。主动关闭后会记住偏好，切到后台时暂停。手机使用系统媒体播放器直接播放同站的 MP3，互动音效独立合成。播放进度前进后才显示「暂停音乐」。若设备仍无声，可在收信页或信纸中轻触「听不到音乐？换个方式播放」，使用本机生成的 WAV 重新播放，保留信件与照片。桌面端仍默认使用 Web Audio。

## 分享

- 使用示例照片且内容可以放进二维码时，浏览器会直接生成链接。文字编码在地址的片段中，没有加密。
- 选择自己的照片或写下超出二维码容量的长信时，GitHub Pages 版会在本地压缩照片、加密内容，将密文发到现有的 Snowletter 存储服务。解密密钥在链接的片段中。接收人需要能访问这项服务。
- 如果存储服务不可用，仍可保存带正文的高清图或重试二维码。只有手动选择免寄存二维码，才会尝试把自选照片的缩略图和完整文字一起放进二维码。这种预览链接未经加密，收信人无需访问存储服务。发送时请尽量选择原图。若完整内容放不下，仍可直接发送含正文的高清图片或互动文件。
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

## 首屏和加载时间

访问 [计时页](https://zhinxinliu666-cmd.github.io/snowletter/?timing=1) 可在当前设备查看从导航开始到首字节、写信或拆信就绪、水晶球可交互首帧、收信照片就绪和 WebGL 反光效果出现的毫秒数。计时只显示在本地页面。首次访问和已缓存的结果应分开比较。

入口文件包含整套小尺寸纹理，Canvas 先画出可转动的水晶球。随后按屏幕方向加载高清背景，逐层替换细节，同时分帧构建模型和编译着色器。切换渲染器时共用相机、照片、雪粒子和收集进度。扫码打开在线贺卡时优先下载密文，最多推迟高清素材 2.5 秒。导出贺卡时会补齐需要的图片。

更换画面后依次运行 `node scripts/preview-art.cjs` 和 `node scripts/texture-previews.cjs` 重新生成首屏素材。仅重新生成时需要 `@napi-rs/canvas@0.1.100`，日常构建直接使用仓库里的生成结果。

修改乐谱后，用安装了 FFmpeg 和 libmp3lame 的环境执行 `node scripts/carol.cjs`，更新 `art/noel.mp3`。日常构建使用仓库中的音频，离线导出会将它和其他素材一起嵌入。

## 发布

在分支上改代码并向 `main` 提交 Pull Request。工作流先构建并运行测试，合并到 `main` 后发布 `dist/pages/` 中的入口和带内容指纹的素材。只部署静态前端。存储服务独立运行，修改 `server/` 后需要单独更新服务。

| 目录 | 内容 |
| --- | --- |
| `web/` | 交互、WebGL 着色器、Canvas 回退、二维码、贺卡导出 |
| `art/` | 公开示例素材和字体 |
| `server/` | 原有寄信接口与存储逻辑 |
| `scripts/` | 离线打包与本地预览 |
| `tests/` | 动画、收信、二维码和存储回归测试 |

字体授权见 [art/font-licenses.txt](art/font-licenses.txt)。二维码实现及 MIT 许可见 [web/vendor/qr.js](web/vendor/qr.js)。

<a id="credits"></a>

## Copyright & Attribution · 版权与署名

© 2026 刘芷欣 · Zhixin (Jasmine) Liu

《雪中来信》（Snowletter）是我创作的互动水晶球贺卡项目。欢迎你免费制作、保存和分享个人贺卡，把一场雪寄给想念的人。你上传的照片和写下的信件仍归各自的权利人所有。

欢迎学习、交流和非商业二次开发。使用本项目的代码或原创资源时，请保留作者姓名和[项目来源](https://github.com/zhinxinliu666-cmd/snowletter)，并明确说明你的修改与贡献。

未经许可，请勿原样或仅作表面修改后重新发布本项目。请勿将本项目作为自己的原创成果用于竞赛、学术提交、作品集或商业展示。

**将本项目的代码或原创资源用于商业用途，须事先获得作者的书面同意。注明来源或保留署名不能替代授权。**

第三方组件和字体适用各自的许可，详见[二维码组件](web/vendor/qr.js)和[字体许可](art/font-licenses.txt)。

### English

I created Snowletter as an interactive snow globe for sending personal greetings. You are welcome to make, save and share personal cards for free. Photos and messages belong to their respective rights holders.

I welcome learning, discussion and noncommercial development. When using my code or original assets, retain the author’s name, link to [this repository](https://github.com/zhinxinliu666-cmd/snowletter) and clearly describe your changes and contributions.

Please obtain permission before republishing this project unchanged or with only superficial edits. Do not present it as your own original work in competitions, academic submissions, portfolios or commercial showcases.

**Any commercial use of this project’s code or original assets requires the author’s prior written permission. Credit alone does not grant that permission.**

The [QR code library](web/vendor/qr.js) and [fonts](art/font-licenses.txt) remain under their own licenses.
