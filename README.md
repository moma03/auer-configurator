# auer-configurator

A browser-based configurator for 3D-printable inserts that fit Auer Packaging
boxes (52 mm grid). Pick a size, check the preview, download the STL files.
Everything runs in the browser: the geometry is built with
[manifold-3d](https://github.com/elalish/manifold) (WebAssembly), previewed with
three.js, and exported as STL or ZIP. Nothing is uploaded anywhere.

[![Deploy](https://github.com/moma03/auer-configurator/actions/workflows/deploy.yml/badge.svg)](https://github.com/moma03/auer-configurator/actions/workflows/deploy.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

## What it does

| Part | What you configure |
|---|---|
| Bin | Footprint in grid units (halves allowed), height, optional label or pull tab with its span and label height (6 to 60 mm) |
| Pull tab for bought bins | The same tab as a separate part to glue into an original Auer bin, with gauges that set its height |
| Costs | Filament, electricity and print time for any part; for bins also what ordering the original from Auer costs, shipping included ([how](docs/costs.md)) |
| Drawer grid | Inside sizes of one or more drawers, play, alignment, ribs and optional screw holes; the grid is split into tiles that fit the print bed, with the fewest and most similar tiles possible |
| Stacked printing | Identical tiles printed on top of each other in one job, separated by an empty layer or an interface layer, and snapped apart afterwards |
| Lifting handle | A U-shaped handle on a base the size of one bin, glued into a base plate to lift everything standing on it |
| Feet | The press-in feet the bins stand on |

The page is German or English depending on the browser. There are no
per-language URLs.

Not affiliated with Auer Packaging. The models are built from measurements and
no third-party model files are included.

## Quick start

```bash
npm install
npm run dev
```

| script | what it does |
|---|---|
| `npm run dev` | dev server on :5173 |
| `npm run build` | production build into `dist/` |
| `npm run preview` | serve the production build locally |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | eslint |
| `npm test` | vitest, one run |

Node 22.13 or newer is required (eslint 10 sets that floor).

## Code layout

```
src/
├── components/      React UI
└── lib/
    ├── auer.ts      every shared dimension (PITCH = 52 mm, bin profile, ...)
    ├── geometry/    kernel.ts: manifold-3d and its memory handling
    │                shapes.ts: rounded outlines, lofts, extrusions
    ├── parts/       bin.ts, foot.ts, handle.ts: one solid per part
    ├── drawer/      plan.ts: cell count and tile cuts (numbers only)
    │                tile.ts: outline of one tile
    │                stack.ts: stacked printing
    └── export/      stl.ts: binary STL; files.ts: file names, ZIP, download
test/                vitest specs for the parts and the drawer planner
docs/
├── dimensions.md    where the measurements come from
├── drawer-grid.md   how a drawer is cut into tiles
└── costs.md         how cost and print time are estimated
```

All lengths are millimetres, Z is up, and parts stand on z = 0 as they are
printed. WASM objects are not garbage collected, so every part goes through
`build()` in `kernel.ts`, which frees the intermediates once the mesh is copied
out.

Background: [docs/dimensions.md](docs/dimensions.md),
[docs/drawer-grid.md](docs/drawer-grid.md), [docs/costs.md](docs/costs.md).

## Deployment

[`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) type-checks,
lints, tests and builds on every push to `main`, then uploads to IONOS over SFTP
with `lftp`. [`ci.yml`](.github/workflows/ci.yml) runs the same checks on pull
requests, and Dependabot keeps npm packages and actions current.

### Re-running an old run is a rollback

1. `actions/checkout` pins to `github.sha`, so a re-run rebuilds that commit,
   never the current tip of `main`
2. `npm ci` installs strictly from that commit's lockfile
3. the upload runs `lftp mirror --delete --transfer-all`, so the remote
   directory ends up identical to the build output

So **"Re-run all jobs" on any past run puts the server back into that run's
state.** Use that rather than "Re-run failed jobs", which reuses the stored
build artifact and expires after 90 days.

`workflow_dispatch` also takes a `dry_run` input that runs the mirror with
`--dry-run` and shows which files would change.

> [!WARNING]
> `--delete` removes anything in `REMOTE_PATH` that is not part of the build.
> Point it at a directory this site owns exclusively. It must not be the
> directory of the pizza-calc site.

### Apache configuration

The deploy writes an `.htaccess` next to the build. It:

- sends `.wasm` as `application/wasm`, which browsers need to compile the
  geometry kernel while it downloads
- caches fingerprinted `js`, `css`, `wasm` and `woff2` files as `immutable`, and
  other static files for a day
- sets `no-cache` on `index.html` and `release.json`, so a stale entry point
  cannot survive a rollback and point at files `--delete` already removed
- compresses text, SVG and WASM, forces UTF-8 and HTTPS, and denies `.ht*`

Each block is wrapped in `<IfModule>`, so a server missing a module degrades
instead of failing. After a deploy with `SITE_URL` set, the workflow checks the
home page, `release.json` (it must name the deployed commit) and one hashed
`.wasm` file.

### Configuration

Repository secrets:

| name | required | purpose |
| --- | --- | --- |
| `SSH_HOST` | yes | IONOS SSH host |
| `SSH_USER` | yes | SSH user |
| `SSH_PRIVATE_KEY` | one of | deploy key, preferred |
| `SSH_PASSWORD` | one of | used when no key is set |
| `SSH_KNOWN_HOSTS` | no | pinned host key; without it the workflow runs `ssh-keyscan` and warns |

Repository variables:

| name | default | purpose |
| --- | --- | --- |
| `REMOTE_PATH` | none | target directory on the server (required) |
| `SSH_PORT` | `22` | SSH port |
| `BASE_PATH` | `/` | set to e.g. `/auer/` when serving from a subdirectory |
| `SITE_URL` | none | public URL, including `BASE_PATH`; enables the check after deploying |

`REMOTE_PATH` and `SSH_PORT` also fall back to secrets named `SSH_REMOTE_PATH`
and `SSH_PORT`.

### First deploy

1. In IONOS, create the (sub)domain and an empty directory that this site owns
   exclusively.
2. Create the GitHub repository `moma03/auer-configurator` and push. The push
   already starts a deploy; without the settings below it stops before touching
   the server, so that first red run is expected.
3. Add the secrets `SSH_HOST`, `SSH_USER` and `SSH_PASSWORD` or
   `SSH_PRIVATE_KEY`, and optionally `SSH_KNOWN_HOSTS`. Secrets cannot be read
   back or copied from the pizza-calc repository, so enter them again.
4. Add the variables `REMOTE_PATH` (different from pizza-calc's, because the
   upload runs `mirror --delete`) and `SITE_URL`.
5. Run the "Build & Deploy" workflow manually with `dry_run` ticked and read the
   file list.
6. Run it again without `dry_run`.

### Docker

```bash
docker build -t auer-configurator .
docker run --rm -p 8080:80 auer-configurator
```

nginx 1.27 serves `.wasm` as `application/wasm` out of the box.

## License

[MIT](LICENSE).
