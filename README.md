# 🎄 3D 星光圣诞树 · Tesla 车机 & 桌面互动版

专为桌面浏览器与特斯拉车机浏览器（AMD Ryzen / Intel）打造的高颜值 3D 互动粒子圣诞树，零构建工具、核心 Three.js 依赖已本地打包（国内/车载网络秒开，不白屏）。

## ✨ 核心特性

- **双视觉主题无缝切换**：`黑金星空`（默认，香槟金粒子 + 暖金螺旋光带 + 双层星轨光环）与 `冰蓝星轨`（极地冰蓝粒子 + 银蓝星轨），支持底部样式选择器与 `?style=gold|ice`。
- **树形 ↔ 星云形变**：点击 `散开圣诞树` / `聚合成树`、按 `Space`（或 `T`/`S`）、或通过摄像头手势在 3D 圣诞树与漫天星云间丝滑过渡。
- **3D 互动礼盒彩蛋系统**：树底与星云中分布 6 个可点击拆开的 3D 礼盒，点击弹出磨砂玻璃惊喜卡片；支持通过左上角 `制作礼物盒` 自定义标题与祝福语（保存在 `localStorage`）。
- **拍立得照片墙**：内置 7 张高审美冬日拍立得插画卡片，开箱即用；支持点击卡片或 `放大照片` 居中浏览，支持 `挂照片到树上` 与 `清除树上照片`（纯浏览器本地处理，不上传服务器）。
- **纯 Web Audio 圣诞八音盒**：零外部 MP3 风险，点击 `打开音乐` 后实时合成播放《We Wish You a Merry Christmas》与《Jingle Bells》。
- **可选摄像头手势**：点击 `开启摄像头手势` 后才按需加载 MediaPipe 手势模型；支持握拳聚树、张掌散开、挥手旋转、捏合放大照片；无摄像头或拒绝授权时自动保持触控/鼠标模式。
- **车机友好细节**：自适应画质档位（`?quality=high|medium|low`）、全屏按钮、实时圣诞倒计时、可编辑祈福语，以及隐藏界面后的右下角低透明度 `显示界面` 恢复胶囊。

## 🚀 本地运行

```bash
python3 -m http.server 8000
```

浏览器打开 `http://localhost:8000` 即可体验。

## 🙏 开源致谢 & License

本项目基于 MIT 开源项目 [Timo8848/gesture-Christmas_tree-3d_with_photo](https://github.com/Timo8848/gesture-Christmas_tree-3d_with_photo)（Copyright (c) 2025 Pan Wang）与 [Three.js](https://threejs.org/)（MIT License）构建与扩展，遵循 MIT 开源协议，详见 [LICENSE](LICENSE)。
