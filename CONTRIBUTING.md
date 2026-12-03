# Contributing to lazy-module

Issues and pull requests are welcome.

## Setup

The project uses [pnpm](https://pnpm.io) and the Node.js version of `.nvmrc`.

```console
pnpm install
```

## Checks

Run them before opening a pull request; the CI runs the same ones on Node.js 22 and 24.

```console
pnpm lint
pnpm typecheck
pnpm cov
pnpm build
pnpm lint:package
```

A change of behaviour comes with a test, written against the public API of `LazyModule` rather than its private methods.

## Commits

Commit messages follow [Conventional Commits](https://www.conventionalcommits.org): `fix:`, `feat:`, `docs:`, `chore:`... The release and the changelog are generated from them, so a breaking change must say so, with `!` after the type or a `BREAKING CHANGE:` footer.

Pull requests are merged by rebase: keep each commit meaningful on its own.
