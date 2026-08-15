# Repo instructions

- Use pnpm.
- This VS Code extension pastes Markdown and rebases ATX headings beneath the current section while preserving relative heading structure.
- VS Code integration is in `src/extension.ts`; Markdown parsing and rebasing logic is in `src/markdown.ts`.
- Tests are in `src/test/extension.test.ts`.
- The default shortcut is Ctrl+Alt+V on Windows/Linux and Cmd+Alt+V on macOS, scoped to writable Markdown editors.
- Before handoff, run `pnpm fmt`, `pnpm lint:fix`, `pnpm test`, and `git diff --check`. `pnpm test` compiles and launches the VS Code host.
- Do not bump versions, create tags, or publish unless explicitly requested. Release command: `vsce publish patch`.
- Update `CHANGELOG.md` with concise, user-facing changes. Omit tooling and internal implementation details.
