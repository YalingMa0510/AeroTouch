# AeroTouch

[打开交互回放](https://yalingma0510.github.io/AeroTouch/) · [只下载 Gazebo 场景](https://yalingma0510.github.io/AeroTouch/AeroTouch-Gazebo.zip) · [场景接入说明](gazebo/README.md)

AeroTouch 提供 5 种空中操作任务的 Gazebo 工装、末端工具和参考轨迹。使用自己的机器人时，可以单独加载工装，不需要下载视频、安装 PX4 或运行原控制器。

## 复用场景

下载场景 ZIP 并解压，在安装了 Gazebo Harmonic 和开发包的 Linux 电脑上进入 `gazebo` 目录，执行以下命令。

```bash
bash build.sh
bash run.sh bulb L1 --tool
```

`--tool` 显示固定在工装前方的末端工具，便于查看几何和接触结构。去掉它可加载空工位，接入自己的机器人。完整的飞行控制、原始仿真日志和参数整定工程未随场景发布。

## 在线查看

网页默认打开 WBC 换灯泡任务 E2、L1 的第 1 次验证。可切换任务、工况和试次，拖动进度条同步查看视频、事件与曲线。网页展示预录结果，浏览器无需安装 Gazebo。

| WBC 工况 | 验证次数 | 任务成功 | 精度达标 |
|---|---:|---:|---:|
| E1 理想轨迹跟踪 | 20 | 20 | 20 |
| E2 仅接触 | 60 | 36 | 38 |
| E3 摩擦、滞后与噪声 | 20 | 18 | 8 |
| E4 接触加摩擦、滞后与噪声 | 60 | 21 | 20 |
| 合计 | 160 | 95 | 86 |

任务成功和精度达标分别统计。E1 和 E3 按轨迹是否走完判定任务成功，E2 和 E4 依据工装事件判定。另有 96 次 Flying Hand 对照，独立计数。296 段视频从原始录像按 1600 × 736 裁切导出，保留原帧数与时长。点击播放器右下角的全屏按钮可放大查看接触细节。曲线数据经过无损压缩，请使用支持 DecompressionStream 的新版浏览器。

静态页面位于 `docs/`，可在仓库根目录用 `python3 -m http.server 8000 --directory docs` 预览，随后打开 [本机页面](http://localhost:8000/)。
