# Especificação técnica: Harness para monorepo

## Estrutura conceitual

```text
monorepo/
├── .git/
├── AGENTS.md
├── CLAUDE.md
├── .agents/skills/
├── .codex/skills/
├── .cursor/rules/harness.mdc
├── .cursor/skills/
├── .claude/skills/
├── harness/
│   ├── inventory.json
│   ├── common/guidance.md
│   ├── projects/<component-path>/
│   ├── .agents/skills/
│   └── scripts/harness.mjs
├── apps/web/
│   └── AGENTS.md
└── services/api/
    └── AGENTS.md
```

Os nomes são exemplos. O caminho relativo completo identifica o componente. Todos os arquivos pertencem ao mesmo Git.

## Inventário

```json
{
  "version": 2,
  "agents": ["codex", "cursor", "claude"],
  "projects": [
    { "path": "apps/web" },
    { "path": "services/api" }
  ]
}
```

Os caminhos usam `/`, são relativos à raiz e não admitem segmentos vazios, `.` ou `..`. `harness` e `.git` não podem ser o primeiro segmento. Diretórios symlink no caminho são rejeitados.

`agents` é opcional nos inventários legados. `init` reutiliza a seleção gravada ou pergunta no terminal quando ela ainda não existe. `init --agents codex,cursor` define a seleção explicitamente. O padrão sem terminal é configurar todos os agentes quando o inventário ainda estiver sem seleção. Definir outra seleção preserva os arquivos dos agentes anteriormente configurados.

Com `projects` vazio, `init` procura arquivos regulares `package.json`, `pom.xml`, `build.gradle` e `build.gradle.kts` em diretórios no primeiro nível. Diretórios ocultos, symlinks, `harness`, `node_modules` e raízes Git separadas ficam fora da busca. `add` atende componentes aninhados, de outras stacks ou adicionados mais tarde.

## Pontos de entrada

`init` prepara os pontos de entrada dos agentes selecionados:

- `AGENTS.md` para Codex;
- `CLAUDE.md` para Claude;
- `.cursor/rules/harness.mdc` para Cursor.

Eles instruem o agente a ler `inventory.json`, `common/guidance.md`, os documentos dos componentes afetados e skills correspondentes em `harness/.agents/skills/`. Se um destino já existir, o script o preserva e avisa quando não encontra referência a `harness/`.

Se Codex estiver selecionado, `add` cria também `<component-path>/AGENTS.md` como arquivo regular. Seu conteúdo usa caminhos relativos calculados a partir da profundidade do componente e encaminha o Codex diretamente à orientação geral, à documentação específica e às skills. `init` garante esse arquivo para componentes já registrados. Arquivos existentes são preservados e precisam mencionar a orientação-base para que `check` seja aprovado.

Os pontos de entrada não incorporam nem geram cópias das fontes. Por isso, edições de conteúdo, adições, renomeações e remoções são percebidas diretamente.

## Skills instaladas

O script copia cada pasta de skill com `SKILL.md` de `harness/.agents/skills/` para `.codex/skills/` e `.agents/skills/` para Codex, `.cursor/skills/` para Cursor ou `.claude/skills/` para Claude Code. A cópia inclui referências e demais recursos. O arquivo `.harness-skill-sha256` registra o hash da cópia gerada. Ao reinstalar, o script atualiza uma cópia que ainda corresponde a seu hash e preserva skills editadas ou preexistentes. A lista de agentes determina os destinos atendidos pelo script durante aquela execução.

## Inicializador

`scripts/harness.mjs` não tem dependências e oferece:

- `init [--agents <lista>]`: valida a raiz Git, registra os agentes, prepara skills e pontos de entrada e garante os templates dos componentes do inventário ou detectados na inicialização;
- `add <path>`: valida e registra explicitamente um componente existente, criando seus templates e, quando Codex estiver selecionado, `AGENTS.md`;
- `check [path]`: valida fontes, pontos de entrada, componentes e documentação temática.

Os agentes consultam a documentação diretamente em `harness/` após a inicialização.

## Migração da versão 1

`init` converte cada item de `repositories` em `{ "path": ... }` dentro de `projects` e descarta o campo `tool`. Fontes específicas por ferramenta ficam disponíveis para revisão posterior. Com Codex selecionado, `init` e `add` substituem o apontador legado de um componente se ele indicar exatamente seu antigo `codex/AGENTS.md` e o destino estiver ausente. Isso cobre tanto symlinks quanto apontadores em texto de checkouts com `core.symlinks=false`.

## Documentação viva

Os nove Markdown temáticos ficam em `harness/projects/<path>/`. `.guidance-initialized` registra a criação inicial para que documentos removidos não reapareçam. Conteúdo é preenchido pela IA, não pelo script.

O agente carrega somente orientações pertinentes à tarefa, aplica precedência específica sobre geral, preserva conteúdo manual e distingue estado vigente, decisões e pendências. O YAML de bootstrap é apenas o plano inicial.

Validação automatizada: `node --test scripts/harness.test.mjs` com monorepos temporários.
