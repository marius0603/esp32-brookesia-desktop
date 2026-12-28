# 翻页时钟

## 0.2.12 固定配色版

[下载安装包](../packages/apps/local.flipclock.debug.0.2.12.bpk) · [源码与资源](../brookesia-apps/flip-clock/variants/0.2.12/src) · [测试](../brookesia-apps/flip-clock/variants/0.2.12/tests) · [SHA-256 清单](../packages/SHA256.json)

此版本基于 0.2.8，作为独立安装包提供。默认构建仍为 0.2.11。两版共用应用 ID `local.flipclock`，重新安装会替换当前版本。

左右滑动切换表盘，应用记住上次的选择。三款表盘使用固定配色，保留日期、星期、城市天气、网络和电池状态。小猫场景根据城市的日出日落切换昼夜。

![使用安装包资源和示例数据渲染的三款表盘](../brookesia-apps/flip-clock/variants/0.2.12/preview.png)

在 ESP32-S3-Touch-AMOLED-2.16、固件 0.8.3-s3.106 上实测三款表盘，内存分配失败计数为零。

- 大字页的时分数字卡片为 100 × 188 像素。跨分钟翻页完成 8 帧，时间正确。独立秒盘的 6 次刷新均为 84 × 84 像素。
- 金属指针页使用 344 × 344 像素表盘，实测时分与设备时间一致，秒针持续走时。
- 小猫页使用 448 × 202 像素背景和 202 × 202 像素动作帧。夜景下 9 次包含小猫画面的刷新耗时中位数约 31 毫秒。白天场景通过本地测试和预览检查。

在仓库根目录运行以下命令可复测跨午夜进位、秒盘、指针位置、双向滑动、昼夜场景及暂停恢复。

```powershell
node brookesia-apps/flip-clock/variants/0.2.12/tests/main.test.cjs
node brookesia-apps/flip-clock/variants/0.2.12/tests/companion.test.cjs
node brookesia-apps/flip-clock/variants/0.2.12/tests/faces.test.cjs
```

## 0.2.11 · 精简大字和指针表盘

第一款大字翻页和第二款指针表盘只显示时间、网络、电量和分页提示。隐藏日期、城市、天气图标、温度和缓存提示，移除日出日落文字及装饰线。第三款小猫表盘继续显示日期和天气。后台日照判断仍用于夜间降亮，天气 App 的城市选择保持不变。

## 0.2.10 · 后台听书时的表盘内存

系统在载入界面文档时会解码隐藏的二进制大图。金属表盘、小猫背景和动作帧先共用已有的小图引用，切换时先隐藏并释放上一个表盘的大图，再设置当前表盘的资源。这样加载文档时无需同时分配 340×340、480×216 和 216×216 的图像缓冲区。联测入口见 [听书](AUDIOBOOK.md)。

## 0.2.9 · s3.106

三种表盘横滑跟手，松开时按距离和末段速度翻页。天气沿用天气 App 的城市和对应缓存，缺少缓存时按该城市坐标请求。日期、日出日落和分页位置与表盘一起切换。夜晚和静置 90 秒后用表盘遮罩降亮，每两分钟小幅偏移，不修改系统亮度。大字翻页增加分段阴影，小猫表盘穿插随机动作。城市选择、滑动与降亮回归在 `brookesia-apps/flip-clock/tests`。

## 历史版本

`local.flipclock` 0.1.1，独立安装于 ESP-Brookesia s3.3，无需重刷固件。
从桌面打开“翻页时钟”，只显示居中的大号 `HH:MM`：北京时间、24 小时制，无秒数、日期或标题。
数字使用 128 像素字号绘制，卡片从 70×114 放大为 92×152；用户确认正常、没有裁切。

数字变化时，旧数字上半页向中线收起，新数字下半页从中线展开；仅变化的数字翻页。
动画目标时长 360 ms，40 ms 请求一次更新，实际帧数随调度变化。空闲每 250 ms 检查分钟，
同一分钟不更新图形。后台停止动画，恢复时直接显示正确时间；大幅校时直接跳到新时间。

使用设备系统时间与已有 SNTP 服务校时，离线继续走时；断电重启后如尚未获得有效时间，
显示四条短横线，联网校时后恢复。没有模拟或从电脑推送时钟数据。

数字图片由 `tools/generate_assets.py` 代码绘制，字体仅用于生成图片，不打包字体文件。
采用设备已有的 PNG 解码器，关闭 Toolkit 的额外位图转换，避免同时存放 PNG、原始位图和独立描述文件。
原六位版本因存储不足安装失败后已清理临时目录，未移除其他应用。

## 源码与构建

源码：`D:/chatgpt_data/brookesia-apps/flip-clock`。

```powershell
.venv\Scripts\python.exe ..\brookesia-apps\flip-clock\tools\generate_assets.py
.venv\Scripts\python.exe tools/build_brookesia_app.py ..\brookesia-apps\flip-clock
.\stop.ps1
# 等待后台退出，再使用串口
.venv\Scripts\python.exe tools/install_runtime_app.py ..\brookesia-apps\flip-clock\dist\local.flipclock.debug.0.1.1.bpk
.venv\Scripts\python.exe tools/verify_flip_clock.py
.\start.ps1
```

JavaScript 回归检查包括：北京时间换算、午夜四位进位、只更新变化数字、上下半页完成、后台停止、
恢复显示、校时跳变和同一 JavaScript 上下文重复加载。实体屏幕已确认原版翻页正常、大字版只显示时分。
安装记录：`runtime/flip-clock-install-0.1.1.log`；设备检查：`runtime/flip-clock-verification.json`。

最终设备检查通过：连续重开两次、设备北京时间一致、分钟翻页完成（本次记录 8 帧）。

## s3.28 前台恢复修复

应用仍为0.1.1。设备曾出现时钟仍是Running、但没有前台应用的状态，再次点击图标时启动函数直接成功返回，画面留在桌面。s3.28对失去前台的运行时应用先停止旧实例再启动，并在桌面图标入口处理这一状态。检查脚本已支持`--port COM3`，等待桌面启动完成后验证连续重开、跨应用返回及完整分钟翻页，详见[桌面翻页说明](PHONE_LAUNCHER.md)。

2026-10-28修复版实机检查通过：连续重开两次、切到轻学习再关闭后恢复时钟前台、北京时间一致，完整分钟翻页8帧。桌面图标点击的用户确认另记于桌面说明。

用户随后现场确认“时钟正常”。
