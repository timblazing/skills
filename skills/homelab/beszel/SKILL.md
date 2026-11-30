---
name: beszel
description: "Query Clay's Beszel monitoring (hardware, OS, disks, SMART, ZFS, containers, systemd services) for every homelab server. Use for health checks and keeping the homelab docs in proj (docs/reference/homelab/) current."
---

# Beszel (PocketBase REST API)

Read-only health and resource checks against Clay's Beszel hub on **raygun** (`$BESZEL_URL`, plain HTTP over Tailscale). It tracks `anton`, `homeassistant`, `mac`, `raygun`, and `truenas`.

Prefer the helper script: it handles authentication, URL encoding, pagination, host-name mapping, and concise output. Query PocketBase directly only for fields the helper does not expose.

## Configuration

- Reads `BESZEL_URL`, `BESZEL_EMAIL` (or `BESZEL_USERNAME`) and `BESZEL_PASSWORD` from the process env only. They live in Infisical with proj's other credentials (proj, prod), so run the helper under `infisical run` from a proj checkout: `cd ~/DEV/github/proj && infisical run --env=prod -- python3 ~/.agents/skills/beszel/scripts/beszel.py health`. There is no `.env` file.
- Signs in through PocketBase's `_superusers` collection, falling back to `users` (the account proj uses), and sends the token as `Authorization: Bearer <token>`.
- Never print credentials or tokens. Stay read-only unless Clay explicitly asks for a change.

## Helper commands

Run from a proj checkout (for Infisical), prefixing each command with `infisical run --env=prod --`:

```bash
S=~/.agents/skills/beszel/scripts/beszel.py
python3 $S systems                 # status + CPU/memory/root-disk use
python3 $S details [host]          # OS, kernel, arch, cores/threads, RAM, CPU model
python3 $S health                  # concise nonzero health check
python3 $S disks [host]            # root and configured extra filesystems
python3 $S smart [host]            # attached SMART devices + key attributes
python3 $S zfs [host]              # pools, utilization, scrub/vdev errors
python3 $S containers [host]       # current container inventory/stats
python3 $S services [host|string]  # all systemd services (paginated)
python3 $S stats <host>            # raw latest system stats JSON
```

Host arguments accept a case-insensitive exact name or an unambiguous substring. `health` exits 0 when healthy and 1 when it finds a down system, a filesystem or ZFS pool at least 90% full, failed SMART state, nonzero SMART media/sector indicators, a degraded pool, or scrub/vdev errors. It is quick triage, not a full SMART interpretation.

## Keeping the homelab docs current

The homelab's reference is proj's [docs/reference/homelab/](https://github.com/timblazing/proj/tree/main/docs/reference/homelab) (the `timblazing/homelab` repo is retired). Its YAML frontmatter is the data behind proj's Homelab page, which marks drift between it and Beszel; update it in a proj PR and run `pnpm homelab:docs` there.

| Doc | Command |
|---|---|
| `hosts.md` (OS, CPU, RAM, disk) | `details`, `disks` |
| `hosts.md` (systemd units: runners, Tailscale) | `services actions.runner`, `services tailscaled` |
| `storage.md` (pools) | `zfs`, `disks truenas` |

## Verified collections and useful fields

| Collection | Contents / fields |
|---|---|
| `systems` | Hosts and live summary in `info`: CPU `cpu`, memory percent `mp`, root disk percent `dp`, agent version `v` |
| `system_details` | Architecture, CPU, core/thread count, memory, kernel, OS |
| `system_stats` | History; root disk `d`/`du`/`dp`, extra filesystems `efs`, disk I/O, temperatures, fans, networking, ZFS summary |
| `containers` | Current container inventory/status; use this for live state |
| `container_stats` | Historical per-container samples |
| `systemd_services` | Service state and resource use; collection is larger than one API page |
| `smart_devices` | Attached device, model, type, capacity, temperature, hours, state, vendor attributes |
| `zfs_pools` | Pool health/capacity, datasets, scrub state, and vdev error counters |
| `alerts`, `alerts_history` | Configured alerts and alert events |

Field names are compact and internal to Beszel, so re-check the live schema after upgrades if values disappear or queries fail.

## Direct PocketBase access

Inside `infisical run --env=prod -- zsh` (from a proj checkout), so the variables are set:

```bash
TOKEN=$(curl -fsS -X POST "$BESZEL_URL/api/collections/_superusers/auth-with-password" \
  -H 'Content-Type: application/json' \
  -d "{\"identity\":\"${BESZEL_USERNAME:-$BESZEL_EMAIL}\",\"password\":\"$BESZEL_PASSWORD\"}" \
  | python3 -c "import sys,json; print(json.load(sys.stdin)['token'])")

curl -fsS -G "$BESZEL_URL/api/collections/smart_devices/records" \
  --data-urlencode 'perPage=200' \
  --data-urlencode 'sort=system,name' \
  -H "Authorization: Bearer $TOKEN"
```

PocketBase record filtering/pagination: https://pocketbase.io/docs/api-records

## Interpretation cautions

- A drive-level `state=PASSED` does not mean every SMART attribute is harmless. Inspect raw/vendor-specific values when troubleshooting.
- `temp=0` means unavailable, not necessarily 0°C.
- USB/SCSI bridges may expose little or no SMART detail even when a device is present.
- NVMe `PercentageUsed` is endurance consumed, while `AvailableSpare` is remaining spare capacity; do not treat them as the same scale.
- Raw Seagate read/seek counters can be large by design; do not flag them without decoding the vendor format.
- `NumErrLogEntries`, unsafe shutdowns, and ATA CRC/command timeouts are cumulative; a current increase is more meaningful than one absolute reading.
- The main `d`/`du`/`dp` fields describe the primary filesystem; configured extra filesystems are under `efs`.
- HTTP, not HTTPS; TLS to this endpoint fails.
- A superuser signs in through `_superusers`; proj's `BESZEL_EMAIL` account is a regular user and signs in through `users` (swap the collection in the direct call above).
