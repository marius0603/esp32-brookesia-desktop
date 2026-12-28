# 额度显示 App

## 0.2.11 双卡片三主题版

[下载三主题版](../packages/apps/local.codex.quota.debug.0.2.11.bpk) · [源码](../brookesia-apps/codex-quota/variants/0.2.11/src) · [测试](../brookesia-apps/codex-quota/variants/0.2.11/tests/main.test.cjs) · [SHA-256 清单](../packages/SHA256.json)

本版本沿用 0.2.8 实屏修复版的整行刷新和吃豆人动效。两张卡片左侧显示剩余百分比，右侧显示重置倒计时。缺少任一额度时，对应卡片显示 `--` 并隐藏百分号和进度标记。需要七天趋势时可使用默认版 0.2.9。两版使用同一应用 ID，安装时会互相替换。

在「控制 → 显示与亮度 → 桌面主题」选择配色。应用启动和恢复时读取 `DeviceModes.GetState`，优先使用 `desktop_theme_applied`，其次使用 `desktop_theme_index`。前台每 3 秒复查一次，主题不变时跳过配色更新。临时读取失败时保留上一次桌面配色，首次无法识别时使用系统深浅色。

![墨绿时钟、海上晨光、琥珀双卡，使用示例数据](../brookesia-apps/codex-quota/variants/0.2.11/preview.png)

在仓库根目录运行 `node brookesia-apps/codex-quota/variants/0.2.11/tests/main.test.cjs` 可复测配色、切换、暂停恢复、额度请求和倒计时重绘。

实机使用 ESP32-S3-Touch-AMOLED-2.16 和固件 0.8.3-s3.106。切换三套桌面并重新打开额度应用，读回背景依次匹配相应色板。恢复原主题后再次核对。四轮共 24 次采样，每次刷新两条 480 × 84 横带，耗时约 43 至 66 毫秒，内存分配失败计数为零。

## 0.2.8 实屏修复版（rowfix2）

[下载修复包](../packages/apps/local.codex.quota.debug.0.2.8-rowfix2.bpk) · [源码](../brookesia-apps/codex-quota/variants/0.2.8-rowfix2/src) · [回归测试](../brookesia-apps/codex-quota/variants/0.2.8-rowfix2/tests/main.test.cjs) · [SHA-256 清单](../packages/SHA256.json)

这份独立安装包保留 0.2.8 的双卡片界面。应用内版本仍显示 0.2.8，请按文件名末尾的 `rowfix2` 和校验值区分。默认构建仍使用 0.2.9。重新安装原版或默认版会覆盖此修复。

倒计时变化时，应用同时更新文字和零宽边框的颜色，让 LVGL 重绘对应的 480 × 84 像素横带。横带底色始终与页面一致。顶部状态点、状态文字和刷新按钮各占独立位置。

在 ESP32-S3-Touch-AMOLED-2.16、固件 0.8.3-s3.106 上，只替换了 `app/main.js` 和 `res/screens/main.json`，保留设备上的主题和额度缓存。重启后连续 11 次采样均为两条横带，每次共 80,640 像素，约 48 至 68 毫秒。内存分配失败计数始终为零。实屏确认两行倒计时左侧的断续竖线和四处黑块均已消失。

在仓库根目录运行 `node brookesia-apps/codex-quota/variants/0.2.8-rowfix2/tests/main.test.cjs` 可复查深浅主题、顶部布局、130 次倒计时更新和原有的额度同步行为。

## 0.2.9 · s3.106

首页显示上次有效采样的北京时间。点击任一卡片可切换倒计时和重置日期时间，剩余量不超过 20% 时变为琥珀色，不超过 10% 时变为红色。点击「近7天趋势」查看两种窗口逐日消耗的百分点，点面板返回。仅累计同一天、同一重置窗口内实际采样的正增量。单个采样只建立基线，空白日不连线。记录仅保存在设备 /littlefs/quota-week.json。

电脑端收到新请求后先写入 /littlefs/quota-receipt.json。15 秒未收到结果时，有匹配回执显示「请求超时」，否则显示「电脑未响应」。旧版电脑端仍能同步，但不发送回执。登录失效时提示「请登录」。保留最近的数据并暂停动效，手动刷新仍可重试。

## 历史版本

`local.codex.quota` 0.2.5，使用现有Storage服务，可独立安装；当前系统固件仍为s3.63，无需重刷。
源码位于 `brookesia-apps/codex-quota`，桌面中文名称为“额度显示”。

新版采用系统深浅配色的双卡片：左侧72号大数字（100%及小数自动缩小），小号百分号依据原生文字实测宽度紧跟数字；右侧27号重置倒计时，每周天数另行显示。顶部状态胶囊、底部精简吃豆人轨道，主数字与百分号分离，整页无滚动。屏幕480×480，卡片428×178，保留底边手势空间。

额度显示至一位小数，原始额度和豆子计算不舍弃精度；未知额度显示--，不按100%或0%处理。背景读取SystemCore.GetEnvironment.theme_id，打开/恢复页面时应用浅色或深色主题；配色失败时保留深色回退。

倒计时不重复显示“重置”，超过一天时保留天数。

![布局预览，73%和64%为演示数据](../brookesia-apps/codex-quota/assets/quota-cards-preview.png)

该预览由应用布局及脚本生成，用于核对比例，不是设备截图，也不是当前账户数据。
设备仍从 `/littlefs/quota.json` 读取真实额度，示例数值不会上传至设备。
每颗完整豆子代表5%剩余额度，部分豆子以透明度显示不足5%的部分；
吃豆人位置随真实已用比例变化，嘴巴每240ms开合，动画不消耗或改变额度。
过期数据停止动画，后台停止动画定时器；同一QuickJS VM可重复打开。

Q版额度图标已随应用打包，后续重装不再依赖一次性的桌面主题覆盖。
更新图标或名称后需要重启设备以清除桌面缓存。

构建与验证（仓库根目录）：

```powershell
codex-quota-monitor/.venv/Scripts/python.exe codex-quota-monitor/tools/build_quota_bpk.py
node brookesia-apps/codex-quota/tests/main.test.cjs
```

构建直接打包JSON、JS和PNG资源，不需要Node打包工具；PNG由现有固件解码。
发布包为 `packages/apps/local.codex.quota.debug.0.2.5.bpk`，SHA256见 `packages/SHA256.json`。
安装前暂停占用同一USB接口的额度采集器，再执行：

```powershell
codex-quota-monitor/.venv/Scripts/python.exe codex-quota-monitor/tools/deploy_quota_cards.py --port COM3
```

已有SD应用建议使用 `tools/deploy_quota_requests.py --port COM5`：逐文件暂存并哈希验证JS/界面/manifest/root四文件，切换前备份整个旧目录，保留当前安装的主题图标、额度文件和音量。完成后重启一次以登记版本。无需覆盖固件、PIN或系统偏好。
私有设备验证结果保存在 `codex-quota-monitor/runtime`，不纳入Git。

## 设备请求与Codex联动

- 额度页启动/恢复时立即发出一个带唯一`request_id`的请求，前台每60秒再次请求；离开额度页标记inactive并停止请求。请求文件是`/littlefs/quota-request.json`，不含账号或凭据。
- 手动运行一次`launch-codex.ps1 -InstallShortcut`，会创建桌面**Codex (device sync)**快捷方式。之后从这个入口打开Codex即会启动轻量USB监听，无需再手动启动同步程序；退出Codex桌面后自动结束。不创建开机启动项或计划任务，原来的Codex启动入口不受修改。
- 监听约每2秒检查设备请求，只有新请求且Codex桌面正在运行才调用`account/rateLimits/read`。查询使用单独的短时`codex app-server --stdio`辅助进程，读取完成即关闭，不发起模型对话。
- 不再由电脑定时查询或周期发送旧缓存。`poll_seconds`仅保留给旧版独立固件，当前Brookesia模式不使用它。显示有效性不依赖电脑写文件的心跳。
- 设备发出请求后15秒内没有对应有效结果，显示**已过期**并暂停吃豆人动画，保留最后一次真实数字。旧请求、其他请求的响应以及单独刷新的`bridge_at`都不能恢复有效状态；匹配的新成功结果到达后才恢复。明确的未登录回应显示**需登录**，其他查询失败显示已过期。
- Windows进程检测区分真正的Codex桌面与后台app-server，辅助进程不会让监听误认为桌面仍在运行。当前启动器支持本机使用的`OpenAI.Codex` Store包，并按包家族名激活，以适应版本升级。

2026-11-10验证：JS覆盖60秒请求、15秒无回应过期、旧响应不能续期、暂停/恢复及原动画；电脑39项测试通过，包括缺请求/无Codex不查询、无设备请求不轮询、查询后辅助进程关闭及退出检测。实机无监听显示已过期，联动启动后匹配响应恢复已同步，第二次请求间隔约60.1秒。联动启动已实际验证；退出条件使用模拟进程状态测试，未关闭当前正在进行开发的Codex窗口。

2026-10-27实机验证：安装并重启后中文名称、图标索引及图标文件尺寸正确；
真实额度、吃豆人位置和8帧以上动画一致，连续重新打开两次均无应用错误；
原有10篇故事和90%音量保留。

2026-11-10 / 0.2.5：已按用户认可的设计部署。72号数字加高至100像素避免原80号版本裁切，用户已确认两组数字完整；百分号再改为基于GetViewFrame的文字实际宽度定位，避免固定右列间距过大。JS回归涵盖深浅色、100%/小数、分行天数、百分号随数字定位及原60秒请求/15秒超时规则。设备重启登记0.2.5、应用运行及真实同步通过；浅色配色由JS回归验证，未临时修改设备的系统主题。

0.2.5最终实屏确认：两组数字完整，百分号跟随数字后的间距合适、显示完整。
