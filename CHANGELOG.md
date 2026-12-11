# Changelog

Todas as mudanças relevantes deste projeto serão documentadas aqui. As versões seguem [Semantic Versioning](https://semver.org/lang/pt-BR/).

## 1.0.1 - não publicada

### Corrigido

- Instalações novas e inventários vazios passam a registrar componentes Node.js, Maven e Gradle diretamente sob a raiz Git e a gerar os guias de cada componente.
- Apontadores obsoletos de `AGENTS.md` para guias removidos do Harness são substituídos pelos pontos de entrada atuais do Codex.

## 1.0.0 - não publicada

### Adicionado

- CLI npm sem dependências para `install`, `status`, `update` e `adopt`.
- Manifesto SHA-256 dos arquivos oficiais e registro legível da versão instalada.
- Atualizações com detecção prévia de conflitos, bloqueio de major e restauração em falha.
- Separação entre a orientação-base atualizável e as orientações locais do workspace.
- Configuração sob demanda do MCP Chrome DevTools para Codex e Cursor durante `harness/scripts/harness.mjs init`.
- Seleção de Codex, Cursor e Claude Code durante a instalação, com cópia das skills para os agentes escolhidos.

### Corrigido

- A validação indica qual ponto de entrada precisa referenciar a orientação-base e qual caminho incluir. Em caso de falha, a CLI remove as configurações MCP criadas pela operação.

### Migração

- Instalações anteriores podem ser adotadas com `npx harness-pocket-kit@1.0.0 adopt`.
- Pontos de entrada personalizados precisam mencionar `harness/base/guidance.md`; a CLI os preserva e informa quando a integração deve ser manual.
