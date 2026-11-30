from __future__ import annotations

import csv
import io
from datetime import datetime, timezone
from xml.sax.saxutils import escape

from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import Response
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
from sqlalchemy import select

from app.deps import AdminUser, DbSession
from app.models import Location, Report
from app.schemas import AnalyticsResponse
from app.services.analytics import compute_analytics, generate_predictions

router = APIRouter(prefix="/analytics", tags=["analytics"])


@router.get("/dashboard", response_model=AnalyticsResponse)
def dashboard(db: DbSession) -> AnalyticsResponse:
    """Aggregated, privacy-preserving analytics. Safe for the public analytics page."""
    return AnalyticsResponse.model_validate(compute_analytics(db))


@router.post("/predictions/generate")
def regenerate_predictions(db: DbSession, admin: AdminUser) -> dict:
    records = generate_predictions(db)
    return {
        "message": f"Generated {len(records)} prediction records from database history",
        "generated_at": datetime.now(timezone.utc).isoformat() + "Z",
        "records": len(records),
    }


@router.get("/export/csv")
def export_csv(
    db: DbSession,
    admin: AdminUser,
    report_status: str | None = Query(None, alias="status"),
    category: str | None = Query(None),
) -> Response:
    filters = []
    if report_status:
        filters.append(Report.status == report_status)
    if category:
        filters.append(Report.category == category)
    rows = db.execute(
        select(Report, Location)
        .join(Location, Report.location_id == Location.id)
        .where(*filters)
        .order_by(Report.created_at.desc())
    ).all()

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(
        [
            "reference", "title", "category", "status", "priority", "district", "city",
            "latitude", "longitude", "created_at", "resolved_at", "resolution_notes",
            "is_demo_data",
        ]
    )
    for report, location in rows:
        writer.writerow(
            [
                report.reference, report.title, report.category, report.status, report.priority,
                location.district or "", location.city, location.latitude, location.longitude,
                report.created_at.isoformat() + "Z",
                report.resolved_at.isoformat() + "Z" if report.resolved_at else "",
                report.resolution_notes or "", report.is_demo_data,
            ]
        )
    filename = f"urbanmind-reports-{datetime.now(timezone.utc).strftime('%Y%m%d-%H%M%S')}.csv"
    return Response(
        content=output.getvalue(),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/export/pdf")
def export_pdf(db: DbSession, admin: AdminUser) -> Response:
    data = compute_analytics(db)
    summary = data["summary"]
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer, pagesize=A4, rightMargin=18 * mm, leftMargin=18 * mm, topMargin=18 * mm, bottomMargin=18 * mm
    )
    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "UrbanTitle", parent=styles["Title"], fontSize=20, textColor=colors.HexColor("#0f2b4c"), spaceAfter=6
    )
    note_style = ParagraphStyle(
        "Note", parent=styles["Normal"], fontSize=9, textColor=colors.HexColor("#64748b"), alignment=TA_CENTER
    )
    story = [
        Paragraph("UrbanMind AI — City Analytics Report", title_style),
        Paragraph(
            f"Generated {data['generated_at'].strftime('%Y-%m-%d %H:%M')} UTC · "
            f"Summary of {summary['total_reports']} database records",
            note_style,
        ),
        Spacer(1, 10 * mm),
    ]

    summary_rows = [["Metric", "Value"]] + [
        ["Total reports", summary["total_reports"]],
        ["Submitted", summary["submitted"]],
        ["Under review", summary["under_review"]],
        ["Verified", summary["verified"]],
        ["In progress", summary["in_progress"]],
        ["Resolved", summary["resolved"]],
        ["Rejected", summary["rejected"]],
        ["Demonstration records", summary["demo_data_count"]],
        ["Average resolution (hours)", summary["avg_resolution_hours"] or "n/a"],
    ]
    table = Table(summary_rows, colWidths=[100 * mm, 60 * mm])
    table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0f2b4c")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#cbd5e1")),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#f1f5f9")]),
                ("PADDING", (0, 0), (-1, -1), 5),
            ]
        )
    )
    story.append(table)
    story.append(Spacer(1, 8 * mm))
    story.append(Paragraph("Issue distribution by category", styles["Heading2"]))
    category_rows = [["Category", "Reports"]] + [
        [item["label"], item["count"]] for item in data["by_category"]
    ] or [["Category", "Reports"], ["No data", 0]]
    cat_table = Table(category_rows, colWidths=[130 * mm, 30 * mm])
    cat_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0891b2")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#cbd5e1")),
                ("PADDING", (0, 0), (-1, -1), 4),
            ]
        )
    )
    story.append(cat_table)
    story.append(Spacer(1, 8 * mm))
    story.append(Paragraph("Important notes", styles["Heading2"]))
    for caveat in data["caveats"]:
        story.append(Paragraph(f"• {escape(caveat)}", styles["Normal"]))
        story.append(Spacer(1, 2 * mm))

    doc.build(story)
    filename = f"urbanmind-analytics-{datetime.now(timezone.utc).strftime('%Y%m%d-%H%M%S')}.pdf"
    return Response(
        content=buffer.getvalue(),
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
