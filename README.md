# PANEL 94 · 灰墙短波

一座架设在无名北方工业城预制板楼顶层的深夜短波电台，只在 23:00–05:00 开播。纯代码实时渲染四套工业视觉频道、短波信号干扰与模拟声学引擎。

## 下载 Android APK

**[下载最新版 APK](https://github.com/asTHX/YEHAN/releases/latest)**

- 首个版本：[PANEL94-v1.0.0.apk](https://github.com/asTHX/YEHAN/releases/download/v1.0.0/PANEL94-v1.0.0.apk)
- 校验文件：[PANEL94-v1.0.0.apk.sha256](https://github.com/asTHX/YEHAN/releases/download/v1.0.0/PANEL94-v1.0.0.apk.sha256)
- 最低系统：Android 8.0（API 26）
- 应用包名：`com.asthx.yehan`

在手机上打开下载的 APK，按系统提示允许安装未知来源应用即可。安装包由发布密钥签名，后续版本会沿用同一密钥，可直接覆盖升级。

## 开发

需要 Node.js 24+ 和 npm：

```bash
npm install
npm run dev        # 本地网页开发
npm run lint       # TypeScript 检查
npm test           # 单元测试
npm run build      # 生成 dist/
```

Android 工程位于 `android/`，由 Capacitor 封装。修改网页代码后同步资源：

```bash
npm run build
npx cap sync android
```

## 发布新版本

Release 流程定义在 [`.github/workflows/android-release.yml`](.github/workflows/android-release.yml)。每次发布会依次执行类型检查、单元测试、网页构建、资源同步、带签名的 `assembleRelease`、APK 签名验证并发布 GitHub Release。

有两种触发方式：

1. **推送版本标签**

   ```bash
   git tag v1.0.1
   git push origin v1.0.1
   ```

2. 打开 [Android Release APK Actions](https://github.com/asTHX/YEHAN/actions/workflows/android-release.yml)，点击 **Run workflow**，填入新的版本标签（例如 `v1.0.1`）。

构建产物位于 Release 附件中，名称为 `PANEL94-<标签>.apk`，同时提供 `.sha256` 校验文件。Android `versionName` 取自版本标签（去掉前缀 `v`），`versionCode` 使用 Actions 运行编号并自动递增。

工作流从仓库 Secrets 读取发布签名：

- `ANDROID_KEYSTORE_BASE64`
- `ANDROID_KEYSTORE_PASSWORD`
- `ANDROID_KEY_ALIAS`
- `ANDROID_KEY_PASSWORD`

签名密钥和密码只保存在 GitHub 加密 Secrets 中，不随源码提交。请妥善备份这些值；若丢失，新版本将无法覆盖安装旧版本。

## 应用图标与启动页

Android 资源使用 PANEL 94 的深灰、暖白和信号橙配色。可通过以下命令重新生成图标和启动页：

```bash
python scripts/generate-android-assets.py
```
