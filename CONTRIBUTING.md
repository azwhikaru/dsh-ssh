# CONTRIBUTING

`@dsh-ssh/dsh-ssh` 架构设计与开发文档。用户说明见 [README.md](./README.md) / [README.en.md](./README.en.md)，开发硬约束见 [AGENTS.md](./AGENTS.md)。

## 架构设计

插件位于 `packages/dsh-ssh`（plain ESM，无构建步骤），纯附加于 DSH 公开契约：

```
DSH Host（本地）
├─ agent/created 钩子 → 仅对远端占位 cwd 会话遮蔽 8 个同名工具
├─ system-prompt/assemble 钩子 → 重写远端 working-directory / sandbox-policy 提示
├─ SshPoolService (sshPool) → ssh2 连接池（exec + SFTP / ExecFs 降级 / known_hosts TOFU）
├─ SshRemoteService (ssh) → 12 个 Typert RPC 端点（仅面向 UI，不对模型暴露）
└─ PluginConfigSchema → volatile hosts 字典（id -> HostConfig，secret 只写脱敏）

DSH Client（Web / Desktop）
├─ sidebar.panellist + main (id: ssh-hosts) → 左侧侧边栏「SSH 连接」管理页
└─ directoryFlow 槽（3 个入口，priority: -1）→ 本机/远程工作区选择 + 左下角「完整 SSH 访问」
```

### 路径路由与占位目录

- 远端工作区在本地映射为空占位目录 `~/.dsh/remote/<hostId>/<encodedPath>`，复用 DSH `workspaceRegistry`，不改动核心会话/工作区结构。
- 「完整 SSH 访问」模式使用 `~/.dsh/remote/<hostId>/_bare`，`routeByCwd` 返回 `{ kind: 'remote', mode: 'bare', hostId, remoteCwd: null }`；相对路径惰性解析为远端 `$HOME`，由 `src/remote-cwd.js` 按会话维护当前目录。
- 删除工作区时通过 `domain/changed` 自动清理本地占位目录。

### 工具路由与执行边界

- `agent/created` 检测到远端占位路径后，仅在该会话 scope 遮蔽 8 个同名工具：`bash`、`read`、`write`、`edit`、`read_image`、`glob`、`grep`、`working_directory`（远端会话强制挂载 `bash`，含 Windows 宿主）。
- 本地路径直接委托宿主原实现；技能（skill）、MCP 工具及其他宿主工具始终运行在本机。
- `bash` 支持 `workdir`、`presentationMeta.cwd` 与远端后台任务（`run_in_background` + 日志轮询，兼容 `JobHandle.append`）。
- Sandbox 写策略：`read-only` 拒绝写操作；`workspace-write` 限定工作区（完整 SSH 访问允许 `$HOME` 与 `/tmp`）；`danger-full-access` 放行。

### 连接、文件传输与目录元信息

- `src/ssh-core.js`：直接使用 `ssh2`，单连接复用 exec 与 SFTP；`writeFileAtomic` 固定使用 POSIX 路径；支持密码、私钥及加密私钥 `passphrase`；`testConnection` 返回 `latencyMs` 与 `connectMs`。
- `known_hosts`：支持明文与 OpenSSH hashed 条目，按主机/端口与公钥算法匹配；未知密钥返回结构化 TOFU 数据由前端弹窗确认写入，不匹配硬拒绝。
- 目录列表：`SftpWrapper.listDir` 解析 SFTP `longname`（含 `?` 链接数）并以 `attrs.mode`/`uid`/`gid` 兜底；SFTP 禁用时自动降级 `ExecFs`（exec + base64），优先 `find -printf`，在 BusyBox/Alpine 降级解析 `ls -la --full-time` / `ls -la`，统一返回 `permissions`、`owner`、`group`、`mtime`。

### 配置、凭据隔离与原生文件选择

- `HostConfigSchema` 字段：`id`、`name`、`enabled`（默认 `true`）、`host`、`port`、`user`、`auth`（`key` 含 `privateKeyPath` / `passphrase`；`password` 含 `password`）、`knownHostsPath` 及超时参数。
- 凭据保护：`password` 与 `passphrase` 声明 `.role('secret')`；`redactHosts` 禁止向前端回传明文；编辑未填新凭据时保留原值（支持 `clearPassphrase` 显式清除）；`_loadPrivateKey` 与 `_sanitizeAuthMessage` 阻止私钥路径与口令泄露到错误文本；所有主机管理 RPC 不注册为模型工具。
- 多主机 Profile 与开关：卡片开关直接修改 `enabled` 并清理连接池；停用主机在工作区选择器中隐藏且宿主/工具均拒绝连接。
- 原生私钥选择：`src/file-picker.js` 通过 `ssh/pickPrivateKeyFile` 调用系统文件对话框（Windows WinForms / macOS AppleScript / Linux zenity·kdialog），默认定位 `~/.ssh`。

### 客户端通信与插槽

- Typert 端点（12 个）：`testConnection`、`listHosts`、`saveHost`、`deleteHost`、`listRemoteDir`、`statRemote`、`resolveRemoteHome`、`createPlaceholder`、`trustHostKey`、`createBarePlaceholder`、`connectBareQuick`、`pickPrivateKeyFile`。
- 侧边栏页：`sidebar.panellist` + `main`（`ssh-hosts`）；通过 `settings.configure({ auto: false })` 关闭自动生成的通用设置页。
- 目录选择槽：`conversation.hero.workspace.directoryFlow`、`sidebar.workspaces.directoryFlow`、`workspace.picker.directoryFlow`（`priority: -1`），固定高度视口 + 遮罩加载动画。

## 本地开发

```bash
pnpm install
dsh plugin --profile dsh-ssh-dev add <本地 packages/dsh-ssh 路径>
dsh --profile dsh-ssh-dev --dump-config
```

桌面版在「插件 → 添加插件 → 安装第三方插件」填入本地 `packages/dsh-ssh` 绝对路径即以 `link:` 挂载；修改宿主 JS 后需彻底退出并重启桌面版。

## 测试与检查

```bash
cd packages/dsh-ssh && node --test test/*.test.js       # 单元测试（需 fail=0）
node packages/dsh-ssh/scripts/client-selfcheck.mjs      # 客户端静态自检
```

CI（`.github/workflows/ci.yml`）执行与上述一致的检查门槛。

### 真机测试配置（`test/live-config.mjs`）

默认主机为 `203.0.113.10`（未显式设置 `DSH_SSH_TEST_HOST` 时自动跳过并返回 0）：

| 环境变量 | 默认值 | 说明 |
|---|---|---|
| `DSH_SSH_TEST_HOST` | `203.0.113.10` | 远端主机地址 |
| `DSH_SSH_TEST_PORT` | `22` | SSH 端口 |
| `DSH_SSH_TEST_USER` | `ubuntu` | 登录用户 |
| `DSH_SSH_TEST_HOST_ID` | `00000000-0000-4000-8000-000000000000` | 测试 hostId |
| `DSH_SSH_TEST_KEY_PATH` | `~/.ssh/id_ed25519` | 私钥路径 |
| `DSH_SSH_TEST_REMOTE_ROOT` | `/tmp/dsh-ssh-test-root` | 远端测试根目录 |
| `DSH_SSH_TEST_REMOTE_WORKSPACE` | `/tmp/dsh-ssh-remote-workspace` | E2E 远端工作区 |

### 脚本清单（`packages/dsh-ssh/scripts/`）

| 脚本 | 用途 |
|---|---|
| `client-selfcheck.mjs` | 静态校验 `client.js` 契约、插槽、原语与内联 Typert 描述符 |
| `live-smoke.mjs` | 真实 SSH 建连 + exec + SFTP 冒烟 |
| `tools-live-smoke.mjs` | 远端文件读写与搜索原语冒烟 |
| `functional-live-test.mjs` | 功能与兼容性实测 |
| `bench.mjs` | 建连/exec/SFTP/搜索性能基准 |
| `sandbox-live-verify.mjs` | 远端 sandbox 写入策略验证 |
| `verify-agent-created.mjs` | `agent/created` 工具遮蔽验证 |
| `verify-remote-bg-created.mjs` | 远端后台任务全链路验证 |
| `verify-execfs-fallback.mjs` | 无 SFTP 时 `ExecFs` 降级验证 |
| `e2e-web-3080.mjs` | Web 服务全工具 E2E（`E2E_BASE` 可覆盖地址） |

## 已知限制

- 不解析 `~/.ssh/config`，不支持 `ProxyJump` 多跳。
- 仅支持 Linux / macOS 远端，不支持 Windows 远端。
- 远端 `mtime` 为秒级精度，并发写保护结合 size/内容校验与原子 rename。
- 远端搜索基于 `find` / `grep`，部分过滤细节与 `rg` 有差异；无 SFTP 时降级 exec+base64 速度较慢。

## 提交规范

- 遵循 [AGENTS.md](./AGENTS.md) 的注释、测试与 Conventional Commits 规则。
