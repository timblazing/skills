---
name: arcane
description: "Inspect Clay's Arcane Docker manager (every homelab server and VPS is an Arcane environment). Use for container/port inventory, image updates, events, jobs, and keeping the homelab docs in proj (docs/reference/homelab/) current."
---

# Arcane Docker Management

Arcane manager runs on **raygun** (`$ARCANE_URL`, plain HTTP over Tailscale) and manages local and edge Docker environments through a versioned REST API. Live instance: **v3.2.0**. Environments: `raygun` (local, ID `0`), plus edge agents on `anton` and `truenas`.

Prefer `scripts/arcane.py` for read-only checks. It handles auth, environment-name resolution, pagination, offline edge environments and compact output. For mutations, read the live OpenAPI operation first.

## Configuration

- Reads `ARCANE_URL` and `ARCANE_API_KEY` from the process env only. They live in Infisical with proj's other credentials (proj, prod), so run the helper under `infisical run` from a proj checkout: `cd ~/DEV/github/proj && infisical run --env=prod -- python3 ~/.agents/skills/arcane/scripts/arcane.py health`. There is no `.env` file.
- The key is sent as `X-API-Key`. Never print, log, or embed the key in commands or files.
- OpenAPI: `$ARCANE_URL/api/openapi.json`; interactive docs: `$ARCANE_URL/api/docs`.

## Read-only helper

Run from a proj checkout (for Infisical), prefixing each command with `infisical run --env=prod --`:

```bash
S=~/.agents/skills/arcane/scripts/arcane.py
python3 $S health                     # version, per-environment run/stop/update counts
python3 $S version                    # current/latest Arcane release
python3 $S spec                       # live OpenAPI path/operation counts
python3 $S environments               # local + edge connectivity
python3 $S containers [env] [--ports] # containers; --ports adds host:container mappings ("host" = host network)
python3 $S inventory [--json]         # every environment + containers, image, state, ports in one dump
python3 $S projects [env]             # Arcane-managed Compose projects
python3 $S updates [env]              # image-update summary
python3 $S security [env]             # vulnerability scan coverage/counts
python3 $S activities [env] [limit]   # recent background operations
python3 $S events [env] [limit]       # Docker/audit event log
python3 $S jobs [env]                 # durable jobs (auto-update, etc.) and last outcomes
```

Environment arguments accept an exact ID, exact name, or an unambiguous name substring. Omitting the environment queries every online environment; offline ones are skipped. Naming an offline environment errors instead of forwarding a request that would fail through the edge tunnel.

## Keeping the homelab docs current

The homelab's reference is proj's [docs/reference/homelab/](https://github.com/timblazing/proj/tree/main/docs/reference/homelab) (the `timblazing/homelab` repo is retired). Its YAML frontmatter is the data behind proj's Homelab page, so update it in a proj PR and run `pnpm homelab:docs` there.

| Doc | Command |
|---|---|
| `hosts.md` (each host's containers and ports) | `inventory` or `containers <env> --ports` |
| `hosts.md` (managed-by, online status) | `environments`, `health` |
| Image auto-update schedule | `jobs raygun`, `jobs anton` |

External Compose files live in `~/docker/<app>/` on raygun and anton, and `/mnt/docker` on truenas (from the `com.docker.compose.project.working_dir` label). Resolve current labels rather than assuming the original external path is still active.

## API conventions (verified on v3.2.0)

- v3 renamed environments to **agents**: per-environment routes are `/agents/{id}/...` (for example `/agents/{id}/containers`, `/agents/{id}/images/updates/summary`, `/agents/{id}/events`, `/agents/{id}/gitops/syncs`).
- The batch image-update check on an edge environment needs `?action=all`; without it the proxy answers `invalid action: `.

- OpenAPI paths omit the `/api` prefix, but HTTP requests use `$ARCANE_URL/api/...`.
- API-key security scheme: `X-API-Key`.
- Paginated lists use `start` and `limit`, **not** `page`/`take`. Responses generally contain `data` plus `pagination.totalItems`.
- Normal responses generally contain `success` and `data`; newer job endpoints may return their resource object directly.
- Local environment ID `0` is not universal. Resolve environment names dynamically instead of hardcoding IDs.
- Edge environments advertise capabilities; an operation may be unavailable on an old/disconnected agent even when the manager exposes the route.
- API schemas and available operations can change rapidly. Read the live spec before using an endpoint not covered by the helper.

## Important current feature areas

Arcane’s API now covers substantially more than basic Docker lifecycle operations:

- **Activity Center:** queued/running/completed/failed/cancelled background operations and output.
- **Event Log:** Arcane audit events plus Docker daemon events, including exits, OOM kills, unhealthy transitions, and image/network/volume changes made outside Arcane.
- **Durable jobs:** run history, offline edge recovery, retry, cancel, acknowledge, and resolve-after-review workflows.
- **Updates:** digest and semantic tag-based strategies, per-container/project outcomes, label filters, and hidden-container metadata.
- **Backups:** encrypted Arcane system and Docker-volume backups to local storage, S3, or both; recovery keys; discovery; retention; selected-file restore.
- **GitOps:** pull/deploy syncs plus v2.12 “Back up to Git,” conflict preview/resolution, binary-file support, and existing-project linking.
- **Security:** Trivy summaries/findings, ignore rules, fix-available filtering, CSV export, configurable Trivy files, and image patching.
- **Networking:** IPv6 visibility, subnet/gateway data, and optional IP ranges.
- **Swarm:** services, nodes, tasks, stacks, configs, secrets, join tokens, and cluster lifecycle.

## Official CLI

Arcane ships an official CLI named `arcane-cli` (the repository module also uses `arcane` in some examples). It is not installed here. Do not install it without Clay's approval.

Useful CLI capabilities include JSON output, `--env`, full pagination with `--all`, environment switching/testing, containers/projects/images/volumes, GitOps, vulnerabilities, system backups, activities, webhooks, updater history, diagnostics, and shell completion.

Official references:

- Repository: https://github.com/getarcaneapp/arcane
- Release notes: https://github.com/getarcaneapp/arcane/releases
- Documentation: https://getarcane.app/docs
- CLI commands: https://getarcane.app/docs/cli/commands
- Activity and events: https://getarcane.app/docs/features/activity-and-events
- Backups: https://getarcane.app/docs/features/backups
- Updates: https://getarcane.app/docs/guides/updates

## Mutation safety

Read-only GET requests do not require confirmation. For actions that change runtime state, only act when Clay has named the exact target and action. Immediately confirm before destructive or difficult-to-reverse operations such as delete, destroy, prune, kill, restore, key reset, backup deletion, volume removal, network removal, Swarm leave, or bulk update.

Before any mutation:

1. Resolve and display the environment and resource identity; never assume environment `0`.
2. Read the operation from the live OpenAPI spec, including request body and required permissions.
3. Read current resource state.
4. Confirm destructive scope when required.
5. Execute once; streaming/activity-based operations are not complete merely because the HTTP request returned.
6. Follow the returned activity/job until it reaches a terminal status.
7. Read the target resource again and report the verified result.

Never retry a mutation blindly after a timeout. Check the Activity Center, Event Log, job run, and resource state first.

## Streaming and background operations

Deploys, pulls, builds, updates, backups, restores, and prunes may return an activity or streamed output. Arcane v2.12 supports durable jobs and queued activities. Treat terminal activity statuses—not socket closure—as completion. A remote job marked **Needs attention** can block later runs; inspect its output and affected resources before using resolve-after-review.

## Current-release notes relevant to automation

Compared with the original v2.9-era skill, v2.11–v2.12 added durable offline job recovery, Docker daemon event ingestion, tag-based updates, label filtering, Git backup mode, S3 backup discovery, vulnerability CSV/fix filters, IPv6 visibility, container-log downloads, and additional edge job routes. Always use `/api/version` before assuming release-specific behavior.
