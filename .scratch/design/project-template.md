# Design: the general project template

Working record for the design the hub's effort asks for. The decisions from
the effort's handoff (layout under `layers/`, owned, starting and merged
files, the marker listing layers and the template commit, the `create`,
`add` and `sync` commands) are agreed. This record adds the details.

## `create`

### Agreed

- Settled by the current state: the new repository's branch is Git's
  default, `master`, like every repository of the user's.

### Proposed, not agreed

- **Arguments:** `create <path> --layers <layers> --visibility <private|public>`,
  with the GitHub owner and the name taken from the path's last two folders
  (`~/projects/personal/<owner>/<name>`), instead of the agreed
  `create <path> <owner>/<name>`, which states the name twice.
- **`--layers`:** comma-separated layer paths under `layers/`, such as
  `base,tooling,languages/rust`. Whether `base` and `tooling` are implicit is
  open.
- **`--visibility`:** required, since the user's repositories are both
  private and public.
- **Order:** check everything local first (the path does not exist, the name
  is valid, the layers exist, the template is clean, the GitHub repository
  does not exist), then create the GitHub repository, the local repository
  with `origin`, the layers' files and the marker, and run `bin/dev verify`.
  It commits and pushes nothing; the `create-project` skill commits.

## Open

- Layer format: `sync.json` per layer, merged files, layer requirements.
- Marker file: path and format, and moving from `tools/project-tooling.json`.
- `add` and `sync` details, the sync branch name and commit message.
