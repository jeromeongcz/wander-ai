import { spawn } from 'node:child_process';
import { validateProject, makeDirectorPrompt } from '../src/project.js';

export function parseCodexOutput(output) {
  let message = '';
  for (const line of output.split(/\r?\n/)) {
    try {
      const event = JSON.parse(line);
      if (event.type === 'item.completed' && event.item?.type === 'agent_message') message = event.item.text;
    } catch { /* Ignore non-event lines. */ }
  }
  const json = message.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  return validateProject(JSON.parse(json));
}

let busy = false;
export async function handlePlan(req, res, port) {
  const reply = (status, body) => { res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(body)); };
  const allowed = ['127.0.0.1:' + port, 'localhost:' + port];
  if (req.method !== 'POST' || !allowed.includes(req.headers.host) ||
      !req.headers.origin || !allowed.some(host => req.headers.origin === 'http://' + host) ||
      !req.headers['content-type']?.startsWith('application/json')) return reply(403, { error: 'Local requests only.' });
  if (busy) return reply(409, { error: 'A plan is already being generated.' });
  let body = '';
  try {
    for await (const chunk of req) {
      body += chunk;
      if (body.length > 65536) return reply(413, { error: 'Project is too large.' });
    }
    const project = validateProject(JSON.parse(body));
    if (busy) return reply(409, { error: 'A plan is already being generated.' });
    const prompt = 'You are a screenwriter and director. Use only the supplied project data. Do not read files or run commands. Return only the requested JSON.\n\n' + makeDirectorPrompt(project);
    busy = true;
    const result = await new Promise((resolve, reject) => {
      const command = process.platform === 'win32' ? (process.env.ComSpec || 'cmd.exe') : 'codex';
      const args = process.platform === 'win32'
        ? ['/d', '/s', '/c', 'codex.cmd exec --json --sandbox read-only --skip-git-repo-check --no-subagents -']
        : ['exec', '--json', '--sandbox', 'read-only', '--skip-git-repo-check', '--no-subagents', '-'];
      const child = spawn(command, args, { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
      let stdout = '', stderr = '';
      const timer = setTimeout(() => { child.kill(); reject(new Error('Codex planning timed out.')); }, 180000);
      child.stdout.on('data', data => { stdout += data; if (stdout.length > 2000000) { child.kill(); clearTimeout(timer); reject(new Error('Codex output exceeded the limit.')); } });
      child.stderr.on('data', data => { stderr = (stderr + data).slice(-3000); });
      child.on('error', error => { clearTimeout(timer); reject(error); });
      child.stdin.on('error', () => {});
      child.on('close', code => {
        clearTimeout(timer);
        if (code !== 0) reject(new Error('Codex could not complete the plan. Check your local Codex CLI sign-in and installation.' + (stderr.includes('not logged') ? ' Sign in with codex login.' : '')));
        else resolve(stdout);
      });
      child.stdin.end(prompt);
    });
    const proposed = parseCodexOutput(result);
    proposed.targetDuration = project.targetDuration;
    reply(200, { project: proposed });
  } catch (error) {
    reply(400, { error: error instanceof SyntaxError ? 'Codex returned an invalid JSON plan or project.' : error.message });
  } finally { busy = false; }
}
