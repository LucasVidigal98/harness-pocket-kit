# Harness Pocket Kit

Kit de skills e orientações para iniciar e desenvolver sistemas pessoais ou de pequenos grupos com apoio de agentes de IA. As skills de bootstrap incluem `angular-frontend-bootstrap`, `nestjs-backend-bootstrap` e `spring-java-bootstrap`. `harness-feature-planning` apoia o planejamento de features; `orchestrate` e `orchestrate-6` orientam trabalhos com subagentes.

A [wiki do projeto](docs/index.html) reúne o guia de instalação, o catálogo de skills e exemplos de uso.

## Instalação versionada

Use uma única raiz Git para o sistema inteiro. Na raiz desse repositório, instale a versão mais recente:

```sh
npx harness-pocket-kit@latest install
```

Também é possível fixar uma versão, por exemplo `npx harness-pocket-kit@1.0.1 install`. No terminal, o instalador pergunta quais agentes configurar. Informe `codex`, `cursor` e/ou `claude`, separados por vírgulas. Enter seleciona todos. Em execução sem terminal, o padrão também é instalar para todos. Para escolher explicitamente, use `npx harness-pocket-kit@latest install --agents codex,cursor`.

O comando instala os arquivos oficiais em `harness/`, registra a versão em `harness/.harness-kit/installed.json` e guarda a seleção em `harness/inventory.json`. Ele prepara os pontos de entrada e as skills correspondentes na raiz Git.

| Agente | Ponto de entrada | Pastas de skills |
| --- | --- | --- |
| Codex | `AGENTS.md` | `.codex/skills/` e `.agents/skills/` para descoberta automática |
| Cursor | `.cursor/rules/harness.mdc` | `.cursor/skills/` |
| Claude Code | `CLAUDE.md` | `.claude/skills/` |

As cópias incluem as referências e demais arquivos de cada skill. O inicializador preserva skills locais ou editadas. Se a validação apontar um ponto de entrada personalizado, inclua nele o caminho indicado para `harness/base/guidance.md` e repita a instalação.

Instalações feitas por cópia antes da versão 1.0.0 podem ser adotadas uma única vez:

```sh
npx harness-pocket-kit@1.0.1 adopt
```

O fluxo interrompe sem escrever quando um arquivo que passará a ser oficial não puder ser classificado com segurança.

## Atualizações

Consulte a diferença sem modificar o workspace:

```sh
npx harness-pocket-kit@latest status
npx harness-pocket-kit@latest update --dry-run
```

Depois de revisar o [changelog](CHANGELOG.md), atualize com `npx harness-pocket-kit@latest update`. Uma mudança de major é bloqueada por padrão e exige `--allow-major`; para escolher uma versão específica, troque `latest` pelo SemVer desejado.

Antes de atualizar, a CLI compara cada arquivo oficial com o hash instalado. Se algum tiver sido editado ou removido, nenhuma escrita é feita e os conflitos são listados. Mova customizações para `harness/common/`, para os documentos em `harness/projects/` ou para uma skill local com nome próprio; depois restaure o arquivo oficial e repita. Falhas durante aplicação, migração ou validação restauram os arquivos afetados.

## Monorepo com Harness compartilhado

A orientação oficial atualizável fica em `harness/base/guidance.md`. Decisões do workspace pertencem a `harness/common/`; documentos de componentes pertencem a `harness/projects/`. Skills não enumeradas pelo manifesto também são locais e permanecem intactas.

Quando o inventário está vazio, `install`, `update` e `init` detectam componentes no primeiro nível com `package.json`, `pom.xml`, `build.gradle` ou `build.gradle.kts`, registram seus caminhos e geram os guias. Use `add` para componentes aninhados, sem manifesto ou que entrarem depois da configuração inicial.

```sh
node harness/scripts/harness.mjs add apps/web
node harness/scripts/harness.mjs add services/api
```

O inventário guarda caminhos relativos em `projects`. Todos os componentes, a pasta `harness/` e os pontos de entrada pertencem ao mesmo repositório Git. Quando Codex está selecionado, `add` também cria um `AGENTS.md` no componente, com caminhos relativos para as orientações centrais e específicas.

Em uma instalação por cópia, execute `node harness/scripts/harness.mjs init` para escolher os agentes na primeira execução e preparar o workspace. Nas próximas execuções, `init` reaproveita a seleção do inventário. Para mudá-la, use `node harness/scripts/harness.mjs init --agents codex,cursor`. Pastas de agentes configurados anteriormente são preservadas. `init` e atualizações da CLI renovam cópias intactas das skills que continuam disponíveis na fonte em `harness/.agents/skills/`.

Quando Codex ou Cursor são escolhidos, `init` prepara também o MCP Chrome DevTools em `.codex/config.toml` ou `.cursor/mcp.json`, respectivamente, quando o arquivo ainda está ausente. O servidor usa `npx -y chrome-devtools-mcp@latest` e baixa o pacote no primeiro uso; Node.js/npm e Chrome são pré-requisitos. Como o MCP pode ler e modificar páginas abertas, prefira a instância isolada do servidor e não conecte sessões autenticadas sem necessidade.

Peça ao agente: **“Configure o harness para este workspace.”** O agente consulta a base, o inventário e os componentes relevantes e mantém as orientações locais diretamente em `harness/common/` e `harness/projects/<caminho>/`.

## Orientações vivas por componente

Cada componente começa com `architecture.md`, `api_conventions.md`, `persistence.md`, `configuration.md`, `tests.md`, `api_docs.md`, `decisions.md`, `business_rules.md` e `security.md`. O script cria templates mínimos; a IA preenche o conteúdo com base no código existente e nas decisões adotadas.

As orientações específicas prevalecem sobre as gerais. O agente deve carregar somente os documentos pertinentes aos componentes afetados, preservar conteúdo manual válido e distinguir decisões, implementação existente e pendências. O YAML de bootstrap permanece como plano inicial; os Markdown acompanham a evolução.

O marcador `.guidance-initialized` evita recriar documentos removidos. Adições, renomeações e remoções passam a valer diretamente, sem sincronização. Para validar inventário, componentes, fontes e pontos de entrada, execute:

```sh
node harness/scripts/harness.mjs check
```

`init` migra inventários da versão 1 para `version: 2`. Com Codex selecionado, o inicializador substitui os antigos apontadores de componentes para `codex/AGENTS.md` cujo destino tenha sido removido.

Consulte [a especificação funcional](docs/specs/workspace-harness/spec.md) e [a especificação técnica](docs/specs/workspace-harness/spec-tecnica.md).

Verificação completa: `npm test`. Os testes usam monorepos temporários, não acessam a rede e não exigem dependências de runtime.

## Hospedar a wiki

Abra `docs/index.html` para uma prévia local. No GitHub, acesse **Settings → Pages**, selecione **Deploy from a branch**, escolha `main` e `/docs` e salve. [Documentação do GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site#publishing-from-a-branch).

## Licença

Distribuído sob a [licença MIT](LICENSE).
