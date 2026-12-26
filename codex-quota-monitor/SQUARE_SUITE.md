# 方屏应用界面与听书封面

适用于已装三套桌面的 ESP32-S3-Touch-AMOLED-2.16。s3.102 在应用启动和桌面资源变化时释放可重建的图片缓存。应用资源可以独立更新。

## 界面

| 应用 | 变化 |
| --- | --- |
| 听书 | [30 张对应故事的插画](../brookesia-apps/audiobook/assets/story-covers.png)，每页 4 篇，书架定位当前页，支持手动书签。手机换篇、自动续播和恢复时按文件名选择封面，扫描顺序不影响结果。 |
| 儿歌、电台 | 共用大号播放区，儿歌保留分区和选曲，电台保留真实频道与分类。 |
| 控制、文件、应用商店 | 调整字号、卡片层次和列表触控区，保留原生设置、文件操作及安装流程。 |
| 天气、导航、小马助手、儿童模式 | 强化温度、路口指示、语音操作和家长控制的主信息。继续使用设备真实数据和授权。 |
| 口袋鱼缸、电子宠物、时钟、额度 | 新鱼册按两列展示八种生物，最多同时选择五种。调整小马表情配色、时钟信息和额度布局。 |
| 轻学习、小马迷宫 | 保留实拍动物卡片。迷宫使用[分块墙面缓存](../brookesia-apps/gravity-maze/RENDER_CACHE.md)，保持原世界坐标、连续镜头和碰撞。 |

听书封面为 204×136 的 PNG。未收录的自有音频显示通用书本图，原来的「小马和月亮灯」另有兼容封面。更新不附带录音，也不改动音频文件。书架每页显示四张缩略图，直接复用封面图源。

## 四个音频应用的独立更新

- 听书 0.3.10、儿歌 0.1.6、电台 0.1.7 使用相同的音量显示、锁屏、播放区和三项底栏。点左上角的名称返回桌面。听书右侧的「…」包含倍速和语音控制，定时页保留单个选择框，锁屏后连按两次音量＋解锁。
- 儿歌直接打开上次的专区，点「专区」可换到摇篮曲。倒计时期间仅压暗本应用界面，保留系统亮度。电台点星标切换收藏，点「…」直达收藏列表。波形按播放状态循环，未采集音频振幅。
- 小马助手 0.2.6 使用蓝色待机、青绿色聆听、紫色处理、橙色回答。聆听阶段读取麦克风电平，其他阶段为状态动画。保留电脑与小智模式、转写、答复和激活流程。
- 在 s3.103 上验证四个应用逐一启动、返回和听书 30 张封面、8 页书架。此项检查没有播放音频。手机与网络服务的真实联调另行进行。
- 使用 Node 和 sharp 运行 `node tools/build_audio_screens.cjs` 生成布局与界面图标。可单独打包和安装，安装后重启设备。

```powershell
python tools/package_square_apps.py audiobook nursery-songs radio voice-assistant
python codex-quota-monitor/tools/deploy_square_suite.py --port COM5 --only local.audiobook local.nurserysongs local.radio local.voiceassistant
```

## 已有设备更新

从仓库根目录执行，使用已配置 Brookesia USB 的 Python 环境。先停止占用串口的监控程序，退出媒体播放并解锁回到桌面。按设备实际串口替换 COM5。

1. 先按[应用分区升级流程](RESOURCE_MONITOR.md)备份整机并安装 [s3.102](../packages/firmware/brookesia-0.8.3-s3.102-app-only.zip)。已有 s3.101 也能先安装这些资源。
2. 运行 `python codex-quota-monitor/tools/deploy_square_control_themes.py --home-only --port COM5`，安装预转换的 RGB565 晨光背景和带透明通道的两张双卡插画。工具备份原文件并验证新文件。
3. 运行 `python codex-quota-monitor/tools/deploy_square_suite.py --port COM5`。设备原有版本必须有对应的仓库 BPK。工具核对旧包和新包的摘要，只传输差异。SD 上的应用目录完整备份并暂存，包括 data、cache 和 files。儿童模式及三个内置应用的差异文件另存原件，写入后回读核对。
4. 看到 `Restart to load the verified resources.` 后重启，再打开应用。恢复原串口监控程序。

备份在设备的 `/sdcard/resource-backups/suite-*`。本机私有 `codex-quota-monitor/runtime/suite-*.json` 记录原目录、摘要和内置文件内容对应的序号。发布过程中捕获到异常会尝试回滚。断电时需先对照日志和设备上的实际路径核对，勿直接删除备份。备份包含用户数据，不提交仓库。

## 构建和验证

- 以各应用 `src` 为准。在装有 sharp 的 Node 环境中用 `node tools/build_player_art.cjs` 重绘播放器插画与图标，`node tools/encode_square_headers.cjs` 将原桌面插画转换成 LVGL 9 原生资源。旧音频主题生成器仅适用于历史布局。
- `python tools/package_square_apps.py` 打包 13 个可见的本地应用和 7 个原生界面文件，并更新校验表。版本清单见 [versions.json](../versions.json)。隐藏的快捷控制组件保持原版。
- 以下脚本从已解锁的桌面运行。第一项切换三种主题并恢复原主题，第二项逐个启动和退出应用。最后一项只用于标准 30 篇书库，临时安装测试脚本，静音逐一切换封面和书架页，恢复正式脚本并校验，最后打开听书。不要在测试中断电。

```powershell
python codex-quota-monitor/tools/verify_square_home.py --port COM5
python codex-quota-monitor/tools/verify_square_suite.py --port COM5
python codex-quota-monitor/tools/verify_story_covers.py --port COM5
```

串口验证覆盖应用状态、图源切换和控件尺寸。屏幕实拍、长期播放和实际触感需另行确认。

## 2026-12-25 实机记录

- 先前连续切换应用时，时钟和迷宫曾因连续内存不足加载失败。另一次从天气回到海上晨光桌面时，PNG 背景解码申请 334080 字节失败。最终版改用预转换的桌面资源，配合 s3.102 的缓存回收和迷宫分块绘制。
- 在同一次启动内，16 个可见应用逐个进入和返回。迷宫进入第 10 关就绪状态。三套桌面各完成 24 步翻页，控制、文件、应用商店、天气在各主题下完成共 12 次往返，均恢复桌面缓存。
- 听书逐一切换 30 个独立图源并翻过 8 页书架，封面控件 204×136，书架每行 432×66。恢复正式脚本并校验后再次打开听书，未启动播放。
- 结束时主题仍为琥珀双卡，系统报告本次开机内存分配失败 0 次、画布重试 0 次，无应用错误。
