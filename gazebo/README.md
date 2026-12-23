# AeroTouch · Gazebo 场景使用说明

这套工位提取自无风接触验证 E3。5 项任务各有 L1、L2、L3 三档。场景的物理交互由 Gazebo 插件实现。网页中的飞行是预录回放，场景包用于加载环境和接入自己的机器人。

## 首次运行

使用 Linux、[Gazebo Harmonic](https://gazebosim.org/docs/harmonic/install_ubuntu/)、G++、pkg-config、Python 3。需要 Gazebo Sim 8 和 gz-plugin2 的开发头文件。已在 Gazebo Sim 8.15.0 中进行无界面加载检查。解压后进入本文件所在的 `gazebo` 目录。

```bash
pkg-config --modversion gz-sim8 gz-plugin2-register
bash build.sh
bash run.sh bulb L1 --tool
```

GUI 默认暂停，可按播放键启动物理引擎。`--tool` 加载固定法兰与对应工具，便于查看结构。它不会自动执行任务。接自己的机器人时，应去掉 `--tool`，避免模型重名。

```bash
# 仅启动擦板工位
bash run.sh wipe L2

# 服务器模式，运行 250 个物理步后退出
bash run.sh write L3 --tool -s -r --iterations 250
```

每次启动都会打印独立的 `runs/` 子目录。查看 `workshop.csv`、`fixture_runtime.csv` 和 `fixture_load.csv` 可确认插件运行。装入对应工具后还可读取 `pad_load.csv` 或 `paper.csv`。长时间运行时日志会持续增长。

## 任务和分档

| 任务参数 | 物理量 | L1 | L2 | L3 |
|---|---|---:|---:|---:|
| `write` 空中书写 | 工具及标称笔压 | 毛笔 0.27 N | 画笔 0.54 N | 签字笔 1.08 N |
| `wipe` 擦黑板 | 标称法向力 | 1 N | 3 N | 5 N |
| `insert` 插装 | 单侧径向间隙 | 15 mm | 8 mm | 3 mm |
| `valve` 拧阀门 | 启动 / 滑动阻力矩，N·m | 0.10 / 0.05 | 0.30 / 0.15 | 0.80 / 0.40 |
| `bulb` 换灯泡 | 启动 / 旋转阻力矩，N·m | 0.02 / 0.01 | 0.10 / 0.03 | 0.30 / 0.05 |

这些数值描述仿真配置。实际接触力还与压缩量、运动速度等有关。E1 和 E2 为无接触试次，E4 的平台摩擦、传感器噪声和执行器滞后需在自己的机器人模型中配置。

## 拧阀门 · 0° → 360°

阀轴绕 ENU 的 +X 方向从 0 转到 2π rad，机械止挡在 360°。工具保持朝向不变，绕中心 (y, z) = (−0.54, 1.06) m 以 0.186 m 半径转一圈。第 21 至 61 秒的 `open` 段按正向圆弧插值，起点和终点重合。请保留最后一列的 2π 弧度，直接在两个端点之间做直线插值会让工具停在原地。

随后 `seat_stop` 沿切向推进 15 mm，补偿指爪间隙和受力偏差。短暂停留后卸力，沿轴向退出。阀门无需反转回零。请用关节累计转角判断到位，单看首尾姿态无法区分一圈和零圈。

## 接入自己的机器人

1. 在 `scenes/<任务>/<档位>/` 中找到 `world.sdf`、`task_pegboard/` 和 `tool.sdf`。使用 `run.sh` 启动场景，它会设置模型搜索路径、插件路径、`REMOTE_JOB` 和 `REMOTE_OUT`。保留灯泡模型、板面、碰撞体和插件。默认世界名为 `laboratory_pegboard`。
2. 在同一个 Gazebo 世界中添加机器人，可使用世界的 `/world/laboratory_pegboard/create` 服务或编辑一份场景副本。默认插件查找名为 `aerial_manipulator_0` 的模型和名为 `F_Link` 的法兰。可按自己的命名修改 `plugins/Remote.cpp` 的查找位置，之后重新编译。
3. 参考对应的 `tool.sdf` 把工具接到机器人法兰。将工具的碰撞和可视几何并入已有法兰，保留所需的从属连杆、关节和模型插件，去掉预览用的 `bench_mount` 固定关节。已有法兰的惯量应结合实际工具重新核算。板擦使用 `felt` 和 `pad_spring`，笔尖使用 `marker` 和 `nib_collision`。换灯泡的夹持判定使用法兰局部 +Z 方向 0.227 m 的点。插装和阀门保留实体碰撞几何。
4. `commands.tsv` 是按空白分隔的参考节点，依次为累计秒数、阶段名、ENU 位置 x/y/z（米）、三个姿态参数（弧度）、作业标记和圆弧参数。标记 −1 表示返回起始位姿。工具正对板面时，局部 x/y/z 对应 ENU 的 +Y/+Z/+X。原规划器转为 NED 坐标后使用 `Rz(-rz) Rx(ry) Ry(rx) Rx(-π/2)` 生成目标朝向。原始分段时长见 `waypoints.json`。这些节点需由自己的轨迹生成器和控制器执行。
5. 每个目录的 `contact.json` 记录本次实验的目标值及来源信息。修改接触参数应同步检查工装和工具 SDF 中相应的几何、刚度和插件参数。只改 JSON 不会改变仿真。

[打开在线回放](https://yalingma0510.github.io/AeroTouch/) · [查看仓库](https://github.com/YalingMa0510/AeroTouch)
