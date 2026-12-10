"""Back-end SQL validation: reconciliation, data integrity and report figures.
Runs the repo's .sql files against an in-memory SQLite copy of the data.
    python -m unittest discover -s tests/sql -v
"""
import json, re, sqlite3, unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SQL = ROOT / "sql"


def named_queries(path):
    """Split a .sql file into {name: query} using '-- name:' markers."""
    out, name, buf = {}, None, []
    for line in path.read_text(encoding="utf-8").splitlines():
        m = re.match(r"--\s*name:\s*(.+)", line)
        if m:
            if name: out[name] = "\n".join(buf)
            name, buf = m.group(1).strip(), []
        elif not line.startswith("--"):
            buf.append(line)
    if name: out[name] = "\n".join(buf)
    return out


class SqlSuite(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.db = sqlite3.connect(":memory:")
        for f in ("01_schema.sql", "02_seed.sql"):
            cls.db.executescript((SQL / f).read_text(encoding="utf-8"))
        cls.seed = json.loads((ROOT / "app/data/seed.json").read_text(encoding="utf-8"))

    def test_row_counts_match_source(self):
        for table, key in (("hwm_client", "clients"), ("hwm_account", "accounts"), ("hwm_case", "cases"), ("stg_custody_valuation", "custody")):
            n = self.db.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0]
            self.assertEqual(n, len(self.seed[key]), table)

    def test_reconciliation_finds_planted_breaks(self):
        rows = self.db.execute((SQL / "03_reconciliation.sql").read_text(encoding="utf-8")).fetchall()
        breaks = sorted((r[3], r[0]) for r in rows if r[3] != "Matched")
        self.assertEqual([b[0] for b in breaks], ["Missing in CRM", "Status break", "Value break"])
        self.assertNotIn("Missing in custody", [r[3] for r in rows], "pending accounts must be excluded")
        matched = sum(1 for r in rows if r[3] == "Matched")
        self.assertEqual(matched, 15)

    def test_value_break_amount(self):
        rows = self.db.execute((SQL / "03_reconciliation.sql").read_text(encoding="utf-8")).fetchall()
        vb = [r for r in rows if r[3] == "Value break"][0]
        self.assertAlmostEqual(vb[1] - vb[2], 1250.40, places=2)

    def test_data_integrity_rules_pass(self):
        for name, q in named_queries(SQL / "04_data_integrity.sql").items():
            with self.subTest(rule=name):
                self.assertEqual(self.db.execute(q).fetchall(), [], name)

    def test_integrity_rule_detects_bad_data(self):
        """Negative test: inject a duplicate NI number and confirm DI-01 catches it."""
        db = sqlite3.connect(":memory:")
        db.executescript((SQL / "01_schema.sql").read_text() + (SQL / "02_seed.sql").read_text())
        db.execute("UPDATE hwm_client SET hwm_ninumber='AB123456C' WHERE hwm_clientid='C002'")
        q = named_queries(SQL / "04_data_integrity.sql")["DI-01 duplicate NI numbers"]
        self.assertEqual(db.execute(q).fetchall(), [("AB123456C", 2)])

    def test_report_aum_matches_source(self):
        q = named_queries(SQL / "05_reporting_checks.sql")
        total = self.db.execute(q["AUM total"]).fetchone()[0]
        expected = round(sum(a["value"] for a in self.seed["accounts"] if a["status"] == "Active"), 2)
        self.assertAlmostEqual(total, expected, places=2)
        open_cases = self.db.execute(q["Open cases"]).fetchone()[0]
        self.assertEqual(open_cases, sum(1 for c in self.seed["cases"] if c["status"] in ("New", "In Progress", "On Hold")))


if __name__ == "__main__":
    unittest.main()
