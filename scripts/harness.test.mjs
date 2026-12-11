import test from 'node:test';
import assert from 'node:assert/strict';
import { cp, lstat, mkdir, mkdtemp, readFile, readdir, rename, rm, symlink, unlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const source = path.dirname(fileURLToPath(import.meta.url));
const filenames = ['api_conventions.md', 'api_docs.md', 'architecture.md', 'business_rules.md', 'configuration.md', 'decisions.md', 'persistence.md', 'security.md', 'tests.md'];

async function fixture(t) {
  const monorepo = await mkdtemp(path.join(tmpdir(), 'harness-test-'));
  t.after(() => rm(monorepo, { recursive: true, force: true }));
  await mkdir(path.join(monorepo, '.git'));
  const harness = path.join(monorepo, 'harness');
  await mkdir(path.join(harness, 'scripts'), { recursive: true });
  await mkdir(path.join(harness, 'base'), { recursive: true });
  await mkdir(path.join(harness, '.agents', 'skills', 'example'), { recursive: true });
  const skill = path.join(harness, '.agents', 'skills', 'example');
  await writeFile(path.join(skill, 'SKILL.md'), '# Example\n');
  await mkdir(path.join(skill, 'references'));
  await writeFile(path.join(skill, 'references', 'guide.md'), '# Reference\n');
  await cp(path.join(source, 'harness.mjs'), path.join(harness, 'scripts', 'harness.mjs'));
  await cp(path.join(source, '..', 'base', 'guidance.md'), path.join(harness, 'base', 'guidance.md'));
  await mkdir(path.join(harness, 'base', 'mcp'), { recursive: true });
  await cp(path.join(source, '..', 'base', 'mcp', 'codex-config.toml'), path.join(harness, 'base', 'mcp', 'codex-config.toml'));
  await cp(path.join(source, '..', 'base', 'mcp', 'cursor-config.json'), path.join(harness, 'base', 'mcp', 'cursor-config.json'));
  const execute = (...args) => spawnSync(process.execPath, [path.join(harness, 'scripts', 'harness.mjs'), ...args], { cwd: monorepo, encoding: 'utf8' });
  const run = (...args) => {
    const result = execute(...args);
    assert.equal(result.status, 0, result.stderr);
    return result;
  };
  return { monorepo, harness, execute, run };
}

test('init creates a version 2 inventory and root entry points without discovering arbitrary directories', async (t) => {
  const { monorepo, harness, run } = await fixture(t);
  await mkdir(path.join(monorepo, 'frontend'));
  run('init');
  assert.deepEqual(JSON.parse(await readFile(path.join(harness, 'inventory.json'))), { version: 2, projects: [], agents: ['codex', 'cursor', 'claude'] });
  assert.match(await readFile(path.join(monorepo, 'AGENTS.md'), 'utf8'), /harness\/inventory\.json/);
  assert.match(await readFile(path.join(monorepo, 'AGENTS.md'), 'utf8'), /harness\/base\/guidance\.md/);
  assert.match(await readFile(path.join(monorepo, 'CLAUDE.md'), 'utf8'), /harness\/common\/guidance\.md/);
  assert.match(await readFile(path.join(monorepo, '.cursor', 'rules', 'harness.mdc'), 'utf8'), /alwaysApply: true/);
  assert.match(await readFile(path.join(monorepo, '.codex', 'config.toml'), 'utf8'), /chrome-devtools-mcp@latest/);
  assert.deepEqual(JSON.parse(await readFile(path.join(monorepo, '.cursor', 'mcp.json'))), {
    mcpServers: { 'chrome-devtools': { command: 'npx', args: ['-y', 'chrome-devtools-mcp@latest'] } },
  });
  assert.match(await readFile(path.join(harness, 'common', 'guidance.md'), 'utf8'), /decisões compartilhadas específicas/i);
  for (const directory of ['.codex', '.agents', '.cursor', '.claude']) {
    assert.equal(await readFile(path.join(monorepo, directory, 'skills', 'example', 'references', 'guide.md'), 'utf8'), '# Reference\n');
  }
});

test('init repairs an empty inventory and replaces obsolete component pointers', async (t) => {
  const { monorepo, harness, run } = await fixture(t);
  const inventoryPath = path.join(harness, 'inventory.json');
  await writeFile(inventoryPath, JSON.stringify({ version: 2, agents: ['codex'], projects: [] }));
  for (const [component, manifest] of [['backend', 'build.gradle'], ['frontend', 'package.json']]) {
    await mkdir(path.join(monorepo, component));
    await writeFile(path.join(monorepo, component, manifest), '');
    await writeFile(path.join(monorepo, component, 'AGENTS.md'), `../harness/projects/${component}/codex/AGENTS.md`);
  }
  run('init');
  assert.deepEqual(JSON.parse(await readFile(inventoryPath)).projects, [{ path: 'backend' }, { path: 'frontend' }]);
  for (const component of ['backend', 'frontend']) {
    const entries = await readdir(path.join(harness, 'projects', component));
    assert.deepEqual(entries.filter((name) => name.endsWith('.md')).sort(), filenames);
    assert.match(await readFile(path.join(monorepo, component, 'AGENTS.md'), 'utf8'), /\.\.\/harness\/base\/guidance\.md/);
  }
  await mkdir(path.join(monorepo, 'new-app'));
  await writeFile(path.join(monorepo, 'new-app', 'package.json'), '{}');
  run('init');
  assert.deepEqual(JSON.parse(await readFile(inventoryPath)).projects, [{ path: 'backend' }, { path: 'frontend' }]);
  run('check');
});

test('init records the selected agents and add and check reuse that selection', async (t) => {
  const { monorepo, harness, execute, run } = await fixture(t);
  const invalid = execute('init', '--agents', 'cursor,unknown');
  assert.notEqual(invalid.status, 0);
  assert.match(invalid.stderr, /Escolha um ou mais agentes/);
  await assert.rejects(lstat(path.join(harness, 'inventory.json')), { code: 'ENOENT' });
  run('init', '--agents', ' Cursor, Claude, cursor ');
  await mkdir(path.join(monorepo, 'backend'));
  run('add', 'backend');
  run('init');
  run('check', 'backend');
  assert.deepEqual(JSON.parse(await readFile(path.join(harness, 'inventory.json'))).agents, ['cursor', 'claude']);
  for (const directory of ['.cursor', '.claude']) {
    assert.equal(await readFile(path.join(monorepo, directory, 'skills', 'example', 'SKILL.md'), 'utf8'), '# Example\n');
  }
  for (const unselected of ['.codex', '.agents', 'AGENTS.md', 'backend/AGENTS.md']) {
    await assert.rejects(lstat(path.join(monorepo, unselected)), { code: 'ENOENT' });
  }
});

test('init refreshes untouched skills and preserves edited and pre-existing skills', async (t) => {
  const { monorepo, harness, run } = await fixture(t);
  const claude = path.join(monorepo, '.claude', 'skills', 'example');
  const codex = path.join(monorepo, '.codex', 'skills', 'example');
  const cursor = path.join(monorepo, '.cursor', 'skills', 'example');
  await mkdir(claude, { recursive: true });
  await writeFile(path.join(claude, 'SKILL.md'), '# Claude local\n');
  run('init');
  await writeFile(path.join(cursor, 'SKILL.md'), '# Cursor local\n');
  await writeFile(path.join(harness, '.agents', 'skills', 'example', 'SKILL.md'), '# Example updated\n');
  run('init');
  assert.equal(await readFile(path.join(codex, 'SKILL.md'), 'utf8'), '# Example updated\n');
  assert.equal(await readFile(path.join(cursor, 'SKILL.md'), 'utf8'), '# Cursor local\n');
  assert.equal(await readFile(path.join(claude, 'SKILL.md'), 'utf8'), '# Claude local\n');
});

test('init preserves existing client MCP configuration', async (t) => {
  const { monorepo, run } = await fixture(t);
  await mkdir(path.join(monorepo, '.codex'), { recursive: true });
  await mkdir(path.join(monorepo, '.cursor'), { recursive: true });
  await writeFile(path.join(monorepo, '.codex', 'config.toml'), '[mcp_servers.other]\ncommand = "other"\n');
  await writeFile(path.join(monorepo, '.cursor', 'mcp.json'), '{"mcpServers":{"other":{"command":"other"}}}\n');
  run('init');
  assert.equal(await readFile(path.join(monorepo, '.codex', 'config.toml'), 'utf8'), '[mcp_servers.other]\ncommand = "other"\n');
  assert.equal(await readFile(path.join(monorepo, '.cursor', 'mcp.json'), 'utf8'), '{"mcpServers":{"other":{"command":"other"}}}\n');
});

test('add registers arbitrary nested components, scaffolds guidance and remains idempotent', async (t) => {
  const { monorepo, harness, run } = await fixture(t);
  await mkdir(path.join(monorepo, 'apps', 'web client'), { recursive: true });
  run('init');
  run('add', 'apps/web client');
  run('add', 'apps/web client');
  const inventory = JSON.parse(await readFile(path.join(harness, 'inventory.json')));
  assert.deepEqual(inventory.projects, [{ path: 'apps/web client' }]);
  const base = path.join(harness, 'projects', 'apps', 'web client');
  assert.deepEqual((await readdir(base)).filter((name) => name.endsWith('.md')).sort(), filenames);
  const componentEntry = path.join(monorepo, 'apps', 'web client', 'AGENTS.md');
  const componentInstructions = await readFile(componentEntry, 'utf8');
  assert.match(componentInstructions, /\.\.\/\.\.\/harness\/base\/guidance\.md/);
  assert.match(componentInstructions, /\.\.\/\.\.\/harness\/common\/guidance\.md/);
  assert.equal((await lstat(componentEntry)).isSymbolicLink(), false);
  await writeFile(path.join(base, 'business_rules.md'), '# Regra manual\nSaldo não pode ser negativo.\n');
  run('init');
  assert.equal(await readFile(path.join(base, 'business_rules.md'), 'utf8'), '# Regra manual\nSaldo não pode ser negativo.\n');
  run('check');
  run('check', 'apps/web client');
});

test('document additions, renames and removals survive init and validation', async (t) => {
  const { monorepo, harness, run } = await fixture(t);
  await mkdir(path.join(monorepo, 'services', 'api'), { recursive: true });
  run('init');
  run('add', 'services/api');
  const base = path.join(harness, 'projects', 'services', 'api');
  await unlink(path.join(base, 'security.md'));
  await rename(path.join(base, 'tests.md'), path.join(base, 'quality.md'));
  await writeFile(path.join(base, 'operations.md'), '# Operations\n');
  run('init');
  await assert.rejects(lstat(path.join(base, 'security.md')), { code: 'ENOENT' });
  await assert.rejects(lstat(path.join(base, 'tests.md')), { code: 'ENOENT' });
  assert.equal(await readFile(path.join(base, 'quality.md'), 'utf8').then((value) => value.startsWith('# ')), true);
  run('check', 'services/api');
});

test('init migrates a version 1 inventory without deleting legacy sources', async (t) => {
  const { monorepo, harness, run } = await fixture(t);
  await mkdir(path.join(monorepo, 'backend'));
  await mkdir(path.join(harness, 'projects', 'backend', 'codex'), { recursive: true });
  await writeFile(path.join(harness, 'projects', 'backend', 'architecture.md'), '# Arquitetura manual\n');
  await writeFile(path.join(harness, 'projects', 'backend', 'codex', 'project.md'), '# Fonte legada\n');
  await writeFile(path.join(harness, 'inventory.json'), JSON.stringify({ version: 1, repositories: [{ path: 'backend', tool: 'codex' }] }));
  run('init');
  assert.deepEqual(JSON.parse(await readFile(path.join(harness, 'inventory.json'))), { version: 2, projects: [{ path: 'backend' }], agents: ['codex', 'cursor', 'claude'] });
  assert.equal(await readFile(path.join(harness, 'projects', 'backend', 'architecture.md'), 'utf8'), '# Arquitetura manual\n');
  assert.equal(await readFile(path.join(harness, 'projects', 'backend', 'codex', 'project.md'), 'utf8'), '# Fonte legada\n');
  run('check');
});

test('existing root files are preserved and check requires a Harness reference', async (t) => {
  const { monorepo, execute, run } = await fixture(t);
  await writeFile(path.join(monorepo, 'AGENTS.md'), '# Regras manuais\n');
  run('init');
  assert.equal(await readFile(path.join(monorepo, 'AGENTS.md'), 'utf8'), '# Regras manuais\n');
  const validation = execute('check');
  assert.notEqual(validation.status, 0);
});

test('init upgrades an exact legacy entry point but preserves customized files', async (t) => {
  const { monorepo, run } = await fixture(t);
  run('init');
  const entryPath = path.join(monorepo, 'AGENTS.md');
  const current = await readFile(entryPath, 'utf8');
  const legacy = current.replace('Leia `harness/base/guidance.md` e `harness/common/guidance.md`', 'Leia `harness/common/guidance.md`');
  await writeFile(entryPath, legacy);
  run('init');
  assert.equal(await readFile(entryPath, 'utf8'), current);
});

test('existing component AGENTS.md is preserved and must reference Harness', async (t) => {
  const { monorepo, execute, run } = await fixture(t);
  await mkdir(path.join(monorepo, 'backend'));
  await writeFile(path.join(monorepo, 'backend', 'AGENTS.md'), '# Regras locais\n');
  run('init');
  run('add', 'backend');
  assert.equal(await readFile(path.join(monorepo, 'backend', 'AGENTS.md'), 'utf8'), '# Regras locais\n');
  assert.notEqual(execute('check', 'backend').status, 0);
});

test('component paths cannot escape the monorepo or cross symbolic links', async (t) => {
  const { monorepo, execute, run } = await fixture(t);
  await mkdir(path.join(monorepo, 'real'));
  await symlink(path.join(monorepo, 'real'), path.join(monorepo, 'linked'), process.platform === 'win32' ? 'junction' : 'dir');
  run('init');
  for (const invalid of ['../outside', 'harness/projects', '.git/hooks', 'linked']) {
    const result = execute('add', invalid);
    assert.notEqual(result.status, 0, invalid);
  }
});

test('commands require harness at the root of one Git repository', async (t) => {
  const { monorepo, execute } = await fixture(t);
  await rm(path.join(monorepo, '.git'), { recursive: true });
  const result = execute('init');
  assert.notEqual(result.status, 0);
});
