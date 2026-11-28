# AGENTS.md

DeepSeek Harness SSH 插件开发规范与约束。架构与实现细节见 [CONTRIBUTING.md](./CONTRIBUTING.md)。

## 1. 硬约束

- **DSH core 零修改**：不修改 DSH core 及任何 core 包，只通过官方公开契约（tools / settings / slots / Typert / 生命周期钩子）附加。
- **远端零安装**：只依赖远端 `sshd`（exec + SFTP），不要求远端安装任何 agent、服务或内核模块。
- **纯附加、可插拔**：产物仅为可安装插件包（无独立 preset），卸载后 DSH 恢复原样。
- **本地工作区零影响**：非远端占位路径请求原样委托宿主实现。
- **版本无关**：不做版本硬绑定，优先运行时能力探测；`peerDependencies` 不加窄上限。
- **凭据本地隔离、敏感信息零入库**：密码、私钥、私钥口令只在插件本地处理，不进入模型上下文、工具接口、系统提示或报错文本；代码、测试与文档不写入真实主机、私网地址、本机路径或凭据（示例地址用 RFC 5737 如 `203.0.113.10`）。

## 2. 排除路线

- 不做 FUSE / sshfs 挂载。
- 不替换宿主单例 fs / shell 服务，只在工具层按 cwd 路由。
- 不提供交互式全屏 PTY、远端 agent / LSP / 文件监听、Windows 远端与 ProxyJump 多跳。

## 3. 目录结构

```
dsh-ssh/
├── AGENTS.md
├── README.md / README.en.md
├── CONTRIBUTING.md
├── .github/workflows/ci.yml
└── packages/dsh-ssh/                # @dsh-ssh/dsh-ssh（plain ESM，无构建）
    ├── index.js / tools.js / client.js
    ├── cordis.patch.yml / icon.svg / locale/
    ├── tools/                       # bash.js / fs.js / search.js / working-directory.js
    ├── src/                         # exec-fs / file-picker / placeholder / policy / remote-cwd / remote-jobs / remote / router / search / settings / ssh-core
    ├── lib/                         # hosts-model.js / typert-contribution.js
    ├── scripts/                     # 自检与真机验证脚本
    ├── test/                        # 单测 + live-config.mjs
    └── README.md
```

## 4. 常用命令

```bash
pnpm install
cd packages/dsh-ssh && node --test test/*.test.js       # 单元测试（fail=0）
node packages/dsh-ssh/scripts/client-selfcheck.mjs      # 客户端静态自检
```

隔离 profile 安装与检查：

```bash
dsh plugin --profile dsh-ssh-dev add <本地 packages/dsh-ssh 路径>
dsh plugin --profile dsh-ssh-dev remove @dsh-ssh/dsh-ssh
dsh --profile dsh-ssh-dev --dump-config
```

## 5. 代码注释、测试与 Git 规范

### 5.1 注释与测试规则

- 代码注释使用英文，只说明当前行为或非显而易见的外部契约/约束；禁止写过程编号或历史过程叙述。
- 外部环境参数统一通过 `test/live-config.mjs` 读取并支持 `DSH_SSH_TEST_*` 覆盖。
- 单元测试不依赖网络、真机或本机凭据，基线必须 `fail=0`。

### 5.2 Git 规范

- Commit message 使用英文 Conventional Commits：`feat|fix|docs|refactor|test|ci|security: <summary>`。
- 提交前必须通过 `node --test test/*.test.js`（`fail=0`）与 `client-selfcheck.mjs`。
- 违反 §1 硬约束的改动一律拒绝；未经用户要求不改写历史、不操作远端。

## 6. 参考

- 用户说明：[README.md](./README.md)
- 架构与开发指南：[CONTRIBUTING.md](./CONTRIBUTING.md)
- DSH 官方文档：https://deepseek-harness.github.io/deepseek-harness/
