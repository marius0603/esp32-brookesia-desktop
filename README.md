# ESP32-S3 翻页桌面与应用

微雪 **ESP32-S3-Touch-AMOLED-2.16** 的接续开发仓库。包含当前设备使用的 Brookesia 本地适配、全部自研应用和电脑端工具，可在另一台 Windows 电脑继续开发。

[方屏应用更新与实机验证](codex-quota-monitor/SQUARE_SUITE.md) · [30 篇故事封面](brookesia-apps/audiobook/assets/story-covers.png)

| 内容 | 版本与当前行为 |
| --- | --- |
| 桌面固件 | ESP-IDF 6.0.2，ESP-Brookesia 本地适配 0.8.3-s3.106；基础功能保留Flash、附加App脚本与资源使用SD；手机BLE加密配网与独立蓝牙遥控；方屏桌面提供三套布局和配套子界面，顶部显示 CPU、RAM、音量和电量，每套桌面保留一个「控制」入口；图标原生预载、跟手分页并按拖动距离和松手速度吸附，每页显示九个、八个或六个应用；保留应用前台恢复、离线轻学习、电脑语音助手、公网WSS、听书锁屏、双击音量＋解锁、离线命令、音量及息屏设置、儿童模式和重力旋转；迷宫运动租约临时锁方向，超时自动释放 |
| 额度显示 | 默认版 0.2.9 支持近七天趋势和重置时间。双卡片界面可选 [0.2.11 三主题版](packages/apps/local.codex.quota.debug.0.2.11.bpk) 或 [0.2.8 实屏修复版](packages/apps/local.codex.quota.debug.0.2.8-rowfix2.bpk)。[三主题预览](brookesia-apps/codex-quota/variants/0.2.11/preview.png) · [版本说明](codex-quota-monitor/PACMAN_QUOTA.md) |
| 天气 | 0.2.19，[63 座城市地标与当地风貌](brookesia-apps/weather/assets/cities.png)，含港澳台和敦煌。手动选城、分城缓存、体感温度、三天预报与 24 小时详情，地貌随城市变化，天色随桌面主题、昼夜和天气变化。详见[城市清单与操作](codex-quota-monitor/WEATHER.md) |
| 听书 | 0.3.10，30 篇故事各有独立封面，四行缩略图书架，支持手动标记进度。六档保持音高倍速、开机默认1倍；64KiB PCM缓冲修复周期性卡顿，手机与设备通过内存同步播放模式；30篇故事使用统一响度目标，移出月亮灯并分两批新增21篇中文朗读，保留双声道抵消修正；图标切换顺序播放、随机播放与单故事循环，自动保存模式；音量与锁屏置顶、Q版图标、中文书名、大号播放按钮、睡眠选择框、语音控制、章节与书签；连按两次音量＋解锁，最后2分钟声音/亮度渐弱，到时离线“晚安”并停播 |
| 儿歌 | 0.1.6，快乐儿歌 20 首与摇篮曲 10 首分区记忆，播放页保留专区切换；安卓沿用儿歌页合并曲库与播放模式同步；SD录音统一−14 LUFS响度；顶部音量、四行分页选歌、上一首/下一首、顺序/随机/单曲循环、断点保存及15/30/45分钟淡出睡眠定时；儿童模式单独授权。详见[儿歌应用](brookesia-apps/nursery-songs/README.md) |
| 顶部状态 | s3.61桌面左上CPU/RAM并列，音量、电量紧跟其右；四项独立定宽，数字变化不挤动相邻状态；透明底、主题配色，进入App隐藏，返回恢复；CPU约1秒刷新，RAM含内部/PSRAM堆，电池仍30秒缓存。详见[资源监控](codex-quota-monitor/RESOURCE_MONITOR.md) |
| 电台 | 0.1.7，儿童模式按家长选择的频道白名单播放；播放页提供收藏、直播状态波形和锁屏，播放继续、双击音量加解锁；八路真实频道、分类收藏与播放定时，原创圆角底框小马收音机图标，设备直接Wi-Fi播放；本轮7台各2分钟、6台零断粮，Naps短顿；苏州台停顿暂缓；s3.45已验证手机BLE播放控制、调音及定时。详见[电台应用](brookesia-apps/radio/README.md) |
| 翻页时钟 | [0.2.13 三主题版](packages/apps/local.flipclock.debug.0.2.13.bpk) 随桌面切换配色与场景。左右滑动选择大字翻页、金属指针、猫咪翻页，共九种组合。[白天](brookesia-apps/flip-clock/variants/0.2.13/preview.png) · [夜晚](brookesia-apps/flip-clock/variants/0.2.13/preview-night.png) · [版本说明](codex-quota-monitor/FLIP_CLOCK.md) |
| 电子宠物 | 0.1.6，黑底蓝色全屏像素脸，保留小马长耳朵与斜鬃毛。支持轻点微笑、双击惊讶、长按眯眼及拖动跟手，按北京时间自动入睡。应用包包含原生点阵资源 |
| 口袋鱼缸 | 0.1.12，鱼册保留八种生物，每缸最多五种。六阶段游动、缓转、鱼群避让和分散进食。按住水面引鱼，双击空水面惊散鱼群，倾斜设备改变气泡方向。水景跟随上海或青岛的日出日落和本地天气缓存。支持小马遥控近距投喂。详见[口袋鱼缸](brookesia-apps/aquarium/README.md) |
| 小马助手 | 0.2.6，顶部显示音量，语音光球提示聆听、处理和回答，底部可切换模式和说话或发送，移除音量加减、断开、停止及录音测试按键；电脑 Qwen3-ASR → DS → Qwen3-TTS，可切换小智，保留实体音量与勿扰 |
| 离线语音 | 0.1.0 试验版，先说“你好小智”，本机处理八类命令；存在漏识别，童声准确率尚未验证；SD 模型与中文剩余时间提示，不上传命令录音 |
| 儿童模式 | 0.1.9，家长 PIN、听书/儿歌/电台独立开关及电台频道白名单、音量上限、每日时长和可选夜间休息；“学习/迷宫”共用原轻学习授权位 |
| 轻学习 | [0.1.5 绘本版](packages/apps/local.lightlearning.debug.0.1.5.bpk)，[三套主题首页](brookesia-apps/light-learning/assets/storybook.png)。内容包1.4.0共15张真实动物横版大照片卡片，统一裁切并铺满图片区域；左右拖动切换与真人中文＋英文名称录音，名称为猫、狗、牛、马、兔子、鸭、猪、羊、鸡、鸟、鱼、熊、狮子、老虎、猴子；12 道苹果图示口算、8 句英语示范与本机录音回放，详见[轻学习](codex-quota-monitor/LEARNING.md)；离线使用、不打分，JSON内容包独立扩展 |
| 小马迷宫 | 0.1.10，离线重力操控，3×3至12×12十关，每局随机且保证有解，三颗可达星星；局部碰撞索引减少移动延迟，1.5°起动死区、12°全速；大关连续跟随镜头，静态墙体使用九块画布和一张缩略图、显示QSPI为80MHz（仍需实屏评估撕裂），含缩略图、短路线提示、暂停/校准与关卡记忆；跟随深浅色，儿童模式需家长开启“学习/迷宫”。详见[迷宫应用](brookesia-apps/gravity-maze/README.md) |

本仓库不含 Codex 登录凭据、Wi-Fi 密码、设备完整 Flash 备份、运行额度数据或下载的书籍。
自动息屏和定时勿扰见 [DEVICE_MODES.md](codex-quota-monitor/DEVICE_MODES.md)。
安卓手机安装官方ESP BLE Prov后，在“设置 → Wi-Fi → 手机配网”开启入口；配对码和使用步骤见 [手机配网](codex-quota-monitor/PHONE_PROVISIONING.md)。
手机导航/单次在线定位的个人学习配额试验见[导航试验](phone-remote/NAVIGATION_TRIAL.md)。私有0.4.1-trial用于先验证手机SDK和账号权限，含Key安装包不上传GitHub；当前还没有设备端导航转发，不替换公开稳定版。

手机直接蓝牙遥控见 [小马遥控](phone-remote/README.md)，提供[0.4.0安卓安装包](packages/android/xiaoma-remote-0.4.0.apk)，使用暖橙小马图标与原签名，可覆盖安装；底部为遥控/听书/儿歌/电台/应用五页。新增独立20首儿歌曲库、进度、上下首、播放模式、音量和淡出睡眠定时，需要s3.48与儿歌0.1.1，当前设备已配套更新；原电台八台、听书30篇和倍速保留。遥控入口位于“设置 → 蓝牙”，配网仍在“设置 → Wi-Fi → 手机配网”。
壁纸微移的行为与已有设备更新步骤见 [WALLPAPER_SHIFT.md](codex-quota-monitor/WALLPAPER_SHIFT.md)。
重力感应开关、校准与已有设备安装步骤见 [AUTO_ROTATION.md](codex-quota-monitor/AUTO_ROTATION.md)。
SD 文件故障、读写和重启恢复见 [SD 应用存储](codex-quota-monitor/SD_APP_STORAGE.md)。

联网状态、有限重试和断网验证见 [联网故障恢复](codex-quota-monitor/NETWORK_STATUS.md)。

儿童模式设置与验证见 [CHILD_MODE.md](codex-quota-monitor/CHILD_MODE.md)，主题资源迁移见 [SD_RESOURCES.md](codex-quota-monitor/SD_RESOURCES.md)。
听书定时、中文样例及离线语音合成见 [AUDIOBOOK.md](codex-quota-monitor/AUDIOBOOK.md)。最新30篇书库和逐篇来源见 [故事书库](codex-quota-monitor/STORY_LIBRARY.md)。Q版透明图标缓存及内存说明见[去除外层底色](codex-quota-monitor/TRANSPARENT_ICONS.md)。当前 Q 版图标和壁纸见 [主题说明](themes/cartoon-q-v1/README.md)。
赛博朋克主题、设置中的切换入口、安装及回退见 [赛博朋克桌面](themes/cyberpunk-v1/README.md)。原Q版资源继续保留。
助手实体音量键及界面同步修复见 [ASSISTANT_VOLUME.md](codex-quota-monitor/ASSISTANT_VOLUME.md)。
电脑模型、跨网络连接、设备安装与验证见 [电脑语音助手](pc-voice-bridge/README.md)。当前公网入口为临时隧道，重建后需更新设备地址；长期使用需固定入口。
离线命令词、模型部署与童声验证范围见 [OFFLINE_VOICE.md](codex-quota-monitor/OFFLINE_VOICE.md)。
轻学习安装、录音说明及 JSON 内容包格式见 [LEARNING.md](codex-quota-monitor/LEARNING.md)。
桌面翻页和时钟恢复修复、资源安装顺序及回退见 [PHONE_LAUNCHER.md](codex-quota-monitor/PHONE_LAUNCHER.md)。
电子宠物表情、手势和安装说明见 [小栗](brookesia-apps/virtual-pet/README.md)。
当前系统属于官方开发分支的本地 S3 适配，未恢复微雪出厂 AIChats 等完整应用。

## 在另一台 Windows 电脑开始

准备 Git、Python 3.12（64 位）、Node.js LTS；固件编译建议使用较短路径，例如 `C:\dev\esp32-desktop`。
克隆仓库时使用你自己的 GitHub 登录。进入仓库后运行：

```powershell
git clone https://github.com/marius0603/esp32-brookesia-desktop.git
cd esp32-brookesia-desktop
python tools/prepare_workspace.py
cd codex-quota-monitor
python -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.txt -r requirements-dev.txt
npm --prefix tools/brookesia-toolkit install
```

准备脚本会下载 `versions.json` 固定的 Brookesia 提交，按 `tools/build-inputs.json` 的顺序应用补丁（含三套方屏桌面），再装入 `platform/super_s3_216` 工程。
整个上游代码无需重复保存在此仓库；首次准备需要网络。脚本拒绝覆盖已有不同内容的源码。
目录关系必须保留：`codex-quota-monitor`、`brookesia-apps` 与生成的 `esp-brookesia-v08` 同级。

## 修改应用，独立安装

在 `brookesia-apps/<应用>/src` 修改 JavaScript、界面 JSON 或图片。资源已提供，无需重新生成字库。
三主题时钟的源码位于 `brookesia-apps/flip-clock/variants/0.2.13/src`。修改后，在 `codex-quota-monitor` 目录执行以下命令。

```powershell
.venv\Scripts\python.exe ..\brookesia-apps\flip-clock\variants\0.2.13\tools\pack.py
.\stop.ps1
# 等待采集器退出，释放串口；COM5 替换成新电脑检测到的端口
.venv\Scripts\python.exe tools/install_runtime_app.py ..\brookesia-apps\flip-clock\variants\0.2.13\dist\local.flipclock.debug.0.2.13.bpk --port COM5
.\start.ps1
```

其他应用目录是 `codex-quota`、`weather`、`audiobook`、`voice-assistant`、`child-mode`、`light-learning`、`virtual-pet`；打包文件名以各自 `src/manifest.json` 的版本为准。电子宠物使用专用部署器把自带点阵资源的应用包安装至 SD，见应用说明。
安装 App 无需重刷系统。听书需要 s3.3 固件提供的 Audiobook 服务；时钟依赖已有 PNG 解码与 SNTP。
小马助手 0.2.2 需要 s3.25 原生服务。默认电脑模式，点击“电脑模式/小智模式”按钮可切换；小智首次使用仍需在平台添加设备。点击说话，等待按钮显示“发送”后开始说话，再次点击发送；最长30秒，录音先完整缓存在设备内存中，再上传电脑。
电脑端 Node.js 从 PATH 查找，也可通过 `QUOTA_NODE` 指定。

SD应用存储、基础Flash保留及迁移验证见 [SD存储说明](codex-quota-monitor/SD_APP_STORAGE.md)。

任务接续见 [TASK_STATUS.md](TASK_STATUS.md)，依赖、十四份补丁和换电脑恢复见 [BUILD_DEPENDENCIES.md](BUILD_DEPENDENCIES.md)，安卓原签名见 [加密备份说明](phone-remote/signing/README.md)。

## 恢复电脑端额度同步

在新电脑安装并登录 Codex 桌面版，编辑 `codex-quota-monitor/config.json`：将 `serial_port` 设置为开发板实际端口，
`device_protocol` 保持 `brookesia`。配置文件初始为 `auto`；手动指定可避免连接其他串口设备。创建联动快捷方式：

```powershell
# 位于 codex-quota-monitor
.\launch-codex.ps1 -InstallShortcut
```

以后使用桌面 **Codex (device sync)** 快捷方式打开 Codex，即会自动启动轻量 USB 监听；实际退出 Codex 桌面进程后监听自动结束。不安装开机启动项、不创建定时任务，直接使用原 Codex 入口不会启动监听。也可手动运行 `launch-codex.ps1`，或在 Codex 已运行时执行 `start.ps1`。

额度页打开/恢复时立即请求，前台每60秒再请求；电脑仅在收到请求且Codex桌面仍在运行时启动短时查询辅助进程，查完即退出。请求15秒无有效回应，保留原百分比并显示“已过期”，返回后台后停止请求。此功能仍需要电脑联网和USB连接，开发板Wi-Fi不直接查询Codex账号。详情见 [额度同步](codex-quota-monitor/PACMAN_QUOTA.md)。

不要在两台电脑同时占用同一串口。天气与时钟直接使用设备网络和系统时间，不依赖电脑提供数据。

## 编译桌面固件

应用修改只需上面的工具。改音频服务、驱动或桌面 C++ 时才需要完整工具链：

```powershell
# 位于 codex-quota-monitor；会下载较大的官方 SDK 和交叉编译工具
.venv\Scripts\python.exe tools/bootstrap_idf6.py
.venv\Scripts\python.exe tools/brookesia_idf6.py gen-bmgr-config -b esp32_s3_touch_amoled_2_16
# 板级生成器会移走 sdkconfig。只在配置缺失时恢复，保留已有自定义配置。
$project = if ($env:BROOKESIA_PROJECT) { $env:BROOKESIA_PROJECT } else { '..\esp-brookesia-v08\examples\system\super_s3_216' }
if (!(Test-Path -LiteralPath "$project\sdkconfig")) { Copy-Item -LiteralPath "$project\sdkconfig.reproducible" -Destination "$project\sdkconfig" }
.venv\Scripts\python.exe tools/brookesia_idf6.py -D 'SDKCONFIG_DEFAULTS=sdkconfig.defaults;components/gen_bmgr_codes/board_manager.defaults;sdkconfig.s3_216' -D BROOKESIA_CXX_JOBS=4 -D BROOKESIA_FAST_COMPILE=ON build
```

准备时恢复了 `sdkconfig.reproducible` 中的完整构建配置。`platform` 是本仓库维护的源码；
生成的 `esp-brookesia-v08` 目录被 Git 忽略。在生成目录修改 C++ 后，要将改动同步回 `platform` 或更新上游补丁再提交。
主工程包括 GUI、缓存和触摸优化；第三方依赖与硬件驱动的本地改动保存在补丁中。

## 方屏 UI 试装

桌面使用实际的 App 图标、系统时钟和天气缓存。点「控制」进入快捷控制，点温度或城市打开天气。快捷控制的蓝牙卡对应小马遥控，触屏锁使用设备已有的音量键解锁方式。

固件、桌面资源及两个应用的安装顺序见 [方屏 UI 部署验证](codex-quota-monitor/BROOKESIA_VERIFICATION.md)。

## 方屏桌面

[控制中心 v3](codex-quota-monitor/SQUARE_SUITE.md) 在三套桌面上分别保留原来的入口顺序和主题色。亮度和音量并排显示，勿扰与触屏锁独立操作。已安装 s3.101 至 s3.106 和三套桌面的设备可单独更新系统界面包，无需重刷固件。

s3.106 优化「控制」的触摸处理。上下滚动时经过亮度和音量滑块会保留原值，点住正在滑行的列表可停止滚动，停下后再点选。已有 s3.105 和系统界面包 v3 的设备只需备份并更新应用分区。见[控制手势与测试](codex-quota-monitor/SQUARE_SUITE.md)。

s3.105 缩短手势松手确认时间，桌面短划允许抬手时的小幅回摆，竖划起步后斜移也能保持方向。图标区域按可见范围直接合成 RGB565 图块。已有 s3.104 及配套资源时，只需备份并更新应用分区。见[桌面滑动与点按](codex-quota-monitor/PHONE_LAUNCHER.md)。

s3.104 改善小马助手在小智模式下的语音连续性。设备先短暂缓冲，再边播放边解码，收到结束信号后立即释放余音。已装 s3.103 的设备只需备份并更新应用分区。见[语音播放与验证](codex-quota-monitor/VOICE_ASSISTANT.md)。

s3.103 调整桌面滑动和点按。短划看松手前的速度，慢拖约五分之一页即可翻页。小幅回弹更快结束，停稳后可立即点按。已装 s3.102 的设备只需备份并更新应用分区，无需重装桌面或应用资源。见[手势与测试方法](codex-quota-monitor/PHONE_LAUNCHER.md)。

在「控制 → 显示与亮度 → 桌面主题」选择以下三种布局。切换时会重新计算应用位置和分页，顶部保留 CPU、RAM、音量、电量和 Wi-Fi。

| 桌面主题 | 首页 | 控制页 |
|---|---|---|
| 墨绿时钟 | 大时钟、天气与亮色控制键，下方每页 3×3 | 先显示亮度和音量，下方为六个设置入口 |
| 海上晨光 | 海面插画叠加时间、城市和天气，下方每页 4×2 | 设置入口置顶，下方为亮度、音量和快捷操作 |
| 琥珀双卡 | 鱼缸与听书固定在上方，天气从顶部进入，下方每页 3×2，控制在右下角 | 勿扰与锁屏用两张不同颜色的卡片，设置区靠上 |

控制子页和弹窗、文件、儿童模式、应用商店及天气总览和详情沿用所选配色。额度显示 0.2.11 的双卡片与翻页时钟 0.2.13 也随桌面换色。额度默认版、迷宫、轻学习、电子宠物与鱼缸场景保留自己的画面。海上晨光使用静态插画，温度、城市和天气文字读取设备缓存。

从 s3.99 升级时，备份后仅刷写 s3.100 或 s3.101 应用分区。回到桌面，运行 `python codex-quota-monitor/tools/deploy_square_control_themes.py --port COM5 --home-only`，完成读回校验后再重启。主题设置保存在独立的 `home_layout` 键，编号 0、1、2 分别对应上表三行。旧墨绿迁移到墨绿时钟，赛博朋克、深海蓝和暮紫迁移到海上晨光，经典 Q 版和暖棕迁移到琥珀双卡。旧主题不再出现在选择器中。

首次安装方屏桌面时，通过 USB 运行 `python codex-quota-monitor/tools/deploy_square_control_themes.py --port COM5`，然后重启加载桌面与控制资源。已有用户内容和 SD 应用数据沿用原位置。

### 历史版本升级说明

s3.86 放大桌面温度、地点和「控制」入口。「文件」使用墨绿列表、存储页签和底部操作区，轻点文件或长按文件夹可选中操作。「儿童模式」0.1.7 更新家长验证、时长和音量设置的布局。「天气」0.2.13 在原总览右上角提供上海和青岛切换，城市与标题同为 28 px，所选城市也用于桌面天气。脚本应用请求关闭自身时，固件等当前回调结束后再卸载运行时。

s3.87 为「控制」的滑块、开关、选择框和菜单行增加手势判定。竖滑交给页面，轻点和横向拖动滑块保持原有操作。已装 s3.86 的设备只需升级应用分区。

s3.88 使用 480×480 单屏控制首页，含亮度、音量、勿扰和六个设置入口。触屏锁定需要确认。控制页面和弹窗随桌面主题即时换色。已有 s3.87 的设备刷入应用分区后，运行 `deploy_square_control_themes.py --port COM5 --controls-ui-only` 并重启。

设备启动时从板载 PCF85063ATL 恢复已保存的 UTC 时间，联网后由 SNTP 校准。设备还没有有效时间时，桌面显示「等待校时」。RTC 失去供电后需要重新校时。

s3.89 将控制页的 Wi-Fi 和校时状态更新交回应用任务处理，并提高听书和儿歌解码、输出任务的调度优先级。PCM 缓冲优先使用 128 KiB PSRAM，分配不足时退回 64 KiB。已有 s3.88 的设备只需更新应用分区。

s3.90 为应用商店使用方屏布局，标题、刷新、三组标签和应用列表采用桌面色板。支持桌面配色的 App 在打开时取用相同的页面底色。额度与翻页时钟的旧版、迷宫、轻学习及电子宠物保留独立配色。

从 s3.89 更新应用分区后，运行 `deploy_square_control_themes.py --port COM5 --store-ui-only` 与 `deploy_network_status.py --port COM5 --weather-only`，然后重启。两个脚本位于 `codex-quota-monitor/tools`。天气保持原有城市、预报和动效，背景纹理叠在桌面色板上。

s3.91 将六套桌面色板接入天气的总览和详情，提亮墨绿，并统一城市选择、曲线及预报卡片的配色。已有 s3.90 的设备刷入应用分区后，分别运行 `deploy_square_control_themes.py --port COM5 --apps-ui-only`、`deploy_square_control_themes.py --port COM5 --controls-ui-only` 和 `deploy_network_status.py --port COM5 --weather-only`，然后重启。

s3.94 与鱼缸 0.1.5 将游动绘制迁至原生 RGB565，动画、行为决策各自定时，沿用应用分区更新和 SD 应用安装。
s3.95 与鱼缸 0.1.6 恢复上浮的小气泡，为两侧前景水草加入局部摆动。

s3.93 将天气的显示行缓存扩展到口袋鱼缸。现有 s3.92 设备安装应用分区固件和鱼缸 0.1.4 后即可启用。

s3.92 恢复 s3.90 的深墨绿桌面和控制色板，底色为 `#101714`。天气沿用同一底色，保留总览、详情和预报卡片的配色层次。从 s3.91 升级时，刷入应用分区后运行 `deploy_square_control_themes.py --port COM5 --controls-ui-only`，然后重启。

从早期版本升级到 s3.86，已装方屏主题的设备，通过 USB 运行 `deploy_square_control_themes.py --port COM5 --apps-ui-only` 、`deploy_network_status.py --port COM5 --weather-only` 和 `deploy_child_audio_ui.py`，然后重启加载桌面、文件、天气和儿童模式资源。

固件在启动日志和 USB 的 DeviceModes.GetState 提供 ESP-IDF 复位原因编号 `reset_reason`，USB 状态也提供毫秒运行时间 `uptime_ms`。普通息屏沿用 10 分钟阈值，避免触摸与定时检查并行时误算空闲时间。

## 固件文件与备份

`packages/apps` 保存可安装 BPK，天气 [0.2.19](packages/apps/local.weather.debug.0.2.19.bpk)、听书 [0.3.10](packages/apps/local.audiobook.debug.0.3.10.bpk)、小马助手 [0.2.6](packages/apps/local.voiceassistant.debug.0.2.6.bpk)、儿歌 [0.1.6](packages/apps/local.nurserysongs.debug.0.1.6.bpk)、鱼缸 [0.1.12](packages/apps/local.aquarium.debug.0.1.12.bpk)。内置控制、文件与应用商店的更新见 [方屏资源包 v3](packages/resources/square-suite-v3.zip)。`packages/firmware` 包含 [s3.106 应用分区固件](packages/firmware/brookesia-0.8.3-s3.106-app-only.zip) 及历史版本，更新步骤见 [资源监控](codex-quota-monitor/RESOURCE_MONITOR.md)。历史 [s3.58 更新包](packages/firmware/brookesia-0.8.3-s3.58-app-only.zip) 附带只用于核对的分区表。校验值见 `packages/SHA256.json`。
它们不包含用户 NVS、Wi-Fi 数据或设备系统资源分区，不能当成任意新设备的完整恢复镜像。

原电脑的恢复工具会检查完整备份和设备身份，新电脑没有备份时会拒绝直接烧录。这是已有防误刷机制。
已验证的私有整机备份仍在原电脑 `codex-quota-monitor/runtime/backups`，需要自行离线保管；不要提交 GitHub。
新电脑可直接开发及安装应用，不需要这些备份。

## 测试与开发记录

```powershell
# 位于 codex-quota-monitor
.venv\Scripts\python.exe -m unittest discover -s tests
node ..\brookesia-apps\codex-quota\tests\main.test.cjs
node ..\brookesia-apps\weather\tests\main.test.cjs
node ..\brookesia-apps\audiobook\tests\main.test.cjs
node ..\brookesia-apps\flip-clock\tests\main.test.cjs
node ..\brookesia-apps\voice-assistant\tests\main.test.cjs
node ..\tests\child_ui_flow.cjs
```

本次更新的功能、修复和验证结果见 [CHANGELOG.md](CHANGELOG.md)。

详细记录：
[桌面与驱动](codex-quota-monitor/BROOKESIA.md)、
[设备验证](codex-quota-monitor/BROOKESIA_VERIFICATION.md)、
[额度动画](codex-quota-monitor/PACMAN_QUOTA.md)、
[天气](codex-quota-monitor/WEATHER.md)、
[听书](codex-quota-monitor/AUDIOBOOK.md)、
[翻页时钟](codex-quota-monitor/FLIP_CLOCK.md)、
[小马助手](codex-quota-monitor/VOICE_ASSISTANT.md)。
历史记录中的绝对路径、串口、MAC 和日志指向原电脑，迁移时按实际位置使用；运行日志不随仓库上传。

## 桌面图标与背景

[奶油手绘主题](themes/cream-handdrawn-v1/README.md) 包含 8 个应用图标、480×480 壁纸和可回滚的 USB 部署工具。无需重新烧录固件；重新安装应用后可单独重应用主题。

上游及第三方许可见 `UPSTREAM_LICENSE`、`licenses` 和各组件原始许可文件。

儿歌、听书、电台现随系统桌面主题使用浅色或深色界面；见[音频应用主题与首曲修复](brookesia-apps/nursery-songs/README.md)。

儿童模式自s3.62开放“听书/儿歌/电台”统一音频权限，沿用原PIN、用时及音量限制；见[儿童模式](codex-quota-monitor/CHILD_MODE.md)。

儿童模式家长音量上限自s3.63可在10%～100%调整，默认30%，需原PIN验证；升级不会主动提高当前音量。
