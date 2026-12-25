<p align="center">  
  <img src="public/figures/bigsleep.png" width="140" alt="大睡学家">  
</p>

<h1 align="center">BSTI · 大睡人格测试</h1>  
<p align="center"><em>Big Sleep Type Indicator</em></p>

<p align="center">  
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/License-MIT-211e18.svg"></a>  
  <img alt="15 题 · 2–3 分钟" src="https://img.shields.io/badge/15 题-2–3 分钟-f4e3aa">  
  <img alt="32 常规 + 2 隐藏人格" src="https://img.shields.io/badge/人格-32 常规 + 2 隐藏-5754bc">  
</p>

<p align="center"><strong>AI 都替你干活了，你怎么还没睡？</strong></p>

<p align="center">
  <a href="https://bsti-bigsleep.gicp.fun/"><strong>▶ 在线测试（国内入口）</strong></a><br>
  <a href="https://wmzfighting.github.io/bsti-bigsleep/">备用入口 · GitHub Pages</a>
</p>

<p align="center">
  <a href="https://bsti-bigsleep.gicp.fun/"><img src="public/qr.png" width="124" alt="扫码打开 BSTI 大睡人格测试"></a>
</p>

> 把更好的身体留给更强的模型。  
> —— 大睡理论

**BSTI** 是一项关于「你到底怎么睡」的娱乐性格测试，研究对象是 AI 时代依然没睡的碳基生命。  
不是 MBTI，也不是心理测评，不测性格好坏，只测你今晚打算怎么睡。

全卷 15 题、约 2–3 分钟，共 32 种常规人格 + 2 种隐藏人格。每种人格都有独立的枕头形象、评语和睡眠搭子，  
结果可以存成一张图发出去。

## 题目长这样

<p align="center">  
  <img src="examples/q01.png" width="32%" alt="第 1 题 · 凌晨 1 点，47 个博主同时推 GPT-7">  
  <img src="examples/q13.png" width="32%" alt="第 13 题 · 你妈在家庭群转发《长期熬夜的 10 大危害》">  
  <img src="examples/q15.png" width="32%" alt="第 15 题 · 最后一题，没有题干，凭本能选">  
</p>

## 三款结果卡

### 档案

<p align="center">  
  <a href="examples/doctor.png"><img src="examples/doctor.png" width="32%" alt="手搓被判 AI · 实验 AI 做了，论文 AI 写了，延毕留给我了。"></a>  
  <a href="examples/wait.png"><img src="examples/wait.png" width="32%" alt="等等党 · 这活不值得干，等下一代模型。"></a>  
  <a href="examples/deadline.png"><img src="examples/deadline.png" width="32%" alt="死线战士 · deadline 前一晚，是我的算力峰值。"></a>  
</p>

### 海报

<p align="center">  
  <a href="examples/handmade.png"><img src="examples/handmade.png" width="32%" alt="手搓党 · 这句话是我自己写的，错别字为证。"></a>  
  <a href="examples/bigsleep.png"><img src="examples/bigsleep.png" width="32%" alt="大睡学家 · AI 负责卷，人类负责睡。"></a>  
  <a href="examples/npc.png"><img src="examples/npc.png" width="32%" alt="组会演员 · 嗯嗯，好的老师，我下去改。"></a>  
</p>

### 鉴定书

<p align="center">  
  <a href="examples/newchat.png"><img src="examples/newchat.png" width="32%" alt="新对话 · 每天醒来，都是新开一个对话。"></a>  
  <a href="examples/sleepwalker.png"><img src="examples/sleepwalker.png" width="32%" alt="梦游家 · 我睡了，但我的 agent 还在卷。"></a>  
  <a href="examples/macmini.png"><img src="examples/macmini.png" width="32%" alt="本体人 · 我的本体是 Mac mini，7×24，不关机。"></a>  
</p>

## 特性

- **34 种人格** — 32 常规 + 2 隐藏，每种都有独立形象、金句、评语、伪指标和睡眠搭子
- **15 题 2–3 分钟** — 没有标准答案，选那个更像你的
- **三款结果卡** — 档案 / 海报 / 鉴定书，带可扫二维码，随时切换
- **藏了东西** — 隐藏人格和徽章，触发条件不公开
- **单文件离线** — `dist/index.html` 约 1.3MB，双击即玩，不联网

---

## 快速开始

```bash
git clone https://github.com/wmzfighting/bsti-bigsleep.git
cd bsti-bigsleep

npm install
npm run build   # 生成 dist/index.html（单文件）
npm test        # 校验题库 / 人格可达性 / 配图 / 彩蛋
```

不想装环境：直接双击仓库里的 `dist/index.html`。

## 改成你自己的测试

内容全在 `data/` 下，改 JSON 即可，不用动代码：

| 文件                        | 管什么                                     |
| ------------------------- | --------------------------------------- |
| `data/questions.json`     | 15 道题、选项、每个人格指向、场景换皮                    |
| `data/personalities.json` | 人格：词码 / 中文名 / 金句 / 评语 / 伪指标 / 睡眠搭子 / 权重 |
| `data/share-copy.json`    | 三款结果卡上的短文案                              |
| `data/config.json`        | 站点地址 `site.url`、首页文案、计分参数、彩蛋条件、玩法说明、免责声明           |

改完跑 `npm test`，它会检查题数与题型、人格是否全部可达、对家引用是否存在、配图是否齐全、彩蛋能否触发。改了 `site.url` 的话先跑 `npm run qr` 重新生成结果卡二维码与 `public/qr.png`，再 `npm run build`。

## 项目结构

```
bsti-bigsleep/
├── data/            # 内容层：题目 / 人格 / 分享文案 / 配置
├── src/             # 引擎与界面（原生 JS，无框架）
├── public/          # 角色 PNG + 二维码 + 结果卡后备字体（OFL）
├── scripts/         # build.mjs（单文件构建）· validate.js（npm test）
├── dist/index.html  # 构建产物：单文件网页
└── examples/        # README 用的截图
```

## 部署

`dist/index.html` 是自包含单文件，丢到任何静态托管即可（GitHub Pages / Cloudflare Pages / 自己的服务器）。

## 技术栈

原生 JavaScript（无框架）· Canvas 2D（结果卡）· esbuild（打包）· 运行时零依赖

## 致谢

- SBTI 原作者：B 站 [@蛆肉儿串儿](https://space.bilibili.com/417038183)
- [ChuangBTI](https://github.com/ktwu01/ChuangBTI)（MIT）：数据驱动静态人格测试的结构参考

## 声明

纯属娱乐，没有科学依据，不是心理测评。鉴定书、编号和各项指标都是编的。

## License

[MIT](LICENSE) · 字体与素材说明见 [NOTICE](NOTICE)
