from pathlib import Path

import polars as pl
import pytest

from flash_excel.io.loader import (
    detect_separator,
    read_csv,
    read_excel,
    read_schema,
)
from flash_excel.io.writer import write_excel


@pytest.fixture
def csv_file(tmp_path: Path) -> Path:
    path = tmp_path / "data.csv"
    path.write_text("nom;age\nAlice;30\nBob;25\nAlice;30\n", encoding="utf-8")
    return path


@pytest.fixture
def xlsx_file(tmp_path: Path) -> Path:
    path = tmp_path / "data.xlsx"
    df = pl.DataFrame({"nom": ["Alice", "Bob", "Alice"], "age": [30, 25, 30]})
    write_excel(df, path)
    return path


def test_read_csv_parses_semicolon_separated_file(csv_file):
    df = read_csv(csv_file, separator=";")
    assert df.columns == ["nom", "age"]
    assert df.shape == (3, 2)


def test_read_schema_csv_returns_dtype_mapping(csv_file):
    schema = read_schema(csv_file, separator=";")
    assert "nom" in schema
    assert "age" in schema


def test_read_csv_missing_file_raises():
    with pytest.raises(FileNotFoundError):
        read_csv(Path("does/not/exist.csv"))


def test_read_excel_returns_dataframe(xlsx_file):
    df = read_excel(xlsx_file)
    assert df.columns == ["nom", "age"]
    assert df.shape == (3, 2)


def test_read_schema_excel_returns_dtype_mapping(xlsx_file):
    schema = read_schema(xlsx_file)
    assert "nom" in schema
    assert "age" in schema


def test_read_csv_infers_schema_over_every_row(tmp_path: Path):
    path = tmp_path / "late_text.csv"
    rows = ["code", *["12345"] * 120, "2A 123"]
    path.write_text("\n".join(rows) + "\n", encoding="utf-8")
    df = read_csv(path, separator=";")
    assert df.shape == (121, 1)
    assert df["code"].to_list()[-1] == "2A 123"


@pytest.mark.parametrize(
    "content, expected",
    [
        ("nom;age\nAlice;30\n", ";"),
        ("name,age\nAlice,30\n", ","),
        ("name\tage\nAlice\t30\n", "\t"),
        ('name,note\nAlice,"a;b"\n', ","),
    ],
)
def test_detect_separator_reads_the_real_delimiter(tmp_path: Path, content, expected):
    path = tmp_path / "s.csv"
    path.write_text(content, encoding="utf-8")
    assert detect_separator(path) == expected


def test_detect_separator_falls_back_on_a_single_column_file(tmp_path: Path):
    path = tmp_path / "one.csv"
    path.write_text("name\nAlice\nBob\n", encoding="utf-8")
    assert detect_separator(path) == ";"


def test_read_csv_with_a_detected_comma_separator(tmp_path: Path):
    path = tmp_path / "comma.csv"
    path.write_text("name,age\nAlice,30\nBob,41\n", encoding="utf-8")
    df = read_csv(path, detect_separator(path))
    assert df.columns == ["name", "age"]
    assert df.shape == (2, 2)


@pytest.fixture
def three_sheet_xlsx(tmp_path: Path) -> Path:
    import xlsxwriter

    path = tmp_path / "sheets.xlsx"
    with xlsxwriter.Workbook(path) as workbook:
        for index, name in enumerate(("first", "second", "third")):
            sheet = workbook.add_worksheet(name)
            sheet.write_row(0, 0, [f"col_{name}", "n"])
            sheet.write_row(1, 0, [name, index])
    return path


@pytest.mark.parametrize(
    ("sheet", "expected"), [(0, "first"), (1, "second"), (2, "third")]
)
def test_read_excel_sheet_index_is_zero_based(three_sheet_xlsx, sheet, expected):
    df = read_excel(three_sheet_xlsx, sheet=sheet)
    assert df.columns == [f"col_{expected}", "n"]
    assert df[f"col_{expected}"].to_list() == [expected]


def test_read_excel_rejects_a_negative_sheet_index(three_sheet_xlsx):
    with pytest.raises(ValueError, match="Sheet index"):
        read_excel(three_sheet_xlsx, sheet=-1)


def test_read_schema_reads_the_first_sheet_only(three_sheet_xlsx, monkeypatch):
    calls: list[dict] = []
    original = pl.read_excel

    def spy(*args, **kwargs):
        calls.append(kwargs)
        return original(*args, **kwargs)

    monkeypatch.setattr(pl, "read_excel", spy)

    assert list(read_schema(three_sheet_xlsx)) == ["col_first", "n"]
    assert [call["sheet_id"] for call in calls] == [1]


def test_read_csv_n_rows_types_columns_from_the_sample(tmp_path: Path, monkeypatch):
    path = tmp_path / "sample.csv"
    path.write_text("code\n" + "".join(f"{n}\n" for n in range(150)), encoding="utf-8")
    calls: list[dict] = []
    original = pl.read_csv

    def spy(*args, **kwargs):
        calls.append(kwargs)
        return original(*args, **kwargs)

    monkeypatch.setattr(pl, "read_csv", spy)

    sample = read_csv(path, separator=";", n_rows=100)

    assert sample.height == 100
    assert sample["code"].dtype.is_integer()
    assert [(c["n_rows"], c["infer_schema_length"]) for c in calls] == [(100, 100)]


def test_read_csv_n_rows_survives_text_just_past_the_sample(tmp_path: Path):
    """Polars parses past n_rows: a contradicting value there must not fail."""
    path = tmp_path / "late_text.csv"
    path.write_text(
        "code\n" + "".join(f"{n}\n" for n in range(150)) + "ABC\n",
        encoding="utf-8",
    )

    sample = read_csv(path, separator=";", n_rows=100)

    assert sample.height == 100
    assert sample["code"].dtype == read_csv(path, separator=";")["code"].dtype


def test_read_excel_n_rows_caps_the_read(tmp_path: Path):
    path = tmp_path / "long.xlsx"
    write_excel(pl.DataFrame({"n": list(range(150))}), path)

    assert read_excel(path, n_rows=100)["n"].to_list() == list(range(100))
    assert read_excel(path).height == 150
