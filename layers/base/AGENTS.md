# {{name}}

<!-- fill: what the project is and does, in a sentence or two -->

## Layout

<!-- fill: the project's top folders and what each holds -->

`docs/architecture.md` describes the project's parts and how they depend on
each other.

`docs/glossary.md` has the project's terms. Use them as it defines them, and
update it with each new or renamed one.

## Rules

- Before changing code, tests or documentation, read the conventions that
  apply to the files you change:
  - `docs/conventions/shared/base/` applies to every file.
  - The other folders beside it, if any, each apply to the files they name,
    such as `docs/conventions/shared/rust/` to a language's files.
  - The project's own conventions, if any, are in `docs/conventions/`
    beside `shared/`.
- Work in progress, such as specifications, investigations and reviews, goes
  in `.scratch/`, and the backlog in `.scratch/backlog.md`. Transient files go
  in `.scratch/temp/`, which Git ignores.

<!-- fill: the project's own rules, or remove this mark when it has none yet -->

## Checks

<!-- fill: the checks that every change must pass -->
