from datetime import date, datetime

import polars as pl
import pytest

from flash_excel.core.steps.cast import cast_types


def test_cast_types_int_and_bool():
    df = pl.DataFrame({"amount": ["100", "200"], "active": [1, 0]})
    out = cast_types(df, casts={"amount": "int", "active": "bool"})
    assert out["amount"].to_list() == [100, 200]
    assert out.schema["amount"] == pl.Int64
    assert out["active"].to_list() == [True, False]


def test_cast_types_empty_casts_returns_unchanged():
    df = pl.DataFrame({"a": [1]})
    out = cast_types(df, casts={})
    assert out.equals(df)


def test_cast_types_unknown_column_raises():
    df = pl.DataFrame({"a": [1]})
    with pytest.raises(pl.exceptions.ColumnNotFoundError):
        cast_types(df, casts={"missing": "int"})


def test_cast_types_unknown_type_name_raises():
    df = pl.DataFrame({"a": ["1"]})
    with pytest.raises(KeyError):
        cast_types(df, casts={"a": "not_a_type"})


def test_cast_text_to_date_and_datetime():
    df = pl.DataFrame({"day": ["2024-03-05", None], "at": ["2024-03-05T10:00:00"] * 2})
    out = cast_types(df, casts={"day": "date", "at": "datetime"})
    assert out["day"].to_list() == [date(2024, 3, 5), None]
    assert out["at"].to_list() == [datetime(2024, 3, 5, 10)] * 2


def test_cast_dates_that_are_already_typed():
    df = pl.DataFrame({"at": [datetime(2024, 3, 5, 10)]})
    assert cast_types(df, casts={"at": "date"})["at"].to_list() == [date(2024, 3, 5)]


def test_cast_text_in_another_date_form_is_refused():
    df = pl.DataFrame({"day": ["05/03/2024"]})
    with pytest.raises(pl.exceptions.InvalidOperationError, match="05/03/2024"):
        cast_types(df, casts={"day": "date"})
