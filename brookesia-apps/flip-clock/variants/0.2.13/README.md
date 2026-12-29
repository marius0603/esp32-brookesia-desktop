# 翻页时钟 0.2.13

同一个时钟入口，桌面主题决定场景，左右滑动选择大字、指针或猫咪。返回、切换主题或重新打开时保留上次表盘。使用设备时间、天气应用所选城市和系统电量。指针款有日期窗和昼夜窗，另外两款显示星期、城市、天气及温度。白天与夜晚按所选城市的日出日落切换，日照数据缺失时沿用天气的昼夜标记。

| 桌面 | 大字翻页 | 金属指针 | 猫咪翻页 |
| --- | --- | --- | --- |
| 海上晨光 | 蓝色波浪、青色秒刻度 | 银圈蓝盘 | 灯塔与帆船 |
| 墨绿时钟 | 松林、金色秒刻度 | 金圈绿盘 | 山间木屋 |
| 琥珀双卡 | 楼宇剪影、暖金秒刻度 | 铜圈象牙盘 | 窗边书桌 |

[白天预览](preview.png) · [夜晚预览](preview-night.png) · [安装包](../../../../packages/apps/local.flipclock.debug.0.2.13.bpk)

预览由应用脚本驱动，使用示例时间、城市和电量。模拟字体、线条和边缘裁切与实屏可能略有差异。所有数字按页拆分，秒刻度共用两层纹理。指针使用原生线条，夜间只覆盖昼夜窗。表盘和场景拆成四块，切走时释放。三种场景共享透明猫咪动画帧。应用不修改系统亮度。

## 构建和检查

在本目录运行。已提交的资源可直接用 Python 3 打包，输出位于本目录的 dist。测试使用 Node.js，设备检查使用项目的 Python 环境和 USB 数据线。

```powershell
node tests/main.test.cjs
node tests/watchfaces.test.cjs
node tests/companion.test.cjs
node tests/themes.test.cjs
python tools/pack.py
```

需要重新绘制资源时，在现有项目中按顺序运行以下命令。资源生成依赖 Node.js 的 playwright、pngjs 和已安装的 Edge，预览另需 @napi-rs/canvas。布局沿用主分支时钟的手势、遮罩和服务声明。旧版 0.2.12 提供状态图标和应用图标。生成数字使用本机 Bahnschrift，金属表盘使用 Georgia。

```powershell
node tools/layout.cjs
node tools/render.cjs
node tools/preview.cjs
node tools/preview.cjs --night
python tools/pack.py
```

安装后可运行 `python tools/verify_device.py --port COM3`。此检查会临时切换桌面主题及表盘，逐项核对前台、时间、内存、动画和刷新，最后恢复原主题与表盘。检查期间请让脚本独占串口。
