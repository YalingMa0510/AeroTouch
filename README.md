# AeroTouch

[打开交互回放](https://yalingma0510.github.io/AeroTouch/) · [只下载 Gazebo 场景](https://yalingma0510.github.io/AeroTouch/AeroTouch-Gazebo.zip) · [场景接入说明](gazebo/README.md)

AeroTouch 提供 5 种空中操作任务的 Gazebo 工装、末端工具和参考轨迹。使用自己的机器人时，可以单独加载工装，不需要下载视频、安装 PX4 或运行原控制器。

## 复用场景

下载场景 ZIP 并解压，在安装了 Gazebo Harmonic 和开发包的 Linux 电脑上进入 `gazebo` 目录，执行以下命令。

```bash
bash build.sh
bash run.sh bulb L1 --tool
# E5 左侧风示例
bash run.sh wipe L2 --e5 -r
```

所有任务和档位均支持 `--e5`。风机在洞洞板正左侧，轴心与板心等高，向右送风 6 m/s，湍流强度 10%。在网页选择 E5 后点击「查看风场」，或[直接播放 Gazebo 风场演示](https://yalingma0510.github.io/AeroTouch/dashboard/e5-wind.mp4)。

`--tool` 显示固定在工装前方的末端工具，便于查看几何和接触结构。去掉它可加载空工位，接入自己的机器人。完整的飞行控制、原始仿真日志和参数整定工程未随场景发布。

## 在线查看

网页默认打开 WBC 换灯泡任务 E3、L1 的第 1 次验证。可切换任务、工况和试次，拖动进度条同步查看视频、事件与曲线。网页展示预录结果，浏览器无需安装 Gazebo。

| WBC 工况 | 验证次数 | 任务成功 | 精度达标 |
|---|---:|---:|---:|
| E1 无接触，理想轨迹跟踪 | 20 | 20 | 20 |
| E2 无接触，加入滞后、噪声、关节摩擦 | 20 | 15 | 10 |
| E3 仅接触（考虑接触摩擦力），无附加滞后、噪声和关节摩擦 | 60 | 52 | 50 |
| E4 接触（含接触摩擦力），加入滞后、噪声、关节摩擦 | 60 | 24 | 20 |
| 合计 | 160 | 111 | 100 |

试次 ID 和原始录像保留采集编号，原 E3 对应现 E2，原 E2 对应现 E3。旧阀门链接转到相同工况、负载和种子的单圈试次。旧版换灯主试次链接转到同种子的连续旋转试次。E2 首轮存档仍可直接打开。E3 关闭额外扰动，PX4 原生传感器与安全保护保留。

任务成功和精度达标分别统计。E1 和 E2 按轨迹是否走完判定任务成功，E3 和 E4 依据工装事件判定。另有 96 次 Flying Hand 对照，独立计数。含首轮存档在内的 312 段视频从原始录像按 1600 × 736 裁切导出，保留原帧数与时长。点击播放器右下角的全屏按钮可放大查看接触细节。曲线数据经过无损压缩，请使用支持 DecompressionStream 的新版浏览器。

## 换灯泡 · 末关节连续旋转

[打开换灯回放](https://yalingma0510.github.io/AeroTouch/dashboard/index.html?trial=w2v2-e2-spin2-val-bulb-E2-L1-s974388-smooth-clock1) · [下载 32 次验证明细](https://yalingma0510.github.io/AeroTouch/bulb-spin.csv) · [查看夹具和轨迹说明](gazebo/README.md#换灯泡--末关节连续旋转)

E1、E2 有 4/8 次走完无接触轨迹。E3、E4 实际接触灯座，有 13/24 次旋出旧灯，12/24 次旋紧新灯，12/24 次通过完整换灯验收。各组均验证 4 次，保护中断和联锁退出保留在分母中。

| 工况 | 负载 | 任务成功 | 精度达标 | 旧灯脱扣 | 新灯旋紧 | 最终点亮 |
|---|---|---:|---:|---:|---:|---:|
| [E1](https://yalingma0510.github.io/AeroTouch/dashboard/index.html?trial=w2v2-ideal-spin2-val-bulb-E1-s935103-wp-clock1) | 无接触 | 4/4 | 4/4 | — | — | — |
| [E2](https://yalingma0510.github.io/AeroTouch/dashboard/index.html?trial=w2v2-e3-spin2-val-bulb-E3-s999290-lead-clock1) | 无接触 | 0/4 | 0/4 | — | — | — |
| [E3](https://yalingma0510.github.io/AeroTouch/dashboard/index.html?trial=w2v2-e2-spin2-val-bulb-E2-L1-s974388-smooth-clock1) | L1 | 4/4 | 4/4 | 4/4 | 4/4 | 4/4 |
| [E3](https://yalingma0510.github.io/AeroTouch/dashboard/index.html?trial=w2v2-e2-spin2-val-bulb-E2-L2-s982664-wp-clock1) | L2 | 4/4 | 4/4 | 4/4 | 4/4 | 4/4 |
| [E3](https://yalingma0510.github.io/AeroTouch/dashboard/index.html?trial=w2v2-e2-spin2-val-bulb-E2-L3-s989845-contact-clock1) | L3 | 4/4 | 4/4 | 4/4 | 4/4 | 4/4 |
| [E4](https://yalingma0510.github.io/AeroTouch/dashboard/index.html?trial=w2v2-fresh-board-spin2-val-bulb-E1-L1-s860593-g210-clock1) | L1 | 0/4 | 0/4 | 0/4 | 0/4 | 0/4 |
| [E4](https://yalingma0510.github.io/AeroTouch/dashboard/index.html?trial=w2v2-fresh-board-spin2-val-bulb-E1-L2-s872545-g311-clock1) | L2 | 0/4 | 0/4 | 0/4 | 0/4 | 0/4 |
| [E4](https://yalingma0510.github.io/AeroTouch/dashboard/index.html?trial=w2v2-fresh-board-spin2-val-bulb-E1-L3-s858778-g212-clock1) | L3 | 0/4 | 0/4 | 1/4 | 0/4 | 0/4 |

灯座保持两圈螺纹和 12 mm 螺距。F 轴改用连续关节，保留 5.5 N·m 和 50.27 rad/s 限制。旧灯旋出、新灯旋入各指令 2.10 圈，包含 0.10 圈滑移和变形余量。四指夹具的标称传力矩从 0.022 提至 0.55 N·m，接触力仍受指垫变形和摩擦限制。三档启动力矩仍为 0.02、0.10、0.30 N·m。数值为仿真设定，尚未经实物标定。

E3、E4 须验证断电、取下旧灯并放妥、夹起新灯、入座旋紧、合闸和稳定点亮。仅旋转手腕或点亮瞬间均不足以通过。精度单独统计，全程与操作段均要求有效覆盖率至少 99.9%、位置误差峰值不超过 10 mm、姿态误差峰值不超过 5°。总计 16/32 次精度达标。

四种工况使用原验证种子、冻结的 WBC 参数和相同的 PX4 仿真时钟修复版。E4 在初次运行中有 4/12 次日志记录到负角速度时间戳，因此用修复版整组复跑，表中只计复跑。首轮只有 L1 的种子 860593 完成换灯。时钟异常与任务中断的因果关系尚未确定。

[查看 E4 原时钟首轮 12 次记录](https://yalingma0510.github.io/AeroTouch/bulb-first-e4.csv) · [播放首轮 L1 成功录像](https://yalingma0510.github.io/AeroTouch/bulb-first-e4.mp4)（均不计入上表）

E2 有 4 次未完成，其中 2 次在旋出段开始前中断。2 次触发倾角保护，2 次触发连续求解失败保护。

E4 有 12 次未完成，其中 11 次在旋出段开始前中断。10 次触发倾角保护，2 次触发连续求解失败保护。

E3 的 L3 档四次均完成换灯。旧灯和新灯的传力矩峰值在 0.3042–0.3055 N·m 之间，超过 0.30 N·m 启动门槛。E4 只有[种子 850138](https://yalingma0510.github.io/AeroTouch/dashboard/index.html?trial=w2v2-fresh-board-spin2-val-bulb-E1-L3-s850138-g212-clock1) 完成旧灯脱扣。新灯入座后在 100.312 s 松夹，101.344 s 触发倾角保护，未旋紧。其余 11 次在旋出段之前中断，无法用这些试次评估夹持力是否足够。

## 拧阀门 · 0° → 360°

[打开单圈回放](https://yalingma0510.github.io/AeroTouch/dashboard/index.html?trial=w2v2-e2-v360b-val-valve-E2-L1-s989175-wp-clock1) · [下载 32 次验证明细](https://yalingma0510.github.io/AeroTouch/valve360.csv)

每组 4 次，共 32 次。任务成功 14 次，跟踪精度达标 12 次。表中保留进入任务后中断的 14 次。点击工况可查看该组录像与曲线。

| 工况 | 负载 | 任务成功 | 精度达标 | 走完全程 | 阀轴峰值范围 |
|---|---|---:|---:|---:|---:|
| [E1](https://yalingma0510.github.io/AeroTouch/dashboard/index.html?trial=w2v2-ideal-v360b-val-valve-E1-s940759-wp-clock1) | 无负载 | 4/4 | 4/4 | 4/4 | 无实体阀门 |
| [E2](https://yalingma0510.github.io/AeroTouch/dashboard/index.html?trial=w2v2-e3-v360b-val-valve-E3-s990081-lead-clock1) | 无负载 | 3/4 | 2/4 | 3/4 | 无实体阀门 |
| [E3](https://yalingma0510.github.io/AeroTouch/dashboard/index.html?trial=w2v2-e2-v360b-val-valve-E2-L1-s989175-wp-clock1) | L1 | 4/4 | 4/4 | 4/4 | 360.000° |
| [E3](https://yalingma0510.github.io/AeroTouch/dashboard/index.html?trial=w2v2-e2-v360b-val-valve-E2-L2-s968614-wp-clock1) | L2 | 0/4 | 0/4 | 3/4 | 21.285°–40.222° |
| [E3](https://yalingma0510.github.io/AeroTouch/dashboard/index.html?trial=w2v2-e2-v360b-val-valve-E2-L3-s989857-contact-clock1) | L3 | 0/4 | 0/4 | 1/4 | 2.728°–47.871° |
| [E4](https://yalingma0510.github.io/AeroTouch/dashboard/index.html?trial=w2v2-fresh-v360b-val-valve-E1-L1-s871663-g207) | L1 | 3/4 | 2/4 | 3/4 | 2.800°–360.002° |
| [E4](https://yalingma0510.github.io/AeroTouch/dashboard/index.html?trial=w2v2-fresh-v360b-val-valve-E1-L2-s850106-g208) | L2 | 0/4 | 0/4 | 0/4 | 14.377°–16.076° |
| [E4](https://yalingma0510.github.io/AeroTouch/dashboard/index.html?trial=w2v2-fresh-v360b-val-valve-E1-L3-s854928-g309) | L3 | 0/4 | 0/4 | 0/4 | 0.100°–27.501° |

接触工况下，L1 有 7/8 次达到目标。L2 和 L3 有 0/16 次达到目标，最大实测转角为 47.871°。其中 4 次走完了预定轨迹。控制器走完轨迹与阀门实际转到位分别统计。

E1、E2 只验证单圈轨迹是否走完。E3、E4 要求有指爪与阀门的接触记录，且受控期间从零位转至 360°，起点与峰值的允许误差均小于 0.001 rad（约 0.0573°）。交回飞控后的角度不计入结果。动作到位后卸力退出，无需回零。

4 种工况沿用原有冻结参数、种子和安全保护。第 21 至 61 秒沿半径 186 mm 的圆弧正转一圈，随后沿切向推进 15 mm 补偿间隙。工装上限为 360°。先用每组第 1 个种子检查接触间隙，再用统一的最终轨迹重跑全部 32 次。前期 8 次试跑和 3 次未进入任务的无效启动单独留档。Flying Hand 对照仍为原有往返任务，单独统计。

### E1 时钟复核

首轮第 3 次的角速度时间戳出现负值，随后机身倾角超过 25°，在 34.796 秒中断。仅凭这次记录无法判定因果。使用项目已有的 PX4 时钟修复版，保持控制参数、轨迹与种子不变，整组复跑。上表和网页仅统计复跑的 4 次，首轮另存。

| 种子 | 首轮时长（秒） | 首轮精度 | 复跑时长（秒） | 复跑精度 |
|---:|---:|---|---:|---|
| 940759 | 89.500 | 达标 | 89.500 | 达标 |
| 934398 | 89.500 | 达标 | 89.500 | 达标 |
| 946313 | 34.796 | 未达标 | 89.500 | 达标 |
| 953198 | 89.500 | 达标 | 89.500 | 达标 |

## E2 历史同种子复跑 · 2026-12-23

擦黑板和换灯泡沿用首轮的轨迹、硬件扰动、冻结参数与 4 个验证种子。下表保留当时的结果。当前网页对擦黑板默认展示复跑，对换灯泡默认展示连续旋转验证，两项都能切换到同种子的首轮回放。

|任务|首轮完成|复跑完成|首轮精度达标|复跑精度达标|
|---|---:|---:|---:|---:|
|[擦黑板](https://yalingma0510.github.io/AeroTouch/dashboard/index.html?trial=w2v2-e3-r2-val-wipe-E3-s993204-lead-clock1)|3/4|4/4|3/4|4/4|
|[换灯泡 · 旧版分段](https://github.com/YalingMa0510/AeroTouch/tree/9443ac9a7121a88ba113afcb4aa7e12c2e17c24e/docs/dashboard)|3/4|3/4|0/4|0/4|

首轮擦黑板第 1 次和换灯泡第 2 次分别在 23.544 秒和 205.032 秒中断。两次均先出现竖直质心偏差增大及关节力矩限幅，随后连续 10 拍求解失败，控制器将控制权交回飞控。复跑时，擦黑板第 1 次走完全程，换灯泡第 2 次在 153.656 秒因机身倾角达到 25.13°、超过 25° 保护阈值而中断。种子只固定末端动捕噪声。现有记录无法单独确定滞后、噪声和摩擦各自的影响。

静态页面位于 `docs/`，可在仓库根目录用 `python3 -m http.server 8000 --directory docs` 预览，随后打开 [本机页面](http://localhost:8000/)。
