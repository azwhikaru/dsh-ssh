// @dsh-ssh/dsh-ssh — native OS open-file dialog helper for selecting SSH private keys.
// Uses built-in OS tools (PowerShell WinForms on Windows, AppleScript on macOS,
// zenity/kdialog on Linux) with zero external packages so both Desktop and Web
// deployments can pick real filesystem paths starting in ~/.ssh.
import { execFile } from 'node:child_process';
import { existsSync as fsExistsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const DIALOG_TIMEOUT_MS = 5 * 60_000;

function runExecFile(execFileImpl, file, args, opts) {
  return new Promise((resolve, reject) => {
    execFileImpl(file, args, opts, (err, stdout, stderr) => {
      if (err) {
        err.stdout = stdout;
        err.stderr = stderr;
        reject(err);
      } else {
        resolve({ stdout: String(stdout ?? ''), stderr: String(stderr ?? '') });
      }
    });
  });
}

function escapePowerShellSingle(value) {
  return String(value ?? '').replace(/'/g, "''");
}

function escapeAppleScriptString(value) {
  return String(value ?? '').replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

function resolveStartDir(requested, home, existsSync) {
  const candidates = [];
  if (typeof requested === 'string' && requested.trim()) {
    const raw = requested.trim();
    const expanded = raw === '~' ? home : (raw.startsWith('~/') || raw.startsWith('~\\')) ? path.join(home, raw.slice(2)) : raw;
    candidates.push(expanded);
    candidates.push(path.dirname(expanded));
  }
  candidates.push(path.join(home, '.ssh'));
  candidates.push(home);
  for (const dir of candidates) {
    if (!dir) continue;
    try {
      if (existsSync(dir)) return dir;
    } catch { /* ignore */ }
  }
  return home;
}

/**
 * Open a native OS file-selection dialog for picking an SSH private key file.
 * @param {object} [options]
 * @param {string} [options.title] Dialog title.
 * @param {string} [options.initialPath] Optional current path or directory hint.
 * @param {object} [deps] Testable dependency overrides.
 * @returns {Promise<{ ok: boolean, canceled: boolean, path: string | null, unsupported?: boolean, error?: string }>}
 */
export async function pickPrivateKeyFile(options = {}, deps = {}) {
  const platform = deps.platform ?? process.platform;
  const homedir = deps.homedir ?? os.homedir;
  const existsSync = deps.existsSync ?? fsExistsSync;
  const execFileImpl = deps.execFileImpl ?? execFile;

  const opts = options && typeof options === 'object' ? options : {};
  const title = typeof opts.title === 'string' && opts.title.trim() ? opts.title.trim() : 'Select SSH Private Key';
  const home = homedir();
  const startDir = resolveStartDir(opts.initialPath, home, existsSync);

  if (platform === 'win32') {
    const script = [
      '[Console]::OutputEncoding = [System.Text.Encoding]::UTF8',
      'Add-Type -AssemblyName System.Windows.Forms | Out-Null',
      '$owner = New-Object System.Windows.Forms.Form',
      '$owner.TopMost = $true',
      '$owner.ShowInTaskbar = $false',
      '$owner.StartPosition = [System.Windows.Forms.FormStartPosition]::Manual',
      '$owner.Location = New-Object System.Drawing.Point(-32000, -32000)',
      '$owner.Size = New-Object System.Drawing.Size(1, 1)',
      '$dlg = New-Object System.Windows.Forms.OpenFileDialog',
      `$dlg.Title = '${escapePowerShellSingle(title)}'`,
      `$dlg.InitialDirectory = '${escapePowerShellSingle(startDir)}'`,
      "$dlg.Filter = 'All files (*.*)|*.*|SSH private keys (*.pem;*.key;*.ppk;id_*)|*.pem;*.key;*.ppk;id_*'",
      '$dlg.FilterIndex = 1',
      '$dlg.CheckFileExists = $true',
      '$dlg.DereferenceLinks = $true',
      '$dlg.RestoreDirectory = $true',
      'try {',
      '  $owner.Show()',
      '  $owner.Activate()',
      '  $res = $dlg.ShowDialog($owner)',
      '  if ($res -eq [System.Windows.Forms.DialogResult]::OK) {',
      '    [Console]::Out.Write($dlg.FileName)',
      '  }',
      '} finally {',
      '  $dlg.Dispose()',
      '  $owner.Dispose()',
      '}',
    ].join('; ');
    try {
      const { stdout } = await runExecFile(
        execFileImpl,
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-STA', '-Command', script],
        { timeout: DIALOG_TIMEOUT_MS, windowsHide: true },
      );
      const picked = stdout.trim();
      return picked ? { ok: true, canceled: false, path: picked } : { ok: true, canceled: true, path: null };
    } catch (err) {
      return { ok: false, canceled: true, path: null, error: err?.message ?? String(err) };
    }
  }

  if (platform === 'darwin') {
    const script = `POSIX path of (choose file with prompt "${escapeAppleScriptString(title)}" default location (POSIX file "${escapeAppleScriptString(startDir)}") with invisibles)`;
    try {
      const { stdout } = await runExecFile(execFileImpl, 'osascript', ['-e', script], { timeout: DIALOG_TIMEOUT_MS });
      const picked = stdout.trim();
      return picked ? { ok: true, canceled: false, path: picked } : { ok: true, canceled: true, path: null };
    } catch (err) {
      const msg = String(err?.stderr || err?.message || '');
      if (msg.includes('-128') || /User canceled/i.test(msg)) {
        return { ok: true, canceled: true, path: null };
      }
      return { ok: false, canceled: true, path: null, error: err?.message ?? String(err) };
    }
  }

  // Linux / BSD: try zenity, then kdialog.
  const startPrefix = startDir.endsWith('/') ? startDir : startDir + '/';
  const linuxDialogs = [
    ['zenity', ['--file-selection', '--title=' + title, '--filename=' + startPrefix]],
    ['kdialog', ['--getopenfilename', startDir, '--title', title]],
  ];
  let lastError = null;
  let anyFound = false;
  for (const [bin, args] of linuxDialogs) {
    try {
      const { stdout } = await runExecFile(execFileImpl, bin, args, { timeout: DIALOG_TIMEOUT_MS });
      anyFound = true;
      const picked = stdout.trim();
      return picked ? { ok: true, canceled: false, path: picked } : { ok: true, canceled: true, path: null };
    } catch (err) {
      if (err && err.code === 'ENOENT') {
        lastError = err;
        continue;
      }
      anyFound = true;
      if (err && (err.code === 1 || err.status === 1)) {
        return { ok: true, canceled: true, path: null };
      }
      return { ok: false, canceled: true, path: null, error: err?.message ?? String(err) };
    }
  }
  return {
    ok: false,
    canceled: true,
    path: null,
    unsupported: !anyFound,
    error: !anyFound ? 'No native file dialog available (install zenity or kdialog)' : (lastError?.message ?? 'dialog failed'),
  };
}
