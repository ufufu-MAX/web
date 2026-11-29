# UFUFU MAX // 20 y.o. Interactive Digital Playground

年轻、轻快、可玩性拉满的交互式个人网站，专为 **0.5 vCPU / 1 GB RAM / 20 GB SSD** 云服务器做过极致轻量优化。

## 核心交互亮点

- **三套实时可玩交互画布**（底部控制台一键切换，支持「✨ 玩纯画布」隐藏前景自由把玩）：
  1. **磁力点阵**：全屏弹簧物理点阵，鼠标移动牵引发光向量，点击任意空白处发射弹性波纹。
  2. **液态极光**：手写原生 **WebGL GLSL** 流体着色器，随日间/暗夜主题自动切换配色，指针弯曲霓虹流场并支持点击扩散脉冲。
  3. **重力贴纸**：2D 物理碰撞弹球贴纸（`20 y.o.`、`STM32`、`C/C++`、`RTOS` 等），点击投放更多贴纸并用鼠标把它们拨飞碰撞。
- **首页模块化交互 Bento 游乐场**：
  - **可涂鸦 8×8 LED 像素矩阵**：支持一键切换 `20 / ⚡ / ♥ / U` 预设，也可以直接按住拖动自由绘制像素画。
  - **动态标语 + 上海实时时钟 + 可放彩纸的 `20 y.o.` 贴纸徽章**。
  - **交互式技术栈标签** + **实体按压感「⚡ 充点电」街机按钮**（附彩纸特效与本地计数）。
  - **零资源 Web Audio 合成音效开关**（`🔇 音效 / 🔊 音效开`），无须加载任何音频文件。
  - **日间工作室 / 暗夜模式** 一键切换 + 3D 视差微倾卡片。
- **单页无缝切换**：主页 / 作品（含分类筛选与详情弹窗）/ 随记（兼容原有 `ufufu-learning-journal-v1` 本地存储、支持搜索、筛选、二次确认删除及 JSON 导入导出）/ 关于。

## 面向 0.5v1G20SSD 的性能设计

- 零后端进程、零数据库、零框架打包、零外部大图/字体阻塞；全部动效在访客浏览器端 GPU/Canvas 运行，服务器 CPU 接近 `0%`。
- 全站仅 4 个静态文件（`index.html`、`style.css`、`playground.js`、`app.js`），开启 Gzip 后传输仅约 **30 KB**。
- `nginx.conf` 针对 0.5v1G 调优（`worker_processes 1` + `gzip_comp_level 6` + 静态缓存），Docker 运行内存约 **10–15 MB**。

## 部署方式

### Docker（端口 3000）

```bash
docker build -t ufufu-playground .
docker run -d --name ufufu-playground --restart unless-stopped -p 80:3000 --memory 64m ufufu-playground
```

### 本地直接预览

直接双击 `index.html` 即可体验完整交互。
