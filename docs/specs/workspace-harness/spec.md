# Harness para monorepo

## Problema

Um sistema pode reunir frontend, backend, infraestrutura e outros componentes sob o mesmo Git. Agentes de IA precisam compartilhar orientações sem duplicá-las em cada diretório e sem depender de links simbólicos.

## Objetivo

Manter a fonte das skills e das orientações em `harness/`. Instalar as skills e os pontos de entrada dos agentes escolhidos na raiz Git do monorepo.

## Fluxo esperado

1. A pessoa cria ou usa um único repositório Git e copia o kit para `<raiz>/harness`.
2. Executa `node harness/scripts/harness.mjs init` na raiz e escolhe Codex, Cursor e/ou Claude Code. O comando salva a escolha no inventário, cria a orientação geral e instala os pontos de entrada e as skills correspondentes. A CLI versionada também oferece essa seleção em `install`.
3. Com o inventário vazio, o inicializador registra componentes Node.js, Maven ou Gradle no primeiro nível. A pessoa registra os demais com `add <caminho-relativo>`. O registro cria os templates e, se Codex estiver selecionado, um `AGENTS.md` mínimo no componente.
4. O agente lê o inventário, identifica os componentes afetados e consulta a orientação geral e os documentos específicos correspondentes.
5. O agente mantém esses documentos conforme decisões são adotadas e a implementação muda.
6. `check [path]` valida inventário, caminhos, documentos e encaminhamento dos pontos de entrada.

## Critérios de aceite

- A pasta que contém `harness/` é a raiz de um único repositório Git.
- O inventário v2 identifica componentes em `projects` e guarda a seleção do workspace em `agents`.
- Os agentes selecionados encontram o Harness por pequenos arquivos de entrada na raiz.
- Quando Codex está selecionado, cada componente registrado recebe um `AGENTS.md` regular com o caminho relativo até `harness/`.
- As orientações são lidas diretamente em `harness/`. O script instala cópias completas das skills, preservando skills locais e editadas.
- Pontos de entrada personalizados são preservados. Conflitos são informados para integração manual.
- Componentes aninhados e ainda vazios podem ser registrados explicitamente.
- Caminhos que escapam da raiz, entram em `harness/` ou atravessam symlinks são rejeitados.
- Alterar a lista ou o conteúdo dos documentos não exige sincronização.
- A migração do inventário v1 preserva fontes legadas. Os apontadores de componentes gerados pelo Harness para destinos removidos são substituídos por `AGENTS.md` regulares.
- O inicializador usa Node.js sem dependências e funciona em Windows e Linux.

## Documentação viva

Cada componente começa com nove templates mínimos: `architecture.md`, `api_conventions.md`, `persistence.md`, `configuration.md`, `tests.md`, `api_docs.md`, `decisions.md`, `business_rules.md` e `security.md`.

O agente preenche projetos existentes a partir de evidências. Pastas vazias mantêm templates e decisões já conhecidas. Documentos podem ser adicionados, renomeados ou removidos. As orientações específicas prevalecem sobre as gerais; regras de um componente não devem vazar para outro.

## Fora de escopo

- Criar ou administrar repositórios Git separados dentro do monorepo.
- Criar symlinks ou administrar links que não sejam os pontos de entrada obsoletos do Harness.
- Descobrir componentes abaixo do primeiro nível ou sem manifesto reconhecido.
- Duplicar integralmente a documentação do Harness nos pontos de entrada das ferramentas.
