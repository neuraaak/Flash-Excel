"""GitHub release check: version comparison and failure handling."""

import io
import json

import pytest

from flash_excel.ui import release_check
from flash_excel.ui.release_check import check_latest_release, is_newer, parse_version


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        ("1.6.1", (1, 6, 1)),
        ("v1.7.0", (1, 7)),
        ("1.7", (1, 7)),
        ("v2.0.0-rc1", (2,)),
        ("1.6.2.dev3", (1, 6, 2)),
        ("latest", None),
        ("", None),
    ],
)
def test_parse_version(text, expected):
    assert parse_version(text) == expected


@pytest.mark.parametrize(
    ("candidate", "current", "expected"),
    [
        ("1.7.0", "1.6.1", True),
        ("v1.6.10", "1.6.9", True),  # numeric, not alphabetical
        ("1.6.1", "1.6.1", False),
        ("v1.6", "1.6.0", False),
        ("1.6.0", "1.6.1", False),  # a dev build ahead of the last release
        ("nightly", "1.6.1", False),
    ],
)
def test_is_newer(candidate, current, expected):
    assert is_newer(candidate, current) is expected


def _answer(monkeypatch, payload):
    def fake_urlopen(request, timeout):
        assert request.full_url == release_check.LATEST_RELEASE_API
        assert timeout > 0
        return io.BytesIO(json.dumps(payload).encode())

    monkeypatch.setattr(release_check.urllib.request, "urlopen", fake_urlopen)


def test_a_newer_release_is_reported_with_its_page(monkeypatch):
    _answer(
        monkeypatch,
        {
            "tag_name": "v1.7.0",
            "html_url": "https://github.com/neuraaak/Flash-Excel/releases/tag/v1.7.0",
        },
    )
    result = check_latest_release("1.6.1")
    assert result == {
        "newer": True,
        "version": "1.7.0",
        "url": "https://github.com/neuraaak/Flash-Excel/releases/tag/v1.7.0",
        "error": None,
    }


def test_the_current_release_is_not_newer(monkeypatch):
    _answer(
        monkeypatch, {"tag_name": "v1.6.1", "html_url": "https://example.invalid/r"}
    )
    assert check_latest_release("1.6.1")["newer"] is False


def test_an_unexpected_tag_is_an_error(monkeypatch):
    _answer(
        monkeypatch, {"tag_name": "nightly", "html_url": "https://example.invalid/r"}
    )
    result = check_latest_release("1.6.1")
    assert result["newer"] is False
    assert "nightly" in result["error"]


def test_offline_is_reported_not_raised(monkeypatch):
    def offline(*_args, **_kwargs):
        raise OSError("network unreachable")

    monkeypatch.setattr(release_check.urllib.request, "urlopen", offline)
    result = check_latest_release("1.6.1")
    assert result == {
        "newer": False,
        "version": None,
        "url": None,
        "error": "network unreachable",
    }


def test_the_release_page_answers_when_the_api_does_not(monkeypatch):
    page = "https://github.com/neuraaak/Flash-Excel/releases/tag/v1.7.0"

    class Reply(io.BytesIO):
        def geturl(self):
            return page

    def fake_urlopen(request, timeout):
        assert timeout > 0
        if request.full_url == release_check.LATEST_RELEASE_API:
            raise OSError("rate limit exceeded")
        assert request.full_url == release_check.LATEST_RELEASE_PAGE
        return Reply()

    monkeypatch.setattr(release_check.urllib.request, "urlopen", fake_urlopen)
    assert check_latest_release("1.6.1") == {
        "newer": True,
        "version": "1.7.0",
        "url": page,
        "error": None,
    }
