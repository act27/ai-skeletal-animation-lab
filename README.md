# AI 骨骼动画实验室

在跑动中突然要求角色左跨，右脚还没落地，下一帧应该发生什么？

这里有一套能在浏览器里操作的三维动作实验台。用中文编排走、跑、转向与下蹲，在任意帧改指令，切换两版控制器，逐帧看支撑脚、摆腿和身体重心如何变化。附 Three.js 运行时代码、Blender 建模与重定向脚本，以及记录失败案例的[中文研究笔记](docs/README.md)。

![连续动作页的实机画面。左侧编排指令，右侧看人物、轨迹和实际切入时刻](docs/live-preview.jpg)

*截图使用 [Grab3D](https://grab3d.com/license/) 灰衫角色和经重定向的 [Open Motion Project, ACCAD / The Ohio State University](https://accad.osu.edu/research/motion-lab/mocap-system-and-data) 动作。预览图按 [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) 共享。*

## 快速开始

需要 Node.js 22.12 或更新版本、npm 和支持 WebGL 2 的桌面浏览器。预制角色与动作已随仓库提供。日常回放无需 Blender、模型服务或 API 密钥。

```sh
git clone https://github.com/act27/ai-skeletal-animation-lab.git
cd ai-skeletal-animation-lab
npm ci
npm start
```

打开 [连续动作](http://127.0.0.1:4173/live.html)。运行“转弯未完急停”，在角色刚开始转身时按 **S**，再按 **R**。暂停后拖回前几帧，改按 **Q** 左跨。在同一帧切换 **06 原版** 和 **07 承重**，对比鞋底位移和转向惯性。也可直接输入下面这段编排。

```text
站立0.5秒，走2.3秒，跑1.9秒，左转0.7秒，急停1.6秒，走1秒
```

**W / R / S / C** 依次为走、跑、停、蹲，**A / D** 转向，**Q / E** 侧跨，**X / V** 倒走、掉头。空格暂停，方向键逐帧。保存的记录可以重新导入。服务器只监听本机，按 Ctrl+C 退出。macOS 在安装依赖后也可双击根目录的两个 `.command` 启动器。

## 五个实验入口

| 页面 | 可以验证什么 |
| --- | --- |
| [连续动作](http://127.0.0.1:4173/live.html) | 在灰衫角色上，从同一演员的 42 个片段中选择后续动作。检查指令到达和实际切入之间的时间差。 |
| [真人动作](http://127.0.0.1:4173/motion.html) | 三个角色、59 份不同的动捕源片、65 组动作与角色组合。可切到侧面、查看骨架和接触事件。[GLB 导入说明](assets/motion/README.md)。 |
| [动作对照](http://127.0.0.1:4173/) | 比较三套 NOVA 骨架的步态版本，按时间或落地相位对齐。试试“指节版，前掌滚动，侧面，同相位，冲刺”。 |
| [近身训练场](http://127.0.0.1:4173/arena.html) | 用 J、K 连拳和横扫，L、U、I 试技能。点“演练”或重放自己的输入。 |
| [动作穿越场](http://127.0.0.1:4173/traverse.html) | WASD 移动，空格翻越，E 抓绳或松手。对照自动抓绳和手动时机。 |

训练场和穿越场是独立原型，使用各自的动作控制器。中文编排目前使用[受控词表](src/core/intents.js)。任意文本生成、跨角色泛化、复杂场景下的可靠抓握仍有待研究。

## 如何复核

```sh
npm test
npm run test:gait
node tools/transition-audit.js legacy stride
```

第一项检查角色文件、两版控制器的回退打断与记录重播、五个页面的构建和路由。第二项测程序化步态。第三项生成随机指令并把两版的逐指令峰值写入 `实验/`。浏览器实测另需安装 Chrome 或 Chromium，非默认安装位置请将环境变量 `CHROME` 指向可执行文件。

```sh
npm run test:pages
npm run test:live
node tools/motion-qa.js
```

在[八组固定输入](实验/过渡压力汇总-另八组.json)的 1,440 条指令中，每条取最多一秒内的支撑脚单帧滑移峰值，再算第 95 百分位。06 为 52.54 毫米，07 为 23.07 毫米。07 的最坏值仍有 67.86 毫米。后续方案能进一步减少相反承重，却可能让鞋底在接近地面时快速横扫。详见[固定帧打断与承重](docs/固定帧中断与承重.md)。这些是单一人物和平地场景上的压力测试。

## 继续开发

- [动作数据与检索](docs/真人动作检索与打断.md) · [特征索引](src/core/match-index.js) · [控制器](src/core/motion-motor.js) · [回退与接管](src/core/live-session.js)
- [运动员冲刺](docs/从高速摄影到人形冲刺.md) · [人物制作](docs/Blender人物制作.md) · [五指与蒙皮](docs/五指人物迁移与蒙皮复核.md)
- [游戏案例](docs/3A动作案例.md) · [工具与开源项目](docs/AI工具与开源地图.md) · [研究目录](docs/README.md)

核心页面直接使用预制文件。重建动捕库、Blender 复拍和外部算法对照需要另备相应依赖和数据。运行涉及本机研究缓存的旧回放工具时可设置 `LAB_RESEARCH=1`，只在可信的本地环境使用。

## 许可

原创代码和文档采用 [MIT](LICENSE)。公开人物、动捕与其衍生文件另有许可。复用素材前请阅读[第三方许可、署名和改动说明](THIRD_PARTY.md)。
