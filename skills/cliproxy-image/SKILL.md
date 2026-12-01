---
name: cliproxy-image
description: Generate an image from a text prompt using CLIProxyAPI and save it as a PNG. Use when the user asks to generate an image and the host has CLIProxyAPI image access.
---

# Generate an image through CLIProxyAPI

Run the script bundled with this skill. Pass the prompt and the intended
output path as single arguments and use an existing directory.

```sh
python3 /path/to/cliproxy-image/scripts/generate.py -- "A red kite over a green field" ./kite.png
```

The script prints the absolute PNG path on success. Link to it in the reply
or use it at the requested destination. Request landscape with
`--size 1536x1024` or portrait with `--size 1024x1536`. Use
`--quality low` for a draft.

Both Claude and Codex can call this script. CLIProxyAPI's Images API serves
the request through the gateway's Codex account using `gpt-image-2`.

Each host uses `~/.config/cliproxy-image/config.json` with mode `0600`
and the keys `base_url` (the gateway's HTTPS origin) and `api_key`
(a CLIProxyAPI client key). The CLI reads this file itself. If the gateway
reports an HTTP error, report the status and check the host's connection or
gateway access before retrying. Keep the config private.
