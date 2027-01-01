# Fishing Copilot app (React Native)

Phone app for Fishing Copilot: plan a fishing trip with the copilot ("Echo"), keep a catch-card collection, a gear
wall and a pond. It talks to the Flask server in `LuyangG42/fishing-copilot-v2`; this repo has no backend.

- Stack: Expo SDK 58, React Native 0.88, expo-router (routes in `src/app/`), TanStack Query (server data, cached on the
  phone), Zustand (app state), i18next, TypeScript strict.
- Layout: `src/app/` routes are one-line re-exports of screens in `src/features/<feature>/`. Shared UI in
  `src/components/ui`, app-level pieces in `src/components/app`, server calls in `src/services/api`, stores in
  `src/stores`, theme tokens in `src/theme`, CN/EN copy in `src/i18n/locales`.
- Run: `npm ci`, copy `.env.example` to `.env`, `npx expo start`. Check: `npm run ci`.
- Decisions with dates: `docs/decisions.md`.
- Monitoring (Discord notices, security checks, crash reports): `docs/monitoring.md`.

## 开发规则（写代码时遵守）

规则只在这里写一份，其他文档引用这里，不要复制。

### 动手前按顺序问

1. 这个改动真的需要吗？需求说不清就先问，不要猜着加功能。
2. `src/components`、`src/features/*`、`src/stores`、`src/services/api` 里有没有现成的组件、store、API 函数能直接用？
3. React Native / Expo SDK 自带能力能不能解决？
4. 已安装的依赖能不能解决？新增依赖要能在 Expo Go 里跑（看 `expo/bundledNativeModules.json`），带原生代码或 config plugin 的要在 PR 里说明理由。
5. 以上都不行，再写能满足需求的最少代码。

- **入口单次校验**：服务器响应只在 `src/services/api` 映射层整理一次（比如把可能缺的数组补成空数组），之后依靠类型流转，不在各层重复判断。
- **拒绝提前抽象**：单次使用的逻辑就近内联；只有一个实现时不建通用组件、抽象层或工厂。
- **控制复杂度**：非必要不用 `try/catch`；能由一个函数或组件清楚完成的，不要强行拆分。
- **修根因**：bug 修在共享的 store / 组件 / API 层，不要在某个页面打补丁绕过。
- **有意的简化要写明**：故意不做的事（不分页、不离线缓存等）在代码旁注释写清上限和什么情况下要升级。
- **永不简化**：输入校验、登录会话、账户删除、隐私数据，不适用以上“少写”原则。

### 一条实现路径

- 同一件事只保留一种实现。iOS / Android / Web 差异用 `Platform.select` 或 `.web.tsx` 平台文件在最小范围内处理。
- 重构或迁移时不保留旧实现、兼容分支或 fallback。
- 服务器旧字段 / 新字段兼容只放在 `src/services/api` 映射层，并写清服务器哪个版本之后可以删。
- 服务器数据用 TanStack Query（`useQuery` / `useMutation`，key 以资源名开头，如 `['posts', 'mine']`），会持久化到手机；不要把服务器列表再放进 Zustand 或页面 state。改了数据后 invalidate 对应的 key。

### 账号数据与隐私

- 登录状态是服务器的 session cookie，由系统 cookie 存储保管；App 自己不存任何凭据。退出登录时即使离线也要清掉手机上的 cookie（`clearSessionCookie`）。
- `src/storage` 只放设备偏好（语言、主题、单位、信息来源）和服务器数据缓存（`cacheStorage`，由 `src/services/query.ts` 写入），不放凭据。
- 登录、退出登录、删除账户时清掉上一个账号的数据：内存里的 store 和手机上的缓存（`authStore` 调 `clearServerCache` 统一清理）。
- 用户可见文案全部走 i18n（`en.json` 和 `zh.json` 一起改）。服务器返回的错误句子原样显示。
- 不用 `console.*`（lint 报错）。
- 崩溃上报（Sentry，`src/services/error-reports.ts`）只带错误本身和 App / 系统 / 机型信息：不设置用户，不带请求、输入内容、定位和操作轨迹；不开 Sentry 原生端（`enableNative`）和性能追踪（不写 `tracesSampleRate`，写 0 也会打开）。发出去的字段由 `scrubReport` 里的允许清单决定：要多带一项数据，先改清单和它的测试，并同步 App 内隐私政策。

### 测试

- 只为说得出名字的用户侧故障写测试：会话失效没退出、单位换算错、计划显示错位、接口解析失败、链接注入等。
- 样式、动画、布局在真机或模拟器上看，不写快照测试。
- 测试不连真实服务器、不等真实时间（mock fetch，用 fake timers）。
- 不为了让 CI 变绿而删测试、加 `.skip`、放宽断言或调高 `--max-warnings`。

### 工作流程

- 一个任务一个分支（`feat/...`、`fix/...`），PR 按 `.github/pull_request_template.md` 填写。
- PR 标题和提交信息用 Conventional Commits：`type(scope): 描述`（CI 检查标题）。
- 提交前本地跑 `npm run ci`（typecheck、lint、Expo 配置、测试）。
- 包管理器只用 npm，锁文件只有 `package-lock.json`。装 Expo 相关包用 `npx expo install`，保证版本和 SDK 匹配。
- 不提交构建产物（`dist/`、`.apk`、`.ipa`）、日志、压缩包和超过 2 MB 的文件（CI 检查）。
- 影响后续维护的决定写进 `docs/decisions.md` 并注明日期。

### 凭证

- 不读取、打印或提交 `.env*`（`.env.example` 除外）、EAS / App Store / Google Play 凭据、签名文件。
- 需要密钥时向用户要，或用 `.env.example` 里的占位值。
