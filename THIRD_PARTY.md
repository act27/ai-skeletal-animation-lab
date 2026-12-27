# 许可、署名与使用范围

[MIT](LICENSE) 适用于本仓库原创的程序、文字、测试、NOVA 人物与本项目创作的美术部分。第三方内容沿用原许可。使用组合文件时请保留对应素材的来源、署名、许可和改动说明。

## 人体动作与角色

| 范围 | 来源与适用许可 | 本项目的处理 |
| --- | --- | --- |
| `assets/motion/*.glb` 中的新增动捕片段，`catalog.json` 中相应的接触数据，`locomotion.bin`、`locomotion.json` 和 `sole.json` 中的动作衍生数据 | [Open Motion Project, ACCAD / The Ohio State University](https://accad.osu.edu/research/motion-lab/mocap-system-and-data) · [CC BY 3.0 Unported](https://creativecommons.org/licenses/by/3.0/) | 校准骨架和坐标，重定向、重采样、估计接触，修正骨盆与脚踝并提取动作匹配特征。具体片段、哈希及改动见[目录](assets/motion/catalog.json)。 |
| 灰衫、针织衫与户外服网格、贴图及原配走跑 | [Grab3D](https://grab3d.com/license/) · [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | 调整权重、切线和节点层级。三个人物的原始页面见[动作包说明](assets/motion/README.md)。 |
| `assets/Harbor.glb` 的基础人体、形态目标和基础权重 | MakeHuman Team / [MPFB2 资产许可 C、D 节](https://github.com/makehumancommunity/mpfb2/blob/master/LICENSE.md) · [CC0 1.0](licenses/CC0-1.0.md) | 在 Blender 中调整体形与绑定，制作服装、鞋、手套等。仓库不包含 MPFB2 程序。 |
| [连续动作预览图](docs/live-preview.jpg) | 上述 Grab3D 灰衫与 ACCAD 动作，渲染预览按 [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) 共享 | 本项目在 Three.js 中加载重定向结果并叠加接触、路线和回放信息。 |

可随动作衍生文件保留以下署名。原作者与机构没有为本项目背书。

> Open Motion Project by ACCAD / The Ohio State University. [Source](https://accad.osu.edu/research/motion-lab/mocap-system-and-data) · [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Retargeted, resampled and contact-corrected by AI Skeletal Animation Lab. Includes derived motion features and rendered previews.

## 方法与外部依赖

- 动作匹配特征和检索对照使用 Daniel Holden 的 [Motion Matching](https://github.com/orangeduck/Motion-Matching/tree/57b7250e0d34a4e456a34d47e24c2f05fdcc711e)。保留 [Copyright (c) 2021 Daniel Holden 和 MIT 声明](licenses/Motion-Matching-MIT.txt)。没有附带该示例的角色、训练数据或动作库。
- 运行时依赖由 [npm 锁文件](package-lock.json) 固定。Three.js、esbuild、Puppeteer 等各自沿用其许可证，构建产物和 node_modules 不在仓库中。
- 文档中的第三方文章、论文、软件、商标与角色名归各自权利人所有。研究脚本有的需要单独下载数据或在 Blender 里运行，使用者须遵守各来源的授权。仅用于试用评估的角色与原始实验档案均不在发行范围内。
