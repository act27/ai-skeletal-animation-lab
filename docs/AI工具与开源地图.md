# 从一句话到游戏动作，哪些工具值得接进来

核验于 2026-12-26。**优先把意图、支撑和打断条件写成可检查的事件，采样多个动作候选，再决定如何进入和退出。** 同一条“俯身急冲，右脚落地前改向”的描述，离线模型能提议姿势。最终承重脚、改向时机、可移动距离和视角仍要由角色控制器与实际场景确定。

- **要生成动作草案**，先看 MoMask 的 CPU 路线与 Kimodo 的关键帧、末端及路径约束。后者的显存、文本编码器和授权门槛较高。暂未在本机运行这两种生成器。
- **要让 AI 看出问题**，优先读运行时关节、网格和接触，再做多角度图像复核。单目模型会把重甲、遮挡和非标准比例误读为人体。
- **要让玩家及时打断**，可先拿[相位检索](真人动作检索与打断.md)筛掉相反支撑脚，再做短桥段或惯性过渡。拣出候选帧之后还有很大的姿势差。
- **要验证脚滑**，并列看[脚滑复测](固定帧中断与承重.md)的近地、持续承重、进出接触三个窗口。还要看网格检测和录像。仅凭接触标志会漏掉提前擦地。

## 证据和更新办法

下文“文”指官方文档、仓库说明、论文或协议，“源”指另查具体代码或技能文本，“实”指实际运行，“迁”指提取方法后用独立实现做了对照。没有把下载、浏览网页、截图或作者展示计入本机跑通。权重栏的“待核”表示本轮未取得覆盖该制品的明确条款，避免把许可证徽标扩展到所有下载件。面向生产仍应逐项核对实际所用版本、模型、资产和数据来源。

[28 个仓库的完整提交、日期与链接](开源快照.json)由 GitHub 默认分支 HEAD 查询生成，表中短码用于定位该次快照，未必等于本机安装版或网页索引的版本。手册、服务和论文另标版本、年份或本次访问日。拉取固定版本原文时，部分 raw 请求超时，文档和许可改由 GitHub 网页或厂商原站核查。

## 文本、约束、补帧与编辑

| 入口及快照 | 输入、输出与运行条件 | 许可边界和本次取用 |
|---|---|---|
| [Kimodo](https://github.com/nv-tlabs/kimodo) e1c219c，源、迁 | 多段文本、全身姿势、路径、末端约束 → 根平移和关节旋转，常用 NPZ。官方全 GPU 流程约需 17 GB 显存，文本编码器可移到 CPU，未据此推断整套支持 MPS。 | 代码 Apache-2.0。[SOMA-RP v1.2 卡](https://huggingface.co/nvidia/Kimodo-SOMA-RP-v1.2) 标 [NVIDIA Open Model](https://www.nvidia.com/en-us/agreements/enterprise-software/nvidia-open-model-license/)，仓库表中 SMPL-X RP v1 为 NVIDIA R&D。模型卡列出滑脚和场景感知局限。只移植近地脚速定义。 |
| [Kimodo Blender 扩展](https://github.com/atticus-lv/kimodo_motion) 5517e87，文 | Blender 5+ 内生成、重定向。第三方分支声称支持 MPS，建议 Mac 32 GB+，约 25–50 GB 磁盘，需另取文本编码器。 | GPL-3.0-or-later，Kimodo 和 Meta Llama 3 权重各有条款，官方 Llama 下载需授权。可参考把推理环境和 DCC 插件分离的方式。 |
| [HY-Motion 1.0](https://github.com/Tencent-Hunyuan/HY-Motion-1.0) c71ea6c，文 | 短英文动作描述 → 骨架动作。列出 macOS，标准和 Lite 表列最低显存 26/24 GB，统一内存仍需给系统留空间。离线评估须排除远端改写及估时依赖。 | [专用协议](https://github.com/Tencent-Hunyuan/HY-Motion-1.0/blob/master/License.txt) 含地域、分发、输出和规模条件，欧盟、英国及韩国在许可地域外。可借鉴分开描述四肢动作、情绪和镜头。 |
| [MDM](https://github.com/GuyTevet/motion-diffusion-model) ef8edce，文 | 文本或局部动作 → 采样、补全、上半身编辑。官方依赖 CUDA。 | 代码 MIT，预训练权重待核。HumanML3D 与人体模型单列。下一轮可比较保留下肢与整段重生的脚锁成本。 |
| [MoMask](https://github.com/EricGuo5513/momask-codes) 94a6636，源 | 文本和时长 → NPY 关节与 BVH。[推理脚本](https://github.com/EricGuo5513/momask-codes/blob/main/gen_t2m.py) 含 CPU 分支 `--gpu_id -1`，同时输出带 IK 和原始结果。候选优先级高，需核对旧依赖和权重。 | 代码 MIT。权重、CLIP 和数据分别核。适合作同随机种子、同片段、末端约束开关对照。 |
| [MotionGPT](https://github.com/OpenMotionLab/MotionGPT) 001aaca，文 | 动作与语言互转、预测、补帧。PyTorch 及人体模型依赖，未验证本地后端。 | 代码 MIT，权重待核，SMPL 系列和数据另计。把“能复述动作意图”和“画面好看”拆成两项评测。 |
| [Deep Motion Editing](https://github.com/DeepMotionEditing/deep-motion-editing) 74fff8f，文 | BVH → 跨骨架重定向或风格迁移，支持 CPU，依赖较旧。 | 代码 BSD-2-Clause，下载数据和各模型待核。适合比较相同接触节奏下的重甲、轻甲风格差。 |

## 姿态、重定向和运行时

| 入口及快照 | 输入、输出与运行条件 | 许可边界和本次取用 |
|---|---|---|
| [Pose Landmarker](https://developers.google.com/edge/mediapipe/solutions/vision/pose_landmarker?tab=Web) e41c6b6，实 | 图像 → 33 个点。单目预测的稳定性受视角、遮挡与轮廓影响。不能据少量成功帧判断整体质量。 | [MediaPipe](https://github.com/google-ai-edge/mediapipe) 代码和 [BlazePose GHUM 3D 模型卡](https://storage.googleapis.com/mediapipe-assets/Model%20Card%20BlazePose%20GHUM%203D.pdf) 列 Apache-2.0。打包发行前还需对应实际 .task 内的组件和声明。本项目仅作本机识别。 |
| [SAM 3D Body](https://github.com/facebookresearch/sam-3d-body) b5c765a，文 | 单图加可选遮罩或点 → 人体网格和姿态。检查点需按厂商流程申请，未验证 MPS。 | 代码与检查点按 [SAM License](https://github.com/facebookresearch/sam-3d-body/blob/main/LICENSE)。适合遮挡姿势参照，单张无法监督跨帧接触。 |
| [WHAM](https://github.com/yohanshin/WHAM) 2b54f77，文 | 视频 → 相机或世界坐标人体动作。需 SMPL、SMPLify 账号与估计、SLAM 依赖。 | 代码 MIT，权重、SMPL、跟踪器分别核。借鉴同时输出去相机和保留相机运动的轨迹。 |
| [GVHMR](https://github.com/zju3dv/GVHMR) 07baa88，文 | 视频 → 重力对齐人体轨迹。需人体模型和推理环境。 | [当前条款](https://github.com/zju3dv/GVHMR/blob/main/LICENSE) 对组织或商业项目要求开展前注册，明确排除商业娱乐动画制作等用途。仅参考重力坐标思路。 |
| [GMR](https://github.com/YanjieZe/GMR) 25f56db，文 | SMPL-X 或支持的 BVH → 机器人关节轨迹。作者给出 CPU 路径，需 MuJoCo、目标描述与映射。 | 代码 MIT，机器人资源、人体模型与输入另核。可用腿长、关节限位、末端顺序检验跨骨架映射。 |
| [three.js](https://github.com/mrdoob/three.js) 0fe7e6b，源、实 | r187 解压和驱动 GLB。[SkeletonUtils](https://threejs.org/docs/pages/module-SkeletonUtils) 的重定向要求实际 Skeleton 或带 skeleton 属性的对象。动捕迁移中的版本对照见[真人走跑](真人动捕走跑.md)。 | 代码 MIT，无推理权重。先检查实际父级、骨轴和绑定矩阵。 |
| [three-vrm](https://github.com/pixiv/three-vrm) d381848，文 | VRM → 可按标准人形关节操作的场景。JS 可本机试，需另备有权使用的 VRM。 | 代码 MIT，角色和动作按各自元数据。可借标准人形映射层拆开原始轴与意图骨架。 |
| [fairmotion](https://github.com/facebookresearch/fairmotion) e400e56，文 | BVH 等动捕 → Python 中的变换、转换和查看。依赖较旧，需隔离环境。 | 仓库说明 BSD-3-Clause。示例模型与数据另计。适合做坐标往返和采样率检查。 |
| [ozz-animation](https://github.com/guillaumeblanc/ozz-animation) 744eb9d，源 | C++ 骨架、片段和地形 → 运行时姿势。[足部示例](https://github.com/guillaumeblanc/ozz-animation/blob/master/samples/foot_ik/sample_foot_ik.cc) 逐腿投射、校正骨盆、双骨 IK。需编译，未跑。 | [MIT](https://github.com/guillaumeblanc/ozz-animation/blob/master/LICENSE.md)，无推理权重。可测两脚踩不同高度时谁承担躯干修正。 |

## 动作检索、物理与评估

| 入口及快照 | 输入、输出与运行条件 | 许可边界和本次取用 |
|---|---|---|
| [Motion-Matching](https://github.com/orangeduck/Motion-Matching) 57b7250，源、迁 | 动作库、当前姿态、未来轨迹 → 帧和经过渡处理的姿势。后续使用 C++ 特征检索和 JS 进行[交叉核对](真人动作检索与打断.md)。 | 代码 MIT，重建库所用 LAFAN1 受另一协议限制。保留特征分组、归一化及查询策略的实验。 |
| [LAFAN1](https://github.com/ubisoft/ubisoft-laforge-animation-dataset) 9408460，文 | BVH 动作序列 → 过渡训练、测试窗口。本轮没有重发或改写数据。 | 数据 CC BY-NC-ND 4.0。本次检索测试使用 ACCAD 衍生片段。 |
| [HumanML3D](https://github.com/EricGuo5513/HumanML3D) 9176e8f，文 | 文本、原始动作与处理脚本 → 22 关节序列。重建需 AMASS、SMPL+H 等。 | 仓库 MIT 不能覆盖 [AMASS](https://amass.is.tue.mpg.de/) 等源数据。关节数量恰巧相同也要核映射。 |
| [DeepMimic](https://github.com/xbpeng/DeepMimic) 1f915c5，文 | 参考动作、控制目标 → 物理角色策略。Bullet、SWIG、MPI、TensorFlow 老栈。 | 代码 MIT，动作和训练权重待核。比较受到推力后的恢复时间与末端偏差。 |
| [MoCapAct](https://github.com/microsoft/MoCapAct) 58bbb00，文 | 动捕 → 跟踪专家、仿真轨迹与多动作策略。需 dm_control 等依赖，训练成本另估。 | README 声明代码 MIT、数据 CDLA Permissive 2.0，策略权重另核。观察扰动后的动作恢复。 |
| [PHC](https://github.com/ZhengyiLuo/PHC) 846988d，文 | 姿态轨迹 → 物理跟踪和摔倒恢复。Isaac Gym 路线，本机不作直接目标。 | [三条款式许可](https://github.com/ZhengyiLuo/PHC/blob/master/LICENSE) 另含专利声明，资产另列，权重待核。比较纠偏和重起的动作连续性。 |
| [CLoSD](https://github.com/GuyTevet/CLoSD) d8950bd，文 | 文本和任务目标 → 扩散计划与模拟执行反馈。Isaac Gym 和 NVIDIA 环境门槛高。 | 代码 MIT，SMPL、AMASS、HumanML3D 和权重各核。借鉴由实际落点反推下一段目标。 |
| [Contacts and Human Dynamics](https://github.com/davrempe/contact-human-dynamics) 4018d85，文 | 视频或关键点 → 足接触时段和动力学优化。依赖旧网络、优化器和额外检查点。 | [Adobe 非商业研究协议](https://github.com/davrempe/contact-human-dynamics/blob/main/LICENSE.txt) 约束受许可材料，其他组件另核。比较单点阈值与时段检测。 |
| [MotionCritic](https://github.com/ou524u/MotionCritic) db52dc4，文 | 人体运动序列 → 偏好分数。需 Python 推理与表示适配，明显非人形的骨架超出已验证范围。 | [模型卡](https://huggingface.co/littlekoyo/MotionCritic) 标 MIT，[仓库 LICENSE](https://github.com/ou524u/MotionCritic/blob/main/LICENSE) 却为 MITNC-1.0，含针对特定主体及衍生制品的排除条款。保留冲突，暂不接入。优先同机位盲评。 |

## 商业产品和制作流程

以下核对厂商页面，访问日同上。此节只记录公开说明。

| 来源 | 能做什么 | 可用性、授权与本项目选择 |
|---|---|---|
| [Adobe Mixamo FAQ](https://helpx.adobe.com/creative-cloud/faq/mixamo-faq.html) | 双足人形自动绑定、套动作。 | Adobe ID，FAQ 列明中国国家代码账号限制及个人、商业、非营利项目使用条件。此处只作为动作类别索引，不把服务许可延伸到训练集或素材再分发。 |
| [Cascadeur AutoPosing](https://cascadeur.com/help/tools/animation_tools/autoposing) 与 [AutoPhysics](https://cascadeur.com/help/tools/autophysics) | 少数控制点 → 姿势建议，关键动作 → 物理参考影子。 | [方案页](https://cascadeur.com/plans) 列 Free 仅非商业、仅 .casc 输出。可借鉴原姿态与修正影子叠看，核对打击定格是否被自动修正抹掉。 |
| [DeepMotion Animate 3D](https://www.deepmotion.com/animate-3d) | 人物视频 → 可导出骨骼动作。 | 云端，[免费方案](https://www.deepmotion.com/pricing-animate3d) 仅个人非商业用途。只比较功能清单。 |
| [Unreal Game Animation Sample](https://dev.epicgames.com/documentation/unreal-engine/game-animation-sample-project-in-unreal-engine) 5.9 文档 | 角色轨迹和数据库 → 运动匹配、过渡与修正。 | 要安装引擎并核 [Fab 条目](https://www.fab.com/listings/880e319a-a59e-4ed2-b268-b32dac7fa016) 对应版本授权。只参考候选筛选与调试视图。 |
| [MotionBuilder 2025](https://help.autodesk.com/cloudhelp/2025/ENU/MotionBuilder-Reference/files/Character-Settings-Reference/GUID-877F937B-21C2-472F-AA43-0099DBF08B75.html) | Character 间动作重定向与末端校正。 | 商业授权，[系统要求](https://www.autodesk.com/support/technical/article/caas/sfdcarticles/sfdcarticles/System-requirements-for-Autodesk-MotionBuilder-2025.html) 不是本机原生路线。借鉴先校角色定义，再校动作的次序。 |

## 别人写给 AI 的工作方法

以下读过技能文本及仓库许可，均为 MIT 仓库，未安装、执行或授予控制权限。第三方工具、服务、模型和动作的条款仍独立。

- [EL4CTEO / blender-animation](https://github.com/EL4CTEO/blender-skills/blob/main/skills/blender-animation/SKILL.md) 04fbfe6。Blender 动作与骨架 → 重定向、烘焙和循环检查。先注明有效 fps、根位移归属和 action slot，再看接触及循环首尾前后邻帧。旋转误差很小也可能踩不稳。
- [ECC / blender-motion-state-inspection](https://github.com/affaan-m/ECC/blob/main/skills/blender-motion-state-inspection/SKILL.md) 88e768f。场景状态、边界和脚接触 → 诊断。把同一时刻的投影和世界坐标一起存下来。跨轴、自身翻转和左右互换要先排除。文中的固定角度警戒值不直接迁移。
- [Summer / procedural-animation](https://github.com/SummerEngine/summer/blob/main/library/skills/procedural-animation/SKILL.md) 1980257。基础片段和目标 → 运行时骨骼修正。依赖其引擎，适合借鉴每层独立开关。视线、后坐力、手抓取、足 IK 逐项启用，找出是哪一层覆盖了原本正确的接触。

## 用同一段动作核对不同指标

[Kimodo 的 FootSkateFromHeight](https://github.com/nv-tlabs/kimodo/blob/e1c219c99b4b94ba48be1fb6a1cbc64ecee4c954/kimodo/metrics/foot_skate.py)用前一帧足趾高度筛选近地样本，再算相邻帧三维世界速度。测试游戏动作时，可同时跟踪同一鞋底材料点的水平位移，分别在连续支撑、靠近地面、进入或退出接触的时段比较。两种量的单位和统计窗口不同，不能直接排序。

## 对照依据

- [Nagahara 等](https://pubmed.ncbi.nlm.nih.gov/28462572/) 分开观察加速时胸廓和骨盆在不同平面的运动。[Mattes 等](https://pmc.ncbi.nlm.nih.gov/articles/PMC8008308/) 的精英短跑样本表 3 步频为 4.56 ± 0.22 步/秒。参考的是协调顺序和量级，夸张动作要另测。
- [Kovar 等，2002](https://graphics.cs.wisc.edu/Papers/2002/KSG02/) 讨论足接触约束修正。[Holden 的脚锁说明](https://www.theorangeduck.com/page/inverse-kinematics-foot-locking) 和 [过渡代价](https://theorangeduck.com/page/inertialization-transition-cost) 提供运行时衔接的参照。下一步应在同一切点比较候选进入后的累计修正量、残余滑移与首次响应时延。
- [3A 动作案例](3A动作案例.md) 聚焦真实制作决策。[动画师拆解](动画师拆解.md) 聚焦外部分析和可操作的审片流程。
