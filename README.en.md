# dsh-ssh

[中文](README.md) | English

SSH plugin for DeepSeek Harness. Uses remote `sshd` (exec + SFTP, zero remote install) to open remote directories as workspaces or connect directly via Full SSH access.

## Features

- **Sidebar host manager**: manage multiple host profiles in the left sidebar (*SSH Connections*) with per-card enable/disable switches and live latency checks.
- **Key and password auth**: supports passwords, SSH keys (including encrypted key passphrases), and the native OS file dialog for picking keys; credentials stay strictly local and never pass through the model.
- **Remote directory browser**: direct path entry, icon navigation (go / home / up), and columns for permissions, owner, group, and modified date.
- **Full SSH access**: click *Full SSH access* at the bottom-left of the workspace picker to connect without binding a directory (defaults to remote `$HOME`).
- **8 routed tools**: `bash`, `read`, `write`, `edit`, `read_image`, `glob`, `grep`, and `working_directory` execute remotely, including background jobs and sandbox policy.
- **Reliability and security**: TOFU fingerprint confirmation, per-host/algorithm `known_hosts` checks, automatic reconnect, POSIX atomic writes, and exec+base64 fallback when SFTP is disabled.

## Install

CLI (local path or Git):

```bash
dsh plugin --profile web add <local path to packages/dsh-ssh>
# or from Git
dsh plugin --profile web add github:dsh-ssh/dsh-ssh#path:packages/dsh-ssh
```

Desktop: open *Plugins → Add plugin → Install third-party plugin* and enter the local `packages/dsh-ssh` directory path or Git repository URL.

Uninstall:

```bash
dsh plugin --profile web remove @dsh-ssh/dsh-ssh
```

## Usage

1. Open *SSH Connections* in the left sidebar, add a host, test the connection, and confirm the TOFU fingerprint on first connect.
2. Open *Select Workspace Directory → Remote host* and pick an enabled host.
3. Open a remote directory, or click *Full SSH access* at the bottom-left to start a session directly.

## Execution boundary

| Capability | Runs on |
|---|---|
| `bash`, `read`, `write`, `edit`, `read_image`, `glob`, `grep`, `working_directory` | Remote host (SSH) |
| Skills, MCP tools, and other host tools | Local machine |

## Compatibility and limitations

- Requirements: Node >= 18 and DeepSeek Harness (purely additive, zero core edits, preset-independent).
- Remote OS: Linux / macOS with `sshd` (Windows remotes are not supported).
- Single-hop direct connections only; `~/.ssh/config` and `ProxyJump` are not parsed.
- Remote search uses `find` / `grep` (minor differences from `rg`); exec+base64 fallback is slower when SFTP is disabled.

## Development

See [CONTRIBUTING.md](./CONTRIBUTING.md) and [AGENTS.md](./AGENTS.md).

## License

[MIT](./LICENSE)
