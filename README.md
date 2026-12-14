# Weatherleaf

一座跟随当地天气和时间变化的 2D 像素小院。面向 Windows 桌面，使用 PixelCore 和 Electron。

![湖畔小院、鸟舍和花圃](docs/garden.gif)

## 日常使用

- 右键更换城市、自动跟随位置、切换置顶或开机启动。允许 Windows 定位后可随所在城市更新天气。
- 拖动小院移动窗口。先点中小院，再用滚轮缩放。移出小院后需要重新点中。
- 点季节名可预览四季和奇遇。点小狗、食盆、鸟舍、花圃、门窗或路灯可以互动。
- 从托盘菜单选择退出。

## Windows 本地构建

1. 下载并解压 [Electron 44.7.0 Windows x64](https://github.com/electron/electron/releases/tag/v44.7.0) 到独立空目录 `%LOCALAPPDATA%\Programs\Weatherleaf`，确保目录下直接包含 `electron.exe` 和 `resources`。
2. 在仓库根目录打开 PowerShell，依次执行下列命令。第一条从上游获取城市表，第二条生成桌面程序及快捷方式。构建脚本要求全新的运行时目录，避免覆盖已有程序。

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\tools\prepare-cities.ps1
powershell -NoProfile -ExecutionPolicy Bypass -File .\tools\build-companion.ps1 -DesktopShortcut
```

3. 双击桌面的 Weatherleaf。需要 WebGL 2 和网络连接以获取实时天气。首次定位可以在 Windows 位置设置中授权。

![Weatherleaf 启动画面](docs/weatherleaf.png)

## 数据和依赖

- [PixelCore 引擎许可](prototype-2d/engine/LICENSE) 随引擎保留，仅适用于相应代码。
- [Electron](https://github.com/electron/electron) 运行时单独下载。分发运行时时请保留其许可及第三方声明。
- [Open-Meteo](https://open-meteo.com/) 提供天气和在线地理编码。[使用条款](https://open-meteo.com/en/terms)适用于相关服务。自动定位会将取整后的坐标用于在线天气请求。位置偏好、天气缓存和小狗记录保存在本机。
- 城市索引来自[和风天气地区列表](https://github.com/qwd/LocationList)。构建时读取数字 ID 的条目，仅在本地生成 `js/cn-locations.js`。本仓库不分发该数据表。若需发布包含该表的安装包，请先确认数据使用权限。
