# Backlog

## 1. A `rename` command

`bin/dev rename <path> <new name>`, next to `create`, `add` and `sync`,
renames a project. It:

- renames the GitHub repository;
- moves the folder;
- updates the remote;
- lists mentions of the old name in the user's other repositories, for an
  agent to fix;
- optionally copies Claude Code's session history
  (`~/.claude/projects/<encoded path>`) to the new folder's name.

It can't run while a session is open in the folder. The model is
`bin/dev libs rename` in `~/projects/personal/mrzli-jslib/.meta`
(`tools/src/rename.ts`, `tools/src/repo.ts`).
