// @dsh-ssh/dsh-ssh — routed working_directory tool for remote SSH sessions.
// Mirrors @deepseek-ai/dsh-tool-working-directory (`{ cd?: string }` -> `{ cwd: string }`):
//   - Local session: delegates unchanged to the host's official `working_directory` tool.
//   - Remote session (workspace or bare): reads or updates the session's remote POSIX cwd
//     after verifying the target directory exists on the remote host.
import * as dshTools from '@deepseek-ai/dsh-tools';
import { routeByCwd, resolveRemotePath } from '../src/router.js';
import { resolveSessionRemoteCwd, setTrackedRemoteCwd } from '../src/remote-cwd.js';

const { defineTool } = dshTools;

function makeArgsError(message) {
  return typeof dshTools.ToolArgsError === 'function'
    ? new dshTools.ToolArgsError([message])
    : new Error(message);
}

function toolErrorText(err, hostId, extra) {
  const stage = err && err.stage ? ' (' + err.stage + ')' : '';
  const msg = err && err.message ? err.message : String(err);
  return '[@dsh-ssh/dsh-ssh] host ' + hostId + stage + ': ' + msg + (extra ? ' [' + extra + ']' : '');
}

export function createWorkingDirectoryTool({ ctx, delegateLocal, acquireRemote, abortIfSignalled }) {
  return defineTool({
    name: 'working_directory',
    description: 'Read the current working directory, or change it with cd. Relative paths use the current directory. Existing shells and running processes keep their own directories.',
    parameters: {
      cd: { type: 'string', description: 'Existing directory to enter. Omit to read the current directory.' },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          cwd: { type: 'string', required: true, description: 'Current absolute working directory.' },
        },
      },
      render: (_args, value) => [{ type: 'text', text: value.cwd }],
    },
    async execute(args, exec) {
      if (args.cd === '') throw makeArgsError('cd must not be empty; omit it to read the current directory');
      const cwd = exec.agent?.session?.header?.cwd;
      const route = routeByCwd(cwd);
      if (route.kind === 'local') return delegateLocal('working_directory', args, exec);
      abortIfSignalled(exec);
      const { pool, conn } = await acquireRemote(ctx, route.hostId);
      try {
        const currentRemoteCwd = await resolveSessionRemoteCwd(exec.agent, route, conn);
        if (args.cd === undefined) return { cwd: currentRemoteCwd };
        const target = resolveRemotePath(args.cd, currentRemoteCwd, cwd);
        const fs = await conn.fs();
        const st = await fs.stat(target);
        if (!st || st.type !== 'directory') {
          throw new Error(`working-directory: remote directory does not exist: ${JSON.stringify(target)}`);
        }
        const nextCwd = setTrackedRemoteCwd(exec.agent, target) || target;
        return { cwd: nextCwd };
      } catch (err) {
        if (err && typeof err.message === 'string' && err.message.startsWith('working-directory:')) throw err;
        throw new Error(toolErrorText(err, route.hostId));
      } finally {
        pool.release();
      }
    },
  });
}
