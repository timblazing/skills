#!/usr/bin/env python3
"""Tailscale admin API helper. Credentials come from the process env (Infisical, proj/prod).

TAILSCALE_API_KEY is an OAuth client secret (tskey-client-...) used with TAILSCALE_OAUTH_CLIENT_ID, or an API access
token. TAILSCALE_TAILNET defaults to "-", the credential's own tailnet. Reads run freely; every write needs --yes, and
the caller must have the owner's OK for that change first. Secrets and access tokens are never printed.
"""

import argparse
import difflib
import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request

API = "https://api.tailscale.com/api/v2"


def env(name, default=None):
    value = (os.environ.get(name) or "").strip()
    return value or default


def token():
    """Credentials come from the process env, filled from Infisical: `infisical run --env=prod -- ...`."""
    key = env("TAILSCALE_API_KEY")
    if not key:
        sys.exit("TAILSCALE_API_KEY must be set; run under `infisical run --env=prod --` from a proj checkout")
    if not key.startswith("tskey-client-"):
        return key, None
    client = env("TAILSCALE_OAUTH_CLIENT_ID")
    if not client:
        sys.exit("TAILSCALE_API_KEY is an OAuth client secret; TAILSCALE_OAUTH_CLIENT_ID must be set too")
    body = urllib.parse.urlencode({"client_id": client, "client_secret": key, "grant_type": "client_credentials"}).encode()
    try:
        with urllib.request.urlopen(urllib.request.Request(f"{API}/oauth/token", data=body), timeout=15) as r:
            data = json.load(r)
    except urllib.error.HTTPError as e:
        sys.exit(f"Tailscale OAuth token exchange failed: HTTP {e.code} (no credential printed)")
    return data["access_token"], data.get("scope", "")


TOKEN = None


def call(method, path, data=None, raw=None, headers=None, ok404=False):
    global TOKEN
    if TOKEN is None:
        TOKEN = token()
    h = {"Authorization": f"Bearer {TOKEN[0]}", "Accept": "application/json"}
    h.update(headers or {})
    body = None
    if raw is not None:
        body = raw.encode()
    elif data is not None:
        body = json.dumps(data).encode()
        h.setdefault("Content-Type", "application/json")
    url = API + path.replace("{tailnet}", urllib.parse.quote(env("TAILSCALE_TAILNET", "-")))
    try:
        with urllib.request.urlopen(urllib.request.Request(url, data=body, method=method, headers=h), timeout=30) as r:
            text = r.read().decode()
            return r.status, dict(r.headers), text
    except urllib.error.HTTPError as e:
        if ok404 and e.code == 404:
            return 404, {}, ""
        detail = e.read().decode()[:400]
        hint = " (the credential lacks the scope for this; see the skill's Access section)" if e.code == 403 else ""
        sys.exit(f"{method} {path}: HTTP {e.code}{hint}\n{detail}")


def get(path):
    return json.loads(call("GET", path)[2] or "null")


def need_yes(args, what):
    if not args.yes:
        sys.exit(f"Refusing to {what} without --yes. Get the owner's OK for this change first.")


def devices():
    return get("/tailnet/{tailnet}/devices?fields=all")["devices"]


def find(name):
    q = name.lower()
    ds = devices()
    exact = [d for d in ds if q in (d["name"].split(".")[0].lower(), d["hostname"].lower(), d["id"], d.get("nodeId", ""))]
    hits = exact or [d for d in ds if q in d["name"].lower() or q in d["hostname"].lower()]
    if len(hits) != 1:
        sys.exit(f"{len(hits)} devices match {name!r}: " + ", ".join(d["name"].split(".")[0] for d in hits))
    return hits[0]


def cmd_whoami(args):
    call("GET", "/tailnet/{tailnet}/devices?fields=default")
    scope = TOKEN[1]
    print(f"tailnet: {env('TAILSCALE_TAILNET', '-')} (credential's own when '-')")
    print(f"scopes: {scope if scope is not None else 'API access token (acts as its owner)'}")


def cmd_devices(args):
    rows = []
    for d in devices():
        if args.filter and args.filter.lower() not in (d["name"] + d["hostname"]).lower():
            continue
        state = "online" if d.get("connectedToControl") else f"offline since {(d.get('lastSeen') or '?')[:10]}"
        tags = ",".join(d.get("tags") or []) or d.get("user", "")
        rows.append((d["name"].split(".")[0], (d.get("addresses") or ["?"])[0], d.get("os", ""), state, tags, d["id"]))
    for r in sorted(rows):
        print("  ".join(str(c) for c in r))


def cmd_device(args):
    d = find(args.name)
    keep = ["id", "nodeId", "name", "hostname", "addresses", "os", "clientVersion", "user", "tags", "connectedToControl",
            "lastSeen", "created", "expires", "keyExpiryDisabled", "authorized", "advertisedRoutes", "enabledRoutes"]
    print(json.dumps({k: d.get(k) for k in keep}, indent=2))


def cmd_delete_device(args):
    d = find(args.name)
    print(f"device: {d['name']} ({d['id']}), {'online' if d.get('connectedToControl') else 'offline'}")
    need_yes(args, "delete this device")
    call("DELETE", f"/device/{d['id']}")
    print("deleted")


def cmd_keys(args):
    for k in get("/tailnet/{tailnet}/keys?all=true").get("keys", []):
        d = get(f"/tailnet/{{tailnet}}/keys/{k['id']}")
        print(f"{d['id']}  {d.get('keyType')}  {d.get('description') or '-'}  scopes={','.join(d.get('scopes') or []) or '-'}"
              f"  tags={','.join(d.get('tags') or []) or '-'}  expires={(d.get('expires') or 'never')[:10]}")


def live_policy():
    status, headers, text = call("GET", "/tailnet/{tailnet}/acl", headers={"Accept": "application/hujson"})
    return text, headers.get("ETag") or headers.get("Etag")


def cmd_policy_get(args):
    text, etag = live_policy()
    if args.out:
        with open(args.out, "w") as f:
            f.write(text)
        print(f"wrote {args.out} (ETag {etag})")
    else:
        print(text)


def cmd_policy_diff(args):
    """Plain JSON files are compared as parsed JSON (ignores formatting and key order); HuJSON files as text."""
    with open(args.file) as f:
        mine = f.read()
    try:
        ours = json.loads(mine)
        live = json.loads(call("GET", "/tailnet/{tailnet}/acl")[2])
        a = json.dumps(live, indent=2, sort_keys=True).splitlines()
        b = json.dumps(ours, indent=2, sort_keys=True).splitlines()
    except ValueError:
        a, b = live_policy()[0].strip().splitlines(), mine.strip().splitlines()
    diff = list(difflib.unified_diff(a, b, "live", args.file, lineterm=""))
    print("\n".join(diff) if diff else "no differences")


def cmd_policy_validate(args):
    with open(args.file) as f:
        body = f.read()
    _, _, text = call("POST", "/tailnet/{tailnet}/acl/validate", raw=body, headers={"Content-Type": "application/hujson"})
    result = json.loads(text or "{}")
    if result.get("message") or result.get("data"):
        sys.exit(json.dumps(result, indent=2))
    print("valid; its tests pass")


def cmd_policy_apply(args):
    with open(args.file) as f:
        body = f.read()
    cmd_policy_validate(args)
    _, etag = live_policy()
    print(f"live policy ETag {etag}")
    need_yes(args, "replace the tailnet policy")
    call("POST", "/tailnet/{tailnet}/acl", raw=body, headers={"Content-Type": "application/hujson", "If-Match": etag})
    print("applied")


def cmd_dns(args):
    for name, path in [("nameservers", "/tailnet/{tailnet}/dns/nameservers"), ("preferences", "/tailnet/{tailnet}/dns/preferences"),
                       ("search paths", "/tailnet/{tailnet}/dns/searchpaths"), ("split DNS", "/tailnet/{tailnet}/dns/split-dns")]:
        status, _, text = call("GET", path, ok404=True)
        print(f"{name}: {text.strip() if status == 200 else 'not available'}")


def cmd_api(args):
    if args.method != "GET":
        need_yes(args, f"send {args.method} {args.path}")
    data = json.loads(args.data) if args.data else None
    status, _, text = call(args.method, args.path, data=data)
    try:
        print(json.dumps(json.loads(text), indent=2))
    except ValueError:
        print(text or f"HTTP {status}")


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest="cmd", required=True)
    sub.add_parser("whoami", help="check the credential and show its scopes").set_defaults(fn=cmd_whoami)
    s = sub.add_parser("devices", help="list devices")
    s.add_argument("filter", nargs="?")
    s.set_defaults(fn=cmd_devices)
    s = sub.add_parser("device", help="one device's details")
    s.add_argument("name")
    s.set_defaults(fn=cmd_device)
    s = sub.add_parser("delete-device", help="remove a device from the tailnet (write)")
    s.add_argument("name")
    s.add_argument("--yes", action="store_true")
    s.set_defaults(fn=cmd_delete_device)
    sub.add_parser("keys", help="auth keys, OAuth clients and federated identities").set_defaults(fn=cmd_keys)
    s = sub.add_parser("policy-get", help="print the live tailnet policy (HuJSON)")
    s.add_argument("--out")
    s.set_defaults(fn=cmd_policy_get)
    s = sub.add_parser("policy-diff", help="text diff of the live policy against a file")
    s.add_argument("file")
    s.set_defaults(fn=cmd_policy_diff)
    s = sub.add_parser("policy-validate", help="validate a policy file and run its tests")
    s.add_argument("file")
    s.set_defaults(fn=cmd_policy_validate)
    s = sub.add_parser("policy-apply", help="validate, then replace the live policy, guarded by its ETag (write)")
    s.add_argument("file")
    s.add_argument("--yes", action="store_true")
    s.set_defaults(fn=cmd_policy_apply)
    sub.add_parser("dns", help="nameservers, MagicDNS, search paths, split DNS").set_defaults(fn=cmd_dns)
    s = sub.add_parser("api", help="any API v2 call; {tailnet} in the path is filled in (writes need --yes)")
    s.add_argument("method", choices=["GET", "POST", "PATCH", "PUT", "DELETE"])
    s.add_argument("path", help="e.g. /tailnet/{tailnet}/settings")
    s.add_argument("--data", help="JSON body")
    s.add_argument("--yes", action="store_true")
    s.set_defaults(fn=cmd_api)
    args = p.parse_args()
    args.fn(args)


if __name__ == "__main__":
    main()
