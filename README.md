# 栖集 Qiji

一款面向创作者的 Windows x64 本地资源库。把不同磁盘上的素材放进同一个检索界面，文件仍留在原来的工程目录里。无需登录，也无需启动后台服务。

[下载 Windows 安装包](https://github.com/Domilo/XXXX/releases/latest/download/Qiji-Setup-1.0.0.exe) · [查看发行记录与校验值](https://github.com/Domilo/XXXX/releases) · [示例数据](samples/catalog.json)

![栖集资源库网格视图](docs/library.png)

## 五分钟上手

1. 安装并启动栖集。首次打开会载入 16 件艺术馆藏，可在「资源库管理」中移除或重新载入。
2. 点击「添加目录」或拖入文件夹。栖集递归扫描支持的文件，按原目录结构浏览。首次生成缩略图和配色需要一些时间。
3. 点击资源打开详情，添加标签、合集、星级和备注。标签和合集输入后按回车，多个名称用逗号隔开。点击色块可复制十六进制色值。
4. 搜索支持文件名、相对路径、标签、合集、备注。用空格分隔多个词，结果需同时匹配。可叠加类型、格式、构图、近似颜色和最低评分。
5. 原文件有增减、改名或移动硬盘重新连接时，点击顶部刷新。在目录视图下只刷新当前挂载点。跨目录移动和文件标识变化时可能需要重新标注。

![标签、调色板、评分和合集](docs/inspector.png)

| 操作 | 效果 |
| --- | --- |
| Ctrl + K 或 Ctrl + F | 聚焦搜索 |
| Ctrl / Shift + 单击 | 逐个或连续选择，支持批量增减标签与合集、评分和收藏 |
| Ctrl + A | 选择当前全部结果，包括未滚动到的内容 |
| 双击或选中后按空格 | 打开预览，左右方向键切换，Esc 退出 |
| 滚轮、拖动、双击图片 | 缩放、平移、复位 |
| 从卡片拖到其他应用 | 传递原文件，接收应用决定如何处理 |

## 格式与边界

| 类型 | 在应用中可做的事 |
| --- | --- |
| 图片 | 常见 JPG、PNG、WebP、GIF、SVG 等可预览。PSD、RAW、TIFF 等可索引，缩略图依赖 Windows 系统支持 |
| 音频和视频 | 内嵌播放器，实际解码能力取决于 Electron、容器和编码。视频缩略图依赖系统支持 |
| 3D | 可旋转和缩放小于 80 MB 的 OBJ、STL 几何模型。未载入外部材质。FBX、Blend 等可索引 |
| 文本和文档 | UTF-8 文本预览前 256 KiB，PDF 逐页渲染，Office 等可索引 |
| 字体 | 常见 TTF、OTF、WOFF、WOFF2 可输入试排文字 |

完整扩展名见 [desktop/library.cjs](desktop/library.cjs)。外部依赖、加密文档、复杂字体和过大的文件可能无法预览，可使用详情中的「定位文件」。当前版本使用本地关键词和色相匹配，未接入在线模型或影视刮削服务。

## 数据与备份

- GitHub 收录源码、公开示例库、界面截图和发布文件。程序没有自动上传或远程同步功能。
- 默认数据目录是 `%APPDATA%\Qiji\library`。索引、绝对根路径、相对文件名、缩略图、备注、标签和收藏保存在 SQLite 中。可用 `QIJI_HOME` 指向独立的数据目录。
- 离线目录与缺失文件在刷新后仍保留记录。同一挂载目录内，在文件系统提供稳定文件标识时可识别普通改名。移除目录会删除它的标注和索引，请提前备份。
- 「资源库管理 → 备份数据库」生成独立的 SQLite 快照。备份含私人路径和缩略图，请私下保存。原文件需另行备份。
- 恢复时先退出程序并停止 CLI，保留原数据目录的整份副本。使用空数据目录，将快照复制进去并命名为 `catalog.sqlite` 后重新启动。保持原盘符和路径不变。不要混用其他数据库的 WAL 或 SHM 文件。
- 应用不会修改素材或自动监控磁盘。请挂载具体素材文件夹，避免全盘扫描。拒绝重复、嵌套的挂载路径，扫描跳过符号链接、版本库和部分系统目录。

## 从源码运行

开发与测试使用 Windows x64、Node.js 24 和 pnpm 11。安装包本身无需另装 Node.js。发布程序未作 Authenticode 签名，下载后可对照发行页的 SHA-256 校验值。

```powershell
pnpm install --frozen-lockfile
pnpm start
pnpm test
pnpm run test:ui
pnpm run dist:win
```

安装包输出到 `release/`。桌面测试使用临时数据库。可将 `QIJI_FIXTURES` 设为仅含测试用 MP4、WAV 和 PDF 的目录，增加三项预览检查。

### CLI

桌面端与 CLI 共享 [SQLite 索引模块](desktop/library.cjs)。扫描命令只更新索引。CLI 输出的 JSON 可能含私人信息。CLI 写入后可在桌面端刷新。

```powershell
node desktop/cli.cjs roots
node desktop/cli.cjs scan "D:\素材\参考图"
node desktop/cli.cjs find "莫奈"
node desktop/cli.cjs refresh
```

## 设计参考与素材来源

| 参考项目 | 本项目借鉴的功能思路 |
| --- | --- |
| [Super](https://github.com/aimtowin/Super) | 素材工作区、颜色筛选与合集 |
| [Serpent](https://github.com/dolag233/Serpent) | 多种资产的统一管理、标签和评分 |
| [PrismVault](https://github.com/xiyunyun/PrismVault) | 跨盘目录挂载、原地索引与多视图预览 |
| [Kura](https://github.com/p-nickzhang-q/kura) | 桌面端和 CLI 共享数据库，扫描与文件操作分离 |

上述项目用作功能参考。应用界面与索引逻辑独立实现。第三方依赖许可见 [THIRD_PARTY_NOTICES.txt](THIRD_PARTY_NOTICES.txt)。

示例图像来自 [Art Institute of Chicago 开放接口](https://api.artic.edu/docs/)，采集时仅选取 `is_public_domain=true` 的作品。每项的原题、作者、年代、馆藏链接与 IIIF 图像标识见 [samples/catalog.json](samples/catalog.json)。中文文件名、标签、星级与合集用于演示。
