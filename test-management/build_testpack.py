# Builds Halden-Wealth-CRM-Test-Pack.xlsx from testpack_data.py
#   python3 build_testpack.py
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.formatting.rule import CellIsRule, FormulaRule
from openpyxl.utils import get_column_letter
from testpack_data import SIT, UAT, TEST_DATA

OUT = "Halden-Wealth-CRM-Test-Pack.xlsx"
F = "Arial"
HEAD = PatternFill("solid", fgColor="0F3B2E")
INPUT = PatternFill("solid", fgColor="FFF6D6")      # cells testers fill in
EXAMPLE = PatternFill("solid", fgColor="EEF4F1")
thin = Side(style="thin", color="C9D1CC")
BOX = Border(left=thin, right=thin, top=thin, bottom=thin)
wrap = Alignment(wrap_text=True, vertical="top")
STATUSES = ["Not Run", "Pass", "Fail", "Blocked", "In Progress"]

wb = Workbook()

def header(ws, row, cols, widths):
    for i, (h, w) in enumerate(zip(cols, widths), 1):
        c = ws.cell(row=row, column=i, value=h)
        c.font = Font(name=F, bold=True, color="FFFFFF", size=10)
        c.fill = HEAD; c.alignment = Alignment(wrap_text=True, vertical="center"); c.border = BOX
        ws.column_dimensions[get_column_letter(i)].width = w
    ws.row_dimensions[row].height = 30

def title(ws, text, sub):
    ws["A1"] = text; ws["A1"].font = Font(name=F, bold=True, size=14, color="0F3B2E")
    ws["A2"] = sub; ws["A2"].font = Font(name=F, size=9, italic=True, color="5B665F")

# ---------------- Instructions
ws = wb.active; ws.title = "Instructions"
title(ws, "Halden Wealth CRM – SIT & UAT Test Pack", "Dynamics 365 CE · environment NorthstarDev · app 'Halden Wealth CRM' · Release 2026.12 · fictitious firm and sample data")
rows = [
    ("Purpose", "End-to-end test cases for System Integration Testing (SIT) and User Acceptance Testing (UAT) of the Halden Wealth CRM built in Dynamics 365, its Power Automate flows, the Wealth Overview dashboard and the Power BI report."),
    ("Sheets", "SIT – technical and integration test cases · UAT – business scenarios for users · Test Data – sample clients and what each is used for · Defect Log – raise bugs here · Summary – progress, updated automatically by formulas."),
    ("How to run a test", "1. Check the preconditions. 2. Follow the steps using the test data. 3. Record what happened in 'Actual result'. 4. Pick a Status from the list. 5. If it failed, log a defect and put its ID in 'Defect ID'. 6. Add your name and the date."),
    ("Cells to fill in", "Only the shaded cream columns: Actual result, Status, Defect ID, Tested by, Date. Do not edit the other columns – they are the test design."),
    ("Status values", "Not Run · Pass · Fail · Blocked (cannot run – e.g. environment down) · In Progress."),
    ("Example row", "SIT-001 and UAT-001 are filled in as examples of the expected format. Clear them before formal execution if required."),
    ("Regression", "'Regression = Y' marks cases to re-run before every release (automated equivalents run in GitHub Actions – see repo test-management/regression-pack.md)."),
    ("Restore data", "Some tests change sample data (e.g. Marcus Bellamy's postcode). Restore the values listed in Test Data after the test so later runs match the expected results."),
    ("Exit criteria", "SIT: all P1 cases Pass, no open Sev 1 defects, pass rate ≥ 95%. UAT: all P1 scenarios Pass and business sign-off recorded on the Summary sheet."),
    ("Links", "CRM app: https://orgf2905a5a.crm17.dynamics.com/main.aspx?appid=8eb0ca04-8cf4-f111-a5eb-e4fade0d7484 · Power BI: My workspace › Halden Wealth Overview · User Guide: Halden-Wealth-CRM-User-Guide.docx"),
]
for i, (k, v) in enumerate(rows, start=4):
    ws.cell(row=i, column=1, value=k).font = Font(name=F, bold=True, size=10)
    c = ws.cell(row=i, column=2, value=v); c.font = Font(name=F, size=10); c.alignment = wrap
    ws.row_dimensions[i].height = 44
ws.column_dimensions["A"].width = 20; ws.column_dimensions["B"].width = 120
ws.cell(row=15, column=1, value="Legend").font = Font(name=F, bold=True, size=10)
ws.cell(row=15, column=2, value="Cream cells = fill in during execution").fill = INPUT
ws.cell(row=16, column=2, value="Green-tinted row = worked example").fill = EXAMPLE
for r in (15, 16): ws.cell(row=r, column=2).font = Font(name=F, size=10)

# ---------------- Test case sheets
COLS = ["Test ID", "Area", "Requirement / rule", "Title", "Priority", "Preconditions", "Test data", "Steps", "Expected result",
        "Regression", "Actual result", "Status", "Defect ID", "Tested by", "Date"]
WID = [10, 18, 16, 34, 8, 28, 30, 50, 50, 10, 34, 12, 11, 14, 12]

def case_sheet(name, cases, sub, example):
    ws = wb.create_sheet(name)
    title(ws, f"{name} test cases – Halden Wealth CRM", sub)
    header(ws, 4, COLS, WID)
    dv = DataValidation(type="list", formula1='"' + ",".join(STATUSES) + '"', allow_blank=False, showDropDown=False)
    dv.error = "Pick a status from the list"; dv.errorTitle = "Status"
    ws.add_data_validation(dv)
    dvd = DataValidation(type="date", operator="greaterThan", formula1="DATE(2026,1,1)", allow_blank=True)
    ws.add_data_validation(dvd)
    for r, c in enumerate(cases, start=5):
        tid, area, req, ttl, pri, pre, data, steps, exp, reg = c
        vals = [tid, area, req, ttl, pri, pre, data, "\n".join(f"{i}. {s}" for i, s in enumerate(steps, 1)), exp, reg, "", "Not Run", "", "", None]
        for col, v in enumerate(vals, 1):
            cell = ws.cell(row=r, column=col, value=v)
            cell.font = Font(name=F, size=9, bold=(col == 1)); cell.alignment = wrap; cell.border = BOX
            if col >= 11: cell.fill = INPUT
        ws.cell(row=r, column=15).number_format = "DD/MM/YYYY"
        dv.add(f"L{r}"); dvd.add(f"O{r}")
        ws.row_dimensions[r].height = max(60, 15 * (len(steps) + 1), 13 * (len(exp) // 55 + 1))
    last = 4 + len(cases)
    # worked example in first row
    ex_actual, ex_tester = example
    ws.cell(row=5, column=11, value=ex_actual); ws.cell(row=5, column=12, value="Pass")
    ws.cell(row=5, column=14, value=ex_tester); ws.cell(row=5, column=15, value="=DATE(2026,12,10)")
    for col in range(1, 11): ws.cell(row=5, column=col).fill = EXAMPLE
    # status colours
    rng = f"L5:L{last}"
    ws.conditional_formatting.add(rng, CellIsRule(operator="equal", formula=['"Pass"'], fill=PatternFill("solid", fgColor="D6F0DF"), font=Font(name=F, color="107C41", bold=True)))
    ws.conditional_formatting.add(rng, CellIsRule(operator="equal", formula=['"Fail"'], fill=PatternFill("solid", fgColor="FBDAD7"), font=Font(name=F, color="B42318", bold=True)))
    ws.conditional_formatting.add(rng, CellIsRule(operator="equal", formula=['"Blocked"'], fill=PatternFill("solid", fgColor="FFE9C2"), font=Font(name=F, color="A15C00", bold=True)))
    ws.freeze_panes = "E5"
    ws.auto_filter.ref = f"A4:O{last}"
    ws.print_title_rows = "4:4"
    ws.page_setup.orientation = "landscape"; ws.page_setup.fitToWidth = 1; ws.page_setup.fitToHeight = 0
    ws.sheet_properties.pageSetUpPr.fitToPage = True
    return last

sit_last = case_sheet("SIT", SIT, "System Integration Testing – Dataverse tables, form rules, business process flow, Power Automate flows, CustodyHub/VerifyID integration, dashboard and Power BI",
                      ("App opened; all 6 site map pages load. Example of a recorded result.", "QA – example"))
uat_last = case_sheet("UAT", UAT, "User Acceptance Testing – business scenarios run by advisers, client services, compliance and managers, supported by QA",
                      ("Example: client HPW-1001xx activated, custody message Success.", "Adviser – example"))

# ---------------- Test data
ws = wb.create_sheet("Test Data")
title(ws, "Test data – sample clients in NorthstarDev", "Fictitious clients created by dataverse/provision.js. Status as at 10 Dec 2026.")
header(ws, 4, ["Client ref", "Client", "Client status", "Onboarding stage", "KYC status", "Risk profile", "Use in tests / restore notes"], [12, 20, 14, 20, 16, 20, 60])
for r, row in enumerate(TEST_DATA, start=5):
    for col, v in enumerate(row, 1):
        c = ws.cell(row=r, column=col, value=v); c.font = Font(name=F, size=9); c.border = BOX; c.alignment = wrap
ws.freeze_panes = "A5"

# ---------------- Defect log
ws = wb.create_sheet("Defect Log")
title(ws, "Defect log", "Raise one row per defect; copy the ID into the test case. Mirror into Azure DevOps if used.")
dcols = ["Defect ID", "Title", "Test ID", "Phase", "Severity", "Priority", "Status", "Steps to reproduce", "Expected", "Actual", "Environment", "Raised by", "Raised on", "Assigned to", "Resolution / root cause", "Retest result"]
header(ws, 4, dcols, [10, 34, 10, 8, 12, 9, 12, 40, 30, 30, 14, 14, 12, 14, 30, 12])
ex = ["DEF-001", "Example – CustodyHub flow failed on empty risk profile", "SIT-023", "SIT", "2 – High", "P1", "Closed",
      "1. Change postcode on an active client with no risk profile. 2. Check Interface monitor.", "PARTY_ACCOUNT_UPSERT Success",
      "Flow run failed: empty() expects a string, got Integer", "NorthstarDev", "QA", "=DATE(2026,12,10)", "Developer", "Expression fixed to equals(…, null); retested", "Pass"]
for col, v in enumerate(ex, 1):
    c = ws.cell(row=5, column=col, value=v); c.font = Font(name=F, size=9); c.alignment = wrap; c.border = BOX; c.fill = EXAMPLE
ws.cell(row=5, column=13).number_format = "DD/MM/YYYY"
for r in range(6, 41):
    for col in range(1, 17):
        c = ws.cell(row=r, column=col); c.border = BOX; c.fill = INPUT; c.font = Font(name=F, size=9); c.alignment = wrap
    ws.cell(row=r, column=13).number_format = "DD/MM/YYYY"
for col, opts in ((5, "1 – Critical,2 – High,3 – Medium,4 – Low"), (7, "New,Active,Resolved,Closed,Rejected"), (16, "Pass,Fail,Not retested"), (4, "SIT,UAT")):
    dv = DataValidation(type="list", formula1=f'"{opts}"', allow_blank=True); ws.add_data_validation(dv)
    dv.add(f"{get_column_letter(col)}5:{get_column_letter(col)}40")
ws.freeze_panes = "C5"

# ---------------- Summary (formulas)
ws = wb.create_sheet("Summary", 1)
title(ws, "Execution summary", "Updates automatically from the SIT and UAT sheets.")
header(ws, 4, ["Phase", "Total", "Pass", "Fail", "Blocked", "In Progress", "Not Run", "Executed", "Pass rate (of executed)", "P1 total", "P1 passed", "P1 outstanding"], [12, 9, 9, 9, 9, 11, 10, 10, 14, 9, 9, 13])
for r, (ph, last) in enumerate((("SIT", sit_last), ("UAT", uat_last)), start=5):
    st = f"{ph}!$L$5:$L${last}"; pr = f"{ph}!$E$5:$E${last}"
    ws.cell(row=r, column=1, value=ph)
    ws.cell(row=r, column=2, value=f"=COUNTA({ph}!$A$5:$A${last})")
    for col, s in zip(range(3, 8), ["Pass", "Fail", "Blocked", "In Progress", "Not Run"]):
        ws.cell(row=r, column=col, value=f'=COUNTIF({st},"{s}")')
    ws.cell(row=r, column=8, value=f"=B{r}-G{r}")
    ws.cell(row=r, column=9, value=f"=IF(H{r}=0,0,C{r}/H{r})").number_format = "0.0%"
    ws.cell(row=r, column=10, value=f'=COUNTIF({pr},"P1")')
    ws.cell(row=r, column=11, value=f'=COUNTIFS({pr},"P1",{st},"Pass")')
    ws.cell(row=r, column=12, value=f"=J{r}-K{r}")
ws.cell(row=7, column=1, value="Total")
for col in range(2, 9):
    L = get_column_letter(col); ws.cell(row=7, column=col, value=f"=SUM({L}5:{L}6)")
ws.cell(row=7, column=9, value="=IF(H7=0,0,C7/H7)").number_format = "0.0%"
for col in range(10, 13):
    L = get_column_letter(col); ws.cell(row=7, column=col, value=f"=SUM({L}5:{L}6)")
for r in range(5, 8):
    for col in range(1, 13):
        c = ws.cell(row=r, column=col); c.border = BOX; c.font = Font(name=F, size=10, bold=(r == 7 or col == 1))
ws.cell(row=9, column=1, value="Open defects").font = Font(name=F, bold=True, size=10)
ws.cell(row=9, column=2, value="=COUNTIF('Defect Log'!$G$5:$G$40,\"New\")+COUNTIF('Defect Log'!$G$5:$G$40,\"Active\")").font = Font(name=F, size=10)
ws.cell(row=10, column=1, value="Sev 1 open").font = Font(name=F, bold=True, size=10)
ws.cell(row=10, column=2, value="=COUNTIFS('Defect Log'!$E$5:$E$40,\"1 – Critical\",'Defect Log'!$G$5:$G$40,\"New\")+COUNTIFS('Defect Log'!$E$5:$E$40,\"1 – Critical\",'Defect Log'!$G$5:$G$40,\"Active\")").font = Font(name=F, size=10)
ws.cell(row=12, column=1, value="SIT exit").font = Font(name=F, bold=True, size=10)
ws.cell(row=12, column=2, value='=IF(AND(L5=0,B10=0,I5>=0.95),"MET","NOT MET")').font = Font(name=F, bold=True, size=10)
ws.cell(row=12, column=3, value="All P1 SIT cases passed, no open Sev 1 defects, pass rate ≥ 95%").font = Font(name=F, size=9, italic=True)
ws.cell(row=13, column=1, value="UAT exit").font = Font(name=F, bold=True, size=10)
ws.cell(row=13, column=2, value='=IF(AND(L6=0,B10=0),"MET","NOT MET")').font = Font(name=F, bold=True, size=10)
ws.cell(row=13, column=3, value="All P1 UAT scenarios passed and no open Sev 1 defects – then record sign-off below").font = Font(name=F, size=9, italic=True)
for r in (12, 13):
    ws.conditional_formatting.add(f"B{r}", CellIsRule(operator="equal", formula=['"MET"'], font=Font(name=F, color="107C41", bold=True), fill=PatternFill("solid", fgColor="D6F0DF")))
    ws.conditional_formatting.add(f"B{r}", CellIsRule(operator="equal", formula=['"NOT MET"'], font=Font(name=F, color="B42318", bold=True), fill=PatternFill("solid", fgColor="FBDAD7")))
header(ws, 15, ["Sign-off", "Name", "", "Role", "", "Date", "", "Decision"], [12, 9, 9, 9, 9, 11, 10, 10])
ws.column_dimensions["A"].width = 14
for r, role in enumerate(["Head of Client Services", "Head of Compliance", "Product Owner", "Test Lead"], start=16):
    ws.cell(row=r, column=1, value=role).font = Font(name=F, size=9)
    for col in (2, 4, 6, 8):
        c = ws.cell(row=r, column=col); c.fill = INPUT; c.border = BOX
    ws.cell(row=r, column=6).number_format = "DD/MM/YYYY"
ws.column_dimensions["B"].width = 16

for sh in wb.worksheets:
    sh.page_setup.orientation = "landscape"; sh.page_setup.fitToWidth = 1; sh.page_setup.fitToHeight = 0
    sh.sheet_properties.pageSetUpPr.fitToPage = True
wb.save(OUT)
print("saved", OUT, "SIT", len(SIT), "UAT", len(UAT))
