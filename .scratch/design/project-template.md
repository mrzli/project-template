# Design: the general project template

Working record for the design the hub's effort asks for. The decisions from
the effort's handoff (layout under `layers/`, owned, starting and merged
files, the marker listing layers and the template commit, the `create`,
`add` and `sync` commands) are agreed. This record adds the details.

## `create`

### Agreed

- **Arguments:** `create <path> --layers <layers> --description <text>
  [--repo private|public]`, modeled on `.meta`'s `libs create`.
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
  - No `--push`, unlike `libs create`: right after `create` the starting
    files are still unfilled, so pushing then is the wrong order. The
    project is pushed with `git push -u origin master` once they are filled.
    A library's template is complete after `libs create`, so its `--push`
    stays.
  - The `create-project` skill commits its filled starting files as a second
    commit, so the first commit is the plain template that passed verify.
- **`repo create <path> --visibility private|public --description <text>`:**
  creates the GitHub repository of an existing local project and sets
  `origin`, as `libs repo create` does. It pushes nothing. `create --repo`
  runs the same code. The description is passed again, since a project has
  no file to read it from.
- **`--layers`:** comma-separated layer paths under `layers/`, such as
  `base,tooling,languages/rust`. Each layer's `sync.json` lists the layers
  it requires, and the list names every layer: `create` refuses a list that
  lacks a required layer, and names it. Nothing is implicit, so a project
  has one spelling, and the marker lists exactly the layers given.

- **Order and failures,** as in `libs create`, in stages:
  1. Checks that write nothing: the path does not exist, its owner folder
     does, the name is valid, the layers exist and their requirements are
     met, the template is clean, and with `--repo` GitHub is logged in and
     has no repository of that name. A failure changes nothing.
  2. The local project: the layers' files, the name filled in, the marker,
     `git init`, `bin/dev verify`, the first commit. A failure removes the
     unfinished folder, so the same command can run again, and verify's
     output stays printed.
  3. With `--repo`, `repo create`. A failure keeps the local project and
     says to run `repo create`.
  The README documents this.

## Open

- What the skill needs from the layer format: a purpose line per layer and
  a way to list layers, and a way to find each layer's starting files with
  a placeholder mark to check that none is left unfilled.

- Layer format: `sync.json` per layer, merged files, layer requirements.
- Marker file: path and format, and moving from `tools/project-tooling.json`.
- `add` and `sync` details, the sync branch name and commit message.

## For the implementation

- The README documents `create`, `repo create`, the layers with the listing
  command, purpose lines and fill marks, and `create`'s failure behavior.
  The `create-project` skill treats the README as the authority and is
  checked against it and the real command before it merges.
