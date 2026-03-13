import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from ..config import settings


class EmailService:
    def _send(self, to_email: str, subject: str, body: str) -> bool:
        if not settings.SMTP_USERNAME or not settings.SMTP_PASSWORD:
            print(f"[EmailService] Not configured — skipping send to {to_email}: {subject}")
            return False
        try:
            msg = MIMEMultipart("alternative")
            msg["Subject"] = subject
            msg["From"] = settings.SMTP_USERNAME
            msg["To"] = to_email
            msg.attach(MIMEText(body, "html"))
            with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT) as server:
                server.starttls()
                server.login(settings.SMTP_USERNAME, settings.SMTP_PASSWORD)
                server.sendmail(settings.SMTP_USERNAME, to_email, msg.as_string())
            return True
        except Exception as e:
            print(f"[EmailService] Send failed: {e}")
            return False

    def send_interview_confirmation(self, candidate_name: str, candidate_email: str, scheduled_at: str) -> bool:
        subject = "Interview Confirmed"
        body = f"""<html><body>
        <h2>Interview Confirmed!</h2>
        <p>Dear {candidate_name},</p>
        <p>Your interview has been scheduled for <strong>{scheduled_at}</strong>.</p>
        <p>Best regards,<br>HR Team</p>
        </body></html>"""
        return self._send(candidate_email, subject, body)

    def send_interview_reminder(self, candidate_name: str, candidate_email: str, scheduled_at: str) -> bool:
        subject = "Interview Reminder: Tomorrow"
        body = f"""<html><body>
        <h2>Interview Reminder</h2>
        <p>Dear {candidate_name},</p>
        <p>Your interview is tomorrow: <strong>{scheduled_at}</strong>. Please be ready 5 minutes early.</p>
        <p>Best regards,<br>HR Team</p>
        </body></html>"""
        return self._send(candidate_email, subject, body)

    def send_shortlist_notification(self, candidate_name: str, candidate_email: str, role_name: str) -> bool:
        subject = f"Congratulations! Shortlisted for {role_name}"
        body = f"""<html><body>
        <h2>You've Been Shortlisted!</h2>
        <p>Dear {candidate_name},</p>
        <p>You have been shortlisted for the <strong>{role_name}</strong> position. Our team will contact you shortly.</p>
        <p>Best regards,<br>HR Team</p>
        </body></html>"""
        return self._send(candidate_email, subject, body)


email_service = EmailService()
