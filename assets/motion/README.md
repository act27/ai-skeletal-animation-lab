# 真人动作研究副本

在项目根目录执行 `npm ci` 安装依赖。启动项目根目录的“启动真人动作.command”，或执行 `npm start` 后访问 http://127.0.0.1:4173/motion.html 。独立 GLB 也能导入 Blender，切到动作编辑器，按下表的编号查动作。灰衫默认走转跑，针织衫默认自然走，户外服默认起跑。包中另保留各自原有的 run 与 walk 供对照。

| 文件 | 追加片段 | 模型来源 |
| --- | ---: | --- |
| [gray.glb](gray.glb) | 44 | [Grab3D 灰衫](https://grab3d.com/models/characters/man-in-t-shirt/) |
| [sweater.glb](sweater.glb) | 9 | [Grab3D 针织衫](https://grab3d.com/models/characters/woman-in-sweater/) |
| [explorer.glb](explorer.glb) | 12 | [Grab3D 户外服](https://grab3d.com/models/characters/jungle-explorer/) |

角色及原配走跑来自 Grab3D，[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)。原角色为 24 骨自动绑定。副本保留服饰、原贴图、原三角形及基础骨架，补充分离切线不连续的顶点、MikkTSpace 切线、蒙皮权重归一、鞋跟权重修正与网格父级调整。不得将这些角色误当作已验证有手指驱动的真人扫描件。

追加的动作改编自 [Open Motion Project，ACCAD / The Ohio State University](https://accad.osu.edu/research/motion-lab/mocap-system-and-data)，原动作为 [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)。在实验室本地校准肢段、转换坐标、重定向、估计接触、调整骨盆与脚踝、求解逆运动学并转成 120 Hz。保留根位移，单位米，Y 朝上，初始朝向 +Z。没有官方背书。文件内 asset.extras 和每个 animation.extras 也保留来源与变更。按 59 份互不相同的源动捕制作 65 组动作和角色组合，共 341.25 秒。分段回放，未把不同片段的任意首尾强制拼成循环。

编号第一位 m、p、f 对应 Male1、Male2、Female1。中段为原片编号。末尾 A、B、C 对应表中三套角色。完整名称、采样率、帧数、接触事件与各源哈希见 [catalog.json](catalog.json)。例如 m-C05-A 是走转跑，m-C02-A 是跑停，m-C17-A 是跑步掉头。事件值 1 表示左支撑，2 表示右支撑，3 表示双支撑，0 表示未检出支撑。仅是动捕和网格上的估计。不能据此证明真实受力、关节安全或与真人完全一致。

[复现、绑定排错与动作评估](../../docs/动作包与回放.md)。本地试用、另有许可的模型与来源不明的动作均未放入本目录。

## 连续动作

除标准 glTF 外，locomotion.bin 和 locomotion.json 是 42 段同一名男演员的 60 Hz 根运动、接触和动作匹配特征。sole.json 包含灰衫的鞋底网格索引、代表点和每一帧双脚离地参考。只在角色、原动画轨、变形顶点索引与姿势顺序相同的情况下使用。重建顺序和原版代码出处见[动作检索](../../docs/真人动作检索与打断.md)与[固定帧中断](../../docs/固定帧中断与承重.md)。保留 ACCAD 和 Grab3D 来源与改动说明。
