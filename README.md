# dsh-ssh

中文 | [English](README.en.md)

DeepSeek Harness 的 SSH 插件。通过远端 `sshd`（exec + SFTP，远端零安装）将远程目录作为工作区，或以「完整 SSH 访问」模式直接连接远程主机。

## 功能

- **侧边栏主机管理**：在主页左侧「SSH 连接」管理多个主机配置，支持每张卡片独立开关启用/停用、测试连接并显示延迟。
- **密钥与密码认证**：支持密码、SSH 密钥（含加密私钥口令）及系统原生文件对话框选择私钥；密钥与密码仅在本地插件内处理，不经过模型。
- **远端目录浏览**：支持路径输入跳转、主目录与上一级图标导航，查看权限、所有者、所有组和修改日期。
- **完整 SSH 访问**：在「选择工作区目录」左下角直接接入远程主机，无需绑定目录，默认工作目录为远端 `$HOME`。
- **8 个工具远端路由**：`bash`、`read`、`write`、`edit`、`read_image`、`glob`、`grep`、`working_directory` 自动在远端执行，含后台任务（`run_in_background`）与 sandbox 策略。
- **安全与容错**：TOFU 首次连接指纹确认、按主机与算法校验 `known_hosts`、断线重连、POSIX 原子写入、SFTP 不可用时自动降级 exec+base64。

## 安装

CLI（本地路径或 Git 仓库）：

```bash
dsh plugin --profile web add <本地 packages/dsh-ssh 路径>
# 或从 Git 安装
dsh plugin --profile web add github:dsh-ssh/dsh-ssh#path:packages/dsh-ssh
```

桌面版：在「插件 → 添加插件 → 安装第三方插件」中输入本地 `packages/dsh-ssh` 目录路径或 Git 仓库地址。

卸载：

```bash
dsh plugin --profile web remove @dsh-ssh/dsh-ssh
```

## 使用

1. 在左侧侧边栏打开「SSH 连接」，添加主机并测试连接，首次连接按提示确认指纹。
2. 新建或切换工作区时，在「选择工作区目录 → 远程主机」中选择已启用主机。
3. 浏览并打开远端目录，或点击左下角「完整 SSH 访问」直接开始会话。

## 执行位置

| 能力 | 执行位置 |
|---|---|
| `bash`、`read`、`write`、`edit`、`read_image`、`glob`、`grep`、`working_directory` | 远端主机（SSH） |
| 技能（skill）、MCP 工具及其他宿主工具 | 本地机器 |

## 兼容性与限制

- 运行环境：Node >= 18、DeepSeek Harness（纯附加、不修改 core、与 preset 无关）。
- 远端系统：Linux / macOS（需 `sshd`），不支持 Windows 远端。
- 仅支持单跳直连，暂不解析 `~/.ssh/config` 与 `ProxyJump`。
- 远端搜索基于 `find` / `grep`，规则与本地 `rg` 略有差异；SFTP 被禁用时降级 exec+base64 速度较慢。

## 开发

见 [CONTRIBUTING.md](./CONTRIBUTING.md) 与 [AGENTS.md](./AGENTS.md)。

## License

[MIT](./LICENSE)
