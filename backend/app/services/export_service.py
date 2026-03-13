import csv
import io
import json
from typing import List, Optional
from datetime import datetime

from sqlalchemy.orm import Session
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import inch
from reportlab.lib import colors
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, HRFlowable
from reportlab.lib.enums import TA_LEFT, TA_CENTER

from ..models import Candidate, CandidateScore, CandidateProfile, JobRole
from ..utils.helpers import safe_json_loads


class ExportService:

    def export_candidates_csv(self, db: Session, role_id: Optional[int] = None) -> str:
        query = db.query(Candidate)
        if role_id:
            query = query.filter(Candidate.role_id == role_id)
        candidates = query.all()

        output = io.StringIO()
        writer = csv.writer(output)

        # Header
        writer.writerow([
            "ID", "Name", "Email", "Phone", "Location", "Role",
            "Experience (Years)", "Current Company", "Current Role",
            "Highest Qualification", "Field of Study", "Graduation Year",
            "Expected CTC", "Notice Period", "Job Switches",
            "Typing WPM", "Typing Accuracy", "Status",
            "Total Score", "Rank", "Shortlisted", "Applied At"
        ])

        for c in candidates:
            role = db.query(JobRole).filter(JobRole.id == c.role_id).first()
            score = c.score
            writer.writerow([
                c.id,
                c.full_name or "",
                c.email or "",
                c.phone or "",
                c.location or "",
                role.name if role else "",
                c.total_experience_years or "",
                c.current_company or "",
                c.current_role or "",
                c.highest_qualification or "",
                c.field_of_study or "",
                c.graduation_year or "",
                c.expected_ctc or "",
                c.notice_period or "",
                c.num_job_switches or "",
                c.typing_wpm or "",
                f"{round((c.typing_accuracy or 0) * 100)}%" if c.typing_accuracy else "",
                c.status,
                score.total_score if score else "",
                score.rank if score else "",
                "Yes" if (score and score.is_shortlisted) else "No",
                c.created_at.strftime("%Y-%m-%d %H:%M") if c.created_at else "",
            ])

        return output.getvalue()

    def export_candidate_pdf(self, db: Session, candidate_id: int) -> bytes:
        candidate = db.query(Candidate).filter(Candidate.id == candidate_id).first()
        if not candidate:
            raise ValueError(f"Candidate {candidate_id} not found")

        role = db.query(JobRole).filter(JobRole.id == candidate.role_id).first()
        score = candidate.score
        profile = candidate.profile

        buffer = io.BytesIO()
        doc = SimpleDocTemplate(buffer, pagesize=A4, topMargin=0.5*inch, bottomMargin=0.5*inch)
        styles = getSampleStyleSheet()

        title_style = ParagraphStyle('title', parent=styles['Title'], fontSize=18, spaceAfter=6)
        h2_style = ParagraphStyle('h2', parent=styles['Heading2'], fontSize=13, textColor=colors.HexColor('#1e40af'), spaceBefore=12, spaceAfter=4)
        body_style = ParagraphStyle('body', parent=styles['Normal'], fontSize=10, spaceAfter=4)
        label_style = ParagraphStyle('label', parent=styles['Normal'], fontSize=9, textColor=colors.grey)

        story = []

        # Header
        story.append(Paragraph(candidate.full_name or "Candidate Profile", title_style))
        story.append(Paragraph(f"Role: {role.name if role else 'N/A'} | Status: {candidate.status.upper()}", body_style))
        story.append(HRFlowable(width="100%", thickness=2, color=colors.HexColor('#1e40af')))
        story.append(Spacer(1, 12))

        # Score summary
        if score:
            story.append(Paragraph("Score Summary", h2_style))
            score_data = [
                ["Dimension", "Score", "Max"],
                ["Experience", f"{score.experience_score:.1f}", "25"],
                ["Skills", f"{score.skills_score:.1f}", "25"],
                ["Stability", f"{score.stability_score:.1f}", "20"],
                ["Communication", f"{score.communication_score:.1f}", "15"],
                ["Role Fit", f"{score.role_fit_score:.1f}", "15"],
                ["TOTAL", f"{score.total_score:.1f}", "100"],
            ]
            t = Table(score_data, colWidths=[2.5*inch, 1.5*inch, 1*inch])
            t.setStyle(TableStyle([
                ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#1e40af')),
                ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
                ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
                ('FONTSIZE', (0, 0), (-1, -1), 10),
                ('ROWBACKGROUNDS', (0, 1), (-1, -2), [colors.white, colors.HexColor('#f0f4ff')]),
                ('BACKGROUND', (0, -1), (-1, -1), colors.HexColor('#dbeafe')),
                ('FONTNAME', (0, -1), (-1, -1), 'Helvetica-Bold'),
                ('GRID', (0, 0), (-1, -1), 0.5, colors.grey),
                ('ALIGN', (1, 0), (-1, -1), 'CENTER'),
                ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
                ('ROWHEIGHT', (0, 0), (-1, -1), 18),
            ]))
            story.append(t)
            story.append(Spacer(1, 12))
            if score.is_shortlisted:
                story.append(Paragraph("✓ SHORTLISTED — Rank #" + str(score.rank or "?"), ParagraphStyle('shortlisted', parent=body_style, textColor=colors.green, fontSize=12)))
            story.append(Spacer(1, 6))

        # Personal Info
        story.append(Paragraph("Personal Information", h2_style))
        personal_data = [
            ["Email", candidate.email or "N/A", "Phone", candidate.phone or "N/A"],
            ["Location", candidate.location or "N/A", "Date of Birth", candidate.dob or "N/A"],
        ]
        pt = Table(personal_data, colWidths=[1.2*inch, 2*inch, 1.2*inch, 2*inch])
        pt.setStyle(TableStyle([
            ('FONTNAME', (0, 0), (0, -1), 'Helvetica-Bold'),
            ('FONTNAME', (2, 0), (2, -1), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 0), (-1, -1), 9),
            ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ]))
        story.append(pt)
        story.append(Spacer(1, 8))

        # Education
        story.append(Paragraph("Education", h2_style))
        story.append(Paragraph(
            f"<b>{candidate.highest_qualification or 'N/A'}</b> in {candidate.field_of_study or 'N/A'} — "
            f"{candidate.institution or 'N/A'} ({candidate.graduation_year or 'N/A'})", body_style
        ))

        # Experience
        story.append(Paragraph("Work Experience", h2_style))
        story.append(Paragraph(
            f"<b>Total:</b> {candidate.total_experience_years or 0} years | "
            f"<b>Current:</b> {candidate.current_role or 'N/A'} at {candidate.current_company or 'N/A'} "
            f"({candidate.current_role_duration or 'N/A'})", body_style
        ))
        skills = safe_json_loads(candidate.key_skills, [])
        if skills:
            story.append(Paragraph(f"<b>Key Skills:</b> {', '.join(skills)}", body_style))

        # Compensation
        story.append(Paragraph("Compensation & Availability", h2_style))
        story.append(Paragraph(
            f"<b>Last CTC:</b> {candidate.last_ctc or 'N/A'} | "
            f"<b>Expected:</b> {candidate.expected_ctc or 'N/A'} | "
            f"<b>Notice Period:</b> {candidate.notice_period or 'N/A'}", body_style
        ))

        # Typing test
        if candidate.typing_wpm:
            story.append(Paragraph("Typing Assessment", h2_style))
            story.append(Paragraph(
                f"<b>WPM:</b> {candidate.typing_wpm} | <b>Accuracy:</b> {round((candidate.typing_accuracy or 0)*100)}%",
                body_style
            ))

        # AI Profile summaries
        if profile:
            story.append(Paragraph("Profile Summaries", h2_style))
            if profile.professional_summary:
                story.append(Paragraph(f"<b>Professional:</b> {profile.professional_summary}", body_style))
            if profile.education_summary:
                story.append(Paragraph(f"<b>Education:</b> {profile.education_summary}", body_style))
            if profile.experience_summary:
                story.append(Paragraph(f"<b>Experience:</b> {profile.experience_summary}", body_style))

        # Footer
        story.append(Spacer(1, 20))
        story.append(HRFlowable(width="100%", thickness=1, color=colors.grey))
        story.append(Paragraph(
            f"Generated by HR Chatbot — {datetime.now().strftime('%Y-%m-%d %H:%M')}",
            ParagraphStyle('footer', parent=body_style, textColor=colors.grey, fontSize=8)
        ))

        doc.build(story)
        return buffer.getvalue()

    def export_rankings_pdf(self, db: Session, role_id: Optional[int] = None) -> bytes:
        query = db.query(CandidateScore).join(Candidate)
        if role_id:
            query = query.filter(Candidate.role_id == role_id)
        scores = query.order_by(CandidateScore.rank).all()

        buffer = io.BytesIO()
        doc = SimpleDocTemplate(buffer, pagesize=A4, topMargin=0.5*inch, bottomMargin=0.5*inch)
        styles = getSampleStyleSheet()

        story = []
        story.append(Paragraph("Candidate Rankings Report", styles['Title']))
        story.append(Paragraph(f"Generated: {datetime.now().strftime('%Y-%m-%d %H:%M')}", styles['Normal']))
        story.append(Spacer(1, 12))

        table_data = [["Rank", "Name", "Role", "Total", "Exp", "Skills", "Stability", "Comm", "Fit", "Status"]]
        for s in scores:
            c = db.query(Candidate).filter(Candidate.id == s.candidate_id).first()
            role = db.query(JobRole).filter(JobRole.id == (c.role_id if c else None)).first()
            table_data.append([
                str(s.rank or ""),
                (c.full_name or "N/A")[:25] if c else "N/A",
                (role.name or "")[:15] if role else "",
                f"{s.total_score:.1f}",
                f"{s.experience_score:.1f}",
                f"{s.skills_score:.1f}",
                f"{s.stability_score:.1f}",
                f"{s.communication_score:.1f}",
                f"{s.role_fit_score:.1f}",
                "✓" if s.is_shortlisted else "",
            ])

        col_widths = [0.4*inch, 1.8*inch, 1.2*inch, 0.6*inch, 0.5*inch, 0.5*inch, 0.6*inch, 0.5*inch, 0.4*inch, 0.5*inch]
        t = Table(table_data, colWidths=col_widths, repeatRows=1)
        t.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#1e40af')),
            ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
            ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 0), (-1, -1), 8),
            ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor('#f0f4ff')]),
            ('GRID', (0, 0), (-1, -1), 0.25, colors.grey),
            ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
            ('ROWHEIGHT', (0, 0), (-1, -1), 16),
        ]))
        story.append(t)

        doc.build(story)
        return buffer.getvalue()


export_service = ExportService()
