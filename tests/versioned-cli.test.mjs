import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { cp, mkdir, mkdtemp, readFile, readlink, rm, stat, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { testing } from '../lib/cli.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cli = path.join(root, 'bin', 'harness-pocket-kit.mjs');
const { version } = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'));

async function fixture(t) {
  const workspace = await mkdtemp(path.join(tmpdir(), 'versioned-harness-'));
  t.after(() => rm(workspace, { recursive: true, force: true }));
  await mkdir(path.join(workspace, '.git'));
  const execute = (...args) => spawnSync(process.execPath, [cli, ...args], { cwd: workspace, encoding: 'utf8' });
  const run = (...args) => { const result = execute(...args); assert.equal(result.status, 0, result.stderr); return result; };
  return { workspace, execute, run };
}

test('SemVer comparison and update plan are deterministic', () => {
  assert.equal(testing.compareVersions('1.2.3', '1.3.0'), -1);
  assert.equal(testing.changeKind('1.2.3', '2.0.0'), 'major');
  assert.deepEqual(testing.plan({ files: [{ path: 'a', sha256: '1' }, { path: 'b', sha256: '2' }] }, { files: [{ path: 'b', sha256: '3' }, { path: 'c', sha256: '4' }] }), { added: ['c'], updated: ['b'], removed: ['a'] });
  assert.throws(() => testing.validateManifest({ formatVersion: 1, packageName: 'x', packageVersion: '1.0.0', files: [{ path: '../escape', sha256: 'a'.repeat(64) }] }, 'teste'), /Caminho inválido/);
});

test('install creates a managed Harness while preserving local ownership boundaries', async (t) => {
  const { workspace, run } = await fixture(t);
  for (const [component, manifest] of [['backend', 'build.gradle'], ['frontend', 'package.json']]) {
    await mkdir(path.join(workspace, component));
    await writeFile(path.join(workspace, component, manifest), '');
  }
  run('install');
  const installed = JSON.parse(await readFile(path.join(workspace, 'harness', '.harness-kit', 'installed.json'), 'utf8'));
  assert.equal(installed.packageVersion, version);
  const inventory = JSON.parse(await readFile(path.join(workspace, 'harness', 'inventory.json'), 'utf8'));
  assert.equal(inventory.version, 2);
  assert.deepEqual(inventory.projects, [{ path: 'backend' }, { path: 'frontend' }]);
  for (const component of ['backend', 'frontend']) {
    assert.match(await readFile(path.join(workspace, 'harness', 'projects', component, 'decisions.md'), 'utf8'), /Decisões do projeto/);
  }
  assert.match(await readFile(path.join(workspace, 'AGENTS.md'), 'utf8'), /base\/guidance\.md/);
  await writeFile(path.join(workspace, 'harness', 'common', 'local.md'), '# local\n');
  run('update', '--dry-run');
  assert.equal(await readFile(path.join(workspace, 'harness', 'common', 'local.md'), 'utf8'), '# local\n');
});

test('install dry-run does not create harness', async (t) => {
  const { workspace, run } = await fixture(t);
  run('install', '--dry-run');
  await assert.rejects(stat(path.join(workspace, 'harness')), { code: 'ENOENT' });
});

test('install prompts in a terminal and update reuses the recorded selection', async (t) => {
  const { workspace, run } = await fixture(t);
  const terminalInput = 'data:text/javascript,Object.defineProperty(process.stdin,"isTTY",{value:true})';
  const result = spawnSync(process.execPath, ['--import', terminalInput, cli, 'install'], {
    cwd: workspace, encoding: 'utf8', input: 'cursor\n', timeout: 10000,
  });
  assert.equal(result.status, 0, result.stderr || String(result.error));
  assert.match(result.stdout, /Para quais agentes instalar o Harness/);
  const installedPath = path.join(workspace, 'harness', '.harness-kit', 'installed.json');
  const installed = JSON.parse(await readFile(installedPath, 'utf8'));
  installed.packageVersion = '0.9.0';
  await writeFile(installedPath, JSON.stringify(installed));
  run('update', '--allow-major');
  assert.deepEqual(JSON.parse(await readFile(path.join(workspace, 'harness', 'inventory.json'))).agents, ['cursor']);
  assert.ok((await stat(path.join(workspace, '.cursor', 'skills', 'spring-java-bootstrap', 'references', 'architecture.md'))).isFile());
  for (const directory of ['.codex', '.agents', '.claude']) {
    await assert.rejects(stat(path.join(workspace, directory)), { code: 'ENOENT' });
  }
});

test('install explains a missing guidance reference and can be retried after manual integration', async (t) => {
  const { workspace, execute, run } = await fixture(t);
  const agentsPath = path.join(workspace, 'AGENTS.md');
  const codexConfig = path.join(workspace, '.codex', 'config.toml');
  const cursorConfig = path.join(workspace, '.cursor', 'mcp.json');
  const agents = '# Regras locais\nLeia `harness/projects/` antes de trabalhar.\n';
  await writeFile(agentsPath, agents);
  await mkdir(path.dirname(codexConfig));
  await writeFile(codexConfig, '# configuração local\n');

  const result = execute('install', '--agents', 'codex,cursor');
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /inclua uma referência a harness\/base\/guidance\.md/);
  assert.equal(await readFile(agentsPath, 'utf8'), agents);
  assert.equal(await readFile(codexConfig, 'utf8'), '# configuração local\n');
  for (const file of ['harness', 'CLAUDE.md', '.cursor', '.codex/skills', '.agents']) {
    await assert.rejects(stat(path.join(workspace, file)), { code: 'ENOENT' });
  }

  const integrated = `${agents}\nLeia também \`harness/base/guidance.md\`.\n`;
  await writeFile(agentsPath, integrated);
  run('install');
  assert.equal(await readFile(agentsPath, 'utf8'), integrated);
  assert.equal(await readFile(codexConfig, 'utf8'), '# configuração local\n');
  assert.ok((await stat(cursorConfig)).isFile());
  assert.match(run('status').stdout, /Estado: atual/);
});

test('status and dry-run do not write files', async (t) => {
  const { workspace, run } = await fixture(t);
  run('install');
  const installedPath = path.join(workspace, 'harness', '.harness-kit', 'installed.json');
  const before = await stat(installedPath);
  assert.match(run('status').stdout, /Estado: atual/);
  run('update', '--dry-run');
  const after = await stat(installedPath);
  assert.equal(after.mtimeMs, before.mtimeMs);
});

test('update refuses major changes and detects local official edits before writing', async (t) => {
  const { workspace, execute, run } = await fixture(t);
  run('install');
  const installedPath = path.join(workspace, 'harness', '.harness-kit', 'installed.json');
  const installed = JSON.parse(await readFile(installedPath, 'utf8'));
  installed.packageVersion = '0.9.0';
  await writeFile(installedPath, `${JSON.stringify(installed, null, 2)}\n`);
  assert.match(execute('update').stderr, /major recusada/);
  await writeFile(path.join(workspace, 'harness', 'base', 'guidance.md'), '# customização indevida\n');
  const conflict = execute('update', '--allow-major');
  assert.notEqual(conflict.status, 0);
  assert.match(conflict.stderr, /base\/guidance\.md/);
  assert.equal(JSON.parse(await readFile(installedPath, 'utf8')).packageVersion, '0.9.0');
});

test('failed post-update validation restores the installed manifest', async (t) => {
  const { workspace, execute, run } = await fixture(t);
  run('install', '--agents', 'codex');
  const harness = path.join(workspace, 'harness');
  const installedPath = path.join(harness, '.harness-kit', 'installed.json');
  const installed = JSON.parse(await readFile(installedPath, 'utf8'));
  installed.packageVersion = '0.9.0';
  const skillPath = '.agents/skills/angular-frontend-bootstrap/SKILL.md';
  const originalSkill = '# Skill da versão anterior\n';
  await writeFile(path.join(harness, skillPath), originalSkill);
  installed.files.find((file) => file.path === skillPath).sha256 = createHash('sha256').update(originalSkill).digest('hex');
  await writeFile(installedPath, `${JSON.stringify(installed, null, 2)}\n`);
  const setup = spawnSync(process.execPath, [path.join(harness, 'scripts', 'harness.mjs'), 'init'], { cwd: workspace, encoding: 'utf8' });
  assert.equal(setup.status, 0, setup.stderr);
  const legacyAgent = path.join(workspace, 'backend', 'AGENTS.md');
  const legacyTarget = '../harness/projects/backend/codex/AGENTS.md';
  await mkdir(path.dirname(legacyAgent));
  await writeFile(path.join(workspace, 'backend', 'build.gradle'), '');
  if (process.platform === 'win32') await writeFile(legacyAgent, legacyTarget);
  else await symlink(legacyTarget, legacyAgent);
  await writeFile(path.join(workspace, 'AGENTS.md'), '# personalizado sem encaminhamento\n');
  const result = execute('update', '--allow-major');
  assert.notEqual(result.status, 0);
  assert.match(result.stdout, /Ponto de entrada legado substituído/);
  assert.match(result.stderr, /Validação encontrou problemas/);
  assert.equal(process.platform === 'win32' ? await readFile(legacyAgent, 'utf8') : await readlink(legacyAgent), legacyTarget);
  assert.deepEqual(JSON.parse(await readFile(path.join(harness, 'inventory.json'))).projects, []);
  assert.equal(JSON.parse(await readFile(installedPath, 'utf8')).packageVersion, '0.9.0');
  assert.equal(await readFile(path.join(harness, skillPath), 'utf8'), originalSkill);
  assert.equal(await readFile(path.join(workspace, '.codex/skills/angular-frontend-bootstrap/SKILL.md'), 'utf8'), originalSkill);
});

test('adopt classifies an intact legacy copy and preserves local content', async (t) => {
  const { workspace, run } = await fixture(t);
  const harness = path.join(workspace, 'harness');
  await mkdir(harness);
  await cp(path.join(root, 'scripts'), path.join(harness, 'scripts'), { recursive: true });
  await cp(path.join(root, '.agents'), path.join(harness, '.agents'), { recursive: true });
  await mkdir(path.join(harness, 'common'));
  await writeFile(path.join(harness, 'common', 'guidance.md'), '# decisão local\n');
  run('adopt');
  assert.equal(await readFile(path.join(harness, 'common', 'guidance.md'), 'utf8'), '# decisão local\n');
  assert.equal(JSON.parse(await readFile(path.join(harness, '.harness-kit', 'installed.json'), 'utf8')).packageVersion, version);
});
