"""Local draft-only native renderer. No network or publication."""
import json
import sys
import hashlib
from pathlib import Path
from docx import Document
from docx.shared import Inches, Pt
from openpyxl import Workbook
from openpyxl.styles import Font, Alignment

def render(data, target):
    if data["revision"] != "PL-02-v0.2" or data["reference"]["independentReview"] is not False:
        raise ValueError("Unexpected revision or review status")
    target.mkdir(parents=True, exist_ok=False)
    candidate = target / "candidate"
    editorial = target / "editorial"
    candidate.mkdir()
    editorial.mkdir()
    def doc():
        d = Document()
        s = d.sections[0]
        s.page_width, s.page_height = Inches(8.27), Inches(11.69)
        s.top_margin = s.bottom_margin = Inches(.65)
        s.left_margin = s.right_margin = Inches(.8)
        normal = d.styles["Normal"]
        normal.font.name = "Calibri"
        normal.font.size = Pt(10)
        normal.paragraph_format.space_after = Pt(5)
        s.footer.paragraphs[0].text = "PL-02-v0.2 | Fictional training draft"
        return d
    def blocks(d, text):
        for line in text.splitlines():
            if line.startswith("## "):
                d.add_heading(line[3:], level=2)
            elif line.startswith("# "):
                d.add_heading(line[2:], level=1)
            elif line.strip():
                d.add_paragraph(line)
    d = doc()
    for i, page in enumerate(data["candidate"]["pages"]):
        if i:
            d.add_page_break()
        else:
            d.add_heading("Fleet management services agreement", level=1)
            d.add_paragraph("Parties: Alder Vale Automotive Ltd (Customer) and Meridian Vector Fleet "
                            "Systems Ltd (Supplier). Draft of 30 November 2026. Unsigned.")
            d.add_paragraph("Original fictional training material. Not legal advice.")
        blocks(d, page)
    d.save(candidate / "agreement.docx")
    d = doc()
    d.add_heading("Client brief and evidence pack", level=1)
    d.add_paragraph(data["brief"])
    for item in data["evidence"]:
        d.add_heading(item["id"] + " \u00b7 " + item["title"], level=2)
        d.add_paragraph(item["text"])
    d.save(candidate / "evidence.docx")
    w = Workbook()
    s = w.active
    s.title = "Clause review"
    fields = ["id", "title", "risk", "evidence", "priority", "amendment", "fallback"]
    s.append(fields)
    for row in data["candidate"]["rows"]:
        if any(row[k] for k in fields[2:]):
            raise ValueError("Candidate answers must be blank")
        s.append([row[k] for k in fields])
    s.freeze_panes = "C2"
    s.auto_filter.ref = s.dimensions
    for col, width in zip("ABCDEFG", [12, 32, 45, 35, 15, 55, 45]):
        s.column_dimensions[col].width = width
    for cell in s[1]:
        cell.font = Font(bold=True)
    for line in s.iter_rows(min_row=2):
        for cell in line:
            cell.alignment = Alignment(wrap_text=True, vertical="top")
            cell.number_format = "@"
    w.save(candidate / "review.xlsx")
    d = doc()
    d.add_heading("Editorial reference — unreviewed draft", 0)
    for item in data["reference"]["documents"]:
        d.add_heading(item["name"], level=1)
        blocks(d, item["text"])
    d.save(editorial / "reference.docx")
    w = Workbook()
    s = w.active
    s.title = "Editorial source text"
    s.append(["Source", "Line", "Text"])
    for item in data["reference"]["documents"]:
        for i, line in enumerate(item["text"].splitlines(), 1):
            s.append([item["name"], i, line])
            s.cell(s.max_row, 3).data_type = "s"
    s.freeze_panes = "C2"
    s.column_dimensions["A"].width = 45
    s.column_dimensions["B"].width = 12
    s.column_dimensions["C"].width = 100
    w.save(editorial / "reference.xlsx")
    roles = {"candidate": "candidate", "editorial": "reference"}
    manifest = {"schema": 1, "project": "PL-02", "revision": data["revision"],
                "source": data["source"], "commit": data["commit"],
                "evidenceIds": [item["id"] for item in data["evidence"]],
                "release": False, "independentReview": False, "paginationVerified": False,
                "artefacts": [{"path": p.relative_to(target).as_posix(), "role": roles[p.parent.name],
                               "sha256": hashlib.sha256(p.read_bytes()).hexdigest()}
                              for p in sorted(target.glob("*/*"))]}
    (target / "manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf8")
    return manifest

if __name__ == "__main__":
    print(json.dumps(render(json.load(sys.stdin), Path(sys.argv[1])), indent=2))
