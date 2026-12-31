"""Compare the running version with the latest release published on GitHub.

The fallback of the eztuf auto-update: when its server cannot be reached, the GitHub release page still says whether a newer version exists,
and gives the user a page to download it from by hand.
"""

from __future__ import annotations

import json
import re
import urllib.request
from typing import Any

from flash_excel._version import __version__

LATEST_RELEASE_API = "https://api.github.com/repos/neuraaak/Flash-Excel/releases/latest"
LATEST_RELEASE_PAGE = "https://github.com/neuraaak/Flash-Excel/releases/latest"
_TIMEOUT_S = 5
_VERSION_RE = re.compile(r"^v?(\d+(?:\.\d+)*)")


def parse_version(text: str) -> tuple[int, ...] | None:
    """Read the numeric part of a version or tag, e.g. ``v1.7.0`` -> (1, 7, 0).

    A suffix such as ``-rc1`` or ``.dev3`` is ignored. Returns None for text
    that does not start with a number.
    """
    match = _VERSION_RE.match(text.strip())
    if match is None:
        return None
    parts = [int(p) for p in match.group(1).split(".")]
    # 1.7 and 1.7.0 are the same release.
    while len(parts) > 1 and parts[-1] == 0:
        parts.pop()
    return tuple(parts)


def is_newer(candidate: str, current: str) -> bool:
    """True when ``candidate`` is a strictly higher version than ``current``."""
    new, old = parse_version(candidate), parse_version(current)
    return new is not None and old is not None and new > old


def _request(url: str, method: str = "GET") -> urllib.request.Request:
    return urllib.request.Request(  # noqa: S310 - fixed https URLs
        url,
        method=method,
        headers={
            "Accept": "application/vnd.github+json",
            "User-Agent": f"Flash-Excel/{__version__}",
        },
    )


def _release_from_api(timeout: float) -> tuple[str, str]:
    with urllib.request.urlopen(_request(LATEST_RELEASE_API), timeout=timeout) as reply:  # noqa: S310  # nosec B310
        payload = json.load(reply)
    return str(payload["tag_name"]), str(payload["html_url"])


def _release_from_page(timeout: float) -> tuple[str, str]:
    """Read the tag in the address that the "latest release" page leads to."""
    request = _request(LATEST_RELEASE_PAGE, "HEAD")
    with urllib.request.urlopen(request, timeout=timeout) as reply:  # noqa: S310  # nosec B310
        url = reply.geturl()
    return url.rpartition("/")[2], url


def fetch_latest_release(timeout: float = _TIMEOUT_S) -> dict[str, Any]:
    """Ask GitHub for the latest published release.

    The API comes first, then the public release page: a proxy can block the
    API alone, and its limit of 60 calls an hour is shared by everyone behind
    the same address. Both name a published release, whose installer exists.

    Returns ``{"version", "url"}``: the tag without its leading ``v``, and the
    release page. Raises on a network, HTTP or format error.
    """
    try:
        tag, url = _release_from_api(timeout)
    except Exception as exc:  # noqa: BLE001 - whatever the reason, the page may answer
        try:
            tag, url = _release_from_page(timeout)
        except Exception:  # noqa: BLE001 - the first error says more
            raise exc from None
    if parse_version(tag) is None:
        raise ValueError(f"unexpected release tag: {tag!r}")
    return {"version": tag.removeprefix("v"), "url": url}


def check_latest_release(current: str = __version__) -> dict[str, Any]:
    """Compare ``current`` with the latest GitHub release; never raises.

    Returns ``{"newer": bool, "version": str | None, "url": str | None,
    "error": str | None}``.
    """
    try:
        latest = fetch_latest_release()
    except Exception as exc:  # noqa: BLE001 - offline is not an error worth raising
        return {"newer": False, "version": None, "url": None, "error": str(exc)}
    return {
        "newer": is_newer(latest["version"], current),
        "version": latest["version"],
        "url": latest["url"],
        "error": None,
    }


__all__ = [
    "LATEST_RELEASE_API",
    "LATEST_RELEASE_PAGE",
    "check_latest_release",
    "fetch_latest_release",
    "is_newer",
    "parse_version",
]
