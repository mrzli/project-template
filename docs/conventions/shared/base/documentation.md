The template in mrzli/project-template owns this file. Edit it there, in `layers/base/docs/conventions/shared/base/`, not in this copy, which a sync overwrites.

# Documentation

## What docs say

- Docs describe the project as it is. Git keeps its history, so a doc does
  not say what changed, when, or who decided it. Use no dates, status lines,
  or words such as "now", "no longer", "new" and "replaces".
- A change that makes a doc wrong updates it in the same change, or removes
  it when nothing in it still applies.
- State rules as rules, and reasons as reasons, without the story of how they
  came about.
- Write in US English, in plain, short sentences in the present tense.
- Put the most important parts first. Introduce a term or a concept before
  using it, and define a term of the project's own at its first use.

## Where things go

- `README.md` is for the project's users: what the project does, how to
  install and use it, and its license. A large project keeps the details on
  pages under `docs/` that the README links to, so the README stays short.
- A change to the project's external interface, such as a command's options
  or a file format, updates the doc that describes it in the same change.
- `AGENTS.md` is for agents and contributors: what the project is and how to
  build and check it. It points to the conventions.
- `docs/architecture.md` describes the project's parts and how they depend on
  each other.
- `docs/glossary.md`, in a project that has one, defines the project's terms.
- `docs/conventions/shared/` holds the rules that several projects share, in
  one folder per set of rules, such as `base/` for these rules and
  `typescript/` for a language's. The first line of each file says who owns
  it and where to edit it. A sync overwrites the files here. The project's
  own rules sit beside `shared/` in `docs/conventions/`.
- Work in progress, such as the backlog, designs and investigations, goes in
  `.scratch/`. Transient files go in `.scratch/temp/`, which Git ignores.
- Code comments follow the code style's comments rule. Doc comments on a
  public interface also follow the language's documentation rules.
