"""The translations match one another, and cover the keys the interface uses."""

import re

import pytest

from .locales import LOCALES_DIR, WEB_JS, load_translations

_ENGLISH = load_translations("en")
_TRANSLATED = sorted(p.stem for p in LOCALES_DIR.glob("*.json") if p.stem != "en")


def _parameters(message: str) -> set[str]:
    return set(re.findall(r"\{(\w+)\}", message))


def test_the_offered_languages_are_the_translated_ones():
    source = (WEB_JS / "i18n" / "languages.js").read_text(encoding="utf-8")
    offered = re.findall(r"\{ code: '([^']+)'", source)
    assert sorted(offered) == sorted(["en", *_TRANSLATED])


@pytest.mark.parametrize("locale", _TRANSLATED)
def test_a_translation_has_the_same_keys_and_parameters_as_english(locale):
    messages = load_translations(locale)
    assert messages.keys() == _ENGLISH.keys()
    for key, message in messages.items():
        assert message.strip(), key
        assert _parameters(message) == _parameters(_ENGLISH[key]), key


def test_every_key_written_in_the_code_exists():
    sources = [WEB_JS.parent / "index.html", *WEB_JS.rglob("*.js")]
    used = {
        key
        for path in sources
        if "vendor" not in path.parts
        # A key that ends with "_" or "." is completed when the page runs.
        for key in re.findall(
            r"\bt\(\s*'([\w.]+\w)'(?!\s*\+)", path.read_text(encoding="utf-8")
        )
    }
    assert len(used) > 200
    assert not {key for key in used if key not in _ENGLISH and key[-1] not in "_."}
