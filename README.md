# ufufu // Personal Playground & Arcade

面向 **0.5 vCPU / 1 GB RAM / 20 GB SSD** 云服务器打造的轻量交互个人主页与街机小游戏游乐场。

## 核心内容

- **个人名片与直达联系方式**（主页、联系页与右上角弹窗均可一键复制）：
  - 手机 / 微信同号：`15165449010`
  - QQ：`2247542131`
  - GitHub：`https://github.com/ufufu-MAX`
- **内置 4 款原生 Canvas 街机小游戏**（`游戏厅` 标签页，支持键鼠与手机触屏按键，本地保存最高分，配合底部 `🔊 音效` 可开启零素材 Web Audio 复古音效）：
  1. **🦖 小恐龙狂奔**：经典横版跳仙人掌、下蹲躲飞鸟，每 500 分自动切换昼夜。
  2. **🍄 超级冒险**：马里奥风格横版闯关，顶问号箱吃金币、跳水管、踩蘑菇怪、冲刺旗杆进入下一关。
  3. **🧱 霓虹打砖块**：鼠标/手指顺滑控板碎砖连击、接住 `WIDE` 宽板道具。
  4. **🐍 霓虹贪吃蛇**：发光苹果加速成长与穿墙玩法。
- **三套实时可玩交互画布**（底部浮动控制台一键切换，支持「✨ 玩纯画布」与日间/暗夜双主题）：
  - **磁力点阵** / **液态极光 (WebGL)** / **重力贴纸**

## 0.5v1G20SSD 云服务器部署

全站纯静态 5 个文件（`index.html`、`style.css`、`playground.js`、`games.js`、`app.js`），零后端与零框架依赖，所有渲染与小游戏逻辑在访客浏览器端运行，服务器 CPU 接近 `0%`，Nginx Alpine 容器内存仅约 **10–15 MB**。

```bash
docker build -t ufufu-site .
docker run -d --name ufufu-site --restart unless-stopped -p 80:3000 --memory 64m ufufu-site
```

本地可直接双击 `index.html` 打开预览与游玩。
