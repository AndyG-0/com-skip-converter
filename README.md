# com-skip-convertor

Convert between `.edl` (comskip/Jellyfin style) and `.cut` (UHF/other DVR) cutlists.

Usage (after installing dependencies):

```
npm install
node bin/convert.js --to edl examples/The\ Santa\ Clause\ 2025_12_08_03_00_00.edl
```

Or with the CLI after `npm link`:

```
com-skip-convertor --to cut path/to/file.edl
com-skip-convertor --to edl path/to/folder --recursive
```

By default the converter will write the converted file next to the source using the same basename and the target extension. Use `--out` to override the output path.

Options:
- `--to <edl|cut|auto>` — target format (`auto` is default). Use `auto` to create the missing counterpart (if a `.edl` is present but `.cut` missing, it will create the `.cut`, and vice‑versa)
- `--out <path>` — output file or directory (optional; defaults to source directory with target extension)
- `--recursive` — recurse into subdirectories when input is a directory
- `--yes` — auto-overwrite all existing files without prompting
- `--no` — skip all existing files without prompting (useful for dry runs)

The converter prompts before overwriting existing files. You can respond with:
- `yes` / `y` — overwrite this file
- `no` / `n` — skip this file
- `all` — overwrite all remaining files without further prompts
- `none` — skip all remaining files without further prompts

After each run, a summary shows how many files were converted, skipped, or failed.

Example with interactive prompts:
```
com-skip-convertor --to cut examples --recursive
# Prompts for each existing file, shows summary at end
```

This repo intentionally ignores the `examples/` directory so you can keep local sample files uncommitted.

Docker Usage
--------

For automated, scheduled file conversion using Docker, see [DOCKER.md](./DOCKER.md) for comprehensive documentation.

### Quick Start with Docker

You can mount multiple host folders containing comskip output and have the container process them automatically. Options:
- Provide `INPUT_DIRS` as a comma-separated list (e.g. `/host/one,/host/two`) and mount each host path into the container.
- Or mount many folders under a single base (default `/data/input`) and the entrypoint will auto-discover subfolders that contain `.edl` or `.cut` files.

Example docker-compose snippet:

```yaml
services:
  com-skip-converter:
    # ...
    environment:
      - INPUT_DIR=/data/input          # single folder (backwards compatible)
      - INPUT_DIRS=/data/input/one,/data/input/two  # multiple
      - CONVERT_TO=auto               # default behavior: create missing counterpart
      - OUTPUT_DIR=                   # leave empty to write outputs next to inputs

    volumes:
      - /host/comskip-A:/data/input/comskip-A
      - /host/comskip-B:/data/input/comskip-B
```

Then run:

```bash
docker-compose up -d
docker-compose logs -f com-skip-converter
```

The Docker setup includes:
- Automatic file conversion on a configurable cron schedule
- Multi-format support (EDL to CUT and vice versa)
- Persistent logging and output
- Non-root user execution
- Resource limits and health checks
- Multi-stage build for optimized image size

Publishing
-------

This project is set up to publish to the npm registry on pushed git tags matching `v*.*.*`. To publish:

- Create an `NPM_TOKEN` secret in your GitHub repository settings (Repository -> Settings -> Secrets) with an npm token.
- Create a semver tag locally and push it, for example:

```bash
git tag v1.0.0
git push --tags
```

The workflow at `.github/workflows/publish.yml` will run on the tag push and publish the package to npm.

### Docker Image Publishing

Docker images are automatically built and published to `ghcr.io/andyg-0/com-skip-converter` on every push to `main` and on version tags. See `.github/workflows/docker-build.yml` for details.

Notes
-----
- The `examples/` directory is intentionally in `.gitignore` so you can keep your recorded files locally and out of git.
- The converter attempts to be permissive: it accepts `.edl` lines with an action field and `.cut` lines that are either `start end` or `start end flag` (tab or space separated). Only cut (action 0) ranges are converted.

