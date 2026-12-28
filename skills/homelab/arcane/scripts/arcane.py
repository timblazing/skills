#!/usr/bin/env python3
"""Read-only Arcane API helper. ARCANE_URL and ARCANE_AGENTS_API_KEY come from the process env (Infisical)."""

import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request

TIMEOUT = 20


def load_config():
    """Credentials come from the process env, filled from the shared store: `infisical run --env=prod -- ...`."""
    return {k: v for k, v in os.environ.items() if v}


def format_ports(item):
    """Published host:container mappings; 'host' for host-networked containers."""
    if ((item.get("hostConfig") or {}).get("networkMode")) == "host":
        return "host"
    published = sorted(
        {
            f"{p['publicPort']}:{p.get('privatePort', '?')}" + ("/udp" if p.get("type") == "udp" else "")
            for p in item.get("ports") or []
            if p.get("publicPort")
        },
        key=lambda value: int(value.split(":")[0]),
    )
    return ", ".join(published) or "-"


def main():
    config = load_config()
    base = (config.get("ARCANE_URL") or "").rstrip("/")
    key = config.get("ARCANE_AGENTS_API_KEY")
    if not base or not key:
        sys.exit("ARCANE_URL and ARCANE_AGENTS_API_KEY must be set; run under `infisical run --env=prod --` from the homelab checkout")

    def request(path, **params):
        url = base + "/api" + path
        if params:
            url += "?" + urllib.parse.urlencode(params)
        req = urllib.request.Request(url, headers={"X-API-Key": key, "Accept": "application/json"})
        try:
            with urllib.request.urlopen(req, timeout=TIMEOUT) as response:
                payload = json.load(response)
        except urllib.error.HTTPError as exc:
            detail = ""
            try:
                detail = json.loads(exc.read().decode()).get("message", "")
            except Exception:
                pass
            sys.exit(f"Arcane API {exc.code} for {path}: {detail or exc.reason}")
        except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as exc:
            sys.exit(f"Arcane request failed for {path}: {exc}")
        if isinstance(payload, dict) and payload.get("success") is False:
            sys.exit(f"Arcane API failed for {path}: {payload.get('message', payload)}")
        return payload

    def data(path, **params):
        payload = request(path, **params)
        return payload.get("data", payload) if isinstance(payload, dict) else payload

    def all_records(path, **params):
        start = 0
        records = []
        while True:
            payload = request(path, start=start, limit=100, **params)
            batch = payload.get("data", [])
            if not isinstance(batch, list):
                return batch
            records.extend(batch)
            pagination = payload.get("pagination") or {}
            total = int(pagination.get("totalItems", len(records)) or 0)
            if not batch or len(records) >= total:
                return records
            start += len(batch)

    environments = all_records("/agents", sort="name", order="asc")
    by_id = {env["id"]: env["name"] for env in environments}

    def select(query):
        if not query:
            return environments
        exact = [e for e in environments if e["id"] == query or e["name"].lower() == query.lower()]
        if exact:
            return exact
        matches = [e for e in environments if query.lower() in e["name"].lower()]
        if not matches:
            sys.exit(f"unknown environment '{query}'; known: {', '.join(sorted(by_id.values()))}")
        if len(matches) > 1:
            sys.exit(f"ambiguous environment '{query}': {', '.join(e['name'] for e in matches)}")
        return matches

    def select_online(query):
        chosen = select(query)
        offline = [env for env in chosen if env.get("status") != "online"]
        if query and offline:
            sys.exit(f"environment '{offline[0]['name']}' is {offline[0].get('status', 'offline')}")
        return [env for env in chosen if env.get("status") == "online"]

    flags = {a for a in sys.argv[1:] if a.startswith("--")}
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    cmd = (args[0] if args else "health").lower()
    arg = args[1] if len(args) > 1 else None
    count = int(args[2]) if len(args) > 2 else 10

    def container_name(item):
        names = item.get("names") or [item.get("name", "-")]
        return str(names[0]).lstrip("/")

    if cmd == "version":
        version = data("/version")
        print(json.dumps(version, indent=2, sort_keys=True))

    elif cmd == "spec":
        spec = request("/openapi.json")
        methods = {"get", "post", "put", "patch", "delete"}
        operations = sum(sum(method in methods for method in item) for item in spec.get("paths", {}).values())
        print(f"OpenAPI {spec.get('openapi', '?')}: {len(spec.get('paths', {}))} paths, {operations} operations")

    elif cmd == "environments":
        print(f"{'NAME':<18} {'ID':<38} {'STATUS':<9} {'MODE':<8} {'TRANSPORT':<10} LAST SEEN")
        for env in environments:
            mode = "edge" if env.get("isEdge") else "local"
            print(
                f"{env.get('name', '-'):<18} {env.get('id', '-'):<38} {env.get('status', '-'):<9} "
                f"{mode:<8} {str(env.get('edgeTransport', '-')):<10} {env.get('lastSeen', '-')}"
            )

    elif cmd == "containers":
        show_ports = "--ports" in flags
        port_header = f"{'PORTS':<22} " if show_ports else ""
        print(f"{'ENV':<18} {'NAME':<34} {'STATE':<12} {port_header}IMAGE")
        shown = 0
        for env in select_online(arg):
            items = all_records(f"/agents/{env['id']}/containers", sort="name", order="asc")
            for item in items:
                shown += 1
                ports = f"{format_ports(item)[:22]:<22} " if show_ports else ""
                print(
                    f"{env['name']:<18} {container_name(item)[:34]:<34} {item.get('state', '-'):<12} "
                    f"{ports}{item.get('image', '-')}"
                )
        print(f"\n{shown} containers")

    elif cmd == "inventory":
        inventory = []
        for env in environments:
            entry = {
                "name": env.get("name"),
                "id": env.get("id"),
                "status": env.get("status"),
                "mode": "edge" if env.get("isEdge") else "local",
                "containers": [],
            }
            if env.get("status") == "online":
                for item in all_records(f"/agents/{env['id']}/containers", sort="name", order="asc"):
                    entry["containers"].append(
                        {
                            "name": container_name(item),
                            "image": item.get("image"),
                            "state": item.get("state"),
                            "ports": format_ports(item),
                        }
                    )
            inventory.append(entry)
        if "--json" in flags:
            print(json.dumps(inventory, indent=2))
        else:
            for entry in inventory:
                print(f"## {entry['name']} ({entry['mode']}, {entry['status']}, {len(entry['containers'])} containers)")
                for c in entry["containers"]:
                    print(f"  {c['name']:<34} {c['state']:<9} {c['ports']:<22} {c['image']}")

    elif cmd == "projects":
        print(f"{'ENV':<18} {'PROJECT':<34} {'STATUS':<14} PATH")
        shown = 0
        for env in select_online(arg):
            items = all_records(f"/agents/{env['id']}/projects", sort="name", order="asc")
            for item in items:
                shown += 1
                print(
                    f"{env['name']:<18} {str(item.get('name', '-'))[:34]:<34} "
                    f"{str(item.get('status', '-')):<14} {item.get('path', item.get('projectPath', '-'))}"
                )
        print(f"\n{shown} projects")

    elif cmd == "updates":
        print(f"{'ENV':<18} {'IMAGES':>8} {'UPDATES':>9} {'DIGEST':>8} {'ERRORS':>7}")
        for env in select_online(arg):
            summary = data(f"/agents/{env['id']}/images/updates/summary")
            print(
                f"{env['name']:<18} {int(summary.get('totalImages', 0)):>8} "
                f"{int(summary.get('imagesWithUpdates', 0)):>9} {int(summary.get('digestUpdates', 0)):>8} "
                f"{int(summary.get('errorsCount', 0)):>7}"
            )

    elif cmd in ("security", "vulnerabilities"):
        print(f"{'ENV':<18} {'SCANNED':>9} {'IMAGES':>8} {'CRIT':>7} {'HIGH':>7} {'MED':>7} {'LOW':>7}")
        for env in select_online(arg):
            summary = data(f"/agents/{env['id']}/vulnerabilities/summary")
            levels = summary.get("summary") or {}
            print(
                f"{env['name']:<18} {int(summary.get('scannedImages', 0)):>9} {int(summary.get('totalImages', 0)):>8} "
                f"{int(levels.get('critical', 0)):>7} {int(levels.get('high', 0)):>7} "
                f"{int(levels.get('medium', 0)):>7} {int(levels.get('low', 0)):>7}"
            )

    elif cmd == "activities":
        print(f"{'ENV':<18} {'STATUS':<11} {'TYPE':<24} {'RESOURCE':<30} STARTED")
        for env in select_online(arg):
            items = data(
                f"/agents/{env['id']}/activities",
                start=0,
                limit=count,
                sort="startedAt",
                order="desc",
            )
            for item in items if isinstance(items, list) else []:
                print(
                    f"{env['name']:<18} {str(item.get('status', '-')):<11} {str(item.get('type', '-'))[:24]:<24} "
                    f"{str(item.get('resourceName', '-'))[:30]:<30} {item.get('startedAt', item.get('createdAt', '-'))}"
                )

    elif cmd == "events":
        print(f"{'ENV':<18} {'SEVERITY':<9} {'TYPE':<24} {'TITLE':<52} TIMESTAMP")
        if arg:
            chosen = select_online(arg)
            sources = [(env, f"/agents/{env['id']}/events") for env in chosen]
        else:
            sources = [(None, "/events")]
        for env, path in sources:
            items = data(path, start=0, limit=count, sort="timestamp", order="desc")
            for item in items if isinstance(items, list) else []:
                name = env["name"] if env else by_id.get(item.get("environmentId"), item.get("environmentId", "-"))
                print(
                    f"{name:<18} {str(item.get('severity', '-')):<9} {str(item.get('type', '-'))[:24]:<24} "
                    f"{str(item.get('title', '-'))[:52]:<52} {item.get('timestamp', '-')}"
                )

    elif cmd == "jobs":
        print(f"{'ENV':<18} {'JOB':<28} {'ENABLED':<8} {'LAST':<14} {'NEXT RUN':<26} ERROR")
        for env in select_online(arg):
            payload = request(f"/agents/{env['id']}/jobs")
            for item in payload.get("jobs", []):
                last = item.get("lastRun") or {}
                print(
                    f"{env['name']:<18} {str(item.get('id', '-'))[:28]:<28} {str(item.get('enabled', False)):<8} "
                    f"{str(last.get('status', '-')):<14} {str(item.get('nextRun', '-')):<26} "
                    f"{item.get('lastError', last.get('error', '')) or ''}"
                )

    elif cmd == "health":
        issues = []
        version = data("/version")
        if version.get("updateAvailable"):
            issues.append(f"VERSION: {version.get('currentVersion')} -> {version.get('newestVersion')} available")
        print(f"Arcane {version.get('currentVersion', '?')} (latest {version.get('newestVersion', '?')})")
        print(f"{'ENV':<18} {'STATUS':<9} {'RUN':>5} {'STOP':>5} {'UPDATES':>8} {'ERRORS':>7}")
        total_containers = 0
        for env in environments:
            if env.get("status") != "online":
                issues.append(f"ENVIRONMENT {env['name']}: {env.get('status', 'unknown')}")
                print(f"{env['name']:<18} {env.get('status', '-'):<9} {'-':>5} {'-':>5} {'-':>8} {'-':>7}")
                continue
            counts = data(f"/agents/{env['id']}/containers/counts")
            updates = data(f"/agents/{env['id']}/images/updates/summary")
            running = int(counts.get("runningContainers", 0))
            stopped = int(counts.get("stoppedContainers", 0))
            total_containers += int(counts.get("totalContainers", 0))
            update_count = int(updates.get("imagesWithUpdates", 0))
            errors = int(updates.get("errorsCount", 0))
            if errors:
                issues.append(f"UPDATES {env['name']}: {errors} check errors")
            print(
                f"{env['name']:<18} {env.get('status', '-'):<9} {running:>5} {stopped:>5} "
                f"{update_count:>8} {errors:>7}"
            )
        if issues:
            print("\nATTENTION:")
            print("\n".join(f"- {item}" for item in issues))
            sys.exit(1)
        print(f"\nOK: {len(environments)} environments online, {total_containers} containers, no update-check errors")

    else:
        sys.exit(
            "usage: arcane.py health|version|spec|environments|containers [env] [--ports]|"
            "inventory [--json]|projects [env]|updates [env]|security [env]|"
            "activities [env] [limit]|events [env] [limit]|jobs [env]"
        )


if __name__ == "__main__":
    main()
