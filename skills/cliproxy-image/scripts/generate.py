import argparse
import base64
import http.client
import json
import os
import tempfile
from pathlib import Path
from urllib.parse import urlsplit


def main():
    parser = argparse.ArgumentParser(description="Generate a PNG through CLIProxyAPI.")
    parser.add_argument("--size", choices=("1024x1024", "1536x1024", "1024x1536"))
    parser.add_argument("--quality", choices=("low", "medium", "high", "auto"))
    parser.add_argument("prompt")
    parser.add_argument("output", type=Path)
    args = parser.parse_args()

    if not args.prompt.strip():
        parser.error("prompt must contain text")
    output = args.output.absolute()
    if output.suffix.lower() != ".png" or not output.parent.is_dir():
        parser.error("choose a .png path in an existing directory")
    if output.exists() or output.is_symlink():
        parser.error("output already exists")

    config_path = Path.home() / ".config/cliproxy-image/config.json"
    try:
        with config_path.open(encoding="utf-8") as config_file:
            if os.fstat(config_file.fileno()).st_mode & 0o077:
                parser.exit(1, f"Restrict access to {config_path} with chmod 600.\n")
            config = json.load(config_file)
        base_url = config["base_url"]
        api_key = config["api_key"]
        if not isinstance(base_url, str) or not isinstance(api_key, str) or not api_key.strip():
            raise ValueError
        origin = urlsplit(base_url)
        if (
            origin.scheme != "https" or not origin.hostname or origin.username is not None
            or origin.path not in ("", "/") or origin.query or origin.fragment
        ):
            raise ValueError
        port = origin.port
    except (KeyError, OSError, TypeError, ValueError):
        parser.exit(1, f"Configure an HTTPS gateway origin and client key in {config_path}.\n")

    payload = {"model": "gpt-image-2", "prompt": args.prompt, "output_format": "png"}
    if args.size:
        payload["size"] = args.size
    if args.quality:
        payload["quality"] = args.quality

    connection = http.client.HTTPSConnection(origin.hostname, port, timeout=180)
    try:
        connection.request("POST", "/v1/images/generations", json.dumps(payload), {
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
        })
        response = connection.getresponse()
        if response.status != 200:
            parser.exit(1, f"CLIProxyAPI returned HTTP {response.status}.\n")
        image = base64.b64decode(json.load(response)["data"][0]["b64_json"], validate=True)
    except (KeyError, IndexError, TypeError, ValueError):
        parser.exit(1, "CLIProxyAPI returned an invalid image response.\n")
    except (OSError, http.client.HTTPException):
        parser.exit(1, "Could not complete the HTTPS request to CLIProxyAPI.\n")
    finally:
        connection.close()

    if not image.startswith(b"\x89PNG\r\n\x1a\n"):
        parser.exit(1, "CLIProxyAPI returned a non-PNG image.\n")
    try:
        with tempfile.NamedTemporaryFile(dir=output.parent) as staged:
            staged.write(image)
            staged.flush()
            os.link(staged.name, output)
    except OSError:
        parser.exit(1, f"Could not write {output}.\n")

    print(output)


if __name__ == "__main__":
    main()
