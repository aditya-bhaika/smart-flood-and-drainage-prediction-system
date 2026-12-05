"""Outbound notifications for critical alerts (SMS / Telegram / email)."""


def send(alert: dict) -> None:
    """Deliver one alert row; set alerts.notified_at once delivery succeeds."""
    # API-INTEGRATION [NOTIFY]
    raise NotImplementedError("Notification provider not integrated yet")
