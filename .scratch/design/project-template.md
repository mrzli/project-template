# Design: the general project template

Working record for the design the hub's effort asks for. The decisions from
the effort's handoff (layout under `layers/`, owned, starting and merged
files, the marker listing layers and the template commit, the `create`,
`add` and `sync` commands) are agreed. This record adds the details.

## `create`

### Agreed

- **Arguments:** `create <path> --layers <layers> --description <text>
  [--repo private|public] [--push]`, modeled on `.meta`'s `libs create`.
  - The GitHub owner and the name come from the path's last two folders
    (`~/projects/personal/<owner>/<name>`). It refuses a path that does not
    fit. This replaces the handoff's `create <path> <owner>/<name>`, which
    stated the name twice.
  - `--description` is required: one sentence, the GitHub description.
  - Without `--repo`, only the local project is made: the layers' files, the
    marker, `bin/dev verify`, and a first commit on `master`, Git's default
    and every repository's branch today.
  - `--repo private|public` then runs `repo create`. The value carries the
    visibility, since the user's repositories are both private and public,
    unlike the libraries, which are all public.
  - `--push` then pushes `master` and sets its upstream. It needs `--repo`.
  - The `create-project` skill commits its filled starting files as a second
    commit, so the first commit is the plain template that passed verify.
- **`repo create <path> --visibility private|public --description <text>`:**
  creates the GitHub repository of an existing local project and sets
  `origin`, as `libs repo create` does. It pushes nothing. `create --repo`
  runs the same code. The description is passed again, since a project has
  no file to read it from.

### Proposed, not agreed

- **`--layers`:** comma-separated layer paths under `layers/`, such as
  `base,tooling,languages/rust`. Whether `base` and `tooling` are implicit is
  open.
- **Order and failures:** check everything first (the path does not exist,
  the name is valid, the layers exist, the template is clean, and with
  `--repo` the GitHub repository does not exist), then make the local
  project, then the GitHub repository, then push. As in `libs create`, a
  failure in the local steps removes the unfinished folder, and a failure in
  a later step keeps what the earlier ones made.

## Open

- Layer format: `sync.json` per layer, merged files, layer requirements.
- Marker file: path and format, and moving from `tools/project-tooling.json`.
- `add` and `sync` details, the sync branch name and commit message.
