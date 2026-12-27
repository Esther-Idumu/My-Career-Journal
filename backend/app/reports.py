from datetime import date
from io import BytesIO
from pathlib import Path
from xml.sax.saxutils import escape

from fastapi import Response
from reportlab import __file__ as reportlab_path
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.pagesizes import A4
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import SimpleDocTemplate, Paragraph

font = Path("C:/Windows/Fonts/arial.ttf")
if not font.exists():
    font = Path(reportlab_path).parent / "fonts/Vera.ttf"
pdfmetrics.registerFont(TTFont("Journal", str(font)))


def render_report(entries, start: date, end: date, area: str):
    buffer = BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=A4, title="Career Journal", 
                            leftMargin=48, rightMargin=48, topMargin=48, bottomMargin=56)
    story = []

    def line(value, size=11, color="#302e31", heading=False):
        style = ParagraphStyle("text", fontName="Journal", fontSize=size, leading=size*1.45,
                               textColor=color, spaceAfter=8, keepWithNext=heading)
        story.append(Paragraph(escape(value).replace("\n", "<br/>"), style))

    line("Career Journal", 25)
    line(f"{start} to {end}   /   {area or 'All areas'}   /   {len(entries)} logs")
    last = None
    for entry in sorted(entries, key=lambda e: e["day"]):
        if last != entry["day"]:
            last = entry["day"]
            line(date.fromisoformat(last).strftime("%A, %d %B %Y"), 16, "#b64929", True)
        line(entry["area"] + "   /   " + entry["title"], 13, heading=True)
        line(entry["notes"])
        if entry["next"]:
            line("Next steps: " + entry["next"], 11, "#595566")

    def footer(canvas, doc):
        canvas.setFont("Journal", 9)
        canvas.drawString(54, 30, f"Career Journal     /     {doc.page}")

    doc.build(story, onFirstPage=footer, onLaterPages=footer)
    return Response(buffer.getvalue(), media_type="application/pdf", headers={
        "Content-Disposition": f'attachment; filename="journal-{start}-{end}.pdf"'})
