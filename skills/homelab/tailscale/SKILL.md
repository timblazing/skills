---
name: tailscale
description: "Manage Clay's tailnet through the Tailscale admin API: devices (list, inspect, remove), the tailnet policy (read, diff, validate, apply), DNS, keys and OAuth clients, settings. Use instead of sending Clay to the Tailscale admin console, and to keep the homelab docs in proj (docs/reference/homelab/network.md, infra/tailscale/policy.json) current."
---

# Tailscale (admin API v2)

The tailnet is `taile80cc.ts.net`. proj's reference for what each node is: [docs/reference/homelab/network.md](https://github.com/timblazing/proj/blob/main/docs/reference/homelab/network.md). How the credential is set up and what it may do: [docs/reference/tailscale-access.md](https://github.com/timblazing/proj/blob/main/docs/reference/tailscale-access.md). Read both before a change.

## Access

- Reads `TAILSCALE_OAUTH_CLIENT_ID` and `TAILSCALE_API_KEY` (the client secret) from the process env only; `TAILSCALE_TAILNET` defaults to `-`, the credential's own tailnet. They live in Infisical with proj's other credentials (project `proj`, environment `prod`), so run the helper under `infisical run` from a proj checkout. There is no `.env` file.
- `whoami` prints the scopes the credential got. A 403 means a missing scope: say which one, don't work around it.
- The helper never prints the secret or the access token. Don't print them yourself, or put them in issues, PRs, logs or screenshots.

## Rules

- Reads need no permission. Every write (removing a device, applying the policy, changing DNS, keys or settings) needs Clay's OK in the current conversation for that specific change, and `--yes` on the command. Unattended runs (GitHub Actions, scheduled tasks, threads started from an issue) never write.
- Check the target with a read first (`device`, `policy-get`, `dns`) and say what will change.
- The tailnet policy: start from the live one (`policy-get`), not from proj's `infra/tailscale/policy.json` alone, since the console can drift from the file. Change it, `policy-validate` (runs the policy's own tests), show the diff, get the OK, then `policy-apply` (guarded by the live ETag, so a concurrent edit fails instead of being overwritten). Commit the applied policy to `infra/tailscale/policy.json` in a proj PR in the same session.
- Never apply the policy from CI.
- Removing a node a person or service still uses cuts it off. Check `network.md` and that the node is offline first.
- After any change, update proj's homelab docs (frontmatter included) in a PR; `pnpm homelab:docs` validates them.

## Helper commands

Run from a proj checkout, prefixing each command with `infisical run --env=prod --`:

```bash
T=~/.agents/skills/tailscale/scripts/tailscale.py
python3 $T whoami                          # credential check and its scopes
python3 $T devices [filter]                # name, IP, OS, online/offline since, owner or tags, id
python3 $T device <name>                   # one device's details (routes, key expiry, tags)
python3 $T delete-device <name> --yes      # remove a node (write)
python3 $T keys                            # auth keys, OAuth clients, federated identities
python3 $T policy-get [--out file]         # live policy, HuJSON, with its ETag
python3 $T policy-diff <file>              # live policy against a file
python3 $T policy-validate <file>          # validate and run the policy's tests (no change)
python3 $T policy-apply <file> --yes       # validate, then replace the live policy (write)
python3 $T dns                             # nameservers, MagicDNS, search paths, split DNS
python3 $T api GET /tailnet/{tailnet}/settings          # any other v2 endpoint
python3 $T api PATCH /tailnet/{tailnet}/settings --data '{...}' --yes   # writes need --yes
```

Names match the machine name (`cloudnium`), the OS hostname (`serv`) or the id, then a unique substring. API reference: https://tailscale.com/api.

`tailscale` (the local CLI) is for the machine it runs on: `tailscale status`, `tailscale serve`, `tailscale logout` over SSH on a host. Logging a node out leaves its entry in the tailnet; remove it with `delete-device`.
