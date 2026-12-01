---
name: cliproxy-image
description: Create original images, icons, logos, and illustrations. Choose editable SVG for simple graphics or generate detailed raster artwork through CLIProxyAPI.
---

# Create an image

Use the format, style, or tool the user names. For an open-ended request,
choose by the kind of artwork:

- **SVG** for simple icons, logos, line art, and diagrams. Draw the SVG
  directly, using the project's icon system when it has one. If the user
  needs a PNG of a simple vector design, render the SVG to PNG locally.
- **Generated raster** for photos, realistic mockups, textured artwork,
  and detailed illustrations. Use the CLIProxyAPI script below when the
  host has gateway image access.

When either approach fits, choose based on the intended use. Ask one short
question about style or format only if the answer would materially change
the result and the intended use gives no clear default.

## Generate a raster image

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
