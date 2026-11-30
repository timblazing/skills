#!/usr/bin/env python3
"""Read-only Beszel/PocketBase helper. BESZEL_* credentials come from the process env (Infisical)."""

import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request

TIMEOUT = 15


def load_env():
    """Credentials come from the process env, filled from the shared store: `infisical run --env=prod -- ...`."""
    return {k: v for k, v in os.environ.items() if v}


def human_bytes(value):
    value = float(value or 0)
    for unit in ("B", "KiB", "MiB", "GiB", "TiB", "PiB"):
        if abs(value) < 1024 or unit == "PiB":
            return f"{value:.1f} {unit}"
        value /= 1024


def gb(value):
    return f"{float(value or 0):.2f} GiB"


def pct(used, total):
    return 100 * float(used or 0) / float(total or 1)


def main():
    env = load_env()
    base = (env.get("BESZEL_URL") or "").rstrip("/")
    # proj's Connections store the account as BESZEL_EMAIL (a Beszel user); BESZEL_USERNAME (a superuser) also works.
    user = env.get("BESZEL_USERNAME") or env.get("BESZEL_EMAIL")
    password = env.get("BESZEL_PASSWORD")
    if not base or not user or not password:
        sys.exit("BESZEL_URL, BESZEL_EMAIL (or BESZEL_USERNAME) and BESZEL_PASSWORD must be set; run under `infisical run --env=prod --` from a proj checkout")

    def sign_in(collection):
        request = urllib.request.Request(
            base + f"/api/collections/{collection}/auth-with-password",
            data=json.dumps({"identity": user, "password": password}).encode(),
            headers={"Content-Type": "application/json"},
        )
        with urllib.request.urlopen(request, timeout=TIMEOUT) as response:
            return json.load(response)["token"]

    token = None
    for collection in ("_superusers", "users"):
        try:
            token = sign_in(collection)
            break
        except urllib.error.HTTPError as exc:
            if exc.code != 400 or collection == "users":
                sys.exit(f"Beszel authentication failed: {exc}")
        except (urllib.error.URLError, KeyError, json.JSONDecodeError) as exc:
            sys.exit(f"Beszel authentication failed: {exc}")

    def get(path, **params):
        url = base + path
        if params:
            url += "?" + urllib.parse.urlencode(params)
        request = urllib.request.Request(url, headers={"Authorization": "Bearer " + token})
        try:
            with urllib.request.urlopen(request, timeout=TIMEOUT) as response:
                return json.load(response)
        except (urllib.error.URLError, urllib.error.HTTPError, json.JSONDecodeError) as exc:
            sys.exit(f"Beszel request failed for {path}: {exc}")

    def records(collection, *, sort=None, filter=None, per_page=200):
        page = 1
        items = []
        while True:
            params = {"page": page, "perPage": per_page}
            if sort:
                params["sort"] = sort
            if filter:
                params["filter"] = filter
            data = get(f"/api/collections/{collection}/records", **params)
            items.extend(data.get("items", []))
            if page >= data.get("totalPages", 1):
                return items
            page += 1

    systems = records("systems", sort="name")
    by_id = {system["id"]: system["name"] for system in systems}

    def selected_systems(query):
        if not query:
            return systems
        exact = [s for s in systems if s["name"].lower() == query.lower()]
        if exact:
            return exact
        matches = [s for s in systems if query.lower() in s["name"].lower()]
        if not matches:
            sys.exit(f"unknown system '{query}'; known: {', '.join(sorted(by_id.values()))}")
        if len(matches) > 1:
            sys.exit(f"ambiguous system '{query}': {', '.join(s['name'] for s in matches)}")
        return matches

    def latest_stats(system_id):
        data = get(
            "/api/collections/system_stats/records",
            perPage=1,
            sort="-created",
            filter=f"system='{system_id}'",
        )
        return data.get("items", [None])[0] if data.get("items") else None

    cmd = (sys.argv[1] if len(sys.argv) > 1 else "systems").lower()
    arg = sys.argv[2] if len(sys.argv) > 2 else None

    if cmd == "systems":
        print(f"{'NAME':<15} {'HOST':<18} {'STATUS':<7} {'CPU%':>7} {'MEM%':>7} {'DISK%':>7} {'AGENT':>8}")
        for item in systems:
            info = item.get("info") or {}
            print(
                f"{item['name']:<15} {item.get('host', '-'):<18} {str(item.get('status', '?')):<7} "
                f"{float(info.get('cpu', 0)):>7.2f} {float(info.get('mp', 0)):>7.2f} "
                f"{float(info.get('dp', 0)):>7.2f} {str(info.get('v', '-')):>8}"
            )

    elif cmd == "stats":
        if not arg:
            sys.exit("usage: beszel.py stats <system_name>")
        system = selected_systems(arg)[0]
        item = latest_stats(system["id"])
        if not item:
            sys.exit(f"no stats for '{system['name']}'")
        print(json.dumps(item.get("stats") or {}, indent=2, sort_keys=True))

    elif cmd == "details":
        chosen_ids = {s["id"] for s in selected_systems(arg)}
        items = [item for item in records("system_details") if item.get("system") in chosen_ids]
        items.sort(key=lambda item: by_id.get(item.get("system"), ""))
        print(f"{'HOST':<15} {'OS':<34} {'KERNEL':<28} {'ARCH':<8} {'C/T':>7} {'RAM':>10}  CPU")
        for item in items:
            print(
                f"{by_id.get(item.get('system'), item.get('system', '-')):<15} {str(item.get('os_name', '-'))[:34]:<34} "
                f"{str(item.get('kernel', '-'))[:28]:<28} {str(item.get('arch', '-')):<8} "
                f"{str(item.get('cores', '?')) + '/' + str(item.get('threads', '?')):>7} "
                f"{human_bytes(item.get('memory', 0)):>10}  {item.get('cpu', '-')}"
            )

    elif cmd == "containers":
        chosen = selected_systems(arg)
        chosen_ids = {s["id"] for s in chosen}
        items = [item for item in records("containers", sort="system,name") if item.get("system") in chosen_ids]
        print(f"{'HOST':<15} {'CONTAINER':<32} {'CPU%':>7} {'MEM':>11} {'HEALTH':>8} STATUS")
        for item in items:
            print(
                f"{by_id.get(item.get('system'), item.get('system', '-')):<15} {item.get('name', '-')[:32]:<32} "
                f"{float(item.get('cpu', 0)):>7.2f} {float(item.get('memory', 0)):>8.1f} MB "
                f"{str(item.get('health', '-')):>8} {item.get('status', '-')}"
            )
        print(f"\n{len(items)} containers")

    elif cmd == "services":
        items = records("systemd_services", sort="system,name")
        print(f"{'SERVICE':<36} {'HOST':<15} {'STATE':<10} {'SUB':<14} {'CPU%':>7} {'MEM':>11}")
        shown = 0
        for item in items:
            host = by_id.get(item.get("system"), item.get("system", "-"))
            if arg and arg.lower() not in host.lower() and arg.lower() not in item.get("name", "").lower():
                continue
            shown += 1
            print(
                f"{item.get('name', '-')[:36]:<36} {host:<15} {str(item.get('state', '?')):<10} "
                f"{str(item.get('sub', '')):<14} {float(item.get('cpu', 0)):>7.2f} "
                f"{human_bytes(item.get('memory', 0)):>11}"
            )
        print(f"\n{shown} shown / {len(items)} total services")

    elif cmd == "disks":
        print(f"{'HOST':<15} {'FILESYSTEM':<22} {'USED':>12} {'TOTAL':>12} {'USE%':>7}")
        for system in selected_systems(arg):
            item = latest_stats(system["id"])
            if not item:
                continue
            stats = item.get("stats") or {}
            print(
                f"{system['name']:<15} {'root':<22} {gb(stats.get('du')):>12} "
                f"{gb(stats.get('d')):>12} {float(stats.get('dp', 0)):>6.2f}%"
            )
            for name, fs in sorted((stats.get("efs") or {}).items()):
                print(
                    f"{system['name']:<15} {name[:22]:<22} {gb(fs.get('du')):>12} "
                    f"{gb(fs.get('d')):>12} {pct(fs.get('du'), fs.get('d')):>6.2f}%"
                )

    elif cmd == "smart":
        chosen_ids = {s["id"] for s in selected_systems(arg)}
        items = [item for item in records("smart_devices", sort="system,name") if item.get("system") in chosen_ids]
        print(f"{'HOST':<15} {'DEVICE':<13} {'MODEL':<32} {'STATE':<9} {'TEMP':>6} {'SIZE':>10} {'HOURS':>8} DETAILS")
        important = {
            "CriticalWarning", "AvailableSpare", "PercentageUsed", "UnsafeShutdowns",
            "MediaErrors", "NumErrLogEntries", "Reallocated_Sector_Ct",
            "Current_Pending_Sector", "Offline_Uncorrectable", "Reported_Uncorrect",
            "Uncorrectable_Error_Cnt", "Command_Timeout", "CRC_Error_Count",
            "UDMA_CRC_Error_Count",
        }
        for item in items:
            details = []
            for attr in item.get("attributes") or []:
                if attr.get("n") in important:
                    details.append(f"{attr['n']}={attr.get('rv', attr.get('rs', '-'))}")
            temp = f"{item.get('temp')}C" if item.get("temp") not in (None, 0) else "-"
            print(
                f"{by_id.get(item.get('system'), item.get('system', '-')):<15} {item.get('name', '-'):<13} "
                f"{item.get('model', '-')[:32]:<32} {item.get('state', '-'):<9} {temp:>6} "
                f"{human_bytes(item.get('capacity', 0)):>10} {int(item.get('hours', 0)):>8} "
                + (", ".join(details) if details else "-")
            )
        print(f"\n{len(items)} SMART devices")

    elif cmd == "zfs":
        chosen_ids = {s["id"] for s in selected_systems(arg)}
        items = [item for item in records("zfs_pools", sort="system,name") if item.get("system") in chosen_ids]
        print(f"{'HOST':<15} {'POOL':<18} {'HEALTH':<10} {'USED':>11} {'SIZE':>11} {'USE%':>7} {'SCRUB':<10} ERRORS")
        for item in items:
            errors = int((item.get("scrub") or {}).get("errors", 0) or 0)
            for vdev in item.get("vdevs") or []:
                errors += sum(int(vdev.get(key, 0) or 0) for key in ("readErrs", "writeErrs", "checksumErrs"))
            print(
                f"{by_id.get(item.get('system'), item.get('system', '-')):<15} {item.get('name', '-'):<18} "
                f"{item.get('health', '-'):<10} {human_bytes(item.get('alloc', 0)):>11} "
                f"{human_bytes(item.get('size', 0)):>11} {pct(item.get('alloc'), item.get('size')):>6.2f}% "
                f"{str((item.get('scrub') or {}).get('state', '-')):<10} {errors}"
            )
        print(f"\n{len(items)} ZFS pools")

    elif cmd == "health":
        issues = []
        for system in systems:
            if system.get("status") != "up":
                issues.append(f"SYSTEM {system['name']}: {system.get('status', 'unknown')}")
            disk_pct = float((system.get("info") or {}).get("dp", 0) or 0)
            if disk_pct >= 90:
                issues.append(f"DISK {system['name']}: root at {disk_pct:.1f}%")
            item = latest_stats(system["id"])
            for name, fs in (((item or {}).get("stats") or {}).get("efs") or {}).items():
                use_pct = pct(fs.get("du"), fs.get("d"))
                if use_pct >= 90:
                    issues.append(f"DISK {system['name']}:{name}: {use_pct:.1f}%")
        smart_bad_names = {
            "CriticalWarning", "MediaErrors", "Reallocated_Sector_Ct",
            "Current_Pending_Sector", "Offline_Uncorrectable", "Reported_Uncorrect",
            "Uncorrectable_Error_Cnt",
        }
        for item in records("smart_devices"):
            label = f"{by_id.get(item.get('system'), item.get('system'))} {item.get('name')}"
            if str(item.get("state", "")).upper() != "PASSED":
                issues.append(f"SMART {label}: {item.get('state')}")
            for attr in item.get("attributes") or []:
                raw = attr.get("rv", 0)
                if attr.get("n") in smart_bad_names and isinstance(raw, (int, float)) and raw > 0:
                    issues.append(f"SMART {label}: {attr['n']}={raw}")
        for item in records("zfs_pools"):
            pool_label = f"{by_id.get(item.get('system'), item.get('system'))}/{item.get('name')}"
            if str(item.get("health", "")).upper() != "ONLINE":
                issues.append(f"ZFS {pool_label}: {item.get('health')}")
            use_pct = pct(item.get("alloc"), item.get("size"))
            if use_pct >= 90:
                issues.append(f"ZFS {pool_label}: {use_pct:.1f}% full")
            scrub_errors = int((item.get("scrub") or {}).get("errors", 0) or 0)
            if scrub_errors:
                issues.append(f"ZFS {pool_label}: scrub reports {scrub_errors} errors")
            for vdev in item.get("vdevs") or []:
                errors = sum(int(vdev.get(key, 0) or 0) for key in ("readErrs", "writeErrs", "checksumErrs"))
                if errors:
                    issues.append(f"ZFS {pool_label} vdev {vdev.get('name')}: {errors} I/O/checksum errors")
        if issues:
            print("\n".join(issues))
            sys.exit(1)
        print(f"OK: {len(systems)} systems up; filesystems under 90%; SMART and ZFS report healthy")

    else:
        sys.exit("usage: beszel.py systems|details [host]|stats <host>|containers [host]|services [filter]|disks [host]|smart [host]|zfs [host]|health")


if __name__ == "__main__":
    main()
