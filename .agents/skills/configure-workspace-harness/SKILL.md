---
name: configure-workspace-harness
description: Configure or update Harness in a Git monorepo. Use for requests such as “Configure o harness para este workspace”, or when selecting workspace agents, registering components, or maintaining their guidance.
---

# Configure Workspace Harness

Use this skill for requests such as “Configure o harness para este workspace”. The `harness` directory and the code components share the same Git root.

## Configure

1. Find the Git root and run commands there. Read `harness/inventory.json` when it exists.
2. Run `node harness/scripts/harness.mjs init` to prepare the workspace. The terminal asks which agents to install for when the inventory has no selection. In automated runs, pass the user's choices with `--agents`, for example `--agents codex,cursor`. The command reuses `agents` from the inventory on later runs.
3. Review the inventory after `init`. If it was empty, `init` detects top-level components with Node.js, Maven or Gradle manifests. Register remaining requested components with `node harness/scripts/harness.mjs add <relative-path>`. Use the full relative path as identity. Report unavailable registered components and keep their inventory entries.
4. Read the component's instructions and source to write guidance under `harness/projects/<relative-path>/`. Keep shared guidance in `harness/common/`. See [references/project-guidance.md](references/project-guidance.md) for the document contract and maintenance.
5. Run `node harness/scripts/harness.mjs check`. Report the selected agents, registered components, and any existing entry points that need manual integration.

`init` installs copies of the Harness skills for the selected agents. It also prepares the Chrome DevTools MCP configuration for Codex and Cursor when selected and when their configuration files are absent. Existing local instructions and custom skills are preserved.
