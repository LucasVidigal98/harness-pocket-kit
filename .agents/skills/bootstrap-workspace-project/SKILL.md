---
name: bootstrap-workspace-project
description: Initialize a new application in a Harness workspace and progressively populate its guidance with the selected stack bootstrap. Use configure-workspace-harness for existing applications.
---

# Bootstrap a Workspace Project

Use this skill when a user wants to start a project in a workspace managed by Harness. Keep application code in its own component directory and Harness guidance under `harness/`.

1. Identify the workspace root and read `harness/inventory.json`. If the harness is not initialized, follow `configure-workspace-harness` first.
2. For a new component, use the name and relative path supplied by the user. Create its directory only when the user has asked to start that project. Register it with `node harness/scripts/harness.mjs add <relative-path>`.
3. Inspect the project request and select an existing stack bootstrap skill when it applies, such as `nestjs-backend-bootstrap` or `spring-java-bootstrap`. Follow that skill's discovery and review steps; do not add an unrequested stack or infrastructure.
   Bootstrap is only for initial creation, including continuation of an unfinished initialization. For initialized applications, use `configure-workspace-harness` to connect/document them and normal development for requested changes. Validate the consolidated scope without waiting for unrelated optional decisions.
4. Read [the project guidance contract](../configure-workspace-harness/references/project-guidance.md). Populate the thematic Markdown files in `harness/projects/<relative-path>/` as decisions are validated and implemented. Record the component's purpose, architecture, conventions, important paths, and constraints. Keep shared rules in `harness/common/` and preserve manual content.
5. Run `node harness/scripts/harness.mjs check <relative-path>` to validate the component and report any pending decisions or implementation gaps. Maintain the living documents as the project evolves. Use the YAML as the initial plan.
