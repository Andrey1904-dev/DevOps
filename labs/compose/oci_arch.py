"""Read the native Debian architecture of the image that supplies BusyBox."""
from subprocess import check_output


def architecture():
    value = check_output(["dpkg", "--print-architecture"], text=True).strip()
    if value not in ("amd64", "arm64"):
        raise ValueError(f"Unsupported image architecture: {value}")
    return value
