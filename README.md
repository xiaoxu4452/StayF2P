# StayF2P · 你能坚持多久不充值？

[在线游玩 · Play in browser](https://xiaoxu4452.github.io/StayF2P/) | [Godot licenses](public/Godot-LICENSES.txt)

## 中文

三局两胜。把对手击出擂台即可得分，14 秒后擂台开始缩小。对手均为电脑。充值仅为打字模拟，不涉及真实支付。大厅左下角可切换语言。

| 操作 | 键盘和鼠标 | 手机 |
| --- | --- | --- |
| 移动 | WASD 或方向键 | 拖动左侧摇杆 |
| 攻击 | J 或鼠标左键，可按住 | 按住红色剑形键 |
| 闪避 | 空格或鼠标右键 | 点蓝色双箭头 |
| 暂停或返回 | Esc | 右侧暂停键 |
| 全屏 | F11 | 右上角全屏键 |

手机竖屏时画面自动旋转，请将手机向左转至横向。首次轻触游戏区域会尝试全屏并锁定横向。部分浏览器限制全屏或锁定方向，此时仍可使用旋转布局。模拟充值时轻触输入框调出键盘。

请使用支持 WebGL 2 的新版浏览器。首次加载需要下载引擎、游戏及中文字体。进度保存在当前浏览器的站点数据中，清除数据可能丢失进度。网页版与 Windows 版存档独立，无 Steam 成就或云同步。

## English

Win two rounds by knocking your rival out of the ring. The arena shrinks after 14 seconds. All rivals are bots. Top-ups are typing challenges with no real payments. Switch languages in the lower-left corner of the lobby.

| Action | Keyboard and mouse | Touch |
| --- | --- | --- |
| Move | WASD or arrow keys | Drag the left stick |
| Attack | Hold J or left click | Hold the red sword |
| Dash | Space or right click | Tap the blue chevrons |
| Pause or back | Esc | Pause button |
| Fullscreen | F11 | Top-right button |

The game rotates automatically in portrait. Turn the phone counterclockwise to play. The first tap on the game requests fullscreen and landscape lock. Browsers that restrict these features keep the rotated layout. Tap the text field to type during mock top-ups.

Use a current browser with WebGL 2. The initial download includes the engine, game and Chinese font. Progress is local to this browser and can be lost if site data is cleared. Windows saves are separate. Steam achievements and cloud sync are disabled.

## 构建 · Build

GitHub Actions 校验 Godot 4.5.1 官方模板，打包网页适配脚本与 Noto Sans SC 字体，运行 Chrome 启动测试后发布到 Pages。原始资源包来自 Windows 试玩版 0.3.0，仓库不包含完整可编辑工程。

GitHub Actions verifies the official Godot 4.5.1 template, packages the web adapter and [Noto Sans SC](https://github.com/google/fonts/tree/main/ofl/notosanssc), runs a Chrome launch test and publishes to Pages. The original pack comes from the Windows 0.3.0 demo. The complete editable Godot project is unavailable.


## 本地缓存与离线游玩 · Local cache and offline play

首次联网加载完成后，请用同一浏览器、同一网址再次打开。新版浏览器会在允许的情况下缓存游戏和页面。下载中断或加载失败后，点击“重试”即可只补下未完成的分块（已校验分块和断点进度都会保留，无需整页重下）。无痕模式、空间不足或清除网站数据都可能使缓存失效。请勿为刷新缓存随意清除网站数据，以免同时删除存档。

After the first successful online launch, reopen the same URL in the same browser. Supported browsers cache the page and game locally. If a download is interrupted or fails, use Retry to fetch only missing chunks (verified chunks and byte ranges are reused). Private browsing, storage pressure or clearing site data may remove cached files. Clearing site data may also delete saves.

加载器将引擎、游戏包、脚本与音频 worklet 统一切成 256KB 的内容寻址分块（SHA-256 校验），由同源 Pages 与多个加速镜像（jsDelivr 的 gcore / testingcf 节点、gh-proxy 等）错峰竞速下载：本机或同源速度快时只走同源；同源卡死或速度过慢时自动切换镜像并支持 Range 断点续传。分块随 Actions 发布到 `web-dist` 分支，供各镜像直接拉取。
